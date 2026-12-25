// cover.js - does what she drew keep Bear dry? Pure.
//
// Rain falls straight down and stops at the first ink it meets. So:
//   * ink over all of him keeps him dry, whatever it looks like, in as many pieces as she likes
//   * a hole, or a side left open, lets it through exactly there
//   * a bowl fills up, and a full bowl tips
//   * a scribble is a sponge
// Space: gap units, y down, 0 is the ground. `x` is Bear's middle, `head` the top of his head.
import { evenly, readLine } from './way.js';

export const COVER = Object.freeze({
  half: .155,        // Bear from his middle to his shoulder
  cols: 26, span: .9,  // how finely the sky over the whole drawing is read
  high: 1.4,         // ink further above him than this is not his
  reach: .022,       // half the width of her line
  hole: .034,        // a slit narrower than this drips on nobody
  bowl: .034,        // water this deep, on average over its own width, is a bowl
  bowlWide: .1,
});

/** The first ink the rain meets, for `n` columns from x0 to x1. null where there is none. */
export function skyline(lines, x0, x1, n, { from = -9, to = 0 } = {}) {
  const top = new Array(n).fill(null), w = (x1 - x0) / n;
  for (const line of lines) for (const p of evenly(line)) {
    if (p[1] > to || p[1] < from) continue;
    const a = Math.max(0, Math.floor((p[0] - COVER.reach - x0) / w)), b = Math.min(n - 1, Math.floor((p[0] + COVER.reach - x0) / w));
    for (let i = a; i <= b; i++) if (top[i] === null || p[1] < top[i]) top[i] = p[1];
  }
  return top;
}

/** Water a skyline would hold, column by column (0 where it runs off). */
export function pools(top) {
  const n = top.length, left = [], right = [], deep = new Array(n).fill(0);
  // Heights grow upward here; a missing column is open air and holds nothing back.
  const h = top.map(y => y === null ? -Infinity : -y);
  let hi = -Infinity;
  for (let i = 0; i < n; i++) { hi = h[i] === -Infinity ? -Infinity : Math.max(hi, h[i]); left[i] = hi; }
  hi = -Infinity;
  for (let i = n - 1; i >= 0; i--) { hi = h[i] === -Infinity ? -Infinity : Math.max(hi, h[i]); right[i] = hi; }
  for (let i = 0; i < n; i++) if (h[i] !== -Infinity) deep[i] = Math.max(0, Math.min(left[i], right[i]) - h[i]);
  return deep;
}

/**
 *   kind     'blank' | 'away' (not over him at all) | 'open' (some of him is out in it)
 *            | 'bowl' | 'sponge' | 'dry'
 *   gaps     the uncovered stretches over him, [x0, x1], widest first
 *   kinds    per line: 'cover' | 'loose' (nothing to do with him) | 'knot' | 'tap'
 */
export function readCover(lines, { x = 0, head = -.26, half = COVER.half } = {}) {
  const read = (lines || []).map(readLine);
  const { cols } = COVER;
  const over = read.map(r => r.pts.some(p => Math.abs(p[0] - x) <= half + .03 && p[1] < head + .05 && p[1] > head - COVER.high));
  const kinds = read.map((r, i) => r.tap ? 'tap' : r.knot ? 'knot' : over[i] ? 'cover' : 'loose');
  // A handle, a side, a second rib: anything touching the cover belongs to it.
  for (let grew = true; grew;) {
    grew = false;
    read.forEach((r, i) => {
      if (kinds[i] !== 'loose') return;
      if (read.some((other, j) => kinds[j] === 'cover' && other.pts.some(p => r.pts.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < .07)))) { kinds[i] = 'cover'; grew = true; }
    });
  }
  const cover = (lines || []).filter((_, i) => kinds[i] === 'cover');
  const base = { kinds, gaps: [[x - half, x + half]], kind: 'blank', deep: 0, share: 0 };
  if (!kinds.some(kind => kind !== 'tap')) return base;
  if (!cover.length) return { ...base, kind: kinds.some((kind, i) => kind === 'knot' && over[i]) ? 'sponge' : 'away' };

  const top = skyline(cover, x - half, x + half, cols, { from: head - COVER.high, to: head + .05 });
  const gaps = []; let start = -1;
  for (let i = 0; i <= cols; i++) {
    const bare = i < cols && top[i] === null;
    if (bare && start < 0) start = i;
    if (!bare && start >= 0) { gaps.push([x - half + start * 2 * half / cols, x - half + i * 2 * half / cols]); start = -1; }
  }
  const open = gaps.filter(([a, b]) => b - a > COVER.hole).sort((a, b) => b[1] - b[0] - a[1] + a[0]);
  const share = top.filter(y => y !== null).length / cols;
  // The whole drawing, not just the part above him, decides whether it holds water.
  const xs = cover.flat().map(p => p[0]), x0 = Math.min(...xs) - .01, x1 = Math.max(...xs) + .01;
  const deep = pools(skyline(cover, x0, x1, 80, { from: head - COVER.high, to: 0 }));
  let best = 0, sum = 0, wide = 0;
  for (const d of [...deep, 0]) { if (d > .008) { sum += d; wide++; } else { const w = wide * (x1 - x0) / 80; if (w >= COVER.bowlWide) best = Math.max(best, sum / wide); sum = wide = 0; } }
  const bowl = best >= COVER.bowl;
  return { ...base, gaps: open, share, deep: best, kind: bowl ? 'bowl' : open.length ? 'open' : 'dry' };
}
