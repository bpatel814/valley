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

export const dayOf = date => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
// One final invitation. Keep every other id and its needs for saves, including the old roof.
const FIRST = '2026-12-26', LAST = '2027-01-03';
export function inSeason(party, date) {
  const day = dayOf(date);
  return party === 'newyear' && day >= FIRST && day <= LAST;
}

export const needsOf = id => PARTIES[id]?.needs || [];
/** What a room is told when she touches an empty place: exactly the thing its outline shows. */
export const askFor = need => Object.fromEntries(['word', 'id', 'act', 'who'].filter(key => need[key]).map(key => [key, need[key]]));
export const missing = now => needsOf(now?.id).filter(n => !now.made[n.kind]);
export const isReady = now => !!now && !missing(now).length;
export const wants = (now, kind, made) => {
  const need = needsOf(now?.id).find(n => n.kind === kind);
  if (made?.theirs && now?.made[kind] && !now.made[kind].theirs) return false;
  // Until she has carried it home, the latest one she makes is the one that comes. One the family
  // brought because a room was closed (standin.js) always makes way for hers.
  return !!need && (!now.made[kind] || now.made[kind].theirs || !now.made[kind].home && !now.made[kind].seen) && !now.held && (!need.word || made?.word === need.word) && (!need.id || made?.id === need.id);
};

/** Two stages at most: more than that is a fair, not a party. */
export const STAGES = 2;
// An actual visit may have an errand still in progress in another room. Just
// putting an untouched invitation on the map never starts one.
const begun = p => !p.held && (p.visits > 0 || Object.keys(p.made).length > 0);

/** Two stages, then the old waiting stack. Keep each finished or unused stage
 * intact off the map. A history entry alone would lose her picture and ink. */
export function arrange(save, date) {
  const saved = [save.now, save.also, ...[...(save.waiting || [])].reverse(), ...(save.resting || [])].filter(Boolean);
  // Keep the retired roof where Release 49 can still read the original ink.
  const parked = saved.filter(p => p.id === 'uttarayan').reverse();
  const all = saved.filter(p => p.id !== 'uttarayan');
  const stays = all.filter(begun);
  const up = stays.slice(0, STAGES), waiting = stays.slice(STAGES).reverse();
  const past = [...(save.past || [])];
  for (const { id, held } of all) {
    if (held && !past.some(p => p.id === id && p.day === held)) past.push({ id, day: held });
  }
  const invited = inSeason('newyear', date) && !past.some(p => p.id === 'newyear' && p.day >= FIRST);
  if (invited && up.length < STAGES && !stays.some(p => p.id === 'newyear')) {
    up.push(all.find(p => p.id === 'newyear' && !p.held) || { id: 'newyear', made: {}, visits: 0, day: '', held: '', times: 0 });
  }
  const resting = all.filter(p => !stays.includes(p) && !up.includes(p));
  const rank = p => !PARTIES[p.id]?.from ? 0 : inSeason(p.id, date) ? 2 : 1;
  return { up: up.sort((a, b) => rank(a) - rank(b)), waiting: waiting.concat(parked), resting, past };
}
/** Most days the big stage is empty. */
export const partyFor = (save, date) => arrange(save, date).up[0]?.id ?? null;

/** Three pictures for the rocket: what she has drawn least lately comes first. */
export function picksFor(need, recent = []) {
  if (!need?.pick) return [];
  const age = id => recent.lastIndexOf(id);
  return [...need.pick].sort((a, b) => age(a) - age(b)).slice(0, 2);
}
export const personArt = (who, pose) => ART + 'people/' + who + '/' + pose + '.webp';
