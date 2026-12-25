// beckon.js - for a room that is waiting for her to pick something up. When she has stopped,
// the thing gives a small hop. If she is still sitting there the hand comes and does it.
// Less and less often (patience.js), never a word, and gone the moment she touches anything.
import settings from '../state/settings.js';
import { pictureOf } from './entry.js';
import { Patience } from './patience.js';

const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const HOP = [{ transform: 'none' }, { transform: 'scale(1.06,.94)', offset: .2 }, { transform: 'translateY(-12px) rotate(-3deg) scale(1.04)', offset: .5 }, { transform: 'none' }];

/**
 * next(turn) says what is waiting: an element to tap, { el, draw: true } for a page to draw on, or
 * nothing at all while the room is busy. key() is how far she has got.
 */
export function beckon(root, { next, key = () => '', first = 7000, again = 8000 }) {
  const p = new Patience(first, again), hand = pictureOf('assets/art/final/ui/hand.webp'); hand.hidden = true; hand.className = 'next-beckon';
  Object.assign(hand.style, { position: 'absolute', left: '0', top: '0', width: '84px', height: '84px', zIndex: '140', pointerEvents: 'none' }); root.append(hand);
  let was = performance.now(), turn = 0, off = 0, run = null;
  const away = () => { clearTimeout(off); run?.cancel(); run = null; hand.hidden = true; hand.style.display = 'none'; };
  const show = (el, draw) => {
    const o = root.getBoundingClientRect(), b = el.getBoundingClientRect(), x = b.left - o.left + b.width / 2, y = b.top - o.top + b.height * (draw ? .48 : .55), r = Math.min(b.width, b.height) * .2, at = (dx, dy, k = 1) => `translate(${x + dx}px,${y + dy}px) scale(${k})`;
    away(); hand.hidden = false; hand.style.display = ''; hand.style.transform = at(0, 0); const ms = draw ? 2600 : 2000;
    if (!calm()) run = hand.animate?.(draw ? Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI * 2 - Math.PI / 2; return { transform: at(Math.cos(a) * r * 1.2, Math.sin(a) * r, .88), opacity: i && i < 24 ? 1 : 0 }; })
      : [{ transform: at(26, 40), opacity: 0 }, { transform: at(0, 0), opacity: 1, offset: .3 }, { transform: at(0, 0, .82), offset: .45 }, { transform: at(0, 0), offset: .6 }, { transform: at(0, 0, .82), offset: .75 }, { transform: at(0, 0), opacity: 0 }], { duration: ms, easing: draw ? 'linear' : 'ease-in-out' });
    off = setTimeout(away, ms - 20);
  };
  const stir = e => { if (e.type === 'pointerdown' || e.buttons) { p.touch(); away(); } };
  for (const t of ['pointerdown', 'pointermove']) root.addEventListener(t, stir, true);
  const timer = setInterval(() => {
    const now = performance.now(), dt = Math.min(900, now - was), it = next(turn), el = it?.el || it; was = now;
    if (!p.tick(dt, key(), !el?.isConnected || document.hidden || !!document.querySelector('.play-entry-cover,[role="dialog"],dialog[open]'))) return;
    turn++; if (!it.draw && !calm()) el.animate?.(HOP, { duration: 620, iterations: 2, easing: 'ease-out' });
    if (it.draw || p.shown > 1) show(el, it.draw);
  }, 400);
  away(); return { patience: p, stop() { clearInterval(timer); away(); hand.remove(); for (const t of ['pointerdown', 'pointermove']) root.removeEventListener(t, stir, true); } };
}
