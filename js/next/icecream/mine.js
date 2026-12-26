// The shop is closed and the coins are counted: now Rayna makes one for herself, with everything
// the shop has, and first of all with what the coins have just bought. Nothing she makes is wrong.
// Anything that does not fit on it any more ends up on her head.
export const MINE = 'rayna';
/** Her own order: as high as the shop goes, anything on it, nothing to remember. */
export const mineOrder = () => ({ guest: MINE, base: 'cone', scoops: [], topping: '', limit: 5, memory: false, level: 1, easy: false, kind: 'invent', mine: true });
/** With a new thing to try, the cone is there already. The kulfi is not made in a cone: she takes it herself. */
export const mineDish = (fresh = '') => ({ base: fresh && fresh !== 'kulfi' ? 'cone' : '', scoops: [], topping: '' });
/** Three lie on her head at most; the next one starts again (the others slide off). */
export const PILE = 3;
/** Pure. Where scoop k (from 0) lies on her head, in face widths from the top of it: each a bit higher and to the other side. */
export const pileSpot = (k) => ({ x: [0, .07, -.05][k % PILE], y: -.13 * (k % PILE), turn: [-6, 12, -14][k % PILE] });
