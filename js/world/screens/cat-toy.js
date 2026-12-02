import router, { homeButton, muteButton } from '../router.js';
import { openPicnic } from '../beach-picnic.js';
import sfx from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import settings from '../../state/settings.js';
import progress from '../../state/progress.js';
import { PEOPLE, TOYS, personPose } from '../../data/people.js';
import { christmasActive, christmasArt } from '../../data/season.js';

const ART = 'assets/art/final/';
const hideArt = (name) => ART + 'hide/' + name + '.webp';
const winterArt = (name) => christmasArt('hide/' + name);
const storyArt = (name) => ART + 'stories/' + name + '.webp';
const sticker = (name) => ART + 'stickers/draw_' + name + '.webp';
const place = (id, label, art) => ({ id, label, art });
export const CAT_PLACES = [
  place('leaf', 'the leafy bush', hideArt('leafy-screen-v1')),
  place('basket', 'the basket', hideArt('hiding-basket-v1')),
  place('den', 'the blanket den', hideArt('blanket-shelter-v1')),
  place('bed', 'the cozy bed', hideArt('cozy-bed-v1')),
  place('curtain', 'the curtain', hideArt('curtain')),
  place('chair', 'the armchair', hideArt('armchair')),
  place('can', 'the watering can', hideArt('watering-can')),
  place('flowers', 'the flowerpot', hideArt('nasturtiums')),
];
const [leaf, basket, den, bed, curtain, chair, can, flowers] = CAT_PLACES;
const toy = (id) => TOYS.find((item) => item.id === id);
export const CAT_ART = { cat: toy('chellar').art, rest: hideArt('resting-cat') };
export const PETS_TO_NAP = 3;
const surpriseSources = [
  ['butterfly', ART + 'characters/butterfly_open.webp', 'whoosh'],
  ['ball', storyArt('ball'), 'boing'],
  ['bunny', storyArt('rabbit'), 'giggle'],
  ['fish', sticker('fish'), 'drip'],
  ['boat', storyArt('boat'), 'whoosh'],
  ['hat', storyArt('hat'), 'pop'],
  ['bee', storyArt('bee'), 'boing'],
  ['ribbon', storyArt('ribbon'), 'twinkle'],
  ['moon', storyArt('moon'), 'chime'],
  ['balloon', sticker('balloon'), 'whoosh'],
  ['ghost', sticker('friendlyghost-v2'), 'giggle'],
  ['ice cream', sticker('icecream'), 'kiss'],
  ['bus', ART + 'stickers/meadow_bus.webp', 'boing'],
  ['rainbow', sticker('rainbow'), 'sparkle'],
  ['spoon', storyArt('spoon'), 'chime'],
  ['star', sticker('star'), 'twinkle'],
  ['flower', sticker('flower'), 'pop'],
  ['caterpillar', sticker('caterpillar'), 'giggle'],
];
export const CAT_SURPRISES = surpriseSources.map(([id, art, sound]) => ({ id, art, sound }));
export function surpriseFor(turn) {
  return CAT_SURPRISES[((turn % CAT_SURPRISES.length) + CAT_SURPRISES.length) % CAT_SURPRISES.length];
}
function shuffle(items, random = Math.random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
export function nextHidingPlace(current, random = Math.random, count = CAT_PLACES.length) {
  if (count < 2) return 0;
  if (current < 0) return Math.floor(random() * count);
  const pick = Math.floor(random() * (count - 1));
  return pick >= current ? pick + 1 : pick;
}
export function friendRounds(random = Math.random) {
  let catNext = true,
    bag = [];
  return () => {
    catNext = !catNext;
    if (!catNext) return 'cat';
    if (!bag.length) bag = shuffle(['pip', 'bear', 'kitty', 'spider', 'veer'], random);
    return bag.pop();
  };
}
const toyIds = { cat: 'chellar', kitty: 'unicorn-kitty', bear: 'bear', pip: 'pip', spider: 'spider' };
const family = PEOPLE.filter((person) => person.id !== 'rayna');
function friend(id, pose = 'standing') {
  const item = toy(toyIds[id]);
  if (item)
    return {
      label: item.name,
      art: item.art,
      sound: id === 'cat' ? 'meow' : id === 'kitty' ? 'twinkle' : id === 'pip' ? 'whoosh' : 'boing',
    };
  if (id === 'santa' || id === 'reindeer') {
    return {
      label: id === 'santa' ? 'Santa' : 'the reindeer',
      art: christmasArt(id === 'santa' ? (pose === 'cheer' ? 'santa-laugh' : 'santa-peek') : 'reindeer'),
      sound: id === 'santa' ? 'hoho' : 'jingle',
    };
  }
  const person = PEOPLE.find((p) => p.id === id);
  return { label: person.name, art: personPose(id, pose), sound: 'giggle' };
}
const scenes = ['hearth', 'garden', 'meadow', 'beach'];
function sceneArt(room, winter) {
  return (winter ? winterArt : hideArt)(room);
}
function landmarks(room, winter) {
  if (room === 'beach') return [
    place('pail','the sand pail',hideArt('picnic-pail')),
    place('castle','the sandcastle',hideArt('picnic-castle')),
    place('tent','the sun tent',hideArt('picnic-tent')),
    basket, den
  ];
  if (room === 'hearth')
    return winter
      ? [chair, curtain, place('gifts', 'the present', christmasArt('gift-closed')), basket, bed]
      : [chair, curtain, basket, bed, den];
  if (room === 'garden')
    return winter
      ? [
          place('fort', 'the snow fort', winterArt('snow-fort')),
          place('snowman', 'the snowman', winterArt('snowfriend')),
          place('tree', 'the tree', christmasArt('tree')),
          den,
          basket,
        ]
      : [flowers, can, leaf, basket, den];
  return winter
    ? [
        place('tree', 'the tree', christmasArt('tree')),
        place('gifts', 'the present', christmasArt('gift-closed')),
        place('fort', 'the snow fort', winterArt('snow-fort')),
        basket,
        den,
      ]
    : [leaf, basket, den, flowers, bed];
}
const image = (src, cls = '') => {
  const el = document.createElement('img');
  el.src = src;
  el.alt = '';
  el.draggable = false;
  el.className = cls;
  return el;
};
function button(cls, label, action) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', action);
  return b;
}
function say(key) {
  if (!settings.get().muted && speech.isUnlocked?.()) void Promise.resolve(speech.say(key)).catch(() => {});
}
const calm = () =>
  settings.get().reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function createCatToy() {
  let root, scene, stage, prompt, mode, change, seeker, trail, rest, home, mute, observer;
  let picnicDoor, closePicnic;
  let places = [],
    props = [],
    targets = [],
    owned = new Set(),
    foundTotal = 0,
    seekTotal = 0,
    seekerTotal = 0;
  let roomIndex = 0,
    surpriseTurn = 0,
    lastSlot = -1,
    selected = '',
    phase = '',
    attempt = '',
    winter = false,
    unlocked = 0;
  let drawFriend,
    drag = null,
    turnTimer,
    clueTimer,
    clueLevel = 0,
    credited = false,
    played = [];
  const timers = new Set();
  function later(fn, ms) {
    const t = setTimeout(() => {
      timers.delete(t);
      if (root) fn();
    }, ms);
    timers.add(t);
    return t;
  }
  function cancel(t) {
    clearTimeout(t);
    timers.delete(t);
  }
  function halt() {
    closePicnic?.(); closePicnic = null;
    timers.forEach(clearTimeout);
    timers.clear();
    drag?.ghost?.remove();
    drag = null;
    root?.querySelectorAll('.hide-surprise,.hide-heart,.hide-step,.hide-spark').forEach((el) => el.remove());
    seeker.hidden = true;
    rest.hidden = true;
  }
  function setPhase(next) {
    phase = next;
    root.dataset.phase = next;
  }
  function changeRoom(index) {
    roomIndex = (index + scenes.length) % scenes.length;
    const room = scenes[roomIndex];
    root.dataset.room = room;
    if (picnicDoor) picnicDoor.hidden = room !== 'beach';
    scene.src = sceneArt(room, winter);
    change.firstElementChild.src = sceneArt(scenes[(roomIndex + 1) % scenes.length], winter);
    change.setAttribute('aria-label', 'Play in the ' + scenes[(roomIndex + 1) % scenes.length]);
  }
  function clearNooks() {
    for (const place of places) {
      place.nook.querySelectorAll('.hide-peek,.hide-friend').forEach((el) => el.remove());
      place.nook.classList.remove('is-hint', 'is-strong', 'is-searched', 'is-open');
      place.button.disabled = false;
    }
  }
  function layout() {
    const candidates = landmarks(scenes[roomIndex], winter);
    props = shuffle([...candidates]).slice(0, 3);
    places.forEach(({ button, art }, i) => {
      const prop = props[i];
      art.src = prop.art;
      button.dataset.place = prop.id;
      button.setAttribute('aria-label', 'Look in ' + prop.label);
    });
  }
  function measureProp(p) {
    if (!p.art.naturalWidth) return;
    const height = Math.min(
      p.nook.clientHeight,
      (p.nook.clientWidth * p.art.naturalHeight) / p.art.naturalWidth,
    );
    p.nook.style.setProperty('--prop-height', height * 0.88 + 'px');
  }
  function peekingFace(id, extra = '') {
    const head = document.createElement('span');
    head.className = 'hide-peek ' + extra;
    head.append(image(id === 'santa' ? christmasArt('santa-chimney') : friend(id).art));
    return head;
  }
  function newRound() {
    halt();
    clearNooks();
    prompt.replaceChildren();
    trail.replaceChildren();
    targets = [];
    owned = new Set();
    selected = '';
    credited = false;
    clueLevel = 0;
    mode.hidden = false;
    attempt =
      'hide-' +
      (globalThis.crypto?.randomUUID?.() ||
        Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
    layout();
  }
  function credit(key) {
    if (credited) return;
    credited = true;
    foundTotal++;
    unlocked++;
    void progress.recordPlay('hide', key, attempt).catch(() => {});
  }
  function badge(id, action) {
    const f = friend(id);
    const node = button('hide-token', f.label, action);
    node.dataset.who = id;
    node.append(image(f.art));
    return node;
  }
  function showTargets() {
    trail.replaceChildren();
    for (const { id, slot } of targets) {
      const child = badge(id, () => {
        if (owned.has(slot)) {
          places[slot].nook.querySelector('.hide-friend')?.click();
          return;
        }
        sfx.play(friend(id).sound);
        const person = PEOPLE.find((p) => p.id === id);
        if (person && person.id !== 'hiralba') say('word_' + person.word);
        peek(slot);
      });
      child.setAttribute('aria-label', 'A clue for ' + friend(id).label);
      child.classList.toggle('is-found', owned.has(slot));
      trail.append(child);
    }
  }
  function bounce(el) {
    if (!calm())
      el.animate?.(
        [{ transform: 'scale(1)' }, { transform: 'translateY(-5%) rotate(-4deg)' }, { transform: 'none' }],
        { duration: 420 },
      );
  }
  function surprise(slot) {
    const n = places[slot].nook;
    n.querySelector('.hide-surprise')?.remove();
    const s = surpriseFor(surpriseTurn++),
      el = image(s.art, 'hide-surprise');
    el.dataset.trick = ['flutter', 'bounce', 'wobble', 'roll'][surpriseTurn % 4];
    n.append(el);
    sfx.play(s.sound);
    bounce(places[slot].art);
    later(() => el.remove(), 1400);
  }
  function heart(nook) {
    const el = image(sticker('heart'), 'hide-heart');
    nook.append(el);
    later(() => el.remove(), 1050);
  }
  function peek(slot) {
    if (phase !== 'hidden') return;
    const pending = targets.filter((t) => !owned.has(t.slot));
    if (!pending.length) return;
    const t = pending.find((target) => target.slot === slot) || pending[clueLevel % pending.length],
      n = places[t.slot].nook;
    n.querySelector('.hide-peek')?.remove();
    const el = peekingFace(t.id);
    n.prepend(el);
    n.classList.add('is-hint');
    n.classList.toggle('is-strong', clueLevel >= 2);
    if (clueLevel % 3 === 1) {
      const track = document.createElement('span');
      track.className = 'hide-step';
      track.setAttribute('aria-hidden', 'true');
      // Painted footprints approach the actual occupied hiding place.
      for (let i = 0; i < 3; i++) {
        const paw = document.createElement('i');
        paw.append(...Array.from({ length: 4 }, () => document.createElement('b')));
        track.append(paw);
      }
      n.append(track);
      later(() => track.remove(), 2300);
    }
    bounce(places[t.slot].art);
    later(
      () => {
        if (el.isConnected) {
          el.remove();
          n.classList.remove('is-hint', 'is-strong');
        }
      },
      clueLevel >= 2 ? 2600 : 1400,
    );
    clueLevel++;
    cancel(clueTimer);
    clueTimer = later(peek, 4700);
  }
  function planTargets() {
    const first = nextHidingPlace(lastSlot, Math.random, 3);
    lastSlot = first;
    const slots = [first, ...shuffle([0, 1, 2].filter((i) => i !== first))];
    const width = unlocked >= 8 && seekTotal % 3 === 2 ? 3 : unlocked >= 3 && seekTotal % 2 === 1 ? 2 : 1;
    const relative = family[Math.floor(seekTotal / 4) % family.length].id;
    let lead = drawFriend();
    if (seekTotal % 4 === 1) lead = relative;
    if (winter && seekTotal % 6 === 3) lead = 'santa';
    if (winter && seekTotal % 8 === 6) lead = 'reindeer';
    const extra = shuffle(
      [relative, 'cat', 'bear', 'kitty', ...(winter ? ['reindeer'] : []), 'pip'].filter((id) => id !== lead),
    );
    const ids = [lead, ...new Set(extra)].slice(0, width);
    return ids.map((id, i) => ({ id, slot: slots[i] }));
  }
  function seek() {
    newRound();
    setPhase('hidden');
    targets = planTargets();
    seekTotal++;
    showTargets();
    say(
      targets.length === 3
        ? 'hide_three'
        : targets.length === 2
          ? 'hide_pair'
          : targets[0].id === 'cat'
            ? 'hide_chellar'
            : 'hide_family',
    );
    clueTimer = later(peek, 1300);
  }
  function next() {
    if (foundTotal && foundTotal % 6 === 0 && phase !== 'rest') {
      gather();
      return;
    }
    if (foundTotal && foundTotal % 2 === 0) changeRoom(roomIndex + 1);
    if (foundTotal % 3 === 2 && phase !== 'family-found') chooseToy();
    else seek();
  }
  function pet(actor, id, nook) {
    const f = friend(id);
    sfx.play(id === 'cat' ? 'purr' : f.sound);
    heart(nook);
    bounce(actor);
    const pets = Number(actor.dataset.pets || 0) + 1;
    actor.dataset.pets = String(pets);
    if (id === 'cat' && pets >= PETS_TO_NAP) {
      actor.firstElementChild.src = CAT_ART.rest;
      actor.classList.add('is-resting');
      if (pets === PETS_TO_NAP) say('living_animal_rest');
    }
    if (phase === 'found' || phase === 'family-found') {
      cancel(turnTimer);
      turnTimer = later(next, pets >= PETS_TO_NAP ? 3500 : 5700);
    }
  }
  function showFriend(slot, id) {
    const p = places[slot];
    const f = friend(id, winter && PEOPLE.some((person) => person.id === id) ? 'christmas-wave' : 'cheer');
    p.nook.querySelector('.hide-peek')?.remove();
    p.nook.classList.remove('is-hint', 'is-strong');
    p.nook.classList.add('is-open');
    if (props[slot].id === 'gifts') {
      p.art.src = christmasArt('gift-open');
      sfx.play('unwrap');
    }
    const actor = button('hide-friend cat-toy-cat is-out', 'Pet ' + f.label, () => pet(actor, id, p.nook));
    actor.dataset.friend = id;
    actor.append(image(f.art));
    p.nook.append(actor);
    heart(p.nook);
    played = [...played.filter((w) => w !== id), id].slice(-5);
    sfx.play(f.sound);
    return actor;
  }
  function found(t) {
    if (owned.has(t.slot)) return;
    owned.add(t.slot);
    showFriend(t.slot, t.id);
    showTargets();
    if (owned.size === targets.length) {
      cancel(clueTimer);
      setPhase('found');
      credit(scenes[roomIndex] + '-' + targets.map((t) => t.id).join('-'));
      turnTimer = later(next, 6000);
    } else {
      clueLevel = 0;
      cancel(clueTimer);
      clueTimer = later(peek, 1800);
    }
  }
  function searchStep(slot, final) {
    seeker.style.setProperty('--stop', String(slot));
    seeker.dataset.stop = String(slot);
    const p = places[slot];
    p.nook.classList.add('is-searched');
    bounce(p.art);
    if (!final) {
      surprise(slot);
      return;
    }
    const toy = showFriend(slot, selected);
    setPhase('family-found');
    const who = seeker.dataset.who;
    const bearPose = who === 'daddy' ? personPose('daddy', winter ? 'christmas-found-bear' : 'found-bear')
      : who === 'mama' && winter ? christmasArt('mama-finds-bear') : null;
    if (selected === 'bear' && bearPose) {
      seeker.hidden = true;
      toy.classList.add('is-cuddling');
      toy.firstElementChild.src = bearPose;
    } else {
      seeker.src = personPose(who, winter ? 'christmas-wave' : 'cheer');
    }
    say('hide_there');
    credit('tucked-' + selected + '-' + who);
    turnTimer = later(next, 6400);
  }
  function tuck(slot) {
    if (phase !== 'tuck') return;
    setPhase('family-looking');
    prompt.replaceChildren();
    trail.replaceChildren();
    const who = family[seekerTotal++ % family.length];
    seeker.dataset.who = who.id;
    seeker.style.setProperty('--stop', '1');
    seeker.src = personPose(who.id, 'looking');
    seeker.hidden = false;
    say('hide_look');
    const art = peekingFace(selected, 'hide-tucked');
    places[slot].nook.prepend(art);
    later(() => art.remove(), 750);
    const wrong = shuffle([0, 1, 2].filter((i) => i !== slot));
    later(() => searchStep(wrong[0], false), 1150);
    later(() => searchStep(wrong[1], false), 2850);
    later(() => searchStep(slot, true), 4800);
  }
  function pick(id) {
    if (!['pick', 'tuck'].includes(phase)) return;
    const first = phase === 'pick';
    selected = id;
    setPhase('tuck');
    for (const el of prompt.children) el.setAttribute('aria-pressed', String(el.dataset.who === id));
    for (let i = 0; i < places.length; i++)
      places[i].button.setAttribute('aria-label', 'Hide ' + friend(id).label + ' in ' + props[i].label);
    if (first) say('hide_tuck');
  }
  function dragToy(el, id) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || drag) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ghost: null };
      el.setPointerCapture?.(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 9) return;
      if (!drag.ghost) {
        pick(id);
        drag.ghost = image(friend(id).art, 'hide-drag');
        root.append(drag.ghost);
      }
      drag.ghost.style.left = e.clientX + 'px';
      drag.ghost.style.top = e.clientY + 'px';
    });
    el.addEventListener('pointerup', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const moving = !!drag.ghost;
      drag.ghost?.remove();
      drag = null;
      if (moving) {
        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('.hide-nook');
        if (hit) tuck(Number(hit.dataset.slot));
      }
    });
    el.addEventListener('pointercancel', () => {
      drag?.ghost?.remove();
      drag = null;
    });
  }
  function chooseToy() {
    newRound();
    setPhase('pick');
    say('hide_pick');
    for (const id of ['bear', 'kitty', 'cat']) {
      const el = badge(id, () => pick(id));
      el.setAttribute('aria-label', 'Hide ' + friend(id).label);
      dragToy(el, id);
      prompt.append(el);
    }
    mode.hidden = true;
  }
  function tapPlace(i) {
    const n = places[i].nook;
    bounce(places[i].art);
    if (phase === 'hidden') {
      const t = targets.find((item) => item.slot === i);
      if (t && !owned.has(i)) found(t);
      else if (t) n.querySelector('.hide-friend')?.click();
      else {
        surprise(i);
        cancel(clueTimer);
        clueTimer = later(peek, 750);
      }
    } else if (phase === 'tuck') tuck(i);
    else if (phase === 'pick') {
      sfx.play('pop');
      bounce(prompt.firstElementChild);
    } else if (phase === 'family-looking') sfx.play('tap');
    else if (n.querySelector('.hide-friend')) n.querySelector('.hide-friend').click();
    else surprise(i);
  }
  function gather() {
    newRound();
    changeRoom(0);
    setPhase('rest');
    rest.hidden = false;
    mode.hidden = true;
    rest.replaceChildren();
    for (const id of ['cat', ...played.filter((w) => w !== 'cat').slice(-4)]) {
      const actor = button(
        'hide-rest-friend',
        id === 'cat' ? 'Wake Chellar and play again' : 'Greet ' + friend(id).label,
        () => {
          if (id === 'cat') {
            sfx.play('purr');
            seek();
          } else {
            bounce(actor);
            sfx.play(friend(id).sound);
          }
        },
      );
      actor.append(image(id === 'cat' ? CAT_ART.rest : friend(id, 'cheer').art));
      rest.append(actor);
    }
    say('hide_nap');
  }
  return {
    id: 'animal-friends',
    mount(host) {
      host.classList.add('cat-toy');
      root = document.createElement('div');
      root.className = 'cat-toy-scene';
      root.setAttribute('aria-label', 'Hide and seek with Chellar');
      winter = christmasActive(settings.get());
      foundTotal = 0;
      seekTotal = 0;
      surpriseTurn = 0;
      lastSlot = -1;
      const past = (progress.get().journey?.keepsakes || []).filter((k) => k.kind === 'hide');
      unlocked = past.length;
      seekerTotal = past.filter((k) => k.key.startsWith('tucked-')).length;
      roomIndex = past.length ? Math.floor(past.length / 2) % scenes.length : 0;
      played = [];
      drawFriend = friendRounds();
      root.dataset.season = winter ? 'christmas' : 'everyday';
      scene = image(sceneArt(scenes[roomIndex], winter), 'hide-backdrop');
      root.append(scene);
      root.addEventListener('click', (event) => {
        if (event.target.closest('button') || !Number.isFinite(event.clientX)) return;
        const low = event.clientY > root.clientHeight * 0.62;
        const detail = low
          ? winter
            ? christmasArt('snow')
            : sticker('flower')
          : scenes[roomIndex] === 'hearth'
            ? sticker('star')
            : sticker('butterfly');
        const spark = image(detail, 'hide-spark');
        spark.style.left = event.clientX + 'px';
        spark.style.top = event.clientY + 'px';
        root.append(spark);
        sfx.play(low ? (winter ? 'snow' : 'drip') : 'twinkle');
        later(() => spark.remove(), 950);
      });
      stage = document.createElement('div');
      stage.className = 'cat-toy-stage';
      root.append(stage);
      places = Array.from({ length: 3 }, (_, i) => {
        const nook = document.createElement('div');
        nook.className = 'hide-nook';
        nook.dataset.slot = String(i);
        nook.style.setProperty('--slot', String(i));
        const b = button('cat-toy-place', 'Look here', () => tapPlace(i));
        const art = image(hideArt('hiding-basket-v1'), 'cat-toy-place-art');
        b.append(art);
        nook.append(b);
        stage.append(nook);
        const p = { nook, button: b, art };
        art.addEventListener('load', () => measureProp(p));
        return p;
      });
      observer = new ResizeObserver(() => places.forEach(measureProp));
      observer.observe(root);
      trail = document.createElement('div');
      trail.className = 'hide-targets';
      trail.setAttribute('aria-label', 'Friends to find');
      prompt = document.createElement('div');
      prompt.className = 'hide-picks';
      prompt.setAttribute('aria-label', 'Choose a toy to hide');
      seeker = image(personPose('mama', 'looking'), 'hide-seeker');
      seeker.hidden = true;
      rest = document.createElement('div');
      rest.className = 'hide-rest';
      rest.hidden = true;
      mode = button('hide-turn', 'My turn to hide a toy', chooseToy);
      mode.append(image(hideArt('hiding-basket-v1')), image(toy('bear').art));
      change = button('hide-room', 'Play in another place', () => {
        changeRoom(roomIndex + 1);
        seek();
      });
      change.append(image(sceneArt('garden', winter)), image(ART + 'ui/arrow_right.webp'));
      picnicDoor = button('hide-picnic-door','Have a beach picnic with my toys', () => {
        if (closePicnic) return;
        halt();
        setPhase('picnic');
        closePicnic = openPicnic(root,seek);
      });
      picnicDoor.append(image(hideArt('picnic-blanket')),image(hideArt('hiding-basket-v1')));
      home = homeButton();
      home.setAttribute('aria-label', 'Home: back to your valley');
      mute = muteButton();
      root.append(seeker, trail, prompt, rest, mode, change, picnicDoor, home, mute);
      host.append(root);
      changeRoom(roomIndex);
      seek();
    },
    busy() {
      return false;
    },
    breakBusy() {
      return false;
    },
    beforeLeave() {
      return true;
    },
    onBack() {
      void router.go('map');
    },
    unmount() {
      if (!root) return;
      halt();
      observer?.disconnect();
      home?.destroy?.();
      mute?.destroy?.();
      root.parentElement?.classList.remove('cat-toy');
      root.remove();
      root = null;
      places = [];
    },
  };
}
export default createCatToy();
