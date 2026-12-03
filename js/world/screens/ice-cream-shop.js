import router, { homeButton, muteButton, iconSVG } from '../router.js';
import settings from '../../state/settings.js';
import progress from '../../state/progress.js';
import db from '../../state/db.js';
import speech from '../../audio/speech.js';
import sfx from '../../audio/sfx.js';
import { christmasActive, christmasArt, snowySeason } from '../../data/season.js';
import {
  SHOP_KEY,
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
  restoredShop,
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
  stack.append(base);
  dish.scoops.forEach((id, i) => {
    const img = image(shopArt(id));
    img.className = 'scoop-ball';
    img.style.setProperty('--level', i);
    stack.append(img);
  });
  if (dish.topping) {
    const img = image(shopArt(dish.topping));
    img.className = 'scoop-top';
    stack.append(img);
  }
  return stack;
}
let current = null,
  writes = Promise.resolve();
function persist(state) {
  const copy = structuredClone(state);
  writes = writes.catch(() => {}).then(() => db.put('kv', SHOP_KEY, copy));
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
  return orderFor(game.state.served, game.winter);
}
function remember(game, reset = true) {
  clearTimeout(game.memoryTimer);
  const ticket = game.scene.querySelector('.scoop-ticket');
  ticket?.classList.remove('is-hidden-order');
  if (ticket && orderNow(game).memory && !game.state.last) {
    if (reset || !game.deadline) game.deadline = Date.now() + 8500;
    game.memoryTimer = setTimeout(
      () => ticket.classList.add('is-hidden-order'),
      Math.max(0, game.deadline - Date.now()),
    );
  }
}
function guide(game, key) {
  if (current !== game) return;
  void say(key);
}
function flavorCue(served, guest) {
  if (guest === 'santa') return 'cocoa';
  if (guest === 'chellar') return 'fish';
  return { 0: 'intro', 2: 'two', 5: 'blueberry', 6: 'three', 7: 'memory', 8: 'honey' }[served] || 'scoop';
}
function paintCabinet(game, order) {
  const { dish, served } = game.state;
  const cabinet = node('div', 'scoop-cabinet');
  cabinet.setAttribute('role', 'group');
  cabinet.setAttribute('aria-label', 'Ice cream ingredients');
  const bases = game.winter ? [...BASES, 'cocoa'] : BASES;
  const choices = dish.base ? (dish.base === 'cocoa' ? [] : flavorsFor(served)) : bases;
  if (dish.base && dish.base !== 'cocoa' && order.guest === 'chellar') choices.push('salmon');
  const topChoices = dish.base && readyDish(dish) && (served >= 3 || dish.base === 'cocoa') ? TOPPINGS : [];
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
  if (current !== game || game.busy || game.state.last) return;
  const { dish, served } = game.state;
  const next = changeDish(dish, id, served, game.winter);
  if (JSON.stringify(next) === JSON.stringify(dish)) return;
  game.state.dish = next;
  void persist(game.state).catch(() => retrySave(game, () => persist(game.state)));
  sfx.play(id === 'undo' ? 'tap' : !dish.base ? 'place' : next.scoops.length > dish.scoops.length ? 'shop_scoop' : 'crunch');
  const hint = !dish.base ? 'scoop' : !readyDish(dish) && readyDish(next) ? 'serve' : '';
  render(game, true);
  if (hint && served === 0) guide(game, hint);
  if (served === 3 && !readyDish(dish) && readyDish(next)) guide(game, 'topping');
}
async function credit(game) {
  const last = game.state.last;
  if (!last || last.credited) return;
  await progress.recordPlay('shop', last.guest, last.id);
  last.credited = true;
  await persist(game.state);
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
async function serve(game) {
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
  state.served++;
  state.recent = [...state.recent, order.guest].slice(-10);
  state.last = last;
  state.dish = freshDish();
  await finishOrder(game);
}
async function finishOrder(game) {
  const state = game.state,
    last = state.last;
  if (!last || game.busy || current !== game) return;
  game.busy = true;
  try {
    await persist(state);
    await credit(game);
    if (current !== game) return;
    sfx.play('shop_bell');
    render(game);
    void (async () => {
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
    await persist(game.state);
    if (current !== game) return;
    sfx.play(sfx.familyCue(orderNow(game).guest, 'door'));
    render(game);
    guide(game, flavorCue(game.state.served, orderNow(game).guest));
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
  const wasHidden = editing && scene.querySelector('.is-hidden-order');
  const previousPhase = scene.dataset.phase;
  clearTimeout(game.memoryTimer);
  scene.replaceChildren();
  scene.dataset.edit = String(editing);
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
      else {
        remember(game);
        sfx.play('tap');
      }
    },
  );
  character.dataset.compact = String(
    ['bear', 'unicorn-kitty', 'chellar', 'ishan', 'santa'].includes(customer),
  );
  character.append(image(guestArt(customer, last ? 'tasting' : 'ordering')));
  scene.append(character);
  if (last && previousPhase === 'ordering') {
    const delivery = dishPicture(last.dish);
    delivery.classList.add('scoop-delivery');
    scene.append(delivery);
    delivery.addEventListener('animationend', () => delivery.remove(), { once: true });
  }
  if (!last) {
    const ticket = button('scoop-ticket', 'Picture of the order', () => remember(game));
    ticket.append(dishPicture(order));
    scene.append(ticket);
    if (wasHidden) ticket.classList.add('is-hidden-order');
    else remember(game, !editing);
  }
  const plate = button('scoop-plate', last ? 'The ice cream you served' : 'Your ice cream', () => {
    if (!last && readyDish(state.dish)) void serve(game);
  });
  plate.dataset.work = '';
  plate.append(dishPicture(state.dish));
  scene.append(plate);
  if (!last) {
    scene.append(paintCabinet(game, order));
    if (state.dish.base) {
      const undo = button('scoop-undo', 'Take off the last ingredient', () => select(game, 'undo'));
      undo.innerHTML = iconSVG('back');
      scene.append(undo);
    }
  }
  const bell = button(
    'scoop-bell',
    last ? 'Next customer' : 'Give your ice cream to ' + guestName(customer),
    () => (last ? void nextCustomer(game) : void serve(game)),
  );
  bell.dataset.action = last ? 'next' : 'serve';
  bell.disabled = !last && !readyDish(state.dish);
  bell.append(image(shopArt('bell')));
  if (last) {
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
  };
  current = game;
  host.classList.add('ice-cream-shop');
  host.append(game.scene);
  mountControls(game);
  game.scene.style.backgroundImage =
    'url("' + (game.winter ? christmasArt('shop-counter') : snowySeason() ? 'assets/art/final/winter/shop.webp' : shopArt('counter')) + '")';
  await writes.catch(() => {});
  const raw = await db.getStrict('kv', SHOP_KEY);
  if (current !== game) return;
  game.state = restoredShop(raw, game.winter);
  if (game.state.last) {
    await credit(game);
    if (current !== game) return;
    if (raw.winter !== game.winter) {
      game.state.last = null;
      await persist(game.state);
    }
  }
  if (current !== game) return;
  if (!game.state.last) sfx.play(sfx.familyCue(orderNow(game).guest,'door'));
  dragInteractions(game);
  render(game);
  guide(game, game.state.last ? 'next' : flavorCue(game.state.served, orderNow(game).guest));
}
export function unmount() {
  if (!current) return;
  clearTimeout(current.memoryTimer);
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
      await persist(game.state);
    } catch {
      retrySave(game, () => persist(game.state));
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
