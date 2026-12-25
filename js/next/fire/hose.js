// hose.js - what the trunk she pulls does. Pure: no canvas, no clock, no saves.
//
//   * It always starts at the elephant. Wherever she begins to draw, the trunk goes there and follows.
//   * A bush is in the way. The trunk stops at it and waits; as soon as her hand has a clear way
//     from where it stopped, it comes along again. What she already has stays.
//   * Close is good enough. It is for the thing it reaches, or the thing it points at.
//
// Space: "yard units", 1 = the short side of the screen. Points are [x, y], y down.
export const HOSE = Object.freeze({ tap: .045, near: .17, side: .30, reach: .52, straight: .8, wide: 1.3, spill: .24, dip: .12, grip: .22 });
export const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const turnTo = (tip, dir, t) => { const a = Math.atan2(t.y - tip[1], t.x - tip[0]) - dir; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };

/** Which way it is pointing at its end: the last real bit of it, not the last twitch. */
export function heading(path, reach = .075) {
  if (path.length < 2) return 0; const tip = path.at(-1); let i = path.length - 1;
  while (i > 0 && far(path[i], tip) < reach) i--;
  const a = path[i]; return far(a, tip) < 1e-6 ? 0 : Math.atan2(tip[1] - a[1], tip[0] - a[0]);
}
/** How close the straight bit a-b comes to a point. */
export function clearance(a, b, p) { const dx = b[0] - a[0], dy = b[1] - a[1], n = dx * dx + dy * dy, k = n ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / n)) : 0; return far([a[0] + dx * k, a[1] + dy * k], p); }
/** The bush that stands between a and b, if one does. */
export const wall = (a, b, bushes) => bushes.find(q => clearance(a, b, [q.x, q.y]) < q.r - 1e-4) || null;
/** From a towards b, as far as there is nothing in the way: { p, hit }. */
export function follow(a, b, bushes) {
  const hit = wall(a, b, bushes); if (!hit) return { p: b, hit: null };
  let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2, q = [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m]; if (wall(a, q, bushes)) hi = m; else lo = m; }
  const k = Math.max(0, lo - .004); return { p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], hit };
}
/** Somebody's nose, a pond, a friend: did the trunk get to it? Straight at it from quite far away,
 *  roughly at it from nearer, any way at all from close by. t: { x, y, r }. */
export function gets(path, t) {
  const tip = path.at(-1), d = Math.max(0, far(tip, [t.x, t.y]) - t.r), turn = turnTo(tip, heading(path), t), over = path.some(p => far(p, [t.x, t.y]) < t.r);
  return over || d <= HOSE.near || (d <= HOSE.side && turn <= HOSE.wide) || (d <= HOSE.reach && turn <= HOSE.straight) ? d + turn * .05 : Infinity;
}
export function aim(path, targets) { let best = null; for (const t of targets) { const s = gets(path, t); if (s < Infinity && (!best || s < best.s)) best = { t, s }; } return best?.t || null; }
/** The things her trunk goes through on the way, or dips into at its end. */
export function dips(path, spots) {
  const got = [], end = path.at(-1);
  for (const s of spots) { let d = 0, at = -1, best = Infinity; path.forEach((p, i) => { if (i) d += far(p, path[i - 1]); const q = Math.hypot((p[0] - s.x) / s.rx, (p[1] - s.y) / s.ry); if (q < best) { best = q; at = d; } }); const near = far(end, [s.x, s.y]) - s.rx; if (best <= .85) got.push({ id: s.id, at, end: near <= 0, near }); else if (near <= HOSE.dip) got.push({ id: s.id, at: d, end: true, near }); }
  return got.sort((a, b) => a.at - b.at);
}
/** The shortest way round what is in the way, with a little air, for the hand that shows it. */
export function wayRound(from, to, bushes) {
  if (!wall(from, to, bushes)) return [from, to]; const N = 12, gap = bushes.length > 1 ? .05 : .085, air = bushes.map(q => ({ ...q, r: q.r + .024 })), nodes = [from, to, ...bushes.flatMap(q => Array.from({ length: N }, (_, i) => [q.x + Math.cos(i / N * Math.PI * 2) * (q.r + gap), q.y + Math.sin(i / N * Math.PI * 2) * (q.r + gap)])).filter(p => !air.some(q => far(p, [q.x, q.y]) < q.r))];
  const cost = nodes.map(() => Infinity), via = nodes.map(() => -1), open = new Set(nodes.keys()); cost[0] = 0;
  while (open.size) { let i = -1; for (const k of open) if (i < 0 || cost[k] < cost[i]) i = k; if (cost[i] === Infinity || i === 1) break; open.delete(i); for (const k of open) { const d = cost[i] + far(nodes[i], nodes[k]) + .02; if (d < cost[k] && !wall(nodes[i], nodes[k], i && k !== 1 ? air : bushes)) { cost[k] = d; via[k] = i; } } }
  if (via[1] < 0) return [from, to]; const way = []; for (let i = 1; i >= 0; i = via[i]) way.unshift(nodes[i]); return way;
}

/** Just the part of a path up to `d`, or from it. */
export function measure(path) {
  const at = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1] + far(path[i], path[i - 1]));
  const total = at.at(-1) || 0;
  const index = d => { let l = 0, r = at.length - 1; while (l + 1 < r) { const m = (l + r) >> 1; if (at[m] < d) l = m; else r = m; } return l; };
  const point = d => {
    if (!path.length) return [0, 0];
    if (d <= 0 || path.length < 2) return path[0];
    if (d >= total) return path.at(-1);
    const l = index(d), t = (d - at[l]) / ((at[l + 1] - at[l]) || 1);
    return [path[l][0] + (path[l + 1][0] - path[l][0]) * t, path[l][1] + (path[l + 1][1] - path[l][1]) * t];
  };
  const lean = (d, reach = .03) => { const a = point(Math.max(0, d - reach)), b = point(Math.min(total, d + reach)); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  const upTo = d => d >= total ? path : [...path.slice(0, index(Math.max(0, d)) + 1), point(d)];
  return { total, point, lean, upTo };
}
