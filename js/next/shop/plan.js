// Rayna's shop: what is on the shelf, who comes in, and what they ask for. Pure, no DOM.
const ART = 'assets/art/final/';
const SHOP = ART + 'next/shop/';

export const GOODS = Object.freeze(['mango', 'banana', 'apple', 'milk', 'honey', 'fish', 'carrot', 'bread', 'ladoo', 'broccoli', 'roti', 'cookie',
  'slime', 'creme', 'orange', 'grapes', 'strawberry', 'melon']);
export const goodArt = id => SHOP + id + '.webp';
export const shopArt = id => SHOP + id + '.webp';
export const GOOD_COLOR = Object.freeze({ mango: '#f4a62a', banana: '#f6d04a', apple: '#e2453c', milk: '#dbe9f7', honey: '#e79a1f', fish: '#8fb3cf',
  carrot: '#f07d2b', bread: '#d99a52', ladoo: '#eaa92f', broccoli: '#5fa552', roti: '#e4c188', cookie: '#b9783f',
  slime: '#6fd04a', creme: '#6b4632', orange: '#f28c28', grapes: '#8a4fa8', strawberry: '#e23b4a', melon: '#ef5a63' });

// A toy that sneaks through dressed as one of the goods.
export const SNEAKS = Object.freeze({
  mango: { toy: 'spider', art: 'spider-sneak', caught: 'spider-caught' },
  banana: { toy: 'kitty', art: 'kitty-sneak', caught: 'kitty-caught' },
  milk: { toy: 'bear', art: 'bear-sneak', caught: 'bear-caught' },
  bread: { toy: 'chellar', art: 'chellar-sneak', caught: 'chellar-roll' },
});

const person = id => pose => ART + 'people/' + id + '/' + pose + '.webp';
// `stars`: the good each visit is about. It must be in the order, and it drives the ending.
export const GUESTS = Object.freeze({
  ba: { word: 'BA', art: person('ba'), stars: ['mango', 'slime'], also: ['ladoo', 'roti', 'milk', 'apple', 'orange'], ask: 'ordering', look: 'looking', happy: 'clapping', puzzled: 'looking' },
  dada: { word: 'DADA', art: person('dada'), stars: ['banana', 'ladoo', 'slime'], also: ['milk', 'roti', 'mango', 'apple'], ask: 'ordering', look: 'looking', happy: 'laughing', puzzled: 'looking' },
  daddy: { word: 'DADDY', art: person('daddy'), stars: ['cookie'], also: ['milk', 'bread', 'broccoli', 'apple', 'creme', 'melon'], ask: 'ordering', look: 'looking', happy: 'proud', puzzled: 'looking' },
  mama: { word: 'MAMA', art: person('mama'), stars: ['broccoli', 'carrot'], also: ['milk', 'bread', 'apple', 'fish', 'grapes', 'strawberry'], ask: 'ordering', look: 'looking', happy: 'clapping', puzzled: 'crosseyed' },
  veer: { word: 'VEER', art: person('veer'), stars: ['slime', 'apple', 'bread'], also: ['banana', 'cookie', 'milk', 'creme'], ask: 'ordering', look: 'looking', happy: 'kite-cheer', puzzled: 'looking' },
  hiralba: { word: 'BA', art: person('hiralba'), stars: ['roti'], also: ['mango', 'milk', 'carrot', 'orange'], ask: 'ordering', look: 'looking', happy: 'cheer', puzzled: 'looking' },
  ishan: { word: 'ISHAN', art: person('ishan'), stars: ['cookie', 'slime'], also: ['banana', 'milk', 'creme', 'strawberry'], ask: 'ordering', look: 'looking', happy: 'kite-cheer', puzzled: 'looking', small: true },
  bear: { word: 'BEAR', art: pose => ART + 'ice-cream-shop/bear-' + pose + '.webp', stars: ['honey'], also: ['apple', 'fish', 'bread'], ask: 'ordering', look: 'ordering', happy: 'tasting', puzzled: 'ordering', small: true },
  chellar: { word: 'CAT', art: pose => ART + 'ice-cream-shop/chellar-' + pose + '.webp', stars: ['fish'], also: ['milk'], ask: 'ordering', look: 'ordering', happy: 'tasting', puzzled: 'ordering', small: true },
});
/** Where the coin is in the picture of each of them paying, as shares of that picture. */
export const COIN_IN_HAND = Object.freeze({ ba: [.164, .658], dada: [.164, .653], daddy: [.163, .655], mama: [.163, .618], veer: [.163, .609], hiralba: [.159, .616], ishan: [.162, .795], bear: [.139, .706], chellar: [.129, .726] });
export const GUEST_IDS = Object.freeze(Object.keys(GUESTS));

/** What somebody carries to her counter: how many kinds, how many things. It grows with her
 * `price` rung in numbers.js. `sneak`: how often a toy tries to come through as one of them. */
export const LEVELS = Object.freeze([
  { kinds: [2], total: [3, 3], sneak: .6 },
  { kinds: [2], total: [3, 4], sneak: .6 },
  { kinds: [2, 3], total: [3, 5], sneak: .6 },
  { kinds: [3], total: [4, 5], sneak: .6 },
  { kinds: [3], total: [4, 5], sneak: .6 },
]);

const pick = (list, rnd) => list[Math.floor(rnd() * list.length) % list.length];
function shuffled(list, rnd) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)) % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** What one customer has chosen and brings to be scanned. `first`: the very first sale is always
 * the same plain good one: Ba, two mangoes and a banana, one coin each. */
export function planOrder({ who, level = 0, first = false, rnd = Math.random, lastStar = null, mark = 'draw', sneaks = true } = {}) {
  const guest = GUESTS[who] || GUESTS.ba, at = Math.max(0, Math.min(LEVELS.length - 1, level | 0)), L = LEVELS[at];
  if (first) return { who: 'ba', star: 'mango', lines: [{ good: 'mango', count: 2 }, { good: 'banana', count: 1 }], sneak: null, mark: 'draw', level: 0 };
  const stars = guest.stars.length > 1 && lastStar ? guest.stars.filter(s => s !== lastStar) : guest.stars;
  const star = pick(stars, rnd);
  const kinds = pick(L.kinds, rnd);
  const total = L.total[0] + Math.floor(rnd() * (L.total[1] - L.total[0] + 1));
  const names = [star, ...shuffled(guest.also.filter(g => g !== star), rnd).slice(0, kinds - 1)];
  const lines = names.map(good => ({ good, count: 1 }));
  for (let left = Math.max(0, total - lines.length), i = 0; left > 0; left--, i++) lines[i % lines.length].count++;
  const disguises = names.filter(g => SNEAKS[g] && SNEAKS[g].toy !== who);
  const sneakGood = sneaks && disguises.length && rnd() < L.sneak ? pick(disguises, rnd) : null;
  const sneak = sneakGood ? { good: sneakGood, at: Math.floor(rnd() * lines.find(l => l.good === sneakGood).count), ...SNEAKS[sneakGood] } : null;
  return { who: GUESTS[who] ? who : 'ba', star, lines, sneak, mark, level: at };
}
/** Their things as they lie on the counter, one after another, with a dressed-up toy among them. */
export function beltOf(order) {
  const s = order.sneak; return order.lines.flatMap(l => { const row = Array.from({ length: l.count }, () => ({ good: l.good, sneak: null })); if (s?.good === l.good) row.splice(Math.min(s.at, row.length), 0, { good: null, sneak: s }); return row; });
}

/** Two people to choose between: not the one just served, and someone new when possible. */
export function nextGuests(served = [], rnd = Math.random) {
  const last = served.at(-1), recent = new Set(served.slice(-4));
  const fresh = shuffled(GUEST_IDS.filter(id => !recent.has(id)), rnd), rest = shuffled(GUEST_IDS.filter(id => recent.has(id) && id !== last), rnd);
  return [...fresh, ...rest].slice(0, 2);
}

/** Draw on it, write their name, or hand over a bag she made before: her pictures come
 * back into use, and not every customer needs the same last step. */
export function markFor(who, servedCount, wordReady, hasOld = false) {
  const word = GUESTS[who]?.word || '', turn = servedCount % 4;
  if (turn === 1 && wordReady && word) return 'word';
  return turn === 3 && hasOld ? 'again' : 'draw';
}
