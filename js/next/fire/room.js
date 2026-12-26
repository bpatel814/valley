// "The rescue", route fire-rescue. Loads the paintings, owns the canvas, her pen and the save,
// and looks closer when the scene says so. What happens is scene.js; what the trunk does is hose.js.
import router, { homeButton, muteButton, tapify, iconSVG } from '../../world/router.js';
import settings from '../../state/settings.js';
import session from '../../state/session.js';
import bus from '../../world/bus.js';
import sfx from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import { CanvasCare } from '../../world/canvas-care.js';
import { PenInput } from '../../engine/pen.js';
import { soundFor } from '../stand-in.js';
import { Rescue } from './scene.js';
import { paint, paintBack } from './paint.js';
import { SOURCES, STUCK, GUESTS, SITTERS, nextLevel } from './plan.js';
import { loadFire, saveFire, nextPlan } from './save.js';

const A = 'assets/art/final/', el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
const F = name => 'next/fire/' + name;
const ALWAYS = Object.fromEntries(['engine-calm', 'engine-full', 'engine-laugh', 'engine-sneeze', 'nozzle', 'spark-grin', 'spark-tongue', 'spark-jump', 'spark-shock', 'spark-steam',
  'big-umbrella', 'big-wow', 'big-sneeze', 'big-full', 'big-laugh', 'rayna-point', 'rayna-cheer', 'rayna-wet', 'marigold', 'duck', 'duck-fly', 'duck-look'].map(k => [k, F(k)]));
Object.assign(ALWAYS, { splash: 'riverlight/splash', hand: 'ui/hand', bush: 'family-home/bush', bloom: 'props/counting-flower' });
const PLACED = { 'kitty-sit': 'hide/plush_unicorn_kitty_idle', 'kitty-fly': 'gags/unicorn-kitty-pounce', 'daddy-looking': 'people/daddy/looking', 'mama-looking': 'people/mama/looking', 'mama-crosseyed': 'people/mama/crosseyed', 'ba-looking': 'people/ba/looking', 'ba-flap': 'people/ba/flap', 'hiralba-looking': 'people/hiralba/looking', 'hiralba-tada': 'people/hiralba/tada' };
const fileOf = key => PLACED[key] || (/^(cat|bear)-/.test(key) ? 'riverlight/' + key : F(key));
/** Only what this rescue shows. */
function needed(plan) {
  const who = STUCK[plan.who], keys = new Set([...who.up, who.ask, who.no, who.jump, who.land, who.happy, 'tower-' + who.tower, ...GUESTS[plan.guest], SITTERS[plan.sitter].sit, SITTERS[plan.sitter].fly]);
  if (plan.rider) keys.add(STUCK[plan.rider].happy);
  for (const id of new Set([...plan.sources, plan.soft, 'ducks'])) { const s = SOURCES[id]; for (const k of [s.art, s.art + '-empty', ...s.items, ...s.rests, s.pile]) if (k) keys.add(k); }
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
    this.back = el('fr-back', 'canvas'); this.stage = el('fr-stage', 'canvas'); 
    this.stage.setAttribute('aria-label', 'Pull the elephant’s trunk to where it is needed');
    this.again = el('fr-again', 'button'); this.again.type = 'button'; this.again.hidden = true; this.again.setAttribute('aria-label', 'Somebody else needs help');
    tapify(this.again, () => { sfx.play('pop'); void this.next(); });
    this.home = homeButton(); this.mute = muteButton();
    root.append(this.back, this.stage, this.again, this.home, this.mute); this.host.append(root);
    this.ctx = this.stage.getContext('2d'); this.care = new CanvasCare(this.stage, { back: this.back, repaint: () => this.paintBack?.() });
    this.pen = new PenInput(this.stage, { allowFinger: !settings.get().penOnly, restingTouch: true, taps: true, whenPaperMoves: 'hold', laidOut: () => [this.W, this.H], onStrokeStart: pt => this.down(pt), onStrokeMove: pt => this.move(pt), onStrokeEnd: (_p, info) => this.up(info) });
    this.offs = [bus.on('settings:changed', () => this.pen?.setAllowFinger(!settings.get().penOnly))];
    this.newAct(plan, save.now);
    this.resize = new ResizeObserver(() => { if (!this.pen?.drawing) this.arrange(); else this.moved = true; }); this.resize.observe(root);
    this.arrange(); root.dataset.ready = 'true';
    this.prior = performance.now(); this.tick = this.tick.bind(this); this.raf = requestAnimationFrame(this.tick);
  }
  play(name) { if (this.alive) { try { sfx.play(soundFor(name)); } catch { /* a missing sound never stops play */ } } }
  newAct(plan, now = null) {
    this.act = new Rescue({ ctx: this.ctx, images: this.images, plan, now, calm: calm(), play: name => this.play(name), say: key => { if (this.alive) void speech.say(key, key === 'fire_slide' ? { character: plan.who } : undefined); },
      changed: () => this.keep(), earned: r => this.count(r), done: r => this.finished(r) }); this.counted = false;
  }
  async next() {
    if (this.going) return; this.going = true; const plan = nextPlan(this.save);
    await this.fetch(plan); this.going = false; if (!this.alive) return;
    this.again.hidden = true; this.root.classList.remove('is-over'); this.newAct(plan); this.arrange(); this.keep();
  }

  // ------------------------------------------------------------------ her hand
  unit(pt) { const S = this.act.L.S; return [pt.x / S, pt.y / S]; }
  down(pt) {
    if (!this.act.begin(this.unit(pt))) { this.idle = true; return; }
    speech.cancel();
    this.idle = false; bus.emit('stroke:start', { screen: 'fire-rescue' }); sfx.play('ink_touch');
  }
  move(pt) { if (this.idle) return; this.act.extend(this.unit(pt)); if (this.act.live) sfx.scratch?.(pt.v); else sfx.stopScratch?.(); }
  up(info) {
    if (this.idle) this.idle = false; else { sfx.stopScratch?.(); this.act.lift(info.discarded); bus.emit('stroke:end', { screen: 'fire-rescue' }); }
    if (this.moved) this.arrange();
  }
  keep() {
    const a = this.act; if (!a?.L || !this.save || this.counted) return this.saving;
    this.save.now = { plan: a.plan, ...a.progress() };
    this.saving = saveFire(this.save); return this.saving;
  }
  /** The rescue is hers from the moment her friend is safe, not after the sneeze. How she steered
   *  today says what stands in the way next time. */
  count({ hoses, used, bumps, steers }) {
    if (!this.alive || this.counted) return; const { plan } = this.act; this.counted = true;
    this.save.kept = [...this.save.kept, { who: plan.who, guest: plan.guest, used, hoses, bumps, level: plan.level, at: Date.now() }]; this.save.done += 1; this.save.level = nextLevel(plan.level, bumps, steers); this.save.now = null;
    this.saving = saveFire(this.save); bus.emit('fire:rescued', { who: plan.who });
  }
  finished(r) {
    if (!this.alive) return; this.count(r);
    // The next one is already calling: the bell shows who.
    const who = nextPlan(this.save).who, face = el('', 'img'); face.alt = ''; face.draggable = false; face.src = A + fileOf(STUCK[who].up[0]) + '.webp';
    this.again.replaceChildren(face); this.again.insertAdjacentHTML('beforeend', iconSVG('next')); this.again.hidden = false; this.root.classList.add('is-over');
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
  }
  tick(now) {
    if (!this.alive) return; this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(48, now - this.prior); this.prior = now;
    if (document.hidden || session.isBreakLocked?.()) return;
    this.act.update(dt); this.lookFrom();
    this.care.check(now, this.busy());
    const g = this.ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.stage.width, this.stage.height); g.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    paint(this.act);
  }
  /** Closer, for a moment that matters. Never past the edge of the lawn. */
  lookFrom() {
    const { x, y, k } = this.act.view(), { S } = this.act.L, near = k > 1.001; if (!near && !this.near) return; this.near = near;
    const at = near ? `translate(${Math.min(0, Math.max(this.W * (1 - k), this.W / 2 - x * S * k))}px,${Math.min(0, Math.max(this.H * (1 - k), this.H / 2 - y * S * k))}px) scale(${k})` : ''; this.back.style.transform = this.stage.style.transform = at;
  }

  busy() { return !!this.pen?.drawing; }
  async leave() { if (this.act && !this.counted && this.act.i) this.keep(); await this.saving; return true; }
  destroy() {
    this.alive = false; cancelAnimationFrame(this.raf); this.resize?.disconnect(); this.pen?.destroy(); sfx.stopScratch?.();
    for (const off of this.offs || []) off(); this.home?.destroy?.(); this.mute?.destroy?.(); this.root?.remove();
  }
}
export { curve } from './scene.js';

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
