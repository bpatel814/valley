// Where three things stand in the ice cream shop, on any screen, so that what she counts and
// what she copies are always all there to see. Pure: rectangles in the scene's own pixels.
const box = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
// The paintings: the shelf is 340 x 380; a plank of five coin places is 340 x 76.
const SHELF_H = 380 / 340, PLANK_H = 76 / 340;
export const upright = (W, H) => H > W;

/** The picture of the order (css/ice-cream-shop.css has the same shares). */
export function ticketBox(W, H) {
  if (upright(W, H)) return box(W * .6, H * .17, W * .37, H * .31);
  return H <= 520 ? box(W * .59, H * .12, W * .18, H * .42) : box(W * .59, H * .16, W * .2, H * .36);
}
/** What the coins are saving for, with its planks. On its side it hangs at the right, under
 * the sign. Upright the order needs that whole wall, so it hangs at the left, under the machine. */
export function shelfBox(W, H, planks) {
  const tall = SHELF_H + planks * PLANK_H;
  if (upright(W, H)) {
    const top = H * .165 + W * .105 * SHELF_H + H * .01, w = Math.max(W * .085, Math.min(W * .105, (H * .585 - top) / tall));
    return box(W * .02, top, w, w * tall);
  }
  const top = H * .072 + W * .096 * (220 / 260) + H * .008, jarTop = H * (1 - .312) - W * .116 * (360 / 300);
  const w = Math.max(W * .085, Math.min(W * .144, (jarTop - top - H * .01) / tall));
  return box(W * .87 - w / 2, top, w, w * tall);
}
/** Her coins at closing time, each one whole: a coin gives way in size, never off the edge. They
 *  lie in fives, and more than ten make a second row. */
export function coinRow(n, W, H) {
  const tall = upright(W, H), area = tall ? box(W * .06, H * .625, W * .88, H * .095) : box(W * .03, H * .615, W * .53, H * .12), gap = .1, five = .32;
  const rows = n > 10 ? 2 : 1, most = rows > 1 ? Math.ceil(n / 10) * 5 : n, wide = (c) => c + gap * (c - 1) + five * Math.floor((c - 1) / 5), size = Math.min(area.h / (rows + gap * (rows - 1)), area.w / wide(most)), x = area.x + (area.w - size * wide(most)) / 2, y = area.y + (area.h - size * (rows + gap * (rows - 1))) / 2;
  return Array.from({ length: n }, (_, i) => { const c = i % most, r = Math.floor(i / most); return box(x + size * (c * (1 + gap) + five * Math.floor(c / 5)), y + size * r * (1 + gap), size, size); });
}
/** Where they roll to when the jar is tipped, before she has counted them: here and there, but every one apart. */
export function heap(n, W, H) {
  const tall = upright(W, H), area = tall ? box(W * .05, H * .735, W * .58, H * .17) : box(W * .04, H * .74, W * .5, H * .19), cols = Math.max(1, Math.min(n, Math.ceil(Math.sqrt(n * area.w / area.h)))), rows = Math.ceil(n / cols), cw = area.w / cols, ch = area.h / rows, size = Math.min(cw * .92, ch * .92, Math.min(W, H) * .092);
  return Array.from({ length: n }, (_, i) => { const r = Math.floor(i / cols), c = i % cols, a = ((i * 7 + 3) % 10) / 10 - .45, b = ((i * 3 + 1) % 10) / 10 - .45; return { ...box(area.x + cw * (c + .5) - size / 2 + a * (cw - size), area.y + ch * (r + .5) - size / 2 + b * (ch - size), size, size), turn: (i * 67) % 50 - 25 }; });
}
/** Coins in the jar: three abreast, layer on layer. Shares of the glass's own coin box. */
export const jarSpot = (i) => ({ left: [1, 34, 66][i % 3] + ((i * 5) % 7) - 3 + '%', bottom: Math.floor(i / 3) * 10.4 + ((i * 3) % 4) + '%', rotate: (i * 47) % 50 - 25 + 'deg' });
