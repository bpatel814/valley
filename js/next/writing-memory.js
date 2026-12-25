// writing-memory.js - how much help each letter still needs, and real examples of her words.
//
// New shelf, `next:writing:v1`. The old Valley's progress is read once per letter as the
// place to begin and is never written, so old -> new -> old loses nothing. The climbing
// rules are the old ones (js/state/writing-stages.js): two clean writings lift a letter a
// step, on two different days from the dots up; one trouble holds it; two in a word step
// it back once. Nothing here fades with time: a weekend, or a month, costs her nothing.
//
// Kept apart on purpose: words she wrote alone, words she mended herself after a clue, and
// words the game helped with. `growth(word)` gives a grown-up a real early example beside
// a recent one.

import db from '../state/db.js';
import progress from '../state/progress.js';
import settings from '../state/settings.js';
import { today } from '../state/session.js';
import { afterWord, letterStage, cleanDays, STAGE_ROAD, STAGE_THIN, STAGE_DOTS, STAGE_POINTS, STAGE_PAPER } from '../state/writing-stages.js';
import { loadMeadowLabel } from '../state/meadow-labels.js';
import { marksFrom } from './ink-paint.js';

export const WRITING_KEY = 'next:writing:v1';
const RECENT = 3, THIN_POINTS = 2.2;
const empty = () => ({ v: 1, letters: {}, words: {} });
const count = v => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
const stageOf = v => (Number.isInteger(v) && v >= STAGE_ROAD && v <= STAGE_PAPER ? v : STAGE_ROAD);

let shelf = empty(), loading = null, safe = false, tail = Promise.resolve();

function cleanExample(e) {
  const m = e?.marks;
  if (!m || !Array.isArray(m.strokes) || !m.strokes.length || !(m.w > 0) || !(m.h > 0)) return null;
  return { day: String(e.day || ''), how: ['alone', 'mended', 'helped'].includes(e.how) ? e.how : 'helped', marks: m };
}
export function normaliseWriting(raw) {
  const out = empty();
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return out;
  for (const [char, l] of Object.entries(raw.letters || {})) {
    if (!/^[A-Z0-9]$/.test(char) || !l) continue;
    out.letters[char] = { stage: stageOf(l.stage), cleans: cleanDays(l.cleans), alone: count(l.alone), mended: count(l.mended), helped: count(l.helped), seed: stageOf(l.seed), ...(l.g ? { g: 1 } : {}) };
  }
  for (const [word, w] of Object.entries(raw.words || {})) {
    if (!/^[A-Z0-9]{1,16}$/.test(word) || !w) continue;
    out.words[word] = { times: count(w.times), alone: count(w.alone), mended: count(w.mended), helped: count(w.helped),
      first: cleanExample(w.first), recent: (Array.isArray(w.recent) ? w.recent : []).map(cleanExample).filter(Boolean).slice(-RECENT) };
  }
  return out;
}

export function ready() {
  loading ||= (async () => {
    try {
      const raw = await (db.getStrict || db.get)('kv', WRITING_KEY);
      // A newer build's shelf is left exactly as it is.
      safe = raw == null || raw.v === 1;
      shelf = normaliseWriting(raw);
    } catch { safe = false; }
    return shelf;
  })();
  return loading;
}
/** For tests and for a restored backup: read the shelf again. */
export function forget() { loading = null; shelf = empty(); safe = false; }

/** Where a letter she has never written here begins. She writes RAYNA with no help and knows
 * most capitals (her dad, Dec 24), so nothing opens on the fat road; one stumble eases it. */
const HERS = 'RAYNA';
const firstStage = char => settings.get()?.valleyProfile !== 'rayna' ? STAGE_ROAD : HERS.includes(char) ? STAGE_POINTS : STAGE_DOTS;

const oldLetter = char => progress.get()?.letters?.[char] || null;

/** Where a letter stands now. Practice in the old Valley still counts: if it has climbed
 * there since, she keeps the better of the two. */
function letterRow(char) {
  const seed = letterStage(oldLetter(char)), row = shelf.letters[char];
  // `g`: she has written this letter since that guess was made. Until then the guess stands,
  // also for a letter first written in the earliest releases, which put everyone on the road.
  if (row && !row.g && !row.helped && firstStage(char) > row.stage) return { ...row, stage: Math.max(firstStage(char), seed), guess: true, cleans: [], seed };
  if (!row) return { stage: Math.max(seed, firstStage(char)), guess: true, cleans: cleanDays(oldLetter(char)?.writeCleans), alone: 0, mended: 0, helped: 0, seed };
  return seed > row.seed ? { ...row, stage: Math.max(row.stage, seed), seed, cleans: seed > row.stage ? [] : row.cleans } : row;
}
export function stageFor(char) { return letterRow(char).stage; }

/** Which letters of a word open on that guess, not on anything she has done here. */
export const unsureFor = word => [...String(word || '').toUpperCase()].map(char => !!letterRow(char).guess);

/** How often has she written this whole word with no help? Once is enough to have it on a blank card. */
export const alone = word => shelf.words[String(word || '').toUpperCase()]?.alone || 0;
export const knows = word => alone(word) > 0;

/** The guide each letter of a word opens with. At most one letter a word is on blank
 * paper; it takes turns among the ones that are ready. */
export function shownFor(word) {
  const chars = [...String(word || '').toUpperCase()], level = settings.get()?.learningLevel;
  const known = chars.map(char => Math.max(0, Math.min(2, oldLetter(char)?.level | 0)));
  const stages = chars.map((char, i) => {
    const stage = stageFor(char);
    if (level === 'challenge') return Math.max(STAGE_DOTS, stage);
    return level === 'grow' ? Math.max(stage, Math.min(STAGE_THIN, known[i])) : stage;
  });
  // A word she has not yet written by herself begins with a letter anyone can see, and if any after
  // it is in dots they all are: a bare place between dotted ones only looks forgotten.
  if (!alone(word)) { const dotted = stages.slice(1).some(s => s <= STAGE_DOTS); stages.forEach((s, i) => { if (dotted || !i) stages[i] = Math.min(s, STAGE_DOTS); }); }
  const open = stages.map((s, i) => (s === STAGE_PAPER ? i : -1)).filter(i => i >= 0);
  if (!open.length) return stages;
  const turn = open[(shelf.words[String(word).toUpperCase()]?.times || 0) % open.length];
  return stages.map((s, i) => (s === STAGE_PAPER && i !== turn ? STAGE_POINTS : s));
}

const TROUBLE = { alone: 0, mended: 1, helped: 1 };
const troubleOf = l => (l.how === 'helped' && (l.misses >= 3 || l.help >= 3) ? 2 : TROUBLE[l.how] ?? 1);

/** Fewer points, same line: enough to show it again at any size she will see it. */
function thin(marks) {
  return { ...marks, strokes: marks.strokes.map(s => {
    const out = [s.points[0]];
    for (const p of s.points.slice(1, -1)) if (Math.hypot(p[0] - out.at(-1)[0], p[1] - out.at(-1)[1]) >= THIN_POINTS) out.push(p);
    if (s.points.length > 1) out.push(s.points.at(-1));
    return { ...s, points: out };
  }) };
}

/** One finished word. `letters` is what WordStrip hands to onDone. */
export function finish({ word, letters, sheet: marks }, { day = today() } = {}) {
  const work = async () => {
    await ready();
    const id = String(word || '').toUpperCase();
    if (!id || !Array.isArray(letters) || letters.length !== id.length) return null;
    for (const char of new Set(id)) {
      const row = letterRow(char), here = letters.filter(l => l.char === char);
      // A stretch (one step past where she is) can lift her but never hold her back, and a
      // letter drawn from its other end counts as written without counting toward the next step.
      const seen = here.filter(l => l.how === 'alone' ? !l.turned : l.opened <= row.stage).map(l => ({ start: l.opened, end: Math.max(-1, l.opened - troubleOf(l)) }));
      const next = afterWord({ writeStage: row.stage, writeCleans: row.cleans }, seen, day);
      // A first guess that was too hard is put right straight away, not a step at a time.
      if (row.guess && here.some(l => l.how !== 'alone')) { next.writeStage = Math.min(next.writeStage, ...here.map(l => Number.isInteger(l.stage) ? l.stage : l.opened)); next.writeCleans = []; }
      const total = how => row[how] + here.filter(l => l.how === how).length;
      shelf.letters[char] = { stage: next.writeStage, cleans: next.writeCleans, alone: total('alone'), mended: total('mended'), helped: total('helped'), seed: row.seed, g: 1 };
    }
    const how = letters.every(l => l.how === 'alone') ? 'alone' : letters.some(l => l.how === 'helped') ? 'helped' : 'mended';
    const row = shelf.words[id] || { times: 0, alone: 0, mended: 0, helped: 0, first: null, recent: [] };
    const example = marks?.strokes?.length ? { day, how, marks: thin(marks) } : null;
    row.times++; row[how]++;
    if (example) { row.first ||= example; row.recent = [...row.recent, example].slice(-RECENT); }
    shelf.words[id] = row;
    if (safe) await db.put('kv', WRITING_KEY, shelf);
    return { how, stages: [...id].map(c => shelf.letters[c].stage) };
  };
  const next = tail.then(work, work);
  tail = next.catch(() => {});
  return next;
}
export function flush() { return tail; }

/**
 * For the parent view: { word, times, alone, mended, helped, first, latest } where first
 * and latest are { day, how, marks } in her own ink (drawMarks / marksSVG). A word she
 * wrote in the old Valley supplies the earlier example when it is older. Null if she has
 * never finished it.
 */
export async function growth(word) {
  await ready();
  const id = String(word || '').toUpperCase(), row = shelf.words[id];
  let old = null;
  try {
    const label = await loadMeadowLabel(id), tag = [...(label?.pastTags || []), label].filter(Boolean).sort((a, b) => a.updatedAt - b.updatedAt)[0];
    if (tag) old = { day: today(tag.updatedAt), how: null, marks: thin(marksFrom(id, tag.snapshots.flatMap((s, letter) => s.strokes.map(pts => ({ letter, pts }))), { colors: tag.inkColors })) };
  } catch { /* the old shelf is optional here */ }
  if (!row && !old) return null;
  const latest = row?.recent.at(-1) || null;
  const first = old && (!row?.first || old.day <= row.first.day) ? old : row?.first || null;
  return { word: id, times: row?.times || 0, alone: row?.alone || 0, mended: row?.mended || 0, helped: row?.helped || 0, first: first || latest, latest: latest || first,
    letters: [...new Set(id)].map(char => ({ char, ...letterRow(char) })) };
}

/** For the parent view: how far each letter she has written here has come, by letter. */
export async function letterStages() { await ready(); return Object.fromEntries(Object.entries(shelf.letters).filter(([, l]) => l.alone + l.mended + l.helped > 0).map(([char, l]) => [char, l.stage])); }

/** Every word she has finished here, newest writing last. */
export async function written() { await ready(); return Object.keys(shelf.words); }

export default { ready, forget, stageFor, knows, alone, shownFor, unsureFor, finish, flush, growth, written, normaliseWriting, WRITING_KEY };
