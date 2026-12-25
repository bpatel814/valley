// room.js - Draw along in the new Valley (route `draw-along`).
//
// Somebody needs something. She draws it on a big sheet, and each part she finishes starts
// working in the little scene beside her page. When she sends it off, the scene fills the
// screen and her drawing does the job: her lines, her colours, her wobbles. There is no
// green check to buy. The coach (js/next/coach.js) knows each part; once they are all there
// the page stays open and anything she adds is hers and is never judged.
import router, { homeButton, muteButton, tapify } from '../../world/router.js';
import settings from '../../state/settings.js';
import bus from '../../world/bus.js';
import sfx from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import { PHRASES } from '../../data/phrases.js';
import { saveBridgePicture } from '../../state/bridge.js';
import { drawingById } from '../../data/drawings.js';
import { targetStrokes } from '../../engine/scorer.js';
import { WordStrip } from '../word-strip.js';
import { Stage, picture } from './stage.js';
import { Act } from './act.js';
import { Puppet, linesFrom, toKept } from './puppet.js';
import { CRAYONS, DRAWING_TUNING, OWN, pictureById } from './pictures.js';
import { bring, delivered, sentFor } from '../asks.js';
import { beckon } from '../beckon.js';
import db from '../../state/db.js';
import { BESIDE, MEMORY, climb, loadAlong, saveAlong, cleanInk, comeTo, nextPictures, stageOf, wishesAfter } from './save.js';

const ACTS = {
  house: () => import('./house.js'), fish: () => import('./fish.js'), spider: () => import('./spider.js'), balloon: () => import('./balloon.js'), car: () => import('./car.js'),
  sun: () => import('./sun.js'), eat: () => import('./eat.js'), meet: () => import('./meet.js'), own: () => import('./own.js'),
};
/** The second time she draws one of these something else happens, and the third time the first again. */
const AGAIN = { house: 'SneezeAct', spider: 'SpiderAgain', cookie: 'ShareAct', icecream: 'ShareAct', partycake: 'ShareAct', bearfriend: 'HideAct', chellarfriend: 'WalkAct', mamaportrait: 'KissAct', car: 'WaitAct', fish: 'GlassesAct', sun: 'ThawAct', balloon: 'AirAct' };
/** The friend who asks, as a small face for the button that sends her drawing off. */
const FACES = { bear: 'riverlight/bear-reach', cat: 'riverlight/cat-reach', dada: 'people/dada/ordering', daddy: 'people/daddy/ordering', mama: 'people/mama/kite-cheer', veer: 'people/veer/kite-cheer', hiralba: 'people/hiralba/cheer' };
const LOOK_MS = 3600, PEEK_MS = 2000;
const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const button = (cls, label) => { const b = el(cls, 'button'); b.type = 'button'; b.setAttribute('aria-label', label); return b; };

function dress() {
  let link = [...document.querySelectorAll('link[rel="stylesheet"]')].find(l => /css\/next\/along\.css/.test(l.href));
  if (link) return link.sheet ? Promise.resolve() : new Promise(done => { link.addEventListener('load', done, { once: true }); link.addEventListener('error', done, { once: true }); });
  link = Object.assign(el('', 'link'), { rel: 'stylesheet', href: './css/next/along.css' });
  const ready = new Promise(done => { link.onload = link.onerror = done; }); document.head.append(link); return ready;
}
/** The picture as somebody imagines it: the guide's own lines, in soft brown. */
function wishOf(pic, color = '#8a6a55') {
  const p = new Puppet(pic, targetStrokes(pic.glyph).map(pts => ({ c: color, pts: pts.map(q => ({ x: q.x, y: q.y })) })));
  const c = p.png(320), img = el('', 'img'); if (c) img.src = c; img.alt = ''; img.draggable = false; return img;
}

class Along {
  constructor(host, params) { this.host = host; this.params = params || {}; this.alive = true; this.timers = new Set(); this.phase = 'open'; }
  later(ms, fn) { const id = setTimeout(() => { this.timers.delete(id); if (this.alive) fn(); }, ms); this.timers.add(id); return id; }

  async start() {
    const [save] = await Promise.all([loadAlong(), dress()]);
    if (!this.alive) return;
    this.save = save;
    const root = this.root = el('da'); root.dataset.ready = 'false';
    this.canvas = el('da-stage', 'canvas'); this.canvas.setAttribute('aria-label', 'The scene her drawing plays in');
    this.wish = button('da-wish', 'Look at the picture again'); this.sheet = el('da-sheet'); this.go = button('da-go', 'Give them my drawing'); this.go.hidden = true;
    this.next = el('da-next'); this.next.hidden = true; this.ring = el('da-ring'); this.ring.hidden = true; this.tally = el('da-tally'); this.tally.setAttribute('aria-hidden', 'true');
    this.home = homeButton(); this.mute = muteButton();
    root.append(this.canvas, this.wish, this.sheet, this.go, this.next, this.ring, this.tally, this.home, this.mute); this.host.append(root);
    this.beckoning = beckon(root, { next: turn => this.waiting(turn), key: () => [this.turn, this.phase, this.next.hidden, this.go.hidden].join(':') });
    this.stage = new Stage(this.canvas, { calm: calm(), play: name => { if (this.alive) { try { sfx.play(name, this.phase === 'play' ? 'ending' : undefined); } catch { /* quiet is fine */ } } } });
    tapify(this.go, () => void this.send()); tapify(this.wish, () => this.peek());
    for (const [type, kind] of [['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up'], ['pointercancel', 'up']]) this.canvas.addEventListener(type, e => this.touch(kind, e));
    this.watch = new ResizeObserver(() => { cancelAnimationFrame(this.fit); this.fit = requestAnimationFrame(() => this.arrange()); }); this.watch.observe(root);
    this.off = bus.on('stroke:end', () => { if (this.turned) this.arrange(); });
    this.prior = performance.now(); this.tick = t => { if (!this.alive) return; this.stage.frame(t - this.prior); this.prior = t; this.raf = requestAnimationFrame(this.tick); };
    // What somebody asked for is what opens. A page she had half done waits in `aside`, untouched.
    const here = comeTo(this.save, { id: this.params.id, from: this.params.from, back: Array.isArray(this.params.strokes) });
    this.save.now = here.resume; this.save.aside = here.aside; this.for = here.resume ? here.resume.for : this.params.from;
    await this.open(pictureById(here.id) || nextPictures(this.save, { count: 1 })[0], here.resume);
    if (this.alive) { root.dataset.ready = 'true'; this.raf = requestAnimationFrame(this.tick); }
  }

  // --------------------------------------------------------------- a picture is asked for
  async open(pic, resume = null) {
    const turn = this.turn = (this.turn || 0) + 1;
    this.onward?.destroy(); this.onward = null; this.act?.hushRain?.(); this.act = null; this.cut = null; cancelAnimationFrame(this.cutting); this.stage.clear(); this.strip?.destroy(); this.strip = null;
    this.pic = pic; this.phase = 'draw'; this.peeks = 0; this.told = false; this.root.dataset.picture = pic.id;
    this.next.hidden = true; this.go.hidden = true; this.hint(null); this.tally.textContent = '';
    this.counted = resume?.counted || 0; this.hung = resume?.hung || ''; const made = (this.save.made[pic.id] || []).filter(m => m.at !== this.counted);
    // Nobody can draw from memory what they have never drawn: a new picture stays in sight.
    this.level = resume ? resume.level : pic.id === 'own' ? 0 : Math.min(this.save.level, made.length ? MEMORY : BESIDE);
    this.pen = resume ? resume.pen : pic.pen || 0;
    this.second = made.length && AGAIN[pic.id] && !made.at(-1).e ? 1 : 0;
    const mod = this.second ? (await import('./second.js'))[AGAIN[pic.id]] : (await ACTS[pic.act]()).default; if (!this.alive || turn !== this.turn) return;
    const act = new mod({ stage: this.stage, picture: pic, level: this.level, keepers: made.slice().reverse(), hint: (x, y) => this.hint(x, y), count: n => this.count(n), choose: list => this.choose(list), again: () => this.open(this.pic) });
    await Promise.all([this.stage.place(mod.place), Act.load(act), dress()]); if (!this.alive || turn !== this.turn) return;
    this.act = act;
    this.root.classList.remove('is-play', 'is-after', 'is-ready'); this.sheet.className = 'da-sheet';
    this.arrange(); act.begin();
    const ink = this.ink = { kind: 'crayon', width: 4.6, pen: CRAYONS[this.pen] };
    this.strip = new WordStrip(this.sheet, { word: '*', glyphs: { '*': pic.glyph }, drawing: true, stay: true, tuning: DRAWING_TUNING, purpose: 'drawing', ink, voice: true, lights: pic.parts.length > 0, record: false,
      stages: [stageOf(this.level)], resume: resume?.sheet || null, onChange: (state, d) => this.changed(state, d) });
    this.dressTools();
    this.wish.replaceChildren(); this.wish.hidden = pic.id === 'own'; if (pic.id !== 'own') this.wish.append(this.wishImage = wishOf(pic));
    this.root.classList.toggle('is-memory', this.level === MEMORY); this.root.classList.toggle('is-beside', this.level === BESIDE); this.wish.classList.remove('is-hidden');
    if (this.level === MEMORY && !resume) this.later(LOOK_MS, () => { if (turn === this.turn) this.wish.classList.add('is-hidden'); }); else if (this.level === MEMORY) this.wish.classList.add('is-hidden');
    this.seen = new Set(); this.redraw(true);
    requestAnimationFrame(() => this.sheet.classList.add('is-here')); this.setGo();
    if (!resume) this.later(520, () => { const key = 'object_' + pic.id; if (turn === this.turn && this.phase === 'draw' && !this.strip?._live && !this.strip?.coach.strokes.length && Object.hasOwn(PHRASES, key)) void speech.say(key); });
  }

  dressTools() {
    const bar = this.strip.tools, box = el('da-crayons'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Choose a crayon');
    CRAYONS.forEach((color, i) => {
      const b = button('da-crayon', 'crayon ' + (i + 1)); b.style.setProperty('--c', color); b.append(el('da-crayon-tip', 'span'));
      b.addEventListener('pointerdown', e => { e.stopPropagation(); if (this.strip?._live) return; this.pen = i; this.ink.pen = color; sfx.play('ink_touch'); this.markPen(); this.keep(); });
      box.append(b);
    });
    bar.append(box); this.crayons = box; this.markPen();
  }
  markPen() { [...this.crayons.children].forEach((b, i) => { b.classList.toggle('is-picked', i === this.pen); b.setAttribute('aria-pressed', String(i === this.pen)); }); }

  /** A quick look at what somebody asked for, when the picture is out of sight. */
  peek() {
    if (this.phase !== 'draw') return;
    if (this.level !== MEMORY || !this.wish.classList.contains('is-hidden')) { this.stage.play('pop'); this.wish.classList.remove('is-hop'); void this.wish.offsetWidth; this.wish.classList.add('is-hop'); return; }
    this.peeks++; this.stage.play('pop'); this.wish.classList.remove('is-hidden'); clearTimeout(this.peekTimer); this.peekTimer = this.later(PEEK_MS, () => this.wish.classList.add('is-hidden'));
  }

  // --------------------------------------------------------------- her page
  changed(_state, d) {
    this.redraw(); this.setGo(); this.keep();
    if (d?.type === 'free' && this.act?.me) void this.stage.script(() => this.stage.to(this.act.me, { sy: 1 }, 260, 'back', { sy: 1.05 }));
  }
  /** Cut out what is on the page now and hand it to the scene. Free lines wait their turn:
   * a page full of colouring must never make her next line late. */
  redraw(first = false) {
    const coach = this.strip.coach, l = coach.letters[0], matched = new Set(l.matched), fresh = [...matched].filter(i => !this.seen.has(i)).sort((a, b) => a - b);
    this.seen = matched; const own = this.pic.id === 'own';
    const cut = () => {
      const { lines, flip, has } = linesFrom(coach), done = lines.length && (own || !has || has.size);
      const use = has ? lines.filter(x => !x.f || has.size) : lines;
      if (this.act) this.act.drawn(done ? new Puppet(this.pic, own ? use.map(x => ({ ...x, f: undefined })) : use, { flip, has: own ? null : has, from: this.act.puppet }) : new Puppet(this.pic, []), matched, fresh);
    };
    // Her line settles on the page first; the scissors come a frame later.
    const late = this.cut; cancelAnimationFrame(this.cutting); this.cut = null; if (late?.fresh.length) { late(); }
    if (first) return cut();
    this.cut = Object.assign(cut, { fresh }); this.cutting = requestAnimationFrame(() => setTimeout(() => this.snip(cut), 0));
  }
  /** Cut now, if that is still to do. */
  snip(only = this.cut) { if (!only || this.cut !== only) return; this.cut = null; if (this.alive && this.strip && this.phase === 'draw') only(); }
  get whole() { const c = this.strip?.coach; return !!c && (this.pic.id === 'own' ? c.strokes.length > 0 : c.done); }
  setGo() {
    const on = this.whole && this.phase === 'draw'; if (!this.go.hidden === on) return;
    if (on) this.counts();
    this.go.hidden = !on; this.root.classList.toggle('is-ready', on); if (!on) return;
    const sent = sentFor('picture', { id: this.pic.id }); this.go.setAttribute('aria-label', sent ? 'Take my drawing to the party' : 'Give them my drawing');
    const img = el('', 'img'); img.src = 'assets/art/final/' + (FACES[sent?.host || this.act?.constructor.who || this.pic.who] || FACES.bear) + '.webp'; img.alt = ''; img.draggable = false;
    this.go.replaceChildren(img, el('da-go-arrow', 'span')); this.go.lastChild.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 32H50M35 17L51 32L35 47" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    if (this.pic.id !== 'own') sfx.play('ink_done');
    if (sent && !this.told) { this.told = true; this.later(900, () => { if (this.phase === 'draw' && !this.go.hidden && !this.strip?._live && !speech.isSpeaking()) void speech.say('party_bring'); }); }
  }
  keep() {
    if (!this.strip || this.phase !== 'draw') return this.saving;
    const sheet = this.strip.state(); this.save.now = sheet.strokes.length ? { id: this.pic.id, level: this.level, pen: this.pen, sheet, drawn: this.whole, ...(this.counted ? { counted: this.counted, ...(this.hung ? { hung: this.hung } : {}) } : {}), ...(this.for ? { for: this.for } : {}) } : null;
    return (this.saving = saveAlong(this.save));
  }

  // --------------------------------------------------------------- off it goes
  async send() {
    if (this.phase !== 'draw' || !this.whole || this.strip._live) return; this.snip();
    this.phase = 'play'; const turn = this.turn, { lines, flip } = linesFrom(this.strip.coach), own = this.pic.id === 'own', result = own ? { how: 'alone' } : this.strip.coach.result(0);
    const helped = result.how === 'helped' || this.peeks > 1, puppet = this.act.puppet;
    this.finished({ lines, flip, how: helped ? 'helped' : result.how, helped, puppet, own }); this.counted = 0;
    this.go.hidden = true; this.hush(); sfx.play('sheet_swish'); this.sheet.classList.add('is-given'); this.wish.hidden = true; this.root.classList.add('is-play');
    this.strip.destroy(); this.strip = null;
    // The little scene grows to the whole screen with everybody still in it.
    this.grow = 0; const from = this.views(false), to = this.views(true); let t = 0;
    await this.stage.script(() => this.stage._hold(dt => { t += dt; const u = Math.min(1, t / (calm() ? 60 : 620)), v = 1 - (1 - u) ** 3; this.lay(from, to, v); return u >= 1; }));
    this.grow = null; if (!this.alive || turn !== this.turn) return; this.arrange();
    // Made for somebody: they are waiting for it, whole. Nobody eats it here first, and nothing else is offered.
    if (sentFor('picture', { id: this.pic.id })) { this.phase = 'after'; this.root.classList.add('is-after'); this.later(7000, () => { if (turn === this.turn && this.phase === 'after' && !router.isMoving()) this.offer(); }); return; }
    const ended = await this.stage.script(() => this.act.play()); this.hint(null);
    if (!this.alive || turn !== this.turn || typeof ended === 'symbol') return;
    this.phase = 'after'; this.root.classList.add('is-after'); this.offer();
  }
  hush() { try { speech.cancel?.(); } catch { /* quiet */ } }
  /** Her drawing itself goes to whoever asked: it leaves the scene here, from exactly where it stands. */
  lift() {
    const me = this.act?.me, r = this.canvas.getBoundingClientRect(); if (!me?.puppet?.layers.length) return null;
    const k = me.size * this.stage.u / 100, o = me.puppet.spot(me.from), at = { x: r.left + this.stage.X(me.x) + (50 - o.x) * k, y: r.top + this.stage.Y(me.y) + (50 - o.y) * k, size: 100 * k };
    this.act.drawn(new Puppet(this.pic, []), new Set(), []); return at;
  }

  /** The picture is whole: that was her part, and it counts whether or not she stays to see it
   * played. Pressing go, or a line added later, makes the same one again and never a second. */
  counts(picture = false) {
    if (!this.whole || this.pic.id === 'own' || this.phase !== 'draw') return;
    if (picture) this.snip();
    const { lines, flip } = linesFrom(this.strip.coach), result = this.strip.coach.result(0), helped = result.how === 'helped' || this.peeks > 1;
    this.finished({ lines, flip, how: helped ? 'helped' : result.how, helped, puppet: picture ? this.act?.puppet : null, own: false, quiet: true });
  }
  finished({ lines, flip, how, helped, puppet, own, quiet = false }) {
    const s = this.save, had = this.counted, at = had || Date.now(), id = this.pic.id; this.counted = at;
    if (!own && !had) { const step = climb(s, { level: this.level, helped, at }); Object.assign(s, step.hand); this.climbed = step.climbed; }
    s.made[id] = [...(s.made[id] || []).filter(m => m.at !== at), { at, level: this.level, how, ...(flip ? { flip: 1 } : {}), ...(this.second ? { e: 1 } : {}), ink: cleanInk(toKept(lines)) }]; if (s.made[id].length > 4) s.made[id].splice(1, s.made[id].length - 4);
    s.recent = [...s.recent.filter(r => r !== id), id].slice(-8); if (!had) s.count++; if (quiet) this.keep(); else { s.now = null; this.for = ''; this.saving = saveAlong(s); }
    const png = puppet?.png(560);
    // One drawing, one picture on the wall: a finished one takes the place of the one kept as she left.
    if (png) { const old = this.hung, turn = this.turn; this.hanging = saveBridgePicture({ id: drawingById(id) ? id : 'along-' + id, step: Math.min(2, this.level), png, strokes: lines.map(l => l.pts.map(p => ({ x: p.x, y: p.y }))), attemptId: 'along:' + id + ':' + at.toString(36), coordinateSpace: 'glyph', at }).then(async kept => { if (!kept?.key) return; if (old && old !== kept.key) await db.del('gallery', old); if (quiet && turn === this.turn) this.hung = kept.key; }).catch(() => {}); }
    if (!quiet) bus.emit('draw-along:finished', { id, level: this.level, how });
    void bring('picture', { id, lines: toKept(lines) }, { after: sentFor('picture', { id }) ? 1500 : 5200, quiet, still: () => this.alive && this.pic.id === id && this.phase !== 'draw', from: () => this.lift() });
  }

  // --------------------------------------------------------------- and then
  /** Two people with a wish, and a clean sheet. Whatever is on the stage can still be played with. */
  offer() {
    const picks = [...wishesAfter(this.save, this.pic.id), OWN];
    this.next.replaceChildren(...picks.map(pic => {
      const b = button('da-card', pic.id === 'own' ? 'A clean sheet of my own' : 'Draw a ' + pic.label); b.dataset.picture = pic.id;
      const img = pic.id === 'own' ? el('da-card-blank', 'span') : wishOf(pic, CRAYONS[pic.pen || 0]); b.append(img);
      tapify(b, () => { sfx.play('tap'); void this.open(pic, this.begun(pic)); }); return b;
    }));
    this.next.hidden = false;
    void import('../draw/onward.js').then(({ offerOnward }) => { if (this.alive && this.phase === 'after') this.onward = offerOnward(this.root, { from: 'along', subject: this.pic.id, after: 9000, onGo: async () => { await this.saving; } }); }).catch(() => {});
  }
  /** The half of it she drew before somebody asked for something else, if there is one. */
  begun(pic) {
    if (pic.id === 'own') return null; const here = comeTo({ aside: this.save.aside }, { id: pic.id }); this.save.aside = here.aside; this.for = here.resume?.for || '';
    if (here.resume) this.save.now = here.resume; return here.resume;
  }
  /** One of a few things to tap, shown on the stage. Resolves with the one she picked. */
  choose(list) {
    return new Promise(done => {
      this.next.replaceChildren(...list.map(({ id, art, label }) => { const b = button('da-card da-card--thing', label), img = el('', 'img'); img.src = 'assets/art/final/' + art + '.webp'; img.alt = ''; b.append(img); tapify(b, () => { sfx.play('pop'); this.next.hidden = true; done(id); }); return b; }));
      this.next.hidden = false;
    });
  }
  /** While a part is missing her page helps by itself (coach.js). This is for everything else that waits
   *  for her: a clean sheet, the button that sends a finished picture off, and the cards. */
  waiting(turn) {
    if (!this.next.hidden) return this.next.children[turn % Math.max(1, this.next.children.length)]; if (this.phase !== 'draw' || !this.strip || this.strip._live) return null;
    return !this.go.hidden ? this.go : this.pic?.id === 'own' && !this.strip.coach.strokes.length ? { el: this.sheet, draw: true } : null;
  }
  hint(x, y) { if (x == null) { this.ring.hidden = true; return; } this.ringAt = { x, y }; this.ring.hidden = false; this.placeRing(); }
  placeRing() { if (this.ring.hidden || !this.ringAt) return; this.ring.style.transform = `translate(${this.stage.X(this.ringAt.x)}px, ${this.stage.Y(this.ringAt.y)}px)`; }
  count(n) {
    this.tally.textContent = String(n); this.tally.classList.remove('is-new'); void this.tally.offsetWidth; this.tally.classList.add('is-new');
    // Each new ray gets its light immediately. If she draws a burst, say only the
    // standing total when she pauses, never a queue of out-of-date numbers.
    const turn = this.turn, phase = this.phase, key = 'digit_' + n;
    const cue = this.countCue = (this.countCue || 0) + 1;
    if (n >= 10 || !Object.hasOwn(PHRASES, key)) return;
    const speak = () => {
      if (cue !== this.countCue || turn !== this.turn || phase !== this.phase || this.strip?._live || speech.isSpeaking()) return;
      void speech.say(key);
    };
    if (phase === 'draw') this.later(720, speak);
    else speak();
  }

  touch(kind, e) {
    if (!this.act || this.phase === 'draw' || this.phase === 'open') return;
    if (kind === 'down') { this.finger = e.pointerId; this.hint(null); try { this.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } } else if (e.pointerId !== this.finger) return;
    const r = this.canvas.getBoundingClientRect(); this.act.touch(kind, this.stage.at(e.clientX - r.left, e.clientY - r.top), { x: e.clientX - r.left, y: e.clientY - r.top });
    if (kind === 'up') this.finger = null;
  }

  // --------------------------------------------------------------- where things are
  /** Her page on the side of her drawing hand, the scene where her arm never covers it. */
  views(full) {
    const W = this.root.clientWidth, H = this.root.clientHeight, tall = H > W * 1.02;
    if (full) return { W, H, tall, view: { x: 0, y: 0, w: W, h: H }, room: { x: 0, y: 0, w: W, h: H } };
    if (tall) { const h = Math.round(H * 0.4); return { W, H, tall, view: { x: 0, y: 0, w: W, h }, room: { x: 0, y: 0, w: W, h: h + 26 }, sheet: { x: 10, y: h, w: W - 20, h: H - h - 10 } }; }
    const w = Math.round(Math.min(H * 0.97 + 60, W * 0.62)), left = settings.get().handedness === 'left';
    return { W, H, tall, view: { x: left ? w : 0, y: 0, w: W - w, h: H }, room: { x: 0, y: 0, w: W, h: H }, sheet: { x: left ? 10 : W - w, y: 10, w: w - 10, h: H - 20 } };
  }
  lay(a, b = a, u = 1) {
    const mix = (p, q) => Object.fromEntries(Object.keys(p).map(k => [k, p[k] + (q[k] - p[k]) * u]));
    this.stage.layout(b.W, b.H, mix(a.view, b.view), mix(a.room, b.room));
  }
  arrange() {
    if (!this.root?.clientWidth || this.grow != null) return;
    // Her page stays where it is until she lifts.
    this.turned = !!this.strip?._live; if (this.turned) return;
    const v = this.views(this.phase === 'play' || this.phase === 'after'); this.lay(v);
    this.root.classList.toggle('is-tall', v.tall); this.root.classList.toggle('is-left', settings.get().handedness === 'left');
    if (v.sheet) for (const [k, p] of [['left', 'x'], ['top', 'y'], ['width', 'w'], ['height', 'h']]) this.sheet.style[k] = v.sheet[p] + 'px';
    this.root.style.setProperty('--view-x', v.view.x + 'px'); this.root.style.setProperty('--view-w', v.view.w + 'px'); this.root.style.setProperty('--view-h', v.view.h + 'px');
    this.placeRing();
  }

  async leave() { if (this.strip?._live) return false; if (this.strip) { this.counts(true); await this.hanging; } await this.keep(); await this.saving; await delivered(); return true; }
  destroy() {
    this.alive = false; this.beckoning?.stop(); this.off?.(); for (const id of this.timers) clearTimeout(id); cancelAnimationFrame(this.raf); cancelAnimationFrame(this.fit); cancelAnimationFrame(this.cutting);
    this.onward?.destroy(); this.watch?.disconnect(); this.act?.hushRain?.(); this.stage?.clear(); this.strip?.destroy(); this.home?.destroy?.(); this.mute?.destroy?.(); this.root?.remove();
  }
}

let game = null;
export const drawAlong = {
  id: 'draw-along',
  async mount(host, params) { game = new Along(host, params); await game.start(); },
  unmount() { game?.destroy(); game = null; },
  async beforeLeave() { return game ? game.leave() : true; },
  async beforeBreak() { return this.beforeLeave(); },
  busy() { return !!game?.strip?._live || game?.phase === 'play'; },
  onBack() { if (!game?.strip?._live) void router.go('map', {}, { dir: 'right' }); },
  get room() { return game; },
};
export default drawAlong;
export { picture };
