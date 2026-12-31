// stage.js - what every story stands on: one canvas, one hand, one clock. A story says what
// is there and what her hand does; the stage paints, times and cleans up.
// Space: 1 = the short side of the screen, y down. The same story fits both ways round.
import sfx from '../../audio/sfx.js';
import speech, { hasLocalLine } from '../../audio/speech.js';
import { CanvasCare, speck } from '../../world/canvas-care.js';
import { PenInput } from '../../engine/pen.js';
import settings from '../../state/settings.js';
import { BUNDLED, countKey } from './counting.js';
import { soundFor } from '../stand-in.js';
import session from '../../state/session.js';
import bus from '../../world/bus.js';

export const TAU = Math.PI * 2, A = 'assets/art/final/';
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t)), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const pop = t => t >= 1 ? 1 : t <= 0 ? 0 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
export const INKS = Object.freeze(['#e2463f', '#2f7fd0', '#2f9e62', '#f0a52c', '#8a4fd0']);
export const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const box = new Map();
/** A painting, once. Missing ones are null and simply not drawn. */
export function picture(file) {
  if (!box.has(file)) box.set(file, (async () => { const img = new Image(); img.src = A + file + '.webp'; try { await img.decode(); return img; } catch { box.delete(file); return null; } })());
  return box.get(file);
}
/** Paintings are big. Nothing is held on to once nobody is showing it. */
export const forget = () => box.clear();
export async function pictures(files) { const out = {}; await Promise.all(Object.entries(files).map(async ([key, file]) => { out[key] = await picture(file); })); return out; }

/** Which of ten to twenty the family has recorded in English. */
async function englishTens() {
  const set = new Set();
  await Promise.all(Array.from({ length: 20 - BUNDLED }, async (_, i) => {
    const n = BUNDLED + i + 1;
    if (await hasLocalLine('mkt_count_' + n)) set.add(n);
  }));
  return set;
}
const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });

/** Painting helpers over one 2d context, in story units. */
const FLECKS = [[.27, .1, .13, [0, .8, 0, 2.3, 0, .35, 0, 1.6]], [-.1, .28, .1, [0, 1.1, 0, .3, 0, 2.7, 0, .7]], [-.28, -.11, .14, [0, 3.1, 0, .5, 0, 1.4]], [.12, -.27, .09, [0, .45, 0, 1.9, 0, .6, 0, 2.6]], [0, 0, .11, [0, 1.7, 0, 3.3, 0, .9]]];
export class Brush {
  constructor(ctx, images, S = 1) { Object.assign(this, { ctx, images, S }); }
  cover(key, W, H, foot = .5) { const img = this.images[key]; if (!img) return; const k = Math.max(W / img.width, H / img.height); this.ctx.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) * foot, img.width * k, img.height * k); }
  /** A painting pinned at (u, v) of itself to a point. */
  put(key, x, y, { w = 0, h = 0, u = .5, v = 1, flip = false, angle = 0, sx = 1, sy = 1, alpha = 1, shade = 0 } = {}) {
    const img = typeof key === 'string' ? this.images[key] : key; if (!img || alpha <= 0) return null;
    const { ctx, S } = this, W = (w || h * img.width / img.height) * S, H = (h || w * img.height / img.width) * S;
    ctx.save(); ctx.translate(x * S, y * S);
    if (shade) { ctx.save(); ctx.scale(1, .18); ctx.fillStyle = 'rgba(52,32,26,.26)'; ctx.beginPath(); ctx.arc(0, 0, W * shade, 0, TAU); ctx.fill(); ctx.restore(); }
    const kx = (flip ? -1 : 1) * sx * W / img.width, ky = sy * H / img.height;
    if (!speck(ctx, kx, ky)) { if (angle) ctx.rotate(angle); ctx.globalAlpha *= alpha; ctx.scale(kx, ky); ctx.drawImage(img, -u * img.width, -v * img.height); }
    ctx.restore();
    return { w: W / S, h: H / S };
  }
  trace(pts, map = p => p) {
    const { ctx, S } = this, q = pts.map(p => { const [x, y] = map(p); return [x * S, y * S]; }); ctx.beginPath(); if (!q.length) return;
    ctx.moveTo(...q[0]); if (q.length === 1) ctx.lineTo(q[0][0] + .01, q[0][1]);
    for (let i = 1; i < q.length - 1; i++) ctx.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2);
    if (q.length > 1) ctx.lineTo(...q.at(-1));
  }
  /** Her line, exactly as she drew it: wax, a brown edge, pale flecks. */
  ink(pts, color, width = .02, { map, alpha = 1, edge = true } = {}) {
    if (!pts?.length) return; const { ctx, S } = this; ctx.save(); ctx.globalAlpha *= alpha; ctx.lineCap = ctx.lineJoin = 'round'; this.trace(pts, map);
    if (edge) { ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = (width + .009) * S; ctx.stroke(); }
    ctx.strokeStyle = color; ctx.lineWidth = width * S; ctx.stroke(); ctx.strokeStyle = 'rgba(255,248,228,.55)';
    // Wax flecks where the paper shows through: round dots, uneven, never in a row, so they do not look sewn.
    const u = width * S; for (const [x, y, dot, gaps] of FLECKS) { ctx.lineWidth = Math.max(.8, u * dot); ctx.setLineDash(gaps.map(d => d * u + .01)); ctx.translate(x * u, y * u); ctx.stroke(); ctx.translate(-x * u, -y * u); }
    ctx.restore();
  }
  puff(x, y, r, k, color = '255,255,255') { const { ctx, S } = this; ctx.save(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; ctx.beginPath(); ctx.arc((x + Math.cos(a) * r * (.35 + k)) * S, (y + Math.sin(a) * r * (.3 + .8 * k)) * S, r * S * (.42 - .3 * k), 0, TAU); ctx.fillStyle = `rgba(${color},${.95 * (1 - k)})`; ctx.fill(); } ctx.restore(); }
  dot(x, y, r, color) { const { ctx, S } = this; ctx.beginPath(); ctx.arc(x * S, y * S, r * S, 0, TAU); ctx.fillStyle = color; ctx.fill(); }
}

export class Stage {
  /** play: { files, begin, extend, lift, tap, layout, update, paint, paintBack } is set by the story. */
  constructor(host, { changed = () => {} } = {}) {
    this.host = host; this.alive = true; this.changed = changed; this.cues = []; this.clock = 0; this.calm = calm(); this.images = {};
    this.back = el('sr-back', 'canvas'); this.top = el('sr-stage', 'canvas'); host.append(this.back, this.top);
    this.ctx = this.top.getContext('2d'); this.brush = new Brush(this.ctx, this.images);
    this.pen = new PenInput(this.top, { allowFinger: !settings.get().penOnly, restingTouch: true, taps: true, whenPaperMoves: 'hold', laidOut: () => [this.W, this.H], onStrokeStart: p => this.down(p), onStrokeMove: p => this.move(p), onStrokeEnd: (_a, info) => this.up(info) });
    this.off = bus.on('settings:changed', () => this.pen?.setAllowFinger(!settings.get().penOnly));
    this.watch = new ResizeObserver(() => { if (this.hand) this.turned = true; else this.arrange(); }); this.watch.observe(host);
    this.prior = performance.now(); this.tick = this.tick.bind(this); this.raf = requestAnimationFrame(this.tick);
  }
  async open(story) { const files = typeof story.files === 'function' ? story.files() : story.files; const [art, recorded] = await Promise.all([pictures(files), this.recorded || englishTens()]); Object.assign(this.images, art); this.recorded = recorded; if (!this.alive) return false; this.story = story; this.cues = []; this.hand = null; story.stage = this; this.W = 0; this.arrange(); story.start?.(); return true; }
  close() { this.knockCue = this.knockLine = null; this.story?.stop?.(); this.story = null; this.cues = []; this.hand = null; sfx.stopScratch?.(); speech.cancel?.(); this.ctx.clearRect(0, 0, this.top.width, this.top.height); }
  arrange() {
    const W = this.host.clientWidth, H = this.host.clientHeight; this.turned = false; if (!W || !H || !this.story || (W === this.W && H === this.H)) return;
    this.W = W; this.H = H; this.S = Math.min(W, H); this.w = W / this.S; this.h = H / this.S; this.tall = W / H < .92; this.brush.S = this.S;
    this.ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3900000 / (W * H)));
    for (const c of [this.back, this.top]) { c.width = Math.round(W * this.ratio); c.height = Math.round(H * this.ratio); }
    this.story.layout?.(this); this.repaint();
  }
  repaint() { if (!this.story?.paintBack) return; const g = this.back.getContext('2d'); g.setTransform(this.ratio, 0, 0, this.ratio, 0, 0); g.clearRect(0, 0, this.W, this.H); this.story.paintBack(new Brush(g, this.images, this.S), this); }
  /** Calm motion means less movement, never a joke told too fast: the times stay the same. */
  cue(ms, fn) { const c = { at: this.clock + ms, fn }; this.cues.push(c); return c; }
  drop(c) { this.cues = this.cues.filter(x => x !== c); }
  play(name) { if (this.alive) { try { sfx.play(soundFor(name)); } catch { /* a missing sound never stops play */ } } }
  /** Button counts answer on press. Other lines wait for a free hand. */
  say(key, { button = false, character } = {}) {
    if (key && this.alive && (!this.hand || (button && this.hand.button))) {
      this.knockCue = this.knockLine = null;
      const own = HOME_VOICE[key], first = own && STEERS.includes(key) && !this.story?.visits;
      void speech.say(own || key, own ? { was: key, ...(first ? { then: key } : {}) } : { character });
    }
  }
  /** A number out loud. The story settles the language once for the whole count (counting.js). */
  number(n, tongue, o) {
    const key = countKey(n, tongue, this.recorded);
    if (!o?.knock) return this.say(key, o);
    // Every knock sounds immediately. Speak a burst as one total. At walking
    // pace, let the preceding number finish before answering the next tap.
    const story = this.story;
    if (this.knockCue) this.drop(this.knockCue);
    const cue = this.knockCue = this.cue(280, async () => {
      if (this.knockLine) await this.knockLine;
      if (this.knockCue !== cue || this.story !== story || !this.alive) return;
      this.knockCue = null;
      if (!key || (this.hand && !this.hand.button)) return;
      const line = this.knockLine = speech.say(key);
      await line;
      if (this.knockLine === line) this.knockLine = null;
    });
  }
  unit(p) { return [p.x / this.S, p.y / this.S]; }
  down(p) { if (!this.story) return; this.hint = null; const at = this.unit(p); this.hand = { from: at, at, moved: 0, held: false, points: [at] }; if (!this.knockLine) speech.cancel?.(); this.hand.taken = this.story.begin?.(at, this.hand) !== false; bus.emit('stroke:start', { screen: 'story-room' }); }
  move(p) { const h = this.hand; if (!h || !this.story) return; const at = this.unit(p), d = far(at, h.at); if (d < .003) return; h.moved += d; h.last = h.at; h.at = at; h.points.push(at); if (h.taken) { this.story.extend?.(at, h); if (h.inking) sfx.scratch?.(p.v); } }
  up(info) { const h = this.hand; this.hand = null; sfx.stopScratch?.(); bus.emit('stroke:end', { screen: 'story-room' }); if (h && this.story) { if (info.discarded) this.story.cancel?.(h); else if (h.moved < .03) this.story.tap?.(h.from, h); else if (h.taken) this.story.lift?.(h.at, h); } if (this.turned) this.arrange(); }
  tick(now) {
    if (!this.alive) return; this.raf = requestAnimationFrame(this.tick); const dt = Math.min(48, now - this.prior); this.prior = now;
    if (!this.story || document.hidden || session.isBreakLocked?.()) return;
    this.clock += dt; const due = this.cues.filter(c => c.at <= this.clock).sort((a, b) => a.at - b.at); if (due.length) { this.cues = this.cues.filter(c => c.at > this.clock); for (const c of due) if (this.story) c.fn(); }
    if (!this.story) return; this.story.update?.(dt, this.clock);
    (this.care ||= new CanvasCare(this.top, { back: this.back, repaint: () => this.repaint() })).check(now, !!this.hand);
    const g = this.ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.top.width, this.top.height); g.setTransform(this.ratio, 0, 0, this.ratio, 0, 0); this.story.paint(this.brush, this.clock); this.paintHand(now);
  }
  /** The showing hand: along a road, or tapping (`times` taps, one every so many ms, when it matters how many). The same one everywhere. */
  point(hint) { this.hint = hint ? { ...hint, at: performance.now() } : null; }
  paintHand(now) {
    const h = this.hint, img = this.images.hand; if (!h || !img || this.hand) { if (this.hand) this.hint = null; return; }
    const t = now - h.at, every = h.every || 1100, life = h.times ? h.times * every + 420 : h.tap ? 2300 : 2700; if (t > life) { this.hint = null; return; }
    let x, y, press = true; if (h.tap) { [x, y] = h.tap; const b = (t % every) / every; press = b > .35 && b < .6 && t < (h.times || 9) * every; if (!press) y += .02; } else { const k = clamp((t - 350) / 1750), n = h.road.length - 1, i = Math.min(n - 1, Math.floor(k * n)), f = k * n - i; x = lerp(h.road[i][0], h.road[i + 1][0], f); y = lerp(h.road[i][1], h.road[i + 1][1], f); }
    const g = this.ctx, S = this.S; g.save(); g.globalAlpha = Math.min(1, t / 220, (life - t) / 260); if (press) { g.strokeStyle = 'rgba(255,250,225,.95)'; g.lineWidth = S * .008; g.beginPath(); g.arc(x * S, y * S, S * .036, 0, TAU); g.stroke(); }
    const w = S * .125 * (press ? .92 : 1); g.drawImage(img, x * S - w * .3, y * S - w * .08, w, w * img.height / img.width); g.restore();
  }
  busy() { return !!this.hand; }
  destroy() { this.alive = false; this.close(); cancelAnimationFrame(this.raf); this.watch.disconnect(); this.pen.destroy(); this.off?.(); }
}
export { Patience } from '../patience.js';
// Daddy at the door and the grandparents out in the rain say it themselves. Bear and the tubs stay with the guide.
const HOME_VOICE = {
  story_door_open: 'gu_door_open', story_door_treat: 'gu_door_give', story_door_knock: 'gu_door_knock', story_door_over: 'gu_door_high', story_door_way: 'gu_door_path',
  story_rain_ba: 'gu_rain_ba', story_rain_dada: 'gu_rain_dada', story_rain_more: 'gu_rain_all', story_rain_nap_bear: 'gu_rain_sleep', story_rain_nap_cat: 'gu_rain_sleep',
};
// Her very first time, the guide adds these in English if nobody has touched the glass.
const STEERS = ['story_door_knock', 'story_door_way', 'story_rain_ba', 'story_rain_dada'];
/** A short line at a new moment: twice at most in one telling, and never over her moving hand. */
export function tell(s, key, options) { const said = s.told ||= {}; if (s.hand || (said[key] || 0) >= 2) return; said[key] = (said[key] || 0) + 1; s.say(key, options); }
/** Marks as whole thousandths of a box, and back. Never drops a line. */
export const pack = (marks, [x0, y0, w, h]) => marks.map(m => ({ c: m.c, p: m.p.map(([x, y]) => [Math.round((x - x0) / w * 1000), Math.round((y - y0) / h * 1000)]) }));
export const unpack = (marks, [x0, y0, w, h]) => marks.map(m => ({ c: m.c, p: m.p.map(([x, y]) => [x0 + x / 1000 * w, y0 + y / 1000 * h]) }));
