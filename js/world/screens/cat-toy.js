// Cat friend as a toy (work order item 8, backlog V10, Nov 16 2026).
//
import router, { homeButton, muteButton } from '../router.js';
import { addScenery, picture } from '../scene.js';
import sfx from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import settings from '../../state/settings.js';

const A = 'assets/art/final/';
export const CAT_PLACES = Object.freeze([
  Object.freeze({ id: 'leaf', art: A + 'hide/leafy-screen-v1.webp', voice: 'living_animal_leaves', label: 'the leafy bush' }),
  Object.freeze({ id: 'basket', art: A + 'hide/hiding-basket-v1.webp', voice: 'living_animal_basket', label: 'the basket' }),
  Object.freeze({ id: 'shelter', art: A + 'hide/blanket-shelter-v1.webp', voice: 'living_animal_blanket', label: 'the blanket den' }),
  Object.freeze({ id: 'bed', art: A + 'hide/cozy-bed-v1.webp', label: 'the cozy bed' }),
  Object.freeze({ id: 'canopy', art: A + 'hide/shade-canopy-v1.webp', label: 'the shady canopy' }),
  Object.freeze({ id: 'cover', art: A + 'hide/blanket-cover-v1.webp', label: 'the soft blanket' }),
]);
export const CAT_SURPRISES = Object.freeze([
  Object.freeze({ id: 'butterfly', art: A + 'characters/butterfly_open.webp' }),
  Object.freeze({ id: 'ball', art: A + 'stories/ball.webp' }),
  Object.freeze({ id: 'bunny', art: A + 'stories/rabbit.webp' }),
  Object.freeze({ id: 'fish', art: A + 'stickers/draw_fish.webp' }),
  Object.freeze({ id: 'boat', art: A + 'stories/boat.webp' }),
  Object.freeze({ id: 'hat', art: A + 'stories/hat.webp' }),
  Object.freeze({ id: 'bee', art: A + 'stories/bee.webp' }),
]);
export const CAT_ART = Object.freeze({ cat: A + 'stories/black-cat.webp', rest: A + 'hide/resting-cat.webp' });
const F = A + 'characters/';
const H = A + 'hide/';
const friends = {
  cat: { label: 'the cat', art: CAT_ART.cat, rest: CAT_ART.rest, reveal: 'meow', pet: 'purr' },
  pip: { label: 'Pip', art: F + 'pip_fly_0.webp', happy: F + 'pip_happy.webp', rest: F + 'pip_sleepy.webp', reveal: 'whoosh', pet: 'chime' },
  bear: { label: 'the bear', art: H + 'plush_bear_idle.webp', reveal: 'boing', pet: 'kiss' },
  kitty: { label: 'Unicorn Kitty', art: H + 'plush_unicorn_kitty_idle.webp', reveal: 'sparkle', pet: 'twinkle' },
  spider: { label: 'the spider', art: H + 'squishy_spider_idle.webp', reveal: 'giggle', pet: 'boing' },
  veer: { label: 'Veer', art: F + 'veer_cheer.webp', happy: F + 'veer_happy.webp', rest: F + 'veer_sleepy.webp', reveal: 'cheer', pet: 'giggle' },
};

function shuffle(items, random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// A cat round alternates with a draw from the five other friends.
export function friendRounds(random = Math.random) {
  let catNext = true;
  let bag = [];
  return () => {
    const isCat = catNext;
    catNext = !catNext;
    if (isCat) return 'cat';
    if (!bag.length) bag = shuffle(Object.keys(friends).filter(id => id !== 'cat'), random);
    return bag.pop();
  };
}

const movements = {
  cat: ['translateY(14%) scale(.85)', 'translateY(-8%)', 'none'],
  pip: ['translate(-12%,14%) rotate(-8deg)', 'translate(8%,-13%) rotate(7deg)', 'none'],
  bear: ['rotate(-22deg)', 'rotate(8deg) scale(1.08,.93)', 'none'],
  kitty: ['scale(.88) rotate(8deg)', 'scale(1.05) rotate(-6deg)', 'none'],
  spider: ['rotate(-10deg)', 'rotate(10deg)', 'rotate(-7deg)', 'none'],
  veer: ['translateY(12%)', 'translateY(-13%)', 'none'],
};
export const PETS_TO_NAP = 3;
const HINT_MS = 5200, STAY_MS = 6500, NAP_MS = 4200;

/** A different hiding place from the one she was just found in. */
export function nextHidingPlace(current, random = Math.random, count = CAT_PLACES.length) {
  if (count < 2) return 0;
  if (current < 0) return Math.floor(random() * count);
  const pick = Math.floor(random() * (count - 1));
  return current >= 0 && pick >= current ? pick + 1 : pick;
}

/** What hops out of an empty place: they take turns, so each tap feels new. */
export function surpriseFor(turn) { return CAT_SURPRISES[((turn % CAT_SURPRISES.length) + CAT_SURPRISES.length) % CAT_SURPRISES.length]; }

function reducedMotion() {
  return !!settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion')
    || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
function say(key) { if (!settings.get().muted && speech.isUnlocked?.()) void Promise.resolve(speech.say(key)).catch(() => {}); }
function img(src, cls) { const el = document.createElement('img'); el.src = src; el.alt = ''; el.draggable = false; if (cls) el.className = cls; return el; }

export function createCatToy() {
  let host = null, alive = false, enteredFromMap = true, mute = null;
  let places = [], cat = null, catImg = null, stage = null;
  let catAt = 0, phase = 'hidden', pets = 0, turn = 0;
  let drawFriend, friendId, friend, roundPlaces;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms); timers.add(t); return t; };
  const clearAll = () => { timers.forEach(clearTimeout); timers.clear(); };
  let hintTimer = 0, peekTimer = 0, leaveTimer = 0;
  let peek;

  const animate = (el, frames, opts) => (reducedMotion() || !el?.animate) ? null : el.animate(frames, opts);
  const hop = el => animate(el, [
    { transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(0) scale(1.08,.9)', offset: .22 },
    { transform: 'translateY(-9%) scale(.97,1.05)', offset: .6 }, { transform: 'translateY(0) scale(1,1)' },
  ], { duration: 420, easing: 'cubic-bezier(.34,1.4,.64,1)' });

  function arrangeRound(lastPlace, nextSlot) {
    const pool = shuffle([...CAT_PLACES], Math.random);
    const fresh = pool.find(place => !roundPlaces.includes(place));
    const order = pool.filter(place => place !== fresh).slice(0, 2);
    order.push(fresh);
    shuffle(order, Math.random);
    if (order[nextSlot] === lastPlace) {
      const other = (nextSlot + 1) % 3;
      [order[nextSlot], order[other]] = [order[other], order[nextSlot]];
    }
    roundPlaces = order;
    places.forEach((button, slot) => {
      const place = order[slot];
      button.className = 'cat-toy-place cat-toy-place--' + place.id;
      button.setAttribute('aria-label', 'Look in ' + place.label);
      button.querySelector('.cat-toy-place-art').src = place.art;
      button.style.setProperty('--lift', (2 + Math.random() * 8) + 'vh');
    });
  }

  function chooseFriend() {
    friendId = drawFriend();
    friend = friends[friendId];
    cat.dataset.friend = friendId;
    cat.setAttribute('aria-label', 'Pet ' + friend.label);
    catImg.src = friend.art;
  }

  function placeCat(index, visible) {
    catAt = index;
    cat.style.setProperty('--slot', String(index));
    cat.style.setProperty('--lift', places[index].style.getPropertyValue('--lift'));
    cat.classList.toggle('is-out', visible);
    cat.setAttribute('aria-hidden', String(!visible));
    cat.tabIndex = visible ? 0 : -1;
  }

  function hearts(x, y, count = 3) {
    for (let i = 0; i < count; i++) {
      const heart = img(A + 'stickers/draw_heart.webp');
      heart.className = 'cat-toy-heart'; heart.setAttribute('aria-hidden', 'true');
      heart.style.left = `${x + (i - (count - 1) / 2) * 4}%`; heart.style.top = `${y}%`;
      stage.append(heart);
      const motion = animate(heart, [{ transform: 'translate(-50%,0) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-30px) scale(1)', opacity: 1, offset: .3 },
        { transform: `translate(calc(-50% + ${(i - 1) * 14}px),-90px) scale(.9)`, opacity: 0 }], { duration: 1100 + i * 120, easing: 'ease-out' });
      later(() => heart.remove(), motion ? 1400 : 700);
    }
  }

  function hint() {
    if (phase !== 'hidden') return;
    const place = places[catAt];
    const art = place.querySelector('.cat-toy-place-art');
    place.prepend(peek);
    peek.src = friend.art;
    peek.dataset.friend = friendId;
    peek.classList.add('is-peeking');
    animate(art, ['rotate(0)', 'rotate(-3deg)', 'rotate(2.5deg)', 'rotate(0)'].map(transform => ({ transform })), { duration: 900 });
    clearTimeout(peekTimer);
    timers.delete(peekTimer);
    peekTimer = later(() => peek.classList.remove('is-peeking'), 1100);
  }

  function scheduleHint() {
    clearTimeout(hintTimer);
    timers.delete(hintTimer);
    hintTimer = later(() => { hint(); scheduleHint(); }, HINT_MS);
  }

  function hideAgain() {
    if (!alive || phase === 'moving') return;
    clearTimeout(leaveTimer); timers.delete(leaveTimer);
    phase = 'moving';
    cat.classList.remove('is-resting');
    const next = nextHidingPlace(catAt, Math.random, places.length);
    cat.classList.remove('is-out');
    later(() => { arrangeRound(roundPlaces[catAt], next); chooseFriend(); placeCat(next, false); phase = 'hidden'; scheduleHint(); }, reducedMotion() ? 50 : 520);
  }

  function stayThenHide(ms = STAY_MS) { clearTimeout(leaveTimer); timers.delete(leaveTimer); leaveTimer = later(hideAgain, ms); }

  function found(index) {
    phase = 'found'; pets = 0;
    peek.classList.remove('is-peeking');
    placeCat(index, true);
    sfx.play(friend.reveal);
    animate(catImg, movements[friendId].map(transform => ({ transform })), { duration: 550 });
    if (friendId === 'cat') say(roundPlaces[index].voice || 'play_stage_actor_revealed');
    hearts(18 + index * 32, 30, 3);
    stayThenHide();
  }

  function surprise(index) {
    const kind = surpriseFor(turn++);
    const el = img(kind.art, `cat-toy-surprise cat-toy-surprise--${kind.id}`);
    el.style.setProperty('--slot', String(index));
    stage.append(el);
    sfx.play('pop');
    el.style.setProperty('--lift', places[index].style.getPropertyValue('--lift'));
    const moves = {
      butterfly: ['translate(-65%,5%) rotate(-12deg)', 'translate(-50%,-24%)', 'translate(-30%,-15%) rotate(9deg)'],
      ball: ['translate(-50%,0) scale(1.06,.9)', 'translate(-50%,-40%)', 'translate(-50%,0) scale(1.05,.94)', 'translate(-50%,-12%)'],
      bunny: ['translate(-60%,5%)', 'translate(-50%,-24%) rotate(5deg)', 'translate(-36%,0)'],
      fish: ['translate(-55%,0) rotate(-10deg)', 'translate(-50%,-26%) rotate(18deg)', 'translate(-45%,0) scaleX(-1)'],
      boat: ['translate(-60%,0) rotate(-8deg)', 'translate(-50%,-8%) rotate(8deg)', 'translate(-40%,0) rotate(-5deg)'],
      hat: ['translate(-50%,-24%) rotate(-15deg)', 'translate(-50%,0) rotate(9deg)', 'translate(-50%,-5%) rotate(-3deg)'],
      bee: ['translate(-68%,0) rotate(-8deg)', 'translate(-49%,-22%) rotate(10deg)', 'translate(-30%,-9%) rotate(4deg)'],
    };
    animate(el, moves[kind.id].map(transform => ({ transform })), { duration: 800, easing: 'ease-in-out', fill: 'forwards' });
    later(() => el.remove(), 1450);
    // The place where she really is giggles right after, so the next tap can find her.
    later(hint, 900);
  }

  function tapPlace(index) {
    if (!alive) return;
    hop(places[index].querySelector('.cat-toy-place-art'));
    if (phase === 'hidden') { if (index === catAt) found(index); else surprise(index); }
    else if (index !== catAt) surprise(index);
    else if (phase === 'found') pet();
    else sfx.play('tap');
  }

  function pet() {
    if (!alive) return;
    if (phase === 'resting') { sfx.play(friend.pet); hearts(18 + catAt * 32, 26, 1); return; }
    if (phase !== 'found') return;
    pets += 1;
    sfx.play(friend.pet);
    if (friend.happy) catImg.src = friend.happy;
    if (friendId === 'bear') animate(catImg, [{ transform: 'scale(1)' }, { transform: 'scale(.91,1.04) rotate(-6deg)' }, { transform: 'scale(1)' }], { duration: 450 });
    else hop(catImg);
    hearts(18 + catAt * 32, 26, 2);
    if (pets >= PETS_TO_NAP) {
      phase = 'resting'; clearTimeout(leaveTimer); timers.delete(leaveTimer);
      cat.classList.add('is-resting'); catImg.src = friend.rest || friend.art;
      if (friendId === 'cat') say('living_animal_rest');
      later(() => { if (phase === 'resting') { phase = 'found'; hideAgain(); } }, NAP_MS);
    } else stayThenHide();
  }

  function addMeadowTouches(root) {
    const flower = A + 'stickers/draw_flower.webp';
    const drop = A + 'stories/raindrop.webp';
    function bloom(x, y, rainy) {
      const sprout = img(rainy ? drop : flower, 'cat-toy-sprout');
      const bounds = root.getBoundingClientRect();
      sprout.style.left = Math.max(26, Math.min(bounds.width - 26, x - bounds.left)) + 'px';
      sprout.style.top = Math.max(26, Math.min(bounds.height - 26, y - bounds.top)) + 'px';
      root.append(sprout);
      animate(sprout, (rainy ? ['translate(-50%,-70%)', 'translate(-50%,12%)'] :
        ['translate(-50%,-30%) scale(.55)', 'translate(-50%,-50%) scale(1.08)', 'translate(-50%,-50%)']).map(transform => ({ transform })), { duration: 540 });
      later(() => sprout.remove(), 850);
    }
    const ornaments = [
      ['sun', 'Touch the sun', A + 'stickers/draw_sun.webp', 'twinkle'],
      ['cloud', 'Touch the cloud', H + 'cloud.webp', 'drip'],
      ['flowers', 'Touch the flowers', flower, 'chime'],
    ];
    for (const [id, label, src, sound] of ornaments) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'cat-toy-ornament cat-toy-' + id;
      button.setAttribute('aria-label', label);
      const art = img(src);
      button.append(art);
      const touch = () => {
        sfx.play(sound);
        hop(art);
        const r = button.getBoundingClientRect();
        bloom(r.left + r.width / 2, r.bottom + 12, id === 'cloud');
      };
      button.addEventListener('pointerdown', e => { if (e.button === 0) { e.preventDefault(); touch(); } });
      button.addEventListener('click', e => { if (e.detail === 0) touch(); });
      root.append(button);
    }
    root.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      const sky = e.clientY < root.getBoundingClientRect().height * .42;
      sfx.play(sky ? 'drip' : 'pop');
      bloom(e.clientX, e.clientY, sky);
    });
  }

  return {
    id: 'animal-friends',
    mount(el, params = {}) {
      host = el; alive = true; enteredFromMap = params.fromMap !== false;
      phase = 'hidden'; pets = 0; turn = 0;
      host.classList.add('cat-toy');
      host.setAttribute('aria-label', 'Hide and seek with the cat');
      const root = document.createElement('div'); root.className = 'cat-toy-scene';
      const scenery = addScenery(root, 'map', { foreground: false });
      const backdrop = picture('bg/stories/day', { className: 'scene-layer' });
      if (backdrop && scenery) scenery.replaceChildren(backdrop);
      stage = document.createElement('div'); stage.className = 'cat-toy-stage';
      cat = document.createElement('button'); cat.type = 'button'; cat.className = 'cat-toy-cat';
      cat.setAttribute('aria-label', 'Pet the cat');
      catImg = img(CAT_ART.cat, 'cat-toy-cat-art');
      cat.append(catImg);
      peek = img(CAT_ART.cat, 'cat-toy-peek');
      cat.addEventListener('pointerdown', event => { if (event.button === 0) { event.preventDefault(); pet(); } });
      cat.addEventListener('click', event => { if (event.detail === 0) pet(); }); // keyboard
      stage.append(cat);
      roundPlaces = [];
      places = CAT_PLACES.slice(0, 3).map((place, index) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = `cat-toy-place cat-toy-place--${place.id}`;
        b.style.setProperty('--slot', String(index));
        b.setAttribute('aria-label', `Look in ${place.label}`);
        const art = document.createElement('img');
        art.className = 'cat-toy-place-art'; art.alt = ''; art.draggable = false; b.append(art);
        // Touch answers on finger-down; a keyboard press still works through click.
        b.addEventListener('pointerdown', event => { if (event.button === 0) { event.preventDefault(); tapPlace(index); } });
        b.addEventListener('click', event => { if (event.detail === 0) tapPlace(index); });
        stage.append(b);
        return b;
      });
      root.append(stage);
      addMeadowTouches(root);
      const home = homeButton(); home.setAttribute('aria-label', 'Home: back to your valley');
      mute = muteButton();
      root.append(home, mute);
      host.append(root);
      drawFriend = friendRounds();
      chooseFriend();
      const first = Math.floor(Math.random() * places.length);
      arrangeRound(null, first);
      placeCat(first, false);
      scheduleHint();
      // A first nudge: the place hiding her rustles soon after she arrives.
      later(hint, 1400);
      say('living_animal_seek');
    },
    busy() { return false; },
    breakBusy() { return false; },
    onBack() { void router.go('map'); },
    beforeLeave() { return true; },
    unmount() {
      alive = false; clearAll(); mute?.destroy?.();
      host?.classList.remove('cat-toy');
      host = stage = cat = catImg = mute = null; places = [];
    },
    // For tests: the current state, read only.
    _state() { return { phase, catAt, pets, friendId }; },
  };
}

export default createCatToy();

