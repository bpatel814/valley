// own.js - whatever she drew is the thing, and nobody guesses what it is. She says how it
// goes: on a boat, under a balloon, or with a rocket on its back.
import { Act } from './act.js';

export class OwnAct extends Act {
  static place = 'lane';
  static art = { bear: 'riverlight/bear-sit', wow: 'riverlight/bear-wow', laugh: 'riverlight/bear-laugh', reach: 'riverlight/bear-reach', cat: 'riverlight/cat-sit', catwow: 'riverlight/cat-wow', catlaugh: 'riverlight/cat-laugh', hull: 'riverlight/hull', balloon: 'stickers/draw_balloon', rocket: 'marks/rocket', fish: 'riverlight/fish', lotus: 'riverlight/lotus', bird: 'gags/plays/nest5', cloud: 'home/cloud-east', moon: 'gags/more/snow/moon5', moonup: 'gags/more/snow/moon2', dada: 'people/dada/looking', dadawow: 'people/dada/laughing' };

  seat() { return { x: 0.64, y: 0, size: 54, z: 4, from: 'base' }; }
  begin() { const s = this.s; this.bear = s.add({ img: this.img.bear, x: 0.24, y: 0, h: 27, z: 3, shadow: 10 }); s.tick = () => { if (this.me && this.phase === 'draw') this.me.rot = Math.sin(s.t / 760) * 0.03; }; this.lines = 0; }
  drawn(puppet, matched, fresh) { super.drawn(puppet, matched, fresh); const n = puppet?.lines.length || 0; if (n && !this.lines) this.s.pose(this.bear, this.img.wow); if (n > 5 && this.lines <= 5) this.s.pose(this.bear, this.img.laugh); this.lines = n; }
  touch(kind, at) { if (kind === 'down') this.taps++; this.held = kind !== 'up'; this.at = at; }

  async play() {
    const s = this.s; this.phase = 'play'; await s.to(this.me, { x: 0.5, size: 58 }, 420); s.pose(this.bear, this.img.reach);
    const how = await this.room.choose([{ id: 'boat', art: 'riverlight/hull', label: 'Put it in a boat' }, { id: 'balloon', art: 'stickers/draw_balloon', label: 'Hang it from a balloon' }, { id: 'rocket', art: 'marks/rocket', label: 'Tie a rocket on' }]);
    await s.wait(1); await this[how]();
    this.phase = 'after';
  }
  follow(speed = 0.5) { return dt => { const me = this.me, to = this.held && this.at ? this.at.x : this.auto ?? me.x, d = Math.max(0.08, Math.min(0.92, to)) - me.x, step = Math.sign(d) * Math.min(Math.abs(d), speed * dt / 1000); me.x += step; this.v = step / Math.max(1, dt) * 1000; }; }

  async boat() {
    const s = this.s, me = this.me; await s.place('water'); s.drop(this.bear); me.size = 40; me.x = 0.3; me.y = 12; me.z = 3; s.play('splash'); s.splash(0.3, 0, 1.6);
    const hull = s.add({ img: this.img.hull, x: 0.3, y: -4, h: 26, z: 4 }), cat = s.add({ img: this.img.cat, x: 0.9, y: 0, h: 20, z: 3.5 }), pad = s.add({ img: this.img.lotus, x: 0.9, y: -6, h: 13, z: 3.4 }), go = this.follow(0.34); s.before = g => { const y = s.Y(0); g.save(); g.globalAlpha = 0.32; g.fillStyle = '#35a7b8'; g.fillRect(0, y, s.W, s.H); g.restore(); };
    let on = false; s.tick = dt => { go(dt); const bob = Math.sin(s.t / 380) * 1.4 + (this.v ? Math.abs(Math.sin(s.t / 150)) * 2 : 0); hull.x = me.x; hull.y = -5 + bob; me.y = 9 + bob; me.rot = hull.rot = Math.sin(s.t / 430) * 0.05 - (this.v || 0) * 0.25; if (on) { cat.x = me.x + 13 / s.wide; cat.y = 9 + bob; cat.rot = me.rot; } if (this.v && Math.random() < 0.15) s.burst(me.x - Math.sign(this.v) * 0.12, 0, { n: 3, colors: ['#ffffff', '#bfe9f5'], size: 1.3, up: 14, out: 9, life: 400 }); };
    this.room.hint(0.62, 16); await s.until(() => { if (!this.held) this.auto = s.t % 9000 > 4500 ? 0.74 : this.auto ?? null; return me.x > 0.68; }, 14000); this.room.hint(null);
    s.play('meow'); await s.hop(cat, { x: me.x + 13 / s.wide, y: 9 }, { ms: 520, high: 20 }); on = true; s.pose(cat, this.img.catlaugh); hull.rot = 0.2; s.play('shop_wobble'); this.auto = 0.2; await s.wait(1600);
    const fish = s.add({ img: this.img.fish, x: 0.6, y: -14, h: 15, z: 5 }); s.splash(0.6, 0, 1.2); this.auto = null; await s.hop(fish, { x: me.x - 0.02, y: 24 }, { ms: 620, high: 34 }); s.play('kiss'); s.stars(me.x, 34, 8); void s.to(me, { sy: 1 }, 300, 'back', { sy: 0.86 }); await s.hop(fish, { x: 0.2, y: -18 }, { ms: 620, high: 22 }); s.splash(0.2, 0, 1.3); s.drop(fish); s.drop(pad); s.play('giggle'); this.auto = 0.5; await s.wait(700); this.auto = null;
  }
  async balloon() {
    const s = this.s, me = this.me; void s.to(me, { size: 34 }, 300); const b = s.add({ img: this.img.balloon, x: 0.5, y: 0, h: 38, z: 3 }), cloud = s.add({ img: this.img.cloud, x: 0.8, y: 78, h: 18, z: 1 }), bird = s.add({ img: this.img.bird, x: 1.2, y: 62, h: 17, z: 5, faces: 'left' }); this.up = 0; let push = 0; const go = this.follow(0.3); void cloud;
    s.play('stretch'); s.tick = dt => { go(dt); if (this.held && this.at) push = Math.max(-1, Math.min(1, (this.at.y - me.y - 20) / 30)); else push *= 0.98; me.y = Math.max(this.on ? 6 : 0, Math.min(this.on ? 36 : 30, me.y + (push * 32 + (this.lift || 0)) * dt / 1000)); me.rot = Math.sin(s.t / 620) * 0.09 - (this.v || 0) * 0.3; const top = me.y + me.puppet.box.h * me.size / 100 - 9; b.x = me.x - me.rot * 0.05; b.y = top; b.rot = me.rot * 0.6; if (this.on) { this.bear.x = me.x + 0.01; this.bear.y = me.y - 22; this.bear.rot = me.rot * 1.3; } };
    this.lift = 6; this.room.hint(0.55, 58); await s.until(() => { if (s.t % 8000 > 5000 && !this.held) this.lift = 12; return me.y > 22; }, 12000); this.room.hint(null); s.play('whoosh'); this.lift = 2; s.pose(this.bear, this.img.reach); s.play('spring'); await s.hop(this.bear, { x: me.x, y: me.y - 22 }, { ms: 460, high: 8 }); this.on = true; s.pose(this.bear, this.img.wow); await s.wait(1700);
    s.play('buzz'); await s.to(bird, { x: me.x + 0.05, y: me.y + 46 }, 1100); s.play('kiss'); void s.to(b, { sy: 1 }, 260, 'back', { sy: 0.8 }); await s.wait(600); s.play('pop'); s.drop(b); s.stars(me.x, me.y + 40, 12); s.shake = 0.6; this.lift = -46; push = 0; s.play('slide_up'); await s.to(bird, { y: 120 }, 500, 'in'); await s.until(() => me.y <= 7, 3000); this.on = false; this.bear.y = 0; this.bear.rot = 0; me.y = 0; s.tick = null; s.pose(this.bear, this.img.laugh); s.play('shop_plop'); me.rot = 0; await s.hop(me, { x: this.bear.x > 0.5 ? this.bear.x - 0.24 : this.bear.x + 0.24, y: 0 }, { ms: 420, high: 14 }); s.play('giggle'); await s.wait(500);
  }
  async rocket() {
    const s = this.s, me = this.me, r = s.add({ img: this.img.rocket, x: me.x, y: 2, h: 52, z: 3 }); me.size = 42; let dark = 0; const stars = Array.from({ length: 60 }, () => [Math.random(), Math.random(), Math.random()]);
    s.behind = g => { if (!dark) return; g.fillStyle = `rgba(20,20,66,${dark * 0.96})`; g.fillRect(0, 0, s.W, s.H); g.fillStyle = '#fff6cf'; for (const [x, y, q] of stars) { g.globalAlpha = dark; g.beginPath(); g.arc(x * s.W, ((y + s.t / 9000 * (this.fast ? 6 : 0.2)) % 1) * s.H, 1.4 + q * 2.4, 0, 7); g.fill(); } g.globalAlpha = 1; };
    s.tick = () => { me.x = r.x + 0.005; me.y = r.y + 7; me.rot = r.rot; if (this.fire) s.burst(r.x, r.y, { n: 3, colors: ['#ffd45c', '#ff9d4a', '#ff6b4a'], size: 2.6, up: -34, out: 9, fall: -8, life: 340 }); };
    // She counts it down.
    for (let n = 5; n > 0; n--) { this.room.hint(r.x, 26); await this.forTouch(n === 5 ? 5200 : 2200); this.room.hint(null); this.room.count(n); s.play('tap'); s.shake = (6 - n) * 0.12; void s.to(r, { sy: 1 }, 260, 'back', { sy: 1 - (6 - n) * 0.03 }); await s.wait(260); }
    s.pose(this.bear, this.img.wow); this.fire = true; s.play('rocket'); s.shake = 1; await s.to(r, { y: 14 }, 700, 'in'); await s.to(r, { y: 130 }, 620, 'in'); s.drop(this.bear); this.fast = true; await s.to({ set v(v) { dark = v; } , get v() { return dark; } }, { v: 1 }, 400); r.y = -60; const moon = s.add({ img: this.img.moon, x: 0.7, y: 140, h: 44, z: 2 });
    await s.to(r, { y: 22, x: 0.36 }, 1100, 'out'); this.fast = false; void s.to(moon, { y: 30 }, 1200, 'back'); await s.wait(900); s.play('snore'); await s.wait(700);
    this.room.hint(0.7, 48); await this.forTouch(4600); this.room.hint(null); await s.to(r, { x: 0.58, y: 38, rot: 0.3 }, 520, 'in'); s.play('boing'); s.pose(moon, this.img.moonup); s.stars(0.64, 60, 14); s.shake = 0.6; s.play('mandir_choo'); this.fire = false;
    void s.to(moon, { y: 150 }, 900, 'in'); await s.to(r, { y: 160, x: 0.4, rot: 9.42 }, 620, 'in'); await s.to({ set v(v) { dark = v; }, get v() { return dark; } }, { v: 0 }, 400); r.alpha = 0;
    const dada = s.add({ img: this.img.dada, x: 0.4, y: 0, h: 58, z: 3, shadow: 14 }); s.tick = null; me.rot = 0; me.x = 0.4; me.y = 130; s.play('fall_whistle'); await s.to(me, { y: 52, size: 40 }, 620, 'in'); s.play('shop_thunk'); s.pose(dada, this.img.dadawow); await s.to(dada, { sy: 1 }, 360, 'back', { sy: 0.8 }); s.play('giggle'); s.tick = () => { me.rot = Math.sin(s.t / 300) * 0.06; }; await s.wait(500);
  }
}
export default OwnAct;
