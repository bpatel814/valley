// friends.js - somebody to ride on her lines, on the paper in Paint.
//
// ride.js knows how a line is ridden; this puts it on the page. The friends live over her
// picture and never in it: what she keeps, undoes and opens again is exactly what she painted.
//
//   * One friend rolls in when the paper opens, a different one each day.
//   * On clean paper a star hangs, and the hand draws a line to it once: he rides there. Then two
//     stars, then a hill of them (stars.js). She may as well paint a house: then they drift away.
//   * Rolling along a line plays it: high where she went high.
//   * They are quiet while her hand is moving. Nobody speaks.
//   * The Crayon always draws, whoever is standing there. Only a finger picks somebody up:
//     drop him, throw him, or tap him and he jumps. While stars hang a finger on him draws too.
//   * Somebody waits beside the paper. A touch and they jump in, three at the most.
//   * One touch on the basket and everybody is off the paper, until she touches it again.
import sfx, { context, effectsInput } from '../../audio/sfx.js';
import { today } from '../../state/session.js';
import db from '../../state/db.js';
import bus from '../../world/bus.js';
import speech from '../../audio/speech.js';
import { PHRASES } from '../../data/phrases.js';
import { tapify } from '../../world/router.js';
import { STUDIO_COLOR_BY_ID, studioPaperFrame } from '../../data/studio.js';
import { Patience } from '../patience.js';
import { RIDE, spotOn, trackOf } from './ride.js';
import { Riders, el } from './riders.js';
import { WHO, firstToday, nextUp, pictureFor } from './cast.js';
import { ELSEWHERE, REACH, SHAPES, STARS_SAVE, hang, nextLevel, restoredStars, through, wayThrough } from './stars.js';

export const MOST = 3;
const NOTES = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880];     // no two of these ever clash

export class Friends extends Riders {
  /** `room` is the Paint room: canvas, paper, root, the page she is on and the line in her hand. */
  constructor(room, { crew = null, calm = () => false } = {}) {
    super(room.paper); this.room = room; this.isCalm = calm; this.seen = new Map(); this.key = ''; this.heard = 0; this.touched = new Map();
    this.crew = crew || { on: [firstToday(today())], in: [], wait: null };
    this.wait = el('button', 'paint-wait tap'); this.wait.type = 'button'; this.face = new Image(); this.face.alt = ''; this.face.draggable = false; this.wait.append(this.face);
    tapify(this.wait, () => { room._releaseRestingInput(); if (!room._inputBlocked()) this.invite(); }); room.root.append(this.wait);
    this.basket = el('button', 'paint-basket tap'); this.basket.type = 'button'; this.nest = el('span', 'paint-nest'); const weave = cls => Object.assign(new Image(), { src: 'assets/art/final/hide/hiding-basket-v1.webp', alt: '', draggable: false, className: cls }); this.basket.append(weave('paint-weave'), this.nest, weave('paint-weave is-front'));
    tapify(this.basket, () => { room._releaseRestingInput(); if (room._inputBlocked()) return; if (this.rides.riders.length) this.allIn(); else this.allOut(); }); room.root.append(this.basket);
    this.down = event => this.pickUp(event); room.paper.addEventListener('pointerdown', this.down, true);
    this.timers = new Set(); this.help = new Patience(6000, 8000); this.sky = null; this.told = {}; this.warm = false; this.level = 0; this.done = 0; this.mine = [];
    this.look(); this.crew.on.slice(0, MOST).forEach((id, i) => this.rollIn(id, i)); this.queue();
    this.clean = this.empty() && this.starry(); this.leads = this.clean; if (this.leads) { this.first(true); this.later(1700, () => this.hangStars()); this.later(45000, () => this.first(false)); }
    this.watch = setInterval(() => this.wait_(500), 500);
    // Only lines to stars on it since last time: that is still paper for stars, and no picture of hers.
    void db.get('kv', STARS_SAVE).then(row => { this.kept ||= restoredStars(row); const page = room._document, ids = new Set(page.strokes.map(s => s.id)); this.mine = [...this.kept.lines.filter(id => ids.has(id)), ...this.mine]; if (this.alive && !this.clean && !page.stamps.length && page.strokes.every(s => this.mine.includes(s.id)) && this.starry()) this.later(3600, () => this.hangStars()); }, () => {});
  }

  // ---- who is here
  rollIn(id, i = 0) {
    const { rides } = this, k = rides.k, r = rides.add(id, -50 * k, 0); this.body(r);
    if (rides.calm) { r.x = (120 + i * 90) * k; r.y = rides.box[3] - RIDE.tall * k; }
    else Object.assign(r, { mode: 'line', track: rides.floor, s: 4, side: 1, v: (430 - i * 95) * k }); this.wake(); return r;
  }
  /** One touch: everybody into the basket, and the paper is only paper. */
  allIn() { this.letGo(); this.clearSky(); this.crew.in = this.rides.riders.map(r => r.who); for (const r of [...this.rides.riders]) this.away(r); this.sound('whoosh'); this.queue(); }
  allOut() { const ids = this.crew.in.splice(0); if (!ids.length) { this.invite(); return; } ids.forEach(id => this.invite(id)); if (this.empty()) this.later(1500, () => this.hangStars()); }
  /** She touched whoever is waiting: up over the edge of the paper and in. */
  invite(id = this.crew.wait) {
    if (!id || !this.alive) return; const { rides } = this, k = rides.k;
    if (rides.riders.length >= MOST) this.away(rides.riders[0]);
    const r = rides.add(id, rides.box[2] - 40 * k, rides.box[3] - RIDE.tall * k, { vx: -(300 + (this.jumps = ((this.jumps ?? 1) + 1) % 3) * 170) * k, vy: -860 * k }); r.spin = -6.6; this.body(r); this.sound(WHO[id].voice); this.crew.in = []; this.queue(id); this.wake();
  }
  queue(after = this.crew.wait || this.crew.on.at(-1)) {
    this.crew.on = this.rides.riders.map(r => r.who); if (!this.crew.wait || this.crew.on.includes(this.crew.wait)) this.crew.wait = nextUp(this.crew.on, after);
    const inside = this.rides.riders.length ? [] : this.crew.in; this.basket.classList.toggle('is-full', !!inside.length); this.basket.setAttribute('aria-label', inside.length ? 'Everybody out of the basket' : 'Everybody into the basket'); this.basket.hidden = !inside.length && !this.rides.riders.length;
    this.nest.replaceChildren(...inside.map(id => Object.assign(new Image(), { src: pictureFor(id, 'sit'), alt: '', draggable: false })));
    // Nobody asks for a turn while she wants the paper to herself.
    const id = this.crew.wait; this.wait.hidden = !id || !!inside.length; if (!id) return; this.wait.setAttribute('aria-label', WHO[id].name + ' wants a turn'); const src = pictureFor(id, 'wait'); if (!this.face.src.endsWith(src)) { this.face.src = src; this.wait.classList.remove('is-new'); void this.wait.offsetWidth; this.wait.classList.add('is-new'); }
  }

  // ---- her page
  points(stroke) { const { x, y, width, height } = this.frameBox; return stroke.points.map(p => [x + p.x * width, y + p.y * height]); }
  track(id, stroke) { return trackOf(id, this.points(stroke), { width: stroke.width * Math.min(this.frameBox.width, this.frameBox.height), kind: stroke.brush, k: this.rides.k }); }
  /** The page changed in some way: a line kept or taken back, another picture, the iPad turned. */
  look() {
    if (!this.alive) return; const { room, rides } = this, page = room._document, rect = room.canvas.getBoundingClientRect(); if (!rect.width || !rect.height) return;
    const f = studioPaperFrame(page.aspect, rect.width, rect.height), key = [f.x, f.y, f.width, f.height, rect.width, rect.height].map(Math.round).join('|'); rides.calm = this.isCalm();
    if (key !== this.key) {
      const was = rides.box, had = !!this.key; this.key = key; this.frameBox = f; const box = [0, 0, rect.width, rect.height];     // the paper she sees, which can be more than the picture on it
      this.size(box, Math.max(.6, Math.min(1.3, Math.min(f.width, f.height) / 804))); this.seen.clear();
      if (had && this.sky) for (const s of this.sky.stars) { s.x *= box[2] / was[2]; s.y *= box[3] / was[3]; this.place(s); }
      if (had) for (const r of rides.riders) { r.x *= box[2] / was[2]; r.y *= box[3] / was[3]; if (r.track?.id === 'floor') r.track = rides.floor; if (r.mode === 'line') rides.fall(r); }
    }
    const ids = new Set(); for (const stroke of page.strokes) { ids.add(stroke.id); if (this.seen.get(stroke.id) !== stroke.points.length) { this.seen.set(stroke.id, stroke.points.length); rides.set(this.track(stroke.id, stroke)); } }
    for (const id of this.seen.keys()) if (!ids.has(id)) this.seen.delete(id);
    rides.only(ids); const size = Math.min(f.width, f.height); rides.stamps = page.stamps.map(stamp => ({ id: stamp.id, stamp, x: f.x + stamp.x * f.width, y: f.y + stamp.y * f.height, r: stamp.size * size * .34 })); this.wake();
    // Clean paper again, by keeping a picture or taking it all back: there is room for a star.
    if (this.empty()) this.painting = false;
    else if (page.stamps.length && !this.painting) this.freePaint();
    const clean = this.empty() && this.starry(); if (clean && this.clean === false && !this.sky) this.later(1500, () => this.hangStars()); this.clean = clean;
  }

  // ---- her hand
  /** A line begins. If the Crayon is down, whatever was holding somebody was the side of her hand. */
  begin() { if (this.held && this.room.pen?.activeType === 'pen') this.letGo(true); this.look(); this.points_ = 0; this.hush(); this.help?.touch(); if (this.sky) { this.sky.hit = false; this.sky.awake = true; } this.wake(); }
  /** She lifted. `kept` is the line as it went on the page, or null. */
  end(kept) { if (kept) this.seen.set(kept.id, kept.points.length); const track = kept ? this.track(kept.id, kept) : null; this.rides.lift(track); this.drew(track, kept?.id); this.wake(); }
  /** A finger on somebody picks him up. The Crayon goes straight past this and draws. */
  pickUp(event) {
    const { room } = this; this.tapOn = null; if (event.pointerType === 'pen' || event.button > 0 || event.target !== room.canvas || this.held || room._inputBlocked() || room.pen?.drawing) return;
    const spot = e => { const box = room.canvas.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; }, [x, y] = spot(event), r = this.rides.under(x, y); if (!r) return;
    // While stars hang, a line may begin at him, where the hand began it. Only a tap is for him then.
    if (this.sky && !this.sky.won) { this.tapOn = r; return; }
    event.stopPropagation(); event.preventDefault();
    const h = this.held = { r, id: event.pointerId, from: [x, y], off: [r.x + r.ox - x, r.y + r.oy - y], far: 0, trail: [[x, y, performance.now()]], out: false };
    const move = e => { if (e.pointerId === h.id) this.carry(...spot(e)); }, up = e => { if (e.pointerId === h.id) this.letGo(e.type !== 'pointerup'); }, all = [['pointermove', move], ['pointerup', up], ['pointercancel', up], ['blur', () => this.letGo(true)]];
    for (const [type, fn] of all) window.addEventListener(type, fn); h.stop = () => { for (const [type, fn] of all) window.removeEventListener(type, fn); };
    this.rides.grab(r); r.ox = r.oy = 0; r.x = x + h.off[0]; r.y = y + h.off[1]; this.wake();
  }
  /** Her finger was on him and went nowhere: no dot, he jumps. */
  tapped(travel) { const r = this.tapOn; this.tapOn = null; if (!r || travel >= 12) return false; if (this.sky) this.sky.awake = true; if (this.rides.calm) this.rides.toss(r); else this.rides.poke(r); queueMicrotask(() => this.sound(WHO[r.who].voice)); return true; }
  carry(x, y) {
    const h = this.held; h.far = Math.max(h.far, Math.hypot(x - h.from[0], y - h.from[1])); const now = performance.now(); h.trail.push([x, y, now]); while (h.trail.length > 2 && now - h.trail[0][2] > 90) h.trail.shift();
    const [ax, , at] = h.trail[0]; h.r.sway = (x - ax) / Math.max(16, now - at) * -.5; this.rides.carry(h.r, x + h.off[0], y + h.off[1]);
    const box = this.room.canvas.getBoundingClientRect(); h.out = x < 0 || y < 0 || x > box.width || y > box.height; this.bodies.get(h.r)?.node.classList.toggle('is-going', h.out);
  }
  letGo(taken = false) {
    const h = this.held; if (!h) return; this.held = null; h.stop(); const { r } = h; r.sway = 0;
    if (h.out && !taken) { this.away(r); if (!this.rides.riders.length) this.crew.in = [r.who]; this.queue(); this.sound('whoosh'); return; }
    this.bodies.get(r)?.node.classList.remove('is-going');
    if (h.far < 12 && !taken) { if (this.rides.calm) this.rides.toss(r); else this.rides.poke(r); this.sound(WHO[r.who].voice); if (!this.sky) { this.painting = false; this.later(1100, () => this.hangStars()); } }
    else { const [ax, ay, at] = h.trail[0], [bx, by, bt] = h.trail.at(-1), ms = taken || performance.now() - bt > 80 ? Infinity : Math.max(16, bt - at); this.rides.toss(r, (bx - ax) / ms * 1000, (by - ay) / ms * 1000); }
    this.wake();
  }

  // ---- what they do about it
  before() { const live = this.room._liveStroke; if (live && live.points.length !== this.points_) { this.points_ = live.points.length; const track = this.track('live', live); this.rides.draw(track); this.light(track); } }
  after(t) { this.meet(t); this.play(t); this.gather(t); }
  /** Rolling along a line of hers plays it, high where she went high. */
  play(t) {
    const { rides } = this, k = rides.k, [, top, , low] = rides.box;
    for (const r of rides.riders) {
      if (r.mode !== 'line' || r.track?.id === 'floor' || r.track?.id === 'live' || Math.abs(r.v) < 90 * k) { r.sang = r.s; continue; }
      if (Math.abs(r.s - (r.sang ?? -999)) > 62 * k && t - (r.sung || 0) > 105) { r.sang = r.s; r.sung = t; this.note(1 - Math.max(0, Math.min(1, (r.y - top) / (low - top))), .45); }
    }
  }
  tell(news, t) {
    super.tell(news);
    const body = this.bodies.get(news.rider);
    if (news.what === 'land' && news.flew > .22 && news.force > 240) this.sound('place');
    else if (news.what === 'boing' && news.force > 180) this.sound('boing');
    else if (news.what === 'bump') this.sound('pop');
    else if (news.what === 'dot') this.note(news.high);
    else if (news.what === 'stamp') this.answer(news.dot.stamp, t);
    else if (news.what === 'rest' && news.turned > 9 && body) { body.till = t + 1700; this.sound(WHO[news.who].voice); }
  }
  /** Whoever rolls into one of her stamps gets an answer from it. */
  meet(t) {
    const { room, rides } = this; if (!room._document.stamps.length || room.pen?.drawing) return; const f = this.frameBox, size = Math.min(f.width, f.height);
    for (const r of rides.riders) if (r.still < .1 && (r.mode === 'line' || r.mode === 'air')) for (const stamp of room._document.stamps) {
      const key = r.who + stamp.id, near = Math.hypot(f.x + stamp.x * f.width - r.x, f.y + stamp.y * f.height - r.y) < stamp.size * size * .36 + 14 * rides.k, was = this.touched.get(key);
      if (near && !was) { this.touched.set(key, t); this.answer(stamp, t); } else if (!near && was && t - was > 500) this.touched.delete(key);
    }
  }
  answer(stamp, t) { if (this.room.pen?.drawing || t - (this.bumped || 0) < 420) return; this.bumped = t; this.room._animateStamp(stamp, 'wiggle'); }
  /** One small sound at a time, and none while she is drawing. */
  sound(name) { const now = performance.now(); if (this.room.pen?.drawing || now - this.heard < 170) return; this.heard = now; sfx.play(name); }
  note(high, loud = 1, hers = false) {
    const now = performance.now(); if ((!hers && this.room.pen?.drawing) || sfx.isMuted() || now - this.heard < 60) return; this.heard = now;
    try { const c = context(), out = effectsInput(); if (!c || !out || c.state !== 'running') return; const f = NOTES[Math.round(high * (NOTES.length - 1))], at = c.currentTime + .005; for (const [ratio, peak, long] of [[1, .16, .7], [3.93, .035, .16]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * ratio; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak * loud, at + .006); g.gain.exponentialRampToValueAtTime(.0008, at + long); o.connect(g).connect(out); o.start(at); o.stop(at + long + .05); } } catch { /* a note is only a note */ }
  }

  // ---- stars to ride to
  empty() { const page = this.room._document; return !page.strokes.length && !page.stamps.length; }
  /** Paper a star can hang over: hers to draw on, with somebody there to ride. */
  starry() { const { room } = this; return !this.painting && room._mode !== 'stamp' && room._document.paper !== 'winter-tree' && this.crew.on.length > 0; }
  /** Until he has been to the stars twice there is only the paper, her crayons, him and them. Then the rest comes. */
  first(on) { this.room.root?.classList?.toggle?.('is-first', on); }
  later(ms, fn) { const id = setTimeout(() => { this.timers.delete(id); if (this.alive) fn(); }, ms); (this.timers ||= new Set()).add(id); }
  hangStars() {
    if (this.sky || !this.alive || !this.starry() || !this.rides.riders.length) { if (!this.sky) { this.leads = false; this.first(false); } return; }
    if (this.room._inputBlocked() || this.room.pen?.drawing || this.held) { this.later(900, () => this.hangStars()); return; }
    // The first one every time is one star. Then on from where she was.
    const { rides } = this, level = this.warm ? this.level : 0, r = rides.riders.reduce((a, b) => (b.y > a.y ? b : a)), set = hang(level, { box: rides.box, k: rides.k, from: [r.x, r.y], tracks: [...rides.tracks.values()], avoid: rides.riders.map(q => [q.x, q.y]), last: this.last }); this.last = set.id; this.leads = true;
    this.sky = { ...set, level, lines: 0, elsewhere: 0, hit: false, stars: set.stars.map(([x, y], i) => { const node = el('span', 'paint-star'), art = new Image(); art.src = 'assets/art/final/riverlight/star.webp'; art.alt = ''; node.style.setProperty('--i', i); node.append(art); this.layer.prepend(node); const s = { x, y, node, lit: false, got: false }; this.place(s); return s; }) };
    this.sound('twinkle'); this.help.key = null; this.tell_(level === 0 ? 'paint_star' : 'paint_' + set.shape);
    if (!this.warm) { const first = () => { if (this.sky?.id !== set.id || this.sky.lines || this.room.pen?.drawing) return; if (rides.busy) this.later(500, first); else this.show_(); }; this.later(900, first); }
  }
  place(s) { s.node.style.transform = `translate3d(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px,0)`; }
  /** Her line goes through one: it lights up under her hand, a note higher than the last. */
  light(track) {
    const { sky } = this; if (!sky || !track) return; const at = sky.stars.map(s => [s.x, s.y]);
    for (const i of through(track, at, this.rides.k)) { const s = sky.stars[i]; sky.hit = true; if (s.lit) continue; s.lit = true; s.node.classList.add('is-lit'); this.note(sky.stars.filter(q => q.lit).length / 10, .7, true); }
  }
  // A ride can become the first part of a picture. Release the claim on its ink
  // before the victory timer fires. Clearing or saving the paper invites stars back.
  freePaint() {
    this.painting = true;
    this.clearSky();
    if (this.mine.length) { this.mine.length = 0; this.keep(); }
  }
  drew(track, id = null) {
    const { sky } = this;
    if (!track || this.painting) return;
    if (!sky || sky.won) { this.freePaint(); return; }
    this.light(track);
    const { xs, ys, length } = track;
    const loop = xs && length > 100 * this.rides.k &&
      Math.hypot(xs[0] - xs.at(-1), ys[0] - ys.at(-1)) < Math.min(length * .15, 40 * this.rides.k);
    if ((!sky.hit && this.mine.length) || (loop && sky.stars.length === 1)) {
      this.freePaint(); return;
    }
    if (sky.hit) { sky.lines++; sky.elsewhere = 0; sky.track = track; if (id) this.mine.push(id); } else if (++sky.elsewhere >= ELSEWHERE + (sky.lines ? 1 : 0)) { this.freePaint(); return; }
    if (this.rides.calm) for (const s of sky.stars) if (s.lit) this.take(s, this.rides.riders[0]);
  }
  /** Whoever comes by one has it, however he got there: along her line, off the end of it, or because
   * she tapped him. Not by still rolling from before: it is her line that gets them. */
  gather(t) {
    const { sky, rides } = this; if (!sky || sky.won || !sky.awake) return; const k = rides.k, foot = RIDE.tall * k / 2;
    for (const r of rides.riders) for (const s of sky.stars) if (!s.got && Math.min(Math.hypot(r.x - s.x, r.y - s.y), Math.hypot(r.x - Math.sin(r.rot) * foot - s.x, r.y + Math.cos(r.rot) * foot - s.y)) < REACH * k) this.take(s, r);
    // Her line went through it and he did not get that far: it comes to him.
    if (!this.room.pen?.drawing && !rides.busy) for (const s of sky.stars) if (s.lit && !s.got) { this.take(s, rides.riders[0]); break; }
    if (sky.stars.every(s => s.got) && !this.room.pen?.drawing && !this.room._liveStroke) { sky.won = true; this.later(500, () => { if (this.sky === sky) this.won(); }); }
  }
  take(s, r) {
    const { sky } = this, n = sky.stars.filter(q => q.got).length; if (s.got) return; s.got = true; s.node.classList.add('is-got'); setTimeout(() => s.node.remove(), 420); this.note((n + 2) / 10, 1, true); const body = this.bodies.get(r); if (!body) return;
    body.crown ||= body.node.appendChild(el('span', 'paint-crown')); const star = new Image(); star.src = 'assets/art/final/riverlight/star.webp'; star.alt = ''; body.crown.append(star); const all = [...body.crown.children]; all.forEach((c, i) => c.style.setProperty('--at', (i - (all.length - 1) / 2).toFixed(1))); body.till = Math.max(body.till, 0); this.wake();
  }
  /** All of them. One line for the whole shape and the next one is bigger. */
  won() {
    const { sky, rides } = this; if (!sky) return; const n = sky.stars.length, one = sky.lines === 1 && !!sky.track && !sky.track.dot; this.sky = null; if (++this.done > 1) this.first(false);
    for (const r of rides.riders) { const crown = this.bodies.get(r)?.crown; if (crown) { crown.classList.add('is-off'); this.bodies.get(r).crown = null; setTimeout(() => crown.remove(), 900); } if (!rides.calm && r.mode === 'line') rides.poke(r); }
    if (one && n > 1) this.glitter(sky.track); this.sound('magic_tada'); const claimed = this.mine.slice(); this.later(2100, () => this.tidy(claimed));
    const before = this.warm ? this.level : null; this.level = before === null ? Math.max(1, (this.kept?.level || 0) - 1) : nextLevel(sky.level, one ? 1 : Math.max(2, sky.lines)); this.warm = true;
    const was = restoredStars(this.kept), day = today(), log = was.log.day === day ? was.log : { rides: 0, best: 0 }; this.kept = { ...was, level: Math.max(was.level, this.level), shapes: was.shapes + 1, log: { day, rides: log.rides + 1, best: one ? Math.max(log.best, n) : log.best } }; this.keep(); bus.emit('paint:stars', { n, one });
    void Promise.resolve(this.say_('mkt_count_' + n)).then(() => { if (this.alive && one && n > 1) this.tell_('paint_one'); });
    // Now and then whoever waits beside the paper cannot wait any more.
    if ((this.done === 2 || this.done === 5) && rides.riders.length < MOST) this.later(900, () => { if (!this.wait.hidden && !this.held) this.invite(); });
    this.later(3500, () => this.hangStars()); this.wake();
  }
  keep() { this.kept = { ...restoredStars(this.kept), lines: this.mine.slice(-4) }; void db.put('kv', STARS_SAVE, this.kept).catch(() => {}); }
  /** The ride is over and the line she made for it goes up as stars, so the paper is clean for the next
   * one and never a tangle. What she painted by herself is never touched. */
  tidy(claimed) {
    if (this.painting || !claimed.length || !claimed.every(id => this.mine.includes(id))) return;
    const { room, rides } = this; if (room.pen?.drawing || room._inputBlocked()) { this.later(700, () => this.tidy(claimed)); return; }
    if (room._document.stamps.length || room._document.strokes.some(s => !claimed.includes(s.id))) {
      this.freePaint(); return;
    }
    this.mine = this.mine.filter(id => !claimed.includes(id));
    for (const id of claimed) { const track = rides.tracks.get(id); if (track && !track.dot) this.glitter(track, true); room._letLineGo?.(id); } this.keep();
  }
  /** Her whole line shines once, from where it begins to where it ends. */
  glitter(track, away = false) {
    const n = Math.max(1, Math.min(26, Math.round(track.length / (46 * this.rides.k)))); for (let i = 0; i <= n; i++) { const [x, y] = spotOn(track, track.length * i / n), dot = el('span', away ? 'paint-glint is-up' : 'paint-glint'); dot.style.left = x + 'px'; dot.style.top = y + 'px'; dot.style.animationDelay = i * (away ? 14 : 34) + 'ms'; this.layer.append(dot); setTimeout(() => dot.remove(), 1500 + i * 34); }
  }
  /** She is painting something of her own, or nobody is here to ride. */
  clearSky() { const { sky } = this; this.hush(); this.sky = null; this.leads = false; this.first(false); if (!sky) return; for (const s of sky.stars) if (!s.got) { s.node.classList.add('is-away'); setTimeout(() => s.node.remove(), 700); } for (const body of this.bodies.values()) { body.crown?.remove(); body.crown = null; } }
  /** The clock for help. It only runs while nothing is happening (patience.js). */
  wait_(ms) {
    if (!this.alive) return; const { room, sky } = this; if (sky && !this.starry()) { this.clearSky(); return; } if (!sky || sky.won) return;
    const left = sky.stars.filter(s => !s.lit).length; if (!this.help.tick(ms, sky.id + left, !!room.pen?.drawing || this.rides.busy || !!this.hand || room._inputBlocked() || document.hidden)) return;
    if (this.help.shown === 1) { for (const s of sky.stars) { s.node.classList.remove('is-asking'); void s.node.offsetWidth; s.node.classList.add('is-asking'); } const r = this.rides.riders[0]; if (r && !this.rides.calm) { this.rides.poke(r); this.wake(); } } else this.show_();
  }
  /** The hand draws it, in dots: from him, through every star that is left. */
  show_() {
    const { sky, rides } = this; if (!sky || !rides.riders.length) return; this.hush(); const left = sky.stars.filter(s => !s.lit).map(s => [s.x, s.y]); if (!left.length) return; const k = rides.k, r = rides.riders.reduce((a, b) => (Math.hypot(b.x - left[0][0], b.y - left[0][1]) < Math.hypot(a.x - left[0][0], a.y - left[0][1]) ? b : a)), side = left[0][0] < r.x ? -1 : 1;
    const way = wayThrough([r.x + side * 46 * k, r.y + RIDE.tall * k * .3], left, k), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path'), hand = new Image(); svg.classList.add('paint-way'); path.setAttribute('stroke', STUDIO_COLOR_BY_ID[this.room._color]?.value || '#f2799b'); path.setAttribute('stroke-width', 11 * k); path.setAttribute('stroke-dasharray', `0 ${22 * k}`); svg.append(path); hand.src = 'assets/art/final/ui/hand.webp'; hand.alt = ''; hand.className = 'paint-hand'; this.layer.append(svg, hand);
    const h = this.hand = { svg, hand, stop: false }, ms = rides.calm ? 1 : Math.max(1100, Math.min(4200, way.length * 9 * 1.7)); let from = 0; const at = way.map(p => p.map(v => v.toFixed(1)).join(' '));
    const step = t => { if (h.stop) return; from ||= t; const n = Math.max(1, Math.round((way.length - 1) * Math.min(1, (t - from) / ms))); path.setAttribute('d', 'M' + at.slice(0, n + 1).join('L')); hand.style.transform = `translate3d(${way[n][0].toFixed(1)}px,${way[n][1].toFixed(1)}px,0)`; if (t - from < ms + 700) requestAnimationFrame(step); else this.hush(); }; requestAnimationFrame(step);
  }
  hush() { const h = this.hand; if (!h) return; this.hand = null; h.stop = true; for (const one of [h.svg, h.hand]) { one.classList.add('is-gone'); setTimeout(() => one.remove(), 260); } }
  /** What to do now: twice at the most, and never over her hand. */
  tell_(key) { if (this.room.pen?.drawing || (this.told[key] || 0) >= 2) return; this.told[key] = (this.told[key] || 0) + 1; void this.say_(key); }
  say_(key) { return Object.hasOwn(PHRASES, key) ? speech.say(key) : Promise.resolve(); }

  destroy() { clearInterval(this.watch); for (const id of this.timers) clearTimeout(id); this.hush(); this.held?.stop(); this.held = null; this.room.paper?.removeEventListener('pointerdown', this.down, true); this.basket.remove(); this.wait.remove(); this.crew.on = this.rides.riders.map(r => r.who); super.destroy(); return this.crew; }
}
