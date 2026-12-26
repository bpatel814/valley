// chase.js - Daddy is going to get her. The lawn between two problems on the way after Chellar.
//
// Her finger is Rayna running, with Bear on her back, and Daddy comes after her along the very
// line she draws. Every loop in it winds round him as he comes out of it. When he has as many
// turns as he can take he goes over, a ball of her wool with a head and two feet, and rolls.
// Then it is her turn to tickle him. If she stops, he dives, and she is the one who is tickled:
// that costs nothing and is as good. The rope stays on him.
//
// What she gets better at is loops: joined up, one after another, in one go, and later big
// enough for him. Each ball of wool lands on the hedge and stays there, as big as her run was long.
// run.js says who gets whom. This file only shows it.
import { WayScene, clamp, ease, lerp } from './scene.js';
import { Chase, RUN } from './run.js';
import { strand, dye } from './wool.js';

const TAU = Math.PI * 2, C = 'next/chase/', F = 'next/fire/', P = 'people/', far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const CHASE_FILES = Object.freeze({
  'run1-r': C + 'rayna-run1', 'run2-r': C + 'rayna-run2', 'leap-r': C + 'rayna-leap', 'giggle-r': C + 'rayna-giggle', 'look-r': C + 'rayna-look', 'cheer-r': C + 'rayna-cheer',
  run1: C + 'daddy-run1', run2: C + 'daddy-run2', dive: C + 'daddy-dive', sneak: C + 'daddy-sneak', stiff: C + 'daddy-stiff', stifflaugh: C + 'daddy-stiff-laugh', flop: C + 'daddy-flop', caught: C + 'caught', yarn: C + 'yarn', dizzy: C + 'daddy-dizzy', feet: C + 'daddy-feet', hidden: C + 'daddy-blanket',
  back: 'next/stories/walk-back', walk1: 'next/stories/walk-a', walk2: 'next/stories/walk-b', front: P + 'daddy/tada', eyes: P + 'daddy/counting', cow: P + 'daddy/cow', duck: P + 'daddy/duck', wet: F + 'daddy-wet', boo: 'next/stories/pop-tongue', tickle: P + 'daddy/tickle', proud: P + 'daddy/proud',
  pool: F + 'pond', flowers: F + 'flowerbed', 'flowers-used': F + 'flowerbed-empty', wash: F + 'laundry', 'wash-used': F + 'laundry-empty', marigold: F + 'marigold', sock: F + 'sock', dada: P + 'dada/gallop', ba: P + 'ba/purse', mama: P + 'mama/trumpet', veer: P + 'veer/chasing', chellar: 'gags/chellar-trot',
  'mama-fan': P + 'mama/kite-cheer', 'ba-fan': P + 'ba/kite-cheer', 'dada-fan': P + 'dada/kite-cheer', 'veer-fan': P + 'veer/kite-cheer', 'hiralba-fan': P + 'hiralba/cheer',
});
/** Who comes to look over the hedge when she has won, how tall they are. */
const FANS = [['mama', .97], ['dada', 1], ['veer', .74], ['ba', .95], ['hiralba', .95]];
/** How tall each painting stands, so that his head is the same size in all of them. 1 is Daddy standing. */
const TALL = { run1: .87, run2: .87, dive: .64, sneak: 1.05, stiff: 1, stifflaugh: .98, flop: .50, back: 1, walk1: 1, walk2: 1, front: 1.24, hidden: 1.04, eyes: 1.02, cow: .72, duck: .98, wet: 1, tickle: 1.02, proud: 1.02,
  'run1-r': .95, 'run2-r': .95, 'leap-r': .88, 'giggle-r': 1, 'look-r': 1, 'cheer-r': 1, dada: .94, ba: .92, mama: .95, veer: .66, chellar: .36 };
/** Where the top of his hair is in each: how far across from his feet, and how far up. For what he wears. */
const CROWN = { front: [0, .78], eyes: [.01, .98], tickle: [0, .96], cow: [.24, .97], duck: [-.05, .88], wet: [-.03, .97], sneak: [-.05, .97], run1: [-.08, .98], run2: [-.08, .98], dive: [.18, .95], flop: [.10, .96], walk1: [-.05, .98], walk2: [-.05, .98] };
/** And his waist, where the rope goes: how far across from the middle, and how wide he is from there. Seen from the side he is thinner. */
const WAIST = { run1: [-.045, .70], run2: [-.045, .70], sneak: [-.10, .72], walk1: [-.02, .66], walk2: [-.02, .66], duck: [0, 1.1] };
export const HIM = .30, HER = .215;
/**
 * Pure. The chase after `won` others: how many turns he takes, how he comes, what lies about on the
 * lawn, who runs along, and how big a loop has to be. One new thing at a time.
 */
export const ROUNDS = Object.freeze([
  { need: 3, how: 'run' }, { need: 3, how: 'run', things: ['pool'] }, { need: 4, how: 'back', things: ['pool'] }, { need: 4, how: 'run', things: ['flowers'], crew: ['dada'] },
  { need: 5, how: 'spin', things: ['wash'] }, { need: 5, how: 'run', things: ['pool', 'wash'], crew: ['dada', 'ba', 'chellar'], big: 1 }, { need: 6, how: 'cow', things: ['flowers', 'pool'], big: 1 }, { need: 6, how: 'duck', things: ['wash', 'pool'], crew: ['veer', 'mama'], big: 1 },
].map(Object.freeze));
export function roundOf(won) {
  const last = ROUNDS.length, r = ROUNDS[won < last ? won : 2 + (won - 2) % (last - 2)], more = won < last ? 0 : 1 + Math.floor((won - last) / (last - 2));
  return { things: [], crew: [], big: 0, ...r, need: Math.min(10, r.need + more) };
}
/** Where things lie: clear of both of them at the start and of her crayons. In shares of the lawn. */
const SPOTS = { wide: [[.76, .70], [.60, .24], [.30, .20]], tall: [[.70, .72], [.72, .20], [.28, .30]] };
const HATS = { flowers: 'marigold', wash: 'sock' }, MESS = { pool: 'splash', flowers: 'pine_rustle', wash: 'wool_flap' };
const YARD = { yard: { hedge: .245, lawn: .335 }, 'yard-tall': { hedge: .222, lawn: .265 } };

/** Held upright there is height to spare and no width: everybody is that much bigger and nearer, and so is every distance between them. 1 lying down. */
export const nearer = (W, H, most = 1.42) => clamp(H / W, 1, most);
export function chaseLayout(W, H, img) {
  // `S`: what one unit is in pixels. All of the chase is measured in it: him, her, the wool, how far he keeps behind.
  const z = nearer(W, H), S = Math.min(W, H) * z, tall = W / H < .92, art = YARD[tall ? 'yard-tall' : 'yard'], iw = img?.width || (tall ? 1024 : 1536), ih = img?.height || (tall ? 1536 : 1024), k = Math.max(W / iw, H / ih) * (tall ? 1 + (z - 1) * .5 : 1), top = (H - ih * k) * (tall ? .25 : .4);
  const w = W / S, h = H / S, lawn = (top + art.lawn * ih * k) / S, side = .07 + (z - 1) * .035, room = [side, Math.max(lawn, .16), w - side, h - .035], y = v => lerp(room[1], room[3], v);
  return { W, H, S, z, w, h, tall, k, top, iw, ih, room, hedge: (top + art.hedge * ih * k) / S, left: 0, width: S, grass: H, over: w * (tall ? .50 : .36), size: S * HER, bear: HER, ink: Math.max(11, S * .021), toPage: p => [p[0] * S, p[1] * S], toGap: (x, y) => [x / S, y / S],
    him: [w * (tall ? .19 : .10), y(tall ? lerp(.52, .34, (z - 1) / .42) : .52)], her: [w * (tall ? .48 : .42), y(tall ? lerp(.52, .77, (z - 1) / .42) : .52)] };
}
/** The way shown to her: on from where she stands, and round one loop. `loop` on the list says which of its points are the loop. */
export function guideFrom([x, y], room, turn = 0) {
  const [x0, y0, x1, y1] = room;
  const way = x1 - x > .55 || x1 - x > x - x0 ? 1 : -1, r = clamp((way > 0 ? x1 - x : x - x0) * .17, .085, .10), cx = x + way * (r + clamp((way > 0 ? x1 - x : x - x0) * .32, .1, .28)), base = clamp(y + (turn % 2 ? .05 : -.02), y0 + r * 2 + .04, y1 - .03), out = [];
  for (let i = 0; i <= 8; i++) out.push([lerp(x + way * .05, cx, i / 8), lerp(y, base, ease(i / 8))]);
  for (let i = 1; i <= 26; i++) { const a = i / 26 * TAU; out.push([cx + way * r * Math.sin(a), base - r + r * Math.cos(a)]); }
  const end = clamp(cx + way * (r + .24), x0 + .05, x1 - .05); for (let i = 1; i <= 7; i++) out.push([lerp(cx, end, i / 7), base]); out.loop = [8, 34]; return out;
}
/** The way shown when something new lies on the lawn: straight through it and out on the other side. No loop: one new thing at a time. */
export function guideThrough([x, y], [x0, y0, x1, y1], thing) {
  const dx = thing.x - x, dy = thing.y - y, d = Math.hypot(dx, dy) || 1, end = [clamp(thing.x + dx / d * .22, x0, x1), clamp(thing.y + dy / d * .10, y0, y1)], bend = (dx > 0 ? -1 : 1) * Math.min(.07, d * .16), mid = [x + dx * .5 - dy / d * bend, y + dy * .5 + dx / d * bend];
  const a = Array.from({ length: 19 }, (_, i) => { const t = i / 18, u = 1 - t; return [u * u * x + 2 * u * t * mid[0] + t * t * thing.x, u * u * y + 2 * u * t * mid[1] + t * t * thing.y]; }); return [...a, ...Array.from({ length: 8 }, (_, i) => [lerp(thing.x, end[0], (i + 1) / 8), lerp(thing.y, end[1], (i + 1) / 8)])];
}

export class ChaseAct extends WayScene {
  constructor(options) {
    super(options); const { chase = {}, wonOne = () => {}, trip = true, crayon = () => '#d7413b' } = options; this.crayon = crayon;
    Object.assign(this, { wonOne, trip, won: chase.won || 0, balls: (chase.balls || []).slice(-9) }); this.caughtBefore = chase.caught || 0; this.met = this.won > 0 || this.caughtBefore > 0;
    this.lines = []; this.phase = 'intro'; this.fx = []; this.ropes = []; this.strokes = []; this.hugs = 0; this.loopless = 0; this.told_ = {}; this.scale = 1; this.tickles = 0; this.crew = [];
  }
  place(W, H) { const tall = W / H < .92; return chaseLayout(W, H, this.images[tall ? 'yard-tall' : 'yard']); }
  layout(W, H) {
    const was = this.L; super.layout(W, H); const { L } = this; if (!this.game) { this.setUp(L.him, L.her); return; }
    // Turned round in her hands: everybody keeps their place on the lawn, and he starts his run again.
    const move = p => { const [a, b, c, d] = was.room, [x0, y0, x1, y1] = L.room; return [lerp(x0, x1, clamp((p[0] - a) / (c - a))), lerp(y0, y1, clamp((p[1] - b) / (d - b)))]; };
    if (was.W === W && was.H === H) return; const g = this.game, turns = g.turns; this.ball && Object.assign(this.ball, { at: move(this.ball.at), from: move(this.ball.from), to: move(this.ball.to), wall: move(this.ball.wall) });
    if (g.state !== 'won') { this.setUp(move(g.him.at), move(g.her.at)); this.game.turns = turns; } else { g.room = L.room; for (const w of [g.way]) w.p = w.p.map(move); } this.guide = this.demo = null;
  }
  setUp(him, her) {
    const r = this.round = roundOf(this.won), { L } = this, spots = SPOTS[L.tall ? 'tall' : 'wide'], [x0, y0, x1, y1] = L.room; if (far(him, her) < .28) him = L.him.slice();
    const things = r.things.map((kind, i) => { const [u, v] = spots[(i + this.won) % spots.length]; return { kind, x: lerp(x0, x1, u), y: lerp(y0, y1, v), r: .072 }; });
    this.game = new Chase({ him, her, need: r.need, least: (r.big ? .0055 : RUN.loop) / L.z ** 1.6, room: L.room, things, brave: true, patience: this.met ? 9000 : 13000 });
    this.clearOf(her, him); this.crew = r.crew.map((who, i) => ({ who, s: -1, at: [him[0] - .1 * (i + 1), him[1] + (i % 2 ? .04 : -.03)], face: 1 })); this.face = { him: 1, her: 1 }; this.step_ = this.pace_ = 0; this.strokes = []; this.hat = null; this.wetTill = 0; this.quiet = 0; this.level = 0;
  }
  /** Nothing lies where somebody is standing: it is somewhere else on the lawn instead. */
  clearOf(...who) {
    const { L } = this, [x0, y0, x1, y1] = L.room, spots = SPOTS[L.tall ? 'tall' : 'wide'].map(([u, v]) => [lerp(x0, x1, u), lerp(y0, y1, v)]), { things } = this.game, free = (p, t) => who.every(q => far(p, q) > .24) && things.every(o => o === t || far(p, [o.x, o.y]) > .26);
    for (const t of things) if (!free([t.x, t.y], t)) { const p = spots.find(s => free(s, t)); if (p) [t.x, t.y] = p; else t.gone = true; } this.game.things = things.filter(t => !t.gone);
  }
  get over() { return !!this.leaving; }
  get busy() { return !!this.live; }
  /** Somebody is running: her crayons keep out of the way. */
  get running() { return this.phase === 'over' || (this.phase === 'ball' && !this.ball?.burst) || (this.phase === 'chase' && !['wait', 'count', 'hug'].includes(this.game.state)); }
  get fled() { return this.phase === 'chase'; }
  once(key) { if (this.told_[key] || this.live) return; this.told_[key] = 1; this.say(key); }

  // ------------------------------------------------------------------ her hand
  begin(p, color) {
    if (this.leaving) return false; if (this.phase === 'intro') this.skipIntro(); this.quiet = 0; if (this.demo) { this.demo = null; this.skein = null; }
    if (this.catShown && this.onCat(p)) { this.goAfter(); return false; }
    this.live = { c: color, p: [p], from: null, moved: 0, rub: 0 };
    if (this.phase === 'ball') { this.tickle(p); return true; }
    this.game.down(p); return true;
  }
  extend(p) {
    const line = this.live; if (!line) return; const last = line.p.at(-1), d = far(last, p); if (d < .003) return; line.moved += d; line.p.push(p);
    if (this.phase === 'ball') { line.rub += d; if (line.rub > .10) { line.rub = 0; this.tickle(p); } return; }
    const from = this.game.way.total; this.game.move(p); if (this.game.way.total > from) this.color(line, from); this.hear();
  }
  color(line, from) { if (!line.piece) { line.piece = { c: line.c, from, to: from }; this.strokes.push(line.piece); } line.piece.to = this.game.way.total; }
  lift(discarded = false) {
    const line = this.live; this.live = null; if (!line) return; if (this.phase === 'ball') return;
    const tap = line.moved < .02; if (tap && !discarded && this.poked(line.p[0])) { this.game.touch = null; this.game.lead = null; return; }
    const from = this.game.way.total; this.game.up(tap && !discarded); if (tap && this.game.way.total > from) this.strokes.push({ c: line.c, from, to: this.game.way.total }); this.hear();
  }
  undo() { return false; }
  miss() {}
  greet() {}
  /** A tap on one of them. */
  poked(p) {
    const g = this.game, hit = (at, tall, d = this.depth(at[1])) => Math.abs(p[0] - at[0]) < tall * d * .36 && p[1] < at[1] + .03 && p[1] > at[1] - tall * d;
    if (g.state === 'hug' && hit(...this.hugSpot())) { this.hugAt = this.clock; this.play('giggle'); this.sparkle([p[0], p[1]], 5); return true; }
    if (hit(g.him.at, HIM)) { this.jumpHim = this.clock; this.play('laugh_daddy'); return true; }
    if (hit(g.her.at, HER)) { this.jumpHer = this.clock; this.play('laugh_rayna'); return true; } return false;
  }

  // ---------------------------------------------------------------- how it begins
  /**
   * They are still after the blanket: Chellar comes by with it, Rayna and Bear behind him, and over the hedge he
   * goes. What comes back over it is the blanket, with Daddy's glasses on it and Daddy's legs under it. He throws
   * it off, Chellar has it again, and now it is Daddy she has to think about. (She knows him? Then only his face,
   * and he comes.)
   */
  tickIntro() {
    const t = this.clock, quick = this.met || !this.trip; if (this.calm) return this.skipIntro();
    const step = (n, at, fn) => { if (t >= at && (this.beat || 0) < n) { this.beat = n; fn(); } }, land = () => { this.play('shop_thunk'); this.fx.push({ kind: 'dust', x: this.L.him[0], y: this.L.him[1], at: this.clock, ms: 700 }); }, laugh = () => { this.play('laugh_daddy'); this.tellGet(); };
    if (this.trip) { step(1, 0, () => { this.play('cat_steps'); this.dash = this.clock; if (!quick) this.later(260, () => this.play('patter')); }); step(2, quick ? 640 : 960, () => { this.play('pine_rustle'); this.rustle = this.clock; }); }
    if (quick) {
      const [face, ha, jump, down, end] = this.trip ? [720, 940, 1080, 1510, 1650] : [250, 580, 800, 1280, 1450]; step(3, face, () => { this.peekIn = this.clock; this.play('cat_peek'); }); step(4, ha, laugh); step(5, jump, () => { this.vault = this.clock; this.play('whoosh'); }); step(6, down, land); if (t > end) this.skipIntro(); return;
    }
    step(3, 1160, () => { this.hidden = this.clock; this.play('cat_peek'); }); step(4, 1760, () => { this.vault = this.clock; this.play('whoosh'); }); step(5, 2240, land);
    step(6, 2620, () => { this.off_ = this.clock; this.play('pop'); laugh(); }); if (t > 3250) this.skipIntro();
  }
  /** Where Rayna is while she runs in after Chellar; null when she is there. */
  runIn() { if (this.phase !== 'intro' || !this.trip || this.met) return null; const u = clamp((this.clock - 130) / 1000); return u < 1 ? [lerp(-.16, this.L.her[0], 1 - (1 - u) ** 1.5), this.L.her[1]] : null; }
  tellGet() { if (!this.told_.get) { this.told_.get = 1; this.say('chase_get'); } }
  skipIntro() { if (this.phase !== 'intro') return; this.phase = 'chase'; this.cameAt = this.clock; this.tellGet(); if (this.won < 1) this.hint(2); else if (this.won < 5 && this.game.things.length) this.hint(1); }
  hint(level) { const g = this.game; if (!['wait', 'run'].includes(g.state)) return; this.level = level; const thing = !this.loopless && g.things.find(t => !t.used), pts = thing ? guideThrough(g.her.at, this.L.room, thing) : guideFrom(g.her.at, this.L.room, this.hugs); this.guide = { pts, at: this.clock }; this.demo = level > 1 && pts.loop && !this.calm ? { pts, at: this.clock, heard: 0 } : null; }

  // ------------------------------------------------------------------- what happens
  hear() { for (const n of this.game.step(0, !!this.live)) this.happen(n); }
  happen({ what, loop, n, thing, ran, drew }) {
    const g = this.game, at = g.him.at;
    if (what === 'loop') { this.guide = null; this.fx.push({ kind: 'ring', pts: loop.pts, at: this.clock, ms: 620 }); loop.lit = this.clock; this.play('ink_step'); this.loopless = 0; }
    if (what === 'off') { this.play('patter'); this.level = 0; }
    if (what === 'creep') { this.play('shh'); }
    if (what === 'near') { this.play('giggle'); }
    // Nearly! She jumps, and he laughs himself silly. Heard the first few times only.
    if (what === 'lunge') { this.startled = this.clock + 90; if ((this.lunges = (this.lunges || 0) + 1) < 4) { this.play('whoosh'); this.later(110, () => this.play('giggle')); } }
    if (what === 'haha' && this.lunges < 4) this.play('laugh_daddy');
    if (what === 'wrap') { const c = this.colorAt(loop.to - .01); this.ropes.push({ c, pts: loop.pts, mid: loop.mid, at: this.clock, n: this.ropes.length }); this.play('spring'); this.later(210, () => this.play('boing')); this.later(330, () => this.count(n)); }
    if (what === 'hop') { this.hopAt = this.clock; this.play('shop_hop'); this.later(260, () => this.play('laugh_daddy')); this.once('chase_big'); }
    if (what === 'wig') { const near_ = g.way.part(Math.max(g.mine, loop.from - .5), loop.to); this.messy = null; this.hat = { c: this.colorAt(loop.to - .01), p: near_ }; this.play('spring'); this.later(240, () => this.play('laugh_daddy')); this.fx.push({ kind: 'dust', x: at[0], y: at[1], at: this.clock, ms: 700 }); }
    if (what === 'mess') { this.guide = null; this.messy = thing; thing.at = this.clock; this.play(MESS[thing.kind]); if (thing.kind === 'pool') this.wetTill = this.clock + 9000; else this.hat = HATS[thing.kind]; this.later(420, () => this.play(thing.kind === 'flowers' ? 'mandir_choo' : 'laugh_daddy')); this.fx.push({ kind: thing.kind, x: thing.x, y: thing.y, at: this.clock, ms: 1100 }); }
    if (what === 'dive') this.play('whoosh');
    if (what === 'flop') { this.play('shop_thunk'); this.fx.push({ kind: 'dust', x: at[0], y: at[1], at: this.clock, ms: 700 }); this.later(320, () => this.play('laugh_daddy')); this.later(200, () => this.play('laugh_rayna')); }
    if (what === 'caught') { this.hugs++; if (drew && !this.ropes.length) this.loopless++; this.strokes = []; this.hugAt = this.clock; this.play('laugh_rayna'); this.later(260, () => this.play('laugh_daddy')); this.later(1300, () => this.play('baby_laugh')); this.sparkle([at[0], at[1] - .2], 8); this.once('cat_tickle'); this.wonOne({ caught: 1 }); this.guide = null; if (this.hugs > 1) this.showCat(2600); }
    if (what === 'free') { this.play('pop'); this.freed = this.clock; }
    if (what === 'coming') { this.play('laugh_daddy'); this.quiet = 0; const fresh = this.game.things.some(q => !q.used && !(this.shown ||= new Set()).has(q.kind)); if (this.loopless || fresh || (this.won < 1 && !this.ropes.length)) { for (const q of this.game.things) (this.shown ||= new Set()).add(q.kind); this.later(350, () => { if (this.game.state === 'wait') { this.hint(this.loopless > 1 ? 2 : 1); if (this.loopless) this.once('chase_loop'); } }); } }
    if (what === 'won') this.wind(ran);
  }
  later(ms, fn) { (this.soon ||= []).push({ at: this.clock + ms, fn }); }
  sparkle(p, n) { for (let i = 0; i < n; i++) this.fx.push({ kind: 'star', x: p[0], y: p[1], a: i / n * TAU + .3, at: this.clock, ms: 700 }); }
  colorAt(s) { return (this.strokes.find(q => s >= q.from - .02 && s <= q.to + .02) || this.strokes.at(-1) || this.live || { c: '#d7413b' }).c; }

  // -------------------------------------------------------- he is wound up, and over he goes
  wind(ran) {
    const { L } = this, g = this.game, at = g.him.at.slice(), [x0, y0, x1] = L.room, r = this.ballSize(ran), left = at[0] - x0 > x1 - at[0], wall = [left ? x0 + r * .6 : x1 - r * .6, clamp(at[1] + .05, y0 + .12, L.room[3])];
    // He comes to rest a little way from her, on the side with the most room.
    const her = g.her.at, side = her[0] > (x0 + x1) / 2 ? -1 : 1, to = [clamp(her[0] + side * (r + .19), x0 + r, x1 - r), clamp(her[1] + .01, y0 + .16, L.room[3] - (L.tall ? .035 : .01))];
    this.guide = null; this.phase = 'over'; this.overAt = this.clock; this.ball = { r, at: at.slice(), from: at, wall, to, c: this.colorAt(g.him.s), spin: 0, ran }; this.play('shop_wobble'); this.later(380, () => this.play('fall_whistle')); this.live = null; g.touch = null;
    this.win({ ran });
  }
  ballSize(ran) { return clamp(.105 + ran * .0045, .11, .17); }
  /** It counts the moment he goes over, whatever she does next. */
  win({ ran }) {
    this.won++; const lines = this.strokes.slice(-6).map(q => ({ c: q.c, p: this.game.way.part(q.from, q.to) })).filter(l => l.p.length > 2), ball = { c: this.ball.c, r: Math.round(clamp(ran, .5, 40) * 100) / 100 };
    this.balls = [...this.balls, { ...ball, fresh: true }].slice(-9); this.wonOne({ won: 1, ball, lines }); this.crossed({ lines, tries: 0 });
  }
  tickOver() {
    const t = this.clock - this.overAt, b = this.ball, q = this.calm ? .5 : 1, grow = 700, roll = 1050, back = 2150, stop = 2750;
    if (t > grow * q && !b.grown) { b.grown = this.clock; this.play('cat_zip'); this.later(150, () => this.play('shop_pop')); this.later(420, () => this.play('cheer')); this.later(1500, () => this.play('magic_tada')); this.later(300, () => this.play('laugh_rayna')); this.once('chase_wound'); }
    if (t > roll * q) {
      const u = clamp((t - roll * q) / ((back - roll) * q)), v = clamp((t - back * q) / ((stop - back) * q)), was = b.at[0], out = u ** 1.4, home = 1 - (1 - v) ** 2;
      b.at = v ? [lerp(b.wall[0], b.to[0], home), lerp(b.wall[1], b.to[1], home)] : [lerp(b.from[0], b.wall[0], out), lerp(b.from[1], b.wall[1], out)]; b.spin += (b.at[0] - was) / b.r;
      if (!b.rolled) { b.rolled = 1; this.play('shop_roll'); } if (v && !b.hit) { b.hit = this.clock; this.play('shop_thunk'); this.later(120, () => this.play('laugh_daddy')); }
      // Whoever ran along goes down like skittles.
      for (const m of this.crew) if (!m.down && Math.abs(m.at[0] - b.at[0]) < b.r && Math.abs(m.at[1] - b.at[1]) < .16) { m.down = this.clock; this.play('boing'); }
      if (v >= 1) { b.spin = 0; b.sat = this.clock; this.phase = 'ball'; this.quiet = 0; this.tickles = 0; this.later(500, () => this.once('chase_tickle')); this.later(250, () => this.play('laugh_daddy')); }
    }
  }
  /** Now she tickles him. A tap or a rub, and he laughs a little harder every time. */
  tickle(p) {
    const b = this.ball; if (!b?.sat || b.burst || far(p, [b.at[0], b.at[1] - b.r]) > b.r * 2.1) return; this.quiet = 0; this.tickles++; b.jolt = this.clock; b.way = Math.sign(p[0] - b.at[0]) || 1;
    this.play(this.tickles % 2 ? 'laugh_daddy' : 'giggle'); this.sparkle(p, 4); if (this.tickles >= 6) { b.burst = this.clock + 260; this.later(260, () => { this.play('pop'); this.play('cat_spin'); }); }
  }
  tickBall(dt) {
    const b = this.ball; this.quiet += dt; if (!b.burst && this.quiet > 3000 && this.level < 2 && !this.live) { this.level = 2; this.pat = this.clock; } if (!b.burst && this.quiet > 9000) { b.burst = this.clock; this.play('pop'); this.play('cat_spin'); }
    if (!b.burst) return; const t = this.clock - b.burst; if (t > 420 && !b.flown) { b.flown = this.clock; this.play('whoosh'); } if (b.flown && this.clock - b.flown > 760 && !b.up) { b.up = 1; this.balls.at(-1).fresh = false; this.balls.at(-1).landed = this.clock; this.play('shop_bell'); const to = this.hedgeSpot(this.balls.length - 1); this.sparkle([to.x / this.L.S, to.y / this.L.S], 8); }
    if (t > 1900 && !this.live) this.nextRound();
  }
  nextRound() {
    const b = this.ball, her = this.game.her.at.slice(), him = [b.to[0], b.to[1]]; this.ball = null; this.ropes = []; this.pat = 0; this.phase = 'chase'; this.setUp(him, her); const g = this.game; g.begin(him, her); g.scamper(); this.clearOf(g.way.end, him); g.to('count'); this.once('chase_again'); this.showCat(1500);
  }

  // --------------------------------------------------------------------- and onward
  /** Chellar looks in with the blanket: that is the way on, whenever she has had enough. */
  showCat(after) { if (this.peeked || this.catAt) return; this.catAt = this.clock + after; }
  onCat(p) { const [x, y] = this.L.toPage(p), [cx, cy] = this.peekAt(), s = this.L.size; return x > cx - s * .75 && Math.abs(y - (cy - s * .4)) < s * .75; }
  peekAt() { const { L } = this; return [L.W - L.size * .30, L.toPage([0, L.room[1] + .13])[1]]; }
  goAfter() { if (this.leaving) return; this.leaving = this.clock; this.guide = null; this.play('meow'); this.later(this.calm ? 200 : 700, () => { this.done({}); this.onward(); }); this.play('whoosh'); }

  update(dt) {
    this.clock += dt; const due = (this.soon || []).filter(c => c.at <= this.clock); if (due.length) { this.soon = this.soon.filter(c => c.at > this.clock); for (const c of due) c.fn(); }
    this.fx = this.fx.filter(f => this.clock - f.at < f.ms); if (this.catAt && this.clock > this.catAt && !this.peeked) { this.peeked = this.clock; this.play('meow'); }
    if (this.phase === 'intro') { this.tickIntro(); return; } if (this.phase === 'over') { this.tickOver(); return; } if (this.phase === 'ball') { this.tickBall(dt); return; }
    const g = this.game; if (this.leaving) return; g.hold = !!this.demo; for (const n of g.step(dt, !!this.live)) this.happen(n); if (this.phase !== 'chase') return;
    if (this.live?.piece) this.live.piece.to = g.way.total;
    // Feet. The nearer he is, the more of him she hears.
    const a = Math.floor(g.him.s / .15); if (a !== this.step_) { this.step_ = a; if ((g.state === 'run' || g.tease === 'creep') && g.him.v > .08) this.play(a % 2 ? 'wall_step' : 'wall_toe'); }
    for (const [who, s] of [['him', g.him.s], ['her', g.her.s]]) { const f = g.way.side(s); if (f && (who === 'him' ? g.him.v : g.her.v) > .03) this.face[who] = f; } if (g.state === 'wait' || g.gap < .36) this.face.him = Math.sign(g.her.at[0] - g.him.at[0]) || this.face.him;
    this.crew.forEach((m, i) => this.follow(m, i, dt));
    if (g.state === 'wait' && !this.live) { this.quiet += dt; if (this.quiet > (this.won < 1 ? 3200 : 6500) && this.level < 2) this.hint(2);
      // Said once, when she has seen how and has not begun.
      if (this.quiet > 2300 && !this.met) this.once('chase_run'); if (this.quiet > 21000) { this.quiet = 0; this.level = 0; } } else this.quiet = 0;
  }
  /** Whoever runs along keeps to the line too, one behind the other. */
  follow(m, i, dt) {
    const g = this.game, want = g.him.s - .18 * (i + 1), first = g.way.s[0] + .01, was = m.at; if (g.held || g.state === 'wait' || want < first) { const spot = [g.him.at[0] - this.face.him * (.13 + .11 * i), g.him.at[1] + (i % 2 ? .035 : -.035)], k = 1 - Math.exp(-dt / 260); m.at = [lerp(m.at[0], spot[0], k), lerp(m.at[1], spot[1], k)]; m.s = want; }
    else { m.s += clamp((want - m.s) * 6, -.2, 3) * dt / 1000; const p = g.way.at(Math.max(first, m.s)), k = 1 - Math.exp(-dt / 70); m.at = [lerp(m.at[0], p[0], k), lerp(m.at[1], p[1], k)]; }
    const dx = m.at[0] - was[0]; m.moving = far(was, m.at) > .0004 * dt / 16; if (Math.abs(dx) > .0008) m.face = Math.sign(dx);
  }

  // -------------------------------------------------------------------- painting
  paintBack(ctx) { const { L } = this, img = this.images[L.tall ? 'yard-tall' : 'yard'] || this.images.yard || this.images['yard-tall']; if (img) ctx.drawImage(img, (L.W - L.iw * L.k) / 2, L.top, L.iw * L.k, L.ih * L.k); }
  /** Near the hedge they are a little smaller. Upright the lawn is deep: whoever comes to the front of it is big. */
  depth(y) { const { room: [, y0, , y1], z } = this.L; return lerp(.86 + (z - 1) * .12, 1.06 + (z - 1) * 1.05, clamp((y - y0) / (y1 - y0))); }
  /** A painting standing with its feet at p, `size` times as tall as its person is. */
  stand(id, p, tall, { flip = false, angle = 0, sx = 1, sy = 1, up = 0, shade = .34, u = .5, v = 1 } = {}) {
    const img = this.images[id], { L } = this; if (!img) return 0; const h = tall * (TALL[id] || 1) * this.depth(p[1]) * L.S, w = h * img.width / img.height, [x, y] = L.toPage(p); if (shade) this.kit.shadow(x, y, Math.min(w, h) * .52 * (1 - clamp(up * 3, 0, .5)), shade);
    if (Math.abs(sx) > .04) { this.ctx.save(); this.ctx.translate(x, y - up * L.S); if (angle) this.ctx.rotate(angle); this.ctx.scale(sx, sy); this.kit.draw(id, 0, 0, w, h, 0, u, v, flip); this.ctx.restore(); } return h;
  }
  wiggle(ms, much) { return this.calm ? 0 : Math.sin(this.clock / ms) * much; }

  /** The wool on the ground, from him to her. A loop he is still going round stays whole. */
  paintWay() {
    const g = this.game, { L } = this; if (!g) return; let from = g.him.s, to = g.way.total; const in_ = g.way.loops.find(l => l.big && l.from < from && l.to > from); if (in_) from = in_.from;
    if (this.phase === 'over' && this.ball) { const u = ease((this.clock - this.overAt - 120) / 420); to = lerp(to, from, u); } if (this.phase === 'ball' || to - from < .01) return;
    for (const q of this.strokes) { let a = Math.max(from, q.from), b = Math.min(to, q.to); if (b - a < .006) continue; let parts = [[a, b]]; for (const [x, y] of g.soft) parts = parts.flatMap(([c, d]) => y <= c || x >= d ? [[c, d]] : [[c, x], [y, d]].filter(([e, f]) => f - e > .006)); for (const [c, d] of parts) { const pts = g.way.part(c, d), thin = d - c > 1.5 ? 3 : 2; this.strand(pts.filter((_, i) => i % thin === 0 || i >= pts.length - 4).map(p => L.toPage(p)), q.c, L.ink, c * L.S); } }
    for (const l of g.way.loops) if (l.big && l.lit && l.to > g.him.s) { const k = this.calm ? .5 : .55 + .35 * Math.sin((this.clock - l.lit) / 130); this.trace(l.pts, `rgba(255,248,200,${k})`, L.ink * .42); }
  }
  /** Her line is wool: strands twisted round each other. `from` is how far along the way it begins, so the twist lies still while the rest is run over. */
  strand(pts, color, width, from = 0, alpha = 1) { strand(this.ctx, pts, color, width, from, alpha); }
  trace(pts, color, width) { const { ctx, L } = this; ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); pts.forEach((p, i) => { const [x, y] = L.toPage(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke(); ctx.restore(); }

  /** One turn of rope round somebody `h` tall whose feet are at x, y: the front of it, and its two ends going round behind. */
  band(rope, x, y, h, { need, lean = 0, sway = 0, slim = 1 } = {}) {
    // The first goes round his tummy, the next ones above and below it by turns.
    const { L, ctx } = this, n_ = rope.n, k = (n_ % 2 ? 1 : -1) * Math.ceil(n_ / 2), t = this.clock - rope.at, on = this.calm ? 1 : ease(t / 300), gap = Math.min(.112, .52 / Math.max(3, need)), up = h * (.39 + k * gap), rx = h * slim * (.150 + .10 * clamp(k * gap, -.25, .06)) * (1 + .22 * Math.sin(Math.PI * clamp((t - 260) / 260))), ry = h * .046, tilt = (n_ % 2 ? 1 : -1) * .07 + lean, w = Math.max(5, h * .034);
    const spot = a => { const px = Math.cos(a) * rx, py = Math.sin(a) * ry; return [x + sway * up + px * Math.cos(tilt) - py * Math.sin(tilt), y - up + px * Math.sin(tilt) + py * Math.cos(tilt)]; };
    if (on >= 1) { for (let j = -1; j <= 1; j++) this.strand(Array.from({ length: 13 }, (_, i) => { const [a, b] = spot(.04 + (Math.PI - .08) * i / 12); return [a, b + j * w * 1.02]; }), rope.c, w); return; }
    // It flies in from the grass, still the loop she drew, and closes.
    const n = Math.min(40, rope.pts.length), pts = Array.from({ length: n + 1 }, (_, i) => { const p = rope.pts[Math.floor(i / n * (rope.pts.length - 1))], a = Math.atan2(p[1] - rope.mid[1], p[0] - rope.mid[0]), q = L.toPage(p), e = spot(a); return [lerp(q[0], e[0], on), lerp(q[1], e[1], on) - Math.sin(Math.PI * on) * h * .12]; }); this.strand(pts, rope.c, lerp(L.ink, w, on));
  }

  paintHim() {
    const g = this.game, { L } = this, t = this.clock, s = g.state, at = this.himAt(), right = this.face.him > 0, tied = this.ropes.length, stiff = tied >= 2, [x, y] = L.toPage(at), opts = { flip: !right }; let id, tall = HIM, hop = 0, sway = 0;
    const jump = this.jumpHim && t - this.jumpHim < 420 ? Math.sin(Math.PI * (t - this.jumpHim) / 420) * .05 : 0, bound = this.hopAt && t - this.hopAt < 460 ? Math.sin(Math.PI * (t - this.hopAt) / 460) * .10 : 0, moving = s === 'run' && g.him.v > .05, beat = g.him.s / .062, close = g.gap < .36;
    if (this.phase === 'intro') { this.paintVault(); return; }
    if (s === 'hug') { const k = this.calm ? 0 : Math.sin(t / 46) * .035 * (1 + (this.hugAt && t - this.hugAt < 400 ? 1 : 0)), up = this.calm ? 0 : Math.abs(Math.sin(t / 120)) * .012; const [spot, tall_] = this.hugSpot(); this.stand('caught', spot, tall_, { angle: k * .7, up }); return; }
    if (s === 'flop') id = 'flop'; else if (s === 'dive') { id = 'dive'; hop = .07 * Math.sin(Math.PI * clamp(g.since / RUN.dive)); }
    else if (s === 'count') id = 'eyes'; else if (s === 'mess' && this.messy?.kind === 'pool') id = 'wet'; else if (s === 'mess') id = stiff ? 'stifflaugh' : 'front';
    else if (s === 'wrap') { const k = clamp(g.since / RUN.wrap), c = this.calm ? 1 : Math.cos(k * TAU * 1.5); id = c > 0 ? 'stiff' : 'back'; opts.sx = Math.max(.12, Math.abs(c)); opts.flip = false; }
    else if (s === 'wait' && !g.gone && g.tease && !stiff) {
      const part = g.tease; if (part === 'creep') { id = 'sneak'; hop = Math.abs(Math.sin(t / 170)) * .018; sway = Math.sin(t / 170) * .07; }
      else if (part === 'crouch') { id = 'tickle'; opts.sy = .88; opts.flip = false; sway = Math.sin(t / 30) * .035; } else if (part === 'lunge') { id = 'run1'; hop = .06 * Math.sin(Math.PI * g.part); }
      else if (part === 'laugh') { id = 'tickle'; opts.flip = false; hop = Math.abs(Math.sin(t / 95)) * .035; sway = Math.sin(t / 95) * .07; } else { id = Math.floor(t / 170) % 2 ? 'walk1' : 'walk2'; opts.flip = right; hop = Math.abs(Math.sin(t / 170)) * .014; }
    }
    else if (stiff) { id = close && !moving ? 'stifflaugh' : 'stiff'; hop = moving && !this.calm ? Math.abs(Math.sin(beat * 1.1)) * .045 : 0; sway = this.wiggle(150, moving ? .09 : .04); opts.flip = false; }
    else if (s === 'wait' && g.gone && !this.calm) { id = 'front'; hop = Math.abs(Math.sin(t / 60)) * .03; }
    else if (s === 'wait' || s === 'windup' || (close && !moving)) { id = 'tickle'; hop = this.calm ? 0 : Math.abs(Math.sin(t / (s === 'windup' ? 60 : 230))) * .012; sway = this.wiggle(s === 'windup' ? 34 : 115, .05); opts.flip = false; if (s === 'windup') opts.sy = 1 - .10 * ease(g.since / 200) * (g.since < 380 ? 1 : 0); }
    else if (close && g.him.v < .26) { id = 'sneak'; hop = this.calm ? 0 : Math.abs(Math.sin(beat)) * .016; sway = this.wiggle(90, .03); }
    else {
      const how = this.round.how; sway = this.calm ? 0 : Math.sin(beat * 1.4) * .06; hop = this.calm ? 0 : Math.abs(Math.sin(beat * 1.4)) * .022;
      if (how === 'back') { id = Math.floor(beat / 1.6) % 2 ? 'walk1' : 'walk2'; opts.flip = right; } else if (how === 'spin') { const c = Math.cos(t / 110); id = c > 0 ? 'front' : 'back'; opts.sx = Math.max(.1, Math.abs(c)); opts.flip = false; } else if (how === 'cow') { id = 'cow'; if (Math.floor(beat / 16) !== this.moo) { this.moo = Math.floor(beat / 16); this.play('moo'); } } else if (how === 'duck') { id = 'duck'; if (Math.floor(beat / 12) !== this.moo) { this.moo = Math.floor(beat / 12); this.play('quack'); } }
      else id = Math.floor(beat / 1.6) % 2 ? 'run1' : 'run2';
    }
    const h = this.stand(id, at, tall, { ...opts, angle: sway, up: hop + jump + bound }), full = HIM * this.depth(at[1]) * L.S, low = id === 'cow' || id === 'flop' || id === 'dive', oy = y - (hop + jump + bound) * L.S;
    if (h && !low) { const [wx, slim] = WAIST[id] || [0, 1]; for (const r of this.ropes) this.band(r, x + wx * full * (opts.flip ? -1 : 1), oy, full * (['run1', 'run2'].includes(id) ? .95 : 1), { need: this.round.need, sway: Math.sin(sway), slim }); }
    if (this.hat && h) { const [cx, cy] = CROWN[id] || [0, .985], img = this.images[id], across = cx * h * img.width / img.height * (opts.flip ? -1 : 1) * (opts.sx || 1); this.wearHat(x + across + Math.sin(sway) * h * cy, oy - h * cy * Math.cos(sway), full, sway); }
    if (this.wetTill > t && h) this.drip(x, oy, h, t);
    if (s === 'flop') this.dizzyStars(x + (right ? 1 : -1) * h * .55, oy - h * .9, full * .2, t);
  }
  wearHat(x, y, full, angle) { if (this.hat.p) { this.wear(this.hat, x, y + full * .15, full * .62, angle); return; } if (this.hat === 'marigold') { this.kit.draw('marigold', x, y + full * .02, full * .24, null, angle, .5, .62); } else this.kit.draw('sock', x + full * .03, y + full * .05, full * .2, null, angle + 2.5, .5, .2); }
  drip(x, y, h, t) { const { ctx } = this; ctx.save(); ctx.fillStyle = '#7fd0f5'; ctx.strokeStyle = '#2d6f9e'; ctx.lineWidth = Math.max(1, h * .006); for (let i = 0; i < 5; i++) { const k = ((t / 620 + i * .37) % 1), px = x + (i - 2) * h * .085, py = y - h * (.75 - i % 3 * .16) + k * k * h * .5; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(px, py, h * .011, h * .018, 0, 0, TAU); ctx.fill(); ctx.stroke(); } ctx.restore(); }
  dizzyStars(x, y, r, t) { const { ctx } = this; ctx.save(); for (let i = 0; i < 4; i++) { const a = (this.calm ? 0 : t / 260) + i * TAU / 4; this.starAt(x + Math.cos(a) * r, y + Math.sin(a) * r * .34, r * .24, '#ffd44d'); } ctx.restore(); }
  starAt(x, y, r, color) { const { ctx } = this; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .46 : r; ctx.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } ctx.closePath(); ctx.fillStyle = color; ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = Math.max(1.2, r * .16); ctx.fill(); ctx.stroke(); }

  paintHer() {
    const g = this.game, t = this.clock, s = g.state; if (s === 'hug') return; const run = this.runIn(); if (run) { this.stand(Math.floor(t / 95) % 2 ? 'run1-r' : 'run2-r', run, HER, { angle: Math.sin(t / 70) * .05, up: Math.abs(Math.sin(t / 70)) * .016 }); return; }
    const at = g.her.at, right = this.face.her > 0, going = g.her.v > .05 && this.phase === 'chase', beat = g.her.s / .055, over = g.things?.some(q => far([q.x, q.y], at) < q.r * 1.35) && going, near = g.gap < .4;
    const jump = this.jumpHer && t - this.jumpHer < 420 ? Math.sin(Math.PI * (t - this.jumpHer) / 420) * .05 : 0, glad = this.phase === 'over' || this.phase === 'ball';
    if (this.startled && t > this.startled && t - this.startled < 480 && s === 'wait' && !going) { this.stand('leap-r', at, HER, { flip: g.him.at[0] > at[0], up: .075 * Math.sin(Math.PI * (t - this.startled) / 480) }); return; }
    if (over) { this.stand('leap-r', at, HER, { flip: !right, up: .05 + jump }); return; }
    if (going) { this.stand(Math.floor(beat / 1.5) % 2 ? 'run1-r' : 'run2-r', at, HER, { flip: !right, angle: this.calm ? 0 : Math.sin(beat * 1.3) * .05, up: (this.calm ? 0 : Math.abs(Math.sin(beat * 1.3)) * .016) + jump }); return; }
    const hop = this.calm ? 0 : Math.abs(Math.sin(t / (near ? 95 : 190))) * (glad ? .03 : near ? .022 : .010), back = g.him.at[0] > at[0];
    if (glad) this.stand(this.phase === 'ball' && !this.ball?.burst && (t % 2600) > 1500 ? 'giggle-r' : 'cheer-r', at, HER, { up: hop }); else if ((this.phase === 'intro' && (this.hidden || this.peekIn) && !this.off_) || (s === 'wait' && (t % 5200) > 4100)) this.stand('giggle-r', at, HER, { up: hop + jump }); else this.stand('look-r', at, HER, { flip: back, up: hop + jump });
  }
  /** Caught! The two of them come right up close, and fill the picture for as long as he tickles her. */
  hugSpot() {
    const g = this.game, { L } = this, at = g.him.at, end = g.drawn ? RUN.hugLeast : RUN.hug, k = this.calm ? 1 : ease(g.since / 240) * (1 - ease((g.since - end + 200) / 200)), small = HIM * 1.12 * this.depth(at[1]), high = lerp(small, Math.min(L.h * .66, L.w * 1.2), k), half = high * .38;
    const y = lerp(at[1] + .02, clamp(at[1] + (high - small) * .4, high + .05, L.h - .025), k); return [[clamp(at[0], Math.min(half, L.w / 2), Math.max(L.w - half, L.w / 2)), y], high / this.depth(y)];
  }
  /** Where he stands: in the middle of whatever she has led him into, for as long as it lasts. */
  himAt() { const g = this.game, q = g.state === 'mess' && this.messy; if (!q) return g.him.at; const u = clamp(g.since / 140) * clamp((RUN.mess - g.since) / 180); return [lerp(g.him.at[0], q.x, u), lerp(g.him.at[1], q.y + .012, u)]; }
  /** Everything that goes on behind the hedge: Chellar in and out, somebody under a blanket, and then his face and his ten fingers. */
  paintPeekIn() {
    if (this.phase !== 'intro') return; const { L } = this, S = L.S, t = this.clock, x = L.over * S, top = L.hedge * S, big = 1 + (L.z - 1) * .8; let any = false; this.ctx.save(); this.ctx.beginPath(); this.ctx.rect(0, 0, L.W, (L.hedge + .03) * S); this.ctx.clip();
    if (this.dash) { const u = (t - this.dash - 620) / 380; if (u > .5 && u < 1) { any = true; this.paintDash(); } }
    if (this.off_) { const u = (t - this.off_) / 1000; if (u < 1) { any = true; const cx = lerp(x, L.W + S * .2, u), cy = top - S * .005 - Math.abs(Math.sin(u * 10)) * S * .045, h = HIM * .5 * S, on = ease((t - this.off_) / 260), hand = L.toPage([L.him[0], L.him[1] - HIM * .95]); this.kit.draw('chellar', cx, cy + h * .4, h * (this.images.chellar ? this.images.chellar.width / this.images.chellar.height : 1.4), h, 0, .5, 1); this.flying = [this.hidden ? lerp(hand[0] + S * .1, cx - S * .02, on) : cx - S * .02, this.hidden ? lerp(hand[1], cy - h * .28, on) : cy - h * .28]; } else this.flying = null; }
    if (this.hidden && !this.vault && this.images.hidden) { any = true; const img = this.images.hidden, k = ease((t - this.hidden) / 300), h = S * .28 * big, y = top + h * .46; this.kit.draw('hidden', x + this.wiggle(140, S * .012), lerp(y + h * .62, y, k) - Math.abs(this.wiggle(120, S * .010)), h * img.width / img.height, h, this.wiggle(140, .06), .5, 1); }
    if (this.peekIn && !this.vault) { const img = this.images.boo; if (img) { any = true; const k = ease((t - this.peekIn) / 240), w = S * .20 * big * (1 + .12 * Math.sin(Math.PI * clamp((t - this.peekIn) / 260))), h = w * img.height / img.width, y = top + h * .24; this.kit.draw('boo', x, lerp(y + h, y, k) + this.wiggle(120, S * .006), w, null, this.wiggle(95, .05), .5, 1, false); } }
    this.ctx.restore(); if (any) this.paintHedgeFront(); if (this.flying && this.off_) this.blanket(...this.flying, S * .22, { turn: -.1 }); if (this.rustle && t - this.rustle < 700) { const k = (t - this.rustle) / 700; for (let i = 0; i < 6; i++) this.kit.draw('marigold', x + (i - 2.5) * S * .035, top - Math.sin(Math.PI * k) * S * (.05 + .02 * (i % 3)) + S * .02, S * .026, null, i + k * 5, .5, .5, false, 1 - k * k); }
  }
  /** The hedge again, in front of him, leaf by leaf: the sky and the hills behind it are taken out. */
  paintHedgeFront() {
    const { L } = this, key = L.tall ? 'yard-tall' : 'yard', img = this.images[key]; if (!img || typeof document === 'undefined') return; const art = YARD[key], sy = Math.round((art.hedge - .045) * L.ih), sh = Math.round((art.lawn + .02) * L.ih) - sy;
    if (this.leaves?.key !== key) { const page = document.createElement('canvas'); page.width = L.iw; page.height = sh; const g = page.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, sy, L.iw, sh, 0, 0, L.iw, sh); const d = g.getImageData(0, 0, L.iw, sh); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 2] > Math.max(d.data[i], d.data[i + 1]) * .62) d.data[i + 3] = 0; g.putImageData(d, 0, 0); this.leaves = { key, page }; }
    this.ctx.drawImage(this.leaves.page, (L.W - L.iw * L.k) / 2, L.top + sy * L.k, L.iw * L.k, sh * L.k);
  }
  /** Then all of him, over it in one leap: under the blanket, until he throws it off. */
  paintVault() {
    if (!this.vault) return; const { L } = this, t = this.clock, u = clamp((t - this.vault) / 480), under = this.hidden && !this.off_, at = [lerp(L.over, L.him[0], u), lerp(L.hedge + .10, L.him[1], u)], shown = this.off_ ? t - this.off_ : 1e9, top = HIM * (TALL[under ? 'hidden' : 'front']) * this.depth(at[1]);
    if (u < 1) this.stand(under ? 'hidden' : 'front', at, HIM, { up: Math.min(Math.sin(Math.PI * u) * .16, Math.max(0, at[1] - top - .01)), angle: (1 - u) * -.25 });
    else if (under) this.stand('hidden', at, HIM, { angle: this.wiggle(110, .09), up: Math.abs(this.wiggle(110, .020)) });
    else if (this.hidden && shown < 420) this.stand('front', at, HIM, { up: .05 * Math.sin(Math.PI * clamp(shown / 300)) }); else this.stand('tickle', at, HIM, { angle: this.wiggle(115, .05) });
  }

  // ---------------------------------------------------------- the wool, and what she is thinking
  /** The ball of wool rolls at her finger and the line is what it leaves behind. Until she comes it lies at Rayna's feet. */
  paintSkein() {
    const g = this.game, { L } = this; if (this.phase !== 'chase' || g.state === 'hug') return; const c = this.live?.c || this.crayon(), r = L.S * .036, t = this.clock, pulling = this.live && g.lead === null, side = this.face.her, rest = [g.her.at[0] + side * .075, g.her.at[1] - .002];
    const want = pulling ? g.way.end : rest, was = this.skein || want, k = pulling ? 1 : .22; this.skein = [lerp(was[0], want[0], k), lerp(was[1], want[1], k)]; this.rolled = (this.rolled || 0) + (this.skein[0] - was[0] || (this.skein[1] - was[1]) * .6) / .036;
    if (this.demo) return; const calls = g.state === 'wait' && !g.gone && !this.live && !this.calm, hop = calls ? Math.max(0, Math.sin(t / 210)) * .016 : 0, [x, y] = L.toPage(this.skein); this.kit.shadow(x, y + r * .25, r * 1.15, .34); if (calls) { const q = (t % 1300) / 1300; this.ctx.save(); this.ctx.globalAlpha = 1 - q; this.ctx.strokeStyle = '#ffb937'; this.ctx.lineWidth = L.S * .010; this.ctx.beginPath(); this.ctx.arc(x, y - r * .7, r * (1.1 + q * 1.2), 0, TAU); this.ctx.stroke(); this.ctx.restore(); }
    this.yarn(c, x, y - r * .7 - hop * L.S, r, this.rolled);
  }
  /** The dotted way on the grass. The dots walk along it, so she sees which way round. It stays while she draws, until she has made a loop. */
  paintGuide() {
    const q = this.guide; if (!q) return; const { L, ctx } = this, k = ease((this.clock - q.at) / 300), path = () => { ctx.beginPath(); q.pts.forEach((p, i) => { const [x, y] = L.toPage(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); };
    ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.globalAlpha = k * (this.live ? .75 : 1); path(); ctx.strokeStyle = 'rgba(255,250,222,.72)'; ctx.lineWidth = L.ink * 1.15; ctx.stroke(); path(); ctx.strokeStyle = '#ef8f3c'; ctx.lineWidth = L.ink * .42; ctx.setLineDash([L.ink * .75, L.ink * .85]); ctx.lineDashOffset = this.calm ? 0 : -this.clock / 1000 * L.ink * 2.2; ctx.stroke(); ctx.restore();
  }
  /** How it is done and what comes of it, once: a hand rolls the ball round the loop, and a little Daddy runs straight into it. */
  paintDemo() {
    const d = this.demo; if (!d) return; const { L, ctx } = this, t = this.clock - d.at, end = 5000, out = clamp((t - end + 350) / 350); if (t > end) { this.demo = null; this.skein = null; this.play('pop'); return; }
    const n = d.pts.length - 1, spot = k => { const i = Math.min(n - 1, Math.floor(k)), f = k - i, a = d.pts[i], b = d.pts[i + 1]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; }, k = ease((t - 380) / 2050) * n, tip = spot(k), home = this.game.him.at, lead = Math.max(1, Math.round(far(home, d.pts[0]) / .030)), c = this.crayon(), r = L.S * .036, [x, y] = L.toPage(tip), img = this.images.hand, w = L.S * .115, last = d.pts.loop[1], all = clamp((t - 750) / 2150) * (last + lead), him = Math.max(0, all - lead), caught = all >= last + lead ? t - 2900 : 0, bound = clamp(caught / 260);
    ctx.save(); ctx.globalAlpha = 1 - out;
    if (k > .4) { const from = him > d.pts.loop[0] && !bound ? d.pts.loop[0] : bound ? last : Math.floor(him), some = [...d.pts.slice(from, Math.floor(k) + 1), tip]; if (some.length > 1) this.strand(some.map(p => L.toPage(p)), c, L.ink * .8); }
    if (t > 750) { const at = bound ? d.pts[last] : all < lead ? [lerp(home[0], d.pts[0][0], all / lead), lerp(home[1], d.pts[0][1], all / lead)] : spot(him), [px, py] = L.toPage(at), small = HIM * .62, tall = small * L.S * this.depth(at[1]), ahead = all < lead ? d.pts[0] : spot(Math.min(n, him + .6)), left = ahead[0] < at[0] - .001; ctx.globalAlpha *= clamp((t - 750) / 200);
      if (!bound) this.stand(Math.floor(t / 110) % 2 ? 'run1' : 'run2', at, small, { flip: left, up: Math.abs(Math.sin(t / 90)) * .010 }); else if (caught < 520) { if (!d.heard) { d.heard = 1; this.play('spring'); } this.stand('stifflaugh', at, small, { angle: Math.sin(caught / 40) * .09, up: Math.abs(Math.sin(caught / 70)) * .010 }); this.band({ c, n: 0, pts: d.pts.slice(d.pts.loop[0], last + 1), mid: [d.pts[last][0], d.pts[last][1] - .08], at: this.clock - caught }, px, py, tall, { need: 3 }); }
      else { if (d.heard < 2) { d.heard = 2; this.play('shop_pop'); this.later(120, () => this.play('laugh_daddy')); } const q = L.S * .066 * (1 + .25 * Math.sin(Math.PI * clamp((caught - 520) / 260))); ctx.save(); ctx.translate(px, py - q); ctx.rotate(this.calm ? 0 : Math.sin(caught / 70) * .16); this.woundUp(c, q); ctx.restore(); } }
    this.yarn(c, x, y - r * .4, r, k * .5); if (img) ctx.drawImage(img, x - w * .2, y - w * .05 + (t < 380 ? Math.sin(t / 60) * 3 : 0), w, w * img.height / img.width); ctx.restore();
  }
  /** Him as a ball round the middle of the page: two feet, wool, and a head on top. */
  woundUp(c, r, turn = 0, nod = 0) { this.kit.draw('feet', 0, r * 1.06, r * 1.2, null, 0, .5, .62); this.yarn(c, 0, 0, r, turn); this.kit.draw('dizzy', 0, -r * .72, r * 1.16, null, nod, .5, .96); }
  /** What she has in mind: him, all wound up. Until she has done it once, and again when she has lost the thread. */
  paintThought() {
    const g = this.game, { L, ctx } = this, on = this.phase === 'chase' && ['wait', 'count'].includes(g.state) && !g.gone && !this.ropes.length && (this.won < 1 || this.loopless > 0); if (!on) { this.thinking = 0; return; } this.thinking ||= this.clock;
    const k = ease((this.clock - this.thinking - 150) / 320), S = L.S, r = S * .098 * k, [hx, hy] = L.toPage([g.her.at[0], g.her.at[1] - HER * 1.0 * this.depth(g.her.at[1])]), x = clamp(hx + S * .035, r * 1.3, L.W - r * 1.3), y = Math.max(r * 1.15, hy - S * .162), wob = this.wiggle(420, S * .004); if (k <= .02) return;
    ctx.save(); ctx.fillStyle = '#fffdf6'; ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = S * .0052; for (const [dx, dy, q] of [[.004, -.014, .010], [.014, -.040, .015]]) { ctx.beginPath(); ctx.arc(hx + dx * S, hy + dy * S + wob, q * S * k, 0, TAU); ctx.fill(); ctx.stroke(); }
    const puffs = 9; ctx.beginPath(); for (let i = 0; i < puffs; i++) { const a = i / puffs * TAU + .2; ctx.moveTo(x + Math.cos(a) * r * .86 + r * .40, y + wob + Math.sin(a) * r * .74); ctx.arc(x + Math.cos(a) * r * .86, y + wob + Math.sin(a) * r * .74, r * .40, 0, TAU); } ctx.stroke(); ctx.fill(); ctx.beginPath(); ctx.ellipse(x, y + wob, r * .98, r * .86, 0, 0, TAU); ctx.fill();
    const q = r * .50, turn = this.wiggle(300, .10); ctx.translate(x, y + wob + r * .26); ctx.rotate(turn); this.woundUp(this.crayon(), q); ctx.restore();
  }

  /** A win is for everybody: the whole family is behind the hedge, jumping, and it rains paper. Being caught is only the two of them. */
  paintFans() {
    const b = this.ball; if (!b?.grown) return; const { L } = this, S = L.S, out = b.burst ? clamp((this.clock - b.burst - 1450) / 350) : 0, fans = FANS.filter(([who]) => !this.round.crew.includes(who)).slice(0, 4);
    // The hedge hides them from the waist down, shoes and all.
    this.ctx.save(); this.ctx.beginPath(); this.ctx.rect(0, 0, L.W, (L.hedge + .03) * S); this.ctx.clip();
    fans.forEach(([who, tall], i) => { const id = who + '-fan', img = this.images[id]; if (!img) return; const k = ease((this.clock - b.grown - 200 - i * 130) / 260) * (1 - out); if (k <= 0) return; const h = S * .27 * tall, hop = this.calm ? 0 : Math.abs(Math.sin(this.clock / 150 + i * 1.3)) * S * .035, x = L.W * (L.tall ? .25 + .165 * i : .27 + .15 * i); this.kit.draw(id, x, L.hedge * S + h * .55 + (1 - k) * h * .6 - hop, h * img.width / img.height, h, this.wiggle(150 + i * 17, .05), .5, 1, false); });
    this.ctx.restore(); this.paintHedgeFront();
  }
  paintPaper() {
    const b = this.ball; if (!b?.grown || this.calm) return; const { L, ctx } = this, S = L.S, t = (this.clock - b.grown - 260) / 1000; if (t < 0 || t > 5.2) return; ctx.save();
    for (let i = 0; i < 84; i++) { const a = (i * .618034) % 1, late = (i * .7549) % 1 * 1.5, u = (t - late) / 3.1; if (u < 0 || u > 1) continue; const x = L.W * a + Math.sin(u * 7 + i) * S * .03, y = -S * .03 + u * (L.H + S * .06), w = S * (.012 + .008 * ((i * .37) % 1)), turn = u * (6 + i % 5) + i; ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(1, .35 + .65 * Math.abs(Math.cos(turn * 1.7))); ctx.fillStyle = ['#ffd44d', '#ff7fb8', '#4fd3c4', '#7ab8ff', '#ff9a4d', '#b48cff'][i % 6]; if (i % 4) ctx.fillRect(-w / 2, -w * .8, w, w * 1.6); else { ctx.beginPath(); ctx.arc(0, 0, w * .7, 0, TAU); ctx.fill(); } ctx.restore(); } ctx.restore();
  }
  /** Across the lawn with the blanket, and up and over the hedge. */
  paintDash() {
    if (!this.dash || this.phase !== 'intro') return; const { L } = this, t = this.clock - this.dash, over = L.over, u = clamp(t / 620), v = clamp((t - 620) / 380); if (v >= 1) return;
    const x = lerp(-.12, over - .09, u) + .09 * v, y = v ? lerp(L.room[1] + .05, L.hedge + .10, v) - Math.sin(Math.PI * v) * .15 : L.room[1] + .05 - Math.abs(Math.sin(u * 7)) * .02, h = HIM * .62; this.stand('chellar', [x, y], h / TALL.chellar, { angle: v ? lerp(-.5, .6, v) : 0, shade: v ? 0 : .34 }); const [px, py] = L.toPage([x, y]); this.blanket(px + L.S * .03, py - L.S * h * .62, L.S * .24);
  }
  paintCrew(m, i) { const t = this.clock, k = m.down ? clamp((t - m.down) / 900) : 0, fall = m.down ? (k < 1 ? k * TAU * (i % 2 ? 1 : -1) : 0) : 0, up = m.down && k < 1 ? Math.sin(Math.PI * k) * .16 : m.moving && !this.calm ? Math.abs(Math.sin(t / 95 + i)) * .018 : 0; this.stand(m.who, m.at, HIM, { flip: m.face < 0, angle: fall || (m.moving ? this.wiggle(95, .05) : 0), up }); }

  /** The yarn ball in her colour, painted once. */
  yarnOf(c) { this.tints ||= new Map(); if (!this.tints.has(c)) { const page = dye(this.images.yarn, c); if (!page) return null; this.tints.set(c, page); } return this.tints.get(c); }
  yarn(c, x, y, r, angle = 0) {
    let img = this.yarnOf(c); const { ctx } = this; if (!img || r < 1) return;
    // Small ones come from a small painting: shrunk ten times over in one go it turns to grit.
    if (r < 60) { const key = c + 's'; if (!this.tints.has(key)) { const half = document.createElement('canvas'), small = document.createElement('canvas'); half.width = half.height = 260; half.getContext('2d').drawImage(img, 0, 0, 260, 260); small.width = small.height = 130; const g = small.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(half, 0, 0, 130, 130); this.tints.set(key, small); } img = this.tints.get(key); }
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.drawImage(img, -r, -r, r * 2, r * 2); ctx.restore(); }
  /** Him in the ball: a head on top, two feet below, and nothing else. */
  paintBall() {
    const b = this.ball, { L, ctx } = this, t = this.clock; if (!b) return; const over = t - this.overAt, S = L.S, [x, y] = L.toPage(b.at), d = this.depth(b.at[1]);
    if (!b.grown) { const k = clamp(over / 700), sway = this.calm ? 0 : Math.sin(over / 70) * .07 * (1 + k * 2.4), h = this.stand(Math.floor(over / 230) % 2 ? 'stifflaugh' : 'stiff', b.at, HIM, { angle: sway }), full = HIM * d * S; if (h) for (const r of this.ropes) this.band(r, x, y, full, { need: this.round.need, sway: Math.sin(sway) }); this.dizzyStars(x, y - full * 1.04, full * .24, t); return; }
    if (b.burst && t > b.burst) { this.paintBurst(b, x, y, d); return; }
    const pop = ease((t - b.grown) / 260), r = b.r * d * S * lerp(.35, 1, pop) * (1 + .14 * Math.sin(Math.PI * clamp((t - b.grown - 120) / 300))), jolt = b.jolt ? Math.exp(-(t - b.jolt) / 220) : 0, shake = this.calm ? 0 : jolt * Math.sin(t / 24) * .16 * (1 + this.tickles * .12), sit = b.sat ? this.wiggle(420, .04) : 0, a = b.spin + shake + sit, squash = b.hit && t - b.hit < 260 ? Math.sin(Math.PI * (t - b.hit) / 260) * .2 : 0;
    this.kit.shadow(x, y, r * 1.15, .4); ctx.save(); ctx.translate(x, y - r); ctx.scale(1 - squash, 1 + squash * .5); ctx.rotate(a);
    const laugh = this.tickles && jolt > .2; this.woundUp(b.c, r, this.tickles * .1, laugh && !this.calm ? Math.sin(t / 30) * .12 : this.wiggle(260, .08)); ctx.restore();
    if (b.sat && !jolt) this.dizzyStars(x, y - r * 3.0, r * .55, t);
    if (this.pat && !b.jolt) this.paintPat(x, y - r * 1.1, t - this.pat);
  }
  /** The same showing hand as everywhere, patting him. */
  paintPat(x, y, t) { const img = this.images.hand, { ctx, L } = this; if (!img) return; const k = (t % 900) / 900, press = k > .4 && k < .7, w = L.S * .125 * (press ? .9 : 1); ctx.save(); ctx.globalAlpha = Math.min(1, t / 250); if (press) { ctx.strokeStyle = 'rgba(255,250,225,.95)'; ctx.lineWidth = L.S * .008; ctx.beginPath(); ctx.arc(x, y, L.S * .045, 0, TAU); ctx.stroke(); } ctx.drawImage(img, x - w * .3, y - w * .08 + (press ? 0 : L.S * .018), w, w * img.height / img.width); ctx.restore(); }
  /** Out he comes, spinning, and the wool goes up on the hedge. */
  paintBurst(b, x, y, d) {
    const { L } = this, t = this.clock - b.burst, k = clamp(t / 900), c = this.calm ? 1 : Math.cos(k * k * TAU * 2 + .1), up = Math.sin(Math.PI * clamp(t / 700)) * .10, last = this.balls.at(-1), to = this.hedgeSpot(this.balls.length - 1), u = b.flown ? clamp((this.clock - b.flown) / 760) : 0, r0 = b.r * d * L.S;
    if (u < 1) { const r = lerp(r0, to.r, ease(u)); this.yarn(last.c, lerp(x, to.x, u), lerp(y - r0, to.y, u) - Math.sin(Math.PI * u) * L.S * .16 - (b.flown ? 0 : Math.sin(Math.PI * clamp(t / 420)) * r0 * .3), r, u * 9 + t / 200); }
    this.stand(c > 0 ? (t > 900 ? 'proud' : 'front') : 'back', b.at, HIM, { sx: t > 900 ? 1 : Math.max(.1, Math.abs(c)), up, angle: t > 900 ? this.wiggle(150, .06) : 0 }); if (t > 900) this.dizzyStars(x, y - HIM * d * L.S * 1.05, HIM * L.S * .24, this.clock);
  }
  /** Her balls of wool stand along the top of the hedge, in the order she won them. */
  hedgeSpot(i) { const { L } = this, x0 = L.w * (L.tall ? .30 : .26), wide = L.w * (L.tall ? .60 : .58), n = 9, b = this.balls[i], r = L.S * clamp(.030 + (b?.r || 1) * .0014, .032, .056); return { x: (x0 + wide * (i + .5) / n) * L.S, y: L.hedge * L.S - r * .30, r }; }
  paintHedge() { this.balls.forEach((b, i) => { if (b.fresh) return; const s = this.hedgeSpot(i), k = b.landed && !this.calm ? 1 + .35 * Math.sin(Math.PI * clamp((this.clock - b.landed) / 320)) : 1; this.yarn(b.c, s.x, s.y, s.r * k, i * 1.3); }); }

  paintThing(q) {
    const t = this.clock, used = q.used && this.images[q.kind + '-used'] ? q.kind + '-used' : q.kind, img = this.images[used], { L } = this; if (!img) return; const w = L.S * q.r * 2.7 * this.depth(q.y), shake = q.at && t - q.at < 500 ? Math.sin(t / 30) * .05 : 0, [x, y] = L.toPage([q.x, q.y]); this.kit.shadow(x, y + w * .2, w * .56, .3); this.kit.draw(used, x, y, w, null, shake, .5, .58);
  }
  paintFx(f) {
    const { ctx, L } = this, k = clamp((this.clock - f.at) / f.ms), [x, y] = f.pts ? [0, 0] : L.toPage([f.x, f.y]);
    if (f.kind === 'ring') { this.trace(f.pts, `rgba(255,244,170,${.95 * (1 - k)})`, L.ink * (1.4 + 3.2 * k)); return; }
    if (f.kind === 'star') { ctx.save(); ctx.globalAlpha = 1 - k * k; this.starAt(x + Math.cos(f.a) * L.S * .13 * ease(k), y + Math.sin(f.a) * L.S * .13 * ease(k), L.S * .018 * (1 - k * .5), ['#ffd44d', '#ff7fb8', '#4fd3c4'][Math.round(f.a * 3) % 3]); ctx.restore(); return; }
    if (f.kind === 'dust') { ctx.save(); ctx.fillStyle = '#fbf8e6'; for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI, z = .55 + .45 * Math.abs(Math.sin(i * 2.3)); ctx.globalAlpha = .82 * (1 - k * k); ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * L.S * (.04 + .11 * k), y + Math.sin(a) * L.S * .035 * (1 + k) * z, L.S * .030 * z * (1 - k * .4), L.S * .022 * z * (1 - k * .4), 0, 0, TAU); ctx.fill(); } ctx.restore(); return; }
    if (f.kind === 'pool') { const w = L.S * .235 * this.depth(f.y) * (.7 + .35 * ease(k * 2)); ctx.save(); ctx.globalAlpha = clamp(2 - k * 2.2); this.kit.draw('splash', x, y + L.S * .028, w, null, 0, .5, .80); ctx.restore(); return; }
    const art = HATS[f.kind], n = 9; for (let i = 0; i < n; i++) { const a = -Math.PI * (.12 + .76 * i / (n - 1)), d = L.S * (.13 + .05 * (i % 3)), px = x + Math.cos(a) * d * ease(k * 1.4), py = y - L.S * .05 + Math.sin(a) * d * 1.3 * k + L.S * .42 * k * k; ctx.save(); ctx.globalAlpha = clamp(2.4 - k * 2.4); this.kit.draw(art, px, py, L.S * .045, null, i + k * 7, .5, .5); ctx.restore(); }
  }
  paintCatPeek() {
    // Not while somebody is running: then all eyes are on Daddy.
    const show = this.peeked && !this.running && !this.live && this.game.state !== 'hug'; if (show !== !!this.catShown) { this.catShown = show; this.catTurned = this.clock; } if (!this.peeked) return;
    const { L } = this, [x, y] = this.peekAt(), s = L.size * .95, k = ease((this.clock - this.catTurned) / 380), inn = this.leaving ? 1 - ease((this.clock - this.leaving) / 260) : show ? k : 1 - k; if (inn <= 0) return; const cx = x + (1 - inn) * s * 1.6, sway = this.wiggle(300, .035), pose = this.calm || ((this.clock - this.peeked) % 2600) < 1700 ? 'peek' : 'laugh'; this.figure('cat', pose, cx, y, s * .9, { flip: true, angle: sway }); this.blanket(cx - s * .12, y - s * .4, s * .56, { turn: -.75 + sway * 2 });
  }
  paint() {
    const g = this.game, { L } = this; if (!L || !g) return; this.paintPeekIn(); this.paintFans(); this.paintHedge(); if (this.dash && this.clock - this.dash < 810) this.paintDash(); this.paintGuide(); this.paintWay(); for (const f of this.fx) if (f.kind === 'ring') this.paintFx(f);
    // Whoever runs along is always behind him.
    const who = [[g.her.at[1], () => this.paintHer()], [(this.skein || g.way.end)[1] - .004, () => this.paintSkein()], ...g.things.map(q => [q.y - .02, () => this.paintThing(q)]), ...this.crew.map((m, i) => [Math.min(m.at[1], g.him.at[1]) - .01, () => this.phase !== 'intro' && this.paintCrew(m, i)])]; who.push(this.ball ? [this.ball.at[1] + .001, () => this.paintBall()] : [g.state === 'hug' ? 9 : g.him.at[1] + .001, () => this.paintHim()]);
    for (const [, draw] of who.sort((a, b) => a[0] - b[0])) draw(); for (const f of this.fx) if (f.kind !== 'ring') this.paintFx(f); this.paintThought(); this.paintDemo(); this.paintPaper(); this.paintCatPeek();
  }
}
