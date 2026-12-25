// "The rescue", route fire-rescue. Loads the paintings, owns the canvas, her pen, the
// showing hand and the save. What happens is scene.js; what holds water is hose.js.
import router, { homeButton, muteButton, tapify, iconSVG } from '../../world/router.js';
import settings from '../../state/settings.js';
import session from '../../state/session.js';
import bus from '../../world/bus.js';
import sfx from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import { CanvasCare } from '../../world/canvas-care.js';
import { PenInput } from '../../engine/pen.js';
import { attach as attachLook } from '../stroke-look.js';
import { soundFor } from '../stand-in.js';
import { Rescue } from './scene.js';
import { paint, paintBack } from './paint.js';
import { SOURCES, STUCK, GUESTS, SITTERS } from './plan.js';
import { loadFire, saveFire, nextPlan, cleanLines } from './save.js';

const A = 'assets/art/final/', el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
const F = name => 'next/fire/' + name;
const ALWAYS = Object.fromEntries(['engine-calm', 'engine-full', 'engine-laugh', 'engine-sneeze', 'nozzle', 'spark-grin', 'spark-tongue', 'spark-jump', 'spark-shock', 'spark-steam',
  'big-umbrella', 'big-wow', 'big-sneeze', 'big-full', 'big-asleep', 'big-laugh', 'spark-peek', 'rayna-point', 'rayna-cheer', 'rayna-wet', 'marigold'].map(k => [k, F(k)]));
Object.assign(ALWAYS, { splash: 'riverlight/splash', hand: 'ui/hand' });
const PLACED = { 'kitty-sit': 'hide/plush_unicorn_kitty_idle', 'kitty-fly': 'gags/unicorn-kitty-pounce', 'daddy-looking': 'people/daddy/looking', 'mama-looking': 'people/mama/looking', 'mama-crosseyed': 'people/mama/crosseyed', 'ba-looking': 'people/ba/looking', 'ba-flap': 'people/ba/flap', 'hiralba-looking': 'people/hiralba/looking', 'hiralba-tada': 'people/hiralba/tada' };
const fileOf = key => PLACED[key] || (/^(cat|bear)-/.test(key) ? 'riverlight/' + key : F(key));
/** Only what this rescue shows: a lawn has three of the six things on it. */
function needed(plan) {
  const who = STUCK[plan.who], keys = new Set([...who.up, who.ask, who.no, who.jump, who.land, who.happy, 'tower-' + who.tower, ...GUESTS[plan.guest], SITTERS[plan.sitter].sit, SITTERS[plan.sitter].fly]);
  if (plan.rider) keys.add(STUCK[plan.rider].happy);
  for (const id of plan.sources) { const s = SOURCES[id]; for (const k of [s.art, s.art + '-empty', ...s.items, ...s.rests, s.pile]) if (k) keys.add(k); }
  return { ...ALWAYS, ...Object.fromEntries([...keys].map(k => [k, fileOf(k)])) };
}
const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!matchMedia?.('(prefers-reduced-motion: reduce)').matches;

let sheet;
function dress() {
  if (sheet?.isConnected) return sheet.ready;
  sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'css/next/fire.css' });
  const link = sheet; sheet.ready = new Promise(done => { link.onload = link.onerror = done; });
  document.head.append(sheet); return sheet.ready;
}
async function picture(file) { const img = new Image(); img.src = A + file + '.webp'; try { await img.decode(); return img; } catch { return null; } }

class FireRoom {
  constructor(host) { this.host = host; this.alive = true; this.images = {}; }
  async fetch(plan) {
    const want = needed(plan), tall = innerWidth / innerHeight < .92; want[tall ? 'yard-tall' : 'yard'] = F(tall ? 'yard-tall' : 'yard');
    await Promise.all(Object.entries(want).map(async ([key, file]) => { this.images[key] ||= await picture(file); }));
  }
  async start() {
    const [save] = await Promise.all([loadFire(), dress()]); if (!this.alive) return;
    this.save = save; const plan = save.now?.plan || nextPlan(save);
    await this.fetch(plan); if (!this.alive) return;
    const root = this.root = el('fr'); root.dataset.ready = 'false';
    this.back = el('fr-back', 'canvas'); this.stage = el('fr-stage', 'canvas'); this.lookHost = el('fr-look');
    this.stage.setAttribute('aria-label', 'Draw the hose from the elephant fire engine');
    this.undo = el('fr-undo', 'button'); this.undo.type = 'button'; this.undo.setAttribute('aria-label', 'Take back my last hose');
    const arrow = el('', 'img'); arrow.src = A + 'ui/undo.webp'; arrow.alt = ''; arrow.draggable = false; this.undo.append(arrow);
    tapify(this.undo, () => { if (this.act?.undo()) { this.play('ink_undo'); this.mark(); } });
    this.again = el('fr-again', 'button'); this.again.type = 'button'; this.again.hidden = true; this.again.setAttribute('aria-label', 'Somebody else needs help');
    tapify(this.again, () => { sfx.play('pop'); void this.next(); });
    this.home = homeButton(); this.mute = muteButton();
    root.append(this.back, this.stage, this.lookHost, this.undo, this.again, this.home, this.mute); this.host.append(root);
    this.ctx = this.stage.getContext('2d'); this.care = new CanvasCare(this.stage, { back: this.back, repaint: () => this.paintBack?.() });
    this.look = attachLook(this.lookHost, { toPage: p => { const S = this.act.L.S; return { x: (p[0] ?? p.x) * S, y: (p[1] ?? p.y) * S }; }, bus: false, trail: false, surface: 'scene' });
    this.pen = new PenInput(this.stage, { allowFinger: !settings.get().penOnly, restingTouch: true, taps: true, whenPaperMoves: 'hold', laidOut: () => [this.W, this.H], onStrokeStart: pt => this.down(pt), onStrokeMove: pt => this.move(pt), onStrokeEnd: (_p, info) => this.up(info) });
    this.offs = [bus.on('settings:changed', () => this.pen?.setAllowFinger(!settings.get().penOnly))];
    this.newAct(plan, save.now);
    this.resize = new ResizeObserver(() => { if (!this.pen?.drawing) this.arrange(); else this.moved = true; }); this.resize.observe(root);
    this.arrange(); this.mark(); root.dataset.ready = 'true';
    this.prior = performance.now(); this.tick = this.tick.bind(this); this.raf = requestAnimationFrame(this.tick);
  }
  play(name) { if (this.alive) { try { sfx.play(soundFor(name)); } catch { /* a missing sound never stops play */ } } }
  newAct(plan, now = null) {
    this.act = new Rescue({ ctx: this.ctx, images: this.images, plan, now, calm: calm(), play: name => this.play(name), say: key => { if (this.alive) void speech.say(key); },
      clue: d => this.clue(d), hand: d => { this.pointer = d ? { ...d, at: performance.now() } : null; }, changed: () => { this.mark(); this.keep(); }, earned: r => this.count(r), done: r => this.finished(r) }); this.counted = false;
  }
  async next() {
    if (this.going) return; this.going = true; const plan = nextPlan(this.save);
    await this.fetch(plan); this.going = false; if (!this.alive) return;
    this.again.hidden = true; this.root.classList.remove('is-over'); this.clue(null); this.pointer = null; this.newAct(plan); this.arrange(); this.mark(); this.keep();
  }

  // ------------------------------------------------------------------ her hand
  unit(pt) { const S = this.act.L.S; return [pt.x / S, pt.y / S]; }
  down(pt) {
    if (!this.act.begin(this.unit(pt))) { this.idle = true; return; }
    speech.cancel();
    this.idle = false; this.pointer = null; bus.emit('stroke:start', { screen: 'fire-rescue' }); sfx.play('ink_touch');
  }
  move(pt) { if (this.idle) return; this.act.extend(this.unit(pt)); sfx.scratch?.(pt.v); }
  up(info) {
    if (this.idle) this.idle = false; else { sfx.stopScratch?.(); this.act.lift(info.discarded, info.cancelled); bus.emit('stroke:end', { screen: 'fire-rescue' }); this.mark(); }
    if (this.moved) this.arrange();
  }
  /** The same amber road as everywhere else in the new Valley. */
  clue(d) {
    const look = this.look; if (!look || !this.act?.L) return;
    if (!d) { look.event('clear', {}); return; }
    const pts = curve(d.route); look.event('guide', { parts: [{ id: 'way', pts }], current: 'way', width: this.act.L.S * .026 });
    look.event('miss', { part: 'way', reason: 'short', tries: d.tries, gap: pts });
    if (d.level > 1) look.event('help', { part: 'way', level: d.level, gap: pts });
  }
  mark() { if (this.undo) this.undo.hidden = !this.act?.lines.length || !['draw', 'flow'].includes(this.act.phase); }

  keep() {
    const a = this.act; if (!a?.L || !this.save || this.counted) return this.saving;
    const q = a.progress(); this.save.now = { plan: a.plan, ...q, lines: cleanLines(q.lines) };
    this.saving = saveFire(this.save); return this.saving;
  }
  /** The rescue is hers from the moment she taps the cheeks, not after the sneeze. */
  count({ hoses, used }) {
    if (!this.alive || this.counted) return; const { plan } = this.act; this.counted = true;
    this.save.kept = [...this.save.kept, { who: plan.who, guest: plan.guest, lawn: plan.sources, used, hoses, at: Date.now() }]; this.save.done += 1; this.save.now = null;
    this.saving = saveFire(this.save); bus.emit('fire:rescued', { who: plan.who });
  }
  finished(r) {
    if (!this.alive) return; this.count(r);
    // The next one is already calling: the bell shows who.
    const who = nextPlan(this.save).who, face = el('', 'img'); face.alt = ''; face.draggable = false; face.src = A + fileOf(STUCK[who].up[0]) + '.webp';
    this.again.replaceChildren(face); this.again.insertAdjacentHTML('beforeend', iconSVG('next')); this.again.hidden = false; this.root.classList.add('is-over'); this.mark();
  }

  // ------------------------------------------------------------------ the picture
  arrange() {
    const W = this.root.clientWidth, H = this.root.clientHeight; if (!W || !H) return; this.moved = false;
    this.act.layout(W, H); this.W = W; this.H = H;
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3900000 / (W * H)));
    for (const c of [this.back, this.stage]) { c.width = Math.round(W * ratio); c.height = Math.round(H * ratio); }
    this.ratio = ratio; const tall = W / H < .92, key = tall ? 'yard-tall' : 'yard'; this.root.classList.toggle('is-tall', tall); this.root.classList.toggle('is-left', settings.get().handedness === 'left');
    const paintIt = this.paintBack = () => { const g = this.back.getContext('2d'); g.setTransform(ratio, 0, 0, ratio, 0, 0); paintBack(this.act, g, W, H); };
    paintIt(); if (!this.images[key]) void picture(F(key)).then(img => { this.images[key] = img; if (this.alive && this.W === W) paintIt(); });
    this.look?.resize?.();
  }
  tick(now) {
    if (!this.alive) return; this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(48, now - this.prior); this.prior = now;
    if (document.hidden || session.isBreakLocked?.()) return;
    this.act.update(dt); const phase = this.act.phase; if (phase !== this.shown) { this.shown = phase; this.mark(); }
    this.care.check(now, this.busy());
    const g = this.ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.stage.width, this.stage.height); g.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    paint(this.act); this.showHand(now);
  }
  showHand(now) {
    const h = this.pointer, img = this.images.hand; if (!h || !img) return;
    const S = this.act.L.S, t = now - h.at, life = h.tap ? 2300 : 2600; if (t > life) { this.pointer = null; return; }
    let x, y, press = 0; const fade = Math.min(1, t / 220, (life - t) / 260);
    if (h.tap) { [x, y] = h.tap; const beat = (t % 1100) / 1100; press = beat > .35 && beat < .6 ? 1 : 0; y += press ? 0 : .02; }
    else { h.pts ||= curve(h.route, 40); const k = Math.max(0, Math.min(1, (t - 350) / 1750)); [x, y] = h.pts[Math.round(k * 39)]; press = 1; }
    const g = this.ctx; g.save(); g.globalAlpha = fade; const w = S * .125 * (press ? .92 : 1), k = w / img.width;
    if (press) { g.strokeStyle = 'rgba(255,246,200,.9)'; g.lineWidth = S * .007; g.beginPath(); g.arc(x * S, y * S, S * .034, 0, 7); g.stroke(); }
    g.drawImage(img, x * S - w * .3, y * S - w * .08, w, img.height * k); g.restore();
  }

  busy() { return !!this.pen?.drawing; }
  async leave() { if (this.act?.phase !== 'end' && (this.act?.lines.length || this.act?.act || this.act?.outCount)) this.keep(); await this.saving; return true; }
  destroy() {
    this.alive = false; cancelAnimationFrame(this.raf); this.resize?.disconnect(); this.pen?.destroy(); sfx.stopScratch?.();
    for (const off of this.offs || []) off(); this.look?.destroy(); this.home?.destroy?.(); this.mute?.destroy?.(); this.root?.remove();
  }
}
/** A soft line through a few places. */
export function curve(route, n = 18) {
  const p = route; if (p.length === 2) { const [a, b] = p, up = Math.min(.05, Math.hypot(b[0] - a[0], b[1] - a[1]) * .12); return Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - up * Math.sin(Math.PI * t)]; }); }
  return Array.from({ length: n }, (_, i) => { const t = i / (n - 1) * (p.length - 1), k = Math.min(p.length - 2, Math.floor(t)), u = t - k, q = j => p[Math.max(0, Math.min(p.length - 1, j))], [a, b, c, d] = [q(k - 1), q(k), q(k + 1), q(k + 2)];
    return [0, 1].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * u + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * u * u + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * u * u * u)); });
}

let room = null;
export default {
  id: 'fire-rescue',
  async mount(host) { room = new FireRoom(host); await room.start(); },
  unmount() { room?.destroy(); room = null; },
  async beforeLeave() { return room ? room.leave() : true; },
  async beforeBreak() { return room ? room.leave() : true; },
  onBack() { void router.go('map', {}, { dir: 'right' }); },
  busy() { return !!room?.busy(); },
  breakBusy() { return !!room?.busy(); },
  get room() { return room; },
};
