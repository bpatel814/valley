// Where everything stands on the counter, for any screen. Pure: rectangles in CSS pixels.
const ROOM = { wide: { w: 1536, h: 1024, counter: .604 }, tall: { w: 1024, h: 1536, counter: .55 } };
// The open side of the shop, between the shelves and the post, as shares of the room picture:
// whoever comes is outside it, and is never seen in front of her shelves.
const OPENING = { wide: [.195, .768], tall: [.112, .848] };
export const openingOf = (room, tall) => OPENING[tall ? 'tall' : 'wide'].map(k => room.x + room.w * k);
const box = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export function shopLayout(W, H, { shelf = 3, left = false } = {}) {
  const tall = H > W * 1.05, room = tall ? ROOM.tall : ROOM.wide;
  const s = Math.max(W / room.w, H / room.h), rw = room.w * s, rh = room.h * s;
  const top = clamp(H * (tall ? .555 : .6) - room.counter * rh, H - rh, 0), C = top + room.counter * rh;
  const deep = H - C, out = { tall, counter: Math.round(C), room: box((W - rw) / 2, top, rw, rh) };
  const u = Math.min(W, H);
  if (tall) {
    const rows = shelf > 3 ? 2 : 1, cols = Math.ceil(shelf / rows), slot = Math.min(W * .7 / cols, deep * (rows === 2 ? .27 : .36), W * .215);
    out.shelf = { cols, rows, slot: Math.round(slot), ...box(W * .025, H - slot * rows * 1.02 - H * .012, slot * cols, slot * rows * 1.02) };
    out.guest = { x: W * .4, h: C * 1.12, top: H * .095 };
    out.slip = box(W * .67, H * .15, W * .30, C * .56);
    out.till = box(W * .025, C - W * .19, W * .27, W * .275);
    const sw = Math.min(W * .33, deep * .64); out.scanner = box(W * .315, C + deep * .1, sw, sw * .5);
    const bagH = Math.min(deep * .58, W * .36); out.bag = box(W * .985 - bagH * .91, C + deep * .60 - bagH, bagH * .91, bagH);
    const bell = Math.min(W * .22, deep * .24); out.bell = box(W * .975 - bell, H - bell * .92 - H * .012, bell, bell * .86);
    out.ledge = { x: W * .085, y: C + deep * .36, gap: W * .13, size: W * .15 };
  } else {
    const slot = Math.min(W * .78 / Math.max(shelf, 4), deep * .52, W * .165);
    out.shelf = { cols: shelf, rows: 1, slot: Math.round(slot), ...box(W * .02, H - slot * 1.02 - H * .008, slot * shelf, slot * 1.02) };
    out.guest = { x: W * .44, h: C * 1.46, top: H * .095 };
    out.slip = box(W * .585, H * .1, W * .185, C * .7);
    out.till = box(W * .03, C - u * .155, u * .27, u * .275);
    const sw = Math.min(W * .22, deep * .76); out.scanner = box(W * .43, C + deep * .05, sw, sw * .5);
    const bagH = Math.min(H * .44, W * .30); out.bag = box(W * .985 - bagH * .91, C + deep * .47 - bagH, bagH * .91, bagH);
    const bell = Math.min(W * .15, deep * .42); out.bell = box(W * .965 - bell, H - bell * .9 - H * .012, bell, bell * .86);
    out.ledge = { x: W * .27, y: C + deep * .1, gap: W * .06, size: u * .155 };
  }
  // A left hand mirrors the counter: goods at her left hand's side, bag on the other.
  if (left) for (const key of ['shelf', 'till', 'scanner', 'bag', 'bell']) out[key].x = Math.round(W - out[key].x - out[key].w);
  const face = tall ? Math.min(W * .74, H * .5) : Math.min(H * .74, W * .52);
  out.big = box((W - face) / 2, H * (tall ? .2 : .1), face, face * 1.098);
  return out;
}

/** The counter while something is being sold. The far edge is the customer's: their things, their
 * purse, their card. The near side is Rayna's: scanner, till, drawer, bag, and her own jar under
 * the till. Money only ever moves one way, from their edge into the drawer and on into the jar. */
export function saleLayout(W, H, { n = 3, left = false } = {}) {
  const tall = H > W * 1.05, room = tall ? ROOM.tall : ROOM.wide, s = Math.max(W / room.w, H / room.h), rw = room.w * s, rh = room.h * s, u = Math.min(W, H);
  const top = clamp(H * (tall ? .5 : .56) - room.counter * rh, H - rh, 0), C = top + room.counter * rh, deep = H - C, out = { sale: true, tall, counter: Math.round(C), room: box((W - rw) / 2, top, rw, rh) };
  const L = tall ? {
    till: Math.min(W * .33, deep * .5), sink: .46, scan: Math.min(W * .3, deep * .46), bagH: Math.min(W * .36, deep * .5),
  } : { till: Math.min(W * .25, deep * .8), sink: .42, scan: Math.min(W * .22, deep * .62), bagH: Math.min(W * .25, deep * .92) };
  const edge = W * .015 + 4, foot = H - H * .012 - 4;
  // In left-hand mode both Home and Sound occupy this end of the sky.
  const inset = left && !tall && H < 640 ? Math.min(74, Math.max(0, W - L.till * 4.5)) : 0;
  const dw = L.till * 1.2, dh = dw * .675; out.till = box(edge * .7 + inset + (dw - L.till) / 2, C - L.till * 1.017 * (1 - L.sink), L.till, L.till * 1.017);
  // Pulled out, it covers the shut front the till is painted with.
  const under = out.till.y + out.till.h; out.drawer = box(edge * .7 + inset, under - L.till * .36, dw, dh);
  // The felt inside the drawer picture, where the coins lie in rows of five.
  out.felt = box(out.drawer.x + dw * .06, out.drawer.y + dh * .135, dw * .88, dh * .565);
  out.receipt = { x: Math.round(out.till.x + L.till * .16), w: Math.round(L.till * .68), bottom: Math.round(out.till.y + L.till * .07), top: Math.round(Math.max(H * .1, u * .13)) };
  // On a narrow strip of sky, print from the far end of the till so even
  // the top fruit clears the door (or the speaker after mirroring).
  if (!tall && out.receipt.top < 88 && out.receipt.x < 80 + inset) {
    out.receipt.x = Math.min(80 + inset, Math.round(out.till.x + L.till * .48));
    out.receipt.w = Math.min(out.receipt.w, Math.round(out.till.x + L.till - out.receipt.x));
  }
  const bagW = L.bagH * .91; out.bag = box(W - edge - bagW, tall ? foot - L.bagH : C + deep * .74 - L.bagH, bagW, L.bagH);
  // What they brought lies along their edge, between the till and the end of the counter.
  const jarH = tall ? Math.min(foot - out.drawer.y - out.drawer.h - deep * .02, W * .29, deep * .39) : Math.min(deep * .56, u * .25), jarW = jarH * .833;
  out.jar = tall ? box(edge + (L.till - jarW) * .3, foot - jarH, jarW, jarH) : box(out.drawer.x + out.drawer.w + W * .012, foot - jarH, jarW, jarH);
  const bx = tall || n > 4 ? out.till.x + out.till.w + W * .02 : out.jar.x + jarW * 1.1, bw = (tall ? W - edge : out.bag.x - W * .005) - bx, slot = Math.min(bw / Math.max(n, 3), u * .185, deep * .4);
  out.belt = { x: Math.round(bx + (bw - slot * n) / 2), y: Math.round(C + deep * .015), slot: Math.round(slot), n };
  const beltFoot = out.belt.y + slot * 1.32, sh = L.scan * .5;
  out.goal = box(out.jar.x + jarW * (tall ? 1.05 : 1), out.jar.y + jarH * (tall ? -.3 : .28), jarH * .52, jarH * .52);
  const free = out.goal.x + out.goal.w * .8; if (!tall) L.scan = Math.min(L.scan, out.bag.x - free); out.scanner = tall ? box((out.drawer.x + out.drawer.w * .8 + out.bag.x) / 2 - L.scan / 2 + W * .01, Math.min(beltFoot + (foot - beltFoot - sh) * .42, foot - sh), L.scan, sh) : box(free + (out.bag.x - free - L.scan) / 2, Math.min(beltFoot + (foot - beltFoot - sh) * .4, foot - sh), L.scan, sh);
  const px = tall ? out.drawer.x + out.drawer.w + W * .02 : out.jar.x + jarW + out.goal.w * .9, pr = tall ? W - edge : out.bag.x - W * .01, purse = Math.min(u * .2, deep * .42);
  out.purse = box((px + pr) / 2 - purse / 2, C - purse * .42, purse, purse * .826);
  const cy = out.purse.y + out.purse.h + deep * .02; out.coins = box(px, cy, pr - px, Math.min((tall ? out.bag.y - deep * .02 : foot) - cy, u * .27));
  const cw = Math.min(u * .34, pr - px); out.card = box((px + pr) / 2 - cw / 2, C - cw * .18, cw, cw * .66);
  const rd = Math.min(dw * .72, L.till * .9); out.reader = box(out.drawer.x + (dw - rd) / 2, tall ? Math.min(under - rd * .1, out.goal.y + 6 - rd * 1.01) : Math.min(under - rd * .1, foot - rd), rd, rd * 1.01);
  const gh = C * (tall ? 1.12 : 1.46), [ol, or] = openingOf(out.room, tall).map((v, i) => i ? Math.min(v, W) : Math.max(v, 0)); out.guest = { x: Math.max(ol + gh * .2, Math.min(or - gh * .23, bx + bw * .5)), h: gh, top: H * .085 };
  // The price stands between them, and the shopkeeper who says it looks up from under it.
  const tw = Math.min(u * .46, pr - px), th = Math.min(tw * .5, deep * .4), kh = Math.min(foot - (C + deep * (tall ? .02 : -.09) + th), u * .34); out.total = box((px + pr) / 2 - tw / 2, tall ? Math.max(C + deep * .04, H - kh - th - deep * .1) : C - deep * .13, tw, th);
  out.keeper = box((px + pr) / 2 - kh * .5, H - kh, kh, kh);
  const bk = Math.min(u * .3, bw * .5); out.basket = box(bx + bw * .5 - bk / 2, C - bk * .5, bk, bk * .644);
  out.ledge = tall ? { x: out.scanner.x + W * .02, y: foot - W * .055, gap: W * .1, size: W * .11 } : { x: out.bag.x + W * .035, y: foot - u * .05, gap: W * .06, size: u * .105 };
  if (left) { for (const r of Object.values(out)) if (r?.w && r !== out.room && 'x' in r) r.x = Math.round(W - r.x - r.w); out.belt.x = Math.round(W - out.belt.x - slot * n); out.guest.x = W - out.guest.x; out.ledge.x = W - out.ledge.x - out.ledge.gap * 3; }
  const face = tall ? Math.min(W * .74, H * .5) : Math.min(H * .74, W * .52);
  out.big = box((W - face) / 2, H * (tall ? .2 : .1), face, face * 1.098);
  return out;
}
/** Where each coin they put down lies: in rows, as big as the space allows. */
export function coinSpots(R, purse) {
  const n = purse.length; let best = { s: 0 };
  for (let rows = 1; rows <= 3; rows++) { const per = Math.ceil(n / rows), s = Math.min(R.w / per, R.h / rows, 92); if (s > best.s + 2) best = { s, rows, per }; }
  const { s, per } = best; return purse.map((coin, i) => { const row = Math.floor(i / per), inRow = Math.min(per, n - row * per), w = s * (coin === 5 ? .98 : .86); return { ...box(R.x + R.w / 2 + (i % per - (inRow - 1) / 2) * s - w / 2 + (row % 2 ? s * .12 : 0), R.y + row * s + (s - w) / 2, w, w), coin, i }; });
}
/** The part of the bag picture that is flat paper, as shares of the picture. */
export const BAG_FACE = Object.freeze({ x: .17, y: .445, w: .755, h: .5 });
export const TILL_SCREEN = Object.freeze({ x: .235, y: .095, w: .53, h: .2 });
