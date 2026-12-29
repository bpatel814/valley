// hers.js - what she made last, on her first page.
//
// On the hill, across from Ba's house, stands the same golden pedestal as on the village green,
// and on it the newest thing she has made: a drawing, or the cake or the house with her word on
// it. Nothing stands there until she has made something, so the first day has one thing less on it.
//
// Tap the pedestal to visit the village. The drawing stays where she left it.
import router, { tapify } from '../world/router.js';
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
let toldOn = '';             // the day the voice said where it lives

/** Read and never written: her drawing and the words she has put somewhere are kept by their own rooms. */
export async function newestThing(io = db) {
  try { const [along, words] = await Promise.all([io.get('kv', 'next:draw-along:v1'), loadPlaces(io)]); return newestOf(along?.made, words); } catch { return null; }
}

const settle = (promise, ms) => Promise.race([promise, new Promise(done => setTimeout(done, ms))]);

export function addHers(home) {
  const it = home._made, scene = home._scenes[0]; if (!it || !home._scenes.some(s => s.name === 'bend')) return;
  const el = tapify(node('button', 'next-hers'), () => void toVillage(home)), body = node('span', 'next-body'), made = node('span', 'next-hers-made is-' + it.kind);
  el.type = 'button'; el.setAttribute('aria-label', 'What I made. It lives in the village'); body.append(pictureOf('assets/art/final/next/square/plinth.webp', 'next-hers-stone'), made); el.append(body);
  if (it.kind === 'drawn') { made.innerHTML = pictureSVG(it.ink); const b = boundsOf(it.ink), s = Math.max(b.w, b.h) + 14; made.style.setProperty('--sit', ((1 - (b.h + 12) / s) * 50).toFixed(1) + '%'); } // a low, wide one stands on it too
  else void import('./words-about.js').then(m => it.kind === 'cake' ? m.cakeOf(it.sign) : m.houseOf(it.sign)).then(own => {
    if (!own || !home._alive) return; const copy = node('span', own.className); copy.append(...own.childNodes); made.append(copy); // only its looks: here one touch takes her to it
  }).catch(e => console.info('[home] an empty pedestal', e?.name));
  scene.field.append(el); scene.doors.push(el); home._hers = el; home._spots.push({ scene: 'home', id: 'hers', el });
}

/** Go straight to the village without lifting or hiding the original. */
export async function toVillage(home) {
  const bend = home._scenes.findIndex(s => s.name === 'bend');
  if (!home._hers || bend < 1 || home._page || home._going || home._leaving || home._swiped || router.isMoving()) return;
  home._going = true; home.hint(null);
  try {
    const opening = home.openSquare();
    home.turnTo(bend, { carried: true });
    const square = await settle(opening, 2500);
    if (!home._alive || home._page !== bend) return;
    const there = square?.place(home._made);
    if (there) {
      sfx.play('place');
      if (home._made.kind === 'drawn' && toldOn !== session.today() && PHRASES.home_lives && !settings.get().muted && speech.isUnlocked?.() && !speech.isSpeaking()) { toldOn = session.today(); void speech.say('home_lives'); }
      if (home._made.kind !== 'drawn') await there.run();
    }
    if (home._alive && home._page === bend) await square?.enter({ hello: 'all' });
  } finally { home._going = false; }
}
