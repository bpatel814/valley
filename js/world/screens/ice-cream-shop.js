import router, { homeButton, muteButton, iconSVG } from '../router.js';
import settings from '../../state/settings.js';
import session from '../../state/session.js';
import progress from '../../state/progress.js';
import db from '../../state/db.js';
import speech from '../../audio/speech.js';
import sfx from '../../audio/sfx.js';
import { installIdleHelp } from '../idle-help.js';
import { christmasActive, christmasArt, snowySeason } from '../../data/season.js';
import {
  SHOP_KEY,
  MEMORY_KEY,
  BASES,
  TOPPINGS,
  LABELS,
  shopArt,
  guestArt,
  guestName,
  guestFor,
  flavorsFor,
  orderFor,
  freshDish,
  readyDish,
  exactDish,
  changeDish,
  dishFits,
  toppingsOpen,
  restoredShop,
  restoredMemory,
  easyTonight,
  planOrder,
  judgeOrder,
  missOrder,
  mismatch,
  VISIT_KEY,
  restoredVisit,
  lineDone,
  payCoin,
  closeLine,
} from '../../data/ice-cream-shop.js';

const node = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });
function image(path) {
  const img = node('img', '');
  img.src = path;
  img.alt = '';
  img.draggable = false;
  return img;
}
function button(cls, label, action) {
  const b = node('button', cls);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.addEventListener('click', action);
  return b;
}
function dishPicture(dish) {
  const stack = node('span', 'scoop-stack');
  stack.dataset.base = dish.base;
  stack.style.setProperty('--layers', String(dish.scoops.length));
  if (!dish.base) return stack;
  const base = image(shopArt(dish.base));
  base.className = 'scoop-base';
  base.dataset.part = dish.base;
  stack.append(base);
  dish.scoops.forEach((id, i) => {
    const img = image(shopArt(id));
    img.className = 'scoop-ball';
    img.dataset.part = id;
    img.dataset.index = i;
    img.style.setProperty('--level', i);
    stack.append(img);
  });
  if (dish.topping) {
    const img = image(shopArt(dish.topping));
    img.className = 'scoop-top';
    img.dataset.part = dish.topping;
    stack.append(img);
  }
  return stack;
}
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const calmMotion = () =>
  document.documentElement.classList.contains('reduced-motion') ||
  !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/**
 * The order gets its own moment before anything else can be touched: big on the
 * counter, built one part at a time (base, scoops from the bottom up, topping),
 * each with a small bounce, its own sound and its name; a short hold, then it
 * floats up into the customer's bubble and only then does the cabinet open.
 * A tap during the hold (after every part has landed) skips the rest of the hold.
 */
async function present(game, replay = false) {
  if (game.presenting || current !== game || game.state.last) return;
  const { scene } = game, order = orderNow(game), run = (game.presentRun = (game.presentRun || 0) + 1);
  const alive = () => current === game && game.presentRun === run;
  const calm = calmMotion();
  game.presenting = true;
  scene.dataset.presenting = 'true';
  const dim = node('div', 'scoop-present-dim');
  const card = node('div', 'scoop-present');
  const stack = fitInBubble(dishPicture(order), order);
  const parts = [...stack.children];
  for (const part of parts) part.classList.add('is-waiting');
  card.append(stack);
  scene.append(dim, card);
  let landed = false, skip = () => {};
  const tapped = (e) => {
    e.preventDefault();
    if (landed) skip();
  };
  scene.addEventListener('pointerdown', tapped, true);
  try {
    await wait(replay ? 120 : 300);
    let named = Promise.resolve();
    for (const [i, part] of parts.entries()) {
      if (!alive()) return;
      part.classList.replace('is-waiting', 'is-landing');
      sfx.play(i === 0 ? 'place' : part.classList.contains('scoop-top') ? 'crunch' : 'shop_scoop');
      // Each flavour and topping is named as it lands (a cone or cup is plain to see;
      // Santa's cocoa is named). The next part lands as the name finishes: 0.62 to 0.95 s.
      const quiet = i === 0 && part.dataset.part !== 'cocoa';
      named = quiet ? Promise.resolve() : say('name_' + part.dataset.part);
      if (i < parts.length - 1) await Promise.all([wait(calm ? 450 : quiet ? 550 : 620), Promise.race([named, wait(950)])]);
    }
    await Promise.all([named, wait(450)]);
    landed = true;
    await Promise.race([wait(150), new Promise((resolve) => (skip = resolve))]);
    if (!alive()) return;
    const ticket = scene.querySelector('.scoop-ticket');
    if (ticket && !calm) {
      const from = card.getBoundingClientRect(), to = ticket.getBoundingClientRect();
      card.classList.add('is-leaving');
      dim.classList.add('is-leaving');
      const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
      card.style.transform = `translate(${dx}px, ${dy}px) scale(${to.width / from.width}, ${to.height / from.height})`;
      await wait(470);
    }
  } finally {
    scene.removeEventListener('pointerdown', tapped, true);
    card.remove();
    dim.remove();
    if (game.presentRun === run) {
      game.presenting = false;
      delete scene.dataset.presenting;
      // She has just watched the order: no pause hint for a little while.
      game.quietUntil = performance.now() + 7000;
    }
  }
}
let current = null,
  writes = Promise.resolve();
// The shop save keeps exactly the shape the earlier build reads; the memory
// level lives in its own key beside it and is written second, and the visit
// (the line, the tip jar and the savings) third.
function persist(game) {
  const copy = structuredClone(game.state), memory = structuredClone(game.memory);
  const visit = game.visit ? structuredClone(game.visit) : null;
  writes = writes
    .catch(() => {})
    .then(() => db.put('kv', SHOP_KEY, copy))
    .then(() => db.put('kv', MEMORY_KEY, memory))
    .then(() => visit && db.put('kv', VISIT_KEY, visit));
  return writes;
}
/** She has served this order once and is putting it right. */
const fixing = (game) => game.memory?.current?.served === game.state.served && game.memory.current.wrong > 0;
/** A small arc for something flying across the counter (a coin, a scoop going home). */
function flight(el, from, to, { ms = 620, lift = 90, spin = 0 } = {}) {
  const dx = to.x - from.x, dy = to.y - from.y;
  el.style.left = from.x + 'px';
  el.style.top = from.y + 'px';
  if (calmMotion() || !el.animate) return Promise.resolve();
  const apex = Math.min(dy, 0) - lift;
  const anim = el.animate(
    [
      { transform: 'translate(-50%, -50%) translate(0, 0) rotate(0deg)' },
      { transform: `translate(-50%, -50%) translate(${dx * 0.5}px, ${apex}px) rotate(${spin / 2}deg)`, offset: 0.45 },
      { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) rotate(${spin}deg)` },
    ],
    { duration: ms, easing: 'cubic-bezier(0.3, 0.1, 0.5, 1)', fill: 'forwards' },
  );
  return anim.finished.catch(() => {});
}
const centre = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
/** Scene coordinates (the scene is the positioned box everything flies in). */
function inScene(game, point) {
  const r = game.scene.getBoundingClientRect();
  return { x: point.x - r.left, y: point.y - r.top };
}
function loadStyles() {
  if (document.getElementById('ice-cream-styles')) return;
  const link = node('link', '');
  link.id = 'ice-cream-styles';
  link.rel = 'stylesheet';
  link.href = 'css/ice-cream-shop.css';
  document.head.append(link);
}
function say(key) {
  return speech.say('shop_' + key);
}
function mountControls(game) {
  game.home = homeButton();
  game.mute = muteButton();
  game.host.append(game.home, game.mute);
}
function orderNow(game) {
  const { served } = game.state, memory = game.memory, pin = memory.current;
  const easy = easyTonight(memory, session.today());
  const order = pin?.served === served ? pin.order : orderFor(served, game.winter, memory.level, easy);
  // Easy tonight keeps the picture up, even for an order she had already started.
  return easy && order.memory ? { ...order, memory: false } : order;
}
function noteOrder(game, change) {
  const pin = game.memory.current;
  if (!pin || pin.served !== game.state.served) return;
  game.memory.current = { ...pin, ...change };
  void persist(game).catch(() => retrySave(game, () => persist(game)));
}
/** Pin the order for the customer at the counter (or keep the one she started). */
function beginOrder(game, returning = false) {
  const { served, dish } = game.state;
  // Each order gets its own two "show me the way" taps and a fresh-sized catch.
  Object.assign(game, { taps: 0, misses: 0, gap: null, sprinkles: null });
  game.memory = planOrder(game.memory, served, game.winter, session.today(), Date.now(), dish);
  const pin = game.memory.current, order = orderNow(game);
  if (!dishFits(dish, pin.order, served, game.winter))
    game.state.dish = [dish.base, ...dish.scoops, dish.topping].reduce(
      (next, id) => (id ? changeDish(next, id, pin.order, served, game.winter) : next),
      freshDish(),
    );
  // Coming back mid-order shows her the whole picture again, like a peek.
  if (returning && game.state.dish.base && order.memory && pin.peeks < 2)
    game.memory.current = { ...pin, returned: true };
  game.peeks = game.memory.current.peeks;
}
// A look is anything that brings the hidden picture back: a tap on the eye or
// the guest, or the pause hint. Two looks in one order keep the picture up.
/** Centre the dish in the bubble and grow a small order to fill it. */
function fitInBubble(stack, order) {
  const layers = order.scoops.length;
  const first = { cup: 0.21, cocoa: 0.36 }[order.base] ?? 0.33;
  const baseH = { cup: 0.29, cocoa: 0.44 }[order.base] ?? 0.42;
  const fill = Math.max(baseH, layers ? first + (layers - 1) * 0.13 + 0.24 : 0, order.topping ? first + layers * 0.13 + 0.23 : 0);
  stack.style.setProperty('--fill', fill.toFixed(3));
  stack.style.setProperty('--zoom', Math.min(1.3, 0.84 / fill).toFixed(3));
  return stack;
}
function showOrder(game, look = false, tap = look, replay = false) {
  const ticket = game.scene.querySelector('.scoop-ticket');
  if (!ticket || game.presenting) return;
  const reveal = () => {
    ticket.classList.remove('is-hidden-order');
    ticket.setAttribute('aria-label', 'Picture of the order');
  };
  if (look && ticket.classList.contains('is-hidden-order')) {
    game.peeks++;
    noteOrder(game, { peeks: Math.min(2, game.peeks) });
    if (tap) sfx.play('tap');
    // Tapping the ghost plays the whole order again, big, then leaves it up.
    if (replay) return void present(game, true).then(() => current === game && reveal());
  }
  reveal();
}
function guide(game, key) {
  if (current !== game) return;
  void say(key);
}
function nextStep(game) {
  const dish = game.state.dish, order = orderNow(game);
  if (!dish.base) return [order.guest === 'santa' ? 'cocoa' : 'intro', '.scoop-options'];
  if (dish.base !== 'cocoa' && dish.scoops.length < order.limit) return ['scoop', '.scoop-options'];
  if (order.topping && !dish.topping) return ['topping', '.scoop-toppings'];
  return ['serve', '.scoop-bell'];
}
/**
 * After "look again", exactly the parts that are not what they asked for give
 * a small wobble (the wrong cone or cup, each wrong scoop, a topping they did
 * not want). If nothing is wrong but something is missing, the shelf it comes
 * from is outlined instead. Returns whether anything on the dish is wrong.
 */
function wobbleWrong(game) {
  const miss = mismatch(game.state.dish, orderNow(game));
  const stack = game.scene.querySelector('.scoop-plate .scoop-stack');
  const parts = [
    miss.base && stack?.querySelector('.scoop-base'),
    ...miss.scoops.map((i) => stack?.querySelector(`.scoop-ball[data-index="${i}"]`)),
    miss.topping && stack?.querySelector('.scoop-top'),
  ].filter(Boolean);
  for (const part of parts) {
    part.classList.remove('is-wrong');
    void part.offsetWidth;
    part.classList.add('is-wrong');
  }
  if (parts.length) {
    sfx.play('shop_wobble');
    return true;
  }
  const shelf = miss.needsBase || miss.needsScoop ? '.scoop-options' : miss.needsTopping ? '.scoop-toppings' : '';
  if (shelf) game.scene.querySelector(shelf)?.classList.add('scoop-hint');
  return false;
}
function idleInvitation(game) {
  game.hinted = true;
  if (game.reopened) {
    // Open again and nobody has been rung in: the bell shows who is waiting.
    const bell = game.scene.querySelector('.scoop-bell');
    bell?.classList.add('scoop-hint');
    guide(game, 'next');
    return () => bell?.classList.remove('scoop-hint');
  }
  if (fixing(game) && !exactDish(game.state.dish, orderNow(game))) {
    // Putting it right: the wrong parts wobble again and the guide says it warmly.
    if (wobbleWrong(game)) setTimeout(() => fixing(game) && !game.busy && guide(game, 'again'), 430);
    else guide(game, nextStep(game)[0]);
    return () => game.scene.querySelectorAll('.scoop-hint').forEach((el) => el.classList.remove('scoop-hint'));
  }
  const [key, selector] = nextStep(game);
  // The hint puts a hidden picture back, the same help as a peek. Before she
  // has picked a cone or cup the picture is still up, so nothing is counted.
  showOrder(game, true, false);
  const target = game.scene.querySelector(selector);
  target?.classList.add('scoop-hint');
  guide(game, key);
  return () => target?.classList.remove('scoop-hint');
}
function paintCabinet(game, order) {
  const { dish, served } = game.state;
  const cabinet = node('div', 'scoop-cabinet');
  cabinet.setAttribute('role', 'group');
  cabinet.setAttribute('aria-label', 'Ice cream ingredients');
  const bases = game.winter ? [...BASES, 'cocoa'] : BASES;
  const choices = dish.base ? (dish.base === 'cocoa' ? [] : flavorsFor(served)) : bases;
  if (dish.base && dish.base !== 'cocoa' && order.guest === 'chellar') choices.push('salmon');
  // On a topping order the topping row is there from the cone or cup on (waiting
  // until a scoop is in), so the flavours never jump up under her finger.
  const topChoices = dish.base && (order.topping || dish.base === 'cocoa') ? TOPPINGS : [];
  function shelf(ids, toppings) {
    if (!ids.length) return;
    const group = node('div', toppings ? 'scoop-toppings' : 'scoop-options');
    group.dataset.bases = String(!dish.base);
    group.dataset.count = ids.length;
    ids.forEach((id) => {
      // Fingers are handled on touch-down (drag, tap); a click with no touch before it (keyboard, switch) places it.
      const b = button('scoop-pot', LABELS[id], () => performance.now() - (game.pointerAt || 0) > 900 && select(game, id));
      b.dataset.ingredient = id;
      b.append(image(shopArt(id)));
      if (!toppings && dish.base && dish.scoops.length >= order.limit) b.disabled = true;
      if (toppings && !toppingsOpen(dish, order)) b.disabled = true;
      if (id === dish.topping) b.classList.add('chosen');
      group.append(b);
    });
    cabinet.append(group);
  }
  shelf(choices, false);
  shelf(topChoices, true);
  return cabinet;
}
function select(game, id, { quiet = false } = {}) {
  if (current !== game || game.busy || game.presenting || game.state.last) return;
  const { dish, served } = game.state;
  const order = orderNow(game);
  let next = changeDish(dish, id, order, served, game.winter);
  if (JSON.stringify(next) === JSON.stringify(dish)) return;
  // A scoop tapped off her dish leaves its place: the next scoop goes back into
  // that place (the ones above lift to make room), so a wrong bottom scoop can
  // be swapped without taking the whole dish apart.
  const gap = game.gap;
  game.gap = null;
  if (next.scoops.length > dish.scoops.length && gap != null && gap < dish.scoops.length) {
    const scoops = [...dish.scoops];
    scoops.splice(gap, 0, next.scoops.at(-1));
    next = { ...next, scoops };
  }
  game.state.dish = next;
  void persist(game).catch(() => retrySave(game, () => persist(game)));
  if (next.topping !== 'sprinkles') game.sprinkles = null;
  // Every act has its own sound: a cone set down, a scoop's plop, a cherry's tock, a cookie, a shake.
  if (!quiet) sfx.play(id === 'undo' ? 'tap' : next.base !== dish.base ? 'place' : next.scoops.length > dish.scoops.length ? 'shop_plop'
    : id === 'cherry' ? 'shop_cherry' : id === 'sprinkles' ? 'shop_rattle' : 'shop_cookie');
  const placed = gap != null && gap < dish.scoops.length ? gap : next.scoops.length - 1;
  game.landed = id === 'undo' ? null
    : next.base !== dish.base ? '.scoop-base'
    : next.scoops.length > dish.scoops.length ? `.scoop-ball[data-index="${placed}"]`
    : '.scoop-top';
  render(game, true);
  if (id === 'undo') return;
  if (served === 0) guide(game, nextStep(game)[0]);
  else introduce(game, dish, next, order);
}
/**
 * A tap on a part of her dish takes it off: any scoop (the ones above settle
 * down), the topping, or the cone or cup once nothing is on it. While she is
 * putting a dish right, a wrong cone or cup takes everything off with it.
 */
function takeOff(game, part) {
  if (current !== game || game.busy || game.presenting || game.state.last || game.phase) return;
  const dish = game.state.dish;
  let next = null;
  game.gap = null;
  if (part.classList.contains('scoop-top')) next = { ...dish, topping: '' };
  else if (part.classList.contains('scoop-ball')) {
    const index = Number(part.dataset.index);
    const scoops = dish.scoops.filter((_, i) => i !== index);
    game.gap = index;
    // A topping never floats on an empty cone: it comes off with the last scoop.
    next = { ...dish, scoops, topping: scoops.length ? dish.topping : '' };
  } else if (part.classList.contains('scoop-base')) {
    const bare = !dish.scoops.length && !dish.topping;
    if (bare || (fixing(game) && mismatch(dish, orderNow(game)).base)) next = freshDish();
  }
  if (!next) return;
  // The part pops off and drops back toward the cabinet.
  const r = part.getBoundingClientRect();
  if (!calmMotion() && r.width) {
    const ghost = part.cloneNode(true);
    ghost.className = 'scoop-popping';
    ghost.style.width = r.width + 'px';
    ghost.style.height = r.height + 'px';
    game.scene.append(ghost);
    const from = inScene(game, centre(part));
    const shelf = game.scene.querySelector('.scoop-cabinet');
    const to = shelf ? inScene(game, centre(shelf)) : { x: from.x - 200, y: from.y + 120 };
    void flight(ghost, from, to, { ms: 520, lift: 70, spin: -40 }).then(() => ghost.remove());
  }
  game.state.dish = next;
  if (next.topping !== 'sprinkles') game.sprinkles = null;
  void persist(game).catch(() => retrySave(game, () => persist(game)));
  sfx.play('shop_pop');
  render(game, true);
}
/**
 * The lines that introduce a step are said the first time she meets that step
 * in a visit, and at most once a visit. A smaller order says nothing new, so
 * nothing ever announces that it got easier. New flavours keep their once-ever line.
 */
function introduce(game, dish, next, order) {
  const { served } = game.state, said = game.introduced;
  const once = (key) => {
    if (said.has(key)) return;
    said.add(key);
    guide(game, key);
  };
  if (!dish.base) {
    if (served === 5) return guide(game, 'blueberry');
    if (served === 8) return guide(game, 'honey');
    if (!order.memory) return;
    const count = order.scoops.length, bigger = count > game.biggest;
    game.biggest = Math.max(game.biggest, count);
    if (!said.has('memory')) return once('memory');
    if (bigger && count === 2) return once('two');
    if (bigger && count === 3) return once('three');
    return;
  }
  if (next.scoops.length > dish.scoops.length && next.scoops.length === order.limit && order.topping && !next.topping)
    once(order.guest === 'chellar' ? 'fish' : 'topping');
}
async function credit(game) {
  const last = game.state.last;
  if (!last || last.credited) return;
  await progress.recordPlay('shop', last.guest, last.id);
  last.credited = true;
  await persist(game);
}
function retrySave(game, action) {
  if (current !== game) return;
  game.scene.querySelector('.scoop-save-retry')?.remove();
  const retry = button('scoop-save-retry', 'Try saving this order again', async () => {
    retry.disabled = true;
    try {
      await action();
      retry.remove();
    } catch {
      retry.disabled = false;
    }
  });
  retry.innerHTML = iconSVG('replay');
  game.scene.append(retry);
}
/**
 * The bell answers the moment her finger lands (pointerdown), not when it lifts
 * (click, about a tenth of a second later on a tablet). A click with no touch
 * before it (keyboard, switch access) still rings it.
 */
function ringBell(game, bell, touch) {
  const now = performance.now();
  if (!touch && now - (game.rangAt || 0) < 700) return;
  if (bell.disabled || current !== game || game.busy || game.presenting || game.phase) return;
  if (touch) game.rangAt = now;
  if (game.state.last || game.reopened) {
    bell.classList.add('is-pressed');
    void nextCustomer(game);
    return;
  }
  if (!readyDish(game.state.dish)) return;
  sfx.play('shop_bell');
  bell.classList.add('is-pressed');
  void serve(game, true);
}
async function serve(game, rung = false) {
  if (game.busy || game.state.last || game.phase || current !== game || !readyDish(game.state.dish)) return;
  const { state } = game,
    order = orderNow(game);
  const matched = exactDish(state.dish, order);
  // The first time a dish is not what they asked for, she gets to look again and fix it.
  if (!matched && !fixing(game)) return lookAgain(game, rung);
  const last = {
    guest: order.guest,
    id: 'shop-' + (crypto.randomUUID?.() || Date.now() + '-' + Math.random().toString(16).slice(2)),
    matched,
    credited: false,
    dish: structuredClone(state.dish),
  };
  game.fixedNow = matched && fixing(game);
  game.memory = judgeOrder(game.memory, state.dish, session.today(), Date.now());
  // A customer served right (first time or fixed) leaves a coin in the tip jar.
  game.coinFlight = matched;
  if (matched) game.visit = payCoin(game.visit);
  state.served++;
  state.recent = [...state.recent, order.guest].slice(-10);
  state.last = last;
  state.dish = freshDish();
  if (!rung) sfx.play('shop_bell');
  game.scene.dataset.ringing = 'true';
  await finishOrder(game);
}
/**
 * Not what they asked for, the first time. The dish goes up to the customer,
 * who looks at it; the guide says a warm "Hmm, look again!"; the dish comes
 * back down to her, the order plays again big, and then stays up in the bubble
 * while the parts that do not match give a small wobble. Nothing is lost.
 */
async function lookAgain(game, rung) {
  if (game.busy || current !== game) return;
  game.busy = true;
  const { scene } = game, calm = calmMotion();
  const run = (game.lookRun = (game.lookRun || 0) + 1);
  const alive = () => current === game && game.lookRun === run && !game.state.last;
  game.memory = missOrder(game.memory);
  void persist(game).catch(() => retrySave(game, () => persist(game)));
  if (!rung) sfx.play('shop_bell');
  scene.dataset.ringing = 'true';
  try {
    scene.dataset.looking = 'true';
    await wait(calm ? 150 : 600);
    if (!alive()) return;
    sfx.play('shop_hmm');
    await wait(380);
    if (!alive()) return;
    await Promise.all([Promise.race([say('again'), wait(2000)]), wait(calm ? 300 : 1150)]);
    if (!alive()) return;
    delete scene.dataset.looking;
    delete scene.dataset.ringing;
    await wait(calm ? 0 : 420);
    if (!alive()) return;
    render(game, true);
  } finally {
    game.busy = false;
    delete scene.dataset.looking;
  }
  // The order plays again, big (present() blocks every tap from its first line).
  await present(game, true);
  if (!alive()) return;
  wobbleWrong(game);
}
async function finishOrder(game) {
  const state = game.state,
    last = state.last;
  if (!last || game.busy || current !== game) return;
  game.busy = true;
  try {
    await persist(game);
    await credit(game);
    if (current !== game) return;
    const coin = game.coinFlight;
    game.coinFlight = false;
    render(game, false, coin);
    void react(game, last, coin, game.fixedNow);
  } catch {
    retrySave(game, () => finishOrder(game));
  } finally {
    game.busy = false;
  }
}
/** The customer tastes it, pays (a coin into the jar), and says their line. */
async function react(game, last, coin, fixed) {
  const alive = () => current === game && game.state.last === last && !game.phase;
  const started = performance.now();
  // The dish reaches them and they pay at once: the coin flies into the jar and
  // lands with its clink. Then they speak (never over the bell or the clink).
  // The dish reaches them: one lick.
  setTimeout(() => alive() && sfx.play('shop_lick'), calmMotion() ? 120 : 860);
  if (coin) {
    await wait(calmMotion() ? 450 : 1120);
    if (!alive()) return;
    await dropCoin(game);
    await wait(180);
  } else await wait(calmMotion() ? 450 : 1150);
  if (!alive()) return;
  if (fixed) await say('fixed');
  else if (!last.matched) await say('surprise');
  if (!alive()) return;
  await say(last.guest.replaceAll('-', '_'));
  if (!alive() || !lineDone(game.visit, game.state.served)) return;
  // That was the last customer in the line: the shop closes for a moment.
  await wait(Math.max(600, 2800 - (performance.now() - started)));
  if (alive()) closeShop(game);
}
/** The coin flies from the customer into the jar and lands with a clink. */
function dropCoin(game) {
  const slot = game.jarEl.querySelector('.scoop-jar-coin.is-incoming');
  const guest = game.scene.querySelector('.scoop-guest');
  if (!slot) return;
  const land = () => {
    slot.classList.remove('is-incoming');
    slot.classList.add('is-landing');
    game.jarEl.classList.remove('is-clinking');
    void game.jarEl.offsetWidth;
    game.jarEl.classList.add('is-clinking');
    sfx.play('shop_coin');
  };
  if (!guest || calmMotion()) return land();
  const g = guest.getBoundingClientRect();
  const coin = image(shopArt('coin'));
  coin.className = 'scoop-coin-flying';
  game.scene.append(coin);
  const from = inScene(game, { x: g.left + g.width * 0.55, y: g.top + g.height * 0.62 });
  return flight(coin, from, inScene(game, centre(slot)), { ms: 700, lift: 110, spin: 540 }).then(() => {
    coin.remove();
    if (current === game && slot.isConnected) land();
  });
}
/** A tap on the jar during the line: it wobbles and the coins jingle. */
function jingle(game) {
  const jar = game.jarEl;
  jar.classList.remove('is-jingling');
  void jar.offsetWidth;
  jar.classList.add('is-jingling');
  sfx.play(game.visit.jar ? 'shop_jar' : 'tap');
}
/**
 * Closing time, after the last customer in the line: the sign turns to closed,
 * the jar slides forward, and she tips it (a tap or a drag on the jar).
 */
function closeShop(game) {
  if (current !== game || game.phase === 'closing') return;
  game.phase = 'closing';
  game.tipped = false;
  game.reopened = false;
  const run = (game.closeRun = (game.closeRun || 0) + 1);
  const alive = () => current === game && game.phase === 'closing' && game.closeRun === run;
  speech.cancel();
  render(game);
  sfx.play('shop_sign');
  void (async () => {
    await wait(calmMotion() ? 300 : 1150);
    if (!alive()) return;
    if (!game.visit.jar) return void reopen(game);
    guide(game, 'closing');
    // While the jar waits it sways now and then; the guide asks again after 9 s,
    // after 20 s, and then every half minute, so closing time never just sits there.
    for (const gap of [9000, 11000, 30000, 30000, 30000, 30000]) {
      await wait(gap);
      if (!alive() || game.tipped) return;
      if (document.hidden || session.isBreakLocked()) continue;
      jingle(game);
      guide(game, 'closing');
    }
  })();
}
/** The coins come out one at a time into a row on the counter, counted aloud. */
async function countCoins(game) {
  if (game.tipped || game.phase !== 'closing' || current !== game) return;
  game.tipped = true;
  const run = game.closeRun, calm = calmMotion();
  const alive = () => current === game && game.phase === 'closing' && game.closeRun === run;
  const n = game.visit.jar, jar = game.jarEl;
  speech.cancel();
  jar.classList.add('is-tipped');
  sfx.play('shop_tip');
  await wait(calm ? 80 : 520);
  if (!alive()) return;
  const row = node('div', 'scoop-count-row');
  const slots = Array.from({ length: n }, () => {
    const slot = image(shopArt('coin'));
    slot.className = 'scoop-count-coin';
    row.append(slot);
    return slot;
  });
  game.scene.append(row);
  for (let i = 0; i < n; i++) {
    if (!alive()) return;
    const inJar = jar.querySelector('.scoop-jar-coins')?.lastElementChild;
    const j = jar.getBoundingClientRect();
    const mouth = inScene(game, { x: j.left + j.width * 0.12, y: j.top + j.height * 0.5 });
    inJar?.remove();
    if (!calm) {
      const coin = image(shopArt('coin'));
      coin.className = 'scoop-coin-flying';
      game.scene.append(coin);
      await flight(coin, mouth, inScene(game, centre(slots[i])), { ms: 420, lift: 46, spin: -300 });
      coin.remove();
      if (!alive()) return;
    }
    slots[i].classList.add('is-counted');
    sfx.play('shop_count');
    // The number right after the coin's tock, never on top of it.
    await wait(130);
    if (!alive()) return;
    const said = speech.say('digit_' + (i + 1));
    await Promise.all([wait(calm ? 520 : 760), Promise.race([said, wait(1300)])]);
  }
  if (!alive()) return;
  await Promise.all([Promise.race([say('coins_' + n), wait(2400)]), wait(900)]);
  if (!alive()) return;
  // Counted: the coins are the shop's now, and the next line begins.
  game.visit = closeLine(game.visit, game.state.served, easyTonight(game.memory, session.today()));
  void persist(game).catch(() => retrySave(game, () => persist(game)));
  sfx.play('shop_save');
  row.classList.add('is-saving');
  jar.classList.remove('is-tipped');
  await wait(calm ? 150 : 950);
  row.remove();
  if (alive()) reopen(game);
}
/** The sign turns back to open and the next line of customers is waiting. */
function reopen(game) {
  if (current !== game) return;
  if (lineDone(game.visit, game.state.served)) {
    game.visit = closeLine(game.visit, game.state.served, easyTonight(game.memory, session.today()));
    void persist(game).catch(() => retrySave(game, () => persist(game)));
  }
  game.phase = null;
  game.lineArrives = true;
  // Nobody at the counter yet: the bell shows who is first, and she rings them in
  // when she wants to.
  game.reopened = true;
  game.reopenedAt = performance.now();
  sfx.play('shop_sign');
  render(game);
  setTimeout(() => game.reopened && game.phase == null && guide(game, 'open'), 520);
}
async function nextCustomer(game) {
  if (game.busy || current !== game || !(game.state.last || game.reopened) || game.phase) return;
  game.busy = true;
  const last = game.state.last;
  try {
    if (last) await credit(game);
    if (current !== game) return;
    game.state.last = null;
    game.reopened = false;
    beginOrder(game);
    await persist(game);
    if (current !== game) return;
    sfx.play(sfx.familyCue(orderNow(game).guest, 'door'));
    render(game);
    void present(game).then(() => guide(game, nextStep(game)[0]));
  } catch {
    game.state.last = last;
    retrySave(game, () => nextCustomer(game));
  } finally {
    game.busy = false;
  }
}
// ---- The parts of the counter that stay put between renders, so they can move.
function buildFixtures(game) {
  const line = node('div', 'scoop-line');
  line.setAttribute('aria-label', 'Customers waiting in line');
  const sign = node('div', 'scoop-sign');
  const card = node('span', 'scoop-sign-card');
  const open = image(shopArt('sign-open'));
  open.className = 'scoop-sign-open';
  const closed = image(shopArt('sign-closed'));
  closed.className = 'scoop-sign-closed';
  card.append(open, closed);
  sign.append(card);
  const jar = node('div', 'scoop-jar');
  jar.setAttribute('role', 'img');
  const body = node('span', 'scoop-jar-body');
  const coins = node('span', 'scoop-jar-coins');
  // The painted coin, drawn once per coin, sits inside the painted jar.
  const glass = image(shopArt('tip-jar'));
  glass.className = 'scoop-jar-glass';
  body.append(glass, coins);
  jar.append(body);
  jar.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || current !== game || game.presenting || game.phase === 'closing') return;
    e.preventDefault();
    if (!game.busy) jingle(game);
  });
  // At closing time the jar is the only thing on the counter: a touch anywhere tips it.
  game.scene.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || current !== game || game.phase !== 'closing') return;
    e.preventDefault();
    void countCoins(game);
  });
  jar.addEventListener('keydown', (e) => {
    if (game.phase !== 'closing' || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    void countCoins(game);
  });
  for (const el of [line, sign, jar]) el.dataset.keep = 'true';
  Object.assign(game, { lineEl: line, signEl: sign, jarEl: jar });
  game.scene.append(line, sign, jar);
}
/** The faces still waiting in line; one leaves the row as they step up to the counter. */
function paintLine(game) {
  const { state, visit, lineEl } = game;
  const closing = game.phase === 'closing';
  const arriving = game.lineArrives;
  game.lineArrives = false;
  // While someone is tasting, the next customer is still in the line.
  const from = state.served + (state.last || game.reopened ? 0 : 1);
  const want = closing ? [] : Array.from({ length: Math.max(0, visit.start + visit.size - from) }, (_, i) => from + i);
  const have = new Map([...lineEl.children].filter((el) => !el.classList.contains('is-leaving')).map((el) => [Number(el.dataset.n), el]));
  for (const [n, face] of have) {
    if (want.includes(n)) continue;
    face.classList.add('is-leaving');
    setTimeout(() => face.remove(), calmMotion() ? 0 : 520);
  }
  want.forEach((n, i) => {
    let face = have.get(n);
    if (!face) {
      face = node('span', 'scoop-face');
      face.dataset.n = n;
      face.title = guestName(guestFor(n, game.winter));
      face.append(image(guestArt(guestFor(n, game.winter), 'ordering')));
      if (arriving) {
        face.classList.add('is-arriving');
        face.style.animationDelay = 120 + i * 150 + 'ms';
      }
      lineEl.append(face);
    }
    face.style.order = String(i);
  });
  lineEl.setAttribute('aria-label', want.length + ' customers waiting in line');
}
/** The sign turns on its hook; the face changes at the moment it is edge-on. */
function turnSign(game, closed) {
  const sign = game.signEl;
  if (sign.classList.contains('is-closed') === closed) return;
  clearTimeout(game.signTimer);
  if (calmMotion() || !sign.isConnected) return void sign.classList.toggle('is-closed', closed);
  sign.classList.remove('is-flipping');
  void sign.offsetWidth;
  sign.classList.add('is-flipping');
  game.signTimer = setTimeout(() => sign.classList.toggle('is-closed', closed), 315);
  setTimeout(() => sign.classList.remove('is-flipping'), 720);
}
function paintJar(game, incoming = false) {
  const { jarEl, visit } = game;
  const coins = jarEl.querySelector('.scoop-jar-coins');
  if (!game.tipped || game.phase !== 'closing') {
    while (coins.children.length < visit.jar) {
      const coin = image(shopArt('coin'));
      coin.className = 'scoop-jar-coin';
      coins.append(coin);
    }
    while (coins.children.length > visit.jar) coins.lastElementChild.remove();
  }
  [...coins.children].forEach((coin, i) => coin.classList.toggle('is-incoming', incoming && i === coins.children.length - 1));
  const forward = game.phase === 'closing';
  // Start the slide forward from where the jar stands, even on the first paint.
  if (forward && !jarEl.classList.contains('is-forward')) void getComputedStyle(jarEl).left;
  jarEl.classList.toggle('is-forward', forward);
  if (game.phase !== 'closing') jarEl.classList.remove('is-tipped');
  jarEl.setAttribute('aria-label', (forward ? 'Tip the jar and count the coins: ' : 'Tip jar with ') + visit.jar + (visit.jar === 1 ? ' coin' : ' coins'));
  jarEl.setAttribute('role', forward ? 'button' : 'img');
  if (forward) jarEl.tabIndex = 0;
  else jarEl.removeAttribute('tabindex');
}
function render(game, editing = false, coinIncoming = false) {
  const { state, scene } = game,
    last = state.last,
    closing = game.phase === 'closing',
    // Nobody at the counter: closing time, or just opened again.
    away = closing || game.reopened,
    order = orderNow(game);
  const customer = away ? '' : last?.guest || order.guest;
  const previousPhase = scene.dataset.phase;
  game.hinted = false;
  delete scene.dataset.ringing;
  for (const child of [...scene.children]) if (!child.dataset.keep) child.remove();
  scene.dataset.edit = String(editing);
  const arriving = scene.dataset.customer !== customer;
  scene.dataset.customer = customer;
  scene.dataset.phase = closing ? 'closing' : last ? 'tasting' : 'ordering';
  scene.dataset.served = state.served;
  scene.dataset.fixing = String(!last && fixing(game));
  paintLine(game);
  turnSign(game, closing);
  paintJar(game, coinIncoming);
  if (closing) return;
  if (customer) {
    const character = button(
      'scoop-guest',
      guestName(customer) + (last ? ' tasting' : ' - see the order'),
      () => {
        if (last) guide(game, customer.replaceAll('-', '_'));
        else showOrder(game, true, true, true);
      },
    );
    character.dataset.compact = String(['bear', 'unicorn-kitty', 'chellar', 'ishan', 'santa'].includes(customer));
    // Only a new customer walks in; the one tasting stays where she is.
    if (!arriving) character.classList.add('is-staying');
    // Dada's laughing picture is a full-length drawing: draw it at the same size as his others.
    character.dataset.tall = String(customer === 'dada' && !!last);
    character.append(image(guestArt(customer, last ? 'tasting' : 'ordering')));
    scene.append(character);
  }
  if (last && !away && previousPhase === 'ordering') {
    const delivery = dishPicture(last.dish);
    delivery.classList.add('scoop-delivery');
    scene.append(delivery);
    delivery.addEventListener('animationend', () => delivery.remove(), { once: true });
  }
  if (!last && !away) {
    const ticket = button('scoop-ticket', 'Picture of the order', () => showOrder(game, true, true, true));
    // The dish picture is the whole order, as large as the bubble allows.
    ticket.append(fitInBubble(dishPicture(order), order));
    // A customer waits for her to start. When it hides, a pale ghost of the same
    // dish stays in the bubble; a tap brings it back. After a second look, or
    // once she is putting a dish right, the picture stays beside her.
    const ghost = editing && order.memory && state.dish.base && game.peeks < 2 && !fixing(game);
    if (ghost) {
      ticket.setAttribute('aria-label', 'See the order again');
      // The moment it hides, the picture fades to its ghost rather than vanishing.
      if (game.ghosted) ticket.classList.add('is-hidden-order');
      else requestAnimationFrame(() => requestAnimationFrame(() => ticket.isConnected && ticket.classList.add('is-hidden-order')));
    }
    game.ghosted = ghost;
    scene.append(ticket);
  }
  const plate = node('div', 'scoop-plate');
  if (!last) {
    plate.setAttribute('role', 'img');
    plate.setAttribute('aria-label', 'Your ice cream');
  }
  plate.dataset.work = '';
  const work = dishPicture(state.dish);
  // The part she just put on lands with a small squash.
  const landed = game.landed;
  game.landed = null;
  if (landed) work.querySelector(landed)?.classList.add('is-plopping');
  const sprinkled = work.querySelector('.scoop-top[data-part="sprinkles"]');
  if (sprinkled) sprinkled.dataset.stage = String(game.sprinkles ?? 3);
  plate.append(work);
  scene.append(plate);
  if (!last && !away) {
    scene.append(paintCabinet(game, order));
    if (state.dish.base) {
      const undo = button('scoop-undo', 'Take off the last ingredient', () => select(game, 'undo'));
      undo.innerHTML = iconSVG('undo');
      scene.append(undo);
    }
  }
  // The last customer in the line has been served: no one is next until closing time.
  const lastInLine = !!last && !game.reopened && lineDone(game.visit, state.served);
  const bell = button(
    'scoop-bell',
    last || away ? 'Next customer' : 'Give your ice cream to ' + guestName(customer),
    () => ringBell(game, bell, false),
  );
  bell.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && e.button === 0) ringBell(game, bell, true);
  });
  bell.dataset.action = last || away ? 'next' : 'serve';
  bell.disabled = (!last && !away && !readyDish(state.dish)) || lastInLine;
  bell.append(image(shopArt('bell')));
  if (last || away) {
    if (last && previousPhase === 'ordering' && !away) {
      bell.disabled = true;
      bell.classList.add('scoop-just-rang');
      // The next customer can be rung in once this one has paid.
      if (!lastInLine) setTimeout(() => { bell.disabled = false; }, coinIncoming ? 1750 : 800);
    }
    if (last && !away) {
      const receipt = node('span', 'scoop-receipt');
      receipt.setAttribute('aria-label', 'The recipe you made');
      receipt.append(dishPicture(last.dish));
      scene.append(receipt);
    }
    if (!lastInLine) {
      const next = node('span', 'scoop-next-face');
      next.append(image(guestArt(order.guest, 'ordering')));
      bell.append(next);
    }
  }
  scene.append(bell);
}
/** The part of her dish under a point: the topping, then scoops from the top down, then the base. */
function partAt(scene, x, y) {
  const stack = scene.querySelector('.scoop-plate .scoop-stack');
  if (!stack) return null;
  const balls = [...stack.querySelectorAll('.scoop-ball')].reverse();
  const parts = [stack.querySelector('.scoop-top'), ...balls, stack.querySelector('.scoop-base')].filter(Boolean);
  return parts.find((part) => {
    const r = part.getBoundingClientRect();
    return x >= r.left + r.width * 0.1 && x <= r.right - r.width * 0.1 && y >= r.top + r.height * 0.08 && y <= r.bottom;
  }) || null;
}
// ---- Her hands: a scoop is dragged out of its tub on the scooper, a topping is
// carried and dropped, the sprinkles are shaken from the shaker. A plain tap on a
// tub hops the scoop toward the dish and back (showing the way); after two of
// those in one order a tap places it, so she is never stuck. A drag let go far
// from the dish rolls back to its tub; each miss in an order makes the dish's
// catch bigger, and after two any drag out of the tub lands.
const SCOOPER_BOWL = { x: 0.26, y: 0.22 };
function kindOf(id) {
  if (BASES.includes(id) || id === 'cocoa') return 'base';
  if (id === 'sprinkles') return 'shaker';
  if (TOPPINGS.includes(id)) return 'topping';
  return 'scoop';
}
/** Where on screen the next scoop (or the topping) will sit on her dish. */
function landingPoint(game, kind) {
  const stack = game.scene.querySelector('.scoop-plate .scoop-stack');
  if (!stack) return null;
  const r = stack.getBoundingClientRect(), dish = game.state.dish;
  const first = { cup: 0.21, cocoa: 0.36 }[dish.base] ?? 0.33;
  const gap = game.gap != null && game.gap < dish.scoops.length ? game.gap : dish.scoops.length;
  const up = kind === 'scoop' ? first + gap * 0.13 + 0.12 : first + dish.scoops.length * 0.13 + 0.14;
  return { x: r.left + r.width / 2, y: r.bottom - up * r.height };
}
/** The dish's catch: generous, bigger after each miss this order, and after two misses anywhere off the cabinet. */
function inCatch(game, x, y, from) {
  const plate = game.scene.querySelector('.scoop-plate');
  if (!plate) return false;
  const misses = game.misses || 0;
  if (misses >= 2) return Math.hypot(x - from.x, y - from.y) > 70;
  const r = plate.getBoundingClientRect();
  if (misses === 1) {
    const cab = game.scene.querySelector('.scoop-cabinet')?.getBoundingClientRect();
    return x > (cab ? cab.right : r.left - r.width) - 10 && y > r.top - r.height * 0.9;
  }
  return x > r.left - r.width * 0.45 && x < r.right + r.width * 0.45 && y > r.top - r.height * 0.75 && y < r.bottom + r.height * 0.25;
}
function carryFor(id, kind) {
  const carry = node('span', 'scoop-carry');
  carry.dataset.kind = kind;
  if (kind === 'scoop') {
    const tool = image(shopArt('scooper'));
    tool.className = 'scoop-carry-tool';
    carry.append(tool);
  }
  const item = image(shopArt(kind === 'shaker' ? 'shaker' : id));
  item.className = 'scoop-carry-item';
  carry.append(item);
  document.body.append(carry);
  return carry;
}
const place = (el, x, y) => {
  el.style.left = x + 'px';
  el.style.top = y + 'px';
};
/** Move a carried thing along a small arc (fixed-position coordinates). */
function glide(el, to, { ms = 320, lift = 60, shrink = 1 } = {}) {
  const x0 = parseFloat(el.style.left), y0 = parseFloat(el.style.top);
  place(el, to.x, to.y);
  if (calmMotion() || !el.animate) return Promise.resolve();
  const mid = { left: (x0 + to.x) / 2 + 'px', top: Math.min(y0, to.y) - lift + 'px' };
  return el.animate(
    [{ left: x0 + 'px', top: y0 + 'px', scale: 1 }, { ...mid, scale: (1 + shrink) / 2 }, { left: to.x + 'px', top: to.y + 'px', scale: shrink }],
    { duration: ms, easing: 'cubic-bezier(0.35, 0.1, 0.4, 1)' },
  ).finished.catch(() => {});
}
/** The scoop (or topping) lands on her dish: it drops the last little way and squashes. */
async function land(game, carry, id, kind) {
  const to = landingPoint(game, kind);
  if (to) await glide(carry, to, { ms: 170, lift: 12 });
  carry.remove();
  game.misses = 0;
  select(game, id);
}
/** A tap on a tub: the scoop hops toward the dish and back, the way to go. */
async function hop(game, carry, home) {
  const plate = game.scene.querySelector('.scoop-plate')?.getBoundingClientRect();
  sfx.play('shop_hop');
  if (plate) {
    const toward = { x: home.x + (plate.left + plate.width / 2 - home.x) * 0.55, y: home.y + (plate.top + plate.height * 0.3 - home.y) * 0.55 };
    await glide(carry, toward, { ms: 300, lift: 70 });
    await glide(carry, home, { ms: 300, lift: 40, shrink: 0.4 });
  }
  carry.remove();
}
/** Let go away from the dish: it rolls back into its tub. Nothing is lost. */
async function rollBack(carry, home) {
  sfx.play('shop_roll');
  carry.classList.add('is-rolling');
  await glide(carry, home, { ms: 360, lift: 24, shrink: 0.3 });
  carry.remove();
}
/** One shake of the shaker over her dish drops a few more sprinkles. */
function shake(game, carry) {
  sfx.play('shop_rattle');
  carry.classList.remove('is-shaking');
  void carry.offsetWidth;
  carry.classList.add('is-shaking');
  const { dish, served } = game.state;
  if (dish.topping !== 'sprinkles') {
    // The first sprinkles land: only her dish is repainted while her finger is still down.
    const next = changeDish(dish, 'sprinkles', orderNow(game), served, game.winter);
    if (next === dish) return;
    game.state.dish = next;
    game.sprinkles = 1;
    game.stale = true;
    void persist(game).catch(() => retrySave(game, () => persist(game)));
    const plate = game.scene.querySelector('.scoop-plate');
    if (plate) {
      const work = dishPicture(next);
      const top = work.querySelector('.scoop-top');
      if (top) {
        top.dataset.stage = '1';
        top.classList.add('is-plopping');
      }
      plate.replaceChildren(work);
    }
  } else {
    game.sprinkles = Math.min(3, (game.sprinkles || 1) + 1);
    const top = game.scene.querySelector('.scoop-plate .scoop-top');
    if (top) top.dataset.stage = String(game.sprinkles);
  }
}
/** After the shaker is put down, what landed settles into a full sprinkle. */
function settleSprinkles(game) {
  if (game.state.dish.topping === 'sprinkles' && (game.sprinkles ?? 3) < 3) {
    game.sprinkles = 3;
    const top = game.scene.querySelector('.scoop-plate .scoop-top');
    if (top) top.dataset.stage = '3';
  }
  // The rest of the counter catches up once the shaker is put down.
  if (game.stale && current === game && !game.state.last) {
    game.stale = false;
    render(game, true);
  }
}
async function shakeOver(game, carry, home, times = 3) {
  const to = landingPoint(game, 'shaker');
  if (to) await glide(carry, { x: to.x, y: to.y - 40 }, { ms: 380, lift: 60 });
  for (let i = 0; i < times && current === game; i++) {
    shake(game, carry);
    await wait(260);
  }
  settleSprinkles(game);
  await glide(carry, home, { ms: 340, lift: 40, shrink: 0.4 });
  carry.remove();
}
function handsInteractions(game) {
  const scene = game.scene;
  let drag = null, swallow = false;
  const clear = () => {
    drag?.carry?.remove();
    drag?.ghost?.remove();
    scene.querySelector('.scoop-plate.is-target')?.classList.remove('is-target');
    drag = null;
  };
  const target = (on) => scene.querySelector('.scoop-plate')?.classList.toggle('is-target', on);
  scene.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || drag || game.busy || game.presenting || game.state.last || game.phase) return;
    const pot = e.target.closest('[data-ingredient]');
    const plate = !pot && e.target.closest('.scoop-plate');
    if ((!pot && !plate) || pot?.disabled) return;
    game.pointerAt = performance.now();
    if (plate) return void (drag = { id: e.pointerId, x: e.clientX, y: e.clientY, plate: true });
    const id = pot.dataset.ingredient, kind = kindOf(id);
    const home = centre(pot);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), ingredient: id, kind, home, moved: 0, last: { x: e.clientX, y: e.clientY } };
    if (kind === 'base') return;
    // It comes up under her finger at once: the scoop curls up on the scooper with a scrape.
    drag.carry = carryFor(id, kind);
    place(drag.carry, e.clientX, e.clientY);
    drag.carry.classList.add('is-lifting');
    sfx.play(kind === 'scoop' ? 'shop_scrape' : kind === 'shaker' ? 'shop_rattle' : 'shop_pick');
    if (e.isTrusted && scene.hasPointerCapture?.(e.pointerId) === false) scene.setPointerCapture(e.pointerId);
  });
  scene.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.last.x, dy = e.clientY - drag.last.y;
    drag.moved += Math.hypot(dx, dy);
    if (drag.plate || drag.kind === 'base') {
      // The dish itself, or a cone or cup, carried as a picture.
      if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
        drag.ghost = drag.plate ? dishPicture(game.state.dish) : node('span', 'scoop-drag-ingredient');
        if (!drag.plate) drag.ghost.append(image(shopArt(drag.ingredient)));
        drag.ghost.classList.add('scoop-flying');
        document.body.append(drag.ghost);
      }
      if (drag.ghost) place(drag.ghost, e.clientX, e.clientY);
    } else {
      place(drag.carry, e.clientX, e.clientY);
      const over = inCatch(game, e.clientX, e.clientY, drag.home);
      target(over);
      if (drag.kind === 'shaker' && over && drag.moved > 20) {
        // A shake is a turn of direction (up and down, or side to side) after a little travel.
        const axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y', sign = Math.sign(axis === 'x' ? dx : dy);
        if (sign) {
          if (drag.dir && (drag.dir.axis !== axis || drag.dir.sign !== sign) && drag.run > 14 && performance.now() - (drag.shookAt || 0) > 120) {
            drag.shookAt = performance.now();
            drag.shakes = (drag.shakes || 0) + 1;
            shake(game, drag.carry);
            drag.run = 0;
          }
          if (!drag.dir || drag.dir.axis !== axis || drag.dir.sign !== sign) {
            drag.dir = { axis, sign };
            drag.run = 0;
          }
          drag.run += Math.abs(axis === 'x' ? dx : dy);
        }
      }
    }
    drag.last = { x: e.clientX, y: e.clientY };
  });
  scene.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    target(false);
    const tapped = d.moved < 12;
    if (!tapped || d.ghost) {
      swallow = true;
      setTimeout(() => (swallow = false), 0);
    }
    if (d.plate) {
      d.ghost?.remove();
      if (d.ghost) {
        const over = document.elementFromPoint(e.clientX, e.clientY);
        if (over?.closest('.scoop-guest,.scoop-bell,.scoop-ticket')) void serve(game);
      } else {
        // A tap on her dish takes off the part under her finger (top-most first).
        const part = partAt(scene, e.clientX, e.clientY);
        if (part) takeOff(game, part);
      }
      return;
    }
    if (d.kind === 'base') {
      d.ghost?.remove();
      if (tapped || inCatch(game, e.clientX, e.clientY, d.home)) select(game, d.ingredient);
      return;
    }
    const { carry, ingredient: id, kind, home } = d;
    carry.classList.remove('is-lifting');
    if (tapped) {
      // A plain tap: the first two in an order show the way; after that a tap places it.
      if ((game.taps || 0) < 2) {
        game.taps = (game.taps || 0) + 1;
        void hop(game, carry, home);
        // Once a visit, the guide says what the hop is showing.
        if (!game.introduced.has('slide')) {
          game.introduced.add('slide');
          const base = game.state.dish.base;
          setTimeout(() => guide(game, base === 'cone' ? 'slide_cone' : base === 'cup' ? 'slide_cup' : 'slide'), 420);
        }
      } else if (kind === 'shaker') void shakeOver(game, carry, home);
      else void land(game, carry, id, kind);
      return;
    }
    if (kind === 'shaker') {
      if (d.shakes) {
        settleSprinkles(game);
        game.misses = 0;
        void glide(carry, home, { ms: 340, lift: 40, shrink: 0.4 }).then(() => carry.remove());
      } else if (inCatch(game, e.clientX, e.clientY, home)) void shakeOver(game, carry, home, 2);
      else {
        game.misses = (game.misses || 0) + 1;
        void rollBack(carry, home);
      }
      return;
    }
    if (inCatch(game, e.clientX, e.clientY, home)) void land(game, carry, id, kind);
    else {
      game.misses = (game.misses || 0) + 1;
      void rollBack(carry, home);
    }
  });
  scene.addEventListener('click', (e) => {
    if (swallow) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  scene.addEventListener('pointercancel', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    target(false);
    d.ghost?.remove();
    if (d.kind === 'shaker') settleSprinkles(game);
    if (d.carry) void rollBack(d.carry, d.home);
  });
  game.clearDrag = clear;
}
export async function mount(host) {
  loadStyles();
  const game = {
    host,
    scene: node('div', 'scoop-scene'),
    winter: christmasActive(settings.get()),
    busy: false,
    peeks: 0,
    introduced: new Set(),
    biggest: 0,
  };
  current = game;
  host.classList.add('ice-cream-shop');
  host.append(game.scene);
  mountControls(game);
  game.scene.style.backgroundImage =
    'url("' + (game.winter ? christmasArt('shop-counter') : snowySeason() ? 'assets/art/final/winter/shop.webp' : shopArt('counter')) + '")';
  await writes.catch(() => {});
  const raw = await db.getStrict('kv', SHOP_KEY);
  const rawMemory = await db.getStrict('kv', MEMORY_KEY);
  const rawVisit = await db.getStrict('kv', VISIT_KEY);
  if (current !== game) return;
  game.state = restoredShop(raw, game.winter);
  game.memory = restoredMemory(rawMemory, game.state.served, session.today(), Date.now());
  game.visit = restoredVisit(rawVisit, game.state.served, easyTonight(game.memory, session.today()), !!game.state.last);
  buildFixtures(game);
  if (game.state.last) {
    await credit(game);
    if (current !== game) return;
    if (raw.winter !== game.winter) {
      game.state.last = null;
      await persist(game);
    }
  }
  if (current !== game) return;
  // Everyone in the line was served before she left: it is still closing time.
  const closing = lineDone(game.visit, game.state.served);
  if (!game.state.last && !closing) {
    beginOrder(game, true);
    void persist(game).catch(() => retrySave(game, () => persist(game)));
  } else if (!rawVisit) void persist(game).catch(() => {});
  if (!game.state.last && !closing) sfx.play(sfx.familyCue(orderNow(game).guest,'door'));
  handsInteractions(game);
  game.stopHelp = installIdleHelp(host, {
    active: () => current === game && (game.reopened ? performance.now() - game.reopenedAt > 12000 : !game.state.last) && !game.phase && !game.busy &&
      performance.now() > (game.quietUntil || 0) && !game.presenting && !game.hinted && !session.isBreakLocked() &&
      !game.host.closest('[inert]') && !document.querySelector('[aria-modal="true"]'),
    demonstrate: () => idleInvitation(game),
  });
  if (closing) return void closeShop(game);
  render(game);
  if (game.state.last) guide(game, 'next');
  // An order she comes back to plays again, big, the same as a new one.
  else void present(game, !!game.state.dish.base).then(() => guide(game, nextStep(game)[0]));
}
export function unmount() {
  if (!current) return;
  current.stopHelp?.();
  current.clearDrag?.();
  current.home.destroy?.();
  current.mute.destroy?.();
  current.host.classList.remove('ice-cream-shop');
  current = null;
  speech.cancel();
}
async function checkpoint() {
  const game = current;
  if (!game || game.busy) return false;
  try {
    await writes;
  } catch {
    try {
      await persist(game);
    } catch {
      retrySave(game, () => persist(game));
      return false;
    }
  }
  return true;
}
export default {
  id: 'ice-cream-shop',
  mount,
  unmount,
  onBack: () => router.go('map', {}, { dir: 'right' }),
  beforeLeave: checkpoint,
  beforeBreak: checkpoint,
};
