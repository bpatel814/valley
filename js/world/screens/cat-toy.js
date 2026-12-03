import router, { homeButton, muteButton } from '../router.js';
import { openPicnic } from '../beach-picnic.js';
import sfx from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import settings from '../../state/settings.js';
import progress from '../../state/progress.js';
import { HIDE_ROOMS as scenes, roomSpots } from '../../data/hide-rooms.js';
import { PEOPLE, TOYS, personPose } from '../../data/people.js';
import { christmasActive, christmasArt, snowySeason } from '../../data/season.js';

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
function sceneArt(room, winter) {
  if (room === 'meadow' && (winter || snowySeason())) return ART + 'winter/orchard.webp';
  if (!winter && snowySeason() && room !== 'hearth') {
    return ART + 'winter/' + (room === 'garden' ? 'hide-garden' : room) + '.webp';
  }
  return (winter ? winterArt : hideArt)(room);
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
  if (!settings.get().muted && speech.isUnlocked?.())
    void Promise.resolve(speech.say(key)).catch(() => {});
}
const calm = () =>
  settings.get().reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function createCatToy() {
  let root,
    stage,
    backdrop,
    scene,
    trail,
    prompt,
    cast,
    doors,
    roomDoor,
    picnicDoor,
    tease,
    tracks,
    home,
    mute;
  let places = [],
    targets = [],
    foundSlots = new Set(),
    tucked = [],
    played = [];
  let roomIndex = 0,
    seekCount = 0,
    tuckCount = 0,
    completed = 0,
    surpriseTurn = 0,
    lastSlot = -1;
  let phase = '',
    selected = '',
    attempt = '',
    winter = false,
    drawFriend;
  let clueTimer, nextTimer, drag, closePicnic;
  const timers = new Set();
  function later(fn, delay) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (root) fn();
    }, delay);
    timers.add(timer);
    return timer;
  }
  function cancel(timer) {
    clearTimeout(timer);
    timers.delete(timer);
  }
  function setPhase(value) {
    phase = root.dataset.phase = value;
  }
  function clearTurn() {
    timers.forEach(clearTimeout);
    timers.clear();
    closePicnic?.();
    closePicnic = null;
    drag?.ghost?.remove();
    drag = null;
    stage
      .querySelectorAll('.hide-surprise,.hide-peek,.hide-heart,.hide-tucked,.hide-spark')
      .forEach((n) => n.remove());
    places.forEach((p) => {
      p.nook.classList.remove('is-hint', 'is-searched');
      p.button.disabled = false;
      p.button.setAttribute('aria-label', 'Look in ' + p.label);
    });
    trail.replaceChildren();
    prompt.replaceChildren();
    tracks.replaceChildren();
    cast.replaceChildren();
    tease.hidden = true;
    doors.hidden = true;
    selected = '';
    tucked = [];
    targets = [];
    foundSlots = new Set();
    attempt =
      'hide-' +
      (globalThis.crypto?.randomUUID?.() ||
        Date.now().toString(36) + Math.random().toString(36).slice(2));
  }
  function credit(key) {
    completed++;
    void progress.recordPlay('hide', key, attempt).catch(() => {});
  }
  function remember(id) {
    played = [...played.filter((p) => p !== id), id];
  }
  function badge(id, label, action, pose) {
    const f = friend(id, pose);
    const b = button('hide-token', label, action);
    b.dataset.who = id;
    b.append(image(f.art));
    return b;
  }
  function jiggle(node) {
    if (!calm())
      node?.animate?.(
        [
          { transform: 'rotate(0)' },
          { transform: 'rotate(-5deg) scale(1.04)' },
          { transform: 'rotate(4deg)' },
          { transform: 'rotate(0)' },
        ],
        { duration: 450 },
      );
  }
  function changeRoom(index) {
    roomIndex = index;
    const room = scenes[index],
      src = sceneArt(room, winter);
    root.dataset.room = room;
    scene.src = backdrop.src = src;
    roomDoor.firstChild.src = sceneArt(scenes[(index + 1) % scenes.length], winter);
    picnicDoor.hidden = room !== 'beach';
    places.forEach((p) => p.nook.remove());
    places = roomSpots(room, winter || (room !== 'hearth' && snowySeason())).map((p, i) => {
      const nook = document.createElement('div');
      nook.className = 'hide-nook';
      nook.dataset.slot = i;
      Object.assign(nook.style, {
        left: p.x + '%',
        top: p.y + '%',
        width: p.w + '%',
        height: p.h + '%',
      });
      const b = button('cat-toy-place', 'Look in ' + p.label, () => tapPlace(i));
      b.dataset.place = p.id;
      let art;
      if (p.prop) {
        art = image(
          p.prop.startsWith('winter/') ? ART + p.prop + '.webp' : hideArt(p.prop),
          'hide-prop',
        );
        b.append(art);
      } else {
        // A matching crop moves with the tap so the painted object itself stirs.
        const crop = document.createElement('span');
        crop.className = 'hide-crop';
        art = image(src);
        Object.assign(art.style, {
          left: 50 - (p.x * 100) / p.w + '%',
          top: 50 - (p.y * 100) / p.h + '%',
          height: 10000 / p.h + '%',
          width: 10000 / p.w + '%',
        });
        crop.append(art);
        b.append(crop);
        art = crop;
      }
      const mark = document.createElement('span');
      mark.className = 'hide-mark';
      mark.setAttribute('aria-hidden', 'true');
      mark.append(paw());
      b.append(mark);
      nook.append(b);
      stage.append(nook);
      return { ...p, nook, button: b, art };
    });
  }
  function paw() {
    const el = document.createElement('i');
    el.className = 'hide-paw';
    for (let n = 0; n < 4; n++) el.append(document.createElement('b'));
    return el;
  }
  function surprise(i) {
    const p = places[i],
      s = surpriseFor(surpriseTurn++);
    p.nook.querySelector('.hide-surprise')?.remove();
    const el = image(s.art, 'hide-surprise');
    p.nook.append(el);
    p.nook.classList.add('is-searched');
    sfx.play(s.sound);
    jiggle(p.art);
    later(() => el.remove(), 1500);
  }
  function peek(slot) {
    if (phase !== 'hidden') return;
    const target =
      targets.find((t) => t.slot === slot && !foundSlots.has(slot)) ||
      targets.find((t) => !foundSlots.has(t.slot));
    if (!target) return;
    for (const place of places) {
      place.nook.querySelector('.hide-peek')?.remove();
      place.nook.classList.remove('is-hint');
    }
    const place = places[target.slot];
    const head = document.createElement('span');
    head.className = 'hide-peek';
    head.append(image(target.id === 'santa' ? christmasArt('santa-chimney') : friend(target.id).art));
    place.nook.querySelector('.hide-peek')?.remove();
    place.nook.append(head);
    place.nook.classList.add('is-hint');
    jiggle(place.art);
    later(() => {
      if (head.isConnected) {
        head.remove();
        place.nook.classList.remove('is-hint');
      }
    }, 2300);
    cancel(clueTimer);
    clueTimer = later(peek, 5000);
  }
  function showTargets() {
    trail.replaceChildren();
    targets.forEach(({ id, slot }) => {
      const done = foundSlots.has(slot);
      const b = badge(id, (done ? 'Greet ' : 'A clue for ') + friend(id).label, () => {
        sfx.play(friend(id).sound);
        if (done) jiggle(b);
        else peek(slot);
      });
      b.classList.toggle('is-found', done);
      trail.append(b);
    });
  }
  function leaveTracks(slot, cookies) {
    tracks.replaceChildren();
    const p = places[slot],
      startX = p.x < 50 ? 76 : 24;
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      const f = (i + 1) / (steps + 1),
        b = button('hide-track', cookies ? 'Follow the cookie crumbs' : 'Follow the pawprints', () => {
          sfx.play(cookies ? 'pop' : 'purr');
          b.hidden = true;
          if (b.nextElementSibling) {
            b.nextElementSibling.hidden = false;
            jiggle(b.nextElementSibling);
          } else peek(slot);
        });
      if (cookies) b.append(image(christmasArt('cookie')));
      else b.append(paw());
      b.hidden = i !== 0;
      b.style.left = startX + (p.x - startX) * f + '%';
      b.style.top = 87 + (p.y - 87) * f + (i % 2 ? 2 : -1) + '%';
      tracks.append(b);
    }
  }
  function seek() {
    clearTurn();
    setPhase('hidden');
    const n = seekCount++,
      first = nextHidingPlace(lastSlot, Math.random, places.length);
    lastSlot = first;
    const slots = [first, ...shuffle(places.map((_, i) => i).filter((i) => i !== first))];
    let lead = drawFriend();
    if (n % 3 === 1) lead = family[Math.floor(n / 3) % family.length].id;
    if (winter && n % 8 === 3) lead = 'santa';
    if (winter && n % 8 === 6) lead = 'reindeer';
    const width = n % 6 === 5 ? 3 : n % 3 === 2 ? 2 : 1;
    const extras = shuffle(
      ['cat', 'kitty', 'bear', 'pip', family[(n + 1) % family.length].id].filter((id) => id !== lead),
    );
    targets = [lead, ...extras].slice(0, width).map((id, i) => ({ id, slot: slots[i] }));
    showTargets();
    const tracking = lead === 'santa' || n % 4 === 2;
    say(
      tracking
        ? lead === 'santa'
          ? 'hide_crumbs'
          : 'hide_tracks'
        : width === 3
          ? 'hide_three'
          : width === 2
            ? 'hide_pair'
            : lead === 'cat'
              ? 'hide_chellar'
              : 'hide_family',
    );
    if (tracking) leaveTracks(first, lead === 'santa');
    clueTimer = later(peek, tracking ? 6900 : 1600);
  }
  function showActor(id, slot, art) {
    const p = places[slot],
      f = friend(id),
      person = family.some((v) => v.id === id);
    const b = button('hide-friend cat-toy-cat', 'Pet ' + f.label, () => {
      sfx.play(id === 'cat' ? 'purr' : f.sound);
      jiggle(b.firstChild);
      if (phase === 'found' || phase === 'family-found') {
        cancel(nextTimer);
        nextTimer = later(next, 7400);
      }
      const h = image(sticker('heart'), 'hide-heart');
      b.append(h);
      later(() => h.remove(), 950);
      if (id === 'cat' && ++pets >= PETS_TO_NAP) {
        b.firstChild.src = CAT_ART.rest;
        if (pets === PETS_TO_NAP) say('living_animal_rest');
      }
    });
    let pets = 0;
    b.dataset.friend = id;
    const poses = {
      mama: 'clapping',
      daddy: 'catching',
      dada: 'laughing',
      hiralba: 'wave',
      ba: 'clapping',
    };
    b.append(image(art || friend(id, winter && person ? 'christmas-wave' : poses[id] || 'cheer').art));
    b.style.setProperty('--origin-x', (p.x - 50) * 0.8 + 'vw');
    b.style.setProperty('--origin-y', (p.y - 60) * 0.7 + 'vh');
    cast.replaceChildren(b);
    sfx.play(sfx.familyCue(id, f.sound));
    remember(id);
    return b;
  }
  function next() {
    if (completed && completed % 6 === 0) return gather();
    if (completed % 3 === 2 && phase !== 'family-found') return chooseToy();
    seek();
  }
  function offerNext() {
    const invitation = completed % 3 === 2 && phase !== 'family-found';
    const resting = completed % 6 === 0;
    const b = button(
      'hide-next',
      resting
        ? 'Curl up with the friends you found'
        : invitation
          ? 'My turn to hide Bear'
          : 'Find the next friend',
      next,
    );
    b.append(
      image(resting ? CAT_ART.rest : invitation ? friend('bear').art : friend('cat').art),
      image(ART + 'ui/arrow_right.webp'),
    );
    prompt.replaceChildren(b);
    nextTimer = later(next, 7400);
  }
  function found(target) {
    foundSlots.add(target.slot);
    places[target.slot].nook.querySelector('.hide-peek')?.remove();
    places[target.slot].nook.classList.remove('is-hint');
    places[target.slot].nook.classList.add('is-searched');
    cancel(clueTimer);
    tracks.replaceChildren();
    const actor = showActor(target.id, target.slot);
    showTargets();
    if (foundSlots.size === targets.length) {
      setPhase('found');
      credit(scenes[roomIndex] + '-' + targets.map((t) => t.id).join('-'));
      offerNext();
    } else {
      later(() => actor.remove(), 1700);
      clueTimer = later(peek, 1900);
    }
  }
  function chooseToy(another = false) {
    if (!another) clearTurn();
    setPhase('pick');
    prompt.replaceChildren();
    trail.replaceChildren();
    say(another ? 'hide_another' : 'hide_pick');
    for (const id of ['bear', 'kitty', 'cat'].filter((id) => !tucked.some((t) => t.id === id))) {
      const b = badge(id, 'Hide ' + friend(id).label, () => pick(id));
      dragToy(b, id);
      prompt.append(b);
    }
  }
  function pick(id) {
    if (!['pick', 'tuck'].includes(phase)) return;
    const first = phase === 'pick';
    selected = id;
    setPhase('tuck');
    for (const b of prompt.children) b.setAttribute('aria-pressed', String(b.dataset.who === id));
    for (const [i, p] of places.entries()) {
      p.button.disabled = tucked.some((t) => t.slot === i);
      p.button.setAttribute('aria-label', 'Hide ' + friend(id).label + ' in ' + p.label);
    }
    if (first) say('hide_tuck');
  }
  function dragToy(b, id) {
    b.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || drag) return;
      drag = { pointer: e.pointerId, x: e.clientX, y: e.clientY };
      b.setPointerCapture?.(e.pointerId);
    });
    b.addEventListener('pointermove', (e) => {
      if (
        drag?.pointer !== e.pointerId ||
        (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10)
      )
        return;
      if (!drag.ghost) {
        pick(id);
        drag.ghost = image(friend(id).art, 'hide-drag');
        root.append(drag.ghost);
      }
      Object.assign(drag.ghost.style, { left: e.clientX + 'px', top: e.clientY + 'px' });
    });
    const release = (e) => {
      if (drag?.pointer !== e.pointerId) return;
      const moving = !!drag.ghost;
      drag.ghost?.remove();
      drag = null;
      if (moving && e.type === 'pointerup') {
        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('.hide-nook');
        if (hit) tuck(Number(hit.dataset.slot));
      }
    };
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
  }
  function tuck(slot) {
    if (phase !== 'tuck' || tucked.some((t) => t.slot === slot)) return;
    tucked.push({ id: selected, slot });
    sfx.play('pop');
    const p = places[slot],
      peek = image(friend(selected).art, 'hide-tucked');
    p.button.append(peek);
    later(() => peek.remove(), 850);
    if (tucked.length === 1 && tuckCount % 3 === 2) return chooseToy(true);
    setPhase('choose-seeker');
    prompt.replaceChildren();
    say('hide_choose_seeker');
    const offset = (tuckCount * 2) % family.length;
    for (let n = 0; n < 3; n++) {
      const person = family[(offset + n) % family.length];
      prompt.append(
        badge(person.id, 'Ask ' + person.name + ' to look', () => startSearch(person.id), 'looking'),
      );
    }
  }
  function startSearch(who) {
    if (phase !== 'choose-seeker') return;
    tuckCount++;
    setPhase('family-looking');
    prompt.replaceChildren();
    say('hide_look');
    const seeker = image(personPose(who, 'looking'), 'hide-seeker');
    cast.replaceChildren(seeker);
    const wrong = shuffle(places.map((_, i) => i).filter((i) => !tucked.some((t) => t.slot === i)));
    const visit = (slot, miss) => {
      const p = places[slot];
      seeker.style.left = Math.max(17, Math.min(83, p.x)) + '%';
      if (miss) surprise(slot);
      else jiggle(p.art);
    };
    tease.hidden = false;
    tease.replaceChildren(image(friend(tucked[0].id).art));
    later(() => visit(wrong[0], true), 900);
    later(() => visit(wrong[1], true), 2750);
    tucked.forEach((t, i) =>
      later(
        () => {
          visit(t.slot, false);
          remember(t.id);
          const pose =
            t.id === 'bear' && who === 'daddy'
              ? personPose('daddy', winter ? 'christmas-found-bear' : 'found-bear')
              : t.id === 'bear' && who === 'mama' && winter
                ? christmasArt('mama-finds-bear')
                : '';
          const actor = showActor(t.id, t.slot, pose);
          if (!pose) {
            actor.classList.add('hide-duet');
            actor.prepend(image(personPose(who, winter ? 'christmas-wave' : 'cheer')));
          }
          if (i === tucked.length - 1) {
            tease.hidden = true;
            setPhase('family-found');
            remember(who);
            say('hide_there');
            credit('tucked-' + tucked.map((t) => t.id).join('-') + '-' + who);
            offerNext();
          }
        },
        4950 + i * 2200,
      ),
    );
  }
  function tapPlace(i) {
    if (phase === 'tuck') return tuck(i);
    if (phase !== 'hidden') return;
    const target = targets.find((t) => t.slot === i);
    if (target && !foundSlots.has(i)) return found(target);
    if (!target) {
      surprise(i);
      cancel(clueTimer);
      clueTimer = later(peek, 900);
    }
  }
  function gather() {
    const returnRoom = roomIndex;
    clearTurn();
    changeRoom(0);
    setPhase('rest');
    const ids = [
      'cat',
      ...played.filter((id) => id !== 'cat' && (winter || !['santa', 'reindeer'].includes(id))),
    ];
    for (const id of ids) {
      const b = badge(
        id,
        id === 'cat' ? 'Wake Chellar and play again' : 'Greet ' + friend(id).label,
        () => {
          if (id === 'cat') {
            changeRoom(returnRoom);
            seek();
          } else {
            jiggle(b);
            sfx.play(friend(id).sound);
          }
        },
        family.some((p) => p.id === id) ? (winter ? 'christmas-wave' : 'standing') : 'cheer',
      );
      if (id === 'cat') b.firstChild.src = CAT_ART.rest;
      cast.append(b);
    }
    say('hide_nap');
  }
  function openDoors() {
    clearTurn();
    setPhase('rooms');
    doors.hidden = false;
    doors.replaceChildren();
    scenes.forEach((room, i) => {
      const b = button('hide-destination', 'Play in the ' + room, () => {
        changeRoom(i);
        seek();
      });
      b.append(image(sceneArt(room, winter)));
      doors.append(b);
    });
    const b = button('hide-destination hide-blanket', 'Visit the friends you found', gather);
    b.append(image(hideArt('picnic-blanket')), image(CAT_ART.rest));
    doors.append(b);
  }
  return {
    id: 'animal-friends',
    mount(host, params = {}) {
      host.classList.add('cat-toy');
      root = document.createElement('div');
      root.className = 'cat-toy-scene';
      root.setAttribute('aria-label', 'Hide and seek with Chellar');
      winter = christmasActive(settings.get());
      root.dataset.season = winter ? 'christmas' : 'everyday';
      const past = (progress.get().journey?.keepsakes || []).filter((k) => k.kind === 'hide');
      const valid = new Set([...Object.keys(toyIds), ...family.map((p) => p.id), 'santa', 'reindeer']);
      played = [];
      past.forEach((k) =>
        String(k.key)
          .split('-')
          .slice(1)
          .filter((id) => valid.has(id))
          .forEach(remember),
      );
      tuckCount = past.filter((k) => k.key.startsWith('tucked-')).length;
      seekCount = past.length - tuckCount;
      completed = 0;
      surpriseTurn = past.length * 2;
      lastSlot = -1;
      drawFriend = friendRounds();
      backdrop = image(sceneArt('hearth', winter), 'hide-backdrop');
      root.append(backdrop);
      stage = document.createElement('div');
      stage.className = 'cat-toy-stage';
      root.append(stage);
      scene = image(sceneArt('hearth', winter), 'hide-painting');
      stage.append(scene);
      scene.addEventListener('click', (e) => {
        if (phase !== 'hidden') return;
        const box = stage.getBoundingClientRect();
        const low = e.clientY - box.top > box.height * 0.62;
        const spark = image(
          low && winter ? christmasArt('snow') : sticker(low ? 'flower' : 'star'),
          'hide-spark',
        );
        spark.style.left = e.clientX - box.left + 'px';
        spark.style.top = e.clientY - box.top + 'px';
        stage.append(spark);
        sfx.play(low && winter ? 'snow' : 'twinkle');
        later(() => spark.remove(), 950);
      });
      const group = (cls, label) => {
        const g = document.createElement('div');
        g.className = cls;
        g.setAttribute('role', 'group');
        g.setAttribute('aria-label', label);
        return g;
      };
      tracks = group('hide-tracks', 'A trail to follow');
      stage.append(tracks);
      cast = group('hide-cast', 'Friends in the room');
      trail = group('hide-targets', 'Friends to find');
      prompt = group('hide-picks', 'Your turn');
      doors = group('hide-doors', 'Choose where to play');
      roomDoor = button('hide-room', 'Choose a room', openDoors);
      roomDoor.append(image(sceneArt('garden', winter)));
      const mode = button('hide-turn', 'My turn to hide a toy', () => chooseToy());
      mode.append(image(hideArt('hiding-basket-v1')), image(friend('bear').art));
      tease = button('hide-tease', 'Make the hidden toy giggle', () => {
        for (const t of tucked) {
          jiggle(places[t.slot].art);
          const el = image(friend(t.id).art, 'hide-tucked');
          places[t.slot].button.append(el);
          later(() => el.remove(), 600);
        }
        sfx.play('giggle');
      });
      picnicDoor = button('hide-picnic-door', 'Have a beach picnic with my toys', () => {
        clearTurn();
        setPhase('picnic');
        closePicnic = openPicnic(root, seek);
      });
      picnicDoor.append(image(hideArt('picnic-blanket')), image(hideArt('hiding-basket-v1')));
      home = homeButton();
      mute = muteButton();
      root.append(cast, trail, prompt, mode, roomDoor, doors, tease, picnicDoor, home, mute);
      host.append(root);
      changeRoom(0);
      if (params.hideTurn) chooseToy();
      else seek();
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
      clearTurn();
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
