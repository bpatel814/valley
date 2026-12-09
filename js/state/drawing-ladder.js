// drawing-ladder.js - how far each Draw along picture has climbed.
//
// Every picture climbs the same four rungs: the first parts on a soft road, the whole
// picture on dots, a copy on empty paper beside the picture, and the picture drawn
// from memory. A finish with no help moves that picture up one rung; a helped finish
// keeps its rung; two helped finishes in a row on copy or memory step back one rung.
// The existing `progress.drawings[id].steps` keep their meaning; this key is new and
// only adds the climb. It rides in Grown-ups backups (BACKUP_KV_KEYS).
import db from './db.js';
import { drawingById } from '../data/drawings.js';

export const DRAWING_LADDER_KEY = 'drawing-ladder:v1';
export const RUNGS = Object.freeze(['road', 'dots', 'copy', 'heart']);
export const RUNG_ROAD = 0, RUNG_DOTS = 1, RUNG_COPY = 2, RUNG_HEART = 3;

const whole = (value, min, max, fallback = min) => Number.isInteger(value) ? Math.max(min, Math.min(max, value)) : fallback;
const key = value => typeof value === 'string' ? value.replace(/[^a-zA-Z0-9:_.-]/g, '').slice(0, 240) : '';

/** Always a clean `{ v: 1, subjects }`; unknown pictures and bad fields are dropped. */
export function normaliseDrawingLadder(value) {
  const subjects = {};
  const raw = value && typeof value === 'object' && value.subjects && typeof value.subjects === 'object' ? value.subjects : {};
  for (const [id, entry] of Object.entries(raw)) {
    if (!drawingById(id) || drawingById(id).id !== id || !entry || typeof entry !== 'object') continue;
    const clean = { rung: whole(entry.rung, 0, 3), helped: whole(entry.helped, 0, 1, 0), heart: entry.heart === true,
      at: Number.isFinite(entry.at) && entry.at >= 0 ? entry.at : 0 };
    const heartKey = key(entry.heartKey);
    if (clean.heart && heartKey) clean.heartKey = heartKey;
    subjects[id] = clean;
  }
  return { v: 1, subjects };
}

/** Where a picture stands. A picture first drawn before the ladder existed starts
 * where its finished steps put it: the road done means dots next. */
export function ladderEntry(ladder, id, steps = []) {
  const saved = ladder?.subjects?.[id];
  if (saved) return { ...saved };
  const done = Array.isArray(steps) ? steps : [];
  return { rung: done[1] ? RUNG_COPY : done[0] ? RUNG_DOTS : RUNG_ROAD, helped: 0, heart: false, at: 0 };
}

/** The entry after she finishes a picture on rung `played`. Pure. */
export function climbLadder(entry, played, { helped = false, heartKey = '', at = Date.now() } = {}) {
  const now = { rung: whole(entry?.rung, 0, 3), helped: whole(entry?.helped, 0, 1, 0), heart: entry?.heart === true, at };
  if (entry?.heartKey) now.heartKey = entry.heartKey;
  const rung = whole(played, 0, 3);
  const result = { climbed: false, steppedBack: false, newHeart: false };
  if (!helped) {
    now.helped = 0;
    if (rung >= now.rung && rung < RUNG_HEART) { now.rung = rung + 1; result.climbed = true; }
    if (rung === RUNG_HEART) {
      result.newHeart = !now.heart;
      now.heart = true;
      if (heartKey) now.heartKey = key(heartKey);
    }
  } else if (rung === now.rung && rung >= RUNG_COPY) {
    if (now.helped >= 1) { now.rung = rung - 1; now.helped = 0; result.steppedBack = true; }
    else now.helped = 1;
  }
  return { entry: now, ...result };
}

let tail = Promise.resolve();
function enqueue(work) { const next = tail.then(work, work); tail = next.catch(() => {}); return next; }

export async function loadDrawingLadder({ io = db } = {}) {
  await tail;
  return normaliseDrawingLadder(await io.get('kv', DRAWING_LADDER_KEY));
}

/** Record a finish and return `{ entry, climbed, steppedBack, newHeart }`. */
export function recordLadderFinish(id, played, options = {}, { io = db } = {}) {
  return enqueue(async () => {
    const ladder = normaliseDrawingLadder(await io.get('kv', DRAWING_LADDER_KEY));
    const result = climbLadder(ladderEntry(ladder, id, options.steps), played, options);
    ladder.subjects[id] = result.entry;
    await io.put('kv', DRAWING_LADDER_KEY, normaliseDrawingLadder(ladder));
    return result;
  });
}

export function flushDrawingLadder() { return tail; }

export default { DRAWING_LADDER_KEY, RUNGS, normaliseDrawingLadder, ladderEntry, climbLadder, loadDrawingLadder, recordLadderFinish };
