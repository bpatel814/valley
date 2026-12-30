// A kept crossing is the only dated, finished drawing. The Road also holds
// drafts, retries and inherited chase totals. None of those is a new page.
export { ROAD_SAVE } from '../road/book.js';
export const ROAD_WAYS = {
  1: 'a bridge', 2: 'a way up a wall', 3: 'steps for Kitty',
  4: 'supports for Elephant’s bridge', 5: 'a hanging bridge', 7: 'a ramp for a mango',
};

export function crossing({ stop, lap, lines } = {}) {
  return Number.isInteger(stop) && !!ROAD_WAYS[stop] && Number.isSafeInteger(lap) && lap >= 0 &&
    Array.isArray(lines) && lines.length > 0 && lines.every(m =>
      typeof m?.c === 'string' && /^#[0-9a-f]{6}$/i.test(m.c) && Array.isArray(m.p) && m.p.length &&
      m.p.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isSafeInteger)));
}

export function crossings(book, want = () => true) {
  return (Array.isArray(book?.kept) ? book.kept : []).filter(k =>
    Number.isSafeInteger(k?.at) && k.at > 0 && want(k) && crossing(k));
}
