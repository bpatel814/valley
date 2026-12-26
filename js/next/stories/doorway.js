// doorway.js - the doorway gag, hers and Daddy's. He strolls past the open door. Then past it
// backwards. Then spinning. Then it goes quiet, the door shuts, and his head comes out at
// different heights, and how high is hers to say: something good hangs on a string in front of
// the door, she knocks, a flower lights up the door frame for every knock, and out he pops, as
// high as she knocked. Just right and he gets it. Too few and he reaches for it, and she goes on
// from there. Too many and he looks down at it, and she starts again.
// What she gets better at: counting out a number and stopping. First to 5, then the flowers stay
// dark until he is out, then to 8, then to 10.
// Every third telling he waits in the doorway and it is up to her: he walks along whatever she
// draws on the wall, and his head comes out of the hole nearest its end.
import { laughFor } from '../../audio/room-sounds.js';
import { clamp, ease, lerp, far, pop, tell, INKS, Patience, TAU } from './stage.js';
import { walkOn, nearestHole } from './walkon.js';
import { tongueFor } from './counting.js';

const F = 'next/stories/', P = 'people/';
export const FILES = { yard: 'next/fire/yard', 'yard-tall': 'next/fire/yard-tall', hall: F + 'hall', 'hall-tall': F + 'hall-tall', leaf: F + 'leaf', hand: 'ui/hand', walk0: F + 'walk-a', walk1: F + 'walk-b', behind: F + 'walk-back', front: P + 'daddy/tada', boo: P + 'daddy/brows', cow: P + 'daddy/cow', duck: P + 'daddy/duck',
  reach: F + 'door-reach', bite: F + 'door-bite', munch: F + 'door-munch', whoops: F + 'door-whoops', lick: F + 'door-lick', thief: F + 'door-cat', marigold: 'next/fire/marigold',
  ladoo: 'next/fire/ladoo', cookie: 'next/shop/cookie', banana: 'next/shop/banana', strawberry: 'next/shop/strawberry', mango: 'next/shop/mango', apple: 'next/shop/apple', sock: 'next/fire/sock', spider: 'hide/squishy_spider_idle',
  lean: F + 'pop-lean', flip: F + 'pop-flip', eyes: F + 'pop-eyes', tongue: F + 'pop-tongue', cheeks: F + 'pop-cheeks', caught: F + 'pop-caught',
  dada: P + 'dada/gallop', ba: P + 'ba/purse', mama: P + 'mama/trumpet', veer: P + 'veer/chasing', cat: 'gags/chellar-trot', 'dada-look': P + 'dada/looking', 'mama-look': P + 'mama/crosseyed', 'cat-look': 'riverlight/cat-peek' };
/** Where the holes in the wall are, in shares of each painting: x0, y0, x1, y1. The wall is
 *  hung the other way round, so the porthole is clear of the way home. */
export const HOLES = Object.freeze({
  hall: { door: [.357, .152, .635, .876], port: [.078, .125, .256, .392], window: [.747, .375, .931, .626], flap: [.104, .66, .235, .876] },
  'hall-tall': { door: [.265, .331, .735, .879], port: [.105, .094, .372, .274], window: [.59, .109, .88, .243], flap: [.043, .745, .181, .879] },
});
/** The painted band along the top of the upright one is left off, so the holes get the room; and a plain bit of wall, to go on with. */
const BAND = { hall: 0, 'hall-tall': .052 }, PLAIN = { hall: [.665, .12, .06, .16], 'hall-tall': [.445, .075, .07, .15] };
/** The passes, in the order that makes it funny. */
export const passesFor = () => ['walk', 'back', 'spin'];
/** Who tries to copy him this time. Nobody, the first time. */
export const copycat = visits => [null, 'dada', 'cat', 'ba'][visits % 4];
export const RIDES = 3;
/** How high she can knock, and whether the flowers light up while she does. Dark ones light up
 *  when he is out: until then she counts for herself. */
export const STEPS = Object.freeze([{ top: 5, lit: true }, { top: 5, lit: false }, { top: 8, lit: true }, { top: 8, lit: false }, { top: 10, lit: true }, { top: 10, lit: false }]), TREATS = 5, SLIPS = 1;
const GOOD = ['ladoo', 'cookie', 'strawberry', 'banana', 'apple', 'mango'], SILLY = ['sock', 'spider'], GOES = ['walk', 'back', 'spin', 'cow', 'duck'];
/** What hangs there, one after the other, and how high. Once the kitten is quicker than he is. The last one is a trick on him. */
export function treatsFor(level, visits) {
  const { top } = STEPS[level], by = { 5: 2, 8: 3, 10: 3 }[top], thief = 1 + (visits + 2) % 3;
  return Array.from({ length: TREATS }, (_, i) => ({ id: i === TREATS - 1 ? SILLY[visits % SILLY.length] : GOOD[(visits * 2 + i) % GOOD.length], high: visits ? 1 + (visits * 2 + 1 + i * by) % top : [2, 3, 1, 5, 4][i], who: i === thief ? 'cat' : 'daddy' }));
}
/** Nearly all of them at the first try, and the next telling asks more. Pages without it are from before there were knocks. */
export const levelAfter = (last, visits) => !visits || !Number.isFinite(last?.high) ? 0 : clamp(last.high + ((last.slips || 0) <= SLIPS ? 1 : 0), 0, STEPS.length - 1);
/** Is this one of the days when she says how he goes? */
export const hersOn = visits => visits % 3 === 2;

/** The paintings of him leaning round the door frame, all to one scale: how wide each one is, and how far down
 *  it his mouth is. That is what comes to the height she knocked. */
const AT = { reach: [.918, .556], bite: [.626, .589], munch: [.723, .505], whoops: [.628, .614], lick: [.872, .588], thief: [.73, .594] }, MOUTH = .309, HAND = .5;   // his mouth from the edge of the frame; his hand above his mouth

export default class Doorway {
  constructor({ now = null, visits = 0, last = null, done = () => {}, earned = () => {}, changed = () => {} } = {}) {
    Object.assign(this, { visits, done, earned, changed }); this.files = FILES; this.passes = passesFor(); this.copy = copycat(visits); this.hers = hersOn(visits);
    this.level = levelAfter(last, visits); this.step_ = STEPS[this.level]; this.treats = treatsFor(this.level, visits); this.slips = clamp(now?.slips || 0, 0, 99); this.fed = clamp(now?.fed || 0, 0, TREATS - 1); this.n = 0; this.is = ''; this.isAt = 0; this.peeks = {};
    this.rides = this.hers ? (now?.marks || []).slice(0, RIDES - 1).map(m => ({ c: m.c, line: m.p.map(([x, y]) => [x / 1000, y / 1000]) })) : []; this.riders = [];
    this.pass = clamp(now?.pass || 0, 0, this.passes.length); this.phase = this.pass >= this.passes.length ? this.hers ? 'hers' : 'knocks' : 'passes'; if (this.phase === 'hers') this.homeAt = 0;
    this.open = 0; this.want = 0; this.actors = []; this.stars = []; this.dust = []; this.patience = new Patience(3800, 7000);
  }
  layout(s) {
    this.s = s; const key = this.key = s.w / s.h < 1.36 ? 'hall-tall' : 'hall', tall = key !== 'hall', img = s.images[key], iw = img?.width || (tall ? 1024 : 1536), ih = img?.height || (tall ? 1536 : 1024),
      k = Math.min(s.W / (iw * .94), s.H / (ih * (1 - BAND[key]))), ox = (s.W - iw * k) / 2, oy = s.H - ih * k;
    this.wall = [ox / s.S, oy / s.S, iw * k / s.S, ih * k / s.S]; this.holes = Object.fromEntries(Object.entries(HOLES[key]).map(([id, [a, y0, c, y1]]) => [id, [1 - c, y0, 1 - a, y1]]).map(([id, r]) => [id, [this.wall[0] + r[0] * this.wall[2], this.wall[1] + r[1] * this.wall[3], this.wall[0] + r[2] * this.wall[2], this.wall[1] + r[3] * this.wall[3]]]));
    const d = this.holes.door; this.dw = d[2] - d[0]; this.dh = d[3] - d[1]; this.tall = this.dh * .84;
    this.hang(img, k, ox, oy); for (const q of this.rides) q.walk = this.walk(q.line); if (this.ride) this.ride.walk = this.ride.q.walk;
  }
  /** Every hole is on the screen, whatever its shape: the wall goes on, plain, past its painted edges. */
  hang(img, k, ox, oy) {
    this.sheet = null; if (!img || typeof document === 'undefined') return; const { s } = this, r = Math.min(2, s.ratio || 1), c = this.sheet = document.createElement('canvas'), W = c.width = Math.round(s.W * r), H = c.height = Math.round(s.H * r), g = c.getContext('2d'), z = k * r, X = Math.round(ox * r), Y = Math.round(oy * r), top = Math.round(img.height * BAND[this.key]), w = Math.round(img.width * z), y0 = Math.round(Y + top * z);
    g.translate(W, 0); g.scale(-1, 1); const x0 = W - X - w, wide = 14, rows = [[top, img.height - top, y0, H - y0]];
    if (y0 > 0) { const [a, c, e, f] = PLAIN[this.key]; g.drawImage(img, a * img.width, c * img.height, e * img.width, f * img.height, 0, 0, W, y0 + 2); }
    for (const [sy, sh, dy, dh] of rows) { g.drawImage(img, 0, sy, img.width, sh, x0, dy, w, dh); if (x0 > 0) g.drawImage(img, 0, sy, wide, sh, 0, dy, x0 + 1, dh); if (x0 + w < W) g.drawImage(img, img.width - wide, sy, wide, sh, x0 + w - 1, dy, W - x0 - w + 1, dh); }
    // The painted band goes on too, folded back, instead of being pulled into stripes.
    if (!top && x0 > 0) { const bh = img.height * .079, n = Math.min(img.width, x0 / z), m = Math.min(img.width, (W - x0 - w) / z), fold = (sx, sw, at) => { g.save(); g.translate(at, y0); g.scale(-1, 1); g.drawImage(img, sx, 0, sw, bh, 0, 0, sw * z, bh * z); g.restore(); }; fold(0, n, x0); if (m > 0) fold(img.width - m, m, x0 + w + m * z); }
  }
  /** Her lines are kept in shares of the screen, so they are the same walk either way up. */
  walk(line) { return walkOn(line.map(([x, y]) => [x * this.s.w, y * this.s.h])); }
  paintBack(b, s) { b.cover(s.tall ? 'yard-tall' : 'yard', s.W, s.H, .3); }
  start() {
    const s = this.s, d = this.holes.door; this.tongue = tongueFor(this.step_.top, this.visits, s.recorded); this.waitAt = s.clock + 700; if (this.phase === 'knocks') { s.cue(700, () => this.offer()); return; }
    s.cue(500, () => this.calls()); s.cue(1300, () => { if (this.want < .5) tell(s, 'story_door_open'); }); if (!this.visits) s.cue(2600, () => { if (this.want < .5 && !s.hand) s.point({ tap: [(d[0] + d[2]) / 2, d[1] + this.dh * .55] }); });
  }
  /** He knocks from his side, and laughs. */
  calls() { const s = this.s; if (this.want > .5) return; this.knockAt = s.clock; s.play('knock'); s.cue(420, () => { if (this.want < .5) s.play('laugh_daddy'); }); }
  get isOpen() { return this.open > .72; }

  // --------------------------------------------------------------- the door is hers
  onDoor(p) { const d = this.holes.door; return p[1] > d[1] - .03 && p[1] < d[3] + .06 && p[0] > d[0] - .06 && p[0] < d[2] + .06; }
  onLeaf(p) { const d = this.holes.door, edge = d[0] + this.dw * Math.max(.22, 1 - this.open); return this.onDoor(p) && p[0] < edge + .05; }
  begin(p, hand) {
    if (this.phase === 'hers') { if (!this.ride && this.rides.length < RIDES) { hand.inking = true; this.s.play('ink_touch'); } return true; }
    if (this.phase === 'knocks' && (this.onFlower(p, hand) || this.onDoor(p) && this.knock(p, hand)) || this.poke(p) || this.whoIsIn(p)) { hand.used = true; return true; }
    hand.door = this.phase === 'passes' && this.onLeaf(p); hand.was = this.want; return true;
  }
  extend(p, hand) { if (!hand.door || hand.used) return; this.pull = clamp(hand.was + (hand.from[0] - p[0]) / this.dw); this.want = this.pull; if (!hand.creak && hand.moved > .05) { hand.creak = true; this.s.play('door'); } }
  lift(_p, hand) { if (hand.inking) { this.setOff(hand.points); return; } if (hand.door && !hand.used) this.swing(Math.abs(this.pull - hand.was) > .2 ? hand.was < .5 : hand.was >= .5); this.pull = undefined; }
  cancel() { this.pull = undefined; this.want = Math.round(this.want); }
  tap(p, hand) {
    const s = this.s; if (this.phase === 'hers') { if (!this.poke(p)) { this.jumpAt = s.clock; s.play('laugh_daddy'); this.patience.fumble(); } return; } if (hand.used || this.phase === 'end' || this.phase === 'finale') return;
    // The door shuts by its own edge. A tap on the empty doorway is asking for him: he comes at once.
    if (this.phase === 'passes' && this.onLeaf(p)) { this.swing(this.want < .5); return; }
    if (this.phase === 'passes' && this.isOpen && !this.actors.length) this.waitAt = Math.min(this.waitAt, s.clock + 120);
    s.play('tap');
  }
  /** Her finger on him: he squeaks and hops, wherever he is off to. */
  poke(p) {
    const s = this.s, o = this.now; if (o && s.clock > o.at && far(p, this.headAt(o)) < this.dw * .45) { if (s.clock - (o.poked || 0) > 500) { o.poked = s.clock; s.play('squeak'); } return true; }
    for (const a of this.actors) { const k = (s.clock - a.at) / a.ms; if (k <= 0 || k >= 1) continue; if (Math.abs(p[0] - this.wayAt(a, k)) < this.tall * .3 && p[1] > this.holes.door[3] - this.tall && this.onDoor(p)) { a.hop = s.clock; s.play('squeak'); s.cue(160, () => s.play(a.who === 'daddy' ? 'laugh_daddy' : 'giggle')); return true; } }
    return false;
  }
  /** The other holes in the wall are not for him, but somebody is always in. */
  whoIsIn(p) {
    const s = this.s; for (const id of ['port', 'window', 'flap']) { const r = this.holes[id]; if (p[0] < r[0] || p[0] > r[2] || p[1] < r[1] || p[1] > r[3] || s.clock - (this.peeks[id] ?? -9e9) < 1500) continue; this.peeks[id] = s.clock; s.play('cat_peek'); s.cue(280, () => s.play(id === 'port' ? 'laugh_dada' : id === 'flap' ? 'meow' : 'giggle')); return true; } return false;
  }
  swing(open) {
    const s = this.s, was = this.want > .5; this.want = open ? 1 : 0; if (open === was && this.pull === undefined) return; s.play(open ? 'door' : 'shop_thunk');
    if (!open) { this.shutOn = this.actors.length > 0 || this.phase === 'passes'; this.actors = []; this.waitAt = s.clock + 650; s.cue(650, () => this.calls()); return; }
    this.patience.key = '';
    if (this.shutOn && this.pass > 0 && this.phase === 'passes') { this.shutOn = false; this.boo = s.clock; s.play('boing'); s.cue(260, () => s.play('laugh_daddy')); this.waitAt = s.clock + 1500; } else this.waitAt = s.clock + (this.pass ? 600 : 700);
  }

  // ------------------------------------------------------------------- going past
  // The whole length of the wall: his back at the window, all of him at the door, then his
  // hair in the porthole and his feet at the cat flap.
  go(kind, who = 'daddy', delay = 0, quick = 1) {
    const t = { walk: 2500, back: 2700, spin: 2500, cow: 3400, duck: 3000 }[kind] * quick * (this.s.tall ? .8 : 1) * (who === 'daddy' ? 1 : 1.08);
    this.actors.push({ kind, who, at: this.s.clock + delay, ms: t }); return t + delay;
  }
  /** Where across the wall somebody is, a share k of the way along. */
  wayAt(a, k) { const pad = this.tall * .42; return lerp(-pad, this.s.w + pad, a.kind === 'back' ? 1 - k : k); }
  nextPass() {
    const s = this.s, kind = this.passes[this.pass], last = this.pass === this.passes.length - 1; let t = this.go(kind); s.play({ walk: 'cat_steps', back: 'cat_back', spin: 'cat_spin' }[kind]);
    if (this.copy && last) t = this.go(kind, this.copy, t * .72);
    this.pass++; this.changed(); this.waitAt = s.clock + t + [350, 300, 350][this.pass - 1];
    if (kind !== 'walk') s.cue(t * .6, () => { if (this.isOpen) s.play('laugh_daddy'); });
  }

  // ------------------------------------------------------ how high: that is what she knocks
  /** The height that goes with a number of knocks, and the flower on the door frame that stands for it. */
  high(n) { const d = this.holes.door, low = d[3] - this.dh * .17, top = d[1] + this.dw * .30; return lerp(low, top, (n - 1) / (this.step_.top - 1)); }
  flower(n) { return [this.holes.door[2] + .044, this.high(n)]; }
  get gap() { return (this.high(1) - this.high(this.step_.top)) / (this.step_.top - 1); }
  get treat() { return this.treats[this.fed]; }
  get headW() { return this.dw * 1.02; }
  /** Where the good thing hangs: right where his mouth will be. */
  treatAt() { return [this.holes.door[2] + .012 - this.headW * MOUTH, this.high(this.treat.high)]; }
  headAt(o) { if (o.id) { const q = this.spot(o.id); return q.side === 1 ? [q.x - q.size * .42, q.y - q.size * .42] : q.side === 2 ? [q.x, q.y + q.size * .42] : [q.x, q.y - q.size * .4]; } return [this.holes.door[2] - this.headW * .3, o.y - this.headW * .1]; }
  /** Down it comes on its string. Nobody hurries her. */
  offer() {
    const s = this.s; this.is = 'hang'; this.n = 0; this.armed = false; this.want = 0; this.now = null; this.hungAt = s.clock; this.swingAt = s.clock + 260; this.eaten = false; this.tries = 0; s.play('boing'); this.changed();
    if (this.fed || this.slips) return; const wants = () => this.is === 'hang' && !this.n;
    s.cue(650, () => { if (wants()) tell(s, 'story_door_treat'); }); s.cue(2700, () => { if (wants()) { tell(s, 'story_door_knock'); if (!this.visits) this.showUp(); } });
  }
  /** One knock: the door jumps, the next flower opens, and it is counted out loud. */
  knock(p, hand = {}) {
    const s = this.s; if (!this.is || ['eat', 'thief', 'sky', 'dash'].includes(this.is) || this.n > this.step_.top) return false;
    if (this.is === 'high') return true;                                     // he is still looking down at it: the count begins again when he has gone
    if (this.is === 'low') { this.away(); this.is = 'hang'; this.want = 0; }    // he ducks, and she goes on from where she was
    this.up = null; this.n++; this.armed = true; this.knockedAt = s.clock; this.swingAt = s.clock; this.dust.push({ x: p[0], y: p[1], at: s.clock }); s.point(null); s.play('knock'); hand.button = true; if (this.n <= 20) s.number(this.n, this.tongue, { button: true, knock: true });
    if (this.step_.lit && this.n === this.treat.high) { const [x, y] = this.flower(this.n); s.cue(130, () => s.play('ding')); for (let i = 0; i < 8; i++) this.stars.push({ x, y, a: i / 8 * TAU, at: s.clock }); }   // that is the one: she can stop
    return true;
  }
  /** A finger on the flowers up there: the hand knocks that many times, and they glow one by one. */
  onFlower(p) {
    if (this.is !== 'hang' || Math.abs(p[0] - this.flower(1)[0]) > .055 || p[1] < this.high(this.step_.top) - .06 || p[1] > this.high(1) + .06) return false; if (!this.armed) this.showUp(); else this.s.play('tap'); return true;
  }
  /** The whole move, shown: one knock, one flower, up to the one she wants. What she has knocked already counts. */
  showUp() {
    const s = this.s, d = this.holes.door, at = [(d[0] + d[2]) / 2 - this.dw * .16, d[1] + this.dh * .6], from = this.n, times = Math.max(1, this.treat.high - from), every = times > 5 ? 420 : 560, up = this.up = { at: s.clock, from, times, every }; s.point({ tap: at, times, every });
    for (let i = 0; i < times; i++) s.cue((i + .38) * every, () => { if (this.up === up) { s.play('knock'); up.n = from + i + 1; this.dust.push({ x: at[0], y: at[1], at: s.clock }); } });
    s.cue(times * every + 500, () => { if (this.up === up) this.up = null; });
  }
  /** How many flowers are open. In the dark tellings they open when he is out, quickly, one after the other. */
  shown(t) { return this.step_.lit ? this.n : ['hang', 'dash', ''].includes(this.is) ? 0 : Math.min(this.n, Math.floor((t - this.isAt) / 90)); }
  away() { if (this.now) this.now.until = Math.min(this.now.until, this.s.clock); }
  /** It has gone quiet. Out he comes, exactly as high as she knocked. */
  out() {
    const s = this.s, { high, who, id } = this.treat, n = this.n, silly = SILLY.includes(id), sky = n > this.step_.top; this.armed = false; this.is = sky ? 'sky' : n < high ? 'low' : n > high ? 'high' : who === 'cat' ? 'thief' : 'eat'; this.isAt = s.clock; this.want = 1; s.play('door');
    const comes = (art, y, stay, at = 170) => { this.now = { art, y, at: s.clock + at, until: s.clock + at + stay }; s.cue(at, () => s.play('cat_peek')); return this.now; };
    if (sky) { this.slip(); this.fallAt = s.clock; s.play('fall_whistle'); s.cue(700, () => { s.play('shop_thunk'); s.cue(350, () => s.play('cat_laugh')); }); return; }
    if (this.is === 'low') { comes('reach', Math.max(this.high(n), this.treatAt()[1] + this.headW * HAND), 2300); s.cue(700, () => { if (this.is === 'low') s.play('kitten_ask'); }); s.cue(1100, () => { if (this.is === 'low') tell(s, 'story_door_more'); }); return; }
    if (this.is === 'high') { this.slip(); comes('whoops', Math.min(this.high(n), this.treatAt()[1] - this.headW * .36), 2100); s.cue(1000, () => { if (this.is === 'high') tell(s, 'story_door_over'); }); return; }
    // Just right.
    const [x, y] = this.treatAt(), gone = () => { this.eaten = true; for (let i = 0; i < 8; i++) this.stars.push({ x, y, a: i / 8 * TAU, at: s.clock }); if (this.fed + 1 >= TREATS) this.earned(this.told()); };
    if (this.is === 'thief') { comes('thief', y, 2700); s.cue(520, () => { s.play('cat_crunch'); gone(); }); s.cue(1250, () => { const over = y - this.headW * .62 > this.high(this.step_.top) - .03; this.late = { art: over ? 'whoops' : 'reach', y: y + this.headW * (over ? -.62 : .74), at: s.clock, until: s.clock + 1650 }; s.play('cat_peek'); }); s.cue(1700, () => s.play('laugh_daddy')); return; }
    const o = comes('bite', y, 2300); s.cue(560, () => { s.play(silly ? 'squeak' : 'crunch'); gone(); o.art = silly ? 'lick' : 'munch'; o.turn = s.clock; }); s.cue(1000, () => s.play(silly ? 'sticky' : 'laugh_daddy')); if (silly) s.cue(1500, () => s.play('laugh_daddy'));
  }
  slip() { this.slips++; this.tries++; }
  /** What comes after he has shown himself. */
  after() {
    const s = this.s, on = s.clock - this.isAt; if (this.is === 'hang') { const { high } = this.treat, quiet = s.clock - this.knockedAt; if (this.armed && !s.hand && quiet > (this.n === high ? 620 : this.n < high ? 1250 : 700)) this.out(); return; }
    if (this.is === 'low' && on > 2550) { this.is = 'hang'; this.want = 0; }
    if (this.is === 'high' && on > 2350 || this.is === 'sky' && on > 2300) { this.is = 'hang'; this.n = 0; this.want = 0; this.now = null; this.fallAt = 0; this.swingAt = s.clock; if (this.tries > 1) s.cue(500, () => { if (this.is === 'hang' && !this.n) this.showUp(); }); }
    if (this.is === 'eat' && on > 2350 || this.is === 'thief' && on > 3000) {
      this.now = this.late = null; const thief = this.is === 'thief'; this.is = 'dash'; if (++this.fed >= TREATS) { this.finale(); return; } this.changed();
      const kind = GOES[(this.fed - 1) % GOES.length]; if (thief) { this.go('walk', 'cat', 0, .8); this.go('walk', 'daddy', 420, .8); s.play('cat_scamp'); } else { this.go(kind, 'daddy', 0, .72); s.play({ walk: 'cat_steps', back: 'cat_back', spin: 'cat_spin', cow: 'moo', duck: 'quack' }[kind]); }
    }
    if (this.is === 'dash' && !this.actors.length) { this.is = ''; this.want = 0; s.play('shop_thunk'); s.cue(420, () => { if (this.phase === 'knocks') this.offer(); }); }
  }
  told() { return { who: this.copy || 'daddy', caught: Math.min(TREATS, this.fed + 1), high: this.level, slips: this.slips }; }
  /** One of the heads that come out of the holes of the wall, when he goes her way. */
  spot(id) {
    const d = this.holes.door, w = this.dw, r = this.holes[id];
    if (id === 'low') return { x: d[2], y: d[3] - this.dh * .10, side: 1, size: w * .80 }; if (id === 'mid') return { x: d[2], y: d[1] + this.dh * .60, side: 1, size: w * .80 }; if (id === 'high') return { x: (d[0] + d[2]) / 2, y: d[1], side: 2, size: w * .74 };
    return { x: (r[0] + r[2]) / 2, y: r[3], side: 0, size: (r[2] - r[0]) * (id === 'flap' ? 1.0 : 1.02), clip: r };
  }

  // ------------------------------------------------------------- the way she says
  setOff(points) {
    const s = this.s; if (this.phase !== 'hers' || this.ride || this.rides.length >= RIDES) return; const q = { c: INKS[this.rides.length % INKS.length], line: points.map(([x, y]) => [x / s.w, y / s.h]) }; q.walk = this.walk(q.line);
    if (q.walk.total < .14) { this.jumpAt = s.clock; s.play('boing'); return; }              // too short to go anywhere: he hops where he is
    const from = this.now ? this.headAt(this.now) : this.step(); this.now = null; this.rides.push(q); if (this.rides.length >= RIDES) this.earned(this.hersPage()); const at = s.clock + 480, w = q.walk, hole = nearestHole(w.end, this.holes), d = this.holes.door, id = hole !== 'door' ? hole : w.end[1] < d[1] + this.dh * .3 ? 'high' : w.end[1] > d[3] - this.dh * .3 ? 'low' : 'mid';
    this.ride = { q, walk: w, from, at, end: at + w.ms, id }; s.play('ink_step');
    // The wall takes the weight of his steps. A tumble replaces a footfall.
    const feet = Math.max(3, Math.min(7, Math.round(w.ms / 310)));
    const trick = w.loops || w.upside ? 'cat_spin' : w.end[1] - w.start[1] > .35 ? 'fall_whistle' : null;
    for (let i = 0; i < feet; i++) {
      const u = (i + .25) / feet, middle = Math.floor(feet / 2);
      if (trick && i === middle + 1) continue;
      const foot = (i % 2 === 0) !== !!w.at(u).flip ? 'wall_step' : 'wall_toe';
      s.cue(480 + w.ms * u, () => { if (this.ride?.q === q) s.play(trick && i === middle ? trick : foot); });
    }
    s.cue(480 + w.ms + 420, () => { this.ride = null; this.now = { id, art: { high: 'flip', port: 'cheeks', window: 'tongue', flap: 'eyes' }[id] || 'lean', at: s.clock + 60, hold: this.rides.length < RIDES ? 1e9 : 3200 }; s.play('cat_peek'); s.cue(490, () => { if (!this.ride && !s.hand) s.play(laughFor('daddy', 'cat_laugh')); }); this.waitAt = s.clock + 400; this.changed(); });
    this.changed();
  }
  step() { const d = this.holes.door; return [(d[0] + d[2]) / 2, d[3] - .02]; }
  /** Then the whole family goes, all at once, up and down everything she drew. */
  everyWay() {
    const s = this.s; if (this.phase !== 'hers') return; this.phase = 'finale'; this.now = null; this.changed(); const crew = ['daddy', 'dada', 'ba', 'cat', 'mama'], most = Math.max(...this.rides.map(q => q.walk.ms));
    const wave = (k, at) => s.cue(at, () => { this.riders = crew.map((who, i) => { const q = this.rides[(i + k) % this.rides.length]; return { who, q, at: s.clock + Math.floor(i / this.rides.length) * 620 + (i % this.rides.length) * 120, ms: q.walk.ms }; }); s.play(k ? 'cat_spin' : 'cat_steps'); s.cue(1200, () => s.play('giggle')); });
    const one = 700, two = one + most + 1300, last = two + most + 1300; wave(0, one); wave(1, two); s.cue(last, () => { this.riders = []; this.fallAt = s.clock; s.play('fall_whistle'); }); s.cue(last + 700, () => { s.play('shop_thunk'); s.cue(350, () => s.play('cat_laugh')); }); s.cue(last + 2000, () => { this.phase = 'end'; this.done(this.hersPage()); });
  }
  /** Her own telling keeps how far she had got with the pattern, for the one after. */
  hersPage() { return { who: 'hers', high: this.level, slips: SLIPS + 1, marks: this.packed() }; }
  packed() { return this.rides.map(q => ({ c: q.c, p: q.line.map(([x, y]) => [Math.round(x * 1000), Math.round(y * 1000)]) })); }

  // ---------------------------------------------------------------- everybody
  finale() {
    const s = this.s; if (this.phase !== 'knocks') return; this.phase = 'finale'; this.now = this.late = null; this.want = 1; this.changed(); const crew = ['daddy', 'dada', 'ba', 'cat', 'mama'];
    s.cue(500, () => { this.all = s.clock; s.play('cat_chuckle'); }); s.cue(2500, () => { this.all = 0; }); s.cue(2700, () => { crew.forEach((who, i) => this.go('walk', who, i * 380)); s.play('cat_steps'); }); s.cue(4300, () => s.play('giggle'));
    const last = 2900 + 2500 * (s.tall ? .8 : 1) * 1.08 + 4 * 380; s.cue(last, () => { this.fallAt = s.clock; s.play('fall_whistle'); }); s.cue(last + 700, () => { s.play('shop_thunk'); s.cue(350, () => s.play('cat_laugh')); });
    s.cue(last + 1700, () => { this.phase = 'end'; this.done(this.told()); });
  }
  update(dt) {
    const s = this.s, t = s.clock; this.open += (this.want - this.open) * (this.pull !== undefined ? .6 : 1 - Math.exp(-dt / 80)); this.actors = this.actors.filter(a => t < a.at + a.ms); this.stars = this.stars.filter(q => t - q.at < 800); this.dust = this.dust.filter(q => t - q.at < 420); if (this.boo && t - this.boo > 1300) this.boo = 0;
    if (this.phase === 'passes' && this.isOpen && !this.boo && !this.actors.length && t > this.waitAt) {
      if (this.pass < this.passes.length) this.nextPass();
      else if (this.hers) { this.phase = 'hers'; this.homeAt = t; s.play('cat_hold'); s.cue(500, () => s.play('cat_mew')); s.cue(900, () => tell(s, 'story_door_way')); if (this.visits < 5) s.cue(2600, () => { if (this.phase === 'hers' && !this.rides.length && !s.hand) this.showWay(); }); this.changed(); }
      else { this.phase = 'knocks'; this.want = 0; s.play('shop_thunk'); s.cue(300, () => s.play('laugh_daddy')); s.cue(850, () => this.offer()); this.changed(); }
    }
    if (this.phase === 'knocks') this.after();
    if (this.phase === 'hers') { this.want = 1; const o = this.now; if (o && !this.ride && t > o.at + o.hold) { this.now = null; if (this.rides.length >= RIDES) this.everyWay(); else { this.homeAt = t; s.play('pop'); } } }
    if (this.phase === 'hers') { if (this.patience.tick(dt, 'hers' + this.rides.length, !!s.hand || !!this.ride || this.rides.length >= RIDES)) this.showWay(); return; }
    const d = this.holes.door, door = { tap: [(d[0] + d[2]) / 2 - this.dw * .16, d[1] + this.dh * .6] };
    if (this.patience.tick(dt, this.phase + this.isOpen + this.fed + this.is + this.n, !!s.hand || !!this.actors.length || !!this.boo || (this.phase === 'passes' ? this.isOpen : this.phase !== 'knocks' || this.is !== 'hang'))) {
      if (this.phase === 'passes') { if (!this.patience.hushed) this.calls(); if (this.patience.shown > 1 || !this.pass) s.point(door); }
      else { this.swingAt = t; this.showUp(); if (this.patience.shown === 2) tell(s, 'story_door_knock'); }
    }
  }
  showWay() {
    const s = this.s, a = this.now ? this.headAt(this.now) : this.step(), left = this.rides.length === 1, x = s.w * (left ? .24 : .80), y = s.h * .5, r = Math.min(.13, s.w * .12), n = 18; this.jumpAt = s.clock;
    s.point({ road: [a, [(a[0] + x) / 2, y + r], ...Array.from({ length: n + 1 }, (_, i) => { const t = Math.PI / 2 - (left ? -1 : 1) * i / n * TAU; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; }), [x + (left ? -.12 : .12), y + r]] });
  }
  state() { return { pass: this.pass, fed: Math.min(TREATS - 1, this.fed), slips: this.slips, ...(this.hers ? { marks: this.packed().slice(0, RIDES - 1) } : {}) }; }

  // -------------------------------------------------------------------- painting
  actor(b, a, t) {
    const k = clamp((t - a.at) / a.ms); if (t < a.at) return; const s = this.s, d = this.holes.door, hop = a.hop && t - a.hop < 420 ? Math.sin((t - a.hop) / 420 * Math.PI) * .07 : 0, y = d[3] + .02 - hop, x = this.wayAt(a, k), step = Math.floor((t - a.at) / 170) % 2, bob = s.calm ? 0 : Math.abs(Math.sin((t - a.at) / 108)) * .014, spin = a.kind === 'spin', turn = (t - a.at) / 480 * TAU;
    if (a.who !== 'daddy') { const h = this.tall * { dada: .94, ba: .92, mama: .97, cat: .42 }[a.who]; b.put(a.who, x, y - bob, { h, sx: spin ? Math.cos(turn) || .05 : 1, angle: spin ? 0 : Math.sin((t - a.at) / 121) * .05, shade: .3 }); return; }
    if (a.kind === 'cow') { b.put('cow', x, y - bob, { h: this.tall * .56, shade: .4 }); return; }
    if (a.kind === 'duck') { b.put('duck', x, y - bob * 2, { h: this.tall * .92, angle: Math.sin((t - a.at) / 130) * .14, shade: .3 }); return; }
    if (spin) { const c = Math.cos(turn); b.put(c > 0 ? 'front' : 'behind', x, y - bob, { h: this.tall, sx: Math.max(.08, Math.abs(c)), shade: .3 }); return; }
    b.put('walk' + step, x, y - bob, { h: this.tall, shade: .3 });
  }
  /** One of them on her line, feet on it. */
  walker(b, who, x, y, angle, flip, t, size = 1) {
    const full = this.tall * .5 * ({ daddy: 1, dada: .94, ba: .92, mama: .97, cat: .46 }[who]), hx = Math.sin(angle), hy = -Math.cos(angle), left = hx < -.2 ? x / -hx : hx > .2 ? (this.s.w - x) / hx : 9, up = hy < -.2 ? y / -hy : hy > .2 ? (this.s.h - y) / hy : 9, room = clamp((Math.min(left, up) - .01) / full, .45, 1), h = full * size * room, step = Math.floor(t / 150) % 2, bob = this.s.calm ? 0 : Math.abs(Math.sin(t / 95)) * .012;
    b.put(who === 'daddy' ? 'walk' + step : who, x + Math.sin(angle) * bob, y - Math.cos(angle) * bob, { h, angle: angle + (this.s.calm ? 0 : Math.sin(t / 95) * .05), flip });
  }
  way(b, t) {
    for (const q of this.rides) b.ink(q.line, q.c, .016, { map: p => [p[0] * this.s.w, p[1] * this.s.h], alpha: this.ride?.q === q || this.riders.length ? 1 : .26 });
    // Where the hand is showing her to draw there is a dotted line, for as long as it does.
    const road = this.s.hint?.road; if (road && !this.s.hand) for (let i = 0; i < road.length - 1; i++) for (let k = 0, n = Math.max(1, Math.round(far(road[i], road[i + 1]) / .035)); k < n; k++) { const x = lerp(road[i][0], road[i + 1][0], k / n), y = lerp(road[i][1], road[i + 1][1], k / n); b.dot(x, y, .0095, '#5b3a2c'); b.dot(x, y, .007, '#fff6df'); }
    const hand = this.s.hand; if (hand?.inking && hand.moved > .012) b.ink(hand.points, INKS[this.rides.length % INKS.length], .016);
    const o = this.ride; if (o) {
      if (t < o.at) { const k = clamp(1 - (o.at - t) / 480), p = o.walk.at(0); this.walker(b, 'daddy', lerp(o.from[0], p.x, k), lerp(o.from[1], p.y, k) - .16 * Math.sin(Math.PI * k), p.angle * k, p.flip, t); }
      else if (t < o.end) { const p = o.walk.at((t - o.at) / o.walk.ms); this.walker(b, 'daddy', p.x, p.y, p.angle, p.flip, t); }
      else { const k = clamp((t - o.end) / 400), p = o.walk.at(1), q = this.headAt({ id: o.id }); this.walker(b, 'daddy', lerp(p.x, q[0], k), lerp(p.y, q[1], k) - .10 * Math.sin(Math.PI * k), p.angle + k * 5, p.flip, t, 1 - .85 * k); }
    }
    for (const a of this.riders) { const k = (t - a.at) / a.ms; if (k < 0 || k > 1) continue; const p = a.q.walk.at(k), grow = Math.min(1, k * 8, (1 - k) * 8); this.walker(b, a.who, p.x, p.y, p.angle, p.flip, t + a.at, grow); }
  }
  head(b, o, t) {
    const q = this.spot(o.id), k = pop((t - o.at) / 220), out = t > o.at + o.hold - 180 ? 1 - ease((t - o.at - o.hold + 180) / 180) : 1, up = k * out, shake = o.poked && t - o.poked < 500 && !this.s.calm ? Math.sin(t / 32) * .05 : Math.sin(t / 260) * .03;
    if (q.side === 1) b.put(o.art, q.x + q.size * (.62 - .82 * up), q.y + q.size * .1, { w: q.size, u: .55, v: 1, angle: -.12 + shake, flip: o.art === 'lean' });
    else if (q.side === 2) b.put('flip', q.x, q.y - q.size * (1 - up) * 1.05, { w: q.size, v: 0, angle: shake });
    else b.put(o.art, q.x, q.y + q.size * (1.05 - 1.02 * up), { w: q.size, angle: shake });
  }
  /** His head round the door frame, as high as she knocked. The frame hides the rest of him. */
  round(b, o, t) {
    if (!o || t < o.at) return; const k = pop((t - o.at) / 240) * (1 - ease((t - o.until) / 170)); if (k <= 0) return;
    const [wide, v] = AT[o.art], w = this.headW * wide, calm = this.s.calm, shake = o.poked && t - o.poked < 500 ? Math.sin(t / 32) * .06 : o.turn && !calm ? Math.sin((t - o.turn) / 70) * .035 * Math.max(.25, 1 - (t - o.turn) / 1400) : Math.sin(t / 230) * .025, up = o.art === 'reach' && !calm ? Math.max(0, Math.sin((t - o.at) / 190)) * .022 : 0;
    b.put(o.art, this.holes.door[2] + .012 + (1 - k) * w * 1.06, o.y - up, { w, u: 1, v, angle: shake });
  }
  /** What hangs in front of the door, and its string from the top of the arch. */
  string(b, t) {
    if (!['hang', 'low', 'high', 'sky', 'eat', 'thief'].includes(this.is) || this.eaten && t - this.isAt > 1100) return; const { ctx } = b, S = b.S, d = this.holes.door, [x, y1] = this.treatAt(), r = this.dw / 2, top = d[1] + r - Math.sqrt(Math.max(0, r * r - (x - d[0] - r) ** 2)) + .004;
    const down = pop((t - this.hungAt) / 460), y = this.eaten ? lerp(y1, top, ease((t - this.isAt - 560) / 420)) : lerp(top - .1, y1, down), swing = this.s.calm ? 0 : Math.sin((t - this.swingAt) / 115) * .11 * Math.exp(-(t - this.swingAt) / 620), L = y - top, X = x + Math.sin(swing) * L, Y = top + Math.cos(swing) * L, { id } = this.treat, size = Math.min(.135, this.dw * .32);
    ctx.save(); this.only(ctx, S, d); ctx.lineCap = 'round'; for (const [c, w] of [['#4b2c25', .011], ['#fff6df', .006]]) { ctx.strokeStyle = c; ctx.lineWidth = w * S; ctx.beginPath(); ctx.moveTo(x * S, top * S); ctx.lineTo(X * S, (Y - (this.eaten ? 0 : size * .42)) * S); ctx.stroke(); } ctx.restore();
    if (!this.eaten) b.put(id, X, Y, { h: size, v: .5, angle: swing });
  }
  /** The flowers up the door frame: one for every knock, with its number. The one she wants has a ring, and a row of dots leads to it. */
  flowers(b, t) {
    if (this.phase !== 'knocks' || !this.hungAt) return; const { ctx } = b, S = b.S, on = this.shown(t), { high } = this.treat || {}, r = Math.min(.041, this.gap * .41), up = this.up?.n || 0, grow = pop((t - this.firstAt) / 500), want = this.is && !this.eaten && this.is !== 'dash';
    if (want) { const [tx, ty] = this.treatAt(), [fx] = this.flower(high), a = tx + .085, z = fx - r - .012; ctx.save(); ctx.fillStyle = '#fff6df'; for (let i = 0, n = Math.max(2, Math.round((z - a) / .026)); i <= n; i++) { ctx.beginPath(); ctx.arc(lerp(a, z, i / n) * S, ty * S, .0055 * S, 0, TAU); ctx.fill(); } ctx.restore(); }
    for (let i = 1; i <= this.step_.top; i++) {
      const [x, y] = this.flower(i), lit = i <= on, mine = want && i === high, fresh = lit && i === this.n && this.step_.lit ? pop((t - this.knockedAt) / 260) : 1, q = mine && !this.s.calm ? 1 + .05 * Math.sin(t / 210) : 1, R = r * grow * q; if (R <= .001) continue;
      if (lit) b.put('marigold', x, y, { w: R * 4 * (.5 + .5 * fresh), v: .5, angle: (1 - fresh) * 1.2 }); if (mine || i > on && i <= up) b.dot(x, y, R * (i <= up && i > on ? 1.5 : 1.32), i <= up && i > on ? '#ffd44d' : '#e0483e');
      b.dot(x, y, R * 1.12, '#5b3a2c'); b.dot(x, y, R, lit ? '#fff1b8' : '#fff6df'); ctx.save(); ctx.fillStyle = mine ? '#c5352c' : '#5b3a2c'; ctx.font = `800 ${R * (i > 9 ? 1.2 : 1.5) * S}px ui-rounded, Nunito, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i), x * S, (y + R * .07) * S); ctx.restore();
    }
  }
  /** He is in one hole at a time: no elbow in the window while his head is in the door. */
  only(ctx, S, r) { ctx.beginPath(); ctx.rect((r[0] - .03) * S, (r[1] - .03) * S, (r[2] - r[0] + .06) * S, (r[3] - r[1] + .08) * S); ctx.clip(); }
  paint(b, t) {
    const s = this.s, d = this.holes.door, { ctx } = b, S = s.S;
    for (const a of this.actors) this.actor(b, a, t);
    if (this.boo) { const k = pop((t - this.boo) / 240) * (1 - ease((t - this.boo - 1050) / 250)); b.put('boo', (d[0] + d[2]) / 2, d[3] + .04 + (1 - k) * this.dh, { w: this.dw * 1.12, sy: 1 + Math.sin(t / 50) * .012 }); }
    if (this.fallAt) { ctx.save(); this.only(ctx, S, d); const k = clamp((t - this.fallAt) / 700); const x = (d[0] + d[2]) / 2, up = pop((t - this.fallAt - 700) / 260); if (k < 1) b.put('front', x, lerp(d[1] - this.tall * .5, d[3] - this.tall * .28, k * k), { h: this.tall * .9, v: .5, angle: (1 - k) * -5 }); else b.put('caught', x, d[3] + .02 + (1 - up) * this.dw * .6, { w: this.dw * .92, angle: Math.sin(t / 300) * .06 }); ctx.restore(); }
    if (this.phase === 'hers' && !this.ride && !this.now && (this.homeAt ?? null) !== null) { const [x, y] = this.step(), k = pop((t - this.homeAt) / 320), j = this.jumpAt ? clamp((t - this.jumpAt) / 460) : 1; b.put('front', x, y + .04 + (1 - k) * .3 - (j < 1 ? .06 * Math.sin(Math.PI * j) : 0), { h: this.tall * .96, shade: .3, sy: 1 + (s.calm ? 0 : Math.sin(t / 300) * .01) }); }
    if (this.phase === 'hers' && this.now) { const o = this.now; ctx.save(); this.only(ctx, S, this.holes[o.id] || d); this.head(b, o, t); ctx.restore(); }
    if (this.phase === 'knocks') { ctx.save(); this.only(ctx, S, d); this.round(b, this.late, t); this.round(b, this.now, t); ctx.restore(); }
    const jig = s.calm ? 0 : Math.sin(t / 70) * .03; if (this.all) b.put('boo', (d[0] + d[2]) / 2, d[3] + .04 + (1 - pop((t - this.all) / 260)) * this.dh, { w: this.dw * 1.1, angle: jig * .5 });
    for (const [id, art, big] of [['port', 'dada-look', 2.6], ['window', 'mama-look', 2.2], ['flap', 'cat-look', 1.1]]) { const at = this.all || this.peeks[id], k = at === undefined ? 0 : pop((t - at) / 260) * (this.all ? 1 : 1 - ease((t - at - 1000) / 260)); if (k <= 0) continue; const r = this.holes[id], w = r[2] - r[0]; ctx.save(); ctx.beginPath(); ctx.rect((r[0] - .02) * S, (r[1] - .02) * S, (w + .04) * S, (r[3] - r[1] + .04) * S); ctx.clip(); b.put(art, (r[0] + r[2]) / 2, r[3] + (id === 'flap' ? .02 : w * big * .55) + (1 - k) * w, { h: w * big, angle: jig }); ctx.restore(); }
    // The wall is in front of all of it. His head may lean out over the frame.
    if (this.sheet) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(this.sheet, 0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore(); } else b.put(this.key, this.wall[0] + this.wall[2], this.wall[1], { w: this.wall[2], u: 0, v: 0, flip: true });
    // The door, hung on its left side.
    const shut = Math.max(.1, Math.cos(this.open * Math.PI * .47)), bump = s.calm ? 0 : this.knockAt && t - this.knockAt < 520 ? Math.abs(Math.sin((t - this.knockAt) / 82)) * .02 : t - this.knockedAt < 170 ? -.035 * Math.sin((t - this.knockedAt) / 170 * Math.PI) : 0;
    ctx.save(); if (this.open > .02) { ctx.fillStyle = `rgba(40,24,18,${.18 * this.open})`; ctx.fillRect(d[0] * S, d[1] * S, this.dw * shut * 1.14 * S, this.dh * S); } ctx.restore();
    if (shut > .2) b.put('leaf', d[0] - .004, d[3] + .012, { w: this.dw * 1.03, u: 0, v: 1, sx: shut * (1 + bump), sy: (this.dh * 1.02) / (this.dw * 1.03 * ((s.images.leaf?.height || 1.66) / (s.images.leaf?.width || 1))) });
    else { ctx.save(); const w = this.dw * .085, y0 = d[1] + this.dh * .27; ctx.fillStyle = '#1f6a4c'; ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = S * .005; ctx.beginPath(); ctx.moveTo(d[0] * S, y0 * S); ctx.quadraticCurveTo((d[0] + w * .3) * S, (y0 - this.dh * .10) * S, (d[0] + w) * S, (y0 - this.dh * .13) * S); ctx.lineTo((d[0] + w) * S, (d[3] + .008) * S); ctx.lineTo(d[0] * S, (d[3] + .008) * S); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }   // wide open, she sees its edge
    if (this.phase === 'knocks') { this.firstAt ||= this.hungAt; this.string(b, t); this.flowers(b, t); }
    for (const q of this.dust) { const k = (t - q.at) / 420, e = ease(k); ctx.save(); ctx.globalAlpha = 1 - k; ctx.lineCap = 'round'; for (const [c, w] of [['#4b2c25', .02], ['#ffe27a', .011]]) { ctx.strokeStyle = c; ctx.lineWidth = w * S; ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3, r0 = .035 + .03 * e, r1 = .055 + .055 * e; ctx.moveTo((q.x + Math.cos(a) * r0) * S, (q.y + Math.sin(a) * r0) * S); ctx.lineTo((q.x + Math.cos(a) * r1) * S, (q.y + Math.sin(a) * r1) * S); } ctx.stroke(); } ctx.restore(); }
    if (this.hers) this.way(b, t);
    for (const q of this.stars) { const k = (t - q.at) / 800; b.dot(q.x + Math.cos(q.a) * .16 * ease(k), q.y + Math.sin(q.a) * .16 * ease(k), .013 * (1 - k), ['#ffd44d', '#ff7fb8', '#4fd3c4'][Math.round(q.a * 3) % 3]); }
  }
}
