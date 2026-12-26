// Three kinds of customer only the new Valley's ice cream shop has. Pure, except load and save.
//   row      a line of ice creams with one missing: what comes next? She makes the missing one.
//   invent   "surprise me": whatever she makes is right, and it becomes her special.
//   special  a few customers later somebody asks for her special, and she has to remember it.
// The orders she copies or remembers from a picture stay exactly as they were.
import db from '../../state/db.js';

export const EXTRA_SAVE = 'next:icecream:v1';
const SCOOPS = ['vanilla', 'strawberry', 'chocolate', 'mint', 'blueberry', 'honey'];
const cone = (...scoops) => ({ base: 'cone', scoops }), cup = (...scoops) => ({ base: 'cup', scoops });
/** Rows get harder in kind, not in length: two taking turns, pairs, growing taller, cone and cup. */
const ROWS = [
  (a, b) => [cone(a), cone(b), cone(a), cone(b), cone(a)],
  (a, b) => [cone(a), cone(a), cone(b), cone(a), cone(a), cone(b)],
  (a) => [cone(a), cone(a, a), cone(a, a, a)],
  (a, b) => [cone(a), cup(b), cone(a), cup(b), cone(a), cup(b)],
  (a, b, c) => [cone(a), cone(b), cone(c), cone(a), cone(b), cone(c)],
  (a, b) => [cone(a, b), cone(b, a), cone(a, b), cone(b, a)],
];
export const ROW_STEPS = ROWS.length;
export function planRow(step = 0, turn = 0) {
  const s = Math.max(0, Math.min(ROWS.length - 1, step | 0)), n = s < 2 ? 3 : s < 4 ? 4 : 6, a = turn % n, b = (a + 1 + (turn >> 1) % (n - 2)) % n, c = [0, 1, 2, 3, 4, 5].slice(0, n).find(i => i !== a && i !== b);
  const all = ROWS[s](SCOOPS[a], SCOOPS[b], SCOOPS[c]); return { row: all.slice(0, -1), answer: all.at(-1) };
}
export function cleanExtra(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, int = (v, top) => Math.max(0, Math.min(top, Math.floor(Number(v)) || 0)), d = s.special?.dish;
  const ok = d && ['cone', 'cup'].includes(d.base) && Array.isArray(d.scoops) && d.scoops.length > 0 && d.scoops.length <= 5 && d.scoops.every(x => typeof x === 'string');
  return { v: 1, step: int(s.step, ROW_STEPS - 1), clean: int(s.clean, 9), rows: int(s.rows, 1e6), special: ok ? { dish: { base: d.base, scoops: [...d.scoops], topping: typeof d.topping === 'string' ? d.topping : '' }, at: int(s.special.at, 1e9), asked: int(s.special.asked, 99) } : null };
}
export async function loadExtra() { try { return cleanExtra(await db.get('kv', EXTRA_SAVE)); } catch { return cleanExtra(null); } }
let writing = Promise.resolve();
export function saveExtra(state) { const copy = JSON.parse(JSON.stringify(state)); writing = writing.then(() => db.put('kv', EXTRA_SAVE, copy)).catch(e => console.info('[ice cream] save skipped', e?.name)); return writing; }

/** All in a cone (or all in a cup): then the empty one stands in the row already, and she fills it there. */
export const readyBase = (order) => order?.kind === 'row' && [...order.row].every(d => d.base === order.base);
/** Which of these the next customer is, if any. Every third or so; never two of a kind running. */
export function extraOrder(served, guest, extra, { level = 1 } = {}) {
  if (!extra || served < 2 || ['santa', 'chellar'].includes(guest)) return null;
  const plain = { guest, topping: '', level, easy: false }, sp = extra.special;
  // Her special comes back two customers after she made it, and its picture stays: it is hers. Much later once more, and then she has to know it.
  if (sp && (sp.asked === 0 && served - sp.at >= 2 || sp.asked === 1 && served - sp.at >= 9)) return { ...plain, base: sp.dish.base, scoops: [...sp.dish.scoops], topping: sp.dish.topping, limit: Math.max(1, sp.dish.scoops.length), memory: sp.asked > 0, kind: 'special', recall: sp.asked > 0 && sp.dish.scoops.length <= 3 };
  if (served % 7 === 5) return { ...plain, base: 'cone', scoops: ['vanilla'], limit: 5, memory: false, kind: 'invent' };
  if (served % 7 === 2 || served % 7 === 0) { const { row, answer } = planRow(extra.step, extra.rows + 2); return { ...plain, base: answer.base, scoops: [...answer.scoops], limit: answer.scoops.length, memory: false, kind: 'row', row }; }
  return null;
}
/** The row to show once she has served: whole only if she made what belonged in it, and never
 * under the next customer's ice cream. */
export const finishedRow = (order, matched) => (order?.kind === 'row' && matched ? order : null);
/** After one of them: two rows in a row on her own make the next kind of row. */
export function afterExtra(extra, order, dish, { clean = true, served = 0 } = {}) {
  const e = cleanExtra(extra);
  if (order.kind === 'row') { e.rows++; e.clean = clean ? e.clean + 1 : 0; if (e.clean >= 2) { e.clean = 0; e.step = Math.min(ROW_STEPS - 1, e.step + 1); } }
  if (order.kind === 'invent' && ['cone', 'cup'].includes(dish.base) && dish.scoops?.length) e.special = { dish: { base: dish.base, scoops: [...dish.scoops], topping: dish.topping || '' }, at: served, asked: 0 };
  if (order.kind === 'special' && e.special) e.special.asked++;
  return e;
}
/** Each flavour has its own little sound, so a row can be heard as well as seen. */
export const NOTE = Object.freeze({ vanilla: 'bubble', strawberry: 'pop', chocolate: 'place', mint: 'ding', blueberry: 'drip', honey: 'shop_plop' });
