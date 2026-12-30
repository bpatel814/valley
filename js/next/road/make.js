import { homeButton, muteButton } from '../../world/router.js';
import { CanvasCare } from '../../world/canvas-care.js';
import { PenInput } from '../../engine/pen.js';
import { pageMemory, restingPress } from '../../engine/hands.js';
import sfx from '../../audio/sfx.js';
import bus from '../../world/bus.js';
import session from '../../state/session.js';
import settings from '../../state/settings.js';
import { idleClock, TRY } from '../timing.js';
import { handDown } from '../voice.js';
import { paperTaps } from '../paper-tap.js';
import { readLine } from '../draw/way.js';
import { BLUE, friends, NARROW, WIDE, crossing, daddyLine, roomFor, storeLine, validMake } from './make-model.js';
import { art, dad, landscape, loadRiver, MakeScene, LAND, SETTLED } from './make-paint.js';

export { validMake };
const css = `
.make-one {position:absolute;inset:0;overflow:hidden;background:#b9dcf4;touch-action:none;user-select:none;-webkit-user-select:none;--chip:clamp(68px,12vmin,116px)}
.make-one canvas {position:absolute;inset:0;display:block;width:100%;height:100%;touch-action:none}
.make-one .mute .control-caption {display:none}
.make-one .mute.btn {grid-template-rows:1fr}
.make-one .mo {position:absolute;padding:0;border:none;touch-action:none;background:none;filter:drop-shadow(0 3px 2px #4b281974)}
.make-one .mo img {width:100%;height:100%;object-fit:contain;pointer-events:none}
.make-one .mo-choice {width:var(--chip);height:var(--chip);top:3%;transform:translateX(-50%);border-radius:50%;border:4px solid #ffffef;background:#fffae6de;padding:5px}
.make-one .mo-choice[aria-pressed=true] {background:#ffeaa1;border-color:#ffbd48;box-shadow:0 0 0 4px #fff9dc}
.make-one .mo-choice[aria-pressed=true] img {filter:drop-shadow(0 2px 1px #864a217a)}
.make-one .mo-both img:first-child {position:absolute;left:6%;width:88%;top:21%;height:81%}
.make-one .mo-both img:last-child {position:absolute;left:6%;width:50%;top:-8%;height:59%}
.make-one .mo-dad {bottom:4%;right:3%;width:calc(var(--chip)*1.45);height:calc(var(--chip)*1.45);padding:3px;background:#fff5cf;border-radius:50%;border:5px solid #ffc059;box-shadow:0 0 0 4px #fff9dc}
.make-one .mo-dad img {width:110%;height:110%;transform:translate(-4%,-8%)}
.make-one .mo-dad:not([data-pose=draw]) img {width:90%;height:90%;transform:none}
.make-one .mo-dad:disabled {background:#fff7debb;border-color:#fff9dc}
.make-one .mo-dad[data-spent=true] {opacity:.46}
.make-one .mo-bank {display:flex;width:clamp(110px,16vmin,165px);height:clamp(60px,9vmin,94px);transform:translate(-50%,-50%);align-items:center;cursor:ew-resize}
.make-one .mo-bank img {width:50%}
.make-one .mo-draw {left:2%;bottom:3%;width:var(--chip);height:var(--chip);filter:var(--wb-halo)}
.make-one .mo-undo,.make-one .mo-next {bottom:5%;width:clamp(62px,9vmin,88px);height:clamp(62px,9vmin,88px)}
.make-one .mo-undo {left:calc(3% + var(--chip))}
.make-one .mo-next {bottom:auto;top:4%;right:calc(4% + var(--disc-w,72px))}
html.hand-left .make-one .mo-next {right:auto;left:4%}
.make-one .mo-bank:active {filter:brightness(1.08)}
@media(max-width:590px){
  .make-one .mo-choice {top:max(16%,100px)}
  .make-one .mo-bank {width:100px;height:54px}
  .make-one .mo-next {top:var(--gutter)}
}
`;

export function makeOne({ host, plan, onward }) {
  const s = plan.current().make;
  if (!validMake(s)) throw Error('Cannot open the saved river.');
  const root = document.createElement('div');
  root.className = 'make-one';
  const style = document.createElement('style');
  style.textContent = css;
  const home = homeButton(), mute = muteButton();
  const sky = document.createElement('canvas'), stage = document.createElement('canvas');
  stage.setAttribute('aria-label', 'Draw a blue bridge or give Daddy a turn');
  root.append(style, sky, stage, home, mute);
  host.append(root);
  const g = stage.getContext('2d'), bg = sky.getContext('2d');
  const care = new CanvasCare(stage, { back: sky, repaint: backdrop });
  const elapsed = idleClock();
  let alive = true, leaving = false, scene, L, frame, pen, drag, live, page, moved, turn;
  let time = Infinity, drawTime = 0, pending = Promise.resolve(true), cue = 0, dirty = false;
  const busy = () => !!(drag || live || pen?.drawing || pen?.holding);
  const blocked = () => !scene || leaving || !alive || document.hidden || session.isBreakLocked();
  const taps = { get busy() { return busy() || blocked(); } };
  paperTaps(root, () => taps, '.mo:not(.mo-bank),.home,.mute');
  const heard = new Set();
  const save = async () => {
    try { return await plan.checkpoint() !== false; }
    catch { return false; } // The enclosing room retries before closing.
  };
  function button(name, label, files, action) {
    const b = document.createElement('button');
    b.className = 'mo mo-' + name;
    b.type = 'button';
    b.setAttribute('aria-label', label);
    for (const file of files) {
      const img = new Image();
      img.src = art + file + '.webp';
      img.alt = '';
      img.draggable = false;
      b.append(img);
    }
    if (action) b.addEventListener('click', () => { if (!blocked() && !busy()) action(); });
    root.append(b);
    return b;
  }
  const bear = 'riverlight/bear-reach', engine = 'next/fire/engine-calm';
  const choices = friends.map((who, i) => {
    const b = button('choice', ['Bear', 'Elephant', 'Both'][i], [[bear], [engine], [engine, bear]][i], () => {
      if (s.who === who) return;
      s.who = who;
      change();
    });
    b.style.left = 'calc(50% + ' + (i - 1) * 1.24 + ' * var(--chip))';
    b.classList.add('mo-' + who);
    return b;
  });
  function giveDaddyTurn() {
    if (!turn) return;
    s.tries++;
    s.lines.push(turn);
    change(scene.calm ? TRY : 860, true);
  }
  // Keep the button images separate. Their CSS sizes must never change
  // the intrinsic sizes used by the canvas painter.
  const poses = Object.keys(dad);
  const daddy = button('dad', 'Daddy draws one line', Object.values(dad), giveDaddyTurn);
  const showDad = pose => {
    daddy.dataset.pose = pose;
    poses.forEach((key, i) => { daddy.children[i].hidden = pose !== key; });
  };
  showDad('draw');
  const undo = button('undo', 'Take back the last line', ['ui/undo'], () => {
    if (!s.lines.pop()) return;
    sfx.play('ink_undo');
    change();
  });
  button('draw', 'Draw your own line', ['riverlight/blue'], () => {
    if (cue || time < SETTLED) return;
    cue = 1300;
    paint();
  });
  const bank = button('bank', 'Drag the far bank, or tap to make the river narrower or wider',
    ['ui/page-arrow-left', 'ui/page-arrow-right']);
  button('next', 'Carry on down the road', ['ui/page-arrow-right'], async () => {
    leaving = true;
    // A previously successful save may now be stale after a restore.
    pending = save();
    if (await pending && alive) onward();
    else leaving = false;
  });
  function change(wait = TRY, fromDad = false) {
    cue = 0;
    pending = save();
    time = s.lines.length ? -wait : Infinity;
    drawTime = fromDad && !scene.calm ? wait : 0;
    prepare();
    paint();
  }
  function prepare() {
    page = crossing(s);
    scene.prepare(page, s.who);
    turn = daddyLine(s, page);
    choices.forEach((b, i) => b.setAttribute('aria-pressed', String(s.who === friends[i])));
    undo.hidden = !s.lines.length;
  }
  function paint() {
    if (!L) return;
    const elapsed = drag || live ? -1 : time;
    const drawing = drawTime && elapsed < 0 && !live && !drag ? Math.max(.001, 1 + elapsed / drawTime) : 0;
    scene.render({ time: elapsed, drawing, live, moving: !!drag, cue });
    const { result: r } = page;
    const waiting = time < SETTLED;
    daddy.disabled = waiting || !turn;
    daddy.dataset.spent = String(!waiting && !turn && !r.solved);
    const pose = drawing ? 'red' : elapsed < LAND ? 'draw' : r.solved ? 'proud'
      : elapsed < SETTLED && r.depth && !scene.calm ? 'soaked' : scene.daddyAt ? 'red'
        : turn ? 'draw' : 'think';
    if (daddy.dataset.pose !== pose) showDad(pose);
    root.dataset.phase = drag ? 'bank' : live ? 'drawing' : drawing ? 'daddy' : waiting ? 'trying'
      : r.solved ? 'through' : s.lines.length ? 'mark' : 'ready';
  }
  function backdrop() {
    if (!L) return;
    bg.setTransform(sky.width / L.w, 0, 0, sky.height / L.h, 0, 0);
    scene.backdrop(bg);
    bank.style.left = Math.min(L.w - bank.offsetWidth / 2 - 5, L.left + L.width + L.size * .54) + 'px';
    bank.style.top = (L.grass + L.size * .56) + 'px';
  }
  function arrange() {
    const w = root.clientWidth, h = root.clientHeight;
    if (!scene || !w || !h) return;
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3900000 / (w * h)));
    for (const c of [sky, stage]) {
      c.width = Math.round(w * scale);
      c.height = Math.round(h * scale);
      c.getContext('2d').setTransform(c.width / w, 0, 0, c.height / h, 0, 0);
    }
    moved = false;
    scene.L = L = landscape(w, h, s.span);
    backdrop();
    paint();
  }
  function tick(now) {
    if (!alive) return;
    frame = requestAnimationFrame(tick);
    const dt = elapsed(busy(), document.hidden || blocked());
    if (!L) return;
    if (moved && !busy()) arrange();
    if (dirty) { paint(); dirty = false; }
    if (!dt) return;
    const before = care.mended;
    care.check(now);
    if (before !== care.mended) g.setTransform(stage.width / L.w, 0, 0, stage.height / L.h, 0, 0);
    if (time < 3100 || cue || before !== care.mended) {
      cue = Math.max(0, cue - dt);
      const land = scene.calm ? 1 : LAND;
      if (time < land && time + dt >= land) {
        const r = page.result;
        if (r.solved) sfx.play('success');
        else if (!heard.has(r.why)) {
          heard.add(r.why);
          sfx.play(scene.missSound(r));
        }
      }
      time += dt;
      paint();
    }
  }

  function slide(x) {
    s.span = Math.max(NARROW, Math.min(WIDE, Math.round(drag.span + 1000 * (x - drag.x) / L.unit)));
    scene.L = L = landscape(L.w, L.h, s.span);
    // Reproject the ink, but do not run bridge physics on every pixel.
    scene.lines = s.lines.map(l => ({ ...l, p: l.p.map(q => q.map(n => n / s.span)) }));
    scene.state = { ...page.state, free: (s.who === 'both' ? 390 : 520) / s.span };
    backdrop();
    paint();
  }
  function move(e) {
    if (!drag || drag.id !== e.pointerId) return;
    if (Math.abs(e.clientX - drag.x) > 5) drag.moved = true;
    if (drag.moved) slide(e.clientX);
  }
  function end(e) {
    if (!drag || drag.id !== e.pointerId) return;
    if (e.type === 'pointerup') {
      move(e);
      if (!drag.moved && drag.direction) slide(drag.x + drag.direction * L.unit * .14);
    }
    finishDrag();
  }
  function finishDrag() {
    if (!drag) return;
    const before = drag.span;
    drag = null;
    if (s.span !== before) change();
    else { scene.prepare(page, s.who); paint(); }
  }
  function grab(e, direction) {
    if (blocked() || !L || busy() || e.button !== 0) return;
    handDown();
    drag = { id: e.pointerId, type:e.pointerType, x: e.clientX, span: s.span, direction };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* window receives the lift */ }
  }
  bank.addEventListener('pointerdown', e => {
    const rect = bank.getBoundingClientRect();
    grab(e, e.clientX - rect.left < rect.width / 2 ? -1 : 1);
  });
  // The whole rock below the grassy lip is a handle. A bridge can still
  // start on the far bank, and a stroke in progress can end anywhere.
  stage.addEventListener('pointerdown', e => {
    if (!L) return;
    if (e.pointerType === 'pen') {
      if (drag?.type === 'touch') finishDrag();
      return;
    }
    const rect = stage.getBoundingClientRect();
    if (e.clientX - rect.left < L.left + L.width + L.ink ||
      e.clientY - rect.top < L.grass + L.size * .24) return;
    // Canvas contacts normally go through PenInput. Dragging the rock
    // is a control instead, so give it the page's ordinary palm guard.
    const contact = pageMemory(document).live.get(e.pointerId);
    if (contact && restingPress(contact)) return;
    grab(e, 0);
    if (drag) e.stopImmediatePropagation();
  }, true);
  bank.addEventListener('lostpointercapture', end);
  stage.addEventListener('lostpointercapture', end);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  window.addEventListener('pointermove', move);
  window.addEventListener('blur', finishDrag);

  function down(p) {
    if (blocked() || drag || !L || !roomFor(s, BLUE)) return;
    handDown();
    cue = 0;
    const hit = scene.daddyAt && Math.abs(p.x - scene.daddyAt[0]) < L.size * .42
      && Math.abs(p.y - scene.daddyAt[1]) < L.size * .6;
    live = { c: BLUE, p: [L.toGap(p)], hit };
    bus.emit('stroke:start', { screen: 'draw-room' });
  }
  function extend(p) {
    if (!live) return;
    const q = L.toGap(p), [x, y] = live.p.at(-1);
    if (Math.hypot(q[0] - x, q[1] - y) < .005) return;
    live.p.push(q);
    dirty = true;
  }
  function lift({ cancelled, discarded } = {}) {
    if (!live) return;
    const line = live;
    live = null;
    bus.emit('stroke:end', { screen: 'draw-room' });
    const kept = storeLine(s, BLUE, line.p);
    if (discarded || readLine(kept.p.map(q => q.map(v => v / s.span))).tap) {
      if (line.hit && !cancelled && !discarded && !daddy.disabled) giveDaddyTurn();
      else paint();
      return;
    }
    s.lines.push(kept);
    change(cancelled ? 4000 : TRY);
  }
  const observer = new ResizeObserver(() => {
    if (!scene) return;
    if (L && L.w === root.clientWidth && L.h === root.clientHeight) return;
    finishDrag();
    if (busy()) { moved = true; return; }
    arrange();
  });
  const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion')
    || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const off = bus.on('settings:changed', () => {
    pen?.setAllowFinger(!settings.get().penOnly);
    if (scene) scene.calm = calm();
  });
  void loadRiver().then(images => {
    if (!alive) return;
    scene = new MakeScene(g, images, {}, calm());
    prepare();
    arrange();
    observer.observe(root);
    pen = new PenInput(stage, {
      allowFinger: !settings.get().penOnly, restingTouch: true, taps: true, whenPaperMoves: 'hold',
      laidOut: () => [L?.w, L?.h], onStrokeStart: down, onStrokeMove: extend,
      onStrokeEnd: (_, info) => lift(info),
    });
    frame = requestAnimationFrame(tick);
  });
  async function checkpoint() {
    finishDrag();
    lift({ cancelled: true });
    if (!(await pending)) pending = save();
    return pending;
  }
  return {
    busy, checkpoint,
    destroy() {
      alive = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      pen?.destroy();
      off();
      home.destroy?.();
      mute.destroy?.();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('blur', finishDrag);
      root.remove();
    },
  };
}
