import { kiteArt, openKiteRoof, paintJanuarySky } from './kite-rooftop.js';
import { christmasActive, christmasArt, seasonNow, uttarayanActive, valleyLandscape } from '../data/season.js';
import { PEOPLE, personPose } from '../data/people.js';
import progress from '../state/progress.js';
import settings from '../state/settings.js';
import session from '../state/session.js';
import sfx from '../audio/sfx.js';
import { iconSVG } from './router.js';
import { VALLEY_THINGS } from './valley-places.js';

const artRoot = 'assets/art/final/';
const ornaments = ['ornament-red', 'ornament-blue', 'ornament-gold', 'ornament-heart'];
const giftsByDay = [...ornaments, 'bell', 'stocking', 'gingerbread'];
const family = PEOPLE.filter(person => person.id !== 'rayna');
const flower = artRoot + 'props/counting-flower.webp';
const hash = value => Array.from(value).reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const rows = () => Array.isArray(progress.get().journey?.keepsakes) ? progress.get().journey.keepsakes : [];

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

export function keepsakeGarden({ root, field, items, doors = [], dailyVisit }) {
  const date = seasonNow();
  const winter = christmasActive(settings.get(), date);
  const january = uttarayanActive(settings.get(), date);
  const season = winter ? 'christmas' : january ? 'uttarayan' : 'garden';
  const day = session.today();
  const ordinal = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const visitor = family[ordinal % family.length];
  const playable = doors.filter(door => door.dataset.destination !== 'piano' && !door.disabled);
  const door = playable.length ? playable[ordinal % playable.length] : null;
  const shape = giftsByDay[ordinal % giftsByDay.length];
  let visitCount = 1;
  const onTree = () => rows().filter(row => row && row.season === season && row.kind !== 'morning-gift');
  const tree = button(winter ? 'Decorate my Christmas tree' : january ? 'Fly kites with Dada' : 'Plant my keepsake garden', 'valley-keepsake-tree');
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
    invitation.append(image(art.layers?.at(-1) || art.art || artRoot + 'characters/' + art.friend + '_idle.webp'));
    person.append(invitation);
  }
  field.append(tree, person);
  items.push({ id: 'keepsake-tree', el: tree }, { id: 'family-visitor', el: person, near:door?.dataset.destination });
  let closeRoof = null;
  let sky = january ? paintJanuarySky(field, date) : null;
  if (january) {
    tree.classList.add('valley-kite-launch');
    tree.append(image(artRoot+'people/dada/kite-spool.webp','kite-launch-dada'));
  }
  let dialog = null;
  let giftScene = null;
  let alive = true;
  let writing = false;
  const screen = () => onTree().filter(row => Number.isFinite(row.x) && Number.isFinite(row.y));
  const unplaced = () => onTree().filter(row => !Number.isFinite(row.x));
  const hasVisited = () => rows().some(row => row?.kind === 'visitor' && row.day === day);
  const starDay = winter && ((date.getMonth() === 11 && date.getDate() >= 24) || date.getMonth() === 0);
  const morning = winter && date.getMonth() === 11 && date.getDate() === 25;

  function addLights(container) {
    if (!winter) return;
    for (let i = 0; i < Math.min(7, visitCount); i++) {
      const lights = image(christmasArt('tree-fairy-strand'), 'keepsake-lights');
      lights.style.width = (23 + i * 9) + '%';
      lights.style.height = 'auto';
      lights.style.transform = 'translate(-50%,-50%) rotate(' + (i % 2 ? -5 : 3) + 'deg)';
      setPosition(lights, .5, .26 + i * .081);
      container.prepend(lights);
    }
    for (let i = 7; i < visitCount; i++) {
      const light = image(christmasArt('tree-fairy-bulb'), 'keepsake-extra-light');
      const level = (i - 7) % 6;
      const halfWidth = .08 + level * .052;
      const fraction = ((i * 7) % 13) / 12;
      setPosition(light, .5 + halfWidth * (2 * fraction - 1), .31 + level * .081);
      container.prepend(light);
    }
  }

  function updateHome() {
    baubles.replaceChildren();
    if (january) {
      offering.hidden = hasVisited();
      return;
    }
    const placed = screen();
    if (!winter && !placed.length) baubles.append(image(flower, 'garden-first-flower'));
    for (const row of placed.slice(-55)) {
      const el = image(paint(row, winter), 'keepsake-mini');
      setPosition(el, row.x, row.y);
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
    dialog.close();
    dialog.remove();
    dialog = null;
    giftScene = null;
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
    const back = button('Back to my valley', 'keepsake-back');
    back.innerHTML = iconSVG('back');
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
    const helper = image(personPose(visitor.id, winter ? 'christmas-wave' : 'standing'), 'keepsake-helper');
    view.append(board, helper, tray);
    const starId = 'star-' + (date.getFullYear() - (date.getMonth() === 0 ? 1 : 0));
    if (starDay && !onTree().some(row => row.kind === 'tree-star' && row.key === starId)) {
      await progress.recordPlay('tree-star', starId, starId);
    }
    if (!view.isConnected) return;
    let selected = null;
    let drag = null;
    let suppressClick = false;
    function redraw() {
      marks.replaceChildren();
      addLights(marks);
      for (const row of screen()) {
        const mark = button(row.kind === 'doctor' ? 'Move my clinic keepsake' : 'Move my ' + row.key, 'keepsake-mark');
        if (row.kind === 'visitor') mark.setAttribute('aria-label', winter ? 'Move my visitor ornament' : 'Move my visitor flower');
        mark.dataset.keepsake = String(row.id);
        setPosition(mark, row.x, row.y);
        mark.append(image(paint(row, winter)));
        marks.append(mark);
      }
      const next = unplaced()[0];
      tray.hidden = !next;
      tray.replaceChildren();
      if (next) {
        tray.dataset.keepsake = String(next.id);
        tray.append(image(paint(next, winter)));
      }
      selected = next?.id ?? null;
      updateHome();
    }
    function boardPoint(x, y) {
      const rect = board.getBoundingClientRect();
      return [(x - rect.left) / rect.width, (y - rect.top) / rect.height];
    }
    async function place(id, x, y) {
      if (writing || id == null) return;
      writing = true;
      try {
        const top = winter ? clamp(y, .06, .88) : clamp(y, .42, .57);
        const half = winter ? .075 + top * .43 : .46;
        await progress.placeKeepsake(id, clamp(x, .5 - half, .5 + half), top);
        if (!view.isConnected) return;
        sfx.play(winter ? 'ding' : 'place');
        redraw();
        if (!settings.get().reducedMotion) helper.animate?.([{ transform:'rotate(-3deg)' },{ transform:'translateY(-4%) rotate(3deg)' },{ transform:'none' }], { duration:420 });
      } finally { writing = false; }
    }
    function pick(event) {
      const target = event.target.closest('[data-keepsake]');
      if (!target || event.isPrimary === false || event.button > 0) return;
      selected = Number(target.dataset.keepsake);
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, target };
      target.setPointerCapture?.(event.pointerId);
    }
    view.addEventListener('pointerdown', pick);
    view.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      drag.target.style.translate = (event.clientX - drag.x) + 'px ' + (event.clientY - drag.y) + 'px';
    });
    view.addEventListener('pointercancel', () => { if (drag) drag.target.style.translate = ''; drag = null; });
    view.addEventListener('pointerup', event => {
      if (drag?.id !== event.pointerId) return;
      drag.target.style.translate = '';
      const moved = Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 9;
      drag = null;
      if (!moved) return;
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      const [x,y] = boardPoint(event.clientX, event.clientY);
      if (x >= 0 && x <= 1 && y >= 0 && y <= 1) void place(selected, x, y);
    });
    tray.addEventListener('click', () => { if (!suppressClick) { selected = Number(tray.dataset.keepsake); sfx.play('tap'); board.classList.add('expecting'); } });
    board.addEventListener('click', event => {
      if (suppressClick) return;
      const mark = event.target.closest('[data-keepsake]');
      if (mark) { selected = Number(mark.dataset.keepsake); sfx.play(winter ? 'jingle' : 'twinkle'); return; }
      if (selected != null) void place(selected, ...boardPoint(event.clientX, event.clientY));
      else sfx.play(winter ? 'snow' : 'twinkle');
    });
    if (morning) {
      const giftButton = button('Open Christmas presents with my family', 'morning-invite');
      giftButton.append(image(christmasArt('gift-closed')));
      view.append(giftButton);
      giftButton.addEventListener('click', () => showMorning(view));
    }
    redraw();
    if (gift && morning) showMorning(view);
  }
  function showMorning(view) {
    if (giftScene) return;
    giftScene = node('div','morning-family');
    const cast = image(christmasArt('santa-wave'), 'morning-person');
    const gift = button('Unwrap the next family present', 'morning-parcel');
    const gifts = [
      ['stickers/draw_butterfly.webp','flutter','twinkle'], ['stories/ball.webp','tumble','boing'],
      ['props/scarf-stripes.webp','flutter','giggle'], ['stickers/draw_flower.webp','flutter','chime'],
      ['stickers/draw_heart.webp','tumble','kiss'], ['stickers/meadow_bus.webp','tumble','beep'], ['hide/plush_bear_idle.webp','flutter','giggle'],
    ];
    const treasure = button('Play with the surprise inside', 'morning-surprise');
    treasure.addEventListener('click', () => {
      const [,motion,sound] = gifts[index];
      sfx.play(sound);
      if (!settings.get().reducedMotion) treasure.animate?.(motion === 'tumble'
        ? [{rotate:'0deg'},{rotate:'22deg',translate:'12% -8%'},{rotate:'0deg'}]
        : [{translate:'0 0'},{translate:'-9% -16%',rotate:'-8deg'},{translate:'0 0'}],{duration:620});
    });
    const current = new Set(rows().filter(row => row?.kind === 'morning-gift' && row.day === day).map(row => row.key));
    let index = family.findIndex(person => !current.has(person.id));
    if (index < 0) index = 0;
    let opened = false;
    let busy = false;
    const paintGift = () => {
      const member = family[index];
      cast.src = personPose(member.id, opened ? 'opening-gift' : 'holding-gift');
      gift.replaceChildren(image(christmasArt(opened ? 'gift-open' : 'gift-closed')));
      treasure.hidden = !opened;
      treasure.replaceChildren(image(artRoot + gifts[index][0]));
      gift.setAttribute('aria-label', opened ? 'Give another present' : 'Open a present with ' + member.name);
    };
    gift.addEventListener('click', async () => {
      if (busy) return;
      if (opened) { index = (index + 1) % family.length; opened = false; }
      else {
        opened = true;
        const member = family[index];
        sfx.play('unwrap');
        if (!current.has(member.id)) {
          busy = true;
          try { await progress.recordPlay('morning-gift', member.id, 'morning-' + day + '-' + member.id); current.add(member.id); }
          finally { busy = false; }
        }
      }
      paintGift();
    });
    const santa = button('Make Santa laugh', 'morning-santa');
    santa.append(image(christmasArt('santa-wave')));
    santa.addEventListener('click', () => { santa.firstChild.src = christmasArt('santa-laugh'); sfx.play('hoho'); });
    giftScene.append(cast, gift, santa, treasure);
    view.append(giftScene);
    paintGift();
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
      const back = button('Back from my tree picture','kite-memory-close');
      back.innerHTML = iconSVG('back');
      back.addEventListener('click',() => photo.close());
      photo.addEventListener('close',() => { photo.remove(); if (album.isConnected) album.focus(); },{once:true});
      photo.append(board,back); (album.closest('dialog') || root).append(photo); photo.showModal();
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
      if (!settings.get().reducedMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
    updateHome();
    const marks = dialog?.querySelector('.keepsake-marks');
    if (marks) { marks.querySelectorAll('.keepsake-lights,.keepsake-extra-light').forEach(light => light.remove()); addLights(marks); }
  }, () => {});
  updateHome();
  return () => { alive = false; closeRoof?.(); sky?.remove(); close(); };
}
