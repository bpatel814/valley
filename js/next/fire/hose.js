// hose.js - what the line she drew does with water. Pure: no canvas, no clock, no saves.
//
// Rules she can work out for herself:
//   * Water starts at the fire engine and comes out where her line stops, the way it was
//     pointing. A line that never touches the engine or the hose stays dry.
//   * Drawing on from the end makes the hose longer. Drawing off from its middle sends the
//     water the new way, and the old end drops off.
//   * Whatever her hose goes through comes out of the end.
//   * A scrunched-up knot lets nothing through. It swells.
// Nothing compares her line with a right answer.
//
// Space: "yard units", 1 = the short side of the screen. Points are [x, y], y down.
import { evenly, readLine, inkLength } from '../draw/way.js';

export const HOSE = Object.freeze({
  step: .014,
  join: .085,         // ink this near the hose is on the hose
  outlet: .15,        // the engine is a big thing to start from
  reach: .27,         // how far the water flies
  aim: 1.0,           // radians either side that count as pointing at something
  near: .085,         // this close to a thing, the water gets it whichever way it points
  tap: .045,
  through: .62,       // of a pond's size: closer to the middle than this is "through it"
  corners: 6, over: .45, back: 1.35, swirl: 8, swirlShare: .5,
});
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Is this stroke a scrunched-up knot? Loops, wiggles and one long way round are not. */
export function isKnot(points) {
  const r = readLine(points.map(p => [p[0] * 1.3, p[1] * 1.3]));
  return (r.corners >= HOSE.corners && (r.over >= HOSE.over || (r.back >= HOSE.back && r.over > .2))) || (r.wander >= HOSE.swirl && r.over >= HOSE.swirlShare);
}

function nearest(points, p) {
  let best = [Infinity, 0];
  points.forEach((q, i) => { const d = far(p, q); if (d < best[0]) best = [d, i]; });
  return best;
}

/** Which way the hose is pointing at its end: the last real bit of it, not the last twitch. */
export function heading(path, reach = .075) {
  const tip = path.at(-1); let i = path.length - 1;
  while (i > 0 && far(path[i], tip) < reach) i--;
  const a = path[i];
  return far(a, tip) < 1e-6 ? 0 : Math.atan2(tip[1] - a[1], tip[0] - a[0]);
}

/**
 * Read everything she drew. `lines` are strokes in yard units, oldest first.
 *   path    the hose, from the engine to where the water comes out ([] when nothing joins)
 *   kinds   per stroke: 'hose' | 'loose' | 'knot' | 'tap' | 'cut' (she sent the water another way)
 *   knot    index of the knot the water runs into, or -1; `path` then ends where it starts
 *   gap     [from, to] when there is a dry piece the water cannot get to
 *   total, tip, dir
 */
export function readHose(lines, outlet) {
  const strokes = (lines || []).map(line => evenly(line, HOSE.step));
  const kinds = strokes.map(s => inkLength(s) < HOSE.tap ? 'tap' : isKnot(s) ? 'knot' : 'loose');
  let path = [], owners = [], knot = -1;
  const joinTip = (s, i) => { for (const p of s) { path.push(p); owners.push(i); } kinds[i] = 'hose'; };
  const place = i => {
    const s = strokes[i], ends = [s[0], s.at(-1)];
    if (kinds[i] === 'knot') {
      const from = path.length ? path.at(-1) : outlet, [d] = nearest(s, from);
      if (d > (path.length ? HOSE.join : HOSE.outlet)) return false;
      knot = i; return true;
    }
    if (!path.length) {
      const [a, b] = ends.map(e => far(e, outlet));
      if (Math.min(a, b) > HOSE.outlet) return false;
      path.push(outlet); owners.push(-1);
      joinTip(b < a - .02 ? [...s].reverse() : s, i); return true;
    }
    const tip = path.at(-1), [a, b] = ends.map(e => far(e, tip));
    if (a <= HOSE.join) { joinTip(s, i); return true; }
    // A fresh start at the engine, or off from somewhere along it: the water goes the new way.
    const [d, at] = nearest(path, ends[0]), fresh = far(ends[0], outlet) <= HOSE.outlet;
    if (d <= HOSE.join || fresh) {
      const keep = d <= HOSE.join && !fresh ? at + 1 : 1;
      for (const old of new Set(owners.slice(keep))) if (old >= 0 && !owners.slice(0, keep).includes(old)) kinds[old] = 'cut';
      path.length = keep; owners.length = keep; joinTip(s, i); return true;
    }
    if (b <= HOSE.join) { joinTip([...s].reverse(), i); return true; }   // drawn towards the end
    return false;
  };
  for (let i = 0; i < strokes.length; i++) {
    if (kinds[i] === 'tap' || knot >= 0) continue;
    if (!place(i)) continue;
    // A piece that was lying about may now be in reach of the end.
    for (let again = true; again && knot < 0;) {
      again = false;
      for (let j = 0; j < i; j++) if (kinds[j] === 'loose' && far(path.at(-1) || outlet, nearestEnd(strokes[j], path.at(-1) || outlet)) <= HOSE.join && place(j)) { again = true; break; }
    }
  }
  const tip = path.length ? path.at(-1) : outlet;
  let gap = null, best = Infinity;
  strokes.forEach((s, i) => { if (kinds[i] !== 'loose') return; const [d, at] = nearest(s, tip); if (d < best) { best = d; gap = [tip, s[at]]; } });
  return { path, kinds, knot, gap, tip, dir: path.length > 1 ? heading(path) : 0, total: inkLength(path) };
}
function nearestEnd(s, p) { return far(s[0], p) <= far(s.at(-1), p) ? s[0] : s.at(-1); }

/** The things her hose goes through, in the order the water meets them. */
export function picks(path, spots) {
  const got = [];
  for (const spot of spots) {
    let d = 0, best = Infinity, at = 0;
    path.forEach((p, i) => {
      if (i) d += far(p, path[i - 1]);
      const near = Math.hypot((p[0] - spot.x) / spot.rx, (p[1] - spot.y) / spot.ry);
      if (near < best) { best = near; at = d; }
    });
    if (best <= HOSE.through) got.push({ id: spot.id, at });
  }
  return got.sort((a, b) => a.at - b.at);
}

/**
 * Where the water goes from the end of the hose. The first of `targets` it can get to, or
 * the patch of grass it lands on. She drew the aim; close to something it is generous.
 */
export function spray(read, targets) {
  const { tip, dir } = read, open = { x: tip[0] + Math.cos(dir) * HOSE.reach, y: tip[1] + Math.sin(dir) * HOSE.reach };
  let best = null;
  for (const t of targets) {
    const d = Math.max(0, far(tip, [t.x, t.y]) - t.r), turn = Math.abs(Math.atan2(Math.sin(Math.atan2(t.y - tip[1], t.x - tip[0]) - dir), Math.cos(Math.atan2(t.y - tip[1], t.x - tip[0]) - dir)));
    // Her line may well go straight over it and out the other side.
    const over = read.path.some(p => far(p, [t.x, t.y]) < t.r * .8) && d < .16;
    if (d <= HOSE.near || over || (d <= HOSE.reach && turn <= HOSE.aim)) { const score = d + turn * .06; if (!best || score < best.score) best = { target: t, score }; }
  }
  return best ? { hit: best.target, x: best.target.x, y: best.target.y } : { hit: null, ...open };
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
