// Paper stores the same 0..1000 coordinates as the bags. Keep an invariant
// aspect ratio for the reader: rotating the device cannot change a 7 into a 1.
export const logicalInk = marks => marks.map(({ p }) => p.map(([x,y]) => ({ x: x * .5, y: y * .31 })));

export function isMark({ p }) {
  const [x,y] = p[0];
  return p.some(([a,b]) => Math.hypot((x-a)*.5, (y-b)*.31) >= 4);
}

export function cardsFor(reading, max) {
  return reading?.status === 'choice' ? [...reading.choices].sort((a,b) => a-b)
    : Array.from({ length: max + 1 }, (_, i) => i);
}

// No expected answer enters either the reader or this decision. A card is a
// separate act. A backwards or tally flag belongs only to a confirmed read.
export function acceptOrder(draft, max, card) {
  const { ink, read, erased } = draft;
  if (!ink.length || !read) return null;
  const picked = card !== undefined;
  if (!picked && read.status !== 'clear') return null;
  const n = picked ? card : read.value;
  if (!Number.isInteger(n) || n < 0 || n > max) return null;
  return {
    ink, read: n, how: picked ? 'card' : read.source,
    independent: !picked && !erased && !draft.picked && !draft.guide && !draft.uncertain &&
      !read.contextual && !read.partial && ink.every(isMark) &&
      (read.source==='numeral' || (read.source==='tally' && n===ink.length)),
    back: !picked && read.backwards, erased: !!erased, at: Date.now(),
  };
}
