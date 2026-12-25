// crayon-box.js - the painted crayon in any colour. One picture, tinted once per colour, so the
// box looks like the crayons in the rest of the new Valley.
const SOURCE = 'assets/art/final/riverlight/red.webp', made = new Map();
let source = null;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/** Pure. The painted red crayon's pixels in another colour: its light and shade are kept. */
export function tint(data, colour) {
  const MID = 96;                                    // how light the red wax is in the painting
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2], light = .299 * r + .587 * g + .114 * b, [R, G, B] = colour((i / 4));
    // Dark outline stays the outline; the wax and its stripes take the colour; the shine stays a shine.
    const k = light / MID, white = Math.max(0, Math.min(1, (k - 1) / 1.7)), dim = Math.min(1, k * 1.04);
    data[i] = (R + (255 - R) * white) * dim; data[i + 1] = (G + (255 - G) * white) * dim; data[i + 2] = (B + (255 - B) * white) * dim;
  }
  return data;
}
const BOW = ['#ef5a5a', '#f59a3c', '#f2cf3f', '#4fc38a', '#5aa9e6', '#9a7fe0'].map(rgb);

/** A canvas with the crayon in it. `kind` is a colour, or 'rainbow'. It fills in when the picture is ready. */
export function crayon(kind) {
  const face = document.createElement('canvas'); face.width = 150; face.height = 150; face.className = 'crayon-face'; face.setAttribute('aria-hidden', 'true');
  const put = from => { try { face.getContext('2d').drawImage(from, 0, 0); } catch { /* the swatch behind it still shows the colour */ } };
  if (made.has(kind)) { put(made.get(kind)); return face; }
  source ||= new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = fail; img.src = SOURCE; });
  source.then(img => {
    if (!made.has(kind)) {
      const c = document.createElement('canvas'); c.width = c.height = 150; const g = c.getContext('2d', { willReadFrequently: true }), k = 146 / Math.max(img.width, img.height);
      g.drawImage(img, (150 - img.width * k) / 2, (150 - img.height * k) / 2, img.width * k, img.height * k); const data = g.getImageData(0, 0, 150, 150), one = kind === 'rainbow' ? null : rgb(kind);
      // The crayon lies on the diagonal, so the rainbow runs along it.
      tint(data.data, one ? () => one : n => { const t = Math.max(0, Math.min(.999, ((n % 150) + Math.floor(n / 150)) / 300)) * 1.3 - .15, at = Math.max(0, Math.min(BOW.length - 1.001, t * (BOW.length - 1))), a = BOW[Math.floor(at)], b = BOW[Math.floor(at) + 1], f = at % 1; return a.map((v, j) => v + (b[j] - v) * f); });
      g.putImageData(data, 0, 0); made.set(kind, c);
    }
    put(made.get(kind));
  }).catch(() => {});
  return face;
}
