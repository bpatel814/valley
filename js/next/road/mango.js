// Stop 7. Resolve a round mango against the segments she drew. A small
// fixed timestep keeps a falling fruit from jumping through a thin shelf.
import { readLine } from '../draw/way.js';

const WIDTH = 1.44;
const RADIUS = .03;
const DT = .002;
const GRAVITY = 1.7;
const DRAG = .06;
const BOUNCE = .18;
const KEEP = .97;
const LIMIT = 30000;
const REST_SPEED = .012;
const SHALLOW = .05;

export function orchard({ lap = 0, help = 0 } = {}) {
  const mirror = lap % 2 === 1;
  const x = n => mirror ? WIDTH - n : n;
  const reach = [1.22, 1.22, 1.24, 1.17, 1.26][lap % 5] - (help >= 4 ? .09 : 0);
  return {
    mirror, from: [x(.30), .25], floor: .80, radius: RADIUS,
    goal: { x: x(reach), y: .70, half: .16 },
  };
}

function rail(a, b) {
  const [x, y] = a, [u, v] = b;
  const dx = u - x, dy = v - y;
  return { x, y, dx, dy, high: dy > 0 ? a : b, low: dy > 0 ? b : a,
    square: dx * dx + dy * dy,
    left: Math.min(x, u) - RADIUS, right: Math.max(x, u) + RADIUS,
    top: Math.min(y, v) - RADIUS, bottom: Math.max(y, v) + RADIUS };
}

// Fit rails inside the crayon. Split at the biggest bend until the rails
// follow her ink to within half its width, even on a shelf and a slide
// drawn in one stroke. Keep tight turns and verticals as she made them.
function surface(points) {
  const result = [points[0]], pending = [points.length - 1];
  let start = 0;
  while (pending.length) {
    const end = pending.pop(), a = points[start], b = points[end];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if (Math.abs(dx) < .05) {
      while (start < end) result.push(points[++start]);
      continue;
    }
    let split = 0, max = .011;
    for (let i = start + 1; i < end; i++) {
      const t = (points[i][0] - a[0]) / dx;
      const offset = Math.abs(points[i][1] - a[1] - t * dy);
      if (t < 0 || t > 1) { split = i; break; }
      if (offset > max) { max = offset; split = i; }
    }
    if (split) pending.push(end, split);
    else {
      result.push(b);
      start = end;
    }
  }
  return result;
}

// A shelf that dips less than a crayon width is level. For a longer
// shallow line, look past the join: a small tilt into a steeper slide
// counts, even when that tilt alone would be hard to see.
function level(bar, bars) {
  const drop = Math.abs(bar.dy), span = Math.abs(bar.dx);
  if (span < .05 || drop > .1 * span) return false;
  if (drop <= .014) return true;
  if (drop > SHALLOW * span) return false;
  const [x, y] = bar.low, sign = Math.sign(bar.dx * bar.dy);
  return !bars.some(b => sign * b.dx * b.dy > 0 && Math.abs(b.dy) > SHALLOW * Math.abs(b.dx)
    && Math.hypot(x - b.high[0], y - b.high[1]) < 2 * RADIUS);
}

function contact(body, bar) {
  if (!bar.square || body.x < bar.left || body.x > bar.right || body.y < bar.top || body.y > bar.bottom) return false;
  // Closest point on the finite segment, including the rounded ends.
  const x = body.x - bar.x, y = body.y - bar.y;
  const t = Math.max(0, Math.min(1, (x * bar.dx + y * bar.dy) / bar.square));
  const dx = x - bar.dx * t, dy = y - bar.dy * t;
  const d = Math.hypot(dx, dy);
  if (!d || d >= RADIUS) return false;
  let nx = dx / d, ny = dy / d;
  // A near-vertical landing on a level shelf rocks in place. Keep the
  // actual contact height, rolled-in momentum and rounded ends.
  if (bar.level && t > 0 && t < 1 && ny < 0 && Math.abs(body.vx) < REST_SPEED) {
    nx = 0;
    ny = -1;
    body.vx = 0;
  }
  body.x += nx * (RADIUS - d);
  body.y += ny * (RADIUS - d);
  const into = body.vx * nx + body.vy * ny;
  if (into >= 0) return true;
  const speed = Math.hypot(body.vx, body.vy);
  const bounce = into < -.35 ? 1 + BOUNCE : 1;
  body.vx -= nx * into * bounce;
  body.vy -= ny * into * bounce;
  // Glancing over a wobble keeps almost all her speed. A real collision
  // (a wall or an end stop) still takes that speed out.
  const now = Math.hypot(body.vx, body.vy);
  if (now > .02 && -into < speed * .8 && now < speed * KEEP) {
    body.vx *= speed * KEEP / now;
    body.vy *= speed * KEEP / now;
  }
  return true;
}

export function roll(lines, state) {
  const { from, goal, floor, mirror } = orchard(state);
  const body = { x: from[0], y: from[1], vx: 0, vy: 0 };
  const path = [from];
  const start = Math.hypot(goal.x - body.x, goal.y - body.y);
  let closest = start, still = 0;
  function done(why, ms) {
    const at = [body.x, body.y];
    path.push(at);
    return {
      solved: !why, why, at, ms, path,
      trail: why === 'still' ? [at] : path,
      reach: why ? Math.min(.98, 1 - closest / start) : 1,
    };
  }
  const bars = [];
  for (const line of lines) {
    const r = readLine(line.p);
    if (r.knot || (r.back > 1.5 && r.length > 4 && r.size > .8)) {
      if (line === lines.at(-1)) return done('knot', 0);
      continue;
    }
    if (r.tap) continue;
    const points = surface(line.p);
    for (let i = 1; i < points.length; i++) bars.push(rail(points[i - 1], points[i]));
  }
  for (const bar of bars) bar.level = level(bar, bars);
  for (let ms = 2; ms <= LIMIT; ms += 2) {
    body.vy += GRAVITY * DT;
    body.vx *= 1 - DRAG * DT;
    body.vy *= 1 - DRAG * DT;
    body.x += body.vx * DT;
    body.y += body.vy * DT;
    let on = false;
    for (const bar of bars) if (contact(body, bar)) on = true;
    if (ms % 40 === 0) path.push([body.x, body.y]);
    const dx = body.x - goal.x, dy = body.y - goal.y;
    closest = Math.min(closest, Math.hypot(dx, dy));
    if (Math.abs(dx) < goal.half && dy > -.02 && dy < .09 && body.vy > -.05) return done('', ms);
    if (body.y > floor - RADIUS || body.x < 0 || body.x > WIDTH) {
      return done((mirror ? -dx : dx) < 0 ? 'short' : 'past', ms);
    }
    still = on && Math.hypot(body.vx, body.vy) < REST_SPEED ? still + 2 : 0;
    if (still > 500) return done('still', ms);
  }
  return done('rolling', LIMIT);
}
