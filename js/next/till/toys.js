// The toy machine: who comes for a toy, what a toy can be like, and what is asked. Pure, no DOM.
//
// Somebody wants a toy: "Find something red!" She holds one of her own real toys to the glass,
// BEEP, and its twin comes out for them. The machine does not know what it saw: she tells it, by
// picking the picture that looks like the toy. Bear's ball can be seen on the screen, so there a
// wrong answer shows. Her own real toy only she can see: she is right.
import { GUESTS, shopArt } from '../shop/plan.js';

export const COLORS = Object.freeze({ red: '#ee4a3e', orange: '#fb9331', yellow: '#fdd23c', green: '#58b75b', blue: '#4a90dd', purple: '#a06ad6', pink: '#fb93bd', brown: '#ab7650', black: '#5b5862', white: '#ffffff' });
export const TRAITS = Object.freeze({ color: Object.keys(COLORS), shape: ['round', 'box', 'long'], feel: ['soft', 'hard'], on: ['wheels', 'feet', 'wings', 'none'], size: ['big', 'little'] });
export const PLAIN_TOY = Object.freeze({ color: 'white', shape: 'round', feel: 'soft', on: 'none', size: 'big' });

/** Bear's ball: he shows her how it goes, once. `is`: how it really looks. `ask`: the clear things about it. */
export const DEMO = Object.freeze({ who: 'bear', art: 'assets/art/final/next/till/toy-ball.webp', is: { color: 'red', shape: 'round', feel: 'hard', on: 'none', size: 'little' }, ask: ['color', 'shape'] });

/** Who comes for a toy, one after the other. */
export const CUSTOMERS = Object.freeze(['veer', 'mama', 'dada', 'ishan', 'ba', 'chellar', 'daddy', 'hiralba', 'bear']);
export const customerFor = served => (served < 1 ? DEMO.who : CUSTOMERS[(served - 1) % CUSTOMERS.length]);
export const askArt = who => GUESTS[who].art(GUESTS[who].ask);
/** In the ice cream shop these two are glad with their tongues out. Nobody eats a toy. */
const GLAD = { bear: 'assets/art/final/next/till/bear-glad.webp', chellar: 'assets/art/final/next/clinic/chellar-well.webp' };
export const happyArt = who => GLAD[who] || GUESTS[who].art(GUESTS[who].happy);
export const payArt = who => shopArt(who + '-pay');
export const paidArt = who => shopArt(who + '-gave');

/** What they would like, in turn: any toy, then one thing about it, later two. Things most
 * children have about. What they wish for is known already, so it is not asked again. */
export const WISHES = Object.freeze([[], ['color:red'], ['on:wheels'], ['color:blue'], ['feel:soft'], ['size:little'], ['color:yellow'], ['shape:round'], ['color:green'], ['feel:hard'], ['color:pink'],
  ['size:little', 'color:red'], ['size:big', 'feel:soft'], ['size:little', 'on:wheels'], ['size:little', 'color:blue'], ['feel:soft', 'color:brown'], ['size:little', 'color:yellow'], ['feel:hard', 'shape:round'], ['feel:soft', 'color:white']].map(w => Object.freeze(w.map(p => Object.freeze(p.split(':'))))));
/** After the last one they come round again, without the first few easy ones. */
export const wishFor = mine => WISHES[mine < WISHES.length ? mine : 1 + (mine - WISHES.length) % (WISHES.length - 1)];
/** The real toy in her hand when we show her how: one like the one they want, from the toys on the
 * blanket. Null: her teddy. Without a picture of such a toy, one is painted (`is`). */
const REAL_ONE = { red: 'ball', blue: 'car', yellow: 'duck', green: 'dino', wheels: 'car', feet: 'dino', round: 'ball', hard: 'blocks' };
export function inHand(wish) {
  const w = Object.fromEntries(wish), little = w.size === 'little'; if (!wish.length || w.feel === 'soft' && (!w.color || w.color === 'brown')) return null;
  const name = REAL_ONE[w.color] || !w.color && (REAL_ONE[w.on] || REAL_ONE[w.shape] || REAL_ONE[w.feel] || 'duck'); return name && w.feel !== 'soft' ? { toy: name, little } : { is: { ...PLAIN_TOY, ...w }, little };
}
export const wishLine = wish => (wish.length ? 'toy_find_' + wish.map(w => w[1]).join('_') : 'toy_yours');

/** What the machine wants to know about her own toy: two things at first, three later on, and
 * never what was wished for. */
export function asksFor(mine, wish = []) { const known = new Set(wish.map(w => w[0])); return ['color', 'on', 'shape', 'feel'].filter(t => !known.has(t)).slice(0, mine < 2 ? 2 : 3); }
/** The pictures to choose from. Colours always stand in the same place. */
export const choicesFor = trait => TRAITS[trait];
export const isRight = (demo, trait, value) => !demo || DEMO.is[trait] === value;

// ------------------------------------------------------------------ which one do they mean?
/** How many toys stand in the row, and how many things are told about the one they want. */
export const PICKING = Object.freeze([{ row: 2, clues: 1 }, { row: 3, clues: 1 }, { row: 3, clues: 2 }, { row: 4, clues: 2 }, { row: 4, clues: 3 }].map(Object.freeze));
const told = (is, t) => t !== 'on' || is.on !== 'none'; // nobody says "it has no wheels"
const EASY = ['color', 'on']; // seen from across the room; the rest joins later
export const fits = (is, clues) => clues.every(([t, v]) => is[t] === v);
const mixed = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** Somebody wants one of the toys she has made. Everything told is true of it, every clue is needed, and together
 * they fit nobody else in the row. Null when her toys are still too much alike. */
export function planPick(toys, level, rnd = Math.random, not = null) {
  const all = toys.filter(t => t.is).slice(-10); let want = PICKING[Math.max(0, Math.min(PICKING.length - 1, level | 0))];
  for (let row = Math.min(want.row, all.length), clues = want.clues; row >= 2; clues > 1 ? clues-- : row--) {
    for (let go = 0; go < 60; go++) {
      const line = mixed(all, rnd).slice(0, row), wants = line[Math.floor(rnd() * row) % row]; if (wants.id === not && all.length > 2) continue;
      const traits = mixed((level < 2 ? EASY : Object.keys(TRAITS)).filter(t => told(wants.is, t)), rnd).slice(0, clues).map(t => [t, wants.is[t]]); if (traits.length < clues) continue;
      if (line.filter(t => fits(t.is, traits)).length !== 1) continue;
      if (traits.some((_, i) => line.filter(t => fits(t.is, traits.filter((_, j) => j !== i))).length === 1)) continue;
      return { row: line.map(t => t.id), wants: wants.id, clues: traits };
    }
  }
  return null;
}
/** Found at the first try: the next one is a little harder. A few misses: a little easier. */
export function afterPick({ level = 0 }, misses) { return { level: Math.max(0, Math.min(PICKING.length - 1, level + (misses ? misses > 2 ? -1 : 0 : 1))) }; }

/** So many places on the shelf. When they are full there is a parade, and the shelf is free again. */
export const SHELF = 4;
/** What comes next: Bear's ball first, then her own toys. After every second new one somebody
 * wants one she has made already. */
export function nextUp(s, rnd = Math.random) {
  if (s.row >= SHELF) return { kind: 'parade' };
  const who = customerFor(s.served); if (!s.toys.length) return { kind: 'demo', who: DEMO.who };
  if (s.since >= 2) { const plan = planPick(s.toys, s.picking.level, rnd, s.lastPick); if (plan) return { kind: 'pick', who, plan }; }
  return { kind: 'yours', who, wish: wishFor(s.mine) };
}
