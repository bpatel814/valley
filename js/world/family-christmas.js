import { PEOPLE, personPose } from '../data/people.js';
import { christmasArt } from '../data/season.js';
import progress from '../state/progress.js';
import speech from '../audio/speech.js';
import sfx from '../audio/sfx.js';
import { paintWayBack } from './way-back.js';

function image(src, className = '') {
  const img = document.createElement('img');
  img.src = src;
  img.alt = '';
  img.className = className;
  img.draggable = false;
  return img;
}

function button(label, className, onClick, ...images) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  btn.setAttribute('aria-label', label);
  btn.append(...images);
  btn.addEventListener('click', onClick);
  return btn;
}

function stringLights() {
  const line = document.createElement('div');
  line.className = 'fh-xmas-lights';
  for (let i = 0; i < 4; i++) line.append(image(christmasArt('lights')));
  return line;
}

export function decorateChristmasHouse(building) {
  building.append(stringLights(), image(christmasArt('home/wreath'), 'fh-xmas-wreath'));
}

const parcels = [
  { id: 'red', name: 'present with a reindeer tag', surprise: 'reindeer' },
  { id: 'blue', name: 'present with a snowman tag', surprise: 'snowman' },
  { id: 'gold', name: 'present with a gingerbread tag', surprise: 'home/gingerbread' },
];
const recipients = PEOPLE.filter(person => person.id !== 'rayna');
const cousins = recipients.filter(person => ['veer', 'ishan'].includes(person.id));

// The stocking on Ba's wall jingles and shows a different little treat each time.
const STOCKING_TREATS = ['candy-cane', 'star', 'home/gingerbread', 'ornament-red', 'cookie'];
function stocking() {
  let turn = 0;
  let hide = 0;
  const peek = image(christmasArt(STOCKING_TREATS[0]), 'fh-xmas-stocking-treat');
  peek.hidden = true;
  const sock = image(christmasArt('stocking'), 'fh-xmas-stocking-paint');
  const btn = button('look in the Christmas stocking', 'fh-xmas-stocking-button', () => {
    sfx.play('jingle');
    peek.src = christmasArt(STOCKING_TREATS[turn++ % STOCKING_TREATS.length]);
    peek.hidden = false;
    clearTimeout(hide);
    hide = setTimeout(() => { peek.hidden = true; }, 1600);
    if (document.documentElement.classList.contains('reduced-motion')) return;
    sock.animate?.([{ transform: 'rotate(0)' }, { transform: 'rotate(-9deg)' }, { transform: 'rotate(7deg)' }, { transform: 'rotate(0)' }], { duration: 480, easing: 'ease-out' });
    peek.animate?.([{ transform: 'translateY(60%) scale(.6)', opacity: 0 }, { transform: 'translateY(-8%) scale(1.05)', opacity: 1, offset: .4 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'ease-out' });
  }, peek, sock);
  return btn;
}

export function addChristmasRoom(room, resting) {
  // A cookie and a present each make one Christmas-tree ornament per visit to Ba's,
  // not one per cookie (A6: eight cookies in twenty seconds made eight ornaments).
  const kept = new Set();
  let openNudge = 0;
  room.classList.add('fh-room--christmas');
  room.append(stringLights(), stocking());
  const tree = image(christmasArt('tree'), 'fh-xmas-tree');
  room.append(tree);
  if (resting) return;
  let panel;
  let parcel;
  let page;
  function open(mode) {
    panel?.remove();
    panel = document.createElement('section');
    panel.className = 'fh-xmas-play';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Christmas by the fire');
    room.append(panel);
    for (const sibling of room.children) {
      if (sibling === panel || sibling.inert) continue;
      sibling.inert = true;
      sibling.dataset.giftBackdrop = '';
    }
    page = 0;
    if (mode === 'cookies') choosePerson(true);
    else choosePresent();
  }
  function clear(stage) {
    panel.dataset.stage = stage;
    clearTimeout(openNudge);
    // The doorway back to Ba's room (js/world/way-back.js), where every way back stands.
    panel.replaceChildren(paintWayBack(button('back to Ba’s room', 'fh-xmas-back', () => {
      sfx.play('door');
      clearTimeout(openNudge);
      speech.cancel();
      panel.remove();
      panel = null;
      for (const sibling of room.querySelectorAll('[data-gift-backdrop]')) {
        sibling.inert = false;
        delete sibling.dataset.giftBackdrop;
      }
    }, arrow('‹')), 'ba-room'));
  }
  function arrow(sign) {
    const span = document.createElement('span');
    span.textContent = sign;
    span.setAttribute('aria-hidden', 'true');
    return span;
  }
  function choosePresent() {
    clear('choose');
    panel.append(image(personPose('rayna', 'christmas-wave'), 'fh-xmas-host'));
    const choices = document.createElement('div');
    choices.className = 'fh-xmas-parcels';
    for (const item of parcels) {
      const present = button(item.name, 'fh-xmas-parcel', () => {
        parcel = item;
        sfx.play('jingle');
        choosePerson(false);
      }, image(christmasArt('gift-closed')));
      present.append(image(christmasArt(item.surprise), 'fh-xmas-tag'));
      present.dataset.parcel = item.id;
      choices.append(present);
    }
    panel.append(choices);
    void speech.say('christmas_choose_gift');
  }

  function choosePerson(cookie, speak = true) {
    clear(cookie ? 'cookie-choice' : 'recipient');
    const giver = image(christmasArt(cookie ? 'home/give-cookies' : 'home/give-present'), 'fh-xmas-host');
    panel.append(giver);
    const people = cookie ? cousins : recipients;
    const group = document.createElement('div');
    group.className = 'fh-xmas-people';
    for (const person of people.slice(page * 3, page * 3 + 3)) {
      const choice = button(person.name, 'fh-xmas-person', () => receive(person, cookie), image(personPose(person.id, 'christmas-wave')));
      choice.dataset.recipient = person.id;
      group.append(choice);
    }
    panel.append(group);
    if (people.length > 3) panel.append(button('more family', 'fh-xmas-next', () => {
      page = (page + 1) % Math.ceil(people.length / 3);
      choosePerson(cookie, false);
    }, arrow('›')));
    // A small child can tap the person or carry the parcel/plate to them.
    const carry = button(cookie ? 'carry cookies to a cousin' : 'carry the present to someone', 'fh-xmas-carry', () => {
      if (speak) void speech.say(cookie ? 'christmas_cookies' : 'christmas_give');
    }, image(christmasArt(cookie ? 'home/cookie-plate' : 'gift-closed')));
    if (!cookie) carry.dataset.parcel = parcel.id;
    carry.onpointerdown = e => {
      carry.classList.add('is-carried');
      carry.setPointerCapture?.(e.pointerId);
      const start = { x:e.clientX, y:e.clientY };
      carry.onpointermove = event => { carry.style.translate = (event.clientX-start.x)+'px '+(event.clientY-start.y)+'px'; };
      const release = event => {
        carry.onpointermove = carry.onpointerup = carry.onpointercancel = null;
        carry.style.translate = '';
        carry.classList.remove('is-carried');
        carry.releasePointerCapture?.(e.pointerId);
        if (event.type === 'pointercancel' || Math.hypot(event.clientX-start.x,event.clientY-start.y) < 9) return;
        const target = document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-recipient]');
        if (target && group.contains(target)) receive(people.find(p => p.id === target.dataset.recipient), cookie);
      };
      carry.onpointerup = carry.onpointercancel = release;
    };
    panel.append(carry);
    if (speak) void speech.say(cookie ? 'christmas_cookies' : 'christmas_give');
  }

  function receive(person, cookie) {
    clear(cookie ? 'ate-cookie' : 'holding');
    panel.append(image(cookie ? christmasArt('home/give-cookies') : personPose('rayna', 'giggle'), 'fh-xmas-host'));
    const openGift = () => {
      if (panel.dataset.stage !== 'holding') return;
      panel.dataset.stage = 'opened';
      receiver.replaceChildren(image(personPose(person.id, 'opening-gift')));
      receiver.disabled = true;
      sfx.play('unwrap');
      void speech.say('word_' + person.word);
      panel.append(image(christmasArt(parcel.surprise), 'fh-xmas-surprise'));
      again();
      record('present-' + parcel.id);
    };
    const receiver = button(cookie ? person.name + ' eating a cookie' : 'open the present with ' + person.name,
      'fh-xmas-receiver', openGift, image(cookie ? christmasArt('home/' + person.id + '-cookie') : personPose(person.id, 'holding-gift')));
    receiver.dataset.person = person.id;
    if (cookie && person.id === 'ishan') receiver.classList.add('fh-xmas-baby');
    panel.append(receiver);
    if (!cookie) {
      sfx.play('chime');
      void speech.say('christmas_open');
      // If she waits, the present wiggles and "Open it!" comes again (twice at most).
      let nudges = 0;
      const nudge = () => {
        if (!panel?.isConnected || panel.dataset.stage !== 'holding' || nudges++ >= 2) return;
        receiver.animate?.([{ transform: 'rotate(0)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(0)' }], { duration: 520 });
        sfx.play('jingle');
        void speech.say('christmas_open');
        openNudge = setTimeout(nudge, 9000);
      };
      openNudge = setTimeout(nudge, 8000);
      return;
    }
    receiver.disabled = true;
    sfx.play('munch');
    void speech.say('word_' + person.word);
    again();
    record('cookie');
    function again() {
      panel.append(button(cookie ? 'share another cookie' : 'give another present', 'fh-xmas-again',
        () => open(cookie ? 'cookies' : 'presents'), image(christmasArt(cookie ? 'home/cookie-plate' : 'gift-closed'))));
    }
    function record(kind) {
      const once = kind.startsWith('cookie') ? 'cookie' : 'present';
      if (kept.has(once)) return;
      kept.add(once);
      const id = 'gift-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
      void progress.recordPlay('gift', kind + '-' + person.id, id).catch(() => {});
    }
  }

  room.append(
    button('choose a Christmas present', 'fh-xmas-gifts', () => open('presents'), image(christmasArt('gift-closed'))),
    button('share cookies with Veer and Ishan', 'fh-xmas-cookies', () => open('cookies'), image(christmasArt('home/cookie-plate')))
  );
}
