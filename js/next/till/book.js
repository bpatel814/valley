// Rayna's pretend till: what it adds up and what it keeps. Pure apart from load and save.
// Made for her own toys on the floor beside the iPad: anything that touches the glass eye
// rings, the lit key says how much each thing costs, and nothing here can be wrong.
import db from '../../state/db.js';
import { cleanMarks } from '../shop/save.js';

export const TILL_SAVE = 'next:till:v1';
export const PRICES = Object.freeze([1, 2, 3, 4, 5, 10]);
export const COINS = Object.freeze([1, 5, 10]);
export const TOYS = Object.freeze(['bear', 'kitty', 'spider', 'ball', 'car', 'duck', 'doll', 'dino', 'blocks', 'cup', 'book', 'plane', 'elephant', 'phone', 'crown']);
export const MAX_TOTAL = 50, MAX_DRAWN = 8, MAX_RECEIPTS = 12, BELT = 4;
const whole = (v, a, b) => Math.max(a, Math.min(b, Math.floor(Number(v)) || a));
export const toyArt = id => ['bear', 'kitty', 'spider'].includes(id) ? `assets/art/final/next/shop/${id}-caught.webp` : `assets/art/final/next/till/toy-${id}.webp`;
export const isToy = (id, drawn = []) => TOYS.includes(id) || drawn.some(d => d.id === id);

export const totalOf = items => items.reduce((n, i) => n + i.price, 0);
/** One more thing on the receipt, or null when the till is full and it is time to pay. */
export function ringUp(items, price, toy = '') { return totalOf(items) + price > MAX_TOTAL ? null : [...items, { toy, price }]; }
/** A coin goes in. Whatever is too much comes straight back out as change. */
export function payIn(due, paid, coin) { const now = paid + coin; return { paid: Math.min(due, now), change: Math.max(0, now - due), done: now >= due }; }
/** Change in the fewest coins, big ones first. */
export function changeCoins(n) { const out = []; for (const c of [10, 5, 1]) while (n >= c) { out.push(c); n -= c; } return out; }
/** The next toys along the belt: hers first now and then, never two the same in view. */
export function nextToys(drawn = [], seen = [], rnd = Math.random, count = BELT) {
  const all = [...drawn.map(d => d.id), ...TOYS], fresh = all.filter(t => !seen.includes(t)), from = fresh.length >= count ? fresh : all, out = [];
  const pool = [...from]; while (out.length < count && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length) % pool.length, 1)[0]);
  if (drawn.length && !out.some(t => drawn.some(d => d.id === t)) && rnd() < .5) out[0] = drawn[Math.floor(rnd() * drawn.length) % drawn.length].id;
  return out;
}

export function restoredTill(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const drawn = (Array.isArray(s.drawn) ? s.drawn : []).filter(d => typeof d?.id === 'string' && /^mine-\d+$/.test(d.id)).map(d => ({ id: d.id, marks: cleanMarks(d.marks, 1800) })).filter(d => d.marks.length).slice(-MAX_DRAWN);
  const items = list => { let out = []; for (const i of Array.isArray(list) ? list : []) { const next = ringUp(out, PRICES.includes(i?.price) ? i.price : 1, isToy(i?.toy, drawn) ? i.toy : ''); if (next) out = next; } return out; };
  const now = items(s.items), due = totalOf(now);
  return {
    v: 1, price: PRICES.includes(s.price) ? s.price : 1, items: now, phase: s.phase === 'pay' && due > 0 ? 'pay' : 'ring', paid: s.phase === 'pay' ? whole(s.paid, 0, Math.max(0, due - 1)) : 0, drawn,
    belt: (Array.isArray(s.belt) ? s.belt : []).filter(t => t === null || isToy(t, drawn)).slice(0, BELT), made: whole(s.made, 0, 1e6),
    receipts: (Array.isArray(s.receipts) ? s.receipts : []).map(r => ({ items: items(r?.items), at: Number(r?.at) || 0 })).filter(r => r.items.length).slice(-MAX_RECEIPTS),
  };
}
export async function loadTill() { try { return restoredTill(await db.get('kv', TILL_SAVE)); } catch { return restoredTill(null); } }
let writing = Promise.resolve();
export function saveTill(state) { const copy = JSON.parse(JSON.stringify(state)); writing = writing.then(() => db.put('kv', TILL_SAVE, copy)).catch(e => console.info('[till] save skipped', e?.name)); return writing; }
