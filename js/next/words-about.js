import { laughFor } from '../audio/room-sounds.js';
// words-about.js - her words, out in the valley. The boat down the road has the name she
// gave it. Dada looks out of Ba's window as whatever she made him. And Daddy comes past the
// shop with her word on his back, still wondering what everybody is laughing at, and goes
// down to the water, where she can catch up with him. What she put on the stage stands on the
// little stage here. On the village green is the house whose door has her word on it, and on the
// pedestal the cake that has it in icing: square.js puts them there. Only loaded once the home
// is standing.
import { loadPlaces, signOf, icingOf } from './word-places.js';
import { housePicture, HOUSE } from './word-where-more.js';
import { picture } from './along/stage.js';
import { wordInfo } from '../data/words.js';
import { loadBa } from './ba/save.js';
import { COMES, whatHappens } from './ba/plan.js';
import { pictureOf } from './entry.js';
import { HOSTS } from './whereabouts.js';
import { snowySeason } from '../data/season.js';
import { prefersReducedMotion } from '../world/scene.js';
import sfx from '../audio/sfx.js';
import speech from '../audio/speech.js';

const FINAL = 'assets/art/final/', ART = FINAL + 'people/daddy/', AGAIN_MS = 5 * 60000;
const node = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
let lastWalk = { at: 0, sign: 0 };
/** Does he come past now? Always with a new word, and else not more than now and then. */
export const comesPast = (sign, last = lastWalk, now = Date.now()) => !!sign && (sign.at !== last.sign || now - last.at > AGAIN_MS);
/** Is he anywhere else already? The customer, her guest with the bag, whoever's party it is, the kite, a present. */
export const isFree = (who, { customer, guest, host, host2, roof, giver, window } = {}) => ![customer, guest, host, host2, roof, giver, window].includes(who);

const SOMEBODY = { BA: 'ba', DADA: 'dada', MAMA: 'mama', MOM: 'mama', DADDY: 'daddy', DAD: 'daddy', VEER: 'veer', ISHAN: 'ishan', HIRALBA: 'hiralba', BEAR: 'bear', CHELLAR: 'chellar', RAYNA: 'rayna' };
/** Is the one this word names standing about on the first page already? Rayna is in her shop, and Bear
 * and Chellar have their own places there, so on the small stage only the word itself goes up. */
export const standsAbout = (word, cast) => ['rayna', 'bear', 'chellar'].includes(SOMEBODY[word]) || !!SOMEBODY[word] && !isFree(SOMEBODY[word], cast);

/** A sign on something: `at` is its middle and the room it has, in hundredths of what it hangs on. */
function hang(on, marks, { x, y, w, h, shape, tilt = 0, paint = signOf }) {
  const card = paint(marks), wide = Math.min(w, h * shape * card.width / card.height); card.className = 'next-sign-on'; card.setAttribute('aria-hidden', 'true');
  Object.assign(card.style, { left: x + '%', top: y + '%', width: wide + '%', rotate: tilt + 'deg' }); on.append(card); return card;
}

const wait = ms => new Promise(done => setTimeout(done, ms)), voiceOf = word => word === 'CHELLAR' ? 'meow' : laughFor(COMES[word] || word.toLowerCase(), whatHappens(word, 'dada')?.sound || 'giggle');
/** Daddy from behind. He turns round at every touch, and finds nothing. */
function daddy(sign) {
  const el = node('button', 'next-daddy'), body = node('span', 'next-body'), turn = node('span', 'next-daddy-turn'), back = pictureOf(ART + 'back.webp', 'next-daddy-pic'), front = pictureOf(ART + 'looking.webp', 'next-daddy-pic'), look = pictureOf(ART + 'back-look.webp', 'next-daddy-pic'); el.type = 'button'; el.dataset.word = sign.word; el.setAttribute('aria-label', 'Daddy, with ' + sign.word + ' on his back');
  front.hidden = look.hidden = true; turn.append(back, look, front); const card = hang(turn, sign.marks, { x: 49.6, y: 46.8, w: 60, h: 19.5, shape: 640 / 460 }); body.append(turn); el.append(body);
  let busy = false; const voice = voiceOf(sign.word), calm = prefersReducedMotion();
  const show = pic => { for (const p of [back, look, front]) p.hidden = p !== pic; card.hidden = pic === front; }, half = async (pic, ms = 110) => { if (!calm) await turn.animate?.([{ transform: 'none' }, { transform: 'scaleX(.06)' }], { duration: ms, easing: 'ease-in' }).finished.catch(() => {}); show(pic); if (!calm) await turn.animate?.([{ transform: 'scaleX(.06)' }, { transform: 'none' }], { duration: ms, easing: 'ease-out' }).finished.catch(() => {}); };
  /** The word makes its noise behind him. */
  const joke = async () => {
    if (busy) return; busy = true; el.dispatchEvent(new CustomEvent('joke')); sfx.play(voice); if (!speech.isSpeaking()) void speech.word(sign.word); await wait(260); await half(front); front.style.scale = '1 1'; await wait(420); front.style.scale = '-1 1'; sfx.play('shop_hmm'); await wait(460); front.style.scale = ''; await half(look); await wait(620);
    for (let i = 0; i < 3 && el.isConnected && !calm; i++) { await half(front, 70); await half(back, 70); } show(back); if (el.isConnected) sfx.play('laugh_daddy'); busy = false; el.dispatchEvent(new CustomEvent('joked'));
  };
  el.addEventListener('pointerdown', e => { if (e.button === 0) void joke(); }); el.addEventListener('click', e => { if (e.detail === 0) void joke(); });
  return { el, joke, show, back, look };
}

/** The thing itself, as a picture. */
const SPARE = { 'halloween/friendly-ghost-word': '.svg', 'halloween/candy-v1': '-runtime.webp', 'halloween/pumpkin-paper-v1': '-runtime.webp' };
const thingOf = (word, cls) => { const key = wordInfo(word)?.art; return key ? pictureOf(FINAL + key + (SPARE[key] || '.webp'), cls) : null; };
const touch = (el, joke) => { let busy = false; const go = async () => { if (busy) return; busy = true; try { await joke(); } finally { busy = false; } }; el.addEventListener('pointerdown', e => { if (e.button === 0) void go(); }); el.addEventListener('click', e => { if (e.detail === 0) void go(); }); };
const act = (el, frames, ms, easing = 'ease-out') => prefersReducedMotion() ? null : el.animate?.(frames, { duration: ms, easing, fill: 'none' }).finished.catch(() => {});
const say = word => { if (!speech.isSpeaking()) void speech.word(word); }, sound = (el, name) => { if (el.isConnected) sfx.play(name); };

/** Whose house is it? Knock, and they come out and say so, and go in again. */
export async function houseOf(sign) {
  const img = await picture(snowySeason() ? 'next/words/house-snow' : 'next/words/house'); if (!img) return null; const el = node('button', 'next-house'), body = node('span', 'next-body'), paper = node('canvas', 'next-house-pic'), g = paper.getContext('2d'), who = thingOf(sign.word, 'next-house-who'); el.type = 'button'; el.dataset.word = sign.word; el.setAttribute('aria-label', 'Knock. ' + sign.word + ' is on the door');
  paper.width = 640; paper.height = 506; const draw = open => { if (!g) return; g.setTransform(1, 0, 0, 1, 320, 506); g.clearRect(-320, -506, 640, 506); housePicture(g, 640 / HOUSE.w, img, { open }); }; draw(0);
  const [dy, w, h, dx] = HOUSE.sign; body.append(paper); hang(body, sign.marks, { x: 50 + dx / HOUSE.w * 100, y: 100 - dy / HOUSE.h * 100, w: w / HOUSE.w * 100, h: h / HOUSE.h * 100, shape: 506 / 640 }); if (who) { who.hidden = true; body.append(who); } el.append(body);
  const swing = (from, to, ms = 190) => prefersReducedMotion() ? draw(to) : new Promise(done => { const t0 = performance.now(), step = t => { const u = Math.max(0, Math.min(1, (t - t0) / ms)); draw(from + (to - from) * u); if (u < 1 && el.isConnected) requestAnimationFrame(step); else done(); }; requestAnimationFrame(step); });
  touch(el, async () => {
    for (let i = 0; i < 3; i++) { sound(el, 'knock'); void act(paper, [{ transform: 'none' }, { transform: 'scale(1.03,.985)' }, { transform: 'none' }], 130); await wait(170); } await wait(140); sound(el, 'door'); await swing(0, 1); if (!el.isConnected) return; sfx.play(voiceOf(sign.word)); say(sign.word);
    if (who) { who.hidden = false; const small = 'translate(-28%,-6%) scale(.24)'; await act(who, [{ transform: small }, { transform: 'translate(-8%,-34%) scale(.8)', offset: .5 }, { transform: 'none' }], 460); await wait(300); void act(who, [{ transform: 'none' }, { transform: 'translateY(-14%)' }, { transform: 'none' }], 380); sound(el, laughFor(COMES[sign.word] || sign.word.toLowerCase())); await wait(1300); sound(el, 'whoosh'); await act(who, [{ transform: 'none' }, { transform: small }], 320, 'ease-in'); who.hidden = true; } else await wait(900);
    await swing(1, 0, 130); sound(el, 'shop_thunk'); void act(body, [{ transform: 'none' }, { transform: 'scale(1.05,.95)' }, { transform: 'none' }], 260);
  });
  return el;
}
/** The cake is still not to be eaten: what it says is still inside it. */
export function cakeOf(sign) {
  const el = node('button', 'next-cake'), body = node('span', 'next-body'), hole = node('span', 'next-cake-hole'), who = thingOf(sign.word, 'next-cake-who'), pic = pictureOf(FINAL + 'next/stories/cake.webp', 'next-cake-pic'); el.type = 'button'; el.dataset.word = sign.word; el.setAttribute('aria-label', 'A cake with ' + sign.word + ' on it');
  if (who) { who.hidden = true; hole.append(who); } body.append(hole, pic); hang(body, sign.marks, { x: 50, y: 24.5, w: 66, h: 36, shape: 725 / 1200, paint: icingOf }); el.append(body);
  touch(el, async () => {
    sound(el, 'boing'); await act(body, [{ transform: 'none' }, { transform: 'scale(1.08,.86)', offset: .3 }, { transform: 'translateY(-12%) scale(.96,1.06)', offset: .65 }, { transform: 'none' }], 380); if (!el.isConnected) return; sfx.play('pop'); sfx.play(voiceOf(sign.word)); say(sign.word); if (!who) return;
    who.hidden = false; await act(who, [{ transform: 'translateY(100%)' }, { transform: 'translateY(-9%)', offset: .7 }, { transform: 'none' }], 340); await wait(350); void act(who, [{ transform: 'none' }, { transform: 'translateY(-8%) rotate(-5deg)' }, { transform: 'rotate(5deg)' }, { transform: 'none' }], 520); sound(el, laughFor(COMES[sign.word] || sign.word.toLowerCase())); await wait(1500); await act(who, [{ transform: 'none' }, { transform: 'translateY(100%)' }], 200, 'ease-in'); who.hidden = true; sound(el, 'shop_plop');
  });
  return el;
}
/** Which of her words is the newest further along than page `n`? */
export const newestBeyond = (n, places, pages) => Object.entries(pages).filter(([spot, page]) => page > n && places[spot]).map(([spot]) => places[spot]).sort((a, b) => b.at - a.at)[0] || null;
/** What she put on the stage stands on it, unless the party has that very word up already. */
export const onStage = (places, party) => (places.stage && places.stage.word !== party?.now?.made?.word?.word ? places.stage : null);

/** `home`: the new home, standing. It calls this once; everything here goes away with its page. */
export async function wordsAbout(home) {
  const [places, ba] = await Promise.all([loadPlaces(), loadBa()]); if (!home._alive || !home.root) return;
  const door = home.root.querySelector('.next-place--boat .next-body'); if (door && places.boat) { const box = node('span', 'next-boat-box'); door.append(box); hang(box, places.boat.marks, { x: 45, y: 79.5, w: 42, h: 15, shape: 470 / 479, tilt: -2 }); }
  const cast = { ...home._here, host: HOSTS[home._here?.party], host2: HOSTS[home._here?.also], ...home._cast }, worn = ba.worn.dada, did = worn && whatHappens(worn.word, 'dada'), pane = home.root.querySelector('.next-window img');
  // Out of Ba's window looks the one who is a cat now, if he is at home.
  if (did?.kind === 'become' && pane && (cast.window === 'dada' || isFree('dada', cast))) { pane.src = did.art; pane.closest('.next-window').classList.add('is-changed'); home._cast.window = cast.window = 'dada'; }
  const stage = home._mini && onStage(places, home._now?.party && { now: home._stages[0] }); if (stage) { const who = standsAbout(stage.word, cast) ? null : thingOf(stage.word, 'next-stage-who'); if (who) home._mini.append(who); hang(home._mini, stage.marks, { ...(home._here?.party === 'chellar' ? { x: 73, y: 91, w: 46 } : { x: 49, y: 91, w: 54 }), h: 20, shape: home._mini.clientHeight / Math.max(1, home._mini.clientWidth) || .9, tilt: -2 }); }
  const bend = home._scenes.findIndex(s => s.name === 'bend'), about = isFree('daddy', cast);
  // One promise on the way there: the elephant looks round the corner of the lane (home.js). Only when
  // the fire engine is switched off does the lane's arrow carry a small copy of her newest word instead.
  if (bend > 0 && !home.root.querySelector('.next-peek')) { const next = newestBeyond(bend - 1, places, { door: bend, cake: bend }); if (next) { const post = signOf(next.marks); post.className = 'next-post for-' + (bend - 1); post.setAttribute('aria-hidden', 'true'); home._next.append(post); } }
  if (!places.back || !about) return;
  const there = () => { const lane = home._scenes.find(s => s.name === 'creek'); if (!lane || home._daddy || !home._alive) return; const d = daddy(places.back); home._daddy = d.el; lane.field.append(d.el); home._spots.push({ scene: 'creek', id: 'daddy', el: d.el }); home.arrange(); };
  if (home._page || home.root.classList.contains('is-night') || !comesPast(places.back)) { there(); return; }
  lastWalk = { at: Date.now(), sign: places.back.at }; await past(home, places.back); there();
}
/** Past the shop and off to the right, where the arrow is. A touch stops him, and then he goes on. */
async function past(home, sign) {
  const field = home._scenes[0].field, d = daddy(sign), el = d.el, tall = home.root.clientHeight > home.root.clientWidth, h = Math.min(home.root.clientHeight * (tall ? .16 : .225), 210), calm = prefersReducedMotion(); el.classList.add('is-walking');
  Object.assign(el.style, { height: h + 'px', width: h * 460 / 640 + 'px', left: '0px', top: home.root.clientHeight * (tall ? .672 : .868) - h + 'px', zIndex: '120' }); field.append(el);
  const W = home.root.clientWidth, from = -h, to = W + h * .3; if (calm) { el.style.left = W * .5 + 'px'; await new Promise(done => setTimeout(done, 6000)); el.remove(); return; }
  const go = el.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], { duration: Math.max(7000, W * 9), easing: 'linear', fill: 'both' }); el.classList.add('is-stepping');
  el.addEventListener('joke', () => { go.pause(); el.classList.remove('is-stepping'); }); el.addEventListener('joked', () => { if (el.isConnected) { go.play(); el.classList.add('is-stepping'); } });
  // Half way he feels something, all by himself.
  const feel = setTimeout(() => { if (el.isConnected && go.playState === 'running') { go.pause(); el.classList.remove('is-stepping'); d.show(d.look); setTimeout(() => { if (!el.isConnected) return; d.show(d.back); go.play(); el.classList.add('is-stepping'); }, 1100); } }, Math.max(7000, W * 9) * .46);
  await go.finished.catch(() => {}); clearTimeout(feel); el.remove();
}
