// save.js - the caterpillar's day so far, and the butterflies she has made. Her own lines
// are kept for every stretch: at the end he flies home over all of them.
import db from '../../state/db.js';
import { climb } from '../along/save.js';
import { LEGS, dayOf } from './paths.js';

export const CRAWL_SAVE = 'next:caterpillar:v1';
/** How much of the way is shown: a road, a line, dots, only the leaves. She starts on the line. */
export const ROAD = 0, LINE = 1, DOTS = 2, LEAVES = 3;
const FLOCK = 8, LINES = 40, POINTS = 420, DAY = /^\d{4}-\d{2}-\d{2}$/;
const whole = (n, max) => Math.max(0, Math.min(max, Number(n) | 0));
const cleanLine = p => (Array.isArray(p) ? p : []).filter(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])).slice(0, POINTS).map(q => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]);
const cleanLines = list => (Array.isArray(list) ? list : []).map(cleanLine).filter(p => p.length).slice(0, LINES);

export function restoredCrawl(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, leg = whole(s.leg, LEGS.length);
  const ink = LEGS.map((_l, i) => cleanLines(s.ink?.[i])), max = leg < LEGS.length ? dayOf(whole(s.count, 1e6))[leg].points.length - 1 : 0;
  const at = whole(s.at, max), spot = at && Array.isArray(s.spot) && s.spot.every(Number.isFinite) && s.spot.length === 2 ? [s.spot[0], s.spot[1]] : null;
  return { v: 1, level: whole(s.level ?? LINE, LEAVES), cleans: (Array.isArray(s.cleans) ? s.cleans : []).filter(d => DAY.test(d)).slice(-4), helped: whole(s.helped, 1),
    // A stretch counts as walked only with her line on it.
    leg, at: spot ? at : 0, spot, ink, own: LEGS.map((_l, i) => cleanLines(s.own?.[i])),
    // Stretches she drew in one go, without a lift. Those lines are rainbows, on his wings too, and their flower is a big one.
    whole: LEGS.map((_l, i) => (i < leg && s.whole?.[i] ? 1 : 0)),
    // Lines on this stretch that he has not come to yet.
    wait: cleanLines(s.wait).slice(0, 12),
    // How many leaves he ate on each finished stretch. On her own way that is up to her.
    // His wings are on the shelf from the last stretch on; `hatched` says which until he has flown.
    hatched: Number(s.hatched) || 0,
    ate: LEGS.map((_l, i) => whole(s.ate?.[i] ?? 3, 3)), count: whole(s.count, 1e6), at0: Number(s.at0) || 0,
    flock: (Array.isArray(s.flock) ? s.flock : []).map(b => ({ at: Number(b?.at) || 0, c: whole(b?.c, 5), level: whole(b?.level, LEAVES), bow: whole(b?.bow, 1), ink: cleanLines(b?.ink) })).filter(b => b.ink.length).slice(-FLOCK) };
}
/** One stretch walked. Same rule as every other page of hers: two on her own to climb. */
export function walked(save, { helped, at = Date.now(), day }) {
  const from = save.level, step = climb(save, { level: from, helped, at, ...(day ? { day } : {}) });
  // Nothing here is blank paper, so an awkward day never takes anything away.
  Object.assign(save, step.hand, { level: Math.max(from, Math.min(LEAVES, step.hand.level)) }); return save;
}
/** He has flown. Her loops stay on his wings, or whichever of her lines she picked; a new one hatches. */
/** All six stretches are walked: that was her part. He is hers now, whatever she stays to see. */
export function hatches(save, at = Date.now()) { save.hatched = at; return wings(save, at, null); }
function wings(save, at, pick) {
  const i = pick ?? LEGS.findIndex(l => l.id === 'loops');
  save.flock = [...save.flock.filter(b => b.at !== at), { at, c: save.count % 6, level: save.level, bow: save.whole[i] ? 1 : 0, ink: save.ink[i].length ? save.ink[i] : save.ink.flat().slice(0, 4) }].filter(b => b.ink.length).slice(-FLOCK); return save;
}
export function flown(save, at = Date.now(), pick = null) {
  wings(save, save.hatched || at, pick); save.hatched = 0;
  save.count++; save.leg = 0; save.at = 0; save.spot = null; save.wait = []; save.ink = LEGS.map(() => []); save.own = LEGS.map(() => []); save.whole = LEGS.map(() => 0); save.ate = LEGS.map(() => 3); return save;
}
export async function loadCrawl({ io = db } = {}) { try { return restoredCrawl(await io.get('kv', CRAWL_SAVE)); } catch { return restoredCrawl(null); } }
let tail = Promise.resolve();
export function saveCrawl(state, { io = db } = {}) {
  const copy = JSON.parse(JSON.stringify({ ...state, at0: Date.now() }));
  return (tail = tail.then(() => io.put('kv', CRAWL_SAVE, copy)).catch(error => console.info('[crawl] save', error?.name)));
}
export const flushCrawl = () => tail;
