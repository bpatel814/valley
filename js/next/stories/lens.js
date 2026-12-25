// lens.js - can he see through what she drew? Pure.
// An eye with her line round it can. How round, how big, how wobbly is up to her. A line
// that only goes part of the way round leaves the gap to show; an eye scribbled over is dark.
import { evenly } from '../draw/way.js';
/** She draws round the eye she sees, and that is rarely its exact middle: so any spot in it will do. */
const SPOTS = [[0, 0], [0, .04], [0, .02], [0, -.03], [0, .065], [-.03, 0], [.03, 0], [-.03, .04], [.03, .04], [-.05, .02], [.05, .02], [0, .09]];
export const LENS = Object.freeze({ bins: 24, near: .035, far: .30, enough: .76, inner: .045, dark: .34, slats: 2 });
export function readEye(lines, eye) {
  const main = readAt(lines, eye); if (main.clear || (main.dark && main.ink > 1.5)) return main;   // that much ink on it is a scribble, not a small neat ring
  for (const [dx, dy] of SPOTS) { const q = readAt(lines, [eye[0] + dx, eye[1] + dy], true); if (q.clear && Math.min(...q.edge) > q.r * .3) return { ...q, off: [dx, dy] }; }
  return main;
}
/** For one eye: { round: share of the way round, open: [angle, angle] biggest gap, dark, r } */
function readAt(lines, eye, spot = false) {
  const near = spot ? .014 : LENS.near, inner = spot ? .016 : LENS.inner, bins = new Array(LENS.bins).fill(Infinity); let inside = 0, slats = 0, ink = 0;
  for (const line of lines) { let across = 0; for (const [x, y] of evenly(line, .008)) {
    const d = Math.hypot(x - eye[0], y - eye[1]); if (d < inner) { inside += .008; across += .008; } else { if (across > .04) slats++; across = 0; } if (d < near || d > LENS.far) continue; ink += .008;
    const a = Math.floor(((Math.atan2(y - eye[1], x - eye[0]) / (Math.PI * 2) + 1) % 1) * LENS.bins); bins[a] = Math.min(bins[a], d);
  } if (across > .04) slats++; }
  const shut = spot ? inside > .05 : inside >= LENS.dark || slats >= LENS.slats;       // one bar he looks past; a whole blind he cannot
  const has = bins.map(d => d < Infinity), round = has.filter(Boolean).length / LENS.bins; let best = [0, 0];
  if (round < 1) for (let i = 0; i < LENS.bins; i++) { let n = 0; while (n < LENS.bins && !has[(i + n) % LENS.bins]) n++; if (n > best[1]) best = [i, n]; }
  const seen = bins.filter(d => d < Infinity), r = seen.length ? seen.reduce((a, b) => a + b, 0) / seen.length : .1;
  return { round, clear: round >= (spot ? .84 : LENS.enough) && !shut, dark: shut, ink, gap: best[1] ? [best[0] / LENS.bins * Math.PI * 2, (best[0] + best[1]) / LENS.bins * Math.PI * 2] : null, r, edge: bins };
}
/** Any line near an eye at all? */
export const touched = (lines, eye) => lines.some(line => line.some(p => Math.hypot(p[0] - eye[0], p[1] - eye[1]) < LENS.far));

/* ---- the shape of the glasses he would like ---- */
/** A frame round (0, 0), its longest way out 1. */
export const SHAPES = Object.freeze({
  round: a => 1,
  square: a => .74 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))),
  triangle: a => { const q = ((a + Math.PI / 2) % (Math.PI * 2 / 3) + Math.PI * 2 / 3) % (Math.PI * 2 / 3) - Math.PI / 3; return .56 / Math.cos(q); },
});
/** Which of them is what she drew nearest to? Tried from a few middles: hers is never the exact one. */
export function shapeOf(points) {
  if (points.length < 8) return null; const N = 24, xs = points.map(p => p[0]), ys = points.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), size = (x1 - x0 + y1 - y0) / 4; let best = null;
  for (const [id, f] of Object.entries(SHAPES)) for (const ox of [-.15, 0, .15]) for (const oy of [-.1, 0, .1, .2, .3]) {
    const cx = (x0 + x1) / 2 + ox * size, cy = (y0 + y1) / 2 + oy * size, sum = new Array(N).fill(0), n = new Array(N).fill(0); for (const [x, y] of points) { const i = Math.floor(((Math.atan2(y - cy, x - cx) / (Math.PI * 2) + 1) % 1) * N) % N; sum[i] += Math.hypot(x - cx, y - cy); n[i]++; }
    const got = sum.map((q, i) => n[i] ? [q / n[i], f((i + .5) / N * Math.PI * 2)] : null).filter(Boolean); if (got.length < N * .7) continue;
    const m = got.reduce((q, g) => q + g[0], 0) / got.length, k = got.reduce((q, g) => q + g[1], 0) / got.length, off = Math.sqrt(got.reduce((q, g) => q + (g[0] / m - g[1] / k) ** 2, 0) / got.length); if (!best || off < best.off) best = { id, off };
  }
  return best?.id || null;
}
