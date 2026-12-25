import { laughFor } from '../../audio/room-sounds.js';
// Ba's house (route `ba-house`). What she made matters here.
//  - A word she wrote, stuck on Dada or Ba, turns them into it. MAMA brings Mama in.
//    If she leaves Dada a cat, he is still a cat when she comes back.
//  - Her pictures hang where she hangs them. Hang one crooked and everybody tilts.
//  - What Ba or Dada bought at her shop is offered at the mandir first, then shared.
//  - She threads marigolds onto the toran and Ba counts with her, ek, be, tran, to twenty.
// The mandir is the one the old room has (js/world/mandir.js), untouched. Everybody is
// themselves for puja: tags come off before it opens and before anything is offered.
import router, { homeButton, muteButton } from '../../world/router.js';
import { openMandir } from '../../world/mandir.js';
import { paintWayBack } from '../../world/way-back.js';
import { addChristmasRoom } from '../../world/family-christmas.js';
import { prefersReducedMotion } from '../../world/scene.js';
import { personPose, PEOPLE } from '../../data/people.js';
import { christmasActive } from '../../data/season.js';
import { BA_LINES, baVoice } from '../../data/ba-phrases.js';
import { newestWith } from '../../state/gallery-newest.js';
import settings from '../../state/settings.js';
import session from '../../state/session.js';
import sfx from '../../audio/sfx.js';
import speech, { hasLocalLine } from '../../audio/speech.js';
import { marksSVG } from '../ink-paint.js';
import { loadShop } from '../shop/save.js';
import { goodArt, shopArt } from '../shop/plan.js';
import { BAG_FACE } from '../shop/layout.js';
import { printMarks } from '../shop/paper.js';
import { pictureOf } from '../entry.js';
import { whatHappens, tagsOut, nextWord, HOSTS, COMES, TORAN, toranSpot, poseArt, poseFor, POSE_SIZE } from './plan.js';
import { note } from '../notes.js';
import { Patience } from '../patience.js';
import { loadBa, saveBa, freshToran, herWords, foodFrom, MAX_WALL } from './save.js';
import { followAarti } from './aarti-light.js';
import { latestRangoli, paintRangoli } from '../rangoli/keep.js';
import { herMandir } from './mine.js';
import { sharePrasad } from './prasad.js';

const ART = 'assets/art/final/';
const FIRST_HINT_MS = 4200, HINT_EVERY_MS = 9500;
const make = (tag, cls) => { const el = document.createElement(tag); if (cls) el.className = cls; return el; };
const press = (cls, label) => { const b = make('button', cls); b.type = 'button'; b.setAttribute('aria-label', label); return b; };
const PENCIL = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 52 17 36 44 9q4-4 8 0l3 3q4 4 0 8L28 47Z" fill="#ffd34d" stroke="#5a3a2c" stroke-width="4" stroke-linejoin="round"/><path d="m12 52 5-16 11 11Z" fill="#ffe9cf" stroke="#5a3a2c" stroke-width="4" stroke-linejoin="round"/></svg>';
const LEAF = '<svg class="nb-leaf" viewBox="0 0 24 40" aria-hidden="true"><path d="M12 1C22 12 21 27 12 39 3 27 2 12 12 1Z" fill="#5aa64a" stroke="#2f6a33" stroke-width="2.4" stroke-linejoin="round"/><path d="M12 6v27" stroke="#2f6a33" stroke-width="1.6" opacity=".6"/></svg>';

let room = null;

class BaRoom {
  constructor(host, params) { this.host = host; this.fresh = String(params?.fresh || '').toUpperCase(); this.alive = true; this.timers = new Set(); this.urls = []; this.people = new Map(); this.turn = 0; this.busyUntil = 0; this.recorded = new Set(); this.told = new Map(); }
  later(fn, ms) { const id = setTimeout(() => { this.timers.delete(id); if (this.alive) fn(); }, ms); this.timers.add(id); return id; }
  wait(ms) { return new Promise(done => this.later(done, ms)); }
  get calm() { return prefersReducedMotion(); }
  move(el, frames, opts) { return this.calm ? null : el?.animate?.(frames, opts); }

  /** A family recording wins; otherwise the narrator. A line nobody has recorded stays quiet. */
  say(moment) {
    // One calm voice: any one thing is said twice at most in a visit, then it stays quiet.
    const times = this.told.get(moment) || 0; if (times >= 2) return Promise.resolve(); this.told.set(moment, times + 1);
    const key = baVoice(moment, this.recorded);
    return key ? speech.say(key) : Promise.resolve();
  }

  async start() {
    loadStyles();
    const ba = loadBa();
    const [state, words, shop, pictures] = await Promise.all([ba, herWords(), loadShop(), ba.then(s => newestWith(s.wall.map(p => p.id), 10)).catch(() => null),
      ...Object.keys(BA_LINES).filter(key => BA_LINES[key].speaker !== 'guide').map(async key => {
        if (await hasLocalLine(key)) this.recorded.add(key);
      })]);
    if (!this.alive) return;
    this.state = freshToran(state); this.words = words; this.shop = shop;
    this.pictures = (pictures || []).map(row => ({ id: String(row.key), src: this.sourceOf(row.png), page: row.kind === 'studio' ? row.document : null })); // newest first
    if (pictures) this.state.wall = this.state.wall.filter(p => this.pictures.some(q => q.id === p.id));
    this.state.visits++;
    const root = this.root = make('main', 'fh-room next-ba');
    root.append(pictureOf(ART + 'family-home/room.webp', 'nb-paint is-wide'), pictureOf(ART + 'next/ba-room-tall.webp', 'nb-paint is-tall'));
    this.wall = make('div', 'nb-wall'); this.toran = make('div', 'nb-toran'); this.floor = make('div', 'nb-floor'); this.rug = make('div', 'nb-rug');
    this.shrine = press('nb-shrine', 'Visit the mandir with Ba and Dada'); this.shrine.append(pictureOf(ART + 'family-home/ba-room-mandir.webp'));
    this.shrine.addEventListener('click', () => void this.toMandir());
    this.hand = pictureOf(ART + 'ui/hand.webp', 'next-hand'); this.hand.hidden = true;
    this.home = homeButton(); this.mute = muteButton();
    this.step = this.stepDoor(); root.append(this.wall, this.step, this.shrine, this.toran, this.floor, this.rug, this.hand);
    if (christmasActive(settings.get())) addChristmasRoom(root, false);
    this.host.classList.add('family-home', 'next-ba-host'); this.host.append(root, this.home, this.mute);
    const touch = e => { if (e.type === 'pointerdown' || e.buttons) { this.patience?.touch(); this.hand.hidden = true; } };
    for (const type of ['pointerdown', 'pointermove']) root.addEventListener(type, touch, { capture: true });
    for (const who of HOSTS) this.addPerson(who);
    if (this.state.guest) this.addPerson(this.state.guest.who, { here: true });
    for (const [who, worn] of Object.entries(this.state.worn)) this.become(who, worn.word, { quiet: true });
    this.hangAll(); this.drawToran(); this.lay(this.words.has(this.fresh) ? this.fresh : null);
    void saveBa(this.state);
    if (this.words.has(this.fresh)) this.later(() => { const who = HOSTS.find(h => !this.state.worn[h]) || 'dada', tag = this.rug.querySelector('.nb-tag'); this.hop(who); sfx.play('sparkle'); void this.say('stick'); if (tag) this.point(tag, this.people.get(who).b); }, 700);
    else this.hello();
    this.idle();
    this.turned = () => { for (const p of this.people.values()) this.fit(p); for (const s of this.slots || []) if (!s.key) { s.el.style.width = Math.min(s.w, this.root.clientWidth * .18) + 'px'; } this.rider?.destroy(); this.rider = null; clearTimeout(this.sitting); this.sitting = setTimeout(() => { if (this.alive) void this.sitOnOne(); }, 260); this.timers.add?.(this.sitting); }; addEventListener('resize', this.turned);
  }
  sourceOf(png) { if (!(png instanceof Blob)) return png; const url = URL.createObjectURL(png); this.urls.push(url); return url; }

  /** Ba looks up. If Dada is still a cat from last time, that comes first. */
  hello() {
    const left = Object.entries(this.state.worn)[0];
    if (left) {
      const [who, { word, day }] = left, other = who === 'ba' ? 'dada' : 'ba', did = whatHappens(word, who);
      this.later(() => { sfx.play(did.sound); this.hop(who); }, 700);
      this.later(() => { if (!this.state.worn[other]) this.pose(other, other === 'ba' ? 'huh' : 'squint', 1500); if (day !== session.today() && (word === 'CAT' || word === 'CHELLAR')) void this.say('still'); }, 1500);
    } else {
      this.later(() => { if (!this.state.worn.ba) this.pose('ba', 'kite-cheer', 1100); }, 350);
      // On her first visit the CAT tag is a loan from Ba, not a delivery.
      const brought = (this.words.size && !this.lent) || this.nextPicture() || this.food();
      this.later(() => void this.say(brought ? 'brought' : 'come'), 450);
    }
  }

  // ---------------------------------------------------------------- the family
  // Santa hats are painted on one pose only, so they blinked off whenever anybody moved.
  rest(who) { return personPose(who, 'standing'); }
  addPerson(who, { here = true } = {}) {
    const b = press('nb-person nb-person--' + (HOSTS.includes(who) ? who : 'guest'), PEOPLE.find(p => p.id === who)?.name || who);
    b.dataset.who = who;
    const body = make('span', 'nb-body'), img = pictureOf(this.rest(who)); body.append(img); b.append(body);
    const small = who === 'ishan' ? .56 : who === 'veer' ? .74 : 1; b.style.setProperty('--size', small);
    b.addEventListener('click', () => this.tapPerson(who));
    this.people.set(who, { who, b, body, img, small }); this.floor.append(b);
    if (!here) this.move(b, [{ translate: '60vw 0' }, { translate: '0 0' }], { duration: 900, easing: 'cubic-bezier(.3,.8,.4,1)' });
    return this.people.get(who);
  }
  show(p, src, size) { p.img.src = src; p.b.style.setProperty('--size', size); p.size = size; void p.img.decode?.().catch(() => {}).then(() => this.fit(p)); }
  /** Some poses are wide (a cat, a sleigh). Whoever stands near the edge steps in for them. */
  fit(p) {
    if (!this.alive || !p.img.naturalWidth || !p.b.isConnected) return;
    const room = this.root.clientWidth, half = p.b.offsetHeight * (p.size || p.small) * p.img.naturalWidth / p.img.naturalHeight / 2, x = p.b.offsetLeft + p.b.offsetWidth / 2, edge = 8;
    const shift = half * 2 > room - edge * 2 ? room / 2 - x : Math.max(edge + half - x, 0) + Math.min(room - edge - half - x, 0);
    p.body.style.left = shift + 'px'; p.body.style.right = -shift + 'px'; p.tag?.style.setProperty('--step', shift + 'px');
  }
  /** A pose for a moment, then back to whoever they are just now. */
  pose(who, name, ms = 1400) {
    const p = this.people.get(who); if (!p) return;
    const pose = poseFor(who, name); this.show(p, poseArt(who, pose), POSE_SIZE[who + '/' + pose] || p.small);
    clearTimeout(p.back); p.back = this.later(() => this.settle(who), ms);
  }
  settle(who) {
    const p = this.people.get(who); if (!p) return;
    const worn = this.state.worn[who], did = worn && whatHappens(worn.word, who);
    if (did?.kind === 'become') this.show(p, did.art, did.size); else this.show(p, this.rest(who), p.small);
  }
  hop(who, k = 1) { this.move(this.people.get(who)?.body, [{ transform: 'none' }, { transform: 'scale(1.06,.92)', offset: .2 }, { transform: `translateY(${-7 * k}%) scale(.97,1.05)`, offset: .5 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); }
  tapPerson(who) {
    if (this.dragged && performance.now() - this.dragged < 350) return;
    const worn = this.state.worn[who], did = worn && whatHappens(worn.word, who);
    if (did) { sfx.play(did.sound); this.hop(who, 1.4); return; }
    sfx.play(sfx.familyCue(who)); this.hop(who); void speech.say('word_' + PEOPLE.find(p => p.id === who).word);
    const heart = pictureOf(ART + 'ui/heart.webp', 'nb-heart'); this.people.get(who).b.append(heart);
    this.move(heart, [{ transform: 'translateY(10px) scale(.7)', opacity: .8 }, { transform: 'translateY(-60px)', opacity: 0 }], { duration: 950 }); this.later(() => heart.remove(), 900);
  }

  // ------------------------------------------------------------- a word on somebody
  tagFace(word, cls = '') {
    const face = make('span', 'nb-tagface ' + cls); face.dataset.word = word; const ink = marksSVG(this.words.get(word), { width: 1.35 });
    if (ink) face.innerHTML = ink; else face.append(Object.assign(make('b'), { textContent: word }));
    return face;
  }
  /** They wear it. `quiet` is for walking in on somebody she left like this. */
  become(who, word, { quiet = false } = {}) {
    const p = this.people.get(who), did = whatHappens(word, who); if (!p || did?.kind !== 'become') return;
    this.undress(who, { keep: true });
    this.state.worn[who] = { word, day: quiet ? this.state.worn[who]?.day || '' : session.today() };
    const tag = press('nb-worn', 'Take ' + word + ' off'); tag.append(this.tagFace(word)); tag.dataset.word = word;
    this.dragging(tag, { kind: 'worn', who, word }); p.b.after(tag); p.tag = tag; tag.classList.add('nb-worn--' + (HOSTS.includes(who) ? who : 'guest'));
    const turn = () => {
      this.show(p, did.art, did.size); p.b.dataset.move = did.move; p.b.classList.add('is-changed');
      if (did.prop) { p.prop = pictureOf(did.prop, 'nb-prop'); p.prop.dataset.at = did.at; p.body.append(p.prop); }
    };
    if (quiet) { turn(); return; }
    this.state.did = note(this.state.did, { what: 'word', who, word }); void saveBa(this.state);
    // They read it, it sinks in, and then it happens. The word is heard before the joke.
    sfx.play('pop'); this.move(tag, [{ scale: '1.5' }, { scale: '.92' }, { scale: '1' }], { duration: 260 });
    if (who === 'dada' || who === 'ba') this.pose(who, who === 'dada' ? 'squint' : 'huh', 1600);
    void speech.say('word_' + word);
    this.later(() => {
      if (this.state.worn[who]?.word !== word) return;
      clearTimeout(p.back); this.puff(p.body); turn(); sfx.play(did.sound);
      this.move(p.body, [{ transform: 'scale(.7,1.25)' }, { transform: 'scale(1.18,.86)', offset: .4 }, { transform: 'none' }], { duration: 460, easing: 'ease-out' });
      const other = HOSTS.find(h => h !== who && !this.state.worn[h]);
      if (other) this.later(() => { this.pose(other, other === 'ba' ? 'clapping' : 'laughing', 1700); this.hop(other); if (this.recorded.has('ba_oh')) void this.say('oh'); else sfx.play(laughFor(other)); }, 750);
    }, 820);
  }
  puff(el) {
    const at = this.box(el), cloud = make('span', 'nb-puff'); Object.assign(cloud.style, { left: at.x + at.w / 2 + 'px', top: at.y + at.h * .5 + 'px', width: at.h * .8 + 'px', height: at.h * .8 + 'px' });
    for (let i = 0; i < 7; i++) { const dot = make('i'); dot.style.setProperty('--a', i * 51 + 'deg'); cloud.append(dot); }
    this.root.append(cloud); this.later(() => cloud.remove(), 650);
  }
  undress(who, { keep = false } = {}) {
    const p = this.people.get(who); if (!p) return null;
    const word = this.state.worn[who]?.word || null; if (!keep) delete this.state.worn[who];
    p.tag?.remove(); p.tag = null; p.prop?.remove(); p.prop = null; delete p.b.dataset.move; p.b.classList.remove('is-changed');
    if (!keep) { clearTimeout(p.back); this.show(p, this.rest(who), p.small); }
    return word;
  }
  takeOff(who) {
    const word = this.undress(who); if (!word) return;
    sfx.play('whoosh'); this.puff(this.people.get(who).b); this.hop(who);
    if (who === 'dada') void this.say('back');
    void saveBa(this.state); this.lay(word);
  }
  /** She gave somebody a tag. */
  give(word, who) {
    const did = whatHappens(word, who); if (!did) return;
    if (did.kind === 'become') { this.become(who, word); this.lay(); return; }
    if (did.kind === 'comes') { void this.comeIn(word, did.guest); return; }
    if (did.kind === 'theirs') { this.lay(word); this.pose(who, 'cheer', 1500); this.hop(who, 1.5); sfx.play('cheer'); void speech.say('word_' + word); return; }
    // DADA on Ba: she reads it, points across, and the tag goes to the right person.
    this.pose(who, who === 'ba' ? 'huh' : 'squint', 800); void speech.say('word_' + word);
    this.later(() => { this.pose(who, 'ordering', 1200); sfx.play(laughFor(who)); }, 800);
    this.later(() => { this.pose(did.to, 'cheer', 1500); this.hop(did.to, 1.4); }, 1500);
    this.lay(word);
  }
  /** She wrote MAMA, so Mama comes. One visitor at a time. */
  async comeIn(word, who) {
    if (this.state.guest?.who === who) { this.pose(who, 'cheer', 1400); this.hop(who, 1.4); void speech.say('word_' + word); this.lay(word); return; }
    this.sendHome(); this.state.guest = { word, who }; this.state.did = note(this.state.did, { what: 'word', who, word }); void saveBa(this.state); this.lay();
    sfx.play('knock'); for (const h of HOSTS) if (!this.state.worn[h]) this.pose(h, 'looking', 900);
    await this.wait(750); if (this.state.guest?.who !== who) return;
    sfx.play('door'); this.addPerson(who, { here: false }); void speech.say('word_' + word);
    await this.wait(900); if (this.state.guest?.who !== who) return;
    this.pose(who, 'cheer', 1500); this.hop(who); sfx.play(sfx.familyCue(who)); for (const h of HOSTS) if (!this.state.worn[h]) this.hop(h);
  }
  sendHome() {
    const guest = this.state.guest; if (!guest) return;
    const p = this.people.get(guest.who); this.undress(guest.who); this.people.delete(guest.who); this.state.guest = null; clearTimeout(p?.back);
    if (!p) return;
    const gone = this.move(p.b, [{ translate: '0 0' }, { translate: '70vw 0' }], { duration: 800, easing: 'ease-in' });
    if (gone) { p.b.disabled = true; gone.finished.finally(() => p.b.remove()); } else p.b.remove();
  }

  // ------------------------------------------------------------------ her things
  worn() { return [...Object.values(this.state.worn).map(w => w.word), ...(this.state.guest ? [this.state.guest.word] : [])]; }
  nextPicture() { return this.pictures.find(p => !this.state.wall.some(w => w.id === p.id)) || null; }
  food() { return foodFrom(this.shop, this.state.eaten); }
  /** Lay out the rug: tags, a blank one, her newest picture, food from the shop, marigolds. */
  /** What lies on the rug keeps its place. Something she has used leaves its own gap, which
   * only soaks up a touch, and whatever comes next lies down in a gap of its kind. So nothing
   * ever slides under a finger that has just tapped. */
  settleRow(row) {
    const kind = el => ['nb-tag--blank', 'nb-tag', 'nb-more', 'nb-picture', 'nb-food', 'nb-flowers'].find(c => el.classList.contains(c)), key = el => kind(el) + (el.dataset.word || ''), order = ['nb-tag', 'nb-tag--blank', 'nb-more', 'nb-picture', 'nb-food', 'nb-flowers'];
    const slots = (this.slots || []).map(s => { const now = row.find(el => key(el) === s.key); return { ...s, w: s.el.offsetWidth || s.w, h: s.el.offsetHeight || s.h, el: now || null }; });
    for (const el of row) {
      if (slots.some(s => s.el === el)) continue; const mine = { key: key(el), kind: kind(el), el }, gap = slots.findIndex(s => !s.el && s.kind === mine.kind);
      if (this.slots) { el.classList.add('is-landing'); this.later(() => el.classList.remove('is-landing'), 700); } // not there a moment ago: she cannot have meant it
      if (gap >= 0) { slots[gap] = mine; continue; }
      const after = slots.findIndex(s => order.indexOf(s.kind) > order.indexOf(mine.kind)); slots.splice(after < 0 ? slots.length : after, 0, mine);
    }
    for (const s of slots) if (!s.el) { s.key = ''; s.el = make('span', 'nb-gap'); s.el.style.width = s.w + 'px'; s.el.style.height = s.h + 'px'; }
    this.slots = slots; this.rug.replaceChildren(...slots.map(s => s.el));
  }
  lay(fresh = null) {
    if (!this.root) return;
    const words = [...this.words.keys()]; if (fresh && words.includes(fresh)) this.turn = 0;
    const list = fresh ? [fresh, ...words.filter(w => w !== fresh)] : words, out = tagsOut(list, this.worn(), this.turn);
    const row = [];
    if (!words.length && !this.worn().includes('CAT')) { this.words.set('CAT', null); this.lent = true; out.push('CAT'); } // Ba lends her one to start with
    for (const word of out) {
      const b = press('nb-thing nb-tag', 'The word ' + word); b.dataset.word = word; b.append(this.tagFace(word)); this.dragging(b, { kind: 'word', word }); row.push(b);
      if (word === fresh) this.move(b, [{ translate: '0 -90px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 380, easing: 'ease-out' });
    }
    const blank = press('nb-thing nb-tag nb-tag--blank', 'Write another word'); blank.innerHTML = '<span class="nb-tagface">' + PENCIL + '</span>';
    blank.addEventListener('click', () => this.toWords()); row.push(blank);
    if (words.filter(w => !this.worn().includes(w)).length > 3) {
      const more = press('nb-thing nb-more', 'More words'); more.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="#fff6dc" stroke="#5a3a2c" stroke-width="4"/><path d="M44 24a15 15 0 1 0 3 13M46 14v12H34" fill="none" stroke="#6b8f3c" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      more.addEventListener('click', () => { this.turn++; sfx.play('patter'); this.slots = null; this.lay(); for (const [i, t] of [...this.rug.querySelectorAll('.nb-tag')].entries()) this.move(t, [{ translate: '0 30px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 260, delay: i * 45, fill: 'backwards' }); });
      row.push(more);
    }
    const next = this.nextPicture();
    if (next) { const b = press('nb-thing nb-picture', 'Hang my picture'); b.append(Object.assign(pictureOf(next.src), { draggable: false })); this.dragging(b, { kind: 'picture', id: next.id }); row.push(b); }
    const food = this.food();
    if (food) {
      const b = press('nb-thing nb-food', 'Food from my shop'), bag = make('span', 'nb-bag'), ink = make('canvas', 'nb-bag-ink');
      Object.assign(ink.style, { left: BAG_FACE.x * 100 + '%', top: BAG_FACE.y * 100 + '%', width: BAG_FACE.w * 100 + '%', height: BAG_FACE.h * 100 + '%' });
      bag.append(pictureOf(shopArt('bag')), ink); if (food.marks.length) printMarks(ink, food.marks, { width: 120, height: 78 });
      b.append(pictureOf(goodArt(food.good), 'nb-good'), bag); if (this.blessed) b.classList.add('is-blessed'); this.dragging(b, { kind: 'food', ...food }); row.push(b);
    }
    if (this.state.toran.n < TORAN) {
      const b = press('nb-thing nb-flowers', 'Marigolds for the toran');
      for (let i = 0; i < 3; i++) b.append(pictureOf(ART + 'family-home/mandir-flower.webp')); b.addEventListener('pointerdown', e => { if (e.button === 0) this.thread(); }); b.addEventListener('click', e => { if (e.detail === 0) this.thread(); }); row.push(b);
    }
    this.settleRow(row);
  }
  toWords() { if (router.isMoving()) return; sfx.play('sparkle'); const word = nextWord([...this.words].filter(([, ink]) => ink).map(([w]) => w)); void router.go('words-room', { from: 'ba-house', ...(word ? { word } : {}) }, { dir: 'left' }); }

  box(el) { const a = this.root.getBoundingClientRect(), b = el.getBoundingClientRect(); return { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height }; }
  inside(el, x, y, grow = 0) { const r = el.getBoundingClientRect(); return x > r.left - grow && x < r.right + grow && y > r.top - grow && y < r.bottom + grow; }
  /** Who or what is under her finger. People win over the wall behind them. */
  under(x, y, thing) {
    const near = [...this.people.values()].filter(p => p.b.isConnected && this.inside(p.b, x, y, 26)).sort((a, b) => { const m = p => { const r = p.b.getBoundingClientRect(); return Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2); }; return m(a) - m(b); })[0];
    if (thing.kind === 'food' && this.inside(this.shrine, x, y, 20)) return { shrine: true, el: this.shrine };
    if (thing.kind === 'picture') return this.inside(this.wall, x, y, 60) ? { wall: true, el: this.wall } : near ? { who: near.who, el: near.b } : null;
    return near ? { who: near.who, el: near.b } : null;
  }
  /** Carry it, or just tap it. Either way the thing she touched does something. */
  dragging(el, thing) {
    let start = null, hot = null;
    const clear = () => { hot?.classList.remove('is-hot'); hot = null; };
    el.addEventListener('pointerdown', e => {
      if (e.button > 0 || !e.isPrimary || start) return;
      start = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; try { el.setPointerCapture(e.pointerId); } catch { /* a pen may have gone */ }
      el.classList.add('is-held'); sfx.play('tap'); e.preventDefault();
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== start?.id) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y; if (Math.hypot(dx, dy) > 9) start.far = true;
      el.style.translate = dx + 'px ' + dy + 'px';
      const at = start.far ? this.under(e.clientX, e.clientY, thing)?.el : null; if (at !== hot) { clear(); hot = at || null; hot?.classList.add('is-hot'); }
    });
    const end = (e, cancelled) => {
      if (e.pointerId !== start?.id) return;
      const far = start.far, at = far && !cancelled ? this.under(e.clientX, e.clientY, thing) : null, from = el.style.translate; start = null; clear(); el.classList.remove('is-held'); this.dragged = performance.now();
      el.style.translate = ''; if (from && !at) this.move(el, [{ translate: from }, { translate: '0 0' }], { duration: 240, easing: 'ease-out' });
      if (!cancelled) this.drop(thing, at, far, { x: e.clientX, y: e.clientY }, el);
    };
    el.addEventListener('pointerup', e => end(e, false)); el.addEventListener('pointercancel', e => end(e, true)); el.addEventListener('lostpointercapture', e => end(e, true));
    el.addEventListener('click', e => { if (e.detail === 0 && performance.now() - (this.dragged || -999) > 400) this.drop(thing, null, false, null, el); });
  }
  drop(thing, at, far, point, el) {
    if (this.offering) return; // nobody is turned into anything during puja
    if (thing.kind === 'worn') { if (far && at?.who && at.who !== thing.who) { const word = this.undress(thing.who); this.give(word, at.who); } else this.takeOff(thing.who); return; }
    if (thing.kind === 'word') {
      // A tap finds somebody who is still themselves, Dada first: he loves this.
      const who = at?.who || (!far ? HOSTS.find(h => !this.state.worn[h]) || 'dada' : null); if (!who) return;
      const old = this.state.worn[who]?.word; if (old && !COMES[thing.word]) this.undress(who);
      if (!far) this.fly(el, this.people.get(who).b); this.give(thing.word, who); return;
    }
    if (thing.kind === 'picture') { if (!far || at?.wall) this.hang(thing.id, far ? point : null); else if (at?.who) { this.pose(at.who, 'looking', 1300); this.hop(at.who); void this.say('hang'); } return; }
    if (thing.kind === 'food') { if (this.blessed) { if (at?.who || !far) this.bite(at?.who || (this.lastBite === 'dada' ? 'ba' : 'dada')); } else if (at?.shrine) void this.offer(thing);
      // A tap carries it where it goes first, and Ba says why. Only a plate held out to somebody has to be shown.
      else if (!far) { void this.say('offer'); this.fly(el, this.shrine); void this.offer(thing); } else if (at?.who) this.firstBhagwan(at.who, el); }
  }
  /** A copy flies there, so a tap can be followed with the eye. */
  fly(el, to) {
    if (this.calm) return; const a = this.box(el), b = this.box(to), copy = el.cloneNode(true); copy.classList.add('nb-flying'); copy.inert = true;
    Object.assign(copy.style, { left: a.x + 'px', top: a.y + 'px', width: a.w + 'px', height: a.h + 'px', translate: '' }); this.root.append(copy);
    copy.animate([{ transform: 'none' }, { transform: `translate(${b.x + b.w / 2 - a.x - a.w / 2}px,${b.y + b.h * .45 - a.y - a.h / 2}px) rotate(-8deg) scale(.8)` }], { duration: 300, easing: 'ease-in' }).finished.finally(() => copy.remove());
  }

  // ------------------------------------------------------------------ her pictures
  hangAll() { this.wall.replaceChildren(); for (const p of this.state.wall) this.hangOne(p); void this.sitOnOne(); }
  /** One of her toys sits on the lines of her newest painting here, still, until she touches it. */
  async sitOnOne() {
    this.rider?.destroy(); this.rider = null; const pic = this.pictures.find(q => q.page?.strokes?.length && this.state.wall.some(w => w.id === q.id)); if (!pic) return;
    try {
      const [{ rideOnPicture }, { toyToday }] = await Promise.all([import('../paint/picture.js'), import('../paint/cast.js')]), b = this.wall.querySelector(`[data-key="${CSS.escape(pic.id)}"]`); if (!this.alive || !b || this.rider) return;
      this.rider = rideOnPicture(b, pic.page, { who: toyToday(session.today()), calm: this.calm }); if (this.rider) this.rider.key = pic.id;
    } catch { /* the picture hangs there all the same */ }
  }
  hangOne(spot) {
    const pic = this.pictures.find(q => q.id === spot.id); if (!pic) return null;
    const b = press('nb-hung', 'My picture'); b.append(pictureOf(pic.src)); Object.assign(b.style, { left: spot.x + '%', top: spot.y + '%', rotate: spot.tilt + 'deg' });
    b.dataset.key = spot.id; b.addEventListener('click', () => { this.swing(spot, b); if (this.rider?.key === spot.id) this.rider.go(); }); this.wall.append(b); return b;
  }
  hang(id, point) {
    const r = this.wall.getBoundingClientRect(), free = [[27, 27], [73, 33], [30, 74], [72, 77]][this.state.wall.length % 4];
    const x = point ? (point.x - r.left) / r.width * 100 : free[0], y = point ? (point.y - r.top) / r.height * 100 : free[1];
    // Where her hand lets go decides how it hangs: near an edge it hangs crooked.
    const spot = { id, x: Math.max(18, Math.min(82, x)), y: Math.max(20, Math.min(84, y)), tilt: point ? Math.max(-13, Math.min(13, (x - 50) / 3.2)) : -5 };
    this.state.wall = [...this.state.wall.filter(p => p.id !== id), spot].slice(-MAX_WALL); void saveBa(this.state);
    this.hangAll(); sfx.play('knock'); this.lay(); const b = this.wall.lastElementChild;
    this.move(b, [{ transform: 'scale(1.3)' }, { transform: 'scale(.95)' }, { transform: 'none' }], { duration: 300 });
    this.later(() => { this.look(spot.tilt); if (Math.abs(spot.tilt) > 7) void this.say('tilt'); else if (this.recorded.has('ba_wah')) void this.say('hang'); }, 380);
  }
  swing(spot, b) {
    const from = spot.tilt; spot.tilt = from > 0 ? -Math.max(6, from) : Math.max(6, -from); void saveBa(this.state); sfx.play('squeak');
    b.style.rotate = spot.tilt + 'deg'; this.move(b, [{ rotate: from + 'deg' }, { rotate: spot.tilt * 1.7 + 'deg' }, { rotate: spot.tilt * .5 + 'deg' }, { rotate: spot.tilt + 'deg' }], { duration: 620, easing: 'ease-out' });
    this.later(() => this.look(spot.tilt), 260);
  }
  /** Everybody tilts just as far as the picture does. */
  look(tilt) {
    for (const p of this.people.values()) this.move(p.body, [{ rotate: '0deg' }, { rotate: tilt * 1.5 + 'deg', offset: .25 }, { rotate: tilt * 1.5 + 'deg', offset: .75 }, { rotate: '0deg' }], { duration: 1700, easing: 'ease-in-out' });
    this.later(() => sfx.play('giggle'), 500);
  }

  // ----------------------------------------------------- first Bhagwan, then everybody
  /** Food offered to a person first: hands together, and they look to the mandir. */
  firstBhagwan(who, el) {
    for (const h of HOSTS) this.setDown(h); this.pose(who, 'namaste', 1900); void this.say('offer'); this.shrine.classList.add('is-calling'); sfx.play('mandir_bell'); this.later(() => this.shrine.classList.remove('is-calling'), 1900);
    this.move(el, [{ translate: '0 0' }, { translate: '0 -26px', offset: .4 }, { translate: '0 0' }], { duration: 520 }); this.point(el, this.shrine, 700);
  }
  setDown(who) { if (this.state.worn[who]) { this.undress(who); void saveBa(this.state); this.lay(); } }
  async offer(food) {
    if (this.offering) return; this.offering = true;
    for (const who of [...this.people.keys()]) this.setDown(who);
    this.state.offered++; void saveBa(this.state);
    this.lay(); const plate = pictureOf(goodArt(food.good), 'nb-offered'); this.shrine.append(plate); this.rug.querySelector('.nb-food')?.classList.add('is-away');
    for (const h of HOSTS) this.pose(h, 'namaste', 3400);
    sfx.play('mandir_bell'); this.shrine.classList.add('is-calling'); this.move(plate, [{ scale: '1.6', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 420 });
    await this.wait(1500); if (!this.alive) return; sfx.play('mandir_bell'); await this.wait(1500); if (!this.alive) return;
    this.offering = false; this.blessed = true; this.bites = 0; plate.remove(); this.shrine.classList.remove('is-calling'); this.lay();
    const back = this.rug.querySelector('.nb-food'); if (back) this.move(back, [{ translate: '0 -120px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 460, easing: 'ease-out' }); void this.say('share');
  }
  /** Prasad goes round: a bite each, and the last one is hers. */
  bite(who) {
    const food = this.food(); if (!food) return; this.lastBite = who; this.bites = (this.bites || 0) + 1;
    this.setDown(who); this.pose(who, who === 'dada' ? 'puff' : 'tasting', 1300); sfx.play('munch'); this.hop(who, .6);
    const el = this.rug.querySelector('.nb-food'); el?.style.setProperty('--left', String(Math.max(0, 1 - this.bites * .3)));
    if (this.bites < 3) return;
    this.state.eaten = food.at; this.blessed = false; this.bites = 0; void saveBa(this.state);
    this.later(() => { this.lay(); for (const h of HOSTS) if (!this.state.worn[h]) { this.pose(h, 'cheer', 1300); this.hop(h); } sfx.play('cheer'); }, 900);
  }

  // ------------------------------------------------------------------- the toran
  drawToran() {
    this.toran.replaceChildren();
    const line = Array.from({ length: 61 }, (_, i) => { const s = toranSpot(i / 60 * TORAN - .5); return (i ? 'L' : 'M') + s.x.toFixed(2) + ' ' + s.y.toFixed(2); }).join('');
    this.toran.innerHTML = '<svg class="nb-thread" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="' + line + '" fill="none" stroke="#8a5a34" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>';
    for (let i = 0; i < TORAN; i++) { const s = toranSpot(i), slot = make('span', 'nb-slot'); Object.assign(slot.style, { left: s.x + '%', top: s.y + '%' }); slot.innerHTML = LEAF; if (i < this.state.toran.n) slot.append(this.flower()); this.toran.append(slot); }
    this.toran.setAttribute('role', 'img'); this.toran.setAttribute('aria-label', this.state.toran.n + ' of 20 marigolds');
  }
  flower() { return pictureOf(ART + 'family-home/mandir-flower.webp', 'nb-flower'); }
  thread() {
    if (this.state.toran.n >= TORAN) return; const n = ++this.state.toran.n; this.state.toran.day = session.today(); void saveBa(this.state);
    const slot = this.toran.querySelectorAll('.nb-slot')[n - 1], from = this.rug.querySelector('.nb-flowers'), f = this.flower(); slot.append(f);
    if (from) { const a = this.box(from), b = this.box(slot); this.move(f, [{ translate: `${a.x + a.w / 2 - b.x - b.w / 2}px ${a.y - b.y}px`, scale: '1.8' }, { translate: '0 0', scale: '1' }], { duration: 340, easing: 'cubic-bezier(.3,.7,.4,1)' }); this.move(from, [{ scale: '1' }, { scale: '.86' }, { scale: '1' }], { duration: 180 }); }
    // Ba counts. The number stands up where the flower landed; her own voice when it is recorded.
    const num = Object.assign(make('b', 'nb-count'), { textContent: String(n) }); const at = this.box(slot); Object.assign(num.style, { left: at.x + at.w / 2 + 'px', top: at.y + at.h + 'px' }); this.root.append(num);
    this.root.querySelectorAll('.nb-count').forEach(old => { if (old !== num) old.remove(); }); this.later(() => num.remove(), 1100);
    void speech.say(this.recorded.has('ba_ginti_' + n) ? 'ba_ginti_' + n : 'gu_count_' + n);
    this.setCount('ba');
    this.toran.setAttribute('aria-label', n + ' of 20 marigolds');
    if (n < TORAN) return;
    this.state.torans++; this.state.did = note(this.state.did, { what: 'toran' }); void saveBa(this.state);
    this.later(() => {
      if (!speech.isSpeaking()) {
        if (this.recorded.has('ba_toran')) void this.say('toran');
        else sfx.play('mandir_bell');
      }
      this.toran.classList.add('is-done'); this.petals();
      for (const h of HOSTS) if (!this.state.worn[h]) this.pose(h, h === 'ba' ? 'garba' : 'laughing', 2600);
      this.lay();
    }, 1150);
    this.later(() => this.toran.classList.remove('is-done'), 4200);
  }
  setCount(who) { if (this.state.worn[who]) { this.hop(who, .7); return; } this.pose(who, 'clapping', 700); this.hop(who, .7); }
  petals() { if (this.calm) return; for (let i = 0; i < 16; i++) { const p = make('i', 'nb-petal'); p.style.left = 8 + i * 5.4 + '%'; p.style.animationDelay = (i * 7 % 16) * 70 + 'ms'; this.root.append(p); this.later(() => p.remove(), 3800); } }

  /** Out to the step, where her rangoli lies. It shows here too, just as she left it. */
  stepDoor() {
    const b = press('nb-step', 'Make a rangoli on the step'), mat = make('canvas', 'nb-step-mat'), bowls = make('span', 'nb-step-bowls');
    for (const c of ['pink', 'yellow', 'blue']) bowls.append(pictureOf(ART + 'next/rangoli/bowl-' + c + '.webp')); b.append(mat, bowls);
    b.addEventListener('click', () => { if (router.isMoving() || this.offering) return; sfx.play('door'); void router.go('rangoli', {}, { dir: 'right' }); });
    void latestRangoli().then(r => { if (r && this.alive) { b.classList.add('has-mat'); paintRangoli(mat, r, { size: 220 }); } }).catch(() => {});
    return b;
  }

  // ------------------------------------------------------------------- the mandir
  async toMandir() {
    if (this.mandir || this.offering || !this.alive) return;
    for (const who of [...this.people.keys()]) this.setDown(who);
    speech.cancel(); clearInterval(this.idling); this.hand.hidden = true;
    const from = this.shrine.getBoundingClientRect(); this.mandir = openMandir(this.host, () => this.fromMandir(), { from });
    const stage = this.host.querySelector('.mandir-room'); paintWayBack(stage?.querySelector('.mandir-back'), 'ba-room'); this.light = followAarti(stage); this.hers = herMandir(stage);
    // The aarti is finished: once a day it goes in her book.
    if (stage && !stage.classList.contains('mandir-complete')) new MutationObserver((_, eye) => { if (!stage.classList.contains('mandir-complete')) return; eye.disconnect(); if ((this.state.did || []).some(n => n.what === 'aarti' && session.today(n.at) === session.today())) return; this.state.did = note(this.state.did, { what: 'aarti' }); void saveBa(this.state); }).observe(stage, { attributes: true, attributeFilter: ['class'] });
    this.later(() => { if (this.mandir) this.root.hidden = true; }, this.calm ? 0 : 560);
  }
  fromMandir() {
    if (!this.mandir || this.mandir.holding()) return; sfx.play('door'); const finished = Number(this.host.querySelector('.mandir-room')?.dataset.done) || 0; this.root.hidden = false; this.light?.stop(); this.light = null; this.hers?.stop();
    this.mandir.close({ to: this.shrine.getBoundingClientRect() }); this.mandir = null; this.idle();
    // The aarti is done, so there is prasad, once for each puja.
    if (finished > (this.shared || 0)) { this.shared = finished; this.later(() => { if (!this.mandir && !this.offering) this.prasad = sharePrasad(this, finished, () => { this.prasad = null; }); }, 900); }
  }

  // --------------------------------------------------------- nobody touching: a hand shows, less and less often
  idle() {
    clearInterval(this.idling); let was = performance.now(); const p = this.patience ||= new Patience(FIRST_HINT_MS, HINT_EVERY_MS); p.touch();
    this.idling = setInterval(() => {
      if (!this.alive) return; const now = performance.now(), dt = Math.min(900, now - was); was = now;
      const busy = document.hidden || !!this.mandir || !!this.offering || !!document.querySelector('.play-entry-cover, [role="dialog"]') || router.isMoving() || !!speech.isSpeaking?.() || !!this.rug.querySelector('.is-held');
      // Anything given, hung, eaten or threaded is a step on: the hand has something new to show.
      const { worn, wall, toran, guest } = this.state, key = [Object.values(worn).map(w => w.word), guest?.who, wall.length, toran.n, this.blessed, this.bites, this.words.size].join(':');
      if (p.tick(dt, key, busy)) this.hint();
    }, 400);
  }
  hint() {
    const tag = this.rug.querySelector('.nb-tag[data-word]'), blank = this.rug.querySelector('.nb-tag--blank'), who = HOSTS.find(h => !this.state.worn[h]), food = this.rug.querySelector('.nb-food'), picture = this.rug.querySelector('.nb-picture'), flowers = this.rug.querySelector('.nb-flowers');
    const ideas = [tag && who && [tag, this.people.get(who).b], picture && [picture, this.wall], food && (this.blessed ? [food, this.people.get('ba').b] : [food, this.shrine]), flowers && [flowers, this.toran]].filter(Boolean);
    if (blank && !ideas.length) ideas.push([blank, blank]);
    const [from, to] = ideas[(this.hinted = (this.hinted ?? -1) + 1) % ideas.length] || []; if (from) this.point(from, to);
  }
  point(from, to, delay = 0) {
    this.later(() => {
      if (!from.isConnected) return; const a = this.box(from), b = this.box(to), x = a.x + a.w * .5, y = a.y + a.h * .4; this.hand.hidden = false; Object.assign(this.hand.style, { left: x + 'px', top: y + 'px', width: '84px', height: '84px' });
      const dx = b.x + b.w / 2 - x, dy = b.y + b.h * .5 - y;
      this.move(this.hand, [{ transform: 'none', opacity: 0 }, { transform: 'scale(.85)', opacity: 1, offset: .2 }, { transform: `translate(${dx}px,${dy}px) scale(.85)`, opacity: 1, offset: .75 }, { transform: `translate(${dx}px,${dy}px)`, opacity: 0 }], { duration: 1900, easing: 'ease-in-out' });
      this.later(() => { this.hand.hidden = true; }, 1880);
    }, delay);
  }

  back() {
    if (this.mandir) { this.fromMandir(); return; }
    const christmas = this.root?.querySelector('.fh-xmas-back'); if (christmas) { christmas.click(); return; }
    void router.go('map', {}, { dir: 'right' });
  }
  stop() {
    this.alive = false; clearInterval(this.idling); this.rider?.destroy(); this.rider = null; removeEventListener('resize', this.turned); for (const id of this.timers) clearTimeout(id); this.light?.stop(); this.hers?.stop(); this.mandir?.close(); this.mandir = null; for (const url of this.urls) URL.revokeObjectURL(url);
    this.home?.destroy?.(); this.mute?.destroy?.(); speech.cancel(); this.host.classList.remove('family-home', 'next-ba-host');
  }
}

function loadStyles() {
  for (const [id, href] of [['family-home-styles', '../../../css/family-home.css'], ['next-ba-styles', '../../../css/next/ba.css']]) {
    if (document.getElementById(id)) continue;
    document.head.append(Object.assign(document.createElement('link'), { id, rel: 'stylesheet', href: new URL(href, import.meta.url).href }));
  }
}

export const screen = {
  id: 'ba-house',
  async mount(host, params) { room = new BaRoom(host, params); await room.start(); },
  unmount() { room?.stop(); room = null; },
  onBack() { room?.back(); },
  busy: () => !!room?.mandir?.holding(), breakBusy: () => !!room?.mandir?.holding() || !!room?.offering,
  beforeLeave: () => !room?.mandir?.holding(),
  get room() { return room; },
};
export default screen;
