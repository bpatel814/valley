// Where powder goes when she pours it: into whatever looks closed. All of her lines are
// walls, a small gap counts as closed, and through a bigger one it runs out, so she can see
// where. Pure: `wall` is a grid of N x N cells over the 1000 x 1000 floor, 1 where powder lies.
import { MID, TAU } from './plan.js';
import { thin, areaOf } from './keep.js';

export const N = 250, CELL = 1000 / N, OUT = 0.996 * MID;
const RUNS = [0, 6, 12, 18, 25], GAPS = [34, 44, 56, 70];

/** How far every cell is from the nearest line, in floor units (two sweeps, near enough). */
export function distances(wall, n = N) {
  const d = new Float32Array(n * n).fill(1e6), c = 1000 / n, s = c * Math.SQRT2; for (let i = 0; i < d.length; i++) if (wall[i]) d[i] = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; if (x) d[i] = Math.min(d[i], d[i - 1] + c); if (y) { d[i] = Math.min(d[i], d[i - n] + c); if (x) d[i] = Math.min(d[i], d[i - n - 1] + s); if (x < n - 1) d[i] = Math.min(d[i], d[i - n + 1] + s); } }
  for (let y = n - 1; y >= 0; y--) for (let x = n - 1; x >= 0; x--) { const i = y * n + x; if (x < n - 1) d[i] = Math.min(d[i], d[i + 1] + c); if (y < n - 1) { d[i] = Math.min(d[i], d[i + n] + c); if (x < n - 1) d[i] = Math.min(d[i], d[i + n + 1] + s); if (x) d[i] = Math.min(d[i], d[i + n - 1] + s); } }
  return d;
}
const outside = (i, n) => { const x = (i % n + .5) * 1000 / n - MID, y = (Math.floor(i / n) + .5) * 1000 / n - MID; return Math.hypot(x, y) > OUT; };
/** Everything the powder reaches from one cell, never coming closer to a line than `keep`. */
function spread(d, from, keep, n) {
  const seen = new Uint8Array(n * n), queue = new Int32Array(n * n); let a = 0, b = 0; queue[b++] = from; seen[from] = 1;
  while (a < b) { const i = queue[a++], x = i % n; if (outside(i, n)) return { leak: i, seen, count: b }; for (const j of [x ? i - 1 : -1, x < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < d.length && !seen[j] && d[j] > keep) { seen[j] = 1; queue[b++] = j; } }
  return { leak: -1, seen, count: b };
}
/** The nearest open cell to where she touched, far enough from a line to stand on. */
function stand(d, x, y, keep, n) {
  const cx = Math.floor(x / 1000 * n), cy = Math.floor(y / 1000 * n); let best = -1, near = Infinity;
  for (let r = 0; r <= n * .055 && best < 0; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const px = cx + dx, py = cy + dy; if (px < 0 || py < 0 || px >= n || py >= n) continue; const i = py * n + px, q = Math.hypot(dx, dy); if (d[i] > keep && q < near && (!keep || clear(d, cx, cy, px, py, n))) { best = i; near = q; } }
  return best;
}
/** Nothing between the two: the powder starts on her side of the line. */
function clear(d, x0, y0, x1, y1, n) { const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); if (d[y0 * n + x0] === 0) return true; for (let i = 1; i < steps; i++) if (d[Math.round(y0 + (y1 - y0) * i / steps) * n + Math.round(x0 + (x1 - x0) * i / steps)] === 0) return false; return true; }

/** The edge of a set of cells as loops of points; holes come as loops of their own. */
export function edges(cells, n = N) {
  const next = new Map(), c = 1000 / n, has = (x, y) => x >= 0 && y >= 0 && x < n && y < n && cells[y * n + x], add = (x0, y0, x1, y1) => { const k = y0 * (n + 1) + x0; (next.get(k) || next.set(k, []).get(k)).push(y1 * (n + 1) + x1); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (cells[y * n + x]) { if (!has(x, y - 1)) add(x, y, x + 1, y); if (!has(x + 1, y)) add(x + 1, y, x + 1, y + 1); if (!has(x, y + 1)) add(x + 1, y + 1, x, y + 1); if (!has(x - 1, y)) add(x, y + 1, x, y); }
  const loops = []; for (const start of next.keys()) while (next.get(start)?.length) { const loop = [start]; let at = start; for (;;) { const to = next.get(at)?.pop(); if (to == null) break; loop.push(to); at = to; if (at === start) break; } loops.push(loop.map(k => [(k % (n + 1)) * c, Math.floor(k / (n + 1)) * c])); }
  return loops.map(l => thin(l, 3, 240).map(q => [Math.round(q[0]), Math.round(q[1])])).filter(l => l.length > 3 && areaOf(l) > 90).sort((a, b) => areaOf(b) - areaOf(a)).slice(0, 40);
}

/**
 * What happens if she pours at x, y?
 *   { closed: true, loops, area, whole }  it fills this; `whole` when it runs all the way round
 *   { gap, ends: [a, b], path }           it runs out here
 *   {}                                     open floor
 * Powder is tried first as fine as it is, then as if it were thicker and thicker: a shape
 * that only holds thick powder has a gap just that wide.
 */
export function pourAt(wall, x, y, fold, n = N) {
  const d = distances(wall, n), full = Math.PI * OUT * OUT / (CELL * CELL) * (n / N) ** 2; let before = null, whole = null;
  for (const keep of [...RUNS, ...GAPS]) {
    const from = stand(d, x, y, keep, n); if (from < 0) break; const s = spread(d, from, keep, n), small = keep <= RUNS.at(-1);
    if (s.leak >= 0) { before = keep; continue; }
    if (round(s.seen, x, y, fold, n)) { if (small && s.count > 6) whole ||= { ...s, keep }; before = keep; continue; }
    // A narrow place in a band that goes all the way round is not a gap: a gap is narrower than the room behind it.
    let room = 0; for (let i = 0; i < d.length; i++) if (s.seen[i] && d[i] > room) room = d[i]; if ((whole || !small) && room < keep * (whole ? 1.25 : 1.08)) { before = keep; continue; }
    if (small) return s.count > 6 ? { ...settle(d, s.seen, keep, n, x, y, fold) } : {};
    if (s.count > full * .3 || before == null) return {}; const out = follow(d, s.seen, x, y, before, keep, n), ends = out && sides(wall, out.gap, n); if (ends) return { ...out, ends }; return {};
  }
  return whole ? { ...settle(d, whole.seen, whole.keep, n, x, y, fold) } : {};
}
/** The way out: from her finger, through the narrowest place, to the next open one. */
function follow(d, inside, x, y, before, keep, n) {
  const start = stand(d, x, y, before, n); if (start < 0) return null; const back = new Int32Array(n * n).fill(-2), queue = new Int32Array(n * n); let a = 0, b = 0, end = -1; queue[b++] = start; back[start] = -1;
  while (a < b && end < 0) { const i = queue[a++], cx = i % n; if (outside(i, n) || (d[i] > keep && !inside[i])) { end = i; break; } for (const j of [cx ? i - 1 : -1, cx < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < d.length && back[j] === -2 && d[j] > before) { back[j] = i; queue[b++] = j; } }
  if (end < 0) return null; const cells = []; for (let i = end; i >= 0; i = back[i]) cells.push(i); cells.reverse(); const at = i => ({ x: (i % n + .5) * 1000 / n, y: (Math.floor(i / n) + .5) * 1000 / n });
  let left = 0; cells.forEach((i, k) => { if (inside[i]) left = k; }); let tight = Math.min(left + 1, cells.length - 1); for (let k = tight; k < cells.length; k++) if (d[cells[k]] < d[cells[tight]]) tight = k;
  return { gap: at(cells[tight]), path: cells.slice(0, Math.min(cells.length, tight + Math.round(n * .09))).filter((_, k) => k % 3 === 0).map(at) };
}
/** Powder settles right up to the lines and a little under them, and stops half way through a small gap. */
function settle(d, inside, keep, n, x, y, fold) {
  const mark = new Uint8Array(n * n), queue = new Int32Array(n * n); let a = 0, b = 0; for (let i = 0; i < d.length; i++) if (inside[i]) { mark[i] = 1; queue[b++] = i; }
  if (keep) for (let i = 0; i < d.length; i++) if (!mark[i] && d[i] > keep) { mark[i] = 2; queue[b++] = i; }
  while (a < b) { const i = queue[a++], cx = i % n; for (const j of [cx ? i - 1 : -1, cx < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < d.length && !mark[j] && d[j] > 0) { mark[j] = mark[i]; queue[b++] = j; } }
  let area = 0; for (let i = 0; i < mark.length; i++) { mark[i] = mark[i] === 1 ? 1 : 0; area += mark[i]; } let grown = mark; for (let k = 0; k < 2; k++) { const more = grown.slice(); for (let i = n; i < more.length - n; i++) if (!grown[i] && d[i] === 0 && (grown[i - 1] || grown[i + 1] || grown[i - n] || grown[i + n])) more[i] = 1; grown = more; }
  const loops = edges(grown, n); return { closed: loops.length > 0, loops, area: area * (1000 / n) ** 2, whole: round(grown, x, y, fold, n), cells: grown }; // a speck too small to fill is open floor
}
/** Does it run on into the next slice? Then it is one place, not one in every slice. */
function round(cells, x, y, fold, n) { const t = TAU / fold, px = x - MID, py = y - MID, rx = MID + px * Math.cos(t) - py * Math.sin(t), ry = MID + px * Math.sin(t) + py * Math.cos(t); for (let dy = -4; dy <= 4; dy += 2) for (let dx = -4; dx <= 4; dx += 2) if (cells[(Math.floor(ry / 1000 * n) + dy) * n + Math.floor(rx / 1000 * n) + dx]) return true; return false; }
/** The two bits of line on either side of a gap. */
function sides(wall, gap, n) {
  let a = null, b = null; const reach = Math.ceil(95 / 1000 * n), gx = Math.floor(gap.x / 1000 * n), gy = Math.floor(gap.y / 1000 * n), spots = [];
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) { const x = gx + dx, y = gy + dy; if (x >= 0 && y >= 0 && x < n && y < n && wall[y * n + x]) spots.push([Math.hypot(dx, dy), dx, dy]); }
  spots.sort((p, q) => p[0] - q[0]); a = spots[0]; if (a) b = spots.find(s => s[1] * a[1] + s[2] * a[2] < -.35 * s[0] * a[0]); return a && b ? [a, b].map(s => ({ x: gap.x + s[1] * 1000 / n, y: gap.y + s[2] * 1000 / n })) : null;
}
export const inCells = (cells, x, y, n = N) => !!cells[Math.floor(y / 1000 * n) * n + Math.floor(x / 1000 * n)];
