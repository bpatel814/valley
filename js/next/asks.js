// asks.js - somebody asked for this. The one thing a room needs to know about a party.
//
// A ROOM that lets her make something says so each time she has made one:
//
//     import { bring } from '../asks.js';
//     void bring('word', { word, letters });
//
// If nobody was waiting for one, nothing happens. If somebody was, a copy is kept for them
// and a small picture of it flies out through the room's own door. The room plays on.
//
//     word     { word, letters }          letters: per letter, strokes of [x, y] on its 0..100 page
//     picture  { id, lines }              lines: { c, p: [[x, y]] } on a 0..100 page
//     tune     { beats }                  beats: { who, at } as the music room keeps them
//     cone     { base, scoops, topping }  as the ice cream shop serves it
//     bag      { who, good, marks }       marks as the shop keeps them
//     kite     { lines }                  lines: { c, p: [[x, y]] } on a 0..100 page
//
// SOMEBODY WHO ASKS sends her with sendFor(route, params, from, what). Until she is back, "home" in
// that room is whoever sent her: the room's own door, its back gesture, everything, unchanged.
//
// WHEN IT IS DONE she goes back with it, by herself: the thing flies out through the door, the door
// opens and she is there to see it arrive. It never happens under her hand. A room that knows she was
// sent, sentFor(kind, made), keeps its own next ideas to itself: they would only lead her away.
import router, { setHomeRoute } from '../world/router.js';
import { prefersReducedMotion } from '../world/scene.js';
import sfx from '../audio/sfx.js';
import settings from '../state/settings.js';
import { isPreviewRouteEnabled } from '../data/preview-access.js';
import { wordInfo } from '../data/words.js';
import { pictureById } from './along/pictures.js';
import { errandOrder } from './icecream/errand.js';
import { nextHomeOn } from './pref.js';
import { askFor, needsOf } from './party/plan.js';
import { loadParty, saveParty, take, wantedBy, onItsWay } from './party/save.js';

export const KINDS = Object.freeze(['word', 'picture', 'tune', 'cone', 'bag', 'kite']);
// Only these old rooms can still deliver an exact request. Retire a case when its
// room is replaced, even if the new room keeps the route. Music and wind are closed.
export function canFulfill(need) {
  const route = need?.route;
  if (!route || !router.registered().includes(route) || !isPreviewRouteEnabled(route)
    || !settings.isActivityEnabled(route) || router.roomIsSleeping?.(route)) return false;
  switch (route) {
    case 'words-room': return need.kind === 'word' && !!wordInfo(need.word)?.art;
    case 'draw-along': return need.kind === 'picture' && (need.pick ? need.pick.every(id => !!pictureById(id)) : !!pictureById(need.id));
    case 'ice-cream-shop': return need.kind === 'cone' && !!errandOrder(need.who);
    case 'corner-shop': return need.kind === 'bag';
    default: return false;
  }
}
let line = Promise.resolve();
const unseen = new Set();          // kept for somebody already, but not flown out yet
let errand = null, trip = 0;       // what she was sent for: { from, party, kind, host, word, id }
const down = new Set(); let handAt = 0, watching = false;
/** Pure. Is this what she was sent for? */
export const fits = (what, kind, made = {}) => !!what && what.kind === kind && (!what.word || !('word' in made) || made.word === what.word) && (!what.id || !('id' in made) || made.id === what.id);
export const sentFor = (kind, made) => fits(errand, kind, made) ? errand : null;
/** Her hand is on something, or was a moment ago. */
const handBusy = () => performance.now() - handAt < (down.size ? 5000 : 500);
function watchHand() {
  if (watching || !globalThis.addEventListener) return; watching = true;
  addEventListener('pointerdown', e => { down.add(e.pointerId); handAt = performance.now(); }, { capture: true, passive: true });
  addEventListener('pointermove', () => { if (down.size) handAt = performance.now(); }, { capture: true, passive: true });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { down.delete(e.pointerId); handAt = performance.now(); }, { capture: true, passive: true });
}
/** Do this as soon as her hand is off the screen, if it still makes sense by then. */
export function whenFree(fn, still = () => true) {
  watchHand(); const look = () => { if (!still()) return; if (handBusy() || router.isMoving()) { clearTimeout(trip); trip = setTimeout(look, 300); } else void fn(); }; look();
}
/** Everything offered so far has reached the save. A room waits for this before she goes. */
export const delivered = () => line;

/** Her making, offered. Resolves true when somebody was waiting for it. What she finishes counts
 * the moment she finishes her part: a room offers it `quiet` right then, and again, for the
 * parade, once its own scene has room for one. `from()`: the thing in the room it sets off from,
 * as an element or as { x, y, size } if it lifts off itself (else the middle of the screen, which may
 * be somebody's face). */
export function bring(kind, made, { after = 700, quiet = false, still = () => true, from = null } = {}) {
  // One at a time: two quick makings never overwrite each other's save.
  const room = globalThis.document?.querySelector?.('.screen:not(.is-leaving)');
  const requested = sentFor(kind, made)?.party;
  line = onItsWay(line.then(async () => {
    if (!nextHomeOn()) return false; // the old Valley has no party on its map
    const party = await loadParty(undefined, { carrying: true });
    const again = !!wantedBy(party, kind, made, requested)?.made[kind];
    const theirs = take(party, kind, made, Date.now(), requested);
    if (!theirs || !await saveParty(party)) return false;
    // A better one she makes in the same visit takes its place without a second parade.
    // It is theirs from now on; the parade is only the telling of it, and waits for a scene that is still playing.
    const kept = theirs.made[kind], key = theirs.id + ':' + kind;
    if (quiet) { if (!again) unseen.add(key); return true; }
    if (sentFor(kind, made)?.party === theirs.id) {
      // Every time she finishes it, not only the first: the last one she makes is the one that goes.
      const sent = errand, here = () => errand === sent && still() && (!room || room.isConnected && !room.classList.contains('is-leaving'));
      unseen.delete(key); clearTimeout(trip); trip = setTimeout(() => whenFree(async () => { await flyHome(kind, kept, from?.()).catch(() => {}); whenFree(() => { sfx.play('door'); return goBack(); }, here); }, here), after); return true;
    }
    if (unseen.delete(key) || !again) setTimeout(() => { if (still() && (!room || room.isConnected && !room.classList.contains('is-leaving'))) void flyHome(kind, kept, from?.()).catch(() => {}); }, after); // and only if she is still there to see it
    return true;
  }).catch(error => { console.info('[asks]', kind, error?.name); return false; }));
  return line;
}

export async function sendFor(route, params = {}, from = 'party', what = null) {
  if (from === 'party') {
    const need = needsOf(what?.party).find(n => n.kind === what?.kind);
    if (need?.route !== route || !canFulfill(need)
      || Object.entries(askFor(need)).some(([key, value]) => params[key] !== value)
      || (need.pick && params.id && !pictureById(params.id))) return false;
    const { now } = await loadParty();
    if (router.current() !== from || now?.id !== what.party || now.made[need.kind] || !canFulfill(need)) return false;
  }
  setHomeRoute(from); clearTimeout(trip); errand = what && { ...what, from }; watchHand();
  const moved = await router.go(route, { ...params, from }, { dir: 'left' });
  if (!moved) backHome();
  return moved;
}
/** She is back, or went somewhere else by herself. */
export const backHome = () => { errand = null; clearTimeout(trip); setHomeRoute('next-home'); };
/** Back to whoever sent her. */
export const goBack = () => router.go('map', {}, { dir: 'right' });

/** It goes out through the door she will use herself. */
async function flyHome(kind, made, source) {
  const door = [...document.querySelectorAll('.screen:not(.is-leaving) .way-back')].find(b => !b.hidden && b.getBoundingClientRect().width); if (!door) return;
  const { thing } = await import('./party/things.js'), at = door.getBoundingClientRect(), box = source?.isConnected && source.getBoundingClientRect(), own = source?.size ? source : null;
  const size = own?.size || Math.min(150, innerWidth * .24), { x, y } = own || (box?.width ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: innerWidth / 2, y: innerHeight * .4 }), el = document.createElement('span');
  el.setAttribute('aria-hidden', 'true'); el.append(thing(kind, made));
  el.style.cssText = `position:fixed;z-index:900;pointer-events:none;width:${size}px;height:${size}px;left:${x - size / 2}px;top:${y - size / 2}px;filter:drop-shadow(0 0 3px #fff) drop-shadow(0 6px 8px #4a2f4a66)`;
  document.body.append(el); sfx.play('whoosh');
  const dx = at.left + at.width / 2 - x, dy = at.top + at.height / 2 - y, small = Math.min(.16, 26 / size);
  if (!prefersReducedMotion() && el.animate) await el.animate([own ? { transform: 'none' } : { transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: .22 }, { transform: 'none', offset: .45 }, { transform: `translate(${dx * .6}px,${dy * .6 - 60}px) scale(${own ? .45 : .7}) rotate(-10deg)`, offset: .75 }, { transform: `translate(${dx}px,${dy}px) scale(${small}) rotate(-24deg)`, opacity: .9 }], { duration: 1250, easing: 'ease-in-out' }).finished.catch(() => {});
  el.remove(); if (!door.isConnected) return; sfx.play('pop');
  if (!prefersReducedMotion()) door.animate?.([{ transform: 'none' }, { transform: 'scale(1.18) rotate(-5deg)', offset: .3 }, { transform: 'scale(.96) rotate(3deg)', offset: .6 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' });
}
export default { bring, delivered, sendFor, sentFor, goBack, whenFree, backHome };
