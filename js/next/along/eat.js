// eat.js - somebody is very hungry. She drew the food, so she gives them each bite, and the
// bites come out of her own drawing. The last piece never goes where anybody planned.
import { Act } from './act.js';

const EATERS = {
  cookie: { art: { wait: 'people/daddy/looking', want: 'people/daddy/lick', eat: 'people/daddy/tasting', full: 'next/shop/daddy-cookiecheeks', run: 'people/daddy/kite-cheer' }, h: 58 },
  icecream: { art: { wait: 'people/dada/looking', want: 'people/dada/ordering', eat: 'people/dada/tasting', full: 'gags/plays/air5', run: 'people/dada/gallop' }, h: 58 },
  partycake: { art: { wait: 'people/veer/looking', want: 'people/veer/kite-cheer', eat: 'people/veer/tasting', full: 'people/veer/tasting', run: 'people/veer/chasing' }, h: 50 },
};
/** Do these squares of a grid all hang together? */
export function inOne(cells) {
  if (!cells.length) return true; const todo = [cells[0]], rest = new Set(cells.slice(1));
  while (todo.length) { const a = todo.pop(); for (const b of rest) if (Math.abs(a.col - b.col) + Math.abs(a.row - b.row) === 1) { rest.delete(b); todo.push(b); } } return !rest.size;
}
export class EatAct extends Act {
  static place = 'lane';
  static art = { ...Object.fromEntries(Object.entries(EATERS).flatMap(([id, e]) => Object.entries(e.art).map(([k, f]) => [id + k, f]))), cat: 'gags/chellar-trot', pounce: 'gags/chellar-pounce', roll: 'gags/more/snow/ears4', bear: 'riverlight/bear-laugh', mouse: 'gags/more/snow/pine5' };
  who(k) { return this.img[(EATERS[this.pic.id] ? this.pic.id : 'cookie') + k]; }
  seat() { return { x: 0.62, y: 1, size: 50, z: 4, from: { x: 50, y: 95 } }; }
  begin() {
    const s = this.s; this.eater = s.add({ img: this.who('wait'), x: 0.24, y: 0, h: (EATERS[this.pic.id] || EATERS.cookie).h * 0.86, z: 3, shadow: 11 }); this.bites = 0;
    s.tick = () => { if (this.me && this.phase === 'draw' && this.parts.size) this.me.rot = Math.sin(s.t / 700) * 0.03; };
    void s.script(async () => { while (this.phase === 'draw') { await s.wait(2600); if (this.phase !== 'draw') return; if (this.parts.size) await s.hop(this.eater, {}, { high: 3, ms: 320 }); else { await s.to(this.eater, { rot: 0.05 }, 260); await s.to(this.eater, { rot: 0 }, 260); } } });
  }
  async part(_name, i) { const s = this.s; s.play(i ? 'pop' : 'shop_plop'); s.pose(this.eater, this.who('want')); await s.to(this.me, { sx: 1, sy: 1 }, 320, 'back', { sx: 1.1, sy: 0.88 }); }

  touch(kind, at) {
    if (kind !== 'down') return; this.taps++;
    if (this.phase === 'feed') this.bitten = at; else if (this.phase === 'after') void this.s.script(() => this.wobble());
  }
  async wobble() { const s = this.s, e = this.eater; s.play('squeak'); await s.to(e, { sx: 1.1, sy: 0.9 }, 110); await s.to(e, { sx: 1, sy: 1 }, 320, 'back'); }

  /** The nearest spot of her drawing that is still there, from where she touched. */
  spotFor(at) {
    const me = this.me, s = this.s, k = me.size / 100, o = me.puppet.spot(me.from), m = me.puppet.flip ? -1 : 1, want = at ? { x: (at.x - me.x) * s.wide / k * m + o.x, y: o.y - (at.y - me.y) / k } : null;
    const left = this.left ||= (() => { const b = me.puppet.box, out = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) out.push({ x: b.x + b.w * (x + 0.5) / 3, y: b.y + b.h * (y + 0.5) / 3, col: x, row: y }); return out; })();
    // A corner of the page she never painted on is no bite, and the last real piece is not one either.
    const real = left.filter(p => me.puppet.leftAt(p.x, p.y, Math.max(6, Math.min(me.puppet.box.w, me.puppet.box.h) / 6)) > 24); left.splice(0, left.length, ...real); if (left.length < 2) return null; const from = want || { x: me.puppet.box.x, y: me.puppet.box.y };
    left.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
    // The nearest bite that does not cut it in two: half a cake cannot hang there by itself.
    const i = Math.max(0, left.findIndex(p => inOne(left.filter(q => q !== p)))); return left.splice(i, 1)[0];
  }
  /** Bits that hung on nothing after a bite fall off. */
  crumbs(bits) { const s = this.s, me = this.me, o = me.puppet.spot(me.from), k = me.size / 100, m = me.puppet.flip ? -1 : 1; for (const b of bits) s.burst(me.x + (b.x - o.x) * k * m / s.wide, me.y + (o.y - b.y) * k, { n: Math.min(6, 2 + Math.round(b.area / 40)), colors: [...new Set(me.puppet.lines.map(l => l.c)), '#fff1d6'], size: 1.6, up: 6, out: 8, fall: 90, shape: 'crumb' }); }
  async play() {
    const s = this.s, me = this.me, e = this.eater, n = this.many([6, 6, 7, 7, 8]); this.phase = 'play';
    void s.to(e, { h: (EATERS[this.pic.id] || EATERS.cookie).h, x: 0.3 }, 500); await s.to(me, { size: 66, x: 0.57, rot: 0 }, 500);
    this.phase = 'feed'; const r = Math.max(13, Math.max(me.puppet.box.w, me.puppet.box.h) / 5.2);
    for (let i = 0; i < n; i++) {
      s.pose(e, this.who('want')); this.bitten = null; if (i < 2) this.room.hint(me.x, me.y + me.size * 0.45); await this.forTouch(i ? 2800 : 5200); this.room.hint(null);
      const p = this.spotFor(this.bitten); if (!p) break; const o = me.puppet.spot(me.from), k = me.size / 100, m = me.puppet.flip ? -1 : 1, bx = me.x + (p.x - o.x) * k * m / s.wide, by = me.y + (o.y - p.y) * k;
      await s.to(e, { x: Math.min(bx - 0.08, 0.5), rot: 0.12 }, 170, 'out'); s.pose(e, this.who('eat')); me.puppet.bite(p.x, p.y, r); this.crumbs(me.puppet.loose(r * r * 1.7)); s.play(this.pic.id === 'icecream' ? 'nibble' : 'chomp');
      s.burst(bx, by, { n: 12, colors: [...new Set(me.puppet.lines.map(l => l.c)), '#fff1d6'], size: 1.5, up: 18, out: 18, fall: 90, shape: 'crumb' }); void s.to(me, { rot: 0 }, 240, 'back', { rot: i % 2 ? 0.08 : -0.08 });
      await s.to(e, { x: 0.3, rot: 0, sx: 1 + (i + 1) * 0.035 }, 260); s.play('crunch'); await s.wait(180); if (i < n - 1) this.room.count(i + 1);
    }
    // One piece left. Everyone looks at it.
    this.crumbs(me.puppet.loose()); this.phase = 'play'; s.pose(e, this.who('want')); s.play('shop_hmm'); await s.wait(650);
    const cat = s.add({ img: this.img.cat, x: 1.15, y: 0, h: 21, z: 6, faces: 'right', shadow: 9 }); s.play('patter'); await s.walk(cat, 0.78, { ms: 520 }); cat.mirror = true; cat.img = this.img.pounce; s.play('meow'); await s.hop(cat, { x: me.x }, { ms: 380, high: 16 });
    me.from = me.puppet.foot() || 'base'; const carry = who => { me.x = who.x - (who.mirror ? 1 : -1) * 0.02; me.y = who.y + who.h * 0.82; me.z = who.z + 0.1; }; me.size = 40; cat.img = this.img.cat; let holder = cat; const tick = s.tick; s.tick = dt => { tick(dt); if (holder) carry(holder); };
    // Out one side with him behind, back again the other way round, and once more with a surprise.
    s.pose(e, this.who('run'), false); e.sx = 1; e.sy = 1; e.h = 46; e.turns = false; s.play('patter');
    const pass = async (first, second, right, ms) => { const a = right ? -0.2 : 1.2, b = right ? 1.35 : -0.35; for (const w of [first, second]) w.mirror = !right; first.x = a; second.x = a - (right ? 1 : -1) * 0.26; await Promise.all([this.dash(first, b, ms), this.dash(second, b - (right ? 1 : -1) * 0.2, ms)]); };
    cat.mirror = false; await Promise.all([this.dash(cat, 1.25, 700), (async () => { await s.wait(160); e.mirror = false; await this.dash(e, 1.3, 900); })()]);
    s.play('patter'); await pass(cat, e, false, 1300); holder = e; s.play('meow'); await pass(e, cat, true, 1250);
    const bear = s.add({ img: this.img.roll, x: -0.3, y: 0, h: 25, z: 7, turns: false }); holder = bear; s.play('giggle'); bear.x = 1.2; e.mirror = cat.mirror = bear.mirror = true; e.x = 1.42; cat.x = 1.66; await Promise.all([this.dash(bear, 0.44, 900), this.dash(e, 0.72, 1150), this.dash(cat, 0.2, 1500)]);
    // Gone in one gulp by the smallest of them.
    holder = null; bear.mirror = false; e.sx = cat.sx = 1; await s.to(me, { y: 40, x: bear.x }, 260, 'out'); s.play('slide_up'); await s.to(me, { y: 14, size: 5 }, 260, 'in'); me.alpha = 0; s.pose(bear, this.img.mouse); bear.h = 30; s.play('munch'); await s.wait(420);
    s.pose(e, this.who('full'), false); e.h = (EATERS[this.pic.id] || EATERS.cookie).h * 0.92; cat.mirror = false; this.eater = e; s.play('cookie_burp'); s.play('boing'); await s.to(e, { sx: 1, sy: 1 }, 520, 'back', { sx: 1.2, sy: 0.84 }); s.play('giggle'); this.phase = 'after'; await s.wait(600);
  }
  async dash(who, x, ms) { const s = this.s, from = who.x; let t = 0; await s._hold(dt => { t += dt; const u = Math.min(1, t / ms); who.x = from + (x - from) * u; who.y = s.calm ? 0 : Math.abs(Math.sin(t / 70)) * 3; who.rot = Math.sin(t / 70) * 0.06; if (Math.random() < 0.12) s.burst(who.x, 1, { n: 2, colors: ['#e9d8bd'], size: 1.6, up: 8, out: 8, life: 380 }); return u >= 1; }); who.y = 0; who.rot = 0; }
}
export default EatAct;
