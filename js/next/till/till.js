// Rayna's big till, for the toys on the floor and the toys on the belt.
//
// One thing always answers: whatever touches the glass eye goes BEEP. A bear's paw held in
// her hand, a block, her thumb, or a toy dragged off the belt. The lit key says what each
// thing costs, so key 2 and four toys count two, four, six, eight. The heart rings it up:
// the drawer jumps out, coins go in until it is paid, too much comes back as change, and
// the receipt tears off and hangs on the hook. No camera, no set-up, no wrong answer.
import router, { homeButton, muteButton, iconSVG } from '../../world/router.js';
import settings from '../../state/settings.js';
import speech from '../../audio/speech.js';
import sfx from '../../audio/sfx.js';
import { onPress } from '../shop/press.js';
import { Paper, printMarks } from '../shop/paper.js';
import { PRICES, COINS, BELT, MAX_RECEIPTS, MAX_DRAWN, loadTill, saveTill, ringUp, payIn, changeCoins, totalOf, nextToys, toyArt } from './book.js';
import { tillLayout } from './layout.js';
import { numberKeys, totalKey } from '../shop/ask.js';
import { Patience } from '../patience.js';
import { ShowingHand } from '../hand.js';
import { IPAD_CORNER_DROP } from '../../engine/immersive.js';

const ART = 'assets/art/final/next/till/', COIN = 'assets/art/final/next/shop/coin';
const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
/** Her toy fills its card: her drawing's own box grown to the card, in a line thick enough to see on the belt. */
export function fitted(marks) {
  const pts = (marks || []).flatMap(m => m.p || []); if (!pts.length) return marks || [];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min(3, 700 / Math.max(x1 - x0, y1 - y0, 60)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return marks.map(m => ({ ...m, w: Math.max(m.w * k, 48), p: m.p.map(([x, y]) => [500 + (x - cx) * k, 500 + (y - cy) * k]) }));
}
function pic(src, cls = '') { const i = el(cls, 'img'); i.src = src; i.alt = ''; i.draggable = false; i.decoding = 'async'; return i; }
const put = (n, r) => Object.assign(n.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const inside = (p, r, pad = 0) => p.x > r.x - pad && p.x < r.x + r.w + pad && p.y > r.y - pad && p.y < r.y + r.h + pad;
const mid = r => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const coinArt = c => COIN + c + '.webp';
let sheet;
function styles() { return sheet ||= new Promise(done => { const l = el('', 'link'); l.rel = 'stylesheet'; l.href = 'css/next/till.css'; l.onload = l.onerror = () => done(); document.head.append(l); }); }

class Till {
  constructor(host) { this.host = host; this.alive = true; this.timers = new Set(); this.held = null; this.busy = 0; this.lastBeep = -1e9; }
  wait(ms) { return new Promise(ok => { const t = setTimeout(() => { this.timers.delete(t); ok(this.alive); }, calm() ? Math.min(ms, 350) : ms); this.timers.add(t); }); }
  play(n) { if (this.alive) { try { sfx.play(n); } catch { /* sound is never needed */ } } }
  // Only numbers are spoken here, and only the newest one.
  async number(n, checkout = false) {
    if (!this.alive || n < 1) return;
    // Her own till counts in English from the first number to the last. Where nobody has recorded
    // one yet the voice stays out of it, and a bell and the big numeral say it. Never the other
    // language in the middle of a sum.
    const run = this.amount = (this.amount || 0) + 1;
    // Key taps and coins respond immediately. Finish the price before
    // speaking a balance, dropping any changes she has already paid past.
    if (this.speaking) await this.speaking;
    if (!this.alive || this.amount !== run) return;
    const quote = checkout && totalKey(n);
    for (const key of quote ? [quote] : n > 20 ? [] : numberKeys(n, 'en')) {
      const line = this.speaking = speech.say(key);
      await line;
      if (line === this.speaking) this.speaking = null;
      const heard = speech.lastResolution();
      if (!this.alive || this.amount !== run || heard.key !== key || heard.path !== 'silent') return;
    }
    this.play('ding'); this.hop(this.num);
  }
  hop(n, name = 'pulse') { if (!n) return; n.classList.remove('tl-pulse', 'tl-shake', 'tl-hop'); void n.offsetWidth; n.classList.add('tl-' + name); }

  async start() {
    [this.s] = await Promise.all([loadTill(), styles()]); if (!this.alive) return;
    const r = this.root = el('tl'), add = (cls, tag) => { const n = el(cls, tag); r.append(n); return n; }; this.host.append(r);
    this.panel = add('tl-panel'); this.screen = add('tl-screen'); this.num = el('tl-num'); this.tens = el('tl-tens'); this.screen.append(this.num, this.tens);
    this.eye = add('tl-eye'); this.eye.append(pic(ART + 'eye.webp'), pic(ART + 'eye-lit.webp', 'tl-lit'), el('tl-ring'));
    this.keys = PRICES.map(p => { const b = add('tl-key', 'button'); b.type = 'button'; b.setAttribute('aria-label', p + ' coins'); const face = el('tl-key-face', 'span'), dots = el('tl-dots', 'span'), num = el('tl-key-num', 'span'); num.textContent = p; for (let i = 0; i < p; i++) dots.append(el('', 'i')); dots.dataset.n = p; face.append(num, dots); b.append(pic(ART + 'key.webp'), face); b.addEventListener('pointerdown', () => this.choose(p)); b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') this.choose(p); }); return b; });
    this.heart = this.btn('tl-heart', 'Ring it up', () => this.ringItUp()); this.heart.append(pic(ART + 'heart.webp'));
    this.pencil = this.btn('tl-pencil', 'Draw a toy', () => this.openCard()); this.pencil.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="7" y="9" width="40" height="46" rx="6" fill="#fffdf4" stroke="#5b4033" stroke-width="4"/><path d="M15 40c5-12 9 5 13-5s5-4 9-6" fill="none" stroke="#e2463f" stroke-width="4" stroke-linecap="round"/><path d="m35 45 3-10 16-18 7 6-16 18Z" fill="#f6c945" stroke="#5b4033" stroke-width="4" stroke-linejoin="round"/></svg>';
    this.hook = this.btn('tl-hook', 'Old receipts', () => this.openHook()); this.hook.append(pic(ART + 'hook.webp')); this.hung = el('tl-hung'); this.hook.append(this.hung);
    this.slot = add('tl-slot'); this.paper = add('tl-paper'); this.lines = el('tl-lines'); this.paper.append(this.lines);
    this.belt = add('tl-belt'); this.beltTop = el('tl-belt-top'); this.belt.append(this.beltTop); this.crank = this.btn('tl-crank', 'More toys', () => this.roll()); this.crank.append(pic(ART + 'crank.webp'));
    this.drawer = add('tl-drawer'); this.drawer.append(pic(ART + 'drawer.webp')); this.inDrawer = el('tl-in'); this.drawer.append(this.inDrawer); this.purse = add('tl-purse');
    this.shop = this.btn('tl-shop', 'Back to the shop', () => { this.play('door'); void router.go('corner-shop', {}, { dir: 'right' }); }); this.shop.append(pic('assets/art/final/next/shop-door.webp'));
    this.air = add('tl-air'); this.home = homeButton(); this.mute = muteButton(); r.append(this.home, this.mute);
    this.toys = Array.from({ length: BELT }, () => null);
    this.eye.addEventListener('pointerdown', e => this.touchEye(e)); r.addEventListener('pointerdown', e => this.down(e)); r.addEventListener('pointermove', e => this.move(e)); for (const t of ['pointerup', 'pointercancel']) r.addEventListener(t, e => this.up(e, t !== 'pointerup'));
    r.addEventListener('contextmenu', e => e.preventDefault()); r.addEventListener('pointerdown', () => { this.patience?.touch(); this.hand?.hide(); this.stopHint(); }, true);
    this.observer = new ResizeObserver(() => this.arrange()); this.observer.observe(r); this.chrome = new MutationObserver(() => this.arrange()); this.chrome.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ipad-chrome'] }); this.arrange();
    if (!this.s.belt.length || this.s.belt.every(t => t === null)) this.s.belt = nextToys(this.s.drawn); this.fillBelt(); this.show(); this.drawReceipt(); this.drawHook();
    if (this.s.phase === 'pay') this.openDrawer(true); this.mark(); this.hand = new ShowingHand(r, { calm }); this.patience = new Patience(7500, 9000); let was = performance.now(); this.idle = setInterval(() => { const now = performance.now(), dt = Math.min(1500, now - was); was = now; if (this.patience.tick(dt, [this.s.phase, this.s.items.length, this.s.paid] + '', this.occupied)) this.hint(); }, 500); r.dataset.ready = 'true';
  }
  btn(cls, label, act) { const b = el(cls, 'button'); b.type = 'button'; b.setAttribute('aria-label', label); onPress(b, act); this.root.append(b); return b; }
  arrange() {
    const W = this.root.clientWidth, H = this.root.clientHeight; if (!W || !H) return; const L = this.L = tillLayout(W, H, { aside: document.documentElement.dataset.ipadChrome === 'fullscreen' ? IPAD_CORNER_DROP : 0 }); this.W = W; this.H = H; this.root.classList.toggle('is-tall', L.tall);
    for (const k of ['panel', 'screen', 'eye', 'heart', 'pencil', 'hook', 'belt', 'drawer', 'purse', 'crank', 'shop']) put(this[k], L[k]); L.keys.forEach((r, i) => put(this.keys[i], r)); put(this.slot, { ...L.receipt, x: L.receipt.x - 12, w: L.receipt.w + 24, y: L.receipt.y - 14, h: 28 }); put(this.paper, L.receipt);
    this.root.style.setProperty('--k', L.keys[0].w + 'px'); this.placeToys(); this.show(); this.fitCard?.();
  }
  /** Paid is paid: once the last coin is in, a page that closes finds the receipt torn off already. */
  get kept() { return this.owed ? { ...this.s, receipts: this.owed, items: [], paid: 0, phase: 'ring' } : this.s; }
  save() { void saveTill(this.kept); }
  mark() { this.root.dataset.phase = this.s.phase; this.keys.forEach((k, i) => k.classList.toggle('is-on', PRICES[i] === this.s.price)); this.heart.classList.toggle('is-ready', this.s.phase === 'ring' && this.s.items.length > 0); }

  // ------------------------------------------------------------------ how much
  choose(p) { if (this.s.phase !== 'ring') return; this.s.price = p; this.play('tap'); this.mark(); this.hop(this.keys[PRICES.indexOf(p)]); this.number(p); this.save(); }
  /** The total as coins in tens, with its numeral: seven is five and two, twelve is a ten and two. */
  show() {
    if (!this.s) return; const due = totalOf(this.s.items), paying = this.s.phase === 'pay', n = paying ? due - this.s.paid : due; this.num.textContent = String(n); const tens = Math.max(1, Math.ceil(due / 10));
    const have = this.tens.querySelectorAll('.tl-spot').length; if (have !== tens * 10) this.tens.replaceChildren(...Array.from({ length: tens }, () => { const t = el('tl-ten'); for (let i = 0; i < 10; i++) t.append(el('tl-spot')); return t; })); this.tens.dataset.n = tens;
    this.tens.querySelectorAll('.tl-spot').forEach((d, i) => { d.classList.toggle('is-on', i < due); d.classList.toggle('is-paid', paying && i < this.s.paid); });
  }

  // ------------------------------------------------------------------ beep
  /** Anything at all that touches the glass. Real toys come this way. */
  touchEye(e) { if (this.held || this.s.phase !== 'ring' || this.card) return; e.preventDefault(); const now = performance.now(); if (now - this.lastBeep < 260) return; this.beep(''); }
  beep(toy) {
    this.lastBeep = performance.now(); const next = ringUp(this.s.items, this.s.price, toy);
    this.eye.classList.remove('is-lit'); void this.eye.offsetWidth; this.eye.classList.add('is-lit');
    if (!next) { this.play('shop_thunk'); this.hop(this.screen, 'shake'); this.hop(this.heart); return false; }
    this.play('market_scan');
    this.s.items = next; this.s.made++; this.save(); this.drawReceipt(true); this.mark(); const total = totalOf(next); this.fall(total - this.s.price, this.s.price); this.number(total); return true;
  }
  /** Coins hop from the lit key up into the screen, one for each it costs. */
  fall(from, n) {
    this.show(); const spots = this.tens.querySelectorAll('.tl-spot'), a = mid(this.L.keys[PRICES.indexOf(this.s.price)]); if (calm()) return;
    for (let i = 0; i < n; i++) { const d = spots[from + i]; if (!d) break; d.classList.add('is-coming'); const c = pic(coinArt(1), 'tl-fly'); this.air.append(c); const b = this.at(d); void this.fly(c, a, b, { ms: 300, delay: i * Math.min(70, 380 / n), arc: 50, scale: .5 }).then(() => { c.remove(); d.classList.remove('is-coming'); }); }
    this.hop(this.num);
  }
  at(n) { const r = n.getBoundingClientRect(), o = this.root.getBoundingClientRect(); return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2 }; }
  fly(n, a, b, { ms = 380, arc = 80, spin = 0, scale = 1, delay = 0 } = {}) { const f = t => `translate(${a.x + (b.x - a.x) * t}px,${a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * arc}px) translate(-50%,-50%) rotate(${spin * t}deg) scale(${1 + (scale - 1) * t})`; n.style.transform = f(1); if (calm() || !n.animate) return Promise.resolve(); return n.animate(Array.from({ length: 11 }, (_, i) => ({ transform: f(i / 10) })), { duration: ms, delay, fill: 'backwards' }).finished.catch(() => {}); }

  // ------------------------------------------------------------------ the belt
  toyPic(id) { const mine = this.s.drawn.find(d => d.id === id); if (!mine) return pic(toyArt(id)); const c = el('tl-mine', 'canvas'); requestAnimationFrame(() => printMarks(c, fitted(mine.marks), { width: c.clientWidth || 110, height: c.clientHeight || 110 })); return c; }
  fillBelt(from = 0) { this.toys.forEach(t => t?.el.remove()); this.toys = this.s.belt.map((id, i) => { if (!id) return null; const n = el('tl-toy'); n.append(this.toyPic(id)); const t = { id, el: n, i }; n.toy = t; this.root.insertBefore(n, this.air); return t; }); while (this.toys.length < BELT) this.toys.push(null); this.placeToys(); if (from) for (const t of this.toys) t && !calm() && t.el.animate?.([{ translate: -this.W + 'px 0' }, { translate: '0 0' }], { duration: 700, easing: 'cubic-bezier(.2,.7,.3,1)' }); }
  spot(i) { const b = this.L.belt, w = b.w * (this.L.tall ? .8 : .86); return { x: b.x + w * (i + .5) / BELT + b.w * .02, y: b.y + b.h * .42 }; }
  placeToys() { if (!this.L) return; const size = Math.min(this.L.belt.h * .74, this.L.belt.w / BELT * .8); this.root.style.setProperty('--toy', size + 'px'); for (const t of this.toys) if (t && this.held?.toy !== t) { const p = this.spot(t.i); t.el.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`; } }
  roll() {
    if (this.s.phase !== 'ring' || this.rolling) return; this.rolling = true; this.play('shop_lever'); this.crank.classList.remove('is-turning'); void this.crank.offsetWidth; this.crank.classList.add('is-turning'); this.beltTop.classList.add('is-rolling');
    const old = this.toys.filter(Boolean); for (const t of old) { if (calm() || !t.el.animate) t.el.remove(); else void t.el.animate([{ translate: '0 0' }, { translate: this.W + 'px 0' }], { duration: 520, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}).finally(() => t.el.remove()); } const seen = this.s.belt.filter(Boolean); this.toys = [];
    void this.wait(430).then(ok => { if (!ok) return; this.s.belt = nextToys(this.s.drawn, seen); this.save(); this.fillBelt(1); this.play('shop_roll'); void this.wait(650).then(() => { this.rolling = false; this.beltTop?.classList.remove('is-rolling'); }); });
  }
  point(e) { const r = this.root.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  down(e) {
    if (this.held || this.card || (e.button || 0) > 0) return;
    const node = e.target.closest?.('.tl-toy, .tl-coin, .tl-paper.is-out'); if (!node || !this.root.contains(node)) return; e.preventDefault(); const p = this.point(e), h = { id: e.pointerId, p, start: { ...p }, at: { ...p }, moved: 0 };
    if (node.toy) { if (this.s.phase !== 'ring') { this.hop(node.firstChild, 'hop'); this.play('giggle'); return; } h.toy = node.toy; h.el = node; node.classList.add('is-up'); }
    else if (node.coin) { const c = pic(coinArt(node.coin), 'tl-money'); c.dataset.c = node.coin; this.air.append(c); h.coin = node.coin; h.el = c; this.hop(node); }
    else { h.tear = true; h.el = this.paper; }
    this.play('market_pick'); this.held = h; try { this.root.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
    const step = () => { const g = this.held; if (g !== h || !this.alive) return; h.at.x += (h.p.x - h.at.x) * .6; h.at.y += (h.p.y - h.at.y) * .6; if (h.tear) this.pull(h); else { h.el.style.transform = `translate(${h.at.x}px,${h.at.y}px) translate(-50%,-55%)`; if (h.toy && !h.rung && inside(h.at, this.L.eye, 10)) { h.rung = true; h.rang = this.beep(h.toy.id); this.hop(h.el.firstChild); } if (h.rung && !inside(h.at, this.L.eye, 40)) h.rung = false; } h.raf = requestAnimationFrame(step); }; step();
  }
  move(e) { const h = this.held; if (h && e.pointerId === h.id) { h.p = this.point(e); h.moved = Math.max(h.moved, Math.hypot(h.p.x - h.start.x, h.p.y - h.start.y)); } }
  up(e, cancelled) {
    const h = this.held; if (!h || e.pointerId !== h.id) return; cancelAnimationFrame(h.raf); this.held = null; const p = h.p, tap = h.moved < 14;
    if (h.toy) { h.el.classList.remove('is-up'); /* a toy in the air never takes a tap meant for the heart */ h.el.style.pointerEvents = 'none'; const down = () => { h.el.style.pointerEvents = ''; this.placeToys(); }, home = this.spot(h.toy.i), eye = mid(this.L.eye); if (tap && !cancelled && !h.rang) void this.fly(h.el, p, eye, { ms: 300, arc: 90 }).then(async () => { if (!this.alive) return; if (this.s.phase === 'ring') this.beep(h.toy.id); this.hop(h.el.firstChild); await this.wait(260); if (this.alive) await this.fly(h.el, eye, this.spot(h.toy.i), { ms: 340, arc: 70 }); down(); }); else void this.fly(h.el, p, home, { ms: 260, arc: 40 }).then(() => this.alive && down()); return; }
    if (h.coin) { const d = this.L.drawer; if (!cancelled && (tap || inside(p, d, 40))) void this.dropCoin(h.el, h.coin, p); else void this.fly(h.el, p, { x: p.x, y: this.H + 60 }, { ms: 220, arc: 0 }).then(() => h.el.remove()); return; }
    if (h.tear) { const d = Math.hypot(p.x - h.start.x, p.y - h.start.y); if (!cancelled && (d > 46 || tap)) void this.tear(p); else { this.paper.style.transform = ''; } }
  }

  // ------------------------------------------------------------------ the receipt
  row(i) { const n = el('tl-line'), a = el('tl-line-pic'), c = el('tl-line-coins'); a.append(i.toy ? this.toyPic(i.toy) : el('tl-star')); for (let k = 0; k < i.price; k++) c.append(el('', 'i')); c.dataset.n = i.price; n.append(a, c); return n; }
  drawReceipt(fresh = false) { const list = this.s.items, show = list.slice(-14); this.paper.classList.toggle('is-out', list.length > 0); if (fresh && this.lines.childElementCount === Math.min(13, list.length - 1) && list.length < 14) this.lines.append(this.row(list.at(-1))); else this.lines.replaceChildren(...show.map(i => this.row(i))); if (fresh) { this.hop(this.lines.lastChild); this.play('unwrap'); } this.paper.classList.toggle('is-done', false); }
  pull(h) { const dx = h.at.x - h.start.x, dy = h.at.y - h.start.y, k = Math.min(1, Math.hypot(dx, dy) / 60); this.paper.style.transform = `translate(${dx * .25}px,${Math.max(0, dy) * .25}px) rotate(${Math.max(-9, Math.min(9, dx * .1)) * k}deg)`; const n = Math.floor(Math.hypot(dx, dy) / 24); if (n > (h.ticks || 0)) { h.ticks = n; this.play('ink_step'); } }
  /** Off it comes, any time she likes. A torn receipt always starts a new customer. */
  async tear(at) {
    if (!this.s.items.length || this.tearing) return; this.tearing = true; const items = this.s.items, r = this.L.receipt, clone = this.paper.cloneNode(true); clone.classList.add('is-torn'); put(clone, r); this.air.append(clone); clone.querySelectorAll('canvas').forEach((c, i) => { const src = this.paper.querySelectorAll('canvas')[i]; c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); });
    this.play('market_stamp'); this.play('draw'); this.s.receipts = this.owed || [...this.s.receipts, { items, at: Date.now() }].slice(-MAX_RECEIPTS); this.owed = null; this.s.items = []; this.s.paid = 0; if (this.s.phase === 'pay') this.closeDrawer(); this.s.phase = 'ring'; this.save(); this.paper.style.transform = ''; this.drawReceipt(); this.show(); this.mark();
    const to = mid(this.L.hook); if (!calm() && clone.animate) await clone.animate([{ transform: 'none' }, { transform: `translate(${(at.x - r.x - r.w / 2) * .4}px,60px) rotate(9deg)`, offset: .3 }, { transform: `translate(${to.x - r.x - r.w / 2}px,${to.y - r.y - r.h / 2}px) rotate(-14deg) scale(.18)` }], { duration: 760, easing: 'ease-in-out' }).finished.catch(() => {}); clone.remove(); if (!this.alive) return; this.drawHook(); this.hop(this.hook); this.play('place'); this.tearing = false;
  }
  drawHook() { this.hung.replaceChildren(...this.s.receipts.slice(-3).map((_, i) => { const p = el('tl-hung-one'); p.style.rotate = (i - 1) * 9 + 'deg'; return p; })); this.hook.classList.toggle('is-empty', !this.s.receipts.length); }
  /** Yesterday's receipts, big. She turns them one at a time and the till says how much. */
  openHook() {
    if (this.card || !this.s.receipts.length) { this.hop(this.hook, 'shake'); this.play('tap'); return; } let i = this.s.receipts.length - 1; const sheet = this.card = el('tl-sheet'), page = el('tl-page'), prev = el('tl-turn is-prev', 'button'), next = el('tl-turn is-next', 'button'), done = el('tl-close', 'button'); prev.innerHTML = iconSVG('back') || iconSVG('next'); next.innerHTML = iconSVG('next'); done.innerHTML = iconSVG('check') || iconSVG('next'); for (const [b, l] of [[prev, 'Older'], [next, 'Newer'], [done, 'Done']]) { b.type = 'button'; b.setAttribute('aria-label', l); }
    const draw = () => { const r = this.s.receipts[i], n = totalOf(r.items), num = el('tl-page-num'); num.textContent = n; page.replaceChildren(num, ...r.items.slice(-14).map(x => this.row(x))); page.classList.toggle('is-long', r.items.length > 7); prev.disabled = i <= 0; next.disabled = i >= this.s.receipts.length - 1; this.number(n); };
    onPress(prev, () => { if (i > 0) { i--; this.play('unwrap'); draw(); } }); onPress(next, () => { if (i < this.s.receipts.length - 1) { i++; this.play('unwrap'); draw(); } }); onPress(done, () => { sheet.remove(); this.card = null; this.play('place'); }); sheet.append(page, prev, next, done); this.root.append(sheet); this.play('unwrap'); draw();
  }

  // ------------------------------------------------------------------ paying
  ringItUp() { if (this.card || this.s.phase !== 'ring') return; if (!this.s.items.length) { this.hop(this.eye, 'shake'); this.play('shop_thunk'); return; } this.s.phase = 'pay'; this.s.paid = 0; this.save(); this.openDrawer(); }
  openDrawer(quick = false) {
    this.mark(); this.show(); this.drawer.classList.add('is-open'); if (!quick) { this.play('market_drawer'); this.hop(this.screen); this.hop(this.panel, 'pulse'); }
    this.number(totalOf(this.s.items) - this.s.paid, !this.s.paid);
    this.inDrawer.replaceChildren(); for (const c of changeCoins(this.s.paid)) this.lay(c);
    this.purse.replaceChildren(...COINS.map(c => { const b = el('tl-coin'); b.coin = c; b.dataset.c = c; b.append(pic(coinArt(c), 'a'), pic(coinArt(c), 'b'), pic(coinArt(c))); const tag = el('tl-coin-num'); tag.textContent = c; b.append(tag); return b; })); this.purse.classList.add('is-open');
  }
  closeDrawer() { this.drawer.classList.remove('is-open'); this.purse.classList.remove('is-open'); this.play('shop_slot'); }
  lay(c) { const n = pic(coinArt(c), 'tl-lying'), k = COINS.indexOf(c), same = this.inDrawer.querySelectorAll(`[data-c="${c}"]`).length; n.dataset.c = c; Object.assign(n.style, { left: 19 + k * 30.5 + ((same * 37) % 13 - 6) + '%', top: 26 + ((same * 23) % 30) + '%' }); this.inDrawer.append(n); return n; }
  async dropCoin(n, coin, from) {
    if (this.s.phase !== 'pay') { n.remove(); return; } const due = totalOf(this.s.items), r = payIn(due, this.s.paid, coin); this.s.paid = r.paid; if (r.done) this.owed ||= [...this.s.receipts, { items: [...this.s.items], at: Date.now() }].slice(-MAX_RECEIPTS); this.save(); const k = COINS.indexOf(coin), d = this.L.drawer, to = { x: d.x + d.w * (.2 + k * .3), y: d.y + d.h * .42 };
    await this.fly(n, from, to, { ms: 260, arc: 60 }); n.remove(); if (!this.alive) return; this.lay(coin); this.play('shop_coin'); this.show(); this.hop(this.num); if (!r.done) { this.number(due - r.paid); return; }
    if (this.finishing) return; this.finishing = true; this.amount++; await this.wait(260); if (!this.alive) return; await this.paid(r.change);
  }
  /** Paid. Too much comes back as change, the toys dance once for each thing she rang. */
  async paid(change) {
    if (change) { this.play('market_fix'); const back = changeCoins(change), d = this.L.drawer, b = this.L.belt; for (const [i, c] of back.entries()) { const n = pic(coinArt(c), 'tl-money'); this.air.append(n); void this.fly(n, mid(d), { x: b.w * .3 + i * 74, y: b.y + b.h * .3 }, { ms: 420, arc: 130, spin: 360 }).then(async () => { this.play('shop_coin'); await this.wait(1500); if (n.animate && !calm()) await n.animate([{ opacity: 1 }, { opacity: 0 }], 260).finished.catch(() => {}); n.remove(); }); await this.wait(130); } this.number(change); await this.wait(900); if (!this.alive) return; }
    this.closeDrawer(); this.play('market_pay'); this.paper.classList.add('is-done'); const who = [...new Set(this.s.items.map(i => i.toy).filter(Boolean))], ids = who.length ? who.slice(-BELT) : this.s.belt.filter(Boolean);
    this.s.belt = [...ids, ...nextToys(this.s.drawn, ids, Math.random, BELT - ids.length)].slice(0, BELT); this.s.phase = 'ring'; this.s.paid = 0; this.done = true; this.root.dataset.phase = 'thanks'; this.fillBelt();
    for (let k = 0; k < Math.min(8, this.s.items.length); k++) { if (!this.alive) return; for (const t of this.toys) if (t) this.hop(t.el.firstChild, 'hop'); this.play(k % 2 ? 'mandir_dandiya' : 'tap'); await this.wait(330); }
    this.finishing = false; if (this.alive && this.s.items.length) await this.tear({ x: this.L.receipt.x, y: this.L.receipt.y + 80 }); this.mark();
  }

  // ------------------------------------------------------------------ her own toy, drawn
  openCard() {
    if (this.card || this.s.phase !== 'ring') return; const sheet = this.card = el('tl-sheet'), page = el('tl-draw'), face = el('tl-draw-face', 'canvas'), pots = el('mk-pots tl-pots'), undo = el('tl-undo', 'button'), done = el('tl-close', 'button'); page.append(face); undo.innerHTML = iconSVG('undo'); undo.type = done.type = 'button'; undo.setAttribute('aria-label', 'Undo'); done.setAttribute('aria-label', 'Put it on the belt'); done.innerHTML = iconSVG('check') || iconSVG('next'); sheet.append(page, pots, undo, done); this.root.append(sheet); this.play('unwrap');
    let paper; const inks = ['#e2463f', '#f2a51f', '#2f9e62', '#2f7fd0', '#8a4fd0', '#3a2b28'].map(c => { const b = el('tl-pot', 'button'); b.type = 'button'; b.setAttribute('aria-label', 'color'); b.style.setProperty('--c', c); onPress(b, () => { paper.color = c; inks.forEach(o => o.classList.toggle('is-on', o === b)); this.play('tap'); }); return b; }); pots.append(...inks); inks[3].classList.add('is-on');
    paper = this.sheetPaper = new Paper(face, { marks: this.s.half || [], color: '#2f7fd0', width: 36, onChange: m => { this.s.half = m; done.classList.toggle('is-ready', m.length > 0); undo.disabled = !m.length; } }); undo.disabled = true; onPress(undo, () => paper.undo());
    onPress(done, () => { const marks = paper.marks; paper.destroy(); this.sheetPaper = null; this.s.half = null; sheet.remove(); this.card = null; if (!marks.length) return; const id = 'mine-' + (1 + Math.max(0, ...this.s.drawn.map(d => Number(d.id.slice(5))))); this.s.drawn = [...this.s.drawn, { id, marks }].slice(-MAX_DRAWN); const keep = new Set(this.s.drawn.map(d => d.id)), ok = t => !t || !t.startsWith('mine-') || keep.has(t); this.s.belt = [id, ...this.s.belt.filter(t => t && ok(t))].slice(0, BELT); this.save(); this.fillBelt(); this.play('market_stamp'); this.hop(this.toys[0]?.el.firstChild, 'hop'); });
  }

  // ------------------------------------------------------------------ if nothing happens
  get occupied() { return !this.alive || document.hidden || !!this.held || !!this.card || !!this.finishing || !!this.rolling || this.hand.out || speech.isSpeaking(); }
  /** What could be next stirs; after a longer stall the hand really does it: a toy over the glass, the heart, a coin into the drawer. */
  hint() {
    const paying = this.s.phase === 'pay', n = paying ? this.purse.firstChild : this.s.items.length >= 3 ? this.heart : this.eye; this.stopHint(); this.hinted = n; n?.classList.add('tl-look'); clearTimeout(this.looked); this.looked = setTimeout(() => this.stopHint(), 3200);
    if (this.patience.shown < 2) return; const toy = this.toys.find(Boolean), to = n && this.at(n);
    if (paying) this.hand.show(to, mid(this.L.drawer)); else if (n === this.eye && toy) this.hand.show(this.at(toy.el), mid(this.L.eye)); else if (to) this.hand.show(to);
  }
  stopHint() { this.hinted?.classList.remove('tl-look'); this.hinted = null; }
  async leave() { if (this.s) { const keep = { ...this.kept }; delete keep.half; await saveTill(keep); } }
  destroy() { this.alive = false; clearInterval(this.idle); clearTimeout(this.looked); this.hand?.destroy(); for (const t of this.timers) clearTimeout(t); if (this.held?.raf) cancelAnimationFrame(this.held.raf); this.observer?.disconnect(); this.chrome?.disconnect(); this.sheetPaper?.destroy(); this.home?.destroy?.(); this.mute?.destroy?.(); speech.cancel?.(); this.root?.remove(); }
}

let game = null;
export const toyTill = {
  id: 'toy-till',
  async mount(host) { host.classList.add('tl-host'); game = new Till(host); await game.start(); },
  unmount() { game?.destroy(); game = null; },
  async beforeLeave() { await game?.leave(); return true; },
  async beforeBreak() { await game?.leave(); return true; },
  busy() { return !!game?.held || !!game?.sheetPaper?.live; },
  get _till() { return game; },
};
export default toyTill;
