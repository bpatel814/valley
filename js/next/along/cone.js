// A drawing that teaches her double how to pretend to be a pinecone.
// Reuse the painted poses from the outdoor story. Both cones keep their own shape.
import { Act } from './act.js';
import { scene } from '../../five/cone.js';
import { outdoorArt } from '../../data/outdoor-art.js';

export default class ConeAct extends Act {
  static place = 'snow';
  static art = Object.fromEntries(outdoorArt.cone.map((path, i) => [i + 1, path]));
  seat() { return { x: .33, size: 38, shadow: 13 }; }
  begin() {
    this.friend = this.s.add({ x: .64, h: 42, img: this.img[1], shadow: 12, z: 2 });
    this.sprig = this.s.add({ x: .27, h: 13, img: this.img[12], rot: -.25, y: -2, z: 3 });
  }
  async part(_name, i) {
    if (this.phase !== 'draw') return;
    const s = this.s;
    s.pose(this.friend, this.img[[2, 3, 4, 5][i]]);
    this.friend.h = i === 3 ? 34 : 42;
    if (this.me && !s.calm) await s.to(this.me, { rot: 0 }, 360, 'both', { rot: i % 2 ? -.18 : .18 });
  }
  async play() {
    const s = this.s;
    this.phase = 'copy';
    for (const actor of [this.me, this.friend, this.sprig]) s.drop(actor);
    this.time = 0;
    this.replay = s.add({ raw: true, draw: g => this.paint(g) });
    await s._hold(dt => {
      const prior = this.time;
      this.time = Math.min(8150, prior + dt * (prior < 3370 ? 1.5 : prior < 5880 ? 1.32 : 1.68));
      if (prior < 3180 && this.time >= 3180) s.play('sheet_swish');
      if (prior < 4480 && this.time >= 4480) s.play('ink_touch');
      if (prior < 5850 && this.time >= 5850) s.play('ink_done');
      return this.time >= 8150;
    });
    this.phase = 'peek';
  }
  paint(g) {
    const s = this.s, unit = s.u * .96;
    g.save(); g.translate(s.X(.50), s.Y(-1) - 93 * unit); g.scale(unit, unit);
    const body = (id, x, y, h, angle = 0, mirror = false) => {
      const img = this.img[id]; if (!img || h <= .1) return;
      const w = h * img.width / img.height;
      g.save(); g.translate(x, y); g.rotate(angle * Math.PI / 180);
      if (mirror) g.scale(-1, 1);
      g.drawImage(img, -w / 2, -h, w, h); g.restore();
    };
    const ink = (x, y, size, angle) => this.puppet.draw(g, x, y, size * 1.09, { rot: s.calm ? 0 : angle * Math.PI / 180 });
    const t = this.time;
    scene.paint({ ctx: g, body, ink, t: s.calm ? (t < 2100 ? 1100 : t < 4000 ? 3160 : t < 5850 ? 5300 : 6800) : t });
    g.restore();
  }
  touch(kind) {
    if (kind !== 'down') return;
    if (this.phase === 'peek') {
      this.phase = 'hiding';
      this.s.play('ink_touch'); this.time = 5300;
      void this.s.script(async () => {
        await this.s.wait(440);
        this.s.play('ink_done');
        await this.s._hold(dt => (this.time = Math.min(this.time + dt * 2, 8150)) >= 8150);
        this.phase = 'peek';
      });
    } else if (this.phase === 'copy' && this.time > 4150 && this.time < 5610) this.time = 5610;
  }
}
