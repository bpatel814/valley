// "Draw the Way". Chellar has run off with Bear's blanket, and what she draws is how Bear
// goes after him. The screen: loads the art, owns the canvas, her pen, the crayons and the
// save. What happens is the act's business (gap.js); what holds is way.js's.
import router, { homeButton, muteButton, tapify } from '../../world/router.js';
import settings from '../../state/settings.js';
import session from '../../state/session.js';
import bus from '../../world/bus.js';
import sfx from '../../audio/sfx.js';
import speech, { say } from '../../audio/speech.js';
import { PHRASES } from '../../data/phrases.js';
import { CanvasCare } from '../../world/canvas-care.js';
import { PenInput } from '../../engine/pen.js';
import { attach as attachLook } from '../stroke-look.js';
import { createNightSound } from '../../world/night-sound.js';
import { voyageVoice } from '../../world/voyage-voice.js';
import { THINK } from './scene.js';
import { GapAct } from './gap.js';
import { WallAct } from './wall.js';
import { RainAct } from './rain.js';
import { WindAct } from './wind.js';
import { keepable, saveKite } from './kite.js';
import { bring, sentFor } from '../asks.js';
import { offerOnward } from './onward.js';
import { DarkAct } from './dark.js';
import { CartAct } from './cart.js';
import { DoorAct, DOOR_PICTURES } from './door.js';
import { DenAct, quiltMarks } from './den.js';
import { ChaseAct, CHASE_FILES } from './chase.js';
import { CHASE, INKS, askOf, brokenLadder, chaseOf, cleanLines, comeFor, comeInto, goBack, learned, loadDraw, nextStop, PROBLEMS, planTrip, saveDraw, washedOut } from './save.js';

const A = 'assets/art/final/', el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
const POSES = ['sit', 'crouch', 'leap', 'land', 'wow', 'laugh', 'reach', 'peek', 'hug'];
const ACT = { gap: GapAct, wall: WallAct, rain: RainAct, wind: WindAct, dark: DarkAct, cart: CartAct, door: DoorAct, chase: ChaseAct, den: DenAct };
const BACKDROP = { gap: 'gorge', wall: 'wall', rain: 'rain', wind: 'wind', dark: 'cave', cart: 'road', door: 'porch', chase: 'yard', den: 'den' };
/** Counted out loud as Bear climbs what she made: Gujarati on every other trip once it is recorded. */
const countKey = (n, gujarati) => [gujarati || n >= 10 ? 'gu_count_' : n > 5 ? 'digit_' : 'mkt_count_', 'digit_'].map(k => k + n).find(key => PHRASES[key]);
const bearSounds = { step: 'way_step', spring: 'way_tug', ink_fix: 'way_mend', twinkle: 'tiny_peep' };
const page = lines => (lines || []).map(line => ({ c: line.c, p: line.p.map(([x, y]) => [x / 1000, y / 1000]) }));
const kept = lines => cleanLines((lines || []).map(line => ({ c: line.c, p: line.p.map(([x, y]) => [x * 1000, y * 1000]) })));
const PICTURES = { ...Object.fromEntries(['bear', 'cat'].flatMap(who => POSES.map(pose => [`${who}-${pose}`, `riverlight/${who}-${pose}`]))),
  ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`walk${i}`, `riverlight/walk${i}`])),
  spider: 'hide/squishy_spider_idle', kitty: 'hide/plush_unicorn_kitty_idle', fish: 'riverlight/fish', splash: 'riverlight/splash', bank: 'next/draw/bank', wool: 'next/draw/wool', tuft: 'next/draw/tuft', cap: 'next/draw/cap', pond: 'next/draw/pond', cart: 'next/draw/cart', 'cart-bare': 'next/draw/cart-bare', wheel: 'next/draw/wheel',
  'ba-holding-gift': 'people/ba/holding-gift', ...DOOR_PICTURES, ...Object.fromEntries(['chasing', 'looking', 'kite-cheer'].map(pose => ['veer-' + pose, 'people/veer/' + pose])), blanket: 'next/draw/blanket', 'den-cloth': 'next/draw/den-cloth' };
const CRAYONS = ['red', 'blue', 'green'];
const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!matchMedia?.('(prefers-reduced-motion: reduce)').matches;

let sheet;
function dress() {
  if (sheet?.isConnected) return sheet.ready;
  sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'css/next/draw.css' });
  const link = sheet; sheet.ready = new Promise(done => { link.onload = link.onerror = done; });
  document.head.append(sheet); return sheet.ready;
}
async function picture(file) {
  const img = new Image(); img.src = A + file + '.webp';
  try { await img.decode(); return img; } catch { return null; }
}

class DrawRoom {
  constructor(host) { this.host = host; this.alive = true; this.images = {}; }

  /** `act`: the problem to go to first, when something she just drew asks for it. `from`: somebody
   * sent her for exactly that (Dada's kite), so nothing else opens; what she was doing waits. */
  async start({ act: want = '', from = '' } = {}) {
    // Sky at once, so the room she left never shows through while the paintings arrive.
    this.cover = el('dw-cover'); this.cover.style.cssText = 'position:absolute;inset:0;z-index:5;background:#a9d3ec'; this.host.append(this.cover);
    const save = await loadDraw(), here = comeInto(save, { act: want, from }), first = here.act;
    this.plan = save.plan = here.plan; if (here.fresh) save.now = null; if (here.aside?.length) save.aside = here.aside; if (here.made) save.made = here.made;
    await Promise.all([dress(), this.backdrop(first),
      ...Object.entries(PICTURES).map(async ([key, file]) => { this.images[key] = await picture(file); })]);
    if (!this.alive) return;
    this.save = save;
    const root = this.root = el('dw'); root.dataset.ready = 'false';
    this.back = el('dw-back', 'canvas'); this.stage = el('dw-stage', 'canvas'); this.lookHost = el('dw-look');
    this.stage.setAttribute('aria-label', 'Draw here');
    this.crayons = el('dw-crayons'); this.crayons.setAttribute('role', 'group'); this.crayons.setAttribute('aria-label', 'Choose a crayon');
    this.ink = save.now?.ink || 0;
    CRAYONS.forEach((name, i) => {
      const b = el('dw-crayon', 'button'); b.type = 'button'; b.setAttribute('aria-label', name + ' crayon');
      const img = el('', 'img'); img.src = `${A}riverlight/${name}.webp`; img.alt = ''; img.draggable = false; b.append(img);
      tapify(b, () => { this.ink = i; sfx.play('pop'); this.mark(); }); this.crayons.append(b);
    });
    this.undo = el('dw-undo', 'button'); this.undo.type = 'button'; this.undo.setAttribute('aria-label', 'Take back my last line');
    const arrow = el('', 'img'); arrow.src = A + 'ui/undo.webp'; arrow.alt = ''; arrow.draggable = false; this.undo.append(arrow);
    tapify(this.undo, () => { if (this.act?.undo()) { sfx.play('ink_undo'); this.mark(); } });
    this.moon = el('dw-moon', 'button'); this.moon.type = 'button'; this.moon.hidden = true; this.moon.setAttribute('aria-label', 'Bedtime in the den');
    const moon = el('', 'img'); moon.src = A + 'riverlight/moon.webp'; moon.alt = ''; moon.draggable = false; this.moon.append(moon); tapify(this.moon, () => void this.bedtime());
    // Daddy peeps over the bottom edge while nothing much is going on. Touch him and he is after her.
    this.dad = el('dw-daddy', 'button'); this.dad.type = 'button'; this.dad.setAttribute('aria-label', 'Daddy is going to chase you');
    const eyes = el('', 'img'); eyes.src = A + 'next/stories/pop-eyes.webp'; eyes.alt = ''; eyes.draggable = false; this.dad.append(eyes); tapify(this.dad, () => void this.catchMe());
    this.curtain = el('dw-curtain');
    this.home = homeButton(); this.mute = muteButton();
    root.append(this.back, this.stage, this.lookHost, this.crayons, this.undo, this.dad, this.moon, this.curtain, this.home, this.mute);
    this.host.append(root);
    this.ctx = this.stage.getContext('2d');
    this.look = attachLook(this.lookHost, { toPage: p => { const [x, y] = this.act.L.toPage([p[0] ?? p.x, p[1] ?? p.y]); return { x, y }; }, bus: false, trail: false, surface: 'scene' });
    this.pen = new PenInput(this.stage, {
      allowFinger: !settings.get().penOnly, restingTouch: true, taps: true, whenPaperMoves: 'hold', laidOut: () => [this.W, this.H],
      onStrokeStart: pt => this.down(pt), onStrokeMove: pt => this.move(pt), onStrokeEnd: (_pts, info) => this.up(info),
    });
    this.offs = [bus.on('coach:miss', () => this.act?.miss?.()), bus.on('settings:changed', () => this.pen?.setAllowFinger(!settings.get().penOnly))];
    this.newAct(first, save.now);
    this.resize = new ResizeObserver(() => { if (!this.pen?.drawing) this.arrange(); else this.moved = true; }); this.resize.observe(root);
    this.arrange(); this.act.greet(); this.mark(); root.dataset.ready = 'true'; this.cover?.remove(); this.cover = null;
    this.prior = performance.now(); this.tick = this.tick.bind(this); this.raf = requestAnimationFrame(this.tick);
  }

  /** Both ways of holding it, the one in use first. */
  async backdrop(act) {
    const tall = innerWidth / innerHeight < .92, names = [BACKDROP[act] + (tall ? '-tall' : ''), BACKDROP[act] + (tall ? '' : '-tall')];
    const get = async name => { this.images[name] ||= await picture((act === CHASE ? 'next/fire/' : 'next/draw/') + name); };
    // The chase has its own people. They come in when he does, not with the room.
    if (act === CHASE) await Promise.all(Object.entries({ ...CHASE_FILES, hand: 'ui/hand' }).map(async ([key, file]) => { this.images[key] ||= await picture(file); }));
    await get(names[0]); void get(names[1]).then(() => this.root && this.paintBack?.());
  }

  newAct(id, now = null) {
    // On a later trip the river still has last time's bridge, all but the middle, and the wall
    // her ladder with its middle rungs gone.
    const old = { gap: washedOut, wall: brokenLadder }[id], before = old && !now?.lines?.length && !now?.tries ? old(this.save.kept.filter(k => k.act === id).at(-1)?.lines) : [];
    this.act?.destroy?.(); this.id = id; this.won = false; this.root.dataset.act = id; this.moon.hidden = true;
    this.act = new ACT[id]({
      ctx: this.ctx, images: this.images, calm: calm(), tries: now?.tries || 0, helped: !!now?.helped, old: before.length > 0, level: askOf(this.save, id), known: !!this.save.last?.[id],
      count: n => { const key = countKey(n, this.save.trips % 2 === 1); if (key && this.alive) void say(key).catch(() => {}); },
      made: Object.fromEntries(Object.entries(this.save.made).map(([act, lines]) => [act, page(lines)])),
      ...(id === CHASE ? { chase: chaseOf(this.save.chase), trip: this.plan.length > 1, wonOne: news => this.ran(news), crayon: () => INKS[this.ink] } : {}),
      lines: page(now?.lines?.length ? now.lines : before),
      play: name => { if (this.alive) { try { sfx.play(bearSounds[name] || name); } catch { /* a missing sound never stops play */ } } },
      say: key => { if (this.alive && !this.pen?.drawing && !document.hidden && !settings.get().muted && PHRASES[key]) void say(key, id === 'gap' ? { character: 'bear' } : undefined).catch(() => {}); },
      clue: detail => this.clue(detail), changed: () => { this.mark(); this.keep(); },
      crossed: () => { this.mark(); this.win(this.act); }, done: result => this.arrived(result), board: now?.board || null, openBoard: (word, how) => this.openBoard(word, how), sayWord: word => { if (this.alive && !document.hidden && !settings.get().muted) void speech.word(word)?.catch?.(() => {}); },
      onward: () => { if (this.alive) void this.goOn(this.nextAct, this.save.now?.act === this.nextAct ? this.save.now : null); }, wool: this.save.crossed,
    });
  }

  /** The real word strip on the painted board. It has its own paper, pen, coach and tools. */
  openBoard(word, { box, resume, onLetter, onDone, onChange }) {
    const host = el('dw-board'), put = b => { if (b) Object.assign(host.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' }); }; put(box); this.root.insertBefore(host, this.curtain);
    let strip = null, gone = false;
    void import('../word-strip.js').then(({ WordStrip }) => { if (gone || !this.alive) return; strip = new WordStrip(host, { word, purpose: 'sign', paper: false, resume, onLetter, onDone, onChange }); }).catch(error => { console.error('[draw-room]', error); if (!gone) onDone({ marks: [] }); });
    return { move: put, state: () => strip?.state() ?? resume ?? null, get busy() { return !!strip?.busy; }, leave: () => host.classList.add('is-leaving'), destroy: () => { gone = true; strip?.destroy(); strip = null; host.remove(); } };
  }

  // ------------------------------------------------------------------ her hand
  down(pt) {
    if (!this.act.begin(this.act.L.toGap(pt.x, pt.y), INKS[this.ink])) { this.idle = true; return; }
    speech.cancel();
    this.idle = false; this.root.classList.add('is-drawing'); bus.emit('stroke:start', { screen: 'draw-room' }); sfx.play('ink_touch');
  }
  move(pt) { if (this.idle) return; this.act.extend(this.act.L.toGap(pt.x, pt.y)); sfx.scratch?.(pt.v); }
  up(info) {
    this.root.classList.remove('is-drawing');
    if (this.idle) this.idle = false; else { sfx.stopScratch?.(); this.act.lift(info.discarded, info.cancelled); bus.emit('stroke:end', { screen: 'draw-room' }); this.mark(); }
    if (this.moved) this.arrange();
  }

  /** The missing piece, in the same amber as every other clue in the new Valley. */
  clue(detail) {
    const look = this.look; if (!look || !this.act?.L) return;
    if (!detail) { look.event('clear', {}); return; }
    // An act may give the whole curve still to draw, or only its two ends.
    const [a, b] = detail.gap, far = Math.hypot(b[0] - a[0], b[1] - a[1]), up = Math.min(.1, far * .16);
    const pts = detail.gap.length > 2 ? detail.gap : Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - up * Math.sin(Math.PI * t)]; });
    look.event('guide', { parts: [{ id: 'way', pts }], current: 'way', width: this.act.L.ink });
    look.event('miss', { part: 'way', reason: detail.why === 'short' ? 'short' : 'missing', tries: detail.tries, gap: pts });
    if (detail.level > 1) look.event('help', { part: 'way', level: detail.level, gap: pts });
  }

  mark() {
    if (!this.undo) return;
    this.undo.hidden = !this.act?.lines.length || this.act.over;
    this.root.classList.toggle('is-over', this.id === 'den');
    [...this.crayons.children].forEach((b, i) => { b.classList.toggle('is-picked', i === this.ink); b.setAttribute('aria-pressed', String(i === this.ink)); });
  }

  keep() {
    const act = this.act; if (!act || !this.save) return;
    // Once her line is good, what she drew is already kept and the next problem is waiting.
    if (this.won) return this.saving;
    if (!act.told && !act.old) this.save.now = { act: this.id, lines: kept(act.lines), ink: this.ink, tries: act.tries, helped: act.helped, board: act.board?.() || null };
    this.saving = saveDraw(this.save); return this.saving;
  }

  /** The show is over, and Chellar has gone on ahead. */
  arrived(result) {
    if (!this.alive) return;
    if (this.id === 'den') { this.save.trips += 1; this.save.now = null; this.saving = saveDraw(this.save); this.moon.hidden = false; this.offer(); return; }
    this.win(result);
  }

  /**
   * Her line is good: her part is done, so it counts now, whatever she does next. It goes in the
   * album and along on the trip, whoever asked for a kite has one, and the next problem waits.
   * What follows is only the show. (It used to be kept when the show ended, and a child who
   * went home while Bear was still flying found her kite had never been made.)
   */
  win({ lines = [], tries = 0, helped = false, kite } = {}) {
    if (this.won || !this.save || this.id === 'den') return; this.won = true;
    if (this.id === CHASE) { this.goHome(nextStop({ plan: this.plan, made: this.save.made }, CHASE)); return; } const act = this.act, body = kite || act.kiteBody?.();
    if (body) { void saveKite(body); void bring('kite', { lines: (keepable(body) || []).map(line => ({ c: line.c, p: line.p.map(([x, y]) => [x / 10, y / 10]) })) }, { after: act.told ? 1600 : sentFor('kite') ? 4200 : 12000, still: () => this.alive && this.act === act }); }
    const mine = kept(lines), next = nextStop({ plan: this.plan }, this.id);
    this.save.kept = [...this.save.kept, { act: this.id, lines: mine, tries, helped, at: Date.now() }];
    this.save.made = { ...(this.id === this.plan[0] ? {} : this.save.made), [this.id]: mine };
    this.save.skill = learned(this.save.skill, this.id, { tries, helped }); this.save.last = { ...this.save.last, [this.id]: this.save.trips + 1 };
    this.save.crossed += 1; this.save.now = { act: next, lines: [], ink: this.ink, tries: 0, helped: false };
    this.goHome(next); bus.emit('draw:crossed', { act: this.id, tries, helped });
  }

  /** What somebody asked her for is made, or she has had enough of being chased: the trip she had been on is there again, just as it was. */
  goHome(next) {
    if (this.id === CHASE) this.save.now = { act: next, lines: [], ink: this.ink, tries: 0, helped: false };
    const back = goBack(this.save); if (back) { Object.assign(this.save, { made: back.made, now: back.now, aside: back.aside }); this.plan = this.save.plan = back.plan; }
    this.saving = saveDraw(this.save); this.nextAct = back ? back.act : next;
  }

  /** Something came of a chase: a ball of wool, or a tickle. Both count at once. */
  ran({ won = 0, caught = 0, ball = null, lines = [] }) {
    if (!this.save) return; const was = chaseOf(this.save.chase); this.save.chase = { won: was.won + won, caught: was.caught + caught, balls: ball ? [...was.balls, ball].slice(-9) : was.balls };
    // One of a visit goes in the album, so a long afternoon of running never pushes her other drawings out.
    if (won && lines.length && !this.won) this.save.kept = [...this.save.kept, { act: CHASE, lines: kept(lines), tries: 0, at: Date.now() }];
    this.saving = saveDraw(this.save); if (won) bus.emit('draw:chased', { won: was.won + won });
  }
  /** She touched Daddy's head at the edge of the picture. What she was doing waits for her. */
  async catchMe() {
    if (this.id === CHASE || this.id === 'den' || this.turning || !this.save) return; this.keep(); const { plan, aside } = comeFor(this.save, CHASE); Object.assign(this.save, { plan, aside, made: {}, now: null }); this.plan = plan; sfx.play('laugh_daddy'); await this.goOn(CHASE);
  }

  /** The evening is done. Someone from the trip may ask to be drawn, or there is clean paper. */
  offer() {
    const met = [...(this.save.made.gap ? ['fish'] : []), ...(this.save.made.dark ? ['spider', 'kitty'] : [])];
    this.onward?.destroy(); this.onward = offerOnward(this.root, { from: 'way', met, after: 3200, onGo: async () => { await this.saving; return true; } });
  }

  /** A new trip: which problems, in which order. */
  setOut(want = '') { this.plan = this.save.plan = planTrip(this.save, want); this.save.made = {}; this.save.now = null; }

  /** The next place, after a soft blink. */
  async goOn(id, now = null) {
    this.turning = true; this.root.classList.add('is-turning'); this.clue(null);
    await Promise.all([this.backdrop(id), new Promise(done => setTimeout(done, calm() ? 60 : 420))]);
    if (!this.alive) return;
    if (now?.lines?.length) this.ink = now.ink || 0;
    this.newAct(id, now); this.arrange(); this.act.greet(); this.mark(); this.root.classList.remove('is-turning'); this.turning = false;
  }

  /** The bedtime from the boat trip, with this trip's drawings on the quilt. */
  async bedtime() {
    if (this.night || !this.alive) return; this.onward?.destroy(); this.onward = null;
    this.night = createNightSound(); this.lullaby = voyageVoice(this.root); this.moon.hidden = true; sfx.play('pop');
    try {
      const { openGoodnight } = await import('../../world/goodnight.js'); if (!this.alive) return;
      const made = Object.fromEntries(Object.entries(this.save.made).map(([act, lines]) => [act, page(lines)]));
      this.sleep = openGoodnight(this.root, { trip: { strokes: quiltMarks(made), parent: this.save.trips % 2 ? 'mama' : 'daddy' }, sound: this.night, voice: this.lullaby, calm: calm(), souvenir: 'star', again: () => this.wake() });
      this.root.classList.add('is-asleep'); this.root.append(this.home, this.mute);
    } catch (error) { console.error('[draw-room]', error); this.night?.dispose?.(); this.night = null; this.moon.hidden = false; }
  }
  wake() {
    this.sleep?.(); this.sleep = null; this.night?.dispose?.(); this.night = null; this.root.classList.remove('is-asleep');
    this.root.querySelector('.goodnight')?.remove(); this.setOut(); void this.goOn(this.plan[0]);
  }

  // ------------------------------------------------------------------ the picture
  arrange() {
    const W = this.root.clientWidth, H = this.root.clientHeight; if (!W || !H) return;
    this.moved = false;
    const tall = W / H < .92;
    this.act.layout(W, H); this.W = W; this.H = H;
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3900000 / (W * H)));
    for (const c of [this.back, this.stage]) { c.width = Math.round(W * ratio); c.height = Math.round(H * ratio); }
    this.ratio = ratio; this.root.classList.toggle('is-tall', tall); this.root.classList.toggle('is-left', settings.get().handedness === 'left');
    this.root.style.setProperty('--bank', this.act.L.left + 'px');
    this.paintBack();
    this.look?.resize?.();
  }

  paintBack() { if (!this.alive || !this.act?.L || !this.ratio) return; const g = this.back.getContext('2d'); g.setTransform(this.ratio, 0, 0, this.ratio, 0, 0); this.act.paintBack(g); }

  tick(now) {
    if (!this.alive) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(48, now - this.prior); this.prior = now;
    if (document.hidden || this.sleep || session.isBreakLocked?.()) return;
    this.act.update(dt); this.peep(dt); if (!!this.act.running !== !!this.running) this.root.classList.toggle('is-running', this.running = !!this.act.running);
    (this.care ||= new CanvasCare(this.stage, { back: this.back, repaint: () => this.paintBack() })).check(now, !!this.pen?.drawing);
    const g = this.ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.stage.width, this.stage.height); g.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    this.act.paint();
  }

  /** Only once she knows what this room is, never over her hand, never when somebody sent her for something,
   * and never while a miss is still in front of her. */
  peep(dt) {
    const { act } = this, free = PROBLEMS.includes(this.id) && this.id !== 'door' && this.save.crossed > 0 && this.plan.length > 1 && !this.turning && !act.live && !act.intro && !act.over && !act.tries && !act.lines.length && !act.wantAt && ['ready', 'walk'].includes(act.phase);
    this.idleFor = free ? (this.idleFor || 0) + dt : 0; const up = this.idleFor > THINK; if (up !== this.dadUp) { this.dadUp = up; this.dad.classList.toggle('is-up', up); this.dad.tabIndex = up ? 0 : -1; if (up && !this.peeped) { this.peeped = true; sfx.play('cat_peek'); } }
  }

  busy() { return !!this.pen?.drawing || (this.id === 'door' && !!this.act?.busy); }
  async leave() { if (this.id !== 'den') this.keep(); await this.saving; return true; }
  destroy() {
    this.alive = false; this.onward?.destroy(); cancelAnimationFrame(this.raf); this.resize?.disconnect(); this.pen?.destroy(); sfx.stopScratch?.();
    this.act?.destroy?.(); for (const off of this.offs || []) off();
    this.sleep?.(); this.night?.dispose?.(); this.cover?.remove();
    this.look?.destroy(); this.home?.destroy?.(); this.mute?.destroy?.(); this.root?.remove();
  }
}

let room = null;
export default {
  id: 'draw-room',
  async mount(host, params = {}) { room = new DrawRoom(host); await room.start(params || {}); },
  unmount() { room?.destroy(); room = null; },
  async beforeLeave() { return room ? room.leave() : true; },
  async beforeBreak() { return room ? room.leave() : true; },
  onBack() { void router.go('map', {}, { dir: 'right' }); },
  busy() { return !!room?.busy(); },
  breakBusy() { return !!room?.busy(); },
  get room() { return room; },
};
