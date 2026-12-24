// Rayna's shop. She pulls the shutter up, someone wants something, and she runs it:
// scan it, bag it, catch the toy who is not a mango, put right what is wrong, make the
// bag theirs, take the coins, and see what they do with what she sold them.
import router, { homeButton, muteButton, iconSVG } from '../../world/router.js';
import settings from '../../state/settings.js';
import speech from '../../audio/speech.js';
import sfx from '../../audio/sfx.js';
import { GUESTS, GOOD_COLOR, goodArt, shopArt, planOrder, checkBag, afterOrder, nextGuests, markFor, wantedTotal, LEVELS } from './plan.js';
import { loadShop, saveShop, waitingAt, MAX_BAGS } from './save.js';
import { shopLayout, BAG_FACE, TILL_SCREEN } from './layout.js';
import { jokeFor } from './jokes.js';
import { Paper, printMarks } from './paper.js';
import { figure } from './figures.js';

const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
function pic(src, cls = '') { const i = el(cls, 'img'); i.src = src; i.alt = ''; i.draggable = false; i.decoding = 'async'; return i; }
function press(cls, label, act) { const b = el(cls, 'button'); b.type = 'button'; b.setAttribute('aria-label', label); if (act) b.addEventListener('click', act); return b; }
const put = (node, r) => Object.assign(node.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const mid = r => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const INKS = ['#e2463f', '#fffaf0', '#2f9e62', '#2f7fd0', '#8a4fd0', '#3a2b28'];   // each shows on brown paper
const IDLE_MS = 6500;
const HAND = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M24 58c-7-8-13-16-14-21-1-4 4-6 7-2l5 6V11c0-6 9-6 9 0v17c1-5 9-5 9 1 1-5 9-4 9 2 1-4 8-3 8 3 0 12-3 18-6 24Z" fill="#fffaf0" stroke="#4b3730" stroke-width="4" stroke-linejoin="round"/></svg>';

class Shop {
  constructor(host, params) { this.host = host; this.params = params || {}; this.alive = true; this.timers = new Set(); this.offs = []; this.phase = 'shut'; this.bag = []; this.held = null; this.stops = new Set(); }
  wait(ms) { return new Promise(resolve => { const t = setTimeout(() => { this.timers.delete(t); resolve(this.alive); }, calm() ? Math.min(ms, 500) : ms); this.timers.add(t); }); }
  say(key) {
    if (!this.alive) return Promise.resolve();
    const line = this.latestLine = speech.say(key);
    this.naming = key.startsWith('mkt_want_');
    return line;
  }
  // Play the scanner immediately. Give a short item name room to finish
  // before the number. A newer instruction always wins.
  async count(n) {
    const line = this.latestLine;
    if (this.naming) await Promise.race([line, this.wait(480)]);
    if (this.alive && this.latestLine === line) this.say(n <= 5 ? 'mkt_count_' + n : 'digit_' + n);
  }
  play(name) { if (this.alive) { try { sfx.play(name); } catch { /* a missing sound never stops play */ } } }

  async start() {
    this.save = await loadShop(); if (!this.alive) return;
    const root = this.root = el('mk'); root.dataset.phase = 'shut';
    this.room = pic(''); this.room.className = 'mk-room';
    this.street = el('mk-street'); this.guestEl = el('mk-guest'); this.guestPic = pic('', 'mk-guest-pic'); this.guestEl.append(this.guestPic); this.street.append(this.guestEl);
    this.slip = press('mk-slip', 'See the order again', () => this.peek());
    this.till = el('mk-till'); this.tillPic = pic(shopArt('till')); this.tillOpen = pic(shopArt('till-open'), 'mk-till-open'); this.lights = el('mk-lights'); this.till.append(this.tillPic, this.tillOpen, this.lights);
    this.scanner = el('mk-scanner'); this.scanner.append(pic(shopArt('scanner')), pic(shopArt('scanner-lit'), 'mk-lit'));
    this.bagEl = el('mk-bag'); this.bagIn = el('mk-bag-in'); this.bagInk = el('mk-bag-ink', 'canvas');
    this.bagEl.append(pic(shopArt('bag'), 'mk-bag-back'), this.bagIn, pic(shopArt('bag'), 'mk-bag-front'), this.bagInk);
    this.shelf = el('mk-shelf'); this.ledge = el('mk-ledge');
    this.bell = press('mk-bell', 'All done', () => this.ring()); this.bell.append(pic('assets/art/final/ice-cream-shop/bell.webp'));
    this.air = el('mk-air'); this.hand = el('mk-hand'); this.hand.innerHTML = HAND; this.hand.hidden = true;
    root.append(this.room, this.street, this.slip, this.till, this.ledge, this.bagEl, this.scanner, this.shelf, this.bell, this.air, this.hand);
    this.home = homeButton(); this.mute = muteButton(); root.append(this.home, this.mute);
    this.host.append(root);
    this.shutter = el('mk-shutter'); this.shutterSign = el('mk-sign', 'canvas'); this.pull = press('mk-pull', 'Pull the shop open'); this.emblem = el('mk-emblem'); this.emblem.append(pic(goodArt('mango')), pic('assets/art/final/people/rayna/kite-cheer.webp'), pic(goodArt('apple'))); this.shutter.append(this.emblem, this.shutterSign, this.pull); root.append(this.shutter);
    this.resize = new ResizeObserver(() => this.arrange()); this.resize.observe(root);
    root.addEventListener('pointermove', e => this.move(e)); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(t, e => this.drop(e, t !== 'pointerup'));
    root.addEventListener('contextmenu', e => e.preventDefault());
    for (const t of ['pointerdown', 'pointermove']) root.addEventListener(t, () => this.touched(), true);
    this.arrange(); this.setToys(); this.wireShutter(); this.idle();
    this.warm(); this.root.dataset.ready = 'true';
    if (this.save.now) await this.resumeOrder();
  }
  warm() { for (const n of ['scanner-lit', 'till-open', 'spider-sneak', 'spider-caught', 'bag', 'lane']) { const i = new Image(); i.src = shopArt(n); } }

  arrange() {
    const W = this.root.clientWidth, H = this.root.clientHeight; if (!W || !H) return;
    const L = this.L = shopLayout(W, H, { shelf: this.order?.shelf.length || 3, left: settings.get().handedness === 'left' });
    this.W = W; this.H = H; this.root.classList.toggle('is-tall', L.tall);
    const src = shopArt(L.tall ? 'room-tall' : 'room'); if (!this.room.src.endsWith(src)) this.room.src = src;
    this.root.style.setProperty('--counter', L.counter + 'px'); put(this.room, L.room); this.street.style.height = L.counter + 'px';
    const g = GUESTS[this.order?.who], h = g?.small ? L.counter * .66 : L.guest.h;
    Object.assign(this.guestEl.style, { left: L.guest.x + 'px', height: h + 'px', top: (g?.small ? L.counter - h * .99 : L.guest.top) + 'px' });
    put(this.slip, L.slip); put(this.till, L.till); put(this.scanner, L.scanner); put(this.bagEl, L.bag); put(this.bell, L.bell); put(this.shelf, L.shelf);
    this.shelf.style.setProperty('--slot', L.shelf.slot + 'px'); this.shelf.style.setProperty('--cols', L.shelf.cols);
    Object.assign(this.lights.style, { left: TILL_SCREEN.x * 100 + '%', top: TILL_SCREEN.y * 100 + '%', width: TILL_SCREEN.w * 100 + '%', height: TILL_SCREEN.h * 100 + '%' });
    Object.assign(this.bagInk.style, { left: BAG_FACE.x * 100 + '%', top: BAG_FACE.y * 100 + '%', width: BAG_FACE.w * 100 + '%', height: BAG_FACE.h * 100 + '%' });
    printMarks(this.bagInk, this.marks || [], { width: L.bag.w * BAG_FACE.w, height: L.bag.h * BAG_FACE.h });
    this.placeBag(); this.setToys(); this.bigPlace?.(); this.paintSign(); if (this.lane && !this.lane.classList.contains('is-room')) { const art = shopArt(L.tall ? 'lane-tall' : 'lane'); if (!this.lane.firstChild.src.endsWith(art)) this.lane.firstChild.src = art; }
  }

  // ------------------------------------------------------------------ the shutter
  paintSign() { if (this.emblem) this.emblem.hidden = !!this.save?.sign?.length; const w = this.W * .6 * .92, h = this.H * .474 * .8; printMarks(this.shutterSign, this.save?.sign || [], { width: w, height: h }); }
  wireShutter() {
    let from = null, up = 0, id = null;
    const show = (y, quick) => { this.shutter.style.transition = quick ? 'none' : ''; this.shutter.style.transform = `translateY(${-y}px)`; };
    const done = () => { if (this.phase !== 'shut') return; this.phase = 'opening'; this.liftShutter(); this.play('market_open'); this.shutter.classList.add('is-up'); void this.open(); };
    this.shutter.addEventListener('pointerdown', e => { if (this.phase !== 'shut' || this.signPaper) return; from = e.clientY; up = 0; id = e.pointerId; try { this.shutter.setPointerCapture(id); } catch { /* synthetic */ } this.play('market_pick'); });
    this.shutter.addEventListener('pointermove', e => {
      if (from === null || e.pointerId !== id) return;
      const was = up; up = Math.max(0, from - e.clientY); show(up, true);
      if (Math.floor(up / 46) !== Math.floor(was / 46)) this.play('tap');
      if (up > this.H * .42) { from = null; done(); }
    });
    const end = () => { if (from === null) return; from = null; if (up > this.H * .2) done(); else { show(0); if (up > 6) this.play('shop_thunk'); else this.nudge(); } };
    this.shutter.addEventListener('pointerup', end); this.shutter.addEventListener('pointercancel', end);
    this.pull.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') done(); });
  }
  // Up is up at any size: a share of its own height, so turning the iPad never drops it back into view.
  liftShutter() { this.shutter.style.transition = ''; this.shutter.style.transform = 'translateY(-108%)'; }
  // A tap lifts it a hand's width and lets it fall: it wants to be pulled.
  nudge() { this.shutter.animate?.([{ transform: 'translateY(0)' }, { transform: `translateY(${-this.H * .16}px)`, offset: .45, easing: 'ease-in' }, { transform: 'translateY(0)' }], { duration: 760, easing: 'ease-out' }); this.play('shop_rattle'); this.taps = (this.taps || 0) + 1; if (this.taps >= 3) { this.taps = 0; this.phase = 'opening'; this.liftShutter(); this.play('market_open'); void this.open(); } }
  async open() { await this.wait(420); if (this.alive) await this.welcome(waitingAt(this.save).who); }

  // ------------------------------------------------------------------ a customer
  async welcome(who) {
    if (!who) { await this.choose(); return; }
    this.wordReady = await wordStripReady();
    if (!this.alive) return;
    const s = this.save, first = s.served === 0;
    this.order = planOrder({ who, level: s.level, first, lastStar: s.stars[who], mark: markFor(who, s.served, this.wordReady) });
    this.bag = []; this.marks = []; this.word = null; this.sneakDone = !this.order.sneak; this.picked = 0; this.missed = 0; this.shown = 0; this.paid = 0;
    this.keep('shop'); this.dress(); await this.enter(); if (!this.alive) return;
    await this.ask();
  }
  dress() {
    this.bagIn.replaceChildren(); for (const item of this.bag) this.bagIn.append(item.el);
    this.fillShelf(); this.drawSlip(); this.drawLights(); this.pose('ask'); this.arrange();
  }
  async resumeOrder() {
    const now = this.save.now; this.order = now.order; this.wordReady = await wordStripReady(); if (!this.alive) return;
    this.bag = now.bag.map(good => this.item(good)); this.marks = now.marks; this.word = now.word; this.sneakDone = now.sneakDone || !now.order.sneak; this.picked = 0; this.missed = now.missed; this.shown = now.shown; this.paid = now.paid;
    this.resumed = now.phase; this.guestEl.classList.add('is-here');
    this.dress();
    // The shutter still opens to her hand; behind it everything is as she left it.
    this.welcome = async () => { delete this.welcome; const p = this.resumed; this.resumed = null; if (p === 'shop') await this.ask(true); else if (p === 'mark') await this.mark(); else if (p === 'pay') await this.pay(); else await this.joke(); };
  }
  keep(phase) {
    this.phaseSaved = phase;
    this.save.now = phase ? { order: this.order, phase, bag: this.bag.filter(i => i.good).map(i => i.good), marks: this.marks || [], word: this.word || null, sneakDone: this.sneakDone, shown: this.shown, missed: this.missed, paid: this.paid } : null;
    return saveShop(this.save);
  }
  setPhase(p) { this.phase = p; this.root.dataset.phase = p; this.touched(); }
  pose(kind) { const g = GUESTS[this.order.who]; const src = g.art(g[kind] || g.ask); if (!this.guestPic.src.endsWith(src)) this.guestPic.src = src; this.size(this.guestPic, src); this.guestEl.classList.toggle('is-small', !!g.small); }
  // Every pose of one person stands equally tall, whatever empty edge its painting has.
  size(img, src) { const [tall, under] = figure(src); img.style.height = 100 / tall + '%'; if (img.classList.contains('mk-guest-pic')) img.style.marginTop = ''; img.style.setProperty('--under', under / tall * 100 + '%'); }
  hop(node, name = 'hop') { node.classList.remove('do-hop', 'do-shake', 'do-nod', 'do-pulse'); void node.offsetWidth; node.classList.add('do-' + name); }
  async enter() {
    this.guestEl.classList.remove('is-here', 'is-gone'); void this.guestEl.offsetWidth; this.guestEl.classList.add('is-here');
    const hello = this.say('mkt_' + this.order.who + '_hello');
    this.play('knock');
    await Promise.all([this.wait(760), Promise.race([hello, this.wait(1450)])]);
  }
  /** The order, one thing at a time, each named as it lands. It stays in reach on the slip. */
  async ask(short = false) {
    this.setPhase('ask'); this.slip.classList.add('is-open'); this.slip.classList.remove('is-folded');
    const cells = [...this.slip.querySelectorAll('.mk-want')];
    for (const c of cells) c.classList.add('is-off');
    await this.wait(short ? 100 : 260);
    this.setPhase('shop');   // she may start as soon as she knows
    let last = null, n = 0;
    for (const c of cells) {
      if (!this.alive || !this.phase.startsWith('shop')) break;
      n = c.dataset.good === last ? n + 1 : 1; last = c.dataset.good;
      c.classList.remove('is-off'); this.play('place');
      const count = cells.filter(x => x.dataset.good === last).length;
      if (n === 1 && count > 1 && !short && !this.held && !this.bag.length && !this.pending) {
        await Promise.race([this.say('mkt_want_' + last), this.wait(1400)]);
        if (!this.alive || this.phase !== 'shop') break;
      }
      const line = count === 1 ? 'mkt_want_' + last : 'mkt_count_' + Math.min(5, n);
      await Promise.all([this.wait(short ? 160 : 520), short || this.held || this.bag.length || this.pending ? null : Promise.race([this.say(line), this.wait(1250)])]);
    }
    for (const c of cells) c.classList.remove('is-off');
    if (this.level.folds && !short) { await this.wait(2600); if (this.phase === 'shop') this.slip.classList.add('is-folded'); }
  }
  get level() { return LEVELS[this.order?.level || 0]; }
  peek() {
    if (!this.order) return;
    if (this.slip.classList.contains('is-folded')) { this.slip.classList.remove('is-folded'); this.play('unwrap'); clearTimeout(this.foldTimer); this.foldTimer = setTimeout(() => { if (this.alive && this.level.folds) this.slip.classList.add('is-folded'); }, 3200); return; }
    this.hop(this.slip, 'nod'); this.hop(this.guestEl, 'nod'); const l = this.order.lines[0]; this.say('mkt_want_' + l.good); this.play('tap');
  }
  drawSlip() {
    const paper = el('mk-slip-paper'); let n = 0;
    for (const line of this.order.lines) { const row = el('mk-row'); for (let i = 0; i < line.count; i++) { const c = el('mk-want'); c.dataset.good = line.good; c.dataset.n = i; c.append(pic(goodArt(line.good))); row.append(c); n++; } paper.append(row); }
    paper.dataset.n = n; paper.dataset.rows = this.order.lines.length; const fold = el('mk-fold'); fold.append(pic(GUESTS[this.order.who].art(GUESTS[this.order.who].ask))); this.slip.replaceChildren(paper, fold); this.tick();
  }
  /** Early on the slip fills in as she bags; later she compares for herself. */
  tick(force = false) {
    const have = {}; for (const i of this.bag) if (i.good) have[i.good] = (have[i.good] || 0) + 1;
    for (const c of this.slip.querySelectorAll('.mk-want')) c.classList.toggle('is-got', (force || this.level.ticks) && (have[c.dataset.good] || 0) > Number(c.dataset.n));
    this.bell.classList.toggle('is-ready', this.phase === 'shop' && this.level.ticks && checkBag(this.order, this.bag.map(i => i.good).filter(Boolean)).ok);
  }

  // ------------------------------------------------------------------ the shelf
  fillShelf() {
    this.shelf.replaceChildren(...this.order.shelf.map(good => {
      const b = press('mk-crate', good); b.dataset.good = good;
      b.append(pic(goodArt(good), 'mk-good mk-good--a'), pic(goodArt(good), 'mk-good mk-good--b'), pic(goodArt(good), 'mk-good mk-good--front'), el('mk-crate-board'));
      b.addEventListener('pointerdown', e => this.grab(e, b)); return b;
    }));
    this.showSneak();
  }
  sneakNext(good) { const s = this.order.sneak; return !!s && !this.sneakDone && s.good === good && this.bag.filter(i => i.good === good).length >= s.at; }
  showSneak() { for (const b of this.shelf.children) { const on = this.sneakNext(b.dataset.good), front = b.querySelector('.mk-good--front'); front.src = on ? shopArt(this.order.sneak.art) : goodArt(b.dataset.good); b.classList.toggle('has-sneak', on); } }
  item(good, toy = null) { const node = el('mk-item'); node.append(pic(toy ? shopArt(toy) : goodArt(good))); const item = { good, toy, el: node, scanned: false }; node.addEventListener('pointerdown', e => this.grab(e, null, item)); return item; }

  // ------------------------------------------------------------------ her hand
  point(e) { const r = this.root.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  grab(e, crate, from = null) {
    if (this.held || !this.phase.startsWith('shop') || (e.button || 0) > 0) return;
    e.preventDefault(); e.stopPropagation();
    if (e.pointerType === 'pen') this.penAt = performance.now(); else if (performance.now() - (this.penAt || -1e9) < 900) return;
    const p = this.point(e); let item = from;
    if (crate) { const good = crate.dataset.good, sneak = this.sneakNext(good); item = sneak ? this.item(null, this.order.sneak.art) : this.item(good); item.sneak = sneak ? this.order.sneak : null; item.crate = crate; this.hop(crate); }
    else if (item.toyHome) { this.play('giggle'); }
    else { this.bag = this.bag.filter(i => i !== item); this.placeBag(); this.drawLights(); this.tick(); this.showSneak(); }
    this.play('market_pick');
    const size = Math.round(this.L.shelf.slot * (item.toyHome ? .95 : .9));
    Object.assign(item.el.style, { left: '0', top: '0', width: size + 'px', height: size + 'px', zIndex: 5 }); item.el.className = 'mk-item is-held' + (item.sneak ? ' is-sneak' : ''); this.air.append(item.el);
    this.held = { item, id: e.pointerId, p, at: { ...p }, start: { ...p }, moved: 0, v: 0, fromBag: !crate && !item.toyHome };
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
    this.scanner.classList.add('is-lit'); this.hop(item.el.firstChild, 'pulse'); this.play('market_scan'); this.pending = item; this.drawLights();
    const n = this.bag.filter(i => i.good === item.good).length + 1; if (n <= 9) void this.count(n);
  }
  drawLights() {
    const items = this.bag.filter(i => i.good); if (this.pending && !items.includes(this.pending)) items.push(this.pending);
    this.lights.replaceChildren(...items.map((i, k) => { const l = el('mk-light' + (i === this.pending ? ' is-new' : '') + (this.phase === 'pay' && k < this.paid ? ' is-paid' : '')); l.style.setProperty('--c', GOOD_COLOR[i.good]); l.append(pic(goodArt(i.good))); return l; }));
    this.lights.dataset.n = items.length;
  }
  drop(e, cancelled) {
    const h = this.held; if (!h || e.pointerId !== h.id) return;
    cancelAnimationFrame(h.raf); this.held = null; const { item } = h, at = h.p;
    const over = (r, pad = 0) => at.x > r.x - pad && at.x < r.x + r.w + pad && at.y > r.y - pad && at.y < r.y + r.h + pad;
    if (item.toyHome) { if (over(this.L.bag, 30) && !cancelled) void this.toyInBag(item, h.at); else void this.toyHome(item, h.at); return; }
    if (item.gone) return;
    if (cancelled && !item.scanned) { void this.back(item, h.at); return; }
    if (h.fromBag) { if (over(this.L.bag, 10) && h.moved > 14) void this.toBag(item, h.at); else void this.takeOut(item, h.at); return; }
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
  async back(item, at) {
    const crate = item.crate?.isConnected ? item.crate : [...this.shelf.children].find(c => c.dataset.good === item.good); if (!crate) { item.el.remove(); return; }
    await this.fly(item.el, at, this.centre(crate), { ms: 300, arc: 40 }); item.el.remove(); if (this.alive) { this.hop(crate); this.play('place'); }
  }
  centre(node) { const r = node.getBoundingClientRect(), o = this.root.getBoundingClientRect(); return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2 }; }
  async viaScanner(item, at) {
    const s = mid(this.L.scanner); await this.fly(item.el, at, s, { ms: 420, arc: 110 }); if (!this.alive) return;
    this.scan(item); if (item.gone) return; await this.wait(260); if (this.alive) await this.toBag(item, s);
  }
  async toBag(item, at) {
    const b = this.L.bag; if (this.bag.length >= 9) { this.pending = null; this.drawLights(); await this.takeOut(item, at); return; }
    this.bag.push(item); if (this.pending === item) this.pending = null;
    await this.fly(item.el, at, { x: b.x + b.w * .55, y: b.y + b.h * .3 }, { ms: 330, arc: 90, spin: 20, scale: .8 }); if (!this.alive) return;
    item.el.className = 'mk-item is-in'; this.bagIn.append(item.el); this.placeBag(); this.hop(this.bagEl, 'pulse'); this.play('market_bag');
    this.drawLights(); this.tick(); this.showSneak(); this.keep('shop');
    if (this.fixing) this.afterFix();
  }
  async takeOut(item, at) {
    const crate = [...this.shelf.children].find(c => c.dataset.good === item.good); this.bag = this.bag.filter(i => i !== item); this.placeBag(); this.drawLights(); this.tick(); this.showSneak(); this.keep('shop');
    if (crate) await this.fly(item.el, at, this.centre(crate), { ms: 380, arc: 100 }); item.el.remove(); if (!this.alive) return; if (crate) this.hop(crate); this.play('place');
    if (this.fixing) this.afterFix();
  }
  placeBag() {
    const { w, h } = this.L.bag, n = this.bag.length, size = Math.min(w * .44, w * (n > 4 ? .34 : .44));
    this.bag.forEach((item, i) => { if (item.el.parentNode !== this.bagIn) return; const per = n > 4 ? Math.ceil(n / 2) : Math.max(n, 1), row = Math.floor(i / per), col = i % per, inRow = Math.min(per, n - row * per);
      Object.assign(item.el.style, { width: size + 'px', height: size + 'px', left: w * .55 + (col - (inRow - 1) / 2) * Math.min(size * .62, w * .66 / inRow) + 'px', top: h * (.33 - row * .1) + (col % 2) * 5 + 'px', zIndex: 3 - row, transform: `translate(-50%,-50%) rotate(${(col - (inRow - 1) / 2) * 9}deg)` }); });
  }

  // ------------------------------------------------------------------ the one who is not a mango
  caught(item) {
    const s = item.sneak, h = this.held; item.gone = true; this.sneakDone = true; this.scanner.classList.add('is-odd'); this.play('market_mixup');
    const at = h?.item === item ? { ...h.at } : mid(this.L.scanner); if (h?.item === item) { cancelAnimationFrame(h.raf); this.held = null; }
    item.el.firstChild.src = shopArt(s.caught); item.el.classList.remove('is-sneak'); item.el.classList.add('is-laughing');
    void (async () => {
      const c = mid(this.L.scanner); await this.fly(item.el, at, { x: c.x, y: c.y - this.L.scanner.h * .8 }, { ms: 260, arc: 60 }); if (!this.alive) return;
      this.play('giggle'); if (s.good === 'mango') this.say('mkt_sneak'); this.hop(this.guestEl, 'nod'); await this.wait(1500); if (!this.alive) return;
      if (!this.save.toys.includes(s.toy)) this.save.toys.push(s.toy);
      item.el.remove(); this.showSneak(); this.keep('shop'); this.setToys(s.toy, { x: c.x, y: c.y - this.L.scanner.h * .8 });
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
    await this.fly(t.el, at, top, { ms: 260, arc: 60 }); if (!this.alive) return; this.play('market_bag'); this.pose('happy'); this.hop(this.guestEl); await this.wait(420); this.play('giggle'); this.hop(this.bagEl, 'pulse'); await this.wait(500);
    if (this.alive) { if (this.phase.startsWith('shop')) this.pose('ask'); await this.toyHome(t, top); }
  }

  // ------------------------------------------------------------------ is it right?
  async ring() {
    if (this.phase !== 'shop' || this.held) return; this.play('shop_bell'); this.hop(this.bell, 'pulse');
    if (!this.bag.length) { this.pose('look'); this.hop(this.guestEl, 'shake'); await this.wait(700); if (this.alive && this.phase === 'shop') { this.pose('ask'); this.slip.classList.remove('is-folded'); void this.ask(); } return; }
    this.setPhase('check'); this.slip.classList.remove('is-folded'); this.pose('look'); await this.wait(620); if (!this.alive) return;
    const r = checkBag(this.order, this.bag.map(i => i.good)); if (r.ok) { await this.right(); return; }
    this.missed++; this.fixing = r; this.showProblem(r); this.setPhase('shop'); this.keep('shop');
  }
  /** Say exactly one thing: what is too many first, then what is missing. */
  showProblem(r) {
    const bad = r.extra[0], gap = r.missing[0]; this.pose('puzzled'); this.hop(this.guestEl, 'shake'); this.play('market_mixup'); this.tick(true); this.clearCues();
    if (bad) { const items = this.bag.filter(i => i.good === bad.good).slice(-bad.count); for (const i of items) i.el.classList.add('is-odd'); this.say(bad.wanted ? 'mkt_too_many' : 'mkt_not_that'); for (const c of this.slip.querySelectorAll(`.mk-want[data-good="${bad.good}"]`)) this.hop(c, 'pulse'); }
    else if (gap) { for (const c of this.slip.querySelectorAll('.mk-want:not(.is-got)')) if (c.dataset.good === gap.good) c.classList.add('is-gap'); this.say('mkt_one_more'); }
  }
  clearCues() { for (const n of this.root.querySelectorAll('.is-odd,.is-gap,.is-tip')) if (n !== this.scanner) n.classList.remove('is-odd', 'is-gap', 'is-tip'); }
  afterFix() {
    const r = checkBag(this.order, this.bag.map(i => i.good));
    if (r.ok) { this.fixing = null; this.clearCues(); this.tick(true); this.play('market_fix'); this.setPhase('check'); void this.wait(420).then(ok => ok && this.right(true)); return; }
    const was = this.fixing; this.fixing = r;
    if (JSON.stringify(r) !== JSON.stringify(was)) { const better = r.extra.length + r.missing.length < was.extra.length + was.missing.length || !r.extra.length && was.extra.length; if (better) { this.pose('ask'); this.play('ink_step'); } this.clearCues(); setTimeout(() => { if (this.alive && this.fixing === r && this.phase === 'shop') this.showProblem(r); }, better ? 700 : 200); }
  }
  async right(fixed = false) {
    this.setPhase('right'); this.fixing = null; this.clearCues(); this.tick(true); this.pose('happy'); this.hop(this.guestEl); if (!fixed) this.play('cheer'); this.say(fixed ? 'shop_fixed' : 'mkt_thanks');
    await this.wait(1250); if (this.alive) await this.mark();
  }

  // ------------------------------------------------------------------ make it theirs
  async mark() {
    if (this.order.mark === 'word' && this.wordReady) { if (await this.tag()) { await this.pay(); return; } if (!this.alive) return; }
    this.setPhase('mark'); this.keep('mark'); this.pose('happy');
    const sheet = el('mk-sheet'), big = el('mk-big'), face = el('mk-face', 'canvas'), pots = el('mk-pots'), who = this.order.who; big.append(pic(shopArt('bag')), face);
    let paper; const inks = INKS.map(c => { const b = press('mk-pot', 'color', () => { paper.color = c; for (const o of inks) o.classList.toggle('is-on', o === b); this.play('tap'); }); b.style.setProperty('--c', c); return b; }); pots.append(...inks);
    const undo = press('mk-undo', 'Undo', () => paper.undo()); undo.innerHTML = iconSVG('undo');
    const give = press('mk-give', 'Give the bag to ' + who); give.append(pic(GUESTS[who].art(GUESTS[who].happy))); const arrow = el('mk-give-arrow', 'span'); arrow.innerHTML = iconSVG('next'); give.append(arrow);
    sheet.append(big, pots, undo, give); this.root.append(sheet); this.sheet = sheet;
    this.bigPlace = () => { const b = this.L.big; put(big, b); Object.assign(face.style, { left: BAG_FACE.x * 100 + '%', top: BAG_FACE.y * 100 + '%', width: BAG_FACE.w * 100 + '%', height: BAG_FACE.h * 100 + '%' }); };
    this.bigPlace(); this.say('mkt_bag_draw'); this.play('unwrap');
    paper = this.paper = new Paper(face, { marks: this.marks, color: INKS[[0, 3, 4, 2][this.save.served % 4]], width: 38, onChange: m => { this.marks = m; this.keep('mark'); give.classList.toggle('is-ready', m.length > 0); undo.disabled = !m.length; } });
    inks[INKS.indexOf(paper.color)].classList.add('is-on'); undo.disabled = !this.marks.length; give.classList.toggle('is-ready', this.marks.length > 0);
    await new Promise(done => { const go = () => { this.stops.delete(done); done(); }; this.stops.add(done); give.addEventListener('click', go, { once: true }); });
    if (!this.alive) return;
    this.marks = paper.marks; paper.destroy(); this.paper = null; this.bigPlace = null; this.play('market_stamp'); sheet.classList.add('is-going'); this.arrange(); await this.wait(430); sheet.remove(); this.sheet = null;
    if (this.alive) await this.pay();
  }
  /** Their whole short name on the bag's tag. Resolves false when writing is not available. */
  async tag() {
    let WordStrip; try { ({ WordStrip } = await import('../word-strip.js')); } catch { return false; }
    if (!this.alive || !WordStrip) return false;
    this.setPhase('mark'); this.keep('mark'); const word = GUESTS[this.order.who].word;
    const sheet = el('mk-sheet mk-sheet--tag'), tag = el('mk-tag'), host = el('mk-tag-host'), face = pic(GUESTS[this.order.who].art(GUESTS[this.order.who].happy), 'mk-tag-face'); tag.append(el('mk-tag-hole'), host); sheet.append(face, tag); this.root.append(sheet); this.sheet = sheet; this.say('mkt_tag_name');
    const ok = await new Promise(done => { this.stops.add(() => done(false)); try { this.strip = new WordStrip(host, { word, purpose: 'tag', paper: false, resume: this.word || null, onChange: state => { this.word = state; this.keep('mark'); }, onDone: () => done(true) }); } catch (e) { console.info('[shop] tag', e); done(false); } });
    if (!this.alive) return false;
    // Her finished word stays in sight while they enjoy it, and rides out on the tag.
    if (ok) { this.marks = tagMarks(this.strip.getMarks?.()); this.wrote = word; this.hop(face); this.play('market_stamp'); await this.wait(950); if (!this.alive) return false; }
    sheet.classList.add('is-going'); this.arrange(); await this.wait(430); this.strip?.destroy?.(); this.strip = null; sheet.remove(); this.sheet = null; return ok;
  }

  // ------------------------------------------------------------------ coins: one for each thing
  async pay() {
    this.setPhase('pay'); this.keep('pay'); this.pose('ask'); this.till.classList.add('is-open'); this.play('shop_slot'); this.drawLights(); this.say('mkt_pay');
    const total = Math.max(1, wantedTotal(this.order)); let given = this.order.short ? total - 1 : total; const g = this.L.guest; this.coins = [];
    const lay = (i, n) => { const c = press('mk-coin', 'coin'); c.append(pic('assets/art/final/ice-cream-shop/coin.webp')); const s = this.L.scanner, x = g.x + (i - (n - 1) / 2) * Math.min(this.W * .095, 96), y = s.y + s.h * .5; const from = { x: g.x, y: this.L.counter - 20 }; this.air.append(c); this.coins.push(c); c.spot = { x, y }; void this.fly(c, from, c.spot, { ms: 360 + i * 70, arc: 60 }); this.play('shop_coin');
      c.addEventListener('pointerdown', e => this.holdCoin(e, c)); return c; };
    for (let i = this.paid; i < given; i++) { lay(i - this.paid, given - this.paid); await this.wait(150); if (!this.alive) return; }
    await new Promise(done => { this.stops.add(done); this.onPaid = async () => {
      if (this.paid >= total) { this.stops.delete(done); done(); return; }
      if (this.paid >= given) { given = total; await this.wait(1500); if (this.alive && this.phase === 'pay') { this.pose('puzzled'); this.hop(this.lights, 'pulse'); this.say('mkt_one_more'); await this.wait(900); if (this.alive) { this.pose('happy'); lay(0, 1); } } }
    }; if (this.paid >= total) done(); });
    if (!this.alive) return; await this.wait(590); this.till.classList.remove('is-open'); this.play('market_pay'); this.hop(this.till, 'pulse'); this.save.coins += total; await this.wait(700); if (this.alive) await this.joke();
  }
  holdCoin(e, c) {
    if (this.held || c.used) return; e.preventDefault(); const id = e.pointerId; let at = { ...c.spot }, moved = 0; const s = this.point(e); this.play('market_pick'); this.held = { item: { el: c, coin: true }, id: -1 };
    try { c.setPointerCapture(id); } catch { /* synthetic */ }
    const mv = ev => { if (ev.pointerId !== id) return; const p = this.point(ev); moved = Math.max(moved, Math.hypot(p.x - s.x, p.y - s.y)); at = p; c.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-60%) scale(1.15)`; };
    const up = async ev => {
      if (ev.pointerId !== id) return; for (const [t, f] of [['pointermove', mv], ['pointerup', up], ['pointercancel', up]]) c.removeEventListener(t, f); this.held = null;
      const t = this.L.till, near = at.x > t.x - 50 && at.x < t.x + t.w + 50 && at.y > t.y - 40 && at.y < t.y + t.h + 60;
      if (moved > 14 && !near) { void this.fly(c, at, c.spot, { ms: 240, arc: 30 }); return; }
      c.used = true; await this.fly(c, at, { x: t.x + t.w * .5, y: t.y + t.h * .84 }, { ms: moved > 14 ? 160 : 400, arc: moved > 14 ? 20 : 120, scale: .7 }); c.remove(); if (!this.alive) return;
      this.paid++; this.play('shop_coin'); void this.count(this.paid); this.drawLights(); this.hop(this.till, 'pulse'); this.keep('pay'); await this.onPaid?.();
    };
    for (const [t, f] of [['pointermove', mv], ['pointerup', up], ['pointercancel', up]]) c.addEventListener(t, f);
  }

  // ------------------------------------------------------------------ what they do with it
  async joke() {
    this.setPhase('joke'); this.keep('joke'); const lane = el('mk-lane'), who = this.order.who, actor = el('mk-actor'), body = pic('', 'mk-actor-pic'), bag = el('mk-actor-bag'), ink = el('mk-bag-ink', 'canvas');
    lane.append(pic(shopArt(this.L.tall ? 'lane-tall' : 'lane'), 'mk-lane-art'), actor); lane.firstChild.addEventListener('error', () => { lane.firstChild.src = shopArt(this.L.tall ? 'room-tall' : 'room'); lane.classList.add('is-room'); }, { once: true });
    const things = el('mk-actor-things'); this.bag.filter(i => i.good && i.good !== this.order.star).slice(0, 3).forEach((i, k) => { const p = pic(goodArt(i.good)); p.style.left = 26 + k * 20 + '%'; things.append(p); });
    bag.append(pic(shopArt('bag'), 'mk-bag-back'), things, pic(shopArt('bag'), 'mk-bag-front'), ink); actor.append(body, bag); this.root.append(lane); this.lane = lane;
    Object.assign(ink.style, { left: BAG_FACE.x * 100 + '%', top: BAG_FACE.y * 100 + '%', width: BAG_FACE.w * 100 + '%', height: BAG_FACE.h * 100 + '%' });
    requestAnimationFrame(() => printMarks(ink, this.marks || [], { width: ink.clientWidth || 100, height: ink.clientHeight || 80 }));
    let go = null; lane.addEventListener('pointerdown', () => { if (go) { const f = go; go = null; f(); } else if (!lane.dataset.busy) { this.hop(actor); } });
    await this.wait(300);
    for (const beat of jokeFor(this.order)) {
      if (!this.alive) return; await this.show(body, beat); if (!this.alive) return; actor.dataset.move = beat.move || ''; actor.classList.toggle('is-wait', !!beat.wait); if (beat.sound) this.play(beat.sound); if (beat.spray) this.spray(lane, actor, beat.spray); if (beat.juggle) this.juggle(actor, beat.juggle, beat.hold);
      if (beat.wait) await Promise.race([new Promise(r => { go = r; }), this.wait(beat.wait)]); else await this.wait(beat.hold); go = null; actor.classList.remove('is-wait');
      if (beat.leave) { actor.dataset.move = 'leave'; this.play('patter'); await this.wait(1500); }
    }
    if (this.alive) await this.finish();
  }
  async show(img, beat) { const src = beat.art(); if (img.dataset.src === src) return; img.dataset.src = src; this.size(img, src); await new Promise(done => { const t = setTimeout(done, 900); img.onload = () => { clearTimeout(t); done(); }; img.onerror = () => { if (beat.alt && img.src.indexOf(beat.alt()) < 0) img.src = beat.alt(); else { clearTimeout(t); done(); } }; img.src = src; }); }
  spray(lane, actor, good) { if (calm()) return; const r = this.centre(actor); for (let i = 0; i < 9; i++) { const p = pic(goodArt(good), 'mk-bit'); lane.append(p); const a = -2.7 + i * .28, d = this.W * (.2 + (i % 3) * .07); p.animate([{ transform: `translate(${r.x}px,${r.y - 60}px) scale(.5)` }, { transform: `translate(${r.x + Math.cos(a) * d}px,${r.y - 60 + Math.sin(a) * d * .7}px) rotate(${i * 70}deg)`, offset: .45 }, { transform: `translate(${r.x + Math.cos(a) * d * 1.4}px,${this.H + 80}px) rotate(${i * 160}deg)` }], { duration: 1400, easing: 'cubic-bezier(.2,.7,.5,1)' }).finished.finally(() => p.remove()); } }
  juggle(actor, good, ms) { if (calm()) return; for (let i = 0; i < 3; i++) { const p = pic(goodArt(good), 'mk-juggle'); actor.append(p); const k = Array.from({ length: 13 }, (_, j) => { const t = j / 12 * Math.PI * 2; return { transform: `translate(${Math.cos(t) * 95 - 24}px,${Math.sin(t) * 70 - 60}px) rotate(${j * 40}deg)` }; }); p.animate(k, { duration: 850, iterations: Math.ceil(ms / 850), delay: -i * 283 }).finished.catch(() => {}).finally(() => p.remove()); } }
  async finish() {
    const s = this.save, who = this.order.who; s.served++; s.line = [...s.line, who].slice(-12); s.stars[who] = this.order.star; Object.assign(s, afterOrder(s, { shown: this.shown }));
    s.bags = [...s.bags, { who, marks: this.marks || [], word: this.wrote || '', at: Date.now() }].slice(-MAX_BAGS); this.wrote = ''; s.now = null; s.waiting = null; await saveShop(s); if (!this.alive) return;
    this.lane?.remove(); this.lane = null; this.guestEl.classList.remove('is-here'); this.guestEl.classList.add('is-gone'); this.slip.classList.remove('is-open'); this.bag = []; this.marks = []; this.bagIn.replaceChildren(); this.drawEmpty(); await this.choose();
  }
  drawEmpty() { this.paid = 0; this.pending = null; this.lights.replaceChildren(); this.bell.classList.remove('is-ready'); this.arrange(); }

  // ------------------------------------------------------------------ who next, or close?
  async choose() {
    this.setPhase('choose'); this.shelf.replaceChildren(); this.slip.classList.remove('is-open'); this.guestEl.classList.remove('is-here');
    const two = nextGuests(this.save.line), row = el('mk-choose'); this.say('mkt_again_or_close');
    const picked = await new Promise(done => { this.stops.add(() => done(null)); two.forEach((id, i) => { const b = press('mk-waiting', 'Serve ' + id, () => done(id)); b.dataset.i = i; b.classList.toggle('is-small', !!GUESTS[id].small); const peek = el('mk-peek', 'span'); peek.append(pic(GUESTS[id].art(GUESTS[id].ask))); b.append(peek); const star = el('mk-wish'); star.append(pic(goodArt(GUESTS[id].stars.find(g => g !== this.save.stars[id]) || GUESTS[id].stars[0]))); b.append(star); row.append(b); });
      const shut = press('mk-close', 'Close the shop', () => done('close')); shut.append(pic('assets/art/final/ice-cream-shop/sign-closed.webp')); row.append(shut); this.root.append(row); });
    row.remove(); if (!this.alive || !picked) return; if (picked === 'close') { this.save.waiting = two[0]; void saveShop(this.save); await this.shut(); return; } this.play('tap'); await this.welcome(picked);
  }
  /** Closing: the shutter comes down with today's bags in front of it, and room for her own sign. */
  async shut() {
    this.setPhase('shut'); this.play('market_close'); this.shutter.classList.remove('is-up'); this.shutter.style.transition = ''; this.shutter.style.transform = 'translateY(0)'; await this.wait(700); if (!this.alive) return;
    const row = el('mk-today'); for (const b of this.save.bags.slice(-5)) { const one = el('mk-today-bag'), ink = el('mk-bag-ink', 'canvas'); one.append(pic(shopArt('bag')), ink); Object.assign(ink.style, { left: BAG_FACE.x * 100 + '%', top: BAG_FACE.y * 100 + '%', width: BAG_FACE.w * 100 + '%', height: BAG_FACE.h * 100 + '%' }); row.append(one); requestAnimationFrame(() => printMarks(ink, b.marks, { width: ink.clientWidth || 90, height: ink.clientHeight || 60 })); }
    this.root.append(row); this.today = row; this.play('market_stamp');
    // Her sign: she can draw right on the shutter. It is there the next time she comes.
    this.shutterSign.classList.add('is-open'); this.signPaper = new Paper(this.shutterSign, { marks: this.save.sign, color: INKS[3], width: 22, onChange: m => { this.save.sign = m; this.emblem.hidden = m.length > 0; saveShop(this.save); } });
    const again = press('mk-reopen', 'Open again', () => { this.closeSign(); again.remove(); row.remove(); this.today = null; }); again.innerHTML = iconSVG('undo'); again.replaceChildren(pic('assets/art/final/ice-cream-shop/sign-open.webp')); this.root.append(again); this.again = again;
  }
  closeSign() { this.signPaper?.destroy(); this.signPaper = null; this.shutterSign.classList.remove('is-open'); this.paintSign(); this.phase = 'opening'; this.liftShutter(); this.shutter.classList.add('is-up'); this.play('market_open'); void this.choose(); }

  // ------------------------------------------------------------------ help when she stops
  touched() { this.lastTouch = performance.now(); if (!this.hand.hidden) this.stopHand(); }
  idle() { this.idleTimer = setInterval(() => { if (!this.alive || document.hidden || this.held) return; const quiet = performance.now() - this.lastTouch; if (quiet < IDLE_MS || !this.hand.hidden) return; this.help(); }, 500); this.touched(); }
  help() {
    const at = n => this.centre(n);
    if (this.phase === 'shut' && !this.signPaper) { const p = at(this.pull); if (!this.shutterAsked) { this.shutterAsked = true; this.say('mkt_open'); } this.showHand(p, { x: p.x, y: p.y - this.H * .4 }); return; }
    if (this.phase === 'shop') {
      const r = checkBag(this.order, this.bag.map(i => i.good)), again = this.fixing || !this.level.ticks || this.save.served > 0;
      if (r.ok) { const p = at(this.bell); this.bell.classList.add('is-ready'); this.showHand(p, p); return; }
      if (r.extra[0] && this.fixing) { const bad = this.bag.filter(i => i.good === r.extra[0].good).at(-1), crate = [...this.shelf.children].find(c => c.dataset.good === bad.good); this.shown++; this.showHand(at(bad.el), at(crate || this.shelf)); return; }
      const want = r.missing[0]; if (!want) { this.showHand(at(this.bell), at(this.bell)); return; }
      const crate = [...this.shelf.children].find(c => c.dataset.good === want.good); if (again) this.shown++; this.slip.classList.remove('is-folded'); this.showHand(at(crate), mid(this.L.scanner), mid(this.L.bag)); this.say('mkt_want_' + want.good); return;
    }
    if (this.phase === 'pay' && this.coins?.some(c => !c.used)) { const c = this.coins.find(x => !x.used); this.showHand(at(c), mid(this.L.till)); return; }
    if (this.phase === 'mark' && this.paper) { const b = this.L.big; if (!this.marks?.length) this.showHand({ x: b.x + b.w * .35, y: b.y + b.h * .65 }, { x: b.x + b.w * .75, y: b.y + b.h * .72 }); else { const g = this.sheet.querySelector('.mk-give'); this.showHand(at(g), at(g)); } return; }
    if (this.phase === 'choose') { const w = this.root.querySelector('.mk-waiting'); if (w) this.showHand(at(w), at(w)); }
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
    this.alive = false; clearInterval(this.idleTimer); clearTimeout(this.foldTimer); for (const t of this.timers) clearTimeout(t); for (const stop of this.stops) stop(); this.stops.clear();
    if (this.held?.raf) cancelAnimationFrame(this.held.raf); this.handMove?.cancel(); this.resize?.disconnect(); this.paper?.destroy(); this.signPaper?.destroy(); this.strip?.destroy?.(); this.home?.destroy?.(); this.mute?.destroy?.(); sfx.stopScratch?.(); this.root?.remove();
  }
}
let strips;
function wordStripReady() { return strips ||= import('../word-strip.js').then(m => typeof m.WordStrip === 'function').catch(() => false); }
/** A written word becomes printed marks on the bag: her own letters, across its middle. */
function tagMarks(marks) {
  const strokes = (Array.isArray(marks) ? marks : []).map(s => (Array.isArray(s) ? s : s.points || s.p || []).map(p => Array.isArray(p) ? p : [p.x, p.y])).filter(s => s.length); if (!strokes.length) return [];
  const all = strokes.flat(), x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0])), y0 = Math.min(...all.map(p => p[1])), y1 = Math.max(...all.map(p => p[1]));
  const k = Math.min(840 / Math.max(1, x1 - x0), 560 / Math.max(1, (y1 - y0) * 1.38)), w = (x1 - x0) * k, h = (y1 - y0) * k * 1.38;
  return strokes.map(s => ({ c: '#6a3fb5', w: 34, p: s.map(p => [Math.round((p[0] - x0) * k + (1000 - w) / 2), Math.round((p[1] - y0) * k * 1.38 + (1000 - h) / 2)]) }));
}

let game = null;
export const cornerShop = {
  id: 'corner-shop',
  async mount(host, params) { host.classList.add('mk-screen'); game = new Shop(host, params); await game.start(); },
  unmount() { game?.destroy(); game = null; },
  async beforeLeave() { await game?.leave(); return true; },
  async beforeBreak() { await game?.leave(); return true; },
  busy() { return !!game?.held || !!game?.paper?.live; },
  get _shop() { return game; },
};
export default cornerShop;
