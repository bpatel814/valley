// What she brought to the party, as pictures: her own ink, her own scoops, her own beats.
// The same picture stands on the home page, flies out of a room's door and is used at the
// party itself, so it is always plainly the thing she made. Each fills a square box.
import { pictureOf } from '../entry.js';
import { LETTER_INKS } from '../ink-paint.js';
import { printMarks } from '../shop/paper.js';
import { BAG_FACE } from '../shop/layout.js';
import { shopArt as goodsArt } from '../shop/plan.js';
import { shopArt as iceArt, swirlArt } from '../../data/ice-cream-shop.js';

const PARTY = 'assets/art/final/next/party/';
export const BAND = Object.freeze({ ba: '#f2645a', dada: '#9a7fe0', mama: '#f5b21f', veer: '#22b89a' });
const box = (cls, html = '') => { const el = document.createElement('span'); el.className = 'pt ' + cls; if (html) el.innerHTML = html; return el; };
const path = p => p.length === 1 ? `M${p[0][0]} ${p[0][1]}h.1` : 'M' + p.map(q => q[0] + ' ' + q[1]).join('L');
const stroke = (p, c, w) => `<path d="${path(p)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** The space her lines take up on their page, never thinner than a finger. */
export function boundsOf(lines) {
  const all = lines.flatMap(l => l.p), xs = all.map(q => q[0]), ys = all.map(q => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { x: x0, y: y0, w: Math.max(12, x1 - x0), h: Math.max(12, y1 - y0) };
}
/** The inside of a shape she closed keeps the pale wash of its crayon, as on the page where she drew it. */
const pale = c => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * .38 + 255 * .62).toString(16).padStart(2, '0')).join('');
export const isClosed = p => { if (p.length < 8) return false; const b = boundsOf([{ p }]), a = p[0], z = p.at(-1); return Math.hypot(a[0] - z[0], a[1] - z[1]) < Math.max(8, (b.w + b.h) * .11) && b.w > 12.5 && b.h > 12.5; };
const wash = l => isClosed(l.p) ? `<path d="${path(l.p)}Z" fill="${pale(l.c)}"/>` : '';
export function pictureSVG(lines, { pad = 7, edge = true } = {}) {
  const b = boundsOf(lines), s = Math.max(b.w, b.h) + pad * 2, x = b.x + b.w / 2 - s / 2, y = b.y + b.h / 2 - s / 2, w = Math.max(3.4, s * .062);
  return `<svg viewBox="${x.toFixed(1)} ${y.toFixed(1)} ${s.toFixed(1)} ${s.toFixed(1)}" aria-hidden="true">${edge ? lines.map(l => stroke(l.p, '#fffdf6', w * 1.9)).join('') + lines.map(wash).join('') : ''}${lines.map(l => stroke(l.p, l.c, w)).join('')}</svg>`;
}
export function letterSVG(strokes, i = 0, colour = LETTER_INKS[i % LETTER_INKS.length]) {
  return `<svg viewBox="-6 -6 112 112" aria-hidden="true">${strokes.map(p => stroke(p, '#fffdf6', 17)).join('')}${strokes.map(p => stroke(p, colour, 10)).join('')}</svg>`;
}

const MAKE = {
  word: m => { const el = box('pt--word'), row = document.createElement('span'); row.className = 'pt-letters'; row.innerHTML = m.letters.map((l, i) => `<i>${letterSVG(l, i)}</i>`).join(''); el.append(pictureOf(PARTY + 'banner.webp'), row); return el; },
  picture: m => box('pt--picture', pictureSVG(m.lines)),
  tune: m => box('pt--tune', m.beats.map(b => `<i style="--who:${BAND[b.who]}"></i>`).join('')),
  cone: m => {
    const el = box('pt--cone'), stack = document.createElement('span'); stack.className = 'pt-stack'; stack.dataset.base = m.base; stack.style.setProperty('--layers', m.scoops.length);
    stack.append(pictureOf(iceArt(m.base), 'pt-base')); m.scoops.forEach((id, i) => { const s = pictureOf(iceArt(id), 'pt-scoop'); s.style.setProperty('--level', i); stack.append(s); });
    if (m.swirl) stack.append(pictureOf(swirlArt(m.swirl.flavor, m.swirl.coils), 'pt-swirl')); if (m.topping) stack.append(pictureOf(iceArt(m.topping), 'pt-top')); el.append(stack); return el;
  },
  bag: m => { const el = box('pt--bag'), bag = document.createElement('span'), ink = document.createElement('canvas'); bag.className = 'pt-bag'; Object.assign(ink.style, { left: BAG_FACE.x * 100 + '%', top: BAG_FACE.y * 100 + '%', width: BAG_FACE.w * 100 + '%', height: BAG_FACE.h * 100 + '%' }); bag.append(pictureOf(goodsArt('bag')), ink); el.append(bag); printMarks(ink, m.marks || [], { width: 200, height: 130 }); return el; },
  kite: m => {
    const el = box('pt--kite'); // its cloth is worked out by the draw room's own hand, fetched when there is a kite to show
    void import('../draw/kite.js').then(({ kiteCanvas }) => el.append(kiteCanvas({ lines: m.lines.map(l => ({ c: l.c, p: l.p.map(([x, y]) => [x * 10, y * 10]) })) }, 440))).catch(() => { el.innerHTML = pictureSVG(m.lines); }); return el;
  },
};
export const thing = (kind, made) => MAKE[kind](made);
