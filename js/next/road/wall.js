// Stops 2 and 3. Work in heights of the wall, not pixels. The old reading
// of slopes, rails and steps is shared. The pond takes away the long run-up.
import { readClimb, CLIMB } from '../draw/climb.js';
import { readLine } from '../draw/way.js';

export function wall({ stop = 2, lap = 0, help = 0 } = {}) {
  const small = stop === 3;
  const height = small || lap === 0 ? 1 : [1.14, 1.23, 1.18][(lap - 1) % 3];
  const step = small ? (lap ? .177 : CLIMB.small) : CLIMB.reach / height;
  return {
    height, small, stand: small ? -.35 : -1.04,
    from: small ? -.50 : CLIMB.from,
    // Feet land on the top of a wax stroke, about five pixels above its
    // centre on the iPad. A .25 step is still out of the kitten's reach.
    reach: step + .012 + (help >= 4 ? .05 : 0),
  };
}

export function climb(lines, state) {
  const spec = wall(state);
  // Fast sweeps across the whole picture aren't the small zigzags that
  // really do make stairs. Keep the latter, as the old climb reader does.
  const ink = lines.map(({ p }) => {
    const r = readLine(p);
    return r.length > 5 && r.back > 2 && r.size > 1.6 ? [] : p;
  });
  const read = readClimb(ink, { ...spec, newest: true });
  const { path, up, pole, gap, rungs, kinds } = read;
  // A sweep excluded from the walk is still real ink that needs to fall.
  ink.forEach((p, i) => { if (!p.length) kinds[i] = 'knot'; });
  const knot = kinds.at(-1) === 'knot';
  let why = knot ? 'knot' : read.why;
  const top = path.at(-1).p;
  if (why === 'steep') {
    // The shared reader finds the pole. On the Road the scuffs stay on
    // that pole, no more than halfway from this foothold to the ledge.
    const points = read.read[pole.line].pts;
    const dir = Math.sign(pole.b - pole.a) || 1;
    const halfway = (top[1] - 1) / 2;
    let foot = pole.a, peak = pole.b;
    while (points[foot - dir] && points[foot - dir][1] > points[foot][1]
      && points[foot - dir][1] <= top[1]) foot -= dir;
    while (peak !== foot && points[peak][1] < halfway) peak -= dir;
    pole.from = points[foot];
    pole.to = points[peak];
    // A pole dangling entirely above the halfway mark offers no climb.
    if (peak === foot) why = 'short';
  }
  // Mark the highest point her feet can reach, even if the very first
  // step was out of reach and the walk so far was entirely on grass.
  const stretch = why === 'rung' ? [top[0], top[1] - spec.reach] : null;
  const at = stretch ?? (why === 'steep' ? pole.to : why === 'loose' ? lines.at(-1).p.at(-1) : top);
  const trail = why === 'steep' ? [pole.to, pole.from] : stretch ? [top, stretch] : path.map(s => s.p);
  return {
    solved: !!up && !knot, why, at, trail, path, pole, gap, rungs, kinds, stretch,
    reach: knot ? 0 : up ? 1 : Math.min(.98, Math.max(0, -(read.bestY ?? top[1]))),
  };
}
