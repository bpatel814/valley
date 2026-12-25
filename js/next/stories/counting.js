// counting.js - one count, one language, from its first number to its last.
// English is only whole where every number has an English take: one to nine come with the
// game, ten and up only when somebody at home has recorded them. Gujarati is whole to twenty.
export const BUNDLED = 9;
/** 'en' on its turn, and only if every number up to `top` can be said in English. */
export function tongueFor(top, turn, recorded = new Set()) {
  for (let n = BUNDLED + 1; n <= top; n++) if (!recorded.has(n)) return 'gu';
  return turn % 2 ? 'gu' : 'en';
}
/** The line for a number in that language, or null: past its last take a count goes quiet, it never swaps. */
export function countKey(n, tongue, recorded = new Set()) {
  if (n < 1 || n > 20) return null; if (tongue !== 'en') return 'gu_count_' + n;
  if (n > BUNDLED) return recorded.has(n) ? 'mkt_count_' + n : null;
  return (n <= 5 ? 'mkt_count_' : 'digit_') + n;
}
