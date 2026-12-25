// sun.js - a grey wet day. Every ray she draws pushes some of it away. Then the sun is hers
// to put up and take down: up is morning, down is night, and a seed needs three mornings.
import { Act } from './act.js';

export class SunAct extends Act {
  static place = 'lane';
  static art = { peek: 'riverlight/bear-peek', sit: 'riverlight/bear-sit', wow: 'riverlight/bear-wow', laugh: 'riverlight/bear-laugh', sleep: 'riverlight/bear-sleep1', cat: 'riverlight/cat-sit', catsleep: 'riverlight/cat-sleep1', catwow: 'riverlight/cat-wow', bud: 'gags/more/shorts/bee5', flower: 'gags/more/shorts/bee4', bee: 'gags/more/shorts/bee1', beekiss: 'gags/more/shorts/bee2', cloud: 'marks/cloud', moon: 'riverlight/moon' };

  /** The far hills of this place, as a share of its painting: the sun goes down behind them. */
  get hills() { const s = this.s; return s.set ? s.set.y + s.set.h * 0.47 : 0; }
  /** The same line, as a height in the scene. */
  get rim() { return (this.s.ground - this.hills) / this.s.u; }
  /** How low she has to go before the last tip of the longest ray is behind the hills. */
  get deep() { const me = this.me; return this.rim - Math.max(18, me?.puppet ? me.puppet.round(me.from) / 100 * me.size * 1.04 + 1 : 18); }
  seat() { return { x: 0.52, y: 66, size: 52, z: 0.5, from: { x: 50, y: 50 } }; }
  begin() {
    const s = this.s; this.day = 0; this.wet = 1; this.lit = 0; this.stars = Array.from({ length: 40 }, () => [Math.random(), Math.random() * 0.55, Math.random()]);
    this.bear = s.add({ img: this.img.peek, x: 0.36, y: 0, h: 27, z: 4, shadow: 10 }); this.cat = s.add({ img: this.img.catwow, x: 0.72, y: 0, h: 21, z: 4, shadow: 8 });
    this.clouds = [[0.3, 62, 24], [0.62, 70, 28], [0.86, 58, 20], [0.12, 74, 22]].map(([x, y, h], i) => s.add({ img: this.img.cloud, x, y, h, z: 1 + i * 0.1, home: x }));

    this.drops = Array.from({ length: 40 }, () => [Math.random(), Math.random() * 110, 90 + Math.random() * 60]);
    s.tick = dt => this.weather(dt); s.behind = g => this.sky(g); s.before = g => this.rain(g);
  }
  weather(dt) {
    const s = this.s, rays = [...this.parts].filter(i => i > 0).length, want = this.phase === 'draw' ? Math.min(1, (this.parts.size ? 0.12 : 0) + rays * 0.11) : 1;
    this.lit += (want - this.lit) * Math.min(1, dt / 500); this.wet = Math.max(0, 1 - this.lit * 1.15);
    this.clouds.forEach((c, i) => { c.x = c.home + (i % 2 ? 1 : -1) * this.lit * 0.95 + Math.sin(s.t / 1600 + i) * 0.01; });
    for (const d of this.drops) { d[1] -= d[2] * dt / 1000; if (d[1] < 0) { d[1] = 110; d[0] = Math.random(); } }
    if (this.me) { this.me.alpha = 0; if (this.phase === 'draw') this.me.y = Math.min(this.rim + 29, 72); this.me.pose = { rays: { rot: s.t / 5200, sx: 1 + Math.sin(s.t / 330) * 0.03, sy: 1 + Math.sin(s.t / 330) * 0.03 } }; }
    if (this.phase === 'draw' && rays >= 4 && this.bear.img === this.img.peek) s.pose(this.bear, this.img.sit);
  }
  get night() { return this.phase === 'draw' || !this.me ? 0 : Math.max(0, Math.min(1, (this.rim + 8 - this.me.y) / 24)); }
  sky(g) {
    const s = this.s, dark = this.phase === 'draw' ? 0 : this.night;
    g.fillStyle = `rgba(66,76,112,${0.62 * this.wet})`; g.fillRect(0, 0, s.W, s.H);
    if (this.lit > 0.02 && this.me) { const x = s.X(this.me.x), y = s.Y(this.me.y), r = s.u * 95, glow = g.createRadialGradient(x, y, 0, x, y, r); glow.addColorStop(0, `rgba(255,224,130,${0.75 * this.lit * (1 - dark)})`); glow.addColorStop(1, 'rgba(255,224,130,0)'); g.fillStyle = glow; g.fillRect(0, 0, s.W, s.H); }
    if (dark > 0) { g.fillStyle = `rgba(22,24,74,${0.74 * dark})`; g.fillRect(0, 0, s.W, s.H); g.fillStyle = '#fff6cf'; for (const [x, y, q] of this.stars) { g.globalAlpha = dark * (0.5 + 0.5 * Math.sin(s.t / 500 + q * 9)); g.beginPath(); g.arc(x * s.W, y * s.H, 1.5 + q * 2.2, 0, 7); g.fill(); } g.globalAlpha = 1; }
    // Her sun is part of the sky, so the hills are in front of it.
    const me = this.me; if (me?.puppet?.layers.length) { g.save(); g.beginPath(); g.rect(0, 0, s.W, this.hills); g.clip(); me.puppet.draw(g, s.X(me.x), s.Y(me.y), me.size * s.u, { rot: me.rot, sx: me.sx, sy: me.sy, pose: me.pose, from: me.from }); g.restore(); }
    if (dark > 0 && this.img.moon) { const h = s.u * 24, w = h * this.img.moon.width / this.img.moon.height; g.globalAlpha = dark; g.drawImage(this.img.moon, s.X(0.84) - w / 2, s.Y(94) + (1 - dark) * -h, w, h); g.globalAlpha = 1; }
  }
  rain(g) { if (this.wet < 0.04) return; const s = this.s; g.save(); g.globalAlpha = this.wet * 0.8; g.strokeStyle = '#dcecff'; g.lineWidth = s.u * 0.4; g.beginPath(); for (const [x, y] of this.drops) { g.moveTo(s.X(x), s.Y(y)); g.lineTo(s.X(x) + s.u * 0.5, s.Y(y) - s.u * 4); } g.stroke(); g.restore(); }

  async part(name) {
    const s = this.s; if (name === 'sun') { s.play('stretch'); return; }
    s.play('twinkle'); const n = [...this.parts].filter(i => i > 0).length; this.room.count(n); await s.to(this.me, { size: 52 }, 300, 'back', { size: 57 });
    if (n === 8) { s.pose(this.bear, this.img.laugh); s.pose(this.cat, this.img.cat); }
  }
  touch(kind, at) {
    if (this.phase !== 'hers' && this.phase !== 'after') return; if (kind === 'down') this.taps++;
    if (kind === 'up') { this.held = false; return; }
    this.held = true; this.tapped = at.y; this.me.x += (Math.max(0.1, Math.min(0.9, at.x)) - this.me.x) * 0.6; this.me.y += (Math.max(Math.min(this.rim - 24, this.deep - 4), Math.min(90, at.y)) - this.me.y) * 0.6;
  }
  async play() {
    const s = this.s, me = this.me, n = this.many([1, 2, 3, 5, 7]); this.phase = 'play'; await s.to(me, { x: 0.5, y: this.rim + 28, size: 44 }, 700);
    this.plants = Array.from({ length: n }, (_, i) => s.add({ img: this.img.bud, x: n === 1 ? 0.54 : 0.22 + 0.56 * i / (n - 1), y: -2, h: 0.01, z: 3 - i * 0.01, shadow: 5 }));
    this.phase = 'hers'; let asleep = false;
    for (let day = 0; day < 3; day++) {
      // Down she goes...
      this.room.hint(me.x, this.rim - 14); let wait = 0; await s.until(() => { wait += 16; if (!this.held && (wait > 4600 || this.tapped < this.rim)) me.y -= 0.9; return me.y < this.deep; }, 16000); this.room.hint(null);
      if (!asleep) { asleep = true; s.play('wall_snore'); s.pose(this.bear, this.img.sleep); s.pose(this.cat, this.img.catsleep); }
      await s.wait(900); this.room.hint(me.x, this.rim + 30); wait = 0; this.tapped = null;
      // ...and up again, and everything that was waiting grows.
      await s.until(() => { wait += 16; if (!this.held && (wait > 4200 || this.tapped > this.rim + 8)) me.y += 0.95; return me.y > this.rim + 20; }, 16000); this.tapped = null; this.room.hint(null); asleep = false;
      s.play(day < 2 ? 'leaf_bite' : 'pond_drop'); s.pose(this.bear, day ? this.img.wow : this.img.sit); s.pose(this.cat, day ? this.img.catwow : this.img.cat); this.room.count(day + 1);
      await Promise.all(this.plants.map((p, i) => s.script(async () => { await s.wait(i * 90); await s.to(p, { h: [9, 21, 25][day] }, 620, 'back'); })));
    }
    // The third morning is enough.
    this.phase = 'bloom'; s.play('success');
    for (const [i, p] of this.plants.entries()) { p.img = this.img.flower; s.stars(p.x, 26, 6); void s.to(p, { h: i === n >> 1 ? 60 : 30 + (i % 3) * 6 }, 900, 'back'); await s.wait(90); }
    // Bear was standing just there.
    const big = this.plants[n >> 1]; big.z = 3.5; this.bear.z = 3.4; s.pose(this.bear, this.img.wow, false); s.play('slide_up'); void s.to(this.bear, { x: big.x, y: 52 }, 900, 'back');
    const bee = s.add({ img: this.img.bee, x: -0.1, y: 60, h: 20, z: 6 }); s.play('buzz'); await s.wait(600); await s.to(bee, { x: Math.max(0.14, me.x - 0.16), y: me.y - 8 }, 1300, 'both'); s.pose(bee, this.img.beekiss); s.play('kiss'); s.stars(me.x, me.y, 8); s.pose(this.bear, this.img.laugh); s.play('giggle');
    this.phase = 'after'; await s.wait(700);
  }
}
export default SunAct;
