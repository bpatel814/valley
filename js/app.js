// App shell: one coherent storybook, first-gesture audio, safe resume and adult entry.
import './engine/compat.js';
import router from './world/router.js';
import bus from './world/bus.js';
import art from './world/art.js';
import { Particles } from './world/fx.js';
import pip from './world/pip.js';
import { handDown } from './next/voice.js';
import welcome from './world/screens/welcome.js';
import map from './world/screens/map.js';
import mamaBreak from './world/screens/mama-break.js';
import { installParentEntry, uninstallParentEntry } from './parent/gate.js';
import settings from './state/settings.js';
import progress from './state/progress.js';
import session, { startHush } from './state/session.js';
import resume from './state/resume.js';
import music from './audio/music.js';
import speech from './audio/speech.js';
import pwa from './pwa.js';
import { wordInfo } from './data/words.js';
import { isPreviewRouteEnabled } from './data/preview-access.js';
import { installViewport } from './engine/viewport.js';
import db, { WRITER_LEASE_KEY } from './state/db.js';
import { savedWorld, temporaryDemo } from './state/saved-world.js';
import { halloweenActive, christmasActive, snowySeason } from './data/season.js';
import { mountPlayInvitation } from './world/play-invitation.js';
import { watchIpadCorner } from './engine/immersive.js';
import { mountFullscreenControl } from './world/fullscreen-control.js';
import { watchWorldUnlock } from './world/world-unlock-watch.js';
import { answerTurns, askForTurn } from './state/take-turns.js';
import { lazyScreen, preloadScreens } from './world/lazy-screen.js';
import { startStoragePersist, STORAGE_PERSIST_KEY } from './state/storage-persist.js';
import { loadNextHome, nextHomeOn, takeAsked } from './next/pref.js';
import { HOME_PLACES } from './next/places.js';
// Activities load on first use (work order item 10, Nov 16 2026): the title and
// home no longer wait for every activity's code. They are fetched in the
// background once home is showing, and the offline cache still holds them all.
const garden = lazyScreen('garden', () => import('./world/screens/garden.js'));
const meadow = lazyScreen('meadow', () => import('./world/screens/meadow.js'));
const bridge = lazyScreen('bridge', () => import('./world/screens/bridge.js'));
const studio = lazyScreen('studio', () => import('./world/screens/studio.js'));
const moonpath = lazyScreen('moonpath', () => import('./world/screens/moonpath.js'));
const riverlight = lazyScreen('riverlight', () => import('./world/screens/riverlight.js'));
const stories = lazyScreen('stories', () => import('./world/screens/stories.js'));
const discovery = lazyScreen('discovery', () => import('./world/screens/discovery.js'));
const treehouse = lazyScreen('treehouse', () => import('./world/screens/treehouse.js'));
const playStage = lazyScreen('play-stage', () => import('./world/screens/play-stage.js'));
const shop = lazyScreen('ice-cream-shop', () => import('./world/screens/ice-cream-shop.js'));
const picnic = lazyScreen('picnic', () => import('./world/screens/picnic.js'));
const buildLab = lazyScreen('build-lab', () => import('./world/screens/build-lab.js'));
const waterGarden = lazyScreen('water-garden', () => import('./world/screens/water-garden.js'));
const picturePost = lazyScreen('picture-post', () => import('./world/screens/picture-post.js'));
const toyWorkshop = lazyScreen('toy-workshop', () => import('./world/screens/toy-workshop.js'));
const rollingRun = lazyScreen('rolling-run', () => import('./world/screens/rolling-run.js'));
const townTracks = lazyScreen('town-tracks', () => import('./world/screens/town-tracks.js'));
const musicBand = lazyScreen('music-band', () => import('./world/screens/music-band.js'));
const animalFriends = lazyScreen('animal-friends', () => import('./world/screens/animal-friends.js'));
const riverRun = lazyScreen('river-run', () => import('./world/screens/river-run.js'));
const booHollow = lazyScreen('boo-hollow', () => import('./world/screens/boo-hollow.js'));
const cornerShop = lazyScreen('corner-shop', () => import('./next/business/room.js'));
const catMystery = lazyScreen('cat-mystery', () => import('./next/cat/cat.js'));
const toyTill = lazyScreen('toy-till', () => import('./next/till/till.js'));
const kitten = lazyScreen('kitten', () => import('./next/kitten/room.js'));
const fireRescue = lazyScreen('fire-rescue', () => import('./next/fire/room.js'));
const storyRoom = lazyScreen('story-room', () => import('./next/stories/room.js'));
const dayBook = lazyScreen('day-book', () => import('./next/day/room.js'));
const wordsRoom = lazyScreen('words-room', () => import('./next/words/room.js'));
const drawAlong = lazyScreen('draw-along', () => import('./next/along/room.js'));
const caterpillar = lazyScreen('caterpillar', () => import('./next/crawl/room.js'));
const drawRoom = lazyScreen('draw-room', () => import('./next/road/room.js'));
const doctor = lazyScreen('doctor', () => import('./world/screens/doctor.js'));
const grandma = lazyScreen('grandma', () => import('./world/screens/grandma.js'));
// Grown-ups loads on first use too (perf, Dec 9): it pulled 57 of the boot's 128
// modules. It registers itself with the router when it arrives, and its code is
// fetched the moment the Grown-ups button is touched, while the adult check shows.
const parent = lazyScreen('parent', () => import('./parent/corner.js'));
const nextHome = lazyScreen('next-home', () => import('./next/home.js'));
const musicRoom = lazyScreen('next-music', () => import('./next/music-room.js'));
const rangoli = lazyScreen('rangoli', () => import('./next/rangoli/room.js'));
const bridgeStory=lazyScreen('bridge-story',()=>import('./next/mandir/stories/room.js'));
const baHouse = lazyScreen('ba-house', () => import('./next/ba/room.js'));
const baRoof = lazyScreen('ba-roof', () => import('./next/kites/room.js'));
const nextClinic = lazyScreen('clinic', () => import('./next/clinic/room.js'));
const nextParty = lazyScreen('party', () => import('./next/party/place.js'));
const LAZY_ACTIVITIES = [doctor, garden, meadow, bridge, studio, stories, discovery, treehouse, playStage, animalFriends, grandma,
  picnic, shop, buildLab, waterGarden, picturePost, toyWorkshop, rollingRun, townTracks, musicBand, riverRun, booHollow, cornerShop, toyTill, drawRoom, wordsRoom, drawAlong, caterpillar, fireRescue, kitten, storyRoom, dayBook, catMystery, baHouse, bridgeStory, baRoof, rangoli, nextClinic];

// The name room goes with the meadow's switch, the new Draw along with the old one's.
function openRooms() {
  if (!nextHomeOn()) return settings.enabledActivities().filter(isPreviewRouteEnabled);
  const open = HOME_PLACES.map(p => p.route).filter(settings.isActivityEnabled);
  if (open.includes('ba-house')) open.push('bridge-story', 'ba-roof', 'rangoli');
  if (open.includes('clinic') && settings.isActivityEnabled('kitten')) open.push('kitten');
  return open.filter(isPreviewRouteEnabled);
}

let sessionStarted = false;
let entryReady = false;
let dueAt = 0;
const touching = new Set();
const ACTION_GRACE_MS = 8000;

function startIfPlaying(id = router.current()) {
  if (!entryReady || sessionStarted || playInvitation?.active() || document.hidden ||
      !id || ['welcome', 'parent', 'mama-break'].includes(id)) return;
  session.startNewSession();
  sessionStarted = true;
}

// A room may call its entire mini-game busy. The break may wait through a
// short animation, but never demands one more puzzle, customer or guest.
// The hand itself gets as long as it needs. An already-down finger can move
// and lift; new actions can't extend an expired session indefinitely.
function watchLastTouch() {
  const playing = event => event.target?.closest?.('#app') &&
    !['parent', 'welcome', 'mama-break'].includes(router.current());
  const frozen = new Set();
  let lastLift = 0;
  window.addEventListener('pointerdown', event => {
    if (!playing(event) || event.button > 0) return;
    if (dueAt || session.endDue()) {
      frozen.add(event.pointerId);
      event.preventDefault(); event.stopImmediatePropagation();
      session.tick(); queueSessionCheck();
      return;
    }
    if (event.isPrimary) { touching.add(event.pointerId); handDown(); }
  }, true);
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, event => {
    if (frozen.delete(event.pointerId)) { event.preventDefault(); event.stopImmediatePropagation(); }
    if (touching.delete(event.pointerId) && (dueAt || session.endDue())) {
      lastLift = performance.now(); queueSessionCheck();
    }
  }, true);
  window.addEventListener('click', event => {
    if (playing(event) && dueAt && performance.now() - dueAt > 50 && !touching.size && performance.now() - lastLift > 45) {
      event.preventDefault(); event.stopImmediatePropagation();
    }
  }, true);
  // A pen can leave the window without a final lift. The room continues
  // to own its unsent stroke until its input controller settles.
  const letGo = () => { touching.clear(); frozen.clear(); if (dueAt) queueSessionCheck(); };
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
}
let recapDue = false;
let checkTimer = 0;
let openingBreak = false;
let blockedBreak = null;
let playInvitation = null;
let worldUnlockStop = null;
let turnsStop = null;
let inUse = false; // the butterfly is up because another copy is playing
let dropped = false; // the iPad let go of her saves, and only a reload brings them back
let lookedAt = 0; // when this copy last came into view

/** Another copy asked for its turn. Keep what is on her paper first, then let go. */
async function giveUpTurn() {
  const app = document.getElementById('app'), pause = ms => new Promise(done => setTimeout(done, ms));
  app?.setAttribute('inert', '');
  await Promise.race([Promise.resolve(router.currentScreen()?.beforeBreak?.()).catch(() => {}), pause(1800)]);
  await pause(150); // rooms that save at every lift finish writing
  await Promise.race([db.settled(), pause(1500)]);
  await db.releaseWritableSession();
  showWorldInUse({ gave: true });
}
/** The copy that just opened in front of somebody is the one they want. The other one saves and
 * steps aside. When an older copy is busy we wait for its actual release,
 * because it can't check who holds the turn just before it writes. */
async function claimTurn() {
  if (await db.acquireWritableSession()) return true;
  if (document.hidden) return false;
  if (await db.holderNotices()) await askForTurn(db.WRITER_LOCK);
  return db.acquireWritableSession({ take: true });
}

function showWorldInUse({ gave = false } = {}) {
  inUse = true;
  worldUnlockStop?.(); worldUnlockStop = null;
  playInvitation?.destroy(); playInvitation = null; clearTimeout(checkTimer);
  session.stopTicker(); speech.cancel(); music.stop();
  document.getElementById('app')?.setAttribute('inert', '');
  document.getElementById('parent-entry')?.setAttribute('inert', '');
  let cover = document.getElementById('boot-cover');
  if (!cover) { cover = document.createElement('div'); cover.id = 'boot-cover'; document.body.appendChild(cover); }
  cover.classList.remove('is-ready');
  cover.setAttribute('role', 'alertdialog');
  cover.setAttribute('aria-label', `${savedWorld.label} is already open`);
  // The child sees the butterfly and a wordless reopen arrow, never a paragraph.
  // The page reopens by itself when it is looked at again, or as soon as the other lets go.
  // One small line stays for a grown-up; the child does not need it.
  cover.style.cssText = 'position:fixed;inset:0;z-index:1000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;padding:24px;background:#eef7ff;color:#6b5a50;text-align:center;font:14px/1.4 system-ui';
  const pip = document.createElement('img');
  pip.src = 'assets/art/final/characters/pip_idle.webp'; pip.alt = '';
  pip.style.cssText = 'width:min(34vmin,200px);height:auto';
  pip.addEventListener('error', () => pip.remove());
  const retry = document.createElement('button');
  retry.type = 'button'; retry.setAttribute('aria-label', 'Reopen this world');
  retry.innerHTML = '<svg viewBox="0 0 64 64" width="56" height="56" fill="none" stroke="#49382f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 19a23 23 0 1 1-5 26M14 6v17H2"/></svg>';
  retry.style.cssText = 'display:grid;place-items:center;box-sizing:border-box;width:96px;height:96px;padding:0;border:3px solid #655044;border-radius:50%;background:#ffdfaa;cursor:pointer;touch-action:manipulation';
  retry.addEventListener('click', () => { if (retry.disabled) return; retry.disabled = true; retry.style.opacity = '.5'; window.location.reload(); });
  const note = document.createElement('p');
  note.textContent = 'Playing in another window. Close that window, then tap the arrow here.';
  note.style.cssText = 'margin:0;max-width:30ch;opacity:.75';
  cover.replaceChildren(pip, retry, note); retry.focus();
  if (db.writerGuardKind() === 'lock' && typeof navigator.locks?.query === 'function') {
    worldUnlockStop = watchWorldUnlock({ query: () => navigator.locks.query(),
      lockName: `rayna-valley:${savedWorld.database}:writer`, reload: () => window.location.reload(),
      awake: () => !document.hidden, first: gave ? 15000 : 2000 });
  } else if (db.writerGuardKind() === 'lease') {
    const lockName = WRITER_LEASE_KEY;
    worldUnlockStop = watchWorldUnlock({ lockName, query: async () => {
      const lease = await db.getStrict('kv', lockName);
      return { held: lease?.until > Date.now() ? [{ name: lockName }] : [] };
    }, reload: () => window.location.reload(), awake: () => !document.hidden, first: gave ? 15000 : 2000 });
  }
}

// Its turn was taken while it slept. If somebody has just come back to it, it takes it back.
bus.on('saved-world:blocked', () => { if (!document.hidden && Date.now() - lookedAt < 4000) window.location.reload(); else showWorldInUse(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  lookedAt = Date.now();
  if (inUse) window.location.reload();
});
window.addEventListener('pagehide', () => { turnsStop?.(); worldUnlockStop?.(); worldUnlockStop = null; playInvitation?.destroy(); playInvitation = null; session.stopTicker(); void db.releaseWritableSession(); });
// A back-forward restored document contains old activity caches. Fresh boot is
// required before it can reclaim writing access.
window.addEventListener('pageshow', event => { if (event.persisted) window.location.reload(); });

/** Safari never gives a page its storage back once it has dropped it ("Refresh the page to try
 * again"). So reopen by ourselves, as soon as no finger is down. Every room saves at each lift, so
 * at most the last one is lost, instead of everything until somebody closes the game. */
const REOPENED = 'rv:storage-reopened';
function reopenSaves() {
  if (dropped || temporaryDemo) return;
  let last = 0; try { last = Number(sessionStorage.getItem(REOPENED)) || 0; } catch { return; }
  dropped = true;
  const busy = () => pwa.isDrawing() || touching.size || router.isMoving() || router.current() === 'parent';
  const go = async () => {
    // Never under her finger, and never in the middle of what a grown-up is doing.
    if (busy()) { setTimeout(go, 250); return; }
    // One last try to keep what is only in memory. If the storage really is back, stay.
    const kept = await Promise.race([db.flushTemporaryWrites().catch(() => null), new Promise(done => setTimeout(done, 800))]);
    if (kept?.persistent && !kept.blockedReads) { dropped = false; return; }
    if (busy()) { setTimeout(go, 250); return; }
    try { sessionStorage.setItem(REOPENED, String(Date.now())); } catch { return; }
    window.location.reload();
  };
  setTimeout(go, Math.max(50, last + 60000 - Date.now())); // once a minute at most, so it cannot spin
}
bus.on('storage:dropped', reopenSaves);

/** The page's own loader reloads a start that failed, twice at most (index.html, boot-recovery). */
function startsLeft() {
  try { const r = JSON.parse(sessionStorage.getItem('valley-boot-auto-retry') || 'null'); return !(r && Date.now() - r.at < 120000 && r.count >= 2); } catch { return false; }
}

function applySettings() {
  const s = settings.get();
  const html = document.documentElement;
  html.classList.toggle('reduced-motion', !!s.reducedMotion);
  html.classList.toggle('dark-paper', !!s.darkPaper);
  html.classList.toggle('halloween-active', halloweenActive(s));
  html.classList.toggle('christmas-active', christmasActive(s));
  html.classList.toggle('snow-season', snowySeason());
  html.classList.toggle('hand-left', s.handedness === 'left');
  html.classList.toggle('hand-right', s.handedness !== 'left');
  music.mute(!!s.muted);
}

function unlockAudio() {
  const first = !speech.isUnlocked();
  try {
    if (!settings.get().muted && navigator.audioSession && navigator.audioSession.type === 'auto')
      navigator.audioSession.type = 'playback';
  } catch { /* Safari versions without a writable media session */ }
  speech.unlock();
  // Music Band and other quiet rooms can deliberately stop the bed.
  if (first && router.current() !== 'mama-break') music.start();
}

function updateChrome({ id } = {}) {
  const entry = document.getElementById('parent-entry');
  const canEnter = !temporaryDemo && (id === 'map' || id === 'welcome' || id === 'next-home');
  entry.hidden = !canEnter;
  if (canEnter) installParentEntry(entry, () => {
    void router.go('parent', { onBack: () => router.go('map', {}, { dir: 'right' }) });
  });
  else uninstallParentEntry();

  startIfPlaying(id);
  if (['welcome', 'parent', 'moonpath', 'riverlight', 'doctor', 'grandma', 'treehouse', 'play-stage', 'toy-workshop', 'rolling-run', 'town-tracks', 'music-band', 'animal-friends', 'river-run', 'mama-break', 'corner-shop', 'toy-till', 'draw-room', 'words-room', 'draw-along', 'caterpillar', 'fire-rescue', 'kitten', 'story-room', 'day-book', 'cat-mystery', 'ba-house', 'bridge-story', 'ba-roof', 'rangoli', 'clinic', 'party'].includes(id)) {
    pip.cancelOnboard();
    pip.hide();
  } else if (!progress.get().firstRunDone) {
    pip.onboard();
  } else if (id === 'map') {
    pip.show();
  } else {
    pip.hide();
  }
  queueSessionCheck();
}

function queueSessionCheck() {
  if (blockedBreak || openingBreak) return;
  // Keep a scheduled check on the clock through a burst of late taps.
  if (checkTimer && dueAt) return;
  clearTimeout(checkTimer);
  checkTimer = setTimeout(() => {
    checkTimer = 0;
    if (playInvitation?.active()) { session.setBusy(true); return; }
    const id = router.current();
    const screen = router.currentScreen();
    const protectedRoom = ['parent', 'welcome', 'mama-break'].includes(id);
    const grace = !dueAt || performance.now() - dueAt < ACTION_GRACE_MS;
    const busy = router.isMoving() || !!touching.size ||
      (grace && !!(screen?.breakBusy?.() ?? screen?.busy?.()));
    session.setBusy(busy || protectedRoom);
    if (protectedRoom || openingBreak || (!recapDue && !session.isEndPending())) return;
    if (busy) {
      checkTimer = setTimeout(() => { checkTimer = 0; queueSessionCheck(); }, 105);
      return;
    }
    void openTimedBreak(screen);
  }, 60);
}

async function keepBeforeRest(screen) {
  if (await screen?.beforeBreak?.() === false) return false;
  // A successful in-memory write still disappears on reload. Retry the
  // persistent store while the original page and its undo history are live.
  if (!temporaryDemo && screen?.beforeBreak && db.status().mode === 'memory' && typeof indexedDB !== 'undefined') {
    const state = await db.flushTemporaryWrites();
    if (!state.persistent) return false;
  }
  return true;
}

async function openTimedBreak(screen) {
  if (openingBreak) return;
  openingBreak = true;
  const app = document.getElementById('app');
  // Block another stroke while the last one finishes saving.
  app.inert = true;
  session.lockForBreak();
  try {
    let checkpoint;
    try { checkpoint = await keepBeforeRest(screen); }
    catch (error) { console.info('[session] retaining unsaved paper', error?.code || error?.name); checkpoint = false; }
    if (checkpoint === false) { showBlockedBreak(screen, app); recapDue = false; return; }
    const opened = await router.go('mama-break', { sessionEnd: true }, { dir: 'up', checkpointDone: screen });
    recapDue = !opened;
  } catch (error) {
    console.error('[session] opening break', error);
    recapDue = true;
  } finally {
    if (!blockedBreak) app.inert = false;
    openingBreak = false;
    if (recapDue) queueSessionCheck();
  }
}

// Storage trouble must neither erase live paper nor let a child bypass a break.
// Keep the activity mounted underneath Mama until a grown-up chooses recovery.
function showBlockedBreak(screen, app) {
  if (blockedBreak) return;
  const host = document.createElement('section');
  host.className = 'screen';
  Object.assign(host.style, { position: 'fixed', inset: '0', zIndex: '200' });
  blockedBreak = host;
  document.body.append(host);
  const close = () => { mamaBreak.unmount(); host.remove(); blockedBreak = null; app.inert = false; };
  const adultControls = () => {
    let panel = host.querySelector('[data-save-recovery]');
    if (panel) { panel.querySelector('button')?.focus(); return; }
    panel = document.createElement('div'); panel.dataset.saveRecovery = '';
    const note = document.createElement('p');
    note.textContent = 'The last part could not be saved. It is still open underneath Mama. Retry saving, or start another play session to keep editing it. Closing this page may lose the unsaved part.';
    const retry = document.createElement('button'), restart = document.createElement('button');
    retry.type = restart.type = 'button'; retry.textContent = 'Retry saving and finish the break'; restart.textContent = 'Start another play session';
    for (const button of [retry, restart]) Object.assign(button.style, { minHeight: '44px', margin: '4px', padding: '8px 12px' });
    retry.addEventListener('click', async () => {
      retry.disabled = restart.disabled = true;
      try {
        if (!(await keepBeforeRest(screen))) { note.textContent = 'The last part still cannot save. It remains open underneath Mama.'; return; }
        close(); void router.go('mama-break', { sessionEnd: true }, { dir: 'up', checkpointDone: screen });
      } catch { note.textContent = 'Saving did not finish. Your work is still open.'; }
      finally { retry.disabled = restart.disabled = false; }
    });
    restart.addEventListener('click', () => { close(); session.startNewSession(); });
    panel.append(note, retry, restart); host.querySelector('.mama-break__body').append(panel); retry.focus();
  };
  mamaBreak.mount(host, { sessionEnd: true, onAdultBack: adultControls });
  host.querySelector('.mama-break__status').textContent = 'Your work is still open. A grown-up can help with saving.';
}

async function boot() {
  installViewport();
  if (!await (temporaryDemo ? db.acquireWritableSession() : claimTurn())) throw Object.assign(new Error('Saved world is already open'), { code: 'saved-world-busy' });
  if (!temporaryDemo) turnsStop = answerTurns(db.WRITER_LOCK, giveUpTurn);
  await Promise.all([settings.load(), progress.load(), art.load()]);
  // Her saves did not open. That is nearly always over after a reload, so use those up before
  // she lands in an empty game that keeps nothing.
  if (!temporaryDemo && db.status().isolated && startsLeft()) throw Object.assign(new Error('Saved play did not open'), { code: 'storage-closed' });
  await loadNextHome();
  await startHush();
  if (temporaryDemo) await settings.set({ sessionMinutes: 0 });
  // A quiet preview link is safe to open while someone else is working nearby.
  if (new URLSearchParams(window.location.search).get('muted') === '1') {
    await settings.set({ muted: true });
    const previewURL = new URL(window.location.href);
    previewURL.searchParams.delete('muted');
    window.history.replaceState(window.history.state, '', previewURL.href);
  }
  applySettings();
  sessionStarted = session.restore();
  for (const type of ['pointerdown', 'touchend', 'keydown']) {
    window.addEventListener(type, unlockAudio, { capture: true, passive: true });
  }
  router.init(document.getElementById('app'));
  for (const screen of [welcome, map, nextHome, musicRoom, baHouse, bridgeStory, baRoof, rangoli, nextClinic, nextParty, moonpath, riverlight, doctor, garden, meadow, bridge, studio, stories, discovery, treehouse, playStage, picnic, shop, buildLab, waterGarden, picturePost, toyWorkshop, rollingRun, townTracks, riverRun, musicBand, animalFriends, booHollow, grandma, cornerShop, toyTill, drawRoom, wordsRoom, drawAlong, caterpillar, fireRescue, kitten, storyRoom, dayBook, catMystery, mamaBreak, parent]) { if (!temporaryDemo || screen !== parent) router.register(screen); }
  if (!temporaryDemo) for (const type of ['pointerdown', 'click']) {
    document.getElementById('parent-entry')?.addEventListener(type, () => void parent.preload(), { passive: true });
  }
  new Particles(document.getElementById('fx'));
  bus.on('settings:changed', applySettings);
  bus.on('screen:enter', updateChrome);
  bus.on('back', () => router.back());
  bus.on('session:calm', () => music.layer('calm'));
  watchLastTouch();
  bus.on('session:waiting', () => { dueAt ||= performance.now(); queueSessionCheck(); });
  bus.on('session:end', () => { dueAt ||= performance.now(); recapDue = true; queueSessionCheck(); });
  bus.on('session:reset', () => {
    sessionStarted = true;
    recapDue = false;
    clearTimeout(checkTimer); checkTimer = 0; dueAt = 0;
    music.layer('map');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    // Left open overnight, a break and all: in the morning she may play.
    if (session.startAfresh() && router.current() === 'mama-break') void router.go('map');
    startIfPlaying(); session.tick(); queueSessionCheck();
  });
  bus.on('stroke:start', () => { session.setBusy(true); queueSessionCheck(); });
  // Her first line anywhere ends the title page at every opening. The old rooms' guide does
  // this for itself, but it stays out of the new rooms.
  bus.on('stroke:end', info => { if (!info?.cancelled && !progress.get().firstRunDone) void progress.markFirstRun(); });
  for (const name of ['stroke:end', 'trace:result', 'journey:play', 'activity:idle']) bus.on(name, queueSessionCheck);
  // Keep the exact activity resume data while the parent-controlled break is up.
  const locked = session.isBreakLocked();
  const showWelcome = new URL(window.location.href).searchParams.get('welcome') === '1';
  // Do not consume her checkpoint until its room can be opened. A blocked
  // checkpoint itself is protected by db, so it need not block the home page.
  const raw = locked ? null : await resume.peek().catch(() => null);
  const available = ['map', ...openRooms()].filter(id => router.registered().includes(id));
  const saved = resume.resolve(raw, available);
  const updateReturnedHome = pwa.consumeUpdateReturn() || takeAsked();
  const launchURL = new URL(window.location.href);
  const requestedWord = wordInfo(launchURL.searchParams.get('write'));
  if (launchURL.searchParams.has('write')) {
    launchURL.searchParams.delete('write');
    window.history.replaceState(window.history.state, '', launchURL.href);
  }
  if (locked) {
    await router.go('mama-break', { sessionEnd: true });
  } else if (updateReturnedHome) {
    await router.go('map');
  } else if (showWelcome) {
    await router.go('welcome');
  } else if (launchURL.hash === '#stowaway') {
    await router.go('map');
  } else if (requestedWord && (available.includes('meadow') || (nextHomeOn() && available.includes('words-room')))) {
    // The same link, in whichever Valley is home: the new word room or the old one.
    await router.go(nextHomeOn() && available.includes('words-room') ? 'words-room' : 'meadow', { word: requestedWord.word, mode: settings.get().learningLevel || 'explore' });
  } else if (raw && available.includes(saved.screen)) {
    await router.go(saved.screen, { ...(saved.params || {}), strokes: saved.strokes || [] }, { restoreSnapshot: saved });
  } else {
    await router.go(progress.get().firstRunDone ? 'map' : 'welcome');
  }
  // The first usable scene wins the network. Service-worker installation can
  // cache the full offline game after that scene is decoded and mounted.
  void pwa.init({ initialScreen: router.current() });
  watchIpadCorner();
  mountFullscreenControl();
  // The hand that holds the Crayon must not press things, in any room. Rooms with paper bring
  // this along; it is not needed to start, so it does not make her wait.
  void import('./engine/hands.js').then(({ guardHands }) => guardHands()).catch(() => {});
  // Fetch the open activities' code quietly once the first scene is up, so the
  // first tap from home does not wait (work order item 10).
  setTimeout(() => {
    const open = new Set(openRooms());
    const later = () => void preloadScreens(LAZY_ACTIVITIES.filter(screen => open.has(screen.id)));
    if (typeof requestIdleCallback === 'function') requestIdleCallback(later, { timeout: 4000 }); else later();
  }, 1500);
  if (router.current() === 'welcome') art.warmRoute('map');
  if (nextHomeOn()) void nextHome.preload();
  if (!db.hasWriteAccess()) throw Object.assign(new Error('Saved-world ownership ended during startup'), { code: 'saved-world-busy' });
  window.dispatchEvent(new Event('valley:ready'));
  // Ask Safari to keep her saves past its seven-day erase, now that her first
  // scene is up (and again on her first tap). Silent on refusal or no API.
  try {
    startStoragePersist({ storage: navigator.storage, target: window,
      save: record => db.put('kv', STORAGE_PERSIST_KEY, record) });
  } catch { /* storage protection is best effort */ }
  const cover = document.getElementById('boot-cover');
  cover?.classList.add('is-ready');
  playInvitation = mountPlayInvitation({ screen: router.current(), onClose: () => {
    playInvitation = null; startIfPlaying(); bus.emit('play:ready'); queueSessionCheck();
  } });
  entryReady = true; startIfPlaying();
  if (!playInvitation) bus.emit('play:ready');
  setTimeout(() => { if (db.hasWriteAccess()) cover?.remove(); }, 200);
}

boot().catch(error => {
  console.error('[app] boot', error);
  // The code lets the loader tell "open in another tab" (not a failure) from a real one.
  window.dispatchEvent(new CustomEvent('valley:boot-failed', { detail: { code: error?.code || '' } }));
  if (error?.code === 'saved-world-busy') { showWorldInUse(); return; }
  if (document.getElementById('boot-recovery')) return;
  const cover = document.getElementById('boot-cover');
  if (!cover) return;
  cover.replaceChildren();
  const message = document.createElement('p');
  message.textContent = 'Our valley needs another moment.';
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.style.cssText = 'box-sizing:border-box;width:auto;max-width:100%;height:auto;min-height:56px;padding:14px 24px;border:3px solid #655044;border-radius:24px;background:#ffdfaa;color:#49382f;font:700 20px/1.3 system-ui;white-space:normal;overflow-wrap:anywhere;cursor:pointer';
  retry.textContent = 'Try again';
  retry.addEventListener('click', () => window.location.reload());
  cover.append(message, retry);
});
