// Where the toy machine's parts stand, on any screen. Pure: rectangles in CSS pixels.
const box = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
/** The machine's window and its slot, as shares of its (square) picture. */
export const WINDOW = Object.freeze({ x: .494, y: .524, d: .452 });
export const SLOT = Object.freeze({ x: .494, y: .845, w: .43, h: .045 });
/** Where the feet of things on the rug stand, as a share of the height. */
export const RUG = .87;
export function toyLayout(W, H) {
  const tall = H > W * 1.05, out = { tall };
  if (tall) {
    // The machine at the left, whoever wants a toy at its right hand, the wish above them.
    const m = Math.min(W * .76, H * .5), s = Math.min(H * .085, W * .15), top = Math.max(H * .225, 84 + s + 34); out.machine = box(W * .405 - m / 2, top, m, m);
    out.shelf = box(W * .5 - s * 2.3, top - 26 - s, s * 4.6, s);
    const f = Math.min(H * .25, W * .4), foot = top + m + H * .015; out.friend = box(W - f * .8, foot - f, f * .78, f);
    const b = Math.min(W * .2, H * .13), sill = top - 10; out.wish = box(W - b - W * .012, sill, b, foot - f - H * .012 - sill);
    out.cards = box(W * .03, H * .77, W * .94, H * .21); out.row = box(W * .03, H * .755, W * .94, H * .225);
  } else {
    const m = Math.min(H * .74, W * .5); out.machine = box(W * .39 - m / 2, H * .02, m, m);
    const s = Math.min(H * .13, W * .08), x0 = W * .39 + m * .42; out.shelf = box(x0 + (W * .97 - x0) / 2 - s * 2.3, H < 520 ? H * .105 : Math.max(H * .125, 102), s * 4.6, s);
    const f = Math.min(H * .44, W * .31), foot = H * .775; out.friend = box(W * .86 - f * .39, foot - f, f * .78, f);
    const b = Math.min(H * .19, W * .14), sill = out.shelf.y + s * 1.3; out.wish = box(Math.max(x0 + m * .06, W * .86 - f * .3 - b), sill, b, foot - sill);
    out.cards = box(W * .04, H * .785, W * .92, H * .2); out.row = box(W * .03, H * .7, W * .73, H * .285);
  }
  const M = out.machine, d = M.w * WINDOW.d; out.glass = box(M.x + M.w * WINDOW.x - d / 2, M.y + M.h * WINDOW.y - d / 2, d, d);
  out.slot = box(M.x + M.w * (SLOT.x - SLOT.w / 2), M.y + M.h * (SLOT.y - SLOT.h / 2), M.w * SLOT.w, M.h * SLOT.h);
  const F = out.friend, t = F.h * .46; out.held = box(F.x - t * .38, F.y + F.h - t * .98, t, t);
  const side = Math.min(W * (tall ? .86 : .56), H * (tall ? .6 : .8)); out.sheet = box((W - side) / 2, tall ? H * .12 : H * .08, side, side);
  return out;
}
/** Where `n` pictures to choose from stand: as big as fits, in one row or two. */
export function cardSpots(r, n, tall) {
  const gap = Math.max(8, r.w * .012), rows = n > 5 && tall ? 2 : 1, cols = Math.ceil(n / rows), size = Math.min((r.w - gap * (cols - 1)) / cols, (r.h - gap * (rows - 1)) / rows), x0 = r.x + (r.w - size * cols - gap * (cols - 1)) / 2, y0 = r.y + (r.h - size * rows - gap * (rows - 1)) / 2;
  return Array.from({ length: n }, (_, i) => box(x0 + (i % cols) * (size + gap), y0 + Math.floor(i / cols) * (size + gap), size, size));
}
