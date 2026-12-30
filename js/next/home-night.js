// The home page while the valley sleeps. Loaded when the moon lantern is touched, never
// before. Two things of hers come out: the drawings she set off at New Year open again in the
// sky, slowly and without bangs, one for each touch; and the book of her day lies in the snow
// beside her shop, when there is anything to read in it.
import router from '../world/router.js';
import { prefersReducedMotion } from '../world/scene.js';
import sfx from '../audio/sfx.js';
import { pictureOf } from './entry.js';

const ART = 'assets/art/final/';
export function openNight(home) {
  const root = home.root, scene = home._scenes[0], stops = []; let alive = true;
  const here = () => alive && home.root === root && root.classList.contains('is-night');
  const drawings = home._now?.party?.sky || [];
  if (drawings.length) void import('./party/sparks.js').then(({ default: Sparks }) => {
    if (!here()) return;
    const canvas = document.createElement('canvas'); canvas.className = 'next-sky'; canvas.setAttribute('aria-hidden', 'true'); scene.el.querySelector('.next-stars').after(canvas);
    const sparks = new Sparks(canvas, { calm: prefersReducedMotion() }); let n = drawings.length - 1;
    const open = (x, y) => { if (home._page) return; const w = canvas.clientWidth, h = canvas.clientHeight; sparks.burst(drawings[n++ % drawings.length], { x, y, size: Math.min(w * .36, h * .3), hang: 3200, most: 180 }); };
    const touch = event => { const box = canvas.getBoundingClientRect(), y = event.clientY - box.top; if (event.button || event.target.closest?.('button, dialog') || y > box.height * .5) return; open(event.clientX - box.left, y); };
    root.addEventListener('pointerdown', touch); const first = setTimeout(() => open(canvas.clientWidth * .3, canvas.clientHeight * .17), 1900);
    stops.push(() => { clearTimeout(first); root.removeEventListener('pointerdown', touch); sparks.destroy(); canvas.remove(); });
  }).catch(() => {});
  void import('./day/save.js').then(async ({ tonight }) => {
    const book = await tonight(); if (!book || !here() || !home._open('day-book')) return;
    const { emblem, PAPER } = await import('./day/book.js'); if (!here()) return;
    const el = document.createElement('button'), body = document.createElement('span'), cover = document.createElement('span'); el.type = 'button'; el.className = 'next-daybook'; el.dataset.room = 'day-book'; el.setAttribute('aria-label', 'The book of my day'); body.className = 'next-body';
    cover.className = 'next-daybook-cover'; const [x, y, rx, ry] = PAPER.shut; Object.assign(cover.style, { left: (x - rx) * 100 + '%', top: (y - ry) * 100 + '%', width: rx * 200 + '%', height: ry * 200 + '%' });
    const name = book.name, page = book.pages[book.silly], best = page?.marks?.length || page?.own?.length ? page : book.pages.find(p => p.marks.length), marks = name ? name.marks : best ? emblem(best) : [];
    if (marks.length) cover.innerHTML = coverSVG(marks, name ? Math.max(.6, name.wide || 3) : 0);
    body.append(pictureOf(ART + 'next/day/shut.webp'), cover); el.append(body);
    el.addEventListener('click', () => { if (home._leaving || router.isMoving()) return; home._leaving = true; sfx.play('chime'); void router.go('day-book').then(moved => { if (!moved) home._leaving = false; }); });
    scene.field.append(el); home._spots.push({ scene: 'home', id: 'daybook', el }); home.arrange();
    if (!prefersReducedMotion()) body.animate?.([{ transform: 'translateY(26%) scale(.7)', opacity: 0 }, { transform: 'translateY(-5%) scale(1.04)', opacity: 1, offset: .6 }, { transform: 'none' }], { duration: 620, easing: 'ease-out' });
    stops.push(() => { el.remove(); home._spots = home._spots.filter(s => s.el !== el); });
  }).catch(() => {});
  return () => { alive = false; for (const stop of stops.splice(0)) stop(); };
}
/** Her name as she wrote it (`wide` is its shape), or the silliest thing she drew. Pure. */
export function coverSVG(marks, wide = 0) {
  const at = wide ? ([px, py]) => [px * wide, py] : p => p, all = marks.flatMap(m => m.p.map(at)); if (!all.length) return '';
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, thick = Math.max(w, h, 60) * .055;
  const line = m => { const p = m.p.map(at).map(q => q.map(v => Math.round(v * 10) / 10)); return `<path d="M${p.map(q => q.join(' ')).join('L')}${p.length < 2 ? 'h.1' : ''}" stroke="${/^#[0-9a-f]{6}$/i.test(m.c) ? m.c : '#873860'}"/>`; };
  return `<svg viewBox="${x0 - thick} ${y0 - thick} ${w + thick * 2} ${h + thick * 2}" fill="none" stroke-width="${thick}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${marks.filter(m => m.p.length).map(line).join('')}</svg>`;
}
export default openNight;
