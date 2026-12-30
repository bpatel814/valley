import { ensure, effectsGain, isMuted } from '../../audio/sfx.js';
import { kiteSound } from '../../world/kite-sounds.js';

// A continuous gesture should not fire a train of independent sound clips.
// Filter a short buffer of air instead. The source lives only during flight.
export class StringSound {
  cue(name) {
    const now = performance.now();
    if (this.last?.name === name && now-this.last.time < 500) return;
    this.last = {name,time:now};
    kiteSound(name);
  }
  start() {
    const c = ensure();
    if (!c || c.state !== 'running') return;
    const buffer = c.createBuffer(1,c.sampleRate,c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i=0; i<data.length; i++) data[i] = Math.random()*2-1;
    const source = c.createBufferSource();
    source.buffer = buffer; source.loop = true;
    const band = (frequency,q) => {
      const f = c.createBiquadFilter(), amp = c.createGain();
      f.type = 'bandpass'; f.frequency.value = frequency; f.Q.value = q;
      amp.gain.value = 0;
      source.connect(f); f.connect(amp); amp.connect(c.destination);
      return (hz,level) => {
        f.frequency.setTargetAtTime(hz,c.currentTime,.08);
        amp.gain.setTargetAtTime(level,c.currentTime,.045);
      };
    };
    this.air = band(350,1);
    this.thread = band(170,24);
    this.rub = band(2700,1.4);
    source.start();
    this.source = source;
  }
  step(room) {
    try {
      if (document.hidden || isMuted() || effectsGain() === 0) return this.stop();
      const {sky:s,phase,age} = room;
      const paper = (phase === 'falling' || phase === 'lost') && age < 1.85;
      if (phase !== 'fly' && !paper && !room.lift?.active) return this.stop();
      if (!this.source) this.start();
      if (!this.source) return;
      const level = effectsGain();
      const height = Math.max(0,s.hand[1]-s.kite[1]);
      const speed = paper ? 0 : Math.abs(s.speed || 0);
      const flutter = .025+.018*Math.sin(age*37);
      this.air(paper ? 1650 : 330+500*height,level*(paper ? flutter : .014+.023*height));
      this.thread(138+speed*115,level*.088*speed);
      this.rub(2000+1200*(s.rival?.wear || 0),s.rival?.crossed ? level*.034*speed : 0);
    } catch { this.stop(); }
  }
  stop() {
    if (!this.source) return;
    try { this.source.stop(); this.source.disconnect(); } catch { /* interrupted context */ }
    this.source = this.air = this.thread = this.rub = null;
  }
}
