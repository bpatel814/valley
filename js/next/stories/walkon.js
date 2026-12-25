// walkon.js - somebody walks along the line she drew, feet on it all the way: slow up the
// steep parts, fast down them, upside down round a loop. Pure.
import { measure } from '../fire/hose.js';
import { evenly } from '../draw/way.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), STEP = .02;
/** { total, ms, loops, upside, at(k) } for k 0..1 of the time: x, y, angle to turn the painting, flip, up. */
export function walkOn(line, { pace = .85, least = 900, most = 5200 } = {}) {
  const road = measure(evenly(line, .012)), n = Math.max(1, Math.ceil(road.total / STEP)), spots = [], look = (d, a, b) => { const p = road.point(d + a), q = road.point(d + b); return Math.atan2(q[1] - p[1], q[0] - p[0]); };
  let flip = Math.cos(look(0, 0, .08)) < 0, ms = 0, turned = 0, was = null, loops = 0, corner = -1;
  for (let i = 0; i <= n; i++) {
    const d = road.total * i / n, h = road.total ? road.lean(d, .045) : 0;
    // A sharp corner turns him round; a slow bend carries him over onto his head.
    if (d > .05 && d < road.total - .05 && d - corner > .1 && Math.abs(wrap(look(d, 0, .05) - look(d, -.05, 0))) > 2.2) { flip = !flip; corner = d; was = null; }
    if (was !== null && d - corner > .06) { turned += wrap(h - was); if (Math.abs(turned) > 5.6) { loops++; turned -= Math.sign(turned) * Math.PI * 2; } } was = h;
    const near = corner >= 0 && d - corner < .07, h2 = near ? look(d, .02, .08) : h, angle = wrap(flip ? h2 - Math.PI : h2), up = -Math.sin(h2); spots.push({ d, ms, angle, flip, up }); if (i < n) ms += road.total / n / (pace * (up > 0 ? 1 - .5 * up : 1 - .9 * up)) * 1000;
  }
  const k = ms ? Math.min(most, Math.max(least, ms)) / ms : 1; for (const s of spots) s.ms *= k; ms = ms * k || least;
  const at = q => { const t = Math.min(1, Math.max(0, q)) * ms; let l = 0, r = spots.length - 1; while (l + 1 < r) { const m = (l + r) >> 1; if (spots[m].ms <= t) l = m; else r = m; } const a = spots[l], b = spots[r], f = b.ms > a.ms ? Math.min(1, (t - a.ms) / (b.ms - a.ms)) : 0, [x, y] = road.point(a.d + (b.d - a.d) * f); return { x, y, angle: a.flip === b.flip ? a.angle + wrap(b.angle - a.angle) * f : b.angle, flip: b.flip, up: b.up }; };
  return { total: road.total, ms, loops, upside: spots.some(s => Math.abs(s.angle) > 2.2), at, start: road.point(0), end: road.point(road.total) };
}
/** The hole in the wall closest to where her line stopped. */
export function nearestHole(p, holes) {
  let best = null, least = Infinity; for (const [id, [x0, y0, x1, y1]] of Object.entries(holes)) { const d = Math.hypot(Math.max(x0 - p[0], 0, p[0] - x1), Math.max(y0 - p[1], 0, p[1] - y1)); if (d < least) { least = d; best = id; } } return best;
}
