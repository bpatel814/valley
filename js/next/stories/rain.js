import { laughFor } from '../../audio/room-sounds.js';
// rain.js - "Rain at Ba's". A cross little cloud sits over somebody. She draws a line and it
// is an umbrella: the rain lands on it, runs down it, and pours off whichever end is lower.
// A dip fills up and tips. Then the boat is on dry grass with somebody hopeful in it, and
// the only way to float it is to bring the water there: a line that goes downhill.
// From the third telling, every other time, the cloud is empty and has no idea what to rain.
// She draws it one, and that is what comes down: bouncing off umbrellas, down the slide, on Daddy.
import { clamp, ease, lerp, far, pop, tell, INKS, Patience, TAU } from './stage.js';
import { roof, step, shelter, meets } from './water.js';
import { umbrellaRain } from '../../audio/umbrella.js';

const F = 'next/stories/', P = 'people/';
export const FILES = { rain: F + 'rain', 'rain-tall': F + 'rain-tall', yard: 'next/fire/yard', 'yard-tall': 'next/fire/yard-tall', cloud: F + 'cloud', boat: F + 'paper-boat', tub: 'next/fire/tub-empty', splash: 'riverlight/splash', hand: 'ui/hand', girl: F + 'rayna-rain', daddy: P + 'daddy/looking', 'daddy-wet': 'next/fire/daddy-wet',
  'ba-wet': F + 'ba-wet', ba: P + 'ba/clapping', 'ba-play': P + 'ba/garba', 'dada-wet': F + 'dada-wet', dada: P + 'dada/laughing', 'dada-play': P + 'dada/slippers', 'bear-wet': F + 'bear-wet', bear: 'riverlight/bear-sit', 'bear-play': 'riverlight/bear-laugh', 'cat-wet': F + 'cat-wet', cat: 'riverlight/cat-sit', 'cat-play': 'riverlight/cat-laugh', 'bear-nap': 'riverlight/bear-sleep4', 'cat-nap': 'riverlight/cat-sleep4', duck: 'next/fire/duck', 'duck-play': 'next/fire/duck' };
const SIZE = { ba: .40, dada: .42, bear: .25, cat: .23 }, HALF = { ba: .075, dada: .08, bear: .095, cat: .085 };
/** Who is out in it. Somebody else each time, and the boat waits on the other side. Whoever
 *  sails is never one of those on the grass: there is only one of everybody. */
export const castFor = visits => [{ one: 'ba', two: ['dada', 'bear'], sail: 'cat' }, { one: 'bear', two: ['ba', 'cat'], sail: 'duck' }, { one: 'dada', two: ['cat', 'ba'], sail: 'bear' }][visits % 3];

/** What she can get better at: a line that takes water where she wants it. One tub; a small one, further off; two at once;
 *  one with somebody asleep under the way; then both, over his head. The fewer goes it took, the sooner it asks more. */
export const JOBS = Object.freeze([{}, { small: true }, { both: true }, { nap: true }, { both: true, nap: true }]);
export const levelAfter = (last, visits) => !visits ? 0 : !Number.isFinite(last?.level) ? 1 : clamp(last.level + ((last.slips || 0) <= 2 ? 1 : last.slips > 6 ? -1 : 0), 0, JOBS.length - 1);
/** Does the cloud ask her what to rain today? */
export const asksOn = visits => visits >= 2 && visits % 2 === 0;
/** Her drawing as one small thing: centred, its longer side 1. Null if there is nothing there. */
export function oneDrop(marks) {
  const all = marks.flatMap(m => m.p); if (!all.length) return null; const xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = 1 / Math.max(x1 - x0, y1 - y0, .05);
  return marks.map(m => ({ c: m.c, p: m.p.map(([x, y]) => [(x - (x0 + x1) / 2) * k, (y - (y0 + y1) / 2) * k]) }));
}

/** That one thing, painted small, ready to fall by the dozen. */
export function dropOf(marks) {
  const one = oneDrop(marks); if (!one) return null; const n = 192, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round';
  for (const [edge, extra] of [[true, 11], [false, 0]]) for (const m of one) { g.beginPath(); m.p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](n / 2 + x * n * .8, n / 2 + y * n * .8)); if (m.p.length === 1) g.lineTo(n / 2 + m.p[0][0] * n * .8 + .1, n / 2 + m.p[0][1] * n * .8); g.strokeStyle = edge ? '#4b2c25' : m.c; g.lineWidth = 17 + extra; g.stroke(); }
  return c;
}

export default class Rain {
  constructor({ now = null, visits = 0, last = null, done = () => {}, earned = () => {}, changed = () => {}, tools = () => {} } = {}) {
    Object.assign(this, { visits, done, earned, changed, tools }); this.files = FILES; this.cast = castFor(visits); this.level = levelAfter(last, visits); this.job = JOBS[this.level]; this.newJob = !!last && last.level !== this.level; this.goes = clamp(now?.goes || 0, 0, 99); this.flipped = visits % 2 === 1;
    this.act = clamp(now?.act || 0, 0, 2); this.kept = (now?.marks || []).map(m => ({ c: m.c, p: m.p.map(([x, y]) => [x / 1000, y / 1000]) })); this.roofs = []; this.drops = []; this.bits = []; this.tubs = []; this.sun = 0; this.phase = 'rain'; this.falling = []; if (this.act === 2) this.tubAt = -9999; this.patience = new Patience(5200, 9000); this.fresh = !now;
    // What it rains, when she says: kept round the cloud's middle, as the first `own` marks of the page.
    this.asks = asksOn(visits); const own = this.asks ? clamp(now?.own || 0, 0, this.kept.length) : 0; this.wish = this.kept.splice(0, own); if (this.asks && !now?.told) this.phase = 'ask'; else if (this.asks) this.swallow();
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
    const { job } = this, size = job.both ? (tall ? .28 : .30) : job.small ? (tall ? .25 : .23) : tall ? .36 : .34, y = this.ground + (tall ? .16 : .085), at = job.both ? (tall ? [.80, .20] : [.85, .15]) : [job.small ? (tall ? .84 : .88) : tall ? .74 : .82];
    this.tubs = at.map((x, i) => ({ x: this.side(w * x), y, w: size, fill: this.tubs[i]?.fill || 0, i })); this.tub = this.tubs[0];
    if (job.nap) { const who = [cast.one, ...cast.two].includes('bear') ? 'bear' : 'cat', was = this.nap || { who }, x = job.both ? w * .5 : this.side(w * (tall ? .27 : .26) + .11); this.nap = Object.assign(was, { x, y: this.ground + .03, half: .12, head: this.ground - (tall ? .16 : .15) }); }
  }
  /** As full as the emptier one. */
  get fill() { return Math.min(...this.tubs.map(q => q.fill)); }
  /** Asleep under the way, and dry. */
  get asleep() { return !this.nap || this.s.clock - (this.nap.hitAt ?? -9999) > 1500; }
  /** Where the cloud sits, and how much of the sky it has. */
  cloudHome() { const { w } = this, tall = this.s.tall; if (this.act === 0) return { x: this.folk[0].x, half: .20 }; if (this.act === 1) return { x: w * .5, half: w * (tall ? .44 : .36) }; if (this.job.both) return { x: w * .5, half: .19 }; return { x: this.side(w * (tall ? .27 : .26)), half: .17 }; }
  get cloudY() { return this.s.tall ? clamp(this.h * .24, .26, .34) : .17; }
  paintBack(b, s) { b.cover(s.tall ? 'rain-tall' : 'rain', s.W, s.H, s.tall && s.h < 1.3 ? .1 : .6); }   // Ba’s house stays clear of the way out
  start() {
    const s = this.s; if (this.phase === 'ask') { this.puff = s.clock; s.play('cloud_puff'); s.cue(700, () => { s.play('shop_hmm'); tell(s, 'story_rain_ask'); }); s.cue(2400, () => { if (this.phase === 'ask' && !this.wish.length && !s.hand) this.help(); }); this.tools(); return; } if (this.asks && this.sprite) { this.tools(); return; }
    this.rain = umbrellaRain(); s.play('drip'); if (this.fresh) s.cue(700, () => { s.play('shop_hmm'); this.folk[0].jump = s.clock; }); if (this.act === 2) { s.cue(900, () => this.bid()); this.first(1300); } if (this.act === 0) { s.cue(1100, () => tell(s, 'story_rain_' + this.cast.one)); this.first(1600); } this.tools(); }
  /** Soon, and without waiting for her to be stuck, the hand draws it once. */
  first(ms) { const s = this.s, act = this.act; if (this.visits < 3 || (act === 2 && this.newJob)) s.cue(ms, () => { if (this.phase === 'rain' && this.act === act && !this.roofs.length && !s.hand) this.help(true); }); }
  stop() { this.rain?.stop(); this.rain = null; }

  // ------------------------------------------------------------------- her hand
  /** Where the empty cloud waits for her drawing, and how much room there is in it. */
  get belly() { const tall = this.s.tall; return { x: this.w / 2, y: this.h * (tall ? .33 : .285), r: tall ? .30 : .235 }; }
  /** It has eaten her drawing. From now on that is the weather. */
  swallow() {
    this.sprite = dropOf(this.wish);
  }
  feed() {
    const s = this.s; if (this.phase !== 'ask' || !this.wish.length) return; this.phase = 'gulp'; this.tools(); this.gulpAt = s.clock; s.play('gulp'); s.cue(420, () => { this.swallow(); s.play('cookie_burp'); this.cross = s.clock; }); s.cue(900, () => s.play('giggle')); s.cue(1300, () => { this.phase = 'rain'; this.homeAt = s.clock; s.cue(2200, () => tell(s, 'story_rain_' + this.cast.one)); this.folk[0].jump = s.clock; s.play('pop'); this.changed(); this.tools(); });
  }
  begin(p, hand) { if (this.phase === 'ask') { hand.inking = this.wish.length < 12; if (hand.inking) this.s.play('ink_touch'); return true; } hand.inking = this.phase === 'rain'; if (hand.inking) this.s.play('ink_touch'); return hand.inking; }
  extend() {}
  lift(_p, hand) { if (this.phase === 'ask') { if (hand.inking) { this.wish.push({ c: INKS[this.wish.length % INKS.length], p: hand.points.map(([x, y]) => [x - this.belly.x, y - this.belly.y]) }); this.s.play('ink_step'); this.jiggle = this.s.clock; this.changed(); this.tools(); } return; } if (!hand.inking || this.phase !== 'rain') return; const r = roof(hand.points, INKS[this.roofs.length % INKS.length]); r.at = this.s.clock; if (this.act === 2) { this.goes++; this.helpAt = 0; } this.roofs.push(r); if (this.roofs.length > 14) this.roofs.shift(); this.s.play('ink_step'); this.changed(); this.tools(); }
  undo() { if (this.phase === 'ask' && this.wish.length) { this.wish.pop(); this.s.play('ink_undo'); this.changed(); return true; } if (this.phase !== 'rain' || !this.roofs.length) return false; const r = this.roofs.pop(); this.falling.push({ r, at: this.s.clock }); for (const d of this.drops) if (d.on === r) { d.on = null; d.v = .2; } this.s.play('ink_undo'); this.changed(); return true; }
  canUndo() { return this.phase === 'ask' ? !!this.wish.length : this.phase === 'rain' && !!this.roofs.length; }
  /** Who is standing out in it. For the slide they have all gone to watch, and rain falls straight past. */
  get out() { return this.act < 2 ? this.folk : []; }
  tap(p) { if (this.phase === 'ask') { const c = this.belly; if (Math.hypot((p[0] - c.x) / 1.5, p[1] - c.y) < c.r * 1.1) { this.jiggle = this.s.clock; if (this.wish.length) this.feed(); else { this.s.play('cloud_puff'); this.patience.fumble(); } } return; } this.patience.fumble(); const s = this.s, o = this.out.find(f => Math.abs(f.x - p[0]) < .12 && p[1] > f.head - .05); if (far(p, [this.cloudX, this.cloudY]) < .2) { this.cross = s.clock; s.play('squeak'); this.burst = s.clock; return; } if (o) { o.jump = s.clock; s.play(o.who === 'cat' ? 'meow' : laughFor(o.who)); if (!o.dry && this.phase === 'rain') this.help(true, o); return; } this.splash(p[0], p[1], .06); s.play('drip'); }
  splash(x, y, w = .05) { this.bits.push({ x, y, w, at: this.s.clock }); if (this.bits.length > 40) this.bits.shift(); }

  // ------------------------------------------------------------------- the rain
  rainOn(dt) {
    const s = this.s, home = this.cloudHome(); this.spill = (this.spill || 0) + dt * (this.act === 1 ? .13 : .075) * (this.sprite ? .22 : 1) * (this.burst && s.clock - this.burst < 700 ? 3 : 1) * (this.calmed ? 0 : 1);
    while (this.spill >= 1 && this.drops.length < 260) { this.spill--; this.drops.push({ x: this.cloudX + (Math.random() * 2 - 1) * home.half * .92, y: this.cloudY + .04, v: this.sprite ? .3 : .55 + Math.random() * .3, vx: 0, spin: Math.random() * TAU, big: !!this.sprite }); } this.spill = Math.min(this.spill, 1);
    for (const d of this.drops) {
      const what = step(d, this.roofs, dt); if (d.gone && what !== 'tip') continue;
      if (what === 'tip') { this.tip(d); continue; } if (d.on) continue;
      const n = this.act === 2 && this.tubAt && this.nap; if (n && Math.abs(d.x - n.x) < n.half && d.y > n.head) { d.gone = true; if (this.asleep) { s.play(n.who === 'cat' ? 'meow' : 'shop_hmm'); n.jump = s.clock; } n.hitAt = s.clock; if (Math.random() < .5) this.splash(d.x, n.head + .02, .045); continue; }
      const t = this.act === 2 && this.tubAt && this.tubs.find(q => Math.abs(d.x - q.x) < q.w * .40 && d.y > q.y - q.w * .34); if (t) { d.gone = true; t.fill = Math.min(1, t.fill + (this.sprite ? .019 : .0042)); if (Math.random() < .25) this.splash(d.x, t.y - t.w * .34, .05); if (!this.heard || s.clock - this.heard > 260) { this.heard = s.clock; s.play('drip'); } continue; }
      const o = this.out.find(f => Math.abs(d.x - f.x) < f.half && d.y > f.head && d.y < f.head + .12); if (o) { d.gone = true; o.hits = (o.hits || 0) + 1; o.hitAt = s.clock; if (this.sprite) { this.bounce(d.x, f_head(o)); if (!this.bonk || s.clock - this.bonk > 420) { this.bonk = s.clock; o.jump = s.clock; s.play(o.who === 'cat' ? 'cat_mew' : 'boing'); } } else if (Math.random() < .5) this.splash(d.x, f_head(o), .045); continue; }
      if (d.y > this.ground + .04 + ((d.x * 97) % 1) * .06 && !(this.act === 2 && this.tubAt && this.tubs.some(q => Math.abs(d.x - q.x) < q.w * .40))) { d.gone = true; if (this.sprite) this.heap(d); else if (Math.random() < .6) this.splash(d.x, d.y, .04); }
    }
    this.drops = this.drops.filter(d => !d.gone);
  }
  bounce(x, y) { this.flung = (this.flung || []).filter(q => this.s.clock - q.at < 700).slice(-24); this.flung.push({ x, y, dir: Math.random() < .5 ? -1 : 1, at: this.s.clock }); }
  /** They do not soak in. They lie about on the grass, forty at most. */
  heap(d) { (this.lying ||= []).push({ x: d.x, y: d.y, a: d.spin || 0 }); if (this.lying.length > 40) this.lying.shift(); }
  /** The dip tips: everything it was holding, all at once, on whoever is under it. */
  tip(d) {
    const s = this.s; this.dump = { x: d.x, y: d.y, at: s.clock }; s.play('pour'); const under = meets(this.roofs.filter(r => r !== d.on), d.x, d.y + .02, 9), o = !under && this.out.find(f => Math.abs(d.x - f.x) < f.half + .05);
    s.cue(300, () => { s.play('splash'); const q = this.act === 2 && this.tubs.find(k => Math.abs(d.x - k.x) < k.w * .45); if (q) q.fill = Math.min(1, q.fill + .2); if (this.act === 2 && this.nap && Math.abs(d.x - this.nap.x) < this.nap.half) { this.nap.hitAt = s.clock; this.nap.jump = s.clock; s.play('giggle'); } if (o) { o.hits = (o.hits || 0) + 12; o.hitAt = s.clock; o.jump = s.clock; o.dry = false; s.play(laughFor(o.who)); } if (this.sprite) for (let i = 0; i < 9; i++) this.bounce(d.x + (Math.random() - .5) * .12, (o ? o.head : this.ground) + Math.random() * .03); else this.splash(d.x, o ? o.head : this.ground, .3); });
  }
  look() {
    const s = this.s; let all = true; if (this.sprite && s.clock - (this.homeAt ?? -9999) < 2600) return false; // long enough to see what falls
   
    for (const f of this.folk) { const covered = shelter(this.roofs, f.x, f.half, f.head), quiet = s.clock - (f.hitAt ?? -9999); f.covered = covered; const dry = covered > .8 && quiet > 900; if (dry && !f.dry) { f.dry = true; f.jump = s.clock; if (this.act < 2) { s.play(f.who === 'cat' ? 'purr' : laughFor(f.who)); } } else if (!dry && f.dry && quiet < 200) f.dry = false; all &&= f.dry; }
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
    if (this.act === 0) { s.cue(1300, () => { s.play('shop_hmm'); this.act = 1; this.places(); this.moveCloud(); for (const f of this.folk.slice(1)) { f.enter = s.clock; } s.play('patter'); }); s.cue(2400, () => { this.phase = 'rain'; tell(s, 'story_rain_more'); this.changed(); this.tools(); }); }
    else { s.cue(1300, () => { this.act = 2; this.leaving = s.clock; this.moveCloud(); s.play('whoosh'); }); s.cue(2300, () => { this.falling.push(...this.roofs.map(r => ({ r, at: s.clock, keep: true }))); this.gifts = this.roofs.map(r => ({ c: r.c, p: r.p })); this.roofs = []; this.drops = []; for (const q of this.tubs) q.fill = 0; this.goes = 0; this.tubAt = s.clock; s.play('shop_thunk'); s.play({ cat: 'meow', duck: 'quack' }[this.cast.sail] || laughFor(this.cast.sail)); this.phase = 'rain'; s.cue(700, () => this.bid()); this.first(2200); this.changed(); this.tools(); }); }
  }
  /** What today's water is wanted for. */
  bid() { const s = this.s; tell(s, this.job.nap ? 'story_rain_nap_' + this.nap.who : this.job.both ? 'story_rain_both' : 'story_rain_tub'); if (this.nap) { this.nap.jump = s.clock; s.play('shh'); } }
  moveCloud() { this.cloudFrom = this.cloudX; this.cloudAt = this.s.clock; }
  float() {
    this.stop();
    const s = this.s; this.phase = 'float'; this.earned(this.told()); this.tools(); this.floatAt = s.clock; s.play('ink_done'); s.cue(900, () => { this.calmed = true; this.sunAt = s.clock; }); s.cue(1500, () => s.play('twinkle')); s.cue(2600, () => { this.sailAt = s.clock; s.play('splash'); });
    s.cue(3300, () => { this.playAt = s.clock; s.play('giggle'); }); for (let i = 0; i < 5; i++) s.cue(3600 + i * 420, () => { s.play('splash'); for (const f of this.folk) if (Math.random() < .6) this.splash(f.x, this.ground + .03, .16); });
    s.cue(6000, () => { this.guest = s.clock; s.play('step'); }); s.cue(7400, () => { this.lastCloud = s.clock; s.play('squeak'); }); s.cue(8300, () => { this.guestWet = s.clock; s.play('pour'); }); s.cue(9000, () => s.play('giggle'));
    s.cue(10200, () => { this.phase = 'end'; this.done(this.told()); });
  }
  told() { return { who: this.cast.one, level: this.level, slips: Math.max(0, this.goes - 1), ...(this.sprite ? { own: this.wish.length } : {}), marks: [...(this.sprite ? this.wish.map(m => ({ c: m.c, p: m.p.map(([x, y]) => [Math.round(x * 1000), Math.round(y * 1000)]) })) : []), ...this.picture()] }; }
  picture() { const all = [...(this.gifts || []), ...this.roofs]; return all.map(r => ({ c: r.c, p: r.p.map(([x, y]) => [Math.round(x / this.w * 1000), Math.round(y / this.h * 1000)]) })); }
  state() {
    if (this.phase === 'end' || this.phase === 'float') return null; const whole = list => list.map(r => ({ c: r.c, p: r.p.map(([x, y]) => [Math.round(x * 1000), Math.round(y * 1000)]) }));
    return { act: this.act, goes: this.goes, ...(this.asks ? { own: this.wish.length, told: this.phase !== 'ask' && this.phase !== 'gulp' } : {}), marks: [...whole(this.wish), ...this.roofs.map(r => ({ c: r.c, p: r.p.map(([x, y]) => [Math.round(x / this.w * 1000), Math.round(y / this.h * 1000)]) }))] };
  }

  update(dt) {
    const s = this.s, home = this.cloudHome(); if (this.cloudAt !== undefined) this.cloudX = lerp(this.cloudFrom, home.x, ease((s.clock - this.cloudAt) / 900)); else this.cloudX = home.x; if (this.gulpAt && !this.homeAt) this.cloudX = this.w / 2; else if (this.homeAt && s.clock - this.homeAt < 900 && this.act === 0) this.cloudX = lerp(this.w / 2, home.x, ease((s.clock - this.homeAt) / 900));
    if (['rain', 'between', 'float'].includes(this.phase)) this.rainOn(Math.min(dt, 34)); this.bits = this.bits.filter(q => s.clock - q.at < 340); this.falling = this.falling.filter(q => s.clock - q.at < 900);
    if (this.phase === 'ask') { if (this.patience.tick(dt, 'ask' + this.wish.length, !!s.hand)) this.help(); if (this.wish.length && this.patience.shown > 1 && this.patience.quiet > 5000 && !s.hand) this.feed(); }
    if (this.phase === 'rain') {
      if (this.act < 2) { const good = this.look() && !s.hand && !s.cues.length; this.good = good ? (this.good || 0) + dt : 0; if (this.good > 900) { this.good = 0; this.next(); } }
      else if (this.fill >= 1 && this.asleep) this.float();
      if (this.patience.tick(dt, this.act + ':' + this.roofs.length + ':' + Math.floor(this.fill * 4) + (this.asleep ? '' : 'wet'), !!s.hand)) this.help();
    }
  }
  help(now = false, who = null) {
    const s = this.s; if (this.phase === 'ask') { const c = this.belly, r = .10; this.jiggle = s.clock; if (this.wish.length) s.point({ tap: [c.x, c.y] }); else s.point({ road: Array.from({ length: 20 }, (_, i) => [c.x + Math.sin(i / 19 * TAU) * r, c.y + c.r * .34 - Math.cos(i / 19 * TAU) * r * .8]) }); return; } if (this.act < 2) { const f = who || this.folk.find(q => !q.dry) || this.folk[0], y = f.head - .10; f.jump = s.clock; if (now || this.patience.shown > 1 || !this.roofs.length) s.point({ road: [[f.x - f.half - .07, y + .03], [f.x, y - .03], [f.x + f.half + .07, y + .03]] }); return; }
    this.sailJump = this.helpAt = s.clock; if (now || this.patience.shown > 1 || !this.roofs.length) s.point({ road: this.good2() });
  }

  /** One line that does it: from the far side of the rain down to the tub, or a hill with a tub at each foot. */
  good2() {
    const top = this.cloudY + .17, foot = (q, dir) => [q.x - dir * .03, q.y - q.w * .55]; if (this.job.both) { const [a, b] = [...this.tubs].sort((p, q) => p.x - q.x); const l = a.x + .08, z = b.x - .08; return Array.from({ length: 17 }, (_, i) => { const u = i / 8 - 1, end = u < 0 ? l : z; return [lerp(this.cloudX, end, Math.abs(u)), lerp(top, a.y - a.w * .62, Math.abs(u) ** 1.5)]; }); }
    const t = this.tub, dir = Math.sign(t.x - this.cloudX), a = [this.cloudX - dir * .18, top - .01], z = foot(t, dir); return this.nap ? [a, [lerp(a[0], z[0], .55), lerp(a[1], z[1], .38)], z] : [a, [lerp(a[0], z[0], .5), lerp(a[1], z[1], .5)], z];
  }

  // -------------------------------------------------------------------- painting
  /** The arrow for another telling stands under the rainbow: Daddy in his tub is in the corner. */
  nextAt() { return [this.w / 2, this.h * (this.s.tall ? .31 : .40) - (this.s.tall ? .05 : .06), this.s.tall ? .16 : .13]; }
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
    if (this.nap?.who === f.who && this.act === 2 && !this.playAt) { this.sleeper(b, f, t); return; }
    const s = this.s, j = f.jump ? clamp((t - f.jump) / 420) : 1, playing = this.playAt && this.phase !== 'rain', wet = !f.dry && !this.sunAt && this.act < 2 && !['ask', 'gulp'].includes(this.phase) && !(this.sprite && !f.hits), off = this.act === 2 && !this.playAt ? ease((t - (this.leaving ?? -9999)) / 700) : 0, enter = f.enter ? ease((t - f.enter) / 800) : 1, dir = f.x < this.w / 2 ? -1 : 1;
    let x = f.x + dir * (1 - enter) * .8, y = this.ground - (j < 1 ? .05 * Math.sin(Math.PI * j) : 0); if (this.act === 2 && !this.playAt) { x += dir * off * (this.tubSide(f) ? 1.6 : .9) * (Math.abs(f.x - this.w / 2) < .2 ? 1.6 : 1); if (off >= 1) return; }
    if (playing) { x = this.w * [.42, .2, .62][this.folk.indexOf(f)] ; if (this.flipped) x = this.w - x; y -= Math.abs(Math.sin(t / 210 + f.half * 40)) * .07; const k = ease((t - this.playAt) / 500); y += (1 - k) * .0; }
    const key = playing ? f.who + '-play' : wet ? f.who + '-wet' : f.who, shiver = wet && !s.calm ? Math.sin(t / 34) * .003 : 0; b.put(key, x + shiver, y, { h: f.h * (key.endsWith('-wet') && f.h < .3 ? 1 : 1), shade: .34, sy: 1 + (s.calm ? 0 : Math.sin(t / 420 + x * 9) * .008) });
  }
  /** He lay down for a moment, just there. A drop wakes him; then he turns over and is off again. */
  sleeper(b, f, t) {
    const s = this.s, n = this.nap, k = ease((t - (this.leaving ?? -9999)) / 700), x = lerp(f.x, n.x, k), j = n.jump ? clamp((t - n.jump) / 420) : 1, wet = !this.asleep, y = n.y - (wet && j < 1 ? .05 * Math.sin(Math.PI * j) : 0), h = f.h * .8;
    b.put(k < 1 ? f.who : wet ? f.who + '-wet' : f.who + '-nap', x + (wet && !s.calm ? Math.sin(t / 34) * .003 : 0), y, k < 1 || wet ? { h: k < 1 ? f.h : h, shade: .34 } : { w: .25, shade: .4, sy: 1 + (s.calm ? 0 : Math.sin(t / 620) * .025) });
    if (k >= 1 && !wet) { const { ctx } = b, S = s.S; for (let i = 0; i < 2; i++) { const q = s.calm ? .4 + i * .3 : ((t / 2600 + i / 2) % 1), a = x + .08 + q * .07, c = y - .13 - q * .10, z = .010 + .012 * q; ctx.save(); ctx.globalAlpha = Math.min(1, q * 5, (1 - q) * 3); ctx.lineJoin = ctx.lineCap = 'round'; for (const [w, col] of [[.012, '#4b2c25'], [.006, '#fff6cf']]) { ctx.strokeStyle = col; ctx.lineWidth = w * S; ctx.beginPath(); ctx.moveTo((a - z) * S, (c - z) * S); ctx.lineTo((a + z) * S, (c - z) * S); ctx.lineTo((a - z) * S, (c + z) * S); ctx.lineTo((a + z) * S, (c + z) * S); ctx.stroke(); } ctx.restore(); } }
  }
  tubSide(f) { return Math.sign(f.x - this.w / 2) === Math.sign(this.tub.x - this.w / 2); }
  /** One of hers, wherever it is. */
  own(ctx, S, x, y, size, angle, alpha = 1) { ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x * S, y * S); ctx.rotate(angle); ctx.drawImage(this.sprite, -size / 2 * S, -size / 2 * S, size * S, size * S); ctx.restore(); }
  /** The empty cloud, big, with room for a drawing in the middle of it. */
  ask(b, t) {
    const s = this.s, { ctx } = b, S = s.S, c = this.belly, g = this.phase === 'gulp' ? clamp((t - this.gulpAt) / 420) : 0, j = this.jiggle ? clamp((t - this.jiggle) / 420) : 1, wob = j < 1 && !s.calm ? Math.sin(j * Math.PI * 3) * .03 * (1 - j) : 0, bob = s.calm ? 0 : Math.sin(t / 700) * .008, inn = pop((t - (this.puff ?? 0)) / 520);
    b.put('cloud', c.x, c.y + c.r * .86 + bob, { w: c.r * 3.5 * inn, sx: 1 + wob, sy: 1 - wob + (g ? Math.sin(g * Math.PI) * .10 : 0) }); if (inn > .1) this.face(b, c.x + .02 * inn, c.y + c.r * (.86 - 1.22 * inn) + bob, .062 * inn, t, !!this.wish.length);
    if (inn > .9 && !this.wish.length && !s.hand?.inking) { ctx.save(); ctx.setLineDash([S * .016, S * .018]); ctx.lineCap = 'round'; ctx.lineWidth = S * .006; ctx.strokeStyle = 'rgba(94,82,140,.6)'; ctx.beginPath(); ctx.ellipse(c.x * S, (c.y + c.r * .34 + bob) * S, .15 * S, .105 * S, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
    const k = 1 - ease(g); if (!this.sprite || g < 1) for (const m of this.wish) b.ink(m.p, m.c, .02 * Math.max(.4, k), { alpha: k > .05 ? 1 : 0, map: p => [c.x + p[0] * k, c.y + p[1] * k + bob] });
    const hand = s.hand; if (hand?.inking && hand.moved > .01) b.ink(hand.points, INKS[this.wish.length % INKS.length], .02);
  }
  paint(b, t) {
    const s = this.s, { ctx } = b, S = s.S, tall = s.tall;
    if (this.phase === 'ask' || this.phase === 'gulp') { for (const f of this.folk) this.person(b, f, t); this.ask(b, t); return; }
    if (this.lying && !this.sunAt) for (const q of this.lying) this.own(ctx, S, q.x, q.y, .055, q.a, .95);
    if (this.sunAt) { const k = ease((t - this.sunAt) / 1400); ctx.save(); ctx.globalAlpha = k; b.cover(tall ? 'yard-tall' : 'yard', s.W, s.H, .6); ctx.restore(); this.rainbow(b, t); }
    // The boat, waiting for water.
    if (this.act === 2 && this.tubAt) for (const q of this.tubs) this.boat(b, t, q);
    for (const f of this.folk) this.person(b, f, t);
    b.put('girl', this.job.both ? this.w * .5 : this.side(this.w * (tall ? .10 : .07)), this.ground + (tall ? .15 : .06) - (this.playAt && !s.calm ? Math.abs(Math.sin(t / 190)) * .07 : 0), { h: tall ? .30 : .27, flip: this.flipped, shade: .32, alpha: this.act === 2 && !(this.job.both && this.nap) ? 1 : 0 });
    // Her lines: umbrellas over somebody, slides over nobody.
    if (this.act < 2) for (const f of this.folk) { const over = this.roofs.filter(r => shelter([r], f.x, f.half, f.head) > .3); if (over.length) this.umbrella(b, over[0], f, t); }
    if (!this.sunAt) for (const r of this.roofs) { b.ink(r.p, r.c, .02); this.pooled(b, r); }
    for (const q of this.falling) { const k = (t - q.at) / 900; b.ink(q.r.p, q.r.c, .02, { map: p => [p[0] + (q.keep ? 0 : Math.sin(k * 8) * .02), p[1] + (q.keep ? -.9 : .9) * k * k], alpha: 1 - k }); }
    this.wanted(b, t); const hand = s.hand; if (hand?.inking && hand.moved > .012) b.ink(hand.points, INKS[this.roofs.length % INKS.length], .02);
    // Drops: long while they fall, round while they run.
    if (this.sprite) { for (const d of this.drops) this.own(ctx, S, d.x, d.y - (d.on ? .03 : 0), .062, (d.spin || 0) + (s.calm ? 0 : d.on ? d.x * 22 : t / 500)); for (const q of this.flung || []) { const k = (t - q.at) / 700; if (k < 1) this.own(ctx, S, q.x + q.dir * .16 * k, q.y - .22 * k + .42 * k * k, .062, q.dir * k * 6, 1 - k * k); } }
    else { ctx.save(); ctx.lineCap = 'round'; for (const wide of [.0115, .0068]) { ctx.strokeStyle = wide > .009 ? 'rgba(62,110,170,.55)' : 'rgba(196,232,255,.98)'; ctx.lineWidth = wide * S; ctx.beginPath(); for (const d of this.drops) { const x = d.x * S, y = d.y * S; ctx.moveTo(x, y - (d.on ? .013 : 0) * S); ctx.lineTo(x + .01, y - (d.on ? .0135 : .026 * Math.min(1, d.v)) * S); } ctx.stroke(); } ctx.restore(); }
    if (this.dump && this.sprite && t - this.dump.at < 320) { const k = (t - this.dump.at) / 320; for (let i = 0; i < 7; i++) this.own(ctx, S, this.dump.x + Math.sin(i * 2.4) * .045, lerp(this.dump.y, this.ground - .2, k * k) + Math.cos(i * 1.7) * .03, .062, i + k * 2); } else if (this.dump && t - this.dump.at < 420) { const k = (t - this.dump.at) / 420; b.put('splash', this.dump.x, lerp(this.dump.y, this.ground - .2, k * k) + .06, { w: .16, angle: Math.PI, v: .5, alpha: 1 - k * .3 }); }
    for (const q of this.bits) { const k = (t - q.at) / 340; b.put('splash', q.x, q.y + .006, { w: q.w * (.5 + k * .7), alpha: 1 - k, v: .8 }); }
    this.cloud(b, t); if (this.guest) this.last(b, t);
  }
  /** Where a line would help, dotted, in the crayon she has: over whoever is wet, then from the cloud to the tub. */
  wanted(b, t) {
    const lately = this.act === 2 && this.helpAt && t - this.helpAt < 6000; if ((this.visits > 1 && !lately) || this.phase !== 'rain' || this.s.hand?.inking || (this.roofs.length && this.act !== 1 && !lately)) return; const { ctx } = b, S = this.s.S, dash = pts => { for (const [c, w] of [['rgba(255,250,232,.95)', .024], [INKS[this.roofs.length % INKS.length], .013]]) { ctx.strokeStyle = c; ctx.lineWidth = S * w; ctx.setLineDash([S * .022, S * .028]); ctx.lineDashOffset = this.s.calm ? 0 : -t / 1000 * S * .03; ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * S, y * S)); ctx.stroke(); } };
    ctx.save(); ctx.lineCap = 'round'; ctx.globalAlpha = .9; if (this.act < 2) { for (const f of this.folk) { if (f.dry || (f.enter && t - f.enter < 900) || shelter(this.roofs, f.x, f.half, f.head) > .8) continue; const r = f.half + .08; dash(Array.from({ length: 15 }, (_, i) => { const k = i / 14 * 2 - 1; return [f.x + k * r, f.head - .13 + k * k * .06]; })); } }
    else dash(this.good2()); ctx.restore();
  }
  pooled(b, r) { const { ctx } = b, S = this.s.S; for (const [i, n] of r.pools) { if (!n) continue; const [x, y] = r.p[i], k = n / 16; if (this.sprite) { for (let j = 0; j < n / 2.2; j++) this.own(ctx, S, x + Math.sin(j * 2.4) * .018 * (1 + j * .28), y - .024 - (j % 4) * .017, .058, j * 1.3); continue; } ctx.save(); ctx.fillStyle = 'rgba(120,196,240,.85)'; ctx.beginPath(); ctx.ellipse(x * S, (y - .012 - .02 * k) * S, (.02 + .06 * k) * S, (.008 + .024 * k) * S, 0, 0, TAU); ctx.fill(); ctx.restore(); } }
  cloud(b, t) {
    const s = this.s, x = this.cloudX, y = this.cloudY, half = this.cloudHome().half, cross = this.cross ? clamp((t - this.cross) / 700) : 1, k = this.sunAt ? 1 - ease((t - this.sunAt) / 900) : 1, sway = s.calm ? 0 : Math.sin(t / 900) * .01; if (k <= 0) return; const w = lerp(this.cloudW ?? half * 2.5, half * 2.5, .1); this.cloudW = w;
    b.put('cloud', x + sway + (cross < 1 && !s.calm ? Math.sin(t / 28) * .008 * (1 - cross) : 0), y + .05, { w: w * (.6 + .4 * k), alpha: k, h: 0, sy: Math.min(1, .62 / w) }); this.face(b, x + sway, y - .005, .06 * k, t, this.act === 2 && this.fill >= .97);   // everybody has their water: he is pleased with himself
  }
  /** It is only cross. */
  face(b, x, y, r, t, happy) { const { ctx } = b, S = this.s.S; ctx.save(); ctx.translate(x * S, y * S); ctx.strokeStyle = ctx.fillStyle = '#4a3a63'; ctx.lineWidth = r * .14 * S; ctx.lineCap = 'round'; const wink = (t % 3400) < 130 ? .15 : 1; for (const q of [-1, 1]) { ctx.beginPath(); ctx.ellipse(q * r * .75 * S, 0, r * .15 * S, r * .22 * wink * S, 0, 0, TAU); ctx.fill(); if (!happy) { ctx.beginPath(); ctx.moveTo(q * r * 1.1 * S, -r * .62 * S); ctx.lineTo(q * r * .5 * S, -r * .36 * S); ctx.stroke(); } } ctx.beginPath(); if (happy) ctx.arc(0, r * .25 * S, r * .36 * S, .15 * Math.PI, .85 * Math.PI); else ctx.arc(0, r * .85 * S, r * .3 * S, 1.18 * Math.PI, 1.82 * Math.PI); ctx.stroke(); ctx.restore(); }
  boat(b, t, q) {
    const s = this.s, fill = q.fill, k = pop((t - this.tubAt) / 420), { ctx } = b, S = s.S, h = q.w * .8, sail = this.sailAt && !q.i ? (t - this.sailAt) / 3000 : 0, wave = s.calm ? 0 : Math.sin(t / 330) * .008 * fill, jump = this.sailJump ? clamp((t - this.sailJump) / 480) : 1, dir = this.flipped ? 1 : -1;
    b.put('tub', q.x, q.y + (1 - k) * -.4, { w: q.w, shade: .5 });
    const level = q.y - q.w * lerp(.30, .46, fill); if (fill > .02) { ctx.save(); ctx.fillStyle = 'rgba(96,180,232,.92)'; ctx.beginPath(); ctx.ellipse(q.x * S, (q.y - q.w * .52) * S, q.w * (.2 + .22 * Math.sqrt(fill)) * S, q.w * (.05 + .10 * Math.sqrt(fill)) * S, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = S * .004; ctx.stroke(); ctx.restore(); if (this.sprite) for (let i = 0; i < Math.round(fill * 11); i++) this.own(ctx, S, q.x + Math.cos(i * 2.4) * q.w * .34 * Math.sqrt((i + 1) / 12), q.y - q.w * .52 + Math.sin(i * 2.4) * q.w * .10 * Math.sqrt((i + 1) / 12) + (s.calm ? 0 : Math.sin(t / 400 + i) * .004), .058, i * 1.1); }
    const x = q.x + dir * sail * this.w * 1.1, y = (sail ? Math.min(this.ground + .06, level + .02 + sail * 2) - Math.abs(Math.sin(sail * 9)) * .05 : level) + wave - (1 - k) * .4 - (jump < 1 ? .03 * Math.sin(Math.PI * jump) : 0), key = q.i ? 'duck' : this.cast.sail; if (sail > 1.4) return;
    const out = this.job.both ? Math.sign(q.x - this.w / 2) : -dir; if (k >= 1 && !this.sunAt && fill < .6) this.thirst(b, t, q.x + out * .05, q.y - q.w * .52 - (q.i ? .10 : .20), out, clamp((.6 - fill) * 4)); if (q.i) { b.put('duck', q.x + out * .05 + (s.calm || fill < .2 ? 0 : Math.sin(t / 900) * .025), level + wave - .02 - (jump < 1 ? .03 * Math.sin(Math.PI * jump) : 0), { h: .10, flip: fill < .2 ? out > 0 : Math.sin(t / 900) > 0 }); return; }
    b.put(fill > .5 ? key + '-play' : key, x, y - .055, { h: .15, flip: key.startsWith('duck') ? dir < 0 : dir > 0, angle: wave * 3 }); b.put('boat', x, y + .02, { w: .21, flip: dir > 0, angle: wave * 3 }); void h;
  }
  /** What whoever sits in a dry tub is thinking of: water, coming down into it. */
  thirst(b, t, x, y, out, alpha) {
    const { ctx } = b, S = this.s.S, r = .062 * pop((t - this.tubAt - 500) / 380), calm = this.s.calm; if (r < .004) return; const cx = x + out * .045, cy = y - .075; ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = '#fffdf6'; ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = S * .005;
    for (const [dx, dy, q] of [[0, -.002, .009], [out * .014, -.022, .013]]) { ctx.beginPath(); ctx.arc((x + dx) * S, (y + dy) * S, q * S, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(cx * S, cy * S, r * S, 0, TAU); ctx.fill(); ctx.stroke(); ctx.clip();
    ctx.fillStyle = '#60b4e8'; ctx.beginPath(); ctx.moveTo((cx - r) * S, (cy + r) * S); for (let i = 0; i <= 12; i++) ctx.lineTo((cx - r + r * i / 6) * S, (cy + r * .3 + (calm ? 0 : Math.sin(i * 1.1 + t / 260) * .004)) * S); ctx.lineTo((cx + r) * S, (cy + r) * S); ctx.fill();
    for (let i = 0; i < 3; i++) { const v = calm ? .4 : (t / 1100 + i / 3) % 1, px = (cx + (i - 1) * r * .5) * S, py = (cy - r * .8 + v * r * 1.05) * S, d = r * .17 * S; ctx.beginPath(); ctx.moveTo(px, py - d * 1.7); ctx.quadraticCurveTo(px + d * 1.5, py + d * .7, px, py + d); ctx.quadraticCurveTo(px - d * 1.5, py + d * .7, px, py - d * 1.7); ctx.fill(); } ctx.restore();
  }
  /** One small wet cloud was left over, and here comes Daddy. */
  last(b, t) {
    const k = clamp((t - this.guest) / 1300), dir = this.flipped ? -1 : 1, x = lerp(dir > 0 ? this.w + .2 : -.2, this.w * (dir > 0 ? .80 : .20), k), y = this.ground + (this.s.tall ? .12 : .05), h = .44, wet = !!this.guestWet;
    b.put(wet ? 'daddy-wet' : 'daddy', x, y - (k < 1 ? Math.abs(Math.sin(k * 15)) * .014 : 0), { h, flip: dir > 0 && !wet, shade: .3 });
    if (this.lastCloud) { const c = pop((t - this.lastCloud) / 500), cy = y - h - .12; if (wet && this.sprite) { const { ctx } = b, S = this.s.S; for (let i = 0; i < 9; i++) { const q = (t / 900 + i * .37) % 1; this.own(ctx, S, x + ((i * 53) % 100 / 100 - .5) * .17, cy + q * .17, .055, i + q * 3); } for (const [dx, dy, a] of [[-.055, .015, .3], [.03, -.012, -.4], [.075, .15, .8], [-.085, .20, -.6], [.01, .235, .2]]) this.own(ctx, S, x + dx, y - h + dy, .062, a); } else if (wet) { const { ctx } = b, S = this.s.S; ctx.save(); ctx.strokeStyle = 'rgba(120,190,236,.95)'; ctx.lineWidth = S * .007; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 14; i++) { const q = ((t / 420 + i * .37) % 1), dx = ((i * 53) % 100 / 100 - .5) * .15; ctx.moveTo((x + dx) * S, (cy + q * .16) * S); ctx.lineTo((x + dx) * S, (cy + q * .16 + .02) * S); } ctx.stroke(); ctx.restore(); } b.put('cloud', x, cy + .03, { w: .26 * c }); this.face(b, x, cy - .008, .032 * c, t, true); }
  }
}
const f_head = f => f.head + .01;
