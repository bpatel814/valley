// The village green at the end of the valley path, where what she draws stands and lives:
// her house on the knoll, her sun in the sky, her fish in the pond. Pure data and arithmetic.
//
// The green is one painting for a wide screen and one for a tall one, so whatever stands in
// it is measured on the painting (0..1 across, 0..1 down) and follows it on every screen.
// Only the sky is measured on the screen itself: a short phone cuts the painting's sky off.
const ART = 'assets/art/final/next/square/';
export const GREEN = Object.freeze({ wide: { w: 1536, h: 1024 }, tall: { w: 1024, h: 1536 } });
export const greenArt = (shape, snowy) => ART + (snowy ? 'snow-' : 'green-') + shape + '.webp';
export const shapeOf = (width, height) => width >= height ? 'wide' : 'tall';

// x and foot (for the spider: where its thread hangs), and height as a share of the short side.
export const HERS = Object.freeze({
  house: { wide: [.505, .545, .215], tall: [.77, .385, .22] },
  sun: { sky: true, wide: [.585, .25, .19], tall: [.66, .17, .19], short: [.68, .3, .2] },
  fish: { wide: [.853, .932, .14], tall: [.735, .957, .17] },
  car: { wide: [.29, 1, .15], tall: [.25, .985, .17] },
  balloon: { sky: true, wide: [.4, .235, .17], tall: [.43, .16, .17] },
  spider: { hangs: true, wide: [.862, .36, .11], tall: [.72, .455, .12] },
});
/** The order they are asked for: something with a door first. */
export const IDS = Object.freeze(Object.keys(HERS));
/** The pedestal in the middle: anything else she has drawn, the newest. */
export const PLINTH = Object.freeze({ half: .68, wide: [.478, .87, .165], tall: [.2, .82, .2] });
// Shapes that are not square: the house with her word on its door, and the cake with it in icing.
export const HOUSE_WIDE = 640 / 506, CAKE_WIDE = 1200 / 725;

/** Real pixels on this screen for a spot in the painting, which covers it and keeps its foot. */
export function onScreen(spot, width, height, sky = false) {
  const shape = shapeOf(width, height), art = GREEN[shape], [u, v, tall] = width / height > 1.75 && spot.short || spot[shape], k = Math.max(width / art.w, height / art.h);
  const h = Math.max(56, Math.min(width, height) * tall), side = h * (spot.half || .42), x = sky ? u * width : width / 2 + (u - .5) * art.w * k, y = sky ? v * height : height - (1 - v) * art.h * k;
  return { x: Math.round(Math.max(side, Math.min(width - side, x))), y: Math.round(Math.max(h + 4, Math.min(height - 4, y))), h: Math.round(h) };
}
/**
 * What stands here because she made it. There is one house and one pedestal, whatever she makes:
 *  - the knoll: the house with her word on its door, or else the house she drew;
 *  - the pedestal: the newest of the cake with her word on it and every other picture of hers
 *    (her drawn house too, while the other one has the knoll).
 * `words`: { door, cake } as js/next/word-places.js keeps them.
 */
export function standing(made = {}, words = {}) {
  const rows = Object.entries(made).filter(([, list]) => list?.length).map(([id, list]) => ({ id, ...list.at(-1) })), here = {}, rest = [], door = words?.door || null;
  for (const row of rows) if (HERS[row.id] && !(row.id === 'house' && door)) here[row.id] = row; else rest.push(row);
  const statue = rest.sort((a, b) => b.at - a.at)[0] || null, cake = words?.cake && words.cake.at >= (statue?.at || 0) ? words.cake : null;
  return { here, door, cake, statue: cake ? null : statue };
}
/**
 * The newest of everything that stands here, for the pedestal on her first page (hers.js):
 * { kind: 'drawn', id, ink, at }, or { kind: 'door' | 'cake', sign, at }, or nothing yet.
 */
export function newestOf(made = {}, words = {}) {
  const drawn = Object.entries(made || {}).map(([id, list]) => ({ kind: 'drawn', id, ...(Array.isArray(list) ? list.at(-1) : null) })).filter(r => r.ink?.length && r.ink.every(l => l?.p?.length) && r.at > 0);
  const said = ['door', 'cake'].filter(k => words?.[k]?.at > 0).map(kind => ({ kind, sign: words[kind], at: words[kind].at }));
  return [...drawn, ...said].sort((a, b) => b.at - a.at)[0] || null;
}
/** The one thing that is still missing, or nothing. She is never shown a list. */
export const nextMissing = (here, door = null) => IDS.find(id => !here[id] && !(id === 'house' && door)) || null;
