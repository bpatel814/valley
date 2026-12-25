// crawler.js - the caterpillar himself. His head goes where her line goes, and every bit of
// him comes after it along the very same ink, over the top of a loop and down again.
import { picture } from '../along/stage.js';
import { wash } from '../along/puppet.js';

// His head is painted for this garden: head and feelers only, the same size and place in each.
// Middle and half-size of the round of his head, as parts of the picture.
const FACES = {
  idle: ['next/crawl/head-idle', 0.508, 0.555, 0.46, 0.378], happy: ['next/crawl/head-happy', 0.507, 0.554, 0.461, 0.378], nibble: ['next/crawl/head-nibble', 0.508, 0.554, 0.46, 0.378],
  cheer: ['next/crawl/head-cheer', 0.506, 0.554, 0.46, 0.377], sleepy: ['next/crawl/head-sleepy', 0.508, 0.554, 0.46, 0.379],
};
const LINE = '#6a4230', BORN = '#b9e19b';
// Painted, not printed: light from the sky on every bit of him, and a thin warm line round it.
const round = (g, x, y, r) => { const light = g.createRadialGradient(x - r * 0.34, y - r * 0.42, r * 0.05, x - r * 0.1, y - r * 0.1, r * 1.12); light.addColorStop(0, 'rgba(255,253,236,.62)'); light.addColorStop(0.42, 'rgba(255,253,236,0)'); light.addColorStop(0.7, 'rgba(84,52,30,0)'); light.addColorStop(1, 'rgba(84,52,30,.3)'); g.fillStyle = light; g.fill(); };

export class Crawler {
  constructor(land) { this.land = land; this.trail = []; this.h = 0; this.segs = [{ c: BORN, pop: 1 }, { c: BORN, pop: 1 }]; this.face = 'idle'; this.side = 1; this.spin = 0; this.heads = {}; this.held = false; this.alpha = 1; this.quick = 1; }
  async load() { await Promise.all(Object.entries(FACES).map(async ([key, [file, cx, cy, rx, ry]]) => { this.heads[key] = head(await picture(file), cx, cy, rx, ry); })); }
  get R() { return this.land.u * 3.4; }
  get gap() { return this.R * 1.32; }

  // ------------------------------------------------------------- the line under him
  /** x along the garden, y on the path's own scale, w: how far along the way this was. */
  push(x, y, w = null, leg = null) { const p = { x, y, w, leg, s: 0 }, last = this.trail.at(-1); if (last) p.s = last.s + this._d(last, p); this.trail.push(p); return p; }
  _d(a, b) { return Math.hypot((b.x - a.x) * this.land.k, (b.y - a.y) * this.land.ky); }
  get end() { return this.trail.at(-1)?.s || 0; }
  /** The iPad turned: the same line, other lengths. He stays at the same spot of it. */
  measure() { const t = this.trail; if (!t.length) return; const i = this.index(this.h), a = t[i], b = t[i + 1], u = b && b.s > a.s ? (this.h - a.s) / (b.s - a.s) : 0; for (let j = 0; j < t.length; j++) t[j].s = j ? t[j - 1].s + this._d(t[j - 1], t[j]) : 0; this.h = b ? a.s + (b.s - a.s) * u : a.s; }
  index(s) { const t = this.trail; let lo = 0, hi = t.length - 1; if (hi < 0) return 0; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (t[m].s <= s) lo = m; else hi = m - 1; } return lo; }
  spot(s) {
    const t = this.trail, i = this.index(s), a = t[i], b = t[Math.min(t.length - 1, i + 1)], u = b.s > a.s ? Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s))) : 0;
    const p = t[Math.max(0, i - 2)], q = t[Math.min(t.length - 1, i + 3)]; return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, a: Math.atan2((q.y - p.y) * this.land.ky, (q.x - p.x) * this.land.k) };
  }
  /** Nothing further back than he is long is ever needed again. */
  forget() { const keep = this.h - (this.segs.length + 6) * this.gap - 200, i = this.index(keep); if (i > 200) this.trail.splice(0, i); }

  grow(c) { this.segs.push({ c: c ? wash(c) : BORN, pop: 0.2 }); }
  look(face, ms = 0) { this.face = face; this.faceFor = ms; }

  update(dt) {
    if (this.faceFor > 0 && (this.faceFor -= dt) <= 0) this.face = this.rest || 'idle';
    for (const s of this.segs) if (s.pop < 1) s.pop = Math.min(1, s.pop + dt / 380);
    const was = this.h;
    if (!this.held && this.trail.length) { const go = this.end - this.h, v = go < 0 ? 1300 : Math.min(1500, Math.max(this.land.W * 0.2, go * 3)) * this.quick; this.h = go < 0 ? Math.max(this.end, this.h - v * dt / 1000) : Math.min(this.end, this.h + v * dt / 1000); }
    this.pace = (this.pace || 0) * 0.85 + Math.abs(this.h - was) / Math.max(1, dt) * 0.15; this.t = (this.t || 0) + dt * (1 + Math.min(3, this.pace * 4));
    if (Math.abs(this.h - was) > 0.4) { const a = this.spot(this.h).a, to = Math.cos(a) * Math.sign(this.h - was); if (Math.abs(to) > 0.35) this.side += (Math.sign(to) - this.side) * Math.min(1, dt / 130); }
    if (this.spin > 0) this.spin = Math.max(0, this.spin - dt / 900);
  }
  get there() { return Math.abs(this.end - this.h) < 1.5; }
  /** Where his face is, in the garden's own places. */
  where() { const p = this.spot(this.h); return { ...p, up: this.land.up(p.y) + this.R / this.land.u * 1.5 }; }

  draw(g) {
    if (!this.trail.length || this.alpha <= 0) return; const { land } = this, R = this.R, t = this.t || 0; g.save(); g.globalAlpha *= this.alpha; g.lineJoin = 'round';
    const lead = R * 1.5, dizzy = this.spin ? Math.sin(this.spin * 26) * 0.6 * this.spin : 0;
    for (let i = this.segs.length - 1; i >= 0; i--) {
      const s = this.h - lead - i * this.gap; if (s < 0 || (this.hole != null && s > this.hole)) continue; const p = this.spot(s), wag = Math.sin(t / 95 - i * 0.95) * R * Math.min(0.3, 0.05 + this.pace * 0.4), nx = Math.sin(p.a), ny = -Math.cos(p.a), pop = this.segs[i].pop, r = R * (0.92 + 0.08 * Math.sin(i * 2.1)) * (pop < 1 ? pop * (1 + 0.6 * Math.sin(pop * Math.PI)) : 1) * (i > this.segs.length - 3 ? 0.86 : 1);
      const x = land.X(p.x) + nx * (R * 0.72 + wag), y = land.PY(p.y) + ny * (R * 0.72 + wag);
      g.fillStyle = '#7b5140'; g.strokeStyle = LINE; g.lineWidth = Math.max(1.3, R * 0.09);
      for (const f of [-0.42, 0.42]) { const step = Math.sin(t / 80 - i * 0.95 + f * 4) * 0.16; g.beginPath(); g.ellipse(x - nx * r * 0.92 + Math.cos(p.a) * r * (f + step), y - ny * r * 0.92 + Math.sin(p.a) * r * (f + step), r * 0.27, r * 0.24, p.a, 0, 7); g.fill(); g.stroke(); }
      g.lineWidth = Math.max(1.5, R * 0.105); g.fillStyle = this.segs[i].c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); round(g, x, y, r); g.stroke();
      if (this.lit === i) { g.lineWidth = R * 0.2; g.strokeStyle = '#ffd45c'; g.beginPath(); g.arc(x, y, r * 1.24, 0, 7); g.stroke(); }
    }
    const art = this.heads[this.face] || this.heads.idle; if (art && !(this.hole != null && this.h > this.hole + 2)) {
      const p = this.spot(this.h), nx = Math.sin(p.a), ny = -Math.cos(p.a), bob = Math.sin(t / 95) * R * 0.1, hr = R * 1.75 * (this.big || 1), x = land.X(p.x) + nx * R * 1.15, y = land.PY(p.y) + ny * R * 1.15 + bob;
      // He keeps his face up, except that he leans with the line and goes right over in a loop.
      const lean = Math.atan2(Math.sin(p.a), Math.abs(Math.cos(p.a))) * 0.28 * Math.sign(this.side || 1), over = ny > 0.35 ? Math.PI * Math.min(1, (ny - 0.35) / 0.4) : 0;
      this.tip = (this.tip || 0) + (over - (this.tip || 0)) * 0.18; g.save(); g.translate(x, y); g.rotate(lean + this.tip + dizzy + (this.nod || 0)); g.scale(Math.abs(this.side) < 0.25 ? 0.25 * (this.side < 0 ? -1 : 1) : this.side, 1); const k = hr / art.rx; g.drawImage(art.canvas, -art.cx * k, -art.cy * k, art.canvas.width * k, art.canvas.height * k); g.restore();
    }
    g.restore();
  }
}
/** His head, kept small enough to draw every frame. The picture is only his head and feelers: his body is ours to draw. */
function head(img, cx, cy, rx) {
  if (!img) return null; const s = 360 / img.width, w = Math.round(img.width * s), h = Math.round(img.height * s), canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = canvas.getContext('2d');
  g.drawImage(img, 0, 0, w, h); return { canvas, cx: cx * w, cy: cy * h, rx: rx * w };
}
export default Crawler;
