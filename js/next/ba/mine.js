// Her own things in the mandir: the rangoli she made lies on the floor in front of it, and
// the marigolds she picked at the step are the ones that go to Bhagwan's feet. It only
// watches the puja (js/world/mandir.js); nothing about the puja itself changes here.
import { latestRangoli, loadRangoli, paintRangoli, updateRangoli } from '../rangoli/keep.js';

const ART = 'assets/art/final/';
const img = (src, cls) => { const i = document.createElement('img'); i.src = src; i.alt = ''; i.draggable = false; i.className = cls; return i; };
export function herMandir(stage) {
  if (!stage) return { stop() {} };
  let alive = true, watch = null, left = 0; const scene = stage.querySelector('.mandir-scene'), back = stage.querySelector('.mandir-background'), button = stage.querySelector('.mandir-flower');
  const pile = document.createElement('span'); pile.className = 'nb-picked'; pile.setAttribute('aria-hidden', 'true');
  const show = () => { pile.replaceChildren(...Array.from({ length: Math.min(6, left) }, (_, i) => { const f = img(ART + 'family-home/mandir-flower.webp', 'nb-picked-one'); f.style.setProperty('--i', i); return f; })); pile.dataset.n = left; };
  // Upright, the painting is shorter than the screen: the wall goes on above it and the rug below.
  if (scene && back) back.after(img(ART + 'next/rangoli/mandir-above.webp', 'nb-more-wall'), img(ART + 'next/rangoli/mandir-below.webp', 'nb-more-rug')); stage.classList.add('nb-mandir');
  void latestRangoli().then(r => {
    if (!alive || !r || !scene) return; const mat = document.createElement('canvas'), size = Math.min(720, (scene.clientWidth || innerWidth) * .4); mat.className = 'nb-floor-mat'; mat.setAttribute('role', 'img'); mat.setAttribute('aria-label', 'My rangoli');
    paintRangoli(mat, r, { size, diyas: false }); back.after(img(ART + 'next/rangoli/mandir-floor.webp', 'nb-floor-patch'), mat); stage.classList.add('nb-has-mat');
  }).catch(() => {});
  void loadRangoli().then(s => {
    if (!alive || !s.flowers || !button) return; left = s.flowers; show(); button.append(pile);
    watch = new MutationObserver(list => { const n = list.reduce((a, m) => a + [...m.addedNodes].filter(el => el.classList?.contains('mandir-offered') && el.dataset.fresh).length, 0); if (!n || !left) return; left = Math.max(0, left - n); show(); void updateRangoli(now => { now.flowers = Math.max(0, now.flowers - n); }); });
    for (const feet of stage.querySelectorAll('.mandir-feet')) watch.observe(feet, { childList: true });
  }).catch(() => {});
  return { stop() { alive = false; watch?.disconnect(); } };
}
