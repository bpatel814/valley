import { laughFor } from '../../audio/room-sounds.js';
// Uttarayan, up on the roof. Dada has the string in his hand and nothing on the other end.
//
// The kite is hers, from the wind in the draw room. DADA is in her writing, one letter on
// each flag of its tail, so that all the roofs know whose it is. And the bag from her shop is
// what keeps him down, because it is the biggest kite there ever was. Then Chellar wants the
// chikki out of the bag. Up goes Dada; Ba catches his feet, Daddy catches hers, Veer catches
// his, and they are the kite's tail. Where it flies is in her finger. Ten turns of the firki
// bring everybody home. The second time they all sit on Dada, and it is Chellar who goes.
import { make, press, PENCIL, ART } from './place.js';
import { thing, letterSVG } from './things.js';
import { Flight } from './flight.js';
import { personPose } from '../../data/people.js';
import { shopArt } from '../shop/plan.js';

const CAT = { sit: 'stories/black-cat', crouch: 'gags/chellar-crouch', pounce: 'gags/chellar-pounce', roll: 'gags/chellar-roll' }, CLOTH = ['#ff8fa8', '#ffd34d', '#7fd08a', '#8fb8ff'];
// x, foot, height: on its side, upright.
const AT = {
  dada: [[37, 95, 43], [42, 94, 33]], ba: [[22, 93, 42], [21, 91, 31]], mama: [[8.5, 95, 42], [9, 97, 32]], daddy: [[66, 93, 44], [66, 91, 33]], veer: [[80, 97, 44], [84, 96, 32]],
  bag: [[51, 97, 21], [59, 98.5, 14]], cat: [[91, 96, 15], [89, 98, 10]], firki: [[88, 98, 20], [82, 98.5, 13]], kite: [[42, 43, 38], [42, 44, 32]],
};
const FLYERS = ['dada', 'ba', 'daddy', 'veer'], ALL = ['dada', 'ba', 'mama', 'daddy', 'veer'], JOY = { ba: 'kite-cheer', mama: 'kite-cheer', daddy: 'kite-cheer', veer: 'kite-cheer', dada: 'kite-cheer' };
// What Dada does about the wind, a new one each time she comes up.
const WAITING = [['looking', 'shop_hmm'], ['sneeze', 'mandir_choo'], ['balance', 'whoosh'], ['mustache', 'chuckle'], ['cat', 'meow'], ['shoulders', 'boing']];
const TURNS = 10;
const put = (p, spots) => { const [x, foot, h] = spots[p.shape] || spots[1], W = p.root.clientWidth, H = p.root.clientHeight; return { x: x / 100 * W, y: (foot - h / 2) / 100 * H, h: h / 100 * H, foot: foot / 100 * H }; };
const near = p => Math.min(p.root.clientWidth, p.root.clientHeight);

// ---------------------------------------------------------------------- everything on ropes
/** Dada's hand, up by his shoulder, where the string ends while he stands. */
function handOf(p) { const at = p.box(p.people.get('dada').img); return { x: at.x + at.w * .38, y: at.top + at.h * .3 }; }
function measure(p) {
  const k = put(p, AT.kite), H = p.root.clientHeight; p.kiteAt = k; if (!p.sim) { p.sim = new Flight({ x: k.x, y: k.y, gap: k.h * .2, string: H * .34 }); p.sim.stiff = 7; }
  p.sim.gap = k.h * .2; if (!p.flying) { p.sim.to = { x: k.x, y: k.y }; p.sim.string = p.sim.links[0] = H * .3; }
  p.sim.floor = H * .97;
  p.lines.width = p.root.clientWidth; p.lines.height = H; p.small = p.flying ? p.small : 1;
}
function draw(p, now) {
  if (!p.alive) return; p.raf = requestAnimationFrame(t => draw(p, t)); const ms = now - (p.last || now); p.last = now; const s = p.sim; if (!s) return;
  if (!p.flying) { const d = p.people.get('dada'); s.hand = d ? handOf(p) : null; }
  s.step(p.calm ? Math.min(ms, 16) : ms); p.tick?.(ms, now);
  const k = s.kite, base = p.kiteAt; p.kite.style.transform = `translate(${(k.x - base.x).toFixed(1)}px,${(k.y - base.y).toFixed(1)}px) rotate(${k.a.toFixed(3)}rad)`;
  // Her tail: the button is where its middle is, the flags are where the wind has them.
  const mid = s.tail[1]; p.tail.style.transform = `translate(${mid.x.toFixed(1)}px,${mid.y.toFixed(1)}px)`;
  s.tail.forEach((q, i) => { const a = i ? s.tail[i - 1] : { x: k.x, y: k.y }, lean = Math.atan2(a.x - q.x, q.y - a.y) * .6; if (p.flags[i]) p.flags[i].style.transform = `translate(${(q.x - mid.x).toFixed(1)}px,${(q.y - mid.y).toFixed(1)}px) translate(-50%,-8%) rotate(${lean.toFixed(3)}rad)`; });
  const g = p.lines.getContext('2d'); g.clearRect(0, 0, p.lines.width, p.lines.height); g.lineCap = 'round';
  const string = (pts, w) => { for (const [c, z] of [['#7a4a24', w + 1.6], ['#fff7e6', w]]) { g.strokeStyle = c; g.lineWidth = z; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.stroke(); } };
  string([{ x: k.x - Math.sin(k.a) * base.h * .3, y: k.y + Math.cos(k.a) * base.h * .3 }, ...s.tail], 2.4);
  if (p.now.made.kite) { const a = s.rope[0], b = s.rope[1], sag = Math.max(0, s.links[0] - Math.hypot(b.x - a.x, b.y - a.y)) * .5; for (const [c, z] of [['#7a4a24', 4], ['#fff7e6', 2.4]]) { g.strokeStyle = c; g.lineWidth = z; g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo((a.x + b.x) / 2 + (p.flying ? 0 : base.h * .12), (a.y + b.y) / 2 + sag, b.x, b.y); g.stroke(); } }
  // Whoever hangs on: hands at one point, feet at the next.
  p.riders?.forEach((r, i) => { const a = s.rope[i + 1], b = s.rope[i + 2]; if (!a || !b) return; const w = r.k += ((p.small || 1) - r.k) * Math.min(1, ms / 260); r.now += (r.long * w - r.now) * Math.min(1, ms / 220); s.links[i + 1] = r.now; r.el.style.transform = `translate(${(b.x - r.x).toFixed(1)}px,${(b.y - r.y).toFixed(1)}px) rotate(${Math.atan2(a.x - b.x, b.y - a.y).toFixed(3)}rad) scale(${w.toFixed(3)})`; });
}
/** He, or she, has hold of the string or of the feet above. */
function grab(p, el, long, { x, y, feet }) { const from = p.sim.rope.at(-1); p.riders.push({ el, long, x, y, k: 1, now: Math.hypot(feet.x - from.x, feet.y - from.y) || long }); el.style.zIndex = 200 - p.riders.length; p.sim.hang(p.riders.at(-1).now, feet); fit(p); }
/** The higher they go the smaller they look, and the lowest feet stay just above the roof. */
function fit(p, share = .6) { p.small = Math.min(1, p.root.clientHeight * share / p.riders.reduce((n, r) => n + r.long, 0)); }
function letGo(p) { const s = p.sim, a = s.rope[0], b = s.rope[1]; p.flying = true; p.riders = []; p.small = 1; s.hand = null; s.wind = 1.6; s.links[0] = Math.hypot(b.x - a.x, b.y - a.y); s.string = p.root.clientHeight * .12; p.root.classList.add('is-flying'); }
function take(p, who) { const q = p.people.get(who), at = p.box(q.img), spot = put(p, AT[who]); q.body.getAnimations?.().forEach(a => a.cancel()); p.pose(who, JOY[who]); grab(p, q.b, at.h * .9, { x: spot.x, y: spot.foot, feet: { x: at.x, y: at.bottom } }); }

// ------------------------------------------------------------------------------- the build
function flags(made) { return CLOTH.map((c, i) => { const f = make('span', 'np-flag' + (made ? '' : ' is-blank')); f.style.setProperty('--cloth', c); f.innerHTML = made?.letters[i] ? letterSVG(made.letters[i], i, '#5a2f22') : i === 1 ? PENCIL : ''; return f; }); }
async function gust(p, k = 1, quiet = false) { if (!quiet) p.play('whoosh'); p.sim.kite.vy -= near(p) * 1.3 * k; p.sim.kite.vx += near(p) * .7 * k; await p.wait(260); }
/** Whoever bought something at her shop brings her bag up. Out comes what was in it, which is
 * theirs to keep, and in goes the chikki. */
async function handover(p) {
  const el = p.needs.get('bag').b, made = p.now.made.bag, who = made.who !== 'dada' && personPose(made.who) ? made.who : 'ba'; p.person(who, [[66, 95, 42], [77, 95, 31]], { pose: 'standing', label: who }); const q = p.people.get(who), out = p.root.clientWidth * .5;
  const step = (i, far) => ({ transform: `translate(${far * (7 - i) / 7}px,${i % 2 ? -p.root.clientHeight * .025 : 0}px)` }), walk = far => Array.from({ length: 8 }, (_, i) => step(i, far)); p.play('cat_steps');
  void p.glide(el, walk(out), { duration: 1300, easing: 'linear' }); await p.glide(q.b, walk(out), { duration: 1300, easing: 'linear' }); p.play('shop_thunk'); p.hop('dada', .5); await p.wait(300);
  const bag = p.box(el), him = p.box(q.img), kept = make('span', 'np-kept'); q.body.append(kept);
  for (const i of [0, 1]) { const one = make('span', 'np-flung'); one.append(Object.assign(new Image(), { src: shopArt(made.good), alt: '' })); p.play('shop_plop'); p.hop(el.firstElementChild, .5); await p.throwTo(one, { x: bag.x, y: bag.top + bag.h * .2 }, { x: him.x + (i - .5) * bag.w * .4, y: him.top + him.h * .56 }, { ms: 520, arc: bag.h * .8, spin: 360, size: bag.w * .5 }); one.remove(); one.removeAttribute('style'); one.getAnimations?.().forEach(a => a.cancel()); kept.append(one.firstChild); p.hop(who, .3); }
  await p.wait(260); p.play('stock_rustle');
  for (let i = 0; i < 5; i++) { const bit = make('i', 'np-chikki'); p.later(() => { void p.throwTo(bit, { x: him.x - him.w * .42, y: him.top + him.h * .42 }, { x: bag.x + (i - 2) * bag.w * .09, y: bag.top + bag.h * .22 }, { ms: 460, arc: bag.h * .5, spin: 240 + i * 50, size: near(p) * .05 }).then(() => { bit.remove(); p.play('drip'); if (i % 2 === 0) p.hop(el.firstElementChild, .35); }); }, i * 170); }
  await p.wait(1300); p.pose('dada', 'laughing', 1200); p.cat('crouch'); p.play('snuffle'); p.hop(p.catEl, .6); await p.wait(700);
  p.play('cat_steps'); void p.glide(q.b, walk(out).reverse(), { duration: 950, easing: 'linear', fill: 'forwards' }).then(() => { q.b.remove(); if (p.people.get(who) === q) p.people.delete(who); }); p.play('kitten_ask'); p.cat('sit'); await p.wait(1000);
}
/** The kite pulls. His feet come off the roof, and he comes down again. */
async function tug(p, { high = 9 } = {}) {
  await gust(p); const d = p.people.get('dada'); p.pose('dada', 'kite-cheer', 1500); p.play('rubber_pull'); await p.glide(d.body, [{ transform: 'none' }, { transform: `translateY(-${high}%) scale(.96,1.05)`, offset: .3 }, { transform: `translateY(-${high * .8}%) rotate(3deg)`, offset: .62 }, { transform: 'none' }], { duration: 1150, easing: 'ease-in-out' }); p.play('place');
}
function crumbs(p, from, n = 7) { for (let i = 0; i < n; i++) { const bit = make('i', 'np-chikki'), side = (i / (n - 1) - .5) * near(p) * .5; p.play('drip'); void p.throwTo(bit, from, { x: from.x + side, y: from.y + near(p) * (.05 + i % 3 * .03) }, { ms: 460 + i * 45, arc: near(p) * .2, spin: 200 + i * 60, size: near(p) * .045 }); p.crumbs.push(bit); } }

// ----------------------------------------------------------------------------- up they go
/** Chellar has smelled it. */
async function thief(p) {
  const bag = p.needs.get('bag'), b = p.box(bag.b), c = p.box(p.catEl); p.cat('crouch'); p.play('snuffle'); await p.wait(500); p.play('cat_steps');
  await p.glide(p.catEl, [{ transform: 'none' }, { transform: `translateX(${b.x + b.w * .75 - c.x}px)` }], { duration: 950, easing: 'ease-in-out', fill: 'forwards' }); p.play('kitten_ask'); await p.wait(600);
  p.cat('pounce'); p.play('cat_zip'); await p.glide(p.catEl, [{ transform: `translateX(${b.x + b.w * .75 - c.x}px)` }, { transform: `translate(${b.x - c.x}px,${b.top - c.y}px)` }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
}
async function everybodyUp(p) {
  const W = p.root.clientWidth, H = p.root.clientHeight; await tug(p, { high: 7 }); await thief(p);
  const bag = p.needs.get('bag'), at = p.box(bag.b); bag.inner.style.transform = 'rotate(96deg)'; p.play('stock_rustle'); crumbs(p, { x: at.x + at.w * .3, y: at.y }); await p.wait(650);
  p.catEl.getAnimations?.().forEach(a => a.cancel()); p.at(p.catEl, [[AT.bag[0][0] + 9, 99, 15], [AT.bag[1][0] + 13, 99, 10]]); p.cat('roll'); p.play('munch'); await p.wait(500);
  // Nothing is holding him down any more.
  p.play('squeak'); p.pose('dada', 'puff', 700); await p.wait(700); letGo(p); take(p, 'dada'); p.play('slide_up');
  p.sim.to = { x: W * .5, y: H * .15 }; await p.wait(900);
  const next = async who => {
    const q = p.people.get(who), at = p.box(q.img), feet = p.sim.rope.at(-1); p.play('patter'); p.pose(who, 'looking'); const from = put(p, AT[who]); void p.glide(q.b, [{ transform: 'none' }, { transform: `translate(${feet.x - from.x}px,${Math.min(0, feet.y + at.h * .8 - from.foot)}px)` }], { duration: 430, easing: 'ease-in-out' }); await p.wait(400);
    q.b.getAnimations?.().forEach(a => a.cancel()); take(p, who); p.play('boing');
  };
  await next('ba'); await p.wait(600);
  // Daddy is heavy. For a moment it is all over.
  await next('daddy'); p.sim.to.y = H * .2; p.play('rubber_pull'); p.pose('daddy', 'proud'); await p.wait(1250);
  p.play('purr'); p.pose('daddy', 'tickle'); await p.wait(700); p.play('laugh_daddy'); p.pose('daddy', JOY.daddy); p.sim.to.y = H * .13; await p.wait(350); await next('veer');
  await away(p);
}
/** Everybody sits on Dada. Nobody was watching the other end of the string. */
async function catUp(p) {
  const W = p.root.clientWidth, H = p.root.clientHeight; await gust(p, .6); p.play('patter'); const d = p.box(p.people.get('dada').b);
  for (const [i, who] of ['ba', 'daddy', 'mama', 'veer'].entries()) { const q = p.people.get(who), at = p.box(q.b); p.later(() => { p.pose(who, 'catching'); void p.glide(q.b, [{ transform: 'none' }, { transform: `translate(${(d.x + [-.5, .55, -1, 1.05][i] * d.w * .62 - at.x)}px,0)` }], { duration: 480, easing: 'ease-out', fill: 'forwards' }); p.play('boing'); }, i * 210); }
  await p.wait(1350); p.pose('dada', 'squint'); p.play(laughFor('dada', 'giggles')); await tug(p, { high: 2 }); p.pose('dada', 'laughing'); await p.wait(400);
  const bag = p.needs.get('bag'), at = p.box(bag.b), c = p.box(p.catEl); p.cat('crouch'); p.play('snuffle'); await p.glide(p.catEl, [{ transform: 'none' }, { transform: `translateX(${at.x + at.w * .6 - c.x}px)`, offset: .7 }, { transform: `translate(${at.x - c.x}px,${at.top - c.y}px) scale(.8)` }], { duration: 1100, easing: 'ease-in-out' });
  p.catEl.style.visibility = 'hidden'; const face = make('span', 'np-peep'); face.append(Object.assign(new Image(), { src: ART + CAT.sit + '.webp', alt: '' })); bag.inner.prepend(face); p.play('munch'); p.hop(bag.inner, .6); await p.wait(800);
  // The string is round the handle.
  letGo(p); const spot = put(p, AT.bag); Object.assign(p.sim.rope[1], { x: at.x, y: at.top, px: at.x, py: at.top }); grab(p, bag.b, at.h, { x: spot.x, y: spot.foot, feet: { x: at.x, y: at.bottom } }); p.play('rubber_pull'); p.sim.to = { x: W * .55, y: H * .18 }; await p.wait(500); p.play('mandir_choo'); p.pose('dada', 'looking');
  for (const who of ['ba', 'daddy', 'mama', 'veer']) { const q = p.people.get(who); p.later(() => { p.pose(who, 'looking'); void p.glide(q.b, [{ transform: q.b.getAnimations?.().length ? getComputedStyle(q.b).transform : 'none' }, { transform: 'none' }], { duration: 500 }); q.b.getAnimations?.().slice(0, -1).forEach(a => a.cancel()); }, 500); }
  await away(p);
}
/** Far up, small, over all the roofs, with the evening coming. From here it is her finger. */
async function away(p) {
  const H = p.root.clientHeight, W = p.root.clientWidth, whole = p.riders.reduce((n, r) => n + r.long, 0); p.small = Math.min(p.riders.length > 1 ? .66 : 1, Math.min(H * .58, W * .8) / whole); p.sim.string = near(p) * .1; p.sim.to = { x: W * .5, y: H * .2 };
  p.play('float_away'); p.root.classList.add('is-night'); for (const who of ALL) if (!p.riders.some(r => r.el === p.people.get(who).b)) p.pose(who, JOY[who]); await p.wait(1700); p.play('cheer');
  await p.held(); p.wound = 0; steer(p); await winder(p);
}
function steer(p) {
  let id = null, last = 0, laughed = 0; const W = () => p.root.clientWidth, H = () => p.root.clientHeight; p.calls = 0;
  const go = e => { const a = p.root.getBoundingClientRect(); p.sim.to = { x: Math.max(W() * .1, Math.min(W() * .9, e.clientX - a.left)), y: Math.max(H() * .08, Math.min(H() * .62, e.clientY - a.top)) }; p.sim.stiff = 16; p.steered = performance.now(); };
  const down = e => { if (!p.flying || id !== null || !e.isPrimary || e.target.closest?.('.np-firki, .way-back, .mute')) return; id = e.pointerId; go(e); p.play(++p.calls % 3 ? 'whoosh' : 'wool_flap'); }, move = e => { if (e.pointerId === id) go(e); }, up = e => { if (e.pointerId === id) { id = null; if (p.sim) p.sim.stiff = 7; } };
  p.root.addEventListener('pointerdown', down); p.root.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) p.root.addEventListener(t, up); p.steered = performance.now();
  p.tick = (ms, now) => {
    if (!p.flying) return; const fast = Math.hypot(p.sim.kite.vx, p.sim.kite.vy) / near(p);
    if (fast > 1.5 && now - laughed > 1500) { laughed = now; p.play(['giggle', 'slide_up', 'baby_laugh', 'chuckle'][Math.floor(now) % 4]); if (p.riders.length === 1) crumbs(p, p.sim.rope.at(-1), 3); }
    // Left alone, the wind takes them for a turn round the sky.
    if (id === null && now - p.steered > 3200 && now - last > 2600) { last = now; const n = Math.floor(now / 2600); p.sim.to = { x: W() * (.24 + (n * 37 % 53) / 100), y: H() * (.13 + (n * 23 % 22) / 100) }; }
  };
  p.unsteer = () => { p.root.removeEventListener('pointerdown', down); p.root.removeEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) p.root.removeEventListener(t, up); p.tick = null; p.unsteer = null; };
}
/** The firki. Ten turns, counted, and every turn brings them nearer. */
async function winder(p) {
  const b = p.firki = p.at(press('np-firki', 'Wind the string'), AT.firki); b.append(Object.assign(new Image(), { src: ART + 'january/firki.webp', alt: '' })); b.style.zIndex = 240; p.floor.append(b); p.play('boing'); void p.glide(b, [{ transform: 'translateY(130%)' }, { transform: 'translateY(-20%)', offset: .6 }, { transform: 'none' }], { duration: 480, easing: 'ease-out' });
  let from = null, gone = 0, quiet = 0; const num = p.num = make('div', 'np-num'); num.hidden = true; const [fx, , fh] = AT.firki[p.shape ? 1 : 0]; Object.assign(num.style, { left: fx + '%', top: 98 - fh * 1.35 - 6 + '%' }); p.root.append(num);
  const turn = () => {
    if (!p.flying || p.landing || performance.now() - quiet < 240) return; quiet = performance.now(); const n = ++p.wound, W = p.root.clientWidth, H = p.root.clientHeight; num.hidden = false; num.textContent = n; p.move(num, [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.15)', opacity: 1, offset: .4 }, { transform: 'translate(-50%,-50%)' }], { duration: 280 });
    p.play('toy_click'); p.hush(); void p.say('gu_count_' + n, 'mkt_count_' + n); p.move(b.firstChild, [{ transform: 'none' }, { transform: 'rotate(-26deg) scale(1.08)' }, { transform: 'none' }], { duration: 260 }); p.steered = performance.now() + 2500; p.sim.to = { x: W * (.5 + (n % 2 ? .1 : -.1) * (1 - n / TURNS)), y: H * (.16 + .16 * n / TURNS) }; p.sim.stiff = 9;
    if (n >= TURNS) { p.landing = true; void p.once(() => land(p)); }
  };
  b.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; gone = 0; try { b.setPointerCapture(e.pointerId); } catch { /* a quick finger */ } turn(); }); b.addEventListener('pointermove', e => { if (!from) return; gone += Math.hypot(e.clientX - from[0], e.clientY - from[1]); from = [e.clientX, e.clientY]; if (gone > b.offsetWidth * 1.1) { gone = 0; turn(); } });
  for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { from = null; }); b.addEventListener('click', e => { if (e.detail === 0) turn(); });
  // First a hand on the kite: it is hers to fly. Later one on the firki, for when she has had enough.
  void p.yourTurn(1300);
}
/** Down in a heap. */
async function land(p) {
  await p.wait(520); p.num?.remove(); p.num = null; p.unsteer?.(); p.firki?.remove(); p.firki = null; p.flying = false; p.root.classList.remove('is-flying'); p.play('fall_whistle'); const riders = p.riders; p.riders = null; p.sim.drop(); measure(p); p.sim.wind = 1;
  await Promise.all(riders.map(async (r, i) => { await p.wait(i * 190); const was = r.el.style.transform; r.el.style.transform = ''; r.el.style.zIndex = ''; await p.glide(r.el, [{ transform: was }, { transform: 'translateY(0) scale(1.12,.78)', offset: .62 }, { transform: 'translateY(-7%)', offset: .8 }, { transform: 'none' }], { duration: 760, easing: 'ease-in' }); p.play(['boing', 'pop', 'shop_plop', 'giggle'][i % 4]); }));
  for (const who of ALL) { const b = p.people.get(who).b; b.style.zIndex = Math.round(AT[who][p.shape ? 1 : 0][1]); p.pose(who, JOY[who]); }
  const bag = p.needs.get('bag'); bag.inner.querySelector('.np-peep')?.remove(); bag.b.style.zIndex = ''; bag.b.style.zIndex = 97; bag.inner.style.transform = ''; p.catEl.style.visibility = ''; p.at(p.catEl, AT.cat); p.cat('roll'); p.play('giggles'); p.everybody(id => p.hop(id, 1.2), 90); await p.wait(900);
  // Chikki for everybody, out of her bag.
  const from = p.box(bag.b); for (const who of ALL) { const to = p.box(p.people.get(who).b), bit = make('i', 'np-chikki'); void p.throwTo(bit, { x: from.x, y: from.top }, { x: to.x, y: to.top + to.h * .3 }, { ms: 520, arc: near(p) * .2, spin: 260, size: near(p) * .055 }).then(() => { bit.remove(); p.play('munch'); p.hop(who, .7); }); await p.wait(210); } for (const c of p.crumbs.splice(0)) c.remove();
  await p.wait(700); p.landing = false; for (const who of ALL) p.pose(who, who === 'dada' ? 'kite-spool' : 'standing'); p.phase = 'ready'; void nudge(p);
}
async function show(p) { p.phase = 'show'; p.hand.hidden = true; p.kite.classList.remove('is-asked'); p.pose('dada', 'kite-flying'); void p.given(); await (p.now.times % 2 ? catUp(p) : everybodyUp(p)); }
/**
 * It is a kite on a string, so she pulls it: the kite, its tail or the string itself. It comes a
 * little way with her finger, and as soon as it does that is as good as a touch.
 */
function pull(p) {
  let id = null, from = null, going = false; const place = e => { const a = p.root.getBoundingClientRect(); return { x: e.clientX - a.left, y: e.clientY - a.top }; };
  const onString = at => { const a = p.sim?.rope[0], b = p.sim?.rope[1]; if (!a || !b) return false; const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((at.x - a.x) * dx + (at.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(at.x - a.x - dx * t, at.y - a.y - dy * t) < 34; };
  p.root.addEventListener('pointerdown', e => { if (id !== null || !e.isPrimary || e.button || p.flying || !p.now.made.kite) return; const at = place(e); if (!e.target.closest?.(p.now.made.word ? '.np-kite, .np-tail' : '.np-kite') && !onString(at)) return; id = e.pointerId; from = at; going = false; });
  p.root.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return; const at = place(e), dx = at.x - from.x, dy = at.y - from.y, far = Math.hypot(dx, dy); if (far < 16) return;
    if (!p.flying) { const most = near(p) * .16, k = Math.min(1, most / far); p.sim.to = { x: p.kiteAt.x + dx * k, y: p.kiteAt.y + dy * k }; p.sim.stiff = 16; }
    if (going) return; going = true; p.play('rubber_pull'); if (p.phase === 'ready') p.begin(() => show(p)); else if (p.phase === 'build') void p.once(() => tug(p));
  });
  for (const type of ['pointerup', 'pointercancel']) p.root.addEventListener(type, e => { if (e.pointerId !== id) return; id = null; p.sim.stiff = 7; if (!p.flying) p.sim.to = { x: p.kiteAt.x, y: p.kiteAt.y }; });
}
/** Nobody can hold it much longer, and they all look up at it. */
function nudge(p) { p.kite.classList.add('is-asked'); void p.yourTurn(); }
function look(p, quiet) { p.pose('dada', 'kite-flying', 1700); void gust(p, .45, quiet); for (const who of ['ba', 'daddy', 'veer', 'mama']) p.later(() => { if (p.phase === 'ready') p.pose(who, 'looking', 1300); }, 200); }

export default {
  yard: ['next/party/roof', 'next/party/roof-tall'],
  build(p) {
    const w = WAITING[(p.now.visits - 1) % WAITING.length]; p.crumbs = [];
    p.lines = make('canvas', 'np-lines'); p.floor.before(p.lines);
    for (const [i, c] of ['red', 'green', 'blue', 'pink'].entries()) { const far = make('span', 'np-far np-far--' + i); far.append(Object.assign(new Image(), { src: ART + 'january/patang-' + c + '.webp', alt: '' })); p.behind.append(far); far.addEventListener('pointerdown', () => { p.play('pop'); p.move(far.firstChild, [{ transform: 'none' }, { transform: 'translateY(-30%) rotate(24deg)' }, { transform: 'none' }], { duration: 620, easing: 'ease-out' }); }); }
    p.kite = p.need('kite', AT.kite, 'np-kite'); p.kite.style.zIndex = 60; p.tail = p.need('word', null, 'np-tail'); p.tail.style.zIndex = 62; p.need('bag', AT.bag, 'np-weight');
    p.person('dada', AT.dada, { pose: p.now.made.kite ? 'kite-spool' : w[0], label: 'Dada', tap: () => { p.play(laughFor('dada', p.now.made.kite ? 'giggle' : w[1])); p.hop('dada', 1.2); if (p.now.made.kite) void gust(p, .5); } });
    p.catEl = p.at(press('np-cat', 'Chellar'), AT.cat); p.catEl.append(Object.assign(new Image(), { alt: '' })); p.floor.append(p.catEl); p.cat = pose => { p.catEl.firstChild.src = ART + CAT[pose] + '.webp'; }; p.cat('sit'); p.catEl.addEventListener('click', () => { p.hop(p.catEl.firstChild, 1); if (!p.busy) p.play(p.now.made.bag ? 'kitten_ask' : 'meow'); });
    pull(p); measure(p); p.resize = new ResizeObserver(() => measure(p)); p.resize.observe(p.root); p.raf = requestAnimationFrame(t => draw(p, t));
    for (const who of ALL) new Image().src = ART + 'people/' + who + '/kite-cheer.webp';
  },
  dress(p, kind, made, inner) {
    if (kind === 'word') { p.flags = flags(made); inner.replaceChildren(...p.flags); return; }
    if (made) return;
    if (kind === 'kite') inner.innerHTML = '<svg class="np-ghost" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 5 93 46 50 93 7 46Z"/><path class="is-open" d="M50 5V93M7 46Q50 14 93 46"/></svg>' + PENCIL;
    if (kind === 'bag') inner.innerHTML = '<svg class="np-ghost" viewBox="0 0 100 100" aria-hidden="true"><path d="M16 34H84V97H16Z"/><path class="is-open" d="M34 34C34 6 66 6 66 34"/></svg>';
  },
  /** The hand pulls the kite for her. In the air it is hers to fly, and the firki brings them down. */
  ask(p) {
    if (p.phase === 'ready') return { key: 'up' + p.now.times, el: p.kite, pull: true, sign: quiet => look(p, quiet) };
    return p.flying && !p.landing && p.firki ? { key: 'wind' + p.wound, el: p.wound || p.patience.shown % 2 ? p.firki : p.kite } : null;
  },
  /** Once it flies, touching her kite is what starts everything. */
  tap: { kite: p => { if (p.flying) return true; if (p.phase === 'ready') p.begin(() => show(p)); else if (p.phase === 'build' || p.phase === 'open') return false; return true; } },
  arrive: {
    async kite(p) { const inner = p.needs.get('kite').inner; inner.style.visibility = 'hidden'; p.pose('dada', 'looking'); await p.wait(250); const at = p.box(p.kite), fly = make('span'); fly.append(thing('kite', p.now.made.kite)); p.play('whoosh'); await p.throwTo(fly, { x: 60, y: 60 }, at, { ms: 900, arc: -at.h * .3, spin: 360, size: at.w }); fly.remove(); inner.style.visibility = ''; p.pose('dada', 'kite-spool'); p.play('wool_flap'); await p.wait(300); await tug(p); },
    async word(p) { for (const [i, f] of p.flags.entries()) { f.style.opacity = 0; p.later(() => { f.style.opacity = ''; p.play(['drip', 'pop', 'bubble', 'boing'][i]); p.move(f.firstElementChild || f, [{ transform: 'scale(.2)' }, { transform: 'scale(1.3)', offset: .6 }, { transform: 'none' }], { duration: 340, easing: 'ease-out' }); }, i * 260); } await p.wait(1250); await p.say('word_DADA'); p.pose('dada', 'laughing', 1500); p.play(laughFor('dada', 'chuckle')); p.hop('dada', 1.4); await p.wait(900); },
    async bag(p) { await handover(p); },
  },
  again: { kite: p => tug(p), word: async p => { p.flags.forEach((f, i) => p.later(() => { p.play('drip'); p.hop(f.firstElementChild, 1.4); }, i * 160)); await p.wait(800); await p.say('word_DADA'); }, bag: async p => { p.play('stock_rustle'); p.hop(p.needs.get('bag').inner, .7); await p.wait(300); p.play('kitten_ask'); p.hop(p.catEl, .8); await p.wait(400); } },
  async visit(p) { await p.wait(500); if (p.now.made.kite) await gust(p, .4); else { p.play(WAITING[(p.now.visits - 1) % WAITING.length][1]); p.hop('dada', .8); } },
  async ready(p) {
    for (const [i, who] of ['ba', 'mama', 'daddy', 'veer'].entries()) { p.person(who, AT[who], { pose: 'standing', label: who }); const b = p.people.get(who).b; p.move(b, [{ translate: (i < 2 ? -70 : 70) + 'vw 0' }, { translate: '-50% 0' }], { duration: 900 + i * 130, easing: 'cubic-bezier(.3,.8,.4,1)' }); }
    p.play('patter'); await p.wait(1350); p.everybody(id => p.hop(id, .8), 90); await tug(p); void nudge(p);
  },
  async after(p) { p.root.classList.add('is-late', 'is-night'); p.phase = 'ready'; await this.ready(p); },
  stop(p) { cancelAnimationFrame(p.raf); p.resize?.disconnect(); p.unsteer?.(); },
};
