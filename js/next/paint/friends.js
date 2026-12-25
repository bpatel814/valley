// friends.js - somebody to ride on her lines, on the paper in Paint.
//
// ride.js knows how a line is ridden; this puts it on the page. The friends live over her
// picture and never in it: what she keeps, undoes and opens again is exactly what she painted.
//
//   * One friend rolls in when the paper opens, a different one each day.
//   * They are quiet while her hand is moving. Nobody speaks.
//   * The Crayon always draws, whoever is standing there. Only a finger picks somebody up:
//     drop him, throw him, or tap him and he jumps.
//   * Somebody waits beside the paper. A touch and they jump in, three at the most.
//   * One touch on the basket and everybody is off the paper, until she touches it again.
import sfx, { context, effectsInput } from '../../audio/sfx.js';
import { today } from '../../state/session.js';
import { tapify } from '../../world/router.js';
import { studioPaperFrame } from '../../data/studio.js';
import { RIDE, trackOf } from './ride.js';
import { Riders, el } from './riders.js';
import { WHO, firstToday, nextUp, pictureFor } from './cast.js';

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
    this.look(); this.crew.on.slice(0, MOST).forEach((id, i) => this.rollIn(id, i)); this.queue();
  }

  // ---- who is here
  rollIn(id, i = 0) {
    const { rides } = this, k = rides.k, r = rides.add(id, -50 * k, 0); this.body(r);
    if (rides.calm) { r.x = (120 + i * 90) * k; r.y = rides.box[3] - RIDE.tall * k; }
    else Object.assign(r, { mode: 'line', track: rides.floor, s: 4, side: 1, v: (430 - i * 95) * k }); this.wake(); return r;
  }
  /** One touch: everybody into the basket, and the paper is only paper. */
  allIn() { this.letGo(); this.crew.in = this.rides.riders.map(r => r.who); for (const r of [...this.rides.riders]) this.away(r); this.sound('whoosh'); this.queue(); }
  allOut() { const ids = this.crew.in.splice(0); if (!ids.length) { this.invite(); return; } ids.forEach(id => this.invite(id)); }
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
      if (had) for (const r of rides.riders) { r.x *= box[2] / was[2]; r.y *= box[3] / was[3]; if (r.track?.id === 'floor') r.track = rides.floor; if (r.mode === 'line') rides.fall(r); }
    }
    const ids = new Set(); for (const stroke of page.strokes) { ids.add(stroke.id); if (this.seen.get(stroke.id) !== stroke.points.length) { this.seen.set(stroke.id, stroke.points.length); rides.set(this.track(stroke.id, stroke)); } }
    for (const id of this.seen.keys()) if (!ids.has(id)) this.seen.delete(id);
    rides.only(ids); const size = Math.min(f.width, f.height); rides.stamps = page.stamps.map(stamp => ({ id: stamp.id, stamp, x: f.x + stamp.x * f.width, y: f.y + stamp.y * f.height, r: stamp.size * size * .34 })); this.wake();
  }

  // ---- her hand
  /** A line begins. If the Crayon is down, whatever was holding somebody was the side of her hand. */
  begin() { if (this.held && this.room.pen?.activeType === 'pen') this.letGo(true); this.look(); this.points_ = 0; this.wake(); }
  /** She lifted. `kept` is the line as it went on the page, or null. */
  end(kept) { if (kept) this.seen.set(kept.id, kept.points.length); this.rides.lift(kept ? this.track(kept.id, kept) : null); this.wake(); }
  /** A finger on somebody picks him up. The Crayon goes straight past this and draws. */
  pickUp(event) {
    const { room } = this; if (event.pointerType === 'pen' || event.button > 0 || event.target !== room.canvas || this.held || room._inputBlocked() || room.pen?.drawing) return;
    const spot = e => { const box = room.canvas.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; }, [x, y] = spot(event), r = this.rides.under(x, y); if (!r) return;
    event.stopPropagation(); event.preventDefault();
    const h = this.held = { r, id: event.pointerId, from: [x, y], off: [r.x + r.ox - x, r.y + r.oy - y], far: 0, trail: [[x, y, performance.now()]], out: false };
    const move = e => { if (e.pointerId === h.id) this.carry(...spot(e)); }, up = e => { if (e.pointerId === h.id) this.letGo(e.type !== 'pointerup'); }, all = [['pointermove', move], ['pointerup', up], ['pointercancel', up], ['blur', () => this.letGo(true)]];
    for (const [type, fn] of all) window.addEventListener(type, fn); h.stop = () => { for (const [type, fn] of all) window.removeEventListener(type, fn); };
    this.rides.grab(r); r.ox = r.oy = 0; r.x = x + h.off[0]; r.y = y + h.off[1]; this.wake();
  }
  carry(x, y) {
    const h = this.held; h.far = Math.max(h.far, Math.hypot(x - h.from[0], y - h.from[1])); const now = performance.now(); h.trail.push([x, y, now]); while (h.trail.length > 2 && now - h.trail[0][2] > 90) h.trail.shift();
    const [ax, , at] = h.trail[0]; h.r.sway = (x - ax) / Math.max(16, now - at) * -.5; this.rides.carry(h.r, x + h.off[0], y + h.off[1]);
    const box = this.room.canvas.getBoundingClientRect(); h.out = x < 0 || y < 0 || x > box.width || y > box.height; this.bodies.get(h.r)?.node.classList.toggle('is-going', h.out);
  }
  letGo(taken = false) {
    const h = this.held; if (!h) return; this.held = null; h.stop(); const { r } = h; r.sway = 0;
    if (h.out && !taken) { this.away(r); if (!this.rides.riders.length) this.crew.in = [r.who]; this.queue(); this.sound('whoosh'); return; }
    this.bodies.get(r)?.node.classList.remove('is-going');
    if (h.far < 12 && !taken) { if (this.rides.calm) this.rides.toss(r); else this.rides.poke(r); this.sound(WHO[r.who].voice); }
    else { const [ax, ay, at] = h.trail[0], [bx, by, bt] = h.trail.at(-1), ms = taken || performance.now() - bt > 80 ? Infinity : Math.max(16, bt - at); this.rides.toss(r, (bx - ax) / ms * 1000, (by - ay) / ms * 1000); }
    this.wake();
  }

  // ---- what they do about it
  before() { const live = this.room._liveStroke; if (live && live.points.length !== this.points_) { this.points_ = live.points.length; this.rides.draw(this.track('live', live)); } }
  after(t) { this.meet(t); }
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
  note(high) {
    const now = performance.now(); if (this.room.pen?.drawing || sfx.isMuted() || now - this.heard < 60) return; this.heard = now;
    try { const c = context(), out = effectsInput(); if (!c || !out || c.state !== 'running') return; const f = NOTES[Math.round(high * (NOTES.length - 1))], at = c.currentTime + .005; for (const [ratio, peak, long] of [[1, .16, .7], [3.93, .035, .16]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * ratio; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + .006); g.gain.exponentialRampToValueAtTime(.0008, at + long); o.connect(g).connect(out); o.start(at); o.stop(at + long + .05); } } catch { /* a note is only a note */ }
  }

  destroy() { this.held?.stop(); this.held = null; this.room.paper?.removeEventListener('pointerdown', this.down, true); this.basket.remove(); this.wait.remove(); this.crew.on = this.rides.riders.map(r => r.who); super.destroy(); return this.crew; }
}
