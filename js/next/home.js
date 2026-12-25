import { laughFor } from '../audio/room-sounds.js';
// The new home. One picture with one obvious thing to do (her shop), a few old
// favourites standing around it, and an arrow to the next bit of the valley.
// She is almost four and cannot read: size, light and somebody waiting say "here".
import router, { tapify, muteButton } from '../world/router.js';
import { Character } from '../world/characters.js';
import { keepsakeGarden, visitorsFrom } from '../world/keepsake-tree.js';
import { paintArrow, paintWayBack, paintClose, noteWayBackTap } from '../world/way-back.js';
import { addScenery, prefersReducedMotion } from '../world/scene.js';
import { touchTheScene } from '../world/pip.js';
import { openValleyDoor, paintingsDecoded } from '../world/screens/map.js';
import { VALLEY_DOORS, VALLEY_THINGS } from '../world/valley-places.js';
import { christmasActive, halloweenActive, snowySeason, uttarayanActive, valleyLandscape } from '../data/season.js';
import { isPreviewRouteEnabled } from '../data/preview-access.js';
import { valleyProfile } from '../data/valley-profiles.js';
import { PHRASES } from '../data/phrases.js';
import { loadMapVisit } from '../state/valley-home.js';
import settings from '../state/settings.js';
import progress from '../state/progress.js';
import db from '../state/db.js';
import session from '../state/session.js';
import art from '../world/art.js';
import bus from '../world/bus.js';
import sfx from '../audio/sfx.js';
import speech from '../audio/speech.js';
import music from '../audio/music.js';
import { lantern } from '../audio/night.js';
import { HOME_PLACES, LANE_PLACES, BEND_PLACES, ALL_PLACES, doorNow, EXTRA_ROUTES, EXTRAS_PER_PAGE, pageFor, placeOn, gridSpot } from './places.js';
import { waitingAtShop } from './shop/save.js';
import { GUESTS, goodArt } from './shop/plan.js';
import { BAG_FACE } from './shop/layout.js';
import { figure } from './shop/figures.js';
import { printMarks } from './shop/paper.js';
import { marksSVG } from './ink-paint.js';
import { readHome, fitRound, moonIsOut } from './alive.js';
import { backHome } from './asks.js';
import { cast, seats } from './whereabouts.js';
import { greenArt, shapeOf } from './square-plan.js';
import { miniParty, labelOf } from './party/mini.js';
import { needsOf, isReady } from './party/plan.js';
import { saveParty, stages } from './party/save.js';
import { shopPicture, pictureOf, closeNews } from './entry.js';

const ART = 'assets/art/final/';
const STANDS_FOR = { bear: 'visitor', daybook: 'customer' }; // at night, where somebody stood by day
const FIRST_HINT_MS = 4500, HINT_EVERY_MS = 9000, REVEAL_WAIT_MS = 1500;
const PENCIL = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 52 17 36 44 9q4-4 8 0l3 3q4 4 0 8L28 47Z" fill="#ffd34d" stroke="#5a3a2c" stroke-width="4" stroke-linejoin="round"/><path d="m12 52 5-16 11 11Z" fill="#fff3dc" stroke="#5a3a2c" stroke-width="4" stroke-linejoin="round"/><path d="m38 15 11 11" stroke="#5a3a2c" stroke-width="4"/></svg>';
const node = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
let visits = 0, visitsOn = ''; // how often she has come home since the game was opened, today
let fromTheMoon = false; // she has just walked Bear home, or read her book by the moon: the valley is still asleep
let left = null; // the page she went out from, and when: a room's door brings her back to it, not to the shop
bus.on('screen:leave', ({ id } = {}) => { if (id === 'welcome' || id === 'party') left = null; fromTheMoon = id === 'moonpath' || id === 'day-book' && asleep; if (id !== 'next-home') asleep = false; });
let askedAt = 0; // when "Where shall we play?" was last said: once a visit is enough
let greeted = ''; // the customer she has already been told about
const VISIT_MS = 3 * 3600e3;
let asleep = false; // it was night when she went out of the door
const settledWithin = (promise, ms) => Promise.race([promise, new Promise(done => setTimeout(done, ms))]);

// Somebody is always waiting at her counter, with a picture of what they came for.
const CUSTOMERS = [
  ['ba', 'people/ba/ordering.webp', 'mango'], ['dada', 'people/dada/ordering.webp', 'banana'],
  ['mama', 'people/mama/ordering.webp', 'apple'], ['daddy', 'people/daddy/ordering.webp', 'cookie'],
  ['veer', 'people/veer/ordering.webp', 'milk'], ['bear', 'ice-cream-shop/bear-ordering.webp', 'honey'],
  ['chellar', 'ice-cream-shop/chellar-ordering.webp', 'fish'],
];
export function customerFor(turn) { return CUSTOMERS[((turn % CUSTOMERS.length) + CUSTOMERS.length) % CUSTOMERS.length]; }

// One trodden path from her feet to the shop's counter, and a thinner one that wanders
// off to the arrow. Drawn on the same four pages as the places.
const TRAILS = {
  wide: { main: 'M452 834C486 760 560 700 556 606L668 606C676 690 752 752 800 834Z', side: ['M706 716C860 650 1030 640 1196 616'] },
  tall: { main: 'M330 1196C392 1060 352 890 354 736L486 736C490 880 540 1040 520 1196Z', side: ['M490 900C590 850 720 850 836 822'] },
  phone: { main: 'M128 856C166 740 160 620 168 480L244 480C246 610 256 730 236 856Z', side: ['M224 800C280 776 340 812 404 806'] },
  short: { main: 'M346 398C376 366 406 334 408 298L474 298C478 334 510 366 544 398Z', side: ['M500 346C640 318 760 306 852 290'] },
};
// The path with its soft edge is painted once onto its own small sheet, so nothing on the home
// that moves can ask for a full-screen blur again. It is only ever soft, so one dot per dot will do.
function trails(host, pageName, page, width, height, snowy) {
  const { main, side } = TRAILS[pageName];
  const wide = Math.round(page.w * .042);
  const lines = side.map(d => `<path d="${d}" fill="none" stroke-width="${wide}" stroke-linecap="round"/>`).join('');
  const soft = (2 * page.w / Math.max(1, width)).toFixed(2), paint = (color, extra) => `<g fill="${color}" stroke="${color}" ${extra}>${lines}<path d="${main}"/></g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${page.w} ${page.h}" preserveAspectRatio="none"><filter id="s" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="${soft}"/></filter><g filter="url(#s)" opacity=".9">${paint(snowy ? '#b9a3c6' : '#c99f6c', 'transform="translate(0 5)" opacity=".55"')}${paint(snowy ? '#f3ddc4' : '#f2d9a6', '')}</g></svg>`;
  const sheet = document.createElement('canvas'), art = new Image(); sheet.width = width; sheet.height = height; host.replaceChildren(sheet);
  art.onload = () => { if (sheet.width) sheet.getContext('2d')?.drawImage(art, 0, 0, width, height); };
  art.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
}

export const home = {
  id: 'next-home',
  async mount(host, params = {}) {
    this._alive = true; this._leaving = this._bringing = false;
    this._offs = []; this._timers = []; this._chars = []; this._urls = [];
    this._spots = []; this._pageName = '';
    backHome(); // wherever she had been sent, she is home now
    // The same decoded paintings the usual map waits for, so nothing pops in.
    // The person at the counter is really the shop's next customer (or the one she left waiting).
    const waiting = waitingAtShop().catch(() => null);
    await settledWithin(art.ensureRoute('map').catch(() => {}), 4000);
    this._waiting = await settledWithin(waiting, 1500);
    if (!this._alive) return;
    const profile = valleyProfile(settings.get().valleyProfile);
    this._child = profile.child.toUpperCase();
    document.title = profile.title;
    host.setAttribute('aria-label', profile.title);
    const root = this.root = node('div', 'next-home');
    root.classList.toggle('is-snowy', snowySeason());
    root.classList.toggle('is-halloween', halloweenActive(settings.get()));
    host.append(root);
    // Without its styles this page is a heap of pictures: let the usual map open instead.
    if (globalThis.getComputedStyle && getComputedStyle(root).position !== 'absolute') throw new Error('the new home has no styles');

    const registered = new Set(router.registered());
    this._open = route => VALLEY_DOORS.includes(route) || (registered.has(route) && isPreviewRouteEnabled(route) && settings.isActivityEnabled(route));
    this._dailyVisit = loadMapVisit();
    this._now = await readHome(this._child);
    if (!this._alive) return;
    if (visitsOn !== session.today()) { visitsOn = session.today(); visits = 0; }
    visits++;
    this.whoIsHere();
    this.buildScene('home', HOME_PLACES);
    this.addVisitor();
    this.addParty();
    this.addMoon();
    this.buildScene('lane', LANE_PLACES);
    this.hangPictures();
    if (BEND_PLACES.some(place => doorNow(place, this._open))) { this.buildScene('bend', BEND_PLACES); this.addPeek(); }
    const extras = EXTRA_ROUTES.filter(this._open).map(route => ({ id: route, route, label: VALLEY_THINGS[route]?.label || route, sound: 'tap' }));
    for (let i = 0; i < extras.length; i += EXTRAS_PER_PAGE) this.buildScene('more' + (i / EXTRAS_PER_PAGE + 1), extras.slice(i, i + EXTRAS_PER_PAGE));

    // Chrome: sound, the arrow on, the same red door home, and nothing for grown-ups but the gear.
    this._mute = muteButton(); root.append(this._mute);
    this._next = tapify(node('button', 'next-more'), () => this.turnTo(this._page + 1));
    this._next.type = 'button'; paintArrow(this._next, 'next'); this._next.setAttribute('aria-label', 'More of the valley');
    // The way she came: from the second page the red door is that already, further on it is this arrow.
    this._prev = tapify(node('button', 'next-more next-prev'), () => this.turnTo(this._page - 1));
    this._prev.type = 'button'; paintArrow(this._prev, 'back'); this._prev.setAttribute('aria-label', 'Back along the valley');
    this._back = tapify(node('button', 'next-back'), () => { if (this._page) { sfx.play('door'); noteWayBackTap('valley'); this.turnTo(0); } });
    this._back.type = 'button'; paintWayBack(this._back, 'valley'); this._back.setAttribute('aria-label', 'Back to my shop');
    this._hand = pictureOf(ART + 'ui/hand.webp', 'next-hand'); this._hand.hidden = true;
    root.append(this._next, this._prev, this._back, this._hand);
    this._offs.push(touchTheScene(root));

    this.turnTo(Math.min(this._scenes.length - 1, Math.max(0, Number(params.page) || this.pageLeft())), { quiet: true });
    this.arrange();
    this._resize = new ResizeObserver(() => this.arrange());
    this._resize.observe(root);
    this.watchSwipes();
    this.watchIdle();
    if (fromTheMoon) { this._moon.hidden = false; this.night(true, { quiet: true }); }
    this._timers.push(setTimeout(() => void this.bringIn(), 900), setTimeout(() => void this.stepRangoli(), 1200), setTimeout(() => void this.wordsAbout(), 1500));
    if (this._opening) await settledWithin(this._opening, REVEAL_WAIT_MS);
    if (!this._alive) return;
    await settledWithin(paintingsDecoded(this._scenes[this._page].el), REVEAL_WAIT_MS);
  },
  /** Where she went out from, if that was a moment ago. A new visit, or a new day, begins at her shop. */
  pageLeft() {
    const was = left; left = null;
    if (!was || Date.now() - was.at > VISIT_MS || was.day !== session.today() || fromTheMoon) return 0;
    return Math.max(0, this._scenes.findIndex(scene => scene.name === was.name));
  },

  // ---- Building ---------------------------------------------------------------
  /** Nobody stands in two places at once (whereabouts.js). */
  whoIsHere() {
    this._stages = this._now.party ? stages(this._now.party) : [];
    const days = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000), guest = this._waiting && GUESTS[this._waiting.who];
    this._asked = guest ? [this._waiting.who, guest.art(guest.ask).replace(ART, ''), this._waiting.good] : customerFor(days);
    this._here = { customer: this._guest = this._asked[0], guest: this._now.wentHome?.who || '', party: this._stages[0]?.id || '', also: this._stages[1]?.id || '' };
    this._cast = cast({ ...this._here, january: uttarayanActive(settings.get()), givers: this._now.wentHome || !this._now.shop.served ? [] : visitorsFrom() }); // one visitor at a time
  },
  /** The painted ones who come and go: whose party it is, Chellar in his basket, Bear on his bridge. */
  seat() {
    if (!this.root) return;
    // On an upright phone the customer with the bag makes room for the party.
    const at = seats({ ...this._here, night: this.root.classList.contains('is-night'), guestHere: !(this._pageName === 'phone' && this._party), lantern: !!this._bear });
    this.root.querySelector('.next-party-door[data-stage="' + this._here.also + '"] .npm-host')?.classList.toggle('is-out', !at.stage2);
    for (const [cls, here] of [['.npm-host', at.stage], ['.next-cat', at.basket], ['.next-way-bear', at.bridge]]) this.root.querySelector('.next-scene--home ' + cls)?.classList.toggle('is-out', !here);
  },
  buildScene(name, places) {
    this._scenes ||= [];
    if (name === 'home') this._scenes = [];
    const el = node('section', 'next-scene next-scene--' + name.replace(/\d+$/, ''));
    el.dataset.scene = name;
    const scenery = addScenery(el, name === 'home' ? 'map' : 'bridge', { foreground: false });
    if (halloweenActive(settings.get())) {
      const dusk = pictureOf(ART + 'halloween/boo-hollow-background-v1-runtime.webp', 'scene-layer'); scenery.replaceChildren(dusk);
    } else if (name !== 'home' && !valleyLandscape('bridge', settings.get())) scenery.classList.add('is-plain');
    if (name === 'bend') this.layGreen(scenery);
    const trail = node('div', 'next-trails'); el.append(trail);
    const field = node('div', 'next-field'); el.append(field);
    const scene = { name, el, field, trail, doors: [] };
    this._scenes.push(scene);
    this.root.append(el);
    let index = 0;
    for (const spot of places) {
      // The shop stands on its own ground: it is new and no old switch hides it.
      const place = spot.id === 'shop' ? spot : doorNow(spot, this._open); if (!place) continue;
      const door = this.door(place);
      field.append(door); scene.doors.push(door);
      this._spots.push({ scene: name, id: place.id, el: door, index: index++ });
      if (place.id === 'shop') this.addCustomer(scene, place);
    }
    this.addTree(scene);
    return scene;
  },
  /** The last page is a place of its own: the village green (square.js). One painting for a wide
   * screen, one for a tall one; the valley's own landscape stands in until it is there. */
  layGreen(scenery) {
    const dusk = halloweenActive(settings.get()), image = node('img', 'scene-layer next-green'); image.alt = ''; image.draggable = false; image.classList.toggle('is-dusk', dusk);
    image.addEventListener('error', () => image.remove()); scenery.append(image);
    this._green = () => { const src = greenArt(shapeOf(this.root.clientWidth, this.root.clientHeight), snowySeason() && !dusk); if (!image.src.endsWith(src)) image.src = src; };
  },
  /** What she drew comes to stand on it, the first time she walks that way. */
  openSquare(enter = false) {
    const scene = this._scenes.find(s => s.name === 'bend'); if (!scene) return null;
    this._green();
    this._opening ||= import('./square.js').then(m => m.openSquare(this, scene)).then(square => { if (!square) return null; if (!this._alive) { square.stop(); return null; } this._square = square; this.arrange(); return square; }).catch(error => { console.info('[home] the green stays empty', error?.name); return null; });
    if (enter) void this._opening.then(square => { if (this._alive && this._scenes[this._page] === scene) void square?.enter(); });
    return this._opening;
  },
  /** At the edge of the lane the elephant looks round the corner: that is who lives there. */
  addPeek() {
    const scene = this._scenes.find(s => s.name === 'lane'), bend = this._scenes.find(s => s.name === 'bend'); if (!scene || !bend?.doors.some(d => d.dataset.destination === 'fire-rescue')) return;
    const peek = tapify(node('button', 'next-peek'), () => { sfx.play('mandir_trumpet'); this.turnTo(this._scenes.indexOf(bend)); });
    peek.type = 'button'; peek.setAttribute('aria-label', 'The elephant is round the corner'); peek.append(pictureOf(ART + 'next/fire/engine-calm.webp')); scene.el.append(peek);
  },
  door(place) {
    const button = node('button', 'next-place next-place--' + place.id);
    button.type = 'button'; button.dataset.destination = place.route; button.setAttribute('aria-label', place.label);
    const body = node('span', 'next-body'); button.append(body);
    const character = this.paintPlace(place, body);
    this.answerTaps(button, place, character);
    return button;
  },
  answerTaps(button, place, character = null, body = button.querySelector('.next-body')) {
    let answered = false;
    const answer = () => {
      if (answered || !this._alive || this._leaving) return;
      answered = true;
      sfx.play(place.sound || 'tap');
      character?.set('cheer');
      if (!prefersReducedMotion()) body?.animate?.([
        { transform: 'none' }, { transform: 'scale(1.06,.91)', offset: .25 }, { transform: 'translateY(-7%) scale(.97,1.05)', offset: .6 }, { transform: 'none' },
      ], { duration: 420, easing: 'cubic-bezier(.34,1.4,.64,1)' });
    };
    button.addEventListener('pointerdown', event => { if (event.button === 0) answer(); });
    button.addEventListener('pointercancel', () => { if (!this._leaving) { answered = false; character?.set('idle'); } });
    tapify(button, () => {
      if (!this._alive || this._leaving || router.isMoving() || this._swiped) return;
      answer();
      this._leaving = true; this.hint(null);
      const href = VALLEY_THINGS[place.route]?.href;
      this._timers.push(setTimeout(async () => {
        // The sign says RAYNA until she has written it, so that is the word she gets.
        const word = place.id === 'names' && !this._now.written ? { word: this._child } : {};
        const moved = await openValleyDoor(place.route, { go: (route, params, how) => router.go(route, { ...params, ...word, ...place.params }, how) });
        if (moved || !this._alive) return;
        this._leaving = false; answered = false; character?.set('idle');
        if (!prefersReducedMotion()) body?.animate?.([{ rotate: '0deg' }, { rotate: '-3deg' }, { rotate: '3deg' }, { rotate: '0deg' }], { duration: 380 });
      }, href ? 300 : prefersReducedMotion() ? 60 : 280));
    });
  },
  /** What each thing looks like. Returns a living character when it is one. */
  paintPlace(place, body) {
    const add = (src, cls) => { const img = pictureOf(ART + src, cls); body.append(img); return img; };
    if (place.id === 'shop') {
      const keeper = node('span', 'next-shop-keeper');
      const festive = christmasActive(settings.get());
      keeper.classList.toggle('is-plain', !festive);
      keeper.append(pictureOf(ART + (festive ? 'people/rayna/christmas-wave.webp' : 'characters/family_child1_idle.webp')));
      // By the door hangs the sign she drew when she last closed up; a mango until then.
      const sign = fitRound(this._now.shop.sign), board = sign.length ? node('canvas', 'next-shop-sign') : pictureOf(goodArt('mango'), 'next-shop-sign');
      if (sign.length) printMarks(board, sign, { width: 110, height: 110 });
      body.append(shopPicture('next-art'), keeper, board);
      return null;
    }
    if (place.id === 'names' || place.id === 'garden') {
      const unicorn = place.id === 'names';
      const character = new Character(body, { name: unicorn ? 'unicorn' : 'caterpillar', art: true, follow: true, letter: '', stripes: progress.get().unicorn?.stripes || 0 });
      this._chars.push(character);
      if (unicorn) {
        // Once she has written her name, the sign is in her own hand.
        const sign = node('span', 'next-name-sign'), hers = marksSVG(this._now.written, { className: 'next-name-hers', width: 1.35 });
        if (hers) sign.innerHTML = hers; else sign.textContent = this._child;
        sign.insertAdjacentHTML('afterbegin', PENCIL); body.append(sign);
      }
      return character;
    }
    if (place.id === 'cat') { add('home/basket.webp', 'next-art next-basket'); add('stories/black-cat.webp', 'next-cat'); return null; }
    if (place.id === 'doctor') { add('doctor/door.webp', 'next-art'); add('doctor/rayna-welcome.webp', 'next-doctor'); return null; }
    if (place.id === 'boat') { add('riverlight/door.webp', 'next-art'); return null; }
    const spec = VALLEY_THINGS[place.looks || place.route] || place;
    if (spec.art) body.append(pictureOf(spec.art, 'next-art'));
    for (const layer of spec.layers || []) body.append(pictureOf(layer, 'next-art'));
    if (place.id === 'draw' && this._now.pictures[0]) { const paper = node('span', 'next-clip'); paper.append(this.pictureImage(this._now.pictures[0])); body.append(paper); }
    if (place.id === 'paint') { const row = this._now.pictures[1] || this._now.pictures[0]; if (row) { const easel = node('span', 'next-easel'); easel.append(this.pictureImage(row)); body.append(easel); } }
    if (place.id === 'fire') body.prepend(pictureOf(ART + 'next/square/firehouse.webp', 'next-firehouse'));
    if (place.id === 'till') this.addStall(body);
    if (place.id === 'way') add('next/way-bear.webp', 'next-art next-way-bear');
    if (place.id === 'ba' && this._cast.window) { const pane = node('span', 'next-window'); pane.append(pictureOf(ART + this.atBasWindow())); body.append(pane); }
    return null;
  },
  /** The toy machine stands on a toy stall. Beside it sit the newest toys that came alive in it,
   * or, before there are any, the ones she has caught at her shop. */
  addStall(body) {
    body.prepend(pictureOf(ART + 'next/square/stall.webp', 'next-stall'));
    void Promise.all([import('./till/book.js'), import('./till/twin.js')]).then(async ([book, twin]) => {
      const made = (await book.loadTill()).toys.slice(-2); if (!made.length) return; await twin.loadParts(); if (!body.isConnected) return;
      const row = node('span', 'next-stall-toys'); for (const toy of made) { const c = node('canvas'); row.append(c); twin.paintTwin(c, toy, { px: 110, size: false }); }
      body.querySelector('.next-stall-toys')?.remove(); body.append(row);
    }).catch(() => {});
    const toys = node('span', 'next-stall-toys'); for (const toy of this._now.shop.toys.slice(0, 4)) toys.append(pictureOf(ART + 'next/shop/' + { spider: 'spider-caught', kitty: 'kitty-caught', bear: 'bear-caught', chellar: 'chellar-coin' }[toy] + '.webp'));
    if (toys.childElementCount) body.append(toys);
  },
  addCustomer(scene, place) {
    const [who, pose, good] = this._asked;
    const button = node('button', 'next-customer'); button.type = 'button'; button.dataset.destination = place.route;
    button.dataset.customer = who; button.setAttribute('aria-label', place.label + ': someone is waiting');
    const body = node('span', 'next-body');
    const wish = node('span', 'next-wish'); wish.append(pictureOf(ART + 'next/shop/' + good + '.webp', '', ART + 'props/fruit_bowl.webp'));
    body.append(pictureOf(ART + pose, 'next-art'), wish); button.append(body);
    this.answerTaps(button, place, null, body);
    scene.field.append(button); scene.doors.push(button); this._customer = button;
    this._spots.push({ scene: scene.name, id: 'customer', el: button });
  },
  /** Somebody who lives at Ba's and is not already standing about outside. */
  atBasWindow() { return { ba: 'characters/family_grandma_idle.webp', dada: 'characters/family_grandpa_idle.webp', hiralba: 'people/hiralba/wave.webp' }[this._cast.window]; },
  /** One visitor at a time, with a reason: today's last customer carrying the bag she made,
   * or else whoever has something for her tree. Before her first sale nobody else is about. */
  addVisitor() {
    const guest = this._now.wentHome, scene = this._scenes[0], gift = this._treeVisitor;
    let el = null;
    if (guest && guest.who !== this._guest) {
      el = node('button', 'next-visitor'); el.type = 'button'; el.dataset.paintedTouch = 'true'; el.dataset.visitor = guest.who;
      el.setAttribute('aria-label', 'Your customer, with your bag');
      const body = node('span', 'next-body'), pose = pictureOf(guest.poses.at(-1), 'next-art', guest.spare);
      const size = src => { const [tall] = figure(src); pose.style.height = Math.min(118, 100 / tall) + '%'; pose.style.top = 'auto'; };
      size(guest.poses.at(-1));
      const bag = node('span', 'next-bag'), ink = node('canvas', 'next-bag-ink');
      Object.assign(ink.style, { left: BAG_FACE.x * 100 + '%', top: BAG_FACE.y * 100 + '%', width: BAG_FACE.w * 100 + '%', height: BAG_FACE.h * 100 + '%' });
      bag.append(pictureOf(guest.bag), ink); body.append(pose, bag); el.append(body);
      printMarks(ink, guest.marks, { width: 120, height: 78 });
      // A touch plays the joke again, one picture at a time.
      let turn = guest.poses.length - 1;
      const laugh = () => {
        turn = (turn + 1) % guest.poses.length; pose.src = guest.poses[turn]; size(guest.poses[turn]);
        sfx.play(turn ? 'boing' : laughFor(guest.who));
        if (!prefersReducedMotion()) body.animate?.([{ transform: 'none' }, { transform: 'translateY(-9%) rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'none' }], { duration: 560, easing: 'ease-in-out' });
      };
      el.addEventListener('pointerdown', event => { if (event.button === 0) laugh(); });
      el.addEventListener('click', event => { if (event.detail === 0) laugh(); });
    } else if (!guest && this._now.shop.served && gift && !gift.querySelector('.visitor-offering')?.hidden) el = gift;
    if (!el) return;
    scene.field.append(el);
    this._spots.push({ scene: scene.name, id: 'visitor', el });
  },
  /** Somebody's party, half built on the path in front of her shop: a small stage with the
   * same empty places as the yard, and her own things in the ones she has filled. While one of
   * hers is still being made and a season's party comes, that one has a smaller stage of its own. */
  addParty() {
    const party = this._now.party; if (!party) return;
    for (const [i, now] of this._stages.entries()) {
      const scene = this._scenes[0], place = { id: 'party', route: 'party', sound: 'pop', params: { id: now.id } };
      const el = node('button', 'next-party-door'); el.type = 'button'; el.dataset.destination = 'party'; el.dataset.stage = now.id; el.setAttribute('aria-label', labelOf(now));
      const body = node('span', 'next-body'), mini = miniParty(now); body.append(mini); el.append(body); if (!i) Object.assign(this, { _party: el, _mini: mini });
      this.answerTaps(el, place, null, body); scene.field.append(el); this._spots.push({ scene: 'home', id: i ? 'party2' : 'party', el });
      // What she has just made waits to be seen arriving.
      for (const { kind } of needsOf(now.id)) if (now.made[kind] && !now.made[kind].home) mini.querySelector(`[data-kind="${kind}"]`).style.visibility = 'hidden';
    }
  },
  /** It comes in from her side of the picture, big, and hops into its place on the stage. */
  async bringIn() { if (this._bringing) return; this._bringing = true; try { await this.carryIn(); } finally { this._bringing = false; } },
  async carryIn() {
    const party = this._now?.party; if (!party || !this._alive || this._page) return;
    const fresh = this._stages.flatMap(now => needsOf(now.id).map(n => n.kind).filter(kind => now.made[kind] && !now.made[kind].home).map(kind => ({ now, kind }))); if (!fresh.length) return;
    const { thing } = await import('./party/things.js');
    for (const { now, kind } of fresh) {
      if (!this._alive || this._leaving) return;
      const door = this.root.querySelector(`[data-stage="${now.id}"]`), spot = door.querySelector(`[data-kind="${kind}"]`), to = spot.getBoundingClientRect(), view = this.root.getBoundingClientRect(), size = Math.min(170, view.width * .34), fly = node('span', 'next-flying');
      fly.append(thing(kind, now.made[kind])); Object.assign(fly.style, { width: size + 'px', left: view.width / 2 - size / 2 + 'px', top: view.height * .52 - size / 2 + 'px' }); this.root.append(fly);
      const dx = to.left + to.width / 2 - view.left - view.width / 2, dy = to.top + to.height / 2 - view.top - view.height * .52, k = Math.max(.12, to.width / size); sfx.play('twinkle');
      if (!prefersReducedMotion() && fly.animate) await fly.animate([{ transform: 'translateY(60%) scale(.2)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .22 }, { transform: 'none', offset: .5 }, { transform: `translate(${dx * .5}px,${dy * .5 - 90}px) scale(${(1 + k) / 2}) rotate(-12deg)`, offset: .76 }, { transform: `translate(${dx}px,${dy}px) scale(${k})` }], { duration: 1500, easing: 'ease-in-out' }).finished.catch(() => {});
      fly.remove(); if (!this._alive) return;
      spot.style.visibility = ''; sfx.play('place'); now.made[kind].home = true; void saveParty(party);
      if (!prefersReducedMotion()) { door.querySelector('.next-body').animate?.([{ transform: 'none' }, { transform: 'scale(1.1,.86)', offset: .25 }, { transform: 'translateY(-9%) scale(.96,1.08)', offset: .55 }, { transform: 'none' }], { duration: 480, easing: 'ease-out' }); spot.animate?.([{ transform: 'none' }, { transform: 'scale(1.5) rotate(-8deg)', offset: .35 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' }); }
      await new Promise(done => this._timers.push(setTimeout(done, 520)));
    }
    const ready = this._stages.find(now => isReady(now) && !now.held); if (this._alive && ready) { sfx.play('jingle'); this.hint(this.root.querySelector(`[data-stage="${ready.id}"]`)); }
  },
  /** Words she has put somewhere: on the boat, on Dada, on Daddy's back, on the stage, a door, a cake (words-about.js). */
  async wordsAbout() {
    try { if (!this._alive || !((await db.get('kv', 'next:word-places:v1')) || (await db.get('kv', 'next:ba:v1')))) return; const { wordsAbout } = await import('./words-about.js'); if (this._alive) await wordsAbout(this); } catch (e) { console.info('[home] no words about', e?.name, e?.message); }
  },
  /** The newest rangoli she finished lies in front of Ba's door here too. */
  async stepRangoli() {
    try {
      if (!(await db.get('kv', 'next:rangoli:v1')) || !this._alive) return;
      const { latestRangoli, paintRangoli } = await import('./rangoli/keep.js'), r = await latestRangoli(), body = this.root?.querySelector('.next-place--ba .next-body'); if (!r || !body || !this._alive) return;
      const mat = node('canvas', 'next-rangoli'); mat.setAttribute('aria-hidden', 'true'); paintRangoli(mat, r, { size: 180 }); body.prepend(mat);
    } catch (e) { console.info('[home] no rangoli', e?.name); }
  },
  // The Christmas tree, or January's kite roof with Dada, stands in sight on the home
  // page for its season. The rest of the year her flower bed is over the bridge.
  addTree(scene) {
    const season = christmasActive(settings.get()) || uttarayanActive(settings.get());
    if (scene.name !== (season ? 'home' : 'lane')) return;
    const items = [];
    this._offs.push(keepsakeGarden({ root: this.root, field: scene.field, items, doors: [], dailyVisit: this._dailyVisit, who: scene.name === 'home' ? this._cast : {} }));
    const tree = items.find(item => item.id === 'keepsake-tree')?.el, visitor = items.find(item => item.id === 'family-visitor')?.el;
    if (tree) this._spots.push({ scene: scene.name, id: 'tree', el: tree });
    visitor?.remove(); this._treeVisitor = scene.name === 'home' ? visitor : null;
  },

  // ---- Hers ---------------------------------------------------------------------
  pictureImage(row) {
    const url = typeof row.png === 'string' ? row.png : URL.createObjectURL(row.png);
    if (typeof row.png !== 'string') this._urls.push(url);
    return pictureOf(url);
  },
  /** Her three newest pictures on a line over the bridge. A tap holds one up, big. */
  hangPictures() {
    const rows = this._now.pictures, scene = this._scenes[1];
    if (!rows.length || !scene) return;
    const line = node('div', 'next-line'), pins = node('div', 'next-line-row'); line.append(pins);
    for (const row of rows) {
      const pin = node('button', 'next-pinned'); pin.type = 'button'; pin.setAttribute('aria-label', 'See my picture');
      const image = this.pictureImage(row); pin.append(image); pins.append(pin);
      pin.addEventListener('click', () => { if (!this._swiped) this.holdUp(image.src); });
    }
    scene.field.append(line); this._spots.push({ scene: scene.name, id: 'line', el: line });
  },
  holdUp(src) {
    if (this.root.querySelector('dialog')) return;
    const view = node('dialog', 'next-held'); view.setAttribute('aria-label', 'My picture');
    const shut = paintClose(node('button', 'next-held-close')); shut.type = 'button'; shut.setAttribute('aria-label', 'Put my picture away');
    const close = () => { if (view.open) view.close(); view.remove(); };
    view.append(pictureOf(src), shut); sfx.play('chime');
    view.addEventListener('click', close); view.addEventListener('cancel', event => { event.preventDefault(); close(); });
    this.root.append(view); view.showModal();
  },

  // ---- A good place to stop -------------------------------------------------------
  // The moon lantern comes out in the evening or after a proper play. Touch it and the
  // valley goes to sleep: stars, one warm window, Chellar curled up, Ba says goodnight.
  // Touch it again and it is morning. Nothing pushes her to do either.
  addMoon() {
    const scene = this._scenes[0];
    const lamp = node('button', 'next-moon'); lamp.type = 'button';
    lamp.setAttribute('aria-label', 'Good night, valley'); lamp.append(pictureOf(ART + 'riverlight/moon.webp'));
    lamp.hidden = this._moonAway = !moonIsOut({ visits });
    lamp.addEventListener('click', () => this.night(!this.root.classList.contains('is-night')));
    scene.field.append(lamp); this._moon = lamp;
    this._spots.push({ scene: scene.name, id: 'moon', el: lamp });
    const stars = node('div', 'next-stars'); stars.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 26; i++) { const star = node('i', ''); star.style.cssText = `left:${(i * 37 + 11) % 97}%;top:${(i * i * 7 + i * 13) % 40 + 1}%;--late:${(i * 83 % 40) / 10}s;--big:${3 + i * 5 % 4}px`; stars.append(star); }
    scene.trail.after(stars);
    // Once her first sail has come ashore, Bear waits by the lantern to be walked home.
    this._canWalkBear = false;
    void import('../state/voyage.js').then(m => m.readVoyage()).then(voyage => { this._canWalkBear = !!voyage.book?.length; }).catch(() => {});
  },
  night(on, { quiet = false } = {}) {
    if (!this.root || this._leaving) return;
    this.hint(null);
    this.root.classList.toggle('is-night', on);
    this._moon.setAttribute('aria-label', on ? 'Good morning, valley' : 'Good night, valley');
    this._endDusk?.();
    this._endNight?.(); this._endNight = null;
    if (on) void import('./home-night.js').then(m => { if (this._alive && !this._endNight && this.root?.classList.contains('is-night')) this._endNight = m.openNight(this); }).catch(() => {});
    if (!quiet) {
      speech.cancel();
      sfx.play(on ? 'ink_touch' : 'tiny_peep');
    }
    try { music.layer(on ? 'calm' : 'map'); } catch (_) { /* the quiet still comes */ }
    if (on && !quiet && !settings.get().muted) this._endDusk = lantern(() => {
      if (this._alive && !this._leaving && this.root?.classList.contains('is-night') &&
          !document.querySelector('dialog[open]') && !speech.isSpeaking()) void speech.say('grandma_goodnight');
    });
    // Everyone settles: Chellar curls up, the unicorn nods, Rayna closes her eyes.
    for (const character of this._chars) character.set?.(on ? 'sleepy' : 'idle');
    // Their closed-eyes pictures are not part of this page's first load: fetch them, then ask again.
    if (on) void art.ensure(['characters/unicorn_sleepy_grey', 'characters/unicorn_sleepy', 'characters/caterpillar_sleepy']).then(() => {
      if (this.root?.classList.contains('is-night')) for (const character of this._chars) character.set?.('idle').set?.('sleepy');
    }).catch(() => {});
    const cat = this.root.querySelector('.next-scene--home .next-cat'), keeper = this.root.querySelector('.next-shop-keeper img');
    for (const [img, asleep] of [[cat, 'hide/resting-cat.webp'], [keeper, 'people/rayna/hug.webp']]) {
      if (!img) continue;
      img.dataset.day ||= img.getAttribute('src'); img.src = on ? ART + asleep : img.dataset.day; img.classList.toggle('is-asleep', on);
    }
    this._bear?.remove(); this._spots = this._spots.filter(spot => spot.id !== 'bear'); this._bear = null;
    this.seat();
    if (!on || quiet || !this._canWalkBear) return;
    const bear = this._bear = node('button', 'next-bear'); bear.type = 'button'; bear.setAttribute('aria-label', 'Walk Bear home');
    bear.append(pictureOf(ART + 'home/plush_bear_idle.webp'));
    bear.addEventListener('click', () => {
      if (this._leaving || router.isMoving()) return;
      this._leaving = true; sfx.play('chime');
      void router.go('moonpath').then(moved => { if (!moved) this._leaving = false; });
    });
    this._scenes[0].field.append(bear); this._spots.push({ scene: 'home', id: 'bear', el: bear }); this.arrange();
  },

  // ---- Layout -----------------------------------------------------------------
  arrange() {
    const root = this.root; if (!root) return;
    const width = root.clientWidth, height = root.clientHeight;
    if (!width || !height) return;
    const page = pageFor(width, height);
    const pageName = ['wide', 'tall', 'phone', 'short'].find(name => page === pageFor(...{ wide: [1180, 820], tall: [820, 1180], phone: [390, 844], short: [844, 390] }[name]));
    root.dataset.page = pageName;
    for (const spot of this._spots) {
      const sheet = page[spot.scene] || null;
      const wanted = sheet ? sheet[STANDS_FOR[spot.id] || spot.id] : gridSpot(page, spot.index);
      if (!wanted) { spot.el.hidden = true; continue; }
      const { x, y, w, h } = placeOn(page, wanted, width, height);
      Object.assign(spot.el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', zIndex: String(2 + Math.round(wanted.foot / page.h * 100)) });
      spot.el.classList.toggle('is-flipped', wanted.flip === true);
    }
    if (this._pageName !== pageName) {
      this._pageName = pageName;
      for (const scene of this._scenes) { scene.trail.replaceChildren(); if (scene.name === 'home' && !halloweenActive(settings.get())) trails(scene.trail, pageName, page, Math.round(width), Math.round(height), root.classList.contains('is-snowy')); }
    }
    this.seat(); this._green?.(); this._square?.arrange();
    this.hint(null);
  },

  // ---- Moving along the valley --------------------------------------------------
  turnTo(index, { quiet = false } = {}) {
    if (!this._alive || index < 0 || index >= this._scenes.length || (index === this._page && !quiet)) return;
    const from = quiet ? -1 : this._page;
    this._page = index; this.root.dataset.at = index;
    this.hint(null);
    if (!quiet && index) sfx.play('whoosh');
    this._scenes.forEach((scene, i) => { scene.el.classList.toggle('is-here', i === index); scene.el.inert = i !== index; });
    this.root.classList.toggle('is-away', index > 0);
    this._back.hidden = index === 0; this._prev.hidden = index < 2;
    this._next.hidden = index >= this._scenes.length - 1;
    const name = this._scenes[index].name; if (name === 'bend') this.openSquare(true); else if (name === 'lane') this._timers.push(setTimeout(() => { if (this._alive) this.openSquare(); }, 900));
    if (!index && !quiet) this._timers.push(setTimeout(() => void this.bringIn(), 700)); // something may still be waiting to be carried in
    const gear = document.getElementById('parent-entry'); if (gear) gear.classList.toggle('is-set-aside', index > 0);
    if (quiet || prefersReducedMotion()) return;
    const way = index > from ? 1 : -1;
    this._scenes[index].el.animate?.([{ transform: `translateX(${way * 9}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.22,.61,.36,1)' });
  },
  watchSwipes() {
    let start = null;
    const down = e => { if (e.isPrimary !== false) start = { id: e.pointerId, x: e.clientX, y: e.clientY }; this._swiped = false; };
    const up = e => {
      if (!start || start.id !== e.pointerId) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y; start = null;
      if (this._leaving || this.root.querySelector('dialog[open]')) return;
      if (Math.abs(dx) < Math.max(90, innerWidth * .12) || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      // The lift at the end of a swipe is not a tap on whatever is under it.
      this._swiped = true; this._timers.push(setTimeout(() => { this._swiped = false; }, 60));
      this.turnTo(this._page + (dx < 0 ? 1 : -1));
    };
    this.root.addEventListener('pointerdown', down);
    this.root.addEventListener('pointerup', up);
    this.root.addEventListener('pointercancel', () => { start = null; });
  },

  // ---- "Where do I touch?" ------------------------------------------------------
  watchIdle() {
    // One calm voice: two short lines at most (one when she has only just come back), then
    // only a quiet hand, and that less and less often. She tries longest when left alone.
    let timer = 0, turn = 0, spoken = 0, moved = 0;
    const most = visits > 1 ? 1 : 2;
    const wait = ms => { clearTimeout(timer); timer = setTimeout(show, ms); };
    const blocked = () => this._leaving || this.root.classList.contains('is-night') || document.hidden || router.isMoving() || session.isBreakLocked() || document.querySelector('dialog[open], .kite-rooftop, .play-entry-cover, .rv-adult-gate');
    const show = () => {
      if (!this._alive) return;
      if (blocked()) { wait(HINT_EVERY_MS); return; }
      const doors = this._scenes[this._page].doors.filter(door => !door.classList.contains('next-customer'));
      // Something new under the tree (always so on Christmas morning) is worth a turn too.
      const tree = this._page === 0 && this.root.querySelector('.valley-keepsake-tree:has(.keepsake-waiting)');
      if (tree) doors.splice(2, 0, tree);
      // Everything is there and nobody has come yet: that is worth the first turn. A party with
      // something still missing is only one of the places, and gets no voice.
      if (this._page === 0) for (const now of [...this._stages].reverse()) doors.splice(isReady(now) && !now.held ? 0 : 2, 0, this.root.querySelector(`[data-stage="${now.id}"]`));
      const door = doors[turn % Math.max(1, doors.length)];
      if (door) {
        // Two turns out of three it is still the shop on the home page.
        const shop = this._page === 0 && turn % 3 !== 2 ? doors[0] : door;
        this.hint(shop);
        const place = ALL_PLACES.find(p => p.route === shop.dataset.destination || p.was === shop.dataset.destination);
        // At the shop the voice greets whoever is standing there: "Kem cho, Ba?" The question before it
        // comes once a visit, and a customer is greeted once: every time she comes home is far too often.
        const ask = Date.now() - askedAt > VISIT_MS ? 'ui_map_invite' : '', hello = greeted === this._guest ? '' : `mkt_${this._guest}_hello`;
        const line = (place?.id === 'shop' ? [ask, hello] : [place?.line]).find(key => PHRASES[key]);
        if (line && spoken < most && !settings.get().muted && speech.isUnlocked?.() && !speech.isSpeaking()) { spoken++; if (line === ask) askedAt = Date.now(); if (line === hello) greeted = this._guest; void speech.say(line); }
      }
      turn++; wait(HINT_EVERY_MS * Math.min(5, Math.max(1, turn - 1)));
    };
    const again = () => { this.hint(null); wait(HINT_EVERY_MS); };
    // While her hand is moving nobody helps.
    const moving = event => { if (!event.buttons || performance.now() - moved < 250) return; moved = performance.now(); again(); };
    document.addEventListener('pointermove', moving, true); this._offs.push(() => document.removeEventListener('pointermove', moving, true));
    for (const type of ['pointerdown', 'keydown', 'visibilitychange']) document.addEventListener(type, again, true);
    this._offs.push(() => { clearTimeout(timer); for (const type of ['pointerdown', 'keydown', 'visibilitychange']) document.removeEventListener(type, again, true); });
    wait(FIRST_HINT_MS);
  },
  /** A hand comes and taps the thing, once. `null` puts the hand away. */
  hint(target) {
    clearTimeout(this._hintTimer);
    this.root?.querySelectorAll('.is-hinted').forEach(el => el.classList.remove('is-hinted'));
    this._handMotion?.cancel(); this._handMotion = null;
    if (!this._hand) return;
    this._hand.hidden = true;
    if (!target) return;
    const box = target.getBoundingClientRect(), view = this.root.getBoundingClientRect();
    const size = Math.min(110, Math.max(64, box.width * .3));
    Object.assign(this._hand.style, { width: size + 'px', height: size + 'px', left: box.left - view.left + box.width * .52 + 'px', top: box.top - view.top + box.height * .56 + 'px' });
    this._hand.hidden = false; target.classList.add('is-hinted');
    if (!prefersReducedMotion()) {
      this._handMotion = this._hand.animate?.([
        { opacity: 0, transform: 'translate(34px,46px)' }, { opacity: 1, transform: 'none', offset: .28 }, { transform: 'scale(.84)', offset: .4 },
        { transform: 'none', offset: .52 }, { transform: 'scale(.84)', offset: .64 }, { opacity: 1, transform: 'none', offset: .78 }, { opacity: 0, transform: 'translate(12px,18px)' },
      ], { duration: 2600, easing: 'ease-in-out' });
      target.querySelector('.next-body')?.animate?.([{ transform: 'none' }, { transform: 'none', offset: .38 }, { transform: 'scale(1.03,.96)', offset: .44 }, { transform: 'translateY(-3%)', offset: .54 }, { transform: 'none', offset: .66 }, { transform: 'none' }], { duration: 2600 });
    }
    this._hintTimer = setTimeout(() => this.hint(null), 2600);
  },

  busy() { return false; },
  /** Back gesture: put a sheet away, else one step back to the shop, else stay home. */
  onBack() {
    if (!this.root || closeNews(this.root)) return;
    // The kite roof opens over the whole page, not inside this one.
    const open = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (open) { open.querySelector('.way-back,.card-close')?.click(); return; }
    if (this._page) this.turnTo(0);
  },
  unmount() {
    this._endDusk?.();
    this._endDusk = null;
    asleep = !!this.root?.classList.contains('is-night');
    left = this._page ? { name: this._scenes[this._page]?.name, at: Date.now(), day: session.today() } : null;
    this._square?.stop(); this._square = this._opening = this._green = null;
    this._alive = false;
    this._endNight?.(); this._endNight = null;
    clearTimeout(this._hintTimer);
    document.getElementById('parent-entry')?.classList.remove('is-set-aside');
    this._resize?.disconnect();
    this._timers?.forEach(clearTimeout);
    this._offs?.forEach(off => off());
    this._chars?.forEach(character => character.destroy());
    this._urls?.forEach(url => URL.revokeObjectURL(url));
    this._mute?.destroy?.();
    this._offs = []; this._timers = []; this._chars = []; this._urls = []; this._spots = []; this._scenes = [];
    this._party = this._mini = null; this.root = this._hand = this._customer = this._moon = this._bear = this._treeVisitor = this._now = null;
  },
};
export default home;
