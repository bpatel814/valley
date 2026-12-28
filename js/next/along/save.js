// save.js - how far her drawing hand has come, what is on the page, and what she has made.
//
// One level for her, not one for each picture: a new picture opens where her hand already
// is. Balk's rule stays (Dec 10: "she should at least like do multiple"): two finishes on
// her own to climb, any two on the roads, on two different days from the dots up. Two
// helped finishes in a row on blank paper step back one.
import { ticketFor } from './tickets.js';
import db from '../../state/db.js';
import { today } from '../../state/session.js';
import { loadDrawingLadder } from '../../state/drawing-ladder.js';
import { loadDraw } from '../draw/save.js';
import { PICTURES, pictureById } from './pictures.js';

export const ALONG_SAVE = 'next:draw-along:v1';
/** road, thin line, dots, the picture beside a blank page, and from memory. */
export const LEVELS = Object.freeze(['road', 'line', 'dots', 'beside', 'memory']);
export const ROAD = 0, LINE = 1, DOTS = 2, BESIDE = 3, MEMORY = 4;
/** The coach's guide for each: the last two are both blank paper. */
export const stageOf = level => [0, 1, 2, 4, 4][Math.max(0, Math.min(MEMORY, level | 0))];
const KEEP = 4, MOST_ASIDE = 24, MADE_POINTS = 700, DAY = /^\d{4}-\d{2}-\d{2}$/, COLOR = /^#[0-9a-f]{6}$/i;
const whole = (n, max = 1e6) => Math.max(0, Math.min(max, Number(n) | 0));

/** Pure. One finish: what her level is now, and what that finish did to it. */
export function climb(hand, { level, helped = false, at = Date.now(), day = today(at) } = {}) {
  const now = { level: whole(hand?.level, MEMORY), cleans: (hand?.cleans || []).filter(d => DAY.test(d)).slice(-4), helped: whole(hand?.helped, 1) };
  if (level < now.level) return { hand: now, climbed: false, back: false };       // an easier page says nothing about this one
  if (helped) {
    if (now.level < BESIDE) return { hand: { ...now, helped: 0 }, climbed: false, back: false };
    if (now.helped) return { hand: { level: now.level - 1, cleans: [], helped: 0 }, climbed: false, back: true };
    return { hand: { ...now, helped: 1 }, climbed: false, back: false };
  }
  const cleans = [...now.cleans, day].slice(-4), ready = now.level <= LINE ? cleans.length >= 2 : new Set(cleans).size >= 2;
  if (ready && now.level < MEMORY) return { hand: { level: now.level + 1, cleans: [], helped: 0 }, climbed: true, back: false };
  return { hand: { ...now, cleans, helped: 0 }, climbed: false, back: false };
}

/** Where to begin for a child who drew in the old Valley. Dots at most: one good candy cane
 * had put her on blank paper there, and it was too soon. */
export function levelFromOld(ladder) {
  const rungs = Object.values(ladder?.subjects || {}).map(s => s.rung);
  return rungs.filter(r => r >= 1).length >= 2 ? DOTS : rungs.some(r => r >= 1) ? LINE : ROAD;
}

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function thin(points, apart) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) if (far(out.at(-1), points[i]) >= apart) out.push(points[i]);
  if (points.length > 1) out.push(points.at(-1));
  return out;
}
/** Her lines on a 0..100 page: { c, f, p: [[x, y]] }. Every line is kept; long pages only
 * get fewer points inside each line. */
export function cleanInk(value, budget = MADE_POINTS) {
  const lines = (Array.isArray(value) ? value : []).map(line => ({
    c: COLOR.test(line?.c) ? line.c : '#4a3b34', ...(line?.f ? { f: 1 } : {}),
    p: (Array.isArray(line?.p) ? line.p : []).filter(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])).map(q => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]),
  })).filter(line => line.p.length);
  const count = list => list.reduce((n, l) => n + l.p.length, 0);
  let out = lines;
  for (const apart of [1.2, 2, 3, 4.5, 7]) { if (count(out) <= budget) break; out = lines.map(l => ({ ...l, p: thin(l.p, apart) })); }
  return out;
}
const cleanMade = m => ({ at: Number(m?.at) || 0, level: whole(m?.level, MEMORY), how: ['alone', 'mended', 'helped'].includes(m?.how) ? m.how : 'helped', ...(m?.shared ? { shared: true } : {}), ...(m?.flip ? { flip: 1 } : {}), ...(m?.e ? { e: 1 } : {}), ink: cleanInk(m?.ink) });

/** A page she is still at. `for`: who asked her for it, when somebody did. */
function sheetOf(n) {
  if (!n || !pictureById(n.id) || !n.sheet || typeof n.sheet !== 'object') return null;
  const page = { id: n.id, level: whole(n.level, MEMORY), pen: whole(n.pen, 5), sheet: n.sheet, drawn: n.drawn === true };
  if (ticketFor(n.ticket, n.id)) page.ticket = n.ticket;
  if (n.together === true) {
    page.together = true; page.other = !!n.other;
    page.pair = (Array.isArray(n.pair) ? n.pair : []).slice(0, 2).map(i => whole(i, 5));
    if (Array.isArray(n.handed)) page.handed = n.handed.filter(a =>
      Array.isArray(a) && a.length === 2 && Number.isSafeInteger(a[0]) && a[0] > 0 && (a[1] === 0 || a[1] === 1)).slice(-256);
  }
  if (n.shared) page.shared = true;
  if (Number(n.counted) > 0 && Number.isFinite(Number(n.counted))) {
    page.counted = Number(n.counted);
    if (typeof n.hung === 'string') page.hung = n.hung.slice(0, 200);
    if (page.hung && n.revised === true) page.revised = true;
  }
  if (typeof n.for === 'string') page.for = n.for.slice(0, 24);
  return page;
}
/**
 * Pure. Which page is on the clipboard when she comes in, and what waits for her.
 *  - asked for something (`id`): that opens. Its own half-done page if there is one. Whatever else
 *    she was at is set aside with every line on it, never written over;
 *  - by herself: what she left half done, the newest first.
 * A clean sheet for somebody (`from`) is only ever the one she began for them.
 */
export function comeTo(state, { id = '', from = '', back = false } = {}) {
  const now = state.now || null, pile = [...(state.aside || [])], asked = pictureById(id) ? id : '';
  if (!asked || back && now) return { id: (now || pile.at(-1))?.id || '', resume: now || pile.pop() || null, aside: pile };
  const mine = sheet => sheet?.id === asked && (asked !== 'own' || !from || sheet.for === from);
  if (mine(now)) return { id: asked, resume: now, aside: pile };
  const at = pile.findLastIndex ? pile.findLastIndex(mine) : pile.map(mine).lastIndexOf(true), resume = at >= 0 ? pile.splice(at, 1)[0] : null;
  if (now) pile.push(now);
  return { id: asked, resume, aside: pile.slice(-MOST_ASIDE) };
}
export function restoredAlong(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const made = {};
  for (const [id, list] of Object.entries(s.made || {})) {
    if (!pictureById(id) || !Array.isArray(list)) continue;
    const rows = list.map(cleanMade).filter(m => m.ink.length).sort((a, b) => a.at - b.at);
    // The first one ever stays beside the newest few: that is how anyone sees her grow.
    if (rows.length) made[id] = rows.length > KEEP ? [rows[0], ...rows.slice(1 - KEEP)] : rows;
  }
  const now = sheetOf(s.now), aside = (Array.isArray(s.aside) ? s.aside : []).map(sheetOf).filter(Boolean).slice(-MOST_ASIDE);
  return { v: 1, level: whole(s.level, MEMORY), cleans: (Array.isArray(s.cleans) ? s.cleans : []).filter(d => DAY.test(d)).slice(-4), helped: whole(s.helped, 1), seeded: s.seeded === true,
    count: whole(s.count), recent: (Array.isArray(s.recent) ? s.recent : []).filter(pictureById).slice(-8), at: Number(s.at) || 0, made, now, ...(aside.length ? { aside } : {}) };
}

export async function loadAlong({ io = db } = {}) {
  let state; try { state = restoredAlong(await io.get('kv', ALONG_SAVE)); } catch { state = restoredAlong(null); }
  if (!state.seeded) { try { state.level = Math.max(state.level, levelFromOld(await loadDrawingLadder({ io }))); } catch { /* the road is a fine start */ } state.seeded = true; }
  return state;
}
let tail = Promise.resolve();
export function saveAlong(state, { io = db } = {}) {
  const copy = JSON.parse(JSON.stringify({ ...state, at: Date.now() }));
  return (tail = tail.then(() => io.put('kv', ALONG_SAVE, copy)).catch(error => console.info('[along] save', error?.name)));
}
export const flushAlong = () => tail;

/** Who comes next: something she has not drawn lately, and not two of a kind in a row. */
export function nextPictures(state, { not = null, count = 2 } = {}) {
  const recent = [...(state.recent || [])], act = pictureById(not || recent.at(-1))?.act;
  const age = p => { const i = recent.lastIndexOf(p.id); return i < 0 ? -1 : i; };
  return PICTURES.filter(p => p.id !== not).map((p, order) => ({ p, score: (age(p) < 0 ? 0 : 20 + age(p) * 3) + (p.act === act ? 10 : 0) + order * 0.1 }))
    .sort((a, b) => a.score - b.score).slice(0, count).map(e => e.p);
}
/** The two wishes after a finished picture. One she had begun and left for somebody's sake goes first. */
export function wishesAfter(state, not = null) {
  const half = [...(state.aside || [])].reverse().find(page => page.id !== 'own' && page.id !== not), rest = nextPictures(state, { not, count: 3 });
  return [...(half ? [pictureById(half.id)] : []), ...rest.filter(pic => pic.id !== half?.id)].slice(0, 2);
}

/** Behind the clipboard at home: the drawing room with something half done, else this one.
 * The rooms hand her on to one another themselves (js/next/draw/onward.js). */
export async function nextDrawRoom() {
  const [along, way] = await Promise.all([loadAlong().catch(() => null), loadDraw().catch(() => null)]);
  if ([along?.now, ...(along?.aside || [])].some(page => page?.sheet?.strokes?.length)) return 'draw-along';
  if (way?.now?.lines?.length) return 'draw-room';
  return 'draw-along';
}
