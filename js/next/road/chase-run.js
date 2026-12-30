// The lawn is a pause on the Road. The same winding, chasing and paintings
// as the old trip, but she decides both when to start and when to stop.
import { ChaseAct, roundOf, HIM, HER } from '../draw/chase.js';
import { INKS, chaseOf } from '../draw/save.js';
import { RUN } from '../draw/run.js';
import { clamp, ease, lerp, near } from '../draw/scene.js';

const copy = value => JSON.parse(JSON.stringify(value));
const count = n => Number.isSafeInteger(n) && n >= 0;
const point = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const path = p => Array.isArray(p) && p.length > 0 && p.every(point);
const segment = l => Number.isFinite(l?.from) && Number.isFinite(l.to) && l.from <= l.to;
const loop = l => path(l?.pts) && point(l.mid);
const phases = ['wait', 'run', 'wrap', 'mess', 'windup', 'dive', 'flop', 'hug', 'count'];
const INVITE = 8000;

// The Road can check an imported chase before accepting the whole save.
// A legacy chase has totals and balls, but no unfinished route.
export function validChase(chase) {
  if (chase == null) return true;
  if (typeof chase !== 'object' || Array.isArray(chase) ||
      !count(chase.won ?? 0) || !count(chase.caught ?? 0)) return false;
  if (chase.balls != null && (!Array.isArray(chase.balls) ||
      chaseOf(chase).balls.length !== chase.balls.length)) return false;
  const r = chase.resume;
  if (r == null) return true;
  if (r.finish != null) return r.finish === true && chase.won > 0 && !!chase.balls?.length && count(r.tickles);
  const actor = a => point(a?.at) && Number.isFinite(a.s) && Number.isFinite(a.v);
  return phases.includes(r.state) && actor(r.him) && actor(r.her) &&
    [r.clock, r.since, r.still, r.gone, r.ran, r.mine, r.hugs].every(Number.isFinite) &&
    typeof r.drawn === 'boolean' && !!r.told && typeof r.told === 'object' &&
    Array.isArray(r.room) && r.room.length === 4 && r.room.every(Number.isFinite) &&
    r.room[2] > r.room[0] && r.room[3] > r.room[1] &&
    path(r.points) && Array.isArray(r.lengths) && r.points.length === r.lengths.length &&
    r.lengths.every((s, i) => Number.isFinite(s) && (!i || s >= r.lengths[i - 1])) &&
    Array.isArray(r.loops) && r.loops.every(l => loop(l) && segment(l)) &&
    Array.isArray(r.ropes) && r.ropes.length <= roundOf(chase.won || 0).need && r.ropes.every(loop) &&
    Array.isArray(r.strokes) && r.strokes.every(segment) &&
    Array.isArray(r.soft) && r.soft.every(point) &&
    Array.isArray(r.things) && r.things.every(q => Number.isFinite(q?.x) && Number.isFinite(q.y)) &&
    (!r.hat?.p || path(r.hat.p)) &&
    (!['dive', 'flop'].includes(r.state) || (point(r.from) && point(r.aim) && Number.isFinite(r.at))) &&
    (!r.from || point(r.from)) && (!r.aim || point(r.aim));
}

export class Lawn extends ChaseAct {
  constructor({ chase, ...options }) {
    super({ ...options, chase: chaseOf(chase), trip: false });
    this.resume = chase?.resume;
    this.phase = 'chase';
    this.clock = 1;
    this.canContinue = false;
    this.crayon = () => INKS[this.won % INKS.length];
  }

  layout(W, H) {
    const old = this.L;
    this.L = this.place(W, H);
    if (!old) {
      this.ready();
      if (this.resume) this.restore(this.resume);
      this.resume = null;
    } else if (old.W !== W || old.H !== H) {
      this.reframe(old.room);
    }
  }

  ready() {
    this.setUp(this.L.him, this.L.her);
    this.ropes = [];
    this.fx = [];
    this.soon = [];
    this.ball = this.skein = this.guide = null;
    this.phase = 'chase';
    this.tickles = this.idle = this.thinking = 0;
    this.loopless = 1;
    this.waitAt = this.clock;
  }

  setUp(him, her) {
    super.setUp(him, her);
    this.game.brave = false;
    // Only the people actually running trail him. A row of waiting
    // runners would stick out past the left side of a portrait lawn.
    for (const m of this.crew) m.at = him.slice();
  }

  // Between runs they return to their own starting places. A narrow
  // lawn leaves room for a smaller loop with both its tails intact.
  startLine() {
    this.game.begin(this.L.him, this.L.her);
    this.face.her = this.face.him = 1;
    this.skein = null;
  }
  hint() {
    if (this.live || this.grip || this.game.drawn || this.guide || this.idle < INVITE) return;
    const [x, y] = this.pickup(), span = Math.min(.65, this.L.room[2] - x);
    const cx = x + span * .56, r = Math.min(.10, span * .32);
    const pts = [[x, y], [cx, y]];
    for (let i = 1; i <= 32; i++) {
      const a = i * Math.PI / 16;
      pts.push([cx + r * Math.sin(a), y - r + r * Math.cos(a)]);
    }
    pts.push([x + span, y]);
    this.guide = { pts, at: this.clock };
  }

  // Keep the family behind the hedge, with nothing falling in front.
  paintPaper() {}

  begin(p) {
    if (this.phase === 'over') return;
    if (this.phase === 'ball' && near(p, this.pickup()) > this.radius() * 1.38) {
      const b = this.ball;
      if (near(p, [b.at[0], b.at[1] - b.r]) < b.r * 1.5 && !this.tickles) {
        this.tickles = 1;
        b.jolt = this.clock;
        this.play('laugh_daddy');
      }
      return;
    }
    this.grip = p;
  }

  extend(p) {
    if (this.grip) {
      const start = this.grip;
      if (near(start, p) < .025) return;
      if (near(this.game.inside(start), this.game.inside(p)) < .012) return;
      this.grip = null;
      if (this.phase === 'ball') {
        this.balls.at(-1).fresh = false;
        this.ready();
      }
      // A lift breaks the line. The gap between gestures is a path she
      // runs, but never counts as a loop (even after many scattered taps).
      const g = this.game;
      if (!g.drawn) this.loopless = 1;
      g.link(g.inside(start));
      g.way.mark = g.way.total;
      g.way.low = g.way.high = { s: g.way.total, t: g.way.turn.at(-1) };
      this.guide = null;
      this.idle = 0;
      super.begin(start, this.crayon());
    }
    if (this.live) super.extend(p);
  }

  lift() {
    this.grip = null;
    if (!this.live) return false;
    super.lift(true);
    this.canContinue = true;
    return true;
  }

  happen(event) {
    const { what, thing, loop, n, ran } = event;
    const g = this.game;
    if (what === 'loop') {
      this.loopless = 0;
      loop.lit = this.clock;
      if (!this.calm) this.fx.push({ kind: 'ring', pts: loop.pts, at: this.clock, ms: 500 });
      this.play('ink_step');
    } else if (what === 'wrap') {
      this.ropes.push({ c: this.crayon(), pts: loop.pts, mid: loop.mid, at: this.clock, n: n - 1 });
      this.play('spring');
      if (!this.live) this.count(n);
      this.changed();
    } else if (what === 'caught') {
      this.hugs++;
      this.canContinue = true;
      this.strokes = [];
      this.hugAt = this.clock;
      this.play('laugh_rayna');
      this.caughtBefore++;
      this.changed();
    } else if (what === 'free' && !g.drawn) {
      this.walkFrom = g.him.at.slice();
      this.hat = null;
      this.startLine();
      g.to('count');
    } else if (what === 'coming') {
      this.walkFrom = null;
      this.waitAt = this.clock;
      if (!g.drawn) {
        // A loopless run has already had the chase, hug and walk back.
        this.idle = this.loopless ? INVITE : 0;
      }
      this.changed();
    } else if (what === 'mess') {
      this.messy = thing;
      this.play({ pool: 'splash', flowers: 'pine_rustle', wash: 'wool_flap' }[thing.kind]);
      if (thing.kind === 'pool') this.wetTill = this.clock + 2800;
      else this.hat = thing.kind === 'flowers' ? 'marigold' : 'sock';
      if (!this.calm) this.fx.push({ ...thing, at: this.clock, ms: 1000 });
    } else if (what === 'wig') {
      this.messy = null;
      this.hat = { c: this.crayon(), p: loop.pts };
      this.play('spring');
    } else if (what === 'hop') {
      if (!this.calm) this.hopAt = this.clock;
      this.once('chase_big');
    } else if (what === 'won') {
      this.canContinue = true;
      this.grip = null;
      this.wind(ran);
      this.soon = []; // No follow-up fanfare.
      this.placeFinish();
      this.changed();
    } else if (what === 'flop' || what === 'dive') {
      this.play(what === 'flop' ? 'shop_thunk' : 'whoosh');
    }
  }

  // A short roll into a family portrait. Keep both faces and her next
  // ball of wool clear of one another, even with a very long run.
  placeFinish() {
    const { w, h, tall } = this.L;
    const b = this.ball;
    b.to = [w * .69, h * .77];
    b.r = Math.min(this.ballSize(b.ran), tall ? .106 : .143);
    this.game.her.at = [w * .27, h * .73];
    this.game.things = [];
    this.crew = [];
    if (this.phase === 'ball') b.at = b.to;
  }

  tickOver() {
    const t = this.clock - this.overAt, b = this.ball;
    if (!b.grown && (t >= 420 || this.calm)) {
      b.grown = this.clock;
      this.play('cheer');
      this.once('chase_wound');
    }
    if (!b.grown) return;
    const u = this.calm ? 1 : ease((t - 620) / 800);
    b.at = b.from.map((v, i) => lerp(v, b.to[i], u));
    b.spin = this.calm ? 0 : Math.sign(b.to[0] - b.from[0]) * u * 2 * Math.PI;
    if (u === 1) {
      b.spin = 0;
      b.sat = this.clock;
      this.phase = 'ball';
      this.changed();
    }
  }

  tickBall() {} // Only a new grip and pull may leave this pose.

  update(dt) {
    const waiting = this.phase === 'chase' && this.game.state === 'wait' && !this.game.drawn;
    if (waiting) {
      if (!this.grip) {
        this.idle += dt;
        if (this.idle >= INVITE) {
          this.canContinue = true;
          if (this.hugs && !this.guide) this.once(this.loopless ? 'chase_loop' : 'chase_run');
          this.hint();
        }
        if (!this.hugs && this.clock > 300) this.tellGet();
      }
      // Let the idle clock run without repainting the whole lawn while
      // she thinks. Wake just long enough to fade in the delayed hint.
      if (this.clock - this.waitAt >= 1800) {
        if (this.guide && this.clock - this.guide.at < 300) this.clock += dt;
        return;
      }
    }
    if (this.phase === 'ball' && this.clock - (this.ball.jolt || this.ball.sat) >= 1500) return;
    super.update(dt);
  }

  pickup() {
    const { w, h } = this.L;
    if (this.phase === 'ball') return [w * .27, h * .86];
    const [x, y] = this.walkTo(this.game.her.at);
    const side = w - x < .16 ? -1 : x < .16 ? 1 : this.face.her;
    return [clamp(x + .092 * side, .066, w - .066), y - .018];
  }
  radius() { return Math.max(46 / this.L.S, .053); }

  paintSkein() {
    if (this.phase !== 'chase' || this.game.state === 'hug') return;
    if (this.live) return super.paintSkein();
    this.paintPickup();
  }
  paintPickup() {
    const { L } = this;
    const [x, y] = L.toPage(this.pickup());
    const r = L.S * (this.phase === 'chase' && this.game.drawn ? .036 : this.radius());
    this.kit.shadow(x, y + r * .78, r, .32);
    this.yarn(this.crayon(), x, y, r, 0);
  }
  paint() {
    super.paint();
    if (this.phase === 'ball') this.paintPickup();
  }

  // The hedge is for the cheering family at the finish. Her old balls
  // of wool sit along it during the next chase, with space between them.
  paintHedge() {
    if (this.phase !== 'chase') return;
    const { W, S, hedge, tall } = this.L;
    const start = tall ? .32 : .22, step = (.94 - start) * W / 9;
    this.balls.forEach((ball, i) => {
      const r = Math.min(step * .45, S * (.029 + .0014 * ball.r));
      this.yarn(ball.c, W * start + step * (i + .5), hedge * S - .26 * r, r, i * 1.3);
    });
  }
  paintCrew(m, i) {
    const g = this.game;
    if (!g.drawn || g.held || g.him.s < .28 + .18 * i) return;
    // At the start he hasn't run far enough for the next guest to join.
    const behind = g.way.at(g.him.s - .23 - .18 * i);
    if (near(behind, g.him.at) < .13 || near(behind, g.her.at) < .12) return;
    this.stand(m.who, behind, HIM * .59, { flip: m.face < 0 });
  }

  // Keep a face in view even when her finger runs right off the lawn.
  stand(id, p, tall, options) {
    const { w, h } = this.L;
    if (id === 'eyes' && this.walkFrom && !this.calm && !this.game.drawn) {
      id = Math.floor(this.clock / 165) % 2 ? 'walk1' : 'walk2';
      options = { ...options, flip: this.L.him[0] > this.walkFrom[0] };
    }
    const side = (id === 'flop' || id === 'dive' ? .62 : .39) * tall * this.depth(p[1]);
    return super.stand(id, [clamp(p[0], side, w - side), Math.min(p[1], h - .025)], tall, options);
  }
  himAt() {
    const [x, y] = this.walkTo(super.himAt());
    const side = HIM * .39 * this.depth(y);
    return [clamp(x, side, this.L.w - side), y];
  }

  walkTo(p) {
    if (!this.walkFrom || this.calm || this.game.drawn) return p;
    const u = ease(this.game.since / (RUN.count - 160));
    return p.map((v, i) => lerp(this.walkFrom[i], v, u));
  }
  paintHer() {
    if (!this.walkFrom || this.calm || this.game.drawn) return super.paintHer();
    const at = this.walkTo(this.game.her.at);
    this.stand(Math.floor(this.clock / 150) % 2 ? 'run1-r' : 'run2-r', at, HER, {
      flip: at[0] < this.walkFrom[0], up: Math.abs(Math.sin(this.clock / 96)) * .01,
    });
  }
  paintThought() {
    if (this.game.state === 'wait' && !this.game.drawn) super.paintThought();
    else this.thinking = 0;
  }
  dizzyStars(x, y, r, t) {
    if (!this.calm && this.phase !== 'ball') super.dizzyStars(x, y, r, t);
  }

  paintHim() {
    if (this.game.state === 'wait' && !this.game.drawn && !this.ropes.length) {
      const p = this.game.him.at, t = this.calm ? 1 : ease((this.clock - this.waitAt) / 700);
      this.stand('sneak', [p[0] - .04 * (1 - t), p[1]], HIM, {
        flip: this.game.her.at[0] < p[0], up: Math.abs(Math.sin(t * Math.PI * 2)) * .012,
      });
      return;
    }
    super.paintHim();
  }

  // Save the actual route still underfoot, including loops he hasn't
  // reached. No promises, frame callbacks, audio or pen ownership persist.
  snapshot() {
    const state = chaseOf({ won: this.won, caught: this.caughtBefore, balls: this.balls });
    if (this.ball) {
      state.resume = { finish: true, tickles: this.tickles };
    } else {
      const g = this.game;
      state.resume = copy({
        room: this.L.room, clock: this.clock, told: this.told_, hugs: this.hugs,
        state: g.state, since: g.since, drawn: g.drawn, still: g.still, gone: g.gone,
        him: g.him, her: g.her, ran: g.ran, things: g.things, mine: g.mine,
        soft: g.soft, from: g.from, aim: g.aim, at: g.at_,
        points: g.way.p, lengths: g.way.s, loops: g.way.loops,
        strokes: this.strokes, ropes: this.ropes, hat: this.hat, wetTill: this.wetTill,
      });
    }
    return state;
  }

  restore(saved) {
    const g = this.game;
    if (saved.finish && this.balls.length) {
      this.canContinue = true;
      const last = this.balls.at(-1);
      this.balls[this.balls.length - 1] = { ...last, fresh: true };
      this.phase = 'ball';
      this.round = roundOf(this.won - 1);
      this.clock = 2001;
      this.ball = { c: last.c, ran: last.r, grown: 1, sat: 1, spin: 0 };
      this.tickles = saved.tickles || 0;
      this.guide = null;
      this.placeFinish();
      return;
    }
    const r = copy(saved);
    this.clock = r.clock;
    this.told_ = r.told;
    this.hugs = r.hugs;
    this.strokes = r.strokes;
    this.hat = r.hat;
    this.wetTill = r.wetTill;
    this.ropes = r.ropes;
    this.canContinue = !!(r.drawn || r.hugs || r.ropes.length);
    this.loopless = this.ropes.length ? 0 : 1;
    g.turns = r.ropes.slice();
    for (const k of ['state', 'since', 'drawn', 'still', 'gone', 'him', 'her', 'ran', 'things', 'mine', 'soft', 'from', 'aim']) g[k] = r[k];
    g.at_ = r.at;
    g.way.p = r.points;
    g.way.s = r.lengths;
    g.way.loops = r.loops;
    g.way.turn = r.points.map(() => 0);
    g.way.mark = g.way.total;
    if (g.state === 'mess') this.messy = g.things.find(q => q.till);
    this.waitAt = this.clock;
    this.reframe(r.room);
  }

  // Keep arc-length indices and already recognised loops intact. Re-judging
  // them on the narrower lawn could turn a good circle into a thin miss.
  reframe([x0, y0, x1, y1]) {
    const g = this.game, [a, b, c, d] = this.L.room;
    const fit = ([x, y]) => [lerp(a, c, (x - x0) / (x1 - x0)), lerp(b, d, (y - y0) / (y1 - y0))];
    g.room = this.L.room;
    g.way.least = g.least = (this.round.big ? .0055 : RUN.loop) / this.L.z ** 1.6;
    this.skein = this.guide = null;
    this.fx = [];
    if (this.ball) {
      if (this.ball.from) this.ball.from = fit(this.ball.from);
      if (this.ball.at) this.ball.at = fit(this.ball.at);
      this.placeFinish();
      return;
    }
    for (const q of [g.him, g.her, ...this.crew]) q.at = fit(q.at);
    if (g.from) g.from = fit(g.from);
    if (g.aim) g.aim = fit(g.aim);
    for (const q of g.things) [q.x, q.y] = fit([q.x, q.y]);
    g.way.p = g.way.p.map(fit);
    for (const l of [...g.way.loops, ...this.ropes]) {
      l.pts = l.pts.map(fit);
      l.mid = fit(l.mid);
    }
    if (this.walkFrom) this.walkFrom = fit(this.walkFrom);
    if (!g.drawn && (g.state === 'wait' || g.state === 'count')) {
      const { state, since } = g;
      this.startLine();
      g.state = state;
      g.since = since;
      if (state === 'wait') {
        this.hint();
        if (this.guide) this.guide.at -= 300;
      }
    }
  }
}
