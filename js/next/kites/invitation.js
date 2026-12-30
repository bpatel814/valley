import { STEPS, eased } from './plan.js';

// Mama flies alongside first. No distance test, cut or wear until the
// player makes another deliberate pull after the invitation is in sight.
export class Invitation {
  climbs = 0;
  age = 0;
  waiting = false;
  step(sky,grip,dt,afterFirst=false) {
    if (sky.rival || sky.down) return;
    if (this.waiting) {
      this.age += dt;
      if (this.age >= 4.5) {
        this.waiting = false;
        this.climbs = 0;
      }
    }
    if (!grip || grip.climbed || sky.speed <= 0 || sky.scrubbing) return;
    grip.climbed = true;
    if (this.waiting) return this.age >= .44 && this.age < 3.9;
    if (++this.climbs === (afterFirst ? 6 : 3)) {
      this.waiting = true;
      this.age = 0;
    }
  }
  visitor(state,sky,L,still,spec=eased(STEPS[4],state.losses)) {
    if (!this.waiting && !sky.rival) return null;
    const [x,y] = sky.kite;
    const side = Math.min(L.wide-.085,x+.18);
    const dy = (x+.12>side ? -.12 : 0) + (still ? 0 : Math.sin(this.age*8)*.017);
    const t = still ? 1 : Math.min(1,this.age/.44,Math.max(0,(4.5-this.age)/.6));
    const kite = [side, Math.min(L.hand[1]-.09,Math.max(L.hand[1]-.5,y+dy))];
    return {...spec, from:L.other, wear:state.wear[spec.who] || 0,
      kite:kite.map((p,i)=>L.invite[i]+(p-L.invite[i])*t)};
  }
  reset() {
    this.climbs=0;
    this.waiting=false;
    this.age=0;
  }
}

export function ropeVisible(s) {
  return !!(s.now.won || s.cuts || s.rope.got.length || s.lifts.length);
}
