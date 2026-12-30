// own-hand.js - would a stranger read this as that letter?
//
// The guide is one good way to write a letter, not the only place it counts. Here her ink is
// read by itself: any size, anywhere, leaning, wobbly, run together, small letters, or the
// wrong way round. It is moved and stretched a little onto every letter in the alphabet,
// and it is an R when R is what it looks like, not when R is what was asked for. A scribble
// looks like nothing and is read as nothing.
import { GLYPHS } from '../data/letters.js';
import { targetStrokes, recognitionGlyphs } from '../engine/scorer.js';
import { samplePath, resampleCount, resample, pathLength, bounds, smoothPolyline } from '../engine/geom.js';

const POINTS = 46, LINE = 110, LEANS = [-.36, -.18, 0, .18, .36];
/** How the odd small letter looks. The ones that are only a smaller capital are not here. */
const SMALL = {
  A: ['M 68 44 C 58 30 30 34 30 60 C 30 86 60 86 68 70', 'M 68 38 L 68 86'], B: ['M 32 12 L 32 86', 'M 32 58 C 42 38 70 42 70 64 C 70 88 42 88 32 72'], D: ['M 68 12 L 68 86', 'M 68 58 C 58 38 30 42 30 64 C 30 88 58 88 68 72'],
  E: ['M 30 60 L 70 60 C 70 30 30 30 30 60 C 30 90 60 88 68 76'], F: ['M 66 20 C 52 10 46 22 46 36 L 46 86', 'M 30 44 L 62 44'], G: ['M 68 44 C 58 28 30 32 30 56 C 30 80 58 80 68 64', 'M 68 36 L 68 92 C 68 112 38 112 32 98'], H: ['M 32 12 L 32 86', 'M 32 56 C 42 38 66 40 66 58 L 66 86'],
  M: ['M 20 40 L 20 86', 'M 20 54 C 26 36 48 36 48 56 L 48 86', 'M 48 56 C 54 36 78 36 78 56 L 78 86'], N: ['M 32 40 L 32 86', 'M 32 56 C 42 36 68 38 68 58 L 68 86'], P: ['M 32 38 L 32 110', 'M 32 54 C 42 34 70 40 70 60 C 70 84 42 84 32 70'],
  Q: ['M 68 44 C 58 28 30 32 30 56 C 30 80 58 80 68 64', 'M 68 36 L 68 110'], R: ['M 38 40 L 38 86', 'M 38 58 C 44 44 56 38 66 44'], T: ['M 48 16 L 48 72 C 48 86 58 86 64 80', 'M 32 38 L 64 38'], U: ['M 32 40 L 32 66 C 32 90 62 88 68 68', 'M 68 40 L 68 86'], Y: ['M 30 40 L 50 74', 'M 72 40 L 38 110'],
};
/** Turned round, these are another letter or the same one, so there is nothing to forgive. */
const SAME_TURNED = 'AHIMOTUVWXY08';

const cloudOf = (strokes, n = POINTS) => {
  const long = strokes.map(p => ({ p, l: pathLength(p) })), total = long.reduce((s, q) => s + q.l, 0) || 1, out = [];
  for (const [part, { p, l }] of long.entries()) {
    const k = Math.max(2, Math.round(n * l / total)), pts = p.length > 1 ? resampleCount(p, k) : [p[0], p[0]];
    for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1; out.push({ x: pts[i].x, y: pts[i].y, ux: (b.x - a.x) / d, uy: (b.y - a.y) / d, part }); }
  }
  return out;
};
const flip = strokes => { const b = bounds(strokes.flat()), c = 2 * b.x + b.w; return strokes.map(p => p.map(q => ({ ...q, x: c - q.x }))); };

let models = null;
/** Every way of writing every capital: { char, cloud, box, turned }. */
function allModels() {
  if (models) return models;
  models = [];
  const add = (char, strokes, kind) => { const box = bounds(strokes.flat()); models.push({ char, kind, box, cloud: cloudOf(strokes), line: cloudOf(strokes, LINE), length: strokes.reduce((s, p) => s + pathLength(p), 0) }); };
  for (const [char, glyph] of Object.entries(GLYPHS)) {
    if (!/^[A-Z0-9]$/.test(char)) continue;
    for (const form of recognitionGlyphs(glyph)) { const strokes = targetStrokes(form); add(char, strokes, 'as taught'); if (!SAME_TURNED.includes(char)) add(char, flip(strokes), 'turned'); }
    if (SMALL[char]) add(char, SMALL[char].map(d => samplePath(d, 48)), 'small');
  }
  return models;
}

/** Mean and worst distance from every point of `a` to the lines of `b`, direction included. */
function away(a, b) {
  let sum = 0, bare = 0; const open = [], all = [];
  for (const p of a) {
    let best = Infinity;
    for (const q of b) { const dx = p.x - q.x, dy = p.y - q.y, turn = Math.abs(p.ux * q.uy - p.uy * q.ux), d = Math.sqrt(dx * dx + dy * dy) + turn * 9; if (d < best) best = d; }
    sum += Math.min(best, 30); all[p.part] = (all[p.part] || 0) + 1; if (best > 17) bare++; if (best > 12.5) open[p.part] = (open[p.part] || 0) + 1;
  }
  return { mean: sum / a.length, bare: bare / a.length, lack: Math.max(0, ...all.map((n, i) => (open[i] || 0) / n)) };
}

/** Her ink moved onto one model: one size, a little stretch, one lean, then settled. */
function fit(cloud, line, box, model, limit) {
  const m = model.box, thin = m.w < 14 || m.h < 14, k = thin ? Math.max(m.w, m.h) / Math.max(box.w, box.h, 1) : Math.sqrt(m.w / Math.max(box.w, 1) * (m.h / Math.max(box.h, 1)));
  if (!Number.isFinite(k) || k <= 0) return null;
  const wide = thin ? 1 : Math.max(.76, Math.min(1.32, Math.sqrt(m.w / Math.max(box.w, 1) / (m.h / Math.max(box.h, 1)))));
  let sx = k * wide, sy = k / wide, tx = m.x + m.w / 2 - (box.x + box.w / 2) * sx, ty = m.y + m.h / 2 - (box.y + box.h / 2) * sy, best = null;
  for (let round = 0; round < 3; round++) {
    const put = p => ({ x: p.x * sx + tx, y: p.y * sy + ty, ux: p.ux, uy: p.uy, part: p.part }), at = line.map(put);
    const ink = away(cloud.map(put), model.line), had = away(model.cloud, at), score = (ink.mean + had.mean) / 2 + 26 * Math.max(0, had.bare - .04) + 18 * Math.max(0, ink.bare - .08) + 14 * Math.max(0, had.lack - .5);
    if (!best || score < best.score) best = { score, ink: ink.mean, had: had.mean, lack: had.lack, stray: ink.lack, sx, sy, tx, ty }; else break;
    if (score > limit + (round ? 2 : 5)) break;      // nowhere near: do not polish it
    // Settle: the step and size that bring each model point's nearest ink closer.
    let n = 0, dx = 0, dy = 0, mx = 0, my = 0, sxx = 0, syy = 0, cxx = 0, cyy = 0; const pairs = [];
    for (const q of model.cloud) { let near = null, d = 18; for (const p of at) { const e = Math.hypot(p.x - q.x, p.y - q.y); if (e < d) { d = e; near = p; } } if (near) { pairs.push([near, q]); mx += near.x; my += near.y; dx += q.x; dy += q.y; n++; } }
    if (n < 8) break; mx /= n; my /= n; dx /= n; dy /= n;
    for (const [p, q] of pairs) { sxx += (p.x - mx) ** 2; syy += (p.y - my) ** 2; cxx += (p.x - mx) * (q.x - dx); cyy += (p.y - my) * (q.y - dy); }
    const gx = sxx > 200 ? Math.max(.88, Math.min(1.14, cxx / sxx)) : 1, gy = syy > 200 ? Math.max(.88, Math.min(1.14, cyy / syy)) : 1;
    sx *= gx; sy *= gy; tx = tx * gx + dx - mx * gx; ty = ty * gy + dy - my * gy;
  }
  return best;
}

/** Her strokes ready to be laid on the models: tremor out, one size, three leans. */
function prepare(strokes) {
  const ink = strokes.filter(p => p.length > 1 && pathLength(p) > 0); if (!ink.length) return null;
  const size = bounds(ink.flat()), k = 76 / Math.max(size.w, size.h, 1e-6), even = ink.map(p => smoothPolyline(resample(p.map(q => ({ x: (q.x - size.x) * k, y: (q.y - size.y) * k })), 2), 2));
  return { from: { x: size.x, y: size.y, k }, length: even.reduce((s, p) => s + pathLength(p), 0), leaned: LEANS.map(lean => { const s = even.map(p => p.map(q => ({ x: q.x + lean * q.y, y: q.y }))); return { cloud: cloudOf(s), line: cloudOf(s, LINE), box: bounds(s.flat()), lean }; }) };
}
function readOn(ready, model, leans = ready.leaned, limit = 24) {
  // Far more line than the letter has is not that letter, however well it is covered.
  const much = ready.length / (model.length * 76 / Math.max(model.box.w, model.box.h)); if (much > 3.3) return null;
  let best = null;
  for (const { cloud, line, box, lean } of leans) {
    const f = fit(cloud, line, box, model, Math.min(limit, best?.score ?? Infinity)); if (!f) continue;
    const score = f.score + Math.abs(lean) * 2.2 + Math.max(0, much - 2.2) * 4 + (model.kind === 'as taught' ? 0 : .5);
    if (!best || score < best.score) best = { char: model.char, kind: model.kind, score, lean, much, ink: f.ink, had: f.had, lack: f.lack, stray: f.stray };
  }
  return best;
}
/**
 * What her strokes look like: every letter, best first, as [{ char, kind, score }].
 * Points are in any one unit; `strokes` are lists of { x, y }. Lower scores are closer.
 */
export function readings(strokes) {
  const ready = prepare(strokes), best = new Map(); if (!ready) return [];
  for (const model of allModels()) { const r = readOn(ready, model); if (r && r.score < (best.get(r.char)?.score ?? Infinity)) best.set(r.char, r); }
  return [...best.values()].sort((a, b) => a.score - b.score);
}

/** Measured on child-like letters against scribbles and letters with a part left out: how
 * close the whole is, how much closer another letter may be, how far her ink may lie from the
 * letter's lines, the letter's lines from her ink, how much of one part may be missing,
 * and how much of one of her lines may be nowhere near the letter. */
export const HAND = Object.freeze({ good: 5.8, margin: .9, ink: 5.75, line: 5.35, lack: .16, stray: .2 });
/** Nothing in these pairs tells one from the other in a child's hand: the word decides. */
const TWINS = ['0OQD', '1IL', '5S', '2Z', '8B', 'UV', '6G', '9P', '7T'];
const twins = (a, b) => TWINS.some(set => set.includes(a) && set.includes(b));
/** Would a stranger read this as `char`? { ok, kind, score, best }. Quick when it is not. */
export function readsAs(strokes, char, { kind = 0 } = {}) {
  const good = HAND.good + kind, margin = HAND.margin + kind * .6;
  // Kinder is for the capital she was asked for. A small letter has to look like one.
  const fits = r => { const k = r.kind === 'small' ? Math.min(0, kind) : kind; return r.score <= HAND.good + k && r.ink <= HAND.ink + k * .3 && r.had <= HAND.line + k * .6 && r.lack <= HAND.lack + k * .05 && r.stray <= HAND.stray + k * .06; };
  const ready = prepare(strokes); let mine = null; if (!ready) return { ok: false, score: Infinity, best: null };
  for (const model of allModels()) if (model.char === char) { const r = readOn(ready, model, ready.leaned, good); if (r && (!mine || (fits(r) && !fits(mine)) || (fits(r) === fits(mine) && r.score < mine.score))) mine = r; }
  if (!mine || !fits(mine)) return { ok: false, kind: mine?.kind || null, score: mine?.score ?? Infinity, best: null };
  // It could be. Is there a letter it looks more like?
  const leans = ready.leaned.filter(l => !l.lean || l.lean === mine.lean); let rival = null;
  for (const model of allModels()) if (model.char !== char && model.kind !== 'turned' && !twins(model.char, char)) { const r = readOn(ready, model, leans, mine.score); if (r && (!rival || r.score < rival.score)) rival = r; }
  return { ...mine, ok: !rival || mine.score <= rival.score + margin, kind: mine.kind, score: mine.score, best: rival && rival.score < mine.score ? rival.char : char, rival: rival?.score ?? Infinity };
}

let halves = null;
/** Every capital with one of its parts left out: { char, without, box, cloud... }. What is left has
 * to look like something: one straight line could be a piece of anything. */
function halfModels(char) {
  halves ||= new Map(); if (halves.has(char)) return halves.get(char);
  const out = [], parts = GLYPHS[char] ? targetStrokes(GLYPHS[char]) : [], long = parts.map(pathLength), all = long.reduce((a, b) => a + b, 0);
  if (parts.length > 1) for (const without of parts.keys()) {
    const rest = parts.filter((_p, i) => i !== without), ends = rest[0], straight = rest.length === 1 && pathLength(ends) < 1.12 * Math.hypot(ends[0].x - ends.at(-1).x, ends[0].y - ends.at(-1).y);
    if (straight || all - long[without] < all * .4) continue;
    const box = bounds(rest.flat()); out.push({ char, without, kind: 'as taught', box, cloud: cloudOf(rest), line: cloudOf(rest, LINE), length: all - long[without] });
  }
  halves.set(char, out); return out;
}
/**
 * Is this `char` with one part not there yet? { without, frame } or null: which part, and where on
 * her page the whole letter's 0..100 square lies, so that the piece still to come can be shown
 * on her own letter. One line drawn round everything but the straight side is such a letter.
 */
export function almost(strokes, char, { kind = 0 } = {}) {
  const ready = prepare(strokes); if (!ready) return null; let best = null;
  for (const model of halfModels(char)) for (const { cloud, line, box, lean } of ready.leaned) {
    const much = ready.length / (model.length * 76 / Math.max(model.box.w, model.box.h)); if (much > 2) continue;
    const f = fit(cloud, line, box, model, Math.min(HAND.good + kind, best?.score ?? Infinity)); if (!f) continue; const score = f.score + Math.abs(lean) * 2.2 + Math.max(0, much - 1.45) * 6;
    if (score <= HAND.good + kind && f.ink <= HAND.ink + kind * .3 && f.had <= HAND.line + kind * .3 && f.lack <= HAND.lack + .04 && f.stray <= HAND.stray && (!best || score < best.score)) best = { ...f, score, lean, without: model.without, middle: (box.y + box.h / 2) };
  }
  if (!best) return null;
  const { k, x, y } = ready.from, at = v => x + ((v - best.tx) / best.sx - best.lean * best.middle) / k, up = v => y + (v - best.ty) / best.sy / k;
  return { without: best.without, score: best.score, frame: { x: at(0), y: up(0), w: 100 / best.sx / k, h: 100 / best.sy / k } };
}
export default { readings, readsAs, almost, HAND };
export { readLetter, readNumber, keepSample } from './reader.js';
