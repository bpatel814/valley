// stars.js - somewhere to ride to. Pure: no page, no clock, no saves.
//
// Stars hang over the paper in a shape: one, then two, then a hill of three, a dip, a zigzag, a
// loop. The shapes are the ones that make a good ride, so whatever line she draws through them
// takes her friend up and over, down and up again, or right round upside down. A whole shape with
// one line and the next one is bigger. That is what she gets better at: looking where the line has
// to go, and taking it there in one go.
//
// They are never part of her picture. If she paints something else they drift away and leave her be.

/** [across, down], 0..1 of the paper, in the order the hand shows them. Two or more ways of each. */
export const SHAPES = Object.freeze([
  { id: 'one', ways: [[[.7, .44]], [[.58, .4]], [[.82, .5]]] },
  { id: 'two', ways: [[[.42, .58], [.7, .38]], [[.36, .34], [.66, .56]]] },
  { id: 'hill', ways: [[[.3, .6], [.5, .34], [.7, .6]], [[.36, .5], [.56, .28], [.78, .52]]] },
  { id: 'dip', ways: [[[.24, .32], [.5, .66], [.76, .32]], [[.3, .24], [.5, .56], [.8, .44]]] },
  { id: 'zigzag', ways: [[[.22, .62], [.4, .3], [.6, .62], [.8, .3]], [[.2, .3], [.4, .62], [.6, .3], [.8, .62]]] },
  { id: 'loop', ways: [[[.2, .5], [.46, .7], [.64, .52], [.5, .3], [.36, .5], [.6, .74]]] },
  { id: 'waves', ways: [[[.16, .56], [.3, .32], [.44, .56], [.58, .32], [.72, .56], [.86, .32]]] },
  { id: 'loops', ways: [[[.18, .62], [.36, .62], [.42, .36], [.28, .36], [.5, .66], [.72, .62], [.76, .36], [.62, .36], [.84, .64]]] },
].map(s => Object.freeze({ ...s, ways: Object.freeze(s.ways) })));
export const TOP = SHAPES.length - 1;
/** How near her line, or whoever rides it, has to come. Times the paper's own size. */
export const NEAR = 46, REACH = 66;
/** Lines that touch no star before they go and leave her to her picture. */
export const ELSEWHERE = 2;

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Every point of a track; a dot is one. */
const spots = track => track.dot ? [[track.x, track.y]] : track.xs.map((x, i) => [x, track.ys[i]]);

/**
 * Where the stars of one shape hang: every way of it, both ways round, and whichever lies least
 * on what is already on the paper. `from` is where her friend stands: the first star is a good
 * slope away from him, because straight up a wall is no ride.
 */
export function hang(level, { box, k = 1, from = [0, 0], tracks = [], avoid = [], last = '' } = {}) {
  const shape = SHAPES[Math.max(0, Math.min(TOP, level))], [l, t, r, b] = box, w = r - l, h = b - t, ink = [];
  for (const track of tracks) spots(track).forEach((p, i) => { if (i % 6 === 0) ink.push(p); });
  let best = null; shape.ways.forEach((way, n) => { for (const turned of [false, true]) {
    const stars = way.map(([x, y]) => [l + w * (turned ? 1 - x : x), t + h * y]), id = shape.id + n, across = Math.abs(stars[0][0] - from[0]) / w;
    const cost = ink.reduce((sum, p) => sum + (stars.some(s => far(s, p) < 52 * k) ? 1 : 0), 0) + (id === last ? 1000 : 0) + (stars.some(s => avoid.some(p => far(s, p) < 130 * k)) ? 300 : 0) + (across < .28 ? (.28 - across) * 60 : 0) + across * 4 + (stars.slice(1).some(s => beside(s, from, stars[0]) < 74 * k) ? 30 : 0) + n * .5;
    if (!best || cost < best.cost) best = { id, shape: shape.id, stars, cost };
  } });
  return best;
}
/** How far a star lies from the straight way to the first one: on it, she would have to come back for the rest. */
function beside(s, a, b) { const x = b[0] - a[0], y = b[1] - a[1], u = Math.max(0, Math.min(1, ((s[0] - a[0]) * x + (s[1] - a[1]) * y) / (x * x + y * y || 1))); return far(s, [a[0] + x * u, a[1] + y * u]); }
/** Which of them her line goes through. */
export function through(track, stars, k = 1) {
  if (!track) return []; const near = NEAR * k + (track.dot ? track.r : 0), pts = spots(track);
  return stars.flatMap((s, i) => pts.some(p => far(p, s) < near) ? [i] : []);
}
/** The next shape: a whole one with one line and it is bigger; many lines and it is the one before. */
export const nextLevel = (level, lines) => Math.max(0, Math.min(TOP, level + (lines <= 1 ? 1 : lines > 3 ? -1 : 0)));

/** A smooth line from him through all of them and a little further, for the hand to draw. */
export function wayThrough(from, stars, k = 1) {
  const end = stars.at(-1), before = stars.at(-2) || from, d = far(end, before) || 1, on = [end[0] + (end[0] - before[0]) / d * 40 * k, end[1] + (end[1] - before[1]) / d * 40 * k];
  const p = [from, ...stars, on], out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)], n = Math.max(6, Math.round(far(b, c) / (9 * k)));
    for (let j = 0; j < n; j++) { const u = j / n, u2 = u * u, u3 = u2 * u; out.push([0, 1].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * u + (2 * a[m] - 5 * b[m] + 4 * c[m] - e[m]) * u2 + (3 * b[m] - a[m] - 3 * c[m] + e[m]) * u3))); }
  }
  out.push(on); return out;
}
/** What is kept: how big her shapes are, how many she has done, what she did today (for the grown-ups'
 * page), and which lines on the paper were drawn to stars. */
export const STARS_SAVE = 'next:paint-stars:v1';
export const restoredStars = raw => { const n = v => Math.max(0, Number(v) | 0), s = raw && typeof raw === 'object' ? raw : {}; return { v: 1, level: Math.min(TOP, n(s.level)), shapes: n(s.shapes), log: { day: /^\d{4}-\d{2}-\d{2}$/.test(s.log?.day) ? s.log.day : '', rides: n(s.log?.rides), best: n(s.log?.best) }, lines: (Array.isArray(s.lines) ? s.lines : []).filter(id => typeof id === 'string').slice(-8) }; };
