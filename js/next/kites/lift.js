import { Sky } from './flight.js';
import { Flight } from '../party/flight.js';
import { lineOfPegs } from './plan.js';

const clamp = x => Math.max(0,Math.min(1,x));
const mix = (a,b,u) => [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];

// Sky supplies the lift, Flight's short pendulum puts his weight below his fists.
// The first tug raises his shoes, then the cluster waits for her to take the string.
export class Lift {
  constructor(L,state,rope) {
    this.state = state;
    this.colors = state.replay ? ['blue','green','orange','pink','yellow'] : rope.got.slice();
    // A whole passenger weighs more than a single sheet of paper.
    this.sky = new Sky({...L, tune:{climb:.5,runs:.12,roof:.45,sinkLeft:.17}});
    this.sky.launch(.3);
    Object.assign(this.sky,{angle:.32,string:.34,spin:0});
    this.t = 0;
    this.active = false;
    this.resize(L);
  }
  resize(L) {
    this.L = L;
    this.sky.hand = L.hand;
    this.sky.wide = L.wide;
    const [x,y] = this.at;
    this.hang = new Flight({x:x*L.U,y:y*L.U,string:30});
    this.hang.hang(.19*L.U);
  }
  get at() {
    const {L,sky} = this;
    const up = clamp((L.hand[1]-sky.kite[1]-.035)/.415);
    const east = clamp(Math.cos(sky.angle)*sky.string/1.02);
    const landing = L.floor-.25;
    const pos = [L.wide*(.307+.59*east), landing-(landing-.393)*up];
    return mix([L.dada[0],L.dada[1]-.29],pos,clamp((this.t-.32)/.72));
  }
  balloons() {
    const [x,y] = this.at;
    const pegs = lineOfPegs(this.L,this.colors.length);
    const center = (this.colors.length-1)/2;
    return this.colors.map((color,i) => {
      const side = i-center;
      const end = [x+side*.067,y-.16+.015*Math.abs(side)-(i%2 ? .066 : 0)];
      const start = this.state.replay ? [this.L.wide*.25+i*.087,.12] : pegs[i];
      return {color,p:mix(start,end,clamp((this.t-.18)/.81))};
    });
  }
  step(dt) {
    this.t += dt;
    const s = this.sky;
    if (s.held || this.active) {
      const {angle,string,spin} = s;
      s.step(dt);
      this.active ||= s.worked;
      if (!this.active) Object.assign(s,{angle,string,spin,down:false});
    }
    const [x,y] = this.at;
    this.hang.hand = {x:x*this.L.U,y:y*this.L.U};
    this.hang.step(dt*1000);
    const end = this.hang.rope.at(-1);
    this.lean = Math.atan2(this.hang.hand.x-end.x,end.y-this.hang.hand.y);
    if (!this.active) return;
    if (s.hand[1]-s.kite[1] > .432) this.cloud = true;
    if (s.down && this.t > 1) return this.cloud ? 'cloud' : x > .765*this.L.wide ? 'far' : 'near';
  }
}
