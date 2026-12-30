import { laughFor } from '../../audio/room-sounds.js';
// book.js - the bedtime book. It lies shut on her quilt with her own marks on the cover. She
// opens it, and every page is something she did today, still going. Somebody holds the top
// of it and listens, and cannot take the silliest page. The last page is the night with
// all of it hung up in the sky, and then it shuts.
import { clamp, ease, lerp, far, pop, Patience, TAU } from '../stories/stage.js';
import { sceneFor, inkBox } from './scenes.js';
import { box, displayBook } from './gather.js';
import { showPage } from '../words/showable.js';
import { drawLines, lookOf } from './ink.js';
import { bedtimeHouse, nightFiles, nightScene } from './bedtime.js';

const F = 'next/day/', LISTEN = ['mama', 'ba', 'dada', 'daddy'];
/** Who reads with her: somebody else each night. */
export const listenerOn = day => LISTEN[Math.floor(Date.parse(day + 'T12:00:00Z') / 86400000) % LISTEN.length];
/** The blank paper inside each painted book, in shares of its picture. */
export const PAPER = Object.freeze({ wide: [.046, .052, .954, .925], tall: [.098, .040, .934, .945], shut: [.504, .43, .356, .34] });
/** What stands for a thing when it is small: her lines, whole and centred. */
export const emblem = thing => !showPage(thing) ? [] : thing.own?.length ? thing.own : thing.kind === 'word' ? box(thing.marks) : ['doorway', 'fire', 'rain'].includes(thing.kind) ? box(thing.marks, 1.35) : thing.kind === 'glasses' ? box(thing.marks, .75) : box(thing.marks);
const TURN = 620;

// A highlight can be a quiet achievement. Only an actual joke invites a laugh.
export const hasJoke = p => !!p && (
  (p.kind === 'birthday' && !!p.stays) || (p.kind === 'cat' && !!p.joke) ||
  (p.kind === 'ba' && p.what === 'word' && ['CAT','DOG','BEAR','SPIDER','CAKE'].includes(p.word)) ||
  (p.kind === 'glasses' && p.asleep) || (p.kind === 'along' && p.what === 'spider')
);

// The same list drives the pictures and their hit boxes, including a last short row.
export function shelfRow(length, active, sheet, wide) {
  const rest = Array.from({ length }, (_, i) => i).filter(i => i !== active);
  const per = Math.min(6, Math.max(3, Math.floor((wide - .34) / .16)));
  const count = Math.max(1, Math.ceil(rest.length / per));
  const row = ((sheet % count) + count) % count;
  return { count, row, indices: rest.slice(row * per, (row + 1) * per) };
}
const labelOf = day => new Date(day + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
/** A shut book with what she made on the front: her name if she wrote it, else the silliest thing. */
export function paintShut(b, book, x, y, h, t = 0, alive = false) {
  paintCover(b, displayBook(book), x, y, h, t, alive);
}
function paintCover(b, book, x, y, h, t, alive) {
  const img = b.images.shut, w = h * (img ? img.width / img.height : .86), P = PAPER.shut; b.put('shut', x, y, { h, shade: .42 }); const cx = x - w / 2 + P[0] * w, cy = y - h + P[1] * h, rx = P[2] * w; if (!book) return;
  if (!book.name && book.pages[book.silly]?.what === 'aarti' && b.images.diya) {
    b.put('diya', cx, cy + h * .14, { h: h * .30 }); return;
  }
  const name = book.name, wob = alive ? Math.sin(t / 700) * .03 : 0; if (name) { const wide = Math.max(.6, name.wide || 3), k = Math.min(rx * 1.66 / wide, h * .30); for (const [i, m] of name.marks.entries()) drawLines(b.ctx, [m], 'crayon', Math.max(.003, k * .062) * b.S, p => [(cx + (p[0] / 1000 - wide / 2) * k) * b.S, (cy + (p[1] / 1000 - .5) * k + (alive ? Math.sin(t / 420 + p[0] / 300) * .003 : 0)) * b.S], i + 1); return; }
  const best = book.pages[book.silly].marks.length || book.pages[book.silly].own?.length ? book.pages[book.silly] : book.pages.find(p => p.marks.length); if (best) inkBox(b, best.emblem ||= emblem(best), cx, cy, h * .40, { angle: wob, look: lookOf(best.kind), width: lookOf(best.kind) === 'wax' ? clamp(h * .017, .003, .012) : 0 });
}


export default class DayBook {
  constructor({ shelf, road, need, tools = () => {}, read = () => {}, goodnight = () => {}, draw = () => {}, gallery = async () => null }) {
    this.clearing = bedtimeHouse(road);
    Object.assign(this, { shelf, need, tools, read, goodnight, draw, gallery }); this.books = shelf.books.map(displayBook).filter(Boolean).reverse(); this.sheet = 0; this.pick(0); this.phase = 'shut'; this.i = 0; this.patience = new Patience(5200, 9000); this.night = 0;
  }
  files() { return { ...nightFiles, ...Object.fromEntries(['night', 'night-tall', 'book', 'book-tall', 'shut'].map(f => [f, F + f])), ...Object.fromEntries(LISTEN.flatMap(w => ['listen', 'laugh', 'sleep'].map(m => [w + '-' + m, F + w + '-' + m]))), diya: 'family-home/mandir-diya-lit', star: 'riverlight/star', hand: 'ui/hand' }; }
  pick(n) { this.hung = []; this.at = n; this.book = this.books[n] || null; this.who = this.book ? listenerOn(this.book.day) : 'mama'; this.date = this.book && labelOf(this.book.day); this.pages = []; this.darkAt = 0; this.laughAt = 0; }
  get last() { return this.book.pages.length; }                                  // the night page comes after hers

  // ------------------------------------------------------------------- where things are
  layout(s) {
    this.s = s; const { w, h, tall } = s, A = tall ? 998 / 1455 : 1476 / 955, H = Math.min(tall ? h * .81 : h * .79, w * (tall ? .97 : .95) / A), W = H * A, P = PAPER[tall ? 'tall' : 'wide'];
    this.frame = { x: w / 2, y: h * .992, w: W, h: H }; const x0 = w / 2 - W / 2, y0 = this.frame.y - H, r = { x: x0 + P[0] * W, y: y0 + P[1] * H, w: (P[2] - P[0]) * W, h: (P[3] - P[1]) * H };
    this.g = { ...r, tall, k: Math.min(r.h, r.w * 1.02), at: (u, v) => [r.x + u * r.w, r.y + v * r.h] }; this.spine = tall ? r.x : r.x + r.w / 2;
    const { count, row, indices } = shelfRow(this.books.length, this.at, this.sheet, w);
    this.sheet = row; this.rowCount = count;
    const n = indices.length;
    this.big = { x: w / 2, y: h * (n > 0 ? tall ? .70 : .76 : tall ? .74 : .90), h: tall ? .72 : n > 0 ? .62 : .74 };
    const gap = Math.min(tall ? .19 : .21, (w - (count > 1 ? .34 : .08)) / Math.max(1, n));
    this.old = indices.map((index, i) => ({ index, x: w / 2 + (i - (n - 1) / 2) * gap, y: h * (tall ? .93 : .97), h: tall ? .19 : .17 }));
    const end = Math.min(w / 2 - .087, gap * 3.65);
    this.arrows = count < 2 ? [] : [-1, 1].map(d => ({ d, x: w / 2 + end * d, y: this.old[0].y - this.old[0].h / 2 }));
    for (const p of this.pages) if (p) { p.scene?.place(this.g); p.back = null; }
  }
  paintBack(b, s) { b.cover(s.tall ? 'night-tall' : 'night', s.W, s.H, .5); }
  start() { this.s.play('twinkle'); this.tools(); }

  // --------------------------------------------------------------------------- pages
  /** A page gets its pictures just before it is needed, and only then. */
  async ready(i) {
    if (i < 0 || i > this.last || this.pages[i]) return this.pages[i]?.wait; const page = this.pages[i] = {}, book = this.book;
    if (i === this.last) { page.night = true; return page.wait = Promise.resolve(); }
    const scene = sceneFor(book.pages[i]); page.names = scene.back.map(([f]) => [f(false), f(true)]);
    return page.wait = this.need({ ...Object.fromEntries(Object.entries(scene.files).map(([k, f]) => [i + ':' + k, f])), ...Object.fromEntries(page.names.flatMap(([a, c], n) => [[i + ':back' + n + 'w', a], [i + ':back' + n + 't', c]])) }).then(() => scene.gallery ? this.hang(scene.gallery) : null).then(pic => { if (this.book !== book) return; if (pic) this.s.images[i + ':pic'] = pic; page.scene = scene; page.images = new Proxy(this.s.images, { get: (o, k) => o[i + ':' + String(k)] ?? o[k] }); scene.place(this.g); });
  }
  /** One of her own pictures from Paint, as it was kept. */
  async hang(key) { try { const row = await this.gallery(key); if (!row?.png) return null; const url = typeof row.png === 'string' ? row.png : URL.createObjectURL(row.png), img = new Image(); img.src = url; await img.decode(); if (url !== row.png) URL.revokeObjectURL(url); return img; } catch { return null; } }
  open() {
    const s = this.s; if (this.phase !== 'shut') return; if (!this.book) { s.play('pop'); this.draw(); return; }
    this.phase = 'opening'; this.i = 0; this.openAt = s.clock; this.night = 0; this.done = false; this.darkAt = 0; s.play('sheet_swish'); void this.ready(0).then(() => this.ready(1)); s.cue(620, () => { this.phase = 'read'; this.arrive(); }); this.tools();
  }
  arrive() {
    const s = this.s, page = this.pages[this.i]; this.shownAt = s.clock; this.laughAt = 0; void this.ready(this.i + 1);
    if (page?.night) { this.night = s.clock; s.play('velvet_scritch'); s.cue(900, () => s.play('sleep_yawn')); return; }
    const pageAt = this.shownAt;
    if (this.i === this.book.silly) s.cue(1450, () => {
      if (this.shownAt !== pageAt || this.phase !== 'read' || this.turning) return;
      this.answer();
    });
  }
  answer() {
    if (this.i === this.book?.silly && hasJoke(this.book.pages[this.i])) this.laugh();
    else this.nod = this.s.clock;
  }
  laugh() { const s = this.s; if (this.laughAt && s.clock - this.laughAt < 1800) return; this.laughAt = s.clock; s.play(laughFor(this.who, this.who === 'mama' || this.who === 'ba' ? 'giggles' : 'cat_laugh')); }
  turn(way) {
    const s = this.s, to = this.i + way; if (this.phase !== 'read' || this.turning) return; if (to < 0) { s.play('tap'); return; } if (to > this.last) { this.shut(); return; }
    void this.ready(to); this.turning = { from: this.i, to, way, at: s.clock }; this.snap = this.photo(); s.play('sheet_swish'); s.cue(TURN, () => { this.i = to; this.turning = null; this.snap = null; this.arrive(); });
  }
  shut() { const s = this.s; this.phase = 'closing'; this.closeAt = s.clock; this.done = true; this.read(this.book); s.play('sheet_swish'); s.cue(560, () => { this.phase = 'shut'; this.shutAt = s.clock; s.play('shop_thunk'); this.pages = []; this.tools(); s.cue(500, () => s.play('mwah')); s.cue(1500, () => { this.darkAt = s.clock; s.play('toy_click'); }); s.cue(3000, () => this.goodnight()); }); }

  // ------------------------------------------------------------------------- her hand
  begin() { return this.phase === 'read' || this.phase === 'shut'; }
  lift(p, hand) {
    if (this.phase === 'shut' && this.rowCount > 1 && Math.abs(p[0] - hand.from[0]) > .12) {
      this.browse(p[0] < hand.from[0] ? 1 : -1); return;
    }
    if (this.phase !== 'read') return; const dx = p[0] - hand.from[0], dy = p[1] - hand.from[1]; if (Math.abs(dx) > .10 && Math.abs(dx) > Math.abs(dy) * 1.2) { this.turn(dx < 0 ? 1 : -1); return; } this.touch(hand.from); }
  browse(direction) {
    this.sheet += direction;
    this.layout(this.s);
    this.s.play('sheet_swish');
  }
  tap(p) {
    const s = this.s;
    // The tap that was meant for the last page must not open the book again.
    if (this.phase === 'shut' && s.clock - (this.shutAt ?? -1e9) < 1100) return;
    if (this.phase === 'shut') {
      const arrow = this.arrows.find(a => far(p, [a.x, a.y]) < .084);
      if (arrow) return this.browse(arrow.d);
      const found = this.old.find(o => Math.abs(p[0] - o.x) < o.h * .47 && p[1] > o.y - o.h - .02 && p[1] < o.y + .02);
      if (found) {
        this.pick(found.index); this.layout(s); this.swapAt = s.clock; this.done = false;
        s.play('pop'); return;
      }
      const q = this.big;
      if (Math.abs(p[0] - q.x) < q.h * .5 && p[1] > q.y - q.h - .03 && p[1] < q.y + .05) this.open();
      else s.play('tap');
      return;
    }
    if (this.phase === 'read') this.touch(p);
  }
  touch(p) {
    const s = this.s, g = this.g, u = (p[0] - g.x) / g.w, [cx, cy] = g.at(1, 1);
    // The outer edges turn the page, as in any book. Everything between them is her drawing.
    if (p[1] > g.y - .02 && (u > .87 || (Math.abs(p[0] - cx) < .15 && Math.abs(p[1] - cy) < .15))) { this.turn(1); return; } if (p[1] > g.y - .02 && this.i > 0 && u < .13) { this.turn(-1); return; }
    if (p[1] < g.y - .04) { this.answer(); return; } const page = this.pages[this.i]; if (page?.night) {
      let o, nearest = .13;
      for (const q of this.hung) {
        const distance = far(p,[q.x,q.y]);
        if (distance < nearest) { nearest = distance; o = q; }
      }
      if (o) { o.hit = s.clock; s.play('twinkle'); } else s.play('tap'); return; }
    if (page?.scene) { page.scene.touch(p, s.clock - this.shownAt, s); this.answer(); }
  }
  update(dt) {
    const s = this.s; if (this.patience.tick(dt, this.phase + this.at + ':' + this.i, !!s.hand || !!this.turning || !['shut', 'read'].includes(this.phase) || this.done)) {
      if (this.phase === 'shut') s.point({ tap: [this.big.x, this.big.y - this.big.h * .45] }); else if (this.patience.shown < 2 && !this.pages[this.i]?.night) s.point({ tap: this.g.at(.5, .55) }); else { this.curl = s.clock; s.point({ tap: this.g.at(.965, .95) }); }
    }
  }

  // ------------------------------------------------------------------------- painting
  /** The painted place behind a page, once, at the size it is shown. */
  scenery(page, i) {
    const s = this.s, g = this.g, S = s.S, key = Math.round(g.w * S) + 'x' + Math.round(g.h * S); if (page.back?.key === key) return page.back.c; if (!page.scene) return null;
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(g.w * S * s.ratio)); c.height = Math.max(1, Math.round(g.h * S * s.ratio)); const x = c.getContext('2d'), upright = g.w / g.h < .92;
    page.scene.back.forEach(([, foot, flip], n) => { const img = s.images[i + ':back' + n + (upright ? 't' : 'w')]; if (!img) return; const k = Math.max(c.width / img.width, c.height / img.height); x.save(); if (flip) { x.translate(c.width, 0); x.scale(-1, 1); } x.drawImage(img, (c.width - img.width * k) / 2, (c.height - img.height * k) * foot, img.width * k, img.height * k); x.restore(); });
    page.back = { key, c }; return c;
  }
  page(b, i, t) {
    const page = this.pages[i], g = this.g, { ctx } = b, S = b.S, r = .03 * S; ctx.save(); ctx.beginPath(); ctx.roundRect(g.x * S, g.y * S, g.w * S, g.h * S, r); ctx.clip();
    if (page?.night) this.sky(b, t); else if (page?.scene) { const c = this.scenery(page, i); if (c) ctx.drawImage(c, g.x * S, g.y * S, g.w * S, g.h * S); const had = b.images; b.images = page.images; try { page.scene.paint(b, Math.max(0, i === this.i ? t - (this.shownAt ?? t) : 0), this.s.calm); } finally { b.images = had; } }
    // A page of a book: the paper shows at its edges, and the middle dips.
    ctx.beginPath(); ctx.roundRect(g.x * S, g.y * S, g.w * S, g.h * S, r); ctx.lineWidth = .018 * S; ctx.strokeStyle = 'rgba(255,247,226,.6)'; ctx.stroke(); if (!g.tall) { const m = this.spine * S, w = .07 * S, q = ctx.createLinearGradient(m - w, 0, m + w, 0); q.addColorStop(0, 'rgba(70,40,24,0)'); q.addColorStop(.5, 'rgba(70,40,24,.30)'); q.addColorStop(1, 'rgba(70,40,24,0)'); ctx.fillStyle = q; ctx.fillRect(m - w, g.y * S, w * 2, g.h * S); }
    ctx.restore();
  }
  /** Everything she did, small, hung up in the dark. */
  sky(b, t) {
    const g = this.g, { ctx } = b, S = b.S, page = this.pages[this.last];
    page.back ||= nightScene(this.s.images,this.clearing,g.w*S,g.h*S,this.s.ratio || 1);
    ctx.drawImage(page.back,g.x*S,g.y*S,g.w*S,g.h*S);
    const list = [...this.book.pages.filter(p => p.marks.length || p.own?.length), ...(this.book.name && !this.book.pages.includes(this.book.name) ? [this.book.name] : [])], n = list.length, cols = g.tall ? 2 : Math.min(4, n); this.hung ||= []; const size = g.k * (g.tall ? .22 : .21);
    list.forEach((thing, i) => { const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), [x, y] = g.at((i % cols + .5) / inRow * .78 + .11, (g.tall ? .12 : .165) + row * (g.tall ? .145 : .195) + (i % 2) * .025), o = this.hung[i] ||= {}; const wob = this.s.calm ? 0 : Math.sin(t / 900 + i * 2) * .05, q = o.hit ? clamp((t - o.hit) / 700) : 1, up = q < 1 ? Math.sin(Math.PI * q) : 0; Object.assign(o, { x, y });
      ctx.beginPath(); ctx.moveTo(x * S, g.y * S); ctx.lineTo(x * S, (y - size * .3) * S); ctx.strokeStyle = 'rgba(255,240,200,.5)'; ctx.lineWidth = S * .003; ctx.stroke(); const l = ctx.createRadialGradient(x * S, y * S, 0, x * S, y * S, size * S * .8); l.addColorStop(0, `rgba(255,236,170,${.62 + .3 * up})`); l.addColorStop(1, 'rgba(255,220,130,0)'); ctx.fillStyle = l; ctx.fillRect((x - size) * S, (y - size) * S, size * 2 * S, size * 2 * S); inkBox(b, thing.emblem ||= emblem(thing), x, y, size * (.86 + .12 * up), { angle: wob + up * .17, look: lookOf(thing.kind), width: lookOf(thing.kind) === 'wax' ? .010 : 0 }); });
  }
  photo() { const s = this.s, S = s.S, g = this.g, c = document.createElement('canvas'); c.width = Math.round(g.w * S * s.ratio); c.height = Math.round(g.h * S * s.ratio); c.getContext('2d').drawImage(s.top, g.x * S * s.ratio, g.y * S * s.ratio, c.width, c.height, 0, 0, c.width, c.height); return c; }
  /** One leaf goes over, the way she turned it. */
  leaf(b, t) {
    const o = this.turning, g = this.g, { ctx } = b, S = b.S, k = ease((t - o.at) / TURN), c = this.snap, m = this.spine, on = o.way > 0, half = (x0, x1, fn) => { ctx.save(); ctx.beginPath(); ctx.rect(x0 * S, g.y * S, (x1 - x0) * S, g.h * S); ctx.clip(); fn(); ctx.restore(); }, old = () => ctx.drawImage(c, g.x * S, g.y * S, g.w * S, g.h * S), fresh = () => this.page(b, o.to, t), fold = (q, fn) => { ctx.save(); ctx.translate(m * S, 0); ctx.scale(Math.max(.001, q), 1); ctx.translate(-m * S, 0); fn(); ctx.restore(); }, x1 = g.x + g.w;
    if (g.tall) { if (on) { fresh(); fold(1 - k, old); this.shade(b, m, m + g.w * (1 - k)); } else { old(); fold(k, fresh); this.shade(b, m, m + g.w * k); } return; }
    half(g.x, m, on ? old : fresh); half(m, x1, on ? fresh : old); const q = Math.cos(Math.PI * k);
    if (on) { if (k < .5) fold(q, () => half(m, x1, old)); else fold(-q, () => half(g.x, m, fresh)); } else if (k < .5) fold(q, () => half(g.x, m, old)); else fold(-q, () => half(m, x1, fresh));
    const side = (on ? k < .5 : k >= .5) ? 1 : -1; this.shade(b, m, m + side * g.w / 2 * Math.abs(q));
  }
  shade(b, x0, x1) { const { ctx } = b, S = b.S, g = this.g, q = ctx.createLinearGradient(x0 * S, 0, x1 * S, 0); q.addColorStop(0, 'rgba(60,34,20,.34)'); q.addColorStop(1, 'rgba(60,34,20,.04)'); ctx.fillStyle = q; ctx.fillRect(Math.min(x0, x1) * S, g.y * S, Math.abs(x1 - x0) * S, g.h * S); }
  listener(b, t) {
    const s = this.s, f = this.frame, top = f.y - f.h, h = Math.min(.30, top - .002), laughing = this.laughAt && t - this.laughAt < 1800, asleep = this.night && this.pages[this.i]?.night && t - this.night > 1100, nod = this.nod ? clamp((t - this.nod) / 420) : 1, key = this.who + '-' + (asleep ? 'sleep' : laughing ? 'laugh' : 'listen'), in_ = this.phase === 'opening' ? ease((t - this.openAt - 250) / 400) : this.phase === 'closing' ? 1 - ease((t - this.closeAt) / 300) : 1;
    b.put(key, f.x, top + .018 + (1 - in_) * h * .8 + (laughing && !s.calm ? Math.abs(Math.sin(t / 85)) * -.016 : 0) - (nod < 1 ? .02 * Math.sin(Math.PI * nod) : 0) + (asleep && !s.calm ? Math.sin(t / 900) * .005 : 0), { h, angle: laughing && !s.calm ? Math.sin(t / 120) * .05 : 0 });
  }
  cover(b, book, x, y, h, t, alive) { paintCover(b, book, x, y, h, t, alive && !this.s.calm); }
  shelfDetails({ ctx, S }) {
    if (!this.book || !this.old.length) return;
    ctx.save(); ctx.scale(S,S); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // The little dated bookmark follows the selected cover.
    const x = this.big.x, y = Math.max(.065, this.big.y - this.big.h - .046);
    ctx.fillStyle = '#fff0c8'; ctx.strokeStyle = '#ab6440'; ctx.lineWidth = .005;
    ctx.beginPath(); ctx.roundRect(x - .123, y - .041, .246, .082, .037); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#773826'; ctx.save(); ctx.scale(1/S, 1/S); ctx.font = 'bold ' + Math.round(.046 * S) + 'px Georgia,serif'; ctx.fillText(this.date, x * S, (y + .003) * S, S * .209); ctx.restore();
    for (const a of this.arrows) {
      ctx.save(); ctx.translate(a.x, a.y); ctx.scale(a.d,1);
      ctx.fillStyle = '#613443'; ctx.strokeStyle = '#f5cb84'; ctx.lineWidth = .005;
      ctx.beginPath(); ctx.arc(0,0,.061,0,TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.lineWidth = .014; ctx.lineJoin = ctx.lineCap = 'round';
      ctx.moveTo(-.011,-.025); ctx.lineTo(.016,0); ctx.lineTo(-.011,.025); ctx.stroke(); ctx.restore();
    }
    ctx.restore();
  }
  paint(b, t) {
    const s = this.s, { ctx } = b, S = b.S; if (this.phase === 'shut') {
      if (this.done) { // The lamps go out, and only the moon is left on the quilt.
        const k = this.darkAt ? ease((t - this.darkAt) / 900) : 0, [mx, my] = s.tall ? [s.w * .55, s.h * .05] : [s.w * .52, s.h * .10], m = ctx.createRadialGradient(mx * S, my * S, .05 * S, mx * S, my * S, (s.tall ? 1.3 : 1.1) * S); m.addColorStop(0, `rgba(16,12,52,${.20 * (1 - k)})`); m.addColorStop(.35, `rgba(16,12,52,${.38 + .22 * k})`); m.addColorStop(1, `rgba(12,8,44,${.38 + .40 * k})`); ctx.fillStyle = m; ctx.fillRect(0, 0, s.W, s.H); } const q = this.big, k = this.swapAt ? pop((t - this.swapAt) / 420) : 1, bob = s.calm || this.done ? 0 : Math.sin(t / 700) * .006; this.cover(b, this.book, q.x, q.y + bob, q.h * k, t, true); if (!this.book) { const [x, y] = [q.x, q.y - q.h * .52]; ctx.save(); ctx.setLineDash([S * .016, S * .018]); ctx.lineCap = 'round'; ctx.lineWidth = S * .006; ctx.strokeStyle = 'rgba(160,90,60,.6)'; ctx.beginPath(); ctx.ellipse(x * S, y * S, .09 * S, .07 * S, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
      this.old.forEach((o, i) => this.cover(b, this.books[o.index], o.x, o.y, o.h, t + i * 300, false));
      this.shelfDetails(b); return;
    }
    const f = this.frame; if (this.phase === 'opening' || this.phase === 'closing') { const k = this.phase === 'opening' ? ease((t - this.openAt) / 620) : 1 - ease((t - this.closeAt) / 560), q = this.big; if (k > .5) this.listener(b, t); if (k < .5) this.cover(b, this.book, lerp(q.x, f.x, k * 2), lerp(q.y, f.y, k * 2), lerp(q.h, f.h, k * 2) , t, true); else { ctx.save(); ctx.translate(f.x * S, 0); ctx.scale(lerp(.5, 1, k * 2 - 1), 1); ctx.translate(-f.x * S, 0); b.put(s.tall ? 'book-tall' : 'book', f.x, f.y, { h: f.h }); if (this.pages[this.i]?.scene || this.pages[this.i]?.night) this.page(b, this.i, t); ctx.restore(); } return; }
    if (this.night) { ctx.fillStyle = `rgba(20,12,48,${.38 * ease((t - this.night) / 1600)})`; ctx.fillRect(0, 0, s.W, s.H); }
    this.listener(b, t); b.put(s.tall ? 'book-tall' : 'book', f.x, f.y, { h: f.h }); if (this.turning) { this.leaf(b, t); return; } this.page(b, this.i, t); this.corner(b, t);
  }
  /** The corner that wants turning. */
  corner(b, t) {
    const { ctx } = b, S = b.S, g = this.g, call = this.curl && t - this.curl < 1200 ? .03 : 0, a = .075 + call + (this.s.calm ? 0 : Math.max(0, Math.sin(t / 700)) * .010), [x, y] = g.at(1, 1); ctx.save(); ctx.beginPath(); ctx.moveTo((x - a) * S, y * S); ctx.quadraticCurveTo((x - a * .72) * S, (y - a * .72) * S, x * S, (y - a) * S); ctx.lineTo((x - a * .92) * S, (y - a * .92) * S); ctx.closePath(); ctx.fillStyle = '#fff7e2'; ctx.shadowColor = 'rgba(60,34,20,.5)'; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#b98a55'; ctx.lineWidth = S * .003; ctx.stroke(); ctx.beginPath(); ctx.moveTo((x - a) * S, y * S); ctx.quadraticCurveTo((x - a * .72) * S, (y - a * .72) * S, x * S, (y - a) * S); ctx.lineTo(x * S, y * S); ctx.closePath(); ctx.fillStyle = 'rgba(120,70,40,.35)'; ctx.fill(); ctx.restore();
  }
}
