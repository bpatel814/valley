// Rayna's shop, saved. One new kv key; nothing old is touched, so the older game still opens.
import db from '../../state/db.js';
import { GUESTS, GUEST_IDS, GOODS, LEVELS } from './plan.js';
import { SKILLS, cleanJob } from './numbers.js';
import { tagsFor, totalOf, MOST } from './price.js';

export const SHOP_SAVE = 'next:shop';
let writing = Promise.resolve();
export const MAX_BAGS = 12;
// Points kept for a drawing she is still making (or her sign), and for a finished bag that
// is only ever printed small. Neither is a limit on what she draws: see cleanMarks.
export const OPEN_POINTS = 16000, BAG_POINTS = 1800;
const COLOR = /^#[0-9a-f]{6}$/i;
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The same line with fewer points: ends and corners stay, the rest at least `gap` apart.
 * Points stay evenly spread, because the printer rounds between neighbours. */
function thin(points, gap) {
  if (points.length < 3 || !gap) return points;
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const last = out.at(-1), p = points[i], q = points[i + 1], d = near(last, p);
    const turn = d && near(p, q) ? ((p[0] - last[0]) * (q[0] - p[0]) + (p[1] - last[1]) * (q[1] - p[1])) / (d * near(p, q)) : 1;
    if (d >= gap || (turn < .75 && d >= gap / 3)) out.push(p);
  }
  out.push(points.at(-1));
  return out;
}

/** Her marks, as whole numbers 0..1000 across the paper. Every stroke she made is kept, with
 * its own ends and colour; a very long session only gets fewer points inside each line.
 * (Dec 24: an earlier cut-off silently lost the last line of a long drawing on return.) */
export function cleanMarks(value, budget = OPEN_POINTS) {
  if (!Array.isArray(value)) return [];
  const clamp = n => Math.round(Math.max(-60, Math.min(1060, n)));
  const strokes = [];
  for (const stroke of value) {
    const p = (Array.isArray(stroke?.p) ? stroke.p : []).filter(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])).map(q => [clamp(q[0]), clamp(q[1])]);
    if (p.length) strokes.push({ c: COLOR.test(stroke.c) ? stroke.c : '#7a4fd0', w: Math.max(4, Math.min(120, Math.round(Number(stroke.w) || 28))), p });
  }
  const count = list => list.reduce((n, s) => n + s.p.length, 0);
  let out = strokes;
  for (const gap of [7, 10, 14, 20, 28]) { if (count(out) <= budget) break; out = strokes.map(s => ({ ...s, p: thin(s.p, gap) })); }
  return out;
}

// R48 and R49 read counts with |0. Keep their full nonnegative range, but
// never let a last sale, payment or hint turn a counter negative on reopen.
const count = n => Math.max(0, Math.min(0x7fffffff, Math.trunc(Number(n)) || 0));
const okLine = line => GOODS.includes(line?.good) && Number.isInteger(line.count) && line.count > 0 && line.count <= 20;
export function cleanOrder(order) {
  if (!order || !GUEST_IDS.includes(order.who) || !Array.isArray(order.lines) || !order.lines.length || !order.lines.every(okLine)) return null;
  if (order.job && !cleanJob(order.job, order)) return null;
  const lines = order.lines.map(({ good, count }) => ({ good, count })), plain = tagsFor(lines, 1), cost = Object.fromEntries(lines.map(l => [l.good, [1, 2, 3].includes(order.cost?.[l.good]) ? order.cost[l.good] : plain[l.good]]));
  return { who: order.who, star: GOODS.includes(order.star) ? order.star : lines[0].good, lines, cost, by: order.by === 'card' || totalOf({ lines, cost }) > MOST ? 'card' : 'coins',
    sneak: order.sneak && GOODS.includes(order.sneak.good) ? { ...order.sneak } : null, mark: order.mark === 'word' ? 'word' : 'draw', skill: SKILLS.includes(order.skill) ? order.skill : 'list', job: cleanJob(order.job, order),
    level: Math.min(LEVELS.length - 1, count(order.level)) };
}

// 'mark' comes after paying: the sale has counted, and her bag is still to be drawn on.
// 'joke' is only read: an older save paid for, and still waiting for the end of the show.
export const PHASES = ['shop', 'ring', 'pay', 'mark', 'joke'];
/** An older save drew on the bag first and was paid afterwards: that one is still to be rung up. */
const phaseNow = now => (now.phase === 'mark' && now.sold !== true ? 'ring' : now.phase);
export function restoredShop(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const now = s.now && cleanOrder(s.now.order) && PHASES.includes(s.now.phase) ? {
    order: cleanOrder(s.now.order), phase: phaseNow(s.now), sold: s.now.phase === 'mark' && s.now.sold === true, bag: (Array.isArray(s.now.bag) ? s.now.bag : []).filter(g => GOODS.includes(g)).slice(0, 20),
    marks: cleanMarks(s.now.marks), word: s.now.word && typeof s.now.word === 'object' ? s.now.word : null, sneakDone: s.now.sneakDone === true, shown: count(s.now.shown), missed: count(s.now.missed),
    trays: (Array.isArray(s.now.trays) ? s.now.trays : []).slice(0, 3).map(t => (Array.isArray(t) ? t : []).filter(g => GOODS.includes(g)).slice(0, 20)),
    price: s.now.price?.skill === 'price' ? cleanJob(s.now.price) : null, coins: (Array.isArray(s.now.coins) ? s.now.coins : []).filter(c => c === 1 || c === 5).slice(0, 12), peeks: count(s.now.peeks),
  } : null;
  return {
    v: 1, served: count(s.served), level: Math.min(LEVELS.length - 1, count(s.level)), clean: count(s.clean), helped: count(s.helped),
    line: (Array.isArray(s.line) ? s.line : []).filter(id => GUEST_IDS.includes(id)).slice(-12),
    stars: s.stars && typeof s.stars === 'object' ? Object.fromEntries(Object.entries(s.stars).filter(([id, g]) => GUEST_IDS.includes(id) && GOODS.includes(g))) : {},
    toys: (Array.isArray(s.toys) ? s.toys : []).filter(t => ['spider', 'kitty', 'bear', 'chellar'].includes(t)),
    coins: count(s.coins),
    bags: (Array.isArray(s.bags) ? s.bags : []).filter(b => GUEST_IDS.includes(b?.who)).slice(-MAX_BAGS).map(b => ({ who: b.who, marks: cleanMarks(b.marks, BAG_POINTS), word: typeof b.word === 'string' ? b.word.slice(0, 8) : '', at: Number(b.at) || 0 })),
    sign: signOnOval(cleanMarks(s.sign), s.signBox), signBox: 2, waiting: GUEST_IDS.includes(s.waiting) ? s.waiting : null, now,
  };
}

/** Her sign now covers the whole painted oval of the shutter. One drawn on the smaller sheet
 * before that stays exactly where it was on the shutter. */
export const SIGN_BOX = Object.freeze({ x: .196, y: .092, w: .602, h: .478 });
const signOnOval = (marks, box) => (box === 2 ? marks : marks.map(m => ({ ...m, w: Math.max(4, Math.round(m.w * .552 / SIGN_BOX.w)), p: m.p.map(([x, y]) => [Math.round((x / 1000 * .552 + .224 - SIGN_BOX.x) / SIGN_BOX.w * 1000), Math.round((y / 1000 * .38 + .132 - SIGN_BOX.y) / SIGN_BOX.h * 1000)]) })));

// Follows copies made by {...state}, never enters JSON or an exported backup.
const origin = Symbol('shop visit');
export async function loadShop() {
  try {
    await writing; const s = restoredShop(await db.get('kv', SHOP_SAVE)), owed = s.now?.phase === 'joke' && s.now;
    s[origin] = db.rowVersion('kv', SHOP_SAVE);
    if (owed) { closeSale(s, { who: owed.order.who, star: owed.order.star, marks: owed.marks }); void saveShop(s); void import('../asks.js').then(m => m.bring('bag', { who: owed.order.who, good: owed.order.star, marks: owed.marks })).catch(() => {}); }
    return s;
  } catch { return restoredShop(null); }
}
export function saveShop(state) {
  const copy = JSON.parse(JSON.stringify(state));
  for (const key of ['served', 'clean', 'helped', 'coins']) if (Object.hasOwn(copy, key)) copy[key] = count(copy[key]);
  if (copy.now) for (const key of ['shown', 'missed', 'peeks']) if (Object.hasOwn(copy.now, key)) copy.now[key] = count(copy.now[key]);
  const version = state[origin] ?? db.rowVersion('kv', SHOP_SAVE);
  writing = writing.then(() => db.put('kv', SHOP_SAVE, copy, version)).catch(e => console.info('[shop] save skipped', e?.name));
  return writing;
}
export const flushShop = () => writing;

/** The sale is hers the moment it is paid: customer, bag and count together, in one save. What
 * they do with it afterwards is a show she may miss (a paid sale once waited for the joke). */
export function closeSale(s, { who, star, marks = [], word = '', at = Date.now() }) {
  s.served = count(s.served + 1); s.coins = count(s.coins);
  s.line = [...s.line, who].slice(-12); s.stars[who] = star; s.clean = s.helped = 0;
  s.bags = [...s.bags, { who, marks, word, at }].slice(-MAX_BAGS); s.now = null; s.waiting = null; return s;
}

/** Who is standing at her counter right now, and the thing they are thinking of. */
export function waitingAt(s) {
  if (s.now) return { who: s.now.order.who, good: s.now.order.star };
  const last = s.line.at(-1), who = s.waiting || (s.served === 0 ? 'ba' : GUEST_IDS.find(id => !s.line.includes(id)) || GUEST_IDS.find(id => id !== last));
  return { who, good: GUESTS[who].stars.find(g => g !== s.stars[who]) || GUESTS[who].stars[0] };
}
/** The same, for the picture over their head outside: what they will really ask for. */
export async function waitingAtShop() {
  const s = await loadShop(), one = waitingAt(s); if (s.now) return one;
  const [{ visitFor }, { loadNumbers }] = await Promise.all([import('./next-visit.js'), import('./save-numbers.js')]);
  return { who: one.who, good: visitFor(s, await loadNumbers(s), one.who).star };
}
