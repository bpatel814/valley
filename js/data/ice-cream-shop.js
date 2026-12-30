import { PEOPLE, TOYS, personPose } from './people.js';
import { christmasArt } from './season.js';
import { FAMILY_FAVORITES } from './shop-favorites.js';
import { extraOrder } from '../next/icecream/extra.js';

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
  sauce: 'Chocolate sauce',
  cocoa: 'Cocoa',
  'swirl-vanilla': 'Vanilla soft serve',
  'swirl-chocolate': 'Chocolate soft serve',
  'swirl-mango': 'Mango soft serve',
  mango: 'Mango',
  kesar: 'Kesar pista',
  rose: 'Rose',
  kulfi: 'Kulfi',
};
// Flavours from home the coins buy, one tub at a time (see ITEMS).
export const TUBS = ['mango', 'kesar', 'rose'];
// Gujarati names, said after the English once a Gujarati voice is chosen (hooks only:
// no clip keys exist yet, so nothing is said).
export const GUJARATI = { mango: 'keri', kesar: 'kesar pista', rose: 'gulab', kulfi: 'kulfi' };
// The soft-serve machine pours these three, one coil at a time, up to three coils.
export const SWIRLS = ['vanilla', 'chocolate', 'mango'];
export const MAX_COILS = 3;
export const BASES = ['cone', 'cup'];
// Santa's cocoa (winter) and kulfi on a stick (once she has saved for it) are the
// whole dish: nothing is scooped or poured into them; they may take a topping.
export const SOLO = ['cocoa', 'kulfi'];
export const solo = (base) => SOLO.includes(base);
export const FLAVORS = ['vanilla', 'strawberry', 'chocolate', 'mint', 'blueberry', 'honey'];
export const TOPPINGS = ['cherry', 'star', 'sprinkles', 'fish', 'sauce'];
/** What a customer may want on top, the one she draws herself first (the fish cookie is only Chellar's). */
export const WANTED = ['sauce', 'cherry', 'star', 'sprinkles'];
export const guestName = (id) => names[id] || 'Santa';
export const shopArt = id => id === 'undo' ? 'assets/art/final/ui/undo.webp' :
  id === 'cocoa' ? christmasArt('shop-cocoa') : ROOT + id + '.webp';
export const swirlArt = (flavor, coils) => ROOT + 'swirl-' + flavor + '-' + Math.max(1, Math.min(MAX_COILS, coils)) + '.webp';
const validSwirl = (s) => !!s && typeof s === 'object' && SWIRLS.includes(s.flavor) && Number.isSafeInteger(s.coils) && s.coils >= 1 && s.coils <= MAX_COILS;
// Dada's own tasting picture is a brain freeze, which reads as not liking it.
const HAPPY_TASTING = { dada: 'laughing' };
export function guestArt(id, pose) {
  if (pose === 'tasting' && HAPPY_TASTING[id]) pose = HAPPY_TASTING[id];
  if (family.has(id)) return personPose(id, pose);
  if (id === 'santa') return christmasArt('shop-santa-' + pose);
  return shopArt(id + '-' + pose);
}
export function flavorsFor(served, owned = []) {
  return [...FLAVORS.slice(0, 3 + Number(served >= 2) + Number(served >= 5) + Number(served >= 8)), ...TUBS.filter((id) => owned.includes(id))];
}
export function guestFor(served, winter) {
  const visitors = [...queue];
  if (winter) visitors.splice(4, 0, 'santa');
  return visitors[served % visitors.length];
}

// How much she holds in memory. `served` still picks the customer, the unlocked
// flavours and the receipts; the level alone picks the size of the order.
export const LEVELS = [
  { scoops: 1, topping: true, hides: false },
  { scoops: 2, topping: false, hides: true },
  { scoops: 2, topping: true, hides: true },
  { scoops: 3, topping: false, hides: true },
  { scoops: 3, topping: true, hides: true },
  { scoops: 4, topping: false, hides: true },
  { scoops: 4, topping: true, hides: true },
  { scoops: 5, topping: false, hides: true },
];
export const MAX_SCOOPS = 5;
/** Four and five high there is a pattern in it, so there is a trick to keeping it in mind. */
const TALL = { 4: ['abab', 'aabb', 'abba'], 5: ['ababa', 'aabaa', 'abcba'] };
function scoopsFor(limit, served, flavors) {
  const at = (i) => flavors[(served + i * 2 + 1) % flavors.length];
  const pattern = TALL[limit]?.[served % 3];
  return Array.from({ length: limit }, (_, i) => at(pattern ? 'abc'.indexOf(pattern[i]) : i));
}
export const TOP_LEVEL = LEVELS.length - 1;
const FAMILIAR = FLAVORS.slice(0, 3);
const clampLevel = (level) => Math.max(0, Math.min(TOP_LEVEL, Number.isSafeInteger(level) ? level : 1));

/**
 * Once the shop has its soft-serve machine (`shop.machineAt`: the customer count
 * when it arrived), the first customer after that and every third one from
 * then on asks for soft serve: a cone or cup and a swirl of one flavour, as
 * many coils tall as the memory level would have scoops. Chellar keeps his
 * salmon and Santa his cocoa.
 */
const tubDay = (served, shop) => [...TUBS, 'kulfi'].includes(shop?.newest?.id) && shop.newest.at === served;
/**
 * Once the shop has kulfi, the first customer after it arrives asks for it, and
 * from then on the third customer of every line (Chellar keeps his salmon and
 * Santa his cocoa then). It takes the place of soft serve when both fall together.
 */
export function kulfiTurn(served, winter, shop) {
  if (!shop?.owned?.includes('kulfi')) return false;
  if (shop.newest?.id === 'kulfi' && shop.newest.at === served) return true;
  if (['chellar', 'santa'].includes(guestFor(served, winter))) return false;
  return Number.isSafeInteger(shop.start) && served - shop.start === 2;
}
export function softServed(served, winter, shop) {
  if (tubDay(served, shop) || kulfiTurn(served, winter, shop)) return null;
  const at = shop?.machineAt;
  if (!Number.isSafeInteger(at) || served < at || (served - at) % 3 !== 0) return null;
  if (['chellar', 'santa'].includes(guestFor(served, winter))) return null;
  return SWIRLS[Math.floor((served - at) / 3) % SWIRLS.length];
}
// ---- Favourites: each of the family has one (the list is `shop-favorites.js`).
// Every third time round the line they ask for it. Until she has made it right
// twice it is shown like any order; after that the bubble shows only their face
// and a heart, and she has to remember it.
const FAVORITE_FLAVORS = [...FLAVORS, ...TUBS];
/** What is wrong with one favourite as written, in plain words ('' if nothing). */
export function favoriteProblem(id, raw) {
  if (!queue.includes(id) || id === 'chellar') return 'not one of the family at the counter';
  if (!raw || typeof raw !== 'object') return 'not a dish';
  if (raw.topping != null && raw.topping !== '' && !['cherry', 'star', 'sprinkles'].includes(raw.topping)) return 'unknown topping ' + raw.topping;
  if (raw.base === 'kulfi') return raw.scoops?.length || raw.swirl ? 'kulfi takes no scoops or swirl' : '';
  if (!BASES.includes(raw.base)) return 'base must be cone, cup or kulfi';
  if (raw.swirl != null) {
    if (raw.scoops?.length) return 'soft serve or scoops, not both';
    return validSwirl(raw.swirl) ? '' : 'swirl must be vanilla, chocolate or mango, 1 to 3 coils';
  }
  if (!Array.isArray(raw.scoops) || raw.scoops.length < 1 || raw.scoops.length > 3) return '1 to 3 scoops';
  const odd = raw.scoops.find((f) => !FAVORITE_FLAVORS.includes(f));
  return odd ? 'unknown flavour ' + odd : '';
}
function cleanFavorite(raw) {
  const dish = { base: raw.base, scoops: raw.base === 'kulfi' || raw.swirl ? [] : [...raw.scoops], topping: raw.topping || '' };
  if (raw.swirl) dish.swirl = { flavor: raw.swirl.flavor, coils: raw.swirl.coils };
  return dish;
}
export const FAVORITES = Object.fromEntries(
  Object.entries(FAMILY_FAVORITES).filter(([id, raw]) => !favoriteProblem(id, raw)).map(([id, raw]) => [id, cleanFavorite(raw)]),
);
/** The shop has what this dish needs: the machine for soft serve, a bought tub, the kulfi. */
export function canMake(dish, shop) {
  const owned = shop?.owned || [];
  if (dish.base === 'kulfi' && !owned.includes('kulfi')) return false;
  if (dish.swirl && !owned.includes('machine')) return false;
  return dish.scoops.every((id) => !TUBS.includes(id) || owned.includes(id));
}
export const FAVORITES_KEY = 'ice-cream-shop:favorites:v1';
/**
 * Made right this many times, the favourite is asked for by heart. Once: she sees
 * it the first time it comes round, and the next time (about 30 orders later)
 * she is asked to remember it. A look still lets her make it, and it is asked by
 * heart again the time after.
 */
export const BY_HEART_AFTER = 1;
/** The dish a favourite was, so a favourite changed in `shop-favorites.js` is learned afresh. */
export const favoriteSig = (d) => [d.base, d.scoops.join('+'), d.swirl ? d.swirl.flavor + d.swirl.coils : '', d.topping].join('|');
const FAV_PEOPLE = queue.filter((id) => id !== 'chellar');
/**
 * Types only, kept by person: a line with a mistake in it never loses her
 * progress on that person. When a favourite is changed, what she had made of
 * the old one no longer counts (she is shown the new one until she knows it).
 */
export function cleanFavorites(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const was = r.dishes && typeof r.dishes === 'object' ? r.dishes : {};
  const same = (id) => !FAVORITES[id] || typeof was[id] !== 'string' || was[id] === favoriteSig(FAVORITES[id]);
  const made = {};
  for (const id of FAV_PEOPLE) if (same(id) && Number.isSafeInteger(r.made?.[id]) && r.made[id] > 0) made[id] = Math.min(999, r.made[id]);
  const known = Array.isArray(r.known) ? FAV_PEOPLE.filter((id) => same(id) && r.known.includes(id)) : [];
  const dishes = {};
  for (const id of FAV_PEOPLE) {
    if (FAVORITES[id]) dishes[id] = favoriteSig(FAVORITES[id]);
    else if (typeof was[id] === 'string' && was[id].length < 200) dishes[id] = was[id];
  }
  return { v: 1, made, known, dishes };
}
/**
 * Every third time a family member comes round they ask for their favourite,
 * staggered so about a third of each round does (never the very first round).
 */
export function favoriteTurn(served, winter) {
  const guest = guestFor(served, winter), size = winter ? queue.length + 1 : queue.length;
  const round = Math.floor(served / size);
  return FAVORITES[guest] && round > 0 && (round + (served % size)) % 3 === 1 ? guest : null;
}
/** An order for one customer. `easy` is the grown-up "Easy tonight" night. */
export function orderFor(served, winter, level = 1, easy = false, shop = null) {
  const guest = guestFor(served, winter);
  const step = clampLevel(level);
  // The new Valley's own customers (js/next/icecream/extra.js). The old one passes nothing here.
  const extra = !easy && !tubDay(served, shop) && extraOrder(served, guest, shop?.extra, { level: step });
  if (extra) return extra;
  // Favourites come with the shop's record of them (the counter always passes it).
  const turn = served > 0 && !!shop?.favs && !tubDay(served, shop) && favoriteTurn(served, winter);
  const fav = turn && canMake(FAVORITES[turn], shop) ? turn : null;
  if (fav) {
    const dish = FAVORITES[fav];
    // By heart: the bubble shows only their face and a heart (Easy tonight keeps the picture).
    const recall = !easy && (shop?.favs?.made?.[fav] || 0) >= BY_HEART_AFTER;
    return {
      guest,
      base: dish.base,
      scoops: [...dish.scoops],
      ...(dish.swirl ? { swirl: { ...dish.swirl } } : {}),
      topping: dish.topping,
      limit: Math.max(1, dish.scoops.length, dish.swirl?.coils || 0),
      memory: !easy && (recall || step >= 1),
      level: step,
      easy: !!easy,
      favorite: true,
      recall,
    };
  }
  const shape = easy
    ? { scoops: step >= 2 ? 2 : 1, topping: false, hides: false }
    : LEVELS[step];
  // Kulfi on a stick: the kulfi alone, and a topping to remember (none on Easy tonight).
  if (kulfiTurn(served, winter, shop))
    return {
      guest,
      base: 'kulfi',
      scoops: [],
      topping: easy ? '' : guest === 'chellar' ? 'fish' : guest === 'santa' ? 'star' : WANTED[(served + 2) % WANTED.length],
      limit: 1,
      memory: false,   // a kulfi and a topping, or how tall a swirl stands: that is to be seen, so it does not melt
      level: step,
      easy: !!easy,
    };
  const soft = softServed(served, winter, shop);
  if (soft)
    return {
      guest,
      base: BASES[served % 2],
      scoops: [],
      swirl: { flavor: soft, coils: Math.min(MAX_COILS, shape.scoops) },
      topping: shape.topping ? WANTED[(served + 2) % WANTED.length] : '',
      limit: Math.min(MAX_COILS, shape.scoops),
      memory: false,
      level: step,
      easy: !!easy,
    };
  // A tub she has bought joins every customer's choices; the first customer after
  // it arrives asks for it, so she uses it straight away.
  const tubs = TUBS.filter((id) => shop?.owned?.includes(id));
  const flavors = [...(easy || step <= 1 ? FAMILIAR : flavorsFor(served)), ...tubs];
  const limit = shape.scoops;
  const scoops = scoopsFor(limit, served, flavors);
  if (TUBS.includes(shop?.newest?.id) && shop.newest.at === served) scoops[0] = shop.newest.id;
  if (guest === 'chellar') scoops[scoops.length - 1] = 'salmon';
  const cocoa = guest === 'santa';
  // The very first one has the sauce on it: she squeezes it herself, and it ends in a moustache.
  const topping = cocoa ? 'star' : guest === 'chellar' ? 'fish' : shape.topping ? WANTED[step ? (served + 2) % WANTED.length : 0] : '';
  return {
    guest,
    base: cocoa ? 'cocoa' : BASES[served % 2],
    scoops: cocoa ? [] : scoops,
    topping,
    limit,
    memory: shape.hides && !cocoa,   // a cocoa does not melt away: it is a mug and a star, there to be seen
    level: step,
    easy: !!easy,
  };
}
/** Exactly what the build before the memory level asked for (lifetime count). */
export function legacyOrder(served, winter) {
  const guest = guestFor(served, winter);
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
    memory: served > 0,
    level: served < 1 ? 0 : served < 2 ? 1 : served < 3 ? 2 : served < 6 ? 3 : 5,
    easy: false,
  };
}
export const freshDish = () => ({ base: '', scoops: [], topping: '' });
export const readyDish = (dish) => solo(dish.base) || dish.scoops.length > 0 || dish.swirl?.coils > 0;
/** A taller soft serve than they asked for is no mistake: nobody minds more ice cream. */
const swirlFits = (d, order) => (!order.swirl ? !d.swirl : d.swirl?.flavor === order.swirl.flavor && d.swirl.coils >= order.swirl.coils);
export const exactDish = (dish, order) =>
  order.mine ? readyDish(dish) :
  order.kind === 'invent' ? readyDish(dish) && dish.scoops.length > 0 :
  dish.base === order.base && dish.topping === order.topping && dish.scoops.join() === order.scoops.join() && swirlFits(dish, order);
/** A dish with no swirl has no `swirl` key at all, exactly as every earlier save. */
function plain(dish) {
  const { swirl, ...rest } = dish;
  return rest;
}
/** The taps that build a dish, in order: base, scoops, one pour per coil, topping. */
export const dishSteps = (dish) =>
  [dish.base, ...dish.scoops, ...(dish.swirl ? Array(dish.swirl.coils).fill('pour:' + dish.swirl.flavor) : []), dish.topping].filter(Boolean);
/** The topping shelf is out only when this customer wants a topping. */
export const toppingsOpen = (dish, order) => readyDish(dish) && (!!order.topping || order.kind === 'invent' || dish.base === 'cocoa');
export function changeDish(dish, id, order, served, winter) {
  if (id === 'undo') {
    // On her own ice cream things lie together (`also`, js/next/icecream/mine.js): the last one comes off first.
    if (dish.topping) return dish.also?.length ? { ...dish, topping: dish.also.at(-1), also: dish.also.slice(0, -1) } : { ...dish, topping: '' };
    if (dish.swirl) return dish.swirl.coils > 1 ? { ...dish, swirl: { ...dish.swirl, coils: dish.swirl.coils - 1 } } : plain(dish);
    if (dish.scoops.length) return { ...dish, scoops: dish.scoops.slice(0, -1) };
    return freshDish();
  }
  if (BASES.includes(id) || (id === 'cocoa' && winter) || id === 'kulfi') return { ...freshDish(), base: id };
  if (!dish.base) return dish;
  if (id.startsWith?.('pour:')) {
    // One more coil from the machine; another flavour starts a new swirl.
    const flavor = id.slice(5);
    if (!SWIRLS.includes(flavor) || !BASES.includes(dish.base) || dish.scoops.length) return dish;
    const coils = dish.swirl?.flavor === flavor ? dish.swirl.coils : 0;
    if (coils >= MAX_COILS) return dish;
    return { ...dish, swirl: { flavor, coils: coils + 1 }, topping: coils ? dish.topping : '' };
  }
  if (
    (flavorsFor(served).includes(id) || TUBS.includes(id) || (id === 'salmon' && order.guest === 'chellar')) &&
    !solo(dish.base) &&
    !dish.swirl &&
    dish.scoops.length < order.limit
  )
    return { ...dish, scoops: [...dish.scoops, id] };
  if (TOPPINGS.includes(id) && toppingsOpen(dish, order)) return order.mine && dish.topping && dish.topping !== id ? { ...dish, topping: id, also: [...(dish.also || []).filter((one) => one !== id), dish.topping] } : { ...dish, topping: id };
  return dish;
}
/** Does this saved dish belong to this order without losing a single piece? */
export function dishFits(dish, order, served, winter) {
  const rebuilt = dishSteps(dish).reduce(
    (next, id) => (id ? changeDish(next, id, order, served, winter) : next),
    freshDish(),
  );
  return JSON.stringify(rebuilt) === JSON.stringify(dish);
}
/** Keep any dish made of real ingredients; the order it was made for checks the limits later. */
function cleanDish(raw, winter) {
  const dish = freshDish();
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.scoops)) return dish;
  if (!(BASES.includes(raw.base) || (raw.base === 'cocoa' && winter) || raw.base === 'kulfi')) return dish;
  dish.base = raw.base;
  if (!solo(raw.base))
    dish.scoops = raw.scoops.filter((id) => FLAVORS.includes(id) || TUBS.includes(id) || id === 'salmon').slice(0, MAX_SCOOPS);
  if (BASES.includes(raw.base) && !dish.scoops.length && validSwirl(raw.swirl)) dish.swirl = { flavor: raw.swirl.flavor, coils: raw.swirl.coils };
  if (TOPPINGS.includes(raw.topping) && readyDish(dish)) dish.topping = raw.topping;
  return dish;
}
export function restoredShop(raw, winter) {
  const served = Number.isSafeInteger(raw?.served) && raw.served >= 0 ? raw.served : 0;
  const known = (id) => queue.includes(id) || id === 'santa';
  const dish = raw?.winter === winter ? cleanDish(raw.dish, winter) : freshDish();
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
    const servedDish = cleanDish(previous.dish, raw.winter === true);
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

// ---- Memory level: a key beside the shop save, so the older build keeps loading.
export const MEMORY_KEY = 'ice-cream-shop:memory:v1';
/** The ladder's rules (see judgeOrder). 2: Dec 10. 3: Dec 25, when one scoop from memory went and four and five
 *  scoops came, so every rung moved down by one. A save from before Dec 10 carries no mark. */
export const TUNE = 3;
/** Where a child who has served a few orders is lifted to, once, when the rules changed. */
export const TUNE_LIFT = 3;
/** A new visit is a new local day, or a long gap on the same day. Until Dec 10 a new
 * visit started one level gentler; with one more drop for any struggle and two clean
 * orders to climb, that kept her on one scoop (Balk, Dec 10: "too simple now"). */
export const VISIT_GAP_MS = 3 * 60 * 60 * 1000;
// 'fixed': wrong the first time, put right after "look again". The build before
// the second chance drops the mark it does not know, and keeps the rest.
export const MARKS = ['remembered', 'peeked', 'fixed', 'surprise'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const known = (id) => queue.includes(id) || id === 'santa';
/** The kind of a new-Valley order, kept only when it is whole; without it the order is a plain one. */
function cleanKind(raw) {
  if (raw.kind === 'invent') return { kind: raw.kind };
  if (raw.kind === 'special') return { kind: raw.kind, recall: raw.recall === true };
  const ok = raw.kind === 'row' && Array.isArray(raw.row) && raw.row.length >= 2 && raw.row.length <= 6 && raw.row.every(d => BASES.includes(d?.base) && Array.isArray(d.scoops) && d.scoops.length > 0 && d.scoops.length <= 3 && d.scoops.every(id => FLAVORS.includes(id)));
  return ok ? { kind: 'row', row: raw.row.map(d => ({ base: d.base, scoops: [...d.scoops] })) } : {};
}
function cleanOrder(raw) {
  if (!raw || typeof raw !== 'object' || !known(raw.guest)) return null;
  if (!(BASES.includes(raw.base) || solo(raw.base))) return null;
  if (!Array.isArray(raw.scoops) || raw.scoops.length > MAX_SCOOPS) return null;
  if (!raw.scoops.every((id) => FLAVORS.includes(id) || TUBS.includes(id) || id === 'salmon')) return null;
  if (!(raw.topping === '' || TOPPINGS.includes(raw.topping))) return null;
  if (!Number.isSafeInteger(raw.limit) || raw.limit < 1 || raw.limit > MAX_SCOOPS || raw.limit < raw.scoops.length) return null;
  if (raw.swirl != null && (!validSwirl(raw.swirl) || raw.scoops.length || !BASES.includes(raw.base))) return null;
  return {
    guest: raw.guest,
    base: raw.base,
    scoops: [...raw.scoops],
    ...(raw.swirl ? { swirl: { flavor: raw.swirl.flavor, coils: raw.swirl.coils } } : {}),
    topping: raw.topping,
    limit: raw.limit,
    memory: raw.memory === true,
    level: clampLevel(raw.level),
    easy: raw.easy === true,
    ...(cleanKind(raw)),
    ...(raw.favorite === true && FAVORITES[raw.guest] ? { favorite: true, recall: raw.recall === true } : {}),
  };
}
function cleanCurrent(raw) {
  if (!raw || typeof raw !== 'object' || !Number.isSafeInteger(raw.served) || raw.served < 0) return null;
  const order = cleanOrder(raw.order);
  if (!order) return null;
  const peeks = Number.isSafeInteger(raw.peeks) ? Math.max(0, Math.min(2, raw.peeks)) : 0;
  // `wrong`: she has served this order once and it was not what they asked for.
  return { served: raw.served, order, peeks, paused: raw.paused === true, returned: raw.returned === true, wrong: raw.wrong === 1 ? 1 : 0 };
}
const dishOf = (d) => ({ base: d.base, scoops: [...d.scoops], ...(d.swirl ? { swirl: { ...d.swirl } } : {}), topping: d.topping });
function cleanLog(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((row) => row && typeof row === 'object' && known(row.guest) && Number.isFinite(row.at))
    .map((row) => ({ guest: row.guest, asked: cleanDish(row.asked, true), made: cleanDish(row.made, true), matched: row.matched === true, fixed: row.fixed === true && row.matched === true, ...(row.favorite === true ? { favorite: true } : {}), at: row.at }))
    .slice(-5);
}
/** Types only. A record the grown-up switch wrote before any order has no level yet. */
export function cleanMemory(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    v: 1,
    level: Number.isSafeInteger(r.level) && r.level >= 1 && r.level <= TOP_LEVEL ? r.level : null,
    run: r.run === 1 ? 1 : 0,
    tune: [2, TUNE].includes(r.tune) ? r.tune : 0,
    day: DAY.test(r.day) ? r.day : '',
    at: Number.isFinite(r.at) ? r.at : 0,
    results: Array.isArray(r.results) ? r.results.filter((mark) => MARKS.includes(mark)).slice(-5) : [],
    easy: DAY.test(r.easy) ? r.easy : '',
    current: cleanCurrent(r.current),
    log: cleanLog(r.log),
  };
}
/** Every save from before this key starts at 2 (1 for a beginner). A save from before
 * the Dec 10 rules is lifted once to two scoops and a topping if she has served six
 * or more (the old rules had worn her down to one scoop); from there the ladder
 * finds her level again, both ways. */
export function restoredMemory(raw, served, day, at) {
  const memory = cleanMemory(raw);
  if (memory.level == null) Object.assign(memory, { level: served >= 2 ? 2 : 1, run: 0, day, at });
  if (memory.tune !== TUNE) {
    const fresh = !(Number.isSafeInteger(raw?.level) && raw.level >= 1);
    if (memory.tune !== 2 && served >= 6) memory.level = Math.max(memory.level, TUNE_LIFT);
    if (!fresh || served >= 6) memory.level = Math.max(1, memory.level - 1);
    memory.run = 0;
    memory.tune = TUNE;
  }
  return memory;
}
export const easyTonight = (memory, day) => memory.easy === day;
/**
 * The order for the customer at the counter. An order she has started never
 * changes under her: it stays pinned, and a dish from the build before the
 * memory level keeps the order that build showed her.
 */
export function planOrder(memory, served, winter, day, at, dish, shop = null) {
  const m = { ...memory, results: [...memory.results] };
  const pinned = m.current?.served === served && m.current.order.guest === guestFor(served, winter) ? m.current : null;
  if (dish.base) {
    if (pinned && dishFits(dish, pinned.order, served, winter)) return m;
    const before = legacyOrder(served, winter);
    if (dishFits(dish, before, served, winter)) {
      m.current = { served, order: before, peeks: 0, paused: false, returned: false, wrong: 0 };
      return m;
    }
  }
  const easy = easyTonight(m, day);
  // A new visit starts where she left off, with any struggle forgotten.
  if (served > 0 && !easy && (m.day !== day || !(at - m.at < VISIT_GAP_MS))) m.run = 0;
  m.day = day;
  m.at = at;
  const order = served === 0 ? orderFor(0, winter, 0) : orderFor(served, winter, m.level, easy, shop);
  m.current = { served, order, peeks: 0, paused: false, returned: false, wrong: 0 };
  return m;
}
/**
 * Judged when she rings the bell. One clean order (right, with no look) moves up
 * one level; two struggled orders in a row (two looks, or a surprise dish) move
 * down one (never below 1), and `run` is 1 after the first of them. One look and
 * the right dish holds, and so does a dish she fixed after "look again". A copy
 * order (level 0) or an Easy tonight order leaves the level where it is.
 * (Until Dec 10: two clean to climb, one struggle to drop.)
 */
export function judgeOrder(memory, dish, day, at) {
  const m = { ...memory, results: [...memory.results], log: [...(memory.log || [])], current: null, day, at };
  const c = memory.current;
  if (!c) return m;
  const matched = exactDish(dish, c.order);
  const fixed = matched && c.wrong > 0;
  // What was asked and what was made, for a grown-up to read back (every order).
  m.log = [...m.log, { guest: c.order.guest, asked: dishOf(c.order), made: dishOf(dish), matched, fixed, ...(c.order.favorite ? { favorite: true } : {}), at }].slice(-5);
  // A favourite is its own memory game (counted by heart, beside the ladder): it never moves the level.
  if (!c.order.memory || c.order.easy || c.order.favorite || c.order.kind || easyTonight(memory, day)) return m;
  // A look is a peek, a pause hint or coming back mid-order. One holds; two is a struggle.
  // (`paused` is only on orders pinned by the first release, where it meant one hint.)
  const looks = c.peeks + (c.returned ? 1 : 0) + (c.paused ? 1 : 0);
  const clean = matched && !fixed && looks === 0;
  const struggled = !matched || looks >= 2;
  m.results = [...m.results, !matched ? 'surprise' : fixed ? 'fixed' : clean ? 'remembered' : 'peeked'].slice(-5);
  if (struggled && m.run === 1) {
    m.level = Math.max(1, m.level - 1);
    m.run = 0;
  } else if (struggled) m.run = 1;
  else {
    if (clean) m.level = Math.min(TOP_LEVEL, m.level + 1);
    m.run = 0;
  }
  return m;
}
/**
 * The first serve was not what they asked for: the customer says "look again"
 * and the same order stays at the counter for her to fix. Nothing is judged yet.
 */
export function missOrder(memory) {
  const c = memory.current;
  return c ? { ...memory, current: { ...c, wrong: 1 } } : memory;
}
/**
 * Which parts of her dish do not match the order, by position, so exactly those
 * can wobble: a wrong cone or cup, each scoop that is not the one asked for in
 * that place, a topping they did not ask for, and what is still missing.
 */
export function mismatch(dish, order) {
  const base = !!dish.base && dish.base !== order.base;
  const scoops = dish.scoops.flatMap((id, i) => (id !== order.scoops[i] ? [i] : []));
  const want = order.swirl;
  return {
    base,
    scoops,
    // A swirl of the wrong flavour, or not as tall as they asked for, wobbles.
    swirl: !!dish.swirl && (dish.swirl.flavor !== want?.flavor || dish.swirl.coils < want.coils),
    topping: !!dish.topping && dish.topping !== order.topping,
    needsBase: !dish.base,
    needsScoop: !base && !solo(order.base) && dish.scoops.length < order.scoops.length,
    needsSwirl: !base && !!want && !dish.swirl,
    needsTopping: !!order.topping && !dish.topping,
  };
}
/** One plain line for her dad. */
export function memoryWords(level) {
  return [
    'Copies the order from the picture',
    'Remembers 2 scoops',
    'Remembers 2 scoops, then a topping',
    'Remembers 3 scoops',
    'Remembers 3 scoops, then a topping',
    'Remembers 4 scoops',
    'Remembers 4 scoops, then a topping',
    'Remembers 5 scoops',
  ][clampLevel(level)];
}

// ---- The visit: a line of customers, the tip jar and the shop's savings.
// Its own key beside the shop save and the memory level, so both of those keep
// exactly the shape every earlier build reads, and an earlier build simply
// ignores this one.
export const VISIT_KEY = 'ice-cream-shop:visit:v1';
export const LINE_SIZE = 5;
export const EASY_LINE = 3;
/** One coin a scoop: the most a line of five can bring. */
export const JAR_MAX = LINE_SIZE * MAX_SCOOPS;
export const price = (dish) => Math.max(1, dish?.scoops?.length || 0, dish?.swirl?.coils || 0);
const count = (n, max = 1e6) => (Number.isSafeInteger(n) && n >= 0 ? Math.min(n, max) : 0);
/** Types only. `start` is the customer count when this line began (null: no line yet). */
export function cleanVisit(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const size = Number.isSafeInteger(r.size) && r.size >= EASY_LINE && r.size <= LINE_SIZE ? r.size : LINE_SIZE;
  return {
    v: 1,
    start: Number.isSafeInteger(r.start) && r.start >= 0 ? r.start : null,
    size,
    jar: count(r.jar, JAR_MAX),
    bank: count(r.bank),
    earned: count(r.earned),
    lines: count(r.lines),
    owned: Array.isArray(r.owned) ? ITEMS.map((item) => item.id).filter((id) => r.owned.includes(id)) : [],
    machineAt: Number.isSafeInteger(r.machineAt) && r.machineAt >= 0 ? r.machineAt : null,
    // The thing placed most recently and the customer it arrived before (that customer uses it).
    newest: ITEMS.some((item) => item.id === r.newest?.id) && Number.isSafeInteger(r.newest.at) && r.newest.at >= 0 ? { id: r.newest.id, at: r.newest.at } : null,
  };
}
/**
 * What the coins buy, in order: each a new thing to do. The next one sits on
 * the shelf as a pale outline with a slot for each coin it costs.
 */
export const ITEMS = [
  { id: 'machine', cost: 5, name: 'The soft-serve machine' },
  { id: 'mango', cost: 10, name: 'The mango tub' },
  { id: 'kesar', cost: 15, name: 'The kesar pista tub' },
  { id: 'rose', cost: 15, name: 'The rose tub' },
  // Kulfi on a stick: a third kind of dish beside the cone and the cup.
  { id: 'kulfi', cost: 20, name: 'Kulfi on a stick' },
];
export const nextItem = (visit) => ITEMS.find((item) => !visit.owned.includes(item.id)) || null;
/** The coins saved fill the next item's slots; when they are all full it comes. */
export const itemDue = (visit) => {
  const item = nextItem(visit);
  return !!item && visit.bank >= item.cost;
};
/** Delivered and placed: the coins in its slots are spent; the machine is used from the next customer on. */
export function deliver(visit, served) {
  const item = nextItem(visit);
  if (!item || visit.bank < item.cost) return visit;
  return {
    ...visit,
    bank: visit.bank - item.cost,
    owned: [...visit.owned, item.id],
    machineAt: item.id === 'machine' ? served : visit.machineAt,
    newest: { id: item.id, at: served },
  };
}
/**
 * A line starts where she is now if there is none, or if the saved one is from
 * the future. Easy tonight switched on (or off) since she left changes the
 * length of the line she is in, but never sends away someone already served
 * or the customer at the counter (`tasting`: the one at the counter was served).
 */
export function restoredVisit(raw, served, easy, tasting = false) {
  const visit = cleanVisit(raw);
  if (visit.start == null || visit.start > served)
    Object.assign(visit, { start: served, size: easy ? EASY_LINE : LINE_SIZE, jar: 0 });
  const met = lineServed(visit, served) + (tasting ? 0 : 1);
  if (met <= LINE_SIZE) visit.size = Math.max(met, easy ? EASY_LINE : LINE_SIZE);
  return visit;
}
/** How many customers of this line have been served (the tasting one included). */
export const lineServed = (visit, served) => Math.max(0, served - visit.start);
/** Everyone in the line has been served: the shop closes and the jar is counted. */
export const lineDone = (visit, served) => lineServed(visit, served) >= visit.size;
/** Who is still waiting behind the customer at the counter, nearest first. */
export function lineWaiting(visit, served, winter, atCounter = true) {
  const end = visit.start + visit.size;
  const from = served + (atCounter ? 1 : 0);
  return Array.from({ length: Math.max(0, end - from) }, (_, i) => guestFor(from + i, winter));
}
/** A customer served right (first time or fixed) pays one coin for every scoop. */
export const payCoin = (visit, coins = 1) => ({ ...visit, jar: Math.min(JAR_MAX, visit.jar + coins) });
/** Counted: the jar's coins go to the shop's savings, and the next line begins here. */
export function closeLine(visit, served, easy) {
  return {
    ...visit,
    bank: visit.bank + visit.jar,
    earned: visit.earned + visit.jar,
    lines: visit.lines + 1,
    jar: 0,
    start: served,
    size: easy ? EASY_LINE : LINE_SIZE,
  };
}

/**
 * After a favourite is served right: one more time made; and if it was asked by
 * heart and she made it with no look and no second try, she knows it by heart.
 */
export function noteFavorite(favs, order, { matched, clean }) {
  if (!order?.favorite || !matched || !FAVORITES[order.guest]) return favs;
  const made = { ...favs.made, [order.guest]: Math.min(999, (favs.made[order.guest] || 0) + 1) };
  const known = order.recall && clean && !favs.known.includes(order.guest) ? [...favs.known, order.guest] : favs.known;
  return { ...favs, made, known };
}
