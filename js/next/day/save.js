// save.js - her books. One for each day she did something, kept as they were that night, so an
// old book never changes when a room lets go of an old drawing. One new key.
import db from '../../state/db.js';
import settings from '../../state/settings.js';
import { today } from '../../state/session.js';
import { cleanRangoli } from '../rangoli/keep.js';
import { cleanMarks } from '../shop/save.js';
import { load, only, things, bookOf, byDay, light, displayBook } from './gather.js';
import { crossing, ROAD_SAVE } from './road.js';

export const DAY_SAVE = 'next:daybooks:v1', MAX_BOOKS = 14;
const DAY = /^\d{4}-\d{2}-\d{2}$/, COLOR = /^#[0-9a-f]{6}$/i, WORD = /^[A-Za-z0-9-]{1,40}$/, whole = (n, top = 99) => Math.max(0, Math.min(top, Math.floor(Number(n)) || 0));
const KINDS = ['birthday', 'doorway', 'glasses', 'rain', 'rocket', 'fire', 'cat', 'shop', 'along', 'way', 'road', 'butterfly', 'kite', 'word', 'picture', 'party', 'rangoli', 'clinic', 'boat', 'ba', 'chase'];
const marks = list => light((Array.isArray(list) ? list : []).map(m => ({ c: COLOR.test(m?.c) ? m.c : '#d7413b', p: (Array.isArray(m?.p) ? m.p : []).filter(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])).map(q => [Math.max(-9000, Math.min(9000, Math.round(q[0]))), Math.max(-9000, Math.min(9000, Math.round(q[1])))]) })).filter(m => m.p.length));
function cleanThing(t) {
  if (!t || !KINDS.includes(t.kind) || !(Number(t.at) > 0)) return null; const out = { kind: t.kind, id: String(t.id).slice(0, 60), at: Number(t.at), silly: whole(t.silly), marks: marks(t.marks) };
  for (const [k, v] of Object.entries(t)) { if (k in out) continue; if (typeof v === 'boolean') out[k] = v; else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v; else if (typeof v === 'string' && (v === '' || WORD.test(v) || (k === 'ref' && v.length < 80))) out[k] = v; else if (k === 'own') out.own = marks(v); else if (k === 'rangoli') out.rangoli = cleanRangoli(v); else if (k === 'claws') out.claws = cleanMarks(v); else if (k === 'used' && Array.isArray(v)) out.used = v.filter(x => typeof x === 'string' && WORD.test(x)).slice(0, 6); }
  if (out.kind === 'road' && !crossing({ stop: out.stop, lap: out.lap, lines: out.marks })) return null;
  return out.kind === 'rangoli' && !out.rangoli ? null : out;
}
export function restoredBooks(raw) {
  const books = (Array.isArray(raw?.books) ? raw.books : []).map(b => { const pages = (Array.isArray(b?.pages) ? b.pages : []).map(cleanThing).filter(Boolean).slice(0, 6); return DAY.test(b?.day) && pages.length ? { day: b.day, pages, name: cleanThing(b.name), silly: Math.min(pages.length - 1, whole(b.silly)), read: whole(b.read, 1e6) } : null; }).filter(Boolean);
  return { v: 1, books: books.sort((a, b) => a.day < b.day ? -1 : 1).slice(-MAX_BOOKS) };
}
/**
 * Pure. The shelf after tonight. Today's book is made again from everything so far, with
 * whatever it already had; a day that has no book yet gets one; older books stay as they are.
 */
export function shelve(shelf, list, now = Date.now()) {
  const day = today(now), books = shelf.books.map(b => ({ ...b }));
  for (const [d, made] of byDay(list)) {
    if (d > day) continue; const had = books.find(b => b.day === d); if (had && d !== day) continue;
    const seen = new Set(made.map(t => t.kind + t.id)), all = [...made, ...[...(had?.pages || []), had?.name].filter(t => t && !seen.has(t.kind + t.id))].sort((a, b) => a.at - b.at), book = bookOf(all, undefined, books.filter(b => b.day < d).sort((a, b) => a.day < b.day ? 1 : -1)[0]?.pages); if (!book) continue;
    if (had) Object.assign(had, book); else books.push({ day: d, ...book, read: 0 });
  }
  return restoredBooks({ books });
}
let tail = Promise.resolve();
const versions = new WeakMap();
export function saveBooks(shelf, io = db) {
  const copy = restoredBooks(shelf);
  const version = versions.get(shelf) ?? io.rowVersion?.('kv', DAY_SAVE);
  return tail = tail.then(() => io.put('kv', DAY_SAVE, copy, version)).catch(e => console.info('[day] books not kept', e?.name));
}
export const flushBooks = () => tail;
/** Pure. Which days still want making: today, and any day with no book that would stay on the shelf. */
export function missing(shelf, now = Date.now()) {
  const day = today(now), have = new Set(shelf.books.map(b => b.day)), oldest = shelf.books.length >= MAX_BOOKS ? shelf.books[0].day : '';
  return d => d === day || (d > oldest && d < day && !have.has(d));
}
/** Her books, tonight's included if she did anything today. */
export async function openShelf({ io = db, now = Date.now(), onRoad } = {}) {
  // Scanning the gallery can take longer than a whole restore. Bind even
  // later read-count callbacks to the shelf we actually started with.
  const version = io.rowVersion?.('kv', DAY_SAVE);
  const raw = await (io.getStrict || io.get).call(io, 'kv', DAY_SAVE);
  const own = settings.get()?.valleyProfile === 'veer' ? 'VEER' : 'RAYNA', books = restoredBooks(raw);
  const rows = await load(io);
  const shelf = shelve(books, things(only(rows, missing(books, now)), own), now);
  versions.set(shelf, version);
  if (version !== io.rowVersion?.('kv', DAY_SAVE)) return restoredBooks(null);
  onRoad?.(rows[ROAD_SAVE]);
  void saveBooks(shelf, io);
  return shelf;
}
/** For the home at night: is there anything to read? The day of tonight's book, or null. */
export async function tonight(io = db, now = Date.now()) { try { const s = await openShelf({ io, now }), b = s.books.at(-1); return b?.day === today(now) ? displayBook(b) : null; } catch { return null; } }
