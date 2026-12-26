// scene.js - the elephant fire engine, one problem at a time (plan.js says which).
//
// She pulls the trunk; it goes where her hand goes, and what it does depends on where it gets
// to (hose.js). Every problem is the same three beats: Rayna thinks of it (a bubble: trunk,
// arrow, what), her hand does it, and then it has the whole stage for a moment.
import { measure, heading, follow, aim, dips, wall, wayRound, far, HOSE } from './hose.js';
import { SOURCES, STUCK, TOWERS, SITTERS, WEAK, ENGINE_ART, stepsFor, bendsFor, layoutYard, toShare, fromShare } from './plan.js';
import { paintKit, clamp, ease, lerp } from '../../world/river-paint.js';
import { Patience } from '../patience.js';

const NEVER = -99999;
export { ENGINE_ART };

export class Rescue {
  /** play(name) a sound · say(key) one spoken line · changed() worth saving · earned/done({hoses, used, bumps, steers}) */
  constructor({ ctx, images, plan, calm = false, now = null, play = () => {}, say = () => {}, changed = () => {}, earned = () => {}, done = () => {} }) {
    Object.assign(this, { ctx, images, plan, calm, play, say, changed, earned, done });
    this.kit = paintKit(ctx, images); this.steps = stepsFor(plan.n); this.i = clamp(now?.step || 0, 0, this.steps.length - 1); this.resumed = !!now && this.i > 0;
    this.used = [...(now?.used || [])]; this.hoses = [...(now?.hoses || [])]; this.bumps = now?.bumps || 0; this.steers = now?.steers || 0;
    this.clock = 0; this.cues = []; this.flights = []; this.litter = []; this.puffs = []; this.grown = []; this.floaters = []; this.wobble = {}; this.told = {};
    this.patience = new Patience(4200, 5200); this.live = null; this.path = null; this.water = { on: false, front: 0, jet: 0 }; this.lumps = []; this.loaded = null;
    this.face = 'calm'; this.phase = 'arrive'; this.engineX = -.8; this.arriveAt = NEVER;
    this.fires = []; this.bushes = []; this.spots = []; this.big = null; this.stuck = null; this.piles = []; this.girl = {}; this.cam = { k: 1, x: 0, y: 0, at: NEVER, ms: 1, from: null };
  }

  // ------------------------------------------------------------------- the lawn
  layout(W, H) {
    const old = this.L; if (old && old.W === W && old.H === H) return; const L = this.L = layoutYard(this.plan, W, H);
    if (!old) { if (this.resumed) { this.engineX = 0; this.enter(this.i); } else this.arrive(); return; }
    // Turned over: everything keeps its share of the lawn, and a trunk that was out comes home.
    const move = p => fromShare(L, toShare(old, p)); for (const list of [this.litter, this.grown, this.puffs, this.floaters]) for (const o of list) [o.x, o.y] = move([o.x, o.y]);
    this.flights = []; this.live = null; this.sitter = null; this.demo = null; this.place(); if (this.thought) this.thought = this.goalFor();
    if (this.path && !['ride', 'end'].includes(this.phase)) { const half = this.gulping || (this.phase === 'flow' && this.through?.id); if (half) this.refill(half); this.gulping = null; this.path = null; this.tip = null; this.stopWater(); this.lumps = []; if (this.phase === 'flow') this.phase = 'draw'; } else if (this.path) { const pts = this.path.points.map(move); this.path = measure(pts); this.path.points = pts; this.tip = pts.at(-1); if (this.ride) this.ride.d = Math.min(this.ride.d, this.path.total); }
    this.cam = { k: 1, x: 0, y: 0, at: NEVER, ms: 1, from: null };
  }
  /** What stands where, for the problem she is at. */
  place() {
    const { L, step } = this; for (const f of this.fires) [f.x, f.y] = f.i === 2 ? L.hat : L.fires[f.i]; for (const s of this.spots) Object.assign(s, s.id === 'ducks' && step.kind === 'drink' ? L.pond : L.spots.find(q => q.id === s.id && step.kind === 'big') || L.soft);
    if (step.bends) { const to = this.goalFor(); this.bushes = bendsFor(step.first ? 0 : this.plan.level, L.out, [to.x, to.y]).map((b, i) => ({ ...b, at: this.bushes[i]?.at ?? this.clock + 200 + i * 130, shy: this.bushes[i]?.shy || 0 })); }
  }
  cue(ms, fn) { this.cues.push({ at: this.clock + ms, fn }); }   // calm motion moves less; it never rushes a joke
  get step() { return this.steps[this.i]; }
  /** A line at most twice, never over a moving hand. */
  tell(key) { if (this.live?.on || (this.told[key] || 0) >= 2) return; this.told[key] = (this.told[key] || 0) + 1; this.say(key); }

  arrive() {
    this.phase = 'arrive'; this.arriveAt = this.clock; this.cue(60, () => this.play('mandir_trumpet')); this.cue(900, () => { this.wobble.engine = this.clock; this.play('shop_thunk'); });
    this.cue(1000, () => { if (this.phase === 'arrive') this.enter(this.i); });
  }
  enter(i) {
    this.i = i; const step = this.step, { L } = this; Object.assign(this, { phase: 'draw', path: null, live: null, tries: 0, demo: null, thought: null, showed: 0, thirsty: false, loaded: null, sitter: null, bushes: [], tip: null, bumped: 0 });
    this.stopWater(); this.setFace('calm'); this.grown = this.grown.filter(g => g.i === i - 1 && step.kind !== 'guest'); this.fires = []; this.piles = []; const now = this.clock; for (const s of this.spots) s.gone ||= now;
    if (step.first === undefined) step.first = !this.plan.n;
    if (step.kind === 'fire') { this.fires = step.at.map((n, k) => ({ i: n, alive: true, at: now + k * 260, x: 0, y: 0, from: n === 2 ? L.fires[1] : null })); this.play('boing'); this.cue(420, () => this.play('giggle')); if (step.at[0] === 2) this.cue(520, () => { this.play('giggle'); this.wobble.girl = this.clock; }); }
    if (step.kind === 'drink') { this.spots = [{ ...L.pond, at: now + 900 }]; this.dryAt = now; this.play('drip'); this.cue(450, () => this.play('drip')); this.cue(900, () => this.play('quack')); }
    if (step.kind === 'big') {
      this.big = { pose: 'big-umbrella', at: now, alive: true }; this.phase = 'show'; this.play('fall_whistle'); this.cue(420, () => { this.play('shop_thunk'); this.shake = this.clock; });
      this.spots = L.spots.map((s, k) => ({ ...s, at: now + 700 + k * 260 })); this.spots.forEach((s, k) => this.cue(720 + k * 260, () => { this.play(SOURCES[s.id].call); }));
      this.cue(1200 + this.spots.length * 200, () => this.tease(true));
    }
    if (step.kind === 'slide' || step.kind === 'soft') { this.big = null; const who = STUCK[this.plan.who]; this.stuck = { at: now, askAt: now }; this.cue(500, () => { this.play(who.call); this.wobble.stuck = this.clock; }); if (step.kind === 'soft') { this.spots = [{ ...L.soft, at: now + 600 }]; this.cue(640, () => this.play(SOURCES[this.plan.soft].call)); } }
    this.place(); this.changed(); if (step.kind === 'guest') { this.visit(); return; }
    if (step.kind !== 'big') this.cue(step.kind === 'drink' ? 1100 : 700, () => this.guide(0));
  }
  next() { const i = this.i + 1; if (i < this.steps.length) this.enter(i); }

  // ----------------------------------------------------- what is wanted, and showing it
  perch() { const spec = TOWERS[STUCK[this.plan.who].tower], h = this.L.towerH, img = this.images['tower-' + STUCK[this.plan.who].tower], w = img ? h * img.width / img.height : h * .7; return [this.L.tower[0] + (spec.perch[0] - spec.foot[0]) * w, this.L.tower[1] + (spec.perch[1] - spec.foot[1]) * h]; }
  bigTarget() { const { big, bigH } = this.L; return { id: 'big', x: big[0], y: big[1] - bigH * .45, r: bigH * .36 }; }
  spotTarget(id) { const s = this.spots.find(q => q.id === id && !q.empty); return s && { id: 'spot', spot: s, x: s.x, y: s.y, r: .06 }; }
  /** The one thing her trunk should get to next. */
  goalFor() {
    const { step, L } = this;
    if (step.kind === 'fire') { const list = this.fires.filter(f => f.alive), tip = this.tip || L.out, f = list.length ? list.reduce((a, b) => far(tip, [b.x, b.y]) < far(tip, [a.x, a.y]) ? b : a) : { x: L.fires[1][0], y: L.fires[1][1] }; return { id: 'fire', fire: f, x: f.x, y: f.y - .06, r: f.i === 2 ? .10 : .085 }; }
    if (step.kind === 'drink') return this.spotTarget('ducks') || { id: 'spot', ...L.pond, r: .06 };
    if (step.kind === 'big') return this.loaded ? this.bigTarget() : this.spotTarget(this.plan.weak) || this.bigTarget();
    if (step.kind === 'soft') return this.loaded ? { id: 'base', x: L.base[0], y: L.base[1] - .05, r: .1 } : this.spotTarget(this.plan.soft) || { id: 'base', x: L.base[0], y: L.base[1], r: .1 };
    if (step.kind === 'guest') return { id: 'guest', x: L.guest[0], y: L.guest[1] - .19, r: .13 };
    const [x, y] = this.perch(); return { id: 'perch', x, y: y - .02, r: .06 };
  }
  /** How she is helped. The first time ever: at once, bubble and hand. The second time the bubble alone,
   *  a moment later. After that only when she has stopped, or something did not work. */
  guide(why) {
    if (this.phase !== 'draw' || this.live) return; const { step } = this, n = this.plan.n, key = { fire: 'fire_start', drink: 'fire_drink', slide: 'fire_slide' }[step.kind];
    if (why === 0) { if (key && !(step.kind === 'fire' && this.i)) this.tell(key); if (!n) { this.think(); this.cue(500, () => this.show()); } else if (n === 1) this.cue(1400, () => { if (!this.tries) this.think(); }); return; }
    this.think(); if (!n || why > 1) this.cue(260, () => this.show());
  }
  think() { if (this.phase !== 'draw') return; if (!this.thought) this.thoughtAt = this.clock; this.thought = this.goalFor(); this.play('pop'); }
  /** A pale trunk does it for her, all the way, with the hand on its end. */
  show() {
    if (this.phase !== 'draw' || this.live) return; const t = this.goalFor(), from = this.tip || this.L.out, end = t.id === 'spot' || t.id === 'perch' ? [t.x, t.y] : this.shortOf(from, t);
    let way = wayRound(from, end, this.solid()); if (t.id === 'fire' && t.fire.i === 2 && !this.tip) way = [from, [from[0] + .09, lerp(from[1], t.y, .5)], [t.x + .13, t.y - .01]];
    this.demo = { at: this.clock, route: curve(way, 44), ms: 1400, after: 1500, then: t.id === 'spot' ? { in: t.spot?.id === 'ducks' && this.step.kind === 'drink' ? 'water' : t.spot?.id || this.plan.weak } : t.id === 'perch' ? { ride: STUCK[this.plan.who].happy } : { out: this.loaded || 'water', at: [t.x, t.y] } }; this.play('ink_hint'); this.showed++;
  }
  shortOf(a, t) { const d = far(a, [t.x, t.y]) || 1, k = Math.max(.3, (d - t.r * .8) / d); return [a[0] + (t.x - a[0]) * k, a[1] + (t.y - a[1]) * k]; }

  // --------------------------------------------------------------------- her hand
  get open() { return this.phase === 'draw' || this.phase === 'arrive'; }
  begin(p) {
    if (this.sitter?.on && far(p, [this.sitter.x, this.sitter.y - .08]) < .17) { this.bounceSitter(); return false; }
    if (!this.open) { this.poke(p); return false; } if (this.phase === 'arrive') { this.engineX = 0; this.arriveAt = NEVER; this.enter(this.i); }
    this.live = { points: this.tip && far(p, this.tip) < .17 ? [...this.path.points] : [this.L.out], from: p, moved: 0, last: p, on: false, bumps: 0, clean: 0 }; return true;
  }
  /** The trunk comes along with her hand, stretchy and squeaking, unless something is in the way. */
  extend(p) {
    const l = this.live; if (!l) return; l.moved += far(l.last, p); l.last = p; if (!l.on) { if (l.moved < HOSE.tap) return; l.on = true; this.demo = null; this.stopWater(); this.path = null; this.tip = null; this.play('stretch'); }
    const at = l.points.at(-1), { p: to, hit } = follow(at, p, this.solid());
    if (far(at, to) > .006) { const n = Math.ceil(far(at, to) / .03); for (let k = 1; k <= n; k++) l.points.push([lerp(at[0], to[0], k / n), lerp(at[1], to[1], k / n)]); }
    if (hit) { if (l.hit !== hit.n || this.clock - l.hitAt > 450) { l.bumps++; this.bushes[hit.n].hit = this.clock; this.play('spring'); } l.hit = hit.n; l.hitAt = this.clock; l.clean = l.points.length; l.want = p; } else l.want = null;   // leaning on a bush is one bump
    const near = this.nearNow(l.points); if (near !== l.near) { l.near = near; if (near) { this.play(near.id === 'spot' ? SOURCES[near.spot.id].call : near.id === 'perch' ? STUCK[this.plan.who].call : 'ink_step'); this.wobble[near.id === 'spot' ? near.spot.id : near.id] = this.clock; } } l.stillAt = this.clock;
  }
  solid() { return this.bushes.map((b, n) => ({ x: b.x, y: b.y - .02, r: b.r * (1 - .22 * b.shy), n })); }
  /** What it would do if she let go now: that thing already knows. */
  nearNow(points) { const tip = points.at(-1); for (const t of this.targets()) if (far(tip, [t.x, t.y]) < t.r + .10) return t; return null; }
  targets() {
    const { step, L } = this, spots = this.spots.filter(s => !s.empty && !s.gone).map(s => this.spotTarget(s.id));
    if (step.kind === 'fire') return this.fires.filter(f => f.alive).map(f => ({ id: 'fire', fire: f, x: f.x, y: f.y - .06, r: f.i === 2 ? .10 : .085 }));
    if (step.kind === 'drink') return spots; if (step.kind === 'big') return [this.bigTarget(), ...spots];
    if (step.kind === 'soft') { const [x, y] = this.perch(); return [{ id: 'base', x: L.base[0], y: L.base[1] - .05, r: .11 }, { id: 'base', x: L.tower[0], y: (L.tower[1] + y) / 2, r: .1 }, { id: 'base', x, y: y - .05, r: .12 }, ...spots]; }
    return [this.goalFor()];
  }
  lift(discarded = false) {
    const l = this.live; this.live = null; if (!l) return; if (discarded) { this.setTip(null); return; } if (!l.on) { this.poke(l.from); return; }
    this.setTip(l.points); this.tries++; this.bumps += l.bumps; this.bumped += l.bumps; this.clean = l.clean; this.patience.touch(); this.go();
  }
  setTip(points) { if (!points || points.length < 2) { this.path = null; this.tip = null; return; } this.path = measure(points); this.path.points = points; this.tip = points.at(-1); this.dir = heading(points); }
  poke(p) {
    if (this.phase === 'draw') { this.patience.fumble(); }
    const at = this.tip || this.L.out; if (this.phase === 'draw' && far(p, [at[0] + .03, at[1]]) < .11) { this.wobble.tip = this.clock; this.play('squeak'); this.think(); this.show(); return; }   // tapping it is asking how
    const t = this.targets().find(q => far(p, [q.x, q.y]) < q.r + .07);
    if (t && this.phase === 'draw') { if (t.id === 'fire') t.fire.jump = this.clock; else if (t.id === 'guest') this.guest.jump = this.clock; else this.wobble[t.id === 'spot' ? t.spot.id : t.id === 'perch' || t.id === 'base' ? 'stuck' : t.id] = this.clock; this.play(t.id === 'spot' ? SOURCES[t.spot.id].call : t.id === 'perch' || t.id === 'base' ? STUCK[this.plan.who].call : 'giggle'); this.wobble.engine = this.clock; this.show(); return; }
    const e = this.L.engine; if (p[0] > e.x && p[0] < e.x + e.w && p[1] > e.y && p[1] < e.y + e.h) { this.wobble.engine = this.clock; this.play('mandir_trumpet'); return; }
    this.puffs.push({ kind: 'splash', x: p[0], y: p[1], at: this.clock, life: 420, size: .05 }); this.play('drip');
  }

  // ------------------------------------------------------------- she let go: what happens
  go() {
    const { step } = this, pts = this.path.points, open = t => far(this.tip, [t.x, t.y]) < t.r + .10 || !wall(this.tip, [t.x, t.y], this.solid()), all = this.targets().filter(open);
    const spots = this.spots.filter(s => !s.empty && !s.gone), dip = dips(pts, spots), ends = dip.filter(d => d.end).sort((a, b) => a.near - b.near)[0], hit = aim(pts, all.filter(t => t.id !== 'spot'));
    this.thought = null; this.demo = null;
    if (step.kind === 'slide') { const t = this.goalFor(); if (far(this.tip, [t.x, t.y]) < t.r + HOSE.grip && open(t) || pts.some(p => far(p, [t.x, t.y]) < t.r + .05)) this.grip(); else this.short(); return; }
    if (ends || (dip.length && !hit)) { this.gulp((ends || dip.at(-1)).id); return; }
    if (hit) { if (dip.length) { this.through = dip.at(-1); this.loaded = null; } this.squirt(hit); return; }
    if (this.loaded || step.kind === 'drink' || wall(this.tip, [this.tip[0] + Math.cos(this.dir) * .09, this.tip[1] + Math.sin(this.dir) * .09], this.solid())) this.short(); else this.spill();
  }
  stopWater() { this.water = { on: false, front: 0, jet: 0 }; this.lumps = []; this.through = null; if (this.stream) { this.stream = false; } }
  setFace(face, ms = 0) { this.face = face; this.faceTill = ms ? this.clock + ms : 0; }
  /** Out it comes, along everything she drew. */
  squirt(target) {
    if (target.id === 'big') { const pts = this.path.points, room = this.loaded || this.through ? .05 : .19; let n = pts.length; while (n > 8 && far(pts[n - 1], [target.x, target.y]) < target.r + room) n--; if (n < pts.length) this.setTip(pts.slice(0, n)); }   // never inside him: what comes out has to be seen
    this.phase = 'flow'; this.goal = target; this.speed = Math.max(1.5, this.path.total / .75); this.water = { on: true, front: 0, jet: 0 }; this.bringing = this.through ? this.through.id : this.loaded; if (this.through) { const s = this.spots.find(q => q.id === this.through.id); s.empty = true; s.emptied = this.clock; } if (this.bringing) this.addLumps(this.bringing, this.through ? this.through.at : 0); this.play('shop_lever'); this.setFace('full', 500); if (this.step.kind === 'soft' && this.bringing) this.planSitter(); }
  addLumps(id, at) { this.lumps = Array.from({ length: SOURCES[id].count }, (_, k) => ({ id, k, d: at, at, wait: k * 85 })); }
  /** It did not get there. Water falls on the grass where it points, and the grass likes it. */
  spill() {
    const k = HOSE.spill;
    this.squirt({ id: 'grass', x: clamp(this.tip[0] + Math.cos(this.dir) * k, .04, this.L.sx - .04), y: clamp(this.tip[1] + Math.sin(this.dir) * k, .30 * this.L.sy, this.L.sy - .03), r: .05 });
  }
  /** The trunk stops here, and waits to be pulled on. What it was carrying it still has. */
  short() { this.wobble.tip = this.clock; this.play('squeak'); if (this.step.kind === 'slide' || this.step.kind === 'soft') { this.cue(300, () => { this.play(STUCK[this.plan.who].call); this.stuck.askAt = this.clock; }); } this.failed(); }
  failed() {
    this.phase = 'draw'; const hit = this.bushes.find(b => b.hit && this.clock - b.hit < 4000); if (hit && this.bumped > 2) hit.shy = Math.min(1, hit.shy + .5);   // bumping again and again: the bush draws in its leaves
    this.cue(200, () => { if (this.phase === 'draw' && !this.live) this.tell(hit ? 'way_stop' : 'ink_keep'); }); this.cue(650, () => this.guide(this.tries)); this.changed();
  }

  /** Up it goes, all of it, along her trunk and into those cheeks. */
  gulp(id) {
    const s = this.spots.find(q => q.id === id), back = this.loaded; if (back) this.refill(back); this.phase = 'flow'; this.gulping = id; this.play('elephant_in'); this.wobble[id] = this.clock; s.empty = true; s.emptied = this.clock;
    if (far(this.tip, [s.x, s.y]) > .05) { const pts = [...this.path.points, [s.x, s.y]]; this.path = measure(pts); this.path.points = pts; this.tip = pts.at(-1); }
    this.lumps = Array.from({ length: SOURCES[id].count }, (_, k) => ({ id, k, d: this.path.total, in: true, wait: 120 + k * 95 })); this.speed = Math.max(1.3, this.path.total / .7);
  }
  refill(id) { const s = this.spots.find(q => q.id === id); if (s) { s.empty = false; s.emptied = 0; this.wobble[id] = this.clock; } }
  gulped() {
    const id = this.gulping; this.gulping = null; this.keep(this.step.kind === 'drink' ? -1 : 1); this.setFace('full'); this.play('hose_swell'); this.wobble.engine = this.clock; this.slurp(() => {
      if (this.step.kind === 'drink') { this.choo(id); return; }
      this.loaded = id; this.setFace('full'); this.phase = 'draw'; this.tries = 0; this.cue(120, () => { this.play(SOURCES[id].call); this.wobble.tip = this.clock; if (!this.plan.n) this.tell('hide_tell_part'); }); this.cue(500, () => this.guide(this.plan.n ? 0 : 1)); this.changed();
    });
  }
  /** The first drink has ducks in it. A tickle, and out they come: so that is how it works. */
  choo(id) {
    this.phase = 'show'; this.loaded = id; this.cue(500, () => { this.setFace('sneeze'); this.play('elephant_in'); });
    this.cue(1300, () => {
      this.loaded = null; this.setFace('laugh'); this.play('elephant_sneeze'); this.blast = this.shake = this.clock; const s = this.spots[0], from = this.L.out;
      for (let k = 0; k < 6; k++) { const to = k === 0 ? [this.L.girl[0], this.L.girl[1] - .20] : [this.L.sx * (.34 + .11 * k), this.L.sy * (.58 + .07 * (k % 3))]; this.cue(k * 60, () => this.toss('duck-fly', from, to, { ms: 620, arc: .30, size: .10, then: () => { this.play(k % 2 ? 'squeak' : 'quack'); const o = this.leave('duck', to, 'ducks'); if (k === 0) o.free = true; this.cue(900 + k * 130, () => { this.litter = this.litter.filter(q => q !== o); this.toss('duck', [o.x, o.y], [s.x, s.y], { ms: 700, arc: .06, size: .085, then: () => { if (s.empty) { this.refill('ducks'); this.play('splash'); } } }); }); } })); }
      this.girl.cheer = this.clock; this.cue(500, () => this.play('giggle')); this.cue(3000, () => this.next());
    });
  }

  tickWater(dt) {
    if (this.phase !== 'flow') return; const step = this.speed * dt / 1000, w = this.water;
    for (const l of this.lumps) { if (l.wait > 0) { l.wait -= dt; continue; } if (!l.heard) { l.heard = true; this.play('hose_lump'); } l.d += l.in ? -step : step; }
    if (this.gulping) { this.lumps = this.lumps.filter(l => l.d > 0); if (!this.lumps.length) this.gulped(); return; }
    if (!w.on) return; const total = this.path.total, s = this.sitter, stop = s && !s.flung && !s.sit ? s.d - .05 : Infinity;
    if (stop < Infinity) for (const l of this.lumps) l.d = Math.min(l.d, stop - .012 * l.k);
    w.front = Math.min(total, stop, w.front + step);
    if (stop < Infinity && w.front >= stop) { if (!w.held) { w.held = this.clock; this.play('hose_swell'); this.setFace('full'); } s.lift = Math.min(1, s.lift + dt / 1200); if (s.on && this.clock > (s.hintAt ||= w.held + 900)) { s.hintAt = this.clock + 3200; this.demo = { at: this.clock, tap: [s.x, s.y - .06] }; } if (this.clock - w.held > 9000) this.bounceSitter(); return; }
    for (const l of this.lumps) if (l.d >= total && !l.out) { l.out = true; this.popOut(l); } this.lumps = this.lumps.filter(l => !l.out);
    if (w.front < total) return;
    if (!w.jet) { w.jet = this.clock; this.stream = true; if (!this.bringing) { this.play('fire_jet'); } }
    if (!w.told && !this.lumps.length && this.clock - w.jet > (this.bringing ? 420 : 460)) { w.told = true; this.result(); }
  }
  popOut(l) {
    const kind = SOURCES[l.id], t = this.goal, n = l.k, spread = (n % 2 ? 1 : -1) * (.025 + .016 * n), to = [t.x + spread, t.y + (t.id === 'big' ? .02 * (n % 3) : .06 * (n % 2))]; this.play(l.id === 'ducks' ? 'hose_duck' : kind.out);
    this.toss(kind.items[n % kind.items.length], this.tip, to, { ms: 440, arc: .12 + .03 * (n % 3), spin: l.id === 'ducks' ? 0 : n % 2 ? 5 : -5, size: this.itemSize(l.id), then: () => { if (t.id === 'big') this.big.hitAt = this.clock; else if (t.id === 'grass') this.leave(kind.rests[0] || kind.items[0], to, l.id); } });
  }
  itemSize(id) { return { ducks: .10, socks: .10, bubbles: .11, flowers: .085, ladoos: .08 }[id]; }
  toss(key, from, to, { ms = 500, arc = .2, spin = 0, size = .08, then = null } = {}) { this.flights.push({ key, from, to, at: this.clock, ms: this.calm ? 160 : ms, arc, spin, size, then }); }
  leave(key, [x, y], id) { const o = { key, x: clamp(x, .06, this.L.sx - .06), y: clamp(y, .06, this.L.sy - .04), id, size: this.itemSize(id), at: this.clock, turn: id === 'ducks' ? 0 : ((this.litter.length * 2.4) % 1.6) - .8, flip: this.litter.length % 2 === 1 }; this.litter.push(o); if (this.litter.length > 18) this.litter.shift(); return o; }

  result() {
    const t = this.goal;
    if (t.id === 'grass') { for (let i = 0; i < 3; i++) this.bloom(t.x + (i - 1) * .05, t.y + (i % 2) * .025, i * 100); this.play('twinkle'); this.cue(420, () => { for (const f of this.fires) f.jump = this.clock; this.wobble.big = this.clock; this.play('giggle'); }); this.cue(700, () => { this.stopWater(); if (this.phase === 'flow') this.failed(); }); return; }
    if (t.id === 'fire') { this.fireOut(t.fire); return; } if (t.id === 'guest') { this.splat(); return; }
    if (t.id === 'big') { if (!this.bringing) this.keptDry(); else if (this.bringing === this.plan.weak) this.payoff(); else this.notThat(); return; }
    if (this.bringing) this.soft(); else this.wetFriend();
  }
  bloom(x, y, wait = 0) { if (y < this.L.sy * .31) return; this.grown.push({ x, y, i: this.i, at: this.clock + wait, k: this.grown.length }); if (this.grown.length > 60) this.grown.splice(0, this.grown.length - 60); }
  /** Flowers come up along her line, from the last bush she bumped to the end. All the way in one go is a whole row of them. */
  bloomAlong() { const pts = this.path.points.slice(this.clean || 0); if (pts.length < 4) return; const way = measure(pts), n = Math.min(14, Math.floor(way.total / .075)); for (let k = 1; k <= n; k++) { const [x, y] = way.point(way.total * k / (n + 1)); this.bloom(x, y + .012, k * 45); } if (!this.clean) { this.play('sparkle'); this.oneGo = this.clock; } }
  keep(k) { if (k < 0 || !this.path) return; const line = this.path.points.map(p => toShare(this.L, p).map(v => Math.round(v * 1000))); if (k || !this.hoses[0]?.length || line.length > this.hoses[0][0].length) { for (let i = 0; i < k; i++) this.hoses[i] ||= []; this.hoses[k] = [line]; } }

  fireOut(f) {
    this.phase = 'show'; f.shock = this.clock; this.shake = this.clock; this.play('ink_step'); if (this.step.bends) this.steers++; this.keep(0); if (f.i === 2) { this.girl.wet = this.clock; this.setFace('laugh', 2200); this.wobble.engine = this.clock; }
    this.cue(380, () => { this.stopWater(); f.alive = false; this.play('steam'); this.puffs.push({ kind: 'spark-steam', x: f.x, y: f.y - .06, at: this.clock, life: 2400, size: .19, rise: .34 }); this.girl.cheer = this.clock; if (f.i !== 2) this.bloomAlong(); });
    this.cue(1050, () => this.slurp(() => { if (this.fires.some(q => q.alive)) { this.phase = 'draw'; this.tries = 0; this.guide(0); } else this.next(); }));
  }

  // ---------------------------------------------------------------- the big one
  /** The why, before the try. Big, from close by: a petal comes past, his nose twitches, he all but
   *  sneezes, and holds it. (Or a ladoo, and his tummy; or a bubble, and his feet leave the ground.) */
  tease(near) {
    const b = this.big; if (!b?.alive || (!near && (this.phase !== 'draw' || this.live))) return; const s = this.spots.find(q => q.id === this.plan.weak), wet = near && !this.plan.n ? 1100 : 0, ms = 3300 + wet; b.tease = { at: this.clock + wet, near, id: this.plan.weak, from: [s.x, s.y - .08] }; this.thought = null; this.demo = null;
    if (near) { this.phase = 'show'; this.lookAt(this.L.big[0], this.L.big[1] - this.L.bigH * .5, this.close(), 600); }
    if (wet) for (const t of [420, 640, 860]) this.cue(t, () => this.play('drip')); this.cue(wet, () => this.play(SOURCES[this.plan.weak].call)); const at = (t, fn) => this.cue(t + wet, () => { if (this.big?.tease && (near || !this.live)) fn(); }); at(1150, () => { if (near || this.told[WEAK[this.plan.weak].ask] === 1) this.tell(WEAK[this.plan.weak].ask); });
    if (this.plan.weak === 'flowers') { at(1000, () => this.play('mandir_sniff')); at(1700, () => this.play('mandir_sniff')); at(2300, () => { this.play('mandir_choo'); if (near) this.shake = this.clock; }); } else if (this.plan.weak === 'ladoos') { at(1000, () => this.play('shop_hmm')); at(1700, () => this.play('shop_lick')); at(2600, () => this.play('shop_plop')); } else { at(1000, () => this.play('slide_up')); at(2350, () => this.play('bubble')); at(2650, () => this.play('shop_thunk')); }
    this.cue(ms, () => { if (this.big) this.big.tease = null; if (near) { this.phase = 'draw'; this.lookAt(null); this.wobble[this.plan.weak] = this.clock; this.play(SOURCES[this.plan.weak].call); this.cue(450, () => this.guide(0)); } });
  }
  close() { const { bigH, sx, sy } = this.L; return Math.min(2.1, .66 * sy / bigH, .92 * sx / (bigH * 1.15)); }
  /** Water. He puts up his umbrella, it bounces off all round him, and he is dry. She can see that it got there. */
  keptDry() {
    this.phase = 'show'; this.thirsty = true; const b = this.big; b.spin = this.clock; this.play('whoosh'); this.cue(1000, () => { this.stopWater(); b.pose = 'big-laugh'; b.dry = this.clock; this.play('giggle'); }); this.cue(1200, () => this.tell('fire_silly'));
    this.cue(2100, () => { b.pose = 'big-umbrella'; this.slurp(() => { this.phase = 'draw'; this.tease(false); this.cue(1900, () => this.guide(2)); }, 380); });
  }
  /** The wrong thing: he likes it, it goes home, and he shows again what does get to him. */
  notThat() {
    this.phase = 'show'; const id = this.bringing, b = this.big, s = this.spots.find(q => q.id === id); b.pose = 'big-laugh'; this.play('giggle'); this.stopWater(); this.loaded = null; this.setFace('calm');
    for (let k = 0; k < 4; k++) this.cue(500 + k * 90, () => this.toss(SOURCES[id].items[0], [this.L.big[0], this.L.big[1] - .15], [s.x, s.y - .04], { ms: 700, arc: .3, spin: 6, size: this.itemSize(id), then: () => { this.refill(id); this.play(SOURCES[id].out); } }));
    this.cue(1600, () => { b.pose = 'big-umbrella'; this.slurp(() => { this.phase = 'draw'; this.tease(false); this.cue(1900, () => this.guide(1)); }, 380); });
  }
  /** What she thought would happen, happens, and nothing stands in front of it. */
  payoff() {
    const b = this.big, id = this.bringing, t = this.clock; this.phase = 'show'; this.stopWater(); this.loaded = null; this.setFace('laugh', 5000); this.used = [...new Set([...this.used, id])]; this.keep(1); this.changed(); Object.assign(b, { got: id, gotAt: t, pose: 'big-wow', tease: null }); this.play('ink_fix'); this.reel(); this.lookAt(this.L.big[0], this.L.big[1] - this.L.bigH * .5, this.close(), 420);
    let end;
    if (id === 'flowers') { this.cue(700, () => { b.pose = 'big-sneeze'; b.ah = 1; this.play('mandir_sniff'); }); this.cue(1350, () => { b.ah = 2; b.ahAt = this.clock; this.play('mandir_sniff'); }); this.cue(1950, () => { b.ah = 3; b.ahAt = this.clock; this.play('elephant_in'); }); this.cue(2700, () => { b.blow = this.clock; this.shake = this.clock; this.play('mandir_choo'); this.play('whoosh'); }); this.cue(3050, () => { this.shake = this.clock; }); end = 4000; }
    else if (id === 'ladoos') { for (let k = 0; k < 4; k++) this.cue(500 + k * 480, () => { b.pose = 'big-full'; b.bites = k + 1; b.biteAt = this.clock; this.play('munch'); }); this.cue(2700, () => { b.burp = this.clock; this.play('cookie_burp'); this.shake = this.clock; }); end = 3500; }
    else { this.cue(600, () => { b.floatAt = this.clock; b.pose = 'big-laugh'; this.play('slide_up'); }); this.cue(2900, () => this.play('pop')); end = 3000; }
    this.cue(end, () => { b.alive = false; b.pose = 'gone'; this.play('steam'); const y = b.floatAt ? this.L.big[1] - .62 : this.L.big[1] - .12; for (let k = 0; k < 3; k++) this.puffs.push({ kind: 'spark-steam', x: this.L.big[0] + (k - 1) * .09, y: y - (k % 2) * .04, at: this.clock + k * 90, life: 2600, size: k === 1 ? .24 : .15, rise: .34 }); this.play('cheer'); });
    this.cue(end + 1300, () => { this.lookAt(null); this.girl.cheer = this.clock; }); this.cue(end + 1900, () => this.slurp(() => this.next()));
  }

  // --------------------------------------------------------------- somebody up high
  /** It reaches: that is a slide. */
  grip() {
    const [x, y] = this.perch(), pts = [...this.path.points, [x, y + .01]]; this.path = measure(pts); this.path.points = pts; this.tip = pts.at(-1); this.phase = 'show'; if (this.step.bends) { this.steers++; } this.keep(2); this.play('ink_fix'); this.play(STUCK[this.plan.who].call); this.stuck.grip = this.clock; this.bloomAlong(); this.count();
    this.cue(750, () => this.startRide());
  }
  startRide() { this.phase = 'ride'; this.ride = { at: this.clock, d: this.path.total }; this.play('slide_up'); }
  tickRide(dt) {
    const r = this.ride; if (!r) return; r.d -= Math.max(.42, this.path.total / 2.8) * dt / 1000 * (this.calm ? 3 : 1); if (Math.floor(r.d / .2) !== r.beat) { r.beat = Math.floor(r.d / .2); this.play(r.beat % 2 ? 'whoosh' : 'spring'); } if (r.d > 0) return;
    this.ride = null; this.stuck.home = this.clock; this.phase = 'show'; this.play('boing'); this.wobble.engine = this.clock; this.setFace('laugh', 1500); this.girl.cheer = this.clock; this.cue(1000, () => this.slurp(() => this.next()));
  }
  wetFriend() { this.phase = 'show'; this.stuck.no = this.clock; this.play(STUCK[this.plan.who].call); this.cue(900, () => { this.stopWater(); this.slurp(() => { this.phase = 'draw'; this.stuck.askAt = this.clock; this.guide(1); }, 380); }); }
  /** What came out is what they land in. */
  soft() {
    const who = STUCK[this.plan.who], id = this.bringing; this.phase = 'show'; this.stopWater(); this.loaded = null; this.setFace('laugh', 1500); this.used = [...new Set([...this.used, id])]; this.piles = [{ id, at: this.clock }]; this.play('ink_fix'); this.keep(2); this.count();
    this.cue(800, () => { this.stuck.jump = this.clock; this.play(who.call); this.play('fall_whistle'); }); this.cue(1550, () => { this.stuck.jump = 0; this.stuck.down = this.clock; this.stuck.wear = id; this.shake = this.clock; this.play(id === 'ducks' ? 'quack' : 'shop_thunk'); for (const q of this.piles) q.hit = this.clock; this.girl.cheer = this.clock; }); this.cue(2200, () => this.play('giggle')); this.cue(3000, () => this.startRide());
  }
  planSitter() {
    if (this.sat || this.path.total < .3) return; let best = null; for (let d = Math.min(.2, this.path.total * .5); d < this.path.total - .10; d += .03) { const [x, y] = this.path.point(d), c = Math.min(...this.spots.map(s => far([x, y], [s.x, s.y])), far([x, y], this.L.tower) - .04, x - .1, this.L.sx - x - .1); if (!best || c > best.c) best = { d, x, y, c }; }
    if (!best) return; const right = best.x > this.L.sx / 2, sat = SITTERS[this.plan.sitter]; this.sitter = { ...best, pose: sat.sit, fly: sat.fly, h: sat.h, say: sat.say, from: right ? this.L.sx + .15 : -.15, at: this.clock, on: false, lift: 0, right };
  }
  bounceSitter() {
    const s = this.sitter; if (!s?.on) return; this.sat = true; s.on = false; s.flung = this.clock; this.demo = null; this.play('boing'); this.setFace('calm'); this.cue(260, () => this.play('fall_whistle')); s.to = [clamp(s.x + (s.right ? -.26 : .26), .2, this.L.sx - .2), Math.min(this.L.sy - .06, s.y + .1)];
    this.cue(980, () => { this.play('shop_thunk'); s.sit = true; [s.x, s.y] = s.to; s.flung = 0; this.play('giggle'); });
  }
  count() { if (!this.counted) { this.counted = true; this.earned(this.sum()); } }
  sum() { return { hoses: Array.from({ length: 3 }, (_, i) => this.hoses[i] || []), used: this.used, bumps: this.bumps, steers: this.steers }; }

  /** Out of the way, while something else has the stage. */
  reel() { this.reeling = this.clock; this.slurpAt = this.clock; this.slurpMs = 420; this.play('shop_coil'); this.cue(420, () => { this.reeling = 0; this.path = null; this.tip = null; }); }
  /** The trunk goes back in like spaghetti. */
  slurp(then, ms = 520) { this.phase = 'slurp'; this.slurpAt = this.clock; this.slurpMs = ms; if (this.path) this.play('shop_coil'); this.cue(this.path ? ms : 10, () => { this.path = null; this.tip = null; this.lumps = []; this.stopWater(); this.play('shop_pop'); then(); }); }

  // ------------------------------------------------------- something up its trunk
  /** Here comes Daddy, or somebody, dry, to have a look. The elephant still has something in its cheeks. */
  visit() {
    this.phase = 'visit'; if (this.stuck) this.stuck.home ||= this.clock - 9999; this.guest = { at: this.clock, pose: 0, x: this.L.guest[0], y: this.L.guest[1] }; this.play('step');
    this.cue(1200, () => { this.loaded = 'ducks'; this.setFace('full'); this.phase = 'draw'; this.play('quack'); this.wobble.tip = this.clock; this.wobble.engine = this.clock; this.tell('hide_tell_part'); this.cue(400, () => this.guide(0)); if (this.plan.n) this.cue(2600, () => { if (!this.tries) this.guide(1); }); });
  }
  splat() {
    this.phase = 'show'; this.count(); this.loaded = null; this.setFace('sneeze'); this.play('elephant_in'); this.guest.hit = this.clock; this.guest.pose = 1; (this.guest.wear ||= []).push('ducks'); this.play('splash');
    this.cue(350, () => {
      this.setFace('laugh'); this.play('elephant_sneeze'); this.wobble.engine = this.blast = this.shake = this.clock; const from = this.tip || this.L.out, ids = [...this.used.filter(i => i !== 'ducks'), 'ducks'];
      for (let i = 0; i < 9; i++) { const id = ids[i % ids.length], kind = SOURCES[id], on = i % 3 !== 2, to = on ? [this.guest.x + (i % 2 ? .05 : -.04) + .02 * i - .08, this.guest.y - .30 + .03 * (i % 3)] : [this.L.sx * (.36 + .06 * i), this.L.sy * (.70 + .03 * (i % 4))];
        this.cue(40 + i * 70, () => this.toss(kind.items[0], from, to, { ms: 520, arc: .20, spin: id === 'ducks' ? 0 : 7, size: this.itemSize(id) * 1.1, then: () => { if (on) { if (kind.rests.length && this.guest.wear.length < 3) this.guest.wear.push(id); this.guest.hit = this.clock; } else if (kind.rests.length) this.leave(kind.rests[0], to, id); this.play(kind.out); } })); }
      this.cue(1300, () => this.play('giggle')); this.girl.cheer = this.clock; this.cue(1500, () => this.reel()); this.cue(2600, () => { this.play('ink_done'); this.phase = 'end'; this.startParade(); this.done(this.sum()); });
    });
  }
  /** Home, along every hose she drew today, one after the other, with everybody behind. */
  startParade() {
    const back = h => (h?.[0] || []).map(p => fromShare(this.L, [p[0] / 1000, p[1] / 1000])), roads = [0, 1, 2].map(i => back(this.hoses[i])), all = [...roads[0], ...[...roads[1]].reverse(), ...roads[2]]; if (all.length < 8) return;
    const path = measure(all), ms = clamp(path.total / .75, 4, 8.5) * 1000; this.parade = { path, roads, at: this.clock + 300, ms: this.calm ? 900 : ms }; this.cue(300, () => this.play('mandir_trumpet')); for (let i = 1; i < 6; i++) this.cue(300 + ms * i / 6, () => this.play(i % 2 ? 'patter' : 'giggle')); this.cue(400 + ms, () => this.play('mandir_trumpet'));
  }
  progress() { return { step: this.i, used: this.used, hoses: this.sum().hoses, bumps: this.bumps, steers: this.steers }; }

  // ------------------------------------------------------------------ where we look from
  lookAt(x, y, k = 1, ms = 520) { const c = this.view(); this.cam = { from: c, x: x === null ? this.L.sx / 2 : x, y: x === null ? this.L.sy / 2 : y, k: x === null ? 1 : k, at: this.clock, ms }; }
  /** { x, y, k }: this point of the lawn in the middle, this much bigger. */
  view() { const c = this.cam, L = this.L, f = c.from || { x: L.sx / 2, y: L.sy / 2, k: 1 }, q = c.from ? ease(clamp((this.clock - c.at) / c.ms)) : 0; return { x: lerp(f.x, c.x, q), y: lerp(f.y, c.y, q), k: lerp(f.k, c.k, q) }; }

  // --------------------------------------------------------------------- the clock
  update(dt) {
    this.clock += dt; if (!this.L) return;
    const due = this.cues.filter(c => c.at <= this.clock); if (due.length) { this.cues = this.cues.filter(c => c.at > this.clock); for (const c of due.sort((a, b) => a.at - b.at)) c.fn(); }
    this.engineX = lerp(-.8, 0, ease((this.clock - this.arriveAt) / 950)); this.tickWater(dt); this.tickRide(dt);
    for (const f of this.flights) if (this.clock >= f.at + f.ms && !f.done) { f.done = true; f.then?.(f); } this.flights = this.flights.filter(f => !f.done); this.puffs = this.puffs.filter(p => this.clock - p.at < p.life); this.floaters = this.floaters.filter(f => this.clock - f.at < 4200);
    if (this.faceTill && this.clock > this.faceTill) { this.faceTill = 0; this.face = this.loaded ? 'full' : 'calm'; }
    if (this.demo && this.clock - this.demo.at > (this.demo.tap ? 2300 : this.demo.ms + this.demo.after)) this.demo = null;
    const s = this.sitter; if (s && !s.on && !s.flung && !s.sit && this.clock - s.at > 900) { s.on = true; this.play('market_stamp'); this.play(s.say); }
    const l = this.live; if (l?.on && l.near && this.clock - l.stillAt > 420) this.lift();   // she has got there and holds still: that is it
    this.tickHelp(dt);
  }
  tickHelp(dt) {
    if (this.patience.tick(dt, [this.i, this.loaded, this.tries].join(':'), !!this.live || this.phase !== 'draw' || !!this.demo)) { if (this.big?.alive && !this.loaded && this.patience.shown % 2) this.tease(false); this.think(); if (this.patience.shown > 1 || !this.plan.n) this.show(); }
  }
  enginePoint([u, v]) { const b = this.L.engine; return [b.x + b.w * u, b.y + b.h * v]; }
}

/** A soft line through a few places. */
export function curve(p, n = 18) {
  if (p.length === 2) { const [a, b] = p, up = Math.min(.05, far(a, b) * .12); return Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - up * Math.sin(Math.PI * t)]; }); }
  return Array.from({ length: n }, (_, i) => { const t = i / (n - 1) * (p.length - 1), k = Math.min(p.length - 2, Math.floor(t)), u = t - k, q = j => p[clamp(j, 0, p.length - 1)], [a, b, c, d] = [q(k - 1), q(k), q(k + 1), q(k + 2)]; return [0, 1].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * u + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * u * u + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * u * u * u)); });
}
