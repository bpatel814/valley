import { kiteArt, openKiteRoof, paintJanuarySky } from './kite-rooftop.js';
import { christmasActive, christmasArt, seasonNow, seasonPreview, valleyLandscape } from '../data/season.js';
import { PEOPLE, personPose } from '../data/people.js';
import progress from '../state/progress.js';
import settings from '../state/settings.js';
import session from '../state/session.js';
import sfx from '../audio/sfx.js';
import speech from '../audio/speech.js';
import { paintWayBack, paintClose } from './way-back.js';
import { VALLEY_THINGS } from './valley-places.js';
import { shareMilk } from './family-christmas.js';

const artRoot = 'assets/art/final/';
const ornaments = ['ornament-red', 'ornament-blue', 'ornament-gold', 'ornament-heart'];
const giftsByDay = [...ornaments, 'bell', 'stocking', 'gingerbread'];
const family = PEOPLE.filter(person => person.id !== 'rayna');
const dayNumber = date => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
/** Whose turn it is to bring something today, and who would come if they cannot. */
export const visitorsFrom = (date = seasonNow()) => family.map((_, i) => family[(dayNumber(date) + i) % family.length].id);
const flower = artRoot + 'props/counting-flower.webp';
const hash = value => Array.from(value).reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const rows = () => Array.isArray(progress.get().journey?.keepsakes) ? progress.get().journey.keepsakes : [];
const reduced = () => !!settings.get().reducedMotion || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const IDLE_MS = 20000;
// The star sits on the tip of the tree; new ornaments hang below it.
const STAR_SPOT = { x: .5, y: .075 };
const ORNAMENT_TOP = .13;

// Daily lights: one painted swag of bulbs for each day she visits this winter, wound
// from the top of the tree down. 23 swags fill the tree, so a child who comes every
// day of December has the whole tree lit by Christmas Eve.
const SWAG = .1745; // one swag's width as a share of the tree's width
const LIGHT_SPOTS = Array.from({ length: 8 }, (_, tier) => {
  const y = .2 + tier * .078;
  const n = Math.max(1, Math.round((.07 + y * .43) * 2 * .9 / SWAG));
  const dir = tier % 2 ? -1 : 1;
  return Array.from({ length: n }, (_, k) => {
    const step = dir > 0 ? k : n - 1 - k;
    const offset = step - (n - 1) / 2;
    return { x: .5 + offset * SWAG, y: y + offset * .012 * dir, tilt: 5.5 * dir };
  }).sort((a, b) => dir * (a.x - b.x));
}).flat();

// The newest lights get their moment once a day, not every time the tree opens.
const LIT_KEY = 'valley.treeLightsSeen';
function lightsSeen(mark) {
  try {
    if (mark === undefined) return globalThis.localStorage?.getItem(LIT_KEY) || '';
    globalThis.localStorage?.setItem(LIT_KEY, mark);
  } catch { /* private mode: the moment simply repeats */ }
  return '';
}

function node(tag, cls) {
  const el = document.createElement(tag);
  el.className = cls;
  return el;
}
function image(src, cls = '') {
  const el = node('img', cls);
  el.src = src;
  el.alt = '';
  el.draggable = false;
  return el;
}
function button(label, cls) {
  const el = node('button', cls);
  el.type = 'button';
  el.setAttribute('aria-label', label);
  return el;
}
function paint(row, winter) {
  if (!winter) return flower;
  if (row.kind === 'tree-star') return christmasArt('star');
  if (row.kind === 'visitor') {
    const shape = row.key.split('/')[1];
    return christmasArt(giftsByDay.includes(shape) ? shape : 'ornament-heart');
  }
  return christmasArt(ornaments[hash(row.kind + row.key) % ornaments.length]);
}
function setPosition(el, x, y) {
  el.style.left = (x * 100) + '%';
  el.style.top = (y * 100) + '%';
}
function wiggle(el, big = false) {
  if (!el || reduced()) return;
  el.animate?.(big
    ? [{ rotate: '0deg', scale: '1' }, { rotate: '-9deg', scale: '1.12' }, { rotate: '8deg', scale: '1.12' }, { rotate: '0deg', scale: '1' }]
    : [{ rotate: '0deg' }, { rotate: '-10deg' }, { rotate: '9deg' }, { rotate: '0deg' }], { duration: big ? 620 : 480, easing: 'ease-in-out' });
}

// `who`: the new home says who is free today ({ giver, roof }); without it, today's turn and Dada.
export function keepsakeGarden({ root, field, items, doors = [], dailyVisit, who = {} }) {
  const date = seasonNow();
  const winter = christmasActive(settings.get(), date);
  const january = false; // the old kite roof rests; the new one has a door of its own
  const season = winter ? 'christmas' : january ? 'uttarayan' : 'garden';
  const day = session.today();
  const ordinal = dayNumber(date);
  const visitor = family.find(person => person.id === who.giver) || family[ordinal % family.length];
  const playable = doors.filter(door => door.dataset.destination !== 'piano' && !door.disabled);
  const door = playable.length ? playable[ordinal % playable.length] : null;
  const shape = giftsByDay[ordinal % giftsByDay.length];
  let visitCount = 1;
  let visitKnown = !winter || !dailyVisit;
  // Where she put things this visit, shown at once while the save follows behind.
  const local = new Map();
  // A season preview gets a pretend star that is never saved, so the real one waits
  // for the real Christmas Eve.
  const pretend = [];
  const keyOf = row => String(row.id);
  const spotOf = row => local.get(keyOf(row)) || (Number.isFinite(row.x) && Number.isFinite(row.y) ? { x: row.x, y: row.y } : null);
  const onTree = () => [...rows().filter(row => row && row.season === season && row.kind !== 'morning-gift'), ...pretend];
  const screen = () => onTree().map(row => ({ row, spot: spotOf(row) })).filter(entry => entry.spot)
    .sort((a, b) => (a.row.kind === 'tree-star') - (b.row.kind === 'tree-star'));
  // The Christmas Eve star always goes to the front of the line.
  const unplaced = () => onTree().filter(row => !spotOf(row)).sort((a, b) => (b.kind === 'tree-star') - (a.kind === 'tree-star'));
  const tree = button(winter ? 'Decorate my Christmas tree' : january ? 'Fly kites with Dada' : 'Plant my keepsake garden', 'valley-keepsake-tree' + (season === 'garden' ? ' is-garden' : ''));
  const baseArt = winter ? christmasArt('tree') : january ? kiteArt : artRoot + 'home/soil.webp';
  tree.append(image(baseArt, 'keepsake-base'));
  const baubles = node('span', 'keepsake-miniatures');
  tree.append(baubles);
  const person = button(door ? 'Follow ' + visitor.name + ': ' + door.getAttribute('aria-label') : visitor.name + ' has something for me', 'valley-family-visitor');
  person.append(image(personPose(visitor.id, winter ? 'christmas-wave' : 'standing')));
  const offering = image(winter ? christmasArt(shape) : january ? kiteArt : flower, 'visitor-offering');
  person.append(offering);
  if (door) {
    const route = door.dataset.destination;
    person.dataset.visitorDoor = route;
    const invitation = node('span', 'valley-play-invite');
    const art = VALLEY_THINGS[route];
    invitation.append(image(art.invite || art.layers?.at(-1) || art.art || artRoot + 'characters/' + art.friend + '_idle.webp'));
    person.append(invitation);
  }
  field.append(tree, person);
  items.push({ id: 'keepsake-tree', el: tree }, { id: 'family-visitor', el: person, near:door?.dataset.destination });
  let closeRoof = null;
  let sky = january ? paintJanuarySky(field, date) : null;
  if (january) {
    tree.classList.add('valley-kite-launch');
    tree.append(image(who.roof && who.roof !== 'dada' ? personPose(who.roof, 'kite-cheer') : artRoot+'people/dada/kite-spool.webp','kite-launch-dada'));
  }
  let dialog = null;
  let giftScene = null;
  let alive = true;
  let writing = false;
  let homeStale = false;
  let dialogEnd = null;
  let onVisitKnown = null;
  const hasVisited = () => rows().some(row => row?.kind === 'visitor' && row.day === day);
  const starDay = winter && ((date.getMonth() === 11 && date.getDate() >= 24) || date.getMonth() === 0);
  const morning = winter && date.getMonth() === 11 && date.getDate() === 25;
  const starId = 'star-' + (date.getFullYear() - (date.getMonth() === 0 ? 1 : 0));
  const hasStar = () => onTree().some(row => row.kind === 'tree-star' && row.key === starId);

  function addLights(container, fresh = -1) {
    container.querySelectorAll(':scope > .keepsake-lights').forEach(light => light.remove());
    if (!winter) return;
    const shown = LIGHT_SPOTS.slice(0, Math.min(LIGHT_SPOTS.length, visitCount)).map((spot, i) => {
      const light = image(christmasArt('lights'), 'keepsake-lights' + (i === fresh ? ' is-new' : ''));
      setPosition(light, spot.x, spot.y);
      light.style.setProperty('--tilt', spot.tilt + 'deg');
      return light;
    });
    container.prepend(...shown);
  }

  function updateHome() {
    homeStale = false;
    baubles.replaceChildren();
    if (january) {
      offering.hidden = hasVisited();
      return;
    }
    const placed = screen();
    if (!winter && !placed.length) baubles.append(image(flower, 'garden-first-flower'));
    for (const { row, spot } of placed.slice(-55)) {
      const el = image(paint(row, winter), 'keepsake-mini' + (row.kind === 'tree-star' ? ' is-star' : ''));
      setPosition(el, spot.x, spot.y);
      if (!winter) el.style.zIndex = String(Math.round(spot.y * 100));
      baubles.append(el);
    }
    const pending = unplaced();
    if (pending.length || morning) {
      const incoming = image(pending.length ? paint(pending[0], winter) : christmasArt('gift-closed'), 'keepsake-waiting');
      baubles.append(incoming);
    }
    addLights(baubles);
    offering.hidden = hasVisited();
  }
  const close = () => {
    if (!dialog) return;
    dialogEnd?.();
    dialogEnd = null;
    if (/^(tree|garden|morning|milk)_|^christmas_hello$/.test(speech.lastResolution().key || '') && speech.isSpeaking()) speech.cancel();
    dialog.close();
    dialog.remove();
    dialog = null;
    giftScene = null;
    if (homeStale) updateHome();
    if (alive) tree.focus({preventScroll:true});
  };
  async function open(gift = false) {
    if (dialog || !alive) return;
    const view = node('dialog', 'keepsake-workshop ' + (winter ? 'winter' : 'summer'));
    const landscape = valleyLandscape('map', settings.get());
    if (landscape) view.style.backgroundImage = 'url("' + landscape + '")';
    dialog = view;
    view.setAttribute('aria-label', winter ? 'My Christmas tree' : 'My keepsake garden');
    root.append(view);
    // The same doorway back to the valley as in every game (js/world/way-back.js).
    const back = paintWayBack(button('Back to my valley', 'keepsake-back'), 'valley');
    back.addEventListener('click', close);
    view.append(back);
    view.addEventListener('cancel', event => { event.preventDefault(); close(); });
    view.showModal();
    if (!winter) { const album = albumButton(); if (album) view.append(album); }
    const board = node('div', 'keepsake-board');
    board.setAttribute('role', 'group');
    board.setAttribute('aria-label', winter ? 'Branches for ornaments' : 'Earth for flowers');
    board.append(image(baseArt, 'keepsake-base'));
    const marks = node('div', 'keepsake-marks');
    board.append(marks);
    const tray = button(winter ? 'Choose the next ornament' : 'Choose the next flower', 'keepsake-tray');
    const trayArt = image(flower);
    tray.append(trayArt);
    const helper = button('Ask ' + visitor.name + ' what to do', 'keepsake-helper');
    helper.append(image(personPose(visitor.id, winter ? 'christmas-wave' : 'standing')));
    view.append(board, helper, tray);

    // Talking: one line at a time, only while this tree is open.
    const live = () => dialog === view && view.isConnected;
    let touched = false;
    const talk = key => live() ? speech.say(key) : Promise.resolve();
    // A small confirmation waits for the line already playing (the star's, say) instead
    // of cutting it off, and is dropped if it stops being true meanwhile.
    let pendingLine = 0;
    const talkAfter = (key, still) => {
      clearInterval(pendingLine);
      if (!speech.isSpeaking()) { void talk(key); return; }
      const until = performance.now() + 8000;
      pendingLine = setInterval(() => {
        if (!live() || !still() || performance.now() > until) { clearInterval(pendingLine); return; }
        if (!speech.isSpeaking()) { clearInterval(pendingLine); void talk(key); }
      }, 250);
    };
    const helloKey = () => {
      const next = unplaced()[0];
      if (next?.kind === 'tree-star') return 'tree_star_waiting';
      if (next) return winter ? 'tree_hello_waiting' : 'garden_hello_waiting';
      if (!screen().length) return winter ? 'tree_hello_empty' : 'garden_hello_empty';
      return winter ? 'tree_hello_done' : 'garden_hello_done';
    };

    if (starDay && !hasStar()) {
      if (seasonPreview()) pretend.push({ id: 'pretend-' + starId, kind: 'tree-star', key: starId, pretend: true });
      else void progress.recordPlay('tree-star', starId, starId).then(() => { if (live()) { refreshTray(); homeStale = true; } }, () => {});
    }
    const showGifts = gift && morning && !unplaced().length && !(starDay && !hasStar());

    const markEls = new Map();
    let suppressUntil = 0;
    let trayTaps = 0;
    let emptyTaps = 0;
    function markFor(row, spot) {
      const star = row.kind === 'tree-star';
      const label = star ? 'My Christmas star' : row.kind === 'visitor' ? (winter ? 'Move my visitor ornament' : 'Move my visitor flower')
        : row.kind === 'doctor' ? 'Move my clinic keepsake' : 'Move my ' + row.key;
      const mark = button(label, 'keepsake-mark' + (star ? ' is-star' : ''));
      mark.dataset.keepsake = keyOf(row);
      mark.append(image(paint(row, winter)));
      setMark(mark, spot, star);
      return mark;
    }
    function setMark(mark, spot, star = mark.classList.contains('is-star')) {
      setPosition(mark, spot.x, spot.y);
      // Lower things stand in front, as in a real garden; the star is always in front.
      mark.style.zIndex = String(star ? 200 : 10 + Math.round(spot.y * 100));
    }
    function refreshTray() {
      const next = unplaced()[0];
      tray.hidden = !next;
      view.classList.toggle('has-waiting', !!next);
      tray.classList.toggle('is-star', next?.kind === 'tree-star');
      if (!next) { delete tray.dataset.keepsake; return; }
      const key = keyOf(next);
      if (tray.dataset.keepsake === key) return;
      tray.dataset.keepsake = key;
      trayArt.src = paint(next, winter);
      tray.setAttribute('aria-label', next.kind === 'tree-star' ? 'The Christmas star' : winter ? 'Choose the next ornament' : 'Choose the next flower');
      if (!reduced()) trayArt.animate?.([{ translate:'0 -35%', scale:'.55', opacity:0 }, { translate:'0 0', scale:'1', opacity:1 }], { duration:320, easing:'ease-out' });
    }
    function flyIn(mark, star) {
      if (reduced()) return;
      const from = tray.getBoundingClientRect(), to = mark.getBoundingClientRect();
      const dx = (from.left + from.width / 2) - (to.left + to.width / 2);
      const dy = (from.top + from.height / 2) - (to.top + to.height / 2);
      mark.animate?.([
        { translate: dx + 'px ' + dy + 'px', scale: '1.3' },
        { translate: (dx * .35) + 'px ' + (dy * .35 - (star ? 60 : 24)) + 'px', scale: star ? '1.5' : '1.15', offset: .55 },
        { translate: '0 0', scale: '1' },
      ], { duration: star ? 620 : 280, easing: 'ease-out' });
    }
    function starMoment(mark) {
      sfx.play('sparkle');
      setTimeout(() => { if (live()) sfx.play('chime'); }, 200);
      setTimeout(() => { if (live()) sfx.play('twinkle'); }, 450);
      setTimeout(() => { if (live()) sfx.play('jingle'); }, 820);
      if (!reduced()) {
        setTimeout(() => mark.isConnected && mark.animate?.([{ scale:'1', filter:'brightness(1)' }, { scale:'1.18', filter:'brightness(1.35) drop-shadow(0 0 14px #fff2a0)' }, { scale:'1', filter:'brightness(1)' }], { duration:900, iterations:2, easing:'ease-in-out' }), 640);
      }
      view.classList.add('star-shines');
      setTimeout(() => view.classList.remove('star-shines'), 3600);
      void talk('tree_star_hung');
    }
    function spotFor(row, x, y) {
      if (row.kind === 'tree-star') return { ...STAR_SPOT };
      if (!winter) return { x: clamp(x, .04, .96), y: clamp(y, .42, .57) };
      const top = clamp(y, ORNAMENT_TOP, .88);
      const half = .075 + top * .43;
      return { x: clamp(x, .5 - half, .5 + half), y: top };
    }
    // Where a tapped-again ornament goes by itself: the roomiest place on the tree.
    function roomySpot() {
      const taken = screen().map(entry => entry.spot);
      let best = { x: .5, y: .5 }, room = -1;
      for (let i = 0; i < 40; i++) {
        const y = winter ? .22 + (i % 8) * .08 : .45 + (i % 3) * .05;
        const half = winter ? (.075 + y * .43) * .8 : .42;
        const x = .5 - half + 2 * half * (Math.floor(i / 8) + .5) / 5;
        const near = Math.min(9, ...taken.map(p => Math.hypot((p.x - x) * .72, p.y - y))) - Math.abs(x - .5) * .01;
        if (near > room) { room = near; best = { x, y }; }
      }
      return best;
    }
    // A new one never hides behind one already hanging: it takes the nearest clear spot.
    function clearOf(row, spot) {
      if (row.kind === 'tree-star') return spot;
      const others = screen().filter(entry => keyOf(entry.row) !== keyOf(row)).map(entry => entry.spot);
      const near = (a, b) => winter ? Math.hypot((a.x - b.x) * .72, a.y - b.y) < .075 : Math.abs(a.x - b.x) < .09;
      if (!others.some(other => near(other, spot))) return spot;
      for (const ring of [1, 2, 3]) for (let k = 0; k < 8; k++) {
        const turn = k * Math.PI / 4 + (ring % 2 ? 0 : Math.PI / 8);
        const next = spotFor(row, spot.x + Math.cos(turn) * .085 * ring, spot.y + Math.sin(turn) * .06 * ring);
        if (!others.some(other => near(other, next))) return next;
      }
      return spot;
    }
    // Answer the tap at once; the save follows behind and never blocks the next tap.
    let lastHang = 0;
    function hang(row, x, y, how) {
      const key = keyOf(row);
      const waiting = !spotOf(row);
      const spot = waiting && how !== 'drag' ? clearOf(row, spotFor(row, x, y)) : spotFor(row, x, y);
      lastHang = performance.now();
      local.set(key, spot);
      let mark = markEls.get(key);
      const star = row.kind === 'tree-star';
      if (mark) setMark(mark, spot);
      else {
        mark = markFor(row, spot);
        markEls.set(key, mark);
        marks.append(mark);
        if (how !== 'drag') flyIn(mark, star);
      }
      if (!row.pretend) void progress.placeKeepsake(row.id, spot.x, spot.y).catch(() => {});
      homeStale = true;
      if (star && waiting) starMoment(mark);
      else {
        sfx.play(winter ? 'ding' : 'place');
        if (!reduced()) helper.animate?.([{ transform:'rotate(-3deg)' },{ transform:'translateY(-4%) rotate(3deg)' },{ transform:'none' }], { duration:420 });
      }
      if (waiting) {
        refreshTray();
        if (!unplaced().length && !star) talkAfter(winter ? 'tree_all_hung' : 'garden_all_planted', () => !unplaced().length);
      }
    }
    for (const { row, spot } of screen()) {
      const mark = markFor(row, spot);
      markEls.set(keyOf(row), mark);
      marks.append(mark);
    }
    addLights(marks);
    refreshTray();

    function boardPoint(x, y) {
      const rect = board.getBoundingClientRect();
      return [(x - rect.left) / rect.width, (y - rect.top) / rect.height];
    }
    const findRow = key => onTree().find(row => keyOf(row) === key);
    let drag = null;
    view.addEventListener('pointerdown', event => {
      touched = true;
      const target = event.target.closest('[data-keepsake]');
      if (!target || giftScene || event.isPrimary === false || event.button > 0) return;
      if (target.classList.contains('keepsake-mark') && target.classList.contains('is-star')) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, target, key: target.dataset.keepsake, moved: false };
      try { target.setPointerCapture?.(event.pointerId); } catch { /* synthetic pointers */ }
    });
    view.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) <= 9) return;
      drag.moved = true;
      drag.target.style.translate = (event.clientX - drag.x) + 'px ' + (event.clientY - drag.y) + 'px';
    });
    view.addEventListener('pointercancel', () => { if (drag) drag.target.style.translate = ''; drag = null; });
    view.addEventListener('pointerup', event => {
      if (drag?.id !== event.pointerId) return;
      const { target, key, moved } = drag;
      target.style.translate = '';
      drag = null;
      if (!moved || !live()) return;
      suppressUntil = performance.now() + 450;
      const row = findRow(key);
      const [x, y] = boardPoint(event.clientX, event.clientY);
      if (row && x >= 0 && x <= 1 && y >= 0 && y <= 1) hang(row, x, y, 'drag');
      else if (target === tray) { wiggle(trayArt); void talk(winter ? 'tree_drop_off' : 'garden_drop_off'); }
    });
    const suppressed = () => performance.now() < suppressUntil;
    tray.addEventListener('click', () => {
      if (suppressed() || giftScene) return;
      const next = unplaced()[0];
      if (!next) return;
      emptyTaps = 0;
      // A second tap on the glow hangs it for her: a way forward, never a dead end.
      if (++trayTaps >= 2) { trayTaps = 0; const spot = roomySpot(); hang(next, spot.x, spot.y, 'tray'); return; }
      sfx.play(winter ? 'jingle' : 'twinkle');
      wiggle(trayArt, true);
      board.animate?.([{ filter:'brightness(1)' }, { filter:'brightness(1.12) drop-shadow(0 0 16px #fff6c8)' }, { filter:'brightness(1)' }], { duration:900 });
      void talk(next.kind === 'tree-star' ? 'tree_star_waiting' : winter ? 'tree_tray' : 'garden_tray');
    });
    board.addEventListener('click', event => {
      if (suppressed() || giftScene) return;
      trayTaps = 0;
      // While something waits to be hung, any tap on the tree hangs it there, even a tap
      // that lands on an ornament already hanging.
      const next = unplaced()[0];
      if (next) { emptyTaps = 0; hang(next, ...boardPoint(event.clientX, event.clientY), 'tap'); return; }
      const mark = event.target.closest('.keepsake-mark');
      if (mark) { wiggle(mark, mark.classList.contains('is-star')); sfx.play(mark.classList.contains('is-star') ? 'sparkle' : winter ? 'jingle' : 'twinkle'); return; }
      sfx.play(winter ? 'snow' : 'twinkle');
      // Two taps with nothing to hang: show the way out, but never over a line still playing.
      if (++emptyTaps >= 2 && performance.now() - lastHang > 3000 && !speech.isSpeaking()) { emptyTaps = 0; showWayOut(); }
    });
    // A tap on the snow or grass beside the tree points her back to the waiting ornament.
    let nudgedAt = 0;
    view.addEventListener('click', event => {
      if (giftScene || event.target !== view || suppressed()) return;
      const next = unplaced()[0];
      if (!next || performance.now() - nudgedAt < 5000) return;
      nudgedAt = performance.now();
      wiggle(trayArt, true);
      void talk(next.kind === 'tree-star' ? 'tree_star_waiting' : winter ? 'tree_idle_waiting' : 'garden_idle_waiting');
    });
    function showWayOut() {
      void talk(winter ? 'tree_idle_empty' : 'garden_idle_empty');
      if (reduced()) return;
      back.animate?.([{ scale:'1', boxShadow:'0 0 0 0 #ffd76a00' }, { scale:'1.2', boxShadow:'0 0 0 12px #ffd76acc' }, { scale:'1', boxShadow:'0 0 0 0 #ffd76a00' }], { duration:900, iterations:2 });
      helper.animate?.([{ transform:'rotate(0)' }, { transform:'rotate(-6deg)' }, { transform:'rotate(5deg)' }, { transform:'rotate(0)' }], { duration:700 });
    }
    helper.addEventListener('click', () => {
      if (giftScene) return;
      sfx.play(winter ? 'jingle' : 'kiss');
      if (!reduced()) helper.animate?.([{ transform:'none' }, { transform:'translateY(-6%) rotate(-4deg)' }, { transform:'none' }], { duration:500 });
      const key = helloKey();
      if (/_done$|_empty$/.test(key)) showWayOut(); else { wiggle(trayArt, true); void talk(key); }
    });

    // Quiet for a while: say what to do, at most twice until she touches the screen again.
    let idleTimer = 0, idleCount = 0;
    const poke = () => { clearTimeout(idleTimer); if (idleCount < 2) idleTimer = setTimeout(onIdle, IDLE_MS); };
    function onIdle() {
      if (!live()) return;
      if (document.hidden || speech.isSpeaking()) { poke(); return; }
      idleCount++;
      if (giftScene) giftScene.dispatchEvent(new Event('morning-idle'));
      else if (unplaced()[0]) {
        wiggle(trayArt, true);
        void talk(unplaced()[0].kind === 'tree-star' ? 'tree_star_waiting' : winter ? 'tree_idle_waiting' : 'garden_idle_waiting');
      } else showWayOut();
      poke();
    }
    const awake = () => { idleCount = 0; poke(); };
    view.addEventListener('pointerdown', awake, true);
    poke();
    dialogEnd = () => { clearTimeout(idleTimer); clearInterval(pendingLine); onVisitKnown = null; };

    // Today's new lights get their moment; then the tree says what to do.
    async function greet() {
      if (!visitKnown) await Promise.race([new Promise(done => { onVisitKnown = done; }), new Promise(done => setTimeout(done, 1500))]);
      if (!live()) return;
      if (winter) {
        const newest = Math.min(LIGHT_SPOTS.length, visitCount) - 1;
        const seen = day + ':' + visitCount;
        if (visitKnown && newest >= 0 && lightsSeen() !== seen && visitCount <= LIGHT_SPOTS.length) {
          lightsSeen(seen);
          marks.querySelectorAll(':scope > .keepsake-lights')[newest]?.classList.add('is-new');
          setTimeout(() => { if (live()) sfx.play('twinkle'); }, 250);
          await talk('tree_lights_new');
        }
      }
      if (!live() || touched || giftScene) return;
      const first = helloKey();
      await talk(morning && unplaced().length && first !== 'tree_star_waiting' ? 'morning_invite' : first);
    }
    if (morning) {
      const giftButton = button('Open Christmas presents with my family', 'morning-invite');
      giftButton.append(image(christmasArt('gift-closed')));
      view.append(giftButton);
      giftButton.addEventListener('click', () => showMorning(view, board));
    }
    if (showGifts) showMorning(view, board);
    else void greet();
  }
  function showMorning(view, board) {
    if (giftScene) return;
    view.classList.add('is-morning');
    const scene = node('div', 'morning-family');
    giftScene = scene;
    const live = () => giftScene === scene && dialog === view;
    const talk = key => live() ? speech.say(key) : Promise.resolve();
    const cast = image(christmasArt('santa-wave'), 'morning-person');
    const gift = button('Unwrap the next family present', 'morning-parcel');
    const giftArt = image(christmasArt('gift-closed'));
    gift.append(giftArt);
    const gifts = [
      ['stickers/draw_butterfly.webp','flutter','twinkle'], ['stories/ball.webp','tumble','boing'],
      ['props/scarf-stripes.webp','flutter','giggle'], ['stickers/draw_flower.webp','flutter','chime'],
      ['stickers/draw_heart.webp','tumble','kiss'], ['stickers/meadow_bus.webp','tumble','beep'], ['hide/plush_bear_idle.webp','flutter','giggle'],
    ];
    const play = (el, i) => {
      const [,motion,sound] = gifts[i];
      sfx.play(sound);
      if (!reduced()) el.animate?.(motion === 'tumble'
        ? [{rotate:'0deg'},{rotate:'22deg',translate:'12% -8%'},{rotate:'0deg'}]
        : [{translate:'0 0'},{translate:'-9% -16%',rotate:'-8deg'},{translate:'0 0'}],{duration:620});
    };
    const treasure = button('Play with the surprise inside', 'morning-surprise');
    const treasureArt = image(artRoot + gifts[0][0]);
    treasure.append(treasureArt);
    // Every present she has opened stays under her tree.
    const pile = node('div', 'morning-pile');
    const toyFor = i => {
      const toy = button('Play with my present from ' + family[i].name, 'morning-toy');
      toy.append(image(artRoot + gifts[i][0]));
      toy.addEventListener('click', () => play(toy, i));
      return toy;
    };
    const given = new Set(rows().filter(row => row?.kind === 'morning-gift' && row.day === day).map(row => row.key));
    let index = family.findIndex(member => !given.has(member.id));
    let opened = false;
    for (const [i, member] of family.entries()) if (given.has(member.id) && i !== index) pile.append(toyFor(i));
    treasure.addEventListener('click', () => { if (index >= 0) play(treasure, index); });
    const paintGift = () => {
      const member = family[index];
      cast.src = personPose(member.id, opened ? 'opening-gift' : 'holding-gift');
      giftArt.src = christmasArt(opened ? 'gift-open' : 'gift-closed');
      treasure.hidden = !opened;
      treasureArt.src = artRoot + gifts[index][0];
      gift.setAttribute('aria-label', opened ? 'Give another present' : 'Open a present with ' + member.name);
    };
    function finish(first) {
      scene.classList.add('is-done');
      cast.src = personPose('rayna', 'christmas-wave');
      gift.hidden = true;
      treasure.hidden = true;
      santa.firstChild.src = christmasArt('santa-laugh');
      if (first) {
        sfx.play('hoho');
        if (!reduced()) [...pile.children].forEach((toy, i) => setTimeout(() => toy.isConnected && toy.animate?.([{ translate:'0 0' }, { translate:'0 -24%' }, { translate:'0 0' }], { duration:420 }), 300 + i * 140));
        void talk('morning_done');
      } else void talk('christmas_hello');
      const back = view.querySelector('.keepsake-back');
      if (back && !reduced()) back.animate?.([{ scale:'1' }, { scale:'1.18' }, { scale:'1' }], { duration:900, iterations:2, delay:2600 });
    }
    let nudge = 0;
    const later = () => { clearTimeout(nudge); nudge = setTimeout(() => { if (live() && opened) wiggle(gift, true); }, 7000); };
    gift.addEventListener('click', () => {
      if (index < 0) return;
      const member = family[index];
      if (opened) {
        pile.append(toyFor(index));
        const next = family.findIndex(other => !given.has(other.id));
        opened = false;
        if (next < 0) { index = -1; clearTimeout(nudge); finish(true); return; }
        index = next;
        paintGift();
        void talk('morning_from_' + family[index].id);
        if (!reduced()) cast.animate?.([{ translate:'30% 0', opacity:0 }, { translate:'0 0', opacity:1 }], { duration:420, easing:'ease-out' });
        return;
      }
      opened = true;
      sfx.play('unwrap');
      paintGift();
      if (!reduced()) treasure.animate?.([{ translate:'0 60%', scale:'.4', opacity:0 }, { translate:'0 -12%', scale:'1.15', opacity:1, offset:.7 }, { translate:'0 0', scale:'1' }], { duration:520, easing:'ease-out' });
      setTimeout(() => { if (live() && opened) play(treasure, index); }, 450);
      setTimeout(() => { if (live()) void talk('morning_thanks_' + member.id); }, 1100);
      later();
      if (!given.has(member.id)) {
        given.add(member.id);
        void progress.recordPlay('morning-gift', member.id, 'morning-' + day + '-' + member.id).catch(() => {});
      }
    });
    scene.addEventListener('morning-idle', () => {
      if (index < 0) return;
      wiggle(gift, true);
      void talk(opened ? 'morning_next_idle' : 'morning_idle');
    });
    const santa = button('Make Santa laugh', 'morning-santa');
    santa.append(image(christmasArt('santa-wave')));
    santa.addEventListener('click', () => { santa.firstChild.src = christmasArt('santa-laugh'); sfx.play('hoho'); });
    scene.append(santa, pile, cast, gift, treasure);
    shareMilk(scene, [{ el:santa, name:'Santa', x:.49, y:.42 }], 'cookie');
    view.append(scene);
    if (index < 0) { finish(false); return; }
    paintGift();
    void (async () => {
      await talk('christmas_hello');
      if (live() && !opened && index >= 0) await talk('morning_from_' + family[index].id);
    })();
  }
  function albumButton() {
    const previous = rows().filter(row => row?.season === 'christmas' && row.kind !== 'morning-gift');
    if (!previous.length) return null;
    const album = button('See my Christmas tree picture','kite-album-open');
    album.append(image(artRoot+'home/tree-snapshot.webp'));
    album.addEventListener('click',() => {
      const photo = node('dialog','kite-memory');
      photo.setAttribute('aria-label','My Christmas tree picture');
      const board = node('div','kite-memory-board');
      const placed = previous.filter(row => Number.isFinite(row.x) && Number.isFinite(row.y));
      for (const row of placed) {
        const mark = node('i','');
        const shape = paint(row,true).split('/').pop().replace('.webp','');
        const tile = [...giftsByDay,'star'].indexOf(shape);
        mark.style.backgroundPosition = ((tile%4)*100/3)+'% '+(Math.floor(tile/4)*100)+'%';
        setPosition(mark,row.x,row.y); board.append(mark);
      }
      // Dec 11: put the picture away with the family's close cross, top right.
      const back = paintClose(button('Back from my tree picture','kite-memory-close'));
      back.addEventListener('click',() => photo.close());
      photo.addEventListener('close',() => { photo.remove(); if (album.isConnected) album.focus(); },{once:true});
      photo.append(board,back); (album.closest('dialog') || root).append(photo); photo.showModal();
      void speech.say('garden_album');
    });
    return album;
  }
  tree.addEventListener('click', () => {
    sfx.play(winter ? 'jingle' : 'chime');
    if (january) {
      if (!closeRoof) closeRoof = openKiteRoof(root,{date,showAlbum:albumButton,onClose() {
        closeRoof = null;
        if (alive) { sky?.remove(); sky = paintJanuarySky(field,date); tree.focus({preventScroll:true}); }
      }});
      return;
    }
    void open(morning && !unplaced().length);
  });
  person.addEventListener('click', async () => {
    if (writing) return;
    writing = true;
    try {
      if (!hasVisited()) await progress.recordPlay('visitor', winter ? visitor.id + '/' + shape : visitor.id, 'visitor-' + day);
      if (!alive) return;
      sfx.play(winter ? 'jingle' : 'kiss');
      updateHome();
      if (!door) { await open(); return; }
      if (!reduced()) {
        const from = person.getBoundingClientRect(), to = door.getBoundingClientRect();
        const dx = (to.left + to.width / 2) - (from.left + from.width / 2);
        const dy = to.bottom - from.bottom;
        const walk = person.animate([
          {transform:'translate(0,0)'},
          {transform:`translate(${dx*.45}px,${dy*.45-12}px) rotate(-3deg)`},
          {transform:`translate(${dx}px,${dy}px) scale(.85)`},
        ], {duration:820,easing:'ease-in-out',fill:'forwards'});
        await walk.finished.catch(() => {});
        walk.cancel();
      }
      if (alive && !dialog && door.isConnected) door.click();
    } finally { writing = false; }
  });
  if (winter) dailyVisit?.then(record => {
    if (!alive) return;
    visitCount = Math.min(32, Math.max(1, record.winterDays?.length || 0));
    visitKnown = true;
    updateHome();
    const marks = dialog?.querySelector('.keepsake-marks');
    if (marks && !marks.querySelector('.keepsake-lights.is-new')) addLights(marks);
    onVisitKnown?.();
  }, () => { visitKnown = true; onVisitKnown?.(); });
  updateHome();
  return () => { alive = false; closeRoof?.(); sky?.remove(); close(); };
}
