import { laughFor } from '../../audio/room-sounds.js';
// Chellar's birthday. What he really wanted was the box.
//
// CAT is on it in her writing. Her tune is what they all dance to, and the dhol is hers: one
// touch and the music stops, and everybody has to be a statue. Everybody except Chellar.
// Every time she stops it he takes something, or leaves something, and they can feel it and
// cannot move. The fourth time he walks along the whole row and puts out one paw. The next
// time it is the other way round: he dances out for his ice cream, and when she stops the
// music he is the statue, and they are the ones on tiptoe.
import { make, press, PENCIL, ART } from './place.js';
import { thing, letterSVG } from './things.js';
import { ROPE, lanterns, Tune } from './band.js';

const CAT = { sit: 'stories/black-cat', crouch: 'gags/chellar-crouch', pounce: 'gags/chellar-pounce', roll: 'gags/chellar-roll', trot: 'gags/chellar-trot' };
// Where his face is in each picture, and how big: x, y, width, in hundredths of the picture.
const FACE = { sit: [50, 31, 62], crouch: [78, 52, 44], pounce: [73, 36, 42], roll: [77, 50, 44], trot: [74, 33, 44] };
const ROW = ['dada', 'ba', 'mama', 'daddy', 'veer'];
// x, foot, height: on its side, upright, on an upright phone.
const AT = {
  box: [[14, 98, 21], [19, 98.5, 13.5], [21, 98, 10]], cat: [[14, 90.8, 20], [19, 94.2, 14], [21, 94.8, 10.5]], stand: [[12.5, 53, 15], [21, 34.4, 10], [24, 56.5, 9]], dhol: [[53, 99.5, 20], [60, 98.5, 15], [62, 98.5, 11]],
  dada: [[31, 91, 42], [29, 81, 33], [27, 83, 24]], ba: [[44.5, 89, 41], [44, 79, 32], [43, 81, 23.5]], mama: [[58, 91, 41], [59, 81, 32], [59, 83, 23.5]], daddy: [[72, 89, 43], [75, 79, 34], [75, 81, 25]], veer: [[86, 94, 45], [89, 84, 35], [88, 86, 26]],
};
// Until everybody comes there are only the two of them, so they are big.
const BIG = { box: [[33, 97, 34], [34, 97, 24], [35, 97, 17]], cat: [[33, 85.2, 32], [34, 89.2, 24], [35, 91.7, 17.5]], veer: [[66, 95, 56], [72, 84.5, 50], [70, 87, 36]] };
// What the music catches them doing.
const STATUE = { dada: ['fairy', 'ears', 'gallop', 'balance'], ba: ['flap', 'top', 'hang', 'scratch'], mama: ['unicorn', 'sack', 'lion', 'crosseyed'], daddy: ['boothands', 'twohead', 'wings', 'tickle'], veer: ['antlers', 'jumprope', 'chasing', 'jumprope'] };
const WAITING = [['antlers', 'moo'], ['jumprope', 'boing'], ['chasing', 'patter'], ['looking', 'shop_hmm']];
const near = p => Math.min(p.root.clientWidth, p.root.clientHeight), places = (p, who) => p.big && BIG[who] || AT[who], spot = (p, who) => { const s = places(p, who)[p.shape]; return { x: s[0] / 100 * p.root.clientWidth, y: s[1] / 100 * p.root.clientHeight, h: s[2] / 100 * p.root.clientHeight }; };

// -------------------------------------------------------------------------------- the cat
function catLooks(p, pose, left = p.catLeft) {
  p.catPose = pose; p.catLeft = left; p.catPic.src = ART + CAT[pose] + '.webp'; p.catBody.style.transform = left ? 'scaleX(-1)' : ''; const [x, y, w] = FACE[pose];
  for (const el of p.catBody.querySelectorAll('.np-worn')) { const [dx, dy, k] = WORN[el.dataset.worn]; Object.assign(el.style, { left: x + dx * w / 100 + '%', top: y + dy * w / 100 + '%', width: w * k + '%' }); }
}
const WORN = { glasses: [0, 4, .92], cone: [6, -48, .86], hat: [0, -84, .66], spider: [0, -70, .62] };
function wear(p, what, el) { const w = make('span', 'np-worn np-worn--' + what); w.dataset.worn = what; w.append(el); p.catBody.append(w); catLooks(p, p.catPose); return w; }
const picture = src => Object.assign(new Image(), { src: ART + src + '.webp', alt: '' });
/** He goes somewhere: `x`, `y` are his feet, in the yard's own pixels. */
async function walk(p, x, y, { ms = 800, pose = 'crouch', sound = 'cat_steps', hop = false } = {}) {
  const was = p.catAt, left = x < was.x - 4 ? true : x > was.x + 4 ? false : p.catLeft; catLooks(p, pose, left); if (sound) p.play(sound); const to = `translate(${x - p.catHome.x}px,${y - p.catHome.y}px)`, from = `translate(${was.x - p.catHome.x}px,${was.y - p.catHome.y}px)`;
  p.catAt = { x, y }; p.catEl.style.transform = to; const top = `translate(${(x + was.x) / 2 - p.catHome.x}px,${Math.min(y, was.y) - p.catHome.y - near(p) * .12}px)`;
  await p.glide(p.catEl, hop ? [{ transform: from }, { transform: top, offset: .5 }, { transform: to }] : [{ transform: from }, { transform: to }], { duration: ms, easing: hop ? 'ease-in-out' : 'linear' });
}
/** Out over the front of his box, and back into it. `up`: only his ears, or his whole head. */
const boxes = p => [p.boxBack, p.box_], hopBox = (p, k) => boxes(p).forEach(b => p.hop(b, k)), moveBox = (p, frames, opts) => Promise.all(boxes(p).map(b => p.glide(b, frames, opts)));
async function out(p) { const b = spot(p, 'box'); p.play('cat_peek'); p.catEl.style.zIndex = 110; await walk(p, b.x + b.h * .75, b.y + 2, { ms: 420, pose: 'pounce', sound: '', hop: true }); }
async function home(p) { await walk(p, p.catHome.x, p.catHome.y, { ms: 460, pose: 'pounce', sound: 'cat_scamp', hop: true }); p.catEl.style.zIndex = 95; catLooks(p, 'sit', false); p.play('shop_thunk'); hopBox(p, .5); }

// ----------------------------------------------------------------------- music and statues
function dance(p) {
  p.root.classList.add('is-dancing'); p.tune ||= new Tune(p, p.now.made.tune.beats, p.lamps); const mine = p.dancing = {};
  for (const who of ROW) p.pose(who, p.stuck[who] || 'kite-cheer');
  const hit = who => { p.hop(who, 1.3); const other = ROW[(ROW.indexOf(who) + 2) % 5]; p.hop(other, .7); p.hop(p.dhol, .25); };
  void (async () => { while (p.dancing === mine && p.alive) { await p.tune.play({ hit }); await p.wait(160); } })();
}
function freeze(p, n) {
  p.dancing = null; p.tune?.hush(); p.root.classList.remove('is-dancing'); p.play('mandir_dhol'); p.play('big_inhale'); p.frozen = true;
  for (const [i, who] of ROW.entries()) { const q = p.people.get(who); q.body.getAnimations?.().forEach(a => a.cancel()); p.pose(who, p.stuck[who] || STATUE[who][(n + (i & 1)) % 4]); p.move(q.body, [{ transform: 'none' }, { transform: `rotate(${i % 2 ? 5 : -5}deg) scale(1.05,.95)`, offset: .3 }, { transform: `rotate(${i % 2 ? -3 : 3}deg)`, offset: .6 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' }); }
}
const tremble = (p, who) => { const q = p.people.get(who); if (q) p.move(q.body, [{ transform: 'none' }, { transform: 'rotate(2.4deg)' }, { transform: 'rotate(-2.4deg)' }, { transform: 'rotate(1.6deg)' }, { transform: 'none' }], { duration: 460 }); };
/** Resolves with her next touch, or by itself after a while: they cannot dance for ever. */
function touch(p, most, hint) {
  return new Promise(done => { let over = false; const end = () => { if (over || !p.alive) return; over = true; p.flip = null; clearTimeout(ask); done(); }, ask = hint ? setTimeout(() => { if (!over && p.alive) p.point(p.dhol); }, hint) : 0; p.timers.add(ask); p.flip = end; p.later(end, most); });
}
/** Dance until she stops it. A touch that comes while Chellar is still at work is kept. */
async function stopped(p, n) { dance(p); await p.wait(500); p.kept = false; await touch(p, n ? 12000 : 15000, n ? 6000 : 3200); freeze(p, n); await p.wait(620); }
async function going(p) { p.play('giggle'); if (!p.kept) await touch(p, 7000, 2600); p.kept = false; p.frozen = false; }

// ------------------------------------------------------------------- what he does to them
const toHead = (p, who) => { const at = p.box(p.people.get(who).img); return { x: at.x, y: at.top, h: at.h, foot: at.bottom }; };
async function glasses(p) {
  const h = toHead(p, 'daddy'); await out(p); await walk(p, h.x - h.h * .28, h.foot, { ms: 1000 }); await p.wait(180); await walk(p, h.x - h.h * .08, h.y + h.h * .34, { ms: 300, pose: 'pounce', sound: 'cat_zip', hop: true });
  p.stuck.daddy = 'missing-glasses'; p.pose('daddy', 'missing-glasses'); wear(p, 'glasses', picture('gags/prop-daddy-glasses')); p.play('shop_pick'); tremble(p, 'daddy'); await p.wait(260); await walk(p, h.x - h.h * .5, h.foot, { ms: 260, pose: 'pounce', sound: '', hop: true }); await home(p);
}
async function icecream(p) {
  const s = p.box(p.cone); p.play('kitten_ask'); await p.wait(350); p.catEl.style.zIndex = 110; await walk(p, s.x - s.w * .1, s.bottom + s.h * .1, { ms: 420, pose: 'pounce', sound: 'cat_zip', hop: true }); p.play('lick_sweep'); catLooks(p, 'sit'); await p.wait(620);
  p.cone.style.visibility = 'hidden'; const el = make('span'); el.append(thing('cone', p.now.made.cone)); wear(p, 'cone', el); p.play('shop_plop'); await p.wait(320); for (const who of ['dada', 'veer']) tremble(p, who); await home(p);
}
async function spider(p) {
  const h = toHead(p, 'mama'); await out(p); const s = make('span', 'np-flung'); s.append(picture('hide/squishy_spider_idle')); const held = wear(p, 'spider', s); await walk(p, h.x - h.h * .3, h.foot, { ms: 850 }); await walk(p, h.x - h.h * .1, h.y + h.h * .3, { ms: 300, pose: 'pounce', sound: 'cat_zip', hop: true }); held.remove(); p.pose('mama', 'crosseyed'); await p.wait(30);
  const at = toHead(p, 'mama'), size = spot(p, 'mama').h * .26; p.spider = make('span', 'np-flung'); p.spider.append(picture('hide/squishy_spider_idle')); Object.assign(p.spider.style, { position: 'absolute', width: size + 'px', height: size + 'px', left: at.x - size / 2 + 'px', top: at.y - size * .7 + 'px' }); p.air.append(p.spider); p.play('sticky'); tremble(p, 'mama'); await p.wait(300);
  await walk(p, h.x - h.h * .5, h.foot, { ms: 260, pose: 'pounce', sound: '', hop: true }); await home(p);
}
/** Off it comes, and up she goes. */
async function eek(p) {
  if (!p.spider) return; p.play('squeak'); const s = p.spider, h = p.box(s); p.spider = null; const q = p.people.get('mama'); p.pose('mama', 'boo'); p.move(q.body, [{ transform: 'none' }, { transform: 'translateY(-46%) scale(.95,1.08)', offset: .35 }, { transform: 'none', offset: .7 }, { transform: 'scale(1.08,.9)', offset: .82 }, { transform: 'none' }], { duration: 700, easing: 'ease-out' });
  s.remove(); const fly = make('span', 'np-flung'); fly.append(picture('hide/squishy_spider_idle')); const b = spot(p, 'box'); void p.throwTo(fly, h, { x: b.x, y: b.y - b.h * .7 }, { ms: 800, arc: near(p) * .3, spin: 540, size: h.w }).then(() => { fly.remove(); p.play('pop'); }); await p.wait(520);
}
/** The whole row, in his glasses and his ice cream, and then one paw. */
async function push(p) {
  const last = toHead(p, 'veer'), W = p.root.clientWidth; await out(p); await walk(p, Math.min(W * .925, last.x + last.h * .4), spot(p, 'veer').y + 4, { ms: 2300, pose: 'trot', sound: 'patter' }); catLooks(p, 'sit', true); await p.wait(650); p.play('tiny_peep');
  p.move(p.catEl.firstChild, [{ transform: p.catBody.style.transform || 'none' }, { transform: `${p.catBody.style.transform} rotate(9deg)` }, { transform: p.catBody.style.transform || 'none' }], { duration: 300 }); await p.wait(200);
  for (const [i, who] of [...ROW].reverse().entries()) { const q = p.people.get(who); p.play(i ? 'boing' : 'fall_whistle'); q.b.style.zIndex = 100 + i; q.fallen = p.move(q.body, [{ transform: 'none' }, { transform: 'rotate(-14deg)', offset: .35 }, { transform: 'rotate(-76deg)', offset: .86 }, { transform: 'rotate(-70deg)', offset: .94 }, { transform: 'rotate(-74deg)' }], { duration: 560, easing: 'ease-in', fill: 'forwards' }); await p.wait(230); }
  await p.wait(260); await burst(p);
}
/** Dada lands on the box. Everything that was in it goes home by air. */
async function burst(p) {
  const b = p.box(p.box_), W = p.root.clientWidth, cat = p.box(p.catEl); p.play('dunk_splash'); void moveBox(p, [{ transform: 'none' }, { transform: 'scale(1.16,.5)', offset: .3 }, { transform: 'translateY(-22%) scale(.94,1.12)', offset: .6 }, { transform: 'none' }], { duration: 620 });
  const send = (el, to, size, ms, arc) => { p.air.append(el); return p.throwTo(el, { x: b.x, y: b.top }, to, { ms, arc, spin: 720, size }); }, g = make('span', 'np-flung'), bits = ['next/party/hat', 'hide/squishy_spider_idle', 'gags/prop-socks', 'next/fire/marigold'];
  for (const [i, src] of bits.entries()) { const el = make('span', 'np-flung'); el.append(picture(src)); p.bits.push(el); void send(el, { x: W * (.3 + i * .16), y: p.root.clientHeight * (.93 + (i % 2) * .04) }, near(p) * .1, 900 + i * 110, near(p) * .5).then(() => p.play(['pop', 'boing', 'shop_plop', 'drip'][i])); }
  // His glasses are on Chellar, and the ice cream was on Chellar. Up it all goes, and only one thing comes back down on him.
  p.catBody.querySelectorAll('.np-worn').forEach(e => e.remove()); const cone = make('span', 'np-flung'); cone.append(thing('cone', p.now.made.cone)); void send(cone, { x: cat.x, y: cat.top + 2 }, cat.h * .7, 1150, near(p) * .62).then(() => { cone.remove(); const el = make('span', 'is-splat'); el.append(thing('cone', p.now.made.cone)); wear(p, 'cone', el); p.play('shop_plop'); p.play('mwah'); p.hop(p.catPic, .8); }); g.append(picture('gags/prop-daddy-glasses'));
  const daddy = p.box(p.people.get('daddy').body); void send(g, { x: daddy.x, y: daddy.y }, near(p) * .13, 1000, near(p) * .4).then(() => { g.remove(); p.stuck = {}; p.play('ding'); }); await p.wait(1500); p.play('baby_laugh'); await p.wait(500);
  for (const [i, who] of ROW.entries()) { const q = p.people.get(who); p.later(() => { q.fallen?.cancel(); q.fallen = null; q.b.style.zIndex = ''; p.at(q.b, AT[who]); p.pose(who, HAPPY[who]); p.play('pop'); p.move(q.body, [{ transform: 'rotate(-74deg)' }, { transform: 'rotate(9deg)', offset: .7 }, { transform: 'none' }], { duration: 380, easing: 'ease-out' }); }, i * 150); } await p.wait(1250); p.play('giggles');
}
const HAPPY = { dada: 'laughing', ba: 'clapping', mama: 'clapping', daddy: 'tickle', veer: 'kite-cheer' };

// --------------------------------------------------------------- the other way round
const STOPS = [[.35, .69, .38, .67], [.38, .83, .4, .4]]; // never behind the dhol
/** He dances along the front, nearer and nearer to his ice cream, and stops when it stops. */
async function hisTurn(p, n) {
  dance(p); const W = p.root.clientWidth, b = spot(p, 'box'), y = b.y + 2, to = STOPS[p.shape ? 1 : 0][n] * W; await walk(p, to, y, { ms: 1300, pose: 'trot', sound: 'patter' }); const mine = p.dancing; p.move(p.catBody, [{ translate: '0 0' }, { translate: '0 -14%' }, { translate: '0 0' }], { duration: 420, iterations: 40 });
  await p.wait(200); p.kept = false; await touch(p, 12000, 3200); if (p.dancing === mine) p.dancing = null; p.tune?.hush(); p.root.classList.remove('is-dancing'); p.catBody.getAnimations?.().forEach(a => a.cancel()); p.play('mandir_dhol'); p.play('big_inhale'); catLooks(p, ['sit', 'crouch', 'pounce', 'sit'][n]); p.frozen = true; for (const who of ROW) p.pose(who, 'looking'); await p.wait(600);
}
async function tiptoe(p, who, act) {
  const q = p.people.get(who), at = p.box(q.b), c = p.box(p.catEl), side = at.x < c.x ? -1 : 1, dx = c.x + side * c.w * .75 - at.x, dy = c.bottom - at.bottom, steps = Array.from({ length: 7 }, (_, i) => ({ transform: `translate(${dx * i / 6}px,${dy * i / 6 - (i % 2 ? 14 : 0)}px)` })); q.b.style.zIndex = 105; p.play('patter');
  await p.glide(q.b, steps, { duration: 800, easing: 'linear', fill: 'forwards' }); act(); p.hop(who, .6); await p.wait(420); await p.glide(q.b, [...steps].reverse(), { duration: 560, easing: 'linear' }); q.b.getAnimations?.().forEach(a => a.cancel()); q.b.style.zIndex = ''; p.at(q.b, AT[who]); p.play(laughFor(who));
}
async function boxed(p) {
  // Two of them lift the box, very carefully, and put it down over him.
  const b = p.box(p.box_), c = p.box(p.catEl), W = p.root.clientWidth; p.play('shh'); p.box_.style.zIndex = 152; p.boxBack.style.zIndex = 151; for (const e of boxes(p)) e.style.transformOrigin = '50% 50%'; const over = `translate(${c.x - b.x}px,${c.bottom - b.bottom}px) rotate(180deg)`; for (const who of ['dada', 'ba']) p.pose(who, 'pulling');
  await moveBox(p, [{ transform: 'none' }, { transform: `translate(${(c.x - b.x) * .5}px,${-near(p) * .4}px) rotate(90deg)`, offset: .5 }, { transform: `translate(${c.x - b.x}px,${c.bottom - b.bottom - near(p) * .26}px) rotate(180deg)`, offset: .82 }, { transform: over }], { duration: 1300, easing: 'ease-in-out', fill: 'forwards' }); p.play('shop_thunk'); p.catEl.style.visibility = 'hidden'; for (const who of ROW) p.pose(who, 'looking'); await p.wait(1000);
  // And then it goes for a walk.
  p.play('tiny_peep'); await p.wait(500); const y = c.bottom - b.bottom, at = (x, up = 0) => `translate(${x - b.x}px,${y - up}px) rotate(180deg)`, trip = [c.x, W * .84, W * 1.2]; p.play('cat_scamp'); const run = (a, z, ms) => moveBox(p, Array.from({ length: 11 }, (_, i) => ({ transform: at(a + (z - a) * i / 10, i % 2 ? 12 : 0) })), { duration: ms, easing: 'linear', fill: 'forwards' });
  const jump = (a, z, ms) => ROW.forEach(who => { const x = p.box(p.people.get(who).b).x, t = (x - a) / (z - a); if (t > 0 && t < 1) p.later(() => { p.hop(who, 3.4); p.play('boing'); }, t * ms * .85); });
  jump(trip[0], trip[2], 1000); await run(trip[0], trip[2], 1000); await p.wait(350); p.play('cat_scamp'); jump(W * 1.2, -W * .2, 1500); await run(W * 1.2, -W * .2, 1500); await p.wait(400); p.play('patter'); await run(-W * .2, W * .5, 900); await p.wait(500);
  p.catEl.style.visibility = ''; p.catEl.style.zIndex = 128; for (const e of boxes(p)) { e.getAnimations?.().forEach(a => a.cancel()); e.style.transformOrigin = ''; p.at(e, AT.box); } p.box_.style.zIndex = 98; p.boxBack.style.zIndex = 94; await walk(p, W * .5, spot(p, 'box').y, { ms: 1, sound: '', pose: 'sit' }); p.play('kitty_pop'); p.play('shop_plop'); p.hop(p.catPic, 1.4); hopBox(p, 1); await p.wait(700); p.play('purr'); p.catBody.querySelector('.np-worn--glasses')?.remove();
}
async function theirs(p) {
  await out(p); for (const [n, [who, act]] of [['veer', () => { wear(p, 'hat', picture('next/party/hat')); p.play('pop'); }], ['daddy', () => { wear(p, 'glasses', picture('gags/prop-daddy-glasses')); p.stuck.daddy = 'missing-glasses'; p.play('shop_pick'); }], ['mama', () => { wear(p, 'spider', picture('hide/squishy_spider_idle')); p.play('sticky'); }]].entries()) { await hisTurn(p, n); await tiptoe(p, who, act); await going(p); }
  await hisTurn(p, 3); void p.given(); await boxed(p); p.stuck = {};
}
async function his(p) {
  const acts = [[glasses, null], [icecream, null], [spider, eek], [push, null]];
  for (const [n, [act, after]] of acts.entries()) { await stopped(p, n); if (n === 3) void p.given(); await act(p); if (n < 3) { await going(p); if (after) { dance(p); await after(p); } } }
}
async function show(p) {
  p.phase = 'show'; p.hand.hidden = true; p.stuck = {}; tidy(p); await (p.now.times % 2 ? theirs(p) : his(p)); await p.held(); p.frozen = false; for (const who of ROW) p.pose(who, HAPPY[who]); p.everybody(id => p.hop(id, 1.2), 90); p.play('cheer'); await p.wait(900);
  if (p.catEl.style.zIndex !== '95') await home(p);
}
/** The others are coming: the two who were here move up and get smaller. */
function makeRoom(p) {
  if (!p.big) return; p.big = false; const z = [[p.boxBack, 'box', 94], [p.catEl, 'cat', 95], [p.box_, 'box', 98], [p.people.get('veer').b, 'veer', '']]; p.play('sheet_swish');
  for (const [el, who, top] of z) { const a = p.box(el); p.at(el, AT[who]); if (top) el.style.zIndex = top; const b = p.box(el); void p.glide(el, [{ transform: `translate(${a.x - b.x}px,${a.bottom - b.bottom}px) scale(${a.h / b.h})` }, { transform: 'none' }], { duration: 720, easing: 'cubic-bezier(.4,.1,.3,1)' }); }
  const c = spot(p, 'cat'); p.catHome = { x: c.x, y: c.y }; p.catAt = { ...p.catHome };
}
/** Everything back where it was, for the next time. */
function tidy(p) { p.bits.splice(0).forEach(b => b.remove()); p.spider?.remove(); p.spider = null; p.catBody.querySelectorAll('.np-worn').forEach(e => e.remove()); p.cone.style.visibility = ''; }
function nudge(p) { void p.yourTurn(500); }

export default {
  build(p) {
    const w = WAITING[(p.now.visits - 1) % WAITING.length]; p.stuck = {}; p.bits = []; p.big = true;
    p.rope.innerHTML = ROPE; const row = make('span', 'np-row'); p.rope.append(row); p.need('tune', null, '', p.rope).prepend(row); p.lamps = lanterns(row, p.now.made.tune?.beats);
    p.stand = p.prop('next/party/stand.webp', AT.stand, 'np-stand'); p.stand.style.zIndex = 40; p.need('cone', AT.stand).style.zIndex = 41;
    // He sits between the back of the box and the front of it, so there are two of them.
    p.boxBack = p.prop('next/party/box.webp', BIG.box, 'np-box'); p.boxBack.style.zIndex = 94; p.box_ = p.need('word', BIG.box, 'np-box'); p.box_.style.zIndex = 98; p.box_.prepend(Object.assign(new Image(), { src: ART + 'next/party/box.webp', alt: '', className: 'np-skin' }));
    p.catEl = p.at(press('np-cat np-cat--box', 'Chellar'), BIG.cat); p.catBody = make('span', 'np-catbody'); p.catPic = Object.assign(new Image(), { alt: '' }); p.catBody.append(p.catPic); p.catEl.append(p.catBody); p.catEl.style.zIndex = 95; p.floor.append(p.catEl); const c = spot(p, 'cat'); p.catHome = { x: c.x, y: c.y }; p.catAt = { ...p.catHome }; catLooks(p, 'sit', false);
    p.catEl.addEventListener('click', () => { p.hop(p.catPic, .8); if (!p.busy) p.play(p.now.made.cone ? 'kitten_ask' : 'meow'); });
    p.person('veer', BIG.veer, { pose: w[0], label: 'Veer', tap: () => { p.play(p.phase === 'build' ? w[1] : 'laugh_veer'); p.hop('veer', 1.2); } });
    p.resize = new ResizeObserver(() => { const s = spot(p, 'cat'), moved = p.catAt.x === p.catHome.x && p.catAt.y === p.catHome.y; p.catHome = { x: s.x, y: s.y }; if (moved) { p.catAt = { ...p.catHome }; p.catEl.style.transform = ''; } }); p.resize.observe(p.root);
    for (const who of ROW) for (const pose of STATUE[who]) new Image().src = ART + 'people/' + who + '/' + pose + '.webp'; for (const c2 of Object.values(CAT)) new Image().src = ART + c2 + '.webp';
    // One touch anywhere stops the music or starts it. While he is still busy it is kept for him.
    p.root.addEventListener('pointerdown', e => { if (p.phase !== 'show' || !e.isPrimary) return; p.hop(p.dhol, .3); if (performance.now() - (p.flipped || 0) < 380) return; if (p.flip) { p.flipped = performance.now(); p.flip(); } else { p.kept = !!p.frozen; const who = [...p.people.values()].find(q => q.b.contains(e.target))?.id; if (p.frozen && who) { p.play('squeak'); tremble(p, who); } } });
  },
  dress(p, kind, made, inner) {
    if (kind === 'word') inner.innerHTML = made ? made.letters.map((l, i) => `<i>${letterSVG(l, i)}</i>`).join('') : PENCIL;
    if (kind === 'tune' && !made) inner.innerHTML = '<svg class="np-note" viewBox="0 0 64 64" aria-hidden="true"><path d="M25 47V14l26-6v32" fill="none" stroke="#5a3a2c" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><ellipse cx="17" cy="48" rx="10" ry="7.5" fill="#f2645a" stroke="#5a3a2c" stroke-width="4"/><ellipse cx="43" cy="41" rx="10" ry="7.5" fill="#f5b21f" stroke="#5a3a2c" stroke-width="4"/></svg>';
    if (kind === 'tune' && made) inner.replaceChildren();
    if (kind === 'cone') { p.cone = inner; if (!made) inner.innerHTML = '<svg class="np-ghost" viewBox="0 0 100 100" aria-hidden="true"><path d="M34 58 50 99 66 58Z"/><circle cx="50" cy="40" r="24"/></svg>'; }
  },
  arrive: {
    // Veer cannot keep still when he hears it, and when it stops he is a statue already.
    async tune(p) { p.lamps.forEach((el, i) => { el.style.opacity = 0; p.later(() => { el.style.opacity = ''; p.play('drip'); p.move(el, [{ transform: 'translate(-50%,-160%)' }, { transform: 'translate(-50%,14%)', offset: .7 }, { transform: 'translate(-50%,0)' }], { duration: 380, easing: 'ease-out' }); }, i * 110); }); await p.wait(p.lamps.length * 110 + 400); p.tune ||= new Tune(p, p.now.made.tune.beats, p.lamps); await p.tune.play({ hit: () => { p.hop('veer', 1.2); p.hop(p.catBody, .7); } }); p.pose('veer', 'antlers', 1500); p.play('big_inhale'); await p.wait(1300); p.play('laugh_veer'); p.hop('veer', 1); await p.wait(300); },
    async word(p) { const row = [...p.box_.querySelectorAll('.np-inner i')]; for (const [i, el] of row.entries()) { p.play(['drip', 'pop', 'boing'][i % 3]); p.move(el, [{ transform: 'scale(.2)' }, { transform: 'scale(1.3)', offset: .6 }, { transform: 'none' }], { duration: 340, easing: 'ease-out' }); await p.wait(260); } await p.say('word_CAT'); p.play('purr'); p.hop(p.catBody, 1); await p.wait(500); p.move(p.catEl, [{ transform: 'none' }, { transform: 'translateY(55%)', offset: .3 }, { transform: 'translateY(55%)', offset: .7 }, { transform: 'none' }], { duration: 1300, easing: 'ease-in-out' }); await p.wait(1200); p.play('kitty_pop'); },
    async cone(p) { const at = p.box(p.cone); p.cone.style.visibility = 'hidden'; const fly = make('span'); fly.append(thing('cone', p.now.made.cone)); p.play('whoosh'); await p.throwTo(fly, { x: p.root.clientWidth * .5, y: -20 }, at, { ms: 760, arc: 20, spin: 360, size: at.w }); fly.remove(); p.cone.style.visibility = ''; p.play('shop_plop'); p.hop(p.cone, .6); await p.wait(300); p.play('kitten_ask'); p.move(p.catEl, [{ transform: 'none' }, { transform: 'translateY(-34%)', offset: .4 }, { transform: 'translateY(-34%)', offset: .8 }, { transform: 'none' }], { duration: 1200, easing: 'ease-in-out' }); await p.wait(1250); p.pose('veer', 'looking', 900); p.play('shop_hmm'); await p.wait(700); },
  },
  again: { tune: async p => { p.tune ||= new Tune(p, p.now.made.tune.beats, p.lamps); await p.tune.play({ hit: () => { p.hop('veer', 1.2); p.hop(p.catBody, .7); } }); }, word: async p => { await p.say('word_CAT'); p.play('purr'); p.hop(p.catBody, 1); await p.wait(300); }, cone: async p => { p.play('kitten_ask'); p.hop(p.catBody, 1.3); await p.wait(400); } },
  async visit(p) { await p.wait(500); if (p.newDay) { p.play(WAITING[(p.now.visits - 1) % WAITING.length][1]); p.hop('veer', 1); } else { p.play('purr'); p.hop(p.catBody, .7); } },
  async ready(p) {
    p.pose('veer', 'standing'); makeRoom(p); for (const [i, who] of ['dada', 'ba', 'mama', 'daddy'].entries()) { p.person(who, AT[who], { pose: 'standing', label: who }); p.move(p.people.get(who).b, [{ translate: (i < 2 ? -80 : 80) + 'vw 0' }, { translate: '-50% 0' }], { duration: 900 + i * 110, easing: 'cubic-bezier(.3,.8,.4,1)' }); } p.play('patter'); await p.wait(1250);
    p.dhol = p.at(press('np-dhol', 'Music'), AT.dhol); p.dhol.append(Object.assign(new Image(), { src: ART + 'next/party/dhol.webp', alt: '' })); p.dhol.style.zIndex = 140; p.floor.append(p.dhol); p.play('boing'); await p.glide(p.dhol, [{ transform: 'translateY(130%)' }, { transform: 'translateY(-22%)', offset: .6 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' }); p.everybody(id => p.hop(id, .8), 90);
    p.dhol.addEventListener('click', () => {
      if (p.phase === 'ready') { p.play('mandir_dhol'); p.begin(() => show(p)); }
      else if (p.phase === 'after' && !p.busy) { p.play('mandir_dhol'); p.hop(p.catBody, .8); }
    }); void nudge(p);
  },
  ask: p => p.phase === 'ready' && p.dhol ? { key: 'dance' + p.now.times, el: p.dhol, sign: quiet => { if (!quiet) p.play('mandir_dhol'); p.hop(p.dhol, 1.4); } } : null,
  async after(p) { p.phase = 'ready'; await this.ready(p); },
  stop(p) { p.resize?.disconnect(); p.dancing = null; p.tune?.destroy(); },
};
