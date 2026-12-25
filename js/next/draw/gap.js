// gap.js - the first problem on the way after Chellar: a river, and nothing to walk on.
//
// There is no page and no guide. She draws in the scene, and what she drew is a thing in
// it: it holds where it touches a bank, bends under Bear, drops in the river when nothing
// holds it, and springs him back if it is a knot. way.js decides what holds; this file
// only makes it happen. Her line is never tidied, moved or replaced by a better one.
import { readWay, measure, evenly, WAY } from './way.js';
import { paintKit, clamp, ease, lerp } from '../../world/river-paint.js';
import { feet } from '../../world/river-anchors.js';

const soles = [[.419, .992], [.351, .992], [.343, .992], [.364, .992], [.425, .992], [.343, .992], [.343, .992], [.367, .992]];
const STAND = -.15;                 // where Bear waits, left of his edge
const PERCH = 1.17;                 // where Chellar waits, past hers
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const b_act = act => act.bear.act && act.clock >= act.bear.act.from && act.bear.act.to - act.clock > 80;

/** Where the banks are. One gap fits both ways of holding the iPad. */
export function gapLayout(W, H) {
  const tall = W / H < .92;
  const left = W * (tall ? .2 : .235), width = W * (tall ? .6 : .53), grass = H * (tall ? .56 : .585);
  const size = Math.min(W, H) * (tall ? .215 : .205);
  return { W, H, tall, left, width, grass, size, bear: size / width,
    ink: Math.max(15, width * .036), toPage: p => [left + p[0] * width, grass + p[1] * width], toGap: (x, y) => [(x - left) / width, (y - grass) / width] };
}

export class GapAct {
  /**
   * images: painted sprites by name · play(name): one sound per decision · clue: what
   * stroke-look should show ({ gap, tries, level } or null) · changed(): worth saving ·
   * done({ lines, tries, helped }): Bear is across and has gone on after Chellar.
   */
  constructor({ ctx, images, calm = false, lines = [], tries = 0, helped = false, play = () => {}, clue = () => {}, changed = () => {}, crossed = () => {}, done = () => {} }) {
    Object.assign(this, { ctx, images, calm, play, clue, changed, crossed, done, tries, helped });
    this.kit = paintKit(ctx, images);
    this.lines = lines.map((line, i) => ({ ...line, id: i + 1, side: 0 }));   // {c, p: [[x, y]] in gap units}
    this.nextId = this.lines.length + 1;
    this.falling = []; this.drops = []; this.live = null;
    this.clock = 0; this.phase = 'intro'; this.since = 0;
    this.bear = { d: 0, path: measure([[0, 0]]), at: [STAND, 0], pose: 'sit', face: 1, wig: null, hopFrom: null, hop: 0, step: -1 };
    this.cat = { x: STAND - .02, y: 0, pose: 'crouch', since: 0 };
    this.sag = { left: 0, right: 0, mid: 0, vl: 0, vr: 0, vm: 0 };
    this.way = readWay([]); this.wantAt = 0; this.quiet = 0; this.level = 0;
    if (this.lines.length) { this.skipIntro(); this.settle({ resumed: true }); }
  }

  layout(W, H) { this.L = gapLayout(W, H); }
  get intro() { return this.phase === 'intro'; }
  get busy() { return !!this.live || this.phase === 'gone'; }

  // ---------------------------------------------------------------- her hand

  begin(p, color) {
    if (this.phase === 'cross' || this.phase === 'gone') return false;
    if (this.intro) this.skipIntro();
    this.wantAt = 0; this.quiet = 0; this.level = 0; this.clue(null);
    this.live = { c: color, p: [p], id: this.nextId++, side: 0 };
    return true;
  }
  extend(p) {
    const line = this.live;
    if (!line || near(line.p.at(-1), p) < .0045) return;
    line.p.push(p);
  }
  /** Lifted: the line becomes a thing. Bear gives her a breath to go on before he tries. */
  lift(discarded = false) {
    const line = this.live; this.live = null;
    if (!line || discarded) return;
    const kind = readWay([line.p]).kinds[0];
    if (kind === 'tap') { this.poke(line.p[0]); return; }
    line.fresh = true;                 // hers exactly as drawn until Bear tries it
    this.lines.push(line);
    this.since = this.clock; this.wantAt = this.clock + (this.calm ? 250 : 420);
    this.changed();
  }
  undo() {
    if (this.live) { this.live = null; return true; }
    if (!this.lines.length || this.phase === 'gone' || this.phase === 'cross') return false;
    this.lines.pop(); this.clue(null); this.settle({ undone: true }); this.changed();
    return true;
  }
  /** A tap on someone: they notice. Nothing is judged. */
  poke(p) {
    if (near(p, [this.bear.at[0], this.bear.at[1] - this.L.bear / 2]) < this.L.bear * .7) { this.react('laugh', 900); this.play('giggle'); }
    else if (near(p, [this.cat.x, this.cat.y - this.L.bear / 2]) < this.L.bear * .7) { this.setCat('laugh', 900); this.play('meow'); }
  }

  // ---------------------------------------------------------- what holds, what falls

  settle({ resumed = false, undone = false } = {}) {
    const before = this.way, was = this.way.why;
    // She joined on to what she saw, bend and all. So what she saw is what gets read, and
    // the older pieces keep the bend they had when she did it.
    if (this.lines.some(line => line.fresh)) {
      for (const line of this.lines) if (!line.fresh) line.p = line.p.map(p => this.hung(p, line.side));
      this.sag.left = this.sag.right = this.sag.mid = 0;
      for (const line of this.lines) line.fresh = false;
    }
    const way = readWay(this.lines.map(line => line.p));
    const keep = [];
    let knot = null, dropped = null;
    this.lines.forEach((line, i) => {
      if (way.kinds[i] === 'way') keep.push(line);
      else if (way.kinds[i] === 'knot' && !knot) knot = line;
      else dropped = line;
      if (way.kinds[i] === 'loose') this.fall(line);
      else if (way.kinds[i] === 'knot' && knot !== line) this.fall(line);
    });
    this.lines = keep;
    this.way = readWay(keep.map(line => line.p));
    this.sides();
    if (undone && !this.way.crosses) this.tries = Math.max(0, this.tries);
    this.retrace();
    this.settled = true;
    if (knot) { this.tangle(knot); return; }
    if (this.way.crosses) {
      this.phase = 'cross'; this.since = this.clock; this.clue(null);
      this.setCat('wow', 1e9);
      if (!resumed) this.play(this.tries ? 'ink_fix' : 'ink_step');
      this.crossed({ tries: this.tries });
      return;
    }
    if (this.way.why === 'blank') {
      this.phase = 'ready'; this.since = this.clock;
      if (dropped) { this.tries++; this.react('wow', 1500, 260); this.setCat('laugh', 1700, 700); }
      return;
    }
    // It holds, but not all the way.
    this.phase = 'walk'; this.since = this.clock; this.onWay = true;
    if (!undone && !resumed) {
      this.tries++;
      const mended = before.gap && was !== 'blank' && near(this.way.gap[0], this.way.gap[1]) < near(before.gap[0], before.gap[1]) - .06;
      this.play(mended ? 'ink_step' : 'ink_hint');
    }
  }

  /** Which bank each line hangs from, so it bends from there. */
  sides() {
    const alone = this.lines.map(line => {
      const xs = line.p.map(p => p[0]);
      return [Math.min(...xs) < WAY.reach && line.p.some(p => p[0] < WAY.reach && Math.abs(p[1]) < .3), line.p.some(p => p[0] > 1 - WAY.reach && Math.abs(p[1]) < .3)];
    });
    this.lines.forEach((line, i) => { line.side = this.way.crosses || (alone[i][0] && alone[i][1]) ? 2 : alone[i][1] && !alone[i][0] ? 1 : 0; });
  }

  /** The path under Bear changed. Keep him where he is on it, or hop him to the nearest place. */
  retrace() {
    const b = this.bear, old = b.path.total ? b.path.point(b.d) : [0, 0], out = b.d > .01;
    b.path = measure(this.way.path);
    if (!out) { b.d = 0; return; }
    let best = [Infinity, 0];
    for (let d = 0; d <= b.path.total; d += .02) { const far = near(b.path.point(d), old); if (far < best[0]) best = [far, d]; }
    b.d = best[1];
    if (best[0] > .05) { b.hopFrom = b.at.slice(); b.hop = this.clock; }
  }

  fall(line) {
    const xs = line.p.map(p => p[0]), ys = line.p.map(p => p[1]);
    const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    this.falling.push({ line, mid, at: this.clock + 90, y: 0, v: 0, turn: (line.id % 2 ? 1 : -1) * .5, wet: 0, size: Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), .08) });
  }

  /** A scribble: he steps in, it winds up, and it sends him home wearing it. */
  tangle(line) {
    const xs = line.p.map(p => p[0]), ys = line.p.map(p => p[1]);
    line.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const holds = line.p.some(p => p[0] < .16 && Math.abs(p[1]) < .3) || (this.bear.d > .05 && line.p.some(p => near(p, this.bear.at) < .16));
    this.tries++; this.clue(null);
    if (!holds) { this.fall(line); this.phase = this.way.why === 'blank' ? 'ready' : 'walk'; this.since = this.clock; this.react('wow', 1400, 200); this.setCat('laugh', 1800, 700); return; }
    this.knot = { line, from: this.clock, into: [clamp(line.box[0] + .1, .06, .5), clamp((line.box[1] + line.box[3]) / 2, -.2, .1)] };
    this.phase = 'knot'; this.since = this.clock; this.bear.d = 0; this.bear.path = measure([[0, 0]]);
  }

  // ------------------------------------------------------------------- the actors

  react(pose, ms, after = 0) { this.bear.act = { pose, from: this.clock + after, to: this.clock + after + ms }; }
  setCat(pose, ms = 0, after = 0) { this.cat.act = { pose, from: this.clock + after, to: this.clock + after + (ms || 1e9) }; }

  skipIntro() {
    if (this.phase !== 'intro') return;
    this.phase = 'ready'; this.since = this.clock;
    Object.assign(this.cat, { x: PERCH, y: 0, pose: 'sit', act: null, blanket: true });
    this.bear.at = [STAND, 0]; this.bear.pose = 'sit'; this.introOver = true;
  }

  tickIntro() {
    const t = this.clock - this.since, cat = this.cat, bear = this.bear;
    if (this.calm) { this.skipIntro(); return; }
    // Chellar creeps in, takes the blanket off Bear's lap, and is across before he looks up.
    if (t < 900) { cat.pose = 'crouch'; cat.x = lerp(-.62, STAND - .13, ease(t / 900)); cat.y = 0; bear.pose = 'nap'; }
    else if (t < 1350) { cat.pose = 'crouch'; cat.blanket = true; cat.x = STAND - .13 - .02 * Math.sin((t - 900) / 40); if (!this.heard) { this.heard = 1; this.play('pop'); } }
    else if (t < 2150) {
      const k = (t - 1350) / 800; cat.pose = 'leap'; cat.x = lerp(STAND - .13, PERCH, k); cat.y = -.42 * Math.sin(Math.PI * k);
      if (this.heard < 2) { this.heard = 2; this.play('whoosh'); }
      if (t > 1600) bear.pose = 'wow';
    } else if (t < 2550) { cat.pose = 'land'; cat.x = PERCH; cat.y = 0; bear.pose = 'wow'; }
    else if (t < 3300) { cat.pose = 'laugh'; bear.pose = 'wow'; if (this.heard < 3) { this.heard = 3; this.play('meow'); } }
    else this.skipIntro();
  }

  walkTo(target, dt) {
    const b = this.bear, left = target - b.d;
    if (Math.abs(left) < .002) { b.d = target; return true; }
    const lean = b.path.lean(b.d), loop = Math.abs(lean) > 1.75;
    const pace = (loop ? 1.05 : lean < -.6 ? .34 : lean > .6 ? .72 : .46) + Math.max(0, Math.abs(left) - 1.6) * .3;
    b.d += Math.sign(left) * Math.min(Math.abs(left), (this.calm ? 3 : pace) * dt / 1000);
    b.loop = loop;
    const foot = Math.floor(b.d / (this.L.bear * .12));
    if (foot !== b.step) { b.step = foot; if (foot % 4 === 0) this.play('step'); }
    return false;
  }

  update(dt) {
    this.clock += dt;
    const { bear: b, cat, L } = this, t = this.clock - this.since;
    if (this.intro) this.tickIntro();
    if (this.wantAt && this.clock >= this.wantAt && !this.live) { this.wantAt = 0; this.settle(); this.changed(); }

    if (this.phase === 'walk') {
      if (this.live) { /* he stops and watches her draw */ b.moving = false; }
      else if (this.walkTo(b.path.total, dt)) {
        if (this.onWay) { this.onWay = false; this.arrived(); }
        b.moving = false;
      } else b.moving = true;
    } else if (this.phase === 'cross') {
      b.moving = true;
      // He did not expect that to work. Off he goes before Bear can reach him.
      if (!this.fled && b.path.total - b.d < .34) this.fled = this.clock;
      if (this.walkTo(b.path.total, dt)) { this.phase = 'gone'; this.since = this.clock; b.moving = false; this.play('ink_done'); this.finish(); }
    } else b.moving = false;

    // Bear on her ink, bending it.
    if (!['intro', 'knot', 'gone'].includes(this.phase)) {
      if (b.d <= .001 && !b.moving) b.at = [lerp(b.at[0], STAND, 1 - Math.exp(-dt / 160)), 0];
      else { const p = b.path.point(b.d); b.at = b.d < .3 && p[0] < 0 ? [p[0], p[1]] : p; }
    }
    const out = clamp(b.at[0], 0, 1), whole = this.way.crosses, on = this.phase !== 'knot' && b.d > .02;
    this.spring('left', 'vl', whole ? 0 : on ? .02 + .11 * out : .012, dt);
    this.spring('right', 'vr', whole ? 0 : .018, dt);
    this.spring('mid', 'vm', whole && on ? .026 : 0, dt);

    if (this.phase === 'knot') this.tickKnot();
    if (this.phase === 'gone') this.tickGone(t);
    if (this.fled) { cat.act = null; cat.pose = 'leap'; const u = (this.clock - this.fled) / 640; cat.x = PERCH + .95 * u; cat.y = -.22 * Math.abs(Math.sin(Math.PI * u)); }
    this.tickFalling(dt);
    this.tickHelp(dt);
    if (cat.act && this.clock > cat.act.to) cat.act = null;
    if (b.act && this.clock > b.act.to) b.act = null;
  }

  spring(key, speed, want, dt) {
    if (this.calm) { this.sag[key] = want; return; }
    for (let left = dt; left > 0; left -= 8) {
      const h = Math.min(8, left) / 1000;
      this.sag[speed] += ((want - this.sag[key]) * 190 - this.sag[speed] * 7.5) * h;
      this.sag[key] += this.sag[speed] * h;
    }
  }

  /** The end of what she drew, and he is standing on it. */
  arrived() {
    this.quiet = 0; this.pointAt = this.clock + 1500;
    // Hers starts over there: he stretches for it from his own edge.
    if (this.way.why === 'near') { this.react('reach', 1500, 100); this.setCat('laugh', 1300, 700); return; }
    this.sag.vl += .35;
    this.react('wow', 1300, 150); this.setCat('laugh', 1500, 900);
    const from = this.bear.at;
    this.drops.push({ x: from[0] + .05, y: from[1], v: 0, at: this.clock + 380 });
  }

  tickHelp(dt) {
    if (this.live || this.wantAt || !['ready', 'walk'].includes(this.phase) || this.bear.moving) { this.quiet = 0; return; }
    this.quiet += dt;
    // Someone has his blanket: he looks to her, and points.
    if (this.phase === 'ready' && !b_act(this) && this.quiet % 3600 < 1500) this.react('reach', 60);
    const stuck = this.phase === 'walk';
    if (stuck && this.pointAt && this.clock >= this.pointAt) { this.pointAt = 0; this.level = 1; this.clue({ gap: this.way.gap, tries: this.tries, level: this.tries > 2 ? 3 : 1, why: this.way.why }); }
    // Left alone: a nudge, then the hand shows the first bit. Then it is quiet again.
    if (this.quiet > (stuck ? 9000 : this.tries ? 5200 : 6500) && this.level < 2) {
      this.level = 2; if (stuck || this.tries) this.helped = true;
      this.clue({ gap: this.way.gap || [[0, 0], [1, 0]], tries: this.tries, level: 3, why: this.way.why });
      this.react('reach', 1600);
    }
    if (this.quiet > 26000) { this.quiet = 0; this.level = 1; }
  }

  tickKnot() {
    const k = this.knot, b = this.bear, t = this.clock - k.from, from = [STAND, 0];
    const walk = 620, wind = 1500, fly = 2250;
    if (t < walk) { const u = ease(t / walk); b.moving = true; b.at = [lerp(from[0], k.into[0], u), lerp(0, k.into[1], u)]; }
    else if (t < wind) { b.moving = false; b.at = k.into.slice(); this.react('wow', 100); if (!k.heard) { k.heard = 1; this.play('spring'); } }
    else if (t < fly) {
      const u = (t - wind) / (fly - wind); b.at = [lerp(k.into[0], from[0], u), lerp(k.into[1], 0, u) - .5 * Math.sin(Math.PI * u)];
      b.spin = -Math.PI * 2 * u; if (!b.wig) { b.wig = k.line; this.play('boing'); }
    } else {
      b.spin = 0; b.at = from.slice(); this.react('land', 700); this.setCat('laugh', 2200); this.play('giggle');
      this.sag.vl += .4; this.knot = null; this.since = this.clock;
      this.phase = 'ready'; this.quiet = 0;
      if (this.way.why !== 'blank') { this.retrace(); this.bear.d = 0; this.phase = 'walk'; }
      this.changed();
    }
  }

  finish() { this.fled ||= this.clock; }
  tickGone(t) {
    const b = this.bear;
    if (t < 420) { b.at = [lerp(1, 1.04, t / 420), 0]; this.react('laugh', 100); }
    else { b.at = [1.04 + (t - 420) / 1000 * .55, 0]; b.moving = true; b.d += .01; const foot = Math.floor((t - 420) / 110); if (foot !== b.step) b.step = foot; }
    if (t > (this.calm ? 500 : 1700) && !this.told) { this.told = true; this.done({ lines: this.lines, tries: this.tries, helped: this.helped }); }
  }

  tickFalling(dt) {
    const water = this.surface();
    for (const f of this.falling) {
      if (this.clock < f.at) continue;
      if (!f.wet) {
        f.v += 3.1 * dt / 1000; f.y += f.v * dt / 1000; f.spin = (f.spin || 0) + f.turn * dt / 1000;
        if (f.mid[1] + f.y >= water || this.calm) { f.y = water - f.mid[1]; f.wet = this.clock; this.play('splash'); }
      }
    }
    this.falling = this.falling.filter(f => !f.wet || this.clock - f.wet < 3600);
    for (const d of this.drops) if (this.clock >= d.at) {
      if (!d.wet) { d.v += 3.1 * dt / 1000; d.y += d.v * dt / 1000; if (d.y >= water) { d.y = water; d.wet = this.clock; this.play('bubble'); } }
    }
    this.drops = this.drops.filter(d => !d.wet || this.clock - d.wet < 700);
  }

  // -------------------------------------------------------------------- painting

  /** Where the river's surface is, in gap units, whichever way the iPad is held. */
  surface() { return this.L ? (this.L.H * (this.L.tall ? .8 : .845) - this.L.grass) / this.L.width : .4; }

  /** Her point where it hangs right now. */
  hung(p, side) {
    const x = clamp(p[0], 0, 1);
    let dy = 0;
    if (side === 0) dy = this.sag.left * x * x * 1.5;
    else if (side === 1) dy = this.sag.right * (1 - x) * (1 - x) * 1.5;
    else { const by = this.bear.at[0]; dy = this.sag.mid * Math.sin(Math.PI * x) + this.sag.mid * .8 * Math.exp(-(((x - by) / .13) ** 2)); }
    return [p[0], p[1] + dy];
  }

  ink(ctx, line, map, width, alpha = 1) {
    const pts = line.p.map(map);
    if (!pts.length) return;
    ctx.save(); ctx.globalAlpha *= alpha; ctx.lineCap = ctx.lineJoin = 'round';
    const trail = (dx, dy) => { ctx.beginPath(); ctx.moveTo(pts[0][0] + dx, pts[0][1] + dy); if (pts.length === 1) ctx.lineTo(pts[0][0] + dx + .01, pts[0][1] + dy); for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0] + dx, pts[i][1] + dy, (pts[i][0] + pts[i + 1][0]) / 2 + dx, (pts[i][1] + pts[i + 1][1]) / 2 + dy); if (pts.length > 1) ctx.lineTo(pts.at(-1)[0] + dx, pts.at(-1)[1] + dy); };
    trail(0, width * .1); ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = width * 1.34; ctx.stroke();
    trail(0, 0); ctx.strokeStyle = line.c; ctx.lineWidth = width; ctx.stroke();
    // A little wax shine along the top edge, so it reads as a thing with a top.
    trail(0, -width * .2); ctx.strokeStyle = 'rgba(255,246,222,.5)'; ctx.lineWidth = width * .16; ctx.setLineDash([width * 1.1, width * .8]); ctx.stroke();
    ctx.restore();
  }

  paintBack(ctx) {
    const { L } = this;
    const back = L.tall ? 'gorge-tall' : 'gorge', img = this.images[back] || this.images.lake;
    if (img) { const k = Math.max(L.W / img.width, L.H / img.height); ctx.drawImage(img, (L.W - img.width * k) / 2, L.H - img.height * k, img.width * k, img.height * k); }
    const bank = this.images.bank; if (!bank) return;
    // The painted grass line and lip, measured from the picture itself.
    const top = .178, lip = .775, need = (L.H - L.grass) / (bank.height * (1 - top)), wide = (L.left + L.width * .02) / (bank.width * lip), k = Math.max(need, wide * 1.05);
    for (const flip of [false, true]) {
      ctx.save(); ctx.translate(flip ? L.left + L.width : L.left, L.grass); if (flip) ctx.scale(-1, 1);
      ctx.drawImage(bank, -lip * bank.width * k, -top * bank.height * k, bank.width * k, bank.height * k); ctx.restore();
    }
  }

  figure(name, pose, x, y, size, { flip = false, angle = 0, squash = 0 } = {}) {
    const id = name + '-' + pose, img = this.images[id]; if (!img) return;
    const [u, v] = feet[id] || [.5, .995];
    const ctx = this.ctx; ctx.save(); ctx.translate(x, y); ctx.scale(1 + squash * .5, 1 - squash);
    this.kit.draw(id, 0, 0, img.width * size / 390, img.height * size / 390, angle, u, v, flip); ctx.restore();
  }

  /** Held in his teeth at x, y: it streams behind him in the air and hangs when he sits. */
  blanket(x, y, size, { flip = false, turn = 0 } = {}) {
    const wave = this.calm ? 0 : Math.sin(this.clock / 210) * .05;
    this.kit.draw('blanket', x, y, size, null, turn + wave, .965, .09, flip);
  }

  paint() {
    const { ctx, L, kit, bear: b, cat } = this;
    const page = p => L.toPage(p), water = this.surface();
    // Chellar and the blanket
    const [cx, cy] = page([cat.x, cat.y]), catPose = cat.act && this.clock >= cat.act.from ? cat.act.pose : cat.pose, leaping = catPose === 'leap';
    if (cat.x > -.7 && cat.x < 1.95) {
      if (cat.y > -.02) kit.shadow(cx, cy, L.size * .4, .3);
      const breathe = this.calm ? 0 : Math.sin(this.clock / 420) * .012, shake = catPose === 'laugh' && !this.calm ? Math.sin(this.clock / 55) * .03 : 0;
      this.figure('cat', catPose, cx, cy, L.size * .86, { squash: breathe, angle: shake, flip: !leaping && cat.x > .5 });
      if (cat.blanket && leaping) this.blanket(cx + L.size * .2, cy - L.size * .4, L.size * .92);
      else if (cat.blanket && cat.x > .5) this.blanket(cx - L.size * .12, cy - L.size * .36, L.size * .74, { flip: true, turn: .62 });
      else if (cat.blanket) this.blanket(cx + L.size * .3, cy - L.size * .22, L.size * .7);
    }

    // Her ink: what is holding, what is in her hand, what is falling.
    for (const line of this.lines) this.ink(ctx, line, p => page(line.fresh ? p : this.hung(p, line.side)), L.ink);
    if (this.knot && !b.wig) {
      const t = clamp((this.clock - this.knot.from - 620) / 880), shake = t > 0 ? Math.sin(this.clock / 28) * .012 * (1 + t * 2) : 0;
      const c = this.knot.into; this.ink(ctx, this.knot.line, p => page([lerp(p[0], c[0] + (p[0] - c[0]) * .35, ease(t)) + shake, lerp(p[1], c[1] - .12 + (p[1] - c[1]) * .35, ease(t))]), L.ink * lerp(1, .6, t));
    }
    for (const d of this.drops) if (this.clock >= d.at) { const [x, y] = page([d.x, d.y]); if (!d.wet) { ctx.fillStyle = '#8a6a4c'; ctx.beginPath(); ctx.arc(x, y, L.size * .035, 0, 7); ctx.fill(); } else kit.draw('splash', x, y, L.size * .34 * ease((this.clock - d.wet) / 180), null, 0, .5, .8, false, 1 - (this.clock - d.wet) / 700); }
    for (const f of this.falling) this.paintFall(f, water);

    this.paintBear(page);
    // Before any of this it was on his lap.
    if (this.intro && !cat.blanket) { const [bx, by] = page(b.at); this.blanket(bx + L.size * .42, by - L.size * .3, L.size * .8, { turn: -.1 }); }
    if (this.live) this.ink(ctx, this.live, page, L.ink);
  }

  /** It lands, floats, and the river's fish tries it on. */
  paintFall(f, water) {
    const { ctx, L, kit } = this, wet = f.wet ? this.clock - f.wet : 0, spin = f.spin || 0;
    const c = Math.cos(spin), s = Math.sin(spin), bob = f.wet && !this.calm ? Math.sin(this.clock / 230) * .008 : 0, drift = wet / 1000 * .05;
    const place = p => { const x = p[0] - f.mid[0], y = p[1] - f.mid[1], flat = f.wet ? lerp(1, .3, ease(wet / 500)) : 1; return L.toPage([f.mid[0] + x * c - y * s + drift, f.mid[1] + f.y + (x * s + y * c) * flat + bob]); };
    const [x, y] = L.toPage([f.mid[0] + drift, water]);
    const up = clamp((wet - 900) / 380), down = clamp((wet - 2700) / 420), fish = f.wet && !this.calm ? ease(up) * (1 - ease(down)) : 0;
    this.ink(ctx, f.line, place, L.ink * .8, clamp(1 - (wet - 800) / 260));
    if (f.wet && wet < 620) kit.draw('splash', x, y + L.size * .1, L.size * (.5 + f.size * .9) * ease(wet / 200), null, 0, .5, .82, false, clamp(1.5 - wet / 420));
    if (fish > .01) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, L.W, y + L.size * .08); ctx.clip();
      // Up out of the water to the tail, hat on, looking pleased.
      const s = L.size * 1.15, fy = y + s * (.85 - 1.08 * fish), tilt = -.62 + Math.sin(this.clock / 170) * .07;
      kit.draw('fish', x, fy, s, null, tilt, .5, .5);
      this.wear(f.line, x + s * .17, fy - s * .4, s * .52, .1 + Math.sin(this.clock / 170) * .09);
      ctx.restore();
      kit.draw('splash', x - s * .05, y + L.size * .12, L.size * .8, null, 0, .5, .72, false, .7 * fish);
    }
  }

  /** Something she drew, worn on a head. */
  wear(line, x, y, size, angle = 0) {
    const pts = line.p, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), k = size / Math.max(w, h, .05), mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = Math.max(...ys);
    const c = Math.cos(angle), s = Math.sin(angle);
    this.ink(this.ctx, line, p => { const a = (p[0] - mx) * k, b = (p[1] - my) * k; return [x + a * c - b * s, y + a * s + b * c]; }, Math.max(4, this.L.ink * .34));
  }

  paintBear(page) {
    const { L, kit, bear: b, clock } = this;
    let at = b.at; const onInk = b.d > .02 && ['walk', 'cross', 'ready'].includes(this.phase);
    if (onInk) { const side = this.way.crosses ? 2 : 0; at = [at[0], at[1] + (this.hung([at[0], 0], side)[1])]; }
    if (b.hopFrom) { const u = clamp((clock - b.hop) / 420); at = [lerp(b.hopFrom[0], at[0], u), lerp(b.hopFrom[1], at[1], u) - .16 * Math.sin(Math.PI * u)]; if (u >= 1) b.hopFrom = null; }
    let [x, y] = page(at); if (onInk) y -= L.ink * .5;
    const act = b.act && clock >= b.act.from && !b.moving ? b.act.pose : '';
    const lean = b.path.total ? b.path.lean(b.d) : 0, wiggle = this.calm ? 0 : Math.sin(clock / 380);
    if (Math.abs(b.at[1]) < .02 && (b.at[0] < 0 || b.at[0] > 1)) kit.shadow(x, y, L.size * .42, .34);
    let headY = y - L.size * .98, headX = x, tilt = 0;
    if (b.moving && this.phase !== 'intro') {
      const frame = ((b.step % 8) + 8) % 8, img = this.images['walk' + frame] || this.images.walk0;
      tilt = this.phase === 'gone' ? 0 : b.loop ? lean : clamp(lean, -.5, .5) * .8;
      if (img) kit.draw('walk' + frame, x, y, img.width * L.size / 240, img.height * L.size / 240, tilt, ...soles[frame]);
      headX = x + Math.sin(tilt) * L.size * .86 + L.size * .05; headY = y - Math.cos(tilt) * L.size * .95;
    } else {
      const pose = act || (b.pose === 'nap' ? 'sit' : this.phase === 'ready' ? 'peek' : this.phase === 'walk' ? 'sit' : b.pose);
      if (b.spin) tilt = b.spin; else if (this.phase === 'walk') tilt = wiggle * .035;
      this.figure('bear', pose, x, y, L.size * .98, { angle: tilt, squash: pose === 'land' ? .08 : wiggle * .008 });
      if (b.spin) { headX = x + Math.sin(tilt) * L.size * .8; headY = y - Math.cos(tilt) * L.size * .8; } else { const img = this.images['bear-' + pose]; headX = x + L.size * (pose === 'land' ? 0 : .04); headY = y - (img ? img.height / 390 : 1) * L.size * .9; }
    }
    if (b.wig) this.wear(b.wig, headX, headY + L.size * .2, L.size * .66, tilt + wiggle * .04);
  }
}
