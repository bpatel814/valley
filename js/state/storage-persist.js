// storage-persist.js - ask the browser to keep her saves (round 6, Dec 9 2026).
//
// Plain iPad Safari erases every script-writable store of a site, IndexedDB and
// the offline cache included, after seven days of Safari use with no interaction
// on that site (webkit.org/blog/10218). Persistent origins are skipped, and
// WebKit grants navigator.storage.persist() by its own heuristics, such as the
// site being a Home Screen app (webkit.org/blog/14403).
//
// So: ask once per load after the first scene is up, and once more on her first
// tap if the answer was not yet yes (a user gesture can change the answer).
// A missing API, a refusal or a rejection changes nothing on screen and throws
// nothing. The last answer is kept under STORAGE_PERSIST_KEY for Grown-ups.
//
// The key describes this device, not her play, so it is NOT in BACKUP_KV_KEYS:
// restoring a backup onto another iPad must not claim that iPad is protected.

export const STORAGE_PERSIST_KEY = 'valley:storage-persist:v1';

function errorName(error) {
  return String(error?.name || error?.message || error || 'error').slice(0, 80);
}

/** One guarded ask. Resolves to a small plain record; never rejects. */
export async function askPersist(storage, { trigger = 'load', now = Date.now } = {}) {
  const record = { at: now(), trigger, api: false, granted: null, persisted: null, error: null };
  let persist = null, persisted = null;
  try {
    persist = typeof storage?.persist === 'function' ? storage.persist : null;
    persisted = typeof storage?.persisted === 'function' ? storage.persisted : null;
  } catch (error) { record.error = errorName(error); return record; }
  record.api = !!persist;
  if (persist) {
    try { record.granted = (await persist.call(storage)) === true; }
    catch (error) { record.granted = false; record.error = errorName(error); }
  }
  if (persisted) {
    try { record.persisted = (await persisted.call(storage)) === true; }
    catch (error) { record.error = record.error || errorName(error); }
  }
  return record;
}

const GESTURES = ['pointerup', 'touchend', 'keydown'];

/**
 * Ask now, and on the first user gesture unless already persisted.
 * `save(record)` stores the answer; its failures are swallowed.
 * Returns { ready, stop } so callers and tests can wait or detach.
 */
export function startStoragePersist({ storage, save = () => {}, target = null, now = Date.now } = {}) {
  let known = null;
  let writes = Promise.resolve();
  const keep = record => {
    known = record;
    writes = writes.then(() => save(record)).catch(() => {});
    return writes.then(() => record);
  };
  const ready = askPersist(storage, { trigger: 'load', now }).then(keep);

  let listening = false;
  const stop = () => {
    if (!listening) return;
    listening = false;
    for (const type of GESTURES) {
      try { target.removeEventListener(type, onGesture, true); } catch { /* ignore */ }
    }
  };
  // Synchronous inside the gesture so the browser still sees her tap.
  function onGesture() {
    stop();
    if (known && (known.persisted === true || known.granted === true || !known.api)) return;
    void askPersist(storage, { trigger: 'first-tap', now }).then(keep);
  }
  if (target && typeof target.addEventListener === 'function') {
    try {
      for (const type of GESTURES) target.addEventListener(type, onGesture, { capture: true, passive: true });
      listening = true;
    } catch { /* ignore */ }
  }
  return { ready, stop, latest: () => known };
}
