// writing-stages.js - how a letter of her name climbs from the road to blank paper.
//
// Five stages (Dec 10, her dad: "there's no indicator at all ... I don't know if there
// needs to be a step in between ... her writing a letter one time ... should not
// automatically progress her to the next stage. She should at least like do multiple."):
//   0 the full road, 1 the thin line, 2 dots,
//   3 points: the start dot and the end and turn points of each part, no line,
//   4 blank paper with the small model beside it.
// A letter climbs after two clean writings at its stage: on the road and the thin line
// both may be on one day; from the dots up they must be on two different days. One
// whole try that did not land, or one help, keeps the letter where it is; two (in one
// word) step it back one stage. It never falls more than one stage in a word.
//
// Stored in progress as letters[c].writeStage and letters[c].writeCleans (new keys).
// letters[c].writingLevel keeps its old meaning (0 road, 1 thin, 2 dots, 3 blank) so an
// older build still reads a sensible guide: points read as dots there.

export const STAGE_ROAD = 0, STAGE_THIN = 1, STAGE_DOTS = 2, STAGE_POINTS = 3, STAGE_PAPER = 4;
export const STAGE_MAX = STAGE_PAPER;
export const CLEANS_TO_CLIMB = 2;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The tracer's guide level for a stage: points are drawn on level 2 and read like it. */
export function stageLevel(stage) {
  return [0, 1, 2, 2, 3][Math.max(0, Math.min(STAGE_MAX, stage | 0))];
}

/** The old `writingLevel` (0..3) a stage stands for, for older builds and backups. */
export const stageWritingLevel = stageLevel;

/** A stage from an old `writingLevel`: a letter that was on blank paper moves to the
 * points stage, the new step in between. Anything unexpected is the full road. */
export function stageFromWritingLevel(level) {
  return [0, 1, 2, 3].includes(level) ? level : STAGE_ROAD;
}

export const validStage = value => Number.isInteger(value) && value >= -1 && value <= STAGE_MAX;

/** The stage stored for a letter, migrating a letter that has only the old level. */
export function letterStage(letter) {
  if (Number.isInteger(letter?.writeStage) && letter.writeStage >= 0 && letter.writeStage <= STAGE_MAX) return letter.writeStage;
  return stageFromWritingLevel(letter?.writingLevel);
}

export function cleanDays(value) {
  return Array.isArray(value) ? value.filter(day => typeof day === 'string' && DAY.test(day)).slice(-4) : [];
}

/** Has this letter been written cleanly enough times at `stage` to climb? */
export function readyToClimb(stage, cleans) {
  const days = cleanDays(cleans);
  if (stage <= STAGE_THIN) return days.length >= CLEANS_TO_CLIMB;
  return new Set(days).size >= CLEANS_TO_CLIMB;
}

/**
 * One finished word, one letter. `seen` lists every place the letter appears in the
 * word as { start, end }: the stage its paper opened at and the stage recorded after
 * any steps back (-1 is "shown how" on the full road). Pure; returns the new fields.
 */
export function afterWord(letter, seen, day) {
  const stage = letterStage(letter);
  const cleans = cleanDays(letter?.writeCleans);
  const marks = (Array.isArray(seen) ? seen : []).filter(m => validStage(m?.start) && m.start >= 0 && validStage(m?.end));
  if (!marks.length) return { writeStage: stage, writeCleans: cleans, moved: null };
  const trouble = Math.max(...marks.map(m => Math.max(0, m.start - m.end)));
  if (trouble >= 2) return { writeStage: Math.max(STAGE_ROAD, stage - 1), writeCleans: [], moved: stage > STAGE_ROAD ? 'down' : null };
  if (trouble === 1) return { writeStage: stage, writeCleans: cleans, moved: null };
  // Clean. It counts toward this stage only if she wrote it at her stage (or harder):
  // a letter shown one step easier, as on a word's other papers, is just practice.
  if (stage >= STAGE_MAX || !marks.some(m => m.start >= stage) || !DAY.test(day || '')) return { writeStage: stage, writeCleans: stage >= STAGE_MAX ? [] : cleans, moved: null };
  const next = [...cleans, day].slice(-4);
  if (readyToClimb(stage, next)) return { writeStage: stage + 1, writeCleans: [], moved: 'up' };
  return { writeStage: stage, writeCleans: next, moved: null };
}

export default { STAGE_ROAD, STAGE_THIN, STAGE_DOTS, STAGE_POINTS, STAGE_PAPER, stageLevel, stageFromWritingLevel, letterStage, afterWord, readyToClimb };
