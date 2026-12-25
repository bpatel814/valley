// light.js - how much of Bear's way does what she drew light up? Pure.
//
//   * all ink glows, and lights a little way around itself
//   * a closed shape is a lamp: the bigger it is, the further it shines
//   * a scribble is too much at once: it flickers and flies apart
//   * Bear walks where the floor is lit, and stops where it is not
// Space: gap units, y down, 0 is the floor. His way runs from `from` to `to`.
import { evenly, readLine, inkLength } from './way.js';

export const LIGHT = Object.freeze({ line: .2, lamp: .16, grow: 1.5, most: .62, close: .3, floor: -.1, step: .02, blink: .05 });

/** One line as a light: where it glows and how far. */
export function lamp(line, glow = LIGHT.line) {
  const read = readLine(line), pts = read.pts, length = inkLength(pts);
  if (read.tap || pts.length < 2) return { ...read, reach: 0, lamp: false, at: [] };
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), size = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  // Ends that meet, roughly: a three-year-old's circle rarely closes exactly.
  const open = Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]);
  const round = size > .07 && length > size * 2.2 && open < Math.max(.09, length * LIGHT.close * .6);
  const reach = round ? Math.min(LIGHT.most, LIGHT.lamp + size * LIGHT.grow) : glow;
  const middle = [(Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2];
  return { ...read, lamp: round, glow, reach, middle, size, at: round ? [middle, ...evenly(pts, .06)] : evenly(pts, .05) };
}

/** Is this place lit by any of them? */
export const lit = (lamps, x, y) => lamps.some(l => l.at.some((p, i) => Math.hypot(p[0] - x, p[1] - y) <= (l.lamp && i ? Math.min(l.reach, l.glow ?? LIGHT.line) : l.reach)));

/**
 *   kinds   per line: 'light' | 'knot' | 'tap'
 *   far     how far along his way the floor is lit without a break he would mind
 *   gap     the next dark stretch, [x0, x1], or null
 *   kind    'blank' | 'knot' | 'high' (it shines, but not on his floor) | 'dark' | 'lit'
 */
export function readLight(lines, { from = -.15, to = 1, door = .12, glow = LIGHT.line } = {}) {
  const lamps = (lines || []).map(line => lamp(line, glow)), kinds = lamps.map(l => l.tap ? 'tap' : l.knot ? 'knot' : 'light');
  const on = lamps.filter((_, i) => kinds[i] === 'light');
  let far = from, x = from;
  for (; x <= to + 1e-9; x += LIGHT.step) {
    if (x <= from + door || lit(on, x, LIGHT.floor)) { far = x; continue; }
    if (x - far > LIGHT.blink) break;
  }
  const through = far >= to - LIGHT.blink;
  let next = to;
  for (let n = far + LIGHT.step * 2; n <= to; n += LIGHT.step) if (lit(on, n, LIGHT.floor)) { next = n; break; }
  const base = { kinds, lamps, far: through ? to : far, gap: through ? null : [far, next] };
  if (!kinds.some(kind => kind !== 'tap')) return { ...base, kind: 'blank' };
  if (!on.length) return { ...base, kind: 'knot' };
  return { ...base, kind: through ? 'lit' : far <= from + door + LIGHT.step ? 'high' : 'dark' };
}
