// drawing-ladder.js - how far each Draw along picture has climbed.
//
// Every picture climbs the same four rungs: the first parts on a soft road, the whole
// picture on dots, a copy on empty paper beside the picture, and the picture drawn
// from memory. A picture climbs after two finishes with no help at its rung (Dec 10,
// her dad: "she should at least like do multiple"): on the road both may be on one
// day; from the dots up they must be on two different days. A helped finish keeps its
// rung; two helped finishes in a row on copy or memory step back one rung.
// The existing `progress.drawings[id].steps` keep their meaning; this key is new and
// only adds the climb. It rides in Grown-ups backups (BACKUP_KV_KEYS).
import db from './db.js';
import { drawingById } from '../data/drawings.js';
import { today } from './session.js';

export const DRAWING_LADDER_KEY = 'drawing-ladder:v1';
export const RUNGS = Object.freeze(['road', 'dots', 'copy', 'heart']);
export const RUNG_ROAD = 0, RUNG_DOTS = 1, RUNG_COPY = 2, RUNG_HEART = 3;

const whole = (value, min, max, fallback = min) => Number.isInteger(value) ? Math.max(min, Math.min(max, value)) : fallback;
const key = value => typeof value === 'string' ? value.replace(/[^a-zA-Z0-9:_.-]/g, '').slice(0, 240) : '';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const days = value => Array.isArray(value) ? value.filter(day => typeof day === 'string' && DAY.test(day)).slice(-4) : [];
export const CLEAN_FINISHES_TO_CLIMB = 2;

/** Two clean finishes at a rung climb it: on the road any two, from the dots up on two days. */
export function rungReady(rung, cleans) {
  const list = days(cleans);
  return rung <= RUNG_ROAD ? list.length >= CLEAN_FINISHES_TO_CLIMB : new Set(list).size >= CLEAN_FINISHES_TO_CLIMB;
}

// Every entry the two-clean rule has touched carries `rule: 2`. A picture on copy or by
// heart without it got there on the old one-clean rule (Dec 9-10: one clean candy cane a
// day put it on blank paper, "there's no guide at all"). It opens on the dots and climbs
// again by the new rule. Its kept drawings, gallery, sticker and by-heart card stay.
export const LADDER_RULE = 2;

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
    const cleans = days(entry.cleans);
    if (cleans.length) clean.cleans = cleans;
    if (entry.rule === LADDER_RULE) clean.rule = LADDER_RULE;
    else if (clean.rung > RUNG_DOTS) { clean.rung = RUNG_DOTS; clean.helped = 0; }
    subjects[id] = clean;
  }
  return { v: 1, subjects };
}

/** Where a picture stands. A picture first drawn before the ladder existed (before
 * Dec 9) opens on the dots, whatever it finished then: one finish on the old steps is
 * not a reason for blank paper (Dec 10). */
export function ladderEntry(ladder, id, steps = []) {
  const saved = ladder?.subjects?.[id];
  if (saved) return { ...saved, ...(saved.cleans ? { cleans: [...saved.cleans] } : {}) };
  const done = Array.isArray(steps) ? steps : [];
  return { rung: done.some(Boolean) ? RUNG_DOTS : RUNG_ROAD, helped: 0, heart: false, at: 0 };
}

/** The entry after she finishes a picture on rung `played`. Pure. A clean finish at
 * (or above) the picture's rung counts toward climbing it; the second on the road, or
 * the second day from the dots up, climbs one rung. */
export function climbLadder(entry, played, { helped = false, heartKey = '', at = Date.now(), day = today(at) } = {}) {
  const now = { rung: whole(entry?.rung, 0, 3), helped: whole(entry?.helped, 0, 1, 0), heart: entry?.heart === true, at, rule: LADDER_RULE };
  if (entry?.heartKey) now.heartKey = entry.heartKey;
  const cleans = days(entry?.cleans);
  if (cleans.length) now.cleans = cleans;
  const rung = whole(played, 0, 3);
  const result = { climbed: false, steppedBack: false, newHeart: false };
  if (!helped) {
    now.helped = 0;
    if (rung >= now.rung && rung < RUNG_HEART && now.rung < RUNG_HEART && DAY.test(day || '')) {
      const next = [...cleans, day].slice(-4);
      if (rungReady(now.rung, next)) { now.rung += 1; delete now.cleans; result.climbed = true; }
      else now.cleans = next;
    }
    if (rung === RUNG_HEART) {
      result.newHeart = !now.heart;
      now.heart = true;
      if (heartKey) now.heartKey = key(heartKey);
    }
  } else if (rung === now.rung && rung >= RUNG_COPY) {
    if (now.helped >= 1) { now.rung = rung - 1; now.helped = 0; delete now.cleans; result.steppedBack = true; }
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
