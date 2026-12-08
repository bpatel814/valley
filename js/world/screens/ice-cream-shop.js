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
    }
  }
}
let current = null,
  writes = Promise.resolve();
// The shop save keeps exactly the shape the earlier build reads; the memory
// level lives in its own key beside it and is written second.
function persist(game) {
  const copy = structuredClone(game.state), memory = structuredClone(game.memory);
  writes = writes
    .catch(() => {})
    .then(() => db.put('kv', SHOP_KEY, copy))
    .then(() => db.put('kv', MEMORY_KEY, memory));
  return writes;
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
function idleInvitation(game) {
  game.hinted = true;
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
      const b = button('scoop-pot', LABELS[id], () => select(game, id));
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
function select(game, id) {
  if (current !== game || game.busy || game.presenting || game.state.last) return;
  const { dish, served } = game.state;
  const order = orderNow(game);
  const next = changeDish(dish, id, order, served, game.winter);
  if (JSON.stringify(next) === JSON.stringify(dish)) return;
  game.state.dish = next;
  void persist(game).catch(() => retrySave(game, () => persist(game)));
  sfx.play(id === 'undo' ? 'tap' : !dish.base ? 'place' : next.scoops.length > dish.scoops.length ? 'shop_scoop' : 'crunch');
  render(game, true);
  if (id === 'undo') return;
  if (served === 0) guide(game, nextStep(game)[0]);
  else introduce(game, dish, next, order);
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
  if (bell.disabled || current !== game || game.busy || game.presenting) return;
  if (touch) game.rangAt = now;
  if (game.state.last) {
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
  if (game.busy || game.state.last || current !== game || !readyDish(game.state.dish)) return;
  const { state } = game,
    order = orderNow(game);
  const last = {
    guest: order.guest,
    id: 'shop-' + (crypto.randomUUID?.() || Date.now() + '-' + Math.random().toString(16).slice(2)),
    matched: exactDish(state.dish, order),
    credited: false,
    dish: structuredClone(state.dish),
  };
  game.memory = judgeOrder(game.memory, state.dish, session.today(), Date.now());
  state.served++;
  state.recent = [...state.recent, order.guest].slice(-10);
  state.last = last;
  state.dish = freshDish();
  if (!rung) sfx.play('shop_bell');
  game.scene.dataset.ringing = 'true';
  await finishOrder(game);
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
    render(game);
    void (async () => {
      // Let the bell's strike and bloom be heard before the customer speaks.
      await new Promise(resolve => setTimeout(resolve, 650));
      if (current !== game || state.last !== last) return;
      if (!last.matched) {
        await say('surprise');
        if (current !== game || state.last !== last) return;
      }
      await say(last.guest.replaceAll('-', '_'));
    })();
  } catch {
    retrySave(game, () => finishOrder(game));
  } finally {
    game.busy = false;
  }
}
async function nextCustomer(game) {
  if (game.busy || current !== game || !game.state.last) return;
  game.busy = true;
  const last = game.state.last;
  try {
    await credit(game);
    if (current !== game) return;
    game.state.last = null;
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
function render(game, editing = false) {
  const { state, scene } = game,
    last = state.last,
    order = orderNow(game);
  const customer = last?.guest || order.guest;
  const previousPhase = scene.dataset.phase;
  game.hinted = false;
  delete scene.dataset.ringing;
  scene.replaceChildren();
  scene.dataset.edit = String(editing);
  const arriving = scene.dataset.customer !== customer;
  scene.dataset.customer = customer;
  scene.dataset.phase = last ? 'tasting' : 'ordering';
  scene.dataset.served = state.served;
  const crowd = node('div', 'scoop-crowd');
  crowd.setAttribute('aria-label', 'Happy customers');
  for (const guest of state.recent.filter((id) => id !== 'santa' || game.winter).slice(-7)) {
    const badge = node('span', 'scoop-stamp');
    badge.title = guestName(guest);
    badge.append(image(guestArt(guest, 'tasting')));
    crowd.append(badge);
  }
  scene.append(crowd);
  const character = button(
    'scoop-guest',
    guestName(customer) + (last ? ' tasting' : ' - see the order'),
    () => {
      if (last) guide(game, customer.replaceAll('-', '_'));
      else showOrder(game, true, true, true);
    },
  );
  character.dataset.compact = String(
    ['bear', 'unicorn-kitty', 'chellar', 'ishan', 'santa'].includes(customer),
  );
  // Only a new customer walks in; the one tasting stays where she is.
  if (!arriving) character.classList.add('is-staying');
  // Dada's laughing picture is a full-length drawing: draw it at the same size as his others.
  character.dataset.tall = String(customer === 'dada' && !!last);
  character.append(image(guestArt(customer, last ? 'tasting' : 'ordering')));
  scene.append(character);
  if (last && previousPhase === 'ordering') {
    const delivery = dishPicture(last.dish);
    delivery.classList.add('scoop-delivery');
    scene.append(delivery);
    delivery.addEventListener('animationend', () => delivery.remove(), { once: true });
  }
  if (!last) {
    const ticket = button('scoop-ticket', 'Picture of the order', () => showOrder(game, true, true, true));
    // The dish picture is the whole order, as large as the bubble allows.
    ticket.append(fitInBubble(dishPicture(order), order));
    // A customer waits for her to start. When it hides, a pale ghost of the same
    // dish stays in the bubble; a tap brings it back. After a second look the
    // picture stays beside her for the rest of this order.
    const ghost = editing && order.memory && state.dish.base && game.peeks < 2;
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
  plate.append(dishPicture(state.dish));
  scene.append(plate);
  if (!last) {
    scene.append(paintCabinet(game, order));
    if (state.dish.base) {
      const undo = button('scoop-undo', 'Take off the last ingredient', () => select(game, 'undo'));
      undo.innerHTML = iconSVG('undo');
      scene.append(undo);
    }
  }
  const bell = button(
    'scoop-bell',
    last ? 'Next customer' : 'Give your ice cream to ' + guestName(customer),
    () => ringBell(game, bell, false),
  );
  bell.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && e.button === 0) ringBell(game, bell, true);
  });
  bell.dataset.action = last ? 'next' : 'serve';
  bell.disabled = !last && !readyDish(state.dish);
  bell.append(image(shopArt('bell')));
  if (last) {
    if (previousPhase === 'ordering') {
      bell.disabled = true;
      bell.classList.add('scoop-just-rang');
      setTimeout(() => { bell.disabled = false; }, 800);
    }
    const receipt = node('span', 'scoop-receipt');
    receipt.setAttribute('aria-label', 'The recipe you made');
    receipt.append(dishPicture(last.dish));
    scene.append(receipt);
    const next = node('span', 'scoop-next-face');
    next.append(image(guestArt(order.guest, 'ordering')));
    bell.append(next);
  }
  scene.append(bell);
}
function dragInteractions(game) {
  const scene = game.scene;
  let drag = null,
    swallow = false;
  const clear = () => {
    drag?.ghost?.remove();
    drag = null;
  };
  scene.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || game.busy || game.state.last) return;
    const target = e.target.closest('[data-ingredient],.scoop-plate');
    if (!target || target.disabled) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, target, ingredient: target.dataset.ingredient };
  });
  scene.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
      if (drag.ingredient) {
        drag.ghost = node('span', 'scoop-drag-ingredient');
        if ([...flavorsFor(game.state.served), 'salmon'].includes(drag.ingredient))
          drag.ghost.append(image(shopArt('spoon')));
        drag.ghost.append(image(shopArt(drag.ingredient)));
      } else drag.ghost = dishPicture(game.state.dish);
      drag.ghost.classList.add('scoop-flying');
      document.body.append(drag.ghost);
      if (e.isTrusted && scene.hasPointerCapture?.(e.pointerId) === false)
        scene.setPointerCapture(e.pointerId);
    }
    if (drag.ghost) {
      drag.ghost.style.left = e.clientX + 'px';
      drag.ghost.style.top = e.clientY + 'px';
    }
  });
  scene.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.ghost) {
      const target = document.elementFromPoint(e.clientX, e.clientY);
      if (drag.ingredient && target?.closest('.scoop-plate')) select(game, drag.ingredient);
      else if (!drag.ingredient && target?.closest('.scoop-guest,.scoop-bell,.scoop-ticket'))
        void serve(game);
      swallow = true;
      setTimeout(() => {
        swallow = false;
      }, 0);
    }
    clear();
  });
  scene.addEventListener(
    'click',
    (e) => {
      if (swallow) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  scene.addEventListener('pointercancel', clear);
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
  if (current !== game) return;
  game.state = restoredShop(raw, game.winter);
  game.memory = restoredMemory(rawMemory, game.state.served, session.today(), Date.now());
  if (game.state.last) {
    await credit(game);
    if (current !== game) return;
    if (raw.winter !== game.winter) {
      game.state.last = null;
      await persist(game);
    }
  }
  if (current !== game) return;
  if (!game.state.last) {
    beginOrder(game, true);
    void persist(game).catch(() => retrySave(game, () => persist(game)));
  }
  if (!game.state.last) sfx.play(sfx.familyCue(orderNow(game).guest,'door'));
  dragInteractions(game);
  render(game);
  game.stopHelp = installIdleHelp(host, {
    active: () => current === game && !game.state.last && !game.busy && !game.presenting && !game.hinted && !session.isBreakLocked() &&
      !game.host.closest('[inert]') && !document.querySelector('[aria-modal="true"]'),
    demonstrate: () => idleInvitation(game),
  });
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
