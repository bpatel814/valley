import music from '../audio/music.js';
import speech, { hasLocalLine, useFamilyLine } from '../audio/speech.js';
import sfx from '../audio/sfx.js';
import { today } from '../state/session.js';
import { visitMandir, loadPuja, savePuja } from '../state/mandir.js';
import { MANDIR_LINES, MANDIR_SAY } from '../data/mandir-phrases.js';
import { carryPlate, lightTrace, orbitFrames, rejoinArc, wideEnough } from './aarti-path.js';
import { followAarti } from '../next/ba/aarti-light.js';
import { PUJA_LEVELS, pujaRecord, resumeFor, finishPuja, foundKanha, loopCount, headingTurn, stepsFor, nextMurti, earnSurprises, earn, AARTI_HELP_AFTER } from './mandir-puja.js';
import { MANDIR_SCENE, mandirArt, AARTI_TAKE, AGARBATTI, DIYA_FLAME, mandirPose } from './mandir-scene.js';
import { openKanha } from './mandir-kanha.js';
import { openSurprises } from './mandir-surprises.js';
import { openChalisa, CHALISA_AT_LEAST } from './mandir-chalisa.js';

const art = 'assets/art/final/';
const prop = (id) => art + 'family-home/mandir-' + id + '.webp';
const pose = (person, id) => art + 'people/' + person + '/' + mandirPose(person, id) + '.webp';
// A simple outline on the carved ledge opens into a real marigold.
const FLOWER_SPACE = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-24 -24 48 48">' +
  '<path fill="#53211d" fill-opacity=".54" stroke="#ffe8ae" stroke-width="2.7" stroke-linejoin="round" d="' +
  Array.from({ length: 8 }, (_, i) => {
    const a = Math.PI / 4, p = (t, r) => [Math.cos(t * a) * r, Math.sin(t * a) * r].map(Math.round).join(' ');
    return (i ? '' : 'M' + p(0, 13)) + ' Q' + p(i + .5, 30) + ' ' + p(i + 1, 13);
  }).join('') + 'Z"/><circle r="5" stroke="#ffe8ae" fill="none" stroke-width="2.5"/></svg>'
);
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
  if (fn) {
    // A browser may omit the click just after a drag. A real tap still has a
    // down/up pair. Defer to the native click first and never repeat a drag.
    let down, waiting, answered = -Infinity;
    el.addEventListener('pointerdown', e => {
      if (e.isPrimary && e.button === 0) {
        down = e; answered = -Infinity;
        delete el.dataset.swung; delete el.dataset.dragged; delete el.dataset.answered;
      }
    });
    el.addEventListener('pointercancel', () => { down = null; });
    el.addEventListener('pointerup', e => {
      if (!down || down.pointerId !== e.pointerId) return;
      const d = down; down = null;
      if (e.pointerType === 'mouse' || Math.hypot(d.clientX - e.clientX, d.clientY - e.clientY) > 10) return;
      clearTimeout(waiting);
      waiting = setTimeout(() => {
        if (!el.isConnected || el.closest('[hidden],[inert]') || el.disabled || el.dataset.swung || el.dataset.dragged || el.dataset.answered) return;
        answered = performance.now(); el.click();
      }, 65);
    });
    el.addEventListener('click', e => {
      clearTimeout(waiting);
      if (e.isTrusted && e.detail && performance.now() - answered < 500) return;
      fn(e);
    });
  }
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

/** Which way a let-go aarti thali went: toward Ba (on the left), toward Dada (on
 * the right), or toward nobody. Anywhere in their direction is enough. */
export function towardWhom(dx, dy, reach = 60) {
  if (Math.abs(dx) < reach || Math.abs(dx) < Math.abs(dy) * 0.6) return null;
  return dx < 0 ? 'ba' : 'dada';
}

const reducedMotion = () =>
  document.documentElement.classList.contains('reduced-motion') ||
  globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Where an <img> with object-fit: contain actually draws its picture. */
function drawnRect(img) {
  const r = img.getBoundingClientRect();
  const nw = img.naturalWidth || r.width || 1,
    nh = img.naturalHeight || r.height || 1;
  const s = Math.min(r.width / nw, r.height / nh) || 1;
  const w = nw * s,
    h = nh * s;
  return { left: r.left + (r.width - w) / 2, top: r.top + (r.height - h) / 2, width: w, height: h };
}

// The puja (Balk, Dec 10: "too many things she has to do ... I would rather it be
// just like a diya, agarbati ... and then like the bell and the flowers can be like
// an optional part"): she lights the diya, lights the agarbatti from its flame, and
// circles the aarti while the Chalisa plays; then the aarti goes to Ba and to Dada
// by itself and the puja is done. The bell, the marigolds and the prasad answer
// whenever she touches them and are never asked for. After the surprises the rug
// goes back to how she found it and the diya glows: lighting it starts another.
export function openMandir(host, onBack, { from, after = null, pending = null } = {}) {
  const day = today();
  const look = mandirArt();
  const STEPS = stepsFor(AGARBATTI.ready);
  const stage = element('section', 'mandir-room');
  stage.setAttribute('aria-label', "Ba and Dada's mandir");
  if (AGARBATTI.ready) stage.classList.add('mandir-has-agarbatti');
  const scene = element('div', 'mandir-scene');
  const background = image(look.room, 'mandir-background', 'Ganpati Bappa and Hanuman in the wooden home mandir');
  scene.append(background);

  // Each murti is its own layer: its own painted file and an answering pose, so it
  // can glow along its edge and Kanha can hide behind it.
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
  ba.append(baPicture);
  const dada = button('mandir-dada', 'Dada', () => dadaTap());
  const dadaPicture = image(pose('dada', 'bell'), 'mandir-person');
  dada.append(dadaPicture);
  const back = button('mandir-back', "Return to Ba's room", onBack);
  back.append(image(art + 'home/family-house.webp', 'mandir-back-home'));
  const bell = button('mandir-bell', 'Ring the mandir bell', () => bellTap());
  bell.append(image(prop('bell'), ''));
  const diya = button('mandir-diya', 'Light the diya', () => diyaTap());
  const lamp = image(prop('diya'), '');
  diya.append(lamp);
  // The agarbatti: an empty brass stand, its sticks over it (they lift out to the
  // diya's flame), and smoke that rises from the lit tips.
  let agarbatti = null,
    sticks = null;
  if (AGARBATTI.ready) {
    agarbatti = button('mandir-agarbatti', 'Light the agarbatti', () => agarbattiTap());
    sticks = image(AGARBATTI.sticks, 'mandir-sticks');
    const smoke = element('span', 'mandir-smoke');
    smoke.setAttribute('aria-hidden', 'true');
    AGARBATTI.smoke.forEach((src, i) => smoke.append(image(src, 'mandir-wisp mandir-wisp-' + (i + 1))));
    agarbatti.style.setProperty('--tip-x', String(AGARBATTI.tip[0]));
    agarbatti.style.setProperty('--tip-y', String(AGARBATTI.tip[1]));
    agarbatti.append(image(AGARBATTI.stand, 'mandir-stand'), sticks, smoke);
  }
  const thali = button('mandir-thali', 'Circle the aarti thali');
  // The thali's little diya is lit from the big one: unlit until she lights it.
  const tray = image(prop('thali-unlit'), 'mandir-brass');
  thali.append(tray);
  const flower = button('mandir-flower', 'Marigolds to offer', () => flowerTap());
  flower.append(image(prop('flower'), ''));
  const prasad = button('mandir-prasad', 'Prasad', () => prasadTap());
  prasad.append(image(prop('prasad'), ''));
  // Round the aarti: a circle started anywhere near the thali counts, not only on it.
  const zone = element('div', 'mandir-aarti-zone');
  zone.setAttribute('aria-hidden', 'true');
  const cue = element('span', 'mandir-circle-guide');
  cue.setAttribute('aria-hidden', 'true');
  const count = element('span', 'mandir-count');
  count.setAttribute('aria-hidden', 'true');
  const words = element('span', 'mandir-words');
  words.lang = 'gu';
  words.setAttribute('aria-hidden', 'true');
  const status = element('span', 'mandir-status');
  status.setAttribute('aria-live', 'polite');
  stage.append(scene, ba, dada, zone, cue, count, bell, diya, ...(agarbatti ? [agarbatti] : []), thali, flower, prasad, back, words, status);
  const targets = { diya, agarbatti, aarti: thali };

  const previousLayer = music.currentLayer();
  music.layer('mandir');
  host.prepend(stage);
  const light = followAarti(stage);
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
  const pause = (ms) => new Promise((resolve) => later(resolve, ms));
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
  // The family's recordings in either language come before the bundled voices.
  const recorded = new Set();
  // Keep the sung aarti unless the family recorded its own Chalisa.
  const localKeys = ['mandir_chalisa'];
  for (let n = 1; n <= 9; n++) localKeys.push('digit_' + n);
  const gujarati = new Set();
  const recordingsRead = Promise.all([
    ...localKeys.map(async key => { if (await hasLocalLine(key)) recorded.add(key); }),
    ...Object.entries(MANDIR_SAY).map(async ([moment, [family, narrator]]) => {
      // The invitation to visit the mandir doesn't ask her to try on her own.
      if (moment === 'yourself' ? await hasLocalLine(family) : await useFamilyLine(family, narrator)) gujarati.add(moment);
    }),
  ]);
  // Little captions for a grown-up to say along. No reading is required
  // to choose an object. The same key picks the device recording first.
  let hideWords;
  function caption(text, ms = 2350) {
    if (!text || !current()) return;
    cancel(hideWords);
    words.textContent = text;
    words.classList.add('is-said');
    hideWords = later(() => words.classList.remove('is-said'), ms);
  }
  function say(moment) {
    const [family, narrator] = MANDIR_SAY[moment] || [];
    const key = gujarati.has(moment) ? family : narrator;
    if (family && MANDIR_LINES[family]?.text && !singing()) caption(moment === 'yourself' && key === narrator ? 'આજે તું જાતે પૂજા કરીશ?' : MANDIR_LINES[family].text);
    if (!key) return Promise.resolve();
    speech.cancel();
    return speech.say(key);
  }
  function sayDigit(n) {
    speech.cancel();
    void speech.say(recorded.has('digit_' + n) ? 'digit_' + n : 'gu_count_' + n);
  }
  // Under the Chalisa, and inside a surprise, the things she touches freely answer
  // with their own sound and picture but say nothing over the singing.
  const singing = () => chalisa.playing || chalisa.loading || !!familyChalisa;
  function sayFree(moment) {
    if (singing() || surprises.running) return Promise.resolve();
    return say(moment);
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
  /** While a surprise plays, the room's own things only stir when touched, at most
   * now and then: no sound, no voice, nothing flying, nobody's pose taken (Neon, Dec 11;
   * Balk: "make them not as spammy"). */
  const quietAt = new WeakMap();
  const murtiGlowAt = {};
  function quietly(el) {
    if (performance.now() - (quietAt.get(el) ?? -Infinity) > 700) wobble(el);
    quietAt.set(el, performance.now());
  }
  function setPose(picture, person, id, ms) {
    picture.src = pose(person, id);
    // A happy little bounce, so a stand-in pose still answers.
    if (ms) animate(picture, [{ transform: 'none' }, { transform: 'translateY(-4%)' }, { transform: 'none' }], 420);
    if (ms) later(() => (picture.src = pose(person, person === 'ba' ? restingBa() : restingDada())), ms);
  }
  const restingBa = () => 'namaste';
  const restingDada = () => {
    if (!inPuja() || step() !== 'aarti') return 'bell';
    // Waiting for his aarti with folded hands; happy once he has had it.
    if (state.aartiPhase === 'give') return state.given.includes('dada') ? 'laughing' : 'namaste';
    return 'aarti';
  };

  // ------------------------------------------------------------ the puja
  const state = {
    record: pujaRecord(null),
    level: PUJA_LEVELS[1],
    did: new Set(),
    offered: [],
    feet: { ganpati: 0, hanuman: 0 }, bhog: [],
    shared: [],
    prasadTurn: 0,
    circles: 0,
    lastRound: 0,
    // Touches of the thali that were not a circle, and whether Dada's hand now helps.
    tries: 0,
    helpedRound: false,
    // The puja is done for now (complete), and after its surprises the rug is back
    // to how she found it, waiting for another (resting).
    complete: false,
    resting: false,
    returning: false,
    lit: false,
    incense: false,
    lighting: false,
    wrong: 0,
    helped: new Set(),
    helping: false,
    nudges: 0,
    againNudges: 0,
    pointer: null,
    ready: false,
    // The aarti: her circles, then the Chalisa sings on, then it goes to Ba and Dada.
    aartiPhase: 'circle',
    given: [],
    giving: false,
    firstTo: null,
    arc: null,
  };
  let nudge = 0;

  const step = () => STEPS.find((s) => !state.did.has(s)) || 'done';
  const inPuja = () => state.ready && !state.complete;
  const inCircle = () => inPuja() && step() === 'aarti' && state.aartiPhase === 'circle';

  function markNext() {
    const s = inPuja() ? step() : null;
    for (const [name, el] of Object.entries(targets))
      el?.classList.toggle('mandir-next', state.helping && name === s && (name !== 'aarti' || state.aartiPhase === 'circle'));
    diya.classList.toggle('mandir-again', state.resting || state.returning);
    stage.classList.toggle('mandir-zone-on', s === 'aarti' && state.aartiPhase === 'circle');
    stage.classList.toggle('mandir-show-circle', state.helping && s === 'aarti' && state.aartiPhase === 'circle');
    stage.dataset.step = state.resting || state.returning ? 'again' : state.complete ? 'done' : step();
    stage.dataset.helping = String(state.helping);
  }
  /** Show the way: the next thing glows and Ba or Dada says it. */
  let lastPointer = 0;
  function help(reason) {
    if (!inPuja()) return;
    if (reason !== 'show') state.helped.add(step());
    state.helping = true;
    markNext();
    lastPointer = performance.now();
    sayStep();
  }
  function sayStep() {
    const s = step();
    if (s !== 'done' && !singing()) return say(s);
  }
  function quietFor(ms) {
    cancel(nudge);
    if (state.resting) return quietAgain(Math.max(ms, 30000));
    if (!inPuja()) return;
    nudge = later(() => {
      if (step() === 'aarti' && state.aartiPhase !== 'circle') return;
      if (state.pointer !== null || singing() || state.lighting) return quietFor(4000);
      if (!state.helping) { help('quiet'); return quietFor(9000); }
      // Three times with Ba's voice. After that it is only shown, now and then, for as long as she sits there.
      const hushed = ++state.nudges > 3;
      if (!hushed) sayStep();
      if (inCircle()) orbit();
      else pointTo(nextTarget());
      quietFor(state.nudges < 3 ? 12000 : 26000);
    }, ms);
  }
  /** A step's own counts start over the moment the one before it is done, so a quick
   * touch before Ba has said the next step already counts for it. */
  function resetStep() {
    state.wrong = 0;
    state.nudges = 0;
    state.circles = 0;
    state.tries = 0;
    state.helpedRound = false;
    state.arc = null;
    state.firstTo = null;
    delete stage.dataset.circles;
    delete stage.dataset.aartiHelp;
    state.aartiPhase = 'circle';
    state.given = [];
  }
  function beginStep(first = false) {
    state.helping = state.level.cue === 'show';
    if (step() === 'aarti') {
      dadaPicture.src = pose('dada', 'aarti');
      chalisa.preload(day);
      showCount();
    }
    markNext();
    // Already lighting the agarbatti before Ba could ask for it: nothing to say.
    if (first || state.lighting) return;
    if (state.level.cue !== 'none') lastPointer = performance.now();
    if (state.level.cue === 'show') sayStep();
    else if (state.level.cue === 'ask') say('next');
    quietFor(state.level.cue === 'show' ? 9000 : state.level.helpAfter);
  }
  function stepDone(name) {
    state.did.add(name);
    resetStep();
    saveToday();
    cancel(nudge);
    cancel(showTimer); // a reminder of the step before must not speak for this one, half a second early
    if (step() === 'done') return finish();
    words.classList.remove('is-said');
    // Move the light the instant the object answers. A quick hand need not
    // wait for speech, and an old cue cannot talk over a newer step.
    beginStep(true);
    const next = step();
    if (state.level.cue === 'show' && !singing()) {
      const key = MANDIR_SAY[next]?.[0];
      if (key) caption(MANDIR_LINES[key]?.text);
    }
    later(() => {
      if (!inPuja() || step() !== next || state.lighting || state.pointer !== null || state.aartiPhase !== 'circle' || singing()) return;
      if (state.level.cue !== 'none') lastPointer = performance.now();
      if (state.level.cue === 'show') sayStep();
      else if (state.level.cue === 'ask') say('next');
      quietFor(state.level.cue === 'show' ? 9000 : state.level.helpAfter);
    }, 480);
  }
  /** Something done before its turn: it already answered in its own way; now what
   * comes next shows itself, and (not more than every few seconds) is said. It is
   * never told "not yet". For the ladder it counts as before. */
  function redirect() {
    if (!inPuja()) return;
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
    showNext();
    quietFor(state.level.cue === 'show' ? 9000 : Math.max(5000, state.level.helpAfter));
  }
  function nextTarget() {
    return targets[step()] || null;
  }
  /** While she is being shown the way: after something she touched freely has
   * answered, what comes next in the puja pulses, and Ba says it (not more than
   * every few seconds). From memory (levels 2 and 3) the quiet timer does this. */
  // It waits for her to pause: each touch puts it back, so after a burst of
  // touches it comes once, four seconds after the last.
  let showTimer = 0;
  function showNext() {
    if (!inPuja() || !state.helping || state.lighting || (step() === 'aarti' && state.aartiPhase !== 'circle')) return;
    cancel(showTimer);
    showTimer = later(() => {
      if (!inPuja() || state.lighting || state.pointer !== null) return;
      pointTo(nextTarget());
      if (performance.now() - lastPointer > 8000) {
        lastPointer = performance.now();
        sayStep();
      }
    }, 4000);
  }
  function pointTo(el) {
    if (!el) return;
    wobble(el);
    el.classList.remove('mandir-point');
    void el.offsetWidth;
    el.classList.add('mandir-point');
    later(() => el.classList.remove('mandir-point'), 1700);
  }
  function wake() {
    if (state.resting) return quietAgain(30000);
    quietFor(state.helping ? 9000 : state.level.cue === 'show' ? 9000 : state.level.helpAfter);
  }

  // ------------------------------------------------------------ the diya
  function lightDiya(fromPlate = false) {
    state.lit = true;
    stage.classList.add('mandir-is-lit');
    lamp.src = prop('diya-lit');
    tray.src = prop('thali');
    sfx.play('mandir_wick');
    status.textContent = 'The diya is glowing.';
    // A touch on either diya is an invitation to light the other one.
    // The spark carries that relationship even if she plays without sound.
    light.shareFlame(fromPlate, flamePoint());
    animate(lamp, [{ filter: 'brightness(.85)' }, { filter: 'brightness(1.18)' }, { filter: 'none' }], 650);
  }
  function flicker() {
    sfx.play('mandir_wick');
    animate(lamp, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.25)' }, { filter: 'none' }], 500);
  }
  function diyaTap(fromPlate = false) {
    if (!state.ready) return;
    wake();
    if (surprises.claim('diya')) return;
    // She came back for aarti. A surprise can keep its own hiding places
    // but it never makes an unclaimed lamp wait for a performance to end.
    if (state.resting || state.returning) return again(fromPlate);
    if (surprises.running) return quietly(diya);
    if (state.lit) return flicker();
    lightDiya(fromPlate);
    if (fromPlate) state.helped.add('diya');
    if (inPuja()) stepDone('diya');
  }

  // ------------------------------------------------------------ the agarbatti
  function flamePoint() {
    const r = drawnRect(lamp);
    return { x: r.left + r.width * DIYA_FLAME[0], y: r.top + r.height * DIYA_FLAME[1] };
  }
  /** The sticks lift out of the stand, their tips go into the diya's flame and
   * catch, and they go home; then the smoke rises. `from`: where her finger left them. */
  function lightAgarbatti(from = null) {
    if (state.lighting || state.incense) return;
    state.lighting = true;
    cancel(nudge);
    agarbatti.classList.remove('mandir-next');
    sfx.play('mandir_petals');
    sticks.style.transform = '';
    const s = sticks.getBoundingClientRect();
    const f = flamePoint();
    // They turn about their foot (bottom centre) so the tips meet the flame.
    const reach = s.height * (1 - AGARBATTI.tip[1]);
    const ox = s.left + s.width / 2,
      oy = s.bottom;
    const tilt = f.x < ox ? -38 : 38;
    const rad = (tilt * Math.PI) / 180;
    const tx = f.x - ox - reach * Math.sin(rad),
      ty = f.y - oy + reach * Math.cos(rad);
    const there = `translate(${tx}px, ${ty}px) rotate(${tilt}deg)`;
    animate(
      sticks,
      [
        { transform: from ? `translate(${from.x}px, ${from.y}px)` : 'none' },
        { transform: `translate(${tx * 0.4}px, ${Math.min(ty, 0) * 0.4 - s.height * 0.35}px) rotate(${tilt * 0.4}deg)`, offset: 0.3 },
        { transform: there, offset: 0.5 },
        { transform: there, offset: 0.66 },
        { transform: 'none' },
      ],
      1250,
    );
    later(() => {
      sticks.src = AGARBATTI.lit;
      sfx.play('mandir_agarbatti');
      animate(lamp, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.3)' }, { filter: 'none' }], 420);
    }, 670);
    later(() => {
      state.lighting = false;
      state.incense = true;
      stage.classList.add('mandir-incense');
      status.textContent = 'The agarbatti is lit.';
      if (inPuja() && step() === 'agarbatti') {
        stepDone('agarbatti');
        if (state.early) {
          const earned = Math.min(state.level.circles, loopCount(state.early));
          for (let i = 0; i < earned; i++) circleMade(state.early);
          if (!earned) state.arc = { path: state.early, at: performance.now() };
          state.early = null;
        }
      }
    }, 1260);
  }
  function wiggleSticks() {
    sfx.play('mandir_petals');
    animate(sticks, [{ transform: 'none' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(4deg)' }, { transform: 'none' }], 520);
  }
  function puff() {
    sfx.play('mandir_agarbatti');
    agarbatti.classList.remove('mandir-puff');
    void agarbatti.offsetWidth;
    agarbatti.classList.add('mandir-puff');
    later(() => agarbatti.classList.remove('mandir-puff'), 1700);
    animate(sticks, [{ transform: 'none' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(2deg)' }, { transform: 'none' }], 520);
  }
  function agarbattiTap() {
    if (!state.ready || Date.now() - Number(agarbatti.dataset.dragged || 0) < 400) return;
    wake();
    if (surprises.claim('agarbatti') || state.lighting) return;
    if (state.incense) return puff();
    if (state.lit) return lightAgarbatti();
    // No flame yet: the sticks rustle, and the diya shows itself.
    wiggleSticks();
    if (inPuja()) return redirect();
    if (state.resting) pointTo(diya);
  }
  // The sticks carried by finger: wherever she lets go, they go to the flame.
  let stickDrag = null;
  if (agarbatti) {
    agarbatti.addEventListener('pointerdown', (e) => {
      if (!state.ready || stickDrag || !e.isPrimary || state.lighting || state.incense) return;
      stickDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
      try {
        agarbatti.setPointerCapture(e.pointerId);
      } catch {}
    });
    agarbatti.addEventListener('pointermove', (e) => {
      if (!stickDrag || e.pointerId !== stickDrag.id) return;
      stickDrag.dx = e.clientX - stickDrag.x;
      stickDrag.dy = e.clientY - stickDrag.y;
      if (Math.hypot(stickDrag.dx, stickDrag.dy) > 10) stickDrag.moved = true;
      if (stickDrag.moved) sticks.style.transform = `translate(${stickDrag.dx}px, ${stickDrag.dy}px)`;
    });
    const letGo = (e) => {
      if (!stickDrag || e.pointerId !== stickDrag.id) return;
      const d = stickDrag;
      stickDrag = null;
      sticks.style.transform = '';
      if (!d.moved || e.type !== 'pointerup') return;
      agarbatti.dataset.dragged = String(Date.now());
      wake();
      if (state.lit) return lightAgarbatti({ x: d.dx, y: d.dy });
      animate(sticks, [{ transform: `translate(${d.dx}px, ${d.dy}px)` }, { transform: 'none' }], 380);
      wiggleSticks();
      if (inPuja()) redirect();
      else if (state.resting) pointTo(diya);
    };
    agarbatti.addEventListener('pointerup', letGo);
    agarbatti.addEventListener('pointercancel', letGo);
    agarbatti.addEventListener('lostpointercapture', letGo);
  }

  // ------------------------------------------------------------ the bell (hers, any time)
  let rung = -Infinity;
  function ringBell() {
    if (performance.now() - rung < 650) return quietly(bell);
    rung = performance.now();
    setPose(dadaPicture, 'dada', 'bell', 1500);
    sfx.play('mandir_bell');
    if (!reducedMotion()) {
      for (let i = 0; i < 2; i++) {
        const ring = element('i','mandir-resonance');
        bell.append(ring);
        ring.animate?.([{ opacity:.75, scale:'.4' }, { opacity:0, scale:'1.65'}], { duration:880, delay:i*180, fill:'both', easing:'ease-out' });
        later(() => ring.remove(), 1200);
      }
    }
    status.textContent = 'The bell rings.';
    animate(
      bell.firstChild,
      [{ transform: 'rotate(-17deg)' }, { transform: 'rotate(18deg)' }, { transform: 'rotate(-7deg)' }, { transform: 'none' }],
      720,
    );
  }
  // A grown-up can ring along without taking the plate from her hand.
  let bellHand = null;
  bell.addEventListener('pointerdown', event => {
    if (state.ready && inCircle() && event.isPrimary && event.pointerType === 'touch') {
      bellHand = event.pointerId;
      try { bell.setPointerCapture(bellHand); } catch { /* the touch already ended */ }
    }
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    bell.addEventListener(type, e => { if (e.pointerId === bellHand) bellHand = null; });
  }
  bell.addEventListener('pointerup', event => {
    if (state.ready && !event.isPrimary && state.pointer !== null && inCircle()) ringBell();
  });
  function bellTap() {
    if (!state.ready) return;
    wake();
    // In Dada's bell game the bell is hers to echo him.
    if (surprises.claim('bell')) return;
    if (surprises.running) return quietly(bell);
    ringBell();
    showNext();
  }

  // ------------------------------------------------------------ the murtis and the marigolds
  function murtiAnswer(id) {
    blessVisual(id);
    sfx.play(id === 'ganpati' ? 'mandir_ganpati' : 'mandir_hanuman');
    status.textContent = id === 'ganpati' ? 'Ganpati Bappa Morya!' : 'Jai Hanuman!';
    stage.dataset.darshan = id;
    if (!singing()) say(id);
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
  /** A marigold for him: it flies to his feet (three at most stay there). */
  function weave(fresh = false) {
    if (state.offered.length < 2 || stage.querySelector('.mandir-flower-link')) return;
    const thread = element('div', 'mandir-flower-link');
    thread.setAttribute('aria-hidden', 'true');
    stage.append(thread);
    for (let i = 0; i < 13; i++) {
      const bead = image(prop('flower'), '');
      const t = i / 12;
      Object.assign(bead.style, { left: (100*t)+'%', top: (Math.sin(t*Math.PI)*79)+'%',
        rotate: 26*i+'deg', filter: i%2 ? 'brightness(1.15) hue-rotate(16deg)' : 'none' });
      thread.append(bead);
      if (fresh && !reducedMotion()) bead.animate?.(
        [{ scale:'.2', opacity:0, translate:'-50% -145%' }, { scale:'1', opacity:1, translate:'-50% -50%' }],
        { duration:340, delay:Math.min(i,12-i)*85, fill:'backwards', easing:'ease-out' });
    }
  }
  function offerTo(id) {
    if (!state.offered.includes(id)) state.offered.push(id);
    state.feet[id]++;
    const feet = murtis[id].feet;
    while (feet.querySelectorAll('.mandir-offered').length >= 3) feet.querySelector('.mandir-offered').remove();
    const bloom = image(prop('flower'), 'mandir-offered');
    bloom.dataset.fresh = 'true';
    bloom.style.setProperty('--tilt', (id === 'ganpati' ? -10 : 9) + (state.feet[id] % 3) * 7 - 7 + 'deg');
    feet.append(bloom);
    flyFrom(flower, bloom);
    light.offer(id, state.feet[id]);
    weave(true);
    sfx.play('mandir_petals');
    later(() => { if (inCircle() && (state.pointer !== null || singing())) blessVisual(id); else murtiAnswer(id); }, 420);
    saveToday();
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
    );
  }
  function murtiTap(id) {
    if (!state.ready) return;
    if (kanha?.claim(id) || surprises.claim(id)) return;
    // While a surprise plays he glows, without a word over the joke, and only now and then.
    if (surprises.running) {
      if (performance.now() - (murtiGlowAt[id] || -Infinity) > 1200) blessVisual(id);
      murtiGlowAt[id] = performance.now();
      return;
    }
    wake();
    murtiAnswer(id);
    showNext();
  }
  function flowerTap() {
    if (!state.ready) return;
    wake();
    if (surprises.claim('flowers')) return;
    if (surprises.running) return quietly(flower);
    offerTo(nextMurti(state.feet));
    showNext();
  }

  // A marigold carried by finger onto a murti, or up toward one, is offered to him.
  let carry = null;
  flower.addEventListener('pointerdown', (e) => {
    if (!state.ready || carry || !e.isPrimary) return;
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
    const { moved, y } = carry;
    carry = null;
    flower.firstElementChild.style.transform = '';
    if (!moved || e.type === 'pointercancel') return;
    flower.dataset.dragged = String(Date.now());
    wake();
    const hit = document
      .elementsFromPoint(e.clientX, e.clientY)
      .find((el) => el.classList?.contains('mandir-murti'));
    let id = hit?.dataset.murti || null;
    if (!id && e.clientY < y - 40) {
      // Let go on the way up: it goes to the murti nearer where she let go.
      const mid = (id2) => {
        const r = murtis[id2].hit.getBoundingClientRect();
        return Math.abs(r.left + r.width / 2 - e.clientX);
      };
      id = mid('ganpati') <= mid('hanuman') ? 'ganpati' : 'hanuman';
    }
    if (!id) return void sfx.play('mandir_petals');
    if (kanha?.claim(id) || surprises.claim(id)) return;
    if (surprises.running) return quietly(flower);
    offerTo(id);
    showNext();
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

  // ------------------------------------------------------------ prasad (hers, any time)
  // One for her, then one for Dada, then one for Ba, and round again.
  let sweetHand = null;
  const sweetTarget = x => {
    const r = stage.getBoundingClientRect(), u = (x - r.left) / r.width;
    return u < .29 ? 'ba' : u > .71 ? 'dada' : 'rayna';
  };
  prasad.addEventListener('pointerdown', e => {
    if (!state.ready || !e.isPrimary || e.button > 0 || sweetHand || surprises.running) return;
    sweetHand = { x: e.clientX, y: e.clientY, id: e.pointerId };
    try { prasad.setPointerCapture(e.pointerId); } catch {}
  });
  prasad.addEventListener('pointermove', e => {
    const hand = sweetHand;
    if (!hand || e.pointerId !== hand.id) return;
    if (!hand.piece) {
      if (Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < 11) return;
      hand.piece = image(art + 'next/rangoli/ladoo.webp','mandir-ladoo');
      stage.append(hand.piece);
    }
    const r = stage.getBoundingClientRect();
    hand.piece.style.left = e.clientX - r.left + 'px';
    hand.piece.style.top = e.clientY - r.top + 'px';
    stage.dataset.sharing = sweetTarget(e.clientX);
  });
  const releaseSweet = e => {
    if (sweetHand?.id !== e.pointerId) return;
    const hand = sweetHand; sweetHand = null;
    delete stage.dataset.sharing;
    if (!hand.piece) return;
    hand.piece.remove(); prasad.dataset.dragged = String(Date.now());
    if (e.type !== 'pointerup') return;
    const r = stage.getBoundingClientRect();
    const who = sweetTarget(e.clientX);
    if (who === 'rayna' && e.clientY < r.top + r.height * .61) {
      // On the shelf it is an offering. A hand towards the family shares it.
      const side = e.clientX > r.left + r.width / 2 ? 'hanuman' : 'ganpati';
      const feet = murtis[side].feet;
      if (!feet.querySelector('.mandir-bhog')) {
        const gift = image(prop('modak'), 'mandir-bhog'); feet.append(gift);
        state.bhog.push(side); saveToday();
        flyFrom(prasad, gift);
      }
      blessVisual(side); sfx.play('mandir_petals');
      if (!singing()) caption('પહેલાં ભગવાનને ધરાવીએ.');
      return;
    }
    prasadTap(who);
  };
  for (const e of ['pointerup','pointercancel','lostpointercapture']) prasad.addEventListener(e, releaseSweet);
  prasad.addEventListener('click', e => { if (Date.now()-Number(prasad.dataset.dragged || 0)<450) e.stopImmediatePropagation(); },true);
  const PRASAD_FOR = ['rayna', 'dada', 'ba'];
  let prasadAt = 0;
  function prasadTap(target = null) {
    if (!state.ready) return;
    wake();
    if (surprises.claim('prasad')) return;
    // The real bowl is also the way to sharing. A child who is ready may
    // finish a game of hide-and-seek early without missing the family plate.
    if (state.complete && stage.dataset.done && after?.()) {
      stage.dataset.toPrasad = 'true';
      return;
    }
    if (surprises.running) return quietly(prasad);
    if (performance.now() - prasadAt < 900) return void wobble(prasad);
    prasadAt = performance.now();
    const who = target || PRASAD_FOR[state.prasadTurn++ % PRASAD_FOR.length];
    if (!state.shared.includes(who)) state.shared.push(who);
    sfx.play('munch');
    if (who === 'rayna') {
      animate(prasad.firstChild, [{ transform: 'none' }, { transform: 'translateY(-18%) scale(1.15)' }, { transform: 'none' }], 600);
      status.textContent = 'Prasad for Rayna.';
      sayFree('prasad');
    } else {
      const person = who === 'dada' ? dada : ba;
      const p = person.getBoundingClientRect(),
        b = prasad.getBoundingClientRect();
      const dx = (p.left + p.width / 2 - (b.left + b.width / 2)) * 0.3;
      animate(
        prasad.firstChild,
        [{ transform: 'none' }, { transform: `translate(${dx}px, ${-b.height * 0.25}px) rotate(${dx < 0 ? -8 : 8}deg)`, offset: 0.45 }, { transform: 'none' }],
        700,
      );
      if (who === 'dada') setPose(dadaPicture, 'dada', 'namaste', 1800);
      else setPose(baPicture, 'ba', 'clapping', 1800);
      status.textContent = who === 'dada' ? 'Prasad for Dada.' : 'Prasad for Ba.';
      sayFree(who === 'dada' ? 'yum_dada' : 'yum_ba');
    }
    saveToday();
    showNext();
  }

  // ------------------------------------------------------------ the aarti
  let path = [],
    origin = null,
    carried = null,
    grabbed = null;
  let showing = null, touchingMurti = null, plateBox = null, pendingMove = null;
  function aartiStart(e) {
    const alongsideBell = bellHand != null && e.pointerType === 'touch' && inCircle();
    if (state.pointer !== null || e.button > 0 || (!e.isPrimary && !alongsideBell) || !state.ready) return;
    const onMurti = e.currentTarget !== thali && e.currentTarget !== zone;
    if (onMurti && !inCircle()) return;
    if (inPuja() && state.aartiPhase !== 'circle') return void flare();
    // She reached for the plate first. A flame can start there, too.
    // Once lit, the little flame on it can light the sticks for her.
    if (!onMurti && e.currentTarget === thali && state.returning && !stage.dataset.surprise) {
      diyaTap(true); return;
    }
    if (!onMurti && e.currentTarget === thali && !surprises.running) {
      if (state.resting || (inPuja() && !state.lit)) {
        diyaTap(true); return;
      }
      if (inPuja() && step() === 'agarbatti' && !state.lighting) {
        state.helped.add('agarbatti');
        lightAgarbatti();
      }
    }
    state.pointer = e.pointerId;
    grabbed = e.currentTarget;
    touchingMurti = onMurti ? grabbed : null;
    showing?.cancel(); showing = null;
    stage.classList.remove('mandir-aarti-show');
    const r = thali.getBoundingClientRect();
    plateBox = { s: stage.getBoundingClientRect(), r };
    origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const p = { x: e.clientX, y: e.clientY };
    path = inCircle() ? rejoinArc(state.arc, p, performance.now(), plateBox.s.height) : [p];
    state.arc = null;
    pendingMove = p;
    if (!onMurti) stage.classList.add('mandir-circling');
    try { grabbed.setPointerCapture(e.pointerId); } catch {}
    if (!onMurti) e.preventDefault();
  }
  function aartiMove(e) {
    if (e.pointerId !== state.pointer || !origin) return;
    const p = { x: e.clientX, y: e.clientY };
    if (Math.hypot(p.x - path.at(-1).x, p.y - path.at(-1).y) < 2) return;
    if (touchingMurti) {
      if (Math.hypot(p.x - pendingMove.x, p.y - pendingMove.y) < 9) return;
      touchingMurti.dataset.swung = String(performance.now());
      touchingMurti = null;
      stage.classList.add('mandir-circling');
    }
    path.push(p);
    if (path.length > 1600) path = path.slice(-800);
    const { s, r } = plateBox;
    carried = carryPlate(p, s, origin, r);
    tray.style.transform = 'translate(' + carried.x + 'px,' + carried.y + 'px) scale(.83)';
    if (inCircle()) countHand();
  }
  function countHand() {
    if (path.length < 6 || !wideEnough(path)) return;
    if (!path.singing && Math.abs(headingTurn(path)) > Math.PI) {
      path.singing = true;
      startChalisa();
    }
    const loops = Math.min(state.level.circles, loopCount(path));
    while (inCircle() && loops > (path.loops || 0)) {
      path.loops = (path.loops || 0) + 1;
      circleMade(path);
    }
  }
  function aartiEnd(e, cancelled = false) {
    if (e.pointerId !== state.pointer) return;
    if (!cancelled) aartiMove(e);
    const hand = path, loops = path.loops || 0, tapMurti = touchingMurti;
    const first = path[0], last = path.at(-1);
    const travelled = first && last ? Math.hypot(last.x - first.x, last.y - first.y) : 0;
    const dropAt = carried;
    if (grabbed && grabbed !== thali && grabbed !== zone && !tapMurti) grabbed.dataset.swung = String(performance.now());
    state.pointer = null;
    path = []; origin = null; carried = null; touchingMurti = null;
    tray.style.transform = '';
    stage.classList.remove('mandir-circling');
    try { grabbed?.releasePointerCapture(e.pointerId); } catch {}
    grabbed = null;
    if (cancelled || tapMurti) return;
    wake();
    if (inPuja() && state.aartiPhase !== 'circle') return;
    // Don't discard a fast first circle made while the incense catches.
    if (state.lighting && inPuja()) {
      if (wideEnough(hand)) state.early = hand;
      else pointTo(agarbatti);
      return;
    }
    if (inCircle()) {
      if (loops) return;
      if (hand.length > 4 && travelled > 15) {
        state.arc = { path: hand, at: performance.now() };
        if (Math.abs(headingTurn(hand)) > Math.PI * .54 && wideEnough(hand)) {
          light.continueFrom(last);
          if (!state.helping) { state.helping = true; markNext(); }
          return;
        }
      }
      notACircle(travelled > 12 ? dropAt : null);
      return;
    }
    if (surprises.claim('thali')) return;
    if (surprises.running) return quietly(thali);
    const who = state.lit && travelled > 12 ? towardWhom(last.x - first.x, last.y - first.y) : null;
    if (who) return void freeGive(who, dropAt);
    orbit(travelled > 12 ? dropAt : null);
    if (inPuja()) redirect();
  }
  /** A touch of the thali that was not a circle: Dada shows the circle with the
   * thali and Ba says "round and round" (now and then); it never counts against
   * her. After a few such tries his hand helps hers: each touch then goes round. */
  function notACircle(fromAt = null) {
    if (showing?.playState === 'running') return;
    if (state.helpedRound) return helpedRound(fromAt);
    state.tries++;
    if (state.tries >= AARTI_HELP_AFTER) {
      state.helpedRound = true;
      state.helped.add('aarti');
      stage.dataset.aartiHelp = 'dada';
      return helpedRound(fromAt);
    }
    orbit(fromAt);
    setPose(dadaPicture, 'dada', 'aarti', 0);
    if (!state.helping) {
      state.helping = true;
      markNext();
    }
    if (performance.now() - lastPointer > 6000) {
      lastPointer = performance.now();
      sayStep();
    }
  }
  /** One round with Dada's help (after several tries, or a key press). */
  function helpedRound(fromAt = null) {
    if (performance.now() - state.lastRound < 650) return void flare();
    state.helped.add('aarti');
    orbit(fromAt);
    circleMade();
  }
  function flare() {
    animate(tray, [{ filter: 'none' }, { filter: 'brightness(1.25) drop-shadow(0 -4px 12px #ffbd3e)' }, { filter: 'none' }], 500);
  }
  function showCount() {
    if (count.children.length !== state.level.circles) {
      count.textContent = '';
      for (let i = 0; i < state.level.circles; i++) count.append(image(FLOWER_SPACE, ''));
    }
    for (const [i, flower] of [...count.children].entries()) {
      if (i >= state.circles || flower.classList.contains('is-done')) continue;
      flower.src = prop('flower'); flower.classList.add('is-done');
      animate(flower, [{ transform:'scale(.68) rotate(-14deg)' }, { transform:'scale(1.32) rotate(4deg)', offset:.56 }, { transform:'none' }], 540);
    }
  }
  function circleMade(gesture) {
    if (!inCircle()) return;
    if (!state.trail?.length && gesture) state.trail = lightTrace(gesture);
    // However her circling began, the Chalisa starts.
    startChalisa();
    state.circles++;
    state.lastRound = performance.now();
    saveToday();
    light.round(state.circles);
    dadaPicture.src = pose('dada', 'aarti');
    showCount();
    stage.classList.add('mandir-counting');
    if (!singing()) sfx.play('mandir_bell');
    // Under the Chalisa the flames do the counting; nothing talks over the singing.
    if (!singing()) sayDigit(Math.min(9, state.circles));
    status.textContent = `The aarti thali went round ${state.circles}.`;
    stage.dataset.circles = String(state.circles);
    if (state.circles >= state.level.circles) {
      state.aartiPhase = 'singing';
      cancel(nudge);
      markNext();
      later(() => void aartiDone(), state.helpedRound ? 1780 : 690);
    }
  }
  // The family receives the light while the verse finishes naturally.
  // Finish the handoff even in silence, with no extra silent waiting.
  async function aartiDone() {
    if (!inPuja() || step() !== 'aarti' || state.aartiPhase !== 'singing') return;
    if (state.pointer !== null) { later(() => void aartiDone(), 180); return; }
    stage.classList.add('mandir-aarti');
    const verse = async () => {
      if (chalisa.loading) await chalisa.whenStarted(2500);
      if (!current()) return;
      if (chalisa.playing) {
        stage.dataset.chalisa = 'ending';
        await chalisa.finish(CHALISA_AT_LEAST);
        delete stage.dataset.chalisa;
      } else if (familyChalisa) await familyChalisa;
      else if (!recorded.has('mandir_chalisa') && !stage.dataset.chalisa) {
        chalisa.stop();
        await speech.say('mandir_chalisa');
      }
    };
    await Promise.all([verse(), giveAll()]);
    if (!current() || !inPuja() || step() !== 'aarti') return;
    stage.classList.remove('mandir-aarti', 'mandir-counting');
    count.textContent = '';
    stepDone('aarti');
  }
  function roundFrames() {
    const r = thali.getBoundingClientRect(), s = stage.getBoundingClientRect();
    return orbitFrames(s.width, s.height, { x: r.left + r.width / 2 - s.left, y: r.top + r.height / 2 - s.top });
  }

  // ------------------------------------------------------------ the aarti for Ba and Dada
  // Balk, Dec 10: "you would assume you would drag the arthi there, but you actually
  // have to tap them instead". Now it goes to them by itself after her circles: round
  // once in front of each, their hands over the flame and to their eyes, and Jai.
  // Carried toward either of them any other time, it goes to them too.
  async function giveAll() {
    state.aartiPhase = 'give';
    state.given = [];
    stage.dataset.aarti = 'give';
    stage.classList.add('mandir-aarti-lit');
    dadaPicture.src = pose('dada', restingDada());
    markNext();
    for (const who of state.firstTo === 'dada' ? ['dada', 'ba'] : ['ba', 'dada']) {
      if (!current() || !inPuja()) return;
      giveTo(who, { speak: !singing() && state.given.length === 0 });
      await pause(1860);
    }
    if (!current() || !inPuja()) return;
    toHer();
    await pause(1680);
    stage.classList.remove('mandir-aarti-lit');
    delete stage.dataset.aarti;
  }
  function giveTo(who, { fromAt = null, speak = true } = {}) {
    const person = who === 'ba' ? ba : dada;
    const picture = who === 'ba' ? baPicture : dadaPicture;
    if (!state.given.includes(who)) state.given.push(who);
    // The thali travels to them, goes round once in front of them, and comes home.
    const t = tray.getBoundingClientRect();
    const p = person.getBoundingClientRect();
    const fx = fromAt?.x || 0,
      fy = fromAt?.y || 0;
    // t is the thali at home (its drag offset is already cleared); fx, fy is where
    // her finger left it, the animation's first frame.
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
        { transform: fromAt ? `translate(${fx}px, ${fy}px)` : 'none', offset: 0 },
        ...round,
        { transform: `translate(${dx}px, ${dy}px)`, offset: 0.8 },
        { transform: 'none', offset: 1 },
      ],
      1790,
    );
    later(() => {
      if (!current()) return;
      // They take it: hands over the flame, then to their eyes, and a happy Jai.
      setPose(picture, who, AARTI_TAKE.ready ? AARTI_TAKE.pose : AARTI_TAKE.fallback[who], 1700);
      person.classList.add('mandir-taking');
      if (!singing() && !inPuja()) sfx.play('chime');
      status.textContent = who === 'ba' ? 'Ba takes the aarti. Jai Shri Krishna!' : 'Dada takes the aarti. Jai Shri Krishna!';
      if (speak) say(who === 'ba' ? 'jai_ba' : 'jai_dada');
    }, 750);
    later(() => person.classList.remove('mandir-taking'), 2500);
  }
  /** Last, the aarti comes close to her, and its warmth fills the room. */
  function toHer() {
    const t = tray.getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    const dx = s.left + s.width / 2 - (t.left + t.width / 2),
      dy = s.top + s.height * 0.6 - (t.top + t.height / 2);
    const near = `translate(${dx}px, ${dy}px) scale(1.9)`;
    animate(tray, [{ transform: 'none' }, { transform: near, offset: 0.35 }, { transform: near, offset: 0.7 }, { transform: 'none' }], 1700);
    stage.classList.add('mandir-warm');
    if (!singing()) sfx.play('mandir_petals');
    status.textContent = 'The aarti comes to Rayna. Jai Shri Krishna!';
    setPose(baPicture, 'ba', 'clapping', 1600);
    later(() => stage.classList.remove('mandir-warm'), 2100);
  }
  let lastFreeGive = 0;
  function freeGive(who, fromAt) {
    if (state.giving) return;
    state.giving = true;
    later(() => (state.giving = false), 2400);
    const speak = performance.now() - lastFreeGive > 5000 && !singing() && !surprises.running;
    lastFreeGive = performance.now();
    giveTo(who, { fromAt, speak });
    if (inPuja()) later(() => pointTo(nextTarget()), 2600);
  }
  // A Chalisa line recorded on this device in Grown-ups wins; otherwise Ba and Dada's
  // singing that ships with the game.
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
  function orbit(fromAt = null) {
    // The thali goes round once (Dada shows the circle).
    stage.classList.add('mandir-aarti-show');
    if (inCircle()) dadaPicture.src = pose('dada', 'aarti');
    const frames = roundFrames();
    if (fromAt) frames[0].transform = 'translate(' + fromAt.x + 'px,' + fromAt.y + 'px)';
    for (const f of frames) if (f.offset > 0 && f.offset < 1) f.transform += ' scale(.67)';
    showing?.cancel();
    showing = animate(tray, frames, 1760, 'ease-in-out');
    const mine = showing;
    later(() => { if (showing === mine) stage.classList.remove('mandir-aarti-show'); }, 1760);
  }
  for (const el of [thali, zone, diya, agarbatti, ...Object.values(murtis).map(m => m.hit)].filter(Boolean)) {
    if (el !== zone && el !== thali) el.addEventListener('click', e => {
      if (performance.now() - Number(el.dataset.swung || -1000) < 380) e.stopImmediatePropagation();
    }, true);
    el.addEventListener('pointerdown', aartiStart);
    el.addEventListener('pointermove', aartiMove);
    el.addEventListener('pointerup', (e) => aartiEnd(e));
    el.addEventListener('pointercancel', (e) => aartiEnd(e, true));
    el.addEventListener('lostpointercapture', (e) => aartiEnd(e, true));
  }
  thali.addEventListener('click', (e) => {
    // Keyboard and switch access: each press is one round.
    if (e.detail !== 0 || e.pointerType || !state.ready) return;
    if (inCircle()) helpedRound();
    else orbit();
  });

  // ------------------------------------------------------------ Ba and Dada
  // Ba and Dada are who she asks: a tap on either shows what comes next.
  function baTap() {
    if (!state.ready || kanha?.claim('ba')) return;
    personAnswer(baPicture, 'ba');
  }
  function dadaTap() {
    if (!state.ready || kanha?.claim('dada')) return;
    personAnswer(dadaPicture, 'dada');
  }
  // A finger dragged across Ba or Dada, or held on them, gets no click: they answer
  // when it lifts, just as for a tap.
  for (const [el, picture, who] of [
    [ba, baPicture, 'ba'],
    [dada, dadaPicture, 'dada'],
  ]) {
    let down = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.isPrimary) down = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now() };
    });
    el.addEventListener('pointerup', (e) => {
      const d = down;
      down = null;
      if (!d || d.id !== e.pointerId || !state.ready) return;
      const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12;
      if (!moved && performance.now() - d.at < 650) return; // a tap: its click answers
      el.dataset.answered = String(Date.now());
      if (!kanha?.claim(who)) personAnswer(picture, who);
    });
    el.addEventListener('pointercancel', () => (down = null));
    el.addEventListener(
      'click',
      (e) => {
        if (Date.now() - Number(el.dataset.answered || 0) < 500) e.stopImmediatePropagation();
      },
      true,
    );
  }
  function personAnswer(picture, who) {
    wake();
    if (inPuja() && step() === 'aarti' && state.aartiPhase !== 'circle') {
      if (state.aartiPhase === 'singing') state.firstTo = who;
      return quietly(who === 'ba' ? ba : dada);
    }
    // While a surprise plays: a small happy bounce now and then, no sound over the joke.
    if (surprises.running) {
      if (performance.now() - (quietAt.get(picture) ?? -Infinity) > 700)
        animate(picture, [{ transform: 'none' }, { transform: 'translateY(-3%)' }, { transform: 'none' }], 420);
      quietAt.set(picture, performance.now());
      return;
    }
    animate(picture, [{ transform: 'none' }, { transform: 'translateY(-3%) rotate(-2deg)' }, { transform: 'none' }], 460);
    sfx.play(sfx.familyCue(who));
    if (state.resting) return pointTo(diya);
    if (inPuja() && !(step() === 'aarti' && state.aartiPhase !== 'circle')) help('ask');
  }

  // ------------------------------------------------------------ the end
  function finish() {
    state.complete = true;
    state.helping = false;
    cancel(nudge);
    markNext();
    stage.classList.add('mandir-complete');
    const result = finishPuja(state.record, day, state.helped.size, { offered: state.offered, shared: state.shared, flowers: state.feet, bhog: state.bhog });
    // Each whole puja earns one or two surprises; they do not come back until the next.
    state.record = { ...result.record, surprises: earn(result.record.surprises, earnSurprises()) };
    light.bless();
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
    prasad.setAttribute('aria-label', 'Share prasad with everyone');
    stage.dispatchEvent(new window.CustomEvent('puja-finished', { detail: { turn: state.record.done, trail: state.trail } }));
    // The daily diya lights while the family speaks. The surprise only
    // follows the quiet beat, never a stack of three voice prompts.
    if (result.firstToday) showDiyas(state.record.days, true);
    const closing = async () => {
      await say('done');
      if (!current()) return;
      back.classList.add('mandir-way-out');
      later(() => { if (current()) void surprises.run().then(afterSurprises); }, 520);
    };
    later(() => void closing(), 560);
  }
  function afterSurprises() {
    if (!current() || !state.complete || state.resting) return;
    state.returning = false;
    // Somebody may be waiting for her with what comes next (prasad, at js/next/ba/room.js).
    if (after?.()) return;
    rest(true);
  }
  /** The rug goes back to how she found it: the flames go out softly, the smoke
   * thins away, and the diya glows until she lights it for another puja. */
  function rest(speak) {
    state.resting = true;
    state.againNudges = 0;
    if (state.lit || state.incense) {
      animate(lamp, [{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], 900);
      animate(tray, [{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], 900);
      stage.classList.remove('mandir-incense');
      later(() => { if (state.resting) unlightAll(); }, 450);
    } else unlightAll();
    markNext();
    if (speak) say('again');
    quietAgain(20000);
  }
  function unlightAll() {
    state.lit = false;
    state.incense = false;
    stage.classList.remove('mandir-is-lit', 'mandir-incense');
    lamp.src = prop('diya');
    tray.src = prop('thali-unlit');
    if (sticks) sticks.src = AGARBATTI.sticks;
  }
  function lightAll() {
    state.lit = true;
    stage.classList.add('mandir-is-lit');
    lamp.src = prop('diya-lit');
    tray.src = prop('thali');
    if (sticks && state.did.has('agarbatti')) {
      state.incense = true;
      sticks.src = AGARBATTI.lit;
      stage.classList.add('mandir-incense');
    }
  }
  /** At rest after a puja: now and then the diya shows itself again (twice at most). */
  function quietAgain(ms) {
    cancel(nudge);
    nudge = later(() => {
      if (!state.resting) return;
      if (surprises.running || state.pointer !== null) return quietAgain(8000);
      if (++state.againNudges > 2) return;
      pointTo(diya);
      say('again');
      quietAgain(40000);
    }, ms);
  }
  function again(fromPlate = false) {
    // Another puja on the same day: the diya she lights is its first step.
    state.complete = state.returning = false;
    delete stage.dataset.done;
    prasad.setAttribute('aria-label', 'Prasad');
    state.resting = false;
    state.did = new Set();
    state.arc = null; state.trail = []; state.early = null;
    state.helped = new Set();
    // The puja she just finished may have moved her up the ladder.
    state.level = PUJA_LEVELS[state.record.level] || state.level;
    stage.classList.remove('mandir-complete');
    back.classList.remove('mandir-way-out');
    surprises.stop();
    chalisa.stop();
    unlightAll();
    lightDiya(fromPlate);
    if (fromPlate) state.helped.add('diya');
    stepDone('diya');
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
      today: { day, did: [...state.did], offered: [...state.offered], shared: [...state.shared], complete: state.complete,
        rounds: state.circles, trail: state.trail, helped: [...state.helped], flowers: { ...state.feet }, bhog: [...state.bhog] },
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
  stage.addEventListener('pointerdown', () => { state.nudges = 0; stage.dataset.began = 'true'; }, { capture: true });
  const opened = performance.now();
  // The tap that opened the room can land here as its click; that one is nothing.
  stage.addEventListener(
    'click',
    (e) => {
      if (!state.ready || (performance.now() - opened < 200 && !stage.dataset.began)) {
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
    state.did = new Set(resume.did.filter((s) => STEPS.includes(s)));
    state.offered = resume.offered;
    state.shared = resume.shared;
    state.trail = resume.trail || [];
    state.circles = Math.min(state.level.circles, resume.rounds || 0);
    state.helped = new Set(resume.helped || []);
    if (state.circles) stage.dataset.circles = String(state.circles);
    // What she already did today is still there.
    for (const id of state.offered) {
      const total = resume.flowers?.[id] || 1;
      for (let n = 1; n <= total; n++) {
        const bloom = image(prop('flower'), 'mandir-offered');
        bloom.style.setProperty('--tilt', (id === 'ganpati' ? -10 : 9) + (n % 3) * 7 - 7 + 'deg');
        murtis[id].feet.append(bloom);
      }
      state.feet[id] = total;
    }
    state.bhog = resume.bhog || [];
    for (const id of state.bhog) murtis[id].feet.append(image(prop('modak'), 'mandir-bhog'));
    weave();
    state.ready = true;
    if (resume.complete) {
      state.complete = true;
      stage.dataset.done = String(record.done);
      if (pending?.(record.done)) prasad.setAttribute('aria-label', 'Share prasad with everyone');
      stage.classList.add('mandir-complete');
      back.classList.add('mandir-way-out');
      if (record.surprises.left) {
        // The same-day visit opens with two real choices. Light the diya
        // immediately, or wait and meet the surprise she earned earlier.
        state.did = new Set(STEPS);
        state.returning = true;
        unlightAll();
        markNext();
        void surprises.run({ returning: true }).then(afterSurprises);
      } else rest(true);
      return;
    }
    if (state.did.has('diya')) lightAll();
    beginStep(true);
    if (inCircle() && state.circles >= state.level.circles) {
      // Her circles are already in the book of today's work. If interrupted,
      // continue from the blessing without replaying a whole verse or
      // incrementing the day's puja twice.
      state.aartiPhase = 'give';
      count.textContent = '';
      stage.classList.remove('mandir-counting');
      markNext();
      later(async () => { await giveAll(); if (current() && inPuja()) stepDone('aarti'); }, 520);
      return;
    }
    const before = state.did.size;
    // She's already in front of the murtis. Start with the action she sees,
    // and give a returning child a chance to remember it for herself.
    if (!before && record.level === 1) {
      help('show');
      quietFor(9000);
      return;
    }
    (before ? Promise.resolve() : say('yourself')).then(() => {
      // She may already have started while Ba was speaking.
      if (!current() || !inPuja() || state.did.size !== before) return;
      if (state.level.cue === 'show' || before > 0) help('show');
      quietFor(state.level.cue === 'show' ? 9000 : state.level.helpAfter);
    });
  });

  return {
    holding: () => state.pointer !== null || carry !== null || stickDrag !== null || sweetHand !== null,
    settling: () => state.lighting || (inPuja() && state.aartiPhase !== 'circle'),
    close({ to } = {}) {
      if (music.currentLayer() === 'mandir') music.layer(previousLayer);
      light.stop();
      sweetHand?.piece?.remove(); sweetHand = null;
      disposed = true;
      state.pointer = null;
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
