// Where the big till's parts stand, on any screen. Pure: rectangles in CSS pixels.
const box = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
/** `aside`: how far the shop button steps to the right in full screen (js/engine/immersive.js). */
export function tillLayout(W, H, { aside = 0 } = {}) {
  const tall = H > W * 1.05, out = { tall };
  if (tall) {
    const beltH = H * .165; out.belt = box(0, H - beltH, W, beltH);
    out.panel = box(W * .015, H * .2, W * .97, H - beltH - H * .2 - 4);
    out.screen = box(W * .16, H * .105, W * .68, H * .185);
    const eye = Math.min(W * .5, H * .27); out.eye = box(W * .065, H * .31, eye, eye);
    out.receipt = box(W * .62, H * .31, W * .3, H * .275);
    const k = Math.min(W * .135, H * .1); out.keys = Array.from({ length: 6 }, (_, i) => box(W * .06 + i * (W * .88 - k) / 5, H * .597, k, k));
    // Heart, pencil and hook share one row, and all of it (old receipts hanging too) is on the till, clear of the belt.
    const y = H * .597 + k + H * .01, room = H - beltH - 4 - H * .025 - y, hk = Math.min(k, room / 1.34), pen = Math.min(k * 1.1, room), hh = Math.min(k * 1.33, room), top = y + (room - hh) / 2;
    out.heart = box(W * .5 - hh * .555, top, hh * 1.11, hh); out.pencil = box(W * .1, y + (room - pen) / 2, pen, pen); out.hook = box(W * .9 - hk, y + (room - hk * 1.34) / 2, hk * .94, hk);
    out.drawer = box(W * .04, H * .52, W * .92, W * .92 * .551); const ph = Math.min(H * .14, W * .235); out.purse = box(W * .06, H * .91 - ph / 2, W * .88, ph);
  } else {
    const beltH = H * .235; out.belt = box(0, H - beltH, W, beltH);
    out.panel = box(W * .012, H * .155, W * .976, H - beltH - H * .155 - 2);
    out.screen = box(W * .245, H * .022, W * .475, H * .235);
    const eye = Math.min(W * .275, H * .42); out.eye = box(W * .035, H * .285, eye, eye);
    const k = Math.min(W * .098, H * .15), kx = W * .325; out.keys = Array.from({ length: 6 }, (_, i) => box(kx + (i % 3) * k * 1.12, H * .315 + Math.floor(i / 3) * k * 1.16, k, k));
    out.heart = box(kx + k * 3.4, H * .305, k * 1.24, k * 1.12); out.pencil = box(kx + k * 3.54, H * .31 + k * 1.2, k * .94, k * .94);
    out.receipt = box(W * .795, H * .2, W * .165, H * .47); out.hook = box(W * .73, H * .035, k * .62, k * .82);
    out.drawer = box(W * .2, H * .29, W * .56, W * .56 * .551); out.purse = box(W * .16, H * .8, W * .66, H * .18);
  }
  const b = out.belt, ch = b.h * .84, cw = Math.min(b.w * (tall ? .17 : .095), ch * .62); out.crank = box(b.w - cw - b.w * .012, b.y + b.h * .06, cw, ch);
  out.shop = tall ? box(W * .155, H * .018, W * .115, W * .115) : box(W * .108, H * .02, H * .118, H * .118);
  // On its side the display stands beside that button, and gives way when it steps along.
  if (aside && !tall) { const x = Math.max(out.screen.x, out.shop.x + out.shop.w + aside + 16); out.screen = box(x, out.screen.y, out.screen.x + out.screen.w - x, out.screen.h); }
  return out;
}
