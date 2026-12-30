import { laughFor } from '../../audio/room-sounds.js';
// New Year's Eve. Daddy has a rocket, and that is all he has thought of.
//
// Her drawing goes on the rocket and is what comes out of it. Her tune is the lights on the
// rope and what everybody dances to. Her ice cream is Daddy's, and it is what goes wrong.
// The count down from ten is hers: she presses, they crouch. The first time nothing happens
// at zero. The second time somebody was asleep on the nose of it.
import { make, press, PENCIL, ART } from './place.js';
import { thing } from './things.js';
import { ROPE, lanterns, Tune } from './band.js';
import { hasLocalLine } from '../../audio/speech.js';
import { countKey, tongueFor } from '../stories/counting.js';

const CAT = { sit: 'stories/black-cat', crouch: 'gags/chellar-crouch', pounce: 'gags/chellar-pounce', roll: 'gags/chellar-roll', asleep: 'hide/resting-cat' };
const PLAY = { ba: 'dhol', dada: 'dandiya-clack', mama: 'trumpet', veer: 'xylo' }, HAPPY = { ba: 'garba', dada: 'laughing', mama: 'sing', veer: 'jumprope', daddy: 'tada' };
// x, foot, height: on its side, upright, on an upright phone.
const AT = {
  daddy: [[12, 94, 45], [18, 77, 36], [17, 79, 26]], table: [[40, 85, 18], [54, 69, 14.5], [56, 76, 12.4]], stand: [[40, 70.5, 17], [54, 57.3, 14], [56, 66, 11.5]], rocket: [[75, 95.5, 50], [77, 97.5, 42], [77, 97, 33]], cat: [[54.5, 87, 16], [31, 95, 14], [28, 95, 11]],
  ba: [[34, 92, 42], [56, 66, 34], [40, 80, 25]], dada: [[45, 95, 43], [37, 92, 36], [30, 89, 26]], mama: [[56, 92, 43], [81, 66, 34], [59, 82, 26]], veer: [[62, 97, 45], [52.5, 98.6, 36], [45, 98, 27]], button: [[89, 98, 15], [13, 99, 12.5], [17, 99, 9.5]],
  held: [[22.6, 62.5, 15], [37, 51.5, 13], [33.5, 61, 9.5]], creep: [[31, 99, 15], [37, 99, 12.5], [34, 99, 9]],
  wall: { ba: [[31, 63, 33], [23, 46, 25], [24, 64, 20]], dada: [[43, 63, 33], [41, 46, 25], [42, 64, 20]], mama: [[56, 63, 33], [59, 46, 25], [59, 64, 20]], veer: [[67, 60, 36], [77, 43, 27], [76, 61.5, 22]] },
};
// What Daddy gets up to while he waits, a new one each time she comes.
const WAITING = [['looking', 'shop_hmm'], ['duck', 'quack'], ['horn', 'whinny'], ['wings', 'wool_flap'], ['cow', 'moo'], ['twohead', 'giggles']];
const PUFF = 'radial-gradient(circle,#fff 0 30%,#f4ead8 55%,#f4ead800 72%)';

function puff(p, x, y, size = 120, n = 7) { for (let i = 0; i < n; i++) { const d = make('i', 'np-puff'), a = i / n * 6.28; Object.assign(d.style, { left: x + 'px', top: y + 'px', width: size * .5 + 'px', height: size * .5 + 'px', background: PUFF }); p.air.append(d); p.move(d, [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: .95 }, { transform: `translate(calc(-50% + ${Math.cos(a) * size * .7}px),calc(-50% + ${Math.sin(a) * size * .45}px)) scale(1.3)`, opacity: 0 }], { duration: 700 + i * 60, easing: 'ease-out' }); p.later(() => d.remove(), 690); } }
const near = p => Math.min(p.root.clientWidth, p.root.clientHeight);

/** The four of them stand up behind the wall, play what she played, and duck down again. */
async function fromTheWall(p) {
  const made = p.now.made.tune, tune = p.tune ||= new Tune(p, made.beats, p.lamps);
  const four = [...new Set(made.beats.map(b => b.who))];
  for (const [i, who] of four.entries()) { if (!p.people.has('wall-' + who)) p.person('wall-' + who, AT.wall[who], { on: p.behind, art: name => ART + 'people/' + who + '/' + name + '.webp', pose: PLAY[who], label: who }); const b = p.people.get('wall-' + who).b; b.hidden = false; p.later(() => { if (i === 0 || i === four.length - 1) p.play('wall_toe'); p.move(b, [{ translate: '0 105%' }, { translate: '0 -5%', offset: .7 }, { translate: '0 0' }], { duration: 420, easing: 'ease-out' }); }, i * 130); }
  await p.wait(700 + four.length * 130);
  await tune.play({ hit: who => p.hop('wall-' + who, 1.1) });
  p.play('giggle'); await p.wait(420);
  for (const who of four) { const b = p.people.get('wall-' + who).b; void p.glide(b, [{ translate: '0 0' }, { translate: '0 108%' }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).then(() => { b.hidden = true; b.getAnimations?.().forEach(a => a.cancel()); }); }
  await p.wait(300);
}
/** At the party they are all out in front already. */
async function out(p) { p.tune ||= new Tune(p, p.now.made.tune.beats, p.lamps); await p.tune.play({ hit: who => p.hop(who, 1.1) }); }
async function lick(p) { p.play('lick_sweep'); p.pose('daddy', 'lick', 1500); await p.wait(520); p.play('mwah'); p.cat?.('crouch'); await p.wait(620); p.play('kitten_ask'); p.hop(p.catEl, 1); await p.wait(900); }
/** The rocket gives a hop as if it could not wait. */
async function hiccup(p) { const r = p.rocket; p.play('big_inhale'); void p.glide(r, [{ transform: 'none' }, { transform: 'scale(1.1,.88)', offset: .4 }, { transform: 'translateY(-16%) scale(.95,1.06)', offset: .62 }, { transform: 'none', offset: .84 }, { transform: 'scale(1.05,.95)', offset: .92 }, { transform: 'none' }], { duration: 900, easing: 'ease-in-out' }); await p.wait(430); p.play('raspberry'); const b = p.box(r); puff(p, b.x, b.bottom - 8, b.w * .8, 6); p.pose('daddy', 'tada', 1300); await p.wait(900); }

async function count(p) {
  // English has one through nine. Use it only when ten is available too.
  const recorded = new Set();
  try { if (await hasLocalLine('mkt_count_10')) recorded.add(10); } catch { /* Gujarati is complete */ }
  if (!p.alive) return;
  const tongue = tongueFor(10, p.now.times, recorded);
  const num = make('div', 'np-num'); p.root.append(num);
  const four = ['ba', 'dada', 'mama', 'veer', 'daddy'];
  for (let n = 10; n > 0; n--) {
    num.textContent = n; p.move(num, [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.15)', opacity: 1, offset: .4 }, { transform: 'translate(-50%,-50%)' }], { duration: 300, easing: 'ease-out' });
    // A fast tap still moves the button. Leave the number its final syllable.
    const spoken = p.say(countKey(n, tongue, recorded));
    p.move(p.button, [{ transform: 'none' }, { transform: 'scale(1.06,.86)' }, { transform: 'none' }], { duration: 200 });
    // They get lower and lower.
    const low = 1 - (11 - n) * .032; for (const id of four) { const el = p.people.get(id)?.body; if (el) { el.style.transform = `scale(${1 + (1 - low) * .5},${low})`; } }
    p.rocket.style.setProperty('--shake', (11 - n) * .35 + 'px'); p.rocket.classList.add('is-shaking');
    // She has only pressed it once and is watching: the hand shows that every number is hers.
    if (n === 8 && performance.now() - p.handAt > 1800) p.point(p.button);
    await Promise.all([p.pressed(1250, 420), Promise.race([spoken, p.wait(2400)])]);
    if (!p.alive) return;
  }
  num.remove(); p.rocket.classList.remove('is-shaking'); for (const id of four) { const el = p.people.get(id)?.body; if (el) el.style.transform = ''; }
}

/** Off it goes: across, back upside down, and up out of the picture. */
async function flight(p, { wild = true } = {}) {
  const r = p.rocket, b = p.box(r), W = p.root.clientWidth, H = p.root.clientHeight, go = (x, y) => `${x - b.x}px,${y - b.y}px`;
  r.style.zIndex = 300; r.classList.add('is-lit');
  const duck = (ms, back) => ['daddy', 'ba', 'dada', 'mama', 'veer'].forEach(id => { const q = p.people.get(id); if (!q) return; const at = p.box(q.b).x / W; p.later(() => { p.move(q.body, [{ transform: 'none' }, { transform: 'scale(1.16,.5)', offset: .25 }, { transform: 'scale(1.16,.5)', offset: .6 }, { transform: 'none' }], { duration: 620, easing: 'ease-out' }); }, ms * (back ? at : 1 - at) * .85); });
  if (wild && !p.calm) {
    const low = H * (p.tall ? .7 : .6);
    duck(720); void p.glide(r, [{ transform: 'none' }, { transform: `translate(${go(W * .62, low - H * .1)}) rotate(-70deg)`, offset: .3 }, { transform: `translate(${go(-W * .2, low)}) rotate(-92deg)` }], { duration: 760, easing: 'ease-in', fill: 'forwards' }); await p.wait(700); p.play('cat_zip'); await p.wait(420);
    duck(700, true); p.play('whoosh'); void p.glide(r, [{ transform: `translate(${go(-W * .2, low - H * .06)}) rotate(90deg)` }, { transform: `translate(${go(W * .5, low - H * .16)}) rotate(450deg)`, offset: .55 }, { transform: `translate(${go(W * 1.2, low - H * .05)}) rotate(452deg)` }], { duration: 820, fill: 'forwards' }); await p.wait(1150);
    p.play('slide_up'); void p.glide(r, [{ transform: `translate(${go(W * .5, H * 1.25)}) rotate(0deg)` }, { transform: `translate(${go(W * .5, -H * .45)}) rotate(0deg)` }], { duration: 760, easing: 'ease-in', fill: 'forwards' }); await p.wait(700);
  } else { p.play('slide_up'); void p.glide(r, [{ transform: 'none' }, { transform: `translate(0,${H * .03}px) scale(1.05,.94)`, offset: .2 }, { transform: `translate(${go(W * .5, -H * .45)}) rotate(4deg)` }], { duration: 1050, easing: 'ease-in', fill: 'forwards' }); await p.wait(1000); }
  await p.wait(620);
}
/** What she drew, as big as the sky. */
async function boom(p) {
  const W = p.root.clientWidth, H = p.root.clientHeight, lines = p.now.made.picture.lines, size = Math.min(W * .86, H * [.42, .35, .36][p.shape]), y = H * [.24, .2, .23][p.shape];
  p.play('sky_bloom'); const flash = make('div', 'np-flash'); p.root.append(flash); void p.glide(flash, [{ opacity: .85 }, { opacity: 0 }], { duration: 520 }); p.later(() => flash.remove(), 520); if (p.calm) flash.remove();
  p.sparks.burst(lines, { x: W / 2, y, size, hang: 3200 }); await p.wait(640); for (const id of Object.keys(HAPPY)) { p.pose(id, 'cheer'); p.later(() => p.hop(id, 1.4), Math.random() * 300); }
  await p.held();
  await p.wait(1500); for (const [x, k] of [[.2, .5], [.8, .5]]) { p.play(x < .5 ? 'pond_lip' : 'pond_drop'); p.sparks.burst(lines, { x: W * x, y: y * 1.05, size: size * k, hang: 1600 }); await p.wait(420); }
  await p.wait(900);
}
function dance(p, times = 1) { for (const id of Object.keys(HAPPY)) p.pose(id, PLAY[id] || HAPPY[id]); p.tune ||= new Tune(p, p.now.made.tune.beats, p.lamps); void p.tune.play({ times, hit: (who, i) => { p.hop(who, 1.2); if (i % 2) p.hop('daddy', .8); } }).then(() => { if (p.phase === 'after') for (const [id, pose] of Object.entries(HAPPY)) p.pose(id, pose); }); }

/** The first year: nothing. Then the cat, who has been looking at that ice cream all day. */
async function fizzle(p) {
  const r = p.rocket, H = p.root.clientHeight, all = ['ba', 'dada', 'mama', 'veer', 'daddy'];
  p.play('steam'); await p.wait(700); p.play('deflate'); const b = p.box(r); puff(p, b.x, b.bottom - 6, b.w * .5, 4); void p.glide(r, [{ transform: 'none' }, { transform: 'scale(1.12,.8)', offset: .4 }, { transform: 'scale(1.05,.93) rotate(5deg)' }], { duration: 700, fill: 'forwards' });
  for (const id of all) p.pose(id, 'looking'); await p.wait(1500);
  // Here he comes, along the front, with his eyes on the ice cream.
  p.at(p.catEl, AT.creep); p.catEl.style.zIndex = 310; p.catEl.style.visibility = ''; p.cat('crouch'); p.play('patter'); await p.glide(p.catEl, [{ transform: `translateX(${p.root.clientWidth * .3}px)` }, { transform: `translateX(${p.root.clientWidth * .12}px) translateY(-5%)`, offset: .5 }, { transform: 'none' }], { duration: 1000, easing: 'ease-in-out' });
  const c = p.box(p.catEl), held = p.box(p.cone); p.play('kitten_ask'); p.hop(p.catEl, .8); await p.wait(700);
  p.play('cat_zip'); p.cat('pounce'); void p.glide(p.catEl, [{ transform: 'none' }, { transform: `translate(${(held.x - c.x) * .6}px,${(held.y - c.y) - H * .12}px) rotate(-14deg)`, offset: .55 }, { transform: `translate(${held.x - c.x + 20}px,${held.y - c.y}px)` }], { duration: 480, easing: 'ease-out', fill: 'forwards' }); await p.wait(470);
  p.play('boing'); p.cone.style.visibility = 'hidden'; p.pose('daddy', 'missing-glasses', 1600);
  // The cone lands upside down on Dada. One scoop goes on by itself, and lands on the button.
  const dada = p.box(p.people.get('dada').b), size = held.w * 1.05, cone = make('span', 'np-flung'); cone.append(thing('cone', p.now.made.cone)); await p.throwTo(cone, held, { x: dada.x, y: dada.top + size * .12 }, { ms: 760, arc: H * .3, spin: 540, size });
  // From here on it is his hat: it hops when he hops, and it is still his when the iPad turns.
  cone.getAnimations?.().forEach(a => a.cancel()); cone.style.cssText = 'position:absolute;left:50%;top:4%;width:82%;aspect-ratio:1;transform:translate(-50%,-50%) rotate(180deg)'; p.people.get('dada').body.append(cone);
  p.play('shop_plop'); p.onHead = cone; p.pose('dada', 'puff', 900); await p.wait(420);
  const scoops = p.now.made.cone.scoops, scoop = make('span', 'np-flung'), but = p.box(p.button); scoop.append(thing('cone', { base: 'cup', scoops: [], topping: '' })); scoop.replaceChildren(Object.assign(new Image(), { src: 'assets/art/final/ice-cream-shop/' + (scoops.at(-1) || 'vanilla') + '.webp', alt: '' }));
  await p.throwTo(scoop, { x: dada.x, y: dada.top }, { x: but.x, y: but.top + but.h * .2 }, { ms: 820, arc: H * .26, spin: 300, size: size * .5 });
  p.play('sticky'); p.hop(p.button, .4); p.later(() => scoop.remove(), 1400); await p.wait(620);
  p.pose('dada', 'laughing'); p.cat('roll'); p.catEl.getAnimations?.().forEach(a => a.cancel()); p.at(p.catEl, AT.creep); p.catEl.style.zIndex = 310; r.getAnimations?.().forEach(a => a.cancel());
  await flight(p);
}
/** Another year: it goes at once, and somebody was asleep on the nose of it. */
async function rider(p) {
  p.catEl.style.visibility = 'hidden'; const cat = make('span', 'np-rider'); cat.append(Object.assign(new Image(), { src: ART + CAT.asleep + '.webp', alt: '' })); p.rocket.append(cat); await p.wait(250);
  await flight(p, { wild: false });
}
async function floatDown(p) {
  const W = p.root.clientWidth, H = p.root.clientHeight, dada = p.box(p.people.get('dada').b), s = near(p) * .2, el = make('span', 'np-floater'); el.append(Object.assign(new Image(), { src: ART + 'props/rain_umbrella.webp', alt: '', className: 'np-brolly' }), Object.assign(new Image(), { src: ART + CAT.pounce + '.webp', alt: '' }));
  Object.assign(el.style, { width: s + 'px', height: s * 1.5 + 'px', left: -s / 2 + 'px', top: -s * 1.5 + 'px' }); p.air.append(el); p.play('float_away');
  await p.glide(el, Array.from({ length: 9 }, (_, i) => { const t = i / 8; return { transform: `translate(${W * .72 + (dada.x - W * .72) * t + Math.sin(t * 9) * W * .06 * (1 - t)}px,${-20 + (dada.top + 26) * t}px) rotate(${Math.sin(t * 9 + 1) * 11}deg)` }; }), { duration: p.calm ? 10 : 3600, easing: 'linear', fill: 'forwards' });
  p.play('boing'); el.remove(); p.pose('dada', 'puff', 900); p.onHead?.remove(); p.onHead = null; p.catEl.style.visibility = ''; p.cat('roll'); p.hop('dada', 1); await p.wait(600);
}

async function show(p) {
  p.phase = 'show'; p.tune?.hush(); p.hush(); p.onHead?.remove(); p.onHead = null; p.cone.style.visibility = ''; p.pose('daddy', 'tada'); for (const who of Object.keys(PLAY)) p.pose(who, 'standing'); await count(p); if (!p.alive) return; void p.given();
  const first = p.now.times === 0; await (p.now.times % 2 ? rider(p) : fizzle(p)); await boom(p); if (!first && p.now.times % 2 === 0) await floatDown(p);
  p.rocket.querySelector('.np-rider')?.remove(); dance(p); await standRocket(p); sky(p);
}
/** A new rocket is dropped in with the same drawing on it, ready for as long as she likes. */
async function standRocket(p) { const r = p.rocket; await p.wait(1700); r.getAnimations?.().forEach(a => a.cancel()); r.classList.remove('is-lit'); r.style.zIndex = ''; p.at(r, AT.rocket); await p.glide(r, [{ transform: `translateY(${-p.root.clientHeight}px)` }, { transform: 'none', offset: .7 }, { transform: 'scale(1.1,.88)', offset: .8 }, { transform: 'none' }], { duration: 800, easing: 'ease-in' }); }
/** Every touch on the sky is one more of hers. */
function sky(p) {
  if (p.skyOn) return; p.skyOn = true; let n = 0;
  p.root.addEventListener('pointerdown', e => {
    if (p.phase !== 'after' || p.busy || !e.isPrimary || e.target.closest('button')) return; const a = p.root.getBoundingClientRect(), y = e.clientY - a.top; if (y > p.root.clientHeight * (p.tall ? .55 : .52)) return;
    n++; p.play(n % 4 ? (n % 2 ? 'pond_lip' : 'pond_drop') : 'paw_ring'); p.sparks.burst(p.now.made.picture.lines, { x: e.clientX - a.left, y, size: near(p) * (.26 + (n * 37 % 20) / 100), hang: 1100, most: 180 });
  });
}

const jump = p => p.move(p.button, [{ transform: 'none' }, { transform: 'scale(1.12,.84)', offset: .2 }, { transform: 'translateY(-34%) scale(.95,1.1)', offset: .5 }, { transform: 'none', offset: .8 }, { transform: 'scale(1.05,.94)', offset: .9 }, { transform: 'none' }], { duration: 620, easing: 'ease-out' });

export default {
  build(p) {
    const w = WAITING[(p.now.visits - 1) % WAITING.length];
    p.rope.innerHTML = ROPE; const row = make('span', 'np-row'); p.rope.append(row); const need = p.need('tune', null, '', p.rope); need.prepend(row); p.lamps = lanterns(row, p.now.made.tune?.beats);
    p.table = p.prop('next/party/table.webp', AT.table, 'np-table');
    p.stand = p.prop('next/party/stand.webp', AT.stand, 'np-stand'); p.stand.style.zIndex = 88; p.need('cone', AT.stand).style.zIndex = 89;
    p.rocket = p.need('picture', AT.rocket, 'np-rocket'); const skin = Object.assign(new Image(), { src: ART + 'next/party/rocket.webp', alt: '', className: 'np-skin' }); p.rocket.prepend(skin, make('span', 'np-flame'));
    p.person('daddy', AT.daddy, { pose: p.now.held ? 'tada' : w[0], label: 'Daddy', tap: () => { p.play(laughFor('daddy', p.phase === 'build' ? w[1] : 'chuckle')); p.hop('daddy', 1.2); } });
    p.catEl = p.at(press('np-cat', 'Chellar'), AT.cat); p.catEl.append(Object.assign(new Image(), { alt: '' })); p.floor.append(p.catEl); p.cat = pose => { p.catEl.firstChild.src = ART + CAT[pose] + '.webp'; }; p.cat(p.now.made.cone ? 'crouch' : p.now.visits % 2 ? 'sit' : 'asleep'); p.catEl.addEventListener('click', () => { p.hop(p.catEl.firstChild, 1); if (!p.busy) p.play(p.now.made.cone ? 'kitten_ask' : 'meow'); });
    for (const who of Object.keys(PLAY)) for (const pose of [PLAY[who], HAPPY[who]]) new Image().src = ART + 'people/' + who + '/' + pose + '.webp';
  },
  /** The empty place, or what she put in it. */
  dress(p, kind, made, inner) {
    if (kind === 'tune') { inner.replaceChildren(); if (!made) inner.innerHTML = '<svg class="np-note" viewBox="0 0 64 64" aria-hidden="true"><path d="M25 47V14l26-6v32" fill="none" stroke="#5a3a2c" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><ellipse cx="17" cy="48" rx="10" ry="7.5" fill="#f2645a" stroke="#5a3a2c" stroke-width="4"/><ellipse cx="43" cy="41" rx="10" ry="7.5" fill="#f5b21f" stroke="#5a3a2c" stroke-width="4"/></svg>'; }
    if (kind === 'cone' && !made) inner.innerHTML = '<svg class="np-ghost" viewBox="0 0 100 100" aria-hidden="true"><path d="M34 58 50 99 66 58Z"/><circle cx="50" cy="40" r="24"/></svg>';
    if (kind === 'cone') p.cone = inner;
    if (kind === 'picture' && !made) inner.innerHTML = PENCIL;
  },
  arrive: {
    async tune(p) { p.lamps.forEach((el, i) => { el.style.opacity = 0; p.later(() => { el.style.opacity = ''; p.play('drip'); p.move(el, [{ transform: 'translate(-50%,-160%)' }, { transform: 'translate(-50%,14%)', offset: .7 }, { transform: 'translate(-50%,0)' }], { duration: 380, easing: 'ease-out' }); }, i * 110); }); await p.wait(p.lamps.length * 110 + 400); await fromTheWall(p); },
    async cone(p) { const at = p.box(p.cone); p.cone.style.visibility = 'hidden'; const fly = make('span'); fly.append(thing('cone', p.now.made.cone)); p.play('whoosh'); await p.throwTo(fly, { x: 60, y: 60 }, at, { ms: 760, arc: 60, spin: 360, size: at.w }); fly.remove(); p.cone.style.visibility = ''; p.play('shop_plop'); p.hop(p.cone, .6); await p.wait(300); await lick(p); },
    async picture(p) { const inner = p.needs.get('picture').inner, at = p.box(inner); inner.style.visibility = 'hidden'; const fly = make('span'); fly.append(thing('picture', p.now.made.picture)); p.play('whoosh'); await p.throwTo(fly, { x: 60, y: 60 }, at, { ms: 820, arc: 80, size: at.w }); fly.remove(); inner.style.visibility = ''; p.play('place'); p.pose('daddy', 'proud', 1500); await p.wait(500); await hiccup(p); },
  },
  again: { tune: p => p.people.has('ba') ? out(p) : fromTheWall(p), cone: lick, picture: hiccup },
  /** Coming back another day: he has been waiting, in his own way. */
  async visit(p) { if (!p.newDay) return; await p.wait(500); p.play(WAITING[(p.now.visits - 1) % WAITING.length][1]); p.hop('daddy', 1); },
  async ready(p) {
    await p.wait(300); p.play('way_tug'); p.root.classList.add('is-night'); await p.wait(1300); p.pose('daddy', 'tada'); p.play(laughFor('daddy', 'hoho'));
    // The ice cream is his now, and he is not going to put it down.
    const cone = p.needs.get('cone').b; p.stand.style.visibility = 'hidden'; cone.classList.add('is-held'); p.at(cone, AT.held); cone.style.zIndex = 250; p.move(cone, [{ transform: 'translate(60%,40%)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
    ['ba', 'dada', 'mama', 'veer'].forEach((who, i) => { p.person(who, AT[who], { pose: 'standing', label: who }); const b = p.people.get(who).b; p.move(b, [{ translate: (i % 2 ? 90 : -70) + 'vw 0' }, { translate: '-50% 0' }], { duration: 900 + i * 120, easing: 'cubic-bezier(.3,.8,.4,1)' }); }); p.play('cat_steps'); await p.wait(1250);
    p.button = p.at(press('np-button', 'Count down'), AT.button); p.button.append(Object.assign(new Image(), { src: ART + 'next/party/button.webp', alt: '' })); p.floor.append(p.button); p.play('stamp_press'); await p.glide(p.button, [{ transform: 'translateY(120%)' }, { transform: 'translateY(-26%)', offset: .6 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' });
    // Every press moves the count along. If she only watches, the family counts by itself.
    p.pressed = (most, least) => new Promise(done => { const from = performance.now(); let over = false; const end = () => { if (over || !p.alive) return; over = true; p.wake = null; done(); }; p.wake = () => { const left = least - (performance.now() - from); if (left > 0) p.later(end, left); else end(); }; p.later(end, most); });
    const launch = () => {
      p.hop(p.button, .3);
      if (p.phase === 'show') p.wake?.();
      else if (p.phase === 'ready') p.begin(() => show(p));
      else if (p.phase === 'after' && !p.busy) p.sparks.burst(p.now.made.picture.lines, {
        x: p.root.clientWidth / 2, y: p.root.clientHeight * .24, size: near(p) * .4, hang: 1100, most: 180,
      });
    };
    p.button.addEventListener('pointerdown', launch);
    p.button.addEventListener('click', e => { if (e.detail === 0) launch(); });
    p.everybody(id => p.hop(id, .8), 90); void p.yourTurn(900);
  },
  /** Nobody waits for her to guess. The button jumps, and a hand shows how. */
  ask(p) {
    if (p.phase === 'ready' && p.button) return { key: 'button', el: p.button, sign: quiet => { if (!quiet) p.play('wall_toe'); jump(p); } };
    // Afterwards the whole sky is hers, and the button sends up another.
    if (p.phase !== 'after' || !p.skyOn) return null; const n = p.patience.shown; if (n % 3 === 2) return { key: 'sky', el: p.button, sign: () => jump(p) };
    // Never where the lantern rope is: a touch there plays her tune.
    p.high ||= p.air.appendChild(make('i', 'np-high')); Object.assign(p.high.style, { position: 'absolute', width: '2px', height: '2px', left: p.tall ? 18 + n * 37 % 24 + '%' : 22 + n * 37 % 50 + '%', top: (p.tall ? 28 : 9) + n * 13 % 6 + '%' });
    return { key: 'sky', el: p.high, sign: () => { const at = p.box(p.high); p.sparks.burst(p.now.made.picture.lines, { x: at.x, y: at.y, size: near(p) * .22, hang: 900, most: 140 }); } };
  },
  /** She came back on the same evening: they are all still here. */
  async after(p) { p.root.classList.add('is-late'); await this.ready(p); p.phase = 'after'; dance(p, 1); sky(p); },
  stop(p) { p.tune?.destroy(); },
};
