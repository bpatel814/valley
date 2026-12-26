// Chocolate sauce goes where she squeezes it: her own line over the scoops, and it runs down a
// little. It only sticks to the ice cream. Points are shares of the dish picture: x from its left
// edge, y up from its foot, so the same line fits her dish, the hand-over and the picture afterwards.
const UP = 1.45, OUT = 1.2;                 // the sauce sheet is a bit larger than the dish picture: tall ones stand out of it
const art = new Map();
const picture = (src) => { if (!art.has(src)) { const i = new Image(); i.src = src; art.set(src, i); } return art.get(src); };
/** How far a point has to be from the last one to count, and how much makes it hers. Pure. */
export const STEP = .012, ENOUGH = .35;
export const lengthOf = (lines) => lines.reduce((n, l) => n + l.slice(1).reduce((m, p, i) => m + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0), 0);
/** Where it runs down: every so often along a line, some short and some long. Pure, always the same for the same line. */
export function drips(line) {
  const out = []; let run = .06, k = line.length;
  for (let i = 1; i < line.length; i++) { run += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]); if (run > .15) { run = 0; k = (k * 7 + 3) % 11; out.push([line[i][0], line[i][1], .035 + .011 * k]); } }
  return out;
}
/** What the bottle does by itself after a tap: to and fro over the top scoop (`top`: its highest point), a little lower and wider each time. */
export function zigzag(top, half = .3, rows = 3) {
  const out = []; for (let r = 0; r < rows; r++) for (let i = 0; i <= 12; i++) { const x = (r % 2 ? 1 - i / 12 : i / 12) * 2 - 1, wide = half * (.55 + .2 * r); out.push([.5 + x * wide, top - .03 - .045 * r - .045 * x * x]); }
  return out;
}
/** Paint her lines over the ice cream in this dish picture (its topping is the sauce). `cls`: other things may lie on top of it. */
export function paintSauce(stack, lines, cls = 'scoop-top') {
  if (!stack?.isConnected || !lines?.length) return; const W = stack.offsetWidth, H = stack.offsetHeight; if (!W || !H) return;
  const on = [...stack.querySelectorAll('.scoop-ball, .scoop-swirl'), stack.dataset.base === 'kulfi' && stack.querySelector('.scoop-base')].filter(Boolean), late = on.map((img) => picture(img.src)).find((p) => !p.complete || !p.naturalWidth); if (late) { late.addEventListener('load', () => paintSauce(stack, lines, cls), { once: true }); return; }
  let sheet = stack.querySelector('canvas.' + cls); if (!sheet) { const old = stack.querySelector('.' + cls + '[data-part="sauce"]') || (cls === 'scoop-top' ? stack.querySelector('.scoop-top') : null); sheet = document.createElement('canvas'); sheet.className = cls + ' scoop-sauce'; sheet.dataset.part = 'sauce'; if (old) old.replaceWith(sheet); else stack.append(sheet); }
  const k = Math.min(2, globalThis.devicePixelRatio || 1), w = W * OUT, h = H * UP; sheet.width = Math.round(w * k); sheet.height = Math.round(h * k);
  const g = sheet.getContext('2d'), at = ([x, y]) => [(x * W + (w - W) / 2) * k, (h - y * H) * k], u = W * k; g.lineCap = g.lineJoin = 'round';
  const trace = (l, dx = 0, dy = 0) => { g.beginPath(); l.forEach((p, i) => { const [x, y] = at(p); g[i ? 'lineTo' : 'moveTo'](x + dx, y + dy); }); if (l.length === 1) { const [x, y] = at(l[0]); g.lineTo(x + dx + .1, y + dy); } g.stroke(); };
  for (const [color, wide, dx, dy] of [['#2b0f08', .092, 0, 0], ['#5b2212', .070, 0, 0], ['#7d3a20', .034, -.006, -.010]]) { g.strokeStyle = color; g.lineWidth = wide * u; for (const l of lines) trace(l, dx * u, dy * u); g.lineWidth = wide * u * .72; for (const l of lines) for (const [x, y, d] of drips(l)) { const [X, Y] = at([x, y]); g.beginPath(); g.moveTo(X + dx * u, Y); g.lineTo(X + dx * u, Y + d * H * k); g.stroke(); } }
  g.strokeStyle = 'rgba(255,232,214,.8)'; g.lineWidth = .013 * u; g.setLineDash([.05 * u, .12 * u]); for (const l of lines) trace(l, -.014 * u, -.018 * u); g.setLineDash([]);
  // Only where there is ice cream.
  const mask = document.createElement('canvas'); mask.width = sheet.width; mask.height = sheet.height; const m = mask.getContext('2d');
  for (const img of on) {
    const p = picture(img.src), f = Number(img.style.scale) || 1, iw = img.offsetWidth * f, ih = img.offsetHeight * f, foot = img.offsetTop + img.offsetHeight; m.drawImage(p, (img.offsetLeft - iw / 2 + (w - W) / 2) * k, (h - H + foot - ih) * k, iw * k, ih * k);
  }
  g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0); g.globalCompositeOperation = 'source-over';
}
/** Her finger, as a point of this dish picture. */
export function pointOn(rect, x, y) { return [(x - rect.left) / rect.width, (rect.bottom - y) / rect.height]; }
