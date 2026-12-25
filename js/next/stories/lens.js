// lens.js - can he see through what she drew? Pure.
// An eye with her line round it can. How round, how big, how wobbly is up to her. A line
// that only goes part of the way round leaves the gap to show; an eye scribbled over is dark.
import { evenly } from '../draw/way.js';
export const LENS = Object.freeze({ bins: 24, near: .035, far: .30, enough: .76, inner: .045, dark: .34, slats: 2 });
/** For one eye: { round: share of the way round, open: [angle, angle] biggest gap, dark, r } */
export function readEye(lines, eye) {
  const bins = new Array(LENS.bins).fill(Infinity); let inside = 0, slats = 0;
  for (const line of lines) { let across = 0; for (const [x, y] of evenly(line, .008)) {
    const d = Math.hypot(x - eye[0], y - eye[1]); if (d < LENS.inner) { inside += .008; across += .008; } else { if (across > .04) slats++; across = 0; } if (d < LENS.near || d > LENS.far) continue;
    const a = Math.floor(((Math.atan2(y - eye[1], x - eye[0]) / (Math.PI * 2) + 1) % 1) * LENS.bins); bins[a] = Math.min(bins[a], d);
  } if (across > .04) slats++; }
  const shut = inside >= LENS.dark || slats >= LENS.slats;       // one bar he looks past; a whole blind he cannot
  const has = bins.map(d => d < Infinity), round = has.filter(Boolean).length / LENS.bins; let best = [0, 0];
  if (round < 1) for (let i = 0; i < LENS.bins; i++) { let n = 0; while (n < LENS.bins && !has[(i + n) % LENS.bins]) n++; if (n > best[1]) best = [i, n]; }
  const seen = bins.filter(d => d < Infinity), r = seen.length ? seen.reduce((a, b) => a + b, 0) / seen.length : .1;
  return { round, clear: round >= LENS.enough && !shut, dark: shut, gap: best[1] ? [best[0] / LENS.bins * Math.PI * 2, (best[0] + best[1]) / LENS.bins * Math.PI * 2] : null, r, edge: bins };
}
/** Any line near an eye at all? */
export const touched = (lines, eye) => lines.some(line => line.some(p => Math.hypot(p[0] - eye[0], p[1] - eye[1]) < LENS.far));
