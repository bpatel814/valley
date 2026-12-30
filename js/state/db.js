// db.js - the only place IndexedDB is touched.
//
// Database `rainbow-valley` v1, three plain stores (no keyPath, key passed explicitly):
//   kv       small documents: 'progress', 'settings', 'resume'
//   gallery  finished drawings: `${day}_${id}_${ts}` -> {id, day, png, strokes, at}
//   voices   family recordings: `${speaker}/${key}` -> Blob
//
// Every write lands immediately (no debounce, no coalescing): a toddler kills the tab
// mid-stroke and nothing may be lost. If IndexedDB is missing (node tests) or refuses to
// open (private mode), we fall back to an in-memory Map, log one line, and never throw.

import { savedWorld, temporaryDemo } from './saved-world.js';
import { emit } from '../world/bus.js';

const DB_NAME = savedWorld.database;
const DB_VERSION = 1;
export const STORES = ["kv", "gallery", "voices"];

let connection = null;      // live IDBDatabase
let opening = null;         // in-flight open promise
let previouslyOpen = false, lost = false;
let memoryMode = false;     // true once we give up on IndexedDB
// An unavailable database and a quota error are different. Only a session that
// could see the originals can ever replay its temporary work into that database.
let isolated = false;
const refused = new Map(); // this page and saved world only, keyed by store and row
const reading = new Map();
let writerTurn = 0;
let barrier = null;         // the last clear, restore, reset or retry still on its way
const flying = new Set();   // every change still on its way
const rowTails = new Map(); // and the last one to each row
const rowId = (store, key) => store + '\n' + key;
const versions = new Map();
const storeVersions = new Map();
let serial = 0;
// The generation belongs to a particular saved row. It changes only after a
// successful replacement, never for an ordinary stroke or an aborted restore.
export function rowVersion(store, key) { return versions.get(store)?.get(key) ?? storeVersions.get(store) ?? 0; }
export function rowTemporary(store, key) { return memory.get(store)?.has(key) === true; }
function replaced(store, key) {
  refused.get(store)?.delete(key);
  storeMap(versions, store).set(key, ++serial);
}
function clearedRows(store) {
  refused.delete(store);
  versions.delete(store);
  storeVersions.set(store, ++serial);
}
function checkTurn(turn) {
  if (turn !== writerTurn || (writerGuard && !writerOwned)) throw writerError();
}
// A retry must inspect the overlay *after* earlier writes have settled. Checking
// a revision at transaction completion is too late to prevent a stale replay.
//
// Saves to different rows go out side by side, as they always have: she may close the game right
// after she finishes something, and a save still waiting in line here never reaches the iPad.
// One row keeps its order. A clear, a restore, a reset or a retry has the line to itself.
function mutate(operation, row = null) {
  const turn = writerTurn, before = row === null ? [...flying] : [barrier, rowTails.get(row)].filter(Boolean);
  const promise = Promise.all(before).then(() => {
    checkTurn(turn);
    return operation(turn);
  });
  const done = promise.then(() => {}, () => {}).then(() => {
    flying.delete(done);
    if (barrier === done) barrier = null;
    if (row !== null && rowTails.get(row) === done) rowTails.delete(row);
  });
  flying.add(done);
  if (row === null) barrier = done; else rowTails.set(row, done);
  return promise;
}
/** Everything asked for so far has reached the iPad, or failed. */
export const settled = () => Promise.all([...flying]).then(() => {});
function storeMap(map, store) {
  if (!map.has(store)) map.set(store, new Map());
  return map.get(store);
}
export function readLocked(store, key) { return refused.get(store)?.has(key) === true; }
function readError() {
  return Object.assign(new Error('Close and reopen the game to keep saving.'), { code: 'saved-read-failed' });
}
let toldTheConsole = false;
let lastFailure = null;
const memory = new Map();   // store name -> Map(key -> value)
// An overlay retains unsaved writes while reads can still reach existing IDB
// records after a quota failure. Never replace the visible library with an
// empty memory store simply because one new creation could not be written.
const removed = new Map();
const cleared = new Set();
const revisions = new Map();
// Keep DB version 1 for v7 rollback. This private kv row is never exported.
export const WRITER_LEASE_KEY = 'valley:writer-lease:v8';
const LEASE_MS = 30000;
let writerGuard = null;
let writerOwned = true;
let leaseUntil = 0;
let leaseTicker = null;
let releaseLock = null;
let releasePolite = null;
let releaseChecked = null;
let requestId = null;
export const WRITER_LOCK = `rayna-valley:${DB_NAME}:writer`;
// Held beside the writer lock by versions that answer when asked for their turn. An older copy
// cannot answer, so nobody waits for it.
const POLITE_LOCK = `rayna-valley:${DB_NAME}:polite`;
const COMMIT_LOCK = WRITER_LOCK + ':commit';
const CHECKED_LOCK = WRITER_LOCK + ':checked';
let submitting;
// A busy or suspended page may still think it owns a stolen lock until its
// rejection callback runs. Ask the lock manager which client owns it now.
// Serialize the check and write together, so even a takeover during this
// transaction cannot commit its newer work before the old one finishes.
// Saves made together share one answer, so the last of them goes out as soon as the first.
let joining = null;
async function withWriteTurn(turn, work) {
  checkTurn(turn);
  if (writerGuard !== 'lock') return work();
  const batch = joining || askOnce();
  return new Promise((resolve, reject) => { batch.push({ turn, work, resolve, reject }); });
}
function askOnce() {
  const manager = globalThis.navigator.locks, batch = joining = [];
  const asking = submitting = manager.request(COMMIT_LOCK, { mode: 'exclusive' }, async () => {
    let held;
    try { ({ held } = await manager.query()); }
    catch { throw writerError(); }
    const client = held.find(item => item.name === COMMIT_LOCK)?.clientId;
    if (!client || ![WRITER_LOCK, CHECKED_LOCK].every(name =>
      held.some(item => item.name === name && item.clientId === client))) throw lostWriter();
    joining = null; // whoever comes now asks again
    // IDB orders overlapping transactions at creation time. Do not hold a
    // document lock waiting for another tab's pending transaction to finish.
    for (const job of batch) { try { checkTurn(job.turn); job.resolve(job.work()); } catch (error) { job.reject(error); } }
  }).catch(error => {
    if (joining === batch) joining = null;
    for (const job of batch) job.reject(error);
  }).finally(() => { if (submitting === asking) submitting = null; });
  return batch;
}
const writerToken = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}-${Math.random()}`;

function writerError() {
  return Object.assign(new Error(`${savedWorld.label} is open in another tab. Close the other tab, then reopen this one. Your saved play was kept.`), { code: 'saved-world-busy' });
}
function releaseWebLocks() {
  requestId = null;
  releasePolite?.(); releasePolite = null;
  releaseChecked?.(); releaseChecked = null;
  releaseLock?.(); releaseLock = null;
}
function lostWriter() {
  const wasOwned = writerOwned;
  if (wasOwned) writerTurn++;
  writerOwned = false;
  releaseWebLocks();
  if (leaseTicker) { clearInterval(leaseTicker); leaseTicker = null; }
  if (wasOwned) emit('saved-world:blocked', { world: savedWorld.id });
  return writerError();
}
export function writerGuardKind() { return writerGuard; }
export function hasWriteAccess() {
  return !writerGuard || (writerOwned && (writerGuard !== 'lease' || Date.now() < leaseUntil));
}
function changed(store) { revisions.set(store, (revisions.get(store) || 0) + 1); }
function removedKeys(store) { if (!removed.has(store)) removed.set(store, new Set()); return removed.get(store); }
function recovered() {
  if (!isolated && connection && !cleared.size && [...memory.values()].every(m => !m.size) && [...removed.values()].every(s => !s.size)) {
    memoryMode = false; lastFailure = null;
  }
}

function memStore(store) {
  let m = memory.get(store);
  if (!m) { m = new Map(); memory.set(store, m); }
  return m;
}

function fallback(why, preserveConnection = false) {
  memoryMode = true;
  lastFailure = String(why || "unknown storage failure");
  if (!preserveConnection) connection = null;
  opening = null;
  if (!toldTheConsole) {
    toldTheConsole = true;
    console.info("[db] using in-memory storage (" + why + ")");
  }
}

function hasIDB() {
  try { return globalThis.indexedDB != null; } catch { return false; }
}

/** Open (or reuse) the one shared connection. Resolves to a db or null (memory mode). */
function open(retry = previouslyOpen) {
  if (temporaryDemo || isolated) { memoryMode = true; return Promise.resolve(null); }
  if (connection) return Promise.resolve(connection);
  if (opening) return opening;
  // Retry a transient disconnect once. After a successful open we know there
  // is a library behind this failure. No room can treat it as a fresh start.
  function unavailable(reason) {
    opening = null;
    if (retry) return open(false);
    fallback(reason);
    if (!previouslyOpen) isolated = true;
    else if (!lost) { lost = true; emit('storage:dropped', { why: reason }); }
    return Promise.resolve(null);
  }
  if (!hasIDB()) return unavailable("indexedDB is not available");
  let req;
  try { req = indexedDB.open(DB_NAME, DB_VERSION); }
  catch (e) { return unavailable("open threw: " + (e && e.name)); }

  opening = new Promise((resolve) => {
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
      }
    };
    req.onblocked = () => {
      // Another tab holds an older version open. It will close; we simply wait.
      console.info("[db] waiting for another tab to release the database");
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { try { db.close(); } catch (_) {} if (connection === db) connection = null; };
      // An involuntary close can strand a Safari page. Check immediately
      // instead of waiting for another stroke. Ignore an older connection.
      db.onclose = () => {
        if (connection !== db) return;
        connection = null;
        // Newer iPads give it back a moment later: write down at once what could not be saved.
        void open().then(back => back && flushTemporaryWrites()).catch(() => {});
      };
      previouslyOpen = true; lost = false;
      connection = db;
      opening = null;
      resolve(db);
    };
    req.onerror = () => {
      resolve(unavailable("open failed: " + (req.error && req.error.name)));
    };
  });
  return opening;
}

/** Run one transaction; on any IndexedDB failure fall back to memory rather than throw. */
function run(store, mode, work, { strict = false } = {}) {
  const turn = writerTurn;
  return open().then(async (db) => {
    if (mode === 'readwrite' && writerGuard && !writerOwned) throw writerError();
    if (!db) {
      if (lost && strict) throw new Error('Saved play is out of reach.');
      // Isolated play never promotes a blank fallback over the inaccessible originals.
      return work(null);
    }
    if (mode === 'readwrite' && writerGuard === 'memory') throw writerError();
    const submit = () => new Promise((resolve, reject) => {
      let tx;
      try {
        tx = db.transaction(mode === 'readwrite' && writerGuard === 'lease' ? [...new Set([store, 'kv'])] : store, mode);
      } catch (e) {
        reject(e);
        return;
      }
      const os = tx.objectStore(store);
      let result, renewedUntil = 0;
      const perform = () => {
        try { result = work(os); return true; }
        catch (e) { try { tx.abort(); } catch (_) {} reject(e); return false; }
      };
      tx.oncomplete = () => { if (renewedUntil) leaseUntil = renewedUntil; resolve(result && result.__box ? result.value : result); };
      tx.onerror = () => reject(tx.error || new Error("Saved-play request failed"));
      tx.onabort = () => reject(tx.error || new Error("aborted"));
      if (mode === 'readwrite' && writerGuard === 'lease') {
        const leases = tx.objectStore('kv');
        const req = leases.get(WRITER_LEASE_KEY);
        req.onsuccess = () => {
          if (req.result?.token !== writerToken) {
            reject(lostWriter()); try { tx.abort(); } catch (_) {} return;
          }
          if (!perform()) return;
          try {
            renewedUntil = Date.now() + LEASE_MS;
            leases.put({ token: writerToken, until: renewedUntil }, WRITER_LEASE_KEY);
          } catch (error) { reject(error); try { tx.abort(); } catch (_) {} }
        };
      } else perform();
    });
    return mode === 'readwrite' ? withWriteTurn(turn, submit) : submit();
  }).catch((e) => {
    if (e?.code === 'saved-world-busy' || strict) throw e;
    fallback("transaction failed: " + (e && (e.name || e.message)), true);
    return work(null);
  });
}

/** Wrap an IDBRequest so the transaction's oncomplete can hand back its result. */
function boxed(req) {
  const box = { __box: true, value: undefined };
  req.onsuccess = () => { box.value = req.result; };
  return box;
}

function read(store, key) {
  if (memStore(store).has(key)) return Promise.resolve(memStore(store).get(key));
  if (cleared.has(store) || removedKeys(store).has(key)) return Promise.resolve(undefined);
  return run(store, "readonly", (os) => {
    if (!os) return memStore(store).get(key);
    return boxed(os.get(key));
  }, { strict: true });
}
// Only a transaction abort is retried. A successful absent row is a new save.
// Keep pending writes behind *both* attempts, including a queued autosave.
const RETRY_MS = 250;
export function getStrict(store, key) {
  if (readLocked(store, key)) return Promise.reject(readError());
  const pending = storeMap(reading, store);
  if (pending.has(key)) return pending.get(key);
  const ahead = [barrier, rowTails.get(rowId(store, key))].filter(Boolean);
  const first = ahead.length ? Promise.all(ahead).then(() => read(store, key)) : read(store, key);
  // The second try waits a moment: the storage may be on its way back, and a row that fails twice
  // stays shut until a refresh.
  const check = first.catch(async () => {
    await new Promise(done => setTimeout(done, RETRY_MS));
    try { return await read(store, key); }
    catch (error) {
      if (error?.name !== 'InvalidStateError') throw error;
      connection = null; // Safari let go of this one and has not said so yet
      return read(store, key);
    }
  }).catch(() => {
    storeMap(refused, store).set(key, true);
    emit('saved-row:blocked', { store, key });
    throw readError();
  }).finally(() => { if (pending.get(key) === check) pending.delete(key); });
  pending.set(key, check);
  return check;
}
// Optional previews can still disappear independently. A fallback is never writable.
export function get(store, key) { return getStrict(store, key).catch(() => undefined); }

function writeRow(store, key, version, operation) {
  const check = reading.get(store)?.get(key);
  return mutate(async turn => {
    if (check) await check;
    checkTurn(turn);
    if (readLocked(store, key)) throw readError();
    if (version !== rowVersion(store, key)) return false;
    return operation();
  }, rowId(store, key));
}
export function put(store, key, val, version = rowVersion(store, key)) {
  return writeRow(store, key, version, () => putNow(store, key, val));
}
function putNow(store, key, val) {
  changed(store);
  let persistent = false;
  return run(store, "readwrite", (os) => {
    persistent = !!os;
    if (!os || cleared.has(store)) {
      persistent = false;
      removedKeys(store).delete(key); memStore(store).set(key, val); return val;
    }
    os.put(val, key);
    return val;
  }).then(result => { if (persistent) { memStore(store).delete(key); removedKeys(store).delete(key); recovered(); } return result; });
}

export function del(store, key) {
  return writeRow(store, key, rowVersion(store, key), () => deleteNow(store, key));
}
function deleteNow(store, key) {
  changed(store);
  let persistent = false;
  return run(store, "readwrite", (os) => {
    persistent = !!os;
    if (!os) { memStore(store).delete(key); removedKeys(store).add(key); return true; }
    os.delete(key);
    return true;
  }).then(result => { if (persistent) { memStore(store).delete(key); removedKeys(store).delete(key); recovered(); } return result; });
}

/** All values in a store. */
export function all(store) {
  return entries(store).then(rows => rows.map(([, value]) => value));
}

/** All keys in a store. */
function listKeys(store, strict = false) {
  return run(store, "readonly", (os) => {
    if (!os) return [];
    return boxed(os.getAllKeys());
  }, { strict }).then(base => {
    const out = new Set(cleared.has(store) ? [] : base);
    for (const key of removedKeys(store)) out.delete(key);
    for (const key of memStore(store).keys()) out.add(key);
    return [...out].filter(key => store !== 'kv' || key !== WRITER_LEASE_KEY);
  });
}
export function keys(store) { return listKeys(store); }
export function keysStrict(store) { return listKeys(store, true); }

export function clear(store) {
  const checks = [...(reading.get(store)?.values() || [])];
  return mutate(async turn => {
    if (checks.length) await Promise.allSettled(checks);
    checkTurn(turn);
    return clearNow(store);
  });
}
function clearNow(store) {
  changed(store);
  let persistent = false;
  return run(store, "readwrite", (os) => {
    persistent = !!os;
    if (!os) { memStore(store).clear(); removedKeys(store).clear(); cleared.add(store); return true; }
    os.clear();
    return true;
  }).then(result => {
    if (persistent) { memStore(store).clear(); removedKeys(store).clear(); cleared.delete(store); recovered(); }
    clearedRows(store);
    return result;
  });
}

/** Key/value pairs from one transaction, preserving the pairing. */
function enumerate(store, strict = false) {
  return run(store, "readonly", (os) => {
    if (!os) return [];
    const box = { __box: true, value: [] };
    const req = os.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return;
      box.value.push([cursor.key, cursor.value]);
      cursor.continue();
    };
    return box;
  }, { strict }).then(base => {
    const out = new Map(cleared.has(store) ? [] : base);
    for (const key of removedKeys(store)) out.delete(key);
    for (const [key, value] of memStore(store)) out.set(key, value);
    return [...out].filter(([key]) => store !== 'kv' || key !== WRITER_LEASE_KEY);
  });
}
export function entries(store) { return enumerate(store); }
export function entriesStrict(store) { return enumerate(store, true); }

/** True when we are running off the in-memory Map (tests, private mode). */
export function isMemory() { return temporaryDemo || memoryMode || !hasIDB(); }

/** Small truthful status object for the adult screen and diagnostics. */
export function status() {
  return {
    mode: isMemory() ? "memory" : "indexeddb",
    persistent: !isMemory(),
    reason: lastFailure,
    world: savedWorld.id,
    writable: hasWriteAccess(),
    isolated,
    lost,
    blockedReads: [...refused.values()].reduce((sum, keys) => sum + keys.size, 0),
  };
}

async function claimLease({ renew = false } = {}) {
  const database = await open();
  if (!database) {
    // A storage interruption never converts an existing owner into a new
    // writer. Keep the original token until it can be checked again.
    if (renew || !isolated) throw new Error('Storage is out of reach.');
    writerGuard = 'memory';
    return true;
  }
  return new Promise((resolve, reject) => {
    const tx = database.transaction('kv', 'readwrite');
    const store = tx.objectStore('kv');
    let owned = false, renewedUntil = 0;
    const req = store.get(WRITER_LEASE_KEY);
    req.onsuccess = () => {
      const lease = req.result;
      // A live owner may still be saving a stroke. Even after the polite
      // timeout it keeps its turn until it releases or its lease expires.
      if (renew ? lease?.token !== writerToken : lease?.token !== writerToken && Number(lease?.until) > Date.now()) return;
      renewedUntil = Date.now() + LEASE_MS;
      store.put({ token: writerToken, until: renewedUntil }, WRITER_LEASE_KEY);
      owned = true;
    };
    tx.oncomplete = () => { if (owned) leaseUntil = renewedUntil; resolve(owned); };
    tx.onerror = tx.onabort = () => reject(tx.error || new Error('Writer ownership could not be checked'));
  });
}

function beginLeaseRenewal() {
  if (leaseTicker) return;
  leaseTicker = setInterval(() => {
    void claimLease({ renew: true }).then(owned => { if (!owned) lostWriter(); }).catch(error => {
      // Quota refusal is not evidence of another owner. Preserve temporary ink
      // and the parent's backup controls while continuing to retry ownership.
      fallback('writer lease retry failed: ' + (error?.name || error?.message), true);
    });
  }, LEASE_MS / 3);
  leaseTicker?.unref?.();
}

/** One writable document per saved world. Rayna and Veer may play concurrently.
 * Web Locks remain held while a tab sleeps. Safari 14 uses an atomic IDB lease;
 * every write rechecks its token so a resumed stale tab cannot replace new play.
 * `take`: this is the copy in front. A version without commit checks must
 * yield first. Its busy main thread could otherwise write after a takeover.
 */
export async function acquireWritableSession({ take = false } = {}) {
  if (temporaryDemo) { writerGuard = 'demo'; writerOwned = true; memoryMode = true; return true; }
  if (writerGuard && (writerOwned || !take)) return hasWriteAccess();
  writerOwned = false;
  const locks = globalThis.navigator?.locks;
  if (locks?.request && locks.query) {
    // The older game takes WRITER_LOCK exclusively. Hold it shared for the
    // whole turn, and never steal it, even after a successful query. An old
    // writer could arrive between the query and the request. Only copies that
    // check ownership at commit compete for the second, exclusive lock.
    writerGuard = 'lock';
    const id = requestId = Symbol();
    const hold = (name, options, keep) => new Promise(resolve => {
      locks.request(name, options, lock => {
        if (!lock || requestId !== id) { resolve(false); return; }
        return new Promise(release => { keep(release); resolve(true); });
      }).catch(() => {
        if (requestId === id) lostWriter();
        resolve(false);
      });
    });
    if (take) {
      // Do not even queue a handoff against a known older owner. The
      // shared request below also excludes an owner arriving later.
      try {
        const { held } = await locks.query();
        if (held.some(l => l.name === WRITER_LOCK && l.mode === 'exclusive')) return false;
      } catch { releaseWebLocks(); return false; }
    }
    const shared = await hold(WRITER_LOCK, { ifAvailable: true, mode: 'shared' }, release => { releaseLock = release; });
    if (!shared || requestId !== id) return false;
    const got = await hold(CHECKED_LOCK, take ? { steal: true } : { ifAvailable: true }, release => { releaseChecked = release; });
    if (!got || requestId !== id) { if (requestId === id) releaseWebLocks(); return false; }
    writerOwned = true;
    void hold(POLITE_LOCK, { mode: 'shared' }, release => { releasePolite = release; });
    return true;
  }
  writerGuard = 'lease';
  // No room has opened yet. Retry a failed ownership transaction before
  // reading even one saved row. A definite "in use" is never a retry.
  try { writerOwned = await claimLease().catch(() => claimLease()); }
  catch (error) {
    if (writerTurn || lost) return false;
    // A page without a turn cannot see or later replace an older copy's
    // work. The normal boot retries get a fresh document before play.
    isolated = true;
    close();
    fallback('writer ownership unavailable: ' + (error?.name || error?.message));
    writerGuard = 'memory';
    writerOwned = true;
  }
  if (writerOwned && writerGuard === 'lease') beginLeaseRenewal();
  return writerOwned;
}

/** Would the copy that holds the turn notice losing it? A lease is checked at every write, by
 * every version. A lock is not, so its holder has to say so (POLITE_LOCK). */
export async function holderNotices() {
  if (writerGuard === 'lease') return true;
  try {
    const { held } = await globalThis.navigator.locks.query();
    const holder = held.find(lock => lock.name === WRITER_LOCK);
    return !holder || held.some(lock => lock.name === POLITE_LOCK && lock.clientId === holder.clientId);
  } catch (_) { return false; }
}

export async function releaseWritableSession() {
  if (!writerGuard) return;
  // A new owner can give up its turn in the same tick as the first put.
  // Let that job enter run(), including opening the cold connection. Then
  // wait only for creation of its transaction. Waiting for completion here
  // would deadlock behind a transaction held by the tab asking to play.
  if (flying.size) {
    await Promise.resolve();
    if (opening) await opening.catch(() => {});
    // In lease mode the release is another write in the same database.
    // Enqueue it only after all preceding edits have used their token.
    if (writerGuard === 'lease' && flying.size) await settled();
  }
  if (submitting) await submitting.catch(() => {});
  writerTurn++;
  writerOwned = false;
  releaseWebLocks();
  if (leaseTicker) { clearInterval(leaseTicker); leaseTicker = null; }
  if (writerGuard !== 'lease') return;
  const database = connection || await open().catch(() => null);
  if (!database) return;
  await new Promise(resolve => {
    const tx = database.transaction('kv', 'readwrite'), store = tx.objectStore('kv');
    const req = store.get(WRITER_LEASE_KEY);
    req.onsuccess = () => { if (req.result?.token === writerToken) store.delete(WRITER_LEASE_KEY); };
    tx.oncomplete = tx.onerror = tx.onabort = resolve;
  });
}

/** Consistent multi-store snapshot, including temporary work without private rows. */
export async function snapshot(stores = STORES) {
  if (flying.size) await settled();
  const database = await open();
  // A full replacement made in temporary play could erase all the originals.
  if (!database && !temporaryDemo && (writerGuard || previouslyOpen || hasIDB())) {
    throw new Error('Her saved play cannot be opened right now, so a backup would be nearly empty. Close the game all the way, open it again, then save the backup.');
  }
  const base = Object.fromEntries(stores.map(store => [store, []]));
  if (database) {
    await new Promise((resolve, reject) => {
      const tx = database.transaction(stores, 'readonly');
      for (const store of stores) {
        const req = tx.objectStore(store).openCursor();
        req.onsuccess = () => {
          const cursor = req.result;
          if (!cursor) return;
          base[store].push([cursor.key, cursor.value]); cursor.continue();
        };
      }
      tx.oncomplete = resolve;
      tx.onerror = tx.onabort = () => reject(tx.error || new Error('Saved play could not be read'));
    });
  }
  for (const store of stores) {
    const rows = new Map(cleared.has(store) ? [] : base[store]);
    for (const key of removedKeys(store)) rows.delete(key);
    for (const [key, value] of memStore(store)) rows.set(key, value);
    if (store === 'kv') rows.delete(WRITER_LEASE_KEY);
    base[store] = [...rows];
  }
  return base;
}

/** Commit a validated restore in one transaction. A failed persistent restore
 * leaves all originals and every live cache intact, rather than partially mixing
 * two backups. Ordinary drawing writes still use their recoverable overlay.
 */
export function atomicWrite({ put: puts = [], del: deletes = [], clear: clears = [], update = false } = {}) {
  const stores = [...new Set([...puts.map(([store]) => store), ...deletes.map(([store]) => store), ...clears])];
  const checks = stores.flatMap(store => [...(reading.get(store)?.values() || [])]);
  const prior = update && [...puts, ...deletes].map(([store, key]) => [store, key, rowVersion(store, key)]);
  return mutate(turn => replaceNow({ puts, deletes, clears, stores, checks, turn, prior }));
}
async function replaceNow({ puts, deletes, clears, stores, checks, turn, prior }) {
  if (!stores.length) return status();
  if (stores.some(store => !STORES.includes(store)) || puts.some(([store, key]) => store === 'kv' && key === WRITER_LEASE_KEY) || deletes.some(([store, key]) => store === 'kv' && key === WRITER_LEASE_KEY)) throw new Error('Invalid saved-play transaction');
  if (writerGuard && !writerOwned) throw writerError();
  if (checks.length) await Promise.allSettled(checks);
  checkTurn(turn);
  // A partial edit (today's tally, a pumpkin) depends on the old row. Only an
  // explicit restore or an all-play reset may replace unreadable work.
  if (prior && prior.some(([store, key, v]) => readLocked(store, key) || rowVersion(store, key) !== v)) throw readError();
  const database = await open();
  checkTurn(turn);
  if (database) {
    try {
      if (writerGuard === 'memory') throw writerError();
      checkTurn(turn);
      await withWriteTurn(turn, () => new Promise((resolve, reject) => {
        const names = writerGuard === 'lease' ? [...new Set([...stores, 'kv'])] : stores;
        const tx = database.transaction(names, 'readwrite');
        let refusal = null, renewedUntil = 0;
        const apply = () => {
          try {
            for (const store of clears) tx.objectStore(store).clear();
            for (const [store, key] of deletes) tx.objectStore(store).delete(key);
            for (const [store, key, value] of puts) tx.objectStore(store).put(value, key);
            if (writerGuard === 'lease') {
              renewedUntil = Date.now() + LEASE_MS;
              tx.objectStore('kv').put({ token: writerToken, until: renewedUntil }, WRITER_LEASE_KEY);
            }
          } catch (error) { refusal = error; try { tx.abort(); } catch (_) {} reject(error); }
        };
        tx.oncomplete = () => { if (renewedUntil) leaseUntil = renewedUntil; resolve(); };
        tx.onerror = tx.onabort = () => reject(refusal || tx.error || new Error('Saved-play transaction was aborted'));
        if (writerGuard === 'lease') {
          const req = tx.objectStore('kv').get(WRITER_LEASE_KEY);
          req.onsuccess = () => {
            if (req.result?.token !== writerToken) { refusal = lostWriter(); tx.abort(); return; }
            apply();
          };
        } else apply();
      }));
    } catch (error) {
      if (error?.code === 'saved-world-busy') throw error;
      throw Object.assign(new Error('The backup could not be saved. Existing play was kept. Free some device storage, then try again.'), { code: 'backup-storage', cause: error });
    }
  }
  // No awaited work while changing the temporary overlay: memory restores are
  // atomic too, and persistence continues to be reported truthfully as temporary.
  for (const store of clears) { memStore(store).clear(); removedKeys(store).clear(); if (database) cleared.delete(store); else cleared.add(store); }
  for (const [store, key] of deletes) { memStore(store).delete(key); if (database) removedKeys(store).delete(key); else removedKeys(store).add(key); }
  for (const [store, key, value] of puts) {
    removedKeys(store).delete(key);
    // A prior temporary clear will be replayed before any newer work.
    if (database && !cleared.has(store)) memStore(store).delete(key);
    else memStore(store).set(key, value);
  }
  for (const store of clears) clearedRows(store);
  for (const [store, key] of [...deletes, ...puts]) replaced(store, key);
  stores.forEach(changed);
  recovered();
  return status();
}

/** Retry temporary changes without hiding originals or reloading unsaved work.
 * Each store is replayed atomically, including a failed clear before newer puts.
 * If another action changes it during the retry, leave its overlay for a later
 * retry rather than mistakenly discarding a newer edit.
 */
export function flushTemporaryWrites() { return mutate(replayOverlay); }
async function replayOverlay() {
  if (isolated) return status();
  for (const store of STORES) {
    if (!cleared.has(store) && !removedKeys(store).size && !memStore(store).size) continue;
    if ([...removedKeys(store), ...memStore(store).keys()].some(key => readLocked(store, key))) continue;
    let persistent = false, revision;
    await run(store, "readwrite", os => {
      if (!os) return false;
      persistent = true; revision = revisions.get(store) || 0;
      if (cleared.has(store)) os.clear();
      for (const key of removedKeys(store)) os.delete(key);
      for (const [key, value] of memStore(store)) os.put(value, key);
      return true;
    }).then(result => {
      if (result && persistent && revision === (revisions.get(store) || 0)) {
        cleared.delete(store); removedKeys(store).clear(); memStore(store).clear();
      }
    });
  }
  if (await run("kv", "readonly", os => !!os)) recovered();
  return status();
}

/** Close the shared connection (used by the parent corner before a full reset). */
export function close() {
  if (connection) { try { connection.close(); } catch (_) {} }
  connection = null;
  opening = null;
}

export const db = { get, getStrict, settled, readLocked, rowVersion, rowTemporary, put, del, all, keys, keysStrict, entries, entriesStrict, clear, isMemory, status, flushTemporaryWrites, close, snapshot, atomicWrite, acquireWritableSession, releaseWritableSession, holderNotices, WRITER_LOCK, hasWriteAccess, writerGuardKind, STORES };
export default db;
