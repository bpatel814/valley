// A square in the clearing, with the bed at (0, 0). One unit on both axes
// keeps a crooked join together when the glass turns. Only poses are saved.
// The cart is an append-only list: turning a stick never rewrites its ink.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const placed = pose => Number.isFinite(pose?.x) && Number.isFinite(pose?.y);
export const turn = pose => ({ ...pose, turn: ((pose.turn || 0) + 1) % 8 });

export function clearing(w, h) {
  const unit = Math.min(w, h), ground = h * .747;
  const page = ({ x, y }) => ({ x: w / 2 + x * unit, y: ground + y * unit });
  const field = ({ x, y }) => ({ x: (x - w / 2) / unit, y: (y - ground) / unit });
  const cart = { x: w * .157, y: h * .94 };
  const bear = { x: w * .839, y: h * .907 - .122 * unit };
  const load = { x: cart.x, y: cart.y - unit * .183 };
  const bed = page({ x: 0, y: -.048 });
  return { w, h, unit, ground, cart, bear, load, bed, field, page };
}

// One go, even with several strokes and repairs, is one piece. Centre it on
// its own ink, never the origin of the gap. A support can be at negative x.
export function piece(ink, id) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const line of ink) for (const [x, y] of line.p) {
    left = Math.min(x, left); right = Math.max(x, right);
    top = Math.min(y, top); bottom = Math.max(y, bottom);
  }
  if (!Number.isFinite(left)) return null;
  const w = right - left, h = bottom - top, size = Math.max(w, h, 1);
  const k = Math.min(clamp(size * .00053, .27, .485) / size, .544 / Math.hypot(w, h));
  const lines = ink.map(({ c, p }) => ({ c, p: p.map(([x, y]) =>
    [(x - left - w / 2) * k, (y - top - h / 2) * k]) }));
  return { id, lines };
}

// An empty cart (no misses) gets one fallen log. Keep it when real ink
// arrives next time, without pretending it was a drawing or a counted go.
export function pieces(sticks, places) {
  const list = sticks.map(({ ink }, i) => piece(ink, i)).filter(Boolean);
  if (!list.length || places.log) list.push({
    id: 'log', lines: [{ p: [[-.16, 0], [.16, 0]] }], log: true,
  });
  return list;
}

export function poseOf(item, places) {
  return places[item.id] ?? { turn: 0 };
}

// Even on a very full page the five sticks she is arranging stand out.
// Lifting an older stick brings it back to full colour, in the same place.
export const FOREGROUND = 5;
export function bringForward(front = [], id) {
  return [...front.filter(old => old !== id), id].slice(-FOREGROUND);
}

export function rotate(item, pose) {
  const a = (pose.turn || 0) * Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
  let rx = 0, ry = 0;
  const lines = item.lines.map(({ c, p }) => ({ c, p: p.map(([x, y]) => {
    const u = x * ca - y * sa, v = y * ca + x * sa;
    rx = Math.max(rx, Math.abs(u)); ry = Math.max(ry, Math.abs(v));
    return [u, v];
  }) }));
  const extra = item.log ? .099 : .018;
  return { ...item, lines, a, rx: rx + extra, ry: ry + extra };
}

// Store the actual drop. No spring, gravity, target holes or wrong answers.
// Only the outer edge of the clearing stops the ink going off the glass.
export function settle(shape, pose) {
  if (!placed(pose)) return pose;
  const { rx, ry } = shape;
  return { ...pose, x: clamp(pose.x, rx - .48, .48 - rx),
    y: clamp(pose.y, ry - .573, .033 - ry) };
}

export function position(L, shape, pose) {
  if (placed(pose)) return { ...L.page(pose), scale: L.unit };
  const scale = L.unit * Math.min(.73, .127 / shape.rx, .116 / shape.ry);
  return { ...L.load, scale };
}

// Distance to the *line* rather than its box. A finger inside a loop can
// still take another stick that crosses the window.
export function distance(shape, where, point) {
  const x = (point.x - where.x) / where.scale, y = (point.y - where.y) / where.scale;
  let best = Infinity;
  for (const { p } of shape.lines) {
    for (let i = 0; i < p.length; i++) {
      const [a, b] = p[i], [c, d] = p[i + 1] ?? p[i], u = c - a, v = d - b;
      const t = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v || 1), 0, 1);
      best = Math.min(best, (x - a - t * u) ** 2 + (y - b - t * v) ** 2);
    }
  }
  return Math.sqrt(best) * where.scale;
}

export function nearBed(L, point) {
  return Math.hypot((point.x - L.bed.x) / .222, (point.y - L.bed.y) / .196) < L.unit;
}

export function bedtime(L, point, placedAny, looked) {
  if (!nearBed(L, point)) return 'wait';
  return placedAny || looked ? 'sleep' : 'look';
}

// A wobble can lift a piece in the cart. Only carrying it away places it.
// Once it's on the page she can still make a tiny adjustment.
export function carried(L, dx, dy) {
  return Math.hypot(dx, dy) >= clamp(L.unit * .052, 24, 44);
}

// The top of the cloth rests against the upper edge of HER sticks. Read
// segments too, since a perfectly straight bridge can have just two points.
// Only a mark above the pillow can hold a roof. A garden fence, a stick on
// the grass, or two ends with empty air between them don't make one.
export const SPAN = .464;
export const BED_WIDTH = .268;
export function hem(built) {
  const n = 160, step = SPAN / n, heights = Array(n + 1).fill(0);
  const raise = (i, h) => { heights[i] = Math.max(heights[i], h); };
  for (const { shape, pose } of built) {
    for (const { p } of shape.lines) for (let j = 0; j < p.length; j++) {
      const [x, y] = p[j], [u, v] = p[j + 1] ?? p[j];
      const a = Math.round((pose.x + x) / step + n / 2);
      const b = Math.round((pose.x + u) / step + n / 2);
      for (let i = Math.max(0, Math.min(a, b)); i <= Math.min(n, Math.max(a, b)); i++) {
        const top = a === b ? Math.min(y, v) : y + (v - y) * (i - a) / (b - a);
        raise(i, -(pose.y + top));
      }
    }
  }
  if (!heights.some((h, i) => Math.abs(i - n / 2) * step <= BED_WIDTH / 2 && h >= .18)) return null;
  // Slope down from each support, relaxing as the fabric nears the grass.
  const fall = h => h - step * Math.min(.72, h * 4);
  for (let i = 1; i <= n; i++) raise(i, fall(heights[i - 1]));
  for (let i = n - 1; i >= 0; i--) raise(i, fall(heights[i + 1]));
  return heights;
}
