// The funny endings page (rayna/endings.html) loads the game's own player, which
// reaches storage through js/state/db.js. That page's import map points db.js here
// instead, so nothing it loads can open, read or write a child's saved play: her
// drawings, progress and the record of the endings she has seen stay untouched.
// Same names as js/state/db.js (tests/endings-gallery.test.js keeps them in step);
// everything lives in memory for the life of the page and is never kept.

export const STORES = ["kv", "gallery", "voices"];
export const WRITER_LEASE_KEY = 'valley:writer-lease:v8';
export const WRITER_LOCK = 'rayna-valley:endings-page:writer';
export async function holderNotices() { return false; }

const memory = new Map(STORES.map(name => [name, new Map()]));
const store = name => { if (!memory.has(name)) memory.set(name, new Map()); return memory.get(name); };

export function writerGuardKind() { return 'demo'; }
export function rowTemporary() { return false; }
export function hasWriteAccess() { return false; }
export function readLocked() { return false; }
export function rowVersion() { return 0; }
export function get(name, key) { return Promise.resolve(store(name).get(key)); }
export function getStrict(name, key) { return get(name, key); }
export function put(name, key, value) { store(name).set(key, value); return Promise.resolve(value); }
export function del(name, key) { store(name).delete(key); return Promise.resolve(true); }
export function all(name) { return Promise.resolve([...store(name).values()]); }
export function keys(name) { return Promise.resolve([...store(name).keys()]); }
export function keysStrict(name) { return keys(name); }
export function clear(name) { store(name).clear(); return Promise.resolve(true); }
export function entries(name) { return Promise.resolve([...store(name).entries()]); }
export function entriesStrict(name) { return entries(name); }
export function isMemory() { return true; }
export function status() { return { mode: "memory", persistent: false, reason: "funny endings page: saves nothing", world: "demo", writable: false }; }
export function flushTemporaryWrites() { return Promise.resolve(status()); }
export function settled() { return Promise.resolve(); }
export function close() {}
export function snapshot(stores = STORES) { return Promise.resolve(Object.fromEntries(stores.map(name => [name, [...store(name).entries()]]))); }
export function atomicWrite() { return Promise.reject(new Error('The funny endings page saves nothing.')); }
export function acquireWritableSession() { return Promise.resolve(false); }
export function releaseWritableSession() { return Promise.resolve(); }

export const db = { get, getStrict, settled, readLocked, rowVersion, rowTemporary, put, del, all, keys, keysStrict, entries, entriesStrict, clear, isMemory, status, flushTemporaryWrites, close, snapshot, atomicWrite, acquireWritableSession, releaseWritableSession, hasWriteAccess, writerGuardKind, STORES };
export default db;
