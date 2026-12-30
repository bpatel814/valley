// patience.js - she is never left alone when she is stuck, and never hurried.
//
// One small clock for every room. It only runs while nothing is happening: her hand, a
// voice or a joke puts it back to nothing. `key` is where she has got to. The moment that
// changes she has moved on, and help starts again from the beginning. While it stays the
// same, four helps come further and further apart, then the room settles:
//
//   first    a small sign (something wriggles, or somebody looks at it)
//   again    the hand shows the move itself
//   later    ...and again, without a sound
//   rest     one last silent showing, then nothing until she touches or moves on
//
// Rooms ask `shown` what to do: 1 is a sign, 2 and more is the real move. `hushed` says
// the sounds have had their turn, so from there on help is only seen.
export const LATER = 14000, REST = 26000, FUMBLES = 3, FUMBLE_WAIT = 1500;

export class Patience {
  constructor(first = 5200, again = 9000) { Object.assign(this, { first, again, quiet: 0, shown: 0, offers: 0, fumbles: 0 }); }
  /** How long a stall has to last before the next help. */
  get wait() {
    if (this.shown >= 4) return Infinity;
    const n = this.shown, ms = n === 0 ? this.first : n === 1 ? this.again : n === 2 ? Math.max(LATER, this.again) : REST;
    return this.fumbles >= FUMBLES ? Math.min(ms, FUMBLE_WAIT) : ms;
  }
  get hushed() { return this.offers > 2 || this.shown > 2; }
  /** Called every frame or so. True when it is time to help. */
  tick(dt, key, busy) {
    if (key !== this.key) { this.key = key; this.touch(); this.fumbles = this.offers = 0; }
    if (busy) { this.quiet = 0; return false; }
    const wait = this.wait;
    if (wait === Infinity) return false;
    this.quiet += dt; if (this.quiet < wait) return false;
    this.quiet = 0; this.fumbles = 0; this.shown++; this.offers++; return true;
  }
  /** A touch wakes the visual cues, without granting two more spoken prompts. */
  touch() { this.quiet = 0; this.shown = 0; }
  /** She tapped where a tap cannot do it. After a few of those the way is shown as soon as her
   *  hand rests, and then at once the real move: she has been trying, not dreaming. */
  fumble() { this.touch(); if (++this.fumbles >= FUMBLES) this.shown = 1; }
}
