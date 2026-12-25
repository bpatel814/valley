// A footprint made of her own drawing. The foot she painted, pressed onto the floor.
import { printMarks } from '../shop/paper.js';
import { catArt } from './plan.js';

const loads = new Map();
export function picture(src) { if (!loads.has(src)) loads.set(src, new Promise(done => { const i = new Image(); i.onload = () => done(i); i.onerror = () => { loads.delete(src); done(null); }; i.src = src; })); return loads.get(src); }
const PADS = ['chellar', 'bear'];   // furry feet press only their pads
/** Let go of last night's pictures. The browser still has the small files; only the big decoded copies go. */
export const forget = () => loads.clear();
export const FOOT_W = 300, FOOT_H = 400;

/** One canvas for a foot: a pale wash of its first colour in the shape of the foot, with her marks on top. */
export async function footprint(who, marks, scale = 1) {
  const [shape, pads] = await Promise.all([picture(catArt('mask-' + who)), PADS.includes(who) ? picture(catArt('print-' + who)) : null]);
  const c = document.createElement('canvas'), w = c.width = Math.round(FOOT_W * scale), h = c.height = Math.round(FOOT_H * scale), g = c.getContext('2d');
  const ink = document.createElement('canvas'); printMarks(ink, (marks || []).map(m => ({ ...m, w: m.w * 1.3 })), { width: w, height: h });
  const color = marks?.[0]?.c || '#9b8b7a', layer = (paint, mask, alpha) => {
    const t = document.createElement('canvas'); t.width = w; t.height = h; const q = t.getContext('2d'); paint(q); if (mask) { q.globalCompositeOperation = 'destination-in'; q.drawImage(mask, 0, 0, w, h); } g.globalAlpha = alpha; g.drawImage(t, 0, 0); g.globalAlpha = 1;
  };
  layer(q => { q.fillStyle = color; q.fillRect(0, 0, w, h); }, pads || shape, .46);
  layer(q => q.drawImage(ink, 0, 0, w, h), shape, 1);
  return c;
}
export function stamp(source, cls = 'cm-print') { const c = document.createElement('canvas'); c.className = cls; c.width = source.width; c.height = source.height; c.getContext('2d').drawImage(source, 0, 0); return c; }
