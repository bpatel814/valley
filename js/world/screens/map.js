// Home: the valley itself. Five places, one tap to play, no words (see valley-places.js).
import { Character, glyphSVG } from '../characters.js';
import { keepsakeGarden } from '../keepsake-tree.js';
import { christmasActive, snowySeason, uttarayanActive } from '../../data/season.js';
import router, { tapify, muteButton, iconSVG } from '../router.js';
import { paintArrow, paintClose } from '../way-back.js';
import { addScenery, picture } from '../scene.js';
import bus from '../bus.js';
import settings from '../../state/settings.js';
import session from '../../state/session.js';
import progress from '../../state/progress.js';
import sfx from '../../audio/sfx.js';
import { UPPER, LOWER, DIGITS } from '../../data/letters.js';
import pip, { onPaintedTouch, paintReaction, touchTheScene } from '../pip.js';
import { isPreviewRouteEnabled } from '../../data/preview-access.js';
import { availablePlayGroups, resolvePlayDestination } from '../../data/play-catalog.js';
import speech from '../../audio/speech.js';
import { valleyProfile } from '../../data/valley-profiles.js';
import { loadMapVisit } from '../../state/valley-home.js';
import { wordInfo } from '../../data/words.js';
import { halloweenActive, seasonHero } from '../../data/season.js';
import { savedWorld } from '../../state/saved-world.js';
import { mountNextSign } from '../../next/entry.js';
import { VALLEY_DOORS, VALLEY_THINGS, valleyLayout, BIG_ROUTES, placeInMeadow, hintPerch, pianoAddress } from '../valley-places.js';

export function poolFor(kind) {
  if (kind === 'all') return [...UPPER, ...LOWER, ...DIGITS];
  if (kind === 'upper+lower') return [...UPPER, ...LOWER];
  return [...UPPER];
}

const REGIONS = [
  { id:'words', title:'Words', action:'Letters and stories', art:'caterpillar', label:'Words: choose letters or stories', cue:'letter' },
  { id:'draw', title:'Draw', action:'Pictures and stamps', art:'bridge', place:'places/art', label:'Draw: choose a way to make pictures', cue:'brush' },
  { id:'play', title:'Play', action:'Friends and toys', art:'discovery', label:'Play: choose friends or toys', cue:'shapes' },
  { id:'make', title:'Make', action:'Build and explore', art:'unicorn', label:'Make: choose what to build or explore', cue:'mark' },
  { id:'together', title:'Together', action:'Family and stories', art:'family_child1', place:'places/together', label:'Together: choose family play', cue:'book' },
];
const ROUTE_LABELS = {
  'town-tracks':['Town','Build roads and a station','shapes'],
  'ice-cream-shop':['Ice cream shop','Make ice cream','shapes'],
  garden:['Garden','Make marks','mark'], meadow:['Words','Make a name','letter'], stories:['Stories','Make a story','book'],
  studio:['Draw','Paint and stamp','brush'], bridge:['Draw along','Make a picture','brush'], 'picture-post':['Picture mail','Send a picture','book'],
  'rolling-run':['Rolling hill','Roll a toy','shapes'], 'river-run':['River','Float a toy','shapes'], 'toy-workshop':['Toy workshop','Make a toy','shapes'],
  'animal-friends':['Cat friend','Play with cat','book'], 'boo-hollow':['Ghost friends','Draw and play','mark'],
  'build-lab':['Build','Make a bridge','shapes'], 'water-garden':['Water garden','Grow flowers','mark'], discovery:['Puzzles','Find and match','shapes'], 'garden-cafe':['Café','Welcome friends','book'],
  treehouse:['Scrapbook','See our pictures','book'], grandma:['Ba','Visit Ba','book'], picnic:['Picnic','Share food','shapes'],
  'music-band':['Music','Make a tune','mark'], 'play-stage':['Play stage','Make a show','book'],
};
// Existing clips describe the destination without asking for controls not yet visible.
export const MAP_GROUP_VOICES = Object.freeze({ together:'halloween_lane_invite' });
export const MAP_ROUTE_VOICES = Object.freeze({
  'ice-cream-shop':'shop_intro',
  garden:'ui_lets_feed', meadow:'ui_unicorn_lost_colors', stories:'play_stage_invite', studio:'family_mural_intro', bridge:'ui_lets_draw',
  'picture-post':'picture_post_intro', 'animal-friends':'object_cat',
  'boo-hollow':'halloween_boo_welcome', 'water-garden':'wg_free',
  discovery:'discovery_welcome', 'play-stage':'play_stage_invite',
});
export const MAP_ROUTE_PICTURES = Object.freeze({
  "town-tracks": "assets/art/final/town-map.svg",
  "ice-cream-shop": "assets/art/final/ice-cream-shop/door.webp",
  "garden": "assets/art/final/characters/caterpillar_idle.webp",
  "meadow": "assets/art/final/characters/unicorn_idle.webp",
  "stories": "assets/art/final/stories/basket.webp",
  "studio": "assets/art/final/places/art.webp",
  "bridge": "assets/art/final/characters/bridge_idle.webp",
  "picture-post": "assets/art/final/picture-post/envelope.png",
  "rolling-run": "assets/art/final/rolling-run/ramp-v1.webp",
  "river-run": "assets/art/final/river-run/dock-v1.webp",
  "toy-workshop": "assets/art/final/toy-workshop/wheels-v1.png",
  "animal-friends": "assets/art/final/stories/black-cat.webp",
  "boo-hollow": "assets/art/final/halloween/boo-path-v1-runtime.webp",
  "build-lab": "assets/art/final/characters/discovery_idle.webp",
  "garden-cafe": "assets/art/final/garden-cafe/table-v1.png",
  "water-garden": "assets/art/final/props/counting-flower.webp",
  "discovery": "assets/art/final/characters/pip_idle.webp",
  "treehouse": "assets/art/final/places/together.webp",
  "grandma": "assets/art/final/characters/family_grandma_idle.webp",
  "picnic": "assets/art/final/props/fruit_bowl.webp",
  "music-band": "assets/art/final/music-band/drum-v1.png",
  "play-stage": "assets/art/final/play-stage/play_stage_backdrop.webp"
});
export function mapChoices(regions, registered) {
  const groups = availablePlayGroups(registered, regions, settings.activityRegion,
    route => isPreviewRouteEnabled(route) && settings.isActivityEnabled(route));
  return REGIONS.flatMap(region => {
    const group = groups.find(item => item.id === region.id);
    return group ? [{...region, routes:group.routes, route:group.routes[0]}] : [];
  });
}

export function mapEntryParams(route) {
  if (route === 'discovery') return { catalogGroup: 'puzzles', fromMap: true };
  if (route === 'toy-workshop') return { returnTo: 'map' };
  if (['town-tracks', 'rolling-run', 'river-run', 'animal-friends', 'music-band', 'build-lab', 'picnic', 'play-stage', 'water-garden', 'picture-post'].includes(route)) return { fromMap: true };
  return {};
}

// The idle hint and the "suggested" door only ever point at places inside the
// Valley. The Piano's house leaves for another game, so it never bounces for her.
export const MAP_HINT_ROUTES = Object.freeze(BIG_ROUTES.filter(route => !VALLEY_THINGS[route]?.href));

// Pip names the places with lines the narrator already recorded (Dec 9): a tap
// on Pip flies it to the next door, the door hops, and Pip says what it is.
// After the invitation, name just one door. Tapping Pip can still request more.
export const MAP_DOOR_LINES = Object.freeze({
  grandma: 'halloween_ba_knock', meadow: 'ui_write_your_name', garden: 'ui_lets_feed',
  studio: 'family_mural_intro', 'animal-friends': 'object_cat',
});
const NAMED_IDLE_HINTS = 1;

// Coming back to the map shows it whole (Dec 9): the router fades a screen in
// only once its mount resolves, so the map waits, briefly, for its paintings to
// decode instead of drawing a blank sky with a name tag and popping doors in.
const MAP_REVEAL_WAIT_MS = 1500;
function settledWithin(promise, ms) {
  let timer;
  return Promise.race([promise, new Promise(done => { timer = setTimeout(done, ms); })]).finally(() => clearTimeout(timer));
}
export function paintingsDecoded(root) {
  const pictures = [...root.querySelectorAll('img')].filter(img => img.getAttribute('src') && !img.hidden);
  return Promise.allSettled(pictures.map(img => typeof img.decode === 'function' ? img.decode() : Promise.resolve()));
}

export function mapIdleTarget(screen) {
  return screen._due || null;
}

export function openValleyDoor(route, { go = router.go, leave = url => window.location.assign(url), world = savedWorld.id, online = globalThis.navigator?.onLine, answers = siteAnswers } = {}) {
  const href = VALLEY_THINGS[route]?.href;
  if (href) {
    if (online === false) return false;
    // The iPad can say it is online with the Wi-Fi gone. Knock first: without an answer she
    // stays where she is, with a door that works, instead of on the browser's error page.
    return answers(pianoAddress(world)).then(yes => { if (yes) leave(pianoAddress(world)); return yes; });
  }
  const destination = resolvePlayDestination(route);
  return go(destination.route, { ...mapEntryParams(destination.route), ...destination.params }, { dir: 'left' });
}

export async function siteAnswers(url, { fetcher = globalThis.fetch, wait = 3000 } = {}) {
  const stop = typeof AbortController === 'function' ? new AbortController() : null;
  let timer = 0;
  try {
    const late = new Promise(done => { timer = setTimeout(() => { stop?.abort(); done(null); }, wait); });
    const res = await Promise.race([fetcher(new URL(url, globalThis.document?.baseURI || 'https://valley.invalid/').href, { method: 'HEAD', cache: 'no-store', signal: stop?.signal }), late]);
    return !!res?.ok;
  } catch (_) { return false; } finally { clearTimeout(timer); }
}

function cue(kind) {
  if (kind === 'book') return iconSVG('book');
  if (kind === 'shapes') return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 31L26 8L40 31Z" fill="#efafc3" stroke="#6e5746" stroke-width="3" stroke-linejoin="round"/><rect x="10" y="37" width="23" height="20" rx="3" fill="#a7d8be" stroke="#6e5746" stroke-width="3"/><circle cx="46" cy="45" r="12" fill="#ffe19d" stroke="#6e5746" stroke-width="3"/></svg>';
  if (kind === 'letter') return glyphSVG('A', '#775cb4');
  if (kind === 'mark') return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 48Q32 0 54 48" fill="none" stroke="#8f6bc3" stroke-width="8" stroke-linecap="round"/><circle cx="10" cy="48" r="7" fill="#f7cf50" stroke="#685047" stroke-width="3"/></svg>';
  return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="m21 43 24-30q6-7 10-1 2 3-1 7L29 48Z" fill="#c1adeb" stroke="#604b43" stroke-width="4" stroke-linejoin="round"/><path d="M27 43C11 34 15 54 7 54c13 9 25-1 20-11Z" fill="#ed9cbb" stroke="#604b43" stroke-width="4"/></svg>';
}

// The valley itself is home (work order item 6, Nov 16 2026): five places stand
// in the meadow; one tap on anything there goes straight into play. The old
// two-level word menus are gone. Places and things come from valley-places.js.
const WIGGLE_MS = 4200;

function reducedMotion() {
  return settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion')
    || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

async function latestCreations() { try { return await (await import('../../state/gallery-newest.js')).newestPictures(3); } catch (_) { return []; } }

const writtenTricks = {
  DOG:['hop','woof'], CAT:['wave','meow'], PIG:['nibble','oink'], COW:['wave','moo'], BUS:['puff','beep'], BEE:['loop','buzz'],
};
const visitors = {
  rabbit: ['stories/rabbit','hop','boing'], boat: ['stories/boat','wave','splash'],
  moon: ['stories/moon','beam','twinkle'], fish: ['stickers/draw_fish','hop','splash'],
  icecream: ['stickers/draw_icecream','twirl','chime'], bus: ['stickers/meadow_bus','puff','beep'],
  bear: ['home/plush_bear_idle','wave','giggle'], 'unicorn-kitty': ['home/plush_unicorn_kitty_idle','hop','purr'],
  spider: ['home/squishy_spider_idle','puff','boing'],
};
let lastAtWindow = '';
function paintedButton(src, label) {
  const el = document.createElement('button'); el.type = 'button'; el.setAttribute('aria-label',label);
  const img = document.createElement('img'); img.src = src; img.alt = ''; img.draggable = false;
  el.append(img); return el;
}

export const map = {
  id: 'map',
  async mount(host) {
    this._alive = true;
    this._leaving = false;
    pip.beginMapVisit();
    const profile = valleyProfile(settings.get().valleyProfile);
    document.title = profile.title;
    host.setAttribute('aria-label', profile.title);
    this._chars = [];
    this._offs = [];
    this._timers = [];
    this._urls = [];
    const root = document.createElement('div');
    root.className = 'map valley-map valley-home';
    // Plain hills behind the places: the places are the scene, the backdrop stays quiet.
    const scenery = addScenery(root, 'map', { foreground: false });
    if (halloweenActive(settings.get())) {
      const backdrop = document.createElement('img');
      backdrop.className = 'scene-layer'; backdrop.alt = ''; backdrop.draggable = false;
      backdrop.src = 'assets/art/final/halloween/boo-hollow-background-v1-runtime.webp';
      scenery.replaceChildren(backdrop);
    }
    const viewport = document.createElement('div');
    viewport.className = 'valley-viewport';
    const field = document.createElement('div');
    field.className = 'valley-field';
    if (scenery) field.append(scenery);
    viewport.append(field); root.append(viewport);
    this._field = field;
    this._items = [];
    for (const sky of ['sun', 'cloud-west', 'cloud-east', 'rainbow']) {
      const el = document.createElement('button');
      const img = document.createElement('img'); img.alt = ''; img.draggable = false;
      img.src = sky === 'rainbow' ? 'assets/art/final/stickers/draw_rainbow.webp' : 'assets/art/final/home/' + sky + '.webp';
      el.type = 'button'; el.append(img);
      el.className = 'valley-sky'; el.dataset.sky = sky;
      field.append(el); this._items.push({id:sky, el});
      const kind = sky === 'sun' ? 'beam' : sky === 'rainbow' ? 'shimmer' : 'puff';
      onPaintedTouch(el, () => paintReaction(el,kind,sky === 'sun' ? 'chime' : 'sparkle'), sky.split('-')[0]);
    }
    const perch = document.createElement('span');
    perch.className = 'valley-perch'; field.append(perch);
    this._items.push({id:'perch', el:perch});
    const heroLook = seasonHero(profile, settings.get());
    const child = picture(heroLook.art, { alt: heroLook.alt }) || picture(profile.heroArt, { alt: profile.heroAlt });
    if (child) {
      const hero = document.createElement('div');
      hero.className = `title-${profile.id} valley-${profile.id} valley-home-hero`;
      hero.classList.toggle('title-costume', heroLook.costume && child.alt === heroLook.alt);
      hero.append(child); field.append(hero); this._items.push({id:'hero', el:hero});
      this._hero = hero;
      let move = 0;
      onPaintedTouch(hero, () => paintReaction(hero, ['wave','hop','twirl'][move++ % 3], 'giggle'), heroLook.alt);
    }
    field.insertAdjacentHTML('beforeend', '<div class="valley-grown"></div><div class="valley-places"></div>');
    host.append(root);
    this.root = root;
    this._offs.push(touchTheScene(root));
    const dailyVisit = loadMapVisit();
    if (snowySeason()) {
      field.addEventListener('pointerdown', event => {
        if (event.target.closest('button,[data-painted-touch],dialog') || event.isPrimary === false) return;
        const bounds = field.getBoundingClientRect();
        const snow = document.createElement('span');
        const ground = event.clientY - bounds.top > bounds.height * .49;
        snow.className = ground ? 'snow-footprints' : 'snow-puff';
        Object.assign(snow.style,{ left:(event.clientX-bounds.left)+'px', top:(event.clientY-bounds.top)+'px' });
        field.append(snow);
        sfx.play(ground ? 'crunch' : 'snow');
        setTimeout(() => snow.remove(), 1600);
      });
    }

    const registered = new Set(router.registered());
    const isOpen = route => VALLEY_DOORS.includes(route) || (registered.has(route) && isPreviewRouteEnabled(route) && settings.isActivityEnabled(route));
    const places = valleyLayout(isOpen);
    const meadow = root.querySelector('.valley-places');
    meadow.dataset.count = String(places.length);
    meadow.dataset.extras = String(Math.max(0, ...places.map(place => place.extras.length)));
    this._bigs = [];
    places.forEach((place, index) => {
      const spot = document.createElement('div');
      spot.className = `valley-place valley-place--${place.id}`;
      spot.style.setProperty('--i', index);
      spot.dataset.place = place.id;
      const extras = document.createElement('div');
      extras.className = 'valley-extras';
      for (const route of place.extras) extras.append(this.thing(route, place, BIG_ROUTES.includes(route)));
      const big = this.thing(place.main, place, BIG_ROUTES.includes(place.main));
      spot.append(extras, big);
      meadow.append(spot);

    });
    const buttons = [...meadow.querySelectorAll('[data-destination]')];
    this._offs.push(keepsakeGarden({ root, field, items:this._items, doors:buttons, dailyVisit }));
    this._bigs = BIG_ROUTES.map(id => buttons.find(b => b.dataset.destination === id)).filter(Boolean);
    this._hints = MAP_HINT_ROUTES.map(id => buttons.find(b => b.dataset.destination === id)).filter(Boolean);
    for (const el of buttons) this._items.push({id:el.dataset.destination, el});
    if (isOpen('stories') && profile.id==='rayna') {
      const boat=paintedButton('assets/art/final/riverlight/door.webp','The Stowaway Picnic');
      boat.className='valley-local river-door';
      boat.addEventListener('click',()=>{ if (!this._leaving) void router.go('riverlight'); });
      field.append(boat);
      this._items.push({id:'stowaway',el:boat,habitat:'pond'});
      // Once her first sail has come ashore, the little bedroom lantern
      // hangs in the sky. Use the same reserved sky slot on a narrow phone.
      void import('../../state/voyage.js').then(m=>m.readVoyage()).then(v=>{
        if(!v.book.length||!this._alive||this.root!==root)return;
        const sky=this._items.find(it=>it.id==='cloud-west');
        if(!sky)return;
        const moon=paintedButton('assets/art/final/riverlight/moon.webp','Walk Bear home');
        moon.className='valley-sky';moon.dataset.sky='moon';
        moon.addEventListener('click',()=>void router.go('moonpath'));
        sky.el.replaceWith(moon);sky.el=moon;this.arrange();
      }).catch(()=>{});
    }
    const journey = progress.get().journey || {};
    const suggested = this._hints[(journey.plays || 0) % Math.max(1, this._hints.length)] || null;
    if (suggested) { suggested.classList.add('is-suggested'); this._due = suggested; }

    this._mute = muteButton();
    root.append(this._mute);
    this._sign = mountNextSign(root, 'map');
    this._pan = paintArrow(paintedButton('assets/art/final/ui/arrow_right.webp','More meadow'),'next');
    this._pan.classList.add('valley-pan-cue'); this._pan.hidden = true;
    this._pan.dataset.paintedTouch = 'true';
    this._pan.addEventListener('pointerdown', e => { if (e.button === 0) paintReaction(this._pan,'puff','tap'); });
    this._pan.addEventListener('click', () => {
      const left = this._pan.dataset.direction === 'left' ? 0 : viewport.scrollLeft + Math.round(viewport.clientWidth*.78);
      viewport.scrollTo({left, behavior:reducedMotion() ? 'instant' : 'smooth'});
    });
    root.append(this._pan);
    this.arrange();
    this._resize = new ResizeObserver(() => this.arrange());
    this._resize.observe(root);
    const fullscreenMoved = () => this._timers.push(setTimeout(() => { if (this.root === root) this.arrange(); }, 150));
    for (const type of ['fullscreenchange', 'webkitfullscreenchange']) {
      document.addEventListener(type, fullscreenMoved);
      this._offs.push(() => document.removeEventListener(type, fullscreenMoved));
    }
    viewport.addEventListener('scroll', () => { this.syncPanCue(); this.parkPip(); });
    const paintJourney = () => this.growFlowers();
    paintJourney();
    this._offs.push(bus.on('progress:changed', paintJourney));
    this._offs.push(bus.on('journey:play', paintJourney));
    this._timers.push(setTimeout(() => {
      const target = mapIdleTarget(this);
      if (this._alive && target && !pip.isOnboarding()) this.parkPip();
    }, 350));
    // The places breathe: one gentle sway at a time, never all at once.
    let last = -1;
    this._wiggle = setInterval(() => {
      if (!this._alive || this._leaving || router.isMoving() || document.hidden || reducedMotion() || !this._bigs.length) return;
      let pick = Math.floor(Math.random() * this._bigs.length);
      if (pick === last && this._bigs.length > 1) pick = (pick + 1) % this._bigs.length;
      last = pick;
      this._bigs[pick].querySelector('.valley-thing-body')?.animate?.([
        { transform: 'rotate(0deg)' }, { transform: 'rotate(-2.5deg)' }, { transform: 'rotate(2deg)' }, { transform: 'rotate(0deg)' },
      ], { duration: 1100, easing: 'ease-in-out' });
    }, WIGGLE_MS);
    this.addWrittenFriends();
    // The selected database belongs to this page's world. A late read must not
    // insert a visitor into the next mount after a fast exit and return.
    const visit = id => { if (root === this.root && this._alive) this.addVisitor(id); };
    const visitorShown = dailyVisit.then(row => visit(row.visitor), () => visit('rabbit'));
    const picturesHung = latestCreations().then(rows => { if (root === this.root && this._alive) this.hangPictures(rows); });
    this._offs.push(bus.on('settings:changed', () => { if (settings.get().reducedMotion) { this._idleMotion?.cancel?.(); this._idleMotion = null; } }));
    this._idleHelp = this.watchIdle();
    await settledWithin(Promise.allSettled([visitorShown, picturesHung]), 400);
    if (root === this.root && this._alive) await settledWithin(paintingsDecoded(root), MAP_REVEAL_WAIT_MS);
  },
  watchIdle() {
    let timer, clearHint, named = 0;
    let cursor = Math.max(0,this._hints.indexOf(this._due));
    const schedule = () => {
      clearTimeout(timer); clearHint?.(); clearHint = null;
      if (!this._alive || document.hidden) return;
      timer = setTimeout(invite,8000);
    };
    const blocked = () => this._leaving || router.isMoving() || session.isBreakLocked() || document.querySelector('dialog[open]') || document.querySelector('.play-entry-cover, .rv-adult-gate');
    const nextTarget = () => {
      const shown = el => { const box = el.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth+1; };
      const order = this._hints.slice(cursor).concat(this._hints.slice(0,cursor));
      const target = order.find(shown);
      if (target) { cursor=(this._hints.indexOf(target)+1)%this._hints.length; this._due=target; }
      return target || null;
    };
    const hop = (target, line) => {
      clearTimeout(timer); clearHint?.();
      // A warm glow that follows the painting's own edge, never a box over it
      // (valley-home.css); with reduced motion the glow alone is the hint.
      this.parkPip(target); target.classList.add('is-hinted');
      const frames = [{translate:'0 0'},{translate:'0 -18%',offset:.32},{translate:'0 -18%',offset:.62},{translate:'0 0'}];
      const motion = reducedMotion() ? null : target.querySelector('.valley-thing-body')?.animate(frames,{duration:1450,easing:'ease-in-out'});
      this._idleMotion = motion;
      if (line) void speech.say(line);
      clearHint = () => { motion?.cancel(); target.classList.remove('is-hinted'); this._idleMotion=null; };
      timer = setTimeout(() => { clearHint?.(); clearHint=null; timer=setTimeout(invite,6550); },1450);
    };
    const invite = () => {
      if (!this._alive || document.hidden || router.current() !== 'map') return;
      if (blocked()) { timer = setTimeout(invite,8000); return; }
      const target = nextTarget();
      if (!target) { timer = setTimeout(invite,8000); return; }
      let line = null;
      if (!settings.get().muted && !speech.isSpeaking() && !pip.inviteOnce() && speech.isUnlocked?.() && named < NAMED_IDLE_HINTS) {
        line = MAP_DOOR_LINES[target.dataset.destination] || null;
        if (line) named++;
      }
      hop(target, line);
    };
    // "Hear places to play": Pip goes to the next door and names it.
    const offPip = bus.on('pip:describe', detail => {
      if (!this._alive || blocked() || router.current() !== 'map') return;
      const target = nextTarget();
      const line = target && MAP_DOOR_LINES[target.dataset.destination];
      if (!line) return;
      detail.handled = true;
      hop(target, line);
    });
    for (const event of ['pointerdown','keydown','visibilitychange']) document.addEventListener(event,schedule,true);
    schedule();
    return () => {
      clearTimeout(timer); clearHint?.(); offPip();
      for (const event of ['pointerdown','keydown','visibilitychange']) document.removeEventListener(event,schedule,true);
    };
  },
  growFlowers() {
    const bed = this._field.querySelector('.valley-grown');
    const count = Math.min(12, Math.max(0, Number(progress.get().journey?.flowers) || 0));
    if (bed.childElementCount === count) return;
    this._items = this._items.filter(item => item.id !== 'flowers');
    bed.replaceChildren();
    for (let i=0; i<count; i++) {
      const flower = paintedButton('assets/art/final/props/counting-flower.webp', 'Flower');
      flower.className = 'grown-flower'; flower.style.setProperty('--bloom-hue',(i%4)*19+'deg');
      bed.append(flower); onPaintedTouch(flower, () => paintReaction(flower,'hop','boing'));
    }
    if (count) this._items.push({id:'flowers', el:bed, count});
    this.arrange();
  },
  addWrittenFriends() {
    const words = progress.get().words || {};
    const written = Object.keys(words).filter(word => words[word]?.stripe || words[word]?.plays > 0);
    for (const word of written.filter(word => writtenTricks[word]).slice(-5)) {
      const el = paintedButton('assets/art/final/' + wordInfo(word).art + '.webp',word);
      const [move,sound] = writtenTricks[word]; el.dataset.writtenFriend = word;
      el.className = 'valley-local'; this._field.append(el); this._items.push({id:word, kind:'friends', el});
      onPaintedTouch(el, () => paintReaction(el,move,sound));
    }
    const house = this.root.querySelector('[data-destination="grandma"] .valley-thing-body');
    if (house) {
      const family = written.filter(word => wordInfo(word)?.kind === 'name' || ['MOM','DAD'].includes(word));
      const next = family.length ? family[(family.indexOf(lastAtWindow)+1) % family.length] : 'BA';
      lastAtWindow = next;
      const pane = document.createElement('span'); pane.className = 'valley-window'; pane.dataset.familyWindow = next;
      const face = document.createElement('img'); face.alt = ''; face.draggable = false;
      face.src = 'assets/art/final/' + wordInfo(next).art + '.webp'; pane.append(face); house.append(pane);
    }
    this.arrange();
  },
  addVisitor(id) {
    const [asset,move,sound] = visitors[id];
    const el = paintedButton('assets/art/final/' + asset + '.webp',id);
    el.className = 'valley-local'; el.dataset.visitor = id;
    onPaintedTouch(el, () => paintReaction(el,move,sound));
    const habitat = id === 'moon' ? 'sky' : ['boat','fish'].includes(id) ? 'pond' : 'grass';
    this._field.append(el); this._items.push({id:'visitor', el, habitat}); this.arrange();
  },
  hangPictures(rows) {
    if (!rows.length) return;
    const line = document.createElement('div'); line.className = 'valley-picture-line';
    for (const [index,row] of rows.entries()) {
      const url = typeof row.png === 'string' ? row.png : URL.createObjectURL(row.png);
      if (typeof row.png !== 'string') this._urls.push(url);
      const button = paintedButton(url,'See my picture'); button.className = 'valley-kept-picture'; line.append(button);
      button.addEventListener('click', () => this.showPicture(url,button));
      const canvas = this.root.querySelector('.valley-easel-canvas');
      if (!index && canvas) { canvas.append(button.firstElementChild.cloneNode()); canvas.classList.add('has-picture'); }
    }
    this._field.append(line); this._items.push({id:'gallery',el:line,count:rows.length,habitat:'grass'}); this.arrange();
  },
  showPicture(src, button) {
    if (this.root.querySelector('.valley-picture-view')) return;
    const view = document.createElement('dialog'); view.className = 'valley-picture-view';
    view.setAttribute('aria-label','My picture'); view.tabIndex = -1;
    const image = document.createElement('img'); image.src = src; image.alt = ''; view.append(image);
    // Dec 11: the family's close cross, top right, so there is something to see that
    // puts the picture away (a tap anywhere still does).
    const shut = paintClose(document.createElement('button')); shut.type = 'button';
    shut.className += ' valley-picture-close'; shut.setAttribute('aria-label','Put my picture away'); view.append(shut);
    const close = () => { if (!view.isConnected) return; view.close(); view.remove(); button.focus({preventScroll:true}); };
    sfx.play('chime'); this.root.append(view); view.showModal(); view.focus({preventScroll:true});
    // Keep the dialog above the doors until the whole tap has been consumed.
    view.addEventListener('click', e => { e.stopPropagation(); close(); });
    view.addEventListener('keydown', e => { if (['Escape','Enter',' '].includes(e.key)) { e.preventDefault(); close(); } });
  },
  arrange() {
    const root = this.root;
    if (!root) return;
    const width = root.clientWidth, height = root.clientHeight;
    if (!width || !height) return;
    const tablet = height >= 600 && width >= 850;
    const base = tablet ? Math.min(178, Math.max(160, width * .145)) : 120;
    const small = tablet ? Math.min(94, width * .08) : 72;
    const controls = [this._mute, document.querySelector('#parent-entry'), this._sign].filter(Boolean).map(el => {
      const box = el.getBoundingClientRect(), view = root.getBoundingClientRect();
      return {x:box.left-view.left, y:box.top-view.top, w:Math.max(64,box.width), h:Math.max(64,box.height)};
    });
    // Reserve the corners even while the grown-up gear is still mounting: Home's
    // spot top-left stays clear (a second Home tap lands on snow), and the sound
    // button and the gear under it share the top-right column.
    controls.push({x:0,y:0,w:76,h:76},{x:width-84,y:0,w:84,h:172});
    // iPad fullscreen: the system exit sits in the corner and the gear steps below it.
    if (document.documentElement.dataset.ipadChrome === 'fullscreen') controls.push({x:0,y:0,w:112,h:196});
    const doors = this._items.filter(item => item.el.dataset.destination);
    const priority = ['keepsake-tree', 'stowaway', ...BIG_ROUTES, 'doctor', 'family-visitor', ...doors.map(item => item.id),
      'hero', 'gallery', 'flowers', 'friends', 'visitor', 'perch', 'sun', 'cloud-west', 'cloud-east'];
    const rank = id => priority.includes(id) ? priority.indexOf(id) : priority.length;
    const specs = this._items.map(item => {
      const {id} = item;
      let w = small, h = small;
      if (BIG_ROUTES.includes(id)) w = h = base;
      if (['grandma','piano'].includes(id)) w = h = base + (tablet ? 42 : 14);
      if (height <= 350 && ['grandma','piano'].includes(id)) h = 125;
      if (id === 'stowaway') w = h = tablet ? 122 : 78;
      if (id === 'doctor') w = h = tablet ? 151 : 105;
      if (id === 'hero') { h = tablet ? 130 : 96; w = Math.max(66, Math.ceil(h * .70)); }
      if (id === 'keepsake-tree') {
        h = christmasActive(settings.get()) ? (tablet ? Math.min(255, height * .32) : Math.min(140, height * .31)) : (tablet ? 85 : 62);
        w = christmasActive(settings.get()) ? Math.round(h * .76) : Math.round(h * 1.48);
        // January: Dada with his kite is the way to the roof, at the size of a door.
        if (uttarayanActive(settings.get())) { h = tablet ? 175 : 104; w = Math.round(h * .92); }
      }
      if (id === 'family-visitor') { h = tablet ? 205 : 100; w = Math.round(h*.73); }
      if (['stories','bridge','ice-cream-shop'].includes(id)) w = h = tablet ? 125 : 86;
      if (id === 'perch') w = h = Math.max(64, Math.min(108, Math.min(width,height) * .10));
      if (id === 'sun' || id.startsWith('cloud-')) { w = tablet ? 105 : 64; h = tablet ? 78 : 64; }
      if (item.kind === 'friends' || id === 'visitor') w = h = tablet ? 80 : 64;
      if (id === 'gallery') { w = item.count * 72 + 46; h = 106; }
      if (id === 'flowers') {
        const columns = Math.min(item.count, tablet ? 8 : Math.max(3,Math.ceil(item.count/2)),Math.max(1,Math.floor((width-6)/72)));
        item.el.style.setProperty('--beds-across',columns);
        const rows = Math.ceil(item.count/columns);
        item.el.style.backgroundImage = Array(rows).fill("url('assets/art/final/home/soil.webp')").join(',');
        item.el.style.backgroundPosition = Array.from({length:rows},(_,i) => 'center '+(i*72+48)+'px').join(',');
        w = columns*72-8; h = Math.ceil(item.count/columns)*72-8;
      }
      return {...item, w, h};
    }).sort((a,b) => {
      return rank(a.kind || a.id) - rank(b.kind || b.id);
    });
    let scene = placeInMeadow(specs,width,height,controls);
    this._pan.hidden = scene.extent <= width+1;
    if (!this._pan.hidden) {
      const cue = this._pan.getBoundingClientRect(), view = root.getBoundingClientRect();
      controls.push({x:cue.left-view.left,y:cue.top-view.top,w:cue.width,h:cue.height});
      scene = placeInMeadow(specs,width,height,controls);
    }
    const {positions,extent} = scene;
    this._field.style.width = extent + 'px';
    for (const {id, el} of specs) {
      const {x,y,w,h} = positions.get(id);
      Object.assign(el.style, {left:x+'px', top:y+'px', width:w+'px', height:h+'px'});
    }
    this.syncPanCue(); this.parkPip();
  },
  syncPanCue() {
    if (!this._pan || this._pan.hidden) return;
    const viewport = this._field.parentElement;
    const direction = viewport.scrollLeft >= viewport.scrollWidth-viewport.clientWidth-2 ? 'left' : 'right';
    if (this._pan.dataset.direction === direction) return;
    this._pan.dataset.direction = direction; this._pan.setAttribute('aria-label',direction === 'left' ? 'Back across the meadow' : 'More meadow');
    paintArrow(this._pan, direction === 'left' ? 'back' : 'next');
  },
  parkPip(target) {
    if (!this._alive || router.current() !== 'map') return;
    const perch = this._field?.querySelector('.valley-perch');
    if (!perch) return;
    const rest = perch.getBoundingClientRect();
    if (!target && rest.left >= 0 && rest.right <= innerWidth) {
      pip.rest(perch, { dx:0, dy:0, ms:1 }); return;
    }
    const rectOf = el => { const r=el.getBoundingClientRect(); return {x:r.left,y:r.top,w:r.width,h:r.height}; };
    const occupied = [...this._field.querySelectorAll('[data-destination],[data-painted-touch]'),this._mute,this._pan?.hidden ? null : this._pan,document.querySelector('#parent-entry')].filter(Boolean).map(rectOf);
    const size = rest.width;
    const spot = hintPerch(rectOf(target || perch),size,occupied,innerWidth,innerHeight);
    if (spot) { pip.show(); void pip.moveTo(spot.x+size/2,spot.y+size/2,target ? 560 : 1); }
    else pip.hide();
  },
  /** One thing standing in the valley: a friend or a picture she can touch. */
  thing(route, place, big) {
    const spec = VALLEY_THINGS[route] || { art: MAP_ROUTE_PICTURES[route] || '', label: ROUTE_LABELS[route]?.[0] || route };
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `valley-thing valley-thing--${big ? 'big' : 'small'} tap`;
    button.dataset.destination = route;
    button.dataset.region = route;
    button.setAttribute('aria-label', spec.label);
    const body = document.createElement('span');
    body.className = 'valley-thing-body';
    let character = null;
    if (spec.friend) {
      const state = progress.get();
      character = new Character(body, {
        name: spec.friend, art: true, follow: true,
        letter: spec.friend === 'caterpillar' && settings.get().learningLevel !== 'explore' ? 'R' : '',
        stripes: state.unicorn?.stripes || 0,
      });
      this._chars.push(character);
      if (route === 'meadow') {
        const tag = document.createElement('span');
        tag.className = 'valley-name-tag';
        tag.setAttribute('aria-hidden', 'true');
        tag.textContent = settings.get().valleyProfile === 'veer' ? 'VEER' : 'RAYNA';
        tag.insertAdjacentHTML('afterbegin', cue('brush'));
        body.append(tag);
      }
    } else {
      const img = document.createElement('img');
      img.src = spec.art; img.alt = ''; img.draggable = false;
      img.addEventListener('error', () => { img.hidden = true; body.insertAdjacentHTML('beforeend', `<span class="valley-thing-fallback">${cue(ROUTE_LABELS[route]?.[2] || 'shapes')}</span>`); });
      body.append(img);
      for (const layer of spec.layers || []) { const extra = document.createElement('img'); extra.src = layer; extra.alt = ''; extra.draggable = false; body.append(extra); }
      if (spec.easel && big) { const canvas = document.createElement('span'); canvas.className = 'valley-easel-canvas'; body.append(canvas); }
    }
    button.append(body);
    let answered = false;
    // Touch answers at once: sound and a squash on the finger going down.
    const answer = () => {
      if (answered || !this._alive || this._leaving) return;
      answered = true;
      // A door's own sound (the Piano's sparkle is three soft sine notes, C E G;
      // the cat meows), else its place's sound.
      sfx.play(spec.sound || place.sound || 'tap');
      character?.set('cheer');
      if (!reducedMotion()) {
        body.animate?.([
          { transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(0) scale(1.07,.9)', offset: .25 },
          { transform: 'translateY(-10%) scale(.96,1.06)', offset: .62 }, { transform: 'translateY(0) scale(1,1)' },
        ], { duration: 420, easing: 'cubic-bezier(.34,1.4,.64,1)' });
      }
    };
    button.addEventListener('pointerdown', event => { if (event.button === 0) answer(); });
    tapify(button, () => {
      if (!this._alive || this._leaving || router.isMoving()) return;
      answer();
      this._leaving = true;
      this._hero?.animate?.([{ translate: '0 0' }, { translate: '0 -6%' }, { translate: '0 0' }], { duration: 380 });
      this._timers.push(setTimeout(async () => {
        const moved = await openValleyDoor(route);
        if (!moved && this._alive) { this._leaving = false; answered = false; character?.set('idle'); }
      }, spec.href ? 300 : (reducedMotion() ? 60 : 300)));
    });
    button.addEventListener('pointercancel', () => { if (!this._leaving) { answered = false; character?.set('idle'); } });
    return button;
  },
  busy() { return false; },
  onBack() {},
  unmount() {
    this._alive = false; this._pan = null; this._resize?.disconnect(); this._field = null; this._items = [];
    clearInterval(this._wiggle); this._wiggle = null;
    this._idleHelp?.(); this._idleHelp = null; this._idleMotion?.cancel?.(); this._idleMotion = null;
    this._timers?.forEach(clearTimeout);
    this._offs?.forEach(off => off());
    this._chars?.forEach(character => character.destroy());
    this._urls?.forEach(url => URL.revokeObjectURL(url));
    this._mute?.destroy?.();
    this._chars = []; this._offs = []; this._timers = []; this._urls = []; this._bigs = []; this._hints = [];
    this._due = null; this.root = null; this._hero = null; this._sign = null;
  },
};
export default map;
