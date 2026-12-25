// One sale, the way a real shop does it, and always in the same order:
//   they put their things on the counter, she scans each one and hears what it comes to so far,
//   she rings it up and says the price, THEY pay with their coins or their card, the money goes
//   into her till, and from the till into her own jar. Then the bag, and bye.
// The far edge of the counter is the customer's and the near side is hers, so whose money it
// is never needs a word. These are methods of the shop (shop.js), kept apart because they are
// one story.
import { GUESTS, goodArt, shopArt, beltOf } from './plan.js';
import { planPrice, treatsOffered } from './numbers.js';
import { costOf, totalOf } from './price.js';
import { closeSale } from './save.js';
import { saveNumbers } from './save-numbers.js';
import { bring } from '../asks.js';
import speech, { hasOwnLine } from '../../audio/speech.js';
import { onPress } from './press.js';
import { Jar } from './jar.js';

const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
function pic(src, cls = '') { const i = el(cls, 'img'); i.src = src; i.alt = ''; i.draggable = false; i.decoding = 'async'; return i; }
const put = (node, r) => Object.assign(node.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
const mid = r => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const coins = (n, cls = 'mk-dot wk-dot') => Array.from({ length: n }, () => { const d = el(cls); d.append(pic(shopArt('coin1'))); return d; });
const TICK = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 34l14 14 27-32" fill="none" stroke="#2f9e5b" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export const Sale = {
  buildSale() {
    this.beltEl = el('mk-belt'); this.receipt = el('mk-receipt'); this.receiptIn = el('mk-receipt-in'); this.receipt.append(this.receiptIn);
    this.drawer = el('mk-drawer'); this.drawer.append(pic(shopArt('drawer')));
    this.reader = el('mk-reader'); this.readerTick = el('mk-reader-tick'); this.readerTick.innerHTML = TICK; this.reader.append(pic(shopArt('reader')), this.readerTick);
    this.purse = el('mk-purse'); this.purseFace = el('mk-whose'); this.purseFace.append(pic('')); this.purse.append(pic(shopArt('purse')), this.purseFace);
    this.card = el('mk-card'); this.cardFace = el('mk-whose'); this.cardFace.append(pic('')); this.card.append(pic(shopArt('card')), this.cardFace); this.wireCard();
    this.jar = new Jar(this); this.belt = [];
  },
  placeSale() {
    const L = this.L; if (!L.sale) return;
    put(this.drawer, L.drawer); put(this.reader, L.reader); put(this.purse, L.purse); if (!this.cardHeld) put(this.card, L.card); put(this.jar.el, L.jar); put(this.jar.goal, L.goal);
    Object.assign(this.receipt.style, { left: L.receipt.x + 'px', width: L.receipt.w + 'px', top: L.receipt.top + 'px', height: L.receipt.bottom - L.receipt.top + 'px' });
    this.placeBelt(); this.tally(); if (this.totalEl) this.placeTotal();
  },

  // ------------------------------------------------------------------ their things, on the counter
  /** Everything they chose that is not in the bag yet. */
  layBelt() {
    for (const i of this.belt) i.el.remove(); const had = {}; for (const i of this.bag) if (i.good) had[i.good] = (had[i.good] || 0) + 1;
    this.belt = beltOf(this.order).filter(b => { if (b.sneak) return !this.sneakDone; if (had[b.good] > 0) { had[b.good]--; return false; } return true; }).map((b, spot) => {
      const item = this.item(b.good, b.sneak?.art); item.sneak = b.sneak; item.belt = true; item.spot = spot; item.price = costOf(this.order, b.good || b.sneak.good);
      const tag = el('mk-price'); tag.dataset.n = item.price; tag.append(...coins(item.price, 'mk-dot')); item.el.append(tag); return item;
    });
    this.beltN = this.belt.length; this.beltEl.replaceChildren(...this.belt.map(i => i.el)); this.root.dataset.empty = '';
  },
  beltSpot(item) { const B = this.L.belt; return { x: B.x + (item.spot + .5) * B.slot, y: B.y + B.slot * .5 }; },
  placeBelt() {
    if (!this.L.belt) return;
    for (const i of this.belt) { if (i === this.held?.item || i.flying) continue; const p = this.beltSpot(i), s = this.L.belt.slot * .96; i.el.className = 'mk-item is-belt' + (i.sneak ? ' is-sneak' : ''); Object.assign(i.el.style, { left: '0', top: '0', width: s + 'px', height: s + 'px', zIndex: '', transform: `translate(${p.x}px,${p.y}px) translate(-50%,-50%)` }); if (i.el.parentNode !== this.beltEl) this.beltEl.append(i.el); }
  },
  /** They take their things out one by one, and she may start with the first. */
  async askSale(short = false) {
    this.setPhase('shop'); this.pose('ask'); const from = { x: this.L.guest.x, y: this.L.counter - this.H * .06 };
    if (!short) {
      for (const i of this.belt) { i.flying = true; i.el.style.visibility = 'hidden'; }
      for (const i of [...this.belt]) { if (!this.alive) return; i.el.style.visibility = ''; this.play('place'); void this.fly(i.el, from, this.beltSpot(i), { ms: 300, arc: 60 }).then(() => { i.flying = false; if (this.alive && this.belt.includes(i) && this.held?.item !== i) this.placeBelt(); }); await this.wait(190); }
      await this.wait(200);
    }
    if (!this.alive) return; if (!this.belt.length) { await this.checkout(); return; }
    if (this.phase === 'shop' && !this.held && !this.bag.length && this.nums.sales < 3) this.say('mkt_scan');
  },
  /** Everything she has scanned, one line for each, with its own coins. The till adds them up. */
  tally() {
    if (!this.L?.sale || !this.order || this.sold) return;
    const o = this.order, list = o.job ? (this.rung ? o.lines.map(l => ({ good: l.good, coins: l.count * costOf(o, l.good) })) : []) : [...this.bag.filter(i => i.good), ...(this.pending && !this.bag.includes(this.pending) ? [this.pending] : [])].map(i => ({ good: i.good, coins: costOf(o, i.good) }));
    const sum = list.reduce((n, l) => n + l.coins, 0), key = JSON.stringify(list), R = this.L.receipt, rows = list.reduce((n, l) => n + Math.ceil(l.coins / 5), 0);
    this.receipt.style.setProperty('--r', Math.min(R.w * .3, (R.bottom - R.top) / Math.max(rows + 1.2, 4)) + 'px');
    if (this.receiptKey !== key) {
      const more = this.receiptKey && list.length > this.receiptIn.childElementCount;
      this.receiptIn.replaceChildren(...list.map(l => { const row = el('mk-line'), box = el('mk-line-coins'); box.append(...coins(l.coins)); row.append(pic(goodArt(l.good)), box); return row; }));
      if (more || list.length === 1) this.receiptIn.lastChild?.classList.add('is-new'); this.receiptKey = key;
    }
    this.receipt.classList.toggle('is-out', sum > 0); this.showSum(sum); return sum;
  },
  showSum(n) {
    if (this.lights.dataset.sum === String(n)) return; this.lights.dataset.sum = n; if (!n) { this.lights.replaceChildren(); return; }
    const f = el('mk-figure mk-sum'); f.append(Object.assign(el('', 'b'), { textContent: n }), pic(shopArt('coin1'))); this.lights.replaceChildren(f); this.hop(f, 'pulse');
  },
  /** One more thing through the scanner: its coins go up on the till, and she hears the sum. */
  scanned(item) {
    const n = costOf(this.order, item.good), from = this.held?.item === item ? { ...this.held.at } : mid(this.L.scanner), to = { x: this.L.receipt.x + this.L.receipt.w / 2, y: this.L.receipt.bottom - 20 };
    item.el.querySelector('.mk-price')?.remove(); this.belt = this.belt.filter(i => i !== item);
    for (let i = 0; i < n; i++) { const c = pic(shopArt('coin1'), 'mk-fly'); c.style.width = Math.max(24, this.L.belt.slot * .3) + 'px'; this.air.append(c); void this.wait(i * 90).then(() => this.fly(c, from, to, { ms: 260, arc: 60, scale: .7 })).then(() => c.remove()); }
    void this.wait(230).then(() => { if (!this.alive) return; const sum = this.tally(); this.hop(this.till, 'pulse'); if (sum <= 20 && this.phase === 'shop') void this.count(sum); });
  },
  /** The last one is in the bag. */
  bagged() { if (!this.belt.length && !this.held && !this.pending && this.phase === 'shop') void this.wait(260).then(ok => ok && this.phase === 'shop' && !this.belt.length && !this.held && this.checkout()); },

  // ------------------------------------------------------------------ ring it up
  /** From the last beep to the joke. `from`: where she had got to if she left in the middle. */
  async checkout(from = 'ring') {
    if (this.checking) return; this.checking = true; this.endBench(); this.slip.classList.remove('is-open'); this.rung = true; this.arrange(); const steps = ['ring', 'announce', 'pay', 'mark', 'joke'];
    try { for (const step of steps.slice(steps.indexOf(from))) { await this[step + 'Step'](); if (!this.alive) return; } } finally { this.checking = false; }
  },
  async ringStep() {
    this.setPhase('ring'); this.keep('ring'); this.tally(); this.till.classList.add('is-ready');
    if (this.early) { this.early = false; this.till.classList.remove('is-ready'); return; }
    if (this.nums.sales < 4) { const line = this.latestLine; if (speech.isSpeaking()) await Promise.race([line, this.wait(1200, true)]); if (this.alive && this.phase === 'ring') this.say('mkt_ring_up'); }
    await new Promise(done => { const go = () => { this.stops.delete(go); done(); }; this.stops.add(go); this.pressed = go; }); this.pressed = null; this.till.classList.remove('is-ready');
  },
  /** The till is a button: it rings a sale up, and it shuts the drawer on the coins. */
  tillPressed() {
    if (this.phase === 'choose') { if (this.nums.sales < 3) { this.play('tap'); this.hop(this.till, 'pulse'); return false; } return true; }
    this.hop(this.till, 'pulse');
    if (this.phase === 'ring' && this.pressed) { this.pressed(); return false; }
    if (this.phase === 'pay' && this.bench) { void this.ringBench(); return false; }
    this.play('tap'); if (this.phase === 'shop' && this.belt.every(i => i.going)) { this.early = true; return false; } // pressed while the last one is still in the air: it counts
    if (this.phase === 'shop') this.belt.forEach((i, k) => setTimeout(() => this.alive && !i.flying && this.hop(i.el.firstChild, 'pulse'), k * 80)); // these come first
    return false;
  },
  /** "That'll be three coins!" Each coin on the slip is counted, then the price stands between them. */
  async announceStep() {
    this.setPhase('total'); const n = totalOf(this.order), box = this.totalEl = el('mk-total'), face = el('mk-total-face'), row = el('mk-total-coins'); face.append(pic('assets/art/final/people/rayna/giggle.webp'));
    const num = Object.assign(el('mk-total-num'), { textContent: n }); if (n > 10) row.append(...coins(1, 'mk-dot')); else row.append(...coins(n, 'mk-dot')); row.style.setProperty('--n', n > 10 ? 1 : Math.min(5, n)); box.append(num, row, face); this.placeTotal();
    this.play('shop_bell'); const dots = [...this.receipt.querySelectorAll('.mk-dot')]; for (const d of dots) { this.hop(d, 'pulse'); this.play('tap'); await this.wait(Math.min(110, 700 / dots.length)); if (!this.alive) return; }
    this.root.insertBefore(box, this.air); this.play('market_stamp');
    const key = 'mkt_total_' + n, own = n <= 10 && await hasOwnLine(key); if (!this.alive) return;
    await Promise.all([this.wait(1500), this.heard(this.say(own || n > 20 ? key : 'mkt_count_' + n))]); if (!this.alive) return;
    this.hop(this.guestEl, 'nod'); await this.wait(300); box.classList.add('is-going'); await this.wait(260); box.remove(); this.totalEl = null;
  },

  placeTotal() { const r = this.L.total; put(this.totalEl, r); this.totalEl.style.setProperty('--h', r.h + 'px'); this.totalEl.style.setProperty('--w', r.w + 'px'); },

  // ------------------------------------------------------------------ they pay
  async payStep() {
    const o = this.order, n = totalOf(o), who = GUESTS[o.who], src = who.art(who.look); for (const f of [this.purseFace, this.cardFace]) { f.dataset.who = o.who; if (!f.firstChild.src.endsWith(src)) f.firstChild.src = src; }
    this.root.dataset.by = o.by; this.setPhase('pay'); this.pose('ask');
    if (o.by === 'card') await this.payCard(); else await this.payCoins(n); if (!this.alive) return;
    this.pose('happy'); this.hop(this.guestEl); this.hop(this.till, 'pulse'); this.play('market_pay'); await this.wait(420); if (!this.alive) return;
    this.setPhase('jar'); const from = { x: this.L.till.x + this.L.till.w / 2, y: this.L.till.y + this.L.till.h * .8 }; if (this.nums.sales <= 3) this.say('mkt_jar_in');
    await this.jar.add(n, from); if (!this.alive) return; this.receipt.classList.add('is-torn'); this.play('unwrap'); await this.wait(320); this.receipt.classList.remove('is-out', 'is-torn'); this.receiptKey = ''; this.receiptIn.replaceChildren(); this.lights.dataset.sum = ''; this.lights.replaceChildren(); this.rung = false;
  },
  async payCoins(n) {
    if (!this.price) { this.price = planPrice(this.nums.sales ? this.nums.skills.price.at : 0, n); this.missed = this.shown = this.peeks = 0; this.coinsIn = []; }
    this.keep('pay'); this.drawer.classList.add('is-out'); this.play('shop_slot'); this.purse.classList.add('is-out');
    const auto = this.price.cells === n && this.price.purse.length === n, done = new Promise(ok => { const go = () => { this.stops.delete(go); ok(); }; this.stops.add(go); this.benchDone = go; });
    this.openBench(this.price, [this.coinsIn || []]); this.bench.auto = auto; const b = this.bench, stock = b.stockEls.filter(c => !c.hidden); for (const c of stock) c.style.visibility = 'hidden';
    await this.wait(320); if (!this.alive) return; void this.say('mkt_here_you_go');
    // Out of the purse and onto the counter, in front of whoever is paying.
    const mouth = { x: this.L.purse.x + this.L.purse.w / 2, y: this.L.purse.y + this.L.purse.h * .2 };
    for (const [i, c] of stock.entries()) { void this.wait(i * 130).then(async () => { if (!this.alive || this.bench !== b) return; const coin = pic(shopArt(c.stock.coin === 5 ? 'coin5' : 'coin1'), 'mk-fly'); coin.style.width = c.stock.w + 'px'; this.air.append(coin); await this.fly(coin, mouth, mid(c.stock), { ms: 320, arc: 60, spin: 200 }); coin.remove(); c.style.visibility = ''; this.play('shop_coin'); }); }
    if (auto && b.check().ok) void this.ringBench();
    void this.wait(stock.length * 130 + 1500).then(ok => { if (ok && this.bench === b && !b.held && !this.coinsIn?.length && this.nums.sales < 3) this.say('mkt_coins_in'); });
    await done; if (!this.alive) return;
    // What was not needed goes home to their purse, and her drawer shuts on the rest.
    b.layer.classList.add('is-shutting'); for (const c of b.stockEls) if (!c.hidden) { c.hidden = true; const coin = pic(shopArt(c.stock.coin === 5 ? 'coin5' : 'coin1'), 'mk-fly'); coin.style.width = c.stock.w + 'px'; this.air.append(coin); void this.fly(coin, mid(c.stock), mouth, { ms: 300, arc: 60 }).then(() => coin.remove()); }
    this.drawer.classList.remove('is-out'); await this.wait(300); this.purse.classList.remove('is-out'); this.endBench();
  },
  async payCard() {
    this.keep('pay'); this.readerTick.classList.remove('is-on'); this.reader.classList.add('is-out'); this.play('shop_slot'); await this.wait(260); if (!this.alive) return;
    this.placeSale(); this.card.classList.add('is-out'); this.play('unwrap'); this.say('mkt_by_card'); this.cardReady = true;
    void this.wait(2400).then(ok => ok && this.cardReady && !this.cardHeld && this.nums.sales < 6 && this.say('mkt_tap_card'));
    await new Promise(done => { const go = () => { this.stops.delete(go); done(); }; this.stops.add(go); this.cardDone = go; }); if (!this.alive) return;
    await this.wait(260); this.reader.classList.remove('is-out'); this.card.classList.remove('is-out');
  },
  /** Their card, in her hand: a tap, or carried over to the reader. It goes straight back to them. */
  wireCard() {
    const c = this.card, at = p => { c.style.transform = `translate(${p.x}px,${p.y}px)`; };
    c.addEventListener('pointerdown', e => { if (!this.cardReady || this.cardHeld || (e.button || 0) > 0) return; e.preventDefault(); const p = this.point(e); this.cardHeld = { id: e.pointerId, p, from: p }; c.classList.add('is-held'); this.play('market_pick'); try { c.setPointerCapture(e.pointerId); } catch { /* synthetic */ } });
    c.addEventListener('pointermove', e => { const h = this.cardHeld; if (!h || e.pointerId !== h.id) return; h.p = this.point(e); at({ x: h.p.x - h.from.x, y: h.p.y - h.from.y }); if (this.overReader(h.p)) void this.tapCard(); });
    const up = (e, off) => { const h = this.cardHeld; if (!h || e.pointerId !== h.id) return; if (!off && (Math.hypot(h.p.x - h.from.x, h.p.y - h.from.y) < 14 || this.overReader(h.p))) { void this.tapCard(); return; } this.cardHeld = null; c.classList.remove('is-held'); c.style.transform = ''; this.play('place'); };
    c.addEventListener('pointerup', e => up(e, false)); c.addEventListener('pointercancel', e => up(e, true));
  },
  overReader(p) { const r = this.L.reader; return p.x > r.x - 10 && p.x < r.x + r.w + 10 && p.y > r.y - 10 && p.y < r.y + r.h + 10; },
  async tapCard() {
    if (!this.cardReady) return; this.cardReady = false; this.cardHeld = null; const c = this.card, a = mid(this.L.card), b = mid(this.L.reader); c.classList.remove('is-held'); c.classList.add('is-tapping'); c.style.transform = `translate(${b.x - a.x}px,${b.y - a.y - this.L.reader.h * .12}px) scale(.7)`;
    await this.wait(300); if (!this.alive) return; this.play('market_scan'); this.reader.classList.add('is-lit'); this.sell(); await this.wait(200); if (!this.alive) return;
    this.readerTick.classList.add('is-on'); this.play('market_fix'); await this.wait(420); if (!this.alive) return; c.style.transform = ''; await this.wait(330); c.classList.remove('is-tapping'); this.reader.classList.remove('is-lit'); this.cardDone?.();
  },
  /** Coins go into the slip's own places as they reach the drawer. */
  paidSoFar(n) { const show = this.bench?.aloud; [...this.receipt.querySelectorAll('.mk-dot')].forEach((d, i) => d.classList.toggle('is-paid', !!show && i < (n || 0))); },

  /** Paid. From here on it counts, whatever she does next: the customer, the bag, the coins,
   * and the bag somebody at a party is waiting for. Only ever once for one customer. */
  sell() {
    if (this.sold || !this.order) return; const s = this.save, n = this.nums, want = totalOf(this.order), { who, star } = this.order; if (this.price) this.score('price', want); this.sold = true;
    if (!this.order.job) { n.last = 'list'; n.skills.list = { ...n.skills.list, tries: n.skills.list.tries + 1, last: s.served + 1 }; }
    s.coins += want; n.bank = Math.min(99, n.bank + want); n.sales++; s.level = Math.min(3, n.skills.price.at);
    closeSale(s, { who, star, marks: [], word: '' }); this.keep('mark'); void saveNumbers(n); void bring('bag', { who, good: star, marks: [] }, { quiet: true });
  },
  /** Her finished bag is the one everybody sees from now on. */
  bagDone() {
    const s = this.save, last = s.bags.at(-1), { who, star } = this.order, marks = this.marks || []; if (last?.who === who) { last.marks = marks; last.word = this.wrote || ''; }
    this.wrote = ''; s.now = null; this.phaseSaved = null; void this.store(); void bring('bag', { who, good: star, marks }, { after: 1500 });
  },
  /** Over the counter it goes, into their hands. */
  async handOver() {
    this.setPhase('bye'); this.pose('happy'); const own = await hasOwnLine('mkt_bye'); if (!this.alive) return; this.say(own ? 'mkt_bye' : 'mkt_thanks'); this.play('whoosh');
    const b = mid(this.L.bag), g = { x: this.L.guest.x, y: this.L.counter - this.H * .1 }; if (!this.calm() && this.bagEl.animate) await this.bagEl.animate([{ transform: 'none' }, { transform: `translate(${(g.x - b.x) * .5}px,${(g.y - b.y) * .5 - this.H * .08}px) rotate(-8deg) scale(.95)` }, { transform: `translate(${g.x - b.x}px,${g.y - b.y}px) scale(.7)` }], { duration: 520, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => {});
    if (!this.alive) return; this.hop(this.guestEl); await this.wait(700); this.bagEl.getAnimations?.().forEach(a => a.cancel());
  },

  // ------------------------------------------------------------------ her jar is full
  async spend() {
    const n = this.nums, J = this.jar, id = J.dream; this.setPhase('treat'); J.draw(); if (!id) { n.bank -= J.cost; void saveNumbers(n); for (const [i, t] of n.things.entries()) setTimeout(() => this.alive && this.things.act(t), i * 260); await this.wait(4200); J.draw(); return; }
    this.jar.el.classList.add('is-full'); this.play('shop_jar'); const own = await hasOwnLine('mkt_jar_full'); if (!this.alive) return; await Promise.all([this.wait(1100), own ? this.heard(this.say('mkt_jar_full')) : null]); if (!this.alive) return;
    // Out come the coins, and what they pay for grows out of her wish and flies to its own place.
    const from = mid(this.L.goal), jar = J.mouth(), cost = J.cost; for (let i = 0; i < Math.min(cost, 12); i++) { const c = pic(shopArt('coin1'), 'mk-fly'); c.style.width = this.L.jar.w * .26 + 'px'; this.air.append(c); void this.wait(i * 45).then(() => this.fly(c, jar, from, { ms: 300, arc: 90, spin: 240, scale: .3 })).then(() => c.remove()); }
    n.things.push(id); n.bank -= cost; n.goal = null; void saveNumbers(n); this.play('market_pay'); J.el.classList.remove('is-full'); await this.wait(500); if (!this.alive) return;
    J.goal.hidden = true; J.coins.replaceChildren(); J.count(n.bank); const img = pic(shopArt('thing-' + id), 'mk-treat-fly'); this.air.append(img); this.things.place(this.L.room, this.L.tall); const home = this.things.items.get(id); home.style.opacity = '0'; const middle = { x: this.W / 2, y: this.H * .42 }, to = this.centre(home);
    const size = Math.min(this.W, this.H) * .34; img.style.width = size + 'px'; await this.fly(img, from, middle, { ms: 480, arc: 60, spin: 360 }); this.play('twinkle'); const mine = await hasOwnLine('mkt_jar_yours'); if (!this.alive) return; this.say(mine ? 'mkt_jar_yours' : 'mkt_shop_grew'); await this.wait(900); if (!this.alive) return;
    await this.fly(img, middle, to, { ms: 700, arc: 120, scale: Math.max(.3, home.clientWidth / size) }); img.remove(); home.style.opacity = ''; if (!this.alive) return; this.play('market_stamp'); this.things.act(id); await this.wait(1500); if (this.alive) J.draw();
  },
  /** "What are you saving for?" Two things, and the one she touches goes to live beside her jar. */
  async pickGoal() {
    const n = this.nums, two = treatsOffered(n.things); if (!two.length) return; if (two.length === 1) { n.goal = two[0]; void saveNumbers(n); this.jar.draw(); return; }
    this.setPhase('goal'); this.jar.draw(); const row = el('mk-treats'); this.root.insertBefore(row, this.air); this.say('mkt_jar_goal'); let k = 0; const show = setInterval(() => { if (this.alive) { this.jar.preview(two[k++ % 2]); this.hop(this.jar.goal, 'pulse'); const b = row.children[(k - 1) % 2]; if (b) this.hop(b.firstChild, 'pulse'); } }, 1300);
    const id = await new Promise(done => { this.stops.add(() => done(null)); two.forEach((t, i) => { const b = el('mk-treat', 'button'); b.type = 'button'; b.setAttribute('aria-label', t); onPress(b, () => done(t)); b.dataset.i = i; b.append(pic(shopArt('thing-' + t))); row.append(b); }); }); clearInterval(show); if (!this.alive || !id) return;
    const b = row.children[two.indexOf(id)], from = this.centre(b), img = pic(shopArt('thing-' + id), 'mk-treat-fly'), size = Math.min(this.W, this.H) * .22; img.style.width = size + 'px'; row.remove(); this.air.append(img); this.play('market_pick'); this.jar.goal.style.opacity = '0';
    n.goal = id; void saveNumbers(n); await this.fly(img, from, mid(this.L.goal), { ms: 620, arc: 120, spin: 360, scale: this.L.goal.w * .8 / size }); img.remove(); if (!this.alive) return; this.jar.goal.style.opacity = ''; this.jar.draw(); this.hop(this.jar.goal, 'pulse'); this.play('market_stamp'); await this.wait(700);
  },
};


