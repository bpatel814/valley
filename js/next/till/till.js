// The toy machine: a till for her own real toys.
//
// Somebody wants a toy: "Find something red!" She takes one of her own, presses it on the glass
// (most toys cannot be felt by a screen, the hand that holds them always can), and BEEP: its twin
// is in the window. The machine asks what the toy is like, she picks the picture, the twin changes
// at once, and she draws its face. It comes out alive. The customer pays, the coin goes in, the
// drawer rings, the receipt comes out, and they go home with one just like it. Hers stands on the
// shelf. Later somebody wants one she has made: "It's red! It has wheels!" Which one? When the
// shelf is full there is a parade. No camera, no set-up. Bear shows it once, with his ball.
import { homeButton, muteButton, iconSVG } from '../../world/router.js';
import settings from '../../state/settings.js';
import speech from '../../audio/speech.js';
import sfx from '../../audio/sfx.js';
import { laughFor } from '../../audio/room-sounds.js';
import { onPress } from '../shop/press.js';
import { Paper, printMarks } from '../shop/paper.js';
import { GUESTS, COIN_IN_HAND, shopArt } from '../shop/plan.js';
import { loadTill, saveTill, startToy, finishToy } from './book.js';
import { DEMO, COLORS, SHELF, asksFor, choicesFor, isRight, nextUp, afterPick, wishLine, inHand, askArt, happyArt, payArt, paidArt } from './toys.js';
import { loadParts, paintTwin, paintSign } from './twin.js';
import { toyLayout, cardSpots, RUG } from './layout.js';
import { Patience } from '../patience.js';
import { ShowingHand } from '../hand.js';

const ART = 'assets/art/final/next/till/', INKS = ['#3a2b28', '#e2463f', '#f2a51f', '#2f9e62', '#2f7fd0', '#fffdf8'];
/** The middle of the toy in the picture of her arm, as shares of it, and how tall the picture is. */
const ARM = { x: .69, y: .2, tall: 1500 / 858 };
/** Toys on the blanket: which, how big, how it lies, and where the middle of it is, on a wide and on a tall screen. */
const REAL = [['duck', 1, -8, [9, 24], [13, 15]], ['car', 1.15, 10, [91, 21], [64, 15]], ['blocks', 1.1, -6, [92, 56], [89, 16]], ['elephant', 1.25, 6, [8, 60], [66, 93]], ['dino', 1.2, -4, [84, 90], [90, 92]], ['ball', .8, 0, [60, 7], [39, 14]]];
const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
function pic(src, cls = '') { const i = el(cls, 'img'); if (src) i.src = src; i.alt = ''; i.draggable = false; i.decoding = 'async'; return i; }
const put = (n, r) => Object.assign(n.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
const mid = r => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/** An old drawn toy fills its place: its own box grown, in a line thick enough to see. */
export function fitted(marks) {
  const pts = (marks || []).flatMap(m => m.p || []); if (!pts.length) return marks || [];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min(3, 700 / Math.max(x1 - x0, y1 - y0, 60)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return marks.map(m => ({ ...m, w: Math.max(m.w * k, 40), p: m.p.map(([x, y]) => [500 + (x - cx) * k, 500 + (y - cy) * k]) }));
}
/** Where eyes and a smile would go, very pale, until her first line. */
function faceGuide(c) {
  const g = c.getContext('2d'); if (!g) return; const k = c.width / 1000; g.save(); g.setTransform(k, 0, 0, k, 0, 0); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 16; g.lineCap = 'round'; g.setLineDash([2, 32]);
  for (const x of [400, 600]) { g.beginPath(); g.arc(x, 380, 42, 0, 7); g.stroke(); } g.beginPath(); g.arc(500, 440, 160, .35, Math.PI - .35); g.stroke(); g.restore();
}
let sheet;
function styles() { return sheet ||= new Promise(done => { const l = el('', 'link'); l.rel = 'stylesheet'; l.href = 'css/next/till.css'; l.onload = l.onerror = () => done(); document.head.append(l); }); }

class ToyMachine {
  constructor(host) { this.host = host; this.alive = true; this.timers = new Set(); this.phase = 'start'; this.busy = 0; this.lastBeep = -1e9; }
  wait(ms) { return new Promise(ok => { const t = setTimeout(() => { this.timers.delete(t); ok(this.alive); }, calm() ? Math.min(ms, 400) : ms); this.timers.add(t); }); }
  play(n) { if (this.alive) { try { sfx.play(n); } catch { /* sound is never needed */ } } }
  say(key) { return this.alive ? Promise.resolve(speech.say(key)).catch(() => {}) : Promise.resolve(); }
  /** A line to its end, never longer than `most`, and with room for a picture when there is no voice yet. */
  async told(key, least = 700, most = 3200) { await Promise.all([this.wait(least), Promise.race([this.say(key), this.wait(most)])]); return this.alive; }
  hop(n, name = 'pulse') { if (!n) return; n.classList.remove('tm-pulse', 'tm-shake', 'tm-hop'); void n.offsetWidth; n.classList.add('tm-' + name); }

  async start() {
    [this.s] = await Promise.all([loadTill(), styles(), loadParts()]); if (!this.alive) return;
    const r = this.root = el('tm'), w = this.world = el('tm-world'), add = (cls, tag) => { const n = el(cls, tag); w.append(n); return n; }; this.host.append(r);
    // What lies round the iPad when we step back from it: a blanket, and real toys.
    this.floorEl = el('tm-blanket'); this.floorEl.append(...REAL.map(([n, size, turn]) => { const i = pic(`${ART}toy-${n}.webp`, 'tm-real'); i.name = n; i.style.rotate = turn + 'deg'; i.style.setProperty('--size', size); i.addEventListener('pointerdown', e => { e.stopPropagation(); this.play('giggle'); this.hop(i, 'hop'); }); return i; }));
    r.append(this.floorEl, w); this.room = pic('', 'tm-room'); w.append(this.room);
    this.shelf = add('tm-shelf'); this.shelf.append(pic(ART + 'shelf.webp', 'tm-plank'), ...Array.from({ length: SHELF }, () => el('tm-spot')));
    this.glass = add('tm-glass'); this.twin = el('tm-twin', 'canvas'); this.here = el('tm-here'); this.hereToy = el('tm-arm-toy', 'canvas'); this.hereReal = pic('', 'tm-arm-real'); this.here.append(this.hereToy, this.hereReal, pic(ART + 'arm.webp', 'tm-arm-teddy'), pic(ART + 'arm-hand.webp', 'tm-arm-hand')); this.glass.append(this.twin, this.here, el('tm-beam'));
    this.machine = add('tm-machine'); this.machine.append(pic(ART + 'machine.webp'), el('tm-lamp'));
    this.glow = add('tm-glow'); this.paper1 = add('tm-paper');
    // Anything that touches the machine counts, the moment it touches: a paw, a block, the whole hand.
    this.press = add('tm-press', 'button'); this.press.type = 'button'; this.press.setAttribute('aria-label', 'The glass'); this.press.dataset.hands = 'free';
    this.friend = add('tm-friend'); this.friendPic = pic('', 'tm-friend-pic'); this.friend.append(this.friendPic); this.held = add('tm-held'); this.ball = pic(DEMO.art, 'tm-ball'); this.gift = el('tm-gift', 'canvas'); this.held.append(this.ball, this.gift);
    this.wishEl = add('tm-wish'); this.bubble = el('tm-bubble', 'button'); this.bubble.type = 'button'; this.bubble.setAttribute('aria-label', 'What they want'); this.wishEl.append(this.bubble);
    this.row = add('tm-row'); this.arm = el('tm-arm'); r.append(this.arm); this.armToy = el('tm-arm-toy', 'canvas'); this.armReal = pic('', 'tm-arm-real'); this.arm.append(this.armToy, this.armReal, pic(ART + 'arm.webp', 'tm-arm-teddy'), pic(ART + 'arm-hand.webp', 'tm-arm-hand')); this.cards = add('tm-cards'); this.air = add('tm-air');
    this.coin = add('tm-coin', 'button'); this.coin.type = 'button'; this.coin.setAttribute('aria-label', 'The coin'); this.coin.append(pic(shopArt('coin1')));
    this.home = homeButton(); this.mute = muteButton(); r.append(this.home, this.mute);
    this.press.addEventListener('pointerdown', e => { e.preventDefault(); this.touched(); }); this.press.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') this.touched(); });
    this.coin.addEventListener('pointerdown', e => { e.preventDefault(); void this.takeCoin(); }); this.coin.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') void this.takeCoin(); });
    for (const n of [this.friend, this.bubble, this.held]) onPress(n, () => this.askAgain());
    r.addEventListener('contextmenu', e => e.preventDefault()); r.addEventListener('pointerdown', () => { this.patience?.touch(); this.hand?.hide(); }, true); r.addEventListener('pointerdown', () => this.endShow());
    this.hand = new ShowingHand(r, { calm }); this.observer = new ResizeObserver(() => this.arrange()); this.observer.observe(r); this.arrange(); this.fillShelf();
    this.patience = new Patience(6500, 9000); let was = performance.now(); this.idle = setInterval(() => { const now = performance.now(), dt = Math.min(1500, now - was); was = now; if (this.patience.tick(dt, [this.phase, this.s.now?.step, this.s.served] + '', this.occupied)) this.hint(); }, 400);
    r.dataset.ready = 'true'; while (this.alive && document.querySelector('.play-entry-cover')) await this.wait(150); // nobody shows her anything behind a closed curtain
    if (!this.alive) return; if (this.s.now) this.resume(); else void this.next();
  }
  arrange() {
    const W = this.root.clientWidth, H = this.root.clientHeight; if (!W || !H) return; const L = this.L = toyLayout(W, H); this.W = W; this.H = H; this.root.classList.toggle('is-tall', L.tall); const src = ART + (L.tall ? 'room-tall' : 'room') + '.webp'; if (this.room.getAttribute('src') !== src) this.room.src = src;
    for (const k of ['machine', 'glass', 'friend', 'held', 'shelf']) put(this[k], L[k]); put(this.wishEl, L.wish); put(this.glow, L.glass);
    put(this.press, { ...L.machine, h: H - L.machine.y }); put(this.paper1, { x: L.slot.x + L.slot.w * .12, y: L.slot.y + L.slot.h * .5, w: L.slot.w * .76, h: H - L.slot.y - L.slot.h * .5 });
    this.showTwin(); this.placeCards(); this.placeRow(); this.fitSheet?.(); this.paintShelf(); this.paintWish(); this.placeCoin(); this.placeArm(); this.placeLive();
  }
  setPhase(p) { this.phase = this.root.dataset.phase = p; }
  save() { void saveTill(this.s); }
  at(n) { const r = n.getBoundingClientRect(), o = this.root.getBoundingClientRect(); return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2, w: r.width, h: r.height }; }
  move(n, frames, ms, more = {}) { if (calm() || !n.animate) return Promise.resolve(); return n.animate(frames, { duration: ms, easing: 'ease-in-out', ...more }).finished.catch(() => {}); }
  lamp(on) { this.machine.classList.toggle('is-lit', on); this.glass.classList.toggle('is-lit', on); }
  beep() { this.lamp(true); this.play('market_scan'); this.hop(this.machine); void this.wait(620).then(() => this.lamp(false)); }

  // ------------------------------------------------------------------ the shelf
  /** The newest ones since the last parade. `leave`: the one that is still on its way there. */
  fillShelf(leave = null) {
    this.shelf.querySelectorAll('.tm-stands').forEach(n => n.remove()); const away = new Set(this.plan?.row || []);
    this.s.toys.slice(this.s.toys.length - this.s.row).forEach((t, i) => { const b = el('tm-stands', 'button'), c = el('', 'canvas'); b.type = 'button'; b.setAttribute('aria-label', 'A toy'); b.toy = t; b.spot = i; b.append(c); if (t.id === leave) b.style.visibility = 'hidden'; else if (away.has(t.id)) b.classList.add('is-away'); onPress(b, () => { this.play('giggle'); this.hop(c, 'hop'); }); this.shelf.append(b); }); this.paintShelf();
  }
  paintShelf() { const w = this.L.shelf.w / SHELF, h = this.L.shelf.h, px = Math.min(w, h); this.shelf.querySelectorAll('.tm-spot').forEach((n, i) => Object.assign(n.style, { visibility: this.shelf.querySelectorAll('.tm-stands')[i] ? 'hidden' : '', left: (i + .5) * w - px * .3 + 'px', width: px * .6 + 'px', height: px * .6 + 'px' })); this.shelf.querySelectorAll('.tm-stands').forEach(b => { Object.assign(b.style, { left: (b.spot + .5) * w - px / 2 + 'px', width: px + 'px', height: px + 'px' }); this.paintToy(b.firstChild, b.toy, px, false); }); }
  paintToy(c, t, px, size = true) { if (t.is) paintTwin(c, t, { px, size }); else printMarks(c, fitted(t.marks), { width: px, height: px }); }

  // ------------------------------------------------------------------ somebody comes
  async next() {
    if (!this.alive) return; const up = nextUp(this.s); this.hideCards(); this.shown = null; this.showTwin();
    if (up.kind === 'parade') { await this.parade(); return this.next(); }
    if (up.kind === 'demo') { this.comeIn(up.who, { demo: true }); this.setPhase('watch'); await this.wait(900); if (this.alive) await this.show(); }
    else if (up.kind === 'pick') { this.comeIn(up.who); await this.pick(up.plan); }
    else { this.comeIn(up.who, { wish: up.wish }); this.yours(); }
  }
  comeIn(who, { wish = [], demo = false } = {}) {
    this.who = who; this.wish = wish; for (const src of [payArt(who), paidArt(who), happyArt(who)]) new Image().src = src;
    this.held.classList.toggle('has-ball', demo); this.held.classList.remove('has-gift'); this.pose('ask'); this.friend.classList.add('is-here'); if (demo) this.held.classList.add('is-here'); this.setWish(wish);
  }
  pose(p) { const w = this.who, src = { ask: askArt, happy: happyArt, pay: payArt, paid: paidArt }[p](w); this.friendPic.src = src; this.friendPic.classList.toggle('is-flip', p === 'ask'); this.friendPic.style.height = (GUESTS[w].small ? 80 : 100) + '%'; }
  goOut() { this.friend.classList.remove('is-here'); this.held.classList.remove('is-here'); this.setWish([]); }
  setWish(list) { this.wants = [...list]; this.bubble.replaceChildren(...this.wants.map(([t, v]) => { const c = el('tm-sign', 'canvas'); c.dataset.t = t; c.dataset.v = v; return c; })); this.wishEl.classList.toggle('is-on', this.wants.length > 0); this.paintWish(); }
  addWish(pair) { this.setWish([...this.wants, pair]); this.hop(this.bubble.lastChild); this.play('shop_pop'); }
  paintWish() { if (!this.L) return; const px = Math.round(this.L.wish.w * .72); this.bubble.querySelectorAll('.tm-sign').forEach(c => { c.style.width = c.style.height = px + 'px'; paintSign(c, c.dataset.t, c.dataset.v, px); }); }
  laugh() { const w = this.who; this.play(w === 'chellar' ? 'purr' : w === 'ishan' ? 'baby_laugh' : laughFor(w)); }
  /** She touches whoever is waiting, or what they want: they say it again. */
  askAgain() {
    if (!this.friend.classList.contains('is-here')) return; if (this.phase === 'pay') { void this.takeCoin(); return; } this.laugh(); this.hop(this.friendPic, 'hop'); [...this.bubble.children].forEach(c => this.hop(c)); if (this.held.classList.contains('has-ball')) this.hop(this.ball);
    if (this.phase === 'yours') void this.say(wishLine(this.wish)); else if (this.phase === 'ask') void this.say('toy_ask_' + this.trait); else if (this.phase === 'pick' && !this.busy) void this.clueAgain();
  }
  /** Bear puts his ball on the glass, so she sees what the glass is for. */
  async show() {
    const a = mid(this.L.held), g = mid(this.L.glass), t = this.ball, over = `translate(${g.x - a.x}px,${g.y - a.y}px)`; void this.say('toy_copy'); this.play('market_pick');
    await this.move(t, [{ transform: 'none' }, { transform: `translate(${(g.x - a.x) * .5}px,${(g.y - a.y) * .5 - this.H * .1}px) scale(1.15)`, offset: .5 }, { transform: over }], 900, { fill: 'forwards' }); if (!this.alive) return;
    void this.scan({ demo: true, who: DEMO.who, ask: DEMO.ask }); await this.wait(560); await this.move(t, [{ transform: over }, { transform: 'none' }], 520); t.getAnimations?.().forEach(x => x.cancel());
  }
  /** How far we step back to show the iPad itself, and where its glass is then. */
  get back() { const tall = this.L.tall, k = tall ? .6 : .52, y = tall ? this.H * .03 : 0, g = mid(this.L.glass); return { k, y, x0: this.W / 2 + (g.x - this.W / 2) * k, y0: this.H / 2 + y + (g.y - this.H / 2) * k }; }
  /** Her arm, from her side of the iPad, and in the hand a toy like the one they want. */
  placeArm() {
    if (!this.L || !this.arm) return; const b = this.back, a = Math.max(this.L.glass.w * b.k * 1.9, (this.H - b.y0) * .79), it = inHand(this.wish || []); Object.assign(this.arm.style, { width: a + 'px', height: a * ARM.tall + 'px', left: b.x0 - a * ARM.x + 'px', top: b.y0 - a * ARM.tall * ARM.y + 'px' });
    this.world.style.setProperty('--back', `translateY(${b.y}px) scale(${b.k})`); [...this.floorEl.children].forEach((i, k) => { const [x, y] = REAL[k][this.L.tall ? 4 : 3]; i.style.left = x + '%'; i.style.top = y + '%'; i.style.visibility = it?.toy === i.name ? 'hidden' : ''; });
    // The same hand again, small, in the window: that is where it goes.
    const h = this.L.glass.w * 1.12; Object.assign(this.here.style, { width: h + 'px', height: h * ARM.tall + 'px', left: this.L.glass.w / 2 - h * ARM.x + 'px', top: this.L.glass.w * .5 - h * ARM.tall * ARM.y + 'px' });
    this.giveToy(this.arm, this.armToy, this.armReal, a, it); this.giveToy(this.here, this.hereToy, this.hereReal, h, it);
  }
  giveToy(arm, painted, real, a, it) {
    arm.classList.toggle('has-teddy', !it); arm.classList.toggle('has-real', !!it?.toy); if (!it) return;
    const q = a * (it.little ? .4 : it.toy ? .56 : .68), n = it.toy ? real : painted; Object.assign(n.style, { width: q + 'px', height: q + 'px', left: a * ARM.x - q / 2 + 'px', top: a * ARM.tall * (it.little ? .235 : .21) - q / 2 + 'px' }); if (it.toy) real.src = `${ART}toy-${it.toy}.webp`; else paintTwin(painted, { is: it.is }, { px: q, size: false });
  }
  /** We step back: there is the iPad on the blanket with real toys round it. A hand takes one and
   * presses it on the glass, BEEP. Then we are back at the machine, and it is her turn. */
  async showHow() {
    const run = this.showing = {}, on = () => this.alive && this.showing === run; this.placeArm(); this.root.classList.add('is-back'); if (!await this.wait(750) || !on()) return;
    const away = `translateY(${this.H * 1.1}px)`, there = 'translateY(0)', press = 'translateY(0) scale(.95)'; this.arm.classList.add('is-out'); this.play('whoosh');
    if (calm()) { await new Promise(ok => { const t = setTimeout(ok, 2400); this.timers.add(t); }); if (!on()) return; }
    else {
      await this.move(this.arm, [{ transform: away }, { transform: `translateY(${this.H * .05}px)`, offset: .75 }, { transform: press }], 950); if (!on()) return; this.beep();
      await this.move(this.arm, [{ transform: press }, { transform: there, offset: .15 }, { transform: there, offset: .7 }, { transform: away }], 1900); if (!on()) return;
    }
    this.endShow(); await this.wait(500);
  }
  endShow() { if (!this.showing) return; this.showing = null; this.root.classList.remove('is-back'); this.arm.classList.remove('is-out'); this.arm.getAnimations?.().forEach(a => a.cancel()); }
  /** Her turn. */
  async yours() {
    this.placeArm(); this.setPhase('yours'); const now = this.turn = {}, still = () => this.turn === now && this.phase === 'yours'; const line = this.told(wishLine(this.wish), 600, 4000); if (this.s.mine < 3) await this.showHow(); await line;
    if (this.wish.length && this.s.mine < 3 && still()) void this.say('toy_press');
  }
  touched() {
    const now = performance.now(); if (now - this.lastBeep < 700) return; this.lastBeep = now;
    if (this.phase === 'yours') void this.scan({ who: this.who, wish: this.wish, ask: asksFor(this.s.mine, this.wish) }); else if (this.phase === 'pay') void this.takeCoin(); else if (this.phase !== 'scan') { this.play('tap'); this.hop(this.machine); }
  }
  async scan(what) {
    this.endShow(); this.setPhase('scan'); startToy(this.s, what); this.save(); this.beep(); [...this.bubble.children].forEach(c => this.hop(c));
    await this.wait(620); if (!this.alive) return; this.showTwin(true); this.play('shop_pop'); await this.wait(480); if (this.alive) this.ask();
  }
  resume() { const n = this.s.now; this.comeIn(n.who, { wish: n.wish, demo: n.demo }); this.showTwin(); if (n.step >= n.ask.length) this.face(); else this.ask(); }
  showTwin(pop = false) { const t = this.shown || this.s?.now; this.twin.classList.toggle('is-on', !!t); if (t && this.L) paintTwin(this.twin, { is: t.is, marks: t.marks || [] }, { px: this.L.glass.w * .9, size: false }); if (pop) this.hop(this.twin); }

  // ------------------------------------------------------------------ what is it like?
  ask() {
    const n = this.s.now, trait = this.trait = n.ask[n.step]; this.setPhase('ask'); this.no = new Set(); this.cards.replaceChildren(); this.cards.dataset.trait = trait;
    this.choices = choicesFor(trait).map(v => { const b = el('tm-card', 'button'); b.type = 'button'; b.value = v; b.setAttribute('aria-label', v); if (trait === 'color') { b.classList.add('is-pot'); b.style.setProperty('--c', COLORS[v]); } else b.append(el('', 'canvas')); onPress(b, () => void this.choose(v, b)); this.cards.append(b); return b; });
    this.placeCards(); this.play('unwrap'); void this.say('toy_ask_' + trait);
  }
  placeCards() { if (!this.choices?.length || !this.L) return; const n = this.s.now, S = cardSpots(this.L.cards, this.choices.length, this.L.tall); this.choices.forEach((b, i) => { put(b, S[i]); const c = b.firstChild; if (c && n) paintTwin(c, { is: { ...n.is, [this.trait]: b.value } }, { px: S[i].w * .9, eyes: false, size: false }); }); }
  hideCards() { this.cards.replaceChildren(); this.choices = null; }
  async choose(v, b) {
    const n = this.s.now; if (this.phase !== 'ask' || this.busy || !n || this.no.has(v)) return; const trait = this.trait; this.busy++;
    try {
      if (!isRight(n.demo, trait, v)) {
        // Bear's ball is there to look at: the twin tries it on, and everybody can see it is not the same.
        this.no.add(v); this.shown = { is: { ...n.is, [trait]: v } }; this.showTwin(true); this.play('market_mixup'); this.hop(this.friendPic, 'shake'); this.hop(this.ball); b.classList.add('is-no'); void this.say('toy_look'); await this.wait(1300); if (!this.alive) return; this.shown = null; this.showTwin(); return;
      }
      n.is[trait] = v; n.step++; this.save(); this.showTwin(true); this.play(trait === 'color' ? 'brush_dab' : 'shop_plop'); b.classList.add('is-yes'); this.hop(this.friendPic, 'hop');
      if (v === 'none') await this.wait(850); else await this.told('toy_is_' + v, 850, 1700); if (!this.alive) return; this.hideCards(); if (n.step >= n.ask.length) this.face(); else this.ask();
    } finally { this.busy--; }
  }

  // ------------------------------------------------------------------ its face is hers
  face() {
    const n = this.s.now; this.setPhase('face'); this.hideCards(); const sheet = this.sheet = el('tm-sheet'), page = el('tm-page'), body = el('tm-page-toy', 'canvas'), ink = el('tm-page-ink', 'canvas'), pots = el('tm-pots'), undo = el('tm-undo', 'button'), done = el('tm-done', 'button');
    undo.type = done.type = 'button'; undo.setAttribute('aria-label', 'Undo'); done.setAttribute('aria-label', 'Finished'); undo.innerHTML = iconSVG('undo'); done.innerHTML = iconSVG('check') || iconSVG('next'); page.append(body, ink); sheet.append(page, pots, undo, done); this.root.append(sheet);
    this.fitSheet = () => { const r = this.L.sheet; put(page, r); paintTwin(body, { is: n.is }, { px: r.w, eyes: false, size: false }); if (this.s.toys.length < 3 && !n.marks.length && !this.paper?.marks.length) faceGuide(body); }; this.fitSheet();
    const paper = this.paper = new Paper(ink, { marks: n.marks, color: INKS[0], width: 24, onChange: m => { if (m.length && !n.marks.length) { n.marks = m; this.fitSheet(); } n.marks = m; this.save(); undo.disabled = !m.length; done.classList.toggle('is-ready', m.length > 0); } });
    const inks = INKS.map(c => { const b = el('tm-pot', 'button'); b.type = 'button'; b.setAttribute('aria-label', 'color'); b.style.setProperty('--c', c); onPress(b, () => { paper.color = c; inks.forEach(o => o.classList.toggle('is-on', o === b)); this.play('tap'); }); return b; }); pots.append(...inks); inks[0].classList.add('is-on');
    undo.disabled = !n.marks.length; done.classList.toggle('is-ready', n.marks.length > 0); onPress(undo, () => paper.undo()); onPress(done, () => { if (this.phase === 'face' && !paper.live) void this.wake(); }); void this.say('toy_face');
    // The first few times a hand shows at once what kind of drawing is meant.
    if (this.s.toys.length < 3 && !n.marks.length) void this.wait(1300).then(() => { if (this.phase === 'face' && !paper.live && !paper.marks.length) this.showFace(); });
  }
  showFace() { const r = this.L.sheet, p = (x, y) => ({ x: r.x + r.w * x, y: r.y + r.h * y }); this.hand.show(p(.4, .5), p(.45, .57), p(.55, .57), p(.6, .5)); }
  /** It is hers from here, whatever is still dancing. Then out it comes, and does what it can do. */
  async wake() {
    const n = this.s.now; n.marks = this.paper.marks; this.paper.destroy(); this.paper = this.fitSheet = null; const toy = finishToy(this.s); this.save(); this.setPhase('alive'); const sheet = this.sheet; this.sheet = null; sheet.classList.add('is-going'); void this.wait(300).then(() => sheet.remove());
    this.shown = toy; this.showTwin(); await this.wait(260); if (!this.alive) return; this.play('sparkle'); void this.say('toy_alive'); this.held.classList.remove('has-ball'); this.pose('happy');
    const one = await this.comeOut(toy); if (!this.alive) return; await this.trick(one, toy.is, this.floor, this.T); if (this.alive) await this.pay(toy);
  }
  /** Its place on the rug, beside where the paper comes out. Also after the iPad has been turned. */
  placeLive() {
    const one = this.live; if (!one) return; const px = one.px = Math.min(this.L.glass.w * .96, this.H * .34); one.style.width = one.style.height = px + 'px'; paintTwin(one, one.toy, { px });
    this.floor = { x: Math.max(px * .5, this.L.slot.x - px * .4), y: this.H * RUG - px * .3 }; this.T = (p, more = '') => `translate(${p.x - px / 2}px,${p.y - px / 2}px) ${more}`; one.style.transform = this.T(this.floor);
  }
  /** Out of the window and down on the rug. */
  async comeOut(toy) {
    const one = this.live = el('tm-live', 'canvas'); one.toy = toy; this.air.append(one); this.placeLive(); this.shown = null; this.showTwin(); const g = mid(this.L.glass), { floor, T } = this;
    await this.move(one, [{ transform: T(g, 'scale(.75)') }, { transform: T({ x: (g.x + floor.x) / 2, y: g.y - this.H * .1 }, 'scale(1.1)'), offset: .45 }, { transform: T(floor, 'scale(1.12,.8)'), offset: .85 }, { transform: T(floor) }], 720); this.play('shop_hop');
    this.shelf.querySelectorAll('.tm-stands canvas').forEach((c, i) => void this.wait(i * 90).then(() => this.hop(c, 'hop'))); this.hop(this.friendPic, 'hop'); return one;
  }
  /** Wheels drive, wings fly, feet stamp, a ball rolls, a box tumbles. Soft ones squash as they land. */
  async trick(n, is, f, T) {
    const W = this.W, soft = is.feel === 'soft' ? 'scale(1.2,.72)' : 'scale(1.05,.94)';
    if (is.on === 'wheels') { this.play('shop_roll'); await this.move(n, [{ transform: T(f) }, { transform: T({ x: f.x - 40, y: f.y }, 'rotate(-4deg)'), offset: .12 }, { transform: T({ x: W * 1.25, y: f.y }, 'rotate(3deg)'), offset: .5 }, { transform: T({ x: -W * .25, y: f.y }), offset: .501 }, { transform: T({ x: f.x + 30, y: f.y }, 'rotate(5deg)'), offset: .92 }, { transform: T(f) }], 1900); }
    else if (is.on === 'wings') { this.play('whoosh'); const c = { x: W * .45, y: this.H * .42 }; await this.move(n, [{ transform: T(f) }, ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI / 2 + (i / 8) * Math.PI * 2; return { transform: T({ x: c.x + Math.cos(a) * W * .3, y: c.y + Math.sin(a) * this.H * .24 }, `rotate(${i % 2 ? 9 : -9}deg)`), offset: .12 + i * .095 }; }), { transform: T(f, soft), offset: .95 }, { transform: T(f) }], 2300); }
    else if (is.on === 'feet') { for (let i = 0; i < 4 && this.alive; i++) { const x = f.x + (i % 2 ? 0 : (i ? -1 : 1) * W * .08); await this.move(n, [{ transform: T(i % 2 ? { x: f.x + (i > 2 ? -1 : 1) * W * .08, y: f.y } : f) }, { transform: T({ x: (x + f.x) / 2, y: f.y - this.H * .09 }, `rotate(${i % 2 ? -10 : 10}deg)`), offset: .5 }, { transform: T({ x, y: f.y }, soft), offset: .88 }, { transform: T({ x, y: f.y }) }], 430); this.play(i % 2 ? 'mandir_dandiya' : 'tap'); } }
    else if (is.shape === 'box') { for (let i = 0; i < 4 && this.alive; i++) { const x = i < 2 ? i : 4 - i, y = i < 2 ? i + 1 : 3 - i, d = W * .11; await this.move(n, [{ transform: T({ x: f.x + x * d, y: f.y }) }, { transform: T({ x: f.x + (x + y) / 2 * d, y: f.y - 34 }, `rotate(${i < 2 ? 45 : -45}deg)`), offset: .55 }, { transform: T({ x: f.x + y * d, y: f.y }, `rotate(${i < 2 ? 90 : -90}deg)`) }], 380, { easing: 'ease-in' }); this.play('shop_thunk'); } }
    else { this.play('boing'); const d = W * .2; await this.move(n, [{ transform: T(f, 'rotate(0deg)') }, { transform: T({ x: f.x + d, y: f.y }, 'rotate(360deg)'), offset: .32 }, { transform: T({ x: f.x - d * .6, y: f.y }, 'rotate(-200deg)'), offset: .72 }, { transform: T(f, 'rotate(0deg)'), offset: .9 }, { transform: T(f, soft), offset: .95 }, { transform: T(f) }], 1800); }
  }

  // ------------------------------------------------------------------ the till
  /** Their coin, held out. One touch and it is in. */
  async pay(toy) {
    this.sale = toy; this.pose('pay'); this.setWish([]); await Promise.race([this.friendPic.decode?.().catch(() => {}), this.wait(1500)]); if (!this.alive) return; this.setPhase('pay'); this.placeCoin(); this.play('shop_coin'); void this.say('mkt_pay');
  }
  placeCoin() {
    if (this.phase !== 'pay' || !this.friendPic.naturalWidth) return; const F = this.L.friend, h = F.h * (GUESTS[this.who].small ? .8 : 1), w = h * this.friendPic.naturalWidth / this.friendPic.naturalHeight, [x, y] = COIN_IN_HAND[this.who], d = Math.max(92, Math.min(this.W, this.H) * .14);
    put(this.coin, { x: F.x + F.w / 2 - w / 2 + w * x - d * .62, y: F.y + F.h - h + h * y - d / 2, w: d, h: d });
  }
  async takeCoin() {
    if (this.phase !== 'pay') return; this.setPhase('sold'); this.pose('paid'); const toy = this.sale, c = this.at(this.coin), s = mid(this.L.slot), coin = pic(shopArt('coin1'), 'tm-fly'), k = p => `translate(${p.x - c.w / 2}px,${p.y - c.w / 2}px)`; coin.style.width = c.w + 'px'; this.air.append(coin); this.play('market_pick');
    await this.move(coin, [{ transform: k(c) }, { transform: k({ x: (c.x + s.x) / 2, y: Math.min(c.y, s.y) - this.H * .13 }) + ' rotate(200deg) scale(1.1)', offset: .5 }, { transform: k({ x: s.x, y: s.y - 6 }) + ' rotate(360deg) scale(.62,.5)', offset: .9 }, { transform: k({ x: s.x, y: s.y + 6 }) + ' rotate(360deg) scale(.6,.02)' }], 620); coin.remove(); if (!this.alive) return;
    this.play('market_pay'); this.lamp(true); this.hop(this.machine); await this.receipt(toy); this.lamp(false); if (!this.alive) return; await this.takeHome(toy);
  }
  /** Tick, tick, tick: what was sold, and one coin. */
  async receipt(toy) {
    const w = this.L.slot.w * .76, p = el('tm-receipt'), c = el('', 'canvas'); p.append(c, pic(shopArt('coin1'))); p.style.width = w + 'px'; p.style.height = w * 1.3 + 'px'; paintTwin(c, toy, { px: w * .84, size: false }); this.paper1.replaceChildren(p); const up = k => `translateY(${-100 + k * 100}%)`; p.style.transform = up(1);
    for (let i = 0; i < 3 && this.alive; i++) { this.play('ink_step'); await this.move(p, [{ transform: up(i / 3) }, { transform: up((i + 1) / 3) }], 170, { easing: 'ease-out' }); await this.wait(80); } if (!this.alive) return; await this.wait(300);
    const a = this.at(p), f = mid(this.L.friend); this.air.append(p); Object.assign(p.style, { position: 'absolute', left: a.x - a.w / 2 + 'px', top: a.y - a.h / 2 + 'px', transform: 'none' }); this.play('sheet_swish'); await this.move(p, [{ transform: 'none' }, { transform: `translate(${(f.x - a.x) * .5}px,${(f.y - a.y) * .5 - 50}px) rotate(14deg) scale(.8)`, offset: .5 }, { transform: `translate(${f.x - a.x}px,${f.y - a.y}px) rotate(-8deg) scale(.3)` }], 460); p.remove();
  }
  /** The machine makes one more: that one goes home with whoever paid, and the first is hers. */
  async takeHome(toy) {
    const one = this.live, px = one.px, T = this.T, f = this.floor, h = mid(this.L.held), g = mid(this.L.glass), two = el('tm-live', 'canvas'); this.pose('happy'); this.shown = toy; this.showTwin(true); this.play('shop_pop'); await this.wait(380); if (!this.alive) return;
    this.shown = null; this.showTwin(); two.style.width = two.style.height = px + 'px'; paintTwin(two, toy, { px }); this.air.append(two); this.play('whoosh'); this.hop(one, 'hop');
    await this.move(two, [{ transform: T(g, 'scale(.85)') }, { transform: T({ x: (g.x + h.x) / 2, y: Math.min(g.y, h.y) - this.H * .08 }, 'scale(.9)'), offset: .5 }, { transform: T(h, `scale(${this.L.held.w / px})`) }], 560); two.remove(); if (!this.alive) return;
    paintTwin(this.gift, toy, { px: this.L.held.w }); this.held.classList.add('is-here', 'has-gift'); this.hop(this.friendPic, 'hop'); this.hop(this.gift, 'hop'); this.laugh(); await this.wait(480); if (!this.alive) return;
    this.goOut(); this.fillShelf(toy.id); const seat = [...this.shelf.querySelectorAll('.tm-stands')].find(b => b.toy.id === toy.id), to = seat ? this.at(seat) : { x: this.W * .5, y: -px, w: px }; this.play('whoosh');
    await this.move(one, [{ transform: T(f) }, { transform: T({ x: (f.x + to.x) / 2, y: Math.min(f.y, to.y) - 40 }, 'scale(.8) rotate(200deg)'), offset: .5 }, { transform: T(to, `scale(${to.w / px}) rotate(360deg)`) }], 720); one.remove(); this.live = null; if (!this.alive) return; if (seat) { seat.style.visibility = ''; this.play('place'); this.hop(seat.firstChild, 'hop'); } await this.wait(200); void this.next();
  }

  // ------------------------------------------------------------------ one she has made already
  async pick(plan) {
    this.plan = plan; this.clues = 0; this.misses = 0; this.out = new Set(); this.setPhase('pick'); this.fillShelf(); this.play('shop_slot');
    this.standing = plan.row.map(id => { const t = this.s.toys.find(x => x.id === id), b = el('tm-suspect', 'button'), c = el('', 'canvas'); b.type = 'button'; b.setAttribute('aria-label', 'This one?'); b.toy = t; b.append(c); this.carry(b); this.row.append(b); return b; }); this.placeRow(); this.standing.forEach((b, i) => { b.style.opacity = '0'; void this.wait(140 * i).then(() => { b.style.opacity = ''; this.play('shop_pop'); this.hop(b.firstChild, 'hop'); }); });
    this.busy++; await this.told('toy_which', 900, 3000); this.busy--; if (this.alive) await this.tell(plan);
  }
  placeRow() { if (!this.standing || !this.L) return; const S = cardSpots(this.L.row, this.standing.length, false); this.standing.forEach((b, i) => { put(b, S[i]); this.paintToy(b.firstChild, b.toy, S[i].w); }); }
  /** What it is like, one thing after the other, seen and said. */
  async tell(run) { while (this.alive && this.plan === run && this.clues < run.clues.length) { const c = run.clues[this.clues++]; this.addWish(c); await this.told('toy_is_' + c[1], 1000, 2200); } }
  async clueAgain() { const run = this.plan, all = run.clues.slice(0, this.clues); for (const [i, c] of all.entries()) { if (!this.alive || this.plan !== run) return; this.hop(this.bubble.children[i]); await this.told('toy_is_' + c[1], 700, 2200); } }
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
      const a = this.at(b), g = mid(this.L.glass), k = this.L.glass.w * .8 / a.w, go = `translate(${g.x - a.x}px,${g.y - a.y}px) scale(${k})`; b.classList.add('is-going');
      await this.move(b, [{ transform: `translate(${d.x}px,${d.y}px)` }, { transform: go }], 380, { fill: 'forwards' }); if (!this.alive) return; this.beep();
      if (b.toy.id === plan.wants) { await this.wait(300); if (this.alive) void this.found(b); return; }
      // Not this one. The sign it does not match shivers, and it sits the rest out where she can see it.
      this.misses++; this.out.add(b.toy.id); const wrong = plan.clues.findIndex(([t, v]) => b.toy.is[t] !== v); while (this.clues <= wrong) this.addWish(plan.clues[this.clues++]);
      const sign = this.bubble.children[wrong]; await this.wait(260); this.play('market_mixup'); this.hop(b.firstChild, 'shake'); this.hop(this.friendPic, 'shake'); this.hop(sign, 'shake'); sign?.classList.add('is-why'); await this.told('toy_not', 1000, 2000); if (!this.alive) return;
      await this.move(b, [{ transform: go }, { transform: 'none' }], 380); b.getAnimations?.().forEach(x => x.cancel()); b.classList.remove('is-going'); b.classList.add('is-no'); void this.say('toy_is_' + plan.clues[wrong][1]); void this.wait(1500).then(() => this.bubble.querySelectorAll('.is-why').forEach(n => n.classList.remove('is-why')));
    } finally { this.busy--; }
  }
  async found(b) {
    const toy = b.toy; Object.assign(this.s, { picking: afterPick(this.s.picking, this.misses), since: 0, lastPick: toy.id, served: this.s.served + 1 }); this.save(); this.setPhase('found'); void this.say('toy_found'); this.pose('happy'); this.shown = toy; this.showTwin(true); b.style.visibility = 'hidden'; this.standing.forEach(o => { if (o !== b) this.hop(o.firstChild, 'hop'); }); await this.wait(900); if (!this.alive) return;
    this.standing = null; this.row.classList.add('is-going'); void this.wait(300).then(() => { this.row.replaceChildren(); this.row.classList.remove('is-going'); }); this.plan = null; this.fillShelf(toy.id); const one = await this.comeOut(toy); if (!this.alive) return; await this.trick(one, toy.is, this.floor, this.T); if (this.alive) await this.pay(toy);
  }

  // ------------------------------------------------------------------ a full shelf
  /** All of them walk past, the ones she drew on the old till as well. Touch one and it jumps. */
  async parade() {
    this.setPhase('parade'); this.goOut(); const seats = [...this.shelf.querySelectorAll('.tm-stands')]; this.s.row = 0; this.save(); void this.say('toy_parade'); this.play('mandir_trumpet'); this.machine.classList.add('is-lit');
    seats.forEach((b, i) => void this.wait(i * 130).then(() => { this.play('shop_hop'); void this.move(b, [{ transform: 'none' }, { transform: `translateY(-${this.L.shelf.h * .5}px)`, offset: .3 }, { transform: `translateY(${this.H}px) rotate(180deg)` }], 700, { fill: 'forwards' }); })); await this.wait(900); if (!this.alive) return; this.fillShelf();
    const all = [...this.s.toys.slice(-7).reverse(), ...this.s.drawn.slice(-2)], px = Math.min(this.H * .25, this.W * .27), step = px * .86, line = el('tm-parade'), long = step * all.length; this.air.append(line); Object.assign(line.style, { width: long + 'px', height: px + 'px', top: this.H * .93 - px + 'px' });
    all.forEach((t, i) => { const b = el('tm-walker', 'button'), c = el('', 'canvas'); b.type = 'button'; b.setAttribute('aria-label', 'A toy'); Object.assign(b.style, { right: i * step + 'px', width: px + 'px', height: px + 'px', animationDelay: -(i % 2) * .42 + 's' }); b.append(c); this.paintToy(c, t, px); onPress(b, () => { this.play('giggle'); this.hop(c, 'hop'); }); line.append(b); });
    let on = true; void (async () => { for (let k = 0; on && this.alive; k++) { this.play(k % 2 ? 'mandir_dandiya' : 'mandir_dhol'); this.hop(this.machine); await this.wait(420); } })();
    if (calm()) await new Promise(ok => { const t = setTimeout(ok, 2600); this.timers.add(t); }); else await this.move(line, [{ transform: `translateX(${-long}px)` }, { transform: `translateX(${this.W}px)` }], (this.W + long) / this.W * 3400, { easing: 'linear' });
    on = false; line.remove(); this.machine.classList.remove('is-lit'); await this.wait(300);
  }

  // ------------------------------------------------------------------ if nothing happens
  get occupied() { return !this.alive || document.hidden || !!document.querySelector('.play-entry-cover, [role="dialog"], dialog[open]') || this.busy > 0 || !!this.paper?.live || !!this.showing || this.hand.out || !['yours', 'ask', 'face', 'pick', 'pay'].includes(this.phase) || speech.isSpeaking(); }
  /** First the thing itself, or the line again. After that the hand does it. She may be away fetching a toy: the arm goes on by itself. */
  hint() {
    const n = this.s.now, again = this.patience.shown, spoken = !this.patience.hushed;
    if (this.phase === 'yours') { if (again % 2) { if (spoken) void this.say('toy_press'); this.hop(this.machine); this.root.classList.add('is-hand'); this.hand.show(mid(this.L.glass)); void this.wait(3100).then(() => this.root.classList.remove('is-hand')); } else { if (spoken) void this.say(wishLine(this.wish)); void this.showHow(); } }
    else if (this.phase === 'pay') { if (spoken) void this.say('mkt_pay'); this.hand.show(this.at(this.coin), mid(this.L.slot)); }
    else if (this.phase === 'ask') { const right = n.demo ? this.choices.find(b => isRight(true, this.trait, b.value)) : null; if (again === 1) { void this.say('toy_ask_' + this.trait); this.hop(n.demo ? this.ball : this.twin); this.choices.forEach((b, i) => void this.wait(i * 70).then(() => this.hop(b))); } else this.hand.show(this.at(right || this.choices[again % this.choices.length])); }
    else if (this.phase === 'face') { if (n.marks.length) { const d = this.sheet.querySelector('.tm-done'); this.hop(d); if (again > 1) this.hand.show(this.at(d)); } else { if (again === 2) void this.say('toy_face'); this.showFace(); } }
    else if (this.phase === 'pick') { if (again === 1) void this.clueAgain(); else if (again === 2) this.standing.filter(b => !this.out.has(b.toy.id)).forEach((b, i) => void this.wait(i * 120).then(() => this.hop(b.firstChild, 'hop'))); else this.hand.show(this.at(this.standing.find(b => b.toy.id === this.plan.wants)), mid(this.L.glass)); }
  }
  async leave() { if (this.s) await saveTill(this.s); }
  destroy() { this.alive = false; clearInterval(this.idle); this.showing = null; this.hand?.destroy(); for (const t of this.timers) clearTimeout(t); this.observer?.disconnect(); this.paper?.destroy(); this.home?.destroy?.(); this.mute?.destroy?.(); speech.cancel?.(); this.root?.remove(); }
}

let game = null;
export const toyTill = {
  id: 'toy-till',
  async mount(host) { host.classList.add('tm-host'); game = new ToyMachine(host); await game.start(); },
  unmount() { game?.destroy(); game = null; },
  async beforeLeave() { await game?.leave(); return true; },
  async beforeBreak() { await game?.leave(); return true; },
  busy() { return !!game?.paper?.live; },
  get _till() { return game; },
};
export default toyTill;
