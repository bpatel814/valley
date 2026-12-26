// plan.js - what happens today, one problem at a time, and where everything stands. Pure data.
//
// The whole game is one thing: the elephant's trunk. She pulls it somewhere and it does what
// a trunk does there. At a fire it squirts. At a pond or a bowl it drinks up what is in it, and
// squirts that next. At a friend who is stuck it is a slide. At Daddy, well.
//
// The one skill is steering: start here, get there, go round what is in the way. A bush is a
// bush, the trunk does not go through it. How many stand in the way, and how close together,
// is `level`, and that goes up only when she has been getting there without bumping.

/** What a trunk can drink up, and what then comes out of it. */
export const SOURCES = Object.freeze({
  ducks: { art: 'pond', items: ['duck-fly'], rests: ['duck', 'duck-look'], face: 'duck-look', count: 5, pile: 'ducks-row', call: 'quack', out: 'squeak' },
  socks: { art: 'laundry', items: ['sock'], rests: ['sock'], face: 'sock', count: 6, pile: 'socks-heap', call: 'whoosh', out: 'shop_pop' },
  flowers: { art: 'flowerbed', items: ['marigold'], rests: ['marigold'], face: 'marigold', count: 7, pile: 'flowers-heap', call: 'twinkle', out: 'pop' },
  ladoos: { art: 'ladoobowl', items: ['ladoo'], rests: ['ladoo'], face: 'ladoo', count: 5, pile: '', call: 'mandir_bell', out: 'shop_plop' },
  bubbles: { art: 'tub', items: ['bubble'], rests: [], face: 'bubble', count: 7, pile: 'foam', call: 'bubble', out: 'bubble' },
});
export const SOURCE_IDS = Object.freeze(Object.keys(SOURCES));
/** What gets the better of the big one, and why. She sees the why first (scene.js, tease): a petal
 *  makes him almost sneeze, he looks at a ladoo and his tummy rumbles, a bubble lifts him off his
 *  feet. Nothing is on this list that cannot be guessed like that. `ask` is said while it happens. */
export const WEAK = Object.freeze({
  flowers: { ask: 'mandir_say_achoo' }, ladoos: { ask: 'mkt_want_ladoo' }, bubbles: { ask: 'prewrite_bubble' },
});
/** What somebody up high would like to land in. */
export const SOFT = Object.freeze(['ducks', 'socks']);

/** Up high. `perch` is where they sit in the painting, `foot` where it stands. */
export const TOWERS = Object.freeze({
  chabutro: { h: .50, perch: [.5, .055], foot: [.5, .98] },
  tree: { h: .62, perch: [.25, .42], foot: [.55, .98] },
  roof: { h: .50, perch: [.5, .22], foot: [.5, .98] },
});
export const STUCK = Object.freeze({
  chellar: { tower: 'chabutro', up: ['cat-peek', 'cat-sit', 'cat-wow'], ask: 'cat-reach', no: 'cat-peek', jump: 'cat-leap', land: 'cat-land', happy: 'cat-laugh', size: .17, call: 'meow' },
  bear: { tower: 'tree', up: ['bear-peek', 'bear-sit', 'bear-wow'], ask: 'bear-reach', no: 'bear-peek', jump: 'bear-leap', land: 'bear-land', happy: 'bear-laugh', size: .17, call: 'giggle' },
  daddy: { tower: 'roof', up: ['daddy-up'], ask: 'daddy-up', no: 'daddy-up', jump: 'daddy-fall', land: 'daddy-land', happy: 'daddy-land', size: .22, call: 'shop_hmm' },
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

/** One problem after another. Nothing is on the lawn before its turn. */
export function stepsFor(n) {
  const fire = (...at) => ({ kind: 'fire', at });
  if (!n) return [fire(0), { ...fire(1), bends: true }, fire(2), { kind: 'drink' }, { kind: 'big' }, { kind: 'slide' }, { kind: 'guest' }];
  const slide = n % 2 === 0;
  return [{ ...fire(1), bends: true }, fire(2), { kind: 'big' }, slide ? { kind: 'slide', bends: true } : { kind: 'soft' }, { kind: 'guest' }];
}
/** How many different things stand there when the big one comes: one the first time, then she has to choose. */
export const choices = n => Math.min(3, n + 1);

/* ---- the skill ---- */
export const LEVELS = 6;
/** The bushes for a level: how far along the straight way, how far to the side of it, how fat. */
const BENDS = Object.freeze([
  [[.52, 0, .085]],                                             // round one
  [[.52, .02, .105]],                                           // round a fatter one
  [[.55, .165, .08], [.55, -.165, .08]],                        // between two
  [[.32, .055, .085], [.62, -.055, .085]],                      // round one side, then the other
  [[.32, .135, .08], [.32, -.135, .08], [.62, .01, .08]],      // through a narrower gate, then round
  [[.20, .06, .07], [.42, -.06, .07], [.64, .06, .07]],   // in and out, three times
]);
export function bendsFor(level, from, to) {
  const list = BENDS[Math.max(0, Math.min(BENDS.length - 1, level))], dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, z = Math.max(.72, Math.min(1.1, len / .8));
  return list.map(([k, side, r]) => ({ x: from[0] + dx * k + nx * side * z, y: from[1] + dy * k + ny * side * z, r: r * z }));
}
/** A rescue got through with hardly a bump asks a little more next time. One full of bumps asks the same again, or a little less. */
export function nextLevel(level, bumps, steers) {
  if (!steers) return level; const up = bumps === 0 ? 1 : bumps > steers * 3 ? -1 : 0; return Math.max(0, Math.min(LEVELS - 1, level + up));
}

export const ENGINE_ART = { w: .46, tall: .47, out: [.955, .80], cheek: [.80, .55], roof: [.33, .22] };
const pickNew = (ids, seen, n) => [...ids].sort((a, b) => (seen.filter(x => x === a).length - seen.filter(x => x === b).length) || (seen.lastIndexOf(a) - seen.lastIndexOf(b)) || (ids.indexOf(a) - ids.indexOf(b))).slice(0, n);

/** Rescue number `n`, given what the ones before it had. Least seen first, never a repeat of last time. */
export function planRescue({ n = 0, kept = [], level = 0 } = {}) {
  const last = kept.at(-1), who = pickNew(Object.keys(STUCK), kept.map(k => k.who), 1)[0];
  const weak = Object.keys(WEAK)[n % 3], others = Object.keys(WEAK).filter(id => id !== weak), stand = [weak, ...others].slice(0, choices(n)), turn = n % stand.length;
  const guests = Object.keys(GUESTS).filter(g => g !== who && g !== last?.who), guest = pickNew(guests, kept.map(k => k.guest), 1)[0];
  const sitters = Object.keys(SITTERS).filter(s => s !== who && s !== last?.who);
  return { n, who, weak, sources: stand.map((_, i) => stand[(i + turn) % stand.length]), soft: SOFT[Math.floor(n / 2) % 2], guest, sitter: sitters[n % sitters.length], rider: last?.who || null, level };
}

// Shares of the screen's width and height. Upright and lying down are two different lawns.
const WIDE = { fires: [[.62, .60], [.80, .42]], pond: [.66, .72], big: [.80, .80], spots: [[.52, .46], [.55, .92], [.30, .45]], tower: [.80, .86] };
const TALL = { fires: [[.80, .52], [.80, .345]], pond: [.79, .60], big: [.60, .37], spots: [[.83, .765], [.21, .30], [.82, .56]], tower: [.70, .62] };
/** Held upright there is height to spare and no width, so everything is that much bigger and nearer. 1 lying down. */
export const nearer = (W, H, most = 1.36) => Math.max(1, Math.min(most, H / W * .945));

/** Everything's place on this screen, in yard units (1 = the short side; upright a unit is more than that, see nearer). */
export function layoutYard(plan, W, H) {
  const S = Math.min(W, H) * nearer(W, H), sx = W / S, sy = H / S, tall = W / H < 1.2, at = ([x, y]) => [x * sx, y * sy], lawn = tall ? TALL : WIDE;
  const w = tall ? ENGINE_ART.tall : ENGINE_ART.w, out = [(tall ? .03 - Math.max(0, 1 - sx) * .15 : .03) + ENGINE_ART.out[0] * w, sy - (tall ? Math.min(.17, .10 + Math.max(0, sy - 1) * .1) : .11)], h = w * 448 / 703, box = { x: out[0] - ENGINE_ART.out[0] * w, y: out[1] - ENGINE_ART.out[1] * h, w, h };
  const on = ([u, v]) => [box.x + box.w * u, box.y + box.h * v], girl = on(ENGINE_ART.roof), tower = at(lawn.tower), spec = TOWERS[STUCK[plan.who].tower], spot = (id, p) => ({ id, x: at(p)[0], y: at(p)[1], rx: .14, ry: .104 });
  return { W, H, S, sx, sy, tall, engine: box, out, girl, hat: [girl[0], girl[1] - .15], fires: lawn.fires.map(at), pond: spot('ducks', lawn.pond), big: at(lawn.big), bigH: tall && sy > 1.6 ? .40 : .36,
    spots: plan.sources.map((id, i) => spot(id, lawn.spots[i])), soft: spot(plan.soft, lawn.spots[0]), guest: at(tall ? [.80, .64] : [.72, .80]), tower, towerH: spec.h, base: [tower[0], tower[1] + .03] };
}
export const toShare = (L, p) => [p[0] / L.sx, p[1] / L.sy];
export const fromShare = (L, p) => [p[0] * L.sx, p[1] * L.sy];
