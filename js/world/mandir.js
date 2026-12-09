import music from '../audio/music.js';
import speech from '../audio/speech.js';
import sfx from '../audio/sfx.js';
import db from '../state/db.js';
import { today } from '../state/session.js';
import { visitMandir, loadPuja, savePuja } from '../state/mandir.js';
import { MANDIR_LINES, MANDIR_SAY } from '../data/mandir-phrases.js';
import { PUJA_STEPS, PUJA_LEVELS, pujaRecord, resumeFor, finishPuja, foundKanha, loopCount, stepName, murtiToFind, earnSurprises, earn } from './mandir-puja.js';
import { MANDIR_SCENE, mandirArt, AARTI_TAKE, mandirPose } from './mandir-scene.js';
import { openKanha } from './mandir-kanha.js';
import { openSurprises } from './mandir-surprises.js';
import { openChalisa } from './mandir-chalisa.js';

const art = 'assets/art/final/';
const prop = (id) => art + 'family-home/mandir-' + id + '.webp';
const pose = (person, id) => art + 'people/' + person + '/' + mandirPose(person, id) + '.webp';
function image(src, cls, alt = '') {
  const img = document.createElement('img');
  img.src = src;
  img.className = cls;
  img.alt = alt;
  img.draggable = false;
  return img;
}
function element(tag, cls) {
  const el = document.createElement(tag);
  el.className = cls;
  return el;
}
function button(cls, label, fn) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'mandir-target ' + cls;
  el.setAttribute('aria-label', label);
  if (fn) el.addEventListener('click', fn);
  return el;
}

/** A generous, direction-independent loop (kept for the single-stroke check). */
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

/** Size the painted room like object-fit: cover, but never crop the shrine away. */
export function sceneBox(width, height, aspect = MANDIR_SCENE.aspect) {
  const shrine = MANDIR_SCENE.keepWidth;
  let w = Math.max(width, height * aspect);
  w = Math.min(w, width / shrine);
  const h = w / aspect;
  return { width: w, height: h, left: (width - w) / 2, top: (height - h) * MANDIR_SCENE.focusY };
}

const reducedMotion = () =>
  document.documentElement.classList.contains('reduced-motion') ||
  globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function openMandir(host, onBack, { from } = {}) {
  const day = today();
  const look = mandirArt();
  const stage = element('section', 'mandir-room');
  stage.setAttribute('aria-label', "Ba and Dada's mandir");
  const scene = element('div', 'mandir-scene');
  const background = image(look.room, 'mandir-background', 'Ganpati Bappa and Hanuman in the wooden home mandir');
  scene.append(background);

  // Each murti is its own layer: today a copy of the painting cut to its outline
  // (so it can glow along its edge and Kanha can hide behind it); with the new
  // art, its own painted file and an answering pose.
  const murtis = {};
  for (const id of ['ganpati', 'hanuman']) {
    const spot = MANDIR_SCENE.murtis[id];
    const layer = element('div', 'mandir-murti-layer');
    layer.dataset.murti = id;
    const paint = image(look.murti[id], 'mandir-murti-paint');
    layer.append(paint);
    const feet = element('div', 'mandir-feet');
    feet.dataset.murti = id;
    place(feet, spot.feet);
    const hit = button('mandir-murti', id === 'ganpati' ? 'Ganpati Bappa' : 'Hanuman', () => murtiTap(id));
    hit.dataset.murti = id;
    place(hit, spot.hit);
    murtis[id] = { layer, paint, feet, hit };
  }
  const diyas = element('div', 'mandir-diyas');
  diyas.setAttribute('role', 'img');
  const garland = element('div', 'mandir-garland');
  garland.setAttribute('role', 'img');
  garland.setAttribute('aria-label', 'Visit-day flower garland');
  scene.append(
    murtis.ganpati.layer,
    murtis.hanuman.layer,
    murtis.ganpati.feet,
    murtis.hanuman.feet,
    diyas,
    garland,
    murtis.ganpati.hit,
    murtis.hanuman.hit,
  );

  const ba = button('mandir-ba', 'Ba', () => baTap());
  const baPicture = image(pose('ba', 'namaste'), 'mandir-person');
  const hold = element('span', 'mandir-hold');
  hold.setAttribute('aria-hidden', 'true');
  ba.append(baPicture, hold);
  const dada = button('mandir-dada', 'Dada', () => dadaTap());
  const dadaPicture = image(pose('dada', 'bell'), 'mandir-person');
  dada.append(dadaPicture);
  const back = button('mandir-back', "Return to Ba's room", onBack);
  back.append(image(art + 'home/family-house.webp', 'mandir-back-home'));
  const bell = button('mandir-bell', 'Ring the mandir bell', () => propTap('bell'));
  bell.append(image(prop('bell'), ''));
  const diya = button('mandir-diya', 'Light the diya', () => propTap('diya'));
  const lamp = image(prop('diya'), '');
  diya.append(lamp);
  const flower = button('mandir-flower', 'Marigolds to offer', () => propTap('flowers'));
  flower.append(image(prop('flower'), ''));
  const thali = button('mandir-thali', 'Circle the aarti thali');
  // The thali's little diya is lit from the big one: unlit until she lights it.
  const tray = image(prop('thali-unlit'), '');
  thali.append(tray);
  const prasad = button('mandir-prasad', 'Prasad', () => propTap('prasad'));
  prasad.append(image(prop('prasad'), ''));
  prasad.hidden = true;
  const cue = element('span', 'mandir-circle-guide');
  cue.setAttribute('aria-hidden', 'true');
  const count = element('span', 'mandir-count');
  count.setAttribute('aria-hidden', 'true');
  const status = element('span', 'mandir-status');
  status.setAttribute('aria-live', 'polite');
  stage.append(scene, ba, dada, cue, count, bell, diya, flower, thali, prasad, back, status);
  const targets = { bell, diya, flowers: flower, aarti: thali, namaste: ba, prasad };

  const previousLayer = music.currentLayer();
  music.layer('mandir');
  host.prepend(stage);
  stage.tabIndex = -1;
  stage.focus({ preventScroll: true });
  // The mandir opens up out of the shrine on Ba's wall.
  function clipTo(rect) {
    const s = stage.getBoundingClientRect();
    return `inset(${rect.top - s.top}px ${s.right - rect.right}px ${s.bottom - rect.bottom}px ${rect.left - s.left}px round 18px)`;
  }
  if (from?.width && !reducedMotion())
    stage.animate?.([{ clipPath: clipTo(from), opacity: 0.7 }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 }], {
      duration: 540,
      easing: 'cubic-bezier(.3,.7,.2,1)',
    });

  let disposed = false;
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => {
      timers.delete(t);
      if (!disposed) fn();
    }, ms);
    timers.add(t);
    return t;
  };
  const cancel = (t) => {
    clearTimeout(t);
    timers.delete(t);
  };
  const current = () => !disposed && stage.isConnected;

  // ------------------------------------------------------------ layout
  function layout() {
    const box = sceneBox(stage.clientWidth || innerWidth, stage.clientHeight || innerHeight);
    Object.assign(scene.style, { width: box.width + 'px', height: box.height + 'px', left: box.left + 'px', top: box.top + 'px' });
  }
  function place(el, [x0, y0, x1, y1]) {
    Object.assign(el.style, { left: x0 + '%', top: y0 + '%', width: x1 - x0 + '%', height: y1 - y0 + '%' });
  }
  layout();
  const resize = globalThis.ResizeObserver ? new ResizeObserver(layout) : null;
  resize?.observe(stage);
  if (!resize) addEventListener('resize', layout);

  // ------------------------------------------------------------ voice
  // A family recording of the Gujarati line wins; otherwise the English narrator.
  const recorded = new Set();
  const recordingsRead = Promise.all(
    Object.entries(MANDIR_LINES)
      .filter(([, line]) => line.speaker !== 'guide')
      .map(([key, line]) =>
        db
          .get('voices', line.speaker + '/' + key)
          .then((rec) => {
            if (rec) recorded.add(key);
          })
          .catch(() => {}),
      ),
  );
  function say(moment) {
    const [family, narrator] = MANDIR_SAY[moment] || [];
    const key = family && recorded.has(family) ? family : narrator;
    if (!key) return Promise.resolve();
    speech.cancel();
    return speech.say(key);
  }
  function sayDigit(n) {
    speech.cancel();
    void speech.say('digit_' + n);
  }

  // ------------------------------------------------------------ motion helpers
  function animate(el, frames, ms, easing = 'ease-in-out') {
    if (!el || reducedMotion()) return null;
    return el.animate?.(frames, { duration: ms, easing });
  }
  function wobble(el) {
    animate(
      el.firstElementChild || el,
      [
        { transform: 'none' },
        { transform: 'translateX(-5%) rotate(-4deg)' },
        { transform: 'translateX(4%) rotate(3deg)' },
        { transform: 'none' },
      ],
      380,
    );
  }
  function setPose(picture, person, id, ms) {
    picture.src = pose(person, id);
    // A happy little bounce, so a stand-in pose still answers.
    if (ms) animate(picture, [{ transform: 'none' }, { transform: 'translateY(-4%)' }, { transform: 'none' }], 420);
    if (ms) later(() => (picture.src = pose(person, person === 'ba' ? restingBa() : restingDada())), ms);
  }
  const restingBa = () => (state.index === PUJA_STEPS.indexOf('prasad') ? 'prasad' : 'namaste');
  const restingDada = () => {
    if (state.index !== PUJA_STEPS.indexOf('aarti')) return 'bell';
    if (state.aartiPhase === 'circle') return 'aarti';
    // Waiting for his aarti with folded hands; happy once he has had it.
    return state.given.includes('dada') ? 'laughing' : 'namaste';
  };

  // ------------------------------------------------------------ the puja
  const state = {
    record: pujaRecord(null),
    level: PUJA_LEVELS[1],
    index: 0,
    offered: [],
    shared: [],
    circles: 0,
    held: 0,
    lit: false,
    complete: false,
    wrong: 0,
    helped: new Set(),
    helping: false,
    nudges: 0,
    flowerLifted: false,
    asked: false,
    pointer: null,
    ready: false,
    // The aarti step: her circles, then the aarti to Ba and Dada, then her own turn.
    aartiPhase: 'circle',
    given: [],
    giving: null,
  };
  let nudge = 0;

  function step() {
    return stepName(state.index);
  }
  function markNext() {
    for (const [name, el] of Object.entries(targets)) el.classList.toggle('mandir-next', state.helping && name === step());
    const findName = state.helping && step() === 'flowers' && state.level.nameMurti ? murtiToFind(day, state.offered) : null;
    for (const id of ['ganpati', 'hanuman']) {
      const invite = state.helping && step() === 'flowers' && !state.offered.includes(id) && (!findName || findName === id);
      murtis[id].layer.classList.toggle('mandir-invite', invite || (state.flowerLifted && !state.offered.includes(id)));
    }
    dada.classList.remove('mandir-next');
    if (step() === 'aarti' && state.aartiPhase === 'give') {
      ba.classList.toggle('mandir-next', state.helping && !state.given.includes('ba'));
      dada.classList.toggle('mandir-next', state.helping && !state.given.includes('dada'));
      thali.classList.remove('mandir-next');
    }
    if (step() === 'aarti' && state.aartiPhase === 'self') thali.classList.add('mandir-next');
    if (step() === 'prasad' && state.shared.includes('rayna')) {
      dada.classList.toggle('mandir-next', state.helping && !state.shared.includes('dada'));
      ba.classList.toggle('mandir-next', state.helping && !state.shared.includes('ba'));
      prasad.classList.remove('mandir-next');
    }
    stage.dataset.step = step();
    stage.dataset.helping = String(state.helping);
  }
  /** Show the way: the next thing glows and Ba or Dada says it. */
  function help(reason) {
    if (state.complete || !state.ready) return;
    if (reason !== 'show') state.helped.add(step());
    state.helping = true;
    markNext();
    sayStep();
  }
  function sayStep() {
    const s = step();
    if (s === 'flowers' && (state.level.nameMurti || state.offered.length)) {
      const want = murtiToFind(day, state.offered);
      state.asked = true;
      if (want) return say('find_' + want);
    }
    if (s === 'prasad' && state.shared.includes('rayna')) return say('share');
    if (s === 'aarti' && state.aartiPhase === 'give') return say('aarti_give');
    if (s === 'aarti' && state.aartiPhase === 'self') return say('aarti_you');
    return say(s);
  }
  function quietFor(ms) {
    cancel(nudge);
    if (state.complete || !state.ready) return;
    nudge = later(() => {
      if (state.pointer !== null || chalisa.playing || familyChalisa) return quietFor(4000);
      if (!state.helping) return help('quiet');
      if (state.nudges >= 3) return;
      state.nudges++;
      sayStep();
      if (step() === 'bell' || step() === 'namaste') sfx.play('mandir_bell');
      quietFor(12000);
    }, ms);
  }
  function beginStep(first = false) {
    state.wrong = 0;
    state.nudges = 0;
    state.circles = 0;
    state.held = 0;
    state.aartiEnding = false;
    state.aartiPhase = 'circle';
    state.given = [];
    state.giving = null;
    stage.classList.remove('mandir-aarti-lit', 'mandir-warm');
    delete stage.dataset.aarti;
    state.flowerLifted = false;
    state.asked = false;
    hold.style.setProperty('--held', '0');
    state.helping = state.level.cue === 'show';
    if (step() === 'prasad') {
      prasad.hidden = false;
      baPicture.src = pose('ba', 'prasad');
    }
    if (step() === 'aarti') dadaPicture.src = pose('dada', 'aarti');
    stage.classList.toggle('mandir-holding-step', step() === 'namaste');
    markNext();
    if (first) return;
    if (state.level.cue === 'show') sayStep();
    else if (state.level.cue === 'ask') say('next');
    quietFor(state.level.cue === 'show' ? 9000 : state.level.helpAfter);
  }
  function stepDone() {
    state.index++;
    saveToday();
    if (state.index >= PUJA_STEPS.length) return finish();
    later(() => beginStep(), 900);
  }
  /** Something out of order: it still answers softly, and help comes sooner. */
  // Every out-of-order tap points at what comes next: it wiggles and pulses, and
  // (not more than every few seconds) Ba or Dada says the step. Help for the ladder
  // still counts only as before.
  let lastPointer = 0;
  function notYet(el) {
    sfx.play('tap');
    wobble(el);
    state.wrong++;
    const counts = !state.helping && state.wrong >= Math.max(1, state.level.wrongBeforeHelp);
    if (counts) help('wrong');
    else {
      markNext();
      if (performance.now() - lastPointer > 6000) {
        lastPointer = performance.now();
        sayStep();
      }
    }
    later(() => pointTo(nextTarget()), 420);
    quietFor(state.level.cue === 'show' ? 9000 : Math.max(5000, state.level.helpAfter));
  }
  function nextTarget() {
    if (step() === 'aarti' && state.aartiPhase === 'give') return state.given.includes('ba') ? dada : ba;
    if (step() === 'prasad' && state.shared.includes('rayna')) return state.shared.includes('dada') ? ba : dada;
    if (step() === 'flowers' && !state.flowerLifted) return flower;
    return targets[step()];
  }
  function pointTo(el) {
    if (!el) return;
    wobble(el);
    el.classList.remove('mandir-point');
    void el.offsetWidth;
    el.classList.add('mandir-point');
    later(() => el.classList.remove('mandir-point'), 1700);
  }
  // After the puja and its surprises: the bell pulses until she rings it, and any
  // other tap wiggles it, with a short "Ring the bell!" now and then.
  let lastRing = 0;
  function inviteAgain(speak) {
    if (!current() || !state.complete || surprises.running) return;
    bell.classList.add('mandir-again');
    stage.dataset.again = 'ring';
    if (speak) {
      lastRing = performance.now();
      say('again');
    }
  }
  function pointAtBell(speak = true) {
    if (!state.complete || surprises.running) return;
    bell.classList.add('mandir-again');
    pointTo(bell);
    if (speak && performance.now() - lastRing > 7000) {
      lastRing = performance.now();
      say('ring');
    }
  }
  const afterSurprises = () => inviteAgain(true);
  function wake() {
    quietFor(state.helping ? 9000 : state.level.cue === 'show' ? 9000 : state.level.helpAfter);
  }

  // ------------------------------------------------------------ the props
  function ringBell() {
    dadaPicture.src = pose('dada', 'bell');
    sfx.play('mandir_bell');
    status.textContent = 'The bell rings.';
    animate(
      bell.firstChild,
      [{ transform: 'rotate(-17deg)' }, { transform: 'rotate(18deg)' }, { transform: 'rotate(-7deg)' }, { transform: 'none' }],
      720,
    );
    animate(dadaPicture, [{ transform: 'rotate(0)' }, { transform: 'rotate(2deg)' }, { transform: 'none' }], 520);
  }
  function lightDiya() {
    state.lit = true;
    stage.classList.add('mandir-is-lit');
    lamp.src = prop('diya-lit');
    tray.src = prop('thali');
    sfx.play('mandir_wick');
    status.textContent = 'The diya is glowing.';
    animate(lamp, [{ filter: 'brightness(.85)' }, { filter: 'brightness(1.18)' }, { filter: 'none' }], 650);
  }
  function propTap(name) {
    if (!state.ready) return;
    wake();
    if (state.complete) {
      // After the puja everything still answers; the bell starts another one
      // (but not in the middle of a surprise, and in Dada's bell game it is hers).
      if (surprises.claim(name)) return;
      if (name === 'bell') {
        if (surprises.running) return ringRugBell();
        return again();
      }
      if (name === 'diya') animate(lamp, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.25)' }, { filter: 'none' }], 500);
      if (name === 'flowers') wobble(flower);
      if (name === 'prasad') wobble(prasad);
      return pointAtBell();
    }
    const at = PUJA_STEPS.indexOf(name);
    if (name === 'bell' && at < state.index) return ringBell();
    if (name === 'diya' && at < state.index) return void animate(lamp, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.25)' }, { filter: 'none' }], 500);
    if (at !== state.index) return notYet(targets[name]);
    if (name === 'bell') {
      ringBell();
      return stepDone();
    }
    if (name === 'diya') {
      lightDiya();
      return stepDone();
    }
    if (name === 'flowers') {
      state.flowerLifted = !state.flowerLifted;
      flower.classList.toggle('mandir-lifted', state.flowerLifted);
      sfx.play('mandir_petals');
      if (!state.helping && state.level.nameMurti) sayStep();
      return markNext();
    }
    if (name === 'prasad') return takePrasad();
  }

  // ------------------------------------------------------------ the murtis
  function murtiAnswer(id) {
    blessVisual(id);
    sfx.play(id === 'ganpati' ? 'mandir_ganpati' : 'mandir_hanuman');
    status.textContent = id === 'ganpati' ? 'Ganpati Bappa Morya!' : 'Jai Hanuman!';
    stage.dataset.darshan = id;
    say(id);
  }
  function blessVisual(id) {
    const m = murtis[id];
    m.layer.classList.remove('mandir-answer');
    void m.layer.offsetWidth;
    m.layer.classList.add('mandir-answer');
    later(() => m.layer.classList.remove('mandir-answer'), 1600);
    if (look.bless) {
      m.paint.src = look.bless[id];
      later(() => (m.paint.src = look.murti[id]), 1700);
    }
  }
  function offerTo(id) {
    state.offered.push(id);
    const bloom = image(prop('flower'), 'mandir-offered');
    bloom.style.setProperty('--tilt', (id === 'ganpati' ? -10 : 9) + 'deg');
    murtis[id].feet.append(bloom);
    flyFrom(flower, bloom);
    sfx.play('mandir_petals');
  }
  function flyFrom(from, to) {
    if (reducedMotion()) return;
    const a = from.getBoundingClientRect(),
      b = to.getBoundingClientRect();
    if (!b.width) return;
    const dx = a.left + a.width / 2 - (b.left + b.width / 2),
      dy = a.top + a.height / 2 - (b.top + b.height / 2);
    animate(
      to,
      [
        { transform: `translate(${dx}px, ${dy}px) scale(1.4)`, opacity: 0.6 },
        { transform: `translate(${dx * 0.4}px, ${dy * 0.5 - 40}px) scale(1.2)`, opacity: 1, offset: 0.55 },
        { transform: 'none', opacity: 1 },
      ],
      620,
      'ease-out',
    );
  }
  function murtiTap(id) {
    if (!state.ready) return;
    if (kanha?.claim(id) || surprises.claim(id)) return;
    wake();
    if (state.complete) {
      // He answers in his own voice; the bell only wiggles.
      murtiAnswer(id);
      return void pointAtBell(false);
    }
    if (step() !== 'flowers' || state.offered.includes(id)) return murtiAnswer(id);
    // Ba only expects one by name once she has asked for him.
    const want = state.asked ? murtiToFind(day, state.offered) : null;
    if (want && want !== id) {
      // The other murti still answers with its own name, so she hears who he is;
      // the flower stays in her hand for the one Ba asked for.
      murtiAnswer(id);
      state.wrong++;
      later(() => help('wrong'), 1700);
      return;
    }
    offerTo(id);
    murtiAnswer(id);
    state.flowerLifted = false;
    flower.classList.remove('mandir-lifted');
    if (state.offered.length >= 2) return later(stepDone, 1200);
    saveToday();
    markNext();
    if (state.helping || state.level.nameMurti) later(sayStep, 1900);
  }

  // A marigold carried by finger onto a murti is offered too.
  let carry = null;
  flower.addEventListener('pointerdown', (e) => {
    if (!state.ready || state.complete || step() !== 'flowers' || carry || !e.isPrimary) return;
    carry = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    try {
      flower.setPointerCapture(e.pointerId);
    } catch {}
  });
  flower.addEventListener('pointermove', (e) => {
    if (!carry || e.pointerId !== carry.id) return;
    const dx = e.clientX - carry.x,
      dy = e.clientY - carry.y;
    if (Math.hypot(dx, dy) > 10) carry.moved = true;
    if (carry.moved) flower.firstElementChild.style.transform = `translate(${dx}px, ${dy}px) scale(1.15)`;
  });
  const drop = (e) => {
    if (!carry || e.pointerId !== carry.id) return;
    const moved = carry.moved;
    carry = null;
    flower.firstElementChild.style.transform = '';
    if (!moved || e.type === 'pointercancel') return;
    flower.dataset.dragged = String(Date.now());
    const hit = document
      .elementsFromPoint(e.clientX, e.clientY)
      .find((el) => el.classList?.contains('mandir-murti'));
    if (hit) murtiTap(hit.dataset.murti);
    else markNext();
  };
  flower.addEventListener('pointerup', drop);
  flower.addEventListener('pointercancel', drop);
  flower.addEventListener(
    'click',
    (e) => {
      // A drag ends in a click on some browsers; that is not a second tap.
      if (Date.now() - Number(flower.dataset.dragged || 0) < 400) e.stopImmediatePropagation();
    },
    true,
  );

  // ------------------------------------------------------------ the aarti
  let path = [],
    origin = null,
    carried = null;
  function aartiStart(e) {
    if (state.pointer !== null || e.button > 0 || !e.isPrimary || !state.ready) return;
    state.pointer = e.pointerId;
    if (step() === 'aarti' && !state.complete && state.aartiPhase === 'circle') startChalisa();
    const r = thali.getBoundingClientRect();
    origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    path = [{ x: e.clientX, y: e.clientY }];
    stage.classList.add('mandir-circling');
    try {
      thali.setPointerCapture(e.pointerId);
    } catch {}
    e.preventDefault();
  }
  function aartiMove(e) {
    if (e.pointerId !== state.pointer) return;
    const p = { x: e.clientX, y: e.clientY };
    if (Math.hypot(p.x - path.at(-1).x, p.y - path.at(-1).y) < 2) return;
    path.push(p);
    if (path.length > 2400) path = path.slice(-1200);
    // While circling it stays near its place; carrying it to Ba or Dada it goes anywhere.
    const carrying = step() === 'aarti' && state.aartiPhase !== 'circle';
    const limit = carrying ? Math.max(stage.clientWidth, stage.clientHeight) : stage.clientHeight * 0.32;
    const dx = Math.max(-limit, Math.min(limit, p.x - origin.x)),
      dy = Math.max(-limit, Math.min(limit, p.y - origin.y));
    tray.style.transform = `translate(${dx}px, ${dy}px)`;
    carried = { x: dx, y: dy };
    if (step() === 'aarti' && !state.complete && !carrying) {
      const loops = loopCount(path);
      if (loops > (path.loops || 0)) {
        path.loops = loops;
        circleMade();
      }
    }
  }
  function circleMade() {
    // However her circling began (on the thali or sliding onto it), the Chalisa starts.
    if (step() === 'aarti' && !state.complete && state.aartiPhase === 'circle') startChalisa();
    state.circles++;
    dadaPicture.src = pose('dada', 'aarti');
    count.textContent = '';
    for (let i = 0; i < state.level.circles; i++) {
      const flame = image(prop('diya-lit'), i < state.circles ? 'is-done' : '');
      count.append(flame);
    }
    stage.classList.add('mandir-counting');
    sfx.play('chime');
    // Under the Chalisa the flames do the counting; nothing talks over the singing.
    if (!chalisa.playing && !chalisa.loading && !familyChalisa) sayDigit(Math.min(9, state.circles));
    status.textContent = `The aarti thali went round ${state.circles}.`;
    stage.dataset.circles = String(state.circles);
    if (state.circles >= state.level.circles) {
      state.index === PUJA_STEPS.indexOf('aarti') && (state.circles = state.level.circles);
      later(aartiDone, 700);
    }
  }
  function aartiDone() {
    if (step() !== 'aarti' || state.aartiEnding) return;
    state.aartiEnding = true;
    stage.classList.add('mandir-aarti');
    const after = () => {
      if (!current() || step() !== 'aarti') return;
      stage.classList.remove('mandir-aarti', 'mandir-counting');
      count.textContent = '';
      startGiving();
    };
    // The Chalisa sings on to the end of its line, then fades, then Ba speaks.
    // Still loading when her circles are done: let it go, and the bells play instead.
    if (chalisa.loading) chalisa.stop();
    if (chalisa.playing) {
      stage.dataset.chalisa = 'ending';
      return void chalisa.finish().then(() => {
        delete stage.dataset.chalisa;
        after();
      });
    }
    if (familyChalisa) return void familyChalisa.then(after);
    sfx.play('mandir_aarti');
    later(after, 1800);
  }

  // ------------------------------------------------------------ the aarti for Ba and Dada
  // Balk, Dec 9: "giving Jai from the arti to bhagavan and ba and dada". After her
  // circles she carries the lit thali to Ba and to Dada (a tap on them, a drag onto
  // them, or a tap on the thali all bring it); each takes the aarti and says Jai.
  // Then it comes to her. Like the prasad, the step is done once everyone has had it.
  function startGiving() {
    if (!current() || step() !== 'aarti' || state.complete || state.aartiPhase !== 'circle') return;
    state.aartiPhase = 'give';
    state.helping = state.level.cue === 'show';
    stage.dataset.aarti = 'give';
    stage.classList.add('mandir-aarti-lit');
    dadaPicture.src = pose('dada', restingDada());
    status.textContent = 'Bring the aarti to Ba and Dada.';
    markNext();
    say('aarti_give');
    quietFor(state.helping ? 9000 : Math.max(6000, state.level.helpAfter));
  }
  const waitingFor = () => ['ba', 'dada'].find((who) => !state.given.includes(who));
  /** Whose picture a carried thali was let go over (a generous reach), if anyone's. */
  function droppedOn(point) {
    if (!point) return null;
    for (const [who, el] of [['ba', ba], ['dada', dada]]) {
      const r = el.getBoundingClientRect();
      const padX = r.width * 0.2,
        padY = r.height * 0.1;
      if (point.x >= r.left - padX && point.x <= r.right + padX && point.y >= r.top - padY && point.y <= r.bottom + padY) return who;
    }
    return null;
  }
  function giveAarti(who, from = null) {
    if (step() !== 'aarti' || state.aartiPhase !== 'give' || state.complete) return false;
    if (state.giving) return true;
    if (state.given.includes(who)) return false;
    state.giving = who;
    state.given.push(who);
    cancel(nudge);
    const person = who === 'ba' ? ba : dada;
    const picture = who === 'ba' ? baPicture : dadaPicture;
    // The thali travels to them, goes round once in front of them, and comes home.
    const t = tray.getBoundingClientRect();
    const p = person.getBoundingClientRect();
    const dx = p.left + p.width / 2 - (t.left + t.width / 2),
      dy = p.top + p.height * 0.6 - (t.top + t.height / 2);
    const r = Math.max(10, Math.min(26, stage.clientHeight * 0.03));
    const round = Array.from({ length: 9 }, (_, i) => ({
      transform: `translate(${dx + Math.sin((i * Math.PI) / 4) * r}px, ${dy + (Math.cos((i * Math.PI) / 4) - 1) * r}px)`,
      offset: 0.3 + i * 0.05,
    }));
    animate(
      tray,
      [
        { transform: from ? `translate(${from.x}px, ${from.y}px)` : 'none', offset: 0 },
        ...round,
        { transform: `translate(${dx}px, ${dy}px)`, offset: 0.8 },
        { transform: 'none', offset: 1 },
      ],
      2600,
    );
    later(() => {
      if (step() !== 'aarti' || state.complete) return;
      // They take it: hands over the flame, then to their eyes, and a happy Jai.
      setPose(picture, who, AARTI_TAKE.ready ? AARTI_TAKE.pose : AARTI_TAKE.fallback[who], 1900);
      person.classList.add('mandir-taking');
      sfx.play('chime');
      status.textContent = who === 'ba' ? 'Ba takes the aarti. Jai Shri Krishna!' : 'Dada takes the aarti. Jai Shri Krishna!';
      say(who === 'ba' ? 'jai_ba' : 'jai_dada');
    }, 800);
    later(() => {
      person.classList.remove('mandir-taking');
      state.giving = null;
      if (step() !== 'aarti' || state.complete) return;
      saveToday();
      markNext();
      if (!waitingFor()) return void later(startSelf, 500);
      quietFor(state.helping ? 9000 : Math.max(6000, state.level.helpAfter));
    }, 2700);
    return true;
  }
  function startSelf() {
    if (!current() || step() !== 'aarti' || state.complete || state.aartiPhase !== 'give') return;
    state.aartiPhase = 'self';
    stage.dataset.aarti = 'self';
    markNext();
    say('aarti_you');
    quietFor(9000);
  }
  function takeAartiSelf() {
    if (step() !== 'aarti' || state.aartiPhase !== 'self' || state.complete) return;
    state.aartiPhase = 'taken';
    stage.dataset.aarti = 'taken';
    cancel(nudge);
    markNext();
    // The thali comes up close, as if held out to her, and its warmth fills the room.
    const t = tray.getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    const dx = s.left + s.width / 2 - (t.left + t.width / 2),
      dy = s.top + s.height * 0.6 - (t.top + t.height / 2);
    const near = `translate(${dx}px, ${dy}px) scale(1.9)`;
    animate(tray, [{ transform: 'none' }, { transform: near, offset: 0.35 }, { transform: near, offset: 0.7 }, { transform: 'none' }], 2200);
    stage.classList.add('mandir-warm');
    sfx.play('chime');
    status.textContent = 'Your turn for the aarti. Jai Shri Krishna!';
    say('jai_you');
    setPose(baPicture, 'ba', 'clapping', 1800);
    later(() => stage.classList.remove('mandir-warm'), 2100);
    later(() => {
      stage.classList.remove('mandir-aarti-lit');
      delete stage.dataset.aarti;
      if (step() === 'aarti' && !state.complete) stepDone();
    }, 2300);
  }
  // Dada's own recording of the Chalisa line wins; otherwise the licensed recording.
  const chalisa = openChalisa();
  let familyChalisa = null;
  function startChalisa() {
    if (chalisa.playing || chalisa.loading || familyChalisa) return;
    speech.cancel();
    if (recorded.has('mandir_chalisa')) {
      familyChalisa = speech.say('mandir_chalisa').finally(() => (familyChalisa = null));
      return;
    }
    void chalisa.start(day).then(() => {
      if (chalisa.playing) stage.dataset.chalisa = 'playing';
    });
  }
  function orbit() {
    // Dada shows the circle with the thali.
    stage.classList.add('mandir-aarti-show');
    dadaPicture.src = pose('dada', 'aarti');
    const radius = Math.max(14, Math.min(38, stage.clientHeight * 0.045));
    const frames = Array.from({ length: 13 }, (_, i) => ({
      transform: `translate(${Math.sin((i * Math.PI) / 6) * radius}px,${(Math.cos((i * Math.PI) / 6) - 1) * radius}px)`,
    }));
    animate(tray, frames, 1100);
    later(() => stage.classList.remove('mandir-aarti-show'), 1150);
  }
  function aartiEnd(e, cancelled = false) {
    if (e.pointerId !== state.pointer) return;
    if (!cancelled) aartiMove(e);
    const loops = path.loops || 0;
    const travelled = path.length > 1 ? Math.hypot(path.at(-1).x - path[0].x, path.at(-1).y - path[0].y) : 0;
    const last = path.at(-1),
      drop = carried;
    state.pointer = null;
    path = [];
    origin = null;
    carried = null;
    tray.style.transform = '';
    stage.classList.remove('mandir-circling');
    try {
      thali.releasePointerCapture(e.pointerId);
    } catch {}
    if (cancelled) return;
    wake();
    if (step() === 'aarti' && !state.complete && state.aartiPhase !== 'circle') {
      if (state.aartiPhase === 'self') return takeAartiSelf();
      if (state.aartiPhase !== 'give') return;
      const onto = droppedOn(last);
      if (onto && giveAarti(onto, drop)) return;
      // A tap on the thali carries it to whoever is still waiting.
      if (travelled < 12 && giveAarti(waitingFor())) return;
      // Let go somewhere else: it glides home and the ones still waiting glow.
      if (drop) animate(tray, [{ transform: `translate(${drop.x}px, ${drop.y}px)` }, { transform: 'none' }], 420);
      state.helping = true;
      return markNext();
    }
    if (state.complete) {
      if (surprises.claim('thali')) return;
      orbit();
      return void pointAtBell();
    }
    if (step() !== 'aarti') {
      if (PUJA_STEPS.indexOf('aarti') < state.index) return void orbit();
      return notYet(thali);
    }
    if (!loops) {
      // A tap or a straight push: Dada shows how, and it never counts against her.
      orbit();
      sfx.play('tap');
      if (travelled < 12 || !state.helping) help(state.helping ? 'show' : 'wrong');
    }
  }
  thali.addEventListener('pointerdown', aartiStart);
  thali.addEventListener('pointermove', aartiMove);
  thali.addEventListener('pointerup', (e) => aartiEnd(e));
  thali.addEventListener('pointercancel', (e) => aartiEnd(e, true));
  thali.addEventListener('lostpointercapture', (e) => aartiEnd(e, true));
  thali.addEventListener('click', (e) => {
    // Keyboard and switch access: each press is one circle.
    if (e.detail !== 0 || e.pointerType || step() !== 'aarti' || state.complete) return;
    if (state.aartiPhase === 'circle') circleMade();
    else if (state.aartiPhase === 'give') giveAarti(waitingFor());
    else if (state.aartiPhase === 'self') takeAartiSelf();
  });

  // ------------------------------------------------------------ folded hands
  let holdFrame = 0,
    holdFrom = 0,
    holdId = null;
  function holdProgress(add) {
    state.held = Math.min(state.level.holdMs, state.held + add);
    const p = state.held / state.level.holdMs;
    hold.style.setProperty('--held', String(p));
    if (p >= 1) return handsDone();
  }
  function holdTick(now) {
    if (holdId === null || step() !== 'namaste') return;
    holdProgress(now - holdFrom);
    holdFrom = now;
    if (step() === 'namaste' && holdId !== null) holdFrame = requestAnimationFrame(holdTick);
  }
  let holdTouch = 0;
  ba.addEventListener('pointerdown', (e) => {
    if (!state.ready || state.complete || step() !== 'namaste' || holdId !== null || !e.isPrimary) return;
    holdTouch = performance.now();
    holdId = e.pointerId;
    try {
      ba.setPointerCapture(e.pointerId);
    } catch {}
    stage.classList.add('mandir-hands-folded');
    if (state.held === 0) sfx.play('mandir_petals');
    // Each touch counts for something, so four quick taps also finish it.
    holdProgress(state.level.holdMs * 0.25);
    holdFrom = performance.now();
    holdFrame = requestAnimationFrame(holdTick);
    wake();
  });
  const release = (e) => {
    if (holdId === null || e.pointerId !== holdId) return;
    holdId = null;
    cancelAnimationFrame(holdFrame);
    if (step() === 'namaste') stage.classList.remove('mandir-hands-folded');
  };
  ba.addEventListener('pointerup', release);
  ba.addEventListener('pointercancel', release);
  ba.addEventListener('lostpointercapture', release);
  function handsDone() {
    if (step() !== 'namaste') return;
    holdId = null;
    cancelAnimationFrame(holdFrame);
    stage.classList.add('mandir-hands-folded');
    sfx.play('mandir_bell');
    status.textContent = 'Hands folded with Ba.';
    animate(baPicture, [{ transform: 'none' }, { transform: 'translateY(2%) rotate(1.5deg)' }, { transform: 'none' }], 780);
    for (const id of ['ganpati', 'hanuman']) murtis[id].layer.classList.add('mandir-answer');
    later(() => {
      stage.classList.remove('mandir-hands-folded', 'mandir-holding-step');
      for (const id of ['ganpati', 'hanuman']) murtis[id].layer.classList.remove('mandir-answer');
    }, 1500);
    stepDone();
  }

  // ------------------------------------------------------------ prasad
  function takePrasad() {
    if (state.shared.includes('rayna')) return void wobble(prasad);
    state.shared.push('rayna');
    sfx.play('munch');
    status.textContent = 'Prasad for Rayna.';
    animate(
      prasad.firstChild,
      [{ transform: 'none' }, { transform: 'translateY(-18%) scale(1.15)' }, { transform: 'none' }],
      600,
    );
    state.helping = state.level.cue === 'show';
    saveToday();
    markNext();
    later(() => {
      if (step() !== 'prasad' || state.complete) return;
      if (state.helping) say('share');
      quietFor(state.helping ? 9000 : state.level.helpAfter);
    }, 900);
  }
  function share(person) {
    if (state.shared.includes(person)) return false;
    state.shared.push(person);
    sfx.play('munch');
    if (person === 'dada') setPose(dadaPicture, 'dada', 'laughing', 1800);
    else setPose(baPicture, 'ba', 'clapping', 1800);
    say(person === 'dada' ? 'yum_dada' : 'yum_ba');
    markNext();
    saveToday();
    if (state.shared.includes('dada') && state.shared.includes('ba')) later(stepDone, 1500);
    return true;
  }

  // ------------------------------------------------------------ Ba and Dada
  // Ba and Dada are who she asks: a tap on either shows what comes next.
  function baTap() {
    // The click that ends a folded-hands touch is not a second tap on Ba.
    if (!state.ready || performance.now() - holdTouch < 1500 || kanha?.claim('ba')) return;
    if (step() === 'namaste') return;
    if (step() === 'aarti' && state.aartiPhase === 'give' && giveAarti('ba')) return;
    if (step() === 'prasad' && state.shared.includes('rayna') && share('ba')) return;
    personAnswer(baPicture, 'ba');
  }
  function dadaTap() {
    if (!state.ready || kanha?.claim('dada')) return;
    if (step() === 'aarti' && state.aartiPhase === 'give' && giveAarti('dada')) return;
    if (step() === 'prasad' && state.shared.includes('rayna') && share('dada')) return;
    if (step() === 'bell' && !state.complete) {
      ringBell();
      return stepDone();
    }
    personAnswer(dadaPicture, 'dada');
  }
  function personAnswer(picture, who) {
    wake();
    animate(picture, [{ transform: 'none' }, { transform: 'translateY(-3%) rotate(-2deg)' }, { transform: 'none' }], 460);
    sfx.play(sfx.familyCue(who));
    if (state.complete) return void pointAtBell();
    help('ask');
  }

  // ------------------------------------------------------------ the end
  function finish() {
    state.complete = true;
    state.helping = false;
    cancel(nudge);
    markNext();
    stage.classList.add('mandir-complete');
    later(() => (prasad.hidden = true), 1200);
    const result = finishPuja(state.record, day, state.helped.size);
    // Each whole puja earns one or two surprises; they do not come back until the next.
    state.record = { ...result.record, surprises: earn(result.record.surprises, earnSurprises()) };
    void savePuja(state.record).catch(() => {});
    setPose(baPicture, 'ba', 'clapping', 2600);
    setPose(dadaPicture, 'dada', 'laughing', 2600);
    sfx.play('mandir_done');
    for (const id of ['ganpati', 'hanuman']) murtis[id].layer.classList.add('mandir-answer');
    later(() => {
      for (const id of ['ganpati', 'hanuman']) murtis[id].layer.classList.remove('mandir-answer');
    }, 2200);
    stage.dataset.level = String(state.record.level);
    stage.dataset.done = String(state.record.done);
    const closing = async () => {
      await say('done');
      if (!current()) return;
      if (result.firstToday) {
        showDiyas(state.record.days, true);
        await say('new_diya');
      }
      if (!current()) return;
      if (result.byHeart || result.promoted) await say('by_heart');
      if (!current()) return;
      back.classList.add('mandir-way-out');
      void surprises.run().then(afterSurprises);
    };
    later(() => void closing(), 1300);
  }
  function again() {
    // Another puja on the same day: everything back to the start, the diya stays.
    state.complete = false;
    state.index = 0;
    state.offered = [];
    state.shared = [];
    state.helped = new Set();
    stage.classList.remove('mandir-complete', 'mandir-is-lit');
    back.classList.remove('mandir-way-out');
    bell.classList.remove('mandir-again');
    delete stage.dataset.again;
    lamp.src = prop('diya');
    tray.src = prop('thali-unlit');
    prasad.hidden = true;
    baPicture.src = pose('ba', 'namaste');
    for (const id of ['ganpati', 'hanuman']) murtis[id].feet.replaceChildren();
    surprises.stop();
    chalisa.stop();
    ringBell();
    state.index = 1;
    saveToday();
    later(() => beginStep(), 900);
  }

  // ------------------------------------------------------------ what grows
  function showDiyas(days, fresh = false) {
    diyas.replaceChildren();
    // Seven places along the ledge's front edge, filled from the outside in.
    const order = [0, 6, 1, 5, 2, 4, 3];
    days.forEach((d, i) => {
      const lit = image(prop('diya-lit'), 'mandir-day-diya');
      lit.dataset.day = d;
      lit.style.setProperty('--slot', String(order[i] ?? i));
      diyas.append(lit);
      if (fresh && i === days.length - 1)
        animate(lit, [{ opacity: 0, transform: 'translateY(-60%) scale(1.6)' }, { opacity: 1, transform: 'none' }], 900, 'ease-out');
    });
    diyas.dataset.days = String(days.length);
    diyas.setAttribute('aria-label', days.length + (days.length === 1 ? ' diya' : ' diyas') + ' for the days of puja');
  }

  function saveToday() {
    state.record = {
      ...state.record,
      today: { day, step: state.index, offered: [...state.offered], shared: [...state.shared], complete: state.complete },
    };
    void savePuja(state.record).catch(() => {});
  }

  // ------------------------------------------------------------ Kanha
  const kanha = openKanha({
    stage,
    scene,
    murtis,
    people: { ba: baPicture, dada: dadaPicture },
    art: look,
    say,
    later,
    cancel,
    current,
    poses(who, name) {
      if (who === 'ba') baPicture.src = pose('ba', name || restingBa());
      else dadaPicture.src = pose('dada', name || restingDada());
    },
    onFound() {
      state.record = foundKanha(state.record);
      void savePuja(state.record).catch(() => {});
    },
  });

  function ringRugBell() {
    sfx.play('mandir_bell');
    animate(
      bell.firstChild,
      [{ transform: 'rotate(-17deg)' }, { transform: 'rotate(18deg)' }, { transform: 'rotate(-7deg)' }, { transform: 'none' }],
      620,
    );
  }
  const surprises = openSurprises({
    stage,
    scene,
    kanha,
    murtis,
    people: { ba: baPicture, dada: dadaPicture },
    poses: (who, name) => (who === 'ba' ? (baPicture.src = pose('ba', name || restingBa())) : (dadaPicture.src = pose('dada', name || restingDada()))),
    say,
    sayDigit,
    later,
    cancel,
    current,
    bellButton: bell,
    props: { bell, diya, flowers: flower, thali },
    wobble,
    ringBell: ringRugBell,
    bless: blessVisual,
    getRecord: () => ({ finds: state.record.kanha.finds, surprises: state.record.surprises }),
    setSurprises(value) {
      state.record = { ...state.record, surprises: value };
      void savePuja(state.record).catch(() => {});
    },
  });

  // ------------------------------------------------------------ arrival
  stage.addEventListener('pointerdown', () => (state.nudges = 0), { capture: true });
  const opened = performance.now();
  // The tap that opened the room can land here as its click; that one is nothing.
  stage.addEventListener(
    'click',
    (e) => {
      if (performance.now() - opened < 650) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );

  void visitMandir()
    .then((days) => {
      if (!current()) return;
      garland.replaceChildren();
      for (const [i, d] of days.entries()) {
        const bloom = image(prop('flower'), 'mandir-visit-flower');
        bloom.dataset.day = d;
        bloom.style.setProperty('--drop', Math.sin(((i + 0.5) * Math.PI) / days.length) * 30 + '%');
        garland.append(bloom);
      }
      garland.dataset.days = String(days.length);
      garland.setAttribute('aria-label', days.length + ' visit-day flowers on your garland');
    })
    .catch(() => {
      if (current()) status.textContent = 'The garland could not be saved on this device.';
    });

  void Promise.all([loadPuja().catch(() => pujaRecord(null)), recordingsRead]).then(([record]) => {
    if (!current()) return;
    state.record = record;
    state.level = PUJA_LEVELS[record.level];
    stage.dataset.level = String(record.level);
    showDiyas(record.days);
    const resume = resumeFor(record, day);
    state.index = resume.complete ? PUJA_STEPS.length : resume.step;
    state.offered = resume.offered;
    state.shared = resume.shared;
    // What she already did today is still there.
    if (state.index > PUJA_STEPS.indexOf('diya')) {
      state.lit = true;
      stage.classList.add('mandir-is-lit');
      lamp.src = prop('diya-lit');
      tray.src = prop('thali');
    }
    for (const id of state.offered) murtis[id].feet.append(image(prop('flower'), 'mandir-offered'));
    state.ready = true;
    if (resume.complete) {
      state.complete = true;
      stage.classList.add('mandir-complete');
      back.classList.add('mandir-way-out');
      markNext();
      if (record.surprises.left) void surprises.run({ returning: true }).then(afterSurprises);
      else inviteAgain(true);
      return;
    }
    beginStep(true);
    const greeting = state.index > 0 ? null : record.level === 1 ? 'hello' : 'yourself';
    (greeting ? say(greeting) : Promise.resolve()).then(() => {
      if (!current() || state.complete) return;
      if (state.level.cue === 'show' || state.index > 0) help('show');
      quietFor(state.level.cue === 'show' ? 9000 : state.level.helpAfter);
    });
  });

  return {
    holding: () => state.pointer !== null || holdId !== null || carry !== null,
    close({ to } = {}) {
      if (music.currentLayer() === 'mandir') music.layer(previousLayer);
      disposed = true;
      state.pointer = null;
      cancelAnimationFrame(holdFrame);
      for (const t of timers) clearTimeout(t);
      timers.clear();
      resize?.disconnect();
      if (!resize) removeEventListener('resize', layout);
      surprises.stop();
      chalisa.close();
      speech.cancel();
      if (to?.width && !reducedMotion() && stage.animate) {
        stage.style.pointerEvents = 'none';
        const fold = stage.animate([{ clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 }, { clipPath: clipTo(to), opacity: 0.6 }], {
          duration: 380,
          easing: 'ease-in',
          fill: 'forwards',
        });
        fold.onfinish = fold.oncancel = () => stage.remove();
        setTimeout(() => stage.remove(), 600);
      } else stage.remove();
    },
  };
}
