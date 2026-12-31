import { laughFor } from '../../audio/room-sounds.js';
// Ba's house (route `ba-house`). What she made matters here.
//  - A word she wrote, stuck on Dada or Ba, turns them into it. MAMA brings Mama in.
//    If she leaves Dada a cat, he is still a cat when she comes back.
//  - Her pictures hang where she hangs them. Hang one crooked and everybody tilts.
//  - What Ba or Dada bought at her shop is offered at the mandir first, then shared.
//  - She threads marigolds onto the toran and Ba counts with her, ek, be, tran, to twenty.
// One thing at a time (wish.js): Ba or Dada thinks of something, it shows in a cloud beside them, and
// only what it takes lies on the rug. Everything else of hers waits in the basket, one tap away.
// The new mandir keeps her plate waiting until she chooses to share it. Everybody is
// themselves for puja: tags come off before it opens and before anything is offered.
import router, { homeButton, muteButton } from '../../world/router.js';
import { openMandir } from '../mandir/aarti/room.js';
import { herCards } from '../words/save.js';
import { askFor, tagsFor } from '../words/word-ladder.js';
import { PICTURES, wordKey } from '../words/book.js';
import { FAMILY as CHANGES } from '../words/hand.js';
import { idleClock, QUIET } from '../timing.js';
import { recoverAarti } from '../mandir/aarti/save.js';
import * as voice from '../voice.js';
import { paintWayBack } from '../../world/way-back.js';
import { prefersReducedMotion } from '../../world/scene.js';
import { personPose, PEOPLE } from '../../data/people.js';
import { BA_SAY, baVoice } from '../../data/ba-phrases.js';
import { newestWith } from '../../state/gallery-newest.js';
import session from '../../state/session.js';
import sfx from '../../audio/sfx.js';
import { PHRASES } from '../../data/phrases.js';
import speech, { hasLocalLine, hasOwnLine, useFamilyLine } from '../../audio/speech.js';
import { marksSVG } from '../ink-paint.js';
import { loadShopView as loadShop } from '../business/save-day.js';
import { goodArt, shopArt } from '../shop/plan.js';
import { BAG_FACE } from '../shop/layout.js';
import { printMarks } from '../shop/paper.js';
import { pictureOf } from '../entry.js';
import { canDo, whatHappens, tagsOut, nextWord, HOSTS, COMES, TORAN, toranSpot, poseArt, poseFor, POSE_SIZE } from './plan.js';
import { note } from '../notes.js';
import { Patience } from '../patience.js';
import { loadBa, saveBa, plateReady, freshToran, herWords, foodFrom, MAX_WALL } from './save.js';
import { nextWish, askedToday, errandDone, TEN } from './wish.js';
import { wordPicture, readyPicture } from '../word-picture.js';
import { loadRangoli, onTheStep, paintRangoli } from '../rangoli/keep.js';
import { PATTERNS, ringDots, pathThrough, turn } from '../rangoli/plan.js';
import { herMandir } from './mine.js';
import { sharePrasad, whoComes } from './prasad.js';

const ART = 'assets/art/final/';
const FIRST_HINT_MS = 4200, HINT_EVERY_MS = 9500;
const make = (tag, cls) => { const el = document.createElement(tag); if (cls) el.className = cls; return el; };
const press = (cls, label) => { const b = make('button', cls); b.type = 'button'; b.setAttribute('aria-label', label); return b; };
const PENCIL = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 52 17 36 44 9q4-4 8 0l3 3q4 4 0 8L28 47Z" fill="#ffd34d" stroke="#5a3a2c" stroke-width="4" stroke-linejoin="round"/><path d="m12 52 5-16 11 11Z" fill="#ffe9cf" stroke="#5a3a2c" stroke-width="4" stroke-linejoin="round"/></svg>';
const LEAF = '<svg class="nb-leaf" viewBox="0 0 24 40" aria-hidden="true"><path d="M12 1C22 12 21 27 12 39 3 27 2 12 12 1Z" fill="#5aa64a" stroke="#2f6a33" stroke-width="2.4" stroke-linejoin="round"/><path d="M12 6v27" stroke="#2f6a33" stroke-width="1.6" opacity=".6"/></svg>';

let room = null, dreamt = null;
/** A small rangoli to dream of: the first pattern she learns, in two powders. */
const dreamMat = () => dreamt ||= { fold: PATTERNS[0].fold, lit: false, marks: PATTERNS[0].rings.slice(0, 2).flatMap((ring, i) => [{ k: 'line', c: ['pink', 'blue'][i], w: 26, p: pathThrough(ringDots(ring, PATTERNS[0].fold), 8, PATTERNS[0].fold).map(q => [q.x, q.y]) }, ...(i ? [] : [{ k: 'fill', c: 'yellow', of: 0 }])]) };

class BaRoom {
  constructor(host, params) { this.host = host; this.shareNow = params?.visit === 'prasad'; this.direct = params?.visit === 'mandir'; this.requestedWord = params?.requestedWord; this.fresh = String(params?.fresh || '').toUpperCase(); this.alive = true; this.timers = new Set(); this.urls = []; this.people = new Map(); this.turn = 0; this.busyUntil = 0; this.recorded = new Set(); this.told = new Map(); this.wish = null; this.open = false; }
  later(fn, ms) { const id = setTimeout(() => { this.timers.delete(id); if (this.alive) fn(); }, ms); this.timers.add(id); return id; }
  wait(ms) { return new Promise(done => this.later(done, ms)); }
  get calm() { return prefersReducedMotion(); }
  move(el, frames, opts) { return this.calm ? null : el?.animate?.(frames, opts); }

  /** Start with the family's recording, then the matching guide in Gujarati or English. */
  say(moment) {
    // One calm voice: any one thing is said twice at most in a visit, then it stays quiet.
    if (this.mandir) return Promise.resolve();
    const times = this.told.get(moment) || 0; if (times >= 2) return Promise.resolve(); this.told.set(moment, times + 1);
    const key = baVoice(moment, this.recorded);
    return key ? voice.answer(key) : Promise.resolve();
  }

  async start() {
    loadStyles();
    await recoverAarti();
    const ba = loadBa();
    const [state, words, shop, mat, pictures] = await Promise.all([ba, herWords(), loadShop(), loadRangoli().then(s => onTheStep(s, session.today(), at => session.today(at))).catch(() => null), ba.then(s => newestWith(s.wall.map(p => p.id), 10)).catch(() => null),
      ...Object.entries(BA_SAY).map(async ([moment, [key, english]]) => {
        if (moment === 'brought' && !(await hasLocalLine(key))) {
          // Either a recorded question or Ba's own welcome beats a stock question.
          if (await hasLocalLine(english)) { this.recorded.add(english); return; }
          if (await hasLocalLine('ba_come')) return;
        }
        if (await useFamilyLine(key, moment === 'come' ? 'grandma_hello' : english)) this.recorded.add(key);
      })]);
    if (!this.alive) return;
    this.lesson = router.registered().includes('words-room') ? { askFor,tagsFor } : null;
    // A newer shelf can stay closed. Her old cards, the shrine and the step still work.
    const cards = this.lesson ? await herCards().catch(() => new Map()) : new Map();
    if (!this.alive) return;
    this.state = freshToran(state);
    this.words = new Map([...cards].filter(([word]) => canDo(word)));
    for (const [word, ink] of words) if (!this.words.has(word)) this.words.set(word, ink);
    this.shop = shop; this.mat = mat; this.state.asked = askedToday(this.state.asked, session.today());
    this.pictures = (pictures || []).map(row => ({ id: String(row.key), src: this.sourceOf(row.png), page: row.kind === 'studio' ? row.document : null })); // newest first
    if (pictures) this.state.wall = this.state.wall.filter(p => this.pictures.some(q => q.id === p.id));
    this.state.visits++;
    const root = this.root = make('main', 'fh-room next-ba');
    root.append(pictureOf(ART + 'family-home/room.webp', 'nb-paint is-wide'), pictureOf(ART + 'next/ba-room-tall.webp', 'nb-paint is-tall'));
    this.wall = make('div', 'nb-wall'); this.toran = make('div', 'nb-toran'); this.floor = make('div', 'nb-floor'); this.rug = make('div', 'nb-rug');
    this.shrine = press('nb-shrine', 'Visit the mandir with Ba and Dada'); this.shrine.append(pictureOf(ART + 'family-home/ba-room-mandir.webp'));
    this.shrine.addEventListener('click', () => void this.toMandir());
    this.hand = pictureOf(ART + 'ui/hand.webp', 'next-hand'); this.hand.hidden = true;
    this.home = homeButton(); this.mute = muteButton(); this.basket = this.makeBasket();
    this.step = this.stepDoor(); root.append(this.wall, this.step, this.shrine, this.toran, this.floor, this.rug, this.basket, this.hand);
    this.step.style.minHeight = '88px';
    if (router.registered().includes('ba-roof')) {
      const roof = press('nb-roof', 'Go upstairs to fly kites');
      roof.dataset.room = 'ba-roof';
      roof.append(pictureOf(ART + 'next/kites/stairs.webp'));
      roof.addEventListener('click', () => {
        if (!this.offering && !router.isMoving()) void router.go('ba-roof', { from:'ba-house' });
      });
      root.append(roof);
    }
    this.host.classList.add('family-home', 'next-ba-host'); this.host.append(root, this.home, this.mute);
    const touch = e => { if (e.type === 'pointerdown' || e.buttons) { this.patience?.touch(); this.hand.hidden = true; } };
    for (const type of ['pointerdown', 'pointermove']) root.addEventListener(type, touch, { capture: true });
    for (const who of HOSTS) this.addPerson(who);
    if (this.state.guest) this.addPerson(this.state.guest.who, { here: true });
    for (const [who, worn] of Object.entries(this.state.worn)) this.become(who, worn.word, { quiet: true });
    this.hangAll(); this.drawToran();
    // She was sent for something and here she is with it: a word she wrote, or a rangoli on the step.
    this.freshWord = this.words.has(this.fresh) ? this.fresh : null;
    const sent = errandDone(this.facts(),this.requestedWord), made = sent === 'rangoli';
    if (sent) this.state.asked.done.push(sent);
    if (made) this.later(() => { this.step.classList.add('is-new'); this.thank('ba'); this.later(() => this.step.classList.remove('is-new'), 2600); }, 500);
    if (this.shareNow && this.state.prasad) this.bringPlate();
    else if (!this.direct && this.state.prasad && !this.freshWord && !made) this.waitingPlate();
    else if (this.direct && !this.freshWord && !made) {
      // An explicit aarti invitation or return from the story box. Back reveals Ba's living room.
      this.later(() => void this.toMandir(), this.calm ? 0 : 95);
    } else this.ask({ first: true, quiet: this.freshWord ? 700 : made ? 3000 : this.hello() });
    void saveBa(this.state);
    this.turned = () => { for (const p of this.people.values()) this.fit(p); for (const s of this.slots || []) if (!s.key) { s.el.style.width = Math.min(s.w, this.root.clientWidth * .18) + 'px'; } this.rider?.destroy(); this.rider = null; clearTimeout(this.sitting); this.sitting = setTimeout(() => { if (this.alive) void this.sitOnOne(); }, 260); this.timers.add?.(this.sitting); }; addEventListener('resize', this.turned);
  }
  sourceOf(png) { if (!(png instanceof Blob)) return png; const url = URL.createObjectURL(png); this.urls.push(url); return url; }

  /** Ba looks up. If Dada is still a cat from last time, that comes first. Returns how long before the first wish is spoken. */
  hello() {
    const left = Object.entries(this.state.worn)[0];
    if (left) {
      const [who, { word, day }] = left, other = who === 'ba' ? 'dada' : 'ba', did = whatHappens(word, who);
      this.later(() => { sfx.play(did.sound); this.hop(who); }, 700);
      this.later(() => { if (!this.state.worn[other]) this.pose(other, other === 'ba' ? 'huh' : 'squint', 1500); if (day !== session.today() && (word === 'CAT' || word === 'CHELLAR')) void this.say('still'); }, 1500);
      return 3400;
    } else {
      this.later(() => { if (!this.state.worn.ba) this.pose('ba', 'kite-cheer', 1100); }, 350);
      // Hello when she first comes in; later the same day they go straight to what they would like.
      if (this.state.asked.done.length) return 900; this.later(() => void this.say('come'), 350); return 2500;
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
    if (!here) this.move(b, [{ translate: '60vw 0' }, { translate: '0 0' }], { duration: this.offering ? 420 : 900, easing: 'cubic-bezier(.3,.8,.4,1)' });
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
    if (this.prasad) { this.prasad.receive(who); return; }
    if (this.dragged && performance.now() - this.dragged < 350) return;
    const worn = this.state.worn[who], did = worn && whatHappens(worn.word, who);
    if (did) { sfx.play(did.sound); this.hop(who, 1.4); return; }
    sfx.play(sfx.familyCue(who)); this.hop(who); this.chat(who);
    const heart = pictureOf(ART + 'ui/heart.webp', 'nb-heart'); this.people.get(who).b.append(heart);
    this.move(heart, [{ transform: 'translateY(10px) scale(.7)', opacity: .8 }, { transform: 'translateY(-60px)', opacity: 0 }], { duration: 950 }); this.later(() => heart.remove(), 900);
  }

  /** They answer her like they do at home. The next touch is the word for them, as on her tags. */
  chat(who) {
    const name = 'word_' + PEOPLE.find(p => p.id === who).word, own = { ba: 'gu_ba_yes', dada: 'gu_dada_yes', hiralba: 'gu_hiral_yes' }[who];
    const turn = this.chats ||= {}; turn[who] = (turn[who] || 0) + 1;
    void voice.answer(own && turn[who] % 2 ? own : name);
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
    if (this.lesson && (who === 'dada' && word === 'BEAR' || who === 'daddy' && CHANGES.includes(word))) {
      did.art = ART + 'next/words/' + who + '-' + word.toLowerCase() + '.webp';
      did.prop = null;
      did.size = 1;
    }
    this.undress(who, { keep: true });
    this.state.worn[who] = { word, day: quiet ? this.state.worn[who]?.day || '' : session.today() };
    if (this.empty?.classList.contains('nb-worn--' + who)) { this.empty.remove(); this.empty = null; }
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
    void voice.answer(this.lesson ? wordKey(word) : 'word_' + word);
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
    void saveBa(this.state); this.lay(word); this.tagPlace();
  }
  /** She gave somebody a tag. */
  give(word, who) { if (whatHappens(word, who)) { this.gave(word); this.put(word, who); } }
  put(word, who) {
    const did = whatHappens(word, who);
    if (did.kind === 'become') { this.become(who, word); this.lay(); return; }
    if (did.kind === 'comes') { void this.comeIn(word, did.guest); return; }
    if (did.kind === 'theirs') { this.lay(word); this.pose(who, 'cheer', 1500); this.hop(who, 1.5); sfx.play('cheer'); void voice.answer(this.lesson ? wordKey(word) : 'word_' + word); return; }
    // DADA on Ba: she reads it, points across, and the tag goes to the right person.
    this.pose(who, who === 'ba' ? 'huh' : 'squint', 800); void voice.answer(this.lesson ? wordKey(word) : 'word_' + word);
    this.later(() => { this.pose(who, 'ordering', 1200); sfx.play(laughFor(who)); }, 800);
    this.later(() => { this.pose(did.to, 'cheer', 1500); this.hop(did.to, 1.4); }, 1500);
    this.lay(word);
  }
  /** She wrote MAMA, so Mama comes. One visitor at a time. */
  async comeIn(word, who) {
    if (this.state.guest?.who === who) { this.pose(who, 'cheer', 1400); this.hop(who, 1.4); void voice.answer(this.lesson ? wordKey(word) : 'word_' + word); this.lay(word); return; }
    this.sendHome(); this.state.guest = { word, who }; this.state.did = note(this.state.did, { what: 'word', who, word }); void saveBa(this.state); this.lay();
    sfx.play('knock'); for (const h of HOSTS) if (!this.state.worn[h]) this.pose(h, 'looking', 900);
    await this.wait(750); if (this.state.guest?.who !== who) return;
    sfx.play('door'); this.addPerson(who, { here: false }); void voice.answer(this.lesson ? wordKey(word) : 'word_' + word);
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
  newPicture() { const p = this.pictures[0]; return p && !this.state.wall.some(w => w.id === p.id) ? p : null; }
  nextPicture() { return this.pictures.find(p => !this.state.wall.some(w => w.id === p.id)) || null; }
  food() { return foodFrom(this.shop, this.state.eaten); }
  /** Lay out the rug: tags, a blank one, her newest picture, food from the shop, marigolds. */
  /** What lies on the rug keeps its place. Something she has used leaves its own gap, which
   * only soaks up a touch, and whatever comes next lies down in a gap of its kind. So nothing
   * ever slides under a finger that has just tapped. */
  settleRow(row) {
    const kind = el => ['nb-tag--blank', 'nb-tag', 'nb-more', 'nb-picture', 'nb-food', 'nb-flowers', 'nb-rangoli', 'nb-thali'].find(c => el.classList.contains(c)), key = el => kind(el) + (el.dataset.word || ''), order = ['nb-tag', 'nb-tag--blank', 'nb-more', 'nb-picture', 'nb-food', 'nb-flowers', 'nb-rangoli', 'nb-thali'];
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
    const w = this.wish, all = this.open || !w && !this.between, words = [...this.words.keys()]; if (fresh && words.includes(fresh)) this.turn = 0;
    const row = []; this.root.classList.toggle('is-one', !all);
    if (all) {
      const first = w?.kind === 'word' ? w.words.filter(x => this.words.has(x)) : [], list = [...new Set([...(fresh ? [fresh] : []), ...first, ...words])];
      for (const word of tagsOut(list, this.worn(), this.turn)) row.push(this.tagThing(word, word === fresh));
      row.push(this.blankThing()); if (words.filter(x => !this.worn().includes(x)).length > 3) row.push(this.moreThing());
      const next = this.nextPicture(), food = this.food(); if (next) row.push(this.pictureThing(next)); if (food) row.push(this.foodThing(food)); if (this.state.toran.n < TORAN) row.push(this.flowersThing());
    } else if (!w) { /* a moment to enjoy it: the rug is clear */ }
    else if (w.kind === 'word') { for (const word of w.words) if (!this.worn().includes(word)) row.push(this.tagThing(word, !!fresh)); }
    else if (w.kind === 'write') row.push(this.blankThing(w.word));
    else if (w.kind === 'picture') { const pic = this.pictures.find(p => p.id === w.picture); if (pic && !this.state.wall.some(p => p.id === pic.id)) row.push(this.pictureThing(pic)); }
    else if (w.kind === 'food') { const food = this.food(); if (food) row.push(this.foodThing(food)); }
    else if (w.kind === 'flowers' && this.state.toran.n < w.upto) row.push(this.flowersThing(w.upto));
    else if (w.kind === 'rangoli') row.push(this.rangoliThing());
    else if (w.kind === 'puja') row.push(this.thaliThing());
    this.settleRow(row); this.fillBasket(row);
  }
  tagThing(word, fresh = false) {
    const b = press('nb-thing nb-tag', 'The word ' + word); b.dataset.word = word; b.append(this.tagFace(word)); this.dragging(b, { kind: 'word', word });
    if (fresh) this.move(b, [{ translate: '0 -90px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 380, easing: 'ease-out' });
    return b;
  }
  /** A card with nothing on it. When somebody dreams of a word, it has a place for each letter. */
  blankThing(word = '') {
    const b = press('nb-thing nb-tag nb-tag--blank', word ? 'Write ' + word : 'Write another word'); b.innerHTML = '<span class="nb-tagface">' + (word ? '<span class="nb-places">' + '<i></i>'.repeat(word.length) + '</span>' : '') + PENCIL + '</span>';
    b.addEventListener('click', () => this.toWords(word)); return b;
  }
  moreThing() {
    const more = press('nb-thing nb-more', 'More words'); more.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="#fff6dc" stroke="#5a3a2c" stroke-width="4"/><path d="M44 24a15 15 0 1 0 3 13M46 14v12H34" fill="none" stroke="#6b8f3c" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    more.addEventListener('click', () => { this.turn++; sfx.play('patter'); this.slots = null; this.lay(); for (const [i, t] of [...this.rug.querySelectorAll('.nb-tag')].entries()) this.move(t, [{ translate: '0 30px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 260, delay: i * 45, fill: 'backwards' }); });
    return more;
  }
  pictureThing(pic) { const b = press('nb-thing nb-picture', 'Hang my picture'); b.append(Object.assign(pictureOf(pic.src), { draggable: false })); this.dragging(b, { kind: 'picture', id: pic.id }); return b; }
  foodThing(food) {
    const b = press('nb-thing nb-food', 'Food from my shop'), bag = make('span', 'nb-bag'), ink = make('canvas', 'nb-bag-ink');
    Object.assign(ink.style, { left: BAG_FACE.x * 100 + '%', top: BAG_FACE.y * 100 + '%', width: BAG_FACE.w * 100 + '%', height: BAG_FACE.h * 100 + '%' });
    bag.append(pictureOf(shopArt('bag')), ink); if (food.marks.length) printMarks(ink, food.marks, { width: 120, height: 78 });
    b.append(pictureOf(goodArt(food.good), 'nb-good'), bag); if (this.blessed) b.classList.add('is-blessed'); this.dragging(b, { kind: 'food', ...food }); return b;
  }
  /** The flower she is asked for, begun on a bit of ground: three petals in pink, the rest still dots, and the powders beside it. A touch and she is out on the step with the same dots. */
  rangoliThing() {
    const b = press('nb-thing nb-rangoli', 'Make a rangoli'), dots = make('canvas', 'nb-rangoli-dots'), bowls = make('span', 'nb-rangoli-bowls'), p = PATTERNS[0]; dots.width = dots.height = 300; const g = dots.getContext?.('2d');
    if (g) { g.fillStyle = '#7d3f2c'; g.beginPath(); g.arc(150, 150, 146, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = '#5a2c1f'; g.stroke(); const at = (d, k) => { const q = turn(d, k, p.fold); return [150 + (q.x - 500) * (.29 * 500 / reach), 150 + (q.y - 500) * (.29 * 500 / reach)]; }, rings = p.rings.slice(0, 2), reach = Math.max(...rings.flatMap(r => ringDots(r, p.fold)).map(d => Math.hypot(d.x - 500, d.y - 500))) * 1.12; g.lineCap = g.lineJoin = 'round';
      for (const [i, ring] of rings.entries()) for (let k = 0; k < p.fold; k++) { g.beginPath(); for (const d of pathThrough(ringDots(ring, p.fold), 8, p.fold)) g.lineTo(...at(d, k)); const drawn = !i && k < 3; g.lineWidth = drawn ? 11 : 4; g.strokeStyle = drawn ? '#ff5fa8' : '#fff8e870'; g.stroke(); }
      g.fillStyle = '#fff8e8'; for (const ring of rings) for (const d of ringDots(ring, p.fold)) for (let k = 0; k < p.fold; k++) { g.beginPath(); g.arc(...at(d, k), 6, 0, 7); g.fill(); } }
    for (const c of ['pink', 'yellow', 'blue']) bowls.append(pictureOf(ART + 'next/rangoli/bowl-' + c + '.webp')); b.append(dots, bowls); b.addEventListener('click', () => this.toStep()); return b;
  }
  /** The thali with its little lamp. It goes to the mandir, and there it is lit. */
  thaliThing() { const b = press('nb-thing nb-thali', 'Take the thali to the mandir'); b.append(pictureOf(ART + 'family-home/mandir-thali.webp')); this.dragging(b, { kind: 'thali' }); return b; }
  /** As many marigolds as there are empty places in this ten, in two rows of five: what she hangs is gone from here. */
  flowersThing(upto = 0) {
    const b = press('nb-thing nb-flowers' + (upto ? ' nb-flowers--ten' : ''), 'Marigolds for the toran'), art = () => pictureOf(ART + 'family-home/mandir-flower.webp');
    if (upto) for (let i = 0; i < TEN; i++) { const f = art(); if (i < TEN - (upto - this.state.toran.n)) f.classList.add('is-gone'); b.append(f); } else for (let i = 0; i < 3; i++) b.append(art());
    b.addEventListener('pointerdown', e => { if (e.button === 0) this.thread(e); }); b.addEventListener('click', e => { if (e.detail === 0) this.thread(); }); return b;
  }

  // ------------------------------------------------------------------ what they want
  facts() {
    const s = this.state;
    return { lesson:this.lesson, asked: s.asked, food: !!this.food(), picture: this.newPicture()?.id || null, fresh: this.freshWord, toran: s.toran.n, own: [...this.words].filter(([, ink]) => ink).map(([w]) => w), worn: this.worn(), dressed: Object.keys(s.worn),
      rangoli: this.mat?.day === session.today(), puja: (s.did || []).some(n => n.what === 'aarti' && session.today(n.at) === session.today()) };
  }
  /** The next thing one of them would like, or nothing: then everything of hers lies out and she plays. */
  ask({ first = false, quiet = 700 } = {}) {
    clearTimeout(this.asking); if (!this.alive || this.offering || this.mandir || this.prasad) return; this.thinks(null); voice.newStep();
    const w = this.wish = nextWish(this.facts()); this.between = false; this.wrong = 0; if (!this.open) this.slots = null;
    if (w?.kind === 'word' && !this.words.has(w.word)) { this.words.set(w.word, null); this.lent = true; } // Ba lends her one to start with
    this.root.dataset.wish = w?.kind || ''; this.cloud(first); this.tagPlace(); this.markToran(); this.lay(w?.fresh ? w.word : null);
    if (!first) for (const [i, el] of [...this.rug.children].entries()) { el.classList.add('is-landing'); this.later(() => el.classList.remove('is-landing'), 600); this.move(el, [{ translate: '0 -46px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 320, delay: 160 + i * 80, easing: 'ease-out', fill: 'backwards' }); }
    if (!w && !first && !this.open) { this.petals(); for (const h of HOSTS) if (!this.state.worn[h]) this.thank(h); }      // they have all they want: now the rug is hers
    this.idle(); if (w) this.asking = this.later(() => { if (this.wish === w) void this.sayWish(); }, quiet);
  }
  /** What they are thinking of, in a cloud beside them. No words in it, ever. */
  cloud(first = false) {
    this.dream?.remove(); this.dream = null; const w = this.wish; if (!w) return;
    const b = this.dream = press('nb-wish nb-wish--' + w.who, 'What ' + (w.who === 'ba' ? 'Ba' : 'Dada') + ' wants'), pic = make('span', 'nb-wish-pic'); b.dataset.kind = w.kind; b.append(make('i', 'nb-wish-puff'), make('i', 'nb-wish-puff is-small'), pic);
    if (this.lesson && CHANGES.includes(w.word)) pic.append(pictureOf(ART + PICTURES[w.word][0]+'.webp'));
    else if (w.word) { pic.append(wordPicture(w.word)); void readyPicture(w.word).then(() => { if (this.dream === b) pic.replaceChildren(wordPicture(w.word)); }); }
    else if (w.kind === 'picture') pic.append(pictureOf(this.pictures.find(p => p.id === w.picture)?.src, 'nb-wish-hung'));
    else if (w.kind === 'food') pic.append(pictureOf(ART + 'family-home/ba-room-mandir.webp', 'nb-wish-shrine'), pictureOf(goodArt(this.food().good), 'nb-wish-good'));
    else if (w.kind === 'puja') pic.append(pictureOf(ART + 'family-home/ba-room-mandir.webp', 'nb-wish-shrine'), pictureOf(ART + 'family-home/mandir-thali.webp', 'nb-wish-good is-thali'));
    else if (w.kind === 'rangoli') { const mat = make('canvas'); pic.append(mat); paintRangoli(mat, dreamMat(), { size: 170 }); }
    else pic.innerHTML = '<svg viewBox="0 0 100 60" aria-hidden="true"><path d="M8 8Q50 66 92 8" fill="none" stroke="#8a5a34" stroke-width="2.6"/></svg>' + [22, 34, 50, 66, 78].map((x, i) => `<img src="${ART}family-home/mandir-flower.webp" alt="" draggable="false" style="left:${x}%;top:${[34, 54, 62, 54, 34][i]}%">`).join('');
    b.addEventListener('click', () => { if (this.offering) return; sfx.play('pop'); this.hop(w.who); this.move(b, [{ scale: '1' }, { scale: '1.12' }, { scale: '1' }], { duration: 300 }); void this.sayWish(); this.hint(true); });
    this.root.append(b); if (!first) this.move(b, [{ scale: '0' }, { scale: '1.12', offset: .7 }, { scale: '1' }], { duration: 420, easing: 'ease-out' });
  }
  /** A small cloud for somebody who only wants a bite of what is there. */
  thinks(who, src = '') {
    this.thought?.remove(); this.thought = null; if (!who) return; const b = this.thought = make('span', 'nb-wish is-bite nb-wish--' + (HOSTS.includes(who) ? who : 'guest')), pic = make('span', 'nb-wish-pic'); b.dataset.who = who; b.setAttribute('aria-hidden', 'true');
    pic.append(pictureOf(src)); b.append(make('i', 'nb-wish-puff'), make('i', 'nb-wish-puff is-small'), pic); this.root.append(b); this.move(b, [{ scale: '0' }, { scale: '1.12', offset: .7 }, { scale: '1' }], { duration: 300, easing: 'ease-out' });
  }
  /** Where the word goes: an empty tag hangs on whoever dreams of it. */
  tagPlace() {
    this.empty?.remove(); this.empty = null; const w = this.wish; if (w?.kind !== 'word' || this.state.worn[w.who] || !this.people.has(w.who)) return;
    this.empty = make('span', 'nb-worn nb-worn--' + w.who + ' nb-empty'); this.empty.setAttribute('aria-hidden', 'true'); this.people.get(w.who).b.after(this.empty);
  }
  /** Said twice at most, like everything here. */
  async sayWish() {
    const w = this.wish; if (!w) return; const key = w.kind === 'food' ? 'ba_say_offer' : w.kind === 'word' ? 'find_' + w.word : w.kind === 'write' ? 'wr_' + w.word : 'ba_ask_' + w.kind, times = this.told.get(key) || 0; if (times >= 2) return; this.told.set(key, times + 1);
    const gu = { flowers: 'gu_ba_flowers', picture: 'gu_ba_picture', rangoli: 'gu_ba_rangoli', puja: 'mandir_come', food: 'ba_first' }[w.kind];
    // On her first day at Ba's the guide says it in English too.
    if (gu) { void voice.hint(gu, { was: key, ...(this.state.asked.turn < 1 && PHRASES[key] ? { then: key } : {}) }); return; }
    const own = await hasOwnLine(key); if (!this.alive || this.mandir || this.wish !== w) return;
    if (own) void voice.hint(key); else if (w.word) void voice.hint(this.lesson ? wordKey(w.word) : 'word_' + w.word);
  }
  /** Did she do what they wanted? Then a moment to enjoy it, and only then the next thing. */
  granted(kind, after = 2600) {
    const w = this.wish; if (w?.kind !== kind) return false;
    if (kind === 'word') { this.state.asked.words.push(w.word); this.freshWord = null; } if (kind !== 'food' && kind !== 'picture' && !w.fresh) this.state.asked.done.push(kind); void saveBa(this.state);
    this.wish = null; this.between = true; this.open = false; this.tagPlace(); this.root.dataset.wish = ''; this.markToran(); const cloud = this.dream; this.dream = null;
    if (cloud) { cloud.classList.add('is-going'); this.later(() => cloud.remove(), 420); } this.asking = this.later(() => this.ask(), after); return true;
  }
  thank(who) { this.pose(who, who === 'ba' ? 'clapping' : 'cheer', 1500); this.hop(who, 1.3); sfx.play('cheer'); }
  /** She put a word on somebody. The one in the dream, or another: then she sees what that one says, and the dream is still there. */
  gave(word) {
    const w = this.wish; if (w?.kind !== 'word') return; if (word === w.word) { this.granted('word', 3600); return; }
    clearTimeout(this.asking);
    this.wrong++;
    this.rethink = { wish:w, left:QUIET };
  }
  /** The places of this ten are waiting; the rest of the string is only string. */
  markToran() { const n = this.state.toran.n, upto = this.wish?.kind === 'flowers' ? this.wish.upto : 0; this.toran.querySelectorAll('.nb-slot').forEach((s, i) => { s.classList.toggle('is-waiting', i >= n && i < upto); s.classList.toggle('is-next', i === n && i < upto); }); }

  /** Everything else of hers. It looks out over the edge; one tap and it all lies on the rug. */
  makeBasket() {
    const b = press('nb-basket', 'All my things'), art = cls => pictureOf(ART + 'next/shop/basket.webp', cls); this.inBasket = make('span', 'nb-basket-in'); b.append(art('nb-basket-back'), this.inBasket, art('nb-basket-front')); b.hidden = true;
    b.addEventListener('click', () => { if (this.offering || this.open) return; this.open = true; this.slots = null; sfx.play('patter'); this.lay(); for (const [i, t] of [...this.rug.children].entries()) this.move(t, [{ translate: '0 30px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 280, delay: i * 45, fill: 'backwards' }); });
    return b;
  }
  fillBasket(row) {
    const out = row.map(el => el.dataset.word), words = [...this.words].filter(([w, ink]) => ink && !this.worn().includes(w) && !out.includes(w)).map(([w]) => w).slice(0, 2), pic = row.some(el => el.classList.contains('nb-picture')) ? null : this.nextPicture(), any = words.length || pic;
    this.basket.hidden = this.open || !this.wish || !any; if (this.basket.hidden) return;
    const key = words.join() + (pic?.id || ''); if (key === this.basketKey) return; this.basketKey = key;
    this.inBasket.replaceChildren(...[pic && pictureOf(pic.src, 'nb-basket-pic'), ...words.map(w => this.tagFace(w))].filter(Boolean));
  }
  toWords(asked = '') {
    if (router.isMoving()) return;
    sfx.play('sparkle');
    const written = this.facts().own;
    const word = asked || (this.lesson ? askFor({ place:'ba', written, max:5 }) : nextWord(written));
    void router.go('words-room', { from:'ba-house', requestedWord:asked, ...(word ? { word } : {}) }, { dir:'left' });
  }

  box(el) { const a = this.root.getBoundingClientRect(), b = el.getBoundingClientRect(); return { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height }; }
  inside(el, x, y, grow = 0) { const r = el.getBoundingClientRect(); return x > r.left - grow && x < r.right + grow && y > r.top - grow && y < r.bottom + grow; }
  /** Who or what is under her finger. People win over the wall behind them. */
  under(x, y, thing) {
    const near = [...this.people.values()].filter(p => p.b.isConnected && !p.b.hidden && getComputedStyle(p.b).visibility === 'visible' && this.inside(p.b, x, y, 26)).sort((a, b) => { const m = p => { const r = p.b.getBoundingClientRect(); return Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2); }; return m(a) - m(b); })[0];
    if ((thing.kind === 'food' || thing.kind === 'thali') && this.inside(this.shrine, x, y, 20)) return { shrine: true, el: this.shrine };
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
    if (thing.kind === 'thali') { if (far && !at) return; if (!at?.shrine) this.fly(el, this.shrine); el.style.visibility = 'hidden'; sfx.play('mandir_bell'); this.later(() => void this.toMandir(), this.calm || at?.shrine ? 0 : 300); return; }
    if (thing.kind === 'food') { if (this.blessed) { if (at?.who || !far) this.bite(at?.who || this.nextBite()); } else if (at?.shrine) void this.offer(thing);
      // A tap carries it where it goes first, and Ba says why. Only a plate held out to somebody has to be shown.
      else if (!far) { if (!this.told.get('ba_say_offer')) void this.say('offer'); this.fly(el, this.shrine); void this.offer(thing); } else if (at?.who) this.firstBhagwan(at.who, el); }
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
    if (this.wish?.picture === id) this.granted('picture', 3200);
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
    if (this.wish?.kind === 'food') { this.dream?.remove(); this.dream = null; }
    this.offering = false; this.blessed = true; this.bites = 0; this.had = []; this.wantBite(); plate.remove(); this.shrine.classList.remove('is-calling'); this.lay();
    const back = this.rug.querySelector('.nb-food'); if (back) this.move(back, [{ translate: '0 -120px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 460, easing: 'ease-out' }); void this.say('share');
  }
  /** Prasad goes round: a bite each, and the last one is hers. */
  nextBite() { return HOSTS.find(h => !this.had?.includes(h)) || 'me'; }
  wantBite() {
    const who = this.nextBite(), food = this.food(); this.thinks(who === 'me' || !food ? null : who, food && goodArt(food.good));
    for (const h of HOSTS) this.people.get(h).b.classList.toggle('is-asking', h === who); this.rug.querySelector('.nb-food')?.classList.toggle('is-mine', who === 'me');
  }
  bite(who) {
    const food = this.food(); if (!food) return; (this.had ||= []).push(who); this.bites = (this.bites || 0) + 1; sfx.play('munch'); this.wantBite();
    if (who === 'me') { const at = this.box(this.rug.querySelector('.nb-food') || this.rug); for (let i = 0; i < 5; i++) { const n = pictureOf(ART + 'ui/heart.webp', 'nb-prasad-heart'); Object.assign(n.style, { left: at.x + at.w * (i + .5) / 5 - 22 + 'px', top: at.y + 'px', bottom: 'auto' }); this.root.append(n); this.move(n, [{ transform: 'scale(.4)', opacity: 1 }, { transform: `translateY(${-120 - i % 3 * 40}px) scale(1.1)`, opacity: 0 }], { duration: 1100, delay: i * 90, fill: 'both' }); this.later(() => n.remove(), 1700); } }
    else { this.setDown(who); this.pose(who, who === 'dada' ? 'puff' : 'tasting', 1300); this.hop(who, .6); }
    const el = this.rug.querySelector('.nb-food'); el?.style.setProperty('--left', String(Math.max(0, 1 - this.bites * .3)));
    if (this.bites < 3) return;
    this.state.eaten = food.at; this.blessed = false; this.bites = 0; this.had = []; this.thinks(null); void saveBa(this.state); for (const h of HOSTS) this.people.get(h).b.classList.remove('is-asking'); if (!this.granted('food', 3000)) this.later(() => this.ask(), 3000);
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
  thread(e = null) {
    if (this.state.toran.n >= TORAN) return;
    // The one she touched, or the nearest that is still there.
    const ten = !!this.rug.querySelector('.nb-flowers--ten'), pile = [...this.rug.querySelectorAll('.nb-flowers--ten img:not(.is-gone)')], far = f => { const r = f.getBoundingClientRect(); return Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); }, one = e ? pile.sort((a, b) => far(a) - far(b))[0] : pile[0]; if (ten && !one) return;
    const n = ++this.state.toran.n; this.state.toran.day = session.today(); void saveBa(this.state);
    const slot = this.toran.querySelectorAll('.nb-slot')[n - 1], from = one || this.rug.querySelector('.nb-flowers'), f = this.flower(); slot.append(f); this.markToran();
    if (from) { const a = this.box(from), b = this.box(slot); this.move(f, [{ translate: `${a.x + a.w / 2 - b.x - b.w / 2}px ${a.y - b.y}px`, scale: '1.8' }, { translate: '0 0', scale: '1' }], { duration: 340, easing: 'cubic-bezier(.3,.7,.4,1)' }); if (one) one.classList.add('is-gone'); else this.move(from, [{ scale: '1' }, { scale: '.86' }, { scale: '1' }], { duration: 180 }); }
    // Ba counts. The number stands up where the flower landed; her own voice when it is recorded.
    const num = Object.assign(make('b', 'nb-count'), { textContent: String(n) }); const at = this.box(slot); Object.assign(num.style, { left: at.x + at.w / 2 + 'px', top: at.y + at.h + 'px' }); this.root.append(num);
    this.root.querySelectorAll('.nb-count').forEach(old => { if (old !== num) old.remove(); }); this.later(() => num.remove(), 1100);
    void voice.count(n, { counter: 'ba' });
    this.setCount('ba');
    this.toran.setAttribute('aria-label', n + ' of 20 marigolds');
    if (n === TEN) { this.later(() => { this.toran.classList.add('is-done'); this.petals(0, 50); this.pose('ba', 'garba', 2600); this.hop('ba', 1.2); sfx.play('cheer'); void this.say('ten'); }, 1000); this.later(() => this.toran.classList.remove('is-done'), 4000); this.granted('flowers', 4200); }
    if (n < TORAN) return; this.granted('flowers', 5200);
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
  petals(from = 0, to = 100) { if (this.calm) return; for (let i = 0; i < 16; i++) { const p = make('i', 'nb-petal'); p.style.left = 8 + from * .84 + i * 5.4 * (to - from) / 100 + '%'; p.style.animationDelay = (i * 7 % 16) * 70 + 'ms'; this.root.append(p); this.later(() => p.remove(), 3800); } }

  /** Out to the step, where her rangoli lies. It shows here too, just as she left it. */
  stepDoor() {
    const b = press('nb-step', 'Make a rangoli on the step'), mat = make('canvas', 'nb-step-mat'), bowls = make('span', 'nb-step-bowls');
    for (const c of ['pink', 'yellow', 'blue']) bowls.append(pictureOf(ART + 'next/rangoli/bowl-' + c + '.webp')); b.append(mat, bowls);
    b.addEventListener('click', () => this.toStep());
    if (this.mat) { b.classList.add('has-mat'); this.later(() => paintRangoli(mat, this.mat, { size: 220 }), 0); }
    return b;
  }

  toStep() { if (router.isMoving() || this.offering) return; sfx.play('door'); void router.go('rangoli', { from: 'ba-house' }, { dir: 'right' }); }

  // ------------------------------------------------------------------- the mandir
  waitingPlate() {
    this.savedPlate?.remove();
    if (!this.state.prasad || this.offering || this.prasad) return;
    this.dream?.remove(); this.dream = null; this.basket.hidden = true;
    this.root.classList.add('has-prasad');
    const b = this.savedPlate = press('nb-waiting-plate', 'Finish sharing prasad');
    b.append(pictureOf(ART + 'next/rangoli/plate.webp'));
    const { turn, at, guest, last } = this.state.prasad;
    const n = Math.max(1, whoComes(turn, guest).eat.length + 1 - at);
    for (let i = 0; i < n; i++) {
      const piece = pictureOf(ART + 'next/rangoli/ladoo' + (last === 'half' ? '-half' : '') + '.webp');
      const split = n <= 3 ? 0 : Math.floor(n / 2);
      const row = i < split ? split : n - split;
      const col = (i < split ? i : i - split) - (row - 1) / 2;
      Object.assign(piece.style, { left: 39 + col * 19 + '%', bottom: (i < split ? 48 : !split ? 39 : 23) + '%', width: '22%' });
      b.append(piece);
    }
    b.addEventListener('click', () => this.bringPlate());
    this.root.append(b);
  }
  keepPlate(at, last = '') {
    if (at === null) delete this.state.prasad;
    else if (this.state.prasad) Object.assign(this.state.prasad, { at, last });
    void saveBa(this.state);
  }
  bringPlate() {
    const pending = this.state.prasad;
    if (!pending || this.offering || this.prasad) return;
    if (this.mandir) return this.waitingPlate();
    this.savedPlate?.remove(); this.root.classList.remove('has-prasad'); this.dream?.remove(); this.dream = null;
    this.basket.hidden = true; this.hand.hidden = true;
    voice.leave(); clearTimeout(this.asking);
    this.prasad = sharePrasad(this, pending.turn, () => {
      this.prasad = null;
      if (!this.granted('puja', 1600)) this.ask();
    });
  }
  async toMandir() {
    if (this.mandir || this.offering || !this.alive) return;
    for (const who of [...this.people.keys()]) this.setDown(who);
    voice.leave(); clearTimeout(this.asking); clearInterval(this.idling); this.hand.hidden = true;
    const from = this.shrine.getBoundingClientRect(); this.mandir = openMandir(this.host, () => this.fromMandir(), { from, after: () => this.toPrasad(), pending: turn => this.plateFor(turn), waiting: () => this.state.prasad?.turn });
    const stage = this.host.querySelector('.mandir-room'); paintWayBack(stage?.querySelector('.mandir-back'), 'ba-room'); this.hers = herMandir(stage);
    // Completed only after the journal, puja, garland and house agree.
    stage?.addEventListener('puja-finished', e => {
      this.state.prasad = e.detail.state.prasad;
      this.state.did = e.detail.state.did;
    }, { once:true });
    this.later(() => { if (this.mandir) this.root.hidden = true; }, this.calm ? 0 : 560);
  }
  /** Puja and its surprises are over and there is prasad: they go back for it together, once her hand is off the glass. */
  plateFor(turn) {
    return plateReady(this.state.prasad, turn, this.state.prasad?.day);
  }
  toPrasad() {
    if (!this.plateFor(Number(this.host.querySelector('.mandir-room')?.dataset.done))) return false;
    const current = this.mandir;
    if (this.bringing === current) return true;
    this.bringing = current;
    const go = () => {
      if (!current || this.mandir !== current) return;
      if (current.holding()) this.later(go, 260);
      else this.fromMandir(true);
    };
    this.later(go, 650); return true;
  }
  fromMandir(share = false) {
    if (!this.mandir || this.mandir.holding()) return; sfx.play('door'); const finished = Number(this.host.querySelector('.mandir-room')?.dataset.done) || 0; this.root.hidden = false; if (this.plateFor(finished)) { this.dream?.remove(); this.dream = null; this.basket.hidden = true; } this.hers?.stop();
    this.mandir.close({ to: this.shrine.getBoundingClientRect() }); this.mandir = this.bringing = null; this.idle(); if (!this.plateFor(finished)) { this.slots = null; this.lay(); } // she came back before it was done: the thali lies there again
    // The back door keeps the plate on the rug, even after a story.
    if (share && this.plateFor(finished)) {
      this.later(() => this.bringPlate(), this.calm ? 30 : 460);
    } else if (this.state.prasad) this.waitingPlate();
    else if (this.direct && !this.wish) this.ask({ first: true, quiet: 1200 });
  }

  // --------------------------------------------------------- nobody touching: a hand shows, less and less often
  idle() {
    clearInterval(this.idling); const tick = idleClock(), p = this.patience ||= new Patience(FIRST_HINT_MS, HINT_EVERY_MS); p.touch();
    this.idling = setInterval(() => {
      if (!this.alive) return;
      const busy = document.hidden || !!this.mandir || !!this.offering || !!document.querySelector('.play-entry-cover, [role="dialog"]') || router.isMoving() || !!speech.isSpeaking?.() || !!this.root.querySelector('.is-held');
      const dt = tick(busy);
      // A different tag still does its trick. Let her try again before the hand gives it away.
      if (this.rethink && this.rethink.wish === this.wish) {
        p.touch();
        if ((this.rethink.left -= dt) > 0) return;
        this.rethink = null;
        this.move(this.dream, [{ scale: '1' }, { scale: '1.1' }, { scale: '1' }], { duration: 380 });
        void this.sayWish();
        return;
      }
      // Anything given, hung, eaten or threaded is a step on: the hand has something new to show.
      const { worn, wall, toran, guest } = this.state, key = [Object.values(worn).map(w => w.word), guest?.who, wall.length, toran.n, this.blessed, this.bites, this.words.size, this.wish?.kind, this.wish?.word].join(':');
      if (p.tick(dt, key, busy)) this.hint();
    }, 400);
  }
  hint(now = false) {
    const one = s => this.rug.querySelector(s), person = w => this.people.get(w)?.b, blank = one('.nb-tag--blank'), food = one('.nb-food'), w = this.wish, dream = w && {
      flowers: () => [one('.nb-flowers--ten img:not(.is-gone)') || one('.nb-flowers'), this.toran.querySelector('.is-next')], write: () => [blank, blank], picture: () => [one('.nb-picture'), this.wall], food: () => [food, this.blessed ? person(this.nextBite()) || food : this.shrine],
      rangoli: () => { const it = one('.nb-rangoli') || this.step.querySelector('.nb-step-bowls'); return [it, it]; }, puja: () => [one('.nb-thali') || this.shrine, this.shrine], word: () => [one(`[data-word="${w.word}"]`), person(w.who)] }[w.kind]();
    if (dream?.[0]) {
      // Which word it is she finds herself: at first the cards only stir. The hand shows it when that was not enough.
      if (w.kind === 'word' && w.words.length > 1 && !this.wrong && (now || this.patience.shown < 2)) { for (const [i, t] of [...this.rug.querySelectorAll('.nb-tag[data-word]')].entries()) this.move(t, [{ translate: '0 0' }, { translate: '0 -12px' }, { translate: '0 0' }], { duration: 360, delay: i * 130 }); return; }
      this.point(dream[0], dream[1] || dream[0]); return;
    }
    const tag = one('.nb-tag[data-word]'), who = HOSTS.find(h => !this.state.worn[h]), picture = one('.nb-picture'), flowers = one('.nb-flowers');
    const ideas = [tag && who && [tag, person(who)], picture && [picture, this.wall], food && (this.blessed ? [food, person(this.nextBite()) || food] : [food, this.shrine]), flowers && [flowers, this.toran]].filter(Boolean);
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
    void router.go('map', {}, { dir: 'right' });
  }
  stop() {
    this.alive = false; clearInterval(this.idling); this.rider?.destroy(); this.rider = null; removeEventListener('resize', this.turned); for (const id of this.timers) clearTimeout(id); this.hers?.stop(); this.mandir?.close(); this.mandir = null; for (const url of this.urls) URL.revokeObjectURL(url);
    this.home?.destroy?.(); this.mute?.destroy?.(); voice.leave(); this.host.classList.remove('family-home', 'next-ba-host');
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
  busy: () => !!room?.mandir?.holding(), breakBusy: () => !!room?.mandir?.holding() || !!room?.mandir?.settling() || (room?.prasad ? room.prasad.busy : !!room?.offering),
  beforeLeave: () => !room?.mandir?.holding(),
  get room() { return room; },
};
export default screen;
