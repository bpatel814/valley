// scene.js - what every problem on the way after Chellar shares: Bear, Chellar and his
// blanket, her ink as a painted thing, and what happens to ink that nothing holds. Each
// act (gap.js, rain.js, dark.js) says what holds, what she sees of it, and when it works.
import { readWay } from './way.js';
import { paintKit, clamp, ease, lerp } from '../../world/river-paint.js';
import { feet } from '../../world/river-anchors.js';

export { clamp, ease, lerp };
export const STAND = -.15;                 // where Bear waits, left of the problem
export const PERCH = 1.17;                 // where Chellar waits, past it
export const WOOL = 6;                     // threads to a ball, and a ball to a cap
const CUT_WAIT = 4000;                     // a line something else ended: how long she has to go on with it
export const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const soles = [[.419, .992], [.351, .992], [.343, .992], [.364, .992], [.425, .992], [.343, .992], [.343, .992], [.367, .992]];
/** The top of each head between the ears, as a share of its picture, and how it is held. */
const HEADS = { walk: [.54, .06, 0],
  'bear-sit': [.46, .1, -.2], 'bear-crouch': [.58, .09, 0], 'bear-leap': [.46, .1, -.24], 'bear-land': [.43, .12, -.15], 'bear-wow': [.45, .09, -.2], 'bear-laugh': [.37, .09, -.2], 'bear-reach': [.41, .09, -.2], 'bear-peek': [.44, .1, -.2], 'bear-hug': [.41, .11, -.18],
  'cat-sit': [.4, .21, -.28], 'cat-crouch': [.58, .37, -.1], 'cat-leap': [.58, .23, -.24], 'cat-land': [.58, .42, -.15], 'cat-wow': [.42, .17, -.24], 'cat-laugh': [.3, .19, -.28], 'cat-reach': [.37, .18, -.28], 'cat-peek': [.39, .18, -.28], 'cat-hug': [.33, .21, -.3] };
export const boxOf = lines => { const all = lines.flatMap(line => line.p), xs = all.map(p => p[0]), ys = all.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

/** After a miss nothing points for this long. Any help that shows the way is saved as help. */
export const THINK = 12000;

export class WayScene {
  /**
   * images: painted sprites by name · play(name): one sound per decision · clue: the piece
   * still to draw ({ gap, tries, level } or null) · changed(): worth saving · done(result):
   * Bear is through and has gone on after Chellar.
   */
  constructor({ ctx, images, calm = false, lines = [], tries = 0, helped = false, play = () => {}, clue = () => {}, changed = () => {}, crossed = () => {}, done = () => {}, count = () => {}, say = () => {}, onward = () => {}, level = 0, known = false, wool = 0 }) {
    // `hard`: how much more than the first time she is asked for here, 0 to 2. She earns it.
    Object.assign(this, { ctx, images, calm, play, clue, changed, crossed, done, count, say, onward, tries, helped, hard: level, known, wool });
    // Every ball of wool Bear winds becomes a cap: his first, then Chellar's, then their friends'.
    this.caps = Math.floor(wool / WOOL);
    this.asks = []; this.spoken = []; this.hush = 0;
    this.kit = paintKit(ctx, images);
    this.lines = lines.map((line, i) => ({ ...line, id: i + 1, side: 0 }));   // {c, p: [[x, y]] in the act's own units}
    this.nextId = this.lines.length + 1;
    this.falling = []; this.drops = []; this.live = null;
    this.clock = 0; this.phase = 'intro'; this.since = 0;
    this.wantAt = 0; this.pointAt = 0; this.quiet = 0; this.level = 0;
    this.bear = { d: 0, at: [STAND, 0], pose: 'sit', wig: null, hopFrom: null, hop: 0, step: -1, moving: false };
    this.cat = { x: STAND - .02, y: 0, pose: 'crouch' };
  }

  layout(W, H) { this.L = this.place(W, H); }
  get intro() { return this.phase === 'intro'; }
  get over() { return ['cross', 'gone', 'peek'].includes(this.phase); }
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

  // A guide counts even on a first visit. Save as soon as it appears, before the next stroke.
  showClue(detail) {
    if (!this.helped) { this.helped = true; this.changed(); }
    this.clue(detail);
  }

  // ---------------------------------------------------------------- her hand

  begin(p, color) {
    if (this.phase === 'peek') { this.tapPeek(p); return false; }
    if (this.over) return false;
    if (this.intro) this.skipIntro();
    this.wantAt = 0; this.pointAt = 0; this.quiet = 0; this.level = 0; this.clue(null);
    if (this.cat.act?.pose === 'laugh') this.cat.act = null;
    this.live = { c: color, p: [p], id: this.nextId++, side: 0 };
    return true;
  }
  extend(p) {
    const line = this.live;
    if (!line || near(line.p.at(-1), p) < .0045) return;
    line.p.push(p);
  }
  /**
   * Lifted: the line becomes a thing. Bear gives her a breath to go on before he tries. When
   * something else ended it for her (a notice, a grown-up's swipe, the iPad put down) it may be
   * half a line, so he waits longer: she can go on from where it stopped.
   */
  lift(discarded = false, cut = false) {
    const line = this.live; this.live = null;
    if (!line || discarded) return;
    const kind = readWay([line.p]).kinds[0];
    if (kind === 'tap') { this.poke(line.p[0]); return; }
    line.fresh = true;                 // hers exactly as drawn until Bear tries it
    this.lines.push(line);
    this.since = this.clock; this.wantAt = this.clock + (cut ? CUT_WAIT : this.calm ? 250 : 420);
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

  /** She knows this place: no theft again, he is over there already, laughing about it. */
  greet() { if (!this.known || !this.intro) return; this.skipIntro(); if (this.tries || this.lines.length) return; this.setCat('laugh', 1300, 250); this.play('meow'); }

  // ------------------------------------------------------------- it worked, and what then

  /** Light runs along everything she drew, and Bear turns round to her: she did that. */
  cheer() { if (this.glint) return; this.glint = this.clock; this.play('twinkle'); }
  /** Bear waving at her, for as long as this is called. */
  wave() { const b = this.bear; b.moving = false; b.back = true; b.act = { pose: 'reach', from: this.clock, to: this.clock + 60 }; b.waving = true; }
  paintGlint(line, map) {
    if (!this.glint || this.calm) return; const u = (this.clock - this.glint) / 1250; if (u > 1.3 || line.p.length < 2) return;
    const pts = line.p.map(map), at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + near(pts[i], pts[i - 1])); const total = at.at(-1) || 1, { ctx, L } = this;
    ctx.save(); ctx.fillStyle = '#fffbe2'; ctx.shadowColor = 'rgba(255,214,110,.95)'; ctx.shadowBlur = L.ink * .8;
    for (let k = 0; k < 6; k++) {
      const v = u - k * .055; if (v < 0 || v > 1) continue; let i = 1; while (i < at.length - 1 && at[i] < v * total) i++;
      const t = (v * total - at[i - 1]) / ((at[i] - at[i - 1]) || 1), x = lerp(pts[i - 1][0], pts[i][0], t), y = lerp(pts[i - 1][1], pts[i][1], t), r = L.ink * (1.25 - k * .17) * (.8 + .2 * Math.sin(this.clock / 45 + k));
      ctx.beginPath(); for (let n = 0; n < 8; n++) { const a = n * Math.PI / 4 + this.clock / 600, q = n % 2 ? r * .34 : r; ctx.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  /**
   * The problem is behind them. What she drew is safe now; Bear winds the thread Chellar left,
   * and Chellar puts his head back in with the blanket. Tapping him is the way on. Nobody
   * hurries her: he waits a good while, and then Bear goes after him by himself.
   */
  rest(result) {
    if (this.told) return; this.told = true; this.phase = 'peek'; this.since = this.clock; this.off_ = 0; this.bear.moving = false; this.bear.back = false; this.bear.waving = false; this.bear.act = null; this.clue(null); this.done(result);
  }
  tickPeek(dt) {
    const t = this.clock - this.since, b = this.bear, quick = this.calm ? .35 : 1;
    if (t > 350 * quick && !this.wound) { this.wound = this.clock; this.play('place'); }
    if (t > 900 * quick && !this.peeked) { this.peeked = this.clock; this.play('meow'); this.react('wow', 900, 150); }
    if (this.peeked && !this.leaving && !this.acting() && (t % 5200) > 3000 && (t % 5200) < 4100) this.react('reach', 60);
    if (this.peeked && !this.leaving && t > 14000) this.goAfter();
    if (this.leaving) { const u = this.clock - this.leaving; if (u > 200) this.bearOff(dt); if (u > (this.calm ? 250 : 950) && !this.went) { this.went = true; this.onward(); } }
  }
  /** What goes on by itself while they wait: rain, wind. */
  ambient() {}
  /** Off to the right after him. An act where he is not on his feet says how he goes. */
  bearOff(dt) { this.stride(dt, 1.05); }
  goAfter() { if (this.leaving || !this.peeked) return; this.leaving = this.clock; this.bear.act = null; this.play('whoosh'); this.setCat('leap', 900); }
  peekAt() { const { L } = this, high = this.peekY || 0; return [L.W - L.size * .1, L.toPage([0, high])[1]]; }
  tapPeek(p) {
    if (!this.peeked) return; const [x, y] = this.L.toPage(p), [cx, cy] = this.peekAt(), s = this.L.size;
    if (x > cx - s * 1.5 && Math.abs(y - (cy - s * .45)) < s * 1.5) this.goAfter(); else { this.nod = this.clock; this.play('meow'); }
  }
  paintPeek() {
    if (this.phase !== 'peek') return; const { L, kit } = this, [x, y] = this.peekAt(), s = L.size;
    // The ball he winds: one thread bigger every time.
    const n = this.wool % WOOL, in_ = this.wound ? ease(clamp((this.clock - this.wound) / 420)) : 0, [bx, by] = L.toPage(this.woolAt?.() || [this.bear.at[0], this.bear.at[1]]), r = s * (.2 + .055 * lerp(n, n + 1, in_)) * (1 + .22 * Math.sin(Math.PI * in_));
    if (this.wound && !this.leaving) { kit.draw('wool', bx - s * .62, by, r * 2.6, null, 0, .36, .95); }
    else if (!this.leaving) { const u = clamp((this.clock - this.since) / 350); kit.draw('tuft', lerp(bx + s * .7, bx - s * .62, u), by - s * .3 * Math.sin(Math.PI * u), s * .3, null, u * 4, .5, .9); }
    if (!this.peeked) return;
    const inn = this.leaving ? 1 - ease(clamp((this.clock - this.leaving) / 260)) : ease(clamp((this.clock - this.peeked) / 380)), hop = this.nod && this.clock - this.nod < 420 ? Math.sin(Math.PI * (this.clock - this.nod) / 420) * s * .2 : 0, sway = this.calm ? 0 : Math.sin(this.clock / 300) * .035, cx = x + (1 - inn) * s * 1.3;
    const pose = this.calm || ((this.clock - this.peeked) % 2600) < 1700 ? 'peek' : 'laugh';
    this.figure('cat', pose, cx, y - hop, s * .9, { flip: true, angle: sway }); this.blanket(cx - s * .12, y - s * .4 - hop, s * .56, { turn: -.75 + sway * 2 });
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
    } else { b.spin = 0; b.moving = false; b.at = k.home.slice(); this.react('land', 700); this.setCat('wow', 2200); return true; }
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
        if (f.mid[1] + f.y >= water || this.calm) { f.y = water - f.mid[1]; f.wet = this.clock; this.play(this.lands || 'splash'); this.landed?.(f); }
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
    this.bear.back = this.bear.waving = false;
    if (this.phase === 'peek') { this.tickPeek(dt); this.ambient(dt); this.tickFalling(dt); return; }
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
    this.kit.draw(id, 0, 0, img.width * size / 390, img.height * size / 390, angle, u, v, flip);
    if (HEADS[id] && (name === 'bear' ? this.caps > 0 && !this.bear.wig : this.caps > 1)) this.cap(img, HEADS[id], [u, v], 0, 0, size / 390, angle, flip);
    ctx.restore();
  }
  /** The cap Ba knitted, on whichever head, however it is held. */
  cap(img, [u, v, lean], foot, x, y, k, angle, flip) {
    const way = flip ? -1 : 1, dx = (u - foot[0]) * img.width * k * way, dy = (v - foot[1]) * img.height * k, c = Math.cos(angle), s = Math.sin(angle);
    this.kit.draw('cap', x + dx * c - dy * s, y + dx * s + dy * c, 390 * k * (img.width < 200 ? .28 : .4), null, angle + lean * way, .5, .84, flip);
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
    if (cat.x < -1.6) return;
    const [cx, cy] = page([cat.x, cat.y]), pose = cat.act && this.clock >= cat.act.from ? cat.act.pose : cat.pose, leaping = pose === 'leap'; if (cx < -L.size || cx > L.W + L.size) return;
    if (cat.y > -.02) kit.shadow(cx, cy, L.size * .4, .3);
    const breathe = this.calm ? 0 : Math.sin(this.clock / 420) * .012, shake = pose === 'laugh' && !this.calm ? Math.sin(this.clock / 55) * .03 : 0;
    this.figure('cat', pose, cx, cy, L.size * .86, { squash: breathe, angle: shake, flip: !leaping && cat.x > .5 });
    if (!cat.blanket) return;
    if (leaping) this.blanket(cx + L.size * .2, cy - L.size * .4, L.size * .92);
    else if (cat.x > .5) this.blanket(cx - L.size * .12, cy - L.size * .36, L.size * .74, { flip: true, turn: .62 });
    else this.blanket(cx + L.size * .3, cy - L.size * .22, L.size * .7);
  }

  /** Bear with his feet at x, y. Returns where the top of his head is. */
  paintFigure(x, y, { walking = false, pose = 'sit', tilt = 0, shadow = true, flip = !!this.bear.back } = {}) {
    const { L, kit, bear: b } = this, wiggle = this.calm ? 0 : Math.sin(this.clock / 380);
    if (shadow) kit.shadow(x, y, L.size * .42, .34);
    let head;
    if (walking) {
      const frame = ((b.step % 8) + 8) % 8, img = this.images['walk' + frame] || this.images.walk0;
      if (img) { kit.draw('walk' + frame, x, y, img.width * L.size / 240, img.height * L.size / 240, tilt, ...soles[frame]); if (this.caps > 0 && !b.wig) this.cap(img, HEADS.walk, soles[frame], x, y, L.size / 240, tilt, false); }
      head = [x + Math.sin(tilt) * L.size * .86 + L.size * .05, y - Math.cos(tilt) * L.size * .95];
    } else {
      if (b.waving && !this.calm) tilt += Math.sin(this.clock / 105) * .11;
      this.figure('bear', pose, x, y, L.size * .98, { angle: tilt, squash: pose === 'land' ? .08 : wiggle * .008, flip });
      const img = this.images['bear-' + pose];
      head = Math.abs(tilt) > .5 ? [x + Math.sin(tilt) * L.size * .8, y - Math.cos(tilt) * L.size * .8] : [x + L.size * (pose === 'land' ? 0 : .04), y - (img ? img.height / 390 : 1) * L.size * .9];
    }
    if (b.wig) this.wear(b.wig, head[0], head[1] + L.size * .12, L.size * .66, tilt + wiggle * .04);
    return head;
  }
}
