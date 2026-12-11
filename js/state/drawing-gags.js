// drawing-gags.js - who earns a funny ending in Draw along, and which one comes.
//
// Earned, never chance: every clean finish (matched, no help) brings one, on every
// rung, the soft road included (her dad, Dec 10: "make it also on like the basic one
// also, just for demoing and to get her to be excited"). A scribble, a helped
// finish, Invent and a replay of a kept drawing bring none. Which one comes is the surprise:
// never the one this picture brought last time, and one she has not seen lately is
// likelier (the mandir's surprise picker, js/world/mandir-puja.js, works the same way).
//
// Endings grow with her (Dec 10 night): some of a picture's endings only come once she
// draws it on a harder rung (`from` on the gag, js/data/drawing-gags.js), and the
// first clean finish on that rung brings one she has never seen. So climbing the
// ladder is how she meets the next joke.
//
// New key, rides in Grown-ups backups (BACKUP_KV_KEYS): { v, road, last, recent, seen }.
//   road    clean road finishes so far (whole number; counted, no longer gating)
//   last    { picture id: the gag it brought last }
//   recent  the last eight gags shown, oldest first
//   seen    every gag she has ever been shown (added Dec 10 night; older records
//           start from `recent`)
import db from './db.js';
import { GAG_IDS, DRAWING_GAGS, WORD_GAGS, WORD_GAG_IDS } from '../data/drawing-gags.js';

export const DRAWING_GAGS_KEY = 'drawing-gags:v1';
// Spelling mode's endings (Dec 11) ride in the same record: a word is the subject
// `word:HAT`, and an ending shared with Draw along is seen once, wherever she met it.
const ALL_GAGS = [...Object.values(DRAWING_GAGS).flat(), ...Object.values(WORD_GAGS).flat()];
const ALL_IDS = [...GAG_IDS, ...WORD_GAG_IDS];
const GAG_POSE_OF = new Map(ALL_GAGS.map(gag => [gag.id, gag.pose]));
const GAG_JOKE_OF = new Map(ALL_GAGS.map(gag => [gag.id, gag.joke || gag.pose]));
const knownSubject = subject => !!DRAWING_GAGS[subject] || (String(subject).startsWith('word:') && !!WORD_GAGS[String(subject).slice(5)]);
const RECENT = 8;
const RUNG_ROAD = 0, RUNG_HEART = 3;

export function normaliseGagRecord(value) {
  const v = value && typeof value === 'object' ? value : {};
  const road = Number.isInteger(v.road) && v.road >= 0 ? Math.min(v.road, 1e6) : 0;
  const last = {};
  if (v.last && typeof v.last === 'object') {
    for (const [subject, id] of Object.entries(v.last)) {
      if (knownSubject(subject) && ALL_IDS.includes(id)) last[subject] = id;
    }
  }
  const recent = (Array.isArray(v.recent) ? v.recent : []).filter(id => ALL_IDS.includes(id)).slice(-RECENT);
  const seen = [...new Set([...(Array.isArray(v.seen) ? v.seen : []), ...recent].filter(id => ALL_IDS.includes(id)))];
  return { v: 1, road, last, recent, seen };
}

/** The rung a gag first comes on (0, the road, unless the data says later). */
export function gagFrom(gag) {
  const from = Number(gag?.from);
  return Number.isInteger(from) && from > 0 ? Math.min(from, RUNG_HEART) : 0;
}

/** Does this finish earn a gag? Pure. Returns the record as it should be saved. */
export function gagEarned({ matched = false, helped = false, rung = null, archived = false } = {}, record = {}) {
  const r = normaliseGagRecord(record);
  const played = Number.isInteger(rung) ? rung : null;
  if (archived || !matched || helped || played == null || played < RUNG_ROAD || played > RUNG_HEART) return { earned: false, record: r };
  return { earned: true, record: played === RUNG_ROAD ? { ...r, road: r.road + 1 } : r };
}

/** Which gag: only those open on this rung; a newly opened one she has never seen
 * comes first, then any she has never seen; never this picture's last one again;
 * then not the last one shown
 * anywhere, nor the same painting or kind of joke twice running; ones not seen
 * lately are likelier. Pure; `random` is injectable. */
export function pickGag(subjectId, pool, record = {}, random = Math.random, rung = RUNG_HEART) {
  const r = normaliseGagRecord(record);
  const played = Number.isInteger(rung) ? rung : RUNG_HEART;
  let list = (Array.isArray(pool) ? pool : []).filter(gag => gag && ALL_IDS.includes(gag.id));
  const open = list.filter(gag => gagFrom(gag) <= played);
  if (open.length) list = open;
  if (!list.length) return null;
  // Something new first (Dec 11, her dad: "can we come up with more?"): an ending she
  // has never been shown comes before any she has, so drawing the same picture again
  // keeps bringing one she has not met until she has met them all. Climbing comes
  // first of all: a joke this rung opened that she has not met.
  const unseen = list.filter(gag => !r.seen.includes(gag.id));
  const fresh = unseen.filter(gag => gagFrom(gag) > 0);
  if (fresh.length) list = fresh;
  else if (unseen.length) list = unseen;
  if (list.length > 1) list = list.filter(gag => gag.id !== r.last[subjectId]);
  const lastShown = r.recent[r.recent.length - 1];
  if (list.length > 1 && list.some(gag => gag.id !== lastShown)) list = list.filter(gag => gag.id !== lastShown);
  // Not the same painting, nor the same kind of joke, twice running when another
  // will do, whatever she drew.
  const lastPose = GAG_POSE_OF.get(lastShown);
  if (lastPose && list.some(gag => gag.pose !== lastPose)) list = list.filter(gag => gag.pose !== lastPose);
  const lastJoke = GAG_JOKE_OF.get(lastShown);
  if (lastJoke && list.some(gag => (gag.joke || gag.pose) !== lastJoke)) list = list.filter(gag => (gag.joke || gag.pose) !== lastJoke);
  // A new one comes best first: each picture lists its endings strongest first, so the
  // first time she meets a picture (or climbs a rung) she gets its biggest laugh.
  if (fresh.length || unseen.length) return list[0];
  const weights = list.map(gag => {
    const at = r.recent.lastIndexOf(gag.id);
    return at < 0 ? 4 : 1 + (r.recent.length - 1 - at) * 0.5;
  });
  let roll = Math.max(0, Math.min(0.999999, Number(random()) || 0)) * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) {
    roll -= weights[i];
    if (roll < 0) return list[i];
  }
  return list[list.length - 1];
}

export function rememberGag(record, subjectId, gagId) {
  const r = normaliseGagRecord(record);
  return normaliseGagRecord({ ...r, last: { ...r.last, [subjectId]: gagId }, recent: [...r.recent, gagId], seen: [...r.seen, gagId] });
}

let tail = Promise.resolve();
function enqueue(work) { const next = tail.then(work, work); tail = next.catch(() => {}); return next; }

/** Decide, pick and save in one go. Resolves to the gag to play, or null. Never throws. */
export function claimDrawingGag(subjectId, pool, finish, { io = db, random = Math.random } = {}) {
  return enqueue(async () => {
    let stored = null;
    try { stored = await io.get('kv', DRAWING_GAGS_KEY); } catch { /* a fresh record */ }
    const { earned, record } = gagEarned(finish, stored);
    const gag = earned ? pickGag(subjectId, pool, record, random, finish?.rung) : null;
    const next = gag ? rememberGag(record, subjectId, gag.id) : record;
    try { if (gag || next.road !== normaliseGagRecord(stored).road) await io.put('kv', DRAWING_GAGS_KEY, next); } catch { /* she still sees it */ }
    return gag;
  }).catch(() => null);
}

/** Spelling mode: a freshly written word brings one of its endings (never a saved word
 * looked at again). Pick and save in one go; resolves to the gag or null; never throws. */
export function claimWordGag(word, pool, { io = db, random = Math.random } = {}) {
  const subject = 'word:' + String(word || '').toUpperCase();
  return enqueue(async () => {
    let stored = null;
    try { stored = await io.get('kv', DRAWING_GAGS_KEY); } catch { /* a fresh record */ }
    const record = normaliseGagRecord(stored);
    const gag = pickGag(subject, pool, record, random, RUNG_HEART);
    if (gag) { try { await io.put('kv', DRAWING_GAGS_KEY, rememberGag(record, subject, gag.id)); } catch { /* she still sees it */ } }
    return gag;
  }).catch(() => null);
}

export default { DRAWING_GAGS_KEY, normaliseGagRecord, gagEarned, gagFrom, pickGag, rememberGag, claimDrawingGag, claimWordGag };
