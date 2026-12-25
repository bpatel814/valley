// meet.js - she drew somebody, and they come to see. Her face goes on over their own, with
// a real body under it, and then everybody wants one. Anything that is not a face is held
// up high and carried round like a prize. No painted face is ever stuck onto her drawing.
import { Act } from './act.js';

// Where each friend's head is (from the middle, down from the top) and how big, in their own heights.
const FRIENDS = [
  { key: 'mama', art: 'people/mama/kite-cheer', plain: 'people/mama/looking', h: 56, head: [0, 0.2, 0.36] },
  { key: 'bear', art: 'riverlight/bear-sit', plain: 'riverlight/bear-wow', h: 34, head: [-0.02, 0.27, 0.6] },
  { key: 'cat', art: 'riverlight/cat-sit', plain: 'riverlight/cat-wow', h: 29, head: [0.02, 0.28, 0.6] },
  { key: 'dada', art: 'people/dada/laughing', plain: 'people/dada/looking', h: 60, head: [0, 0.16, 0.32] },
  { key: 'penguin', art: 'gags/more/snow/roll1', plain: 'gags/more/snow/roll2', h: 27, head: [0, 0.32, 0.72] },
  { key: 'daddy', art: 'people/daddy/proud', plain: 'people/daddy/kite-cheer', h: 60, head: [0, 0.19, 0.36] },
  { key: 'ba', art: 'people/ba/clapping', plain: 'people/ba/kite-cheer', h: 56, head: [0, 0.19, 0.36] },
];
const FACE = { mamaportrait: 'mama', bearfriend: 'bear', chellarfriend: 'cat' };
export class MeetAct extends Act {
  static place = 'snow';
  static art = Object.fromEntries(FRIENDS.flatMap(f => [[f.key, f.art], [f.key + 'plain', f.plain]]));
  constructor(room) { super(room); const first = FACE[this.pic.id]; this.face = !!first; this.cast = [...FRIENDS].sort((a, b) => (b.key === (first || 'bear')) - (a.key === (first || 'bear'))); }

  seat() { return this.face ? { x: 0.68, y: 24, size: 50, z: 4, from: 'middle' } : { x: 0.66, y: 0, size: 56, z: 4, from: { x: 50, y: 95 } }; }
  begin() {
    const s = this.s, f = this.cast[0]; this.wearers = []; this.first = this.enter(f, 0.26, 0.86);
    s.tick = dt => this.ride(dt);
    void s.script(async () => { while (this.phase === 'draw') { await s.wait(3000); if (this.phase !== 'draw') return; await s.hop(this.first, {}, { high: 2.5, ms: 320 }); } });
  }
  enter(f, x, size = 1) { return this.s.add({ f, img: this.img[f.key + 'plain'], x, y: 0, h: f.h * size, z: 3, shadow: f.h * 0.2 }); }
  async part(_name, i) {
    const s = this.s; s.play(i ? 'pop' : 'shop_plop'); await s.to(this.me, { sx: 1, sy: 1 }, 320, 'back', { sx: 1.1, sy: 0.9 });
    if (i === 0) { s.pose(this.first, this.img[this.first.f.key]); }
  }
  ride() {
    const s = this.s; if (this.me && this.phase === 'draw') { this.me.pose = { eyes: { sx: 1, sy: this.blink() }, tail: { rot: Math.sin(s.t / 380) * 0.18 } }; this.me.rot = Math.sin(s.t / 900) * 0.03; }
    for (const w of this.wearers) {
      if (!w.mask || w.loose) continue; const [dx, dy, r] = w.f.head, m = w.mask, up = w.up || 0; m.pose = { eyes: { sx: 1, sy: this.blink() }, tail: { rot: Math.sin(s.t / 300 + w.x * 9) * 0.25 } };
      const cos = Math.cos(w.rot), sin = Math.sin(w.rot), lx = dx * w.h * (w.mirror ? -1 : 1), ly = this.face ? w.h * (1 - dy) + up * w.h * r * 1.05 : w.h * 0.96 + Math.sin(s.t / 260 + w.x * 7) * 0.8;
      m.x = w.x + (lx * cos + ly * sin) / s.wide; m.y = w.y + ly * cos - lx * sin; m.rot = w.rot + (w.tilt || 0) + up * 0.12;
      if (this.face) { const b = m.puppet.box; m.size = r * w.h * 1.16 / Math.max(b.w, b.h) * 100; }
    }
  }
  give(w, puppet, own) { const m = own || this.s.add({ puppet, x: w.x, y: 60, size: 40, z: 5, from: this.face ? 'middle' : 'base' }); m.from = this.face ? 'middle' : 'base'; m.z = w.z + 0.5; w.mask = m; if (!this.face) m.size = Math.min(48, w.h * 1.15); this.wearers.push(w); return m; }

  touch(kind, _at, px) {
    if (kind !== 'down') return; this.taps++; if (this.phase !== 'after') return;
    const w = [...this.wearers].sort((a, b) => b.z - a.z).find(q => this.s.hit(q, px.x, px.y)); if (w && !w.busy) void this.s.script(() => this.boo(w));
  }
  /** Up goes the face, and there is somebody underneath. */
  async boo(w) { const s = this.s; w.busy = true; s.play('pop'); if (this.face) { await s.to(w, { up: 1 }, 170, 'out'); s.play('giggle'); await s.wait(620); await s.to(w, { up: 0 }, 200, 'back'); } else { const m = w.mask; w.loose = true; s.play('whoosh'); await Promise.all([s.hop(m, {}, { ms: 760, high: 34 }), s.to(m, { rot: 6.283 }, 760, 'line')]); m.rot = 0; w.loose = false; s.play('shop_plop'); await s.to(w, { sy: 1 }, 240, 'back', { sy: 0.88 }); } w.busy = false; }

  async play() {
    const s = this.s, me = this.me, n = this.many([3, 4, 5, 6, 7]), w = this.first; this.phase = 'play';
    // They look at it, they look at us, and on it goes.
    s.pose(w, this.img[w.f.key + 'plain']); await s.to(w, { h: w.f.h, x: 0.36 }, 500); await s.wait(300); s.pose(w, this.img[w.f.key]);
    this.room.hint(me.x, 24); await this.forTouch(4800); this.room.hint(null); s.play('whoosh'); const t = { ...me }; me.z = 6; await s.hop(me, { x: w.x, y: this.face ? w.h * 0.75 : w.h }, { ms: 520, high: 24 }); void t; this.give(w, null, me); s.play('shop_plop'); await s.to(w, { sy: 1 }, 300, 'back', { sy: 0.86 }); await this.boo(w); this.room.count(1);
    // Now everybody.
    for (let i = 1; i < n; i++) {
      const f = this.cast[i], left = i % 2 === 1, slot = this.slot(i, n), a = this.enter(f, left ? -0.16 : 1.16); a.z = 3 - (i % 3) * 0.2 - (f.h > 50 ? 0.7 : 0); void s.to(w, { x: this.slot(0, n) }, 500);
      await s.walk(a, slot, { ms: 720 }); this.room.hint(slot, a.h * 0.7); await this.forTouch(2600); this.room.hint(null); s.pose(a, this.img[f.key], false); this.give(a, this.another(i - 1)); s.play(i % 2 ? 'boing' : 'shop_plop'); await s.to(a, { sy: 1 }, 260, 'back', { sy: 0.84 }); this.room.count(i + 1);
    }
    // One dance, all together, and then who is who?
    s.play('jingle'); for (let beat = 0; beat < 8; beat++) { s.play(beat % 2 ? 'tap' : 'heel_tap'); await Promise.all(this.wearers.map((a, i) => Promise.all([s.hop(a, { x: a.x + (beat % 2 ? -1 : 1) * 0.022 }, { ms: 250, high: 6 }), s.to(a, { rot: (beat + i) % 2 ? 0.11 : -0.11 }, 240)]))); }
    for (const a of this.wearers) void s.to(a, { rot: 0 }, 200); await s.wait(260);
    if (this.face) { s.play('success'); await Promise.all(this.wearers.map(async (a, i) => { await s.wait(i * 80); await this.boo(a); })); } else await Promise.all(this.wearers.map((a, i) => s.script(async () => { await s.wait(i * 110); await this.boo(a); })));
    s.stars(0.5, 60, 12); this.phase = 'after'; await s.wait(400);
  }
  slot(i, n) { const order = [0, -1, 1, -2, 2, -3, 3][i], wide = this.s.wide > 130 ? 0.42 : 0.46, step = Math.min(0.17, wide * 2 / Math.max(3, n)); return 0.46 + order * step; }
}
export default MeetAct;
