// What her coins buy. Every coin goes into a tray of ten on the counter; a full tray buys
// one thing for the shop, she chooses which, and it stays and does something when touched.
import { shopArt } from './plan.js';
import { THINGS, treatCost, treatsOffered } from './numbers.js';
const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
function pic(src, cls = '') { const i = el(cls, 'img'); i.src = src; i.alt = ''; i.draggable = false; i.decoding = 'async'; return i; }

// Where each one lives: middle x, y of its foot (or its hook), width, as shares of the room painting.
const PLACES = {
  wide: { parrot: [.262, .075, .085, 'hang'], disco: [.615, .06, .072, 'hang'], lantern: [.215, .1, .06, 'hang'], chime: [.79, .1, .055, 'hang'],
    radio: [.115, .152, .082], train: [.4, .604, .105], fishbowl: [.8, .604, .088], gumballs: [.262, .604, .066], catbed: [.93, .604, .115], bubbles: [.735, .604, .088], pinwheels: [.68, .604, .07], dholak: [.055, .604, .092] },
  tall: { parrot: [.2, .055, .13, 'hang'], disco: [.62, .05, .115, 'hang'], lantern: [.12, .1, .09, 'hang'], chime: [.8, .07, .08, 'hang'],
    radio: [.06, .12, .11], train: [.43, .55, .15], fishbowl: [.9, .55, .13], gumballs: [.33, .55, .1], catbed: [.93, .415, .15], bubbles: [.77, .55, .13], pinwheels: [.66, .55, .1], dholak: [.06, .425, .13] },
};
export class Things {
  constructor(shop) { this.shop = shop; this.layer = el('mk-things'); this.items = new Map(); }
  place(room, tall) {
    this.room = room; this.tall = tall;
    for (const id of this.shop.nums.things) {
      let n = this.items.get(id); if (!n) { n = el('mk-thing', 'button'); n.type = 'button'; n.setAttribute('aria-label', id); n.dataset.id = id; n.append(pic(shopArt('thing-' + id))); n.addEventListener('pointerdown', () => this.act(id)); this.items.set(id, n); this.layer.append(n); }
      const [x, y, w, how] = PLACES[tall ? 'tall' : 'wide'][id], px = room.w * w; n.classList.toggle('is-hung', how === 'hang');
      Object.assign(n.style, { width: px + 'px', left: room.x + room.w * x - px / 2 + 'px', top: how === 'hang' ? room.y + room.h * y + 'px' : '', bottom: how === 'hang' ? '' : this.layerH() - (room.y + room.h * y) - 3 + 'px' });
    }
  }
  layerH() { return this.shop.H; }
  /** Each has one clear thing it does, and whoever is at the counter notices. */
  act(id) {
    const s = this.shop, n = this.items.get(id); if (!n || !s.alive) return; const img = n.firstChild; const go = (frames, o) => { if (!s.calm() && img.animate) img.animate(frames, o); };
    const swing = [{ rotate: '0deg' }, { rotate: '13deg' }, { rotate: '-11deg' }, { rotate: '7deg' }, { rotate: '-4deg' }, { rotate: '0deg' }];
    if (id === 'parrot') { s.play('beep'); go([{ translate: '0 0' }, { translate: '0 -9%' }, { translate: '0 0' }, { translate: '0 -9%' }, { translate: '0 0' }], { duration: 520 }); const last = s.lastNumber; if (last) setTimeout(() => s.alive && s.number(last), 380); }
    else if (id === 'radio') { s.play('mandir_dhol'); go([{ scale: 1 }, { scale: '1.08 .94' }, { scale: 1 }], { duration: 300, iterations: 6 }); s.dance(1900); this.puff(n, '#e2463f', 4, 'note'); }
    else if (id === 'disco') { s.play('jingle'); go([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 2600, easing: 'linear' }); s.root.classList.add('is-disco'); clearTimeout(this.lights); this.lights = setTimeout(() => s.root?.classList.remove('is-disco'), 4200); s.dance(4000); }
    else if (id === 'fishbowl') { s.play('splash'); go([{ scale: 1 }, { scale: '1.06 .95' }, { scale: '.97 1.05' }, { scale: 1 }], { duration: 480 }); this.puff(n, '#d8f3ff', 5, 'bubble'); }
    else if (id === 'gumballs') { s.play('shop_rattle'); go(swing, { duration: 420 }); this.ball(n); }
    else if (id === 'lantern') { s.play('ding'); go(swing, { duration: 1500 }); s.root.classList.toggle('is-lamplight'); clearTimeout(this.lamp); this.lamp = setTimeout(() => s.root?.classList.remove('is-lamplight'), 9000); }
    else if (id === 'catbed') { s.play(this.purr = !this.purr ? 'purr' : 'meow'); go([{ scale: 1 }, { scale: '1.06 .93' }, { scale: '.97 1.06' }, { scale: 1 }], { duration: 900 }); }
    else if (id === 'bubbles') { s.play('bubble'); go([{ scale: 1 }, { scale: '1.12 .88' }, { scale: 1 }], { duration: 300, iterations: 3 }); this.blow(n); }
    else if (id === 'chime') { s.play('twinkle'); go(swing, { duration: 1700 }); }
    else if (id === 'pinwheels') { s.play('whoosh'); go([{ rotate: '0deg' }, { rotate: '-9deg' }, { rotate: '8deg' }, { rotate: '-5deg' }, { rotate: '0deg' }], { duration: 900 }); this.puff(n, '#ffd84d', 5, 'spark'); }
    else if (id === 'train') { s.play('patter'); const d = s.W * .7; if (!s.calm() && n.animate) { n.style.zIndex = 5; n.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${d}px)`, offset: .5 }, { transform: `translateX(${-s.W}px)`, offset: .5001 }, { transform: 'translateX(0)' }], { duration: 2800, easing: 'linear' }).finished.catch(() => {}).finally(() => { n.style.zIndex = ''; }); } }
    else if (id === 'dholak') { s.play('mandir_dhol'); go([{ rotate: '0deg' }, { rotate: '-7deg' }, { rotate: '6deg' }, { rotate: '0deg' }], { duration: 260, iterations: 2 }); s.dance(700); }
  }
  spot(n) { const r = n.getBoundingClientRect(), o = this.shop.root.getBoundingClientRect(); return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height * .35, w: r.width }; }
  puff(n, color, count, kind) { if (this.shop.calm()) return; const c = this.spot(n); for (let i = 0; i < count; i++) { const p = el('mk-puff is-' + kind); p.style.setProperty('--c', color); p.style.left = c.x + 'px'; p.style.top = c.y + 'px'; this.shop.air.append(p); p.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(${(i - count / 2) * 24}px,${-90 - (i % 3) * 34}px) scale(1.1)`, opacity: 0 }], { duration: 1100 + i * 90, delay: i * 90, easing: 'ease-out' }).finished.catch(() => {}).finally(() => p.remove()); } }
  /** Real bubbles: they drift over the counter and she can pop every one. */
  blow(n) {
    const c = this.spot(n), s = this.shop; if (s.calm()) return;
    for (let i = 0; i < 6; i++) { if (s.air.querySelectorAll('.mk-bubble').length > 14) return; const b = el('mk-bubble'), size = 54 + (i * 37) % 52, dx = (Math.random() - .5) * s.W * .7, up = Math.min(c.y - 40, 160 + Math.random() * 260); Object.assign(b.style, { left: c.x + 'px', top: c.y + 'px', width: size + 'px', height: size + 'px' }); s.air.append(b); const a = b.animate([{ transform: 'translate(-50%,-50%) scale(.2)' }, { transform: `translate(${dx * .3}px,${-up * .4}px) scale(1)`, offset: .25 }, { transform: `translate(${dx}px,${-up}px) scale(1.05)` }], { duration: 5200 + i * 500, delay: i * 160, easing: 'ease-out', fill: 'backwards' }); const pop = e => { e?.stopPropagation(); a.cancel(); b.remove(); }; b.addEventListener('pointerdown', e => { s.play('pop'); const r = b.getBoundingClientRect(), o = s.root.getBoundingClientRect(), q = el('mk-puff is-ring'); q.style.left = r.left - o.left + r.width / 2 + 'px'; q.style.top = r.top - o.top + r.height / 2 + 'px'; s.air.append(q); q.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(2.6)', opacity: 0 }], { duration: 260 }).finished.catch(() => {}).finally(() => q.remove()); pop(e); }); a.finished.then(() => b.remove()).catch(() => {}); }
  }
  ball(n) { const s = this.shop, c = this.spot(n); if (s.calm()) return; const b = el('mk-gumball'), colors = ['#e2463f', '#f6c945', '#2f9e62', '#2f7fd0', '#8a4fd0', '#f08ab4']; b.style.setProperty('--c', colors[(this.gum = (this.gum || 0) + 1) % 6]); s.air.append(b); const y = s.L.counter + 22; b.animate([{ transform: `translate(${c.x}px,${c.y + 40}px)` }, { transform: `translate(${c.x + 30}px,${y}px)`, offset: .2 }, { transform: `translate(${c.x + 90}px,${y - 34}px)`, offset: .32 }, { transform: `translate(${c.x + 150}px,${y}px)`, offset: .44 }, { transform: `translate(${s.W + 40}px,${y + 8}px)` }], { duration: 2200, easing: 'linear' }).finished.catch(() => {}).finally(() => b.remove()); setTimeout(() => s.play('shop_roll'), 420); }
  destroy() { clearTimeout(this.lights); clearTimeout(this.lamp); this.layer.remove(); }
}

/** Her coins in their tray of ten (or two of them), on the counter. */
export class Bank {
  constructor(shop) { this.shop = shop; this.el = el('mk-bank'); this.draw(shop.nums.bank); }
  get cost() { return treatCost(this.shop.nums.things.length); }
  draw(n) { const cost = this.cost; this.el.dataset.tens = cost / 10; this.el.replaceChildren(...Array.from({ length: cost / 10 }, (_, t) => { const f = el('mk-bank-ten'); for (let i = 0; i < 10; i++) { const c = el('mk-bank-well'); if (t * 10 + i < n) c.append(pic(shopArt('coin1'))); f.append(c); } return f; })); this.shown = Math.min(n, cost); }
  wells() { return [...this.el.querySelectorAll('.mk-bank-well')]; }
  /** New coins drop in one after another; the voice says how many there are now. */
  async drop(count, from) {
    const s = this.shop, wells = this.wells();
    for (let i = 0; i < count; i++) {
      const w = wells[this.shown]; if (!w || !s.alive) break; this.shown++; const c = pic(shopArt('coin1'), 'mk-bank-fly'); s.air.append(c); const to = s.centre(w);
      void s.fly(c, from, to, { ms: 330, arc: 90, spin: 200, scale: .8 }).then(() => { c.remove(); if (w.isConnected && !w.firstChild) w.append(pic(shopArt('coin1'))); s.hop(w, 'pulse'); s.play('shop_coin'); }); await s.wait(110);
    }
    await s.wait(380);
  }
}
export { THINGS, treatCost, treatsOffered };
