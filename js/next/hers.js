// hers.js - what she made last, on her first page.
//
// On the hill, across from Ba's house, stands the same golden pedestal as on the village green,
// and on it the newest thing she has made: a drawing, or the cake or the house with her word on
// it. Nothing stands there until she has made something, so the first day has one thing less on it.
//
// Touch it and it jumps down and runs ahead of her, the whole valley goes by, and it comes down in
// its own place on the green, among everything else of hers. That is the way there: one touch.
import router, { tapify } from '../world/router.js';
import { prefersReducedMotion } from '../world/scene.js';
import settings from '../state/settings.js';
import session from '../state/session.js';
import db from '../state/db.js';
import sfx from '../audio/sfx.js';
import speech from '../audio/speech.js';
import { PHRASES } from '../data/phrases.js';
import { pictureOf } from './entry.js';
import { pictureSVG, boundsOf } from './party/things.js';
import { loadPlaces } from './word-places.js';
import { newestOf } from './square-plan.js';

const node = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
const JUST_NOW = 10 * 60000; // made so long ago at most, it still comes flying off the board
let landed = 0;              // the newest one she has already seen arrive here
let toldOn = '';             // the day the voice said where it lives

/** Read and never written: her drawing and the words she has put somewhere are kept by their own rooms. */
export async function newestThing(io = db) {
  try { const [along, words] = await Promise.all([io.get('kv', 'next:draw-along:v1'), loadPlaces(io)]); return newestOf(along?.made, words); } catch { return null; }
}

const settle = (promise, ms) => Promise.race([promise, new Promise(done => setTimeout(done, ms))]);
const boxIn = (el, root) => { const a = el.getBoundingClientRect(), b = root.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };
const middle = b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** `from`: the room she has just come out of. */
export function addHers(home, from = '') {
  const it = home._made, scene = home._scenes[0]; if (!it || !home._scenes.some(s => s.name === 'bend')) return;
  const el = tapify(node('button', 'next-hers'), () => void toVillage(home)), body = node('span', 'next-body'), made = node('span', 'next-hers-made is-' + it.kind);
  el.type = 'button'; el.setAttribute('aria-label', 'What I made. It lives in the village'); body.append(pictureOf('assets/art/final/next/square/plinth.webp', 'next-hers-stone'), made); el.append(body);
  if (it.kind === 'drawn') { made.innerHTML = pictureSVG(it.ink); const b = boundsOf(it.ink), s = Math.max(b.w, b.h) + 14; made.style.setProperty('--sit', ((1 - (b.h + 12) / s) * 50).toFixed(1) + '%'); } // a low, wide one stands on it too
  else void import('./words-about.js').then(m => it.kind === 'cake' ? m.cakeOf(it.sign) : m.houseOf(it.sign)).then(own => {
    if (!own || !home._alive) return; const copy = node('span', own.className); copy.append(...own.childNodes); made.append(copy); // only its looks: here one touch takes her to it
  }).catch(e => console.info('[home] an empty pedestal', e?.name));
  scene.field.append(el); scene.doors.push(el); home._hers = el; home._spots.push({ scene: 'home', id: 'hers', el });
  if (it.at > landed && Date.now() - it.at < JUST_NOW && from === (it.kind === 'drawn' ? 'draw-along' : 'words-room') && !prefersReducedMotion()) { home._hersFresh = true; made.style.visibility = 'hidden'; } else landed = Math.max(landed, it.at);
}

/** What she sees travelling is the very thing: it leaves where it stood, and goes back when nobody looks. */
function lift(home, made, at) {
  const fly = node('span', 'next-hers-fly ' + made.className.replace('next-hers-made', '')), parts = [...made.childNodes];
  Object.assign(fly.style, { left: at.x + 'px', top: at.y + 'px', width: at.w + 'px', height: at.h + 'px' }); fly.append(...parts); made.style.visibility = ''; home.root.append(fly);
  return { fly, down() { made.append(...parts); fly.remove(); } };
}

/** She has just come home from making it: it hops off the board, and up onto its pedestal. */
export async function landHers(home) {
  const made = home._hersFresh && home._hers?.querySelector('.next-hers-made'); if (!made || home._page || !home._alive) return;
  home._hersFresh = false; landed = Math.max(landed, home._made.at);
  const from = home.root.querySelector('.next-scene--home .next-place--' + (home._made.kind === 'drawn' ? 'draw' : 'names')), to = boxIn(made, home.root); if (!from || !to.w) { made.style.visibility = ''; return; }
  const a = middle(boxIn(from, home.root)), b = middle(to), dx = a.x - b.x, dy = a.y - b.y, up = home.root.clientHeight * .16, { fly, down } = lift(home, made, to); sfx.play('twinkle');
  await fly.animate([{ transform: `translate(${dx}px,${dy}px) scale(.5)`, opacity: 0 }, { transform: `translate(${dx}px,${dy - up * .5}px) scale(1.5)`, opacity: 1, offset: .22 }, { transform: `translate(${dx * .5}px,${Math.min(dy, 0) * .5 - up}px) scale(1.35) rotate(-9deg)`, offset: .62 }, { transform: 'none' }], { duration: 1300, easing: 'ease-in-out' }).finished.catch(() => {});
  down(); if (!home._alive) return; sfx.play('place');
  home._hers.querySelector('.next-body').animate?.([{ transform: 'none' }, { transform: 'scale(1.09,.86)', offset: .25 }, { transform: 'translateY(-8%) scale(.96,1.07)', offset: .58 }, { transform: 'none' }], { duration: 480, easing: 'ease-out' });
}

/** Off its pedestal, through the valley, and down where it lives. */
export async function toVillage(home) {
  const bend = home._scenes.findIndex(s => s.name === 'bend'), made = home._hers?.querySelector('.next-hers-made');
  if (!made || bend < 1 || home._page || home._going || home._leaving || home._swiped || router.isMoving()) return;
  home._going = true; home.hint(null); home._hersFresh = false; const root = home.root, calm = prefersReducedMotion(), opening = home.openSquare(), wait = ms => new Promise(done => home._timers.push(setTimeout(done, ms)));
  const at = boxIn(made, root), { fly, down } = lift(home, made, at), size = Math.min(root.clientWidth, root.clientHeight) * .3, k = size / Math.max(1, at.h), mid = middle(at), dx = root.clientWidth / 2 - mid.x, dy = root.clientHeight * .46 - mid.y, big = `translate(${dx}px,${dy}px) scale(${k})`;
  const go = (frames, ms, easing) => calm ? null : fly.animate(frames, { duration: ms, easing, fill: 'forwards' }).finished.catch(() => {});
  try {
    sfx.play('boing');
    await go([{ transform: 'none' }, { transform: 'scale(1.16,.8)', offset: .16 }, { transform: `translate(${dx * .5}px,${Math.min(dy * .5, 0) - at.h * .7}px) scale(${1 + (k - 1) * .5}) rotate(-10deg)`, offset: .55 }, { transform: big }], 680, 'ease-in-out');
    if (!home._alive || home._page || home._leaving) return;
    home.turnTo(bend, { carried: true }); const square = await settle(opening, 2500), there = square?.place(home._made); if (!home._alive) return;
    if (there) {
      there.el.style.visibility = 'hidden';
      try {
        if (!calm) await wait(520); if (!home._alive || home._page !== bend) return;
        const to = boxIn(there.el, root), end = middle(to), x = end.x - mid.x, y = end.y - mid.y, s = to.h / Math.max(1, at.h); sfx.play('twinkle');
        await go([{ transform: big }, { transform: `translate(${(dx + x) / 2}px,${Math.min(dy, y) - at.h * .6}px) scale(${(k + s) / 2 * 1.1}) rotate(8deg)`, offset: .5 }, { transform: `translate(${x}px,${y}px) scale(${s * 1.12},${s * .84})`, offset: .84 }, { transform: `translate(${x}px,${y}px) scale(${s})` }], 760, 'ease-in-out');
      } finally { there.el.style.visibility = ''; }
      fly.style.display = 'none'; sfx.play('place'); if (!home._alive || home._page !== bend) return;
      if (home._made.kind === 'drawn' && toldOn !== session.today() && PHRASES.home_lives && !settings.get().muted && speech.isUnlocked?.() && !speech.isSpeaking()) { toldOn = session.today(); void speech.say('home_lives'); }
      await there.run();
    }
    if (home._alive && home._page === bend) await square?.enter({ hello: 'all' });
  } finally { home._going = false; down(); }
}
