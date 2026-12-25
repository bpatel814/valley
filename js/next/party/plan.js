// Whose party, when, and what is missing. Pure: no page, no clock of its own.
//
// Each party misses a few things and every one of them is something she really makes in a
// room of her own. Nothing here is a list she sees: the empty places are in the picture.
// `kind` is what js/next/asks.js calls it. `word` or `id` when only that one will do.
const ART = 'assets/art/final/';

export const PARTIES = Object.freeze({
  // Daddy has a rocket with nothing on it, an empty cone stand and a rope with no lights.
  newyear: { id: 'newyear', label: 'the New Year party', host: 'daddy', from: [12, 26], to: [1, 3], needs: [
    { kind: 'picture', route: 'draw-along', label: 'Draw on the rocket', pick: ['sun', 'fish', 'balloon', 'spider', 'car', 'house'] },
    { kind: 'tune', route: 'next-music', label: 'Make a tune for the party' },
    { kind: 'cone', route: 'ice-cream-shop', who: 'daddy', label: 'Make an ice cream for Daddy' }] },
  // Dada has the string and nothing on it. The roof, the biggest kite there ever was.
  uttarayan: { id: 'uttarayan', label: 'the kite party on the roof', host: 'dada', from: [1, 8], to: [1, 18], needs: [
    { kind: 'kite', route: 'draw-room', act: 'wind', label: 'Make Dada’s kite' },
    { kind: 'word', route: 'words-room', word: 'DADA', label: 'Write DADA on its tail' },
    { kind: 'bag', route: 'corner-shop', label: 'Get chikki from the shop' }] },
  // Bear is asleep in the middle of his own surprise. Everybody has to be very quiet.
  bear: { id: 'bear', label: 'Bear’s surprise party', host: 'hiralba', needs: [
    { kind: 'word', route: 'words-room', word: 'BEAR', label: 'Write BEAR on the banner' },
    { kind: 'picture', route: 'draw-along', id: 'partycake', label: 'Draw Bear’s cake' },
    { kind: 'bag', route: 'corner-shop', label: 'Get a present from the shop' }] },
  // Chellar has a box. Everybody else thinks it is a party.
  chellar: { id: 'chellar', label: 'Chellar’s birthday', host: 'veer', needs: [
    { kind: 'tune', route: 'next-music', label: 'Make a tune to dance to' },
    { kind: 'word', route: 'words-room', word: 'CAT', label: 'Write CAT on his box' },
    { kind: 'cone', route: 'ice-cream-shop', who: 'chellar', label: 'Make an ice cream for Chellar' }] },
});
export const ANY_DAY = Object.freeze(Object.values(PARTIES).filter(p => !p.from).map(p => p.id));
export const SEASONAL = Object.freeze(Object.values(PARTIES).filter(p => p.from).map(p => p.id));

const md = (m, d) => m * 100 + d;
/** Is this date inside the party's own days? (New Year's runs over the end of the year.) */
export function inSeason(party, date) {
  const p = PARTIES[party]; if (!p?.from) return false;
  const now = md(date.getMonth() + 1, date.getDate()), a = md(...p.from), b = md(...p.to);
  return a <= b ? now >= a && now <= b : now >= a || now <= b;
}
export const dayOf = date => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);

export const needsOf = id => PARTIES[id]?.needs || [];
/** What a room is told when she touches an empty place: exactly the thing its outline shows. */
export const askFor = need => Object.fromEntries(['word', 'id', 'act', 'who'].filter(key => need[key]).map(key => [key, need[key]]));
export const missing = now => needsOf(now?.id).filter(n => !now.made[n.kind]);
export const isReady = now => !!now && !missing(now).length;
export const wants = (now, kind, made) => {
  const need = needsOf(now?.id).find(n => n.kind === kind);
  // Until she has carried it home, the latest one she makes is the one that comes. One the family
  // brought because a room was closed (standin.js) always makes way for hers.
  return !!need && (!now.made[kind] || now.made[kind].theirs || !now.made[kind].home && !now.made[kind].seen) && !now.held && (!need.word || made?.word === need.word) && (!need.id || made?.id === need.id);
};

/**
 * Which party stands on the home page today, or null.
 *  - one she has put anything into stays until it has been held, however long that takes;
 *  - the day it is held it stays up, to do again; the next day there is a new one;
 *  - a season's party comes in its own days, once. Any other makes room for it, unless there is
 *    nothing left to do but hold it. What she had already made waits, and comes back after.
 */
export function partyFor(save, date) {
  const today = dayOf(date), now = save.now, past = save.past || [];
  if (now?.held && now.held === today) return now.id;
  const lately = id => [...past].reverse().find(p => p.id === id)?.day || '';
  const season = SEASONAL.find(id => inSeason(id, date) && (!lately(id) || daysBetween(lately(id), today) > 60) && !(now?.held && now.id === id));
  const begun = now && !now.held && Object.keys(now.made).length > 0;
  if (begun && (!season || isReady(now) || inSeason(now.id, date))) return now.id;
  if (season) return season;
  if (save.waiting?.length) return save.waiting.at(-1).id;
  if (now && !now.held && !PARTIES[now.id]?.from) return now.id;
  const last = now?.held ? now.id : past.at(-1)?.id;
  const free = ANY_DAY.filter(id => id !== last);
  return (free.length ? free : ANY_DAY).reduce((a, b) => (when(b) < when(a) ? b : a));
  function when(id) { return now?.held && now.id === id ? now.held : lately(id); }
}

/** Three pictures for the rocket: what she has drawn least lately comes first. */
export function picksFor(need, recent = []) {
  if (!need?.pick) return [];
  const age = id => recent.lastIndexOf(id);
  return [...need.pick].sort((a, b) => age(a) - age(b)).slice(0, 2);
}
export const personArt = (who, pose) => ART + 'people/' + who + '/' + pose + '.webp';
