import { PEOPLE, TOYS, personPose } from './people.js';
import { christmasArt } from './season.js';

export const SHOP_KEY = 'ice-cream-shop:v1';
const ROOT = 'assets/art/final/ice-cream-shop/';
const queue = ['mama', 'daddy', 'dada', 'chellar', 'hiralba', 'ishan', 'bear', 'ba', 'unicorn-kitty', 'veer'];
const family = new Map(PEOPLE.map((person) => [person.id, person]));
const names = Object.fromEntries([...PEOPLE, ...TOYS].map((person) => [person.id, person.name]));
export const LABELS = {
  cone: 'Waffle cone',
  cup: 'Cup',
  vanilla: 'Vanilla',
  strawberry: 'Strawberry',
  chocolate: 'Chocolate',
  mint: 'Mint chip',
  blueberry: 'Blueberry',
  honey: 'Honey ripple',
  salmon: 'Salmon swirl',
  fish: 'Fish cookie',
  star: 'Star cookie',
  cherry: 'Cherry',
  sprinkles: 'Sprinkles',
  cocoa: 'Cocoa',
};
export const BASES = ['cone', 'cup'];
export const FLAVORS = ['vanilla', 'strawberry', 'chocolate', 'mint', 'blueberry', 'honey'];
export const TOPPINGS = ['cherry', 'star', 'sprinkles', 'fish'];
export const guestName = (id) => names[id] || 'Santa';
export const shopArt = (id) => (id === 'cocoa' ? christmasArt('shop-cocoa') : ROOT + id + '.webp');
export function guestArt(id, pose) {
  if (family.has(id)) return personPose(id, pose);
  if (id === 'santa') return christmasArt('shop-santa-' + pose);
  return shopArt(id + '-' + pose);
}
export function flavorsFor(served) {
  return FLAVORS.slice(0, 3 + Number(served >= 2) + Number(served >= 5) + Number(served >= 8));
}
export function orderFor(served, winter) {
  const visitors = [...queue];
  if (winter) visitors.splice(4, 0, 'santa');
  const guest = visitors[served % visitors.length];
  const limit = served < 2 ? 1 : served < 6 ? 2 : 3;
  const flavors = flavorsFor(served);
  const scoops = Array.from({ length: limit }, (_, i) => flavors[(served + i * 2 + 1) % flavors.length]);
  if (guest === 'chellar') scoops[scoops.length - 1] = 'salmon';
  const cocoa = guest === 'santa';
  const topping = cocoa ? 'star' : guest === 'chellar' ? 'fish' : served >= 3 ? TOPPINGS[served % 3] : '';
  return {
    guest,
    base: cocoa ? 'cocoa' : BASES[served % 2],
    scoops: cocoa ? [] : scoops,
    topping,
    limit,
    memory: served >= 7,
  };
}
export const freshDish = () => ({ base: '', scoops: [], topping: '' });
export const readyDish = (dish) => dish.base === 'cocoa' || dish.scoops.length > 0;
export const exactDish = (dish, order) =>
  dish.base === order.base && dish.topping === order.topping && dish.scoops.join() === order.scoops.join();
export function changeDish(dish, id, served, winter) {
  const order = orderFor(served, winter);
  if (id === 'undo') {
    if (dish.topping) return { ...dish, topping: '' };
    if (dish.scoops.length) return { ...dish, scoops: dish.scoops.slice(0, -1) };
    return freshDish();
  }
  if (BASES.includes(id) || (id === 'cocoa' && winter)) return { ...freshDish(), base: id };
  if (!dish.base) return dish;
  if (
    (flavorsFor(served).includes(id) || (id === 'salmon' && order.guest === 'chellar')) &&
    dish.base !== 'cocoa' &&
    dish.scoops.length < order.limit
  )
    return { ...dish, scoops: [...dish.scoops, id] };
  if (TOPPINGS.includes(id) && readyDish(dish) && (served >= 3 || dish.base === 'cocoa'))
    return { ...dish, topping: id };
  return dish;
}
export function restoredShop(raw, winter) {
  const served = Number.isSafeInteger(raw?.served) && raw.served >= 0 ? raw.served : 0;
  const known = (id) => queue.includes(id) || id === 'santa';
  let dish = freshDish();
  if (raw?.winter === winter && raw.dish && Array.isArray(raw.dish.scoops)) {
    for (const id of [raw.dish.base, ...raw.dish.scoops.slice(0, 3), raw.dish.topping])
      dish = changeDish(dish, id, served, winter);
  }
  const recent = Array.isArray(raw?.recent) ? raw.recent.filter(known).slice(-10) : [];
  let last = null;
  const previous = raw?.last;
  if (
    previous &&
    served > 0 &&
    known(previous.guest) &&
    typeof previous.id === 'string' &&
    /^shop-[a-z0-9.-]{1,100}$/i.test(previous.id) &&
    previous.dish
  ) {
    const originalWinter = raw.winter === true;
    let servedDish = freshDish();
    const layers = Array.isArray(previous.dish.scoops) ? previous.dish.scoops.slice(0, 3) : [];
    for (const id of [previous.dish.base, ...layers, previous.dish.topping])
      servedDish = changeDish(servedDish, id, served - 1, originalWinter);
    if (readyDish(servedDish))
      last = {
        guest: previous.guest,
        id: previous.id,
        dish: servedDish,
        matched: previous.matched === true,
        credited: previous.credited === true,
      };
  }
  return { served, winter, dish, recent, last };
}
