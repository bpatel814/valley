// What the home shows because of what she did: who just went home with her bag, her
// shop's sign, her newest pictures, and when it is time for the moon.
// (Who is next at the counter belongs to the shop: js/next/shop/save.js.)
import { newestPictures as newestInGallery } from '../state/gallery-newest.js';
import db from '../state/db.js';
import session from '../state/session.js';
import { GUESTS, shopArt } from './shop/plan.js';
import { JOKES } from './shop/jokes.js';
import { loadShopView as loadShop } from './business/save-day.js';
import { growth } from './writing-memory.js';
import { loadParty } from './party/save.js';

/** Today's last customer is still about, enjoying it, with the bag she made. */
export function whoWentHome(shop, now = Date.now()) {
  const bag = shop.bags.at(-1);
  if (!bag || session.today(bag.at) !== session.today(now)) return null;
  // Paid, and the bag still on her counter with the crayon beside it: they are inside, waiting for it.
  if (shop.now?.phase === 'mark' && shop.now.sold && shop.now.order?.who === bag.who) return null;
  const star = shop.stars[bag.who] || GUESTS[bag.who].stars[0];
  const beats = JOKES[bag.who + ':' + star] || [];
  const happy = GUESTS[bag.who].art(GUESTS[bag.who].happy);
  const funny = [...new Set(beats.map(beat => beat.art()))].filter(src => src.includes('/next/shop/'));
  return { who: bag.who, star, poses: funny.length ? funny : [happy], spare: happy, bag: shopArt('bag'), marks: bag.marks };
}
/** Her marks, moved and scaled to sit whole inside a round sign. `shape` is how wide the
 * paper she drew them on was, for each part of its height. */
export function fitRound(marks, shape = 2.1) {
  const points = (marks || []).flatMap(stroke => stroke.p);
  if (points.length < 2) return [];
  const xs = points.map(p => p[0] * shape), ys = points.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = 960 / Math.max(60, Math.hypot(x1 - x0, y1 - y0));
  const place = p => [Math.round((p[0] * shape - (x0 + x1) / 2) * k + 500), Math.round((p[1] - (y0 + y1) / 2) * k + 500)];
  return marks.map(stroke => ({ c: stroke.c, w: Math.max(30, Math.min(90, Math.round(stroke.w * shape * k))), p: stroke.p.map(place) }));
}

/** Her newest kept pictures, newest first. A bad read hangs none. */
export async function newestPictures(count = 3, io = db) { try { return await newestInGallery(count, io); } catch (_) { return []; } }
/** Her own name in her own hand: her latest here, or else one kept in the old Valley. */
async function ownName(name) { try { return (await growth(name))?.latest?.marks || null; } catch (_) { return null; } }
/** Has she put a word on the little stage? Then the stage stands here. */
async function onStage(io = db) { try { return !!(await io.get('kv', 'next:word-places:v1'))?.stage; } catch (_) { return false; } }
export async function readHome(name = 'RAYNA') {
  const [shop, pictures, written, party] = await Promise.all([loadShop(), newestPictures(), ownName(name), loadParty()]), stage = await onStage();
  // Nobody gives a party on her very first day here: first there is one obvious thing to do.
  const begun = shop.served > 0 || pictures.length > 0 || !!written || [party.now, party.also].some(p => p && (p.visits > 0 || Object.keys(p.made).length > 0)) || stage || party.past.length > 0;
  return { shop, pictures, written, wentHome: whoWentHome(shop), stage, party: begun ? party : null };
}

/** The moon lantern comes out when a good stop is near: evening, or after a proper play. */
export function moonIsOut({ hour = new Date().getHours(), minutes = session.elapsedMs() / 60000, visits = 0 } = {}) {
  return hour >= 18 || hour < 6 || minutes >= 25 || visits >= 5;
}
