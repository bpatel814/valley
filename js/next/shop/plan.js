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
export const GUEST_IDS = Object.freeze(Object.keys(GUESTS));

/** How hard an order to remember is (the `list` skill in numbers.js moves her along it).
 * `ticks`: the slip fills in as she bags. `folds`: it folds away and she remembers. */
export const LEVELS = Object.freeze([
  { kinds: [2], total: [3, 4], shelf: 4, sneak: .8, ticks: true, folds: false },
  { kinds: [2], total: [4, 5], shelf: 5, sneak: .6, ticks: false, folds: false },
  { kinds: [2, 3], total: [5, 6], shelf: 6, sneak: .6, ticks: false, folds: false },
  { kinds: [3], total: [5, 7], shelf: 6, sneak: .6, ticks: false, folds: true },
  { kinds: [3], total: [6, 8], shelf: 6, sneak: .6, ticks: false, folds: true },
]);

const pick = (list, rnd) => list[Math.floor(rnd() * list.length) % list.length];
function shuffled(list, rnd) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)) % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** One customer's whole visit. `first`: the very first order she ever takes is always the
 * same good one: Ba, two mangoes, and a spider who thinks he is a mango. */
export function planOrder({ who, level = 0, first = false, rnd = Math.random, lastStar = null, mark = 'draw' } = {}) {
  const guest = GUESTS[who] || GUESTS.ba, L = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, level | 0))];
  if (first) return { who: 'ba', star: 'mango', lines: [{ good: 'mango', count: 2 }], shelf: ['mango', 'banana', 'apple'], sneak: { good: 'mango', at: 1, ...SNEAKS.mango }, mark: 'draw', level: 0, short: false };
  const stars = guest.stars.length > 1 && lastStar ? guest.stars.filter(s => s !== lastStar) : guest.stars;
  const star = pick(stars, rnd);
  const kinds = pick(L.kinds, rnd);
  const total = L.total[0] + Math.floor(rnd() * (L.total[1] - L.total[0] + 1));
  const names = [star, ...shuffled(guest.also.filter(g => g !== star), rnd).slice(0, kinds - 1)];
  const lines = names.map(good => ({ good, count: 1 }));
  for (let left = Math.max(0, total - lines.length), i = 0; left > 0; left--, i++) lines[i % lines.length].count++;
  const others = shuffled(GOODS.filter(g => !names.includes(g)), rnd);
  const shelf = shuffled([...names, ...others.slice(0, Math.max(1, L.shelf - names.length))], rnd);
  const disguises = names.filter(g => SNEAKS[g] && SNEAKS[g].toy !== who);
  const sneakGood = disguises.length && rnd() < L.sneak ? pick(disguises, rnd) : null;
  const sneak = sneakGood ? { good: sneakGood, at: Math.floor(rnd() * lines.find(l => l.good === sneakGood).count), ...SNEAKS[sneakGood] } : null;
  return { who, star, lines, shelf, sneak, mark, level: Math.max(0, Math.min(LEVELS.length - 1, level | 0)), short: false };
}

export const wantedTotal = order => order.lines.reduce((n, line) => n + line.count, 0);

/** What is wrong with the bag, most useful thing first. Toys are not goods. */
export function checkBag(order, bag) {
  const have = {};
  for (const id of bag) have[id] = (have[id] || 0) + 1;
  const extra = [], missing = [];
  for (const [good, n] of Object.entries(have)) {
    const want = order.lines.find(line => line.good === good)?.count || 0;
    if (n > want) extra.push({ good, count: n - want, wanted: want });
  }
  for (const line of order.lines) if ((have[line.good] || 0) < line.count) missing.push({ good: line.good, count: line.count - (have[line.good] || 0) });
  return { ok: !extra.length && !missing.length, extra, missing };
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
