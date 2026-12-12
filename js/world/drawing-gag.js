// Her drawing comes alive first. Wait for praise to finish, bring on the family
// and play the joke. Hold the last picture. A tap repeats just the joke.
//
// Paintings only (assets/art/final/people/...); her drawing is her own painted PNG,
// cut to its edges. Effects follow the action, including delayed answers.
import sfx, { familyCue } from '../audio/sfx.js';
import speech from '../audio/speech.js';
import { GAG_POSES, flatSteps } from '../data/drawing-gags.js';

const ART = 'assets/art/final/';
const PERSON_HEIGHT = 0.8;        // of the stage, for a standing grown-up
// Her drawing's own motion (drawing-alive.js) plays about 2.2 s; the person walks in
// a little over a second into it (Dec 10 night: an outside review found the wait
// before the joke too long), and never before the praise line has finished.
const FIRST_PLAY_MS = 1100;
const DRESS_MS = 1700;            // drawing-alive.js: a dressed drawing turns painted first
const SPEECH_WAIT_MS = 7000;      // never wait on a stuck line longer than this

const art = key => ART + key + '.webp';
const reducedMotion = () => document.documentElement?.classList.contains('reduced-motion')
  || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

let styled = false;
function ensureStyles() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const style = document.createElement('style');
  style.id = 'drawing-gag-styles';
  style.textContent = `
.bridge-gag { position:absolute; pointer-events:none; z-index:1; }
.bridge-gag.is-ready { pointer-events:auto; cursor:pointer; touch-action:manipulation; }
.bridge-gag > .gag-actor { position:absolute; bottom:0; }
.gag-travel, .gag-face, .gag-body { position:absolute; inset:0; }
.gag-person { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; object-position:50% 100%; pointer-events:none; user-select:none; -webkit-user-drag:none; }
.gag-spot { position:absolute; transform:translate(-50%,-50%); }
.gag-spot.is-moving { transition:left var(--gag-move,450ms) ease-in-out, top var(--gag-move,450ms) ease-in-out, width var(--gag-move,450ms) ease, height var(--gag-move,450ms) ease; }
.gag-path, .gag-fly, .gag-move { position:absolute; inset:0; }
.gag-fly { transition:transform 300ms ease; }
.gag-prop { width:100%; height:100%; display:block; pointer-events:none; user-select:none; -webkit-user-drag:none; filter:drop-shadow(0 3px 2px rgba(90,60,40,.25)); }
.gag-overlay { position:absolute; transform:translate(-50%,-50%); pointer-events:none; user-select:none; -webkit-user-drag:none; }
.gag-tuck { position:absolute; overflow:hidden; pointer-events:none; }
`;
  document.head.append(style);
}

/** Her painted drawing cut to its own edges: { src, x, y, w, h, size } in PNG pixels. */
export async function cropDrawing(png) {
  if (typeof png !== 'string' || !png.startsWith('data:image/png')) return null;
  const image = new Image();
  image.src = png;
  try { await image.decode(); } catch { return null; }
  const size = image.naturalWidth || 512, tall = image.naturalHeight || size;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = tall;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0);
  let data;
  try { data = ctx.getImageData(0, 0, size, tall).data; } catch { return null; }
  let x0 = size, y0 = tall, x1 = -1, y1 = -1;
  for (let y = 0; y < tall; y++) {
    for (let x = 0; x < size; x++) {
      if (data[(y * size + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  if (x1 < x0 || y1 < y0) return null;
  const pad = 3;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(size - 1, x1 + pad); y1 = Math.min(tall - 1, y1 + pad);
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  out.getContext('2d').drawImage(canvas, x0, y0, w, h, 0, 0, w, h);
  return { src: out.toDataURL('image/png'), x: x0, y: y0, w, h, size, tall };
}

/** A painted picture (the word she wrote, as the game paints it) as a PNG her
 * drawing's own code can cut and fly, or null if it will not load. */
export async function paintedPng(src) {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
  const image = await loadPicture(src);
  if (!image?.naturalWidth) return null;
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0);
  try { return canvas.toDataURL('image/png'); } catch { return null; }
}

function loadPicture(src) {
  const image = new Image();
  image.decoding = 'async';
  image.src = src;
  return image.decode().then(() => image, () => null);
}

const wait = (ms, live) => new Promise(done => { const id = setTimeout(done, ms); live.timers.add(id); });

/**
 * Play one gag on `stage` (a box laid over her living drawing in `preview`).
 * Returns stop(). Starts by itself once her drawing has played and the praise is said.
 */
export function playDrawingGag({ stage, preview, gag, png, dressed = false, freeze = () => {}, startAfter = null, speaking = () => speech.isSpeaking(), source = null, wordAct = null }) {
  ensureStyles();
  const live = { on: true, timers: new Set(), anims: new Set() };
  const alive = () => live.on && stage.isConnected;
  const stop = () => {
    live.on = false;
    for (const id of live.timers) clearTimeout(id);
    for (const anim of live.anims) { try { anim.cancel(); } catch { /* gone */ } }
    live.timers.clear(); live.anims.clear();
  };
  stage.classList.add('bridge-gag');
  stage.dataset.gag = gag.id;
  stage.dataset.phase = 'waiting';
  stage.setAttribute('aria-hidden', 'true');
  void run().catch(() => { /* a gag must never break the reward */ });
  return stop;

  async function run() {
    const script = flatSteps(gag.act);
    const poseKeys = [gag.pose, ...script.filter(step => step[0] === 'pose').map(step => step[1])];
    const pictures = new Map(), overlays = new Map();
    const loading = Promise.all([cropDrawing(png), ...[...new Set(poseKeys)].map(key =>
      loadPicture(art(GAG_POSES[key].art)).then(image => pictures.set(key, image))),
      // A second painted friend or a detail on her drawing.
      ...[...new Set(script.filter(step => ['overlay', 'guest'].includes(step[0])).map(step => step[1]))].map(key =>
        loadPicture(art(key)).then(image => { if (image) overlays.set(key, image); }))]);
    const first = startAfter ?? (reducedMotion() ? 600 : (dressed ? DRESS_MS : 0) + FIRST_PLAY_MS + 250);
    await wait(first, live);
    const [crop] = await loading;
    if (!alive() || !crop || [...pictures.values()].some(image => !image)) return;
    // The praise line finishes before anyone walks in.
    for (let waited = 0; speaking() && waited < SPEECH_WAIT_MS && alive(); waited += 150) await wait(150, live);
    if (!alive()) return;
    await wait(200, live);
    if (!alive()) return;
    const scene = build(crop, pictures, overlays);
    stage.dataset.phase = 'arrive';
    freeze();
    await scene.arrive();
    if (!alive()) return;
    stage.dataset.phase = 'act';
    await scene.act();
    if (!alive()) return;
    stage.dataset.phase = 'done';
    stage.classList.add('is-ready');
    let playing = false;
    stage.addEventListener('click', async () => {
      if (playing || !alive()) return;
      playing = true;
      stage.dataset.phase = 'again';
      try { scene.reset(); await scene.act(); } finally { playing = false; if (alive()) stage.dataset.phase = 'done'; }
    });
  }

  function build(crop, pictures, overlays = new Map()) {
    // The stage sits exactly over the living drawing.
    const host = stage.parentElement;
    const hostBox = host.getBoundingClientRect(), box = preview.getBoundingClientRect();
    Object.assign(stage.style, { left: (box.left - hostBox.left) + 'px', top: (box.top - hostBox.top) + 'px', width: box.width + 'px', height: box.height + 'px' });
    const W = box.width, H = box.height;
    const reduced = reducedMotion();
    const el = (className, parent, tag = 'div') => { const node = document.createElement(tag); node.className = className; parent?.append(node); return node; };
    const actor = el('gag-actor', stage), travel = el('gag-travel', actor), face = el('gag-face', travel), body = el('gag-body', face);
    if (gag.floor) actor.style.bottom = gag.floor * H + 'px';
    // A jack-in-the-box gag hides the person behind her drawing: the painting sits in
    // a window that ends at `popout` of their height, and rises into view.
    const holder = gag.popout ? el('gag-clip', body) : body;
    if (gag.popout) Object.assign(holder.style, { position: 'absolute', overflow: 'hidden' });
    const person = el('gag-person', holder, 'img');
    person.alt = ''; person.draggable = false;
    // `tuck`: her drawing is only seen above a line across the person (a shirt
    // pocket), as if tucked in behind it. `back`: her drawing is behind the person
    // (hiding behind Dada's legs), and stays put when they turn round.
    const tuck = Number.isFinite(gag.tuck) ? el('gag-tuck', body) : null;
    const spotParent = tuck || (gag.back ? travel : body);
    const spots = (Array.isArray(gag.spot) ? gag.spot : [gag.spot]).map(() => {
      const spot = el('gag-spot', null), path = el('gag-path', spot), fly = el('gag-fly', path), move = el('gag-move', fly);
      if (gag.back && !tuck) spotParent.prepend(spot); else spotParent.append(spot);
      const prop = el('gag-prop', move, 'img');
      prop.src = crop.src; prop.alt = ''; prop.draggable = false;
      spot.style.opacity = '0';
      return { spot, path, fly, move, prop };
    });
    const state = { pose: gag.pose, names: Array.isArray(gag.spot) ? [...gag.spot] : [gag.spot], x: 0, mirrored: false };
    const aspect = crop.w / crop.h;

    function animate(node, frames, options) {
      if (!alive()) return Promise.resolve();
      if (reduced) return Promise.resolve();
      const anim = node.animate(frames, { fill: 'none', ...options });
      live.anims.add(anim);
      return anim.finished.then(() => live.anims.delete(anim), () => live.anims.delete(anim));
    }
    const sound = name => { if (alive() && name) sfx.play(name); };
    const size = key => {
      const pose = GAG_POSES[key], image = pictures.get(key);
      const h = H * PERSON_HEIGHT * (pose.h || 1);
      return { w: h * image.naturalWidth / image.naturalHeight, h };
    };
    function place(key) {
      const { w, h } = size(key);
      person.src = pictures.get(key).src;
      Object.assign(actor.style, { width: w + 'px', height: h + 'px', left: (W * gag.x - w / 2) + 'px' });
      if (gag.popout) Object.assign(person.style, { inset: 'auto', left: w + 'px', top: h + 'px', width: w + 'px', height: h + 'px' });
      state.pose = key;
      return { w, h };
    }
    function putProp(index, name, { moving = 0 } = {}) {
      const { w, h } = size(state.pose);
      const spot = GAG_POSES[state.pose].spots[name] || Object.values(GAG_POSES[state.pose].spots)[0];
      const [sx, sy, sw, sh, turn = 0, flip = 0] = spot;
      let pw = sw * w, ph = pw / aspect;
      if (ph > sh * h) { ph = sh * h; pw = ph * aspect; }
      const target = spots[index];
      target.spot.classList.toggle('is-moving', !!moving && !reduced);
      if (moving) target.spot.style.setProperty('--gag-move', moving + 'ms');
      if (tuck) Object.assign(tuck.style, { left: -w + 'px', top: -h + 'px', width: 3 * w + 'px', height: h + gag.tuck * h + 'px' });
      const [ox, oy] = tuck ? [w, h] : [0, 0];
      Object.assign(target.spot.style, { left: ox + sx * w + 'px', top: oy + sy * h + 'px', width: pw + 'px', height: ph + 'px' });
      target.fly.style.transform = `rotate(${turn}deg)${flip ? ' scaleX(-1)' : ''}`;
      state.names[index] = name;
      // The window ends part way down her drawing (`popout` of its height), so the
      // person is hidden behind it whatever size she drew it.
      if (gag.popout && index === 0) {
        state.clip = sy * h - ph / 2 + gag.popout * ph;
        Object.assign(holder.style, { left: -w + 'px', top: -h + 'px', width: 3 * w + 'px', height: h + state.clip + 'px' });
      }
    }
    function setX(x) { state.x = x; travel.style.transform = `translateX(${x}px)`; }
    function setMirror(on) { state.mirrored = on; face.style.transform = on ? 'scaleX(-1)' : ''; }
    const hidden = () => `translateY(${(state.clip || 0) + 0.04 * size(state.pose).h}px)`;
    let guest;
    function reset() {
      place(gag.pose); setX(0); setMirror(false);
      guest?.remove(); guest = null;
      for (const s of spots) s.move.querySelectorAll('.gag-overlay').forEach(node => node.remove());
      for (const node of [body, person, ...spots.flatMap(s => [s.move, s.path])]) {
        node.style.transform = ''; node.style.transformOrigin = '';
      }
      if (gag.popout) person.style.transform = hidden();
      spots.forEach((s, i) => { putProp(i, (Array.isArray(gag.spot) ? gag.spot : [gag.spot])[i]); s.spot.style.opacity = '1'; });
    }

    // The person walks in while her drawing shrinks and flies to them, so the two
    // never sit on top of each other.
    async function arrive() {
      place(gag.pose);
      spots.forEach((s, i) => putProp(i, state.names[i]));
      if (gag.popout) person.style.transform = hidden();
      const ex = gag.enter === 'left' ? -W * 0.12 : gag.enter === 'right' ? W * 0.12 : 0;
      const ey = gag.enter === 'up' ? H * 0.12 : 0;
      // Her drawing flies from where it is shown: the living drawing in Draw along, or
      // the painted picture of the word she wrote (`source`), drawn to fit its box.
      const ink = source || preview.querySelector('.bridge-preview-ink');
      const inkBox = ink?.getBoundingClientRect();
      const scale = inkBox ? Math.min(inkBox.width / crop.size, inkBox.height / crop.tall) : 0;
      const flights = spots.map(({ spot, fly: layer }) => {
        spot.style.opacity = '1';
        if (!scale) return animate(layer, [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: 700 });
        const ox = inkBox.left + (inkBox.width - crop.size * scale) / 2, oy = inkBox.top + (inkBox.height - crop.tall * scale) / 2;
        const from = { x: ox + (crop.x + crop.w / 2) * scale, y: oy + (crop.y + crop.h / 2) * scale, w: crop.w * scale };
        const end = spot.getBoundingClientRect();
        const to = { x: end.left + end.width / 2, y: end.top + end.height / 2, w: parseFloat(spot.style.width) || end.width };
        const turn = layer.style.transform || 'rotate(0deg)';
        const dx = from.x - to.x, dy = from.y - to.y;
        return animate(layer, [
          { transform: `translate(${dx - ex}px, ${dy - ey}px) scale(${from.w / to.w}) rotate(0deg)` },
          { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - H * 0.1}px) scale(${(from.w / to.w + 1) / 2}) rotate(0deg)`, offset: 0.5 },
          { transform: turn },
        ], { duration: 800, easing: 'ease-in-out' });
      });
      if (ink) ink.style.visibility = 'hidden';
      if (!reduced) sound(gag.cue || familyCue(gag.who, 'whoosh'));
      await Promise.all([...flights,
        animate(actor, [{ transform: `translate(${ex}px, ${ey}px)` }, { transform: 'none' }], { duration: 560, easing: 'ease-out' }),
        animate(person, [{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }], { duration: 560 })]);
      if (!alive()) return;
      if (!reduced) sound(gag.land);
      await Promise.all(spots.map(({ spot }) => animate(spot, [{ transform: 'translate(-50%,-50%) scale(1.12,.86)' }, { transform: 'translate(-50%,-50%)' }], { duration: 260, easing: 'ease-out' })));
    }

    // 'person' carries the drawing. 'solo' lets the actor answer it independently.
    function targets(which, layer = 'move') {
      if (which === 'person') return [body];
      if (which === 'solo') return [person];
      if (which === 'guest') return guest ? [guest] : [];
      return Number.isInteger(which) ? [spots[which][layer]] : spots.map(s => s[layer]);
    }
    const steps = {
      // Coordinates in hundredths of stage height, independent of the size of her
      // ink. Each move picks up at the previous frame and leaves its last pose.
      path: ([, which, ms, points, origin = '50% 50%']) => Promise.all(targets(which, 'path').map(node => {
        node.style.transformOrigin = origin;
        const frames = [{ transform: node.style.transform || 'none' }];
        for (const [x = 0, y = 0, turn = 0, sx = 1, sy = sx] of points) {
          frames.push({ transform: `translate(${x * H / 100}px,${y * H / 100}px) rotate(${turn}deg) scale(${sx},${sy})` });
        }
        const done = animate(node, frames, { duration: ms, easing: 'ease-in-out' });
        node.style.transform = frames[frames.length - 1].transform;
        return done;
      })),
      // Place relative to the actor's centre line and feet, behind or in front.
      guest: ([, key, x, y, h, behind = false]) => {
        guest?.remove(); guest = null;
        const image = overlays.get(key);
        if (!image) return;
        guest = el('gag-guest', actor, 'img');
        if (behind) actor.prepend(guest);
        guest.alt = ''; guest.draggable = false; guest.src = image.src;
        const height = H * h / 100, width = height * image.naturalWidth / image.naturalHeight;
        Object.assign(guest.style, { position:'absolute', pointerEvents:'none', height:height+'px', width:width+'px',
          left:(size(state.pose).w / 2 + x * H / 100 - width / 2)+'px', bottom:(y * H / 100)+'px', transform:'scale(0)' });
      },
      chain: async ([, ...list]) => { for (const step of list) await perform(step); },
      sound: ([, name]) => sound(name),
      say: ([, key]) => { if (alive()) void speech.say(key); },
      wait: ([, ms]) => wait(reduced ? 0 : ms, live),
      wiggle: ([, who, deg = 12, times = 2, ms = 700, origin]) => Promise.all(targets(who).map(node => {
        if (origin) node.style.transformOrigin = origin; else node.style.transformOrigin = who === 'person' ? '50% 100%' : '50% 50%';
        const frames = [{ transform: 'rotate(0deg)' }];
        for (let i = 0; i < times; i++) frames.push({ transform: `rotate(${deg}deg)` }, { transform: `rotate(${-deg}deg)` });
        frames.push({ transform: 'rotate(0deg)' });
        return animate(node, frames, { duration: ms, easing: 'ease-in-out' });
      })),
      hop: ([, who, height = 0.04, times = 1, ms = 500]) => Promise.all(targets(who).map(node => {
        const lift = -height * size(state.pose).h;
        const frames = [{ transform: 'none' }];
        for (let i = 0; i < times; i++) frames.push({ transform: `translateY(${lift}px)` }, { transform: 'none' });
        return animate(node, frames, { duration: ms, easing: 'ease-in-out' });
      })),
      shake: ([, who, ms = 800]) => Promise.all(targets(who).map(node => {
        node.style.transformOrigin = '50% 100%';
        return animate(node, [
          { transform: 'none' }, { transform: 'scale(1.03) rotate(-3deg)', offset: 0.2 }, { transform: 'scale(1.06) rotate(3deg)', offset: 0.4 },
          { transform: 'scale(1.1) rotate(-5deg)', offset: 0.6 }, { transform: 'scale(1.14) rotate(5deg) translateY(-4%)', offset: 0.85 }, { transform: 'scale(1.16) translateY(-6%)' },
        ], { duration: ms, easing: 'ease-in' });
      })),
      jolt: ([, who]) => Promise.all(targets(who).map(node => animate(node, [
        { transform: 'scale(1.16) translateY(-6%)' }, { transform: 'scale(.9, 1.08) translateX(-6%)', offset: 0.3 }, { transform: 'none' },
      ], { duration: 420, easing: 'ease-out' }))),
      squash: ([, who]) => Promise.all(targets(who).map(node => {
        node.style.transformOrigin = '50% 100%';
        return animate(node, [{ transform: 'none' }, { transform: 'scale(1.14,.78)', offset: 0.45 }, { transform: 'none' }], { duration: 520, easing: 'ease-in-out' });
      })),
      // Wings beating, a puppet's mouth: her drawing squeezes in and out across its middle.
      flap: ([, who, times = 3, ms = 900, squeeze = 0.62]) => Promise.all(targets(who).map(node => {
        node.style.transformOrigin = '50% 50%';
        const frames = [{ transform: 'none' }];
        for (let i = 0; i < times; i++) frames.push({ transform: `scaleX(${squeeze})` }, { transform: 'none' });
        return animate(node, frames, { duration: ms, easing: 'ease-in-out' });
      })),
      stir: ([, who, times = 3, ms = 1200]) => Promise.all(targets(who).map(node => {
        node.style.transformOrigin = '50% 100%';
        const frames = [{ transform: 'none' }];
        for (let i = 0; i < times; i++) frames.push({ transform: 'translateX(-8%) rotate(-10deg)' }, { transform: 'translateX(8%) rotate(10deg)' });
        frames.push({ transform: 'none' });
        return animate(node, frames, { duration: ms, easing: 'ease-in-out' });
      })),
      move: ([, , name, ms = 450, arc = 0]) => {
        spots.forEach((s, i) => putProp(i, name, { moving: ms }));
        const lift = arc ? steps.hop([null, 'prop', arc, 1, ms]) : null;
        return Promise.all([wait(reduced ? 0 : ms, live), lift]);
      },
      pose: ([, key, name]) => {
        place(key);
        spots.forEach((s, i) => putProp(i, name || (GAG_POSES[key].spots[state.names[i]] ? state.names[i] : Object.keys(GAG_POSES[key].spots)[0]), { moving: 380 }));
        return animate(body, [{ transform: 'scale(1.04,.95)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
      },
      mirror: async () => {
        const on = !state.mirrored;
        await animate(face, [{ transform: on ? 'none' : 'scaleX(-1)' }, { transform: 'scaleX(0.05)', offset: 0.5 }, { transform: on ? 'scaleX(-1)' : 'none' }], { duration: 320, easing: 'ease-in-out' });
        setMirror(on);
      },
      walk: async ([, toX, count = 3, step = 'knock']) => {
        const start = state.x, end = (toX - gag.x) * W;
        for (let i = 1; i <= count && alive(); i++) {
          const x = start + (end - start) * i / count;
          if (step && !reduced) sound(step);
          await Promise.all([
            animate(travel, [{ transform: `translateX(${state.x}px)` }, { transform: `translateX(${x}px)` }], { duration: 420, easing: 'ease-in-out' }),
            animate(body, [{ transform: 'none' }, { transform: `translateY(${-0.02 * size(state.pose).h}px) rotate(-2deg)` }, { transform: 'none' }], { duration: 420 }),
          ]);
          setX(x);
        }
      },
      run: async ([, toX, ms = 1400]) => {
        const end = (toX - gag.x) * W;
        if (!reduced) sound('whoosh');
        await Promise.all([
          animate(travel, [{ transform: `translateX(${state.x}px)` }, { transform: `translateX(${end}px)` }], { duration: ms, easing: 'ease-in-out' }),
          steps.hop([null, 'person', 0.03, 3, ms]),
          steps.hop([null, 'prop', 0.07, 4, ms]),
        ]);
        setX(end);
      },
      // A painted thing lands on her drawing: [overlay, art, x, y, width] as
      // fractions of her drawing's box (Daddy's glasses on her Bear).
      overlay: ([, key, fx = 0.5, fy = 0.5, fw = 0.6, turn = 0]) => {
        const image = overlays.get(key);
        if (!image) return Promise.resolve();
        return Promise.all(spots.map(({ move }) => {
          const node = el('gag-overlay', move, 'img');
          node.src = image.src; node.alt = ''; node.draggable = false;
          Object.assign(node.style, { left: fx * 100 + '%', top: fy * 100 + '%', width: fw * 100 + '%', transform: `translate(-50%,-50%) rotate(${turn}deg)` });
          return animate(node, [{ transform: `translate(-50%,-160%) rotate(${turn}deg) scale(.6)`, opacity: 0 },
            { transform: `translate(-50%,-50%) rotate(${turn}deg) scale(1.12)`, opacity: 1, offset: 0.7 },
            { transform: `translate(-50%,-50%) rotate(${turn}deg)`, opacity: 1 }], { duration: 380, easing: 'ease-out' });
        }));
      },
      // Sat on: her drawing goes flat and stays flat (until a replay).
      // Up off the ground and stays there (Ishan floating on his balloon).
      lift: ([, height = 0.25, ms = 1600]) => {
        const end = `translateY(${-height * size(state.pose).h}px)`;
        const done = animate(body, [{ transform: 'none' }, { transform: end }], { duration: ms, easing: 'ease-in-out' });
        body.style.transform = end;
        return done;
      },
      flat: ([, ms = 260]) => Promise.all(spots.map(({ move }) => {
        move.style.transformOrigin = '50% 100%';
        const done = animate(move, [{ transform: 'none' }, { transform: 'scale(1.25,.62)', offset: 0.6 }, { transform: 'scale(1.32,.42)' }], { duration: ms, easing: 'ease-in' });
        move.style.transform = 'scale(1.32,.42)';
        return done;
      })),
      rise: async ([, ms = 650]) => {
        await animate(person, [{ transform: hidden() }, { transform: `translateY(${-0.06 * size(state.pose).h}px)`, offset: 0.6 }, { transform: 'none' }], { duration: ms, easing: 'ease-out' });
        person.style.transform = '';
      },
      both: ([, ...list]) => Promise.all(list.map(step => perform(step))),
    };
    function perform(step) {
      if (!alive()) return Promise.resolve();
      const doer = steps[step[0]];
      return doer ? Promise.resolve(doer(step)) : Promise.resolve();
    }
    // Reduced motion: no moves and no pile of sounds, only where it ends and one pop.
    const quiet = step => step[0] === 'sound' || step[0] === 'say' ? null : ['both', 'chain'].includes(step[0]) ? [step[0], ...step.slice(1).map(quiet).filter(Boolean)] : step;
    async function act() {
      if (wordAct) await wordAct({ stage, reduced, animate, sound, alive });
      for (const step of reduced ? gag.act.map(quiet).filter(Boolean) : gag.act) {
        if (!alive()) return;
        await perform(step);
      }
      if (reduced) sound('pop');
    }
    return { arrive, act, reset };
  }
}

export default { playDrawingGag, cropDrawing };
