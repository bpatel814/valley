// wheel.js - will what she drew roll? Pure.
//
// A wheel is ink that closes round. It turns about its own middle and stands on whatever part
// of it is lowest, so the axle rides up and down with her real shape: a round one is smooth, a
// square one goes bump, bump, a long thin one throws the cart about. One rule: the cart has to
// stay level enough to sit on, all the way round.
//
// Space: the axles are 1 apart, y 0 is the road and y grows down. R is how high the other axle is.
import { readSail } from './sail.js';

export const WHEEL = Object.freeze({ R: .38, level: .2, bare: .07, turn: 72 });

/** Her shape as a wheel: its middle, and how high it holds an axle at every angle. */
export function wheelOf(lines) {
  const read = readSail(lines, { hand: [99, 99], least: 0 });
  if (!read.mask) return { closed: false, why: read.why === 'free' ? 'open' : read.why, gap: read.gap, kinds: read.kinds };
  const { mask } = read; let n = 0, sx = 0, sy = 0;
  mask.on.forEach((v, i) => { if (v) { n++; sx += i % mask.w; sy += Math.floor(i / mask.w); } });
  const hub = [mask.x + (sx / n + .5) * mask.cell, mask.y + (sy / n + .5) * mask.cell];
  const rim = lines.filter((_, i) => read.kinds[i] === 'sail').flat().map(p => [p[0] - hub[0], p[1] - hub[1]]);
  // The lowest point of the shape once it has turned by `a`.
  const high = Array.from({ length: WHEEL.turn }, (_, i) => { const a = i / WHEEL.turn * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let most = 0; for (const p of rim) most = Math.max(most, p[0] * s + p[1] * c); return most; });
  const low = Math.min(...high), top = Math.max(...high);
  return { closed: true, why: '', hub, high, low, top, mean: high.reduce((a, b) => a + b, 0) / high.length, bump: top - low, kinds: read.kinds, mask, box: read.box };
}
export function heightAt(wheel, turn) {
  const n = wheel.high.length, a = ((turn / (Math.PI * 2)) % 1 + 1) % 1 * n, i = Math.floor(a), t = a - i;
  return wheel.high[i % n] * (1 - t) + wheel.high[(i + 1) % n] * t;
}

/**
 * The whole cart. `need` is which axles are bare: [0] or [0, 1].
 *   wheels   per bare axle: the wheel, or null     sides  which axle each line belongs to
 *   why      'blank' | 'knot' | 'open' | 'one' (the other axle is still bare) | 'low' | 'high'
 *            | 'odd' (it starts level and is not when it turns) | 'rolls'
 */
export function readCart(lines, { need = [0], R = WHEEL.R, level = WHEEL.level } = {}) {
  const mid = line => { let a = Infinity, b = -Infinity; for (const p of line) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); } return (a + b) / 2; };
  const sides = lines.map(line => need.length > 1 && mid(line) > .5 ? 1 : 0);
  const wheels = need.map(axle => { const mine = lines.filter((_, i) => sides[i] === axle); return mine.length ? wheelOf(mine) : null; });
  const ring = axle => Array.from({ length: 25 }, (_, i) => { const a = -Math.PI / 2 + i / 24 * Math.PI * 2; return [axle + R * Math.cos(a), -R + R * Math.sin(a)]; });
  const base = { wheels, sides, gap: null, axle: 0 }, bad = wheels.findIndex(w => w && !w.closed);
  if (wheels.every(w => !w || w.why === 'blank')) return { ...base, why: 'blank', gap: ring(0) };
  if (bad >= 0 && wheels[bad].why !== 'blank') return { ...base, why: wheels[bad].why, gap: wheels[bad].gap, axle: bad };
  // How far from level does it get? A bare axle is on the road; a painted wheel is R.
  const at = [0, 1].map(axle => { const i = need.indexOf(axle); return i < 0 ? { low: R, top: R, mean: R } : wheels[i]?.closed ? wheels[i] : null; });
  if (at.includes(null)) { const axle = at.indexOf(null), other = at[1 - axle].mean; return { ...base, why: 'one', axle, gap: ring(axle).map(p => [axle + (p[0] - axle) * other / R, p[1] * other / R]) }; }
  const [a, b] = at, start = need.map((axle, i) => heightAt(wheels[i], 0)), now = need.length > 1 ? start[0] - start[1] : start[0] - R;
  const worst = Math.max(a.top - b.low, b.top - a.low);
  if (Math.abs(now) > level) { const axle = need.length > 1 ? (now < 0 ? 0 : 1) : 0, want = need.length > 1 ? Math.max(a.mean, b.mean) : R; return { ...base, axle, why: now < 0 || need.length > 1 ? 'low' : 'high', gap: ring(axle).map(p => [axle + (p[0] - axle) * want / R, p[1] * want / R]) }; }
  if (worst > level + .06) { const axle = need.length > 1 && b.bump > a.bump ? 1 : 0; return { ...base, axle, why: 'odd', gap: ring(axle) }; }
  return { ...base, why: 'rolls' };
}
