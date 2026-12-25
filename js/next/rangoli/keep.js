// Her rangolis: what is saved and how the powder looks. Anybody may paint one:
//   const r = await latestRangoli(); if (r) paintRangoli(canvas, r, { size: 180 });
// A rangoli is plain data: { v, at, day, fold, done, lit, marks: [...] }. `at` is when she began (ms),
// `day` the day she finished it ('2026-12-24'), empty until then. A mark is one of
//   { k:'line', c:'pink', w:18, p:[[x,y]...] }      her stroke; `one:true` is a single mended petal
//   { k:'fill', c:'pink', of: 3 }                   colour poured inside line number 3
//   { k:'patch', c:'pink', q:[[[x,y]...]...] }      colour poured between lines, outline and holes; `one:true` is once, not in every slice
//   { k:'wipe', p:[[x,y]...], w:90 }                the broom, or a cat
//   { k:'paw',  c:'pink', x, y, a }                 a cat was here
//   { k:'diya', x, y }                              a lamp, one in every slice
//   { k:'flower', x, y }                            a marigold, one in every slice
// Everything is on a 1000 x 1000 round with its middle at 500,500.
import db from '../../state/db.js';
import { MID, TAU, PATTERNS } from './plan.js';

export const RANGOLI_SAVE = 'next:rangoli:v1';
export const POWDERS = Object.freeze({
  white: ['#fff8ee', '#ffffff', '#dfd0c2'], pink: ['#ea2f86', '#ff79b4', '#b51562'], yellow: ['#ffc81f', '#ffe573', '#e39b06'], orange: ['#fb7a1b', '#ffae55', '#cc5408'],
  green: ['#2fa653', '#76d489', '#1a7a3a'], blue: ['#2b83dd', '#7cbcff', '#175bab'], purple: ['#8a46c9', '#bd86ee', '#642a9c'],
});
export const MOST_FLOWERS = 10, MAX_MARKS = 90, KEPT = 6, MAX_POINTS = 90;

const int = v => Math.round(Number(v)), near = v => Number.isFinite(Number(v)) && Number(v) > -300 && Number(v) < 1300;
const points = (p, max = MAX_POINTS) => (Array.isArray(p) ? p : []).filter(q => Array.isArray(q) && near(q[0]) && near(q[1])).slice(0, max).map(q => [int(q[0]), int(q[1])]);
function cleanMark(m) {
  if (!m || typeof m !== 'object') return null;
  if (m.k === 'line') { const p = points(m.p); return p.length && POWDERS[m.c] ? { k: 'line', c: m.c, w: Math.max(6, Math.min(40, int(m.w) || 18)), p, ...(m.one === true ? { one: true } : {}) } : null; }
  if (m.k === 'fill') return POWDERS[m.c] && Number.isInteger(m.of) ? { k: 'fill', c: m.c, of: m.of } : null;
  if (m.k === 'patch') { const q = (Array.isArray(m.q) ? m.q : []).slice(0, 40).map(l => points(l, 240)).filter(l => l.length > 2); return q.length && POWDERS[m.c] ? { k: 'patch', c: m.c, q, ...(m.one === true ? { one: true } : {}) } : null; }
  if (m.k === 'wipe') { const p = points(m.p); return p.length ? { k: 'wipe', w: Math.max(20, Math.min(200, int(m.w) || 90)), p } : null; }
  if (m.k === 'paw') return near(m.x) && near(m.y) && POWDERS[m.c] ? { k: 'paw', c: m.c, x: int(m.x), y: int(m.y), a: Math.round((Number(m.a) || 0) * 100) / 100 } : null;
  if (m.k === 'diya' || m.k === 'flower') return near(m.x) && near(m.y) ? { k: m.k, x: int(m.x), y: int(m.y) } : null;
  return null;
}
export function cleanRangoli(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.marks)) return null;
  // A bad mark stays as an empty place, so `of` still points at the right line.
  const marks = raw.marks.slice(0, MAX_MARKS + 20).map(m => cleanMark(m) || { k: 'gone' });
  for (const [i, m] of marks.entries()) if (m.k === 'fill' && marks[m.of]?.k !== 'line') marks[i] = { k: 'gone' };
  return { v: 1, at: Number(raw.at) || 0, day: /^\d{4}-\d\d-\d\d$/.test(raw.day) ? raw.day : '', fold: [5, 6, 8, 10, 12].includes(raw.fold) ? raw.fold : 8, own: raw.own === true, pattern: Math.max(0, Math.min(PATTERNS.length - 1, raw.pattern | 0)), done: raw.done === true, lit: raw.lit === true, ring: Math.max(0, Math.min(9, raw.ring | 0)), marks };
}
export function restoredRangoli(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, n = (v, max = 1e6) => Math.max(0, Math.min(max, Number(v) | 0));
  return { v: 1, visits: n(s.visits), made: n(s.made), rung: n(s.rung, 5), flowers: n(s.flowers, MOST_FLOWERS), cat: typeof s.cat === 'string' ? s.cat.slice(0, 12) : '', now: cleanRangoli(s.now), kept: (Array.isArray(s.kept) ? s.kept : []).map(cleanRangoli).filter(Boolean).slice(-KEPT) };
}
export async function loadRangoli(io = db) { try { return restoredRangoli(await io.get('kv', RANGOLI_SAVE)); } catch { return restoredRangoli(null); } }
let tail = Promise.resolve();
export function saveRangoli(state) {
  const copy = restoredRangoli(state);
  tail = tail.then(() => db.put('kv', RANGOLI_SAVE, copy)).catch(e => console.info('[rangoli] save skipped', e?.name));
  return tail;
}
/** Change one thing in the save from another room, after anything already on its way. */
export function updateRangoli(change) { tail = tail.then(async () => { const s = await loadRangoli(); change(s); await db.put('kv', RANGOLI_SAVE, restoredRangoli(s)); }).catch(e => console.info('[rangoli] save skipped', e?.name)); return tail; }
/** The newest one she finished, still on the step or kept from before. */
export async function latestRangoli() { const s = await loadRangoli(); return s.now?.done ? s.now : s.kept.at(-1) || null; }
/** What lies on the step for Ba: one from today counts as soon as there is something to see, lamps or no lamps. */
export function onTheStep(s, today, dayOf) { const n = s.now, begun = n && !n.done && linesIn(n) >= 3 && dayOf(n.at) === today; return n?.done ? n : begun ? { ...n, day: today } : s.kept.at(-1) || null; }

// ------------------------------------------------------------------ shapes
/** Keep the shape of her line in few points. */
export function thin(p, tolerance = 1.6, most = MAX_POINTS) {
  if (p.length < 3) return p.map(q => [...q]);
  const keep = new Set([0, p.length - 1]), todo = [[0, p.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop(), dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], L = Math.hypot(dx, dy); let far = 0, at = -1;
    for (let i = a + 1; i < b; i++) { const d = L < 1 ? Math.hypot(p[i][0] - p[a][0], p[i][1] - p[a][1]) : Math.abs(dy * (p[i][0] - p[a][0]) - dx * (p[i][1] - p[a][1])) / L; if (d > far) { far = d; at = i; } }
    if (at > 0 && far > tolerance) { keep.add(at); todo.push([a, at], [at, b]); }
  }
  const out = [...keep].sort((a, b) => a - b).map(i => p[i]);
  return out.length > most && tolerance < 40 ? thin(p, tolerance * 1.6, most) : out.slice(0, most);
}
export const lengthOf = p => p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0);
export const areaOf = p => Math.abs(p.reduce((s, q, i) => { const n = p[(i + 1) % p.length]; return s + q[0] * n[1] - n[0] * q[1]; }, 0)) / 2;
/** Can powder be poured inside this line? Her loop need not quite close. */
export function holds(m) { if (m?.k !== 'line' || m.p.length < 4 || areaOf(m.p) < 900) return false; const a = m.p[0], b = m.p.at(-1); return Math.hypot(a[0] - b[0], a[1] - b[1]) < lengthOf(m.p) * .68; }
function within(p, x, y) { let hit = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit; } return hit; }
/** The smallest shape of hers under this point (a mended petal before the old one it covers), as the number of its line, or -1. */
export function shapeAt(r, x, y) {
  let best = -1, size = Infinity;
  for (const [i, m] of r.marks.entries()) {
    if (!holds(m)) continue; const area = areaOf(m.p) * (m.one ? .45 : 1); if (area >= size) continue;
    for (let k = 0; k < (m.one ? 1 : r.fold); k++) { const a = -k * TAU / r.fold, c = Math.cos(a), s = Math.sin(a), dx = x - MID, dy = y - MID; if (within(m.p, MID + dx * c - dy * s, MID + dx * s + dy * c)) { best = i; size = area; break; } }
  }
  return best;
}
/** How far out her powder reaches. */
export const reachOf = r => r.marks.reduce((far, m) => m.k === 'line' ? m.p.reduce((f, q) => Math.max(f, Math.hypot(q[0] - MID, q[1] - MID)), far) : far, 0);
export const linesIn = r => r.marks.filter(m => m.k === 'line' && !m.one).length;

// ------------------------------------------------------------------ powder
const tiles = new Map();
function rand(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 1 | s); s ^= s + Math.imul(s ^ (s >>> 7), 61 | s); return ((s ^ (s >>> 14)) >>> 0) / 4294967296; }; }
/** One little square of loose powder, repeated. */
function powder(g, c) {
  let tile = tiles.get(c);
  if (!tile) {
    tile = document.createElement('canvas'); tile.width = tile.height = 160; const t = tile.getContext('2d'), [base, light, dark] = POWDERS[c], next = rand(c.length * 977 + c.charCodeAt(0));
    t.fillStyle = base; t.fillRect(0, 0, 160, 160);
    for (let i = 0; i < 2600; i++) { t.globalAlpha = .2 + next() * .55; t.fillStyle = i % 5 < 3 ? light : dark; const d = .7 + next() * 1.5; t.fillRect(next() * 160, next() * 160, d, d); }
    tile = g.createPattern(tile, 'repeat'); tiles.set(c, tile);
  }
  return tile;
}
export function trace(g, p) {
  g.beginPath(); g.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
  if (p.length > 1) g.lineTo(p.at(-1)[0], p.at(-1)[1]);
}
// Loose grains beside the line. Two paths and two fills for the whole line, not one for each grain.
const loose = new WeakMap();
function scatter(g, m, w, seed) {
  let grains = loose.get(m); const p = m.p, key = p.length + '|' + w;
  if (grains?.key !== key) {
    const next = rand(seed), base = new Path2D(), light = new Path2D(); let i = 0;
    for (let k = 0; k < p.length; k++) {
      const a = p[k], b = p[k + 1] || a, n = Math.max(2, Math.min(18, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / 7)));
      for (let j = 0; j < n; j++) { const u = next(), out = w * .42 + next() * next() * w * .62, way = next() * TAU, d = 1.4 + next() * 2.6; (i++ % 3 ? base : light).rect(a[0] + (b[0] - a[0]) * u + Math.cos(way) * out, a[1] + (b[1] - a[1]) * u + Math.sin(way) * out, d, d); }
    }
    grains = { key, base, light }; loose.set(m, grains);
  }
  g.globalAlpha = .8; g.fillStyle = POWDERS[m.c][0]; g.fill(grains.base); g.fillStyle = POWDERS[m.c][1]; g.fill(grains.light); g.globalAlpha = 1;
}
/** Work in the k-th slice. */
export function slice(g, k, fold, draw) { g.save(); if (k) { g.translate(MID, MID); g.rotate(k * TAU / fold); g.translate(-MID, -MID); } draw(g); g.restore(); }
export function paintLine(g, m, seed = 1) {
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = powder(g, m.c); g.lineWidth = m.w;
  if (m.p.length === 1) { g.beginPath(); g.arc(m.p[0][0], m.p[0][1], m.w * .72, 0, TAU); g.fill(); } else { trace(g, m.p); g.stroke(); }
  scatter(g, m, m.p.length === 1 ? m.w * 1.6 : m.w, seed);
}
/** Only where the lines are, plain and solid: what stops powder that is poured. */
export function paintWalls(g, r, marks = r.marks) {
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#000';
  for (const m of marks) if (m.k === 'line') for (let k = 0; k < (m.one ? 1 : r.fold); k++) slice(g, k, r.fold, () => { if (m.p.length === 1) { g.beginPath(); g.arc(m.p[0][0], m.p[0][1], m.w * .72, 0, TAU); g.fill(); } else { g.lineWidth = m.w; trace(g, m.p); g.stroke(); } }); else if (m.k === 'wipe') wipe(g, m); else if (m.k === 'paw') { g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(m.x, m.y, 30, 0, TAU); g.fill(); g.restore(); }
}
/** `near` is a round of floor the powder has reached so far. */
export function paintPatch(g, m, near = null) { g.beginPath(); for (const l of m.q) { g.moveTo(l[0][0], l[0][1]); for (let i = 1; i < l.length; i++) g.lineTo(l[i][0], l[i][1]); g.closePath(); } g.fillStyle = powder(g, m.c); if (!near) { g.fill('evenodd'); return; } g.save(); g.clip('evenodd'); g.beginPath(); g.arc(near.x, near.y, near.r, 0, TAU); g.fill(); g.restore(); }
export function paintFill(g, m, c) { trace(g, m.p); g.closePath(); g.fillStyle = powder(g, c); g.fill(); }
export function wipe(g, m) {
  g.save(); g.globalCompositeOperation = 'destination-out'; g.lineCap = g.lineJoin = 'round';
  for (const [w, a] of [[1, .35], [.82, .5], [.62, .8]]) { g.lineWidth = m.w * w; g.strokeStyle = `rgba(0,0,0,${a})`; if (m.p.length === 1) { g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(m.p[0][0], m.p[0][1], m.w * w / 2, 0, TAU); g.fill(); } else { trace(g, m.p); g.stroke(); } }
  g.restore();
}
export function paintPaw(g, m, size = 38) {
  g.save(); g.translate(m.x, m.y); g.rotate(m.a); g.fillStyle = powder(g, m.c); g.beginPath(); g.ellipse(-size * .1, 0, size * .42, size * .5, 0, 0, TAU); g.fill();
  for (const [x, y] of [[.42, -.5], [.66, -.17], [.66, .17], [.42, .5]]) { g.beginPath(); g.ellipse(x * size, y * size, size * .2, size * .16, 0, 0, TAU); g.fill(); }
  g.restore();
}
/** A marigold from above. */
export function paintFlower(g, x, y, size = 31, seed = 1) {
  g.save(); g.translate(x, y); g.rotate(seed * 1.7); for (const [r, n, c, edge] of [[1, 13, '#f07d10', '#b5520a'], [.76, 11, '#fb9a17', '#d4690c'], [.5, 9, '#ffb92b', '#e07f10'], [.25, 6, '#ffd75a', '#ee9a1c']]) {
    g.fillStyle = c; g.strokeStyle = edge; g.lineWidth = size * .05; for (let i = 0; i < n; i++) { const a = i * TAU / n + r; g.beginPath(); g.arc(Math.cos(a) * size * r * .72, Math.sin(a) * size * r * .72, size * r * .34, 0, TAU); g.fill(); g.stroke(); } g.beginPath(); g.arc(0, 0, size * r * .72, 0, TAU); g.fill(); }
  g.restore();
}
/** A small clay lamp from above. */
export function paintDiya(g, x, y, lit, size = 30) {
  g.save(); g.translate(x, y); g.fillStyle = '#6b2f1c'; g.beginPath(); g.ellipse(0, 0, size, size * .84, 0, 0, TAU); g.fill(); g.fillStyle = '#c4572d'; g.beginPath(); g.ellipse(0, -size * .05, size * .86, size * .7, 0, 0, TAU); g.fill();
  g.fillStyle = '#f3b63c'; g.beginPath(); g.ellipse(0, 0, size * .6, size * .46, 0, 0, TAU); g.fill();
  if (lit) { const glow = g.createRadialGradient(0, -size * .3, 1, 0, -size * .3, size * 2.6); glow.addColorStop(0, 'rgba(255,214,96,.75)'); glow.addColorStop(1, 'rgba(255,190,60,0)'); g.fillStyle = glow; g.beginPath(); g.arc(0, -size * .3, size * 2.6, 0, TAU); g.fill(); g.fillStyle = '#ff9d1f'; g.beginPath(); g.moveTo(0, -size * 1.25); g.quadraticCurveTo(size * .62, -size * .1, 0, size * .16); g.quadraticCurveTo(-size * .62, -size * .1, 0, -size * 1.25); g.fill(); g.fillStyle = '#fff3b0'; g.beginPath(); g.ellipse(0, -size * .2, size * .17, size * .34, 0, 0, TAU); g.fill(); }
  g.restore();
}

/** The two sheets a rangoli is made of: colour below, lines above. A broom or a paw goes through both. */
export function paintColour(g, r) {
  const colour = new Map(); for (const m of r.marks) if (m.k === 'fill') colour.set(m.of, m.c);
  for (const [i, c] of [...colour].sort((a, b) => areaOf(r.marks[b[0]].p) - areaOf(r.marks[a[0]].p))) for (let k = 0; k < (r.marks[i].one ? 1 : r.fold); k++) slice(g, k, r.fold, () => paintFill(g, r.marks[i], c));
  for (const m of r.marks) if (m.k === 'patch') for (let k = 0; k < (m.one ? 1 : r.fold); k++) slice(g, k, r.fold, () => paintPatch(g, m)); else if (m.k === 'wipe') wipe(g, m); else if (m.k === 'paw') tread(g, m);
}
export function paintLines(g, r) {
  for (const [i, m] of r.marks.entries()) if (m.k === 'line') for (let k = 0; k < (m.one ? 1 : r.fold); k++) slice(g, k, r.fold, () => paintLine(g, m, i * 31 + 1)); else if (m.k === 'wipe') wipe(g, m); else if (m.k === 'paw') { tread(g, m); paintPaw(g, m); }
    else if (m.k === 'flower') for (let k = 0; k < r.fold; k++) slice(g, k, r.fold, () => paintFlower(g, m.x, m.y, 31, i + k));
}
/** A paw scuffs away what it steps on. */
export function tread(g, m) { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.85)'; g.beginPath(); g.arc(m.x, m.y, 36, 0, TAU); g.fill(); g.restore(); }
/** Paint a whole rangoli, clear outside, at any size in CSS pixels. */
export function paintRangoli(canvas, r, { size = canvas.clientWidth || 200, diyas = true } = {}) {
  const ratio = Math.min(3, globalThis.devicePixelRatio || 1), n = Math.max(1, Math.round(size * ratio)); canvas.width = canvas.height = n;
  const g = canvas.getContext('2d'); if (!g || !r) return; const over = document.createElement('canvas'); over.width = over.height = n; const o = over.getContext('2d'); for (const x of [g, o]) x.setTransform(n / 1000, 0, 0, n / 1000, 0, 0);
  paintColour(g, r); paintLines(o, r); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(over, 0, 0); g.setTransform(n / 1000, 0, 0, n / 1000, 0, 0);
  if (diyas) for (const m of r.marks) if (m.k === 'diya') for (let k = 0; k < r.fold; k++) { const a = k * TAU / r.fold, c = Math.cos(a), s = Math.sin(a), x = m.x - MID, y = m.y - MID; paintDiya(g, MID + x * c - y * s, MID + x * s + y * c, r.lit); }
}
