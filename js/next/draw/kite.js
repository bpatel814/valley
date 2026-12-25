// kite.js - the kite she drew in the wind, kept so it can fly again. In January it stands with
// the painted ones on Dada's roof and hangs in the valley's sky.
import db from '../../state/db.js';
import { readSail } from './sail.js';
import { cleanLines, KEPT_POINTS } from './save.js';

// Not `next:kite:v1`: that is the white patang she draws on up on the roof (js/next/my-kite.js).
export const KITE_SAVE = 'next:wind-kite:v1';
export const CLOTH = Object.freeze({ '#d7413b': '#ffb9a8', '#265cc2': '#b4d3ff', '#138257': '#b5e6be' });

/** Pure. A kite as saved: her lines in thousandths of a square, with room for the tails. */
export function keepable(lines) {
  const all = (lines || []).flatMap(line => line.p); if (all.length < 3) return null;
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), size = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0, .02), dx = (size - (Math.max(...xs) - x0)) / 2, dy = (size - (Math.max(...ys) - y0)) / 2;
  return cleanLines(lines.map(line => ({ c: line.c, p: line.p.map(([x, y]) => [(x - x0 + dx) / size * 1000, (y - y0 + dy) / size * 1000]) })), KEPT_POINTS);
}
export function restoredKite(raw) { const lines = raw?.v === 1 ? cleanLines(raw.lines, KEPT_POINTS) : []; return lines.length ? { v: 1, lines, at: Number(raw.at) || 0 } : null; }
export async function saveKite(lines) { const kept = keepable(lines); if (!kept?.length) return false; try { await db.put('kv', KITE_SAVE, { v: 1, lines: kept, at: Date.now() }); return true; } catch { return false; } }
export async function loadKite() { try { return restoredKite(await db.get('kv', KITE_SAVE)); } catch { return null; } }

/** The cloth between her lines: paper in the colour of the line, two thin sticks behind it. */
export function clothCanvas(mask, color, box) {
  if (typeof document === 'undefined' || !mask) return null;
  const small = document.createElement('canvas'); small.width = mask.w; small.height = mask.h; const g = small.getContext('2d'), data = g.createImageData(mask.w, mask.h);
  for (let n = 0; n < mask.on.length; n++) if (mask.on[n]) data.data[n * 4] = data.data[n * 4 + 1] = data.data[n * 4 + 2] = data.data[n * 4 + 3] = 255; g.putImageData(data, 0, 0);
  const zoom = 6, big = document.createElement('canvas'); big.width = mask.w * zoom; big.height = mask.h * zoom; const c = big.getContext('2d'); c.imageSmoothingEnabled = true; c.drawImage(small, 0, 0, big.width, big.height);
  c.globalCompositeOperation = 'source-atop'; const at = p => [(p[0] - mask.x) / mask.cell * zoom, (p[1] - mask.y) / mask.cell * zoom], a = at([box[0], box[1]]), b = at([box[2], box[3]]);
  const shade = c.createLinearGradient(a[0], a[1], b[0], b[1]); shade.addColorStop(0, '#fffdf4'); shade.addColorStop(1, CLOTH[color] || '#ffe9c4'); c.fillStyle = shade; c.fillRect(0, 0, big.width, big.height);
  c.strokeStyle = 'rgba(150,104,60,.55)'; c.lineWidth = zoom * .55; c.beginPath(); const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; c.moveTo(m[0], a[1]); c.lineTo(m[0], b[1]); c.moveTo(a[0], m[1]); c.quadraticCurveTo(m[0], m[1] - (b[1] - a[1]) * .22, b[0], m[1]); c.stroke();
  return big;
}

/** Her kite as a picture of its own, for places that are not the wind. */
export function kiteCanvas(kite, size = 320) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size; canvas.className = 'her-kite';
  const lines = kite.lines.map(line => ({ c: line.c, p: line.p.map(([x, y]) => [x / 1000, y / 1000]) })), pad = size * .07, k = size - pad * 2, page = p => [pad + p[0] * k, pad + p[1] * k], g = canvas.getContext('2d');
  const read = readSail(lines.map(line => line.p), { hand: [9, 9], least: 0 }), sail = read.kinds.indexOf('sail');
  if (read.mask) { const cloth = clothCanvas(read.mask, lines[sail]?.c, read.box), [x, y] = page([read.mask.x, read.mask.y]); g.drawImage(cloth, x, y, read.mask.w * read.mask.cell * k, read.mask.h * read.mask.cell * k); }
  g.lineCap = g.lineJoin = 'round';
  for (const line of lines) for (const [colour, width] of [['#4b2c25', .062], [line.c, .046]]) { g.strokeStyle = colour; g.lineWidth = size * width; g.beginPath(); line.p.map(page).forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); }
  return canvas;
}
