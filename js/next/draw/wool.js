// wool.js - the wool she pulls behind her: a twisted line, and a ball of it in any colour.

/** Strands twisted round each other, along `pts` in pixels. `from`: how far along the whole line this piece begins, so the twist lies still while the rest is run over. */
export function strand(ctx, pts, color, width, from = 0, alpha = 1) {
  if (pts.length < 2) return; const path = () => { ctx.beginPath(); ctx.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); ctx.lineTo(...pts.at(-1)); };
  ctx.save(); ctx.globalAlpha *= alpha; ctx.lineCap = ctx.lineJoin = 'round'; path(); ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = width * 1.34; ctx.stroke(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  const step = width * .62, twist = (lift, w, style) => { ctx.beginPath(); let next = Math.ceil(from / step) * step - from + lift, gone = 0; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], d = Math.hypot(bx - ax, by - ay); if (!d) continue; const tx = (bx - ax) / d, ty = (by - ay) / d; for (; next <= gone + d; next += step) { if (next < gone) continue; const k = (next - gone), x = ax + tx * k, y = ay + ty * k, u = width * .42, v = width * .30; ctx.moveTo(x - ty * u - tx * v, y + tx * u - ty * v); ctx.quadraticCurveTo(x + tx * v * .1, y + ty * v * .1, x + ty * u + tx * v, y - tx * u + ty * v); } gone += d; } ctx.lineWidth = w; ctx.strokeStyle = style; ctx.stroke(); };
  ctx.lineCap = 'butt'; twist(0, width * .13, 'rgba(58,18,22,.42)'); twist(step * .42, width * .12, 'rgba(255,244,226,.34)'); ctx.restore();
}
/** The painted white ball, dyed. */
export function dye(img, c) {
  if (!img || typeof document === 'undefined') return null; const page = document.createElement('canvas'); page.width = img.width; page.height = img.height; const g = page.getContext('2d');
  g.drawImage(img, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = c; g.fillRect(0, 0, page.width, page.height); g.globalCompositeOperation = 'screen'; g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(0, 0, page.width, page.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0); return page;
}
