// word-strip.js - one whole word on one strip, written by her.
//
//   const strip = new WordStrip(host, {
//     word: 'BA',                       // capital letters
//     purpose: 'tag',                   // 'tag' | 'sign' | 'receipt' | 'label' | 'name' | 'plain'
//     onLetter({ index, char, independent, how }) {},
//     onDone({ word, marks, sheet, state, independent, letters }) {},   // once, after her hand has left the page
//     resume: savedState,               // exactly what strip.state() returned
//     ink: { kind: 'crayon', colors: ['#873860'] },             // all optional
//   });
//   turns: true, card: true, onTurn(blank) {}   the paper has a corner she can turn over: the other side is blank
//   strip.getMarks()  her real strokes   strip.getSheet()  the same with their paper size (drawMarks / marksSVG)
//   strip.state()     JSON-safe, for resume (also strip.snapshot())    strip.undo()  strip.clear()  strip.destroy()
//
// coach.js decides, this file is only the paper: it takes her strokes, keeps them on their
// letters through zoom, rotation and return, and plays the one sound each decision earns.

import { PenInput } from '../engine/pen.js';
import { PALM_TAP_MS } from '../engine/hands.js';
import { targetStrokes } from '../engine/scorer.js';
import { bounds } from '../engine/geom.js';
import { STAGE_POINTS, STAGE_PAPER } from '../state/writing-stages.js';
import settings from '../state/settings.js';
import session from '../state/session.js';
import bus from '../world/bus.js';
import sfx, { scratch, stopScratch } from '../audio/sfx.js';
import speech, { hasOwnLine, useFamilyLine } from '../audio/speech.js';
import { PHRASES } from '../data/phrases.js';
import { Coach } from './coach.js';
import { layoutStrip, layoutSheet, mixFrames, letterInk } from './strip-layout.js';
import { paintInk, paintPlain, letterColor, marksFrom } from './ink-paint.js';
import strokeLook from './stroke-look.js';
import memory from './writing-memory.js';

// SAY_QUIET_MS: a word about a line waits until her hand has rested this long.
const SAY_MOST = 2, SAY_QUIET_MS = 1300, LETTER_SAY_MS = 260;
const ZOOM_MS = 420, LOOSE_MS = 900, SETTLE_MS = 850, HELP_AFTER_MISS_MS = 750;
const TOOL_HOLD_MS = 1200, TOOL_REST_MS = 260;
const MIN_STEP = 1.25;
const TOOLS = { undo: ['Undo', './assets/art/final/ui/undo.webp'], clear: ['Rub out this letter', './assets/art/final/ui/clear.webp'] };
TOOLS.turn = ['Turn the paper over'];
/** The corner of the paper, curling: under it is the other side. */
const CORNER = '<svg viewBox="0 0 84 84" aria-hidden="true"><path class="nx-under" d="M10 0H84V74Z"/><g class="nx-dots"><circle cx="50" cy="13" r="4"/><circle cx="70" cy="13" r="4"/><circle cx="70" cy="33" r="4"/></g><path class="nx-curl" d="M10 0Q24 36 12 70Q48 58 84 74Z"/></svg>';
/** One sound per decision. Names the bank does not have yet are simply silent. */
const SOUND = { touch: 'ink_touch', hint: 'ink_hint', step: 'ink_step', fix: 'ink_fix', done: 'ink_done', undo: 'ink_undo' };

const clock = () => performance.now();
const calm = () => document.documentElement.classList.contains('reduced-motion') || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const ease = u => 1 - (1 - u) ** 3;
const play = name => { try { sfx.play(name); } catch { /* a missing sound never stops her */ } };

/** The strip brings its own stylesheet, wherever it is mounted. */
function loadStyles() {
  if ([...document.querySelectorAll('link[rel="stylesheet"]')].some(l => /css\/next\/word-strip\.css/.test(l.href))) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet'; link.href = './css/next/word-strip.css';
  document.head.append(link);
}

/** One short line for the one thing to fix, by what kind of line is missing. */
const LINES = { bar: 'ink_bar', leg: 'ink_leg', curve: 'ink_curve', join: 'ink_join', keep: 'ink_keep', start: 'ink_start', fits: 'ink_match', side: 'ink_side', slant: 'ink_slant', top: 'ink_top', bottom: 'ink_bottom', bump: 'ink_bump' };
/** What says nearly the same until a new line has its recording. */
const STANDS_IN = { ink_side: 'ink_start', ink_slant: 'ink_start', ink_top: 'ink_bar', ink_bottom: 'ink_bar', ink_bump: 'ink_curve' };
function clueLine(d) {
  if (d.why === 'short') return d.name === 'round' ? LINES.join : LINES.keep;
  const name = d.name || '';
  if (name === 'top-bar') return LINES.top;
  if (name === 'bottom-bar') return LINES.bottom;
  if (name.endsWith('bar')) return LINES.bar;
  if (name === 'stem') return LINES.side;
  if (name === 'slant' && 'RKQ'.includes(d.char) && d.index > 0) return LINES.leg;
  if (name === 'slant') return LINES.slant;
  if (name === 'curve' && 'BPRD'.includes(d.char)) return LINES.bump;
  if (name === 'curve' || name === 'round' || name === 'shape') return LINES.curve;
  return LINES.start;
}

export class WordStrip {
  constructor(host, opts = {}) {
    const { word, purpose = 'plain', onLetter, onDone, onChange, readsWord = false, resume = null, ink = null, stages = null,
      tools = true, voice = true, paper = true, lights = true, settleMs = SETTLE_MS, record = true, glyphs = null, drawing = false, stay = false, tuning = {}, turns = false, card = false, onTurn = null } = opts;
    loadStyles();
    this.host = host;
    // `drawing`: one whole picture on the page instead of a word (glyphs: { '*': glyph }).
    // `stay`: once it is whole the page stays open and every line she adds is hers.
    this.drawing = !!drawing; this.stay = !!stay;
    this.word = drawing ? String(word || '*').slice(0, 1) : String(word || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    this.purpose = purpose;
    this.onLetter = onLetter || (() => {});
    this.onDone = onDone || (() => {});
    this.onChange = onChange || (() => {}); this.onTurn = onTurn || (() => {}); this.turns = !!turns && !drawing;
    this.ink = ink || {};
    this.kind = this.ink.kind || 'crayon';
    this.voice = !!voice;
    this.readsWord = readsWord;
    this.record = !!record && !drawing;
    this.lights = !!lights;
    this.settleMs = settleMs;
    this.finished = false;           // onDone has been called
    this._stagesGiven = Array.isArray(stages);
    this._timers = new Set();
    this._loose = [];                // ink that did not count, on its way off the paper
    this._sets = [];                 // strokes that have just counted, glowing for a moment
    this._live = null;
    this._lastPenAt = -Infinity;
    this._liftedAt = 0;
    this._fixes = 0;

    this.coach = new Coach(this.word, { stages: stages || memory.shownFor(this.word), unsure: stages ? [] : memory.unsureFor(this.word), glyphs, drawing, tuning, emit: (name, detail) => this._announce(name, detail) });
    // A word has itself printed over it, and one place for each letter; a picture has its string of lights.
    this._byWord = !this.drawing;
    if (this.turns && card) this.coach.setCard(true);
    this._build(tools, paper);
    this.look = strokeLook.attach(this.page, { toPage: p => this.toPage(p), hand: this._hand(), bus: false, trail: lights && !this._byWord, start: 'crayon', wax: this.ink.pen || this.color(0), ...(this._byWord ? { lampFor: id => this._lamps.get(id), keepOff: () => this._label } : {}) });
    this.pen = new PenInput(this.liveCanvas, {
      allowFinger: !settings.get()?.penOnly, restingTouch: true, whenPaperMoves: 'hold', laidOut: () => [this.W, this.H],
      onStrokeStart: (pt, e) => this._start(pt, e), onStrokeMove: pt => this._move(pt), onStrokeEnd: (_pts, info) => this._end(info),
    });
    this._ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { cancelAnimationFrame(this._fit); this._fit = requestAnimationFrame(() => this.relayout()); }) : null;
    this._ro?.observe(this.el);
    this._onResize = () => this.relayout();
    addEventListener('resize', this._onResize);
    this._onVisible = () => { this.coach.quietSince = clock(); this.coach.rung = 0; if (document.hidden) this.finishNow(); };
    document.addEventListener('visibilitychange', this._onVisible);

    if (resume) this.coach.restore(resume);
    if (new Set(this.word).size === 0) this.finished = true;
    // Whole when she left, and not handed over yet: it is now. `told` says it was counted then.
    this._told = this.coach.done && this.stay; this._counted = !!resume?.told;
    this.relayout(true);
    this.coach.quietSince = clock();
    this.coach.announce();
    this._paintTools();
    // What she has learned so far may still be on its way from the shelf.
    if (resume && this.coach.done && !this.stay) this._settle();
    if (!this._stagesGiven && !resume) void memory.ready().then(() => this._useStages(memory.shownFor(this.word), memory.unsureFor(this.word)));
    this._tick = t => this._frame(t);
    this._raf = requestAnimationFrame(this._tick);
  }

  _hand() { return settings.get()?.handedness === 'left' ? 'left' : 'right'; }

  _useStages(stages, unsure = []) {
    if (!this.el || this.coach.strokes.length || this.coach.penDown) return;
    this.coach.letters.forEach((l, i) => { if (Number.isInteger(stages[i])) l.opened = l.stage = stages[i]; l.unsure = !!unsure[i]; });
    if (this.coach.card) this.coach.setCard(true); else this.coach.announce();
  }

  // -------------------------------------------------------------------- paper

  _build(tools, paper) {
    const el = this.el = document.createElement('div');
    el.className = 'nx-strip' + (paper ? ' nx-strip--paper' : '');
    el.dataset.purpose = this.purpose;
    el.dataset.word = this.word;
    el.classList.toggle('nx-strip--word', this._byWord);
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', this.drawing ? 'Drawing paper' : 'Write ' + this.word.toLowerCase());
    const page = this.page = document.createElement('div');
    page.className = 'nx-strip__page';
    const canvas = name => { const c = document.createElement('canvas'); c.className = 'nx-strip__' + name; page.append(c); return c; };
    this.inkCanvas = canvas('ink'); this.liveCanvas = canvas('live'); this._lamps = new Map(); if (this._byWord) this._print();
    el.append(page);
    this.tools = null;
    if (tools) {
      const bar = this.tools = document.createElement('div');
      bar.className = 'nx-strip__tools';
      this.undoButton = this._tool('undo', () => this.undo());
      this.clearButton = this._tool('clear', () => this.clear());
      bar.append(this.undoButton, this.clearButton);
      el.append(bar);
    }
    if (this.turns) { this.turnButton = this._tool('turn', () => this.turnOver()); el.append(this.turnButton); }
    this.host.append(el);
  }

  /** The other side of the paper: blank, or with the dots back on. What she has written stays. */
  turnOver() {
    if (!this.turns || this._live || this.finished || this._turning) return false;
    this._cancelHelp(); this._hush(); play('sheet_swish');
    const swap = () => { if (!this.el) return; this.coach.setCard(!this.coach.card); this._focus(); this._inkDirty = true; this._paintTools(); this.onChange(this.state()); this.onTurn(this.coach.card); this.coach.quietSince = clock(); this.coach.rung = 0; };
    if (calm() || !this.el.animate) { swap(); return true; }
    this._turning = true; const flat = 'perspective(1400px) ';
    this.el.animate([{ transform: flat + 'rotateY(0deg)' }, { transform: flat + 'rotateY(-90deg)' }], { duration: 210, easing: 'ease-in', fill: 'forwards' });
    setTimeout(() => { this._turning = false; swap(); this.el?.getAnimations?.().forEach(a => a.effect?.target === this.el && a.cancel()); this.el?.animate([{ transform: flat + 'rotateY(90deg)' }, { transform: flat + 'rotateY(0deg)' }], { duration: 260, easing: 'ease-out' }); }, 210);
    return true;
  }

  /** A tool answers a deliberate tap. A resting palm, a long press, a slide across it or
   * a touch while the crayon is busy is not one. */
  _tool(kind, act) {
    const [label, art] = TOOLS[kind];
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'nx-strip__tool nx-strip__tool--' + kind;
    b.setAttribute('aria-label', label);
    if (kind === 'turn') b.innerHTML = CORNER; else { const img = document.createElement('img'); img.src = art; img.alt = ''; img.draggable = false; b.append(img); }
    return this.bindTool(b, act);
  }

  /** Colour picks and the page tools use the same palm and lift checks. */
  bindTool(b, act, rest = TOOL_REST_MS) {
    let down = null;
    b.addEventListener('pointerdown', e => {
      e.stopPropagation();
      // The hand that holds the Crayon is turned away before it gets here (engine/hands.js).
      const palm = e.pointerType === 'touch' && clock() - this._lastPenAt < PALM_TAP_MS;
      if (palm || this.pen?.drawing || clock() - this._liftedAt < rest || Math.max(e.width || 0, e.height || 0) > 90) { down = null; return; }
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: clock() };
      b.classList.add('is-down');
    });
    const release = e => {
      b.classList.remove('is-down');
      const d = down; down = null;
      if (e.type !== 'pointerup' || !d || d.id !== e.pointerId) return;
      if (clock() - d.t > TOOL_HOLD_MS || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 36 || this.pen?.drawing) return;
      act();
    };
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(type, release);
    // A keyboard or switch arrives as a click with no pointer behind it.
    b.addEventListener('click', e => { if (e.detail === 0) act(); });
    return b;
  }

  /** From a letter's own 0..100 space to this strip's pixels, wherever the letter is now. */
  toPage(p) {
    const f = this.frames?.[p.l ?? 0];
    return f ? { x: f.x + p.x * f.w / 100, y: f.y + p.y * f.h / 100 } : { x: p.x, y: p.y };
  }

  _layoutFor(focus) {
    if (this.drawing) {
      const clue = focus != null && this.coach._clue, gap = clue && this.coach.gapOf(0, clue.part);
      const near = gap?.length ? bounds(gap) : null;
      const g = this.coach.letters[0].glyph, model = targetStrokes(g).flat(), ink = model.length ? bounds(model) : undefined;
      return layoutSheet(this.W, this.H, { clear: this.lights ? 50 : 6, near, ink, guide: ink && bounds(this.coach.fromFrame(0, model)), hers: this._drawn() });
    }
    return layoutStrip(this.word, this.W, this.H, { focus, top: this._printed + (this.H > this.W * .5 ? 24 : -8), clear: this._printed + (this.H < 300 ? 22 : 48) });
  }

  /** How tall the printed word is, on this page. */
  get _printed() { return Math.round(Math.max(30, Math.min(84, this.H * .2))); }

  /** The box round all she has drawn on this picture, the width of her line too. A line that ran
   * off the paper counts as far as the paper went, so the page never moves for what she drew on it. */
  _drawn() {
    const on = this._shown || { x: -150, y: -150, w: 400, h: 400 }, inside = p => p.x >= on.x && p.x <= on.x + on.w && p.y >= on.y && p.y <= on.y + on.h;
    const pts = [...this.coach.strokes, ...this.coach.pool].flatMap(s => s.pts.filter(inside)); if (!pts.length) return null;
    const b = bounds(pts), half = (this.ink.width || 5.4) / 2, x = Math.max(on.x, b.x - half), y = Math.max(on.y, b.y - half);
    return { x, y, w: Math.min(on.x + on.w, b.x + b.w + half) - x, h: Math.min(on.y + on.h, b.y + b.h + half) - y };
  }
  /** What part of the picture's own square the paper shows (all it has shown, since she came). */
  _showing(f) {
    const at = { x: -f.x * 100 / f.w, y: -f.y * 100 / f.h, w: this.W * 100 / f.w, h: this.H * 100 / f.h }, was = this._shown;
    this._shown = was ? bounds([was, at].flatMap(b => [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }])) : at;
  }

  /** Fit the word to the space it has now. Never in the middle of a stroke. */
  relayout(first = false) {
    if (!this.el) return;
    if (this._live) { this._relayoutDue = true; return; }
    // Tools sit beside the page on the side away from her writing hand; on a narrow or
    // tall strip they sit under it instead.
    const box = this.el.getBoundingClientRect();
    this.el.classList.toggle('nx-strip--left', this._hand() === 'left');
    this.el.classList.toggle('nx-strip--under', !!this.tools && this.el.clientHeight > this.el.clientWidth * 0.62);
    this.el.classList.toggle('nx-strip--small', this.el.clientHeight < 300 && box.width > 0);
    const w = this.page.clientWidth, h = this.page.clientHeight;
    if (!w || !h) return;
    const same = w === this.W && h === this.H && !first;
    this.W = w; this.H = h; this.coach.paper = { w, h };
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    if (!same || this._dpr !== dpr) {
      this._dpr = dpr;
      for (const c of [this.inkCanvas, this.liveCanvas]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0); }
    }
    const next = this._layoutFor(this.coach.zoom);
    this.layout = next; this._move_ = null; this.el.classList.toggle('is-closer', !!next.zoomed);
    this.frames = next.frames;
    this._placed();
  }

  /** The letters are somewhere new: everything that belongs to them goes along. */
  _placed() {
    const f = this.frames[0];
    if (f) this.el.style.setProperty('--nx-line', f.y + 0.88 * f.h + 'px');
    this.look?.resize?.();
    this._placeModels(); if (this._peeking && !this._live) this._standIn(this.coach.letters[this._peeked], true);
    this._inkDirty = true;
  }

  /** Bring a letter closer, or let it go back to its place in the word. */
  _focus() {
    const next = this._layoutFor(this.coach.zoom);
    const far = next.frames.some((f, i) => Math.abs(f.x - this.frames[i].x) > 1 || Math.abs(f.y - this.frames[i].y) > 1 || Math.abs(f.w - this.frames[i].w) > 1);
    this.layout = next;
    this.el.classList.toggle('is-closer', !!next.zoomed);
    if (!far) return;
    if (calm()) { this.frames = next.frames; this._placed(); return; }
    this._move_ = { from: this.frames, to: next.frames, t0: clock() };
  }

  // -------------------------------------------------------------------- her hand

  get busy() { return !!this._live || !!this._move_; }

  _start(pt, event) {
    if (this.finished) return;
    if (event?.pointerType === 'pen') this._lastPenAt = clock();
    // The page holds still under her line: a letter on its way somewhere waits.
    this._live = { pts: [pt], painted: 0, on: [1], held: this._move_, frames: this.frames.map(f => ({ ...f })), tracked: 0, pen: event?.pointerType };
    this._move_ = null;
    clearTimeout(this._doneTimer); this._doneTimer = 0;
    this._cancelHelp(); this._hush();
    this._unpeek(); this.look.event('down'); this.coach.touch(clock());
    const tracked = this.coach.track([pt], this._live.frames)?.letter, own = this.coach.hand || this.coach.pool.some(s => !s.pale);
    const letter = own ? this.coach.active : tracked ?? this._nearestLetter(pt);
    this._live.letter = letter;
    play(SOUND.touch);
    bus.emit('stroke:start', { x: pt.x, y: pt.y, v: 0, pointerType: event?.pointerType });
  }

  _nearestLetter(pt) {
    const zones = this.coach.zones(this.frames);
    let best = 0;
    for (let i = 1; i < zones.length; i++) if (pt.x > (zones[i - 1].right + zones[i].left) / 2) best = i;
    return best;
  }

  _move(pt) {
    const live = this._live;
    if (!live) return;
    if (live.pen === 'pen') this._lastPenAt = clock();
    const last = live.pts.at(-1);
    if (Math.hypot(pt.x - last.x, pt.y - last.y) < MIN_STEP) return;
    live.pts.push(pt); live.on.push(live.good === false ? 0 : 1);
    live.v = pt.v;
  }

  _end(info = {}) {
    const live = this._live;
    this._live = null;
    stopScratch();
    this._liftedAt = clock(); this.look.event('up');
    if (!live) { this.liveCanvas.getContext('2d')?.clearRect(0, 0, this.W, this.H); return; }
    bus.emit('stroke:end', info.discarded ? { cancelled: true, discarded: true } : {});
    const wipe = () => this.liveCanvas.getContext('2d')?.clearRect(0, 0, this.W, this.H);
    if (info.discarded) { this.coach.penDown = false; this.coach.quietSince = clock(); wipe(); this._carryOn(live); return; }
    if (this.drawing) this._showing(live.frames[0]);
    const decision = this.coach.lift(live.pts, live.frames, clock(), this.ink.pen || null);
    this._decide(decision, live);
    this._paintInk(clock());
    wipe();
    this._carryOn(live);
  }

  /** What waited for her line to end: a letter on its way, a turned iPad. */
  _carryOn(live) {
    if (this._relayoutDue) { this._relayoutDue = false; this.relayout(); return; }
    if (live.held && !this._move_) this._move_ = { from: this.frames, to: this.layout.frames, t0: clock() };
  }

  _decide(d, live) {
    const t = clock();
    if (d.type === 'tap') { this._ask(d.letter); return; }
    // Nothing yet, and nothing wrong: her line stays, and nobody says a word.
    if (d.type === 'free' || d.type === 'wait') { this._inkDirty = true; this._paintTools(); this.onChange(this.state(), d); return; }
    if (d.type === 'step' || d.type === 'keep') {
      const fresh = this.coach.strokes.filter(s => s.group === this.coach.strokes.at(-1)?.group);
      if (d.type === 'step') this._sets.push({ ids: fresh.map(s => s.id), t0: t });
      // Give the whole spoken name the foreground on the final stroke.
      if (d.type === 'step') play(this.readsWord && (this.coach.done || d.letterDone.length)
        ? SOUND.step : d.fixed ? SOUND.fix : d.letterDone.length ? SOUND.done : SOUND.step);
      for (const index of d.letterDone) this._letterDone(index);
      // The try after a line that missed is worth a word, once, and the word has to be true: a clue may have
      // shown her the place, and a part left for later was no gap. When it finished the letter, the letter is said.
      if (d.again && !d.letterDone.length && !this._fixes++) {
        const phrase = 'ba_wah';
        const at = this._liftedAt;
        void useFamilyLine(phrase, LINES.fits).then(gu => {
          this._later(510, () => {
            if (this.el && at === this._liftedAt && !this.coach.done && !speech.isSpeaking()) this._say(gu ? phrase : LINES.fits, 'found');
          });
        }).catch(() => {});
      }
      // Drawn from the other end it still counts; the usual way runs along it once.
      if (d.turned && !this.coach.done && !d.fixed && !this.coach._hid(this.coach.letters[d.turned.letter])) this._later(620, () => { if (!this._live) this.look.event('coach:way', { part: this.coach.partId(d.turned.letter, d.turned.parts[0]) }); });
      this._focus();
      if (this.coach.done) this._settle();
      this._paintTools(); this.onChange(this.state(), d);
      return;
    }
    for (const pts of d.loose || []) this._loose.push({ letter: d.type === 'miss' && d.why === 'neighbour' ? this._nearestLetter(live.pts[0]) : d.letter, pts, px: live.pts.map(p => ({ ...p })), t0: t, quick: d.type === 'slip' });
    if (d.type === 'miss') this._missed(d);
    if (this.coach.done && !this.finished) this._settle();
  }

  _missed(d) {
    play(SOUND.hint);
    if (d.index != null && d.counted !== false || d.left) this._later(Math.max(260, SAY_QUIET_MS - (clock() - this._liftedAt)), () => this._say(clueLine(d), d.letter + ':' + (d.part ?? d.index)));
    if (d.help) this._later(HELP_AFTER_MISS_MS, () => this._help(d.help)); else if (this.drawing) this._focus();
    this._paintTools(); this.onChange(this.state(), d);
  }

  /** Help a miss has earned, once her eyes have had a moment on the clue. */
  _help({ letter, part, level }) {
    if (this._live || this.finished) return;
    this._focus();
    this._later(this._move_ ? ZOOM_MS : 0, () => {
      if (this._live) return;
      this.coach.help({ letter, part, level });
    });
  }

  showPart() { if (!this._live && !this.finished && !this.coach.done) this._ask(this.coach.active); }

  _ask(letter) {
    if (!this.coach.askFor(letter)) return;
    play(SOUND.hint); this._say('ui_show_me', 'asked');
  }

  _cancelHelp() { for (const id of this._timers) clearTimeout(id); this._timers.clear(); }
  _later(ms, fn) {
    const id = setTimeout(() => { this._timers.delete(id); if (this.el) fn(); }, ms);
    this._timers.add(id);
  }

  /** Changing parts never restarts the same advice. A second steer is useful if
   * she is still stuck on that very spot much later. Then just show the way. */
  _say(key, about = null) {
    const t = clock(), heard = this._heard ||= new Map(), n = heard.get(about) || 0;
    if (!this.voice || this._live || t - (this._saidAt || -Infinity) < 1400 || (about != null && n >= SAY_MOST)) return;
    if (about !== 'asked' && about !== 'found') {
      const repeat = this._lastPrompt?.key === key;
      if (repeat && this._lastPrompt.about !== about) return;
      if (this._promptCount >= SAY_MOST || t - (this._promptAt ?? -Infinity) < (repeat ? 15000 : 7000) || speech.isSpeaking()) return;
      this._lastPrompt = { key, about };
      this._promptCount = (this._promptCount || 0) + 1;
      this._promptAt = t;
    }
    this._saidAt = t; heard.set(about, n + 1);
    // Let the brief repair acknowledgement finish. A new stroke still hushes a prompt.
    this._talking = about === 'found' ? null : key;
    const spare = STANDS_IN[key], still = () => this.el && !this._live && this._saidAt === t;
    try { if (!spare) void speech.say(key, this.drawing ? { character: 'mama' } : undefined); else void hasOwnLine(key).then(own => { if (still()) { this._talking &&= own ? key : spare; void speech.say(own ? key : spare); } }, () => {}); } catch { /* quiet is fine */ }
  }
  /** She has started: whatever was being said has done its work. */
  _hush() { if (!this._talking) return; speech.hushHint(this._talking); this._talking = null; }

  _letterDone(index) {
    const l = this.coach.letters[index], result = this.coach.result(index);
    // The next same letter in this word may be tried with a little less help.
    if (result.how === 'alone') {
      const again = this.coach.letters.find(o => o.index > index && o.char === l.char && !o.done && !this.coach.inkOf(o.index).length && o.stage === o.opened);
      if (again && again.stage < STAGE_PAPER - 1 && again.stage <= l.opened) { again.stage = again.opened = l.opened + 1; this.coach.announce(); }
    }
    // Its name and its sound, short, if she has not already gone on to the next one.
    if (this.voice && !this.drawing && !this.coach.done) this._later(LETTER_SAY_MS, () => {
      if (this._live) return;
      const sound = 'ink_sound_' + l.char;
      this._talking = false; this._saidAt = clock();
      try { void (Object.hasOwn(PHRASES, sound) ? speech.say(sound) : speech.letter(l.char)); } catch { /* quiet */ }
    });
    this.onLetter({ index, char: l.char, ...result });
  }

  /** The word is whole. Wait for her hand to really leave the page before anything moves. */
  _settle() {
    clearTimeout(this._doneTimer);
    this._doneTimer = setTimeout(() => this.finishNow(), this.settleMs);
  }
  /** Hand it over: her hand has left the page, or she is leaving and the word is already hers. */
  finishNow() {
    clearTimeout(this._doneTimer);
    if (!this.el || this.finished || this._live || !this.coach.done || this._told) return false;
    this._told = true;
    this.finished = !this.stay;
    this.el.classList.toggle('is-done', this.finished);
    const letters = this.coach.letters.map(l => ({ index: l.index, char: l.char, ...this.coach.result(l.index) }));
    const sheet = this.drawing ? null : this.getSheet(), state = this.state();
    const result = { word: this.word, purpose: this.purpose, marks: sheet?.strokes || [], sheet, place: sheet && this.getPlace(), state, letters, independent: letters.every(l => l.independent) };
    if (this.record && !this._counted) void memory.finish(result).catch(() => {});
    this._counted = true;
    this._paintTools();
    this.onDone(result);
    return true;
  }

  // -------------------------------------------------------------------- tools

  undo() {
    if (this._live || this.finished) return false;
    // The line that just came off is what "oops" meant; nothing good goes with it.
    const falling = this._loose.find(l => !l.quick && !l.sent && clock() - l.t0 < 3500);
    this._cancelHelp();
    if (falling) { for (const l of this._loose) l.sent = true; this._loose = []; play(SOUND.undo); this._inkDirty = true; return true; }
    const entry = this.coach.history.at(-1);
    const d = this.coach.undo(clock());
    if (!d) return false;
    clearTimeout(this._doneTimer);
    play(SOUND.undo);
    if (!this.coach.done) this._told = false;
    this._focus(); this._inkDirty = true; this._paintTools();
    this.onChange(this.state(), { ...d, entry });
    return true;
  }

  /** The broom takes one letter: the one she is on. Undo brings it straight back. */
  clear() {
    if (this._live || this.finished) return false;
    this._cancelHelp();
    const d = this.coach.clear(clock());
    if (!d) return false;
    clearTimeout(this._doneTimer);
    play(SOUND.undo);
    const t = clock();
    for (const s of d.strokes) this._loose.push({ letter: s.letter, pts: s.pts, t0: t, swept: true, quick: true, color: s.c || this.color(s.letter) });
    if (!this.coach.done) this._told = false;
    this._focus(); this._inkDirty = true; this._paintTools();
    this.onChange(this.state(), d);
    return true;
  }

  _paintTools() {
    this.el?.classList.toggle('is-blank', !!this.coach.card);
    // The blank side is hers to ask for before she begins; the dots, whenever she likes.
    if (this.turnButton) this.turnButton.hidden = this.finished || this.coach.done || (!this.coach.card && this.coach.strokes.length + this.coach.pool.length > 0);
    if (!this.tools) return;
    this.undoButton.classList.toggle('is-off', this.finished || !this.coach.canUndo);
    this.clearButton.classList.toggle('is-off', this.finished || !this.coach.canClear);
    this.undoButton.classList.toggle('brings-back', this.coach.history.at(-1)?.type === 'clear');
  }

  // -------------------------------------------------------------------- frames

  color(letter) { return letterColor(letter, this.ink); }
  widthAt(frame) { return Math.max(6, Math.min(20, (this.ink.width || 5.4) * frame.w / 100)); }

  _frame(t) {
    this._raf = requestAnimationFrame(this._tick);
    if (!this.el || !this.frames) return;
    if (this.drawing && this.ink.pen) this.look.setWax(this.ink.pen);
    const now = clock();
    if (this._live) this._paintLive();
    if (this._move_ && !this._live) {
      const u = Math.min(1, (now - this._move_.t0) / ZOOM_MS);
      this.frames = mixFrames(this._move_.from, this._move_.to, ease(u));
      if (u >= 1) this._move_ = null;
      this._placed();
    }
    const held = session.isBreakLocked?.() || document.hidden || this.finished;
    if (held) this.coach.quietSince = now;
    else if (!this._live && !this._move_ && !this._loose.length && !this._timers.size) {
      const d = this.coach.tick(now);
      if (d) this._quiet(d);
    }
    if (this._inkDirty || this._loose.length || this._sets.length) this._paintInk(now);
  }

  _quiet(d) {
    // On a second, kinder look it was a letter after all.
    if (d.type === 'step') { this._decide(d, { pts: [] }); this._inkDirty = true; return; }
    if (d.type === 'miss') {
      const now = clock();
      for (const pts of d.loose || []) this._loose.push({ letter: d.letter, pts, t0: now });
      this._inkDirty = true;
      this._missed(d);
      return;
    }
    if (d.zoom || this.drawing) this._focus();
    if (d.hushed) return;      // only to be seen
    if (d.level >= 2) play(SOUND.hint);
    if (d.level >= 2) this._say(this.coach.inkOf(d.letter).length || this.drawing && this.coach.strokes.length ? clueLine(d) : LINES.start, d.letter + ':' + (d.part ?? d.index));
  }

  _paintLive() {
    const live = this._live, ctx = this.liveCanvas.getContext('2d');
    if (!ctx) return;
    const seen = live.pts.length;
    if (seen > live.tracked) {
      live.tracked = seen;
      const tracked = this.coach.track(live.pts, live.frames);
      if (tracked) { if (!this.coach.hand) live.letter = tracked.letter; live.good = tracked.on; if (!tracked.on) live.on[seen - 1] = 0; }
      scratch(live.v || 0.2);
      const tip = live.pts.at(-1);
      bus.emit('stroke:move', { x: tip.x, y: tip.y, v: tip.v || 0, pointerType: live.pen });
    }
    if (live.painted >= seen) return;
    const color = this.ink.pen || this.color(live.letter), pale = chalk(color);
    paintInk(ctx, live.pts, { color, width: this.widthAt(live.frames[live.letter]), kind: this.kind, seed: 1, from: live.painted, to: seen, tail: true,
      tint: i => (live.on[i] ? color : pale) });
    live.painted = seen;
  }

  _strokePx(letter, pts) {
    const f = this.frames[letter];
    return pts.map(p => ({ x: f.x + p.x * f.w / 100, y: f.y + p.y * f.h / 100, p: p.p }));
  }

  _paintInk(now) {
    const ctx = this.inkCanvas.getContext('2d');
    this._inkDirty = false;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.W, this.H);
    this._sets = this._sets.filter(s => now - s.t0 < 520);
    const glow = new Map(this._sets.flatMap(s => s.ids.map(id => [id, 1 - (now - s.t0) / 520])));
    // Lines that are nothing yet stay where she put them; the ones she has gone on from are pale.
    for (const s of this.coach.pool) {
      const color = s.c || this.color(s.as ?? s.letter); ctx.globalAlpha = s.pale ? 0.55 : 1;
      if (s.pale) paintPlain(ctx, this._strokePx(s.letter, s.pts), { color: chalk(color), width: this.widthAt(this.frames[s.letter]) }); else paintInk(ctx, this._strokePx(s.letter, s.pts), { color, width: this.widthAt(this.frames[s.letter]), kind: this.kind, seed: s.id });
      ctx.globalAlpha = 1;
    }
    for (const s of this.coach.strokes) {
      const f = this.frames[s.letter], width = this.widthAt(f), pts = this._strokePx(s.letter, s.pts);
      const g = glow.get(s.id);
      if (g) { ctx.globalAlpha = 0.75 * g; paintPlain(ctx, pts, { color: '#ffd45c', width: width * (1.9 + 0.5 * (1 - g)) }); ctx.globalAlpha = 1; }
      paintInk(ctx, pts, { color: s.c || this.color(s.letter), width, kind: this.kind, seed: s.id });
    }
    // Ink that did not count lets go of the paper: it goes chalky, slips and is gone.
    this._loose = this._loose.filter(l => now - l.t0 < (l.quick ? 320 : LOOSE_MS));
    for (const l of this._loose) {
      const u = Math.max(0, (now - l.t0) / (l.quick ? 320 : LOOSE_MS)), hold = l.quick ? 0 : 0.34, v = Math.max(0, (u - hold) / (1 - hold));
      const pts = this._strokePx(l.letter, l.pts), move = calm() ? 0 : 1;
      const mid = pts[Math.floor(pts.length / 2)], shake = !l.quick && u < hold ? Math.sin(u * 70) * 4 * move : 0;
      ctx.save();
      ctx.globalAlpha = 1 - v;
      ctx.translate(mid.x + shake + (l.swept ? v * 60 * move : 0), mid.y + v * v * 90 * move * (l.swept ? 0.3 : 1));
      ctx.rotate(v * 0.16 * move);
      ctx.translate(-mid.x, -mid.y);
      paintPlain(ctx, pts, { color: l.swept ? l.color : chalk(this.color(l.letter)), width: this.widthAt(this.frames[l.letter]) });
      ctx.restore();
    }
  }

  _announce(name, detail) {
    bus.emit(name, { ...detail, host: this.page, strip: this });
    this.look?.event(name, detail);
    if (/^coach:(guide|next|letter|help|miss|done|step)$/.test(name)) { this._placeModels(); if (name === 'coach:help' && detail?.quiet && detail.level === 1 && !this._peeking) this._peeked = null; this._peek(); }
    if (this.coach) {
      this.el?.classList.toggle('is-recalling', this.coach.recalling);
      if (this._byWord && name === 'coach:guide') this.look?.setWax(this.color(this.coach.active || 0));
    }
  }

  /** The word itself, printed large over the places where she writes it, so that it can be read at
   * a glance and looked at while she writes. Each part of a printed letter fills with her own colour
   * when she has drawn that part: how far she is, and what is missing, are the same picture. */
  _print() {
    this._models = new Map(); this._places = new Map(); this._tops = new Map();
    for (const l of this.coach.letters) {
      const color = this.color(l.index), model = document.createElement('span'), place = document.createElement('i'); model.className = 'nx-model'; place.className = 'nx-place'; for (const el of [model, place]) { el.setAttribute('aria-hidden', 'true'); el.dataset.letter = l.index; el.style.setProperty('--ink', color); }
      model.innerHTML = '<svg viewBox="0 0 100 100" fill="none" stroke-linecap="round" stroke-linejoin="round">' + (l.glyph?.strokes || []).map((d, i) => `<path class="nx-lamp" data-part="${this.coach.partId(l.index, i)}" d="${d}"/>`).join('') + '</svg>';
      const svg = model.children?.[0]; for (const path of svg?.children || []) this._lamps.set(path.dataset?.part ?? path.getAttribute?.('data-part'), path);
      if (!l.index) { this._ribbon = document.createElement('i'); this._ribbon.className = 'nx-ribbon'; this._ribbon.setAttribute('aria-hidden', 'true'); this.page.append(this._ribbon); }
      this.page.append(model, place); this._models.set(l.index, model); this._places.set(l.index, place);
    }
  }
  _placeModels() {
    if (!this._byWord || !this.coach || !this.frames || !this._models) return; const next = this.coach.next()?.letter, tall = this._printed;
    // One word on one label, its letters as close as in any book: to be read, not to be drawn over.
    const units = this.coach.letters.map(l => letterInk(l.char).w), gap = 17, k = Math.min(tall / 76, (this.W * .8) / (units.reduce((a, b) => a + b, 0) + gap * (units.length - 1))), wide = (units.reduce((a, b) => a + b, 0) + gap * (units.length - 1)) * k, y = this.H < 300 ? 6 : 14; let x = (this.W - wide) / 2;
    for (const l of this.coach.letters) {
      const model = this._models.get(l.index), place = this._places.get(l.index), f = this.frames[l.index], ink = letterInk(l.char), u = f.w / 100, w = Math.max(ink.w, 30) * u;
      Object.assign(model.style, { width: 100 * k + 'px', height: 100 * k + 'px', transform: `translate(${x - ink.x * k}px, ${y - 12 * k}px)` }); model.style.setProperty('--turn', l.index); this._tops.set(l.index, { x: x - ink.x * k, y: y - 12 * k, k }); x += (ink.w + gap) * k;
      Object.assign(place.style, { width: w + 'px', transform: `translate(${f.x + (ink.x + ink.w / 2) * u - w / 2}px, ${f.y + .88 * f.h + 7}px)` });
      model.classList.toggle('is-hid', this.coach._hid(l)); for (const el of [model, place]) { el.classList.toggle('is-now', l.index === next); el.classList.toggle('is-done', l.done); }
    }
    const pad = Math.max(10, tall * .26); this._label = { x: (this.W - wide) / 2 - pad, y: y - pad * .5, w: wide + pad * 2, h: 76 * k + pad }; const b = this._label;
    Object.assign(this._ribbon.style, { width: b.w + 'px', height: b.h + 'px', transform: `translate(${b.x}px, ${b.y}px)` }); this._ribbon.classList.toggle('is-hid', this.coach.letters.every(l => this.coach._hid(l)));
  }

  /** A letter that has no dots any more comes down out of the printed word when its turn comes and stands in its
   * place. Nothing takes it away but her: it fades under her first line, and she writes the rest herself.
   * (It used to leave by itself after three seconds; two newcomers in a row thought they had lost it.) Never on blank paper. */
  _peek() {
    if (!this._byWord || !this.coach || !this.frames) return; const l = this.coach.letters[this.coach.next()?.letter];
    if (this._peeking && (!l || this._peeking !== l.char + l.index || l.stage !== STAGE_POINTS)) this._unpeek();
    if (!l || l.done || l.stage !== STAGE_POINTS || this.coach._hid(l) || this._peeking || this._peeked === l.index || this.coach.pool.length || this.coach.inkOf(l.index).length) return;
    this._peeked = l.index; this._peeking = l.char + l.index; this._standIn(l);
  }
  /** `still`: it stands there already and only the page has moved. */
  _standIn(l, still = false) {
    if (!l) return; this._ghost?.remove();
    const d = this.coach.guide().parts.filter(p => p.letter === l.index).map(p => 'M' + p.pts.map(q => { const at = this.toPage({ ...q, l: l.index }); return at.x.toFixed(1) + ' ' + at.y.toFixed(1); }).join('L')).join('');
    this._ghost = document.createElement('span'); this._ghost.innerHTML = `<svg class="nx-peek ${still ? 'is-standing' : 'is-shown'}" aria-hidden="true" stroke-width="${(this.widthAt(this.frames[l.index]) * 1.05).toFixed(1)}"><path d="${d}"/></svg>`;
    const top = this._tops.get(l.index), a = this.toPage({ x: 0, y: 0, l: l.index }), b = this.toPage({ x: 100, y: 0, l: l.index }), s = top ? top.k * 100 / Math.max(1, b.x - a.x) : 1, svg = this._ghost.children?.[0]; if (top) for (const [k, v] of [['--up-x', top.x - s * a.x + 'px'], ['--up-y', top.y - s * a.y + 'px'], ['--up-s', s]]) svg?.style?.setProperty(k, v);
    this.page.prepend(this._ghost);
  }
  _unpeek() { this._peeking = null; const g = this._ghost; this._ghost = null; if (!g) return; g.className = 'is-leaving'; this._later(900, () => g.remove()); }

  // -------------------------------------------------------------------- her work

  /** Her real strokes, half a word or a whole one, as a plain list ready to print:
   * [{ letter, char, color, width, points: [[x, y, pressure]] }]. */
  getMarks() { return this.getSheet().strokes; }
  /** The same strokes with the size of the paper they fit: { word, w, h, line, complete,
   * strokes }. This is what drawMarks and marksSVG take. */
  getSheet() {
    return { ...marksFrom(this.word, this.coach.printed(), { color: this.ink.color, colors: this.ink.colors, width: this.ink.width }), complete: this.coach.done };
  }

  /** Where she really wrote it, in px of the host: { w, h, strokes: [{ letter, color, points: [[x, y]] }] }. */
  getPlace() {
    const host = this.host.getBoundingClientRect(), page = this.page.getBoundingClientRect(), dx = page.left - host.left, dy = page.top - host.top;
    return { w: host.width, h: host.height, strokes: this.coach.strokes.map(s => ({ letter: s.letter, color: s.c || this.color(s.letter), points: this._strokePx(s.letter, s.pts).map(p => [p.x + dx, p.y + dy]) })) };
  }

  state() { const s = this.coach.state(); return this._told && !this.stay && this.coach.done ? { ...s, told: true } : s; }
  /** The same thing by the name the shop uses. */
  snapshot() { return this.state(); }
  get done() { return this.coach.done; }

  destroy() {
    if (!this.el) return;
    if (this._live) { stopScratch(); bus.emit('stroke:end', { cancelled: true }); }
    this._live = null;
    cancelAnimationFrame(this._raf); cancelAnimationFrame(this._fit);
    clearTimeout(this._doneTimer);
    this._cancelHelp();
    this._ro?.disconnect();
    removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisible);
    this.pen.destroy();
    this.look?.destroy?.();
    this.el.remove();
    this.el = this.page = null;
  }
}

/** Her colour as dry chalk: still plainly her line, plainly not on the letter. */
function chalk(hex) {
  const n = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  if (n.some(Number.isNaN)) return '#c9c2c6';
  const grey = (n[0] + n[1] + n[2]) / 3;
  return '#' + n.map(v => Math.round((v * 0.25 + grey * 0.75) * 0.4 + 214 * 0.6).toString(16).padStart(2, '0')).join('');
}

export default WordStrip;
