// gather.js - what she really did today, out of the saves every room already keeps.
// Only finished things with a date on them, and only her own lines. Nothing is made up: a day
// with one drawing gives one page, and a day with nothing gives no book. Pure, except load().
//
// A thing: { kind, id, at, silly, who?, marks: [{ c, p: [[x, y]] }], ... }. Marks are whole
// thousandths. `share` things stay in shares of the screen. Road keeps its gap
// coordinates. Most other pages use a centred box with a longer side of 1000.
import db from '../../state/db.js';
import { newestTimes } from '../../state/gallery-newest.js';
import { today } from '../../state/session.js';
import { restoredShop, cleanMarks, SHOP_SAVE } from '../shop/save.js';
import { projectedShop, SHOP_DAY } from '../business/save-day.js';
import { restoredAlong, ALONG_SAVE } from '../along/save.js';
import { pictureById } from '../along/pictures.js';
import { restoredCrawl, CRAWL_SAVE } from '../crawl/save.js';
import { restoredCat, CAT_SAVE } from '../cat/save.js';
import { restoredDraw, CHASE, DRAW_SAVE, PROBLEMS } from '../draw/save.js';
import { restoredFire, FIRE_SAVE } from '../fire/save.js';
import { restoredStories, STORY_SAVE } from '../stories/save.js';
import { normaliseWriting, WRITING_KEY } from '../writing-memory.js';
import { cardWord, showPage } from '../words/showable.js';
import { RANGOLI_SAVE, restoredRangoli } from '../rangoli/keep.js';
import { cleanNotes } from '../notes.js';
import { CAUSES, FRIENDS } from '../clinic/plan.js';
import { BOAT_SAVE, PLACES } from '../boat-tracks.js';
import { BA_SAVE, restoredBa } from '../ba/save.js';
import { COMES } from '../ba/plan.js';
import { KITE_SAVE, cleanKite } from '../my-kite.js';
import { ROAD_SAVE, crossings } from './road.js';

const CLINIC_SAVE = 'next:clinic:v1', PARTY_SAVE = 'next:party:v1';      // written by js/next/party; read here as it lies, so either can land first
export const PAGE_POINTS = 700, MOST = 5;
const COLOR = /^#[0-9a-f]{6}$/i;

/** Fewer points inside a line, never fewer lines. */
export function light(marks, budget = PAGE_POINTS) {
  const total = marks.reduce((n, m) => n + m.p.length, 0); if (total <= budget) return marks; const every = total / budget;
  return marks.map(m => ({ c: m.c, p: m.p.filter((_, i) => i === 0 || i === m.p.length - 1 || Math.floor(i / every) !== Math.floor((i - 1) / every)) }));
}
const clean = list => (Array.isArray(list) ? list : []).map(m => ({ c: COLOR.test(m?.c) ? m.c : '#d7413b', p: (Array.isArray(m) ? m : m?.p || m?.points || []).map(q => Array.isArray(q) ? q : [q?.x, q?.y]).filter(q => Number.isFinite(q[0]) && Number.isFinite(q[1])) })).filter(m => m.p.length);
/** Whole, with its middle at 0, 0 and its longer side 1000. `wide` undoes a paper that was wider than tall. */
export function box(list, wide = 1) {
  const marks = clean(list).map(m => ({ c: m.c, p: m.p.map(([x, y]) => [x * wide, y]) })), all = marks.flatMap(m => m.p); if (!all.length) return [];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of all) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = 1000 / Math.max(x1 - x0, y1 - y0, 1e-6); return light(marks.map(m => ({ c: m.c, p: m.p.map(([x, y]) => [Math.round((x - (x0 + x1) / 2) * k), Math.round((y - (y0 + y1) / 2) * k)]) })));
}
const share = list => light(clean(list).map(m => ({ c: m.c, p: m.p.map(([x, y]) => [Math.round(x), Math.round(y)]) })));
const HOSE = '#d8443a';

/** Everything with a date, oldest first. `raw` holds the saves as they lie in the store. */
// Project both generations of bags before filtering. Trimming the real
// ledger would break its balance checks and lose the new drawings.
const selectedBags = Symbol('selected bags');
const shopView = raw => raw[selectedBags] ?? projectedShop(restoredShop(raw[SHOP_SAVE]), raw[SHOP_DAY]);
export function things(raw = {}, own = 'RAYNA') {
  const out = [], add = (kind, id, at, silly, more) => { if (at > 0 && Number.isFinite(at)) out.push({ kind, id: String(id), at, silly, marks: [], ...more }); };
  const s = restoredStories(raw[STORY_SAVE]);
  s.pages.birthday.forEach(p => add('birthday', p.at, p.at, p.stays === 'dino' ? 10 : p.stays ? 8 : 6, { who: p.who, want: p.want | 0, stays: p.stays || '', marks: light(clean(p.marks)) }));
  s.pages.doorway.forEach(p => { const hers = p.who === 'hers' && p.marks?.length; add('doorway', p.at, p.at, hers ? 10 : 5, { hers: !!hers, marks: hers ? share(p.marks) : [] }); });
  s.pages.glasses.forEach(p => add('glasses', p.at, p.at, p.asleep ? 9 : 7, { who: p.who, asleep: !!p.asleep, marks: light(clean(p.marks)) }));
  s.pages.rain.forEach(p => { const n = p.own | 0, marks = clean(p.marks); add('rain', p.at, p.at, n ? 9 : 5, { who: p.who, own: n ? box(marks.slice(0, n)) : [], marks: share(marks.slice(n)) }); });
  s.pages.rocket.forEach(p => add('rocket', p.at, p.at, 7, { who: p.who, marks: box(p.marks) }));
  for (const k of restoredFire(raw[FIRE_SAVE]).kept) { const line = k.hoses.map(h => h.reduce((a, b) => b.length > a.length ? b : a, [])).reduce((a, b) => b.length > a.length ? b : a, []); if (line.length > 1) add('fire', k.at, k.at, 8, { who: k.who, used: k.used, marks: share([{ c: HOSE, p: line }]) }); }
  for (const c of restoredCat(raw[CAT_SAVE]).caught) add('cat', c.at, c.at, 6, { who: c.who, joke: c.joke, marks: box(c.marks, .75) });
  const shop = shopView(raw); for (const b of shop.bags) if (!b.word || cardWord(b.word)) add('shop', b.at, b.at, 5, { who: b.who, good: b.star || shop.stars?.[b.who] || '', word: b.word, marks: box(b.marks, 1.4) });
  for (const [id, list] of Object.entries(restoredAlong(raw[ALONG_SAVE]).made)) for (const m of list) add('along', id + '-' + m.at, m.at, id === 'spider' ? 7 : id === 'own' ? 6 : 4, { what: id, who: pictureById(id)?.who || 'bear', marks: box(m.ink) });
  for (const k of restoredDraw(raw[DRAW_SAVE]).kept) if (PROBLEMS.includes(k.act)) add('way', k.act + '-' + k.at, k.at, k.act === 'wind' ? 6 : 4, { act: k.act, marks: box(k.lines) });
  for (const k of restoredDraw(raw[DRAW_SAVE]).kept) if (k.act === CHASE) add('chase', k.at, k.at, 8, { marks: box(k.lines) });
  for (const { stop, lap, help, lines, at } of crossings(raw[ROAD_SAVE])) {
    add('road', [stop, lap, at].join('-'), at, 7, { stop, lap, help: help ?? 0, marks: light(lines) });
  }
  for (const b of restoredCrawl(raw[CRAWL_SAVE]).flock) add('butterfly', b.at, b.at, 3, { c: b.c, marks: box(b.ink.map(p => ({ c: '#4a3b34', p }))) });
  const kite = raw[KITE_SAVE]; if (kite?.at) { const marks = box(cleanKite(kite)); if (marks.length) add('kite', kite.at, Number(kite.at), 3, { marks }); }
  for (const p of raw.gallery || []) add('picture', p.key, p.at, 6, { ref: String(p.key) });
  const floor = restoredRangoli(raw[RANGOLI_SAVE]); for (const r of [...floor.kept, floor.now]) if (r?.done && r.marks.some(m => m.k === 'line')) add('rangoli', r.at, r.at, 7, { rangoli: r });
  const parties = raw[PARTY_SAVE] || {}, pictures = new Set();
  for (const party of [parties.now, parties.also, ...[parties.waiting, parties.resting, raw['next:party-kept:v1']?.held, raw['next:party-spare:v1']?.held].filter(Array.isArray).flat()]) {
    if (!party?.held || !(Number(party.heldAt) > 0) || party.made?.picture?.theirs) continue;
    const key = JSON.stringify([party.id, party.heldAt, party.made?.picture?.lines]);
    if (pictures.has(key)) continue;
    pictures.add(key);
    const marks = box(party.made?.picture?.lines);
    if (marks.length) add('party', party.heldAt, Number(party.heldAt), 8, { id2: party.id === 'newyear' ? 'newyear' : 'bear', marks });
  }
  for (const n of cleanNotes(raw[CLINIC_SAVE]?.done, n => FRIENDS[n.who] && CAUSES[n.cause] ? { who: n.who, cause: n.cause, tool: String(n.tool || ''), claws: n.who === 'kitten' ? cleanMarks(n.marks) : [] } : null)) add('clinic', n.at, n.at, { spider: 8, bell: 8, flower: 7, claws: 8 }[n.cause] || 5, { who: n.who, cause: n.cause, tool: n.tool, claws: n.claws });
  for (const n of cleanNotes(raw[BOAT_SAVE]?.found, n => PLACES.includes(n.place) ? { place: n.place } : null)) add('boat', n.at, n.at, 5, { place: n.place });
  const written = normaliseWriting(raw[WRITING_KEY]).words;
  const ofBa = restoredBa(raw[BA_SAVE]).did.filter(n => n.what !== 'word' || cardWord(n.word));
  const inkOf = e => light(e.marks.strokes.map(q => ({ c: COLOR.test(q.color) ? q.color : '#873860', p: q.points.map(p => { const [x, y] = Array.isArray(p) ? p : [p.x, p.y]; return [Math.round(x / e.marks.h * 1000), Math.round(y / e.marks.h * 1000)]; }) })));
  // A word she gave somebody at Ba's house, on the tag she wrote herself.
  for (const n of ofBa) { const ink = n.word && written[n.word]?.recent.at(-1); add('ba', n.at, n.at, n.what === 'word' ? COMES[n.word] ? 6 : 8 : 4, { what: n.what, who: n.who || '', word: n.word || '', ...(n.trail?.length ? { marks: [{ c: '#ffbb39', p: n.trail }] } : {}), ...(ink ? { wide: ink.marks.w / ink.marks.h, marks: inkOf(ink) } : {}) }); }
  // Her words only know their day, not their hour. They stand at the start of it.
  const worn = new Set(ofBa.filter(n => n.word).map(n => n.word + today(n.at)));
  for (const [word, w] of Object.entries(written)) {
    if (!cardWord(word)) continue;
    for (const e of w.recent) if (word === own || !worn.has(word + e.day)) {
      add('word', word + '-' + e.day, Date.parse(e.day + 'T00:01:00'), 2,
        { word, name: word === own, wide: e.marks.w / e.marks.h, marks: inkOf(e) });
    }
  }
  return out.filter(t => t.marks.length || ['picture', 'rangoli', 'clinic', 'boat', 'ba'].includes(t.kind) || (t.kind === 'doorway' && !t.hers)).sort((a, b) => a.at - b.at);
}

// Earlier books can contain pages we would no longer make. Filter a view,
// never the shelf passed back to saveBooks when the listener closes the book.
export function displayBook(book) {
  if (!book) return null;
  const name = book.name?.kind === 'word' && cardWord(book.name.word) ? { ...book.name } : null;
  const kept = book.pages.filter(showPage);
  const pick = kept.indexOf(book.pages[book.silly]);
  // Keep the renderer's cached emblems off the stored objects too.
  const pages = kept.map(p => name && p === book.name ? name : { ...p });
  if (!pages.length && name) pages.push(name);
  if (!pages.length) return null;
  const silly = pick >= 0 ? pick : pages.reduce((n,p,i) => p.silly > pages[n].silly ? i : n, 0);
  return { ...book, pages, name, silly };
}

const kin = t => t.kind === 'road' ? ({ 1: 'way-gap', 2: 'way-wall' }[t.stop] || 'road-' + t.stop) :
  t.kind === 'along' ? 'along-' + t.what : t.kind === 'way' ? 'way-' + t.act : t.kind === 'ba' ? 'ba-' + t.what : t.kind;
/**
 * The pages of one day: at most five, no two of the same sort, in the order she did them.
 * The silliest always gets in, and so does the best thing she simply drew. Her name goes on
 * the cover instead. `told` is the book of the day before: what was in it stands back a
 * little, so two busy days do not make the same book. -> { pages, name, silly } (silly = which page) or null.
 */
export function bookOf(list, most = MOST, told = []) {
  const again = new Set(told.map(kin)), worth = t => t.silly - (again.has(kin(t)) ? 3 : 0);
  const name = list.filter(t => t.kind === 'word' && t.name).at(-1) || null, rest = list.filter(t => !(t.kind === 'word' && t.name)), best = new Map();
  for (const t of rest) { const had = best.get(kin(t)); if (!had || t.silly > had.silly || (t.silly === had.silly && t.at > had.at)) best.set(kin(t), t); }
  if (!best.size) return name ? { pages: [{ ...name }], name, silly: 0 } : null;
  const order = [...best.values()].sort((a, b) => worth(b) - worth(a) || b.at - a.at), drawn = order.find(t => ['rangoli', 'picture', 'along', 'way', 'road', 'kite', 'chase'].includes(t.kind)), taken = [];
  const prayer = order.find(t => t.kind === 'ba' && t.what === 'aarti');
  for (const t of [order[0], drawn, prayer, ...order]) if (t && !taken.includes(t) && taken.length < most && taken.filter(x => x.kind === t.kind).length < 2) taken.push(t);
  const pages = taken.sort((a, b) => a.at - b.at), silly = pages.reduce((n, p, i) => p.silly > pages[n].silly ? i : n, 0);
  return { pages, name, silly };
}
/** Things by the day they happened. */
export function byDay(list) { const days = new Map(); for (const t of list) { const d = today(t.at); if (!days.has(d)) days.set(d, []); days.get(d).push(t); } return days; }

/** The same saves with only the days `want(day)` asks for. A month of play is mostly days whose
 * books are already made, and tidying all of her lines again made the shelf slow to open. The newest writing of each word always
 * stays: a tag she wrote last week can be on somebody at Ba's house today. */
export function only(raw = {}, want) {
  const kept = list => (Array.isArray(list) ? list : []).filter(x => Number(x?.at) > 0 && want(today(Number(x.at)))), each = (map, fn) => Object.fromEntries(Object.entries(map && typeof map === 'object' ? map : {}).map(([k, v]) => [k, fn(v)])), out = { ...raw };
  const trim = (key, more) => { if (raw[key] && typeof raw[key] === 'object') out[key] = { ...raw[key], ...more(raw[key]) }; };
  trim(STORY_SAVE, s => ({ pages: each(s.pages, kept) })); trim(ALONG_SAVE, s => ({ made: each(s.made, kept) }));
  trim(FIRE_SAVE, s => ({ kept: kept(s.kept) })); trim(DRAW_SAVE, s => ({ kept: kept(s.kept) })); trim(CAT_SAVE, s => ({ caught: kept(s.caught) }));
  trim(ROAD_SAVE, s => ({ kept: kept(s.kept) }));
  trim(SHOP_SAVE, s => ({ bags: kept(s.bags) })); trim(CRAWL_SAVE, s => ({ flock: kept(s.flock) })); if (raw.gallery) out.gallery = kept(raw.gallery);
  if (raw[SHOP_DAY]) {
    const shop = shopView(raw);
    out[selectedBags] = { ...shop, bags: kept(shop.bags) };
  }
  trim(WRITING_KEY, s => ({ words: each(s.words, w => ({ ...w, recent: (Array.isArray(w?.recent) ? w.recent : []).filter((e, i, all) => i === all.length - 1 || want(e?.day)) })) }));
  return out;
}

export const SAVES = Object.freeze([SHOP_SAVE, SHOP_DAY, ALONG_SAVE, CRAWL_SAVE, CAT_SAVE, DRAW_SAVE, ROAD_SAVE, FIRE_SAVE, STORY_SAVE, WRITING_KEY, KITE_SAVE, PARTY_SAVE, 'next:party-kept:v1', 'next:party-spare:v1', RANGOLI_SAVE, CLINIC_SAVE, BOAT_SAVE, BA_SAVE]);
export async function load(io = db) { const raw = {}; await Promise.all(SAVES.map(async key => { try { raw[key] = await io.get('kv', key); } catch { /* that room has nothing to tell tonight */ } }));
  try { raw.gallery = await newestTimes(40, io); } catch { raw.gallery = []; } return raw;
}
