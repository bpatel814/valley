// The kite, its string and a rival's string. Pure: no page, no clock, no sound.
// Every length is in screen heights (H). Every time is in seconds.
//
//   const f = new Sky({ hand: [.30, .66], wide: 1.44 });
//   f.grab(); f.pull(d); f.letGo(); f.step(dt);
//
// Her finger holds the string. Moving it AWAY from the kite pulls string in and the kite
// climbs. Moving it TOWARD the kite, or lifting it off, lets string out: the kite goes
// further away and sinks. Nobody touching the string means the kite comes down.
export const TUNE = Object.freeze({
  climb: .74,       // radians a second of lift, for each H of string pulled in one second
  takeIn: .25,      // how much shorter the string gets for each H of finger travel
  feed: .75,        // how much longer it gets for each H of finger moved toward the kite
  runs: .17,        // H a second that the wind takes while nobody holds it
  sinkHeld: .05, sinkFree: .11, sinkLeft: .035,   // feeding out, just let go, left alone
  leftAfter: 2.0,   // seconds without a real stroke before "left alone" begins
  topPull: 1.35,    // a faster hand than this many H a second does no more
  real: 70 / 820,   // same CSS pixels in both orientations
  scrub: .4,        // turning round sooner than this without lifting her finger is scribbling: the kite only shivers
  low: 0, high: 1.25, roof: .50, short: .26, long: 1.05,   // the angle and the string stay inside these; `roof` is how far above her hand the good wind ends
  toss: 130 / 820,  // the first pull has to be this long, or the kite flops on Daddy's head
  rub: .30,         // how fast a moving string wears the one it crosses
});
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Where two straight strings cross: how far along each, or null. */
export function crossing(a, b, c, d) {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], n = rx * sy - ry * sx;
  if (Math.abs(n) < 1e-6) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / n, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / n;
  return t > .08 && t < .97 && u > .05 && u < .995 ? { t, u, at: [a[0] + rx * t, a[1] + ry * t] } : null;
}

export class Sky {
  constructor({ hand = [.30, .66], wide = 1.44, tune = {} } = {}) {
    Object.assign(this, { hand, wide, k: { ...TUNE, ...tune }, t: 0, angle: .12, string: .34, spin: 0, held: false, still: 9, stroke: 0, way: 0, turned: 0, scrubbing: false, moving: 0, flying: false, wear: 0, rival: null, owed: 0, cut: null });
  }
  get kite() { return [clamp(this.hand[0] + Math.cos(this.angle) * this.string, .1, this.wide - .115), this.hand[1] - Math.sin(this.angle) * this.string]; }
  grab() { this.held = true; this.stroke = this.owed = this.way = 0; this.scrubbing = false; }
  letGo() { this.held = false; this.stroke = this.owed = 0; }
  /** `d`: how far her finger went since the last call, away from the kite (+) or toward it (-), in H. */
  pull(d) { if (this.held) this.owed += d; }
  step(dt) {
    if (dt <= 0) return;
    const k = this.k; this.t += dt; const d = this.held ? this.owed : 0; this.owed = 0;
    // One stroke is one way. Turning round begins another.
    if (d && Math.sign(d) !== this.way) { this.scrubbing = !!this.way && this.t - this.turned < k.scrub; this.way = Math.sign(d); this.turned = this.t; this.stroke = 0; }
    this.stroke += Math.abs(d);
    if (this.t - this.turned >= k.scrub) this.scrubbing = false;
    const counts = this.stroke + 1e-9 >= k.real && !this.scrubbing;
    const v = this.speed = counts ? clamp(d / dt, -k.topPull, k.topPull) : 0;
    if (v) this.worked = true;
    if (!this.flying) return;
    this.still = v ? 0 : this.still + dt; const resting = this.still < k.leftAfter; // a tap is not a stroke, so it resets nothing
    if (v > 0) this.string -= v * k.takeIn * dt; else if (v < 0) this.string -= v * k.feed * dt; else if (!this.held) this.string += k.runs * dt;
    const want = v > 0 ? v * k.climb * (1.25 - .55 * this.angle / k.high) :
      -(v < 0 ? k.sinkHeld + .10 : resting ? k.sinkFree : k.sinkLeft);
    if (this.held && !v) this.spin = 0;
    else this.spin += (want - this.spin) * Math.min(1, dt * (want > this.spin ? 11 : 4.5));
    this.string = clamp(this.string, k.short, k.long); const top = Math.min(k.high, Math.asin(Math.min(1, k.roof / this.string)));
    this.angle = clamp(this.angle + this.spin * dt, k.low, top); if (this.angle === top && this.spin > 0) this.spin = 0;
    this.moving += ((counts ? Math.min(1, Math.abs(v) / .45) : this.worked && !this.held && this.still < .8 ? .55 : 0) - this.moving) * Math.min(1, dt * 7);
    this.down = this.kite[1] > this.hand[1] - .035; this.fight(dt);
  }
  /** The first pull, while somebody holds the kite for her. 'up', or null for a flop. */
  launch(far) {
    // Converting a 130px move to the current roof and back can lose an ULP.
    if (far + 1e-9 < this.k.toss || !Number.isFinite(far)) return null;
    this.flying = true;
    this.angle = .62;
    this.string = .5;
    this.spin = .5;
    this.still = 0;
    return 'up';
  }

  // ---- a rival -------------------------------------------------------------------------
  // rival: { from:[x,y], strong, rhythm:[rest, warn, yank], tough, at, kite, wear }
  // The string that slides wears the one that stands still. While the rival yanks (after a
  // clear warning), pulling against him wears both; letting out lets his slide past.
  meet(r) { this.rival = { wear: 0, clock: 0, phase: 'rest', kite: [this.wide + .1, .2], crossed: null, ...r }; }
  fight(dt) {
    const r = this.rival, k = this.k; if (!r || r.wear >= 1 || this.wear >= 1) return;
    const [rest, warn, yank] = r.rhythm; r.clock += dt;
    // He flies so that his string lies across hers, about two thirds of the way up, where she can see it.
    const me = this.kite, on = [this.hand[0] + (me[0] - this.hand[0]) * .66, this.hand[1] + (me[1] - this.hand[1]) * .66], goal = this.down ? [this.wide - .22, this.hand[1] - .42] : [Math.max(.12, on[0] - .17), Math.max(this.hand[1] - k.roof, on[1] - .10 + Math.sin(this.t * 1.3) * .012)];
    // A steady series of fast pulls brings the sail very close. The old
    // fixed vertical offset could take the other line right over the tip.
    // Aim back through the same point from the other flyer's actual hand.
    if (!this.down && this.string < .50) {
      const along = (on[0] - goal[0]) / Math.max(.08,r.from[0] - on[0]);
      const through = on[1] + (on[1] - r.from[1]) * along;
      goal[1] += (clamp(through,this.hand[1]-k.roof,this.hand[1]-.06) - goal[1]) *
        clamp((.50-this.string)/.12,0,1);
    }
    const go = Math.min(1, dt * (r.crossed ? 3 : 1.1)); r.kite = [r.kite[0] + (goal[0] - r.kite[0]) * go, r.kite[1] + (goal[1] - r.kite[1]) * go];
    r.crossed = this.down ? null : crossing(this.hand, me, r.from, r.kite);
    if (!r.crossed) { r.clock = 0; r.phase = 'rest'; return; }
    const at = r.clock % (rest + warn + yank); r.phase = at < rest ? 'rest' : at < rest + warn ? 'warn' : 'yank';
    if (r.gentle && this.wear >= .72) r.resting = true;
    if (r.resting) r.phase = 'rest';
    const mine = this.moving, his = r.phase === 'yank' ? 1 : .12, out = this.way < 0 && this.held || !this.held && this.still < 1.2;
    // Stopping, including a flurry of short jabs, cannot finish the last thread.
    if (this.worked && this.still < .8 && !this.scrubbing)
      r.wear += this.k.rub * mine * (r.phase === 'yank' && !out ? .25 : 1) / r.tough * dt;
    if (!r.resting) this.wear += this.k.rub * r.strong * (r.phase === 'yank' ? (out ? .08 : his) : Math.max(0, .5 - mine) * .5) * dt;
    if (r.wear >= 1) { r.wear = 1; this.cut = 'his'; } else if (this.wear >= 1) { this.wear = 1; this.cut = 'hers'; }
  }
}
export default Sky;
