// Rayna's own jar: one thing, in one place, with her face on it. What the shop earns goes from
// the till into it, it fills up to the neck, and beside it is the thing she is saving for.
import { shopArt } from './plan.js';
import { treatCost } from './numbers.js';
const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
function pic(src, cls = '') { const i = el(cls, 'img'); i.src = src; i.alt = ''; i.draggable = false; i.decoding = 'async'; return i; }

const GLASS = 'assets/art/final/ice-cream-shop/tip-jar.webp';

/** Where each coin lies in the jar, as shares of its width: they settle like real ones. */
export function pileOf(cost) {
  const per = cost <= 10 ? 3 : cost <= 20 ? 5 : 6, d = (cost <= 10 ? .8 : .86) / per, out = [];
  for (let row = 0; out.length < cost; row++) { const n = per - row % 2; for (let k = 0; k < n && out.length < cost; k++) out.push({ x: .5 + (k - (n - 1) / 2) * d, y: d * (.5 + row * .86), d }); }
  return out;
}
/** A place for every coin it will take, and the coins that are there. */
function fillJar(box, pile, have) {
  box.replaceChildren(...pile.map((p, i) => { const c = el('mk-jar-coin' + (i < have ? ' is-in' : '')); Object.assign(c.style, { left: (p.x - p.d / 2) * 100 + '%', bottom: (p.y - p.d / 2) * 100 + '%', width: p.d * 100 + '%', rotate: (i * 67) % 50 - 25 + 'deg' }); c.append(pic(shopArt('coin1'))); return c; }));
}
export class Jar {
  constructor(shop) {
    this.shop = shop; this.el = el('mk-jar'); this.coins = el('mk-jar-coins'); this.num = el('mk-jar-num'); const face = el('mk-jar-face'); face.append(pic(shopArt('keeper-hello')));
    this.el.append(pic(GLASS, 'mk-jar-glass'), this.coins, face, this.num); this.goal = el('mk-goal'); this.goal.append(pic(''));
    this.el.addEventListener('pointerdown', () => this.rattle()); this.draw();
  }
  get cost() { return treatCost(this.shop.nums.things.length); }
  get full() { return this.shop.nums.bank >= this.cost; }
  /** What she chose to save for. */
  get dream() { return this.shop.nums.goal || null; }
  draw(n = this.shop.nums.bank) {
    this.pile = pileOf(this.cost); this.shown = Math.min(n, this.cost); const dream = this.dream;
    fillJar(this.coins, this.pile, this.shown);
    this.goal.hidden = !dream; if (dream) this.preview(dream); this.count(n);
  }
  preview(id) { const src = shopArt('thing-' + id); if (!this.goal.firstChild.src.endsWith(src)) this.goal.firstChild.src = src; }
  count(n) { this.num.textContent = String(n); this.num.classList.toggle('is-on', n > 0); }
  mouth() { const r = this.shop.L.jar; return { x: r.x + r.w / 2, y: r.y + r.h * .1 }; }
  /** In they go, one behind the other. More than it holds waits on top of the pile for next time. */
  async add(n, from, leaves = () => {}) {
    const s = this.shop, start = this.shop.nums.bank - n, gap = Math.max(60, 150 - n * 8), size = Math.max(26, s.L.jar.w * .3);
    this.draw(start);
    await Promise.all(Array.from({ length: n }, async (_, i) => {
      await s.wait(i * gap); if (!s.alive) return; const c = pic(shopArt('coin1'), 'mk-fly'); c.style.width = size + 'px'; s.air.append(c); leaves(i);
      await s.fly(c, Array.isArray(from) ? from[i] : from, this.mouth(), { ms: 430, arc: s.H * .12, spin: 300, scale: .8 }); c.remove(); if (!s.alive) return;
      const home = this.coins.children[start + i]; if (home) home.classList.add('is-in', 'is-new'); this.shown = Math.min(this.cost, start + i + 1); this.count(start + i + 1); s.play('shop_coin'); s.hop(this.num, 'pulse');
    }));
    if (s.alive) { s.hop(this.el, 'pulse'); if (this.shown < this.cost) s.hop(this.goal, 'pulse'); } await s.wait(450);
  }
  rattle() { const s = this.shop; if (!s.alive || s.bench?.held) return; s.play('shop_jar'); s.hop(this.el, 'shake'); this.coins.querySelectorAll('.is-in').forEach((c, i) => setTimeout(() => s.alive && s.hop(c.firstChild, 'pulse'), i * 30)); setTimeout(() => s.alive && s.hop(this.goal, 'pulse'), 260); }
}
