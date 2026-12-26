// The toy machine: a till for her own real toys.
//
// Somebody wants a toy: "Find something red!" She holds one of her own in front of the machine and
// pushes the red button. BEEP. The machine wants to see it: she draws it, the drawing is stuffed and
// is a thing, she sticks eyes on it (as many as she likes) and says how it goes. It comes out alive,
// as big as the screen. Then she makes the price, one coin for every push of the button, and sees
// what a big number does to them. They pay, and try it on: one too few, or a button. When it is all
// there it rings, and the toy shows what it does with whoever bought it. One is hers and stands on
// the shelf with its price. Later somebody has nine coins: which toy is that? When the shelf is full
// there is a parade. No camera, and nothing has to touch the glass but a finger on the button.
import { homeButton, muteButton, iconSVG } from '../../world/router.js';
import speech from '../../audio/speech.js';
import sfx from '../../audio/sfx.js';
import { laughFor } from '../../audio/room-sounds.js';
import { onPress } from '../shop/press.js';
import { GUESTS, COIN_IN_HAND, shopArt } from '../shop/plan.js';
import { loadTill, saveTill, startToy, finishToy } from './book.js';
import { DEMO, SHELF, nextUp, afterTag, wishLine, inHand, artOf, POSES } from './toys.js';
import { loadParts, paintSign } from './twin.js';
import { paintDrawn, paintToy, eyeSize, bodyBox, MOVES } from './drawn.js';
import { toyLayout, cardSpots, purseSpots } from './layout.js';
import { Page, eyeEl } from './page.js';
import { Counter, tagEl } from './counter.js';
import { gag } from './gags.js';
import { ART, el, pic, button, put, mid, calm } from './bits.js';
import { Patience } from '../patience.js';
import { ShowingHand } from '../hand.js';

/** The middle of the toy in the picture of her arm, as shares of it, and how tall the picture is. */
const ARM = { x: .69, y: .2, tall: 1500 / 858 };
/** Toys on the blanket: which, how big, how it lies, and where the middle of it is, on a wide and on a tall screen. */
const REAL = [['duck', 1, -8, [9, 24], [13, 15]], ['car', 1.15, 10, [91, 21], [64, 15]], ['blocks', 1.1, -6, [92, 56], [89, 16]], ['elephant', 1.25, 6, [8, 60], [66, 93]], ['dino', 1.2, -4, [93, 87], [90, 92]], ['ball', .8, 0, [60, 7], [39, 14]]];
let sheet;
function styles() { return sheet ||= new Promise(done => { const l = el('', 'link'); l.rel = 'stylesheet'; l.href = 'css/next/till.css'; l.onload = l.onerror = () => done(); document.head.append(l); }); }

class ToyMachine {
  constructor(host) { this.host = host; this.alive = true; this.timers = new Set(); this.phase = 'start'; this.busy = 0; this.lastPush = -1e9; this.check = iconSVG('check') || iconSVG('next'); }
  wait(ms) { return new Promise(ok => { const t = setTimeout(() => { this.timers.delete(t); ok(this.alive); }, calm() ? Math.min(ms, 400) : ms); this.timers.add(t); }); }
  play(n) { if (this.alive) { try { sfx.play(n); } catch { /* sound is never needed */ } } }
  say(key) { return this.alive ? Promise.resolve(speech.say(key)).catch(() => {}) : Promise.resolve(); }
  /** A line to its end, never longer than `most`, and with room for a picture when there is no voice yet. */
  async told(key, least = 700, most = 3200) { await Promise.all([this.wait(least), Promise.race([this.say(key), this.wait(most)])]); return this.alive; }
  hop(n, name = 'pulse') { if (!n) return; n.classList.remove('tm-pulse', 'tm-shake', 'tm-hop'); void n.offsetWidth; n.classList.add('tm-' + name); }
  loaded(img) { return Promise.race([img.decode?.().catch(() => {}) ?? Promise.resolve(), this.wait(1500)]); }

  async start() {
    [this.s] = await Promise.all([loadTill(), styles(), loadParts()]); if (!this.alive) return;
    const r = this.root = el('tm'), w = this.world = el('tm-world'), add = (cls, tag) => { const n = el(cls, tag); w.append(n); return n; }; this.host.append(r);
    // What lies round the iPad when we step back from it: a blanket, and real toys.
    this.floorEl = el('tm-blanket'); this.floorEl.append(...REAL.map(([n, size, turn]) => { const i = pic(`${ART}toy-${n}.webp`, 'tm-real'); i.name = n; i.style.rotate = turn + 'deg'; i.style.setProperty('--size', size); i.addEventListener('pointerdown', e => { e.stopPropagation(); this.play('giggle'); this.hop(i, 'hop'); }); return i; }));
    r.append(this.floorEl, w); this.room = pic('', 'tm-room'); w.append(this.room);
    this.shelf = add('tm-shelf'); this.shelf.append(pic(ART + 'shelf.webp', 'tm-plank'), ...Array.from({ length: SHELF }, () => el('tm-spot')));
    this.glass = add('tm-glass'); this.twin = el('tm-twin', 'canvas'); this.here = el('tm-here'); this.hereReal = pic('', 'tm-arm-real'); this.here.append(this.hereReal, pic(ART + 'arm.webp', 'tm-arm-teddy'), pic(ART + 'arm-hand.webp', 'tm-arm-hand')); this.glass.append(this.twin, this.here, el('tm-beam'));
    this.machine = add('tm-machine'); this.machine.append(pic(ART + 'machine.webp'), el('tm-lamp')); this.glowEl = add('tm-glow'); this.paper1 = add('tm-paper');
    // The red button is what she pushes. Anything else on the machine counts as well: a paw, a sleeve, the whole hand with a toy in it.
    this.press = add('tm-press', 'button'); this.press.type = 'button'; this.press.setAttribute('aria-label', 'The red button'); this.press.dataset.hands = 'free';
    this.friend = add('tm-friend'); this.friendPic = pic('', 'tm-friend-pic'); this.friend.append(this.friendPic); this.held = add('tm-held'); this.ball = pic(DEMO.art, 'tm-ball'); this.held.append(this.ball);
    this.wishEl = add('tm-wish'); this.bubble = button('tm-bubble', 'What they want'); this.wishEl.append(this.bubble);
    this.stand = add('tm-stand'); this.row = add('tm-row'); this.buildCounter(add); this.arm = el('tm-arm'); r.append(this.arm); this.armReal = pic('', 'tm-arm-real'); this.arm.append(this.armReal, pic(ART + 'arm.webp', 'tm-arm-teddy'), pic(ART + 'arm-hand.webp', 'tm-arm-hand')); this.cards = add('tm-cards'); this.air = add('tm-air');
    this.home = homeButton(); this.mute = muteButton(); r.append(this.home, this.mute);
    this.press.addEventListener('pointerdown', e => { e.preventDefault(); this.pushed(); this.again = setTimeout(() => { this.again = setInterval(() => this.phase === 'price' && this.made < 20 ? this.more() : this.letGo(), 330); }, 620); this.timers.add(this.again); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) this.press.addEventListener(t, () => this.letGo()); this.press.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') this.pushed(); });
    onPress(this.friend, () => this.askAgain()); onPress(this.bubble, () => this.askAgain()); this.carryStand();
    r.addEventListener('contextmenu', e => e.preventDefault()); r.addEventListener('pointerdown', () => { this.patience?.touch(); this.hand?.hide(); }, true); r.addEventListener('pointerdown', () => this.endShow());
    this.hand = new ShowingHand(r, { calm }); this.observer = new ResizeObserver(() => this.arrange()); this.observer.observe(r); this.arrange(); this.fillShelf();
    this.patience = new Patience(6500, 9000); let was = performance.now(); this.idle = setInterval(() => { const now = performance.now(), dt = Math.min(1500, now - was); was = now; if (this.patience.tick(dt, [this.phase, this.s.now?.step, this.s.served, this.made] + '', this.occupied)) this.hint(); }, 400);
    r.dataset.ready = 'true'; while (this.alive && document.querySelector('.play-entry-cover')) await this.wait(150); // nobody shows her anything behind a closed curtain
    if (!this.alive) return; if (this.s.now) this.resume(); else void this.next();
  }
  letGo() { clearTimeout(this.again); clearInterval(this.again); }
  arrange() {
    const W = this.root.clientWidth, H = this.root.clientHeight; if (!W || !H) return; const L = this.L = toyLayout(W, H); this.W = W; this.H = H; this.root.classList.toggle('is-tall', L.tall); const src = ART + (L.tall ? 'room-tall' : 'room') + '.webp'; if (this.room.getAttribute('src') !== src) this.room.src = src;
    for (const k of ['machine', 'glass', 'friend', 'held', 'shelf', 'stand']) put(this[k], L[k]); put(this.glowEl, L.button); this.root.style.setProperty('--num', L.glass.w * .56 + 'px');
    put(this.press, { ...L.machine, h: H - L.machine.y }); put(this.paper1, { x: L.slot.x + L.slot.w * .12, y: L.slot.y + L.slot.h * .5, w: L.slot.w * .76, h: H - L.slot.y - L.slot.h * .5 });
    this.placeTray(); this.placeCards(); this.placeRow(); this.page?.fit(); this.paintShelf(); this.paintWish(); this.placeArm(); if (this.live) this.standHere(this.live.toy, this.live.price);
  }
  setPhase(p) { this.phase = this.root.dataset.phase = p; }
  save() { void saveTill(this.s); }
  at(n) { const r = n.getBoundingClientRect(), o = this.root.getBoundingClientRect(); return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2, w: r.width, h: r.height }; }
  move(n, frames, ms, more = {}) { if (calm() || !n.animate) { const last = frames.at(-1)?.transform; if (more.fill && last) n.style.transform = last; return Promise.resolve(); } return n.animate(frames, { duration: ms, easing: 'ease-in-out', ...more }).finished.catch(() => {}); }
  lamp(on) { this.machine.classList.toggle('is-lit', on); this.glass.classList.toggle('is-lit', on); }
  beep() { this.lamp(true); this.play('market_scan'); this.hop(this.machine); void this.wait(620).then(() => this.lamp(false)); }

  // ------------------------------------------------------------------ her toys
  paintToy(c, t, px) { paintToy(c, t, { px }); }
  /** One of them as a thing of its own: its eyes are pieces, so they can roll. */
  toyEl(toy, px) {
    const n = el('tm-toy'), c = el('', 'canvas'); n.style.width = n.style.height = px + 'px'; n.append(c); n.toy = toy; if (toy.is || !toy.on) this.paintToy(c, toy, px); else { paintDrawn(c, toy, { px, eyes: false }); n.append(...toy.eyes.map(([x, y], i) => { const e = eyeEl(i); Object.assign(e.style, { left: x / 10 + '%', top: y / 10 + '%', width: eyeSize(i) / 10 + '%' }); return e; })); } return n;
  }
  /** The one that is for sale stands beside the machine, with what it costs. */
  standHere(toy, price = null) { this.live = { toy, price }; this.stand.replaceChildren(this.toyEl(toy, this.L.stand.w)); if (price) this.liveTag(price); }
  liveTag(n) { this.stand.querySelector('.tm-tag')?.remove(); if (this.live) this.live.price = n; if (!n || !this.stand.firstChild) return; const t = tagEl(n); this.stand.append(t); this.hop(t); }
  noLive() { this.live = null; this.stand.replaceChildren(); }
  /** The newest ones since the last parade. `leave`: the one that is still on its way there. */
  fillShelf(leave = null) {
    this.shelf.querySelectorAll('.tm-stands').forEach(n => n.remove()); const away = new Set(this.plan?.row || []);
    this.s.toys.slice(this.s.toys.length - this.s.row).forEach((t, i) => { const b = button('tm-stands', 'A toy'), c = el('', 'canvas'); b.toy = t; b.spot = i; b.append(c); if (t.price) b.append(tagEl(t.price)); if (t.id === leave) b.style.visibility = 'hidden'; else if (away.has(t.id)) b.classList.add('is-away'); onPress(b, () => { this.play('giggle'); this.hop(c, 'hop'); if (t.price && !speech.isSpeaking() && this.phase !== 'price') void this.say('mkt_count_' + t.price); }); this.shelf.append(b); }); this.paintShelf();
  }
  paintShelf() { const w = this.L.shelf.w / SHELF, h = this.L.shelf.h, px = Math.min(w, h) * 1.08, all = this.shelf.querySelectorAll('.tm-stands'); this.shelf.querySelectorAll('.tm-spot').forEach((n, i) => Object.assign(n.style, { visibility: all[i] ? 'hidden' : '', left: (i + .5) * w - px * .3 + 'px', width: px * .6 + 'px', height: px * .6 + 'px' })); all.forEach(b => { Object.assign(b.style, { left: (b.spot + .5) * w - px / 2 + 'px', width: px + 'px', height: px + 'px' }); this.paintToy(b.firstChild, b.toy, px); }); }

  // ------------------------------------------------------------------ somebody comes
  async next() {
    if (!this.alive) return; const up = nextUp(this.s); this.hideCards(); this.setNum(0); this.showTwin(null); this.noLive();
    if (up.kind === 'parade') { await this.parade(); return this.next(); }
    if (up.kind === 'pick') { this.comeIn(up.who); await this.pick(up.plan); } else { this.comeIn(up.who, { wish: up.wish || [], demo: up.kind === 'demo' }); void this.yours(); }
  }
  comeIn(who, { wish = [], demo = false } = {}) {
    this.who = who; this.wish = wish; this.demo = demo; for (const p of ['pay', 'paid', 'happy', 'look', ...POSES]) new Image().src = artOf(who, p);
    this.held.classList.toggle('has-ball', demo); this.pose('ask'); this.friend.classList.add('is-here'); this.held.classList.toggle('is-here', demo); this.setWish(wish);
  }
  pose(p) { const w = this.who; this.friendPic.src = artOf(w, p); this.friend.dataset.pose = p; this.friendPic.classList.toggle('is-flip', p === 'ask' || p === 'look'); this.friendPic.style.height = (GUESTS[w].small ? 80 : 100) * (p === 'flop' ? .66 : 1) + '%'; }
  goOut() { this.friend.classList.remove('is-here'); this.held.classList.remove('is-here'); this.setWish([]); }
  setWish(list) { this.wants = [...list]; this.bubble.replaceChildren(...this.wants.map(([t, v]) => { const c = el('tm-sign', 'canvas'); c.dataset.t = t; c.dataset.v = v; return c; })); this.wishEl.classList.toggle('is-on', this.wants.length > 0); this.paintWish(); }
  paintWish() {
    if (!this.L) return; const coins = this.bubble.querySelectorAll('.tm-count').length, q = coins && purseSpots(this.L.purse, coins); put(this.wishEl, coins ? this.L.purse : this.L.wish); this.wishEl.classList.toggle('is-purse', !!coins); if (q) { this.bubble.style.setProperty('--coin', q.size + 'px'); this.bubble.style.setProperty('--rows', q.rows); }
    const px = Math.round(this.L.wish.w * .72); this.bubble.querySelectorAll('.tm-sign').forEach(c => { c.style.width = c.style.height = px + 'px'; paintSign(c, c.dataset.t, c.dataset.v, px); });
  }
  laugh() { const w = this.who; this.play(w === 'chellar' ? 'purr' : w === 'ishan' ? 'baby_laugh' : laughFor(w)); }
  handSpot() { const r = this.at(this.friendPic), [x, y] = COIN_IN_HAND[this.who]; return { x: r.x - r.w / 2 + r.w * x, y: r.y - r.h / 2 + r.h * y }; }
  /** She touches whoever is waiting, or what they want. Their hand is full of coins: every touch is one more. */
  askAgain() {
    if (!this.friend.classList.contains('is-here')) return; if (this.phase === 'pay') { void this.oneMore(); return; } this.laugh(); this.hop(this.friendPic, 'hop');
    if (this.phase === 'yours') void this.say(this.demo ? 'toy_bear' : wishLine(this.wish)); else if (this.phase === 'price') this.more(this.handSpot()); else if (this.phase === 'pick' && !this.busy) void this.countCoins();
  }
  /** The toy itself goes where she takes it: to whoever wants it, or up on her own shelf, because she would rather keep it. */
  carryStand() {
    const n = this.stand; let on = null; const inside = (p, r, pad) => p.x > r.x - pad && p.x < r.x + r.w + pad && p.y > r.y - pad && p.y < r.y + r.h + pad;
    n.addEventListener('pointerdown', e => { if (on || !this.live) return; on = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }; n.classList.add('is-held'); this.play('market_pick'); try { n.setPointerCapture(e.pointerId); } catch { /* it still answers */ } });
    n.addEventListener('pointermove', e => { if (on?.id !== e.pointerId) return; on.x = e.clientX - on.x0; on.y = e.clientY - on.y0; n.style.transform = `translate(${on.x}px,${on.y}px)`; });
    const end = e => {
      if (on?.id !== e.pointerId) return; const d = on; on = null; n.classList.remove('is-held'); n.style.transform = ''; const o = this.root.getBoundingClientRect(), p = { x: e.clientX - o.left, y: e.clientY - o.top }, home = () => void this.move(n, [{ transform: `translate(${d.x}px,${d.y}px)` }, { transform: 'none' }], 260);
      if (e.type === 'pointercancel') { home(); return; } if (Math.hypot(d.x, d.y) < 16) { this.play('giggle'); this.hop(n.firstChild, 'hop'); return; }
      if (this.phase === 'price' && inside(p, this.L.shelf, this.L.shelf.h * .5)) { void this.keepIt(d); return; } home(); if (!inside(p, this.L.friend, this.L.friend.w * .35)) { this.play('place'); return; }
      if (this.phase === 'price') { if (this.made) void this.priceMade(); else this.more(this.handSpot()); } else if (this.phase === 'pay') void this.ring();
    }; for (const t of ['pointerup', 'pointercancel']) n.addEventListener(t, end);
  }
  /** Not for sale. Up it goes, and they have their fun with it all the same. */
  async keepIt(d) {
    const toy = this.sale, px = this.L.stand.w, a = mid(this.L.stand), one = this.toyEl(toy, px), T = (p, z = '') => `translate(${p.x - px / 2}px,${p.y - px / 2}px) ${z}`; this.setPhase('sold'); if (this.made) { toy.price = this.made; this.save(); } this.root.classList.remove('has-price', 'is-full'); this.friend.classList.remove('is-shivering'); this.friendPic.style.rotate = ''; this.showTray(); this.setNum(0); this.noLive(); this.fillShelf(toy.id);
    const seat = [...this.shelf.querySelectorAll('.tm-stands')].find(b => b.toy.id === toy.id), to = seat ? this.at(seat) : mid(this.L.shelf); this.air.append(one); this.play('whoosh'); await this.move(one, [{ transform: T({ x: a.x + d.x, y: a.y + d.y }) }, { transform: T(to, `scale(${this.L.shelf.h / px})`) }], 320); one.remove(); if (!this.alive) return; this.fillShelf(); this.play('place'); this.pose('happy'); this.laugh(); this.hop(this.friendPic, 'hop'); await this.wait(750); if (!this.alive) return;
    this.goOut(); await this.wait(180); if (!this.alive) return; this.root.classList.add('is-show'); await gag(this, toy, this.who).catch(e => console.info('[toys] show ended early', e?.message)); if (!this.alive) return; this.root.classList.remove('is-show'); void this.next();
  }
  /** The red button, or anything else on the machine. */
  pushed() {
    if (this.phase === 'price') { this.more(); return; } const now = performance.now(); if (now - this.lastPush < 500) return; this.lastPush = now;
    if (this.phase === 'yours') void this.scan(); else if (this.phase === 'pay') void this.ring(); else if (!['scan', 'paying', 'sold'].includes(this.phase)) { this.play('tap'); this.hop(this.machine); }
  }

  // ------------------------------------------------------------------ show me a toy
  /** How far we step back to show the iPad itself, and where its glass and its button are then. */
  get back() { const tall = this.L.tall, k = .6, y = tall ? this.H * .03 : 0, f = p => ({ x: this.W / 2 + (p.x - this.W / 2) * k, y: this.H / 2 + y + (p.y - this.H / 2) * k }); return { k, y, glass: f(mid(this.L.glass)), button: f(mid(this.L.button)) }; }
  /** Her arm, from her side of the iPad, holding a toy like the one they want in front of the iPad, not on it. */
  placeArm() {
    if (!this.L || !this.arm) return; const b = this.back, g = { x: b.glass.x, y: this.H / 2 + b.y + this.H * b.k * .4 }, a = Math.max(this.L.glass.w * b.k * 1.75, (this.H - g.y) * .79), it = inHand(this.wish || []); Object.assign(this.arm.style, { width: a + 'px', height: a * ARM.tall + 'px', left: g.x - a * ARM.x + 'px', top: g.y - a * ARM.tall * ARM.y + a * .06 + 'px' });
    this.world.style.setProperty('--back', `translateY(${b.y}px) scale(${b.k})`); [...this.floorEl.children].forEach((i, k) => { const [x, y] = REAL[k][this.L.tall ? 4 : 3]; i.style.left = x + '%'; i.style.top = y + '%'; i.style.visibility = it?.toy === i.name ? 'hidden' : ''; });
    // The same hand again, small, in the window: that is where the machine looks.
    const h = this.L.glass.w * 1.12; Object.assign(this.here.style, { width: h + 'px', height: h * ARM.tall + 'px', left: this.L.glass.w / 2 - h * ARM.x + 'px', top: this.L.glass.w * .5 - h * ARM.tall * ARM.y + 'px' });
    this.giveToy(this.arm, this.armReal, a, it); this.giveToy(this.here, this.hereReal, h, it);
  }
  giveToy(arm, real, a, it) {
    arm.classList.toggle('has-teddy', !it); arm.classList.toggle('has-real', !!it); if (!it) return;
    const q = a * (it.little ? .4 : .56); Object.assign(real.style, { width: q + 'px', height: q + 'px', left: a * ARM.x - q / 2 + 'px', top: a * ARM.tall * (it.little ? .235 : .21) - q / 2 + 'px' }); real.src = `${ART}toy-${it.toy}.webp`;
  }
  /** We step back: there is the iPad on the blanket with real toys round it. One hand holds a toy up
   * in front of it, not on it, and a finger pushes the red button. Then it is her turn. */
  async showHow() {
    const run = this.showing = {}, on = () => this.alive && this.showing === run; this.placeArm(); this.root.classList.add('is-back'); if (!await this.wait(750) || !on()) return;
    const T = (y, k = 1) => `translateY(${y * this.H}px) scale(${k})`; this.arm.classList.add('is-out'); this.play('whoosh'); if (!calm()) { await this.move(this.arm, [{ transform: T(1.1) }, { transform: T(.02, 1.06) }], 750, { fill: 'forwards' }); if (!on()) return; void this.move(this.arm, [{ transform: T(.02, 1.06) }, { transform: T(-.01, 1.08) }, { transform: T(.02, 1.06) }], 1100, { iterations: 3 }); }
    this.root.classList.add('is-seen');
    this.hand.show(this.back.button); await this.wait(720); if (!on()) return; this.beep(); if (calm()) await new Promise(ok => { const t = setTimeout(ok, 2000); this.timers.add(t); }); else await this.wait(1500); if (!on()) return;
    this.hand.hide(); if (!calm()) { this.arm.getAnimations?.().forEach(a => a.cancel()); await this.move(this.arm, [{ transform: T(.02, 1.06) }, { transform: T(1.1) }], 420); if (!on()) return; } this.endShow(); await this.wait(500);
  }
  endShow() { if (!this.showing) return; this.showing = null; this.root.classList.remove('is-back', 'is-seen'); this.arm.classList.remove('is-out'); this.arm.getAnimations?.().forEach(a => a.cancel()); }
  /** Bear holds his ball up by himself. For her own toys we show the first few times how it is meant. */
  async yours() {
    this.placeArm(); this.setPhase('yours'); const now = this.turn = {}, still = () => this.turn === now && this.phase === 'yours';
    if (this.demo) { void this.say('toy_bear'); this.play('market_pick'); const a = mid(this.L.held), g = mid(this.L.glass); await this.wait(500); if (!still()) return; void this.move(this.ball, [{ transform: 'none' }, { transform: `translate(${(g.x - a.x) * .5}px,${(g.y - a.y) * .5 - this.H * .1}px) scale(1.2)`, offset: .5 }, { transform: `translate(${g.x - a.x}px,${g.y - a.y}px) scale(1.05)` }], 900, { fill: 'forwards' }); await this.wait(1500); if (still()) this.hand.show(mid(this.L.button)); return; }
    const line = this.told(wishLine(this.wish), 600, 4500); if (this.s.mine < 3) await this.showHow(); await line; if (this.wish.length && this.s.mine < 4 && still()) void this.say('toy_push');
  }
  async scan() {
    this.endShow(); this.hand.hide(); this.setPhase('scan'); startToy(this.s, { demo: this.demo, who: this.who, wish: this.wish }); this.save(); this.beep(); [...this.bubble.children].forEach(c => this.hop(c)); await this.wait(760); if (!this.alive) return;
    this.ball.getAnimations?.().forEach(a => a.cancel()); this.draw();
  }
  resume() { const n = this.s.now; this.comeIn(n.who, { wish: n.wish, demo: n.demo }); if (n.step === 'go') this.go(); else this.draw(); }
  showTwin(t) { this.twin.classList.toggle('is-on', !!t); if (t && this.L) { this.paintToy(this.twin, t, this.L.glass.w * .9); this.hop(this.twin); } }

  // ------------------------------------------------------------------ she makes it
  draw() {
    const n = this.s.now; this.setPhase('draw'); this.page = new Page(this, n, () => { this.page = null; n.step = 'go'; this.save(); this.go(); }); if (n.step !== 'draw') return; void this.say(n.demo ? 'toy_draw_ball' : 'toy_draw'); const page = this.page;
    if (this.s.toys.length < 3 && !n.marks.length) void this.wait(1700).then(() => { if (this.page === page && !page.live && n.step === 'draw' && !n.marks.length) this.showDrawing(); });
  }
  /** A round one, for Bear's ball and for a start: her own toy can have any shape. */
  showDrawing() { const r = this.L.sheet, p = a => ({ x: r.x + r.w * (.5 + .285 * Math.sin(a)), y: r.y + r.h * (.5 - .285 * Math.cos(a)) }); this.hand.show(...[0, .9, 1.8, 2.7, 3.6, 4.5, 5.4, 6.2].map(p)); }
  /** How does it go? Four pictures of her own toy, and the one she takes decides what it will do. */
  go() {
    const n = this.s.now; this.setPhase('go'); this.showTwin({ ...n, on: 'none' }); this.cards.replaceChildren(); this.choices = MOVES.map(v => { const b = button('tm-card', v); b.value = v; b.append(el('', 'canvas')); onPress(b, () => void this.chosen(v, b)); this.cards.append(b); return b; }); this.placeCards(); this.play('unwrap'); void this.say('toy_go');
  }
  placeCards() { if (!this.choices?.length || !this.L) return; const n = this.s.now, S = cardSpots(this.L.cards, this.choices.length, this.L.tall); this.choices.forEach((b, i) => { put(b, S[i]); if (n) paintDrawn(b.firstChild, n, { px: S[i].w * .94, on: b.value }); }); }
  hideCards() { this.cards.replaceChildren(); this.choices = null; }
  async chosen(on, b) {
    if (this.phase !== 'go') return; const toy = finishToy(this.s, on); this.save(); this.setPhase('alive'); b.classList.add('is-yes'); this.play({ wheels: 'shop_roll', feet: 'heel_tap', wings: 'wool_flap', spring: 'coil_twist' }[on]); await this.wait(420); if (!this.alive) return; this.hideCards(); await this.born(toy);
  }
  /** The machine shakes and puffs, and out it comes, as big as the screen. Everybody jumps. */
  async born(toy) {
    this.lamp(true); this.play('rubber_fill'); void this.move(this.machine, Array.from({ length: 9 }, (_, i) => ({ transform: `rotate(${i % 2 ? 3 : -3}deg) scale(${1 + i * .012},${1 - i * .006})` })), 820); void this.move(this.twin, [{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }], 820); await this.wait(800); if (!this.alive) return; this.lamp(false); this.showTwin(null); this.goQuiet();
    const px = Math.min(this.H * .74, this.W * .84), one = this.toyEl(toy, px), g = mid(this.L.glass), c = { x: this.W * .5, y: this.H * .52 }, s = mid(this.L.stand), k = this.L.stand.w / px, T = (p, more = '') => `translate(${p.x - px / 2}px,${p.y - px / 2}px) ${more}`; one.classList.add('tm-big'); this.air.append(one); one.style.transform = T(c); this.root.classList.add('is-born');
    this.play('sack_launch'); this.pose('shock'); this.hop(this.friendPic, 'hop'); await this.move(one, [{ transform: T(g, `scale(${this.L.glass.w / px * .7})`) }, { transform: T({ x: c.x, y: c.y - this.H * .12 }, 'scale(1.12,1.2)'), offset: .55 }, { transform: T(c, 'scale(1.18,.78)'), offset: .75 }, { transform: T(c, 'scale(.95,1.06)'), offset: .9 }, { transform: T(c) }], 760); if (!this.alive) return;
    this.play('magic_tada'); void this.say('toy_alive'); this.shelf.querySelectorAll('.tm-stands canvas').forEach((q, i) => void this.wait(i * 90).then(() => this.hop(q, 'hop'))); this.pose('happy'); for (let i = 0; i < 3 && this.alive; i++) { this.play(i % 2 ? 'mandir_dandiya' : 'mandir_dhol'); await this.move(one, [{ transform: T(c) }, { transform: T({ x: c.x + (i % 2 ? -1 : 1) * this.W * .05, y: c.y - this.H * .06 }, `rotate(${i % 2 ? -10 : 10}deg) scale(1.05)`), offset: .5 }, { transform: T(c) }], 430); } if (!this.alive) return;
    this.root.classList.remove('is-born'); this.play('whoosh'); await this.move(one, [{ transform: T(c) }, { transform: T({ x: (c.x + s.x) / 2, y: Math.min(c.y, s.y) - this.H * .2 }, `scale(${(1 + k) / 2}) rotate(-120deg)`), offset: .5 }, { transform: T(s, `scale(${k}) rotate(-360deg)`) }], 620); one.remove(); if (!this.alive) return; this.play('place'); this.standHere(toy); this.hop(this.stand.firstChild, 'hop'); await this.wait(260); if (this.alive) await this.price(toy);
  }
  goQuiet() { this.held.classList.remove('is-here', 'has-ball'); this.setWish([]); }
  /** Paid for. Off they go with it, and this is what everybody has been waiting for. */
  async sold(toy) {
    const isNew = !this.plan; this.noLive(); this.goOut(); await this.wait(180); if (!this.alive) return; this.root.classList.add('is-show'); await gag(this, toy, this.who).catch(e => console.info('[toys] show ended early', e?.message)); if (!this.alive) return; this.root.classList.remove('is-show'); this.plan = null;
    // The machine makes one more: that one is hers, with its price on it.
    this.showTwin(toy); this.play('shop_pop'); this.fillShelf(toy.id); const seat = [...this.shelf.querySelectorAll('.tm-stands')].find(b => b.toy.id === toy.id); await this.wait(isNew ? 420 : 200); if (!this.alive) return; this.showTwin(null); if (!seat) { this.fillShelf(); void this.next(); return; }
    const px = this.L.glass.w * .8, one = this.toyEl(toy, px), g = mid(this.L.glass), to = this.at(seat), T = (p, z = '') => `translate(${p.x - px / 2}px,${p.y - px / 2}px) ${z}`; this.air.append(one); this.play('whoosh'); await this.move(one, [{ transform: T(g) }, { transform: T({ x: (g.x + to.x) / 2, y: Math.min(g.y, to.y) - 40 }, 'scale(.8) rotate(200deg)'), offset: .5 }, { transform: T(to, `scale(${to.w / px}) rotate(360deg)`) }], 640); one.remove(); if (!this.alive) return; this.fillShelf(); this.play('place'); await this.wait(240); void this.next();
  }

  // ------------------------------------------------------------------ one she has made already
  /** Somebody comes with coins in their hand. Each of her toys has its price: which one is it? */
  async pick(plan) {
    this.plan = plan; this.misses = 0; this.out = new Set(); this.setPhase('pick'); this.fillShelf(); this.play('shop_slot'); this.pose('pay'); this.bubble.replaceChildren(...Array.from({ length: plan.coins }, () => pic(shopArt('coin1'), 'tm-count'))); this.wishEl.classList.add('is-on'); this.paintWish();
    this.standing = plan.row.map(id => { const t = this.s.toys.find(x => x.id === id), b = button('tm-suspect', 'This one?'); b.toy = t; this.carry(b); this.row.append(b); return b; }); this.placeRow(); this.standing.forEach((b, i) => { b.style.opacity = '0'; void this.wait(140 * i).then(() => { b.style.opacity = ''; this.play('shop_pop'); this.hop(b.firstChild, 'hop'); }); });
    this.busy++; await this.told('toy_which', 900, 3000); this.busy--; if (this.alive && plan.said && this.plan === plan) await this.countCoins(true);
  }
  /** Their coins, one after the other, out loud. `short`: only how many there are. */
  async countCoins(short = false) {
    const run = this.plan, all = [...this.bubble.querySelectorAll('.tm-count')]; if (!run || this.counting) return; this.counting = true; try { if (short) { all.forEach((c, i) => void this.wait(i * 60).then(() => this.hop(c))); await this.told('mkt_count_' + all.length, 700, 1800); return; }
      for (const [i, c] of all.entries()) { if (!this.alive || this.plan !== run || this.phase !== 'pick') return; this.hop(c); this.play('tap'); await this.told('mkt_count_' + (i + 1), 380, 900); } } finally { this.counting = false; }
  }
  placeRow() { if (!this.standing || !this.L) return; const S = cardSpots(this.L.row, this.standing.length, false); this.standing.forEach((b, i) => { put(b, S[i]); b.replaceChildren(this.toyEl(b.toy, S[i].w), tagEl(b.toy.price)); }); }
  /** A tap sends it to the glass, and so does carrying it there. It never leaves its parent: WebKit would drop the touch. */
  carry(b) {
    let on = null; const end = go => { const d = on; on = null; if (!d) return; b.classList.remove('is-held'); if (go && this.phase === 'pick' && !this.busy && !this.out.has(b.toy.id)) void this.guess(b, d); else if (d.x || d.y) { const from = `translate(${d.x}px,${d.y}px)`; b.style.transform = ''; void this.move(b, [{ transform: from }, { transform: 'none' }], 220); } };
    b.addEventListener('pointerdown', e => { if (on || this.phase !== 'pick' || this.busy || this.out.has(b.toy.id)) return; on = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }; try { b.setPointerCapture(e.pointerId); } catch { /* it still answers */ } b.classList.add('is-held'); this.play('market_pick'); });
    b.addEventListener('pointermove', e => { if (on?.id !== e.pointerId) return; on.x = e.clientX - on.x0; on.y = e.clientY - on.y0; b.style.transform = `translate(${on.x}px,${on.y}px)`; });
    b.addEventListener('pointerup', e => { if (on?.id !== e.pointerId) return; const r = this.L.machine, o = this.root.getBoundingClientRect(), x = e.clientX - o.left, y = e.clientY - o.top; end(Math.hypot(on.x, on.y) < 22 || x > r.x && x < r.x + r.w && y < r.y + r.h || on.y < -90); });
    b.addEventListener('pointercancel', e => { if (on?.id === e.pointerId) end(false); }); b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && this.phase === 'pick' && !this.busy) void this.guess(b); });
  }
  async guess(b, d = { x: 0, y: 0 }) {
    const plan = this.plan; this.busy++; b.style.transform = '';
    try {
      const a = this.at(b), g = mid(this.L.glass), k = this.L.glass.w * .8 / a.w, go = `translate(${g.x - a.x}px,${g.y - a.y}px) scale(${k})`; b.classList.add('is-going'); this.counting = false;
      await this.move(b, [{ transform: `translate(${d.x}px,${d.y}px)` }, { transform: go }], 380, { fill: 'forwards' }); if (!this.alive) return; this.beep();
      if (b.toy.id === plan.wants) { await this.wait(300); if (this.alive) void this.found(b); return; }
      // Not this one. Its price shivers, and their coins are counted for her.
      this.misses++; this.out.add(b.toy.id); await this.wait(260); this.play('market_mixup'); this.hop(b.querySelector('.tm-tag'), 'shake'); this.hop(this.friendPic, 'shake'); await this.told('toy_not', 900, 2000); if (!this.alive) return;
      await this.move(b, [{ transform: go }, { transform: 'none' }], 380); b.getAnimations?.().forEach(x => x.cancel()); b.classList.remove('is-going'); b.classList.add('is-no'); void this.countCoins();
    } finally { this.busy--; }
  }
  async found(b) {
    const toy = b.toy, n = toy.price; Object.assign(this.s, { tags: afterTag(this.s.tags, this.misses), since: 0, lastPick: toy.id, served: this.s.served + 1 }); this.save(); this.setPhase('found'); this.sale = toy; void this.say('toy_found'); this.pose('happy'); this.showTwin(toy); b.style.visibility = 'hidden'; this.standing.forEach(o => { if (o !== b) this.hop(o.firstChild, 'hop'); }); await this.wait(900); if (!this.alive) return;
    this.standing = null; this.row.classList.add('is-going'); await this.wait(280); this.row.replaceChildren(); this.row.classList.remove('is-going'); this.showTwin(null); this.setWish([]); this.pose('pay'); this.misses = 0; this.fakeAt = -1; this.coins = Array(n).fill(false); this.plan2 = { bare: false }; this.setNum(n); this.showTray(n); const all = []; for (let i = 0; i < n && this.alive; i++) { all.push(this.coinTo(i)); await this.wait(Math.max(50, 130 - n * 4)); } await Promise.all(all); if (!this.alive) return;
    this.pose('paid'); this.setPhase('pay');
  }

  // ------------------------------------------------------------------ a full shelf
  /** All of them walk past, the ones from before as well. Touch one and it jumps. */
  async parade() {
    this.setPhase('parade'); this.goOut(); const seats = [...this.shelf.querySelectorAll('.tm-stands')]; this.s.row = 0; this.save(); void this.say('toy_parade'); this.play('mandir_trumpet'); this.machine.classList.add('is-lit');
    seats.forEach((b, i) => void this.wait(i * 130).then(() => { this.play('shop_hop'); void this.move(b, [{ transform: 'none' }, { transform: `translateY(-${this.L.shelf.h * .5}px)`, offset: .3 }, { transform: `translateY(${this.H}px) rotate(180deg)` }], 700, { fill: 'forwards' }); })); await this.wait(900); if (!this.alive) return; this.fillShelf();
    const mine = this.s.toys.filter(t => !t.is), all = [...mine.slice(-7).reverse(), ...this.s.toys.filter(t => t.is).slice(-1), ...this.s.drawn.slice(-1)], px = Math.min(this.H * .36, this.W * .4), step = px * .84, line = el('tm-parade'), long = step * all.length; this.air.append(line); Object.assign(line.style, { width: long + 'px', height: px + 'px', top: this.H * .96 - px + 'px' });
    all.forEach((t, i) => { const b = button('tm-walker', 'A toy'), c = this.toyEl(t, px); Object.assign(b.style, { right: i * step + 'px', width: px + 'px', height: px + 'px', animationDelay: -(i % 2) * .42 + 's' }); b.append(c); onPress(b, () => { this.play('giggle'); this.hop(c, 'hop'); }); line.append(b); });
    let on = true; void (async () => { for (let k = 0; on && this.alive; k++) { this.play(k % 2 ? 'mandir_dandiya' : 'mandir_dhol'); this.hop(this.machine); await this.wait(420); } })();
    if (calm()) await new Promise(ok => { const t = setTimeout(ok, 2600); this.timers.add(t); }); else await this.move(line, [{ transform: `translateX(${-long}px)` }, { transform: `translateX(${this.W}px)` }], (this.W + long) / this.W * 3300, { easing: 'linear' });
    on = false; line.remove(); this.machine.classList.remove('is-lit'); await this.wait(300);
  }

  // ------------------------------------------------------------------ if nothing happens
  get occupied() { return !this.alive || document.hidden || !!document.querySelector('.play-entry-cover, [role="dialog"], dialog[open]') || this.busy > 0 || !!this.page?.busy || !!this.showing || this.counting || this.hand.out || !['yours', 'draw', 'go', 'price', 'pay', 'pick'].includes(this.phase) || speech.isSpeaking(); }
  /** First the thing itself, or the line again. After that the hand does it. She may be away fetching a toy. */
  hint() {
    const n = this.s.now, again = this.patience.shown, spoken = !this.patience.hushed, redButton = () => { this.root.classList.add('is-hand'); this.hand.show(mid(this.L.button)); void this.wait(3100).then(() => this.root.classList.remove('is-hand')); };
    if (this.phase === 'yours') { if (again % 2 || this.demo) { if (spoken) void this.say('toy_push'); redButton(); } else { if (spoken) void this.say(wishLine(this.wish)); void this.showHow(); } }
    else if (this.phase === 'draw') { const p = this.page, eyes = n.step === 'eyes', has = eyes ? n.eyes.length : n.marks.length; if (has) { this.hop(p.tick); if (again > 1) this.hand.show(this.at(p.tick)); } else { if (spoken) void this.say(eyes ? 'toy_eyes' : n.demo ? 'toy_draw_ball' : 'toy_draw'); if (eyes) { const r = this.L.sheet, b = bodyBox(n); this.hand.show({ x: r.x + r.w * (b.x0 * .6 + b.x1 * .4) / 1000, y: r.y + r.h * (b.y0 * .62 + b.y1 * .38) / 1000 }); } else this.showDrawing(); } }
    else if (this.phase === 'go') { if (again === 1) { void this.say('toy_go'); this.choices.forEach((b, i) => void this.wait(i * 90).then(() => this.hop(b))); } else this.hand.show(this.at(this.choices[again % 4])); }
    else if (this.phase === 'price') { if (!this.made) { if (spoken) void this.say('toy_price'); redButton(); } else { this.hop(this.ok); if (again > 1) this.hand.show(this.at(this.ok)); } }
    else if (this.phase === 'pay') { const i = this.missing, bad = this.fakeAt; if (this.misses && bad >= 0) this.hand.show(mid(this.coinBox(bad))); else if (this.misses && i >= 0) { this.hop(this.friendPic, 'hop'); this.hand.show(this.at(this.friendPic)); } else { if (spoken) void this.say('toy_push'); redButton(); } }
    else if (this.phase === 'pick') { if (again === 1) void this.countCoins(); else if (again === 2) this.standing.filter(b => !this.out.has(b.toy.id)).forEach((b, i) => void this.wait(i * 120).then(() => this.hop(b.querySelector('.tm-tag')))); else this.hand.show(this.at(this.standing.find(b => b.toy.id === this.plan.wants)), mid(this.L.glass)); }
  }
  async leave() { if (this.s) await saveTill(this.s); }
  destroy() { this.alive = false; this.letGo(); clearInterval(this.idle); this.showing = null; this.hand?.destroy(); for (const t of this.timers) clearTimeout(t); this.observer?.disconnect(); this.page?.destroy(); this.home?.destroy?.(); this.mute?.destroy?.(); speech.cancel?.(); this.root?.remove(); }
}
Object.defineProperties(ToyMachine.prototype, Object.getOwnPropertyDescriptors(Counter));
let game = null;
export const toyTill = {
  id: 'toy-till',
  async mount(host) { host.classList.add('tm-host'); game = new ToyMachine(host); await game.start(); },
  unmount() { game?.destroy(); game = null; },
  async beforeLeave() { await game?.leave(); return true; },
  async beforeBreak() { await game?.leave(); return true; },
  busy() { return !!game?.page?.live; },
  get _till() { return game; },
};
export default toyTill;
