// Bear's surprise party, and Bear is asleep in the middle of it.
//
// Her word goes on the banner, her drawing is the cake, and the bag she drew on is the
// present. Everything that arrives makes a noise, one of Bear's eyes opens, and everybody
// freezes. When it is all there they hide, and she wakes him. He gets such a fright that he
// goes straight up through his own name and comes down in her cake. The next time he was
// only pretending, and it is everybody else who goes up. Then his present gets up and runs,
// because Chellar is in it: every touch gets something out of it, and the last one is him.
import { make, press, PENCIL, ART } from './place.js';
import { thing, letterSVG } from './things.js';
import { shopArt } from '../shop/plan.js';
import { laughFor } from '../../audio/room-sounds.js';

const BEAR = pose => ART + 'next/party/bear-' + pose + '.webp', CAT = { sit: 'stories/black-cat', crouch: 'gags/chellar-crouch', pounce: 'gags/chellar-pounce', roll: 'gags/chellar-roll' };
// x, foot, height: on its side, upright, on an upright phone.
const AT = {
  hiralba: [[10, 93, 43], [15, 84.5, 36], [13, 83, 26]], table: [[48, 84, 18], [50, 72, 17], [50, 75, 12.4]], cake: [[48, 70.5, 18], [50, 58.3, 17.5], [50, 65, 13]], bag: [[27, 97, 23], [23.5, 99, 15.8], [22, 98, 13]], bear: [[78, 95.5, 37], [77, 97.5, 32], [77, 97, 23]], cat: [[64, 94, 15], [48, 96, 13], [57, 96, 9.5]],
  ba: [[36, 81, 40], [27, 70, 34], [30, 73, 25]], dada: [[48, 81, 41], [50, 70, 35], [50, 73, 26]], mama: [[60, 81, 40], [73, 70, 34], [70, 73, 25]], onTable: [[53.5, 80, 30], [62, 67, 26], [62, 71.2, 19]],
  // Once they have jumped up, the three at the table stand apart, so nobody's face is behind Bear.
  apart: { ba: [[35, 81, 40], [16, 70, 34], [29, 73, 25]], dada: [[44, 81, 41], [39, 70, 35], [46, 73, 26]], mama: [[62, 81, 40], [84, 70, 34], [78, 73, 25]] },
  // These four hide behind the yard wall, with only their hair showing.
  behind: { hiralba: [[9, 73, 41], [12, 50, 31], [15, 69, 25]], veer: [[25.5, 63, 39], [37, 43, 32], [35, 64, 25]], ishan: [[72.5, 58.5, 47], [62.5, 41.4, 40], [66, 61, 32]], daddy: [[90, 73, 42], [88, 50, 32], [87, 69, 26]] },
};
const ALL = ['ba', 'dada', 'mama', 'daddy', 'veer', 'ishan'], MESSY = ['veer', 'ba', 'mama', 'hiralba', 'ishan', 'daddy'];
// What Hiral Ba is up to, a new thing each time she looks in.
const WAITING = [['look-up', 'shop_hmm'], ['sweep', 'sheet_swish'], ['fishface', 'bubble'], ['cocoa', 'gulp'], ['tutu', 'froufrou'], ['brush', 'velvet_scritch']];
const SHH = { shh: [ART + 'next/party/hiralba-shh.webp', 1], point: [ART + 'next/party/hiralba-point.webp', 1, 11, 24] };
// Two balloons hold his name up over everybody's head. The string to each post, on its side, upright
// and on an upright phone, in hundredths of the rope's own box.
const HUNG = [['is-wide', 24, -112], ['is-tall', 18, -52], ['is-phone', 18, -88]].map(([cls, x, y]) => { const d = `M0 6Q${x * .7} 0 ${x} ${y}M100 6Q${100 - x * .7} 0 ${100 - x} ${y}`; return `<svg class="np-cord ${cls}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="#7a4a24" stroke-width="5" vector-effect="non-scaling-stroke"/><path d="${d}" fill="none" stroke="#e0b277" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; }).join('');
const LAUGH = { ba: 'clapping', dada: 'laughing', mama: 'clapping', daddy: 'proud', veer: 'cheer', ishan: 'cheer', hiralba: 'cheer' };

const asleep = (p, pose = 'asleep') => { p.bearPic.src = BEAR(pose); };
/** A noise. One eye opens, everybody turns to stone, and he goes back to sleep. */
async function nearlyAwake(p) {
  if (p.phase !== 'build' && p.phase !== 'open') return;
  asleep(p, 'peek'); p.play('tiny_peep'); p.root.classList.add('is-frozen'); p.move(p.bear, [{ rotate: '0deg' }, { rotate: '3deg' }, { rotate: '0deg' }], { duration: 260 }); p.pose('hiralba', 'shh'); p.cat('crouch'); await p.wait(500); p.play('big_inhale');
  await p.wait(1500); asleep(p); p.play('wall_snore'); p.root.classList.remove('is-frozen'); await p.wait(1150); p.pose('hiralba', p.mood); p.cat('sit'); await p.wait(650); p.hop('hiralba', .6);
}
async function letters(p) { const row = [...p.word.querySelectorAll('.pt-letters i')]; for (const [i, el] of row.entries()) { p.play(i % 2 ? 'wall_toe' : 'stamp_press'); p.move(el, [{ transform: 'none' }, { transform: `translateY(-22%) rotate(${i % 2 ? 9 : -9}deg) scale(1.16)`, offset: .4 }, { transform: 'none' }], { duration: 360, easing: 'ease-out' }); await p.wait(230); } await p.wait(200); }
async function bagWiggles(p) { const el = p.needs.get('bag').b; p.play('stock_rustle'); p.move(el, [{ transform: 'none' }, { transform: 'rotate(-7deg)' }, { transform: 'rotate(8deg) translateY(-6%)' }, { transform: 'rotate(-5deg)' }, { transform: 'none' }], { duration: 620, easing: 'ease-in-out' }); await p.wait(500); p.play('mouse_chat'); await p.wait(500); }
async function sniff(p) { p.cat('crouch'); p.play('snuffle'); p.hop(p.needs.get('picture').inner, .5); await p.wait(650); p.cat('sit'); }

const duck = (p, id, on = true) => { const b = p.people.get(id)?.b; if (!b) return; b.classList.add('is-low'); b.classList.toggle('is-ducked', on); if (!on) p.later(() => { if (!b.classList.contains('is-ducked')) b.classList.remove('is-low'); }, 300); };
/** Three of them are behind the wall from the start and cannot wait. Touch one and up he comes. */
const EARLY = ['veer', 'ishan', 'daddy'];
function early(p, who) {
  p.person(who, AT.behind[who], { on: p.behind, label: who, tap: () => {
    p.play(laughFor(who, 'giggle')); if (p.phase !== 'build') { p.hop(who); return; }
    duck(p, who, false); p.pose(who, 'cheer', 1300); p.hop(who, 1); p.later(() => { if (p.phase === 'build') duck(p, who); }, 1100);
  } }); p.people.get(who).b.classList.add('is-ducked');
}
/** The first time of all: up they jump, far too soon. Bear opens one eye, and Hiral Ba hushes them. */
async function tooSoon(p) {
  EARLY.forEach((who, i) => p.later(() => { duck(p, who, false); p.pose(who, 'cheer'); p.hop(who, 1.3); }, i * 170)); p.play('giggles'); await p.wait(1250);
  asleep(p, 'peek'); p.play('tiny_peep'); p.pose('hiralba', 'shh', 2600); p.hop('hiralba', .7); await p.wait(450); p.play('shh');
  EARLY.forEach((who, i) => p.later(() => { p.pose(who, 'standing'); duck(p, who); }, i * 110)); await p.wait(800); asleep(p); p.play('wall_snore'); p.hop(p.bear, .3); await p.wait(500);
}
async function comeAndHide(p) {
  // Hiral Ba puts down whatever she was doing and slips round behind the wall.
  const front = p.people.get('hiralba'); if (!front.b.closest('.np-behind')) { p.play('cat_steps'); void p.glide(front.b, [{ translate: '-50% 0' }, { translate: '-46vw 0' }], { duration: 600, easing: 'ease-in', fill: 'forwards' }).then(() => front.b.remove()); p.people.delete('hiralba'); }
  for (const [who, spots] of Object.entries(AT.behind)) if (!p.people.has(who)) { p.person(who, spots, { on: p.behind, pose: who === 'hiralba' ? 'shh' : 'standing', label: who, extra: who === 'hiralba' ? SHH : {} }); p.people.get(who).b.classList.add('is-ducked'); }
  for (const [i, who] of ['ba', 'dada', 'mama'].entries()) {
    if (p.people.has(who)) continue; p.person(who, AT[who], { pose: 'standing', label: who }); const b = p.people.get(who).b, side = AT[who][p.shape][0] < 50 ? -1 : 1;
    // On tiptoe: up and down, up and down.
    p.move(b, Array.from({ length: 9 }, (_, k) => ({ translate: `calc(-50% + ${side * (60 - k * 7.5)}vw) ${k % 2 ? -2.5 : 0}vh` })), { duration: 1500 + i * 90, easing: 'linear' }); p.later(() => { duck(p, who); p.play(i % 2 ? 'wall_step' : 'wall_toe'); }, 1650 + i * 150);
  }
  p.play('cat_steps'); await p.wait(2150); for (const [i, who] of Object.keys(AT.behind).entries()) p.later(() => { p.hop(who, .5); if (!i) p.play('tiny_peep'); }, i * 130); await p.wait(600);
  hide(p);
}
/** They are all down, Bear is asleep, and it is her turn. Nobody can call out, so they show
 * her: Hiral Ba points at him, Dada throws a marigold at him, Chellar pats him. */
function hide(p) { p.phase = 'ready'; void coax(p); }
async function coax(p) {
  const mine = p.coaxing = {}, on = () => p.phase === 'ready' && p.coaxing === mine && p.alive, up = async (who, pose, ms) => { duck(p, who, false); p.pose(who, pose, ms); p.hop(who, .4); };
  const turns = [
    async first => { up('hiralba', 'point', 2300); if (first) void p.tell('ready', 'shh'); await p.wait(700); if (!on()) return; p.hop(p.bear, .35); if (first) p.play('wall_snore'); p.point(p.bear); await p.wait(1700); if (on()) duck(p, 'hiralba'); },
    async first => { up('dada', 'kite-flying', 1500); await p.wait(450); if (!on()) return; const flower = make('span'), from = p.box(p.people.get('dada').b), at = p.box(p.bear); flower.append(Object.assign(new Image(), { src: ART + 'next/fire/marigold.webp', alt: '' })); flower.className = 'np-flung'; const size = at.w * .3; await p.throwTo(flower, { x: from.x, y: from.top + from.h * .2 }, { x: at.x, y: at.top + at.h * .16 }, { ms: 620, arc: at.h * .5, spin: 300, size }); if (!on()) { flower.remove(); return; } if (first) p.play('wall_toe'); p.hop(p.bear, .4); void p.throwTo(flower, { x: at.x, y: at.top + at.h * .16 }, { x: at.x - at.w * .5, y: at.bottom - size * .4 }, { ms: 520, arc: at.h * .2, spin: 200, size }).then(() => p.later(() => flower.remove(), 2600)); await p.wait(650); if (on()) duck(p, 'dada'); },
    async () => { const cat = p.box(p.catEl), at = p.box(p.bear), dx = at.x - at.w * .46 - cat.x; p.cat('crouch'); await p.glide(p.catEl, [{ transform: 'none' }, { transform: `translateX(${dx}px)` }], { duration: 700, easing: 'ease-in-out', fill: 'forwards' }); if (on()) { p.cat('pounce'); p.hop(p.bear, .4); await p.wait(500); if (on()) { p.point(p.bear); } await p.wait(900); } p.cat('sit'); p.catEl.getAnimations?.().forEach(a => a.cancel()); },
    async () => { for (const [i, who] of ['daddy', 'veer', 'mama', 'ishan', 'ba'].entries()) p.later(() => { if (!on()) return; up(who, 'looking', 1300); p.later(() => { if (on()) duck(p, who); }, 900); }, i * 170); await p.wait(1900); },
  ];
  p.bear.classList.add('is-asked'); await p.wait(500);
  for (let n = 0; on(); n++) { await turns[n % turns.length](n < 2); await p.wait(n < 5 ? 1900 : n < 9 ? 7000 : 14000); }
}

/** A bite of cake: sponge, cream, and icing in the colour she drew it with. */
function bite(p) {
  const drawn = p.now.made.picture.lines.reduce((n, l) => n.set(l.c, (n.get(l.c) || 0) + l.p.length), new Map()), icing = [...drawn].sort((a, b) => b[1] - a[1])[0][0];
  return `<svg viewBox="0 0 100 92" aria-hidden="true"><g stroke="#6a3a24" stroke-width="5" stroke-linejoin="round"><path d="M12 44 88 40 84 80Q50 94 17 82Z" fill="#f6cf86"/><path d="M13 57Q50 68 87 55L86 67Q50 79 15 69Z" fill="#fffaf0" stroke-width="3"/><path d="M8 44Q4 18 34 15 52-2 70 14 98 16 93 42 88 56 80 44 72 62 63 46 52 62 42 47 32 64 24 48 14 58 8 44Z" fill="${icing}"/></g><path d="M22 32Q26 22 38 23" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/><g fill="#ffe07a"><circle cx="54" cy="24" r="4"/><circle cx="74" cy="30" r="4"/><circle cx="42" cy="37" r="4"/></g></svg>`;
}
/** Her cake goes up, and a bite of it comes down on everybody's head: never over a face. */
function crumbs(p, from, to) {
  const size = Math.max(30, from.w * .34);
  return to.map((who, i) => { const el = make('span', 'np-crumb', bite(p)), b = p.box(p.people.get(who).img), end = { x: b.x + (i % 2 ? 1 : -1) * size * .3, y: b.top + size * .1 }; void p.throwTo(el, { x: from.x, y: from.y }, end, { ms: 520 + i * 60, arc: 130 + i * 20, spin: (i % 2 ? 1 : -1) * 372, size }).then(() => { if (!i) p.play('brush_dab'); p.hop(who, .7); }); return { el, who, end, size }; });
}
/** And it is far too good to leave there. */
async function lickUp(p) {
  for (const [i, c] of (p.crumbs || []).entries()) p.later(() => {
    const b = p.box(p.people.get(c.who).img), spin = (i % 2 ? 1 : -1) * 372, at = (x, y, k) => ({ transform: `translate(${x}px,${y}px) rotate(${spin}deg) scale(${k})` }); p.pose(c.who, 'tasting', 900); p.play(i % 3 ? 'munch' : 'gulp'); p.hop(c.who, .5);
    void p.glide(c.el, [at(c.end.x, c.end.y, 1), at(b.x, b.top + b.h * .3, .25)], { duration: 260, easing: 'ease-in', fill: 'forwards' }).then(() => c.el.remove());
  }, i * 150);
  await p.wait((p.crumbs?.length || 0) * 150 + 950); p.crumbs = null;
}
/** Up he goes, through his own name. Whoever is nearest catches a letter. */
async function through(p) {
  const b = p.box(p.bear), H = p.root.clientHeight, word = p.box(p.word); asleep(p, 'fly'); p.play('boo_answer'); p.bear.style.zIndex = 300;
  void p.glide(p.bear, [{ transform: 'scale(1.1,.8)' }, { transform: `translate(${(word.x - b.x) * .7}px,${word.y - b.y}px) rotate(-20deg)`, offset: .5 }, { transform: `translate(${word.x - b.x}px,${-H * 1.1}px) rotate(30deg)` }], { duration: 760, easing: 'ease-out', fill: 'forwards' }); await p.wait(330);
  p.play('rubber_pull'); const row = [...p.word.querySelectorAll('.pt-letters i')], heads = ['hiralba', 'ba', 'mama', 'daddy']; p.word.classList.add('is-torn'); p.half = Object.assign(new Image(), { src: ART + 'next/party/banner.webp', alt: '', className: 'np-half' }); p.word.append(p.half); p.move(p.half, [{ transform: 'none' }, { transform: 'rotate(-106deg) scale(.8)', offset: .35 }, { transform: 'rotate(-66deg) scale(.8)', offset: .6 }, { transform: 'rotate(-95deg) scale(.8)', offset: .82 }, { transform: 'rotate(-86deg) scale(.8)' }], { duration: 1500, easing: 'ease-in-out' }); p.move(p.rope, [{ transform: 'none' }, { transform: 'translateY(-14%)' }, { transform: 'translateY(8%)' }, { transform: 'none' }], { duration: 420 });
  p.loose = row.map((el, i) => { const from = p.box(el), who = heads[i % heads.length], q = p.box(p.people.get(who).b), size = from.w * 1.15, fly = press('np-letter', p.now.made.word.word[i]); fly.innerHTML = letterSVG(p.now.made.word.letters[i], i); el.style.visibility = 'hidden'; void p.throwTo(fly, from, { x: q.x, y: q.top - size * .24 }, { ms: 900 + i * 120, arc: H * .16, spin: 360, size }).then(() => { if (i % 2 === 0) p.play('stamp_press'); p.hop(who, .6); }); return { fly, el, from, size }; });
  for (const one of p.loose) one.fly.addEventListener('click', () => { if (p.busy && p.phase !== 'after') return; void mend(p, one); });
  await p.wait(900);
}
async function mend(p, one) { if (one.home) return; one.home = true; p.play('kiss_flight'); const at = p.box(one.el); await p.throwTo(one.fly, p.box(one.fly), at, { ms: 520, arc: 70, spin: 360, size: one.size, scale: at.w / one.size }); one.fly.remove(); one.el.style.visibility = ''; p.play('place'); if (p.loose?.every(l => l.home)) { if (p.half) { const half = p.half; p.half = null; await p.glide(half, [{ transform: 'rotate(-86deg) scale(.8)' }, { transform: 'rotate(7deg)', offset: .75 }, { transform: 'none' }], { duration: 420, easing: 'ease-in-out' }); half.remove(); p.play('stamp_press'); } p.word.classList.remove('is-torn'); await letters(p); p.play('cheer'); p.everybody(id => p.hop(id, 1), 70); } }
async function splat(p) {
  const cake = p.box(p.needs.get('picture').inner); p.play('fall_whistle'); const dark = make('i', 'np-shadow'); Object.assign(dark.style, { left: cake.x + 'px', top: cake.bottom - cake.h * .04 + 'px', width: cake.w * 1.1 + 'px', transform: 'translate(-50%,-50%)', zIndex: 85 }); p.floor.append(dark); p.move(dark, [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 }, { transform: 'translate(-50%,-50%)', opacity: .5 }], { duration: 900 }); await p.wait(820);
  // Measured where he sits, and he turns over about his feet: head first, into the very middle of it.
  p.bear.getAnimations?.().forEach(a => a.cancel()); const b = p.box(p.bear), x = cake.x - b.x, y = cake.y - b.h * .42 - b.bottom; void p.glide(p.bear, [{ transform: `translate(${x}px,${-b.bottom - b.h * 1.1}px) rotate(180deg)` }, { transform: `translate(${x}px,${y}px) rotate(180deg)` }], { duration: 340, easing: 'ease-in', fill: 'forwards' }); await p.wait(330);
  dark.remove(); p.play('dunk_splash'); p.needs.get('picture').b.style.visibility = 'hidden'; p.crumbs = crumbs(p, cake, MESSY); p.move(p.table, [{ transform: 'none' }, { transform: 'scale(1.06,.8)' }, { transform: 'none' }], { duration: 340 }); await p.wait(120);
  p.bear.getAnimations?.().forEach(a => a.cancel()); p.bear.style.visibility = 'hidden'; await p.wait(900);
  // Up he comes behind the table, wearing it.
  p.at(p.bear, AT.onTable); p.bear.style.zIndex = p.table.style.zIndex - 1; asleep(p, 'cake'); p.bear.style.visibility = ''; p.play('dunk_blub'); await p.glide(p.bear, [{ transform: 'scale(.8,.16)' }, { transform: 'scale(.96,1.08)', offset: .7 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' }); p.play('baby_laugh'); smiles(p);
}
/** He is down: nobody goes on looking for him. */
const smiles = p => { for (const [id, pose] of Object.entries(LAUGH)) p.pose(id, pose); };
/** He was only pretending. */
async function pretending(p) {
  asleep(p, 'peek'); p.play('chuckle'); await p.wait(900); asleep(p, 'fly'); p.play('roar'); p.bear.style.zIndex = 300; void p.glide(p.bear, [{ transform: 'none' }, { transform: 'scale(1.2,.8)', offset: .2 }, { transform: 'translateY(-26%) scale(1.25)', offset: .5 }, { transform: 'none' }], { duration: 700, easing: 'ease-out' }); await p.wait(260);
  const H = p.root.clientHeight; p.play('cheer'); for (const [i, who] of [...ALL, 'hiralba'].entries()) { duck(p, who, false); p.pose(who, who === 'ishan' || who === 'veer' ? 'cheer' : 'looking'); const b = p.people.get(who).b; p.move(b, [{ transform: 'none' }, { transform: `translateY(${-H}px) rotate(${i % 2 ? 40 : -40}deg)` }], { duration: 640 + i * 40, easing: 'ease-out', fill: 'forwards' }); }
  await p.wait(1100); p.play('giggle'); p.hop(p.bear, 1); await p.wait(700); asleep(p, 'peek'); await p.wait(500);
  for (const [i, who] of ['ishan', 'veer', 'hiralba', 'ba', 'mama', 'daddy'].entries()) { const b = p.people.get(who).b; if (!i) p.play('fall_whistle'); void p.glide(b, [{ transform: `translateY(${-H}px)` }, { transform: 'none', offset: .72 }, { transform: 'scale(1.12,.8)', offset: .82 }, { transform: 'none' }], { duration: 460, easing: 'ease-in' }).then(() => { b.getAnimations?.().forEach(a => a.cancel()); p.play(i % 2 ? 'wall_toe' : 'wall_step'); }); await p.wait(330); }
  // And Dada, last, into the cake.
  await p.wait(800); p.play('fall_whistle'); await p.wait(500); const b = p.people.get('dada').b, cake = p.box(p.needs.get('picture').inner); b.getAnimations?.().forEach(a => a.cancel()); p.play('dunk_splash'); p.needs.get('picture').b.style.visibility = 'hidden'; p.pose('dada', 'puff', 1100); await p.glide(b, [{ transform: `translateY(${-H * .6}px)` }, { transform: 'scale(1.1,.8)', offset: .6 }, { transform: 'none' }], { duration: 330 }); p.crumbs = crumbs(p, cake, ['ba', 'dada', 'mama', 'daddy', 'veer', 'ishan']); await p.wait(700); asleep(p, 'fly'); p.play('baby_laugh'); smiles(p);
}
/** Chellar has always loved a bag. In he goes, his ears stay out, and the present gets up and runs.
 * Whenever she catches it something comes out: what she put in it, straight to Bear; more of the
 * cat; and then all of him, on Bear's head. Then the party is complete, and it looks complete. */
async function present(p) {
  const { b, inner } = p.needs.get('bag'), spots = [AT.bear.some((s, i) => i === p.shape && Math.abs(p.box(p.bear).x / p.root.clientWidth * 100 - s[0]) < 9) ? [[52, 98, 23], [47, 98.5, 18], [47, 98, 13]] : [[62, 98, 23], [60, 98.5, 18], [60, 98, 13]], [[12, 99, 23], [24, 89, 18], [30, 88, 13]], [[38, 98, 23], [44, 99, 18], [44, 99, 13]]]; p.caught = 0;
  const bag = p.box(b), cat = p.box(p.catEl); p.cat('crouch'); p.play('cat_steps'); p.hop(p.catEl.firstChild, .5); await p.wait(500);
  await p.glide(p.catEl, [{ transform: 'none' }, { transform: `translate(${(bag.x - cat.x) * .8}px,0)`, offset: .6 }, { transform: `translate(${bag.x - cat.x}px,${bag.top - cat.y}px) scale(.9)`, offset: .85 }, { transform: `translate(${bag.x - cat.x}px,${bag.y - cat.y}px) scale(.6)` }], { duration: 1000, easing: 'ease-in-out' });
  p.catEl.style.visibility = 'hidden'; b.style.zIndex = 310; b.classList.add('is-loose'); const peep = make('span', 'np-peep'); peep.append(Object.assign(new Image(), { src: ART + CAT.sit + '.webp', alt: '' })); inner.prepend(peep);
  // Three paws over the present: one is filled for every catch, so she sees how many are left.
  const paws = make('span', 'np-paws'); for (let i = 0; i < 3; i++) paws.append(make('i')); b.append(paws);
  await bagWiggles(p); peep.classList.add('is-out'); p.play('kitten_ask'); p.hop(inner, .5); await p.wait(500);
  let spot = -1; const dash = async () => { const from = p.box(b); p.at(b, spots[++spot % 3]); b.style.zIndex = 310; const to = p.box(b); p.play('cat_scamp'); await p.glide(b, Array.from({ length: 9 }, (_, i) => { const t = 1 - i / 8; return { transform: `translate(${(from.x - to.x) * t}px,${(from.y - to.y) * t - (i % 2 ? 34 : 0)}px) rotate(${i === 8 ? 0 : i % 2 ? 9 : -9}deg)` }; }), { duration: 900, easing: 'linear' }); };
  // It cannot keep still: a small jump every second or two says that it is alive, and hers to catch.
  // Left alone it is off again, as she was told: "The present is running away!"
  let still = 0; const fidget = () => { if (!p.runaway) return; if (p.busy) still = 0; else if (++still % 4 === 0 && p.hand.hidden && !p.calm) void dash(); else p.move(inner, [{ transform: 'none' }, { transform: 'translateY(-9%) rotate(-6deg)', offset: .3 }, { transform: 'none', offset: .55 }, { transform: 'translateY(-5%) rotate(5deg)', offset: .78 }, { transform: 'none' }], { duration: 560, easing: 'ease-in-out' }); p.later(fidget, 1500); };
  p.runaway = async () => { if (p.busy) return; await p.once(async () => {
    const caught = ++p.caught, at = p.box(b), bear = p.box(p.bear); paws.children[caught - 1]?.classList.add('is-on'); void p.say('mkt_count_' + caught); p.play(caught < 3 ? 'giggle' : 'kitty_pop'); await p.glide(inner, [{ transform: 'none' }, { transform: 'scale(1.2,.72)', offset: .4 }, { transform: 'scale(.9,1.14)', offset: .75 }, { transform: 'none' }], { duration: 280, easing: 'ease-out' });
    if (caught === 1) { const treat = make('span', 'np-flung'); treat.append(Object.assign(new Image(), { src: shopArt(p.now.made.bag.good), alt: '' })); p.play('pop'); await p.throwTo(treat, { x: at.x, y: at.top + at.h * .2 }, { x: bear.x, y: bear.top + bear.h * .3 }, { ms: 720, arc: 150, spin: 360, size: at.w * .4, scale: .5 }); treat.remove(); p.play('munch'); p.hop(p.bear, .8); await p.wait(350); }
    p.everybody(id => p.hop(id, .5), 45);
    if (caught === 2) { peep.classList.add('is-high'); p.play('meow'); await p.wait(450); }
    if (caught < 3) { await dash(); return; }
    p.runaway = null; peep.remove(); p.later(() => paws.remove(), 700); b.classList.remove('is-loose'); const flying = make('span', 'np-flung'); flying.append(Object.assign(new Image(), { src: ART + CAT.pounce + '.webp', alt: '' }));
    // The empty bag goes back to where it was put down, and the cat is where the hat was.
    void (async () => { const from = p.box(b); p.at(b, AT.bag); const to = p.box(b), dx = from.x - to.x, dy = from.y - to.y; await p.glide(b, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx * .5}px,${dy * .5 - 46}px) rotate(-14deg)`, offset: .5 }, { transform: 'none' }], { duration: 620, easing: 'ease-in-out' }); p.play('shop_plop'); p.hop(inner, .3); })();
    await p.throwTo(flying, { x: at.x, y: at.top }, { x: bear.x, y: bear.top + 4 }, { ms: 760, arc: 190, spin: 0, size: bear.w * .72 }); p.bear.classList.add('has-cat'); p.play('purr'); flying.firstChild.src = ART + 'hide/resting-cat.webp'; p.hop(p.bear, .7); p.catOn = flying;
    await finale(p); }); if (p.runaway) void p.yourTurn(700); };
  void p.tell('run', 'cat_scamp'); await dash(); fidget();
}
/** His name comes home letter by letter, paper rains down and everybody dances. That was the party. */
async function finale(p) {
  await p.wait(450); for (const one of p.loose || []) { void mend(p, one); await p.wait(260); } await p.wait(650);
  p.play('cheer'); confetti(p); p.root.classList.add('is-dancing'); for (const [id, pose] of Object.entries(LAUGH)) p.pose(id, pose); void p.tell('done', 'success'); await letters(p); await p.wait(900);
}
function confetti(p) { if (p.calm) return; const rain = p.rain = make('div', 'np-rain'); for (let i = 0; i < 46; i++) { const bit = make('i'); bit.style.cssText = `left:${(i * 37 + 5) % 100}%;background:${['#f2645a', '#ffd34d', '#22b89a', '#8fb8ff', '#ff8fd0'][i % 5]};--late:${(i * 53 % 26) / 10}s;--long:${2.3 + (i * 29 % 14) / 10}s;--side:${(i * 31 % 90) - 45}px`; rain.append(bit); } p.air.append(rain); p.later(() => rain.remove(), 7000); }

async function show(p) {
  p.phase = 'show'; p.hand.hidden = true; p.bear.classList.remove('is-asked'); void p.given(); // she woke him: the rest is theirs
  if (p.now.times % 2) await pretending(p); else {
    p.play('paw_ring'); asleep(p, 'peek'); await p.wait(420); for (const id of [...ALL, 'hiralba']) { duck(p, id, false); p.pose(id, 'cheer'); p.hop(id, 1.5); } void p.tell('surprise', 'cheer');
    for (const [who, spots] of Object.entries(AT.apart)) { const b = p.people.get(who).b, was = p.box(b).x; p.at(b, spots); void p.glide(b, [{ transform: `translateX(${was - p.box(b).x}px)` }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }); } await through(p);
    for (const id of [...ALL, 'hiralba']) p.pose(id, 'looking'); await p.wait(1300); await splat(p);
  }
  await lickUp(p); await p.held(); for (const [id, pose] of Object.entries(LAUGH)) { p.pose(id, pose); p.later(() => p.hop(id, 1.1), Math.random() * 400); } await p.wait(1500); await present(p); void p.yourTurn(500);
}
/** Everything back where it was, for once more. */
async function reset(p) {
  p.crumbs?.forEach(c => c.el.remove()); p.loose?.forEach(l => { l.fly.remove(); l.el.style.visibility = ''; }); p.crumbs = p.loose = null; p.catOn?.remove(); p.catOn = null; p.bear.classList.remove('has-cat'); p.catEl.style.visibility = ''; p.word.classList.remove('is-torn'); p.half?.remove(); p.half = null; p.runaway = null; p.root.classList.remove('is-dancing'); p.rain?.remove();
  const cake = p.needs.get('picture').inner; p.needs.get('picture').b.style.visibility = '';  p.needs.get('bag').inner.querySelector('.np-peep')?.remove(); p.catEl.getAnimations?.().forEach(a => a.cancel()); p.cat('sit'); p.needs.get('bag').b.classList.remove('is-loose'); p.at(p.needs.get('bag').b, AT.bag); p.at(p.bear, AT.bear); p.bear.getAnimations?.().forEach(a => a.cancel()); asleep(p); p.play('sleep_yawn'); p.hop(cake, .8);
  for (const who of Object.keys(AT.apart)) p.at(p.people.get(who).b, AT[who]);
  for (const id of [...ALL, 'hiralba']) { p.pose(id, id === 'hiralba' ? 'shh' : 'standing'); duck(p, id); } await p.wait(600); p.play('wall_snore'); await p.wait(500);
}

export default {
  hello: 'shh',
  build(p) {
    const w = WAITING[(p.now.visits - 1) % WAITING.length]; p.mood = w[0];
    p.rope.innerHTML = HUNG; const banner = p.need('word', null, 'np-banner', p.rope); p.word = banner; for (const side of ['left', 'right']) banner.prepend(Object.assign(new Image(), { src: ART + 'stickers/draw_balloon.webp', alt: '', className: 'np-balloon is-' + side }));
    p.table = p.prop('next/party/table.webp', AT.table, 'np-table'); p.need('picture', AT.cake, 'np-cake').style.zIndex = 86; p.need('bag', AT.bag, 'np-present');
    p.person('hiralba', AT.hiralba, { extra: SHH, pose: w[0], label: 'Hiral Ba', tap: () => { p.play(p.phase === 'build' ? w[1] : 'giggle'); p.hop('hiralba', 1); } }); for (const who of EARLY) early(p, who);
    p.catEl = p.at(press('np-cat', 'Chellar'), AT.cat); p.catEl.append(Object.assign(new Image(), { alt: '' })); p.floor.append(p.catEl); p.cat = pose => { p.catEl.firstChild.src = ART + CAT[pose] + '.webp'; }; p.cat('sit'); p.catEl.addEventListener('click', () => { p.hop(p.catEl.firstChild, .8); if (!p.busy) p.play('shh'); });
    p.bear = p.at(press('np-bear', 'Bear, asleep'), AT.bear); p.bearPic = Object.assign(new Image(), { alt: '' }); p.bear.append(p.bearPic); p.floor.append(p.bear); asleep(p); for (const pose of ['peek', 'fly', 'cake']) new Image().src = BEAR(pose);
    // Somebody has been dressing him while he sleeps: a hat the second time she comes, and then...
    if (p.now.visits > 1) p.bear.append(Object.assign(new Image(), { src: ART + 'next/party/hat.webp', alt: '', className: 'np-hat' })); if (p.now.visits > 2) p.bear.append(Object.assign(new Image(), { src: ART + 'hide/squishy_spider_idle.webp', alt: '', className: 'np-spider' }));
    p.bear.addEventListener('click', () => {
      // While they are still tiptoeing in, the touch is kept and he wakes as soon as they are down.
      if (p.phase === 'ready' || p.sneaking) { p.begin(() => show(p)); return; }
      // Even in the hush a touch is answered: a nod, and not a sound.
      if (p.busy) { if (p.phase !== 'show') p.hop(p.bear, .25); return; }
      // Afterwards, touching him puts everything back and he pretends to be asleep again.
      if (p.phase === 'after') { if (p.runaway) { p.play('baby_laugh'); p.hop(p.bear, 1); p.point(p.needs.get('bag').b); } else void p.once(async () => { await reset(p); hide(p); }); return; } void p.once(async () => { p.play('cat_hold'); p.hop(p.bear, .4); await p.wait(500); await nearlyAwake(p); });
    });
  },
  dress(p, kind, made, inner) {
    if (kind === 'word') { inner.replaceChildren(); if (made) inner.append(thing('word', made)); else { inner.append(Object.assign(new Image(), { src: ART + 'next/party/banner.webp', alt: '', className: 'np-blank' })); inner.insertAdjacentHTML('beforeend', PENCIL); } }
    if (made) return;
    if (kind === 'picture') inner.innerHTML = '<svg class="np-ghost" viewBox="0 0 100 100" aria-hidden="true"><path d="M10 58H90V97H10Z"/><path d="M22 58V38H78V58"/><path d="M50 38V20"/><circle cx="50" cy="12" r="6"/></svg>' + PENCIL;
    if (kind === 'bag') inner.innerHTML = '<svg class="np-ghost" viewBox="0 0 100 100" aria-hidden="true"><path d="M16 34H84V97H16Z"/><path class="is-open" d="M33 34C33 5 67 5 67 34"/><g class="np-bow"><path d="M50 65 31 53V78ZM50 65 69 53V78Z"/><circle cx="50" cy="65" r="6"/></g></svg>';
  },
  arrive: {
    async word(p) { p.play('sheet_swish'); await p.glide(p.word, [{ transform: 'scaleY(.04)' }, { transform: 'scaleY(1.12)', offset: .7 }, { transform: 'none' }], { duration: 620, easing: 'ease-out' }); await letters(p); await nearlyAwake(p); },
    async picture(p) { const inner = p.needs.get('picture').inner, at = p.box(inner); inner.style.visibility = 'hidden'; const fly = make('span'); fly.append(thing('picture', p.now.made.picture)); p.play('whoosh'); await p.throwTo(fly, { x: 60, y: 60 }, at, { ms: 820, arc: 70, size: at.w }); fly.remove(); inner.style.visibility = ''; p.play('shop_plop'); p.hop(inner, .6); p.hop(p.table, .1); await p.wait(400); await sniff(p); await nearlyAwake(p); },
    async bag(p) { const el = p.needs.get('bag').b; p.play('cat_steps'); await p.glide(el, Array.from({ length: 8 }, (_, i) => ({ transform: `translate(${-(7 - i) * 7}vw,${i % 2 ? -4 : 0}vh) rotate(${i % 2 ? 8 : -8}deg)` })), { duration: 1300, easing: 'linear' }); await bagWiggles(p); await nearlyAwake(p); },
  },
  again: { word: async p => { if (p.phase !== 'after') await letters(p); }, picture: sniff, bag: async p => { if (p.runaway) { p.busy = false; await p.runaway(); p.busy = true; } else await bagWiggles(p); } },
  async visit(p) { await p.wait(500); if (p.now.visits === 1) { await tooSoon(p); return; } p.play('wall_snore'); p.hop(p.bear, .3); if (p.newDay) { await p.wait(1850); p.play(WAITING[(p.now.visits - 1) % WAITING.length][1]); p.hop('hiralba', .8); } },
  /** Afterwards: the present that ran away, and then Bear, who would like to be asleep again. */
  ask(p) {
    if (p.phase !== 'after') return null; const bag = p.needs.get('bag'), on = !!p.runaway;
    return { key: on ? 'run' + (p.caught || 0) : 'over', el: on ? bag.b : p.bear, sign: () => p.hop(on ? bag.inner : p.bearPic, on ? .6 : .4) };
  },
  async ready(p) { p.sneaking = true; await comeAndHide(p); p.sneaking = false; },
  /** Later the same day: they do it all again, if she would like to. */
  async after(p) { await this.ready(p); },
};
