import { laughFor } from '../../audio/room-sounds.js';
// rocket.js - "Ba watches the rocket". Whatever she draws is the rocket. She counts it down,
// one press at a time, and it goes: Daddy is a flag, Mama is an opera, Dada is upside down.
// Ba finishes her chai. Then it flies where her finger goes, loops and all, and every time
// she brings it low over them they get the whole wind again.
import { clamp, ease, lerp, far, pop, tell, INKS, Patience, TAU } from './stage.js';
import { tongueFor } from './counting.js';
import { measure } from '../fire/hose.js';

const F = 'next/stories/';
export const FILES = { launch: F + 'launch', 'launch-tall': F + 'launch-tall', pad: F + 'pad', button: F + 'button', moon: F + 'moon', plume: F + 'plume', star: 'riverlight/star', hand: 'ui/hand',
  ...Object.fromEntries(['daddy', 'mama', 'dada'].flatMap(w => [[w + '-watch', F + w + '-watch'], [w + '-blast', F + w + '-blast']])), 'ba-calm': F + 'ba-calm', 'ba-blown': F + 'ba-blown', 'ba-nod': F + 'ba-nod' };
/** Bear one time, Chellar the next. Whoever is not flying stands and watches with the others. */
export const riderFor = visits => visits % 2 ? 'cat' : 'bear';
const PET = { cat: { watch: F + 'cat-watch', puff: F + 'cat-puff', roll: F + 'cat-roll', size: .42 }, bear: { watch: 'riverlight/bear-sit', puff: 'riverlight/bear-wow', roll: 'riverlight/bear-laugh', size: .46 } };
/** From ten: she knows them all written down. */
export const countFrom = () => 10;
/** What she can get better at: counting backwards. First the button says every number for her. Then, for the last
 *  three, then five, then all of them, she finds the one that comes next. Nearly all right, and next time asks more. */
export const TESTED = Object.freeze([0, 3, 5, 9, 9]), SLIPS = 2;
export const levelAfter = (last, visits) => !visits ? 0 : Number.isFinite(last?.level) ? clamp(last.level + ((last.slips || 0) <= SLIPS ? 1 : (last.slips > 5 ? -1 : 0)), 0, TESTED.length - 1) : 1;
/** The numbers to choose from after n + 1: the next one down, and one or two that are not it. */
export function offers(n, level) {
  if (level < 1 || n < 1 || n > TESTED[level]) return null; const wrong = [n + 2, n - 1, n + 3].filter(k => k > 0 && k <= 10), list = [n, wrong[n % 2 && wrong.length > 1 ? 1 : 0]]; if (level > 3) list.push(wrong.find(k => !list.includes(k)) ?? n + 4);
  return n * 7 % 3 ? list : list.reverse();
}
export const starsFor = visits => Math.min(6, 3 + visits);
const SKY = [[.42, .20], [.66, .34], [.93, .40], [.20, .16], [.60, .11], [.44, .50]];
export const MOST = 40;

export default class Rocket {
  constructor({ now = null, visits = 0, last = null, done = () => {}, earned = () => {}, changed = () => {}, tools = () => {} } = {}) {
    Object.assign(this, { visits, done, earned, changed, tools }); this.level = levelAfter(last, visits); this.slips = 0; this.rider = riderFor(visits); this.pet = this.rider === 'bear' ? 'cat' : 'bear'; const pet = PET[this.pet]; this.files = { ...FILES, 'rider-in': `riverlight/${this.rider}-peek`, 'rider-go': `riverlight/${this.rider}-laugh`, 'pet-watch': pet.watch, 'pet-puff': pet.puff, 'pet-roll': pet.roll }; this.marks = (now?.marks || []).map(m => ({ c: m.c, p: m.p.map(([x, y]) => [x / 1000, y / 1000]) })); this.count = countFrom(visits); this.phase = 'draw'; this.trails = []; this.smoke = []; this.bits = []; this.got = []; this.patience = new Patience(5600, 9000); this.lean = 0; this.shake = 0; this.blasts = 0;
  }
  layout(s) {
    this.s = s; const { w, h, tall } = s; this.ground = h * (tall ? .855 : .90); this.pad = tall ? [w * .24, h * .80] : [w * .27, h * .86]; this.padTop = [this.pad[0], this.pad[1] - .052]; this.button = tall ? [w * .17, h * .955] : [w * .075, h * .93]; this.bs = tall ? .22 : .2;
    this.crowd = (tall ? [['ba', .45, .915], ['daddy', .60, .875], ['mama', .75, .885], ['dada', .90, .875], ['pet', .68, .965]] : [['ba', .465, .955], ['daddy', .585, .92], ['mama', .735, .935], ['dada', .87, .92], ['pet', .80, .985]]).map(([who, x, y]) => ({ who, x: x * w, y: y * h }));
    const had = this.stars || []; // turned over in the middle: what she has fetched stays fetched
    this.stars = SKY.slice(0, starsFor(this.visits)).map(([x, y], i) => ({ i, x: x * w, y: (y + (tall ? .10 : .06)) * h * (tall ? .92 : 1), got: had[i]?.got })); this.got = this.got.map(q => this.stars[q.i]);
    if (this.downTo) { const o = this.crowd.find(q => q.who === this.landed); this.downTo = o ? [o.x, o.y - .30] : this.home ? this.padTop.slice() : [this.downTo[0] / this.was[0] * w, this.ground + .02]; this.downFrom = this.downTo.slice(); }
    this.moon = tall ? [w * .76, h * .10] : [w * .82, h * .14]; if (this.at && this.was) this.at = [this.at[0] / this.was[0] * w, this.at[1] / this.was[1] * h]; this.was = [w, h]; if (this.phase === 'fly') { this.road = [this.at.slice()]; this.d = 0; }
    this.choiceAt = [w * (tall ? .60 : .52), h * (tall ? .46 : .42)];
  }
  paintBack(b, s) { b.cover(s.tall ? 'launch-tall' : 'launch', s.W, s.H, 1); }
  start() { const s = this.s; s.play('chime'); s.cue(700, () => { if (!this.marks.length) s.say('story_rocket_draw'); }); if (this.visits < 2) s.cue(2400, () => { if (this.phase === 'draw' && !this.marks.length && !s.hand) this.help(); }); this.tools(); }

  // ------------------------------------------------------------------- her hand
  onButton(p) { return this.marks.length > 0 && far(p, [this.button[0], this.button[1] - this.bs * .55]) < this.bs * .62; }
  begin(p, hand) {
    const s = this.s; const pick = this.phase === 'count' && this.choiceOn(p); if (pick) { hand.button = true; this.choose(pick); return true; }
    if (this.phase === 'draw' || this.phase === 'count') { if (this.onButton(p)) { hand.button = true; this.press(); return true; } if (this.phase === 'draw' && this.marks.length < MOST) { hand.inking = true; s.play('ink_touch'); return true; } return true; }
    if (this.phase === 'fly') { hand.fly = true; if (this.d < this.path().total - .02 && far(p, this.road.at(-1)) > .14) { this.road = [...this.path().upTo(this.d)]; } if (far(p, this.road.at(-1)) > .03) this.add(p); return true; } return true;
  }
  extend(p, hand) { if (hand.fly && this.phase === 'fly') this.add(p); }
  add(p) { const q = [clamp(p[0], .04, this.s.w - .04), clamp(p[1], .05, this.s.h - .04)], last = this.road.at(-1), gap = far(q, last); if (gap < .008) return; const n = Math.max(1, Math.ceil(gap / .03)); for (let i = 1; i <= n; i++) this.road.push([lerp(last[0], q[0], i / n), lerp(last[1], q[1], i / n)]); this.measured = null; }
  lift(_p, hand) { if (!hand.inking || this.phase !== 'draw') return; this.marks.push({ c: INKS[this.marks.length % INKS.length], p: hand.points.map(([x, y]) => [x - this.padTop[0], y - this.padTop[1]]) }); this.s.play('ink_step'); this.wag = this.s.clock; this.changed(); this.tools();
    const n = this.marks.length; this.s.cue(n > 1 ? 2600 : 1700, () => { if (this.phase !== 'draw' || this.marks.length !== n || this.s.hand) return; tell(this.s, 'story_rocket_button'); this.nudge = this.s.clock; this.s.point({ tap: [this.button[0], this.button[1] - this.bs * .66] }); }); }
  tap(p, hand) {
    const s = this.s; if (hand.button) return; this.patience.fumble(); const o = this.crowd.find(q => Math.abs(q.x - p[0]) < .08 && p[1] > q.y - .3 && p[1] < q.y + .03); if (o) { o.jump = s.clock; s.play(o.who === 'pet' && this.pet === 'cat' ? 'meow' : o.who === 'ba' ? 'shop_lick' : laughFor(o.who)); return; }
    if (far(p, this.moon) < .12) { this.moonAt = s.clock; s.play('twinkle'); return; } if (this.phase === 'draw') { this.wag = s.clock; s.play('tap'); }
  }
  undo() { if (this.phase !== 'draw' || !this.marks.length) return false; this.marks.pop(); this.s.play('ink_undo'); this.changed(); return true; }
  canUndo() { return this.phase === 'draw' && !!this.marks.length; }

  /** One press, one number. Everybody leans in a little further. */
  press() {
    const s = this.s, n = this.count; this.pressAt = s.clock; if (this.choices) { this.ask(); return; } if (this.phase === 'draw') { this.phase = 'count'; this.tools(); this.fit(); }
    if (n < 1) return;
    this.showing = { n, at: s.clock }; this.shake = 1 - (n - 1) / countFrom(this.visits);
    s.play('market_stamp');
    s.cue(60, () => {
      if (this.showing?.n === n) s.number(n, this.tongue ||= tongueFor(countFrom(), this.visits, s.recorded), { button: true });
    });
    s.cue(2300, () => { if (this.phase === 'count' && this.count === n - 1 && !this.choices && !s.hand) s.point({ tap: [this.button[0], this.button[1] - this.bs * .66] }); });   // each press is one number
    this.count--; const list = offers(this.count, this.level); if (list) s.cue(650, () => { this.choices = { list, at: s.clock, no: {} }; if (!this.asked) this.ask(); });
    if (this.count === 0) { this.phase = 'go'; s.cue(1000, () => this.launch()); }
  }
  // ------------------------------------------------------- which one comes next?
  spotOf(i, n = this.choices.list.length) { return [this.choiceAt[0] + (i - (n - 1) / 2) * (n > 2 ? .27 : .32), this.choiceAt[1]]; }
  choiceOn(p) { const c = this.choices; if (!c || this.s.clock - c.at < 150) return null; const i = c.list.findIndex((k, j) => !c.no[k] && far(p, this.spotOf(j)) < .15); return i < 0 ? null : c.list[i]; }
  /** Where she is in the count once more, and the two look at her. */
  ask() { const s = this.s; this.asked = true; if (this.choices) this.choices.wag = s.clock; s.cue(450, () => { if (this.choices) tell(s, 'ice_row'); }); if (this.showing) this.showing.at = s.clock - 500; s.play('pop'); }
  choose(k) {
    const s = this.s, c = this.choices; if (k === this.count) { this.choices = null; this.flew = { k, from: this.spotOf(c.list.indexOf(k), c.list.length), at: s.clock }; this.press(); return; }
    // Not that one: the engine coughs, that number shakes its head and goes, and the last one is said again.
    this.slips++; c.no[k] = s.clock; s.play('boing'); this.cough = s.clock; const was = this.count + 1; s.cue(520, () => { if (this.choices === c) { this.showing = { n: was, at: s.clock }; s.number(was, this.tongue ||= tongueFor(countFrom(), this.visits, s.recorded)); c.wag = s.clock + 500; } });
  }
  /** Her drawing, stood on the pad, small enough to fly and never changed. */
  fit() { const all = this.marks.flatMap(m => m.p), xs = all.map(p => p[0]), ys = all.map(p => p[1]); this.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; this.seat = all[ys.indexOf(this.box[1])][0]; const [x0, y0, x1, y1] = this.box, big = Math.max(x1 - x0, y1 - y0, .06); this.k = Math.min(1, .30 / big); this.k0 = 1; this.fitAt = this.s.clock; this.at = this.padTop.slice(); }
  launch() {
    const s = this.s; this.goAt = s.clock; this.at = this.padTop.slice(); s.play('blast'); this.wind(false);
    s.cue(1700, () => { this.phase = 'fly'; this.at = [this.padTop[0] + .05, this.s.h * .42]; this.road = [this.at.slice()]; this.d = 0; this.measured = null; s.cue(300, () => { if (this.phase === 'fly' && !this.got.length) { tell(s, 'story_rocket_stars'); if (this.visits < 2) this.help(); } }); });
  }
  wind(laugh = true) { const s = this.s; this.blastAt = s.clock; this.blasts++; this.shake = 1; if (laugh) s.cue(1500, () => { s.play('giggle'); }); }

  // --------------------------------------------------------------------- flying
  path() { return this.measured ||= measure(this.road); }
  fly(dt) {
    const s = this.s, path = this.path(), left = path.total - this.d; if (left > .002) { this.d = Math.min(path.total, this.d + Math.max(.55, left * 2.2) * dt / 1000); this.moving = true; const p = path.point(this.d), a = path.lean(this.d) + Math.PI / 2; this.at = p; const turn = Math.atan2(Math.sin(a - this.lean), Math.cos(a - this.lean)); this.lean += turn * (1 - Math.exp(-dt / 70)); if (!this.puffed || s.clock - this.puffed > 60) { this.puffed = s.clock; this.smoke.push({ x: p[0] - Math.cos(a - Math.PI / 2) * .08, y: p[1] - Math.sin(a - Math.PI / 2) * .08, at: s.clock }); } }
    else { if (this.moving) { this.moving = false; this.landing(); if (this.phase !== 'fly') return; } const up = Math.atan2(Math.sin(-this.lean), Math.cos(-this.lean)); this.lean += up * (1 - Math.exp(-dt / 260)); }
    for (const q of this.stars) if (!q.got && far(this.at, [q.x, q.y]) < .085) { q.got = s.clock; this.got.push(q); s.play(this.got.length === this.stars.length ? 'ink_done' : 'sparkle'); if (this.got.length === this.stars.length) this.homeward(); for (let i = 0; i < 8; i++) this.bits.push({ x: q.x, y: q.y, a: i / 8 * TAU, at: s.clock }); }
    // All fetched. If she only watches, the engine sputters and it sinks home by itself, slowly.
    if (this.homeAt && !this.homeShown && !this.moving && !s.hand && s.clock - this.homeAt > 1300) { this.homeShown = true; this.homeAt = s.clock - 1300; tell(s, 'story_rocket_home'); this.help(); }
    if (this.homeAt && !this.moving && !s.hand && s.clock - this.homeAt > 6000) { this.sink = true; const to = [lerp(this.at[0], this.pad[0], .3), Math.min(this.padTop[1], this.at[1] + .16)]; this.road = [this.at.slice(), ...Array.from({ length: 8 }, (_, i) => [lerp(this.at[0], to[0], (i + 1) / 8) + Math.sin(i * 1.6) * .02, lerp(this.at[1], to[1], (i + 1) / 8)])]; this.d = 0; this.measured = null; this.homeAt = s.clock - 4200; s.play('steam'); }
    if (far(this.at, this.moon) < .11 && !(this.moonAt && s.clock - this.moonAt < 1500)) { this.moonAt = s.clock; s.play('boing'); }
    if (this.at[1] > this.ground - .42 && this.at[0] > this.s.w * .40 && !(this.blastAt && s.clock - this.blastAt < 2300)) { s.play('whoosh'); this.wind(); }
  }
  /** The last star. Now home: everybody waves, the grass is lit, and the hand goes down there. */
  homeward() {
    const s = this.s; this.homeAt = s.clock; for (const [i, o] of this.crowd.entries()) s.cue(300 + i * 130, () => { o.jump = s.clock; }); s.cue(500, () => s.play('cheer'));
  }
  get lawn() { return [this.pad[0], this.pad[1] - .035]; }   // back where it started, and nobody stands in front of it
  /** Her line stopped. Low down that is a landing, if there is nothing left to fetch. */
  landing() {
    const s = this.s, [ax, ay] = this.at, left = ax < .22 && ay < .38, right = ax > s.w - .16 && ay < .16;
    if (left || right) { s.play('boing'); this.road = Array.from({ length: 14 }, (_, i) => [lerp(ax, left ? .34 : s.w - .28, i / 13), lerp(ay, .30, i / 13)]); this.d = 0; this.measured = null; return; } // never parked under a button
    const all = this.got.length === this.stars.length; if (ay < this.ground - (all ? .30 : .17)) return;
    if (!all) { s.play('boing'); const x = this.at[0]; this.road = Array.from({ length: 20 }, (_, i) => { const k = i / 19; return [x + .05 * k, lerp(this.at[1], this.s.h * .45, k) - .06 * Math.sin(Math.PI * k)]; }); this.d = 0; this.measured = null; s.cue(1100, () => { if (this.phase === 'fly' && !this.moving && !s.hand) { tell(s, 'story_rocket_stars'); this.help(); } }); return; }
    const padded = Math.abs(this.at[0] - this.pad[0]) < .17, near = !padded && this.crowd.find(q => q.who !== 'pet' && Math.abs(q.x - this.at[0]) < .10); this.landed = near && near.who !== 'ba' ? near.who : near ? 'ba' : 'lawn'; this.phase = 'down'; this.tools(); this.downAt = s.clock; this.downFrom = this.at.slice(); this.downTo = near ? [near.x, near.y - .30] : padded ? this.padTop.slice() : [this.at[0], this.ground + .02]; this.home = padded; s.play(near ? 'boing' : 'shop_plop'); this.earned(this.told());
    s.cue(900, () => { this.outAt = s.clock; s.play('giggle'); }); s.cue(2300, () => { this.gift = s.clock; s.play('twinkle'); }); s.cue(3200, () => { this.nod = s.clock; s.play('ding'); }); s.cue(4300, () => { this.wind(); s.play('market_joke'); }); s.cue(6200, () => { this.phase = 'end'; this.done(this.told()); });
  }
  told() { return { who: this.landed, level: this.level, slips: this.slips, marks: this.packed() }; }
  packed() { return this.marks.map(m => ({ c: m.c, p: m.p.map(([x, y]) => [Math.round(x * 1000), Math.round(y * 1000)]) })); }
  state() { return this.phase === 'end' || !this.marks.length ? null : { marks: this.packed() }; }

  /** The arrow for another flight stands where the red button was, clear of everybody. */
  nextAt() { return [.11, this.s.h - .11, .16]; }
  update(dt) {
    const s = this.s; this.shake = Math.max(this.phase === 'count' || this.phase === 'go' ? 1 - this.count / countFrom(this.visits) : 0, this.shake - dt / 1300); if (this.phase === 'fly') this.fly(dt); this.smoke = this.smoke.filter(q => s.clock - q.at < 1500); this.bits = this.bits.filter(q => s.clock - q.at < 700);
    if (this.phase === 'count' && this.pressAt && s.clock - this.pressAt < 200) this.patience.quiet = 0;
    if (this.patience.tick(dt, this.phase + this.marks.length + ':' + this.count + ':' + this.got.length + ':' + !!this.choices, !!s.hand || !['draw', 'count', 'fly'].includes(this.phase) || this.moving)) this.help();
  }
  help() {
    const s = this.s, [x, y] = this.padTop; if (this.phase === 'draw' && !this.marks.length) { void x; void y; s.point({ road: this.model }); return; }
    if (this.choices) { this.ask(); if (this.patience.shown > 1) s.point({ tap: this.spotOf(this.choices.list.indexOf(this.count)) }); return; }
    if (this.phase !== 'fly') { this.nudge = s.clock; s.point({ tap: [this.button[0], this.button[1] - this.bs * .66] }); return; }
    void x; void y; const q = this.stars.filter(k => !k.got).sort((a, b) => far(this.at, [a.x, a.y]) - far(this.at, [b.x, b.y]))[0], to = q ? [q.x, q.y] : this.lawn; if (!q) for (const o of this.crowd) o.jump = s.clock; s.point({ road: q ? [this.at, [(this.at[0] + to[0]) / 2, Math.min(this.at[1], to[1]) - .06], to] : [this.at, [lerp(this.at[0], to[0], .5), lerp(this.at[1], to[1], .5)], to] });
  }

  // -------------------------------------------------------------------- painting
  ship(b, x, y, k, angle, t, burn = 0) {
    const [x0, , x1, y1] = this.box || [-.05, -.2, .05, 0], y0 = this.box ? this.box[1] : -.2, mx = (x0 + x1) / 2, co = Math.cos(angle), si = Math.sin(angle), h = (y1 - y0) * k, map = p => { const a = (p[0] - mx) * k, c = (p[1] - y1) * k + h * .5; return [x + a * co - c * si, y + a * si + c * co]; };
    if (burn) { const { ctx } = b, S = this.s.S, f = burn * (.075 + (this.s.calm ? 0 : Math.sin(t / 34) * .014)), at = map([mx, y1 - .004]); ctx.save(); ctx.translate(at[0] * S, at[1] * S); ctx.rotate(angle); for (const [q, c] of [[1, '#f4792b'], [.66, '#ffc93d'], [.34, '#fff6cf']]) { ctx.beginPath(); ctx.moveTo(-.03 * q * S, 0); ctx.quadraticCurveTo(-.034 * q * S, f * q * S, 0, f * 1.9 * q * S); ctx.quadraticCurveTo(.034 * q * S, f * q * S, .03 * q * S, 0); ctx.fillStyle = c; ctx.fill(); } ctx.restore(); }
    if (!this.outAt) { const top = map([this.seat ?? mx, y0]); b.put(this.phase === 'fly' || this.goAt ? 'rider-go' : 'rider-in', top[0] - si * .01, top[1] + co * .035, { h: .105, angle }); }
    for (const m of this.marks) b.ink(m.p, m.c, Math.max(.011, .02 * Math.sqrt(k)), { map });
  }
  person(b, o, t) {
    const s = this.s, base = s.tall ? .27 : .30, blast = this.blastAt && t - this.blastAt < 1700 && this.goAt, q = blast ? (t - this.blastAt) / 1700 : 0, jump = o.jump ? clamp((t - o.jump) / 420) : 1, tremble = s.calm ? 0 : Math.sin(t / 28 + o.x * 30) * .004 * this.shake, hop = jump < 1 ? .05 * Math.sin(Math.PI * jump) : 0, right = this.phase === 'fly' && this.at[0] > o.x + .05, size = key => { const std = s.images[o.who + (o.who === 'ba' ? '-calm' : '-watch')], img = s.images[key]; return std && img ? base * (o.who === 'pet' ? PET[this.pet].size : o.who === 'ba' ? .97 : 1) * img.height / std.height * (key.endsWith('-blast') ? 1.4 : 1) : base; };
    if (o.who === 'ba') { const key = this.nod ? 'ba-nod' : this.blasts ? 'ba-blown' : 'ba-calm'; b.put(key, o.x, o.y - hop, { h: size(key), u: key === 'ba-calm' ? .57 : .23, shade: .3 }); if (this.gift && t - this.gift < 900) { const k = clamp((t - this.gift) / 700), from = this.downTo; b.put('star', lerp(from[0], o.x + .02, k), lerp(from[1] - .1, o.y - base * .62, k) - .2 * Math.sin(Math.PI * k), { w: .07 * (1 - k * .5), v: .5, angle: k * 7 }); } return; }
    if (!blast) { const key = o.who + (o.who === 'pet' && this.blasts ? '-puff' : '-watch'); b.put(key, o.x + tremble, o.y - hop - (this.landed === o.who && t - this.downAt < 300 ? -.02 : 0), { h: size(key), flip: right, shade: .3, sy: this.landed === o.who ? 1 - .12 * Math.sin(clamp((t - this.downAt) / 400) * Math.PI) : 1 }); return; }
    const key = o.who === 'pet' ? 'pet-roll' : o.who + '-blast', inn = ease(q * 5) * (1 - ease((q - .8) * 5)), w = Math.sin(t / 45);
    if (o.who === 'daddy') b.put(key, o.x + .02 * inn, o.y, { h: size(key), angle: s.calm ? 0 : w * .05, u: .15 }); else if (o.who === 'mama') b.put(key, o.x + (s.tall ? .03 : .10) * inn, o.y, { h: size(key), u: .8, angle: s.calm ? 0 : w * .02, shade: .3 }); else if (o.who === 'dada') b.put(key, o.x + (s.tall ? -.07 : .03) * inn, o.y - .15 - .34 * Math.sin(Math.PI * q), { h: size(key), v: .5, angle: s.calm ? 0 : q * TAU * (1 + Math.min(2, this.blasts - 1)) }); else b.put(key, o.x + .28 * inn, o.y, { h: size(key), v: .95, angle: s.calm ? 0 : q * TAU });
  }
  paint(b, t) {
    const s = this.s, { ctx } = b, S = s.S, rumble = s.calm ? 0 : Math.sin(t / 22) * .004 * (this.goAt && t - this.goAt < 1400 ? 1.6 : this.phase === 'count' ? this.shake * .5 : 0); ctx.save(); ctx.translate(rumble * S, -rumble * .7 * S);
    const mb = this.moonAt && t - this.moonAt < 700 ? Math.sin((t - this.moonAt) / 60) * .12 * (1 - (t - this.moonAt) / 700) : 0; b.put('moon', this.moon[0], this.moon[1], { w: .21 * (1 + mb), v: .5, angle: mb });
    const mk = this.moonAt ? clamp((t - this.moonAt) / 700) : 1; if (mk < 1) { ctx.save(); ctx.strokeStyle = `rgba(255,246,200,${1 - mk})`; ctx.lineWidth = S * .01; ctx.beginPath(); ctx.arc(this.moon[0] * S, this.moon[1] * S, (.09 + .08 * mk) * S, 0, TAU); ctx.stroke(); ctx.restore(); }
    if (['fly', 'down', 'end'].includes(this.phase)) for (const q of this.stars) if (!q.got) { const p = s.calm ? 1 : 1 + Math.sin(t / 260 + q.i) * .08; b.put('star', q.x, q.y, { w: .095 * p, v: .5, angle: Math.sin(t / 700 + q.i) * .15 }); }
    // Where it has been stays in the sky.
    if (this.road?.length > 1) { const path = this.path(), done = path.upTo(this.d); this.trail(b, done, 1); if (this.phase === 'fly' && this.d < path.total - .02) { ctx.save(); ctx.setLineDash([S * .004, S * .024]); ctx.lineCap = 'round'; b.trace(this.road); ctx.strokeStyle = 'rgba(255,250,225,.8)'; ctx.lineWidth = S * .008; ctx.stroke(); ctx.restore(); } }
    for (const q of this.smoke) { const k = (t - q.at) / 1500; b.dot(q.x + Math.sin(q.at) * .02 * k, q.y + .03 * k, .012 + .026 * k, `rgba(255,232,240,${.55 * (1 - k)})`); }
    b.put('pad', this.pad[0], this.pad[1] + .03, { w: .34, v: .92 });
    const go = this.goAt ? t - this.goAt : -1; if (go >= 0 && go < 2300) { const k = ease(go / 700), out = 1 - ease((go - 1400) / 900); const w = .42 * (.4 + .6 * k), foot = this.pad[1] + .04, full = w * (s.images.plume ? s.images.plume.height / s.images.plume.width : 1.5), room = foot - this.shipFoot(go); b.put('plume', this.pad[0] + .05 * ease(go / 1700), foot, { w, alpha: out, sy: Math.min(k * .75, Math.max(.12, room / full)) }); }
    if (this.homeAt && this.phase === 'fly') this.lights(b, t);
    for (const o of [...this.crowd].sort((a, c) => a.y - c.y)) this.person(b, o, t);
    if (this.marks.length || s.hand?.inking) this.paintShip(b, t, go); else if (this.phase === 'draw') this.outline(b, t);
    for (const [i, q] of this.got.entries()) { if (this.phase === 'end' && this.gift) break; const k = clamp((t - q.got) / 500), a = t / 500 + i * TAU / this.got.length, c = this.phase === 'down' || this.phase === 'end' ? this.downTo : this.at; b.put('star', lerp(q.x, c[0] + Math.cos(a) * .15, k), lerp(q.y, c[1] + Math.sin(a) * .11, k), { w: .05, v: .5, angle: a }); }
    for (const q of this.bits) { const k = (t - q.at) / 700; b.dot(q.x + Math.cos(q.a) * .13 * ease(k), q.y + Math.sin(q.a) * .13 * ease(k), .010 * (1 - k), '#ffe27a'); }
    if (this.blastAt && t - this.blastAt < 1300 && !s.calm && this.goAt) { ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,246,235,.5)'; for (let i = 0; i < 12; i++) { const k = ((t - this.blastAt) / 620 + i * .29) % 1, y = this.ground - .34 + (i * .37 % 1) * .34; ctx.lineWidth = S * (.004 + .004 * (i % 3)); ctx.beginPath(); ctx.moveTo((this.pad[0] + k * s.w * .8) * S, y * S); ctx.lineTo((this.pad[0] + k * s.w * .8 + .13) * S, (y - .008) * S); ctx.stroke(); } ctx.restore(); }
    if (this.marks.length && ['draw', 'count', 'go'].includes(this.phase)) this.pushButton(b, t); if (this.choices && this.phase === 'count') this.paintChoices(b, t); ctx.restore();
  }
  /** A rocket, dotted, on the pad: one way to do it. Whatever she draws instead is the rocket. */
  get model() { const [x, y] = this.padTop; return [[-.06, -.01], [-.06, -.20], [-.045, -.26], [0, -.34], [.045, -.26], [.06, -.20], [.06, -.01], [-.06, -.01]].map(([a, c]) => [x + a, y + c]); }
  outline(b, t) {
    const { ctx } = b, S = this.s.S, beat = this.s.calm ? 1 : .8 + .2 * Math.sin(t / 300); ctx.save(); ctx.globalAlpha = beat; ctx.lineCap = ctx.lineJoin = 'round'; for (const [c, w] of [['#fff8e2', .022], [INKS[0], .012]]) { ctx.strokeStyle = c; ctx.lineWidth = S * w; ctx.setLineDash([S * .022, S * .027]); ctx.beginPath(); this.model.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * S, y * S)); ctx.stroke(); } ctx.restore();
  }
  /** Where to come down, and the way there. */
  lights(b, t) {
    const { ctx } = b, S = this.s.S, [x, y] = this.lawn, k = this.s.calm ? .5 : (t / 1100) % 1, inn = ease((t - this.homeAt) / 500); ctx.save(); ctx.globalAlpha = inn; for (const q of [k, (k + .5) % 1]) { ctx.beginPath(); ctx.ellipse(x * S, y * S, (.13 + .16 * q) * S, (.035 + .05 * q) * S, 0, 0, TAU); ctx.strokeStyle = `rgba(255,226,122,${1 - q})`; ctx.lineWidth = S * .014; ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(x * S, y * S, .13 * S, .034 * S, 0, 0, TAU); ctx.fillStyle = 'rgba(255,214,90,.75)'; ctx.fill();
    if (!this.moving && this.at) { ctx.setLineDash([S * .004, S * .034]); ctx.lineDashOffset = this.s.calm ? 0 : -t / 1000 * S * .09; ctx.lineCap = 'round'; ctx.lineWidth = S * .013; ctx.strokeStyle = 'rgba(255,236,160,.95)'; ctx.beginPath(); ctx.moveTo(this.at[0] * S, (this.at[1] + .12) * S); ctx.lineTo(x * S, (y - .02) * S); ctx.stroke(); } ctx.restore();
  }
  paintChoices(b, t) {
    const c = this.choices, { ctx } = b, s = this.s, S = s.S, r = .115; c.list.forEach((k, i) => {
      const [x, y] = this.spotOf(i), no = c.no[k] ? clamp((t - c.no[k]) / 620) : 0; if (no >= 1) return; const inn = pop((t - c.at - i * 90) / 320), wag = c.wag && t - c.wag > 0 && t - c.wag < 700 && !s.calm ? Math.sin((t - c.wag) / 70 + i) * .05 : 0, bob = s.calm ? 0 : Math.sin(t / 380 + i * 2) * .010, z = Math.max(.02, inn * (1 - ease((no - .6) * 2.5)));
      ctx.save(); ctx.translate((x + (no && !s.calm ? Math.sin(no * 26) * .025 * (1 - no) : 0)) * S, (y + bob) * S); ctx.rotate(wag); ctx.scale(z, z); ctx.beginPath(); ctx.arc(0, .008 * S, r * S, 0, TAU); ctx.fillStyle = 'rgba(40,20,60,.35)'; ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, r * S, 0, TAU); ctx.fillStyle = '#fff6df'; ctx.fill(); ctx.lineWidth = S * .012; ctx.strokeStyle = '#e0483e'; ctx.stroke();
      ctx.font = `800 ${S * (k > 9 ? .11 : .13)}px ui-rounded, Nunito, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#4b2c25'; ctx.fillText(String(k), 0, -.018 * S);
      // As many dots as it says, so she can count them if she does not know the number yet.
      ctx.fillStyle = '#e0483e'; for (let j = 0; j < k; j++) { const row = j < 5 ? 0 : 1, many = row ? k - 5 : Math.min(5, k); ctx.beginPath(); ctx.arc((j % 5 - (many - 1) / 2) * .031 * S, (.058 + row * .026) * S, .0112 * S, 0, TAU); ctx.fill(); } ctx.restore(); });
  }
  /** Where her rocket ends, on its way up. The smoke behind it never comes higher than that. */
  shipFoot(go) { const [, y0, , y1] = this.box, h = (y1 - y0) * this.k; return this.rising(go, h) + h * .5; }
  rising(go, h, low = 0) { return lerp(this.padTop[1] + low - h * .5, this.s.h * .42, go >= 0 ? (go < 500 ? .06 * (go / 500) : lerp(.06, 1, ease((go - 500) / 1200))) : 0); }
  paintShip(b, t, go) {
    const s = this.s; if (this.phase === 'draw') { const wag = this.wag && !s.calm ? Math.sin((t - this.wag) / 60) * .03 * Math.max(0, 1 - (t - this.wag) / 500) : 0, [x, y] = this.padTop; for (const m of this.marks) b.ink(m.p, m.c, .02, { map: p => [x + p[0] - p[1] * wag, y + p[1]] }); const h = s.hand; if (h?.inking && h.moved > .012) b.ink(h.points, INKS[this.marks.length % INKS.length], .02); return; }
    const [x0, y0, x1, y1] = this.box, f = clamp((t - this.fitAt) / 500), k = lerp(1, this.k, ease(f)), h = (y1 - y0) * k, mx = lerp((x0 + x1) / 2, 0, ease(f)), low = lerp(y1, 0, ease(f)); void x0;
    if (this.phase === 'fly') { const bob = this.moving || s.calm ? 0 : Math.sin(t / 300) * .012; this.ship(b, this.at[0], this.at[1] + bob, this.k, this.lean, t, this.moving ? 1.2 : .7); return; }
    if (this.phase === 'down' || this.phase === 'end') { const q = clamp((t - this.downAt) / 420), y = lerp(this.downFrom[1], this.downTo[1] - h * .5, ease(q)) - .10 * Math.sin(Math.PI * q) - (this.landed !== 'lawn' && this.landed !== 'ba' && this.blastAt > this.downAt + 1000 ? .26 * Math.sin(Math.PI * clamp((t - this.blastAt) / 1700)) : 0), x = lerp(this.downFrom[0], this.downTo[0], q); this.ship(b, x, y, this.k, this.lean * (1 - q) + (this.landed === 'lawn' ? 0 : .12), t); if (this.outAt) { const j = pop((t - this.outAt) / 500), bx = x > s.w - .25 ? x - .15 : x + .13; b.put('rider-go', lerp(x, bx, j), this.landed === 'lawn' ? this.ground + .04 : lerp(y - h * .4, this.ground + .06, ease(j)), { h: .16, shade: .3 }); } return; }
    const up = go >= 0 ? ease(go / 1700) : 0, jit = s.calm ? 0 : Math.sin(t / 24) * .005 * this.shake + (this.cough && t - this.cough < 420 ? Math.sin(t / 30) * .016 * (1 - (t - this.cough) / 420) : 0), x = this.padTop[0] + mx + jit + .05 * up, on = this.phase === 'count' || this.phase === 'go', kick = this.phase === 'count' && this.pressAt ? Math.sin(Math.PI * clamp((t - this.pressAt - 60) / 420)) : 0, y = this.rising(go, h, low) - (s.calm ? 0 : .02 * kick); this.ship(b, x, y, k, 0, t, go >= 0 ? 1.35 : on ? .3 + this.shake * .75 + kick * .7 : 0);
  }
  trail(b, pts, alpha) { if (pts.length < 2) return; const { ctx } = b, S = this.s.S; ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; for (const [off, c] of [[-.013, '#ff8fc0'], [0, '#ffd45e'], [.013, '#6fdccb']]) { b.trace(pts, p => [p[0], p[1] + off]); ctx.globalAlpha = .82 * alpha; ctx.strokeStyle = c; ctx.lineWidth = S * .012; ctx.stroke(); } ctx.restore(); }
  pushButton(b, t) {
    const s = this.s, [x, y] = this.button, down = this.pressAt ? 1 - clamp((t - this.pressAt) / 220) : 0, call = this.nudge && t - this.nudge < 900 && !s.calm ? Math.abs(Math.sin((t - this.nudge) / 120)) * .06 : s.calm ? 0 : Math.max(0, Math.sin(t / 420)) * .02; if (this.phase === 'count' && !this.choices && this.count > 0 && t - this.pressAt > 500) { const { ctx } = b, S = s.S, q = s.calm ? .4 : (t / 900) % 1; ctx.save(); ctx.globalAlpha = 1 - q; ctx.strokeStyle = '#fff3b8'; ctx.lineWidth = S * .012; ctx.beginPath(); ctx.arc(x * S, (y - this.bs * .55) * S, this.bs * (.45 + .28 * q) * S, 0, TAU); ctx.stroke(); ctx.restore(); }   // still hers to press
    b.put('button', x, y, { w: this.bs * (1 + call), alpha: this.choices ? .4 : 1, sy: 1 - .14 * down, shade: .35 });
    // The number jumps in, then waits, a little smaller, until she presses again: that is where she is.
    const n = this.showing; if (!n) return; const k = (t - n.at) / 900, gone = this.goAt ? clamp((t - this.goAt) / 500) : 0; if (gone >= 1) return; const big = Math.max(.05, pop(k * 4)) * (1 - .24 * ease((k - .6) * 3)), { ctx } = b, S = s.S; ctx.save(); const small = this.choices ? ease((t - this.choices.at) / 260) : 0; const row = !s.tall && this.choiceAt[0] - this.spotOf(0, this.choices?.list.length || 2)[0] + .34; ctx.translate(lerp(s.w * .5, row ? this.choiceAt[0] - row : s.w * .5, small) * S, lerp(s.h * .34, row ? this.choiceAt[1] : s.h * .25, small) * S); ctx.scale(big * (1 - .42 * small), big * (1 - .42 * small)); ctx.globalAlpha = 1 - gone; ctx.font = `800 ${S * .34}px ui-rounded, Nunito, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = S * .03; ctx.strokeStyle = '#4b2c25'; ctx.lineJoin = 'round'; ctx.strokeText(String(n.n), 0, 0); ctx.fillStyle = '#ffd45e'; ctx.fillText(String(n.n), 0, 0); ctx.restore();
  }
}
