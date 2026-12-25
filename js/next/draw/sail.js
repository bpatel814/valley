// sail.js - does what she drew catch the wind, and can Bear hold on to it? Pure.
//
//   * ink that closes round a space is a sail: the wind fills it. In one line or five.
//   * an open line lets the wind straight through
//   * a sail needs something running down to Bear, or it just hangs up there without him
//   * a small sail only makes him hop
// Faces, patterns and tails are hers and ride along. Nothing asks for a kite's shape.
//
// Space: gap units, y down, 0 is the grass. Read on a grid, so pieces that nearly touch count.
import { evenly, readLine } from './way.js';
import { tangled } from './climb.js';

export const SAIL = Object.freeze({ cell: .02, half: .027, thin: 2, hold: .15, least: .003 });
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 *   kinds   per line: 'sail' | 'string' (joined to it) | 'mark' (drawn on it) | 'loose' | 'knot' | 'tap'
 *   area    how much wind it catches      box   where the sail is, [x0, y0, x1, y1]
 *   tied    it reaches Bear               grip  the point of her line he takes hold of
 *   why     'blank' | 'knot' | 'open' | 'free' (no string) | 'small' | 'flies'
 *   gap     what is still to draw         mask  { x, y, cell, w, h, on } the cloth itself
 */
export function readSail(lines, { hand = [-.05, -.2], least = .025 } = {}) {
  const read = (lines || []).map(line => ({ ...readLine(line), pts: evenly(line, .012) }));
  const kinds = read.map(r => r.tap ? 'tap' : tangled(r) ? 'knot' : 'loose');
  const base = { kinds, area: 0, box: null, tied: false, grip: null, why: 'blank', gap: null, mask: null };
  const solid = read.map((r, i) => i).filter(i => kinds[i] === 'loose');
  if (!solid.length) return { ...base, why: kinds.includes('knot') ? 'knot' : 'blank' };
  const all = solid.flatMap(i => read[i].pts), c = SAIL.cell, pad = 4 * c;
  const x0 = Math.min(...all.map(p => p[0])) - pad, y0 = Math.min(...all.map(p => p[1])) - pad;
  const w = Math.min(260, Math.ceil((Math.max(...all.map(p => p[0])) + pad - x0) / c)), h = Math.min(260, Math.ceil((Math.max(...all.map(p => p[1])) + pad - y0) / c));
  const ink = new Uint8Array(w * h), reach = Math.ceil(SAIL.half / c), cellOf = p => [Math.floor((p[0] - x0) / c), Math.floor((p[1] - y0) / c)];
  for (const i of solid) for (const p of read[i].pts) { const [cx, cy] = cellOf(p); for (let y = cy - reach; y <= cy + reach; y++) for (let x = cx - reach; x <= cx + reach; x++) if (x >= 0 && y >= 0 && x < w && y < h && Math.hypot(x0 + (x + .5) * c - p[0], y0 + (y + .5) * c - p[1]) <= SAIL.half) ink[y * w + x] = 1; }
  // The open air, from the edge inwards. Whatever it cannot reach is inside something.
  const air = new Uint8Array(w * h), stack = [];
  const visit = n => { if (!ink[n] && !air[n]) { air[n] = 1; stack.push(n); } };
  for (let x = 0; x < w; x++) { visit(x); visit((h - 1) * w + x); } for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1); }
  while (stack.length) { const n = stack.pop(), x = n % w; if (x) visit(n - 1); if (x < w - 1) visit(n + 1); if (n >= w) visit(n - w); if (n < w * (h - 1)) visit(n + w); }
  // Things joined to each other, and how much cloth each has once the lines themselves are taken off.
  const part = new Int32Array(w * h).fill(-1), parts = [];
  for (let n = 0; n < w * h; n++) {
    if (air[n] || part[n] >= 0) continue;
    const id = parts.length, todo = [n], me = { area: 0, box: [w, h, 0, 0] }; part[n] = id; parts.push(me);
    while (todo.length) {
      const m = todo.pop(), x = m % w, y = (m - x) / w; let deep = true;
      for (let dy = -SAIL.thin; dy <= SAIL.thin && deep; dy++) for (let dx = -SAIL.thin; dx <= SAIL.thin; dx++) { const q = (y + dy) * w + x + dx; if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h || air[q]) { deep = false; break; } }
      if (deep) { me.area++; me.box = [Math.min(me.box[0], x), Math.min(me.box[1], y), Math.max(me.box[2], x), Math.max(me.box[3], y)]; }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, q = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && !air[q] && part[q] < 0) { part[q] = id; todo.push(q); } }
    }
    me.area *= c * c;
  }
  const best = parts.reduce((a, p, i) => p.area > SAIL.least && (a < 0 || p.area > parts[a].area) ? i : a, -1);
  const at = p => { const [x, y] = cellOf(p); return x >= 0 && y >= 0 && x < w && y < h ? part[y * w + x] : -1; };
  if (best < 0) {
    // Nothing closed yet: the two loose ends that are nearest to closing something.
    const ends = solid.flatMap(i => [read[i].pts[0], read[i].pts.at(-1)]), shape = read[solid.reduce((a, i) => read[i].length > read[a].length ? i : a, solid[0])].pts;
    let pair = [shape[0], shape.at(-1)];
    if (solid.length > 1) { let near = Infinity; ends.forEach((a, i) => ends.forEach((b, j) => { if (j <= i || (i >> 1) === (j >> 1)) return; const d = far(a, b); if (d > SAIL.half * 2.4 && d < near) { near = d; pair = [a, b]; } })); }
    const [a, b] = pair, d = far(a, b), long = read[solid[0]].length, flat = solid.length === 1 && d > long * .72, up = flat ? .55 : d < .1 ? 0 : .08;
    // A straight line cannot be closed by another on top of it: go round instead.
    const nx = (a[1] - b[1]) / (d || 1), ny = (b[0] - a[0]) / (d || 1), side = flat && ny > 0 ? -1 : 1;
    return { ...base, why: 'open', gap: Array.from({ length: 13 }, (_, i) => { const t = i / 12, k = Math.sin(Math.PI * t) * up * d * side; return [b[0] + (a[0] - b[0]) * t + nx * k, b[1] + (a[1] - b[1]) * t + ny * k]; }) };
  }
  solid.forEach(i => { if (read[i].pts.some(p => at(p) === best)) kinds[i] = 'string'; });
  const [bx0, by0, bx1, by1] = parts[best].box, box = [x0 + bx0 * c, y0 + by0 * c, x0 + (bx1 + 1) * c, y0 + (by1 + 1) * c];
  const inside = p => { const [x, y] = cellOf(p); return x >= 0 && y >= 0 && x < w && y < h && part[y * w + x] === best; };
  read.forEach((r, i) => {
    if (kinds[i] === 'string') { const share = r.pts.filter(p => p[0] > box[0] - .06 && p[0] < box[2] + .06 && p[1] > box[1] - .06 && p[1] < box[3] + .06).length / r.pts.length; if (share > .5) kinds[i] = 'sail'; }
    else if (kinds[i] !== 'tap' && r.pts.filter(inside).length > r.pts.length * .6) kinds[i] = 'mark';
  });
  let grip = null, close = Infinity; solid.forEach(i => { if (kinds[i] === 'sail' || kinds[i] === 'string') for (const p of read[i].pts) { const d = Math.min(far(p, hand), far(p, [hand[0] - .06, hand[1] / 2])); if (d < close) { close = d; grip = p; } } });
  const area = parts[best].area, tied = close <= SAIL.hold, cloth = Uint8Array.from(part, v => v === best ? 1 : 0);
  // The cloth stops under her line, it does not show outside it.
  const mask = { x: x0, y: y0, cell: c, w, h, on: cloth.map((v, n) => v && cloth[n - 1] && cloth[n + 1] && cloth[n - w] && cloth[n + w] ? 1 : 0) };
  const out = { ...base, area, box, tied, grip: tied ? grip : null, mask };
  if (!tied) { const from = [(box[0] + box[2]) / 2, box[3]], to = grip && far(grip, hand) < far(from, hand) ? grip : from; return { ...out, why: 'free', gap: Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [to[0] + (hand[0] - to[0]) * t, to[1] + (hand[1] - to[1]) * t + .05 * Math.sin(Math.PI * t)]; }) }; }
  if (area < least) { const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2, r = Math.sqrt(least) * .85; return { ...out, why: 'small', gap: Array.from({ length: 25 }, (_, i) => [cx + r * Math.cos(-Math.PI / 2 + i / 24 * Math.PI * 2), cy - r * .35 + r * Math.sin(-Math.PI / 2 + i / 24 * Math.PI * 2)]) }; }
  return { ...out, why: 'flies' };
}
/** Is this place in the cloth? For the wind to stop at. */
export function inSail(mask, x, y) { if (!mask) return false; const a = Math.floor((x - mask.x) / mask.cell), b = Math.floor((y - mask.y) / mask.cell); return a >= 0 && b >= 0 && a < mask.w && b < mask.h && mask.on[b * mask.w + a] === 1; }
