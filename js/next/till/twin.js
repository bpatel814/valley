// The small painted pieces of the toy machine, the signs for what somebody wants, and the tinted
// twins this room made before Dec 25 evening. New toys are her own drawings: drawn.js.
import { printMarks } from '../shop/paper.js';

export const COLORS = Object.freeze({ red: '#ee4a3e', orange: '#fb9331', yellow: '#fdd23c', green: '#58b75b', blue: '#4a90dd', purple: '#a06ad6', pink: '#fb93bd', brown: '#ab7650', black: '#5b5862', white: '#ffffff' });
export const TRAITS = Object.freeze({ color: Object.keys(COLORS), shape: ['round', 'box', 'long'], feel: ['soft', 'hard'], on: ['wheels', 'feet', 'wings', 'none'], size: ['big', 'little'] });
export const PLAIN_TOY = Object.freeze({ color: 'white', shape: 'round', feel: 'soft', on: 'none', size: 'big' });

const TILL = 'assets/art/final/next/till/', PARTS = ['hard-round', 'hard-box', 'hard-long', 'soft-round', 'soft-box', 'soft-long', 'wheel', 'foot', 'wing', 'eyes', 'spring', 'fur'];
const pics = {}; let ready = null;
export const partArt = n => `${TILL}twin-${n}.webp`;
export const PART_NAMES = Object.freeze(PARTS);
/** All the small pictures, once. One that fails leaves its part out; nothing waits for ever. */
export function loadParts() { return ready ||= Promise.all([...PARTS.map(n => [n, partArt(n)]), ['hand', 'assets/art/final/ui/hand.webp']].map(([n, src]) => new Promise(done => { const i = new Image(); i.onload = () => { pics[n] = i; done(); }; i.onerror = () => done(); i.src = src; }))); }

/** Where things are on a square of 1000: the body, and the ground it stands on. */
export const BODY = Object.freeze({ round: { x: 165, y: 105, w: 670, h: 678 }, box: { x: 170, y: 105, w: 660, h: 678 }, long: { x: 45, y: 330, w: 910, h: 440 } });
export const GROUND = 920;
/** On signs that are not about color there is none: the quiet brown of wood. */
const PAINT = { ...COLORS, wood: '#dcb98c' };
const stock = new Map();
/** One small picture on somebody else's canvas, by its middle. A color tints it. */
export function part(g, name, x, y, w, color = null, flip = false) {
  const src = pics[name]; if (!src) return; const h = w * src.height / src.width; if (w < 1 || h < 1) return; g.save(); g.translate(x, y); if (flip) g.scale(-1, 1);
  if (!color) g.drawImage(src, -w / 2, -h / 2, w, h); else { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); const t = c.getContext('2d'); t.drawImage(src, 0, 0, c.width, c.height); t.globalCompositeOperation = 'multiply'; t.fillStyle = color; t.fillRect(0, 0, c.width, c.height); t.globalCompositeOperation = 'destination-in'; t.drawImage(src, 0, 0, c.width, c.height); g.drawImage(c, -w / 2, -h / 2, w, h); }
  g.restore();
}
function tinted(name, color, w, h) {
  const key = [name, color, w, h].join(); if (stock.has(key)) return stock.get(key); const src = pics[name]; if (!src) return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(src, 0, 0, w, h);
  if (color !== 'white') { g.globalCompositeOperation = 'multiply'; g.fillStyle = PAINT[color]; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'screen'; g.globalAlpha = .06; g.drawImage(src, 0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(src, 0, 0, w, h); }
  if (stock.size > 90) stock.delete(stock.keys().next().value); stock.set(key, c); return c;
}
/** `eyes`: googly ones, unless she drew on it herself. `size` false: always as big as it can be. */
export function paintTwin(canvas, { is, marks = [] }, { px = canvas.clientWidth || 160, eyes = !marks.length, size = true, ghost = false } = {}) {
  const r = Math.min(3, globalThis.devicePixelRatio || 1), S = Math.max(8, Math.round(px * r)), k = S / 1000; if (canvas.width !== S || canvas.height !== S) canvas.width = canvas.height = S;
  const g = canvas.getContext('2d'); if (!g) return; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); const small = size && is.size === 'little' ? .72 : 1;
  g.setTransform(small, 0, 0, small, S * (1 - small) / 2, GROUND * k * (1 - small));
  const on = is.on, lift = on === 'wheels' || on === 'feet' ? 0 : on === 'wings' ? 20 : GROUND - 20 - BODY[is.shape].y - BODY[is.shape].h, B = { ...BODY[is.shape] }; B.y += lift;
  const part = (name, x, y, w, color = null, flip = false) => { const src = pics[name]; if (!src) return; const h = w * src.height / src.width, W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)), im = color ? tinted(name, color, W, H) : src; if (!im) return; g.save(); g.translate(x * k, y * k); if (flip) g.scale(-1, 1); g.drawImage(im, -W / 2, -H / 2, W, H); g.restore(); };
  if (on === 'wings') { const out = Math.min(B.x + B.w, 860), y = B.y + (is.shape === 'long' ? -20 : B.h * .3); part('wing', out, y, 300, is.color); part('wing', 1000 - out, y, 300, is.color, true); }
  if (on === 'feet') { const y = B.y + B.h + 30; part('foot', B.x + B.w * .3, y, 220, is.color, true); part('foot', B.x + B.w * .7, y, 220, is.color); }
  const body = tinted(is.feel + '-' + is.shape, is.color, Math.round(B.w * k), Math.round(B.h * k)); if (body) { g.globalAlpha = ghost ? .28 : 1; g.drawImage(body, B.x * k, B.y * k); g.globalAlpha = 1; }
  if (on === 'wheels') { const y = B.y + B.h + 15; part('wheel', B.x + B.w * .22, y, 240); part('wheel', B.x + B.w * .78, y, 240); }
  if (eyes) part('eyes', B.x + B.w / 2, B.y + B.h * .4, 290);
  if (marks.length) { const m = document.createElement('canvas'); printMarks(m, marks, { width: S / Math.min(3, globalThis.devicePixelRatio || 1), height: S / Math.min(3, globalThis.devicePixelRatio || 1) }); g.drawImage(m, 0, 0, S, S); }
}
/** Big or little can only be seen side by side: the one that is meant is there, the other is faint. */
function sizeSign(g, value, px, S, one) {
  for (const [size, x, y, k] of [['big', -.14, -.08, .92], ['little', .5, .4, .56]]) { const it = size === value; paintTwin(one, { is: { color: it ? 'wood' : 'white', shape: 'round', feel: 'hard', on: 'none', size: 'big' } }, { px: px * k, eyes: it }); g.globalAlpha = it ? 1 : .45; g.drawImage(one, x * S, y * S); g.globalAlpha = 1; }
}
/** A ball of fur with a hand that strokes it, or a hard one that shines. */
function feelSign(g, value, px, S, one) {
  paintTwin(one, { is: { color: 'wood', shape: 'round', feel: value, on: 'none', size: 'big' } }, { px: px * 1.24, eyes: false }); g.drawImage(one, -S * .16, -S * .26);
  if (value === 'soft') { const h = pics.hand; if (h) g.drawImage(h, S * .4, S * .4, S * .56, S * .56 * h.height / h.width); return; }
  g.fillStyle = '#fff'; for (const [x, y, r] of [[.64, .28, .19], [.32, .62, .11]]) { g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, q = (k % 2 ? .28 : 1) * r * S; g.lineTo(x * S + Math.cos(a) * q, y * S + Math.sin(a) * q); } g.closePath(); g.fill(); }
}
/** Only the shape: flat, like a hole to post it through. */
function shapeSign(g, value, S) {
  g.scale(S / 100, S / 100); g.fillStyle = '#dcb98c'; g.strokeStyle = '#4a2c1c'; g.lineWidth = 6; g.beginPath();
  if (value === 'round') g.arc(50, 50, 38, 0, 7); else { const [x, y, w, h, r] = value === 'box' ? [14, 14, 72, 72, 10] : [6, 30, 88, 40, 18]; g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); } g.fill(); g.stroke();
}
/** One thing about a toy as a small sign. */
export function paintSign(canvas, trait, value, px) {
  if (trait === 'on') { paintTwin(canvas, { is: { color: 'wood', shape: 'round', feel: 'hard', on: value, size: 'big' } }, { px, eyes: false, ghost: true }); return; }
  const r = Math.min(3, globalThis.devicePixelRatio || 1), S = Math.round(px * r), one = document.createElement('canvas'); canvas.width = canvas.height = S; const g = canvas.getContext('2d'); if (!g) return;
  if (trait === 'size') return sizeSign(g, value, px, S, one); if (trait === 'feel') return feelSign(g, value, px, S, one); if (trait === 'shape') return shapeSign(g, value, S);
  g.scale(S / 100, S / 100);
  // A splash of paint, so that a color is never taken for a ball.
  const arms = [40, 30, 43, 32, 38, 29, 42, 31, 36], n = arms.length, dots = [[90, 22, 6], [9, 72, 7], [84, 88, 5]]; g.beginPath();
  for (let k = 0; k <= n * 12; k++) { const t = k / 12, a = t / n * Math.PI * 2 - .5, len = arms[Math.floor(t) % n], q = 25 + (len - 25) * (.5 - .5 * Math.cos((t % 1) * Math.PI * 2)) ** 1.6; g.lineTo(50 + Math.cos(a) * q, 50 + Math.sin(a) * q); } g.closePath(); for (const [x, y, q] of dots) { g.moveTo(x + q, y); g.arc(x, y, q, 0, 7); }
  g.fillStyle = COLORS[value]; g.strokeStyle = '#4a2c1c'; g.lineWidth = 7; g.lineJoin = 'round'; g.stroke(); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(41, 39, 7, 4, -.6, 0, 7); g.fill();
}
