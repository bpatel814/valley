// The cookie mystery, saved. One new kv key; the older cat rooms keep their own.
import db from '../../state/db.js';
import { cleanMarks } from '../shop/save.js';
import { IDS, PLAN_IDS, COOKIES, nestOf, crumbsOn, thieves } from './plan.js';

export const CAT_SAVE = 'next:cat-mystery:v1';
export const MAX_CAUGHT = 12, FOOT_POINTS = 3000, FRAME_POINTS = 1200;
export const PHASES = ['paint', 'ready', 'look', 'tickle', 'joke'];
const ids = (v, max = 5) => (Array.isArray(v) ? v : []).filter((id, i, a) => IDS.includes(id) && a.indexOf(id) === i).slice(0, max);
const id = v => IDS.includes(v) ? v : null;
const count = v => Number.isFinite(+v) ? Math.max(0, Math.floor(+v)) : 0;

export function cleanCase(c) {
  if (!c || typeof c !== 'object') return null;
  const cast = ids(c.cast); if (cast.length < 2 || !cast.includes('chellar') || !cast.includes(c.thief)) return null;
  const second = c.second !== c.thief && cast.includes(c.second) ? c.second : null, trick = second || c.thief === 'chellar' ? 'plain' : c.trick === 'door' && c.thief === 'daddy' ? 'door' : c.trick === 'hide' ? 'hide' : 'plain';
  return { n: count(c.n), cast, thief: c.thief, second, trick, kind: ['plain', 'cat', 'hide', 'rayna', 'pair', 'door'].includes(c.kind) ? c.kind : 'plain', plan: PLAN_IDS.includes(c.plan) ? c.plan : 'milk',
    pots: c.pots === 'one' ? 'one' : 'all', paint: ids(c.paint).filter(id => cast.includes(id)), cookies: COOKIES };
}
export function restoredCat(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, feet = {};
  for (const id of IDS) { const m = cleanMarks(s.feet?.[id], FOOT_POINTS); if (m.length) feet[id] = m; }
  const c = cleanCase(s.now?.case);
  const now = c && PHASES.includes(s.now.phase) ? { case: c, phase: s.now.phase, painted: ids(s.now.painted), tested: ids(s.now.tested), eaten: Math.min(COOKIES - 1, count(s.now.eaten)), planSeen: s.now.planSeen === true, found: ids(s.now.found).filter(id => id === c.thief || id === c.second), hit: id(s.now.hit) } : null;
  if (now) {
    // An interrupted pair must always have a thief left to find.
    const left = thieves(c).filter(x => !now.found.includes(x));
    if (!left.length) now.found = [];
    if (['tickle', 'joke'].includes(now.phase) && !left.includes(now.hit)) now.hit = left[0] || c.thief;
    if (now.phase === 'look' && s.now.nest && !now.found.length && !now.planSeen) {
      now.nest = nestOf(c, s.now.nest).clue;
    }
    if (now.phase === 'tickle' && Array.isArray(s.now.brushed)) {
      const spots = crumbsOn(c, now.hit);
      now.brushed = spots.map((_, i) => i).filter(i => s.now.brushed.includes(i)).slice(0, spots.length - 1);
    }
  }
  return {
    v: 1, solved: count(s.solved), first: count(s.first), feet,
    caught: (Array.isArray(s.caught) ? s.caught : []).filter(x => IDS.includes(x?.who)).slice(-MAX_CAUGHT).map(x => ({ who: x.who, marks: cleanMarks(x.marks, FRAME_POINTS), at: Number(x.at) || 0, joke: x.joke === 'jokeb-' + x.who ? x.joke : 'joke-' + x.who })),
    casts: (Array.isArray(s.casts) ? s.casts : []).map(x => ids(x)).filter(x => x.length).slice(-4),
    plans: (Array.isArray(s.plans) ? s.plans : []).filter(p => PLAN_IDS.includes(p)).slice(-4),
    kinds: (Array.isArray(s.kinds) ? s.kinds : []).filter(k => typeof k === 'string').slice(-4), now,
  };
}
export async function loadCat() { try { return restoredCat(await db.get('kv', CAT_SAVE)); } catch { return restoredCat(null); } }
let writing = Promise.resolve();
export function saveCat(state) {
  const copy = JSON.parse(JSON.stringify(state));
  writing = writing.then(() => db.put('kv', CAT_SAVE, copy)).catch(e => console.info('[cat] save skipped', e?.name));
  return writing;
}
