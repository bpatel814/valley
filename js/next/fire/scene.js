// scene.js - the rescue itself. The fire engine is an elephant and its trunk is the hose.
// She pulls the trunk across the lawn; what she drew carries the water, and whatever it
// goes through. hose.js decides where the water goes. This file makes it happen.
//
//   act 0  three little sparks, in any order. The last one hops onto the engine's own back.
//   act 1  their big brother under an umbrella: plain water only makes him laugh.
//   act 2  somebody climbed too high: something soft has to come out at the bottom. Then
//          they ride home down her hose, round every loop she drew.
//   act 3  the engine still has something up its trunk.
import { readHose, picks, spray, measure, HOSE } from './hose.js';
import { SOURCES, STUCK, TOWERS, SITTERS, wishesOn, layoutYard, toShare, fromShare } from './plan.js';
import { paintKit, clamp, ease, lerp } from '../../world/river-paint.js';
import { Patience } from '../patience.js';
import { feet } from '../../world/river-anchors.js';

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const TAU = Math.PI * 2;
export const ENGINE_ART = { w: .345, tall: .305, out: [.955, .80], cheek: [.80, .55], roof: [.36, .24] };
const FLOW = .95;                       // yard units a second

export class Rescue {
  /**
   * play(name) one sound per decision · say(key) one spoken line · clue({route}|null) the
   * dashed amber road · hand({from,to}|null) the showing hand · changed() worth saving ·
   * done({hoses, used, tries})
   */
  constructor({ ctx, images, plan, calm = false, now = null, play = () => {}, say = () => {}, clue = () => {}, hand = () => {}, changed = () => {}, earned = () => {}, done = () => {} }) {
    Object.assign(this, { ctx, images, plan, calm, play, say, clue, hand, changed, earned, done });
    this.kit = paintKit(ctx, images); this.patience = new Patience(5200, 8000);
    this.act = now?.act || 0; this.outCount = now?.out || 0; this.used = [...(now?.used || [])]; this.hoses = [...(now?.hoses || [])]; this.tries = now?.tries || 0; this.sat = !!now?.sat; this.wish = [...(now?.wish || [])]; this.given = [...(now?.given || [])]; this.piles = this.given.map(id => ({ id, at: -9999, hit: -9999 }));
    this.shares = (now?.lines || []).map(line => line.map(([x, y]) => [x / 1000, y / 1000]));
    this.clock = 0; this.cues = []; this.flights = []; this.litter = []; this.puffs = []; this.drops = []; this.grown = [];
    this.live = null; this.lines = []; this.water = { on: false, front: 0, jet: 0 }; this.lumps = []; this.quiet = 0; this.fullHints = 0; this.wobble = {};
    this.face = 'calm'; this.phase = 'arrive'; this.engineX = -.6; this.resumed = !!now;
    this.stuck = { pose: 0, at: null, gone: false }; this.sitter = null; this.girl = { pose: 'rayna-point' };
    this.sparks = []; this.big = { pose: 'big-umbrella', alive: this.act < 2 };
  }

  // ------------------------------------------------------------------- the lawn
  layout(W, H) {
    const old = this.L, L = this.L = layoutYard(this.plan, W, H);
    if (!old) {
      this.lines = this.shares.map(line => line.map(p => fromShare(L, p)));
      this.sparks = L.sparks.map(([x, y], i) => ({ i, x, y, alive: this.act === 0 && i >= this.outCount, hidden: i === 2 && this.outCount < 2, dodge: i === 1 && this.plan.n > 0 && !this.resumed }));
      if (this.resumed) this.settleIn();
      else this.arrive();
      return;
    }
    if (old.W === W && old.H === H) return;
    // The iPad turned: everything keeps its share of the lawn.
    const move = p => fromShare(L, toShare(old, p));
    this.lines = this.lines.map(line => line.map(move));
    this.sparks.forEach((s, i) => { [s.x, s.y] = L.sparks[i]; });
    for (const list of [this.litter, this.grown, this.puffs]) for (const o of list) [o.x, o.y] = move([o.x, o.y]);
    this.flights = []; this.read = readHose(this.lines, L.out); this.path = measure(this.read.path); if (this.phase === 'flow' || !this.path.total) this.stopWater();
    this.sitter = null;
    if (this.phase === 'flow') this.phase = 'draw';
    if (this.phase === 'draw' && this.lines.length) this.cue(300, () => this.turnOn());
  }
  cue(ms, fn) { this.cues.push({ at: this.clock + ms, fn }); }   // calm motion moves less; it never rushes a joke
  px(p) { return [p[0] * this.L.S, p[1] * this.L.S]; }

  arrive() {
    this.phase = 'arrive'; this.arriveAt = this.clock;
    this.cue(60, () => this.play('mandir_trumpet'));
    this.cue(900, () => { this.wobble.engine = this.clock; this.play('shop_thunk'); });
    this.cue(1300, () => { this.play(STUCK[this.plan.who].call); });
    this.cue(1900, () => { this.play('giggle'); });
    this.cue(2300, () => { if (this.phase === 'arrive') { this.phase = 'draw'; this.quiet = 0; this.say('fire_start'); } });
  }
  settleIn() {
    this.phase = 'draw'; this.engineX = 0; this.arriveAt = -9999;
    if (this.act >= 3) { this.act = 3; this.startSneeze(true); return; }
    if (this.lines.length) this.cue(500, () => this.turnOn());
  }

  /** What the water could get to right now. */
  targets() {
    if (this.act === 0) return this.sparks.filter(s => s.alive && !s.hidden).map(s => ({ id: 'spark', spark: s, x: s.x, y: s.y - .03, r: s.i === 2 ? (this.L.helmet ? .08 : .12) : .07 }));
    const { L } = this;
    if (this.act === 1) return [{ id: 'big', x: L.big[0], y: L.big[1] - .05, r: .1 }];
    if (this.act === 2) return [{ id: 'base', x: L.base[0], y: L.base[1], r: .1 }];
    return [];
  }

  // --------------------------------------------------------------------- her hand
  /** What to keep. A problem she has beaten is behind her at once: coming back in the middle of
   *  the laugh, she is at the next one, never asked for the same thing again on an emptier lawn. */
  progress() {
    const beaten = this.beaten === this.act, act = this.act + (beaten ? 1 : 0), hoses = this.hoses.map(h => h || []); if (beaten) hoses[this.act] = this.keepLines();
    return { act, out: act ? 3 : this.outCount, used: this.used, lines: beaten ? [] : this.keepLines(), hoses: Array.from({ length: hoses.length }, (_, i) => hoses[i] || []), tries: this.tries, sat: this.sat, wish: beaten && act === 2 ? this.wishes() : this.wish, given: beaten && act === 2 ? [] : this.given };
  }
  wishes() { return this.L.spots.filter(s => !this.used.includes(s.id)).map(s => s.id).slice(0, wishesOn(this.plan.n)); }
  get open() { return this.phase === 'draw' || this.phase === 'flow' || this.phase === 'arrive'; }
  begin(p, id = 0) {
    if (this.act === 3) { this.poke(p); return false; }
    if (!this.open) return false;
    if (this.sitter?.on && far(p, [this.sitter.x, this.sitter.y - .07]) < .15) { this.bounceSitter(); return false; }
    if (this.phase === 'arrive') { this.phase = 'draw'; this.engineX = 0; this.arriveAt = -9999; }
    this.quiet = 0; this.level = 0; this.clue(null); this.hand(null); this.dream = null;
    const path = this.read?.path || [], tip = path.length && this.read.knot < 0 ? path.at(-1) : this.L.out;
    const grab = far(p, tip) < (path.length ? .11 : HOSE.outlet) || (!path.length && this.onEngine(p));
    // A tap is only a tap: the water runs on until she really pulls.
    this.live = { points: grab ? [tip, p] : [p], held: grab, from: p, moved: 0, on: false };
    return true;
  }
  onEngine(p) { const { out, back: rear } = this.L; return p[0] > rear[0] - .02 && p[0] < out[0] + .06 && p[1] > rear[1] - .06 && p[1] < out[1] + .07; }
  extend(p) {
    const line = this.live; if (!line) return;
    const last = line.points.at(-1), d = far(last, p); if (d < .006) return;
    line.moved += d; line.points.push(p);
    if (!line.on && line.moved >= HOSE.tap) {
      if (!['draw', 'flow'].includes(this.phase)) { this.live = null; return; }   // too late for this one: it is already happening
      line.on = true; if (this.phase === 'flow' || this.water.on) this.stopWater(); this.phase = 'draw'; this.sitter = this.sitter?.sit ? this.sitter : null;
    }
    // The things her trunk goes over notice as it happens.
    for (const s of this.L.spots) if (!this.used.includes(s.id) && !line['on' + s.id] && Math.hypot((p[0] - s.x) / s.rx, (p[1] - s.y) / s.ry) < HOSE.through) { line['on' + s.id] = true; this.wobble[s.id] = this.clock; this.play(SOURCES[s.id].call); }
  }
  lift(discarded = false, cut = false) {
    const line = this.live; this.live = null; if (!line) return;
    if (discarded) { if (line.on && this.lines.length) this.cue(200, () => this.turnOn()); return; }
    if (!line.on) { this.poke(line.from); return; }
    this.tries++;
    this.lines.push(line.points); this.look(); this.changed();
    this.wantAt = this.clock + (cut ? 4000 : this.calm ? 200 : 380);   // cut short by something else: she may go on
  }
  look() { this.read = readHose(this.lines, this.L.out); this.path = measure(this.read.path); }
  undo() {
    if (this.live) { this.live = null; return true; }
    if (!this.lines.length || !['draw', 'flow'].includes(this.phase)) return false;
    this.lines.pop(); this.clue(null); this.hand(null); this.stopWater(); this.sitter = null; this.wantAt = 0; this.phase = 'draw'; this.quiet = 0;
    this.read = readHose(this.lines, this.L.out); this.path = measure(this.read.path); this.changed();
    if (this.read.path.length) this.wantAt = this.clock + 420;
    return true;
  }
  /** A tap on something: it answers. Nothing is judged. */
  poke(p) {
    const { L } = this;
    if (this.act === 3) { if (this.phase === 'full') this.achoo(); return; }
    if (this.phase === 'draw') this.patience.fumble();   // taps are for fun: a few in a row and the hand shows how to draw it
    const spot = L.spots.find(s => Math.hypot((p[0] - s.x) / s.rx, (p[1] - s.y) / s.ry) < 1.15);
    if (spot) { this.wobble[spot.id] = this.clock; this.play(this.used.includes(spot.id) ? 'tap' : SOURCES[spot.id].call); return; }
    for (const s of this.sparks) if (s.alive && !s.hidden && far(p, [s.x, s.y - .04]) < .1) { s.jump = this.clock; this.play('giggle'); return; }
    if (this.onEngine(p)) { this.wobble.engine = this.clock; this.setFace('laugh', 900); this.play('mandir_trumpet'); return; }
    if (this.act === 1 && far(p, [L.big[0], L.big[1] - .1]) < .15) { this.wobble.big = this.clock; this.play('giggle'); return; }
    if (!this.stuck.gone && far(p, this.perch()) < .16) { this.wobble.stuck = this.clock; this.play(STUCK[this.plan.who].call); return; }
    if (far(p, this.girlAt()) < .16) { this.wobble.girl = this.clock; this.play('giggle'); return; }
    // Bare grass: a drip, so a touch is never nothing.
    this.puffs.push({ kind: 'splash', x: p[0], y: p[1], at: this.clock, life: 420, size: .05 }); this.play('drip');
  }

  // ------------------------------------------------------------------- the water
  stopWater() { const was = this.water; this.water = { on: false, front: 0, jet: 0, kept: was.jet && this.read ? this.read.path.length : 0 }; this.lumps = []; if (this.stream) { this.stream = false; this.play('shop_plop'); } this.setFace('calm'); }
  setFace(face, ms = 0) { this.face = face; this.faceTill = ms ? this.clock + ms : 0; }
  turnOn() {
    if (this.live?.on || this.act > 2) return;
    this.wantAt = 0;
    const read = this.read = readHose(this.lines, this.L.out); this.path = measure(read.path);
    // Whatever she cut off is slurped away, and does not come back.
    if (read.kinds.includes('cut') || read.kinds.includes('tap')) { this.lines = this.lines.filter((_, i) => !['cut', 'tap'].includes(read.kinds[i])); this.read = readHose(this.lines, this.L.out); this.path = measure(this.read.path); }
    const r = this.read;
    if (!r.path.length && r.knot < 0) { this.dry(); return; }
    this.phase = 'flow';
    this.spots = this.L.spots.filter(s => !this.used.includes(s.id));
    this.got = r.knot >= 0 ? [] : picks(r.path, this.spots);
    this.speed = Math.max(FLOW, this.path.total / 2.1);
    this.water = { on: true, front: 0, jet: 0, from: this.clock };
    this.lumps = [];
    this.goal = r.knot >= 0 ? null : spray(r, this.targets());
    this.planSitter();
    this.play('shop_lever');
  }
  /** Nothing she drew touches the engine: the water comes out right here, and shows her. */
  dry() {
    this.phase = 'draw'; this.quiet = 0;
    const [x, y] = this.L.out; this.setFace('full', 700); this.wobble.engine = this.clock;
    this.cue(420, () => { this.puffs.push({ kind: 'splash', x: x + .03, y: y + .05, at: this.clock, life: 700, size: .11 }); this.play('splash'); this.puddle = { x: x + .05, y: y + .05, at: this.clock }; });
    this.cue(900, () => { if (this.phase === 'draw' && !this.live && this.read?.gap) { this.play('ink_hint'); this.showGap(this.read.gap); } });
  }
  showGap(gap) { this.clue({ route: gap, tries: this.tries, level: this.tries > 2 ? 3 : 1 }); }

  /** Once in a rescue Dada finds just the spot for a quiet cup of chai. */
  planSitter() {
    this.sitter = null;
    if (this.act !== 2 || this.sat || !this.got.length || this.goal?.hit?.id !== 'base') return;
    const from = this.got[0].at, total = this.path.total;
    let best = null;
    for (let d = Math.max(.1, from + .1); d < total - .08; d += .03) {
      const [x, y] = this.path.point(d), clear = Math.min(...this.L.spots.map(s => far([x, y], [s.x, s.y])), far([x, y], this.L.tower) - .04, x - .1, this.L.sx - x - .1);
      if (!best || clear > best.clear) best = { d, x, y, clear };
    }
    if (!best) return;
    const right = best.x > this.L.sx / 2;
    const sat = SITTERS[this.plan.sitter]; this.sitter = { ...best, pose: sat.sit, fly: sat.fly, h: sat.h, say: sat.say, from: right ? this.L.sx + .15 : -.15, at: this.clock, on: false, lift: 0, right };
  }
  bounceSitter() {
    const s = this.sitter; if (!s?.on) return;
    this.sat = true; s.on = false; s.flung = this.clock; this.hand(null); this.play('boing'); this.setFace('calm'); this.wobble.girl = this.clock;
    this.cue(260, () => this.play('fall_whistle'));
    this.water.held = false;
    const landX = clamp(s.x + (s.right ? -.26 : .26), .2, this.L.sx - .2); s.to = [landX, Math.min(this.L.sy - .06, s.y + .1)];
    this.cue(980, () => { this.play('shop_thunk'); s.sit = true; s.x = s.to[0]; s.y = s.to[1]; s.flung = 0; this.play('giggle'); });
    this.changed();
  }

  tickWater(dt) {
    const w = this.water; if (!w.on || this.phase !== 'flow') return;
    const total = this.path.total, step = this.speed * dt / 1000, s = this.sitter;
    const wall = s && !s.flung && !s.sit ? s.d - .05 : Infinity;
    w.front = Math.min(total, wall, w.front + step);
    // What it goes through is on its way, behind the front.
    for (const g of this.got) if (!g.sent && w.front >= Math.min(g.at, wall)) {
      g.sent = true; const kind = SOURCES[g.id]; this.wobble[g.id] = this.clock; this.play(kind.call);
      for (let k = 0; k < kind.count; k++) this.lumps.push({ id: g.id, k, d: g.at, wait: k * 105 });
    }
    for (const l of this.lumps) {
      if (l.wait > 0) { l.wait -= dt; continue; }
      if (!l.heard) { l.heard = true; this.play('hose_lump'); }
      const queue = wall < Infinity ? wall - .012 * l.k : Infinity;
      l.d = Math.min(total, queue, l.d + step);
      if (l.d >= total && !l.out) { l.out = true; this.popOut(l); }
    }
    this.lumps = this.lumps.filter(l => !l.out);
    if (wall < Infinity && w.front >= wall) {
      if (!w.held) { w.held = this.clock; this.play('hose_swell'); this.setFace('full'); }
      s.lift = Math.min(1, s.lift + dt / 1500);
      if (this.clock > (s.hintAt ||= w.held + 2100)) { s.hints = (s.hints || 0) + 1; s.hintAt = this.clock + (s.hints < 3 ? 7000 : 16000); this.hand({ tap: [s.x, s.y - .05] }); }   // he sits there until she does it
      return;
    }
    if (this.read.knot >= 0) { if (w.front >= total) this.tickKnot(dt); return; }
    if (w.front < total) { if (this.lumps.length) this.setFace('full', 200); return; }
    if (!w.jet) { w.jet = this.clock; this.stream = true; this.play('fire_jet'); this.jetTo = this.goal; }
    if (w.jet && !w.told && this.clock - w.jet > (this.calm ? 200 : 520) && !this.lumps.length && this.got.every(g => g.sent)) { w.told = true; this.cue(this.got.length ? 420 : 180, () => this.result()); }
  }

  /** One thing out of the end of the hose, over the grass. */
  popOut(l) {
    const kind = SOURCES[l.id], goal = this.goal, tip = this.path.point(this.path.total), n = l.k, spread = (n % 2 ? 1 : -1) * (.03 + .024 * n);
    const to = goal.hit ? [goal.x + spread * (goal.hit.id === 'spark' ? 1.5 : 1), goal.y + (goal.hit.id === 'big' ? -.02 - .015 * n : .03 + .012 * (n % 3))] : [goal.x + spread * 1.4, goal.y + .03 * ((n % 3) - 1)];
    this.play(l.id === 'ducks' ? 'hose_duck' : kind.out);
    this.toss(kind.items[n % kind.items.length], tip, to, { ms: 520, arc: .2 + .03 * (n % 3), spin: l.id === 'ducks' ? 0 : (n % 2 ? 5 : -5), size: this.itemSize(l.id), id: l.id, then: f => this.landed(l, to, f) });
  }
  itemSize(id) { return { ducks: .085, socks: .085, bubbles: .1, flowers: .068, ladoos: .06, colours: .15 }[id]; }
  toss(key, from, to, { ms = 500, arc = .2, spin = 0, size = .08, then = null, id = '' } = {}) { this.flights.push({ key, from, to, at: this.clock, ms: this.calm ? 160 : ms, arc, spin, size, then, id }); }
  landed(l, to) {
    const kind = SOURCES[l.id];
    if (l.id === 'colours') { this.puffs.push({ kind: kind.items[l.k % 3], x: to[0], y: to[1], at: this.clock, life: 1500, size: .2, grow: 1.6 }); return; }
    if (l.id === 'bubbles') { this.floaters ||= []; this.floaters.push({ x: to[0], y: to[1], at: this.clock, k: l.k }); return; }
    if (this.goal?.hit?.id === 'big' || this.goal?.hit?.id === 'base') return;     // the pile there is painted by its own scene
    this.leave(kind.rests[l.k % kind.rests.length], to, l.id);
  }
  leave(key, [x, y], id) { this.litter.push({ key, x: clamp(x, .06, this.L.sx - .06), y: clamp(y, .38 * this.L.sy, this.L.sy - .04), id, size: this.itemSize(id), at: this.clock, turn: id === 'ducks' ? 0 : ((this.litter.length * 2.4) % 1.6) - .8, flip: this.litter.length % 2 === 1 }); if (this.litter.length > 26) this.litter.shift(); }

  /** A knot lets nothing past. It swells, and then it goes. */
  tickKnot(dt) {
    const w = this.water; w.knot = Math.min(1, (w.knot || 0) + dt / 1500);
    if (!w.swell) { w.swell = true; this.play('hose_swell'); this.setFace('full'); }
    if (w.knot < 1 || this.phase !== 'flow') return;
    const i = this.read.knot, line = this.lines[i]; this.lines = this.lines.filter((_, j) => j !== i);
    const xs = line.map(p => p[0]), ys = line.map(p => p[1]);
    this.loose = { line, mid: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], at: this.clock };
    this.stopWater(); this.phase = 'show'; this.play('deflate'); this.setFace('laugh', 1800); this.wobble.girl = this.clock;
    this.read = readHose(this.lines, this.L.out); this.path = measure(this.read.path); this.changed();
    this.cue(1700, () => { this.loose = null; this.phase = 'draw'; this.quiet = 0; this.play('giggle'); this.nudge(); });
  }

  // ----------------------------------------------------------------- what it did
  result() {
    if (this.phase !== 'flow') return;
    const hit = this.goal.hit;
    if (!hit) { this.missed(); return; }
    if (hit.id === 'spark') this.sparkOut(hit.spark);
    else if (hit.id === 'big') this.bigMeets();
    else this.baseMeets();
  }
  /** It landed on the grass. The grass likes it. She can see how far there is to go. */
  missed() {
    const { x, y } = this.goal;
    if (y > .34 * this.L.sy && x > .05 && x < this.L.sx - .05) for (let i = 0; i < 3; i++) this.grown.push({ x: x + (i - 1) * .045, y: y + (i % 2) * .025, at: this.clock + i * 120, k: this.grown.length });
    if (this.grown.length > 24) this.grown.splice(0, this.grown.length - 24);
    this.play('twinkle'); this.cue(500, () => { this.play('giggle'); for (const s of this.sparks) if (s.alive) s.jump = this.clock; this.wobble.big = this.clock; });
    this.cue(1500, () => { if (this.live || this.wantAt) return; this.stopWater(); this.phase = 'draw'; this.quiet = 0; this.nudge(); });
  }
  /** Bits of hose that never joined anything are done with once the water has got there without them. */
  tidy() { const kinds = this.read?.kinds || []; if (!kinds.includes('loose')) return; this.lines = this.lines.filter((_, i) => kinds[i] !== 'loose'); this.look(); this.play('shop_coil'); this.changed(); }
  /** Her newest piece lies loose: that is the place to mend, before anything else. */
  get broken() { return this.read?.gap && this.read.kinds.at(-1) === 'loose' ? this.read.gap : null; }
  /** The missing piece: from where the water comes out to the nearest thing that wants it. */
  nudge() {
    if (this.broken) { this.play('ink_hint'); this.showGap(this.broken); return; }
    const tip = this.read?.path.length ? this.read.tip : this.L.out, list = this.targets(); if (!list.length) return;
    const t = list.reduce((a, b) => far(tip, [b.x, b.y]) < far(tip, [a.x, a.y]) ? b : a);
    if (this.read?.path.length) { this.play('ink_hint'); this.clue({ route: this.routeTo(tip, t), tries: this.tries, level: this.tries > 3 ? 3 : 1 }); }
  }
  routeTo(tip, t) {
    // The way to the engine's own back goes round it, never through it.
    if (t.spark?.i === 2 && !this.L.helmet) return [tip, [Math.max(.36, tip[0]), this.L.rear[1] - .13], [this.L.rear[0] + .12, this.L.rear[1] - .12], [this.L.rear[0] + .03, this.L.rear[1] - .06]];
    const way = [tip, [t.x, t.y]];
    if (this.act > 0 && !this.got?.length && this.thirsty) { const s = this.nearSpot(tip); if (s) way.splice(1, 0, [s.x, s.y]); }
    return way;
  }
  nearSpot(p) { const free = this.L.spots.filter(s => !this.used.includes(s.id) && (!this.wish.length || this.act !== 2 || this.wish.includes(s.id))); return free.length ? free.reduce((a, b) => far(p, [b.x, b.y]) < far(p, [a.x, a.y]) ? b : a) : null; }

  sparkOut(spark) {
    if (spark.dodge) { this.dodged(spark); return; }
    this.phase = 'show'; spark.shock = this.clock; this.play('ink_step');
    if (spark.i === 2) { this.girl.wet = this.clock; this.setFace('laugh', 2400); this.wobble[this.L.helmet ? 'girl' : 'engine'] = this.clock; }
    this.cue(420, () => { spark.alive = false; this.outCount++; if (!this.sparks.some(q => q.alive)) this.beaten = 0; this.play('steam'); this.puffs.push({ kind: 'spark-steam', x: spark.x, y: spark.y - .05, at: this.clock, life: 2600, size: .13, rise: .34 }); this.changed(); });
    this.cue(1050, () => {
      this.stopWater(); this.tidy(); const left = this.sparks.filter(s => s.alive);
      if (!left.length) { this.girl.cheer = this.clock; this.cue(900, () => this.slurp(1)); return; }
      this.phase = 'draw'; this.quiet = 0;
      const last = left.find(s => s.hidden);
      if (last && left.length === 1) { last.hidden = false; last.hop = this.clock; this.play('boing'); this.cue(650, () => { this.play(this.L.helmet ? 'giggle' : 'mandir_trumpet'); this.setFace('full', 1400); this.wobble[this.L.helmet ? 'girl' : 'engine'] = this.clock; }); }
    });
  }

  /** From the second day one of them is quicker than she thinks. Once. */
  dodged(spark) {
    this.phase = 'show'; spark.dodge = false; spark.from = [spark.x, spark.y]; spark.hop = this.clock; [spark.x, spark.y] = this.L.dodge; this.L.sparks[spark.i] = this.L.dodge; this.play('boing');
    this.cue(700, () => { spark.jump = this.clock; this.play('giggle'); });
    this.cue(1100, () => { this.stopWater(); this.phase = 'draw'; this.quiet = 0; this.nudge(); });
  }

  /** The big one. Water he can keep off. Anything else is a surprise. */
  bigMeets() {
    const got = this.got.find(g => !this.used.includes(g.id));
    if (!got) {
      this.phase = 'show'; this.thirsty = true; this.big.pose = 'big-laugh'; this.big.dry = this.clock; this.play('giggle'); this.play('drip');
      this.cue(1500, () => { this.big.pose = 'big-umbrella'; this.stopWater(); this.phase = 'draw'; this.quiet = 0; this.callSpots(); });
      return;
    }
    this.phase = 'show'; this.used.push(got.id); this.used = [...new Set(this.used)]; this.big.got = got.id; this.big.gotAt = this.clock; this.beaten = 1; this.play('ink_fix'); this.changed();
    const b = this.big, t = this.clock; b.pose = 'big-wow';
    const end = ms => { this.cue(ms, () => { b.alive = false; this.stopWater(); this.play('steam'); this.puffs.push({ kind: 'spark-steam', x: this.L.big[0], y: this.L.big[1] - .1, at: this.clock, life: 3000, size: .22, rise: .4 }); this.girl.cheer = this.clock; }); this.cue(ms + 1300, () => this.slurp(2)); };
    const leave = (ms, n = 4) => this.cue(ms, () => { const kind = SOURCES[got.id]; for (let i = 0; i < n; i++) if (kind.rests.length) this.leave(kind.rests[i % kind.rests.length], [this.L.big[0] + (i - 1.5) * .07, this.L.big[1] + .02 + (i % 2) * .035], got.id); });
    if (got.id === 'flowers') { this.cue(500, () => { b.pose = 'big-sneeze'; this.play('mandir_sniff'); }); this.cue(1500, () => { this.play('mandir_choo'); b.blow = this.clock; }); leave(1550); end(1600); }
    else if (got.id === 'ladoos') { this.cue(500, () => { b.pose = 'big-full'; this.play('munch'); }); this.cue(1100, () => this.play('munch')); this.cue(1700, () => this.play('munch')); leave(2100, 2); end(2300); }
    else if (got.id === 'socks') { this.cue(700, () => { b.pose = 'big-asleep'; this.play('snore'); }); leave(600, 5); end(2500); }
    else if (got.id === 'bubbles') { this.cue(600, () => { b.floatAt = this.clock; b.pose = 'big-laugh'; this.play('slide_up'); }); end(2600); }
    else if (got.id === 'colours') { this.cue(500, () => { b.pose = 'big-laugh'; b.tint = this.clock; this.play('sparkle'); }); end(2100); }
    else { b.sat = this.clock; this.cue(650, () => { b.pose = 'big-wow'; this.play('squeak'); }); leave(1500, 4); end(1500); }
    void t;
  }
  callSpots() {
    if (this.broken) { this.cue(200, () => { if (this.phase === 'draw' && !this.live) this.nudge(); }); return; }
    let k = 0; for (const s of this.L.spots) if (!this.used.includes(s.id)) { this.cue(200 + k * 420, () => { this.wobble[s.id] = this.clock; this.play(SOURCES[s.id].call); }); k++; }
    if (this.act === 2) this.cue(200 + k * 420, () => { if (this.phase !== 'draw' || this.live) return; this.imagine(true); this.patience.shown = 1; this.patience.quiet = 0; });   // and what they are for
    this.cue(200 + k * 420, () => { if (this.phase === 'draw' && !this.live && this.tries > 1 && this.thirstyTold) this.nudgeRound(); this.thirstyTold = true; });
  }
  /** Second time plain water did nothing: show a way round through something. */
  nudgeRound() {
    const s = this.nearSpot(this.L.out), t = this.targets()[0]; if (!s || !t) return;
    this.clue({ route: [this.L.out, [s.x, s.y], [t.x, t.y]], tries: this.tries, level: 1 });
  }

  /** At the bottom of the tower. What came out is what they land in. */
  baseMeets() {
    const who = STUCK[this.plan.who], fresh = this.got.filter(g => !this.used.includes(g.id)).map(g => g.id);
    const right = this.wish.length ? fresh.filter(id => this.wish.includes(id) && !this.given.includes(id)) : fresh.slice(0, 1);
    if (fresh.length && !right.length) { this.notThat(fresh[0]); return; }
    if (!right.length) {
      this.phase = 'show'; this.thirsty = true; this.stuck.no = this.clock; this.play(who.call);
      this.cue(1500, () => { this.stopWater(); this.phase = 'draw'; this.quiet = 0; this.callSpots(); });
      return;
    }
    this.phase = 'show'; right.forEach((id, i) => { this.used.push(id); this.given.push(id); this.piles.push({ id, at: this.clock + i * 260 }); }); if (!this.wish.some(id => !this.given.includes(id))) this.beaten = 2; this.play('ink_fix'); this.changed();
    if (this.wish.some(id => !this.given.includes(id))) { // one of the two: he likes it, and points at the other
      this.stuck.askAt = this.clock + 400; this.cue(700, () => { this.play(who.call); this.wobble.wish = this.clock; });
      this.cue(1500, () => { this.stopWater(); this.phase = 'draw'; this.quiet = 0; this.callSpots(); }); return;
    }
    const got = { id: right.at(-1) }; this.hoses[2] = this.keepLines();
    this.cue(700, () => this.stopWater());
    this.cue(900, () => { this.stuck.jump = this.clock; this.play(who.call); this.play('fall_whistle'); });
    this.cue(1650, () => { this.stuck.jump = 0; this.stuck.down = this.clock; this.stuck.gone = true; this.stuck.wear = got.id; this.play({ ducks: 'quack', socks: 'shop_thunk', bubbles: 'boing', flowers: 'shop_thunk', ladoos: 'shop_plop', colours: 'whoosh' }[got.id]); for (const q of this.piles) q.hit = this.clock; this.girl.cheer = this.clock; });
    this.cue(2300, () => this.play('giggle'));
    this.cue(3400, () => { this.ride = { at: this.clock, d: this.path.total }; this.play('slide_up'); });
  }
  /** He asked for something else. What came out is his to throw back, and nothing is used up. */
  notThat(id) {
    const who = STUCK[this.plan.who], kind = SOURCES[id], [x, y] = this.L.base; this.phase = 'show'; this.stuck.no = this.clock; this.play(who.call);
    if (kind.rests.length) for (let i = 0; i < 3; i++) this.leave(kind.rests[i % kind.rests.length], [x + (i - 1) * .1, y + .04 + (i % 2) * .03], id);
    this.cue(800, () => { this.wobble.wish = this.clock; this.play('pop'); });
    this.cue(1700, () => { this.stopWater(); this.phase = 'draw'; this.quiet = 0; const want = this.L.spots.find(s => this.wish.includes(s.id) && !this.given.includes(s.id)); if (want) { this.wobble[want.id] = this.clock; this.play(SOURCES[want.id].call); } });
  }
  keepLines() { return this.lines.map(line => line.map(p => toShare(this.L, p).map(v => Math.round(v * 1000)))); }

  tickRide(dt) {
    const r = this.ride; if (!r) return;
    r.d -= Math.max(.75, this.path.total / 3.4) * dt / 1000 * (this.calm ? 3 : 1);
    if (Math.floor(r.d / .22) !== r.beat) { r.beat = Math.floor(r.d / .22); this.play(r.beat % 2 ? 'whoosh' : 'spring'); }
    if (r.d > 0) return;
    this.ride = null; this.stuck.home = this.clock; this.play('boing'); this.wobble.engine = this.clock; this.setFace('laugh', 1500);
    this.cue(1100, () => this.slurp(3));
  }

  /** The trunk goes back in like spaghetti, and the lawn is ready for the next problem. */
  slurp(next) {
    this.phase = 'slurp'; this.hoses[this.act] = this.keepLines(); this.slurpAt = this.clock; this.stopWater(); this.play('shop_coil'); this.clue(null); this.hand(null);
    this.cue(this.path?.total ? 850 : 100, () => {
      this.lines = []; this.read = null; this.path = null; this.act = next; this.phase = 'draw'; this.quiet = 0; this.got = null; this.thirsty = false; this.thirstyTold = false; this.dream = null;
      this.setFace('laugh', 700); this.play('shop_pop'); this.changed();
      if (next === 1) { this.big.pose = 'big-umbrella'; this.wobble.big = this.clock; this.play('giggle'); }
      if (next === 2) { this.wish = this.wishes(); this.given = []; this.stuck.askAt = this.clock; this.wobble.wish = this.clock; this.play(STUCK[this.plan.who].call); this.changed(); }
      if (next === 3) this.startSneeze();
    });
  }

  // ------------------------------------------------------- something up its trunk
  startSneeze(resumed = false) {
    this.phase = 'visit'; this.stuck.gone = true; this.stuck.home ||= this.clock - 9999; this.big.alive = false;
    // Whoever comes to look stands beside whoever sat down on her hose, never on top of them.
    const sat = this.sitter?.sit ? this.sitter : null, gx = this.L.sx * .66, crowded = sat && Math.abs(sat.x - gx) < .19;
    this.guest = { at: this.clock, pose: 0, x: crowded ? clamp(sat.x + (sat.x > gx - .04 ? -.21 : .21), .34, this.L.sx - .16) : gx, y: this.L.sy * .74 };
    if (resumed) this.guest.at -= 900;
    this.play('step');
    this.cue(1250, () => { this.phase = 'full'; this.quiet = 0; this.setFace('full'); this.play('stretch'); this.wobble.engine = this.clock; });
  }
  achoo() {
    if (this.phase !== 'full') return;
    this.phase = 'show'; this.earned({ hoses: this.hoses, used: this.used, tries: this.tries }); this.hand(null); this.setFace('sneeze'); this.play('elephant_in');
    this.cue(900, () => {
      this.setFace('laugh'); this.play('elephant_sneeze'); this.wobble.engine = this.clock; this.blast = this.clock;
      const from = this.L.out, ids = this.used.length ? this.used : ['ducks']; let k = 0;
      for (let i = 0; i < 9; i++) {
        const id = ids[i % ids.length], kind = SOURCES[id], onGuest = i % 3 !== 2, to = onGuest ? [this.guest.x + (i % 2 ? .05 : -.04) + .02 * i - .08, this.guest.y - .26 + .03 * (i % 3)] : [this.L.sx * (.36 + .06 * i), this.L.sy * (.66 + .03 * (i % 4))];
        this.cue(40 + i * 70, () => this.toss(kind.items[i % kind.items.length], from, to, { ms: 620, arc: .24, spin: id === 'ducks' ? 0 : 7, size: this.itemSize(id) * 1.1, id, then: () => {
          if (id === 'colours') this.puffs.push({ kind: kind.items[i % 3], x: to[0], y: to[1], at: this.clock, life: 1300, size: .2, grow: 1.6 });
          if (onGuest) { this.guest.hit ||= this.clock; if (kind.rests.length && k < 3) { this.guest.wear ||= []; this.guest.wear.push(id); k++; } if (i === 0) { this.play('splash'); this.guest.pose = 1; } }
          else if (kind.rests.length) this.leave(kind.rests[0], to, id);
          this.play(kind.out);
        } }));
      }
      this.cue(900, () => { this.girl.wet = this.clock; this.girl.stay = true; });
      this.cue(1500, () => this.play('giggle'));
      this.cue(2600, () => { this.play('ink_done'); this.phase = 'end'; this.startParade(); this.done({ hoses: this.hoses, used: this.used, tries: this.tries }); });
    });
  }

  /** Home, along every hose she drew today, one after the other, with everybody behind. */
  startParade() {
    const back = h => (h || []).map(line => line.map(p => fromShare(this.L, [p[0] / 1000, p[1] / 1000]))), roads = [0, 1, 2].map(i => readHose(back(this.hoses[i]), this.L.out).path), all = [...roads[0], ...[...roads[1]].reverse(), ...roads[2]];
    if (all.length < 8) return;
    const path = measure(all), ms = clamp(path.total / .75, 4, 8.5) * 1000; this.parade = { path, roads, at: this.clock + 300, ms: this.calm ? 900 : ms };
    this.cue(300, () => this.play('mandir_trumpet')); for (let i = 1; i < 6; i++) this.cue(300 + ms * i / 6, () => this.play(i % 2 ? 'patter' : 'giggle'));
    this.cue(400 + ms, () => { this.play('mandir_trumpet'); });
  }

  // --------------------------------------------------------------------- the clock
  update(dt) {
    this.clock += dt;
    if (!this.L) return;
    const due = this.cues.filter(c => c.at <= this.clock); if (due.length) { this.cues = this.cues.filter(c => c.at > this.clock); for (const c of due.sort((a, b) => a.at - b.at)) c.fn(); }
    if (this.wantAt && this.clock >= this.wantAt && !this.live && ['draw', 'flow'].includes(this.phase)) this.turnOn();
    this.engineX = lerp(-.62, 0, ease((this.clock - (this.arriveAt ?? -9999)) / 950));
    this.tickWater(dt); this.tickRide(dt);
    for (const f of this.flights) if (this.clock >= f.at + f.ms && !f.done) { f.done = true; f.then?.(f); }
    this.flights = this.flights.filter(f => !f.done); this.puffs = this.puffs.filter(p => this.clock - p.at < p.life);
    if (this.floaters) this.floaters = this.floaters.filter(f => this.clock - f.at < 4200);
    if (this.faceTill && this.clock > this.faceTill) { this.faceTill = 0; this.face = 'calm'; }
    if (this.sitter && !this.sitter.on && !this.sitter.flung && !this.sitter.sit && this.clock - this.sitter.at > 900) { this.sitter.on = true; this.play('market_stamp'); this.play(this.sitter.say); }
    this.tickHelp(dt);
  }
  get quiet() { return this.patience.quiet; }
  set quiet(v) { this.patience.quiet = v; }
  tickHelp(dt) {
    if (this.phase === 'full' && !this.live) {
      this.quiet += dt; if (this.quiet < 2600) return; this.quiet = -2500;
      this.hand({ tap: this.enginePoint(ENGINE_ART.cheek) }); if (++this.fullHints > 4) this.achoo(); return;
    }
    this.fullHints = 0;
    if (this.patience.tick(dt, [this.act, this.outCount, this.given.length, !!this.thirsty, !!this.broken].join(':'), !!this.live || !!this.wantAt || this.phase !== 'draw')) this.help(this.patience.shown);
  }
  /** She has stopped. First whoever is waiting for it asks again. After that the hand draws the hose that would do it. */
  help(n) {
    const route = this.shownRoute(n); if (!route) return;
    if (this.act > 0 && this.thirsty && n < 2 && !this.broken) { this.imagine(true); return; }
    if (this.act === 2 && !this.broken && route.length > 2) this.imagine(false);
    this.hand({ route });
  }
  /** Plain water does nothing for the big one or for whoever is up high, so once she knows that,
   *  or has been stuck a while, the way shown goes through something that does. */
  shownRoute(n = 2) {
    if (this.broken) return this.broken;
    const tip = this.read?.path.length ? this.read.tip : this.L.out, list = this.targets(); if (!list.length) return null;
    const t = list.reduce((a, b) => far(tip, [b.x, b.y]) < far(tip, [a.x, a.y]) ? b : a), s = this.act > 0 && (this.thirsty || n > 1) && this.nearSpot(this.L.out);
    return s ? [this.L.out, [s.x, s.y], [t.x, t.y]] : this.routeTo(tip, t);
  }
  /** What the one up high is hoping for: something soft, sailing over to the foot of the tower. Another one each time. */
  imagine(call) {
    const near = this.nearSpot(this.L.out); if (!near) return; let s = near;
    if (this.act === 2) { if (call) { const free = this.L.spots.filter(q => !this.used.includes(q.id) && (!this.wish.length || this.wish.includes(q.id))); s = free[(this.dreams = (this.dreams ?? -1) + 1) % free.length] || near; }
      this.dream = { id: s.id, from: [s.x, s.y], at: this.clock }; this.stuck.askAt = this.clock; this.wobble.wish = this.clock; }
    this.wobble[s.id] = this.clock; if (call) this.play(this.act === 2 ? STUCK[this.plan.who].call : SOURCES[s.id].call);
  }

  // ------------------------------------------------------------------- positions
  engineBox() { const w = this.L.tall ? ENGINE_ART.tall : ENGINE_ART.w, img = this.images['engine-calm'], h = img ? w * img.height / img.width : w * .66, [ox, oy] = this.L.out; return { x: ox - ENGINE_ART.out[0] * w, y: oy - ENGINE_ART.out[1] * h, w, h }; }
  enginePoint([u, v]) { const b = this.engineBox(); return [b.x + b.w * u, b.y + b.h * v]; }
  girlAt() { return this.L.girl; }
  perch() { const spec = TOWERS[STUCK[this.plan.who].tower], h = this.L.towerH, img = this.images['tower-' + STUCK[this.plan.who].tower], w = img ? h * img.width / img.height : h * .6; return [this.L.tower[0] + (spec.perch[0] - spec.foot[0]) * w, this.L.tower[1] + (spec.perch[1] - spec.foot[1]) * h]; }
}
