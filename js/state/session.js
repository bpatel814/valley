// session.js - how long Rayna has been playing, and when Mama should come for a break.
//
// Two soft moments: the calm music layer two minutes before the end, and the end itself.
// The end only fires between turns: screens call setBusy(true) while a turn is running,
// and a due end waits for setBusy(false). sessionMinutes 0 disables both, forever.

import * as settings from "./settings.js";
import { emit } from "../world/bus.js";
import { savedWorldStorageKey, temporaryDemo } from './saved-world.js';
import { hasWriteAccess } from './db.js';

const CALM_LEAD_MS = 120000; // the calm layer starts two minutes before the end
export const TIMER_STORAGE_KEY = savedWorldStorageKey("raynas-valley:session-timer:v1");
/** When she was last here and playing. Its own key: the clock's own save keeps its shape. */
export const LAST_PLAYED_KEY = savedWorldStorageKey("raynas-valley:last-played:v1");

let nowFn = () => Date.now();
let startedAt = 0;
let ticker = null;
let calmFired = false;
let endFired = false;
let endPending = false;
let busy = false;
let breakLocked = false;
let played = 0;                // the last moment she was here and playing
let playedSaved = 0;

/** Live binding: true between turns. `import * as session` and the default object agree. */
export let idle = true;

/** Tests inject a fake clock. Pass nothing to go back to the wall clock. */
export function setNow(fn) { nowFn = typeof fn === "function" ? fn : () => Date.now(); }

export function now() { return nowFn(); }

function minutes() {
  return settings.playMinutes(settings.get());
}

function storage() {
  if (temporaryDemo) return null;
  try { return globalThis.localStorage; } catch (_) { return null; }
}

// A browser may accept the game database yet refuse a localStorage
// write. Keep just this world's clock through a refresh in the same tab.
// If another window has since saved a different clock, that one wins.
const tabKey = key => savedWorldStorageKey(key === TIMER_STORAGE_KEY ? 'rv:tab-clock:v1' : 'rv:tab-played:v1');
function readClock(key) {
  if (temporaryDemo) return null;
  let raw = null;
  try { raw = storage()?.getItem(key) ?? null; } catch { /* unavailable */ }
  try {
    const entry = JSON.parse(globalThis.sessionStorage?.getItem(tabKey(key)) || 'null');
    if (entry && (entry.previous === raw || raw === null)) return entry.value;
  } catch { /* tab storage also unavailable */ }
  return raw;
}
function writeClock(key, value) {
  if (temporaryDemo) return;
  const store = storage(), tab = tabKey(key);
  try {
    if (store) {
      store.setItem(key, value);
      try { globalThis.sessionStorage?.removeItem(tab); } catch { /* nothing to clear */ }
      return;
    }
  } catch { /* quota or disabled storage */ }
  let previous = null;
  try { previous = store?.getItem(key) ?? null; } catch { /* unavailable */ }
  try { globalThis.sessionStorage?.setItem(tab, JSON.stringify({ previous, value })); }
  catch { /* the current sitting still has its in-memory clock */ }
}
function persist(manual = false) {
  if (!hasWriteAccess()) return;
  writeClock(TIMER_STORAGE_KEY, JSON.stringify({ startedAt, breakLocked, ...(manual ? { manual: true } : {}) }));
}
function here(now = false) {
  played = nowFn(); if (!now && played - playedSaved < 15000 && played >= playedSaved) return;
  playedSaved = played; if (!hasWriteAccess()) return;
  writeClock(LAST_PLAYED_KEY, String(played));
}

function beginTicker(opts) {
  stopTicker();
  if ((!opts || opts.ticker !== false) && typeof setInterval === "function") {
    ticker = setInterval(tick, 1000);
    if (ticker && typeof ticker.unref === "function") ticker.unref();
  }
}

// Her day turns over while she sleeps, not at midnight: a break that began late one evening is
// still a break a few minutes later, and in the morning it is over.
const DAY_TURNS_MS = 4 * 60 * 60 * 1000;
const playDay = (at) => today(at - DAY_TURNS_MS);

// An hour without playing is a break, whatever she did instead. It is counted from the last moment
// she played, so looking in on a break that is still running does not make it any longer.
export const RESTED_MS = 60 * 60 * 1000;

/** Is this clock's sitting over: a new day, or an hour away? Then neither its minutes nor its
 * break count any more. */
export function isOver(at = startedAt, last = played) {
  return at > 0 && (playDay(at) !== playDay(nowFn()) || last > 0 && nowFn() - last >= RESTED_MS);
}

/** She is back after a night or a long while: a clean clock. True when it did that. */
export function startAfresh(opts) {
  if (!isOver()) return false;
  start(opts);
  return true;
}

/** Recover this sitting's saved clock, including an elapsed or already-entered break. */
export function restore(opts) {
  stopTicker();
  startedAt = 0;
  calmFired = false;
  endFired = false;
  endPending = false;
  breakLocked = false;
  busy = false;
  idle = true;
  let saved;
  try { saved = JSON.parse(readClock(TIMER_STORAGE_KEY) ?? "null"); } catch (_) { return false; }
  const current = nowFn();
  if (!saved || !Number.isSafeInteger(saved.startedAt) || saved.startedAt <= 0 ||
      saved.startedAt > current || typeof saved.breakLocked !== "boolean") return false;
  let last = 0; try { last = Number(readClock(LAST_PLAYED_KEY)) || 0; } catch (_) { /* not known */ }
  if (last > current || last < saved.startedAt) last = 0;
  if (isOver(saved.startedAt, last)) return false; // yesterday's, or long ago: she starts from nothing
  startedAt = saved.startedAt; played = last;
  // A retired default timer cannot keep a family stuck on yesterday's screen.
  // Preserve breaks a parent explicitly starts, even with the play clock off.
  const enabled = minutes() > 0;
  breakLocked = (saved.breakLocked && (enabled || saved.manual === true)) || (enabled && endDue());
  if (saved.breakLocked && !breakLocked) persist();
  if (breakLocked) {
    endFired = true;
    if (!saved.breakLocked) persist();
  } else beginTicker(opts);
  return true;
}

/** Begin (or restart) the session clock. `{ticker:false}` for tests. */
export function start(opts) {
  startedAt = nowFn();
  calmFired = false;
  endFired = false;
  endPending = false;
  busy = false;
  idle = true;
  breakLocked = false;
  beginTicker(opts);
  persist(); here(true);
  emit("session:reset", { startedAt });
  return startedAt;
}

export function stopTicker() {
  if (ticker) { clearInterval(ticker); ticker = null; }
}

/** Fresh clock for a new session (parent corner, or after Mama's break). */
export function reset(opts) { return start(opts); }

/** Explicit name for the clean-session boundary used after the family recap screen. */
export function startNewSession(opts) { return start(opts); }

/** Hold the timed Mama break until an adult explicitly starts a new session. */
export function lockForBreak({ manual = false } = {}) {
  if (!startedAt) startedAt = nowFn();
  breakLocked = true;
  endPending = false;
  endFired = true;
  stopTicker();
  persist(manual); here(true);
}

export function isBreakLocked() { return breakLocked; }

export function startedAtMs() { return startedAt; }

export function elapsedMs() { return startedAt ? Math.max(0, nowFn() - startedAt) : 0; }

export function sessionMinutes() { return minutes(); }

export function remainingMs() {
  const m = minutes();
  if (!m) return Infinity;
  return Math.max(0, m * 60000 - elapsedMs());
}

export function calmDue() {
  const m = minutes();
  if (!m || !startedAt) return false;
  return elapsedMs() >= m * 60000 - CALM_LEAD_MS;
}

export function endDue() {
  const m = minutes();
  if (!m || !startedAt) return false;
  return elapsedMs() >= m * 60000;
}

/** Screens set this true while a turn is running, false the moment it finishes. */
export function setBusy(v) {
  busy = !!v;
  idle = !busy;
  if (!busy && !breakLocked && startAfresh()) return busy;
  if (!busy && endPending && !endFired && !breakLocked && endDue()) {
    endPending = false;
    endFired = true;
    emit("session:end", { elapsedMs: elapsedMs() });
  } else if (!busy && !endDue()) {
    endPending = false;
  }
  return busy;
}

export function isIdle() { return !busy; }

export function isEndPending() { return endPending && !endFired && !breakLocked && endDue(); }

/** One second of wall time. Exported so tests can step a fake clock by hand. */
export function tick() {
  if (!startedAt || breakLocked || globalThis.document?.hidden) return;
  if (isOver()) { if (!busy) startAfresh(); return; } // in the middle of a turn: as soon as it is done
  here();
  if (!calmFired && calmDue()) {
    calmFired = true;
    emit("session:calm", { elapsedMs: elapsedMs() });
  }
  if (!endFired && endDue()) {
    if (busy) {
      // A room may end its animation without emitting a stroke event. Ask the
      // screen again even when it was busy the last time we looked.
      if (!endPending) { endPending = true; emit("session:waiting", {}); }
    }
    else { endFired = true; emit("session:end", { elapsedMs: elapsedMs() }); }
  }
}

/** Local calendar day, YYYY-MM-DD (never UTC: bedtime is local). */
export function today(at) {
  const d = new Date(typeof at === "number" ? at : nowFn());
  const pad = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}

// ---- The sound button on the screen is for this visit -----------------------------
// One stray tap used to silence every word and every sound for good, and alone she had no
// way to know why nobody spoke to her any more. What she turns off comes back when the game
// is next opened, or when it has lain untouched for half an hour. "Sound off" in Grown-ups
// is a grown-up's choice and stays until a grown-up changes it.
export const AWAY_MS = 30 * 60 * 1000;
const VISIT = 'rv:visit';

/** Is this the first page of a new visit? A reload or an update is still the same one. */
export function newVisit(store = globalThis.sessionStorage) {
  try { if (store.getItem(VISIT)) return false; store.setItem(VISIT, '1'); return true; } catch { return false; }
}
const wake = () => settings.get().hush ? settings.set({ muted: false, hush: false }) : null;

/** Call once the saved settings are in, before anything makes a sound. */
export async function startHush({ doc = globalThis.document, now = Date.now, store } = {}) {
  if (newVisit(store)) await wake();
  let left = 0;
  doc?.addEventListener?.('visibilitychange', () => {
    if (doc.hidden) { left = now(); return; }
    if (left && now() - left >= AWAY_MS) void wake();
    left = 0;
  });
}

export const session = {
  start, reset, startNewSession, restore, lockForBreak, isBreakLocked,
  stopTicker, elapsedMs, calmDue, endDue, today, TIMER_STORAGE_KEY,
  setBusy, isIdle, isEndPending, tick,
  setNow, now, remainingMs, sessionMinutes, startedAtMs, isOver, startAfresh, LAST_PLAYED_KEY,
};
Object.defineProperty(session, "idle", { get: () => !busy, enumerable: true });
export default session;
