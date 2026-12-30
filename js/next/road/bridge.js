// All distances are in widths of the river. Bear's feet, the weight, the wet trail
// and the chalk (only at help 3) are read from the very same drawing.
import { WAY, evenly, measure, readLine, readWay } from '../draw/way.js';

export const BED = .38;
const distance = ([x, y], [u, v]) => Math.hypot(x - u, y - v);
const clamp = x => Math.min(1, Math.max(0, x));

export function river({ lap = 0, help = 0, bed = BED, free } = {}) {
  return {
    bed: bed - (help >= 4 ? .065 : 0),
    free: (free ?? (lap ? [.40, .45, .38, .42][(lap - 1) % 4] : .62)) + (help >= 4 ? .08 : 0),
  };
}

// A big sweep back and forth all over the page can have rounded corners and
// escape the old knot test. A single loop, a hump or an ordinary zigzag is fine.
function material(line) {
  const r = readLine(line.p);
  // The sampler may omit the last few thousandths. That last point matters
  // when showing the drop hanging from the end of a prop.
  if (r.pts.length && distance(r.pts.at(-1), line.p.at(-1)) > 0) r.pts.push(line.p.at(-1));
  const scribble = r.knot || (r.back > 1.5 && r.length > 4 && r.size > .8);
  return { ...r, knot: scribble };
}

// Connect pieces, not bounding boxes. A brace can be made of many little
// strokes, in either order. Two lines that only meet *through the deck* must
// not transfer the footing of one post to a separate hanging post.
function groups(parts) {
  const parent = parts.map((_, i) => i);
  function root(i) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  }
  const cells = new Map();
  for (const [i, piece] of parts.entries()) {
    for (const p of piece.pts) {
      const x = Math.floor(p[0] / WAY.join), y = Math.floor(p[1] / WAY.join);
      for (let a = x - 1; a <= x + 1; a++) for (let b = y - 1; b <= y + 1; b++) {
        for (const [j, q] of cells.get(a + ':' + b) || []) {
          if (i !== j && distance(p, q) <= WAY.join) parent[root(i)] = root(j);
        }
      }
      const key = x + ':' + y;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push([i, p]);
    }
  }
  const out = new Map();
  parts.forEach((part, i) => {
    const id = root(i);
    if (!out.has(id)) out.set(id, []);
    out.get(id).push(part);
  });
  return [...out.values()];
}

// Preserve the separate contacts of a V or an arch. Take each contact where
// her line actually meets the deck, never at the edge of its tolerance halo.
function contacts(pts, deck) {
  const touches = [];
  let best;
  for (const p of pts) {
    let hit;
    for (const q of deck) {
      if (Math.abs(p[0] - q[0]) > WAY.join) continue;
      const d = distance(p, q);
      if (d <= WAY.join && (!hit || d < hit.d)) hit = { x: clamp(p[0]), d };
    }
    if (hit && (!best || hit.d < best.d)) best = hit;
    if (!hit && best) { touches.push(best.x); best = null; }
  }
  if (best) touches.push(best.x);
  return touches;
}

// Another span firmly set into BOTH cliff faces underneath carries some
// weight too. Retracing the bridge or drawing a floating crossbar does not.
function girder(pts, deck, bed) {
  const attached = side => pts.some(([x, y]) => Math.abs(x - side) <= WAY.join && y >= .075 && y < bed);
  if (!attached(0) || !attached(1)) return false;
  for (const mid of [.25, .5, .75]) {
    const under = pts.filter(([x]) => Math.abs(x - mid) < .025);
    const over = deck.filter(([x]) => Math.abs(x - mid) < .025);
    if (!over.length || !under.some(([, y]) => y >= Math.min(...over.map(p => p[1])) + .07 && y < bed)) return false;
  }
  return true;
}

function spans(path, extras, { free, bed, branch, fresh }, shortPosts, kinds, pivots) {
  const deck = evenly(path), stands = [0, 1];
  let beams = 0, loose = null;
  for (const group of groups(extras)) {
    const pts = group.flatMap(p => p.pts);
    const beam = !branch && girder(pts, deck, bed);
    if (beam) beams++;
    const anchored = branch
      ? pts.some(([x, y]) => x >= branch.left && x <= branch.right && Math.abs(y - branch.y) <= .06)
      : pts.some(([x, y]) => x >= 0 && x <= 1 && y >= bed - .055);
    const touches = group.flatMap(piece => contacts(piece.pts, deck));
    if (anchored) stands.push(...touches);
    // A partial post stands on the bed or holds on to the bridge. In the
    // deep gorge, a rope tied only to the bridge swings from that tie.
    if (!anchored && !beam && (!touches.length || branch)) {
      const pivot = touches.length && deck.reduce((a,b) =>
        Math.abs(b[0]-touches[0]) < Math.abs(a[0]-touches[0]) ? b : a);
      for (const part of group) {
        kinds[part.index] = pivot ? 'swing' : 'loose';
        if (pivot) pivots[part.index] = pivot;
      }
    }
    // The free end is where the attempt failed. A short post attached to
    // the bridge needs a different Mark than one standing on the river bed.
    if (anchored !== !!touches.length) {
      if (anchored && !branch) shortPosts.push(pts);
      let tip = pts[0], gap = Infinity;
      for (const p of pts) {
        if (p[0] < 0 || p[0] > 1) continue;
        const d = anchored
          ? deck.reduce((n, q) => Math.min(n, distance(p, q)), Infinity)
          : branch ? Math.abs(branch.y - p[1]) : Math.abs(bed - p[1]);
        if (d < gap) { gap = d; tip = p; }
      }
      if (gap < Infinity && group.some(part => part.index >= fresh)) loose = { tip, anchored, hanging: !!branch && !anchored };
    }
  }
  stands.sort((a, b) => a - b);
  let left = 0, right = 0;
  for (let i = 1; i < stands.length; i++) {
    if (stands[i] - stands[i - 1] > right - left + .001) [left, right] = [stands[i - 1], stands[i]];
  }
  const span = right - left, limit = free * (1 + .7 * Math.min(1, beams));
  return { span, left, right, stands, limit, holds: span <= limit + .005, loose };
}

// The low point is directly beneath the weak part, even if it is off center.
// Deformation is zero at the supports. This is used by BOTH ink and wheels.
export function bend([x, y], { left, right, depth }, amount = 1) {
  if (!(depth && x > left && x < right)) return [x, y];
  const t = (x - left) / (right - left);
  return [x, y + 4 * t * (1 - t) * depth * amount];
}

// Her first crossing can include a hanging leg as well as the route.
// Compress the ink under the route toward the riverbed. Ink already
// below the bed stays where she drew it, even at the deepest dip.
export function bendInk(point, curve, amount, bed) {
  const y = point[1];
  const [u,v] = bend(point, curve, amount);
  if (!curve.depth || v === y) return point;
  const room = Math.max(0, bed - y);
  const share = clamp(room / (curve.depth + .04));
  return [u, y + (v - y) * share];
}

function bendMark(path, span, bed, shortPosts) {
  const mid = (span.left + span.right) / 2;
  const deck = evenly(path);
  let i = deck.findIndex(p => p[0] >= mid);
  if (i > 0 && mid - deck[i - 1][0] < deck[i][0] - mid) i--;
  let depth = Math.max(.075, bed - .04 - deck[i][1]);
  // Keep daylight above a short prop throughout the dip. The same curve
  // moves the drawing, the weight and the trail. A prop still needs her ink.
  for (const post of shortPosts) for (const [x, y] of post) {
    if (x <= span.left || x >= span.right) continue;
    const t = (x - span.left) / span.span;
    for (const [u, v] of deck) {
      if (Math.abs(x - u) > WAY.step || y <= v) continue;
      depth = Math.min(depth, Math.max(0, y - v - .055) / (4 * t * (1 - t)));
    }
  }
  const curve = { ...span, depth };
  let start = i, end = i;
  while (start > 0 && deck[start][0] > span.left) start--;
  while (end + 1 < deck.length && deck[end][0] < span.right) end++;
  return {
    ...curve,
    at: bend(deck[i], curve),
    travel: measure(deck.slice(0, i + 1)).total,
    trail: deck.slice(start, end + 1).map(p => bend(p, curve)),
  };
}

export function bridge(lines, state = {}) {
  const loaded = state.stop === 4, base = loaded ? state.base : lines.length;
  const parts = lines.map((line,index)=>({...material(line),index}));
  const way = readWay(lines.slice(0, base).map(({ p }, i) => parts[i].knot ? [] : p),{newest:!loaded});
  const { path, gap, crosses, tip } = way;
  const last = parts.at(-1);
  const at = tip || gap?.[0] || [1, 0];
  const reach = crosses ? 1 : Math.min(.98, clamp(1 - distance(...(way.bestGap ?? gap))));
  const kinds = parts.map((part,i)=>part.knot ? 'knot' : (way.kinds[i] || 'post'));
  const pivots = {};
  const result = { solved: crosses, why: way.why, at, path, gap, trail: path, reach, kinds, pivots };
  if (last?.knot && !loaded) {
    return { ...result, solved: false, why: 'knot', at: last.pts.at(-1), trail: [], reach: 0 };
  }
  if (!loaded || !crosses) {
    if (way.why === 'loose' && last) {
      const p = last.pts[Math.floor(last.pts.length / 2)];
      return { ...result, at: p, trail: [p, [p[0], BED]] };
    }
    return result;
  }
  const spec = river(state);
  const extra = parts.slice(base).filter(p => !p.tap && !p.knot);
  const shortPosts = [];
  const fresh = state.fresh ?? base;
  const span = spans(path, extra, { ...spec, branch: state.branch, fresh }, shortPosts, kinds, pivots);
  if (last?.knot && lines.length > base) {
    const mark = span.holds ? {} : bendMark(path, span, state.branch ? BED : spec.bed, shortPosts);
    return { ...result, ...mark, weight:mark.at, solved:false, why:'knot', at:last.pts.at(-1), trail:[], reach:0 };
  }
  if (span.holds) return { ...result, ...span };
  const mark = bendMark(path, span, state.branch ? BED : spec.bed, shortPosts);
  const floating = span.loose || (extra.some(p=>p.index>=fresh) && span.stands.length === 2);
  return {
    ...result, ...mark, weight: mark.at, at: span.loose?.tip || mark.at,
    solved: false, why: floating ? 'floating' : 'bends', reach: Math.min(.98, span.limit / span.span),
  };
}
