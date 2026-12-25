// spider.js - Chellar has an idea about Daddy. Her spider comes down on its thread behind
// him, and then it is tag: whoever the spider tickles runs with it after the next one.
import { Act } from './act.js';

// Everybody is painted looking right. `tall` is how much bigger the running picture's page is.
const CAST = [
  { key: 'daddy', look: 'people/daddy/looking', run: 'people/daddy/tada', laugh: 'people/daddy/tickle', h: 58, tall: 1.27 },
  { key: 'veer', look: 'people/veer/looking', run: 'people/veer/chasing', laugh: 'people/veer/kite-cheer', h: 44, tall: 1 },
  { key: 'cat', look: 'riverlight/cat-wow', run: 'riverlight/cat-leap', laugh: 'riverlight/cat-laugh', h: 29, tall: 0.86 },
  { key: 'mama', look: 'people/mama/looking', run: 'people/mama/boo', laugh: 'people/mama/crosseyed', h: 54, tall: 1 },
  { key: 'bear', look: 'riverlight/bear-wow', run: 'riverlight/bear-leap', laugh: 'riverlight/bear-laugh', h: 34, tall: 1 },
  { key: 'dada', look: 'people/dada/looking', run: 'people/dada/gallop', laugh: 'people/dada/laughing', h: 56, tall: 1.04 },
];
export class SpiderAct extends Act {
  static place = 'lane';
  /** Whoever has no idea yet. Another day it is somebody else. */
  static order = [0, 1, 2, 3, 4, 5];
  constructor(room) { super(room); this.cast = this.constructor.order.map(i => CAST[i]); }
  static art = { proud: 'people/daddy/proud', peek: 'riverlight/cat-peek', reach: 'riverlight/cat-reach', ...Object.fromEntries(CAST.flatMap(c => ['look', 'run', 'laugh'].map(k => [c.key + k, c[k]]))) };

  seat() { return { x: this.s.wide > 130 ? 0.54 : 0.68, y: 44, size: 46, z: 6 }; }
  begin() {
    const s = this.s, roomy = s.wide > 130; this.thread = true; this.team = []; this.bob = 0; this.low = 44;
    this.daddy = s.add({ c: this.cast[0], img: this.idle(), x: roomy ? 0.24 : 0.27, y: 0, h: 52, z: 3, shadow: 10 });
    this.cat = s.add({ img: this.img.peek, x: roomy ? 0.08 : 0.86, y: 0, h: 24, z: 4, shadow: 7, mirror: !roomy });
    s.tick = dt => this.crawl(dt); s.behind = g => this.silk(g);
  }
  /** Not a care in the world. */
  idle() { return this.cast[0].key === 'daddy' ? this.img.proud : this.img[this.cast[0].key + 'laugh']; }
  /** The thread it hangs from. */
  silk(g) {
    const s = this.s, me = this.me; if (!me || !this.thread || !me.alpha) return; const top = s.Y(me.y) - (me.puppet.box.h * me.size / 100) * s.u * 0.8;
    g.save(); g.strokeStyle = '#fffdf6'; g.lineWidth = Math.max(2, s.u * 0.5); g.beginPath(); g.moveTo(s.X(me.x), -4); g.lineTo(s.X(me.x), top); g.stroke(); g.restore();
  }
  legs(fast) { const t = this.s.t, w = Math.sin(t / (fast ? 48 : 300)) * (fast ? 0.2 : 0.07); return { legsA: { rot: w }, legsB: { rot: -w }, eyes: { sx: 1, sy: this.blink(), x: (this.goal != null && Math.abs(this.goal - this.me.x) > 0.02 ? Math.sign(this.goal - this.me.x) : 0) * 2.4 } }; }

  crawl(dt) {
    const s = this.s, me = this.me; if (!me) return; const sec = dt / 1000;
    if (this.thread) { me.pose = this.legs(this.kick > 0); this.kick = Math.max(0, (this.kick || 0) - dt); me.rot = Math.sin(s.t / 620) * 0.09; if (!this.held) me.y += (this.low + Math.sin(s.t / 520) * 2.4 - me.y) * Math.min(1, dt / 220); return; }
    // On the ground it goes where her finger is.
    const go = this.goal == null ? 0 : this.goal - me.x, step = Math.sign(go) * Math.min(Math.abs(go), sec * (this.dash || 0.62)); if (!this.held) { me.x += step; me.y = Math.abs(step) > 0.0005 ? Math.abs(Math.sin(s.t / 60)) * 2.2 : me.y * 0.8; if (step) this.way = Math.sign(step); }
    me.pose = this.legs(this.held || Math.abs(go) > 0.012); me.rot = this.held ? me.rot : Math.sin(s.t / 90) * (Math.abs(go) > 0.012 ? 0.06 : 0);
    const q = this.quarry;
    if (q) {
      q.t += dt; const near = Math.abs(q.x - me.x) < 0.17;
      if (!q.air) { q.x += q.dir * sec * (near ? 0.46 : 0.3) * (s.calm ? 0.8 : 1); q.y = Math.abs(Math.sin(q.t / 88)) * 5; q.rot = Math.sin(q.t / 88) * 0.08; if (q.x < 0.09) q.dir = 1; if (q.x > 0.91) q.dir = -1; q.mirror = q.dir < 0; }
      if (this.quiet > 4200) this.goal = q.x;
      this.quiet += dt;
      if (Math.abs(q.x - me.x) < 0.085 && !q.air) { if (q.leaps > 0) { q.leaps--; void s.script(() => this.over(q)); } else { q.got = true; this.quarry = null; } }
    }
    // Everybody it has tickled runs along behind it.
    // They line up on the side with room for all of them, so nobody is squashed at
    // the edge, and at the end nobody stands behind the pictures she can pick next.
    const n = this.team.length, way = this.way || 1, end = this.phase === 'after' ? 0.82 : 0.95, roomOn = w => (w > 0 ? me.x - 0.08 : end - 0.03 - me.x), side = roomOn(way) < n * 0.075 && roomOn(-way) > roomOn(way) ? -way : way;
    let lead = me; const gap = Math.max(0.05, Math.min(0.17, 23 / s.wide, roomOn(side) / Math.max(1, n)));
    for (const a of this.team) {
      if (a.busy) { lead = a; continue; }
      const want = Math.max(0.05, Math.min(end, lead.x - side * gap)) - a.x, run = Math.sign(want) * Math.min(Math.abs(want), sec * 0.66); a.x += Math.abs(want) > 0.012 ? run : 0;
      if (Math.abs(want) > 0.02) { a.wasRunning = 260; a.mirror = want < 0; } else a.wasRunning = (a.wasRunning || 0) - dt;
      const moving = a.wasRunning > 0; a.y = moving ? Math.abs(Math.sin(s.t / 92 + a.n)) * 4 : 0; a.rot = moving ? Math.sin(s.t / 92 + a.n) * 0.07 : 0; this.put(a, moving ? 'run' : 'laugh'); lead = a;
    }
  }
  /** One of their three pictures, at the right size for its page. */
  put(a, pose) { const img = this.img[a.c.key + pose]; if (a.img !== img && img) { a.img = img; a.h = a.c.h * (pose === 'run' ? a.c.tall : 1); } }
  /** The first time it gets close he jumps clean over it. */
  async over(q) { const s = this.s; q.air = true; s.play('wall_toe'); await s.hop(q, { x: Math.max(0.09, Math.min(0.91, q.x + q.dir * 0.26)) }, { ms: 620, high: 44 }); s.play('wall_step'); q.air = false; q.t = 0; }

  async part(name) {
    const s = this.s, me = this.me;
    if (name === 'body') { me.y = 110; s.play('fall_whistle'); await s.to(me, { y: this.low }, 700, 'bounce'); s.pose(this.cat, this.img.reach); return; }
    s.play(/^leg/.test(name) ? (this.parts.size % 2 ? 'wall_toe' : 'wall_step') : 'pond_lip'); this.kick = 700;
    // Every other leg he nearly sees it.
    const n = this.parts.size; if (name.startsWith('leg') && n % 3 === 2 && !this.look) {
      this.look = true; await s.wait(260); this.held = true; s.play('cat_zip'); await s.to(me, { y: 125 }, 260, 'in'); s.pose(this.daddy, this.img[this.cast[0].key + 'look']); await s.wait(900); s.pose(this.daddy, this.idle()); await s.wait(250); s.play('fall_whistle'); await s.to(me, { y: this.low }, 480, 'back'); this.held = false; this.look = false;
    }
  }

  touch(kind, at, px) {
    if (kind === 'down') { this.taps++; if (this.phase === 'after') { const a = this.team.find(q => !q.busy && this.s.hit(q, px.x, px.y, 0)); if (a && !this.s.hit(this.me, px.x, px.y)) { void this.s.script(() => this.tickle(a)); return; } } }
    if (kind !== 'up' && !this.thread) { this.quiet = 0; this.goal = Math.max(0.05, Math.min(0.95, at.x)); }
  }

  /** Up onto the head, eight legs going, and down again. */
  async tickle(a, count = 0) {
    const s = this.s, me = this.me; if (this.held) return; this.held = true; a.busy = true; a.rot = 0; a.y = 0; this.put(a, 'laugh');
    s.play('cat_zip'); await s.hop(me, { x: a.x, y: a.h * 0.8 }, { ms: 420, high: 18 }); if (count) this.room.count(count); else s.play('cat_laugh'); s.stars(a.x, a.h + 12, 7);
    for (let i = 0; i < 6; i++) { me.rot = i % 2 ? 0.16 : -0.16; await Promise.all([s.to(a, { rot: i % 2 ? 0.1 : -0.1, sy: i % 2 ? 0.95 : 1.03 }, 130), s.wait(130)]); }
    void s.to(a, { rot: 0, sy: 1 }, 160); me.rot = 0; await s.hop(me, { x: Math.max(0.08, Math.min(0.92, a.x + (this.way || 1) * 0.16)), y: 0 }, { ms: 420, high: 14 }); s.play('tap'); this.goal = me.x; this.held = false; a.busy = false;
  }

  async play() {
    const s = this.s, me = this.me, dad = this.daddy, n = this.many([2, 3, 4, 5, 6]); this.phase = 'play'; await s.until(() => !this.look, 3000);
    s.pose(dad, this.idle()); void s.to(dad, { x: 0.44, h: this.cast[0].h }, 520); void s.to(this.cat, { x: -0.2 }, 700); this.low = 72; void s.to(me, { x: 0.44, size: 38 }, 620); await s.wait(760);
    this.room.hint(0.44, 66); await this.forTouch(4800); this.room.hint(null);
    // Down it comes. He feels something.
    this.held = true; s.play('fall_whistle'); await s.to(me, { y: dad.h * 0.84 }, 420, 'in'); s.play('shop_plop'); await s.to(dad, { sy: 1 }, 280, 'back', { sy: 0.9 }); this.kick = 5000; await s.wait(420);
    s.pose(dad, this.img[this.cast[0].key + 'look']); await s.wait(620); s.play('boing'); this.put(dad, 'run'); await Promise.all([s.hop(dad, {}, { ms: 520, high: 20 }), s.hop(me, { x: 0.3, y: 0 }, { ms: 520, high: 30 })]);
    this.thread = false; this.held = false; this.goal = me.x; this.way = 1; me.rot = 0; me.y = 0;
    for (let i = 0; i < n; i++) {
      const c = this.cast[i]; let a = dad;
      if (i) {
        const left = me.x > 0.5; a = s.add({ c, img: this.img[c.key + 'look'], x: left ? -0.14 : 1.14, y: 0, h: c.h, z: 3 + i * 0.1, shadow: c.h * 0.18, mirror: !left });
        await s.walk(a, left ? 0.16 : 0.84, { ms: 620 }); s.play('pop'); await s.hop(a, {}, { ms: 300, high: 9 }); this.put(a, 'run');
      }
      await this.chase(a, i);
    }
    // Then they all look at the spider.
    for (const a of this.team) { a.busy = true; a.y = a.rot = 0; this.put(a, 'laugh'); a.mirror = a.x > me.x; } s.play('boo_answer'); await s.wait(750); this.goal = 1.35; this.dash = 0.95; this.way = 1; s.play('cat_zip');
    const pack = this.team.map((a, i) => ({ a, i })); const run = async (from, to, wait) => { await Promise.all(pack.map(({ a, i }) => s.script(async () => { a.x = from ?? a.x; this.put(a, 'run'); await s.wait(wait + i * 130); await s.walk(a, to, { ms: 1100, bob: 5 }); }))); };
    await run(null, 1.3, 160);
    // And back they come, with the spider after them.
    s.play('slide_up'); this.held = true; me.x = 1.35; const back = run(1.25, -0.3, 0); await s.wait(pack.length * 130 + 260); this.held = false; this.goal = -0.35; await back; await s.until(() => me.x < -0.2, 1500);
    // A heap in the middle, and who is on top?
    this.held = true; const mid = (pack.length - 1) / 2, gap = Math.min(0.2, 0.74 / pack.length); await Promise.all(pack.map(({ a, i }) => s.script(async () => { a.x = i % 2 ? 1.2 : -0.2; await s.wait(i * 120); await s.walk(a, 0.5 + (i - mid) * gap, { ms: 760, bob: 4 }); this.put(a, 'laugh'); s.play('shop_plop'); await s.to(a, { sy: 1 }, 260, 'back', { sy: 0.88 }); })));
    const top = this.team[0]; me.x = top.x; me.y = 120; this.thread = true; s.play('fall_whistle'); await s.to(me, { y: top.h * 0.82 }, 620, 'bounce'); s.play('giggle'); s.stars(top.x, top.h + 24, 12); for (let i = 0; i < 6; i++) { if (i > 1) s.play(i % 2 ? 'wall_toe' : 'wall_step'); await Promise.all(this.team.map((a, k) => s.to(a, { rot: (i + k) % 2 ? 0.09 : -0.09 }, 190))); }
    for (const a of this.team) { void s.to(a, { rot: 0 }, 160); a.busy = false; } this.thread = false; await s.hop(me, { x: Math.min(0.92, top.x + 0.2), y: 0 }, { ms: 420, high: 10 }); this.goal = me.x; this.dash = 0.7; this.held = false; this.phase = 'after'; await s.wait(300);
  }
  async chase(a, i) {
    const s = this.s, me = this.me; a.t = 0; a.leaps = 1 + (this.level > 2 ? 1 : 0); a.dir = a.x > me.x ? 1 : -1; a.got = false; a.n = i; this.quiet = 0; this.quarry = a; this.goal = me.x;
    s.play('whoosh'); this.room.hint(a.x, a.h * 0.4); void s.script(async () => { const t = this.taps; await s.until(() => this.taps > t || a.got, 1600); this.room.hint(null); });
    await s.until(() => a.got); this.held = false; await this.tickle(a, i + 1); this.team.push(a);
  }
}
/** The next time it comes down on Mama, and Dada is after her. */
export class SpiderAgain extends SpiderAct { static order = [3, 5, 4, 0, 2, 1]; static art = SpiderAct.art; }
export default SpiderAct;
