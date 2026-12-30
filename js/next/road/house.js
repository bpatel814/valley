import { homeButton, muteButton } from '../../world/router.js';
import { CanvasCare } from '../../world/canvas-care.js';
import { paintKit } from '../../world/river-paint.js';
import settings from '../../state/settings.js';
import session from '../../state/session.js';
import sfx from '../../audio/sfx.js';
import { paperTaps } from '../paper-tap.js';
import { idleClock, NOTICE, SHAPE_AFTER } from '../timing.js';
import { clearing, pieces, poseOf, rotate, turn, placed, position, distance, settle,
  bedtime, bringForward, FOREGROUND, carried, hem } from './house-model.js';
import { loadClearing, meadow, stick, sleepy, showHand } from './house-paint.js';

const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion')
  || matchMedia('(prefers-reduced-motion: reduce)').matches;
const inside = (p, q, dx, dy) => Math.abs(p.x - q.x) < dx && Math.abs(p.y - q.y) < dy;

export function house({ host, plan, onward, clearingArt }) {
  const state = plan.current();
  const kept = state.house;
  const places = kept.places ??= {};
  const list = pieces(state.sticks, places);
  const room = document.createElement('div');
  room.className = 'stick-house';
  room.style.visibility = 'hidden';
  const style = document.createElement('style');
  style.textContent = `
    .stick-house {position:absolute;inset:0;overflow:hidden;background:#79609d;touch-action:none;-webkit-user-select:none;user-select:none}
    .stick-house canvas {position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
    .stick-house .home,.stick-house .mute {position:absolute;z-index:1}
    .stick-house .mute .control-caption {display:none}
  `;
  const sky = document.createElement('canvas'), stage = document.createElement('canvas');
  stage.setAttribute('aria-label', 'Build a home for Bear. Drag a stick or tap to turn it. Carry Bear to bed.');
  const home = homeButton(), mute = muteButton();
  room.append(style, sky, stage, home, mute);
  host.append(room);

  const g = stage.getContext('2d'), bg = sky.getContext('2d');
  const care = new CanvasCare(stage, { back: sky, repaint });
  const elapsed = idleClock(), shown = new Set();
  let asleep = kept.asleep === state.visit, sleepTime = Infinity, idle = 0;
  let alive = true, images, kit, L, drag, frame, built, cart, cue, entering = false;
  let roof, looked = false, looking = 0;
  const taps = { get busy() { return !alive || !!drag || entering || session.isBreakLocked(); } };
  paperTaps(room, () => taps, '.home,.mute');

  function arrange() {
    const w = room.clientWidth, h = room.clientHeight;
    if (!images || !w || !h || (L?.w === w && L?.h === h)) return;
    finish(true);
    L = clearing(w, h);
    cue = null;
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3900000 / (w * h)));
    for (const c of [sky, stage]) {
      c.width = Math.round(dpr * w);
      c.height = Math.round(dpr * h);
    }
    repaint();
  }

  function repaint() {
    if (!L) return;
    built = [];
    cart = null;
    for (const item of list) {
      const pose = poseOf(item, places);
      if (item === drag?.item) continue;
      if (placed(pose)) built.push({ item, pose, shape: rotate(item, pose) });
      else cart = item; // newest goes on top
    }
    const front = kept.front || [];
    built.sort((a, b) => front.indexOf(a.item.id) - front.indexOf(b.item.id));
    if (cart) {
      const item = cart, pose = poseOf(item, places);
      cart = { item, pose, shape: rotate(item, pose) };
    }
    bg.setTransform(sky.width / L.w, 0, 0, sky.height / L.h, 0, 0);
    bg.clearRect(0, 0, L.w, L.h);
    roof = hem(drag?.item && placed(drag.pose) ? [...built, drag] : built);
    meadow(bg, images, L, built, cart, state, asleep, drag, roof);
    paint();
    room.style.visibility = '';
  }

  function paint() {
    g.setTransform(stage.width / L.w, 0, 0, stage.height / L.h, 0, 0);
    g.clearRect(0, 0, L.w, L.h);
    if (drag?.item) stick(g, kit, L, drag.shape, position(L, drag.shape, drag.pose), true);
    sleepy(kit, L, drag?.bear ? drag.point : null, asleep, sleepTime, looking);
    if (cue) showHand(g, kit, L, cue.from, cue.to, cue.ms, calm());
  }

  function suggest() {
    if (asleep || drag || cue) return;
    const build = cart && !shown.has('stick') && (!built.length || idle < SHAPE_AFTER);
    const kind = build ? 'stick' : 'bear';
    if (shown.has(kind) || (!build && (!built.length || idle < SHAPE_AFTER))) return;
    shown.add(kind);
    if (build) {
      const { shape, pose } = cart;
      const where = position(L, shape, pose);
      const pts = shape.lines[0].p, mid = Math.floor(pts.length / 2);
      const [x, y] = pts[mid].map((v, i) => (v + pts[Math.floor((pts.length - 1) / 2)][i]) / 2);
      cue = { from: { x: where.x + x * where.scale, y: where.y + y * where.scale },
        to: L.page({ x: 0, y: -.355 }), ms: 0 };
    } else cue = { from: L.bear, to: L.bed, ms: 0 };
  }

  function tick(now) {
    if (!alive) return;
    frame = requestAnimationFrame(tick);
    const hidden = document.hidden || session.isBreakLocked();
    const dt = elapsed(!!drag, hidden);
    if (hidden || !L || drag) return;
    const repairs = care.mended;
    care.check(now);
    let changed = care.mended !== repairs;
    if (looking) {
      looking = Math.max(0, looking - dt);
      if (!looking) changed = true;
    }
    idle += dt;
    if (idle >= NOTICE) suggest();
    if (cue) {
      cue.ms += dt;
      if (cue.ms > 2200) cue = null;
      changed = true;
    }
    if (sleepTime < 1400) {
      sleepTime = calm() ? Infinity : sleepTime + dt;
      changed = true;
    }
    if (changed) paint();
  }

  function pick(p) {
    const { unit, load } = L;
    if (cart && (distance(cart.shape, position(L, cart.shape, cart.pose), p) <= 44 ||
      inside(p, { x: load.x, y: load.y + .083 * unit }, .146 * unit, .138 * unit))) return cart;
    if (looking && inside(p, L.bed, .105 * unit, .19 * unit)) return { bear: true, onBed: true };
    if (!asleep && inside(p, L.bear, Math.max(44, .114 * unit), .135 * unit)) return { bear: true };
    let best = 45, found;
    // Prefer the visible foreground when several attempts cross.
    for (let i = built.length - 1; i >= 0; i--) {
      if (i < built.length - FOREGROUND && found) break;
      const piece = built[i];
      const { shape, pose } = piece;
      const d = distance(shape, position(L, shape, pose), p);
      if (d < best) { best = d; found = piece; }
    }
    return found;
  }

  const point = e => {
    const r = stage.getBoundingClientRect();
    return { x: (e.clientX - r.left) * L.w / r.width, y: (e.clientY - r.top) * L.h / r.height };
  };
  function down(e) {
    if (!L || drag || entering || e.button !== 0 || session.isBreakLocked()) return;
    cue = null;
    idle = 0;
    const start = point(e), target = pick(start);
    if (!target) { paint(); return; }
    looking = 0;
    const at = target.onBed ? L.bed : target.bear ? L.bear : position(L, target.shape, target.pose);
    drag = { ...target, start, at, id: e.pointerId, point: at };
    try { stage.setPointerCapture(e.pointerId); } catch { /* window still gets the lift */ }
    if (target === cart) {
      // Keep the cart underneath her hand as she lifts the top stick.
      drag.fromCart = true;
    }
    repaint();
  }
  function move(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const p = point(e), { start, at } = drag;
    const dx = p.x - start.x, dy = p.y - start.y;
    if (!drag.moved && Math.hypot(dx, dy) < 10) return;
    drag.moved = true;
    if (drag.fromCart && !carried(L, dx, dy)) {
      drag.pose = poseOf(drag.item, places);
      paint();
      return;
    }
    drag.point = { x: at.x + dx, y: at.y + dy };
    if (drag.item) {
      drag.pose = settle(drag.shape, { ...drag.pose, ...L.field(drag.fromCart ? p : drag.point) });
    }
    paint();
  }

  function finish(cancelled) {
    if (!drag) return;
    const d = drag;
    drag = null;
    idle = 0;
    let changed = false;
    // Still in the cart. A wobble is neither a drop nor a tap to turn.
    const wobble = d.fromCart && d.moved && !placed(d.pose);
    if (d.item && !wobble && (d.moved || !cancelled)) {
      const pose = d.moved ? d.pose : turn(d.pose);
      if (d.fromCart && d.moved) shown.add('stick');
      places[d.item.id] = settle(rotate(d.item, pose), pose);
      if (placed(pose)) kept.front = bringForward(kept.front, d.item.id);
      if (d.moved && !cancelled) sfx.play('place');
      changed = true;
    } else if (d.bear && d.moved && !cancelled) {
      const choice = bedtime(L, d.point, built.length > 0, looked);
      if (choice === 'look') {
        // He sits up to look at the cart once. The next trip to bed can
        // always be under the stars, even if she leaves every stick there.
        looked = true;
        looking = 1250;
      } else if (choice === 'sleep') {
        kept.asleep = state.visit;
        asleep = true;
        sleepTime = calm() ? Infinity : 0;
        changed = true;
      }
    }
    if (changed) void plan.checkpoint().catch(() => {}); // leave retries, and refuses to lose the page
    repaint();
  }

  function end(e) {
    if (!drag || drag.id !== e.pointerId) return;
    if (e.type === 'pointerup') move(e);
    finish(e.type !== 'pointerup');
  }
  stage.addEventListener('pointerdown', down);
  stage.addEventListener('lostpointercapture', end);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  // Ordinary Home during building keeps this exact clearing open for later.
  // After bedtime only the child chooses when the visit ends.
  home.addEventListener('click', e => {
    if (!drag && (!asleep || entering)) return;
    e.stopImmediatePropagation();
    if (!drag) { entering = true; onward(); }
  }, true);

  const observer = new ResizeObserver(arrange);
  observer.observe(room);
  function start(loaded) {
    if (!alive) return;
    images = loaded;
    kit = paintKit(g, images);
    arrange();
    frame = requestAnimationFrame(tick);
  }
  if (clearingArt && !clearingArt.then) start(clearingArt);
  else void (clearingArt || loadClearing()).then(start);
  return {
    busy: () => !!drag,
    checkpoint() { finish(true); },
    destroy() {
      alive = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      home.destroy?.();
      mute.destroy?.();
      room.remove();
    },
  };
}
