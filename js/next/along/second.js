// second.js - what happens the next time she draws the same thing. The page is the same; the
// joke is another one, and in each of these it is her hand that keeps it going.
import { Act } from './act.js';
import { HouseAct } from './house.js';
import { CarAct } from './car.js';
import { FishAct } from './fish.js';
import { SunAct } from './sun.js';
import { BalloonAct } from './balloon.js';
export { SpiderAgain } from './spider.js';

/** That one painting of him has a lot of air above his head. */
const UP = 1.24;
const FACE = { x: 0.7, y: 24, size: 48, z: 5, from: 'middle' };
/** Her Bear, Chellar or Mama blinks and wags in every one of them. */
const alive = (act, me = act.me) => { if (me) me.pose = { ...me.pose, eyes: { sx: 1, sy: act.blink() }, tail: { rot: Math.sin(act.s.t / 300) * 0.22 } }; };

// ------------------------------------------------------------------ Bear is on his head
/** Daddy looks everywhere for Bear. She can see him. A touch makes Bear duck. */
export class HideAct extends Act {
  static place = 'lane';
  static art = { look: 'people/daddy/looking', squint: 'people/daddy/missing-glasses', up: 'people/daddy/head-look', laugh: 'people/daddy/tickle', cat: 'riverlight/cat-wow', catlaugh: 'riverlight/cat-laugh' };
  seat() { return { ...FACE }; }
  begin() {
    const s = this.s; this.dad = s.add({ img: this.img.look, x: 0.25, y: 0, h: 50, z: 3, shadow: 11 }); this.duck = 0;
    s.tick = dt => { alive(this); if (this.on) this.ride(dt); else if (this.me && this.phase === 'draw') this.me.rot = Math.sin(s.t / 900) * 0.03; };
    void s.script(async () => { while (this.phase === 'draw') { await s.wait(1700); if (this.phase !== 'draw') return; this.dad.mirror = !this.dad.mirror; s.pose(this.dad, this.dad.mirror ? this.img.squint : this.img.look); } });
  }
  async part(_name, i) { const s = this.s; s.play(i ? 'pop' : 'shop_plop'); await s.to(this.me, { sx: 1, sy: 1 }, 320, 'back', { sx: 1.1, sy: 0.9 }); }
  /** On top of his head; ducked, down behind it. */
  ride() { const { me, dad } = this, tall = 0.87; me.x = dad.x + (dad.mirror ? 0.012 : -0.012); me.y = dad.y + 58 * tall - this.duck * me.size * 0.72; me.z = this.duck > 0.25 ? dad.z - 0.2 : dad.z + 0.2; me.rot = dad.rot + Math.sin(this.s.t / 260) * 0.05 * (1 - this.duck); }
  touch(kind) { if (kind !== 'down') return; this.taps++; if (this.on) void this.s.script(() => this.down()); }
  async down() { if (this.ducking) return; const s = this.s; this.ducking = true; s.play('pop'); await s.to(this, { duck: 1 }, 110, 'out'); await s.wait(780); s.play('tiny_peep'); await s.to(this, { duck: 0 }, 260, 'back'); this.ducking = false; }
  async play() {
    const s = this.s, me = this.me, dad = this.dad, n = this.many([3, 3, 4, 4, 5]); this.phase = 'play'; s.pose(dad, this.img.squint); dad.mirror = false; void s.to(dad, { h: 58, x: 0.4 }, 520); await s.wait(560);
    this.room.hint(me.x, 24); await this.forTouch(4800); this.room.hint(null); s.play('whoosh'); me.from = 'base'; void s.to(me, { size: 34 }, 420); await s.hop(me, { x: dad.x, y: dad.h * 0.87 }, { ms: 520, high: 20 }); this.on = true; s.play('shop_plop'); await s.to(dad, { sy: 1 }, 260, 'back', { sy: 0.92 });
    for (let i = 0; i < n; i++) {
      s.pose(dad, i % 2 ? this.img.look : this.img.squint); s.play('shop_hmm'); await s.walk(dad, [0.68, 0.3, 0.74, 0.24, 0.5][i], { ms: 1050, bob: 2 }); await s.wait(260); dad.mirror = !dad.mirror; await s.wait(420);
      // He is about to look up. Duck!
      this.room.hint(dad.x, dad.h + 14); const quick = await this.forTouch(i ? 1700 : 3200); this.room.hint(null); if (!quick) void s.script(() => this.down()); await s.wait(120); s.pose(dad, this.img.up); dad.h = 58 * UP; s.play('boo_answer'); await s.wait(820); s.pose(dad, this.img.look); dad.h = 58; if (quick) { this.room.count(i + 1); s.play('giggle'); } await s.wait(520);
    }
    // Then Bear hangs down in front of his nose.
    await s.until(() => !this.ducking, 1500); this.on = false; s.pose(dad, this.img.squint); me.z = 9; me.from = 'middle'; s.play('fall_whistle'); await s.to(me, { rot: 3.14, y: dad.h * 0.78 }, 620, 'both'); await s.wait(560); s.play('boing'); s.pose(dad, this.img.laugh); s.shake = 0.5; s.stars(dad.x, dad.h, 12); void s.hop(dad, {}, { ms: 460, high: 16 }); await s.hop(me, { y: dad.h * 0.42 }, { ms: 520, high: 26 }); me.rot = 0; s.play('giggles'); void s.to(me, { size: 38 }, 300);
    const cat = s.add({ img: this.img.cat, x: -0.15, y: 0, h: 25, z: 7, shadow: 8 }); await s.walk(cat, dad.x > 0.5 ? 0.3 : 0.12, { ms: 700 }); s.pose(cat, this.img.catlaugh); for (let i = 0; i < 6; i++) { s.play(i % 2 ? 'tap' : 'heel_tap'); await Promise.all([s.to(dad, { rot: i % 2 ? 0.07 : -0.07 }, 170), s.to(me, { rot: i % 2 ? -0.1 : 0.1 }, 170)]); } void s.to(dad, { rot: 0 }, 160); void s.to(me, { rot: 0 }, 160);
    this.phase = 'after'; this.touch = kind => { if (kind === 'down' && !this.busy) { this.busy = true; void s.script(async () => { s.play('giggle'); await Promise.all([s.hop(me, {}, { high: 18, ms: 480 }), s.hop(dad, {}, { high: 5, ms: 480 })]); this.busy = false; }); } }; await s.wait(300);
  }
}

// ------------------------------------------------------------------ Chellar takes them out
/** Everybody is on a lead and Chellar holds it. She throws the wool. */
export class WalkAct extends Act {
  static place = 'lane';
  static art = { dada: 'people/dada/cat', daddy: 'people/daddy/cow', mama: 'people/mama/snail', wool: 'next/cat/wool', plain: 'people/dada/looking' };
  seat() { return { ...FACE }; }
  begin() {
    const s = this.s; this.pets = [this.pet('dada', 0.26, 31, 'meow')]; this.pull = 0; s.add({ z: 5.5, raw: true, draw: g => this.ropes(g) });
    s.tick = dt => { alive(this); if (this.phase === 'draw') { if (this.me) this.me.rot = Math.sin(s.t / 900) * 0.03; } else this.run(dt); };
    void s.script(async () => { while (this.phase === 'draw') { await s.wait(2300); if (this.phase !== 'draw') return; s.play('purr'); await s.hop(this.pets[0], {}, { high: 3, ms: 300 }); } });
  }
  pet(key, x, h, sound) { return this.s.add({ key, img: this.img[key], x, y: 0, h, z: 4, shadow: h * 0.5, sound }); }
  async part(_name, i) { const s = this.s; s.play(i ? 'pop' : 'shop_plop'); await s.to(this.me, { sx: 1, sy: 1 }, 320, 'back', { sx: 1.1, sy: 0.9 }); }
  ropes(g) {
    if (!this.lead) return; const s = this.s, me = this.me; g.save(); g.strokeStyle = '#c8323f'; g.lineWidth = Math.max(3, s.u * 0.7); g.lineCap = 'round';
    for (const p of this.pets) { const d = p.mirror ? -1 : 1, x0 = s.X(me.x) + (p.x > me.x ? 1 : -1) * me.size * 0.16 * s.u, y0 = s.Y(me.y) - 0.02 * s.u, x1 = s.X(p.x) + d * p.h * 0.32 * s.u, y1 = s.Y(p.y + p.h * 0.6), slack = Math.max(0, 9 - this.pull * 9) * s.u; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + slack, x1, y1); g.stroke(); }
    g.restore();
  }
  run(dt) {
    const s = this.s, me = this.me, ball = this.ball, sec = dt / 1000; if (!this.lead) return; let fast = 0;
    this.pets.forEach((p, i) => {
      const goal = ball && !ball.air ? ball.x - (ball.x > p.x ? 1 : -1) * (0.05 + i * 0.1) : p.home ?? p.x, go = goal - p.x, v = Math.sign(go) * Math.min(Math.abs(go), sec * (ball ? 0.62 - i * 0.06 : 0.3)); p.x += v; if (Math.abs(go) > 0.01) { p.mirror = go < 0; p.y = Math.abs(Math.sin(s.t / 70 + i)) * 3.4; p.rot = Math.sin(s.t / 70 + i) * 0.05; fast = Math.max(fast, Math.abs(v) / sec); } else { p.y *= 0.7; p.rot *= 0.7; }
      if (ball && !ball.air && !ball.got && Math.abs(ball.x - p.x) < 0.085) { ball.got = p; }
    });
    // Whoever holds the lead goes too, feet off the ground.
    const front = this.pets[0], want = front.x - (front.mirror ? -1 : 1) * 0.3; if (!me.free) { me.x += (Math.max(0.06, Math.min(0.94, want)) - me.x) * Math.min(1, dt / 240); this.pull += ((fast > 0.3 ? 1 : 0) - this.pull) * Math.min(1, dt / 160); me.y = 21 + this.pull * (9 + Math.sin(s.t / 90) * 3); me.rot = this.pull * (front.mirror ? -0.5 : 0.5) + Math.sin(s.t / 500) * 0.04; }
  }
  touch(kind, at) { if (kind !== 'down') return; this.taps++; this.at = at; if (this.phase === 'after' && !this.busy) { this.busy = true; void this.s.script(async () => { await this.throwTo(at.x); this.busy = false; }); } }
  async throwTo(x) {
    const s = this.s, me = this.me, b = this.wool ||= s.add({ img: this.img.wool, x: me.x, y: 20, h: 11, z: 6, from: 'middle' }); b.alpha = 1; b.got = null; b.air = true; this.ball = b; b.x = me.x; b.y = 26; s.play('whoosh'); void s.to(b, { rot: b.rot + 9 }, 620, 'line'); await s.hop(b, { x: Math.max(0.08, Math.min(0.92, x)), y: 5 }, { ms: 620, high: 34 }); s.play('boing'); b.air = false;
    await s.until(() => b.got, 3200); const who = b.got || this.pets[0]; s.play(who.sound); s.stars(b.x, 14, 6); b.alpha = 0; this.ball = null; await s.to(who, { sy: 1 }, 260, 'back', { sy: 0.8 });
  }
  async play() {
    const s = this.s, me = this.me, n = this.many([3, 4, 5, 5, 6]); this.phase = 'play'; me.z = 6; s.play('jingle'); this.lead = true; this.pets[0].home = 0.62; void s.to(me, { x: 0.32, size: 42 }, 600); await s.wait(900);
    const more = [['daddy', 34, 'moo'], ['mama', 23, 'laugh_mama']].slice(0, this.level > 1 ? 2 : 1); for (const [key, h, sound] of more) { const p = this.pet(key, 1.2, h, sound); p.home = this.pets.length === 1 ? 0.84 : 0.46; this.pets.push(p); s.play('patter'); await s.wait(700); s.play(sound); await s.wait(300); }
    for (let i = 0; i < n; i++) { this.at = null; if (i < 2) this.room.hint(i % 2 ? 0.16 : 0.84, 14); await this.forTouch(i ? 4200 : 5600); this.room.hint(null); await this.throwTo(this.at ? this.at.x : i % 2 ? 0.12 : 0.9); this.room.count(i + 1); this.pets.forEach((p, k) => { p.home = p.x + (k ? 0.12 * k : 0) * (p.x > 0.6 ? -1 : 1); }); }
    // Tired. All in one heap, and Chellar on the top of it.
    await s.wait(300); this.pets.forEach((p, i) => { p.home = [0.5, 0.62, 0.38][i]; }); await s.wait(1100); this.lead = false; me.free = true; s.play('sleep_yawn'); this.pets.forEach((p, i) => { p.z = 4 + i * 0.1; void s.to(p, { y: i ? 0 : 0, rot: i % 2 ? 0.08 : -0.08 }, 400); }); me.from = 'middle'; await s.hop(me, { x: 0.5, y: 38 }, { ms: 620, high: 22 }); s.play('shop_plop'); await Promise.all(this.pets.map(p => s.to(p, { sy: 1 }, 320, 'back', { sy: 0.8 }))); s.play('purr'); await s.to(me, { rot: 0.12 }, 400);
    for (let i = 0; i < 3; i++) { await Promise.all([...this.pets, me].map(p => s.to(p, { sy: 1.05 }, 420))); s.burst(0.56, 58, { n: 1, colors: ['#fffdf6'], size: 1.4, up: 9, out: 3, fall: -4, life: 900 }); await Promise.all([...this.pets, me].map(p => s.to(p, { sy: 0.98 }, 420))); }
    this.phase = 'after'; this.touch = kind => { if (kind !== 'down' || this.busy) return; this.busy = true; void s.script(async () => { const p = this.pets[Math.floor(s.t) % this.pets.length]; s.play(p.sound); await Promise.all([s.hop(p, {}, { high: 4, ms: 300 }), s.hop(me, {}, { high: 12, ms: 420 })]); this.busy = false; }); };
  }
}

// ------------------------------------------------------------------ Mama's kisses
/** Whoever her Mama kisses turns into something. She decides who and how often. */
const FORMS = [['baby', 35, 'baby_laugh'], ['fairy', 50, 'wand_gliss'], ['cat', 31, 'meow'], ['snowman', 52, 'frost_chortle'], ['sock', 54, 'boing'], ['mustache', 54, 'giggle']];
export class KissAct extends Act {
  static place = 'snow';
  static art = { dada: 'people/dada/looking', laugh: 'people/dada/laughing', wait: 'people/daddy/looking', smooch: 'people/daddy/smooch', duck: 'people/daddy/duck', ...Object.fromEntries(FORMS.map(([k]) => [k, 'people/dada/' + k])) };
  seat() { return { ...FACE }; }
  begin() {
    const s = this.s; this.dada = s.add({ img: this.img.dada, x: 0.27, y: 0, h: 48, z: 3, shadow: 10 }); this.turn = 0;
    s.tick = () => { alive(this); if (this.me && !this.moving) { this.me.rot = Math.sin(s.t / 800) * 0.04; if (this.phase !== 'draw') this.me.y = this.up + Math.sin(s.t / 420) * 1.6; } }; this.up = 30;
    void s.script(async () => { while (this.phase === 'draw') { await s.wait(2600); if (this.phase !== 'draw') return; await s.hop(this.dada, {}, { high: 3, ms: 320 }); } });
  }
  async part(_name, i) { const s = this.s; s.play(i ? 'pop' : 'shop_plop'); await s.to(this.me, { sx: 1, sy: 1 }, 320, 'back', { sx: 1.1, sy: 0.9 }); }
  touch(kind) { if (kind !== 'down') return; this.taps++; if (this.phase === 'after' && !this.moving) void this.s.script(() => this.kiss(this.dada, FORMS[this.turn++ % FORMS.length])); }
  async kiss(who, [key, h, sound]) {
    const s = this.s, me = this.me, home = me.x, side = me.x > who.x ? 1 : -1; this.moving = true; s.play('whoosh'); await s.to(me, { x: who.x + side * (who.h * 0.24 + 7) / s.wide, y: who.h * 0.78, rot: -side * 0.25 }, 360, 'both'); s.play('mwah'); s.burst(who.x + side * 0.03, who.h * 0.8, { n: 5, shape: 'heart', colors: ['#e8476a', '#ff9fb2'], size: 2.6, up: 26, out: 16, fall: 12, life: 900 }); await s.to(me, { sx: 1.1, sy: 0.92 }, 110); void s.to(me, { sx: 1, sy: 1 }, 200, 'back'); await s.wait(160);
    for (let i = 0; i < 4; i++) await s.to(who, { sx: i % 2 ? 1.12 : 0.88, sy: i % 2 ? 0.9 : 1.1 }, 70, 'line'); s.burst(who.x, who.h * 0.45, { n: 22, colors: ['#ffffff', '#ffe3ee', '#fff2c4'], size: 4.2, up: 20, out: 24, fall: 8, life: 620 }); who.img = this.img[key]; who.h = h; who.sx = who.sy = 1; s.play(sound); void s.to(who, { sy: 1 }, 380, 'back', { sy: 0.7 }); await s.to(me, { x: home, y: this.up, rot: 0 }, 420, 'both'); this.moving = false;
  }
  async play() {
    const s = this.s, me = this.me, dada = this.dada, n = this.many([3, 4, 5, 6, 6]); this.phase = 'play'; void s.to(dada, { h: 56, x: 0.36 }, 500); await s.to(me, { x: 0.72, y: this.up, size: 46 }, 500);
    for (let i = 0; i < n; i++) { this.room.hint(dada.x, dada.h * 0.6); await this.forTouch(i ? 3200 : 5200); this.room.hint(null); await this.kiss(dada, FORMS[this.turn++ % FORMS.length]); this.room.count(i + 1); await s.wait(420); }
    // Now Daddy wants one too.
    const dad = s.add({ img: this.img.wait, x: 1.18, y: 0, h: 56, z: 4, shadow: 12 }); void s.to(me, { x: 0.52 }, 500); this.up = 44; await s.walk(dad, 0.8, { ms: 800 }); s.pose(dad, this.img.smooch); s.play('kiss'); for (let i = 0; i < 2; i++) await s.hop(dad, {}, { high: 5, ms: 300 }); this.room.hint(dad.x, 34); await this.forTouch(4200); this.room.hint(null); await this.kiss(dad, ['duck', 56, 'duck_call']);
    s.play('jingle'); for (let i = 0; i < 8; i++) { s.play(i % 2 ? 'tap' : 'heel_tap'); await Promise.all([dada, dad].map((a, k) => Promise.all([s.hop(a, {}, { ms: 230, high: 6 }), s.to(a, { rot: (i + k) % 2 ? 0.1 : -0.1 }, 220)]))); } for (const a of [dada, dad]) void s.to(a, { rot: 0 }, 160); s.play('giggles'); s.stars(0.5, 60, 12); this.phase = 'after'; await s.wait(400);
  }
}

// ------------------------------------------------------------------ One each
/** Three friends and one treat on Ba's head. She says who gets the next bite, and it ends fair. */
export class ShareAct extends Act {
  static place = 'lane';
  static art = { ba: 'people/ba/head-carry', baclap: 'people/ba/clapping', bear: 'riverlight/bear-wow', bearwant: 'riverlight/bear-reach', bearlaugh: 'riverlight/bear-laugh', cat: 'riverlight/cat-wow', catwant: 'riverlight/cat-reach', catlaugh: 'riverlight/cat-laugh', nut: 'gags/more/snow/pine1', nutwant: 'gags/more/snow/pine1', nutlaugh: 'gags/more/snow/pine5' };
  seat() { return { x: 0.66, y: 1, size: 48, z: 4, from: { x: 50, y: 95 } }; }
  begin() {
    const s = this.s; this.friends = [['bear', 0.12, 30, 'munch'], ['cat', 0.37, 25, 'meow'], ['nut', 0.86, 26, 'crunch']].map(([key, x, h, sound], i) => s.add({ key, sound, img: this.img[key], x, y: 0, h: h * (i ? 1 : 0.95), z: 5 + i * 0.1, shadow: h * 0.32, bites: [], mirror: i === 2 })); this.friends[2].alpha = 0;
    s.tick = () => { if (this.me && this.phase === 'draw' && this.parts.size) this.me.rot = Math.sin(s.t / 700) * 0.03; if (this.ba && this.me && this.on) { this.me.x = this.ba.x; this.me.y = this.ba.h * 0.78; this.me.rot = Math.sin(s.t / 600) * 0.03; } }; s.before = g => this.plates(g);
    void s.script(async () => { while (this.phase === 'draw') { await s.wait(2200); if (this.phase !== 'draw') return; await s.hop(this.friends[this.parts.size % 2], {}, { high: 3, ms: 300 }); } });
  }
  async part(_name, i) { const s = this.s; s.play(i ? 'pop' : 'shop_plop'); for (const f of this.friends) s.pose(f, this.img[f.key + 'want']); await s.to(this.me, { sx: 1, sy: 1 }, 320, 'back', { sx: 1.1, sy: 0.88 }); }
  /** What each has, over their heads, where she can see who has more. */
  plates(g) {
    if (this.phase === 'draw') return; const s = this.s, r = s.u * 3; for (const f of this.friends) f.bites.forEach((b, i) => { const per = Math.min(3, f.bites.length), x = s.X(f.x) + ((i % 3) - (per - 1) / 2) * r * 2.25, y = s.Y(f.h + 5 + f.y) - Math.floor(i / 3) * r * 2.2, t = Math.min(1, b.t), px = b.x + (x - b.x) * t, py = b.y + (y - b.y) * t - Math.sin(t * Math.PI) * s.u * 10; g.save(); g.fillStyle = b.c; g.strokeStyle = '#4b2e24'; g.lineWidth = Math.max(2, s.u * 0.4); g.beginPath(); g.arc(px, py, r * (0.7 + 0.3 * t), 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(px - r * 0.3, py - r * 0.3, r * 0.26, 0, 7); g.fill(); g.restore(); });
  }
  touch(kind, _at, px) { if (kind !== 'down') return; const f = this.friends.find(q => this.s.hit(q, px.x, px.y, 18)); if (f || this.phase === 'after') { this.taps++; this.chosen = f; } if (f && this.phase === 'after') void this.s.hop(f, {}, { high: 7, ms: 320 }).then(() => this.s.play(f.sound), () => {}); }
  async give(f) {
    const s = this.s, me = this.me, b = me.puppet.box, i = this.given++, spot = { x: b.x + b.w * ((i % 3) + 0.5) / 3, y: b.y + b.h * (Math.floor(i / 3) % 3 + 0.5) / 3 }, o = me.puppet.spot(me.from), k = me.size / 100, m = me.puppet.flip ? -1 : 1; const r = Math.max(12, Math.max(b.w, b.h) / 5.4); me.puppet.bite(spot.x, spot.y, r); me.puppet.loose(r * r * 1.7); s.play('nibble');
    const c = me.puppet.lines[i % me.puppet.lines.length]?.c || '#c8650f', bite = { c, x: s.X(me.x + (spot.x - o.x) * k * m / s.wide), y: s.Y(me.y + (o.y - spot.y) * k), t: 0 }; f.bites.push(bite); await s.to(bite, { t: 1 }, 460, 'both'); s.play('pop'); this.room.count(f.bites.length); void s.hop(f, {}, { high: 4, ms: 260 });
  }
  async play() {
    const s = this.s, me = this.me, each = this.level > 1 ? 3 : 2, total = each * 3; this.phase = 'play'; this.given = 0; const ba = this.ba = s.add({ img: this.img.ba, x: 1.2, y: 0, h: 52, z: 3, shadow: 10 }); await s.walk(ba, 0.63, { ms: 900 }); s.play('whoosh'); void s.to(me, { size: 40 }, 420); await s.hop(me, { x: ba.x, y: ba.h * 0.78 }, { ms: 520, high: 14 }); this.on = true; this.friends[2].alpha = 1; void s.to(this.friends[2], { x: 0.88 }, 420, 'out', { x: 1.15 }); await s.wait(500);
    for (let i = 0; i < total; i++) { this.chosen = null; const poor = [...this.friends].sort((a, b) => a.bites.length - b.bites.length)[0]; if (i < 3) this.room.hint(poor.x, poor.h * 0.5); await this.forTouch(i ? 4600 : 6000); this.room.hint(null); await this.give(this.chosen || poor); }
    me.alpha = 0; s.burst(me.x, me.y + 12, { n: 14, colors: ['#fff1d6', '#e9c08a'], size: 1.5, shape: 'crumb' }); await s.wait(400);
    // Somebody has more, and somebody looks at an empty paw. One goes across, until it is fair.
    for (let guard = 0; guard < 6; guard++) { const rows = [...this.friends].sort((a, b) => b.bites.length - a.bites.length), rich = rows[0], poor = rows.at(-1); if (rich.bites.length - poor.bites.length < 1) break; s.play('shop_hmm'); for (let k = 0; k < 4; k++) await s.to(poor, { rot: k % 2 ? 0.08 : -0.08 }, 100); void s.to(poor, { rot: 0 }, 100); this.room.hint(rich.x, rich.h + 8); this.chosen = null; await this.forTouch(4200); this.room.hint(null); const b = rich.bites.pop(); b.x = s.X(rich.x); b.y = s.Y(rich.h + 5); b.t = 0; poor.bites.push(b); s.play('whoosh'); await s.to(b, { t: 1 }, 520, 'both'); this.room.count(poor.bites.length); await s.wait(300); }
    s.play('success'); s.pose(ba, this.img.baclap); ba.h = 44; this.on = false; await s.wait(500); for (let k = 0; k < each; k++) { for (const f of this.friends) { f.bites.pop(); s.pose(f, this.img[f.key + 'laugh']); void s.to(f, { sx: 1 + (k + 1) * 0.05 }, 200, 'back'); } s.play('munch'); await s.wait(420); }
    for (const [i, f] of this.friends.entries()) { await s.wait(170 * i); s.play(i === 1 ? 'giggle' : 'cookie_burp'); void s.to(f, { sy: 1, sx: 1 }, 420, 'back', { sy: 0.8, sx: 1.25 }); } s.stars(0.5, 52, 12); this.phase = 'after'; await s.wait(700);
  }
}

// ------------------------------------------------------------------ Dada sneezes
/** Everybody is in and dry. Then something tickles Dada's nose. */
export class SneezeAct extends HouseAct {
  static art = { ...HouseAct.art, puff: 'people/dada/puff', sneeze: 'people/dada/sneeze', dizzy: 'people/dada/dizzy' };
  async last() {
    const s = this.s, me = this.me, side = this.away(), d = this.spot('door'), dada = s.add({ img: this.img.dadarun, x: side < 0 ? -0.18 : 1.18, h: 50, z: 7, shadow: 13 }), feet = side < 0 ? 0.13 : 0.87; await s.walk(dada, feet, { ms: 1100, bob: 2 }); dada.mirror = side > 0; void d;
    const blow = async (size, move) => {
      s.pose(dada, this.img.puff); s.play('big_inhale'); this.room.hint(dada.x, 38); for (let k = 0; k < 3; k++) await s.to(dada, { sx: 1 + k * 0.05 * size, rot: -side * 0.03 * k * -1 }, 170); await this.forTouch(1900); this.room.hint(null); s.pose(dada, this.img.sneeze); s.play('mandir_choo'); s.shake = 0.5 * size; void s.to(dada, { sx: 1, rot: 0 }, 260, 'back');
      for (let k = 0; k < 14; k++) s.bits.push({ x: dada.x - side * 0.05, y: 32 + Math.random() * 8, vx: -side * (40 + Math.random() * 60) * size, vy: Math.random() * 10 - 3, fall: 6, t: 0, life: 620, size: 1.5 + Math.random() * 1.6, c: k % 2 ? '#ffffff' : '#dff1ff', rot: 0, spin: 0 }); await move();
    };
    // Once: the walls wobble. Twice: it slides, and slides back. Three times: goodbye.
    await blow(0.8, async () => { for (let i = 0; i < 4; i++) await s.to(me, { rot: i % 2 ? 0.05 : -0.05 }, 90); await s.to(me, { rot: 0 }, 120); }); s.play('giggle'); await s.wait(300);
    await blow(1.2, async () => { const x = me.x; s.play('shop_scrape'); await s.to(me, { x: x - side * 0.2, rot: -side * 0.1 }, 420, 'out'); await s.wait(260); await s.to(me, { x, rot: 0 }, 520, 'both'); }); await s.wait(300);
    await blow(1.8, async () => {
      const x = me.x, everyone = [...this.inside]; this.inside = []; this.window = false; this.phase = 'pop'; s.play('whoosh'); s.play('fall_whistle'); void s.to(me, { rot: -side * 9.4 }, 1500, 'line'); void s.to(me, { size: 30, y: 74, x: 0.5 }, 1500, 'both');
      // There they stand, exactly as they were, in the rain.
      const row = everyone.map((f, i) => s.add({ img: f.img, x: x + (i - (everyone.length - 1) / 2) * Math.min(0.13, 0.62 / everyone.length), y: 0, h: f === this.bear ? 27 : 24, z: 5 + (i % 2) * 0.2, shadow: 8 })); s.pose(dada, this.img.dadarun); await s.wait(1300); s.play('boo_answer'); for (const f of row) void s.hop(f, {}, { high: 3, ms: 260 }); await s.wait(700);
      // Down it comes over all of them at once, and Dada's nose tickles again.
      me.rot = 0; me.x = x; me.y = 118; me.size = 88; me.sx = me.sy = 1; s.play('fall_whistle'); await s.to(me, { y: -1 }, 520, 'in'); for (const f of row) s.drop(f); this.phase = 'play'; this.inside = everyone; this.window = true; s.play('shop_thunk'); s.shake = 0.8; await s.to(me, { sy: 1 }, 420, 'back', { sy: 0.78 }); s.play('giggles');
    });
    s.pose(dada, this.img.dadalaugh); await s.wait(700); s.pose(dada, this.img.puff); s.play('big_inhale'); for (let i = 0; i < 3; i++) { await s.to(me, { sx: 1.03 }, 120); await s.to(me, { sx: 0.99 }, 120); } this.pour = 0.25; s.pose(dada, this.img.dizzy); dada.h = 48; s.play('tiny_peep'); s.stars(dada.x, 50, 8); this.phase = 'after'; await s.wait(600);
  }
  touch(kind, at, px) { if (this.phase === 'after' && kind === 'down') { if (this.busy) return; this.busy = true; void this.s.script(async () => { const s = this.s; s.play('mandir_choo'); s.shake = 0.4; await s.hop(this.me, {}, { high: 14, ms: 520 }); s.play('shop_thunk'); await s.to(this.me, { sy: 1 }, 300, 'back', { sy: 0.86 }); this.busy = false; }); return; } super.touch(kind, at, px); }
}

// ------------------------------------------------------------------ Wait for me!
/** Daddy only wants a lift. Every time he has one foot up she beeps, and off it goes under him. */
export class WaitAct extends CarAct {
  static who = 'daddy';
  static art = { mama: 'people/daddy/looking', cheer: 'people/daddy/kite-cheer', climb: 'people/daddy/horn', air: 'people/daddy/tada', floor: 'people/daddy/cow', sneak: 'people/daddy/sneaking-cookie', spin: 'people/daddy/boothands', cry: 'people/daddy/counting', row: 'people/daddy/row', laugh: 'people/daddy/tickle' };
  /** One of his pictures, at the size that keeps his head the same. */
  as(key) { const d = this.mama, tall = { climb: 1.06, air: 1.24, floor: 0.7, sneak: 1.02, row: 0.84 }[key] || 1; this.s.pose(d, this.img[key], false); d.h = this.tall * tall; }
  touch(kind, at) { if (kind === 'up') return; if (kind === 'down') { this.taps++; if (this.phase === 'after') { this.s.play('beep'); void this.s.script(async () => { await this.s.to(this, { jump: 8 }, 130, 'out'); await this.s.to(this, { jump: 0 }, 260, 'bounce'); }); } } if (this.phase === 'after') this.goal = at.x; }
  /** The car goes from one side to the other, and whoever is in the way goes up. */
  async scoot(to) {
    const s = this.s, me = this.me, d = this.mama, was = me.x, right = to > was ? 1 : -1; s.play('beep'); this.as('air'); s.play('spring');
    const up = s.hop(d, { x: was }, { ms: 760, high: 52 }); await s.to(this, { jump: 5 }, 90, 'out'); void s.to(this, { jump: 0 }, 160, 'in'); this.speed = right * 15; s.burst(was - right * 0.12, 1, { n: 8, colors: ['#e9d3b4', '#fff3df'], size: 1.9, up: 12, out: 14, life: 460 }); await s.to(me, { x: to }, 560, 'both'); this.speed = 0; s.play('squeak'); this.tip = right * 0.07; void s.to(this, { tip: 0 }, 320, 'back'); await up;
    this.as('floor'); d.mirror = right > 0; s.play('shop_plop'); s.shake = 0.35; await s.to(d, { sy: 1 }, 300, 'back', { sy: 0.7 }); s.play(this.count++ % 2 ? 'laugh_daddy' : 'moo'); await s.wait(420);
  }
  async play() {
    const s = this.s, me = this.me, d = this.mama, half = () => me.size * 0.42 / s.wide, end = k => (k ? 0.97 - half() : half() + 0.03), n = this.many([3, 4, 4, 5, 5]); this.phase = 'play'; this.count = 0; this.tall = 47; d.z = 6; if (me.puppet.flip) me.mirror = !me.mirror;
    d.mirror = false; void s.to(d, { x: 0.12, h: this.tall }, 420); this.speed = 6; await s.to(me, { x: end(1) }, 620); this.speed = 0; let side = 1;
    for (let i = 0; i < n; i++) {
      const by = end(side) - (side ? 1 : -1) * (half() + 0.045), go = (ms, bob = 2.4) => s.walk(d, by, { ms, bob }), face = side ? false : true; d.mirror = face; this.as('mama'); await s.to(d, { sy: 1 }, 220, 'back', { sy: 0.9 });
      // Just walking. On tiptoe. On hands and knees. Backwards. Spinning.
      if (i === 1) { this.as('sneak'); const x0 = d.x; for (let k = 1; k <= 5; k++) { s.play('wall_toe'); await s.hop(d, { x: x0 + (by - x0) * k / 5 }, { ms: 260, high: 4 }); await s.wait(90); } d.mirror = !face; }
      else if (i === 2) { this.as('floor'); await go(1300, 1.4); s.play('moo'); }
      else if (i === 3) { d.turns = false; d.mirror = !face; this.as('climb'); await go(1200, 3); d.turns = true; }
      else if (i === 4) { this.as('spin'); d.turns = false; let on = true; void s.script(async () => { while (on) { s.play('heel_tap'); await s.to(d, { sx: -d.sx }, 150, 'line'); } d.sx = 1; }); await go(1300, 3); on = false; await s.wait(170); d.turns = true; }
      else await go(900);
      this.as('climb'); d.mirror = face; d.rot = 0; void s.to(d, { rot: face ? 0.12 : -0.12 }, 240); s.play('shop_hmm'); this.room.hint(me.x, 20); await this.forTouch(i ? 3200 : 5600); this.room.hint(null); d.rot = 0; side = 1 - side; await this.scoot(end(side)); this.room.count(i + 1);
    }
    // He gives up and hides his eyes. The car comes to him, very quietly.
    const away = side ? 1 : -1; this.as('cry'); d.mirror = side > 0; d.y = 0; await s.to(d, { x: 0.5 + away * -0.14, sy: 1 }, 420); s.play('baby_laugh'); for (let k = 0; k < 4; k++) await s.to(d, { rot: k % 2 ? 0.05 : -0.05 }, 130); void s.to(d, { rot: 0 }, 120); this.room.hint(me.x, 20); await this.forTouch(4600); this.room.hint(null);
    const x0 = me.x, stop = d.x + away * (half() + 0.03); for (let k = 1; k <= 4; k++) { this.speed = -away * 3; s.play('wall_toe'); await s.to(me, { x: x0 + (stop - x0) * k / 4 }, 300, 'out'); this.speed = 0; await s.wait(170); }
    s.play('beep'); this.as('air'); s.play('spring'); await s.hop(d, { x: me.x, y: me.size * 0.62 }, { ms: 760, high: 42 }); this.as('row'); d.shadow = 0; d.z = 6; s.play('shop_plop'); void s.to(this, { jump: 0 }, 320, 'back', { jump: -3 });
    // And he rows it home with two spoons.
    this.riding = true; const tick = s.tick; let stroke = 0; s.tick = dt => {
      if (this.goal != null && this.phase === 'after') { const far = Math.max(half(), Math.min(0.98 - half(), this.goal)) - me.x, v = Math.sign(far) * Math.min(0.5, Math.abs(far) * 3); me.x += v * dt / 1000; this.speed = v * s.wide / (11 * me.size / 100); }
      tick(dt); d.x = me.x - me.rot * 0.1; d.y = me.y + me.size * 0.6; const on = Math.abs(this.speed) > 0.5; d.rot = me.rot + Math.sin(s.t / (on ? 130 : 420)) * (on ? 0.13 : 0.05); d.sx = 1 + Math.sin(s.t / 130) * (on ? 0.05 : 0); if (on && (stroke += dt) > 820) { stroke = 0; s.play('whoosh'); }
    };
    await s.wait(500); s.play('jingle'); this.speed = 9; await s.to(me, { x: 1.4 }, 1000, 'in'); await s.place('beach'); me.x = -0.4; await s.to(me, { x: 0.5 }, 1500, 'out'); this.speed = 0; s.play('laugh_daddy'); s.stars(0.5, 78, 12); this.phase = 'after'; await s.wait(400);
  }
}

// ------------------------------------------------------------------ Where are my glasses?
/** Her fish has them on. Wherever she touches the water it comes up, and he looks the other way. */
export class GlassesAct extends FishAct {
  static who = 'daddy';
  static art = { ...FishAct.art, peek: 'people/daddy/looking', wow: 'people/daddy/boothands', reach: 'people/daddy/catching', lost: 'people/daddy/missing-glasses', kissed: 'people/daddy/smooch', fall: 'people/daddy/tada', duck: 'next/fire/duck-look', glasses: 'gags/prop-daddy-glasses' };
  begin() {
    super.begin(); const s = this.s; this.cat.h = 46; this.cat.x = 0.19; this.dock.h = 19; this.dock.x = 0.15; this.worn = false;
    this.specs = s.add({ z: 2.1, raw: true, draw: g => this.wear(g) });
  }
  /** His glasses on her fish's own eye, whichever way it swims. */
  wear(g) {
    const me = this.me, img = this.img.glasses, s = this.s; if (!this.worn || !me?.puppet || !img || !me.alpha) return; const k = me.size * s.u / 100, eye = me.puppet.layer('eye')?.at || { x: 34, y: 42 }, o = me.puppet.spot(me.from), w = 36;
    g.save(); g.translate(s.X(me.x), s.Y(me.y)); g.rotate(me.rot); g.scale(k * me.sx * (!!me.mirror !== me.puppet.flip ? -1 : 1), k * me.sy); g.translate(eye.x - o.x, eye.y - o.y); g.drawImage(img, -w / 2, -w * 0.2, w, w * 0.4); g.restore();
  }
  /** One of his pictures at the size that keeps his head the same. */
  as(key) { const d = this.cat; this.s.pose(d, this.img[key], false); d.h = 46 * ({ lost: 0.96, fall: 1.26 }[key] || 1); }
  touch(kind, at) { if (this.phase === 'draw') return; if (kind === 'down') { this.taps++; this.want = Math.max(0.1, Math.min(this.phase === 'after' ? 0.72 : 0.92, at.x)); if (this.phase === 'after' && !this.busy) { this.busy = true; void this.s.script(async () => { await this.popUp(this.want); this.busy = false; }); } } }
  /** Up it comes, glasses on, very pleased; and he is looking the wrong way. */
  async popUp(x, high = 17) {
    const s = this.s, me = this.me, d = this.cat, gap = 38 / s.wide; if (Math.abs(x - d.x) < gap || (!this.wet && x < d.x)) x = this.wet && x < d.x ? Math.max(0.07, d.x - gap) : Math.min(0.92, d.x + gap); this.flying = true; await s.to(me, { y: -34 }, 240, 'in'); me.x = x; me.rot = 0; this.turn(d.x - x || -1); if (d.alpha && !this.wet) d.mirror = x > d.x;
    s.splash(x, 0, 1, 'pond_dip'); await s.to(me, { y: high }, 380, 'back'); s.play('tiny_peep'); for (let k = 0; k < 4; k++) await s.to(me, { rot: k % 2 ? 0.14 : -0.14 }, 130); await s.to(me, { rot: 0 }, 90);
  }
  async dive() { const s = this.s, me = this.me; await s.to(me, { y: -30 }, 260, 'in'); s.splash(me.x, 0, 0.7); }
  async play() {
    const s = this.s, me = this.me, d = this.cat, n = this.many([2, 3, 3, 4, 5]); this.phase = 'play'; this.goal = 0.7; void s.to(me, { size: 50 }, 400); this.as('peek'); d.mirror = false;
    await s.wait(450); this.room.hint(0.66, 6); await this.forTouch(5200); this.room.hint(null);
    // Over his head, and they are gone.
    await this.leap(0.03, 50, u => { if (u > 0.62 && !this.worn) { this.worn = true; this.as('lost'); s.play('pop'); s.stars(d.x, 48, 6); } }); s.play('laugh_daddy'); await s.wait(500); s.play('shop_hmm'); for (let k = 0; k < 2; k++) { d.mirror = !d.mirror; await s.wait(380); }
    for (let i = 0; i < n; i++) {
      this.want = null; const by = [0.62, 0.44, 0.8, 0.5, 0.7][i]; this.room.hint(by, -4); await this.forTouch(i ? 3400 : 5200); this.room.hint(null); await this.popUp(this.want ?? by); this.room.count(i + 1); await s.wait(260); const away = this.dive();
      // Was that something? He turns round just too late.
      await s.wait(170); d.mirror = !d.mirror; s.play('shop_hmm'); await s.hop(d, {}, { high: 4, ms: 260 }); await away; await s.wait(420);
    }
    // On top of his head it is easiest to miss of all.
    this.room.hint(d.x, 52); await this.forTouch(3600); this.room.hint(null); this.turn(1); me.x = 0.5; s.splash(0.5, 0, 1, 'pond_dip'); await s.hop(me, { x: d.x, y: 50 }, { ms: 620, high: 18 }); s.play('shop_plop'); for (let k = 0; k < 6; k++) { if (k % 2) s.play('wall_toe'); await Promise.all([s.to(me, { rot: k % 2 ? 0.16 : -0.16 }, 170), s.to(d, { rot: k % 2 ? -0.05 : 0.05 }, 170)]); } d.rot = me.rot = 0; await s.wait(250);
    // It feels sorry for him: a kiss, and his glasses back. He is so happy that he forgets where he is standing.
    d.mirror = false; await s.hop(me, { x: d.x + 25 / s.wide, y: 34 }, { ms: 380, high: 6 }); this.turn(-1); s.play('mwah'); s.burst(d.x + 0.06, 40, { n: 6, shape: 'heart', colors: ['#e8476a', '#ff9fb2'], size: 2.6, up: 26, out: 16, fall: 12, life: 900 }); this.worn = false; this.as('kissed'); void s.to(me, { y: -9, x: 0.72 }, 520, 'in').then(() => { this.flying = false; this.goal = 0.76; s.splash(0.72, 0, 1); }, () => {}); await s.wait(520);
    this.as('fall'); s.play('success'); for (let k = 0; k < 2; k++) await s.hop(d, {}, { high: 6, ms: 300 }); for (let k = 0; k < 5; k++) await s.to(d, { rot: k % 2 ? 0.13 : -0.13 }, 150); s.play('fall_whistle'); d.z = 1.9; await s.hop(d, { x: 0.38, y: -52 }, { ms: 900, high: 40 }); d.rot = 0; s.splash(0.38, 0, 2.6); s.shake = 0.7; d.alpha = 0;
    for (let i = 0; i < 4; i++) { s.burst(0.38, -3, { n: 3, colors: ['#eafcff'], size: 1.1, up: 14, out: 3, fall: -6, life: 700 }); if (i % 2) s.play('pond_lip'); await s.wait(230); }
    // Up he comes, with a duck. And the glasses?
    const duck = s.add({ img: this.img.duck, h: 15, z: 1.95, alpha: 0 }); this.wet = true; d.mirror = false; d.x = 0.38; d.y = -48; d.alpha = 1; this.as('lost'); s.splash(0.38, 0, 1.6, 'pond_dip'); await s.to(d, { y: -13 }, 520, 'back'); s.play('duck_call'); s.play('laugh_daddy'); s.stars(0.38, 42, 10); const tick = s.tick; s.tick = dt => { tick(dt); d.rot = Math.sin(s.t / 600) * 0.06; duck.alpha = 1; duck.x = d.x + 1.5 / s.wide; duck.y = d.y + 41 + Math.abs(Math.sin(s.t / 260)) * 1.5; duck.rot = -d.rot; };
    await s.wait(900); s.play('shop_hmm'); d.mirror = true; await s.wait(500); this.worn = true; await this.popUp(0.67, 15); s.play('giggle'); this.phase = 'after'; await s.wait(300);
  }
}

// ------------------------------------------------------------------ Who is in the snowman?
/** Her sun is warm. Wherever she takes it, somebody comes out of the snow; and one of the snowmen
 * has Daddy's glasses on, and runs. */
export class ThawAct extends SunAct {
  static place = 'snow'; static who = 'daddy';
  static art = { ...SunAct.art, snow: 'winter/snowfriend', glasses: 'gags/prop-daddy-glasses', dada: 'people/dada/hide', dadalaugh: 'people/dada/laughing', kitty: 'gags/more/winter/snow6', kittylaugh: 'riverlight/cat-laugh', chick: 'gags/plays/nest6', chicklaugh: 'gags/plays/nest6', tada: 'people/daddy/tada' };
  get hills() { return this.phase === 'draw' ? super.hills : this.s.H; }
  get night() { return 0; }
  begin() {
    super.begin(); const s = this.s; this.bear.alpha = this.cat.alpha = 0; this.men = [0.17, 0.83].map((x, i) => this.man(x, 30, ['dada', 'kitty'][i]));
    const tick = s.tick; s.tick = dt => { tick(dt); this.melting(dt); }; s.before = g => { this.rain(g); this.glassesOn(g); };
    void s.script(async () => { while (this.phase === 'draw') { await s.wait(1900); if (this.phase !== 'draw') return; const m = this.men[Math.floor(s.t / 1900) % 2]; for (let k = 0; k < 4; k++) await s.to(m, { rot: k % 2 ? 0.04 : -0.04 }, 80); m.rot = 0; } });
  }
  man(x, h, who) { return this.s.add({ snow: true, img: this.img.snow, x, y: -1, h, tall: h, z: 4, shadow: h * 0.5, who, melt: 0 }); }
  /** Snow, until there is sun. */
  rain(g) { if (this.wet < 0.04) return; const s = this.s; g.save(); g.globalAlpha = this.wet * 0.9; g.fillStyle = '#ffffff'; for (const [x, y, v] of this.drops) { g.beginPath(); g.arc(s.X(x) + Math.sin(s.t / 700 + v) * s.u * 2, s.Y(y * 1.3), s.u * (0.5 + v / 200), 0, 7); g.fill(); } g.restore(); }
  glassesOn(g) { const m = this.last, img = this.img.glasses, s = this.s; if (!m || !img || m.gone) return; const h = m.h * m.sy * s.u, w = m.tall * s.u * 0.36; g.save(); g.translate(s.X(m.x), s.Y(m.y)); g.rotate(m.rot); g.drawImage(img, -w / 2 - m.tall * s.u * 0.05, -h * 0.86 - w * 0.05, w, w * 0.4); g.restore(); }
  /** Under her sun the snow goes down and runs off as water. */
  melting(dt) {
    const s = this.s, me = this.me; if (!me || this.phase === 'draw') return; if (this.to) { me.x += (this.to.x - me.x) * Math.min(1, dt / 130); me.y += (this.to.y - me.y) * Math.min(1, dt / 130); }
    me.pose = { rays: { rot: s.t / 5200, sx: 1 + Math.sin(s.t / 160) * 0.05, sy: 1 + Math.sin(s.t / 160) * 0.05 } };
    for (const m of this.men) {
      if (m.gone || m.safe) continue; const near = Math.abs(m.x - me.x) < Math.max(0.09, 11 / s.wide), was = m.melt; if (near) m.melt = Math.min(1, m.melt + dt / (m === this.last ? 2100 : 1500));
      m.sy = 1 - m.melt * 0.72; m.sx = 1 + m.melt * 0.34; if (near && !m.busy) m.rot = Math.sin(s.t / 60) * 0.02;
      if (near && Math.random() < dt / 70) s.burst(m.x + (Math.random() - 0.5) * 0.12, m.h * m.sy * Math.random(), { n: 1, colors: ['#bfe9f5', '#ffffff'], size: 1.2, up: 3, out: 5, fall: 60, life: 520 });
      if (Math.floor(m.melt * 5) > Math.floor(was * 5)) s.play('pond_drop'); if (m.melt >= 1) m.gone = true;
    }
  }
  touch(kind, at) { if (this.phase === 'draw') return; if (kind === 'down') this.taps++; if (kind === 'up') return; this.idle = 0; this.to = { x: Math.max(0.07, Math.min(0.93, at.x)), y: Math.max(56, Math.min(84, at.y)) }; }
  /** Out of the last of the snow, with some of it still on. */
  async out(m, key, h, sound) { const s = this.s; m.alpha = 0; s.snow(m.x, 5, 1.6); s.play('pop'); const a = s.add({ img: this.img[key], x: m.x, y: 0, h, z: 4.2, shadow: h * 0.2 }); s.play(sound); await s.to(a, { sy: 1 }, 420, 'back', { sy: 0.4 }); await s.wait(500); return a; }
  /** Wait for her sun to do it. If nobody moves it, it wanders over by itself. */
  async thaw(m) { const s = this.s; this.idle = 0; this.room.hint(m.x, m.tall * 0.6); let shown = true; await s.until(() => { this.idle += 16; if (shown && Math.abs(this.me.x - m.x) < 0.12) { shown = false; this.room.hint(null); } if (this.idle > 4200) this.to = { x: m.x, y: 62 }; return m.gone; }, 26000); this.room.hint(null); m.gone = true; }
  async play() {
    const s = this.s, me = this.me, wide = s.wide > 110, n = this.many([2, 3, 3, 3, 3]); this.phase = 'play'; this.to = { x: 0.5, y: 74 }; me.from = { x: 50, y: 50 }; void s.to(me, { size: 40 }, 600); const H = wide ? 40 : 30;
    for (const c of this.clouds) s.drop(c); this.clouds = []; this.men.forEach((m, i) => { m.tall = H; void s.to(m, { h: H, x: n === 2 ? [0.27, 0.73][i] : [0.18, 0.82][i] }, 500); }); if (n > 2) { const mid = this.man(0.5, 0.01, 'chick'); mid.tall = H; this.men.push(mid); void s.to(mid, { h: H }, 520, 'back'); }
    await s.wait(620); const people = [], what = { dada: ['dada', wide ? 47 : 40, 'laugh_dada'], kitty: ['kitty', 25, 'meow'], chick: ['chick', 18, 'tiny_peep'] };
    // Any order she likes: whoever is under her sun comes out.
    for (let k = 0; k < n; k++) { const left = () => this.men.filter(m => !m.out), first = left()[0]; await Promise.race([this.thaw(first), s.until(() => left().some(m => m.gone))]); this.room.hint(null); const m = left().find(q => q.gone) || first; m.gone = m.out = true; people.push([m.who, await this.out(m, ...what[m.who])]); this.room.count(k + 1); }
    // One more comes along all by itself. Snowmen do not wear glasses.
    this.to = { x: 0.5, y: 80 }; const last = this.last = this.man(1.2, H * 1.18, 'daddy'); last.z = 6; last.safe = last.busy = true; this.men.push(last); const tip = async x => { const from = last.x, k = 6; for (let i = 1; i <= k; i++) { s.play('wall_toe'); await Promise.all([s.hop(last, { x: from + (x - from) * i / k }, { ms: 210, high: 3 }), s.to(last, { rot: i % 2 ? 0.09 : -0.09 }, 210)]); } last.rot = 0; };
    await tip(0.66); for (const [, a] of people) void s.hop(a, {}, { high: 4, ms: 300 }); s.play('boo_answer'); await s.wait(500); last.safe = false; let runs = 0, going = false; this.idle = 0; this.room.hint(last.x, last.tall * 0.6);
    // Run! It gets a little smaller every time her sun is over it.
    await s.until(() => { this.idle += 16; if (this.idle > 3800) this.to = { x: last.x, y: 66 }; if (!going && !last.gone && runs < 5 && Math.abs(me.x - last.x) < 0.13) { this.room.hint(null); going = true; runs++; const x = last.x > 0.5 ? 0.31 + Math.random() * 0.06 : 0.63 + Math.random() * 0.06; void s.script(async () => { await s.wait(320); s.play(runs % 2 ? 'cat_zip' : 'whoosh'); const from = last.x; let t = 0; await s._hold(dt => { t += dt; const u = Math.min(1, t / 760); last.x = from + (x - from) * u; last.y = -1 + Math.abs(Math.sin(t / 70)) * 5; last.rot = Math.sin(t / 70) * 0.12; return u >= 1; }); last.y = -1; last.rot = 0; await s.wait(260); going = false; }); } return last.gone && !going; }, 40000);
    this.room.hint(null); last.gone = last.out = true; const dad = await this.out(last, 'tada', 62, 'success'); dad.z = 4.1; void s.hop(dad, { x: 0.5 }, { high: 10, ms: 460 });
    for (const [who, a] of people) { s.pose(a, this.img[who + 'laugh']); a.z = who === 'chick' ? 7 : 4.3; void s.hop(a, { x: { dada: 0.15, kitty: wide ? 0.78 : 0.85, chick: wide ? 0.62 : 0.68 }[who] }, { high: 8, ms: 460 }); } s.play('giggles'); s.stars(0.5, 60, 10); await s.wait(700);
    // It was so nice in there. In he goes again.
    this.dad = dad; this.phase = 'after'; await s.wait(300); void s.script(async () => { await s.wait(1700); for (;;) { await this.again(); const n = this.taps; await s.wait(1500); await s.until(() => this.taps > n); } });
  }
  async again() {
    const s = this.s, dad = this.dad; s.play('fall_whistle'); const m = this.last = this.man(dad.x, this.men.at(-1).tall, 'daddy'); m.z = 6; m.safe = m.busy = true; m.y = 130; this.men = [m]; await s.to(m, { y: -1 }, 420, 'in'); dad.alpha = 0; s.snow(m.x, 6, 1.6); s.play('shop_plop'); await s.to(m, { sy: 1 }, 300, 'back', { sy: 0.7 }); m.safe = false; await s.until(() => m.gone); m.alpha = 0; dad.alpha = 1; s.snow(m.x, 5, 1.5); s.play('pop'); s.play('laugh_daddy'); await s.to(dad, { sy: 1 }, 380, 'back', { sy: 0.5 });
  }
}

// ------------------------------------------------------------------ Daddy is the balloon
/** One lot of air for two: she presses her balloon and it goes into Daddy, she presses Daddy and
 * it goes back. Until there is too much Daddy. */
export class AirAct extends BalloonAct {
  static place = 'lane'; static who = 'daddy';
  static art = { idle: 'people/daddy/looking', wow: 'people/daddy/boothands', thin: 'people/daddy/smooch', big: 'people/daddy/proud', fly: 'people/daddy/wings', laugh: 'people/daddy/tickle' };
  seat() { return { x: 0.68, y: 34, size: 46, z: 3, from: { x: 50, y: 50 } }; }
  begin() {
    const s = this.s; this.b = 0.25; this.lump = null; this.dad = s.add({ img: this.img.idle, x: 0.27, y: 0, h: 46, z: 4, shadow: 11 });
    s.tick = () => { if (!this.me) return; const sway = Math.sin(s.t / 900); this.me.pose = this.faces(); if (this.phase === 'draw') { this.me.y = 38 + Math.sin(s.t / 520) * 1.6; this.me.rot = sway * 0.05; } }; s.before = g => this.tube(g);
    void s.script(async () => { while (this.phase === 'draw') { await s.wait(2100); if (this.phase !== 'draw') return; await s.hop(this.dad, {}, { high: 4, ms: 320 }); } });
  }
  async part(name) { const s = this.s; if (name === 'balloon') { s.play('hose_swell'); s.pose(this.dad, this.img.wow); } else if (name === 'string') { s.play('spring'); s.pose(this.dad, this.img.thin); await s.wait(500); s.pose(this.dad, this.img.idle); } else if (name === 'smile') { s.play('giggle'); await s.to(this.me, { sx: 1, sy: 1 }, 320, 'back', { sx: 1.12, sy: 0.9 }); } else s.play('pond_lip'); }
  /** The string is a tube, from the balloon to his mouth, and the air goes along it in a lump. */
  tube(g) {
    const s = this.s, me = this.me, d = this.dad; if (this.phase === 'draw' || this.loose || !me?.puppet) return; const line = me.puppet.lines.find(l => l.layer === 'string') || me.puppet.lines[0];
    const x0 = s.X(me.x), y0 = s.Y(me.y - me.size * 0.46), x1 = s.X(d.x + 0.012), y1 = s.Y(d.y + this.mouth()), mx = (x0 + x1) / 2, my = Math.max(y0, y1) + s.u * 9, at = t => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * mx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * my + t * t * y1];
    g.save(); g.lineCap = 'round'; const way = () => { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke(); }; g.strokeStyle = '#fffdf6'; g.lineWidth = s.u * 2.7; way(); g.strokeStyle = line.c; g.lineWidth = s.u * 1.3; way();
    if (this.lump != null) { const [x, y] = at(this.lump); g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(x, y, s.u * 3.6, 0, 7); g.fill(); g.fillStyle = line.c; g.beginPath(); g.arc(x, y, s.u * 2.6, 0, 7); g.fill(); } g.restore();
  }
  mouth() { const d = this.dad; return d.h * (d.img === this.img.fly ? 0.62 : 0.65) * d.sy; }
  /** How the two of them look with this much of the air in Daddy: 0 none, 1 all, and then more. */
  shape(b = this.b) { return { dad: { sx: 0.66 + b * 1.05, sy: 0.97 + b * 0.13 }, size: 66 - b * 40 }; }
  look() { const d = this.dad, key = this.b < 0.2 ? 'thin' : this.b > 0.72 ? 'big' : 'wow'; if (d.img !== this.img[key]) { d.img = this.img[key]; } d.h = 46 * (key === 'big' ? 1.04 : 1); }
  touch(kind, at, px) { if (kind !== 'down') return; this.taps++; this.chosen = at.x < (this.dad.x + this.me.x) / 2 || this.s.hit(this.dad, px.x, px.y, 0) ? 'dad' : 'balloon'; if (this.phase === 'after' && !this.busy) { this.busy = true; const who = this.chosen; void this.s.script(async () => { if (who === 'dad') await this.pfft(); else { await this.press('balloon', 0.45); await this.s.wait(200); await this.press('dad', 0.45); } this.busy = false; }); } }
  /** Press one: it gives, the lump runs along, the other one swells. */
  async press(who, much = 0.38, most = 1.12) {
    const s = this.s, d = this.dad, me = this.me, out = who === 'dad', to = Math.max(0.02, Math.min(most, this.b + (out ? -much : much))), a = out ? d : me; s.play('paw_squeeze'); await s.to(a, { sy: a.sy * 0.82 }, 90, 'out'); this.b = to; const w = this.shape(); void s.to(a, out ? w.dad : { size: w.size, sy: 1 }, 380, 'both');
    this.lump = out ? 1 : 0; await s.to(this, { lump: out ? 0 : 1 }, 360, 'line'); this.lump = null; s.play('hose_swell'); this.look(); await s.to(out ? me : d, out ? { size: w.size } : w.dad, 420, 'back');
  }
  async play() {
    const s = this.s, me = this.me, d = this.dad, n = this.many([3, 4, 5, 5, 6]); this.phase = 'play'; me.from = { x: 50, y: 50 }; this.look(); const w = this.shape(); void s.to(d, { x: 0.25, ...w.dad }, 480); await s.to(me, { x: 0.71, y: 46, size: w.size, rot: 0 }, 520);
    for (let i = 0; i < n; i++) { const next = this.b < 0.55 ? 'balloon' : 'dad'; this.chosen = null; this.room.hint(next === 'dad' ? d.x : me.x, next === 'dad' ? 24 : me.y); await this.forTouch(i ? 3000 : 5600); this.room.hint(null); /* a bigger squeeze every time */ await this.press(this.chosen || next, 0.32 + i * 0.11, 0.95); this.room.count(i + 1); s.play(this.b > 0.72 ? 'laugh_daddy' : this.b < 0.2 ? 'tiny_peep' : 'pop'); await s.wait(160); }
    // All of it into Daddy, and a bit more. He is lighter than he was.
    while (this.b < 1) { this.room.hint(me.x, me.y); await this.forTouch(2600); this.room.hint(null); await this.press('balloon', 0.55); }
    s.play('stretch'); for (let k = 0; k < 6; k++) await s.to(d, { sx: 1.84 + (k % 2 ? 0.1 : -0.04), rot: k % 2 ? 0.04 : -0.04 }, 110); await this.lift(); await this.pfft(true);
    s.stars(d.x, 52, 12); s.play('laugh_daddy'); this.phase = 'after'; await s.wait(400);
  }
  /** Up he goes, round as a ball, paddling. */
  async lift() { const s = this.s, d = this.dad; d.img = this.img.fly; d.h = 66; d.sx = 1.9; d.sy = 1.05; d.rot = 0; s.play('slide_up'); await s.to(d, { y: 24, x: 0.34 }, 900, 'back'); let t = 0; this.room.hint(d.x, 58); const n = this.taps; await s._hold(dt => { t += dt; d.y = 24 + Math.sin(t / 300) * 2.5; d.rot = Math.sin(t / 420) * 0.12; return this.taps > n || t > 4600; }); this.room.hint(null); }
  /** And out it all comes: twice round the sky, flat on the ground, and her balloon blows him up again. */
  async pfft(up = false) {
    const s = this.s, d = this.dad, me = this.me; if (!up) { while (this.b < 1) await this.press('balloon', 0.6); await this.lift(); } this.loose = true; s.play('deflate'); const x = d.x, y = d.y, ms = s.calm ? 700 : 2600; d.z = 8; d.from = 'middle'; d.y = y + 34; const y0 = d.y; let t = 0;
    await s._hold(dt => { t += dt; const u = Math.min(1, t / ms), a = u * 14; d.x = 0.5 + (x - 0.5) * (1 - u) + Math.sin(a) * 0.36 * Math.min(1, u * 5) * (1 - u * 0.4); d.y = y0 + (Math.cos(a * 1.3) - 1) * 13 * (1 - u) - u * 26; d.rot = a * 1.5; d.sx = 1.9 - u * 1.25; if (Math.random() < 0.5) s.burst(d.x, d.y, { n: 1, colors: ['#ffffff', '#e4f0ff'], size: 2, up: 4, out: 8, fall: 0, life: 420 }); return u >= 1; });
    s.play('fall_whistle'); await s.to(d, { x: 0.32, y: 24, rot: 18.85 }, 260, 'in'); d.rot = 0; d.from = 'base'; d.y = 0; d.z = 4; d.img = this.img.big; d.h = 48; d.sx = 1.75; d.sy = 0.2; s.play('shop_thunk'); s.shake = 0.9; s.burst(d.x, 1, { n: 12, colors: ['#e9d3b4', '#fff3df'], size: 2, up: 12, out: 26, life: 460 }); await s.to(d, { sx: 1.75 }, 260, 'back', { sx: 2.1 }); await s.wait(500); s.play('tiny_peep'); await s.to(d, { sy: 0.28 }, 180); await s.to(d, { sy: 0.2 }, 180);
    this.loose = false; this.room.hint(me.x, me.y); this.chosen = null; await this.forTouch(3000); this.room.hint(null); this.b = 0.02; me.size = this.shape().size; s.play('hose_swell'); await s.to(me, { size: 72 }, 300, 'back'); this.b = 0.32; const w = this.shape(); s.play('paw_squeeze'); void s.to(me, { size: w.size }, 380); this.lump = 0; await s.to(this, { lump: 1 }, 340, 'line'); this.lump = null; d.img = this.img.laugh; d.h = 46; s.play('boing'); await s.to(d, w.dad, 620, 'bounce', { sx: 1.4 });
  }
}
