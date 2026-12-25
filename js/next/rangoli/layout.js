// Where everything stands on Ba's step, on any screen. Pure: CSS pixels.
const box = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
/** Where a spot of the painting lands on the screen (it covers, held to the top). */
function painted(W, H, w, h, x, y) { const k = Math.max(W / w, H / h); return { x: Math.round(x * k + (W - w * k) / 2), y: Math.round(y * k), k }; }
export function stepLayout(W, H) {
  const tall = H > W * 1.05, out = { tall, W, H, bowls: [] }, at = (x, y) => tall ? painted(W, H, 1024, 1536, x, y) : painted(W, H, 1536, 1024, x, y);
  // The pots of marigolds in the painting, and the pale step under the door where picked ones lie.
  out.pots = (tall ? [[287, 220], [740, 220]] : [[467, 95], [1350, 92]]).map(([x, y]) => { const p = at(x, y); return { x: p.x, y: p.y, r: Math.max(46, (tall ? 84 : 92) * p.k) }; });
  const stone = tall ? at(504, 366) : at(313, 168); out.pile = { x: stone.x, y: stone.y, w: Math.max(26, 50 * stone.k) };
  if (tall) {
    const d = Math.min(W * .95, H * .645), two = H - H * .268 - d > W * .5, row = two ? W / 4 * .92 : Math.min(H * .1, W / 8 * 1.12), rows = two ? 2 : 1, cy = Math.min(H * .268 + d / 2, H - row * rows - d / 2 - 4) + (two ? (H * .732 - d - row * 2) * .35 : 0); out.round = { x: W / 2, y: cy, d };
    const many = 8 / rows, w = (W - 12) / many; for (let i = 0; i < 8; i++) out.bowls.push(box(6 + (i % many) * w, H - row * (rows - Math.floor(i / many)), w, row - 4));
    out.ba = box(W * .008, cy - d / 2 - H * .058, W * .2, H * .15); out.lamp = box(W * .02, cy + d / 2 - H * .1, W * .16, H * .1);
    out.door = { x: W * .5, y: H * .262 }; out.person = H * .2;
    out.spots = [{ x: W * .9, y: H * .315 }, { x: W * .72, y: H * .275 }, { x: W * .345, y: H * .27 }, { x: W * .5, y: H * .258, s: .92 }, { x: W * .93, y: H * .985 }];
  } else {
    const d = Math.min(H * .81, W * .585); out.round = { x: W / 2, y: H * .992 - d / 2, d };
    const left = W / 2 + d / 2 + 8, w = Math.min((W - left - 8) / 2, H * .19), top = H * .3, h = Math.min((H - top - 6) / 4, w * 1.12), x0 = W - 8 - w * 2, y0 = H - 6 - h * 4;
    for (let i = 0; i < 8; i++) out.bowls.push(box(x0 + (i % 2) * w, y0 + Math.floor(i / 2) * h, w, h));
    const side = W / 2 - d / 2; out.ba = box(side * .02, H * .47, side * .98, H * .36); out.lamp = box(side * .16, H * .855, side * .6, H * .135);
    out.door = { x: W * .205, y: H * .2 }; out.person = H * .34;
    out.spots = [{ x: W * .1, y: H * .47 }, { x: W * .845, y: H * .55 }, { x: W * .945, y: H * .6 }, { x: W * .735, y: H * .3, s: .78 }, { x: W * .27, y: H * .3, s: .78 }];
  }
  return out;
}
