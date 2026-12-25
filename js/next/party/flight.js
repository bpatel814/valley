// A kite, its string, its tail, and whoever is holding on. Points on ropes, nothing more:
// the kite goes where it is pulled, everything else follows, swings and hangs. No page here.
//
//   kite    { x, y, vx, vy, a }     where it is and how it leans
//   tail    points under the kite, one for each flag
//   rope    rope[0] is the kite; rope[1] is where the string ends; below that everybody who
//           hangs on, each from his hands to his feet
export const GRAVITY = 1500, TOP = 1300; // nobody is ever flung faster than this, in pixels a second
const point = (x, y) => ({ x, y, px: x, py: y });

export class Flight {
  constructor({ x, y, flags = 4, gap = 40, string = 300 } = {}) {
    this.kite = { x, y, vx: 0, vy: 0, a: 0 }; this.to = { x, y }; this.gap = gap; this.string = string; this.t = 0; this.wind = 1; this.stiff = 9; this.floor = Infinity;
    this.tail = Array.from({ length: flags }, (_, i) => point(x + (i + 1) * gap * .5, y + (i + 1) * gap)); this.rope = [point(x, y), point(x, y + string)]; this.links = [string]; this.hand = null; // `string` is how long it should be; it is let out and taken in, never cut
  }
  /** Somebody takes hold of the last pair of feet. `long` is from his hands to his feet. */
  hang(long, feet = null) { const last = this.rope.at(-1); this.rope.push(feet ? point(feet.x, feet.y) : point(last.x, last.y + long)); this.links.push(long); return this.rope.length - 2; }
  drop() { this.rope.length = 2; this.links.length = 1; }
  /** `ms` later. The string's end stays in `this.hand` while somebody stands and holds it. */
  step(ms) {
    let left = Math.min(60, Math.max(0, ms)) / 1000;
    while (left > 1e-4) { const dt = Math.min(left, 1 / 90); left -= dt; this.move(dt); }
  }
  move(dt) {
    this.links[0] += (this.string - this.links[0]) * Math.min(1, dt * 2.6);
    const k = this.kite; this.t += dt; const sway = Math.sin(this.t * 1.7) * 60 * this.wind, bob = Math.cos(this.t * 2.3) * 42 * this.wind;
    k.vx += ((this.to.x - k.x) * this.stiff + sway - k.vx * 4.2) * dt; k.vy += ((this.to.y - k.y) * this.stiff + bob - k.vy * 4.2) * dt; k.x += k.vx * dt; k.y += k.vy * dt;
    const lean = Math.max(-.55, Math.min(.55, k.vx * .0011 + Math.sin(this.t * 1.9) * .05 * this.wind)); k.a += (lean - k.a) * Math.min(1, dt * 8);
    const fall = (pts, g, drag, push) => { for (const q of pts) { let vx = (q.x - q.px) * drag, vy = (q.y - q.py) * drag; const v = Math.hypot(vx, vy), top = TOP * dt; if (v > top) { vx *= top / v; vy *= top / v; } q.px = q.x; q.py = q.y; q.x += vx + push(q) * dt * dt; q.y += vy + g * dt * dt; } };
    fall(this.tail, GRAVITY * .32, .985, () => (260 + Math.sin(this.t * 3.1) * 240) * this.wind); fall(this.rope.slice(1), GRAVITY, .988, () => Math.sin(this.t * 1.3) * 120 * this.wind);
    const low = { x: k.x - Math.sin(k.a) * this.gap, y: k.y + Math.cos(k.a) * this.gap }; this.rope[0].x = k.x; this.rope[0].y = k.y;
    for (let n = 0; n < 14; n++) {
      hold(low, this.tail[0], this.gap, true); for (let i = 1; i < this.tail.length; i++) hold(this.tail[i - 1], this.tail[i], this.gap);
      if (this.hand) { Object.assign(this.rope[1], { x: this.hand.x, y: this.hand.y, px: this.hand.x, py: this.hand.y }); }
      else slack(this.rope[0], this.rope[1], this.links[0]);
      for (let i = 2; i < this.rope.length; i++) hold(this.rope[i - 1], this.rope[i], this.links[i - 1], i === 2 && !!this.hand);
    }
    // The roof is there: feet that come down on it drag along.
    for (const q of this.rope.slice(1)) if (q.y > this.floor) { q.y = this.floor; q.px += (q.x - q.px) * .3; }
  }
}
/** Two points a set way apart. `fixed`: only the second one gives. */
function hold(a, b, long, fixed = false) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, k = (d - long) / d * (fixed ? 1 : .5); if (!fixed) { a.x += dx * k; a.y += dy * k; } b.x -= dx * k; b.y -= dy * k; }
/** A string only pulls. */
function slack(a, b, long) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; if (d > long) { const k = (d - long) / d; b.x -= dx * k; b.y -= dy * k; } }
export default Flight;
