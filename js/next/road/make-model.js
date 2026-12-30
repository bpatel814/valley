// The far cliff moves, the near cliff and all their ink stay put. Points in
// the save are whole thousandths of the WIDEST river, not of today's gap.
import { bridge, BED } from './bridge.js';
import { inkLength } from '../draw/way.js';

export const NARROW = 580, WIDE = 1000;
export const RED = '#d7413b', BLUE = '#265cc2';
export const friends = ['bear', 'elephant', 'both'];
export const emptyRiver = () => ({ span: 760, who: 'bear', tries: 0, lines: [] });
const integer = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const attempts = s => s.lines.filter(line => line.c === RED).length;

export function validMake(s) {
  return !!s && !Array.isArray(s) && integer(s.span, NARROW, WIDE) && friends.includes(s.who) &&
    Array.isArray(s.lines) && s.lines.length <= 48 &&
    Array.from(s.lines).every(l => l && !Array.isArray(l) && [BLUE, RED].includes(l.c) && Array.isArray(l.p) &&
      integer(l.p.length, 2, 500) &&
      Array.from(l.p).every(p => Array.isArray(p) && p.length === 2 &&
        integer(p[0], -3000, 3000) && integer(p[1], -3000, 3000)) &&
      inkLength(l.p) <= 12000) && integer(s.tries, attempts(s), 3) && s.lines.length - attempts(s) <= 45;
}

export function roomFor(s, c) {
  return c === RED ? s.tries < 3 : s.lines.length - attempts(s) < 45;
}

// Preserve both ends of even a very long flourish. Bound the input to the
// Road sampler, including frantic swipes and hand-offs interrupted by Home.
export function storeLine(s, c, points) {
  let p = points.map(q => q.map(v => Math.max(-3000, Math.min(3000, Math.round(v * s.span))) || 0));
  // Dropping every other point can turn repeated swipes into a clean
  // crossing. Keep the turns, reserving enough length for the actual tip.
  const end = p.at(-1);
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let length = 0;
  for (let i = 1; i < p.length - 1; i++) {
    length += distance(p[i - 1], p[i]);
    if (length + distance(p[i], end) > 12000) {
      p = [...p.slice(0, i), end];
      break;
    }
  }
  if (p.length > 500) p = Array.from({ length:500 }, (_,i) => p[Math.round(i * (p.length - 1) / 499)]);
  return { c, p };
}

export function crossing(s) {
  const lines = s.lines.map(({ c, p }) => ({ c, p: p.map(q => q.map(v => v / s.span)) }));
  const loaded = s.who !== 'bear';
  // As at stops 1 and 4, a completed deck becomes the base. Later lines
  // (from either hand) are props. Recompute after moving the cliff or undo.
  let base = lines.length;
  if (loaded) {
    let lo = 1;
    while (lo < base) {
      const n = (lo + base) >> 1;
      if (bridge(lines.slice(0, n)).gap) lo = n + 1;
      else base = n;
    }
  }
  const free = Math.min(.62, (s.who === 'both' ? 390 : 520) / s.span);
  const state = { stop: loaded ? 4 : 1, base, free };
  return { state, lines, result: bridge(lines, state) };
}

// One tap gives him ONE stroke. No success override, even on the third
// turn. He may have to leave the last repair to her.
export function daddyLine(s, { result: r, state }) {
  if (r.solved || !roomFor(s, RED)) return null;
  let start, end;
  if (r.gap) {
    [start, end] = r.gap;
    if (!s.lines.length && s.who === 'bear') end = [445 / s.span, .008];
  } else if (r.weight) {
    // Look up from the wet dip to the actual wobbly deck. If one post
    // cannot carry the gap, put the first a third of the way along it.
    const mid = r.weight[0];
    const x = r.loose ? r.loose.tip[0] : r.span > state.free * 2 ? mid - r.span / 6 : mid;
    const deck = r.path.reduce((a, b) => Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a);
    const foot = [x, BED];
    start = r.loose?.tip ?? deck;
    end = r.loose?.anchored ? deck : foot;
  } else {
    // A knotted last stroke can mask a standing deck. Read the previous
    // wet Mark, leaving her knot exactly where she made it.
    const before = { ...s, lines: s.lines.slice(0, -1) };
    return before.lines.length ? daddyLine(before, crossing(before)) : null;
  }
  const p = Array.from({ length: 31 }, (_, i) => {
    const t = i / 30, wobble = Math.sin(t * Math.PI * 3) * .011;
    return [start[0] + t * (end[0] - start[0]) + wobble * (end[1] - start[1]),
      start[1] + t * (end[1] - start[1]) + wobble * (end[0] - start[0])];
  });
  return storeLine(s, RED, p);
}
