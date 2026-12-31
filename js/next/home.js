// One painting, six doors. Saved pictures are read-only details of their own
// destination. A preview never opens a room's writer or changes a checkpoint.
import router, { tapify, muteButton } from '../world/router.js';
import { snowySeason, uttarayanActive } from '../data/season.js';
import { isPreviewRouteEnabled } from '../data/preview-access.js';
import { valleyProfile } from '../data/valley-profiles.js';
import db from '../state/db.js';
import settings from '../state/settings.js';
import session from '../state/session.js';
import sfx from '../audio/sfx.js';
import speech from '../audio/speech.js';
import bus from '../world/bus.js';
import { HOME_PLACES, PAGES, pageFor, placeOn } from './places.js';
import { backHome } from './asks.js';
import { pictureOf, closeNews } from './entry.js';
import { marksSVG } from './ink-paint.js';
import { fitRound } from './alive.js';
import { printMarks } from './shop/paper.js';
import { newestOf } from './square-plan.js';
import { growth } from './writing-memory.js';
import { marksOK } from './words/valid.js';

const ART = 'assets/art/final/';
const pic = (name, cls = name) => pictureOf(ART + 'next/home61/' + name + '.webp', 'rv61-' + cls);
const node = (tag, cls) => {
  const el = document.createElement(tag);
  el.className = cls;
  return el;
};
const read = key => db.get('kv', key).catch(() => null);
let welcomed = false;

function onPaper(canvas, ink) {
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  g.scale(2.56, 2.56);
  g.lineCap = g.lineJoin = 'round';
  for (const line of ink) {
    if (!line?.p?.length) continue;
    g.strokeStyle = line.c;
    g.lineWidth = 4.8;
    g.beginPath();
    for (const [x,y] of line.p) g.lineTo(x,y);
    g.stroke();
  }
}

async function decorateShop(body) {
  const day = await read('next:shop-day:v1');
  const sign = day?.sign ?? (await read('next:shop'))?.sign;
  const marks = fitRound(sign);
  if (marks.length) {
    const board = node('canvas', 'rv61-shop-mark');
    printMarks(board, marks, { width: 124, height: 124 });
    body.append(board);
  }
  const upgrade = day?.big?.some(p => p.id === 'barrow') ? 'wheelbarrow-big' :
    day?.big?.some(p => p.id === 'table') ? 'table' : null;
  if (upgrade) body.append(pictureOf(ART + 'next/business/' + upgrade + '.webp', 'rv61-upgrade'));
}

async function decorateEasel(paper) {
  const art = newestOf((await read('next:draw-along:v1'))?.made);
  if (art) onPaper(paper, art.ink);
}

async function nameInInk(sign, child) {
  const marks = (await read('next:her-words:v1'))?.cards?.[child]?.marks || (await growth(child))?.latest?.marks;
  if (marksOK(marks, child)) sign.innerHTML = marksSVG(marks, { className: 'rv61-handwriting', width: 1.3 });
}

async function hangFlowers(body) {
  const { toran } = (await read('next:ba:v1')) || {};
  if (!toran?.n) return;
  const { toranSpot, TORAN } = await import('./ba/plan.js');
  if (toran.n >= TORAN && toran.day !== session.today()) return;
  const row = node('span','rv61-toran');
  for (let i = 0; i < Math.min(toran.n,TORAN); i++) {
    const spot = toranSpot(i), bloom = pictureOf(ART + 'family-home/mandir-flower.webp');
    Object.assign(bloom.style,{ left:spot.x + '%', top:spot.y + '%' });
    row.append(bloom);
  }
  body.append(row);
}

async function decorateStep(body) {
  if (!await read('next:rangoli:v1')) return;
  const { latestRangoli, paintRangoli } = await import('./rangoli/keep.js');
  const saved = await latestRangoli();
  if (!saved) return;
  const mat = node('canvas', 'rv61-rangoli');
  paintRangoli(mat, saved, { size: 180 });
  body.append(mat);
}

async function hangKite(paper) {
  if (!await read('next:kites:v1')) return;
  const { loadRoof } = await import('./kites/save.js');
  const latest = (await loadRoof()).kites[0];
  if (!latest || !paper.isConnected) return;
  const white = pictureOf(ART + 'next/kites/white.webp');
  const [{ kiteImage }] = await Promise.all([import('./kites/studio.js'), white.decode()]);
  if (!paper.isConnected) return;
  const sail = kiteImage({ white }, latest);
  sail.className = 'rv61-kite';
  paper.replaceWith(sail);
}

function paint(body, id, child, snow) {
  switch (id) {
    case 'shop':
      body.append(pic('market','landmark'), pic('keeper'));
      void decorateShop(body).catch(() => {});
      break;
    case 'ba': {
      body.append(pic('house','landmark'), pic('host'), pic('lamp'));
      if (snow && settings.isActivityEnabled('ba-roof')) {
        const kite = pic('kite');
        const string = node('span','rv61-thread');
        body.append(string, kite, pic('grandpa'));
        if (uttarayanActive()) void hangKite(kite).catch(() => {});
      }
      void decorateStep(body).catch(() => {});
      void hangFlowers(body).catch(() => {});
      break;
    }
    case 'doctor':
      body.append(pic('clinic','landmark'), pictureOf(ART + 'next/kitten/offer.webp','rv61-patient'));
      break;
    case 'way':
      body.append(pic(snow ? 'snowspan' : 'span','bridge'), pic('bear'));
      break;
    case 'names': {
      const sign = node('span', 'rv61-name');
      sign.textContent = child;
      body.append(pic('friend'), pic('sign'), sign);
      void nameInInk(sign, child).catch(() => {});
      break;
    }
    case 'draw': {
      const sheet = node('canvas', 'rv61-paper');
      body.append(pic('easel','landmark'), sheet);
      onPaper(sheet, [{ c:'#d34759', p:[[48,7],[74,89],[5,38],[94,38],[22,89],[48,7]] }]);
      void decorateEasel(sheet).catch(() => {});
      break;
    }
  }
}

export const home = {
  id: 'next-home',
  async mount(host) {
    backHome();
    this._alive = true;
    this._leaving = this._opening = false;
    this._offs = [];
    const profile = valleyProfile(settings.get().valleyProfile);
    const child = this._child = profile.child.toUpperCase();
    document.title = profile.title;
    host.setAttribute('aria-label', profile.title);
    const root = this.root = node('div', 'next-home');
    const snow = snowySeason();
    root.dataset.stop = 'home';
    root.dataset.season = snow ? 'winter' : 'spring';
    const scene = node('section', 'next-scene next-scene--home is-here');
    const field = node('div','next-field');
    const backdrop = node('img', 'rv61-landscape');
    backdrop.alt = '';
    backdrop.draggable = false;
    scene.append(backdrop, field);
    // The game on the path opens in place and returns to this same painting.
    this._scenes = [{ el:scene, field, name:'home' }];
    this._page = 0;
    for (const place of HOME_PLACES) {
      const { id, route, label, sound } = place;
      if (!isPreviewRouteEnabled(route) || !settings.isActivityEnabled(route)) continue;
      const door = node('button','next-place next-place--' + id);
      door.type = 'button';
      door.dataset.place = id;
      door.dataset.room = door.dataset.destination = route;
      door.setAttribute('aria-label',label);
      const body = node('span','next-body');
      body.setAttribute('aria-hidden','true');
      paint(body, id, child, snow);
      door.append(body);
      field.append(door);
      tapify(door, async () => {
        if (!this._alive || this._leaving || this._opening || router.isMoving()) return;
        this._leaving = true;
        this.hint(null);
        sfx.play(sound);
        try { await router.go(route, {}, { dir:'left' }); }
        finally { if (this.root === root) this._leaving = false; }
      });
    }
    const pals = node('button', 'rv61-friends');
    pals.type = 'button';
    pals.setAttribute('aria-label','Roll the ball with a friend');
    pals.append(pic('daddy'), pictureOf(ART + 'next/green/tinu-wave.webp','rv61-bunny'),
      pictureOf(ART + 'next/till/toy-ball.webp','rv61-ball'));
    field.append(pals);
    tapify(pals, () => this.playBall());
    this._mute = muteButton();
    root.append(scene, this._mute);
    host.append(root);

    const fit = () => {
      const {clientWidth:w, clientHeight:h} = root;
      if (!w || !h) return;
      const page = pageFor(w,h), shape = w >= h ? 'wide' : 'tall';
      root.dataset.page = Object.keys(PAGES).find(name => PAGES[name] === page);
      if (backdrop.dataset.shape !== shape) {
        backdrop.src = ART + 'next/home61/' + root.dataset.season + '-' + shape + '.webp';
        backdrop.dataset.shape = shape;
      }
      for (const el of field.children) {
        const box = placeOn(page, page.home[el.dataset.place || 'friends'], w, h);
        Object.assign(el.style, { left:box.x+'px', top:box.y+'px', width:box.w+'px', height:box.h+'px' });
      }
    };
    fit();
    this._resize = new ResizeObserver(fit);
    this._resize.observe(root);
    const hello = () => {
      if (welcomed || !this._alive || this._leaving || this._opening ||
          root.querySelector('dialog[open]') || document.querySelector('.play-entry-cover') ||
          router.current() !== this.id || document.hidden) return;
      if (speech.request('home_play', undefined, 'hint')) welcomed = true;
    };
    this._offs.push(bus.on('play:ready', hello));
    this._hello = setTimeout(hello, 1100);
    const decode = [...scene.querySelectorAll('img')].map(img => img.decode());
    let timeout;
    await Promise.race([Promise.allSettled(decode), new Promise(done => { timeout = setTimeout(done, 1600); })]);
    clearTimeout(timeout);
  },

  hint() {
    clearTimeout(this._hello);
    if (speech.kind === 'hint') speech.cancel();
  },

  async playBall() {
    if (this._opening || this._leaving || router.isMoving() || this.root.querySelector('dialog[open]')) return;
    const root = this.root;
    this._opening = true;
    this.hint();
    try {
      const [{ gather }, { openGame }] = await Promise.all([import('./green/art.js'), import('./green/room.js')]);
      const art = await gather();
      if (art && this._alive && this.root === root && !this._leaving) await openGame(this, this._scenes[0], art);
    } finally { if (this.root === root) this._opening = false; }
  },
  busy() { return false; },
  onBack() {
    if (!this.root || closeNews(this.root)) return;
    this.root.querySelector('dialog[open] .way-back')?.click();
  },
  unmount() {
    this._alive = false;
    clearTimeout(this._hello);
    this._resize?.disconnect();
    this._mute?.destroy?.();
    for (const off of this._offs || []) off();
    this._offs = [];
    this._scenes = [];
    this._mute = this.root = null;
  },
};
export default home;
