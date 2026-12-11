// The one way back out of every game (Dec 10 night). Balk: "make the back buttons
// almost everywhere a lot more easy to notice, and they're all just weird looking
// ... she never knows like what it is."
//
// Every way back is now the same thing: a painted doorway in the corner with its red
// door standing open, and through it she sees the place it takes her (the valley,
// Ba's room, the drawing choices, the story shelf). One doorway per view, so there is
// never a choice of two exits; a deeper view's doorway goes one step back and shows
// that step (css/way-back.css hides the valley doorway meanwhile).
//
// The doorway and the valley views were painted by Astra for this (Dec 10,
// assets/art/final/ui/way-back-*.webp); the other views are the game's own
// paintings. paintWayBack() fills any button with it; the guard below keeps a hand
// that is busy drawing from leaving by accident, and the valley says its name
// ("Back to the valley!") as she arrives through the doorway.
import settings from '../state/settings.js';
import speech from '../audio/speech.js';
import bus from './bus.js';
import { snowySeason } from '../data/season.js';

const ART = 'assets/art/final/';

// What she sees through the doorway for each place. `land` is a painting fitted to
// the doorway (CSS background size and position); `things` stand in front of it.
const VIEWS = {
  // The path out into her valley under its smiling sun: snowy through February,
  // green the rest of the year, like the valley she will find.
  valley: () => ({ land: [ART + 'ui/way-back-valley-' + (snowySeason() ? 'snow' : 'green') + '.webp', 'cover', '50% 0%'], things: [] }),
  // Ba's room: her green sofa by the window, the corner she sits in. A place, not Ba
  // herself: in the mandir Ba stands right there, and a little Ba in the doorway
  // would read as "tap Ba" (Neon's after-look, Dec 10).
  'ba-room': () => ({ land: [ART + 'family-home/room.webp', '300% auto', '14% 74%'], things: [] }),
  // Draw along's and Stories' own doors from the valley map, big in the doorway on a
  // backdrop they stand out from: the snowy sky for drawing, a wooden shelf for books.
  drawings: () => ({ backdrop: 'sky', things: [[ART + 'home/drawing-door.webp', 'way-back-place']] }),
  stories: () => ({ backdrop: 'shelf', things: [[ART + 'home/storybook-door.webp', 'way-back-place']] }),
};

export const WAY_BACK_PLACES = Object.freeze(Object.keys(VIEWS));

// Warm the doorway's paintings while she is still on the map, so the first game she
// opens shows its doorway at once instead of a moment later.
if (typeof Image === 'function') {
  for (const src of ['ui/way-back-frame.webp', 'ui/way-back-opening.webp', VIEWS.valley().land[0].slice(ART.length)]) {
    const img = new Image(); img.decoding = 'async'; img.src = ART + src;
  }
}

function span(cls) {
  const el = document.createElement('span');
  el.className = cls;
  el.setAttribute('aria-hidden', 'true');
  return el;
}

/** Make `button` the doorway back to `to`. Keeps the button's own listeners and label. */
export function paintWayBack(button, to = 'valley') {
  if (!button) return button;
  const make = VIEWS[to] || VIEWS.valley;
  let prefs = {};
  try { prefs = settings.get?.() || {}; } catch (_) { prefs = {}; }
  const view = make(prefs);
  const frame = span('way-back-frame');
  const scene = span('way-back-view' + (view.backdrop ? ' is-' + view.backdrop : ''));
  if (view.land) {
    const [src, size, position] = view.land;
    scene.style.backgroundImage = `url("${src}")`;
    scene.style.backgroundSize = size;
    scene.style.backgroundPosition = position;
  }
  for (const [src, cls] of view.things) {
    const img = document.createElement('img');
    img.src = src; img.alt = ''; img.draggable = false; img.className = cls;
    scene.append(img);
  }
  // The painted frame and its open door sit over the view.
  button.replaceChildren(scene, frame);
  button.classList.add('way-back');
  button.dataset.wayTo = to;
  installGuard();
  return button;
}

// ---- She must not leave by accident mid-drawing ---------------------------------
// A tap on a doorway counts unless another finger (or the pen) is moving on the
// page right now, or a stroke ended a moment ago: that is a hand sweeping or a
// palm landing, not a choice. A resting palm that is not moving does not block
// her (the studio's Dec 9 rule: Home with a resting palm leaves at once).
const MOVE_PX = 12, MOVING_MS = 300, AFTER_STROKE_MS = 400;
const contacts = new Map();
let lastStrokeEnd = -Infinity;
let guarded = false;
const now = () => (globalThis.performance?.now?.() ?? Date.now());

function onDoor(target) { return !!target?.closest?.('.way-back'); }

export function wayBackAllowed(at = now()) {
  if (at - lastStrokeEnd < AFTER_STROKE_MS) return false;
  for (const c of contacts.values()) if (!c.door && at - c.lastMove < MOVING_MS) return false;
  return true;
}

function installGuard() {
  if (guarded || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
  guarded = true;
  document.addEventListener('pointerdown', e => {
    contacts.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0, lastMove: -Infinity, door: onDoor(e.target) });
  }, true);
  document.addEventListener('pointermove', e => {
    const c = contacts.get(e.pointerId);
    if (!c || !e.buttons) return;
    const d = Math.hypot(e.clientX - c.x, e.clientY - c.y);
    if (d > MOVE_PX) { c.moved = Math.max(c.moved, d); c.lastMove = now(); c.x = e.clientX; c.y = e.clientY; }
  }, true);
  const end = e => {
    const c = contacts.get(e.pointerId);
    contacts.delete(e.pointerId);
    if (c && !c.door && c.moved > MOVE_PX && now() - c.lastMove < MOVING_MS) lastStrokeEnd = now();
  };
  document.addEventListener('pointerup', end, true);
  document.addEventListener('pointercancel', end, true);
  // Capture on the document runs before every screen's own click handlers.
  document.addEventListener('click', e => {
    if (!onDoor(e.target) || wayBackAllowed()) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, true);
}

// ---- Arriving through the doorway ------------------------------------------------
// The valley says where she is as it appears, so the picture in the doorway and the
// place become one idea. Only when she came through a doorway, never over a voice.
// The first three arrivals after the page loads; after that the place speaks for itself.
let arriving = 0, greeted = 0;
export function noteWayBackTap(to = 'valley') {
  if (to === 'valley' && greeted < 3) arriving = now();
}
if (typeof bus?.on === 'function') {
  bus.on('screen:enter', detail => {
    if (detail?.id !== 'map' || !arriving || now() - arriving > 4000) { if (detail?.id === 'map') arriving = 0; return; }
    arriving = 0;
    greeted += 1;
    setTimeout(() => {
      let prefs = {};
      try { prefs = settings.get?.() || {}; } catch (_) { prefs = {}; }
      if (prefs.muted || speech.isSpeaking?.()) return;
      void speech.say?.('ui_home');
    }, 350);
  });
}

// ---- Learning where it is ----------------------------------------------------------
// The first two games she opens after the page loads, the doorway leans in once,
// slowly, a moment after the game appears: no flashing, no sound. Then it stays still.
let invitedThisSession = 0;
export function inviteWayBack(button, { delay = 1400 } = {}) {
  if (!button || invitedThisSession >= 2) return;
  invitedThisSession += 1;
  setTimeout(() => {
    if (!button.isConnected || button.hidden) return;
    const html = button.ownerDocument?.documentElement;
    if (!html?.classList) return;
    const reduced = html.classList.contains('reduced-motion') || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !button.animate) { button.classList.add('is-inviting'); setTimeout(() => button.classList.remove('is-inviting'), 1600); return; }
    button.animate([
      { transform: 'none' }, { transform: 'rotate(-5deg) scale(1.06)', offset: .3 },
      { transform: 'rotate(3deg) scale(1.04)', offset: .6 }, { transform: 'none' },
    ], { duration: 1300, easing: 'ease-in-out' }).finished?.catch?.(() => {});
  }, delay);
}
