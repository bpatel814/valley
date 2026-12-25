// Fireworks in the shape of what she drew. Every spark starts in the middle, flies to its
// own place on one of her lines, hangs there so everybody can see what it is, then falls.
const TAU = Math.PI * 2;
/** Her crayon, lit up: dark brown on paper is no use against a night sky. */
export function glow(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo;
  const h = !d ? 40 : (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return d < .12 ? 'hsl(44 100% 74%)' : `hsl(${Math.round(h)} 100% 64%)`;
}
/** Points spread evenly along all her lines, on a page centred on 0, longest side 1. Far
 * enough apart that each is its own spark and her colours do not burn out to white. Pure. */
export function starsOf(lines, most = 300) {
  const all = lines.flatMap(l => l.p); if (!all.length) return [];
  const xs = all.map(q => q[0]), ys = all.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = 1 / Math.max(20, x1 - x0, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const long = lines.reduce((n, l) => n + l.p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - l.p[i - 1][0], q[1] - l.p[i - 1][1]) : 0, 0), 0), step = Math.max(.028 / k, long / most), out = [];
  for (const { c, p } of lines) {
    const colour = glow(c); let left = 0; out.push({ x: (p[0][0] - cx) * k, y: (p[0][1] - cy) * k, c: colour });
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1], [bx, by] = p[i], d = Math.hypot(bx - ax, by - ay); let at = step - left;
      for (; at <= d; at += step) out.push({ x: (ax + (bx - ax) * at / d - cx) * k, y: (ay + (by - ay) * at / d - cy) * k, c: colour });
      left = d - (at - step);
    }
  }
  return out;
}

export class Sparks {
  constructor(canvas, { calm = false } = {}) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.calm = calm; this.shows = []; this.dots = new Map(); this.raf = 0; this.fit(); this.watch = new ResizeObserver(() => this.fit()); this.watch.observe(canvas); }
  fit() { const r = Math.min(2, devicePixelRatio || 1), w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return; this.w = w; this.h = h; this.canvas.width = Math.round(w * r); this.canvas.height = Math.round(h * r); this.ctx?.setTransform(r, 0, 0, r, 0, 0); }
  dot(c) {
    if (!this.dots.has(c)) { const d = Object.assign(document.createElement('canvas'), { width: 48, height: 48 }), g = d.getContext('2d'), f = g.createRadialGradient(24, 24, 0, 24, 24, 24); f.addColorStop(0, '#fff'); f.addColorStop(.1, '#fff'); f.addColorStop(.24, c); f.addColorStop(.5, c.replace(')', ' / .34)')); f.addColorStop(1, c.replace(')', ' / 0)')); g.fillStyle = f; g.fillRect(0, 0, 48, 48); this.dots.set(c, d); }
    return this.dots.get(c);
  }
  /** Her lines, `size` pixels across, opening at (x, y). Never more than five skies at once. */
  burst(lines, { x, y, size, hang = 1500, most = 300 } = {}) {
    const stars = starsOf(lines, most); if (!stars.length) return;
    if (this.shows.length >= 5) this.shows.shift();
    this.shows.push({ x, y, size, hang, t: 0, big: Math.max(10, Math.min(30, size * .07)), stars: stars.map(s => ({ ...s, late: Math.random() * 120, fall: .5 + Math.random(), side: Math.random() - .5, wink: Math.random() * TAU })) });
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.tick(t)); }
  }
  tick(now) {
    const dt = Math.min(50, now - this.last); this.last = now; const g = this.ctx; if (!g) return;
    g.clearRect(0, 0, this.w, this.h); g.globalCompositeOperation = 'lighter';
    for (const s of this.shows) {
      s.t += dt; const open = this.calm ? 1 : 620;
      for (const p of s.stars) {
        const t = s.t - (this.calm ? 0 : p.late); if (t < 0) continue;
        const u = Math.min(1, t / open), out = 1 - (1 - u) ** 3, down = Math.max(0, t - open - s.hang) / 1000, fade = Math.max(0, 1 - down / 1.25);
        if (!fade) continue;
        const x = s.x + p.x * s.size * out + p.side * down * 46, y = s.y + p.y * s.size * out + (this.calm ? 0 : p.fall * down * down * 170), z = s.big * (u < 1 ? 1.25 - u * .25 : .86 + .22 * Math.sin(p.wink + t / 95)) * (.45 + .55 * fade);
        g.globalAlpha = fade; g.drawImage(this.dot(p.c), x - z / 2, y - z / 2, z, z);
      }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    this.shows = this.shows.filter(s => s.t < (this.calm ? 0 : 740) + s.hang + 1300);
    this.raf = this.shows.length ? requestAnimationFrame(t => this.tick(t)) : 0; if (!this.raf) g.clearRect(0, 0, this.w, this.h);
  }
  destroy() { cancelAnimationFrame(this.raf); this.raf = 0; this.shows = []; this.watch.disconnect(); }
}
export default Sparks;
