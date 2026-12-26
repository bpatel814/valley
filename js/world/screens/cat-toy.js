import router, { homeButton, muteButton } from '../router.js';
import { openPicnic } from '../beach-picnic.js';
import { paintKit } from '../river-paint.js';
import sfx from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import settings from '../../state/settings.js';
import progress from '../../state/progress.js';
import db from '../../state/db.js';
import { readVoyage, patchVoyage } from '../../state/voyage.js';
import {
  HIDE_ROOMS as scenes,
  roomSpots,
  levelPlan,
  HIDER_PARTS,
  HIDE_REACTIONS,
  HIDE_MEMORY_KEY,
  cleanHideMemory,
  freshHideMemory,
  rememberHider,
  rememberHerPlace,
  afterRound,
  pickHidingPlaces,
  seekerPlan,
} from '../../data/hide-rooms.js';
import { PEOPLE, TOYS, personPose } from '../../data/people.js';
import { paintedPoses } from '../../data/people-poses.js';
import { christmasActive, christmasArt, snowySeason } from '../../data/season.js';

const ART = 'assets/art/final/';
const hideArt = (name) => ART + 'hide/' + name + '.webp';
const riverArt = (name) => ART + 'riverlight/' + name + '.webp';
// The same rooms, hit areas and ids that the family remembers. At home she
// drapes her sail over the armchair. Outside it travels with the game.
const clothPlaces = {
  hearth: ['chair'], garden: ['can', 'snowman'], meadow: ['den'], beach: ['castle'],
};
function voyageNook(spot, room, page) {
  if (!page || !clothPlaces[room]?.includes(spot.id)) return spot;
  const basket = room === 'hearth' && page.spot === 'basket';
  return { ...spot, cloth: true, basket, label: 'my sail on ' + (basket ? 'the picnic basket' : spot.label) };
}
const propArt = (src) => src.startsWith('winter/') ? ART + src + '.webp' : hideArt(src);
function dressSail(page, { basket, prop: stand }) {
  const prop = document.createElement('span');
  prop.className = 'hide-prop shore-fort' + (basket ? ' shore-basket' : '');
  if (basket) prop.append(image(riverArt('basket')));
  if (stand) prop.append(image(propArt(stand)));
  const cloth = document.createElement('span');
  cloth.className = 'shore-cloth';
  cloth.append(image(riverArt('sail')));
  if (page.ink?.startsWith('data:image/png;base64,')) cloth.append(image(page.ink, 'shore-ink'));
  const marks = document.createElement('canvas');
  marks.width = marks.height = 384;
  // Same thread texture and stroke widths as on the water. The painted
  // sail and the optional picture are the two image layers underneath.
  paintKit(marks.getContext('2d'), {}).cloth(192, 192, 384, page.strokes, false);
  cloth.append(marks);
  prop.append(cloth);
  return prop;
}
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
// Timings of the hiding moment (ms). The count clip (hide_count) is 4.5 s; the room
// opens on its last words, "Ready or not, here I come!".
export const HIDE_TIMING = Object.freeze({ intro: 1500, walk: 950, gap: 1000, count: 6200, open: 1700, nextAfter: 1800, stay: 9000 });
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
/** Mama is always offered as a seeker; two others take turns beside her. */
export function seekersFor(turn, family = PEOPLE.filter((p) => p.id !== 'rayna').map((p) => p.id)) {
  const others = family.filter((id) => id !== 'mama');
  const offset = (turn * 2) % others.length;
  return ['mama', others[offset], others[(offset + 1) % others.length]];
}
const toyIds = { cat: 'chellar', kitty: 'unicorn-kitty', bear: 'bear', pip: 'pip', spider: 'spider' };
const family = PEOPLE.filter((person) => person.id !== 'rayna');
const isPerson = (id) => family.some((p) => p.id === id);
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
function say(key, character) {
  if (!settings.get().muted && speech.isUnlocked?.())
    void Promise.resolve(speech.say(key, { character })).catch(() => {});
}
const calm = () =>
  settings.get().reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const now = () => performance.now();
// Covering their eyes to count: painted for Rayna and six of the family (Dec 9).
export const counts = (id) => !!paintedPoses[id]?.includes('counting');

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
    dim,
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
  let nextTimer, tickTimer, drag, closePicnic, round, search, lastPickNudge = 0;
  let page, snack, visitCloth;
  function packSnack(choice) {
    if (snack === choice) return;
    snack = choice;
    void patchVoyage({ snack: choice });
  }
  let idleLoop, lastTouch = 0, phaseSince = 0, lastNudge = 0;
  let memory = freshHideMemory(),
    saving = Promise.resolve();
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
    phaseSince = now();
  }
  // Whenever she has to choose and does nothing for a while, the choice is offered again.
  function nudge() {
    if (!root || now() - Math.max(lastTouch, phaseSince, lastNudge) < 12000) return;
    const lines = { pick: tucked.length ? 'hide_another' : 'hide_pick', tuck: 'hide_tuck', 'choose-seeker': 'hide_choose_seeker', reveal: 'hide_give_up', rest: 'hide_nap' };
    if (!(phase in lines) && phase !== 'rooms') return;
    lastNudge = now();
    if (lines[phase]) say(lines[phase], search?.who);
    if (phase === 'tuck') places.forEach((p, i) => later(() => jiggle(p.art), i * 160));
    else if (phase === 'reveal') tucked.filter((t) => !t.found).forEach((t) => jiggle(places[t.slot].art, true));
    else (phase === 'rooms' ? doors : phase === 'rest' ? cast : prompt).querySelectorAll('button').forEach((b, i) => later(() => jiggle(b), i * 160));
  }
  function saveMemory() {
    const copy = cleanHideMemory(memory);
    saving = saving.then(() => db.put('kv', HIDE_MEMORY_KEY, copy)).catch(() => {});
    return saving;
  }
  const roomName = () => scenes[roomIndex];
  function clearTurn() {
    timers.forEach(clearTimeout);
    timers.clear();
    closePicnic?.();
    closePicnic = null;
    drag?.ghost?.remove();
    drag = null;
    round = null;
    search = null;
    stage
      .querySelectorAll('.hide-surprise,.hide-peek,.hide-heart,.hide-tucked,.hide-spark,.hide-part,.hide-walker,.hide-counter')
      .forEach((n) => n.remove());
    places.forEach((p) => {
      p.nook.classList.remove('is-hint', 'is-searched', 'is-moved');
      if (p.cloth) p.nook.classList.remove('shore-open');
      p.button.disabled = false;
      p.button.setAttribute('aria-label', 'Look in ' + p.label);
    });
    dim.hidden = true;
    root.classList.remove('is-counting', 'shore-tucked');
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
  function jiggle(node, big = false) {
    if (!calm())
      node?.animate?.(
        big
          ? [
              { transform: 'rotate(0)' },
              { transform: 'rotate(-4deg) scale(1.05)' },
              { transform: 'rotate(4deg) scale(1.03)' },
              { transform: 'rotate(-3deg) scale(1.04)' },
              { transform: 'rotate(0)' },
            ]
          : [
              { transform: 'rotate(0)' },
              { transform: 'rotate(-5deg) scale(1.04)' },
              { transform: 'rotate(4deg)' },
              { transform: 'rotate(0)' },
            ],
        { duration: big ? 700 : 450, composite: 'add' },
      );
  }
  function changeRoom(index, keep = true) {
    roomIndex = index;
    const room = scenes[index],
      src = sceneArt(room, winter);
    root.dataset.room = room;
    scene.src = backdrop.src = src;
    roomDoor.firstChild.src = sceneArt(scenes[(index + 1) % scenes.length], winter);
    picnicDoor.hidden = room !== 'beach';
    if (keep && memory.room !== room) {
      memory.room = room;
      void saveMemory();
    }
    places.forEach((p) => p.nook.remove());
    places = roomSpots(room, winter || (room !== 'hearth' && snowySeason())).map((spot, i) => {
      const p = voyageNook(spot, room, page);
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
      if (p.cloth) {
        art = dressSail(page, p);
        b.append(art);
      } else if (p.prop) {
        art = image(propArt(p.prop), 'hide-prop');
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
      stage.insertBefore(nook, dim);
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
  // ---- The tells -------------------------------------------------------------------
  function showPart(t) {
    const spec = HIDER_PARTS[t.id];
    const p = places[t.slot];
    if (!spec || !p || stage.querySelector(`.hide-part[data-slot="${t.slot}"]`)) return;
    const [x0, y0, x1, y1] = spec.crop;
    const box = button('hide-part', 'Look in ' + p.label, () => tapPlace(t.slot));
    box.dataset.slot = t.slot;
    box.dataset.at = spec.at;
    const img = image(spec.src);
    Object.assign(img.style, {
      width: 100 / (x1 - x0) + '%',
      height: 100 / (y1 - y0) + '%',
      left: (-x0 / (x1 - x0)) * 100 + '%',
      top: (-y0 / (y1 - y0)) * 100 + '%',
    });
    const fit = () => {
      if (img.naturalWidth) box.style.aspectRatio = String(((x1 - x0) * img.naturalWidth) / ((y1 - y0) * img.naturalHeight));
    };
    img.addEventListener('load', fit, { once: true });
    if (img.complete) fit();
    box.append(img);
    // Feet show under the place, a tail out of its side, ears or antlers over its top.
    const side = p.x > 60 ? -1 : 1;
    const at = {
      below: [p.x + side * p.w * 0.12, p.y + p.h * 0.45],
      side: [p.x + side * p.w * 0.42, p.y + p.h * 0.18],
      above: [p.x + side * p.w * 0.1, p.y - p.h * 0.3],
    }[spec.at];
    Object.assign(box.style, { left: at[0] + '%', top: at[1] + '%', height: spec.size + '%' });
    if (spec.at === 'side' && side < 0) box.classList.add('is-flipped');
    stage.insertBefore(box, dim);
  }
  function rustle(t) {
    const p = places[t.slot];
    if (!p) return;
    jiggle(p.art, true);
    sfx.play('halloween_candy');
    const part = stage.querySelector(`.hide-part[data-slot="${t.slot}"]`);
    if (part) jiggle(part);
  }
  function peek(t) {
    const p = places[t.slot];
    for (const other of places) {
      other.nook.querySelector('.hide-peek')?.remove();
      other.nook.classList.remove('is-hint');
    }
    const head = document.createElement('span');
    head.className = 'hide-peek';
    const underSail = t.id === 'cat' && p.cloth;
    head.append(image(underSail ? riverArt('cat-peek') : t.id === 'santa' ? christmasArt('santa-peek') : friend(t.id).art));
    if (p.cloth) head.classList.add('shore-peek');
    p.nook.append(head);
    p.nook.classList.add('is-hint');
    const part = stage.querySelector(`.hide-part[data-slot="${t.slot}"]`);
    part?.classList.add('is-peeking');
    jiggle(p.art);
    sfx.play(t.id === 'cat' ? 'meow' : 'giggle');
    later(() => {
      part?.classList.remove('is-peeking');
      if (head.isConnected) {
        head.remove();
        p.nook.classList.remove('is-hint');
      }
    }, 2600);
  }
  const hiding = () => targets.filter((t) => !foundSlots.has(t.slot));
  function applyTells() {
    if (!round) return;
    stage.querySelectorAll('.hide-part').forEach((n) => {
      if (foundSlots.has(Number(n.dataset.slot))) n.remove();
    });
    places.forEach((p, i) => p.nook.classList.toggle('is-moved', round.tells.has('moved') && hiding().some((t) => t.slot === i)));
    if (round.tells.has('part')) hiding().forEach(showPart);
  }
  function addTell(tell, spoken) {
    if (!round || round.tells.has(tell)) return;
    round.tells.add(tell);
    applyTells();
    const who = hiding();
    if (tell === 'rustle' && who.length) rustle(who[0]);
    if (tell === 'peek' && who.length) peek(who[0]);
    round.beat = now();
    if (spoken) say('hide_tell_' + tell);
  }
  function tick() {
    if (!round || phase !== 'hidden') return;
    const elapsed = (now() - round.clockAt) / 1000;
    for (const [tell, seconds, misses] of round.plan.ladder)
      if (!round.tells.has(tell) && (elapsed >= seconds || round.misses >= misses)) addTell(tell, true);
    const who = hiding();
    if (who.length && now() - round.beat > (round.tells.has('peek') ? 5000 : 4500)) {
      const t = who[round.turn++ % who.length];
      if (round.tells.has('peek')) peek(t);
      else if (round.tells.has('rustle')) rustle(t);
      round.beat = now();
    }
    cancel(tickTimer);
    tickTimer = later(tick, 400);
  }
  function showTargets() {
    trail.replaceChildren();
    targets.forEach((t) => {
      const done = foundSlots.has(t.slot);
      const b = badge(t.id, (done ? 'Greet ' : 'A clue for ') + friend(t.id).label, () => {
        sfx.play(friend(t.id).sound);
        if (done || phase !== 'hidden') return jiggle(b);
        // Asking for a clue is a real help: it brings the next tell straight away.
        const nextTell = round?.plan.ladder.find(([tell]) => !round.tells.has(tell));
        if (nextTell) addTell(nextTell[0], true);
        else peek(t);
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
          } else {
            const t = targets.find((x) => x.slot === slot);
            if (t) rustle(t);
          }
        });
      if (cookies) b.append(image(christmasArt('cookie')));
      else b.append(paw());
      b.hidden = i !== 0;
      b.style.left = startX + (p.x - startX) * f + '%';
      b.style.top = 87 + (p.y - 87) * f + (i % 2 ? 2 : -1) + '%';
      tracks.append(b);
    }
  }
  // ---- Seeking: they hide, she counts, then she looks -------------------------------
  function seek() {
    clearTurn();
    setPhase('ready');
    const n = seekCount++;
    const plan = levelPlan(memory.level);
    let lead = drawFriend();
    if (n % 3 === 1) lead = family[Math.floor(n / 3) % family.length].id;
    if (winter && n % 8 === 3) lead = 'santa';
    if (winter && n % 8 === 6) lead = 'reindeer';
    const extras = shuffle(
      ['cat', 'kitty', 'bear', 'pip', family[(n + 1) % family.length].id].filter((id) => id !== lead),
    );
    const ids = [lead, ...extras].slice(0, plan.hiders);
    const placeIds = places.map((p) => p.id);
    const history = memory.rooms[roomName()];
    const last = places[lastSlot]?.id;
    const chosen = pickHidingPlaces(ids, placeIds, history, last);
    // Chellar remembers their secret on the first visit. Respect the usual
    // no-repeat rule and leave all later turns to the regular hide game.
    if (visitCloth && ids.includes('cat')) {
      const nest = places.find((p) => p.cloth);
      if (nest && nest.id !== last && nest.id !== history?.hid.cat && !chosen.includes(nest.id)) {
        chosen[ids.indexOf('cat')] = nest.id;
      }
      visitCloth = false;
    }
    targets = ids.map((id, i) => ({ id, slot: placeIds.indexOf(chosen[i]) }));
    lastSlot = targets[0].slot;
    const tracking = plan.seen !== 'none' && (lead === 'santa' || (n % 4 === 2 && memory.level <= 3));
    round = { plan, tells: new Set(), misses: 0, totalMisses: 0, peeked: false, clockAt: 0, beat: 0, turn: 0, tracking };
    showTargets();
    // They stand in the room first, so she knows who is about to hide.
    const line = plan.hiders === 3 ? 'hide_three' : plan.hiders === 2 ? 'hide_pair' : lead === 'cat' ? 'hide_chellar' : 'hide_family';
    say(line);
    const walkers = targets.map((t, i) => {
      const w = image(t.id === 'santa' ? christmasArt('santa-wave') : friend(t.id, isPerson(t.id) && winter ? 'christmas-wave' : 'standing').art, 'hide-walker');
      w.style.left = 50 + (i - (targets.length - 1) / 2) * 16 + '%';
      w.dataset.slot = t.slot;
      stage.insertBefore(w, tracks);
      return w;
    });
    const T = HIDE_TIMING;
    const count = plan.seen !== 'watch';
    if (count)
      later(() => {
        root.classList.add('is-counting');
        dim.hidden = false;
        // Eyes closed: a dark shape at most, or nothing at all on the higher rungs.
        walkers.forEach((w) => w.classList.add(plan.seen === 'shadow' ? 'is-shadow' : 'is-gone'));
        // She is the one counting: Rayna covers her eyes in the corner of the dim room.
        if (counts('rayna')) stage.insertBefore(image(personPose('rayna', 'counting'), 'hide-counter'), tracks);
        say('hide_count');
      }, T.intro);
    const start = count ? T.intro + 1000 : T.intro;
    walkers.forEach((w, i) => later(() => walkIn(w, targets[i], plan.seen), start + i * T.gap));
    const walked = start + (targets.length - 1) * T.gap + T.walk + 250;
    const done = count ? Math.max(T.intro + T.count - T.open, walked) : walked + 200;
    later(() => beginSearch(), done);
  }
  function walkIn(w, t, seen) {
    const p = places[t.slot];
    if (!p) return;
    if (seen === 'shadow') w.classList.add('is-shadow');
    if (seen === 'hear' || seen === 'none') w.classList.add('is-gone');
    const to = { left: p.x + '%', top: p.y + p.h / 2 + '%', height: Math.max(10, p.h * 0.9) + '%', opacity: 0.2 };
    const finish = () => {
      w.remove();
      if (seen !== 'none') rustle(t);
    };
    if (calm() || !w.animate) {
      Object.assign(w.style, to);
      later(finish, 400);
      return;
    }
    const from = getComputedStyle(w);
    const anim = w.animate(
      [
        { left: from.left, top: from.top, height: from.height, opacity: from.opacity },
        { left: to.left, top: to.top, height: to.height, opacity: seen === 'watch' ? 1 : 0.8, offset: 0.85 },
        to,
      ],
      { duration: HIDE_TIMING.walk, easing: 'ease-in-out', fill: 'forwards' },
    );
    anim.onfinish = finish;
    later(() => w.isConnected && finish(), HIDE_TIMING.walk + 300);
  }
  function beginSearch() {
    if (!round) return;
    stage.querySelectorAll('.hide-walker,.hide-counter').forEach((n) => n.remove());
    dim.hidden = true;
    root.classList.remove('is-counting');
    setPhase('hidden');
    round.clockAt = now();
    // A first tell of a rustle comes a moment after she opens her eyes.
    round.beat = round.plan.first === 'rustle' ? now() - 3300 : now();
    round.tells.add(round.plan.first);
    applyTells();
    if (round.plan.first === 'moved') say('hide_tell_moved');
    if (round.tracking) leaveTracks(targets[0].slot, targets[0].id === 'santa');
    tick();
  }
  // ---- Found: each one is themselves ----------------------------------------------
  function reactionArt(id, which) {
    const r = HIDE_REACTIONS[id];
    if (id === 'santa') return christmasArt(which === 'tap' ? 'santa-wave' : 'santa-laugh');
    if (!r || !isPerson(id)) return friend(id, 'cheer').art;
    return personPose(id, r[which] || 'cheer');
  }
  function showActor(id, slot, art) {
    const p = places[slot],
      f = friend(id),
      r = HIDE_REACTIONS[id];
    const stowaway = id === 'cat' && p.cloth && phase === 'hidden';
    const portrait = image(art || (stowaway ? riverArt('cat-crouch') : reactionArt(id, 'found')));
    let pets = 0, second = false;
    const greet = isPerson(id) ? familyGreeting() : null;
    const b = button('hide-friend cat-toy-cat', 'Pet ' + f.label, () => {
      // A flurry of taps on Dada used to restart the laugh and hold
      // off her turn indefinitely. Let each greeting finish in place.
      const turn = greet ? greet(now()) : 1;
      if (!turn) return;
      if (turn === 1) {
        const cue = id === 'cat' ? 'purr' : r?.sound || f.sound;
        sfx.play(greet && cue === 'giggle' ? sfx.familyCue(id, 'chime') : cue);
      }
      if (!greet && (phase === 'found' || phase === 'family-found')) {
        cancel(nextTimer);
        nextTimer = later(next, HIDE_TIMING.stay);
      }
      const h = image(sticker('heart'), 'hide-heart');
      b.append(h);
      later(() => h.remove(), 950);
      b.classList.remove('is-running');
      if (id === 'cat') {
        jiggle(portrait);
        if (++pets >= PETS_TO_NAP) {
          portrait.src = CAT_ART.rest;
          b.querySelector('.shore-snack')?.remove();
          if (pets === PETS_TO_NAP) say('living_animal_rest');
        }
        return;
      }
      // A second painted pose for each person: Daddy's duck, Dada's socks, Ba's top.
      if (!art && isPerson(id) && b.firstChild?.tagName === 'IMG') {
        second = !second;
        b.firstChild.src = reactionArt(id, second ? 'tap' : 'found');
      }
      jiggle(b.firstChild);
    });
    b.dataset.friend = id;
    b.append(portrait);
    b.style.setProperty('--origin-x', (p.x - 50) * 0.8 + 'vw');
    b.style.setProperty('--origin-y', (p.y - 60) * 0.7 + 'vh');
    if (id === 'veer' && !art) b.classList.add('is-running');
    cast.replaceChildren(b);
    if (p.cloth) p.nook.classList.add('shore-open');
    if (stowaway) {
      if (!snack) packSnack('biscuit');
      springOut(b, portrait, p);
    }
    sfx.play(sfx.familyCue(id, f.sound));
    remember(id);
    return b;
  }
  function springOut(actor, cat, place) {
    // The snack bounces a beat later than he does and comes to rest in
    // his paws. Use the actual two frames; wide phones letterbox the room.
    const bite = image(hideArt('picnic-' + snack), 'shore-snack');
    actor.classList.add('shore-friend');
    actor.append(bite);
    const pose = (name) => {
      if (bite.isConnected) cat.src = riverArt('cat-' + name);
    };
    if (calm() || !actor.animate) return pose('hug');
    const start = place.art.getBoundingClientRect();
    const end = actor.getBoundingClientRect();
    const dx = start.left + start.width / 2 - end.left - end.width / 2;
    const dy = start.bottom - end.bottom;
    if (dx > 0) actor.classList.add('shore-left');
    const scale = Math.min(0.55, start.height / end.height);
    const frame = (x, y, s, offset, easing = 'linear') => ({
      transform: 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')', offset, easing,
    });
    const height = end.height;
    actor.animate([
      frame(dx, dy, scale, 0, 'ease-in'),
      frame(dx, dy + 0.035 * height, scale, 0.18, 'ease-out'),
      frame(dx * 0.45, dy * 0.45 - 0.44 * height, 0.8, 0.53, 'ease-in'),
      frame(0, 0, 1, 0.87),
      frame(0, 0, 1, 1),
    ], { duration: 800 });
    bite.animate([
      { opacity: 0, transform: 'translate(-60%, 90%) rotate(-20deg)' },
      { opacity: 0, offset: 0.34 },
      { opacity: 1, transform: 'translate(30%, -60%) rotate(20deg)', offset: 0.58 },
      { transform: 'translate(18%, -145%) rotate(40deg)', offset: 0.78, easing: 'ease-in' },
      { opacity: 1, transform: 'none' },
    ], { duration: 1320 });
    later(() => pose('leap'), 145);
    later(() => {
      pose('land');
      if (bite.isConnected) sfx.play('tap');
    }, 690);
    later(() => pose('wow'), 875);
    later(() => pose('reach'), 1090);
    later(() => {
      pose('hug');
      if (bite.isConnected) sfx.play('purr');
    }, 1320);
  }
  function next() {
    if (completed && completed % 6 === 0) return gather();
    if (completed % 3 === 2 && phase !== 'family-found') return chooseToy();
    seek();
  }
  function offerNext() {
    const invitation = completed % 3 === 2 && phase !== 'family-found';
    const resting = completed % 6 === 0;
    // Wait a beat so a second tap meant for the friend never skips the find.
    later(() => {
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
    }, HIDE_TIMING.nextAfter);
    nextTimer = later(next, HIDE_TIMING.stay);
  }
  function found(target) {
    foundSlots.add(target.slot);
    const p = places[target.slot];
    p.nook.querySelector('.hide-peek')?.remove();
    p.nook.classList.remove('is-hint', 'is-moved');
    p.nook.classList.add('is-searched');
    stage.querySelector(`.hide-part[data-slot="${target.slot}"]`)?.remove();
    if (round.tells.has('peek')) round.peeked = true;
    rememberHider(memory, roomName(), target.id, p.id);
    tracks.replaceChildren();
    const actor = showActor(target.id, target.slot);
    say(HIDE_REACTIONS[target.id]?.line || 'hide_there');
    showTargets();
    if (foundSlots.size === targets.length) {
      setPhase('found');
      afterRound(memory, { peeked: round.peeked, misses: round.totalMisses, hiders: targets.length });
      void saveMemory();
      credit(roomName() + '-' + targets.map((t) => t.id).join('-'));
      round = null;
      offerNext();
    } else {
      // The next friend is a fresh search: back to the first tell, clock restarts.
      round.tells = new Set([round.plan.first]);
      round.misses = 0;
      round.clockAt = round.beat = now() + 2200;
      applyTells();
      later(() => actor.remove(), 2200);
    }
  }
  // ---- Her turn ---------------------------------------------------------------------
  function chooseToy(another = false) {
    if (!another) clearTurn();
    setPhase('pick');
    prompt.replaceChildren();
    trail.replaceChildren();
    say(another ? 'hide_another' : 'hide_pick');
    lastPickNudge = now();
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
    const starts = new Map();
    b.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || drag) return;
      starts.set(e.pointerId, [e.clientX, e.clientY]);
      try {
        b.setPointerCapture?.(e.pointerId);
      } catch {
        /* a pointer the browser no longer tracks: the drag still follows moves on the button */
      }
    });
    b.addEventListener('pointermove', (e) => {
      const start = starts.get(e.pointerId);
      if (!start || (drag && drag.pointer !== e.pointerId)) return;
      if (!drag) {
        if (Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 10) return;
        pick(id);
        drag = { pointer: e.pointerId, ghost: image(friend(id).art, 'hide-drag') };
        root.append(drag.ghost);
      }
      Object.assign(drag.ghost.style, { left: e.clientX + 'px', top: e.clientY + 'px' });
    });
    const release = (e) => {
      starts.delete(e.pointerId);
      if (drag?.pointer !== e.pointerId) return;
      drag.ghost.remove();
      drag = null;
      if (e.type === 'pointerup') {
        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('.hide-nook, .hide-part');
        if (hit) tuck(Number(hit.dataset.slot));
        else {
          // Let go between places: the toy hops back and the places glow to show where it can go.
          sfx.play('boing');
          jiggle(b);
          places.forEach((p, i) => later(() => jiggle(p.art), i * 120));
          if (now() - lastPickNudge > 5000) {
            lastPickNudge = now();
            say('hide_tuck');
          }
        }
      }
    };
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
    b.addEventListener('lostpointercapture', release);
  }
  function tuck(slot) {
    if (phase !== 'tuck' || tucked.some((t) => t.slot === slot)) return;
    tucked.push({ id: selected, slot, found: false });
    sfx.play('pop');
    const p = places[slot];
    const packing = selected === 'cat' && p.cloth;
    if (packing && !snack) packSnack('biscuit');
    const peekEl = image(packing ? riverArt('cat-peek') : friend(selected).art, 'hide-tucked');
    if (p.cloth) {
      root.classList.add('shore-tucked');
      peekEl.classList.add('shore-tuck');
      jiggle(p.art);
    }
    p.button.append(peekEl);
    later(() => peekEl.remove(), 850);
    if (tucked.length === 1 && tuckCount % 3 === 2) return chooseToy(true);
    setPhase('choose-seeker');
    prompt.replaceChildren();
    say('hide_choose_seeker');
    for (const id of seekersFor(tuckCount)) {
      const person = PEOPLE.find((x) => x.id === id);
      // Warm the pictures she is about to see so the count never shows an empty space.
      if (counts(id)) new Image().src = personPose(id, 'counting');
      prompt.append(badge(id, 'Ask ' + person.name + ' to look', () => startSearch(id), 'looking'));
    }
  }
  function startSearch(who) {
    if (phase !== 'choose-seeker') return;
    tuckCount++;
    setPhase('family-looking');
    prompt.replaceChildren();
    // Like the real game: the seeker covers their eyes and counts, then comes looking.
    const counting = counts(who);
    const seeker = image(personPose(who, counting ? 'counting' : 'looking'), 'hide-seeker');
    cast.replaceChildren(seeker);
    say(counting ? 'hide_count' : 'hide_look', who);
    if (counting) later(() => (seeker.src = personPose(who, 'looking')), HIDE_TIMING.count - HIDE_TIMING.open);
    const room = memory.rooms[roomName()] || { her: [] };
    const plan = seekerPlan(
      places.map((p) => p.id),
      tucked.map((t) => places[t.slot].id),
      room.her,
    );
    search = { who, seeker, order: plan.order, visited: new Set(), misses: 0, heard: false, first: true, sameAsLast: plan.sameAsLast };
    tease.hidden = false;
    tease.replaceChildren(image(friend(tucked[0].id).art));
    later(searchStep, counting ? HIDE_TIMING.count : 1700);
  }
  function searchStep() {
    if (!search || phase !== 'family-looking') return;
    const left = tucked.filter((t) => !t.found);
    let slot;
    if (search.heard) {
      slot = left[0].slot;
      search.heard = false;
    } else {
      const id = search.order.find((pid) => !search.visited.has(pid));
      slot = places.findIndex((p) => p.id === id);
    }
    if (slot < 0) return giveUp();
    search.visited.add(places[slot].id);
    const p = places[slot];
    search.seeker.style.left = Math.max(17, Math.min(83, p.x)) + '%';
    const hit = left.find((t) => t.slot === slot);
    later(() => {
      if (!search) return;
      const first = search.first;
      search.first = false;
      if (hit) seekerFinds(hit, first && search.sameAsLast ? 'hide_same_place' : 'hide_there');
      else {
        surprise(slot);
        search.misses++;
      }
      if (!search || tucked.every((t) => t.found)) return;
      if (search.misses >= 3 && !search.heard) return later(giveUp, 900);
      later(searchStep, hit ? 2300 : 1200);
    }, 650);
  }
  function seekerFinds(t, line) {
    t.found = true;
    const who = search.who;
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
    say(line, who);
    if (tucked.every((x) => x.found)) finishHerTurn();
  }
  function giveUp() {
    if (!search || phase !== 'family-looking') return;
    if (search.heard) return searchStep();
    setPhase('reveal');
    tease.hidden = true;
    say('hide_give_up', search.who);
    search.seeker.style.left = '50%';
    for (const t of tucked.filter((x) => !x.found)) {
      places[t.slot].button.disabled = false;
      places[t.slot].button.setAttribute('aria-label', 'Show where ' + friend(t.id).label + ' is hiding');
    }
    // If she does not show them, the toy wiggles, then pops out by itself.
    later(() => tucked.filter((x) => !x.found).forEach((t) => places[t.slot].nook.classList.add('is-hint')), 5000);
    later(() => tucked.filter((x) => !x.found).forEach((t) => reveal(t)), 12000);
  }
  function reveal(t) {
    if (phase !== 'reveal' || t.found) return;
    places[t.slot].nook.classList.remove('is-hint');
    jiggle(places[t.slot].art, true);
    seekerFinds(t, 'hide_great_hider');
    // A second toy still hiding: its place glows so she knows there is one more to show.
    tucked.filter((x) => !x.found).forEach((x) => places[x.slot].nook.classList.add('is-hint'));
  }
  function finishHerTurn() {
    if (!search) return;
    tease.hidden = true;
    for (const t of tucked) rememberHerPlace(memory, roomName(), places[t.slot].id);
    void saveMemory();
    setPhase('family-found');
    remember(search.who);
    credit('tucked-' + tucked.map((t) => t.id).join('-') + '-' + search.who);
    search = null;
    offerNext();
  }
  function tapPlace(i) {
    if (phase === 'tuck') return tuck(i);
    if (phase === 'reveal') {
      const t = tucked.find((x) => x.slot === i && !x.found);
      return t ? reveal(t) : surprise(i);
    }
    if (phase === 'pick') {
      // Nothing to hide yet: the toys bounce to show what to pick first.
      sfx.play('tap');
      for (const b of prompt.children) jiggle(b);
      if (now() - lastPickNudge > 5000) {
        lastPickNudge = now();
        say('hide_pick');
      }
      return;
    }
    if (phase === 'family-looking') {
      // Her own toy's place: like the giggle, it gives the toy away. Anywhere else: a surprise.
      if (tucked.some((t) => t.slot === i && !t.found)) return tease.click();
      return surprise(i);
    }
    if (phase === 'choose-seeker') {
      sfx.play('tap');
      jiggle(places[i].art);
      for (const b of prompt.children) jiggle(b);
      return;
    }
    if (phase === 'ready') {
      // They are still hiding: the place only stirs.
      sfx.play('tap');
      return jiggle(places[i].art);
    }
    // After a find (or anywhere else), every place still answers her with a surprise.
    if (phase !== 'hidden') return surprise(i);
    const target = targets.find((t) => t.slot === i);
    if (target && !foundSlots.has(i)) return found(target);
    if (!target) {
      surprise(i);
      if (round) {
        round.misses++;
        round.totalMisses++;
        tick();
      }
    }
  }
  function gather() {
    const returnRoom = roomIndex;
    clearTurn();
    changeRoom(0, false);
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
        isPerson(id) ? (winter ? 'christmas-wave' : 'standing') : 'cheer',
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
  function spark(e) {
    const box = stage.getBoundingClientRect();
    const low = e.clientY - box.top > box.height * 0.62;
    const el = image(low && winter ? christmasArt('snow') : sticker(low ? 'flower' : 'star'), 'hide-spark');
    el.style.left = e.clientX - box.left + 'px';
    el.style.top = e.clientY - box.top + 'px';
    stage.append(el);
    sfx.play(low && winter ? 'snow' : 'twinkle');
    later(() => el.remove(), 950);
  }
  // Browsers synthesize a click only for the primary touch. If that finger
  // is resting, a deliberate second tap still works. A drag (even one that
  // comes back to the start) must never turn into a tap.
  function listenForSecondTap() {
    let tap;
    root.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || e.isPrimary || drag || root.querySelector('.is-carrying')) return;
      const button = e.target.closest('button');
      if (!button || button.matches('.home,.mute,.fullscreen-control')) return;
      tap = { button, id: e.pointerId, x: e.clientX, y: e.clientY };
    }, true);
    root.addEventListener('pointermove', (e) => {
      if (tap?.id === e.pointerId && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) >= 9) tap = null;
    }, true);
    root.addEventListener('pointercancel', (e) => {
      if (tap?.id === e.pointerId) tap = null;
    }, true);
    root.addEventListener('pointerup', (e) => {
      if (tap?.id !== e.pointerId) return;
      const { button, x, y } = tap;
      tap = null;
      if (!drag && !root.querySelector('.is-carrying') && button.isConnected &&
          Math.hypot(e.clientX - x, e.clientY - y) < 9) button.click();
    }, true);
  }
  return {
    id: 'animal-friends',
    async mount(host, params = {}) {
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
        if (phase === 'hidden') spark(e);
      });
      const group = (cls, label) => {
        const g = document.createElement('div');
        g.className = cls;
        g.setAttribute('role', 'group');
        g.setAttribute('aria-label', label);
        return g;
      };
      tracks = group('hide-tracks', 'A trail to follow');
      // Eyes closed: the room goes dim while they hide. Taps only twinkle.
      dim = document.createElement('div');
      dim.className = 'hide-dim';
      dim.hidden = true;
      dim.addEventListener('click', spark);
      stage.append(dim, tracks);
      cast = group('hide-cast', 'Friends in the room');
      trail = group('hide-targets', 'Friends to find');
      prompt = group('hide-picks', 'Your turn');
      doors = group('hide-doors', 'Choose where to play');
      roomDoor = button('hide-room', 'Choose a room', openDoors);
      roomDoor.append(image(sceneArt('garden', winter)));
      const mode = button('hide-turn', 'My turn to hide a toy', () => chooseToy());
      mode.append(image(hideArt('hiding-basket-v1')), image(friend('bear').art));
      tease = button('hide-tease', 'Make the hidden toy giggle', () => {
        for (const t of tucked.filter((x) => !x.found)) {
          jiggle(places[t.slot].art);
          const el = image(friend(t.id).art, 'hide-tucked');
          if (places[t.slot].cloth) el.classList.add('shore-tuck');
          places[t.slot].button.append(el);
          later(() => el.remove(), 600);
        }
        sfx.play('giggle');
        // The seeker hears it and goes straight there next.
        if (search && phase === 'family-looking' && !search.heard) {
          search.heard = true;
          say('hide_hear_giggle', search.who);
        }
      });
      picnicDoor = button('hide-picnic-door', 'Have a beach picnic with my toys', () => {
        clearTurn();
        setPhase('picnic');
        closePicnic = openPicnic(root, seek, packSnack);
      });
      picnicDoor.append(image(hideArt('picnic-blanket')), image(hideArt('hiding-basket-v1')));
      home = homeButton();
      mute = muteButton();
      root.append(cast, trail, prompt, mode, roomDoor, doors, tease, picnicDoor, home, mute);
      host.append(root);
      root.addEventListener('pointerdown', () => (lastTouch = now()), true);
      listenForSecondTap();
      idleLoop = setInterval(nudge, 1000);
      // For checks that play it like a child (read-only).
      root._hide = () => ({
        level: memory.level,
        targets: targets.map((t) => ({ ...t, found: foundSlots.has(t.slot) })),
        tells: round ? [...round.tells] : [],
        tucked: tucked.map((t) => ({ ...t })),
        visited: search ? [...search.visited] : [],
      });
      // The room she left, how good a finder she is, and where everyone hid.
      const mine = root;
      const voyage = readVoyage().catch(() => null);
      try {
        const saved = await Promise.race([
          db.getStrict('kv', HIDE_MEMORY_KEY),
          new Promise((resolve) => setTimeout(() => resolve(undefined), 1500)),
        ]);
        memory = saved ? cleanHideMemory(saved) : freshHideMemory(past.length);
      } catch {
        memory = freshHideMemory(past.length);
      }
      const trip = await Promise.race([voyage, new Promise((resolve) => setTimeout(resolve, 500))]);
      if (root !== mine) return;
      page = trip?.book?.[0];
      snack = trip?.snack;
      visitCloth = !!page;
      if (page) {
        for (const pose of ['crouch', 'leap', 'land', 'wow', 'peek', 'reach', 'hug']) {
          new Image().src = riverArt('cat-' + pose);
        }
      }
      changeRoom(Math.max(0, scenes.indexOf(memory.room)), false);
      // She has to see the room before anyone hides in it (a cached painting decodes at once).
      await Promise.race([
        scene.decode?.().catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
      if (root !== mine) return;
      if (counts('rayna')) new Image().src = personPose('rayna', 'counting');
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
      clearInterval(idleLoop);
      void saveMemory();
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

// Each find gets its own greetings. Only the first has a sound.
// Resting fingers and repeated taps cannot spend the next greeting early.
export function familyGreeting() {
  let count = 0, ready = 0;
  return (time) => {
    if (count >= 3 || time < ready) return 0;
    ready = time + 1100;
    return ++count;
  };
}
