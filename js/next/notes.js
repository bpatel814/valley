// The last few things she finished in a room, each with its time, inside the save that room
// already has. Her bedtime book (js/next/day/) makes its pages out of them. Pure.
export const KEEP = 8;
/** One more. The same thing again within ten minutes is the same evening's page, only newer. */
export function note(list, entry, at = Date.now()) {
  const same = n => at - n.at < 600000 && Object.keys(entry).every(k => k === 'marks' || n[k] === entry[k]);
  return [...(Array.isArray(list) ? list : []).filter(n => !same(n)), { at, ...entry }].slice(-KEEP);
}
/** What came out of the store: `clean` gives the rest of an entry back, or null for rubbish. */
export function cleanNotes(list, clean) {
  return (Array.isArray(list) ? list : []).map(n => { const at = Number(n?.at), rest = at > 0 ? clean(n) : null; return rest && { at, ...rest }; }).filter(Boolean).slice(-KEEP);
}
