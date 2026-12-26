import { laughFor } from '../../audio/room-sounds.js';
// Rayna's shop. She pulls the shutter up, somebody comes with what they chose, and she runs it:
// scan it, catch the toy who is not a mango, ring it up, take their money, make the bag theirs,
// and see what they do with what she sold them. The sale itself is in sale.js.
import router, { homeButton, muteButton, iconSVG } from '../../world/router.js';
import settings from '../../state/settings.js';
import speech, { hasOwnLine } from '../../audio/speech.js';
import sfx from '../../audio/sfx.js';
import { GUESTS, goodArt, shopArt, nextGuests, markFor } from './plan.js';
import { afterJob, GUJARATI } from './numbers.js';
import { loadNumbers, saveNumbers } from './save-numbers.js';
import { Bench } from './bench.js';
import { Things } from './things.js';
import { Sale } from './sale.js';
import { wishPicture, wishFold } from './wish.js';
import { doorway, doorwayDue, doorDay, dayOf } from './doorway.js';
import { onPress } from './press.js';
import { nextHomeOn } from '../pref.js';
import { PHRASES } from '../../data/phrases.js';
import { loadShop, saveShop, waitingAt, SIGN_BOX } from './save.js';
import { visitFor } from './next-visit.js';
import { Patience } from '../patience.js';
import { tongueFor, numberKeys } from './ask.js';
import { shopLayout, saleLayout, openingOf, BAG_FACE, TILL_SCREEN } from './layout.js';
import { jokeFor, amountJoke } from './jokes.js';
import { Paper, printMarks } from './paper.js';
import { figure } from './figures.js';

const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
function pic(src, cls = '') { const i = el(cls, 'img'); i.src = src; i.alt = ''; i.draggable = false; i.decoding = 'async'; return i; }
function press(cls, label, act) { const b = el(cls, 'button'); b.type = 'button'; b.setAttribute('aria-label', label); if (act) onPress(b, act); return b; }
const put = (node, r) => Object.assign(node.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const mid = r => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const INKS = ['#e2463f', '#fffaf0', '#2f9e62', '#2f7fd0', '#8a4fd0', '#3a2b28'];   // each shows on brown paper

const HAND = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M24 58c-7-8-13-16-14-21-1-4 4-6 7-2l5 6V11c0-6 9-6 9 0v17c1-5 9-5 9 1 1-5 9-4 9 2 1-4 8-3 8 3 0 12-3 18-6 24Z" fill="#fffaf0" stroke="#4b3730" stroke-width="4" stroke-linejoin="round"/></svg>';

class Shop {
  constructor(host, params) { this.host = host; this.params = params || {}; this.alive = true; this.timers = new Set(); this.offs = []; this.phase = 'shut'; this.bag = []; this.held = null; this.stops = new Set(); }
  wait(ms, voice = false) { return new Promise(resolve => { const t = setTimeout(() => { this.timers.delete(t); resolve(this.alive); }, !voice && calm() ? Math.min(ms, 500) : ms); this.timers.add(t); }); }
  say(key, context) {
    if (!this.alive) return Promise.resolve();
    if (key.startsWith('gu_count_')) context = { ...context, counter: this.order?.who };
    else if (this.order) context = { ...context, character: this.order.who };
    const line = this.latestLine = speech.say(key, context);
    this.naming = key.startsWith('mkt_want_');
    // A fast scan or coin may land halfway through the spoken instruction.
    // Move the object immediately and let the number wait for the last word.
    this.counting = /^(mkt_count|mkt_total|gu_count)_/.test(key)
      || ['mkt_scan', 'mkt_here_you_go', 'mkt_coins_in'].includes(key);
    return line;
  }
  /** One calm voice: a hint is one short line, at most twice for any one task, and never
   * while her hand is moving. After that the picture does the talking (Balk, Dec 24). */
  steer(key, job = false, context) { const k = job ? 'job' : 'fix'; this.told ||= {}; if (this.held || this.bench?.held || (this.told[k] || 0) >= 2) return; this.told[k] = (this.told[k] || 0) + 1; return this.say(key, context); }
  /** Until a line is over. One that never comes is not waited for; one that came late, on a slow
   * first visit, still gets to finish instead of being cut by the next. */
  heard(line) { return Promise.race([line, this.wait(3200, true).then(async () => { for (let i = 0; i < 16 && this.alive && speech.isSpeaking(); i++) await this.wait(150, true); })]); }
  async finishCount() {
    // A queued final number can take the place of the instruction as it ends.
    const talking = this.counting && speech.isSpeaking();
    for (let i = 0; i < 2 && this.alive && this.counting; i++) {
      const line = this.latestLine;
      await this.heard(line);
      if (line === this.latestLine) break;
    }
    if (talking && this.alive) await this.wait(150);
  }
  // Play the scanner immediately. The name of the thing is finished before the number (it is
  // little more than a second long). Of two quick beeps only the newest number is said.
  async count(n) {
    const line = this.latestLine, run = this.countRun = (this.countRun || 0) + 1;
    if (this.naming || this.counting) await this.heard(line);
    if (this.alive && run === this.countRun && this.latestLine === line) this.say(numberKeys(n, tongueFor(this.order?.who))[0]);
  }
  /** A number out loud: Ba and Dada count in Gujarati. A line nobody has recorded yet is passed over. */
  async number(n, asking = false) {
    if (!this.alive || !(n > 0)) return false; this.lastNumber = n;
    // A parent can record a missing request between two visits in the same tab.
    const silent = this.silentNumbers ||= new Set();
    // She knows ek to das. Eleven to twenty she only hears while things are counted: never asked that way.
    const run = this.numberRun = (this.numberRun || 0) + 1, tongue = await this.tongue || (GUJARATI.has(this.order?.who) ? 'gu' : 'en'); if (run !== this.numberRun) return false;
    const prior = this.latestLine;
    if (this.counting) await prior;
    if (!this.alive || run !== this.numberRun || prior !== this.latestLine) return false;
    const keys = numberKeys(n, tongue, asking).filter(k => PHRASES[k] && !silent.has(k));
    for (const key of keys) { if (!this.alive || run !== this.numberRun) return false; const line = this.say(key); await line; if (this.latestLine !== line) return false; const got = speech.lastResolution?.(); if (got?.key !== key) return false; if (got.path !== 'silent') return key; silent.add(key); }
    return false;
  }
  /** What she presses when she is done: her till for money, the desk bell for anything she made up. */
  get bell() { return this.L?.sale ? this.till : this.deskBell; }
  play(name) { if (this.alive) { try { sfx.play(name, this.counting ? 'counting' : undefined); } catch { /* a missing sound never stops play */ } } }

  async start() {
    this.save = await loadShop(); this.nums = await loadNumbers(this.save); this.doorDay = await doorDay(); if (!this.alive) return;
    const root = this.root = el('mk'); root.dataset.phase = 'shut';
    this.room = pic(''); this.room.className = 'mk-room';
    this.things = new Things(this); this.street = el('mk-street'); this.guestEl = el('mk-guest'); this.guestPic = pic('', 'mk-guest-pic'); this.guestEl.append(this.guestPic); this.street.append(this.guestEl);
    this.slip = press('mk-slip', 'See the order again', () => this.peek());
    this.till = el('mk-till'); this.tillPic = pic(shopArt('till')); this.tillOpen = pic(shopArt('till-open'), 'mk-till-open'); this.lights = el('mk-lights'); this.till.append(this.tillPic, this.tillOpen, this.lights);
    this.till.addEventListener('pointerdown', () => this.tillPressed());
    this.scanner = el('mk-scanner'); this.scanner.append(pic(shopArt('scanner')), pic(shopArt('scanner-lit'), 'mk-lit'));
    this.bagEl = el('mk-bag'); this.bagIn = el('mk-bag-in'); this.bagInk = el('mk-bag-ink', 'canvas');
    this.bagEl.append(pic(shopArt('bag'), 'mk-bag-back'), this.bagIn, pic(shopArt('bag'), 'mk-bag-front'), this.bagInk);
    this.ledge = el('mk-ledge'); this.buildSale(); this.drawer.addEventListener('pointerdown', () => { if (this.drawer.classList.contains('is-out')) this.tillPressed(); }); // the front of the open drawer shuts it, like the till above it
    this.deskBell = press('mk-bell', 'All done', () => this.ring()); this.deskBell.append(pic('assets/art/final/ice-cream-shop/bell.webp'));
    this.air = el('mk-air'); this.hand = el('mk-hand'); this.hand.innerHTML = HAND; this.hand.hidden = true;
    root.append(this.room, this.things.layer, this.street, this.slip, this.receipt, this.till, this.reader, this.drawer, this.basket, this.ledge, this.scanner, this.beltEl, this.bagEl, this.jar.el, this.jar.goal, this.keeper, this.card, this.deskBell, this.air, this.hand);
    this.home = homeButton(); this.mute = muteButton(); root.append(this.home, this.mute);
    this.host.append(root);
    this.shutter = el('mk-shutter'); this.shutterSign = el('mk-sign', 'canvas'); this.pull = press('mk-pull', 'Pull the shop open'); this.emblem = el('mk-emblem'); this.emblem.append(pic(goodArt('mango')), pic('assets/art/final/people/rayna/kite-cheer.webp'), pic(goodArt('apple'))); this.shutter.append(this.emblem, this.shutterSign, this.pull); root.append(this.shutter);
    this.resize = new ResizeObserver(() => this.arrange()); this.resize.observe(root);
    root.addEventListener('pointermove', e => this.move(e)); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(t, e => this.drop(e, t !== 'pointerup'));
    root.addEventListener('contextmenu', e => e.preventDefault());
    root.addEventListener('scroll', () => { root.scrollLeft = root.scrollTop = 0; }); // an older iPad does not know `clip`
    for (const t of ['pointerdown', 'pointermove']) root.addEventListener(t, e => this.touched(e.type === 'pointerdown' || e.buttons > 0), true);
    this.arrange(); this.setToys(); this.wireShutter(); this.idle();
    this.warm(); this.root.dataset.ready = 'true';
    if (this.save.now) await this.resumeOrder();
  }
  warm() { for (const n of ['tray', 'well', 'coin1', 'coin5', 'cloth', 'drawer', 'basket', 'reader', 'card', 'keeper-hello', 'keeper-says', 'keeper-glad', 'scanner-lit', 'till-open', 'spider-sneak', 'spider-caught', 'bag', 'lane']) { const i = new Image(); i.src = shopArt(n); } }

  arrange() {
    const W = this.root.clientWidth, H = this.root.clientHeight; if (!W || !H) return;
    this.left = settings.get().handedness === 'left'; const bench = this.root.dataset.bench, L = this.L = bench && bench !== 'price' ? shopLayout(W, H, { left: this.left }) : saleLayout(W, H, { n: this.beltN || 3, left: this.left }); this.root.dataset.stage = L.sale ? 'sale' : 'bench'; this.root.classList.toggle('is-left', this.left);
    this.W = W; this.H = H; this.root.classList.toggle('is-tall', L.tall);
    const src = shopArt(L.tall ? 'room-tall' : 'room'); if (!this.room.src.endsWith(src)) this.room.src = src;
    this.root.style.setProperty('--counter', L.counter + 'px'); put(this.room, L.room); this.street.style.height = L.counter + 'px'; const [ol, or] = openingOf(L.room, L.tall); this.street.style.clipPath = `inset(0 ${Math.max(0, W - or)}px 0 ${Math.max(0, ol)}px)`;
    const g = GUESTS[this.order?.who], h = g?.small ? L.counter * .66 : L.guest.h;
    Object.assign(this.guestEl.style, { left: L.guest.x + 'px', height: h + 'px', top: (g?.small ? L.counter - h * .99 : L.guest.top) + 'px' });
    put(this.till, L.till); put(this.scanner, L.scanner); put(this.bagEl, L.bag); if (!L.sale) { put(this.slip, L.slip); put(this.deskBell, L.bell); }
    Object.assign(this.lights.style, { left: TILL_SCREEN.x * 100 + '%', top: TILL_SCREEN.y * 100 + '%', width: TILL_SCREEN.w * 100 + '%', height: TILL_SCREEN.h * 100 + '%' });
    Object.assign(this.bagInk.style, { left: BAG_FACE.x * 100 + '%', top: BAG_FACE.y * 100 + '%', width: BAG_FACE.w * 100 + '%', height: BAG_FACE.h * 100 + '%' });
    printMarks(this.bagInk, this.marks || [], { width: L.bag.w * BAG_FACE.w, height: L.bag.h * BAG_FACE.h });
    this.things.place(L.room, L.tall); this.placeSale(); this.bench?.place(); this.placeBag(); this.setToys(); this.bigPlace?.(); this.paintSign(); if (this.lane && !this.lane.classList.contains('is-room')) { const art = shopArt(L.tall ? 'lane-tall' : 'lane'); if (!this.lane.firstChild.src.endsWith(art)) this.lane.firstChild.src = art; }
  }

  // ------------------------------------------------------------------ the shutter
  paintSign() { if (this.emblem) this.emblem.hidden = !!this.save?.sign?.length; const w = this.W * SIGN_BOX.w, h = this.H * SIGN_BOX.h; printMarks(this.shutterSign, this.save?.sign || [], { width: w, height: h }); }
  wireShutter() {
    let from = null, up = 0, id = null; this.ajar = 0; // how far a tap has left it open, as a share of its height
    const show = (y, quick) => { this.shutter.style.transition = quick ? 'none' : ''; this.shutter.style.transform = `translateY(calc(${-this.ajar * 100}% - ${y}px))`; };
    const done = () => { if (this.phase !== 'shut') return; if (this.signPaper) { this.again?.click(); return; } this.phase = 'opening'; this.liftShutter(); this.play('market_open'); this.shutter.classList.add('is-up'); void this.open(); };
    this.shutter.addEventListener('pointerdown', e => { if (this.phase !== 'shut' || (this.signPaper && (!this.again || e.target === this.shutterSign))) return; /* closed for the day: the oval is hers to draw on, and the handle still opens the shop */ from = e.clientY; up = 0; id = e.pointerId; try { this.shutter.setPointerCapture(id); } catch { /* synthetic */ } this.play('market_pick'); });
    this.shutter.addEventListener('pointermove', e => {
      if (from === null || e.pointerId !== id) return;
      const was = up; up = Math.max(0, from - e.clientY); show(up, true);
      if (Math.floor(up / 46) !== Math.floor(was / 46)) this.play('tap');
      if (up > this.H * (.42 - this.ajar)) { from = null; done(); }
    });
    const end = () => { if (from === null) return; from = null; if (up > this.H * .2) done(); else { if (up > 6) show(0); if (up > 6) this.play('shop_thunk'); else this.nudge(); } };
    this.shutter.addEventListener('pointerup', end); this.shutter.addEventListener('pointercancel', end);
    this.pull.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') done(); });
  }
  // Up is up at any size: a share of its own height, so turning the iPad never drops it back into view.
  liftShutter() { this.shutter.style.transition = ''; this.shutter.style.transform = 'translateY(-108%)'; }
  // A tap leaves it a little way up, with the shop showing underneath: it wants to be pulled.
  // A second tap lifts it further, and a third is as good as a pull.
  nudge() { this.play('shop_rattle'); this.taps = (this.taps || 0) + 1; this.ajar = this.taps === 1 ? .17 : .3; this.shutter.style.transition = ''; this.shutter.style.transform = `translateY(${-this.ajar * 100}%)`; if (this.taps >= 3) { this.taps = 0; if (this.signPaper) { this.again?.click(); return; } this.phase = 'opening'; this.liftShutter(); this.play('market_open'); void this.open(); } }
  async open() { await this.wait(420); if (!this.alive) return; if (!this.save.now) { await this.wishes(); if (!this.alive) return; } await this.welcome(waitingAt(this.save).who); }

  // ------------------------------------------------------------------ a customer
  async welcome(who, skill = null) {
    if (!who) { await this.choose(); return; }
    this.wordReady = await wordStripReady();
    if (!this.alive) return;
    const s = this.save, n = this.nums; this.sold = false; this.said = {};
    this.order = visitFor(s, n, who, { skill, mark: markFor(who, s.served, this.wordReady) });
    this.bag = []; this.marks = []; this.word = null; this.sneakDone = !this.order.sneak; this.missed = 0; this.shown = 0; this.peeks = 0; this.trays = null; this.price = null; this.coinsIn = null; this.scored = false; this.pending = null; this.rung = false; this.checking = false; this.receiptKey = '';
    this.setPhase('ask'); this.keep('shop'); this.dress(); await this.enter(); if (!this.alive) return;
    await this.ask();
  }
  dress() {
    this.bagIn.replaceChildren(); for (const item of this.bag) this.bagIn.append(item.el);
    this.endBench(); this.lights.dataset.sum = ''; this.lights.replaceChildren(); if (this.order.job) { this.belt = []; this.beltN = 0; this.beltEl.replaceChildren(); this.drawSlip(); } else this.layBelt();
    this.dressGuest(); this.pose(this.order.job ? 'ask' : 'happy'); this.arrange(); if (this.order.job && (this.resumed || this.phaseSaved) === 'shop') this.openBench(this.order.job, this.trays);
  }
  async resumeOrder() {
    const now = this.save.now; this.order = now.order; this.wordReady = await wordStripReady(); if (!this.alive) return;
    this.bag = now.bag.map(good => this.item(good)); this.marks = now.marks; this.word = now.word; this.sneakDone = now.sneakDone || !now.order.sneak; this.missed = now.missed; this.shown = now.shown; this.peeks = now.peeks || 0; this.trays = now.trays; this.price = now.price; this.coinsIn = now.coins; this.scored = now.phase !== 'shop'; this.sold = now.sold; this.rung = now.phase !== 'shop' && !now.sold; this.phaseSaved = now.phase;
    this.resumed = now.phase; this.guestEl.classList.add('is-here');
    this.dress();
    // The shutter still opens to her hand; behind it everything is as she left it.
    this.welcome = async () => { delete this.welcome; const p = this.resumed; this.resumed = null; if (p === 'shop') await this.ask(true); else await this.checkout(p); };
  }
  keep(phase) {
    if (this.sold && phase !== 'mark') return Promise.resolve(); // paid: only her drawing on the bag is still open
    this.phaseSaved = phase;
    this.save.now = phase ? { order: this.order, phase, sold: !!this.sold, bag: this.bag.filter(i => i.good).map(i => i.good), marks: this.marks || [], word: this.word || null, sneakDone: this.sneakDone, shown: this.shown, missed: this.missed, peeks: this.peeks, trays: this.trays || [], price: this.price || null, coins: this.coinsIn || [] } : null;
    return this.store();
  }
  store() { return saveShop(this.save); }
  setPhase(p) { this.phase = p; this.root.dataset.phase = p; this.touched(); }
  pose(kind) {
    if (kind === 'ask' && this.phase === 'pay' && this.order.by === 'coins') kind = 'gave'; // their coins are down, and their purse is still in their hand
    const g = GUESTS[this.order.who], purse = kind === 'pay' || kind === 'gave', src = purse ? shopArt(this.order.who + '-' + kind) : g.art(g[kind] || g.ask); this.guestPic.classList.toggle('is-paying', purse); if (!this.guestPic.src.endsWith(src)) this.guestPic.src = src; this.size(this.guestPic, src); this.guestEl.classList.toggle('is-small', !!g.small); }
  // Every pose of one person stands equally tall, whatever empty edge its painting has.
  size(img, src) { const [tall, under] = figure(src); img.style.height = 100 / tall + '%'; if (img.classList.contains('mk-guest-pic')) img.style.marginTop = ''; img.style.setProperty('--under', under / tall * 100 + '%'); }
  hop(node, name = 'hop') { if (!node) return; node.classList.remove('do-hop', 'do-shake', 'do-nod', 'do-pulse', 'do-big', 'do-small'); void node.offsetWidth; node.classList.add('do-' + name); }
  async enter() {
    this.guestEl.classList.remove('is-here', 'is-gone'); if (!this.order.job) { this.stand('hello', true); await this.wait(this.nums.sales < 3 ? 650 : 200); if (!this.alive) return; } void this.guestEl.offsetWidth; this.guestEl.classList.add('is-here'); if (this.belt.length) void this.wait(460).then(ok => ok && this.basket.classList.add('is-out'));
    const hello = this.shutterAsked ? Promise.resolve() : this.say('mkt_' + this.order.who + '_hello');
    this.shutterAsked = false;
    this.play('knock');
    await Promise.all([this.wait(760), this.heard(hello)]);
  }
  ask(short = false) { return this.order.job ? this.askBench(short) : this.askSale(short); }
  peek() {
    if (!this.order?.job) return;
    if (this.slip.classList.contains('is-folded')) { this.slip.classList.remove('is-folded'); this.peeks++; this.play('unwrap'); if (this.order.job) this.sayJob(undefined, true); clearTimeout(this.foldTimer); this.foldTimer = setTimeout(() => { if (this.alive && this.order?.job?.hide) this.slip.classList.add('is-folded'); }, 3200); return; }
    this.hop(this.slip, 'nod'); this.hop(this.guestEl, 'nod'); this.play('tap'); if (this.bench) { const b = this.bench, again = this.phase === 'shop' && ['take', 'compare'].includes(b.job.skill) && !b.busy && !b.lifted; if (again) this.peeks++; const story = again ? b.intro(true) : null; void Promise.resolve(b.job.skill === 'take' ? story : null).then(() => { if (this.alive && this.bench === b) this.sayJob(b.job, true); }); }
  }
  drawSlip(job = this.order.job) { this.slip.classList.remove('is-heard'); this.slip.dataset.job = job.skill; this.slip.replaceChildren(wishPicture(job, this.order.who), wishFold(job, this.order.who)); }

  item(good, toy = null) { const node = el('mk-item'); node.append(pic(toy ? shopArt(toy) : goodArt(good))); const item = { good, toy, el: node, scanned: false }; node.addEventListener('pointerdown', e => this.grab(e, item)); return item; }

  // ------------------------------------------------------------------ her hand
  point(e) { const r = this.root.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  grab(e, item) {
    // A second finger can catch the same fruit on its way to the scanner.
    // It already has a beep, a place in the bag and a price on the receipt.
    if (this.held || this.phase !== 'shop' && !item.toyHome || (e.button || 0) > 0 || item.flying || item.going) return;
    e.preventDefault(); e.stopPropagation();
    // What is in the bag has been scanned and is on its way home: it only wriggles.
    if (!item.belt && !item.toyHome) { this.play('tap'); this.hop(item.el.firstChild, 'pulse'); return; }
    if (item.toyHome) this.play('giggle'); this.play('market_pick'); const p = this.point(e), size = Math.round(item.toyHome ? this.L.ledge.size * 1.1 : this.L.belt.slot * 1.02);
    Object.assign(item.el.style, { left: '0', top: '0', width: size + 'px', height: size + 'px', zIndex: 5 }); item.el.className = 'mk-item is-held' + (item.sneak ? ' is-sneak' : ''); // it stays where it is in the page: WebKit cancels the touch of anything that is moved to another parent
    this.ledge.classList.toggle('is-lifting', !!item.toyHome); this.held = { item, id: e.pointerId, p, at: { ...p }, start: { ...p }, moved: 0, v: 0 };
    try { this.root.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    this.follow();
  }
  follow() {
    const step = () => {
      const h = this.held; if (!h || !this.alive) return;
      // A little weight: the thing swings behind her finger, but never lags her touch.
      h.at.x += (h.p.x - h.at.x) * .62; h.at.y += (h.p.y - h.at.y) * .62; h.v += ((h.p.x - h.at.x) * .5 - h.v) * .3;
      h.item.el.style.transform = `translate(${h.at.x}px, ${h.at.y}px) translate(-50%,-62%) rotate(${Math.max(-24, Math.min(24, h.v))}deg)`;
      this.overScanner(); h.raf = requestAnimationFrame(step);
    }; step();
  }
  move(e) { const h = this.held; if (!h || e.pointerId !== h.id) return; const p = this.point(e); h.moved = Math.max(h.moved, Math.hypot(p.x - h.start.x, p.y - h.start.y)); h.p = p; }
  overScanner() {
    const h = this.held; if (!h || h.item.scanned || h.item.toyHome) return;
    const s = this.L.scanner, pad = s.h * .35;
    if (h.at.x > s.x + s.w * .06 && h.at.x < s.x + s.w * .94 && h.at.y > s.y - pad && h.at.y < s.y + s.h + pad) this.scan(h.item);
  }
  /** Contact: light, beep, and one more picture on the till, all at once. */
  scan(item) {
    item.scanned = true; this.scanner.classList.remove('is-lit', 'is-odd'); void this.scanner.offsetWidth;
    if (item.sneak) { this.caught(item); return; }
    this.scanner.classList.add('is-lit'); this.hop(item.el.firstChild, 'pulse'); this.play('market_scan'); this.pending = item; this.scanned(item);
  }
  drop(e, cancelled) {
    const h = this.held; if (!h || e.pointerId !== h.id) return;
    cancelAnimationFrame(h.raf); this.held = null; const { item } = h, at = h.p;
    const over = (r, pad = 0) => at.x > r.x - pad && at.x < r.x + r.w + pad && at.y > r.y - pad && at.y < r.y + r.h + pad;
    if (item.toyHome) { if (over(this.L.bag, 30) && !cancelled) void this.toyInBag(item, h.at); else void this.toyHome(item, h.at); return; }
    if (item.gone) return;
    if (cancelled && !item.scanned) { void this.back(item, h.at); return; }
    if (item.scanned) { void this.toBag(item, h.at); return; }
    // A tap, or straight for the bag: it hops over the scanner on the way.
    if (h.moved < 14 || over(this.L.bag, 24)) { void this.viaScanner(item, h.at); return; }
    void this.back(item, h.at);
  }
  fly(node, a, b, { ms = 380, arc = 90, spin = 0, scale = 1 } = {}) {
    const f = t => `translate(${a.x + (b.x - a.x) * t}px, ${a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * arc}px) translate(-50%,-50%) rotate(${spin * t}deg) scale(${1 + (scale - 1) * t})`;
    node.style.transform = f(1); if (calm() || !node.animate) return Promise.resolve();
    return node.animate(Array.from({ length: 13 }, (_, i) => ({ transform: f(i / 12) })), { duration: ms, easing: 'linear' }).finished.catch(() => {});
  }
  async back(item, at) { item.flying = true; await this.fly(item.el, at, this.beltSpot(item), { ms: 300, arc: 40 }); item.flying = false; if (this.alive) { this.placeBelt(); this.play('place'); } }
  centre(node) { const r = node.getBoundingClientRect(), o = this.root.getBoundingClientRect(); return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2 }; }
  async viaScanner(item, at) {
    const s = mid(this.L.scanner); item.going = true; await this.fly(item.el, at, s, { ms: 420, arc: 110 }); if (!this.alive) return;
    this.scan(item); if (item.gone) return; await this.wait(260); if (this.alive) await this.toBag(item, s);
  }
  async toBag(item, at) {
    const b = this.L.bag; this.bag.push(item); if (this.pending === item) this.pending = null; item.belt = false;
    await this.fly(item.el, at, { x: b.x + b.w * .55, y: b.y + b.h * .3 }, { ms: 330, arc: 90, spin: 20, scale: .8 }); if (!this.alive) return;
    item.el.className = 'mk-item is-in'; this.bagIn.append(item.el); this.placeBag(); this.hop(this.bagEl, 'pulse'); this.play('market_bag'); this.keep('shop'); this.bagged();
  }
  placeBag() {
    const { w, h } = this.L.bag, n = this.bag.length, size = Math.min(w * .44, w * (n > 4 ? .34 : .44));
    this.bag.forEach((item, i) => { if (item.el.parentNode !== this.bagIn) return; const per = n > 4 ? Math.ceil(n / 2) : Math.max(n, 1), row = Math.floor(i / per), col = i % per, inRow = Math.min(per, n - row * per);
      Object.assign(item.el.style, { width: size + 'px', height: size + 'px', left: w * .55 + (col - (inRow - 1) / 2) * Math.min(size * .62, w * .66 / inRow) + 'px', top: h * (.33 - row * .1) + (col % 2) * 5 + 'px', zIndex: 3 - row, transform: `translate(-50%,-50%) rotate(${(col - (inRow - 1) / 2) * 9}deg)` }); });
  }

  // ------------------------------------------------------------------ the one who is not a mango
  caught(item) {
    const s = item.sneak, h = this.held; item.gone = true; this.belt = this.belt.filter(i => i !== item); item.el.querySelector('.mk-price')?.remove(); if (s.good === 'mango') this.say('mkt_sneak'); this.sneakDone = true; this.scanner.classList.add('is-odd'); this.play('market_mixup');
    const at = h?.item === item ? { ...h.at } : mid(this.L.scanner); if (h?.item === item) { cancelAnimationFrame(h.raf); this.held = null; }
    item.el.firstChild.src = shopArt(s.caught); item.el.classList.remove('is-sneak'); item.el.classList.add('is-laughing');
    void (async () => {
      const c = mid(this.L.scanner); await this.fly(item.el, at, { x: c.x, y: c.y - this.L.scanner.h * .8 }, { ms: 260, arc: 60 }); if (!this.alive) return;
      this.play(laughFor(this.order.who, 'cat_laugh')); this.hop(this.guestEl, 'nod'); await this.wait(1500); if (!this.alive) return;
      if (!this.save.toys.includes(s.toy)) this.save.toys.push(s.toy);
      item.el.remove(); this.keep('shop'); this.bagged(); this.setToys(s.toy, { x: c.x, y: c.y - this.L.scanner.h * .8 });
    })();
  }
  /** Toys she has caught sit on her counter and keep her company. */
  setToys(fresh = null, from = null) {
    if (!this.L || !this.save) return; const L = this.L.ledge, caught = { spider: 'spider-caught', kitty: 'kitty-caught', bear: 'bear-caught', chellar: 'chellar-coin' };
    this.toyItems ||= new Map();
    this.save.toys.slice(0, 4).forEach((toy, i) => {
      let t = this.toyItems.get(toy);
      if (!t) { t = this.item(null, caught[toy]); t.toyHome = toy; this.toyItems.set(toy, t); }
      t.spot = { x: L.x + i * L.gap, y: L.y }; if (this.held?.item === t) return;
      t.el.className = 'mk-item is-toy'; Object.assign(t.el.style, { width: L.size + 'px', height: L.size + 'px', left: '0', top: '0', zIndex: '' });
      this.ledge.append(t.el); if (toy === fresh && from) void this.fly(t.el, from, t.spot, { ms: 460, arc: 90 }); else t.el.style.transform = `translate(${t.spot.x}px,${t.spot.y}px) translate(-50%,-50%)`;
    });
  }
  async toyHome(t, at) { this.play('giggle'); await this.fly(t.el, at, t.spot, { ms: 360, arc: 80 }); if (this.alive) this.setToys(); }
  async toyInBag(t, at) {
    const b = this.L.bag, top = { x: b.x + b.w * .5, y: b.y + b.h * .22 };
    await this.fly(t.el, at, top, { ms: 260, arc: 60 }); if (!this.alive) return; this.play('market_bag'); this.pose('happy'); this.hop(this.guestEl); await this.wait(420); this.play(laughFor(this.order.who)); this.hop(this.bagEl, 'pulse'); await this.wait(500);
    if (this.alive) { if (this.phase.startsWith('shop')) this.pose('ask'); await this.toyHome(t, top); }
  }

  // ------------------------------------------------------------------ the trays: number play
  calm() { return calm(); }
  benchOpen() { return this.phase === 'shop' || this.phase === 'pay'; }
  openBench(job, saved = null) {
    this.bench?.destroy(); this.bench = null; this.told = {}; this.tongue = tongueFor(this.order.who); // one count in one language, from the scanner to the drawer: Ba, Dada and Hiral Ba in Gujarati (Balk, Dec 25)
    this.root.dataset.bench = job.skill; this.arrange();
    this.bench = new Bench(this, job, { saved, onChange: trays => { if (job.skill === 'price') { this.coinsIn = trays[0]; this.keep('pay'); if (this.bench?.auto && this.bench.check().ok) void this.ringBench(); else this.payRest(); } else { this.trays = trays; this.keep('shop'); } } });
  }
  /** She stops, and that is her answer: nobody has to know about the till. All there and her hand
   * at rest: they nod, and the drawer shuts. Too much: they say so. The till and the drawer still
   * answer at once. Not enough yet is no answer, only a pause (help() looks after that). */
  payRest(wait = null) {
    clearTimeout(this.resting); const b = this.bench, on = () => this.alive && this.bench === b && this.phase === 'pay' && !b.fixing && !b.ringing; if (!b || b.job.skill !== 'price' || b.auto) return;
    const r = b.check(), plain = b.job.cells > b.job.want, ms = wait ?? (r.ok ? (plain ? 1900 : 900) : r.over ? 1700 : 0); if (!ms || r.empty) return;
    if (r.ok && !wait) void this.wait(ms * .45).then(() => { if (on() && !b.held && !b.landing && b.check().ok) { this.hop(this.guestEl, 'nod'); this.till.classList.add('is-ready'); } });
    this.resting = setTimeout(() => { if (!on()) return; if (b.held || b.landing || b.busy) { this.payRest(400); return; } const now = b.check(); if (now.ok || now.over) void this.ringBench(); }, ms); this.timers.add(this.resting);
  }
  laughGuest() { this.play(laughFor(this.order.who)); }
  endBench() { const was = this.root?.dataset.bench; this.bench?.destroy(); this.bench = null; if (was) { delete this.root.dataset.bench; this.arrange(); } }
  shakeGuest() { this.hop(this.guestEl, 'shake'); }
  mouth() { const r = this.guestPic.getBoundingClientRect(), o = this.root.getBoundingClientRect(); return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height * (this.guestEl.classList.contains('is-small') ? .5 : .3) }; }
  munch(who) { if (who === this.order?.who) { this.pose('happy'); this.hop(this.guestEl, 'nod'); } this.play('crunch'); }
  dance(ms) { if (this.guestEl.classList.contains('is-here')) { this.guestEl.classList.add('is-dancing'); clearTimeout(this.dancing); this.dancing = setTimeout(() => this.guestEl?.classList.remove('is-dancing'), ms); } }
  /** The till says how much there is: the numeral, always beside the things themselves. */
  showNumber(n) { if (this.root.dataset.bench === 'price') { this.paidSoFar(n); return; } this.lights.dataset.sum = ''; const f = el('mk-figure'); f.textContent = n === null ? '' : String(n); this.lights.replaceChildren(f); if (n) this.hop(f, 'pulse'); }
  sayJob(job = this.bench?.job || this.order.job, asked = false) {
    // She may ask as often as she likes by touching the order. Nobody repeats it at her: twice
    // aloud at most, and after that it is only acted out.
    this.told ||= {}; const quiet = !asked && ((this.told.job || 0) >= 2 || !!this.bench?.held); if (!asked && !quiet) this.told.job = (this.told.job || 0) + 1;
    if (job.skill !== 'count' && job.skill !== 'price') return this.bench?.ask({ quiet }) || Promise.resolve();
    void this.bench?.ask({ quiet: true });
    // Once she has really heard "saat", the folded order can be just Ba's face and an ear.
    return quiet ? Promise.resolve() : this.number(job.want, true).then(key => { if (!this.alive) return; if (String(key).startsWith('gu_')) this.slip.classList.add('is-heard'); if (!key) this.hop(this.slip.querySelector('.wk-num') || this.slip, 'pulse'); });
  }
  async askBench(short = false) {
    const b = this.bench, job = this.order.job; if (!b) return;
    this.setPhase('shop'); this.slip.classList.remove('is-folded'); if (job.skill === 'take') { this.slip.classList.remove('is-open'); await Promise.race([this.say('mkt_job_look'), this.wait(2700, true)]); if (!this.alive || this.bench !== b) return; await b.intro(); if (!this.alive || this.bench !== b) return; this.slip.classList.add('is-open'); this.pose('ask'); await this.wait(500); if (this.alive && this.bench === b && this.phase === 'shop') this.sayJob(); }
    else { this.slip.classList.add('is-open'); if (['join', 'compare'].includes(job.skill)) void b.intro(); this.sayJob(); }
    if (job.hide && !short) { await this.wait(4200); if (this.alive && this.phase === 'shop' && this.bench === b && !b.fixing) this.slip.classList.add('is-folded'); }
  }
  async ringBench() {
    const b = this.bench; if (!this.benchOpen() || b.ringing) return; this.hop(this.bell, 'pulse');
    // Rung early: it is remembered, and judged once, when everything she sent has landed.
    b.ringing = true; for (let i = 0; (b.held || b.busy || b.landing) && i < 60 && this.alive && this.bench === b; i++) await this.wait(60); b.ringing = false; if (!this.alive || this.bench !== b || !this.benchOpen() || b.held || b.busy) return;
    this.slip.classList.remove('is-folded'); const r = await b.ring(); if (!this.alive || this.bench !== b) return;
    if (r === null) { this.pose('look'); this.shakeGuest(); this.sayJob(); await this.wait(800); if (this.alive && this.bench === b) this.pose('ask'); return; }
    if (r !== true) return;
    // Somebody black and quick, now and then, when she is sure she is finished.
    if (this.phase === 'shop' && b.job.skill === 'count' && b.job.step >= 1 && this.order.who !== 'chellar' && !this.snatched && !this.missed && Math.random() < .34) { this.snatched = true; if (await b.snatch()) return; }
    await this.benchRight(false);
  }
  async benchRight(fixed) {
    const b = this.bench; if (!b || this.settling) return; this.settling = true;
    try {
      this.setPhase(this.phase === 'pay' ? 'paid' : 'packing'); if (b.job.skill === 'price') { if (fixed) this.play('market_fix'); this.benchDone?.(); return; }
      this.pose('happy'); this.hop(this.guestEl);
      if (b.job.skill === 'share') { b.chipEls.forEach((n, i) => { if (n) { b.mood(i, 'happy'); this.hop(n.firstChild); } }); await Promise.all([this.wait(1000), Promise.race([this.say('mkt_fair'), this.wait(3200, true)])]); if (this.alive && b.pile.length) await this.leftover(b); }
      if (b.job.skill === 'ways') { const c = b.check(); this.split = c.split; if (!c.again) this.say('mkt_new_way'); await this.waysCard(b.job, c.split); }
      if (!this.alive) return; await this.pack(b); if (!this.alive) return; this.settling = false; await this.right(fixed);
    } finally { this.settling = false; }
  }
  /** One that will not go round is nobody's, so it is hers. Three bites. */
  async leftover(b) {
    const p = b.pile[0], face = pic('assets/art/final/people/rayna/giggle.webp', 'mk-me'); this.air.append(face); this.say('mkt_left_over'); await this.wait(420); if (!this.alive) return;
    const to = { x: this.W * .5, y: this.H - face.clientHeight * .52 }; p.el.style.zIndex = 9; await this.fly(p.el, p.at, to, { ms: 520, arc: 80 }); for (const k of [.72, .44, 0]) { if (!this.alive) return; this.play('munch'); p.el.style.transform = `translate(${to.x}px,${to.y}px) translate(-50%,-50%) scale(${k})`; this.hop(face, 'nod'); await this.wait(300); }
    p.el.remove(); face.classList.add('is-off'); await this.wait(240); face.remove();
  }
  /** The ways she has found so far, side by side: three and two, one and four. */
  async waysCard(job, split) {
    const card = el('mk-ways'), all = [...new Set([...job.found, split])].slice(-4); for (const a of all) { const row = el('mk-way' + (a === split ? ' is-new' : '')); for (let i = 0; i < job.want; i++) row.append(pic(goodArt(job.goods[i < a ? 0 : 1]))); card.append(row); }
    this.air.append(card); this.play('market_stamp'); await this.wait(1700); card.remove();
  }
  showWays(split) { const j = this.bench.job; void this.waysCard({ ...j, found: j.found.filter(n => n !== split) }, split); }
  /** What she counted goes over the scanner one after another, beep beep beep, into the bag. */
  async pack(b) {
    const list = b.harvest(), c = b.G.cell, n = list.length; this.root.dataset.bench = 'pack'; for (const i of this.bag) i.el.remove(); this.bag = [];
    const s = mid(this.L.scanner), bag = this.L.bag, top = { x: bag.x + bag.w * .55, y: bag.y + bag.h * .3 }, gap = Math.max(70, 150 - n * 7); this.showNumber(0);
    await this.wait(200); if (!this.alive) return;
    await Promise.all(list.map(async (p, i) => {
      await this.wait(i * gap); if (!this.alive) return; const node = p.el; node.style.width = node.style.height = c * .94 + 'px'; node.classList.remove('is-odd'); this.air.append(node);
      await this.fly(node, p.at, s, { ms: 300, arc: 60 }); if (!this.alive) return; this.scanner.classList.remove('is-lit'); void this.scanner.offsetWidth; this.scanner.classList.add('is-lit'); this.play('market_scan'); this.showNumber(i + 1);
      await this.fly(node, s, top, { ms: 300, arc: 70, spin: 20, scale: .8 }); node.remove(); if (!this.alive) return;
      if (this.bag.length < 6) { const it = this.item(p.good); it.el.className = 'mk-item is-in'; this.bag.push(it); this.bagIn.append(it.el); this.placeBag(); } this.hop(this.bagEl, 'pulse'); if (i % 3 === 0) this.play('market_bag');
    }));
    if (!this.alive) return; void this.number(n); await this.wait(350); this.endBench();
  }
  /** What she just did by herself, or didn't, decides how the next one of its kind goes. */
  score(skill = this.order.skill, want = this.order.job?.want ?? this.order.job?.n ?? 0) {
    if (skill !== 'price') { if (this.scored) return; this.scored = true; this.nums.last = skill; }
    const n = this.nums, step = n.skills[skill].at; n.skills[skill] = afterJob(skill, n.skills[skill], { missed: this.missed, shown: this.shown, peeks: this.peeks, visit: this.save.served + 1 });
    n.log = [...n.log, { skill, step, want, missed: this.missed, shown: this.shown, peeks: this.peeks, at: Date.now() }].slice(-60);
    if (skill === 'ways' && this.split) { const k = this.order.job.want, had = n.ways[k] || []; n.ways[k] = had.length >= k - 2 && !had.includes(this.split) ? [] : [...new Set([...had, this.split])]; }
    void saveNumbers(n);
  }

  // ------------------------------------------------------------------ what she made up for them is right
  async ring() { if (this.bench) await this.ringBench(); }
  async right(fixed = false) {
    this.setPhase('right'); this.pose('happy'); this.hop(this.guestEl); this.score(); if (!fixed) this.play('shop_bell'); this.say(fixed ? 'shop_fixed' : 'mkt_thanks');
    await this.wait(1100); if (this.alive) await this.checkout();
  }

  // ------------------------------------------------------------------ make it theirs
  async markStep() {
    if (this.order.mark === 'word' && this.wordReady) { if (await this.tag()) { await this.marked(); return; } if (!this.alive) return; }
    this.setPhase('mark'); this.keep('mark'); this.pose('happy');
    const sheet = el('mk-sheet'), big = el('mk-big'), face = el('mk-face', 'canvas'), pots = el('mk-pots'), who = this.order.who; big.append(pic(shopArt('bag')), face);
    let paper; const inks = INKS.map(c => { const b = press('mk-pot', 'color', () => { paper.color = c; for (const o of inks) o.classList.toggle('is-on', o === b); this.play('tap'); }); b.style.setProperty('--c', c); return b; }); pots.append(...inks);
    const undo = press('mk-undo', 'Undo', () => paper.undo()); undo.innerHTML = iconSVG('undo');
    const give = press('mk-give', 'Give the bag to ' + who, () => this.giving?.()); give.append(pic(GUESTS[who].art(GUESTS[who].happy))); const arrow = el('mk-give-arrow', 'span'); arrow.innerHTML = iconSVG('next'); give.append(arrow);
    sheet.append(big, pots, undo, give); this.root.append(sheet); this.sheet = sheet;
    this.bigPlace = () => { const b = this.L.big; put(big, b); Object.assign(face.style, { left: BAG_FACE.x * 100 + '%', top: BAG_FACE.y * 100 + '%', width: BAG_FACE.w * 100 + '%', height: BAG_FACE.h * 100 + '%' }); };
    this.bigPlace(); if (!speech.isSpeaking()) this.say('mkt_bag_draw'); this.play('unwrap');
    paper = this.paper = new Paper(face, { marks: this.marks, color: INKS[[0, 3, 4, 2][this.save.served % 4]], width: 38, onChange: m => { this.marks = m; this.keep('mark'); give.classList.toggle('is-ready', m.length > 0); undo.disabled = !m.length; } });
    inks[INKS.indexOf(paper.color)].classList.add('is-on'); undo.disabled = !this.marks.length; give.classList.toggle('is-ready', this.marks.length > 0);
    await new Promise(done => { const go = () => { this.stops.delete(done); done(); }; this.stops.add(done); this.giving = go; });
    if (!this.alive) return;
    this.marks = paper.marks; paper.destroy(); this.paper = null; this.bigPlace = null; this.play('market_stamp'); sheet.classList.add('is-going'); this.arrange(); await this.wait(430); sheet.remove(); this.sheet = null;
    if (this.alive) await this.marked();
  }
  async marked() { this.bagDone(); this.arrange(); await this.wait(120); if (this.alive) await this.handOver(); }
  /** She wrote it, so it is read out, once, the moment it is whole. */
  readName(word) { if (this.readOut === this.strip) return; this.readOut = this.strip; if (this.alive && !document.hidden && !settings.get().muted) void speech.word(word)?.catch?.(() => {}); }
  /** Their whole short name on the bag's tag. Resolves false when writing is not available. */
  async tag() {
    let WordStrip; try { ({ WordStrip } = await import('../word-strip.js')); } catch { return false; }
    if (!this.alive || !WordStrip) return false;
    this.setPhase('mark'); this.keep('mark'); const word = GUESTS[this.order.who].word;
    const sheet = el('mk-sheet mk-sheet--tag'), tag = el('mk-tag'), host = el('mk-tag-host'), face = pic(GUESTS[this.order.who].art(GUESTS[this.order.who].happy), 'mk-tag-face'); tag.append(el('mk-tag-hole'), host); sheet.append(face, tag); let enough = () => {}; const give = press('mk-give', 'That is enough', () => enough()); give.append(pic(face.src)); const arrow = el('mk-give-arrow', 'span'); arrow.innerHTML = iconSVG('next'); give.append(arrow); sheet.append(give); this.root.append(sheet); this.sheet = sheet; this.say('mkt_tag_name'); const wrote = () => (this.strip?.getMarks?.() || []).length > 0;
    const ok = await new Promise(done => { this.stops.add(() => done(false)); enough = () => { this.play('tap'); done(wrote() ? 'enough' : false); }; try { this.strip = new WordStrip(host, { word, purpose: 'tag', paper: false, resume: this.word || null, readsWord: true, onLetter: () => { if (this.strip?.done) this.readName(word); }, onChange: state => { this.word = state; this.keep('mark'); give.classList.toggle('is-ready', wrote()); }, onDone: () => done(true) }); } catch (e) { console.info('[shop] tag', e); done(false); } });
    if (!this.alive) return false;
    // Her finished word stays in sight while they enjoy it, and rides out on the tag.
    // One letter is a present too: with "that's enough" it goes on the bag as it is.
    if (ok) { give.remove(); this.marks = tagMarks(this.strip.getMarks?.()); this.wrote = ok === true ? word : ''; this.hop(face); this.play('market_stamp'); if (ok === true) this.readName(word); await this.wait(ok === true ? 1700 : 500); if (!this.alive) return false; }
    sheet.classList.add('is-going'); this.arrange(); await this.wait(430); this.strip?.destroy?.(); this.strip = null; sheet.remove(); this.sheet = null; return !!ok;
  }

  // ------------------------------------------------------------------ what they do with it
  async jokeStep() {
    this.setPhase('joke'); const lane = el('mk-lane'), who = this.order.who, actor = el('mk-actor'), body = pic('', 'mk-actor-pic'), bag = el('mk-actor-bag'), ink = el('mk-bag-ink', 'canvas');
    lane.append(pic(shopArt(this.L.tall ? 'lane-tall' : 'lane'), 'mk-lane-art'), actor); lane.firstChild.addEventListener('error', () => { lane.firstChild.src = shopArt(this.L.tall ? 'room-tall' : 'room'); lane.classList.add('is-room'); }, { once: true });
    const things = el('mk-actor-things'); this.bag.filter(i => i.good && i.good !== this.order.star).slice(0, 3).forEach((i, k) => { const p = pic(goodArt(i.good)); p.style.left = 26 + k * 20 + '%'; things.append(p); });
    bag.append(pic(shopArt('bag'), 'mk-bag-back'), things, pic(shopArt('bag'), 'mk-bag-front'), ink); actor.append(body, bag); this.root.append(lane); this.lane = lane;
    Object.assign(ink.style, { left: BAG_FACE.x * 100 + '%', top: BAG_FACE.y * 100 + '%', width: BAG_FACE.w * 100 + '%', height: BAG_FACE.h * 100 + '%' });
    requestAnimationFrame(() => printMarks(ink, this.marks || [], { width: ink.clientWidth || 100, height: ink.clientHeight || 80 }));
    let go = null; lane.addEventListener('pointerdown', () => { if (go) { const f = go; go = null; f(); } else if (!lane.dataset.busy) { this.hop(actor); } });
    await this.wait(300);
    // The first time it is their own joke. After that, now and then, her amount is the joke.
    const been = this.save.bags.filter(b => b.who === who).length - 1, much = this.order.job ? this.order.job.want || this.order.job.n : this.order.lines.find(l => l.good === this.order.star).count, mine = been % 2 === 1 ? amountJoke(who, this.order.star, much) : null;
    for (const beat of mine || jokeFor(this.order)) {
      if (!this.alive) return; await this.show(body, beat); if (!this.alive) return; actor.dataset.move = beat.move || ''; actor.classList.toggle('is-wait', !!beat.wait); if (beat.sound) this.play(laughFor(who, beat.sound)); if (beat.spray) this.spray(lane, actor, beat.spray); if (beat.juggle) this.juggle(actor, beat.juggle, beat.hold || beat.wait, beat.count || 3); if (beat.stack) await this.pileUp(actor, body, bag, beat.stack); if (beat.topple) this.topple(lane);
      if (beat.wait) await Promise.race([new Promise(r => { go = r; }), this.wait(beat.wait)]); else await this.wait(beat.hold); go = null; actor.classList.remove('is-wait');
      if (beat.leave) { actor.dataset.move = 'leave'; this.play('patter'); await this.wait(1500); }
    }
    if (this.alive) setTimeout(() => this.alive && void this.finish(), 0);
  }
  async show(img, beat) { const src = beat.art(); if (img.dataset.src === src) return; img.dataset.src = src; this.size(img, src); await new Promise(done => { const t = setTimeout(done, 900); img.onload = () => { clearTimeout(t); done(); }; img.onerror = () => { if (beat.alt && img.src.indexOf(beat.alt()) < 0) img.src = beat.alt(); else { clearTimeout(t); done(); } }; img.src = src; }); }
  spray(lane, actor, good) { if (calm()) return; const r = this.centre(actor); for (let i = 0; i < 9; i++) { const p = pic(goodArt(good), 'mk-bit'); lane.append(p); const a = -2.7 + i * .28, d = this.W * (.2 + (i % 3) * .07); p.animate([{ transform: `translate(${r.x}px,${r.y - 60}px) scale(.5)` }, { transform: `translate(${r.x + Math.cos(a) * d}px,${r.y - 60 + Math.sin(a) * d * .7}px) rotate(${i * 70}deg)`, offset: .45 }, { transform: `translate(${r.x + Math.cos(a) * d * 1.4}px,${this.H + 80}px) rotate(${i * 160}deg)` }], { duration: 1400, easing: 'cubic-bezier(.2,.7,.5,1)' }).finished.finally(() => p.remove()); } }
  /** Hers, one on top of another, with the number growing beside it. */
  async pileUp(actor, body, bag, { good, n, at }) {
    const o = this.centre(actor), r = body.getBoundingClientRect(), root = this.root.getBoundingClientRect(), stack = el('mk-pile'), x = r.left - root.left + r.width * at[0] - o.x, foot = r.top - root.top + r.height * at[1], base = actor.getBoundingClientRect().bottom - root.top - foot, size = Math.min(this.W, this.H) * .105, room = Math.max(120, foot - 70 - size), cols = n > 14 ? 3 : n > 7 ? 2 : 1, rows = Math.ceil(n / cols), step = Math.min(size * .66, room / rows);
    Object.assign(stack.style, { left: x + 'px', bottom: base + 'px' }); actor.append(stack); const num = el('mk-pile-num'); stack.append(num); const from = this.centre(bag);
    for (let i = 0; i < n; i++) { if (!this.alive) return; const p = pic(goodArt(good)); Object.assign(p.style, { width: size + 'px', height: size + 'px', bottom: Math.floor(i / cols) * step + 'px', left: ((i % cols) - (cols - 1) / 2) * size * .78 + (Math.floor(i / cols) % 2 ? 3 : -3) + 'px', zIndex: i }); stack.append(p); if (!calm() && p.animate) p.animate([{ transform: `translate(${from.x - o.x - x}px, ${this.H * .1 + Math.floor(i / cols) * step}px) scale(.6)`, opacity: 0 }, { transform: `translate(${(from.x - o.x - x) * .5}px, ${-size * 1.5}px)`, opacity: 1, offset: .55 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }); this.play('place'); num.textContent = i + 1; num.style.bottom = Math.floor(i / cols) * step + size * .2 + 'px'; num.style.left = size * (.62 + (cols - 1) * .39) + 'px'; this.hop(num, 'pulse'); await this.wait(Math.max(130, 330 - n * 16)); }
    stack.classList.add('is-wobbly'); void this.number(n);
  }
  topple(lane) { const stack = lane.querySelector('.mk-pile'); if (!stack) return; const all = [...stack.querySelectorAll('img')]; stack.querySelector('.mk-pile-num')?.remove(); stack.classList.remove('is-wobbly'); all.forEach((p, i) => { const d = (i % 2 ? 1 : -1) * (60 + (i * 53) % 240); if (calm() || !p.animate) { p.remove(); return; } p.animate([{ transform: 'none' }, { transform: `translate(${d * .5}px, ${-70 - (i * 31) % 90}px) rotate(${d}deg)`, offset: .3 }, { transform: `translate(${d}px, ${this.H * .75}px) rotate(${d * 3}deg)` }], { duration: 900, delay: (all.length - i) * 25, easing: 'cubic-bezier(.3,.2,.7,1)', fill: 'forwards' }).finished.catch(() => {}).finally(() => p.remove()); }); }
  juggle(actor, good, ms, count = 3) { if (calm()) return; for (let i = 0; i < count; i++) { const p = pic(goodArt(good), 'mk-juggle'); actor.append(p); const k = Array.from({ length: 13 }, (_, j) => { const t = j / 12 * Math.PI * 2; return { transform: `translate(${Math.cos(t) * (95 + count * 6) - 24}px,${Math.sin(t) * (70 + count * 5) - 60 - count * 6}px) rotate(${j * 40}deg)` }; }); p.animate(k, { duration: 850 + (count - 3) * 90, iterations: Math.ceil(ms / 850), delay: -i * (850 + (count - 3) * 90) / count }).finished.catch(() => {}).finally(() => p.remove()); } }
  async finish() {
    this.lane?.remove(); this.lane = null; this.guestEl.classList.remove('is-here'); this.guestEl.classList.add('is-gone'); this.slip.classList.remove('is-open'); this.checking = false; this.bag = []; this.marks = []; this.bagIn.replaceChildren(); this.drawEmpty(); await this.choose();
  }
  drawEmpty() { this.snatched = false; this.price = this.coinsIn = this.trays = null; this.pending = null; this.beltN = 0; this.belt = []; this.beltEl.replaceChildren(); this.receipt.classList.remove('is-out'); this.receiptKey = ''; this.receiptIn.replaceChildren(); this.lights.dataset.sum = ''; this.lights.replaceChildren(); this.deskBell.classList.remove('is-ready'); this.till.classList.remove('is-ready'); delete this.root.dataset.by; this.arrange(); }

  // ------------------------------------------------------------------ who next, or close?
  async choose() {
    this.endBench(); this.jar.draw(); this.guestEl.classList.remove('is-here'); const bought = await this.wishes(); if (!this.alive) return;
    if (!bought && doorwayDue({ served: this.save.served, last: this.nums.gag, lastGuest: this.save.line.at(-1), today: dayOf(Date.now()), gagDay: dayOf(this.nums.gagAt), doorDay: this.doorDay })) { this.nums.gag = this.save.served; this.nums.gagAt = Date.now(); void saveNumbers(this.nums); this.setPhase('gag'); this.guestEl.classList.remove('is-here'); await doorway(this); if (!this.alive) return; }
    this.setPhase('choose'); this.slip.classList.remove('is-open'); this.guestEl.classList.remove('is-here');
    const two = nextGuests(this.save.line), row = el('mk-choose'), n = this.nums, plans = [visitFor(this.save, n, two[0])]; plans.push(visitFor(this.save, n, two[1], { not: plans[0].skill })); const party = await this.partyWaits(); if (!this.alive) return; const start = party && `party_${party.id}_start`; this.say(PHRASES[start] ? start : 'mkt_again_or_close');
    this.save.waiting = two[0]; void saveShop(this.save); // whoever is first in the queue is the one outside, if she goes home now
    const picked = await new Promise(done => { this.stops.add(() => done(null)); two.forEach((id, i) => { const b = press('mk-waiting', 'Serve ' + id, () => done(id)); b.dataset.i = i; b.classList.toggle('is-small', !!GUESTS[id].small); const peek = el('mk-peek', 'span'); peek.append(pic(GUESTS[id].art(GUESTS[id].ask))); b.append(peek); const star = el('mk-wish'); star.append(pic(goodArt(plans[i].star))); b.append(star); row.append(b); });
      const shut = press('mk-close', 'Close the shop', () => done('close')); shut.append(pic('assets/art/final/ice-cream-shop/sign-closed.webp')); row.append(shut);
      // The best thing to do with a present is to take it to the party. It is on the counter, and it cannot keep still.
      if (party) { const b = press('mk-party is-lit', 'Take the present to the party', () => done('party')); b.append(party.small); row.append(b); row.classList.add('has-party'); }
      this.root.append(row); });
    row.remove(); if (!this.alive || !picked) return; if (picked === 'close') { await this.shut(); return; } if (picked === 'party') { this.play('door'); if (!await router.go('party', { id: party.id }) && this.alive) void this.choose(); return; } this.play('tap'); await this.welcome(picked, plans[two.indexOf(picked)].skill);
  }
  /** The party that has a present out of this shop and has not seen her since: Bear, asleep, and somebody in the bag. */
  async partyWaits() {
    try {
      if (!nextHomeOn() || !router.registered().includes('party')) return null; const [{ loadParty, stages }, { miniParty }] = await Promise.all([import('../party/save.js'), import('../party/mini.js')]);
      const now = stages(await loadParty()).find(p => !p.held && p.made.bag && !p.made.bag.theirs && !p.made.bag.seen); return now ? { id: now.id, small: miniParty(now) } : null;
    } catch (e) { console.info('[shop] no party', e?.name); return null; }
  }
  /** Closing: the shutter comes down with today's bags in front of it, and room for her own sign. */
  async shut() {
    this.setPhase('shut'); this.play('market_close'); this.shutter.classList.remove('is-up'); this.shutter.style.transition = ''; this.shutter.style.transform = 'translateY(0)'; this.ajar = this.taps = 0; await this.wait(700); if (!this.alive) return;
    const row = el('mk-today'); for (const b of this.save.bags.slice(-5)) { const one = el('mk-today-bag'), ink = el('mk-bag-ink', 'canvas'); one.append(pic(shopArt('bag')), ink); Object.assign(ink.style, { left: BAG_FACE.x * 100 + '%', top: BAG_FACE.y * 100 + '%', width: BAG_FACE.w * 100 + '%', height: BAG_FACE.h * 100 + '%' }); row.append(one); requestAnimationFrame(() => printMarks(ink, b.marks, { width: ink.clientWidth || 90, height: ink.clientHeight || 60 })); }
    this.root.append(row); this.today = row; this.play('market_stamp');
    // Her sign: she can draw right on the shutter. It is there the next time she comes.
    this.shutterSign.classList.add('is-open'); this.signPaper = new Paper(this.shutterSign, { marks: this.save.sign, color: INKS[3], width: 22, onChange: m => { this.save.sign = m; this.emblem.hidden = m.length > 0; saveShop(this.save); } });
    const again = press('mk-reopen', 'Open again', () => { if (this.again !== again) return; this.again = null; this.closeSign(); again.remove(); row.remove(); this.today = null; }); again.innerHTML = iconSVG('undo'); again.replaceChildren(pic('assets/art/final/ice-cream-shop/sign-open.webp')); this.root.append(again); this.again = again;
  }
  closeSign() { this.signPaper?.destroy(); this.signPaper = null; this.shutterSign.classList.remove('is-open'); this.paintSign(); this.phase = 'opening'; this.liftShutter(); this.shutter.classList.add('is-up'); this.play('market_open'); void this.choose(); }

  // ------------------------------------------------------------------ help when she stops
  touched(byHand = false) { if (byHand) this.patience?.touch(); this.lastTouch = performance.now(); if (!this.hand.hidden) this.stopHand(); }
  /** Where she has got to: when it changes, help starts again from its first small sign. */
  progress() { const b = this.bench; return [this.phase, this.save.served, this.bag.filter(i => i.good).map(i => i.good), this.belt.length, b && [b.state(), b.pile.length, !!b.lined, !!b.fixing], this.marks?.length || 0].map(v => JSON.stringify(v)).join('|'); }
  idle() {
    this.patience = new Patience(6500, 8000); let was = performance.now();
    this.idleTimer = setInterval(() => {
      const now = performance.now(), dt = Math.min(1500, now - was); was = now; if (!this.alive) return;
      const b = this.bench, busy = document.hidden || !!this.held || !!b?.held || !!b?.busy || !!b?.asking || !!this.landing || !!this.cardHeld || !this.hand.hidden || speech.isSpeaking();
      this.patience.first = this.nums.sales < 2 || this.phase === 'pay' ? 3600 : 6500; this.patience.again = this.phase === 'pay' ? 5000 : 8000; if (this.patience.tick(dt, this.progress(), busy)) this.help();
    }, 500); this.touched(); }
  help() {
    const at = n => this.centre(n);
    if (this.phase === 'shut' && !this.signPaper) { const p = at(this.pull); if (!this.shutterAsked) { this.shutterAsked = true; this.say('mkt_open'); } this.showHand(p, { x: p.x, y: p.y - this.H * .4 }); return; }
    // Closed: the sheet on the shutter is hers to draw on, and the little sign opens again.
    if (this.phase === 'shut' && this.signPaper) { if (this.save.sign.length || this.patience.shown % 3 === 0) { if (this.again) this.showHand(at(this.again), at(this.again)); return; } const p = at(this.shutterSign), d = this.shutterSign.clientWidth * .2; this.showHand({ x: p.x - d, y: p.y }, { x: p.x, y: p.y - d * .5 }, { x: p.x + d, y: p.y }, { x: p.x, y: p.y + d * .5 }); return; }
    if (this.bench && this.benchOpen()) {
      const path = this.bench.helpPath(); if (!path) { this.lastTouch = performance.now(); return; }
      if (path === 'bell') { this.bell.classList.add('is-ready'); this.showHand(at(this.bell), at(this.bell)); return; }
      if (this.bench.job.skill === 'price') {
        // The coins that still have to go in stir first, and the empty places call. Then the hand carries one.
        if (this.patience.shown < 2 && !this.bench.fixing) { const b = this.bench; void this.say(b.check().over ? 'mkt_coin_back' : 'mkt_coins_in'); this.hop(this.guestEl, 'nod'); b.stockEls.filter(n => !n.hidden).forEach((n, i) => void this.wait(i * 70).then(() => this.alive && this.hop(n, 'pulse'))); if (this.nums.sales > 2) return; }
        if (this.bench.fixing?.over && this.patience.shown > 1) { void this.bench.takeBack(); return; }
        if (this.nums.sales) this.shown++; this.showHand(...path); return;
      }
      // Sliding the two trays together is how a join is asked, not its answer: the hand shows it at once, and it is not counted as help.
      if (this.bench.baskets && this.bench.job?.skill === 'join') { this.showHand(...path); return; }
      // First they only ask again. The hand is help, and help is remembered.
      if (this.patience.shown < 2) { this.hop(this.guestEl, 'nod'); this.hop(this.slip, 'nod'); void this.sayJob(); this.lastTouch = performance.now(); return; }
      this.shown++; this.slip.classList.remove('is-folded'); this.showHand(...path); return;
    }
    if (this.phase === 'goal') { if (this.patience.shown < 2) { this.say('mkt_jar_goal'); return; } const two = [...this.root.querySelectorAll('.mk-treat')]; if (two.length) this.showHand(...two.map(at)); return; }
    // The way the thing goes, from their side to hers: over the scanner and into the bag.
    if (this.phase === 'shop') { const i = this.belt.find(x => !x.flying); if (!i) return; if (this.patience.shown < 2) { this.hop(i.el.firstChild, 'pulse'); if (!this.patience.hushed) this.say('mkt_scan'); } if (this.patience.shown > 1 || this.nums.sales < 2) this.showHand(this.beltSpot(i), mid(this.L.scanner), mid(this.L.bag)); return; }
    if (this.phase === 'ring') { if (this.patience.shown < 3) this.say('mkt_ring_up'); this.showHand(at(this.till), at(this.till)); return; }
    if (this.phase === 'pay' && this.cardReady) { if (this.patience.shown < 3) this.say('mkt_tap_card'); this.showHand(at(this.card), at(this.reader)); return; }
    if (this.phase === 'mark' && this.paper) { const b = this.L.big; if (!this.marks?.length) this.showHand({ x: b.x + b.w * .35, y: b.y + b.h * .65 }, { x: b.x + b.w * .75, y: b.y + b.h * .72 }); else { const g = this.sheet.querySelector('.mk-give'); this.showHand(at(g), at(g)); } return; }
    // Her customers come first: one, then the other, and every third time the party on the counter.
    if (this.phase === 'choose') { const two = [...this.root.querySelectorAll('.mk-waiting .mk-wish')], party = this.root.querySelector('.mk-party'), w = party && this.patience.shown % 3 === 0 ? party : two[(this.patience.shown - 1) % 3 % Math.max(1, two.length)]; if (w) { const p = at(w); this.hop(w, 'pulse'); this.showHand(p, p); } }
    this.lastTouch = performance.now();
  }
  showHand(...points) {
    const h = this.hand; h.hidden = false; const f = p => `translate(${p.x}px,${p.y}px)`, tap = points.every(p => p.x === points[0].x && p.y === points[0].y);
    const frames = tap ? [{ transform: f(points[0]) + ' scale(1.25)', opacity: 0 }, { transform: f(points[0]) + ' scale(1)', opacity: 1, offset: .3 }, { transform: f(points[0]) + ' scale(.82)', opacity: 1, offset: .5 }, { transform: f(points[0]) + ' scale(1)', opacity: 1, offset: .7 }, { transform: f(points[0]) + ' scale(1.2)', opacity: 0 }]
      : [{ transform: f(points[0]) + ' scale(1.2)', opacity: 0 }, { transform: f(points[0]), opacity: 1, offset: .15 }, ...points.slice(1).map((p, i) => ({ transform: f(p), opacity: 1, offset: .15 + .7 * (i + 1) / (points.length - 1) })), { transform: f(points.at(-1)) + ' scale(1.2)', opacity: 0 }];
    if (!h.animate) { h.style.transform = f(points.at(-1)); setTimeout(() => this.stopHand(), 1600); return; }
    this.handMove = h.animate(frames, { duration: tap ? 1500 : 2300, iterations: 2, easing: 'ease-in-out' }); this.handMove.finished.then(() => this.stopHand()).catch(() => {});
  }
  stopHand() { this.handMove?.cancel(); this.handMove = null; this.hand.hidden = true; this.lastTouch = performance.now(); }

  async leave() { if (this.paper) this.marks = this.paper.marks; if (this.strip) this.word = this.strip.snapshot?.() || this.word; if (this.save?.now && this.order) await this.keep(this.phaseSaved || 'shop'); }
  destroy() {
    this.alive = false; clearInterval(this.idleTimer); clearTimeout(this.foldTimer); clearTimeout(this.resting); for (const t of this.timers) clearTimeout(t); for (const stop of this.stops) stop(); this.stops.clear();
    if (this.held?.raf) cancelAnimationFrame(this.held.raf); clearTimeout(this.dancing); this.bench?.destroy(); this.things?.destroy(); this.handMove?.cancel(); this.resize?.disconnect(); this.paper?.destroy(); this.signPaper?.destroy(); this.strip?.destroy?.(); this.home?.destroy?.(); this.mute?.destroy?.(); sfx.stopScratch?.(); this.root?.remove();
  }
}
Object.assign(Shop.prototype, Sale);

let strips;
function wordStripReady() { return strips ||= import('../word-strip.js').then(m => typeof m.WordStrip === 'function').catch(() => false); }
/** A written word becomes printed marks on the bag: her own letters, across its middle. */
export function tagMarks(marks) {
  const strokes = (Array.isArray(marks) ? marks : []).map(s => ({ c: s.color || '#6a3fb5', p: (Array.isArray(s) ? s : s.points || s.p || []).map(p => Array.isArray(p) ? p : [p.x, p.y]) })).filter(s => s.p.length); if (!strokes.length) return [];
  const all = strokes.flatMap(s => s.p), x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0])), y0 = Math.min(...all.map(p => p[1])), y1 = Math.max(...all.map(p => p[1]));
  const k = Math.min(840 / Math.max(1, x1 - x0), 560 / Math.max(1, (y1 - y0) * 1.38)), w = (x1 - x0) * k, h = (y1 - y0) * k * 1.38;
  return strokes.map(s => ({ c: s.c, w: 34, p: s.p.map(p => [Math.round((p[0] - x0) * k + (1000 - w) / 2), Math.round((p[1] - y0) * k * 1.38 + (1000 - h) / 2)]) }));
}

let game = null;
export const cornerShop = {
  id: 'corner-shop',
  async mount(host, params) { host.classList.add('mk-screen'); game = new Shop(host, params); await game.start(); },
  unmount() { game?.destroy(); game = null; },
  async beforeLeave() { await game?.leave(); return true; },
  async beforeBreak() { await game?.leave(); return true; },
  busy() { return !!game?.held || !!game?.cardHeld || !!game?.bench?.held || !!game?.paper?.live; },
  get _shop() { return game; },
};
export default cornerShop;
