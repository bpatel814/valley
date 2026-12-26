// What somebody wants, as a picture she can come back to: never a sentence, and never only a
// number. The number is always there beside the amount it means.
import { GUESTS, goodArt, shopArt } from './plan.js';
const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
function pic(src, cls = '') { const i = el(cls, 'img'); i.src = src; i.alt = ''; i.draggable = false; i.decoding = 'async'; return i; }
const face = who => { const n = el('wk-face'); n.append(pic(GUESTS[who].art(GUESTS[who].look))); return n; };
const EAR = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 27c0-10 7-17 16-17s15 7 15 16c0 12-12 13-12 22 0 5-4 8-8 8s-7-3-8-7" fill="#ffe0bf" stroke="#5b4033" stroke-width="4.5" stroke-linecap="round"/><path d="M28 28c0-6 3-9 8-9s8 4 8 8c0 6-7 6-7 12" fill="none" stroke="#5b4033" stroke-width="4" stroke-linecap="round"/><path d="M12 20c-3 5-3 12 0 17M5 15c-5 8-5 19 0 27" fill="none" stroke="#e8772e" stroke-width="4" stroke-linecap="round"/></svg>';
/** One arrow from each side, tip to tip: these two belong together. */
export const PULL = '<svg viewBox="0 0 200 90" aria-hidden="true"><g fill="#ffd84d" stroke="#7a4a22" stroke-width="6" stroke-linejoin="round"><path class="is-a" d="M8 32H48V14L92 45 48 76V58H8Z"/><path class="is-b" d="M192 32H152V14L108 45 152 76V58H192Z"/></g></svg>';
const num = n => { const s = el('wk-num'); s.textContent = String(n); return s; };
/** An amount as she will build it: rows of five, a clear break after every ten. */
function amount(n, src, cells = n) {
  const box = el('wk-amount'); let ten = null;
  for (let i = 0; i < cells; i++) { if (i % 10 === 0) { ten = el('wk-group'); box.append(ten); } const c = el('wk-dot' + (i < n ? '' : ' is-empty')); if (i < n) c.append(pic(src)); ten.append(c); }
  box.dataset.rows = Math.ceil(cells / 5); return box;
}
const stack = (n, extra = '', ghost = 0) => { const s = el('wk-stack'); for (let i = 0; i < n; i++) s.append(el('wk-block')); if (extra) s.append(el('wk-block ' + extra)); for (let i = 1; i < ghost; i++) s.append(el('wk-block ' + extra)); return s; };

export function wishPicture(job, who) {
  const paper = el('mk-slip-paper wk wk-' + job.skill), good = goodArt(job.good || 'mango');
  if (job.skill === 'count') paper.append(num(job.want), amount(job.want, good));
  else if (job.skill === 'price') paper.append(num(job.want), amount(job.want, shopArt('coin1')));
  else if (job.skill === 'ten') paper.append(num(job.cells), amount(job.cells, good));
  else if (job.skill === 'join') { const row = el('wk-join'), pile = n => { const one = el('wk-pile'), g = el('wk-heap'); g.dataset.n = n; for (let k = 0; k < n; k++) g.append(pic(good)); one.append(g); return one; }; row.append(pile(job.a), Object.assign(el('wk-into'), { innerHTML: PULL }), pile(job.b)); paper.append(row, el('wk-ask')); } // no faces: one beside each heap looked like sharing that is already done
  else if (job.skill === 'ways') { const two = el('wk-two'); two.append(pic(goodArt(job.goods[0])), pic(goodArt(job.goods[1]))); paper.append(two, amount(0, good, job.cells)); }
  else if (job.skill === 'more') {
    // Two towers, as tall as the real amounts: she counts what she sees, so the card must be true.
    const row = el('wk-towers'), one = el('wk-tower'), two = el('wk-tower'), d = job.d; one.append(stack(job.base), face(job.other)); two.append(d > 0 ? stack(job.base, 'is-plus', d) : d < 0 ? stack(job.want, 'is-minus', -d) : stack(job.base), face(who)); row.append(one, two); row.style.setProperty('--tall', Math.max(job.base, job.want)); paper.append(row);
  } else if (job.skill === 'compare') {
    const row = el('wk-towers'), a = el('wk-tower'), b = el('wk-tower'), many = stack(5), few = stack(2); a.append(few); b.append(many); (job.fewest ? a : b).classList.add('is-this'); row.append(a, b); paper.append(row, face(who));
  } else if (job.skill === 'share') {
    // Everything there is, and an empty plate for each of them. How many each gets is hers to find.
    const row = el('wk-plates'); row.dataset.n = job.plates.length; for (const p of job.plates) { const one = el('wk-plate'); one.append(face(p), el('wk-plate-dots')); row.append(one); } paper.append(amount(job.n, good), row);
  }
  else if (job.skill === 'take') { const box = el('wk-hidden'); box.append(pic(shopArt('cloth')), pic(good, 'wk-peek')); paper.append(box, el('wk-ask')); }
  return paper;
}
/** Folded: only the number they said, and their face. */
export function wishFold(job, who) { const f = el('mk-fold'); if (job && job.hide) { f.classList.add('wk-fold'); f.append(num(job.want), Object.assign(el('wk-ear'), { innerHTML: EAR }), face(who)); } else f.append(pic(GUESTS[who].art(GUESTS[who].ask))); return f; }
