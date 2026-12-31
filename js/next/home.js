import { laughFor } from '../audio/room-sounds.js';
// The new home. One picture with four places in it, her shop the biggest, and one thing that is
// plainly next: it stands in the light, and as often as not it is somebody who has come to
// fetch her (calls.js). Everything else stands along the road, and she can drag that along.
// She is almost four and cannot read: size, light and somebody waiting say "here".
import router, { tapify, muteButton } from '../world/router.js';
import { Character } from '../world/characters.js';
import { paintArrow, paintWayBack, paintClose, noteWayBackTap } from '../world/way-back.js';
import { addScenery, prefersReducedMotion } from '../world/scene.js';
import { touchTheScene } from '../world/pip.js';
import { openValleyDoor, paintingsDecoded } from '../world/screens/map.js';
import { VALLEY_DOORS, VALLEY_THINGS } from '../world/valley-places.js';
import { christmasActive, halloweenActive, seasonNow, snowySeason, uttarayanActive, valleyLandscape } from '../data/season.js';
import { isPreviewRouteEnabled } from '../data/preview-access.js';
import { valleyProfile } from '../data/valley-profiles.js';
import { PHRASES } from '../data/phrases.js';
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
import { HOME_PLACES, CREEK_PLACES, BEND_PLACES, ALL_PLACES, doorNow, EXTRA_ROUTES, EXTRAS_PER_PAGE, pageFor, placeOn, gridSpot } from './places.js';
import { waitingAtShop } from './business/save-day.js';
import { GUESTS, goodArt } from './shop/plan.js';
import { BAG_FACE } from './shop/layout.js';
import { figure } from './shop/figures.js';
import { printMarks } from './shop/paper.js';
import { marksSVG } from './ink-paint.js';
import { readHome, fitRound, moonIsOut } from './alive.js';
import { backHome, canFulfill } from './asks.js';
import { cast, seats, HOSTS } from './whereabouts.js';
import { greenArt, shapeOf } from './square-plan.js';
import { miniParty, labelOf } from './party/mini.js';
import { needsOf, isReady, missing, inSeason } from './party/plan.js';
import { choose, shown, gone, partOf, changeCalls, loadCalls, whoIsNext } from './calls.js';
import { newestThing, addHers } from './hers.js';
import { laughedAt, addAgain, rollAway } from './again.js';

import { saveParty, stages } from './party/save.js';
import { shopPicture, pictureOf, closeNews } from './entry.js';
import { nextHomeOn } from './pref.js';

const ART = 'assets/art/final/';
const STANDS_FOR = { bear: 'visitor', daybook: 'customer' }; // at night, where somebody stood by day
const ASIDE = { party: 'party2', party2: 'party3' }; // while somebody has come to fetch her, or something else is worth doing, the stages make room
const FIRST_HINT_MS = 4500, HINT_EVERY_MS = 9000, REVEAL_WAIT_MS = 1500;
const PENCIL = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 52 17 36 44 9q4-4 8 0l3 3q4 4 0 8L28 47Z" fill="#ffd34d" stroke="#5a3a2c" stroke-width="4" stroke-linejoin="round"/><path d="m12 52 5-16 11 11Z" fill="#fff3dc" stroke="#5a3a2c" stroke-width="4" stroke-linejoin="round"/><path d="m38 15 11 11" stroke="#5a3a2c" stroke-width="4"/></svg>';
const node = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
let visits = 0, visitsOn = ''; // how often she has come home since the game was opened, today
let fromTheMoon = false; // she has just walked Bear home, or read her book by the moon: the valley is still asleep
let left = null; // the page she went out from, and when: a room's door brings her back to it, not to the shop
bus.on('screen:leave', ({ id } = {}) => { if (id === 'welcome' || id === 'party') left = null; fromTheMoon = id === 'moonpath' || id === 'day-book' && asleep; if (id !== 'next-home') asleep = false; });
// Whoever is calling her says it the way they would at home.
const AT_HOME = { chase_get: 'gu_chase_get', story_door_treat: 'gu_door_give', cat_missing: 'gu_night_gone', story_rain_ba: 'gu_rain_ba', halloween_ba_knock: 'ba_come', ui_lets_draw: 'gu_draw_come' };
let cameFrom = '', playedPart = ''; // the room she has just come home from, and which story or act it was
bus.on('screen:enter', ({ id, params } = {}) => { if (id === 'next-home' || id === 'map' || id === 'welcome') return; cameFrom = id; playedPart = partOf(params); if (nextHomeOn()) void changeCalls(state => gone(state, id, partOf(params))); });
let greeted = ''; // the customer she has already been told about
let missedHim = 0; // how often she went into a room before Daddy had got to the funny part
let saidToday = ''; // the one thing that has already been named for her today
const VISIT_MS = 3 * 3600e3, SAY_MS = 1300;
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

// One trodden path from her feet to the shop's counter, and a thinner one that wanders off to the
// arrow and goes on down the road, page after page. Drawn on the same four pages as the places.
const TRAILS = {
  wide: { main: 'M395 834C451 736 505 674 505 548L621 548C630 683 694 748 773 834Z', side: ['M675 700C891 606 985 694 1200 588','M571 705C389 641 350 484 151 422','M449 651Q329 707 180 705'], road: ['M-16 616C180 590 330 604 520 590S930 548 1196 616'] },
  tall: { main: 'M330 1196C392 1070 352 910 354 762L486 762C490 900 540 1050 520 1196Z', side: ['M490 900C590 850 720 850 836 822'], road: ['M-16 822C150 760 330 776 470 760S700 770 836 822'] },
  phone: { main: 'M128 856C166 740 160 620 168 480L244 480C246 610 256 730 236 856Z', side: ['M224 700C280 672 340 690 404 684'], road: ['M-14 684C90 650 250 664 404 684'] },
  short: { main: 'M304 398C355 358 380 327 380 264L443 264C450 330 480 371 515 398Z', side: ['M455 331C622 281 746 340 856 305','M416 335C295 288 229 209 128 188','M322 293Q230 332 145 340'], road: ['M-10 290C160 262 420 280 560 262S760 262 854 290'] },
};
// The path with its soft edge is painted once onto its own small sheet, so nothing on the home
// that moves can ask for a full-screen blur again. It is only ever soft, so one dot per dot will do.
function trails(host, pageName, page, width, height, snowy, first) {
  const { main, side, road } = TRAILS[pageName];
  const wide = Math.round(page.w * .042);
  const lines = (first ? side : road).map(d => `<path d="${d}" fill="none" stroke-width="${wide}" stroke-linecap="round"/>`).join('');
  const soft = (2 * page.w / Math.max(1, width)).toFixed(2), paint = (color, extra) => `<g fill="${color}" stroke="${color}" ${extra}>${lines}${first ? `<path d="${main}"/>` : ''}</g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${page.w} ${page.h}" preserveAspectRatio="none"><filter id="s" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="${soft}"/></filter><g filter="url(#s)" opacity=".9">${paint(snowy ? '#b9a3c6' : '#c99f6c', 'transform="translate(0 5)" opacity=".55"')}${paint(snowy ? '#f3ddc4' : '#f2d9a6', '')}</g></svg>`;
  const sheet = document.createElement('canvas'), art = new Image(); sheet.width = width; sheet.height = height; host.replaceChildren(sheet);
  art.onload = () => { if (sheet.width) sheet.getContext('2d')?.drawImage(art, 0, 0, width, height); };
  art.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
}

export const home = {
  id: 'next-home',
  async mount(host, params = {}) {
    this._alive = true; this._leaving = this._bringing = this._joking = this._homeSeen = this._callRecorded = this._wordsUp = this._going = false;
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
    this._open = route => isPreviewRouteEnabled(route) && (VALLEY_DOORS.includes(route) || registered.has(route)) && settings.isActivityEnabled(route);
    const [now, state, next, made, funny] = await Promise.all([readHome(this._child), loadCalls(), settledWithin(whoIsNext({ open: this._open, winter: christmasActive(settings.get()) }), 1500), newestThing(), laughedAt()]);
    if (!this._alive) return;
    this._now = now; this._made = made;
    if (visitsOn !== session.today()) { visitsOn = session.today(); visits = missedHim = 0; }
    visits++;
    this._calls = state; this.whoIsHere(state, next || {});
    this.buildScene('home', HOME_PLACES);
    this.buildScene('creek', CREEK_PLACES);
    this.addVisitor();
    this.addCaller();
    this.addParty();
    this.addMoon();
    this.addKite();
    this.hangPictures();
    if (made || this._open('draw-along') || BEND_PLACES.some(p => this._open(p.route))) this.buildScene('bend', BEND_PLACES);
    // Her actual drawing also lives on the board, the line, and the green.
    // Bring the pedestal to the road as she makes it. Otherwise, keep the road
    // clear for somebody who came to meet her or a party she started.
    if (['draw-along','words-room'].includes(cameFrom) || (!this._caller && !this._stages.length && !this._now.wentHome)) addHers(this);
    addAgain(this, funny);
    // If a grown-up closed every creek door, keep the water only for her visitor or pictures.
    const creek = this._scenes.find(scene => scene.name === 'creek');
    if (creek && !creek.field.childElementCount) {
      creek.el.remove();
      this._scenes.splice(this._scenes.indexOf(creek), 1);
    }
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
    this._offs.push(touchTheScene(root), bus.on('play:ready', () => this.noteCaller()));

    this.lit()?.classList.add('is-lit');
    this.turnTo(Math.min(this._scenes.length - 1, Math.max(0, Number(params.page) || this.pageLeft())), { quiet: true });
    this.arrange();
    this._resize = new ResizeObserver(() => this.arrange());
    this._resize.observe(root);
    this.watchSwipes();
    this.watchIdle();
    if (fromTheMoon) { this._moon.hidden = false; this.night(true, { quiet: true }); }
    this._timers.push(setTimeout(() => { if (this._page) void this.wordsAbout(); void this.homecoming(); }, 900), setTimeout(() => { void this.stepRangoli(); void this.ourToran(); }, 1200));
    if (this._opening) await settledWithin(this._opening, REVEAL_WAIT_MS);
    if (!this._alive) return;
    void import('./green/entry.js').then(m=>m.addEars(this)).catch(()=>{});
    await settledWithin(paintingsDecoded(this._scenes[this._page].el), REVEAL_WAIT_MS);
  },
  /** Where she went out from, if that was a moment ago. A new visit, or a new day, begins at her shop. */
  pageLeft() {
    const was = left; left = null;
    if (!was || Date.now() - was.at > VISIT_MS || was.day !== session.today() || fromTheMoon) return 0;
    return Math.max(0, this._scenes.findIndex(scene => scene.name === was.name));
  },

  // ---- Building ---------------------------------------------------------------
  /** Nobody stands in two places at once (whereabouts.js), and one thing is plainly next (calls.js). */
  whoIsHere(state, next) {
    const all = this._now.party ? stages(this._now.party) : [], season = now => inSeason(now.id, seasonNow()), today = session.today();
    const guest = this._waiting && GUESTS[this._waiting.who];
    this._asked = guest ? [this._waiting.who, guest.art(guest.ask).replace(ART, ''), this._waiting.good] : [''];
    const who = this._now.wentHome?.who, out = new Set([who].filter(Boolean)); this._guest = this._asked[0];
    // stages() returns only the parties still standing. Most days there are none.
    for (const now of all) if (now.id !== 'newyear') out.add(HOSTS[now.id]);
    const it = this._today = choose({ state, first: !this._now.shop.served, parties: all.map(now => ({ ...now, season: season(now) })), minutes: session.elapsedMs() / 60000,
      guest: !!who && cameFrom === 'corner-shop', today, open: route => route === 'party' ? all.length > 0 : route === 'corner-shop' || this._open(route), free: id => !out.has(id), patient: next.patient, iceGuest: next.iceGuest, buyer: next.buyer });
    this._stages = all.sort((a, b) => (b.id === it.party) - (a.id === it.party)); // the one to do is the big one
    // One caller at a time: her customer stands at the counter while the shop is the thing to do. Else he has gone in out of the cold.
    this._waits = !!guest && it.id === 'shop'; this._here = { customer: this._waits ? this._guest : '', guest: who || '', caller: it.face?.who || '', party: this._stages[0]?.id || '', also: this._stages[1]?.id || '' };
    this._cast = cast({ ...this._here, january: this._open('ba-roof') && uttarayanActive() });
  },
  /** The painted ones who come and go: whose party it is, Chellar in his basket, Bear on his bridge. */
  seat() {
    if (!this.root) return;
    const water = this._scenes[this._page]?.name === 'creek';
    const at = seats({ ...this._here, night: this.root.classList.contains('is-night'), lantern: !!this._bear, water });
    this.root.querySelector('.next-party-door[data-stage="' + this._here.also + '"] .npm-host')?.classList.toggle('is-out', !at.stage2);
    // At night Chellar sleeps on the path by her shop, and his basket down the road is empty.
    const asleep = this.root.classList.contains('is-night'); this._nap?.classList.toggle('is-out', !at.basket);
    for (const [cls, here] of [['.npm-host', at.stage], ['.next-cat', at.basket && !asleep], ['.next-way-bear', at.bridge], ['.next-again-daddy', at.doorway]]) this.root.querySelector(cls)?.classList.toggle('is-out', !here);
  },
  buildScene(name, places) {
    this._scenes ||= [];
    if (name === 'home') this._scenes = [];
    const el = node('section', 'next-scene next-scene--' + name.replace(/\d+$/, ''));
    el.dataset.scene = name;
    const scenery = addScenery(el, name === 'home' ? 'map' : 'bridge', { foreground: false });
    // Every other page is the same painting the other way round, so where two pages meet it is one valley.
    if (name === 'creek') scenery.classList.add('is-turned');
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
      if (place.id === 'shop' && this._waits) this.addCustomer(scene, place);
    }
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
    this._opening ||= import('./square.js').then(m => m.openSquare(this, scene)).then(square => { if (!square) return null; if (!this._alive || !this._scenes.includes(scene)) { square.stop(); return null; } this._square = square; this.arrange(); return square; }).catch(error => { console.info('[home] the green stays empty', error?.name); return null; });
    if (enter) void this._opening.then(square => { if (this._alive && this._scenes[this._page] === scene) void square?.enter(); });
    return this._opening;
  },
  // The picture above the arrow belongs to the same button. A nonreader can
  // see one real destination around the bend without another page of icons.
  signpost(scene) {
    this._next.querySelector('.next-signpost')?.remove();
    this._next.setAttribute('aria-label', 'More of the valley');
    if (!scene) return;
    const has = id => scene.field.querySelector('.next-place--' + id);
    let src, label;
    if (scene.name === 'creek') {
      if (has('way')) [src, label] = ['next/way-bridge.webp', 'Bear’s bridge'];
      else if (has('cat')) [src, label] = ['stories/black-cat.webp', 'Chellar'];
      else if (has('stories')) [src, label] = ['next/storybook.webp', 'Stories'];
      else if (has('icecream')) [src, label] = ['ice-cream-shop/door.webp', 'Ice cream'];
      else [src, label] = ['home/drawing-door.webp', 'By the water'];
    } else if (scene.name === 'bend') {
      [src, label] = has('fire') ? ['next/fire/engine-calm.webp', 'The elephant fire engine']
        : has('kitten') ? ['next/kitten/offer.webp', 'The kitten']
        : ['stickers/draw_house.webp', 'The village green'];
    } else {
      const door = scene.doors[0];
      if (!door) return;
      src = VALLEY_THINGS[door.dataset.destination]?.art?.slice(ART.length);
      label = door.getAttribute('aria-label');
      if (!src) return;
    }
    const preview = node('span', 'next-signpost');
    preview.append(pictureOf(ART + src));
    if (src === 'next/way-bridge.webp') {
      preview.classList.add('has-bridge');
      preview.append(pictureOf(ART + 'next/way-bear.webp', 'next-sign-bear'));
    }
    if (scene.name === 'creek' && has('icecream') && label !== 'Ice cream') {
      preview.classList.add('has-cone');
      preview.append(pictureOf(ART + 'stickers/draw_icecream.webp', 'next-sign-cone'));
      label += ' and ice cream';
    }
    if (scene.name === 'bend' && has('kitten') && has('fire')) {
      preview.classList.add('has-kitten');
      preview.append(pictureOf(ART + 'next/kitten/offer.webp', 'next-sign-kitten'));
      label += ' and the kitten';
    }
    this._next.prepend(preview);
    this._next.setAttribute('aria-label', 'Further along the road. ' + label);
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
    button.dataset.room = place.route;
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
        // First visit matches the sign. An unfinished tag takes priority on the next visit.
        const word = place.id === 'names' && !this._now.written ? { word: this._child, preferDraft: true } : {};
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
      keeper.append(pictureOf(ART + (festive ? 'people/rayna/christmas-wave.webp' : 'next/shop/keeper-hello.webp')));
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
    if (place.id === 'ba') {
      add('family-home/ba-room-mandir.webp', 'next-art next-sanctum');
      const light = node('span', 'next-lamp');
      light.append(pictureOf(ART + 'family-home/mandir-diya-lit.webp')); body.append(light);
      if (this._cast.window) {
        const who = this._cast.window;
        body.append(pictureOf(ART + (who === 'hiralba' ? this.atBasWindow() : 'people/' + who + '/namaste.webp'), 'next-host'));
      }
      return null;
    }
    if (place.id === 'cat') { add('home/basket.webp', 'next-art next-basket'); add('stories/black-cat.webp', 'next-cat'); return null; }
    if (place.id === 'doctor') { add('doctor/door.webp', 'next-art'); add('doctor/rayna-welcome.webp', 'next-doctor'); return null; }
    if (place.id === 'boat') { add('riverlight/door.webp', 'next-art'); return null; }
    const spec = VALLEY_THINGS[place.looks || place.route] || place;
    if (spec.art) body.append(pictureOf(spec.art, 'next-art'));
    for (const layer of spec.layers || []) body.append(pictureOf(layer, 'next-art'));
    if (place.id === 'draw' && this._now.pictures[0]) { const paper = node('span', 'next-clip'); paper.append(this.pictureImage(this._now.pictures[0])); body.append(paper); }
    if (place.id === 'paint') { const row = this._now.pictures[1] || this._now.pictures[0]; if (row) { const easel = node('span', 'next-easel'); easel.append(this.pictureImage(row)); body.append(easel); } }
    if (place.id === 'kitten') body.prepend(pictureOf(ART + 'next/kitten/cushion.webp', 'next-art next-cushion'));
    if (place.id === 'fire') body.prepend(pictureOf(ART + 'next/square/firehouse.webp', 'next-firehouse'));
    if (place.id === 'till') this.addStall(body);
    if (place.id === 'way') add('next/way-bear.webp', 'next-art next-way-bear');
    return null;
  },
  /** The toy machine stands on a toy stall. Beside it sit the newest toys that came alive in it,
   * or, before there are any, the ones she has caught at her shop. */
  addStall(body) {
    body.prepend(pictureOf(ART + 'next/square/stall.webp', 'next-stall'));
    void Promise.all([import('./till/book.js'), import('./till/twin.js'), import('./till/drawn.js')]).then(async ([book, twin, drawn]) => {
      const made = (await book.loadTill()).toys.slice(-2); if (!made.length) return; await twin.loadParts(); if (!body.isConnected) return;
      const row = node('span', 'next-stall-toys'); for (const toy of made) { const c = node('canvas'); row.append(c); drawn.paintToy(c, toy, { px: 110 }); }
      body.querySelector('.next-stall-toys')?.remove(); body.append(row);
    }).catch(() => {});
    const toys = node('span', 'next-stall-toys'); for (const toy of this._now.shop.toys.slice(0, 4)) toys.append(pictureOf(ART + 'next/shop/' + { spider: 'spider-caught', kitty: 'kitty-caught', bear: 'bear-caught', chellar: 'chellar-coin' }[toy] + '.webp'));
    if (toys.childElementCount) body.append(toys);
  },
  addCustomer(scene, place) {
    const [who, pose, good] = this._asked;
    const shop = scene.doors.at(-1);
    const button = node('span', 'next-customer');
    button.dataset.customer = who; button.setAttribute('aria-hidden', 'true');
    shop.setAttribute('aria-label', place.label + '. A customer is waiting.');
    const body = node('span', 'next-body');
    const wish = node('span', 'next-wish'); wish.append(pictureOf(ART + 'next/shop/' + good + '.webp', '', ART + 'props/fruit_bowl.webp'));
    body.append(pictureOf(ART + pose, 'next-art'), wish); button.append(body);
    // The customer and the counter are one doorway, including the first tap
    // through the cover and switch navigation.
    shop.append(button); this._customer = button;
  },
  // January's way in is visible even before the first visit to Ba's house.
  // The moon still has its own sky. Nothing is perched on the mandir.
  addKite() {
    const who = this._cast.roof;
    if (!who) return;
    const scene = this._scenes[0], door = node('button', 'next-patang');
    door.type = 'button'; door.setAttribute('aria-label', 'Fly a kite on the roof');
    const spool = who === 'dada' ? 'kite-spool' : 'kite-cheer';
    const flyer = pictureOf(ART + 'people/' + who + '/' + spool + '.webp', 'next-flyer');
    const paper = pictureOf(ART + 'january/patang-red.webp', 'next-sail');
    const thread = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    thread.setAttribute('viewBox', '0 0 100 100'); thread.setAttribute('preserveAspectRatio', 'none');
    thread.setAttribute('aria-hidden', 'true');
    const string = document.createElementNS(thread.namespaceURI, 'path');
    string.setAttribute('d', 'M 27 63 Q 56 56 72 25');
    string.setAttribute('fill', 'none'); string.setAttribute('stroke', '#633b27');
    string.setAttribute('stroke-width', '1.6'); string.setAttribute('vector-effect', 'non-scaling-stroke');
    thread.append(string); door.append(thread, flyer, paper);
    scene.field.append(door); scene.doors.push(door);
    this._spots.push({ scene: 'home', id: 'roof', el: door });
    this.answerTaps(door, { id: 'roof', route: 'ba-roof', sound: 'whoosh' }, null, paper);
    // The preview is optional. Keep the red sail until all the paper has loaded.
    void import('./kites/save.js').then(async ({ loadRoof }) => {
      const latest = (await loadRoof()).kites[0];
      if (!latest || !paper.isConnected) return;
      const white = pictureOf(ART + 'next/kites/white.webp');
      const [{ kiteImage }] = await Promise.all([import('./kites/studio.js'), white.decode()]);
      if (!paper.isConnected) return;
      const sail = kiteImage({ white }, latest); sail.className = 'next-sail';
      paper.replaceWith(sail);
    }).catch(() => {});
  },
  /** Somebody who lives at Ba's and is not already standing about outside. */
  atBasWindow() { return { ba: 'characters/family_grandma_idle.webp', dada: 'characters/family_grandpa_idle.webp', hiralba: 'people/hiralba/wave.webp' }[this._cast.window]; },
  /** One visitor at a time, with a reason: today's last customer carrying the bag she made,
   * showing what she sold them. Before her first sale nobody else is about.
   * When somebody has come to fetch her, the one with the bag has walked on down the road. */
  addVisitor() {
    const guest = this._now.wentHome, scene = this._today.face || this._stages.length || cameFrom !== 'corner-shop' ? this._scenes.find(s => s.name === 'creek') : this._scenes[0];
    if (!scene) return;
    let el = null;
    if (guest && guest.who !== this._here.customer) {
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
    }
    if (!el) return;
    scene.field.append(el);
    this._spots.push({ scene: scene.name, id: 'visitor', el });
  },
  /** Who has come to fetch her. They walk in from the road they came along, and one touch goes there. */
  addCaller() {
    const { face, call } = this._today; if (!face) return;
    const el = node('button', 'next-caller is-' + (face.move || 'sway')); el.type = 'button'; el.dataset.destination = call.route; el.dataset.caller = face.who; el.dataset.call = call.id;
    el.setAttribute('aria-label', PHRASES[call.line]?.text || 'Somebody needs you');
    const body = node('span', 'next-body'), pose = pictureOf(face.art, 'next-art'); body.append(pose);
    if (face.cloud) { const rain = node('span', 'next-rain'); rain.append(pictureOf(ART + 'next/stories/cloud.webp'), ...Array.from({ length: 6 }, () => node('i', ''))); body.append(rain); }
    if (call.wish) { const wish = node('span', 'next-wish'); wish.append(...(call.wish === 'cone' ? ['strawberry', 'cone'].map(part => pictureOf(ART + 'ice-cream-shop/' + part + '.webp', 'is-' + part)) : [pictureOf(call.wish)])); body.append(wish); }
    el.append(body); this.answerTaps(el, { id: 'caller', route: call.route, sound: { bear: 'tiny_peep', chellar: 'meow', kitten: 'meow', kitty: 'meow', caterpillar: 'nibble', spark: 'giggle', pip: 'tiny_peep' }[face.who] || laughFor(face.who), params: call.params }, null, body);
    this._scenes[0].field.append(el); this._caller = el; this._spots.push({ scene: 'home', id: 'caller', el });
  },
  /** The one thing that stands in the light, as an element. */
  lit() {
    const it = this._today, root = this.root; if (!it || !root) return null;
    return it.kind === 'moon' ? this._moon.hidden ? null : this._moon : it.kind === 'party' ? root.querySelector(`[data-stage="${it.party}"]`) : it.kind === 'face' ? this._caller : root.querySelector('.next-scene--home .next-place--' + it.call.place);
  },
  // A quick touch can open a room before the homecoming speech. Count the
  // day when the path actually appears, just once even if she turns back.
  noteCaller() {
    if (this._callRecorded || !this._today || this._page || document.hidden ||
        this.root.classList.contains('is-night') || document.querySelector('#boot-cover:not(.is-ready), .play-entry-cover')) return;
    this._callRecorded = true;
    const it = this._today, today = session.today();
    void changeCalls(was => shown(was, it, today));
  },
  /** She is on her first page again. What she made arrives first; then, on some day or other, Daddy;
   * and then the one thing worth doing says so, once. One after the other, never two at a time. */
  async homecoming() {
    const here = () => this._alive && !this._leaving && this.root && !this.root.classList.contains('is-night');
    await this.bringIn(); if (here() && playedPart === 'chase') { playedPart = ''; await rollAway(this); } if (!here() || this._page || this._homeSeen) return;
    this._homeSeen = true; const it = this._today;
    this.noteCaller();
    try { if (await this.daddyComes(this._calls)) { await new Promise(done => this._timers.push(setTimeout(done, 900))); if (!here()) return; } } catch (e) { console.info('[home] no joke today', e?.name); }
    if (!here() || this._today !== it) return; // She can leave during the joke lookup.
    void this.wordsAbout();
    const line = this.lineNow();
    if (this._page || !line || !PHRASES[line] || saidToday === session.today() + this._today.id) return;
    // The door she came through may still be talking: it waits for a quiet moment, but not for ever.
    const name = (tries = 5) => this._timers.push(setTimeout(() => {
      if (!here() || this._today !== it || this._page || this._said || settings.get().muted || !speech.isUnlocked?.()) return;
      if (speech.isSpeaking()) { if (tries) name(tries - 1); return; }
      saidToday = session.today() + this._today.id; if (this._today.id === 'shop') greeted = this._guest; this._said = 1; void speech.say(AT_HOME[line] || line, { character: this._today.face?.who, was: line }); this.wave();
    }, SAY_MS));
    name();
  },
  /** What it says: whoever calls her says what is the matter, a party what it still needs. */
  lineNow() {
    const it = this._today; if (!it) return '';
    const now = it.kind === 'party' && this._stages.find(p => p.id === it.party);
    if (now) {
      const first = missing(now).find(canFulfill);
      return first ? `party_${now.id}_${Object.keys(now.made).length ? first.kind : 'start'}` : 'party_bring';
    }
    return it.id !== 'shop' ? it.call?.line : !this._guest || greeted === this._guest ? '' : this._now.shop.served ? `mkt_${this._guest}_hello` : 'call_shop';
  },
  /** Whoever calls her makes a move with it, so it is plain who is speaking. */
  wave() { if (!prefersReducedMotion()) this.lit()?.querySelector('.next-body')?.animate?.([{ transform: 'none' }, { transform: 'scale(1.05,.93)', offset: .2 }, { transform: 'translateY(-10%) scale(.97,1.05)', offset: .45 }, { transform: 'scale(1.03,.96)', offset: .7 }, { transform: 'none' }], { duration: 760, iterations: 2, easing: 'ease-in-out' }); },
  async daddyComes(state) {
    if (this._now.shop.served < 1 || visits < 2 || missedHim >= 2) return false; // twice she had something better to do: another day
    const { jokeDue, jokedElsewhere, daddyJoke } = await import('./daddy-joke.js');
    if (!jokeDue({ last: state.joke.at, elsewhere: await jokedElsewhere(), homecomings: visits }) || !this._alive || this._leaving || this._calls !== state) return false;
    this._joking = true; this.hint(null); let seen = false; try { return seen = await daddyJoke(this); } finally { this._joking = false; if (!seen) missedHim++; }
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
    if (this._wordsUp) return; this._wordsUp = true;
    try { if (!this._alive || !((await db.get('kv', 'next:word-places:v1')) || (await db.get('kv', 'next:ba:v1')))) return; const { wordsAbout } = await import('./words-about.js'); if (this._alive) await wordsAbout(this); } catch (e) { console.info('[home] no words about', e?.name, e?.message); }
  },
  /** The flowers on the little shrine are the ones she hung at Ba's.
   * Even a string she has only just started travels home with her. */
  async ourToran() {
    const root = this.root;
    try {
      const saved = await db.get('kv', 'next:ba:v1');
      if (!saved?.toran?.n || !(saved.toran.day === session.today() || saved.toran.n === 20)) return;
      const { toranSpot, TORAN } = await import('./ba/plan.js');
      const shrine = root.querySelector('.next-place--ba .next-body');
      if (!shrine || !this._alive || root !== this.root || shrine.querySelector('.next-toran')) return;
      const row = node('span','next-toran'); row.setAttribute('aria-hidden','true');
      for (let i = 0; i < Math.min(saved.toran.n,TORAN); i++) {
        const pos = toranSpot(i), bloom = pictureOf(ART + 'family-home/mandir-flower.webp');
        Object.assign(bloom.style,{ left:pos.x + '%', top:pos.y + '%' });
        row.append(bloom);
      }
      shrine.append(row);
    } catch { /* Ba's own painted garland stays in place. */ }
  },
  /** The newest rangoli she finished lies in front of Ba's door here too. */
  async stepRangoli() {
    try {
      if (!(await db.get('kv', 'next:rangoli:v1')) || !this._alive) return;
      const { latestRangoli, paintRangoli } = await import('./rangoli/keep.js'), r = await latestRangoli(), body = this.root?.querySelector('.next-place--ba .next-body'); if (!r || !body || !this._alive) return;
      const mat = node('canvas', 'next-rangoli'); mat.setAttribute('aria-hidden', 'true'); paintRangoli(mat, r, { size: 180 }); body.prepend(mat);
    } catch (e) { console.info('[home] no rangoli', e?.name); }
  },
  // ---- Hers ---------------------------------------------------------------------
  pictureImage(row) {
    const url = typeof row.png === 'string' ? row.png : URL.createObjectURL(row.png);
    if (typeof row.png !== 'string') this._urls.push(url);
    return pictureOf(url);
  },
  /** Her three newest pictures on a line by the water. A tap holds one up, big. */
  hangPictures() {
    const rows = this._now.pictures, scene = this._scenes.find(s => s.name === 'creek');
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
    lamp.hidden = this._moonAway = !moonIsOut({ visits }) && this._today.kind !== 'moon';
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
    if (!on) this.noteCaller();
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
          !document.querySelector('dialog[open]') && !speech.isSpeaking()) void speech.say('gu_sleep', { was: 'grandma_goodnight' });
    });
    // Everyone settles: Chellar curls up, the unicorn nods, Rayna closes her eyes.
    for (const character of this._chars) character.set?.(on ? 'sleepy' : 'idle');
    // Their closed-eyes pictures are not part of this page's first load: fetch them, then ask again.
    if (on) void art.ensure(['characters/unicorn_sleepy_grey', 'characters/unicorn_sleepy', 'characters/caterpillar_sleepy']).then(() => {
      if (this.root?.classList.contains('is-night')) for (const character of this._chars) character.set?.('idle').set?.('sleepy');
    }).catch(() => {});
    const keeper = this.root.querySelector('.next-shop-keeper img');
    if (keeper) { keeper.dataset.day ||= keeper.getAttribute('src'); keeper.src = on ? ART + 'people/rayna/hug.webp' : keeper.dataset.day; keeper.classList.toggle('is-asleep', on); }
    this._nap?.remove(); this._nap = null; this._spots = this._spots.filter(spot => spot.id !== 'nap');
    if (on) { const nap = this._nap = node('span', 'next-nap'); nap.append(pictureOf(ART + 'hide/resting-cat.webp', 'next-art')); this._scenes[0].field.append(nap); this._spots.push({ scene: 'home', id: 'nap', el: nap }); this.arrange(); }
    this._bear?.remove(); this._spots = this._spots.filter(spot => spot.id !== 'bear'); this._bear = null;
    if (this._caller) this.arrange(); else this.seat();
    if (!on || quiet || !this._canWalkBear || !this._open('moonpath')) return;
    const bear = this._bear = node('button', 'next-bear'); bear.type = 'button'; bear.dataset.room = 'moonpath'; bear.setAttribute('aria-label', 'Walk Bear home');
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
    root.dataset.page = pageName; const aside = this._caller && !root.classList.contains('is-night') || this._stages?.length === 1 && this._today?.kind !== 'party'; // only the stage that is the thing to do stands in the middle
    for (const spot of this._spots) {
      const sheet = page[spot.scene] || null;
      const sky = spot.id === 'moon' && this._cast.roof && sheet?.winterMoon;
      const wanted = sky || (sheet ? sheet[(aside && ASIDE[spot.id]) || STANDS_FOR[spot.id] || spot.id] : gridSpot(page, spot.index));
      if (!wanted) { spot.el.hidden = true; continue; }
      const { x, y, w, h } = placeOn(page, wanted, width, height);
      Object.assign(spot.el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', zIndex: String(2 + Math.round(wanted.foot / page.h * 100)) });
      spot.el.classList.toggle('is-flipped', wanted.flip === true);
    }
    if (this._pageName !== pageName) {
      this._pageName = pageName;
      for (const scene of this._scenes) { scene.trail.replaceChildren(); if (['home', 'creek'].includes(scene.name) && !halloweenActive(settings.get())) trails(scene.trail, pageName, page, Math.round(width), Math.round(height), root.classList.contains('is-snowy'), scene.name === 'home'); }
    }
    this.seat(); this._green?.(); this._square?.arrange();
    this.hint(null);
  },

  // ---- Moving along the valley --------------------------------------------------
  turnTo(index, { quiet = false, dx = 0, carried = false } = {}) {
    if (!this._alive || index < 0 || index >= this._scenes.length || (index === this._page && !quiet)) return;
    const from = quiet ? -1 : this._page;
    this._page = index;
    if (!fromTheMoon) this.noteCaller();
    this.root.dataset.at = index; this.root.dataset.stop = this._scenes[index].name;
    this.hint(null);
    if (!quiet && index) sfx.play('whoosh');
    this._scenes.forEach((scene, i) => { scene.el.classList.toggle('is-here', i === index); scene.el.inert = i !== index; });
    this.root.classList.toggle('is-away', index > 0);
    this._back.hidden = index === 0; this._prev.hidden = index < 2; if (!quiet) this.seat();
    this._next.hidden = index >= this._scenes.length - 1;
    this.signpost(this._scenes[index + 1]);
    const name = this._scenes[index].name; if (name === 'bend') this.openSquare(!carried); else if (name === 'creek') this._timers.push(setTimeout(() => { if (this._alive) this.openSquare(); }, 900));
    if (!index && !quiet) this._timers.push(setTimeout(() => void this.homecoming(), 700)); // something may still be waiting to be carried in, and somebody to say something
    const gear = document.getElementById('parent-entry'); if (gear) gear.classList.toggle('is-set-aside', index > 0);
    // The next stop is painted before she pulls it in, so it never comes in empty.
    const on = this._scenes[index + 1]; if (on) this._timers.push(setTimeout(() => { if (this._alive) void paintingsDecoded(on.el); }, 1600));
    if (quiet || prefersReducedMotion()) { this.slide(null); return; }
    this.slide(from, index, dx);
  },
  /** The valley goes past under her finger, or by itself from where she let go of it (`dx`). */
  slide(from, to, dx = 0) {
    for (const move of this._slides?.splice(0) || []) move.cancel();
    for (const { el } of this._scenes) { el.classList.remove('is-passing'); el.style.transform = el.style.transformOrigin = ''; }
    if (from === null || !this._scenes[from] || !this._scenes[to]) return;
    const W = this.root.clientWidth, way = to > from ? 1 : -1, ms = Math.max(180, 420 * (1 - Math.abs(dx) / Math.max(1, W))), run = (el, a, b) => el.animate?.([{ transform: `translateX(${a}px)` }, { transform: `translateX(${b}px)` }], { duration: ms, easing: 'cubic-bezier(.22,.61,.36,1)' });
    const out = from === to ? null : this._scenes[from].el, into = this._scenes[to].el; out?.classList.add('is-passing');
    const moves = this._slides = [run(into, from === to ? dx : way * W + dx, 0), out && run(out, dx, -way * W)].filter(Boolean);
    void moves[0]?.finished.then(() => { if (this._slides === moves) this.slide(null); }, () => {});
  },
  /** She takes hold of the valley and pulls it along. */
  drag(dx) {
    const at = this._page, next = this._scenes[at + (dx < 0 ? 1 : -1)], W = this.root.clientWidth, pull = Math.max(-W, Math.min(W, dx));
    // Where the road ends it gives a little, like something soft, and never shows what is behind it.
    if (!next) { this.slide(null); const { el } = this._scenes[at]; el.style.transformOrigin = (dx > 0 ? '0' : '100%') + ' 50%'; el.style.transform = `scaleX(${1 + Math.abs(pull) / W * .07})`; this._pulled = 0; return; }
    for (const scene of this._scenes) { const beside = scene === next; scene.el.classList.toggle('is-passing', beside); scene.el.style.transform = scene === this._scenes[at] ? `translateX(${pull}px)` : beside ? `translateX(${pull + (dx < 0 ? W : -W)}px)` : ''; }
    if (next?.name === 'bend') this.openSquare(); this._pulled = pull;
  },
  watchSwipes() {
    let start = null, held = false; const calm = prefersReducedMotion();
    const down = e => { if (e.isPrimary !== false) { start = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now() }; held = false; } this._swiped = false; };
    const move = e => {
      if (!start || start.id !== e.pointerId || this._leaving || this.root.querySelector('dialog[open]')) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!held) { if (Math.abs(dx) < 26 || Math.abs(dx) < Math.abs(dy) * 1.6) return; held = true; this._swiped = true; this.hint(null); this.slide(null); } // from here on it is not a tap
      if (!calm) this.drag(dx);
    };
    const up = e => {
      if (!start || start.id !== e.pointerId) return;
      const dx = e.clientX - start.x, fast = Math.abs(dx) / Math.max(1, performance.now() - start.at) > .5, was = held; start = null; held = false; if (!was) return;
      // The lift at the end of a swipe is not a tap on whatever is under it.
      this._timers.push(setTimeout(() => { this._swiped = false; }, 60));
      const to = this._page + (dx < 0 ? 1 : -1), far = Math.abs(dx) >= Math.max(80, innerWidth * (fast ? .08 : .2)) && !this._leaving && e.type !== 'pointercancel';
      if (far && this._scenes[to]) this.turnTo(to, { dx: this._pulled || 0 }); else if (!calm) { const { el } = this._scenes[this._page], bent = el.style.transform; if (this._scenes[to]) this.slide(this._page, this._page, this._pulled || 0); else { this.slide(null); el.animate?.([{ transform: bent }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,1.6,.5,1)' }); } }
      this._pulled = 0;
    };
    this.root.addEventListener('pointerdown', down); this.root.addEventListener('pointermove', move);
    this.root.addEventListener('pointerup', up); this.root.addEventListener('pointercancel', up);
  },

  // ---- "Where do I touch?" ------------------------------------------------------
  watchIdle() {
    // One calm voice: two short lines at most (one when she has only just come back), then
    // only a quiet hand, and that less and less often. She tries longest when left alone.
    let timer = 0, turn = 0, moved = 0; this._said ||= 0;
    const most = visits > 1 ? 1 : 2;
    const wait = ms => { clearTimeout(timer); timer = setTimeout(show, ms); };
    const blocked = () => this._leaving || this._going || this._joking || this.root.classList.contains('is-night') || document.hidden || router.isMoving() || session.isBreakLocked() || document.querySelector('dialog[open], .kite-rooftop, .play-entry-cover, .rv-adult-gate');
    const show = () => {
      if (!this._alive) return;
      if (blocked()) { wait(HINT_EVERY_MS); return; }
      const lit = this._page ? null : this.lit(), doors = this._scenes[this._page].doors.filter(door => !door.classList.contains('next-customer') && door !== lit);
      // Two turns out of three it is still the one thing worth doing.
      const other = doors[(lit ? Math.floor(turn / 3) : turn) % Math.max(1, doors.length)], door = lit && turn % 3 !== 2 ? lit : other;
      if (door) {
        this.hint(door);
        const place = ALL_PLACES.find(p => p.route === door.dataset.destination || p.was === door.dataset.destination), line = door === lit ? this._said ? '' : this.lineNow() : place?.line;
        if (line && PHRASES[line] && this._said < most && !settings.get().muted && speech.isUnlocked?.() && !speech.isSpeaking()) { this._said++; void speech.say(AT_HOME[line] || line, { character: this._today.face?.who, was: line }); }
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
    this._party = this._mini = null; this.root = this._hand = this._customer = this._caller = this._moon = this._bear = this._nap = this._hers = this._made = this._now = this._today = this._calls = this._slides = null; this._said = 0; cameFrom = '';
  },
};
export default home;
