import music from '../audio/music.js';
import speech from '../audio/speech.js';
import sfx from '../audio/sfx.js';
import { visitMandir } from '../state/mandir.js';
import { krishnaSVG, makhanPotSVG, BUTTER_SPOTS } from './krishna.js';

// Little Kanha sits on the front of the shrine between Ganpati and Hanuman.
// Painting coordinates (mandir-room.webp is 1536 x 1024): centre and seat.
const KANHA = { x: 775, y: 592, h: 268, w: 1536, hImg: 1024 };
const TEASES = ['tease', 'wink', 'peek', 'bubbles'];

/** Where a point of the painting lands on the stage, for cover or fill. */
export function paintingBox(stageW, stageH, fit, position, spot = KANHA) {
  let sx, sy, ox = 0, oy = 0;
  if (fit === 'fill') { sx = stageW / spot.w; sy = stageH / spot.hImg; }
  else {
    const s = Math.max(stageW / spot.w, stageH / spot.hImg);
    const [px, py] = String(position || '50% 50%').split(' ').map(v => parseFloat(v) / 100);
    sx = sy = s;
    ox = (stageW - spot.w * s) * (Number.isFinite(px) ? px : .5);
    oy = (stageH - spot.hImg * s) * (Number.isFinite(py) ? py : .5);
  }
  const h = spot.h * Math.min(sx, sy), width = h * .8;
  return { left: ox + spot.x * sx - width / 2, top: oy + spot.y * sy - h, width, height: h };
}

/** A different tease from the last one, so the tenth time is still a surprise. */
export function nextTease(last, random = Math.random) {
  const pool = TEASES.filter(v => v !== last);
  return pool[Math.floor(random() * pool.length)];
}

/** One or two new butter spots; a full face (three) is licked clean first. */
export function moreButter(current, random = Math.random) {
  let next = current.length >= 3 ? [] : [...current];
  const count = random() < .4 ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const free = BUTTER_SPOTS.filter(s => !next.includes(s));
    next.push(free[Math.floor(random() * free.length)]);
  }
  return next;
}

const art = 'assets/art/final/';
const prop = (id) => art + 'family-home/mandir-' + id + '.webp';
const pose = (person, id) => art + 'people/' + person + '/' + id + '.webp';
function image(src, cls, alt = '') {
  const img = document.createElement('img');
  img.src = src;
  img.className = cls;
  img.alt = alt;
  img.draggable = false;
  return img;
}
function button(cls, label, fn) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'mandir-target ' + cls;
  el.setAttribute('aria-label', label);
  if (fn) el.addEventListener('click', fn);
  return el;
}

/** A generous, direction-independent loop. A straight drag and a back-and-
 * forth scratch cannot turn the plate. Coordinates are CSS pixels. */
export function aartiCircle(points) {
  if (points.length < 6) return false;
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const p of points) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  const w = x1 - x0,
    h = y1 - y0;
  if (Math.min(w, h) < 24 || Math.min(w, h) / Math.max(w, h) < 0.35) return false;
  const cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2;
  let turn = 0,
    prev = null;
  for (const p of points) {
    const a = Math.atan2((p.y - cy) / h, (p.x - cx) / w);
    if (prev !== null) turn += Math.atan2(Math.sin(a - prev), Math.cos(a - prev));
    prev = a;
  }
  return Math.abs(turn) > Math.PI * 1.45;
}

export function openMandir(host, onBack) {
  const stage = document.createElement('section');
  stage.className = 'mandir-room';
  stage.setAttribute('aria-label', "Ba and Dada's mandir");
  const background = image(
    prop('room'),
    'mandir-background',
    'Ganpati Bappa and Hanuman in the wooden home mandir',
  );
  const state = { offered: 0, pointer: null, baPhase: 'ready' };
  const garland = document.createElement('div');
  garland.className = 'mandir-garland';
  garland.setAttribute('role', 'img');
  garland.setAttribute('aria-label', 'Visit-day flower garland');
  const offerings = document.createElement('div');
  offerings.className = 'mandir-offerings';
  const ba = button('mandir-ba', 'Fold hands with Ba', fold);
  const baPicture = image(pose('ba', 'namaste'), 'mandir-person');
  ba.append(baPicture);
  const dada = button('mandir-dada', 'Ring the bell with Dada', () => ring());
  const dadaPicture = image(pose('dada', 'bell'), 'mandir-person');
  dada.append(dadaPicture);
  const back = button('mandir-back', "Return to Ba's room", onBack);
  back.append(image(art + 'home/family-house.webp', 'mandir-back-home'));
  const bell = button('mandir-bell', 'Ring the mandir bell', ring);
  bell.append(image(prop('bell'), ''));
  const diya = button('mandir-diya', 'Light the diya', light);
  const lamp = image(prop('diya'), '');
  diya.append(lamp);
  const flower = button('mandir-flower', 'Offer a flower', offer);
  flower.append(image(prop('flower'), ''));
  const thali = button('mandir-thali', 'Circle the aarti thali');
  const tray = image(prop('thali'), '');
  thali.append(tray);
  const prasad = button('mandir-prasad', 'Take prasad from Ba', takePrasad);
  prasad.append(image(prop('prasad'), ''));
  prasad.hidden = true;
  const kanha = button('mandir-kanha', 'Little Kanha', () => teaseNow());
  const kanhaArt = document.createElement('span');
  kanhaArt.className = 'mandir-kanha-art';
  kanha.append(kanhaArt);
  const makhan = button('mandir-makhan', 'Give little Kanha butter', () => offerMakhan());
  makhan.innerHTML = makhanPotSVG();
  const cue = document.createElement('span');
  cue.className = 'mandir-circle-guide';
  cue.setAttribute('aria-hidden', 'true');
  const status = document.createElement('span');
  status.className = 'mandir-status';
  status.setAttribute('aria-live', 'polite');
  stage.append(
    background,
    kanha,
    garland,
    offerings,
    ba,
    dada,
    cue,
    bell,
    diya,
    flower,
    makhan,
    thali,
    prasad,
    back,
    status,
  );
  const previousLayer = music.currentLayer();
  music.layer('mandir');
  host.prepend(stage);
  const kanhaFit = typeof ResizeObserver === 'function' ? new ResizeObserver(() => placeKanha()) : null;
  kanhaFit?.observe(stage);
  stage.tabIndex = -1;
  stage.focus({ preventScroll: true });
  let disposed = false;
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => {
      timers.delete(t);
      if (!disposed) fn();
    }, ms);
    timers.add(t);
  };
  const current = () => !disposed && stage.isConnected;
  const say = (key) => {
    speech.cancel();
    void speech.say('mandir_' + key);
  };
  function answer(key, sound, message) {
    stage.dataset.lastAction = key;
    status.textContent = message;
    sfx.play(sound);
    say(key);
  }
  function animate(el, frames, ms) {
    if (
      document.documentElement.classList.contains('reduced-motion') ||
      globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    )
      return;
    el.animate?.(frames, { duration: ms, easing: 'ease-in-out' });
  }
  function ring() {
    dadaPicture.src = pose('dada', 'bell');
    answer('bell', 'mandir_bell', 'Dada rings the bell.');
    animate(
      bell.firstChild,
      [
        { transform: 'rotate(-17deg)' },
        { transform: 'rotate(18deg)' },
        { transform: 'rotate(-7deg)' },
        { transform: 'none' },
      ],
      720,
    );
    animate(
      dadaPicture,
      [{ transform: 'rotate(0)' }, { transform: 'rotate(2deg)' }, { transform: 'none' }],
      520,
    );
  }
  function light() {
    stage.classList.add('mandir-is-lit');
    lamp.src = prop('diya-lit');
    answer('diya', 'mandir_wick', 'The diya is glowing.');
    animate(
      lamp,
      [{ filter: 'brightness(.85)' }, { filter: 'brightness(1.18)' }, { filter: 'none' }],
      650,
    );
  }
  function offer() {
    answer('flower', 'mandir_petals', 'A marigold rests in front of the murtis.');
    state.offered++;
    if (offerings.children.length >= 5) offerings.firstElementChild.remove();
    const blossom = image(prop('flower'), 'mandir-offered');
    blossom.style.setProperty('--tilt', [-12, 8, -4, 16, 0][(state.offered - 1) % 5] + 'deg');
    offerings.append(blossom);
    animate(
      blossom,
      [
        { opacity: 0.3, transform: 'translateY(85%) scale(.7)' },
        { opacity: 1, transform: 'none' },
      ],
      580,
    );
  }
  function fold() {
    if (state.baPhase === 'offering') return takePrasad();
    if (state.baPhase !== 'ready') return;
    state.baPhase = 'folding';
    answer('namaste', 'mandir_petals', 'Hands folded with Ba and Dada.');
    stage.classList.add('mandir-hands-folded');
    animate(
      baPicture,
      [{ transform: 'none' }, { transform: 'translateY(2%) rotate(1.5deg)' }, { transform: 'none' }],
      780,
    );
    later(() => {
      state.baPhase = 'offering';
      baPicture.src = pose('ba', 'prasad');
      ba.setAttribute('aria-label', 'Take prasad from Ba');
      prasad.hidden = false;
    }, 800);
  }
  function takePrasad() {
    if (state.baPhase !== 'offering') return;
    answer('prasad', 'place', 'Ba shares prasad.');
    baPicture.src = pose('ba', 'prasad');
    state.baPhase = 'sharing';
    stage.classList.remove('mandir-hands-folded');
    animate(
      prasad.firstChild,
      [{ transform: 'none' }, { transform: 'translateY(-15%) scale(1.13)' }, { transform: 'none' }],
      730,
    );
    later(() => {
      state.baPhase = 'ready';
      baPicture.src = pose('ba', 'namaste');
      prasad.hidden = true;
      ba.setAttribute('aria-label', 'Fold hands with Ba');
    }, 1200);
  }
  // ---- Little Kanha: butter, a sly "shh", and the funny face ----------------
  let kanhaBusy = false, butter = [], lastTease = '';
  function draw(pose) {
    kanha.dataset.pose = pose;
    kanhaArt.innerHTML = krishnaSVG({ pose, butter });
  }
  function placeKanha() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    const cs = getComputedStyle(background);
    const box = paintingBox(w, h, cs.objectFit, cs.objectPosition);
    Object.assign(kanha.style, {
      left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px',
    });
  }
  function blowBubbles() {
    for (let i = 0; i < 8; i++) {
      const b = document.createElement('span');
      b.className = 'mandir-bubble';
      b.style.setProperty('--x', (8 + Math.random() * 84).toFixed(1) + '%');
      b.style.setProperty('--s', (9 + Math.random() * 10).toFixed(1) + '%');
      b.style.setProperty('--d', (i * 90) + 'ms');
      kanha.append(b);
      later(() => b.remove(), 1900);
    }
  }
  function tease(variant, afterButter) {
    lastTease = variant;
    const peek = variant === 'peek';
    if (peek) { draw('peek'); sfx.play('pop'); }
    later(() => {
      draw(variant === 'wink' ? 'wink' : 'tease');
      kanha.classList.add('is-teasing');
      stage.dataset.lastAction = 'tease';
      stage.dataset.tease = variant;
      status.textContent = 'Little Kanha makes his funny face at you!';
      sfx.play('krishna_giggle');
      later(() => sfx.play('krishna_flute'), 380);
      if (variant === 'bubbles') { blowBubbles(); sfx.play('bubbles'); }
      animate(kanhaArt, [
        { transform: 'translateY(0) scale(1)' },
        { transform: 'translateY(-6%) scale(1.5) rotate(-4deg)', offset: .2 },
        { transform: 'translateY(-6%) scale(1.5) rotate(4deg)', offset: .45 },
        { transform: 'translateY(-6%) scale(1.5) rotate(-3deg)', offset: .7 },
        { transform: 'translateY(0) scale(1)' },
      ], 1800);
      if (afterButter) later(() => { if (!speech.isSpeaking?.()) void speech.say('mandir_natkhat'); }, 700);
      later(() => { kanha.classList.remove('is-teasing'); draw('sit'); kanhaBusy = false; }, 1850);
    }, peek ? 700 : 0);
  }
  function offerMakhan() {
    if (kanhaBusy) return;
    kanhaBusy = true;
    stage.dataset.lastAction = 'makhan';
    status.textContent = 'Butter for little Kanha.';
    sfx.play('makhan');
    say('makhan');
    animate(makhan.firstElementChild, [
      { transform: 'none' }, { transform: 'translateY(-18%) scale(1.08)' }, { transform: 'none' },
    ], 420);
    draw('shh');
    later(() => sfx.play('shh'), 260);
    later(() => { draw('scoop'); sfx.play('nibble'); }, 850);
    later(() => { butter = moreButter(butter); draw('yum'); sfx.play('munch'); }, 1500);
    later(() => tease(nextTease(lastTease), true), 2150);
  }
  function teaseNow() {
    if (kanhaBusy) return;
    kanhaBusy = true;
    tease(nextTease(lastTease), false);
  }
  draw('sit');
  placeKanha();

  let path = [],
    origin = null;
  function start(e) {
    if (state.pointer !== null || e.button > 0 || !e.isPrimary) return;
    state.pointer = e.pointerId;
    const r = thali.getBoundingClientRect();
    origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    path = [{ x: e.clientX, y: e.clientY }];
    stage.classList.add('mandir-circling');
    dadaPicture.src = pose('dada', 'aarti');
    try {
      thali.setPointerCapture(e.pointerId);
    } catch {}
    e.preventDefault();
  }
  function move(e) {
    if (e.pointerId !== state.pointer) return;
    const p = { x: e.clientX, y: e.clientY };
    if (Math.hypot(p.x - path.at(-1).x, p.y - path.at(-1).y) < 2) return;
    path.push(p);
    if (path.length > 1400) path = path.filter((_, i) => i % 2 === 0);
    const limit = stage.clientHeight * 0.32;
    const dx = Math.max(-limit, Math.min(limit, p.x - origin.x)),
      dy = Math.max(-limit, Math.min(limit, p.y - origin.y));
    tray.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  function orbit(done) {
    stage.classList.add('mandir-aarti');
    if (done) {
      stage.dataset.circles = String((Number(stage.dataset.circles) || 0) + 1);
      answer('aarti', 'mandir_aarti', 'The aarti thali made a circle.');
    } else {
      sfx.play('tap');
      say('aarti');
      status.textContent = 'Dada shows a circle with the thali.';
    }
    dadaPicture.src = pose('dada', 'aarti');
    const radius = Math.max(14, Math.min(38, stage.clientHeight * 0.045));
    const frames = Array.from({ length: 13 }, (_, i) => ({
      transform: `translate(${Math.sin((i * Math.PI) / 6) * radius}px,${(Math.cos((i * Math.PI) / 6) - 1) * radius}px)`,
    }));
    animate(tray, frames, 1100);
    later(() => stage.classList.remove('mandir-aarti'), 1150);
  }
  function finish(e, cancel = false) {
    if (e.pointerId !== state.pointer) return;
    if (!cancel) move(e);
    const done = !cancel && aartiCircle(path);
    state.pointer = null;
    path = [];
    origin = null;
    tray.style.transform = '';
    stage.classList.remove('mandir-circling');
    try {
      thali.releasePointerCapture(e.pointerId);
    } catch {}
    if (!cancel) orbit(done);
  }
  thali.addEventListener('pointerdown', start);
  thali.addEventListener('pointermove', move);
  thali.addEventListener('pointerup', (e) => finish(e));
  thali.addEventListener('pointercancel', (e) => finish(e, true));
  thali.addEventListener('lostpointercapture', (e) => finish(e, true));
  thali.addEventListener('click', (e) => {
    if (e.detail === 0 && !e.pointerType) orbit(true);
  });
  void visitMandir()
    .then((days) => {
      if (!current()) return;
      for (const [i, day] of days.entries()) {
        const bloom = image(prop('flower'), 'mandir-visit-flower');
        bloom.dataset.day = day;
        bloom.style.setProperty('--drop', Math.sin((i * Math.PI) / 6) * 21 + '%');
        garland.append(bloom);
      }
      garland.dataset.days = String(days.length);
      garland.setAttribute('aria-label', days.length + ' visit-day flowers on your garland');
    })
    .catch(() => {
      if (current()) status.textContent = 'The garland could not be saved on this device.';
    });
  say('come');
  return {
    holding: () => state.pointer !== null,
    close() {
      if (music.currentLayer() === 'mandir') music.layer(previousLayer);
      disposed = true;
      kanhaFit?.disconnect();
      state.pointer = null;
      for (const t of timers) clearTimeout(t);
      stage.remove();
      speech.cancel();
    },
  };
}
