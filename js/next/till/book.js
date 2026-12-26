// What the toy machine keeps. Pure apart from load and save.
// This room has been a big till, and then a machine that asked what a toy was like. What she made
// then stays: drawn toys and tinted twins (`is`) walk in the parade, old receipts are only kept.
import db from '../../state/db.js';
import { cleanMarks } from '../shop/save.js';
import { WISHES, PAYING, TAGS, SHELF, CUSTOMERS, DEMO, DEAREST } from './toys.js';
import { TRAITS, PLAIN_TOY } from './twin.js';
import { MOVES, MAX_EYES } from './drawn.js';

export const TILL_SAVE = 'next:till:v1';
export const MAX_TOYS = 60;
export const STEPS = Object.freeze(['draw', 'eyes', 'go']);
const whole = (v, a, b) => Math.max(a, Math.min(b, Math.floor(Number(v)) || a));
export const cleanIs = is => Object.fromEntries(Object.keys(TRAITS).map(t => [t, TRAITS[t].includes(is?.[t]) ? is[t] : PLAIN_TOY[t]]));
const cleanEyes = e => (Array.isArray(e) ? e : []).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(p => [whole(p[0], 0, 1000), whole(p[1], 0, 1000)]).slice(0, MAX_EYES);
const cleanWish = w => { const key = JSON.stringify(w); return WISHES.find(x => JSON.stringify(x) === key) || WISHES[0]; };
const half = n => (n.marks.length ? n : { ...n, step: 'draw', eyes: [] });

export function restoredTill(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, list = v => (Array.isArray(v) ? v : []), seen = new Set(), now3 = s.v === 3;
  const toys = list(s.toys).filter(t => typeof t?.id === 'string' && /^toy-\d+$/.test(t.id) && !seen.has(t.id) && seen.add(t.id)).map(t => {
    const base = { id: t.id, marks: cleanMarks(t.marks, 1800), at: Number(t.at) || 0 };
    return t.is ? { ...base, is: cleanIs(t.is) } : { ...base, eyes: cleanEyes(t.eyes), on: MOVES.includes(t.on) ? t.on : 'feet', price: whole(t.price, 0, DEAREST) };
  }).filter(t => t.is || t.marks.length).slice(-MAX_TOYS);
  const drawn = list(s.drawn).filter(d => typeof d?.id === 'string' && /^mine-\d+$/.test(d.id)).map(d => ({ id: d.id, marks: cleanMarks(d.marks, 1800) })).filter(d => d.marks.length), n = s.now;
  return {
    v: 3, toys, drawn, receipts: list(s.receipts).slice(-12),
    mine: now3 ? whole(s.mine, 0, 1e6) : 0,        // her own toys so far
    served: now3 ? whole(s.served, 0, 1e6) : 0,    // who comes next
    since: now3 ? whole(s.since, 0, 99) : 0,       // new ones since somebody came for an old one
    row: now3 ? Math.min(toys.length, whole(s.row, 0, SHELF)) : 0, // how many stand on the shelf
    pay: whole(s.pay, 0, PAYING.length - 1), tags: whole(s.tags, 0, TAGS.length - 1), lastPick: typeof s.lastPick === 'string' ? s.lastPick : null,
    // A toy that is half made is picked up where she left it.
    now: now3 && n && STEPS.includes(n.step) ? half({ demo: !!n.demo, who: n.demo ? DEMO.who : CUSTOMERS.includes(n.who) ? n.who : CUSTOMERS[0], wish: cleanWish(n.wish).map(p => [...p]), step: n.step, marks: cleanMarks(n.marks, 4000), eyes: cleanEyes(n.eyes) }) : null,
  };
}
export async function loadTill() { try { return restoredTill(await db.get('kv', TILL_SAVE)); } catch { return restoredTill(null); } }
let writing = Promise.resolve();
export function saveTill(state) { const copy = JSON.parse(JSON.stringify(state)); writing = writing.then(() => db.put('kv', TILL_SAVE, copy)).catch(e => console.info('[toys] save skipped', e?.name)); return writing; }

/** A toy in front of the machine. */
export function startToy(s, { demo = false, who, wish = [] }) { s.now = { demo, who, wish: wish.map(p => [...p]), step: 'draw', marks: [], eyes: [] }; return s.now; }
/** It is hers the moment she has said how it goes, before it dances or anybody pays. */
export function finishToy(s, on, at = Date.now()) {
  const n = s.now; if (!n) return null; const id = 'toy-' + (1 + Math.max(0, ...s.toys.map(t => Number(t.id.slice(4))))), toy = { id, marks: cleanMarks(n.marks, 1800), eyes: cleanEyes(n.eyes), on, price: 0, at };
  s.toys = [...s.toys, toy].slice(-MAX_TOYS); s.row = Math.min(SHELF, s.row + 1); s.since++; s.served++; if (!n.demo) s.mine++; s.now = null; return toy;
}
