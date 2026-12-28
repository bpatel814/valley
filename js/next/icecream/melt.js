// The picture of an order does not just go away: it melts, from the top down, while she works.
// So she sees why it goes and what is going, and the last scoop she needs is the first she has to
// remember. What is left is a puddle in the colours that were in it, with whatever lay on top
// still in it: what they wanted stays to be seen, which came where is hers to keep in mind.
// A touch makes it whole again.
const COLOURS = ['vanilla', 'strawberry', 'chocolate', 'mint', 'blueberry', 'honey', 'salmon', 'mango', 'kesar', 'rose', 'kulfi'];

/** Pure. When each part goes, in ms after she took the cone or cup: the top one first, sooner once she is good at it. */
export function meltTimes(n, level = 1) {
  const step = level <= 2 ? 1700 : level <= 4 ? 1250 : 850, first = level <= 2 ? 1500 : 900;
  return Array.from({ length: n }, (_, i) => ({ from: first + (n - 1 - i) * step, ms: Math.round(step * 1.35) }));
}
/** At the open counter choosing the base means "I’m ready". She could
 * study the whole order as long as she liked. The first look brings back
 * the longer, part-by-part melt. A second one leaves the picture up. */
export function recallTimes(n) {
  return Array.from({ length: n }, (_, i) => ({ from: 110 + (n - i - 1) * 175, ms: 640 }));
}
/** Pure. One puddle a flavour, side by side in an order that never gives the scoops' own order away. */
export function puddles(ids) {
  const all = COLOURS.filter((id) => ids.includes(id)), n = all.length, wide = [0, 80, 56, 47, 40][n] || 36, reach = [0, 0, 30, 41, 48][n] || 52;
  return all.map((id, i) => ({ id, width: wide, x: n > 1 ? Math.round((i / (n - 1) - .5) * reach) : 0 }));
}
/** What melts in this picture, from the bottom up. (Santa's cocoa does not.) */
const partsOf = (stack) => {
  const balls = [...stack.querySelectorAll('.scoop-ball')], swirl = stack.querySelector('.scoop-swirl');
  return balls.length ? balls : swirl ? [swirl] : [...stack.querySelectorAll('.scoop-base[data-part="kulfi"]')];
};
export const melts = (order) => !!order.memory && order.scoops.length > 0;
/** Is any of it gone yet? Before that a touch is not a look. */
export const meltStarted = (order, elapsed) => elapsed > meltTimes(1, order.level)[0].from + 500;

/**
 * Melts the picture in `stack`, `elapsed` ms into it (the counter is drawn again after every
 * scoop, and the melting goes on where it was). `art(id)`: the painting of a part.
 */
export function meltPicture(stack, order, elapsed, art, calm = false, fromMemory = false) {
  const parts = partsOf(stack), times = fromMemory ? recallTimes(parts.length) : meltTimes(parts.length, order.level), ids = parts.map((p) => p.dataset.part.replace('swirl-', ''));
  const play = (el, frames, { from, ms }, easing = 'ease-in') => { if (!el.animate) return void Object.assign(el.style, elapsed >= from + ms ? frames.at(-1) : {}); const a = el.animate(frames, { delay: from, duration: ms, fill: 'both', easing }); a.currentTime = elapsed; };
  const fade = [{ opacity: 1 }, { opacity: 0 }];
  parts.forEach((part, i) => {
    part.style.transformOrigin = '50% 100%';
    play(part, calm ? fade : [{ scale: '1 1', opacity: 1 }, { scale: '1.1 .74', opacity: 1, offset: .35 }, { scale: '1.24 .3', opacity: 1, offset: .8 }, { scale: '1.3 .1', opacity: 0 }], times[i]);
  });
  const pool = Object.assign(document.createElement('span'), { className: 'scoop-pool' });
  for (const { id, width, x } of puddles(ids)) {
    const img = Object.assign(document.createElement('img'), { className: 'scoop-puddle', src: art('melt-' + id), alt: '', draggable: false });
    img.style.setProperty('--w', width);
    img.style.setProperty('--x', x);
    const mine = times.filter((_, i) => ids[i] === id), from = Math.min(...mine.map((t) => t.from)) + 350, end = Math.max(...mine.map((t) => t.from + t.ms));
    play(img, calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ scale: '.1 .1', opacity: 0 }, { scale: '.4 .5', opacity: 1, offset: .2 }, { scale: '1 1', opacity: 1 }], { from, ms: end - from }, 'ease-out');
    pool.append(img);
  }
  // Whatever lay on top slides down with the first scoop and stays in the puddle. (Of the sauce: its bottle.)
  const top = stack.querySelector('.scoop-top'), when = times.at(-1);
  if (top && when) {
    play(top, calm ? fade : [{ translate: '0 0', opacity: 1 }, { translate: '0 60%', opacity: 1, offset: .5 }, { translate: '0 110%', opacity: 0 }], when);
    const lying = Object.assign(document.createElement('img'), { className: 'scoop-puddle-top', src: art(top.dataset.part === 'sauce' ? 'sauce-bottle' : top.dataset.part), alt: '', draggable: false });
    lying.dataset.part = top.dataset.part;
    play(lying, [{ opacity: 0 }, { opacity: 1 }], { from: when.from + when.ms * .7, ms: when.ms * .5 }, 'ease-out');
    pool.append(lying);
  }
  stack.append(pool);
  return Math.max(0, ...times.map((t) => t.from + t.ms));
}
