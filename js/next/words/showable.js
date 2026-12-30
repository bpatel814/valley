// The three new spellings are explicit so the day book doesn't load the
// handwriting reader. The display test checks this against all the lessons.
import { WORDS, RETIRED_FAMILY_WORDS } from '../../data/words.js';
const cards = new Set([...WORDS.map(w => w.word), ...Object.keys(RETIRED_FAMILY_WORDS), 'BAT', 'RAT', 'MAT']);
export const cardWord = word => cards.has(word);

export function showPage(page) {
  if (!page) return false;
  if (page.kind === 'word' || (page.kind === 'ba' && page.what === 'word')) return cardWord(page.word);
  // Shop bags also carry plain drawings, with no written label at all.
  if (page.kind === 'shop') return page.word == null || page.word === '' || cardWord(page.word);
  return true;
}
