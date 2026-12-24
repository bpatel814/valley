// Rayna's shop: what is on the shelf, who comes in, and what they ask for. Pure, no DOM.
const ART = 'assets/art/final/';
const SHOP = ART + 'next/shop/';

export const GOODS = Object.freeze(['mango', 'banana', 'apple', 'milk', 'honey', 'fish', 'carrot', 'bread', 'ladoo', 'broccoli', 'roti', 'cookie']);
export const goodArt = id => SHOP + id + '.webp';
export const shopArt = id => SHOP + id + '.webp';
export const GOOD_COLOR = Object.freeze({ mango: '#f4a62a', banana: '#f6d04a', apple: '#e2453c', milk: '#dbe9f7', honey: '#e79a1f', fish: '#8fb3cf',
  carrot: '#f07d2b', bread: '#d99a52', ladoo: '#eaa92f', broccoli: '#5fa552', roti: '#e4c188', cookie: '#b9783f' });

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
  ba: { word: 'BA', art: person('ba'), stars: ['mango'], also: ['ladoo', 'roti', 'milk', 'apple'], ask: 'ordering', look: 'looking', happy: 'clapping', puzzled: 'looking' },
  dada: { word: 'DADA', art: person('dada'), stars: ['banana', 'ladoo'], also: ['milk', 'roti', 'mango', 'apple'], ask: 'ordering', look: 'looking', happy: 'laughing', puzzled: 'looking' },
  daddy: { word: 'DADDY', art: person('daddy'), stars: ['cookie'], also: ['milk', 'bread', 'broccoli', 'apple'], ask: 'ordering', look: 'looking', happy: 'proud', puzzled: 'looking' },
  mama: { word: 'MAMA', art: person('mama'), stars: ['broccoli', 'carrot'], also: ['milk', 'bread', 'apple', 'fish'], ask: 'ordering', look: 'looking', happy: 'clapping', puzzled: 'crosseyed' },
  veer: { word: 'VEER', art: person('veer'), stars: ['apple', 'bread'], also: ['banana', 'cookie', 'milk'], ask: 'ordering', look: 'looking', happy: 'kite-cheer', puzzled: 'looking' },
  hiralba: { word: 'BA', art: person('hiralba'), stars: ['roti'], also: ['mango', 'milk', 'carrot'], ask: 'ordering', look: 'looking', happy: 'cheer', puzzled: 'looking' },
  ishan: { word: 'ISHAN', art: person('ishan'), stars: ['cookie'], also: ['banana', 'milk'], ask: 'ordering', look: 'looking', happy: 'kite-cheer', puzzled: 'looking', small: true },
  bear: { word: 'BEAR', art: pose => ART + 'ice-cream-shop/bear-' + pose + '.webp', stars: ['honey'], also: ['apple', 'fish', 'bread'], ask: 'ordering', look: 'ordering', happy: 'tasting', puzzled: 'ordering', small: true },
  chellar: { word: 'CAT', art: pose => ART + 'ice-cream-shop/chellar-' + pose + '.webp', stars: ['fish'], also: ['milk'], ask: 'ordering', look: 'ordering', happy: 'tasting', puzzled: 'ordering', small: true },
});
export const GUEST_IDS = Object.freeze(Object.keys(GUESTS));

/** How hard an order is. Rises only on her own clean orders; see `afterOrder`. */
export const LEVELS = Object.freeze([
  { kinds: [1], total: [2, 2], shelf: 3, sneak: .0, ticks: true, folds: false, short: false },
  { kinds: [1, 2], total: [2, 3], shelf: 4, sneak: .7, ticks: true, folds: false, short: false },
  { kinds: [2], total: [3, 4], shelf: 5, sneak: .6, ticks: false, folds: false, short: false },
  { kinds: [2, 3], total: [4, 5], shelf: 6, sneak: .6, ticks: false, folds: true, short: true },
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
  return { who, star, lines, shelf, sneak, mark, level: Math.max(0, Math.min(LEVELS.length - 1, level | 0)), short: L.short && rnd() < .5 };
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

/** Two orders in a row done by herself move her up; two in a row that needed the helper's
 * hand move her down. One mistake she fixes herself is her own work and never counts against her. */
export function afterOrder({ level = 0, clean = 0, helped = 0 } = {}, { shown = 0 } = {}) {
  if (shown > 0) {
    const h = helped + 1;
    return h >= 2 ? { level: Math.max(0, level - 1), clean: 0, helped: 0 } : { level, clean: 0, helped: h };
  }
  const c = clean + 1;
  return c >= 2 && level < LEVELS.length - 1 ? { level: level + 1, clean: 0, helped: 0 } : { level, clean: Math.min(c, 2), helped: 0 };
}

/** Two people to choose between: not the one just served, and someone new when possible. */
export function nextGuests(served = [], rnd = Math.random) {
  const last = served.at(-1), recent = new Set(served.slice(-4));
  const fresh = shuffled(GUEST_IDS.filter(id => !recent.has(id)), rnd), rest = shuffled(GUEST_IDS.filter(id => recent.has(id) && id !== last), rnd);
  return [...fresh, ...rest].slice(0, 2);
}

/** Draw, then a name tag, then draw: both hands get work. Short names first. */
export function markFor(who, servedCount, wordReady) {
  const word = GUESTS[who]?.word || '';
  return wordReady && word && servedCount % 2 === 1 ? 'word' : 'draw';
}
