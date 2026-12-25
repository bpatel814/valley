// paths.js - the six stretches of one caterpillar's day, as lines a hand can learn.
// Pure data. A stretch is 100 wide; y 52 is the ground (he walks on it between them), up is
// smaller. `leaves` are where along the line he eats, 0..1. Three in each: with the two he
// is born with that makes twenty of him at the end, and she can count to twenty.
export const GROUND = 52, PITCH = 106.4, STEP = 1;
// He stands a little way in, so all of his face shows and her finger has room beside it.
export const START = 9, WIDE = 0.915;

const line = (...points) => points.map(([x, y]) => ({ x, y }));
const wave = (from, to, f) => Array.from({ length: 241 }, (_, i) => { const u = i / 240; return { x: from + (to - from) * u, y: f(u) }; });
const soft = u => u * u * (3 - 2 * u);
/** Evenly spaced along the line, so "how far has he got" is an index. */
export function evenly(points, step = STEP) {
  const out = [{ ...points[0] }]; let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], d = Math.hypot(b.x - a.x, b.y - a.y); if (!d) continue;
    let at = step - carry; for (; at <= d; at += step) out.push({ x: a.x + (b.x - a.x) * at / d, y: a.y + (b.y - a.y) * at / d });
    carry = d - (at - step);
  }
  const end = points.at(-1), last = out.at(-1); if (Math.hypot(end.x - last.x, end.y - last.y) > 0.2) out.push({ ...end });
  return out;
}

const hills = wave(3, 97, u => GROUND - 34 * Math.sin(Math.PI * Math.min(1, u * 2 % 1 || (u ? 1 : 0))) ** 0.9);
const waves = wave(3, 97, u => { const low = GROUND - 8 * soft(Math.min(1, u * 5)) * soft(Math.min(1, (1 - u) * 5)); return low - 13 + 13 * Math.cos(u * Math.PI * 8); });
const zigzag = line([3, 52], [17, 14], [31, 46], [45, 14], [59, 46], [73, 14], [97, 52]);
// Three loops, the way cursive e and l go round: up on the right, over the top, down on the left.
const loops = (() => {
  const out = line([3, 52], [9, 52]), n = 180, a = 26 / (Math.PI * 2);
  for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 6; out.push({ x: 11 + a * t + 12 * Math.sin(t), y: 49 - 18 * (1 - Math.cos(t)) }); }
  return [...out, ...line([97, 52])];
})();
// In along the ground and round, and round: the shell of somebody who is asleep.
const spiral = (() => {
  const cx = 55, cy = 28, out = line([3, 52], [26, 53]), n = 200;
  for (let i = 0; i <= n; i++) { const u = i / n, r = 25.5 - 19 * u, t = Math.PI / 2 - u * Math.PI * 3.6; out.push({ x: cx + r * 1.05 * Math.cos(t), y: cy + r * Math.sin(t) }); }
  return out;
})();
const stairs = line([3, 52], [27, 52], [27, 33], [53, 33], [53, 14], [82, 14]);

/** Where the dots go when only dots are shown: one in every corner, and even steps between them, so
 * that they still look like one line. */
export function dotsOf(points, apart = 5.6) {
  const turn = i => { const a = points[Math.max(0, i - 3)], b = points[i], c = points[Math.min(points.length - 1, i + 3)], x = Math.hypot(b.x - a.x, b.y - a.y), y = Math.hypot(c.x - b.x, c.y - b.y); return x && y ? 1 - ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y)) / x / y : 0; };
  const at = [0]; for (let i = 3; i < points.length - 3; i++) { const t = turn(i); if (t > 0.6 && i - at.at(-1) > 5 && t >= turn(i - 1) && t >= turn(i + 1)) at.push(i); } at.push(points.length - 1);
  const out = []; for (let k = 0; k + 1 < at.length; k++) { const n = Math.max(1, Math.round((at[k + 1] - at[k]) / apart)); for (let j = 0; j < n; j++) out.push(Math.round(at[k] + (at[k + 1] - at[k]) * j / n)); }
  out.push(points.length - 1); return out;
}

/** In the order he meets them. `reach` narrows what counts where the line lies close to itself
 * or a straight slope would do instead of the corners. */
export const LEGS = Object.freeze([
  { id: 'hills', line: hills, leaves: [0.26, 0.52, 0.77] },
  { id: 'waves', line: waves, leaves: [0.2, 0.5, 0.8] },
  { id: 'zigzag', line: zigzag, leaves: [0.17, 0.5, 0.83] },
  { id: 'loops', line: loops, leaves: [0.21, 0.5, 0.79] },
  { id: 'spiral', line: spiral, leaves: [0.32, 0.6, 0.85], reach: 0.62 },
  { id: 'stairs', line: stairs, leaves: [0.2, 0.52, 0.84], reach: 0.7, food: 'apple' },
].map(({ line: way, ...l }) => { const points = evenly(way.map(p => ({ x: START + (p.x - 3) * WIDE, y: p.y }))); return Object.freeze({ ...l, points: Object.freeze(points), food: l.food || 'leaf', dots: Object.freeze(dotsOf(points)), spots: Object.freeze(l.leaves.map(u => { const w = Math.round(u * (points.length - 1)); return Object.freeze({ w, x: points[w].x, y: points[w].y }); })) }); }));

/** Her own way: no line to follow at all. He is here, the flower is there, and three leaves
 * hang where nobody has to go. From her third day one stretch is hers: over the pond, or
 * past Chellar, turn about. */
const OWN = [[[30, 12], [52, 36], [74, 6]], [[26, 34], [50, 8], [76, 30]], [[38, 20], [60, 4], [84, 24]]];
export const ownWay = count => { const at = count % 2 ? 2 : 1; return Object.freeze({ id: 'mine', free: true, over: at === 1 ? 'pond' : 'cat', food: 'leaf', points: Object.freeze([{ x: START, y: GROUND }, { x: 95, y: GROUND }]), spots: Object.freeze(OWN[count % OWN.length].map(([x, y]) => Object.freeze({ x, y }))) }); };
/** One way he could go where none is drawn: over a hill, over two, up and round. `n` says which. */
export function someWay(from, end, n = 0) {
  const kind = n % 3, wide = end.x - from.x, out = [];
  for (let i = 0; i <= 70; i++) { const u = i / 70, base = from.y + (end.y - from.y) * u, x = from.x + wide * u; out.push(kind === 1 ? { x, y: base - 28 * Math.sin(Math.PI * u) } : kind === 2 ? { x, y: base - 20 * Math.abs(Math.sin(Math.PI * 2 * u)) } : { x: x + (u > 0.35 && u < 0.65 ? 8 * Math.sin((u - 0.35) / 0.3 * Math.PI * 2) : 0), y: base - 22 * Math.sin(Math.PI * u) - (u > 0.35 && u < 0.65 ? 7 * (1 - Math.cos((u - 0.35) / 0.3 * Math.PI * 2)) : 0) }); }
  return evenly(out);
}
/** The six stretches of her `count + 1`th day. */
export const dayOf = (count = 0) => count < 2 ? LEGS : LEGS.map((l, i) => i === (count % 2 ? 2 : 1) ? ownWay(count) : l);
export default LEGS;
