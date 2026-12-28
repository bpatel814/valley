// coach.js - what the game thinks of what she just wrote, and when to help.
//
// Pure judgement: no canvas, no DOM, no timers. The strip feeds it strokes and asks it
// what time it is; it answers with one decision and announces that decision on the bus.
// Everything it decides follows four promises:
//   * A shaky letter counts. Lean, wobble, run-on ends, any order, any direction and one
//     continuous line are all fine, exactly as tracer.js already reads them.
//   * Every stroke is judged on its own before it may help a letter. A line that only
//     crosses a letter never turns part of it "done" (a slash through R used to finish
//     its leg), and it never stays behind to spoil the next good stroke.
//   * The guide is one place to write, not the only one. A letter a stranger would read
//     counts at her size and where she put it (own-hand.js), and so does a whole word.
//   * A calm line that is nothing yet stays on the page and waits. Only a scribble leaves.
//   * A miss names one part and one reason, and points at the letter it was meant for.
//   * Help climbs one rung at a time and only when she misses or stalls, then backs off.
//
// Spaces: strokes arrive in host pixels with the letters' boxes ("frames"); inside, each
// stroke lives in its own letter's 0..100 glyph space, so rotation, zoom and resume all
// keep her ink on her letters.
//
// Events on js/world/bus.js, drawn by js/next/stroke-look.js:
//   coach:guide  the whole word's parts; only when they changed (opening, undo, an easier guide)
//   coach:track  while she draws { part, u, on, at }          coach:lift   lifted mid part, no decision
//   coach:step   a part counted                               coach:fix    ...one she had missed
//   coach:next   { part } to do next                          coach:way    counted, but drawn the other way
//   coach:miss   { part, reason, why, tries, gap, stray }     coach:help   { part, level 1..4, gap }
//   coach:letter { letter, how, independent }                 coach:done   the word { independent }
// reason is the short family (short, off, backwards, missing, extra); why is the exact case
// (missing-middle-bar, stem-only, extra-loop, scribble, reversed, far, neighbour...).

import { GLYPHS } from '../data/letters.js';
import { targetStrokes, toGlyphSpace, recognitionGlyphs } from '../engine/scorer.js';
import { traceParts, tracePlacement, leanPlacements, fitPicture } from '../engine/tracer.js';
import { resample, resampleCount, pathLength, bounds, pointToPolylineDistance, smoothPolyline } from '../engine/geom.js';
import { stageLevel, STAGE_ROAD, STAGE_DOTS, STAGE_POINTS, STAGE_PAPER } from '../state/writing-stages.js';
import { readsAs, almost } from './own-hand.js';
import bus from '../world/bus.js';

const STEP = 1.5;
/** Every number that decides how kind the coach is, in one place. Glyph units and ms. */
export const COACH = Object.freeze({
  tap: 7,                  // shorter than this is a tap, not a line
  tapMs: 420,
  tick: 14,                // a stray tick this short is brushed off without counting
  near: 9,                 // ink this close to a part, going its way, is that part
  alongCos: 0.78, sideCos: 0.88,
  reach: 8,                // samples either side when reading which way a line goes
  runOn: 24,               // a line may run this far past the end of a part
  explained: 0.62,         // at least this much of a stroke belongs to the letter
  far: 14, farShare: 0.28,
  over: 1.6, overMost: 4.8, offLine: 4.4, knot: 3.5,  // this many times a part's length, and this far off its line, is a scribble
  direct: 0.64,            // how much of its travel goes along the letter, not across it
  gapInside: 13, leaves: 12, // a stretch this long that goes this far off, mid stroke, is a detour
  scribbleInk: 1.75,       // times the whole letter's length, in one stroke that is not mostly letter
  scribbleShare: 0.76, busyInk: 2.6, busyMean: 6.3,
  loopTurn: 5.2,           // radians of extra turning that make a loop
  trackOff: 11, trackBack: 8,
  // Left alone she tries for a good while; one or two calm steers help and more make her
  // stop (her dad, Dec 24). So a stall gets a light, then one showing, and then peace.
  clueMs: 4600,            // mid letter, lifted and quiet: the missing piece lights
  showMs: 12500,           // ...the hand shows it, once
  startClueMs: 6000, startShowMs: 13500,
  showsPerPart: 2,         // quiet showings of one part, however often she stalls on it
  againMs: 14000, restMs: 26000, // still sitting there: the hand shows it again, only to be seen, and then every so often
  leftMs: 1500,            // she went on and left a part behind: say so this soon after a lift
  waitMs: 1500,            // a line that is no part of anything yet: this long before a word about it
  halfMs: 2300,            // a letter with one part not there yet: this long before that part lights
  waitMost: 14,            // how many such lines the page keeps
  blankTryMs: 1700,        // blank paper: a pause this long after a whole letter's ink is a try
});

/** A whole word on a blank card: she is remembering, so everything waits longer for her. */
const CARD_WAITS = { leftMs: 4200, clueMs: 7500, showMs: 15000, startClueMs: 9500, startShowMs: 18000 };

/** How much of the smaller of two boxes lies in the other. */
const shared = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h > 0 ? w * h / Math.max(1, Math.min(Math.max(a.w, 4) * Math.max(a.h, 4), Math.max(b.w, 4) * Math.max(b.h, 4))) : 0; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** Is this point inside a closed line? */
const inside = (p, path) => { let hit = false; for (let i = 0, j = path.length - 1; i < path.length; j = i++) { const a = path[i], b = path[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) hit = !hit; } return hit; };
const isClosed = path => path.length > 2 && dist(path[0], path.at(-1)) < 1e-6;
const letterLength = glyph => targetStrokes(glyph).reduce((sum, path) => sum + pathLength(path), 0);
const strokeLength = path => pathLength(path);
const centre = path => { const b = bounds(path); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; };
const moved = (path, dx, dy) => path.map(p => ({ ...p, x: p.x + dx, y: p.y + dy }));

// ------------------------------------------------------------------ reading one stroke

const formPathsCache = new WeakMap();
/** The letter's own parts and the accepted other ways of writing them. */
function formPaths(glyph) {
  let hit = formPathsCache.get(glyph);
  if (!hit) formPathsCache.set(glyph, hit = recognitionGlyphs(glyph).flatMap(form => targetStrokes(form)));
  return hit;
}

/** How much of the letter a line really runs along, each stretch counted once. */
function along(stroke, paths) {
  const line = resample(stroke, STEP);
  let total = 0;
  for (const path of paths) for (let i = 0; i < path.length; i++) {
    const { at, d } = nearestOn(path[i], line);
    if (d > 8) continue;
    const a = path[Math.max(0, i - 3)], b = path[Math.min(path.length - 1, i + 3)], p = line[Math.max(0, at - 2)], q = line[Math.min(line.length - 1, at + 2)];
    const vx = b.x - a.x, vy = b.y - a.y, ux = q.x - p.x, uy = q.y - p.y, size = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    if (size && Math.abs(ux * vx + uy * vy) / size >= 0.7) total += STEP;
  }
  return total;
}

/** Those paths of the letter, in any accepted form, whose own part passes `keep`. */
function formPathsFor(glyph, keep) {
  return recognitionGlyphs(glyph).flatMap(form => targetStrokes(form).filter((_p, i) => (form === glyph ? [i] : form.parts?.[i] || []).some(keep)));
}

function nearestOn(point, path) {
  let at = 0, best = Infinity;
  for (let i = 0; i < path.length; i++) {
    const d = (path[i].x - point.x) ** 2 + (path[i].y - point.y) ** 2;
    if (d < best) { best = d; at = i; }
  }
  return { at, d: path.length > 1 ? pointToPolylineDistance(point, path) : Math.sqrt(best) };
}

function goesAlong(dx, dy, path, at, cos) {
  const a = path[Math.max(0, at - 3)], b = path[Math.min(path.length - 1, at + 3)];
  const vx = b.x - a.x, vy = b.y - a.y, size = Math.hypot(dx, dy) * Math.hypot(vx, vy);
  return size > 0 && Math.abs(dx * vx + dy * vy) / size >= cos;
}

function alongness(pts, i, path, at) {
  const p = pts[Math.max(0, i - 2)], q = pts[Math.min(pts.length - 1, i + 2)], a = path[Math.max(0, at - 3)], b = path[Math.min(path.length - 1, at + 3)];
  const ux = q.x - p.x, uy = q.y - p.y, vx = b.x - a.x, vy = b.y - a.y, size = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  return size ? Math.abs(ux * vx + uy * vy) / size : 1;
}

/** How much of one stroke is the letter: which stretches run along a part, which run on
 * past an end, and which are something else. */
export function readStroke(stroke, glyph, { near = COACH.near, paths = formPaths(glyph) } = {}) {
  const pts = stroke.length > 1 ? resample(stroke, STEP) : stroke;
  const n = pts.length;
  const good = new Uint8Array(n), away = new Float32Array(n);
  let far = 0, going = 0, counted = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - COACH.reach)], b = pts[Math.min(n - 1, i + COACH.reach)];
    let closest = Infinity, way = 0;
    for (const path of paths) {
      const { at, d } = nearestOn(p, path);
      if (d < closest) closest = d;
      if (d > near) continue;
      way = Math.max(way, alongness(pts, i, path, at));
      const corner = Math.min(dist(p, path[0]), dist(p, path.at(-1))) <= 10;
      // Either side of the point counts: at the tip of a retraced line the hand turns back.
      if (goesAlong(b.x - a.x, b.y - a.y, path, at, COACH.alongCos) || goesAlong(p.x - a.x, p.y - a.y, path, at, COACH.sideCos) ||
        goesAlong(b.x - p.x, b.y - p.y, path, at, COACH.sideCos) || (corner && d <= 5)) { good[i] = 1; break; }
    }
    away[i] = closest;
    if (closest <= near) { going += way; counted++; }
    if (closest > COACH.far) far++;
  }
  const runs = [];
  for (let i = 0; i < n; i++) {
    if (good[i]) continue;
    let end = i;
    while (end + 1 < n && !good[end + 1]) end++;
    runs.push({ from: i, to: end, length: (end - i + 1) * STEP, end: i === 0 || end === n - 1 });
    i = end;
  }
  let inside = 0, loose = 0, detours = 0;
  const mostly = good.reduce((sum, g) => sum + g, 0) / Math.max(1, n) >= 0.72;
  for (const run of runs) {
    if (run.end ? !(run.from === 0 && run.to === n - 1) && runsOn(pts, run) : outAndBack(pts, run)) { away.fill(-1, run.from, run.to + 1); continue; }
    loose += run.length;
    // Leaving the letter and coming back is a detour; meandering beside it is a shaky hand.
    if (!run.end && run.length > (mostly ? COACH.runOn * 2 : COACH.gapInside) && away.subarray(run.from, run.to + 1).some(d => d > COACH.leaves)) { inside += run.length; detours++; }
  }
  const length = Math.max(STEP, n * STEP);
  return { share: 1 - Math.min(1, loose / length), far: n ? far / n : 1, detours, inside, loose, length, runs, pts, good,
    // How directly the line travels along the letter: about 1 for a line, half for a zigzag.
    direct: counted ? going / counted : 0,
    // How far off the letter's own line she travels, run-on ends aside.
    mean: meanOf(away), own: away.reduce((sum, d) => sum + (d >= 0 ? STEP : 0), 0) };
}

function meanOf(away) {
  let sum = 0, n = 0;
  for (const d of away) if (d >= 0) { sum += Math.min(d, 20); n++; }
  return n ? sum / n : 20;
}

/** A line that simply keeps going straight past the end of a part. */
function runsOn(pts, run) {
  if (run.length > COACH.runOn) return false;
  const head = run.from === 0;
  const join = head ? run.to + 1 : run.from - 1, tip = head ? 0 : run.to;
  const back = head ? Math.min(pts.length - 1, join + 6) : Math.max(0, join - 6);
  const a = { x: pts[join].x - pts[back].x, y: pts[join].y - pts[back].y };
  const b = { x: pts[tip].x - pts[join].x, y: pts[tip].y - pts[join].y };
  const size = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y);
  return size > 0 && (a.x * b.x + a.y * b.y) / size > 0.64;
}

/** Without lifting: past the end of a part and straight back again. Not a loop. */
function outAndBack(pts, run) {
  if (run.length > COACH.runOn * 2) return false;
  const a = pts[run.from - 1], b = pts[run.to + 1];
  if (dist(a, b) > 14) return false;
  let tip = run.from, best = 0;
  for (let i = run.from; i <= run.to; i++) { const d = dist(pts[i], a); if (d > best) { best = d; tip = i; } }
  // Thin: the way back lies on the way out. A loop opens up in between.
  let wide = 0;
  for (let i = run.from; i < tip; i++) wide = Math.max(wide, pointToPolylineDistance(pts[i], pts.slice(tip, run.to + 2)));
  return best <= COACH.runOn && wide <= 8 && runsOn(pts, { from: run.from, to: tip, length: (tip - run.from + 1) * STEP, end: true });
}

/** Total turning of a line in radians, tremor smoothed away. */
export function turning(stroke) {
  const p = smoothPolyline(resample(stroke, 2), 3);
  let total = 0;
  for (let i = 4; i < p.length - 4; i += 2) {
    const a = Math.atan2(p[i].y - p[i - 4].y, p[i].x - p[i - 4].x), b = Math.atan2(p[i + 4].y - p[i].y, p[i + 4].x - p[i].x);
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    total += Math.abs(d) / 2;
  }
  return total;
}

/** How often a line bends the other way: 1 for a bowl or a ring, 2 for an S, 3 for a W drawn
 * in one go, many for a zigzag. Tremor does not count. */
export function lobes(stroke) {
  const p = smoothPolyline(smoothPolyline(resample(stroke, 2), 5), 4); let n = 0, sum = 0, sign = 0;
  for (let i = 3; i < p.length - 3; i += 3) {
    let d = Math.atan2(p[i + 3].y - p[i].y, p[i + 3].x - p[i].x) - Math.atan2(p[i].y - p[i - 3].y, p[i].x - p[i - 3].x);
    while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    if (Math.sign(d) !== sign && Math.abs(d) > .12) { if (Math.abs(sum) > 1.1) n++; sum = 0; sign = Math.sign(d); }
    sum += d;
  }
  return n + (Math.abs(sum) > 1.1 ? 1 : 0);
}

/** How a line swings from side to side of the part it follows: { n, w, per } is how many
 * swings, how wide, and how much sideways travel for each unit of the part. The shakiest
 * hand in our samples swings 9 wide and stays under 0.8; a zigzag aimed down a stem does not. */
export function sway(stroke, path, least = 5) {
  let dir = 0, hi = -Infinity, lo = Infinity, sum = 0, n = 0, from = null;
  for (const p of resample(stroke, STEP)) {
    const { at } = nearestOn(p, path), q = path[at];
    if ((at === 0 || at === path.length - 1) && dist(p, q) > 3) continue;       // past an end
    const a = path[Math.max(0, at - 3)], b = path[Math.min(path.length - 1, at + 3)], size = dist(a, b) || 1;
    const v = ((p.x - q.x) * (b.y - a.y) - (p.y - q.y) * (b.x - a.x)) / size;
    hi = Math.max(hi, v); lo = Math.min(lo, v);
    if (dir >= 0 && hi - v > least) { if (from != null) { sum += hi - from; n++; } from = hi; dir = -1; lo = v; }
    else if (dir <= 0 && v - lo > least) { if (from != null) { sum += from - lo; n++; } from = lo; dir = 1; hi = v; }
  }
  return { n, w: n ? sum / n : 0, per: sum / Math.max(1, pathLength(path)) };
}
const zigzags = s => (s.n >= 4 && s.per > 0.8) || (s.n >= 3 && s.w >= 13 && s.per > 0.5);

/** Is this line the same shape as that part, wherever it was drawn? Either direction. */
export function looksLike(stroke, part, loose = 1) {
  const s = resampleCount(stroke, 24), p = resampleCount(part, 24);
  const ls = pathLength(stroke), lp = pathLength(part);
  if (!lp || ls < lp * 0.45 / loose || ls > lp * 2 * loose) return null;
  const cs = centre(s), cp = centre(p), k = Math.min(1.5, Math.max(0.67, lp / ls));
  let forward = 0, backward = 0;
  for (let i = 0; i < 24; i++) {
    const x = (s[i].x - cs.x) * k, y = (s[i].y - cs.y) * k, q = p[i], r = p[23 - i];
    forward += Math.hypot(x - (q.x - cp.x), y - (q.y - cp.y));
    backward += Math.hypot(x - (r.x - cp.x), y - (r.y - cp.y));
  }
  const b = bounds(p), off = Math.min(forward, backward) / 24 / Math.min(lp, 1.25 * Math.hypot(b.w, b.h));
  return off <= 0.13 * loose ? { off, dx: cp.x - cs.x, dy: cp.y - cs.y, away: dist(cs, cp) } : null;
}

/** Which stretch of a part is still open: { cover, gap }. The gap is the exact piece
 * still to draw, joined across the seam of a round part. */
export function partCover(part, strokes, near = COACH.near) {
  const open = part.map((p, i) => {
    const a = part[Math.max(0, i - 3)], b = part[Math.min(part.length - 1, i + 3)];
    return !strokes.some(stroke => {
      if (stroke.length < 2) return false;
      const { at, d } = nearestOn(p, stroke);
      return d <= near && goesAlong(b.x - a.x, b.y - a.y, stroke, at, 0.5);
    });
  });
  const n = part.length, covered = open.filter(o => !o).length / n;
  if (covered === 0) return { cover: 0, gap: part.map(p => ({ ...p })) };
  if (covered === 1) return { cover: 1, gap: null };
  const loop = isClosed(part);
  let run = 0, best = 0, end = 0;
  for (let i = 0; i < (loop ? 2 * n : n); i++) {
    run = open[i % n] ? run + 1 : 0;
    if (run > best && run <= n) { best = run; end = i; }
  }
  const gap = Array.from({ length: best }, (_v, i) => ({ ...part[(end - best + 1 + i + n) % n] }));
  return { cover: covered, gap: gap.length > 2 ? gap : null };
}

/** A name for a part a grown-up (or a log) can read: top-bar, middle-bar, stem... */
export function partName(glyph, index) {
  const path = targetStrokes(glyph)[index];
  if (!path) return 'part';
  if (isClosed(path)) return 'round';
  const b = bounds(path), chord = dist(path[0], path.at(-1)), all = bounds(targetStrokes(glyph).flat());
  if (chord / pathLength(path) < 0.93) return targetStrokes(glyph).length > 1 ? 'curve' : 'shape';
  if (b.w < b.h * 0.25) return 'stem';
  if (b.h < b.w * 0.25) {
    const y = (b.y + b.h / 2 - all.y) / Math.max(1, all.h);
    return y < 0.25 ? 'top-bar' : y > 0.75 ? 'bottom-bar' : 'middle-bar';
  }
  return 'slant';
}

const letterGlyph = char => GLYPHS[char] || null;

// ------------------------------------------------------------------ reading one letter

/** Parts her kept ink shows on guided paper. Only adds to what it already showed. */
function guidedParts(strokes, glyph, had = new Set()) {
  const out = new Set(had);
  if (!strokes.length) return out;
  const add = set => { for (const i of set) out.add(i); };
  add(traceParts(strokes, glyph, { guided: true }).matched);
  if (out.size < glyph.strokes.length) add(tracePlacement(strokes, glyph).matched);
  if (out.size < glyph.strokes.length) for (const leaned of leanPlacements(strokes, glyph)) add(tracePlacement(leaned, glyph).matched);
  return out;
}

const mirror = (strokes, x) => strokes.map(path => path.map(p => ({ ...p, x: 2 * x - p.x })));

/** How well a whole letter's ink lies on the model once fitted: mean distance, both ways. */
function fitError(strokes, glyph) {
  const fitted = fitPicture(strokes, glyph, { letter: true, whole: true }) || fitPicture(strokes, glyph, { letter: true });
  if (!fitted) return 12;
  const targets = targetStrokes(glyph), mean = (points, paths) => points.reduce((sum, p) => sum + Math.min(12, ...paths.map(path => pointToPolylineDistance(p, path))), 0) / Math.max(1, points.length);
  return (mean(fitted.flatMap(p => (p.length > 1 ? resample(p, 2) : p)), targets) + mean(targets.flat(), fitted)) / 2;
}
const LEFT_STEM = 'BDEFKLPR', EITHER_WAY = 'AHIMOTUVWXY08';
/** Is this whole letter, on blank paper, the wrong way round? The part reader is kind to
 * odd proportions and will take a backwards B as a B, so this looks at which way it faces. */
export function isMirrored(strokes, char, glyph) {
  if (EITHER_WAY.includes(char) || !strokes.length) return false;
  const all = bounds(strokes.flat());
  if (LEFT_STEM.includes(char) && all.w > 6 && all.h > 10) {
    // Her straightest tall line is the stem (the back of a D is tall too, but it bends).
    let stem = null;
    for (const stroke of strokes) {
      const p = resample(stroke, 2);
      for (let i = 0; i < p.length; i += 2) for (let j = i + 6; j < p.length; j += 2) {
        const tall = Math.abs(p[j].y - p[i].y);
        if (tall < all.h * 0.62) continue;
        let bend = 0, sum = 0;
        for (let k = i; k <= j; k++) { sum += p[k].x; bend = Math.max(bend, Math.abs(p[k].x - (p[i].x + (p[j].x - p[i].x) * (k - i) / (j - i)))); }
        if (!stem || bend / tall < stem.bend) stem = { bend: bend / tall, side: (sum / (j - i + 1) - all.x) / all.w };
        break;
      }
    }
    if (stem && stem.bend < 0.16 && Math.abs(stem.side - 0.5) > 0.1) return stem.side > 0.5;
  }
  return fitError(mirror(strokes, all.x + all.w / 2), glyph) + 0.5 < fitError(strokes, glyph);
}

/** Whose space a stroke is in. `zones` are the letters' ink spans in the same pixels as
 * the stroke; the border between two letters is halfway across their gap. */
export function zoneShares(pts, zones) {
  const at = pts.map(p => {
    let best = 0;
    for (let i = 1; i < zones.length; i++) if (p.x > (zones[i - 1].right + zones[i].left) / 2) best = i;
    return best;
  });
  const share = zones.map(() => 0);
  let total = 0;
  for (let i = 1; i < pts.length; i++) { const d = dist(pts[i - 1], pts[i]); share[at[i]] += d; total += d; }
  if (total) for (let i = 0; i < share.length; i++) share[i] /= total;
  else share[at[0] || 0] = 1;
  return { share, at };
}

const glyphInk = glyph => bounds(targetStrokes(glyph).flat());

/** Does what was read hold a part the picture is made of (its head, its body), and not only
 * whiskers and eyes? Any two lines are somebody's whiskers, in some size, somewhere. */
function hasBody(matched, glyph) {
  const long = targetStrokes(glyph).map(pathLength), most = Math.max(...long);
  return [...matched].some(i => long[i] >= most * 0.6);
}
/** Is that really her own picture, standing there in that size? Then its body is there, and
 * nearly all of her lines run along it; one stray line may lie beside it. A few marks that can
 * be squeezed into a picture somewhere are not one, and the guide does not run after them. */
function standsThere(strokes, { frame: f, matched }, glyph) {
  if (!f || !hasBody(matched, glyph)) return false;
  const targets = targetStrokes(glyph), paths = [...matched].map(i => targets[i]);
  const lines = strokes.map(path => {
    const away = resample(path.map(p => ({ x: (p.x - f.x) * 100 / f.w, y: (p.y - f.y) * 100 / f.h })), 3).map(p => Math.min(20, ...paths.map(q => pointToPolylineDistance(p, q))));
    return { n: away.length, on: away.filter(d => d <= COACH.near).length, sum: away.reduce((a, d) => a + d, 0) };
  });
  const fits = list => { const n = list.reduce((a, l) => a + l.n, 0); return n > 0 && list.reduce((a, l) => a + l.on, 0) >= n * 0.85 && list.reduce((a, l) => a + l.sum, 0) <= n * 4.5; };
  if (fits(lines)) return true;
  const stray = lines.reduce((a, l) => (l.n - l.on > a.n - a.on ? l : a));
  return lines.length > 2 && fits(lines.filter(l => l !== stray));
}

export class Coach {
  /**
   * word: capital letters. stages: the guide each letter opens at (0 road, 1 thin line,
   * 2 dots, 3 points, 4 blank). emit: where decisions are announced (tests pass their own).
   */
  constructor(word, { stages = [], unsure = [], emit = bus.emit, tuning = {}, glyphs = null, drawing = false } = {}) {
    this.word = drawing ? String(word || '') : String(word || '').toUpperCase();
    this.glyphs = glyphs;    // { char: glyph } for a picture or a path, which is one big "letter" here
    // A picture: blank paper is read wherever she drew it, either way round is right,
    // colouring inside what she has drawn is hers to do, and once it is whole all ink is free.
    this.drawing = !!drawing;
    this.T = this._T = { ...COACH, ...tuning }; this.card = false;
    this._emit = typeof emit === 'function' ? emit : () => {};
    this.letters = [...this.word].map((char, index) => this._letter(char, index, stages[index]));
    // Where a letter opened on a guess at what she can do, one stumble is enough to ease it.
    this.letters.forEach((l, i) => { l.unsure = !!unsure[i]; });
    this.strokes = [];       // kept ink, oldest first: { id, group, letter, pts }
    this.pool = [];          // her other lines, still on the page: { id, letter, pts, c, pale }
    this.hand = null;        // the last letter she wrote her own way, beside the guide or below it
    this._due = null;        // a line that is waiting to be made sense of
    this._looked = true;     // nothing new on the page since the letters were last read again
    this._frames = null;
    this.history = [];       // what Undo goes back through
    this._nextId = 1;
    this.active = 0;
    this.touched = null;     // the letter she wrote on last
    this.penDown = false;
    this.quietSince = 0;
    this.rung = 0;           // how far quiet help has climbed since her last touch
    this._showings = new Map();
    this.zoom = null;        // the letter that has come closer, or null
    this._live = null;
    this._clue = null;       // { letter, part, gap, why, reason, level }
  }

  _letter(char, index, stage) {
    const glyph = this.glyphs?.[char] || letterGlyph(char);
    const opened = Number.isInteger(stage) ? Math.max(STAGE_ROAD, Math.min(STAGE_PAPER, stage)) : STAGE_ROAD;
    return { char, index, glyph, parts: glyph ? targetStrokes(glyph).length : 0, opened, stage: opened,
      matched: new Set(), granted: new Set(), missed: new Set(), mended: new Set(), turned: new Set(), tries: 0, misses: 0, help: 0,
      done: !glyph || !glyph.strokes.length, frame: null, said: false };
  }

  get done() { return this.letters.every(l => l.done); }

  /** The blank side of the paper: nothing is shown of any letter until she asks, stalls or
   * misses, and then only of that one. She is read exactly as she is beside a guide. */
  setCard(on) {
    this.card = !!on; this.T = { ...this._T, ...(on ? CARD_WAITS : {}) };
    for (const l of this.letters) { l.shown = !on; if (on && l.stage > STAGE_POINTS) l.opened = l.stage = STAGE_POINTS; }
    this._clue = null; this._pickActive(); this._again();
  }
  _hid(l) { return !!this.card && !l.shown; }
  /** This one she would like a little help with. It comes to where she is writing. */
  _show(l) {
    if (!this._hid(l)) return; l.shown = true; if (l.done) return;
    l.stage = Math.min(l.stage, STAGE_DOTS); this._beside(l);
  }
  _beside(l) {
    const prev = this.letters[l.index - 1]; if (!prev?.done || l.frame || !this._frames || this.inkOf(l.index).length) return;
    const own = this.strokes.filter(s => s.letter === prev.index && !s.free).flatMap(s => this._px(s)); if (!own.length) return;
    const f = this._frames[l.index], p = this._frames[prev.index], hers = bounds(own), was = glyphInk(prev.glyph), ink = glyphInk(l.glyph), size = hers.h / (was.h * p.h / 100), far = Math.hypot(hers.x + hers.w / 2 - p.x - (was.x + was.w / 2) * p.w / 100, hers.y + hers.h - p.y - (was.y + was.h) * p.h / 100);
    if (Math.abs(size - 1) < .22 && far < .2 * p.h) return;          // she is on the line where the guide would be
    const k = Math.max(.42, Math.min(1.1, size)), left = hers.x + hers.w + .24 * hers.h, foot = hers.y + hers.h, last = this._frames.at(-1); if (left + ink.w * k * f.w / 100 > last.x + last.w) return;
    const frame = { x: (left - f.x) * 100 / f.w - ink.x * k, y: (foot - f.y) * 100 / f.h - (ink.y + ink.h) * k, w: 100 * k, h: 100 * k }; if (!this._offPaper(l, frame)) l.frame = frame;
  }
  /** Ink that may speak for a part. Free ink (colouring, her own additions) never does. */
  inkOf(letter) { return this.strokes.filter(s => s.letter === letter && !s.free).map(s => s.pts); }
  /** What blank paper shows, wherever she put it. */
  _seen(strokes, glyph) {
    if (!this.drawing) return traceParts(strokes, glyph, { copyModel: true });
    const seen = traceParts(strokes, glyph, { free: true });
    if (seen.count === glyph.strokes.length || !strokes.length) return seen;
    // Her fish may swim the other way: the same picture, read in a mirror.
    const x = centre(strokes.flat()).x, other = traceParts(mirror(strokes, x), glyph, { free: true }), f = other.frame;
    const turned = other.count > seen.count && f ? { ...other, frame: { x: 2 * x - f.x, y: f.y, w: -f.w, h: f.h } } : null;
    if (turned && (turned.count === glyph.strokes.length || standsThere(strokes, turned, glyph))) return turned;
    return standsThere(strokes, seen, glyph) ? seen : { matched: new Set(), count: 0, next: 0 };
  }
  /**
   * Her strokes the way a tag, a sign or a banner needs them: a letter she wrote small, or
   * down in a corner of the page, is made as big as its neighbours and set on the line. Her
   * own shape is not touched, and a letter that is about in its place stays as it is.
   */
  printed() {
    const seat = this.letters.map(l => {
      const ink = l.own && l.done ? this.inkOf(l.index) : []; if (!ink.length) return null;
      const b = bounds(ink.flat()), m = glyphInk(l.glyph), k = Math.min(1.8 * m.h / Math.max(b.h, 1), Math.min(m.h * 1.02 / Math.max(b.h, 1), m.w * 1.25 / Math.max(b.w, 1)));
      const off = Math.hypot(b.x + b.w / 2 - m.x - m.w / 2, b.y + b.h / 2 - m.y - m.h / 2); if (off < 10 && k < 1.2 && k > .85) return null;
      return p => ({ ...p, x: m.x + m.w / 2 + (p.x - b.x - b.w / 2) * k, y: m.y + m.h + (p.y - b.y - b.h) * k });
    });
    return this.strokes.map(s => (seat[s.letter] && !s.free ? { ...s, pts: s.pts.map(seat[s.letter]) } : s));
  }
  /** A letter's ink in the frame it is read in (blank paper: her own size and place). */
  _read(letter) { return this.inFrame(letter, this.inkOf(letter)); }
  inFrame(letter, strokes) {
    const f = this.letters[letter]?.frame;
    return f ? strokes.map(path => path.map(p => ({ ...p, x: (p.x - f.x) * 100 / f.w, y: (p.y - f.y) * 100 / f.h }))) : strokes;
  }
  fromFrame(letter, path) {
    const f = this.letters[letter]?.frame;
    return path.map(p => ({ x: f ? f.x + p.x * f.w / 100 : p.x, y: f ? f.y + p.y * f.h / 100 : p.y, l: letter }));
  }
  missing(letter) {
    const l = this.letters[letter];
    return l.done || !l.glyph ? [] : l.glyph.strokes.map((_s, i) => i).filter(i => !l.matched.has(i));
  }
  partId(letter, part) { return letter + ':' + part; }

  // ---------------------------------------------------------------- announcements

  /** Everything a picture of the strip needs: each part's centre line and how it stands. */
  guide() {
    const parts = [], done = [], mended = [];
    for (const l of this.letters) {
      if (!l.glyph) continue;
      targetStrokes(l.glyph).forEach((path, i) => {
        const id = this.partId(l.index, i);
        parts.push({ id, letter: l.index, index: i, stage: this._hid(l) ? STAGE_PAPER : l.stage, bend: /curve|round|shape/.test(partName(l.glyph, i)), pts: this.fromFrame(l.index, path) });
        if (l.done || l.matched.has(i)) (l.mended.has(i) ? mended : done).push(id);
      });
    }
    const next = this.next();
    return { word: this.word, parts, done, mended, current: next ? this.partId(next.letter, next.part) : null, active: this.active };
  }
  announce() { this._shape = this._shapeNow(); this._emit('coach:guide', this.guide()); }
  _shapeNow() { return this.letters.map(l => l.stage + (this._hid(l) ? 'h' : '') + (l.frame ? '@' + Object.values(l.frame).map(Math.round) : '')).join('|'); }
  /** Tell the picture only what changed: a new guide if the guide changed, else where to go on. */
  _tell(now = false) {
    if (this._shape !== this._shapeNow()) { this.announce(); return true; }
    const next = this.next();
    if (next) this._say('next', { letter: next.letter, index: next.part, now });
    return false;
  }

  _say(name, detail) {
    const l = detail.letter;
    this._emit('coach:' + name, { word: this.word, char: this.letters[l]?.char, ...detail,
      ...(detail.index != null ? { part: this.partId(l, detail.index), name: partName(this.letters[l].glyph, detail.index) } : {}) });
  }

  /** The part to do next: on the letter she is on, in teaching order. */
  next() {
    if (this.done) return null;
    const l = this.letters[this.active];
    if (!l || l.done) return null;
    if (this._clue && this._clue.letter === this.active && !l.matched.has(this._clue.part)) return { letter: this.active, part: this._clue.part };
    const part = this.missing(this.active)[0];
    return part == null ? null : { letter: this.active, part };
  }

  _pickActive() {
    const open = this.letters.filter(l => !l.done);
    if (!open.length) return;
    const here = this.letters[this.touched];
    // The letter she is in the middle of; then one she left half written; then the next one along.
    const started = open.find(l => l.matched.size || this.inkOf(l.index).length);
    this.active = here && !here.done ? here.index : (started || open.find(l => l.index > (this.touched ?? -1)) || open[0]).index;
  }

  // ---------------------------------------------------------------- her hand

  zones(frames) {
    return this.letters.map((l, i) => {
      const f = frames[i], ink = l.glyph ? glyphInk(l.glyph) : { x: 20, w: 60 };
      return { left: f.x + ink.x * f.w / 100, right: f.x + (ink.x + ink.w) * f.w / 100 };
    });
  }

  touch(t) {
    this.penDown = true;
    this.quietSince = t;
    this.rung = 0;
    this._live = null;
  }

  /** While the line is still being drawn: is the tip on the letter, and how far along? */
  track(ptsPx, frames) {
    const tip = ptsPx.at(-1);
    if (!tip) return null;
    const zones = this.zones(frames);
    let live = this._live;
    if (!live) {
      const { at } = zoneShares([ptsPx[0], ptsPx[0]], zones);
      live = this._live = { letter: at[0], part: null, u: 0, on: true, off: 0, seen: 0 };
    }
    const l = this.letters[live.letter];
    // Nothing on blank paper to be "on", and nobody writing her own way is "off".
    if (!l?.glyph || stageLevel(l.stage) >= 3 || this.hand || this._hid(l)) return null;
    const box = frames[live.letter];
    const g = p => ({ x: (p.x - box.x) * 100 / box.w, y: (p.y - box.y) * 100 / box.h });
    const recent = this.inFrame(live.letter, [ptsPx.slice(-14).map(g)])[0], p = recent.at(-1);
    const targets = targetStrokes(l.glyph);
    let closest = Infinity;
    for (const path of formPaths(l.glyph)) closest = Math.min(closest, pointToPolylineDistance(p, path));
    // Begun well away from the guide, a line was never on it: it does not turn pale.
    if (!live.last && closest > this.T.trackOff * 1.3) live.own = true;
    if (live.own) return null;
    const step = live.last ? dist(p, live.last) : 0;
    live.last = p;
    const was = live.on;
    if (closest > this.T.trackOff) { live.off += step; if (live.off > 7) live.on = false; }
    else if (closest <= this.T.trackBack) { live.off = 0; live.on = true; }
    // The part she is following: the open one her last few points keep closest to.
    let part = null, best = Infinity;
    for (const i of this.missing(live.letter)) {
      const mean = recent.reduce((sum, q) => sum + pointToPolylineDistance(q, targets[i]), 0) / recent.length;
      const score = mean - (i === live.part ? 2 : 0) + i * 0.01;
      if (score < best) { best = score; part = i; }
    }
    if (part !== live.part) { live.part = part; live.u = 0; live.ran = 0; live.had = part == null ? 0 : partCover(targets[part], this._read(live.letter)).cover; }
    else live.ran += step;
    if (part != null && live.on) {
      const path = targets[part], { at, d } = nearestOn(p, path);
      // The light grows with her line. Brushing past the far end of a part is not drawing it.
      if (d <= this.T.near) live.u = Math.max(live.u, Math.min(at / (path.length - 1), live.had + (live.ran + 10) / pathLength(path)));
    }
    const out = { letter: live.letter, index: part ?? undefined, u: live.u, on: live.on, at: this.fromFrame(live.letter, [p])[0], changed: was !== live.on };
    this._say('track', out);
    return out;
  }

  /**
   * She lifted. Returns the one decision this stroke earned:
   *   { type: 'step' | 'keep' | 'miss' | 'slip' | 'tap', letter, ... , loose: [ink that did not count] }
   */
  lift(ptsPx, frames, t = 0, color = null) {
    this._color = color || undefined; this._frames = frames; this._looked = false;
    this.penDown = false;
    this.quietSince = t;
    this._live = null;
    const zones = this.zones(frames);
    const { share, at } = zoneShares(ptsPx, zones);
    const main = share.indexOf(Math.max(...share));
    const toLetter = (pts, i) => this.inFrame(i, toGlyphSpace([pts], frames[i]))[0] || [];
    const raw = (pts, i) => toGlyphSpace([pts], frames[i])[0] || [];
    const whole = toLetter(ptsPx, main);
    const length = strokeLength(whole);
    const ms = (ptsPx.at(-1)?.t || 0) - (ptsPx[0]?.t || 0);
    if (this.drawing && this.done) return this._free(main, raw(ptsPx, main));
    if (length < this.T.tap) return ms <= this.T.tapMs ? { type: 'tap', letter: main } : { type: 'slip', letter: main, loose: [] };

    // She is writing her own way, or there is ink on the page that was nothing by itself:
    // perhaps this line makes it a letter.
    const mine = !this.drawing && this._byHand(ptsPx, { all: this.pool.length > 0 || !!this.hand || this.letters[main].stage === STAGE_PAPER || !!this.letters[this.active].own });
    if (mine) return mine;
    if (!this.drawing && this._besideHers(ptsPx)) return this._wait(main, raw(ptsPx, main), null);

    // One line across several letters is each letter's own ink, if every piece is one.
    const across = share.filter(s => s > 0.14).length;
    if (across > 1) {
      const pieces = this._pieces(ptsPx, at, frames);
      const judged = pieces.map(piece => ({ ...piece, view: this._judge(piece.letter, toLetter(piece.pts, piece.letter)) }));
      if (judged.length > 1 && judged.every(j => j.view.ok)) return this._keep(judged.map(j => ({ letter: j.letter, pts: raw(j.pts, j.letter), view: j.view })), t);
    }
    // Otherwise it has one owner: where most of it is, unless it plainly completes another
    // letter it also reaches (a long bar that starts a little early).
    const order = share.map((s, i) => ({ s, i })).filter(e => e.s > 0.2).sort((a, b) => b.s - a.s);
    let first = null;
    for (const { i } of order) {
      const view = this._judge(i, toLetter(ptsPx, i));
      // Her house may stand anywhere. When her lines together make more of it in their own
      // place than they do on the guide, that is where it stands.
      if (this.drawing && view.ok && !view.blank) { const own = this._ownPicture(i, raw(ptsPx, i), Math.max(1, this.letters[i].matched.size + view.gained.length)); if (own) return own; }
      // Colouring in runs over everything inside the shape. It is lovely, and it draws none of it.
      if (view.ok && view.gained.length && this.drawing && this._justColour(i, toLetter(ptsPx, i), view.gained)) return this._free(i, raw(ptsPx, i));
      // The next letter, begun close beside a finished one, is not more of the finished one.
      if (view.ok && this._pastIt(i, ptsPx)) return this._wait(i, raw(ptsPx, i), null);
      if (view.ok) return this._keep([{ letter: i, pts: raw(ptsPx, i), view }], t);
      first ||= { letter: i, view };
    }
    if (this.drawing && this._coloursIn(main, whole)) return this._free(main, raw(ptsPx, main));
    const args = [first?.letter ?? main, whole, raw(ptsPx, first?.letter ?? main), first?.view, { across: across > 2, frames, ptsPx }];
    if (this._isCalm(args[0], whole, first?.view, across > 2)) return (this.drawing ? this._ownPicture(main, raw(ptsPx, main)) : this._byHand(ptsPx, { all: true })) || this._wait(args[0], args[2], args);
    // In one line, over and back over itself, and still nearly the letter: it stays, and only the rest is asked for.
    const half = this._half(ptsPx); if (half) return half;
    return this._miss(first?.letter ?? main, whole, raw(ptsPx, first?.letter ?? main), first?.view, t, { across: across > 2, frames, ptsPx });
  }

  // ---------------------------------------------------------------- her own hand

  /** Not a scribble, a knot or a loop: a line somebody meant. */
  _isCalm(letter, stroke, view, across) {
    const l = this.letters[letter], b = bounds(stroke), length = strokeLength(stroke), size = Math.max(8, b.w, b.h), a = stroke[0], z = stroke.at(-1);
    // A wobble in a big letter is no more of a tangle than the same wobble in a small one.
    const small = Math.min(1, 70 / size), twist = turning(small < 1 ? stroke.map(p => ({ x: p.x * small, y: p.y * small })) : stroke);
    // Back and forth across its own way, however narrow, is a zigzag.
    if (dist(a, z) > size * .6 && zigzags(sway(stroke, resampleCount([a, z], 40)))) return false;
    // One plain line, a bowl, a ring or an S is calm however badly it fits what was asked for.
    if (length >= this.T.tick && twist < 10 && lobes(stroke) <= 3 && length / size < 3.6) return true;
    if (length < this.T.tick || view?.heavy || view?.busy || (across && twist > 5) || this._isScribble(view, stroke, twist, l)) return false;
    return twist < 9 && length / size < 3.6;
  }
  _px(s) { const f = this._frames[s.letter]; return s.pts.map(p => ({ ...p, x: f.x + p.x * f.w / 100, y: f.y + p.y * f.h / 100 })); }
  _onLetter(px, letter) { const f = this._frames[letter]; return px.map(p => ({ ...p, x: (p.x - f.x) * 100 / f.w, y: (p.y - f.y) * 100 / f.h })); }

  /** Everything on the page that is not a finished letter, in the order she drew it. */
  _looseInk() {
    return [...this.pool.map(s => ({ s, px: this._px(s), pale: !!s.pale })), ...this.strokes.filter(s => !s.free && !this.letters[s.letter].done).map(s => ({ s, px: this._px(s), kept: true }))].sort((a, b) => a.s.id - b.s.id);
  }

  /**
   * Read her last few lines, this one included, as a letter of the word that is still open:
   * the one she is on, or a later one written beside what could not be read. `now`: the new
   * line in px, or null to look again at what is there, a little more kindly.
   */
  _byHand(now, { all = true, kind = 0 } = {}) {
    if (!all || !this._frames) return null;
    const ink = this._looseInk(), items = now ? [...ink, { px: now, now: true }] : ink; if (!items.length) return null;
    const high = this._frames[0].h, after = this.hand ? this.letters.find(l => !l.done && l.index > this.hand.letter) : null, from = (after || this.letters[this.active]).index, open = [...this.letters.filter(l => !l.done && l.index >= from), ...this.letters.filter(l => !l.done && l.index < from)];
    const ends = now ? [items.length] : items.map((_i, i) => i + 1).reverse();
    const midOf = l => { const own = l?.done && this.strokes.filter(s => s.letter === l.index); return own?.length ? centre(own.flatMap(s => this._px(s))).x : null; };
    for (const l of open.slice(0, kind ? 7 : 4)) {
      // Between letters anybody can read, the one that is left is read more kindly too, and
      // when it is the only one left the word itself says what it is.
      const before = midOf(this.letters[l.index - 1]), next = midOf(this.letters[l.index + 1]), last = kind && this.word.length > 2 && this.hand && this.letters.every(x => x === l || x.done), kinder = last ? 4 : kind && (before != null || next != null) ? kind + 1.1 : kind; let best = null;
      for (const end of ends) for (let n = 1; n <= Math.min(l.parts + 2, end); n++) {
        const run = items.slice(end - n, end), box = bounds(run.flatMap(i => i.px));
        if (box.w > high * 1.35 || box.h > high * 1.5) break;
        if (Math.max(box.w, box.h) < high * .17) continue;
        const rest = items.slice(0, end - n), prior = rest.at(-1);
        // Ink in the very same place belongs to it too, unless that was an earlier try.
        if (prior && !prior.pale && shared(bounds(prior.px), box) > .55) continue;
        // So does what this letter already has, if she is still writing on the same spot.
        if (items.some(i => i.kept && i.s.letter === l.index && !run.includes(i) && (b => b.x + b.w / 2 > box.x - box.w * .4 && b.x + b.w / 2 < box.x + box.w * 1.4 && Math.min(b.y + b.h, box.y + box.h) - Math.max(b.y, box.y) > .3 * Math.min(b.h, box.h))(bounds(i.px)))) continue;
        const x = box.x + box.w / 2; if ((before != null && x < before) || (next != null && x > next)) continue;
        // A later letter counts when the ones before it are there too, on its left, unread.
        const skip = l.index - from, left = skip > 0 ? rest.filter(i => !i.pale || kind) : null;
        if (skip < 0 && !kind) continue;
        if (left && (left.length < skip * 1.5 || !left.every(i => centre(i.px).x < box.x + box.w * .3) || bounds(left.flatMap(i => i.px)).w < skip * .42 * box.h)) continue;
        // DD and EE: with an unread one on its left, this is the second of the two.
        if (l.char === this.letters[l.index + 1]?.char && !this.letters[l.index + 1].done) {
          const one = rest.filter(i => (!i.pale || kind) && centre(i.px).x < box.x + box.w * .2 && centre(i.px).x > (before ?? -Infinity));
          if (one.length > 1 && (b => b.h > box.h * .55 && b.w > box.h * .2)(bounds(one.flatMap(i => i.px)))) continue;
        }
        const read = readsAs(run.map(i => i.px), l.char, { kind: kinder - .35 * Math.max(0, skip) });
        if (read.ok && (!best || read.score < best.read.score)) best = { run, read };
      }
      if (best) return this._takeOwn(l, best.run, best.read);
    }
    return null;
  }

  /** It is that letter. Her ink stays exactly where she put it and the guide lets go of it. */
  _takeOwn(l, run, read) {
    const before = this._memo(), was = { pool: this.pool, strokes: this.strokes, hand: this.hand }, ids = new Set(run.map(i => i.s?.id)), group = this._nextId;
    // Lines the guide had taken for something else come back to where they belong.
    const stray = this.strokes.filter(s => s.letter === l.index && !s.free && !ids.has(s.id)), hurt = new Set(run.filter(i => i.kept).map(i => i.s.letter)), whole = [...hurt].filter(i => this.letters[i].done).map(i => [this.letters[i], this.letters[i].matched]);
    this.pool = [...this.pool.filter(s => !ids.has(s.id)), ...stray.map(s => ({ id: s.id, letter: s.letter, as: s.letter, pts: s.pts, c: s.c, pale: true }))];
    this.strokes = this.strokes.filter(s => !ids.has(s.id) && !stray.includes(s));
    let last = null;
    for (const i of run) { const c = i.s ? i.s.c : this._color; last = i.s?.id ?? this._nextId++; this.strokes.push({ id: last, group: i.s ? i.s.group ?? last : group, letter: l.index, pts: this._onLetter(i.px, l.index), ...(c ? { c } : {}) }); }
    this.strokes.sort((a, b) => a.id - b.id);
    for (const i of hurt) if (i !== l.index) this._rebuild(this.letters[i]);
    // A finished letter that lent a line was read again without it: it is still finished.
    for (const [o, matched] of whole) if (!o.done) { o.matched = matched; o.done = o.own = true; o.frame = this._frameOfInk(o); }
    const parts = this.missing(l.index), fixed = l.tries > 0; l.matched = new Set(l.glyph.strokes.map((_s, i) => i)); l.done = true; l.tries = 0; l.missed.clear(); l.own = true; l.frame = this._frameOfInk(l);
    if (read.kind === 'turned') l.turned.add(0);
    // Beside a guide she was not following it: that is a letter written from memory.
    if (l.stage < STAGE_POINTS) l.opened = l.stage = STAGE_POINTS;
    this.history.push({ type: 'ink', ids: [last], before, was, own: true });
    this.touched = l.index; this.hand = { letter: l.index }; this._due = this.pool.some(x => !x.pale) ? { args: null } : null; this._clue = null; this.zoom = null; this._pickActive();
    if (hurt.size || this._shape !== this._shapeNow()) this._again();
    for (const index of parts) this._say(fixed ? 'fix' : 'step', { letter: l.index, index });
    this._say('letter', { letter: l.index, ...this.result(l.index) });
    if (this.done) this._say('done', { letter: l.index, independent: this.letters.every(x => this.result(x.index).independent) }); else this._tell();
    const turned = read.kind === 'turned' ? { letter: l.index, parts: [0], done: true } : null;
    return { type: 'step', letter: l.index, steps: [{ letter: l.index, parts, fixed, turned: !!turned, done: true }], fixed, turned, letterDone: [l.index], wordDone: this.done, own: true, loose: [] };
  }

  /** The next line of a word she is writing her own way: beside her last letter, at its size. */
  _besideHers(px) {
    const l = this.hand && this.letters[this.hand.letter]; if (!l?.done || !l.own) return false;
    const hers = bounds(this.strokes.filter(s => s.letter === l.index).flatMap(s => this._px(s))), b = bounds(px), f = this._frames[Math.min(this.letters.length - 1, l.index + 1)];
    // A letter as big as the guide and standing on it is simply on the guide.
    if (hers.h > f.h * .62 && Math.abs(hers.y + hers.h - (f.y + f.h * .88)) < f.h * .12) return false;
    return b.x + b.w / 2 > hers.x + hers.w * .7 && b.x < hers.x + hers.w * 3.2 && b.h < hers.h * 1.7 && Math.abs(b.y + b.h / 2 - hers.y - hers.h / 2) < hers.h;
  }

  /** On a finished letter's road but not on her ink, with the next letter still to come. */
  _pastIt(letter, px) {
    if (this.drawing || !this.letters[letter].done || !this.letters[letter + 1] || this.letters[letter + 1].done) return false;
    const hers = this.strokes.filter(s => s.letter === letter).map(s => this._px(s)), high = this._frames[letter].h;
    if (!hers.length || centre(px).x < centre(hers.flat()).x) return false;
    // The bars of her I reach out to both sides of it. The next letter begins beside it.
    if (bounds(px).x < centre(hers.flat()).x - high * .06) return false;
    return px.filter(p => hers.some(path => nearestOn(p, path).d < high * .045)).length < px.length * .6;
  }

  /** Nothing yet, and nothing wrong. It stays. */
  _wait(letter, pts, args) {
    const id = this._nextId++; this.history.push({ type: 'wait', ids: [id], before: this._memo() });
    if (this.drawing) this.strokes.push({ id, group: id, letter, pts, free: true, ...(this._color ? { c: this._color } : {}) });
    else { this.pool.push({ id, letter, as: this.active, pts, ...(this._color ? { c: this._color } : {}) }); if (this.pool.length > this.T.waitMost) this.pool.shift(); }
    this._due = args ? { args, id } : this._due || { args: null, id }; this.touched ??= letter;
    this._say('lift', { letter });
    return { type: 'wait', letter, loose: [] };
  }

  /** She has stopped, and there are lines nobody has made sense of. Read them once more, more
   * kindly; then as the beginning of a letter, in her place; and only then say what is missing. */
  _makeSense() {
    const due = this._due; this._due = null; if (!due) return null;
    if (!this.drawing) {
      const read = this._byHand(null, { kind: 1.3 }); if (read) return read;
      const again = this._lookAgain(); if (again) return again;
      const half = this._half(null, .8); if (half) return half;
      const begun = this._begun(); if (begun) return begun;
    }
    for (const s of this.pool) s.pale = true;
    if (!due.args) return this._quietHelp(this.letters[this.active], 1);
    const [letter, stroke, raw, view, more] = due.args, miss = this._miss(letter, stroke, raw, view, this.quietSince, more);
    if (miss.type === 'miss') return { ...miss, loose: [] };
    // Tried again and again, and this one is that shape: it has been taken after all.
    if (miss.granted) { this.pool = this.pool.filter(s => s.id !== due.id); this.strokes = this.strokes.filter(s => s.id !== due.id); return miss; }
    return null;
  }

  /** Letters close together or big run into each other's guides, and a line goes to the wrong
   * one: A's first leg becomes the end of the M before it. Once she is quiet, read each letter
   * that is still open by itself, with all its lines or with one its neighbour can spare. */
  _lookAgain() {
    if (this.drawing || !this._frames) return null;
    const linesOf = k => this.strokes.filter(s => s.letter === k && !s.free).map(s => ({ s, px: this._px(s), kept: true })), midOf = list => centre(list.flatMap(i => i.px)).x;
    const spare = (k, side) => {
      const o = this.letters[k]; if (!o?.done) return null; const lines = linesOf(k); if (lines.length < 2) return null;
      const one = lines.reduce((a, b) => (side * (centre(b.px).x - centre(a.px).x) > 0 ? b : a)), rest = lines.filter(i => i !== one);
      return (!o.own && guidedParts(rest.map(i => i.s.pts), o.glyph).size >= o.parts) || readsAs(rest.map(i => i.px), o.char, { kind: 1.3 }).ok ? one : null;
    };
    for (const l of this.letters) {
      if (l.done) continue; const a = linesOf(l.index - 1), z = linesOf(l.index + 1), from = a.length ? midOf(a) : -Infinity, to = z.length ? midOf(z) : Infinity;
      const own = this._looseInk().filter(i => (i.kept ? i.s.letter === l.index : (x => x > from && x < to)(centre(i.px).x))); if (own.length < l.parts - 1 || !own.length) continue;
      const tries = own.length >= l.parts ? [own] : []; if (own.length <= l.parts) for (const one of [spare(l.index - 1, 1), spare(l.index + 1, -1)]) if (one) tries.push([...own, one].sort((p, q) => p.s.id - q.s.id));
      for (const run of tries) { const read = readsAs(run.map(i => i.px), l.char, { kind: 1.3 }); if (read.ok) return this._takeOwn(l, run, read); }
    }
    return null;
  }

  /** Would this letter's guide stand off the paper there? Then it does not go: she could never
   * finish it. (A picture's page follows its guide instead, strip-layout.js.) */
  _offPaper(l, frame = l.frame) {
    const f = this._frames?.[l.index], b = glyphInk(l.glyph), P = this.paper; if (this.drawing || !frame || !f || !P) return false;
    const X = v => f.x + (frame.x + v * frame.w / 100) * f.w / 100, Y = v => f.y + (frame.y + v * frame.h / 100) * f.h / 100;
    return Math.min(X(b.x), X(b.x + b.w)) < 0 || Math.max(X(b.x), X(b.x + b.w)) > P.w || Y(b.y) < 0 || Y(b.y + b.h) > P.h;
  }

  /** Her letter with one part not there yet, wherever and however big she wrote it, in one line
   * or several. Every line of it stays, and the guide comes to it for the piece that is missing. */
  _half(now = null, kind = 0) {
    const l = this.letters[this.active]; if (this.drawing || !this._frames || !l || l.done || l.parts < 2) return null;
    const mine = this._looseInk().filter(i => !i.pale && (!i.kept || i.s.letter === l.index)), items = now ? [...mine, { px: now, now: true }] : mine; if (!items.length) return null;
    let best = null;
    for (let n = 1; n <= Math.min(l.parts, items.length); n++) {
      const run = items.slice(-n), box = bounds(run.flatMap(i => i.px)), high = this._frames[0].h; if (Math.max(box.w, box.h) < high * .2 || box.w > high * 1.35 || box.h > high * 1.5) continue;
      const read = almost(run.map(i => i.px), l.char, { kind }); if (read && (!best || read.score < best.read.score + (n - best.run.length) * .8)) best = { run, read };
    }
    if (!best) return null;
    const f = this._frames[l.index], F = best.read.frame, frame = { x: (F.x - f.x) * 100 / f.w, y: (F.y - f.y) * 100 / f.h, w: F.w * 100 / f.w, h: F.h * 100 / f.h }; if (this._offPaper(l, frame)) return null;
    const had = new Set(l.matched), matched = new Set(l.glyph.strokes.map((_s, i) => i).filter(i => i !== best.read.without));
    // The guide already knows as much, and she is on it: nothing to move.
    if (!now && best.run.every(i => i.kept) && !l.frame && had.size === matched.size && !had.has(best.read.without)) return null;
    const before = this._memo(), was = { pool: this.pool, strokes: this.strokes, hand: this.hand }, ids = new Set(best.run.map(i => i.s?.id)), group = this._nextId; let last = null;
    this.pool = this.pool.filter(s => !ids.has(s.id)); this.strokes = this.strokes.filter(s => !ids.has(s.id));
    for (const i of best.run) { const c = i.s ? i.s.c : this._color; last = i.s?.id ?? this._nextId++; this.strokes.push({ id: last, group: i.s ? i.s.group ?? last : group, letter: l.index, pts: this._onLetter(i.px, l.index), ...(c ? { c } : {}) }); }
    this.strokes.sort((a, b) => a.id - b.id); this.history.push({ type: 'ink', ids: [last], before, was, own: true });
    Object.assign(l, { matched, frame, own: true }); if (l.stage === STAGE_PAPER) l.stage = STAGE_POINTS; this.touched = this.active = l.index; this._due = null; this._clue = null; this._lacking = l.index;
    const parts = [...matched].filter(i => !had.has(i)); this._again(); for (const index of parts) this._say('step', { letter: l.index, index }); this._tell(true);
    return { type: 'step', letter: l.index, steps: [{ letter: l.index, parts, fixed: false, done: false }], fixed: false, turned: null, letterDone: [], wordDone: false, own: true, half: best.read.without, loose: [] };
  }

  /** Part of a letter, drawn her size and in her place: the guide comes to her. */
  _begun() {
    const l = this.letters[this.active]; if (!l || l.done || l.frame) return null;
    const mine = this._looseInk().filter(i => !i.pale && (!i.kept || i.s.letter === l.index)); if (!mine.length || mine.every(i => i.kept)) return null;
    const targets = targetStrokes(l.glyph), strokes = mine.map(i => this._onLetter(i.px, l.index)); let frame = null;
    if (strokes.length > 1) { const seen = this._seen(strokes, l.glyph); if (seen.count > Math.max(1, l.matched.size) && seen.frame) frame = seen.frame; }
    // One line alone is only taken for the first part: that is where a letter is begun.
    if (!frame && !l.matched.size) for (const i of [0]) {
      const like = strokes.map(s => ({ s, like: looksLike(s, targets[i], 1.25) })).find(x => x.like); if (!like) continue;
      const a = bounds(like.s), b = bounds(targets[i]), k = Math.max(a.w, a.h) / Math.max(b.w, b.h, 1); if (k < .3 || k > 1.5) continue;
      const c = centre(like.s), m = centre(targets[i]); frame = { x: c.x - m.x * k, y: c.y - m.y * k, w: 100 * k, h: 100 * k };
    }
    if (!frame || this._offPaper(l, frame)) return null;
    const was = { frame: l.frame, matched: l.matched }; l.frame = { x: frame.x, y: frame.y, w: frame.w, h: frame.h };
    const read = strokes.map(s => this.inFrame(l.index, [s])[0]), matched = guidedParts(read, l.glyph);
    if (!matched.size || matched.size >= l.parts) { Object.assign(l, was); return null; }
    const ids = new Set(mine.map(i => i.s.id)); this.pool = this.pool.filter(s => !ids.has(s.id));
    for (const i of mine) if (!i.kept) this.strokes.push({ id: i.s.id, group: i.s.id, letter: l.index, pts: this._onLetter(i.px, l.index), ...(i.s.c ? { c: i.s.c } : {}) });
    this.strokes.sort((a, b) => a.id - b.id); for (const e of this.history) if (e.type === 'wait' && ids.has(e.ids[0])) e.type = 'ink';
    l.matched = matched; l.own = true; if (l.stage === STAGE_PAPER) l.stage = STAGE_POINTS; this.touched = this.active = l.index; this._again();
    return this._notice(l.index);
  }

  /** A picture she draws beside the guide, bigger or smaller: the guide comes to her. */
  _ownPicture(letter, pts, had = this.letters[letter].matched.size) {
    const l = this.letters[letter]; if (stageLevel(l.stage) >= 3) return null;
    const mine = this.strokes.filter(s => s.letter === letter && (!s.free || this._due)), strokes = [...mine.map(s => s.pts), pts], seen = this._seen(strokes, l.glyph);
    if (!seen.frame || seen.count <= had) return null;
    // The guide goes for the line she has just drawn, so that line has to be part of the picture there.
    if (!standsThere([pts], seen, l.glyph)) return null;
    const f = seen.frame, k = Math.abs(f.w) / 100; if (k < .28 || k > 1.6) return null;
    const was = l.frame; l.frame = { ...f }; const matched = guidedParts(strokes.map(s => this.inFrame(letter, [s])[0]), l.glyph);
    if (matched.size <= had) { l.frame = was; return null; }
    const gained = [...matched].filter(i => !l.matched.has(i)); for (const s of mine) delete s.free; l.own = true; this._due = null;
    const kept = this._keep([{ letter, pts, view: { ok: true, gained } }], 0); l.frame = { ...f }; for (const i of [...l.matched]) if (!matched.has(i)) l.matched.delete(i); l.done = l.matched.size >= l.parts; this._again();
    return { ...kept, own: true };
  }

  /** Hers to add: kept as it is, judged by nobody, and never a part of the picture. */
  _free(letter, pts) {
    const id = this._nextId++;
    this.history.push({ type: 'ink', ids: [id], before: this._memo() });
    this.strokes.push({ id, group: id, letter, pts, free: true, ...(this._color ? { c: this._color } : {}) });
    this.touched = letter;
    if (!this.done) { this._pickActive(); this._tell(); }
    return { type: 'free', letter, loose: [] };
  }

  /** Colouring in: a line that stays inside something round or closed she has already drawn.
   * A small one right on a part still missing is a try at that part, so it is answered. */
  _coloursIn(letter, stroke) {
    const l = this.letters[letter], targets = targetStrokes(l.glyph), line = resample(stroke, 3);
    if (strokeLength(stroke) < this.T.tick || this._within(letter, line) < 0.86) return false;
    // Running along a part still to draw, or a small mark right on one, is a try at it.
    const b = bounds(stroke), c = centre(stroke), length = strokeLength(stroke);
    return this.missing(letter).every(i => {
      const on = line.filter(p => pointToPolylineDistance(p, targets[i]) <= 10).length / line.length;
      if (length > pathLength(targets[i]) * 2.6 + 30) return true;
      return on < 0.55 && (Math.max(b.w, b.h) >= 26 || pointToPolylineDistance(c, targets[i]) > 15);
    });
  }

  /** How much of a line lies inside the round or closed parts she already has. */
  _within(letter, line) {
    const l = this.letters[letter], targets = targetStrokes(l.glyph);
    const shapes = [...l.matched].filter(i => isClosed(targets[i]) && pathLength(targets[i]) > 60).map(i => targets[i]);
    return shapes.length ? line.filter(p => shapes.some(shape => inside(p, shape) || pointToPolylineDistance(p, shape) < 4)).length / line.length : 0;
  }
  _justColour(letter, stroke, gained) {
    const targets = targetStrokes(this.letters[letter].glyph), asked = gained.reduce((sum, i) => sum + pathLength(targets[i]), 0);
    return strokeLength(stroke) > asked * 1.9 + 24 && turning(stroke) > gained.reduce((sum, i) => sum + turning(targets[i]), 0) + 6 && this._within(letter, resample(stroke, 3)) > 0.8;
  }

  _pieces(pts, at, frames) {
    const runs = [];
    for (let i = 0; i < pts.length; i++) {
      const last = runs.at(-1);
      if (last && last.letter === at[i]) last.pts.push(pts[i]);
      else runs.push({ letter: at[i], pts: last ? [last.pts.at(-1), pts[i]] : [pts[i]] });
    }
    // A short dip across the border belongs to the letter it came from.
    const long = runs.filter(run => pathLength(run.pts) * 100 / (frames[run.letter].w || 100) >= 12);
    const out = [];
    for (const run of long) {
      const last = out.at(-1);
      if (last && last.letter === run.letter) last.pts.push(...run.pts);
      else out.push({ letter: run.letter, pts: run.pts.slice() });
    }
    return out;
  }

  /**
   * One stroke against one letter: may it stay, and what does it add?
   * It stays for one of three reasons only: it finishes a part, it is a real piece of a
   * part still open, or it goes over what she has already written. A line that does none
   * of these gets an answer; it is never kept in silence.
   */
  _judge(letter, stroke) {
    const l = this.letters[letter];
    if (!l?.glyph) return { ok: false, gained: [] };
    if (stageLevel(l.stage) >= 3) return this._judgeBlank(letter, stroke);
    const targets = targetStrokes(l.glyph), before = this._read(letter), had = l.matched;
    // After a few misses on a letter she plainly means it: read her a little more kindly.
    const kind = Math.min(1, l.tries / 3), near = this.T.near + 3 * kind;
    const leans = l.done ? [] : leanPlacements([stroke], l.glyph).map(strokes => strokes[0]);
    const best = (paths, leaning) => {
      let read = readStroke(stroke, l.glyph, { near: l.done ? 7 : near, paths });
      if (leaning) for (const leaned of leans) { const again = readStroke(leaned, l.glyph, { near, paths }); if (again.share > read.share) read = again; }
      return read;
    };
    const after = l.done ? had : guidedParts([...before, stroke], l.glyph, had);
    const gained = [...after].filter(i => !had.has(i));
    // Only the parts it finishes, and those she already has, may speak for this line. A
    // slash that brushes past an undrawn stem borrows nothing from it.
    const read = best(gained.length ? formPathsFor(l.glyph, i => had.has(i) || gained.includes(i)) : formPaths(l.glyph), gained.length > 0);
    const ink = read.length / letterLength(l.glyph);
    // Going over the letter again and again is still writing it; crossing it that much is not.
    const heavy = (ink > this.T.busyInk && read.mean > this.T.busyMean) || (ink > this.T.scribbleInk && read.share < this.T.scribbleShare);
    // Round and round, or back and forth, inside one part's road: near it all the way, but
    // far more line than the part and never settling on it. Going over it again settles.
    const over = gained.length ? read.own / Math.max(20, gained.reduce((sum, i) => sum + pathLength(targets[i]), 0)) : 0;
    // The same, whatever it finishes: a little knot of zigzags that travels nowhere.
    const reach = bounds(stroke), tight = gained.length ? this.T.knot : this.T.knot - 0.9;
    const knot = read.length > Math.max(reach.w, reach.h, 8) * tight ? read.length / Math.max(6, along(stroke, formPaths(l.glyph))) : 0;
    const busy = (gained.length === 1 && over > this.T.overMost) || (over > this.T.over && (read.mean > this.T.offLine || (read.mean > this.T.offLine - 1 && read.direct < 0.76))) ||
      (knot > tight && (gained.length ? read.mean > this.T.offLine || read.direct < 0.74 : read.mean > 3 || read.direct < 0.86) && turning(stroke) > 8);
    // A narrow zigzag aimed right down one part stays near it and covers it, but swings.
    const aimed = !l.done && gained.length <= 1 ? gained[0] ?? this._mostlyOn(letter, stroke) : null;
    const swings = aimed != null && pathLength(targets[aimed]) >= 28 && zigzags(sway(stroke, targets[aimed]));
    const clean = !heavy && !busy && !swings && read.direct >= this.T.direct && read.share >= this.T.explained - 0.1 * kind &&
      read.far <= this.T.farShare + 0.12 * kind && read.detours <= Math.max(0, gained.length - 1);
    let ok = clean && gained.length > 0;
    if (clean && !ok) {
      const more = this.missing(letter).some(i => {
        const now = partCover(targets[i], [...before, stroke]).cover;
        return now >= 0.15 && now - (before.length ? partCover(targets[i], before).cover : 0) >= Math.min(0.15, 11 / pathLength(targets[i]));
      });
      const again = () => had.size > 0 && readStroke(stroke, l.glyph, { near: 8, paths: formPathsFor(l.glyph, i => had.has(i)) }).share >= 0.68;
      // A tick has to sit right on the letter to be a piece of it.
      ok = (more || again()) && (read.length >= this.T.tick || readStroke(stroke, l.glyph, { near: 5 }).share > 0.8);
    }
    return { ok, gained: ok ? gained : [], read, heavy, busy: busy || swings, would: gained, ink };
  }

  /** The open part most of this line lies on, if any. */
  _mostlyOn(letter, stroke) {
    const targets = targetStrokes(this.letters[letter].glyph), line = resample(stroke, 4);
    let best = null;
    for (const i of this.missing(letter)) {
      const on = line.filter(p => pointToPolylineDistance(p, targets[i]) <= 12).length / line.length;
      if (on > (best?.on ?? 0.7)) best = { i, on };
    }
    return best?.i ?? null;
  }

  _judgeBlank(letter, stroke) {
    const l = this.letters[letter];
    // Read from her raw ink: the frame is where her letter was found, not where it must be.
    stroke = this.fromFrame(letter, stroke);
    const strokes = [...this.inkOf(letter), stroke];
    const length = strokeLength(stroke), size = Math.max(6, bounds(stroke).w, bounds(stroke).h);
    const twist = turning(stroke);
    const heavy = (length / size > 5.5 && twist > 12) || length > letterLength(l.glyph) * 3.2;
    if (heavy) return { ok: false, gained: [], would: [], heavy, ink: length / letterLength(l.glyph) };
    let seen = this._seen(strokes, l.glyph);
    // All there but facing the wrong way: kept for now, and answered at her next pause.
    if (!this.drawing && seen.count === l.parts && isMirrored(strokes, l.char, l.glyph)) seen = { matched: new Set(l.matched), count: l.matched.size, mirrored: true };
    const gained = [...seen.matched].filter(i => !l.matched.has(i));
    return { ok: true, gained, would: gained, seen, blank: true, ink: length / letterLength(l.glyph) };
  }

  _keep(list, t) {
    const group = this._nextId;
    const entry = { type: 'ink', ids: [], before: this._memo() };
    const steps = [];
    for (const { letter, pts, view } of list) {
      const id = this._nextId++;
      this.strokes.push({ id, group, letter, pts, ...(this._color ? { c: this._color } : {}) });
      entry.ids.push(id);
      const l = this.letters[letter];
      if (l.done || !view.gained.length) continue;
      if (view.blank && view.seen.count < l.parts) {
        // Blank paper: what an unfinished letter shows may still be re-read.
        l.matched = new Set(view.seen.matched);
        if (view.seen.frame && !this._offPaper(l, view.seen.frame)) l.frame = { ...view.seen.frame };
        steps.push({ letter, parts: view.gained, fixed: false, done: false });
        continue;
      }
      for (const i of view.gained) l.matched.add(i);
      const again = l.tries > 0, fixed = again || view.gained.some(i => l.missed.has(i));
      for (const i of view.gained) { l.missed.delete(i); if (fixed) l.mended.add(i); }
      const turned = view.gained.length === 1 && this._otherWay(letter, view.gained[0], pts);
      if (turned) l.turned.add(view.gained[0]);
      l.tries = 0;
      l.done = l.matched.size >= l.parts;
      if (view.blank && l.done) l.frame = this.drawing && view.seen.frame ? { ...view.seen.frame } : this._frameOfInk(l);
      steps.push({ letter, parts: view.gained, fixed, again, turned, done: l.done });
    }
    this.history.push(entry);
    this.touched = list.at(-1).letter;
    if (steps.length) this._clue = null;
    if (this.zoom != null && this.letters[this.zoom].done) this.zoom = null;
    this._pickActive();
    for (const step of steps) {
      for (const index of step.parts) this._say(step.fixed ? 'fix' : 'step', { letter: step.letter, index });
      if (step.done) this._say('letter', { letter: step.letter, ...this.result(step.letter) });
    }
    if (!steps.length) this._say('lift', { letter: this.touched });
    if (this.done) this._say('done', { letter: this.touched, independent: this.letters.every(l => this.result(l.index).independent) });
    else this._tell();
    return { type: steps.length ? 'step' : 'keep', letter: this.touched, steps, fixed: steps.some(s => s.fixed),
      turned: steps.find(s => s.turned && !s.done) || steps.find(s => s.turned) || null,
      letterDone: steps.filter(s => s.done).map(s => s.letter), wordDone: steps.length > 0 && this.done, again: steps.some(s => s.again), loose: [] };
  }

  /** One plain line, drawn from its end to its start. It counts; it is only worth showing. */
  _otherWay(letter, part, pts) {
    const path = targetStrokes(this.letters[letter].glyph)[part], line = this.inFrame(letter, [pts])[0];
    if (isClosed(path) || strokeLength(line) > pathLength(path) * 1.6) return false;
    const a = line[0], b = line.at(-1), s = path[0], e = path.at(-1);
    return dist(a, e) + dist(b, s) + 12 < dist(a, s) + dist(b, e);
  }

  /** On blank paper she is remembering: nothing points at the page until she needs it. */
  get recalling() {
    const l = this.letters[this.active];
    // A loose line can sit for a moment while we see what she adds to it.
    // The start on a guided picture stays visible during that pause.
    return !!l && !l.done && (l.stage === STAGE_PAPER || this._hid(l) || !!this.hand || (!this.drawing && !!this._due)) && !this._clue;
  }

  /** Alone, mended by herself after a clue, or helped. Alone and mended are both hers. */
  result(letter) {
    const l = this.letters[letter];
    const how = l.help >= 2 || l.granted.size || l.misses > 2 ? 'helped' : l.misses || l.mended.size ? 'mended' : 'alone';
    return { how, independent: how !== 'helped', misses: l.misses, help: l.help, opened: this._hid(l) ? STAGE_PAPER : this.card ? Math.min(l.opened, l.stage) : l.opened, stage: l.stage, turned: l.turned.size > 0 };
  }

  // ---------------------------------------------------------------- a miss

  _miss(letter, stroke, raw, view, t, { across = false, frames, ptsPx } = {}) {
    let l = this.letters[letter];
    const length = strokeLength(stroke);
    // A stray tick (a knuckle, the crayon bouncing) is brushed off and never counts.
    if (length < this.T.tick) return { type: 'slip', letter, loose: [raw] };

    let found = null;
    const heavy = view?.heavy || view?.busy || across;
    const twist = turning(stroke);
    if (l.done || !this.missing(letter).length) {
      // The letter was already whole. Was this meant for one beside it?
      if (!heavy) found = this._meantForNeighbour(letter, ptsPx, frames);
      if (found) l = this.letters[found.letter];
      else {
        this._say('miss', { letter, reason: 'extra', why: heavy ? 'scribble' : 'extra-line', tries: 0, stray: this.fromFrame(letter, stroke), counted: false });
        this.touched = letter; this._pickActive(); if (!this.done) this._tell(true);
        return { type: 'miss', letter, reason: 'extra', why: heavy ? 'scribble' : 'extra-line', counted: false, tries: 0, loose: [raw] };
      }
    }
    if (!found && view?.busy) found = this._isLoop(letter, stroke, view, twist) || { letter, reason: 'extra', why: 'scribble', part: view.would[0] ?? this._wanted(letter) };
    if (!found && this._isScribble(view, stroke, twist, l)) found = { letter, reason: 'extra', why: 'scribble', part: this._wanted(letter) };
    if (!found) found = (!this.drawing && this._isReversed(letter, stroke)) || this._isLoop(letter, stroke, view, twist) || this._isFar(letter, stroke)
      || this._meantForNeighbour(letter, ptsPx, frames, true) || { letter, reason: 'off', why: 'off-the-letter', part: this._closestPart(letter, stroke) };

    // A blank card has no places yet. What is no letter falls off it, twice, and nobody says anything;
    // the third time in a row the letter she is on comes to help. (If she stops, it comes sooner.)
    if (this._hid(this.letters[found.letter]) && !this.inkOf(found.letter).length) {
      const on = this.letters[this.active]; on.fell = (on.fell || 0) + 1;
      if (on.fell < 3) {
        this._say('miss', { letter, reason: 'extra', why: 'scribble', tries: 0, stray: this.fromFrame(letter, stroke), counted: false });
        return { type: 'miss', letter, reason: 'extra', why: 'scribble', counted: false, tries: 0, loose: [raw] };
      }
      if (!on.done && on.index !== found.letter) found = { ...found, letter: on.index, part: this._wanted(on.index) };
    }
    const target = this.letters[found.letter];
    // She has tried this part again and again, and this one is that shape: it is hers.
    if (target.tries >= 2 && ['far', 'off-the-letter', 'extra-loop'].includes(found.why) && found.letter === letter && this._meansPart(target, stroke, found.part)) {
      const near = this._seat(target, stroke, found.part);
      target.granted.add(found.part);
      const kept = this._keep([{ letter, pts: raw, view: { ok: true, gained: [found.part, ...near].filter((v, i, a) => a.indexOf(v) === i && !target.matched.has(v)) } }], t);
      return { ...kept, granted: true };
    }
    target.tries++; target.misses++;
    target.missed.add(found.part);
    this.touched = found.letter;
    this.active = found.letter; this._show(target);
    const gap = this.gapOf(found.letter, found.part);
    this._clue = { letter: found.letter, part: found.part, gap, reason: found.reason, why: found.why, level: 0 };
    const detail = { letter: found.letter, index: found.part, reason: found.reason, why: found.why, tries: target.tries, counted: true,
      gap, stray: this.fromFrame(letter, stroke) };
    const help = this._helpAfterMiss(target, found);
    if (this._shape !== this._shapeNow()) this.announce();
    this._say('miss', detail);
    return { type: 'miss', ...detail, part: found.part, help, loose: [raw] };
  }

  /** The part she has been asked for on this letter. */
  _wanted(letter) {
    const missing = this.missing(letter);
    return this._clue?.letter === letter && missing.includes(this._clue.part) ? this._clue.part : missing[0] ?? 0;
  }

  _isScribble(view, stroke, twist, l) {
    if (view?.heavy) return true;
    const b = bounds(stroke), size = Math.max(8, b.w, b.h), length = strokeLength(stroke);
    // Back and forth or round and round: far more line than its size, turning all the way.
    return twist > 9 && length / size > 3 && (view?.read?.share ?? 0) < 0.6 && l.parts > 0;
  }

  /** The same line on the other side: a B whose bowls face left, a backwards N. */
  _isReversed(letter, stroke) {
    const l = this.letters[letter], targets = targetStrokes(l.glyph), missing = this.missing(letter);
    const ink = glyphInk(l.glyph), stem = targets.find((_p, i) => partName(l.glyph, i) === 'stem');
    const axes = [ink.x + ink.w / 2, ...(stem ? [stem[0].x] : [])];
    for (const x of axes) {
      const flipped = mirror([stroke], x)[0];
      const read = readStroke(flipped, l.glyph);
      if (read.share < 0.7 || read.far > 0.2 || read.detours) continue;
      const parts = [...guidedParts([...this._read(letter), flipped], l.glyph, l.matched)].filter(i => !l.matched.has(i) && missing.includes(i));
      // Something that is the same both ways round is not backwards, it is just off.
      const real = parts.filter(i => !looksLike(mirror([targets[i]], centre(targets[i]).x)[0], targets[i]) || Math.abs(centre(targets[i]).x - x) > 9);
      if (real.length) return { letter, reason: 'backwards', why: 'reversed', part: real[0] };
    }
    return null;
  }

  /** The part is in there, with a loop or a detour drawn on. */
  _isLoop(letter, stroke, view, twist) {
    const l = this.letters[letter], targets = targetStrokes(l.glyph);
    const before = this._read(letter);
    let best = null;
    for (const i of this.missing(letter)) {
      const now = partCover(targets[i], [...before, stroke]).cover, was = before.length ? partCover(targets[i], before).cover : 0;
      if (now - was > (best?.add || 0.45)) best = { i, add: now - was };
    }
    if (!best) return null;
    const own = turning(targets[best.i]);
    return { letter, reason: 'extra', why: twist - own > this.T.loopTurn ? 'extra-loop' : 'extra-line', part: best.i };
  }

  _isFar(letter, stroke) {
    const l = this.letters[letter], targets = targetStrokes(l.glyph);
    let best = null;
    for (const i of this.missing(letter)) {
      const like = looksLike(stroke, targets[i]);
      if (like && (!best || like.away < best.away)) best = { i, away: like.away };
    }
    return best ? { letter, reason: 'off', why: 'far', part: best.i } : null;
  }

  /** Her line, moved over, is exactly what the unfinished letter next door is missing. */
  _meantForNeighbour(letter, ptsPx, frames, onlyIfBetter = false) {
    if (!frames || !ptsPx) return null;
    for (const i of [letter - 1, letter + 1]) {
      const l = this.letters[i];
      if (!l || l.done || !l.glyph || (onlyIfBetter && !l.matched.size)) continue;
      const own = toGlyphSpace([ptsPx], frames[i])[0];
      const targets = targetStrokes(l.glyph);
      for (const part of this.missing(i)) {
        const like = looksLike(own, targets[part]);
        if (like && Math.abs(like.dy) < 24) return { letter: i, reason: 'off', why: 'neighbour', part };
      }
    }
    return null;
  }

  /** Which part a wild line was for: one it roughly resembles nearby, or else simply the
   * part she had been shown, so the page does not change its mind about what comes next. */
  _closestPart(letter, stroke) {
    const targets = targetStrokes(this.letters[letter].glyph), missing = this.missing(letter);
    let best = null;
    for (const i of missing) {
      const like = looksLike(stroke, targets[i], 1.1);
      if (like && like.away < 30 && (!best || like.away < best.away)) best = { i, away: like.away };
    }
    return best ? best.i : this._wanted(letter);
  }

  _meansPart(l, stroke, part) {
    const like = looksLike(stroke, targetStrokes(l.glyph)[part], 1.25);
    return !!like && like.away < 26;
  }
  _seat(l, stroke, part) {
    const like = looksLike(stroke, targetStrokes(l.glyph)[part], 1.25);
    const seated = moved(stroke, like.dx, like.dy);
    return [...guidedParts([...this._read(l.index), seated], l.glyph, l.matched)].filter(i => !l.matched.has(i) && i === part);
  }

  /** The exact stretch of a part still to draw, in glyph space of its letter. */
  gapOf(letter, part) {
    const path = targetStrokes(this.letters[letter].glyph)[part];
    if (!path) return null;
    const { cover, gap } = partCover(path, this._read(letter));
    return this.fromFrame(letter, cover > 0.2 && gap ? gap : path);
  }

  // ---------------------------------------------------------------- help

  _raise(l, level) { l.help = Math.max(l.help, level); }

  /** First miss: just the clue. Second: show that one part and give the guide back a
   * step. Third: bring the letter closer on the full road. After that, stepping stones. */
  _helpAfterMiss(l, { part }) {
    if (l.tries < 2) { if (l.unsure && l.stage > STAGE_ROAD) this._easier(l); this._raise(l, 1); return null; }
    if (l.tries === 2 && l.stage > STAGE_ROAD) this._easier(l);
    if (l.tries >= 3) { l.stage = STAGE_ROAD; this.zoom = l.index; }
    const level = l.tries >= 4 ? 4 : 3;
    this._raise(l, l.tries >= 3 ? 3 : 2);
    return { letter: l.index, part, level, zoom: this.zoom === l.index };
  }

  _easier(l) {
    // Blank paper comes back as dots on her own letter, at her size, not as a new page.
    if (l.stage === STAGE_PAPER) { l.stage = STAGE_DOTS; if (this._offPaper(l)) l.frame = null; this._reread(l); }
    else l.stage = Math.max(STAGE_ROAD, l.stage - 1);
  }

  _reread(l) {
    const strokes = this._read(l.index);
    l.matched = strokes.length ? guidedParts(strokes, l.glyph) : new Set();
    l.done = l.matched.size >= l.parts;
  }

  /** The strip shows help a moment after a miss, so the clue is seen first. */
  help({ letter, part, level }) {
    const l = this.letters[letter];
    if (!l || l.done || this.penDown) return null;
    this._raise(l, level >= 4 ? 3 : level >= 2 ? 2 : 1);
    this.active = letter; this._show(l);
    const gap = this.gapOf(letter, part);
    this._clue = { ...(this._clue?.part === part && this._clue.letter === letter ? this._clue : { reason: 'missing', why: this._whyMissing(l, part) }), letter, part, gap, level };
    const detail = { letter, index: part, level, gap };
    if (this._shape !== this._shapeNow()) this.announce();
    this._say('help', detail);
    return detail;
  }

  /** She tapped a letter instead of writing: "show me this one". */
  askFor(letter) {
    const l = this.letters[letter];
    if (!l || l.done) return null;
    this.touched = letter; this._pickActive();
    const part = this._clue?.letter === letter ? this._clue.part : this.missing(letter)[0];
    return part == null ? null : this.help({ letter, part, level: 3 });
  }

  _whyMissing(l, part) {
    const name = partName(l.glyph, part);
    const only = l.matched.size === 1 && partName(l.glyph, [...l.matched][0]) === 'stem' && l.parts > 1;
    return only ? 'stem-only' : 'missing-' + name;
  }

  /** What an unfinished letter most needs, with her partly drawn piece first. */
  _lacks(letter) {
    const l = this.letters[letter], ink = this._read(letter), targets = targetStrokes(l.glyph);
    const missing = this.missing(letter);
    const begun = missing.map(i => ({ i, ...partCover(targets[i], ink) })).filter(c => c.cover >= 0.3).sort((a, b) => b.cover - a.cover)[0];
    if (begun) return { part: begun.i, reason: 'short', why: 'short' };
    return { part: missing[0], reason: 'missing', why: this._whyMissing(l, missing[0]) };
  }

  /**
   * Called every frame or so while nothing is being drawn. Returns help to show now, or
   * null. Ordinary pauses are silent; the ladder resets the moment she touches the page.
   */
  tick(t) {
    if (this.penDown || this.done || !this.letters.length) return null;
    const quiet = t - this.quietSince;
    if (this._due && quiet > this.T.waitMs) {
      if (!this.card || quiet > this.T.clueMs) return this._makeSense();
      // On a blank card a line may stand there while she thinks. It is read again, and no more.
      if (!this._due.read) { this._due.read = true; const read = this._byHand(null, { kind: 1.3 }) || this._lookAgain(); if (read) return read; }
      return null;
    }
    if (!this._looked && quiet > this.T.waitMs) { this._looked = true; const read = this._lookAgain(); if (read) { this._looked = false; return read; } const half = this.letters[this.active]?.stage !== STAGE_PAPER && this._half(null, .6); if (half) return half; }
    if (this._lacking != null && quiet > this.T.halfMs) { const l = this.letters[this._lacking]; this._lacking = null; if (!l.done && this.missing(l.index).length === 1 && !(this.card && quiet < this.T.leftMs)) { l.said = true; return this._notice(l.index); } }
    // She went on to another letter and left a part behind.
    if (quiet > this.T.leftMs && this.rung === 0) {
      const left = this.letters.find(l => !l.done && l.index !== this.touched && this.touched != null && !l.said &&
        (l.matched.size || this.inkOf(l.index).length) && this.letters[this.touched].done);
      if (left) { left.said = true; return this._notice(left.index, 'left'); }
      const l = this.letters[this.touched];
      if (l && !l.done && stageLevel(l.stage) >= 3 && quiet > this.T.blankTryMs && this._wholeTry(l)) return this._blankMiss(l);
    }
    const l = this.letters[this.active];
    if (!l || l.done) return null;
    const T = this.T, ladder = this.strokes.length
      ? [[T.clueMs, 1], [T.showMs, 3]] : [[T.startClueMs, 1], [T.startShowMs, 3]];
    let due = -1;
    for (let i = this.rung; i < ladder.length; i++) if (quiet >= ladder[i][0]) due = i;
    if (due >= 0) {
      this.rung = due + 1;
      return this._quietHelp(l, ladder[due][1]);
    }
    // Everything has been said and shown, and she has not touched the page since. The light stays
    // where it is, and now and then the hand goes over it again without a sound.
    const past = this.rung - ladder.length;
    if (past >= 0 && quiet >= ladder.at(-1)[0] + T.againMs + past * T.restMs) { this.rung++; return this._quietHelp(l, 3, true); }
    return null;
  }

  _quietHelp(l, level, hushed = false) {
    this._show(l);
    // Nothing written there yet, only the printed word to look at. First the letter shows itself once more (word-strip.js);
    // if that was not enough its dots come up, and it counts as written over dots.
    if (level >= 3 && !this.drawing && l.stage === STAGE_POINTS && !this.inkOf(l.index).length && !this.pool.length) l.opened = l.stage = STAGE_DOTS;
    const kept = this._clue?.letter === l.index && !l.matched.has(this._clue.part) ? this._clue : null;
    const lacks = kept ? { part: kept.part, reason: kept.reason, why: kept.why } : this._lacks(l.index);
    if (lacks.part == null) return null;
    if (level >= 3 && !hushed) {
      const id = this.partId(l.index, lacks.part), shown = this._showings.get(id) || 0;
      if (shown >= this.T.showsPerPart) return null;
      this._showings.set(id, shown + 1);
      if (l.unsure && l.stage > STAGE_ROAD) this._easier(l);
    }
    this._clue = { letter: l.index, ...lacks, gap: this.gapOf(l.index, lacks.part), level };
    this._raise(l, Math.min(3, level));
    const detail = { letter: l.index, index: lacks.part, level, gap: this._clue.gap, reason: lacks.reason, why: lacks.why, quiet: true, ...(hushed ? { hushed } : {}) };
    if (this._shape !== this._shapeNow()) this.announce();
    this._say('help', detail);
    return { type: 'help', ...detail, part: lacks.part, zoom: this.zoom === l.index };
  }

  /** A part was left behind: a clue, once, that does not count against her. */
  _notice(letter) {
    const l = this.letters[letter], lacks = this._lacks(letter);
    if (lacks.part == null) return null;
    this.active = letter; this._show(l);
    l.missed.add(lacks.part);
    this._raise(l, 1);
    this._clue = { letter, ...lacks, gap: this.gapOf(letter, lacks.part), level: 1 };
    const detail = { letter, index: lacks.part, reason: lacks.reason, why: lacks.why, tries: l.tries, gap: this._clue.gap, counted: false, left: true };
    this._say('miss', detail);
    return { type: 'miss', ...detail, part: lacks.part, loose: [] };
  }

  // ---------------------------------------------------------------- blank paper

  _wholeTry(l) {
    if (l.triedInk === this.inkOf(l.index).length) return false;
    const ink = this.inkOf(l.index), all = ink.flat();
    if (!all.length) return false;
    const b = bounds(all), size = Math.max(10, b.w, b.h), model = glyphInk(l.glyph);
    const length = ink.reduce((sum, path) => sum + pathLength(path), 0);
    const share = (length / size) / (letterLength(l.glyph) / Math.max(model.w, model.h));
    return share >= 0.7;
  }

  /** About a letter's worth of ink on blank paper that is not this letter yet. */
  _blankMiss(l) {
    l.triedInk = this.inkOf(l.index).length;
    const strokes = this.inkOf(l.index), x = centre(strokes.flat()).x;
    const flipped = this.drawing ? { count: 0 } : traceParts(mirror(strokes, x), l.glyph, { copyModel: true });
    const seen = this._seen(strokes, l.glyph);
    const backwards = !this.drawing && (seen.count === l.parts || (flipped.count === l.parts && isMirrored(strokes, l.char, l.glyph)));
    if (seen.frame && !backwards && !this._offPaper(l, seen.frame)) l.frame = { ...seen.frame };
    l.matched = backwards ? new Set() : new Set(seen.matched);
    const missing = this.missing(l.index);
    const part = backwards ? (missing.find(i => partName(l.glyph, i) !== 'stem') ?? missing[0]) : missing[0];
    if (part == null) return null;
    l.tries++; l.misses++; l.missed.add(part);
    this.active = l.index;
    let loose = [];
    // First whole try: a clue on her own letter. Then the dots come back around it, and
    // only what never was part of the letter lets go.
    if (backwards || l.tries >= 2 || !l.frame) {
      const ink = this.strokes.filter(s => s.letter === l.index);
      if (backwards) { l.frame = this._frameFromStem(l, strokes, flipped); l.stage = STAGE_DOTS; }
      else this._easier(l);
      const keep = ink.filter(s => { const r = readStroke(this.inFrame(l.index, [s.pts])[0], l.glyph); return r.share >= 0.62 && r.far < 0.3; });
      const rest = ink.filter(s => !keep.includes(s));
      // On a picture they stay where she put them, as her own lines do beside a guide.
      if (this.drawing) for (const s of rest) s.free = true;
      else { loose = rest.map(s => s.pts); if (loose.length) this._drop(rest.map(s => s.id)); }
      if (backwards) this._settleIn(l);
      this._reread(l);
    }
    const target = this.missing(l.index).includes(part) ? part : this.missing(l.index)[0];
    if (target == null) return null;
    this._clue = { letter: l.index, part: target, gap: this.gapOf(l.index, target), reason: backwards ? 'backwards' : 'missing', why: backwards ? 'reversed' : this._whyMissing(l, target), level: 1 };
    const detail = { letter: l.index, index: target, reason: this._clue.reason, why: this._clue.why, tries: l.tries, gap: this._clue.gap, counted: true };
    const help = this._helpAfterMiss(l, { part: target });
    if (this._shape !== this._shapeNow()) this.announce();
    this._say('miss', detail);
    return { type: 'miss', ...detail, part: target, help, loose };
  }

  /** Her backwards letter keeps its stem and its size; the rest goes on the right side. */
  _frameFromStem(l, strokes, flipped) {
    const f = flipped.frame, b = bounds(strokes.flat()), ink = glyphInk(l.glyph);
    const h = f ? f.h : b.h * 100 / ink.h, w = f ? f.w : b.w * 100 / Math.max(20, ink.w);
    const y = f ? f.y : b.y - ink.y * h / 100;
    const stemAt = targetStrokes(l.glyph).find((_p, i) => partName(l.glyph, i) === 'stem');
    if (!stemAt) return { x: b.x - ink.x * w / 100, y, w, h };
    // In a mirrored letter the stem is at the far side of her ink.
    const stemX = b.x + b.w;
    return { x: stemX - stemAt[0].x * w / 100, y, w, h };
  }

  /** Turned round, the letter may reach over its neighbour: slide it and her stem back. */
  _settleIn(l) {
    const ink = glyphInk(l.glyph), f = l.frame, left = f.x + ink.x * f.w / 100, right = left + ink.w * f.w / 100;
    const dx = right > ink.x + ink.w + 6 ? ink.x + ink.w + 6 - right : left < ink.x - 6 ? ink.x - 6 - left : 0;
    if (!dx) return;
    l.frame = { ...f, x: f.x + dx };
    for (const s of this.strokes) if (s.letter === l.index) s.pts = moved(s.pts, dx, 0);
  }

  /** The model's box laid over the letter she wrote on blank paper. */
  _frameOfInk(l) {
    const b = bounds(this.inkOf(l.index).flat()), ink = glyphInk(l.glyph), w = Math.max(20, b.w) * 100 / Math.max(20, ink.w), h = Math.max(20, b.h) * 100 / Math.max(20, ink.h);
    return { x: b.x + b.w / 2 - (ink.x + ink.w / 2) * w / 100, y: b.y + b.h / 2 - (ink.y + ink.h / 2) * h / 100, w, h };
  }

  _drop(ids) {
    const gone = new Set(ids);
    this.strokes = this.strokes.filter(s => !gone.has(s.id));
    for (const e of this.history) if (e.ids) e.ids = e.ids.filter(id => !gone.has(id));
    this.history = this.history.filter(e => e.type !== 'ink' || e.ids.length);
  }

  // ---------------------------------------------------------------- undo and clear

  _memo() {
    return this.letters.map(l => ({ matched: [...l.matched], granted: [...l.granted], done: l.done, frame: l.frame, stage: l.stage }));
  }
  /** Put the letters back to how they stood. Without a note of it (after a return, or
   * when her letter's frame has moved since) the remaining ink is simply read again. */
  _recall(memo, touched) {
    for (const l of this.letters) {
      const m = memo?.[l.index], frame = f => f ? [f.x, f.y, f.w, f.h].join() : '';
      if (m && frame(m.frame) === frame(l.frame) && (m.stage < STAGE_PAPER) === (l.stage < STAGE_PAPER)) {
        l.matched = new Set(m.matched); l.granted = new Set(m.granted); l.done = m.done;
      } else if (touched.has(l.index)) this._rebuild(l);
    }
  }
  _rebuild(l) {
    const all = this._read(l.index);
    let matched = new Set();
    if (stageLevel(l.stage) >= 3) matched = all.length ? new Set(this._seen(all, l.glyph).matched) : matched;
    else for (let n = 1; n <= all.length; n++) matched = guidedParts(all.slice(0, n), l.glyph, matched);
    l.matched = matched; l.granted = new Set(); l.done = matched.size >= l.parts;
  }
  /** Something was taken away or put back: the picture starts again from how things are. */
  _again() { this._emit('coach:clear', { word: this.word }); this.announce(); }
  get canUndo() { return this.history.length > 0; }
  get canClear() { return this.clearTarget() != null; }

  undo(t = 0) {
    const last = this.history.pop();
    if (!last) return null;
    this.quietSince = t; this.rung = 0; this._clue = null; this._due = null;
    if (last.type === 'clear') {
      this.strokes = [...this.strokes, ...last.strokes].sort((a, b) => a.id - b.id);
      this._recall(last.before, new Set([last.letter])); if (last.pool) this.pool = last.pool;
      this.touched = last.letter;
    } else if (last.own) {
      // Only the last line goes. The others are what they were before it made them a letter.
      this.pool = last.was.pool; this.strokes = last.was.strokes; this.hand = last.was.hand;
      this.letters.forEach((l, i) => { const m = last.before[i]; l.matched = new Set(m.matched); l.granted = new Set(m.granted); l.done = m.done; l.frame = m.frame; l.stage = m.stage; if (!l.done) l.own = false; });
    } else {
      this.pool = this.pool.filter(s => !last.ids.includes(s.id));
      const gone = this.strokes.filter(s => last.ids.includes(s.id));
      this.strokes = this.strokes.filter(s => !last.ids.includes(s.id));
      this._recall(last.before, new Set(gone.map(s => s.letter)));
      this.touched = gone.at(-1)?.letter ?? this.touched;
    }
    for (const l of this.letters) l.triedInk = undefined;
    this._pickActive();
    this._again();
    return { type: 'undo', back: last.type === 'clear', letter: this.touched };
  }

  /** The letter the rubber takes: the one she is on, or the last one that has ink. */
  clearTarget() {
    if (this._due && this.pool.length) return this.active;
    const has = i => i != null && this.strokes.some(s => s.letter === i);
    return has(this.touched) ? this.touched : has(this.active) ? this.active : this.strokes.at(-1)?.letter ?? null;
  }
  /** Rub out one letter. Undo brings every line of it back. */
  clear(t = 0) {
    const letter = this.clearTarget();
    if (letter == null) return null;
    const l = this.letters[letter];
    // The broom takes what is lying about first, if that is what she was just doing.
    if (this._due && this.pool.length) {
      const gone = this.pool; this.history.push({ type: 'clear', letter, before: this._memo(), strokes: [], pool: gone }); this.pool = []; this._due = null; this.quietSince = t; this.rung = 0;
      return { type: 'clear', letter, strokes: gone };
    }
    this.history.push({ type: 'clear', letter, before: this._memo(), strokes: this.strokes.filter(s => s.letter === letter) });
    const gone = this.strokes.filter(s => s.letter === letter);
    this.strokes = this.strokes.filter(s => s.letter !== letter);
    l.matched = new Set(); l.granted = new Set(); l.turned = new Set(); l.done = !l.parts; l.frame = null; l.own = false; l.triedInk = undefined; if (this.hand?.letter === letter) this.hand = null;
    this.touched = letter; this.active = letter; this._clue = null;
    this.quietSince = t; this.rung = 0;
    this._again();
    return { type: 'clear', letter, strokes: gone };
  }

  // ---------------------------------------------------------------- keeping her work

  /** Everything needed to put a half-written word back exactly, JSON-safe. */
  state() {
    const point = p => [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100, Math.round((p.p ?? 0.5) * 100) / 100, Math.round(p.t || 0)];
    return { v: 1, word: this.word, active: this.active, touched: this.touched, ...(this.card ? { card: this.letters.map(l => (l.shown ? 1 : 0)) } : {}),
      strokes: this.strokes.map(s => ({ id: s.id, g: s.group, l: s.letter, p: s.pts.map(point), ...(s.c ? { c: s.c } : {}), ...(s.free ? { f: 1 } : {}) })),
      ...(this.pool.length ? { pool: this.pool.map(s => ({ id: s.id, l: s.letter, a: s.as, p: s.pts.map(point), ...(s.c ? { c: s.c } : {}) })) } : {}),
      letters: this.letters.map(l => ({ c: l.char, opened: l.opened, stage: l.stage, matched: [...l.matched].sort(), granted: [...l.granted], missed: [...l.missed], mended: [...l.mended], turned: [...l.turned],
        tries: l.tries, misses: l.misses, help: l.help, done: l.done, frame: l.frame, ...(l.own ? { own: 1 } : {}) })) };
  }

  /** false when the saved word is not this one or is damaged; nothing changes then. */
  restore(raw) {
    if (!raw || raw.v !== 1 || raw.word !== this.word || !Array.isArray(raw.strokes) || raw.letters?.length !== this.letters.length) return false;
    const strokes = [];
    for (const s of raw.strokes) {
      if (!Number.isInteger(s?.l) || !this.letters[s.l] || !Array.isArray(s.p) || !s.p.length) return false;
      const pts = s.p.map(p => ({ x: p[0], y: p[1], p: p[2] ?? 0.5, t: p[3] ?? 0 }));
      if (pts.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return false;
      strokes.push({ id: Number(s.id) || strokes.length + 1, group: Number(s.g) || strokes.length + 1, letter: s.l, pts, ...(/^#[0-9a-f]{6}$/i.test(s.c || '') ? { c: s.c } : {}), ...(s.f ? { free: true } : {}) });
    }
    raw.letters.forEach((m, i) => {
      const l = this.letters[i], fit = v => Array.isArray(v) ? v.filter(x => Number.isInteger(x) && x >= 0 && x < l.parts) : [];
      Object.assign(l, { matched: new Set(fit(m.matched)), granted: new Set(fit(m.granted)), missed: new Set(fit(m.missed)), mended: new Set(fit(m.mended)), turned: new Set(fit(m.turned)),
        tries: Math.max(0, m.tries | 0), misses: Math.max(0, m.misses | 0), help: Math.max(0, m.help | 0), done: !!m.done,
        own: !!m.own, opened: Math.max(0, Math.min(STAGE_PAPER, m.opened | 0)), stage: Math.max(0, Math.min(STAGE_PAPER, m.stage | 0)),
        frame: m.frame && ['x', 'y', 'w', 'h'].every(k => Number.isFinite(m.frame[k])) ? { x: m.frame.x, y: m.frame.y, w: m.frame.w, h: m.frame.h } : null });
    });
    this.strokes = strokes;
    const fine = s => Number.isInteger(s?.l) && this.letters[s.l] && Array.isArray(s.p) && s.p.length > 1 && s.p.every(p => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1]));
    this.pool = (Array.isArray(raw.pool) ? raw.pool : []).filter(fine).slice(-this.T.waitMost).map((s, i) => ({ id: Number(s.id) || 9000 + i, letter: s.l, as: this.letters[s.a] ? s.a : s.l, pts: s.p.map(p => ({ x: p[0], y: p[1], p: p[2] ?? 0.5, t: p[3] ?? 0 })), ...(/^#[0-9a-f]{6}$/i.test(s.c || '') ? { c: s.c } : {}), pale: true }));
    this._nextId = Math.max(0, ...strokes.map(s => s.id), ...this.pool.map(s => s.id)) + 1;
    // One line written across two letters was one stroke of hers: Undo takes it as one.
    this.history = [];
    for (const s of strokes) {
      const last = this.history.at(-1);
      if (last && last.group === s.group) last.ids.push(s.id);
      else this.history.push({ type: 'ink', group: s.group, ids: [s.id], before: null });
    }
    if (Array.isArray(raw.card)) { this.card = true; this.T = { ...this._T, ...CARD_WAITS }; this.letters.forEach((l, i) => { l.shown = !!raw.card[i]; }); }
    this.touched = Number.isInteger(raw.touched) ? raw.touched : null;
    this.active = Number.isInteger(raw.active) ? Math.max(0, Math.min(this.letters.length - 1, raw.active)) : 0;
    // A page kept from when a few marks could carry the guide off: it goes back to its place. Her lines stay.
    if (this.drawing) for (const l of this.letters) if (l.frame && !l.done && l.glyph && !hasBody(l.matched, l.glyph)) { l.frame = null; l.own = false; this._rebuild(l); }
    this._pickActive();
    return true;
  }
}

export default Coach;
