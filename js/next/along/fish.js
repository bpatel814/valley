// fish.js - Chellar has been staring at an empty pond all morning.
import { Act } from './act.js';

export class FishAct extends Act {
  static place = 'water';
  static art = { sit: 'riverlight/cat-sit', peek: 'riverlight/cat-peek', wow: 'riverlight/cat-wow', reach: 'riverlight/cat-reach', crouch: 'riverlight/cat-crouch', leap: 'riverlight/cat-leap', laugh: 'riverlight/cat-laugh', hug: 'riverlight/cat-hug', dock: 'river-run/dock-v1', lotus: 'riverlight/lotus' };

  seat() { return { x: 0.62, y: -9, size: 50, z: 2, from: 'middle' }; }
  begin() {
    const s = this.s; this.wave = 0;
    this.dock = s.add({ img: this.img.dock, x: 0.16, y: -10, h: 15, z: 1 });
    this.cat = s.add({ img: this.img.peek, x: 0.2, y: 2.4, h: 27, z: 4 });
    s.add({ img: this.img.lotus, x: 0.9, y: -16, h: 8, z: 7 });
    s.tick = dt => this.swim(dt); s.before = g => this.water(g);
    void s.script(async () => { while (!this.me && this.phase === 'draw') { await s.wait(2300); await s.to(this.cat, { rot: 0.06 }, 420); await s.wait(500); await s.to(this.cat, { rot: 0 }, 420); } });
  }
  /** The near water lies over whatever is in it, so her fish is really in the pond. */
  water(g) {
    const s = this.s, y = s.Y(0); g.save(); g.globalAlpha = 0.34; g.fillStyle = '#35a7b8'; g.beginPath(); g.moveTo(0, s.H); g.lineTo(0, y);
    for (let x = 0; x <= s.W + 20; x += 20) g.lineTo(x, y + Math.sin(x / 46 + s.t / 520) * s.u * 0.7); g.lineTo(s.W, s.H); g.fill(); g.globalAlpha = 0.5; g.strokeStyle = '#eafcff'; g.lineWidth = Math.max(1.5, s.u * 0.4); g.beginPath();
    for (let x = 0; x <= s.W + 20; x += 20) { const yy = y + Math.sin(x / 46 + s.t / 520) * s.u * 0.7; x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); g.restore();
  }
  // Her fish: without a tail it can only bob; without an eye it cannot see where it goes.
  swim(dt) {
    const me = this.me, s = this.s; if (!me || !me.puppet) return; const t = s.t;
    const tail = this.has('tail'), eye = this.has('eye'), wag = tail ? Math.sin(t / (this.flying ? 45 : 95)) * 0.42 : 0;
    me.pose = { tail: { rot: wag, sx: 1 - Math.abs(wag) * 0.3 }, eye: { sx: 1, sy: this.blink() }, fin: { rot: Math.sin(t / 150) * 0.25 } };
    if (this.flying || this.riding) return;
    const y0 = this.phase === 'draw' ? -9 : -11; me.y += (y0 + Math.sin(t / 460) * 1.6 - me.y) * Math.min(1, dt / 160);
    me.rot = tail ? Math.sin(t / 300) * 0.05 : Math.sin(t / 700) * 0.2;
    if (!tail) return;
    if (this.goal == null) this.goal = me.x;
    if (this.phase === 'draw' && Math.abs(this.goal - me.x) < 0.02) this.goal = 0.42 + Math.random() * 0.46;
    const go = this.goal - me.x, step = Math.sign(go) * Math.min(Math.abs(go), dt / 1000 * (this.phase === 'draw' ? 0.13 : 0.55)); me.x += step;
    if (Math.abs(go) > 0.015) this.turn(go);
    for (const [i, f] of (this.school || []).entries()) { const lead = i ? this.school[i - 1] : me; f.pose = { tail: { rot: Math.sin(t / 90 + i) * 0.42 }, eye: { sx: 1, sy: 1 } }; const gx = Math.max(0.07, Math.min(0.93, lead.x - (me.mirror === this.right ? 1 : -1) * 23 / s.wide)) - f.x; f.x += gx * Math.min(1, dt / 420); f.y += (-9 - (i % 2) * 11 + Math.sin(t / 400 + i) * 1.5 - f.y) * Math.min(1, dt / 300); f.mirror = me.mirror; }
  }
  /** The guide's fish looks left. Hers may look either way; either way it swims nose first. */
  turn(go) { const faces = this.pic.faces || -1; this.me.mirror = (go > 0) === (faces < 0); this.right = faces < 0; }

  async part(name) {
    const s = this.s, me = this.me;
    if (name === 'body') { me.y = 34; me.x = 0.62; this.flying = true; await s.to(me, { y: -9 }, 430, 'in'); this.flying = false; s.splash(me.x, 0, 1.2); s.pose(this.cat, this.img.wow); }
    else if (name === 'tail') { s.play('whoosh'); this.goal = 0.85; s.pose(this.cat, this.img.reach); }
    else if (name === 'eye') { s.play('pop'); this.goal = 0.44; await s.wait(700); s.pose(this.cat, this.img.wow); }
    else if (name === 'fin') await this.leap(Math.min(0.85, me.x + 0.2), 30);
  }

  /** Out of the water, over in an arc, and back in: nose first both ways. */
  async leap(to, high = 46, then = null) {
    if (this.flying) return; const s = this.s, me = this.me; this.flying = true; this.turn(to - me.x || 1); const right = to > me.x ? 1 : -1, x0 = me.x;
    s.splash(me.x, 0, 0.8, 'pond_dip'); let last = { x: me.x, y: me.y }; const ms = 760; let t = 0;
    await s._hold(dt => { t += dt; const u = Math.min(1, t / ms); me.x = x0 + (to - x0) * u; me.y = -9 + (high + 9) * 4 * u * (1 - u) * (s.calm ? 0.5 : 1); const dx = (me.x - last.x) * s.wide, dy = me.y - last.y; if (Math.hypot(dx, dy) > 0.2) me.rot = -Math.atan2(dy, Math.abs(dx)) * right * 0.8; last = { x: me.x, y: me.y }; then?.(u); return u >= 1; });
    me.rot = 0; this.flying = false; this.goal = to; s.splash(to, 0, 1.5);
  }

  touch(kind, at) {
    if (this.phase === 'draw') return;
    if (kind === 'down') { this.taps++; this.want = at.x; }
    if (kind !== 'up') this.goal = Math.max(0.06, Math.min(0.94, at.x));
    if (kind === 'down' && this.phase === 'after') void this.s.script(() => this.leap(Math.max(0.1, Math.min(0.9, at.x)), 42));
  }

  async play() {
    const s = this.s, cat = this.cat; this.phase = 'play'; this.goal = 0.75; void s.to(this.me, { size: 46 }, 400);
    this.school = Array.from({ length: this.many([0, 1, 2, 4, 6]) }, (_, i) => s.add({ puppet: this.another(i), x: 1.1 + i * 0.1, y: -16, size: 23 + (i % 3) * 3, z: 2, from: 'middle', pose: {}, faces: this.pic.faces }));
    s.pose(cat, this.img.crouch);
    // One: right over his head.
    this.room.hint(0.62, 30); await s.wait(500); await this.forTouch(5200); this.room.hint(null);
    const over = this.me.x > cat.x ? 0.05 : 0.5; await this.leap(over, 58, u => { if (u > 0.4 && u < 0.5) s.pose(cat, this.img.wow, false); });
    s.burst(cat.x, 26, { n: 22, colors: ['#ffffff', '#9fdff0'], size: 1.6, up: 8, out: 12, fall: 90, life: 700 }); s.play('meow'); await s.wait(700);
    // Two: he jumps too, and is not a fish.
    s.pose(cat, this.img.crouch); this.goal = 0.6; this.room.hint(0.6, 26); await s.wait(300); await this.forTouch(4600); this.room.hint(null);
    void this.leap(0.8, 44); await s.wait(170); s.pose(cat, this.img.leap, false); cat.z = 6; await s.hop(cat, { x: 0.55, y: -16 }, { ms: 760, high: 40 }); s.splash(0.55, 0, 2.3); s.shake = 0.5; cat.alpha = 0;
    for (let i = 0; i < 4; i++) { if (i % 2) s.play(i === 1 ? 'pond_drop' : 'pond_lip'); s.burst(0.55, -3, { n: 3, colors: ['#eafcff'], size: 1.1, up: 14, out: 3, fall: -6, life: 700 }); await s.wait(230); }
    // Three: her fish brings him up, on its back.
    const me = this.me; this.riding = true; me.x = 0.55; me.y = -26; me.rot = 0; cat.x = 0.55; cat.h = 24; cat.z = 1.9; s.pose(cat, this.img.laugh, false); cat.alpha = 1;
    void s.to(me, { size: 74 }, 500); s.splash(0.55, 0, 2, 'pond_dip'); const seat = () => { cat.x = me.x; cat.y = me.y + me.size * 0.17; cat.rot = me.rot; };
    const was = s.tick; s.tick = dt => { was(dt); if (this.riding) seat(); };
    await s.to(me, { y: 0 }, 620, 'back'); s.play('giggle');
    const ride = async to => { this.turn(to - me.x); const x0 = me.x, right = to > x0 ? 1 : -1; let t = 0; await s._hold(dt => { t += dt; const u = Math.min(1, t / 1500); me.x = x0 + (to - x0) * u; me.y = 1 + Math.abs(Math.sin(u * Math.PI * 2.5)) * 15 * (s.calm ? 0.4 : 1); me.rot = -Math.cos(u * Math.PI * 5) * 0.16 * right; if (Math.random() < 0.2) s.burst(me.x, 0, { n: 3, colors: ['#ffffff', '#bfe9f5'], size: 1.3, up: 18, out: 12, life: 420 }); return u >= 1; }); };
    await ride(0.86); await ride(0.18); await ride(0.52); me.rot = 0; me.y = 0; s.stars(0.52, 34, 10);
    this.ride = ride; this.phase = 'after'; this.touch = (kind, at) => { if (kind === 'down' && !this.busy) { this.busy = true; void s.script(async () => { await ride(Math.max(0.12, Math.min(0.88, at.x))); this.busy = false; }); } };
    await s.wait(500);
  }
}
export default FishAct;
