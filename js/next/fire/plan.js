// plan.js - who is stuck today, where, and what is standing about on the lawn. Pure data.
//
// A rescue is three problems on one lawn: three little sparks, their big brother under his
// umbrella, and somebody who climbed too high. Which ponds and tubs her hose goes through
// decides how the last two turn out, and each can only be used up once, so the third
// problem always needs a different way round from the second.

/** What a hose can go through, and what then comes out of it. */
export const SOURCES = Object.freeze({
  ducks: { art: 'pond', items: ['duck-fly'], rests: ['duck', 'duck-look'], count: 5, pile: 'ducks-row', call: 'quack', out: 'squeak' },
  socks: { art: 'laundry', items: ['sock'], rests: ['sock'], count: 6, pile: 'socks-heap', call: 'whoosh', out: 'shop_pop' },
  bubbles: { art: 'tub', items: ['bubble'], rests: [], count: 7, pile: 'foam', call: 'bubble', out: 'bubble' },
  flowers: { art: 'flowerbed', items: ['marigold'], rests: ['marigold'], count: 6, pile: 'flowers-heap', call: 'twinkle', out: 'pop' },
  ladoos: { art: 'ladoobowl', items: ['ladoo'], rests: ['ladoo'], count: 5, pile: '', call: 'mandir_bell', out: 'shop_plop' },
  colours: { art: 'gulal', items: ['puff-pink', 'puff-blue', 'puff-yellow'], rests: [], count: 6, pile: '', call: 'mandir_rattle', out: 'whoosh' },
});
export const SOURCE_IDS = Object.freeze(Object.keys(SOURCES));

/** Up high. `perch` is where they sit in the painting, `foot` where it stands. */
export const TOWERS = Object.freeze({
  chabutro: { h: .44, perch: [.5, .055], foot: [.5, .98] },
  tree: { h: .56, perch: [.25, .42], foot: [.55, .98] },
  roof: { h: .43, perch: [.5, .22], foot: [.5, .98] },
});
export const STUCK = Object.freeze({
  chellar: { tower: 'chabutro', up: ['cat-peek', 'cat-sit', 'cat-wow'], ask: 'cat-reach', no: 'cat-peek', jump: 'cat-leap', land: 'cat-land', happy: 'cat-laugh', size: .15, call: 'meow' },
  bear: { tower: 'tree', up: ['bear-peek', 'bear-sit', 'bear-wow'], ask: 'bear-reach', no: 'bear-peek', jump: 'bear-leap', land: 'bear-land', happy: 'bear-laugh', size: .155, call: 'giggle' },
  daddy: { tower: 'roof', up: ['daddy-up'], ask: 'daddy-up', no: 'daddy-up', jump: 'daddy-fall', land: 'daddy-land', happy: 'daddy-land', size: .2, call: 'shop_hmm' },
});
export const GUESTS = Object.freeze({
  daddy: ['daddy-looking', 'daddy-wet'], mama: ['mama-looking', 'mama-crosseyed'], ba: ['ba-looking', 'ba-flap'], hiralba: ['hiralba-looking', 'hiralba-tada'],
});

/** Who picks her hose to sit down on. */
export const SITTERS = Object.freeze({
  dada: { sit: 'dada-sit', fly: 'dada-fly', h: .235, say: 'shop_hmm' },
  kitty: { sit: 'kitty-sit', fly: 'kitty-fly', h: .16, say: 'meow' },
  bear: { sit: 'bear-sleep4', fly: 'bear-leap', h: .15, say: 'snore' },
});
/** How many things the one up high asks for by picture. None at first: anything soft will do. */
export const wishesOn = n => n < 2 ? 0 : [1, 2, 0][(n - 2) % 3];

// Shares of the screen's width and height, the same whichever way she holds it. The way
// from the engine to the tower is clear on purpose: a straight hose goes through nothing.
export const ENGINE = Object.freeze({ out: [.262, .80], rear: [.085, .655], outTall: [.325, .80], rearTall: [.10, .70] });
const LAWNS = Object.freeze([
  { tower: [.77, .56], spots: [[.40, .46], [.52, .89], [.865, .83]], sparks: [[.56, .57], [.67, .77]], tall: [[.50, .67], [.70, .75]], dodge: [.45, .66] },
  { tower: [.81, .57], spots: [[.31, .47], [.56, .43], [.66, .88]], sparks: [[.44, .62], [.86, .74]], dodge: [.60, .66] },
  { tower: [.60, .55], spots: [[.33, .46], [.865, .57], [.60, .90]], sparks: [[.46, .70], [.79, .76]], dodge: [.70, .68] },
]);

const pickNew = (ids, seen, n) => [...ids].sort((a, b) => (seen.filter(x => x === a).length - seen.filter(x => x === b).length) || (seen.lastIndexOf(a) - seen.lastIndexOf(b)) || (ids.indexOf(a) - ids.indexOf(b))).slice(0, n);

/** Rescue number `n`, given what the ones before it had. Least seen first, never a repeat of last time. */
export function planRescue({ n = 0, kept = [] } = {}) {
  const last = kept.at(-1), who = pickNew(Object.keys(STUCK), kept.map(k => k.who), 1)[0];
  const seen = kept.flatMap(k => k.lawn || []);
  const lawn = LAWNS[n % LAWNS.length], sources = pickNew(SOURCE_IDS, seen, 3);
  // Whoever is left over from the day before does not stand in the same place.
  const turn = n % 3, order = sources.map((_, i) => sources[(i + turn) % 3]);
  const guests = Object.keys(GUESTS).filter(g => g !== who && g !== last?.who), guest = pickNew(guests, kept.map(k => k.guest), 1)[0];
  const sitters = Object.keys(SITTERS).filter(s => s !== who && s !== last?.who), sitter = sitters[n % sitters.length];
  return { n, who, lawn: n % LAWNS.length, sources: order, guest, sitter: n ? sitter : 'dada', rider: last?.who || null };
}

/** Everything's place on this screen, in yard units (1 = the short side). */
export function layoutYard(plan, W, H) {
  const S = Math.min(W, H), sx = W / S, sy = H / S, at = ([x, y]) => [x * sx, y * sy], tall = W / H < .92, lawn = LAWNS[plan.lawn];
  const girl = tall ? [.13, .425 * sy] : [.245, .515], helmet = plan.n % 2 === 1;
  const out = at(tall ? ENGINE.outTall : ENGINE.out), back = at(tall ? ENGINE.rearTall : ENGINE.rear), rear = helmet ? [girl[0] + .01, girl[1] - (tall ? .222 : .208)] : back, tower = at(lawn.tower), spec = TOWERS[STUCK[plan.who].tower];
  const h = tall ? spec.h * 1.12 : spec.h;
  return { W, H, S, sx, sy, tall, girl, helmet, out, rear, back, dodge: at(lawn.dodge), tower, towerH: h,
    spots: plan.sources.map((id, i) => { const [x, y] = at(lawn.spots[i]); return { id, x, y, rx: .115, ry: .085 }; }),
    sparks: [...(tall && lawn.tall || lawn.sparks).map(at), rear], big: [tower[0] - .13, tower[1] + .06], base: [tower[0], tower[1] + .045] };
}
export const toShare = (L, p) => [p[0] / L.sx, p[1] / L.sy];
export const fromShare = (L, p) => [p[0] * L.sx, p[1] * L.sy];
