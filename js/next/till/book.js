// What the toy machine keeps. Pure apart from load and save.
// Until Dec 25 this room was a big till. What she drew and rang up there stays in the save:
// her drawn toys walk in the parade, her old receipts are only kept.
import db from '../../state/db.js';
import { cleanMarks } from '../shop/save.js';
import { TRAITS, PLAIN_TOY, PICKING, SHELF, CUSTOMERS, DEMO } from './toys.js';

export const TILL_SAVE = 'next:till:v1';
export const MAX_TOYS = 60;
const whole = (v, a, b) => Math.max(a, Math.min(b, Math.floor(Number(v)) || a));
const isPair = p => Array.isArray(p) && TRAITS[p[0]]?.includes(p[1]);
export const cleanIs = is => Object.fromEntries(Object.keys(TRAITS).map(t => [t, TRAITS[t].includes(is?.[t]) ? is[t] : PLAIN_TOY[t]]));

export function restoredTill(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, list = v => (Array.isArray(v) ? v : []), seen = new Set();
  const toys = list(s.toys).filter(t => typeof t?.id === 'string' && /^toy-\d+$/.test(t.id) && t.is && !seen.has(t.id) && seen.add(t.id)).map(t => ({ id: t.id, is: cleanIs(t.is), marks: cleanMarks(t.marks, 1800), at: Number(t.at) || 0 })).slice(-MAX_TOYS);
  const drawn = list(s.drawn).filter(d => typeof d?.id === 'string' && /^mine-\d+$/.test(d.id)).map(d => ({ id: d.id, marks: cleanMarks(d.marks, 1800) })).filter(d => d.marks.length);
  const n = s.now, ask = list(n?.ask).filter((t, i, a) => TRAITS[t] && a.indexOf(t) === i);
  return {
    v: 2, toys, drawn, receipts: list(s.receipts).slice(-12),
    mine: whole(s.mine, 0, 1e6),       // twins of her own toys so far
    served: whole(s.served, 0, 1e6),   // who comes next
    since: whole(s.since, 0, 99),      // new ones since somebody wanted an old one
    row: Math.min(toys.length, whole(s.row, 0, SHELF)), // how many stand on the shelf
    picking: { level: whole(s.picking?.level, 0, PICKING.length - 1) }, lastPick: typeof s.lastPick === 'string' ? s.lastPick : null,
    // A toy that is half told is picked up where she left it.
    now: ask.length ? { demo: !!n.demo, who: n.demo ? DEMO.who : CUSTOMERS.includes(n.who) ? n.who : CUSTOMERS[0], wish: list(n.wish).filter(isPair).slice(0, 2).map(p => [p[0], p[1]]), is: cleanIs(n.is), ask, step: whole(n.step, 0, ask.length), marks: cleanMarks(n.marks, 4000) } : null,
  };
}
export async function loadTill() { try { return restoredTill(await db.get('kv', TILL_SAVE)); } catch { return restoredTill(null); } }
let writing = Promise.resolve();
export function saveTill(state) { const copy = JSON.parse(JSON.stringify(state)); writing = writing.then(() => db.put('kv', TILL_SAVE, copy)).catch(e => console.info('[toys] save skipped', e?.name)); return writing; }

/** A toy on the glass: what is known at once, and what will be asked. */
export function startToy(s, { demo = false, who, wish = [], ask }) {
  s.now = { demo, who, wish: wish.map(p => [...p]), is: { ...PLAIN_TOY, ...(demo ? { feel: DEMO.is.feel, size: DEMO.is.size } : {}), ...Object.fromEntries(wish) }, ask: [...ask], step: 0, marks: [] }; return s.now;
}
/** The twin is hers the moment it is finished, before it dances or anybody pays. */
export function finishToy(s, at = Date.now()) {
  const n = s.now; if (!n) return null; const id = 'toy-' + (1 + Math.max(0, ...s.toys.map(t => Number(t.id.slice(4))))), toy = { id, is: n.is, marks: cleanMarks(n.marks, 1800), at };
  s.toys = [...s.toys, toy].slice(-MAX_TOYS); s.row = Math.min(SHELF, s.row + 1); s.since++; s.served++; if (!n.demo) s.mine++; s.now = null; return toy;
}
