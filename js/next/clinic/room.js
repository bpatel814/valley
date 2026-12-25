// Doctor Rayna's clinic (route `clinic`). Something is the matter with whoever sits on
// the bench, and what she sees can have two reasons (plan.js). Every tool works at any
// time: hear, feel and look, or go straight for the blanket. What she finds out stays
// where she can see it. The wrong help does something funny that is also a clue. There
// is no order to follow, nothing to fail, and nobody tells her what to do next.
import router, { homeButton, muteButton } from '../../world/router.js';
import { paintArrow } from '../../world/way-back.js';
import { prefersReducedMotion } from '../../world/scene.js';
import db from '../../state/db.js';
import sfx from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import { pictureOf } from '../entry.js';
import { carry } from '../carry.js';
import { note } from '../notes.js';
import { Patience } from '../patience.js';
import { CAUSES, FRIENDS, LOOK_TOOLS, HELP_TOOLS, PER_VISIT, BUSY, toolArt, cardArt, planVisit, tryHelp, nextStep, restoredClinic } from './plan.js';
import { openClaws, paintedPaw } from './claws.js';

export const CLINIC_SAVE = 'next:clinic:v1';
const ART = 'assets/art/final/', DOC = ART + 'doctor/';
const NAMES = { stethoscope: 'Listen', thermometer: 'Is he cold or warm?', earlight: 'Look with the light', blanket: 'A warm blanket', tissue: 'A tissue', snack: 'A mango', bandage: 'A bandage' };
const make = (tag, cls) => { const el = document.createElement(tag); if (cls) el.className = cls; return el; };
const press = (cls, label) => { const b = make('button', cls); b.type = 'button'; b.setAttribute('aria-label', label); return b; };
const RUB = 620; // how far her finger rubs his tummy before the bell comes up
const PAT = 130; // once she has heard it, a pat helps it up a little too
let clinic = null;

class Clinic {
  constructor(host) { this.host = host; this.alive = true; this.timers = new Set(); this.token = 0; this.patience = new Patience(5600, 8000); }
  later(fn, ms) { const id = setTimeout(() => { this.timers.delete(id); if (this.alive) fn(); }, ms); this.timers.add(id); return id; }
  wait(ms) { return new Promise(done => this.later(done, ms)); }
  move(el, frames, opts) { return prefersReducedMotion() ? null : el?.animate?.(frames, opts); }
  keep() { this.saving = (this.saving || Promise.resolve()).then(() => db.put('kv', CLINIC_SAVE, restoredClinic(this.save))).catch(e => console.info('[clinic] save skipped', e?.name)); return this.saving; }

  async start() {
    if (!document.getElementById('next-clinic-styles')) document.head.append(Object.assign(document.createElement('link'), { id: 'next-clinic-styles', rel: 'stylesheet', href: new URL('../../../css/next/clinic.css', import.meta.url).href }));
    this.save = restoredClinic(await db.get('kv', CLINIC_SAVE).catch(() => null)); if (!this.alive) return;
    if (this.save.now?.done >= this.save.now?.line.length) this.save.visits++;
    if (!this.save.now || this.save.now.done >= this.save.now.line.length) this.save.now = { line: planVisit(this.save), done: 0 };
    const root = this.root = make('main', 'next-clinic');
    this.rayna = press('cl-rayna', 'Doctor Rayna'); this.raynaPic = pictureOf(DOC + 'rayna-welcome.webp'); this.rayna.append(this.raynaPic); this.rayna.addEventListener('click', () => { sfx.play('pop'); this.hop(this.rayna); this.patience.fumble(); });
    this.queue = make('div', 'cl-queue'); this.queue.setAttribute('role', 'img'); this.queue.setAttribute('aria-label', 'Who is waiting');
    this.frame = make('div', 'cl-frame'); this.bench = make('div', 'cl-bench'); this.dark = make('div', 'cl-dark'); this.tray = make('div', 'cl-tray');
    this.hand = pictureOf(ART + 'ui/hand.webp', 'next-hand'); this.hand.hidden = true;
    this.home = homeButton(); this.mute = muteButton();
    const scene = make('div', 'cl-scene'); scene.append(pictureOf(DOC + 'room.webp', 'cl-back is-wide'), pictureOf(ART + 'next/clinic-tall.webp', 'cl-back is-tall'), this.frame);
    root.append(scene, this.queue, this.rayna, this.bench, this.dark, this.tray, this.hand);
    this.host.append(root, this.home, this.mute); this.layTray();
    const touch = e => { if (e.type === 'pointerdown' || e.buttons) { this.touched = performance.now(); this.patience.touch(); this.stopHand(); } };
    for (const type of ['pointerdown', 'pointermove']) root.addEventListener(type, touch, { capture: true });
    this.next(); this.watch();
  }

  layTray() {
    for (const [ids, cls] of [[LOOK_TOOLS, 'is-look'], [HELP_TOOLS, 'is-help']]) {
      const mat = make('div', 'cl-mat ' + cls);
      for (const id of ids) {
        const b = press('cl-tool', NAMES[id]); b.dataset.tool = id; b.append(pictureOf(toolArt(id)));
        carry(b, { start: () => sfx.play('tap'), over: (x, y) => this.onPatient(x, y) ? { el: this.body, x, y } : null,
          move: (x, y) => { if (id === 'earlight') this.shine(x, y); }, end: () => { if (id === 'earlight') this.later(() => this.shine(null), 500); },
          drop: at => { if (at) this.use(id, at); else if (id === 'earlight') this.shine(null); }, tap: () => this.use(id, null, b) });
        mat.append(b);
      }
      this.tray.append(mat);
    }
  }

  // ------------------------------------------------------------ who is on the bench
  get case() { return this.save.now?.line[this.save.now.done] || null; }
  next() {
    const c = this.case; this.token++; this.shine(null); this.stopHand(); this.pose('welcome'); this.bench.replaceChildren(); this.root.classList.remove('is-done');
    this.drawQueue(); if (!c) { this.finish(); return; }
    const f = FRIENDS[c.id], why = CAUSES[c.cause]; this.friend = f; this.why = why; this.cause = c.cause; this.root.classList.toggle('is-paw-turn', c.cause === 'claws'); this.found = false; this.solved = false; this.well = null; this.rubbed = 0; this.wrong = 0; this.looked = new Set();
    const p = this.patient = make('div', 'cl-patient' + (f.tall ? ' is-tall' : '')); p.dataset.id = c.id; p.dataset.sign = why.sign;
    this.body = make('div', 'cl-body'); this.pic = pictureOf(f.signs[why.sign], 'cl-pic'); this.pic.addEventListener('load', () => p.style.setProperty('--ratio', this.pic.naturalWidth / this.pic.naturalHeight), { once: false }); this.body.append(this.pic); p.append(this.body); this.bench.append(p);
    if (why.hides) {
      const thing = this.thing = press('cl-hidden', this.cause === 'spider' ? 'Squishy Spider' : 'The flower'); thing.dataset.kind = this.cause; thing.append(pictureOf(why.hides)); this.at(thing, f.ear); this.body.prepend(thing);
      carry(thing, { start: () => sfx.play('tap'), drop: () => this.take(), tap: () => this.take() });
    } else this.thing = null;
    if (this.cause === 'claws') {
      const paw = this.paw = press('cl-nibble', 'Look at her sore paw'); this.body.append(paw); this.admired = false;
      for (const el of [paw, p]) el.addEventListener('click', e => { if (el === paw || !e.target.closest('button')) this.claws(); });
    } else this.paw = null;
    this.rubbing(p);
    this.pic.decode?.().catch(() => {}).finally(() => { if (!this.alive) return; this.move(p, [{ translate: '46vw 0' }, { translate: '0 0' }], { duration: 760, easing: 'cubic-bezier(.3,.8,.4,1)' }); });
    this.act(true); this.loop();
  }
  at(el, [x, y]) { el.style.left = x + '%'; el.style.top = y + '%'; }
  /** What is the matter shows, again and again, but quietly after a few times. */
  act(loud) {
    const sign = this.why.sign, sound = { shiver: 'squeak', sneeze: 'mandir_choo', tummy: this.cause === 'bell' ? 'jingle' : 'bubble', owie: 'boing', nibble: 'nibble' }[sign];
    if (loud) sfx.play(sound);
    if (sign === 'sneeze') this.move(this.body, [{ transform: 'none' }, { transform: 'rotate(-7deg) scale(.97,1.05)', offset: .5 }, { transform: 'rotate(9deg) scale(1.05,.93)', offset: .66 }, { transform: 'none' }], { duration: 900, easing: 'ease-in-out' });
    if (sign === 'nibble' && !this.admired) this.move(this.body, Array.from({ length: 9 }, (_, i) => ({ transform: i % 2 ? 'translateY(1.5%) rotate(-1.2deg)' : 'none' })), { duration: 900 });
    if (sign === 'tummy') this.move(this.body, [{ transform: 'none' }, { transform: 'scale(1.06,.95)', offset: .3 }, { transform: 'scale(.97,1.04)', offset: .6 }, { transform: 'none' }], { duration: 620 });
  }
  loop() { const mine = this.token; let n = 0; const again = () => { if (this.token !== mine || this.solved) return; if (!document.hidden && performance.now() - (this.touched || 0) > 1600) { n++; this.act(n <= 3); } this.later(again, 4200); }; this.later(again, 4200); }
  drawQueue() {
    this.queue.replaceChildren();
    for (const [i, c] of this.save.now.line.entries()) { const spot = make('span', 'cl-wait' + (i < this.save.now.done ? ' is-well' : i === this.save.now.done ? ' is-now' : '')), f = FRIENDS[c.id]; spot.append(pictureOf(i < this.save.now.done ? f.well : f.signs[CAUSES[c.cause].sign])); this.queue.append(spot); }
  }
  hop(el, k = 1) { this.move(el, [{ transform: 'none' }, { transform: 'scale(1.06,.92)', offset: .2 }, { transform: `translateY(${-8 * k}%) scale(.97,1.05)`, offset: .5 }, { transform: 'none' }], { duration: 430, easing: 'ease-out' }); }
  onPatient(x, y) { if (!this.body?.isConnected) return false; const r = this.pic.getBoundingClientRect(); return x > r.left - 30 && x < r.right + 30 && y > r.top - 30 && y < r.bottom + 30; }
  /** A place on the patient's own picture, for her finger's position. */
  spotOf(x, y) { const r = this.pic.getBoundingClientRect(); return [Math.max(4, Math.min(96, (x - r.left) / r.width * 100)), Math.max(4, Math.min(96, (y - r.top) / r.height * 100))]; }
  near(a, b, reach) { const r = this.pic.getBoundingClientRect(); return Math.hypot((a[0] - b[0]) / 100 * r.width, (a[1] - b[1]) / 100 * r.height) < reach * r.height; }

  // -------------------------------------------------------------------- the tools
  /** She only cheers when somebody is better. Otherwise she leans in and looks. */
  pose(name) { clearTimeout(this.leaning); this.rayna.classList.toggle('is-leaning', name === 'listen'); this.raynaPic.src = DOC + `rayna-${name}.webp`; }
  leanIn(ms) { this.pose('listen'); this.leaning = this.later(() => { if (!this.solved) this.pose('welcome'); }, ms); }
  use(id, at, from) {
    if (!this.case || this.solved || this.well) return;
    if (from) this.fly(from, id);
    if (LOOK_TOOLS.includes(id)) { this.looked.add(id); this.leanIn(2600); this[id](); }
    else this.help(id, at ? this.spotOf(at.x, at.y) : null);
  }
  fly(from, id) { const a = from.getBoundingClientRect(), b = this.pic.getBoundingClientRect(), r = this.root.getBoundingClientRect(), copy = pictureOf(toolArt(id), 'cl-flying'); Object.assign(copy.style, { left: a.left - r.left + 'px', top: a.top - r.top + 'px', width: a.width + 'px', height: a.height + 'px' }); this.root.append(copy); const run = this.move(copy, [{ transform: 'none' }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height * .5 - a.top - a.height / 2}px)` }], { duration: 260, easing: 'ease-in' }); if (run) run.finished.finally(() => copy.remove()); else copy.remove(); }
  /** She hears it and sees it: a round window over the heart, or over a noisy tummy. */
  stethoscope() {
    this.body.querySelector('.cl-lens')?.remove(); const belly = this.why.sign === 'tummy', lens = make('span', 'cl-lens' + (belly ? ' is-tummy' : '')); lens.dataset.shows = belly ? this.why.tummy : 'heart'; this.at(lens, belly ? this.friend.tummy : this.friend.chest);
    if (!belly) { lens.append(pictureOf(ART + 'ui/heart.webp')); if (this.cause === 'spider') lens.classList.add('is-quick'); sfx.play(this.cause === 'spider' ? 'clinic_quick' : 'clinic_heart'); }
    else if (this.why.tummy === 'bell') { lens.append(pictureOf(ART + 'music-band/bell-v1.webp')); sfx.play('jingle'); this.found = true; }
    else { lens.append(pictureOf(toolArt('snack'))); sfx.play('bubble'); this.found = true; }
    this.body.append(lens); this.move(lens, [{ scale: '.2' }, { scale: '1.12', offset: .7 }, { scale: '1' }], { duration: 320 }); if (!belly) this.later(() => lens.remove(), 4200);
  }
  thermometer() {
    this.body.querySelector('.cl-therm')?.remove(); const t = make('span', 'cl-therm'); t.dataset.temp = this.why.temp; t.innerHTML = '<svg viewBox="0 0 60 190" aria-hidden="true"><path d="M18 20a12 12 0 0 1 24 0v106a27 27 0 1 1-24 0Z" fill="#fffaf0" stroke="#5a3a2c" stroke-width="5"/><g class="cl-therm-fill"><rect x="24" y="30" width="12" height="110" rx="6"/></g><circle cx="30" cy="150" r="18" class="cl-therm-bulb"/></svg>';
    this.at(t, this.friend.arm); this.body.append(t); sfx.play('slide_up');
    this.later(() => { if (!t.isConnected || this.solved) return; t.classList.add('is-read'); sfx.play('clinic_read'); if (this.why.temp !== 'warm') void speech.say(this.why.temp === 'cold' ? 'doctor_temp_cold' : 'doctor_temp_ok'); }, 900);
  }
  /** Tapped, the light goes to the ear by itself. Carried, it shines where she holds it. */
  earlight() {
    const r = this.pic.getBoundingClientRect(), [x, y] = this.friend.ear; this.shine(r.left + r.width * x / 100, r.top + r.height * y / 100);
    this.later(() => { this.shine(null); if (!this.thing && !this.solved) void speech.say('doctor_ears_ok'); }, 1500);
  }
  shine(x, y) {
    if (x === null || !this.root) { this.dark?.classList.remove('is-on'); return; }
    const r = this.root.getBoundingClientRect(); this.dark.style.setProperty('--x', x - r.left + 'px'); this.dark.style.setProperty('--y', y - r.top + 'px'); this.dark.classList.add('is-on');
    if (!this.thing || this.found) return; const b = this.thing.getBoundingClientRect(); if (Math.hypot(x - b.left - b.width / 2, y - b.top - b.height / 2) > Math.max(70, b.width * .9)) return;
    this.reveal();
  }
  reveal() { this.found = true; this.thing.classList.add('is-found'); this.body.append(this.thing); sfx.play(this.cause === 'spider' ? 'squeak' : 'twinkle'); this.move(this.thing, [{ scale: '.6' }, { scale: '1.25', offset: .5 }, { scale: '1' }], { duration: 420 }); }

  // --------------------------------------------------------------------- helping
  help(id, spot) {
    this.used = id;
    const result = tryHelp(this.cause, id);
    if (id === 'bandage') {
      // A bandage goes exactly where she puts it, on anybody. On the owie it is the right one.
      const where = spot || (this.why.sign === 'owie' && this.friend.spot) || this.friend.paw || [50, 40]; this.stick(where);
      if (result.better && this.near(where, this.friend.spot, .2)) { this.better(); return; }
      this.wrong++; this.leanIn(3200); this.later(() => { if (!this.solved) this.hop(this.body, .5); }, 300); return;
    }
    if (id === 'blanket') this.cover(); if (id === 'tissue') { sfx.play('whoosh'); this.hop(this.body, .4); } if (id === 'snack') { sfx.play('munch'); this.eat(); }
    if (result.better) { this.counts(); this.later(() => this.better(), id === 'blanket' ? 900 : 700); return; }
    this.wrong++; this.leanIn(4200); this.later(() => this.giveAway(result.clue), 950);
  }
  stick(spot) { const b = pictureOf(DOC + 'bandage.webp', 'cl-stuck'); this.at(b, spot); b.style.rotate = (this.wrong * 37 % 50) - 25 + 'deg'; this.body.append(b); sfx.play('clinic_strip'); this.move(b, [{ scale: '1.7' }, { scale: '.9' }, { scale: '1' }], { duration: 240 }); const all = this.body.querySelectorAll('.cl-stuck'); if (all.length > 6) all[0].remove(); }
  cover() { this.body.querySelector('.cl-cover')?.remove(); const c = this.blanket = make('span', 'cl-cover'); c.innerHTML = '<svg viewBox="0 0 200 130" preserveAspectRatio="none" aria-hidden="true"><path d="M22 20Q100-8 178 20q18 50 14 92-24 16-46 4-22 14-46 2-24 12-46-2-22 12-46-4Q4 70 22 20Z" fill="#6fb7d6" stroke="#234f68" stroke-width="5" stroke-linejoin="round"/><path d="M60 8v108M104 6v112M146 9v108M12 50h176M10 86h182" stroke="#8fd3c4" stroke-width="9" opacity=".75"/><path d="m100 38 7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2Z" fill="#ffd95e" stroke="#234f68" stroke-width="3"/></svg>'; this.body.append(c); sfx.play('patter'); this.move(c, [{ translate: '0 -60%', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 320, easing: 'ease-out' }); }
  eat() { const m = pictureOf(toolArt('snack'), 'cl-bite'); this.at(m, [50, 40]); this.body.append(m); this.move(m, [{ scale: '1.2' }, { scale: '.1', opacity: .6 }], { duration: 620, easing: 'ease-in' }); this.later(() => m.remove(), 600); this.hop(this.body, .4); }
  /** The wrong help shows her something about the real reason. */
  giveAway(clue) {
    if (this.solved) return;
    if (clue === 'legs') { sfx.play('squeak'); this.blanket?.classList.add('is-lifted'); if (!this.found) { this.thing.classList.add('is-peeking'); this.body.append(this.thing); } this.act(false); }
    else if (clue === 'blown') { this.act(true); const c = this.blanket; this.move(c, [{ transform: 'none' }, { transform: 'translate(90%,-110%) rotate(70deg)', opacity: 0 }], { duration: 640, easing: 'ease-out' }); this.later(() => c?.remove(), 560); }
    else if (clue === 'petals') { this.act(true); for (let i = 0; i < 6; i++) { const p = make('i', 'cl-petal'); this.at(p, this.friend.ear); this.body.append(p); this.move(p, [{ transform: 'none', opacity: 1 }, { transform: `translate(${(i - 2.5) * 46}px,${90 + i % 3 * 36}px) rotate(${i * 90}deg)`, opacity: 0 }], { duration: 1300, easing: 'ease-out' }); this.later(() => p.remove(), 1200); } }
    else if (clue === 'jingles') { sfx.play('jingle'); this.hop(this.body, 1.3); this.later(() => { if (!this.solved) { sfx.play('jingle'); this.hop(this.body, .8); } }, 520); }
    else if (clue === 'shares') { sfx.play('nibble'); if (!this.found) { this.thing.classList.add('is-peeking'); this.body.append(this.thing); } this.hop(this.thing, 2); }
    else this.act(true);
  }
  /** She found what was hiding and took it away. */
  take() {
    if (this.solved || !this.thing) return; const t = this.thing; t.disabled = true; this.found = true; t.classList.add('is-found', 'is-out'); sfx.play(this.cause === 'spider' ? 'boing' : 'pop');
    this.blanket?.remove(); this.better(this.cause === 'spider' ? 'hug' : 'last');
  }
  rubbing(p) {
    let from = null, giggled = 0, far = 0;
    p.addEventListener('pointerdown', e => { if (e.target.closest('button') || !e.isPrimary) return; from = [e.clientX, e.clientY]; far = 0; try { p.setPointerCapture(e.pointerId); } catch { /* gone */ } this.hop(this.body, .3); sfx.play('pop'); });
    p.addEventListener('pointermove', e => {
      if (!from || this.solved) return; const step = Math.hypot(e.clientX - from[0], e.clientY - from[1]); if (step < 4) return; from = [e.clientX, e.clientY]; far += step;
      if (!this.near(this.spotOf(e.clientX, e.clientY), this.friend.tummy, .3)) return; this.rubbed += Math.min(step, 60); this.bellUp();
      if (this.rubbed - giggled > 170) { giggled = this.rubbed; sfx.play(this.cause === 'bell' && giggled % 2 ? 'jingle' : 'giggle'); this.move(this.body, [{ transform: 'none' }, { transform: 'rotate(-3deg) scale(1.04,.97)' }, { transform: 'rotate(3deg)' }, { transform: 'none' }], { duration: 300 }); }
      if (this.cause === 'bell' && this.rubbed > RUB) this.popBell();
    });
    p.addEventListener('pointerup', e => {
      if (!from || this.solved || far > 24) return;
      // A tap. On its own it only makes him wobble, so a few of them bring the hand that shows what does work.
      this.patience.fumble(); if (this.cause !== 'bell' || !this.found || !this.near(this.spotOf(e.clientX, e.clientY), this.friend.tummy, .3)) return;
      this.rubbed += PAT; this.bellUp(); sfx.play('jingle'); if (this.rubbed > RUB) this.popBell();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) p.addEventListener(type, () => { from = null; });
  }
  /** The bell climbs in its round window as she rubs, so she can see it is working. */
  bellUp() { this.body.querySelector('.cl-lens[data-shows=bell]')?.style.setProperty('--up', Math.min(1, this.rubbed / RUB).toFixed(2)); }
  popBell() {
    if (this.solved) return; const bell = pictureOf(ART + 'music-band/bell-v1.webp', 'cl-popped'); this.at(bell, [50, 30]); this.body.append(bell); this.body.querySelector('.cl-lens')?.remove(); sfx.play('boing');
    this.move(bell, [{ transform: 'scale(.3)' }, { transform: 'translate(120%,-170%) scale(1) rotate(200deg)', offset: .5 }, { transform: 'translate(230%,170%) rotate(380deg)' }], { duration: 1000, easing: 'ease-in-out', fill: 'forwards' }); this.later(() => sfx.play('mandir_bell'), 900); this.better('bell');
  }

  // ------------------------------------------------------- the kitten and her claws
  claws() {
    if (this.solved || this.closeUp || this.admired || !this.paw) return; this.found = true; sfx.play('pop'); this.stopHand();
    this.closeUp = openClaws(this.root, { marks: this.save.claws, onChange: marks => { this.save.claws = marks; void this.keep(); }, onDone: ({ marks }) => { this.closeUp = null; this.save.claws = marks; void this.keep(); this.admire(marks); } });
  }
  /** She holds her paw up and looks. Then the wish to nibble comes back, as it does. */
  admire(marks) {
    const mine = this.token; this.admired = true; this.touched = performance.now(); this.paw.replaceChildren(paintedPaw(marks)); this.paw.classList.add('is-lovely'); this.pic.src = this.friend.well; sfx.play('twinkle'); this.hop(this.body, 1.2);
    this.later(() => { if (this.token !== mine) return; this.pic.src = this.friend.signs.nibble; this.move(this.paw, [{ transform: 'none' }, { transform: 'translateY(-46%)', offset: .4 }, { transform: 'translateY(-46%) rotate(-5deg)', offset: .75 }, { transform: 'translateY(-30%)' }], { duration: 1300, easing: 'ease-in-out', fill: 'forwards' }); sfx.play('shop_hmm'); }, 1700);
    this.later(() => { if (this.token !== mine) return; const box = make('div', 'cl-busy'); for (const b of BUSY) { const one = press('', b.label); one.append(pictureOf(b.art)); carry(one, { over: (x, y) => this.onPatient(x, y) ? { el: this.body } : null, start: () => sfx.play('tap'), drop: at => { if (at) this.busyPaws(b, box); }, tap: () => this.busyPaws(b, box) }); box.append(one); } this.root.append(box); this.busyBox = box; this.move(box, [{ translate: '0 -40px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 320, easing: 'ease-out' }); }, 3100);
  }
  /** A crunch, a squeeze or a ring: her paws have something better to do. */
  busyPaws(b, box) {
    if (this.solved || !box.isConnected) return; this.counts('claws'); box.remove(); this.busyBox = null; for (const a of this.paw.getAnimations?.() || []) a.cancel(); this.pic.src = this.friend.well;
    const toy = pictureOf(b.art, 'cl-toy' + (b.id === 'carrot' ? ' is-food' : '')); this.body.append(toy);
    for (const i of [0, 1, 2]) this.later(() => { if (!toy.isConnected) return; if (b.id === 'carrot') sfx.play(i === 1 ? 'leaf_bite' : 'cstagecrunch'); else if (!i) sfx.play(b.id === 'bell' ? 'paw_ring' : 'paw_squeeze'); else if (i === 2 && b.id === 'spider') sfx.play('pond_lip'); this.move(toy, b.id === 'carrot' ? [{ scale: '1' }, { scale: '.86', rotate: '6deg' }, { scale: '1' }] : b.id === 'bell' ? [{ rotate: '0deg' }, { rotate: '-24deg' }, { rotate: '24deg' }, { rotate: '0deg' }] : [{ scale: '1' }, { scale: '1.3 .6' }, { scale: '1' }], { duration: 380 }); if (b.id === 'carrot') toy.style.clipPath = `inset(0 0 0 ${(i + 1) * 24}%)`; this.hop(this.body, .4); }, i * 520);
    this.later(() => { toy.remove(); this.better('claws'); }, 1900);
  }

  // ----------------------------------------------------------------- all better
  /** The right thing is in the right place: that was her part, so they are well in the save already. */
  counts(how = '') {
    if (this.well) return; const c = this.well = this.case;
    this.save.cured++; if (!this.wrong) this.save.first++; this.save.last[this.why.sign] = this.cause; this.save.recent = [...this.save.recent, c.id].slice(-12); this.save.now.done++;
    this.save.done = note(this.save.done, { who: c.id, cause: this.cause, tool: how ? '' : this.used || '', ...(c.id === 'kitten' ? { marks: this.save.claws } : {}) }); void this.keep();
  }
  better(how = '') {
    if (this.solved) return; this.solved = true; const mine = ++this.token; this.counts(how); const c = this.well;
    this.shine(null); this.body.querySelectorAll('.cl-lens, .cl-therm').forEach(e => e.remove()); this.busyBox?.remove(); this.busyBox = null;
    this.patient.dataset.sign = 'well'; this.pic.src = this.friend.well; this.pose('joy'); sfx.play(this.friend.sound); this.hop(this.body, 1.5); this.hop(this.rayna);
    if (how === 'hug' && this.thing) { this.at(this.thing, [98, 74]); this.move(this.thing, [{ transform: 'none' }, { transform: 'translateY(-40%) rotate(-12deg)' }, { transform: 'none' }], { duration: 480, iterations: 3 }); this.later(() => { if (this.token === mine) { const h = pictureOf(ART + 'ui/heart.webp', 'cl-heart'); this.at(h, [86, 46]); this.body.append(h); sfx.play('kiss'); } }, 900); }
    if (how === 'last' && this.thing) { this.at(this.thing, [100, 60]); this.later(() => { if (this.token === mine) { sfx.play('mandir_choo'); this.move(this.thing, [{ transform: 'none' }, { transform: 'translate(160%,-220%) rotate(320deg)', opacity: 0 }], { duration: 700, fill: 'forwards' }); this.hop(this.body, 1.2); } }, 900); }
    if (this.why.line) this.later(() => { if (this.token === mine) void speech.say(this.why.line); }, 500);
    this.later(() => { if (this.token !== mine) return; const card = this.card(c, 'cl-card'); this.root.append(card); this.move(card, [{ transform: 'translate(-120%,90%) scale(.3) rotate(-14deg)', opacity: 0 }, { transform: 'scale(1.1) rotate(3deg)', opacity: 1, offset: .5 }, { transform: 'none' }], { duration: 700, easing: 'ease-out' }); this.later(() => { card.remove(); this.frame.replaceChildren(this.card(c)); }, 1200); }, 2100);
    this.drawQueue(); this.later(() => { if (this.token === mine) this.next(); }, 3900);
  }
  /** What they drew to say thank you. The kitten's is a print of the claws Rayna painted. */
  card(c, cls = '') { if (c.id !== 'kitten') return pictureOf(cardArt(c.id), cls); const el = make('span', 'cl-print ' + cls); el.append(paintedPaw(this.save.claws), pictureOf(ART + 'ui/heart.webp')); return el; }
  /** Everybody she helped, all together, and a door for the next four. */
  finish() {
    this.save.visits++; const line = this.save.now.line; this.save.now = null; void this.keep(); this.root.classList.add('is-done'); this.pose('joy'); sfx.play('cheer');
    const crowd = make('div', 'cl-crowd'); for (const [i, c] of line.entries()) { const f = FRIENDS[c.id], one = press('cl-friend' + (f.tall ? ' is-tall' : '') + (c.id === 'kitten' ? ' is-kitten' : ''), c.id); one.append(pictureOf(f.well)); if (c.id === 'kitten') { const held = make('span', 'cl-held'); held.append(paintedPaw(this.save.claws)); one.append(held); } one.addEventListener('click', () => { sfx.play(f.sound); this.hop(one, 1.3); }); crowd.append(one); this.later(() => this.hop(one, 1.3), 200 + i * 190); }
    const again = paintArrow(press('cl-again', 'More friends to help'), 'next'); again.addEventListener('click', () => { this.save.now = { line: planVisit(this.save), done: 0 }; void this.keep(); sfx.play('door'); again.remove(); this.next(); });
    this.bench.append(crowd); this.root.append(again);
  }

  // ------------------------------------ she has stopped: a small sign, then the move itself
  /** Everything that counts as getting further. A new one, and help starts again (patience.js). */
  get stage() { return [this.save.now?.done, this.found, this.looked.size, this.wrong, this.admired, !!this.busyBox, Math.floor(this.rubbed / 200), this.closeUp?.key || ''].join(':'); }
  watch() {
    let was = performance.now();
    const look = () => {
      const now = performance.now(), dt = Math.min(900, now - was); was = now;
      const busy = this.solved || !this.case || document.hidden || !!document.querySelector('.play-entry-cover, [role="dialog"], dialog[open]') || router.isMoving() || !!speech.isSpeaking?.();
      if (this.patience.tick(dt, this.case ? this.stage : '', busy)) this.hint();
      this.later(look, 300);
    };
    this.later(look, 300);
  }
  /** What would really help from here: which tool to look with, or what to do about what she found. */
  nextMove() {
    if (this.busyBox) return { from: this.busyBox.children[1], to: this.pic };
    if (this.closeUp) return this.closeUp.move();
    if (this.paw && !this.admired) return { from: this.paw };
    const step = nextStep(this.cause, this);
    if (step.hand === 'take') return { from: this.thing }; if (step.hand) return { from: this.pic, rub: true };
    return { from: this.tray.querySelector(`[data-tool="${step.tool}"]`), to: this.pic, ...step };
  }
  hint() {
    const m = this.nextMove(); if (!m?.from) return;
    // While there is something to find out, the tool only stirs at first. Finding out is hers.
    if (m.finding && this.patience.shown < 2) { this.act(false); this.move(m.from, [{ rotate: '0deg' }, { rotate: '-12deg' }, { rotate: '11deg' }, { rotate: '-6deg' }, { rotate: '0deg' }], { duration: 900 }); return; }
    this.point(m);
  }
  /** The hand does it: taps the thing, carries it over, or rubs. What it carries goes with it. */
  point({ from, to = null, rub = false, along = null }) {
    this.stopHand(); const r = this.root.getBoundingClientRect(), a = from.getBoundingClientRect(), x = a.left - r.left + a.width * .5, spot = rub ? this.friend.tummy[1] / 100 : .45, y = a.top - r.top + a.height * spot;
    this.hand.hidden = false; Object.assign(this.hand.style, { left: x + 'px', top: y + 'px', width: '84px', height: '84px' });
    const b = to?.getBoundingClientRect(), dx = b ? b.left - r.left + b.width / 2 - x : 0, dy = b ? b.top - r.top + b.height / 2 - y : 0, wide = Math.min(90, a.width * .2), go = (px, py, s = .85) => `translate(${px}px,${py}px) scale(${s})`;
    const way = rub ? Array.from({ length: 25 }, (_, i) => [Math.cos(i * Math.PI / 4) * wide, Math.sin(i * Math.PI / 4) * wide * .6]) : along ? along.map(([u, v]) => [(u - .5) * a.width, (v - spot) * a.height]) : null;
    const frames = way ? way.map(([px, py], i) => ({ transform: go(px, py), opacity: i && i < way.length - 1 ? 1 : 0 }))
      : b ? [{ transform: 'none', opacity: 0 }, { transform: go(0, 0), opacity: 1, offset: .25 }, { transform: go(dx, dy), opacity: 1, offset: .8 }, { transform: go(dx, dy, 1), opacity: 0 }]
        : [{ transform: 'none', opacity: 0 }, { transform: 'none', opacity: 1, offset: .2 }, { transform: 'scale(.8)', offset: .4 }, { transform: 'none', offset: .55 }, { transform: 'scale(.8)', offset: .75 }, { transform: 'none', opacity: 0 }];
    const ms = way ? 2800 : 2100; this.shown = [this.move(this.hand, frames, { duration: ms, easing: way ? 'linear' : 'ease-in-out' })];
    if (rub) this.shown.push(this.move(this.body, [{ transform: 'none' }, { transform: 'rotate(-2deg) scale(1.03,.98)' }, { transform: 'rotate(2deg)' }, { transform: 'none' }], { duration: 700, iterations: 4 }));
    if (b) { const copy = this.lent = make('span', 'cl-flying is-lent'), own = from.firstElementChild?.cloneNode(true); if (own) { own.style.cssText = 'width:100%;height:100%;object-fit:contain'; copy.append(own); } Object.assign(copy.style, { left: a.left - r.left + 'px', top: a.top - r.top + 'px', width: a.width + 'px', height: a.height + 'px' }); this.root.append(copy); this.shown.push(this.move(copy, [{ transform: 'none', opacity: 0 }, { transform: 'none', opacity: .9, offset: .25 }, { transform: go(dx, dy, 1), opacity: .9, offset: .8 }, { transform: go(dx, dy, .8), opacity: 0 }], { duration: ms, easing: 'ease-in-out' })); }
    this.handOff = this.later(() => this.stopHand(), ms - 20);
  }
  /** Gone the moment she touches anything. */
  stopHand() { clearTimeout(this.handOff); this.hand.hidden = true; for (const m of this.shown || []) m?.cancel(); this.shown = null; this.lent?.remove(); this.lent = null; }
  stop() { this.alive = false; this.closeUp?.close(); for (const id of this.timers) clearTimeout(id); this.home?.destroy?.(); this.mute?.destroy?.(); speech.cancel(); }
}
export { PER_VISIT };
export const screen = {
  id: 'clinic',
  async mount(host) { clinic = new Clinic(host); await clinic.start(); },
  unmount() { clinic?.stop(); clinic = null; },
  busy: () => false,
  onBack() { if (clinic?.closeUp) { clinic.closeUp.close(); clinic.closeUp = null; return; } void router.go('map', {}, { dir: 'right' }); },
};
export default screen;
