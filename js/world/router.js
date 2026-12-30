// One live screen, with a short storybook transition and deterministic cleanup.
import bus from './bus.js';
import { installControlCue } from './control-cue.js';
import settings from '../state/settings.js';
import music from '../audio/music.js';
import speech from '../audio/speech.js';
import sfx from '../audio/sfx.js';
import art from './art.js';
import session from '../state/session.js';
import resume from '../state/resume.js';
import { isPreviewRouteEnabled } from '../data/preview-access.js';
import { roomIsReadable, roomIsSleeping, markSleepingDoors } from '../next/room-saves.js';
import { paintWayBack, noteWayBackTap, inviteWayBack } from './way-back.js';

const screens = new Map();
let root = null;
let entry = null;
let moving = false;
// Where "home" is. Every room still says go('map'); while Rayna uses the new Valley
// (js/next/pref.js) that one word brings her to the new home instead.
let homeRoute = 'map', wantedHome = 'map', homeWait = 6000;
export function setHomeRoute(id, { wait = 6000 } = {}) { homeRoute = wantedHome = id || 'map'; homeWait = wait; }
/** The new home's code is fetched when it is first needed. If it has not come in `homeWait`, or
 * cannot come, the usual map, whose code is always here, is home instead: nobody is left looking
 * at an empty page. If it turns up later, the next trip home goes there after all. */
async function homeIsHere(screen, id) {
  if (typeof screen.preload !== 'function') return true;
  let timer = 0;
  const coming = Promise.resolve(screen.preload()).then(Boolean, () => false);
  const here = await Promise.race([coming, new Promise(done => { timer = setTimeout(done, homeWait, false); })]);
  clearTimeout(timer);
  if (here) return true;
  homeRoute = 'map';
  void coming.then(ok => { if (ok && wantedHome === id) homeRoute = id; });
  return false;
}
const EASE = 'cubic-bezier(.22,.61,.36,1)';

function reduced() {
  return document.documentElement.classList.contains('reduced-motion') ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
// What she last pressed, so a slow first open can keep it pressed (Dec 9).
let lastPress = null, pressWatch = false;
function notePress(event) {
  if (event.button !== 0) return;
  lastPress = { el: event.target?.closest?.('button,[role="button"]') || null, at: performance.now() };
}
export function init(el) {
  root = el || document.getElementById('app');
  if (!pressWatch && typeof document !== 'undefined' && typeof document.addEventListener === 'function') { document.addEventListener('pointerdown', notePress, true); pressWatch = true; }
  return root;
}

// A first open can take a few seconds. She cannot read, so instead of a worded
// "Opening…" pill the thing she tapped stays pressed and Pip waits beside it:
// the map's own Pip flies over (pip.js answers 'route:waiting'), elsewhere a
// small Pip in a cream circle bobs beside her button. Shown 180 ms in, gone the
// moment the next screen is ready to fade in.
const WAITING_PIP = 'assets/art/final/characters/pip_idle.webp';
function showWaiting(parent, from, to) {
  const recent = lastPress && performance.now() - lastPress.at < 4000 && lastPress.el?.isConnected ? lastPress.el : null;
  const detail = { from, to, target: recent, handled: false };
  recent?.classList.add('is-down', 'is-waiting');
  bus.emit('route:waiting', detail);
  let cue = null, bob = null;
  if (!detail.handled) {
    const size = 84;
    cue = document.createElement('div');
    cue.className = 'route-loading';
    cue.setAttribute('role', 'status');
    cue.setAttribute('aria-label', 'Opening');
    const pip = document.createElement('img');
    pip.src = WAITING_PIP; pip.alt = ''; pip.draggable = false;
    Object.assign(pip.style, { width: '80%', height: '80%', objectFit: 'contain' });
    cue.append(pip);
    let left = innerWidth / 2 - size / 2, top = innerHeight - size - Math.max(18, innerHeight * .04);
    const box = recent?.getBoundingClientRect?.();
    if (box?.width) {
      left = box.right + 10 + size <= innerWidth ? box.right + 10 : Math.max(8, box.left - 10 - size);
      top = Math.min(innerHeight - size - 8, Math.max(8, box.top + box.height / 2 - size / 2));
    }
    Object.assign(cue.style, {
      position: 'fixed', left: left + 'px', top: top + 'px', zIndex: '80', width: size + 'px', height: size + 'px',
      display: 'grid', placeItems: 'center', borderRadius: '50%', background: 'rgba(255,253,248,.94)',
      boxShadow: '0 4px 18px rgba(76,55,48,.18)', pointerEvents: 'none',
    });
    parent.append(cue);
    bob = reduced() ? null : cue.animate?.([{ translate: '0 0' }, { translate: '0 -8px' }, { translate: '0 0' }],
      { duration: 1300, iterations: Infinity, easing: 'ease-in-out' });
  }
  return () => {
    bob?.cancel(); cue?.remove();
    recent?.classList.remove('is-down', 'is-waiting');
    bus.emit('route:waited', detail);
  };
}
export function register(screen) {
  if (screen && typeof screen.id === 'string' && typeof screen.mount === 'function') screens.set(screen.id, screen);
  return screen;
}
export function current() { return entry?.id || null; }
export function currentScreen() { return entry?.screen || null; }
export function registered() { return [...screens.keys()]; }
export function isMoving() { return moving; }

/** A screen can refuse an exit without losing its live paper or checkpoint. */
export async function checkpointBeforeLeave(screen, next, params = {}) {
  try { return (await screen?.beforeLeave?.({ next, params })) !== false; }
  catch (error) { console.info('[router] kept current work', error?.code || error?.name); return false; }
}


function cleanup(visit) {
  if (!visit) return;
  try { visit.screen.unmount?.(); }
  catch (error) { console.error('[router] cleanup', visit.id, error); }
}
// Safari keeps a removed canvas's pixels until it next tidies up by itself. A room here has
// 15 to 50 MB of them, so an afternoon of going in and out could fill a 4 GB iPad and reload
// the page. Hand them back once the room has gone. Leaving already waited for its saving; the
// few seconds are for anything still finishing, and a canvas back on a page is left alone.
export const CANVAS_REST_MS = 6000;
export function releaseCanvases(host, wait = CANVAS_REST_MS) {
  if (!host?.querySelectorAll) return;
  const timer = setTimeout(() => {
    if (host.isConnected) return;
    for (const canvas of host.querySelectorAll('canvas')) if (!canvas.isConnected) canvas.width = canvas.height = 0;
  }, wait);
  timer?.unref?.();
}
function animate(el, keyframes, duration) {
  if (!el?.animate || !duration) return Promise.resolve();
  const a = el.animate(keyframes, { duration, easing: EASE });
  return a.finished.catch(() => {});
}

export async function go(id, params = {}, opts = {}) {
  if (moving) return false;
  // A saved/deep-linked paused activity returns safely to the map as well.
  if (!isPreviewRouteEnabled(id)) { id = 'map'; params = {}; }
  if (id === 'map' && screens.has(homeRoute)) id = homeRoute;
  if (session.isBreakLocked() && !['mama-break', 'parent'].includes(id)) return false;
  const region = settings.activityRegion(id);
  const isActivity = settings.REGIONS.includes(region);
  const calmRecap = id === 'grandma' && params?.sessionEnd === true;
  // Some rooms have a switch of their own and no place around it.
  if ((isActivity || settings.ACTIVITY_SWITCHES.includes(id)) && !settings.isActivityEnabled(id) && !calmRecap) return false;
  let screen = screens.get(id);
  if (!screen || (entry?.id === id && !opts.force)) return false;
  const parent = root || init();
  if (!parent) return false;
  moving = true;
  parent.setAttribute('aria-busy', 'true');
  const old = entry;
  // Read before even asking the current room to close its paper. A party may
  // be acting as home during an errand. Always keep a real way home in that case.
  if (!await roomIsReadable(id)) {
    parent.removeAttribute('aria-busy');
    moving = false;
    markSleepingDoors(old?.host);
    if (id === homeRoute && id !== 'map') setHomeRoute(screens.has('next-home') ? 'next-home' : 'map');
    else if (old) return false;
    return go('map', {}, { keepResume: true });
  }
  if (opts.checkpointDone !== old?.screen && !await checkpointBeforeLeave(old?.screen, id, params)) {
    parent.removeAttribute('aria-busy');
    moving = false;
    return false;
  }
  let stopWaiting = null;
  const waitingTimer = old ? setTimeout(() => { stopWaiting = showWaiting(parent, old.id, id); }, 180) : 0;
  const doneWaiting = () => { clearTimeout(waitingTimer); stopWaiting?.(); stopWaiting = null; };
  if (old) old.host.inert = true;
  if (id === homeRoute && id !== 'map' && screens.has('map') && !await homeIsHere(screen, id)) { id = 'map'; screen = screens.get('map'); }
  try {
    await art.ensureRoute(id, params);
  } catch (error) {
    // Published art has procedural fallbacks. A damaged optional image must not
    // strand navigation, and ensureRoute already retries PNG after WebP.
    console.info('[router] art fallback', id, error && (error.name || error.message));
  }
  const el = document.createElement('section');
  el.className = 'screen is-entering';
  el.dataset.screen = id;
  el.setAttribute('aria-label', id === 'map' ? 'Rayna’s Valley' : id);
  el.style.opacity = '0';
  // While a screen is still arriving (invisible), her taps must not reach it.
  el.style.pointerEvents = 'none';
  if (old) {
    old.host.classList.add('is-leaving');
    bus.emit('screen:leave', { id: old.id, next: id });
    speech.cancel?.();
    // Stop the old visit before mounting another singleton and its event listeners.
    cleanup(old);
  }
  parent.append(el);
  entry = { id, screen, host: el, params };
  let mounted = false, toMap = false;
  try {
    // Retire the previous route's checkpoint even before the first action.
    // Reinstall a boot snapshot with its strokes intact after resume.take().
    if (opts.restoreSnapshot?.screen === id) await resume.save(opts.restoreSnapshot);
    else if (!opts.keepResume) await resume.enterRoute(id, params);
    await screen.mount(el, params || {});
    markSleepingDoors(el);
    mounted = true;
    doneWaiting();
    const dist = reduced() ? 0 : 16;
    const incoming = opts.dir === 'right' ? -dist : dist;
    const axis = opts.dir === 'up' ? 'Y' : 'X';
    const duration = reduced() ? 140 : 300;
    el.style.opacity = '';
    el.style.pointerEvents = '';
    await Promise.all([
      animate(el, [{ opacity: 0, transform: `translate${axis}(${incoming}px)` }, { opacity: 1, transform: 'none' }], duration),
      old ? animate(old.host, [{ opacity: 1 }, { opacity: 0 }], duration) : Promise.resolve(),
    ]);
  } catch (error) {
    doneWaiting();
    console.error('[router] mount', id, error);
    // A home that cannot open must not be the way out, and she need not press anything: the
    // one behind it opens by itself, just below. Behind the party is the new home, then the map.
    if (id === homeRoute && id !== 'map') { homeRoute = wantedHome = id === 'party' ? 'next-home' : 'map'; toMap = screens.has(homeRoute); }
    await resume.enterRoute('map');
    cleanup(entry);
    el.replaceChildren();
    el.style.opacity = '';
    const recovery = document.createElement('div');
    recovery.className = 'game-recovery';
    const message = document.createElement('p');
    message.textContent = "Let's go back to our valley.";
    recovery.append(message, paintWayBack(makeButton({ icon: 'home', label: 'Back to the valley', cls: 'btn--mint', onTap: () => go('map', {}, { force: true }) })));
    el.append(recovery);
    entry.screen = { id, onBack: () => go('map', {}, { force: true }) };
  } finally {
    doneWaiting();
    old?.host.remove();
    releaseCanvases(old?.host);
    el.style.pointerEvents = '';
    el.classList.remove('is-entering');
    parent.removeAttribute('aria-busy');
    moving = false;
  }
  if (toMap) return go('map', {}, { force: true });
  if (roomIsSleeping(id)) return go('map', {}, { keepResume: true });
  bus.emit('screen:enter', { id, params, mounted });
  return mounted;
}

export function back() {
  if (!entry || moving) return false;
  if (entry.screen.onBack) { entry.screen.onBack(); return true; }
  if (entry.id === 'map') return false;
  void go('map', {}, { dir: 'right' });
  return true;
}

const ICONS = {
  stop: '<rect x="17" y="17" width="30" height="30" rx="5" fill="currentColor"/>',
  clear: '<path d="m38 7-9 25M22 31l16 5 5 18H12Z"/><path d="m23 40-3 13m10-11-1 12m7-11 2 11"/>',
  undo: '<path d="m24 10-15 15 15 15M11 25h25c17 0 23 22 5 28"/>',
  back: '<path d="m28 13-19 19 19 19M11 32h44"/>',
  help: '<path d="M22 21c0-15 26-15 24 0-1 10-14 7-14 17m0 12v1"/>',
  art: '<path d="m13 44 5-13L43 6l14 14-25 25-15 5Zm5-13 14 14M39 10l14 14"/><path d="M12 54h35"/>',
  save: '<path d="M11 8h35l8 9v38H11Zm8 0v18h24V8M21 55V37h23v18"/>',
  home: '<path d="M8 27 32 8 56 27M15 24v31h34V24M26 55V38h12v17"/>',
  sound: '<path d="M10 25h12l13-12v38L22 39H10Z"/><path d="M43 22q12 10 0 20M51 14q21 18 0 36"/>',
  muted: '<path d="M10 25h12l13-12v38L22 39H10Z"/><path d="m44 24 13 16m0-16L44 40"/>',
  next: '<path d="M12 32h37M35 15l17 17-17 17"/>',
  check: '<path d="m11 34 15 15 27-32"/>',
  leaf: '<path d="M12 51C-1 20 28 8 54 9c1 26-10 51-37 43Z" fill="#d5e5b8"/><path d="M12 55 44 21M24 43v-17M25 42h17"/>',
  star: '<path d="m32 6 8 17 19 3-14 13 4 19-17-9-17 9 4-19L5 26l19-3Z" fill="#ffe3a0"/>',
  play: '<path d="M23 13 51 32 23 51Z" fill="currentColor"/>',
  heart: '<path d="M32 53 10 32C-1 15 20 3 32 19 44 3 65 15 54 32Z" fill="currentColor"/>',
  book: '<path d="M32 15C22 8 10 9 6 11v41c9-3 18-2 26 3 8-5 17-6 26-3V11c-8-2-18-3-26 4Zm0 0v40"/>',
  replay: '<path d="M14 19a23 23 0 1 1-5 26M14 6v17H2"/>',
  fullscreen: '<path d="M10 24V10h14M40 10h14v14M54 40v14H40M24 54H10V40"/>',
  windowed: '<path d="M24 10v14H10M40 10v14h14M54 40H40v14M24 54V40H10"/>',
  parent: '<circle cx="23" cy="19" r="10"/><circle cx="45" cy="32" r="8"/><path d="M6 54V42c0-15 31-15 31 0v12m0 0V45c0-11 21-11 21 0v9"/>',
};
export function iconSVG(name) {
  return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.next}</svg>`;
}
// Pictured, keyboard-operable actions for a saved-work read failure.
export function recoveryAction(icon, label, onClick) {
  const action = document.createElement('button'); action.type = 'button'; action.setAttribute('aria-label', label);
  const picture = document.createElement('span'); picture.className = 'load-recovery-icon'; picture.setAttribute('aria-hidden', 'true'); picture.innerHTML = iconSVG(icon);
  const caption = document.createElement('span'); caption.textContent = label; action.append(picture, caption);
  action.addEventListener('click', onClick);
  // A way home from a screen that could not open is the same doorway as every other.
  return icon === 'home' ? paintWayBack(action) : action;
}

export function tapify(el, onTap) {
  el.addEventListener('pointerdown', e => { if (e.button === 0) el.classList.add('is-down'); });
  const up = () => el.classList.remove('is-down');
  for (const event of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture', 'blur']) el.addEventListener(event, up);
  if (onTap) el.addEventListener('click', onTap);
  return el;
}
export function makeButton({ icon, cls = '', onTap, label = '' }) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'btn ' + cls;
  if (label) b.setAttribute('aria-label', label);
  b.innerHTML = iconSVG(icon);
  return tapify(b, onTap);
}
export function muteButton() {
  const b = makeButton({ icon: 'sound', cls: 'mute btn--sky', label: 'sound' });
  const paint = () => {
    const muted = settings.get().muted;
    b.innerHTML = iconSVG(muted ? 'muted' : 'sound');
    const caption = document.createElement('span');
    caption.className = 'control-caption';
    caption.textContent = muted ? 'Sound off' : 'Sound on';
    b.append(caption);
    b.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
    b.setAttribute('aria-pressed', String(muted));
    b.title = muted ? 'Turn sound on' : 'Mute sound';
  };
  paint();
  b.addEventListener('click', async () => {
    const muted = !settings.get().muted;
    // The audio modules receive the settings event; music also supports its legacy API.
    // Her own tap is for this visit (startHush in state/session.js). A grown-up's choice stays.
    await settings.set({ muted, hush: muted });
    music.mute(muted);
    if (!muted) sfx.play('tap');
    paint();
  });
  const off = bus.on('mute:changed', paint);
  b.destroy = off;
  return b;
}
// Home is the doorway back to the valley (js/world/way-back.js): the same painted
// doorway in every game, with the valley seen through it.
export function homeButton() {
  const button = makeButton({ icon: 'home', cls: 'home', label: 'home', onTap: () => {
    if (button.hidden) return;
    sfx.play('door'); noteWayBackTap('valley'); void go('map', {}, { dir: 'right' });
  } });
  paintWayBack(button, homeRoute === 'party' ? 'party' : 'valley');
  const offCue = installControlCue(button, { phraseKey: 'ui_home', isActive: () => !moving });
  inviteWayBack(button);
  button.destroy = offCue;
  return button;
}
// A lazy room can read again after its first frame. An abort then must not
// leave a blank replacement in play. The row is already write-locked in db.
bus.on('saved-row:blocked', () => {
  markSleepingDoors(entry?.host);
  if (!moving && entry && roomIsSleeping(entry.id)) void go('map', {}, { keepResume: true });
});
export const router = { init, register, go, back, current, currentScreen, registered, isMoving, roomIsSleeping };
export default router;
