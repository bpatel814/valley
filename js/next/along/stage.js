// stage.js - a small painted theatre: a place, some friends, and what she drew.
//
// Everything stands in the view's own terms (x 0..1 across it, y and h in units above the
// ground, 100 units to its shorter side), so turning the iPad or growing from the strip
// beside her page to the whole screen moves nothing out of place.
import { CanvasCare, speck } from '../../world/canvas-care.js';

const STOP = Symbol('stopped');
const E = { out: u => 1 - (1 - u) ** 3, in: u => u ** 3, both: u => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2), line: u => u, back: u => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2, bounce: u => { const n = 7.5625, d = 2.75; return u < 1 / d ? n * u * u : u < 2 / d ? n * (u -= 1.5 / d) * u + 0.75 : u < 2.5 / d ? n * (u -= 2.25 / d) * u + 0.9375 : n * (u -= 2.625 / d) * u + 0.984375; } };
const ART = 'assets/art/final/';
const cache = new Map();
/** One picture by its place under assets/art/final. A missing one never stops the play. */
export function picture(file) {
  if (!cache.has(file)) cache.set(file, (async () => { const img = new Image(); img.src = ART + file + '.webp'; try { await img.decode(); return img; } catch { cache.delete(file); return null; } })());
  return cache.get(file);
}

/** Places: the painted files, and where feet stand (or water lies) in each. */
export const PLACES = Object.freeze({
  rain: { wide: ['next/draw/rain', 0.86], tall: ['next/draw/rain-tall', 0.85] },
  water: { wide: ['next/draw/gorge', 0.76], tall: ['next/draw/gorge-tall', 0.76], at: 0.68 },
  lane: { wide: ['next/shop/lane', 0.85], tall: ['next/shop/lane-tall', 0.84] },
  snow: { wide: ['winter/bridge-snow', 0.88] },
  beach: { wide: ['winter/beach', 0.86] },
});

export class Stage {
  constructor(canvas, { calm = false, play = () => {} } = {}) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.calm = calm; this.play = play;
    this.actors = []; this.bits = []; this.moves = new Set(); this.t = 0; this.W = this.H = 1; this.view = { x: 0, y: 0, w: 1, h: 1 }; this.shake = 0; this.run = 0;
  }

  // ------------------------------------------------------------------ place and size
  /** `view` is where the play happens now. The rest of the place is only seen round it. */
  layout(W, H, view, room = { x: 0, y: 0, w: W, h: H }) {
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    if (this.W !== W || this.H !== H || this.dpr !== dpr) { this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr); this.dpr = dpr; }
    this.W = W; this.H = H; this.view = { ...view }; this.room = { ...room };
    this._fit();
  }
  async place(name) {
    const p = PLACES[name], wide = p.wide && picture(p.wide[0]), tall = p.tall && picture(p.tall[0]);
    this.placeName = name; this.back = { wide: await wide, tall: await tall, at: p }; this._fit();
  }
  _fit() {
    const b = this.back; if (!b || !this.room) return;
    const r = this.room, upright = r.h > r.w * 1.05 && b.tall, img = upright ? b.tall : b.wide || b.tall; if (!img) return;
    const feet = (upright ? b.at.tall : b.at.wide || b.at.tall)[1], k = Math.max(r.w / img.width, r.h / img.height) * 1.001, w = img.width * k, h = img.height * k;
    // Keep the ground in sight: slide the painting, never past its own edges.
    const want = r.y + r.h * (b.at.at || 0.87) - feet * h, y = Math.min(r.y, Math.max(r.y + r.h - h, want));
    this.set = { img, x: r.x + (r.w - w) / 2, y, w, h }; this.ground = y + feet * h;
    this.u = Math.min(this.view.h, this.view.w * 1.08) / 100;
  }
  X(x) { return this.view.x + x * this.view.w; }
  Y(y) { return this.ground - y * this.u; }
  /** From the page to the play: { x, y } the way actors are placed. */
  at(px, py) { return { x: (px - this.view.x) / this.view.w, y: (this.ground - py) / this.u }; }
  /** Units across the view, for spacing friends out. */
  get wide() { return this.view.w / this.u; }

  // ------------------------------------------------------------------ actors
  /** { img | puppet | draw, x, y, h | size, rot, sx, sy, alpha, mirror, z, from } */
  add(actor) { const a = { x: 0.5, y: 0, h: 20, rot: 0, sx: 1, sy: 1, alpha: 1, z: 0, ...actor }; this.actors.push(a); return a; }
  drop(actor) { this.actors = this.actors.filter(a => a !== actor); }
  /** Change what a friend is doing without moving their feet. */
  pose(actor, img, squash = true) { if (!img || actor.img === img) return; actor.img = img; if (squash && !this.calm) void this.to(actor, { sx: actor.sx, sy: actor.sy }, 220, 'out', { sx: actor.sx * 1.08, sy: actor.sy * 0.92 }).catch(() => {}); }
  boxOf(a) {
    const u = this.u, h = a.h * u;
    if (a.puppet) { const k = a.size * u / 100, b = a.puppet.box, o = a.puppet.spot(a.from); return { x: this.X(a.x) + (b.x - 6 - o.x) * k, y: this.Y(a.y) + (b.y - 6 - o.y) * k, w: (b.w + 12) * k, h: (b.h + 14) * k }; }
    const w = a.img ? h * a.img.width / a.img.height : h; return { x: this.X(a.x) - w / 2, y: this.Y(a.y) - h, w, h };
  }
  hit(a, px, py, room = 14) { const b = this.boxOf(a); return px > b.x - room && px < b.x + b.w + room && py > b.y - room && py < b.y + b.h + room; }

  // ------------------------------------------------------------------ time
  /** Everything a script waits for ends quietly when the scene is over. */
  _hold(step) { const run = this.run; const p = new Promise((done, fail) => { const m = { step, done, fail, run }; this.moves.add(m); }); p.catch(() => {}); return p; }   // a move nobody waits for may stop quietly too
  wait(ms) { let left = ms; return this._hold(dt => (left -= dt) <= 0); }
  until(test, ms = Infinity) { let left = ms; return this._hold(dt => test() || (left -= dt) <= 0); }
  to(actor, end, ms = 400, ease = 'both', start = null) {
    const keys = Object.keys(end), a = {}; for (const k of keys) { a[k] = start?.[k] ?? actor[k] ?? 0; if (start) actor[k] = a[k]; }
    if (this.calm) ms = Math.min(ms, 260);
    let t = 0; return this._hold(dt => { t += dt; const u = Math.min(1, t / ms), v = E[ease](u); for (const k of keys) actor[k] = a[k] + (end[k] - a[k]) * v; return u >= 1; });
  }
  /** Hop from here to there. */
  hop(actor, end = {}, { ms = 460, high = 12 } = {}) {
    const x = actor.x, y = actor.y, ex = end.x ?? x, ey = end.y ?? y; let t = 0;
    return this._hold(dt => { t += dt; const u = Math.min(1, t / ms); actor.x = x + (ex - x) * u; actor.y = y + (ey - y) * u + (this.calm ? 0.35 : 1) * high * 4 * u * (1 - u); return u >= 1; });
  }
  /** Walk with small steps: a teddy's bounce, a grandfather's waddle. */
  async walk(actor, x, { ms = 900, bob = 2.2 } = {}) {
    const from = actor.x, y = actor.y, r = actor.rot; let t = 0; if (Math.abs(x - from) > 0.01 && actor.turns !== false) actor.mirror = actor.faces === 'left' ? x > from : x < from;
    await this._hold(dt => { t += dt; const u = Math.min(1, t / ms), s = Math.sin(t / 95); actor.x = from + (x - from) * u; actor.y = y + (this.calm ? 0 : Math.abs(s) * bob); actor.rot = r + (this.calm ? 0 : s * 0.045); return u >= 1; });
    actor.y = y; actor.rot = r;
  }
  script(work) { return Promise.resolve().then(work).catch(error => { if (error !== STOP) console.error('[along]', error); return STOP; }); }
  /** End every script of this scene. */
  clear() { this.run++; const held = [...this.moves]; this.moves.clear(); for (const m of held) m.fail(STOP); this.actors = []; this.bits = []; this.shake = 0; this.dim = 0; this.tick = this.behind = this.before = null; }

  // ------------------------------------------------------------------ small stuff
  /** A burst of something: { n, color | img, size, up, out, fall, life } at a place. */
  burst(x, y, { n = 10, colors = ['#ffd45c', '#fff6d8', '#ff9fb2'], size = 1.6, up = 34, out = 26, fall = 60, life = 700, shape = 'dot', img = null } = {}) {
    if (this.calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) this.bits.push({ x, y, vx: (Math.random() - 0.5) * 2 * out, vy: up * (0.35 + Math.random() * 0.75), fall, t: 0, life: life * (0.7 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.8), c: colors[i % colors.length], shape, img, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 8 });
  }
  splash(x, y = 0, big = 1, sound = big > 1.3 ? 'pond_swim' : 'pond_lip') { this.play(sound); this.burst(x, y, { n: Math.round(14 * big), colors: ['#ffffff', '#bfe9f5', '#7fcfe6'], size: 1.7 * big, up: 38 * big, out: 24 * big, fall: 95, life: 780 }); }
  snow(x, y = 0, big = 1) { this.burst(x, y, { n: Math.round(16 * big), colors: ['#ffffff', '#eef6ff', '#dbe9fb'], size: 2.4 * big, up: 26 * big, out: 30 * big, fall: 60, life: 760 }); }
  stars(x, y, n = 9) { this.burst(x, y, { n, shape: 'star', size: 2.1, up: 30, out: 24, fall: 36, life: 850 }); }

  // ------------------------------------------------------------------ a frame
  frame(dt) {
    dt = Math.min(50, dt); this.t += dt;
    for (const m of [...this.moves]) { let over = false; try { over = m.step(dt); } catch (error) { this.moves.delete(m); m.fail(error); continue; } if (over) { this.moves.delete(m); m.done(); } }
    this.tick?.(dt);
    for (const b of this.bits) { b.t += dt; b.x += b.vx * dt / 1000 / this.wide; b.y += b.vy * dt / 1000; b.vy -= b.fall * dt / 1000; b.rot += b.spin * dt / 1000; }
    this.bits = this.bits.filter(b => b.t < b.life);
    this.shake = Math.max(0, this.shake - dt / 260);
    this.paint();
  }
  paint() {
    const g = this.ctx; if (!g || !this.set) return;
    (this.care ||= new CanvasCare(this.canvas)).check(this.t);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.globalAlpha = 1;
    if (this.shake && !this.calm) g.translate(Math.sin(this.t / 21) * this.shake * 7, Math.cos(this.t / 17) * this.shake * 5);
    this.paintPlace(g);
    this.behind?.(g);
    for (const a of [...this.actors].sort((p, q) => p.z - q.z)) if (!a.back) this.show(g, a);
    this.before?.(g);
    for (const b of this.bits) {
      g.save(); g.globalAlpha = Math.min(1, 2.4 * (1 - b.t / b.life)); g.translate(this.X(b.x), this.Y(b.y)); g.rotate(b.rot); const r = b.size * this.u; g.fillStyle = b.c;
      if (b.img) { const h = r * 2.4, w = h * b.img.width / b.img.height; g.drawImage(b.img, -w / 2, -h / 2, w, h); }
      else if (b.shape === 'heart') { g.rotate(-b.rot + Math.sin(b.t / 160) * 0.2); g.beginPath(); g.moveTo(0, r); g.bezierCurveTo(-r * 1.9, -r * 0.2, -r * 0.9, -r * 1.5, 0, -r * 0.5); g.bezierCurveTo(r * 0.9, -r * 1.5, r * 1.9, -r * 0.2, 0, r); g.fill(); g.strokeStyle = '#4a3b34'; g.lineWidth = Math.max(1, r * 0.14); g.stroke(); }
      else if (b.shape === 'star') { g.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.45 : r, w = i * Math.PI / 5; g.lineTo(Math.cos(w) * q, Math.sin(w) * q); } g.closePath(); g.fill(); g.strokeStyle = '#4a3b34'; g.lineWidth = Math.max(1, r * 0.16); g.stroke(); }
      else if (b.shape === 'crumb') { g.fillRect(-r * 0.7, -r * 0.5, r * 1.4, r); } else { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }
      g.restore();
    }
  }
  paintPlace(g) {
    g.drawImage(this.set.img, this.set.x, this.set.y, this.set.w, this.set.h);
    const foot = this.set.y + this.set.h; if (foot < this.H) g.drawImage(this.set.img, 0, this.set.img.height - 5, this.set.img.width, 4, this.set.x, foot - 1, this.set.w, this.H - foot + 2);
  }
  show(g, a) {
    if (a.alpha <= 0) return; if (a.raw) { a.draw(g); return; }
    const x = this.X(a.x), y = this.Y(a.y);
    if (a.shadow && a.y < 40) { g.save(); g.globalAlpha = 0.16 * a.alpha * (1 - a.y / 40); g.fillStyle = '#4b3560'; g.beginPath(); g.ellipse(x, this.Y(0) + 1, a.shadow * this.u * (1 - a.y / 120), a.shadow * this.u * 0.2, 0, 0, 7); g.fill(); g.restore(); }
    if (!a.puppet && speck(g, a.sx, a.sy)) return;
    if (a.puppet) { a.puppet.draw(g, x, y, a.size * this.u, { rot: a.rot, sx: a.sx, sy: a.sy, alpha: a.alpha, pose: a.pose || {}, from: a.from || 'base', mirror: !!a.mirror, only: a.only }); return; }
    g.save(); g.globalAlpha = a.alpha; g.translate(x, y); g.rotate(a.rot); g.scale(a.sx * (a.mirror ? -1 : 1), a.sy);
    if (a.draw) a.draw(g, this.u, a);
    else if (a.img) { const h = a.h * this.u, w = h * a.img.width / a.img.height; g.drawImage(a.img, -w / 2, a.from === 'middle' ? -h / 2 : -h, w, h); }
    g.restore();
  }
}
export { STOP };
export default Stage;
