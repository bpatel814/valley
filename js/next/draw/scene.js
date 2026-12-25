// scene.js - what every problem on the way after Chellar shares: Bear, Chellar and his
// blanket, her ink as a painted thing, and what happens to ink that nothing holds. Each
// act (gap.js, rain.js, dark.js) says what holds, what she sees of it, and when it works.
import { readWay } from './way.js';
import { paintKit, clamp, ease, lerp } from '../../world/river-paint.js';
import { feet } from '../../world/river-anchors.js';

export { clamp, ease, lerp };
export const STAND = -.15;                 // where Bear waits, left of the problem
export const PERCH = 1.17;                 // where Chellar waits, past it
export const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const soles = [[.419, .992], [.351, .992], [.343, .992], [.364, .992], [.425, .992], [.343, .992], [.343, .992], [.367, .992]];
export const boxOf = lines => { const all = lines.flatMap(line => line.p), xs = all.map(p => p[0]), ys = all.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

export class WayScene {
  /**
   * images: painted sprites by name · play(name): one sound per decision · clue: the piece
   * still to draw ({ gap, tries, level } or null) · changed(): worth saving · done(result):
   * Bear is through and has gone on after Chellar.
   */
  constructor({ ctx, images, calm = false, lines = [], tries = 0, helped = false, play = () => {}, clue = () => {}, changed = () => {}, crossed = () => {}, done = () => {}, count = () => {}, say = () => {}, level = 0, known = false }) {
    // `hard`: how much more than the first time she is asked for here, 0 to 2. She earns it.
    Object.assign(this, { ctx, images, calm, play, clue, changed, crossed, done, count, say, tries, helped, hard: level, known });
    this.asks = []; this.spoken = []; this.hush = 0;
    this.kit = paintKit(ctx, images);
    this.lines = lines.map((line, i) => ({ ...line, id: i + 1, side: 0 }));   // {c, p: [[x, y]] in the act's own units}
    this.nextId = this.lines.length + 1;
    this.falling = []; this.drops = []; this.live = null;
    this.clock = 0; this.phase = 'intro'; this.since = 0;
    this.wantAt = 0; this.quiet = 0; this.level = 0;
    this.bear = { d: 0, at: [STAND, 0], pose: 'sit', wig: null, hopFrom: null, hop: 0, step: -1, moving: false };
    this.cat = { x: STAND - .02, y: 0, pose: 'crouch' };
  }

  layout(W, H) { this.L = this.place(W, H); }
  get intro() { return this.phase === 'intro'; }
  get over() { return this.phase === 'cross' || this.phase === 'gone'; }
  get busy() { return !!this.live || this.phase === 'gone'; }

  /**
   * Bear speaks at most twice at one problem: one short line each time, never the same one
   * twice, never while her hand is moving. Then he is quiet and leaves her to it.
   */
  tell(key) { if (!key || this.live || this.spoken.length >= 2 || this.spoken.includes(key)) return; this.spoken.push(key); this.say(key); }
  /** What he says about it when he first sees it, and if nothing happens, what he would like. */
  speakUp(dt) {
    if (this.known || this.live || this.phase !== 'ready' || this.tries || this.lines.length) return;
    this.hush += dt; if (this.hush >= 180) this.tell(this.asks[0]); if (this.hush >= 3300) this.tell(this.asks[1]);
  }

  // ---------------------------------------------------------------- her hand

  begin(p, color) {
    if (this.over) return false;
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
    if (!this.lines.length || this.over) return false;
    this.lines.pop(); this.clue(null); this.settle({ undone: true }); this.changed();
    return true;
  }
  /** A tap on someone: they notice. Nothing is judged. */
  poke(p) {
    if (near(p, [this.bear.at[0], this.bear.at[1] - this.L.bear / 2]) < this.L.bear * .7) { this.react('laugh', 900); this.play('giggle'); }
    else if (near(p, [this.cat.x, this.cat.y - this.L.bear / 2]) < this.L.bear * .7) { this.setCat('laugh', 900); this.play('meow'); }
  }

  // ------------------------------------------------------------------ the actors

  react(pose, ms, after = 0) { this.bear.act = { pose, from: this.clock + after, to: this.clock + after + ms }; }
  setCat(pose, ms = 0, after = 0) { this.cat.act = { pose, from: this.clock + after, to: this.clock + after + (ms || 1e9) }; }
  spring(key, speed, want, dt) {
    if (this.calm) { this.sag[key] = want; return; }
    for (let left = dt; left > 0; left -= 8) {
      const h = Math.min(8, left) / 1000;
      this.sag[speed] += ((want - this.sag[key]) * 190 - this.sag[speed] * 7.5) * h;
      this.sag[key] += this.sag[speed] * h;
    }
  }

  /** Bear steps along flat ground at `pace` gaps a second. */
  stride(dt, pace) {
    const b = this.bear; b.moving = true; b.at = [b.at[0] + pace * dt / 1000, b.at[1]];
    const foot = Math.floor(b.at[0] / (this.L.bear * .12));
    if (foot !== b.step) { b.step = foot; if (foot % 4 === 0) this.play('step'); }
  }

  fall(line) {
    const xs = line.p.map(p => p[0]), ys = line.p.map(p => p[1]);
    const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    this.falling.push({ line, mid, at: this.clock + 90, y: 0, v: 0, turn: (line.id % 2 ? 1 : -1) * .5, wet: 0, size: Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), .08) });
  }
  /** Loose ink on solid ground: it drops, flops over and fades. */
  paintLoose(f) {
    const down = f.wet ? this.clock - f.wet : 0, c = Math.cos(f.spin || 0), s = Math.sin(f.spin || 0);
    this.ink(this.ctx, f.line, p => { const x = p[0] - f.mid[0], y = p[1] - f.mid[1], flat = f.wet ? lerp(1, .16, ease(down / 260)) : 1; return this.L.toPage([f.mid[0] + x * c - y * s, f.mid[1] + f.y + (x * s + y * c) * flat]); }, this.L.ink * .9, clamp(1.6 - down / 1500));
  }

  /**
   * A tangle he stepped into: it winds up and sends him home wearing it. `k` is
   * { line, from: clock, into: [x, y], home: [x, y] }. True once he has landed.
   */
  springHome(k) {
    const b = this.bear, t = this.clock - k.from, walk = 620, wind = 1500, fly = 2250;
    if (t < walk) { const u = ease(t / walk); k.start ||= b.at.slice(); b.moving = true; b.at = [lerp(k.start[0], k.into[0], u), lerp(k.start[1], k.into[1], u)]; const foot = Math.floor(t / 70); if (foot !== b.step) b.step = foot; }
    else if (t < wind) { b.moving = false; b.at = k.into.slice(); this.react('wow', 100); if (!k.heard) { k.heard = 1; this.play('spring'); } }
    else if (t < fly) {
      const u = (t - wind) / (fly - wind); b.at = [lerp(k.into[0], k.home[0], u), lerp(k.into[1], k.home[1], u) - .45 * Math.sin(Math.PI * u)];
      b.spin = -Math.PI * 2 * u; if (!b.wig) { b.wig = k.line; this.play('boing'); }
    } else { b.spin = 0; b.moving = false; b.at = k.home.slice(); this.react('land', 700); this.setCat('laugh', 2200); this.play('giggle'); return true; }
    return false;
  }
  paintTangle(k, page) {
    const t = clamp((this.clock - k.from - 620) / 880), shake = t > 0 ? Math.sin(this.clock / 28) * .012 * (1 + t * 2) : 0, c = k.into;
    this.ink(this.ctx, k.line, p => page([lerp(p[0], c[0] + (p[0] - c[0]) * .35, ease(t)) + shake, lerp(p[1], c[1] - .12 + (p[1] - c[1]) * .35, ease(t))]), this.L.ink * lerp(1, .6, t));
  }

  /** Where falling things land, in the act's units. */
  surface() { return 0; }
  tickFalling(dt) {
    const water = this.surface();
    for (const f of this.falling) {
      if (this.clock < f.at) continue;
      if (!f.wet) {
        f.v += 3.1 * dt / 1000; f.y += f.v * dt / 1000; f.spin = (f.spin || 0) + f.turn * dt / 1000;
        if (f.mid[1] + f.y >= water || this.calm) { f.y = water - f.mid[1]; f.wet = this.clock; this.play(this.lands || 'splash'); }
      }
    }
    this.falling = this.falling.filter(f => !f.wet || this.clock - f.wet < 3600);
    for (const d of this.drops) if (this.clock >= d.at) {
      if (!d.wet) { d.v += 3.1 * dt / 1000; d.y += d.v * dt / 1000; if (d.y >= water) { d.y = water; d.wet = this.clock; this.play('bubble'); } }
    }
    this.drops = this.drops.filter(d => !d.wet || this.clock - d.wet < 700);
  }

  update(dt) {
    this.clock += dt;
    if (this.intro) this.tickIntro();
    if (this.wantAt && this.clock >= this.wantAt && !this.live) { this.wantAt = 0; this.settle(); this.changed(); }
    this.step(dt);
    this.tickFalling(dt);
    this.tickHelp(dt); this.speakUp(dt);
    const { cat, bear } = this;
    if (cat.act && this.clock > cat.act.to) cat.act = null;
    if (bear.act && this.clock > bear.act.to) bear.act = null;
  }
  acting() { const act = this.bear.act; return act && this.clock >= act.from && act.to - this.clock > 80; }

  // -------------------------------------------------------------------- painting

  /** A backdrop whose painted ground is this act's ground. `at`: where the ground is in the picture. */
  backdrop(ctx, name, at) {
    const img = this.images[name] || this.images.gorge || this.images['gorge-tall']; if (!img) return;
    const { L } = this, k = Math.max(L.W / img.width, L.H / img.height), top = Math.min(0, Math.max(L.H - img.height * k, L.grass - at * img.height * k));
    ctx.drawImage(img, (L.W - img.width * k) / 2, top, img.width * k, img.height * k);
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
  /** Something she drew, worn on a head. */
  wear(line, x, y, size, angle = 0) {
    const pts = line.p, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), k = size / Math.max(w, h, .05), mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = Math.max(...ys);
    const c = Math.cos(angle), s = Math.sin(angle);
    this.ink(this.ctx, line, p => { const a = (p[0] - mx) * k, b = (p[1] - my) * k; return [x + a * c - b * s, y + a * s + b * c]; }, Math.max(4, this.L.ink * .34));
  }

  /** Is he in his picture, sitting, or on his way? `x, y` is where his feet are on the page. */
  paintCat(page) {
    const { L, kit, cat } = this;
    if (cat.x < -.7 || cat.x > 1.95) return;
    const [cx, cy] = page([cat.x, cat.y]), pose = cat.act && this.clock >= cat.act.from ? cat.act.pose : cat.pose, leaping = pose === 'leap';
    if (cat.y > -.02) kit.shadow(cx, cy, L.size * .4, .3);
    const breathe = this.calm ? 0 : Math.sin(this.clock / 420) * .012, shake = pose === 'laugh' && !this.calm ? Math.sin(this.clock / 55) * .03 : 0;
    this.figure('cat', pose, cx, cy, L.size * .86, { squash: breathe, angle: shake, flip: !leaping && cat.x > .5 });
    if (!cat.blanket) return;
    if (leaping) this.blanket(cx + L.size * .2, cy - L.size * .4, L.size * .92);
    else if (cat.x > .5) this.blanket(cx - L.size * .12, cy - L.size * .36, L.size * .74, { flip: true, turn: .62 });
    else this.blanket(cx + L.size * .3, cy - L.size * .22, L.size * .7);
  }

  /** Bear with his feet at x, y. Returns where the top of his head is. */
  paintFigure(x, y, { walking = false, pose = 'sit', tilt = 0, shadow = true } = {}) {
    const { L, kit, bear: b } = this, wiggle = this.calm ? 0 : Math.sin(this.clock / 380);
    if (shadow) kit.shadow(x, y, L.size * .42, .34);
    let head;
    if (walking) {
      const frame = ((b.step % 8) + 8) % 8, img = this.images['walk' + frame] || this.images.walk0;
      if (img) kit.draw('walk' + frame, x, y, img.width * L.size / 240, img.height * L.size / 240, tilt, ...soles[frame]);
      head = [x + Math.sin(tilt) * L.size * .86 + L.size * .05, y - Math.cos(tilt) * L.size * .95];
    } else {
      this.figure('bear', pose, x, y, L.size * .98, { angle: tilt, squash: pose === 'land' ? .08 : wiggle * .008 });
      const img = this.images['bear-' + pose];
      head = Math.abs(tilt) > .5 ? [x + Math.sin(tilt) * L.size * .8, y - Math.cos(tilt) * L.size * .8] : [x + L.size * (pose === 'land' ? 0 : .04), y - (img ? img.height / 390 : 1) * L.size * .9];
    }
    if (b.wig) this.wear(b.wig, head[0], head[1] + L.size * .12, L.size * .66, tilt + wiggle * .04);
    return head;
  }
}
