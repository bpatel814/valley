import { laughFor } from '../../audio/room-sounds.js';
// doorway.js - the doorway gag, hers and Daddy's. He strolls past the open door. Then past
// it backwards. Then spinning. Then it goes quiet, and his head comes out somewhere, and
// somewhere higher. The door is hers: shut it on him and he is right behind it when she
// opens it. Touch his head and she has caught him. He goes round the holes in a pattern, and after
// a while she is asked where he will come out next: that is what she gets better at.
// From the third telling, every other time, he waits in the doorway and it is up to her: he
// walks along whatever she draws on the wall, and his head comes out of the hole nearest its end.
import { clamp, ease, lerp, far, pop, tell, INKS, Patience, TAU } from './stage.js';
import { walkOn, nearestHole } from './walkon.js';

const F = 'next/stories/', P = 'people/';
export const FILES = { yard: 'next/fire/yard', 'yard-tall': 'next/fire/yard-tall', hall: F + 'hall', 'hall-tall': F + 'hall-tall', leaf: F + 'leaf', hand: 'ui/hand', walk0: F + 'walk-a', walk1: F + 'walk-b', behind: F + 'walk-back', front: P + 'daddy/tada', boo: P + 'daddy/brows', cow: P + 'daddy/cow', duck: P + 'daddy/duck',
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
/** The passes, in the order that makes it funny. The fourth is a new one each time. */
export const passesFor = visits => ['walk', 'back', 'spin', ['cow', 'duck', 'tiptoe'][visits % 3]];
/** Who tries to copy him this time. Nobody, the first time. */
export const copycat = visits => [null, 'dada', 'cat', 'ba'][visits % 4];
export const RIDES = 3;
/** Which hole, then which: a longer or a trickier pattern each time she saw through the last one. */
export const PATTERNS = Object.freeze(['ab', 'abc', 'aab', 'abb', 'abcb']), ASKS = 3, SLIPS = 1;
const ART = { mid: 'lean', port: 'cheeks', window: 'tongue', flap: 'eyes' };
/** He shows the pattern once round and one more. Then she says the next three. */
export function roundFor(level, visits) {
  const unit = PATTERNS[level], all = ['mid', 'port', 'window', 'flap'], k = Math.floor((visits + 1) / 2) % 4, holes = [...all.slice(k), ...all.slice(0, k)], shows = unit.length + 1;
  return { shows, holes: Array.from({ length: shows + ASKS }, (_, i) => holes['abc'.indexOf(unit[i % unit.length])]) };
}
/** Pages with no level on them are from before there were any. */
export const levelAfter = (last, visits) => !visits || !Number.isFinite(last?.level) ? 0 : clamp(last.level + ((last.slips || 0) <= SLIPS ? 1 : 0), 0, PATTERNS.length - 1);
/** Is this one of the days when she says how he goes? */
export const hersOn = visits => visits >= 2 && visits % 2 === 0;

export default class Doorway {
  constructor({ now = null, visits = 0, last = null, done = () => {}, earned = () => {}, changed = () => {} } = {}) {
    Object.assign(this, { visits, done, earned, changed }); this.files = FILES; this.passes = passesFor(visits); this.level = levelAfter(last, visits); this.round = roundFor(this.level, visits); this.slips = clamp(now?.slips || 0, 0, 99); this.asking = null; this.copy = copycat(visits); this.hers = hersOn(visits); if (this.hers) this.passes = this.passes.slice(0, 3);
    this.rides = this.hers ? (now?.marks || []).slice(0, RIDES - 1).map(m => ({ c: m.c, line: m.p.map(([x, y]) => [x / 1000, y / 1000]) })) : []; this.riders = [];
    this.pass = clamp(now?.pass || 0, 0, 4); this.caught = clamp(now?.caught || 0, 0, 99); this.popped = clamp(now?.popped || 0, 0, this.round.holes.length - 1); this.phase = this.pass >= this.passes.length ? this.hers ? 'hers' : 'pops' : 'passes'; if (this.phase === 'hers') this.homeAt = 0;
    this.open = 0; this.want = 0; this.actors = []; this.stars = []; this.patience = new Patience(3800, 7000);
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
  start() { const s = this.s; s.cue(500, () => this.knock()); s.cue(1300, () => { if (this.want < .5) tell(s, 'story_door_open'); }); if (!this.visits) s.cue(2600, () => { if (this.want < .5 && !s.hand) { const d = this.holes.door; s.point({ tap: [(d[0] + d[2]) / 2, d[1] + this.dh * .55] }); } }); this.waitAt = s.clock + 700; }
  knock() { const s = this.s; if (this.want > .5) return; this.knockAt = s.clock; s.play('knock'); s.cue(420, () => { if (this.want < .5) s.play('laugh_daddy'); }); }
  get isOpen() { return this.open > .72; }

  // --------------------------------------------------------------- the door is hers
  onDoor(p) { const d = this.holes.door; return p[1] > d[1] - .03 && p[1] < d[3] + .06 && p[0] > d[0] - .06 && p[0] < d[2] + .06; }
  onLeaf(p) { const d = this.holes.door, edge = d[0] + this.dw * Math.max(.22, 1 - this.open); return this.onDoor(p) && p[0] < edge + .05; }
  begin(p, hand) { if (this.phase === 'hers') { if (!this.ride && this.rides.length < RIDES) { hand.inking = true; this.s.play('ink_touch'); } return true; } if (this.phase === 'pops' && (this.asking ? this.answer(p) : this.hit(p))) { hand.used = true; return true; } hand.door = this.phase !== 'finale' && this.phase !== 'end' && this.onLeaf(p); hand.was = this.want; return true; }
  extend(p, hand) { if (!hand.door || hand.used) return; this.pull = clamp(hand.was + (hand.from[0] - p[0]) / this.dw); this.want = this.pull; if (!hand.creak && hand.moved > .05) { hand.creak = true; this.s.play('door'); } }
  lift(_p, hand) { if (hand.inking) { this.setOff(hand.points); return; } if (hand.door && !hand.used) this.swing(Math.abs(this.pull - hand.was) > .2 ? hand.was < .5 : hand.was >= .5); this.pull = undefined; }
  cancel() { this.pull = undefined; this.want = Math.round(this.want); }
  tap(p, hand) {
    const s = this.s; if (this.phase === 'hers') { if (!this.hit(p)) { this.jumpAt = s.clock; s.play('laugh_daddy'); this.patience.fumble(); } return; } if (hand.used || this.phase === 'end' || this.phase === 'finale') return;
    if (this.onDoor(p) && (this.phase === 'passes' || this.onLeaf(p))) { this.swing(this.want < .5); return; }
    for (const id of ['port', 'window', 'flap']) { const r = this.holes[id]; if (p[0] > r[0] && p[0] < r[2] && p[1] > r[1] && p[1] < r[3]) { s.play('laugh_daddy'); this.tuft = { id, at: s.clock }; return; } }
    s.play('tap');
  }
  swing(open) {
    const s = this.s, was = this.want > .5; this.want = open ? 1 : 0; if (open === was && this.pull === undefined) return; s.play(open ? 'door' : 'shop_thunk');
    if (!open) { this.shutOn = this.actors.length > 0 || this.phase === 'passes'; this.actors = []; this.waitAt = s.clock + 650; s.cue(650, () => this.knock()); return; }
    this.patience.key = '';
    if (this.shutOn && this.pass > 0 && this.phase === 'passes') { this.shutOn = false; this.boo = s.clock; s.play('boing'); s.cue(260, () => s.play('laugh_daddy')); this.waitAt = s.clock + 1500; } else this.waitAt = s.clock + (this.pass ? 700 : 1100);
  }

  // ------------------------------------------------------------------- going past
  // The whole length of the wall: his back at the window, all of him at the door, then his
  // hair in the porthole and his feet at the cat flap.
  go(kind, who = 'daddy', delay = 0) {
    const t = { walk: 2900, back: 3100, spin: 2900, cow: 4200, duck: 3700, tiptoe: 4300 }[kind] * (this.s.tall ? .8 : 1) * (who === 'daddy' ? 1 : 1.08);
    this.actors.push({ kind, who, at: this.s.clock + delay, ms: t }); return t + delay;
  }
  nextPass() {
    const s = this.s, kind = this.passes[this.pass]; let t = this.go(kind); s.play({ walk: 'cat_steps', back: 'cat_back', spin: 'cat_spin', cow: 'moo', duck: 'quack', tiptoe: 'shh' }[kind]);
    if (this.copy) t = this.go(kind, this.copy, t * .72);
    this.pass++; this.changed(); this.waitAt = s.clock + t + [350, 300, 500, 400][Math.min(3, this.pass - 1)];
    if (kind !== 'walk') s.cue(t * .6, () => { if (this.isOpen) s.play('laugh_daddy'); });
  }

  // --------------------------------------------------------------- popping out
  spot(id) {
    const d = this.holes.door, w = this.dw, r = this.holes[id];
    if (id === 'low') return { x: d[2], y: d[3] - this.dh * .10, side: 1, size: w * .80 }; if (id === 'mid') return { x: d[2], y: d[1] + this.dh * .60, side: 1, size: w * .80 }; if (id === 'high') return { x: (d[0] + d[2]) / 2, y: d[1], side: 2, size: w * .74 };
    return { x: (r[0] + r[2]) / 2, y: r[3], side: 0, size: (r[2] - r[0]) * (id === 'flap' ? 1.0 : 1.02), clip: r };
  }
  /** Where his head is right now, for her finger. */
  headAt(o) { const q = this.spot(o.id); return q.side === 1 ? [q.x - q.size * .42, q.y - q.size * .42] : q.side === 2 ? [q.x, q.y + q.size * .42] : [q.x, q.y - q.size * .4]; }
  popNext(quick = false) {
    const s = this.s, id = this.round.holes[this.popped], wait = quick ? 60 : 430; this.popped++; this.asking = null; this.want = 1; this.changed();
    this.now = { id, art: ART[id], at: s.clock + wait, hold: Math.max(2600, 4600 - this.caught * 350) }; if (!quick) s.play('cat_hold'); s.cue(wait, () => { if (this.now?.id === id && !this.now.got) s.play('cat_peek'); });   // out long enough to be seen, and got to
    if (this.popped === 1) s.cue(700, () => { tell(s, 'story_door_catch'); if (!this.visits && this.now && !this.now.got && !s.hand) s.point({ tap: this.headAt(this.now) }); });
  }
  /** It has gone quiet. She has seen how he goes round: where now? */
  ask() {
    const s = this.s, first = this.popped === this.round.shows; this.asking = { id: this.round.holes[this.popped], at: s.clock }; this.want = 1; s.play('shh'); s.cue(500, () => { if (this.asking) tell(s, 'story_door_next'); });
    if (first && !this.visits) s.cue(4200, () => { if (this.asking && !s.hand && !this.slips) this.showNext(); });
  }
  showNext() { if (this.asking) this.s.point({ tap: this.middleOf(this.asking.id) }); }
  middleOf(id) { const r = this.holes[id === 'mid' ? 'door' : id]; return [(r[0] + r[2]) / 2, lerp(r[1], r[3], id === 'mid' ? .5 : .55)]; }
  /** The hole she means: in it, or near it. */
  holeAt(p) { let best = null; for (const id of new Set(this.round.holes)) { const r = this.holes[id === 'mid' ? 'door' : id], d = Math.hypot(Math.max(r[0] - p[0], 0, p[0] - r[2]), Math.max(r[1] - p[1], 0, p[1] - r[3])); if (d < .10 && (!best || d < best.d)) best = { id, d }; } return best?.id || null; }
  /** Right, and he comes out under her finger. Not there: it is only the kitten, and he laughs from where he really is. */
  answer(p) {
    const s = this.s, id = this.holeAt(p); if (!id || s.clock - this.asking.at < 200) return false; s.point(null); this.wrong = null;
    if (id === this.asking.id) { this.popNext(true); s.cue(260, () => { if (this.now && !this.now.got) this.got(this.headAt(this.now)); }); return true; }
    this.slips++; this.asking = null; this.wrong = { id, at: s.clock }; s.play('meow'); this.waitAt = s.clock + 9000; s.cue(900, () => { this.popNext(true); s.cue(250, () => s.play('cat_laugh')); }); return true;
  }
  hit(p) {
    const o = this.now, s = this.s; if (!o || o.got || s.clock < o.at - 200) return false; const q = this.spot(o.id); if (far(p, this.headAt(o)) > Math.max(.13, q.size * .62)) return false; this.got(p); return true;
  }
  got(p) {
    const o = this.now, s = this.s; o.got = s.clock; this.caught++; s.point(null); s.play('ink_fix'); s.cue(140, () => s.play('laugh_daddy')); for (let i = 0; i < 7; i++) this.stars.push({ x: p[0], y: p[1], a: i / 7 * TAU, at: s.clock });
    this.changed(); this.waitAt = s.clock + 1500;
  }
  told() { return { who: this.copy || 'daddy', caught: this.caught, level: this.level, slips: this.slips }; }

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
    const one = 700, two = one + most + 1300, last = two + most + 1300; wave(0, one); wave(1, two); s.cue(last, () => { this.riders = []; this.boo = s.clock; this.dizzy = true; s.play('fall_whistle'); }); s.cue(last + 700, () => { s.play('shop_thunk'); s.cue(350, () => s.play('cat_laugh')); }); s.cue(last + 2000, () => { this.phase = 'end'; this.done(this.hersPage()); });
  }
  /** Her own telling keeps how far she had got with the pattern, for the one after. */
  hersPage() { return { who: 'hers', level: this.level, slips: SLIPS + 1, marks: this.packed() }; }
  packed() { return this.rides.map(q => ({ c: q.c, p: q.line.map(([x, y]) => [Math.round(x * 1000), Math.round(y * 1000)]) })); }

  // ---------------------------------------------------------------- everybody
  finale() {
    const s = this.s; if (this.phase !== 'pops') return; this.phase = 'finale'; this.now = this.asking = null; this.want = 1; this.earned(this.told());
    s.cue(1500, () => { this.all = s.clock; s.play('cat_chuckle'); }); s.cue(3400, () => { this.all = 0; });
    const crew = ['daddy', 'dada', 'ba', 'cat', 'mama'], parade = (kind, at) => s.cue(at, () => { crew.forEach((who, i) => this.go(kind, who, i * 430)); s.play(kind === 'spin' ? 'cat_spin' : kind === 'back' ? 'cat_back' : 'cat_steps'); });
    parade('walk', 3700); parade('back', 8500); parade('spin', 13500); s.cue(11000, () => s.play('giggle')); s.cue(18200, () => { this.boo = s.clock; this.dizzy = true; s.play('fall_whistle'); }); s.cue(18900, () => { s.play('shop_thunk'); s.cue(350, () => s.play('cat_laugh')); });
    s.cue(20000, () => { this.phase = 'end'; this.done(this.told()); });
  }
  update(dt) {
    const s = this.s; this.open += (this.want - this.open) * (this.pull !== undefined ? .6 : 1 - Math.exp(-dt / 90)); this.actors = this.actors.filter(a => s.clock < a.at + a.ms); this.stars = this.stars.filter(q => s.clock - q.at < 800); if (this.boo && !this.dizzy && s.clock - this.boo > 1300) this.boo = 0;
    if (this.phase === 'passes' && this.isOpen && !this.boo && !this.actors.length && s.clock > this.waitAt) { if (this.pass < this.passes.length) this.nextPass(); else if (this.hers) { this.phase = 'hers'; this.homeAt = s.clock; s.play('cat_hold'); s.cue(500, () => s.play('cat_mew')); s.cue(900, () => tell(s, 'story_door_way')); if (this.visits < 5) s.cue(2600, () => { if (this.phase === 'hers' && !this.rides.length && !s.hand) this.showWay(); }); this.changed(); } else { this.phase = 'pops'; this.waitAt = s.clock + 700; this.changed(); } }
    if (this.phase === 'hers') { this.want = 1; const o = this.now; if (o && !this.ride && (o.got ? s.clock - o.got > 900 : s.clock > o.at + o.hold)) { this.now = null; if (this.rides.length >= RIDES) this.everyWay(); else { this.homeAt = s.clock; s.play('pop'); } } }
    if (this.phase === 'pops') { const o = this.now; if (o && (o.got ? s.clock - o.got > 900 : s.clock > o.at + o.hold)) { if (!o.got) s.play('laugh_daddy'); s.point(null); this.now = null; this.waitAt = s.clock + 750; } if (!this.now && !this.asking && s.clock > this.waitAt) { if (this.popped >= this.round.holes.length) this.finale(); else if (this.popped < this.round.shows) this.popNext(); else this.ask(); } }
    if (this.phase === 'hers') { if (this.patience.tick(dt, 'hers' + this.rides.length, !!s.hand || !!this.ride || this.rides.length >= RIDES)) this.showWay(); } else if (this.patience.tick(dt, this.phase + this.isOpen + this.popped + !!this.asking, !!s.hand || !!this.actors.length || !!this.boo || (this.phase === 'passes' ? this.isOpen : this.phase !== 'pops'))) { const d = this.holes.door; if (this.phase === 'passes') { if (!this.patience.hushed) this.knock(); if (this.patience.shown > 1 || !this.pass) s.point({ tap: [(d[0] + d[2]) / 2, d[1] + this.dh * .55] }); } else if (this.asking) { this.nudge = s.clock; if (!this.patience.hushed) s.play('laugh_daddy'); if (this.patience.shown > 1) this.showNext(); } else if (this.now && !this.now.got && s.clock > this.now.at) s.point({ tap: this.headAt(this.now) }); else { this.patience.shown--; this.patience.quiet = 1e6; } }   // nobody is out just now: the next head that pops up
  }
  showWay() {
    const s = this.s, a = this.now ? this.headAt(this.now) : this.step(), left = this.rides.length === 1, x = s.w * (left ? .24 : .80), y = s.h * .5, r = Math.min(.13, s.w * .12), n = 18; this.jumpAt = s.clock;
    s.point({ road: [a, [(a[0] + x) / 2, y + r], ...Array.from({ length: n + 1 }, (_, i) => { const t = Math.PI / 2 - (left ? -1 : 1) * i / n * TAU; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; }), [x + (left ? -.12 : .12), y + r]] });
  }
  state() { return { pass: this.pass, caught: this.caught, popped: this.now && !this.now.got ? this.popped - 1 : this.popped, slips: this.slips, ...(this.hers ? { marks: this.packed().slice(0, RIDES - 1) } : {}) }; }

  // -------------------------------------------------------------------- painting
  actor(b, a, t) {
    const k = clamp((t - a.at) / a.ms); if (t < a.at) return; const s = this.s, d = this.holes.door, y = d[3] + .02, pad = this.tall * .42, rev = a.kind === 'back', x = lerp(-pad, s.w + pad, rev ? 1 - k : k), step = Math.floor((t - a.at) / 190) % 2, bob = s.calm ? 0 : Math.abs(Math.sin((t - a.at) / 121)) * .014, spin = a.kind === 'spin', turn = (t - a.at) / 520 * TAU;
    if (a.who !== 'daddy') { const h = this.tall * { dada: .94, ba: .92, mama: .97, veer: .7, cat: .42 }[a.who], face = a.kind === 'tiptoe' ? 1 : 1; b.put(a.who, x, y - bob, { h, sx: spin ? Math.cos(turn) || .05 : face, angle: spin ? 0 : Math.sin((t - a.at) / 121) * .05, shade: .3, flip: a.who === 'dada' && false }); return; }
    if (a.kind === 'cow') { b.put('cow', x, y - bob, { h: this.tall * .56, shade: .4 }); return; }
    if (a.kind === 'duck') { b.put('duck', x, y - bob * 2, { h: this.tall * .92, angle: Math.sin((t - a.at) / 130) * .14, shade: .3 }); return; }
    if (a.kind === 'tiptoe') { b.put('behind', x, y - bob * 1.6, { h: this.tall, angle: Math.sin((t - a.at) / 240) * .05, shade: .3 }); return; }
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
    const hand = this.s.hand; if (hand?.inking && hand.moved > .012) b.ink(hand.points, INKS[this.rides.length % INKS.length], .016);
    const o = this.ride; if (o) {
      if (t < o.at) { const k = clamp(1 - (o.at - t) / 480), p = o.walk.at(0); this.walker(b, 'daddy', lerp(o.from[0], p.x, k), lerp(o.from[1], p.y, k) - .16 * Math.sin(Math.PI * k), p.angle * k, p.flip, t); }
      else if (t < o.end) { const p = o.walk.at((t - o.at) / o.walk.ms); this.walker(b, 'daddy', p.x, p.y, p.angle, p.flip, t); }
      else { const k = clamp((t - o.end) / 400), p = o.walk.at(1), q = this.headAt({ id: o.id }); this.walker(b, 'daddy', lerp(p.x, q[0], k), lerp(p.y, q[1], k) - .10 * Math.sin(Math.PI * k), p.angle + k * 5, p.flip, t, 1 - .85 * k); }
    }
    for (const a of this.riders) { const k = (t - a.at) / a.ms; if (k < 0 || k > 1) continue; const p = a.q.walk.at(k), grow = Math.min(1, k * 8, (1 - k) * 8); this.walker(b, a.who, p.x, p.y, p.angle, p.flip, t + a.at, grow); }
  }
  head(b, o, t) {
    const q = this.spot(o.id), k = pop((t - o.at) / 220), tuft = t < o.at ? clamp((t - o.at + 430) / 200) * .24 : 0, out = o.got ? 1 - ease((t - o.got - 560) / 260) : t > o.at + o.hold - 180 ? 1 - ease((t - o.at - o.hold + 180) / 180) : 1, up = Math.max(tuft, k) * out, art = o.got ? 'caught' : o.art, shake = o.got && !this.s.calm ? Math.sin(t / 32) * .05 : Math.sin(t / 260) * .03;
    if (q.side === 1 && o.got) { const d = this.holes.door, hop = this.s.calm ? 0 : Math.abs(Math.sin((t - o.got) / 130)) * .03; b.put('front', (d[0] + d[2]) / 2 + .02, d[3] + .02 - hop, { h: this.tall * out, angle: shake * .4, shade: .3 }); }   // all of him, laughing
    else if (q.side === 1) b.put(art, q.x + q.size * (.62 - .82 * up), q.y + q.size * .1, { w: q.size, u: .55, v: 1, angle: (o.got ? 0 : -.12) + shake, flip: art === 'lean' });
    else if (q.side === 2) { if (o.got) b.put('caught', q.x, q.y + q.size * (1.02 * up - .02), { w: q.size, angle: Math.PI + shake, v: 0, sy: 1 }); else b.put('flip', q.x, q.y - q.size * (1 - up) * 1.05, { w: q.size, v: 0, angle: shake }); }
    else b.put(art, q.x, q.y + q.size * (1.05 - 1.02 * up), { w: q.size, angle: shake });
  }
  /** Along the floor: where he has been, one picture after another, and an empty one for what comes next.
   * While she is asked they stand up big, because they are what tells her. */
  trail(b, t) {
    const s = this.s, { ctx } = b, S = s.S, img = s.images[this.key], all = this.round.holes, n = all.length, floor = this.holes.door[3], small = Math.min((s.h - floor) * .74, s.w * .92 / n, .15), most = Math.min(s.w * .92 / n / 1.1, .17), low = Math.max(small, Math.min(small * 1.4, most)), big = Math.max(low, Math.min(small * 2, most)), want = this.asking ? 1 : 0, z = lerp(low, big, ease(this.bigger = clamp((this.bigger || 0) + (want ? .06 : -.06)))), y = Math.min((floor + s.h) / 2 + .012, s.h - z * .56), x0 = s.w / 2 - (n - 1) / 2 * z * 1.1;
    all.forEach((id, i) => {
      const done = i < this.popped - (this.now && !this.now.got && t < this.now.at ? 1 : 0), here = i === this.popped && !!this.asking, call = here && this.nudge && t - this.nudge < 900 ? Math.abs(Math.sin((t - this.nudge) / 110)) * .16 : 0, k = here && !s.calm ? 1.06 + .05 * Math.sin(t / 220) + call : 1, fresh = done && i === this.popped - 1 && this.now ? ease(clamp((t - this.now.at - 600) / 620)) : 1, h0 = this.holes[id === 'mid' ? 'door' : id], w = z * .92 * k * lerp(1.5, 1, fresh), x = lerp((h0[0] + h0[2]) / 2, x0 + i * z * 1.1, fresh), Y = lerp(h0[3], y, fresh) - .05 * Math.sin(Math.PI * fresh); if (done && t < this.now?.at + 600 && i === this.popped - 1) return;   // it comes out of the very hole he is in
      ctx.save(); ctx.translate(x * S, Y * S); ctx.globalAlpha = done || here ? 1 : .42;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(-w / 2 * S, -w / 2 * S, w * S, w * S, w * .18 * S); else ctx.rect(-w / 2 * S, -w / 2 * S, w * S, w * S); ctx.fillStyle = done ? '#fff6df' : 'rgba(255,246,223,.75)'; ctx.fill(); ctx.lineWidth = S * (here ? .009 : .005); ctx.strokeStyle = here ? '#e0483e' : '#5b3a2c'; if (!done) ctx.setLineDash([S * .012, S * .012]); ctx.stroke(); ctx.setLineDash([]);
      if (done && img) { const [a, c, e, f] = HOLES[this.key][id === 'mid' ? 'door' : id], m = .028, sx = Math.max(0, a - m) * img.width, sy = Math.max(0, c - m) * img.height, sw = (e - a + 2 * m) * img.width, sh = (f - c + m * 1.6) * img.height, q = w * .84 / Math.max(sw, sh), W = sw * q, H = sh * q; ctx.save(); ctx.beginPath(); ctx.rect(-W * .40 * S, -H * .42 * S, W * .80 * S, H * .86 * S); ctx.fillStyle = '#9ed6ee'; ctx.fill(); ctx.clip(); const head = s.images.lean, hw = id === 'mid' ? W * 1.02 : Math.min(W, H) * .78; if (head) ctx.drawImage(head, -hw / 2 * S, (H * .44 - hw * head.height / head.width) * S, hw * S, hw * head.height / head.width * S); ctx.restore(); ctx.drawImage(img, sx, sy, sw, sh, -W / 2 * S, -H / 2 * S, W * S, H * S); }
      else if (here) { ctx.fillStyle = '#e0483e'; ctx.font = `800 ${w * .66 * S}px ui-rounded, Nunito, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, w * .03 * S); }
      ctx.restore();
    });
    if (this.asking) for (const id of new Set(all)) { const r = this.holes[id === 'mid' ? 'door' : id], q = s.calm ? .5 : .5 + .5 * Math.sin(t / 260), g = .012 + .012 * q; ctx.save(); ctx.strokeStyle = `rgba(255,232,120,${.55 + .4 * q})`; ctx.lineWidth = S * .024; ctx.beginPath(); if (id === 'port') ctx.ellipse((r[0] + r[2]) / 2 * S, (r[1] + r[3]) / 2 * S, ((r[2] - r[0]) / 2 + g) * S, ((r[3] - r[1]) / 2 + g) * S, 0, 0, TAU); else if (id === 'window') { if (ctx.roundRect) ctx.roundRect((r[0] - g) * S, (r[1] - g) * S, (r[2] - r[0] + 2 * g) * S, (r[3] - r[1] + 2 * g) * S, .02 * S); } else { const m = (r[0] + r[2]) / 2, half = (r[2] - r[0]) / 2 + g; ctx.moveTo((m - half) * S, r[3] * S); ctx.arc(m * S, (r[1] + half - g) * S, half * S, Math.PI, TAU); ctx.lineTo((m + half) * S, r[3] * S); } ctx.stroke(); ctx.restore(); }   // an arch stands on the floor, and no line runs along it
  }
  /** He is in one hole at a time: no elbow in the window while his head is in the door. */
  only(ctx, S, r) { ctx.beginPath(); ctx.rect((r[0] - .03) * S, (r[1] - .03) * S, (r[2] - r[0] + .06) * S, (r[3] - r[1] + .08) * S); ctx.clip(); }
  paint(b, t) {
    const s = this.s, d = this.holes.door, { ctx } = b, S = s.S;
    for (const a of this.actors) this.actor(b, a, t);
    if (this.boo && !this.dizzy) { const k = pop((t - this.boo) / 240) * (1 - ease((t - this.boo - 1050) / 250)); b.put('boo', (d[0] + d[2]) / 2, d[3] + .04 + (1 - k) * this.dh, { w: this.dw * 1.12, sy: 1 + Math.sin(t / 50) * .012 }); }
    if (this.dizzy) { ctx.save(); this.only(ctx, S, d); const k = clamp((t - this.boo) / 700); const x = (d[0] + d[2]) / 2, up = pop((t - this.boo - 700) / 260); if (k < 1) b.put('front', x, lerp(d[1] - this.tall * .5, d[3] - this.tall * .28, k * k), { h: this.tall * .9, v: .5, angle: (1 - k) * -5 }); else b.put('caught', x, d[3] + .02 + (1 - up) * this.dw * .6, { w: this.dw * .92, angle: Math.sin(t / 300) * .06 }); ctx.restore(); }
    if (this.phase === 'hers' && !this.ride && !this.now && (this.homeAt ?? null) !== null) { const [x, y] = this.step(), k = pop((t - this.homeAt) / 320), j = this.jumpAt ? clamp((t - this.jumpAt) / 460) : 1; b.put('front', x, y + .04 + (1 - k) * .3 - (j < 1 ? .06 * Math.sin(Math.PI * j) : 0), { h: this.tall * .96, shade: .3, sy: 1 + (s.calm ? 0 : Math.sin(t / 300) * .01) }); }
    if (this.wrong && t - this.wrong.at < 1500) { const r = this.holes[this.wrong.id === 'mid' ? 'door' : this.wrong.id], w = Math.min(r[2] - r[0], .34), k = pop((t - this.wrong.at) / 240) * (1 - ease((t - this.wrong.at - 1200) / 260)); ctx.save(); this.only(ctx, S, r); b.put('cat-look', (r[0] + r[2]) / 2, r[3] + w * (1 - k), { w: w * .8 }); ctx.restore(); }
    if (['pops', 'hers'].includes(this.phase) && this.now) { const o = this.now; ctx.save(); this.only(ctx, S, this.holes[o.id] || d); this.head(b, o, t); ctx.restore(); }
    if (this.all) { const k = pop((t - this.all) / 260), jig = s.calm ? 0 : Math.sin(t / 70) * .03; b.put('boo', (d[0] + d[2]) / 2, d[3] + .04 + (1 - k) * this.dh, { w: this.dw * 1.1, angle: jig * .5 }); for (const [id, art, big] of [['port', 'dada-look', 2.6], ['window', 'mama-look', 2.2], ['flap', 'cat-look', 1.1]]) { const r = this.holes[id], w = r[2] - r[0]; ctx.save(); ctx.beginPath(); ctx.rect((r[0] - .02) * S, (r[1] - .02) * S, (w + .04) * S, (r[3] - r[1] + .04) * S); ctx.clip(); b.put(art, (r[0] + r[2]) / 2, r[3] + (id === 'flap' ? .02 : w * big * .55) + (1 - k) * w, { h: w * big, angle: jig }); ctx.restore(); } }
    // The wall is in front of all of it. His head may lean out over the frame.
    if (this.sheet) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(this.sheet, 0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore(); } else b.put(this.key, this.wall[0] + this.wall[2], this.wall[1], { w: this.wall[2], u: 0, v: 0, flip: true });
    if (this.tuft && t - this.tuft.at < 700) { const r = this.holes[this.tuft.id]; b.dot((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, .001, '#fff'); }
    // The door, hung on its left side.
    const shut = Math.max(.1, Math.cos(this.open * Math.PI * .47)), bump = this.knockAt && t - this.knockAt < 520 && !s.calm ? Math.abs(Math.sin((t - this.knockAt) / 82)) * .02 : 0;
    ctx.save(); if (this.open > .02) { ctx.fillStyle = `rgba(40,24,18,${.18 * this.open})`; ctx.fillRect(d[0] * S, d[1] * S, this.dw * shut * 1.14 * S, this.dh * S); } ctx.restore();
    if (shut > .2) b.put('leaf', d[0] - .004, d[3] + .012, { w: this.dw * 1.03, u: 0, v: 1, sx: shut * (1 + bump), sy: (this.dh * 1.02) / (this.dw * 1.03 * ((s.images.leaf?.height || 1.66) / (s.images.leaf?.width || 1))) });
    else { ctx.save(); const w = this.dw * .085, y0 = d[1] + this.dh * .27; ctx.fillStyle = '#1f6a4c'; ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = S * .005; ctx.beginPath(); ctx.moveTo(d[0] * S, y0 * S); ctx.quadraticCurveTo((d[0] + w * .3) * S, (y0 - this.dh * .10) * S, (d[0] + w) * S, (y0 - this.dh * .13) * S); ctx.lineTo((d[0] + w) * S, (d[3] + .008) * S); ctx.lineTo(d[0] * S, (d[3] + .008) * S); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }   // wide open, she sees its edge
    if (this.hers) this.way(b, t); if (this.phase === 'pops') this.trail(b, t);
    for (const q of this.stars) { const k = (t - q.at) / 800; b.dot(q.x + Math.cos(q.a) * .16 * ease(k), q.y + Math.sin(q.a) * .16 * ease(k), .013 * (1 - k), ['#ffd44d', '#ff7fb8', '#4fd3c4'][Math.round(q.a * 3) % 3]); }
  }
}
