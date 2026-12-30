// onward.js - how the drawing rooms send her to one another without a menu.
//
//   import { offerOnward } from './draw/onward.js';
//   const offer = offerOnward(host, { from: 'along', subject: 'spider' });   // when her drawing is truly finished
//   offer.destroy();                                                         // when the room closes or she starts again
//
//   from      the room she is in: 'along' (picture drawing) | 'free' (Paint) | 'way' (Draw the Way)
//   subject   what she just drew, a drawing id if there is one. It travels with her.
//   met       'way' only: who she met on this trip, newest last
//   onGo      optional, called before leaving; return false to stop it (unsaved work)
//
// One living picture walks in at the bottom, on the side away from her drawing hand, says
// one thing without words, and leaves by itself. Never two at once, never over an ending,
// never a second time for the same finish. Not tapping it costs nothing.
//   Chellar with Bear's blanket, looking back   -> Draw the Way
//   a friend holding an empty frame             -> draw that friend
//   a clean sheet with a crayon on it           -> free drawing
import { isPreviewRouteEnabled } from '../../data/preview-access.js';
import settings from '../../state/settings.js';
import sfx from '../../audio/sfx.js';
import router from '../../world/router.js';
import db from '../../state/db.js';

export const ONWARD_SAVE = 'next:onward:v1';
const A = 'assets/art/final/';
export const ROOMS = Object.freeze({ way: 'draw-room', along: 'draw-along', free: 'studio' });
/** Friends she can meet who also have a picture to draw. */
export const FRIENDS = Object.freeze({
  fish: { id: 'fish', art: 'riverlight/fish' }, spider: { id: 'spider', art: 'hide/squishy_spider_idle' },
  kitty: { id: 'cat', art: 'hide/plush_unicorn_kitty_idle' }, cat: { id: 'chellarfriend', art: 'riverlight/cat-wow' }, bear: { id: 'bearfriend', art: 'riverlight/bear-wow' },
});
/** What a finished picture is good for on the way after Chellar. */
export const USES = Object.freeze({ umbrella: 'rain', rainbow: 'rain', moon: 'dark', sun: 'dark', star: 'dark', candle: 'dark', diya: 'dark', ladder: 'wall', tree: 'wall', house: 'door', car: 'cart', truck: 'cart', train: 'cart', paperboat: 'gap', fish: 'gap' });

/**
 * Pure. Where next? The room she has been in least lately, never the one she is in.
 * `log` is the rooms she finished something in, newest last.
 */
export function whereNext(from, { log = [], subject = '', met = [] } = {}) {
  if (subject === 'kite') return { to: 'roof', route: 'ba-roof', params: {}, picture: 'kite' };
  const others = Object.keys(ROOMS).filter(room => room !== from && isPreviewRouteEnabled(ROOMS[room]));
  const last = room => log.lastIndexOf(room);
  // Draw the Way comes first where nothing has been tried: it is what drawing is for.
  const to = others.sort((a, b) => last(a) - last(b) || (a === 'way' ? -1 : b === 'way' ? 1 : 0))[0];
  if (to === 'way') return { to, route: ROOMS.way, params: subject ? { subject, act: USES[subject] || '' } : {}, picture: 'chellar' };
  if (to === 'free') return { to, route: ROOMS.free, params: {}, picture: 'sheet' };
  const friend = FRIENDS[met.filter(who => FRIENDS[who] && FRIENDS[who].id !== subject).at(-1)] || FRIENDS[subject === 'spider' ? 'fish' : 'spider'];
  return { to, route: ROOMS.along, params: { id: friend.id }, picture: 'friend', friend };
}

const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const img = (src, cls) => Object.assign(new Image(), { src: A + src + '.webp', alt: '', draggable: false, className: cls });
function dress() {
  if (document.querySelector('link[href*="css/next/onward.css"]')) return;
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'css/next/onward.css' }));
}
let open = null;

export function offerOnward(host, { from, subject = '', met = [], after = 1800, stay = 16000, onGo = null } = {}) {
  open?.destroy(); dress();
  let button = null, gone = false; const timers = [];
  const destroy = () => { gone = true; timers.forEach(clearTimeout); button?.remove(); if (open === self) open = null; };
  const self = { destroy, get element() { return button; } }; open = self;
  void (async () => {
    let log = []; try { const saved = await db.get('kv', ONWARD_SAVE); if (Array.isArray(saved)) log = saved.filter(room => ROOMS[room]).slice(-12); } catch { /* she is still asked */ }
    log.push(from); void db.put('kv', ONWARD_SAVE, log).catch(() => {});
    if (gone) return;
    const next = whereNext(from, { log, subject, met });
    if (!settings.isActivityEnabled(next.route) || !router.registered().includes(next.route)) return;
    timers.push(setTimeout(() => {
      if (gone || !host.isConnected) return;
      button = document.createElement('button'); button.type = 'button'; button.dataset.to = next.to; button.dataset.room = next.route;
      button.className = 'onward onward-' + next.picture + (settings.get().handedness === 'left' ? ' is-left' : '') + (calm() ? ' is-calm' : '');
      button.setAttribute('aria-label', { kite: 'Fly a kite', chellar: 'Go after Chellar', friend: 'Draw this friend', sheet: 'A clean sheet of paper' }[next.picture]);
      if (next.picture === 'kite') button.append(img('january/patang-red', 'onward-who'));
      else if (next.picture === 'chellar') button.append(img('next/draw/blanket', 'onward-blanket'), img('riverlight/cat-peek', 'onward-who'));
      else if (next.picture === 'friend') { const frame = Object.assign(document.createElement('span'), { className: 'onward-frame' }); frame.append(img(next.friend.art, 'onward-ghost')); button.append(img(next.friend.art, 'onward-who'), frame); }
      else { const sheet = Object.assign(document.createElement('span'), { className: 'onward-sheet' }); button.append(sheet, img('riverlight/red', 'onward-crayon')); }
      let leaving = false;
      button.addEventListener('click', async () => {
        if (leaving) return; leaving = true;
        if (await onGo?.(next) === false) { leaving = false; return; }
        sfx.play(next.picture === 'chellar' ? 'meow' : 'pop'); if (!await router.go(next.route, next.params)) leaving = false;
      });
      host.append(button); sfx.play(next.picture === 'chellar' ? 'meow' : 'place');
      timers.push(setTimeout(() => { button.classList.add('is-going'); timers.push(setTimeout(destroy, 700)); }, stay));
    }, after));
  })();
  return self;
}
export default offerOnward;
