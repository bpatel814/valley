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
    { kind: 'picture', route: 'draw-along', id: 'partycake', label: 'Draw Bear’s cake' },
    { kind: 'word', route: 'words-room', word: 'BEAR', label: 'Write BEAR on the banner' },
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
/** Parties that stay shut. They keep their place in PARTIES: a save drops any party it does not find there. */
export const SHUT = new Set(['uttarayan']);
/** Is this date inside the party's own days? (New Year's runs over the end of the year.) */
export function inSeason(party, date) {
  const p = PARTIES[party]; if (!p?.from || SHUT.has(party)) return false;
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

/** Two stages at most: more than that is a fair, not a party. */
export const STAGES = 2;
const begun = p => !p.held && Object.keys(p.made).length > 0;
/**
 * Pure. Which parties are up on the home page today.
 *  - one she has put anything into stays until it has been held, however long that takes, and
 *    whatever else comes: nothing she has started is ever taken away;
 *  - the day it is held it stays up, to do again. Bear's and Chellar's go on standing there after that,
 *    with everything she made for them, until she puts something into another one: their surprise is one
 *    of the things she laughs at most, so she can always ask for the last one again;
 *  - a season's party is over the next day, and the next one of hers can be begun beside an old one;
 *  - a season's party comes in its own days, once. If one of hers is still being made, the two
 *    stand side by side;
 *  - with neither, there is one of the others, the one she has not had for longest.
 * `up` is in the order of the stages: the everyday one, then the season's.
 */
export function arrange(save, date) {
  const today = dayOf(date), saved = [save.now, save.also, ...[...(save.waiting || [])].reverse()].filter((p, i, list) => p && list.findIndex(q => q?.id === p.id) === i);
  // Keep closed parties in the save, outside both stages and the rotation.
  const parked = saved.filter(p => SHUT.has(p.id)), all = saved.filter(p => !SHUT.has(p.id));
  const old = all.filter(p => p.held && p.held !== today), busy = all.some(p => begun(p) || p.held === today),
    again = busy ? null : old.filter(p => !PARTIES[p.id]?.from).sort((a, b) => (b.held > a.held) - (b.held < a.held))[0] || null, over = old.filter(p => p !== again), past = [...(save.past || []), ...over.map(p => ({ id: p.id, day: p.held }))].slice(-12), here = all.filter(p => !over.includes(p));
  const lately = id => [...past].reverse().find(p => p.id === id)?.day || '', fresh = id => here.find(p => p.id === id) || { id, made: {}, visits: 0, day: '', held: '', times: 0 };
  const stays = here.filter(p => p.held || begun(p)), up = stays.slice(0, STAGES), waiting = stays.slice(STAGES).filter(begun).reverse();
  const season = SEASONAL.find(id => inSeason(id, date) && (!lately(id) || daysBetween(lately(id), today) > 60));
  if (season && up.length < STAGES && !stays.some(p => p.id === season)) up.push(fresh(season));
  if (!up.length || up.length === 1 && up[0] === again) {
    const last = again?.id || past.at(-1)?.id, free = ANY_DAY.filter(id => id !== last), idle = here.find(p => p !== again && !PARTIES[p.id]?.from);
    up.push(idle || fresh((free.length ? free : ANY_DAY).reduce((a, b) => (lately(b) < lately(a) ? b : a))));
  }
  const rank = p => !PARTIES[p.id]?.from ? 0 : inSeason(p.id, date) ? 2 : 1;
  return { up: up.sort((a, b) => rank(a) - rank(b)), waiting: [...waiting, ...parked], past };
}
/** The one on the big stage. */
export const partyFor = (save, date) => arrange(save, date).up[0].id;

/** Three pictures for the rocket: what she has drawn least lately comes first. */
export function picksFor(need, recent = []) {
  if (!need?.pick) return [];
  const age = id => recent.lastIndexOf(id);
  return [...need.pick].sort((a, b) => age(a) - age(b)).slice(0, 2);
}
export const personArt = (who, pose) => ART + 'people/' + who + '/' + pose + '.webp';
