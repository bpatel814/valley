import { homeButton, muteButton, tapify } from '../../world/router.js';
import bus from '../../world/bus.js';
import settings from '../../state/settings.js';
import session from '../../state/session.js';
import sfx from '../../audio/sfx.js';
import { PenInput } from '../../engine/pen.js';
import { CanvasCare } from '../../world/canvas-care.js';
import * as voice from '../voice.js';
import { paperTaps } from '../paper-tap.js';
import { CHASE_FILES } from '../draw/chase.js';
import { Lawn } from './chase-run.js';
export { validChase } from './chase-run.js';

const art = 'assets/art/final/';
const files = {
  ...CHASE_FILES, splash: 'riverlight/splash',
  yard: 'next/fire/yard', 'yard-tall': 'next/fire/yard-tall',
};
const css = `
.road-lawn { position:absolute; inset:0; overflow:hidden; background:#b5d98d; touch-action:none }
.road-lawn:not([data-phase]) { visibility:hidden }
.road-lawn canvas { position:absolute; inset:0; width:100%; height:100%; touch-action:none }
.road-lawn .road-on { position:absolute; right:18px; bottom:16px; width:100px; height:100px;
  border:none; padding:0; background:none; filter:drop-shadow(0 4px 3px #45220b66) }
.road-lawn .road-on img { width:100%; height:100%; object-fit:contain; pointer-events:none }
.road-lawn .road-on:active { transform:translateY(3px) }
`;

export async function chasePaintings() {
  const images = {};
  await Promise.all(Object.entries(files).map(async ([key, path]) => {
    try {
      const image = new Image();
      image.src = art + path + '.webp';
      await image.decode();
      images[key] = image;
    } catch { /* allow a missing pose */ }
  }));
  return images;
}

export function chase({ host, plan, onward, paintings = chasePaintings() }) {
  const state = plan.current();
  const root = document.createElement('div');
  root.className = 'road-lawn';
  const styles = document.createElement('style');
  styles.textContent = css;
  const home = homeButton(), mute = muteButton();
  const stage = document.createElement('canvas'), back = document.createElement('canvas');
  const ctx = stage.getContext('2d');
  const care = new CanvasCare(stage, { back, repaint });
  stage.setAttribute('aria-label', 'Run in loops with the wool');
  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'road-on';
  next.hidden = true;
  next.setAttribute('aria-label', 'Keep walking with Bear');
  const arrow = new Image();
  arrow.src = art + 'ui/page-arrow-right.webp';
  arrow.alt = '';
  next.append(arrow);
  tapify(next, () => {
    if (!alive || busy() || next.hidden) return;
    record();
    if (state.chase?.resume?.finish) delete state.chase.resume;
    onward();
  });
  root.append(styles, back, stage, home, mute, next);
  host.append(root);

  let alive = true, scene, frame, last, painted, scale, moved = false, drawing = false;
  const point = p => scene.L.toGap(p.x, p.y);
  const pen = new PenInput(stage, {
    allowFinger: !settings.get().penOnly, restingTouch: true, taps: true,
    whenPaperMoves: 'hold', laidOut: () => [scene?.L?.W, scene?.L?.H],
    onStrokeStart(p) {
      if (!scene?.L || paused()) return;
      drawing = true;
      voice.handDown();
      scene.begin(point(p));
      bus.emit('stroke:start', { screen: 'bears-road' });
    },
    onStrokeMove(p) { if (drawing) scene.extend(point(p)); },
    onStrokeEnd() {
      if (lift()) save();
      if (moved) layout();
    },
  });
  const busy = () => pen.drawing || pen.holding;
  const taps = { get busy() { return !alive || busy(); } };
  paperTaps(root, () => taps, '.road-on, .way-back, .mute');
  const paused = () => document.hidden || session.isBreakLocked?.();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => reduced.matches || settings.get().reducedMotion ||
    document.documentElement.classList.contains('reduced-motion');
  function preferences() {
    pen.setAllowFinger(!settings.get().penOnly);
    if (scene) scene.calm = calm();
    painted = null;
  }
  const off = bus.on('settings:changed', preferences);
  reduced.addEventListener('change', preferences);
  const observer = new ResizeObserver(layout);
  observer.observe(root);

  function lift() {
    if (!drawing) return false;
    drawing = false;
    bus.emit('stroke:end', { screen: 'bears-road' });
    return scene.lift();
  }
  function record() {
    if (scene?.L && alive) state.chase = scene.snapshot();
  }
  function save() {
    record();
    // Road retries a failed write at the next action and guards its exit.
    void plan.checkpoint().catch(() => {});
  }
  function repaint() {
    if (!scene?.L) return;
    const g = back.getContext('2d');
    g.setTransform(scale, 0, 0, scale, 0, 0);
    scene.paintBack(g);
  }
  function layout() {
    if (!scene || !alive) return;
    if (busy()) { moved = true; return; }
    const W = root.clientWidth, H = root.clientHeight;
    if (!W || !H) return;
    moved = false;
    painted = null;
    scene.layout(W, H);
    scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3900000 / (W * H)));
    for (const c of [stage, back]) {
      c.width = Math.round(W * scale);
      c.height = Math.round(H * scale);
    }
    repaint();
  }
  function tick(now) {
    if (!alive) return;
    frame = requestAnimationFrame(tick);
    const dt = Math.max(0, Math.min(64, now - last));
    last = now;
    if (paused()) return;
    if (moved && !busy()) layout();
    if (!scene.L) return;
    scene.update(dt);
    if (next.hidden && scene.canContinue) next.hidden = false;
    const mended = care.mended;
    care.check(now, busy());
    if (scene.clock === painted && care.mended === mended && !busy()) return;
    painted = scene.clock;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, scene.L.W, scene.L.H);
    scene.paint();
    if (root.dataset.phase !== scene.phase) root.dataset.phase = scene.phase;
  }
  void paintings.then(images => {
    if (!alive) return;
    scene = new Lawn({
      ctx, images, chase: state.chase, calm: calm(), changed: save,
      say: key => {
        const own = { chase_get: 'gu_chase_get', chase_wound: 'gu_chase_tied' }[key];
        if (!busy()) voice.hint(own || key, own && { was: key });
      },
      play: key => sfx.play(key),
      count: n => voice.count(n, { character: 'daddy', language: n < 10 && state.visit % 2 ? 'en' : 'gu' }),
    });
    layout();
    last = performance.now();
    frame = requestAnimationFrame(tick);
  });

  return {
    busy,
    checkpoint() {
      // The parent checkpoints this same plan immediately afterwards.
      lift();
      record();
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      off();
      reduced.removeEventListener('change', preferences);
      lift();
      pen.destroy();
      home.destroy?.();
      mute.destroy?.();
      voice.leave();
      root.remove();
    },
  };
}
