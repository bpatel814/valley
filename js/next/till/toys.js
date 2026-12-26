// The toy machine: who comes for a toy, what they want, what it costs, and how they pay. Pure, no DOM.
//
// Somebody wants a toy: "Find something red!" She holds one of her own real toys in front of the
// machine and pushes the red button. BEEP. She draws it, sticks eyes on it and says how it goes, and
// it comes out alive. Then it is hers to sell: she makes the price, and they have to pay all of it.
import { GUESTS, shopArt } from '../shop/plan.js';

const TILL = 'assets/art/final/next/till/';
/** Bear comes first, with his ball: a round thing that is easy to draw. */
export const DEMO = Object.freeze({ who: 'bear', art: TILL + 'toy-ball.webp', ink: '#e2463f' });

/** Who comes for a toy, one after the other. */
export const CUSTOMERS = Object.freeze(['daddy', 'veer', 'dada', 'mama', 'ishan', 'ba', 'chellar', 'hiralba', 'bear']);
export const customerFor = served => (served < 1 ? DEMO.who : CUSTOMERS[(served - 1) % CUSTOMERS.length]);
/** In the ice cream shop these two are glad with their tongues out. Nobody eats a toy. */
const GLAD = { bear: TILL + 'bear-glad.webp', chellar: 'assets/art/final/next/clinic/chellar-well.webp' };
export const POSES = Object.freeze(['shock', 'run', 'ride', 'flop']);
/** Somebody in a pose: ask, look, happy, pay, paid, and the four silly ones. */
export function artOf(who, pose) {
  const g = GUESTS[who]; if (POSES.includes(pose)) return `${TILL}${who}-${pose}.webp`;
  return pose === 'pay' ? shopArt(who + '-pay') : pose === 'paid' ? shopArt(who + '-gave') : pose === 'happy' ? GLAD[who] || g.art(g.happy) : g.art(pose === 'look' ? g.look : g.ask);
}
/** The one who comes to fetch her on the first page is the one she finds here. */
export const happyArt = who => artOf(who, 'happy');

/** What they would like, in turn: any toy, then one thing about it, later two. Things most
 * children have about. A color they wish for is the crayon she finds in her hand. */
export const WISHES = Object.freeze([[], ['color:red'], ['on:wheels'], ['color:blue'], ['feel:soft'], ['size:little'], ['color:yellow'], ['shape:round'], ['color:green'], ['feel:hard'], ['color:pink'],
  ['size:little', 'color:red'], ['size:big', 'feel:soft'], ['size:little', 'on:wheels'], ['size:little', 'color:blue'], ['size:little', 'color:yellow'], ['feel:hard', 'shape:round']].map(w => Object.freeze(w.map(p => Object.freeze(p.split(':'))))));
/** After the last one they come round again, without the first easy one. */
export const wishFor = mine => WISHES[mine < WISHES.length ? mine : 1 + (mine - WISHES.length) % (WISHES.length - 1)];
export const wishLine = wish => (wish.length ? 'toy_find_' + wish.map(w => w[1]).join('_') : 'toy_show');
export const INKS = Object.freeze({ dark: '#3a2b28', red: '#e2463f', yellow: '#f2a51f', green: '#2f9e62', blue: '#2f7fd0', pink: '#c04fc4' });
export const inkFor = wish => INKS[wish.find(w => w[0] === 'color')?.[1]] || INKS.dark;
/** The real toy in the hand when we show her how: one like the one they want, from the toys on the blanket. Null: her teddy. */
const REAL_ONE = { red: 'ball', blue: 'car', yellow: 'duck', green: 'dino', wheels: 'car', round: 'ball', hard: 'blocks', little: 'duck', pink: 'elephant' };
export function inHand(wish) { const w = Object.fromEntries(wish); if (!wish.length || w.feel === 'soft') return null; return { toy: REAL_ONE[w.color] || REAL_ONE[w.on] || REAL_ONE[w.shape] || REAL_ONE[w.feel] || REAL_ONE[w.size], little: w.size === 'little' }; }

// ------------------------------------------------------------------ what does it cost?
export const DEAREST = 20;
/** How they take the price, while she is still making it. She sees at once what a big number does. */
export const moodFor = n => (n <= 3 ? 'happy' : n <= 7 ? 'ask' : n <= 12 ? 'look' : n < DEAREST ? 'shock' : 'flop');

/** How they pay. At first every coin is there. Then they try it on: one too few, more too few, a
 * button in place of a coin. Last the empty places are not shown any more, so only counting helps. */
export const PAYING = Object.freeze([{ short: 0 }, { short: 1 }, { fake: true }, { short: 2 }, { short: 1, bare: true }, { fake: true, bare: true }, { short: 3, bare: true }].map(Object.freeze));
/** `coins`: how many lie there. `fake`: which place has a button on it. `bare`: no empty places to see. */
export function planPay(price, level, rnd = Math.random) {
  const p = PAYING[Math.max(0, Math.min(PAYING.length - 1, level | 0))], short = Math.min(p.short || 0, price - 1);
  return { coins: price - short, fake: p.fake ? Math.floor(rnd() * price) % price : -1, bare: !!p.bare && price > 1 };
}
/** Caught at the first look: next time it is a little harder to see. */
export const afterPay = (level, misses) => Math.max(0, Math.min(PAYING.length - 1, level + (misses ? misses > 2 ? -1 : 0 : 1)));

// ------------------------------------------------------------------ which one can they buy?
/** How many toys stand in the row, how far apart the prices are, and whether the number is said. */
export const TAGS = Object.freeze([{ row: 2, gap: 3, said: true }, { row: 3, gap: 2, said: true }, { row: 3, gap: 1 }, { row: 4, gap: 1 }].map(Object.freeze));
const mixed = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** Somebody has so many coins, and one of her toys costs exactly that. Null when she has given them all the same price. */
export function planTag(toys, level, rnd = Math.random, not = null) {
  const T = TAGS[Math.max(0, Math.min(TAGS.length - 1, level | 0))], all = toys.filter(t => t.price > 0).slice(-12);
  for (let row = T.row; row >= 2; row--) for (let gap = T.gap; gap >= 1; gap--) for (let go = 0; go < 24; go++) {
    const line = []; for (const t of mixed(all, rnd)) if (line.length < row && line.every(o => Math.abs(o.price - t.price) >= gap)) line.push(t); if (line.length < row) continue;
    const wants = line[Math.floor(rnd() * row) % row]; if (wants.id === not && all.length > 2) continue; return { row: line.map(t => t.id), wants: wants.id, coins: wants.price, said: !!T.said };
  }
  return null;
}
export const afterTag = (level, misses) => Math.max(0, Math.min(TAGS.length - 1, level + (misses ? misses > 2 ? -1 : 0 : 1)));

/** So many places on the shelf. When they are full there is a parade, and the shelf is free again. */
export const SHELF = 4;
/** What comes next: Bear's ball first, then her own toys. After every second new one somebody
 * comes with coins for one she has made already. */
export function nextUp(s, rnd = Math.random) {
  if (s.row >= SHELF) return { kind: 'parade' };
  const who = customerFor(s.served); if (!s.toys.some(t => !t.is)) return { kind: 'demo', who: DEMO.who };
  if (s.since >= 2) { const plan = planTag(s.toys, s.tags, rnd, s.lastPick); if (plan) return { kind: 'pick', who, plan }; }
  return { kind: 'yours', who, wish: wishFor(s.mine) };
}
