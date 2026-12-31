import { laughFor } from '../audio/room-sounds.js';
// word-where.js - "where does it go?" Her word is a real sign now, in her own ink, and five
// places want it: the little stage, Dada at Ba's house, Daddy's back, a house with
// nobody's name on it, and a cake. She carries it to one, or touches the one she wants. It
// goes there, something happens because of what it says, and there it stays: she finds it at
// Ba's, on Daddy, over the door and on the cake tomorrow.
//
// It asks her once, as soon as they are all there, and shows her once more how it is done. After that
// they only fidget. An empty place holds up an empty sign; a full one shows the
// word that is there now. The word itself was counted and kept before any of this began.
import { Stage, picture } from './along/stage.js';
import { signOf, icingOf } from './word-places.js';
import { Patience } from './patience.js';
import { snowySeason } from '../data/season.js';
import { whatHappens, COMES, HERE, poseFor, poseArt, POSE_SIZE } from './ba/plan.js';
import { housePicture, HOUSE, CAKE, door, cake } from './word-where-more.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), file = path => path.replace(/^.*assets\/art\/final\//, '').replace(/\.webp$/, '');
const ART = { stage: 'next/party/stage', dada: 'people/dada/looking', dadacheer: 'people/dada/kite-cheer', dadacall: 'people/dada/ears', ba: 'people/ba/looking', bahuh: 'people/ba/huh', baclap: 'people/ba/clapping',
  hull: 'riverlight/hull', mast: 'riverlight/mast', bear: 'riverlight/bear-sit', bearwow: 'riverlight/bear-wow', bearleap: 'riverlight/bear-leap', bearlaugh: 'riverlight/bear-laugh', cat: 'riverlight/cat-sit', catwow: 'riverlight/cat-wow', catleap: 'riverlight/cat-leap', catlaugh: 'riverlight/cat-laugh', penguin: 'gags/more/snow/roll1', penguinfall: 'gags/more/snow/roll2',
  back: 'people/daddy/back', backlook: 'people/daddy/back-look', front: 'people/daddy/looking', dizzy: 'people/daddy/tickle', huh: 'people/daddy/boothands', row: 'people/daddy/row', dive: 'people/daddy/tada', wet: 'next/fire/daddy-wet', dadalaugh: 'people/dada/laughing', dadawater: 'people/dada/water', mama: 'people/mama/kite-cheer',
  house: 'next/words/house', cake: 'next/stories/cake', splat: 'next/stories/cake-splat', bearcake: 'next/party/bear-cake', sneak: 'people/daddy/sneaking-cookie', want: 'people/daddy/lick', dadasneak: 'people/dada/hide', dadawant: 'people/dada/tasting' };
/** What the places themselves are painted with. The rest comes in while she makes up her mind. */
const FIRST = ['stage', 'dada', 'hull', 'mast', 'back', 'house', 'cake'];
// Keep the old boat sign in word-places.js. There is no boat door to wear a new one.
export const PLACES = Object.freeze(['stage', 'door', 'dada', 'back', 'cake']);
const VOICE = { CHELLAR: 'meow', RAYNA: 'giggle', MAMA: 'giggle', DADDY: 'giggle', BA: 'giggle', DADA: 'giggle', VEER: 'giggle', ISHAN: 'giggle', HIRALBA: 'giggle' };
/** What the word itself sounds like: a cow says moo, a bus goes beep. */
export const voiceOf = word => laughFor(COMES[word] || word.toLowerCase(), VOICE[word] || whatHappens(word, 'dada')?.sound || 'giggle');

/** The meadow behind it is already painted: this stage only owns what moves. */
class Field extends Stage {
  _fit() { const r = this.view; this.u = Math.min(r.h, r.w * 1.08) / 100; this.ground = r.y + r.h * .87; this.set = {}; }
  paintPlace(g) { g.clearRect(-30, -30, this.W + 60, this.H + 60); }
  /** In a pond: nothing shows below its near bank. */
  show(g, a) {
    // Looking out of something: nothing shows below its rim.
    if (a.rim != null) { const rim = a.rim; g.save(); g.beginPath(); g.rect(-60, -400, this.W + 120, this.Y(rim) + 400); g.clip(); a.rim = null; super.show(g, a); a.rim = rim; g.restore(); return; }
    // Upright they stand further up the snow, and so does what is under their feet.
    if (a.shadow && a.alpha > 0) { const y = a.home && !this.floor ? a.home.y : this.floor || 0, up = a.y - y; if (up < 40) { g.save(); g.globalAlpha = .16 * a.alpha * clamp(1 - up / 40, 0, 1); g.fillStyle = '#4b3560'; g.beginPath(); g.ellipse(this.X(a.x), this.Y(y) + 1, a.shadow * this.u, a.shadow * this.u * .2, 0, 0, TAU); g.fill(); g.restore(); } const keep = a.shadow; a.shadow = 0; super.show(g, a); a.shadow = keep; return; }
    const p = a.wet && this.pond; if (!p) return super.show(g, a); const x = this.X(p.x), y = this.Y(p.y), w = p.w * this.view.w, h = p.h * this.u; g.save(); g.beginPath(); g.moveTo(-60, -400); g.lineTo(this.W + 60, -400); g.lineTo(this.W + 60, y); g.lineTo(x + w, y); g.ellipse(x, y, w, h, 0, 0, Math.PI); g.lineTo(-60, y); g.closePath(); g.clip(); super.show(g, a); g.restore();
  }
  glide(ms, fn) { let t = 0; return this._hold(dt => { t += dt; const u = Math.min(1, t / ms); fn(u, t); return u >= 1; }); }
}

export class WhereTo {
  /** o: { word, marks, picture: Image of the thing itself, person, there: { [place]: { word, marks } },
   *  calm, play(name), sayWord(), chosen(spot), show(), done(spot) } */
  constructor(host, o) {
    this.o = o; this.voice = voiceOf(o.word); this.phase = 'load'; this.img = {}; this.taps = 0; this.patience = new Patience(2200, 9000); this.shown = 0; this.asked = 0; this.ring = null;
    this.canvas = document.createElement('canvas'); this.canvas.className = 'wr-where'; this.canvas.setAttribute('aria-label', 'Choose where your word goes'); host.append(this.canvas); this.host = host;
    this.s = new Field(this.canvas, { calm: o.calm, play: name => o.play(name) }); this.places = PLACES.filter(p => p !== 'dada' || whatHappens(o.word, 'dada'));
    for (const [type, kind] of [['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up'], ['pointercancel', 'cancel']]) this.canvas.addEventListener(type, e => this.pointer(kind, e));
  }
  async start() {
    const did = whatHappens(this.o.word, 'dada'), more = did?.kind === 'become' ? { act: file(did.art), ...(did.prop && !did.prop.endsWith('.svg') ? { prop: file(did.prop) } : {}) } : did?.kind === 'comes' ? { guest: file(poseArt(did.guest, poseFor(did.guest, 'cheer'))) } : {};
    const ba = whatHappens(this.o.word, 'ba'); if (ba?.kind === 'become') more.baact = file(ba.art);
    if (this.places.includes('boat')) more.pond = 'next/word61/pond';
    const load = list => Promise.all(list.map(async ([key, path]) => { this.img[key] = await picture(key === 'house' && snowySeason() ? path + '-snow' : path); })); await load(FIRST.map(key => [key, ART[key]]));
    if (!this.canvas) return; this.did = did; this.rest = load(Object.entries({ ...ART, ...more }).filter(([key]) => !FIRST.includes(key))); this.layout(); this.set();
    let last = performance.now(); const frame = now => { this.raf = requestAnimationFrame(frame); this.tick(Math.min(50, now - last)); last = now; }; this.raf = requestAnimationFrame(frame);
  }
  layout() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; const was = this.tall; this.s.layout(w, h, { x: 0, y: 0, w, h }); this.tall = this.s.wide < 110; if (was != null && was !== this.tall && this.phase === 'choose') this.seat(); }
  destroy() { cancelAnimationFrame(this.raf); this.s.clear(); this.canvas?.remove(); this.canvas = null; }
  tick(dt) { if (!this.canvas) return; if (this.phase === 'choose' && !this.held) this.waiting(dt); this.s.frame(dt); }

  // ------------------------------------------------------------------ the places
  set() {
    const s = this.s, im = this.img; this.phase = 'choose'; this.at = {};
    const put = { stage: () => s.add({ img: im.stage, h: 37, shadow: 0 }), dada: () => s.add({ img: im.dada, h: 42, shadow: 10 }), boat: () => s.add({ draw: (g, u, b) => this.boatPicture(g, u * b.h / b.h0), h: 26, w: 45, tall: 44 }), back: () => s.add({ img: im.back, h: 44, shadow: 10 }),
      door: () => s.add({ draw: (g, u, b) => housePicture(g, u * b.h / b.h0, im.house, b), h: HOUSE.h, w: HOUSE.w, tall: HOUSE.h, open: 0 }), cake: () => s.add({ img: im.cake, h: CAKE.h, shadow: 15 }) };
    for (const p of this.places) { const a = this.at[p] = Object.assign(put[p](), { place: p }); const old = this.o.there?.[p]; if (old?.marks) { const card = this.cardFor(p, old.marks); a.old = s.add({ img: card, aspect: card.width / card.height, from: 'middle', z: 3 }); } }
    const card = signOf(this.o.marks); this.sign = s.add({ img: card, aspect: card.width / card.height, from: 'middle', z: 9, h: 10 }); this.seat(); s.before = g => this.marksOn(g);
    // They come up one after the other, and the sign drops in from where she wrote it.
    this.places.forEach((p, i) => { const a = this.at[p], y = a.y; a.alpha = 0; void s.script(async () => { await s.wait(120 + i * 110); a.alpha = 1; s.play('pop'); await s.to(a, { sy: 1, sx: 1 }, 320, 'back', { sy: .3, sx: 1.2 }); a.y = y; }); });
    const h = this.sign.h; void s.to(this.sign, { h }, 420, 'back', { h: h * 1.5 });
  }
  /** Iced on the cake, painted on a board anywhere else. */
  cardFor(p, marks) { return p === 'cake' ? icingOf(marks) : signOf(marks); }
  seat() {
    // On its side: two at the back, and the rest along the front. Upright: three rows of two.
    const t = this.tall, spot = t ? { stage: [.25, 60, .76], door: [.75, 61, 1], dada: [.76, 26, .76], cake: [.27, 27, .94], boat: [.28, -9, .84], back: [.77, -10, .78] } : { stage: [.185, 30, .76], door: [.82, 31, .98], dada: [.115, -8, .84], boat: [.375, -8, .8], back: [.63, -9, .82], cake: [.86, -8, .84] }, front = ['dada', 'boat', 'back', 'cake'].filter(p => this.places.includes(p));
    for (const p of this.places) { const a = this.at[p], [x, y, k] = spot[p]; a.x = t ? (p === 'back' ? .5 : x) : front.includes(p) ? (front.indexOf(p) + .5) / front.length : x; a.y = y; a.home = { x: a.x, y }; a.h0 ??= a.h; a.h = a.h0 * k; a.k = k; a.z = t ? (y > 50 ? 1 : y > 10 ? 1.4 : 2) : y > 10 ? 1 : 2; }
    const g = this.sign; g.hx = .5; g.hy = t ? 104 : 71; g.h = Math.min(t ? 18 : 19, (t ? 62 : 66) / g.aspect); g.full = g.h; g.x = g.hx; g.y = g.hy; this.hang();
  }
  /** Where a sign hangs on each of them, in units from its feet, and how much room there is. */
  spotOn(p, a = this.at[p]) { const k = a.h / (a.h0 || a.h), [dy, w, h, dx = 0] = { stage: [28.6, 25, 9.5], dada: [17, 23, 9.5], boat: [9.4, 27, 9.5, -1.5], back: [22.6, 19, 8.6], door: HOUSE.sign, cake: CAKE.sign }[p]; return { x: a.x + dx * k / this.s.wide, y: a.y + dy * k, w: w * k, h: h * k }; }
  fit(card, q) { return Math.min(q.h, q.w / card.aspect); }
  hang() { for (const p of this.places) { const a = this.at[p]; if (a.old) { const q = this.spotOn(p); Object.assign(a.old, { x: q.x, y: q.y, h: this.fit(a.old, q), rot: a.rot || 0, alpha: a.alpha, z: a.z + .5 }); } } }
  /** An empty place shows the shape of a sign that is not there yet. */
  marksOn(g) {
    const s = this.s; if (this.phase === 'choose') this.hang();
    if (this.phase === 'choose') for (const p of this.places) {
      const a = this.at[p]; if (a.alpha < 1) continue; const q = this.spotOn(p), over = this.over === p, breath = this.o.calm ? 1 : 1 + .025 * Math.sin(s.t / 300 + this.places.indexOf(p) * 1.4), w = q.w * s.u, h = q.h * s.u; g.save(); g.translate(s.X(q.x), s.Y(q.y)); g.scale(breath * (over ? 1.08 : 1), breath * (over ? 1.08 : 1));
      if (over) { g.shadowColor = '#ffcf4d'; g.shadowBlur = 24; } g.beginPath(); if (g.roundRect) g.roundRect(-w / 2, -h / 2, w, h, s.u * 1.4); else g.rect(-w / 2, -h / 2, w, h);
      // A sign nobody has written on: pale and whole, in front of whatever it hangs on, with a dark edge that shows on a straw roof and on a shirt alike.
      if (!a.old) { g.fillStyle = 'rgba(255,251,238,.94)'; g.fill(); g.shadowBlur = 0; } g.lineJoin = 'round'; g.lineWidth = Math.max(5, s.u * .82); g.strokeStyle = '#fffaf0'; g.stroke(); g.setLineDash?.([s.u * 1.5, s.u * 1.1]); g.lineWidth = Math.max(3, s.u * .5); g.strokeStyle = over ? '#e07b00' : '#7a4a22'; g.stroke(); g.restore();
    }
    this.front?.(g); const r = this.ring?.(); if (r) { const t = s.t % 1500 / 1500; g.save(); g.globalAlpha = .9 * (1 - t); g.lineWidth = 8; g.strokeStyle = '#fff'; g.beginPath(); g.arc(s.X(r.x), s.Y(r.y), s.u * (r.r || 9) * (.8 + .5 * t), 0, 7); g.stroke(); g.strokeStyle = '#f0a21c'; g.lineWidth = 3; g.stroke(); g.restore(); }
  }
  /** They would each like it. One at a time, and quietly; and now and then the sign shows the way itself. */
  waiting(dt) {
    // It asks when the last of them has come up, and again, once, with the second showing.
    const s = this.s; if (!this.asked) { this.quiet = (this.quiet || 0) + dt; if (this.quiet > 1500 + this.places.length * 110) { this.asked = 1; this.o.ask?.(); this.patience.touch(); } }
    this.next = (this.next ?? 1500) - dt; if (this.next < 0) { this.next = 1900; const a = this.at[this.places[(this.turn = (this.turn ?? -1) + 1) % this.places.length]]; if (a && !a.busy) { a.busy = true; void s.script(async () => { await s.hop(a, {}, { high: 4, ms: 340 }); a.busy = false; }); } }
    if (this.patience.tick(dt, 'choose', !!this.held || !!this.showing)) { this.shown++; this.showing = true; if (this.shown === 2) this.o.ask?.(); const p = this.places[this.shown % this.places.length], g = this.sign; void s.script(async () => { const q = this.spotOn(p); this.over = p; await s.to(g, { x: q.x, y: q.y + 6, h: g.full * .7 }, 900); await s.wait(350); this.over = null; await s.to(g, { x: g.hx, y: g.hy, h: g.full }, 700); this.showing = false; }); }
  }

  // ------------------------------------------------------------------ her hand
  pointer(kind, e) {
    const b = this.canvas.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top, at = this.s.at(px, py);
    if (kind === 'down') { if (this.finger != null) return; this.finger = e.pointerId; try { this.canvas.setPointerCapture(e.pointerId); } catch { /* gone already */ } } else if (e.pointerId !== this.finger) return;
    if (kind === 'up' || kind === 'cancel') this.finger = null;
    if (this.phase === 'choose') return this.carry(kind, px, py, at);
    if (this.phase === 'play' || this.phase === 'after') { if (kind === 'down') this.taps++; this.touch?.(kind, at, px, py); }
  }
  under(px, py) { let best = null, d = Infinity; for (const p of this.places) { const q = this.boxAt(p), dx = Math.max(q.x - px, 0, px - q.x - q.w), dy = Math.max(q.y - py, 0, py - q.y - q.h), e = Math.hypot(dx, dy) + Math.hypot(px - q.x - q.w / 2, py - q.y - q.h / 2) * .01; if (Math.hypot(dx, dy) < 26 && e < d) { d = e; best = p; } } return best; }
  boxAt(p) { const a = this.at[p]; if (!a.w) return this.s.boxOf(a); const u = this.s.u, w = a.w * a.k * u, h = a.tall * a.k; return { x: this.s.X(a.x) - w / 2, y: this.s.Y(a.y + h), w, h: h * u }; }
  carry(kind, px, py, at) {
    const s = this.s, g = this.sign; this.patience.touch();
    if (kind === 'down') { if (this.showing) { this.showing = false; } const on = s.hit(g, px, py, 10); this.held = { x: px, y: py, on, far: false, dx: at.x - g.x, dy: at.y - g.y }; if (on) { g.z = 12; s.play('tap'); } else this.over = this.under(px, py); return; }
    const h = this.held; if (!h) return; if (Math.hypot(px - h.x, py - h.y) > 10) h.far = true;
    if (kind === 'move') { if (h.on && h.far) { g.x = at.x - h.dx; g.y = at.y - h.dy; g.rot = clamp((px - (h.last ?? px)) / 60, -.2, .2); h.last = px; this.over = this.under(px, py) || this.under(s.X(g.x), s.Y(g.y)); } else if (!h.on) this.over = this.under(px, py); return; }
    this.held = null; const p = this.over; this.over = null; g.rot = 0;
    if (kind === 'up' && p && (h.far || !h.on)) { this.go(p); return; }
    if (h.on && !h.far) { this.o.sayWord(); void s.hop(g, {}, { high: 6, ms: 320 }); } else if (h.on) void s.to(g, { x: g.hx, y: g.hy, h: g.full }, 360, 'back');
  }

  // ------------------------------------------------------------------ there it goes
  go(p) {
    if (this.phase !== 'choose') return; this.phase = 'play'; this.where = p; const s = this.s, a = this.at[p], g = this.sign; this.o.chosen(p); void s.script(async () => {
      const q = this.spotOn(p); s.play('whoosh'); if (a.old) { const old = a.old; a.old = null; void s.to(old, { y: old.y + 30, rot: 2, alpha: 0 }, 500).then(() => s.drop(old), () => {}); }
      await Promise.all([s.hop(g, { x: q.x, y: q.y }, { ms: 460, high: 10 }), s.to(g, { h: this.fit(g, q), rot: 0 }, 460)]); if (p === 'cake') { g.img = this.cardFor(p, this.o.marks); g.aspect = g.img.width / g.img.height; g.h = this.fit(g, q); s.play('shop_plop'); } s.play('place'); s.stars(q.x, q.y, 7); if (p !== 'stage') this.pinned = a; void s.to(a, { sy: 1, sx: 1 }, 260, 'back', { sy: .92, sx: 1.05 });
      if (p === 'stage') { await s.wait(380); this.o.show(); return; }
      for (const o of this.places) if (o !== p) { const b = this.at[o]; if (b.old) { s.drop(b.old); b.old = null; } void s.to(b, { alpha: 0 }, 260).then(() => s.drop(b), () => {}); }
      this.mid = this.tall ? .5 : .43; this.low = s.floor = this.tall ? 13 : 2; a.z = 3; await s.to(a, { x: this.mid, y: this.low, h: a.h0 * (p === 'door' ? 1.5 : 1.22) }, 460); this.o.sayWord(); await s.wait(260);
      await this.rest; await (p === 'door' ? door(this, a) : p === 'cake' ? cake(this, a) : this[p](a)); this.ring = null; this.phase = 'after'; this.o.done(p);
    });
    // The sign rides on whatever it hangs on.
    const ride = s.tick; s.tick = dt => { ride?.(dt); const b = this.pinned; if (!b || this.loose) return; const q = this.spotOn(p, b), c = Math.cos(b.rot || 0), n = Math.sin(b.rot || 0), dy = (q.y - b.y) * (b.sy ?? 1); g.x = q.x + n * dy / s.wide; g.y = b.y + c * dy; g.rot = b.rot || 0; g.h = this.fit(g, q); if (this.dry != null) g.y = Math.max(g.y, this.dry); g.sx = p === 'back' ? Math.abs(b.sx) : 1; g.alpha = p === 'back' && this.hidden ? 0 : 1; g.z = b.z + .5; };
  }
  /** Who else is about: never the one whose name it is. As it jumps, as it sits, how big, its noise. */
  friends() { const w = this.o.word, im = this.img; return [w === 'BEAR' ? [im.penguin, im.penguin, 20, 'giggle'] : [im.bearleap, im.bearlaugh, 25, 'boing'], /^(CAT|CHELLAR)$/.test(w) ? [im.penguin, im.penguinfall, 20, 'giggle'] : [im.catleap, im.catlaugh, 21, 'meow']]; }
  async forTouch(ms, ring = null) { const n = this.taps; this.ring = ring; await this.s.until(() => this.taps > n, ms); this.ring = null; return this.taps > n; }
  async puff(a) { const s = this.s; s.burst(a.x, a.y + a.h * .5, { n: 20, colors: ['#ffffff', '#ffe3ee', '#fff2c4'], size: 4.4, up: 18, out: 24, fall: 8, life: 600 }); }

  /** Dada puts it on, reads it, and is it. Then so is Ba. */
  async dada(a) {
    const s = this.s, im = this.img, did = this.did, voice = voiceOf(this.o.word), H = a.h, mid = this.mid, low = this.low;
    if (did.kind !== 'become') return this.visit(a, did);
    const turn = async () => { for (let i = 0; i < 4; i++) await s.to(a, { sx: i % 2 ? 1.14 : .86, sy: i % 2 ? .88 : 1.12 }, 75, 'line'); void this.puff(a); a.img = im.act; a.h = H * (did.size || 1); a.h0 = a.h / 1.22; this.lowTag(a, did); s.play(did.sound); if (im.prop && !this.prop) this.prop = s.add({ img: im.prop, h: H * .42, x: a.x, y: 0, z: did.at === 'ride' ? 3.8 : 2.5 }); await s.to(a, { sx: 1, sy: 1 }, 380, 'back', { sy: .6, sx: 1.2 }); };
    await s.wait(300); await turn(); this.moving = did.move; const t0 = s.t; const was = s.tick; s.tick = dt => { was?.(dt); this.sway(a, s.t - t0, H); };
    const again = async (who, art) => { s.play(voice); s.burst(who.x, who.y + who.h * .8, { n: 6, shape: 'star', size: 2 }); void art; this.up = who === a; await s.hop(who, {}, { high: 13, ms: 460 }); this.up = false; };
    await s.wait(500); await this.forTouch(3600, () => ({ x: a.x, y: a.y + a.h * .5 })); await again(a);
    // Ba comes to see what the noise is.
    const ba = s.add({ img: im.ba, x: -.2, y: low, h: H * .95, z: 2.8, shadow: 9 }); void s.to(this, { mid: mid + (this.tall ? .2 : .15) }, 700); await s.walk(ba, this.tall ? .24 : .17, { ms: 950 }); s.pose(ba, im.bahuh); s.play('shop_hmm'); await this.forTouch(2600, () => ({ x: a.x, y: a.y + a.h * .5 })); await again(a); s.play('giggle');
    if (im.baact) { const size = POSE_SIZE['ba/' + (whatHappens(this.o.word, 'ba')?.pose || '')] || 1; for (let i = 0; i < 4; i++) await s.to(ba, { sx: i % 2 ? 1.14 : .86, sy: i % 2 ? .88 : 1.12 }, 75, 'line'); void this.puff(ba); ba.img = im.baact; ba.h = H * .95 * size; ba.sx = ba.sy = 1; } else s.pose(ba, im.baclap);
    s.play(voice); await Promise.all([s.hop(ba, {}, { high: 11, ms: 460 }), s.wait(140).then(() => s.hop(a, {}, { high: 11, ms: 460 }))]); this.touch = kind => { if (kind !== 'down' || this.busy) return; this.busy = true; void s.script(async () => { const w = (this.odd = !this.odd) ? a : ba; await again(w); this.busy = false; }); };
  }
  /** Some of the things he becomes are nearer the floor: the tag goes where his chest is now. */
  lowTag(a, did) { const k = (did.size || 1); this.spotOn = (p, b = a) => ({ x: b.x, y: b.y + b.h * (k < .95 ? .34 : .4), w: 26, h: 10.5 }); }
  /** What it does to him, all the time he has it on. */
  sway(a, t, H) {
    const s = this.s, m = this.moving, mid = this.mid, calm = s.calm ? .35 : 1, low = this.low; if (!m) return; a.rot = 0; let x = mid, y = 0;
    if (m === 'prowl') { x = mid + Math.sin(t / 1300) * .07; a.mirror = Math.cos(t / 1300) < 0; a.rot = Math.sin(t / 190) * .035; } else if (m === 'float' || m === 'buzz') { y = 5 + Math.sin(t / (m === 'buzz' ? 160 : 460)) * 3; x = mid + Math.sin(t / 900) * .04; a.rot = Math.sin(t / 700) * .08; } else if (m === 'spin') { a.sx = Math.cos(t / 420); if (Math.abs(a.sx) < .12) a.sx = .12 * (Math.sign(a.sx) || 1); } else if (m === 'ride') { y = 17 + Math.abs(Math.sin(t / 170)) * 2.4; x = mid + Math.sin(t / 1500) * .06; } else a.rot = Math.sin(t / (m === 'sway' ? 520 : 240)) * .07;
    if (!this.busy && !this.hopping(a)) { a.x += (x - a.x) * .2; a.y += (low + y * calm - a.y) * .2; }
    const p = this.prop; if (p) { const at = this.did.at; p.x = at === 'beside' ? a.x + (this.tall ? .3 : .2) : a.x; p.y = at === 'over' ? a.y + a.h * 1.02 + Math.sin(t / 300) * 1.4 : at === 'ride' ? low - 1 + Math.abs(Math.sin(t / 170)) * 2 : low; p.rot = Math.sin(t / 260) * .06; if (at === 'ride') p.h = H * .74; p.x = clamp(p.x, .08, .92); }
  }
  hopping(a) { return this.up; }
  /** A name of somebody who is not there: Dada holds it up and calls, and in they come. */
  async visit(a, did) {
    const s = this.s, im = this.img, H = a.h, low = this.low; const cheer = who => s.hop(who, {}, { high: 9, ms: 400 });
    if (did.kind === 'comes' && im.guest) {
      s.pose(a, im.dadacall); s.play('jingle'); await this.forTouch(3200, () => ({ x: a.x, y: a.y + a.h * .5 })); void s.hop(a, {}, { high: 6 }); const small = { veer: .76, ishan: .6 }[did.guest] || 1, g = s.add({ img: im.guest, x: 1.2, y: low, h: H * small, z: 3.4, shadow: 10 }); s.play('patter'); await s.walk(g, this.mid + (this.tall ? .3 : .2), { ms: 900, bob: 4 }); s.pose(a, im.dadacheer); s.play(laughFor('dada', 'giggles')); s.burst(this.mid + .1, low + H * .8, { n: 8, shape: 'heart', colors: ['#e8476a', '#ff9fb2'], size: 2.6, up: 26, out: 18, fall: 12, life: 900 }); await Promise.all([cheer(a), cheer(g)]);
      this.touch = kind => { if (kind === 'down' && !this.busy) { this.busy = true; void s.script(async () => { s.play('laugh_dada'); await Promise.all([cheer(a), cheer(g)]); this.busy = false; }); } }; return;
    }
    // His own name, or Ba's: whoever it is comes to fetch it.
    if (HERE[this.o.word] === 'ba') { const ba = s.add({ img: im.ba, x: -.2, y: low, h: H * .95, z: 3.4, shadow: 9 }); await s.walk(ba, this.mid - (this.tall ? .3 : .2), { ms: 900 }); this.loose = true; s.play('whoosh'); await s.hop(this.sign, { x: ba.x, y: low + H * .4 }, { ms: 460, high: 9 }); this.loose = false; this.pinned = ba; this.spotOn = (_p, b = ba) => ({ x: b.x, y: b.y + b.h * .4, w: 26, h: 10.5 }); s.pose(ba, im.baclap); s.play('giggles'); await Promise.all([cheer(ba), cheer(a)]); this.touch = kind => { if (kind === 'down') { s.play('giggle'); void cheer(ba); } }; return; }
    s.pose(a, im.dadacheer); s.play('success'); for (let i = 0; i < 3; i++) { await cheer(a); s.play('laugh_dada'); } this.touch = kind => { if (kind === 'down') { s.play('laugh_dada'); void cheer(a); } };
  }

  // ------------------------------------------------------------------ the boat
  boatPicture(g, u) { const im = this.img, w = 45 * u, h = w * 278 / 482; if (im.mast) { const mh = 40 * u; g.drawImage(im.mast, -13 * u, -mh - 4 * u, mh * 214 / 476, mh); } if (im.hull) g.drawImage(im.hull, -w / 2, -h, w, h); }
  /** Her word is its name and the thing itself is captain. Everybody wants to come. */
  async boat(a) {
    const s = this.s, im = this.img, mid = this.mid, wl = this.low + 2, rx = (this.tall ? .47 : .4), word = this.o.word, k = 1.22; this.sink = 0; this.lake = 0; this.dry = wl + 3.5; this.crew = []; a.draw = () => {}; a.k0 = a.h / a.h0;
    s.pond = { x: mid, y: wl, w: 0, h: 0 };
    const hull = s.add({ wet: true, z: 4, x: mid, y: wl, draw: (g, u) => { const w = 45 * k * u, h = w * 278 / 482; if (im.hull) g.drawImage(im.hull, -w / 2, -h, w, h); } }), mast = s.add({ wet: true, z: 1.5, x: mid, y: wl, draw: (g, u) => { const mh = 46 * k * u; if (im.mast) g.drawImage(im.mast, -15 * k * u, -mh, mh * 214 / 476, mh); } });
    this.at.boat = a; this.sail = mid; const was = s.tick; s.tick = dt => {
      const to = this.goal ?? mid, go = clamp(to - this.sail, -dt / 2600, dt / 2600); this.sail += go; const tip = Math.sin(s.t / 640) * (.025 + this.sink * .002) + go * 9; for (const b of [hull, mast, a]) { b.x = this.sail; b.y = wl - 3 - this.sink + Math.sin(s.t / 520) * .7; b.rot = tip; }
      this.crew.forEach((c, i) => { if (c.free) return; c.x = this.sail + ([0, -.095, .1, .02][i] * (this.tall ? 1.35 : 1)); c.y = hull.y + 12 + (i === 3 ? 15 : 0); c.rot = tip; }); was?.(dt);
    };
    // Paint the same pond behind the crew and in front of their feet.
    // Its waterline is at y=416 with snow banks near 280 and 534.
    const water = (g, front) => {
      const w = rx * this.lake * s.view.w, h = 9 * this.lake * s.u, x = s.X(mid), y = s.Y(wl);
      // Only open water can mask a submerged actor. Keep the underwater
      // clip well inside the uneven banks of the transparent painting.
      s.pond.w = rx * this.lake * .88; s.pond.h = 5 * this.lake;
      if (w < 2) return;
      g.save();
      if (front) {
        g.beginPath();
        for (let i = 0; i <= 48; i++) {
          const xx = x - w + w * i / 24, yy = y + Math.sin(i * .55 + s.t / 380) * s.u * .55;
          if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy);
        }
        const gleam = g.createLinearGradient(x - w, y, x + w, y);
        for (const [at, a] of [[.13,0], [.28,.65], [.48,.26], [.7,.72], [.87,0]])
          gleam.addColorStop(at, 'rgba(240,255,255,' + a + ')');
        g.strokeStyle = gleam; g.lineWidth = s.u * .6; g.stroke();
        g.lineTo(x + w, y + 1.5 * h); g.lineTo(x - w, y + 1.5 * h);
        g.clip();
      }
      if (im.pond) {
        g.drawImage(im.pond, 0, 256, 2172, 320, x - w, y - 1.5 * h, 2 * w, 3 * h);
      } else {
        // Keep the sinking trick working if the painting failed to load.
        g.beginPath(); g.ellipse(x, y, w, h, 0, 0, TAU); g.fillStyle = '#5db9d6'; g.fill();
      }
      g.restore();
    };
    s.behind = g => water(g, false); this.front = g => { water(g, true); if (this.sign) { const q = this.sign; this.sign.alpha = 0; g.save(); g.translate(s.X(q.x), s.Y(q.y)); g.rotate(q.rot); const h = q.h * s.u; g.drawImage(q.img, -h * q.aspect / 2, -h / 2, h * q.aspect, h); g.restore(); } };
    s.play('pond_swim'); await s.to(this, { lake: 1 }, 520, 'out'); s.splash(mid, wl, 1.1);
    const board = async (img, sit, h, sound, down) => { const c = s.add({ wet: true, img, h, x: this.crew.length % 2 ? 1.15 : -.15, y: this.low + 4, z: this.crew.length ? 2.4 + this.crew.length * .1 : 3, free: true }); this.crew.push(c); const i = this.crew.length - 1, x = mid + [0, -.095, .1, .02][i] * (this.tall ? 1.35 : 1); s.play('spring'); await s.hop(c, { x, y: wl + 9 + (i === 3 ? 15 : 0) }, { ms: 620, high: 34 }); c.free = false; if (sit) c.img = sit; s.play(sound); s.splash(mid - .12, wl, .7); s.splash(mid + .12, wl, .7); await s.to(this, { sink: down }, 420, 'back'); };
    const ring = () => ({ x: this.sail, y: wl + 26, r: 12 }), cap = this.o.picture; await board(cap, null, this.o.person ? 33 : 26, voiceOf(word), 2); await s.wait(250);
    for (const [i, [img, sit, h, sound]] of this.friends().entries()) { await this.forTouch(i ? 3200 : 4600, ring); await board(img, sit, h, sound, 5 + i * 3.5); await s.wait(260); }
    // And Daddy, from very high up, with his two spoons. (Dada, when Daddy is the captain.)
    const jumper = word === 'DADDY' ? { dive: im.dadacheer, row: im.dadalaugh, wet: im.dadawater } : { dive: im.dive, row: im.row, wet: im.wet || im.dizzy };
    await this.forTouch(3600, ring); s.play('fall_whistle'); const d = s.add({ wet: true, img: jumper.dive, h: 42, x: mid + .02, y: 120, z: 2.9, free: true }); this.crew.push(d); await s.to(d, { y: wl + 22 }, 620, 'in'); d.img = jumper.row; d.h = 31; d.y = wl + 24; d.free = false; s.play('shop_thunk'); s.shake = .7; s.splash(mid, wl, 2); await s.to(this, { sink: 13 }, 260, 'back'); await s.wait(420); for (let i = 0; i < 4; i++) { s.play(i % 2 ? 'pond_lip' : 'pond_drop'); s.burst(mid + (i - 1.5) * .06, wl, { n: 3, colors: ['#eafcff'], size: 1.2, up: 14, out: 4, fall: -6, life: 700 }); await s.to(this, { sink: 14 + i * 1.2 }, 210); }
    // Down it goes, and only her word stays dry.
    s.play('hose_swell'); void s.to(this, { sink: 46 }, 900, 'in'); await s.wait(500); this.loose = true; const g0 = this.sign; await s.to(g0, { y: wl + 7, rot: 0, x: mid }, 420, 'back'); const bob = s.tick; let float = true; s.tick = dt => { bob(dt); if (float) { g0.y = wl + 6 + Math.sin(s.t / 360) * 1.2; g0.rot = Math.sin(s.t / 500) * .09; } };
    // One swimmer beside the stern and two beside the bow. Allow a
    // little extra space on a narrow pond so the sign never hides a face.
    const swimmerX = i => mid + rx * [0, -.63, .71, .46][i];
    const scale = Math.min(1, rx * s.wide / 70);
    s.splash(mid, wl, 1.8); await s.wait(520);
    for (const [i, c] of this.crew.entries()) {
      if (!i) continue;
      c.free = true; c.z = 4.6; c.img = i === 3 ? jumper.wet : c.img;
      c.h = (i === 3 ? 38 : c.h) * scale;
      c.x = swimmerX(i); c.y = wl - 40; c.rot = 0;
      void s.script(async () => { await s.wait(i * 170); s.play(i === 3 ? 'pond_swim' : 'pop'); s.splash(c.x, wl, 1); await s.to(c, { y: wl - c.h * .5 }, 420, 'back'); });
    }
    await s.wait(900); s.play('giggles'); await s.wait(500);
    // Up again, with only its captain.
    float = false; s.play('slide_up'); s.splash(mid, wl, 2); await s.to(this, { sink: 1.5 }, 700, 'back'); this.loose = false; s.play(voiceOf(word)); s.play('success'); s.stars(mid, wl + 40, 10);
    const swim = s.tick;
    s.tick = dt => {
      swim(dt);
      this.crew.forEach((c, i) => {
        if (!i || !c.free) return;
        c.rot = Math.sin(s.t / 420 + i) * .09;
        const drift = this.sail - mid;
        c.x = swimmerX(i) + (i === 1 ? Math.min(0, drift + rx * .17) : Math.max(0, drift - rx * (i === 2 ? .14 : .09)));
      });
    };
    this.touch = (kind, at) => {
      // Leave enough room for the whole bow to lean, even in portrait.
      const travel = rx - 29 * k / s.wide;
      if (kind !== 'up' && kind !== 'cancel') this.goal = clamp(at.x, mid - Math.min(rx * .31, travel), mid + Math.min(rx * .18, travel));
      if (kind === 'down' && !this.busy) { this.busy = true; void s.script(async () => { s.play(voiceOf(word)); await s.hop(this.crew[0], {}, { ms: 10, high: 0 }); await s.wait(500); this.busy = false; }); }
    };
  }

  // ------------------------------------------------------------------ Daddy's back
  /** It is on his back, everybody can see it but him, and it makes the noise of what it says. */
  async back(a) {
    const s = this.s, im = this.img, H = a.h, mid = this.mid, low = this.low, voice = voiceOf(this.o.word), wide = this.tall ? .3 : .24; this.hidden = false;
    const face = (front, img) => { this.hidden = front; a.img = img || (front ? im.front : im.back); }, half = async (front, img, ms = 120) => { await s.to(a, { sx: .08 }, ms, 'in'); face(front, img); await s.to(a, { sx: 1 }, ms, 'out'); };
    const [one, two] = this.friends(), bear = s.add({ img: one[1], x: mid - wide, y: -40, h: one[2] + 2, z: 2, alpha: 0 }), cat = s.add({ img: two[1], x: mid + wide, y: -40, h: two[2] + 2, z: 2, alpha: 0, mirror: true });
    const up = async on => { for (const f of [bear, cat]) if (on) { f.alpha = 1; f.sy = .1; } await Promise.all([bear, cat].map(f => s.to(f, { sy: on ? 1 : .05 }, on ? 240 : 110, on ? 'back' : 'in'))); if (!on) bear.alpha = cat.alpha = 0; }; bear.y = cat.y = low;
    await s.wait(300); await up(true); s.play('laugh_daddy'); await s.wait(520);
    const n = 4, ring = () => ({ x: a.x, y: a.y + a.h * .58, r: 11 });
    for (let i = 0; i < n; i++) {
      await this.forTouch(i ? 3000 : 4800, ring); s.play(voice); void s.hop(a, {}, { high: 5, ms: 260 }); await s.wait(260); void up(false); await half(true, i % 2 ? im.huh : im.front); s.play('shop_hmm'); a.mirror = false; await s.wait(420); a.mirror = true; await s.wait(420); a.mirror = false; if (i === n - 1) break;
      await half(false); void up(true); s.play('laugh_daddy'); if (i > 0) { a.img = im.backlook; s.play('stretch'); await s.to(a, { rot: .1 }, 200); await s.to(a, { rot: -.1 }, 260); await s.to(a, { rot: 0 }, 160); a.img = im.back; } await s.wait(200);
    }
    // It must be behind him. Round and round, faster and faster.
    await this.forTouch(2600, () => ({ x: a.x, y: a.y + a.h * .5, r: 11 })); s.play('whoosh'); void up(true); for (let i = 0; i < 11; i++) { await half(i % 2 === 1, null, Math.max(38, 105 - i * 9)); if (i % 3 === 0) s.play(i % 2 ? 'whoosh' : 'boing'); }
    face(true, im.dizzy); s.play('shop_wobble'); s.stars(a.x, a.y + a.h, 8); for (let i = 0; i < 6; i++) await s.to(a, { rot: i % 2 ? .12 : -.12, x: mid + (i % 2 ? .02 : -.02) }, 170); await s.to(a, { rot: 0, x: mid }, 160); await half(false); s.play(laughFor('daddy', 'giggles'));
    // And here comes the thing itself. It can read: he must be one of them. (Mama, when it says who he is.)
    for (const f of [bear, cat]) f.sy = 1; const pal = s.add({ img: this.o.word === 'DADDY' ? im.mama : this.o.picture, x: 1.2, y: low, h: this.o.person ? H * .92 : 27, z: 3.6, shadow: 9 }), near = mid + (this.tall ? .24 : .17); void s.to(cat, { x: mid + wide * 1.45, alpha: this.tall ? 0 : 1 }, 500); s.play(voice); await s.walk(pal, near, { ms: 1000, bob: 3 }); pal.mirror = false;
    await this.forTouch(2600, () => ({ x: pal.x, y: pal.y + pal.h * .5, r: 10 })); s.play(voice); await s.hop(pal, {}, { high: 6, ms: 320 }); s.play('mwah'); s.burst(mid + .08, low + H * .7, { n: 7, shape: 'heart', colors: ['#e8476a', '#ff9fb2'], size: 2.6, up: 24, out: 16, fall: 12, life: 900 }); void s.to(pal, { x: near - .035 }, 160).then(() => s.to(pal, { x: near }, 200), () => {}); await s.wait(260);
    await half(true, im.huh, 70); s.play('boing'); await s.hop(a, {}, { high: 20, ms: 460 }); await s.wait(300); await half(false); s.play(laughFor('daddy', 'giggles')); this.pal = pal;
    this.touch = kind => { if (kind !== 'down' || this.busy) return; this.busy = true; void s.script(async () => { s.play(voice); void up(false); await half(true, im.huh); s.play('shop_hmm'); await s.wait(520); await half(false); s.play('laugh_daddy'); void s.hop(this.pal, {}, { high: 6, ms: 320 }); await up(true); this.busy = false; }); };
  }
}
export default WhereTo;
