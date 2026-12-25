// room.js - The caterpillar's long day (route `caterpillar`).
//
// He can only walk where she draws. Six stretches lie side by side in one garden: hills,
// waves, a zigzag, loops, a sleeping snail's shell and the way up the tree. Every leaf on the
// way makes him one bit longer. At the top she counts all of him into the cocoon, and what
// comes out has her loops on its wings and flies home over every line she drew.
//
// Each day asks a little more of her. The second time she picks which of her lines goes on
// the wings. From the third, one stretch has no way drawn at all: how he gets over the pond,
// or past Chellar, and which leaves are worth it, is up to her.
//
// Nothing is marked. A line from the wrong end finds nobody there to walk it; a scribble
// makes him dizzy. Lines up in the sky, out of his way, are hers and simply stay.
import router, { homeButton, muteButton } from '../../world/router.js';
import { PenInput } from '../../engine/pen.js';
import settings from '../../state/settings.js';
import bus from '../../world/bus.js';
import sfx from '../../audio/sfx.js';
import { warmTine, playTine } from '../../audio/tine.js';
import speech from '../../audio/speech.js';
import { PHRASES } from '../../data/phrases.js';
import { picture } from '../along/stage.js';
import { wash } from '../along/puppet.js';
import { CRAYONS } from '../along/pictures.js';
import { paintInk, paintPlain } from '../ink-paint.js';
import { Land } from './land.js';
import { Crawler } from './crawler.js';
import { Crawl, Free, inTheWay, moments, thin, tune } from './crawl.js';
import { LEGS, GROUND, PITCH, START, WIDE, dayOf, someWay } from './paths.js';
import { Patience } from '../patience.js';
const put = x => START + (x - 3) * WIDE;     // a spot of a path as it was drawn up in paths.js
import { ROAD, LINE, DOTS, loadCrawl, saveCrawl, walked, hatches, flown } from './save.js';

const ART = {
  leaf: 'ui/leaf_badge', apple: 'props/counting-apple', hand: 'ui/hand', pond: 'next/draw/pond', fish: 'riverlight/fish', tree: 'next/crawl/tree', flower: 'props/counting-flower', moon: 'riverlight/moon',
  bear: 'riverlight/bear-wow', bearsit: 'riverlight/bear-sit', bearlaugh: 'riverlight/bear-laugh', cat: 'riverlight/cat-crouch', catwow: 'riverlight/cat-wow', catleap: 'riverlight/cat-leap', catlaugh: 'riverlight/cat-laugh', catreach: 'riverlight/cat-reach',
  cocoon: 'characters/cocoon', open: 'characters/cocoon_open', butterfly: 'characters/butterfly_open',
};
const EDGE = 3.2, BITE = 6.5, INK = 1.2;          // her line, in hundredths of the page
// A stretch she drew in one go is a rainbow: bright, and like none of the crayons.
const BOW = ['#ef4766', '#ff8f1f', '#ffcf24', '#3dbb6c', '#2d97e2', '#9a5bd8'];
const LIGHT_MS = 5000, SHOW_MS = 9000;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19];
const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function dress() {
  let link = document.querySelector('link[href*="css/next/crawl.css"]');
  if (link) return link.sheet ? Promise.resolve() : new Promise(done => { link.addEventListener('load', done, { once: true }); link.addEventListener('error', done, { once: true }); });
  link = Object.assign(el('', 'link'), { rel: 'stylesheet', href: './css/next/crawl.css' }); const ready = new Promise(done => { link.onload = link.onerror = done; }); document.head.append(link); return ready;
}
function pluck(high, loud = 0.13) {
  const pitch = 330 * 2 ** (SCALE[Math.round(clamp(high, 0, 1) * (SCALE.length - 1))] / 12);
  playTine(pitch, loud);
}

export class Garden {
  constructor(host) { this.host = host; this.alive = true; this.phase = 'open'; this.fading = []; this.baked = LEGS.map(() => null); this.quiet = 0; this.help = new Patience(LIGHT_MS, SHOW_MS); this.taps = 0; this.night = 0; this.inkAlpha = 1; this.img = {}; this.flowers = []; this.flock = []; }
  /** Never the brown one: it looks sad beside the rainbow. */
  color(leg) { return CRAYONS[(leg + this.save.count) % 5]; }

  async start() {
    const [save] = await Promise.all([loadCrawl(), dress()]); if (!this.alive) return; this.save = save;
    const root = this.root = el('cg'); root.dataset.ready = 'false'; this.canvas = el('cg-land', 'canvas'); this.canvas.setAttribute('aria-label', 'The garden: draw a line for the caterpillar to walk on');
    warmTine(); this.tally = el('cg-tally'); this.tally.setAttribute('aria-hidden', 'true'); this.home = homeButton(); this.mute = muteButton(); root.append(this.canvas, this.tally, this.home, this.mute); this.host.append(root);
    const s = this.s = new Land(this.canvas, { calm: calm(), play: name => { if (this.alive) { try { sfx.play(name, this.phase === 'draw' ? undefined : 'ending'); } catch { /* quiet is fine */ } } } });
    const cat = this.cat = new Crawler(s); s.onfit = () => { cat.measure(); this.baked.fill(null); if (this.bow) this.bow.art = null; };
    this.fitNow(); await Promise.all([s.place(), cat.load(), ...Object.entries(ART).map(async ([k, f]) => { this.img[k] = await picture(f); })]); if (!this.alive) return;
    s.behind = g => this.under(g); s.before = g => this.over(g); s.tick = dt => this.tick(dt);
    s.add({ z: 5, draw: () => cat.draw(s.ctx), x: 0 }).raw = true;
    this.pen = new PenInput(this.canvas, { allowFinger: !settings.get()?.penOnly, taps: true, whenPaperMoves: 'hold', laidOut: () => [this.s.W, this.s.H], onStrokeStart: p => this.down(p), onStrokeMove: p => this.move(p), onStrokeEnd: (_pts, info) => this.lift(info) });
    this.watch = new ResizeObserver(() => { cancelAnimationFrame(this.fit); this.fit = requestAnimationFrame(() => this.fitNow()); }); this.watch.observe(root);
    this.flock = save.flock.filter(b => b.at !== save.hatched).map((b, i) => this.flyer(b, i));
    this.begin(true); this.prior = performance.now(); this.beat = t => { if (!this.alive) return; s.frame(t - this.prior); this.prior = t; this.raf = requestAnimationFrame(this.beat); }; this.raf = requestAnimationFrame(this.beat); root.dataset.ready = 'true';
  }
  fitNow() { const W = this.root?.clientWidth, H = this.root?.clientHeight; if (!W || !H) return; this.turned = !!this.line; if (this.turned) return; /* never under her line */ this.s.layout(W, H, { x: 0, y: 0, w: W, h: H }); }

  // --------------------------------------------------------------- one stretch
  begin(first = false) {
    const { save, cat, s } = this, leg = this.leg = save.leg; this.day = dayOf(save.count); this.track = null; this.helped = false; this.misses = 0; this.shown = 0; this.show = null;
    if (leg >= LEGS.length) { this.settle(LEGS.length - 1, true); s.cam = LEGS.length - 1 + s.slide; this.phase = 'wrap'; void s.script(() => this.wrap()); return; }
    if (first) { this.settle(leg); s.cam = leg; }
    const L = this.L = this.day[leg], x0 = leg * PITCH; this.crawl = new (L.free ? Free : Crawl)(L.points, { stage: save.level, reach: L.reach, at: save.at, spot: save.spot && { x: save.spot[0], y: save.spot[1] }, waiting: save.wait });
    this.leaves = L.spots.map((p, i) => ({ i, w: p.w, x: x0 + p.x, y: p.y, eaten: this.hadOne(L, p, save, leg), t: Math.random() * 9 }));
    this.phase = 'draw'; this.glow = L.free ? null : { t: -500, from: this.crawl.at, to: Math.min(L.points.length - 1, this.crawl.at + 46) };
    // Once in one go, with no lift and no tangle, is what she gets better at. See `whole`.
    this.goes = save.at || save.ink[leg].length ? 1 : 0; this.paged = false;
    const job = L.free ? 'crawl_own' : save.level >= DOTS + 1 ? 'crawl_leaves' : save.level === DOTS ? 'crawl_dots' : 'crawl_path'; this.job = job; void s.script(async () => { await s.wait(first ? 1500 : 500); if (this.phase === 'draw' && this.leg === leg) this.tell(job); });
    if (first && leg === 0 && !save.at) void s.script(() => this.hatch());
  }
  /** Has he already been past this one? */
  hadOne(L, p, save, leg) { return save.at > 0 && (L.free ? save.ink[leg].some(line => line.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < BITE)) : p.w <= save.at); }
  /** Everything as it was when she left: what he has eaten, and her line under him. */
  settle(leg, whole = false) {
    const { save, cat } = this, x0 = leg * PITCH, L = this.day[leg]; cat.trail = []; cat.segs.length = 2; cat.hole = null; cat.held = false;
    for (let i = 0; i < leg; i++) for (let k = 0; k < save.ate[i]; k++) cat.grow(this.color(i));
    if (whole) for (let k = 0; k < save.ate[leg]; k++) cat.grow(this.color(leg)); else for (const p of L.spots) if (this.hadOne(L, p, save, leg)) cat.grow(this.color(leg)); for (const a of cat.segs) a.pop = 1;
    for (let x = -92; x <= START; x += 2.5) cat.push(x0 + x, GROUND);
    const walkedInk = save.ink[leg]; if (walkedInk.length) for (const line of walkedInk) for (const [x, y] of line) cat.push(x0 + x, y); else if (whole) for (const p of L.points) cat.push(x0 + p.x, p.y);
    cat.h = cat.end; this.flowers = LEGS.slice(0, whole ? 5 : leg).map((_l, i) => this.flower(i, 1));
  }
  async hatch() { const { cat, s } = this; cat.alpha = 1; cat.h = Math.max(0, cat.end - s.W * 0.28); cat.look('happy', 1500); await s.wait(1300); s.play('wall_toe'); }
  flower(leg, open = 0) { const e = this.day[leg].points.at(-1); return { leg, x: leg === 4 ? leg * PITCH + 92 : leg * PITCH + e.x + 6.5, open, sway: 0 }; }

  // --------------------------------------------------------------- her line
  here(p) { const q = this.s.at(p.x, p.y); return { x: q.x - this.leg * PITCH, y: q.py }; }
  down(p) {
    this.taps++; this.finger = this.s.at(p.x, p.y); this.touched = true; if (this.phase !== 'draw') { this.poke(p); return; }
    const kind = this.crawl.down(this.here(p)), { cat } = this; this.help.touch(); this.show = null; this.glow = null; this.line = { kind, done: 0, at: performance.now(), p: this.finger, more: this.paged }; if (!this.paged) this.goes++; this.paged = false; bus.emit('stroke:start', { x: p.x, y: p.y, v: 0 });
    if (kind === 'on') { cat.look('happy', 700); sfx.play('ink_touch'); } else cat.side = this.finger.x < cat.where().x ? -1 : 1;
  }
  move(p) {
    this.finger = this.s.at(p.x, p.y); if (!this.line || this.phase !== 'draw') return;
    this.crawl.move(this.here(p)); this.follow(); bus.emit('stroke:move', { x: p.x, y: p.y, v: p.v || 0 });
  }
  /** He sets off along whatever of it he may walk. */
  follow() {
    const l = this.crawl.live, line = this.line, x0 = this.leg * PITCH; if (!l || !line || !l.on) return;
    // She began behind him and has just come past: he climbs on.
    if (line.kind !== 'on') { line.kind = 'on'; line.done = l.join; this.cat.look('happy', 700); }
    if (l.dizzy) { if (!line.dizzy) { line.dizzy = true; const t = this.cat.trail, keep = l.fair ? l.fair.n : l.join || 0; if (line.done > keep) { t.length = Math.max(1, t.length - (line.done - keep)); line.done = keep; } this.cat.spin = 1; this.cat.look('sleepy', 1100); this.misses++; this.s.play('boing'); const w = this.cat.where(); this.s.stars(w.x, w.up + 6, 6); } return; }
    while (line.done < l.good) { const q = l.pts[line.done++]; this.cat.push(x0 + q.x, q.y, this.crawl.at, this.leg); }
    if (this.crawl.done) this.arrived();
  }
  lift(info = {}) {
    // The hand that holds the Crayon landed first and slid: that was no line of hers.
    if (info.discarded && this.line?.kind !== 'on') { this.line = null; if (this.crawl) this.crawl.live = null; }
    this.touched = false; bus.emit('stroke:end', {}); if (!this.line || this.phase !== 'draw') this.line = null; else this.settleLine(); if (this.turned) this.fitNow();
  }
  settleLine() {
    const { save } = this, leg = this.leg, line = this.line; this.follow(); if (this.phase !== 'draw') return; const join = this.crawl.live?.join || 0, r = this.crawl.up(); this.line = null; this.help.touch(); if (!r) return; if (this.touchedOne(line, r)) return;
    if (r.turned && r.pts.length > 1) for (const q of r.pts) this.cat.push(leg * PITCH + q.x, q.y, this.crawl.at, leg);
    // The end of it ran away from the way: he comes back to where it left.
    else if (line.kind === 'on' && line.done - join > r.pts.length) { const t = this.cat.trail; t.length = Math.max(1, t.length - (line.done - join - r.pts.length)); }
    if (this.crawl.done) { this.crawl.live = null; this.arrived(r); return; }
    this.keep(leg, r);
    // Upright, the garden ends before the stretch does. She had to lift there: it is still the same go.
    if (this.s.slide && line.kind === 'on' && r.gained > 12 && (this.finger.x - this.s.left) / this.s.span > 0.78) this.paged = true;
    const sky = r.kind === 'away' && r.rest.length > 1 && !inTheWay(r.rest, this.L.free ? [] : this.L.points, this.crawl.at);
    // Up in the sky, out of his way: hers. It stays, it buys nothing and it costs nothing.
    if (sky) { if (save.own[leg].length < 40) { save.own[leg].push(thin(r.rest).map(q => [q.x, q.y])); this.baked[leg] = null; this.s.play('pop'); } }
    else if (r.held) {
      // Drawn further on than he has come. It waits there for him, and one light runs to it.
      this.s.play('pop'); const w = this.crawl.waiting.at(-1); if (w) this.glow = { t: 0, from: this.crawl.at, to: Math.max(this.crawl.at + 8, w.from) };
    } else {
      if (r.rest.length > 5) this.fading.push({ leg, pts: r.rest, t: 0, c: line.dizzy ? '#b9a08c' : '#c9b9a6' });
      // A tap, a tangle, a line he cannot walk: she is trying. After a few the hand shows it soon.
      if (r.gained <= 6) { this.help.fumble(); if (r.kind === 'dizzy') this.tell('crawl_dizzy'); else if (r.rest.length > 5) { this.misses++; if (line.kind === 'end') { this.puzzled(); this.tell('crawl_from'); } } }
    }
    save.at = this.crawl.at; save.spot = this.crawl.at ? [this.crawl.spot.x, this.crawl.spot.y] : null; void saveCrawl(save);
  }
  /** A tap, not a line. Everything in the garden answers one, and a leaf shows how to get to it. */
  touchedOne(line, r) {
    const { s, cat, crawl } = this, p = this.finger, pts = [...r.pts, ...r.rest], xs = pts.map(q => q.x), ys = pts.map(q => q.y); if (r.gained > 3 || performance.now() - line.at > 700 || Math.max(...xs) - Math.min(...xs) > 4 || Math.max(...ys) - Math.min(...ys) > 4) return false;
    if (line.more) this.paged = true; else this.goes--; const near = (x, y, reach) => Math.hypot(x - p.x, y - p.y) < reach, leaf = this.leaves.filter(f => !f.eaten && near(f.x, s.up(f.y), 9)).sort((a, b) => Math.hypot(a.x - p.x, s.up(a.y) - p.y) - Math.hypot(b.x - p.x, s.up(b.y) - p.y))[0], w = cat.where(), x0 = this.leg * PITCH, bud = this.L.points.at(-1);
    this.help.fumble();
    if (leaf) {
      // He wants it, he can't reach it, and there is the way.
      leaf.shake = 1; s.play('stock_rustle'); cat.look('nibble', 900); cat.side = leaf.x < w.x ? -1 : 1; void s.script(async () => { await s.to(cat, { nod: -0.24 }, 150); await s.to(cat, { nod: 0 }, 260, 'back'); });
      if (this.L.free) { const a = crawl.spot, b = { x: leaf.x - x0, y: leaf.y }; this.show = { t: 0, pts: Array.from({ length: 24 }, (_, i) => ({ x: a.x + (b.x - a.x) * i / 23, y: a.y + (b.y - a.y) * i / 23 - Math.sin(i / 23 * Math.PI) * 5 })), ms: 900 }; }
      else this.glow = { t: 0, from: crawl.at, to: Math.max(crawl.at + 8, leaf.w) }; return true;
    }
    if (near(w.x, w.up, 11)) { cat.look('happy', 900); s.play('giggle'); void s.script(async () => { await s.to(cat, { big: 1.22 }, 150, 'out'); await s.to(cat, { big: 1 }, 300, 'back'); }); this.tell(this.job); return true; }
    const f = this.flowers.find(q => near(q.x, 12, 11)); if (f) { f.sway = 1; pluck(0.5 + f.leg / 10); s.burst(f.x, 16, { n: 9, colors: ['#ff9fb2', '#ffd45c', '#fff6d8'], size: 1.5, up: 26, out: 18, fall: 34 }); return true; }
    const c = this.chellar, b = this.bear; if (c && near(c.x, 10, 13)) { s.play('meow'); void s.hop(c, {}, { high: 5 }); return true; }
    if (b && near(b.x, 13, 15)) { s.play('chuckle'); void s.hop(b, {}, { high: 5 }); return true; }
    if (this.leg === 4 && near(x0 + put(74), 12, 24)) { s.play('squeak'); this.snail.poke = 1; return true; }
    if (this.leg < 4 && near(x0 + bud.x, s.up(bud.y) + 3, 9)) { this.wave = 900; s.play('pop'); if (!this.L.free) this.glow = { t: 0, from: crawl.at, to: crawl.way.length - 1 }; return true; }
    if (this.leg === 1 && p.y < 8 && p.x > x0 + 12) { s.splash(p.x, 0, 0.9, 'pond_dip'); return true; }
    s.burst(p.x, p.y, { n: 4, shape: 'star', size: 1.2, up: 10, out: 9, fall: 14, life: 420 }); return true;
  }
  /** All of it that is his way now, and all that is still waiting for him. */
  keep(leg, r) {
    const { save, cat } = this; if (r.before?.length > 4) { save.ink[leg].unshift(thin(r.before).map(q => [q.x, q.y])); this.baked[leg] = null; } if (r.pts.length > 1) this.keepLine(leg, r.pts);
    for (const w of r.walk || []) { w.pts.forEach((q, i) => cat.push(leg * PITCH + q.x, q.y, Math.round(w.from + (w.to - w.from) * i / Math.max(1, w.pts.length - 1)), leg)); this.keepLine(leg, w.pts); }
    for (const pts of r.passed || []) if (pts.length > 1 && save.own[leg].length < 40) { save.own[leg].push(thin(pts).map(q => [q.x, q.y])); this.baked[leg] = null; }
    const wait = (this.crawl.waiting || []).map(w => thin(w.pts).map(q => [q.x, q.y])); if (wait.length || save.wait.length) this.baked[leg] = null; save.wait = wait;
  }
  keepLine(leg, pts) { this.save.ink[leg].push(thin(pts).map(q => [q.x, q.y])); this.baked[leg] = null; }
  /** She drew from the flower to him. Nobody is there. He looks, and waits. */
  puzzled() { const { s, cat } = this; if (this.nodding) return; this.nodding = true; void s.script(async () => { s.play('squeak'); cat.side = 1; for (let i = 0; i < 4; i++) await s.to(cat, { nod: i % 2 ? 0.22 : -0.22 }, 110); await s.to(cat, { nod: 0 }, 90); this.nodding = false; this.glow = { t: 0, from: this.crawl.at, to: Math.min(this.crawl.way.length - 1, this.crawl.at + 34) }; }); }

  arrived(done = null) {
    const { save } = this, leg = this.leg, r = done || this.crawl.up(); this.line = null; this.phase = 'walk'; if (r) this.keep(leg, r); const helped = this.helped || this.misses >= 4; this.whole = this.goes === 1 && !this.helped; save.whole[leg] = this.whole ? 1 : 0; if (this.whole) this.bow = { leg, x: -EDGE };
    const next = JSON.parse(JSON.stringify(save)); if (!this.L.free) walked(next, { helped }); Object.assign(save, next, { leg: leg + 1, at: 0, spot: null, wait: [] }); if (leg + 1 >= LEGS.length) hatches(save); void saveCrawl(save); bus.emit('crawl:walked', { leg, helped }); void this.s.script(() => this.payoff(leg));
  }

  // --------------------------------------------------------------- what her line does
  async payoff(leg) {
    const { s, cat, save } = this, L = this.L, id = L.id, x0 = leg * PITCH; await s.until(() => cat.there, 9000); if (!L.free) this.eat(true); save.ate[leg] = this.leaves.filter(f => f.eaten).length; void saveCrawl(save);
    const f = leg === 4 || leg === 5 ? null : this.flower(leg); if (f) { this.flowers.push(f); void s.to(f, { open: 1 }, 620, 'back'); } cat.look('cheer', 1500);
    // The flower opens at the edge of the page: the garden moves over a little, so all of it is seen.
    if (!s.slide && f) void s.to(s, { cam: leg + 0.08 }, 700, 'both');
    const last = this.said || Promise.resolve(); void last.then(() => { if (this.alive && this.phase === 'walk') void this.say(this.whole ? 'crawl_whole' : 'crawl_yum'); });
    await this.sing(leg); if (this.bow) { this.bow = null; this.baked[leg] = null; } if (this.whole) { const e = cat.where(); s.stars(e.x, e.up + 8, 14); s.play('magic_tada'); await s.wait(420); } if (this[id]) await this[id](x0);
    if (leg + 1 >= LEGS.length) { this.leg = leg + 1; this.phase = 'wrap'; await this.wrap(); return; }
    // On along the road, and her garden goes with him.
    if (id !== 'spiral') { const e = cat.trail.at(-1); for (let x = e.x + 2; x < x0 + PITCH + START; x += 2) cat.push(x, GROUND - (GROUND - e.y) * Math.max(0, 1 - (x - e.x) / 8)); this.track = null; await s.to(s, { cam: leg + 1 }, 1250); }
    cat.forget(); this.begin();
  }
  /** Her line is a tune: high where she went high. */
  async sing(leg) {
    const { s } = this, pts = this.save.ink[leg].flat().map(([x, y]) => ({ x, y })), x0 = leg * PITCH;
    if (s.zoom > 1 && pts.length) { let x = x0; this.track = () => x; await s.wait(420); this.singing = v => { x = v; }; }
    for (const n of tune(pts, 12)) { pluck(n.high); this.singing?.(x0 + n.x); if (this.bow) this.bow.x = n.x + 4; s.burst(x0 + n.x, s.up(n.y), { n: this.bow ? 7 : 3, ...(this.bow ? { colors: BOW } : {}), shape: 'star', size: 1.7, up: 16, out: 10, fall: 22, life: 620 }); await s.wait((s.calm ? 70 : 105) * (s.zoom > 1 ? 1.35 : 1)); } this.singing = null; await s.wait(180);
  }
  async waves(x0) {
    const { s, cat } = this, fish = s.add({ img: this.img.fish, x: x0 + 8, y: -6, h: 15, z: 4, from: 'middle' }); cat.look('happy', 2600); this.track = () => fish.x; s.splash(x0 + 8, 0, 1.2);
    for (let i = 0; i < 3; i++) { const from = fish.x; let t = 0; await s._hold(dt => { t += dt; const u = Math.min(1, t / 640); fish.x = from + 26 * u; fish.y = -4 + (s.calm ? 20 : 46) * 4 * u * (1 - u) * 0.9; fish.rot = (u - 0.5) * 1.5; return u >= 1; }); s.splash(fish.x, 0, 1.4, ['pond_dip', 'pond_drop', 'pond_swim'][i]); await s.wait(130); } s.drop(fish);
  }
  async zigzag(x0) {
    const { s, cat } = this, c = this.chellar || s.add({ img: this.img.cat, x: x0 + 52, y: 0, h: 21, z: 6, shadow: 9 }); this.chellar = null; c.back = false; this.track = () => c.x; s.pose(c, this.img.cat); for (let i = 0; i < 4; i++) await s.to(c, { rot: i % 2 ? 0.05 : -0.05 }, 90); s.play('meow'); s.pose(c, this.img.catleap, false);
    // Boing, boing, down every point of it, and flat on his back beside the caterpillar.
    for (const [x, py] of [[59, 46], [73, 14], [88, 44]]) { await s.hop(c, { x: x0 + put(x), y: s.up(py) }, { ms: 380, high: 14 }); s.play(x === 73 ? 'wall_toe' : 'step'); } await s.hop(c, { x: x0 + 82, y: 0 }, { ms: 340, high: 10 }); s.pose(c, this.img.catlaugh); s.play('giggle'); cat.look('happy', 1400); await s.to(c, { sy: 1 }, 260, 'back', { sy: 0.8 }); await s.wait(500);
  }
  /** Again! All the way back, backwards, and down it like a rollercoaster. */
  async loops(x0) {
    const { s, cat } = this, i = cat.trail.findIndex(p => p.leg === 3 || p.x >= x0 + 8), from = cat.trail[Math.max(0, i)]?.s || 0, end = cat.end, b = this.bear; cat.held = true; this.track = () => cat.where().x; if (b) s.pose(b, this.img.bear);
    s.play('slide_up'); await s.to(cat, { h: from }, 1150, 'both'); await s.wait(260); cat.rest = 'cheer'; cat.look('cheer'); cat.big = 1.12; s.play('whoosh'); let last = 0;
    let t = 0; await s._hold(dt => { t += dt; const u = Math.min(1, t / (s.calm ? 2600 : 1900)); cat.h = from + (end - from) * (u < 0.12 ? u * u / 0.24 : 0.06 + (u - 0.12) * 0.94 / 0.88); if (Math.floor(u * 3.4) > last) { last = Math.floor(u * 3.4); s.play('whoosh'); } if (Math.random() < 0.4) { const w = cat.where(); s.burst(w.x, w.up, { n: 1, shape: 'star', size: 1.5, up: 8, out: 8, fall: 14, life: 480 }); } return u >= 1; });
    cat.held = false; cat.big = 1; cat.rest = 'idle'; if (b) { s.pose(b, this.img.bearlaugh); void s.hop(b, {}, { high: 6 }); } s.play('giggles'); cat.look('happy', 1400); await s.wait(900);
  }
  /** It was never a round hill. It was somebody's house, and now she is awake. */
  async spiral(x0) {
    const { s, cat } = this, snail = this.snail; this.track = () => x0 + 74; cat.spin = 1; cat.look('sleepy', 1200); s.play('way_tug'); await s.wait(700); snail.awake = true; s.play('pond_lip'); snail.up = 0; await s.to(snail, { up: 1 }, 520, 'back'); await s.wait(420); cat.look('cheer', 3000);
    cat.held = true; this.track = null; const far = PITCH - 63, trail = cat.trail.filter(p => p.x > x0 - 8), base = trail.map(p => p.x); let t = 0; const w0 = s.cam;
    s.play('way_tug'); await s._hold(dt => { t += dt; const u = Math.min(1, t / 3200), v = u * u * (3 - 2 * u); snail.dx = far * v; trail.forEach((p, i) => { p.x = base[i] + snail.dx; }); s.cam = w0 + (x0 / PITCH + 1 - w0) * v; if (t >= 1560 && t - dt < 1560) s.play('way_tug'); return u >= 1; });
    // Down he hops, all of him, and the snail backs away the way she came.
    const e = cat.trail.at(-1), to = x0 + PITCH + START; for (let i = 1; i <= 26; i++) { const u = i / 26; cat.push(e.x + (to - e.x) * u, e.y + (GROUND - e.y) * u - 34 * u * (1 - u)); } cat.held = false; s.play('whoosh'); await s.until(() => cat.there, 3000); await s.wait(260);
    // The rest of him comes down off the shell with a bump, all in a row.
    const T = cat.trail, was = T.map(p => ({ x: p.x, y: p.y, s: p.s })), end = cat.end, rest = was.map(p => to - (end - p.s) / s.k); let q = 0; s.play('patter');
    await s._hold(dt => { q += dt; const u = Math.min(1, q / 520), v = u * u; T.forEach((p, i) => { p.x = was[i].x + (rest[i] - was[i].x) * v; p.y = was[i].y + (GROUND - was[i].y) * v; }); for (let i = 1; i < T.length; i++) T[i].s = T[i - 1].s + cat._d(T[i - 1], T[i]); cat.h = cat.end; return u >= 1; }); s.play('shop_plop'); s.play('squeak');
    await s.to(snail, { dx: far - 60 }, 1500, 'in');
  }

  /** Her own way: he goes back to the start and rides whatever she made. */
  async mine() {
    const { s, cat, save } = this, leg = this.leg, i = cat.trail.findIndex(p => p.leg === leg), from = cat.trail[Math.max(0, i)]?.s || 0, end = cat.end, fun = moments(save.ink[leg].flat().map(([x, y]) => ({ x, y })));
    cat.held = true; this.track = () => cat.where().x; s.play('slide_up'); await s.to(cat, { h: from }, clamp((end - from) * 0.6, 700, 1700), 'both'); await s.wait(240); cat.rest = 'cheer'; cat.look('cheer'); cat.big = 1.12; s.play('whoosh');
    const ms = clamp((end - from) * 1.25, 1500, 6000) * (s.calm ? 1.3 : 1); let t = 0; await s._hold(dt => {
      t += dt; const u = Math.min(1, t / ms); cat.h = from + (end - from) * (u < 0.1 ? u * u / 0.2 : 0.05 + (u - 0.1) * 0.95 / 0.9); const at = (cat.h - from) / (end - from), w = cat.where();
      while (fun.length && fun[0].at <= at) { const m = fun.shift(); s.play(m.kind === 'loop' ? 'giggle' : m.kind === 'drop' ? 'whoosh' : 'boing'); if (m.kind === 'loop') s.stars(w.x, w.up + 4, 5); else if (m.kind === 'corner') void s.to(cat, { big: 1.12 }, 260, 'back', { big: 1.4 }); else s.burst(w.x, w.up, { n: 5, colors: ['#fffdf6', '#dff1ff'], size: 1.3, up: 20, out: 12, fall: 20 }); }
      return u >= 1;
    }); cat.held = false; cat.big = 1; cat.rest = 'idle'; cat.look('happy', 1400); s.play('giggles'); await s.wait(700);
  }

  // --------------------------------------------------------------- twenty of him
  async wrap() {
    const { s, cat } = this, x0 = 5 * PITCH; this.leaves = []; await s.until(() => cat.there, 4000); const e = cat.trail.at(-1), hang = { x: x0 + 91, y: 15 }; this.track = () => hang.x - s.span * 0.12;
    for (let i = 1; i <= 8; i++) cat.push(e.x + (hang.x - e.x) * i / 8, e.y + (hang.y - e.y) * i / 8); const c = this.cocoon = s.add({ img: this.img.cocoon, x: hang.x, y: s.up(hang.y), h: 38, z: 6, from: 'middle', sx: 0.3, sy: 0.3 }); c.hang = hang; s.play('pop'); void s.to(c, { sx: 0.45, sy: 0.45 }, 500, 'back');
    await s.until(() => cat.there, 3000); cat.held = true; cat.hole = cat.h - s.u * 4; cat.look('sleepy'); s.play('way_tug'); void this.say('crawl_count'); await s.wait(700); await s.to(cat, { h: cat.hole + 3 + cat.R * 0.2 }, 520); s.play('pop');
    // She counts him in: each touch sends the next one, and the number is said as it goes. If she
    // only watches, he goes by himself. One always slips out again, and from her second day two
    // go in together. A number is only ever said for one that is really inside.
    const n = cat.segs.length, base = cat.hole + cat.R * 1.5, slip = 5 + Math.floor(Math.random() * 4), both = this.save.count ? 12 + Math.floor(Math.random() * 3) : 0; let seen = this.taps, hers = 0, slipped = false, said = Promise.resolve();
    const inside = (k, ms = 260) => { const z = 0.45 + 0.55 * k / n; void s.to(c, { sx: z, sy: z }, 300, 'back'); return s.to(cat, { h: base + (k - 0.35) * cat.gap }, ms, 'out'); };
    for (let i = 1; i <= n; i++) {
      cat.lit = i - 1; if (!hers) this.ring = this.onSeg(i - 1); seen = Math.max(seen, this.taps - 2); await s.until(() => this.taps > seen, i === 1 ? 4200 : hers ? 3000 : 520); if (this.taps > seen) { seen++; hers++; } this.ring = null;
      if (i === both && i < n) { this.count(i); s.play('shop_plop'); await inside(i, 150); i++; cat.lit = i - 1; }
      void inside(i); this.count(i); said = this.say('gu_count_' + i); let over = false; void said.then(() => { over = true; }); await s.wait(300); await s.until(() => over || this.taps > seen, 1400);
      if (i === slip && !slipped) { slipped = true; await s.until(() => over, 900); for (let k = 0; k < 4; k++) await s.to(c, { rot: k % 2 ? -0.1 : 0.1 }, 80); void s.to(c, { rot: 0 }, 90); s.play('lip_pop'); await inside(i - 1, 180); this.count(i - 1); s.play('giggle'); void s.to(c, { sy: c.sy }, 260, 'back', { sy: c.sy * 1.18 }); await s.wait(520); seen = this.taps; i--; }
    }
    cat.lit = null; cat.alpha = 0; await s.wait(500);
    const pick = await this.choose(c);
    // Night, and morning.
    s.play('wall_snore'); await s.to(this, { night: 1 }, 1100); void s.script(async () => { for (let i = 0; i < 4; i++) { await s.to(c, { rot: 0.03 }, 420); await s.to(c, { rot: -0.03 }, 420); } }); await s.wait(1700); await s.wait(1500); await s.to(this, { night: 0 }, 1100); s.play('tiny_peep'); void this.say('crawl_crack');
    for (let i = 0; i < 3; i++) { this.ring = { x: hang.x, y: s.up(hang.y) - 4 }; const was = this.taps; await s.until(() => this.taps > was, 3200); this.ring = null; s.play(i < 2 ? 'crack' : 'shell_split'); s.burst(hang.x, s.up(hang.y) - 6, { n: 8, colors: ['#d9c2f0', '#fffdf6'], size: 1.3 }); for (let k = 0; k < 6; k++) await s.to(c, { rot: (k % 2 ? -1 : 1) * (0.09 + i * 0.05) }, 60); await s.to(c, { rot: 0 }, 70); await s.wait(200); }
    s.pose(c, this.img.open); void this.say('ui_butterfly_hatched'); const b = this.newborn = this.flyer({ c: this.save.count % 6, ink: this.save.ink[pick]?.length ? this.save.ink[pick] : this.save.ink.flat(), bow: this.save.whole[pick] }, 0); Object.assign(b, { x: hang.x, y: s.up(hang.y) - 4, size: 4, big: true }); s.play('magic_tada');
    await s.to(b, { size: 34, y: s.up(hang.y) + 8 }, 1300, 'back'); s.stars(b.x, b.y, 14); await s.wait(900); await this.fly(b, pick);
  }
  /** Where one bit of him is, for the ring. */
  onSeg(i) { const { cat, s } = this, p = cat.spot(Math.max(0, cat.h - cat.R * 1.5 - i * cat.gap)); return { x: p.x, y: s.up(p.y) + cat.R / s.u * 0.7 }; }
  /** From her second day: which of her own lines goes on the wings? */
  async choose(c) {
    const { s, save } = this; if (!save.count) return 3; const free = this.day.findIndex(l => l.free), ids = [free < 0 ? 0 : free, 3, 4]; this.cards = ids.map((leg, i) => ({ leg, i, up: 0, art: tag(save.ink[leg], this.color(leg), save.whole[leg]) })); this.picked = null; s.play('pop');
    for (const k of this.cards) void s.script(async () => { await s.wait(k.i * 130); await s.to(k, { up: 1 }, 420, 'back'); }); void this.say('crawl_wings'); await s.until(() => this.picked != null, 11000); const won = this.cards[this.picked ?? 1]; s.play('magic_tap');
    for (const k of this.cards) if (k !== won) void s.to(k, { up: 0 }, 260, 'in'); won.go = 0; await s.to(won, { go: 1 }, 620, 'in'); this.cards = null; s.play('shop_plop'); void s.to(c, { sy: 1 }, 320, 'back', { sy: 0.86 }); s.stars(c.x, c.y, 8); await s.wait(400); return won.leg;
  }
  cardAt(k) { const { s } = this, w = Math.min(s.W * 0.27, s.u * 27), h = w * 0.8, go = k.go || 0, x = s.W / 2 + (k.i - 1) * w * 1.13, y = s.H * 0.5 + (1 - Math.min(1, k.up)) * s.H * 0.6, tx = this.cocoon ? s.X(this.cocoon.x) : x, ty = this.cocoon ? s.Y(this.cocoon.y) : y; return { x: x + (tx - x) * go, y: y + (ty - y) * go - Math.sin(go * Math.PI) * h * 0.4, w: w * (1 - go * 0.75), h: h * (1 - go * 0.75) }; }
  /** Home over everything she drew. Every line sings again as he passes, and she can steer. */
  async fly(b, pick) {
    const { s } = this; this.phase = 'fly'; this.saved = false; void this.say('crawl_fly'); let t = 0, sung = Math.floor(b.x / 6); const all = this.save.ink.map((lines, leg) => lines.flat().map(([x, y]) => ({ x: x + leg * PITCH, y })));
    const near = x => { const leg = clamp(Math.floor((x + EDGE) / PITCH), 0, 5); let best = null; for (const p of all[leg]) if (!best || Math.abs(p.x - x) < Math.abs(best.x - x)) best = p; return best && Math.abs(best.x - x) < 7 ? best : null; };
    if (this.cocoon) void s.to(this.cocoon, { alpha: 0.999 }, 100); this.quiet = 9999;
    await s._hold(dt => {
      t += dt; this.quiet = this.touched ? 0 : this.quiet + dt; const free = this.quiet > 1100, under = near(b.x), goal = free ? { x: b.x - 26, y: (under ? s.up(under.y) : 30) + 13 + Math.sin(t / 420) * 5 } : { x: this.finger.x, y: this.finger.y + 4 }, k = Math.min(1, dt / 420);
      const vx = clamp((goal.x - b.x) * k, -dt * 0.052, dt * 0.052), vy = clamp((goal.y - b.y) * k, -dt * 0.09, dt * 0.09); b.x = clamp(b.x + vx, 2, 6 * PITCH - 6); b.y = clamp(b.y + vy, 6, 110); b.lean = clamp(vx / dt * 9, -0.5, 0.5);
      s.cam += (clamp((b.x - s.span * 0.43) / PITCH, 0, 5 + s.slide) - s.cam) * Math.min(1, dt / 380);
      const step = Math.floor(b.x / 6); if (step !== sung) { sung = step; const p = near(b.x); if (p) { pluck((GROUND - p.y) / 42, 0.1); s.burst(p.x, s.up(p.y), { n: 4, shape: 'star', size: 1.8, up: 18, out: 9, fall: 22, life: 700 }); } }
      for (const f of this.flowers) if (Math.abs(f.x - b.x) < 6 && !f.kissed) { f.kissed = true; f.sway = 1; s.burst(f.x, 16, { n: 10, colors: ['#ff9fb2', '#ffd45c', '#fff6d8'], size: 1.5, up: 26, out: 18, fall: 34 }); }
      if (b.x < 14 && free) return true; return t > 90000 && free && b.x < 60;
    });
    flown(this.save, Date.now(), pick); void saveCrawl(this.save); bus.emit('crawl:flown', { count: this.save.count });
    this.newborn = null; if (this.flock.length >= 8) this.flock.shift(); this.flock.push(Object.assign(b, { home: { x: 24 + (this.save.count * 17) % 60, y: 62 + (this.save.count * 11) % 24 } })); void s.to(b, { size: 11 }, 1500);
    // And somebody new looks out from under the leaves.
    await s.to(this, { inkAlpha: 0 }, 1000); this.inkAlpha = 1; this.baked.fill(null); if (this.cocoon) s.drop(this.cocoon); this.cocoon = null; this.snail = this.bear = this.chellar = null; s.actors = s.actors.filter(a => a.raw); s.cam = 0; this.track = null; this.cat.alpha = 1; this.cat.hole = null; this.begin(true);
  }
  flyer(row, i) { return { x: 0, y: 70, size: 11, seed: i * 2.4 + 1, home: { x: 18 + (i * 23) % 70, y: 58 + (i * 17) % 30 }, art: wings(this.img.butterfly, row.ink, CRAYONS[row.c % 5], row.bow) }; }
  count(n) { this.tally.textContent = String(n); this.tally.classList.remove('is-new'); void this.tally.offsetWidth; this.tally.classList.add('is-new'); }
  /** What to do now: twice at the most, and never over her moving hand. */
  tell(key) { const said = this.told ||= {}; if (this.line || (said[key] || 0) >= 2) return; said[key] = (said[key] || 0) + 1; void this.say(key); }
  say(key) { return Object.hasOwn(PHRASES, key) ? speech.say(key) : Promise.resolve(); }

  // --------------------------------------------------------------- all the time
  /** Touching things while nothing is asked. */
  poke(p) {
    const { s, cat } = this; if (this.cards && this.picked == null) { const i = this.cards.findIndex(k => { const q = this.cardAt(k); return Math.abs(p.x - q.x) < q.w / 2 + 8 && Math.abs(p.y - q.y) < q.h / 2 + 8; }); if (i >= 0) this.picked = i; return; }
    const b = this.flock.find(q => Math.hypot(s.X(q.px ?? -99) - p.x, s.Y(q.py ?? 0) - p.y) < s.u * 8); if (b) { b.loop = 1; s.play('magic_tap'); return; }
    if (this.phase === 'walk' && cat.alpha) { const w = cat.where(); if (Math.hypot(s.X(w.x) - p.x, s.Y(w.up) - p.y) < s.u * 12) { cat.look('happy', 700); s.play('giggle'); } }
  }
  eat(all = false) {
    const { cat, s } = this; if (!this.leaves?.length) return; const p = cat.trail[cat.index(cat.h)]; const at = all ? Infinity : p?.leg === this.leg ? p.w ?? -1 : -1;
    const free = this.L?.free && !all && p?.leg === this.leg;
    for (const f of this.leaves) if (!f.eaten && (free ? Math.hypot(p.x - f.x, p.y - f.y) < BITE : f.w <= at)) { f.eaten = true; cat.look('nibble', 760); s.play('leaf_bite'); s.burst(f.x, s.up(f.y), { n: 9, colors: ['#a9dfb4', '#7cc48d', '#d8f3c8'], size: 1.2, up: 20, out: 16, fall: 60, life: 560 }); cat.grow(this.color(this.leg)); const n = cat.segs.length - 2; this.count(n); this.said = this.say('mkt_count_' + n); }
  }
  tick(dt) {
    const { cat, s } = this; cat.update(dt); this.eat(); this.pan(dt); this.meets(dt); this.fading = this.fading.filter(f => (f.t += dt) < 900); for (const f of this.flowers) f.sway *= 0.985;
    if (this.glow && (this.glow.t += dt) > 1300) this.glow = null; if (this.show && (this.show.t += dt) > this.show.ms + 500) this.show = null;
    const t = s.t; for (const b of this.flock) { b.loop = Math.max(0, (b.loop || 0) - dt / 900); const cx = s.left + b.home.x / s.zoom + Math.sin(t / 2600 + b.seed) * 9, cy = b.home.y + Math.sin(t / 1300 + b.seed * 2) * 5; b.px = cx + Math.sin(b.loop * 6.283) * 7; b.py = Math.min(cy, s.Y(0) / s.u - 12) + (1 - Math.cos(b.loop * 6.283)) * 7; b.lean = Math.cos(t / 2600 + b.seed) * 0.2 + b.loop * 6.283; }
    if (this.phase !== 'draw') return;
    // Help comes from stillness, never while her hand is moving (patience.js).
    if (this.line) { if (this.crawl.lost && !this.line.told) { this.line.told = true; cat.look('idle'); cat.side = 1; } }
    this.wave = Math.max(0, (this.wave || 0) - dt);
    // However far he has come, and whatever of hers is waiting for him: a step on, and help starts again.
    const c = this.crawl, far = this.L.free ? this.save.ink[this.leg].length : c.at + ':' + c.waiting.length;
    if (this.help.tick(dt, this.leg + ':' + far, !!this.line || !cat.there || !!this.show || !!this.nodding || this.sliding)) this.offer();
  }
  /** Upright, only part of a stretch fits. The garden moves when her hand is up, never under it. */
  pan(dt) {
    const { s, cat } = this; if (!s.slide || ['open', 'fly'].includes(this.phase)) return; const leg = Math.min(5, this.leg), head = () => cat.where().x; let goal = null, ease = 300;
    if (this.track) { goal = this.track() - s.span * 0.46; ease = 190; }
    else if (this.phase === 'draw' && !this.line && cat.there) {
      // What she is to draw next is always on the page: a loop goes back over his head before it goes on.
      const x = head(), at = (x - s.left) / s.span, x0 = this.leg * PITCH, { lo, hi } = this.crawl.next || { lo: x - x0, hi: x - x0 };
      if (at > 0.5 || at < 0.08 || x0 + lo < s.left + 3 || x0 + hi > s.left + s.span - 3) this.sliding = true; if (this.sliding) goal = Math.min(x - s.span * 0.2, x0 + lo - 7);
    }
    if (goal == null) return; const to = clamp((goal + EDGE) / PITCH, leg, leg + s.slide + (this.phase === 'walk' && leg < 4 ? 0.08 : 0)); s.cam += (to - s.cam) * Math.min(1, dt / ease); if (this.phase === 'draw' && Math.abs(s.cam - to) < 0.003) { s.cam = to; this.sliding = false; }
  }
  /** On her own way things happen where her line takes him: into the pond, or too near a cat. */
  meets(dt) {
    const { s, cat } = this; if (!this.L?.free || !['draw', 'walk'].includes(this.phase) || cat.there || cat.held) return; const w = cat.spot(cat.h), x = w.x - this.leg * PITCH;
    if (this.L.over === 'pond' && x > 14 && x < 90 && w.y > 47.5) { this.wet = (this.wet || 0) - dt; if (this.wet <= 0) { this.wet = 330; s.splash(w.x, 0, 0.8); cat.look('happy', 500); } }
    const c = this.chellar; if (this.L.over === 'cat' && c && !c.booped && Math.abs(w.x - c.x) < 11 && w.y > 24) { c.booped = true; s.pose(c, this.img.catreach); s.play('meow'); cat.spin = 1; s.stars(w.x, s.up(w.y) + 4, 5); void s.script(async () => { await s.wait(900); s.play('giggle'); s.pose(c, this.img.catlaugh); await s.wait(1500); s.pose(c, this.img.catwow); }); }
  }
  /** First one light runs from him to where it goes next. After that the hand draws it, really: the
   * very next bend of the way. Where no way is drawn it draws some line from him to the flower, a
   * different one each time, because any line will do. */
  offer() {
    const { s, help } = this, c = this.crawl; if (help.shown === 2) this.tell(this.job); if (help.shown === 1) { if (this.L.free) this.wave = 1500; else this.glow = { t: 0, from: c.at, to: Math.min(c.way.length - 1, c.at + 36) }; this.peer(); return; }
    if (!help.hushed) this.peer(); this.wave = 1500;
    if (this.L.free) { const edge = s.left - this.leg * PITCH + s.span - 7, pts = someWay(c.spot, c.end, this.ways = (this.ways || 0) + 1).filter(p => p.x < edge); if (pts.length > 8) this.show = { t: 0, pts, ms: pts.length * 34 + 300 }; return; }
    this.shown++; this.helped = this.helped || this.shown > 1; const from = c.at, to = Math.min(c.way.length - 1, from + Math.round(52 / s.zoom ** 0.6)); this.show = { t: 0, pts: c.way.slice(from, to + 1), ms: (to - from) * 42 + 300 };
  }
  /** A little hop: here I am. */
  peer() { const { s, cat } = this; cat.look('happy', 900); if (!this.help.hushed) s.play('tiny_peep'); void s.script(async () => { await s.to(cat, { big: 1.16 }, 180, 'out'); await s.to(cat, { big: 1 }, 260, 'back'); }); }

  // --------------------------------------------------------------- painting
  /** What stands behind her line: the pond, the snail, the tree, the way itself. */
  under(g) {
    const { s, img } = this, u = s.u, here = i => s.seen(i * PITCH - 30, (i + 1) * PITCH + 30);
    if (here(1) && img.pond) { const w = 86 * s.k, h = w * img.pond.height / img.pond.width; g.drawImage(img.pond, s.X(PITCH + 7), s.ground - h * 0.42, w, h); }
    if (here(2) && this.phase !== 'open') this.friend('chellar', 2, this.img.catwow, 49, 20); if (here(3)) this.friend('bear', 3, this.img.bearsit, 57, 27);
    if (here(5) && img.tree) { const h = (s.up(-1) + 4) * u, w = h * img.tree.width / img.tree.height; g.drawImage(img.tree, s.X(5 * PITCH + 92) - w / 2, s.ground - h + u * 1.5, w, h); }
    if (here(4) || (this.snail && here(5))) this.paintSnail(g);
    for (const f of this.flowers) if (s.seen(f.x - 9, f.x + 9) && f.open > 0.02 && img.flower) { const h = 21 * u * f.open * (this.save.whole?.[f.leg] ? 1.3 : 1); g.save(); g.translate(s.X(f.x), s.ground + u * 1.2); g.rotate(Math.sin(s.t / 260) * 0.16 * f.sway + Math.sin(s.t / 1400 + f.x) * 0.03); g.drawImage(img.flower, -h * 0.436, -h, h * 0.873, h); g.restore(); }
    for (const a of s.actors) if (a.back) s.show(g, a);
    if (this.phase === 'draw') this.paintWay(g);
    g.save(); g.globalAlpha = this.inkAlpha; for (let i = 0; i < LEGS.length; i++) if (s.seen(i * PITCH - 40, (i + 1) * PITCH + 40)) this.paintLines(g, i); else if (this.baked[i] && Math.abs(i - s.cam) > 1.5) this.baked[i] = null; g.restore();
    for (const f of this.fading) { g.save(); g.globalAlpha = 0.8 * (1 - f.t / 900); g.translate(0, (f.t / 900) ** 2 * u * 12); paintPlain(g, this.px(f.leg, f.pts), { color: f.c, width: INK * s.k }); g.restore(); }
    if (this.line && this.crawl?.live) this.paintLive(g);
    if (this.phase === 'draw') this.paintLeaves(g);
  }
  /** Friends who wait where their joke will be. */
  friend(key, leg, image, x, h) { if (this[key] || this.save.leg > leg || (this.leg !== leg && this.leg + 1 !== leg)) return; const s = this.s; this[key] = s.add({ img: image, x: leg * PITCH + x, y: 0, h, z: 6, back: true, shadow: h * 0.32 }); }
  px(leg, pts) { const { s } = this, x0 = leg * PITCH; return pts.map(p => ({ x: s.X(x0 + p.x), y: s.PY(p.y), p: 0.5 })); }

  paintWay(g) {
    const { s } = this, c = this.crawl, way = c.way, x0 = this.leg * PITCH, stage = this.save.level, from = c.at, pt = j => [s.X(x0 + way[j].x), s.PY(way[j].y)]; g.save(); g.lineCap = g.lineJoin = 'round';
    const trace = (a = from, b = way.length - 1) => { g.beginPath(); for (let j = a; j <= b; j += 2) { const [x, y] = pt(j); j === a ? g.moveTo(x, y) : g.lineTo(x, y); } g.lineTo(...pt(b)); };
    // Up in the tree everything is green: a pale path lies behind the guide there.
    if (this.L.food === 'apple' && stage <= DOTS) { trace(); g.strokeStyle = 'rgba(255,250,232,.62)'; g.lineWidth = s.k * 5.6; g.stroke(); }
    if (this.L.free) { /* no way at all: only where he is, and where the flower is */ }
    else if (stage === ROAD) { trace(); g.strokeStyle = 'rgba(94,66,45,.32)'; g.lineWidth = s.k * 7.4; g.stroke(); g.strokeStyle = 'rgba(255,246,222,.92)'; g.lineWidth = s.k * 6.2; g.stroke(); g.setLineDash([s.k * 1.6, s.k * 2.6]); g.strokeStyle = '#d2a56e'; g.lineWidth = s.k * 0.5; g.stroke(); g.setLineDash([]); }
    else if (stage === LINE) { trace(); g.strokeStyle = 'rgba(75,46,36,.62)'; g.lineWidth = s.u * 2.7; g.stroke(); g.strokeStyle = '#fff6de'; g.lineWidth = s.u * 1.75; g.stroke(); }
    else if (stage === DOTS) { for (const j of this.L.dots) if (j >= from) { const [x, y] = pt(j), near = clamp(1.6 - (j - from) / 62, 0, 1); g.globalAlpha = 0.3 + 0.7 * near; g.beginPath(); g.arc(x, y, s.u * (0.85 + 0.6 * near), 0, 7); g.fillStyle = '#fff6de'; g.fill(); g.strokeStyle = '#4b2e24'; g.lineWidth = s.u * 0.45; g.stroke(); } g.globalAlpha = 1; }
    // Where it goes on to: a bud that opens when he gets there.
    const [ex, ey] = pt(way.length - 1), r = s.u * (2.6 + Math.sin(s.t / 380) * 0.35 + (this.wave ? Math.abs(Math.sin(this.wave / 120)) * 1.6 : 0)); if (this.leg < 4) { g.fillStyle = '#ff9fb2'; g.strokeStyle = '#4b2e24'; g.lineWidth = s.u * 0.45; g.beginPath(); g.arc(ex, ey - r, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ffd45c'; g.beginPath(); g.arc(ex, ey - r, r * 0.42, 0, 7); g.fill(); }
    // One light runs ahead of him, once.
    if (this.glow && this.glow.t > 0 && !this.line) { const q = this.glow, v = q.t / 1300, j = Math.round(q.from + (q.to - q.from) * v), a = q.from; g.globalAlpha = Math.min(1, 4 * v, 4 * (1 - v)); const bright = g.globalAlpha; for (let n = 9; n >= 0; n--) { const m = j - n * 2; if (m < a) continue; const [x, y] = pt(m); g.globalAlpha = bright * (1 - n / 11); star(g, x, y, s.k * (2.9 - n * 0.24), s.t / 260 + m * 0.2, n ? '#ffd45c' : '#fffdf6'); } g.globalAlpha = 1; }
    if (this.show) { const q = this.show, v = clamp((q.t - 200) / q.ms, 0, 1), j = Math.round((q.pts.length - 1) * v), on = i => [s.X(x0 + q.pts[i].x), s.PY(q.pts[i].y)], [x, y] = on(j); g.globalAlpha = q.t > q.ms ? Math.max(0, 1 - (q.t - q.ms) / 500) : 1; g.beginPath(); for (let i = 0; i <= Math.max(1, j); i++) i ? g.lineTo(...on(i)) : g.moveTo(...on(i)); g.strokeStyle = this.color(this.leg); g.setLineDash([1, s.k * 2.2]); g.lineWidth = s.k * 1.2; g.stroke(); g.setLineDash([]); const h = s.u * 11; if (this.img.hand) g.drawImage(this.img.hand, x - h * 0.4, y - h * 0.18, h, h); }
    g.restore();
  }
  paintLeaves(g) {
    const { s } = this, h = s.u * 9; const art = this.img[this.L.food] || this.img.leaf, wide = art ? art.width / art.height : 1; for (const f of this.leaves) if (!f.eaten) { g.save(); g.translate(s.X(f.x), s.PY(f.y)); g.fillStyle = 'rgba(255,253,246,.8)'; g.beginPath(); g.arc(0, 0, h * 0.62, 0, 7); g.fill(); const shake = f.shake > 0.02 ? Math.sin(s.t / 38) * 0.45 * f.shake : 0; f.shake = (f.shake || 0) * 0.95; g.rotate(Math.sin(s.t / 700 + f.t) * 0.12 + 0.2 + shake); const k = 1 + Math.sin(s.t / 480 + f.t) * 0.04 + (f.shake || 0) * 0.3; g.scale(k, k); if (art) g.drawImage(art, -h * wide * 0.5, -h * 0.5, h * wide, h); g.restore(); }
  }
  paintLive(g) { const l = this.crawl.live, on = this.line.kind === 'on' && !l.dizzy, pts = this.px(this.leg, l.pts); paintPlain(g, pts, { color: '#fffdf6', width: (INK + 0.7) * this.s.k }); paintInk(g, pts, { color: on ? this.color(this.leg) : '#a48f7d', width: INK * this.s.k, kind: 'crayon', seed: this.save.ink[this.leg].length + 1 }); }
  /** Her kept lines, one picture for each screen of the garden. */
  paintLines(g, leg) {
    const { s, save } = this, lines = save.ink[leg], own = save.own[leg], wait = leg === save.leg ? save.wait : []; if (!lines.length && !own.length && !wait.length) return; const W = PITCH * s.k, pad = W * 0.08, H = Math.min(s.H, s.ground + 9 * s.ky), q = Math.min(1.5, s.dpr) * (Math.abs(s.cam - leg) < 0.95 ? 1 : 0.72);
    const bake = bow => {
      const c = Object.assign(document.createElement('canvas'), { width: Math.round((W + pad * 2) * q), height: Math.round(H * q) }), x = c.getContext('2d'); if (!x) return null; x.scale(q, q); const spot = ([px, py]) => ({ x: (px + EDGE) * s.k + pad, y: s.PY(py), p: 0.5 });
      [...[...lines, ...wait].map(l => [l, this.color(leg)]), ...own.map((l, i) => [l, CRAYONS[(leg + i + 2) % 6]])].forEach(([l, color], i) => { const pts = l.map(spot), all = bow && i < lines.length; paintPlain(x, pts, { color: '#fffdf6', width: (INK + (all ? 1.1 : 0.7)) * s.k }); wax(x, pts, INK * s.k, color, all, i + 1); }); return c;
    };
    const bow = this.bow?.leg === leg ? this.bow : null; this.baked[leg] ||= bake(!!save.whole?.[leg] && !bow); if (!this.baked[leg]) return;
    const shift = leg === 4 && this.snail ? this.snail.dx : 0; const left = s.X(leg * PITCH - EDGE + shift) - pad; g.drawImage(this.baked[leg], left, 0, W + pad * 2, H);
    // The colours come into it with the tune, from him to the flower.
    if (bow && bow.x > 0 && (bow.art ||= bake(true))) { g.save(); g.beginPath(); g.rect(left, 0, s.X(leg * PITCH + bow.x + shift) - left, H); g.clip(); g.drawImage(bow.art, left, 0, W + pad * 2, H); g.restore(); }
  }
  /** Somebody asleep under the round way. Her spiral is the shell. */
  paintSnail(g) {
    const { s } = this, n = this.snail ||= { dx: 0, awake: this.save.leg > 4, up: this.save.leg > 4 ? 1 : 0 }; if (this.save.leg > 4 && this.phase === 'open') return; const x = p => s.X(4 * PITCH + put(p) + n.dx), y = py => s.PY(py), k = s.k, up = n.up || 0, breathe = Math.sin(s.t / 700) * 0.5 + Math.sin(s.t / 40) * (n.poke = (n.poke || 0) * 0.95) * 1.6;
    g.save(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#4b2e24'; g.lineWidth = Math.max(3, s.u * 0.6); const ink = this.save.ink[4].flat(), walking = n.awake ? Math.sin(s.t / 170) * 1.1 : 0;
    if (ink.length && this.save.leg > 4) { const ring = ink.slice(Math.max(0, ink.findIndex(p => p[0] > put(60)))), xs = ring.map(p => p[0]), ys = ring.map(p => p[1]), l = Math.min(...xs), r = Math.max(...xs), top = Math.min(...ys), low = Math.max(...ys); g.fillStyle = wash(this.color(4)); g.beginPath(); g.ellipse(s.X(4 * PITCH + (l + r) / 2 + n.dx), y((top + low) / 2), (r - l) / 2 * k, (low - top) / 2 * s.ky, 0, 0, 7); g.globalAlpha = this.inkAlpha; g.fill(); g.globalAlpha = 1; }
    g.fillStyle = '#ffdf9e'; const hx = 88 + up * 3 + walking * 0.4, hy = 45 - up * 13 + breathe; g.beginPath(); g.moveTo(x(20 - walking), y(56)); g.quadraticCurveTo(x(34), y(50.5), x(55), y(51.5)); g.quadraticCurveTo(x(78), y(53), x(hx - 6.5), y(hy + 1)); g.arc(x(hx), y(hy), 6.6 * k, Math.PI, Math.PI * 0.35); g.quadraticCurveTo(x(92), y(56), x(84), y(56.5)); g.closePath(); g.fill(); g.stroke();
    for (const d of [-2.4, 2.8]) { const ex = x(hx + d + up * d * 0.5), ey = y(hy) - 6 * k - (1.5 + up * 7) * k; g.beginPath(); g.moveTo(x(hx + d * 0.7), y(hy) - 5.6 * k); g.lineTo(ex, ey); g.stroke(); g.fillStyle = n.awake ? '#fffdf6' : '#ffdf9e'; g.beginPath(); g.arc(ex, ey, 2 * k, 0, 7); g.fill(); g.stroke(); g.beginPath(); if (n.awake) { g.fillStyle = '#4b2e24'; g.arc(ex + k * 0.4, ey, 0.95 * k, 0, 7); g.fill(); } else { g.arc(ex, ey - 0.3 * k, 1.1 * k, 0.3, 2.84); g.stroke(); } }
    g.beginPath(); g.arc(x(hx + 1.6), y(hy) + 1.2 * k, (n.awake ? 2.2 : 1.3) * k, 0.25, n.awake ? 2.7 : 2.2); g.stroke(); g.fillStyle = 'rgba(255,140,140,.5)'; g.beginPath(); g.arc(x(hx + 4), y(hy) + 0.6 * k, 1.2 * k, 0, 7); g.fill();
    if (!n.awake) { const v = s.t / 1700 % 1; g.globalAlpha = Math.sin(v * Math.PI) * 0.9; g.lineWidth = s.u * 0.5; g.strokeStyle = '#fffdf6'; const zx = x(hx + 5 + v * 5), zy = y(hy) - (9 + v * 11) * k, z = (1.4 + v * 1.6) * k; g.beginPath(); g.moveTo(zx, zy); g.lineTo(zx + z, zy); g.lineTo(zx, zy + z * 1.1); g.lineTo(zx + z, zy + z * 1.1); g.stroke(); } g.restore();
  }
  /** In front of everything: the night, and wings. */
  over(g) {
    const { s } = this; if (this.night > 0) { g.save(); g.globalAlpha = this.night * 0.62; g.fillStyle = '#1d2450'; g.fillRect(0, 0, s.W, s.H); g.globalAlpha = this.night; g.fillStyle = '#fff6d8'; for (let i = 0; i < 34; i++) { const x = (i * 137.5) % s.W, y = (i * 71.3) % (s.ground * 0.72), r = 1.4 + (i % 3) + Math.sin(s.t / 300 + i) * 0.8; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } if (this.img.moon) { const h = s.u * 30, w = h * this.img.moon.width / this.img.moon.height; g.drawImage(this.img.moon, s.W * 0.2, s.u * 10 - (1 - this.night) * s.u * 34, w, h); } g.restore(); }
    for (const k of this.cards || []) if (k.up > 0.01 && k.art) { const q = this.cardAt(k), r = q.w * 0.12; g.save(); g.translate(q.x, q.y); g.rotate(Math.sin(s.t / 500 + k.i) * 0.03); g.fillStyle = '#fffdf6'; g.strokeStyle = '#4b2e24'; g.lineWidth = Math.max(2, s.u * 0.55); g.beginPath(); g.roundRect ? g.roundRect(-q.w / 2, -q.h / 2, q.w, q.h, r) : g.rect(-q.w / 2, -q.h / 2, q.w, q.h); g.fill(); g.stroke(); g.drawImage(k.art, -q.w * 0.42, -q.h * 0.4, q.w * 0.84, q.h * 0.8); g.restore(); }
    for (const b of this.flock) if (b.px != null) this.paintWings(g, b, b.px, b.py, 1);
    if (this.newborn) this.paintWings(g, this.newborn, this.newborn.x, this.newborn.y, 0.8);
    if (this.ring) { const r = s.u * (4 + (s.t / 900 % 1) * 5); g.save(); g.globalAlpha = 1 - s.t / 900 % 1; g.lineWidth = s.u * 1; g.strokeStyle = '#ffd45c'; g.beginPath(); g.arc(s.X(this.ring.x), s.Y(this.ring.y), r, 0, 7); g.stroke(); g.restore(); }
  }
  paintWings(g, b, x, y, quick) {
    if (!b.art) return; const { s } = this, w = b.size * s.u, h = w * b.art.height / b.art.width, flap = 0.38 + 0.62 * Math.abs(Math.cos(s.t / (150 * quick) + b.seed));
    g.save(); g.translate(s.X(x), s.Y(y) + Math.sin(s.t / 150 + b.seed) * w * 0.03); g.rotate(b.lean || 0); g.scale(flap, 1); g.drawImage(b.art, -w / 2, -h / 2, w, h); g.restore();
  }

  async leave() { if (this.line) this.settleLine(); await saveCrawl(this.save); return true; }
  destroy() { this.alive = false; cancelAnimationFrame(this.raf); cancelAnimationFrame(this.fit); this.watch?.disconnect(); this.pen?.destroy?.(); this.s?.clear(); this.home?.destroy?.(); this.mute?.destroy?.(); try { speech.cancel(); } catch { /* quiet */ } this.root?.remove(); }
}
/** A little star with a soft edge, for the light that shows him the way. */
function star(g, x, y, r, turn, color) { g.save(); g.translate(x, y); g.rotate(turn); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? r * 0.5 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fillStyle = color; g.fill(); g.strokeStyle = '#e59a1c'; g.lineJoin = 'round'; g.lineWidth = r * 0.16; g.stroke(); g.restore(); }
/** Her line in its own crayon, or as the rainbow it is when she drew it in one go. */
function wax(g, pts, width, color, bow, seed = 1) {
  if (!bow) { paintInk(g, pts, { color, width, kind: 'crayon', seed }); return; }
  for (let j = 0, n = 0; j < pts.length - 1; j += 6, n++) paintInk(g, pts.slice(j, j + 7), { color: BOW[n % BOW.length], width: width * 1.25, kind: 'crayon', seed: seed + n });
}
/** One of her lines, small, to choose from. */
function tag(ink, color, bow) {
  const c = Object.assign(document.createElement('canvas'), { width: 336, height: 256 }), g = c.getContext('2d'), pts = (ink || []).flat(); if (!g || !pts.length) return c; const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min(300 / Math.max(8, x1 - x0), 220 / Math.max(8, y1 - y0));
  for (const line of ink) wax(g, line.map(([x, y]) => ({ x: 168 + (x - (x0 + x1) / 2) * k, y: 128 + (y - (y0 + y1) / 2) * k, p: 0.5 })), 13, color, bow, 2); return c;
}
/** Painted wings with her own line on them, the same on both sides. */
function wings(img, ink, color, bow) {
  if (!img) return null; const w = 440, h = Math.round(w * img.height / img.width), canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = canvas.getContext('2d'); if (!g) return null;
  g.drawImage(img, 0, 0, w, h); const pts = (ink || []).flat(), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); if (!pts.length) return canvas;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min(w * 0.4 / Math.max(8, x1 - x0), h * 0.42 / Math.max(8, y1 - y0));
  g.save(); g.globalCompositeOperation = 'source-atop';
  for (const side of [-1, 1]) { g.save(); g.translate(w / 2 + side * w * 0.27, h * 0.4); g.scale(side, 1); g.rotate(-0.42); for (const line of ink) { const at = line.map(([x, y]) => ({ x: (x - (x0 + x1) / 2) * k, y: (y - (y0 + y1) / 2) * k * 1.15, p: 0.5 })); paintPlain(g, at, { color: '#fffdf6', width: 17 }); wax(g, at, 10, color, bow, 3); } g.restore(); }
  g.restore();
  // His face and body stay in front of his wings.
  g.save(); g.beginPath(); g.ellipse(w * 0.499, h * 0.415, w * 0.147, h * 0.19, 0, 0, 7); g.ellipse(w * 0.499, h * 0.76, w * 0.072, h * 0.24, 0, 0, 7); g.rect(w * 0.3, 0, w * 0.4, h * 0.24); g.clip(); g.drawImage(img, 0, 0, w, h); g.restore(); return canvas;
}

let game = null;
export const caterpillar = {
  id: 'caterpillar',
  async mount(host) { game = new Garden(host); await game.start(); },
  unmount() { game?.destroy(); game = null; },
  async beforeLeave() { return game ? game.leave() : true; },
  async beforeBreak() { return this.beforeLeave(); },
  busy() { return !!game?.line || ['walk', 'wrap', 'fly'].includes(game?.phase); },
  onBack() { if (!game?.line) void router.go('map', {}, { dir: 'right' }); },
  get room() { return game; },
};
export default caterpillar;
