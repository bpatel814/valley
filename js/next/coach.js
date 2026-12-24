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
//   * A miss names one part and one reason, and points at the letter it was meant for.
//   * Help climbs one rung at a time and only when she misses or stalls, then backs off.
//
// Spaces: strokes arrive in host pixels with the letters' boxes ("frames"); inside, each
// stroke lives in its own letter's 0..100 glyph space, so rotation, zoom and resume all
// keep her ink on her letters.
//
// Events on js/world/bus.js (see coord/words.md): coach:guide, coach:track, coach:step,
// coach:miss, coach:help, coach:fix, coach:done, coach:clear.

import { GLYPHS } from '../data/letters.js';
import { targetStrokes, toGlyphSpace, recognitionGlyphs } from '../engine/scorer.js';
import { traceParts, tracePlacement, leanPlacements, fitPicture } from '../engine/tracer.js';
import { resample, resampleCount, pathLength, bounds, pointToPolylineDistance, smoothPolyline } from '../engine/geom.js';
import { stageLevel, STAGE_ROAD, STAGE_DOTS, STAGE_POINTS, STAGE_PAPER } from '../state/writing-stages.js';
import bus from '../world/bus.js';

const STEP = 1.5;
/** Every number that decides how kind the coach is, in one place. Glyph units and ms. */
export const COACH = Object.freeze({
  tap: 7,                  // shorter than this is a tap, not a line
  tapMs: 420,
  tick: 14,                // a stray tick this short is brushed off without counting
  near: 9,                 // ink this close to a part, going its way, is that part
  alongCos: 0.72, sideCos: 0.86,
  reach: 8,                // samples either side when reading which way a line goes
  runOn: 24,               // a line may run this far past the end of a part
  explained: 0.62,         // at least this much of a stroke belongs to the letter
  far: 14, farShare: 0.28,
  gapInside: 13, leaves: 12, // a stretch this long that goes this far off, mid stroke, is a detour
  scribbleInk: 1.75,       // times the whole letter's length, in one stroke that is not mostly letter
  scribbleShare: 0.76, busyInk: 2.6, busyMean: 6.3,
  loopTurn: 5.2,           // radians of extra turning that make a loop
  trackOff: 11, trackBack: 8,
  clueMs: 3400,            // mid letter, lifted and quiet: the missing piece lights
  traceMs: 7600,           // ...a light runs along it
  showMs: 13000,           // ...the hand shows it
  growMs: 24000,           // ...and the letter comes closer
  startClueMs: 5200, startShowMs: 11000,
  againMs: 21000, againMax: 3,
  leftMs: 1500,            // she went on and left a part behind: say so this soon after a lift
  blankTryMs: 1700,        // blank paper: a pause this long after a whole letter's ink is a try
});

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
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

/** How much of one stroke is the letter: which stretches run along a part, which run on
 * past an end, and which are something else. */
export function readStroke(stroke, glyph, { near = COACH.near, paths = formPaths(glyph) } = {}) {
  const pts = stroke.length > 1 ? resample(stroke, STEP) : stroke;
  const n = pts.length;
  const good = new Uint8Array(n), away = new Float32Array(n);
  let far = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - COACH.reach)], b = pts[Math.min(n - 1, i + COACH.reach)];
    let closest = Infinity;
    for (const path of paths) {
      const { at, d } = nearestOn(p, path);
      if (d < closest) closest = d;
      if (d > near) continue;
      const corner = Math.min(dist(p, path[0]), dist(p, path.at(-1))) <= 10;
      // Either side of the point counts: at the tip of a retraced line the hand turns back.
      if (goesAlong(b.x - a.x, b.y - a.y, path, at, COACH.alongCos) || goesAlong(p.x - a.x, p.y - a.y, path, at, COACH.sideCos) ||
        goesAlong(b.x - p.x, b.y - p.y, path, at, COACH.sideCos) || (corner && d <= 5)) { good[i] = 1; break; }
    }
    away[i] = closest;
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
    if (run.end ? !(run.from === 0 && run.to === n - 1) && runsOn(pts, run) : outAndBack(pts, run)) continue;
    loose += run.length;
    // Leaving the letter and coming back is a detour; meandering beside it is a shaky hand.
    if (!run.end && run.length > (mostly ? COACH.runOn * 2 : COACH.gapInside) && away.subarray(run.from, run.to + 1).some(d => d > COACH.leaves)) { inside += run.length; detours++; }
  }
  const length = Math.max(STEP, n * STEP);
  return { share: 1 - Math.min(1, loose / length), far: n ? far / n : 1, detours, inside, loose, length, runs, pts, good,
    mean: away.reduce((sum, d) => sum + Math.min(d, 20), 0) / Math.max(1, n) };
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

export class Coach {
  /**
   * word: capital letters. stages: the guide each letter opens at (0 road, 1 thin line,
   * 2 dots, 3 points, 4 blank). emit: where decisions are announced (tests pass their own).
   */
  constructor(word, { stages = [], emit = bus.emit, tuning = {} } = {}) {
    this.word = String(word || '').toUpperCase();
    this.T = { ...COACH, ...tuning };
    this._emit = typeof emit === 'function' ? emit : () => {};
    this.letters = [...this.word].map((char, index) => this._letter(char, index, stages[index]));
    this.strokes = [];       // kept ink, oldest first: { id, group, letter, pts }
    this.history = [];       // what Undo goes back through
    this._nextId = 1;
    this.active = 0;
    this.touched = null;     // the letter she wrote on last
    this.penDown = false;
    this.quietSince = 0;
    this.rung = 0;           // how far quiet help has climbed since her last touch
    this.shows = 0;
    this.zoom = null;        // the letter that has come closer, or null
    this._live = null;
    this._clue = null;       // { letter, part, gap, why, reason, level }
  }

  _letter(char, index, stage) {
    const glyph = letterGlyph(char);
    const opened = Number.isInteger(stage) ? Math.max(STAGE_ROAD, Math.min(STAGE_PAPER, stage)) : STAGE_ROAD;
    return { char, index, glyph, parts: glyph ? targetStrokes(glyph).length : 0, opened, stage: opened,
      matched: new Set(), granted: new Set(), missed: new Set(), tries: 0, misses: 0, help: 0,
      done: !glyph, frame: null, said: false };
  }

  get done() { return this.letters.every(l => l.done); }
  inkOf(letter) { return this.strokes.filter(s => s.letter === letter).map(s => s.pts); }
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
    const parts = [], done = [];
    for (const l of this.letters) {
      if (!l.glyph) continue;
      targetStrokes(l.glyph).forEach((path, i) => {
        const id = this.partId(l.index, i);
        parts.push({ id, letter: l.index, part: i, stage: l.stage, level: stageLevel(l.stage), pts: this.fromFrame(l.index, path) });
        if (l.done || l.matched.has(i)) done.push(id);
      });
    }
    const next = this.next();
    return { word: this.word, parts, done, current: next ? this.partId(next.letter, next.part) : null, active: this.active,
      stages: this.letters.map(l => l.stage), zoom: this.zoom };
  }
  announce() { this._emit('coach:guide', this.guide()); }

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
    if (this._clue?.level) this._clue.level = 0;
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
    if (!l?.glyph || stageLevel(l.stage) >= 3) return null;       // nothing on blank paper to be "on"
    const box = frames[live.letter];
    const g = p => ({ x: (p.x - box.x) * 100 / box.w, y: (p.y - box.y) * 100 / box.h });
    const recent = this.inFrame(live.letter, [ptsPx.slice(-14).map(g)])[0], p = recent.at(-1);
    const targets = targetStrokes(l.glyph);
    let closest = Infinity;
    for (const path of formPaths(l.glyph)) closest = Math.min(closest, pointToPolylineDistance(p, path));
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
    if (part !== live.part) { live.part = part; live.u = 0; }
    if (part != null && live.on) {
      const path = targets[part], { at, d } = nearestOn(p, path);
      if (d <= this.T.near) live.u = Math.max(live.u, at / (path.length - 1));
    }
    const out = { letter: live.letter, index: part ?? undefined, u: live.u, on: live.on, at: this.fromFrame(live.letter, [p])[0], changed: was !== live.on };
    this._say('track', out);
    return out;
  }

  /**
   * She lifted. Returns the one decision this stroke earned:
   *   { type: 'step' | 'keep' | 'miss' | 'slip' | 'tap', letter, ... , loose: [ink that did not count] }
   */
  lift(ptsPx, frames, t = 0) {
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
    if (length < this.T.tap) return ms <= this.T.tapMs ? { type: 'tap', letter: main } : { type: 'slip', letter: main, loose: [] };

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
      if (view.ok) return this._keep([{ letter: i, pts: raw(ptsPx, i), view }], t);
      first ||= { letter: i, view };
    }
    return this._miss(first?.letter ?? main, whole, raw(ptsPx, first?.letter ?? main), first?.view, t, { across: across > 2, frames, ptsPx });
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

  /** One stroke against one letter: may it stay, and what does it add? */
  _judge(letter, stroke) {
    const l = this.letters[letter];
    if (!l?.glyph) return { ok: false, gained: [] };
    if (stageLevel(l.stage) >= 3) return this._judgeBlank(letter, stroke);
    // After a few misses on a letter she plainly means it: read her a little more kindly.
    const kind = Math.min(1, l.tries / 3);
    const near = this.T.near + 3 * kind;
    let read = readStroke(stroke, l.glyph, { near });
    for (const leaned of leanPlacements([stroke], l.glyph)) {
      const again = readStroke(leaned[0], l.glyph, { near });
      if (again.share > read.share) read = again;
    }
    const had = l.matched, after = guidedParts([...this._read(letter), stroke], l.glyph, had);
    const gained = [...after].filter(i => !had.has(i));
    const ink = read.length / letterLength(l.glyph);
    // Going over the letter again and again is still writing it; crossing it that much is not.
    const heavy = (ink > this.T.busyInk && read.mean > this.T.busyMean) || (ink > this.T.scribbleInk && read.share < this.T.scribbleShare);
    let ok = !heavy && read.share >= this.T.explained - 0.1 * kind && read.far <= this.T.farShare + 0.12 * kind &&
      read.detours <= Math.max(0, gained.length - 1);
    // A line that only touches the letter in passing earns nothing, however it lands.
    const cover = this.missing(letter).map(i => ({ i, ...partCover(targetStrokes(l.glyph)[i], [...this._read(letter), stroke]) }));
    return { ok, gained: ok ? gained : [], would: gained, read, heavy, ink, cover, after };
  }

  _judgeBlank(letter, stroke) {
    const l = this.letters[letter];
    const strokes = [...this._read(letter), stroke];
    const length = strokeLength(stroke), size = Math.max(6, bounds(stroke).w, bounds(stroke).h);
    const twist = turning(stroke);
    const heavy = (length / size > 5.5 && twist > 12) || length > letterLength(l.glyph) * 3.2;
    if (heavy) return { ok: false, gained: [], would: [], heavy, ink: length / letterLength(l.glyph) };
    const seen = traceParts(strokes, l.glyph, { copyModel: true });
    const gained = [...seen.matched].filter(i => !l.matched.has(i));
    return { ok: true, gained, would: gained, seen, blank: true, ink: length / letterLength(l.glyph) };
  }

  _keep(list, t) {
    const group = this._nextId;
    const entry = { type: 'ink', ids: [], before: this._memo() };
    const steps = [];
    for (const { letter, pts, view } of list) {
      const id = this._nextId++;
      this.strokes.push({ id, group, letter, pts });
      entry.ids.push(id);
      const l = this.letters[letter];
      if (view.blank && view.seen?.frame && view.seen.count < l.parts) l.seen = view.seen;
      if (l.done || !view.gained.length) continue;
      if (view.blank && view.seen.count < l.parts) {
        // Blank paper: what an unfinished letter shows may still be re-read.
        l.matched = new Set(view.seen.matched);
        steps.push({ letter, parts: view.gained, fixed: false, done: false });
        continue;
      }
      for (const i of view.gained) l.matched.add(i);
      const fixed = l.tries > 0 || view.gained.some(i => l.missed.has(i));
      for (const i of view.gained) l.missed.delete(i);
      l.tries = 0;
      l.done = l.matched.size >= l.parts;
      steps.push({ letter, parts: view.gained, fixed, done: l.done });
    }
    this.history.push(entry);
    this.touched = list.at(-1).letter;
    if (steps.length) { this._clue = null; this.shows = 0; }
    if (this.zoom != null && this.letters[this.zoom].done) this.zoom = null;
    this._pickActive();
    for (const step of steps) {
      for (const index of step.parts) this._say('step', { letter: step.letter, index });
      if (step.fixed) this._say('fix', { letter: step.letter, index: step.parts[0] });
      if (step.done) this._say('done', { scope: 'letter', letter: step.letter, ...this.result(step.letter) });
    }
    if (steps.length && this.done) this._say('done', { scope: 'word', letter: this.touched, independent: this.letters.every(l => this.result(l.index).independent) });
    this.announce();
    return { type: steps.length ? 'step' : 'keep', letter: this.touched, steps, fixed: steps.some(s => s.fixed),
      letterDone: steps.filter(s => s.done).map(s => s.letter), wordDone: steps.length > 0 && this.done, loose: [] };
  }

  /** Alone, mended by herself after a clue, or helped. Alone and mended are both hers. */
  result(letter) {
    const l = this.letters[letter];
    const how = l.help >= 2 || l.granted.size || l.misses > 2 ? 'helped' : l.misses || l.help ? 'mended' : 'alone';
    return { how, independent: how !== 'helped', misses: l.misses, help: l.help, opened: l.opened, stage: l.stage };
  }

  // ---------------------------------------------------------------- a miss

  _miss(letter, stroke, raw, view, t, { across = false, frames, ptsPx } = {}) {
    let l = this.letters[letter];
    const length = strokeLength(stroke);
    // A stray tick (a knuckle, the crayon bouncing) is brushed off and never counts.
    if (length < this.T.tick) return { type: 'slip', letter, loose: [raw] };

    let found = null;
    const heavy = view?.heavy || across;
    const twist = turning(stroke);
    if (l.done || !this.missing(letter).length) {
      // The letter was already whole. Was this meant for one beside it?
      if (!heavy) found = this._meantForNeighbour(letter, ptsPx, frames);
      if (found) l = this.letters[found.letter];
      else {
        this._say('miss', { letter, reason: 'extra', why: heavy ? 'scribble' : 'extra-line', tries: 0, stray: this.fromFrame(letter, stroke), counted: false });
        this.touched = letter; this._pickActive(); this.announce();
        return { type: 'miss', letter, reason: 'extra', why: heavy ? 'scribble' : 'extra-line', counted: false, tries: 0, loose: [raw] };
      }
    }
    if (!found && this._isScribble(view, stroke, twist, l)) found = { letter, reason: 'extra', why: 'scribble', part: this._wanted(letter) };
    if (!found) found = this._isReversed(letter, stroke) || this._isLoop(letter, stroke, view, twist) || this._isFar(letter, stroke)
      || this._meantForNeighbour(letter, ptsPx, frames, true) || { letter, reason: 'off', why: 'off-the-letter', part: this._closestPart(letter, stroke) };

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
    this.active = found.letter;
    const gap = this.gapOf(found.letter, found.part);
    this._clue = { letter: found.letter, part: found.part, gap, reason: found.reason, why: found.why, level: 0 };
    const detail = { letter: found.letter, index: found.part, reason: found.reason, why: found.why, tries: target.tries, counted: true,
      gap, stray: this.fromFrame(letter, stroke) };
    this._say('miss', detail);
    const help = this._helpAfterMiss(target, found);
    this.announce();
    return { type: 'miss', ...detail, part: found.part, help, loose: [raw] };
  }

  _wanted(letter) { return this.missing(letter)[0] ?? 0; }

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

  _closestPart(letter, stroke) {
    const targets = targetStrokes(this.letters[letter].glyph), missing = this.missing(letter);
    if (!missing.length) return 0;
    const probe = resampleCount(stroke, 14);
    let best = missing[0], score = Infinity;
    for (const i of missing) {
      const mean = probe.reduce((sum, p) => sum + pointToPolylineDistance(p, targets[i]), 0) / probe.length;
      if (mean < score - 1e-9) { score = mean; best = i; }
    }
    return best;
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
    if (l.tries < 2) { this._raise(l, 1); return null; }
    if (l.tries === 2 && l.stage > STAGE_ROAD) this._easier(l);
    if (l.tries >= 3) { l.stage = STAGE_ROAD; this.zoom = l.index; }
    const level = l.tries >= 4 ? 4 : 3;
    this._raise(l, l.tries >= 3 ? 3 : 2);
    return { letter: l.index, part, level, zoom: this.zoom === l.index };
  }

  _easier(l) {
    // Blank paper comes back as dots on her own letter, at her size, not as a new page.
    if (l.stage === STAGE_PAPER) { if (l.seen?.frame) l.frame = { ...l.seen.frame }; l.stage = STAGE_DOTS; this._reread(l); }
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
    this.active = letter;
    const gap = this.gapOf(letter, part);
    this._clue = { ...(this._clue?.part === part && this._clue.letter === letter ? this._clue : { reason: 'missing', why: this._whyMissing(l, part) }), letter, part, gap, level };
    const detail = { letter, index: part, level, gap };
    this._say('help', detail);
    this.announce();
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
    const fresh = !this.strokes.length;
    const at = fresh ? [this.T.startClueMs, Infinity, this.T.startShowMs, Infinity] : [this.T.clueMs, this.T.traceMs, this.T.showMs, this.T.growMs];
    while (this.rung < 4 && quiet >= at[this.rung] && !(at[this.rung + 1] <= quiet)) {
      const rung = ++this.rung;
      if (rung === 4) { if (l.stage > STAGE_ROAD) this._easier(l); this.zoom = l.index; this._raise(l, 3); this.shows++; return this._quietHelp(l, 3, true); }
      return this._quietHelp(l, rung, false);
    }
    if (at[this.rung] === Infinity && quiet >= at[this.rung + 1]) { this.rung += 1; return null; }
    if (this.rung < 4 && at[this.rung] <= quiet) { this.rung += 1; return null; }
    // Still quiet: show it again now and then, a few times, and then simply wait for her.
    if (this.rung >= (fresh ? 3 : 4) && this.shows < this.T.againMax && quiet > (this._shownAt || 0) + this.T.againMs) {
      this.shows++; this._shownAt = quiet;
      return this._quietHelp(l, 3, false);
    }
    return null;
  }

  _quietHelp(l, level, zoom) {
    this._shownAt = null;
    const lacks = this._clue?.letter === l.index && !l.matched.has(this._clue.part) ? { part: this._clue.part, reason: this._clue.reason, why: this._clue.why } : this._lacks(l.index);
    if (lacks.part == null) return null;
    this._clue = { letter: l.index, ...lacks, gap: this.gapOf(l.index, lacks.part), level };
    this._raise(l, Math.min(3, level));
    const detail = { letter: l.index, index: lacks.part, level, gap: this._clue.gap, why: lacks.why, quiet: true, zoom: !!zoom };
    this._say('help', detail);
    this.announce();
    return { type: 'help', ...detail, part: lacks.part };
  }

  /** A part was left behind: a clue, once, that does not count against her. */
  _notice(letter) {
    const l = this.letters[letter], lacks = this._lacks(letter);
    if (lacks.part == null) return null;
    this.active = letter;
    l.missed.add(lacks.part);
    this._raise(l, 1);
    this._clue = { letter, ...lacks, gap: this.gapOf(letter, lacks.part), level: 1 };
    const detail = { letter, index: lacks.part, reason: lacks.reason, why: lacks.why, tries: l.tries, gap: this._clue.gap, counted: false, left: true };
    this._say('miss', detail);
    this.announce();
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
    const flipped = traceParts(mirror(strokes, x), l.glyph, { copyModel: true });
    const backwards = flipped.count === l.parts || (l.seen ? flipped.count > l.seen.count + 1 : flipped.count > 1);
    const seen = traceParts(strokes, l.glyph, { copyModel: true });
    if (seen.frame) l.seen = seen;
    l.matched = new Set(seen.matched);
    const missing = this.missing(l.index);
    const part = backwards ? (missing.find(i => partName(l.glyph, i) !== 'stem') ?? missing[0]) : missing[0];
    if (part == null) return null;
    l.tries++; l.misses++; l.missed.add(part);
    this.active = l.index;
    let loose = [];
    // First whole try: a clue on her own letter. Then the dots come back around it, and
    // only what never was part of the letter lets go.
    if (backwards || l.tries >= 2 || !l.seen?.frame) {
      const ink = this.strokes.filter(s => s.letter === l.index);
      if (backwards) { l.frame = this._frameFromStem(l, strokes, flipped, x); l.stage = STAGE_DOTS; }
      else this._easier(l);
      const keep = ink.filter(s => { const r = readStroke(this.inFrame(l.index, [s.pts])[0], l.glyph); return r.share >= 0.62 && r.far < 0.3; });
      loose = ink.filter(s => !keep.includes(s)).map(s => s.pts);
      if (loose.length) this._drop(ink.filter(s => !keep.includes(s)).map(s => s.id));
      this._reread(l);
    }
    const target = this.missing(l.index).includes(part) ? part : this.missing(l.index)[0];
    if (target == null) return null;
    this._clue = { letter: l.index, part: target, gap: this.gapOf(l.index, target), reason: backwards ? 'backwards' : 'missing', why: backwards ? 'reversed' : this._whyMissing(l, target), level: 1 };
    const detail = { letter: l.index, index: target, reason: this._clue.reason, why: this._clue.why, tries: l.tries, gap: this._clue.gap, counted: true };
    this._say('miss', detail);
    const help = this._helpAfterMiss(l, { part: target });
    this.announce();
    return { type: 'miss', ...detail, part: target, help, loose };
  }

  /** Her backwards letter keeps its stem and its size; the rest goes on the right side. */
  _frameFromStem(l, strokes, flipped, x) {
    const f = flipped.frame, b = bounds(strokes.flat()), ink = glyphInk(l.glyph);
    const h = f ? f.h : b.h * 100 / ink.h, w = f ? f.w : b.w * 100 / Math.max(20, ink.w);
    const y = f ? f.y : b.y - ink.y * h / 100;
    const stemAt = targetStrokes(l.glyph).find((_p, i) => partName(l.glyph, i) === 'stem');
    if (!stemAt) return { x: b.x - ink.x * w / 100, y, w, h };
    // In a mirrored letter the stem is at the far side of her ink.
    const stemX = b.x + b.w;
    return { x: stemX - stemAt[0].x * w / 100, y, w, h };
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
    if (stageLevel(l.stage) >= 3) matched = all.length ? new Set(traceParts(all, l.glyph, { copyModel: true }).matched) : matched;
    else for (let n = 1; n <= all.length; n++) matched = guidedParts(all.slice(0, n), l.glyph, matched);
    l.matched = matched; l.granted = new Set(); l.done = matched.size >= l.parts;
  }
  get canUndo() { return this.history.length > 0; }
  get canClear() { return this.clearTarget() != null; }

  undo(t = 0) {
    const last = this.history.pop();
    if (!last) return null;
    this.quietSince = t; this.rung = 0; this._clue = null;
    if (last.type === 'clear') {
      this.strokes = [...this.strokes, ...last.strokes].sort((a, b) => a.id - b.id);
      this._recall(last.before, new Set([last.letter]));
      this.touched = last.letter;
    } else {
      const gone = this.strokes.filter(s => last.ids.includes(s.id));
      this.strokes = this.strokes.filter(s => !last.ids.includes(s.id));
      this._recall(last.before, new Set(gone.map(s => s.letter)));
      this.touched = gone.at(-1)?.letter ?? this.touched;
    }
    for (const l of this.letters) l.triedInk = undefined;
    this._pickActive();
    this.announce();
    return { type: 'undo', back: last.type === 'clear', letter: this.touched };
  }

  /** The letter the rubber takes: the one she is on, or the last one that has ink. */
  clearTarget() {
    const has = i => i != null && this.strokes.some(s => s.letter === i);
    return has(this.touched) ? this.touched : has(this.active) ? this.active : this.strokes.at(-1)?.letter ?? null;
  }
  /** Rub out one letter. Undo brings every line of it back. */
  clear(t = 0) {
    const letter = this.clearTarget();
    if (letter == null) return null;
    const l = this.letters[letter];
    this.history.push({ type: 'clear', letter, before: this._memo(), strokes: this.strokes.filter(s => s.letter === letter) });
    const gone = this.strokes.filter(s => s.letter === letter);
    this.strokes = this.strokes.filter(s => s.letter !== letter);
    l.matched = new Set(); l.granted = new Set(); l.done = false; l.frame = null; l.seen = null; l.triedInk = undefined;
    this.touched = letter; this.active = letter; this._clue = null;
    this.quietSince = t; this.rung = 0;
    this._emit('coach:clear', { word: this.word, letter });
    this.announce();
    return { type: 'clear', letter, strokes: gone };
  }

  // ---------------------------------------------------------------- keeping her work

  /** Everything needed to put a half-written word back exactly, JSON-safe. */
  state() {
    const point = p => [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100, Math.round((p.p ?? 0.5) * 100) / 100, Math.round(p.t || 0)];
    return { v: 1, word: this.word, active: this.active, touched: this.touched,
      strokes: this.strokes.map(s => ({ id: s.id, g: s.group, l: s.letter, p: s.pts.map(point) })),
      letters: this.letters.map(l => ({ c: l.char, opened: l.opened, stage: l.stage, matched: [...l.matched].sort(), granted: [...l.granted], missed: [...l.missed],
        tries: l.tries, misses: l.misses, help: l.help, done: l.done, frame: l.frame })) };
  }

  /** false when the saved word is not this one or is damaged; nothing changes then. */
  restore(raw) {
    if (!raw || raw.v !== 1 || raw.word !== this.word || !Array.isArray(raw.strokes) || raw.letters?.length !== this.letters.length) return false;
    const strokes = [];
    for (const s of raw.strokes) {
      if (!Number.isInteger(s?.l) || !this.letters[s.l] || !Array.isArray(s.p) || !s.p.length) return false;
      const pts = s.p.map(p => ({ x: p[0], y: p[1], p: p[2] ?? 0.5, t: p[3] ?? 0 }));
      if (pts.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return false;
      strokes.push({ id: Number(s.id) || strokes.length + 1, group: Number(s.g) || strokes.length + 1, letter: s.l, pts });
    }
    raw.letters.forEach((m, i) => {
      const l = this.letters[i], fit = v => Array.isArray(v) ? v.filter(x => Number.isInteger(x) && x >= 0 && x < l.parts) : [];
      Object.assign(l, { matched: new Set(fit(m.matched)), granted: new Set(fit(m.granted)), missed: new Set(fit(m.missed)),
        tries: Math.max(0, m.tries | 0), misses: Math.max(0, m.misses | 0), help: Math.max(0, m.help | 0), done: !!m.done,
        opened: Math.max(0, Math.min(STAGE_PAPER, m.opened | 0)), stage: Math.max(0, Math.min(STAGE_PAPER, m.stage | 0)),
        frame: m.frame && ['x', 'y', 'w', 'h'].every(k => Number.isFinite(m.frame[k])) ? { x: m.frame.x, y: m.frame.y, w: m.frame.w, h: m.frame.h } : null });
    });
    this.strokes = strokes;
    this._nextId = Math.max(0, ...strokes.map(s => s.id)) + 1;
    // One line written across two letters was one stroke of hers: Undo takes it as one.
    this.history = [];
    for (const s of strokes) {
      const last = this.history.at(-1);
      if (last && last.group === s.group) last.ids.push(s.id);
      else this.history.push({ type: 'ink', group: s.group, ids: [s.id], before: null });
    }
    this.touched = Number.isInteger(raw.touched) ? raw.touched : null;
    this.active = Number.isInteger(raw.active) ? Math.max(0, Math.min(this.letters.length - 1, raw.active)) : 0;
    this._pickActive();
    return true;
  }
}

export default Coach;
