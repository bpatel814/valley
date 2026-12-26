// Where the toy machine's parts stand, on any screen. Pure: rectangles in CSS pixels.
const box = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
/** The machine's window, its slot and its red button, as shares of its (square) picture. */
export const WINDOW = Object.freeze({ x: .494, y: .524, d: .452 });
export const SLOT = Object.freeze({ x: .494, y: .845, w: .43, h: .045 });
export const BUTTON = Object.freeze({ x: .5, y: .062, w: .2, h: .15 });
export function toyLayout(W, H) {
  const tall = H > W * 1.05, out = { tall, W, H };
  if (tall) {
    // The machine at the left, whoever wants a toy at its right hand, the wish above them. The shelf hangs clear of the button.
    const m = Math.min(W * .76, H * .47), s = Math.min(H * .082, W * .145), top = Math.max(H * .235, 92 + s * 1.3 + 34); out.machine = box(W * .405 - m / 2, top, m, m);
    out.shelf = box(W * .5 - s * 2.3, top - 30 - s * 1.3, s * 4.6, s);
    const f = Math.min(H * .25, W * .4), foot = top + m + H * .015; out.friend = box(W - f * .8, foot - f, f * .78, f);
    const b = Math.min(W * .2, H * .13), sill = top - 10; out.wish = box(W - b - W * .012, sill, b, foot - f - H * .012 - sill); const px = W * .405 + m * .375; out.purse = box(px, sill, W * .988 - px, foot - f - H * .012 - sill);
    out.cards = box(W * .03, H * .77, W * .94, H * .21); out.row = box(W * .03, H * .755, W * .94, H * .225);
    out.tray = box(W * .03, H * .765, W * .94, H * .135); const k = Math.min(W * .2, H * .092, 124); out.tick = box(W - k - W * .03, H * .993 - k, k, k);
    const t = Math.min(W * .28, H * .19); out.stand = box(W * .02, H * .76 - t, t, t);
  } else {
    const m = Math.min(H * .74, W * .5); out.machine = box(W * .39 - m / 2, H * .02, m, m);
    const s = Math.min(H * .13, W * .08), x0 = W * .39 + m * .42; out.shelf = box(x0 + (W * .97 - x0) / 2 - s * 2.3, H < 520 ? H * .105 : Math.max(H * .125, 102), s * 4.6, s);
    const f = Math.min(H * .44, W * .31), foot = H * .775; out.friend = box(W * .86 - f * .39, foot - f, f * .78, f);
    const b = Math.min(H * .19, W * .14), sill = out.shelf.y + s * 1.3; out.wish = box(Math.max(x0 + m * .06, W * .86 - f * .3 - b), sill, b, foot - sill); const px = W * .39 + m * .375; out.purse = box(px, sill, W * .86 - f * .33 - px, Math.min(H * .42, foot - sill));
    out.cards = box(W * .04, H * .7, W * .92, H * .285); out.row = box(W * .03, H * .7, W * .73, H * .285);
    const k = Math.min(H * .18, W * .12, 144); out.tick = box(W * .985 - k, H * .985 - k, k, k); out.tray = box(W * .02, H * .795, W * .965 - k - W * .02, H * .19);
    const t = Math.min(H * .34, W * .23); out.stand = box(Math.max(W * .005, W * .39 - m * .37 - t * .86), H * .775 - t * .93, t, t);
  }
  const M = out.machine, d = M.w * WINDOW.d; out.glass = box(M.x + M.w * WINDOW.x - d / 2, M.y + M.h * WINDOW.y - d / 2, d, d);
  out.slot = box(M.x + M.w * (SLOT.x - SLOT.w / 2), M.y + M.h * (SLOT.y - SLOT.h / 2), M.w * SLOT.w, M.h * SLOT.h);
  out.button = box(M.x + M.w * (BUTTON.x - BUTTON.w / 2), M.y + M.h * (BUTTON.y - BUTTON.h / 2), M.w * BUTTON.w, M.h * BUTTON.h);
  const F = out.friend, t = F.h * .46; out.held = box(F.x - t * .38, F.y + F.h - t * .98, t, t);
  const side = Math.min(W * (tall ? .86 : .56), H * (tall ? .6 : .8)); out.sheet = box((W - side) / 2, tall ? H * .12 : H * .08, side, side);
  return out;
}
/** Where `n` pictures to choose from stand: as big as fits, in one row or two. */
export function cardSpots(r, n, tall) {
  const gap = Math.max(8, r.w * .012), rows = n > 5 && tall ? 2 : 1, cols = Math.ceil(n / rows), size = Math.min((r.w - gap * (cols - 1)) / cols, (r.h - gap * (rows - 1)) / rows), x0 = r.x + (r.w - size * cols - gap * (cols - 1)) / 2, y0 = r.y + (r.h - size * rows - gap * (rows - 1)) / 2;
  return Array.from({ length: n }, (_, i) => box(x0 + (i % cols) * (size + gap), y0 + Math.floor(i / cols) * (size + gap), size, size));
}
/** The coins in their hand, in columns of five, as big as fits. */
export function purseSpots(r, n) { const cols = Math.ceil(n / 5), size = Math.min((r.h - 44) / Math.min(5, n), (r.w - 40) / cols, r.w * .3); return { size: Math.floor(size), rows: Math.min(5, n), cols }; }
/** Twenty places for coins: two rows of ten, a small step after every five, so eight is seen as five and three. */
export function coinSpots(r) {
  const size = Math.min(r.w / 10.6, r.h / 2.08), step = size * .5, w = size * 10.5, x0 = r.x + (r.w - w) / 2, y0 = r.y + (r.h - size * 2.05) / 2;
  return Array.from({ length: 20 }, (_, i) => box(x0 + (i % 10) * size + (i % 10 > 4 ? step : 0), y0 + Math.floor(i / 10) * size * 1.05, size * .94, size * .94));
}
