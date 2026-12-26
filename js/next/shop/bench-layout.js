// Where the number trays and the things to put in them stand on the counter. Pure.
// One size of cell for everything in view: a strip of three really is as long as the
// three empty places it would fill, so she can see an answer before she can say it.
import { coinSpots } from './layout.js';
const round = r => ({ ...r, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) });
const PAD = .22;                                   // tray rim, as a share of a cell
const trayW = (t, c) => (t.cols + PAD * 2) * c, trayH = (t, c) => (t.rows + PAD * 2) * c;

/** Which trays, how wide, and how they stand. `lined`: laid out one row each to compare. */
export function traysFor(job, lined = false) {
  const row = (cells, extra = {}) => ({ cells, cols: cells, rows: 1, ...extra });
  const frame = (cells, extra = {}) => ({ cells, cols: Math.min(5, cells), rows: Math.ceil(cells / 5), ...extra });
  switch (job.skill) {
    case 'count': case 'ten':
      return { way: 'side', trays: job.cells > 10 ? [frame(10), frame(job.cells - 10)] : [frame(job.cells)] };
    case 'join': return { way: 'side', trays: lined ? [{ cells: job.want > 10 ? 15 : 10, cols: 5, rows: job.want > 10 ? 3 : 2, scattered: true, basket: true }] : job.pair.map(() => ({ cells: 6, cols: 3, rows: 2, scattered: true, basket: true, pull: true })) };
    case 'ways': return { way: 'side', trays: [job.cells <= 5 ? row(job.cells) : { cells: job.cells, cols: Math.ceil(job.cells / 2), rows: 2 }] };
    case 'more': return { way: 'stack', trays: [job.loose && !lined ? { cells: 10, cols: 5, rows: 2, who: job.other, scattered: true } : row(job.cells, { who: job.other }), row(job.cells, { mine: true, who: job.who })] };
    case 'take': return { way: 'stack', trays: [row(job.cells, { covered: true }), row(job.cells, { mine: true })] };
    case 'share': return { way: 'stack', trays: job.plates.map(who => row(job.cells, { who, mine: true })) };
    case 'compare': return lined ? { way: 'stack', trays: job.piles.map(() => row(Math.max(...job.piles))) } : { way: 'side', trays: job.piles.map(() => ({ cells: 12, cols: 4, rows: 3, scattered: true, basket: true })) };
    default: return { way: 'side', trays: [frame(10)] };
  }
}
/** Ways to stand the loose things along the front, best fit wins. Sizes in cells. */
function stocksFor(job) {
  const crate = { n: 1, w: 2, h: 1.7, crate: true }, bar = n => ({ n, w: n + .24, h: 1.24 }), box = { n: 10, w: 5.24, h: 2.24 };
  if (job.skill === 'ten') return [[[bar(5), bar(3)], [bar(4), bar(2), bar(1)]], [[bar(5), bar(1)], [bar(4), bar(2)], [bar(3)]]];
  if (job.skill === 'compare') return [[]];
  if (job.skill === 'join') { const b = job.boxes.map((n, i) => ({ n, i, box: true, w: Math.min(5, n) + .24, h: Math.ceil(n / 5) + .24 })); return [[b], [[b[0], b[1]], [b[2]]]]; }
  if (job.skill === 'ways') return [[[{ ...crate, good: 0 }, { ...crate, good: 1 }]]];
  if (job.skill === 'share') { const cols = n => ({ pile: true, w: n + .3, h: Math.ceil(job.n / n) + .3, cols: n }); return [[[cols(job.n)]], [[cols(Math.ceil(job.n / 2))]]]; }
  const s = job.stock || [1], parts = [crate, ...(s.includes(5) ? [bar(5)] : []), ...(s.includes(10) ? [box] : [])];
  return s.includes(10) ? [[parts], { side: crate, col: [bar(5), box] }] : [[parts]];
}
const GAP = .3;
// A box wears its number on its top right corner: the next box stands clear of it.
const gapOf = row => (row.some(p => p.box) ? .66 : GAP);
// Boxes carry their number on the top edge, so a second row of them stands further down.
const between2 = option => option.length > 1 && option.some(r => r.some(p => p.box)) ? .46 : GAP * .5;
function stockSize(option) {
  if (option.side) return { w: option.side.w + GAP + Math.max(...option.col.map(p => p.w)), h: option.col.reduce((a, p) => a + p.h, 0) + GAP * .5 };
  if (!option.length) return { w: 0, h: 0 };
  return { w: Math.max(...option.map(r => r.reduce((a, p) => a + p.w, 0) + gapOf(r) * (r.length - 1))), h: option.reduce((a, r) => a + Math.max(...r.map(p => p.h)), 0) + between2(option) * (option.length - 1) };
}
function placeStock(option, x, bottom, c, W, left, centred = false) {
  const out = [], put = (p, px, py) => out.push(round({ ...p, x: px, y: py, w: p.w * c, h: p.h * c })), size = stockSize(option);
  // The answer boxes of a join stand in the middle, under the tray they are an answer to.
  const x0 = centred ? x + (W - size.w * c) / 2 : left ? x + W - size.w * c : x;
  if (option.side) { put(option.side, x0, bottom - option.side.h * c); let y = bottom - size.h * c; for (const p of option.col) { put(p, x0 + (option.side.w + GAP) * c, y); y += (p.h + GAP * .5) * c; } return out; }
  let y = bottom - size.h * c;
  for (const row of option) { const h = Math.max(...row.map(p => p.h)); let px = x0 + (centred ? (size.w - row.reduce((a, p) => a + p.w, 0) - gapOf(row) * (row.length - 1)) * c / 2 : 0); for (const p of row) { put(p, px, y + (h - p.h) * c); px += (p.w + gapOf(row)) * c; } y += (h + between2(option)) * c; }
  return out;
}

export function benchLayout(L, W, H, job, { lined = false, left = false } = {}) {
  if (job.skill === 'price') return payLayout(L, job);
  const { way, trays } = traysFor(job, lined), chips = trays.some(t => t.who), bottom = H - 12, air = trays.some(t => t.pull) ? 1.5 : chips ? 1.2 : .35; // `pull`: two that want to be one, with room between them for the arrows
  // Beside the till when the screen is wide, under it when it is tall.
  const area = L.tall ? { x: 14, w: W - 28, y: L.till.y + L.till.h + 10 } : left ? { x: 16, w: L.till.x - 30, y: L.counter + 12 } : { x: L.till.x + L.till.w + 14, w: W - L.till.x - L.till.w - 30, y: L.counter + 12 };
  const front = job.skill === 'join' ? { x: 16, w: W - 32 } : left ? { x: L.bell.x + L.bell.w + 16, w: W - L.bell.x - L.bell.w - 32 } : { x: 16, w: L.bell.x - 32 };
  const between = L.tall ? 26 : 12, chipW = chips ? 1.35 : 0;
  // The bell keeps its corner: a tray that reaches down beside it stays clear of it.
  const bellFree = ['join', 'compare'].includes(job.skill), clear = left ? { x: L.bell.x + L.bell.w + 12, w: area.x + area.w - L.bell.x - L.bell.w - 12 } : { x: area.x, w: L.bell.x - 12 - area.x };
  const room = h => !bellFree && area.y + h > L.bell.y - 6 ? { ...area, x: Math.max(area.x, clear.x), w: Math.min(area.w, clear.w) } : area;
  let best = null;
  for (const option of stocksFor(job)) {
    const s = stockSize(option);
    const wide = c => way === 'side' ? trays.reduce((a, t) => a + trayW(t, c), 0) + (trays.length - 1) * c * air + (chips ? c * .6 : 0) : Math.max(...trays.map(t => trayW(t, c))) + chipW * c;
    const high = c => way === 'side' ? Math.max(...trays.map(t => trayH(t, c))) : trays.reduce((a, t) => a + trayH(t, c), 0) + (trays.length - 1) * c * .1;
    let c = L.tall ? 104 : 96;
    const bellRoom = L.tall ? 0 : 0;
    while (c > 26 && (wide(c) > room(high(c) + 30).w || s.w * c > front.w || high(c) + (s.h ? between + s.h * c : bellRoom) > bottom - area.y)) c -= 1;
    if (!best || c > best.c) best = { c, option, s, w: wide(c), h: high(c) };
  }
  // Only a crate to take from: it stands under the till and the trays get the whole counter.
  const lone = !L.tall && stocksFor(job)[0].length === 1 && stocksFor(job)[0][0].length === 1 && stocksFor(job)[0][0][0]?.crate && stocksFor(job)[0][0][0];
  if (lone) {
    const col = { x: left ? L.till.x : 16, w: left ? W - 16 - L.till.x : L.till.x + L.till.w - 16, y: L.till.y + L.till.h + 6 }, side = left ? { x: L.bell.x + L.bell.w + 14, w: L.till.x - L.bell.x - L.bell.w - 28 } : { x: L.till.x + L.till.w + 14, w: L.bell.x - L.till.x - L.till.w - 28 };
    const wide = c => way === 'side' ? trays.reduce((a, t) => a + trayW(t, c), 0) : Math.max(...trays.map(t => trayW(t, c))) + chipW * c, high = c => way === 'side' ? Math.max(...trays.map(t => trayH(t, c))) : trays.reduce((a, t) => a + trayH(t, c), 0) + (trays.length - 1) * c * .1;
    let c = 100; while (c > 26 && (wide(c) > side.w || high(c) > bottom - L.counter - 22)) c -= 1;
    if (c > best.c) { const k = Math.min(col.w / lone.w, (bottom - col.y) / lone.h, c * 1.15); best = { c, w: wide(c), h: high(c), lone: round({ ...lone, x: col.x + (col.w - lone.w * k) / 2, y: bottom - lone.h * k, w: lone.w * k, h: lone.h * k }) }; Object.assign(area, side, { y: L.counter + 12 }); }
  }
  const c = best.c, option = best.option, s = best.s || { w: 0, h: 0 }, space = bottom - area.y - best.h - s.h * c, top = area.y + Math.max(0, Math.min(space * (s.h ? .42 : .5), L.tall ? 60 : 30));
  if (!best.lone) Object.assign(area, room(best.h + 30));
  const out = { cell: c, trays: [], chips: [], stock: best.lone ? [best.lone] : placeStock(option, front.x, bottom, c, front.w, left, job.skill === 'join') };
  let x = area.x + (area.w - best.w) / 2, y = top;
  for (const t of trays) {
    const w = trayW(t, c), h = trayH(t, c);
    if (way === 'side') { out.trays.push({ ...t, ...round({ x, y: top + (best.h - h) / 2, w, h }) }); out.chips.push(t.who ? { who: t.who, ...round({ x: x - c * .74, y: top - c * .82, w: c * 1.1, h: c * 1.1 }) } : null); x += w + c * air; }
    else { if (t.who) out.chips.push({ who: t.who, ...round({ x: area.x + (area.w - best.w) / 2, y: y + h / 2 - c * .62, w: c * 1.24, h: c * 1.24 }) }); else out.chips.push(null); out.trays.push({ ...t, ...round({ x: area.x + (area.w - best.w) / 2 + chipW * c, y, w, h }) }); y += h + c * .1; }
  }
  return out;
}
/** Paying: the only tray is the open drawer of her till, and the coins lie on the customer's side. */
function payLayout(L, job) {
  const F = L.felt, cols = job.cells < 5 ? Math.max(3, job.cells) : 5, rows = Math.ceil(job.cells / 5), c = Math.min(F.w / (cols + PAD * 2), F.h / (rows + PAD * 2)), w = (cols + PAD * 2) * c, h = (rows + PAD * 2) * c;
  return { cell: c, chips: [null], stock: coinSpots(L.coins, job.purse), trays: [{ cells: job.cells, cols, rows, ox: (cols - Math.min(cols, job.cells)) / 2 * c, oy: 0, ...round({ x: F.x + (F.w - w) / 2, y: F.y + (F.h - h) / 2, w, h }) }] };
}
/** Middle of one place in a tray. Scattered trays put things where they fall, never overlapping much. */
export function cellAt(tray, i, c, seed = 1) {
  const col = i % tray.cols, row = Math.floor(i / tray.cols);
  return { x: tray.x + (tray.ox || 0) + (PAD + col + .5) * c, y: tray.y + (tray.oy || 0) + (PAD + row + .5) * c };
}
/** Which places a scattered pile uses: shuffled, so a wide spread is not a sign of more. */
export function scatter(cells, n, seed = 1) {
  let s = (seed * 48271) % 2147483647 || 7; const order = Array.from({ length: cells }, (_, i) => i);
  for (let i = cells - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  return order.slice(0, n).map(i => { s = (s * 16807) % 2147483647; return { i, dx: ((s % 100) / 100 - .5) * .34, dy: ((s >> 7) % 100 / 100 - .5) * .34, turn: (s >> 3) % 44 - 22 }; });
}
export const TRAY_PAD = PAD;
