// Doctor Rayna's clinic (route `clinic`). Look inside, find what is wrong, choose what helps,
// and see it work.
//
//   come   somebody walks in and it shows: they shiver, sneeze, or hold their tummy
//   look   Wherever she holds her looking glass she sees inside them, and
//          everybody has something in there. Held over what is wrong, that is found.
//   listen She can also pick up her stethoscope and tap along with this friend's heartbeat.
//   help   the glass stays on it. A few things to help with come out. The wrong one does something
//          silly and the reason is still there to see. The right one can be watched working.
//   rub    a swallowed bell is the only one that wants her hand all the way.
//   well   they jump up, and three pictures say it again: this was wrong, this helped, better.
//
// Who has what, what is offered and how it grows with her: plan.js. The kitten: claws.js.
import router, { homeButton, muteButton } from '../../world/router.js';
import { paintArrow } from '../../world/way-back.js';
import { prefersReducedMotion } from '../../world/scene.js';
import { speck } from '../../world/canvas-care.js';
import db from '../../state/db.js';
import sfx from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import { pictureOf } from '../entry.js';
import { carry } from '../carry.js';
import { note } from '../notes.js';
import { Patience } from '../patience.js';
import { CAUSES, ASKS, FRIENDS, ALWAYS, PER_VISIT, toolArt, drawings, planVisit, lineUp, choicesFor, helps, sharpen, restoredClinic } from './plan.js';
import { KittenRoom } from '../kitten/room.js';
import { clinicPrint, paintedPaw } from './claws.js';
import { Listening } from './rhythm.js';
import { hang, openWall } from './wall.js';

export const CLINIC_SAVE = 'next:clinic:v1';
const ART = 'assets/art/final/', DOC = ART + 'doctor/', HERE = ART + 'next/clinic/';
const NAMES = { blanket: 'A warm blanket', tissue: 'A tissue', snack: 'A mango', bandage: 'A bandage', hand: 'My hand' };
const make = (tag, cls) => { const el = document.createElement(tag); if (cls) el.className = cls; return el; };
const press = (cls, label) => { const b = make('button', cls); b.type = 'button'; b.setAttribute('aria-label', label); return b; };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = k => 1 - (1 - clamp(k)) ** 3;
/** Where the hole of the painted glass is, in shares of its width, and how much of it she sees through. */
const RING = { x: .4218, y: .4455, r: .335 }, ZOOM = 1.3, TAU = Math.PI * 2;
const RUB = 900, PAT = 150, DWELL = 260; // how far she rubs, what one pat is worth, how long she holds the glass on it
const pics = new Map();
const image = src => { if (!src) return null; if (!pics.has(src)) { const img = new Image(); img.src = src; pics.set(src, img); } return pics.get(src); };
const ready = img => img?.complete && img.naturalWidth > 0;
let clinic = null;

class Clinic {
  constructor(host) { this.host = host; this.alive = true; this.timers = new Set(); this.token = 0; this.told = new Map(); this.patience = new Patience(4600, 6000); }
  schedule(job) {
    job.end = performance.now() + job.ms;
    job.id = setTimeout(() => {
      this.timers.delete(job);
      if (this.alive) job.fn();
    }, job.ms);
  }
  later(fn, ms) {
    const job = { fn, ms };
    this.timers.add(job);
    this.schedule(job);
    return job;
  }
  /** The same, but only while the same person is on the bench. */
  soon(fn, ms) { const mine = this.token; return this.later(() => { if (this.token === mine) fn(); }, ms); }
  move(el, frames, opts) { return prefersReducedMotion() ? null : el?.animate?.(frames, opts); }
  keep() {
    this.saving = db.put('kv', CLINIC_SAVE, restoredClinic(this.save), this.version).catch(e => {
      console.info('[clinic] unable to save visit', e?.name);
      return false;
    });
    return this.saving;
  }
  /** One calm voice: any one line twice in a visit, never over another. */
  say(key) { const n = this.told.get(key) || 0; if (!key || n >= 2 || speech.isSpeaking?.()) return; this.told.set(key, n + 1); void speech.say(key); }

  async start() {
    if (!document.getElementById('next-clinic-styles')) document.head.append(Object.assign(document.createElement('link'), { id: 'next-clinic-styles', rel: 'stylesheet', href: new URL('../../../css/next/clinic.css', import.meta.url).href }));
    this.version = db.rowVersion('kv', CLINIC_SAVE);
    this.save = restoredClinic(await db.getStrict('kv', CLINIC_SAVE));
    if (!this.alive) return;
    lineUp(this.save);
    const root = this.root = make('main', 'next-clinic');
    this.rayna = press('cl-rayna', 'Doctor Rayna'); this.raynaPic = pictureOf(DOC + 'rayna-welcome.webp'); this.rayna.append(this.raynaPic); this.rayna.addEventListener('click', () => { sfx.play('pop'); this.hop(this.rayna); this.patience.fumble(); });
    this.queue = make('div', 'cl-queue'); this.queue.setAttribute('role', 'img'); this.queue.setAttribute('aria-label', 'Who is waiting');
    this.frame = press('cl-frame', 'Open the thank-you wall');
    carry(this.frame, { tap: () => this.showWall(), drop: () => this.showWall() });
    this.bench = make('div', 'cl-bench'); this.tray = make('div', 'cl-tray');
    this.glass = press('cl-glass', 'My looking glass'); this.lens = make('canvas', 'cl-see'); this.glass.append(pictureOf(HERE + 'glass.webp'), this.lens); this.g = this.lens.getContext('2d'); this.glass.hidden = true;
    this.hand = pictureOf(ART + 'ui/hand.webp', 'next-hand'); this.hand.hidden = true;
    this.home = homeButton(); this.mute = muteButton();
    const scene = make('div', 'cl-scene'); scene.append(pictureOf(DOC + 'room.webp', 'cl-back is-wide'), pictureOf(HERE.replace('clinic/', '') + 'clinic-tall.webp', 'cl-back is-tall'), this.frame);
    const kitten = press('cl-kitten', 'Paint Kitten’s paw');
    kitten.dataset.room = 'kitten';
    kitten.append(pictureOf(ART + 'next/kitten/cushion.webp'), pictureOf(FRIENDS.kitten.signs.nibble), pictureOf(ART + 'next/kitten/polish-pink.webp'));
    kitten.addEventListener('click', () => this.visitKitten());
    this.scope = press('cl-scope', 'Listen with the stethoscope');
    this.scope.append(pictureOf(DOC + 'stethoscope.webp'));
    carry(this.scope, {
      start: () => sfx.play('tap'),
      over: (x, y) => this.onPatient(x, y) ? { el: this.body } : null,
      tap: e => this.listen(e.detail === 0 && e.type === 'click'),
      drop: at => { if (at) this.listen(); },
    });
    root.append(scene, this.queue, this.rayna, this.bench, this.tray, this.glass, this.scope, this.hand, kitten);
    this.host.append(root, this.home, this.mute); this.holdGlass();
    const touch = e => { if (e.type === 'pointerdown' || e.buttons) { this.touched = performance.now(); this.patience.touch(); this.stopHand(); } };
    for (const type of ['pointerdown', 'pointermove']) root.addEventListener(type, touch, { capture: true });
    this.watch_ = new ResizeObserver(() => this.arrange()); this.watch_.observe(root); this.arrange();
    this.prior = performance.now(); this.tick = this.tick.bind(this); this.raf = requestAnimationFrame(this.tick);
    hang(this.frame, this.save); this.next(); this.watch();
  }
  arrange() {
    const W = this.root.clientWidth, H = this.root.clientHeight; if (!W || !H) return; this.W = W; this.H = H; this.r = clamp(Math.min(W, H) * .118, 58, 118);
    const w = this.r / RING.r, k = Math.min(2, devicePixelRatio || 1); this.glass.style.width = w + 'px'; this.lens.width = this.lens.height = Math.round(this.r * 2 * k); this.k = k;
    if (this.listening) { this.listening.adjust(); return; }
    if (this.at && !this.held) { const to = this.phase === 'look' && !this.placed ? this.rest() : this.phase === 'look' ? this.rest() : this.phase === 'rub' ? this.spotAt('tummy') : this.beside(); if (this.phase === 'look') this.placed = false; Object.assign(this.at, to); this.goal = null; }
  }

  // ------------------------------------------------------------ who is on the bench
  get case() { return this.save.now?.line[this.save.now.done] || null; }
  next() {
    const c = this.case; this.token++; this.stopHand(); this.pose('welcome'); this.bench.replaceChildren(); this.tray.replaceChildren(); this.card_?.remove(); this.putAway(); this.root.classList.remove('is-done');
    this.drawQueue(); if (!c) { this.finish(); return; }
    this.root.classList.toggle('is-tall', !!FRIENDS[c.id].tall);
    const f = this.friend = FRIENDS[c.id]; this.who = c.id; this.well = null; this.solved = false; this.wrongs = 0; this.first = true; this.reasons = [c.cause, ...(c.also ? [c.also] : [])];
    const p = this.patient = make('div', 'cl-patient' + (f.tall ? ' is-tall' : '')); p.dataset.id = c.id;
    this.body = make('div', 'cl-body'); this.pic = pictureOf(f.signs[CAUSES[c.cause].sign], 'cl-pic'); this.pic.addEventListener('load', () => { p.style.setProperty('--ratio', this.pic.naturalWidth / this.pic.naturalHeight); this.ghost = null; }); this.body.append(this.pic); p.append(this.body); this.bench.append(p);
    this.onBody(p); this.reason(0);
    this.pic.decode?.().catch(() => {}).finally(() => { if (this.alive) this.move(p, [{ translate: '46vw 0' }, { translate: '0 0' }], { duration: 700, easing: 'cubic-bezier(.3,.8,.4,1)' }); });
  }
  /** One thing that is wrong. Now and then somebody has two, one after the other. */
  reason(i) {
    const c = this.case, f = this.friend, cause = this.cause = this.reasons[i], why = this.why = CAUSES[cause]; this.nth = i; this.found = false; this.aside = false; this.wrong = 0; this.rubbed = 0; this.shownIt = false; this.busy = false; this.phase = 'come'; this.root.dataset.phase = 'come'; this.placed = false; this.tray.replaceChildren();
    this.patient.dataset.sign = why.sign; const src = f.signs[why.sign]; if (!this.pic.src.endsWith(src)) this.pic.src = src; for (const s of [why.inside, why.after, f.well, ...(c.id === 'dada' ? ['tickled', 'burp'].map(n => HERE + 'dada-' + n + '.webp') : [])]) if (s) image(s);
    this.pose('welcome');
    // What there is to see in there. The heart beats and the cookie dances in everybody.
    this.inside = [...Object.entries(ALWAYS).filter(([place]) => place !== why.place && f[place]).map(([place, art]) => ({ place, art, size: place === 'chest' ? .8 : .72 })), { it: true, place: why.place, art: why.inside, size: { bell: 1.7, spider: 1.45, flower: 1.3, claws: 2 }[cause] || 1.3 }];
    // The first time ever, how it got in there is played for her: a bell he swallows, a flower he sniffs up.
    const how = !i && ['bell', 'flower'].includes(cause) && !this.save.done.some(d => d.cause === cause); if (how) { this.pic.src = f.well; this.patient.dataset.sign = 'well'; }
    const start = () => { this.pic.src = src; this.patient.dataset.sign = why.sign; this.act(true); this.shaking(); this.soon(() => this.say(i ? 'dr_more' : ASKS[why.sign]), 520); this.soon(() => this.take(), i ? 900 : 1250); };
    if (how) this.soon(() => this.howCome(cause, start), 850); else start();
  }
  howCome(cause, then) {
    const to = this.spotAt(cause === 'bell' ? 'mouth' : 'nose'), from = { x: Math.max(this.r, to.x - this.r * 2.6), y: to.y + this.r * 1.1 }, n = pictureOf(cause === 'bell' ? ART + 'music-band/bell-v1.webp' : this.why.hides, 'cl-tossed'); Object.assign(n.style, { left: from.x + 'px', top: from.y + 'px', width: this.r * 1.3 + 'px' }); this.root.append(n); sfx.play(cause === 'bell' ? 'jingle' : 'twinkle');
    const at = (x, y, more) => ({ transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) ${more}` }), dx = to.x - from.x, dy = to.y - from.y, run = this.move(n, [at(0, 0, 'scale(.3)'), { ...at(0, 0, 'scale(1.15)'), offset: .16 }, { ...at(0, 0, 'rotate(-14deg)'), offset: .26 }, { ...at(0, 0, 'rotate(14deg)'), offset: .36 }, { ...at(0, 0, 'rotate(0deg)'), offset: .5 }, { ...at(dx, dy - 10, 'scale(.8)'), offset: .82 }, at(dx, dy, 'scale(.12)')], { duration: 1500, easing: 'ease-in-out' });
    if (cause === 'bell' && this.who === 'dada') this.soon(() => { this.pic.src = HERE + 'dada-burp.webp'; }, 820);
    this.soon(() => { n.remove(); sfx.play(cause === 'bell' ? 'gulp' : 'snuffle'); this.hop(this.body, .6); }, run ? 1460 : 900); this.soon(then, run ? 1750 : 1100);
  }
  /** A short reminder, then quiet. */
  act(loud) {
    const sign = this.why.sign, sound = { shiver: 'doctor_chatter', sneeze: 'mandir_choo', tummy: this.cause === 'bell' ? 'jingle' : 'bubble', owie: 'boing', nibble: 'meow' }[sign];
    if (loud) sfx.play(sound);
    if (sign === 'sneeze') this.move(this.body, [{ transform: 'none' }, { transform: 'rotate(-7deg) scale(.97,1.05)', offset: .5 }, { transform: 'rotate(9deg) scale(1.05,.93)', offset: .66 }, { transform: 'none' }], { duration: 900, easing: 'ease-in-out' });
    if (sign === 'nibble') this.move(this.body, Array.from({ length: 9 }, (_, i) => ({ transform: i % 2 ? 'translateY(1.5%) rotate(-1.2deg)' : 'none' })), { duration: 900 });
    if (sign === 'tummy') this.move(this.body, [{ transform: 'none' }, { transform: 'scale(1.05,.96) rotate(-2deg)', offset: .3 }, { transform: 'scale(.98,1.03) rotate(2deg)', offset: .6 }, { transform: 'none' }], { duration: 620 });
  }
  shaking() { const mine = this.token, nth = this.nth; let n = 0; const again = () => { if (this.token !== mine || this.nth !== nth || this.solved) return; if (!document.hidden && !this.busy && ['look', 'help'].includes(this.phase) && performance.now() - (this.touched || 0) > 1600) { n++; this.act(n === 1); } if (n < 2) this.later(again, 4800); }; this.later(again, 5200); }
  drawQueue() {
    this.queue.replaceChildren();
    for (const [i, c] of this.save.now.line.entries()) { const spot = make('span', 'cl-wait' + (i < this.save.now.done ? ' is-well' : i === this.save.now.done ? ' is-now' : '')), f = FRIENDS[c.id]; const face = make('span', 'cl-face'); face.append(pictureOf(i < this.save.now.done ? f.well : f.signs[CAUSES[c.cause].sign])); spot.append(face); if (i < this.save.now.done) spot.append(pictureOf(ART + 'stickers/draw_star.webp', 'cl-star')); this.queue.append(spot); }
  }
  hop(el, k = 1) { this.move(el, [{ transform: 'none' }, { transform: 'scale(1.06,.92)', offset: .2 }, { transform: `translateY(${-8 * k}%) scale(.97,1.05)`, offset: .5 }, { transform: 'none' }], { duration: 430, easing: 'ease-out' }); }
  pose(name) { clearTimeout(this.leaning); this.rayna.classList.toggle('is-leaning', name === 'listen'); this.raynaPic.src = DOC + `rayna-${name}.webp`; }
  // ---- places on the patient's own picture
  box(el) { const r = el.getBoundingClientRect(), o = this.root.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; }
  spotAt(place) { const b = this.box(this.pic), [u, v] = this.friend[place] || this.friend.chest; return { x: b.x + b.w * u / 100, y: b.y + b.h * v / 100 }; }
  local(e) { const o = this.root.getBoundingClientRect(); return { x: e.clientX - o.left, y: e.clientY - o.top }; }
  onPatient(x, y, grow = 30) { if (!this.pic?.isConnected) return false; const r = this.pic.getBoundingClientRect(); return x > r.left - grow && x < r.right + grow && y > r.top - grow && y < r.bottom + grow; }

  // ------------------------------------------------------------------ the looking glass
  /** Once it is found the glass moves beside them and keeps showing it, so she sees their face and what helps as well. */
  beside() { const s = this.spotAt(this.why.place), b = this.box(this.pic), r = this.r; const x = clamp(Math.max(s.x + r * 1.3, b.x + b.w * .5 + r * 1.5), r, this.W - r * 1.12); return { x, y: clamp(x < s.x + r * 1.15 ? s.y + r * 1.5 : s.y - r * .3, r * 1.35, this.H * .74 - r) }; } // no room at the side: under it
  rest() {
    const portrait = this.H > this.W;
    const x = this.friend.tall ? portrait ? .41 : .74 : .5;
    return { x: this.W * x, y: this.H - this.r * (portrait ? 1.83 : 1.67), s: portrait ? .94 : .84 };
  }
  /** The glass and stethoscope come out together. */
  take() {
    if (this.phase !== 'come') return; this.phase = 'look'; this.root.dataset.phase = 'look'; const to = this.rest(); this.at = { ...to, y: this.H + this.r * 2 }; this.goal = { ...to, ms: 420, at: performance.now(), from: { ...this.at } }; this.glass.hidden = false; this.glass.style.opacity = ''; this.dwell = 0; this.visited = new Set(); sfx.play('shop_pop');
    // The very first time the hand carries it over at once, so she sees what it is for.
    if (!this.save.cured && !this.nth) this.soon(() => { if (this.phase === 'look' && !this.held && !this.placed && !this.scope.classList.contains('is-held')) { this.patience.shown = 1; this.showLook(); } }, 1500);
  }
  listen(keyboard = false) {
    if (this.phase !== 'look' || this.held || this.root.inert || !this.alive) return;
    this.stopHand();
    this.phase = this.root.dataset.phase = 'listen';
    this.glass.hidden = true;
    this.pose('listen');
    this.listening = new Listening(this);
    if (keyboard) this.listening.pulse.focus({ preventScroll: true });
  }
  stopListening() {
    if (!this.listening) return;
    const keyboard = document.activeElement?.matches('.cl-pulse,.cl-beats,.cl-stow');
    this.stopHand();
    this.listening.stop();
    this.listening = null;
    this.phase = this.root.dataset.phase = 'look';
    this.pose('welcome');
    this.at = this.rest();
    this.goal = this.near = null;
    this.placed = false;
    this.dwell = 0;
    this.glass.hidden = false;
    this.paint(performance.now());
    if (keyboard) this.glass.focus({ preventScroll: true });
    this.patience.touch();
  }
  putAway() { this.glass.hidden = true; this.at = null; this.goal = null; this.held = null; }
  goTo(p, ms = 300, then = null) { this.goal = { x: p.x, y: p.y, s: p.s ?? 1, ms, at: performance.now(), from: { ...this.at }, then }; }
  holdGlass() {
    const el = this.glass; let id = null;
    el.addEventListener('pointerdown', e => {
      if (e.button > 0 || !e.isPrimary || id != null) return; e.preventDefault(); const p = this.local(e); id = e.pointerId; try { el.setPointerCapture(id); } catch { /* gone */ }
      if (this.phase !== 'look') { this.poking = this.poke(p); return; }
      this.goal = null; this.held = { p, from: p, off: { x: p.x - this.at.x, y: p.y - this.at.y }, far: 0, at: performance.now() }; sfx.play('lens_snap');
    });
    el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const p = this.local(e); if (this.poking) { this.poking.move(p); return; } const h = this.held; if (!h) return; h.far = Math.max(h.far, Math.hypot(p.x - h.from.x, p.y - h.from.y)); h.p = p; });
    const up = (e, off) => {
      if (e.pointerId !== id) return; id = null; if (this.poking) { this.poking.up(off); this.poking = null; return; } const h = this.held; this.held = null; if (!h || this.phase !== 'look') return;
      if (h.far < 10 && !off) { this.wander(); return; } this.placed = this.overBody(); if (!this.placed) { this.goTo(this.rest(), 320); sfx.play('shop_plop'); }
    };
    el.addEventListener('pointerup', e => up(e, false)); el.addEventListener('pointercancel', e => up(e, true)); el.addEventListener('lostpointercapture', e => up(e, true));
    el.addEventListener('click', e => { if (e.detail === 0) this.phase === 'look' ? this.wander() : this.poke(this.at).up(false); });
  }
  overBody(p = this.at) { const b = this.box(this.pic); return p.x > b.x - this.r * .5 && p.x < b.x + b.w + this.r * .5 && p.y > b.y - this.r * .6 && p.y < b.y + b.h + this.r * .4; }
  /** Tapped, it goes by itself: first to their heart, and then to what is wrong. */
  wander() { const to = this.shownIt || this.visited.size ? this.why.place : 'chest'; this.visited.add(to); this.placed = true; this.goTo(this.spotAt(to)); sfx.play('whoosh'); }
  /** Her finger on the patient: they answer, and the glass comes to that very place. */
  onBody(p) {
    let from = null, far = 0, rub = null;
    p.addEventListener('pointerdown', e => {
      if (e.target.closest('button') || !e.isPrimary || e.button > 0) return;
      if (this.listening) { this.listening.tap(); return; }
      from = this.local(e); far = 0;
      try { p.setPointerCapture(e.pointerId); } catch { /* gone */ }
      rub = ['help', 'rub'].includes(this.phase) ? this.poke(from) : null;
      if (!rub) { this.hop(this.body, .3); sfx.play('pop'); }
    });
    p.addEventListener('pointermove', e => { if (!from) return; const q = this.local(e); far = Math.max(far, Math.hypot(q.x - from.x, q.y - from.y)); rub?.move(q); if (this.phase === 'look' && far > 12) { this.placed = true; this.goTo(q, 90); } });
    const up = (e, off) => { if (!from) return; const q = from; from = null; rub?.up(off); rub = null; if (this.phase === 'look' && !off && far <= 12) { this.placed = true; this.goTo(q); } };
    p.addEventListener('pointerup', e => up(e, false)); p.addEventListener('pointercancel', e => up(e, true)); p.addEventListener('lostpointercapture', e => up(e, true));
  }
  tick(now) {
    if (!this.alive) return; this.raf = requestAnimationFrame(this.tick); const dt = Math.min(48, now - this.prior); this.prior = now;
    if (this.closeUp || this.wall || document.hidden) return;
    if (this.listening) { this.listening.step(now); return; }
    if (!this.at || this.glass.hidden || !this.pic) return;
    const h = this.held, g = this.goal;
    if (h) { // Held by the handle it stays where she holds it. Held anywhere else it slips up a little, so her finger never hides what she sees.
      const k = 1 - Math.exp(-dt / 90), edge = clamp((this.W - h.p.x) / (this.r * 1.2)), want = { x: Math.max(h.off.x, this.r * .55) * edge, y: Math.max(h.off.y, this.r * .95) }; if (h.far > 8) { h.off.x = lerp(h.off.x, want.x, k); h.off.y = lerp(h.off.y, want.y, k); }
      this.at.x = clamp(h.p.x - h.off.x, this.r * .3, this.W - this.r * .3); this.at.y = clamp(h.p.y - h.off.y, this.r * .5, this.H - this.r * .3); this.at.s = lerp(this.at.s, 1, k);
    } else if (g) { const k = ease((now - g.at) / (prefersReducedMotion() ? 1 : g.ms)); for (const q of ['x', 'y', 's']) this.at[q] = lerp(g.from[q], g[q], k); if (k >= 1) { this.goal = null; g.then?.(); } }
    if (!this.at) return; if (this.phase === 'look') this.seek(dt); this.paint(now);
  }
  /** Is it over what is wrong? Then it is found. Over anything else that is in there, that says hello. */
  seek(dt) {
    if (!this.overBody() || this.goal) { this.near = null; return; } const d = q => { const s = this.spotAt(q); return Math.hypot(s.x - this.at.x, s.y - this.at.y); }, it = d(this.why.place);
    const near = it < this.r * .72 ? this.why.place : this.inside.map(q => q.place).find(q => q !== this.why.place && d(q) < this.r * .6) || null;
    if (near !== this.near) { this.near = near; if (near && near !== this.why.place) { this.visited.add(near); sfx.play(near === 'chest' ? 'clinic_heart' : 'crisp_bite'); this.hop(this.body, .25); } if (near === this.why.place) sfx.play('ink_step'); }
    this.dwell = near === this.why.place ? this.dwell + dt : 0; if (this.dwell > DWELL) this.find();
  }
  paint(now) {
    const { g, k, r, at } = this, w = r / RING.r, el = this.glass, D = r * 2 * k; el.style.transform = `translate(${at.x - w * RING.x}px,${at.y - w * RING.y}px) scale(${at.s})`; el.style.transformOrigin = `${RING.x * 100}% ${RING.y * w}px`;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, D, D); g.setTransform(k, 0, 0, k, 0, 0); g.save(); g.beginPath(); g.arc(r, r, r - 1.5, 0, TAU); g.clip();
    const over = (this.held || this.placed) && this.overBody() || this.phase !== 'look', bg = g.createRadialGradient(r, r, r * .1, r, r, r); bg.addColorStop(0, over ? '#26508c' : '#e8f7ff'); bg.addColorStop(1, over ? '#122a57' : '#a9d9f0'); g.fillStyle = bg; g.fillRect(0, 0, r * 2, r * 2);
    if (over) {
      const b = this.box(this.pic), X = x => r + (x - at.x) * ZOOM, Y = y => r + (y - at.y) * ZOOM, ghost = this.xray(); if (ghost && b.w) g.drawImage(ghost, X(b.x), Y(b.y), b.w * ZOOM, b.h * ZOOM);
      for (const q of [...this.inside].sort((a, b) => !!b.under - !!a.under)) { if (this.found && !q.it && !q.keep) continue; const s = q.it && (this.rubbed || this.aside) ? at : q.keep && this.aside && !this.rubbed ? at : this.spotAt(q.place); this.thing(q, X(s.x), Y(s.y), now); }
      if (this.phase === 'look') { const s = this.spotAt(this.why.place), d = Math.hypot(s.x - at.x, s.y - at.y); if (this.dwell > 0 && d < r) { g.strokeStyle = '#ffe37a'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(r, r, r - 6, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(this.dwell / DWELL)); g.stroke(); } }
    }
    g.restore(); g.strokeStyle = '#4b1c33'; g.lineWidth = 3; g.beginPath(); g.arc(r, r, r - 2, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = r * .06; g.lineCap = 'round'; g.beginPath(); g.arc(r, r, r * .84, Math.PI * 1.08, Math.PI * 1.36); g.stroke();
  }
  /** One thing in there, alive. `it` is the reason. */
  thing(q, x, y, now) {
    const { g, r } = this, it = q.it, t = now / 1000, img = image(q.k >= 1 && q.after ? q.after : q.art); let size = r * q.size, dx = q.dx || 0, dy = q.dy || 0, rot = 0, s = 1; if (q.gone) return;
    if (q.place === 'chest') { const b = t % (this.friend.beat / 1000); s = b < .12 ? 1 + b * 1.4 : b < .24 ? 1.17 - (b - .12) * 1.4 : 1; } else if (!it) rot = Math.sin(t * 3) * .14;
    if (it) { if (this.cause === 'cold' && !(q.k >= 1)) dx += Math.sin(now / 18) * r * .025; if (this.cause === 'bell') rot = Math.sin(t * 13) * .3; if (this.cause === 'spider') { rot = Math.sin(t * 9) * .12; dy += Math.sin(t * 6) * r * .04; } if (this.cause === 'flower') rot = Math.sin(t * 2.2) * .22; if (['nose', 'hungry'].includes(this.cause)) s = 1 + Math.sin(t * 5) * .04; }
    if (q.pop) { const p = clamp((now - q.pop) / 420); s *= 1 + .35 * Math.sin(Math.PI * p); }
    if (it && this.cause === 'owie' && !q.done) { const p = .5 + .5 * Math.sin(t * 6); g.save(); g.translate(x, y); for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.fillStyle = i % 2 ? '#ff5a5f' : '#ffb13d'; g.beginPath(); g.moveTo(-r * .13, -r * .3); g.lineTo(0, -r * (.62 + p * .12)); g.lineTo(r * .13, -r * .3); g.fill(); } g.fillStyle = '#e23b48'; g.beginPath(); g.arc(0, 0, r * (.36 + p * .04), 0, TAU); g.fill(); g.strokeStyle = '#6b1722'; g.lineWidth = 3; g.stroke(); g.restore(); return; }
    if (!ready(img)) return; const h = size * s, w = h * img.naturalWidth / img.naturalHeight; if (speck(g, w / img.naturalWidth, h / img.naturalHeight)) return;
    g.save(); g.translate(x + dx, y + dy); g.rotate(rot); if (it) { g.shadowColor = '#fff3b0'; g.shadowBlur = r * .16; } if (q.k > 0 && q.k < 1 && q.after) { g.globalAlpha = Math.min(1, 2 - 2 * q.k); g.drawImage(img, -w / 2, -h / 2, w, h); g.globalAlpha = q.k; const to = image(q.after); if (ready(to)) { const w2 = h * to.naturalWidth / to.naturalHeight; g.drawImage(to, -w2 / 2, -h / 2, w2, h); } } else g.drawImage(img, -w / 2, -h / 2, w, h); g.restore();
  }
  /** The patient as the glass sees them: the same shape, dark blue, with their own lines faintly on it. */
  xray() {
    if (this.ghost || !ready(this.pic)) return this.ghost; const img = this.pic, h = 460, w = Math.round(h * img.naturalWidth / img.naturalHeight), c = this.ghost = Object.assign(make('canvas'), { width: w, height: h }), g = c.getContext('2d');
    g.drawImage(img, 0, 0, w, h); g.globalCompositeOperation = 'source-atop'; const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#5fb4e6e0'); f.addColorStop(1, '#2f79bfe0'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; return c;
  }

  // -------------------------------------------------------------------------- found
  get it() { return this.inside.find(q => q.it); }
  find() {
    if (this.phase !== 'look') return; this.found = true; this.held = null; this.phase = 'found'; this.root.dataset.phase = 'found'; this.pose('listen'); sfx.play('ink_fix'); this.it.pop = performance.now(); this.goTo(this.spotAt(this.why.place), 220);
    this.move(this.glass.firstElementChild, [{ filter: 'none' }, { filter: 'drop-shadow(0 0 18px #ffe37a) brightness(1.15)', offset: .4 }, { filter: 'none' }], { duration: 900 });
    sfx.play({ cold: 'doctor_chatter', spider: 'squeak', nose: 'snuffle', flower: 'twinkle', hungry: 'shop_hmm', bell: 'jingle', owie: 'boing', claws: 'meow' }[this.cause]); this.soon(() => this.say(this.why.found), 160);
    if (this.cause === 'claws') { this.soon(() => this.openCare(true), 1350); return; }
    this.soon(() => this.offer(), 1250);
  }
  /** Now what would help? Only a few things, big, and the reason is still there to look at. */
  offer() {
    this.phase = 'help'; this.root.dataset.phase = 'help'; this.busy = false; this.aside = true; this.goTo(this.beside(), 420); const list = choicesFor(this.cause, this.save.sharp); this.tray.replaceChildren(...list.map((id, i) => {
      const b = press('cl-tool', NAMES[id]); b.dataset.tool = id; b.append(pictureOf(toolArt(id, this.cause)));
      carry(b, { start: () => sfx.play('tap'), over: (x, y) => this.onPatient(x, y) ? { el: this.body } : null, drop: at => { if (at) this.use(id, b); }, tap: () => this.use(id, b) });
      this.move(b, [{ translate: '0 120%', opacity: 0 }, { translate: '0 -8%', opacity: 1, offset: .7 }, { translate: '0 0' }], { duration: 380, delay: i * 130, fill: 'backwards', easing: 'ease-out' }); this.later(() => sfx.play('shop_pop'), i * 130); return b;
    }));
    if (this.save.cured < 3) this.soon(() => this.say('dr_help'), 1500);
  }
  fly(from, id) { const a = this.box(from), b = this.at, copy = pictureOf(toolArt(id, this.cause), 'cl-flying'); Object.assign(copy.style, { left: a.x + 'px', top: a.y + 'px', width: a.w + 'px', height: a.h + 'px' }); this.root.append(copy); const run = this.move(copy, [{ transform: 'none' }, { transform: `translate(${b.x - a.x - a.w / 2}px,${b.y - a.y - a.h / 2}px) scale(.8)` }], { duration: 260, easing: 'ease-in' }); if (run) run.finished.catch(() => {}).finally(() => copy.remove()); else copy.remove(); }
  use(id, from) {
    if (this.phase !== 'help' || this.busy || from?.classList.contains('is-used')) return; this.busy = true; this.used = id; if (from) this.fly(from, id);
    this.soon(() => helps(this.cause, id) ? this.right(id) : this.notThat(id, from), 240);
  }
  /** Not that one. It does something silly, the reason is still in there, and there is one thing fewer to choose from. */
  notThat(id, b) {
    this.wrong++; this.wrongs++; this.first = false; b?.classList.add('is-used'); const it = this.it, at = this.at;
    if (id === 'blanket') { this.cover(); this.soon(() => { sfx.play('whoosh'); const c = this.blanket; const run = this.move(c, [{ transform: 'none' }, { transform: 'translate(90%,-110%) rotate(70deg)', opacity: 0 }], { duration: 640, easing: 'ease-out' }); if (run) run.finished.catch(() => {}).finally(() => c.remove()); else c.remove(); }, 950); }
    if (id === 'tissue') { sfx.play('big_blow'); this.hop(this.body, .5); this.toss(toolArt('tissue'), at, { x: at.x + this.r * 2.4, y: at.y - this.r * 2 }); }
    if (id === 'snack') { sfx.play('munch'); this.hop(this.body, .4); if (this.why.place === 'tummy') this.inside.push({ place: 'tummy', art: toolArt('snack'), size: .5, dx: -this.r * .5, dy: this.r * .42, keep: true }); else this.toss(toolArt('snack'), at, this.spotAt('tummy'), .2); this.soon(() => sfx.play(this.cause === 'bell' ? 'jingle' : 'gulp'), 420); }
    if (id === 'bandage') this.stick(this.friend[this.why.place] || [50, 40]);
    if (id === 'hand') { sfx.play('giggle'); this.move(this.body, [{ transform: 'none' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'none' }], { duration: 260, iterations: 3 }); }
    this.soon(() => { it.pop = performance.now(); this.act(true); this.say('dr_still'); }, 1250); this.soon(() => { this.busy = false; }, 1700);
  }
  /** Something thrown across the room, once. */
  toss(src, a, b, to = .9, size = 1.1, stay = false) { const n = pictureOf(src, 'cl-tossed'); Object.assign(n.style, { left: a.x + 'px', top: a.y + 'px', width: this.r * size + 'px' }); this.root.append(n); const run = this.move(n, [{ transform: 'translate(-50%,-50%)' }, { transform: `translate(calc(-50% + ${(b.x - a.x) * .5}px),calc(-50% + ${(b.y - a.y) * .5 - this.r}px)) rotate(120deg)`, opacity: 1, offset: .6 }, { transform: `translate(calc(-50% + ${b.x - a.x}px),calc(-50% + ${b.y - a.y}px)) rotate(260deg) scale(${to})`, opacity: stay ? 1 : to < .5 ? .3 : 0 }], { duration: 820, easing: 'ease-in-out', fill: stay ? 'forwards' : 'none' }); if (stay) { this.soon(() => n.remove(), 3600); return; } if (run) run.finished.catch(() => {}).finally(() => n.remove()); else n.remove(); }
  /** That one. The glass stays on it, so she sees it work. */
  right(id) {
    if (id === 'hand' && this.cause === 'bell') { this.rubbing(); return; }
    this.counts(); this.phase = 'cure'; this.root.dataset.phase = 'cure'; this.tray.replaceChildren(); const it = this.it, at = this.at, t0 = performance.now(), grow = (ms, wait = 0) => { it.after = this.why.after; const step = () => { if (!this.alive || this.solved) return; it.k = clamp((performance.now() - t0 - wait) / ms); if (it.k < 1) this.later(step, 30); else it.pop = performance.now(); }; step(); };
    if (id === 'blanket') { this.cover(); sfx.play('patter'); grow(1300, 350); this.soon(() => sfx.play('clinic_heart'), 900); this.soon(() => this.glad(), 1150); this.soon(() => this.better(), 2300); }
    else if (id === 'snack') { for (const i of [0, 1, 2]) this.soon(() => { sfx.play(i === 2 ? 'gulp' : 'munch'); this.hop(this.body, .4); this.toss(toolArt('snack'), { x: at.x, y: at.y - this.r * 2.2 }, at, .2); }, i * 520); grow(1500, 420); this.soon(() => this.glad(), 1650); this.soon(() => this.better(), 2350); }
    else if (id === 'tissue') { sfx.play('mandir_sniff'); this.move(this.body, [{ transform: 'none' }, { transform: 'scale(1.04,1.05) rotate(-5deg)', offset: .7 }, { transform: 'scale(.95) rotate(7deg)', offset: .8 }, { transform: 'none' }], { duration: 1100 }); this.soon(() => { sfx.play('big_blow'); it.gone = true; this.toss(it.art, at, { x: at.x + this.r * 3, y: at.y + this.r * 1.5 }); }, 820); this.soon(() => this.better(), 1900); }
    else if (id === 'bandage') { this.stick(this.friend.spot); sfx.play('kiss'); it.done = true; it.art = ART + 'ui/heart.webp'; it.pop = performance.now(); this.soon(() => this.better(), 1500); }
    else this.pull();
  }
  /** Better inside is better outside, at the same moment. */
  glad() { this.pic.src = this.friend.well; this.patient.dataset.sign = 'well'; this.hop(this.body, .5); }
  /** Whatever was hiding is out: it hugs whoever it was hiding in, or takes off on one last sneeze. */
  pull() {
    const it = this.it, at = this.at; if (it.gone) return; this.counts(); this.phase = 'cure'; this.root.dataset.phase = 'cure'; this.tray.replaceChildren(); sfx.play('rubber_pull'); const t0 = performance.now(), dx = it.dx || 0, dy = it.dy || 0;
    const step = () => { if (!this.alive || this.solved) return; const k = clamp((performance.now() - t0) / 420); it.dx = lerp(dx, this.r * .25, k) + Math.sin(k * 40) * 3; it.dy = lerp(dy, -this.r * .75, k); if (k < 1) this.later(step, 24); else { it.gone = true; sfx.play('shop_pop'); this.out = pictureOf(this.why.hides, 'cl-hidden'); const b = this.box(this.pic); Object.assign(this.out.style, { left: (at.x - b.x) / b.w * 100 + '%', top: (at.y - b.y) / b.h * 100 - 6 + '%' }); this.body.append(this.out); this.move(this.out, [{ scale: '.6' }, { scale: '1.35', offset: .5 }, { scale: '1' }], { duration: 420 }); this.soon(() => this.better(), 750); } }; step();
  }
  /** The bell. Every rub sends it a bit further up and out at the top. */
  rubbing() {
    this.phase = 'rub'; this.root.dataset.phase = 'rub'; this.busy = false; this.tray.replaceChildren(); this.say('dr_rub'); this.goTo(this.spotAt('tummy'), 260);
    this.patience.shown = 1; this.patience.quiet = 0; this.rubbed = Math.max(this.rubbed, 1);
    // The bell comes loose from his tummy, and an arrow round it goes the way her hand should.
    Object.assign(this.it, { art: ART + 'music-band/bell-v1.webp', size: 1.15 }); this.inside.push({ place: 'tummy', art: HERE + 'in-empty.webp', size: 1.7, keep: true, under: true }); this.swirl = make('span', 'cl-swirl'); this.swirl.innerHTML = '<svg viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M20 76A84 84 0 0 1 164 46M168 14l-2 34-34-4M180 124A84 84 0 0 1 36 154M32 186l2-34 34 4" stroke="#4b2c1a" stroke-width="20"/><path d="M20 76A84 84 0 0 1 164 46M168 14l-2 34-34-4M180 124A84 84 0 0 1 36 154M32 186l2-34 34 4" stroke="#ffd95e" stroke-width="11"/></g></svg>'; this.glass.append(this.swirl); this.soon(() => { if (this.phase === 'rub' && this.rubbed < 60) this.point({ from: this.pic, rub: true }); }, 500);
  }
  rubMore(d) {
    if (this.phase === 'help' && !this.busy && this.cause === 'bell') { this.used = 'hand'; this.rubbing(); } if (this.phase !== 'rub') return; const was = this.rubbed; if (was < 2 && this.who === 'dada') this.pic.src = HERE + 'dada-tickled.webp'; this.rubbed += d; const k = clamp(this.rubbed / RUB); Object.assign(this.it, { dx: -this.r * .22 * k, dy: -this.r * .82 * k }); if (Math.floor(was / 120) !== Math.floor(this.rubbed / 120)) { sfx.play(Math.floor(this.rubbed / 120) % 2 ? 'giggle' : 'jingle'); this.it.pop = performance.now(); this.move(this.body, [{ transform: 'none' }, { transform: 'rotate(-3deg) scale(1.04,.97)' }, { transform: 'rotate(3deg)' }, { transform: 'none' }], { duration: 260 }); }
    if (this.rubbed > RUB) this.popBell();
  }
  popBell() {
    if (this.phase !== 'rub') return; this.counts('bell'); this.swirl?.remove(); this.phase = 'cure'; this.root.dataset.phase = 'cure'; const at = { ...this.at }; this.it.gone = true; if (this.who === 'dada') this.pic.src = HERE + 'dada-burp.webp'; sfx.play('cookie_burp'); this.goTo({ x: at.x, y: at.y, s: .1 }, 160, () => this.putAway()); this.toss(ART + 'music-band/bell-v1.webp', this.spotAt('mouth'), { x: this.W * .27, y: this.H * (this.H > this.W ? .74 : .82) }, 1, 1.8, true); this.soon(() => sfx.play('mandir_bell'), 700); this.hop(this.body, .8); this.move(this.root, [{ translate: '0 0' }, { translate: '0 -6px' }, { translate: '0 5px' }, { translate: '0 0' }], { duration: 260 }); this.soon(() => this.better(), 1250);
  }
  /** Her finger on the glass, or on them, once something is found. */
  poke(p) {
    const it = this.it, grab = this.phase === 'help' && !this.busy && this.why.hides && Math.hypot(p.x - this.at.x, p.y - this.at.y) < this.r * 1.1; let last = p, far = 0; if (this.phase !== 'rub' && it) it.pop = performance.now();
    return {
      move: q => { const d = Math.hypot(q.x - last.x, q.y - last.y); if (d < 3) return; last = q; far += d; if (grab) { it.dx = (q.x - p.x) * .8; it.dy = (q.y - p.y) * .8; if (Math.hypot(it.dx, it.dy) > this.r * .75 && this.phase === 'help') { this.used = 'hand'; this.pull(); } return; } if (this.cause === 'bell') this.rubMore(Math.min(d, 60)); },
      up: off => { if (off || far > 24) { if (grab && !it.gone && this.phase === 'help') it.dx = it.dy = 0; return; } if (grab) { this.used = 'hand'; this.pull(); return; } if (this.cause === 'bell' && this.phase === 'rub') { this.rubMore(PAT); return; } sfx.play({ cold: 'doctor_chatter', nose: 'snuffle', hungry: 'shop_hmm', owie: 'boing', bell: 'jingle' }[this.cause] || 'pop'); this.hop(this.body, .3); if (this.phase === 'help') this.patience.fumble(); },
    };
  }
  stick(spot) { const b = pictureOf(DOC + 'bandage.webp', 'cl-stuck'); b.style.left = spot[0] + '%'; b.style.top = spot[1] + '%'; b.style.rotate = (this.wrongs * 37 % 50) - 25 + 'deg'; this.body.append(b); sfx.play('clinic_strip'); this.move(b, [{ scale: '1.7' }, { scale: '.9' }, { scale: '1' }], { duration: 240 }); }
  cover() { this.body.querySelector('.cl-cover')?.remove(); const c = this.blanket = make('span', 'cl-cover'); c.append(pictureOf(HERE + 'blanket-worn.webp')); this.body.append(c); sfx.play('patter'); this.move(c, [{ translate: '0 -60%', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 320, easing: 'ease-out' }); }

  // A visit to the wall or to Kitten pauses the whole exam, including the
  // delay between thanking a friend and bringing out the next patient.
  pauseExam() {
    this.stopHand();
    this.listening?.rest();
    this.root.inert = this.home.hidden = this.mute.hidden = true;
    this.pausedAt = performance.now();
    this.paused = this.root.getAnimations({subtree:true}).filter(a => a.playState === 'running');
    for (const a of this.paused) a.pause();
    for (const job of this.timers) {
      clearTimeout(job.id);
      job.ms = Math.max(0, job.end - this.pausedAt);
    }
  }
  resumeExam() {
    this.root.inert = this.home.hidden = this.mute.hidden = false;
    for (const a of this.paused) if (a.playState === 'paused') a.play();
    this.paused = [];
    for (const job of this.timers) this.schedule(job);
    this.touched = performance.now();
    if (this.goal) this.goal.at += this.touched - this.pausedAt;
    this.patience.touch();
  }
  showWall() {
    if (!this.alive || this.closeUp || this.wall || this.held || this.root.querySelector('.is-held')) return;
    this.pauseExam();
    this.wall = openWall(this);
  }
  closeWall() {
    if (!this.wall) return;
    this.wall.remove();
    this.wall = null;
    this.resumeExam();
    this.frame.focus({ preventScroll: true });
  }

  // Kitten brings her own painting, tools and Paws game to the clinic.
  // A side visit leaves the patient, lens and any part-finished treatment
  // exactly as they were. Only finding Kitten's paw with the glass earns
  // a place in the day's casebook when she plays with the painted paw.
  visitKitten() {
    if (this.closeUp || this.held || this.wall || this.root.querySelector('.is-held')) return;
    if (this.case?.cause === 'claws' && !this.solved) {
      if (this.listening) this.stopListening();
      if (this.phase === 'come') this.take();
      if (this.phase === 'look') {
        this.placed = true;
        this.goTo(this.spotAt('paw'));
        return;
      }
      if (this.phase === 'found') return;
    }
    void this.openCare(false);
  }
  async openCare(fromExam) {
    if (!this.alive || this.closeUp) return;
    this.stopHand();
    if (!fromExam) speech.cancel();
    if (fromExam) {
      this.putAway();
      this.phase = this.root.dataset.phase = 'claws';
    }
    const host = make('section', 'cl-care');
    this.host.append(host);
    const care = this.closeUp = new KittenRoom(host, {
      fromExam,
      back: () => this.leaveCare(),
      onHelped: () => {
        if (!fromExam || this.well || !care.s || this.closeUp !== care) return;
        this.save.claws = clinicPrint(care.s);
        this.counts('claws');
      },
    });
    this.pauseExam();
    try {
      await care.start();
    } catch (error) {
      console.info('[clinic] paw painting unavailable', error?.name);
      if (this.closeUp === care) this.resumeCare();
    }
  }
  async leaveCare() {
    const care = this.closeUp;
    if (!care || care.page?.busy?.() || care.leaving) return;
    care.leaving = true;
    const saved = await care.checkpoint();
    care.leaving = false;
    if (saved && this.closeUp === care) this.resumeCare();
  }
  resumeCare() {
    const care = this.closeUp;
    this.closeUp = null;
    care.stop();
    care.host.remove();
    this.resumeExam();
    if (care.fromExam) {
      if (!this.well) { this.next(); return; }
      const held = make('span', 'cl-held');
      held.append(paintedPaw(this.save.claws));
      this.body.append(held);
      this.better('claws');
    }
  }
  async checkpoint() {
    if (this.closeUp && !await this.closeUp.checkpoint()) return false;
    return await this.saving !== false;
  }

  // ----------------------------------------------------------------- all better
  /** The right thing is in the right place: that was her part, so they are well in the save already. */
  counts(how = '') {
    if (this.well && this.wellFor === this.nth) return; const c = this.case; this.wellFor = this.nth; const last = this.nth >= this.reasons.length - 1; this.well = c;
    this.save.sharp = sharpen(this.save.sharp, { wrong: this.wrong, shown: this.shownIt }); this.save.last[this.why.sign] = this.cause; this.save.done = note(this.save.done, { who: c.id, cause: this.cause, tool: how || this.used === 'hand' ? '' : this.used || '', ...(c.id === 'kitten' ? { marks: this.save.claws } : {}) });
    if (last) {
      this.save.cured++;
      if (!this.wrongs) this.save.first++;
      this.save.recent = [...this.save.recent, c.id].slice(-12);
      this.save.wall = drawings([...this.save.wall, { id: c.id, cause: this.cause }]);
      this.save.now.done++;
    }
    void this.keep();
  }
  better(how = '') {
    if (this.solved) return; const more = this.nth < this.reasons.length - 1; if (!more) this.solved = true; this.counts(how); const why = this.why, cause = this.cause;
    this.tray.replaceChildren(); this.phase = 'well'; this.root.dataset.phase = 'well'; this.goTo({ x: this.at?.x || 0, y: this.at?.y || 0, s: .2 }, 260, () => this.putAway()); if (!this.at) this.putAway();
    this.patient.dataset.sign = 'well'; this.pic.src = cause === 'claws' ? this.friend.signs.nibble : this.friend.well; this.pose('joy'); sfx.play(this.friend.sound); this.hop(this.body, 1.5); this.hop(this.rayna); this.blanket?.classList.add('is-worn');
    const star = !more; this.soon(() => this.say(why.line), 420); if (cause !== 'claws') this.soon(() => this.because(cause), 700);
    if (this.out && cause === 'spider') { const o = this.out; Object.assign(o.style, { left: '98%', top: '74%' }); this.move(o, [{ transform: 'none' }, { transform: 'translateY(-40%) rotate(-12deg)' }, { transform: 'none' }], { duration: 480, iterations: 3 }); this.soon(() => { const h = pictureOf(ART + 'ui/heart.webp', 'cl-heart'); Object.assign(h.style, { left: '86%', top: '46%' }); this.body.append(h); sfx.play('kiss'); }, 900); }
    if (this.out && cause === 'flower') { const o = this.out; this.soon(() => { sfx.play('mandir_choo'); this.move(o, [{ transform: 'none' }, { transform: 'translate(160%,-220%) rotate(320deg)', opacity: 0 }], { duration: 700, fill: 'forwards' }); this.hop(this.body, 1.2); }, 900); }
    if (more) { this.soon(() => { this.card_?.remove(); this.blanket?.remove(); this.out?.remove(); this.out = null; this.reason(this.nth + 1); }, 3400); return; }
    this.drawQueue(); if (star) this.soon(() => { sfx.play('twinkle'); this.move(this.queue.querySelectorAll('.cl-star')[this.queue.querySelectorAll('.cl-star').length - 1], [{ scale: '4', opacity: 0, translate: '0 90px' }, { scale: '1.4', opacity: 1, offset: .7 }, { scale: '1', translate: '0 0' }], { duration: 700, easing: 'ease-in' }); }, 1900);
    this.soon(() => {
      hang(this.frame, this.save);
      this.move(this.frame.lastElementChild, [{ scale: '1.5', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 400 });
      sfx.play('place');
      this.say('doctor_thanks');
    }, 2600);
    this.soon(() => { this.out = null; this.next(); }, 4300);
  }
  /** Three pictures: this was wrong, this helped, and look. */
  because(cause) {
    this.card_?.remove(); const why = CAUSES[cause], row = this.card_ = make('div', 'cl-why'), arrow = () => { const a = make('span', 'cl-why-to'); a.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 32H50M34 16L51 32L34 48" fill="none" stroke="#4b2c1a" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>'; return a; }, cell = (src, cls) => { const s = make('span', 'cl-why-is ' + cls); s.append(pictureOf(src)); return s; };
    row.append(cell(why.inside || DOC + 'bandage.webp', 'is-wrong'), arrow(), cell(toolArt(why.fix, cause), 'is-help'), arrow(), cell(this.friend.well, 'is-well')); if (!why.inside) row.firstChild.replaceChildren(Object.assign(make('span', 'cl-ouch'))); this.root.append(row);
    [...row.children].forEach((n, i) => { this.move(n, [{ scale: '0' }, { scale: '1.2', offset: .7 }, { scale: '1' }], { duration: 300, delay: i * 190, fill: 'backwards' }); if (!(i % 2)) this.soon(() => sfx.play(i === 4 ? 'success' : 'pop'), i * 190); }); this.soon(() => row.remove(), 3500);
  }
  /** Everybody she helped, all together, and a door for the next four. */
  finish() {
    this.save.visits++; const line = this.save.now.line; this.save.now = null; void this.keep(); this.root.classList.add('is-done'); this.pose('joy'); sfx.play('cheer');
    const crowd = make('div', 'cl-crowd'); for (const [i, c] of line.entries()) { const f = FRIENDS[c.id], one = press('cl-friend' + (f.tall ? ' is-tall' : '') + (c.id === 'kitten' ? ' is-kitten' : ''), c.id); one.append(pictureOf(c.id === 'kitten' ? f.signs.nibble : f.well)); if (c.id === 'kitten') { const held = make('span', 'cl-held'); held.append(paintedPaw(this.save.claws)); one.append(held); } one.addEventListener('click', () => { sfx.play(f.sound); this.hop(one, 1.3); }); crowd.append(one); this.later(() => this.hop(one, 1.3), 200 + i * 190); }
    const again = paintArrow(press('cl-again', 'More friends to help'), 'next'); again.addEventListener('click', () => { this.save.now = { line: planVisit(this.save), done: 0 }; void this.keep(); sfx.play('door'); again.remove(); this.next(); });
    this.bench.append(crowd); this.root.append(again);
  }

  // ------------------------------------ she has stopped: a small sign, then the move itself
  /** Everything that counts as getting further. A new one, and help starts again (patience.js). */
  get stage() { return [this.save.now?.done, this.nth, this.phase, this.wrong, this.placed, Math.floor(this.rubbed / 250)].join(':'); }
  watch() {
    let was = performance.now();
    const look = () => {
      const now = performance.now(), dt = Math.min(900, now - was); was = now;
      const busy = this.busy || this.closeUp || !['look', 'help', 'rub'].includes(this.phase) || !this.case || !!this.held || document.hidden || !!document.querySelector('.play-entry-cover, [role="dialog"], dialog[open]') || router.isMoving() || !!speech.isSpeaking?.();
      if (this.patience.tick(dt, this.case ? this.stage : '', busy)) this.hint();
      this.later(look, 300);
    };
    this.later(look, 300);
  }
  hint() {
    const n = this.patience.shown;
    if (this.phase === 'rub') return this.point({ from: this.pic, rub: true });
    if (this.phase === 'look') { if (n < 2) { this.act(false); this.glow(this.why.place); this.move(this.glass.firstElementChild, [{ rotate: '0deg' }, { rotate: '-8deg' }, { rotate: '7deg' }, { rotate: '0deg' }], { duration: 700 }); } else { this.shownIt = true; this.showLook(); } return; }
    // Which one helps is hers to work out: first what is wrong stirs again, and everything on offer. Then the hand.
    if (n < 2) { this.it.pop = performance.now(); sfx.play('pop'); [...this.tray.children].filter(b => !b.classList.contains('is-used')).forEach((b, i) => this.later(() => this.hop(b), i * 220)); return; }
    this.shownIt = true; const b = this.tray.querySelector(`[data-tool="${this.why.fix}"]`); if (b) this.point({ from: b, to: this.pic });
  }
  /** A soft ring on them: look about here. */
  glow(place) { const s = this.spotAt(place), n = make('span', 'cl-glow'); Object.assign(n.style, { left: s.x + 'px', top: s.y + 'px', width: this.r * 1.9 + 'px' }); this.root.append(n); this.later(() => n.remove(), 2100); }
  showLook() { if (this.held) return; const s = this.spotAt(this.why.place), a = this.at; this.glow(this.why.place); this.stopHand(); const copy = this.lent = make('span', 'cl-flying is-lent'), w = this.r / RING.r; copy.append(pictureOf(HERE + 'glass.webp')); Object.assign(copy.style, { left: a.x - w * RING.x + 'px', top: a.y - w * RING.y + 'px', width: w + 'px' }); this.root.append(copy);
    const hx = a.x + w * .42, hy = a.y + w * .46, dx = s.x - a.x, dy = s.y - a.y; this.hand.hidden = false; this.glass.classList.add('is-lent-out'); Object.assign(this.hand.style, { left: hx - 34 + 'px', top: hy - 52 + 'px', width: '124px', height: '124px' }); const f = [{ transform: 'none', opacity: 0 }, { transform: 'none', opacity: 1, offset: .2 }, { transform: `translate(${dx}px,${dy}px)`, opacity: 1, offset: .65 }, { transform: `translate(${dx}px,${dy}px)`, opacity: 1, offset: .88 }, { transform: `translate(${dx}px,${dy}px)`, opacity: 0 }];
    this.shown = [this.move(this.hand, f, { duration: 2300, easing: 'ease-in-out' }), this.move(copy, f.map(q => ({ ...q, opacity: q.opacity * .75 })), { duration: 2300, easing: 'ease-in-out' })]; this.handOff = this.later(() => this.stopHand(), 2280); }
  /** The hand does it: taps the thing, carries it over, or rubs. What it carries goes with it. */
  point({ from, to = null, rub = false, along = null }) {
    this.stopHand(); const r = this.root.getBoundingClientRect(), a = from.getBoundingClientRect(); let x = a.left - r.left + a.width * .5, y = a.top - r.top + a.height * (rub ? .5 : .45); if (rub) { const s = this.at; x = s.x; y = s.y; }
    const hand = rub ? this.palm = pictureOf(HERE + 'hand.webp', 'next-hand cl-palm') : this.hand; if (rub) this.root.append(hand); hand.hidden = false; Object.assign(hand.style, { left: x - (rub ? 55 : 0) + 'px', top: y - (rub ? 55 : 0) + 'px', width: rub ? '120px' : '104px', height: rub ? '120px' : '104px' });
    const b = to?.getBoundingClientRect(), dx = b ? b.left - r.left + b.width / 2 - x : 0, dy = b ? b.top - r.top + b.height / 2 - y : 0, wide = this.r * .95, go = (px, py, s = .85) => `translate(${px}px,${py}px) scale(${s})`;
    const way = rub ? Array.from({ length: 25 }, (_, i) => [Math.cos(i * Math.PI / 4) * wide, Math.sin(i * Math.PI / 4) * wide * .65 + wide * .26]) : along ? along.map(([u, v]) => [(u - .5) * a.width, (v - .45) * a.height]) : null;
    const frames = way ? way.map(([px, py], i) => ({ transform: go(px, py), opacity: i && i < way.length - 1 ? 1 : 0 }))
      : b ? [{ transform: 'none', opacity: 0 }, { transform: go(0, 0), opacity: 1, offset: .25 }, { transform: go(dx, dy), opacity: 1, offset: .8 }, { transform: go(dx, dy, 1), opacity: 0 }]
        : [{ transform: 'none', opacity: 0 }, { transform: 'none', opacity: 1, offset: .2 }, { transform: 'scale(.8)', offset: .4 }, { transform: 'none', offset: .55 }, { transform: 'scale(.8)', offset: .75 }, { transform: 'none', opacity: 0 }];
    const ms = way ? 2800 : 2100; this.shown = [this.move(hand, frames, { duration: ms, easing: way ? 'linear' : 'ease-in-out' })];
    if (rub) this.shown.push(this.move(this.body, [{ transform: 'none' }, { transform: 'rotate(-2deg) scale(1.03,.98)' }, { transform: 'rotate(2deg)' }, { transform: 'none' }], { duration: 700, iterations: 4 }));
    if (b) { const copy = this.lent = make('span', 'cl-flying is-lent'), own = from.firstElementChild?.cloneNode(true); if (own) { own.style.cssText = 'width:100%;height:100%;object-fit:contain'; copy.append(own); } Object.assign(copy.style, { left: a.left - r.left + 'px', top: a.top - r.top + 'px', width: a.width + 'px', height: a.height + 'px' }); this.root.append(copy); this.shown.push(this.move(copy, [{ transform: 'none', opacity: 0 }, { transform: 'none', opacity: .9, offset: .25 }, { transform: go(dx, dy, 1), opacity: .9, offset: .8 }, { transform: go(dx, dy, .8), opacity: 0 }], { duration: ms, easing: 'ease-in-out' })); }
    this.handOff = this.later(() => this.stopHand(), ms - 20);
  }
  /** Gone the moment she touches anything. */
  stopHand() { clearTimeout(this.handOff?.id); this.timers.delete(this.handOff); this.hand.hidden = true; this.palm?.remove(); this.palm = null; this.glass.classList.remove('is-lent-out'); for (const m of this.shown || []) m?.cancel(); this.shown = null; this.lent?.remove(); this.lent = null; }
  stop() { this.alive = false; cancelAnimationFrame(this.raf); this.watch_?.disconnect(); this.listening?.stop(); this.closeUp?.stop(); this.closeUp = null; for (const job of this.timers) clearTimeout(job.id); this.home?.destroy?.(); this.mute?.destroy?.(); speech.cancel(); pics.clear(); }
}
export { PER_VISIT };
export const screen = {
  id: 'clinic',
  async mount(host) { clinic = new Clinic(host); await clinic.start(); },
  unmount() { clinic?.stop(); clinic = null; },
  beforeLeave: () => clinic?.checkpoint(),
  beforeBreak: () => clinic?.checkpoint(),
  busy: () => !!clinic?.closeUp?.page?.busy?.(), get room() { return clinic; },
  onBack() {
    if (clinic?.closeUp) { void clinic.leaveCare(); return; }
    if (clinic?.wall) { clinic.closeWall(); return; }
    if (clinic?.listening) { clinic.stopListening(); return; }
    void router.go('map', {}, { dir: 'right' });
  },
};
export default screen;
