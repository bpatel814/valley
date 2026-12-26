// Her drawing becomes a stuffed toy: the shape she drew, cut out of fur, with her own lines on it,
// the eyes she stuck on, and the thing it goes on. The first half is pure arithmetic.
import { printMarks } from '../shop/paper.js';
import { part, paintTwin } from './twin.js';

/** Where the body sits on a square of 1000. What it goes on is under it, wings are beside it. */
export const BODY = Object.freeze({ w: 680, h: 640, mid: 500, foot: 800 });
export const MOVES = Object.freeze(['wheels', 'feet', 'wings', 'spring']);
export const MAX_EYES = 20;
/** Her line sets the color of the fur. In the dark crayon it is a surprise, always the same for one toy. */
export const FUR = Object.freeze({ '#e2463f': '#ff9a90', '#f2a51f': '#ffd268', '#2f9e62': '#93dba6', '#2f7fd0': '#97c8f7', '#c04fc4': '#eaa9ee', '#3a2b28': null });
export const SURPRISE = Object.freeze(['#8fdcd2', '#ffc3a0', '#c9b6f5', '#ffe08a', '#a8dcf5', '#ffb3cd', '#b9e59b']);

const inkOf = m => m.p.reduce((n, q, i, a) => n + (i ? Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) : 40), 0);
export function furFor(toy) {
  const sum = {}; for (const m of toy.marks) sum[m.c] = (sum[m.c] || 0) + inkOf(m);
  const main = Object.keys(sum).filter(c => FUR[c]).sort((a, b) => sum[b] - sum[a])[0]; return main ? FUR[main] : SURPRISE[toy.marks.reduce((n, m) => n + m.p.length + m.p[0][0] + m.p.at(-1)[1], 0) % SURPRISE.length];
}
/** What she drew, as big as the body may be. A dot becomes a ball, a thin line a sausage. */
export function fitMarks(marks) {
  const pts = (marks || []).flatMap(m => m.p); if (!pts.length) return [];
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const m of marks) for (const [x, y] of m.p) { const r = m.w / 2; x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); }
  const pad = 34, k = Math.min(3.4, (BODY.w - pad * 2) / Math.max(1, x1 - x0), (BODY.h - pad * 2) / Math.max(1, y1 - y0)), cx = (x0 + x1) / 2;
  return marks.map(m => ({ c: m.c, w: Math.max(26, Math.min(76, m.w * k)), p: m.p.map(([x, y]) => [Math.round(BODY.mid + (x - cx) * k), Math.round(BODY.foot - pad + (y - y1) * k)]) }));
}
/** Everything that is not outside: `ink` is 1 where a line is. A shape that nearly closes is closed,
 * because the lines are laid on thick before this. */
export function filledIn(ink, w, h) {
  const out = new Uint8Array(w * h), todo = []; const go = i => { if (!ink[i] && !out[i]) { out[i] = 1; todo.push(i); } };
  for (let x = 0; x < w; x++) { go(x); go((h - 1) * w + x); } for (let y = 0; y < h; y++) { go(y * w); go(y * w + w - 1); }
  while (todo.length) { const i = todo.pop(), x = i % w, y = i / w | 0; if (x) go(i - 1); if (x < w - 1) go(i + 1); if (y) go(i - w); if (y < h - 1) go(i + w); }
  return out.map(v => 1 - v);
}
/** A little off all round, so that her own line stays near the edge. */
export function thinner(a, w, h, by) { for (let k = 0; k < by; k++) { const b = a.slice(); for (let y = 1; y < h - 1; y++) for (let i = y * w + 1; i < y * w + w - 1; i++) if (a[i] && !(a[i - 1] && a[i + 1] && a[i - w] && a[i + w])) b[i] = 0; a = b; } return a; }
/** Left, right, top and bottom of the filled shape, on the square of 1000. */
export function boxOf(body, w, h) { let a = w, b = 0, c = h, d = 0; for (let i = 0; i < body.length; i++) if (body[i]) { const x = i % w, y = i / w | 0; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); } return b < a ? { x0: 400, x1: 600, y0: 600, y1: 800 } : { x0: a / w * 1000, x1: (b + 1) / w * 1000, y0: c / h * 1000, y1: (d + 1) / h * 1000 }; }

// ------------------------------------------------------------------ painting
const N = 480, bodies = new WeakMap(), canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** Softens the hard steps of a cut-out, so it can be shown large. */
function soft(a, w, h) { const b = new Uint8ClampedArray(a.length), at = (x, y) => a[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; b[i] = (a[i] === a[i - 1] && a[i] === a[i + 1] && a[i] === a[i - w] && a[i] === a[i + w]) ? a[i] : (at(x, y) * 4 + 2 * (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) + at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1)) / 16; } return b; }
/** The cut-out: a soft-edged white shape on nothing, with its box. Worked out once for each drawing. */
function bodyOf(toy) {
  if (bodies.has(toy.marks)) return bodies.get(toy.marks);
  const marks = fitMarks(toy.marks), c = canvas(N), g = c.getContext('2d', { willReadFrequently: true }), thick = canvas(N); g.setTransform(N / 1000, 0, 0, N / 1000, 0, 0); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#000';
  for (const m of marks) { g.lineWidth = m.w + 58; g.beginPath(); g.moveTo(...m.p[0]); if (m.p.length === 1) g.lineTo(m.p[0][0] + .1, m.p[0][1]); for (const q of m.p.slice(1)) g.lineTo(...q); g.stroke(); }
  const px = g.getImageData(0, 0, N, N).data, ink = new Uint8Array(N * N); for (let i = 0; i < ink.length; i++) ink[i] = px[i * 4 + 3] > 110 ? 1 : 0;
  const body = thinner(filledIn(ink, N, N), N, N, 5), t = thick.getContext('2d'), im = t.createImageData(N, N), edge = soft(soft(body.map(v => v * 255), N, N), N, N); for (let i = 0; i < edge.length; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = edge[i]; } t.putImageData(im, 0, 0);
  const it = { marks, shape: thick, box: boxOf(body, N, N), sheets: new Map() }; bodies.set(toy.marks, it); return it;
}
export const bodyBox = toy => bodyOf(toy).box;
/** The shape at any size with a clean edge, grown by `grow` thousandths. */
function shapeAt(shape, S, grow, color) {
  const c = canvas(S), g = c.getContext('2d'), r = grow / 1000 * S; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (r < .5) g.drawImage(shape, 0, 0, S, S); else for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; g.drawImage(shape, Math.cos(a) * r, Math.sin(a) * r, S, S); }
  g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, S, S); return c;
}
/** `on` left out: only the body. `eyes` false: without them, when they are pieces of their own. */
export function paintDrawn(target, toy, { px = target.clientWidth || 160, on = toy.on, eyes = true, flat = false } = {}) {
  const ratio = Math.min(2, globalThis.devicePixelRatio || 1), S = Math.max(8, Math.round(px * ratio)), key = [S, on, flat].join(), known = bodyOf(toy), sheets = known.sheets; target.width = target.height = S; const g = target.getContext('2d'); if (!g) return;
  let made = sheets.get(key);
  if (!made) {
    const { marks, shape, box } = known, k = S / 1000, fur = furFor(toy); made = canvas(S); const m = made.getContext('2d');
    const put = (name, x, y, w, color = null, flip = false) => part(m, name, x * k, y * k, w * k, color, flip), cx = (box.x0 + box.x1) / 2, half = Math.max(120, (box.x1 - box.x0) * .29), y = box.y1;
    if (on === 'wings') { const out = Math.max(150, (box.x1 - box.x0) / 2 + 40), at = box.y0 + (box.y1 - box.y0) * .38; put('wing', Math.min(850, cx + out), at, 300, fur); put('wing', Math.max(150, cx - out), at, 300, fur, true); }
    if (on === 'feet') { put('foot', cx - half * .8, y + 52, 230, fur, true); put('foot', cx + half * .8, y + 52, 230, fur); }
    if (on === 'spring') put('spring', cx, y + 78, 200);
    m.drawImage(shapeAt(shape, S, flat ? 12 : 17, flat ? '#d9c7a6' : '#4a2517'), 0, 0);
    const skin = shapeAt(shape, S, 0, flat ? '#fffdf6' : fur), s = skin.getContext('2d');
    if (!flat) {
      // Fur, and light from above: that is what makes it round.
      s.globalCompositeOperation = 'source-atop'; const w = (box.x1 - box.x0) * k, h = (box.y1 - box.y0) * k; s.globalCompositeOperation = 'multiply'; part(s, 'fur', (box.x0 + box.x1) / 2 * k, (box.y0 + box.y1) / 2 * k, Math.max(w, h) * 1.1);
      s.globalCompositeOperation = 'source-atop'; const l = s.createRadialGradient(cx * k - w * .16, box.y0 * k + h * .24, 0, cx * k, box.y0 * k + h * .5, Math.max(w, h) * .72); l.addColorStop(0, 'rgba(255,255,255,.5)'); l.addColorStop(.45, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(90,40,30,.34)'); s.fillStyle = l; s.fillRect(0, 0, S, S);
      s.globalCompositeOperation = 'destination-in'; s.drawImage(shape, 0, 0, S, S);
    }
    m.drawImage(skin, 0, 0); const lines = canvas(S), r = Math.min(3, globalThis.devicePixelRatio || 1); printMarks(lines, marks, { width: S / r, height: S / r }); m.drawImage(lines, 0, 0, S, S);
    if (on === 'wheels') { put('wheel', cx - half, y + 16, 236); put('wheel', cx + half, y + 16, 236); }
    if (sheets.size > 6) sheets.delete(sheets.keys().next().value); sheets.set(key, made);
  }
  g.drawImage(made, 0, 0); if (eyes) for (const [i, e] of (toy.eyes || []).entries()) paintEye(g, e[0] * S / 1000, e[1] * S / 1000, eyeSize(i) * S / 1000, i);
}
/** No two the same: that is what makes them silly. */
export const eyeSize = i => [128, 108, 146, 96, 118, 84, 136][i % 7];
function paintEye(g, x, y, d, i) {
  g.fillStyle = '#fffef9'; g.strokeStyle = '#3a1d12'; g.lineWidth = d * .08; g.beginPath(); g.arc(x, y, d / 2 - g.lineWidth / 2, 0, 7); g.fill(); g.stroke(); const a = 1.1 + i * 2.1, q = d * .13, px = x + Math.cos(a) * q, py = y + Math.abs(Math.sin(a)) * q;
  g.fillStyle = '#20120d'; g.beginPath(); g.arc(px, py, d * .25, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(px - d * .08, py - d * .09, d * .075, 0, 7); g.fill();
}
/** Two eyes where a face would have them, for somebody who sticks none on. */
export function plainEyes(toy) { const b = bodyBox(toy), w = Math.min(150, (b.x1 - b.x0) * .24), cx = Math.round((b.x0 + b.x1) / 2), y = Math.round(b.y0 + Math.min(210, (b.y1 - b.y0) * .36)); return [[Math.round(cx - w * .62), y], [Math.round(cx + w * .62), y + 6]]; }

/** Any toy of hers, also the ones from before: a tinted twin, or only lines from the old till. */
export function paintToy(target, toy, more = {}) {
  if (toy.is) paintTwin(target, toy, { px: more.px, size: false }); else if (toy.on) paintDrawn(target, toy, more); else paintDrawn(target, { ...toy, eyes: plainEyes(toy), on: 'feet' }, more);
}
