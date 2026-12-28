// A footprint made of her own drawing. The foot she painted, pressed onto the floor.
import { printMarks } from '../shop/paper.js';
import { catArt } from './plan.js';

const loads = new Map();
export function picture(src) { if (!loads.has(src)) loads.set(src, new Promise(done => { const i = new Image(); i.onload = () => done(i); i.onerror = () => { loads.delete(src); done(null); }; i.src = src; })); return loads.get(src); }
const PADS = ['chellar', 'bear'];   // furry feet press only their pads
/** Let go of last night's pictures. The browser still has the small files; only the big decoded copies go. */
export const forget = () => loads.clear();
export const FOOT_W = 300, FOOT_H = 400;

// A stray tap on empty canvas should not become the evidence. Test the actual
// sole at thumbnail size, including lines that cross it between pointer samples.
// Wide-apart dots are a perfectly good pattern too.
export async function paintedArea(id) {
  const mask = await picture(catArt('mask-' + id));
  const c = document.createElement('canvas'), w = c.width = 60, h = c.height = 80;
  let data;
  if (mask) {
    const g = c.getContext('2d');
    g.drawImage(mask, 0, 0, w, h);
    data = g.getImageData(0, 0, w, h).data;
  }
  return marks => {
    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (const { p } of marks) {
      let [x, y] = p[0];
      for (const [a, b] of p) {
        const n = Math.max(1, Math.min(100, Math.ceil(Math.hypot(a - x, b - y) / 18)));
        for (let j = 1; j <= n; j++) {
          const u = Math.floor((x + (a - x) * j / n) * w / 1000);
          const v = Math.floor((y + (b - y) * j / n) * h / 1000);
          if (u < 0 || v < 0 || u >= w || v >= h || (data && data[(v * w + u) * 4 + 3] < 120)) continue;
          minX = Math.min(minX, u); minY = Math.min(minY, v);
          maxX = Math.max(maxX, u); maxY = Math.max(maxY, v);
          if (Math.hypot(maxX - minX, maxY - minY) >= 10) return true;
        }
        x = a; y = b;
      }
    }
    return false;
  };
}

/** One canvas for a foot: a pale wash of its first colour in the shape of the foot, with her marks on top. */
export async function footprint(who, marks, scale = 1) {
  const [shape, pads] = await Promise.all([picture(catArt('mask-' + who)), PADS.includes(who) ? picture(catArt('print-' + who)) : null]);
  const c = document.createElement('canvas'), w = c.width = Math.round(FOOT_W * scale), h = c.height = Math.round(FOOT_H * scale), g = c.getContext('2d');
  const ink = document.createElement('canvas'); printMarks(ink, (marks || []).map(m => ({ ...m, w: Math.max(72, m.w * 1.32) })), { width: w, height: h });
  const color = marks?.[0]?.c || '#9b8b7a', layer = (paint, mask, alpha) => {
    const t = document.createElement('canvas'); t.width = w; t.height = h; const q = t.getContext('2d'); paint(q); if (mask) { q.globalCompositeOperation = 'destination-in'; q.drawImage(mask, 0, 0, w, h); } g.globalAlpha = alpha; g.drawImage(t, 0, 0); g.globalAlpha = 1;
  };
  layer(q => { q.fillStyle = color; q.fillRect(0, 0, w, h); }, pads || shape, .56);
  layer(q => q.drawImage(ink, 0, 0, w, h), shape, 1);
  return c;
}
export function stamp(source, cls = 'cm-print') { const c = document.createElement('canvas'); c.className = cls; c.width = source.width; c.height = source.height; c.getContext('2d').drawImage(source, 0, 0); return c; }
