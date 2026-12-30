// climb.js - can Bear get up the wall on what she drew? Pure: no canvas, no clock.
//
// Two rules she can work out for herself:
//   * ink holds when it stands on the ground, leans on the wall, or is joined to ink that does
//   * feet need something that runs ACROSS. He can walk a slope, and he can step up from one
//     thing to the next if it is near enough. A bare pole he shins up and slides down again.
// So a long slope works, and stairs, a zigzag, pegs in the wall, and a ladder with rungs.
// Nothing asks for a ladder, and nothing compares hers with one.
//
// Space: the wall is 1 high. x 0 is its face (the wall is to the right), y 0 is the grass and
// y -1 the top of the wall.
import { evenly, readLine } from './way.js';

export const CLIMB = Object.freeze({
  steep: 1.0,       // radians from level: past this his feet slip
  reach: .31, small: .2,       // how far up he can step
  side: .3,         // how far across
  join: .075,       // ink this near other ink is joined to it
  hold: .085,       // ink this near the ground or the wall is held by it
  step: .022, least: .05, stand: -1.12, from: -1.6,
  overShare: .42, corners: 6,
});
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const held = p => p[1] > -CLIMB.hold || (Math.abs(p[0]) < CLIMB.hold && p[1] > -1.1) || (p[0] > -.04 && Math.abs(p[1] + 1) < CLIMB.hold);

/** A rung is allowed to be a scribble's cousin: only ink heaped on itself is a tangle. */
export function tangled(read) { return (read.corners >= CLIMB.corners && read.over >= CLIMB.overShare) || (read.wander >= 7 && read.over >= .5); }

/**
 *   kinds    per line: 'holds' | 'loose' | 'knot' | 'tap'
 *   up       he can get to the top
 *   path     [{ p: [x, y], hop }]: where his feet go. `hop` is a step up onto something new
 *   rungs    how many things he stepped up onto
 *   pole     { from, to } when the ink above him is too steep to stand on
 *   why      '' | 'blank' | 'loose' | 'steep' | 'rung' (the next one is too far up) | 'short' | 'away'
 *   gap      the piece still to draw
 *   bestY    when trying a new independent piece, the highest footing on the whole page
 */
export function readClimb(lines, options = {}) {
  const all = route(lines, options);
  const last = all.read.length - 1;
  if (!options.newest || all.up || last < 1 || all.kinds[last] !== 'holds' || all.pole?.line === last) return all;

  // Preserve an existing climb that uses her new rung, or ink joined
  // above the grass. Two slopes can start at the same patch of grass.
  const points = all.read[last].pts;
  if (all.path.some(({ p }) => points.includes(p))) return all;
  const raised = points.filter(p => p[1] < -CLIMB.hold);
  if (all.read.some(({ pts }, i) => i !== last && all.kinds[i] === 'holds' &&
    pts.some(p => p[1] < -CLIMB.hold && raised.some(q => far(p, q) < CLIMB.join)))) return all;

  // Ask the same reader whether she made another start he can try
  // from the ground. Keep the original line indices for scuffs and falls.
  const attempt = route([lines[last]], options);
  const y = attempt.path.at(-1).p[1];
  if (y > -CLIMB.least && attempt.why !== 'steep') return all;
  if (attempt.pole) attempt.pole.line = last;
  return { ...attempt, kinds: all.kinds, read: all.read, bestY: Math.min(y, all.path.at(-1).p[1]) };
}

function route(lines, { stand = CLIMB.stand, reach = CLIMB.reach, from = CLIMB.from }) {
  const read = (lines || []).map(line => ({ ...readLine(line), pts: evenly(line, CLIMB.step) }));
  const kinds = read.map(r => r.tap ? 'tap' : tangled(r) ? 'knot' : 'loose');
  // What holds.
  read.forEach((r, i) => { if (kinds[i] === 'loose' && r.pts.some(held)) kinds[i] = 'holds'; });
  for (let grew = true; grew;) {
    grew = false;
    read.forEach((r, i) => {
      if (kinds[i] !== 'loose' || !read.some((o, j) => kinds[j] === 'holds' && o.pts.some(p => r.pts.some(q => far(p, q) < CLIMB.join)))) return;
      kinds[i] = 'holds'; grew = true;
    });
  }
  // Where feet can stand: the grass he can walk to, and every stretch of ink that is not too steep.
  const nodes = []; let run = 0;
  for (let x = Math.max(from, stand - .5); x <= -.02; x += .05) nodes.push({ p: [x, 0], line: -1, run });
  const steepInk = [];
  read.forEach((r, i) => {
    if (kinds[i] !== 'holds') return;
    let flat = [];
    const close = () => { if (flat.length && far(flat[0], flat.at(-1)) >= CLIMB.least) { run++; for (const p of flat) nodes.push({ p, line: i, run }); } flat = []; };
    r.pts.forEach((p, k) => {
      const a = r.pts[Math.max(0, k - 2)], b = r.pts[Math.min(r.pts.length - 1, k + 2)], lean = Math.atan2(Math.abs(b[1] - a[1]), Math.abs(b[0] - a[0]));
      if (lean <= CLIMB.steep && p[1] > -1.5) flat.push(p); else { close(); if (lean > CLIMB.steep) steepInk.push({ p, line: i, k }); }
    });
    close();
  });
  const first = nodes.reduce((best, n, i) => n.line < 0 && Math.abs(n.p[0] - stand) < Math.abs(nodes[best].p[0] - stand) ? i : best, 0);
  const cost = new Array(nodes.length).fill(Infinity), back = new Array(nodes.length).fill(-1), done = new Uint8Array(nodes.length); cost[first] = 0;
  for (;;) {
    let at = -1; for (let i = 0; i < nodes.length; i++) if (!done[i] && cost[i] < Infinity && (at < 0 || cost[i] < cost[at])) at = i;
    if (at < 0) break;
    done[at] = 1; const a = nodes[at];
    for (let i = 0; i < nodes.length; i++) {
      if (done[i]) continue;
      const b = nodes[i], dx = Math.abs(b.p[0] - a.p[0]), up = a.p[1] - b.p[1];
      const same = a.run === b.run && far(a.p, b.p) <= .075;
      if (!same && (dx > CLIMB.side || up > reach || up < -.4)) continue;
      const c = cost[at] + (same ? far(a.p, b.p) : .12 + far(a.p, b.p) * 1.6);
      if (c < cost[i]) { cost[i] = c; back[i] = at; }
    }
  }
  const steps = id => {
    const out = []; for (let n = id; n >= 0; n = back[n]) out.push(n);
    const all = out.reverse(), path = [];
    for (let i = 0; i < all.length;) {
      const run = nodes[all[i]].run; let j = i; while (j < all.length && nodes[all[j]].run === run) j++;
      const part = all.slice(i, j).map(n => nodes[n]), on = part[0].line >= 0 && far(part[0].p, part.at(-1).p) < .1 && nodes.filter(n => n.run === run);
      // Up the middle of a rung, not the end of it.
      if (on) { const xs = on.map(n => n.p[0]), mid = (Math.min(...xs) + Math.max(...xs)) / 2; path.push({ p: on.reduce((a, b) => Math.abs(b.p[0] - mid) < Math.abs(a.p[0] - mid) ? b : a).p, hop: i > 0 }); }
      else part.forEach((n, k) => path.push({ p: n.p, hop: i > 0 && k === 0 }));
      i = j;
    }
    return path;
  };
  const top = nodes.reduce((best, n, i) => done[i] && n.p[1] <= -1 + reach && n.p[0] >= -CLIMB.side && (best < 0 || cost[i] + far(n.p, [0, -1]) < cost[best] + far(nodes[best].p, [0, -1])) ? i : best, -1);
  const base = { kinds, read, up: false, path: [{ p: [stand, 0], hop: false }], rungs: 0, pole: null, why: '', gap: null };
  if (top >= 0) { const path = [...steps(top), { p: [.08, -1], hop: true }]; return { ...base, up: true, path, rungs: path.filter(s => s.hop).length - 1 }; }

  const ramp = [[Math.max(from, stand), 0], [0, -1]];
  if (!kinds.some(k => k !== 'tap')) return { ...base, why: 'blank', gap: ramp };
  if (!kinds.includes('holds')) return { ...base, why: kinds.includes('loose') ? 'loose' : 'knot', gap: ramp };
  // As far up as he can go, and what is wrong there.
  let stop = first; nodes.forEach((n, i) => { if (done[i] && (n.p[1] < nodes[stop].p[1] - .03 || (Math.abs(n.p[1] - nodes[stop].p[1]) <= .03 && cost[i] < cost[stop]))) stop = i; });
  let s = nodes[stop];
  // On the ground: walk to whatever she drew, not just stand there.
  const reachable = steepInk.filter(q => (s.line < 0 ? q.p[1] > -.4 && q.p[0] < .1 : Math.abs(q.p[0] - s.p[0]) < CLIMB.side) && s.p[1] - q.p[1] > .04 && s.p[1] - q.p[1] <= reach + .04);
  let pole = null;
  if (reachable.length) {
    const q = reachable.reduce((a, b) => (s.line < 0 ? Math.abs(b.p[0] - stand) < Math.abs(a.p[0] - stand) : far(b.p, s.p) < far(a.p, s.p)) ? b : a);
    if (s.line < 0) { stop = nodes.reduce((best, n, i) => n.line < 0 && Math.abs(n.p[0] - Math.min(-.05, q.p[0])) < Math.abs(nodes[best].p[0] - Math.min(-.05, q.p[0])) ? i : best, stop); s = nodes[stop]; }
    const pts = read[q.line].pts, dir = (pts[Math.min(pts.length - 1, q.k + 3)][1] < pts[Math.max(0, q.k - 3)][1]) ? 1 : -1; let k = q.k;
    while (pts[k + dir] && pts[k + dir][1] < pts[k][1] + .01 && s.p[1] - pts[k + dir][1] < .52) k += dir;
    pole = { from: s.p, to: pts[k], line: q.line, a: q.k, b: k };
  }
  const path = steps(stop), high = s.p[1], nextY = Math.max(-1 + .06, high - reach * .7);
  // The rung goes between the rails if there are two, across the one if there is one.
  const near = steepInk.filter(q => Math.abs(q.p[1] - nextY) < .06 && Math.abs(q.p[0] - (pole ? pole.to[0] : s.p[0])) < .34).map(q => q.p[0]);
  const x0 = near.length ? Math.min(...near) : (pole ? pole.to[0] : s.p[0]), x1 = near.length ? Math.max(...near) : x0, wide = Math.max(.1, .13 - (x1 - x0) / 2);
  const above = nodes.some((n, i) => !done[i] && n.line >= 0 && n.p[1] < high - reach && Math.abs(n.p[0] - s.p[0]) < CLIMB.side + .1);
  if (high <= -1 + reach) return { ...base, path, rungs: path.filter(q => q.hop).length, why: 'away', gap: [[s.p[0], s.p[1]], [0, -1]] };
  return { ...base, path, rungs: path.filter(q => q.hop).length, pole, why: above ? 'rung' : pole ? 'steep' : 'short', gap: [[x1 - x0 > .1 ? x0 : x0 - wide, nextY], [x1 - x0 > .1 ? x1 : x1 + wide, nextY]] };
}
