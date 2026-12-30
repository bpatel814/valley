// calls.js - the one thing worth doing now, said by somebody who comes to fetch her.
//
// Every time she is home there is one thing that is plainly next, and only one: it stands in the
// light, the hand goes to it and the voice names it. Sometimes that is one of the four places of
// her first page. Oftener it is somebody from further along the road who needs her: Bear is
// shivering, Daddy cannot find his glasses, a cookie is gone. Touch them and she is there. So the
// rooms down the road come to her by turns, and nobody has to show her all the doors at once.
//
//   a new day      the kitten every third play day, otherwise her shop
//   a party        once she has put something in it, or its days have come, until it has been held
//   played long    the moon lantern
//   else           whatever she has not had for longest
//
// She may walk past. What she has come home to three times without wanting it goes to the back of
// the row for that day (the shop after twice: it is the biggest thing there anyway), and nothing
// is counted, asked twice or taken away.
//
// To let a new room call her: one entry in CALLS. `face` is who comes, the first of them who is not
// already standing about; `wish` is the picture over their head; `line` is said once.
import { isPreviewRouteEnabled, SHOWN } from '../data/preview-access.js';
import db from '../state/db.js';
import { isReady } from './party/plan.js';

export const CALLS_SAVE = 'next:calls:v1';
const A = 'assets/art/final/', P = who => `${A}people/${who}/looking.webp`, looking = (...who) => who.map(id => ({ who: id, art: P(id), move: 'look' }));

/** In the order she first meets them. `place`: it stands on her first page already. */
export const CALLS = Object.freeze([
  // Being chased, and knocking until his head pops out: her two big laughs. He comes to say so himself, early, and again
  // sooner than anything else (`laugh`). In between they lie by the water, where she can ask for them (again.js).
  { id: 'chase', laugh: true, route: 'draw-room', params: { act: 'chase' }, line: 'chase_get', wish: A + 'next/chase/rayna-run1.webp', face: [{ who: 'daddy', art: A + 'next/chase/daddy-sneak.webp', move: 'sway' }] },
  { id: 'names', place: 'names', route: 'words-room', line: 'ui_write_your_name' },
  { id: 'party', place: 'party', route: 'party' },
  { id: 'doorway', laugh: true, route: 'story-room', params: { story: 'doorway' }, line: 'story_door_treat', wish: A + 'next/fire/ladoo.webp', face: [{ who: 'daddy', art: A + 'people/daddy/lick.webp', move: 'sway' }] },
  { id: 'cat', route: 'cat-mystery', line: 'cat_missing', wish: A + 'next/cat/plate-eaten.webp', face: looking('dada', 'hiralba', 'mama', 'ba') },
  { id: 'draw', place: 'draw', route: 'draw-along', line: 'ui_lets_draw' },
  { id: 'way', route: 'draw-room', line: 'way_blanket', wish: A + 'next/draw/blanket.webp', face: [{ who: 'bear', art: A + 'next/clinic/bear-poorly.webp', move: 'sigh' }] },
  { id: 'glasses', route: 'story-room', params: { story: 'glasses' }, line: 'call_glasses', wish: A + 'stories/everyday/glasses.webp', face: [{ who: 'daddy', art: A + 'people/daddy/missing-glasses.webp', move: 'look' }] },
  { id: 'kitten', route: 'kitten', line: 'kitten_hold', face: [{ who: 'kitten', art: A + 'next/kitten/offer.webp', move: 'still' }] },
  { id: 'clinic', route: 'clinic', line: 'call_doctor', face: 'patient' },
  { id: 'fire', route: 'fire-rescue', line: 'call_fire', wish: A + 'next/fire/engine-calm.webp', face: [{ who: 'spark', art: A + 'next/fire/spark-jump.webp', move: 'hop' }] },
  { id: 'ba', place: 'ba', route: 'ba-house', line: 'halloween_ba_knock' },
  { id: 'rain', route: 'story-room', params: { story: 'rain' }, line: 'story_rain_ba', face: [{ who: 'ba', art: A + 'next/stories/ba-wet.webp', move: 'shiver', cloud: true }] },
  { id: 'toys', route: 'toy-till', line: 'call_toys', wish: A + 'next/till/toy-ball.webp', face: 'buyer' },
  { id: 'music', route: 'next-music', line: 'party_newyear_tune', face: [{ who: 'mama', art: A + 'people/mama/trumpet.webp', move: 'sway' }, { who: 'veer', art: A + 'people/veer/xylo.webp', move: 'sway' }] },
  { id: 'garden', route: 'caterpillar', line: 'ui_caterpillars_hungry', wish: A + 'ui/leaf_badge.webp', face: [{ who: 'caterpillar', art: A + 'characters/caterpillar_idle.webp', move: 'sway' }] },
  { id: 'shop', place: 'shop', route: 'corner-shop' },
  { id: 'rocket', route: 'story-room', params: { story: 'rocket' }, line: 'story_rocket_draw', wish: A + 'next/party/rocket.webp', face: looking('ba', 'dada') },
  { id: 'paint', route: 'studio', line: 'call_paint', wish: A + 'riverlight/star.webp', face: [{ who: 'bear', art: A + 'riverlight/bear-wow.webp', move: 'hop' }] },
  { id: 'icecream', route: 'ice-cream-shop', line: 'call_icecream', wish: 'cone', face: 'guest' },
  { id: 'boat', route: 'riverlight', line: 'call_boat', wish: A + 'riverlight/door.webp', face: [{ who: 'chellar', art: A + 'riverlight/cat-sit.webp', move: 'sway' }] },
  { id: 'birthday', route: 'story-room', params: { story: 'birthday' }, line: 'story_party_who', wish: A + 'next/stories/cake.webp', face: [{ who: 'bear', art: A + 'next/stories/bear-self.webp', move: 'hop' }] },
].map(Object.freeze));
export const partOf = params => params?.story || params?.act || '';
/** Is this what that room was opened for? Being chased is not drawing Bear a way, though both are in the drawing room. */
const isFor = (c, route, part) => c.route === route && (c.params ? partOf(c.params) === part : !CALLS.some(o => o !== c && o.route === route && o.params && partOf(o.params) === part)), alone = c => !CALLS.some(o => o !== c && o.route === c.route);
const byId = new Map(CALLS.map(c => [c.id, c]));
/** So often may she come home to the same thing and not want it. */
export const PASSES = 3, LONG_PLAY = 25;
const passes = id => id === 'shop' ? 2 : PASSES;

const DAY = /^\d{4}-\d{2}-\d{2}$/, day = v => (DAY.test(v) ? v : ''), time = v => (Number.isFinite(v) && v > 0 ? v : 0);
const times = (raw, ok) => Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? raw : {}).filter(([k, v]) => ok(k) && time(v)));
export function cleanCalls(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, now = s.now && typeof s.now.id === 'string' && day(s.now.day) ? { id: s.now.id.slice(0, 24), day: s.now.day, seen: Math.max(1, Math.min(99, s.now.seen | 0)) } : null;
  const turn = [0, 1, 2].includes(s.turn) ? s.turn : null;
  return { v: 1, now, turn, at: times(s.at, k => byId.has(k)), went: times(s.went, k => /^[a-z-]{2,24}$/.test(k)), tired: { day: day(s.tired?.day), ids: (Array.isArray(s.tired?.ids) ? s.tired.ids : []).filter(k => typeof k === 'string').slice(-24) }, joke: { at: time(s.joke?.at), times: Math.max(0, Math.min(1e6, s.joke?.times | 0)) } };
}

const going = p => !p.held && (p.visits > 0 || Object.keys(p.made || {}).length > 0);
/**
 * Pure. What is worth doing now, as { id, kind: 'place' | 'face' | 'party' | 'moon', call, face, party }.
 *   first      no sales yet: keep the shop ahead of an unstarted party
 *   parties    those that could stand on the page: { id, made, held, season }
 *   minutes    how long she has been playing
 *   guest      today's customer has only just come out with her bag, and stands where a caller would
 *   open       is this room in the game and switched on
 *   free       is this somebody not standing about already
 *   patient, iceGuest, buyer  who is really next at the doctor's, the ice cream counter and the toy machine: { who, art }
 */
export function choose({ state = cleanCalls(null), first = false, parties = [], minutes = 0, guest = false, today = '', open = () => true, free = () => true, patient = null, iceGuest = null, buyer = null } = {}) {
  const shop = { id: 'shop', kind: 'place', call: byId.get('shop') };
  const tired = new Set(state.tired.day === today ? state.tired.ids : []), party = p => ({ id: 'party:' + p.id, kind: 'party', party: p.id, call: byId.get('party') });
  if (state.now?.day === today && state.now.seen >= passes(state.now.id)) tired.add(state.now.id);
  const up = parties.filter(p => !p.held && !tired.has('party:' + p.id)), ready = up.find(isReady), begun = up.find(going) || up.find(p => p.season);
  if (ready) return party(ready);
  if (minutes >= LONG_PLAY && !tired.has('moon')) return { id: 'moon', kind: 'moon' };
  const face = call => {
    if (typeof call.face === 'string') { const one = { patient, guest: iceGuest, buyer }[call.face]; return one && free(one.who) ? { move: 'sigh', ...one } : null; }
    return call.face?.find(f => free(f.who)) || null;
  };
  const make = call => {
    if (!call.route || tired.has(call.id) || !isPreviewRouteEnabled(call.route) || !open(call.route)) return null;
    if (call.params?.story && !SHOWN.includes(call.params.story)) return null;
    if (call.id === 'party') return up[0] ? party(up[0]) : null;
    if (call.place) return { id: call.id, kind: 'place', call };
    const f = guest ? null : face(call); return f ? { id: call.id, kind: 'face', call, face: f } : null;
  };
  // One opening in three, regardless of time away. A save from before the
  // kitten has no turn yet, even if she was here earlier today.
  const due = state.turn == null || (state.turn === 0 && state.tired.day !== today);
  if (due || (state.now?.id === 'kitten' && state.now.day === today)) {
    const kitten = make(byId.get('kitten'));
    if (kitten) {
      if (!state.at.kitten) kitten.face = { ...kitten.face, art: A + 'next/clinic/kitten-nibble.webp' };
      return kitten;
    }
  }
  if (first && state.tired.day !== today && !parties.some(going)) return shop;
  if (begun) return party(begun);
  if (state.now?.day !== today && state.tired.day !== today && open('corner-shop')) return shop;
  // Still the same one, until she has gone there or let it be.
  const same = state.now?.day === today && make(byId.get(state.now.id.split(':')[0]) || {}); if (same && same.id === state.now.id) return same;
  // A story of its own comes round sooner than a room she was in: each has its own history.
  // And her two big laughs come round twice as soon as the rest: the time since the last one counts double.
  const newest = Math.max(0, ...Object.values(state.at), ...Object.values(state.went)), since = c => Math.max(state.at[c.id] || 0, c.params ? (state.went[c.route] || 0) - 864e5 : alone(c) ? state.went[c.route] || 0 : 0), last = c => { const at = since(c); return at > 0 && c.laugh ? Math.max(1, newest - (newest - at) * 2) : at; }, lately = Object.entries(state.went).sort((a, b) => b[1] - a[1])[0]?.[0];
  const row = CALLS.map((c, i) => ({ c, i, last: last(c) })).sort((a, b) => (a.c.route === lately) - (b.c.route === lately) || a.last - b.last || a.i - b.i);
  for (const { c } of row) {
    if (c.id === 'kitten') continue; // between calls she stays on the green
    const it = make(c); if (it) return it;
  }
  return shop;
}
/** Pure. She has come home and this is what stands in the light. */
export function shown(state, it, today, now = Date.now()) {
  const s = cleanCalls(state);
  if (s.turn == null || s.tired.day !== today) s.turn = ((s.turn ?? 0) + 1) % 3;
  if (s.tired.day !== today) s.tired = { day: today, ids: [] };
  if (s.now && s.now.id !== it.id && s.now.day === today && s.now.seen >= passes(s.now.id)) { s.tired.ids.push(s.now.id); const id = s.now.id.split(':')[0]; if (byId.has(id)) s.at[id] = now; }
  s.now = { id: it.id, day: today, seen: s.now?.id === it.id && s.now.day === today ? s.now.seen + 1 : 1 }; return s;
}
/** Pure. She has gone into a room, called or not. `part`: the story in it, or the act. */
export function gone(state, route, part = '', now = Date.now()) {
  const s = cleanCalls(state), id = s.now?.id.split(':')[0], call = byId.get(id); s.went[route] = now;
  for (const c of CALLS) if (isFor(c, route, part)) s.at[c.id] = now;
  if (call?.route === route || s.now?.id === 'moon' && ['day-book', 'moonpath'].includes(route)) s.now = null; return s;
}

let writing = Promise.resolve();
export async function loadCalls(io = db) { try { await writing; return cleanCalls(await io.get('kv', CALLS_SAVE)); } catch { return cleanCalls(null); } }
/** One change after the other, so two of them never lose each other's work. */
export function changeCalls(change, io = db) {
  writing = writing.then(async () => { const next = change(cleanCalls(await io.get('kv', CALLS_SAVE).catch(() => null))); await io.put('kv', CALLS_SAVE, next); return next; }).catch(e => { console.info('[calls] save skipped', e?.name); return null; });
  return writing;
}

/** Who is really next at the doctor's, the ice cream counter and the toy machine: the same one she will find there.
 * A new line at the doctor's is made here if nobody is in it, and kept, so it is still true inside. */
export async function whoIsNext({ winter = false, open = isPreviewRouteEnabled } = {}) {
  const patient = async () => {
    const { restoredClinic, lineUp, FRIENDS, CAUSES } = await import('./clinic/plan.js'), save = restoredClinic(await db.get('kv', 'next:clinic:v1')), before = JSON.stringify(save.now), one = lineUp(save);
    if (JSON.stringify(save.now) !== before) await db.put('kv', 'next:clinic:v1', save);
    return { who: one.id, art: FRIENDS[one.id].signs[CAUSES[one.cause].sign], move: 'shiver' };
  };
  const iceGuest = async () => { const m = await import('../data/ice-cream-shop.js'), save = await db.get('kv', m.SHOP_KEY), who = m.guestFor(Math.max(0, save?.served | 0), winter); return { who, art: m.guestArt(who, 'tasting'), move: 'sway' }; };
  const quiet = work => work().catch(e => { console.info('[calls] nobody there', e?.name); return null; });
  const buyer = async () => { const [{ loadTill }, t] = await Promise.all([import('./till/book.js'), import('./till/toys.js')]), s = await loadTill(), who = s.now?.who || t.customerFor(s.served); return { who, art: t.happyArt(who), move: 'hop' }; };
  // An absent door must not start a visit (the clinic can write a waiting patient).
  const [a, b, c] = await Promise.all([
    open('clinic') ? quiet(patient) : null,
    open('ice-cream-shop') ? quiet(iceGuest) : null,
    open('toy-till') ? quiet(buyer) : null,
  ]);
  return { patient: a, iceGuest: b, buyer: c };
}
