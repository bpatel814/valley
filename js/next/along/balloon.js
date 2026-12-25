// balloon.js - Chellar is stuck up on a cloud and Bear cannot reach. Her balloon can.
import { Act } from './act.js';

export class BalloonAct extends Act {
  static place = 'snow';
  static art = { sit: 'riverlight/bear-sit', reach: 'riverlight/bear-reach', wow: 'riverlight/bear-wow', laugh: 'riverlight/bear-laugh', land: 'riverlight/bear-land', hang: 'riverlight/bear-leap', cat: 'riverlight/cat-peek', catwow: 'riverlight/cat-wow', cathug: 'riverlight/cat-hug', catcrouch: 'riverlight/cat-crouch', catland: 'riverlight/cat-land', catleap: 'riverlight/cat-leap', catlaugh: 'riverlight/cat-laugh', cloud: 'home/cloud-east' };

  // The page's own middle is where her balloon hangs, so the string is where Bear can hold it.
  seat() { return { x: 0.33, y: 34, size: 46, z: 3, from: { x: 50, y: 70 } }; }
  begin() {
    const s = this.s; this.high = 0;
    this.cloud = s.add({ img: this.img.cloud, x: 0.62, y: 54, h: 17, z: 1 });
    this.cat = s.add({ img: this.img.cat, x: 0.62, y: 63, h: 20, z: 2 });
    this.bear = s.add({ img: this.img.reach, x: 0.22, y: 0, h: 27, z: 4, shadow: 10 });
    s.tick = () => { const sway = Math.sin(s.t / 900); this.cloud.x = this.cat.x = 0.62 + sway * 0.012; if (this.me && this.phase === 'draw') { this.me.pose = this.faces(); this.me.y = 34 + Math.sin(s.t / 520) * 1.6; this.me.rot = sway * 0.05; } };
    void s.script(async () => { while (this.phase === 'draw') { await s.wait(this.has('string') ? 3200 : 1500); if (this.phase !== 'draw') return; await s.hop(this.bear, {}, { high: this.has('string') ? 1.5 : 7, ms: 420 }); if (!this.parts.size) s.play('heel_tap'); } });
  }
  faces() { return { eyes: { sx: 1, sy: this.blink() }, string: { rot: Math.sin(this.s.t / 420) * 0.12 } }; }
  async part(name) {
    const s = this.s;
    if (name === 'balloon') { s.play('hose_swell'); s.pose(this.bear, this.img.wow); await s.wait(700); s.pose(this.bear, this.img.reach); }
    else if (name === 'string') { s.play('spring'); await s.to(this.bear, { x: 0.3 }, 300); s.pose(this.bear, this.img.laugh); this.held = true; }
    else if (name === 'smile') { s.play('giggle'); await s.to(this.me, { sx: 1, sy: 1 }, 320, 'back', { sx: 1.12, sy: 0.9 }); }
    else s.play('pond_lip');
  }
  touch(kind) { if (kind !== 'down') return; this.taps++; if (this.phase === 'after') void this.s.script(() => this.again()); }

  /** Everybody hangs from the end of her string. */
  lift(x, y) { this.bunch.forEach((b, i) => { b.x = x + this.off[i][0] / this.s.wide; b.y = y + this.off[i][1]; b.pose = this.faces(); b.rot = this.off[i][2] + Math.sin(this.s.t / 700 + i) * 0.05; }); this.bear.x = x; this.bear.y = y - 24.5; if (this.on) { this.cat.x = x + 5 / this.s.wide; this.cat.y = y - 38; } }

  async play() {
    const s = this.s, me = this.me; this.phase = 'play'; void s.to(this.cloud, { y: 56 }, 400); void s.to(this.cat, { y: 65 }, 400); let cx0 = 0.62; s.tick = () => { cx0 += (0.74 - cx0) * 0.05; this.cloud.x = cx0 + Math.sin(s.t / 900) * 0.012; if (!this.on) this.cat.x = this.cloud.x; if (this.bunch && !this.free) this.lift(this.px, this.py); };
    // On a harder page she sends up a whole bunch: today's, and the ones she drew before.
    const n = this.many([1, 2, 3, 5, 7]), size = 46 - Math.min(12, n * 2);
    this.off = Array.from({ length: n }, (_, i) => i ? [(i % 2 ? 1 : -1) * (5 + ((i + 1) >> 1) * 7), 3 + (i % 3) * 5, (i % 2 ? 1 : -1) * 0.16 * ((i + 1) >> 1)] : [0, 0, 0]);
    this.bunch = this.off.map((_o, i) => i ? s.add({ puppet: this.another(i - 1), x: 0.5, y: 34, size, z: 3 - i * 0.01, from: { x: 50, y: 95 }, pose: {} }) : me);
    me.from = { x: 50, y: 95 }; me.size = size; this.px = 0.3; this.py = 25; this.bear.x = 0.3; s.pose(this.bear, this.img.reach);
    // Each touch is a puff of air under them.
    const top = 70, puffs = 5; let up = 25;
    for (let i = 0; i < puffs; i++) {
      this.room.hint(this.px, this.py - 30); await this.forTouch(i ? 2600 : 5200); this.room.hint(null); s.play('whoosh');
      s.burst(this.px, this.py - 28, { n: 9, colors: ['#ffffff', '#e4f0ff'], size: 2, up: -16, out: 18, fall: -10, life: 600 }); if (i === 0) { s.pose(this.bear, this.img.wow); s.snow(this.px, 0, 0.7); }
      up = 25 + (top - 25) * (i + 1) / puffs; await s.to(this, { py: up + 3, px: 0.3 + 0.37 * (i + 1) / puffs }, 640, 'out'); void s.to(this, { py: up }, 420);
      if (i === 2) s.pose(this.bear, this.img.reach);
    }
    s.pose(this.cat, this.img.catwow); s.play('meow'); await s.wait(300); s.pose(this.cat, this.img.catleap, false);
    this.on = true; const cx = this.cat.x, cy = this.cat.y; let t = 0; this.on = false; await s._hold(dt => { t += dt; const u = Math.min(1, t / 380); this.cat.x = cx + (this.px + 5 / s.wide - cx) * u; this.cat.y = cy + (this.py - 38 - cy) * u + 20 * u * (1 - u); return u >= 1; });
    this.on = true; this.cat.z = 5; s.pose(this.cat, this.img.cathug, false); s.pose(this.bear, this.img.laugh, false); s.play('giggle'); await s.to(this, { py: 62 }, 300); await s.to(this, { py: 66 }, 500); await s.wait(500);
    // Cats have claws.
    this.on = false; this.cat.h = 19; const bx = this.px; s.pose(this.cat, this.img.catcrouch, false); await s.hop(this.cat, { x: bx, y: this.py + size * 0.42 }, { ms: 420, high: 9 }); s.play('paw_squeeze'); await s.wait(520);
    s.play('pond_lip'); s.stars(bx, this.py + size * 0.4, 12); s.shake = 0.7; this.free = true; s.pose(this.cat, this.img.catwow, false); s.pose(this.bear, this.img.wow, false);
    await s.wait(240); void s.script(() => this.whizz(me)); this.bunch.slice(1).forEach((b, i) => void s.script(async () => { await s.wait(120 + i * 150); await s.to(b, { y: 150, x: b.x + (i % 2 ? 0.12 : -0.12) }, 2600, 'in'); s.drop(b); }));
    s.play('fall_whistle');
    void s.script(async () => { await s.to(this.cat, { y: 0, x: bx + 0.13, rot: 6.283 }, 760, 'in'); this.cat.rot = 0; s.pose(this.cat, this.img.catland, false); this.cat.h = 17; s.snow(this.cat.x, 2, 1.4); s.play('shop_plop'); await s.to(this.cat, { sy: 1 }, 320, 'back', { sy: 0.6 }); });
    await s.to(this.bear, { y: 0, x: bx - 0.04, rot: -0.5 }, 640, 'in'); this.bear.rot = 0; s.pose(this.bear, this.img.land, false); s.snow(this.bear.x, 2, 2); s.play('shop_thunk'); s.shake = 0.9; await s.to(this.bear, { sy: 1 }, 360, 'back', { sy: 0.55 });
    await s.until(() => this.empty, 5000);
    s.pose(this.bear, this.img.laugh); s.pose(this.cat, this.img.catlaugh); this.cat.h = 22; s.play('giggle'); this.phase = 'after'; await s.wait(700);
  }
  /** Pffffft: all round the sky, smaller and smaller, and down onto Bear's nose. */
  async whizz(me) {
    const s = this.s, x = me.x, y = me.y, size = me.size; s.play('deflate'); me.z = 9; me.from = 'middle'; me.y += size * 0.4; let t = 0; const ms = s.calm ? 700 : 2500;
    await s._hold(dt => { t += dt; const u = Math.min(1, t / ms), a = u * 15, r = (1 - u * 0.55) * 0.3; me.x = Math.max(0.05, Math.min(0.95, 0.5 + (x - 0.5) * (1 - u) + Math.sin(a) * r)); me.y = y + 14 + Math.cos(a * 1.31) * 17 * (1 - u) - u * 34; me.rot = a * 1.4; me.size = size * (1 - u * 0.62); me.pose = { string: { rot: Math.sin(t / 30) * 0.7 } }; if (Math.random() < 0.4) s.burst(me.x, me.y, { n: 1, colors: ['#ffffff'], size: 1.2, up: 4, out: 6, fall: 0, life: 400 }); return u >= 1; });
    await s.to(me, { x: this.bear.x, y: 27, rot: 0.25, sx: 1.25, sy: 0.7 }, 700, 'both'); s.play('shop_plop'); this.empty = true;
  }
  /** Blow it up again and let it go, as often as she likes. */
  async again() { if (this.blowing) return; this.blowing = true; const s = this.s, me = this.me, size = me.size; s.play('hose_swell'); await s.to(me, { size: size * 2.1, y: 44, sx: 1, sy: 1, rot: 0 }, 520, 'back'); await s.wait(120); this.empty = false; await this.whizz(me); me.size = size; this.blowing = false; }
}
export default BalloonAct;
