// The register: she makes the price, they pay it, and she sees whether it is all there.
import { shopArt } from '../shop/plan.js';
import { moodFor, planPay, afterPay, DEAREST } from './toys.js';
import { coinSpots } from './layout.js';
import { onPress } from '../shop/press.js';
import { ART, el, pic, button, put, mid } from './bits.js';

/** A price on a string, with the number on it. */
export function tagEl(n) { const t = el('tm-tag'), b = el('tm-tag-num', 'b'); b.textContent = n; t.append(pic(shopArt('tag')), b); return t; }

export const Counter = {
  buildCounter(add) {
    this.tray = add('tm-tray'); this.places = Array.from({ length: DEAREST }, (_, i) => { const p = button('tm-place', 'Coin ' + (i + 1)); p.append(pic(shopArt('coin1')), pic(ART + 'button.webp', 'tm-fake')); onPress(p, () => this.placeTapped(i)); this.tray.append(p); return p; });
    this.num = el('tm-num'); this.glass.append(this.num); this.ok = button('tm-ok', 'That is the price'); this.ok.innerHTML = this.check; this.world.append(this.ok); onPress(this.ok, () => this.priceMade());
  },
  placeTray() { const S = coinSpots(this.L.tray); this.places.forEach((p, i) => put(p, S[i])); put(this.ok, this.L.tick); },
  /** What each place looks like: open, a coin, a button, or not there at all. */
  showTray(n = 0, has = () => '') { this.places.forEach((p, i) => { p.className = 'tm-place' + (i < n ? ' is-open ' + has(i) : ''); }); },
  setNum(n, name = 'pulse') { this.num.textContent = n || ''; this.num.classList.toggle('is-on', !!n); if (n) this.hop(this.num, name); },

  // ------------------------------------------------------------------ how much is it?
  /** Every push of the red button is one more coin. They hear the number too, and it shows. */
  async price(toy) {
    this.sale = toy; this.made = 0; this.mood = null; this.setPhase('price'); this.showTray(); this.setNum(0); this.root.classList.remove('is-full'); this.pose('pay'); this.setWish([]); this.liveTag(null); void this.say('toy_price');
    if (this.s.toys.length < 4) { await this.wait(1100); if (this.phase === 'price' && this.sale === toy && !this.made) { this.hand.show(mid(this.L.button)); } }
  },
  /** One coin more: out of the red button, or out of their own hand when she touches them. */
  more(from = null) {
    if (this.phase !== 'price') return; if (this.made >= DEAREST) { this.play('buzz'); this.hop(this.num, 'shake'); this.flop(); return; }
    this.setPrice(this.made + 1); this.drop(this.made - 1, from); this.play('shop_count'); void this.say('mkt_count_' + this.made);
  },
  /** Out of the red button comes a coin and falls into its place: one push, one coin more. */
  drop(i, from) {
    const a = from || mid(this.L.button), b = this.coinBox(i), to = mid(b), w = b.w, c = pic(shopArt('coin1'), 'tm-fly'), k = (p, z = '') => `translate(${p.x - w / 2}px,${p.y - w / 2}px) ${z}`; c.style.width = w + 'px'; this.air.append(c);
    void this.move(c, [{ transform: k(a, 'scale(.4)') }, { transform: k({ x: a.x + (to.x - a.x) * .35, y: a.y - this.H * .04 }, 'scale(1.2) rotate(120deg)'), offset: .3 }, { transform: k(to, 'rotate(360deg)') }], 420, { easing: 'ease-in' }).then(() => { c.remove(); if (this.phase === 'price' && i < this.made) { this.places[i].classList.add('is-in'); this.hop(this.places[i]); } }); this.places[i].classList.remove('is-in');
  },
  setPrice(n) { this.made = n; this.setNum(n); this.showTray(n, () => 'is-in'); this.root.classList.toggle('is-full', n >= DEAREST); this.liveTag(n); this.hop(this.stand.firstChild, 'hop'); this.root.classList.add('has-price'); this.react(moodFor(n)); },
  /** Three coins, and they dance. Fifteen, and their hair stands up. Twenty, and over they go. */
  react(mood) {
    this.friendPic.style.rotate = mood === 'flop' ? '' : Math.max(0, Math.min(15, (this.made - 4) * 1.3)) + 'deg'; // with every coin they lean back a bit further
    if (mood === 'shock') { this.friend.style.setProperty('--shiver', Math.max(0, this.made - 12)); this.friend.classList.add('is-shivering'); } else this.friend.classList.remove('is-shivering');
    if (mood === this.mood) { this.hop(this.friendPic, mood === 'happy' ? 'hop' : 'pulse'); return; } this.mood = mood; if (mood === 'flop') { this.flop(); return; }
    this.pose(mood); this.hop(this.friendPic, 'hop'); this.play({ happy: 'giggles', ask: 'pop', look: 'shop_hmm', shock: 'stretch' }[mood]);
  },
  flop() { this.pose('flop'); this.play('fall_whistle'); void this.wait(260).then(() => { if (this.phase !== 'price') return; this.play('shop_thunk'); this.hop(this.machine); }); },
  placeTapped(i) {
    if (this.phase === 'price') { if (i < this.made) { this.setPrice(i + 1); this.play('tap'); void this.say('mkt_count_' + (i + 1)); } return; }
    if (this.phase !== 'pay') return; if (this.fakeAt === i) void this.flick(i); else if (this.coins[i]) { this.hop(this.places[i]); this.play('shop_coin'); void this.say('mkt_count_' + (i + 1)); } else void this.oneMore();
  },
  /** So much it is: all the coins jump into the tag. What they leave behind are the empty places somebody has to fill now. */
  async priceMade() {
    if (this.phase !== 'price') return; if (!this.made) { this.hop(this.glowEl); this.play('tap'); return; }
    const toy = this.sale; toy.price = this.made; this.save(); this.root.classList.remove('has-price'); this.setPhase('priced');
    const n = this.made, tag = this.stand.querySelector('.tm-tag'), to = tag ? this.at(tag) : mid(this.L.stand), step = Math.max(14, 60 - n * 2); this.play('coil_release'); await Promise.all(this.places.slice(0, n).map(async (p, i) => { await this.wait(i * step); if (!this.alive) return; const b = this.coinBox(i), a = mid(b), w = b.w, c = pic(shopArt('coin1'), 'tm-fly'), k = (q, z = '') => `translate(${q.x - w / 2}px,${q.y - w / 2}px) ${z}`; c.style.width = w + 'px'; this.air.append(c); p.className = 'tm-place is-open'; await this.move(c, [{ transform: k(a) }, { transform: k({ x: (a.x + to.x) / 2, y: Math.min(a.y, to.y) - this.H * .07 }, 'rotate(180deg)'), offset: .5 }, { transform: k(to, 'scale(.35) rotate(360deg)') }], 300); c.remove(); }));
    if (!this.alive) return; this.play('shop_pop'); this.hop(this.stand.querySelector('.tm-tag')); await this.wait(260); if (this.alive) await this.pay(toy);
  },

  // ------------------------------------------------------------------ they pay
  /** Out of their purse into the places. Then it is hers to say whether that is all. */
  async pay(toy, plan = planPay(toy.price, this.s.pay)) {
    const n = toy.price; this.plan2 = plan; this.sale = toy; this.misses = 0; this.fakeAt = -1; this.coins = Array(n).fill(false); this.setPhase('paying'); this.friend.classList.remove('is-shivering'); this.friendPic.style.rotate = ''; this.setNum(n); this.showTray(n, () => (plan.bare ? 'is-bare' : '')); void this.say(n <= 10 ? 'mkt_total_' + n : 'mkt_count_' + n);
    await this.wait(1100); if (!this.alive) return; this.pose('pay'); await this.loaded(this.friendPic); const beat = Math.max(80, 230 - n * 8), flying = [];
    for (let i = 0; i < plan.coins && this.alive; i++) { flying.push(this.coinTo(i, plan.fake === i)); await this.wait(beat); } await Promise.all(flying); if (!this.alive) return;
    if (plan.coins < n || plan.fake >= 0) { this.pose('look'); this.play('shop_hmm'); } else this.pose('paid'); this.setPhase('pay'); if (this.s.served < 4) void this.say('toy_push');
  },
  async coinTo(i, fake = false) {
    const from = this.handSpot(), to = mid(this.coinBox(i)), w = this.coinBox(i).w, c = pic(fake ? ART + 'button.webp' : shopArt('coin1'), 'tm-fly'), k = (p, s = '') => `translate(${p.x - w / 2}px,${p.y - w / 2}px) ${s}`; c.style.width = w + 'px'; this.air.append(c); if (fake) this.fakeAt = i; else this.coins[i] = true;
    await this.move(c, [{ transform: k(from, 'scale(.7)') }, { transform: k({ x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - this.H * .1 }, 'rotate(200deg)'), offset: .5 }, { transform: k(to, 'rotate(360deg)') }], 380); c.remove(); if (!this.alive) return; this.drawTray(); this.hop(this.places[i]); this.play(fake ? 'knock' : 'shop_coin');
  },
  coinBox(i) { const p = this.places[i].style; return { x: parseFloat(p.left), y: parseFloat(p.top), w: parseFloat(p.width), h: parseFloat(p.height) }; },
  /** After a push too early the button stops glowing, and what is missing or wrong moves instead. */
  drawTray() { this.root.classList.toggle('is-short', !!this.misses && (this.missing >= 0 || this.fakeAt >= 0)); this.showTray(this.sale.price, i => (this.fakeAt === i ? 'is-fake' : this.coins[i] ? 'is-in' : this.plan2.bare && !this.misses ? 'is-bare' : '')); },
  get missing() { return this.coins.findIndex((c, i) => !c && this.fakeAt !== i); },
  /** She pushes the button: is it all there? Then it rings. If not, the machine says so and shows what is open. */
  async ring() {
    if (this.phase !== 'pay' || this.busy) return; const gap = this.missing, fake = this.fakeAt >= 0; if (gap < 0 && !fake) { void this.kaching(); return; }
    this.misses++; this.play('buzz'); this.hop(this.machine, 'shake'); this.hop(this.glass, 'shake'); this.drawTray(); this.laugh(); this.hop(this.friendPic, 'hop'); this.places.forEach((p, i) => { if (i < this.sale.price && !this.coins[i]) this.hop(p, 'shake'); }); await this.say(fake ? 'toy_fake' : 'toy_short');
  },
  /** One more out of their purse. The last one does not want to leave. */
  async oneMore() {
    if (this.phase !== 'pay' || this.busy) return; const i = this.missing; if (i < 0) { this.laugh(); this.hop(this.friendPic, 'hop'); return; } this.busy++;
    try { this.pose('pay'); await this.coinTo(i); void this.say('mkt_count_' + (i + 1)); if (this.missing < 0) this.pose('paid'); } finally { this.busy--; }
  },
  /** A button is not a coin. Away with it, and here comes the real one. */
  async flick(i) {
    if (this.busy) return; this.busy++; try {
      const a = mid(this.coinBox(i)), w = this.coinBox(i).w, h = this.handSpot(), b = pic(ART + 'button.webp', 'tm-fly'), k = (p, s = '') => `translate(${p.x - w / 2}px,${p.y - w / 2}px) ${s}`; b.style.width = w + 'px'; this.air.append(b); this.fakeAt = -1; this.drawTray(); this.play('cat_zip'); void this.say('toy_fake');
      await this.move(b, [{ transform: k(a) }, { transform: k({ x: (a.x + h.x) / 2, y: this.H * .2 }, 'rotate(500deg)'), offset: .55 }, { transform: k({ x: h.x, y: h.y - this.L.friend.h * .35 }, 'rotate(900deg)') }], 640); b.remove(); if (!this.alive) return; this.play('pan_clang'); this.pose('shock'); this.hop(this.friendPic, 'hop'); await this.wait(650); if (!this.alive) return; this.pose('pay'); await this.coinTo(i); this.laugh(); this.pose('paid');
    } finally { this.busy--; }
  },
  /** All there. It rings, the coins run into the slot, and the paper comes out. */
  async kaching() {
    const n = this.sale.price; this.setPhase('sold'); this.s.pay = afterPay(this.s.pay, this.misses); this.save(); this.lamp(true); this.hop(this.machine); this.play('market_pay'); const s = mid(this.L.slot), step = Math.max(26, 70 - n * 2);
    await Promise.all(this.coins.map(async (_, i) => { const a = this.coinBox(i), w = a.w, c = pic(shopArt('coin1'), 'tm-fly'), p = mid(a), k = (q, z = '') => `translate(${q.x - w / 2}px,${q.y - w / 2}px) ${z}`; c.style.width = w + 'px'; c.style.transform = k(p); await this.wait(i * step); if (!this.alive) return; this.places[i].className = 'tm-place is-open'; this.air.append(c); if (i % 2 === 0) this.play('shop_coin'); await this.move(c, [{ transform: k(p) }, { transform: k({ x: s.x, y: s.y - 10 }, 'scale(.55,.5) rotate(200deg)'), offset: .88 }, { transform: k({ x: s.x, y: s.y + 4 }, 'scale(.5,.02)') }], 330); c.remove(); })); if (!this.alive) return;
    this.showTray(); await this.receipt(this.sale, n); this.lamp(false); this.setNum(0); if (this.alive) await this.sold(this.sale);
  },
  /** Tick, tick, tick: her toy, and what it cost. Everything on it has its size in pixels, so nothing is squeezed while it moves. */
  async receipt(toy, n) {
    const w = Math.round(this.L.slot.w * .76), h = Math.round(w * 1.28), t = Math.round(w * .82), k = Math.round(w * .26), p = el('tm-receipt'), c = el('', 'canvas'), coin = pic(shopArt('coin1')), num = el('tm-receipt-num', 'b'), at = (e, x, y, a, b = a) => Object.assign(e.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: a + 'px', height: b + 'px' }); num.textContent = n; num.style.fontSize = k + 'px';
    p.append(c, num, coin); Object.assign(p.style, { width: w + 'px', height: h + 'px' }); at(c, (w - t) / 2, w * .05, t); at(num, w * .1, h - k * 1.75, w * .44, k); at(coin, w * .56, h - k * 1.75, k); this.paintToy(c, toy, t); this.paper1.replaceChildren(p); const up = q => `translate(0px,${Math.round(-h + q * h)}px)`; p.style.transform = up(1);
    for (let i = 0; i < 3 && this.alive; i++) { this.play('ink_step'); await this.move(p, [{ transform: up(i / 3) }, { transform: up((i + 1) / 3) }], 170, { easing: 'ease-out' }); await this.wait(80); } if (!this.alive) return; await this.wait(360);
    const a = this.at(p), f = mid(this.L.friend), x = Math.round(a.x - w / 2), y = Math.round(a.y - h / 2), T = (u, v, z = '') => `translate(${u}px,${v}px) ${z}`; this.air.append(p); Object.assign(p.style, { position: 'absolute', left: '0px', top: '0px', transform: T(x, y) }); this.play('sheet_swish'); await this.move(p, [{ transform: T(x, y) }, { transform: T((x + f.x - w / 2) / 2, (y + f.y - h / 2) / 2 - 50, 'rotate(14deg) scale(.8)'), offset: .5 }, { transform: T(f.x - w / 2, f.y - h / 2, 'rotate(-8deg) scale(.3)') }], 460); p.remove();
  },
};
