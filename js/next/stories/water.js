// water.js - rain on what she drew. Pure: no canvas, no saves.
// A drop falls until it meets her line, runs down it whichever way is down, and falls again
// from the end. Where her line dips like a cup the water collects, and then it tips out.
import { evenly } from '../draw/way.js';

export const FULL = 16;                 // drops a dip holds before it tips
/** Her stroke as a roof: evenly spaced points, with what each dip is holding. */
export const roof = (points, c = '#e2463f') => ({ c, p: evenly(points, .012), pools: new Map() });
/** Which way is down from here: -1, 1, or 0 in a dip. Tiny bumps from a shaky hand are not dips. */
export function down(p, i) {
  const look = 5; let best = 0, low = p[i][1] + .0015;
  for (const way of [-1, 1]) { const j = Math.max(0, Math.min(p.length - 1, i + way * look)); if (j !== i && p[j][1] > low) { low = p[j][1]; best = way; } }
  return best;
}
/** The first of her lines that a drop falling from y0 to y1 at x would hit. */
export function meets(roofs, x, y0, y1, skip = null) {
  let hit = null;
  for (const r of roofs) for (let i = 1; i < r.p.length; i++) {
    const a = r.p[i - 1], b = r.p[i]; if (Math.min(a[0], b[0]) > x || Math.max(a[0], b[0]) < x) continue;
    const k = b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0]), y = a[1] + (b[1] - a[1]) * k;
    if (y >= y0 && y <= y1 && !(skip && skip === r && y - y0 < .02) && (!hit || y < hit.y)) hit = { r, i, y };
  }
  return hit;
}
/**
 * One drop, one step. Returns what happened: '' | 'land' (it met a line) | 'drip' (it left the
 * end) | 'pool' (it stayed in a dip) | 'tip' (the dip was full: everything in it comes down).
 */
export function step(d, roofs, dt) {
  if (d.on) {
    const { p } = d.on, way = down(p, d.i);
    if (!way) { if (d.i <= 5 || d.i >= p.length - 6) { return let_go(d); } const at = [...d.on.pools.keys()].find(k => Math.abs(k - d.i) < 12) ?? d.i, n = (d.on.pools.get(at) || 0) + (d.big ? 2 : 1); d.gone = true; d.on.pools.set(at, n); if (n < FULL) return 'pool'; d.on.pools.set(at, 0); d.x = p[at][0]; d.y = p[at][1]; return 'tip'; }
    d.walk = (d.walk || 0) + dt * .055; const n = Math.floor(d.walk); d.walk -= n; d.i += way * n; if (d.i <= 0 || d.i >= p.length - 1) { d.i = Math.max(0, Math.min(p.length - 1, d.i)); return let_go(d); }
    [d.x, d.y] = p[d.i]; return '';
  }
  const y0 = d.y; d.v = Math.min(1.7, d.v + dt * .0024); d.y += d.v * dt / 1000; d.x += (d.vx || 0) * dt / 1000;
  const hit = meets(roofs, d.x, y0, d.y, d.left); if (!hit) return ''; d.on = hit.r; d.i = hit.i; d.y = hit.y; d.left = null; return 'land';
}
function let_go(d) { const p = d.on.p[d.i]; d.x = p[0]; d.y = p[1] + .004; d.v = .25; d.vx = 0; d.left = d.on; d.on = null; return 'drip'; }
/** How much of someone this wide is under cover: 0 to 1. */
export function shelter(roofs, x, half, head) { let n = 0; const all = 13; for (let i = 0; i < all; i++) if (meets(roofs, x - half + half * 2 * i / (all - 1), -9, head)) n++; return n / all; }
