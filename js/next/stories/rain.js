// rain.js - "Rain at Ba's". A cross little cloud sits over somebody. She draws a line and it
// is an umbrella: the rain lands on it, runs down it, and pours off whichever end is lower.
// A dip fills up and tips. Then the boat is on dry grass with somebody hopeful in it, and
// the only way to float it is to bring the water there: a line that goes downhill.
import { clamp, ease, lerp, far, pop, INKS, Patience, TAU } from './stage.js';
import { roof, step, shelter, meets } from './water.js';
import { umbrellaRain } from '../../audio/umbrella.js';

const F = 'next/stories/', P = 'people/';
export const FILES = { rain: F + 'rain', 'rain-tall': F + 'rain-tall', yard: 'next/fire/yard', 'yard-tall': 'next/fire/yard-tall', cloud: F + 'cloud', boat: F + 'paper-boat', tub: 'next/fire/tub-empty', splash: 'riverlight/splash', hand: 'ui/hand', girl: F + 'rayna-rain', daddy: P + 'daddy/looking', 'daddy-wet': 'next/fire/daddy-wet',
  'ba-wet': F + 'ba-wet', ba: P + 'ba/clapping', 'ba-play': P + 'ba/garba', 'dada-wet': F + 'dada-wet', dada: P + 'dada/laughing', 'dada-play': P + 'dada/slippers', 'bear-wet': F + 'bear-wet', bear: 'riverlight/bear-sit', 'bear-play': 'riverlight/bear-laugh', 'cat-wet': F + 'cat-wet', cat: 'riverlight/cat-sit', 'cat-play': 'riverlight/cat-laugh' };
const SIZE = { ba: .40, dada: .42, bear: .25, cat: .23 }, HALF = { ba: .075, dada: .08, bear: .095, cat: .085 };
/** Who is out in it. Somebody else each time, and the boat waits on the other side. */
export const castFor = visits => [{ one: 'ba', two: ['dada', 'bear'], sail: 'cat' }, { one: 'bear', two: ['ba', 'cat'], sail: 'bear' }, { one: 'dada', two: ['cat', 'ba'], sail: 'cat' }][visits % 3];

export default class Rain {
  constructor({ now = null, visits = 0, done = () => {}, changed = () => {}, tools = () => {} } = {}) {
    Object.assign(this, { visits, done, changed, tools }); this.files = FILES; this.cast = castFor(visits); this.flipped = visits % 2 === 1;
    this.act = clamp(now?.act || 0, 0, 2); this.kept = (now?.marks || []).map(m => ({ c: m.c, p: m.p.map(([x, y]) => [x / 1000, y / 1000]) })); this.roofs = []; this.drops = []; this.bits = []; this.fill = 0; this.sun = 0; this.phase = 'rain'; this.falling = []; if (this.act === 2) this.tubAt = -9999; this.patience = new Patience(5200, 9000); this.fresh = !now;
  }
  layout(s) {
    const old = this.s && { w: this.w, h: this.h }; this.s = s; this.w = s.w; this.h = s.h; this.ground = s.h * (s.tall ? .83 : .86); const map = p => old ? [p[0] / old.w * s.w, p[1] / old.h * s.h] : p;
    if (old) for (const r of this.roofs) Object.assign(r, roof(r.p.map(map), r.c)); else this.roofs = this.kept.map(m => roof(m.p.map(([x, y]) => [x * s.w, y * s.h]), m.c));
    this.drops = []; this.places(); this.cloudX ??= this.cloudHome().x;
  }
  side(x) { return this.flipped ? this.w - x : x; }
  places() {
    const { cast, w } = this, tall = this.s.tall, was = this.folk || [];
    const add = (who, x) => { const o = was.find(q => q.who === who) || { who, dry: false, since: 0, soaked: 0 }; o.x = this.side(x * w); o.h = SIZE[who] * (tall ? 1.05 : 1); o.half = HALF[who]; o.head = this.ground - o.h * (o.who === 'bear' || o.who === 'cat' ? .98 : .97); return o; };
    this.folk = [add(cast.one, tall ? .5 : .42)]; if (this.act > 0) this.folk.push(add(cast.two[0], tall ? .20 : .20), add(cast.two[1], tall ? .82 : .66));
    this.tub = { x: this.side(w * (tall ? .74 : .82)), y: this.ground + (tall ? .16 : .085), w: tall ? .36 : .34 };
  }
  /** Where the cloud sits, and how much of the sky it has. */
  cloudHome() { const { w } = this, tall = this.s.tall; if (this.act === 0) return { x: this.folk[0].x, half: .20 }; if (this.act === 1) return { x: w * .5, half: w * (tall ? .44 : .36) }; return { x: this.side(w * (tall ? .27 : .26)), half: .17 }; }
  get cloudY() { return this.s.tall ? .34 : .17; }
  paintBack(b, s) { b.cover(s.tall ? 'rain-tall' : 'rain', s.W, s.H, .6); }
  start() { this.rain = umbrellaRain(); const s = this.s; s.play('drip'); if (this.fresh) s.cue(700, () => { s.play('shop_hmm'); this.folk[0].jump = s.clock; }); this.tools(); }
  stop() { this.rain?.stop(); this.rain = null; }

  // ------------------------------------------------------------------- her hand
  begin(p, hand) { hand.inking = this.phase === 'rain'; if (hand.inking) this.s.play('ink_touch'); return hand.inking; }
  extend() {}
  lift(_p, hand) { if (!hand.inking || this.phase !== 'rain') return; const r = roof(hand.points, INKS[this.roofs.length % INKS.length]); r.at = this.s.clock; this.roofs.push(r); if (this.roofs.length > 14) this.roofs.shift(); this.s.play('ink_step'); this.changed(); this.tools(); }
  undo() { if (this.phase !== 'rain' || !this.roofs.length) return false; const r = this.roofs.pop(); this.falling.push({ r, at: this.s.clock }); for (const d of this.drops) if (d.on === r) { d.on = null; d.v = .2; } this.s.play('ink_undo'); this.changed(); return true; }
  canUndo() { return this.phase === 'rain' && !!this.roofs.length; }
  /** Who is standing out in it. For the slide they have all gone to watch, and rain falls straight past. */
  get out() { return this.act < 2 ? this.folk : []; }
  tap(p) { const s = this.s, o = this.out.find(f => Math.abs(f.x - p[0]) < .12 && p[1] > f.head - .05); if (far(p, [this.cloudX, this.cloudY]) < .2) { this.cross = s.clock; s.play('squeak'); this.burst = s.clock; return; } if (o) { o.jump = s.clock; s.play(o.who === 'cat' ? 'meow' : 'giggle'); return; } this.splash(p[0], p[1], .06); s.play('drip'); }
  splash(x, y, w = .05) { this.bits.push({ x, y, w, at: this.s.clock }); if (this.bits.length > 40) this.bits.shift(); }

  // ------------------------------------------------------------------- the rain
  rainOn(dt) {
    const s = this.s, home = this.cloudHome(); this.spill = (this.spill || 0) + dt * (this.act === 1 ? .13 : .075) * (this.burst && s.clock - this.burst < 700 ? 3 : 1) * (this.calmed ? 0 : 1);
    while (this.spill >= 1 && this.drops.length < 260) { this.spill--; this.drops.push({ x: this.cloudX + (Math.random() * 2 - 1) * home.half * .92, y: this.cloudY + .04, v: .55 + Math.random() * .3, vx: 0 }); } this.spill = Math.min(this.spill, 1);
    for (const d of this.drops) {
      const what = step(d, this.roofs, dt); if (d.gone && what !== 'tip') continue;
      if (what === 'tip') { this.tip(d); continue; } if (d.on) continue;
      const t = this.tub; if (this.act === 2 && this.tubAt && Math.abs(d.x - t.x) < t.w * .40 && d.y > t.y - t.w * .34) { d.gone = true; this.fill = Math.min(1, this.fill + .0042); if (Math.random() < .25) this.splash(d.x, t.y - t.w * .34, .05); if (!this.heard || s.clock - this.heard > 260) { this.heard = s.clock; s.play('drip'); } continue; }
      const o = this.out.find(f => Math.abs(d.x - f.x) < f.half && d.y > f.head && d.y < f.head + .12); if (o) { d.gone = true; o.hits = (o.hits || 0) + 1; o.hitAt = s.clock; if (Math.random() < .5) this.splash(d.x, f_head(o), .045); continue; }
      if (d.y > this.ground + .04 + ((d.x * 97) % 1) * .06) { d.gone = true; if (Math.random() < .6) this.splash(d.x, d.y, .04); }
    }
    this.drops = this.drops.filter(d => !d.gone);
  }
  /** The dip tips: everything it was holding, all at once, on whoever is under it. */
  tip(d) {
    const s = this.s; this.dump = { x: d.x, y: d.y, at: s.clock }; s.play('pour'); const under = meets(this.roofs.filter(r => r !== d.on), d.x, d.y + .02, 9), o = !under && this.out.find(f => Math.abs(d.x - f.x) < f.half + .05);
    s.cue(300, () => { s.play('splash'); if (this.act === 2 && Math.abs(d.x - this.tub.x) < this.tub.w * .45) this.fill = Math.min(1, this.fill + .2); if (o) { o.hits = (o.hits || 0) + 12; o.hitAt = s.clock; o.jump = s.clock; o.dry = false; s.play('giggle'); } this.splash(d.x, o ? o.head : this.ground, .3); });
  }
  look() {
    const s = this.s; let all = true;
    for (const f of this.folk) { const covered = shelter(this.roofs, f.x, f.half, f.head), quiet = s.clock - (f.hitAt ?? -9999); f.covered = covered; const dry = covered > .8 && quiet > 900; if (dry && !f.dry) { f.dry = true; f.jump = s.clock; if (this.act < 2) { s.play(f.who === 'cat' ? 'purr' : 'giggle'); } } else if (!dry && f.dry && quiet < 200) f.dry = false; all &&= f.dry; }
    const count = this.folk.filter(f => f.dry).length;
    if (count !== this.under || this.total !== this.folk.length) {
      this.under = count; this.total = this.folk.length;
      this.rain?.shelter(count / this.total);
    }
    return all;
  }

  // -------------------------------------------------------------- what comes next
  next() {
    const s = this.s; this.phase = 'between'; this.tools(); this.cross = s.clock; s.play('ink_done');
    if (this.act === 0) { s.cue(1300, () => { s.play('shop_hmm'); this.act = 1; this.places(); this.moveCloud(); for (const f of this.folk.slice(1)) { f.enter = s.clock; } s.play('patter'); }); s.cue(2400, () => { this.phase = 'rain'; this.changed(); this.tools(); }); }
    else { s.cue(1300, () => { this.act = 2; this.leaving = s.clock; this.moveCloud(); s.play('whoosh'); }); s.cue(2300, () => { this.falling.push(...this.roofs.map(r => ({ r, at: s.clock, keep: true }))); this.gifts = this.roofs.map(r => ({ c: r.c, p: r.p })); this.roofs = []; this.drops = []; this.fill = 0; this.tubAt = s.clock; s.play('shop_thunk'); s.play(this.cast.sail === 'cat' ? 'meow' : 'giggle'); this.phase = 'rain'; this.changed(); this.tools(); }); }
  }
  moveCloud() { this.cloudFrom = this.cloudX; this.cloudAt = this.s.clock; }
  float() {
    this.stop();
    const s = this.s; this.phase = 'float'; this.tools(); this.floatAt = s.clock; s.play('ink_done'); s.cue(900, () => { this.calmed = true; this.sunAt = s.clock; }); s.cue(1500, () => s.play('twinkle')); s.cue(2600, () => { this.sailAt = s.clock; s.play('splash'); });
    s.cue(3300, () => { this.playAt = s.clock; s.play('giggle'); }); for (let i = 0; i < 5; i++) s.cue(3600 + i * 420, () => { s.play('splash'); for (const f of this.folk) if (Math.random() < .6) this.splash(f.x, this.ground + .03, .16); });
    s.cue(6000, () => { this.guest = s.clock; s.play('step'); }); s.cue(7400, () => { this.lastCloud = s.clock; s.play('squeak'); }); s.cue(8300, () => { this.guestWet = s.clock; s.play('pour'); }); s.cue(9000, () => s.play('giggle'));
    s.cue(10200, () => { this.phase = 'end'; this.done({ who: this.cast.one, marks: this.picture() }); });
  }
  picture() { const all = [...(this.gifts || []), ...this.roofs]; return all.map(r => ({ c: r.c, p: r.p.map(([x, y]) => [Math.round(x / this.w * 1000), Math.round(y / this.h * 1000)]) })); }
  state() { return this.phase === 'end' || this.phase === 'float' ? null : { act: this.act, marks: this.roofs.map(r => ({ c: r.c, p: r.p.map(([x, y]) => [Math.round(x / this.w * 1000), Math.round(y / this.h * 1000)]) })) }; }

  update(dt) {
    const s = this.s, home = this.cloudHome(); if (this.cloudAt !== undefined) this.cloudX = lerp(this.cloudFrom, home.x, ease((s.clock - this.cloudAt) / 900)); else this.cloudX = home.x;
    if (['rain', 'between', 'float'].includes(this.phase)) this.rainOn(Math.min(dt, 34)); this.bits = this.bits.filter(q => s.clock - q.at < 340); this.falling = this.falling.filter(q => s.clock - q.at < 900);
    if (this.phase === 'rain') {
      if (this.act < 2) { const good = this.look() && !s.hand && !s.cues.length; this.good = good ? (this.good || 0) + dt : 0; if (this.good > 900) { this.good = 0; this.next(); } }
      else if (this.fill >= 1) this.float();
      if (this.patience.tick(dt, this.act + ':' + this.roofs.length + ':' + Math.floor(this.fill * 4), !!s.hand)) this.help();
    }
  }
  help() {
    const s = this.s; if (this.act < 2) { const f = this.folk.find(q => !q.dry) || this.folk[0], y = f.head - .10; f.jump = s.clock; if (this.patience.shown > 1 || !this.roofs.length) s.point({ road: [[f.x - f.half - .07, y + .03], [f.x, y - .03], [f.x + f.half + .07, y + .03]] }); return; }
    const t = this.tub, dir = Math.sign(t.x - this.cloudX); this.sailJump = s.clock; if (this.patience.shown > 1 || !this.roofs.length) s.point({ road: [[this.cloudX - dir * .16, this.cloudY + .16], [(this.cloudX + t.x) / 2, (this.cloudY + this.ground) / 2 - .03], [t.x - dir * .03, t.y - t.w * .5]] });
  }

  // -------------------------------------------------------------------- painting
  /** Every line she drew today goes up into the sky, wobble and all, and there is her rainbow. */
  rainbow(b, t) {
    const all = [...(this.gifts || []).map(g => ({ ...g, high: true })), ...this.roofs].slice(-8), tall = this.s.tall, cx = this.w / 2, cy = this.h * (tall ? .31 : .40), R = tall ? .40 : .37;
    all.forEach((r, i) => {
      const k = ease((t - this.sunAt - 250 - i * 130) / 1300), n = r.p.length - 1, a = r.p[0], z = r.p[n], turn = z[0] < a[0], len = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1, nx = -(z[1] - a[1]) / len, ny = (z[0] - a[0]) / len, rad = R - i * .033;
      const pts = r.p.map((p, j) => { const s = turn ? 1 - j / n : j / n, off = clamp((p[0] - a[0]) * nx + (p[1] - a[1]) * ny, -.06, .06) * .3, q = [cx - Math.cos(Math.PI * s) * (rad - off), cy - Math.sin(Math.PI * s) * (rad - off)], from = r.high ? [p[0], p[1] - 1] : p; return [lerp(from[0], q[0], k), lerp(from[1], q[1], k)]; });
      b.ink(pts, r.c, .028, { edge: k < .5, alpha: r.high ? k : 1 });
    });
  }
  umbrella(b, r, f, t) {
    const { ctx } = b, S = this.s.S, i = r.p.reduce((k, p, j) => Math.abs(p[0] - f.x) < Math.abs(r.p[k][0] - f.x) ? j : k, 0), [x, y] = r.p[i], hy = f.head + f.h * (f.h > .3 ? .52 : .42), k = r.at === undefined ? 1 : ease((t - r.at - 150) / 380); if (hy - y < .04) return;
    ctx.save(); ctx.lineCap = 'round'; for (const [c, w] of [['#4b2c25', .017], ['#c98a4f', .009]]) { ctx.strokeStyle = c; ctx.lineWidth = w * S; ctx.beginPath(); ctx.moveTo(x * S, y * S); const e = lerp(y, hy, k); ctx.lineTo((f.x + f.half * .85) * S, e * S); if (k >= 1) ctx.quadraticCurveTo((f.x + f.half * .85) * S, (e + .035) * S, (f.x + f.half * .85 - .024) * S, (e + .026) * S); ctx.stroke(); }
    // Striped cloth hangs from her line where it covers them.
    const near = r.p.filter(p => Math.abs(p[0] - x) < .24); if (near.length > 6 && k > 0) { const n = Math.max(3, Math.round((Math.max(...near.map(p => p[0])) - Math.min(...near.map(p => p[0]))) / .06)), at = q => near[Math.round(q * (near.length - 1))]; for (let j = 0; j < n; j++) { const a = at(j / n), c = at((j + 1) / n), m = at((j + .5) / n); ctx.beginPath(); ctx.moveTo(a[0] * S, a[1] * S); ctx.lineTo(m[0] * S, m[1] * S); ctx.lineTo(c[0] * S, c[1] * S); ctx.quadraticCurveTo(m[0] * S, (Math.max(a[1], c[1]) + .085 * k) * S, a[0] * S, a[1] * S); ctx.fillStyle = j % 2 ? '#fff6df' : r.c; ctx.fill(); ctx.lineWidth = S * .003; ctx.strokeStyle = '#4b2c25'; ctx.stroke(); } }
    ctx.restore();
  }
  person(b, f, t) {
    const s = this.s, j = f.jump ? clamp((t - f.jump) / 420) : 1, playing = this.playAt && this.phase !== 'rain', wet = !f.dry && !this.sunAt && this.act < 2, off = this.act === 2 && !this.playAt ? ease((t - (this.leaving ?? -9999)) / 700) : 0, enter = f.enter ? ease((t - f.enter) / 800) : 1, dir = f.x < this.w / 2 ? -1 : 1;
    let x = f.x + dir * (1 - enter) * .8, y = this.ground - (j < 1 ? .05 * Math.sin(Math.PI * j) : 0); if (this.act === 2 && !this.playAt) { x += dir * off * (this.tubSide(f) ? 1.6 : .9) * (Math.abs(f.x - this.w / 2) < .2 ? 1.6 : 1); if (off >= 1) return; }
    if (playing) { x = this.w * [.42, .2, .62][this.folk.indexOf(f)] ; if (this.flipped) x = this.w - x; y -= Math.abs(Math.sin(t / 210 + f.half * 40)) * .07; const k = ease((t - this.playAt) / 500); y += (1 - k) * .0; }
    const key = playing ? f.who + '-play' : wet ? f.who + '-wet' : f.who, shiver = wet && !s.calm ? Math.sin(t / 34) * .003 : 0; b.put(key, x + shiver, y, { h: f.h * (key.endsWith('-wet') && f.h < .3 ? 1 : 1), shade: .34, sy: 1 + (s.calm ? 0 : Math.sin(t / 420 + x * 9) * .008) });
  }
  tubSide(f) { return Math.sign(f.x - this.w / 2) === Math.sign(this.tub.x - this.w / 2); }
  paint(b, t) {
    const s = this.s, { ctx } = b, S = s.S, tall = s.tall;
    if (this.sunAt) { const k = ease((t - this.sunAt) / 1400); ctx.save(); ctx.globalAlpha = k; b.cover(tall ? 'yard-tall' : 'yard', s.W, s.H, .6); ctx.restore(); this.rainbow(b, t); }
    // The boat, waiting for water.
    if (this.act === 2 && this.tubAt) this.boat(b, t);
    for (const f of this.folk) this.person(b, f, t);
    b.put('girl', this.side(this.w * (tall ? .10 : .07)), this.ground + (tall ? .15 : .06) - (this.playAt && !s.calm ? Math.abs(Math.sin(t / 190)) * .07 : 0), { h: tall ? .30 : .27, flip: this.flipped, shade: .32, alpha: this.act === 2 ? 1 : 0 });
    // Her lines: umbrellas over somebody, slides over nobody.
    if (this.act < 2) for (const f of this.folk) { const over = this.roofs.filter(r => shelter([r], f.x, f.half, f.head) > .3); if (over.length) this.umbrella(b, over[0], f, t); }
    if (!this.sunAt) for (const r of this.roofs) { b.ink(r.p, r.c, .02); this.pooled(b, r); }
    for (const q of this.falling) { const k = (t - q.at) / 900; b.ink(q.r.p, q.r.c, .02, { map: p => [p[0] + (q.keep ? 0 : Math.sin(k * 8) * .02), p[1] + (q.keep ? -.9 : .9) * k * k], alpha: 1 - k }); }
    const hand = s.hand; if (hand?.inking && hand.moved > .012) b.ink(hand.points, INKS[this.roofs.length % INKS.length], .02);
    // Drops: long while they fall, round while they run.
    ctx.save(); ctx.lineCap = 'round'; for (const wide of [.0115, .0068]) { ctx.strokeStyle = wide > .009 ? 'rgba(62,110,170,.55)' : 'rgba(196,232,255,.98)'; ctx.lineWidth = wide * S; ctx.beginPath(); for (const d of this.drops) { const x = d.x * S, y = d.y * S; ctx.moveTo(x, y - (d.on ? .013 : 0) * S); ctx.lineTo(x + .01, y - (d.on ? .0135 : .026 * Math.min(1, d.v)) * S); } ctx.stroke(); } ctx.restore();
    if (this.dump && t - this.dump.at < 420) { const k = (t - this.dump.at) / 420; b.put('splash', this.dump.x, lerp(this.dump.y, this.ground - .2, k * k) + .06, { w: .16, angle: Math.PI, v: .5, alpha: 1 - k * .3 }); }
    for (const q of this.bits) { const k = (t - q.at) / 340; b.put('splash', q.x, q.y + .006, { w: q.w * (.5 + k * .7), alpha: 1 - k, v: .8 }); }
    this.cloud(b, t); if (this.guest) this.last(b, t);
  }
  pooled(b, r) { const { ctx } = b, S = this.s.S; for (const [i, n] of r.pools) { if (!n) continue; const [x, y] = r.p[i], k = n / 16; ctx.save(); ctx.fillStyle = 'rgba(120,196,240,.85)'; ctx.beginPath(); ctx.ellipse(x * S, (y - .012 - .02 * k) * S, (.02 + .06 * k) * S, (.008 + .024 * k) * S, 0, 0, TAU); ctx.fill(); ctx.restore(); } }
  cloud(b, t) {
    const s = this.s, x = this.cloudX, y = this.cloudY, half = this.cloudHome().half, cross = this.cross ? clamp((t - this.cross) / 700) : 1, k = this.sunAt ? 1 - ease((t - this.sunAt) / 900) : 1, sway = s.calm ? 0 : Math.sin(t / 900) * .01; if (k <= 0) return; const w = lerp(this.cloudW ?? half * 2.5, half * 2.5, .1); this.cloudW = w;
    b.put('cloud', x + sway + (cross < 1 && !s.calm ? Math.sin(t / 28) * .008 * (1 - cross) : 0), y + .05, { w: w * (.6 + .4 * k), alpha: k, h: 0, sy: Math.min(1, .62 / w) }); this.face(b, x + sway, y - .005, .06 * k, t, false);
  }
  /** It is only cross. */
  face(b, x, y, r, t, happy) { const { ctx } = b, S = this.s.S; ctx.save(); ctx.translate(x * S, y * S); ctx.strokeStyle = ctx.fillStyle = '#4a3a63'; ctx.lineWidth = r * .14 * S; ctx.lineCap = 'round'; const wink = (t % 3400) < 130 ? .15 : 1; for (const q of [-1, 1]) { ctx.beginPath(); ctx.ellipse(q * r * .75 * S, 0, r * .15 * S, r * .22 * wink * S, 0, 0, TAU); ctx.fill(); if (!happy) { ctx.beginPath(); ctx.moveTo(q * r * 1.1 * S, -r * .62 * S); ctx.lineTo(q * r * .5 * S, -r * .36 * S); ctx.stroke(); } } ctx.beginPath(); if (happy) ctx.arc(0, r * .25 * S, r * .36 * S, .15 * Math.PI, .85 * Math.PI); else ctx.arc(0, r * .85 * S, r * .3 * S, 1.18 * Math.PI, 1.82 * Math.PI); ctx.stroke(); ctx.restore(); }
  boat(b, t) {
    const s = this.s, q = this.tub, k = pop((t - this.tubAt) / 420), { ctx } = b, S = s.S, h = q.w * .8, sail = this.sailAt ? (t - this.sailAt) / 3000 : 0, wave = s.calm ? 0 : Math.sin(t / 330) * .008 * this.fill, jump = this.sailJump ? clamp((t - this.sailJump) / 480) : 1, dir = this.flipped ? 1 : -1;
    b.put('tub', q.x, q.y + (1 - k) * -.4, { w: q.w, shade: .5 });
    const level = q.y - q.w * lerp(.30, .46, this.fill); if (this.fill > .02) { ctx.save(); ctx.fillStyle = 'rgba(96,180,232,.92)'; ctx.beginPath(); ctx.ellipse(q.x * S, (q.y - q.w * .52) * S, q.w * (.2 + .22 * Math.sqrt(this.fill)) * S, q.w * (.05 + .10 * Math.sqrt(this.fill)) * S, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = S * .004; ctx.stroke(); ctx.restore(); }
    const x = q.x + dir * sail * this.w * 1.1, y = (sail ? Math.min(this.ground + .06, level + .02 + sail * 2) - Math.abs(Math.sin(sail * 9)) * .05 : level) + wave - (1 - k) * .4 - (jump < 1 ? .03 * Math.sin(Math.PI * jump) : 0), key = this.cast.sail; if (sail > 1.4) return;
    b.put(this.fill > .5 ? key + '-play' : key, x, y - .055, { h: .15, flip: dir > 0, angle: wave * 3 }); b.put('boat', x, y + .02, { w: .21, flip: dir > 0, angle: wave * 3 }); void h;
  }
  /** One small wet cloud was left over, and here comes Daddy. */
  last(b, t) {
    const k = clamp((t - this.guest) / 1300), dir = this.flipped ? -1 : 1, x = lerp(dir > 0 ? this.w + .2 : -.2, this.w * (dir > 0 ? .80 : .20), k), y = this.ground + (this.s.tall ? .12 : .05), h = .44, wet = !!this.guestWet;
    b.put(wet ? 'daddy-wet' : 'daddy', x, y - (k < 1 ? Math.abs(Math.sin(k * 15)) * .014 : 0), { h, flip: dir > 0 && !wet, shade: .3 });
    if (this.lastCloud) { const c = pop((t - this.lastCloud) / 500), cy = y - h - .12; if (wet) { const { ctx } = b, S = this.s.S; ctx.save(); ctx.strokeStyle = 'rgba(120,190,236,.95)'; ctx.lineWidth = S * .007; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 14; i++) { const q = ((t / 420 + i * .37) % 1), dx = ((i * 53) % 100 / 100 - .5) * .15; ctx.moveTo((x + dx) * S, (cy + q * .16) * S); ctx.lineTo((x + dx) * S, (cy + q * .16 + .02) * S); } ctx.stroke(); ctx.restore(); } b.put('cloud', x, cy + .03, { w: .26 * c }); this.face(b, x, cy - .008, .032 * c, t, true); }
  }
}
const f_head = f => f.head + .01;
