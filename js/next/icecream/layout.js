// Where three things stand in the ice cream shop, on any screen, so that what she counts and
// what she copies are always all there to see. Pure: rectangles in the scene's own pixels.
const box = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
// The paintings: the shelf is 340 x 380; a plank of five coin places is 340 x 76.
const SHELF_H = 380 / 340, PLANK_H = 76 / 340;
export const upright = (W, H) => H > W;

/** The picture of the order (css/ice-cream-shop.css has the same shares). */
export function ticketBox(W, H) {
  if (upright(W, H)) return box(W * .6, H * .17, W * .36, H * .3);
  return H <= 520 ? box(W * .59, H * .12, W * .18, H * .42) : box(W * .59, H * .16, W * .2, H * .36);
}
/** What the coins are saving for, with its planks. On its side it hangs at the right, under
 * the sign. Upright the order needs that whole wall, so it hangs at the left, under the machine. */
export function shelfBox(W, H, planks) {
  const tall = SHELF_H + planks * PLANK_H;
  if (upright(W, H)) {
    const top = H * .125 + W * .132 * SHELF_H + H * .012, w = Math.max(W * .085, Math.min(W * .132, (H * .585 - top) / tall));
    return box(W * .06, top, w, w * tall);
  }
  const top = H * .072 + W * .096 * (220 / 260) + H * .008, jarTop = H * (1 - .312) - W * .116 * (360 / 300);
  const w = Math.max(W * .085, Math.min(W * .144, (jarTop - top - H * .01) / tall));
  return box(W * .87 - w / 2, top, w, w * tall);
}
/** Her coins at closing time, each one whole: a coin gives way in size, never off the edge. */
export function coinRow(n, W, H) {
  const tall = upright(W, H), area = tall ? box(W * .06, H * .625, W * .88, H * .095) : box(W * .03, H * .7, W * .52, H * .09);
  const gap = .12, size = Math.min(area.h, area.w / (n + gap * (n - 1))), wide = size * (n + gap * (n - 1)), x = area.x + (area.w - wide) / 2;
  return Array.from({ length: n }, (_, i) => box(x + i * size * (1 + gap), area.y + (area.h - size) / 2, size, size));
}
