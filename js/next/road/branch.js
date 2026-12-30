// Stop 5. The same load and unsupported stretch as Elephant, but the ONLY
// anchor in the deep gorge is the branch. In the wind it takes two ties.
import { bridge } from './bridge.js';

export function bough({ lap = 0, help = 0 } = {}) {
  const y = (lap ? [-.52, -.60, -.48][(lap - 1) % 3] : -.52) + (help >= 4 ? .075 : 0);
  return { y, left: .08, right: .92 };
}

// A short gust tugs at the branch in the second gorge. It pivots at the
// trunk off the left edge and settles where it started. Never move a target
// under her pen. A line tied to the branch follows it at its upper end only.
export function gust(lap, progress) {
  if (!lap || progress <= 0 || progress >= 1) return 0;
  return Math.sin(progress * Math.PI * 3) * Math.sin(progress * Math.PI) * .032;
}

export function tug([x, y], branch, angle, offset) {
  const share = Math.max(0, Math.min(1, y / branch.y));
  return [x, y + share * (offset + x) * Math.tan(angle)];
}

export function hang(lines, state) {
  const result = bridge(lines, { ...state, stop: 4, branch: bough(state) });
  if (result.why !== 'floating' || lines.length <= (state.fresh ?? state.base)) return result;
  const loose = lines.at(-1).p;
  const tip = loose.reduce((a, b) => b[1] > a[1] ? b : a);
  // A leg in bottomless water leaves an extra drip at its actual end.
  if (tip[1] <= .12) return result;
  return { ...result, why: 'deep', drip: tip, at: tip, trail: [tip, [tip[0], tip[1] + .12]] };
}
