import router, { homeButton, muteButton, tapify } from '../../world/router.js';
import settings from '../../state/settings.js';
import session from '../../state/session.js';
import bus from '../../world/bus.js';
import sfx from '../../audio/sfx.js';
import { CanvasCare } from '../../world/canvas-care.js';
import { PenInput } from '../../engine/pen.js';
import { paperTaps } from '../paper-tap.js';
import { INKS } from '../draw/save.js';
import * as voice from '../voice.js';
import { openRoad } from './plan.js';
import { chase, chasePaintings } from './chase.js';
import { loadClearing } from './house-paint.js';
import { house } from './house.js';
import { makeOne } from './make.js';
import { RiverScene, pictures } from './scene.js';
import { StairScene, wallPictures } from './stair.js';
import { MangoScene, fruitPictures } from './orchard.js';
import { Stop } from './stop.js';

const SCENES = { 1: RiverScene, 2: StairScene, 3: StairScene, 4: RiverScene, 5: RiverScene, 7: MangoScene };
// Daddy says who wants to come. Bear's river and Kitty's pond stay in English.
const DADDY = { road_open_duck: 'gu_road_duck', road_open_2: 'gu_road_wall', road_open_4: 'gu_road_elephant', road_open_5: 'gu_road_deep', road_open_7: 'gu_road_mango' };
const art = 'assets/art/final/';
const crayon = ['red', 'blue', 'green'];
const node = (name, className) => Object.assign(document.createElement(name), { className });
const quiet = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion')
  || matchMedia('(prefers-reduced-motion: reduce)').matches;

const style = `
.bears-road {position:absolute;inset:0;overflow:hidden;background:#a9d3ec;touch-action:none;user-select:none;-webkit-user-select:none}
.bears-road canvas {display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none}
.bears-road .tools {position:absolute;bottom:32px;left:10px;display:flex;gap:3px}
.bears-road .tool {background:none;border:none;padding:0;width:90px;height:105px;filter:drop-shadow(0 4px 3px rgb(40 24 20 / .4))}
.bears-road .tool img {width:100%;height:100%;object-fit:contain;pointer-events:none}
.bears-road .wax img {transform:translateY(12px) rotate(45deg);transition:transform .16s}
.bears-road .wax[aria-pressed=true] img {transform:translateY(-11px) rotate(45deg) scale(1.16)}
.bears-road .undo {position:absolute;top:18px;left:calc(132px + var(--wb-w,96px));width:88px;height:88px;padding:9px;background:#fff6df;border-radius:22px;box-shadow:0 4px 0 #cfa86a}
.bears-road .aside {position:absolute;right:20px;bottom:16px}
.bears-road.left .tools {left:auto;right:18px}
.bears-road[data-stop="2"] .tools,.bears-road[data-stop="3"] .tools {left:auto;right:18px}
.bears-road[data-stop="2"] .aside,.bears-road[data-stop="3"] .aside {right:325px;left:auto}
.bears-road.left .undo {left:auto;right:calc(145px + var(--wb-w,96px))}
.bears-road .aside:after {content:"";position:absolute;right:55%;bottom:56%;width:66%;height:77%;background:center bottom/contain no-repeat url("assets/art/final/next/road/flag.webp");pointer-events:none}
@media(max-width:655px) {
  .bears-road .tools {left:4px;gap:1px}
  .bears-road.left .tools,.bears-road:is([data-stop="2"],[data-stop="3"]) .tools {left:auto;right:4px}
  .bears-road .tool {width:88px}
  .bears-road .aside {right:4px}
  .bears-road:is([data-stop="2"],[data-stop="3"],.left) .aside {left:4px;right:auto}
  .bears-road.left .undo {right:auto;left:8px}
  .bears-road .undo {left:calc(114px + var(--wb-w,64px))}
}
@media(max-width:365px) {
  .bears-road .aside {bottom:139px}
}
@media(min-width:656px) { .bears-road.left .aside {right:auto;left:20px} }
.bears-road .tool[hidden] {display:none}
.bears-road .tool:active {transform:translateY(3px)}
.bears-road.calm img {transition:none}
`;

async function loadArt() {
  const images = {};
  await Promise.all(Object.entries({ ...pictures, ...wallPictures, ...fruitPictures, flag: 'next/road/flag' }).map(async ([name, file]) => {
    const image = new Image();
    image.src = art + file + '.webp';
    try { await image.decode(); images[name] = image; } catch { /* the other poses can still play */ }
  }));
  return images;
}

function button(name, label, file, tap) {
  const b = node('button', 'tool ' + name);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  const img = new Image();
  img.src = art + file + '.webp';
  img.alt = '';
  img.draggable = false;
  b.append(img);
  return tapify(b, tap);
}

class RoadRoom {
  constructor(host) {
    this.alive = true;
    this.index = 0;
    this.heard = new Set();
    this.root = node('div', 'bears-road');
    host.append(this.root);
    const sheet = document.createElement('style');
    sheet.textContent = style;
    this.root.append(sheet);
  }

  async start(params) {
    const [plan, images, clearingArt] = await Promise.all([
      openRoad({rooms:{chase,house,make:makeOne}, chaseFirst:params?.act === 'chase'}), loadArt(), loadClearing()]);
    if (!this.alive) { await plan.leave(); return; }
    this.plan = plan;
    this.images = images;
    this.clearingArt = clearingArt;
    this.calm = quiet();
    this.root.classList.toggle('calm', this.calm);
    this.back = node('canvas', 'river');
    this.stage = node('canvas', 'page');
    this.stage.setAttribute('aria-label', 'Draw here');
    this.g = this.stage.getContext('2d');
    this.tools = node('div', 'tools');
    this.tools.setAttribute('role', 'group');
    this.tools.setAttribute('aria-label', 'Choose a crayon');
    this.tools.append(...crayon.map((name, i) => button('wax', name + ' crayon', 'riverlight/' + name, () => {
      if (!this.busy()) this.pick(i);
    })));
    this.pick(0);
    this.undo = button('undo', 'Take back my last line', 'ui/undo', () => this.act?.undo());
    this.aside = button('aside', 'Keep this for later', 'ui/page-arrow-right', () => {
      if (!this.busy() && this.act.state.side && !this.act.through) this.next();
    });
    this.home = homeButton();
    this.mute = muteButton();
    this.root.append(this.back, this.stage, this.tools, this.undo, this.aside, this.home, this.mute);
    paperTaps(this.root, () => this.leaving ? null : this.act,
      '.wax, .undo, .aside, .way-back, .mute');
    this.care = new CanvasCare(this.stage, { back: this.back, repaint: () => this.paintBack() });
    this.pen = new PenInput(this.stage, {
      allowFinger: !settings.get().penOnly, restingTouch: true, taps: true,
      whenPaperMoves: 'hold', laidOut: () => [this.W, this.H],
      onStrokeStart: p => this.down(p),
      onStrokeMove: p => this.act?.move(this.point(p)),
      onStrokeEnd: (_, info) => this.up(info),
    });
    this.off = bus.on('settings:changed', () => {
      this.pen.setAllowFinger(!settings.get().penOnly);
      this.root.classList.toggle('left', settings.get().handedness === 'left');
    });
    // Keep the two canvases in place until the next scene paints over them.
    this.panels = [this.tools, this.undo, this.aside, this.home, this.mute];
    this.resize = new ResizeObserver(() => {
      if (this.busy()) this.moved = true;
      else this.arrange();
    });
    this.resize.observe(this.root);
    this.hidden = () => {
      if (document.hidden && !this.leaving) void this.checkpoint();
    };
    document.addEventListener('visibilitychange', this.hidden);
    this.open();
    this.last = performance.now();
    this.tick = this.tick.bind(this);
    this.raf = requestAnimationFrame(this.tick);
  }

  pick(i) {
    this.index = i;
    [...this.tools.children].forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
  }
  open() {
    const state = this.plan.current();
    if (state.done) {
      // Keep the finished scene (including any interlude controls) intact
      // until the router accepts the checkpoint. A failed save can be retried.
      this.finished = true;
      void router.go('map', {}, { dir: 'right' });
      return;
    }
    this.interlude?.destroy?.();
    this.interlude = null;
    this.host?.remove();
    this.host = null;
    voice.newStep();
    for (const panel of this.panels) panel.style.display = state.interlude ? 'none' : '';
    if (state.interlude) {
      this.act = null;
      this.root.dataset.phase = 'interlude';
      this.root.dataset.stop = state.interlude;
      const host = this.host = node('div', 'road-interlude');
      host.style.cssText = 'position:absolute;inset:0;overflow:hidden';
      this.root.append(host);
      const onward = () => { if (this.alive && this.host === host) this.next(); };
      if (state.interlude === 'chase') this.lawn ||= chasePaintings();
      this.interlude = this.plan.interlude({
        host, plan: this.plan, onward, paintings: this.lawn, clearingArt: this.clearingArt,
      });
      return;
    }
    const Scene = SCENES[state.stop];
    const scene = new Scene(this.g, this.images, state, this.calm);
    this.act = new Stop(this.plan, scene, {
      sound: name => sfx.play(name),
      // A count waits for an answer. It would cancel a hint immediately.
      say: key => key === 'road_kept' ? voice.answer(key) : DADDY[key] ? voice.hint(DADDY[key], { was: key }) : voice.hint(key),
      over: () => { if ((this.cheers = (this.cheers || 0) + 1) <= 2) voice.answer('gu_road_yes'); },
      endHint: () => voice.newStep(),
      count: n => {
        if (n > 0 && n <= 10) {
          const gujarati = n === 10 || (state.visit ?? state.lap + 1) % 2 === 0;
          if (gujarati) voice.count(n);
          else voice.count(n, { language: 'en' });
        }
      },
      calm: this.calm, heard: this.heard, onward: () => this.next(),
    });
    this.root.dataset.stop = state.stop;
    this.arrange();
    this.mark();
  }
  next() {
    this.plan.next();
    this.open();
  }
  point({ x, y }) {
    return this.act.scene.L.toGap(x, y).map(v => Math.round(v * 1000) / 1000);
  }
  down(p) {
    if (!this.act || this.leaving) return;
    if (this.finished) { void router.go('map', {}, { dir: 'right' }); return; }
    // Consume the touch here. It never lands on the first frame of the lawn.
    if (this.act.through) { this.act.tapArrival(); return; }
    if (!this.act || this.finished) return;
    voice.handDown();
    this.act.begin(this.point(p), INKS[this.index]);
    bus.emit('stroke:start', { screen: 'draw-room' });
  }
  up(info) {
    if (!this.act?.live) return;
    this.act.end(info);
    this.lawn ||= chasePaintings();
    bus.emit('stroke:end', { screen: 'draw-room' });
    if (this.moved) this.arrange();
    this.mark();
  }
  mark() {
    const act = this.act;
    if (!act) return;
    const hideAside = !act.state.side || act.state.pending || this.busy() || act.through;
    if (this.undo.hidden !== !act.canUndo) this.undo.hidden = !act.canUndo;
    if (this.aside.hidden !== hideAside) this.aside.hidden = hideAside;
    if (this.root.dataset.phase !== act.phase) this.root.dataset.phase = act.phase;
  }
  arrange() {
    if (!this.act || !this.alive) return;
    const W = this.root.clientWidth, H = this.root.clientHeight;
    if (!W || !H) return;
    this.moved = false;
    this.W = W;
    this.H = H;
    this.act.scene.layout(W, H);
    this.scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3900000 / (W * H)));
    for (const c of [this.back, this.stage]) {
      c.width = Math.round(W * this.scale);
      c.height = Math.round(H * this.scale);
    }
    this.root.classList.toggle('left', settings.get().handedness === 'left');
    this.paintBack();
  }
  paintBack() {
    if (!this.act) return;
    const g = this.back.getContext('2d');
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    this.act.scene.backdrop(g);
    const { flag } = this.images;
    if (this.act.state.returning && flag) {
      // The same little flag as on the side path and the Stick House.
      const { W, H, grass } = this.act.scene.L;
      const h = Math.min(H*.119, W*.115), w = h*flag.width/flag.height;
      const x = [2,3].includes(this.act.state.stop) ? W-w-W*.022 : W*.018;
      const y = [2,3].includes(this.act.state.stop) ? H*.32 : grass ?? H*.65;
      g.drawImage(flag, x, y-h, w, h);
    }
  }
  tick(now) {
    if (!this.alive) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(64, now - this.last);
    this.last = now;
    if (this.finished || this.leaving || document.hidden || session.isBreakLocked?.() || !this.act?.scene.L) return;
    if (!this.busy()) this.act.update(dt);
    if (this.finished || !this.act) return;
    this.mark();
    this.care.check(now, this.busy());
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.stage.width, this.stage.height);
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    this.act.scene.paint(this.act);
  }
  busy() { return !!(this.pen?.drawing || this.pen?.holding || this.interlude?.busy?.()); }
  async checkpoint() {
    this.up({ cancelled: true });
    try {
      if (await this.interlude?.checkpoint?.() === false) return false;
      await this.plan?.checkpoint();
      return true;
    }
    catch { return false; }
  }
  async leave() {
    if (this.leaving) return this.leaving;
    this.up({ cancelled: true });
    voice.leave();
    this.leaving = (async () => {
      if (await this.interlude?.checkpoint?.() === false) return false;
      return this.plan?.leave();
    })();
    try {
      if (await this.leaving !== false) return true;
    } catch { /* keep her exact page open on a failed write */ }
    this.leaving = null;
    return false;
  }
  destroy() {
    this.alive = false;
    void this.leave();
    cancelAnimationFrame(this.raf);
    this.resize?.disconnect();
    this.pen?.destroy();
    this.off?.();
    this.interlude?.destroy?.();
    document.removeEventListener('visibilitychange', this.hidden);
    this.home?.destroy?.();
    this.mute?.destroy?.();
    this.root.remove();
  }
}

let room;
export default {
  id: 'draw-room',
  async mount(host,params) { room = new RoadRoom(host); await room.start(params); },
  unmount() { room?.destroy(); room = null; },
  async beforeLeave() { return room ? room.leave() : true; },
  async beforeBreak() { return room ? room.checkpoint() : true; },
  onBack() { void router.go('map', {}, { dir: 'right' }); },
  busy() { return !!room?.busy(); },
  breakBusy() { return !!room?.busy(); },
  get room() { return room; },
};
