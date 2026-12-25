// second.js - what happens the next time she draws the same thing. The page is the same; the
// joke is another one, and in each of these it is her hand that keeps it going.
import { Act } from './act.js';
import { HouseAct } from './house.js';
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
    const more = [['daddy', 34, 'moo'], ['mama', 23, 'giggle']].slice(0, this.level > 1 ? 2 : 1); for (const [key, h, sound] of more) { const p = this.pet(key, 1.2, h, sound); p.home = this.pets.length === 1 ? 0.84 : 0.46; this.pets.push(p); s.play('patter'); await s.wait(700); s.play(sound); await s.wait(300); }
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
    const s = this.s, me = this.me, b = me.puppet.box, i = this.given++, spot = { x: b.x + b.w * ((i % 3) + 0.5) / 3, y: b.y + b.h * (Math.floor(i / 3) % 3 + 0.5) / 3 }, o = me.puppet.spot(me.from), k = me.size / 100, m = me.puppet.flip ? -1 : 1; me.puppet.bite(spot.x, spot.y, Math.max(12, Math.max(b.w, b.h) / 5.4)); s.play('nibble');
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
