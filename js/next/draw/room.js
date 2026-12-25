// "Draw the Way". Chellar has run off with Bear's blanket, and what she draws is how Bear
// goes after him. The screen: loads the art, owns the canvas, her pen, the crayons and the
// save. What happens is the act's business (gap.js); what holds is way.js's.
import router, { homeButton, muteButton, tapify, iconSVG } from '../../world/router.js';
import settings from '../../state/settings.js';
import session from '../../state/session.js';
import bus from '../../world/bus.js';
import sfx from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import { PenInput } from '../../engine/pen.js';
import { attach as attachLook } from '../stroke-look.js';
import { GapAct } from './gap.js';
import { INKS, cleanLines, loadDraw, saveDraw } from './save.js';

const A = 'assets/art/final/', el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
const POSES = ['sit', 'crouch', 'leap', 'land', 'wow', 'laugh', 'reach', 'peek'];
const PICTURES = { ...Object.fromEntries(['bear', 'cat'].flatMap(who => POSES.map(pose => [`${who}-${pose}`, `riverlight/${who}-${pose}`]))),
  ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`walk${i}`, `riverlight/walk${i}`])),
  fish: 'riverlight/fish', splash: 'riverlight/splash', bank: 'next/draw/bank', blanket: 'next/draw/blanket' };
const CRAYONS = ['red', 'blue', 'green'];
const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!matchMedia?.('(prefers-reduced-motion: reduce)').matches;

let sheet;
function dress() {
  if (sheet?.isConnected) return sheet.ready;
  sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'css/next/draw.css' });
  const link = sheet; sheet.ready = new Promise(done => { link.onload = link.onerror = done; });
  document.head.append(sheet); return sheet.ready;
}
async function picture(file) {
  const img = new Image(); img.src = A + file + '.webp';
  try { await img.decode(); return img; } catch { return null; }
}

class DrawRoom {
  constructor(host) { this.host = host; this.alive = true; this.images = {}; }

  async start() {
    const tall = innerWidth / innerHeight < .92;
    const [save] = await Promise.all([loadDraw(), dress(),
      ...Object.entries(PICTURES).map(async ([key, file]) => { this.images[key] = await picture(file); }),
      (async () => { this.images[tall ? 'gorge-tall' : 'gorge'] = await picture('next/draw/' + (tall ? 'gorge-tall' : 'gorge')); })()]);
    if (!this.alive) return;
    this.save = save;
    const root = this.root = el('dw'); root.dataset.ready = 'false';
    this.back = el('dw-back', 'canvas'); this.stage = el('dw-stage', 'canvas'); this.lookHost = el('dw-look');
    this.stage.setAttribute('aria-label', 'Draw a way across for Bear');
    this.crayons = el('dw-crayons'); this.crayons.setAttribute('role', 'group'); this.crayons.setAttribute('aria-label', 'Choose a crayon');
    this.ink = save.now?.ink || 0;
    CRAYONS.forEach((name, i) => {
      const b = el('dw-crayon', 'button'); b.type = 'button'; b.setAttribute('aria-label', name + ' crayon');
      const img = el('', 'img'); img.src = `${A}riverlight/${name}.webp`; img.alt = ''; img.draggable = false; b.append(img);
      tapify(b, () => { this.ink = i; sfx.play('pop'); this.mark(); }); this.crayons.append(b);
    });
    this.undo = el('dw-undo', 'button'); this.undo.type = 'button'; this.undo.setAttribute('aria-label', 'Take back my last line');
    const arrow = el('', 'img'); arrow.src = A + 'ui/undo.webp'; arrow.alt = ''; arrow.draggable = false; this.undo.append(arrow);
    tapify(this.undo, () => { if (this.act?.undo()) { sfx.play('ink_undo'); this.mark(); } });
    this.again = el('dw-again', 'button'); this.again.type = 'button'; this.again.hidden = true; this.again.setAttribute('aria-label', 'Another way across');
    this.again.innerHTML = iconSVG('next'); tapify(this.again, () => { sfx.play('pop'); this.nextAct(); });
    this.home = homeButton(); this.mute = muteButton();
    root.append(this.back, this.stage, this.lookHost, this.crayons, this.undo, this.again, this.home, this.mute);
    this.host.append(root);
    this.ctx = this.stage.getContext('2d');
    this.look = attachLook(this.lookHost, { toPage: p => { const [x, y] = this.act.L.toPage([p[0] ?? p.x, p[1] ?? p.y]); return { x, y }; }, bus: false, trail: false });
    this.pen = new PenInput(this.stage, {
      allowFinger: !settings.get().penOnly, restingTouch: true,
      onStrokeStart: pt => this.down(pt), onStrokeMove: pt => this.move(pt), onStrokeEnd: (_pts, info) => this.up(info),
    });
    this.offs = [bus.on('settings:changed', () => this.pen?.setAllowFinger(!settings.get().penOnly))];
    this.newAct(save.now);
    this.resize = new ResizeObserver(() => { if (!this.pen?.drawing) this.arrange(); }); this.resize.observe(root);
    this.arrange(); this.mark(); root.dataset.ready = 'true';
    this.prior = performance.now(); this.tick = this.tick.bind(this); this.raf = requestAnimationFrame(this.tick);
  }

  newAct(now = null) {
    this.act = new GapAct({
      ctx: this.ctx, images: this.images, calm: calm(), tries: now?.tries || 0, helped: !!now?.helped,
      lines: (now?.lines || []).map(line => ({ c: line.c, p: line.p.map(([x, y]) => [x / 1000, y / 1000]) })),
      play: name => { if (this.alive) { try { sfx.play(name); } catch { /* a missing sound never stops play */ } } },
      clue: detail => this.clue(detail), changed: () => { this.mark(); this.keep(); },
      crossed: () => { this.mark(); this.keep(); }, done: result => this.arrived(result),
    });
  }

  // ------------------------------------------------------------------ her hand
  down(pt) {
    if (!this.act.begin(this.act.L.toGap(pt.x, pt.y), INKS[this.ink])) { this.idle = true; return; }
    this.idle = false; bus.emit('stroke:start', { screen: 'draw-room' }); sfx.play('ink_touch');
  }
  move(pt) { if (this.idle) return; this.act.extend(this.act.L.toGap(pt.x, pt.y)); sfx.scratch?.(pt.v); }
  up(info) {
    if (this.idle) { this.idle = false; return; }
    sfx.stopScratch?.(); this.act.lift(info.discarded); bus.emit('stroke:end', { screen: 'draw-room' }); this.mark();
    if (this.moved) this.arrange();
  }

  /** The missing piece, in the same amber as every other clue in the new Valley. */
  clue(detail) {
    const look = this.look; if (!look || !this.act?.L) return;
    if (!detail) { look.event('clear', {}); return; }
    const [a, b] = detail.gap, far = Math.hypot(b[0] - a[0], b[1] - a[1]), up = Math.min(.1, far * .16);
    const pts = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - up * Math.sin(Math.PI * t)]; });
    look.event('guide', { parts: [{ id: 'way', pts }], current: 'way', width: this.act.L.ink });
    look.event('miss', { part: 'way', reason: detail.why === 'short' ? 'short' : 'missing', tries: detail.tries, gap: pts });
    if (detail.level > 1) look.event('help', { part: 'way', level: detail.level, gap: pts });
  }

  mark() {
    if (!this.undo) return;
    this.undo.hidden = !this.act?.lines.length || ['cross', 'gone'].includes(this.act.phase);
    [...this.crayons.children].forEach((b, i) => { b.classList.toggle('is-picked', i === this.ink); b.setAttribute('aria-pressed', String(i === this.ink)); });
  }

  keep() {
    const act = this.act; if (!act || !this.save) return;
    const lines = cleanLines(act.lines.map(line => ({ c: line.c, p: line.p.map(([x, y]) => [x * 1000, y * 1000]) })));
    this.save.now = lines.length || act.tries ? { act: 'gap', lines, ink: this.ink, tries: act.tries, helped: act.helped } : null;
    this.saving = saveDraw(this.save); return this.saving;
  }

  arrived({ lines, tries, helped }) {
    if (!this.alive) return;
    this.save.kept = [...this.save.kept, { act: 'gap', lines: cleanLines(lines.map(line => ({ c: line.c, p: line.p.map(([x, y]) => [x * 1000, y * 1000]) }))), tries, helped, at: Date.now() }];
    this.save.crossed += 1; this.save.now = null; this.saving = saveDraw(this.save);
    bus.emit('draw:crossed', { act: 'gap', tries, helped });
    this.again.hidden = false; this.root.classList.add('is-over');
  }
  nextAct() { if (!this.alive) return; this.again.hidden = true; this.root.classList.remove('is-over'); this.clue(null); this.newAct(); this.arrange(); this.mark(); }

  // ------------------------------------------------------------------ the picture
  arrange() {
    const W = this.root.clientWidth, H = this.root.clientHeight; if (!W || !H) return;
    this.moved = false;
    const tall = W / H < .92, back = tall ? 'gorge-tall' : 'gorge';
    this.act.layout(W, H); this.W = W; this.H = H;
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3900000 / (W * H)));
    for (const c of [this.back, this.stage]) { c.width = Math.round(W * ratio); c.height = Math.round(H * ratio); }
    this.ratio = ratio; this.root.classList.toggle('is-tall', tall); this.root.classList.toggle('is-left', settings.get().handedness === 'left');
    this.root.style.setProperty('--bank', this.act.L.left + 'px');
    const paint = () => { const g = this.back.getContext('2d'); g.setTransform(ratio, 0, 0, ratio, 0, 0); this.act.paintBack(g); };
    paint();
    if (!this.images[back]) void picture('next/draw/' + back).then(img => { this.images[back] = img; if (this.alive && this.W === W) paint(); });
    this.look?.resize?.();
  }

  tick(now) {
    if (!this.alive) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(48, now - this.prior); this.prior = now;
    if (document.hidden || session.isBreakLocked?.()) return;
    this.act.update(dt);
    const g = this.ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.stage.width, this.stage.height); g.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    this.act.paint();
  }

  busy() { return !!this.pen?.drawing; }
  async leave() { this.keep(); await this.saving; return true; }
  destroy() {
    if (this.act && !this.again?.hidden === false) this.keep();
    this.alive = false; cancelAnimationFrame(this.raf); this.resize?.disconnect(); this.pen?.destroy(); sfx.stopScratch?.();
    for (const off of this.offs || []) off();
    this.look?.destroy(); this.home?.destroy?.(); this.mute?.destroy?.(); this.root?.remove();
  }
}

let room = null;
export default {
  id: 'draw-room',
  async mount(host) { room = new DrawRoom(host); await room.start(); },
  unmount() { room?.destroy(); room = null; },
  async beforeLeave() { return room ? room.leave() : true; },
  async beforeBreak() { return room ? room.leave() : true; },
  onBack() { void router.go('map', {}, { dir: 'right' }); },
  busy() { return !!room?.busy(); },
  breakBusy() { return !!room?.busy(); },
  get room() { return room; },
};
