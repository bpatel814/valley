// Her drawing stands beside Bear on the grass.
import { Act } from './act.js';

export class OwnAct extends Act {
  static place = 'lane';
  static art = { bear: 'riverlight/bear-sit', wow: 'riverlight/bear-wow', laugh: 'riverlight/bear-laugh' };

  seat() { return { x: 0.64, y: 0, size: 54, z: 4, from: 'base' }; }
  begin() { const s = this.s; this.bear = s.add({ img: this.img.bear, x: 0.24, y: 0, h: 27, z: 3, shadow: 10 }); this.lines = 0; }
  drawn(puppet, matched, fresh) { super.drawn(puppet, matched, fresh); const n = puppet?.lines.length || 0; if (n && !this.lines) this.s.pose(this.bear, this.img.wow); if (n > 5 && this.lines <= 5) this.s.pose(this.bear, this.img.laugh); this.lines = n; }

  // Keep her drawing beside Bear, including in portrait where centering it hides him.
  async play() {
    const s = this.s; this.phase = 'play';
    s.pose(this.bear, this.img.wow); s.play('twinkle'); await s.wait(700);
    s.pose(this.bear, this.img.laugh); await s.wait(900); this.phase = 'after';
  }
}
export default OwnAct;
