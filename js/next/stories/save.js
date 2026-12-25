// Her stories: what she made in each, the ones she is in the middle of, and how many times
// each has been told, so the next telling differs. One new key.
import db from '../../state/db.js';

export const STORY_SAVE = 'next:stories:v1';
export const TALES = Object.freeze(['birthday', 'doorway', 'glasses', 'rain', 'rocket']);
export const MAX_PAGES = 12, LINES = 60, POINTS = 1800;
const whole = (n, top = 1e6) => Math.max(0, Math.min(top, Math.floor(Number(n)) || 0)), COLOR = /^#[0-9a-f]{6}$/i, WORD = /^[a-z0-9-]{1,24}$/;
/** Lines of whole numbers. A very long one gets fewer points; none is dropped below LINES of them. */
export function cleanMarks(value) {
  let list = (Array.isArray(value) ? value : []).slice(0, LINES).map(m => ({ c: COLOR.test(m?.c) ? m.c : '#e2463f', p: (Array.isArray(m?.p) ? m.p : []).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(p => [Math.max(-6000, Math.min(6000, Math.round(p[0]))), Math.max(-6000, Math.min(6000, Math.round(p[1])))]) })).filter(m => m.p.length);
  const total = list.reduce((n, m) => n + m.p.length, 0);
  if (total > POINTS) { const every = Math.ceil(total / POINTS); list = list.map(m => ({ c: m.c, p: m.p.filter((_, i) => i % every === 0 || i === m.p.length - 1) })); }
  return list;
}
/** A story's own little state: words, numbers, yes/no, short lists of them, and marks. Nothing else is kept. */
export function cleanState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null; const out = {};
  for (const [key, v] of Object.entries(raw).slice(0, 16)) {
    if (!/^[a-z][a-zA-Z]{0,15}$/.test(key)) continue;
    if (key === 'marks') out.marks = cleanMarks(v);
    else if (typeof v === 'boolean') out[key] = v; else if (typeof v === 'number' && Number.isFinite(v)) out[key] = Math.max(-1e6, Math.min(4e12, Math.round(v))); else if (typeof v === 'string' && WORD.test(v)) out[key] = v;
    else if (Array.isArray(v)) out[key] = v.filter(x => (typeof x === 'string' && WORD.test(x)) || Number.isFinite(x)).slice(0, 24);
  }
  return out;
}
export function restoredStories(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, out = { v: 1, visits: {}, pages: {}, now: {}, last: TALES.includes(s.last) ? s.last : null };
  for (const id of TALES) {
    out.visits[id] = whole(s.visits?.[id]);
    out.pages[id] = (Array.isArray(s.pages?.[id]) ? s.pages[id] : []).slice(-MAX_PAGES).map(p => { const page = cleanState(p); return page && { ...page, at: Number(p.at) || 0 }; }).filter(Boolean);
    const now = cleanState(s.now?.[id]); if (now) out.now[id] = now;
  }
  return out;
}
export async function loadStories() { try { return restoredStories(await db.get('kv', STORY_SAVE)); } catch { return restoredStories(null); } }
let tail = Promise.resolve();
export function saveStories(state) { const copy = restoredStories(state), work = tail.then(() => db.put('kv', STORY_SAVE, copy).then(() => true, () => false)); tail = work; return work; }
