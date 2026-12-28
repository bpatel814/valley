// words-room.js - someone needs their name written (route `words-room`).
//
// Ba comes up holding a blank tag. Rayna writes BA on one strip, and each letter she
// finishes turns up on Ba's tag straight away, in her own ink. When the word is whole the
// tag is Ba's and Ba does something silly with it: the endings are the old Valley's best
// (word-alive.js), kept as they are. Then two more friends are waiting with blank tags.
//
// Replaces nothing: js/world/screens/meadow.js still runs the old Valley. Everything new
// is kept under `next:words-room:v1`; old labels are read so an old tag is still hers.

import router, { homeButton, muteButton, iconSVG } from '../world/router.js';
import { addScenery } from '../world/scene.js';
import { mountArrival, loadWordAliveStyles } from '../world/word-alive.js';
import { parcelPerson } from '../world/word-parcels.js';
import { paintWayBack } from '../world/way-back.js';
import art from '../world/art.js';
import bus from '../world/bus.js';
import sfx from '../audio/sfx.js';
import speech, { hasOwnLine } from '../audio/speech.js';
import { PHRASES } from '../data/phrases.js';
import db from '../state/db.js';
import settings from '../state/settings.js';
import progress from '../state/progress.js';
import { today } from '../state/session.js';
import { claimWordGag } from '../state/drawing-gags.js';
import { loadMeadowLabels } from '../state/meadow-labels.js';
import { WORDS, displayWord, wordInfo, wordsForLevel, nextWordChoices } from '../data/words.js';
import { christmasActive, seasonalWordArtKey } from '../data/season.js';
import { paperTaps } from './paper-tap.js';
import { addCards } from './word-cards.js';
import { wordPicture } from './word-picture.js';
import { WordStrip } from './word-strip.js';
import { drawMarks, marksFrom, paintInk, LETTER_INKS, letterColor } from './ink-paint.js';
import memory from './writing-memory.js';
import { bring, sentFor, whenFree } from './asks.js';
import { beckon } from './beckon.js';

export const ROOM_KEY = 'next:words-room:v1';
/** A strip holds a short word at a size she can write. Longer names stay in the old Valley. */
export const LONGEST = 7;
const TOYS = new Set(['BEAR', 'CHELLAR', 'UNICORNKITTY']);

const calm = () => document.documentElement.classList.contains('reduced-motion') || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const make = (tag, cls) => { const el = document.createElement(tag); if (cls) el.className = cls; return el; };

// ------------------------------------------------------------------------ her shelf

const okWord = word => typeof word === 'string' && WORDS.some(w => w.word === word);
const okSnap = s => s && Array.isArray(s.strokes) && s.strokes.every(p => Array.isArray(p) && p.length && p.every(q => Number.isFinite(q?.x) && Number.isFinite(q?.y)));
/** Reads what it knows, keeps every stroke, and drops only rows that are not words. */
export function normaliseRoom(raw) {
  const out = { v: 1, word: null, drafts: {}, labels: {}, recent: [], blank: [] };
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return out;
  if (okWord(raw.word)) out.word = raw.word;
  for (const [word, state] of Object.entries(raw.drafts || {})) if (okWord(word) && state?.word === word && Array.isArray(state.strokes) && (state.strokes.length || Array.isArray(state.pool) && state.pool.length)) out.drafts[word] = state;
  for (const [word, l] of Object.entries(raw.labels || {})) if (okWord(word) && Array.isArray(l?.snapshots) && l.snapshots.length === word.length && l.snapshots.every(okSnap)) out.labels[word] = { ...l, word };
  out.blank = (Array.isArray(raw.blank) ? raw.blank : []).filter(okWord).slice(-40);      // the ones she likes on blank paper
  out.recent = (Array.isArray(raw.recent) ? raw.recent : []).filter(okWord).slice(-12);
  return out;
}
/** Which word to open on: one she left half written, else at first the shortest name of someone she loves. */
export function openingWord(shelf, deck, { asked = null, finished = 0, back = false } = {}) {
  if (back && deck.some(w => w.word === shelf.word)) return shelf.word;      // the page was reloaded under her
  if (asked && deck.some(w => w.word === asked)) return asked;
  const half = shelf.word && shelf.drafts[shelf.word] ? shelf.word : Object.keys(shelf.drafts)[0];
  if (half) return half;
  const fresh = deck.filter(w => !shelf.recent.slice(-4).includes(w.word)), near = fresh.length ? fresh : deck, names = near.filter(w => w.kind === 'name');
  return (finished < 3 ? (names.length ? names : near).reduce((a, b) => (b.word.length < a.word.length ? b : a)) : near[0]).word;
}
export const purposeOf = word => (parcelPerson(word) ? 'tag' : TOYS.has(word) ? 'label' : 'sign');

/** Her letters, one canvas each, the way the endings take them. */
function inkLabel(word, snapshots, className = '', colors = null) {
  const label = make('div', 'meadow-ink-label' + (className ? ' ' + className : ''));
  label.dataset.word = word;
  label.setAttribute('aria-label', displayWord(word).toLowerCase() + ' written by the child');
  (snapshots || []).forEach((snap, i) => {
    const canvas = make('canvas'); canvas.setAttribute('aria-hidden', 'true'); label.append(canvas);
    requestAnimationFrame(() => {
      if (!canvas.isConnected) return;
      const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth || 60, h = canvas.clientHeight || 60, k = Math.min(w, h) / 100, g = canvas.getContext('2d');
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      if (!g) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const ox = (w - 100 * k) / 2, oy = (h - 100 * k) / 2;
      (snap?.strokes || []).forEach((path, s) => paintInk(g, path.map(p => ({ x: ox + p.x * k, y: oy + p.y * k, p: p.p })), { color: colors?.[i] || letterColor(i), width: Math.max(3, 8 * k), kind: 'marker', seed: s + 1 }));
    });
  });
  return label;
}

// ------------------------------------------------------------------------- the room

class Room {
  constructor(host, params) { this.host = host; this.params = params || {}; this.alive = true; this.timers = new Set(); this.shelf = normaliseRoom(null); this.oldLabels = {}; this.seen = new Set(); this.stage = 'open'; }

  wait(ms) { return new Promise(done => { const id = setTimeout(() => { this.timers.delete(id); done(); }, ms); this.timers.add(id); }); }

  async start() {
    loadWordAliveStyles(); loadStyles();
    const [raw, old] = await Promise.all([db.get('kv', ROOM_KEY).catch(() => null), loadMeadowLabels().catch(() => null), memory.ready()]);
    if (!this.alive) return;
    this.shelf = normaliseRoom(raw); this.oldLabels = old?.labels || {};
    this.level = ['grow', 'challenge'].includes(settings.get().learningLevel) ? settings.get().learningLevel : 'explore';
    this.deal();
    await art.ensure([...new Set(this.deck.slice(0, 10).flatMap(w => [w.art, seasonalWordArtKey(w.art, settings.get())]))]).catch(() => {});
    if (!this.alive) return;
    const root = this.root = make('div', 'words-room');
    addScenery(root, 'meadow', { foreground: false });
    this.home = homeButton(); this.mute = muteButton();
    // Sent here by the blank tag at Ba's house: the door goes back there with the new word.
    if (this.params.from === 'ba-house') {
      paintWayBack(this.home, 'ba-room');
      this.home.addEventListener('click', event => { event.stopImmediatePropagation(); sfx.play('door'); this.leave(); }, { capture: true });
    }
    this.friend = make('button', 'wr-friend'); this.friend.type = 'button';
    this.friend.addEventListener('click', () => this.greet());
    this.sheet = make('div', 'wr-sheet');
    this.others = make('div', 'wr-others');
    this.finale = make('div', 'wr-finale meadow'); this.finale.hidden = true;
    root.append(this.friend, this.sheet, this.others, this.finale, this.home, this.mute);
    this.note = make('div', 'wr-note'); this.note.hidden = true; this.note.lang = 'gu'; this.note.setAttribute('role', 'status'); root.append(this.note);
    this.cards = addCards(this);
    paperTaps(root, () => this.stage === 'write' ? this.strip : null, '.wr-more, .wr-friend, .way-back, .mute');
    this.host.append(root);
    // While she writes, her page helps by itself. When two friends are waiting to be picked, one of them hops.
    this.beckoning = beckon(root, { next: turn => this.stage === 'choose' && this.others.children[turn % Math.max(1, this.others.children.length)], key: () => this.stage + this.word });
    this.observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { cancelAnimationFrame(this.fit); this.fit = requestAnimationFrame(() => this.arrange()); }) : null;
    this.observer?.observe(root);
    this.arrange();
    const finished = Object.keys(this.shelf.labels).length;
    const resume = this.params.preferDraft && Object.keys(this.shelf.drafts).some(word => this.deck.some(w => w.word === word));
    this.open(openingWord(this.shelf, this.deck, { asked: resume ? null : String(this.params.word || '').toUpperCase(), finished, back: Array.isArray(this.params.strokes) }));
  }

  /** Today's friends: the old Valley's own order, short enough for one strip. */
  deal() {
    const plays = (progress.get()?.words?.RAYNA?.plays || 0) + (this.shelf.labels.RAYNA ? 3 : 0);
    const written = new Set(Object.values(this.shelf.labels).filter(l => today(l.updatedAt) === today()).map(l => l.word));
    this.deck = wordsForLevel(this.level, Math.random, settings.get().valleyProfile, plays, undefined, undefined, written).filter(w => w.art && w.word.length <= LONGEST);
    // Somebody who sent her here asks for a word they can use, whatever today's order is.
    const asked = this.params.from ? wordInfo(String(this.params.word || '').toUpperCase()) : null;
    if (asked?.art && !this.deck.includes(asked) && asked.word.length <= LONGEST) this.deck = [asked, ...this.deck];
  }

  arrange() {
    if (!this.root) return;
    const w = this.root.clientWidth, h = this.root.clientHeight;
    this.root.classList.toggle('is-tall', h > w);
    this.root.classList.toggle('is-left', settings.get().handedness === 'left');
    this.printTag(); this.where?.layout();
  }

  label(word) { return this.shelf.labels[word] || this.oldLabels[word] || null; }

  // ------------------------------------------------------------- someone comes up

  open(word) {
    this.cards.update(word); this.note.hidden = true; this.repair = this.once = false; this.noteFor = null;
    this.named = false;
    this.lastNameAt = -Infinity;
    this.stage = 'write'; this.word = word; this.seen.add(word); this.shelf.word = word;
    this.ending?.destroy(); this.ending = null; this.where?.destroy(); this.where = null; this.finale.hidden = true; this.finale.replaceChildren();
    this.root.classList.remove('is-finale', 'is-writing', 'is-choosing', 'is-where');
    this.friend.replaceChildren(wordPicture(word, 'wr-friend-pic'), this.tag = make('span', 'wr-tag'));
    this.tag.append(this.tagInk = make('canvas'));
    this.friend.dataset.word = word; this.friend.setAttribute('aria-label', displayWord(word).toLowerCase());
    this.friend.classList.remove('is-coming', 'is-happy'); void this.friend.offsetWidth; this.friend.classList.add('is-coming');
    this.sheet.replaceChildren(); this.sheet.className = 'wr-sheet';
    this.strip?.destroy();
    const draft = this.shelf.drafts[word];
    this.strip = new WordStrip(this.sheet, { word, purpose: purposeOf(word), resume: draft || null,
      readsWord: true,
      // A word she can write may be written on the blank side. It opens on the side she used last.
      turns: memory.knows(word), card: this.shelf.blank.includes(word), onTurn: blank => { this.shelf.blank = [...this.shelf.blank.filter(w => w !== word), ...(blank ? [word] : [])]; void this.keep(); this.lastNameAt = -Infinity; this.sayName(); },
      onLetter: () => {
        // The last accepted lift owns the name. Moving the paper can wait.
        if (this.strip.done) this.nameFinishedWord();
        this.printTag(true); this.hop();
      }, onChange: (state, act) => this.changed(state, act), onDone: result => { void this.finish(result); } });
    requestAnimationFrame(() => this.sheet.classList.add('is-here'));
    this.root.classList.toggle('is-writing', this.strip.state().strokes.length > 0);
    this.printTag(); this.others.replaceChildren();
    // One thing at a time: the word is asked for once she can see who is asking, and a crayon waits where it
    // begins. The little name tags stay put even when a friend has to wait for another day.
    const strip = this.strip;
    void this.wait(450).then(() => {
      if (this.alive && this.strip === strip && !this.cards.open && this.stage === 'write' && !strip.busy && !strip.done && !strip.coach.strokes.length) this.sayName();
    });
    // An unhurried child keeps the same paper. The tag pack is always within reach.
    void this.keep();
  }

  leave() {
    const back = this.params.from === 'ba-house';
    void router.go(back ? 'ba-house' : 'map', back && this.wrote ? { fresh: this.wrote } : {}, { dir: 'right' });
  }

  hop(cls = 'is-hopping') { this.friend.classList.remove(cls); void this.friend.offsetWidth; this.friend.classList.add(cls); }
  // A run of taps can bounce the friend without restarting the name mid-syllable.
  sayName() {
    const now = performance.now();
    if (this.strip?.busy || this.strip?.done || speech.isSpeaking() || now - this.lastNameAt < 1600) return;
    this.lastNameAt = now; const word = this.word, key = 'wr_' + word;
    void hasOwnLine(key).then(own => { if (this.alive && this.word === word && !this.strip?.busy && !this.strip?.done) void (own ? speech.say(key) : speech.word(word)); }, () => {});
  }
  greet() { if (this.stage !== 'write') return; this.hop(); this.sayName(); }

  /** The small tag the friend is holding: whole letters only, in her ink, as she makes them. */
  printTag(fresh = false) {
    const c = this.tagInk;
    if (!c?.isConnected || !this.strip) return;
    const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d');
    if (!w || !h || !g) return;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const coach = this.strip.coach, strokes = coach.printed().filter(s => coach.letters[s.letter].done);
    const sheet = strokes.length ? marksFrom(this.word, strokes, {}) : null;
    if (sheet) drawMarks(g, sheet, { x: w * 0.06, y: h * 0.1, w: w * 0.88, h: h * 0.8 }, { width: 1.35 });
    if (fresh) { this.tag.classList.remove('is-new'); void this.tag.offsetWidth; this.tag.classList.add('is-new'); }
  }

  nameFinishedWord() {
    if (!this.alive || this.named) return;
    this.named = true;
    void speech.word(this.word);
  }
  encourage(gu, word) {
    const cue = this.noteFor = {};
    this.note.textContent = gu; this.note.hidden = false;
    void this.wait(2550).then(() => { if (this.noteFor === cue && word === this.word) this.note.hidden = true; });
  }
  changed(state, act) {
    if (act?.type === 'miss' && !this.repair) {
      this.repair = true; this.encourage('ધીરે ધીરે, ફરી લખીએ.', this.word);
    } else if (act?.type === 'step') {
      if (this.repair || act.again || act.fixed) this.encourage('વાહ! ફરી પ્રયત્ન કર્યો!', this.word);
      else if (act.letterDone?.length && !this.strip.done && !this.once) {
        this.once = true; this.encourage(wordInfo(this.word)?.kind === 'name' ? 'એક એક અક્ષર, આખું નામ!' : 'એક એક અક્ષર, આખો શબ્દ!', this.word);
      }
      this.repair = false;
    }
    if (!this.strip.done) this.named = false;
    this.root.classList.toggle('is-writing', state.strokes.length + (state.pool?.length || 0) > 0);
    if (state.strokes.length || state.pool?.length) this.shelf.drafts[this.word] = state; else delete this.shelf.drafts[this.word];
    this.printTag();
    void this.keep();
  }

  /** The two waiting their turn, each with a tag: blank, or the one she wrote before. */
  offer(big = false) {
    const word = this.word, picks = nextWordChoices(this.deck, word, this.seen);
    if (this.seen.size > this.deck.length - 2) this.seen = new Set([word]);
    this.others.replaceChildren(...picks.map(({ word: next }) => {
      const b = make('button', 'wr-other'); b.type = 'button'; b.dataset.word = next;
      b.setAttribute('aria-label', 'write ' + displayWord(next).toLowerCase());
      const tag = make('span', 'wr-other-tag'), had = this.label(next);
      if (had) tag.append(inkLabel(next, had.snapshots, 'wr-other-ink', had.inkColors));
      b.append(wordPicture(next, 'wr-other-pic'), tag);
      b.addEventListener('pointerdown', () => b.classList.add('is-down'));
      for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => b.classList.remove('is-down'));
      b.addEventListener('click', () => { if (this.word !== word || !b.isConnected || this.strip?.busy && this.stage === 'write') return; sfx.play('tap'); this.open(next); });
      return b;
    }));
    if (big) {
      const again = make('button', 'wr-again'); again.type = 'button'; again.setAttribute('aria-label', 'write ' + displayWord(word).toLowerCase() + ' again');
      again.innerHTML = iconSVG('replay'); again.prepend(wordPicture(word, 'wr-again-pic'));
      again.addEventListener('click', () => { if (this.word === word) { sfx.play('tap'); this.open(word); } });
      this.others.append(again);
    }
  }

  // ------------------------------------------------------------- the word is whole

  async finish(result) {
    const word = this.word, letters = [...word];
    this.stage = 'finale'; this.note.hidden = true;
    const coach = this.strip.coach, hers = coach.printed();
    const snapshots = letters.map((glyph, i) => ({ version: 1, coordinateSpace: 'glyph', glyph,
      strokes: hers.filter(s => s.letter === i).map(s => s.pts.map(p => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100, p: p.p ?? 0.5 }))) }));
    const inkColors = letters.map((_c, i) => LETTER_INKS[i % LETTER_INKS.length]);
    const before = this.label(word), plays = JSON.parse(JSON.stringify(progress.get()?.words || {})), times = plays[word]?.plays || 0;
    const labels = { ...this.oldLabels, ...this.shelf.labels };   // as they were: the endings know her older ones
    // Hers from this moment, whatever happens next: the door, the home button, an empty battery.
    delete this.shelf.drafts[word];
    if (result.letters.filter(l => l.how === 'helped').length > 1) this.shelf.blank = this.shelf.blank.filter(w => w !== word);
    this.shelf.labels[word] = { word, snapshots, inkColors, updatedAt: Date.now(), giftEdition: times, ...(before?.nameAct ? { nameAct: before.nameAct } : {}) };
    this.shelf.recent = [...this.shelf.recent.filter(w => w !== word), word].slice(-12); this.shelf.word = null; this.wrote = word;
    void this.keep();
    // The party's little stage gets it when somebody there sent her for it, or when she puts it on the stage herself.
    const forParty = after => void bring('word', { word, letters: snapshots.map(s => s.strokes) }, { after, still: () => this.alive && this.word === word && this.stage !== 'write' }), sent = sentFor('word', { word });
    if (this.params.from) forParty(sent ? 1900 : 3200);
    // The old Valley's counters (stripes, today's play) go on counting through their own door.
    const tiers = result.letters.map(l => (l.how === 'alone' ? 3 : 2));
    void progress.recordWord(word, tiers).then(() => progress.recordPlay('word', word, 'words-room:' + word + ':' + Date.now().toString(36))).catch(() => {});
    this.printTag(true); this.hop('is-happy');
    this.nameFinishedWord();
    this.sheet.classList.add('is-given');
    await this.wait(calm() ? 200 : 620);
    if (!this.alive) return;
    // The party is waiting for it: she takes it there. Its own show is for a word nobody asked for.
    if (sent) { await this.wait(8000); if (!this.alive || this.word !== word || this.stage !== 'finale') return; }
    // Somebody sent her for it: it is theirs. Otherwise she says where it goes.
    const show = () => this.show(word, { snapshots, inkColors, labels, plays, times });
    if (this.params.from || !(await this.whereTo(word, result.sheet, show, forParty))) { if (!this.params.from) forParty(3200); if (this.alive && this.word === word) await show(); }
  }

  /** Six places want it. False when it cannot be asked here, and it has its own show as before. */
  async whereTo(word, sheet, show, forParty) {
    try {
      const [{ WhereTo }, { loadPlaces, putWord, SPOTS }, { loadBa, saveBa }, { whatHappens }] = await Promise.all([import('./word-where.js'), import('./word-places.js'), import('./ba/save.js'), import('./ba/plan.js')]);
      const [places, ba] = await Promise.all([loadPlaces(), loadBa()]), worn = ba.worn.dada?.word, dada = worn ? (await memory.growth(worn))?.latest?.marks : null, pic = wordPicture(word, ''); await pic.decode?.().catch(() => {});
      if (!this.alive || this.word !== word || !sheet?.strokes?.length) return false;
      this.strip?.destroy(); this.strip = null; this.sheet.replaceChildren(); this.root.classList.add('is-where'); this.stage = 'where';
      const active = () => this.alive && this.word === word && this.stage !== 'write';
      this.where = new WhereTo(this.root, { word, marks: sheet, picture: pic, person: !!parcelPerson(word), there: { ...places, ...(dada ? { dada: { word: worn, marks: dada } } : {}) }, calm: calm(),
        play: name => { if (active()) sfx.play(name); }, sayWord: () => { if (active() && !document.hidden) void speech.word(word); },
        // Her word may still be being said: then it waits its turn, a little.
        ask: (tries = 6) => { if (!active() || document.hidden || this.where?.phase !== 'choose') return; if (speech.isSpeaking()) { if (tries) void this.wait(400).then(() => this.where?.o.ask(tries - 1)); return; } if (PHRASES.word_where) void speech.say('word_where'); },
        // It is there from the moment she lets go, before anything funny happens.
        chosen: spot => {
          if (SPOTS.includes(spot)) void putWord(spot, { word, marks: sheet });
          if (spot === 'stage') forParty(3600);
          const did = spot === 'dada' && whatHappens(word, 'dada'); if (!did) return;
          void loadBa().then(state => { if (did.kind === 'become') { for (const who of Object.keys(state.worn)) if (state.worn[who].word === word) delete state.worn[who]; state.worn.dada = { word, day: today() }; } else if (did.kind === 'comes') state.guest = { word, who: did.guest }; else return null; return saveBa(state); }).catch(() => {});
        },
        show: () => { this.where?.destroy(); this.where = null; this.root.classList.remove('is-where'); if (active()) void show(); },
        done: () => { void this.wait(calm() ? 500 : 1500).then(() => { if (active()) this.nextWords(); }); } });
      this.root.append(this.home, this.mute); await this.where.start(); return true;
    } catch (error) { console.error('[words-room] where', word, error); this.where?.destroy(); this.where = null; this.root?.classList.remove('is-where'); return false; }
  }

  /** The word's own show: the old Valley's best endings, as they are. */
  async show(word, { snapshots, inkColors, labels, plays, times }) {
    this.stage = 'finale';
    const active = () => this.alive && this.word === word && this.stage !== 'write';
    const paint = (key, strokes, cls, colors) => inkLabel(key, strokes, cls, colors ?? (key === word ? inkColors : labels[key]?.inkColors));
    this.root.classList.add('is-finale'); this.finale.hidden = false;
    let ending = null;
    try {
      ending = this.ending = mountArrival({ word, picture: wordPicture(word, ''), ink: paint(word, snapshots, 'meadow-ink-label--result'), active, reduced: calm,
        winter: christmasActive(settings.get()), edition: times, snapshots, labels, inkLabel: paint, fresh: true, plays,
        speak: key => speech.word(key), claimGag: claimWordGag, sound: (name, scene) => sfx.play(name, scene) });
      this.finale.replaceChildren(ending.element); ending.enter();
    } catch (error) { console.error('[words-room] ending', word, error); }
    this.strip?.destroy(); this.strip = null; this.sheet.replaceChildren();
    if (ending?.nameAct) { this.shelf.labels[word].nameAct = ending.nameAct; void this.keep(); }
    // Leave the joke alone for a moment; then the next two are standing there.
    await this.wait(calm() ? 900 : 3200);
    if (!active()) return;
    // Ba asked for a word: back to her with it.
    if (this.params.from === 'ba-house') { whenFree(() => this.leave(), active); await this.wait(5000); if (!active()) return; }
    this.nextWords();
  }
  nextWords() { this.deal(); this.offer(true); this.stage = 'choose'; this.root.classList.add('is-choosing'); }

  keep() {
    const copy = JSON.parse(JSON.stringify(this.shelf));
    this.saving = (this.saving || Promise.resolve()).then(() => db.put('kv', ROOM_KEY, copy)).catch(error => console.info('[words-room] save', error?.name));
    return this.saving;
  }

  get busy() { return !!this.strip?.busy || this.stage === 'finale'; }

  destroy() {
    this.alive = false;
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear(); this.observer?.disconnect(); this.beckoning?.stop(); cancelAnimationFrame(this.fit);
    this.ending?.destroy(); this.where?.destroy(); this.strip?.destroy();
    this.mute?.destroy?.(); this.home?.destroy?.();
    this.root?.remove();
  }
}

function loadStyles() {
  if ([...document.querySelectorAll('link[rel="stylesheet"]')].some(l => /css\/next\/words-room\.css/.test(l.href))) return;
  const link = make('link'); link.rel = 'stylesheet'; link.href = './css/next/words-room.css';
  document.head.append(link);
}

let room = null;
export const wordsRoom = {
  id: 'words-room',
  async mount(host, params) { room = new Room(host, params); await room.start(); },
  unmount() { room?.destroy(); room = null; },
  async beforeLeave() { if (room?.strip?._live) return false; room?.strip?.finishNow?.(); await room?.keep(); await memory.flush(); return true; },
  async beforeBreak() { return this.beforeLeave(); },
  busy() { return !!room?.busy; },
  onBack() { if (room?.cards?.open) return room.cards.close(); if (!room?.strip?._live) room?.leave(); },
  get room() { return room; },
};
export default wordsRoom;
