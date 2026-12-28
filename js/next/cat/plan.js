// The cookie mystery, as rules. Pure: who is here, who did it, what Chellar was really up to.
//
// She paints the feet. In the night somebody walks to the cookies on those feet, so the
// marks across the floor are her own drawings. Everybody always blames Chellar. What he
// was doing is on the floor too: his prints go to the thing HE wanted.
export const catArt = name => `assets/art/final/next/cat/${name}.webp`;

// `size` is height against a grown-up. `tickle` is the sound they make about it.
export const PEOPLE = Object.freeze({
  chellar: { size: .5, bare: 'paw', joke: { sound: 'cub_roar' } },
  dada: { size: 1, joke: { sound: 'market_joke' } },
  veer: { size: .72, joke: { sound: 'boing' } },
  mama: { size: .95, joke: { sound: 'market_joke' } },
  daddy: { size: 1.02, joke: { sound: 'munch' } },
  bear: { size: .62, joke: { sound: 'boing' } },
  ba: { size: .94, joke: { sound: 'market_joke' } },
  ishan: { size: .56, joke: { sound: 'baby_laugh' } },
  hiralba: { size: .93, joke: { sound: 'market_joke' } },
  rayna: { size: .68, joke: { sound: 'snore' } },
});
export const IDS = Object.freeze(Object.keys(PEOPLE));
export const GUESTS = Object.freeze(IDS.filter(id => id !== 'chellar' && id !== 'rayna'));

// What he wanted instead. Each is a thing on the floor and a picture of him with it.
export const PLANS = Object.freeze({
  milk: { thing: 'milk', after: 'milk-empty', pose: 'plan-milk', sound: 'shop_lick', size: 1 },
  wool: { thing: 'wool', after: null, pose: 'plan-wool', sound: 'spring', size: 1 },
  slipper: { thing: 'slipper', after: null, pose: 'plan-slipper', sound: 'snore', size: 1.35 },
  mouse: { thing: 'mouse', after: null, pose: 'plan-mouse', sound: 'mouse_chat', size: 1.05 },
  fish: { thing: 'fish', after: null, pose: 'plan-fish', sound: 'purr', size: 1.25 },
  bowl: { thing: 'bowl', after: null, pose: 'plan-bowl', sound: 'shop_bell', size: 1.05 },
});
export const PLAN_IDS = Object.freeze(Object.keys(PLANS));
export const COOKIES = 5;

const pick = (list, rnd) => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];
function shuffle(list, rnd) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** Two people waiting to have their feet painted. Never whoever was only just here. */
export function nextFaces(state, rnd = Math.random) {
  const last = state.casts.at(-1) || [], older = state.casts.slice(-3).flat();
  const fresh = GUESTS.filter(id => !last.includes(id)), order = shuffle(fresh, rnd).sort((a, b) => older.includes(a) - older.includes(b));
  return order.slice(0, 2);
}

/** One night. The first six are chosen so each one breaks what the last one taught:
 *  Dada did it, not the cat · the prints go out of the door to Daddy · this time it WAS the cat ·
 *  it was Rayna, walking in her sleep · two of them · the thief is still in the room. Then they shuffle. */
export function planCase(state, { invited = null, rnd = Math.random } = {}) {
  const n = state.solved, recent = state.caught.slice(-2).map(c => c.who);
  const others = skip => { const last = state.casts.at(-1) || []; return shuffle(GUESTS.filter(id => !skip.includes(id)), rnd).sort((a, b) => last.includes(b) - last.includes(a)); };
  let cast, thief, second = null, trick = 'plain', plan = pick(PLAN_IDS.filter(p => !state.plans.slice(-3).includes(p)), rnd), pots = 'all';
  if (n === 0) { cast = ['dada']; thief = 'dada'; plan = 'milk'; }
  else {
    const who = GUESTS.includes(invited) ? invited : nextFaces(state, rnd)[0];
    let kind = ['', 'door', 'cat', 'rayna', 'pair', 'hide'][n];
    if (!kind) { const deck = ['plain', 'plain', 'hide', 'cat', 'rayna', 'door', 'pair', 'pair'].filter(k => !(k === 'door' && recent.includes('daddy')) && k !== state.kinds.at(-1) && !(k === 'cat' && recent.includes('chellar')) && !(k === 'rayna' && recent.includes('rayna'))); kind = pick(deck, rnd); }
    if (n >= 3 && n % 3 === 0) pots = 'one';   // one pot of chocolate: the colour no longer tells, only what she drew
    const crowd = n >= 6 && pots === 'all' && kind !== 'door' ? 3 : 2, alone = { rayna: 'rayna', door: 'daddy' }[kind];
    cast = [who, ...others([who])].filter(id => id !== alone).slice(0, alone ? crowd - 1 : crowd);
    if (alone) cast.push(alone);
    const able = cast.filter(id => id !== recent.at(-1));
    thief = kind === 'cat' ? 'chellar' : alone || pick(able.length ? able : cast, rnd);
    trick = kind === 'hide' || kind === 'door' ? kind : 'plain';
    // Two of them, one after the other. Now and then the second one is the cat.
    if (kind === 'pair') second = pick([...cast.filter(id => id !== thief), 'chellar'].filter(id => id !== recent.at(-1)), rnd);
  }
  const all = shuffle([...cast, 'chellar'], rnd);
  // Paint from last time is still on their feet. Somebody always needs a new picture.
  const washed = state.caught.at(-1)?.who, has = id => state.feet[id]?.length && id !== washed && (pots === 'all' || onePot(state.feet[id]));
  let paint = all.filter(id => !has(id));
  if (!paint.length) paint = [invited && all.includes(invited) ? invited : all[0]];
  if (paint.length > 3) {
    // A guest plus two other thieves and the cat can all need paint at once.
    // In that case let the guest be the accomplice. Never drop a painted clue.
    let out = paint.find(id => id !== thief && id !== second && id !== invited && id !== 'chellar');
    if (!out) { out = second; second = invited; }
    all.splice(all.indexOf(out), 1); paint = paint.filter(id => id !== out);
  }
  paint.sort((a, b) => (b === 'chellar') - (a === 'chellar'));
  const kind = second ? 'pair' : trick !== 'plain' ? trick : thief === 'chellar' ? 'cat' : thief === 'rayna' ? 'rayna' : 'plain';
  return { n, cast: all, thief, second, trick, kind, plan, pots, paint, cookies: COOKIES };
}
export const CHOCOLATE = '#6b3a1e';
const onePot = marks => marks.every(m => m.c === CHOCOLATE);

/** Who is standing there when the lamp comes on. A hidden thief is the one who is missing. */
export const hides = c => c.trick === 'hide' || c.trick === 'door';
export const lineUp = c => c.cast.filter(id => !(hides(c) && id === c.thief));
/** Whose prints are on the floor: always the thief's to the cookies, and Chellar's to his own business. */
export function trailsOf(c) {
  const out = [{ who: c.thief, to: hides(c) ? 'hide' : 'cookies' }];
  if (c.second) out.push({ who: c.second, to: 'cookies', side: true });
  if (!thieves(c).includes('chellar')) out.push({ who: 'chellar', to: c.plan });
  return out;
}
export const thieves = c => [c.thief, c.second].filter(Boolean);
/** Where the cookie was hidden: a new place each time the same person is caught. */
export const jokeArt = (who, times = 0) => (times % 2 ? 'jokeb-' : 'joke-') + who;
export const fits = (c, who) => thieves(c).includes(who);

// Two little blankets the first nights. Match her picture, then remember how many
// paw prints. Later, a decoy can have the right count but the wrong feet.
export function nestOf(c, saved, rnd = Math.random) {
  // Bear's pad can look exactly like the cat's with the same drawing.
  // In a rematch with only those two, distinguish by count alone.
  const others = c.cast.filter(id => id !== 'chellar' && id !== 'bear');
  const size = c.n < 2 ? 2 : 3;
  const shape = others.length && c.n % 3 === 0;
  const mixed = others.length && c.n >= 4 && c.n % 3 === 1;
  const index = (value, n) => Number.isInteger(value) && value >= 0 && value < n;
  const slot = index(saved?.slot, size) ? saved.slot : Math.min(size - 1, Math.floor(rnd() * size));
  const count = shape ? 1 : Number.isInteger(saved?.count) && index(saved.count - 1, size) ? saved.count : 1 + Math.min(size - 1, Math.floor(rnd() * size));
  const opened = Array.from({ length: size }, (_, i) => i).filter(i => i !== slot && Array.isArray(saved?.opened) && saved.opened.includes(i));
  const covers = Array.from({ length: size }, (_, i) => {
    const gap = (size + i - slot) % size;
    const other = gap && (shape || mixed && gap === 1);
    return { who: other ? others[(gap - 1) % others.length] : 'chellar', count: other ? count : 1 + (count - 1 + gap) % size };
  });
  return { clue: { slot, count, opened }, covers };
}

/** The crumbs on a caught foot are where her fingers need to go. */
export function crumbsOn(c, id) {
  const paw = id === 'chellar' || id === 'bear';
  const marks = paw ? [[.31, .46], [.68, .5], [.49, .77], [.49, .24]]
    : [[.39, .31], [.55, .71], [.62, .24], [.47, .5]];
  return marks.slice(0, 2 + Math.min(2, Math.floor(c.n / 2)));
}
