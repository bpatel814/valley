import { laughFor } from '../../audio/room-sounds.js';
// birthday.js - "Whose birthday?" She picks who, and draws the candles. Every line she draws
// on the cake is one candle, lit as she lifts, and whoever is having the birthday turns
// that old on the spot: a baby at one, himself in the middle, a long white beard at eleven.
// The card says how old they really are. Too few, too many: she can see it on his face,
// draw one more, or pinch one out. Then she blows, and he gets younger candle by candle.
// From the third telling, every other time, the card is empty: she says how old he is, by
// candles, and he stays that old for his party. Fourteen and up is so old he is a dinosaur.
import { clamp, ease, lerp, far, pop, tell, INKS, Patience, TAU } from './stage.js';
import { tongueFor } from './counting.js';

export const WHO = Object.freeze({
  bear: { ages: [[2, 'baby'], [6, 'self'], [10, 'grown'], [13, 'old'], [99, 'dino']], wants: [4, 6, 8, 10, 12], voice: 'giggle' },
  cat: { ages: [[2, 'baby'], [6, 'self'], [10, 'grown'], [13, 'old'], [99, 'dino']], wants: [3, 5, 7, 9, 11], voice: 'meow' },
  daddy: { ages: [[2, 'baby'], [6, 'boy'], [10, 'self'], [13, 'old'], [99, 'dino']], wants: [4, 6, 9, 10, 13], voice: 'hoho' },
});
export const MOST = 20;
/** Is it her turn to say how old? */
export const freeOn = visits => visits >= 2 && visits % 2 === 0;
/** How old that many candles makes them look. */
export const ageOf = (who, n) => n < 1 ? 'self' : WHO[who].ages.find(([top]) => n <= top)[1];
/** How old they are today. This is what she can get better at: counting out a number, a bigger one as the birthdays go by. */
export const wanted = (who, visits = 0) => { const n = WHO[who].wants, told = visits < 2 ? visits : Math.ceil((visits + 1) / 2); return n[told < n.length ? told : 2 + told % (n.length - 2)]; };
/** Pips fill in at first, then only stand there, then the number is on its own. */
export const cardStage = visits => visits < 2 ? 0 : visits < 4 ? 1 : 2;

const F = 'next/stories/', CAKE = { cy: .25, rx: .41, ry: .215 };   // the cake's flat top, in shares of its painting
export const FILES = { party: F + 'party', 'party-tall': F + 'party-tall', cake: F + 'cake', splat: F + 'cake-splat', hand: 'ui/hand', 'g-daddy': 'people/daddy/tickle', 'g-dada': 'people/dada/laughing', 'g-daddy2': 'people/daddy/lick', 'g-dada2': 'people/dada/tasting',
  ...Object.fromEntries(['bear', 'cat', 'daddy'].flatMap(w => ['self', 'baby', w === 'daddy' ? 'boy' : 'grown', 'old', 'dino', 'chomp'].map(a => [w + '-' + a, F + w + '-' + a]))) };

export default class Birthday {
  constructor({ now = null, times = {}, visits = 0, done = () => {}, earned = () => {}, changed = () => {}, tools = () => {} } = {}) {
    Object.assign(this, { times, visits, done, earned, changed, tools }); this.files = FILES;
    this.who = WHO[now?.who] ? now.who : null; this.free = freeOn(visits); this.want = this.who && !this.free ? now.want : 0; this.marks = (now?.marks || []).slice(0, MOST).map(m => ({ c: m.c, p: m.p.map(([x, y]) => [x / 1000, y / 1000]), at: -9999 }));
    this.phase = this.who ? 'candles' : 'choose'; this.dark = 0; this.fallen = []; this.puffs = []; this.patience = new Patience(5200, 9000);
  }
  // ------------------------------------------------------------------ the table
  layout(s) {
    this.s = s; const { w, h, tall } = s; this.table = h * (tall ? .62 : .64);
    this.seat = tall ? [w * .5, this.table + .01] : [w * .27, this.table + .01]; this.size = tall ? .56 : .5;
    this.cw = tall ? .74 : .70; const img = s.images.cake; this.ch = this.cw * (img ? img.height / img.width : .5);
    this.cx = tall ? w * .5 : w * .69; this.foot = h * (tall ? .965 : .975); this.topY = this.foot - this.ch * (1 - CAKE.cy); this.card = tall ? [w * .845, this.table - .14] : [w * .475, .24];
  }
  paintBack(b, s) { b.cover(s.tall ? 'party-tall' : 'party', s.W, s.H, 1); }
  toCake(p) { return [(p[0] - this.cx) / this.cw, (p[1] - this.topY) / this.cw]; }
  toPage(p) { return [this.cx + p[0] * this.cw, this.topY + p[1] * this.cw]; }
  start() { this.from = this.s.clock; if (this.phase === 'choose') { this.cakeAt = this.from - 9999; this.s.play('chime'); this.s.cue(500, () => this.s.say('story_party_who')); } else { this.wait(); this.arriveCake(0); } this.tools(); }
  arriveCake(ms = 420) { this.cakeAt = this.s.clock + ms; this.s.cue(ms + 380, () => { this.s.play('shop_thunk'); this.jolt = this.s.clock; }); }
  friends() { const { w, tall } = this.s; return ['bear', 'cat', 'daddy'].map((who, i) => ({ who, x: w * (tall ? [.2, .5, .8][i] : [.22, .5, .78][i]), y: this.table + .01 })); }

  // ------------------------------------------------------------------- her hand
  begin(p, hand) {
    if (this.phase === 'choose') return true;
    if (this.phase === 'blow') { this.blowAt(p); return true; }
    if (this.phase !== 'candles' || this.marks.length >= MOST) return false;
    hand.inking = true; return true;      // a tap pinches a flame; a line is always a candle
  }
  extend(p, hand) {
    if (this.phase === 'blow') { this.blowAt(p, hand.last); return; }
    if (this.phase === 'candles' && hand.inking && !hand.touched) { hand.touched = true; this.s.play('ink_touch'); }
  }
  cancel() { if (this.phase === 'candles') this.wait(); }
  lift(p, hand) {
    if (this.phase === 'choose') { this.choose(this.nearest(p)); return; }
    if (this.phase !== 'candles') return;
    this.stand(hand.points, INKS[this.marks.length % INKS.length]);
  }
  tap(p) {
    const s = this.s;
    if (this.phase === 'choose') { this.choose(this.nearest(p)); return; }
    if (this.phase === 'blow') { this.blowAt(p); return; }
    if (this.phase !== 'candles') { this.jolt = s.clock; return; }
    this.wait(); const lit = this.flameAt(p) || this.candleAt(p); if (lit && (this.free || this.marks.length > this.want)) { this.pinch(lit); return; }   // blown out by a tap only when there is one too many
    if (this.free && far(p, this.card) < .15) { this.settle(); return; }
    if (far(p, this.card) < .13) { this.cardJump = s.clock; this.speak(this.want); s.play('tap'); return; }
    if (far(p, [this.seat[0], this.seat[1] - this.size * .5]) < this.size * .5) { this.hop = s.clock; s.play(laughFor(this.who, WHO[this.who].voice)); return; }
    const c = this.toCake(p); if (this.marks.length < MOST && Math.abs(c[0]) < CAKE.rx + .04 && p[1] > this.topY - .30) { this.plant(c[0]); return; }
    this.patience.fumble(); this.jolt = s.clock; s.play('shop_wobble');
  }
  /** A tap on the cake is a candle too: a small straight one, there or in the nearest room beside the others. */
  plant(x) {
    const s = this.s, at = m => this.lowest(m.p)[0], free = k => !this.marks.some(m => Math.abs(at(m) - k) < .052); let to = clamp(x, -.37, .37); for (let i = 1; i < 32 && !free(to); i++) { const k = clamp(x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .055, -.38, .38); if (free(k)) to = k; }
    const row = this.marks.length % 3 * .035 - .02, [px, py] = this.toPage([to, row]); s.play('ink_touch'); this.stand([[px, py - .15], [px, py - .07], [px, py]], INKS[this.marks.length % INKS.length]);
  }
  nearest(p) { return this.friends().reduce((a, b) => Math.abs(b.x - p[0]) < Math.abs(a.x - p[0]) ? b : a).who; }
  choose(who) {
    if (this.phase !== 'choose') return; const s = this.s;
    this.who = who; this.want = this.free ? 0 : wanted(who, this.visits); this.phase = 'candles'; this.chosenAt = s.clock; this.fromX = this.friends().find(f => f.who === who).x;
    s.play('cheer'); this.slideAt = s.clock; s.cue(700, () => { s.play('shop_thunk'); this.jolt = s.clock; }); s.cue(1500, () => { this.cardJump = s.clock; s.play('unwrap'); });
    s.cue(1900, () => { if (this.want && this.phase === 'candles' && !this.marks.length) tell(s, 'story_candles_' + this.want, { character: this.who }); });
    s.cue(3400, () => { if (this.phase === 'candles' && !this.marks.length && !s.hand && this.visits < 2) this.help(true); }); this.changed(); this.tools();
  }

  // -------------------------------------------------------------------- candles
  wick(m) { return m.p.reduce((a, b) => b[1] < a[1] ? b : a); }
  /** One line, one candle. It drops until it stands on the cake; beside the cake it falls off the table. */
  stand(points, c) {
    const s = this.s, p = points.map(q => this.toCake(q)), low = this.lowest(p), { rx, ry } = CAKE, ratio = this.ch / this.cw, deep = ry * ratio;
    if (Math.abs(low[0]) > rx + .05 || low[1] > (1 - CAKE.cy) * ratio + .06) { this.fallen.push({ c, p, at: s.clock, turn: low[0] < 0 ? -1 : 1 }); s.play('ink_hint'); s.cue(420, () => { s.play('boing'); this.hop = s.clock; }); this.wait(); return; }
    const x = clamp(low[0], -rx, rx), room = deep * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)), want = clamp(low[1], -room, room), shift = want - low[1];
    const m = { c, p: p.map(([a, b]) => [a, b + shift]), at: s.clock, drop: -shift }; this.marks.push(m); this.count();
    s.play('shop_pick'); s.cue(clamp(Math.abs(shift) * 900, 60, 420), () => { m.lit = true; s.play('sparkle'); this.jolt = s.clock; });
  }
  lowest(points) { return points.reduce((a, b) => b[1] > a[1] ? b : a); }
  count(pinched = false) {
    const s = this.s, n = this.marks.length, age = ageOf(this.who, n), was = this.age || 'self'; this.age = age;
    if (age !== was) s.cue(pinched ? 60 : 320, () => { this.changeAt = s.clock; s.play(age === 'baby' ? 'baby_laugh' : age === 'dino' ? 'cub_roar' : age === 'old' ? laughFor(this.who, 'hoho') : age === 'grown' ? 'shop_hmm' : 'pop'); });
    s.cue(420, () => { if (this.phase === 'candles' && this.marks.length === n && n) this.speak(n); });
    this.changed(); this.tools(); this.wait();
  }
  /** This cake's language: settled by the number on the card, then kept for every candle. */
  speak(n) { this.s.number(n, this.tongue ||= tongueFor(this.free ? MOST : this.want, this.visits, this.s.recorded)); }
  /** Her number: she touches the card, and that is how old he is. */
  settle() { const s = this.s; this.cardJump = s.clock; if (!this.marks.length) { s.play('shop_wobble'); this.jolt = s.clock; return; } this.want = this.marks.length; this.stays = ageOf(this.who, this.want); s.play('market_stamp'); this.changed(); this.right(); }
  wait() { this.quietAt = this.s.clock; }
  flameAt(p) { return this.marks.find(m => { const q = this.toPage(this.wick(m)); return far(p, [q[0], q[1] - .02]) < .045; }) || null; }
  candleAt(p) { return this.marks.find(m => m.p.some(q => far(this.toPage(q), p) < .03)) || null; }
  pinch(m) { if (!m) return; const s = this.s, [x, y] = this.toPage(this.wick(m)); this.marks = this.marks.filter(q => q !== m); this.puffs.push({ x, y, at: s.clock }); this.fallen.push({ c: m.c, p: m.p, at: s.clock, turn: 1, up: true }); s.play('ink_undo'); this.count(true); }
  undo() { if (this.phase !== 'candles' || !this.marks.length) return false; this.pinch(this.marks.at(-1)); return true; }
  canUndo() { return this.phase === 'candles' && !!this.marks.length; }

  /** The right number, and she has stopped: that is who he is. */
  right() {
    const s = this.s; this.phase = 'yes'; this.tools(); this.hop = s.clock; this.cheerAt = s.clock; s.play('ink_done'); s.play('cheer');
    s.cue(1500, () => { this.darkTo = .62; s.play('chime'); }); s.cue(2200, () => { this.phase = 'blow'; this.tools(); }); s.cue(2600, () => { if (this.phase === 'blow') tell(s, 'story_blow'); }); if (this.visits < 2) s.cue(3300, () => { if (this.phase === 'blow' && !s.hand && !this.marks.some(m => m.out)) this.help(); });
  }
  blowAt(p, from = null) {
    if (this.phase !== 'blow') return; const s = this.s;
    for (const m of this.marks) {
      if (m.out) continue; const q = this.toPage(this.wick(m)), at = [q[0], q[1] - .02];
      if (Math.min(far(p, at), from ? segment(at, from, p) : 9) >= .06) continue;
      m.out = s.clock; this.puffs.push({ x: at[0], y: at[1], at: s.clock }); s.play('steam');
      const left = this.marks.filter(k => !k.out).length, age = left ? ageOf(this.who, left) : 'baby'; if (age !== this.age) { this.age = age; this.changeAt = s.clock; s.play('pop'); }
    }
    if (this.marks.every(m => m.out)) this.lastOne();
  }
  lastOne() {
    const s = this.s;
    if (!this.tricked) { // one of them was only pretending
      this.tricked = true; this.phase = 'trick'; const m = this.marks[Math.floor(this.marks.length / 2)];
      s.cue(900, () => { m.out = 0; m.at = s.clock; m.big = true; this.phase = 'blow'; s.play('giggle'); s.play('sparkle'); }); return;
    }
    if (this.marks.length && this.phase !== 'blow') return;
    this.phase = 'party'; this.earned(this.told()); this.tools(); s.cue(250, () => { this.breath = s.clock; s.play('mandir_sniff'); }); s.cue(1250, () => { s.play('whoosh'); this.darkTo = 1; }); s.cue(1750, () => s.play('squeak')); s.cue(2300, () => s.play('shop_plop'));
    s.cue(3000, () => { this.darkTo = 0; this.guestAt = s.clock; this.age = this.stays || 'self'; this.changeAt = s.clock; s.play('market_joke'); if (this.free) this.stunt(); }); s.cue(3700, () => s.play(laughFor(this.who)));
    s.cue(5600, () => { this.guestAgain = s.clock; s.play('munch'); }); s.cue(this.stays === 'dino' ? 8600 : 6900, () => { this.phase = 'end'; this.done(this.told()); });
  }

  told() { return { who: this.who, want: this.want, ...(this.stays ? { stays: this.stays } : {}), marks: this.state().marks }; }
  /** What somebody that old does at a party. */
  stunt() {
    const s = this.s, go = (ms, name, fn) => s.cue(ms, () => { this.act = { name, at: s.clock }; fn(); });
    if (this.stays === 'dino') { s.cue(700, () => s.play('cub_roar')); go(3500, 'chomp', () => { s.play('chomp'); s.cue(260, () => { this.eaten = s.clock; s.play('crunch'); }); }); go(5000, 'burp', () => { s.play('cookie_burp'); s.cue(500, () => s.play('giggle')); }); }
    else if (this.stays === 'baby') { go(700, 'cake', () => { s.play('shop_plop'); s.cue(500, () => s.play('baby_laugh')); }); }
    else if (this.stays === 'old') { go(1500, 'nap', () => s.play('pillow_snore')); go(3300, 'wake', () => { s.play('boing'); s.cue(200, () => s.play(laughFor(this.who, 'hoho'))); }); }
    else go(900, 'hop', () => s.play(this.stays === 'self' ? 'cheer' : 'shop_hmm'));
  }

  update(dt) {
    const s = this.s; if (this.darkTo !== undefined) this.dark += (this.darkTo - this.dark) * (1 - Math.exp(-dt / 170));
    this.fallen = this.fallen.filter(f => s.clock - f.at < 1300); this.puffs = this.puffs.filter(f => s.clock - f.at < 900);
    if (this.phase === 'candles' && this.free && this.marks.length && this.patience.shown > 1 && this.patience.quiet > 6000 && !s.hand) { this.settle(); return; }
    if (this.phase === 'candles' && !this.free && this.marks.length === this.want && !s.hand && this.quietAt && s.clock - this.quietAt > (s.calm ? 900 : 1500)) { this.right(); return; }
    if (this.patience.tick(dt, this.phase + ':' + this.marks.length + ':' + this.marks.filter(m => m.out).length, !!s.hand || !['candles', 'blow', 'choose'].includes(this.phase))) this.help();
  }
  /** Where the next one could stand. */
  get nextX() { const n = Math.max(this.want, 1), at = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * Math.min(.15, .72 / n)), has = this.marks.map(m => this.lowest(m.p)[0]), gap = x => Math.min(9, ...has.map(k => Math.abs(k - x))); return this.cx + (at.find(x => gap(x) > .045) ?? at.reduce((a, b) => gap(b) > gap(a) ? b : a)) * this.cw; }
  help(now = false) {
    const s = this.s, second = now || this.patience.shown > 1;
    if (this.phase === 'choose') { const f = this.friends()[1]; s.point({ tap: [f.x, f.y - .2] }); return; }
    if (this.phase === 'blow') { const y = this.topY - .2; s.point({ road: [[this.cx - .28, y], [this.cx, y - .02], [this.cx + .28, y]] }); return; }
    this.cardJump = s.clock; if (this.free && this.marks.length) { s.point({ tap: this.card }); return; } if (this.free) { s.point({ road: [[this.cx, this.topY - .2], [this.cx, this.topY - .1], [this.cx, this.topY]] }); return; } if (!second) { this.speak(this.want); return; }
    if (this.marks.length > this.want) { const q = this.toPage(this.wick(this.marks.at(-1))); s.point({ tap: [q[0], q[1] - .02] }); } else { const x = this.nextX; s.point({ road: [[x, this.topY - .2], [x, this.topY - .1], [x, this.topY]] }); }
  }
  state() { return this.who ? { who: this.who, want: this.want, marks: this.marks.map(m => ({ c: m.c, p: m.p.map(([x, y]) => [Math.round(x * 1000), Math.round(y * 1000)]) })) } : null; }

  // -------------------------------------------------------------------- painting
  // Same width in every painting, so a crown or a bonnet never makes the head jump in size.
  bust(b, who, age, x, y, h, o = {}) {
    const w = h * .72 * (age === 'self' ? 1.02 : 1), put = b.put(who + '-' + age, x, y, { w, ...o }); if (age !== 'self' || !put || who !== this.who || !this.want) return;
    const { ctx } = b, S = this.s.S, [u, v] = { bear: [-.018, .858], cat: [-.022, .86], daddy: [-.03, .865] }[who]; ctx.save(); ctx.fillStyle = '#d8443a'; ctx.font = `800 ${S * w * (this.want > 9 ? .115 : .15)}px ui-rounded, Nunito, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(this.want), (x + u * put.w) * S, (y - v * put.h * (o.sy || 1)) * S); ctx.restore();
  }
  paint(b, t) {
    const s = this.s, { ctx } = b, S = s.S, wob = s.calm ? 0 : Math.sin(t / 430) * .008;
    // Behind the table: whoever is there is cut off where it starts.
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, s.W, (this.table + .012) * S); ctx.clip();
    const gone = this.chosenAt ? clamp((t - this.chosenAt) / 600) : 0;
    if (this.phase === 'choose' || (this.chosenAt && gone < 1)) for (const [i, f] of this.friends().entries()) { if (this.phase !== 'choose' && f.who === this.who) continue; const up = s.calm ? 0 : Math.max(0, Math.sin(t / 520 + i * 2)) * .03, rise = pop((t - this.from - i * 160) / 480); this.bust(b, f.who, 'self', f.x, f.y + .5 * (1 - rise) + .6 * ease(gone) - up, s.tall ? .44 : .42); }
    if (this.who) {
      const move = this.chosenAt ? ease((t - this.chosenAt) / 700) : 1, x = lerp(this.fromX ?? this.seat[0], this.seat[0], move), age = this.age || ageOf(this.who, this.phase === 'candles' ? this.marks.length : 0);
      const c = this.changeAt ? clamp((t - this.changeAt) / 420) : 1, hop = this.hop ? clamp((t - this.hop) / 460) : 1, happy = this.cheerAt && !['party', 'end'].includes(this.phase) ? Math.abs(Math.sin((t - this.cheerAt) / 190)) * .035 : 0, breath = this.breath && t - this.breath < 1100 ? Math.sin(clamp((t - this.breath) / 1100) * Math.PI) * .16 : 0, sq = c < 1 ? Math.sin(Math.PI * c) : 0;
      const act = this.act, aq = act ? clamp((t - act.at) / (act.name === 'chomp' ? 900 : act.name === 'nap' ? 1800 : 600)) : 1, bite = act?.name === 'chomp' ? Math.sin(Math.PI * clamp(aq * 1.1)) : 0, nap = act?.name === 'nap' ? ease(aq * 4) : 0, up = act && ['hop', 'wake', 'burp'].includes(act.name) && aq < 1 ? .06 * Math.sin(Math.PI * aq) : 0, face = act?.name === 'chomp' && aq > .1 && aq < .75 ? 'chomp' : age, reach = this.guestAt ? this.cx + (s.tall ? .22 : 0) - x : 0;
      this.bust(b, this.who, face, x + bite * reach * .62, this.seat[1] - up - bite * .16 + nap * .05 - (hop < 1 ? .06 * Math.sin(Math.PI * hop) : 0) - (s.calm ? 0 : happy), lerp(s.tall ? .44 : .42, this.size, move) * (1 + breath), { sy: 1 + wob - .22 * sq, sx: 1 + .16 * sq + breath * .6 });
      if (c < 1) b.puff(x, this.seat[1] - this.size * .62, .2, c, '255,244,214');
    }
    if (leaves(this)) this.leftovers(b, t); if (this.guestAt) this.guest(b, t);
    ctx.restore();
    // The cake is on the table while she is asked who it is for, and goes to whoever she says.
    if (!this.guestAt) this.cake(b, t); if (this.who && this.phase !== 'choose') this.paintCard(b, t);
    if (this.dark > .01) this.night(b, t);
    for (const f of this.puffs) { const k = (t - f.at) / 900; for (let i = 0; i < 3; i++) b.dot(f.x + Math.sin(k * 7 + i * 2) * .014, f.y - k * .12 - i * .014, .012 * (1 - k) + .003, `rgba(236,232,240,${.7 * (1 - k)})`); }
  }
  cake(b, t) {
    const s = this.s, k = this.cakeAt === undefined ? 1 : clamp((t - this.cakeAt) / 420); if (k <= 0) return;
    const slide = (1 - ease(k)) * (s.w - this.cx + this.cw) + (this.who && !this.slideAt ? 0 : (1 - ease((t - (this.slideAt ?? t)) / 700)) * (s.w * .5 - this.cx)), j = this.jolt ? clamp((t - this.jolt) / 420) : 1, sq = j < 1 && !s.calm ? Math.sin(j * Math.PI * 2) * .05 * (1 - j) : 0;
    b.put('cake', this.cx + slide, this.foot, { w: this.cw, sy: 1 + sq, sx: 1 - sq * .6 });
    if (k < 1) return; const list = [...this.marks].sort((m, n) => this.lowest(m.p)[1] - this.lowest(n.p)[1]);
    const spare = this.spares(); for (const m of list) this.candle(b, m, t, spare.includes(m) ? this.lean(t) : 0);
    for (const f of this.fallen) { const q = (t - f.at) / 1000, low = this.lowest(f.p); b.ink(f.p, f.c, .021, { map: p => { const a = q * 3 * f.turn, x = p[0] - low[0], y = p[1] - low[1]; return this.toPage([low[0] + x * Math.cos(a) - y * Math.sin(a) + f.turn * q * .35, low[1] + x * Math.sin(a) + y * Math.cos(a) - (f.up ? 1.1 : .25) * q + 2.2 * q * q]); }, alpha: clamp(2.4 - q * 2) }); }
    if (this.phase === 'candles' && this.visits < 2 && !this.free && this.marks.length < this.want && !s.hand && !(this.chosenAt && t - this.chosenAt < 2400)) { const { ctx } = b, S = s.S, x = this.nextX, beat = s.calm ? 1 : .75 + .25 * Math.sin(t / 260); ctx.save(); ctx.globalAlpha = beat; ctx.lineCap = 'round'; for (const [c, w] of [['#4b2c25', .030], ['#fffaf0', .021]]) { ctx.strokeStyle = c; ctx.lineWidth = w * S; ctx.beginPath(); ctx.moveTo(x * S, this.topY * S); ctx.lineTo(x * S, (this.topY - .14) * S); ctx.stroke(); } ctx.setLineDash([S * .012, S * .020]); ctx.strokeStyle = INKS[this.marks.length % INKS.length]; ctx.lineWidth = S * .012; ctx.stroke(); ctx.restore(); }
    const hand = s.hand; if (this.phase === 'candles' && hand?.inking && hand.moved > .012) b.ink(hand.points, INKS[this.marks.length % INKS.length], .021);
  }
  /** The ones past the number on the card, the last ones she drew. */
  spares() { return this.phase === 'candles' && !this.free && this.want ? this.marks.slice(this.want) : []; }
  lean(t) { const k = (t % 1900) / 1900; return this.s.calm ? .10 : k < .5 ? Math.sin(k * 2 * TAU * 2) * .17 * (1 - k * 2) + .05 : .05; }
  candle(b, m, t, lean = 0) {
    const k = m.drop ? clamp((t - m.at) / clamp(Math.abs(m.drop) * 900, 60, 420)) : 1, lift = (m.drop || 0) * (1 - k * k); b.ink(m.p, m.c, .021, { map: p => { const q = this.tip(m, p, lean); return this.toPage([q[0], q[1] + lift]); } });
    if (!m.out && (m.lit || m.at < 0) && k >= 1) this.flame(b, m, t, lean);
  }
  tip(m, p, a) { if (!a) return p; const o = this.lowest(m.p), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * Math.cos(a) - y * Math.sin(a), o[1] + x * Math.sin(a) + y * Math.cos(a)]; }
  flame(b, m, t, lean = 0) {
    const [x, y] = this.toPage(this.tip(m, this.wick(m), lean)), s = this.s, big = m.big ? 1.6 : 1, f = s.calm ? 0 : Math.sin(t / 90 + x * 40) * .1, h = .05 * big * pop((t - m.at - 60) / 260), { ctx } = b, S = s.S, X = x * S, Y = (y - .008) * S; if (h <= 0) return;
    const g = ctx.createRadialGradient(X, Y - h * S * .4, 0, X, Y - h * S * .4, h * S * 1.7); g.addColorStop(0, 'rgba(255,214,110,.55)'); g.addColorStop(1, 'rgba(255,214,110,0)'); ctx.fillStyle = g; ctx.fillRect(X - h * S * 2, Y - h * S * 2.4, h * S * 4, h * S * 4);
    for (const [q, c] of [[1, '#f4792b'], [.7, '#ffc93d'], [.36, '#fff6cf']]) { ctx.beginPath(); ctx.moveTo(X + f * h * S * q, Y - h * S * q); ctx.bezierCurveTo(X + h * S * .5 * q, Y - h * S * .4 * q, X + h * S * .34 * q, Y, X, Y); ctx.bezierCurveTo(X - h * S * .34 * q, Y, X - h * S * .5 * q, Y - h * S * .4 * q, X + f * h * S * q, Y - h * S * q); ctx.fillStyle = c; ctx.fill(); }
  }
  paintCard(b, t) {
    const s = this.s, at = this.chosenAt ? clamp((t - this.chosenAt - 1400) / 400) : 1; if (at <= 0 || this.phase === 'party' || this.phase === 'end') return;
    const j = this.cardJump ? clamp((t - this.cardJump) / 520) : 1, { ctx } = b, S = s.S, [x, y] = this.card, n = this.marks.filter(m => !m.out).length, stage = this.free ? 2 : cardStage(this.visits), good = this.free ? !!this.want : n === this.want, shown = this.want || (this.free ? this.marks.length : 0), w = .125, k = pop(at);
    ctx.save(); ctx.translate(x * S, y * S); ctx.rotate((j < 1 && !s.calm ? Math.sin(j * TAU * 2) * .12 * (1 - j) : 0) - .04); ctx.scale(k, k);
    ctx.fillStyle = good ? '#e8f7d8' : '#fffaf0'; ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = S * .007; card(ctx, -w * S, -w * S, w * 2 * S, w * 2.1 * S, S * .03); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d8443a'; ctx.font = `800 ${S * (stage > 1 ? .19 : .155)}px ui-rounded, Nunito, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (shown) ctx.fillText(String(shown), 0, S * (stage > 1 ? .01 : -.035)); else { ctx.setLineDash([S * .014, S * .014]); ctx.strokeStyle = 'rgba(216,68,58,.55)'; ctx.lineWidth = S * .006; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(0, S * .01, S * .06, S * .08, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    if (stage < 2) { const per = this.want > 10 ? 10 : 5, rows = Math.ceil(this.want / per), gap = per === 10 ? .021 : .036, r = per === 10 ? .0085 : .012; for (let i = 0; i < this.want; i++) { const row = Math.floor(i / per), inRow = Math.min(per, this.want - row * per); ctx.beginPath(); ctx.arc((i % per - (inRow - 1) / 2) * gap * S, (.068 + row * .031 - (rows - 1) * .008) * S, r * S, 0, TAU); ctx.fillStyle = stage === 0 && i < n ? '#f4792b' : '#ead9bd'; ctx.fill(); ctx.lineWidth = S * .003; ctx.stroke(); } }
    // One too many has no place on the card. It hangs off the edge, swinging, until a candle goes.
    const spare = this.spares().length; if (spare && this.want) { const show = Math.min(5, spare), swing = this.lean(t) * 2.2; for (let i = 0; i < show; i++) { const X = (i - (show - 1) / 2) * .052, a = swing + (i % 2 ? -.05 : .05); ctx.save(); ctx.translate(X * S, w * 1.08 * S); ctx.rotate(a); ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = S * .004; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, .034 * S); ctx.stroke(); ctx.beginPath(); ctx.arc(0, .060 * S, .027 * S, 0, TAU); ctx.fillStyle = '#e0413a'; ctx.fill(); ctx.lineWidth = S * .005; ctx.stroke(); ctx.restore(); } }
    ctx.restore();
  }
  night(b, t) {
    const { ctx } = b, s = this.s; ctx.save(); ctx.fillStyle = `rgba(28,16,58,${Math.min(1, this.dark)})`; ctx.fillRect(0, 0, s.W, s.H); ctx.restore();
    if (this.dark > .85 || this.guestAt) return; const lit = this.marks.filter(m => !m.out);
    if (lit.length) { const S = s.S, x = this.cx * S, y = (this.topY - .12) * S, r = (.3 + .05 * Math.min(8, lit.length)) * S * (s.calm ? 1 : 1 + Math.sin(t / 140) * .02), q = ctx.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,190,90,.36)'); q.addColorStop(1, 'rgba(255,190,90,0)'); ctx.fillStyle = q; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
    for (const m of this.marks) this.candle(b, m, t);
  }
  /** Cake on the baby, a z over grandfather, one candle back from the dinosaur. */
  leftovers(b, t) {
    const s = this.s, a = this.act, q = t - a.at, [x, y] = this.seat, { ctx } = b, S = s.S;
    if (a.name === 'cake') b.put('splat', x, y - this.size * .30, { w: .26 * pop(q / 260), v: .5, angle: Math.sin(t / 300) * .03 });
    if (a.name === 'nap') for (let i = 0; i < 3; i++) { const k = (q / 1500 + i / 3) % 1, z = .016 + .018 * k, X = x + .16 + k * .12, Y = y - this.size * .8 - k * .16; ctx.save(); ctx.globalAlpha = Math.min(1, k * 6, (1 - k) * 3); ctx.lineCap = ctx.lineJoin = 'round'; for (const [c, w] of [['#4b2c25', .014], ['#fff6cf', .007]]) { ctx.strokeStyle = c; ctx.lineWidth = w * S; ctx.beginPath(); ctx.moveTo((X - z) * S, (Y - z) * S); ctx.lineTo((X + z) * S, (Y - z) * S); ctx.lineTo((X - z) * S, (Y + z) * S); ctx.lineTo((X + z) * S, (Y + z) * S); ctx.stroke(); } ctx.restore(); }
  }
  /** Somebody was under the table. He is wearing the cake, with every one of her candles. */
  guest(b, t) {
    const s = this.s, who = this.who === 'daddy' ? 'dada' : 'daddy', k = pop((t - this.guestAt) / 520), again = this.guestAgain ? clamp((t - this.guestAgain) / 400) : 1, x = this.cx + (s.tall ? .22 : 0), h = .72, y = this.table + .30 + .5 * (1 - k), top = y - h * .955, shake = s.calm ? 0 : Math.sin(t / 60) * .012 * Math.max(0, 1 - (t - this.guestAt) / 1200);
    b.put('g-' + who + (this.guestAgain ? '2' : ''), x, y, { h, angle: shake });
    if (!this.eaten) this.hat(b, x, top + (this.guestAgain ? .055 : .03) - (again < 1 ? .05 * Math.sin(Math.PI * again) : 0), .3, shake);
    // One candle was not to his taste. It comes back, and lands where the cake was.
    else if (this.act?.name === 'burp' && this.marks.length) { const m = this.marks.at(-1), low = this.lowest(m.p), k = clamp((t - this.act.at) / 620), sx = lerp(this.seat[0], x, k), sy = lerp(this.seat[1] - this.size * .4, top + .05, k) - .22 * Math.sin(Math.PI * k); b.ink(m.p, m.c, .018, { map: p => { const a = k * TAU, u = (p[0] - low[0]) * .6, v = (p[1] - low[1]) * .6; return [sx + u * Math.cos(a) - v * Math.sin(a), sy + u * Math.sin(a) + v * Math.cos(a)]; } }); }
  }
  hat(b, x, y, w, angle) {
    const map = p => { const q = [p[0] * w * 1.15, p[1] * w * 1.15 - w * .3]; return [x + q[0] * Math.cos(angle) - q[1] * Math.sin(angle), y + q[0] * Math.sin(angle) + q[1] * Math.cos(angle)]; };
    b.put('splat', x, y, { w, v: .72, angle }); for (const m of this.marks) b.ink(m.p, m.c, .011, { map });
  }
}
export function card(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function segment(p, a, b) { const d = [b[0] - a[0], b[1] - a[1]], n = d[0] ** 2 + d[1] ** 2, k = n ? clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / n) : 0; return far(p, [a[0] + d[0] * k, a[1] + d[1] * k]); }
const leaves = o => o.guestAt && (o.act?.name === 'cake' || o.act?.name === 'nap');
