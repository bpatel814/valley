// tracer.js - the tracing activity: guide under, ink over, three big buttons, and the
// per-stroke matcher that decides when she has finished a letter.
//
// Progress follows the parts actually drawn, independently of stroke order, direction,
// or pen lifts. The start cue recommends a path but never requires that starting point.
// Each part needs generous coverage plus evidence distinguishing it from nearby parts:
// two verticals must not finish an N just because they are near its missing diagonal.
// Ink stays intact. Undo and saved return derive progress from those same actual marks.

import { GLYPHS } from "../data/letters.js";
import { PenInput } from "./pen.js";
import { InkLayer } from "./ink.js";
import { drawGuide, drawMissing, animateHand, glyphBox, pixelStrokes } from "./guide.js";
import { scoreTrace, targetStrokes, toGlyphSpace, fromGlyphSpace, THRESHOLDS, recognitionGlyphs, recognitionPlacements } from "./scorer.js";
import { resample, pointToPolylineDistance, pointToPolylineDirectionDistance, bounds } from "./geom.js";
import { P } from "../world/palette.js";
import { emit, on } from "../world/bus.js";
import session from "../state/session.js";
import sfx, { scratch, stopScratch } from '../audio/sfx.js';

export const MATCH = { coverage: 0.5, precision: 0.4 };
const IDLE_MS = 8000;        // quiet this long and the start dot waves at her
const SAFETY_MS = 12000;     // recheck paused ink without ending an unfinished letter
const NUDGE_MS = 1500;
const NUDGE_REPEAT_MS = 20000;
const MISS_DELAY_MS = 900;    // lifted, still missing parts: light them this soon after
const MISS_PULSE_MS = 2400;   // the lit parts breathe for this long, then stay softly lit
const BREATH_FRAME_MS = 30;   // the start dot breathes at 30 frames a second; nothing else repaints unless it changed
const TRY_FIRST = 0.9;        // a whole try: about a letter's worth of ink that did not finish it
const TRY_AGAIN = 0.6;        // each further try: this much more ink since the last one
// Empty paper: half a letter's ink and then a long pause is a whole try too (an R with
// no bowl is half an R). A pause between the parts she is still writing is shorter.
const TRY_SOON = 0.5;
const TRY_SOON_WAIT_MS = 2000; // after the usual MISS_DELAY_MS: about 3 s lifted in all
const SWEEP_MS = 700;
const BUTTON_MIN = 56;
const BUTTON_MAX = 64;
const TOOLS_PAD = 10;

/**
 * matchStroke(userStroke, targetStroke) -> {match, coverage, precision}
 * Both in glyph space (0..100). Pure, so tests can pin the behaviour.
 */
export function matchStroke(userStroke, targetStroke, opts = {}) {
  const tol = opts.tolerance ?? THRESHOLDS.tolerance;
  const ptol = opts.precisionTolerance ?? THRESHOLDS.precisionTolerance;
  const minCov = opts.coverage ?? MATCH.coverage;
  const minPrec = opts.precision ?? MATCH.precision;
  const step = opts.sampleStep ?? THRESHOLDS.sampleStep;

  const clean = (points) => Array.isArray(points)
    ? points.filter((p) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)))
      .map((p) => ({ x: Number(p.x), y: Number(p.y) }))
    : [];
  const rawU = clean(userStroke), rawT = clean(targetStroke);
  const u = rawU.length > 1 ? resample(rawU, step) : rawU;
  const t = rawT.length > 1 ? resample(rawT, step) : rawT;
  if (!u.length || !t.length) return { match: false, coverage: 0, precision: 0 };

  let cov = 0;
  for (const tp of t) if (pointToPolylineDistance(tp, u) <= tol) cov++;
  let near = 0;
  for (const up of u) if (pointToPolylineDistance(up, t) <= ptol) near++;

  const coverage = cov / t.length;
  const precision = near / u.length;
  return { match: coverage >= minCov && precision >= minPrec, coverage, precision };
}

const partEvidenceCache = new WeakMap();
const drawingEvidenceCache = new WeakMap();
const letterGlyphs = new Set(Object.values(GLYPHS));
const nearestPath = (point, paths) => paths.reduce((best, path) =>
  Math.min(best, pointToPolylineDistance(point, path)), Infinity);
const isDotMark = (ink, target) => target.length > 0 && ink.length > 0 &&
  pathLen(target) <= 8 && pathLen(ink) <= 8 &&
  pointToPolylineDistance(target[Math.floor(target.length / 2)], ink) <= 6;

/** Actual drawn parts in glyph space. No order, direction or pen-lift requirement.
 * `guided`: the guide is on her paper, so it already says which letter is wanted.
 * There, lines that run on past the ends, a leaning stem, retracing and a second
 * try over the first are all that letter; only ink that is mostly elsewhere is not.
 * On empty copy paper (not guided) a whole extra bar still makes another letter. */
export function traceParts(strokes, glyph, { freshStart = false, copyModel = false, guided = false, free = false, afterStray = false } = {}) {
  const clean = toGlyphSpace(strokes, { x: 0, y: 0, w: 100, h: 100 });
  const letter = letterGlyphs.has(glyph);
  if (free && !letter && !guided) return freeDrawingParts(clean, glyph);
  // Letters keep their own rules exactly. A drawing (or garden mark) on its guide
  // must be mostly her lines along the picture: a dense zigzag or round-and-round
  // colouring can cross every part without drawing any of them.
  const inkFits = (placement, form) => letter
    ? (guided ? mostlyLetterInk(placement, form) : hasOnlyLetterInk(placement, form, { runOn: copyModel }))
    : (!guided || mostlyDrawingInk(placement, form));
  // The picture reading below is for a drawing on its guide; empty paper keeps
  // the shared rules until it gets its own placement.
  const drawingPaper = !letter && guided;
  // Blank paper fits her letter by its lines (below), which costs a moment at each
  // lift: only once there is enough ink for it to be a whole letter, or half of one.
  let shareMemo = null;
  const share = () => shareMemo ??= inkShare(clean, glyph);
  let best = tracePlacement(clean, glyph, drawingPaper);
  if (best.count === glyph?.strokes?.length && inkFits(clean, glyph)) return best;
  if (best.count === glyph?.strokes?.length) best = { matched: new Set(), count: 0, next: 0 };
  // A drawing on its guide may be drawn as single lines where the guide is an outline
  // (a one-line candy cane): read where she drew it against that form too.
  if (drawingPaper) for (const form of recognitionGlyphs(glyph)) {
    if (form === glyph || drawnAsTaught(form, best.matched)) continue;
    const read = tracePlacement(clean, form, true);
    const whole = read.count === form.strokes.length;
    if (whole && !mostlyDrawingInk(clean, form)) continue;
    const matched = mapParts(read.matched, form, glyph);
    if (whole && matched.size === glyph.strokes.length) return { matched, count: matched.size, next: glyph.strokes.length };
    if (!whole && matched.size > best.count) best = { matched, count: matched.size, next: nextMissing(matched, glyph) };
  }
  // While she is still writing on the guide, a leaning stem she has already drawn
  // shows as drawn, so the part that lights up as missing is really the missing one.
  // Only adds parts to what the ink as drawn already shows; never finishes a letter.
  if (guided && letter && best.count < glyph.strokes.length) {
    for (const leaned of leanPlacements(clean, glyph)) {
      const partial = tracePlacement(leaned, glyph, drawingPaper);
      if (partial.count > best.count && partial.count < glyph.strokes.length && [...best.matched].every(index => partial.matched.has(index))) best = partial;
    }
  }
  // On its guide a drawing is read where she drew it, part by part (above).
  // Stretching her whole picture onto the guide's box would let a scribble that
  // happens to fill the box, or half a line, stand in for the picture.
  // Placements read a whole letter only, so on blank paper they wait until there is
  // about a whole letter's worth of ink. The first whole reading ends the search.
  const forms = !letter && guided ? [] : letter && copyModel && share() < 0.6 ? [] : recognitionGlyphs(glyph);
  forms: for (const form of forms) {
    for (const placement of placementsFor(clean, form, { letter, copyModel, share })) {
      if (form === glyph && placement === clean) continue;
      const result = tracePlacement(placement, form, drawingPaper);
      // Whole-shape fitting has no authority to move an unfinished part cue.
      // Otherwise a missing outer feature could stretch its neighbor into that
      // feature while losing a different part. All parts must pass together.
      if (result.count !== form.strokes.length) continue;
      if (!inkFits(placement, form)) continue;
      const mapped = form === glyph ? result.matched : new Set([...result.matched].flatMap(index => form.parts?.[index] || []));
      if (mapped.size > best.count) {
        const next = glyph.strokes.findIndex((_path, index) => !mapped.has(index));
        best = { matched: mapped, count: mapped.size, next: next < 0 ? glyph.strokes.length : next };
        if (best.count === glyph.strokes.length) break forms;
      }
    }
  }
  // Blank paper: an unfinished letter is read where she wrote it as well (fitted by its
  // lines, as above), so the part she has not drawn can light beside the parts she
  // has, at her size. This never finishes a letter; a whole one needs the tests above.
  if (letter && copyModel && best.count < glyph.strokes.length && share() >= 0.4) {
    const fit = fitTransform(clean, glyph, { letter: true, even: true });
    const partial = fit && tracePlacement(applyFit(clean, fit), glyph, false);
    if (partial && partial.count > 0 && partial.count >= best.count && partial.count < glyph.strokes.length) best = { ...partial, frame: fitFrame(fit) };
  }
  // On guided Meadow paper she can lift her finger and write the whole letter
  // again after a false start. The new run must pass every original part test
  // on its own. Never subtract an extra bar from the end of a different letter.
  if (freshStart && best.count < glyph.strokes.length && clean.length > 1) {
    let first = clean.length;
    while (first > 0 && inkFits([clean[first - 1]], glyph)) first--;
    if (first > 0 && first < clean.length) {
      const fresh = traceParts(clean.slice(first), glyph, { copyModel, guided });
      if (fresh.count === glyph.strokes.length) return { ...fresh, recognizedFrom: first };
    }
  }
  // A garden mark or a Draw along picture on its guide: a stray scribble first must
  // not lock the picture she draws after it (B8 kid check, Dec 9). Read again from
  // just after each line that is no part of the picture on its own (a small knot or
  // eye may not be either, so every such line is tried). What she drew after it
  // must pass every test on its own.
  if (drawingPaper && !afterStray && best.count < glyph.strokes.length && clean.length > 1) {
    for (let first = 1; first < clean.length; first++) {
      if (inkFits([clean[first - 1]], glyph)) continue;
      const fresh = traceParts(clean.slice(first), glyph, { guided, afterStray: true });
      if (fresh.count === glyph.strokes.length) return { ...fresh, recognizedFrom: first };
    }
  }
  return best;
}

/** Empty paper with the picture beside it (copy), or with nothing (from memory).
 * She draws it where she likes and as big as she likes: find where her picture sits
 * against the model (one size, a little wider or narrower, any place), then read it
 * part by part exactly as on its guide. A scribble, a dot or half a picture is not
 * a picture. Letters never come here. */
export function freeDrawingParts(strokes, glyph) {
  let best = readFreeDrawing(strokes, glyph);
  // A stray line beside a half-drawn picture (a slip, a test mark) can pull the whole
  // fit off it. Read again without each one of her lines, for the parts she has and
  // where she drew them. This never finishes a picture: a whole one is read with all
  // her lines, above (the help sweeps the stray line, then it finishes).
  if (best.count < glyph.strokes.length && strokes.length > 1 && strokes.length <= FREE_LEAVE_ONE_OUT) {
    for (let skip = 0; skip < strokes.length; skip++) {
      const read = readFreeDrawing(strokes.filter((_path, i) => i !== skip), glyph);
      if (read.count > best.count && read.count < glyph.strokes.length) best = read;
    }
  }
  return best;
}
const FREE_LEAVE_ONE_OUT = 6;
function readFreeDrawing(strokes, glyph) {
  let best = { matched: new Set(), count: 0, next: 0 };
  // The picture's own parts, or the same parts drawn as single lines (drawings.js).
  for (const form of recognitionGlyphs(glyph)) {
    if (form !== glyph && drawnAsTaught(form, best.matched)) continue;
    const fit = fitTransform(strokes, form);
    if (!fit) continue;
    const placed = applyFit(strokes, fit);
    const read = tracePlacement(placed, form, true);
    if (read.count === form.strokes.length && !mostlyDrawingInk(placed, form)) continue;
    const matched = mapParts(read.matched, form, glyph);
    const whole = matched.size === glyph.strokes.length;
    if (whole || matched.size > best.count) {
      best = { matched, count: matched.size, next: nextMissing(matched, glyph), placed, frame: fitFrame(fit) };
      if (whole) break;
    }
  }
  return best;
}
/** Where to read a whole letter, in order, made only as they are needed: as drawn and
 * by its outline; on blank paper also fitted by its lines (her letter sits wherever
 * and is as big as she made it, and run-on ends stretch its outline: one size, a slight
 * stretch and lean, any place); then a gently straightened copy of each (a preschool
 * stem leans). Every part is still checked in each. */
function* placementsFor(clean, form, { letter, copyModel, share }) {
  const bases = recognitionPlacements(clean, form, copyModel);
  yield* bases;
  if (letter && copyModel && share() >= 0.7) {
    const fitted = fitPicture(clean, form, { letter: true, whole: true });
    if (fitted) { bases.push(fitted); yield fitted; }
  }
  if (letter) for (const base of bases) yield* leanPlacements(base, form);
}

/** How much of a whole letter her ink could be, at her own size: its length over its
 * extent, against the model's. A stem alone is about a third of an R. */
function inkShare(strokes, glyph) {
  const points = strokes.flat();
  if (points.length < 2) return 0;
  const targets = targetStrokes(glyph);
  const ink = bounds(points), model = bounds(targets.flat());
  const length = strokes.reduce((sum, path) => sum + pathLen(path), 0);
  const modelLength = targets.reduce((sum, path) => sum + pathLen(path), 0);
  if (!modelLength) return 0;
  return (length / Math.max(1, ink.w, ink.h)) / (modelLength / Math.max(1, model.w, model.h));
}
/** A one-line form is for parts she did not draw as taught: an outline she did draw
 * is never read a second time as the line down its middle. */
const drawnAsTaught = (form, matched) => Array.isArray(form.lineParts) && form.lineParts.length > 0 && form.lineParts.every(i => matched.has(i));
/** A variant's matched parts as the guide's own part numbers. */
function mapParts(matched, form, glyph) {
  return form === glyph ? matched : new Set([...matched].flatMap(index => form.parts?.[index] || []));
}
function nextMissing(matched, glyph) {
  const next = glyph.strokes.findIndex((_path, index) => !matched.has(index));
  return next < 0 ? glyph.strokes.length : next;
}

const FIT_SCALES = [0.8, 0.9, 1, 1.1, 1.22], FIT_ASPECTS = [0.85, 1, 1.18];
/** Her whole picture moved and resized onto the model's place, or null when there is
 * too little of it to be a picture. Only one size and one slight stretch for the whole
 * picture: parts out of place stay out of place. */
export function fitPicture(strokes, glyph, options = {}) {
  const fit = fitTransform(strokes, glyph, options);
  return fit ? applyFit(strokes, fit) : null;
}
const applyFit = (strokes, { sx, sy, dx, dy, ix, iy, gx, gy, h = 0 }) =>
  strokes.map(path => path.map(p => ({ ...p, x: gx + ((p.x - ix) - h * (p.y - iy)) * sx + dx, y: gy + (p.y - iy) * sy + dy })));
/** Where the model's 0..100 box sits on her paper (in her ink's glyph space) under a fit:
 * the frame a missing part is shown in, beside the parts she drew (her lean aside). */
const fitFrame = ({ sx, sy, dx, dy, ix, iy, gx, gy }) => ({ x: ix - (gx + dx) / sx, y: iy - (gy + dy) / sy, w: 100 / sx, h: 100 / sy });

// A letter on blank paper also leans (a preschool stem drifts sideways as it comes
// down) and its run-on ends make its outline up to a third bigger than the letter.
const LETTER_FIT_SCALES = [0.8, 0.9, 1, 1.1, 1.22, 1.36], LETTER_FIT_LEANS = [-0.16, -0.08, 0, 0.08, 0.16];
// A whole letter, fitted, is at least about as big as the model in both directions:
// her run-on ends only make it bigger. Shrinking another letter until its extra bar is
// short enough to hide along a line is not a fit (an H read as N).
const WHOLE_LETTER_MIN = 0.85;
// Nor is it more than half again as big in either direction (long run-on ends are about
// that): stretching a V twice as tall to fill a Y is not a fit either.
const WHOLE_LETTER_MAX = 1.6;
const tooBig = (scaled, model) => model >= 10 && scaled > WHOLE_LETTER_MAX * model;
const WHOLE_SHAPE_MIN = 0.6, WHOLE_SHAPE_MAX = 1.65;
function fitTransform(strokes, glyph, { letter = false, whole = false, even = false } = {}) {
  const samples = strokes.flatMap(path => path.length > 1 ? resample(path, 3) : path);
  if (samples.length < 4) return null;
  const ink = bounds(samples), guide = bounds(targetStrokes(glyph).flat());
  const extent = Math.max(ink.w, ink.h);
  if (extent < FREE_MIN_EXTENT) return null;
  // A whole letter keeps roughly the model's shape: a short wide V is not a tall Y.
  if (whole && guide.w >= 10 && guide.h >= 10 && ink.h > 0) {
    const shape = (ink.w / ink.h) / (guide.w / guide.h);
    if (shape < WHOLE_SHAPE_MIN || shape > WHOLE_SHAPE_MAX) return null;
  }
  const field = guideField(glyph);
  const ix = ink.x + ink.w / 2, iy = ink.y + ink.h / 2, gx = guide.x + guide.w / 2, gy = guide.y + guide.h / 2;
  const base = Math.max(guide.w, guide.h) / extent;
  // `even` (an unfinished letter): also how much of the model lands on her lines.
  // Her ink alone fits better and better as it is shrunk onto the letter's busy middle
  // (a leg read as part of a bowl); the parts she did draw are only covered whole at
  // her real size. So the part she has not drawn yet shows at her size.
  const back = even ? inkField(samples, ink) : null;
  const model = even ? targetStrokes(glyph).flatMap(path => resample(path, 3)) : null;
  const score = (points, sx, sy, dx, dy, h = 0, every = 1) => {
    let total = 0;
    for (const p of points) {
      const d = fieldAt(field, gx + ((p.x - ix) - h * (p.y - iy)) * sx + dx, gy + (p.y - iy) * sy + dy);
      if (d < 7) total += 1 - d / 7;
    }
    if (back) for (let i = 0; i < model.length; i += every) {
      const g = model[i], py = iy + (g.y - gy - dy) / sy, px = ix + (g.x - gx - dx) / sx + h * (py - iy);
      const d = inkFieldAt(back, px, py) * sx;
      // Counted twice: her run-on ends would otherwise pull her letter smaller.
      if (d < 7) total += 2 * (1 - d / 7);
    }
    return total;
  };
  // The wider letter search looks at every other sample and coarser steps first.
  const coarse = letter ? samples.filter((_p, i) => i % 2 === 0) : samples, step = letter ? 4 : 3;
  let best = null;
  // `even`: an unfinished letter says nothing about the proportions of the part it
  // lacks, so it keeps the model's own (one size both ways).
  for (const h of letter ? LETTER_FIT_LEANS : [0]) for (const k of letter ? LETTER_FIT_SCALES : FIT_SCALES) for (const a of even ? [1] : FIT_ASPECTS) {
    const sx = base * k * Math.sqrt(a), sy = base * k / Math.sqrt(a);
    if (whole && (sx * ink.w < WHOLE_LETTER_MIN * guide.w || sy * ink.h < WHOLE_LETTER_MIN * guide.h ||
      tooBig(sx * ink.w, guide.w) || tooBig(sy * ink.h, guide.h))) continue;
    for (let dx = -12; dx <= 12; dx += step) for (let dy = -12; dy <= 12; dy += step) {
      const total = score(coarse, sx, sy, dx, dy, h, 2);
      if (!best || total > best.total) best = { total, sx, sy, dx, dy, h };
    }
  }
  if (!best) return null;
  if (letter) best.total = score(samples, best.sx, best.sy, best.dx, best.dy, best.h);
  for (const hh of letter ? [-0.04, 0, 0.04] : [0]) for (const k of [whole ? 1 : 0.97, 1, 1.03]) for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
    const total = score(samples, best.sx * k, best.sy * k, best.dx + dx, best.dy + dy, best.h + hh);
    if (total > best.total) best = { total, sx: best.sx * k, sy: best.sy * k, dx: best.dx + dx, dy: best.dy + dy, h: best.h + hh };
  }
  const { sx, sy, dx, dy, h } = best;
  return { sx, sy, dx, dy, ix, iy, gx, gy, h };
}
const FREE_MIN_EXTENT = 12;

/** Distance from points around her ink to her ink (every 2 units, 20 units around). */
function inkField(samples, ink) {
  const step = 2, margin = 20, x0 = ink.x - margin, y0 = ink.y - margin;
  const w = Math.ceil((ink.w + 2 * margin) / step) + 1, h = Math.ceil((ink.h + 2 * margin) / step) + 1;
  const field = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + i * step, y = y0 + j * step;
    let best = Infinity;
    for (const p of samples) { const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); if (d < best) best = d; }
    field[j * w + i] = Math.sqrt(best);
  }
  return { x0, y0, w, h, step, field };
}
function inkFieldAt({ x0, y0, w, h, step, field }, x, y) {
  const i = Math.round((x - x0) / step), j = Math.round((y - y0) / step);
  return i < 0 || j < 0 || i >= w || j >= h ? Infinity : field[j * w + i];
}

/** Guided paper: most of her ink lies on the letter's road and most of it runs
 * along the letter rather than across it. Run-on ends, a lean, retraced lines and
 * a second attempt all keep to the letter; back-and-forth or round-and-round
 * scribbling either spreads off the road or crosses the letter's lines. */
export function guidedInk(strokes, glyph, nearDistance = GUIDED_NEAR, reach = 3) {
  const targets = targetStrokes(glyph);
  let all = 0, near = 0, along = 0, far = 0;
  for (const path of strokes) {
    const samples = path.length > 1 ? resample(path, THRESHOLDS.sampleStep) : path;
    for (let at = 0; at < samples.length; at++) {
      const point = samples[at];
      all++;
      let distance = Infinity, part = null;
      for (const target of targets) {
        const d = pointToPolylineDistance(point, target);
        if (d < distance) { distance = d; part = target; }
      }
      if (distance <= nearDistance) near++;
      if (distance > GUIDED_FAR) far++;
      if (distance > THRESHOLDS.tolerance || samples.length < 3) continue;
      const before = samples[Math.max(0, at - reach)], after = samples[Math.min(samples.length - 1, at + reach)];
      if (runsAlong(point, before, after, part)) along++;
    }
  }
  return { near: all ? near / all : 0, along: all ? along / all : 0, far: all ? far / all : 0 };
}
function runsAlong(point, before, after, part) {
  let nearest = 0, best = Infinity;
  for (let i = 0; i < part.length; i++) {
    const d = Math.hypot(part[i].x - point.x, part[i].y - point.y);
    if (d < best) { best = d; nearest = i; }
  }
  const a = part[Math.max(0, nearest - 3)], b = part[Math.min(part.length - 1, nearest + 3)];
  const ux = after.x - before.x, uy = after.y - before.y, vx = b.x - a.x, vy = b.y - a.y;
  const size = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  return size > 0 && Math.abs(ux * vx + uy * vy) / size >= GUIDED_ALONG_COS;
}
function mostlyLetterInk(strokes, glyph) {
  // "Along" is read over about 24 units of her line, not 9: a shaky hand's line
  // meanders either side of the letter but still runs along it, while scribbling
  // crosses it however far you look (A2 #4, Dec 9: a wobble of 5 lost every letter).
  const { near, along } = guidedInk(strokes, glyph, GUIDED_NEAR, LETTER_ALONG_REACH);
  return near >= GUIDED_NEAR_SHARE && along >= GUIDED_ALONG_SHARE;
}
const GUIDED_NEAR = 7, GUIDED_NEAR_SHARE = 0.62, GUIDED_ALONG_COS = 0.85, GUIDED_ALONG_SHARE = 0.55, LETTER_ALONG_REACH = 8;

/** Guided drawing paper: the same test with a little more room, because a picture's
 * parts each land a few steps off on their own (see tests/helpers/child-drawing.js). */
export function mostlyDrawingInk(strokes, glyph) {
  const { near, along, far } = guidedInk(strokes, glyph, DRAWING_NEAR);
  if (near < DRAWING_NEAR_SHARE || along < DRAWING_ALONG_SHARE || far > DRAWING_FAR_SHARE) return false;
  // A grid of zigzags over a picture that fills the paper is near every line;
  // it is also several pictures' worth of ink. Twice over, with run-on ends, is not.
  const picture = targetStrokes(glyph).reduce((sum, path) => sum + pathLen(path), 0);
  const ink = strokes.reduce((sum, path) => sum + pathLen(path), 0);
  return !picture || ink <= picture * DRAWING_MAX_INK;
}
// Far ink is what colouring in or a zigzag leaves between the lines: a child's
// picture, run-on ends and second tries included, keeps almost all ink on it.
const DRAWING_MAX_INK = 5, GUIDED_FAR = 12, DRAWING_NEAR = 9, DRAWING_NEAR_SHARE = 0.5, DRAWING_ALONG_SHARE = 0.4, DRAWING_FAR_SHARE = 0.15;

// Distance from every second unit of the paper (with a 20-unit margin) to the letter,
// so many small lean and shift candidates can be compared without re-measuring paths.
const FIELD_MIN = -20, FIELD_STEP = 2, FIELD_SIZE = 71;
const fieldCache = new WeakMap();
function guideField(glyph) {
  let field = fieldCache.get(glyph);
  if (field) return field;
  const targets = targetStrokes(glyph);
  field = new Float32Array(FIELD_SIZE * FIELD_SIZE);
  for (let gy = 0; gy < FIELD_SIZE; gy++) for (let gx = 0; gx < FIELD_SIZE; gx++) {
    field[gy * FIELD_SIZE + gx] = nearestPath({ x: gx * FIELD_STEP + FIELD_MIN, y: gy * FIELD_STEP + FIELD_MIN }, targets);
  }
  fieldCache.set(glyph, field);
  return field;
}
const fieldAt = (field, x, y) => {
  const gx = Math.round((x - FIELD_MIN) / FIELD_STEP), gy = Math.round((y - FIELD_MIN) / FIELD_STEP);
  return gx < 0 || gy < 0 || gx >= FIELD_SIZE || gy >= FIELD_SIZE ? Infinity : field[gy * FIELD_SIZE + gx];
};
const LEAN_MAX = 0.24, LEAN_STEP = 0.03, SHIFT_X = 8, SHIFT_Y = 6;

/** The best gently straightened and shifted copy of her ink (lean up to about 13
 * degrees, shift up to 8 units), or nothing when the ink already sits best as drawn.
 * The top of the letter stays put, because that is where the start dot is. */
export function leanPlacements(strokes, glyph) {
  const field = guideField(glyph);
  const samples = strokes.flatMap(path => path.length > 1 ? resample(path, 3) : path);
  if (samples.length < 4) return [];
  const score = (k, dx, dy) => {
    let total = 0;
    for (const p of samples) {
      const d = fieldAt(field, p.x - k * (p.y - 12) + dx, p.y + dy);
      if (d < 7) total += 1 - d / 7;
    }
    return total;
  };
  let best = { total: score(0, 0, 0), k: 0, dx: 0, dy: 0 };
  for (let k = -LEAN_MAX; k <= LEAN_MAX + 1e-9; k += LEAN_STEP) {
    for (let dx = -SHIFT_X; dx <= SHIFT_X; dx += 2) for (let dy = -SHIFT_Y; dy <= SHIFT_Y; dy += 3) {
      const total = score(k, dx, dy);
      if (total > best.total + 1e-9) best = { total, k, dx, dy };
    }
  }
  if (!best.k && !best.dx && !best.dy) return [];
  return [strokes.map(path => path.map(point => ({ ...point, x: point.x - best.k * (point.y - 12) + best.dx, y: point.y + best.dy })))];
}

// Drawing parts: room around each part, ink near a joint may count for both parts
// that meet there, and how far one part may sit from its guide and still be read.
const DRAWING_MIN_TOLERANCE = 4.5, DRAWING_CLOSED_TOLERANCE = 8, DRAWING_OPEN_TOLERANCE = 10, DRAWING_SHARED_INK = 2;
// A short whisker or ray may leave a small gap where it meets the face it grows from.
const DRAWING_SEEK = 10, DRAWING_MAX_SHIFT = 6, DRAWING_OWN_LINE = 0.5, DRAWING_JOINT_GAP = 6, DRAWING_OWN_LENGTH = 0.5;

/** Where she put this one part: the typical step from the guide part to her own
 * line for it (median of the nearest-point offsets), at most a few units. A part
 * she did not draw has no line of hers nearby, so nothing moves. */
function partOffset(samples, paths) {
  if (!paths.length) return null;
  const xs = [], ys = [];
  for (const { point } of samples) {
    let best = null;
    for (const path of paths) {
      const hit = closestOnPolyline(point, path);
      if (hit && (!best || hit.d < best.d)) best = hit;
    }
    if (best && best.d <= DRAWING_SEEK) { xs.push(best.x - point.x); ys.push(best.y - point.y); }
  }
  if (xs.length < samples.length * 0.5) return null;
  // A small part (an eye, a knot) may only move a little, or it could be found in
  // the ink of whatever sits beside it.
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const { point } of samples) {
    left = Math.min(left, point.x); right = Math.max(right, point.x);
    top = Math.min(top, point.y); bottom = Math.max(bottom, point.y);
  }
  const limit = Math.max(1.5, Math.min(DRAWING_MAX_SHIFT, Math.max(right - left, bottom - top) * 0.25));
  const median = values => { const sorted = values.sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)]; };
  const clamp = value => Math.max(-limit, Math.min(limit, value));
  return { x: clamp(median(xs)), y: clamp(median(ys)) };
}

function closestOnPolyline(p, poly) {
  if (!poly.length) return null;
  if (poly.length === 1) return { x: poly[0].x, y: poly[0].y, d: Math.hypot(p.x - poly[0].x, p.y - poly[0].y) };
  let best = null;
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1], b = poly[i];
    const vx = b.x - a.x, vy = b.y - a.y, len2 = vx * vx + vy * vy;
    const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2)) : 0;
    const x = a.x + t * vx, y = a.y + t * vy, d = Math.hypot(p.x - x, p.y - y);
    if (!best || d < best.d) best = { x, y, d };
  }
  return best;
}

// On blank paper a preschool line runs on past where the part ends (or starts before
// it): a stem below the baseline, a leg off the corner. Ink that keeps going straight
// on from a part's end, for this far, is still that part: at a free end, or at a
// corner where it meets one other part's end (N, the top of A). Not where it runs into
// the middle of another part (R's leg at the bowl) or three parts meet (the middle of
// Y): more line there would be another letter's line (X).
// A whole extra bar is not run-on either: it leaves sideways or runs on far longer.
const RUN_ON = 18, JOINT = 6;
const runOnCache = new WeakMap();
function runOnTargets(glyph) {
  let hit = runOnCache.get(glyph);
  if (hit) return hit;
  const targets = targetStrokes(glyph);
  hit = targets.map((path, index) => {
    if (path.length < 3 || Math.hypot(path[0].x - path.at(-1).x, path[0].y - path.at(-1).y) < 1e-6) return path;
    const others = targets.filter((_p, i) => i !== index);
    const free = end => {
      let ends = 0;
      for (const other of others) {
        if (pointToPolylineDistance(end, other) > JOINT) continue;
        const atEnd = Math.hypot(end.x - other[0].x, end.y - other[0].y) <= JOINT || Math.hypot(end.x - other.at(-1).x, end.y - other.at(-1).y) <= JOINT;
        if (!atEnd) return false;
        ends++;
      }
      return ends <= 1;
    };
    const k = Math.min(path.length - 1, 4);
    const ray = (from, toward) => {
      const d = Math.hypot(from.x - toward.x, from.y - toward.y) || 1;
      return { x: from.x + (from.x - toward.x) / d * RUN_ON, y: from.y + (from.y - toward.y) / d * RUN_ON };
    };
    return [...(free(path[0]) ? [ray(path[0], path[k])] : []), ...path, ...(free(path.at(-1)) ? [ray(path.at(-1), path.at(-1 - k))] : [])];
  });
  runOnCache.set(glyph, hit);
  return hit;
}

// Blank paper: each longer line of hers runs along the letter for a good part of its
// length. A bar across a line (the middle of an H over the slant of an N) does not,
// however near it lies.
const BLANK_ALONG_SHARE = 0.4, BLANK_ALONG_MIN = 20;
function runsAlongLetter(samples, targets) {
  let along = 0;
  for (let at = 0; at < samples.length; at++) {
    const point = samples[at];
    let distance = Infinity, part = null;
    for (const target of targets) {
      const d = pointToPolylineDistance(point, target);
      if (d < distance) { distance = d; part = target; }
    }
    if (distance > THRESHOLDS.tolerance) continue;
    const before = samples[Math.max(0, at - LETTER_ALONG_REACH)], after = samples[Math.min(samples.length - 1, at + LETTER_ALONG_REACH)];
    if (runsAlong(point, before, after, part)) along++;
  }
  return along / samples.length >= BLANK_ALONG_SHARE;
}

function hasOnlyLetterInk(strokes, glyph, { runOn = false } = {}) {
  const targets = runOn ? runOnTargets(glyph) : targetStrokes(glyph);
  for (const path of strokes) {
    const samples = path.length > 1 ? resample(path, THRESHOLDS.sampleStep) : path;
    if (runOn && samples.length * THRESHOLDS.sampleStep > BLANK_ALONG_MIN && !runsAlongLetter(samples, targets)) return false;
    let outside = 0, outsideTotal = 0;
    for (const point of samples) {
      outside = nearestPath(point, targets) > 7 ? outside + 1 : 0;
      if (outside) outsideTotal++;
      // A whole extra leg/bar/closure is another letter, even if it also contains
      // the requested letter. Short bounces and ordinary pen wobble remain safe.
      if (outside * THRESHOLDS.sampleStep > 12) return false;
    }
    if (outsideTotal * THRESHOLDS.sampleStep > 18 && outsideTotal / samples.length > .3) return false;
  }
  return true;
}

export function tracePlacement(strokes, glyph, drawing = false) {
  const targets = targetStrokes(glyph);
  const matched = new Set();
  if (!targets.length) return { matched, next: 0, count: 0 };
  // Letters keep the tight part rules they were tuned with. A drawing's parts touch
  // (a knot under a balloon, a string from the knot) and each lands a few steps off
  // on its own, so a drawing part gets a little more room and is read where she put it.
  // `drawing` comes from the paper she is on, never from a recognition variant:
  // a letter's handwriting variants are not in GLYPHS but are still letters.
  const cache = drawing ? drawingEvidenceCache : partEvidenceCache;
  let evidence = cache.get(glyph);
  if (!evidence) {
    evidence = targets.map((path, index) => {
      const others = targets.filter((_path, i) => i !== index);
      const closed = path.length > 2 && Math.hypot(path[0].x - path.at(-1).x, path[0].y - path.at(-1).y) < 1e-6;
      return path.map((point, at) => {
        const before = path[closed ? (at - 4 + path.length - 1) % (path.length - 1) : Math.max(0, at - 4)];
        const after = path[closed ? (at + 4) % (path.length - 1) : Math.min(path.length - 1, at + 4)];
        const room = nearestPath(point, others) * 0.7;
        return { point, tangent: { x: after.x - before.x, y: after.y - before.y },
          tolerance: drawing
            ? Math.min(closed ? DRAWING_CLOSED_TOLERANCE : DRAWING_OPEN_TOLERANCE, Math.max(DRAWING_MIN_TOLERANCE, room))
            : Math.min(closed ? 7 : THRESHOLDS.tolerance, Math.max(3, room)) };
      });
    });
    cache.set(glyph, evidence);
  }
  // Precision uses the whole shape, so one joined N remains valid. An unrelated
  // stroke merely crossing the letter is not evidence of a drawn part.
  const eligible = toGlyphSpace(strokes, { x: 0, y: 0, w: 100, h: 100 })
    .map(path => path.length > 1 ? resample(path, THRESHOLDS.sampleStep) : path)
    .filter(path => path.length > 0 && path.filter(point =>
      nearestPath(point, targets) <= THRESHOLDS.precisionTolerance).length / path.length >= MATCH.precision);
  const matchParts = (ink) => {
    const matches = new Set();
    // Ink close to two neighboring parts cannot be counted twice for both entire
    // parts. Split a recognition copy at those ownership boundaries so filtering
    // never invents a connecting line across a gap in the child's real stroke.
    const owned = targets.map(() => []);
    // A drawing also keeps the ink that is plainly this part's own (no sharing at a
    // joint): only that ink may say where she put the part.
    const own = targets.map(() => []);
    const collect = (into, path, distances, index, slack) => {
      let run = [];
      for (let at = 0; at < path.length; at++) {
        if (distances[at][index] <= Math.min(...distances[at]) + slack) run.push(path[at]);
        else if (run.length) { into[index].push(run); run = []; }
      }
      if (run.length) into[index].push(run);
    };
    for (const path of ink) {
      const distances = path.map(point => targets.map(target => pointToPolylineDistance(point, target)));
      for (let index = 0; index < targets.length; index++) {
        collect(owned, path, distances, index, drawing ? DRAWING_SHARED_INK : .5);
        if (drawing) collect(own, path, distances, index, .5);
      }
    }
    if (ink.length) for (let index = 0; index < targets.length; index++) {
      // i and j have a six-unit dot guide. A small intentional tap near that
      // dot is handwriting too; it does not have to be a miniature line.
      if (ink.some(path => isDotMark(path, targets[index]))) {
        const dot = ink.find(path => isDotMark(path, targets[index]));
        if (!ink.some(path => pathLen(path) > 8 && nearestPath(dot[0], [path]) < 3)) matches.add(index);
        continue;
      }
      // Only a real short dot/dash supplies a dotted glyph's mark. Stretching an
      // undotted stem across the guide must not create its missing dot.
      if (pathLen(targets[index]) <= 8) continue;
      // A drawn part leaves a line of its own about as long as the part. The
      // nearest scraps of a mouth or a face edge beside an undrawn eye do not.
      if (drawing && own[index].reduce((sum, run) => sum + pathLen(run), 0) < (pathLen(targets[index])>=32 ? .62 : DRAWING_OWN_LENGTH) * pathLen(targets[index])) continue;
      let covered = 0, distinct = 0, missingRun = 0, longestMissing = 0, leadingMissing = 0, ownLine = 0;
      const offset = drawing ? partOffset(evidence[index], own[index]) : null;
      for (const sample of evidence[index]) {
        const point = offset ? { x: sample.point.x + offset.x, y: sample.point.y + offset.y } : sample.point;
        const distance = nearestPath(point, ink);
        if (distance <= THRESHOLDS.tolerance) covered++;
        const following = distance <= sample.tolerance && owned[index].some(path =>
          pointToPolylineDirectionDistance(point, sample.tangent, path) <= sample.tolerance);
        if (following && drawing && own[index].some(path =>
          pointToPolylineDirectionDistance(point, sample.tangent, path) <= sample.tolerance)) ownLine++;
        if (following) { distinct++; missingRun = 0; }
        else {
          missingRun++;
          longestMissing = Math.max(longestMissing, missingRun);
          if (!distinct) leadingMissing++;
        }
      }
      // A whole missing side must remain open even when the other sides supply
      // enough total coverage. Closed paths join the first/last uncovered run;
      // this checks the actual shape, never a required drawing start or order.
      const path = targets[index];
      if (path.length > 1 && Math.hypot(path[0].x - path.at(-1).x, path[0].y - path.at(-1).y) < 1e-6) {
        longestMissing = Math.max(longestMissing, Math.min(evidence[index].length, leadingMissing + missingRun));
      }
      // A drawing part also needs a line that is plainly its own for most of its
      // length: the edge of a petal beside a leaf is not the leaf.
      if (drawing && ownLine / evidence[index].length < DRAWING_OWN_LINE) continue;
      if (covered / evidence[index].length >= THRESHOLDS.coverageTier2 &&
          distinct / evidence[index].length >= .74 &&
          (longestMissing / evidence[index].length <= 0.2 || (drawing && longestMissing * THRESHOLDS.sampleStep <= DRAWING_JOINT_GAP)) &&
          longestMissing * THRESHOLDS.sampleStep <= THRESHOLDS.tolerance) matches.add(index);
    }
    return matches;
  };
  const found = matchParts(eligible);
  for (const index of found) matched.add(index);
  const next = targets.findIndex((_path, index) => !matched.has(index));
  return { matched, next: next < 0 ? targets.length : next, count: matched.size };
}

export class Tracer {
  constructor(hostEl, opts = {}) {
    const {
      glyph, level = 0, handedness = "right", allowFinger = true, style, toolHost = null,
      onResult, onStroke, onProgress, onStrokeEnd, detectScribble = level < 3, autoEvaluate = true,
    } = opts;

    this.host = hostEl;
    // Optional caller-owned toolbar host. Only our wrapper is mounted/removed there;
    // the drawing surface then needs no space reserved for tools.
    this.toolHost = toolHost;
    const selected = resolveGlyph(glyph) || GLYPHS.A;
    this.char = typeof glyph === "string" && GLYPHS[glyph] ? glyph : (selected.id || selected.name || "A");
    this.glyph = selected;
    this.level = level;
    this.handedness = handedness;
    this.onResult = onResult || (() => {});
    this.onStroke = onStroke || (() => {});
    this.onProgress = onProgress || (() => {});
    this.onStrokeEnd = onStrokeEnd || (() => {});
    this.detectScribble = !!detectScribble;
    this.autoEvaluate = !!autoEvaluate;
    this.pictureGuide = !!opts.pictureGuide;
    this.wordPaper = !!opts.wordPaper;
    // Name writing's points stage: on level 2, only where each part starts, turns
    // and ends, no line. Read exactly like the dots.
    this.points = !!opts.points && this.level === 2;
    // A drawing on empty paper (copy, from memory) is read wherever she drew it.
    this.freePaper = !!opts.freePaper;
    this.onQuiet = opts.onQuiet;
    // How long a quiet paper waits before it asks onQuiet (and rechecks paused ink).
    this.quietMs = Number.isFinite(opts.quietMs) && opts.quietMs > 0 ? opts.quietMs : SAFETY_MS;
    // Opt-in: after a lift that leaves the letter unfinished, light the parts still
    // missing and tell the host how many whole tries have not landed.
    this.onMiss = typeof opts.onMiss === 'function' ? opts.onMiss : null;
    // Opt-in: after the broom, Undo on the empty paper brings every line back. Hosts that
    // keep their own "bring it back" button leave this off.
    this.undoClear = !!opts.undoClear;
    this._swept = null;
    this._missAt = 0;
    this._missFrom = 0;
    this._tries = 0;
    this._tryMark = 0;

    this._gap = null;
    this.strokeIndex = 0;
    this.done = false;
    this._matchedStrokes = new Set();
    this._traceRevision = 0;
    this._resultSent = false;
    this._lastInputAt = 0;
    this._nudgeFrom = 0;
    this._nextNudgeAt = 0;
    this._idleChecked = false;
    this._hand = null;
    this._raf = 0;
    this._bufDirty = true;
    this._resizePending = false;

    injectStyle();
    this._build();
    this.ink = new InkLayer(this.inkCanvas, { style: { kind: "rainbow", width: 10, ...(style || {}) } });
    this.pen = new PenInput(this.inkCanvas, {
      allowFinger,
      restingTouch: opts.restingTouch,
      onStrokeStart: (pt, event) => this._onStart(pt, event?.pointerType),
      onStrokeMove: (pt) => this._onMove(pt),
      onStrokeEnd: (pts, info) => this._onEnd(pts, info),
      onHover: (pt) => this.onStroke(pt, "hover"),
      onPredict: (pt) => this.ink.predict(pt),
    });

    this._ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => this.resize()) : null;
    if (this._ro) this._ro.observe(this.el);
    this._onWinResize = () => this.resize();
    if (typeof addEventListener === "function") addEventListener("resize", this._onWinResize);
    this._onVisibility = () => this._touched();
    document.addEventListener?.("visibilitychange", this._onVisibility);
    this._idleOffs = [on("session:end", this._onVisibility), on("session:reset", this._onVisibility),
      on('stroke:move', point => {
        if (this.pen?.drawing && this.pen.activeType === point.pointerType) scratch(point.v);
      })];

    this.resize();
    this._loopBound = (now) => this._loop(now);
    this._raf = requestAnimationFrame(this._loopBound);
  }

  // ------------------------------------------------------------------- DOM

  _build() {
    const el = document.createElement("div");
    el.className = "rv-tracer";
    el.innerHTML =
      '<canvas class="rv-tracer__guide"></canvas>' +
      '<canvas class="rv-tracer__ink"></canvas>' +
      '<div class="rv-tracer__tools"></div>';
    this.host.appendChild(el);
    this.el = el;
    this.guideCanvas = el.querySelector(".rv-tracer__guide");
    this.inkCanvas = el.querySelector(".rv-tracer__ink");
    this.tools = el.querySelector(".rv-tracer__tools");
    this._buttonCleanups = [];
    if (this.toolHost) {
      this.tools.classList.add("rv-tracer__tools--external");
      this.toolHost.appendChild(this.tools);
    }

    this._buttons = [
      this._button("undo", "Undo", P.sky, ICONS.undo, () => this.undo()),
      this._button("clear", "Clear", P.peach, ICONS.clear, () => this.clear()),
      this._button("show", "Show me", P.lemon, ICONS.show, () => this.showMe()),
    ];
    for (const b of this._buttons) this.tools.appendChild(b);
  }

  _button(kind, label, color, svg, fn) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "rv-btn rv-btn--" + kind;
    b.style.background = color;
    b.setAttribute("aria-label", label);   // never rendered: she cannot read
    b.innerHTML = svg;
    // Same-frame press, soft overshoot on release (style bible motion table).
    const press = () => b.classList.add("is-press");
    const release = () => b.classList.remove("is-press");
    const click = (e) => { e.preventDefault(); release(); fn(); };
    const listeners = { pointerdown: press, pointerup: release, pointercancel: release, pointerleave: release, click };
    for (const [type, handler] of Object.entries(listeners)) b.addEventListener(type, handler);
    this._buttonCleanups.push(() => {
      for (const [type, handler] of Object.entries(listeners)) b.removeEventListener(type, handler);
    });
    return b;
  }

  // ---------------------------------------------------------------- layout

  resize() {
    if (!this.el) return;
    if (this.pen && this.pen.drawing) {
      this._resizePending = true;
      return;
    }
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    if (!w || !h) return;

    // Integrated phone tracing cards are square, so their own aspect ratio cannot tell us
    // where the child's wrist and the rest of the screen are. Follow the viewport when it
    // is available; the h>w fallback keeps isolated hosts and tests deterministic.
    const viewportPortrait = typeof window !== "undefined" && window.innerHeight > window.innerWidth;
    const portrait = viewportPortrait || h > w;
    this.tools.classList.toggle("rv-tracer__tools--row", portrait);
    this.tools.classList.toggle("rv-tracer__tools--left", this.handedness !== "left");
    this.tools.classList.toggle("rv-tracer__tools--right", this.handedness === "left");

    const button = Math.max(BUTTON_MIN, Math.min(BUTTON_MAX, Math.floor(Math.min(w, h) * 0.16)));
    this.el.style.setProperty("--rv-tool-size", button + "px");
    this.el.style.setProperty("--rv-tool-gap", TOOLS_PAD + "px");
    if (this.toolHost) {
      this.tools.style.setProperty("--rv-tool-size", button + "px");
      this.tools.style.setProperty("--rv-tool-gap", TOOLS_PAD + "px");
    }
    const gutter = button + TOOLS_PAD * 2;
    // Keep the guide generous on small phones. The edge gutter still protects every tool,
    // while the slightly tighter guide padding gives the child's mark a little more room.
    const g = {
      gutterLeft: 0,
      gutterRight: 0,
      gutterBottom: 0,
      pad: portrait ? 0.035 : 0.045,
    };
    if (!this.toolHost && portrait) {
      g.gutterBottom = gutter;
      g.alignY = 0.46;    // a letter sits better a little above centre, out of her wrist's way
    } else if (!this.toolHost && this.handedness === "left") g.gutterRight = gutter;
    else if (!this.toolHost) g.gutterLeft = gutter;

    const oldBox = this.box;
    this.box = glyphBox(w, h, this.glyph, g);

    // The guide canvas is ours; the ink canvas belongs to InkLayer, which knows how to
    // resize without throwing her ink away.
    const dpr = (typeof devicePixelRatio === "number" && devicePixelRatio) || 1;
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (this.guideCanvas.width !== bw || this.guideCanvas.height !== bh) {
      this.guideCanvas.width = bw;
      this.guideCanvas.height = bh;
    }
    this.gctx = this.guideCanvas.getContext("2d");
    if (this.gctx) this.gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._buf = null;
    this._bufDirty = true;

    if (this.ink) {
      // Keep her ink locked to the letter when the tablet turns over.
      const strokes = this.ink.strokes();
      this.ink.resize();
      if (oldBox && strokes.length && (oldBox.w !== this.box.w || oldBox.x !== this.box.x || oldBox.y !== this.box.y)) {
        this.ink.load(rescale(strokes, oldBox, this.box));
      }
    }
  }

  // ----------------------------------------------------------------- input

  /** Any real contact resets the idle clock, the nudge and the safety net. */
  _touched() {
    this._lastInputAt = now();
    this._nudgeFrom = 0;
    // A touch cancels the visual immediately, but does not reset the minimum
    // spacing between demonstrations.
    this._idleChecked = false;
    this._missAt = 0;
    this._missLateAt = 0;
    if (this._missFrom) { this._missFrom = 0; this._bufDirty = true; }
  }

  _onStart(pt, pointerType) {
    // She touched while the broom was taking only some of her lines: put them all back.
    if (this._sweepRestore) { const restore = this._sweepRestore; this._sweepRestore = null; restore(); }
    this._traceRevision++;
    this._touched();
    this.ink.pointerType = pointerType;
    sfx.play?.('ink_touch');
    this.ink.begin(pt);
    emit("stroke:start", { x: pt.x, y: pt.y, v: pt.v || 0, pointerType });
    this.onStroke(pt, "start");
  }

  _onMove(pt) {
    this._touched();
    this.ink.add(pt);
    this.onStroke(pt, "move");
    // 'stroke:move' is emitted once per frame by the ink layer, which is where the
    // sparkle trail wants it: one event per painted frame, not one per digitiser sample.
  }

  _onEnd(_pts, info = {}) {
    stopScratch();
    this._touched();
    if (info.discarded) {
      this.ink.undo();
      emit("stroke:end", { cancelled: true, discarded: true });
      this.onStrokeEnd(this.ink.strokes());
      this._flushResize();
      return;
    }
    const stroke = this.ink.end();
    emit("stroke:end", {});
    if (!stroke) { this._flushResize(); return; }

    const targets = targetStrokes(this.glyph);
    // Keep intentional dots on i/j. Elsewhere, a resting tip is not an attempt.
    const glyphStroke = toGlyphSpace([stroke], this.box)[0] || [];
    const dot = stroke.length < 3 && pathLen(stroke) < 8 && targets.some(target =>
      pathLen(target) <= 8 && glyphStroke.length &&
      pointToPolylineDistance(target[Math.floor(target.length / 2)], glyphStroke) <= 25 &&
      !targets.some(other => pathLen(other) > 8 && pointToPolylineDistance(glyphStroke[0], other) < 3));
    if (stroke.length < 3 && pathLen(stroke) < 8 && !dot) {
      this.ink.undo();
      this._flushResize();
      return;
    }

    const strokes = this.ink.strokes();
    if (this.autoEvaluate !== false && this.detectScribble) {
      const scored = scoreTrace(toGlyphSpace(strokes, this.box), this.glyph);
      if (scored.scribble) {
        this.onStrokeEnd(strokes);
        this._sendResult({ ...scored, tier: 0, reason: "scribble" });
        this._flushResize();
        return;
      }
    }
    this._syncProgress(strokes, true);
    this.onStrokeEnd(strokes);
    this._maybeFinish(strokes, targets);
    // Never leave an unfinished letter looking frozen: if she stays lifted, the
    // missing parts light up shortly (cancelled by her next touch).
    if (this.onMiss && !this.done && this.ink.strokes().length) this._missAt = now() + MISS_DELAY_MS;
    this._flushResize();
  }

  /** Parts of the letter her ink does not cover yet, in guide order. */
  missingParts() {
    return targetStrokes(this.glyph).map((_path, index) => index).filter(index => !this._matchedStrokes?.has(index));
  }

  _showMissing(t, late = false) {
    const missing = this.missingParts();
    const strokes = this.ink.strokes();
    if (!missing.length || !strokes.length) return;
    this._tries ||= 0;
    this._tryMark ||= 0;
    // A whole try is about a letter's worth of ink that did not finish it, so a
    // pause between the parts of a letter she is still writing never counts.
    const letterLength = targetStrokes(this.glyph).reduce((sum, path) => sum + pathLen(path), 0);
    const inkLength = toGlyphSpace(strokes, this.box).reduce((sum, path) => sum + pathLen(path), 0);
    this._tryMark = Math.min(this._tryMark, inkLength);
    const fresh = inkLength - this._tryMark;
    let counted = fresh >= (this._tries ? TRY_AGAIN : TRY_FIRST) * letterLength;
    const soon = this.level >= 3 && fresh >= TRY_SOON * letterLength;
    if (late) { if (counted || !soon) return; counted = true; }
    else if (!counted && soon) this._missLateAt = t + TRY_SOON_WAIT_MS;
    if (counted) { this._tries++; this._tryMark = inkLength; }
    // With a line on the paper the missing part lights at every lift. With no line
    // (the points, empty paper) lighting it during an ordinary pause would draw the
    // part for her: it waits for a whole try, then stays shown for this letter.
    if (counted) this._revealed = true;
    if (!this._lightsOnTry() || this._revealed) { this._missFrom = t; this._bufDirty = true; }
    // A quiet rub when the missing piece lights up. Pauses stay silent.
    if (counted) {
      this._repairPending = true;
      sfx.play?.('ink_hint');
    }
    emit('trace:missing', { char: this.char, missing, tries: this._tries });
    this.onMiss?.({ missing, tries: this._tries, counted });
  }

  /** Start the quiet clock now (the paper has just become visible and the letter has
   * been said). The parts that are lit as missing stay lit. */
  restartQuiet() {
    this._lastInputAt = now();
    this._idleChecked = false;
    this._nudgeFrom = 0;
  }

  /** Start counting whole tries again (after the game has helped). */
  resetTries() {
    this._tries = 0;
    this._tryMark = 0;
  }

  /** Light the parts still missing now, without counting a try (a gentle help after a
   * quiet while). On empty paper only once her own letter or picture has been found,
   * so they light on it. Once lit they light again at each lift on this paper. */
  lightMissing() {
    if (this.done || !this.ink?.strokes().length || !this.missingParts().length) return false;
    if (this.level >= 3 && !this._frame) return false;
    this._revealed = true;
    this._missFrom = now();
    this._bufDirty = true;
    return true;
  }

  /** No line on the paper: the missing part lights only after a whole try. */
  _lightsOnTry() { return this.points || this.level >= 3; }

  /** Name writing's points stage on (level 2 only) or off. */
  setPoints(on) {
    const v = !!on && this.level === 2;
    if (v === this.points) return;
    this.points = v;
    this._bufDirty = true;
  }

  /** The broom sweeps her ink off the paper, then the paper is clear. Resolves
   * false (and keeps every mark) if she touches the paper while it sweeps.
   * `keep`: indices into strokes() to leave where they are; only the rest fade,
   * and the kept lines never change or blink. */
  sweepAway({ keep = null } = {}) {
    if (this._sweeping) return this._sweeping;
    const revision = this._traceRevision;
    const el = this.el, canvas = this.inkCanvas;
    const button = this.tools?.querySelector('.rv-btn--clear');
    const all = this.ink.strokes();
    const kept = Array.isArray(keep) ? [...new Set(keep)].filter(i => Number.isInteger(i) && i >= 0 && i < all.length).sort((a, b) => a - b) : [];
    const partial = kept.length > 0 && kept.length < all.length && typeof this.ink.keepOnly === 'function';
    let ghost = null, ghostInk = null;
    if (partial) {
      // The lines that go are painted on a paper of their own above hers and fade there.
      const swept = all.map((_stroke, i) => i).filter(i => !kept.includes(i));
      if (el && typeof document !== 'undefined' && document.createElement) {
        ghost = document.createElement('canvas');
        ghost.className = 'rv-tracer__ghost';
        el.appendChild(ghost);
        ghostInk = new InkLayer(ghost, { style: this.ink.style, emitMove: false });
        ghostInk.load(all);
        ghostInk.keepOnly(swept);
      }
      this.ink.keepOnly(kept);
      this._sweepRestore = () => this.ink.load(all);
    }
    const fading = partial ? ghost : canvas;
    const motion = !motionReduced() && typeof fading?.animate === 'function';
    let broom = null, fade = null, travel = null;
    button?.classList.add('is-press');
    if (motion) {
      broom = document.createElement('div');
      broom.className = 'rv-tracer__broom';
      broom.innerHTML = ICONS.clear;
      el.appendChild(broom);
      const width = el.clientWidth || 300;
      travel = broom.animate([
        { transform: `translate(${-0.12 * width}px, 0) rotate(-18deg)` },
        { transform: `translate(${0.45 * width}px, 0) rotate(14deg)`, offset: .5 },
        { transform: `translate(${1.02 * width}px, 0) rotate(-10deg)` },
      ], { duration: SWEEP_MS, easing: 'ease-in-out', fill: 'forwards' });
      fade = fading.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SWEEP_MS * 0.9, easing: 'ease-in', fill: 'forwards' });
    }
    const done = new Promise(resolve => setTimeout(resolve, motion ? SWEEP_MS : 160));
    this._sweeping = done.then(() => {
      this._sweeping = null;
      button?.classList.remove('is-press');
      broom?.remove();
      travel?.cancel();
      const touched = !this.el || revision !== this._traceRevision || this.pen?.drawing;
      if (partial) {
        ghostInk?.destroy(); ghost?.remove();
        if (touched) { const restore = this._sweepRestore; this._sweepRestore = null; restore?.(); }
        else {
          this._sweepRestore = null;
          this.done = false;
          this._resultSent = false;
          this._syncProgress(this.ink.strokes(), false, true);
          this._touched();
          this.onStrokeEnd(this.ink.strokes());
        }
      } else if (!touched) this.clear();
      fade?.cancel();
      return !touched;
    });
    return this._sweeping;
  }

  _flushResize() {
    if (!this._resizePending) return;
    this._resizePending = false;
    this.resize();
  }

  _maybeFinish(strokes, targets, force = false) {
    if (this.autoEvaluate === false || this._resultSent) return;
    const enough = this.strokeIndex >= targets.length;
    if (!enough && !force) return;

    const copyModel = this.wordPaper && this.level === 3;
    const marks = toGlyphSpace(strokes.slice(this._recognizedFrom || 0), this.box);
    let r = scoreTrace(marks, this.glyph, { copyModel });
    // Blank paper: score her letter where its lines fit the model (see traceParts),
    // so run-on ends do not mark a whole letter down to a sparkle.
    if (copyModel && enough && !r.scribble && r.tier < 2) {
      for (const form of recognitionGlyphs(this.glyph)) {
        const placed = fitPicture(marks, form, { letter: true, whole: true });
        const fitted = placed && scoreTrace(placed, form);
        if (fitted && fitted.tier > r.tier) r = { ...fitted, scribble: r.scribble, strokeCountDelta: r.strokeCountDelta };
      }
    }
    if (force && !strokes.length) return;
    // Loading saved ink and the idle safety net use this path too. They must
    // retain the same explicit refusal as lifting the pen, without changing ink.
    if (this.detectScribble && r.scribble) {
      this._sendResult({ ...r, tier: 0, reason: 'scribble' });
      return;
    }
    // Several pen lifts or a pause do not make an unfinished shape complete.
    // Keep both the screen and tracer open for the remaining parts.
    if (!enough) return;
    this._sendResult(r);
  }

  _syncProgress(strokes, announce = false, notify = false) {
    const previous = this._matchedStrokes || new Set();
    const marks = toGlyphSpace(strokes, this.box);
    // A dense refused scribble can cross every part. Saved return and Undo must
    // preserve that ink without presenting it as a green, completed letter.
    const refused = this.detectScribble && scoreTrace(marks, this.glyph).scribble;
    const progress = refused ? { matched: new Set(), next: 0, count: 0 } : traceParts(marks, this.glyph, {
      freshStart: this.wordPaper && this.level < 3, copyModel: this.wordPaper && this.level === 3,
      guided: this.level < 3, free: this.freePaper && this.level >= 3,
    });
    this._recognizedFrom = progress.recognizedFrom || 0;
    // Empty paper: where the model's box sits on her own letter or picture, if found.
    this._frame = this.level >= 3 && progress.frame ? progress.frame : null;
    this._matchedStrokes = progress.matched;
    this.strokeIndex = progress.next;
    this._gap = this.pictureGuide && this.level<3
      ? pictureGap(targetStrokes(this.glyph)[progress.next],marks) : null;
    this._traceRevision = (this._traceRevision || 0) + 1;
    this._bufDirty = true;
    // One contact per useful lift, even if one line covers several parts.
    // The final lift already earns the scene's completion response.
    if (announce && progress.count > previous.size) {
      if (progress.count < targetStrokes(this.glyph).length) {
        sfx.play?.(this._repairPending ? 'ink_fix' : 'ink_step');
      }
      this._repairPending = false;
    }
    if (announce) for (const index of progress.matched) if (!previous.has(index)) {
      emit('trace:strokeOK', { idx: index, char: this.char });
    }
    if (notify || previous.size !== progress.count) this.onProgress(progress.count, targetStrokes(this.glyph).length);
  }

  _sendResult(result) {
    if (this._resultSent) return false;
    this._resultSent = true;
    this.done = true;
    this._bufDirty = true;
    emit("trace:result", { char: this.char, tier: result.tier, reason: result.reason || null, result });
    this.onResult(result);
    return true;
  }

  /** Keep an unfinished drawing editable after a gentle low-confidence result. */
  continueDrawing() {
    this.done = false;
    this._resultSent = false;
    this._bufDirty = true;
    this._touched();
  }

  // --------------------------------------------------------------- buttons

  undo() {
    if (this._swept && !this.pen?.drawing && !this.ink.strokes().length) {
      const lines = this._swept;
      this._swept = null;
      this.tools.classList.remove("is-swept");
      this.load(rescale(lines.strokes, lines.box, this.box));
      this._bufDirty = true;
      this._touched();
      this.onStrokeEnd(this.ink.strokes());
      return;
    }
    if (!this.ink.undo()) return;
    this._syncProgress(this.ink.strokes(), false, true);
    this.done = false;
    this._resultSent = false;
    this._bufDirty = true;
    this._touched();
    this.onStrokeEnd(this.ink.strokes());
  }

  /** Remove only the last interrupted tracing attempt, retaining earlier ink
   * and the corresponding guide position. Never used by free drawing. */
  discardLastAttempt() {
    this.undo();
    this.continueDrawing();
  }

  clear() {
    if (this.undoClear && this.ink.strokes().length) {
      this._swept = { strokes: this.ink.strokes(), box: { ...this.box } };
      this.tools.classList.add("is-swept");
    }
    this.ink.clear();
    this._revealed = false;
    this._matchedStrokes = new Set();
    this._traceRevision = (this._traceRevision || 0) + 1;
    this._gap = null;
    this.strokeIndex = 0;
    this.done = false;
    this._resultSent = false;
    this._bufDirty = true;
    this._touched();
    this.onProgress(0, targetStrokes(this.glyph).length);
    this.onStrokeEnd(this.ink.strokes());
  }

  /** The model's box in pixels: on empty paper, where her own letter or picture sits
   * once enough of it is read; otherwise the guide's box. */
  frameBox() {
    const f = this._frame, b = this.box;
    if (!f || !b) return b;
    return { x: b.x + f.x * b.w / 100, y: b.y + f.y * b.h / 100, w: f.w * b.w / 100, h: f.h * b.h / 100 };
  }

  /** "Show me": the soft hand walks the stroke she is on. Her pen still draws meanwhile.
   * `inFrame`: on empty paper, walk the missing part on her own drawing, at her size,
   * with nothing else drawn (Draw along help that keeps her lines). */
  showMe({ inFrame = false } = {}) {
    if (this._hand) this._hand.cancel();
    this._touched();
    const own = inFrame && this.level >= 3 && !!this._frame;
    const level = own ? this.level : Math.min(this.level, 2);   // at 3 and 4 the box is empty, so show the path anyway
    const count = targetStrokes(this.glyph).length;
    const index = Math.max(0, Math.min(this.strokeIndex, count - 1));
    this._hand = animateHand(this.gctx, this.glyph, own ? this.frameBox() : this.box, index, {
      level,
      redraw: (t) => this._paintGuide(t, level),
    });
    const h = this._hand;
    h.then(() => { if (this._hand === h) this._hand = null; });
    return h;
  }

  // ------------------------------------------------------------------ loop

  _loop(t) {
    this._raf = requestAnimationFrame(this._loopBound);
    if (!this.gctx || !this.box) return;

    if (!this._lastInputAt) this._lastInputAt = t;
    // Do not demonstrate or evaluate while a break or hidden page owns attention.
    // Start a fresh quiet period after returning instead of interrupting at once.
    const suspended = session.isBreakLocked() || !!globalThis.document?.hidden;
    if (suspended) { this._lastInputAt = t; this._nudgeFrom = 0; }
    const idle = t - this._lastInputAt;

    // Idle nudge: the start dot swells for a moment and Pip (world lane) taps it.
    if (!suspended && !this.done && !this.pen?.drawing && this.level <= 1 && !this._nudgeFrom && idle > IDLE_MS && t >= this._nextNudgeAt) {
      this._nudgeFrom = t;
      this._nextNudgeAt = t + NUDGE_REPEAT_MS;   // never demonstrate more often than every 20 seconds
      emit("trace:idle", { char: this.char, strokeIndex: this.strokeIndex });
    }
    if (this._nudgeFrom && t - this._nudgeFrom > NUDGE_MS) this._nudgeFrom = 0;

    // A paused trace gets the same shape check as a pen lift. Missing parts remain
    // editable; an obvious scribble gets the same gentle recovery in either path.
    if (!suspended && !this.done && !this.pen?.drawing && !this._idleChecked && idle > (this.quietMs || SAFETY_MS)) {
      this._idleChecked = true;
      const strokes = this.ink.strokes();
      if (strokes.length) this._maybeFinish(strokes, targetStrokes(this.glyph), true);
      if (!this.done) this.onQuiet?.();
    }

    if (!suspended && this._missAt && t >= this._missAt && !this.done && !this.pen?.drawing && !this._sweeping) {
      this._missAt = 0;
      this._showMissing(t);
    }
    if (!suspended && this._missLateAt && t >= this._missLateAt && !this.done && !this.pen?.drawing && !this._sweeping) {
      this._missLateAt = 0;
      this._showMissing(t, true);
    }

    if (this._hand) { this._painted = null; return; }   // the hand animation owns the canvas while it runs
    // Repaint the guide only when something on it changed; while the start dot
    // breathes, 30 times a second. (It used to repaint 60 times a second for as
    // long as the screen was open, on empty copy paper and after the end too.)
    const reduce = motionReduced();
    const breathing = !reduce && !suspended && this.level < 3 && !this.done;
    if (this._painted === this._paintKey(t, reduce) && (!breathing || t - this._paintedAt < BREATH_FRAME_MS)) return;
    this._paintGuide(t, this.level);
    this._painted = this._paintKey(t, reduce);
    this._paintedAt = t;
  }

  /** Everything the guide canvas shows except the start dot's breathing. */
  _paintKey(t, reduce) {
    const b = this.box, c = this.guideCanvas;
    const lit = this._missFrom ? (t - this._missFrom > MISS_PULSE_MS || reduce ? 2 : 1) : 0;
    return `${this.pictureGuide && this.pen?.drawing ? "pen" : ""}${this.level}${this.points ? 'p' : ''}|${this.done ? 1 : 0}|${this.strokeIndex}|${this._traceRevision}|${this._bufDirty && this.level < 3 ? 1 : 0}|${this._missFrom}:${lit}|${this.char}|${c?.width}x${c?.height}|${b.x},${b.y},${b.w},${b.h}|${reduce ? 1 : 0}`;
  }

  _paintGuide(t, level = this.level) {
    const ctx = this.gctx;
    if (!ctx) return;
    const w = this.el.clientWidth, h = this.el.clientHeight;
    ctx.clearRect(0, 0, w, h);
    // Under the guide: the parts still missing glow lemon, so the road she has not
    // covered stands out at every guide level. No glow on the empty copy paper.
    // On empty paper they light on her own letter or picture, where she drew it.
    if (this._missFrom && !this.done && (level < 3 || this._frame)) this._paintMissing(t, level);
    if (level >= 3) return;

    if (this._bufDirty || !this._buf || this._bufStrokeIndex !== this.strokeIndex) this._makeBuf(level, w, h);
    if (this._buf) ctx.drawImage(this._buf, 0, 0, w, h);

    if (this.done || (this.pictureGuide && this.pen?.drawing)) return;
    const reduce = motionReduced();
    const nudge = !reduce && this._nudgeFrom ? Math.sin(Math.min(1, (t - this._nudgeFrom) / NUDGE_MS) * Math.PI) : 0;
    drawGuide(ctx, this.glyph, this.box, {
      level, points: this.points, strokeIndex: this.strokeIndex, t: reduce ? 0 : t, done: this.done, nudge,
      matchedStrokes: this._matchedStrokes,
      picture: this.pictureGuide, gap:this._gap, drawStrokes: false, drawDot: true,
    });
  }

  _paintMissing(t, level) {
    const ctx = this.gctx, box = level >= 3 ? this.frameBox() : this.box;
    if (!ctx || !box) return;
    const paths = pixelStrokes(this.glyph, box);
    const age = Math.max(0, t - this._missFrom);
    const breathe = motionReduced() || age > MISS_PULSE_MS ? 0.5 : 0.5 - 0.5 * Math.cos(age / 800 * Math.PI * 2);
    // Amber dashes along just the parts still to draw (the look lives in guide.js).
    drawMissing(ctx, this.missingParts().map(index => paths[index]), box, { level, breathe });
  }

  /** The static half of the guide, painted once per change and blitted after that. */
  _makeBuf(level, w, h) {
    const dpr = (typeof devicePixelRatio === "number" && devicePixelRatio) || 1;
    if (!this._buf) {
      this._buf = typeof OffscreenCanvas !== "undefined"
        ? new OffscreenCanvas(Math.round(w * dpr), Math.round(h * dpr))
        : document.createElement("canvas");
    }
    this._buf.width = Math.round(w * dpr);
    this._buf.height = Math.round(h * dpr);
    const bctx = this._buf.getContext("2d");
    if (!bctx) { this._buf = null; return; }
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.clearRect(0, 0, w, h);
    drawGuide(bctx, this.glyph, this.box, {
      level, points: this.points, strokeIndex: this.strokeIndex, done: this.done, picture:this.pictureGuide, drawStrokes: true, drawDot: false,
      matchedStrokes: this._matchedStrokes,
    });
    this._bufDirty = false;
    this._bufStrokeIndex = this.strokeIndex;
  }

  // ------------------------------------------------------------------- API

  setLevel(n) {
    const v = Math.max(0, Math.min(4, n | 0));
    if (v === this.level) return;
    this.level = v;
    if (v !== 2) this.points = false;
    this._bufDirty = true;
  }

  setGlyph(glyph) {
    const selected = resolveGlyph(glyph);
    if (!selected) return false;
    this.char = typeof glyph === "string" ? glyph : (selected.id || selected.name || this.char);
    this.glyph = selected;
    this.resetTries();
    this.clear();
    this.resize();
    return true;
  }

  strokes() { return this.ink.strokes(); }

  /** Orientation-independent, JSON-safe resume data in the glyph's 0..100 space. */
  snapshot() {
    return {
      version: 1,
      coordinateSpace: "glyph",
      glyph: this.char,
      // Six decimals is far below one device pixel and prevents harmless binary float
      // drift from changing persisted JSON after repeated orientation round-trips.
      strokes: toGlyphSpace(this.ink.strokes(), this.box).map((stroke) => stroke.map((p) => ({
        ...p,
        x: Math.round(p.x * 1e6) / 1e6,
        y: Math.round(p.y * 1e6) / 1e6,
      }))),
    };
  }

  /** Restore snapshot() output. Invalid or wrong-glyph data leaves current ink untouched. */
  loadSnapshot(snapshot) {
    if (!snapshot || snapshot.version !== 1 || snapshot.coordinateSpace !== "glyph") return false;
    if (snapshot.glyph !== this.char || !validSnapshotStrokes(snapshot.strokes)) return false;
    this.load(fromGlyphSpace(snapshot.strokes, this.box));
    return true;
  }

  /** Restore saved ink and recognize its actual parts again. */
  load(strokes) {
    this.ink.load(strokes);
    const targets = targetStrokes(this.glyph);
    const all = this.ink.strokes();
    this._resultSent = false;
    this.done = false;
    this._syncProgress(all, false, true);
    const revision = this._traceRevision, glyph = this.glyph;
    // A trace that was already finished when the tab died still owes her the payoff.
    if (all.length) Promise.resolve().then(() => {
      if (revision === this._traceRevision && glyph === this.glyph && !this.pen?.drawing) this._maybeFinish(all, targets, true);
    });
  }

  setAllowFinger(on) { this.pen.setAllowFinger(on); }

  destroy() {
    stopScratch();
    this._traceRevision++;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
    if (this._hand) this._hand.cancel();
    this._hand = null;
    if (this._ro) this._ro.disconnect();
    if (typeof removeEventListener === "function") removeEventListener("resize", this._onWinResize);
    document.removeEventListener?.("visibilitychange", this._onVisibility);
    this._idleOffs?.forEach(off => off()); this._idleOffs = [];
    this.pen.destroy();
    this.ink.destroy();
    for (const cleanup of this._buttonCleanups) cleanup();
    this._buttonCleanups.length = 0;
    for (const button of this._buttons) {
      if (button.parentNode) button.parentNode.removeChild(button);
    }
    if (this.tools && this.tools.parentNode) this.tools.parentNode.removeChild(this.tools);
    if (this.el && this.el.parentNode) this.el.parentNode.removeChild(this.el);
    this.el = this.gctx = this._buf = null;
  }
}

// ---------------------------------------------------------------- helpers

const now = () => (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now());

function pathLen(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return L;
}

/** Move pixel strokes from one glyph box to another (orientation change). */
function rescale(strokes, from, to) {
  const sx = to.w / (from.w || 1);
  const sy = to.h / (from.h || 1);
  return strokes.map((s) => s.map((p) => ({
    x: to.x + (p.x - from.x) * sx,
    y: to.y + (p.y - from.y) * sy,
    p: p.p, t: p.t,
  })));
}

const ICONS = {
  undo:
    '<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="#4a3b34" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M14 27 C14 15 34 11 38 23 C41 33 33 40 24 38"/><path d="M7 20 L14 27 L21 20"/></g></svg>',
  clear:
    '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#4a3b34" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M24 6 L24 25" fill="none"/><path d="M15 25 L33 25 L38 39 C30 43 18 43 10 39 Z" fill="#4a3b34"/>' +
    '<path d="M18 30 L16 40 M24 30 L24 42 M30 30 L32 40" stroke="#fffdf8" stroke-width="2.6" fill="none"/></g></svg>',
  show:
    '<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="#4a3b34" stroke-linecap="round">' +
    '<path d="M8 36 C12 16 26 9 38 14" stroke-width="4" stroke-dasharray="0.5 7"/>' +
    '<circle cx="31" cy="31" r="9" fill="#ffd3ab" stroke-width="4"/></g></svg>',
};

const CSS = `
.rv-tracer { position:absolute; inset:0; touch-action:none; -webkit-user-select:none; user-select:none; }
.rv-tracer__guide, .rv-tracer__ink { position:absolute; inset:0; width:100%; height:100%; display:block; touch-action:none; }
.rv-tracer__ink { z-index:2; }
.rv-tracer__tools { position:absolute; z-index:3; display:flex; flex-direction:column; gap:${TOOLS_PAD}px; padding:${TOOLS_PAD}px; pointer-events:none; }
.rv-tracer__tools--left { left:0; bottom:0; }
.rv-tracer__tools--right { right:0; bottom:0; }
.rv-tracer__tools--row { flex-direction:row; bottom:0; }
.rv-tracer__tools--row.rv-tracer__tools--left { left:0; right:auto; }
.rv-tracer__tools--row.rv-tracer__tools--right { right:0; left:auto; }
.rv-tracer__tools.rv-tracer__tools--external { position:relative; inset:auto; flex-direction:row; padding:0; }
:where(.rv-tracer__tools) .rv-btn {
  width:var(--rv-tool-size, ${BUTTON_MAX}px); height:var(--rv-tool-size, ${BUTTON_MAX}px); border-radius:50%; border:4px solid #4a3b34;
  padding:0; display:grid; place-items:center; cursor:pointer; touch-action:manipulation;
  pointer-events:auto;
  box-shadow:0 4px 0 rgba(74,59,52,.18), 0 8px 18px rgba(74,59,52,.14);
  transition: transform 180ms cubic-bezier(.34,1.56,.64,1), box-shadow 180ms ease-out;
  -webkit-tap-highlight-color:transparent;
}
:where(.rv-tracer__tools) .rv-btn svg { width:60%; height:60%; pointer-events:none; }
:where(.rv-tracer__tools) .rv-btn.is-press, :where(.rv-tracer__tools) .rv-btn:active {
  transform:scale(.96); transition:none;
  box-shadow:0 1px 0 rgba(74,59,52,.18), 0 2px 6px rgba(74,59,52,.12);
}
.rv-tracer__ghost { position:absolute; inset:0; width:100%; height:100%; z-index:2; pointer-events:none; }
.rv-tracer__broom { position:absolute; z-index:4; left:0; top:38%; width:22%; max-width:120px; aspect-ratio:1; pointer-events:none; filter:drop-shadow(0 4px 6px rgba(74,59,52,.25)); }
.rv-tracer__broom svg { width:100%; height:100%; }
:where(.rv-tracer__tools) .rv-btn:focus { outline:none; }
:where(.rv-tracer__tools) .rv-btn:focus-visible { outline:3px solid ${P.lilacDeep}; outline-offset:3px; }
@media (prefers-reduced-motion: reduce) { :where(.rv-tracer__tools) .rv-btn { transition:none; } }
`;

function injectStyle() {
  if (typeof document === "undefined") return;
  if (document.getElementById("rv-tracer-style")) return;
  const s = document.createElement("style");
  s.id = "rv-tracer-style";
  s.textContent = CSS;
  document.head.appendChild(s);
}

function validSnapshotStrokes(strokes) {
  return Array.isArray(strokes) && strokes.every((stroke) =>
    Array.isArray(stroke) && stroke.length > 0 && stroke.every((p) =>
      p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)) &&
      (p.p === undefined || Number.isFinite(Number(p.p))) &&
      (p.t === undefined || Number.isFinite(Number(p.t)))
    )
  );
}

function resolveGlyph(glyph) {
  const selected = typeof glyph === "string" ? GLYPHS[glyph] : glyph;
  return selected && Array.isArray(selected.strokes) && selected.strokes.length ? selected : null;
}

function motionReduced() {
  if (typeof document !== "undefined" && document.documentElement.classList.contains("reduced-motion")) return true;
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default Tracer;

// Only an invitation. Trace scoring still checks every part in either direction.
// Join the two ends of an unfinished arc if they belong to the same loop.
export function pictureGap(target,marks) {
  if(!target || !marks.length || pathLen(target)<12)return null;
  const points=resample(target,2);
  const open=points.map(p=>nearestPath(p,marks)>5);
  const n=open.length;
  if(!open.includes(false)||!open.includes(true))return null;
  const loop=Math.hypot(target[0].x-target.at(-1).x,target[0].y-target.at(-1).y)<1;
  let run=0,best=0,end=0;
  for(let i=0;i<(loop?2*n:n);i++){
    run=open[i%n]?run+1:0;
    if(run>best){best=run;end=i;}
  }
  if(best<3 || best>n*.95)return null;
  return Array.from({length:best},(_,i)=>points[(end-best+1+i)%n]);
}
