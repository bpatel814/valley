// ink.js - her lines, in the ink of the room she drew them in, so she knows them again. Crayon
// on a white edge from the drawing pages and her words; flat felt pen from the shop's paper
// and the painted feet; and the stories' own waxy line, which the stage already paints.
import { paintInk, paintPlain } from '../ink-paint.js';

const CRAYON = new Set(['along', 'word', 'butterfly', 'party', 'ba']), PEN = new Set(['shop', 'cat', 'kite']);
export const lookOf = kind => CRAYON.has(kind) ? 'crayon' : PEN.has(kind) ? 'pen' : 'wax';
const pts = (p, map) => p.map(q => { const [x, y] = map(q); return { x, y, p: .5 }; });

/** A few lines straight on to a canvas: `map` gives pixels, `width` is in pixels. */
export function drawLines(g, marks, look, width, map, seed = 1) {
  if (look === 'crayon') for (const m of marks) paintPlain(g, pts(m.p, map), { color: '#fffdf6', width: width * 1.75 });
  marks.forEach((m, i) => look === 'crayon' ? paintInk(g, pts(m.p, map), { color: m.c, width, kind: 'crayon', seed: seed + i }) : paintPlain(g, pts(m.p, map), { color: m.c, width }));
}
// Crayon has hundreds of flecks, so a drawing is coloured once and then only moved about.
const sheets = new WeakMap();
export function sheet(marks, look, px, width) {
  const had = sheets.get(marks); if (had && had.look === look && had.px >= px * .8 && had.px <= px * 2.6) return had;
  const n = Math.min(1100, Math.max(48, Math.ceil(px))), c = document.createElement('canvas'), room = 1.24; c.width = c.height = Math.ceil(n * room); const g = c.getContext('2d'), mid = c.width / 2;
  drawLines(g, marks, look, Math.max(1.5, width * n), ([x, y]) => [mid + x / 1000 * n, mid + y / 1000 * n]); const out = { look, px: n, c, room }; sheets.set(marks, out); return out;
}
