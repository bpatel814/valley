// A rangoli, worked out in numbers. No page needed.
// The floor is a round of 1000 x 1000 with its middle at 500,500. Whatever she draws is
// repeated `fold` times round the middle. Ba starts a pattern the real way, with dots;
// she joins them. Every few rangolis Ba leaves out more dots, and later there are none.
export const MID = 500, RIM = 486, TAU = Math.PI * 2;

/** One petal of each pattern. [how far out 0..1, how far across the slice -1..1] */
export const SHAPES = Object.freeze({
  petal: [[0, 0], [.32, -.56], [.68, -.6], [1, 0], [.68, .6], [.32, .56], [0, 0]],
  arch: [[0, -1], [.6, -.72], [1, 0], [.6, .72], [0, 1]],
  wave: [[0, -1], [.24, -.62], [.76, -.38], [1, 0], [.76, .38], [.24, .62], [0, 1]],
  curl: [[.06, -1], [.12, -.45], [.42, .2], [.8, .34], [1, 0], [.8, -.34], [.42, -.2], [.12, .45], [.06, 1]],
  heart: [[0, 0], [.55, -.62], [.94, -.5], [.76, 0], [.94, .5], [.55, .62], [0, 0]],
  mango: [[1, .78], [.94, .1], [.7, -.46], [.32, -.62], [.02, -.1], [.2, .5], [.52, .52], [.76, .4], [1, .78]],
  snail: [[.52, .04], [.66, -.16], [.48, -.36], [.24, -.04], [.44, .44], [.88, .32], [.98, -.24], [.72, -.72], [.2, -.8]],
  point: [[0, -1], [.5, -.5], [1, 0], [.5, .5], [0, 1]],
});

/** What Ba lays out, ring by ring: [shape, from, to, in the gaps?, how wide]. */
export const PATTERNS = Object.freeze([
  { fold: 8, rings: [['petal', 62, 262, 0, 1.2], ['arch', 218, 338, 0, 1], ['petal', 318, 470, 1, .86]] },
  { fold: 6, rings: [['heart', 58, 268, 0, 1], ['curl', 262, 396, 0, 1], ['petal', 292, 474, 1, .7]] },
  { fold: 10, rings: [['petal', 74, 236, 0, 1.3], ['wave', 236, 326, 0, 1], ['mango', 336, 478, 0, 1.15]] },
  { fold: 8, rings: [['mango', 62, 270, 0, 1.15], ['curl', 276, 384, 0, 1], ['heart', 322, 480, 1, .92]] },
  { fold: 6, rings: [['snail', 60, 280, 0, .95], ['arch', 246, 366, 1, 1], ['snail', 352, 480, 0, .72]] },
  { fold: 12, rings: [['petal', 96, 236, 0, 1.4], ['point', 214, 306, 1, 1], ['wave', 306, 384, 0, 1], ['petal', 340, 480, 1, 1.05]] },
].map(p => Object.freeze(p)));

const point = (r, a) => ({ x: MID + Math.cos(a) * r, y: MID + Math.sin(a) * r });
/** She works in the slice nearest to her: straight down from the middle. */
export const NEAR = Math.PI / 2;

/** The dots of one ring in the slice nearest to her, in the order a hand would join them. */
export function ringDots([shape, from, to, gap = 0, wide = 1], fold) {
  const half = Math.PI / fold;
  return SHAPES[shape].map(([u, v]) => point(from + (to - from) * u, NEAR + (gap ? half : 0) + v * half * (Math.abs(v) === 1 && RUNS.includes(shape) ? 1 : wide)));
}

/** Fewer dots as she grows: all of them, then every other one, then only where it begins and turns. */
export function dotsShown(dots, rung) {
  const last = dots.length - 1, keep = i => rung < 2 || i === 0 || i === last || (rung < 4 ? i % 2 === 0 : i === Math.floor(last / 2));
  return dots.map((d, i) => ({ ...d, i })).filter(d => keep(d.i));
}

export function turn(p, k, fold) {
  const a = k * TAU / fold, c = Math.cos(a), s = Math.sin(a), x = p.x - MID, y = p.y - MID;
  return { x: MID + x * c - y * s, y: MID + x * s + y * c };
}
/** Is this point on that dot, in whichever slice she is drawing? */
export function onDot(p, dot, fold, reach = 36) {
  for (let k = 0; k < fold; k++) { const d = turn(dot, k, fold); if (Math.hypot(p.x - d.x, p.y - d.y) <= reach) return true; }
  return false;
}

/** A smooth way through the dots, for the spark that shows how. */
export function pathThrough(dots, steps = 12, fold = 0) {
  if (dots.length < 2) return dots.slice();
  const closed = Math.hypot(dots[0].x - dots.at(-1).x, dots[0].y - dots.at(-1).y) < 2, at = i => closed ? dots[(i + dots.length - 1) % (dots.length - 1)] : dots[Math.max(0, Math.min(dots.length - 1, i))], out = [];
  for (let i = 0; i < dots.length - 1; i++) {
    // A line that runs on into the next slice keeps going the same way there.
    const [a, b, c, d] = [closed && i === 0 ? dots[0] : !closed && fold && i === 0 ? turn(dots.at(-2), -1, fold) : at(i - 1), at(i), dots[i + 1], closed && i === dots.length - 2 ? dots.at(-1) : !closed && fold && i === dots.length - 2 ? turn(dots[1], 1, fold) : at(i + 2)];
    for (let s = 0; s < steps; s++) { const t = s / steps, t2 = t * t, t3 = t2 * t, m = k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3); out.push({ x: m('x'), y: m('y') }); }
  }
  out.push({ ...dots.at(-1) }); return out;
}

/** Which rangoli today. From the third on, every other one is hers from nothing. */
export function nextPattern(made) {
  if (made >= 2 && made % 2 === 0) return { own: true, n: 0, fold: [8, 6, 10, 12][(made / 2 - 1) % 4], rings: [] };
  const i = made < 2 ? made : 2 + ((made - 3) / 2) % (PATTERNS.length - 2);
  return { ...PATTERNS[i], n: i, own: false };
}
/** A ring for her own rangoli, when she asks Ba: it starts where her drawing ends. */
export function ringOnAsk(reach, asked) {
  const from = Math.max(64, Math.min(372, reach - 8)), shapes = ['petal', 'curl', 'mango', 'arch', 'heart', 'wave', 'snail', 'point'];
  return [shapes[asked % shapes.length], from, Math.min(RIM - 8, from + (from < 200 ? 190 : 112)), asked % 2, 1];
}

/** What Chellar does about it. He goes through the first one. After that he has learned, sort of. */
export function catPlan(finished, last = '') {
  if (finished <= 1) return 'through';
  const ways = ['leap', 'nap', 'through'].filter(w => w !== last);
  return ways[finished % ways.length];
}
/** Shapes that run all the way round in one line. */
export const RUNS = Object.freeze(['arch', 'wave', 'curl', 'point']);
export const ringRuns = ring => RUNS.includes(ring[0]);
