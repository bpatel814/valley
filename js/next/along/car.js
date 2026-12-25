// car.js - Mama is ready to drive and there is no car. Hers rolls on the wheels she drew:
// a round one purrs, a lumpy one bumps, and everybody on the roof feels it.
import { Act } from './act.js';
import { PLACES } from './stage.js';

const RIDERS = [['bear', 21], ['penguin', 19], ['rabbit', 22], ['chick', 18], ['kitty', 20], ['squirrel', 19], ['cat', 19]];
export class CarAct extends Act {
  static place = 'lane';
  static art = { mama: 'people/mama/looking', drive: 'people/mama/drive', cheer: 'people/mama/kite-cheer', bear: 'riverlight/bear-sit', penguin: 'gags/more/snow/roll1', rabbit: 'gags/more/snow/ears4', chick: 'gags/plays/nest6', kitty: 'home/plush_unicorn_kitty_idle', squirrel: 'gags/more/snow/pine1', cat: 'riverlight/cat-sit',
    bearfall: 'riverlight/bear-land', penguinfall: 'gags/more/snow/roll2', rabbitfall: 'gags/more/snow/ears5', chickfall: 'gags/plays/nest4', squirrelfall: 'gags/more/snow/pine3', catfall: 'riverlight/cat-land' };

  seat() { return { x: 0.52, y: 0, size: 62, z: 5, from: { x: 50, y: 84 } }; }
  begin() {
    const s = this.s; this.turn = 0; this.speed = 0; this.stack = []; this.bump = 0;
    this.mama = s.add({ img: this.img.mama, x: 0.26, y: 0, h: 42, z: 3, shadow: 10 });
    s.tick = dt => this.roll(dt);
    void s.script(async () => { while (!this.parts.size && this.phase === 'draw') { await s.wait(1900); await s.to(this.mama, { rot: 0.05 }, 300); await s.to(this.mama, { rot: 0 }, 300); } });
  }
  roll(dt) {
    const me = this.me, s = this.s; if (!me?.puppet) return;
    const both = this.has('wheel') && this.has('other wheel'), v = this.speed; this.turn += v * dt / 1000;
    me.pose = { back: this.turn, front: this.turn };
    // How high each end stands is how far her own wheel reaches down just now.
    const a = me.puppet.reach('back', this.turn), b = me.puppet.reach('front', this.turn), k = me.size / 100, flat = me.puppet.layer('back')?.box.h / 2 || 11;
    if (both) { this.bump = ((a + b) / 2 - flat) * k; me.y = this.bump + (this.jump || 0); me.rot = Math.atan2((b - a) * k * (me.mirror ? -1 : 1), 44 * k) * -1 + (this.tip || 0); }
    else if (this.phase === 'draw') me.rot = this.has('wheel') ? 0.09 : this.has('other wheel') ? -0.09 : 0;
    if (this.driver) { this.driver.x = me.x; this.driver.y = me.y; this.driver.rot = me.rot; }
    let top = me.y + me.size * 0.67; this.stack.forEach((r, i) => { if (r.loose) return; const sway = Math.sin(s.t / 260 + i * 0.7) * 0.006 * i * Math.min(1, Math.abs(v) / 4 + 0.15); r.x = me.x + sway - me.rot * 0.02 * i; r.y = top + Math.max(0, this.bump) * (0.6 + i * 0.25); r.rot = me.rot * 0.5 + sway * 6; top += r.h * 0.62; });
  }
  async part(name) {
    const s = this.s, me = this.me;
    if (name === 'body') { s.play('shop_thunk'); await s.to(me, { sy: 1 }, 300, 'back', { sy: 0.8 }); }
    else if (name === 'top') { s.play('pop'); s.pose(this.mama, this.img.cheer); await s.to(me, { sx: 1 }, 300, 'back', { sx: 1.07 }); }
    else { s.play('market_fix'); await s.to(me, { sy: 1 }, 380, 'back', { sy: 0.86 }); if (this.has('wheel') && this.has('other wheel')) { this.speed = 5; await s.to(me, { x: 0.6 }, 500); this.speed = -5; await s.to(me, { x: 0.52 }, 500); this.speed = 0; s.play('market_roll'); } }
  }
  touch(kind, at) { if (kind === 'down') { this.taps++; if (this.phase === 'after') { this.s.play('beep'); void this.s.script(async () => { await this.s.to(this, { jump: 7 }, 140, 'out'); await this.s.to(this, { jump: 0 }, 240, 'bounce'); }); } } if (this.phase === 'drive') if (kind !== 'up') this.pull = Math.max(this.pull ?? 0, at.x + 0.1); }

  /** She leads the car with a finger; it goes where the finger is, and stops for people. */
  async driveTo(x, ms = 9000) {
    const s = this.s, me = this.me; this.phase = 'drive'; this.room.hint(Math.min(0.92, me.x + 0.24), 16); let idle = 0, humming = 0; this.pull = null;
    await s._hold(dt => {
      idle += dt; const free = idle > 4200, to = this.pull != null ? Math.max(me.x, Math.min(x + 0.05, this.pull)) : free ? x : me.x, far = to - me.x;
      if (this.pull != null) { idle = Math.min(idle, 3000); }
      const v = Math.min(0.42, Math.max(0, far) * 3.2) * (far > 0.004 ? 1 : 0), dx = v * dt / 1000; me.x += dx; this.speed = v * s.wide / (11 * me.size / 100) ;
      humming += dt; if (v > 0.05 && humming > 1050) { humming = 0; s.play('market_roll'); if (Math.abs(this.bump) > 0.7) s.burst(me.x - 0.14, 1, { n: 2, colors: ['#e9d3b4'], size: 1.4, up: 9, out: 7, life: 420 }); }
      return me.x >= x - 0.006 || (ms -= dt) <= 0;
    });
    this.room.hint(null); this.speed = 0; this.phase = 'play';
  }
  async play() {
    const s = this.s, me = this.me; this.phase = 'play'; if (me.puppet.flip) me.mirror = !me.mirror;
    // Mama sits down in the car she drew.
    await s.hop(this.mama, { x: me.x, y: me.size * 0.5 }, { ms: 520, high: 24 }); s.drop(this.mama);
    const img = this.img.drive, k = me.size / 100;   // seen through her own window: above the doors, under the roof
    this.driver = s.add({ x: me.x, y: 0, z: 5.5, draw: (g, u) => { if (!img) return; const q = k * u, h = 62 * q, w = h * img.width / img.height; g.beginPath(); g.moveTo(-21 * q, -42 * q); g.lineTo(-14 * q, -62 * q); g.lineTo(14 * q, -62 * q); g.lineTo(23 * q, -42 * q); g.closePath(); g.fillStyle = '#dff3fb'; g.fill(); g.clip(); g.drawImage(img, -w * 0.44, -63 * q + Math.abs(Math.sin(this.turn)) * q, w, h); } });
    s.play('beep');
    const n = this.many([3, 4, 5, 6, 7]), stops = [[0.16, 0.52], [0.86]], places = ['lane', 'snow', 'beach']; let i = 0;
    const narrow = s.wide < 110, home = narrow ? 0.22 : 0.13, first = narrow ? 0.52 : 0.42;   // whole enough in the picture while it waits for her
    await s.to(me, { x: home }, 500); void Promise.all(places.map(p => PLACES[p] && s.constructor && null));
    for (let place = 0; place < 3 && i < n; place++) {
      const here = Math.ceil((n - i) / (3 - place)), waiting = Array.from({ length: here }, (_, k) => { const [who, h] = RIDERS[i + k]; return s.add({ who, img: this.img[who], x: here === 1 ? 0.62 : first + k * ((0.82 - first) / Math.max(1, here - 1)), h, z: 6, shadow: h * 0.35 }); });
      for (const r of waiting) {
        void s.script(async () => { while (!r.up) { await s.hop(r, {}, { high: 4, ms: 300 }); await s.wait(500); } });
        await this.driveTo(r.x - 0.17); r.up = true; s.play('spring'); const top = me.y + me.size * 0.67 + this.stack.reduce((sum, q) => sum + q.h * 0.62, 0); await s.wait(180);
        await s.hop(r, { x: me.x, y: top }, { ms: 480, high: 14 }); r.z = 5 - this.stack.length * 0.01; r.shadow = 0; this.stack.push(r); i++; this.room.count(this.stack.length); void s.to(me, { sy: 1 }, 260, 'back', { sy: 0.92 });
      }
      if (i < n) { /* off by itself while it is still whole in the picture, never parked half out of it */ await this.driveTo(Math.max(me.x + 0.05, 0.72)); this.speed = 14; await s.to(me, { x: 1.35 }, 420, 'in'); await s.place(places[place + 1]); me.x = -0.32; await s.to(me, { x: home }, 620, 'out'); this.speed = 0; }
    }
    // Off the last little hill, a stop, and the whole tower keeps going.
    await this.driveTo(0.72); s.play('squeak'); s.shake = 0.6; this.tip = 0; void s.to(this, { tip: 0.16 }, 160); const n2 = this.stack.length;
    this.stack.forEach((r, k) => { r.loose = true; r.z = 7 + k * 0.1; void s.script(async () => { await s.wait(k * 60); const land = 0.94 - (n2 - 1 - k) * (0.72 / Math.max(1, n2 - 1)); await s.hop(r, { x: Math.max(0.06, land), y: 0 }, { ms: 700 + k * 70, high: 22 + k * 6 }); const fall = this.img[r.who + 'fall']; if (fall) s.pose(r, fall, false); r.rot = 0; r.shadow = r.h * 0.35; s.play(k % 2 ? 'wall_toe' : 'wall_step'); s.burst(r.x, 1, { n: 7, colors: ['#ffe2a6', '#ffffff'], size: 1.7, up: 16, out: 16, life: 520 }); await s.to(r, { sy: 1 }, 300, 'back', { sy: 0.65 }); }); });
    await s.wait(420); await s.to(this, { tip: 0 }, 260, 'back'); this.stack = [];
    // And the wheels go home by themselves.
    await s.wait(700); for (const [layer, to] of [['front', 1.2], ['back', -0.2]]) {
      const l = me.puppet.layer(layer); if (!l) continue; const k = me.size / 100, w = s.add({ draw: (g, u) => { const q = k * u; g.save(); g.scale(q, q); g.translate(-l.at.x, -l.at.y); g.drawImage(l.canvas, -14, -14, 128, 128); g.restore(); }, x: me.x + (l.at.x - 50) * k / s.wide, y: l.box.h / 2 * k, z: 8, h: 10 });
      this.gone ||= {}; this.gone[layer] = true; s.play('spring'); void s.to(w, { x: to, rot: (to - w.x) * s.wide / (11 * k) }, 1500, 'in'); await s.wait(200);
    }
    this.phase = 'wheels'; const tick = s.tick; s.tick = dt => { tick(dt); me.pose = { back: { hide: true }, front: { hide: true } }; me.y = this.sunk + (this.jump || 0); me.rot = 0; if (this.driver) { this.driver.y = me.y; this.driver.rot = 0; } };
    this.jump = 0;
    this.sunk = 0; await s.to(this, { sunk: -10 * me.size / 100 }, 240, 'in'); s.play('shop_thunk'); s.shake = 0.5; await s.to(me, { sy: 1 }, 320, 'back', { sy: 0.8 }); s.play('giggle'); this.phase = 'after'; await s.wait(700);
  }
}
export default CarAct;
