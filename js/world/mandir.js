import music from '../audio/music.js';
import speech, { hasLocalLine, useFamilyLine } from '../audio/speech.js';
import sfx from '../audio/sfx.js';
import { today } from '../state/session.js';
import { visitMandir, loadPuja, savePuja } from '../state/mandir.js';
import { MANDIR_SAY } from '../data/mandir-phrases.js';
import { PUJA_LEVELS, pujaRecord, resumeFor, finishPuja, foundKanha, loopCount, headingTurn, stepsFor, nextMurti, earnSurprises, earn, AARTI_HELP_AFTER } from './mandir-puja.js';
import { MANDIR_SCENE, mandirArt, AARTI_TAKE, AGARBATTI, DIYA_FLAME, mandirPose } from './mandir-scene.js';
import { openKanha } from './mandir-kanha.js';
import { openSurprises } from './mandir-surprises.js';
import { openChalisa, CHALISA_AT_LEAST } from './mandir-chalisa.js';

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
export function openMandir(host, onBack, { from, after = null } = {}) {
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
  const tray = image(prop('thali-unlit'), '');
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
  const status = element('span', 'mandir-status');
  status.setAttribute('aria-live', 'polite');
  stage.append(scene, ba, dada, zone, cue, count, bell, diya, ...(agarbatti ? [agarbatti] : []), thali, flower, prasad, back, status);
  const targets = { diya, agarbatti, aarti: thali };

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
  function say(moment) {
    const [family, narrator] = MANDIR_SAY[moment] || [];
    const key = gujarati.has(moment) ? family : narrator;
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
    feet: { ganpati: 0, hanuman: 0 },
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
  };
  let nudge = 0;

  const step = () => STEPS.find((s) => !state.did.has(s)) || 'done';
  const inPuja = () => state.ready && !state.complete;
  const inCircle = () => inPuja() && step() === 'aarti' && state.aartiPhase === 'circle';

  function markNext() {
    const s = inPuja() ? step() : null;
    for (const [name, el] of Object.entries(targets))
      el?.classList.toggle('mandir-next', state.helping && name === s && (name !== 'aarti' || state.aartiPhase === 'circle'));
    diya.classList.toggle('mandir-again', state.resting);
    stage.classList.toggle('mandir-zone-on', s === 'aarti' && state.aartiPhase === 'circle');
    stage.classList.toggle('mandir-show-circle', state.helping && s === 'aarti' && state.aartiPhase === 'circle');
    stage.dataset.step = state.resting ? 'again' : state.complete ? 'done' : step();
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
      if (!state.helping) return help('quiet');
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
    later(() => inPuja() && beginStep(), 900);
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
  function lightDiya() {
    state.lit = true;
    stage.classList.add('mandir-is-lit');
    lamp.src = prop('diya-lit');
    tray.src = prop('thali');
    sfx.play('mandir_wick');
    status.textContent = 'The diya is glowing.';
    animate(lamp, [{ filter: 'brightness(.85)' }, { filter: 'brightness(1.18)' }, { filter: 'none' }], 650);
  }
  function flicker() {
    sfx.play('mandir_wick');
    animate(lamp, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.25)' }, { filter: 'none' }], 500);
  }
  function diyaTap() {
    if (!state.ready) return;
    wake();
    if (surprises.claim('diya')) return;
    if (state.resting) return again();
    if (state.lit) return flicker();
    lightDiya();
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
      1750,
    );
    later(() => {
      sticks.src = AGARBATTI.lit;
      sfx.play('mandir_agarbatti');
      animate(lamp, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.3)' }, { filter: 'none' }], 420);
    }, 950);
    later(() => {
      state.lighting = false;
      state.incense = true;
      stage.classList.add('mandir-incense');
      status.textContent = 'The agarbatti is lit.';
      if (inPuja() && step() === 'agarbatti') stepDone('agarbatti');
    }, 1800);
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
  function ringBell() {
    setPose(dadaPicture, 'dada', 'bell', 1500);
    sfx.play('mandir_bell');
    status.textContent = 'The bell rings.';
    animate(
      bell.firstChild,
      [{ transform: 'rotate(-17deg)' }, { transform: 'rotate(18deg)' }, { transform: 'rotate(-7deg)' }, { transform: 'none' }],
      720,
    );
  }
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
  function offerTo(id) {
    if (!state.offered.includes(id)) state.offered.push(id);
    state.feet[id]++;
    const feet = murtis[id].feet;
    while (feet.children.length >= 3) feet.firstElementChild.remove();
    const bloom = image(prop('flower'), 'mandir-offered');
    bloom.style.setProperty('--tilt', (id === 'ganpati' ? -10 : 9) + (state.feet[id] % 3) * 7 - 7 + 'deg');
    feet.append(bloom);
    flyFrom(flower, bloom);
    sfx.play('mandir_petals');
    later(() => murtiAnswer(id), 420);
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
  const PRASAD_FOR = ['rayna', 'dada', 'ba'];
  let prasadAt = 0;
  function prasadTap() {
    if (!state.ready) return;
    wake();
    if (surprises.claim('prasad')) return;
    if (surprises.running) return quietly(prasad);
    if (performance.now() - prasadAt < 900) return void wobble(prasad);
    prasadAt = performance.now();
    const who = PRASAD_FOR[state.prasadTurn++ % PRASAD_FOR.length];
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
      if (who === 'dada') setPose(dadaPicture, 'dada', 'laughing', 1800);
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
  function aartiStart(e) {
    if (state.pointer !== null || e.button > 0 || !e.isPrimary || !state.ready) return;
    // While the Chalisa sings on and the aarti goes to Ba and Dada, it goes by itself.
    if (inPuja() && step() === 'aarti' && state.aartiPhase !== 'circle') return void flare();
    state.pointer = e.pointerId;
    grabbed = e.currentTarget;
    const r = thali.getBoundingClientRect();
    origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    path = [{ x: e.clientX, y: e.clientY }];
    stage.classList.add('mandir-circling');
    try {
      grabbed.setPointerCapture(e.pointerId);
    } catch {}
    e.preventDefault();
  }
  function aartiMove(e) {
    if (e.pointerId !== state.pointer || !origin) return;
    const p = { x: e.clientX, y: e.clientY };
    if (Math.hypot(p.x - path.at(-1).x, p.y - path.at(-1).y) < 2) return;
    path.push(p);
    if (path.length > 2400) path = path.slice(-1200);
    // While circling it stays near its place; carried to Ba or Dada it goes anywhere.
    const limit = inCircle() ? stage.clientHeight * 0.32 : Math.max(stage.clientWidth, stage.clientHeight);
    const dx = Math.max(-limit, Math.min(limit, p.x - origin.x)),
      dy = Math.max(-limit, Math.min(limit, p.y - origin.y));
    tray.style.transform = `translate(${dx}px, ${dy}px)`;
    carried = { x: dx, y: dy };
    if (inCircle()) {
      // Half way round, she is circling: the Chalisa starts.
      if (!path.singing && Math.abs(headingTurn(path)) > Math.PI) {
        path.singing = true;
        startChalisa();
      }
      const loops = loopCount(path);
      if (loops > (path.loops || 0)) {
        path.loops = loops;
        circleMade();
      }
    }
  }
  function aartiEnd(e, cancelled = false) {
    if (e.pointerId !== state.pointer) return;
    if (!cancelled) aartiMove(e);
    const loops = path.loops || 0;
    const first = path[0],
      last = path.at(-1);
    const travelled = first && last ? Math.hypot(last.x - first.x, last.y - first.y) : 0;
    const dropAt = carried;
    state.pointer = null;
    path = [];
    origin = null;
    carried = null;
    tray.style.transform = '';
    stage.classList.remove('mandir-circling');
    try {
      grabbed?.releasePointerCapture(e.pointerId);
    } catch {}
    grabbed = null;
    if (cancelled) return;
    wake();
    // Her circles finished mid-stroke: the aarti goes on by itself now.
    if (inPuja() && step() === 'aarti' && state.aartiPhase !== 'circle') return;
    if (inCircle()) {
      // Balk, Dec 10: "The real circles. She's fine doing the circles. She does
      // [aarti] almost every day. She knows." Each loop of her finger already
      // counted; a tap, a push, a scribble or a held finger is shown the circle.
      if (!loops) notACircle(travelled > 12 ? dropAt : null);
      return;
    }
    if (surprises.claim('thali')) return;
    // Let go anywhere toward Ba or Dada, and the lit aarti goes to them.
    const who = state.lit && travelled > 12 ? towardWhom(last.x - first.x, last.y - first.y) : null;
    if (who) return void freeGive(who, dropAt);
    orbit(travelled > 12 ? dropAt : null);
    if (inPuja()) redirect();
  }
  /** A touch of the thali that was not a circle: Dada shows the circle with the
   * thali and Ba says "round and round" (now and then); it never counts against
   * her. After a few such tries his hand helps hers: each touch then goes round. */
  function notACircle(fromAt = null) {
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
    orbit(fromAt);
    circleMade();
  }
  function flare() {
    animate(tray, [{ filter: 'none' }, { filter: 'brightness(1.25) drop-shadow(0 -4px 12px #ffbd3e)' }, { filter: 'none' }], 500);
  }
  function showCount() {
    count.textContent = '';
    for (let i = 0; i < state.level.circles; i++) count.append(image(prop('diya-lit'), i < state.circles ? 'is-done' : ''));
  }
  function circleMade() {
    if (!inCircle()) return;
    // However her circling began, the Chalisa starts.
    startChalisa();
    state.circles++;
    state.lastRound = performance.now();
    dadaPicture.src = pose('dada', 'aarti');
    showCount();
    stage.classList.add('mandir-counting');
    sfx.play('chime');
    // Under the Chalisa the flames do the counting; nothing talks over the singing.
    if (!singing()) sayDigit(Math.min(9, state.circles));
    status.textContent = `The aarti thali went round ${state.circles}.`;
    stage.dataset.circles = String(state.circles);
    if (state.circles >= state.level.circles) {
      state.aartiPhase = 'singing';
      cancel(nudge);
      markNext();
      later(() => void aartiDone(), 700);
    }
  }
  /** Her circles are done: the aarti keeps going round while the Chalisa sings on to
   * the end of a line (at least eight seconds in), then it goes to Ba and Dada. */
  async function aartiDone() {
    if (!inPuja() || step() !== 'aarti' || state.aartiPhase !== 'singing') return;
    stage.classList.add('mandir-aarti');
    const waving = reducedMotion() ? null : tray.animate?.(roundFrames(), { duration: 1800, iterations: Infinity });
    if (chalisa.loading) await chalisa.whenStarted(2500);
    if (!current()) return;
    if (chalisa.playing) {
      stage.dataset.chalisa = 'ending';
      await chalisa.finish(CHALISA_AT_LEAST);
      delete stage.dataset.chalisa;
    } else if (familyChalisa) await familyChalisa;
    else if (!recorded.has('mandir_chalisa') && !stage.dataset.chalisa) {
      // If the sung excerpt couldn't load, let Dada speak the opening couplet.
      // Invalidate the pending fetch so it cannot start singing over him.
      chalisa.stop();
      await speech.say('mandir_chalisa');
    } else {
      sfx.play('mandir_aarti');
      await pause(2600);
    }
    waving?.cancel();
    if (!current() || !inPuja() || step() !== 'aarti') return;
    stage.classList.remove('mandir-aarti', 'mandir-counting');
    count.textContent = '';
    await giveAll();
  }
  function roundFrames(r = Math.max(14, Math.min(38, stage.clientHeight * 0.045))) {
    return Array.from({ length: 13 }, (_, i) => ({
      transform: `translate(${Math.sin((i * Math.PI) / 6) * r}px,${(Math.cos((i * Math.PI) / 6) - 1) * r}px)`,
    }));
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
    for (const who of ['ba', 'dada']) {
      if (!current() || !inPuja()) return;
      giveTo(who);
      await pause(2500);
    }
    if (!current() || !inPuja()) return;
    toHer();
    await pause(1700);
    stage.classList.remove('mandir-aarti-lit');
    delete stage.dataset.aarti;
    if (inPuja() && step() === 'aarti') stepDone('aarti');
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
      2300,
    );
    later(() => {
      if (!current()) return;
      // They take it: hands over the flame, then to their eyes, and a happy Jai.
      setPose(picture, who, AARTI_TAKE.ready ? AARTI_TAKE.pose : AARTI_TAKE.fallback[who], 1700);
      person.classList.add('mandir-taking');
      sfx.play('chime');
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
    sfx.play('chime');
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
    if (fromAt) frames.unshift({ transform: `translate(${fromAt.x}px, ${fromAt.y}px)` });
    animate(tray, frames, fromAt ? 1150 : 900);
    later(() => stage.classList.remove('mandir-aarti-show'), 1150);
  }
  for (const el of [thali, zone]) {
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
    const result = finishPuja(state.record, day, state.helped.size, { offered: state.offered, shared: state.shared });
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
  function afterSurprises() {
    if (!current() || !state.complete || state.resting) return;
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
      later(unlightAll, 450);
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
  function again() {
    // Another puja on the same day: the diya she lights is its first step.
    state.complete = false;
    state.resting = false;
    state.did = new Set();
    state.helped = new Set();
    // The puja she just finished may have moved her up the ladder.
    state.level = PUJA_LEVELS[state.record.level] || state.level;
    stage.classList.remove('mandir-complete');
    back.classList.remove('mandir-way-out');
    surprises.stop();
    chalisa.stop();
    lightDiya();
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
      today: { day, did: [...state.did], offered: [...state.offered], shared: [...state.shared], complete: state.complete },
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
    state.did = new Set(resume.did.filter((s) => STEPS.includes(s)));
    state.offered = resume.offered;
    state.shared = resume.shared;
    // What she already did today is still there.
    for (const id of state.offered) {
      murtis[id].feet.append(image(prop('flower'), 'mandir-offered'));
      state.feet[id]++;
    }
    state.ready = true;
    if (resume.complete) {
      state.complete = true;
      stage.classList.add('mandir-complete');
      back.classList.add('mandir-way-out');
      if (record.surprises.left) {
        state.did = new Set(STEPS);
        lightAll();
        markNext();
        void surprises.run({ returning: true }).then(afterSurprises);
      } else rest(true);
      return;
    }
    if (state.did.has('diya')) lightAll();
    beginStep(true);
    const before = state.did.size;
    const greeting = before ? null : record.level === 1 ? 'hello' : 'yourself';
    (greeting ? say(greeting) : Promise.resolve()).then(() => {
      // She may already have started while Ba was speaking.
      if (!current() || !inPuja() || state.did.size !== before) return;
      if (state.level.cue === 'show' || before > 0) help('show');
      quietFor(state.level.cue === 'show' ? 9000 : state.level.helpAfter);
    });
  });

  return {
    holding: () => state.pointer !== null || carry !== null || stickDrag !== null,
    close({ to } = {}) {
      if (music.currentLayer() === 'mandir') music.layer(previousLayer);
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
