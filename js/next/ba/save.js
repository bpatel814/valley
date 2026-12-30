// What she left at Ba's house: who is wearing which word, what hangs on the wall, the
// toran she is threading. One new kv key. Her pictures and words stay where they live;
// this only remembers where she put them.
import db from '../../state/db.js';
import session from '../../state/session.js';
import memory from '../writing-memory.js';
import { loadMeadowLabels } from '../../state/meadow-labels.js';
import { cleanTrace } from '../../world/aarti-path.js';
import { cleanNotes } from '../notes.js';
import { canDo, FAMILY, HERE, HOSTS, COMES, TORAN } from './plan.js';
import { cleanAsked } from './wish.js';

export const BA_SAVE = 'next:ba:v1';
export const MAX_WALL = 4;
const count = (v, max) => Math.max(0, Math.min(max, Number(v) | 0));
const part = v => Math.max(0, Math.min(100, Number(v) || 0));
const okWord = w => typeof w === 'string' && canDo(w);

export function plateFrom(raw, guest = null) {
  if (!raw || !Number.isSafeInteger(raw.turn) || raw.turn < 1 ||
      typeof raw.day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(raw.day)) return null;
  return { turn: raw.turn, day: raw.day, at: count(raw.at, 6),
    guest: Object.values(COMES).includes(raw.guest) ? raw.guest : guest,
    last: ['mask', 'mine', 'half'].includes(raw.last) ? raw.last : '' };
}

/** Sharing resumes only for the very puja that put this plate on the rug. */
export function plateReady(pending, turn, day) {
  return !!pending && pending.day === day && pending.turn === turn && turn > 0;
}

export function restoredBa(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const worn = {}, used = new Set();
  const guest = okWord(s.guest?.word) && COMES[s.guest.word] ? { word: s.guest.word, who: COMES[s.guest.word] } : null;
  if (guest) used.add(guest.word);
  for (const who of [...HOSTS, ...(guest ? [guest.who] : [])]) {
    const w = s.worn?.[who];
    if (okWord(w?.word) && !COMES[w.word] && !HERE[w.word] && !used.has(w.word) && FAMILY.includes(who)) { worn[who] = { word: w.word, day: typeof w.day === 'string' ? w.day : '' }; used.add(w.word); }
  }
  const prasad = plateFrom(s.prasad);
  return { v: 1, ...(prasad ? { prasad } : {}), visits: count(s.visits, 1e6), worn, guest,
    wall: (Array.isArray(s.wall) ? s.wall : []).filter(p => typeof p?.id === 'string').slice(-MAX_WALL).map(p => ({ id: p.id, x: part(p.x), y: part(p.y), tilt: Math.max(-16, Math.min(16, Number(p.tilt) || 0)) })),
    toran: { n: count(s.toran?.n, TORAN), day: typeof s.toran?.day === 'string' ? s.toran.day : '' }, torans: count(s.torans, 1e6),
    eaten: Number(s.eaten) || 0, offered: count(s.offered, 1e6),
    asked: cleanAsked(s.asked),
    did: cleanNotes(s.did, n => n.what === 'aarti' && cleanTrace(n.trail).length ? { what: 'aarti', trail: cleanTrace(n.trail) } : n.what === 'toran' || n.what === 'aarti' ? { what: n.what } : n.what === 'word' && okWord(n.word) && FAMILY.includes(n.who) ? { what: 'word', who: n.who, word: n.word } : null) };
}
export async function loadBa(io = db) { try { if (io === db) await tail; return restoredBa(await io.get('kv', BA_SAVE)); } catch { return restoredBa(null); } }
let tail = Promise.resolve();
export const flushBa = () => tail;
export function saveBaStrict(state) {
  const copy = restoredBa(state);
  const next = tail.then(async () => {
    if (await db.put('kv', BA_SAVE, copy) === false) throw new Error('House was replaced');
  });
  tail = next.catch(() => {});
  return next;
}
export function saveBa(state) {
  return saveBaStrict(state).catch(e => console.info('[ba] save skipped', e?.name));
}

/** Fresh flowers: a finished toran is taken down the next day, an unfinished one waits for her. */
export function freshToran(state, today = session.today()) {
  if (state.toran.n >= TORAN && state.toran.day !== today) state.toran = { n: 0, day: today };
  return state;
}

/** Every word she has written, newest first, here or in the old Valley, with her own ink. */
export async function herWords() {
  const out = new Map();
  try {
    const old = Object.values((await loadMeadowLabels())?.labels || {}).sort((a, b) => b.updatedAt - a.updatedAt).map(l => l.word);
    const now = (await memory.written()).reverse();
    for (const word of [...now, ...old]) {
      if (out.has(word) || !canDo(word)) continue;
      const marks = (await memory.growth(word))?.latest?.marks;
      if (marks?.strokes?.length) out.set(word, marks);
    }
  } catch (e) { console.info('[ba] words skipped', e?.name); }
  return out;
}

/** The last thing Ba or Dada bought at her shop, in the bag she drew on. */
export function foodFrom(shop, eaten = 0) {
  const bag = (shop?.bags || []).filter(b => HOSTS.includes(b.who)).at(-1);
  return bag && (Number(bag.at) || 0) > eaten && shop.stars?.[bag.who] ? { who: bag.who, good: shop.stars[bag.who], at: Number(bag.at) || 0, marks: bag.marks || [] } : null;
}
