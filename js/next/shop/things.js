// What her jar buys. Each thing she saved for stays in the shop and does something when touched.
import { shopArt } from './plan.js';
const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
function pic(src, cls = '') { const i = el(cls, 'img'); i.src = src; i.alt = ''; i.draggable = false; i.decoding = 'async'; return i; }

// Where they stand: middle x, y of the foot (or the hook), width, as shares of the room painting.
// The best places come first and go to what she saved for first. They are clear of the Home door,
// the two round buttons, the till, and whoever is at the counter.
const HUNG = new Set(['parrot', 'disco', 'lantern', 'chime']);
const PLACES = {
  wide: { hung: [[.3, .062, .1], [.405, .066, .078], [.757, .058, .072], [.815, .1, .056]],
    stands: [[.325, .604, .1], [.422, .604, .1], [.752, .604, .078], [.898, .455, .09], [.1, .345, .08], [.152, .152, .075], [.83, .604, .075], [.9, .604, .075]] },
  tall: { hung: [[.395, .055, .155], [.215, .075, .105], [.62, .05, .1], [.755, .062, .09]],
    stands: [[.89, .55, .165], [.425, .55, .1], [.905, .405, .135], [.075, .345, .125], [.075, .243, .125], [.77, .55, .105], [.213, .4, .115], [.6, .55, .1]] },
};
// For her left hand the till, the round buttons and the Home door change sides, and so do her things.
// Not simply mirrored: the shelves are painted, and the Home door stands further in.
const LEFT = {
  wide: { hung: [[.7, .062, .1], [.595, .066, .078], [.243, .058, .072], [.185, .1, .056]],
    stands: [[.675, .604, .1], [.578, .604, .1], [.248, .604, .078], [.102, .455, .09], [.1, .345, .08], [.152, .152, .075], [.17, .604, .075], [.1, .604, .075]] },
  tall: { hung: [[.605, .055, .155], [.27, .075, .105], [.38, .05, .1], [.14, .083, .1]],
    stands: [[.11, .55, .165], [.575, .55, .1], [.075, .437, .11], [.075, .243, .125], [.25, .55, .1], [.4, .55, .1], [.787, .4, .1], [.075, .34, .09]] },
};
/** Its own place for good: the first hung thing hangs where the first hung thing hangs, and so on. */
export function placeOf(id, owned, tall, left = false) {
  const hung = HUNG.has(id), mine = owned.filter(t => HUNG.has(t) === hung), P = (left ? LEFT : PLACES)[tall ? 'tall' : 'wide'][hung ? 'hung' : 'stands'], [x, y, w] = P[Math.max(0, mine.indexOf(id)) % P.length];
  return { x, y, w, hung };
}
export class Things {
  constructor(shop) { this.shop = shop; this.layer = el('mk-things'); this.items = new Map(); }
  place(room, tall) {
    this.room = room; this.tall = tall;
    for (const id of this.shop.nums.things) {
      let n = this.items.get(id); if (!n) { n = el('mk-thing', 'button'); n.type = 'button'; n.setAttribute('aria-label', id); n.dataset.id = id; n.append(pic(shopArt('thing-' + id))); n.addEventListener('pointerdown', () => { this.act(id); if (this.shop.phase !== 'treat') this.shop.touched(true); }); this.items.set(id, n); this.layer.append(n); }
      const { x, y, w, hung } = placeOf(id, this.shop.nums.things, tall, !!this.shop.left), px = room.w * w; n.classList.toggle('is-hung', hung); n.classList.toggle('is-counter', !hung && y > .5); n.classList.toggle('is-newest', this.fresh === id);
      Object.assign(n.style, { width: px + 'px', left: room.x + room.w * x - px / 2 + 'px', top: hung ? room.y + room.h * y + 'px' : '', bottom: hung ? '' : this.layerH() - (room.y + room.h * y) - 3 + 'px' });
    }
  }
  layerH() { return this.shop.H; }
  /** Each has one clear thing it does, and whoever is at the counter notices. */
  act(id, node = null) {
    const s = this.shop, n = node || this.items.get(id); if (!n || !s.alive) return; if (!node && this.fresh === id) { this.fresh = null; n.classList.remove('is-newest'); } const img = n.firstChild; const go = (frames, o) => { if (!s.calm() && img.animate) img.animate(frames, o); };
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
