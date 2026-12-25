// wall.js - Chellar went up a wall. Bear cannot jump that high.
//
// climb.js says what he can climb: feet need something that runs across, near enough to the
// last thing. He tries whatever she draws, straight away, and gets exactly as far as it goes:
// up a slope, up her rungs one at a time while they are counted, or up a bare pole and down
// again. From the second time a small friend comes too, who needs her steps closer together,
// and a pond takes the room a long slope would use.
import { readClimb, CLIMB } from './climb.js';
import { WayScene, near, clamp, ease, lerp } from './scene.js';

const ART = { wide: { w: 1536, h: 1024, ground: .818, face: .579, top: .322 }, tall: { w: 1024, h: 1536, ground: .805, face: .579, top: .449 } };
const POND = -.56;                          // where the water starts, when there is water

export function wallLayout(W, H) {
  const tall = W / H < .92, art = tall ? ART.tall : ART.wide, k = Math.max(W / art.w, H / art.h);
  const ox = clamp((W - art.w * k) / 2, W - art.w * k, 0), oy = clamp(H - art.h * k + (tall ? 0 : H * .04), H - art.h * k, 0);
  const left = ox + art.face * art.w * k, grass = oy + art.ground * art.h * k, width = (art.ground - art.top) * art.h * k, size = Math.min(W, H) * (tall ? .22 : .205);
  return { W, H, tall, left, grass, width, size, bear: size / width, k, ox, oy, ink: Math.max(13, width * .042), stand: Math.max(CLIMB.stand, -(left - size * .56) / width),
    toPage: p => [left + p[0] * width, grass + p[1] * width], toGap: (x, y) => [(x - left) / width, (y - grass) / width] };
}

export class WallAct extends WayScene {
  constructor(options) {
    super(options); this.lands = 'pop'; this.peekY = -1; this.asks = ['way_high']; this.pond = this.hard > 0;
    this.read = readClimb([]); this.route = []; this.at = 0; this.bear.at = [-1.5, 0];
    // Someone small, from the second time on.
    this.small = this.hard > 0 ? { at: [-.72, 0], route: [], i: 0, up: false, pose: 0 } : null;
    this.resumed = this.lines.length > 0;
  }
  place(W, H) { const L = wallLayout(W, H); this.stand = this.pond ? -.36 : L.stand; return L; }
  layout(W, H) {
    const first = !this.L; super.layout(W, H);
    if (first && this.resumed) { this.skipIntro(); this.settle({ resumed: true }); } else if (!this.intro && this.phase === 'ready') this.bear.at = [this.stand, 0];
  }

  tickIntro() {
    const t = this.clock - this.since, { cat, bear: b } = this;
    if (this.calm) { this.skipIntro(); return; }
    cat.blanket = true;
    if (t < 700) { cat.pose = 'leap'; cat.x = lerp(this.stand - .9, -.14, t / 700); cat.y = -.07 * Math.abs(Math.sin(t / 110)); if (!this.heard) { this.heard = 1; this.play('whoosh'); } }
    else if (t < 1500) { const u = (t - 700) / 800; cat.pose = 'leap'; cat.x = lerp(-.14, .46, u); cat.y = -1.02 * Math.sin(u * Math.PI / 2) - .22 * Math.sin(u * Math.PI); }
    else { cat.pose = t < 1800 ? 'land' : 'laugh'; cat.x = .46; cat.y = -1; if (this.heard < 2) { this.heard = 2; this.play('meow'); } }
    // Bear trots up, looks, and jumps. Not even close.
    if (t < 1700) { if (b.at[0] < this.stand) this.stride(16, .8); else { b.at = [this.stand, 0]; b.moving = false; this.react('wow', 60); } }
    else if (t < 3300) { const u = ((t - 1700) % 800) / 800; b.moving = false; b.at = [this.stand, -.17 * Math.sin(Math.PI * clamp(u * 1.5))]; this.react('reach', 60); const n = Math.floor((t - 1700) / 800); if (this.hops !== n) { this.hops = n; this.play('boing'); } }
    else this.skipIntro();
  }
  skipIntro() {
    if (!this.intro) return;
    this.phase = 'ready'; this.since = this.clock; this.bear.at = [this.stand ?? -1, 0]; this.bear.moving = false; this.bear.step = -1;
    Object.assign(this.cat, { x: .46, y: -1, pose: 'sit', act: null, blanket: true });
  }

  readFor(reach) { return readClimb(this.lines.map(line => line.p), { stand: this.stand, reach, from: this.pond ? POND : CLIMB.from }); }

  settle({ resumed = false, undone = false } = {}) {
    const was = this.read, first = this.readFor(CLIMB.reach); let knot = null;
    this.lines = this.lines.filter((line, i) => {
      const kind = first.kinds[i]; if (kind === 'holds') return true;
      if (kind === 'knot' && !knot) knot = line; else if (kind !== 'tap') this.fall(line);
      return false;
    });
    for (const line of this.lines) line.fresh = false;
    const read = this.read = this.readFor(CLIMB.reach); this.since = this.clock; this.pointAt = 0;
    if (undone || resumed) { this.tries = Math.max(0, this.tries); }
    if (knot) {
      this.tries++; this.clue(null); const xs = knot.p.map(p => p[0]), ys = knot.p.map(p => p[1]), mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
      if (Math.max(...ys) < -.45 || Math.min(...xs) > .1) { this.fall(knot); this.setCat('laugh', 1700, 500); this.phase = 'ready'; this.home(); return; }
      this.knot = { line: knot, from: this.clock, into: [clamp(mid[0], this.stand - .2, -.12), clamp(mid[1] + this.L.bear * .4, -.4, 0)], home: [this.stand, 0] }; this.phase = 'knot'; return;
    }
    if (read.why === 'blank' || read.why === 'loose') {
      this.phase = 'ready'; this.home();
      if (this.falling.length && !undone) { this.tries++; this.react('wow', 1300, 200); this.setCat('laugh', 1600, 700); this.pointAt = this.clock + 2200; }
      return;
    }
    this.aside = null; this.go(read.path); this.onWay = true; this.counted = 0;
    if (read.up) {
      this.phase = 'cross'; this.clue(null); if (!resumed) this.play(this.tries ? 'ink_fix' : 'ink_step');
      if (!this.small) this.crossed({ tries: this.tries });
      return;
    }
    this.phase = 'walk';
    if (undone || resumed) return;
    const better = was.path.at(-1).p[1] - read.path.at(-1).p[1] > .08; this.tries++; this.play(better ? 'ink_step' : 'ink_hint');
  }

  /** Start on a new way up from wherever he is on it already, or hop back to the grass. */
  go(path) {
    const b = this.bear; this.hop = null;
    // On the grass he starts from where he is, not from the beginning.
    if (b.at[1] > -.03) { let g = 0; while (path[g + 1] && !path[g + 1].hop) g++; this.route = [{ p: [b.at[0], 0], hop: false }, ...path.slice(path[g].p[1] > -.03 ? g : 0)]; this.at = 0; return; }
    let best = [Infinity, 0]; const held = b.cling; b.cling = false;
    path.forEach((s, i) => { const d = held ? Math.abs(s.p[1] - b.at[1]) * 3 + Math.abs(s.p[0] - b.at[0]) * .2 : near(s.p, b.at); if (d <= best[0]) best = [d, i]; });
    this.route = path; this.at = best[0] < .14 ? best[1] : 0;
    if (held && this.at) { this.hop = { from: b.at.slice(), to: path[this.at].p, at: this.clock, ms: 260 }; return; }
    if (best[0] >= .14 && near(path[0].p, b.at) > .05) this.hop = { from: b.at.slice(), to: path[0].p, at: this.clock, ms: 380 };
  }
  home() { const b = this.bear; b.cling = false; if (near(b.at, [this.stand, 0]) > .05) { this.route = [{ p: [this.stand, 0], hop: false }]; this.at = 0; this.hop = { from: b.at.slice(), to: [this.stand, 0], at: this.clock, ms: 420 }; this.phase = 'walk'; this.onWay = false; } }

  /** One traveller along a route. True when there is no more of it. */
  along(who, route, dt, pace, onStep) {
    if (who.hop) {
      const h = who.hop, u = clamp((this.clock - h.at) / (this.calm ? 60 : h.ms)); who.at_ = [lerp(h.from[0], h.to[0], u), lerp(h.from[1], h.to[1], u) - .06 * Math.sin(Math.PI * u)]; who.climbing = true;
      if (u >= 1) { who.hop = null; who.at_ = h.to.slice(); }
      return false;
    }
    let left = pace * dt / 1000 * (this.calm ? 6 : 1);
    while (left > 0 && who.i < route.length - 1) {
      const next = route[who.i + 1], d = near(next.p, who.at_);
      if (next.hop && d > .04) { who.hop = { from: who.at_.slice(), to: next.p, at: this.clock, ms: 300 + d * 260 }; who.i++; who.flip = !who.flip; onStep?.(next); return false; }
      if (d <= left) { left -= d; who.at_ = next.p.slice(); who.i++; } else { who.at_ = [lerp(who.at_[0], next.p[0], left / d), lerp(who.at_[1], next.p[1], left / d)]; left = 0; }
      who.climbing = false;
    }
    return who.i >= route.length - 1;
  }

  step(dt) {
    const b = this.bear, { cat } = this;
    if (this.phase === 'knot') { if (this.springHome(this.knot)) { this.knot = null; this.phase = 'ready'; this.since = this.clock; this.quiet = 0; this.pointAt = this.clock + 1800; this.changed(); } return; }
    if (this.phase === 'walk' || this.phase === 'cross') {
      if (this.phase === 'walk' && this.live) b.moving = false;
      else {
        this.me ||= {}; Object.assign(this.me, { at_: b.at, i: this.at, hop: this.hop });
        const end = this.along(this.me, this.route, dt, .55, step => { if (step.p[1] > -1 + .02) { this.counted++; this.play('step'); if (this.read.rungs > 1) this.count(this.counted); } });
        const moved = near(this.me.at_, b.at) > .0005; b.at = this.me.at_; this.at = this.me.i; this.hop = this.me.hop; b.moving = moved && !this.me.climbing; b.climbing = !!this.hop; b.flip = this.me.flip;
        if (b.moving) { const foot = Math.floor((b.at[0] - b.at[1]) / (this.L.bear * .12)); if (foot !== b.step) { b.step = foot; if (foot % 4 === 0) this.play('step'); } }
        if (end) this.arrived();
      }
    } else if (this.phase === 'pole') this.tickPole();
    // Off the pole and out of the way, so what is missing can be seen.
    else if (this.phase === 'ready' && this.aside && !this.live && this.clock > this.aside.at) { const a = this.aside, u = clamp((this.clock - a.at) / 520); b.moving = u < 1 && !a.y; b.step = 7 - Math.floor(u * 8) % 8; b.at = [lerp(a.from, a.to, u), a.y || 0]; b.cling = !!a.y; if (u >= 1) this.aside = null; }
    else if (this.phase === 'small') this.tickSmall(dt);
    else if (this.phase === 'gone') this.tickGone(this.clock - this.since, dt);
    if (this.fled) { const u = (this.clock - this.fled) / 760; cat.act = null; cat.pose = 'leap'; cat.x = .46 + 1.2 * u; cat.y = -1 - .13 * Math.abs(Math.sin(u * Math.PI * 2)); }
  }

  arrived() {
    const b = this.bear; b.moving = false; b.climbing = false;
    if (this.phase === 'cross') {
      this.play('ink_done'); this.react('laugh', 900);
      if (this.small) { this.phase = 'small'; this.since = this.clock; this.tryDown(); } else { this.phase = 'gone'; this.since = this.clock; this.fled = this.clock + 250; }
      return;
    }
    if (!this.onWay) { this.phase = 'ready'; this.since = this.clock; return; }
    this.onWay = false; this.quiet = 0;
    if (this.read.pole && this.read.why !== 'rung') { const { line, a, b: end } = this.read.pole, pts = this.read.read[line].pts, dir = end >= a ? 1 : -1; this.pole = { from: this.clock, foot: b.at.slice(), pts: Array.from({ length: Math.abs(end - a) + 1 }, (_, i) => pts[a + i * dir]) }; this.phase = 'pole'; return; }
    this.phase = 'ready'; this.since = this.clock; this.pointAt = this.clock + 1500;
    if (['rung', 'short'].includes(this.read.why) && b.at[1] < -.05) { const g = this.read.gap, left = Math.min(g[0][0], g[1][0]) - this.L.bear * .34; this.aside = { from: b.at[0], to: Math.max(left, -(this.L.left - this.L.size * .5) / this.L.width), at: this.clock + 700, y: b.at[1] }; }
    this.react(this.read.why === 'away' ? 'reach' : 'wow', 1500, 100); this.setCat('laugh', 1500, 800);
  }

  /** Something drawn on nothing: it drops, plop, and he looks round at it. */
  landed(f) { this.dust = { x: f.mid[0], at: this.clock }; if (['ready', 'walk'].includes(this.phase) && !this.acting()) { this.react('wow', 1100); this.setCat('laugh', 1100, 350); this.play('ink_hint'); } }
  /** Up the pole hand over hand, a look, and all the way down again. */
  tickPole() {
    const p = this.pole, b = this.bear, t = this.clock - p.from, up = 1000, look = 1500, down = 2050, high = p.pts.length - 1;
    const spot = u => p.pts[Math.round(clamp(u) * high)] || p.foot; b.moving = false; b.hug = t < down;
    if (t < up) { const u = t / up, stairs = (Math.floor(u * 5) + ease(clamp((u * 5 % 1) * 1.6))) / 5, q = spot(stairs); b.at = [q[0] - this.L.bear * .16, lerp(p.foot[1], q[1], clamp(u * 3))]; b.flip = false; const n = Math.floor(u * 5); if (n !== p.n) { p.n = n; this.play('step'); } }
    else if (t < look) { const q = spot(1); b.at = [q[0] - this.L.bear * .16, q[1]]; if (!p.cat) { p.cat = 1; this.setCat('laugh', 1800); } }
    else if (t < down) { const u = (t - look) / (down - look); if (!p.slid) { p.slid = 1; this.play('whoosh'); } const q = spot(1 - u * u); b.at = [q[0] - this.L.bear * .16, lerp(q[1], p.foot[1], u * u)]; }
    else { b.at = p.foot.slice(); b.hug = false; this.play('boing'); this.react('land', 800); this.pole = null; this.phase = 'ready'; this.since = this.clock; this.quiet = 0; this.pointAt = this.clock + 1900; this.aside = { from: b.at[0], to: Math.max(this.stand, b.at[0] - this.L.bear * .8), at: this.clock + 850 }; }
  }

  /** Bear is up. Now the small one tries the very same way. */
  tryDown() {
    const s = this.small; this.reading = this.readFor(CLIMB.small || .2); s.route = [{ p: s.at.slice(), hop: false }, { p: this.reading.path[0].p, hop: false }, ...this.reading.path.slice(1)]; s.i = 0; s.at_ = s.at; s.hop = null; s.wait = this.clock + 700; s.done = false; s.n = 0;
  }
  tickSmall(dt) {
    const s = this.small; if (this.clock < s.wait || this.live || this.wantAt) return;
    if (s.done) { if (!s.up && s.at[1] > -.03 && s.back > s.at[0] - 9 && s.at[0] > s.back) s.at = s.at_ = [Math.max(s.back, s.at[0] - .3 * dt / 1000), 0]; return; }
    const end = this.along(s, s.route, dt, .42, step => { this.play('step'); if (step.p[1] > -.98 && this.reading.rungs > 1) this.count(++s.n); }); s.at = s.at_;
    if (!end) return;
    if (this.reading.up) { s.up = true; s.done = true; this.phase = 'gone'; this.since = this.clock; this.fled = this.clock + 250; this.crossed({ tries: this.tries }); this.play('twinkle'); return; }
    // Her legs are too short for that one. Bear leans over and points.
    s.done = true; s.back = s.at[0] - .3; this.play('ink_hint'); this.pointAt = this.clock + 900; this.quiet = 0; this.react('reach', 1600, 200);
  }

  begin(p, color) { const ok = super.begin(p, color); if (ok) this.pointAt = 0; return ok; }
  get over() { return this.phase === 'gone' || this.phase === 'peek' || (this.phase === 'cross' && !this.small); }
  /** While the small one is asking, a new piece is for her. Bear stays up there. */
  settleSmall() {
    const first = this.readFor(CLIMB.reach); this.lines = this.lines.filter((line, i) => { if (first.kinds[i] === 'holds') return true; if (first.kinds[i] !== 'tap') this.fall(line); return false; });
    const was = this.reading; this.tryDown(); this.tries++; const better = this.reading.up || this.reading.path.at(-1).p[1] < was.path.at(-1).p[1] - .05; this.play(this.reading.up ? 'ink_fix' : better ? 'ink_step' : 'ink_hint');
    const s = this.small, path = this.reading.path; let best = [Infinity, 0]; path.forEach((q, i) => { const d = near(q.p, s.at); if (d < best[0]) best = [d, i]; });
    if (best[0] < .12 && s.at[1] < -.03) { s.route = path; s.i = best[1]; s.n = path.slice(0, best[1] + 1).filter(q => q.hop).length; }
    s.wait = this.clock + 200; this.clue(null); this.since = this.clock;
  }
  update(dt) {
    if (this.phase === 'small' && this.wantAt && this.clock + dt >= this.wantAt && !this.live) { this.clock += dt; this.wantAt = 0; this.settleSmall(); this.changed(); return; }
    super.update(dt);
  }
  undo() { if (this.phase === 'small' && this.lines.length > 1 && !this.live) { this.lines.pop(); this.clue(null); this.settleSmall(); this.tries--; this.changed(); return true; } return this.phase === 'small' ? false : super.undo(); }

  tickGone(t, dt) {
    const b = this.bear, s = this.small;
    b.moving = false; if (t < 480) this.react('laugh', 80); else if (t < 2300) this.wave();
    if (t < 700 && b.at[0] < .24) { b.at = [b.at[0] + dt / 1000 * .3, -1]; if (s) s.at = [Math.min(s.at[0], b.at[0] - .13), -1]; }
    if (t > 260) this.cheer();
    if (t > (this.calm ? 900 : 2500)) this.rest({ lines: this.lines, tries: this.tries, helped: this.helped });
  }
  bearOff(dt) { const s = this.small; super.bearOff(dt); if (s) { s.walk = true; s.at = [s.at[0] + 1.05 * dt / 1000, -1]; } }

  tickHelp(dt) {
    const small = this.phase === 'small' && this.small.done && !this.small.up;
    if (this.live || this.wantAt || !(this.phase === 'ready' || small)) { this.quiet = 0; return; }
    this.quiet += dt; const b = this.bear, read = small ? this.reading : this.read;
    if (this.phase === 'ready' && !this.acting() && this.quiet % 4200 < 1300) this.react('reach', 60);
    // From his toes on the wall side, never over his face.
    const toe = Math.min(-.1, b.at[0] + this.L.bear * .5), idea = this.pond ? [[-.13, -.02], [-.1, -1]] : [[toe, 0], [0, -1]], none = ['blank', 'loose', 'knot'].includes(read.why);
    const ask = level => this.clue({ gap: none ? idea : read.gap || idea, tries: this.tries, level, why: read.why });
    if (this.pointAt && this.clock >= this.pointAt) { this.pointAt = 0; this.level = 1; if (['steep', 'rung', 'short'].includes(read.why)) this.tell('way_step'); if (read.why !== 'blank') ask(this.tries > 2 ? 3 : 1); }
    if (this.quiet > (this.tries ? 8000 : 6500) && this.level < 2) { this.level = 2; if (this.tries) this.helped = true; ask(3); }
    if (this.quiet > 26000) { this.quiet = 0; this.level = 1; }
  }

  // -------------------------------------------------------------------- painting
  paintBack(ctx) {
    const { L } = this, img = this.images[L.tall ? 'wall-tall' : 'wall'] || this.images[L.tall ? 'wall' : 'wall-tall'], art = L.tall ? ART.tall : ART.wide;
    if (img) ctx.drawImage(img, L.ox, L.oy, art.w * L.k, art.h * L.k);
    const pond = this.images.pond;
    if (this.pond && pond) { const [x1] = L.toPage([POND + .04, 0]), wide = Math.min(x1 + L.size * .3, L.width * 1.25), h = wide * pond.height / pond.width; ctx.drawImage(pond, x1 - wide, L.grass - h * .3, wide, h); }
  }
  paint() {
    const { ctx, L, bear: b, small: s } = this, page = p => L.toPage(p);
    this.paintCat(page);
    for (const line of this.lines) { this.ink(ctx, line, page, L.ink); this.paintGlint(line, page); }
    if (this.knot && !b.wig) this.paintTangle(this.knot, page);
    for (const f of this.falling) this.paintLoose(f);
    if (this.dust && this.clock - this.dust.at < 620) { const u = (this.clock - this.dust.at) / 620, [dx, dy] = page([this.dust.x, 0]); ctx.save(); ctx.globalAlpha = .75 * (1 - u); ctx.fillStyle = '#fff6dc'; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(dx + i * L.size * (.12 + .16 * u), dy - L.size * (.05 + .12 * u * (3 - Math.abs(i))), L.size * (.05 + .07 * u), 0, 7); ctx.fill(); } ctx.restore(); }
    if (s) {
      const [x, y] = page(s.at), wait = !s.route.length || (s.done && !s.up), nod = wait && !this.calm ? Math.abs(Math.sin(this.clock / 260)) * L.size * .03 : 0, k = L.size * .56, step = s.walk && !this.calm ? Math.abs(Math.sin(this.clock / 90)) * L.size * .05 : 0;
      this.kit.shadow(x, y, k * .5, .28); this.kit.draw('kitty', x, y - nod - step, k * .82, null, s.done && !s.up ? Math.sin(this.clock / 130) * .05 : 0, .5, .99, !!s.flip);
    }
    const [x, y] = page(b.at), act = b.act && this.clock >= b.act.from && !b.moving ? b.act.pose : '', shadow = b.at[1] > -.02 || b.at[0] > .06;
    if (b.moving && !b.climbing) this.paintFigure(x, y, { walking: true, shadow });
    else this.paintFigure(x, y, { pose: b.climbing ? 'reach' : b.hug || b.cling ? 'hug' : act || (this.phase === 'ready' ? 'peek' : 'sit'), shadow, tilt: b.spin || (b.climbing ? (b.flip ? .1 : -.1) : 0) });
    this.paintPeek();
    if (this.live) this.ink(ctx, this.live, page, L.ink);
  }
}
