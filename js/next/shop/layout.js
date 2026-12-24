// Where everything stands on the counter, for any screen. Pure: rectangles in CSS pixels.
const ROOM = { wide: { w: 1536, h: 1024, counter: .604 }, tall: { w: 1024, h: 1536, counter: .55 } };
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
/** The part of the bag picture that is flat paper, as shares of the picture. */
export const BAG_FACE = Object.freeze({ x: .17, y: .445, w: .755, h: .5 });
export const TILL_SCREEN = Object.freeze({ x: .235, y: .095, w: .53, h: .2 });
