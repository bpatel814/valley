// way.js - can Bear walk on what she drew? Pure: no canvas, no clock, no saves.
//
// One rule she can work out for herself: ink holds when it is holding on to something.
//   * A line that touches Bear's bank and reaches the other one is a bridge. Any shape of
//     it: humps, dips, a wobble, backwards, two or five pieces, loops (he walks the loops).
//   * A line that stops short holds as far as it goes. Bear walks out and stops there.
//   * A line touching nothing falls in the river.
//   * A knot is not something to walk on, even when it covers the whole gap.
// Nothing compares her line with a right answer.
//
// Space: "gap units". The gap is 1 wide: x 0 is Bear's edge, x 1 the far edge, y 0 is the
// level of the grass and y grows downward. The same numbers hold when the iPad turns over.

export const WAY = Object.freeze({
  reach: 0.12,        // ink this near a bank is holding on to it
  bank: 0.42,         // how much of each bank there is to hold on to
  join: 0.085,        // pieces this near each other are one piece
  step: 0.016,        // how finely her line is read
  water: 0.40,        // below this Bear's feet are wet
  tap: 0.05,          // less ink than this is a tap
  corner: 1.75,       // radians: a turn this sharp is a scribble's corner
  corners: 5,
  over: 0.036,        // ink this near other ink of the same line lies on top of it
  overShare: 0.42,
  back: 1.0,          // gap widths travelled backwards
  swirl: 7, swirlShare: 0.5,
});

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const inkLength = line => line.reduce((sum, p, i) => i ? sum + far(p, line[i - 1]) : 0, 0);

/** Her line with a point every `step`, ends kept. */
export function evenly(line, step = WAY.step) {
  const pts = (line || []).filter(p => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1]));
  if (pts.length < 2) return pts.map(p => [p[0], p[1]]);
  const out = [[pts[0][0], pts[0][1]]];
  let need = step;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = far(a, b);
    let at = need;
    for (; at <= d; at += step) out.push([a[0] + (b[0] - a[0]) * at / d, a[1] + (b[1] - a[1]) * at / d]);
    need = at - d;
  }
  const last = pts.at(-1);
  if (far(out.at(-1), last) > step * .25) out.push([last[0], last[1]]);
  return out;
}

/** What kind of line is it, before asking where it goes? */
export function readLine(line) {
  const pts = evenly(line), length = inkLength(pts);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const size = pts.length ? Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) : 0;
  // Sharp corners, read across a few points so a shaky hand makes none.
  let corners = 0, quiet = 0;
  const k = 3;
  for (let i = k; i < pts.length - k; i++) {
    const a = [pts[i][0] - pts[i - k][0], pts[i][1] - pts[i - k][1]], b = [pts[i + k][0] - pts[i][0], pts[i + k][1] - pts[i][1]];
    const turn = Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
    if (quiet > 0) quiet--;
    else if (turn > WAY.corner) { corners++; quiet = k + 1; }
  }
  // How much of it lies on top of itself, and how far it goes back on itself.
  const cells = new Map(), key = (x, y) => x + ':' + y, cell = WAY.over;
  pts.forEach((p, i) => { const id = key(Math.floor(p[0] / cell), Math.floor(p[1] / cell)); (cells.get(id) || cells.set(id, []).get(id)).push(i); });
  let over = 0;
  const apart = Math.ceil(.13 / WAY.step);
  pts.forEach((p, i) => {
    const cx = Math.floor(p[0] / cell), cy = Math.floor(p[1] / cell);
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (const j of cells.get(key(x, y)) || []) {
      if (Math.abs(i - j) > apart && far(p, pts[j]) < WAY.over) { over++; return; }
    }
  });
  const way = pts.length ? Math.sign(pts.at(-1)[0] - pts[0][0]) || 1 : 1;
  const back = pts.reduce((sum, p, i) => i ? sum + Math.max(0, -way * (p[0] - pts[i - 1][0])) : 0, 0);
  const share = pts.length ? over / pts.length : 0, wander = length / Math.max(size, .16);
  const knot = (corners >= WAY.corners && (share >= WAY.overShare || back >= WAY.back)) || (wander >= WAY.swirl && share >= WAY.swirlShare);
  return { pts, length, size, corners, back, over: share, wander, knot, tap: length < WAY.tap };
}

/** How far a point is from a bank she can hang ink on. side 0 is Bear's, 1 the far one. */
export function toBank(p, side) {
  const a = side ? 1 : -WAY.bank, b = side ? 1 + WAY.bank : 0;
  const x = Math.max(a, Math.min(b, p[0]));
  // Ink drawn down the face of the bank holds on too, a little way.
  const face = side ? 1 : 0, y = Math.max(0, Math.min(.14, p[1]));
  return Math.min(Math.hypot(p[0] - x, p[1]), Math.hypot(p[0] - face, p[1] - y));
}

class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(item) { const a = this.a; a.push(item); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= item[0]) break; a[i] = a[p]; i = p; } a[i] = item; }
  pop() {
    const a = this.a, top = a[0], item = a.pop();
    if (a.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[c][0] >= item[0]) break; a[i] = a[c]; i = c; } a[i] = item; }
    return top;
  }
}

/**
 * Read everything on the page. `lines` are her strokes in gap units, oldest first.
 *
 *   kinds[i]   'way' (part of what holds), 'loose' (falls), 'knot', 'tap'
 *   crosses    Bear can get all the way over
 *   path       where his feet go, from his edge; ends on the far bank, or where it stops
 *   tip        the end of that path when it stops short
 *   gap        [from, to]: the piece still missing on the attempted path
 *   bestGap    with newest, the shortest gap if he tried a different path
 *   why        '' | 'blank' | 'short' | 'near' (it holds on the far side only) | 'middle'
 *              | 'wet' | 'loose' | 'knot'
 */
export function readWay(lines, { newest = false } = {}) {
  const read = (lines || []).map(readLine);
  const kinds = read.map(r => r.tap ? 'tap' : r.knot ? 'knot' : 'loose');
  const solid = read.map((r, i) => kinds[i] === 'loose' ? i : -1).filter(i => i >= 0);
  const last = read.length - 1;
  let independent = newest && last > 0 && kinds[last] === 'loose' &&
    read[last].pts.some(p => toBank(p, 0) <= WAY.reach);
  // Pieces that touch each other, joined where they come nearest and at their ends.
  const links = new Map(), at = (s, i) => s * 100000 + i;
  const link = (a, b, cost) => { (links.get(a) || links.set(a, []).get(a)).push([b, cost]); (links.get(b) || links.set(b, []).get(b)).push([a, cost]); };
  for (let m = 0; m < solid.length; m++) for (let n = m + 1; n < solid.length; n++) {
    const s = solid[m], t = solid[n], A = read[s].pts, B = read[t].pts;
    let best = [Infinity, 0, 0];
    A.forEach((p, i) => B.forEach((q, j) => {
      const d = far(p, q);
      if (d < best[0]) best = [d, i, j];
      // Two ways can start at the same bank. Keep them together once
      // they join out over the river, even if they also meet at his feet.
      if (independent && t === last && d <= WAY.join &&
        toBank(p, 0) > WAY.reach && toBank(q, 0) > WAY.reach) independent = false;
    }));
    if (best[0] > WAY.join) continue;
    link(at(s, best[1]), at(t, best[2]), best[0]);
    for (const [P, Q, ps, qs] of [[A, B, s, t], [B, A, t, s]]) for (const end of [0, P.length - 1]) {
      let near = [Infinity, 0];
      Q.forEach((q, j) => { const d = far(P[end], q); if (d < near[0]) near = [d, j]; });
      if (near[0] <= WAY.join) link(at(ps, end), at(qs, near[1]), near[0]);
    }
  }
  const dry = p => p[1] <= WAY.water;
  // Everything he can get to from one bank, along the ink, without wading.
  const walk = side => {
    const seen = new Map(), from = new Map(), heap = new Heap();
    for (const s of solid) read[s].pts.forEach((p, i) => { const d = toBank(p, side); if (d <= WAY.reach && dry(p)) heap.push([d + far(p, [side, 0]), at(s, i), -1]); });
    while (heap.size) {
      const [cost, id, prev] = heap.pop();
      if (seen.has(id)) continue;
      seen.set(id, cost); from.set(id, prev);
      const s = Math.floor(id / 100000), i = id % 100000, pts = read[s].pts;
      for (const j of [i - 1, i + 1]) if (j >= 0 && j < pts.length && dry(pts[j]) && !seen.has(at(s, j))) heap.push([cost + WAY.step, at(s, j), id]);
      for (const [to, d] of links.get(id) || []) if (!seen.has(to) && dry(read[Math.floor(to / 100000)].pts[to % 100000])) heap.push([cost + d, to, id]);
    }
    return { seen, from };
  };
  const spot = id => read[Math.floor(id / 100000)].pts[id % 100000];
  const near = walk(0), across = walk(1);
  const steps = id => { const out = []; for (let n = id; n >= 0; n = near.from.get(n)) out.push(spot(n)); return out.reverse(); };

  // Which pieces hold: joined to a bank, straight or through each other.
  const holding = new Set([...near.seen.keys(), ...across.seen.keys()].map(id => Math.floor(id / 100000)));
  for (const s of solid) if (holding.has(s)) kinds[s] = 'way';

  let goal = null;
  for (const [id, cost] of near.seen) { const d = toBank(spot(id), 1); if (d <= WAY.reach && (!goal || cost + d < goal[0])) goal = [cost + d, id]; }
  const base = { kinds, read, crosses: false, path: [[0, 0]], tip: null, gap: null, why: '' };
  if (goal) return { ...base, crosses: true, path: [[0, 0], ...steps(goal[1]), [1, 0]] };

  const marks = kinds.filter(kind => kind !== 'tap');
  if (!marks.length) return { ...base, why: 'blank', gap: [[0, 0], [1, 0]] };
  if (!holding.size) return { ...base, why: marks.at(-1), gap: [[0, 0], [1, 0]] };

  // Where the two sides come nearest to each other: that is the piece to draw.
  const ends = [...(near.seen.size ? near.seen.keys() : [])], others = [...across.seen.keys()];
  if (!ends.length) {
    const to = others.reduce((best, id) => { const d = toBank(spot(id), 0); return d < best[0] ? [d, id] : best; }, [Infinity, 0])[1];
    return { ...base, why: 'near', gap: [[0, 0], spot(to)] };
  }
  const thin = (list, n) => list.length > n ? list.filter((_, i) => i % Math.ceil(list.length / n) === 0) : list;
  const farSide = thin(others, 400);
  function closest(choices) {
    let best = [Infinity, choices[0], [1, 0]];
    for (const id of choices) { const d = far(spot(id), [1, 0]); if (d < best[0]) best = [d, id, [1, 0]]; }
    for (const id of thin(choices, 400)) for (const other of farSide) { const d = far(spot(id), spot(other)); if (d < best[0]) best = [d, id, spot(other)]; }
    return best;
  }
  let best = closest(ends);
  if (independent && Math.floor(best[1] / 100000) !== last) {
    const fresh = ends.filter(id => Math.floor(id / 100000) === last);
    if (fresh.some(id => spot(id)[0] > WAY.tap)) {
      base.bestGap = [spot(best[1]), best[2]];
      best = closest(fresh);
    }
  }
  const tip = spot(best[1]), path = [[0, 0], ...steps(best[1])];
  // Did it stop, or did it go under? Look just past where he had to stop.
  const s = Math.floor(best[1] / 100000), i = best[1] % 100000;
  const wet = [i - 2, i - 1, i + 1, i + 2].some(j => read[s].pts[j] && !dry(read[s].pts[j]));
  return { ...base, path, tip, gap: [tip, best[2]], why: wet ? 'wet' : best[2][0] === 1 && best[2][1] === 0 ? 'short' : 'middle' };
}

/** A path as distance: where he is after walking `d`, and which way the ground runs. */
export function measure(path) {
  const at = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1] + far(path[i], path[i - 1]));
  const total = at.at(-1) || 0;
  const point = d => {
    if (d <= 0 || path.length < 2) return path[0];
    if (d >= total) return path.at(-1);
    let l = 0, r = at.length - 1;
    while (l + 1 < r) { const m = (l + r) >> 1; if (at[m] < d) l = m; else r = m; }
    const t = (d - at[l]) / ((at[r] - at[l]) || 1);
    return [path[l][0] + (path[r][0] - path[l][0]) * t, path[l][1] + (path[r][1] - path[l][1]) * t];
  };
  const lean = (d, reach = .05) => { const a = point(Math.max(0, d - reach)), b = point(Math.min(total, d + reach)); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  return { total, point, lean };
}
