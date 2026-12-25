// counting.js - one count, one language, from its first number to its last.
import { ENGLISH_COUNT_MAX } from '../../data/counter-lines.js';
export const BUNDLED = ENGLISH_COUNT_MAX;
/** 'en' on its turn, and only if every number up to `top` can be said in English. */
export function tongueFor(top, turn, recorded = new Set()) {
  for (let n = BUNDLED + 1; n <= top; n++) if (!recorded.has(n)) return 'gu';
  return turn % 2 ? 'gu' : 'en';
}
/** The line for a number in that language, or null: past its last take a count goes quiet, it never swaps. */
export function countKey(n, tongue, recorded = new Set()) {
  if (n < 1 || n > 20) return null; if (tongue !== 'en') return 'gu_count_' + n;
  if (n > BUNDLED) return recorded.has(n) ? 'mkt_count_' + n : null;
  return 'mkt_count_' + n;
}
