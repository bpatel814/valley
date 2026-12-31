import db from '../state/db.js';
import { today } from '../state/session.js';
import { setAside } from './recovery.js';

export const TINU_SAVE = 'next:tinu:v1';
export const BUNNY = 'Tinu';
const beats = ['home', 'shop', 'road', 'green', 'ball'];

// No visit counter. She can skip both errands and still meet him on the green.
// A day already in the book stays taken if the device clock goes backwards.
export function available(book, beat, day = today()) {
  // Keep her partner on the green until she finishes the interrupted turn.
  if (book.game?.who==='tinu' && ['home','shop','road'].includes(beat)) return false;
  if (!book.beats.green && book.played?.tinu === day) return false;
  if (beat === 'green' && !(book.games >= 3)) return false;
  return beats.includes(beat) && !book.beats[beat] && book.lastDay !== day &&
    !Object.values(book.beats).includes(day) && (beat !== 'ball' || !!book.beats.green);
}

const dayKey = day => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) &&
  Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10)===day;
const record = o => o && typeof o === 'object' && Object.getPrototypeOf(o)===Object.prototype;
const friend = name => ['bear','puppy','penguin','tinu','chellar','squirrel'].includes(name);

export function validBunny(row) {
  if (!record(row) || !record(row.beats) || row.played!=null && !record(row.played)) return false;
  if (Object.keys(row.beats).some(key=>!beats.includes(key)) ||
      Object.entries(row.played || {}).some(([who,day])=>!friend(who) || !dayKey(day))) return false;
  if (row.firstWave!=null && !dayKey(row.firstWave)) return false;
  if (row.later!=null && (!record(row.later) || !dayKey(row.later.day) || !friend(row.later.who))) return false;
  if (row.goes!=null && (!record(row.goes) || !Array.isArray(row.goes.recent) || !record(row.goes.open))) return false;
  const days = Object.values(row.beats);
  if (!days.every(dayKey) || new Set(days).size!==days.length || row.beats.ball && !row.beats.green) return false;
  if (row.lastDay!=null && !days.includes(row.lastDay)) return false;
  const g=row.game;
  if (g!=null && (!record(g) || !(g.retry===true && !g.phase || friend(g.who) && ['wave','reply','ball'].includes(g.phase)) ||
    g.phase==='ball' && (!Number.isInteger(g.pass) || g.pass<0 || g.pass>=6))) return false;
  return ['asked','games','restAt'].every(key=>row[key]===undefined ||
    Number.isSafeInteger(row[key]) && row[key]>=0);
}

// Read a torn page without letting a broken visit erase an unrelated game.
// Keep only dated encounters, one per day, and never infer a greeting from a roll.
export function recoverBunny(saved) {
  const book = { beats:{}, played:{} };
  for (const beat of beats) {
    const day = saved?.beats?.[beat];
    if (dayKey(day) && !Object.values(book.beats).includes(day) &&
        (beat!=='ball' || book.beats.green)) book.beats[beat] = day;
  }
  for (const [who,day] of Object.entries(saved?.played || {})) {
    if (friend(who) && dayKey(day)) book.played[who] = day;
  }
  for (const key of ['lastDay','firstWave','later','goes','game','asked','games','restAt']) {
    if (saved?.[key]!=null && validBunny({...book,[key]:saved[key]})) book[key]=saved[key];
  }
  if (book.lastDay) {
    const beat = beats.find(key=>book.beats[key]===book.lastDay);
    book.host = beat==='ball' ? 'green' : beat;
  }
  return book;
}

// The rooms can change in the middle of a write. Queue the whole decision,
// not just the put. Never carry a snapshot across an adult restore.
let tail = Promise.resolve();
export function visitBunny(change) {
  const version = db.rowVersion('kv', TINU_SAVE);
  const visit = tail.then(async () => {
    const saved = await db.getStrict('kv', TINU_SAVE);
    if (version !== db.rowVersion('kv', TINU_SAVE)) return null;
    const damaged = saved!==undefined && !validBunny(saved);
    // The memory store can return the original by reference, even on a preview.
    const book = structuredClone(damaged ? recoverBunny(saved) : { ...saved, played:saved?.played || {}, beats:saved?.beats || {} });
    if (change?.(book, today())) {
      if (!validBunny(book)) return null;
      if (damaged) await setAside(TINU_SAVE,saved,version,db);
      if (version !== db.rowVersion('kv', TINU_SAVE) ||
          !await db.put('kv', TINU_SAVE, structuredClone(book), version) ||
          version !== db.rowVersion('kv', TINU_SAVE)) return null;
    }
    return book;
  }).catch(() => null); // Only this little visitor goes missing on a failed read.
  tail = visit;
  return visit;
}

export async function canMeet(beat) {
  const book = await visitBunny();
  return !!book && available(book, beat);
}

export function markBeat(book, beat, day) {
  if (!available(book, beat, day)) return false;
  book.beats[beat] = book.lastDay = day;
  book.host = beat === 'ball' ? 'green' : beat;
  return true;
}

export async function met(beat) {
  let added = false;
  const book = await visitBunny((row, day) => (added = markBeat(row, beat, day)));
  return !!book && added;
}
