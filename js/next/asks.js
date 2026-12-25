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
// SOMEBODY WHO ASKS sends her with sendFor(route, params). Until she is back, "home" in that
// room is whoever sent her: the room's own door, its back gesture, everything, unchanged.
import router, { setHomeRoute } from '../world/router.js';
import { prefersReducedMotion } from '../world/scene.js';
import sfx from '../audio/sfx.js';
import { nextHomeOn } from './pref.js';
import { loadParty, saveParty, take, wantedBy, onItsWay } from './party/save.js';

export const KINDS = Object.freeze(['word', 'picture', 'tune', 'cone', 'bag', 'kite']);
let line = Promise.resolve();
const unseen = new Set();          // kept for somebody already, but not flown out yet
/** Everything offered so far has reached the save. A room waits for this before she goes. */
export const delivered = () => line;

/** Her making, offered. Resolves true when somebody was waiting for it. What she finishes counts
 * the moment she finishes her part: a room offers it `quiet` right then, and again, for the
 * parade, once its own scene has room for one. `from()`: the thing in the room it sets off from
 * (else the middle of the screen, which may be somebody's face). */
export function bring(kind, made, { after = 700, quiet = false, still = () => true, from = null } = {}) {
  // One at a time: two quick makings never overwrite each other's save.
  const room = globalThis.document?.querySelector?.('.screen:not(.is-leaving)');
  line = onItsWay(line.then(async () => {
    if (!nextHomeOn()) return false; // the old Valley has no party on its map
    const party = await loadParty(undefined, { carrying: true }), again = !!wantedBy(party, kind, made)?.made[kind], theirs = take(party, kind, made); if (!theirs) return false;
    await saveParty(party);
    // A better one she makes in the same visit takes its place without a second parade.
    // It is theirs from now on; the parade is only the telling of it, and waits for a scene that is still playing.
    const kept = theirs.made[kind]; if (quiet) { if (!again) unseen.add(kind); return true; }
    if (unseen.delete(kind) || !again) setTimeout(() => { if (still() && (!room || room.isConnected && !room.classList.contains('is-leaving'))) void flyHome(kind, kept, from?.()).catch(() => {}); }, after); // and only if she is still there to see it
    return true;
  }).catch(error => { console.info('[asks]', kind, error?.name); return false; }));
  return line;
}

export async function sendFor(route, params = {}, from = 'party') {
  setHomeRoute(from);
  const moved = await router.go(route, { ...params, from }, { dir: 'left' });
  if (!moved) setHomeRoute('next-home');
  return moved;
}
/** She is back, or went somewhere else by herself. */
export const backHome = () => setHomeRoute('next-home');

/** It goes out through the door she will use herself. */
async function flyHome(kind, made, source) {
  const door = [...document.querySelectorAll('.screen:not(.is-leaving) .way-back')].find(b => !b.hidden && b.getBoundingClientRect().width); if (!door) return;
  const { thing } = await import('./party/things.js'), at = door.getBoundingClientRect(), size = Math.min(150, innerWidth * .24), box = source?.isConnected && source.getBoundingClientRect(), x = box?.width ? box.left + box.width / 2 : innerWidth / 2, y = box?.width ? box.top + box.height / 2 : innerHeight * .4, el = document.createElement('span');
  el.setAttribute('aria-hidden', 'true'); el.append(thing(kind, made));
  el.style.cssText = `position:fixed;z-index:900;pointer-events:none;width:${size}px;height:${size}px;left:${x - size / 2}px;top:${y - size / 2}px;filter:drop-shadow(0 0 3px #fff) drop-shadow(0 6px 8px #4a2f4a66)`;
  document.body.append(el); sfx.play('whoosh');
  const dx = at.left + at.width / 2 - x, dy = at.top + at.height / 2 - y;
  if (!prefersReducedMotion() && el.animate) await el.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: .22 }, { transform: 'none', offset: .45 }, { transform: `translate(${dx * .6}px,${dy * .6 - 60}px) scale(.7) rotate(-10deg)`, offset: .75 }, { transform: `translate(${dx}px,${dy}px) scale(.16) rotate(-24deg)`, opacity: .9 }], { duration: 1250, easing: 'ease-in-out' }).finished.catch(() => {});
  el.remove(); if (!door.isConnected) return; sfx.play('pop');
  if (!prefersReducedMotion()) door.animate?.([{ transform: 'none' }, { transform: 'scale(1.18) rotate(-5deg)', offset: .3 }, { transform: 'scale(.96) rotate(3deg)', offset: .6 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' });
}
export default { bring, delivered, sendFor, backHome };
