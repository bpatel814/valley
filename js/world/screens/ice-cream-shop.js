import router, { homeButton, muteButton, iconSVG } from '../router.js';
import settings from '../../state/settings.js';
import session from '../../state/session.js';
import progress from '../../state/progress.js';
import db from '../../state/db.js';
import speech from '../../audio/speech.js';
import sfx from '../../audio/sfx.js';
import { Patience } from '../../next/patience.js';
import { recipe } from '../../next/icecream/slip.js';
import { iceTalk, coinTalk } from '../../next/icecream/talk.js';
import { openPlace, withScoop, nextFix, placeFor } from '../../next/icecream/stack.js';
import { ShowingHand } from '../../next/hand.js';
import { shareMilk } from '../family-christmas.js';
import { christmasActive, christmasArt, snowySeason } from '../../data/season.js';
import { nextHomeOn } from '../../next/pref.js';
import { NOTE, loadExtra, saveExtra, afterExtra, finishedRow, readyBase } from '../../next/icecream/extra.js';
import { shelfBox, coinRow, heap, jarSpot } from '../../next/icecream/layout.js';
import { paintSauce, pointOn, lengthOf, zigzag, STEP, ENOUGH } from '../../next/icecream/sauce.js';
import { faceOf, heldBox, jokeFor, lick } from '../../next/icecream/treat.js';
import { bring, delivered, sentFor, goBack } from '../../next/asks.js';
import { openErrand, keepErrand } from '../../next/icecream/errand.js';
import { meltPicture, meltStarted, melts } from '../../next/icecream/melt.js';
import { MINE, PILE, mineDish, mineOrder, pileSpot } from '../../next/icecream/mine.js';
import {
  SHOP_KEY,
  MEMORY_KEY,
  BASES,
  solo,
  TOPPINGS,
  SWIRLS,
  MAX_COILS,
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
  price,
  closeLine,
  dishSteps,
  swirlArt,
  nextItem,
  itemDue,
  TUBS,
  deliver,
  FAVORITES_KEY,
  cleanFavorites,
  noteFavorite,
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
/** `sizes`: how big she rolled each scoop. `sauce`: her own lines, if it is the sauce she squeezed herself. */
function dishPicture(dish, { sizes = null, sauce = null } = {}) {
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
    if (sizes?.length === dish.scoops.length && sizes[i] !== 1) img.style.scale = String(sizes[i]);
    stack.append(img);
  });
  if (dish.swirl) {
    // Soft serve: the painted swirl one, two or three coils tall, sitting in the cone or cup.
    stack.dataset.coils = dish.swirl.coils;
    stack.style.setProperty('--swirl-h', SWIRL_H[dish.swirl.coils] + '%');
    stack.append(swirlPart(dish.swirl.flavor, dish.swirl.coils));
  }
  for (const id of dish.also || []) {
    const img = image(shopArt(id));
    img.className = 'scoop-also';
    img.dataset.part = id;
    stack.append(img);
    stack.dataset.tops = 'many';
    if (id === 'sauce' && sauce?.length) requestAnimationFrame(() => paintSauce(stack, sauce, 'scoop-also'));
  }
  if (dish.topping) {
    const img = image(shopArt(dish.topping));
    img.className = 'scoop-top';
    img.dataset.part = dish.topping;
    stack.append(img);
    // Her own line of sauce, once the picture has a size to paint it at.
    if (dish.topping === 'sauce' && sauce?.length) requestAnimationFrame(() => paintSauce(stack, sauce));
  }
  return stack;
}
const hasSauce = (dish) => dish.topping === 'sauce' || !!dish.also?.includes('sauce');
// How tall each swirl stands, as a share of the dish picture (the paintings are 300 wide,
// 200, 290 and 380 tall, drawn 58% of the dish's width).
const SWIRL_H = [0, 31, 45, 59];
function swirlPart(flavor, coils) {
  const img = image(swirlArt(flavor, coils));
  img.className = 'scoop-swirl';
  img.dataset.part = 'swirl-' + flavor;
  img.style.height = SWIRL_H[coils] + '%';
  return img;
}
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const calmMotion = () =>
  document.documentElement.classList.contains('reduced-motion') ||
  !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/** While an order is being shown or said: her touch ends the waiting. `answer`: what she touched gets it. */
const counterOrder = order => !!order?.scoops?.length && !order.mine && !order.kind && !order.swirl;
function sceneLightOff(game) {
  game.scene.querySelectorAll('.scoop-recipe .is-saying').forEach(e => e.classList.remove('is-saying'));
}
function paintRecipe(game, order, ticket) {
  const { scene, state } = game, dish = state.dish;
  scene.querySelector('.scoop-recipe')?.remove();
  const hidden = ticket.classList.contains('is-hidden-order');
  const slots = recipe(order, dish, { hidden, fixing: fixing(game), gap: openPlace(dish.scoops, order.scoops, game.gap) });
  if (!slots) return;
  if (slots.hidden) {
    const eye = node('span', 'scoop-peek');
    eye.innerHTML = '<svg aria-hidden="true" viewBox="0 0 52 38"><path d="M4 19Q26 -9 48 19Q26 47 4 19Z" stroke="#643c32" fill="#fff6de" stroke-width="4"/><circle fill="#633832" cx="26" cy="19" r="10"/><circle fill="white" cx="29" cy="15" r="3"/></svg>';
    ticket.append(eye);
  }
  const note = button('scoop-recipe', slots.hidden ? 'Peek at the order' : 'Hear the order from bottom to top', () => showOrder(game, true, true, true));
  note.dataset.hidden = String(slots.hidden);
  const row = node('span','scoop-sequence'); row.setAttribute('aria-hidden','true');
  for (const [i, part] of slots.parts.entries()) {
    const step = node('span', 'scoop-step');
    if (part.tile === 'sauce') {
      step.classList.add('is-pouring');
      step.append(image(shopArt('sauce-bottle')), image(shopArt('sauce')));
    } else if (part.tile) step.append(image(shopArt(part.tile)));
    if (part.done) {
      step.classList.add('is-made');
      // A tick means checked. A guess made from memory stays neutral.
      if (part.checked) step.classList.add('is-checked');
    }
    if (part.missing) step.classList.add('is-waiting');
    if (part.wrong) step.classList.add('is-mending');
    if (slots.next === i) step.classList.add('is-next');
    row.append(step);
  }
  note.append(row); scene.append(note);
}
function announceOrder(game, resume = false) {
  const order = orderNow(game);
  void present(game, resume).then(() => {
    if (current === game && !counterOrder(order) && !game.state.last && !game.phase) guide(game, nextStep(game)[0]);
  });
}
async function showRecipe(game, order, run, replay) {
  if (recallHidden(game)) return;
  const note = game.scene.querySelector('.scoop-recipe');
  if (!note || note.dataset.hidden === 'true') return;
  game.reading = run;
  const alive = () => current === game && game.reading === run && note.isConnected && !game.state.last && !game.phase;
  const ids = dishSteps(order);
  try {
    await wait(replay ? 60 : 240);
    for (const [i,id] of ids.entries()) {
      if (!alive()) return;
      sceneLightOff(game);
      note.firstElementChild.children[i]?.classList.add('is-saying');
      const said = BASES.includes(id) ? talk('mkt_' + id) : say('name_' + id);
      // Ba asks for it in a whole sentence. Nobody hurries her.
      await Promise.all([wait(i ? 540 : 390), Promise.race([said, wait(i ? 1420 : 2300)])]);
    }
  } finally {
    if (game.reading === run) {
      game.reading = null; sceneLightOff(game); game.quietUntil = performance.now() + 1600;
    }
  }
}

function impatient(game, replay) {
  const { scene } = game;
  let hurry, touch = null;
  const hurried = new Promise((done) => (hurry = done));
  const watch = {
    fast: false,
    beat: (ms, said = null, most = ms) => (watch.fast ? Promise.resolve() : Promise.race([hurried, Promise.all([wait(ms), said ? Promise.race([said, wait(most)]) : null])])),
    end: () => { scene.removeEventListener('pointerdown', on, true); delete scene.dataset.again; },
    answer: () => { const pot = replay && touch && document.elementFromPoint(touch.x, touch.y)?.closest?.('.scoop-pot[data-ingredient]'); if (pot) select(game, pot.dataset.ingredient); },
  };
  const on = (e) => { if (!e.isPrimary) return; e.preventDefault(); touch = { x: e.clientX, y: e.clientY }; game.pointerAt = performance.now(); watch.fast = true; hurry(); };
  scene.addEventListener('pointerdown', on, true);
  if (replay) scene.dataset.again = 'true'; // what she was working with stays in sight
  return watch;
}
/**
 * The order gets its own moment before anything else can be touched: big on the
 * counter, built one part at a time (base, scoops from the bottom up, topping),
 * each with a small bounce, its own sound and its name; a short hold, then it
 * floats up into the customer's bubble and only then does the cabinet open.
 * She never has to wait for it: a touch brings the whole order at once, and if that touch was
 * for a tub while the order was only being said again, it counts.
 */
async function present(game, replay = false) {
  if (game.presenting || current !== game || game.state.last) return;
  const { scene } = game, order = orderNow(game), run = (game.presentRun = (game.presentRun || 0) + 1);
  // Ordinary orders have their full picture, working counter and paper slip from frame one.
  if (counterOrder(order)) return showRecipe(game, order, run, replay);
  const alive = () => current === game && game.presentRun === run;
  const calm = calmMotion();
  game.presenting = true;
  scene.dataset.presenting = 'true';
  const dim = node('div', 'scoop-present-dim');
  const card = node('div', 'scoop-present');
  if (order.kind === 'row') return void presentRow(game, replay, run, alive);
  // One she knows by heart is there for a moment and melts before her eyes.
  const byHeart = !replay && recallHidden(game);
  const stack = order.kind === 'invent' ? inventPicture() : fitInBubble(dishPicture(order), order);
  const parts = byHeart || order.kind === 'invent' ? [] : [...stack.children];
  for (const part of parts) part.classList.add('is-waiting');
  card.append(stack, whose(order));
  scene.append(dim, card);
  const watch = impatient(game, replay);
  try {
    await watch.beat(replay ? 120 : 300);
    if (!alive()) return;
    let named = Promise.resolve();
    if (order.kind && !replay) {
      if (order.kind === 'invent') stack.classList.add('is-landing');
      named = talk(order.kind === 'invent' ? 'ice_invent' : 'ice_special');
      await watch.beat(calm ? 400 : 900, named, 2650);
      if (!alive()) return;
    }
    if (order.favorite && !replay) {
      named = say('fav_' + order.guest.replaceAll('-', '_'));
      await watch.beat(calm ? 400 : 700, named, 1900);
      if (!alive()) return;
    }
    if (byHeart) {
      await watch.beat(500);
      if (!alive()) return;
      const all = meltPicture(stack, order, 0, shopArt, calm), quick = 4;
      for (const a of stack.getAnimations?.({ subtree: true }) || []) a.updatePlaybackRate?.(quick);
      sfx.play('drip');
      await watch.beat(all / quick);
    }
    for (const [i, part] of parts.entries()) {
      if (!alive()) return;
      if (watch.fast) { part.classList.remove('is-waiting'); if (part.classList.contains('scoop-swirl')) { part.src = swirlArt(order.swirl.flavor, order.swirl.coils); part.style.height = SWIRL_H[order.swirl.coils] + '%'; } continue; }
      if (part.classList.contains('scoop-swirl') && order.swirl) {
        // Soft serve: the swirl is named, then built coil by coil and counted ("One." "Two.").
        const { flavor, coils } = order.swirl;
        for (let k = 0; k <= coils; k++) {
          if (!alive()) return;
          if (watch.fast && k < coils) continue;
          const c = Math.max(1, k);
          part.src = swirlArt(flavor, c);
          part.style.height = SWIRL_H[c] + '%';
          part.classList.remove('is-waiting', 'is-landing');
          void part.offsetWidth;
          part.classList.add('is-landing');
          sfx.play('shop_coil');
          named = k === 0 ? say('name_swirl_' + flavor) : speech.say('digit_' + k);
          if (k < coils || i < parts.length - 1) await watch.beat(calm ? 450 : 640, named, 1100);
        }
        continue;
      }
      part.classList.replace('is-waiting', 'is-landing');
      sfx.play(i === 0 ? 'place' : part.classList.contains('scoop-top') ? 'crunch' : 'shop_scoop');
      // Each flavour and topping is named as it lands (a cone or cup is plain to see;
      // Santa's cocoa is named). The next part lands when the name is finished, never in the middle of it.
      const quiet = i === 0 && !solo(part.dataset.part);
      named = quiet ? Promise.resolve() : say('name_' + part.dataset.part);
      if (i < parts.length - 1) await watch.beat(calm ? 450 : quiet ? 550 : 620, named, parts.length > 4 ? 950 : 1700);
    }
    // A clip that is slow to load never holds the order up: at most 1.5 s more.
    await watch.beat(600, named, 1500);
    if (!alive()) return;
    const ticket = scene.querySelector('.scoop-ticket');
    if (ticket && !calm && !watch.fast) {
      const from = card.getBoundingClientRect(), to = ticket.getBoundingClientRect();
      card.classList.add('is-leaving');
      dim.classList.add('is-leaving');
      const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
      card.style.transform = `translate(${dx}px, ${dy}px) scale(${to.width / from.width}, ${to.height / from.height})`;
      await wait(470);
    }
  } finally {
    watch.end();
    card.remove();
    dim.remove();
    if (game.presentRun === run) {
      game.presenting = false;
      delete scene.dataset.presenting;
      watch.answer();
      // She has just watched the order: no pause hint for a little while.
      game.quietUntil = performance.now() + 3000;
    }
  }
}
/**
 * A row of ice creams along the counter with one place empty. It is seen and heard: each
 * flavour has its own little sound, and the empty place is a beat of silence that asks.
 */
async function presentRow(game, replay, run, alive) {
  const watch = impatient(game, replay);
  game.presenting = true;
  game.scene.dataset.presenting = 'true';
  try {
    const row = game.scene.querySelector('.scoop-row') || game.scene.appendChild(paintRow(game));
    await watch.beat(replay ? 80 : 420);
    await playRow(row, () => alive() && !watch.fast, watch);
    // Leave the missing scoop a beat of silence. Ask while her hands are free.
    if (!replay && alive()) void talk('ice_row');
  } finally {
    watch.end();
    if (game.presentRun === run) {
      game.presenting = false;
      delete game.scene.dataset.presenting;
      watch.answer();
      game.quietUntil = performance.now() + 3000;
    }
  }
}
async function playRow(row, alive, watch = null) {
  for (const one of row.children) {
    if (!alive()) return;
    one.classList.remove('is-playing');
    void one.offsetWidth;
    one.classList.add('is-playing');
    const note = NOTE[one.dataset.top];
    if (note) sfx.play(note);
    if (one.classList.contains('is-missing')) one.parentElement.parentElement?.querySelector('.scoop-plate .scoop-stack')?.animate?.([{ rotate: '0deg' }, { rotate: '-7deg' }, { rotate: '7deg' }, { rotate: '0deg' }], { duration: calmMotion() ? 0 : 460 });
    const ms = calmMotion() ? 160 : one.classList.contains('is-missing') ? 520 : 330;
    await (watch ? watch.beat(ms) : wait(ms));
  }
}
/** `done`: the ice cream she just made for the empty place. Until then that is where her own dish stands. */
function paintRow(game, done = null) {
  const order = done ? game.rowDone : orderNow(game), row = node('div', 'scoop-row');
  game.scene.style.setProperty('--row-n', order.row.length + 1);
  for (const dish of [...order.row, done]) {
    const one = node('div', 'scoop-row-one' + (dish ? '' : ' is-missing'));
    if (dish) { one.dataset.top = dish.scoops.at(-1); one.append(dishPicture({ topping: '', ...dish })); }
    else if (!game.state.dish.scoops.length) one.append(ringPicture(order));
    row.append(one);
  }
  return row;
}
/** The place where its ice cream should be. */
function ringPicture(order) {
  const stack = dishPicture(freshDish());
  stack.dataset.base = order.base;
  stack.append(node('span', 'scoop-ring'));
  return stack;
}
/** What the row asks for: the same cone, with that place open. */
function rowPicture(order) {
  const stack = fitInBubble(dishPicture({ base: order.base, scoops: [], topping: '' }), { ...order, scoops: ['?'] });
  stack.append(node('span', 'scoop-ring'));
  return stack;
}
/** "Surprise me": every colour there is, and a star. No right answer. */
function inventPicture() {
  const box = node('span', 'scoop-invent');
  for (const id of ['strawberry', 'mint', 'vanilla', 'blueberry', 'chocolate']) box.append(image(shopArt(id)));
  const star = node('span', 'scoop-invent-star');
  star.innerHTML = iconSVG('star');
  box.append(star, image(shopArt('cone')));
  return box;
}
let current = null,
  writes = Promise.resolve();
// The shop save keeps exactly the shape the earlier build reads; the memory
// level lives in its own key beside it and is written second, and the visit
// (the line, the tip jar and the savings) third.
function persist(game) {
  if (mine(game)) return Promise.resolve(); // her own ice cream is no order: the shop's save stays as it is
  // An order for a party has its own small save (js/next/icecream/errand.js): the shop's stays as she left it.
  if (game.errand) {
    const { who } = game.errand, dish = game.state.last ? null : structuredClone(game.state.dish);
    return (writes = writes.catch(() => {}).then(() => keepErrand(who, dish)));
  }
  const copy = structuredClone(game.state), memory = structuredClone(game.memory);
  const visit = game.visit ? structuredClone(game.visit) : null;
  const favs = game.favs ? structuredClone(game.favs) : null;
  writes = writes
    .catch(() => {})
    .then(() => db.put('kv', SHOP_KEY, copy))
    .then(() => db.put('kv', MEMORY_KEY, memory))
    .then(() => visit && db.put('kv', VISIT_KEY, visit))
    .then(() => favs && db.put('kv', FAVORITES_KEY, favs));
  return writes;
}
/** Closing time is over and she is making one for herself (js/next/icecream/mine.js). */
const mine = (game) => !!game.errand?.mine;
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
/** The shop's stylesheet; resolves once it has loaded (or failed), so nothing is drawn unstyled. */
function loadStyles() {
  let link = document.getElementById('ice-cream-styles');
  if (!link) {
    link = node('link', '');
    link.id = 'ice-cream-styles';
    link.rel = 'stylesheet';
    link.href = 'css/ice-cream-shop.css';
    link.addEventListener('load', () => (link.dataset.ready = 'true'), { once: true });
    link.addEventListener('error', () => (link.dataset.ready = 'true'), { once: true });
    document.head.append(link);
  }
  if (link.dataset.ready || link.sheet) return Promise.resolve();
  return new Promise((done) => {
    link.addEventListener('load', done, { once: true });
    link.addEventListener('error', done, { once: true });
  });
}
/** The paintings the counter opens with, fetched and decoded before it is shown. */
function preload(paths) {
  return Promise.all(paths.filter(Boolean).map((src) => new Promise((done) => {
    const img = new Image();
    img.onload = img.onerror = () => done();
    img.src = src;
    img.decode?.().then(done, done);
  })));
}
function say(key) { return talk('shop_' + key); }
/** Whoever is at the counter says it, in Gujarati when it is one of the grandparents. */
function talk(key) {
  const game = current, last = game?.state?.last, order = !last && game?.state ? orderNow(game) : null, guest = last?.guest || order?.guest || '';
  const hidden = !!order?.memory && !!game.meltAt && !fixing(game);
  // Saying that it is melting already says to remember it.
  if (key === 'shop_memory' && game?.meltAt && game.meltSaid === game.state.served && performance.now() - game.meltAt < 900) return Promise.resolve();
  return speech.say(...iceTalk(key, guest === MINE ? '' : guest, { served: game?.state?.served, scoops: game?.state?.dish?.scoops?.length, hidden }));
}
// The first time the picture starts to run, somebody says what is happening and what she has to do.
function melting(game) {
  if (game.meltSaid === game.state.served || (game.meltsSaid || 0) >= 3) return;
  game.meltSaid = game.state.served; game.meltsSaid = (game.meltsSaid || 0) + 1;
  setTimeout(() => { if (current === game && game.meltAt && !game.state.last && !game.busy) void talk('ice_melt'); }, 260);
}
function mountControls(game) {
  game.home = homeButton();
  game.mute = muteButton();
  game.host.append(game.home, game.mute);
}
/** What the shop has and what she knows by heart, which shape the next order. */
const shopNow = (game) => ({ ...game.visit, favs: game.favs, extra: game.extra || null });
/** Asked by heart, with nothing yet looked at: the picture in the bubble has melted from the start. */
function recallHidden(game) {
  const order = orderNow(game), pin = game.memory?.current;
  if (!order.recall || !pin || pin.served !== game.state.served) return false;
  return pin.peeks + (pin.returned ? 1 : 0) + (pin.paused ? 1 : 0) === 0 && !fixing(game);
}
/** By heart: it has melted already. What it was made of is there to see; how it stood, she knows. */
function recallPicture(order) {
  const stack = fitInBubble(dishPicture(order), order);
  meltPicture(stack, order, 1e6, shopArt, calmMotion());
  return stack;
}
/** Whose ice cream it is: a heart on a favourite, and Rayna's own face on her special. */
function whose(order) {
  if (!order.favorite && order.kind !== 'special') return '';
  const box = node('span', 'scoop-whose'), heart = image('assets/art/final/stickers/draw_heart.webp');
  heart.className = 'scoop-whose-heart';
  if (order.kind === 'special') { const face = node('span', 'scoop-whose-face'); face.append(image(guestArt(MINE, 'giggle'))); box.append(face); }
  box.append(heart);
  return box;
}
function orderNow(game) {
  const { served } = game.state, memory = game.memory, pin = memory.current;
  const easy = easyTonight(memory, session.today());
  const order = pin?.served === served ? pin.order : orderFor(served, game.winter, memory.level, easy, shopNow(game));
  // Easy tonight keeps the picture up, even for an order she had already started.
  return easy && order.memory ? { ...order, memory: false } : order;
}
function noteOrder(game, change) {
  const pin = game.memory.current;
  if (!pin || pin.served !== game.state.served) return;
  game.memory.current = { ...pin, ...change };
  void persist(game).catch(() => retrySave(game, () => persist(game)));
}
const resetHands = (game) => Object.assign(game, { wrongs: 0, taps: 0, misses: 0, offers: 0, gap: null, sprinkles: null, sauce: null, sizes: [], machine: null, idleHints: 0, fixHints: 0, quietHints: 0, meltAt: 0 });
/** Pin the order for the customer at the counter (or keep the one she started). */
function beginOrder(game, returning = false) {
  const { served, dish } = game.state;
  // Each order gets its own two "show me the way" taps and a fresh-sized catch.
  resetHands(game);
  if (!game.errand) game.memory = planOrder(game.memory, served, game.winter, session.today(), Date.now(), dish, shopNow(game));
  const pin = game.memory.current, order = orderNow(game);
  if (!dishFits(dish, pin.order, served, game.winter))
    game.state.dish = dishSteps(dish).reduce(
      (next, id) => (id ? changeDish(next, id, pin.order, served, game.winter) : next),
      freshDish(),
    );
  // The empty cone of a row stands there from the start: only its ice cream is missing.
  if (readyBase(order) && !game.state.dish.base) game.state.dish = { ...freshDish(), base: order.base };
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
  const first = { cup: 0.21, cocoa: 0.36, kulfi: 0.5 }[order.base] ?? 0.33;
  const baseH = { cup: 0.29, cocoa: 0.44, kulfi: 0.6 }[order.base] ?? 0.42;
  const swirl = order.swirl ? SWIRL_H[order.swirl.coils] / 100 : 0;
  const fill = swirl
    ? Math.max(baseH, first - 0.05 + swirl + (order.topping ? 0.1 : 0))
    : Math.max(baseH, layers ? first + (layers - 1) * 0.13 + 0.24 : 0, order.topping ? first + layers * 0.13 + 0.23 : 0);
  stack.style.setProperty('--fill', fill.toFixed(3));
  stack.style.setProperty('--zoom', Math.min(1.3, 0.84 / fill).toFixed(3));
  return stack;
}
const firstRecall = (game, order) => counterOrder(order) && !game.peeks && !game.memory?.current?.returned;
function showOrder(game, look = false, tap = look, replay = false) {
  if (tap && !game.presenting && !game.state.last && orderNow(game).kind === 'row') { sfx.play('tap'); return void present(game, true); }
  const ticket = game.scene.querySelector('.scoop-ticket');
  if (!ticket || game.presenting) return;
  const recall = ticket.classList.contains('is-recall');
  const reveal = () => {
    // A favourite by heart: after a look the bubble shows the dish from now on.
    if (recall) return void (current === game && render(game, !!game.state.dish.base));
    wholeAgain(game, ticket);
  };
  // A touch before anything has melted is only asking to hear it again.
  if (look && !recall && ticket.classList.contains('is-hidden-order') && (firstRecall(game, orderNow(game)) ? performance.now() - game.meltAt < 320 : !meltStarted(orderNow(game), performance.now() - game.meltAt))) {
    sfx.play('tap');
    if (counterOrder(orderNow(game))) { reveal(); return void present(game, true); }
    return void present(game, true).then(() => { if (current === game) game.meltAt = performance.now(); });
  }
  if (look && ticket.classList.contains('is-hidden-order')) {
    game.peeks++;
    noteOrder(game, { peeks: Math.min(2, game.peeks) });
    if (tap) sfx.play('tap');
    // Tapping the ghost plays the whole order again, big, then leaves it up.
    game.meltAt = 0;
    if (replay && counterOrder(orderNow(game))) {
      reveal(); return void present(game, true);
    }
    if (replay) return void present(game, true).then(() => current === game && reveal());
  } else if (tap && replay) {
    // The order is up already: the customer says it again, big, part by part
    // (not a look: nothing was hidden). So a tap on them or their bubble always answers.
    sfx.play('tap');
    return void present(game, true);
  }
  reveal();
}
/** The melted picture is whole again, and stays so until she puts the next thing on. */
function wholeAgain(game, ticket) {
  if (!ticket.isConnected) return; // she has put the next thing on already: that one starts to melt afresh
  game.meltAt = 0;
  ticket.classList.remove('is-hidden-order');
  ticket.setAttribute('aria-label', 'Picture of the order');
  ticket.querySelector('.scoop-stack')?.replaceWith(fitInBubble(dishPicture(orderNow(game)), orderNow(game)));
  ticket.querySelector('.scoop-peek')?.remove(); paintRecipe(game, orderNow(game), ticket);
}
function guide(game, key) {
  if (current !== game) return;
  void say(key === 'topping' && orderNow(game).topping === 'sauce' ? 'squeeze' : key);
}
function moreCoils(dish, order) {
  return !!order.swirl && dish.base === order.base && order.swirl.flavor === dish.swirl?.flavor && dish.swirl.coils < order.swirl.coils;
}
function nextStep(game) {
  const dish = game.state.dish, order = orderNow(game);
  if (!dish.base) return [order.base === 'kulfi' ? 'kulfi' : order.guest === 'santa' ? 'cocoa' : 'intro', '.scoop-options'];
  if (game.machine && (!dish.swirl || moreCoils(dish, order))) return ['lever', '.scoop-machine-lever'];
  if (order.swirl && !dish.swirl && !dish.scoops.length) return ['scoop', '.scoop-swirls'];
  if (order.kind === 'invent' && dish.scoops.length) return ['serve', '.scoop-bell'];
  if (dish.swirl) return order.topping && !dish.topping ? ['topping', '.scoop-toppings'] : ['serve', '.scoop-bell'];
  if (!solo(dish.base) && dish.scoops.length < order.limit) return ['scoop', '.scoop-options'];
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
  if (moreCoils(game.state.dish, orderNow(game))) {
    game.scene.querySelector('.scoop-machine-lever')?.classList.add('scoop-hint');
    return false;
  }
  const miss = mismatch(game.state.dish, orderNow(game));
  const stack = workStack(game);
  const wrong = miss.base || !orderNow(game).scoops.length ? -1 : nextFix(game.state.dish.scoops, orderNow(game).scoops, game.gap).wrong;
  const parts = [
    miss.base && stack?.querySelector('.scoop-base'),
    wrong >= 0 && stack?.querySelector(`.scoop-ball[data-index="${wrong}"]`),
    miss.swirl && stack?.querySelector('.scoop-swirl'),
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
  const shelf = miss.needsBase || miss.needsScoop ? '.scoop-options' : miss.needsSwirl ? '.scoop-swirls' : miss.needsTopping ? '.scoop-toppings' : '';
  if (shelf) game.scene.querySelector(shelf)?.classList.add('scoop-hint');
  return false;
}
/** The very next thing for her hand: press this, or carry this to the plate. */
function realMove(game) {
  const q = (sel) => [...game.scene.querySelectorAll(sel)].find((el) => el.getClientRects().length && !el.disabled && getComputedStyle(el).visibility !== 'hidden');
  const dish = game.state.dish, order = orderNow(game), miss = mismatch(dish, order), pot = (id) => q(`.scoop-pot[data-ingredient="${id}"]`), plate = q('.scoop-plate');
  // Only once she has served it and it came back is a part called wrong.
  const fix = nextFix(dish.scoops, order.scoops, game.gap);
  if (moreCoils(dish, order)) return [q('.scoop-machine-lever')];
  if (fixing(game) && !canSwap(game) && order.kind !== 'invent') {
    // The right tub puts its scoop in the wrong one's place, so that is where the hand goes.
    if (!miss.base && !miss.swirl && fix.wrong >= 0) return order.scoops[fix.wrong] ? [pot(order.scoops[fix.wrong]), plate] : [q(`.scoop-plate .scoop-ball[data-index="${fix.wrong}"]`) || q('.scoop-undo')];
    if (miss.base || miss.swirl || miss.topping && !order.topping) return [q('.scoop-undo')];
  }
  if (!dish.base || (miss.base && fixing(game))) return [pot(order.base), plate];
  const [step, selector] = nextStep(game);
  if (step === 'lever') return [q('.scoop-machine-lever')];
  if (selector === '.scoop-swirls') return [q(`.scoop-soft[data-soft="${order.swirl.flavor}"]`)];
  if (step === 'scoop') return order.kind === 'invent' || fix.need ? [pot(fix.need) || q('.scoop-options .scoop-pot'), plate] : [q('.scoop-bell')];
  if (step === 'topping') return [pot(order.topping), plate];
  return [q('.scoop-bell')];
}
function showMove(game, places = realMove(game)) {
  const at = places.filter(Boolean).map((el) => inScene(game, centre(el)));
  if (at.length) game.hand.show(...at);
}
/**
 * She has been still for a while (js/next/patience.js). First the next thing glows and is
 * named; then the order is said again, big, and the hand shows the real move; from then on the hand again,
 * without a word, less and less often but for as long as she sits there. With a melted
 * order the hand first shows the bubble.
 */
function idleInvitation(game) {
  const shown = game.patience.shown, quiet = game.patience.hushed, tell = (key) => !quiet && guide(game, key);
  if (game.reopened || game.state.last) return null; // the next one comes by themselves
  if (fixing(game) && !exactDish(game.state.dish, orderNow(game))) {
    // Putting it right: the wrong parts wobble again and the guide says it warmly.
    // From the second time on, the undo arrow glows too: that is how a part comes off.
    game.fixHints = (game.fixHints || 0) + 1;
    if (wobbleWrong(game)) {
      if (game.fixHints >= 2) game.scene.querySelector('.scoop-undo')?.classList.add('scoop-hint');
      setTimeout(() => fixing(game) && !game.busy && tell('again'), 430);
    } else tell(nextStep(game)[0]);
    showMove(game); // she has already tried: the hand comes with the first word
    return () => game.scene.querySelectorAll('.scoop-hint').forEach((el) => el.classList.remove('scoop-hint'));
  }
  const [key, selector] = nextStep(game);
  // A melted order is hers to remember. The first hint is the hand on the bubble (a
  // touch there makes the picture whole); the second brings it back by itself, and
  // that counts as one look at most, never as a struggle.
  const ghost = game.scene.querySelector('.scoop-ticket.is-hidden-order');
  if (ghost && !exactDish(game.state.dish, orderNow(game))) {
    game.idleHints = (game.idleHints || 0) + 1;
    if (game.idleHints === 1) {
      ghost.classList.add('scoop-hint');
      guide(game, 'memory');
      showMove(game, [ghost]);
      return () => ghost.classList.remove('scoop-hint');
    }
    revealForHelp(game);
  }
  const target = game.scene.querySelector(selector);
  target?.classList.add('scoop-hint');
  // The gentle nudge (the second hint in a quiet stretch, order in sight): the
  // customer says the order again, big, and then the step is named.
  if (!ghost && shown === 2 && !mine(game)) void present(game, true).then(() => { if (current !== game || game.state.last || game.presenting) return; tell(key); if (!game.scene.querySelector('.is-hidden-order')) showMove(game); });
  else if (!ghost && shown >= 2) showMove(game);
  else tell(key);
  return () => target?.classList.remove('scoop-hint');
}
/** The game shows the order because she has been stuck a long while: one look, at most. */
function revealForHelp(game) {
  const ticket = game.scene.querySelector('.scoop-ticket');
  if (!ticket || game.presenting) return;
  noteOrder(game, { paused: true });
  if (ticket.classList.contains('is-recall')) return void render(game, !!game.state.dish.base);
  wholeAgain(game, ticket);
}
function paintCabinet(game, order) {
  const { dish, served } = game.state;
  const cabinet = node('div', 'scoop-cabinet');
  cabinet.setAttribute('role', 'group');
  cabinet.setAttribute('aria-label', 'Ice cream ingredients');
  // Only the cone or cup is wrong: the right one waits here and her scoops move over to it.
  const swap = canSwap(game);
  const choices = swap ? (BASES.includes(dish.base) && BASES.includes(order.base) ? [...BASES] : basesNow(game)) : dish.base ? (solo(dish.base) ? [] : flavorsFor(served, game.visit?.owned)) : basesNow(game);
  if (!swap && dish.base && !solo(dish.base) && order.guest === 'chellar') choices.push('salmon');
  // On a topping order the topping row has its place from the cone or cup on (it comes
  // once a scoop is in), so the flavours never jump up under her finger.
  const topChoices = dish.base && !swap && (order.topping || order.kind === 'invent' || dish.base === 'cocoa') ? ['sauce', ...TOPPINGS.filter((id) => id !== 'sauce')] : [];
  game.scene.dataset.tops = String(topChoices.length > 0);
  function shelf(ids, toppings, folded = false) {
    if (!ids.length) return;
    const group = node('div', toppings ? 'scoop-toppings' : 'scoop-options');
    if (folded) fold(group);
    group.dataset.bases = String(!dish.base || swap);
    group.dataset.count = ids.length;
    ids.forEach((id) => {
      // Fingers are handled on touch-down (drag, tap); a click with no touch before it (keyboard, switch) places it.
      const b = button('scoop-pot', LABELS[id], () => performance.now() - (game.pointerAt || 0) > 900 && select(game, id));
      b.dataset.ingredient = id;
      b.append(image(shopArt(BASES.includes(id) || solo(id) ? id : toppings ? id === 'sauce' ? 'sauce-bottle' : id : 'tub-' + id)));
      if (!toppings && !swap && dish.base && dish.swirl) b.disabled = true;
      if (id === game.errand?.fresh && !dish.scoops.length) b.classList.add('scoop-hint');
      if (toppings && !toppingsOpen(dish, order)) b.disabled = true;
      if (id === dish.topping) b.classList.add('chosen');
      group.append(b);
    });
    cabinet.append(group);
  }
  // Only what her next move can be: once soft serve is chosen, the scoop tubs fold away
  // (undo takes the cone back to choose again); once a scoop is in, the swirls do.
  // A folded row keeps its place, so nothing she can still use moves under her finger.
  const machine = !swap && (order.swirl || order.mine) && game.visit?.owned.includes('machine') && BASES.includes(dish.base);
  shelf(choices, false, !!(dish.base && (game.machine || dish.swirl)));
  // With the machine in the shop, the three soft-serve flavours have their own row.
  if (machine) {
    const group = node('div', 'scoop-swirls');
    if (dish.scoops.length || (dish.swirl && topChoices.length)) fold(group);
    for (const flavor of SWIRLS) {
      const b = button('scoop-pot scoop-soft', LABELS['swirl-' + flavor], () => openMachine(game, flavor));
      b.dataset.soft = flavor;
      b.append(image(swirlArt(flavor, 1)));
      if (game.machine === flavor) b.classList.add('chosen');
      group.append(b);
    }
    cabinet.append(group);
  }
  // Nothing to put it on yet: its place is kept, but it is not there to be touched.
  shelf(topChoices, true, !toppingsOpen(dish, order));
  return cabinet;
}
/** A row that is not for now: still there, keeping its space, not seen and not touchable. */
function fold(group) {
  group.classList.add('is-folded');
  group.setAttribute('aria-hidden', 'true');
  group.inert = true;
}
/** The cone and the cup; Santa's cocoa in winter; the kulfi once she has saved for it. */
const basesNow = (game) => [...BASES, ...(game.winter ? ['cocoa'] : []), ...(game.visit?.owned.includes('kulfi') ? ['kulfi'] : [])];
// Removing the empty base brings the recipe back. Treat it like the eye
// once a piece has really melted, but leave an immediate swap free.
function revealOnUndo(game, previous, next) {
  const order = orderNow(game);
  if (!previous.base || next.base || !melts(order) || fixing(game) || game.peeks >= 2 || !game.meltAt) return;
  const elapsed = performance.now() - game.meltAt;
  if (firstRecall(game, order) ? elapsed < 320 : !meltStarted(order, elapsed)) return;
  game.meltAt = 0;
  noteOrder(game, { peeks: ++game.peeks });
}
function select(game, id, { quiet = false } = {}) {
  if (current !== game || game.busy || game.presenting || game.state.last) return;
  const { dish, served } = game.state;
  const order = orderNow(game);
  const swapped = BASES.includes(id) && BASES.includes(dish.base) && dish.base !== id && canSwap(game);
  if (id === 'undo' && game.pendingDrop) {
    const count = game.state.served;
    void game.pendingDrop.then(() => { if (count === game.state.served) select(game, id); });
    return;
  }
  if (id === 'undo' && readyBase(order) && !dish.scoops.length) return;
  const scoop = kindOf(id) === 'scoop' && BASES.includes(dish.base) && !dish.swirl, at = scoop ? scoopPlace(game, id) : -1;
  if (scoop && order.mine && dish.scoops.length >= order.limit) return void ontoHerHead(game, shopArt(id), landingPoint(game, 'scoop'));
  if (scoop && at < 0) return void nod(game);
  // The new scoop takes the place of the one that is there, which hops back.
  const instead = scoop && at < dish.scoops.length;
  let next = swapped ? { ...dish, base: id } : instead ? { ...dish, scoops: dish.scoops.map((one, i) => (i === at ? id : one)) } : changeDish(dish, id, order, served, game.winter);
  if (JSON.stringify(next) === JSON.stringify(dish)) return;
  // A scoop taken out from under another leaves its place: the next one goes back into it (the
  // ones above lift to make room), unless what is left is already right from the bottom up.
  const placed = openPlace(dish.scoops, order.scoops, game.gap) ?? dish.scoops.length;
  if (next.scoops.length > dish.scoops.length) next = { ...next, scoops: withScoop(dish.scoops, next.scoops.at(-1), order.scoops, game.gap) };
  game.gap = null;
  revealOnUndo(game, dish, next);
  game.state.dish = next;
  void persist(game).catch(() => retrySave(game, () => persist(game)));
  if (next.topping !== 'sprinkles') game.sprinkles = null;
  if (!hasSauce(next)) game.sauce = null;
  if (dish.topping && next.topping && dish.topping !== next.topping && !order.mine) popOff(game, workStack(game)?.querySelector('.scoop-top'));
  if (next.scoops.length > dish.scoops.length) game.sizes.splice(placed, 0, game.rolled || 1);
  if (instead) { game.sizes[at] = game.rolled || 1; popOff(game, workStack(game)?.querySelector(`.scoop-ball[data-index="${at}"]`)); }
  game.sizes.length = Math.min(game.sizes.length, next.scoops.length);
  game.rolled = 0;
  if (!next.base || next.scoops.length) game.machine = null;
  // Every act has its own sound: a cone set down, a scoop's plop, a cherry's tock, a cookie, a shake.
  if (!quiet) sfx.play(id === 'undo' ? 'tap' : next.base !== dish.base ? 'place' : instead || next.scoops.length > dish.scoops.length ? 'shop_plop'
    : id === 'cherry' ? 'shop_cherry' : id === 'sprinkles' ? 'shop_rattle' : 'shop_cookie');
  game.landed = id === 'undo' ? null
    : next.base !== dish.base ? '.scoop-base'
    : instead ? `.scoop-ball[data-index="${at}"]`
    : next.scoops.length > dish.scoops.length ? `.scoop-ball[data-index="${placed}"]`
    : '.scoop-top';
  render(game, true);
  if (swapped) for (const ball of game.scene.querySelectorAll('.scoop-plate .scoop-ball')) ball.classList.add('is-plopping');
  if (id === 'undo') return;
  // Put right: the bell says so, quietly.
  if (fixing(game) && exactDish(next, order)) { sfx.play('market_fix'); game.scene.querySelector('.scoop-bell')?.classList.add('scoop-hint'); }
  if (fixing(game) && game.wrongs > 1 && !exactDish(next, order)) lightNext(game);
  if (served === 0) guide(game, nextStep(game)[0]);
  else introduce(game, dish, next, order);
}
const scoopPlace = (game, id) => { const order = orderNow(game); return placeFor(game.state.dish.scoops, id, order.scoops, { mending: fixing(game), limit: order.limit, gap: game.gap }); };
/** Putting right a tall one: when one place is right, the tub for the next one lights up. */
function lightNext(game) {
  const order = orderNow(game), dish = game.state.dish, fix = nextFix(dish.scoops, order.scoops, game.gap), id = fix.wrong >= 0 ? order.scoops[fix.wrong] : fix.need || (dish.topping === order.topping ? '' : order.topping);
  if (id) game.scene.querySelector(`.scoop-pot[data-ingredient="${id}"]`)?.classList.add('scoop-hint');
}
/** It is that one already: it gives a little jump, so the touch is answered. */
function nod(game) {
  sfx.play('shop_pop');
  if (!calmMotion()) [...(workStack(game)?.querySelectorAll('.scoop-ball, .scoop-swirl') || [])].at(-1)?.animate?.([{ translate: '0 0' }, { translate: '0 -14%' }, { translate: '0 0' }], { duration: 260, easing: 'ease-out' });
}
/** A part pops off her dish and drops back toward the cabinet. */
function popOff(game, part) {
  const r = part?.getBoundingClientRect();
  if (calmMotion() || !r?.width) return;
  const ghost = part.cloneNode(true);
  ghost.className = 'scoop-popping';
  ghost.style.width = r.width + 'px';
  ghost.style.height = r.height + 'px';
  game.scene.append(ghost);
  ghost.dataset.keep = 'true'; // the counter is drawn again while it is in the air
  const from = inScene(game, centre(part)), shelf = game.scene.querySelector('.scoop-cabinet');
  const to = shelf ? inScene(game, centre(shelf)) : { x: from.x - 200, y: from.y + 120 };
  void flight(ghost, from, to, { ms: 520, lift: 70, spin: -40 }).then(() => ghost.remove());
}
/**
 * A tap on a part of her dish takes it off: any scoop (the ones above settle
 * down), the topping, or the cone or cup once nothing is on it. While she is
 * putting a dish right, a wrong cone or cup takes everything off with it.
 */
function takeOff(game, part, all = false, above = false) {
  if (current !== game || game.busy || game.presenting || game.state.last || game.phase) return;
  const dish = game.state.dish;
  let next = null;
  game.gap = null;
  if (part.classList.contains('scoop-top')) next = changeDish(dish, 'undo', orderNow(game), game.state.served, game.winter);
  else if (part.classList.contains('scoop-ball')) {
    const index = Number(part.dataset.index);
    const scoops = all ? [] : dish.scoops.filter((_, i) => above ? i < index : i !== index);
    game.gap = all || above ? null : index;
    // A topping never floats on an empty cone: it comes off with the last scoop.
    next = scoops.length ? { ...dish, scoops } : { ...freshDish(), base: dish.base };
  } else if (part.classList.contains('scoop-swirl')) {
    const { swirl, ...rest } = dish, want = orderNow(game).swirl;
    next = { ...rest, topping: '' };
    // The machine stays only when its flavour is right and the swirl was just too tall.
    if (want?.flavor !== swirl?.flavor) game.machine = null;
  } else if (part.classList.contains('scoop-base')) {
    const bare = !dish.scoops.length && !dish.topping;
    if (!readyBase(orderNow(game)) && (bare || (fixing(game) && mismatch(dish, orderNow(game)).base))) next = freshDish();
  }
  if (!next) return;
  revealOnUndo(game, dish, next);
  popOff(game, part);
  if (next.scoops.length < dish.scoops.length) game.sizes = next.scoops.length ? game.sizes.filter((_, i) => (above || all ? i < next.scoops.length : i !== game.gap)) : [];
  game.state.dish = next;
  if (next.topping !== 'sprinkles') game.sprinkles = null;
  if (!hasSauce(next)) game.sauce = null;
  void persist(game).catch(() => retrySave(game, () => persist(game)));
  sfx.play('shop_pop');
  render(game, true);
}
/**
 * The lines that introduce a step are said the first time she meets that step
 * in a visit, and at most once a visit. A smaller order says nothing new, so
 * nothing ever announces that it got easier. (A new flavour is named only as it
 * lands in an order, never as the order hides.)
 */
function introduce(game, dish, next, order) {
  const said = game.introduced;
  const once = (key) => {
    if (said.has(key)) return;
    said.add(key);
    guide(game, key);
  };
  if (!dish.base) {
    if (!order.memory) return;
    const count = order.scoops.length, bigger = count > game.biggest;
    game.biggest = Math.max(game.biggest, count);
    if (!said.has('memory')) return once('memory');
    if (bigger && count === 2) return once('two');
    if (bigger && count > 2) return once(['three', 'four', 'five'][count - 3]);
    return;
  }
  if (next.scoops.length > dish.scoops.length && next.scoops.length === order.limit && order.topping && !next.topping)
    once(order.guest === 'chellar' ? 'fish' : order.topping === 'sauce' ? 'squeeze' : 'topping');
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
  if (current !== game || game.busy || game.presenting || game.phase) return;
  if (touch) game.rangAt = now;
  sfx.play('shop_bell');
  bell.classList.remove('is-pressed');
  void bell.offsetWidth;
  bell.classList.add('is-pressed');
  // Somebody is still eating, or nobody is here yet: they come by themselves, the bell only brings them sooner.
  if (game.state.last || game.reopened) return void (performance.now() > (game.eatingUntil || 0) && !lastInLine(game) && nextCustomer(game));
  if (!game.pendingDrop && !readyDish(game.state.dish)) return notYet(game);
  void serve(game, true);
}
/** The last customer in the line has been served: no one is next until closing time. */
const lastInLine = (game) => !!game.state.last && !game.reopened && !game.errand && lineDone(game.visit, game.state.served);
/** Rung before there is anything to give: the bell rings all the same, and what is still missing glows. */
function notYet(game) {
  const [key, selector] = nextStep(game), el = game.scene.querySelector(selector), who = game.scene.querySelector('.scoop-guest img');
  if (!calmMotion()) who?.animate?.([{ rotate: '0deg' }, { rotate: '-4deg' }, { rotate: '4deg' }, { rotate: '0deg' }], { duration: 420 });
  setTimeout(() => current === game && sfx.play('shop_hmm'), 260);
  el?.classList.add('scoop-hint');
  setTimeout(() => el?.classList.remove('scoop-hint'), 2600);
  if (performance.now() - (game.notYetSaid || -1e9) > 6000) { game.notYetSaid = performance.now(); setTimeout(() => current === game && !game.state.last && guide(game, key), 620); }
}
async function serve(game, rung = false, offeredFrom = '') {
  // A little hand can ring faster than the scoop can land. Queue one
  // hand-off, scoped to this order, until all the chosen ingredients arrive.
  if (game.pendingDrop) {
    game.offerAfter = { rung, offeredFrom, served: game.state.served };
    return;
  }
  if (game.busy || game.state.last || game.phase || current !== game || !readyDish(game.state.dish)) return;
  const { state } = game,
    order = orderNow(game);
  const matched = exactDish(state.dish, order);
  // What they asked for is what they asked for: a dish that is not it always comes back to be
  // put right, the wrong part named and shown. (It used to be taken the second time as "a
  // surprise flavor", even when only the cup was wrong.) A real surprise has its own customer.
  if (!matched) {
    if (offeredFrom) {
      const stack = game.scene.querySelector('.scoop-plate .scoop-stack');
      stack.style.setProperty('--offered-from', offeredFrom);
      stack.style.transform = '';
    }
    return lookAgain(game, rung);
  }
  game.offeredFrom = offeredFrom;
  const last = {
    guest: order.guest,
    id: 'shop-' + (crypto.randomUUID?.() || Date.now() + '-' + Math.random().toString(16).slice(2)),
    matched,
    credited: !!order.mine, // her own is nobody's order
    dish: structuredClone(state.dish),
  };
  game.fixedNow = matched && fixing(game);
  const pin = game.memory.current;
  const clean = matched && !game.fixedNow && !!pin && pin.peeks + (pin.returned ? 1 : 0) + (pin.paused ? 1 : 0) === 0;
  // A favourite made right counts toward knowing it by heart; made right by heart, she knows it.
  game.rememberedNow = !!order.recall && clean;
  game.byHeart = !!order.memory && clean && !order.easy;
  game.favs = noteFavorite(game.favs, order, { matched, clean });
  if (!order.mine) game.memory = judgeOrder(game.memory, state.dish, session.today(), Date.now());
  // A customer served right (first time or fixed) pays a coin for every scoop.
  game.coinFlight = matched && !game.errand ? price(state.dish) : 0;
  game.madeNow = { sizes: [...game.sizes], sauce: game.sauce };
  game.handFrom = workStack(game)?.getBoundingClientRect() || null;
  if (game.extra && order.kind && !order.mine) {
    game.extra = afterExtra(game.extra, order, state.dish, { clean: matched && !game.fixedNow, served: state.served });
    void saveExtra(game.extra);
  }
  game.rowDone = finishedRow(order, matched);
  game.kindNow = order.kind || '';
  if (!order.mine) void bring('cone', last.dish, { after: 3200 });
  if (matched && !game.errand) game.visit = payCoin(game.visit, price(last.dish));
  game.machine = null;
  if (!game.errand) state.served++; // he is not one of the line: whoever stood here is still next
  if (!order.mine) state.recent = [...state.recent, order.guest].slice(-10);
  state.last = last;
  state.dish = freshDish();
  if (!rung) sfx.play('shop_bell');
  game.scene.dataset.ringing = 'true';
  await finishOrder(game);
}
/**
 * Not what they asked for, the first time. The dish goes up to the customer,
 * who looks at it. The guide names a missed cup or cone, or invites
 * another look. The dish comes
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
    delete scene.dataset.looking;
    delete scene.dataset.ringing;
    await wait(calm ? 0 : 420);
    if (!alive()) return;
    render(game, true);
  } finally {
    game.busy = false;
    delete scene.dataset.looking;
  }
  if (!alive()) return;
  game.wrongs = (game.wrongs || 0) + 1;
  showDifference(game);
}
/** The wrong cone, cup or mug: the others are out again at once. (Scoops move over from cone to cup.) */
function canSwap(game) {
  const dish = game.state.dish;
  return fixing(game) && !!dish.base && mismatch(dish, orderNow(game)).base;
}
/**
 * One thing at a time, and the same thing in both places: the part that is wrong wobbles on
 * her dish while the part they asked for glows in the order. One line says it. The second
 * time the right one is lit on the shelf as well, and after it the next. Nothing she made is
 * ever taken away, and it is always her hand that puts the right one there.
 */
function showDifference(game) {
  const { scene } = game, order = orderNow(game), dish = game.state.dish, miss = mismatch(dish, order), stack = workStack(game), again = game.wrongs >= 2;
  const ask = scene.querySelector('.scoop-row .is-missing') || scene.querySelector('.scoop-ticket .scoop-stack');
  const glow = (sel) => { const part = ask?.querySelector?.(sel) || (ask?.classList.contains('is-missing') ? ask : null); if (part) { part.classList.add('is-asked'); setTimeout(() => part.classList.remove('is-asked'), 6000); } };
  const wobble = (part) => { if (!part) return; part.classList.remove('is-wrong'); void part.offsetWidth; part.classList.add('is-wrong'); };
  const lit = (id) => scene.querySelector(`.scoop-pot[data-ingredient="${id}"]`)?.classList.add('scoop-hint');
  sfx.play('shop_wobble');
  if (miss.base) {
    wobble(stack?.querySelector('.scoop-base')); glow('.scoop-base'); lit(order.base);
    if (BASES.includes(order.base)) void talk('mkt_' + order.base);
    else void say('name_' + order.base);
    return;
  }
  // Soft serve where scoops were asked for, scoops where soft serve was, or the wrong swirl.
  if (miss.swirl || miss.needsSwirl) {
    const want = order.swirl, parts = [...(stack?.querySelectorAll('.scoop-swirl, .scoop-ball') || [])], first = want ? null : order.scoops[0];
    const show = () => (want ? scene.querySelector(game.machine === want.flavor ? '.scoop-machine-lever' : `.scoop-soft[data-soft="${want.flavor}"]`) : scene.querySelector(`.scoop-pot[data-ingredient="${first}"]`))?.classList.add('scoop-hint');
    parts.forEach(wobble); glow(want ? '.scoop-swirl' : '.scoop-ball'); void say(want ? 'name_swirl_' + want.flavor : 'name_' + first);
    // Only too short: a little more from the same lever puts it right.
    if (!parts.length || (want && dish.swirl?.flavor === want.flavor && dish.swirl.coils < want.coils)) show();
    else if (again) setTimeout(() => { if (current === game && !game.busy && !game.pour && fixing(game) && parts[0].isConnected) { takeOff(game, parts[0], true); show(); } }, calmMotion() ? 300 : 1300);
    return;
  }
  // The lowest scoop that is not right, or else the one that is missing: a scoop that is right is never called wrong.
  const fix = nextFix(dish.scoops, order.scoops, game.gap), wrong = fix.wrong >= 0 ? fix.wrong : miss.scoops.length || miss.needsScoop ? fix.at : -1;
  if (wrong >= 0) {
    const part = fix.wrong >= 0 ? stack?.querySelector(`.scoop-ball[data-index="${wrong}"]`) : null, want = order.scoops[wrong];
    wobble(part); glow(`.scoop-ball[data-index="${wrong}"]`); if (want) void say('name_' + want);
    if (want && (again || !part)) lit(want); // its tub: one touch puts the right one in that place
    return;
  }
  if (miss.topping) { wobble(stack?.querySelector('.scoop-top')); if (order.topping) { glow('.scoop-top'); void say('name_' + order.topping); lit(order.topping); } else void say('again'); if (again && !order.topping) setTimeout(() => current === game && !game.busy && stack.querySelector('.scoop-top') && takeOff(game, stack.querySelector('.scoop-top')), 1300); return; }
  if (miss.needsTopping) { glow('.scoop-top'); lit(order.topping); void say('name_' + order.topping); }
}
async function finishOrder(game) {
  const state = game.state,
    last = state.last;
  if (!last || game.busy || current !== game) return;
  game.busy = true;
  try {
    await persist(game);
    await credit(game);
    // The last scoop she actually served comes to the shore, even after checkout.
    const flavor = last.dish?.scoops?.at(-1)?.replace(/^swirl-/, '');
    if (flavor) void import('../../state/voyage.js').then(({flavors,patchVoyage})=>{
      if (flavors.includes(flavor)) return patchVoyage({flavor});
    }).catch(()=>{});
    if (current !== game) return;
    const coin = game.coinFlight;
    game.coinFlight = 0;
    render(game, false, coin);
    // Whatever goes wrong while they eat, nobody stands there for ever: the next one comes, or the shop closes.
    void react(game, last, coin, game.fixedNow, game.rememberedNow).catch((error) => { console.error('[ice cream]', error); if (current === game && game.state.last === last && !game.phase) lastInLine(game) ? closeShop(game) : void onward(game); });
  } catch {
    retrySave(game, () => finishOrder(game));
  } finally {
    game.busy = false;
  }
}
/**
 * They eat it, from the top down: every lick takes one scoop off and brings one coin, and the
 * coins are counted. Then what it did to them (js/next/icecream/treat.js), then their line.
 */
async function react(game, last, coins, fixed, remembered) {
  const alive = () => current === game && game.state.last === last && !game.phase;
  const started = performance.now(), calm = calmMotion(), n = price(last.dish);
  game.eatingUntil = started + 1300 + n * 600;
  await wait(calm ? 700 : 1300);
  // Each line is waited for, but never longer than a slow clip deserves.
  const spoken = (key) => Promise.race([say(key), wait(2050)]);
  for (let k = 1; k <= n; k++) {
    if (!alive()) return;
    const guest = game.scene.querySelector('.scoop-guest img');
    sfx.play('shop_lick');
    guest?.animate && !calm && guest.animate([{ transform: 'none' }, { transform: 'rotate(4deg) translateY(1.5%)' }, { transform: 'none' }], { duration: 320 });
    const stack = game.heldEl?.querySelector('.scoop-stack');
    if (stack && !(k === n && jokeFor(n) === 'hat' && stack.querySelector('.scoop-ball'))) { lick(stack, calm); for (const cls of ['scoop-top', 'scoop-also']) if (stack.querySelector('canvas.' + cls)) paintSauce(stack, game.madeNow?.sauce, cls); }
    if (coins) void dropCoin(game, k, coins);
    await wait(calm ? 260 : 200);
    if (alive() && coins > 1) void speech.say(...coinTalk(k, last.guest));
    await wait(calm ? 260 : 400);
  }
  if (!alive()) return;
  await joke(game, last, n, alive);
  if (mine(game)) return void onward(game, 1500);
  if (!alive()) return;
  if (game.rowDone && game.scene.querySelector('.scoop-row')) await playRow(game.scene.querySelector('.scoop-row'), alive);
  if (!alive()) return;
  if (game.kindNow === 'invent') { heartRise(game); await Promise.race([speech.say('ice_new'), wait(2650)]); }
  else if (fixed) await spoken('fixed');
  else if (remembered) {
    // Their favourite, from memory: a heart rises from them and they thank her their own way.
    heartRise(game);
    await spoken('remembered');
  } else if (!last.matched) await spoken('surprise');
  if (!alive()) return;
  // Made from memory: that is what they are happiest about.
  if (!remembered && game.byHeart && !fixed && !game.rowDone) await spoken('remembered');
  else if (remembered || (!fixed && game.kindNow !== 'invent')) await spoken((remembered ? 'fav_known_' : '') + last.guest.replaceAll('-', '_'));
  if (!alive()) return;
  if (game.errand || !lineDone(game.visit, game.state.served)) return void onward(game);
  // That was the last customer in the line: the shop closes for a moment.
  await wait(Math.max(600, 2800 - (performance.now() - started)));
  if (alive()) closeShop(game);
}
/**
 * Nobody has to be rung in: once this one has eaten and said thank you, or the shop has just
 * opened, the next one steps up. (The bell means one thing: here you are.)
 */
async function onward(game, after = 800) {
  const run = (game.onwardRun = (game.onwardRun || 0) + 1), last = game.state.last;
  const alive = () => current === game && game.onwardRun === run && game.state.last === last && !game.phase && !!(last || game.reopened);
  await wait(after);
  while (alive() && (document.hidden || game.busy || session.isBreakLocked() || game.host.closest('[inert]') || document.querySelector('[aria-modal="true"]'))) await wait(400);
  if (alive()) void nextCustomer(game);
}
/** The taller it was, the sillier: a dab on the nose, a scoop on the head, a brain freeze. The cone goes last. */
async function joke(game, last, n, alive) {
  const { scene } = game, calm = calmMotion(), kind = jokeFor(n), guest = scene.querySelector('.scoop-guest'), held = game.heldEl, face = faceOf(scene, guest, last.guest), base = held?.querySelector('.scoop-base');
  const flavor = last.dish.scoops[0] || (last.dish.swirl ? last.dish.swirl.flavor : 'vanilla');
  const put = (at, w, cls, art = shopArt(flavor)) => { const el = image(art); el.className = 'scoop-joke ' + cls; Object.assign(el.style, { left: at[0] + 'px', top: at[1] + 'px', width: w + 'px' }); scene.append(el); return el; };
  // Chocolate sauce leaves a moustache, whoever it is.
  if (face && last.dish.topping === 'sauce') { put([face.nose[0], face.nose[1] + face.w * .085], face.w * .36, 'is-moustache is-landed', shopArt('moustache')); sfx.play('sticky'); await wait(calm ? 100 : 420); if (!alive()) return; }
  if (face && kind === 'hat' && last.dish.topping !== 'sauce') {
    const ball = held?.querySelector('.scoop-ball'), from = ball && inScene(game, centre(ball)); ball?.remove(); held?.querySelector('.scoop-top')?.remove();
    const head = game.pile ? [face.head[0], face.head[1] - face.w * .22 * Math.min(PILE, game.pile)] : face.head, el = put(head, face.w * .44, 'is-hat');
    if (from && !calm && el.animate) { sfx.play('boing'); await el.animate([{ left: from.x + 'px', top: from.y + 'px', rotate: '0deg' }, { left: (from.x + head[0]) / 2 + 'px', top: Math.min(from.y, head[1]) - face.w * .3 + 'px', rotate: '-200deg', offset: .55 }, { left: head[0] + 'px', top: head[1] + 'px', rotate: '-360deg' }], { duration: 560, easing: 'cubic-bezier(.4,.1,.6,1)' }).finished.catch(() => {}); }
    if (!alive()) return; el.classList.add('is-landed'); sfx.play('shop_coilplop');
  } else if (face && kind === 'nose' && last.dish.topping !== 'sauce') { put(face.nose, face.w * .16, 'is-nose is-landed'); sfx.play('shop_pop'); }
  else if (kind === 'freeze' && last.dish.topping !== 'sauce') { guest?.classList.add('is-frozen'); sfx.play('shop_hmm'); await wait(calm ? 440 : 880); if (!alive()) return; guest?.classList.remove('is-frozen'); }
  if (base) { sfx.play({ cone: 'crunch', kulfi: 'crunch', cocoa: 'milk_sip' }[last.dish.base] || 'shop_thunk'); base.animate && !calm ? await base.animate([{ scale: 1 }, { scale: '1.1 .8', offset: .3 }, { scale: 0 }], { duration: 300, fill: 'forwards' }).finished.catch(() => {}) : 0; }
  held?.remove(); game.heldEl = null;
  if (kind && alive()) { sfx.play(sfx.familyCue(last.guest)); await wait(540); }
}
/** A heart floats up from the customer and fades (she made their favourite by heart). */
function heartRise(game) {
  const guest = game.scene.querySelector('.scoop-guest');
  if (!guest || calmMotion()) return;
  const g = inScene(game, centre(guest));
  const heart = image('assets/art/final/stickers/draw_heart.webp');
  heart.className = 'scoop-heart-rise';
  heart.style.left = g.x + 'px';
  heart.style.top = g.y - guest.getBoundingClientRect().height * 0.2 + 'px';
  game.scene.append(heart);
  heart.addEventListener('animationend', () => heart.remove(), { once: true });
}
/** Coin k of `of` flies from the customer into the jar and lands with a clink. */
function dropCoin(game, k = 1, of = 1) {
  const all = game.jarEl.querySelectorAll('.scoop-jar-coin'), slot = all[all.length - of + k - 1];
  const guest = game.scene.querySelector('.scoop-guest');
  if (!slot?.classList.contains('is-incoming')) return;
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
  const from = inScene(game, { x: g.left + g.width * 0.62, y: g.top + g.height * 0.72 });
  return flight(coin, from, inScene(game, centre(slot)), { ms: 480, lift: 90, spin: 540 }).then(() => {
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
    // While the jar waits it sways, soon with the hand that tips it; the guide asks once
    // more, and then every half minute the hand shows it again, for as long as she sits there.
    for (let n = 0; ; n++) {
      await wait([1800, 2600, 9000, 14000][n] ?? 30000);
      if (!alive() || game.tipped) return;
      if (document.hidden || session.isBreakLocked()) continue;
      jingle(game);
      if (n === 2) guide(game, 'closing');
      showMove(game, [game.jarEl]);
    }
  })();
}
/** Every coin lies whole on the counter, whichever way up: rolled about until she has counted it, then in a row, in fives. */
function placeCoins(game, row) {
  const s = game.scene.getBoundingClientRect(), n = row.children.length, line = coinRow(n, s.width, s.height), loose = heap(n, s.width, s.height);
  [...row.children].forEach((coin, i) => { const k = Number(coin.dataset.k) || 0, at = k ? line[k - 1] : loose[i]; Object.assign(coin.style, { left: at.x + 'px', top: at.y + 'px', width: at.w + 'px', height: at.h + 'px', rotate: k ? '0deg' : at.turn + 'deg' }); });
}
/**
 * The jar tips and the coins roll out. She counts them: each one she touches, or slides her finger
 * over, hops into the row and says its number. If she only looks, the hand shows one, and after a
 * while they start to hop by themselves, one by one, until she takes over.
 */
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
  for (let i = 0; i < n; i++) { const coin = image(shopArt('coin')); coin.className = 'scoop-count-coin'; row.append(coin); }
  placeCoins(game, row);
  game.scene.append(row);
  jar.querySelector('.scoop-jar-coins')?.replaceChildren();
  const j = jar.getBoundingClientRect(), mouth = inScene(game, { x: j.left + j.width * 0.12, y: j.top + j.height * 0.5 });
  [...row.children].forEach((coin, i) => {
    if (calm || !coin.animate) return;
    const x = mouth.x - coin.offsetLeft - coin.offsetWidth / 2, y = mouth.y - coin.offsetTop - coin.offsetHeight / 2;
    coin.animate([{ translate: `${x}px ${y}px`, rotate: '0deg', opacity: 0 }, { translate: `${x * .5}px ${y * .5 - 40}px`, opacity: 1, offset: .45 }, { translate: '0 0', rotate: '-360deg' }], { duration: 520, delay: i * 45, easing: 'cubic-bezier(.3,.2,.5,1)', fill: 'backwards' });
    if (i % 3 === 0) setTimeout(() => alive() && sfx.play('shop_coin'), 380 + i * 45);
  });
  await wait(calm ? 80 : 480 + n * 45);
  if (!alive()) return;
  jar.classList.remove('is-tipped', 'is-forward'); // empty: back to its place, out of her way
  await new Promise((done) => { game.counting = { row, n, k: 0, touched: performance.now(), done }; guide(game, 'count'); void helpCount(game, alive); });
  game.counting = null;
  const slots = [...row.children].sort((a, b) => a.dataset.k - b.dataset.k);
  if (!alive()) return;
  await wait(250);
  await Promise.all([Promise.race([say('coins_' + n), wait(2400)]), wait(900)]);
  if (!alive()) return;
  // Counted: the coins are the shop's now, and the next line begins. They go one
  // by one into the shelf's empty slots; any left over are swept to the savings.
  const before = game.visit.bank;
  game.visit = closeLine(game.visit, game.state.served, easyTonight(game.memory, session.today()));
  void persist(game).catch(() => retrySave(game, () => persist(game)));
  const item = nextItem(game.visit);
  game.slotsPending = item ? Math.max(0, Math.min(game.visit.bank, item.cost) - Math.min(before, item.cost)) : 0;
  paintShelf(game);
  const rest = item ? await fillSlots(game, slots, alive) : slots;
  game.slotsPending = 0;
  if (!alive()) return;
  // More than it costs: the others go back into the jar, in plain sight, for the next thing on the shelf.
  if (rest?.length && item) {
    for (const [i, coin] of rest.entries()) { if (!alive()) return; const to = inScene(game, centre(jar)); coin.style.transition = 'none'; void coin.animate?.([{ translate: '0 0' }, { translate: `${to.x - coin.offsetLeft - coin.offsetWidth / 2}px ${to.y - coin.offsetTop - coin.offsetHeight / 2}px` }], { duration: calm ? 0 : 420, delay: i * 60, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }); }
    await wait(calm ? 80 : 460 + rest.length * 60);
    if (!alive()) return;
    game.kept = rest.length; game.jarEl.querySelector('.scoop-jar-coins')?.replaceChildren(); jarCoins(game); sfx.play('shop_jar');
  } else if (rest?.length) {
    sfx.play('shop_save');
    rest.forEach((coin) => coin.classList.add('is-saving'));
    row.classList.add('is-saving');
    await wait(calm ? 150 : 950);
  }
  row.remove();
  if (!alive()) return;
  if (itemDue(game.visit)) await wait(calm ? 100 : 500);
  if (alive()) itemArrives(game);
}
/** What the coins have bought is there. The machine starts to work at once; a tub is put with the others first. */
function itemArrives(game) {
  if (!itemDue(game.visit)) return makeMine(game);
  if (isTub(nextItem(game.visit).id)) return startDelivery(game);
  ownIt(game);
  makeMine(game, 'machine');
}
/** The coins in its places are spent and it is hers. What was left over waits in the jar for the next one. */
function ownIt(game) {
  game.visit = deliver(game.visit, game.state.served);
  const later = nextItem(game.visit);
  game.kept = game.slotsPending = later ? Math.min(game.kept || 0, game.visit.bank, later.cost) : 0;
  void persist(game).catch(() => retrySave(game, () => persist(game)));
}
/**
 * The shop is closed and everybody has had one: now she makes her own, with everything the shop has,
 * first of all what the coins have just bought (`fresh`). Nothing is wrong, and what does not fit any
 * more slides off onto her head. The bell, or a tap on herself, and she eats it.
 */
function makeMine(game, fresh = '') {
  if (current !== game) return;
  const order = mineOrder(), dish = mineDish(fresh);
  resetHands(game);
  Object.assign(game, { phase: null, counting: null, reopened: false, rowDone: null, pile: 0, errand: { who: MINE, mine: true, fresh, order, dish } });
  game.state = { ...game.state, dish, last: null };
  game.memory = { ...game.memory, current: { served: game.state.served, order, peeks: 0, paused: false, returned: false, wrong: 0 } };
  if (fresh === 'machine') Object.assign(game, { machine: 'vanilla', machineArrives: true });
  sfx.play(fresh === 'machine' ? 'shop_thunk' : 'giggle');
  render(game);
  void preload([guestArt(MINE, 'wow'), guestArt(MINE, 'tasting')]);
  void Promise.race([fresh === 'machine' ? say('machine') : speech.say('ice_mine'), wait(2600)]).then(() => {
    if (current === game && mine(game) && !game.state.last && !game.pour && !readyDish(game.state.dish)) guide(game, fresh === 'kulfi' ? 'arrive_kulfi' : nextStep(game)[0]);
  });
}
/** No room for it any more: it slides off and lands on her head. Three at most; then they fall off and it starts again. */
function ontoHerHead(game, art, at) {
  const { scene } = game, guest = scene.querySelector('.scoop-guest'), face = faceOf(scene, guest, MINE), calm = calmMotion();
  if (!face || !at) return;
  if (game.pile && game.pile % PILE === 0) for (const el of scene.querySelectorAll('.scoop-pile')) {
    el.classList.remove('scoop-pile');
    if (calm || !el.animate) el.remove(); else void el.animate([{ translate: '0 0', rotate: '0deg' }, { translate: `${face.w * .5}px ${face.w * -.1}px`, rotate: '70deg', offset: .3 }, { translate: `${face.w * .8}px ${face.w * 2.4}px`, rotate: '260deg', opacity: 0 }], { duration: 760, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}).then(() => el.remove());
  }
  const spot = pileSpot(game.pile), from = inScene(game, at), to = [face.head[0] + spot.x * face.w, face.head[1] + spot.y * face.w], el = image(art);
  game.pile++;
  el.className = 'scoop-joke scoop-pile';
  el.dataset.keep = 'true';
  Object.assign(el.style, { left: to[0] + 'px', top: to[1] + 'px', width: face.w * .44 + 'px', rotate: spot.turn + 'deg' });
  scene.append(el);
  const img = guest.querySelector('img'), wow = (on) => { if (img?.isConnected) img.src = guestArt(MINE, on ? 'wow' : 'ordering'); };
  wow(true);
  sfx.play('boing');
  const there = calm || !el.animate ? Promise.resolve() : el.animate([{ left: from.x + 'px', top: from.y + 'px', rotate: '0deg' }, { left: (from.x + to[0]) / 2 + 'px', top: Math.min(from.y, to[1]) - face.w * .35 + 'px', rotate: '-200deg', offset: .5 }, { left: to[0] + 'px', top: to[1] + 'px', rotate: spot.turn - 360 + 'deg' }], { duration: 620, easing: 'cubic-bezier(.4,.1,.6,1)' }).finished.catch(() => {});
  void there.then(() => { if (current !== game) return; el.classList.add('is-landed'); sfx.play('shop_coilplop'); setTimeout(() => { if (current !== game) return; sfx.play('giggle'); wow(false); }, 520); });
}
/** She has eaten hers. The coins that were left over start the next thing on the shelf, and the shop opens. */
async function endMine(game) {
  Object.assign(game, { errand: null, machine: null, pile: 0, reopened: true, reopenedAt: performance.now() });
  game.state = { ...game.state, last: null, dish: freshDish() };
  game.memory = { ...game.memory, current: null };
  game.scene.querySelectorAll('.scoop-pile').forEach((el) => el.remove());
  if (game.kept) {
    game.busy = true;
    render(game);
    await fillSlots(game, [...game.jarEl.querySelectorAll('.scoop-jar-coin')].slice(-game.kept).reverse(), () => current === game);
    game.busy = false;
    if (current !== game) return;
  }
  game.kept = game.slotsPending = 0;
  reopen(game);
}
/** One coin is counted: into the row with it, and its number after the tock. */
function countOne(game, coin) {
  const c = game.counting; if (!c || !coin || coin.dataset.k) return false;
  coin.dataset.k = String(++c.k); coin.classList.add('is-counted'); placeCoins(game, c.row); sfx.play('shop_count');
  // The jar is counted in Gujarati one time and in English the next.
  if (c.k <= 20) void speech.say((Math.floor(game.state.served / 5) % 2 ? 'gu_count_' : 'mkt_count_') + c.k);
  if (c.k === c.n) setTimeout(c.done, calmMotion() ? 300 : 700);
  return true;
}
/** The loose coin under her finger, or close to it. */
function coinAt(game, x, y) {
  let best = null, least = Infinity; for (const coin of game.counting?.row.children || []) { if (coin.dataset.k) continue; const c = centre(coin), d = Math.hypot(c.x - x, c.y - y); if (d < Math.max(34, coin.offsetWidth * .72) && d < least) { least = d; best = coin; } } return best;
}
async function helpCount(game, alive) {
  const c = game.counting; let shown = 0;
  while (alive() && game.counting === c && c.k < c.n) {
    await wait(300); if (!alive() || c.k >= c.n || c.down || document.hidden || session.isBreakLocked()) { c.touched = performance.now(); continue; }
    const quiet = performance.now() - c.touched, next = [...c.row.children].find((coin) => !coin.dataset.k);
    if (!shown && quiet > 2600) { shown = 1; showMove(game, [next]); } else if (shown && quiet > (c.alone ? 850 : 6500)) { c.alone = true; c.touched = performance.now(); countOne(game, next); }
  }
}
/** The sign turns back to open and the next line of customers is waiting. */
function reopen(game) {
  if (current !== game) return;
  game.counting = null;
  if (lineDone(game.visit, game.state.served)) {
    game.visit = closeLine(game.visit, game.state.served, easyTonight(game.memory, session.today()));
    void persist(game).catch(() => retrySave(game, () => persist(game)));
  }
  game.phase = null;
  game.lineArrives = true;
  // Nobody at the counter yet: the first one is on the way.
  game.reopened = true;
  game.reopenedAt = performance.now();
  sfx.play('shop_sign');
  render(game);
  setTimeout(() => game.reopened && game.phase == null && guide(game, 'open'), 420);
  void onward(game, 1700);
}
/** The party's ice cream is made. The counter is as she had left it, half-made cone and all. */
async function afterErrand(game) {
  const { host } = game, old = [...host.children];
  sfx.play('shop_bell');
  unmount();
  await mount(host);
  old.forEach((el) => el.remove());
  // Somebody was still eating when she was called away: this bell is their bell too.
  if (current?.host === host && current.state.last) await nextCustomer(current);
}
/** What will be needed in a moment: how they look when they eat it, and what is left of it when it melts. */
function paintingsFor(game) {
  const order = orderNow(game);
  return [guestArt(order.guest, 'tasting'), guestArt(order.guest, 'looking'), guestArt(MINE, 'ordering'), ...(melts(order) ? order.scoops.map((id) => shopArt('melt-' + id)) : []), order.topping === 'sauce' && shopArt('moustache'), order.kind === 'row' && shopArt('stand')];
}
async function nextCustomer(game) {
  if (game.busy || current !== game || !(game.state.last || game.reopened) || game.phase) return;
  if (mine(game)) return void endMine(game);
  if (game.errand) return void (sentFor('cone') ? goBack() : afterErrand(game));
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
    announceOrder(game);
    void preload(paintingsFor(game));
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
    const c = game.counting;
    if (c) { c.down = true; c.alone = false; c.touched = performance.now(); if (!countOne(game, coinAt(game, e.clientX, e.clientY))) sfx.play('tap'); return; }
    void countCoins(game);
  });
  game.scene.addEventListener('pointermove', (e) => {
    const c = game.counting; if (!c?.down || !e.isPrimary) return; c.touched = performance.now();
    if (c.touched - (c.last || 0) > 130 && countOne(game, coinAt(game, e.clientX, e.clientY))) c.last = c.touched;   // one at a time, however fast she sweeps
  });
  for (const type of ['pointerup', 'pointercancel']) game.scene.addEventListener(type, () => { if (game.counting) { game.counting.down = false; game.counting.touched = performance.now(); } });
  jar.addEventListener('keydown', (e) => {
    if (game.phase !== 'closing' || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    void countCoins(game);
  });
  // The painted wall shelf: what she is saving for stands pale on its ledge, and a
  // plank of five coin hollows hangs under it for every five coins it costs.
  const shelf = node('div', 'scoop-shelf');
  shelf.setAttribute('role', 'img');
  const outline = image(shopArt('soft-serve-machine'));
  outline.className = 'scoop-shelf-item';
  shelf.append(shelfBoard(outline), node('span', 'scoop-slots'));
  // The machine once it is hers: it stands on that same shelf (empty while it is down on the counter).
  const standing = image(shopArt('soft-serve-machine'));
  standing.className = 'scoop-machine-home-img';
  const home = node('span', 'scoop-machine-home');
  home.append(shelfBoard(standing));
  home.hidden = true;
  // A touch on the shelf answers: what is on it gives a little wiggle and its name.
  const SHELF_NAMES = { machine: 'machine', mango: 'name_mango', kesar: 'name_kesar', rose: 'name_rose', kulfi: 'name_kulfi' };
  const wiggle = (el, key) => (e) => {
    if (!e.isPrimary || current !== game || game.phase || game.presenting || game.busy) return;
    el.classList.remove('is-wiggling');
    void el.offsetWidth;
    el.classList.add('is-wiggling');
    sfx.play('tap');
    if (key()) guide(game, key());
  };
  shelf.addEventListener('pointerdown', wiggle(outline, () => SHELF_NAMES[shelf.dataset.item]));
  home.addEventListener('pointerdown', wiggle(standing, () => (game.machine ? '' : 'machine')));
  const answer = (el, sound) => { el.animate?.([{ rotate: '0deg', scale: 1 }, { rotate: '-9deg', scale: 1.16 }, { rotate: '8deg', scale: 1.16 }, { rotate: '0deg', scale: 1 }], { duration: calmMotion() ? 0 : 460, easing: 'ease-in-out' }); sfx.play(sound); };
  line.addEventListener('pointerdown', (e) => { const face = e.target.closest('.scoop-face'); if (e.isPrimary && face && current === game && !game.presenting) answer(face, sfx.familyCue(guestFor(Number(face.dataset.n), game.winter))); });
  sign.addEventListener('pointerdown', (e) => { if (e.isPrimary && current === game && !game.presenting && game.phase !== 'closing') answer(card, 'shop_sign'); });
  for (const el of [line, sign, jar, shelf, home]) el.dataset.keep = 'true';
  Object.assign(game, { lineEl: line, signEl: sign, jarEl: jar, shelfEl: shelf, homeEl: home });
  game.scene.append(line, sign, jar, shelf, home);
}
/** The faces still waiting in line; one leaves the row as they step up to the counter. */
function paintLine(game) {
  const { state, visit, lineEl } = game;
  const closing = game.phase === 'closing';
  const arriving = game.lineArrives;
  game.lineArrives = false;
  // The one at the counter is not in the line. While someone is eating, or the shop has just
  // opened, the next one still heads it. (Somebody from a party goes before all of them.)
  const from = state.served + (game.errand || state.last || game.reopened ? 0 : 1);
  const want = closing || mine(game) || game.phase === 'delivery' ? [] : Array.from({ length: Math.max(0, visit.start + visit.size - from) }, (_, i) => from + i);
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
    // A small heart on everyone whose favourite she knows by heart.
    const known = !!game.favs?.known.includes(guestFor(n, game.winter));
    let badge = face.querySelector('.scoop-face-heart');
    if (known && !badge) {
      badge = image('assets/art/final/stickers/draw_heart.webp');
      badge.className = 'scoop-face-heart';
      face.append(badge);
    } else if (!known) badge?.remove();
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
/** As many coins in the glass as the line has paid so far, or as are left over after a big evening. */
function jarCoins(game) {
  const coins = game.jarEl.querySelector('.scoop-jar-coins'), n = game.visit.jar + (game.kept || 0);
  while (coins.children.length < n) {
    const coin = image(shopArt('coin'));
    coin.className = 'scoop-jar-coin';
    Object.assign(coin.style, jarSpot(coins.children.length));
    coins.append(coin);
  }
  while (coins.children.length > n) coins.lastElementChild.remove();
}
function paintJar(game, incoming = 0) {
  const { jarEl, visit } = game;
  const coins = jarEl.querySelector('.scoop-jar-coins');
  if (!game.tipped || game.phase !== 'closing') jarCoins(game);
  [...coins.children].forEach((coin, i) => coin.classList.toggle('is-incoming', i >= coins.children.length - incoming));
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
/** Closing time: Rayna is there herself, and in her bubble is what the coins are for. */
function shopkeeper(game, arriving) {
  const her = node('div', 'scoop-guest' + (arriving ? '' : ' is-staying')), item = nextItem(game.visit);
  her.append(image(guestArt(MINE, 'ordering')));
  if (!item || game.phase !== 'closing') return [her];
  const wish = node('div', 'scoop-ticket is-wish'), coin = image(shopArt('coin')), thing = image(shopArt(ITEM_ART[item.id]));
  thing.className = 'scoop-wish-thing';
  coin.className = 'scoop-wish-coin';
  wish.append(thing, coin);
  return [her, wish];
}
function render(game, editing = false, coinIncoming = 0) {
  const { state, scene } = game,
    last = state.last,
    closing = game.phase === 'closing',
    delivering = game.phase === 'delivery',
    // Nobody at the counter: closing time, a delivery, or just opened again.
    away = closing || delivering || game.reopened,
    order = orderNow(game);
  const customer = closing || delivering ? MINE : away ? '' : last?.guest || order.guest;
  // Keep the same plate through every edit to the cocoa. A mistaken cone
  // needs the whole space for its scoop cabinet until she undoes it.
  const offerMilk = customer === 'santa' && !last && (!state.dish.base || state.dish.base === 'cocoa');
  const milk = scene.querySelector('.milk-tray');
  const previousPhase = scene.dataset.phase;
  delete scene.dataset.ringing;
  for (const child of [...scene.children]) if (!child.dataset.keep && !(offerMilk && child === milk)) child.remove();
  scene.dataset.edit = String(editing);
  const arriving = scene.dataset.customer !== customer;
  scene.dataset.customer = customer;
  scene.dataset.phase = closing ? 'closing' : delivering ? 'delivery' : last ? 'tasting' : 'ordering';
  scene.dataset.served = state.served;
  scene.dataset.fixing = String(!last && fixing(game));
  scene.dataset.kind = away || last ? game.rowDone && last ? 'row' : '' : order.kind || '';
  const flavors = flavorsFor(state.served, game.visit.owned).length;
  scene.dataset.tubs = flavors > 8 ? 'many' : 'few';
  // Reserve both shelves before the cone is picked. Chellar gets a tub of his own.
  scene.dataset.rows = flavors + Number(customer === 'chellar') > 4 ? 'two' : 'one';
  paintLine(game);
  turnSign(game, closing || delivering || mine(game));
  paintJar(game, coinIncoming);
  paintShelf(game);
  if (closing || delivering) scene.append(...shopkeeper(game, arriving));
  if (closing) return;
  if (delivering) return void scene.append(paintDelivered(game));
  if (customer) {
    const character = button(
      'scoop-guest',
      guestName(customer) + (last ? ' tasting' : ' - see the order'),
      () => {
        if (customer === MINE) last ? sfx.play('giggle') : (game.pendingDrop || readyDish(state.dish)) ? void serve(game) : notYet(game);
        else if (last) guide(game, customer.replaceAll('-', '_'));
        else showOrder(game, true, true, true);
      },
    );
    character.dataset.compact = String(['bear', 'unicorn-kitty', 'chellar', 'ishan', 'santa'].includes(customer));
    // Only a new customer walks in; the one tasting stays where she is.
    if (!arriving) character.classList.add('is-staying');
    // Dada's laughing picture is a full-length drawing: draw it at the same size as his others.
    character.dataset.tall = String(customer === 'dada' && !!last);
    // Not what they asked for yet: they look puzzled until it is, instead of beaming at a wrong ice cream.
    const puzzled = !last && fixing(game) && !exactDish(state.dish, order); character.classList.toggle('is-puzzled', puzzled);
    character.append(image(guestArt(customer, last ? 'tasting' : puzzled ? 'looking' : 'ordering')));
    scene.append(character);
    // His milk is a side treat. The cocoa order, bell and memory score stay his.
    if (offerMilk && !milk) {
      shareMilk(scene, [{ get el() { return scene.querySelector('.scoop-guest'); }, name:'Santa', x:.54, y:.40, align:0 }]);
    }
  }
  if (last && !away && previousPhase === 'ordering') {
    hold(game, last);
  }
  if (last && game.rowDone && !away) scene.append(paintRow(game, last.dish));
  if (!last && !away && order.kind === 'row') scene.append(paintRow(game));
  if (!last && !away && !order.mine) {
    const ticket = button('scoop-ticket', 'Picture of the order', () => showOrder(game, true, true, true));
    // The dish picture is the whole order, as large as the bubble allows.
    if (recallHidden(game)) {
      ticket.classList.add('is-hidden-order', 'is-recall');
      ticket.setAttribute('aria-label', guestName(order.guest) + '’s favourite: tap to see it');
      ticket.append(recallPicture(order));
    } else if (order.kind === 'row') ticket.append(rowPicture(order));
    else if (order.kind === 'invent') ticket.append(inventPicture());
    else ticket.append(fitInBubble(dishPicture(order), order));
    ticket.append(whose(order));
    // A customer waits for her to start. Then it slowly melts (js/next/icecream/melt.js), and a tap
    // makes it whole again. After a second look, or once she is putting a dish right, the picture
    // stays beside her.
    if (editing && melts(order) && state.dish.base && game.peeks < 2 && !fixing(game) && !ticket.classList.contains('is-recall')) {
      ticket.setAttribute('aria-label', 'See the order again');
      ticket.classList.add('is-hidden-order');
      if (!game.meltAt) { game.meltAt = performance.now(); melting(game); }
      meltPicture(ticket.querySelector('.scoop-stack'), order, performance.now() - game.meltAt, shopArt, calmMotion(), firstRecall(game, order));
    } else game.meltAt = 0;
    scene.append(ticket);
    paintRecipe(game, order, ticket);
  }
  const plate = node('div', 'scoop-plate');
  if (!last) {
    plate.setAttribute('role', 'img');
    plate.setAttribute('aria-label', 'Your ice cream');
  }
  plate.dataset.work = '';
  const work = dishPicture(state.dish, game);
  // Soft serve is made in the machine: her dish sits under the nozzle instead of on the plate.
  const inMachine = !last && !away && (game.machine || state.dish.swirl);
  if (inMachine && !game.machine) game.machine = state.dish.swirl.flavor;
  scene.dataset.machine = String(!!inMachine);
  // The part she just put on lands with a small squash.
  const landed = game.landed;
  game.landed = null;
  if (landed) work.querySelector(landed)?.classList.add('is-plopping');
  // The taller it stands, the more it rocks when something lands on it.
  work.dataset.tall = String(state.dish.scoops.length);
  if (landed && state.dish.scoops.length > 1) { work.style.setProperty('--rock', state.dish.scoops.length * 0.9 + 'deg'); work.classList.add('is-rocking'); }
  const sprinkled = work.querySelector('.scoop-top[data-part="sprinkles"]');
  if (sprinkled) sprinkled.dataset.stage = String(game.sprinkles ?? 3);
  if (inMachine) {
    scene.append(paintMachine(game, work));
    if (!state.dish.swirl) work.closest('.scoop-machine').querySelector('.scoop-machine-lever').classList.add('is-inviting');
  } else {
    plate.append(work);
    scene.append(plate);
  }
  paintShelf(game);
  if (!last && !away) {
    scene.append(paintCabinet(game, order));
    if (state.dish.base && !readyBase(order)) {
      const undo = button('scoop-undo', 'Take off the last ingredient', () => select(game, 'undo'));
      undo.innerHTML = iconSVG('undo');
      scene.append(undo);
    }
  }
  const bell = button(
    'scoop-bell',
    last || away ? 'Bell' : customer === MINE ? 'Eat your ice cream' : 'Give your ice cream to ' + guestName(customer),
    () => ringBell(game, bell, false),
  );
  bell.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && e.button === 0) ringBell(game, bell, true);
  });
  // Pale while there is nothing to give yet. It rings all the same.
  bell.classList.toggle('is-waiting', !!last || away || !readyDish(state.dish));
  if (last && previousPhase === 'ordering' && !away) bell.classList.add('scoop-just-rang');
  bell.append(image(shopArt('bell')));
  scene.append(bell);
}
/** Up it goes to the customer, from wherever her hand left it, and they hold it beside their mouth. */
function hold(game, last) {
  const { scene } = game, s = scene.getBoundingClientRect(), face = faceOf(scene, scene.querySelector('.scoop-guest'), last.guest), from = game.handFrom;
  game.heldEl = null; if (!face) { const img = scene.querySelector('.scoop-guest img'); if (img && !img.complete) img.addEventListener('load', () => { if (current === game && game.state.last === last && !game.heldEl) hold(game, last); }, { once: true }); return; }
  const at = heldBox(face, last.dish.scoops.length, s.width, s.height), held = (game.heldEl = node('div', 'scoop-held'));
  Object.assign(held.style, { left: at.x + 'px', top: at.y + 'px', width: at.w + 'px', height: at.h + 'px' });
  held.append(dishPicture(last.dish, game.madeNow || {})); scene.append(held);
  if (!from || calmMotion() || !held.animate) return;
  const k = from.height / at.h, x = from.left - s.left - at.x, y = from.top - s.top - at.y; held.style.transformOrigin = '0 0';
  held.animate([{ transform: `translate(${x}px, ${y}px) scale(${k})` }, { transform: `translate(${x * .45}px, ${y * .45 - 50}px) scale(${1 + (k - 1) * .5}) rotate(-5deg)`, offset: .55 }, { transform: 'none' }], { duration: 680, easing: 'cubic-bezier(.3,.2,.4,1)' });
}
/** The part of her dish under a point: the topping, then scoops from the top down, then the base. (Her sauce lies over all of it: a touch there means the scoop.) */
function partAt(scene, x, y) {
  const stack = scene.querySelector('.scoop-plate .scoop-stack');
  if (!stack) return null;
  const balls = [...stack.querySelectorAll('.scoop-ball')].reverse();
  const parts = [stack.querySelector('.scoop-top:not([data-part="sauce"])'), ...balls, stack.querySelector('.scoop-base')].filter(Boolean);
  return parts.find((part) => {
    const r = part.getBoundingClientRect();
    return x >= r.left + r.width * 0.1 && x <= r.right - r.width * 0.1 && y >= r.top + r.height * 0.08 && y <= r.bottom;
  }) || null;
}
// ---- The shelf: what the coins are saving for, a pale outline with a slot for
// each coin it costs. When the slots fill, it is delivered there and then and
// she puts it in its place herself.
const ITEM_ART = { machine: 'soft-serve-machine', mango: 'tub-mango', kesar: 'tub-kesar', rose: 'tub-rose', kulfi: 'kulfi' };
const isTub = (id) => id && id !== 'machine';
const PER_PLANK = 5;
function shelfBoard(item) {
  const back = node('span', 'scoop-shelf-back');
  const board = image(shopArt('saving-shelf'));
  board.className = 'scoop-shelf-board';
  back.append(board, item);
  return back;
}
function coinPlank() {
  const plank = node('span', 'scoop-plank');
  const wood = image(shopArt('coin-plank'));
  wood.className = 'scoop-plank-wood';
  plank.append(wood);
  for (let i = 0; i < PER_PLANK; i++) {
    const slot = image(shopArt('coin'));
    slot.className = 'scoop-slot';
    slot.style.setProperty('--i', String(i));
    plank.append(slot);
  }
  return plank;
}
/**
 * After the machine, the shelf hangs on the wall at the right, under the sign and
 * above the jar (upright: at the left, so it never hangs over the order). With more planks it is drawn narrower so it never reaches the jar
 * (on a short phone screen it stops shrinking and the jar stands in front of it).
 */
function placeShelf(game, shelf, planks) {
  const right = shelf.dataset.kind === 'tub';
  const s = game.scene.getBoundingClientRect();
  if (!right || !s.width) {
    shelf.style.removeProperty('width');
    shelf.style.removeProperty('left');
    shelf.style.removeProperty('top');
    return;
  }
  const at = shelfBox(s.width, s.height, planks);
  shelf.style.width = at.w + 'px';
  shelf.style.top = at.y + 'px';
  shelf.style.left = at.x + 'px';
}
function paintShelf(game) {
  const { visit, shelfEl: shelf, homeEl: home } = game;
  const delivering = game.phase === 'delivery';
  home.hidden = !visit.owned.includes('machine') || (delivering && nextItem(visit)?.id === 'machine');
  home.classList.toggle('is-empty', !!game.machine);
  const item = nextItem(visit);
  shelf.hidden = !item;
  if (!item) return;
  shelf.dataset.item = item.id;
  shelf.dataset.kind = isTub(item.id) ? 'tub' : 'machine';
  shelf.classList.toggle('is-ready', delivering);
  const art = shelf.querySelector('.scoop-shelf-item');
  if (art.dataset.id !== item.id) {
    art.src = shopArt(ITEM_ART[item.id]);
    art.dataset.id = item.id;
  }
  const slots = shelf.querySelector('.scoop-slots');
  const planks = Math.ceil(item.cost / PER_PLANK);
  while (slots.children.length < planks) slots.append(coinPlank());
  while (slots.children.length > planks) slots.lastElementChild.remove();
  placeShelf(game, shelf, planks);
  const filled = Math.max(0, Math.min(visit.bank, item.cost) - (game.slotsPending || 0));
  [...slots.querySelectorAll('.scoop-slot')].forEach((slot, i) => {
    slot.hidden = i >= item.cost;
    slot.classList.toggle('is-filled', i < filled);
  });
  shelf.setAttribute('aria-label', 'Saving for ' + item.name.toLowerCase() + ': ' + Math.min(visit.bank, item.cost) + ' of ' + item.cost + ' coins');
}
/** After counting: coin by coin from the counter into the shelf's empty slots. */
async function fillSlots(game, coins, alive) {
  const slots = [...game.shelfEl.querySelectorAll('.scoop-slot:not(.is-filled):not([hidden])')];
  const flying = coins.slice(0, slots.length);
  for (const [i, coin] of flying.entries()) {
    if (!alive()) return;
    const slot = slots[i];
    const ghost = image(shopArt('coin'));
    ghost.className = 'scoop-coin-flying';
    game.scene.append(ghost);
    coin.style.opacity = '0';
    await flight(ghost, inScene(game, centre(coin)), inScene(game, centre(slot)), { ms: calmMotion() ? 0 : 430, lift: 60, spin: 360 });
    ghost.remove();
    game.slotsPending = Math.max(0, (game.slotsPending || 0) - 1);
    slot.classList.add('is-filled', 'is-landing');
    sfx.play('shop_slot');
    await wait(calmMotion() ? 120 : 170);
  }
  return coins.slice(flying.length);
}
/** Its slots are full: the new tub (or the kulfi) arrives on the counter, and she puts it with the others. */
function startDelivery(game) {
  if (current !== game) return;
  game.phase = 'delivery';
  game.reopened = false;
  const run = (game.deliverRun = (game.deliverRun || 0) + 1);
  const alive = () => current === game && game.phase === 'delivery' && game.deliverRun === run;
  speech.cancel();
  render(game);
  sfx.play('shop_thunk');
  void (async () => {
    await Promise.race([say('arrive_' + nextItem(game.visit).id), wait(2200)]);
    if (!alive()) return;
    await wait(250);
    if (!alive()) return;
    sayWhere(game);
    for (let n = 0; ; n++) {
      await wait([9000, 11000][n] ?? 30000);
      if (!alive()) return;
      if (document.hidden || session.isBreakLocked()) continue;
      const box = game.scene.querySelector('.scoop-delivered');
      box?.classList.remove('is-nudged');
      void box?.offsetWidth;
      box?.classList.add('is-nudged');
      if (n < 2) sayWhere(game);
      if (n > 0 && !document.querySelector('.scoop-carry')) showMove(game, [box, game.scene.querySelector('.scoop-tub-place') || game.shelfEl.querySelector('.scoop-shelf-item')]);
    }
  })();
}
/** "Put it with the others!", never twice within a few seconds. */
function sayWhere(game) {
  const now = performance.now();
  if (now - (game.whereSaidAt || -1e9) < 4500) return;
  game.whereSaidAt = now;
  guide(game, 'with_others');
}
function paintDelivered(game) {
  const item = nextItem(game.visit);
  const box = node('div', 'scoop-delivered');
  box.dataset.kind = isTub(item?.id) ? 'tub' : 'machine';
  box.setAttribute('role', 'button');
  box.tabIndex = 0;
  box.setAttribute('aria-label', !isTub(item?.id) ? 'Put the soft-serve machine on the shelf' : item.id === 'kulfi' ? 'Put the kulfi with the cone and the cup' : 'Put the ' + LABELS[item.id] + ' tub with the others');
  box.dataset.item = item?.id || '';
  box.append(image(shopArt(ITEM_ART[item?.id] || 'soft-serve-machine')));
  // A new tub (or the kulfi) goes with the others: the cabinet is out as it stands,
  // with an empty place at the end of the row where it will be from now on.
  if (isTub(item?.id)) game.scene.append(waitingCabinet(game, item.id));
  box.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), placeItem(game, box)));
  return box;
}
/**
 * The cabinet as she will see it next, not to be touched yet: with one empty place
 * glowing at the end of the row while the new tub (or the kulfi) waits.
 */
function waitingCabinet(game, id) {
  const cabinet = node('div', 'scoop-cabinet is-waiting');
  cabinet.setAttribute('aria-hidden', 'true');
  const kulfi = !TUBS.includes(id);
  const ids = (kulfi ? basesNow(game) : flavorsFor(game.state.served, game.visit.owned)).filter((one) => one !== id);
  const group = node('div', 'scoop-options');
  group.dataset.bases = String(kulfi);
  group.dataset.count = ids.length + 1;
  for (const one of ids) {
    const pot = node('span', 'scoop-pot');
    pot.append(image(shopArt(kulfi ? one : 'tub-' + one)));
    group.append(pot);
  }
  const place = node('span', 'scoop-pot scoop-tub-place');
  place.dataset.item = id;
  group.append(place);
  cabinet.append(group);
  return cabinet;
}
/** It glides into its empty place and lands with a thunk. Then she tries it. */
async function placeItem(game, box) {
  if (game.phase !== 'delivery' || game.placing || current !== game) return;
  game.placing = true;
  const target = (game.scene.querySelector('.scoop-tub-place') || game.shelfEl.querySelector('.scoop-shelf-item')).getBoundingClientRect();
  const from = box.getBoundingClientRect();
  if (!calmMotion() && box.animate) {
    const dx = target.left + target.width / 2 - (from.left + from.width / 2);
    const dy = target.top + target.height / 2 - (from.top + from.height / 2);
    const scale = target.height / from.height;
    // Scaled about its middle, so it lands centred in its place (it stands on its foot otherwise).
    const now = getComputedStyle(box).transform;
    box.style.transformOrigin = '50% 50%';
    await box.animate(
      [{ transform: now === 'none' ? 'none' : now }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 60}px) scale(${(1 + scale) / 2})`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(${scale})` }],
      { duration: 620, easing: 'cubic-bezier(0.4, 0, 0.3, 1)', fill: 'forwards' },
    ).finished.catch(() => {});
  }
  game.placing = false;
  if (current !== game || game.phase !== 'delivery') return;
  sfx.play('shop_thunk');
  ownIt(game);
  box.remove();
  // In its place with the others: the empty place now holds it, until the shop opens.
  const place = game.scene.querySelector('.scoop-tub-place');
  if (place) {
    place.className = 'scoop-pot is-new';
    place.append(image(shopArt(ITEM_ART[place.dataset.item])));
  }
  paintShelf(game);
  game.homeEl.classList.add('is-landing');
  setTimeout(() => game.homeEl.classList.remove('is-landing'), 500);
  // The sign turns after the thunk, not on top of it.
  await wait(calmMotion() ? 0 : 380);
  if (current !== game || game.phase !== 'delivery') return;
  makeMine(game, game.visit.newest?.id);
}
/** Her finger on the new tub: carry it to its place, or tap it. */
function deliveryInteractions(game) {
  let held = null;
  game.scene.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || game.phase !== 'delivery' || game.placing || current !== game) return;
    const box = game.scene.querySelector('.scoop-delivered');
    if (!box) return;
    e.preventDefault();
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, box, onIt: !!e.target.closest('.scoop-delivered'), moved: 0 };
    sfx.play('shop_pick');
    if (e.isTrusted) try { game.scene.setPointerCapture(e.pointerId); } catch { /* fine */ }
  });
  game.scene.addEventListener('pointermove', (e) => {
    if (!held || e.pointerId !== held.id || !held.onIt) return;
    held.moved = Math.hypot(e.clientX - held.x, e.clientY - held.y);
    held.box.style.translate = `${e.clientX - held.x}px ${e.clientY - held.y}px`;
  });
  const up = (e) => {
    if (!held || e.pointerId !== held.id) return;
    const h = held;
    held = null;
    if (game.phase !== 'delivery') return;
    const goal = (game.scene.querySelector('.scoop-tub-place') || game.shelfEl).getBoundingClientRect();
    const near = Math.hypot(e.clientX - (goal.left + goal.width / 2), e.clientY - (goal.top + goal.height / 2)) < Math.max(260, goal.width * 1.4);
    if (h.moved > 12 && (near || (game.deliveryMisses || 0) >= 1)) return void placeItem(game, h.box);
    if (h.moved > 12) {
      // Not quite there: it slides back, and next time anywhere counts.
      game.deliveryMisses = (game.deliveryMisses || 0) + 1;
      sfx.play('shop_roll');
      h.box.animate?.([{ translate: h.box.style.translate || '0 0' }, { translate: '0 0' }], { duration: 320, easing: 'ease-out' });
      h.box.style.translate = '';
      return;
    }
    // A tap puts it there.
    h.box.style.translate = '';
    void placeItem(game, h.box);
  };
  game.scene.addEventListener('pointerup', up);
  game.scene.addEventListener('pointercancel', up);
}
// ---- The soft-serve machine. She picks a flavour; the machine comes down off its
// shelf with her cone or cup under the nozzle. Holding anywhere on it pulls the
// lever: the swirl grows coil by coil with a rising hum, and each coil is
// counted aloud. Letting go stops it (a coil more than two-thirds poured
// finishes). Held past three, a fourth coil wobbles on top and plops off,
// which is funny and costs nothing. Too few: she holds again.
const POUR_SECONDS = 1.05; // per coil: time for "One." to finish before "Two."
const workArea = (game) => game.scene.querySelector('.scoop-machine') || game.scene.querySelector('.scoop-plate');
const workStack = (game) => workArea(game)?.querySelector('.scoop-stack') || null;
function openMachine(game, flavor, tries = 0) {
  // A quick finger touches a swirl while the cone is still landing: it counts as soon as it has.
  if (current === game && game.busy && tries < 12) return void setTimeout(() => openMachine(game, flavor, tries + 1), 80);
  if (current !== game || game.busy || game.presenting || game.state.last || game.phase || game.pour) return;
  const dish = game.state.dish;
  if (!BASES.includes(dish.base) || dish.scoops.length) return;
  if (game.machine === flavor) return;
  // Another flavour: what was poured goes back, and the new flavour starts fresh.
  if (dish.swirl && dish.swirl.flavor !== flavor) {
    const { swirl, ...rest } = dish;
    game.state.dish = { ...rest, topping: '' };
    void persist(game).catch(() => retrySave(game, () => persist(game)));
  }
  const arriving = !game.machine;
  game.machine = flavor;
  game.machineArrives = arriving;
  sfx.play(arriving ? 'shop_thunk' : 'tap');
  render(game, true);
  if (!game.introduced.has('lever')) {
    game.introduced.add('lever');
    // Said once the guide has finished whatever she was saying, never over it.
    const lever = (tries) => {
      if (current !== game || !game.machine || game.state.dish.swirl || game.pour) return;
      if (speech.isSpeaking?.() && tries < 8) return void setTimeout(() => lever(tries + 1), 400);
      game.leverSaid = performance.now();
      guide(game, 'lever');
    };
    setTimeout(() => lever(0), arriving ? 650 : 200);
  }
}
function paintMachine(game, work) {
  const m = node('div', 'scoop-machine');
  m.tabIndex = 0;
  m.setAttribute('role', 'button');
  m.setAttribute('aria-label', 'Hold the lever to pour ' + game.machine + ' soft serve');
  if (game.machineArrives && !calmMotion()) m.classList.add('is-arriving');
  game.machineArrives = false;
  const up = image(shopArt('soft-serve-machine'));
  up.className = 'scoop-machine-img';
  const pulled = image(shopArt('soft-serve-machine-pull'));
  pulled.className = 'scoop-machine-img scoop-machine-pulled';
  const dish = node('div', 'scoop-machine-dish');
  dish.append(work);
  const lever = node('span', 'scoop-machine-lever');
  m.append(up, pulled, dish, lever);
  m.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    startPour(game, m, e.pointerId);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) m.addEventListener(type, () => endPour(game));
  m.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      startPour(game, m, null);
    }
  });
  m.addEventListener('keyup', (e) => (e.key === ' ' || e.key === 'Enter') && endPour(game));
  return m;
}
function startPour(game, machine, pointerId) {
  if (current !== game || game.busy || game.presenting || game.state.last || game.pour || !game.machine) return;
  const dish = game.state.dish, flavor = game.machine;
  if (!BASES.includes(dish.base) || dish.scoops.length) return;
  const from = dish.swirl?.flavor === flavor ? dish.swirl.coils : 0;
  if (pointerId != null) try { machine.setPointerCapture(pointerId); } catch { /* fine */ }
  machine.classList.add('is-pouring');
  machine.querySelector('.scoop-machine-lever')?.classList.remove('scoop-hint');
  sfx.play('shop_lever');
  sfx.startHum?.(from / MAX_POUR);
  const stack = machine.querySelector('.scoop-stack');
  const pour = (game.pour = { p: from, from, counted: from, flavor, at: performance.now(), stack, machine, extra: null, raf: 0 });
  const tick = (now) => {
    if (game.pour !== pour || current !== game) return;
    pour.p += Math.min(0.1, (now - pour.at) / 1000) / POUR_SECONDS;
    pour.at = now;
    if (pour.p >= pour.counted + 1 && pour.counted < MAX_POUR) {
      pour.counted++;
      coilDone(game, pour, pour.counted);
    }
    if (pour.p > MAX_POUR) overPour(game, pour);
    showPour(pour);
    sfx.humLevel?.(Math.min(1, pour.p / MAX_POUR));
    pour.raf = requestAnimationFrame(tick);
  };
  pour.raf = requestAnimationFrame(tick);
}
const MAX_POUR = 3;
/** The growing swirl: coil k's painting, stretched up from the height of k - 1 to its own. */
function showPour(pour) {
  const p = Math.min(MAX_POUR, pour.p);
  if (p <= 0.01) return;
  const k = Math.min(MAX_POUR, Math.max(1, Math.ceil(p - 1e-6)));
  let img = pour.stack.querySelector('.scoop-swirl');
  if (!img) {
    img = swirlPart(pour.flavor, k);
    const top = pour.stack.querySelector('.scoop-top');
    pour.stack.insertBefore(img, top);
  }
  if (img.dataset.k !== String(k)) {
    img.src = swirlArt(pour.flavor, k);
    img.style.height = SWIRL_H[k] + '%';
    img.dataset.k = String(k);
  }
  const shown = SWIRL_H[k - 1] + (SWIRL_H[k] - SWIRL_H[k - 1]) * (p - (k - 1));
  img.style.transform = `translateX(-50%) scaleY(${(shown / SWIRL_H[k]).toFixed(3)})`;
  pour.stack.style.setProperty('--swirl-h', shown.toFixed(2) + '%');
  pour.stack.dataset.coils = String(k);
}
/** A coil is done: a soft plop and its number. */
function coilDone(game, pour, n) {
  sfx.play('shop_coil');
  void speech.say('digit_' + n);
  const img = pour.stack.querySelector('.scoop-swirl');
  img?.classList.remove('is-coiled');
  void img?.offsetWidth;
  img?.classList.add('is-coiled');
}
/** Held past three: a fourth coil grows on top, wobbles, and plops off onto the counter. */
function overPour(game, pour) {
  const over = pour.p - MAX_POUR;
  const swirl = pour.stack.querySelector('.scoop-swirl');
  swirl?.classList.add('is-wobbly');
  if (!pour.extra) {
    pour.extra = image(swirlArt(pour.flavor, 1));
    pour.extra.className = 'scoop-swirl-extra';
    pour.stack.append(pour.extra);
  }
  pour.extra.style.transform = `translateX(-50%) scale(${Math.min(1, over / 0.45).toFixed(3)})`;
  if (over < 0.5) return;
  // Plop! It tumbles off the side and is gone; the swirl stays at three.
  const extra = pour.extra;
  pour.extra = null;
  pour.p = MAX_POUR;
  swirl?.classList.remove('is-wobbly');
  if (mine(game)) { ontoHerHead(game, swirlArt(pour.flavor, 1), centre(extra)); return extra.remove(); }
  sfx.play('shop_coilplop');
  if (calmMotion() || !extra.animate) return extra.remove();
  extra.animate(
    [
      { transform: 'translateX(-50%) rotate(0deg)', opacity: 1 },
      { transform: 'translateX(10%) translateY(-20%) rotate(40deg)', opacity: 1, offset: 0.3 },
      { transform: 'translateX(140%) translateY(260%) rotate(150deg)', opacity: 0 },
    ],
    { duration: 650, easing: 'cubic-bezier(0.4, 0, 0.8, 0.6)' },
  ).finished.catch(() => {}).then(() => extra.remove());
}
function endPour(game) {
  const pour = game.pour;
  if (!pour) return;
  game.pour = null;
  cancelAnimationFrame(pour.raf);
  sfx.stopHum?.();
  pour.machine.classList.remove('is-pouring');
  pour.extra?.remove();
  if (current !== game) return;
  const dish = game.state.dish;
  // Let go: the coil she is two-thirds into finishes. A quick tap is one turn.
  const quick = pour.p - pour.from < 0.65, coils = Math.max(pour.from, Math.min(MAX_POUR, quick ? pour.from + 1 : Math.floor(Math.min(MAX_POUR, pour.p) + 0.35)));
  if (quick && pour.from >= MAX_POUR) {
    const top = pour.stack.querySelector('.scoop-swirl'), at = top && centre(top);
    render(game, true);
    return void (mine(game) ? ontoHerHead(game, swirlArt(pour.flavor, 1), at) : nod(game));
  }
  if (coils === pour.from) {
    render(game, true);
    if (!coils) {
      const lever = game.scene.querySelector('.scoop-machine-lever');
      lever?.classList.add('scoop-hint');
      if (performance.now() - (game.leverSaid || 0) > 6000) {
        game.leverSaid = performance.now();
        guide(game, 'lever');
      }
    }
    return;
  }
  if (coils > pour.counted) {
    sfx.play('shop_coil');
    void speech.say('digit_' + coils);
  }
  let next = dish;
  for (let i = pour.from; i < coils; i++) next = changeDish(next, 'pour:' + pour.flavor, orderNow(game), game.state.served, game.winter);
  game.state.dish = next;
  void persist(game).catch(() => retrySave(game, () => persist(game)));
  game.landed = '.scoop-swirl';
  render(game, true);
}
// ---- Her hands: a scoop is dragged out of its tub on the scooper, a topping is
// carried and dropped, the sprinkles are shaken from the shaker. A plain tap on a
// tub hops the scoop toward the dish and back (showing the way); after two of
// those in one order a tap places it, so she is never stuck. A drag let go far
// from the dish rolls back to its tub; each miss in an order makes the dish's
// catch bigger, and after two any drag out of the tub lands.
const SCOOPER_BOWL = { x: 0.26, y: 0.22 };
function kindOf(id) {
  if (BASES.includes(id) || solo(id)) return 'base';
  if (id === 'sprinkles') return 'shaker';
  if (id === 'sauce') return 'sauce';
  if (TOPPINGS.includes(id)) return 'topping';
  return 'scoop';
}
/** Where on screen the next scoop (or the topping) will sit on her dish. */
function landingPoint(game, kind, id = '') {
  const stack = workStack(game);
  if (!stack) return null;
  const r = stack.getBoundingClientRect(), dish = game.state.dish;
  if (dish.swirl && kind !== 'scoop') {
    const swirl = stack.querySelector('.scoop-swirl')?.getBoundingClientRect();
    if (swirl) return { x: swirl.left + swirl.width / 2, y: swirl.top + swirl.height * 0.15 };
  }
  const first = { cup: 0.21, cocoa: 0.36, kulfi: 0.5 }[dish.base] ?? 0.33;
  const at = kind === 'scoop' && id ? scoopPlace(game, id) : -1;
  const gap = at >= 0 && at < dish.scoops.length ? at : openPlace(dish.scoops, orderNow(game).scoops, game.gap) ?? dish.scoops.length;
  const up = kind === 'scoop' ? first + gap * 0.13 + 0.12 : first + dish.scoops.length * 0.13 + 0.14;
  return { x: r.left + r.width / 2, y: r.bottom - up * r.height };
}
/** The dish's catch: generous, bigger after each miss this order, and after two misses anywhere off the cabinet. */
/** Where the dish and the cabinet are, read once when a drag starts (not on every move). */
function catchRects(game) {
  const plate = workArea(game);
  return plate ? { plate: plate.getBoundingClientRect(), cab: game.scene.querySelector('.scoop-cabinet')?.getBoundingClientRect() || null } : null;
}
function inCatch(game, x, y, from, rects = catchRects(game)) {
  if (!rects) return false;
  const misses = game.misses || 0;
  if (misses >= 2) return Math.hypot(x - from.x, y - from.y) > 70;
  const r = rects.plate;
  if (misses === 1) {
    const cab = rects.cab;
    return x > (cab ? cab.right : r.left - r.width) - 10 && y > r.top - r.height * 0.9;
  }
  return x > r.left - r.width * 0.45 && x < r.right + r.width * 0.45 && y > r.top - r.height * 0.75 && y < r.bottom + r.height * 0.25;
}
function carryFor(game, id, kind) {
  const carry = node('span', 'scoop-carry');
  carry.dataset.kind = kind;
  if (kind === 'scoop') {
    const tool = image(shopArt('scooper'));
    tool.className = 'scoop-carry-tool';
    carry.append(tool);
  }
  const item = image(shopArt(kind === 'shaker' ? 'shaker' : kind === 'sauce' ? 'sauce-bottle' : id));
  item.className = 'scoop-carry-item';
  carry.append(item);
  if (kind === 'sauce') { const pressed = image(shopArt('sauce-bottle-squeeze')); pressed.className = 'scoop-carry-pressed'; carry.append(pressed); }
  carry.ownerScene = game.scene;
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
// Let two scoops move at once, but land in the order they were picked.
function placing(game, carry, action) {
  const prior = game.pendingDrop, served = game.state.served;
  const valid = () => current === game && !game.state.last && game.state.served === served;
  const here = game.pendingDrop = action(prior, valid).finally(() => {
    carry.remove();
    if (game.pendingDrop !== here) return;
    game.pendingDrop = null;
    const handoff = game.offerAfter; game.offerAfter = null;
    if (!handoff || !valid() || handoff.served !== served) return;
    if (!readyDish(game.state.dish)) return notYet(game);
    void serve(game, handoff.rung, handoff.offeredFrom);
  });
}
function finishTopping(game, carry, action) {
  placing(game, carry, async (prior, valid) => {
    if (prior) await prior;
    if (valid()) await action();
  });
}
function land(game, carry, id, kind, curl = false) {
  const size = game.rolled;
  placing(game, carry, async (prior, valid) => {
    if (curl) await curlUp(carry);
    if (!valid()) return;
    const to = landingPoint(game, kind, id);
    const far = to && Math.hypot(to.x - parseFloat(carry.style.left), to.y - parseFloat(carry.style.top)) > 200;
    if (to) await glide(carry, to, { ms: far ? 330 : 170, lift: far ? 70 : 12 });
    if (prior) await prior;
    if (!valid()) return;
    game.misses = 0; game.rolled = size;
    select(game, id);
  });
}
/** A tap on a tub: the scooper curls one up before it goes. */
async function curlUp(carry) {
  const item = carry.querySelector('.scoop-carry-item'), tool = carry.querySelector('.scoop-carry-tool');
  if (calmMotion() || !item?.animate) return;
  tool?.animate([{ rotate: '-34deg', translate: '-14% 6%' }, { rotate: '16deg', translate: '10% 0' }, { rotate: '0deg', translate: '0 0' }], { duration: 300, easing: 'ease-in-out' });
  await item.animate([{ scale: .2, rotate: '-120deg' }, { scale: 1.12, rotate: '10deg', offset: .8 }, { scale: 1, rotate: '0deg' }], { duration: 300, easing: 'ease-out' }).finished.catch(() => {});
}
/** How big the scoop under her finger is: it fills on its way, and rubbing in the tub makes it a giant. */
const rolledSize = (drag) => Math.round((0.5 + 0.5 * Math.min(1, drag.moved / 130) + 0.32 * Math.min(1, drag.rub / 480)) * 100) / 100;
/** The bottle over her dish: a line of sauce follows her finger, and stays where she drew it. */
function squeeze(game, drag, x, y, begin = false) {
  const stack = workStack(game), rect = stack?.getBoundingClientRect(); if (!rect?.width) return;
  if (game.state.dish.topping !== 'sauce') {
    const under = game.state.dish.topping && orderNow(game).mine;
    const next = changeDish(game.state.dish, 'sauce', orderNow(game), game.state.served, game.winter); if (next === game.state.dish) return;
    game.state.dish = next; game.sauce = []; game.stale = true;
    void persist(game).catch(() => retrySave(game, () => persist(game)));
    if (under) stack.querySelector('.scoop-top').className = 'scoop-also'; else stack.querySelector('.scoop-top')?.remove();
  }
  game.sauce ||= []; stack.style.setProperty('--layers', String(game.state.dish.scoops.length));
  const p = pointOn(rect, x, y); if (begin || !drag.line) game.sauce.push((drag.line = [p])); else { const q = drag.line.at(-1); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < STEP) return; drag.line.push(p); }
  const now = performance.now(); if (now - (game.squished || 0) > 420) { game.squished = now; sfx.play('sticky'); }
  if (!game.saucing) game.saucing = requestAnimationFrame(() => { game.saucing = 0; if (current === game) paintSauce(workStack(game), game.sauce); });
}
/** After a tap, or if she only holds it there: the bottle goes to and fro over the top scoop by itself. */
async function pourOver(game, carry, home) {
  const rect = workStack(game)?.getBoundingClientRect(); if (!rect) return void carry.remove();
  const to = landingPoint(game, 'shaker'), top = (rect.bottom - to.y) / rect.height - .03, road = zigzag(top), at = (p) => [rect.left + p[0] * rect.width, rect.bottom - p[1] * rect.height], drag = {};
  const [x0, y0] = at(road[0]); await glide(carry, { x: x0, y: y0 }, { ms: 340, lift: 60 }); carry.classList.add('is-squeezing');
  for (const p of road) { if (current !== game || !carry.isConnected) return; const [x, y] = at(p); place(carry, x, y); squeeze(game, drag, x, y); await wait(calmMotion() ? 4 : 22); }
  carry.classList.remove('is-squeezing'); settleSprinkles(game); introduceBell(game); await glide(carry, home, { ms: 320, lift: 40, shrink: 0.4 }); carry.remove();
}
/** Put right with the last thing she did: the bell says so. */
function introduceBell(game) { if (current === game && fixing(game) && exactDish(game.state.dish, orderNow(game))) { sfx.play('market_fix'); game.scene.querySelector('.scoop-bell')?.classList.add('scoop-hint'); } }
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
// Carry the dish she actually made. A missed hand-off is never a wrong
// order. Aiming toward the guest again gives a little extra room for a lift
// just short of their hands. Neither the recipe nor her memory score changes.
function liftPlate(game, plate, e) {
  const guest = game.scene.querySelector('.scoop-guest');
  const stack = plate.querySelector('.scoop-stack');
  if (!guest || !stack || !game.state.dish.base) return null;
  const face = guest.querySelector('img');
  const who = game.scene.dataset.customer;
  const reaching = ['mama','daddy'].includes(who) ? guestArt(who, 'catching') : '';
  const rect = guest.getBoundingClientRect();
  const original = face.getAttribute('src');
  const order = game.state.dish;
  const hand = {
    id: e.pointerId, plate: true, moved: 0, last: { x: e.clientX, y: e.clientY },
    x: e.clientX, y: e.clientY, held: false, near: false,
  };
  const reach = (on) => {
    if (hand.near === on) return;
    hand.near = on;
    guest.classList.toggle('is-reaching', on);
    if (reaching) face.src = on ? reaching : original;
  };
  const padding = Math.min(52, rect.height * (game.offers ? .22 : .065));
  function move(x, y) {
    const dx = x - hand.x, dy = y - hand.y;
    if (!hand.held && Math.hypot(dx, dy) < 9) return;
    if (!hand.held) {
      hand.held = true;
      stack.getAnimations?.().forEach(anim => anim.cancel());
      stack.style.transformOrigin = 'center bottom';
    }
    const far = Math.min(1, Math.max(0, -dy / rect.height));
    stack.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + (1 - far * .24) + ')';
    reach(!!readyDish(order) && dy < -12 && x >= rect.left - padding && x <= rect.right + padding &&
      y >= rect.top - padding && y <= rect.bottom + padding);
  }
  function release(e) {
    const valid = current === game && stack.isConnected && order === game.state.dish && !game.busy && !game.presenting;
    if (valid && e) move(e.clientX, e.clientY);
    const target = valid && e && document.elementFromPoint(e.clientX, e.clientY);
    const over = hand.near || target?.closest?.('.scoop-guest,.scoop-bell,.scoop-ticket');
    const from = stack.style.transform;
    reach(false);
    if (!valid) return;
    if (!hand.held) {
      if (e) {
        const part = partAt(game.scene, e.clientX, e.clientY);
        if (part) takeOff(game, part);
      }
      return;
    }
    if (e && over && (game.pendingDrop || readyDish(order))) return void serve(game, false, from);
    stack.style.transform = '';
    if (!e) return;
    if (readyDish(order)) game.offers++;
    if (!calmMotion()) stack.animate?.([{ transform: from }, { transform: 'none' }],
      { duration: 320, easing: 'cubic-bezier(.24,.7,.34,1)' });
    sfx.play('place');
  }
  return Object.assign(hand, { move, release });
}
/** Between two tubs, or on the edge of the tray: the nearest one is meant. */
function nearestPot(e) {
  const pots = [...(e.target.closest('.scoop-options:not([data-bases="true"]), .scoop-toppings')?.querySelectorAll('.scoop-pot') || [])], far = (el) => { const c = centre(el); return Math.hypot(c.x - e.clientX, c.y - e.clientY); };
  return pots.sort((a, b) => far(a) - far(b))[0] || null;
}
const carryItem = (drag) => drag.carry.querySelector('.scoop-carry-item');
function handsInteractions(game) {
  const scene = game.scene;
  let drag = null, swallowUntil = 0;
  const clear = () => {
    if (drag?.plate) drag.release(null);
    drag?.carry?.remove();
    drag?.ghost?.remove();
    scene.querySelector('.is-target')?.classList.remove('is-target');
    drag = null;
  };
  const target = (on) => workArea(game)?.classList.toggle('is-target', on);
  scene.addEventListener('pointerdown', (e) => {
    swallowUntil = 0; // a new touch is a new wish, however soon
    if (e.button !== 0 || drag || game.busy || game.presenting || game.state.last || game.phase || game.pour) return;
    if (e.target.closest('.scoop-recipe, .scoop-ticket, .scoop-guest')) return;
    const pot = e.target.closest('[data-ingredient]') || nearestPot(e);
    const plate = !pot && e.target.closest('.scoop-plate');
    if (pot?.disabled) {
      // Full (or not for now): it shakes its head with a tock, so the tap is answered.
      pot.classList.remove('is-full-nudge');
      void pot.offsetWidth;
      pot.classList.add('is-full-nudge');
      sfx.play('tap');
      return;
    }
    if (!pot && !plate) return;
    game.pointerAt = performance.now();
    if (plate) {
      drag = liftPlate(game, plate, e);
      if (drag && e.isTrusted) try { scene.setPointerCapture(e.pointerId); } catch { /* already lifted */ }
      return;
    }
    const id = pot.dataset.ingredient, kind = kindOf(id);
    const home = centre(pot);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), ingredient: id, kind, home, moved: 0, last: { x: e.clientX, y: e.clientY }, rects: catchRects(game), over: false, rub: 0 };
    if (e.isTrusted) try { scene.setPointerCapture(e.pointerId); } catch { /* already lifted */ }
    if (kind === 'base') return;
    // It comes up under her finger at once: the scoop curls up on the scooper with a scrape.
    drag.carry = carryFor(game, id, kind);
    place(drag.carry, e.clientX, e.clientY);
    drag.carry.classList.add('is-lifting');
    sfx.play(kind === 'scoop' ? 'shop_scrape' : kind === 'shaker' ? 'shop_rattle' : 'shop_pick');
    if (kind === 'scoop') { drag.pot = pot.getBoundingClientRect(); carryItem(drag).style.scale = '.5'; }
  });
  scene.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.plate) return drag.move(e.clientX, e.clientY);
    const dx = e.clientX - drag.last.x, dy = e.clientY - drag.last.y;
    drag.moved += Math.hypot(dx, dy);
    if (drag.kind === 'base') {
      // A cone or cup carried as a picture.
      if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
        drag.ghost = node('span', 'scoop-drag-ingredient');
        drag.ghost.append(image(shopArt(drag.ingredient)));
        drag.ghost.classList.add('scoop-flying');
        document.body.append(drag.ghost);
      }
      if (drag.ghost) place(drag.ghost, e.clientX, e.clientY);
    } else {
      place(drag.carry, e.clientX, e.clientY);
      if (drag.kind === 'scoop') {
        const p = drag.pot, step = Math.hypot(dx, dy), was = drag.rub;
        if (e.clientX > p.left && e.clientX < p.right && e.clientY > p.top - 20 && e.clientY < p.bottom + 20) drag.rub += step;
        if (Math.floor(drag.rub / 120) > Math.floor(was / 120)) sfx.play('shop_scrape');
        carryItem(drag).style.scale = String(rolledSize(drag));
      }
      const over = inCatch(game, e.clientX, e.clientY, drag.home, drag.rects);
      if (over !== drag.over) target((drag.over = over));
      if (drag.kind === 'sauce') { drag.carry.classList.toggle('is-squeezing', over); if (over) squeeze(game, drag, e.clientX, e.clientY); else drag.line = null; }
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
    // Whatever her finger did is handled here: the click that follows must not
    // press a button that has just appeared under it (the counter re-renders).
    swallowUntil = performance.now() + 450;
    if (d.plate) return d.release(e);
    if (d.kind === 'base') {
      d.ghost?.remove();
      if (tapped || inCatch(game, e.clientX, e.clientY, d.home)) select(game, d.ingredient);
      return;
    }
    const { carry, ingredient: id, kind, home } = d;
    carry.classList.remove('is-lifting');
    if (tapped) {
      // A plain tap: the first two in an order show the way; after that a tap places it.
      // In the new Valley a tap is enough from the first one: sliding is nicer, never required.
      if ((game.taps || 0) < 2 && !game.extra) {
        game.taps = (game.taps || 0) + 1;
        void hop(game, carry, home);
        // Once a visit, the guide says what the hop is showing.
        if (!game.introduced.has('slide')) {
          game.introduced.add('slide');
          const base = game.state.dish.base;
          setTimeout(() => guide(game, base === 'cone' ? 'slide_cone' : base === 'cup' ? 'slide_cup' : 'slide'), 420);
        }
      } else if (kind === 'shaker') finishTopping(game, carry, () => shakeOver(game, carry, home));
      else if (kind === 'sauce') finishTopping(game, carry, () => pourOver(game, carry, home));
      else { game.rolled = 1; land(game, carry, id, kind, true); }
      return;
    }
    if (kind === 'sauce') {
      carry.classList.remove('is-squeezing');
      // A drop of it is not much of a line: the bottle does the rest.
      if (game.state.dish.topping === 'sauce' && lengthOf(game.sauce || []) > ENOUGH) { settleSprinkles(game); introduceBell(game); void glide(carry, home, { ms: 340, lift: 40, shrink: 0.4 }).then(() => carry.remove()); }
      else if (d.line || inCatch(game, e.clientX, e.clientY, home)) finishTopping(game, carry, () => pourOver(game, carry, home));
      else { game.misses = (game.misses || 0) + 1; void rollBack(carry, home); }
      return;
    }
    if (kind === 'shaker') {
      if (d.shakes) {
        settleSprinkles(game);
        game.misses = 0;
        void glide(carry, home, { ms: 340, lift: 40, shrink: 0.4 }).then(() => carry.remove());
      } else if (inCatch(game, e.clientX, e.clientY, home)) finishTopping(game, carry, () => shakeOver(game, carry, home, 2));
      else {
        game.misses = (game.misses || 0) + 1;
        void rollBack(carry, home);
      }
      return;
    }
    if (inCatch(game, e.clientX, e.clientY, home)) { if (kind === 'scoop') game.rolled = rolledSize(d); void land(game, carry, id, kind); }
    else {
      game.misses = (game.misses || 0) + 1;
      void rollBack(carry, home);
    }
  });
  scene.addEventListener('click', (e) => {
    if (performance.now() < swallowUntil) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  const cancelDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.plate) return d.release(null);
    target(false);
    d.ghost?.remove();
    if (d.kind === 'shaker' || d.kind === 'sauce') settleSprinkles(game);
    if (d.carry) void rollBack(d.carry, d.home);
  };
  scene.addEventListener('pointercancel', cancelDrag);
  scene.addEventListener('lostpointercapture', cancelDrag);
  game.clearDrag = clear;
}
export async function mount(host, params = {}) {
  const styled = loadStyles();
  const game = {
    host,
    scene: node('div', 'scoop-scene'),
    winter: christmasActive(settings.get()),
    busy: false,
    peeks: 0,
    introduced: new Set(),
    sizes: [],
    sauce: null,
    biggest: 0,
  };
  current = game;
  host.classList.add('ice-cream-shop');
  mountControls(game);
  const backdrop = game.winter ? christmasArt('shop-counter') : snowySeason() ? 'assets/art/final/winter/shop.webp' : shopArt('counter');
  game.scene.style.backgroundImage = 'url("' + backdrop + '")';
  await writes.catch(() => {});
  const raw = await db.getStrict('kv', SHOP_KEY);
  const rawMemory = await db.getStrict('kv', MEMORY_KEY);
  const rawVisit = await db.getStrict('kv', VISIT_KEY);
  const rawFavs = await db.getStrict('kv', FAVORITES_KEY);
  if (current !== game) return;
  game.favs = cleanFavorites(rawFavs);
  // The three new kinds of customer belong to the new Valley; from the old map the shop is as it was.
  game.extra = nextHomeOn() ? await loadExtra() : null;
  if (current !== game) return;
  game.state = restoredShop(raw, game.winter);
  game.memory = restoredMemory(rawMemory, game.state.served, session.today(), Date.now());
  game.visit = restoredVisit(rawVisit, game.state.served, easyTonight(game.memory, session.today()), !!game.state.last);
  // Somebody at a party asked for this one: it stands at the counter now, whatever was going on.
  game.errand = await openErrand(params || {}, { served: game.state.served, winter: game.winter });
  if (current !== game) return;
  if (game.errand) {
    const { order, dish } = game.errand;
    game.state = { ...game.state, dish: structuredClone(dish), last: null };
    game.memory = { ...game.memory, current: { served: game.state.served, order, peeks: 0, paused: false, returned: false, wrong: 0 } };
  }
  // The counter is shown once its stylesheet and first paintings are in (at most 1.5 s),
  // never as a bare room or one giant unstyled face.
  const guest = game.errand?.who || game.state.last?.guest || guestFor(game.state.served, game.winter);
  await Promise.race([
    Promise.all([styled, preload([backdrop, guestArt(guest, game.state.last ? 'tasting' : 'ordering'), shopArt('bell'), shopArt('tip-jar'), shopArt('saving-shelf'), shopArt('coin-plank'), shopArt('sign-open')])]),
    wait(1500),
  ]);
  if (current !== game) return;
  host.prepend(game.scene);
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
  const closing = !game.errand && lineDone(game.visit, game.state.served);
  // Its slots filled before she left: the delivery is waiting for her.
  const delivering = !game.errand && !closing && itemDue(game.visit);
  if (!game.state.last && !closing && !delivering) {
    beginOrder(game, true);
    void persist(game).catch(() => retrySave(game, () => persist(game)));
  } else if (!rawVisit) void persist(game).catch(() => {});
  if (!game.state.last && !closing && !delivering) sfx.play(sfx.familyCue(orderNow(game).guest,'door'));
  handsInteractions(game);
  deliveryInteractions(game);
  // The shelf on the right wall is sized to the counter: turning the iPad re-hangs it.
  game.resized = globalThis.ResizeObserver ? new ResizeObserver(() => { if (current !== game || !game.visit) return; paintShelf(game); const row = game.scene.querySelector('.scoop-count-row'); if (row) placeCoins(game, row); }) : null;
  game.resized?.observe(game.scene);
  game.hand = new ShowingHand(game.scene, { calm: calmMotion });
  game.patience = new Patience(8000, 11000);
  let was = performance.now(), stop = null;
  const calmDown = () => { stop?.(); stop = null; game.hand.hide(); };
  // Her hand, or a key, and whatever was being shown is gone.
  game.onTouch = () => { if (current === game) {
    calmDown(); game.patience.touch();
    if (game.reading) { game.reading = null; speech.cancel(); sceneLightOff(game); }
  } };
  for (const type of ['pointerdown', 'keydown']) host.addEventListener(type, game.onTouch, true);
  const busy = () => document.hidden || !!game.busy || !!game.presenting || !!game.pour || game.hand.out || !!document.querySelector('.scoop-carry') || (game.reopened && performance.now() - game.reopenedAt < 4000) ||
    performance.now() < (game.quietUntil || 0) || session.isBreakLocked() || !!host.closest('[inert]') || !!document.querySelector('[aria-modal="true"]') || speech.isSpeaking();
  const where = () => game.phase ? game.phase + !!game.tipped : JSON.stringify([game.state.served, !!game.state.last, !!game.reopened, game.state.dish, fixing(game), game.machine]);
  const beat = setInterval(() => {
    const now = performance.now(), dt = Math.min(1500, now - was); was = now;
    if (current !== game || game.phase || !game.state) return;
    const mending = !!game.state && !game.state.last && !game.reopened && fixing(game) && !exactDish(game.state.dish, orderNow(game));
    const melted = !!game.meltAt && !exactDish(game.state.dish, orderNow(game));
    game.patience.first = mending ? 3000 : melted ? 5000 : 8000; game.patience.again = mending ? 6000 : melted ? 7000 : 11000;
    if (game.patience.tick(dt, where(), busy())) { calmDown(); stop = idleInvitation(game) || null; if (stop) setTimeout(calmDownOf(stop), 6000); }
  }, 500);
  const calmDownOf = (mine) => () => { if (stop === mine) { stop(); stop = null; } };
  game.stopHelp = () => { clearInterval(beat); calmDown(); game.hand.destroy(); host.removeEventListener('keydown', game.onTouch, true); };
  if (closing) return void closeShop(game);
  if (delivering) return void itemArrives(game);
  render(game);
  if (!game.state.last) void preload(paintingsFor(game));
  void preload([guestArt(guest, 'tasting'), ...flavorsFor(game.state.served, game.visit.owned).map((id) => shopArt('tub-' + id)), shopArt('sauce'), shopArt('sauce-bottle'), shopArt('sauce-bottle-squeeze')]);
  if (game.state.last) void onward(game, 1800);
  // An order she comes back to plays again, big, the same as a new one.
  else announceOrder(game, !!game.state.dish.base);
}
export function unmount() {
  if (!current) return;
  // Leaving mid-pour: the machine stops; what was poured so far is not kept.
  if (current.pour) cancelAnimationFrame(current.pour.raf);
  current.pour = null;
  sfx.stopHum?.(true);
  current.stopHelp?.();
  current.clearDrag?.();
  for (const el of document.querySelectorAll('.scoop-carry')) if (el.ownerScene === current.scene) el.remove();
  current.resized?.disconnect();
  current.host.removeEventListener('pointerdown', current.onTouch, true);
  current.home.destroy?.();
  current.mute.destroy?.();
  current.host.classList.remove('ice-cream-shop');
  current = null;
  speech.cancel();
}
async function checkpoint() {
  const game = current;
  if (!game || game.busy) return false;
  while (game.pendingDrop) await game.pendingDrop;
  if (current !== game || game.busy) return false;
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
  await delivered();
  return true;
}
export default {
  id: 'ice-cream-shop',
  mount,
  unmount,
  onBack: () => router.go('map', {}, { dir: 'right' }),
  // A busy till is a short hand-off, not a failed save.
  breakBusy: () => !!(current?.busy || current?.pour || current?.pendingDrop || current?.placing || performance.now() < current?.eatingUntil),
  beforeLeave: checkpoint,
  beforeBreak: checkpoint,
};
