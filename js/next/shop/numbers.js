// The number play in Rayna's shop. Pure, no DOM: which kind of number thinking a visit asks
// for, how hard it is right now for her, and what is true of the things on the counter.
//
// Counting to five was the whole game until Dec 24. She counts to 20 easily, so counting is
// now the way in and these are the point. Every one is done with things before any numeral.
//   list     a plain sale: scan what they chose and see what it comes to
//   count    count out a bigger amount and know it as five-and-some, ten-and-some
//   join     two groups slide together in front of her: which box fits them all
//   more     one more, two more, one less, the same as somebody else has
//   compare  see which has the most (or the fewest) without counting each one
//   ways     make one amount out of two parts, then find another way
//   ten      how many more fill it up (make five, make ten)
//   take     some went away: how many are left under the cloth
//   share    deal them out so everybody has the same, and spot the one left over
//   price    put in exactly the coins it costs, with a five-coin that is worth five
import { GUESTS, GOODS, planOrder } from './plan.js';
import { tagsFor, totalOf, paysBy } from './price.js';

export const SKILLS = Object.freeze(['list', 'count', 'join', 'more', 'compare', 'ways', 'ten', 'take', 'share', 'price']);

/** Each rung, easiest first. A new save starts low but not at counting to three. */
export const RUNGS = Object.freeze({
  // rungs of `list` are LEVELS in plan.js
  list: Array.from({ length: 5 }, (_, i) => ({ level: i })),
  // She counts to twenty: one order under ten to learn what is asked, and then ten and some more.
  count: [
    { want: [6, 9], stock: [1], hide: false },
    { want: [11, 14], stock: [1, 5, 10], hide: false },
    { want: [12, 17], stock: [1, 5, 10], hide: false },
    { want: [13, 19], stock: [1, 5, 10], hide: true },
    { want: [16, 20], stock: [1, 5, 10], hide: true },
  ],
  join: [
    { sum: [4, 5], cover: false },
    { sum: [5, 7], cover: false },
    { sum: [6, 9], cover: false },
    { sum: [6, 9], cover: true },
    { sum: [9, 12], cover: true },
  ],
  more: [
    { base: [2, 4], d: [1], loose: false },
    { base: [4, 6], d: [1, 0], loose: false },
    { base: [4, 7], d: [-1, 1], loose: false },
    { base: [4, 7], d: [1, 2, -1], loose: true },
    { base: [6, 8], d: [2, 1, -1], loose: true },
  ],
  compare: [
    { piles: 2, max: 6, gap: 3, fewest: false, cover: false },
    { piles: 2, max: 7, gap: 2, fewest: true, cover: false },
    { piles: 3, max: 8, gap: 2, fewest: true, cover: false },
    { piles: 3, max: 9, gap: 1, fewest: true, cover: false },
    { piles: 3, max: 9, gap: 1, fewest: true, cover: true },
  ],
  ways: [{ n: 4 }, { n: 5 }, { n: 6 }, { n: 8 }, { n: 10 }],
  ten: [
    { cells: 5, gap: [1, 3] },
    { cells: 10, gap: [2, 3] },
    { cells: 10, gap: [3, 5] },
    { cells: 10, gap: [5, 7] },
    { cells: 20, gap: [3, 8] },
  ],
  take: [
    { start: [3, 4], gone: [1, 1] },
    { start: [4, 5], gone: [1, 2] },
    { start: [5, 7], gone: [2, 3] },
    { start: [7, 9], gone: [2, 4] },
    { start: [9, 10], gone: [3, 6] },
  ],
  share: [
    { plates: 2, sizes: [6] },
    { plates: 2, sizes: [8, 10] },
    { plates: 3, sizes: [6] },
    { plates: 2, sizes: [5, 7, 9] },
    { plates: 3, sizes: [9, 10, 7] },
  ],
  // `top`: the dearest thing in the shop. `extra`: coins they put down that are not needed, so
  // that stopping is hers. On the first rung it is exactly right and the drawer shuts itself. On the
  // second the drawer has as many places as it costs, and what is over goes back to them. From the
  // third there are no places to fill any more: she counts, and she stops.
  price: [
    { top: 1, extra: 0, fives: 0 },
    { top: 2, extra: 2, fives: 0 },
    { top: 2, extra: 1, fives: 1 },
    { top: 3, extra: 2, fives: 1 },
    { top: 3, extra: 1, fives: 2 },
  ],
});

/** Whose habit is which kind. Anybody can bring any of them while it is new to her; later each
 * brings back what is part of who they are. */
export const HABITS = Object.freeze({
  ba: ['count', 'join', 'ten', 'list'],  // counts in Gujarati, always for the whole family
  dada: ['join', 'count', 'list'],       // brings some, and then some more

  veer: ['more', 'list'],                // wants more than Dada
  ishan: ['more', 'share'],              // wants what Veer has
  mama: ['share', 'count', 'join', 'ways'], // has two boys to keep happy, and a party to feed: ten and some more
  daddy: ['take', 'count', 'join', 'list'], // cookies vanish near him, however many he buys
  hiralba: ['ten', 'ways', 'count'],    // a whole stack of roti
  bear: ['compare', 'join', 'take'],    // wants the most
  chellar: ['list', 'take', 'compare'],  // helps himself
});
export const GUJARATI = new Set(['ba', 'dada', 'hiralba']);
/** The person each "more, less, the same" is measured against. */
export const BESIDE = Object.freeze({ veer: 'dada', ishan: 'veer', dada: 'veer' });
/** Who the second little group comes from when two groups are put together. */
export const WITH = Object.freeze({ dada: 'ba', ba: 'dada', mama: 'daddy', daddy: 'mama', bear: 'chellar' });
const BOTH = ['veer', 'ishan'], THREE = ['veer', 'ishan', 'bear'];

const at = (list, i) => list[Math.max(0, Math.min(list.length - 1, i | 0))];
const between = ([a, b], rnd) => a + Math.floor(rnd() * (b - a + 1)) % (b - a + 1);
const pick = (list, rnd) => list[Math.floor(rnd() * list.length) % list.length];

// ------------------------------------------------------------------ one visit's play
/** The things on the counter for this visit. `ways`: splits already found, per amount. */
export function planJob(skill, rung, { who = 'ba', star = 'mango', rnd = Math.random, ways = {}, avoid = null, taste = false } = {}) {
  const R = at(RUNGS[skill] || RUNGS.count, rung), step = Math.max(0, Math.min(RUNGS[skill].length - 1, rung | 0));
  const base = { skill, step, good: star };
  // The same amount twice running is the same picture twice running.
  const fresh = range => { let n = between(range, rnd); if (n === avoid) n = n < range[1] ? n + 1 : Math.max(range[0], n - 1); return n; };
  // In Gujarati she is only asked for numbers she knows by name: the grandparents stop at ten.
  if (skill === 'count' && step && GUJARATI.has(who)) return { ...base, want: fresh([6, 10]), cells: 10, stock: [1, 5], hide: R.hide };
  if (skill === 'count') { const want = fresh(R.want); return { ...base, want, cells: want > 10 || R.stock.includes(10) ? 20 : 10, stock: [...R.stock], hide: R.hide }; }
  if (skill === 'join') {
    const want = taste ? 4 : fresh(R.sum), low = Math.max(1, want - 6), a = taste ? 2 : low + Math.floor(rnd() * (Math.min(6, want - 1) - low + 1)) % (Math.min(6, want - 1) - low + 1), at = Math.floor(rnd() * 3) % 3;
    return { ...base, a, b: want - a, want, boxes: [0, 1, 2].map(i => want - at + i), pair: [who, WITH[who] || 'dada'], cover: R.cover, cells: want, seed: 1 + Math.floor(rnd() * 9999) };
  }
  if (skill === 'more') {
    const other = BESIDE[who] || 'dada', n = fresh(R.base), d = pick(R.d, rnd), want = Math.max(1, n + d);
    return { ...base, who, other, base: n, d: want - n, want, cells: Math.min(10, Math.max(n, want) + 1), stock: [1], loose: R.loose };
  }
  if (skill === 'compare') {
    const fewest = R.fewest && who !== 'bear' && rnd() < .6, top = R.max - Math.floor(rnd() * 2), piles = [top];
    for (let k = 1; k < R.piles; k++) piles.push(Math.max(1, piles[k - 1] - R.gap - (rnd() < .3 ? 1 : 0)));
    const order = piles.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)) % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    const mixed = order.map(i => piles[i]), want = fewest ? Math.min(...mixed) : Math.max(...mixed);
    return { ...base, piles: mixed, fewest, want, cover: R.cover, seed: 1 + Math.floor(rnd() * 9999) };
  }
  if (skill === 'ways') {
    const others = ['mango', 'apple', 'cookie', 'ladoo', 'carrot'].filter(g => g !== star);
    return { ...base, want: R.n, cells: R.n, goods: [star, pick(others, rnd)], found: [...(ways[R.n] || [])] };
  }
  if (skill === 'ten') { const gap = fresh(R.gap); return { ...base, cells: R.cells, want: R.cells, base: R.cells - gap, stock: [1, 2, 3, 4, 5] }; }
  if (skill === 'take') { const start = fresh(R.start), gone = Math.min(start - 1, between(R.gone, rnd)); return { ...base, start, gone, want: start - gone, cells: Math.min(10, start), stock: [1], thief: who === 'daddy' || who === 'chellar' || who === 'bear' ? who : 'daddy' }; }
  if (skill === 'share') { const n = pick(R.sizes, rnd), plates = (R.plates === 3 ? THREE : BOTH); return { ...base, n, plates: [...plates], each: Math.floor(n / plates.length), left: n % plates.length, cells: Math.min(6, Math.floor(n / plates.length) + 2) }; }
  return null;
}
/** Which ones are too many: `n` worth of them, last ones first, and exactly so whenever her coins allow it. */
export function tooMany(items, n) {
  const rest = [...items].reverse(), out = [], take = i => { const [p] = rest.splice(i, 1); out.push(p); n -= p.coin || 1; };
  for (let i; n >= 5 && (i = rest.findIndex(p => p.coin === 5)) >= 0;) take(i); for (let i; n > 0 && (i = rest.findIndex(p => p.coin !== 5)) >= 0;) take(i); while (n > 0 && rest.length) take(0);
  return out;
}
/** What they put on the counter to pay `total` with. It can always pay exactly. */
export function planPrice(rung, total) {
  const step = Math.max(0, Math.min(RUNGS.price.length - 1, rung | 0)), R = RUNGS.price[step], useful = Math.min(R.fives, Math.floor(total / 5));
  const fives = Math.max(useful, R.fives && step > 2 ? 1 : 0), ones = Math.max(0, total - useful * 5) + R.extra;
  return { skill: 'price', step, good: null, want: total, cells: step < 2 ? total : 10, purse: [...Array(fives).fill(5), ...Array(Math.min(12 - fives, ones)).fill(1)] };
}

/** One customer's whole visit: a plain sale, or one of the plays above and then its sale. */
export function planVisit({ who, skill = 'list', skills = {}, first = false, sales = 9, rnd = Math.random, lastStar = null, mark = 'draw', ways = {}, avoid = null } = {}) {
  const roll = rnd(), rung = sales === 0 ? 0 : cleanSkill(skills.price).at, done = order => ({ ...order, by: paysBy(totalOf(order), sales, roll) });
  if (first || skill === 'list') { const order = planOrder({ who, level: rung, first, rnd, lastStar, mark, sneaks: sales > 0 }); return done({ ...order, cost: tagsFor(order.lines, first ? 1 : RUNGS.price[rung].top), skill: 'list', job: null }); }
  const guest = GUESTS[who], stars = guest.stars.length > 1 && lastStar ? guest.stars.filter(s => s !== lastStar) : guest.stars, star = pick(stars, rnd);
  const job = planJob(skill, cleanSkill(skills[skill]).at, { who, star, rnd, ways, avoid, taste: skill === 'join' && !cleanSkill(skills.join).tries && !cleanSkill(skills.join).at });
  return done({ who, star, lines: [{ good: star, count: Math.max(1, Math.min(20, job.want || job.n || 1)) }], sneak: null, mark, level: 0, cost: { [star]: 1 }, skill, job });
}
/** A newcomer sees a few plain sales first. After that every other customer is a plain one. */
export function nextPlay(who, nums, { not = null, rnd = Math.random } = {}) {
  // One small taste of a sum while the shop is still new: two and two, with the things themselves.
  if (tasteDue(nums) && not !== 'join') return 'join';
  if ((nums.sales || 0) < PLAIN || nums.last !== 'list' && not !== 'list') return 'list';
  return nextSkill(who, nums.skills, { log: nums.log, not, rnd });
}
export const PLAIN = 3;
export const tasteDue = nums => { const n = nums.sales || 0; return n >= 2 && n < 6 && !cleanSkill(nums.skills?.join).tries; };

// ------------------------------------------------------------------ is it right, and if not, why
/** `trays`: how much is in each of her trays (or on each plate); `pile`: still to deal out. */
export function checkJob(job, { trays = [], pile = 0, chosen = -1, goods = [] } = {}) {
  const have = trays[0] || 0;
  if (job.skill === 'compare') return chosen < 0 ? { ok: false, empty: true } : { ok: job.piles[chosen] === job.want, chosen };
  if (job.skill === 'join') return chosen < 0 ? { ok: false, empty: true } : { ok: job.boxes[chosen] === job.want, chosen, over: Math.max(0, job.want - job.boxes[chosen]), under: Math.max(0, job.boxes[chosen] - job.want) };
  if (job.skill === 'share') {
    if (pile > job.left) return { ok: false, pile, empty: trays.every(n => !n) };
    const most = Math.max(...trays), least = Math.min(...trays);
    return { ok: most === least && pile === job.left, pile, uneven: most !== least, most: trays.indexOf(most), least: trays.indexOf(least), over: most - least };
  }
  if (job.skill === 'ways') {
    if (have !== job.want) return { ok: false, under: job.want - have, empty: !have };
    const a = goods.filter(g => g === job.goods[0]).length;
    if (!a || a === have) return { ok: false, one: true };
    return { ok: true, split: a, again: job.found.includes(a) && job.found.length < job.want - 1 };
  }
  return { ok: have === job.want, have, empty: !have, over: Math.max(0, have - job.want), under: Math.max(0, job.want - have) };
}

// ------------------------------------------------------------------ what she can do by herself
export function cleanSkill(s) { const n = (v, top) => Math.max(0, Math.min(top, Math.floor(Number(v)) || 0)); return { at: n(s?.at, 4), clean: n(s?.clean, 9), helped: n(s?.helped, 9), tries: n(s?.tries, 1e6), alone: n(s?.alone, 1e6), last: n(s?.last, 1e6) }; }
/**
 * Up only on her own first-try work: at once from the first rung, after two in a row later.
 * Something she repaired herself is good work and keeps the rung. Two in a row where the
 * hand showed her, or that took many tries, step back a rung. Nothing ever announces it.
 */
export function afterJob(skill, state, { missed = 0, shown = 0, peeks = 0, visit = 0 } = {}) {
  const s = cleanSkill(state), top = RUNGS[skill].length - 1, own = shown === 0 && missed === 0, stuck = shown > 0 || missed >= 3;
  const next = { ...s, tries: s.tries + 1, alone: s.alone + (own ? 1 : 0), last: visit };
  if (stuck) { next.clean = 0; next.helped = s.helped + 1; if (next.helped >= 2) { next.at = Math.max(0, s.at - 1); next.helped = 0; } return next; }
  next.helped = 0;
  if (!own || peeks > 1) { next.clean = 0; return next; }
  next.clean = s.clean + 1;
  if (next.clean >= (s.at === 0 ? 1 : skill === 'price' ? 3 : 2) && s.at < top) { next.at = s.at + 1; next.clean = 0; }
  return next;
}
/** The kinds of number play, in the order she meets them. */
export const LADDER = Object.freeze(['more', 'count', 'join', 'share', 'take', 'ten', 'compare', 'ways']);
/** She knows a kind once she has done it three times all by herself, or has met it often enough. */
export const knows = s => { const k = cleanSkill(s); return k.alone >= 3 || k.tries >= 6; };
/**
 * One new kind at a time. It comes back with the next number customers until she knows it, with
 * one she is good at in between, and only then somebody brings the next kind. When all of
 * them are known, the one she met longest ago comes, sooner from somebody whose habit it is.
 * `log`: what she did, oldest first. `not`: what the other one in the queue already brings.
 */
export function nextSkill(who, skills = {}, { log = [], not = null, rnd = Math.random } = {}) {
  const done = log.map(e => e.skill).filter(k => LADDER.includes(k)), last = done.at(-1), fresh = LADDER.find(k => !knows(skills[k])), old = LADDER.filter(k => k !== fresh && k !== not && knows(skills[k]));
  const back = old.filter(k => k !== last || old.length === 1).map(k => ({ k, when: done.lastIndexOf(k) - (HABITS[who]?.includes(k) ? 1.5 : 0) + rnd() * .5 })).sort((a, b) => a.when - b.when)[0]?.k;
  // Ten and some more is asked for in English: once she has met counting out twice, a grandparent,
  // who stops at ten, leaves the next one to somebody else.
  if (fresh === 'count' && cleanSkill(skills.count).at && cleanSkill(skills.count).tries > 1 && GUJARATI.has(who)) return back || 'list';
  // Twice running, one she is good at, and then again: soon enough to feel it getting easier.
  if (fresh && (!back || fresh !== not && !(last === fresh && done.at(-2) === fresh))) return fresh;
  return back || 'list';
}

// ------------------------------------------------------------------ ten coins, and what they buy
export const THINGS = Object.freeze(['parrot', 'radio', 'fishbowl', 'disco', 'gumballs', 'lantern', 'catbed', 'bubbles', 'chime', 'pinwheels', 'train', 'dholak']);
export const treatCost = owned => (owned < 2 ? 10 : owned < 5 ? 20 : 30);
export const treatsOffered = owned => THINGS.filter(t => !owned.includes(t)).slice(0, 2);

// ------------------------------------------------------------------ a saved job, checked
export function cleanJob(job, order) {
  if (!job || !SKILLS.includes(job.skill) || job.skill === 'list') return null;
  const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, j = { ...job, step: int(job.step, 0, 9) ? job.step : 0, good: GOODS.includes(job.good) ? job.good : order?.star || 'mango' };
  if (!int(j.want, 0, 20) && j.skill !== 'share') return null;
  if (j.skill === 'compare') return Array.isArray(j.piles) && j.piles.length >= 2 && j.piles.length <= 3 && j.piles.every(n => int(n, 1, 10)) && j.piles.includes(j.want) ? { ...j, seed: int(j.seed, 1, 99999) ? j.seed : 1 } : null;
  if (j.skill === 'share') return int(j.n, 2, 12) && Array.isArray(j.plates) && j.plates.length >= 2 && j.plates.length <= 3 && j.plates.every(p => GUESTS[p]) ? { ...j, each: Math.floor(j.n / j.plates.length), left: j.n % j.plates.length, cells: Math.min(6, Math.floor(j.n / j.plates.length) + 2) } : null;
  if (!int(j.cells, 1, 20)) return null;
  if (j.skill === 'join') return int(j.a, 1, 6) && int(j.b, 1, 6) && j.a + j.b === j.want && Array.isArray(j.boxes) && j.boxes.length === 3 && j.boxes.every(n => int(n, 1, 14)) && j.boxes.includes(j.want) && Array.isArray(j.pair) && j.pair.length === 2 && j.pair.every(p => GUESTS[p]) ? { ...j, seed: int(j.seed, 1, 99999) ? j.seed : 1 } : null;
  if (j.skill === 'more' && !GUESTS[j.who]) j.who = order?.who;
  if (j.skill === 'more' && !(GUESTS[j.other] && int(j.base, 1, 10) && j.want <= j.cells)) return null;
  if (j.skill === 'ways' && !(Array.isArray(j.goods) && j.goods.length === 2 && j.goods.every(g => GOODS.includes(g)) && j.want === j.cells && j.want <= 10)) return null;
  if (j.skill === 'ways') j.found = (Array.isArray(j.found) ? j.found : []).filter(n => int(n, 1, 9));
  if (j.skill === 'ten' && !(int(j.base, 0, 19) && j.want === j.cells)) return null;
  if (j.skill === 'take' && !(int(j.start, 2, 10) && j.gone === j.start - j.want && GUESTS[j.thief])) return null;
  if (j.skill === 'price') { if (!(Array.isArray(j.purse) && j.purse.length <= 12 && j.purse.every(c => c === 1 || c === 5) && j.purse.reduce((a, b) => a + b, 0) >= j.want)) return null; }
  else if (j.skill !== 'ways' && !(Array.isArray(j.stock) && j.stock.length && j.stock.every(n => int(n, 1, 10)))) return null;
  return j;
}
