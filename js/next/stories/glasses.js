import { laughFor } from '../../audio/room-sounds.js';
// glasses.js - "Where are Daddy's glasses?" They are on his head, and she can see that. He
// can't. If she shows him, by a touch or by pulling them down, she is right: there they are,
// and he sees. Then somebody else walks off in them, so he still needs a pair: she draws him one,
// right on his face. She may also draw them straight away.
// An eye she goes all the way round can see. Then everybody wants a pair of hers, and they
// go wherever she puts them.
import { clamp, ease, lerp, far, pop, tell, INKS, Patience, TAU } from './stage.js';
import { readEye, shapeOf, SHAPES, touched } from './lens.js';

const F = 'next/stories/', P = 'people/';
/** The close-up: how it sits in its painting, and where the eyes are, in shares of the picture. */
/** What she can get better at: a line that goes all the way round and meets itself, and then one with corners.
 *  How the frames he would like look, by how often he has been awake for it. Any ring still lets him see. */
export const frameFor = visits => ['round', 'square', 'triangle', 'round', 'square', 'triangle'][awake(visits) % 6];
/** The first two times it is there to go over. Later it only shows when she stops. */
export const traced = visits => awake(visits) < 2;
const awake = visits => visits - Math.floor((visits + 1) / 3);
/** Where he would wear them: between the closed eye she sees and the open one. */
const RIM = Object.freeze({ down: .022, r: .150 });
export const FACE = Object.freeze({ daddy: { l: [.345, .50], r: [.664, .50], hair: [.5, .15], nose: .60 }, dada: { l: [.332, .505], r: [.664, .505], hair: [.5, .09], nose: .62 } });
/** Everyone who wants a pair, and nobody who has one already: where their eyes are, how wide apart, in shares of their painting. */
export const FRIENDS = Object.freeze({
  ba: { art: P + 'ba/looking', wow: P + 'ba/clapping', h: .50, eye: [.01, .76], w: .17 }, mama: { art: P + 'mama/looking', wow: P + 'mama/kite-cheer', h: .50, eye: [.02, .76], w: .17 }, bear: { art: 'riverlight/bear-sit', wow: 'riverlight/bear-laugh', h: .30, eye: [.02, .74], w: .15, a: -.34 }, cat: { art: 'riverlight/cat-sit', wow: 'riverlight/cat-laugh', h: .28, eye: [0, .70], w: .14, a: -.38 }, dada: { art: P + 'dada/looking', wow: P + 'dada/laughing', h: .52, eye: [0, .80], w: .17 }, veer: { art: P + 'veer/looking', wow: P + 'veer/kite-cheer', h: .42, eye: [.03, .665], w: .17 },
});
export const whoFor = visits => visits % 2 ? 'dada' : 'daddy';
/** Every third telling he has given up looking and gone to sleep, and she can draw anything on him. */
export const asleepOn = visits => visits % 3 === 2;
export const lineUp = visits => [['ba', 'bear', 'mama', 'cat'], ['cat', 'veer', 'bear', 'ba']][visits % 2];
/** What is lying about that is not a pair of glasses. */
export const NOT_GLASSES = [['cookie', 'socks'], ['ladoo', 'kitty'], ['banana', 'duck']];

/** What is said as it starts, only ever about the one who is there. */
export const LINE = Object.freeze({ daddy: 'story_family_daddys_glasses_intro', dada: 'mandir_say_chashma' }), FOUND = 'mandir_say_chashma_found';
/** Who goes off in his real ones: the kitten takes them, and Bear is given them. */
export const takerFor = visits => visits % 2 ? 'bear' : 'cat';
const SHOWN = Object.freeze({ laugh: 900, comes: 2500, takes: 3000, sits: 3400, goes: 5200, over: 6000 });

export default class Glasses {
  constructor({ now = null, visits = 0, done = () => {}, earned = () => {}, changed = () => {}, tools = () => {} } = {}) {
    Object.assign(this, { visits, done, earned, changed, tools }); this.who = whoFor(visits); this.silly = NOT_GLASSES[visits % NOT_GLASSES.length]; this.friends = lineUp(visits);
    this.asleep = asleepOn(visits); this.bubble = 0; this.taker = takerFor(visits); this.taken = !this.asleep && !!now?.real; this.rests = null;
    this.files = { ...(this.asleep ? { 'cat-wait': 'riverlight/cat-sit', 'cat-ha': 'riverlight/cat-laugh' } : { 't-come': `riverlight/${this.taker}-${this.taker === 'cat' ? 'leap' : 'reach'}`, 't-sit': `riverlight/${this.taker}-laugh` }), room: F + 'lookroom', 'room-tall': F + 'lookroom-tall', squint: F + this.who + '-squint', wow: F + this.who + '-wow', laugh: F + this.who + '-laugh', real: 'stories/everyday/glasses', hand: 'ui/hand', cookie: 'christmas/choc-cookie', socks: 'gags/prop-socks', ladoo: 'next/fire/ladoo', banana: 'next/shop/banana', duck: 'next/fire/duck-look', kitty: 'hide/plush_unicorn_kitty_idle', ...Object.fromEntries(this.friends.flatMap(f => [['f-' + f, FRIENDS[f].art], ['w-' + f, FRIENDS[f].wow]])) };
    this.lines = (now?.marks || []).map(m => ({ c: m.c, p: m.p.map(([x, y]) => [x / 1000, y / 1000]) })); this.phase = now?.act === 1 ? 'share' : 'draw'; this.on = null; this.given = []; this.patience = new Patience(5600, 9000); this.eyes = { l: { round: 0 }, r: { round: 0 } }; this.shape = frameFor(visits); this.traced = traced(visits); this.falling = []; this.drags = []; this.fresh = !now;
  }
  // Her ink lives in shares of the face, so it is the same pair of glasses everywhere.
  layout(s) {
    this.s = s; const { w, h, tall } = s; this.fh = tall ? clamp(h * .76, .80, .98) : .92; const img = s.images.squint; this.fw = this.fh * (img ? img.width / img.height : .75); this.fx = tall ? w * .5 : w * .54; this.fy = tall ? Math.max(h * .69, this.fh + .07) : h + .02;   // his hair, and what is in it, is always on the screen
    this.tray = this.silly.map((id, i) => ({ id, x: tall ? w * (.27 + .46 * i) : w * (i ? .90 : .17), y: tall ? h * .90 : h * .80 })); this.spots = this.friends.map((id, i) => ({ id, x: w * (tall ? [.24, .74, .26, .76] : [.13, .36, .64, .88])[i], y: h * (tall ? [.60, .60, .90, .90][i] : .93) })); this.start0 = tall ? [w * .5, h * .20] : [w * .52, h * .22]; this.alarm = tall ? { x: w * .17, y: h * .425, h: .27 } : { x: w * .17, y: h * .50, h: .27 };
    this.read();
  }
  toFace(p) { return [(p[0] - this.fx + this.fw / 2) / this.fw, (p[1] - this.fy + this.fh) / this.fh]; }
  toPage(p) { return [this.fx - this.fw / 2 + p[0] * this.fw, this.fy - this.fh + p[1] * this.fh]; }
  round(p) { return [p[0], p[1] * this.fh / this.fw]; }                          // same scale both ways, for circles
  read() { const f = FACE[this.who], lines = this.lines.map(l => l.p.map(p => this.round(p))); for (const k of ['l', 'r']) this.eyes[k] = { ...readEye(lines, this.round(f[k])), at: f[k] }; }
  paintBack(b, s) { b.cover(s.tall ? 'room-tall' : 'room', s.W, s.H, .8); }
  start() { const s = this.s; if (this.phase === 'share') { this.shareAt = s.clock; } else if (this.asleep) { this.snoreAt = s.clock + 450; this.snores = 0; } else if (this.taken) s.cue(500, () => this.ask()); else if (this.fresh) { s.cue(500, () => { s.play('shop_hmm'); this.nod = s.clock; }); s.cue(900, () => { if (!this.gag && !this.taken) s.say(LINE[this.who]); }); } this.tools(); }

  // ------------------------------------------------------------------- her hand
  onFace(p) { const q = this.toFace(p); return q[0] > .06 && q[0] < .94 && q[1] > .06 && q[1] < .97; }
  begin(p, hand) {
    const s = this.s; if (this.phase === 'share') { const o = this.loose(p); if (o) { hand.pair = o; o.held = true; s.play('market_pick'); } return true; }
    if (this.phase !== 'draw') return false; if (this.gag && this.onTaker(p)) return true; const t = this.gag ? null : this.tray.find(o => !o.gone && far(p, [o.x, o.y]) < .13); if (t && !this.on) { hand.thing = t; s.play('market_pick'); return true; }
    if (this.asleep && this.onAlarm(p)) return true; if (this.onReal(p)) { hand.real = true; return true; } if (this.onFace(p)) { hand.inking = true; s.play('ink_touch'); } return true;
  }
  /** The ones on his head. */
  onReal(p) { if (this.gag || this.taken || this.rests?.[1] > .36) return false; // on his nose they stay, and her crayon goes over them
    const h = this.realAt(); return Math.abs(p[0] - h[0]) < .15 && Math.abs(p[1] - h[1]) < .085; }
  /** Where they are when nobody is holding them: up in his hair, or wherever she put them while he sleeps. */
  realAt() { if (this.rests) return this.toPage(this.rests); const h = this.toPage(FACE[this.who].hair); return [h[0], h[1] + .035]; }
  letGo(p) {
    const s = this.s; this.pull = null; if (!this.onFace(p)) { this.slip = { from: p, home: s.clock }; s.play('spring'); s.cue(260, () => s.play(laughFor(this.who))); return; }
    if (this.asleep) { this.rests = this.toFace(p); s.play('squeak'); this.stir(); this.changed(); return; }
    this.shown(p);
  }
  /** She was right, there they are! He sees, and laughs. Then somebody goes off in them, where she can watch. */
  shown(from) {
    const s = this.s, still = fn => () => { if (this.gag && this.phase === 'draw') fn(); }; if (this.gag || this.taken || this.phase !== 'draw') return; this.gag = { at: s.clock, from }; this.point = null; s.play('sparkle'); this.tools();
    s.cue(250, still(() => s.say(FOUND))); s.cue(SHOWN.laugh, still(() => s.play('cheer'))); s.cue(1500, still(() => s.play(laughFor(this.who)))); s.cue(SHOWN.comes, still(() => s.play(this.taker === 'cat' ? 'meow' : 'pop')));
    s.cue(SHOWN.takes, still(() => { this.taken = true; s.play(this.taker === 'cat' ? 'whoosh' : 'boing'); this.changed(); })); s.cue(SHOWN.sits, still(() => { this.nod = s.clock; s.play('shop_hmm'); })); s.cue(SHOWN.sits + 700, still(() => s.play(laughFor(this.taker)))); s.cue(SHOWN.goes, still(() => s.play('patter')));
    s.cue(SHOWN.over, still(() => { this.gag = null; this.tools(); if (this.eyes.l.clear && this.eyes.r.clear) { this.sees(); return; } this.ask(); }));
  }
  /** He has none now. She is asked, and the frames he would like stand on his nose, dotted. */
  ask() { const s = this.s; if (this.asleep || !this.taken || this.phase !== 'draw') return; this.askAt = s.clock; this.point = { k: this.next, at: s.clock }; tell(s, 'story_glasses_new'); s.cue(900, () => { if (!s.hand && this.phase === 'draw' && !this.lines.length) this.trace(); }); }
  /** The eye to do now. */
  get next() { return this.eyes.l.clear ? 'r' : this.eyes.r.clear ? 'l' : this.eyes.r.round > this.eyes.l.round + .2 ? 'r' : 'l'; }
  /** The dotted frame round one eye, on the page. */
  rim(k, from = -Math.PI / 2, to = Math.PI * 1.5, n = 40) { const [x, y] = this.toPage(FACE[this.who][k]), r = RIM.r * this.fw; return Array.from({ length: n + 1 }, (_, i) => { const a = lerp(from, to, i / n), q = SHAPES[this.shape](a) * r * (this.shape === 'round' ? 1 : 1.12); return [x + Math.cos(a) * q, y + RIM.down * this.fh + Math.sin(a) * q]; }); }
  /** The hand goes along it: all of it, or the bit that is still open. */
  trace(k = this.next) { const e = this.eyes[k], part = e.gap && e.round > .3 && !e.off; this.point = { k, at: this.s.clock }; this.s.point({ road: part ? this.rim(k, e.gap[0] - .25, e.gap[1] + .25, 24) : this.rim(k) }); }
  get seat() { const { w, h, tall } = this.s; return tall ? [w * .80, h * .93] : [w * .885, h * .97]; }
  onTaker(p) { const [x, y] = this.seat; return this.s.clock - this.gag.at > SHOWN.takes && Math.abs(p[0] - x) < .15 && p[1] > y - .34; }
  onAlarm(p) { const a = this.alarm; return this.asleep && Math.abs(p[0] - a.x) < .14 && p[1] > a.y - a.h - .03 && p[1] < a.y + .03; }
  extend(p, hand) { if (this.asleep && hand.inking) this.popBubble(p); if (hand.real) { if (!this.pull && hand.moved > .02) this.s.play('market_pick'); if (hand.moved > .02) { this.pull = p; this.rests = null; } } else if (hand.thing) { hand.thing.at = p; } else if (hand.pair) { hand.pair.x = p[0]; hand.pair.y = p[1]; } }
  cancel(hand) { if (hand.real && this.pull) this.letGo([9, 9]); if (hand.thing) hand.thing.at = null; if (hand.pair) this.dropPair(hand.pair); }
  lift(p, hand) {
    const s = this.s; if (hand.real) { if (this.pull) this.letGo(p); return; } if (hand.thing) { const t = hand.thing; t.at = null; if (this.onFace(p)) this.tryOn(t); else s.play('place'); return; }
    if (hand.pair) { this.dropPair(hand.pair); return; } if (!hand.inking) return;
    const was = { l: this.eyes.l.clear, r: this.eyes.r.clear }; this.lines.push({ c: INKS[(this.lines.length >> 0) % INKS.length], p: hand.points.map(q => this.toFace(q)) }); if (this.lines.length > 24) this.lines.shift(); this.read(); this.changed(); this.tools(); if (this.asleep) { this.stir(); return; }
    if (this.gag) { s.play('ink_step'); return; } const now = this.eyes, better = (now.l.clear && !was.l) || (now.r.clear && !was.r); this.blink = s.clock;
    const got = ['l', 'r'].filter(k => now[k].clear && !was[k]); if (got.length && this.shape !== 'round' && got.some(k => shapeOf(this.around(k)) === this.shape)) { this.suits = s.clock; s.cue(200, () => s.play('sparkle')); }
    if (now.l.clear && now.r.clear) { if (!was.l || !was.r) this.sees(); return; } if (better) { s.play('ink_step'); this.point = { k: this.next, at: s.clock }; s.cue(260, () => s.play('pop')); s.cue(700, () => tell(s, 'story_glasses_other')); return; }
    // Not yet, and why: scribbled over he shakes it off, half way round the rest of it is dotted, beside his eye he looks for it.
    if (now.l.dark || now.r.dark) { s.play('shop_hmm'); s.cue(700, () => this.shakeOff()); return; }
    s.play('ink_hint'); this.nod = s.clock; this.point = { k: this.next, at: s.clock }; s.cue(500, () => { if (this.phase !== 'draw' || s.hand) return; tell(s, 'story_glasses_round'); this.trace(); });
  }
  /** Her points round one eye. */
  around(k) { const f = this.round(FACE[this.who][k]), o = this.round(FACE[this.who][k === 'l' ? 'r' : 'l']); return this.lines.flatMap(l => l.p.map(p => this.round(p))).filter(p => far(p, f) < .26 && far(p, f) < far(p, o)); }
  /** Nobody can see through a scribble. He shakes his head, off it comes, and there is his eye again. */
  shakeOff() {
    const s = this.s; if (this.phase !== 'draw' || s.hand) return; let any = false; while ((this.eyes.l.dark || this.eyes.r.dark) && this.lines.length) { this.falling.push({ l: this.lines.pop(), at: s.clock }); this.read(); any = true; }
    if (!any) return; this.nod = this.shook = s.clock; s.play('spring'); s.cue(300, () => s.play(laughFor(this.who))); this.changed(); this.tools(); s.cue(800, () => { if (!s.hand && this.phase === 'draw') this.trace(); });
  }
  tap(p, hand) {
    const s = this.s; if (hand.pair) { hand.pair.held = false; return; } if (hand.thing) { hand.thing.at = null; this.tryOn(hand.thing); return; }
    if (this.phase === 'share') { const o = this.spots.find(q => far(p, [q.x, q.y - FRIENDS[q.id].h * .5]) < .16); if (o) { const pair = this.pairs?.find(q => !q.on); if (pair && !this.pairs.some(q => q.on === o.id)) { pair.x = o.x; pair.y = o.y - FRIENDS[o.id].h * .74; this.dropPair(pair); } else { o.jump = s.clock; s.play(laughFor(o.id)); } } return; }
    if (this.phase === 'draw' && this.onAlarm(p)) { this.wake(); return; } if (this.asleep) { this.popBubble(p); if (this.onFace(p)) this.stir(); return; }
    if (this.gag) { if (this.onTaker(p)) { this.gag.jump = s.clock; s.play(this.taker === 'cat' ? 'meow' : laughFor(this.taker)); } return; }
    if (this.onReal(p)) { this.shown(this.realAt()); return; } if (this.onFace(p)) { this.blink = s.clock; s.play('squeak'); if (this.taken) { const [l, r] = ['l', 'r'].map(k => far(p, this.toPage(FACE[this.who][k]))), k = l < r ? 'l' : 'r'; this.trace(this.eyes[k].clear ? this.next : k); } else this.patience.fumble(); }   // a tap on his eye is asking how
  }
  undo() { if (this.phase !== 'draw' || !this.lines.length) return false; this.falling.push({ l: this.lines.pop(), at: this.s.clock }); this.read(); this.s.play('ink_undo'); this.changed(); return true; }
  canUndo() { return this.phase === 'draw' && !!this.lines.length; }

  // ------------------------------------------------------------------ fast asleep
  /** It tickles. He nearly wakes, and does not. */
  stir() { const s = this.s; this.nod = s.clock; this.snoreAt = s.clock + 1500;
    if (s.clock < this.tickledUntil) return;
    this.tickledUntil = s.clock + 820;
    s.play([laughFor(this.who, 'cat_laugh'), 'cat_hold', 'pond_lip'][this.lines.length % 3]); }
  nosePoint() { const [x, y] = this.toPage([.5, FACE[this.who].nose]); return [x + .035, y]; }
  popBubble(p) { const s = this.s, n = this.nosePoint(); if (this.phase !== 'draw' || this.bubble < .035 || this.popped || far(p, [n[0] + this.bubble * .8, n[1] - this.bubble * .3]) > this.bubble + .02) return; this.popped = s.clock; s.play('pond_lip'); this.nod = s.clock; }
  /** The kitten is the alarm clock, and she says when. With nothing on his face yet, the kitten only yawns. */
  wake() {
    const s = this.s; this.alarmAt = s.clock; if (!this.lines.length) { s.play('cat_stretch'); return; }
    s.play('meow'); this.phase = 'wow'; this.tools(); s.cue(320, () => { this.up = this.wowAt = s.clock; }); s.cue(1500, () => { this.laughAt = s.clock; s.play(laughFor(this.who, 'cat_chuckle')); });
    s.cue(3500, () => { this.phase = 'share'; this.shareAt = s.clock; this.pairs = null; s.play('patter'); this.changed(); this.tools(); });
  }

  /** Two cookies are not glasses either. He wears whatever she hands him, for as long as he can. */
  tryOn(t) {
    const s = this.s; t.gone = true; this.on = { id: t.id, at: s.clock }; s.play('shop_pop'); s.cue(650, () => s.play('shop_hmm')); s.cue(1350, () => { this.on.off = s.clock; s.play({ cookie: 'munch', ladoo: 'munch', banana: 'munch', socks: 'mandir_choo', kitty: 'meow', duck: 'squeak' }[t.id]); }); s.cue(1700, () => s.play(laughFor(this.who))); s.cue(2200, () => { this.on = null; });
  }
  sees() {
    const s = this.s; this.phase = 'wow'; this.tools(); this.wowAt = s.clock; s.play('ink_done'); s.cue(500, () => s.play('cheer')); s.cue(2100, () => { this.laughAt = s.clock; s.play(laughFor(this.who)); }); s.cue(3300, () => { this.phase = 'share'; this.shareAt = s.clock; this.pairs = null; s.play('patter'); this.changed(); this.tools(); });
  }

  // ------------------------------------------------------------- a pair for everyone
  makePairs() { const [x, y] = this.start0, n = this.friends.length; this.pairs = this.friends.map((id, i) => ({ x: x + (i - (n - 1) / 2) * (this.s.tall ? .22 : .25), y, home: [x + (i - (n - 1) / 2) * (this.s.tall ? .22 : .25), y], on: null })); this.s.cue(900, () => { if (this.phase === 'share' && !this.pairs?.some(q => q.on)) tell(this.s, 'story_glasses_share'); }); }
  loose(p) { return this.pairs?.filter(q => !q.on).find(q => far(p, [q.x, q.y]) < .12) || null; }
  dropPair(q) {
    const s = this.s; q.held = false; const free = this.spots.filter(o => !this.pairs.some(k => k.on === o.id)), o = free.find(f => Math.abs(q.x - f.x) < .15 && q.y > f.y - FRIENDS[f.id].h * 1.08 && q.y < f.y + .02); if (!o) { q.back = s.clock; q.from = [q.x, q.y]; s.play('place'); return; }
    // Near the eyes is on the eyes; anywhere else is where she put them.
    q.on = o.id; q.dx = q.x - o.x; q.dy = (o.y - q.y) / FRIENDS[o.id].h; q.at = s.clock; o.jump = s.clock; const f = FRIENDS[o.id], face = q.dy > .55 && Math.abs(q.dx) < .11; if (face) { q.dx = f.eye[0] * f.h; q.dy = f.eye[1]; q.a = f.a || 0; } s.play(face ? 'sparkle' : 'boing'); s.cue(300, () => s.play(o.id === 'cat' ? 'meow' : laughFor(o.id)));
    if (this.pairs.every(k => k.on)) { this.phase = 'all'; this.earned(this.told()); this.tools(); s.cue(1500, () => { this.finale = s.clock; s.play('step'); }); s.cue(3300, () => { this.found = s.clock; s.play('market_joke'); }); s.cue(4300, () => s.play(laughFor(this.who))); s.cue(6000, () => { this.phase = 'end'; this.done(this.told()); }); }
  }
  told() { return { who: this.who, ...(this.asleep ? { asleep: true } : {}), marks: this.packed() }; }
  packed() { return this.lines.map(l => ({ c: l.c, p: l.p.map(([x, y]) => [Math.round(x * 1000), Math.round(y * 1000)]) })); }
  state() { return this.phase === 'end' ? null : { act: ['share', 'all'].includes(this.phase) ? 1 : 0, ...(this.taken ? { real: true } : {}), marks: this.packed() }; }

  update(dt) {
    const s = this.s; if (this.phase === 'share' && !this.pairs && s.clock - this.shareAt > 700) this.makePairs(); this.falling = this.falling.filter(f => s.clock - f.at < 900);
    if (this.asleep && this.phase === 'draw') { const k = ((s.clock - this.snoreAt) % 3400) / 3400; if (s.clock > this.snoreAt && k < .06 && !this.snored) { this.snored = true; this.popped = 0; if (!s.hand && this.snores < 2) { this.snores++; s.play('wall_snore'); } } if (k > .5) this.snored = false; this.bubble = s.clock < this.snoreAt || this.popped || s.calm ? 0 : .075 * Math.sin(Math.PI * Math.min(1, k * 1.15)) ** 2; }
    if (this.patience.tick(dt, this.phase + this.lines.length + (this.pairs?.filter(q => q.on).length || 0), !!s.hand || !!this.on || !!this.gag || !['draw', 'share'].includes(this.phase))) this.help();
  }
  help() {
    const s = this.s, hmm = () => { if (!this.patience.hushed) s.play('shop_hmm'); }; if (this.phase === 'share') { const q = this.pairs?.find(k => !k.on), o = this.spots.find(f => !this.pairs?.some(k => k.on === f.id)); if (q && o) s.point({ road: [[q.x, q.y], [(q.x + o.x) / 2, (q.y + o.y) / 2 - .15], [o.x, o.y - FRIENDS[o.id].h * .74]] }); return; }
    if (this.asleep) { const a = this.alarm; if (this.lines.length) { this.alarmAt = s.clock; s.point({ tap: [a.x, a.y - a.h * .5] }); return; } const c = this.toPage([.5, FACE[this.who].nose + .10]); s.point({ road: Array.from({ length: 25 }, (_, i) => { const q = i / 24; return [c[0] + (q - .5) * .34, c[1] - Math.abs(Math.sin(q * TAU)) * .035 + .02]; }) }); return; }
    // His own are still up there, and he is asking where they are: that comes first.
    if (!this.taken && !this.lines.length && !this.gag) { hmm(); s.point({ tap: this.realAt() }); return; }
    if (this.eyes.l.dark || this.eyes.r.dark) { this.shakeOff(); return; }
    hmm(); this.trace();
  }

  // -------------------------------------------------------------------- painting
  /** Her glasses at any size, anywhere: shares of the face, centred between the eyes. What she drew on
   *  him asleep may be a moustache: worn, it keeps its place on the face; loose, it hangs by its own middle. */
  pair(b, x, y, w, angle = 0, worn = false) { const c = this.asleep && !worn ? this.heart() : this.middle(), k = this.asleep && worn ? w * 1.4 : w / this.span(), thick = 1, ratio = this.fh / this.fw, co = Math.cos(angle), si = Math.sin(angle); for (const l of this.lines) b.ink(l.p, l.c, Math.max(.0045, .02 * w / .62 * thick), { map: p => { const a = (p[0] - c[0]) * k, d = (p[1] - c[1]) * ratio * k; return [x + a * co - d * si, y + a * si + d * co]; } }); }
  heart() { const all = this.lines.flatMap(l => l.p), mid = i => (Math.min(...all.map(p => p[i])) + Math.max(...all.map(p => p[i]))) / 2; return all.length ? [mid(0), mid(1)] : this.middle(); }
  middle() { const f = FACE[this.who]; return [(f.l[0] + f.r[0]) / 2, (f.l[1] + f.r[1]) / 2]; }
  span() { let lo = 1, hi = 0; for (const l of this.lines) for (const [x] of l.p) { lo = Math.min(lo, x); hi = Math.max(hi, x); } return Math.max(.3, hi - lo); }
  face(b, t) {
    const s = this.s, { ctx } = b, S = s.S, zz = this.asleep && !this.up, nod = this.nod ? clamp((t - this.nod) / 600) : 1, dy = (nod < 1 ? Math.sin(nod * Math.PI * 2) * .012 : 0) + (zz && !s.calm ? Math.sin(t / 540) * .008 : 0) - (this.up && t - this.up < 420 ? .09 * Math.sin((t - this.up) / 420 * Math.PI) : 0), sway = s.calm ? 0 : Math.sin(t / 900) * .004, g = this.gag, specs = !!g && t - g.at > 200 && t - g.at < SHOWN.takes + (this.taker === 'cat' ? 0 : 150), both = specs || this.phase === 'wow' && (!this.asleep || !!this.up), laugh = specs ? t - g.at > SHOWN.laugh : this.laughAt && both, blink = this.blink && t - this.blink < 130, x0 = this.fx - this.fw / 2, y0 = this.fy - this.fh;
    const half = (key, side) => { ctx.save(); ctx.beginPath(); ctx.rect((side ? this.fx + sway : -9) * S, -S, (side ? 9 : this.fx + 9 + sway) * S, S * 9); ctx.clip(); b.put(key, this.fx + sway, this.fy + dy, { h: this.fh }); ctx.restore(); };
    if (laugh) b.put('laugh', this.fx + sway, this.fy + dy + Math.abs(Math.sin(t / 130)) * .01, { h: this.fh }); else if (both) b.put('wow', this.fx + sway, this.fy + dy, { h: this.fh }); else if (this.asleep) b.put('squint', this.fx + sway, this.fy + dy, { h: this.fh }); else { half(this.eyes.l.clear && !blink ? 'wow' : 'squint', 0); half(this.eyes.r.clear && !blink ? 'wow' : 'squint', 1); if (this.eyes.l.clear || this.eyes.r.clear) { ctx.save(); ctx.beginPath(); ctx.rect(0, (this.fy + dy - this.fh * (1 - FACE[this.who].nose)) * S, s.W, s.H); ctx.clip(); b.put('squint', this.fx + sway, this.fy + dy, { h: this.fh }); ctx.restore(); } }
    // The glass: what she closed off shines a little. Scribbled over, it is just dark.
    if (!this.asleep) for (const k of ['l', 'r']) { const e = this.eyes[k]; if (!e.clear && !e.dark) continue; const c = this.toPage(e.at); ctx.save(); ctx.beginPath(); const n = e.edge.length; let any = e.r; for (let i = 0; i <= n; i++) { const d = e.edge[i % n]; if (d < Infinity) any = d; const a = (i % n + .5) / n * TAU, q = [c[0] + Math.cos(a) * any * this.fw, c[1] + Math.sin(a) * any * this.fw]; ctx[i ? 'lineTo' : 'moveTo'](q[0] * S, q[1] * S); } ctx.fillStyle = e.dark ? 'rgba(34,24,44,.82)' : 'rgba(210,240,255,.30)'; ctx.fill(); if (!e.dark) { ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = S * .014; ctx.beginPath(); ctx.moveTo((c[0] - .07) * S, (c[1] + .02) * S); ctx.lineTo((c[0] - .01) * S, (c[1] - .07) * S); ctx.stroke(); } ctx.restore(); }
    for (const l of this.lines) b.ink(l.p, l.c, .022, { map: p => { const q = this.toPage(p); return [q[0] + sway, q[1] + dy]; } });
    this.frames(b, t, sway, dy);
    void x0; void y0;
    const c = this.toPage(this.middle()), nose = [c[0] + sway, c[1] + .015 + dy], wide = this.fw * .62;
    this.offer = [nose, wide]; if (g || this.taken) return;
    const [hx, hy] = this.realAt(), rest = [hx + sway, hy + dy], w = this.rests ? wide : .27, slip = this.slip;
    if (this.pull) { const k = clamp((this.pull[1] - rest[1]) / .25); b.put('real', this.pull[0], this.pull[1], { w: lerp(.27, wide, k), v: .5, angle: s.calm ? 0 : Math.sin(t / 110) * .05 }); return; }
    const k = slip ? clamp((t - slip.home) / 420) : 1, e = pop(k); if (k >= 1) { b.put('real', rest[0], rest[1], { w, v: .5, angle: -.06 }); return; }
    b.put('real', lerp(slip.from[0], rest[0], e), lerp(slip.from[1], rest[1], e) - .05 * Math.sin(Math.PI * k), { w: lerp(wide, w, k), v: .5, angle: -.06 - (1 - k) * .8 });
  }
  /** The frames he would like, dotted, until she has drawn them: always there at first, later only when she stops. */
  frames(b, t, sway, dy) {
    if (this.asleep || this.gag || this.phase !== 'draw' || !(this.taken || this.lines.length)) return; const { ctx } = b, S = this.s.S, lately = this.point && t - this.point.at < 4200; if (!this.traced && !lately) return;
    const inn = this.askAt ? ease((t - this.askAt) / 500) : 1, now = this.next; ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const k of ['l', 'r']) { const e = this.eyes[k]; if (e.clear) continue; const part = e.round > .3 && e.gap && !e.off, pts = part ? this.rim(k, e.gap[0] - .1, e.gap[1] + .1, 24) : this.rim(k), hot = k === now, beat = this.s.calm ? .5 : .5 + .5 * Math.sin(t / 240);
      for (const [c, w] of [['#fff8e2', .024], [hot ? INKS[this.lines.length % INKS.length] : 'rgba(75,44,37,.7)', .014]]) { ctx.globalAlpha = inn * (hot ? 1 : .6); ctx.strokeStyle = c; ctx.lineWidth = S * w * (hot ? 1 + .18 * beat : 1); ctx.setLineDash([S * .022, S * .026]); ctx.beginPath(); pts.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo']((q[0] + sway) * S, (q[1] + dy) * S)); ctx.stroke(); } }
    ctx.restore();
  }
  /** His real ones, from his hair to his nose, and then away on somebody else. */
  shownOff(b, t, nose, wide) {
    const s = this.s, g = this.gag, q = t - g.at, cat = this.taker === 'cat', f = FRIENDS[this.taker], h = f.h * 1.12, [sx, sy] = this.seat, small = f.w * 1.5, eye = (x, y) => [x + f.eye[0] * h, y - f.eye[1] * h], real = (p, w, a) => b.put('real', p[0], p[1], { w, v: .5, angle: a });
    if (q < SHOWN.takes) { const k = ease(q / 220); real([lerp(g.from[0], nose[0], k), lerp(g.from[1], nose[1], k)], lerp(.27, wide, k), -.05); }
    if (q < SHOWN.comes) return; const out = clamp((q - SHOWN.goes) / (SHOWN.over - SHOWN.goes)), jump = g.jump ? .05 * Math.sin(Math.PI * clamp((t - g.jump) / 420)) : 0;
    if (cat && q < SHOWN.sits) { // over his nose in one leap, and they are gone
      const one = clamp((q - SHOWN.comes) / (SHOWN.takes - SHOWN.comes)), two = clamp((q - SHOWN.takes) / (SHOWN.sits - SHOWN.takes)), y0 = s.h * .9, x = two ? lerp(nose[0], sx, two) : lerp(-.2, nose[0], one), y = two ? lerp(nose[1], sy - .12, two * two) : lerp(y0, nose[1], ease(one)) - .05 * Math.sin(Math.PI * one); b.put('t-come', x, y + .06, { h: .27, v: .5, angle: two ? .25 * two : -.35 * (1 - one) }); if (two) real([x + .075, y + .005], small, .1); return;
    }
    if (!cat && q < SHOWN.sits) { // up he comes with his paw out, and is given them
      const k = pop((q - SHOWN.comes) / 380), y = sy + (1 - k) * .45, u = clamp((q - SHOWN.takes) / (SHOWN.sits - SHOWN.takes)), e = eye(sx, sy); b.put('t-come', sx, y, { h, shade: .3, flip: true }); if (u) real([lerp(nose[0], e[0], u), lerp(nose[1], e[1], u) - .16 * Math.sin(Math.PI * u)], lerp(wide, small, u), u * TAU + f.a * u); return;
    }
    const hop = s.calm ? 0 : Math.abs(Math.sin(q / 150)) * (out ? .05 : .012), x = sx + ease(out) * .55, y = sy - hop - jump, e = eye(x, y); b.put('t-sit', x, y, { h, shade: .3 }); real(e, small, f.a);
  }
  /** The bubble at his nose, the z's, and the kitten waiting to be asked. */
  sleep(b, t) {
    const s = this.s, { ctx } = b, S = s.S, a = this.alarm, ring = this.alarmAt ? clamp((t - this.alarmAt) / 620) : 1, woke = !!this.up;
    b.put(woke ? 'cat-ha' : 'cat-wait', a.x, a.y - (ring < 1 ? .06 * Math.sin(Math.PI * ring) : 0), { h: a.h * (woke ? .94 : 1), shade: .3, angle: ring < 1 && !s.calm ? Math.sin(ring * 26) * .06 : 0 }); if (woke || this.phase !== 'draw') return;
    const n = this.nosePoint(), r = this.bubble; if (r > .006) { const x = (n[0] + r * .8) * S, y = (n[1] - r * .3) * S; ctx.save(); ctx.beginPath(); ctx.arc(x, y, r * S, 0, TAU); ctx.fillStyle = 'rgba(214,240,255,.5)'; ctx.fill(); ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = S * .005; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, r * .68 * S, Math.PI * 1.1, Math.PI * 1.5); ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = S * .008; ctx.lineCap = 'round'; ctx.stroke(); ctx.restore(); }
    if (this.popped && t - this.popped < 420) { const k = (t - this.popped) / 420; for (let i = 0; i < 7; i++) b.dot(n[0] + .06 + Math.cos(i / 7 * TAU) * .11 * k, n[1] - .02 + Math.sin(i / 7 * TAU) * .11 * k, .008 * (1 - k), 'rgba(190,230,255,.95)'); }
    const top = this.toPage([.86, .20]); if (t > this.snoreAt) for (let i = 0; i < 3; i++) { const k = s.calm ? .3 + i * .22 : ((t - this.snoreAt) / 3400 + i / 3) % 1, x = top[0] + k * .16 + Math.sin(k * 7) * .015, y = top[1] - k * .20, z = (.022 + .026 * k); ctx.save(); ctx.globalAlpha = Math.min(1, k * 6, (1 - k) * 3); ctx.lineJoin = ctx.lineCap = 'round'; for (const [c, q] of [['#4b2c25', .017], ['#fff6cf', .009]]) { ctx.strokeStyle = c; ctx.lineWidth = q * S; ctx.beginPath(); ctx.moveTo((x - z) * S, (y - z) * S); ctx.lineTo((x + z) * S, (y - z) * S); ctx.lineTo((x - z) * S, (y + z) * S); ctx.lineTo((x + z) * S, (y + z) * S); ctx.stroke(); } ctx.restore(); }
  }
  wearing(b, t) {
    const o = this.on; if (!o) return; const s = this.s, k = pop((t - o.at) / 300), q = o.off ? clamp((t - o.off) / 800) : 0, f = FACE[this.who], [l, r] = [this.toPage(f.l), this.toPage(f.r)], sh = s.calm ? 0 : Math.sin(t / 40) * .006 * (1 - q);
    if (['cookie', 'ladoo'].includes(o.id)) { for (const c of [l, r]) if (q < .35) b.put(o.id, lerp(c[0], (l[0] + r[0]) / 2, q * 2.5) + sh, lerp(c[1], c[1] + .22, q * 2.5), { w: .19 * k * (1 - q), v: .5 }); return; }
    const m = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2], w = { socks: .42, banana: .40, kitty: .34, duck: .30 }[o.id]; b.put(o.id, m[0] + sh + q * .5, m[1] - q * .5 + q * q * 1.2, { w: w * k, v: .5, angle: o.id === 'banana' ? Math.PI + q * 5 : q * 5 });
  }
  paint(b, t) {
    const s = this.s, { w } = s;
    if (['draw', 'wow'].includes(this.phase)) {
      this.face(b, t); if (this.asleep) this.sleep(b, t); this.wearing(b, t); for (const f of this.falling) { const k = (t - f.at) / 900; b.ink(f.l.p, f.l.c, .022, { map: p => { const q = this.toPage(p); return [q[0] + Math.sin(k * 9) * .02, q[1] + 1.4 * k * k]; }, alpha: 1 - k }); }
      const hand = s.hand; if (hand?.inking && hand.moved > .01) b.ink(hand.points, INKS[this.lines.length % INKS.length], .022);
      if (this.phase === 'draw') for (const o of this.tray) { if (o.gone) continue; const at = o.at || [o.x, o.y], up = o.at ? .05 : s.calm ? 0 : Math.sin(t / 600 + o.x * 5) * .006; b.put(o.id, at[0], at[1] - up, { w: .19, v: .5, shade: 0, angle: o.at ? Math.sin(t / 120) * .08 : 0 }); } if (this.gag) this.shownOff(b, t, ...this.offer); return;
    }
    // Everybody in a row, and her glasses to give away.
    const inn = ease((t - this.shareAt) / 800); for (const o of this.spots) { const f = FRIENDS[o.id], q = this.pairs?.find(k => k.on === o.id), j = o.jump ? clamp((t - o.jump) / 460) : 1, dance = this.finale && !s.calm ? Math.abs(Math.sin((t - this.finale) / 230 + o.x * 5)) * .03 : 0; const out = this.finale ? ease((t - this.finale) / 500) : 0, part = s.tall ? (o.y > s.h * .7 ? (o.x < w / 2 ? .14 : .87) : o.x / w) : [o.x / w, .27, .73, o.x / w][this.spots.indexOf(o)], x = lerp(o.x, part * w, out) + (o.x < w / 2 ? -1 : 1) * (1 - inn) * .7, y = o.y - (j < 1 ? .05 * Math.sin(Math.PI * j) : 0) - dance; b.put((q ? 'w-' : 'f-') + o.id, x, y, { h: f.h, shade: .32 }); if (this.taken && o.id === this.taker) { this.takerAt = [x + f.eye[0] * f.h, y - (f.eye[1] + (q ? .21 : 0)) * f.h]; if (!this.found) b.put('real', ...this.takerAt, { w: f.w * 1.5, v: .5, angle: f.a }); } if (q) this.pair(b, x + q.dx, y - q.dy * f.h, f.w, (q.a || 0) + (q.a === undefined ? Math.sin(t / 300 + x) * .09 : 0), true); }
    for (const q of this.pairs || []) { if (q.on) continue; if (q.back) { const k = ease((t - q.back) / 300); q.x = lerp(q.from[0], q.home[0], k); q.y = lerp(q.from[1], q.home[1], k); if (k >= 1) q.back = 0; } const bob = q.held || s.calm ? 0 : Math.sin(t / 420 + q.home[0] * 6) * .012; this.pair(b, q.x, q.y + bob, q.held ? .22 : .18, q.held ? Math.sin(t / 130) * .08 : 0); }
    // And up he comes between them, wearing hers. Then the ones on his head fall down.
    if (this.finale) {
      const k = pop((t - this.finale) / 520), h = s.tall ? .66 : .54, fw = h * this.fw / this.fh, x = w * .5, y = s.h + .06 + (1 - k) * h, f = this.found ? clamp((t - this.found) / 420) : 0, bob = s.calm ? 0 : Math.abs(Math.sin(t / 170)) * .012, face = FACE[this.who], up = y - h - bob;
      b.put('laugh', x, y - bob, { h }); for (const l of this.lines) b.ink(l.p, l.c, .016, { map: p => [x - fw / 2 + p[0] * fw, up + p[1] * h] });
      const z = up + face.l[1] * h + .015, e = ease(f), from = this.taken ? this.takerAt : this.rests ? [x + (this.rests[0] - .5) * fw, up + this.rests[1] * h] : [x, up + face.hair[1] * h + .02]; if (this.taken && !this.found) return;
      b.put('real', lerp(from[0], x, e), lerp(from[1], z, e) - (f > 0 && f < 1 ? (this.taken ? .2 : .07) * Math.sin(Math.PI * f) : 0), { w: fw * lerp(this.taken ? .3 : this.rests ? .62 : .36, .62, e), v: .5, angle: f >= 1 ? .09 : this.taken ? f * TAU : -.06 });
    }
  }
}
