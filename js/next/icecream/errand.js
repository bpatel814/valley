// Somebody at a party asked for an ice cream, and touching its outline brought her here. Then
// that is what stands at the counter: Daddy, wanting his cone. Whoever was there before, and
// the ice cream she had half made for them, are not touched at all: this order has its own
// small save, the shop's own save is neither read for it nor written by it, and when his cone
// is served the bell brings back the counter exactly as she had left it.
import db from '../../state/db.js';
import { FAVORITES, dishFits, freshDish } from '../../data/ice-cream-shop.js';

export const ERRAND_SAVE = 'next:icecream:errand:v1';
// Always a cone, because a cone is what the outline shows. Daddy's is his own favourite.
const CONES = { daddy: { scoops: ['chocolate', 'vanilla'], topping: '' }, chellar: { scoops: ['vanilla', 'salmon'], topping: 'fish' } };
/** What they ask for. The picture of it stays up: this is a job for somebody, not a memory game.
 * (No `kind`: that word is for the shop's own rows, surprises and her special.) */
export function errandOrder(who) {
  const favourite = FAVORITES[who], dish = CONES[who] ? { ...CONES[who], ...(favourite?.base === 'cone' && favourite.scoops.length ? { scoops: favourite.scoops, topping: favourite.topping } : {}) } : null;
  return dish && { guest: who, base: 'cone', scoops: [...dish.scoops], topping: dish.topping, limit: dish.scoops.length, memory: false, level: 2, easy: false };
}
/** Pure. His order, with what she had already put on it if she was called away in the middle. */
export function restoredErrand(raw, who, served, winter) {
  const order = errandOrder(who); if (!order) return null;
  const dish = raw?.who === who && raw.dish && Array.isArray(raw.dish.scoops) && dishFits(raw.dish, order, served, winter) ? raw.dish : freshDish();
  return { who, order, dish };
}
export async function openErrand({ from, who } = {}, { served, winter }) {
  if (from !== 'party' || !errandOrder(who)) return null;
  let raw = null; try { raw = await db.get('kv', ERRAND_SAVE); } catch { /* a fresh cone, then */ }
  return restoredErrand(raw, who, served, winter);
}
/** While she makes it. Once it is served there is nothing left to come back to. */
export const keepErrand = (who, dish) => db.put('kv', ERRAND_SAVE, dish ? { v: 1, who, dish: JSON.parse(JSON.stringify(dish)) } : null);
