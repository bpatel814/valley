// room.js - The caterpillar's long day (route `caterpillar`).
//
// He can only walk where she draws. Six stretches lie side by side in one garden: hills,
// waves, a zigzag, loops, a sleeping snail's shell and the way up the tree. Every leaf on the
// way makes him one bit longer. At the top all twenty of him are counted into the cocoon, and
// what comes out has her loops on its wings and flies home over every line she drew.
//
// Nothing is marked. A line from the wrong end finds nobody there to walk it; a scribble
// makes him dizzy. Lines up in the sky, out of his way, are hers and simply stay.
import router, { homeButton, muteButton } from '../../world/router.js';
import { PenInput } from '../../engine/pen.js';
import settings from '../../state/settings.js';
import bus from '../../world/bus.js';
import sfx, { context as soundContext, effectsInput, isMuted } from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import { PHRASES } from '../../data/phrases.js';
import { picture } from '../along/stage.js';
import { wash } from '../along/puppet.js';
import { CRAYONS } from '../along/pictures.js';
import { paintInk, paintPlain } from '../ink-paint.js';
import { Land } from './land.js';
import { Crawler } from './crawler.js';
import { Crawl, inTheWay, thin, tune } from './crawl.js';
import { LEGS, GROUND, PITCH, START, WIDE } from './paths.js';
const put = x => START + (x - 3) * WIDE;     // a spot of a path as it was drawn up in paths.js
import { ROAD, LINE, DOTS, loadCrawl, saveCrawl, walked, flown } from './save.js';

const ART = {
  leaf: 'ui/leaf_badge', hand: 'ui/hand', pond: 'next/draw/pond', fish: 'riverlight/fish', tree: 'next/crawl/tree', flower: 'props/counting-flower', moon: 'riverlight/moon',
  bear: 'riverlight/bear-wow', bearsit: 'riverlight/bear-sit', bearlaugh: 'riverlight/bear-laugh', cat: 'riverlight/cat-crouch', catwow: 'riverlight/cat-wow', catleap: 'riverlight/cat-leap', catlaugh: 'riverlight/cat-laugh',
  cocoon: 'characters/cocoon', open: 'characters/cocoon_open', butterfly: 'characters/butterfly_open',
};
const EDGE = 3.2, INK = 1.2;          // her line, in hundredths of the page
const LIGHT_MS = 5000, SHOW_MS = 12500;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19];
const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function dress() {
  let link = document.querySelector('link[href*="css/next/crawl.css"]');
  if (link) return link.sheet ? Promise.resolve() : new Promise(done => { link.addEventListener('load', done, { once: true }); link.addEventListener('error', done, { once: true }); });
  link = Object.assign(el('', 'link'), { rel: 'stylesheet', href: './css/next/crawl.css' }); const ready = new Promise(done => { link.onload = link.onerror = done; }); document.head.append(link); return ready;
}
/** One soft plucked note, as high as her line is there. */
function pluck(high, loud = 0.13) {
  const c = soundContext(), out = effectsInput(); if (!c || !out || isMuted() || c.state !== 'running') return;
  const f = 330 * 2 ** (SCALE[Math.round(clamp(high, 0, 1) * (SCALE.length - 1))] / 12), t = c.currentTime + 0.005;
  for (const [mult, level, type] of [[1, 1, 'triangle'], [2, 0.28, 'sine'], [4.02, 0.08, 'sine']]) { const o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.value = f * mult; v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(loud * level, t + 0.008); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.62 / mult ** 0.4); o.connect(v).connect(out); o.start(t); o.stop(t + 0.7); }
}

class Garden {
  constructor(host) { this.host = host; this.alive = true; this.phase = 'open'; this.fading = []; this.baked = LEGS.map(() => null); this.quiet = 0; this.hints = 0; this.taps = 0; this.night = 0; this.inkAlpha = 1; this.img = {}; this.flowers = []; this.flock = []; }
  color(leg) { return CRAYONS[(leg + this.save.count) % CRAYONS.length]; }

  async start() {
    const [save] = await Promise.all([loadCrawl(), dress()]); if (!this.alive) return; this.save = save;
    const root = this.root = el('cg'); root.dataset.ready = 'false'; this.canvas = el('cg-land', 'canvas'); this.canvas.setAttribute('aria-label', 'The garden: draw a line for the caterpillar to walk on');
    this.tally = el('cg-tally'); this.tally.setAttribute('aria-hidden', 'true'); this.home = homeButton(); this.mute = muteButton(); root.append(this.canvas, this.tally, this.home, this.mute); this.host.append(root);
    const s = this.s = new Land(this.canvas, { calm: calm(), play: name => { if (this.alive) { try { sfx.play(name, this.phase === 'draw' ? undefined : 'ending'); } catch { /* quiet is fine */ } } } });
    const cat = this.cat = new Crawler(s); s.onfit = () => { cat.measure(); this.baked.fill(null); };
    this.fitNow(); await Promise.all([s.place(), cat.load(), ...Object.entries(ART).map(async ([k, f]) => { this.img[k] = await picture(f); })]); if (!this.alive) return;
    s.behind = g => this.under(g); s.before = g => this.over(g); s.tick = dt => this.tick(dt);
    s.add({ z: 5, draw: () => cat.draw(s.ctx), x: 0 }).raw = true;
    this.pen = new PenInput(this.canvas, { allowFinger: !settings.get()?.penOnly, onStrokeStart: p => this.down(p), onStrokeMove: p => this.move(p), onStrokeEnd: () => this.lift() });
    this.watch = new ResizeObserver(() => { cancelAnimationFrame(this.fit); this.fit = requestAnimationFrame(() => this.fitNow()); }); this.watch.observe(root);
    this.flock = save.flock.map((b, i) => this.flyer(b, i));
    this.begin(true); this.prior = performance.now(); this.beat = t => { if (!this.alive) return; s.frame(t - this.prior); this.prior = t; this.raf = requestAnimationFrame(this.beat); }; this.raf = requestAnimationFrame(this.beat); root.dataset.ready = 'true';
  }
  fitNow() { const W = this.root?.clientWidth, H = this.root?.clientHeight; if (!W || !H) return; if (this.pen?.activeId != null && (W !== this.s.W || H !== this.s.H)) this.lift(); this.s.layout(W, H, { x: 0, y: 0, w: W, h: H }); }

  // --------------------------------------------------------------- one stretch
  begin(first = false) {
    const { save, cat, s } = this, leg = this.leg = save.leg; this.helped = false; this.misses = 0; this.hints = 0; this.quiet = 0; this.shown = 0;
    if (leg >= LEGS.length) { this.settle(LEGS.length - 1, true); s.cam = LEGS.length - 1; this.phase = 'wrap'; void s.script(() => this.wrap()); return; }
    if (first) { this.settle(leg); s.cam = leg; }
    const L = LEGS[leg], x0 = leg * PITCH; this.crawl = new Crawl(L.points, { stage: save.level, reach: L.reach, at: save.at, spot: save.spot && { x: save.spot[0], y: save.spot[1] } });
    this.leaves = L.leaves.map((u, i) => { const w = Math.round(u * (L.points.length - 1)), p = L.points[w]; return { i, w, x: x0 + p.x, y: p.y, eaten: w <= save.at && save.at > 0, t: Math.random() * 9 }; });
    this.phase = 'draw'; this.glow = { t: -500, from: this.crawl.at, to: Math.min(L.points.length - 1, this.crawl.at + 46) };
    if (first && leg === 0 && !save.at) void s.script(() => this.hatch());
  }
  /** Everything as it was when she left: what he has eaten, and her line under him. */
  settle(leg, whole = false) {
    const { save, cat } = this, x0 = leg * PITCH, L = LEGS[leg]; cat.trail = []; cat.segs.length = 2; cat.hole = null; cat.held = false;
    for (let i = 0; i < leg; i++) for (let k = 0; k < 3; k++) cat.grow(this.color(i));
    for (const u of L.leaves) if (whole || (save.at && Math.round(u * (L.points.length - 1)) <= save.at)) cat.grow(this.color(leg)); for (const a of cat.segs) a.pop = 1;
    for (let x = -92; x <= START; x += 2.5) cat.push(x0 + x, GROUND);
    const walkedInk = save.ink[leg]; if (walkedInk.length) for (const line of walkedInk) for (const [x, y] of line) cat.push(x0 + x, y); else if (whole) for (const p of L.points) cat.push(x0 + p.x, p.y);
    cat.h = cat.end; this.flowers = LEGS.slice(0, whole ? 5 : leg).map((_l, i) => this.flower(i, 1));
  }
  async hatch() { const { cat, s } = this; cat.alpha = 1; cat.h = Math.max(0, cat.end - s.W * 0.28); cat.look('happy', 1500); await s.wait(1300); s.play('tiny_peep'); }
  flower(leg, open = 0) { const e = LEGS[leg].points.at(-1); return { leg, x: leg === 4 ? leg * PITCH + 92 : leg * PITCH + e.x + 4, open, sway: 0 }; }

  // --------------------------------------------------------------- her line
  here(p) { const q = this.s.at(p.x, p.y); return { x: q.x - this.leg * PITCH, y: q.py }; }
  down(p) {
    this.taps++; this.finger = this.s.at(p.x, p.y); this.touched = true; if (this.phase !== 'draw') { this.poke(p); return; }
    const kind = this.crawl.down(this.here(p)), { cat } = this; this.quiet = 0; this.show = null; this.line = { kind, done: 0 }; bus.emit('stroke:start', { x: p.x, y: p.y, v: 0 });
    if (kind === 'on') { cat.look('happy', 700); sfx.play('ink_touch'); } else cat.side = this.finger.x < cat.where().x ? -1 : 1;
  }
  move(p) {
    this.finger = this.s.at(p.x, p.y); if (!this.line || this.phase !== 'draw') return;
    this.crawl.move(this.here(p)); this.follow(); bus.emit('stroke:move', { x: p.x, y: p.y, v: p.v || 0 });
  }
  /** He sets off along whatever of it he may walk. */
  follow() {
    const l = this.crawl.live, line = this.line, x0 = this.leg * PITCH; if (!l || !line || line.kind !== 'on') return;
    if (l.dizzy) { if (!line.dizzy) { line.dizzy = true; const t = this.cat.trail; if (line.done) t.length = Math.max(1, t.length - line.done); this.cat.spin = 1; this.cat.look('sleepy', 1100); this.misses++; this.s.play('boing'); const w = this.cat.where(); this.s.stars(w.x, w.up + 6, 6); } return; }
    while (line.done < l.good) { const q = l.pts[line.done++]; this.cat.push(x0 + q.x, q.y, this.crawl.at, this.leg); }
    if (this.crawl.done) this.arrived();
  }
  lift() {
    this.touched = false; bus.emit('stroke:end', {}); if (!this.line || this.phase !== 'draw') { this.line = null; return; } this.settleLine();
  }
  settleLine() {
    const { save } = this, leg = this.leg, line = this.line; this.follow(); if (this.phase !== 'draw') return; const r = this.crawl.up(); this.line = null; this.quiet = 0; if (!r) return;
    if (r.pts.length > 1) this.keepLine(leg, r.pts);
    const sky = r.kind === 'away' && r.rest.length > 1 && !inTheWay(r.rest, LEGS[leg].points, this.crawl.at);
    // Up in the sky, out of his way: hers. It stays, it buys nothing and it costs nothing.
    if (sky) { if (save.own[leg].length < 40) { save.own[leg].push(thin(r.rest).map(q => [q.x, q.y])); this.baked[leg] = null; this.s.play('pop'); } }
    else {
      if (r.rest.length > 5) this.fading.push({ leg, pts: r.rest, t: 0, c: line.dizzy ? '#b9a08c' : '#c9b9a6' });
      if (r.gained > 6) this.hints = 0; else if (r.kind !== 'dizzy' && r.rest.length > 5) { this.misses++; if (line.kind === 'end') this.puzzled(); }
    }
    save.at = this.crawl.at; save.spot = this.crawl.at ? [this.crawl.spot.x, this.crawl.spot.y] : null; void saveCrawl(save);
  }
  keepLine(leg, pts) { this.save.ink[leg].push(thin(pts).map(q => [q.x, q.y])); this.baked[leg] = null; }
  /** She drew from the flower to him. Nobody is there. He looks, and waits. */
  puzzled() { const { s, cat } = this; if (this.nodding) return; this.nodding = true; void s.script(async () => { s.play('squeak'); cat.side = 1; for (let i = 0; i < 4; i++) await s.to(cat, { nod: i % 2 ? 0.22 : -0.22 }, 110); await s.to(cat, { nod: 0 }, 90); this.nodding = false; this.glow = { t: 0, from: this.crawl.at, to: Math.min(this.crawl.way.length - 1, this.crawl.at + 34) }; }); }

  arrived() {
    const { save } = this, leg = this.leg, r = this.crawl.up(); this.line = null; this.phase = 'walk'; if (r?.pts.length > 1) this.keepLine(leg, r.pts); const helped = this.helped || this.misses >= 4;
    const next = JSON.parse(JSON.stringify(save)); walked(next, { helped }); Object.assign(save, next, { leg: leg + 1, at: 0, spot: null }); void saveCrawl(save); bus.emit('crawl:walked', { leg, helped }); void this.s.script(() => this.payoff(leg));
  }

  // --------------------------------------------------------------- what her line does
  async payoff(leg) {
    const { s, cat } = this, id = LEGS[leg].id, x0 = leg * PITCH; await s.until(() => cat.there, 6000); this.eat(true);
    const f = leg === 4 || leg === 5 ? null : this.flower(leg); if (f) { this.flowers.push(f); void s.to(f, { open: 1 }, 620, 'back'); s.play('magic_tap'); } cat.look('cheer', 1500);
    await this.sing(leg); if (this[id]) await this[id](x0);
    if (leg + 1 >= LEGS.length) { this.leg = leg + 1; this.phase = 'wrap'; await this.wrap(); return; }
    // On along the road, and her garden goes with him.
    if (id !== 'spiral') { const e = cat.trail.at(-1); for (let x = e.x + 2; x < x0 + PITCH + START; x += 2) cat.push(x, GROUND - (GROUND - e.y) * Math.max(0, 1 - (x - e.x) / 8)); await s.to(s, { cam: leg + 1 }, 1250); }
    cat.forget(); this.begin();
  }
  /** Her line is a tune: high where she went high. */
  async sing(leg) {
    const { s } = this, pts = this.save.ink[leg].flat().map(([x, y]) => ({ x, y })), x0 = leg * PITCH;
    for (const n of tune(pts, 12)) { pluck(n.high); s.burst(x0 + n.x, s.up(n.y), { n: 3, shape: 'star', size: 1.7, up: 16, out: 10, fall: 22, life: 620 }); await s.wait(s.calm ? 70 : 105); } await s.wait(180);
  }
  async waves(x0) {
    const { s, cat } = this, fish = s.add({ img: this.img.fish, x: x0 + 8, y: -6, h: 15, z: 4, from: 'middle' }); cat.look('happy', 2600); s.splash(x0 + 8, 0, 1.2);
    for (let i = 0; i < 3; i++) { const from = fish.x; s.play('slide_up'); let t = 0; await s._hold(dt => { t += dt; const u = Math.min(1, t / 640); fish.x = from + 26 * u; fish.y = -4 + (s.calm ? 20 : 46) * 4 * u * (1 - u) * 0.9; fish.rot = (u - 0.5) * 1.5; return u >= 1; }); s.splash(fish.x, 0, 1.4); await s.wait(130); } s.drop(fish);
  }
  async zigzag(x0) {
    const { s, cat } = this, c = this.chellar || s.add({ img: this.img.cat, x: x0 + 52, y: 0, h: 21, z: 6, shadow: 9 }); this.chellar = null; c.back = false; s.pose(c, this.img.cat); for (let i = 0; i < 4; i++) await s.to(c, { rot: i % 2 ? 0.05 : -0.05 }, 90); s.play('meow'); s.pose(c, this.img.catleap, false);
    // Boing, boing, down every point of it, and flat on his back beside the caterpillar.
    for (const [x, py] of [[59, 46], [73, 14], [88, 44]]) { await s.hop(c, { x: x0 + put(x), y: s.up(py) }, { ms: 380, high: 14 }); s.play('boing'); } await s.hop(c, { x: x0 + 82, y: 0 }, { ms: 340, high: 10 }); s.pose(c, this.img.catlaugh); s.play('giggle'); cat.look('happy', 1400); await s.to(c, { sy: 1 }, 260, 'back', { sy: 0.8 }); await s.wait(500);
  }
  /** Again! All the way back, backwards, and down it like a rollercoaster. */
  async loops(x0) {
    const { s, cat } = this, i = cat.trail.findIndex(p => p.leg === 3 || p.x >= x0 + 8), from = cat.trail[Math.max(0, i)]?.s || 0, end = cat.end, b = this.bear; cat.held = true; if (b) s.pose(b, this.img.bear);
    s.play('slide_up'); await s.to(cat, { h: from }, 1150, 'both'); await s.wait(260); cat.rest = 'cheer'; cat.look('cheer'); cat.big = 1.12; s.play('whoosh'); let last = 0;
    let t = 0; await s._hold(dt => { t += dt; const u = Math.min(1, t / (s.calm ? 2600 : 1900)); cat.h = from + (end - from) * (u < 0.12 ? u * u / 0.24 : 0.06 + (u - 0.12) * 0.94 / 0.88); if (Math.floor(u * 3.4) > last) { last = Math.floor(u * 3.4); s.play('whoosh'); } if (Math.random() < 0.4) { const w = cat.where(); s.burst(w.x, w.up, { n: 1, shape: 'star', size: 1.5, up: 8, out: 8, fall: 14, life: 480 }); } return u >= 1; });
    cat.held = false; cat.big = 1; cat.rest = 'idle'; if (b) { s.pose(b, this.img.bearlaugh); void s.hop(b, {}, { high: 6 }); } s.play('giggles'); cat.look('happy', 1400); await s.wait(900);
  }
  /** It was never a round hill. It was somebody's house, and now she is awake. */
  async spiral(x0) {
    const { s, cat } = this, snail = this.snail; cat.spin = 1; cat.look('sleepy', 1200); s.play('boing'); await s.wait(700); snail.awake = true; s.play('pop'); snail.up = 0; await s.to(snail, { up: 1 }, 520, 'back'); await s.wait(420); cat.look('cheer', 3000);
    cat.held = true; const far = PITCH - 63, trail = cat.trail.filter(p => p.x > x0 - 8), base = trail.map(p => p.x); let t = 0; const w0 = s.cam;
    s.play('patter'); await s._hold(dt => { t += dt; const u = Math.min(1, t / 3200), v = u * u * (3 - 2 * u); snail.dx = far * v; trail.forEach((p, i) => { p.x = base[i] + snail.dx; }); s.cam = w0 + v; if (Math.floor(t / 560) !== Math.floor((t - dt) / 560)) s.play('squeak'); return u >= 1; });
    // Down he hops, all of him, and the snail backs away the way she came.
    const e = cat.trail.at(-1), to = x0 + PITCH + START; for (let i = 1; i <= 26; i++) { const u = i / 26; cat.push(e.x + (to - e.x) * u, e.y + (GROUND - e.y) * u - 34 * u * (1 - u)); } cat.held = false; s.play('whoosh'); await s.until(() => cat.there, 3000); await s.wait(260);
    // The rest of him comes down off the shell with a bump, all in a row.
    const T = cat.trail, was = T.map(p => ({ x: p.x, y: p.y, s: p.s })), end = cat.end, rest = was.map(p => to - (end - p.s) / s.k); let q = 0; s.play('patter');
    await s._hold(dt => { q += dt; const u = Math.min(1, q / 520), v = u * u; T.forEach((p, i) => { p.x = was[i].x + (rest[i] - was[i].x) * v; p.y = was[i].y + (GROUND - was[i].y) * v; }); for (let i = 1; i < T.length; i++) T[i].s = T[i - 1].s + cat._d(T[i - 1], T[i]); cat.h = cat.end; return u >= 1; }); s.play('shop_plop'); s.play('squeak');
    await s.to(snail, { dx: far - 60 }, 1500, 'in');
  }

  // --------------------------------------------------------------- twenty of him
  async wrap() {
    const { s, cat } = this, x0 = 5 * PITCH; this.leaves = []; await s.until(() => cat.there, 4000); const e = cat.trail.at(-1), hang = { x: x0 + 91, y: 15 };
    for (let i = 1; i <= 8; i++) cat.push(e.x + (hang.x - e.x) * i / 8, e.y + (hang.y - e.y) * i / 8); const c = this.cocoon = s.add({ img: this.img.cocoon, x: hang.x, y: s.up(hang.y), h: 38, z: 6, from: 'middle', sx: 0.3, sy: 0.3 }); c.hang = hang; s.play('pop'); void s.to(c, { sx: 0.45, sy: 0.45 }, 500, 'back');
    await s.until(() => cat.there, 3000); cat.held = true; cat.hole = cat.h - s.u * 4; cat.look('sleepy'); s.play('sleep_yawn'); await s.wait(700); await s.to(cat, { h: cat.hole + 3 + cat.R * 0.2 }, 520); s.play('pop');
    const n = cat.segs.length; this.ask = cat.segs[0];
    for (let i = 1; i <= n; i++) {
      // Her touch sends the next one in. Without it they go by themselves, a little slower.
      cat.lit = i - 1; const taps = this.counted ?? this.taps; await s.until(() => this.taps > taps, i === 1 ? 2600 : 420); this.counted = this.taps > taps ? taps + 1 : null;
      void s.to(cat, { h: cat.hole + cat.R * 1.5 + (i - 0.35) * cat.gap }, 260, 'out'); this.count(i); s.play('shop_plop'); const k = 0.45 + 0.55 * i / n; void s.to(c, { sx: k, sy: k }, 300, 'back');
      const said = this.say('gu_count_' + i); await s.wait(300); let over = false; void said.then(() => { over = true; }); await s.until(() => over || this.taps > (this.counted ?? this.taps), 1300);
    }
    cat.lit = null; cat.alpha = 0; await s.wait(500);
    // Night, and morning.
    s.play('pillow_snore'); await s.to(this, { night: 1 }, 1100); void s.script(async () => { for (let i = 0; i < 4; i++) { await s.to(c, { rot: 0.03 }, 420); await s.to(c, { rot: -0.03 }, 420); } }); await s.wait(1700); s.play('pillow_snore'); await s.wait(1500); await s.to(this, { night: 0 }, 1100); s.play('tiny_peep');
    for (let i = 0; i < 3; i++) { this.ring = { x: hang.x, y: s.up(hang.y) - 4 }; const was = this.taps; await s.until(() => this.taps > was, 3200); this.ring = null; s.play(i < 2 ? 'crack' : 'shell_split'); s.burst(hang.x, s.up(hang.y) - 6, { n: 8, colors: ['#d9c2f0', '#fffdf6'], size: 1.3 }); for (let k = 0; k < 6; k++) await s.to(c, { rot: (k % 2 ? -1 : 1) * (0.09 + i * 0.05) }, 60); await s.to(c, { rot: 0 }, 70); await s.wait(200); }
    s.pose(c, this.img.open); void this.say('ui_butterfly_hatched'); const b = this.newborn = this.flyer({ c: this.save.count % 6, ink: this.save.ink[3].length ? this.save.ink[3] : this.save.ink.flat() }, 0); Object.assign(b, { x: hang.x, y: s.up(hang.y) - 4, size: 4, big: true }); s.play('magic_tada');
    await s.to(b, { size: 34, y: s.up(hang.y) + 8 }, 1300, 'back'); s.stars(b.x, b.y, 14); await s.wait(900); await this.fly(b);
  }
  /** Home over everything she drew. Every line sings again as he passes, and she can steer. */
  async fly(b) {
    const { s } = this; this.phase = 'fly'; this.saved = false; let t = 0, sung = Math.floor(b.x / 6); const all = this.save.ink.map((lines, leg) => lines.flat().map(([x, y]) => ({ x: x + leg * PITCH, y })));
    const near = x => { const leg = clamp(Math.floor((x + EDGE) / PITCH), 0, 5); let best = null; for (const p of all[leg]) if (!best || Math.abs(p.x - x) < Math.abs(best.x - x)) best = p; return best && Math.abs(best.x - x) < 7 ? best : null; };
    if (this.cocoon) void s.to(this.cocoon, { alpha: 0.999 }, 100); this.quiet = 9999;
    await s._hold(dt => {
      t += dt; this.quiet = this.touched ? 0 : this.quiet + dt; const free = this.quiet > 1100, under = near(b.x), goal = free ? { x: b.x - 26, y: (under ? s.up(under.y) : 30) + 13 + Math.sin(t / 420) * 5 } : { x: this.finger.x, y: this.finger.y + 4 }, k = Math.min(1, dt / 420);
      const vx = clamp((goal.x - b.x) * k, -dt * 0.052, dt * 0.052), vy = clamp((goal.y - b.y) * k, -dt * 0.09, dt * 0.09); b.x = clamp(b.x + vx, 2, 6 * PITCH - 6); b.y = clamp(b.y + vy, 6, 110); b.lean = clamp(vx / dt * 9, -0.5, 0.5);
      s.cam += (clamp((b.x - 46) / PITCH, 0, 5) - s.cam) * Math.min(1, dt / 380);
      const step = Math.floor(b.x / 6); if (step !== sung) { sung = step; const p = near(b.x); if (p) { pluck((GROUND - p.y) / 42, 0.1); s.burst(p.x, s.up(p.y), { n: 4, shape: 'star', size: 1.8, up: 18, out: 9, fall: 22, life: 700 }); } }
      for (const f of this.flowers) if (Math.abs(f.x - b.x) < 6 && !f.kissed) { f.kissed = true; f.sway = 1; s.play('magic_tap'); s.burst(f.x, 16, { n: 10, colors: ['#ff9fb2', '#ffd45c', '#fff6d8'], size: 1.5, up: 26, out: 18, fall: 34 }); }
      if (b.x < 14 && free) return true; return t > 90000 && free && b.x < 60;
    });
    flown(this.save); void saveCrawl(this.save); bus.emit('crawl:flown', { count: this.save.count });
    this.newborn = null; if (this.flock.length >= 8) this.flock.shift(); this.flock.push(Object.assign(b, { home: { x: 24 + (this.save.count * 17) % 60, y: 62 + (this.save.count * 11) % 24 } })); void s.to(b, { size: 11 }, 1500);
    // And somebody new looks out from under the leaves.
    await s.to(this, { inkAlpha: 0 }, 1000); this.inkAlpha = 1; this.baked.fill(null); if (this.cocoon) s.drop(this.cocoon); this.cocoon = null; this.snail = this.bear = this.chellar = null; s.actors = s.actors.filter(a => a.raw); s.cam = 0; this.cat.alpha = 1; this.cat.hole = null; this.begin(true);
  }
  flyer(row, i) { return { x: 0, y: 70, size: 11, seed: i * 2.4 + 1, home: { x: 18 + (i * 23) % 70, y: 58 + (i * 17) % 30 }, art: wings(this.img.butterfly, row.ink, CRAYONS[row.c % 6]) }; }
  count(n) { this.tally.textContent = String(n); this.tally.classList.remove('is-new'); void this.tally.offsetWidth; this.tally.classList.add('is-new'); }
  say(key) { return Object.hasOwn(PHRASES, key) ? speech.say(key) : Promise.resolve(); }

  // --------------------------------------------------------------- all the time
  /** Touching things while nothing is asked. */
  poke(p) {
    const { s, cat } = this, b = this.flock.find(q => Math.hypot(s.X(q.px ?? -99) - p.x, s.Y(q.py ?? 0) - p.y) < s.u * 8); if (b) { b.loop = 1; s.play('magic_tap'); return; }
    if (this.phase === 'walk' && cat.alpha) { const w = cat.where(); if (Math.hypot(s.X(w.x) - p.x, s.Y(w.up) - p.y) < s.u * 12) { cat.look('happy', 700); s.play('giggle'); } }
  }
  eat(all = false) {
    const { cat, s } = this; if (!this.leaves?.length) return; const p = cat.trail[cat.index(cat.h)]; const at = all ? Infinity : p?.leg === this.leg ? p.w ?? -1 : -1;
    for (const f of this.leaves) if (!f.eaten && f.w <= at) { f.eaten = true; cat.look('nibble', 760); s.play('nibble'); s.burst(f.x, s.up(f.y), { n: 9, colors: ['#a9dfb4', '#7cc48d', '#d8f3c8'], size: 1.2, up: 20, out: 16, fall: 60, life: 560 }); cat.grow(this.color(this.leg)); this.count(cat.segs.length); }
  }
  tick(dt) {
    const { cat, s } = this; cat.update(dt); this.eat(); this.fading = this.fading.filter(f => (f.t += dt) < 900); for (const f of this.flowers) f.sway *= 0.985;
    if (this.glow && (this.glow.t += dt) > 1300) this.glow = null; if (this.show && (this.show.t += dt) > this.show.ms + 500) this.show = null;
    const t = s.t; for (const b of this.flock) { b.loop = Math.max(0, (b.loop || 0) - dt / 900); const cx = s.left + b.home.x + Math.sin(t / 2600 + b.seed) * 9, cy = b.home.y + Math.sin(t / 1300 + b.seed * 2) * 5; b.px = cx + Math.sin(b.loop * 6.283) * 7; b.py = Math.min(cy, s.Y(0) / s.u - 12) + (1 - Math.cos(b.loop * 6.283)) * 7; b.lean = Math.cos(t / 2600 + b.seed) * 0.2 + b.loop * 6.283; }
    if (this.phase !== 'draw') return;
    // Help comes from stillness, never while her hand is moving: one light, then one showing.
    if (this.line) { this.quiet = 0; if (this.crawl.lost && !this.line.told) { this.line.told = true; cat.look('idle'); cat.side = 1; } return; }
    this.quiet += cat.there ? dt : 0; const c = this.crawl; if (this.hints === 0 && this.quiet > LIGHT_MS) { this.hints = 1; this.glow = { t: 0, from: c.at, to: Math.min(c.way.length - 1, c.at + 36) }; this.peer(); }
    else if (this.hints === 1 && this.quiet > SHOW_MS) { this.hints = 2; this.shown++; this.helped = this.helped || this.shown > 1; const from = c.at, to = Math.min(c.way.length - 1, c.at + 52); this.show = { t: 0, from, to, ms: (to - from) * 42 + 300 }; }
  }
  /** A little hop: here I am. */
  peer() { const { s, cat } = this; cat.look('happy', 900); s.play('tiny_peep'); void s.script(async () => { await s.to(cat, { big: 1.16 }, 180, 'out'); await s.to(cat, { big: 1 }, 260, 'back'); }); }

  // --------------------------------------------------------------- painting
  /** What stands behind her line: the pond, the snail, the tree, the way itself. */
  under(g) {
    const { s, img } = this, u = s.u, here = i => s.seen(i * PITCH - 30, (i + 1) * PITCH + 30);
    if (here(1) && img.pond) { const w = 86 * s.k, h = w * img.pond.height / img.pond.width; g.drawImage(img.pond, s.X(PITCH + 7), s.ground - h * 0.42, w, h); }
    if (here(2) && this.phase !== 'open') this.friend('chellar', 2, this.img.catwow, 49, 20); if (here(3)) this.friend('bear', 3, this.img.bearsit, 57, 27);
    if (here(5) && img.tree) { const h = (s.up(-1) + 4) * u, w = h * img.tree.width / img.tree.height; g.drawImage(img.tree, s.X(5 * PITCH + 92) - w / 2, s.ground - h + u * 1.5, w, h); }
    if (here(4) || (this.snail && here(5))) this.paintSnail(g);
    for (const f of this.flowers) if (s.seen(f.x - 9, f.x + 9) && f.open > 0.02 && img.flower) { const h = 21 * u * f.open; g.save(); g.translate(s.X(f.x), s.ground + u * 1.2); g.rotate(Math.sin(s.t / 260) * 0.16 * f.sway + Math.sin(s.t / 1400 + f.x) * 0.03); g.drawImage(img.flower, -h * 0.436, -h, h * 0.873, h); g.restore(); }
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
    if (stage === ROAD) { trace(); g.strokeStyle = 'rgba(94,66,45,.32)'; g.lineWidth = s.k * 7.4; g.stroke(); g.strokeStyle = 'rgba(255,246,222,.92)'; g.lineWidth = s.k * 6.2; g.stroke(); g.setLineDash([s.k * 1.6, s.k * 2.6]); g.strokeStyle = '#d2a56e'; g.lineWidth = s.k * 0.5; g.stroke(); g.setLineDash([]); }
    else if (stage === LINE) { trace(); g.strokeStyle = 'rgba(94,66,45,.35)'; g.lineWidth = s.k * 2.1; g.stroke(); g.strokeStyle = '#fff6de'; g.lineWidth = s.k * 1.35; g.stroke(); }
    else if (stage === DOTS) { for (let j = from + (9 - from % 9) % 9; j < way.length; j += 9) { const [x, y] = pt(j); g.beginPath(); g.arc(x, y, s.k * 0.95, 0, 7); g.fillStyle = '#fff6de'; g.fill(); g.strokeStyle = 'rgba(94,66,45,.5)'; g.lineWidth = s.k * 0.26; g.stroke(); } }
    // Where it goes on to: a bud that opens when he gets there.
    const [ex, ey] = pt(way.length - 1), r = s.u * (2.6 + Math.sin(s.t / 380) * 0.35); if (this.leg < 4) { g.fillStyle = '#ff9fb2'; g.strokeStyle = '#4b2e24'; g.lineWidth = s.u * 0.45; g.beginPath(); g.arc(ex, ey - r, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ffd45c'; g.beginPath(); g.arc(ex, ey - r, r * 0.42, 0, 7); g.fill(); }
    // One light runs ahead of him, once.
    if (this.glow && this.glow.t > 0 && !this.line) { const q = this.glow, v = q.t / 1300, j = Math.round(q.from + (q.to - q.from) * v), a = Math.max(q.from, j - 14); g.globalAlpha = Math.min(1, 4 * v, 4 * (1 - v)); trace(a, j); g.strokeStyle = '#ffd45c'; g.lineWidth = s.k * 2.4; g.stroke(); const [x, y] = pt(j); g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(x, y, s.k * 1.7, 0, 7); g.fill(); g.globalAlpha = 1; }
    if (this.show) { const q = this.show, v = clamp((q.t - 200) / q.ms, 0, 1), j = Math.round(q.from + (q.to - q.from) * v), [x, y] = pt(j); g.globalAlpha = q.t > q.ms ? 1 - (q.t - q.ms) / 500 : 1; trace(q.from, Math.max(q.from + 1, j)); g.strokeStyle = this.color(this.leg); g.setLineDash([1, s.k * 2.2]); g.lineWidth = s.k * 1.2; g.stroke(); g.setLineDash([]); const h = s.u * 11; if (this.img.hand) g.drawImage(this.img.hand, x - h * 0.4, y - h * 0.18, h, h); }
    g.restore();
  }
  paintLeaves(g) {
    const { s } = this, h = s.u * 9; for (const f of this.leaves) if (!f.eaten) { g.save(); g.translate(s.X(f.x), s.PY(f.y)); g.rotate(Math.sin(s.t / 700 + f.t) * 0.12 + 0.2); const k = 1 + Math.sin(s.t / 480 + f.t) * 0.04; g.scale(k, k); if (this.img.leaf) g.drawImage(this.img.leaf, -h * 0.42, -h * 0.5, h * 0.84, h); g.restore(); }
  }
  paintLive(g) { const l = this.crawl.live, on = this.line.kind === 'on' && !l.dizzy, pts = this.px(this.leg, l.pts); paintPlain(g, pts, { color: '#fffdf6', width: (INK + 0.7) * this.s.k }); paintInk(g, pts, { color: on ? this.color(this.leg) : '#a48f7d', width: INK * this.s.k, kind: 'crayon', seed: this.save.ink[this.leg].length + 1 }); }
  /** Her kept lines, one picture for each screen of the garden. */
  paintLines(g, leg) {
    const { s, save } = this, lines = save.ink[leg], own = save.own[leg]; if (!lines.length && !own.length) return; const pad = 0.08, q = Math.min(1.5, s.dpr) * (Math.round(s.cam) === leg ? 1 : 0.72);
    if (!this.baked[leg]) {
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(s.W * (1 + pad * 2) * q), height: Math.round(s.H * q) }), x = c.getContext('2d'); if (!x) return; x.scale(q, q); const spot = ([px, py]) => ({ x: (px + 3.2) * s.k + s.W * pad, y: s.PY(py), p: 0.5 });
      [...lines.map(l => [l, this.color(leg)]), ...own.map((l, i) => [l, CRAYONS[(leg + i + 2) % 6]])].forEach(([l, color], i) => { const pts = l.map(spot); paintPlain(x, pts, { color: '#fffdf6', width: (INK + 0.7) * s.k }); paintInk(x, pts, { color, width: INK * s.k, kind: 'crayon', seed: i + 1 }); }); this.baked[leg] = c;
    }
    const shift = leg === 4 && this.snail ? this.snail.dx : 0; g.drawImage(this.baked[leg], s.X(leg * PITCH - 3.2 + shift) - s.W * pad, 0, s.W * (1 + pad * 2), s.H);
  }
  /** Somebody asleep under the round way. Her spiral is the shell. */
  paintSnail(g) {
    const { s } = this, n = this.snail ||= { dx: 0, awake: this.save.leg > 4, up: this.save.leg > 4 ? 1 : 0 }; if (this.save.leg > 4 && this.phase === 'open') return; const x = p => s.X(4 * PITCH + put(p) + n.dx), y = py => s.PY(py), k = s.k, up = n.up || 0, breathe = Math.sin(s.t / 700) * 0.5;
    g.save(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#4b2e24'; g.lineWidth = Math.max(3, s.u * 0.6); const ink = this.save.ink[4].flat(), walking = n.awake ? Math.sin(s.t / 170) * 1.1 : 0;
    if (ink.length && this.save.leg > 4) { g.fillStyle = wash(this.color(4)); g.beginPath(); ink.slice(Math.max(0, ink.findIndex(p => p[0] > put(60)))).forEach((p, i) => { const q = s.X(4 * PITCH + p[0] + n.dx); i ? g.lineTo(q, y(p[1])) : g.moveTo(q, y(p[1])); }); g.globalAlpha = this.inkAlpha; g.fill(); g.globalAlpha = 1; }
    g.fillStyle = '#ffdf9e'; const hx = 88 + up * 3 + walking * 0.4, hy = 45 - up * 13 + breathe; g.beginPath(); g.moveTo(x(20 - walking), y(56)); g.quadraticCurveTo(x(34), y(50.5), x(55), y(51.5)); g.quadraticCurveTo(x(78), y(53), x(hx - 6.5), y(hy + 1)); g.arc(x(hx), y(hy), 6.6 * k, Math.PI, Math.PI * 0.35); g.quadraticCurveTo(x(92), y(56), x(84), y(56.5)); g.closePath(); g.fill(); g.stroke();
    for (const d of [-2.4, 2.8]) { const ex = x(hx + d + up * d * 0.5), ey = y(hy) - 6 * k - (1.5 + up * 7) * k; g.beginPath(); g.moveTo(x(hx + d * 0.7), y(hy) - 5.6 * k); g.lineTo(ex, ey); g.stroke(); g.fillStyle = n.awake ? '#fffdf6' : '#ffdf9e'; g.beginPath(); g.arc(ex, ey, 2 * k, 0, 7); g.fill(); g.stroke(); g.beginPath(); if (n.awake) { g.fillStyle = '#4b2e24'; g.arc(ex + k * 0.4, ey, 0.95 * k, 0, 7); g.fill(); } else { g.arc(ex, ey - 0.3 * k, 1.1 * k, 0.3, 2.84); g.stroke(); } }
    g.beginPath(); g.arc(x(hx + 1.6), y(hy) + 1.2 * k, (n.awake ? 2.2 : 1.3) * k, 0.25, n.awake ? 2.7 : 2.2); g.stroke(); g.fillStyle = 'rgba(255,140,140,.5)'; g.beginPath(); g.arc(x(hx + 4), y(hy) + 0.6 * k, 1.2 * k, 0, 7); g.fill();
    if (!n.awake) { const v = s.t / 1700 % 1; g.globalAlpha = Math.sin(v * Math.PI) * 0.9; g.lineWidth = s.u * 0.5; g.strokeStyle = '#fffdf6'; const zx = x(hx + 5 + v * 5), zy = y(hy) - (9 + v * 11) * k, z = (1.4 + v * 1.6) * k; g.beginPath(); g.moveTo(zx, zy); g.lineTo(zx + z, zy); g.lineTo(zx, zy + z * 1.1); g.lineTo(zx + z, zy + z * 1.1); g.stroke(); } g.restore();
  }
  /** In front of everything: the night, and wings. */
  over(g) {
    const { s } = this; if (this.night > 0) { g.save(); g.globalAlpha = this.night * 0.62; g.fillStyle = '#1d2450'; g.fillRect(0, 0, s.W, s.H); g.globalAlpha = this.night; g.fillStyle = '#fff6d8'; for (let i = 0; i < 34; i++) { const x = (i * 137.5) % s.W, y = (i * 71.3) % (s.ground * 0.72), r = 1.4 + (i % 3) + Math.sin(s.t / 300 + i) * 0.8; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } if (this.img.moon) { const h = s.u * 30, w = h * this.img.moon.width / this.img.moon.height; g.drawImage(this.img.moon, s.W * 0.2, s.u * 10 - (1 - this.night) * s.u * 34, w, h); } g.restore(); }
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
/** Painted wings with her own line on them, the same on both sides. */
function wings(img, ink, color) {
  if (!img) return null; const w = 440, h = Math.round(w * img.height / img.width), canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = canvas.getContext('2d'); if (!g) return null;
  g.drawImage(img, 0, 0, w, h); const pts = (ink || []).flat(), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); if (!pts.length) return canvas;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min(w * 0.4 / Math.max(8, x1 - x0), h * 0.42 / Math.max(8, y1 - y0));
  g.save(); g.globalCompositeOperation = 'source-atop';
  for (const side of [-1, 1]) { g.save(); g.translate(w / 2 + side * w * 0.27, h * 0.4); g.scale(side, 1); g.rotate(-0.42); for (const line of ink) { const at = line.map(([x, y]) => ({ x: (x - (x0 + x1) / 2) * k, y: (y - (y0 + y1) / 2) * k * 1.15, p: 0.5 })); paintPlain(g, at, { color: '#fffdf6', width: 17 }); paintInk(g, at, { color, width: 10, kind: 'crayon', seed: 3 }); } g.restore(); }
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
