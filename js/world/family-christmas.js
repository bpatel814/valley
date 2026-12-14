import { PEOPLE, personPose } from '../data/people.js';
import { christmasArt } from '../data/season.js';
import progress from '../state/progress.js';
import speech from '../audio/speech.js';
import sfx from '../audio/sfx.js';
import { paintWayBack, paintArrow } from './way-back.js';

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
  if (onClick) btn.addEventListener('click', onClick);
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
const cookieGuests = [...cousins, { id:'santa', name:'Santa' }];

// A shared plate, never a second order or a way to earn another keepsake.
// Mouth coordinates are fractions of the painted image, not the tap area.
export function shareMilk(scene, guests, cookie = 'choc-cookie') {
  const tray = document.createElement('div');
  tray.className = 'milk-tray';
  const glass = image(christmasArt('milk'), 'milk-glass');
  const biscuit = image(christmasArt(cookie), 'milk-biscuit');
  const plate = image('assets/art/final/hide/picnic-plate.webp', 'milk-saucer');
  const cup = button('Offer a sip of milk to ' + guests[0].name, 'milk-cup', null, glass);
  const dipLabel = 'Dip a cookie in the milk for ' + guests[0].name;
  const snack = button(dipLabel, 'milk-cookie', null, plate, biscuit);
  tray.append(cup, snack);
  scene.append(tray);
  const calm = () => document.documentElement.classList.contains('reduced-motion') ||
    matchMedia('(prefers-reduced-motion: reduce)').matches;
  const anchor = (art, x, y, align = .5) => {
    const r = art.getBoundingClientRect();
    const aspect = art.naturalWidth / art.naturalHeight || 1;
    const height = Math.min(r.height, r.width / aspect);
    return { x:r.left + r.width / 2 + (x - .5) * height * aspect,
      y:r.top + (r.height - height) * align + y * height, height };
  };
  const over = (el, e) => {
    const r = el.getBoundingClientRect(), pad = 14;
    return e.clientX > r.left-pad && e.clientX < r.right+pad && e.clientY > r.top-pad && e.clientY < r.bottom+pad;
  };
  const starts = new Map(), said = new Set();
  let carried = null;
  function serve(art, guest, dip, dx = 0, dy = 0) {
    if (!tray.isConnected || tray.dataset.busy) return;
    const sip = art === glass, santa = guest.name === 'Santa';
    const still = calm();
    const from = anchor(art, .5, sip ? .1 : .5);
    const face = guest.el.querySelector('img') || guest.el;
    const mouth = anchor(face, guest.x, guest.y, guest.align);
    const scale = Math.min(1, mouth.height * (sip ? .25 : .15) / from.height);
    const x = mouth.x - from.x, y = mouth.y - from.y;
    const tilt = x < 0 ? -31 : 31;
    const key = sip ? (santa ? 'milk_santa_sip' : 'milk_sip') : dip ? (santa ? 'milk_santa_dunk' : 'milk_dunk') : '';
    if (key && !said.has(key)) { said.add(key); void speech.say(key); }
    tray.dataset.busy = sip ? 'sip' : dip ? 'dip' : 'bite';
    const later = (ms, act) => setTimeout(() => {
      if (tray.isConnected && !document.hidden) act();
    }, ms);
    const pose = (offset, x, y, a = 0, s = 1) => ({
      offset, opacity:1, transform:'translate(' + x + 'px,' + y + 'px) rotate(' + a + 'deg) scale(' + s + ')',
      easing:'ease-in-out'
    });
    const frames = [pose(0,dx,dy)];
    let duration = sip ? 1660 : 950;
    if (dip) {
      duration = 2120;
      const rim = anchor(glass, .5, .13), h = from.height;
      const overCup = rim.x - from.x, top = rim.y - from.y;
      // The front wall of the glass hides the bottom of the cookie on each dip.
      const lip = glass.cloneNode();
      lip.classList.add('milk-lip');
      cup.append(lip);
      frames.push(pose(.19,overCup,top-h*.58,-15,.83), pose(.29,overCup,top-h*.06,-8,.78),
        pose(.39,overCup,top-h*.52,7,.82),pose(.49,overCup,top-h*.06,13,.78),
        pose(.61,overCup,top-h*.62,7,.8));
      if (!still) {
        later(570, () => sfx.play('drip'));
        later(990, () => sfx.play('drip'));
      }
    }
    if (sip) {
      frames.push(pose(.24,x*.77+dx*.23,y*.86+dy*.14,tilt*.15,scale),
        pose(.34,x,y,tilt*.25,scale),pose(.53,x,y,tilt,scale),
        pose(.64,x,y,tilt*.85,scale),pose(.75,x,y,tilt,scale),pose(1,0,0));
    } else {
      frames.push(pose(dip ? .8 : .57,x,y,-12,scale),pose(.9,x,y,7,scale*.5),
        {...pose(1,x,y,12,.08),opacity:0});
    }
    const contact = still ? 200 : Math.round(duration * (sip ? .49 : dip ? .81 : .59));
    later(contact, () => {
      sfx.play(sip ? 'gulp' : 'munch');
      if (!still) face.animate?.([{translate:'0 0'},{translate:'0 -1.7%'},{translate:'0 .7%'},{translate:'0 0'}],{duration:450});
      if (santa && !scene.classList.contains('scoop-scene')) face.src = christmasArt('santa-laugh');
    });
    // With reduced motion the sip is a still pose at the mouth.
    const hold = pose(0,x,y,sip ? tilt*.7 : 0,scale);
    const animation = art.animate(still ? [hold,{...hold,offset:1}] : frames, {duration:still ? 720 : duration,fill:'forwards'});
    animation.onfinish = () => {
      cup.querySelector('.milk-lip')?.remove();
      delete tray.dataset.busy;
      if (!sip) {
        biscuit.hidden = true;
        snack.setAttribute('aria-label','Put another cookie on the plate');
      }
      animation.cancel();
    };
  }
  for (const [el,art] of [[cup,glass],[snack,biscuit]]) {
    const tap = () => {
      if (tray.dataset.busy || carried != null) return;
      starts.clear();
      if (art === biscuit && biscuit.hidden) {
        biscuit.hidden = false;
        snack.setAttribute('aria-label',dipLabel);
        sfx.play('shop_cookie');
      } else serve(art,guests[0],art === biscuit);
    };
    el.addEventListener('click', e => { if (!e.detail) tap(); });
    el.addEventListener('pointerdown', e => {
      if (e.button > 0 || carried != null || tray.dataset.busy) return;
      starts.set(e.pointerId, [e.clientX,e.clientY]);
      try { el.setPointerCapture(e.pointerId); } catch { /* lifted */ }
    });
    el.addEventListener('pointermove', e => {
      const start = starts.get(e.pointerId);
      if (!start || art.hidden || (carried != null && carried !== e.pointerId)) return;
      const dx = e.clientX-start[0], dy = e.clientY-start[1];
      if (carried == null) {
        if (Math.hypot(dx,dy) < 9) return;
        carried = e.pointerId;
        // A finger resting on the other treat doesn't make a second choice.
        starts.clear(); starts.set(carried,start);
      }
      art.style.translate = dx + 'px ' + dy + 'px';
    });
    const release = e => {
      const start = starts.get(e.pointerId);
      if (!start) return;
      starts.delete(e.pointerId);
      if (carried !== e.pointerId) {
        if (e.type === 'pointerup') tap();
        return;
      }
      carried = null;
      art.style.translate = '';
      if (e.type !== 'pointerup') return;
      const dip = art === biscuit && over(cup,e);
      const guest = dip ? guests[0] : guests.find(g => over(g.el,e));
      if (guest) serve(art,guest,dip,e.clientX-start[0],e.clientY-start[1]);
    };
    for (const event of ['pointerup','pointercancel','lostpointercapture']) el.addEventListener(event,release);
  }
  return tray;
}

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
    }), 'ba-room'));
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
    const people = cookie ? cookieGuests : recipients;
    const group = document.createElement('div');
    group.className = 'fh-xmas-people';
    for (const person of people.slice(page * 3, page * 3 + 3)) {
      const choice = button(person.name, 'fh-xmas-person', () => receive(person, cookie),
        image(person.id === 'santa' ? christmasArt('santa-wave') : personPose(person.id, 'christmas-wave')));
      choice.dataset.recipient = person.id;
      group.append(choice);
    }
    panel.append(group);
    // More family: the painted arrow every page turner uses (Dec 11), not a "›".
    if (people.length > 3) panel.append(paintArrow(button('more family', 'fh-xmas-next', () => {
      page = (page + 1) % Math.ceil(people.length / 3);
      choosePerson(cookie, false);
    }), 'next'));
    // A small child can tap the person or carry the parcel/plate to them.
    const invitation = cookie ? (kept.has('cookie') ? 'christmas_cookies' : 'milk_cousins') : 'christmas_give';
    const carry = button(cookie ? 'carry cookies to a cousin or Santa' : 'carry the present to someone', 'fh-xmas-carry', () => {
      if (speak) void speech.say(invitation);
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
    if (speak) void speech.say(invitation);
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
    const santa = person.id === 'santa';
    const receiver = button(cookie ? person.name + ' eating a cookie' : 'open the present with ' + person.name,
      'fh-xmas-receiver', openGift, image(santa ? christmasArt('santa-wave') :
        cookie ? christmasArt('home/' + person.id + '-cookie') : personPose(person.id, 'holding-gift')));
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
    sfx.play(santa ? 'hoho' : 'munch');
    void speech.say(santa ? 'milk_santa' : 'word_' + person.word);
    const mouth = santa ? [.49,.42] : person.id === 'ishan' ? [.39,.52] : [.42,.42];
    shareMilk(panel, [
      { el:receiver, name:person.name, x:mouth[0], y:mouth[1] },
      { el:panel.querySelector('.fh-xmas-host'), name:'Rayna', x:.58, y:.39, align:1 }
    ]);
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
    button('share cookies and milk with Veer, Ishan and Santa', 'fh-xmas-cookies', () => open('cookies'),
      image(christmasArt('home/cookie-plate')), image(christmasArt('milk'), 'milk-invitation'))
  );
}
