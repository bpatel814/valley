// A rangoli on Ba's step (route `rangoli`). She pours one petal and it goes all the way round,
// so her own wobbly line is what the whole flower is made of. Ba starts with dots and she joins
// them; later just a few. On her own day they are only an invitation. Then diyas, the evening, everybody walking round it, and a cat.
// Nothing is ever right or wrong here. The broom takes a line back, or sweeps the step clean.
import router, { homeButton, muteButton } from '../../world/router.js';
import { paintWayBack } from '../../world/way-back.js';
import { whenFree } from '../asks.js';
import settings from '../../state/settings.js';
import bus from '../../world/bus.js';
import session from '../../state/session.js';
import * as voice from '../voice.js';
import { joinedDots } from './join.js';
import speech from '../../audio/speech.js';
import sfx from '../../audio/sfx.js';
import { Patience } from '../patience.js';
import { beats, renew } from '../../world/canvas-care.js';
import { PenInput } from '../../engine/pen.js';
import { pictureOf } from '../entry.js';
import { personPose } from '../../data/people.js';
import { poseArt } from '../ba/plan.js';
import { paintedPoses } from '../../data/people-poses.js';
import { MID, RIM, TAU, ringDots, dotsShown, ringRuns, turn, pathThrough, nextPattern, PATTERNS, ringOnAsk, catPlan } from './plan.js';
import { POWDERS, MAX_MARKS, MOST_FLOWERS, KEPT, paintFlower, paintWalls, areaOf, loadRangoli, saveRangoli, thin, lengthOf, holds, reachOf, linesIn, paintColour, paintLines, paintPatch, paintLine, paintPaw, tread, wipe, slice } from './keep.js';
import { N, pourAt, inCells } from './pour.js';
import { stepLayout } from './layout.js';
import { pluck, clay } from './notes.js';
import { warmTine } from '../../audio/tine.js';

const ART = 'assets/art/final/', HERE = ART + 'next/rangoli/', COLOURS = Object.keys(POWDERS), WIDTH = 18;
const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const put = (n, r) => Object.assign(n.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
let sheet;
function styles() { return sheet ||= new Promise(done => { const l = el('', 'link'); l.rel = 'stylesheet'; l.href = 'css/next/rangoli.css'; l.onload = l.onerror = () => done(); document.head.append(l); }); }

/** Nobody wears shoes beside a rangoli: the same pose with bare feet, where it is painted. */
const bareArt = (who, pose) => poseArt(who, paintedPoses[who]?.includes(pose + '-barefoot') ? pose + '-barefoot' : pose);

class Step {
  constructor(host, params) { this.host = host; this.forBa = params?.from === 'ba-house'; this.alive = true; this.timers = new Set(); this.said = new Map(); this.bits = []; this.dots = []; this.night = 0; this.dark = 0; this.patience = new Patience(6500, 8000); this.asked = 0; this.lamps = []; this.people = []; this.sold = 0; }
  later(fn, ms) { const t = setTimeout(() => { this.timers.delete(t); if (this.alive) fn(); }, ms); this.timers.add(t); return t; }
  wait(ms) { return new Promise(ok => this.later(() => ok(true), ms)); }
  play(n) { try { sfx.play(n); } catch { /* sound is never needed */ } }
  /** One calm voice, at most once for any one thing, never while her hand is moving. */
  async say(key) {
    if (this.said.has(key) || this.live || performance.now() < this.busyUntil || speech.isSpeaking?.()) return;
    // Ba is right there on the step, so she says it herself. The cat's name stays the word it is.
    const own = { rg_dots: 'gu_rangoli_dots', rg_round: 'gu_rangoli_round', rg_own: 'gu_rangoli_own', rg_diya: 'gu_rangoli_diya', rg_colour: 'gu_rangoli_colour', rg_sweep: 'gu_rangoli_sweep', rg_mend: 'gu_rangoli_mend', rg_light: 'mandir_diya' }[key], line = own || key, vars = own && { was: key };
    this.said.set(key, true); await (key === 'rg_round' ? voice.answer(line, vars) : voice.hint(line, vars));
  }

  async start() {
    warmTine();
    [this.s] = await Promise.all([loadRangoli(), styles()]); if (!this.alive) return;
    this.s.visits++; const r = this.root = el('rg'), add = n => { r.append(n); return n; }; this.host.append(r);
    add(pictureOf(HERE + 'step-wide.webp', 'rg-paint is-wide')); add(pictureOf(HERE + 'step-tall.webp', 'rg-paint is-tall'));
    this.floor = add(el('rg-floor', 'canvas')); this.over = add(el('rg-over', 'canvas')); this.wet = add(el('rg-now', 'canvas')); this.lampBox = add(el('rg-lamps')); this.shade = add(el('rg-shade', 'canvas')); this.air = add(el('rg-air', 'canvas')); this.pad = add(el('rg-pad'));
    this.crowd = add(el('rg-crowd'));
    this.ba = add(this.btn('rg-ba', 'Ba', () => this.askBa())); this.baPic = pictureOf(HERE + 'ba-pour.webp'); this.ba.append(this.baPic);
    this.bowls = COLOURS.map(c => { const b = this.btn('rg-bowl', c + ' powder', () => this.choose(c)); b.dataset.c = c; b.append(pictureOf(HERE + 'bowl-' + c + '.webp')); return add(b); });
    this.broom = add(el('rg-bowl rg-broom', 'button')); this.broom.type = 'button'; this.broom.setAttribute('aria-label', 'Broom'); this.broom.append(pictureOf(HERE + 'broom.webp')); this.broomDrag();
    this.pots = [0, 1].map(i => { const b = add(el('rg-pot', 'button')); b.type = 'button'; b.setAttribute('aria-label', 'Pick a marigold'); this.pickDrag(b, i); return b; }); this.pile = add(el('rg-pile')); this.showPile();
    this.lamp = add(el('rg-lamp', 'button')); this.lamp.type = 'button'; this.lamp.setAttribute('aria-label', 'A diya'); this.lamp.append(pictureOf(ART + 'family-home/mandir-diya.webp')); this.lamp.hidden = true; this.lampDrag();
    this.hand = add(pictureOf(ART + 'ui/hand.webp', 'rg-hand')); this.hand.hidden = true;
    this.home = homeButton(); this.mute = muteButton(); r.append(this.home, this.mute);
    // Ba asked for it, so the door goes back in to Ba.
    if (this.forBa) { paintWayBack(this.home, 'ba-room'); this.home.addEventListener('click', e => { e.stopImmediatePropagation(); this.play('door'); void this.toBa(); }, { capture: true }); }
    this.cg = this.floor.getContext('2d'); this.g = this.over.getContext('2d'); this.ng = this.wet.getContext('2d'); this.ag = this.air.getContext('2d'); this.sg = this.shade.getContext('2d');
    this.pen = new PenInput(this.pad, { allowFinger: !settings.get().penOnly, taps: true, onStrokeStart: p => this.down(p), onStrokeMove: p => this.move(p), onStrokeEnd: (_, info) => { this.up(info); if (this.due) { this.due = false; this.arrange(); } }, restingTouch: true, whenPaperMoves: 'hold', laidOut: () => [Math.round(this.L.round.d), Math.round(this.L.round.d)] });
    // A grown-up can switch "Pencil only" on or off while the step is open.
    this.offPen = bus.on('settings:changed', () => this.pen?.setAllowFinger(!settings.get().penOnly));
    r.addEventListener('pointerdown', () => this.stir(), true); r.addEventListener('pointermove', e => { if (e.buttons) this.stir(); }, true); r.addEventListener('contextmenu', e => e.preventDefault());
    // Turning the iPad with a line half drawn: the line is finished where it began, then the step is laid out again.
    this.observer = new ResizeObserver(() => { if (this.pen?.drawing) this.due = true; else this.arrange(); }); this.arrange(); this.observer.observe(r);
    this.choose('white', true); this.stir();
    if (this.s.now) { this.now = this.s.now; this.back(); } else this.begin();
    void saveRangoli(this.s); this.idle = setInterval(() => this.hint(), 800); this.frame = requestAnimationFrame(t => this.tick(t)); r.dataset.ready = 'true';
  }
  btn(cls, label, act) { const b = el(cls, 'button'); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); b.dataset.at = performance.now(); act(); }); b.addEventListener('click', e => { if (e.detail === 0 && performance.now() - (b.dataset.at || -999) > 400) act(); }); return b; }
  stir() { this.patience.touch(); if (!this.hand.hidden) { this.hand.hidden = true; this.hand.getAnimations?.().forEach(a => a.cancel()); } }
  get pattern() { return PATTERNS[this.now.pattern] || PATTERNS[0]; }

  // ------------------------------------------------------------------ the step itself
  arrange() {
    const W = this.root.clientWidth || (this.L ? 0 : innerWidth), H = this.root.clientHeight || (this.L ? 0 : innerHeight); if (!W || !H) return; const L = this.L = stepLayout(W, H), k = Math.min(2, devicePixelRatio || 1); this.root.classList.toggle('is-tall', L.tall);
    // Lamplight and falling powder are soft, so their paper can be coarse.
    this.soft = Math.min(.5, 420 / Math.max(W, H)); for (const [c, q] of [[this.floor, k], [this.over, k], [this.wet, k], [this.shade, this.soft], [this.air, 1]]) { c.width = Math.round(W * q); c.height = Math.round(H * q); }
    this.k = k; this.unit = L.round.d / 1000; put(this.pad, { x: L.round.x - L.round.d / 2, y: L.round.y - L.round.d / 2, w: L.round.d, h: L.round.d });
    [...this.bowls, this.broom].forEach((b, i) => put(b, L.bowls[i])); put(this.ba, L.ba); put(this.lamp, L.lamp); this.pots.forEach((b, i) => { const p = L.pots[i]; put(b, { x: p.x - p.r, y: Math.max(0, p.y - p.r), w: p.r * 2, h: p.r * 2 }); }); Object.assign(this.pile.style, { left: L.pile.x + 'px', top: L.pile.y + 'px' }); this.pile.style.setProperty('--f', L.pile.w + 'px'); this.root.style.setProperty('--bloom', L.round.d * .078 + 'px');
    this.root.style.setProperty('--ph', L.person + 'px'); this.root.style.setProperty('--lamp', Math.max(44, L.round.d * .105) + 'px'); this.people.forEach(p => p.stand?.());
    if (this.now) { this.repaint(); this.setLamps(); } this.drawShade();
  }
  /** Canvas units: 1000 across the round, wherever it is. */
  units(g, k = this.k) { const u = this.unit * k; g.setTransform(u, 0, 0, u, (this.L.round.x - this.L.round.d / 2) * k, (this.L.round.y - this.L.round.d / 2) * k); return g; }
  page(p) { return { x: this.L.round.x + (p.x - MID) * this.unit, y: this.L.round.y + (p.y - MID) * this.unit }; }
  floorPoint(x, y) { const o = this.root.getBoundingClientRect(); return { x: MID + (x - o.left - this.L.round.x) / this.unit, y: MID + (y - o.top - this.L.round.y) / this.unit }; }
  clear(g) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height); return this.units(g); }
  repaint(what = 'all') {
    this.run = (this.run || 0) + 1; if (this.gap && this.now.marks.length < (this.gap.n ||= this.now.marks.length)) this.gap = null;
    if (what !== 'lines') paintColour(this.clear(this.cg), this.now); if (what !== 'colour') { paintLines(this.clear(this.g), this.now); this.walls = null; }
  }
  /** A mark just made: only it is painted, in every slice. */
  wallsToo(m) { if (this.walls) paintWalls(this.walls, this.now, [m]); }
  save() { this.s.now = this.now; return saveRangoli(this.s); }

  begin() {
    const p = nextPattern(this.s.made); this.now = { v: 1, at: Date.now(), fold: p.fold, own: p.own, pattern: p.n, done: false, lit: false, ring: 0, marks: [] }; this.s.now = this.now; this.asked = 0; this.repaint(); this.setLamps(); this.setNight(0); this.lamp.hidden = true;
    this.later(() => { if (p.own) { this.offerDots(); this.say('rg_own'); } else { this.layRing(); this.later(() => this.say('rg_dots'), 900); } }, 600); this.save();
  }
  /** She is back: it is still here. The lamps have gone out, and it can be lit, mended, or swept. */
  back() { this.now.lit = false; this.setLamps(); if (this.now.done) { this.mend(); return; } if (!this.now.own) this.layRing(); else this.offerDots(); this.lampReady(); }
  offerDots() {
    this.dots = [];
    const far = reachOf(this.now);
    if (far < 420 && !this.live) this.setDots(ringOnAsk(far, this.s.made % 8));
  }
  rings() { return this.now.own ? [] : this.pattern.rings; }
  layRing() {
    const ring = this.rings()[this.now.ring]; if (!ring) { this.dots = []; this.lampReady(); return; } this.setDots(ring);
  }
  setDots(ring, slices = null) {
    const all = ringDots(ring, this.now.fold), rung = slices || ['snail','curl'].includes(ring[0]) ? 0 : Math.min(3,this.s.rung);
    // Even the last petal needs three distinct points to be a shape.
    this.isLoop = Math.hypot(all[0].x-all.at(-1).x,all[0].y-all.at(-1).y)<4;
    this.joinStart = this.now.own || slices ? this.now.marks.length : 0; this.ring = ring; this.full = all;
    this.dots = dotsShown(all, rung).filter((d, i, a) => i === 0 || Math.hypot(d.x - a[0].x, d.y - a[0].y) > 4).map((d, i) => ({ ...d, at: performance.now() + i * 90, on: false })); this.only = slices; this.note = 0;
    this.checkLine();
    this.dots.forEach((_, i) => this.later(() => { if (!this.live) pluck(i, .35); }, i * 90));
    if (!this.live) this.hopBa();
  }

  // ------------------------------------------------------------------ her hand
  at(pt) { const d = this.L.round.d; let x = pt.x / d * 1000, y = pt.y / d * 1000; const r = Math.hypot(x - MID, y - MID); if (r > RIM) { x = MID + (x - MID) * RIM / r; y = MID + (y - MID) * RIM / r; } return { x, y, out: r - RIM }; }
  down(pt) {
    this.stir(); const p = this.at(pt); if (p.out > 60 || this.busy) return; voice.handDown();
    this.busyUntil = 0; this.live = { k: 'line', c: this.colour, w: WIDTH, p: [[p.x, p.y]] }; this.handTurn = (this.handTurn || 0) + 1; this.play('colour_trail'); this.pourAt(p);
  }
  move(pt) {
    if (!this.live) return; const p = this.at(pt), l = this.live.p.at(-1); if (Math.hypot(p.x - l[0], p.y - l[1]) < 3.5) return;
    this.live.p.push([p.x, p.y]); this.ink(); this.pourAt(p); this.play('colour_trail');
  }
  ink() { const p = this.live.p.slice(-3); if (p.length > 1) paintLine(this.units(this.ng), { ...this.live, p }, this.live.p.length); }
  checkLine() {
    if (!this.dots.length) return false;
    const {joined,seen} = joinedDots(this.dots,this.now.marks.slice(this.joinStart),this.now.fold,this.isLoop,this.only);
    this.dots.forEach((d,i) => { d.on = seen.includes(i); });
    return joined;
  }
  up(info = {}) {
    sfx.stopScratch?.(); const live = this.live; if (!live) return; this.live = null; this.clear(this.ng); if (info.discarded) return;
    const first = { x: live.p[0][0], y: live.p[0][1] }, long = lengthOf(live.p);
    if (long < 16) { this.tapAt(first); return; }
    const inside = this.rubbed(live, long); if (inside) { this.pour(inside, { x: live.p.at(-1)[0], y: live.p.at(-1)[1] }); return; }
    if (this.now.marks.length >= MAX_MARKS) { this.play('shop_thunk'); this.wiggle(this.broom); return; }
    const mark = { k: 'line', c: live.c, w: live.w, p: thin(live.p.map(q => [Math.round(q[0]), Math.round(q[1])])) }; if (this.mending(live.p)) mark.one = true;
    this.now.marks.push(mark); this.wallsToo(mark); paintLine(this.units(this.g), mark, this.now.marks.length * 31); this.save(); if (!mark.one) this.bloom(mark); else this.play('ink_step'); this.closed(); this.after(mark);
  }
  /** Rubbing back and forth inside a shape is pouring colour, the way everybody does it. */
  rubbed(live, long) {
    if (long < 130 || !this.now.marks.length) return null; const mid = live.p[live.p.length >> 1], r = this.region(mid[0], mid[1]); if (!r.closed || long < Math.sqrt(r.area) * 2.4) return null;
    const some = live.p.filter((_, n) => n % 3 === 0); return some.filter(q => inCells(r.cells, q[0], q[1])).length / some.length > .78 ? r : null;
  }
  /** Where would powder go from here? Every line on the floor is a wall. */
  region(x, y) {
    if (!this.walls) { const c = this.wallPaper ||= Object.assign(document.createElement('canvas'), { width: N, height: N }), g = this.walls = c.getContext('2d', { willReadFrequently: true }); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, N, N); g.setTransform(N / 1000, 0, 0, N / 1000, 0, 0); paintWalls(g, this.now); }
    const a = this.walls.getImageData(0, 0, N, N).data, wall = new Uint8Array(N * N); for (let i = 0; i < wall.length; i++) wall[i] = a[i * 4 + 3] > 90 ? 1 : 0; return pourAt(wall, x, y, this.now.fold);
  }
  /** A line where something was wiped away only mends that place. */
  mending(p) { const marks = this.now.marks.filter(m => m.k === 'wipe' || m.k === 'paw'); if (!marks.length) return false; const near = q => marks.some(m => m.k === 'paw' ? Math.hypot(m.x - q[0], m.y - q[1]) < 56 : m.p.some(w => Math.hypot(w[0] - q[0], w[1] - q[1]) < m.w * .9)); return p.filter(near).length / p.length > .5; }
  tapAt(p) {
    const near = this.lamps.find(l => Math.hypot(l.x - p.x, l.y - p.y) < 62); if (near) { this.light(near); return; }
    const r = this.region(p.x, p.y); if (r.closed) { this.pour(r, p); return; } if (r.gap) { this.runOut(r, p); return; }
    if (this.now.marks.length >= MAX_MARKS) return; const mark = { k: 'line', c: this.colour, w: WIDTH, p: [[Math.round(p.x), Math.round(p.y)]] }; this.now.marks.push(mark); this.wallsToo(mark); paintLine(this.units(this.g), mark, 5); this.save(); this.bloom(mark); this.after();
  }
  choose(c, silent) { this.colour = c; this.bowls.forEach(b => b.classList.toggle('is-on', b.dataset.c === c)); if (!silent) { this.play('market_pick'); this.puff(this.bowls.find(b => b.dataset.c === c), c); } }

  /** Her petal goes round. The first one each time, Ba counts them in Gujarati. */
  async bloom(mark) {
    const fold = this.now.fold, counting = !this.counted && !mark.one && mark.p.length > 3;
    const run = this.run, turnId = this.handTurn;
    if (counting) this.counted = true;
    for (let k = 0; k < fold; k++) {
      if (!this.alive || this.run !== run) return;
      const audible = !this.live && turnId === this.handTurn;
      if (k) {
        slice(this.units(this.g), k, fold, g => paintLine(g, mark, k));
        const mid = mark.p[mark.p.length >> 1];
        this.burst(turn({ x: mid[0], y: mid[1] }, k, fold), mark.c, counting ? 16 : 8);
        if (audible) pluck(counting ? k : k % 8, counting ? .24 : .5);
      }
      // Her next stroke leaves the current count intact, then the petals finish quietly.
      if (counting && audible) {
        this.busyUntil = performance.now() + 2400;
        await Promise.all([this.wait(630), Promise.race([voice.count(k + 1, {counter:'ba'}), this.wait(2400)])]);
        if (turnId === this.handTurn) this.busyUntil = performance.now() + 250;
      } else await this.wait(85);
    }
  }
  pourAt(p) { if (calm() || this.bits.length > 160) return; for (let i = 0; i < 2; i++) this.bits.push({ x: p.x + (Math.random() - .5) * 26, y: p.y - 34 - Math.random() * 26, vx: (Math.random() - .5) * .04, vy: .16 + Math.random() * .1, c: this.live.c, s: 2 + Math.random() * 3, born: performance.now(), life: 240 }); }
  burst(p, c, n = 10) { if (calm()) return; for (let i = 0; i < n && this.bits.length < 260; i++) { const a = Math.random() * TAU, v = .05 + Math.random() * .16; this.bits.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c, s: 2 + Math.random() * 4, born: performance.now(), life: 420 + Math.random() * 240 }); } }
  puff(node, c) { const a = node.getBoundingClientRect(), p = this.floorPoint(a.left + a.width / 2, a.top + a.height * .35); this.burst(p, c, 14); }

  /** Colour spreads from her fingertip until the petal is full, and so does every other one. */
  pour(r, p, c = this.colour) {
    this.gap = null; const m = { k: 'patch', c, q: r.loops }, hurt = this.now.marks.filter(x => x.one && x.k === 'line' || x.k === 'wipe' || x.k === 'paw').flatMap(x => x.p || [[x.x, x.y]]); if (r.whole || hurt.some(q => inCells(r.cells, q[0], q[1]) || r.loops[0].some(e => Math.hypot(e[0] - q[0], e[1] - q[1]) < 30))) m.one = true;
    // The same place again only changes its colour.
    const size = q => areaOf(q[0]), old = this.now.marks.findIndex(x => x.k === 'patch' && !!x.one === !!m.one && Math.abs(size(x.q) - size(m.q)) < size(m.q) * .06 && x.q[0].every(e => m.q[0].some(f => Math.hypot(e[0] - f[0], e[1] - f[1]) < 60))); if (old >= 0) this.now.marks.splice(old, 1); this.now.marks.push(m); this.poured = true; this.save(); this.play('colour_pour'); const fold = m.one ? 1 : this.now.fold, spots = Array.from({ length: fold }, (_, k) => turn(p, k, this.now.fold));
    if (old >= 0 && this.now.marks.length > old) this.gap = null; if (calm()) { for (let k = 0; k < fold; k++) slice(this.units(this.cg), k, this.now.fold, g => paintPatch(g, m)); this.after(); return; }
    const run = this.run, t0 = performance.now(), far = Math.max(...m.q[0].map(q => Math.hypot(q[0] - p.x, q[1] - p.y))) * 1.06, left = new Set(spots.keys()); spots.forEach((s, k) => this.later(() => { pluck(k % 8, .35); this.burst(s, c, 5); }, k * 45));
    const go = now => {
      if (!this.alive || this.run !== run) return; for (const k of left) { const u = Math.min(1, (now - t0 - k * 45) / 420); if (u <= 0) continue; if (u === 1) left.delete(k); slice(this.units(this.cg), k, this.now.fold, g => paintPatch(g, m, u < 1 ? { x: p.x, y: p.y, r: far * (1 - (1 - u) ** 2) } : null)); }
      if (left.size) requestAnimationFrame(go);
    }; requestAnimationFrame(go); this.after();
  }
  /** It looks closed but it is not: the powder runs along and out, and two dots show where. */
  runOut(r, p) {
    const c = this.colour; this.poured = true; this.play('colour_pour'); const path = r.path, step = Math.max(9, 760 / path.length); this.gap = { ends: r.ends.map(e => ({ ...e })), c, p, at: performance.now() + path.length * step * .7 };
    path.forEach((q, i) => this.later(() => { this.burst(q, c, 2); if (!calm()) for (let j = 0; j < 9; j++) this.bits.push({ x: q.x + (Math.random() - .5) * 34, y: q.y + (Math.random() - .5) * 34, vx: 0, vy: 0, c, s: 5 + Math.random() * 7, born: performance.now(), life: 1500 }); }, i * step)); const last = path.at(-1); this.later(() => { this.burst(last, c, 26); r.ends.forEach((_, i) => this.later(() => pluck(i * 2, .6), i * 140)); }, path.length * step);
  }
  /** She closed it, so the colour she wanted goes in. */
  closed() { const g = this.gap; if (!g) return; const r = this.region(g.p.x, g.p.y); if (r.closed) { this.gap = null; this.later(() => { if (!this.live) this.pour(r, g.p, g.c); }, this.now.fold * 85 + 120); } }
  /** After anything she does: is Ba's ring joined? Are the lamps ready? */
  after(mark) {
    const joined = !!mark && this.checkLine();
    if (mark && this.now.own && !joined && !this.dots.some(d => d.on)) this.dots = [];
    if (joined) {
      voice.newStep();
      const mend = this.only; this.dots = []; this.only = null; this.play('chime'); if (mend) { this.cheer(); return; }
      if (this.ring === this.rings()[this.now.ring]) { this.now.ring++; this.joined = (this.joined || 0) + 1; } this.save(); this.say('rg_round');
      this.later(() => { if (!this.dots.length && !this.now.done) this.layRing(); }, this.poured ? 1700 : 5200); if (!this.poured) this.later(() => this.showPour(), 2600);
      if (this.now.ring === 2) this.later(() => void this.passer(), 3200);
    } else if (this.now.own && linesIn(this.now) === 3) this.later(() => void this.passer(), 2600);
    this.lampReady();
  }
  hopBa() { this.ba.animate?.([{ transform: 'none' }, { transform: 'translateY(-10px) scale(1.03)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); }
  cheer() { this.play('laugh_ba'); this.hopBa(); }
  /** Ba shows the next join, or gives her own rangoli a few dots to grow from. */
  askBa() {
    this.play(sfx.familyCue('ba')); this.hopBa(); if (this.now.done && !this.dots.length) { this.wiggle(this.broom); this.showSweep(); return; }
    if (this.dots.length) { this.showJoin(); return; } if (this.now.own || this.now.ring >= this.rings().length) { const far = reachOf(this.now); if (far < 420) this.setDots(ringOnAsk(far, this.asked++)); else if (!this.lamp.hidden) this.wiggle(this.lamp); } else this.layRing();
  }

  // ------------------------------------------------------------------ help, by showing
  hint() {
    if (!this.alive) return; const now = performance.now(), dt = Math.min(900, now - (this.looked || now)), n = this.now, p = this.patience; this.looked = now;
    const busy = document.hidden || !!this.live || !!this.held || !!this.cat || this.busy || this.people.length > 0 || this.root.classList.contains('is-evening') || !!speech.isSpeaking?.() || !!document.querySelector('.play-entry-cover,[role="dialog"]');
    // One more line, one more dot, a lamp: each is a step on, and help starts again from there.
    if (!p.tick(dt, [n.marks.length, n.ring, n.done, this.dots.length, this.dots.filter(d => d.on).length, this.lamp.hidden, this.lamps.filter(l => l.lit).length, !!this.gap].join(':'), busy)) return;
    const line = n.marks.some(holds), turn = p.shown;
    if (this.gap) { this.showGap(); return; }
    if (this.dots.length && (turn % 3 || this.poured || !line)) { this.showJoin(); return; }   // the first dot has been glowing all along: that was the sign
    // Lamps that stand there want lighting. Another ring of them is her own idea.
    if (this.lamps.some(l => !l.lit) && !n.done) { this.say('rg_light'); this.showTap(this.page(this.lamps.find(l => !l.lit))); return; }
    if (!this.lamp.hidden) { this.say('rg_diya'); this.showDrag(this.lamp, this.page({ x: 640, y: 830 })); return; }
    if (!this.poured && line) { this.showPour(); return; }
    // It is finished and lovely to look at. The broom says so twice, then lets her look.
    if (n.done) { if (turn < 3) this.showSweep(); return; }
    // An empty floor of her own: Ba looks up, the hand pours one petal, and after that Ba lays a few dots to grow from.
    if (turn < 2) this.hopBa(); else if (turn === 2 || reachOf(n) >= 420) this.showPetal(); else this.askBa();
  }
  handAt(frames, ms) { this.hand.hidden = false; const f = frames.map(([x, y, down, offset]) => ({ transform: `translate(${x}px,${y}px) scale(${down ? .86 : 1})`, opacity: 1, ...(offset != null ? { offset } : {}) })); f[0].opacity = 0; f.at(-1).opacity = 0; if (calm()) { this.hand.style.transform = f[1].transform; this.later(() => { this.hand.hidden = true; }, 1200); return; } const a = this.hand.animate(f, { duration: ms, easing: 'linear' }); a.finished.then(() => { this.hand.hidden = true; }).catch(() => {}); }
  showJoin() {
    const start = 0, k = this.only?.[0] || 0, path = pathThrough(this.full, 10, ringRuns(this.ring) ? this.now.fold : 0).slice(start * 10).map(p => this.page(turn(p, k, this.now.fold)));
    if (path.length > 3) this.handAt([[path[0].x, path[0].y, false], ...path.filter((_, i) => i % 3 === 0).map(p => [p.x, p.y, true]), [path.at(-1).x, path.at(-1).y, false]], 1500 + path.length * 16); this.dots.forEach(d => { if (!d.on) d.lit = performance.now(); });
  }
  /** A first petal on an empty floor, poured by the hand from the middle out and back. */
  showPetal() { const path = Array.from({ length: 24 }, (_, i) => { const a = i / 23 * Math.PI, r = 90 + 230 * Math.sin(a); return this.page({ x: MID + Math.cos(a) * 110, y: MID - r }); }); this.handAt([[path[0].x, path[0].y, false], ...path.map(p => [p.x, p.y, true]), [path.at(-1).x, path.at(-1).y, false]], 2600); }
  /** The powder ran out here: the hand joins the two ends. */
  showGap() { const [a, b] = this.gap.ends.map(e => this.page(e)); if (!b) return; this.handAt([[a.x, a.y, false], [a.x, a.y, true], [(a.x + b.x) / 2, (a.y + b.y) / 2, true], [b.x, b.y, true], [b.x, b.y, false]], 1900); }
  showTap(p) { this.handAt([[p.x + 50, p.y + 50, false], [p.x, p.y, false], [p.x, p.y, true], [p.x, p.y, false], [p.x + 30, p.y + 40, false]], 1500); }
  showDrag(node, to) { const a = node.getBoundingClientRect(), o = this.root.getBoundingClientRect(), x = a.left - o.left + a.width / 2, y = a.top - o.top + a.height / 2; this.wiggle(node); this.handAt([[x, y, false], [x, y, true], [to.x, to.y, true], [to.x, to.y, false]], 1900); }
  showPour() { if (this.poured || this.live) return; const m = this.now.marks.find(holds); if (!m) return; const c = m.p.reduce((s, q) => ({ x: s.x + q[0] / m.p.length, y: s.y + q[1] / m.p.length }), { x: 0, y: 0 }), p = this.page(c), b = this.bowls[1].getBoundingClientRect(), o = this.root.getBoundingClientRect(); this.say('rg_colour'); this.wiggle(this.bowls[1]); const x = b.left - o.left + b.width / 2, y = b.top - o.top + b.height / 2; this.handAt([[x, y, false], [x, y, true], [x, y, false], [p.x, p.y, false], [p.x, p.y, true], [p.x, p.y, false]], 2600); }
  showSweep() { this.say('rg_sweep'); this.showDrag(this.broom, this.page({ x: 400, y: 420 })); }
  wiggle(n) { n.animate?.([{ rotate: '0deg' }, { rotate: '-9deg' }, { rotate: '8deg' }, { rotate: '-5deg' }, { rotate: '0deg' }], { duration: 620 }); }

  // ------------------------------------------------------------------ carrying the broom and the lamp
  carry(node, { start = () => {}, move = () => {}, end }) {
    node.addEventListener('pointerdown', e => { if (this.held || e.button > 0) return; e.preventDefault(); const h = this.held = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; node.classList.add('is-held'); this.play('market_pick'); try { node.setPointerCapture(e.pointerId); } catch { /* gone */ } start(h); });
    node.addEventListener('pointermove', e => { const h = this.held; if (!h || e.pointerId !== h.id) return; const dx = e.clientX - h.x, dy = e.clientY - h.y; if (Math.hypot(dx, dy) > 12) h.far = true; node.style.translate = dx + 'px ' + dy + 'px'; if (h.far) move(this.floorPoint(e.clientX, e.clientY), h); });
    const done = (e, cancelled) => { const h = this.held; if (!h || e.pointerId !== h.id) return; this.held = null; node.used = performance.now(); node.classList.remove('is-held'); const from = node.style.translate; node.style.translate = ''; if (!calm() && h.far) node.animate?.([{ translate: from }, { translate: '0 0' }], { duration: 260, easing: 'ease-out' }); end(this.floorPoint(e.clientX, e.clientY), h, cancelled); };
    node.addEventListener('pointerup', e => done(e, false)); node.addEventListener('pointercancel', e => done(e, true)); node.addEventListener('lostpointercapture', e => done(e, true)); node.addEventListener('click', e => { if (e.detail === 0 && performance.now() - (node.used || -999) > 500) end(null, { far: false }, false); });
  }
  broomDrag() {
    this.carry(this.broom, { start: h => { h.path = []; h.seen = new Set(); },
      move: (p, h) => { const l = h.path.at(-1); if (Math.hypot(p.x - MID, p.y - MID) > 580 || (l && Math.hypot(p.x - l[0], p.y - l[1]) < 12)) return; h.path.push([Math.round(p.x), Math.round(p.y)]); for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) h.seen.add(Math.floor(p.x / 70 + x * .8) + ',' + Math.floor(p.y / 70 + y * .8)); this.brush(h.path.slice(-2)); if (h.path.length % 5 === 1) this.play('broom'); },
      end: (p, h, cancelled) => {
        if (!h.far) { this.undo(); return; } if (!h.path?.length || cancelled) { this.repaint(); return; }
        if (h.seen.size > 62) { this.sweepAway(); return; } this.now.marks.push({ k: 'wipe', w: 130, p: thin(h.path, 6) }); this.checkLine(); this.save(); this.repaint();
      } });
  }
  brush(p) { for (const g of [this.cg, this.g]) { this.units(g); g.save(); g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round'; g.lineWidth = 125; g.strokeStyle = 'rgba(0,0,0,.72)'; g.beginPath(); g.moveTo(...p[0]); g.lineTo(...p.at(-1)); g.stroke(); g.restore(); } const last = this.now.marks.filter(m => m.c); if (last.length) this.burst({ x: p.at(-1)[0], y: p.at(-1)[1] }, last[Math.floor(Math.random() * last.length)].c, 4); }
  /** One tap takes back the last thing she poured. */
  undo() {
    if (this.now.done && !this.now.marks.some((m, i) => m.k === 'line' && m.one)) { this.showSweep(); return; } const i = this.now.marks.findLastIndex(m => ['line', 'fill', 'patch', 'wipe', 'flower'].includes(m.k)); if (i < 0) { this.wiggle(this.broom); return; }
    const m = this.now.marks[i]; this.now.marks = this.now.marks.slice(0, i).concat(this.now.marks.slice(i + 1).filter(x => x.k === 'diya')); if (m.c && m.p) this.burst({ x: m.p[0][0], y: m.p[0][1] }, m.c, 12); this.play('broom'); this.repaint(m.k === 'patch' ? 'colour' : m.k === 'wipe' ? 'all' : 'lines'); this.checkLine(); this.save(); this.lampReady();
  }
  sweepAway() {
    const old = this.now; if (old.done || linesIn(old) >= 3) this.s.kept = [...this.s.kept, { ...old }].slice(-KEPT); const all = old.marks.filter(m => m.c); for (let i = 0; i < 90 && !calm(); i++) this.burst({ x: MID + (Math.random() - .5) * 800, y: MID + (Math.random() - .5) * 800 }, all.length ? all[i % all.length].c : 'white', 2);
    this.play('whoosh'); this.dots = []; this.only = null; this.sendAll(); this.counted = false; this.begin();
  }

  // ------------------------------------------------------------------ marigolds
  // Picked with a touch, they wait on the step for the mandir. Carried onto the floor, one goes round.
  showPile() { this.pile.replaceChildren(...Array.from({ length: this.s.flowers }, (_, i) => { const f = pictureOf(ART + 'family-home/mandir-flower.webp'); f.style.setProperty('--x', i < 6 ? i - 2.5 : i - 7.5); f.style.setProperty('--y', i < 6 ? 0 : 1); f.style.rotate = i * 47 + 'deg'; return f; })); }
  pickDrag(pot, i) {
    let held = null; const place = e => { const o = this.root.getBoundingClientRect(); held.n.style.left = e.clientX - o.left + 'px'; held.n.style.top = e.clientY - o.top + 'px'; };
    pot.addEventListener('pointerdown', e => { if (held || this.held || this.busy || e.button > 0) return; e.preventDefault(); const n = pictureOf(ART + 'family-home/mandir-flower.webp', 'rg-bloom is-held'); held = { id: e.pointerId, x: e.clientX, y: e.clientY, n, far: false }; this.held = held; this.root.append(n); place(e); this.play('pop'); n.animate?.([{ scale: '.2' }, { scale: '1.25' }, { scale: '1' }], { duration: 240 }); try { pot.setPointerCapture(e.pointerId); } catch { /* gone */ } });
    pot.addEventListener('pointermove', e => { if (e.pointerId !== held?.id) return; if (Math.hypot(e.clientX - held.x, e.clientY - held.y) > 14) held.far = true; place(e); });
    const end = (e, cancelled) => { if (e.pointerId !== held?.id) return; const h = held; held = null; this.held = null; pot.dataset.at = performance.now(); const p = this.floorPoint(e.clientX, e.clientY), r = Math.hypot(p.x - MID, p.y - MID); if (h.far && !cancelled && r < RIM + 30 && this.now.marks.length < MAX_MARKS) { h.n.remove(); this.layFlower(p, r); } else void this.keepFlower(h.n); };
    pot.addEventListener('pointerup', e => end(e, false)); pot.addEventListener('pointercancel', e => end(e, true)); pot.addEventListener('lostpointercapture', e => end(e, true));
    pot.addEventListener('click', e => { if (e.detail !== 0 || performance.now() - (pot.dataset.at || -999) < 500 || this.busy) return; const n = pictureOf(ART + 'family-home/mandir-flower.webp', 'rg-bloom'); n.style.left = this.L.pots[i].x + 'px'; n.style.top = this.L.pots[i].y + 'px'; this.root.append(n); void this.keepFlower(n); });
  }
  async keepFlower(n) {
    n.classList.remove('is-held'); const to = this.L.pile, x = parseFloat(n.style.left), y = parseFloat(n.style.top), more = this.s.flowers < MOST_FLOWERS; if (more) { this.s.flowers++; this.save(); }
    await this.anim(n, [{ translate: '0 0' }, { translate: `${(to.x - x) / 2}px ${(to.y - y) / 2 - 50}px`, offset: .5 }, { translate: `${to.x - x}px ${to.y - y}px`, scale: '.7' }], 420, 'ease-in-out'); n.remove(); if (!this.alive) return; this.showPile(); this.play('place'); if (more && !this.live) void voice.count(this.s.flowers, {counter:'ba'}); else this.play('giggle');
  }
  layFlower(p, r) {
    if (r > 462) { p = { x: MID + (p.x - MID) * 462 / r, y: MID + (p.y - MID) * 462 / r }; } const mark = { k: 'flower', x: Math.round(p.x), y: Math.round(p.y) }; this.now.marks.push(mark); this.save(); const run = this.run, i = this.now.marks.length - 1; paintFlower(this.units(this.g), mark.x, mark.y, 31, i); this.play('place'); pluck(0, .5);
    for (let k = 1; k < this.now.fold; k++) this.later(() => { if (this.run === run) slice(this.units(this.g), k, this.now.fold, g => paintFlower(g, mark.x, mark.y, 31, i + k)); this.burst(turn(mark, k, this.now.fold), 'orange', 5); pluck(k % 8, .45); }, k * 85); this.lampReady();
  }

  // ------------------------------------------------------------------ diyas and the evening
  lampReady() {
    const n = this.now, sets = n.marks.filter(m => m.k === 'diya').length, ready = !n.done && sets < 2 && (n.own ? linesIn(n) >= 3 : n.ring >= this.rings().length);
    if (ready && this.lamp.hidden) { this.lamp.hidden = false; this.play('mandir_bell'); this.lamp.animate?.([{ scale: '.3', opacity: 0 }, { scale: '1.12', opacity: 1 }, { scale: '1' }], { duration: 420 }); this.later(() => this.say('rg_diya'), 700); } else if (!ready) this.lamp.hidden = true;
  }
  lampDrag() {
    this.carry(this.lamp, { end: (p, h, cancelled) => {
      if (cancelled) return; const spot = h.far && p ? p : turn({ x: MID, y: MID + 452 }, this.now.marks.some(m => m.k === 'diya') ? .5 : 0, this.now.fold), r = Math.hypot(spot.x - MID, spot.y - MID); if (r > 560) return;
      if (r > 470) { spot.x = MID + (spot.x - MID) * 470 / r; spot.y = MID + (spot.y - MID) * 470 / r; } this.now.marks.push({ k: 'diya', x: Math.round(spot.x), y: Math.round(spot.y) }); this.save(); this.setLamps(true); this.lampReady(); this.setNight(Math.max(this.dark, .3));
    } });
  }
  setLamps(fresh = false) {
    const was = this.lamps; this.lampBox.replaceChildren(); this.lamps = []; const sets = this.now.marks.filter(m => m.k === 'diya');
    for (const [j, m] of sets.entries()) for (let k = 0; k < this.now.fold; k++) {
      const p = turn(m, k, this.now.fold), old = was.find(l => l.set === j && l.k === k), lit = old ? old.lit : !!this.now.lit, n = el('rg-diya' + (lit ? ' is-lit' : '')); n.append(pictureOf(ART + 'family-home/mandir-diya.webp', 'a'), pictureOf(ART + 'family-home/mandir-diya-lit.webp', 'b')); const at = this.page(p); n.style.left = at.x + 'px'; n.style.top = at.y + 'px'; this.lampBox.append(n); this.lamps.push({ ...p, set: j, k, lit, n });
      if (fresh && !old && k) { n.style.visibility = 'hidden'; this.later(() => { n.style.visibility = ''; clay(k); n.animate?.([{ transform: 'translate(-50%,-90%) scale(1.2)', opacity: 0 }, { transform: 'translate(-50%,-55%)', opacity: 1 }], { duration: 220, easing: 'ease-in' }); }, k * 110); } else if (fresh && !old) clay(0);
    } this.drawShade();
  }
  /** One flame, and it runs both ways round. */
  light(l) {
    if (l.lit) { l.n.animate?.([{ scale: '1' }, { scale: '1.18' }, { scale: '1' }], { duration: 300 }); this.play('twinkle'); return; } if (this.lighting) return; this.lighting = true; const first = this.counts(), same = this.lamps.filter(x => !x.lit), a0 = Math.atan2(l.y - MID, l.x - MID), away = x => Math.abs(Math.atan2(Math.sin(Math.atan2(x.y - MID, x.x - MID) - a0), Math.cos(Math.atan2(x.y - MID, x.x - MID) - a0)));
    same.sort((a, b) => away(a) - away(b)); this.play('mandir_wick'); same.forEach((x, i) => this.later(() => { x.lit = true; x.n.classList.add('is-lit'); pluck(i % 8, .5); this.setNight(.3 + .4 * (i + 1) / same.length); this.drawShade(); if (i === same.length - 1) { this.lighting = false; void this.evening(first); } }, 260 + i * 150));
  }
  setNight(v) { this.dark = v; const night = v > .5; this.root.classList.toggle('is-evening', night); const face = night ? poseArt('ba', 'clapping-barefoot') : HERE + 'ba-pour.webp'; if (!this.baPic.src.endsWith(face)) this.baPic.src = face; this.drawShade(); }
  drawShade(t = 0) {
    const g = this.sg; if (!g || !this.L) return; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.shade.width, this.shade.height); if (this.dark < .02) return; g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgba(20,12,58,${this.dark})`; g.fillRect(0, 0, this.shade.width, this.shade.height); this.units(g, this.soft); g.globalCompositeOperation = 'destination-out';
    for (const [i, l] of this.lamps.entries()) if (l.lit) { const r = 200 + Math.sin(t / 130 + i * 2.1) * 9, h = g.createRadialGradient(l.x, l.y, 4, l.x, l.y, r); h.addColorStop(0, 'rgba(0,0,0,.95)'); h.addColorStop(.45, 'rgba(0,0,0,.6)'); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(l.x - r, l.y - r, r * 2, r * 2); }
    // All of them together light her whole flower, a little brighter with each one.
    const some = this.lamps.length ? this.lamps.filter(l => l.lit).length / this.lamps.length : 0; if (some) { const h = g.createRadialGradient(MID, MID, 60, MID, MID, 640); h.addColorStop(0, `rgba(0,0,0,${.86 * some})`); h.addColorStop(.72, `rgba(0,0,0,${.8 * some})`); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(-200, -200, 1400, 1400); }
    g.globalCompositeOperation = 'source-over'; if (some) { const h = g.createRadialGradient(MID, MID, 40, MID, MID, 620); h.addColorStop(0, `rgba(255,176,70,${.1 * some})`); h.addColorStop(1, 'rgba(255,150,50,0)'); g.fillStyle = h; g.fillRect(-200, -200, 1400, 1400); }
    for (const [i, l] of this.lamps.entries()) if (l.lit) { const r = 120 + Math.sin(t / 110 + i) * 7, h = g.createRadialGradient(l.x, l.y - 12, 2, l.x, l.y - 12, r); h.addColorStop(0, 'rgba(255,196,84,.42)'); h.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = h; g.fillRect(l.x - r, l.y - r - 12, r * 2, r * 2); }
  }
  /** One flame was her part; the rest of the lamps catch it by themselves. */
  counts() {
    const first = !this.now.done; this.now.done = this.now.lit = true; if (first) { this.now.day = session.today(); void import('../asks.js').then(x => x.bring('rangoli', this.now)).catch(() => {}); this.s.made++; if ((this.joined || 0) >= 2) this.s.rung = Math.min(5, this.s.rung + 1); this.joined = 0; } this.save(); return first;
  }
  async evening(first) {
    this.dots = []; this.lampReady(); this.busy = true; this.play('mandir_done');
    const come = first ? ['dada', 'mama', 'veer', 'daddy', 'hiralba'].slice(0, 4) : ['dada', 'mama']; for (const [i, who] of come.entries()) { await this.wait(i ? 420 : 500); if (!this.alive) return; this.bring(who, i); }
    await this.wait(1700); if (!this.alive) return; for (const p of this.people) p.cheer(); this.play('cheer'); this.hopBa(); await this.wait(2100); if (!this.alive) return; this.busy = false; if (first) void this.chellar(catPlan(this.s.made, this.s.cat)); else this.later(() => this.sendAll(), 5000);
  }

  // ------------------------------------------------------------------ people go round it
  bring(who, i, pose = 'looking') {
    const n = el('rg-person'), img = pictureOf(bareArt(who, pose)); n.append(img); this.crowd.append(n); const size = who === 'veer' ? .76 : who === 'ishan' ? .58 : 1;
    const p = { who, n, img, i, stand: () => { const s = this.L.spots[i % 5]; n.style.left = s.x + 'px'; n.style.top = s.y + 'px'; n.style.setProperty('--size', size * (s.s || 1)); }, cheer: () => { img.src = who === 'mama' ? bareArt(who, 'clapping') : who === 'hiralba' ? bareArt(who, 'cheer') : who === 'dada' ? bareArt(who, 'laughing') : bareArt(who, 'kite-cheer'); n.animate?.([{ translate: '0 0' }, { translate: '0 -18px' }, { translate: '0 0' }], { duration: 380, iterations: 2 }); } };
    p.stand(); this.people.push(p); const d = this.L.door, s = this.L.spots[i % 5]; if (!calm()) n.animate?.([{ translate: `${d.x - s.x}px ${d.y - s.y}px`, scale: '.6', opacity: 0 }, { translate: `${(d.x - s.x) * .7}px ${(d.y - s.y) * .8}px`, scale: '.75', opacity: 1, offset: .25 }, { translate: '0 0', scale: '1' }], { duration: 900, easing: 'ease-out' }); this.play('patter'); return p;
  }
  sendAll() { for (const p of this.people.splice(0)) { const a = calm() ? null : p.n.animate?.([{ opacity: 1 }, { opacity: 0, translate: '0 -20px' }], { duration: 420 }); if (a) a.finished.finally(() => p.n.remove()); else p.n.remove(); } }
  /** Somebody comes out of the door and has to get past without touching it. */
  async passer() {
    if (this.busy || this.live || this.now.done || this.people.length) return; const daddy = this.s.made % 2 === 1, L = this.L, n = el('rg-person rg-passer'), img = pictureOf(HERE + (daddy ? 'daddy-leap' : 'dada-tiptoe') + '.webp'); n.append(img); this.crowd.append(n); this.play('door');
    if (daddy) { const a = { x: L.tall ? L.W * .5 : L.door.x, y: L.door.y + 20 }, b = { x: L.W * (L.tall ? .3 : .8), y: L.H * 1.1 }; n.style.left = a.x + 'px'; n.style.top = a.y + 'px'; await this.wait(350); this.play('whoosh'); const dx = b.x - a.x, dy = b.y - a.y; await this.anim(n, [{ transform: 'translate(-50%,-100%) scale(.7)' }, { transform: `translate(calc(-50% + ${dx * .5}px),calc(-100% + ${dy * .3}px)) scale(1.5) rotate(-6deg)`, offset: .5 }, { transform: `translate(calc(-50% + ${dx}px),calc(-100% + ${dy + L.H * .3}px)) scale(1.25)` }], 1500); this.play('shop_thunk'); }
    else { const y = L.tall ? L.H * .285 : L.H * .4, from = L.tall ? L.W * .42 : L.W * .19, to = L.tall ? L.W * 1.2 : -L.W * .14; n.style.left = from + 'px'; n.style.top = y + 'px'; if (!L.tall) n.classList.add('is-flipped'); const steps = 7; for (let i = 0; i < steps && this.alive; i++) this.later(() => this.play('patter'), i * 470); await this.anim(n, Array.from({ length: steps * 2 + 1 }, (_, i) => ({ transform: `translate(calc(-50% + ${(to - from) * i / steps / 2}px),calc(-100% - ${i % 2 ? 12 : 0}px)) rotate(${i % 2 ? 3 : -3}deg)` })), steps * 470); }
    n.remove(); if (this.alive) this.hopBa();
  }
  async anim(n, frames, ms, easing = 'linear') { if (calm() || !n.animate) { n.style.transform = frames.at(-1).transform || ''; await this.wait(500); return; } const a = n.animate(frames, { duration: ms, easing, fill: 'forwards' }); try { await a.finished; } catch { /* left */ } }

  // ------------------------------------------------------------------ Chellar
  async chellar(way) {
    if (this.cat || !this.alive) return; this.s.cat = way; this.save(); const c = this.cat = { n: el('rg-cat', 'button'), way, shooed: false }; c.n.type = 'button'; c.n.setAttribute('aria-label', 'Chellar'); c.img = pictureOf(ART + 'gags/chellar-trot.webp'); c.n.append(c.img); this.crowd.append(c.n);
    c.n.addEventListener('pointerdown', e => { e.preventDefault(); this.shoo(c); }); const mood = f => { c.img.src = f; }, y = 700; c.x = 1330; c.y = y; this.placeCat(c, true); this.play('meow');
    await this.walkCat(c, this.L.tall ? 890 : 1010, y, 1100); if (!this.alive) return; mood(HERE + 'chellar-reach.webp'); for (const p of this.people) p.img.src = bareArt(p.who, 'looking'); this.play('mandir_wick'); c.waiting = true; await this.wait(2600); c.waiting = false; if (!this.alive) return;
    if (c.shooed) { // She saw him. He goes round the other way, thinks about it, and flies.
      mood(HERE.replace('rangoli/', 'shop/') + 'chellar-guilty.webp'); await this.wait(700); mood(ART + 'gags/chellar-trot.webp'); await this.walkCat(c, 1330, y - 60, 700); await this.leap(c);
    } else if (way === 'leap') await this.leap(c);
    else if (way === 'nap') { mood(ART + 'next/cat/stand-chellar.webp'); this.play('purr'); await this.wait(2600); this.play('purr'); await this.wait(1800); mood(ART + 'gags/chellar-trot.webp'); await this.walkCat(c, 1330, y, 1000); }
    else await this.through(c, y);
    if (!this.alive) return; c.n.remove(); this.cat = null; this.save(); await this.wait(900); this.sendAll(); this.setNight(this.dark > .5 ? .42 : this.dark); this.root.classList.remove('is-evening'); this.stir(); this.later(() => { this.mend(); if (this.forBa) this.homeToBa(); }, 1200);
  }
  /** Ba asked for it and it is done, cat and all: she goes in with it. A petal to mend may be mended first. */
  homeToBa() {
    const by = performance.now() + 20000, look = () => { if (!this.now.done) return; if (this.live || this.held || this.busy || this.dots.length && performance.now() < by) { this.later(look, 700); return; } whenFree(() => this.toBa(), () => this.alive && this.now.done); }; this.later(look, 2600);
  }
  async toBa() { await this.save(); if (this.alive) void router.go('ba-house', {}, { dir: 'left' }); }
  shoo(c) { this.play('meow'); if (!c.waiting || c.shooed) { c.n.animate?.([{ translate: '0 0' }, { translate: '0 -14px' }, { translate: '0 0' }], { duration: 260 }); return; } c.shooed = true; c.img.src = HERE.replace('rangoli/', 'shop/') + 'chellar-guilty.webp'; this.play('boing'); c.n.animate?.([{ translate: '0 0' }, { translate: '30px -70px' }, { translate: '46px 0' }], { duration: 380, easing: 'ease-out', fill: 'forwards' }); }
  placeCat(c, left) { const p = this.page({ x: c.x, y: c.y }); c.n.style.left = p.x + 'px'; c.n.style.top = p.y + 'px'; if (left != null) c.n.classList.toggle('is-left', left); }
  async walkCat(c, x, y, ms, onStep) {
    const x0 = c.x, y0 = c.y, t0 = performance.now(); this.placeCat(c, x < x0); c.n.classList.add('is-walking'); if (calm()) ms = Math.min(ms, 700);
    await new Promise(ok => { let gone = 0; const go = now => { if (!this.alive) { ok(); return; } const u = Math.min(1, (now - t0) / ms); c.x = x0 + (x - x0) * u; c.y = y0 + (y - y0) * u; this.placeCat(c); const far = Math.hypot(c.x - x0, c.y - y0); while (onStep && far > gone + 74) { gone += 74; onStep(x0 + (x - x0) * gone / Math.hypot(x - x0, y - y0), y0 + (y - y0) * gone / Math.hypot(x - x0, y - y0), Math.round(gone / 74)); } if (u < 1) requestAnimationFrame(go); else ok(); }; requestAnimationFrame(go); }); c.n.classList.remove('is-walking');
  }
  /** Straight through the middle of everything, each paw a different colour. */
  async through(c, y) {
    const cs = [...new Set(this.now.marks.filter(m => m.c).map(m => m.c))], paint = cs.length ? cs : ['pink']; c.img.src = HERE + 'chellar-paws.webp'; let swish = 0;
    const step = (x, py, i) => { const m = { k: 'paw', c: paint[i % paint.length], x: Math.round(x), y: Math.round(py + (i % 2 ? 24 : -20)), a: 3.14 }; this.now.marks.push(m); this.walls = null; tread(this.units(this.cg), m); tread(this.units(this.g), m); paintPaw(this.g, m); this.play('patter'); this.burst(m, m.c, 5); if ((i === 4 || i === 8) && swish < 2) { swish++; const w = { k: 'wipe', w: 84, p: [[Math.round(x + 40), Math.round(py - 40)], [Math.round(x + 10), Math.round(py - 96)], [Math.round(x + 52), Math.round(py - 140)]] }; this.now.marks.push(w); wipe(this.units(this.cg), w); wipe(this.units(this.g), w); this.play('broom'); } };
    for (const p of this.people) { p.img.src = bareArt(p.who, p.who === 'dada' ? 'ears' : 'looking'); p.n.animate?.([{ translate: '0 0' }, { translate: '0 -26px' }, { translate: '0 0' }], { duration: 300 }); } this.say('rg_cat'); await this.walkCat(c, 260, y + 30, 3000, step); if (!this.alive) return; c.img.src = HERE + 'chellar-sit.webp'; this.play('purr'); await this.wait(1900); if (!this.alive) return; for (const p of this.people) p.cheer(); this.play('giggle'); c.img.src = HERE + 'chellar-paws.webp'; await this.walkCat(c, -330, y + 60, 1500, (x, py, i) => step(x, py, i + 9)); this.repaint(); this.save();
  }
  /** Right over the top, clean as anything, and into the powder. */
  async leap(c) {
    const b = this.bowls[5].getBoundingClientRect(), o = this.root.getBoundingClientRect(), side = this.L.tall; c.x = side ? -120 : -200; c.y = 760; this.placeCat(c, false); c.img.src = HERE + 'chellar-reach.webp'; await this.wait(800); if (!this.alive) return; c.img.src = ART + 'gags/chellar-pounce.webp'; this.play('whoosh'); const a = this.page(c), to = { x: b.left - o.left + b.width / 2, y: b.bottom - o.top };
    await this.anim(c.n, [{ translate: '0 0' }, { translate: `${(to.x - a.x) * .5}px ${-this.L.H * .42}px`, rotate: '-8deg', offset: .5, easing: 'ease-in' }, { translate: `${to.x - a.x}px ${to.y - a.y}px`, rotate: '6deg' }], 1100, 'ease-out'); if (!this.alive) return; c.n.getAnimations?.().forEach(x => x.cancel()); const p = this.floorPoint(to.x + o.left, to.y + o.top); c.x = p.x; c.y = p.y; this.placeCat(c, false); this.play('shop_thunk'); this.play('splash'); this.root.classList.remove('is-evening'); this.burst(p, 'blue', 70); this.burst(p, 'white', 30); c.img.src = HERE + 'chellar-sit.webp';
    for (const q of this.people) q.cheer(); this.play('giggle'); await this.wait(2400); if (!this.alive) return; c.img.src = HERE + 'chellar-paws.webp'; await this.walkCat(c, side ? 1300 : 1500, c.y + 10, 1400);
  }
  /** Where he trod, Ba puts the dots back in that one place, and that one petal is hers to mend. */
  mend() {
    const n = this.now, hurt = n.marks.filter(m => m.k === 'paw' || m.k === 'wipe'); if (!hurt.length || n.own || this.dots.length || this.live) return; const near = d => hurt.some(m => m.k === 'paw' ? Math.hypot(m.x - d.x, m.y - d.y) < 46 : m.p.some(q => Math.hypot(q[0] - d.x, q[1] - d.y) < 60)); let best = null;
    for (const ring of this.rings()) for (let k = 0; k < n.fold; k++) { const hit = ringDots(ring, n.fold).filter(d => near(turn(d, k, n.fold))).length; if (hit > (best?.hit || 1)) best = { ring, k, hit }; } if (best) { this.choose('white', true); this.setDots(best.ring, [best.k]); this.say('rg_mend'); }
  }

  // ------------------------------------------------------------------ dots, falling powder, flicker
  tick(now) {
    if (!this.alive) return; this.frame = requestAnimationFrame(t => this.tick(t)); if (document.hidden) return; const g = this.ag, dt = Math.min(40, now - (this.last || now)); this.last = now; const busy = this.bits.length || this.dots.length || this.gap || this.wasBusy; if (busy) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.air.width, this.air.height); this.units(g, 1); }
    for (const d of this.dots) { if (now < d.at) continue; const pop = Math.min(1, (now - d.at) / 180), first = d === this.dots.find(x => !x.on); for (const k of this.only || Array.from({ length: this.now.fold }, (_, i) => i)) { const p = turn(d, k, this.now.fold), front = k === (this.only?.[0] ?? 0); if (d.on) continue; const beat = first && front && !calm() && now-d.at<4000 ? 1 + Math.sin(now / 190) * .22 : 1; g.globalAlpha = front ? 1 : .5; g.fillStyle = first && front ? '#ffe37a' : '#fff8ee'; g.beginPath(); g.arc(p.x, p.y, (front ? 12.5 : 8) * pop * beat, 0, TAU); g.fill(); } } g.globalAlpha = 1;
    if (this.gap && now > this.gap.at) for (const e of this.gap.ends) { g.fillStyle = '#ffe37a'; g.strokeStyle = '#7d3f2f'; g.lineWidth = 4; g.beginPath(); g.arc(e.x, e.y, 15 * (1 + Math.sin(now / 170) * .22), 0, TAU); g.fill(); g.stroke(); }
    this.bits = this.bits.filter(b => now - b.born < b.life); for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; g.globalAlpha = Math.max(0, 1 - (now - b.born) / b.life); g.fillStyle = POWDERS[b.c][0]; g.fillRect(b.x, b.y, b.s, b.s); } g.globalAlpha = 1; this.wasBusy = this.bits.length || this.dots.length || this.gap;
    if (this.dark > .02 && this.lamps.some(l => l.lit) && now - (this.flick || 0) > 95 && !calm()) { this.flick = now; this.drawShade(now); }
  }
  stop() { this.alive = false; cancelAnimationFrame(this.frame); clearInterval(this.idle); for (const t of this.timers) clearTimeout(t); this.observer?.disconnect(); this.offPen?.(); this.pen?.destroy?.(); this.home?.destroy?.(); this.mute?.destroy?.(); sfx.stopScratch?.(); voice.leave(); if (this.now) this.save(); this.root?.remove(); this.host.classList.remove('rg-host'); }
}

let step = null;
export const screen = {
  id: 'rangoli',
  async mount(host, params) { host.classList.add('rg-host'); step = new Step(host, params); await step.start(); },
  unmount() { step?.stop(); step = null; },
  onBack() { if (step?.forBa) void step.toBa(); else void router.go('map', {}, { dir: 'right' }); },
  busy: () => !!step?.live || !!step?.held, breakBusy: () => !!step?.live,
  get _step() { return step; },
};
export default screen;
