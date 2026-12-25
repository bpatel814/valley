// words-about.js - her words, out in the valley. The boat over the bridge has the name she
// gave it. Dada looks out of Ba's window as whatever she made him. And Daddy comes past the
// shop with her word on his back, still wondering what everybody is laughing at, and goes
// over the bridge, where she can catch up with him. Only loaded once the home is standing.
import { loadPlaces, signOf } from './word-places.js';
import { loadBa } from './ba/save.js';
import { whatHappens } from './ba/plan.js';
import { pictureOf } from './entry.js';
import { HOSTS } from './whereabouts.js';
import { prefersReducedMotion } from '../world/scene.js';
import sfx from '../audio/sfx.js';
import speech from '../audio/speech.js';

const ART = 'assets/art/final/people/daddy/', AGAIN_MS = 5 * 60000;
const node = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
let lastWalk = { at: 0, sign: 0 };
/** Does he come past now? Always with a new word, and else not more than now and then. */
export const comesPast = (sign, last = lastWalk, now = Date.now()) => !!sign && (sign.at !== last.sign || now - last.at > AGAIN_MS);
/** Is he anywhere else already? The customer, her guest with the bag, whoever's party it is, the kite, a present. */
export const isFree = (who, { customer, guest, host, roof, giver, window } = {}) => ![customer, guest, host, roof, giver, window].includes(who);

/** A sign on something: `at` is its middle and the room it has, in hundredths of what it hangs on. */
function hang(on, marks, { x, y, w, h, shape, tilt = 0 }) {
  const card = signOf(marks), wide = Math.min(w, h * shape * card.width / card.height); card.className = 'next-sign-on'; card.setAttribute('aria-hidden', 'true');
  Object.assign(card.style, { left: x + '%', top: y + '%', width: wide + '%', rotate: tilt + 'deg' }); on.append(card); return card;
}

/** Daddy from behind. He turns round at every touch, and finds nothing. */
function daddy(sign) {
  const el = node('button', 'next-daddy'), body = node('span', 'next-body'), turn = node('span', 'next-daddy-turn'), back = pictureOf(ART + 'back.webp', 'next-daddy-pic'), front = pictureOf(ART + 'looking.webp', 'next-daddy-pic'), look = pictureOf(ART + 'back-look.webp', 'next-daddy-pic'); el.type = 'button'; el.dataset.word = sign.word; el.setAttribute('aria-label', 'Daddy, with ' + sign.word + ' on his back');
  front.hidden = look.hidden = true; turn.append(back, look, front); const card = hang(turn, sign.marks, { x: 49.6, y: 46.8, w: 60, h: 19.5, shape: 640 / 460 }); body.append(turn); el.append(body);
  let busy = false; const voice = whatHappens(sign.word, 'dada')?.sound || 'giggle', wait = ms => new Promise(done => setTimeout(done, ms)), calm = prefersReducedMotion();
  const show = pic => { for (const p of [back, look, front]) p.hidden = p !== pic; card.hidden = pic === front; }, half = async (pic, ms = 110) => { if (!calm) await turn.animate?.([{ transform: 'none' }, { transform: 'scaleX(.06)' }], { duration: ms, easing: 'ease-in' }).finished.catch(() => {}); show(pic); if (!calm) await turn.animate?.([{ transform: 'scaleX(.06)' }, { transform: 'none' }], { duration: ms, easing: 'ease-out' }).finished.catch(() => {}); };
  /** The word makes its noise behind him. */
  const joke = async () => {
    if (busy) return; busy = true; el.dispatchEvent(new CustomEvent('joke')); sfx.play(voice); if (!speech.isSpeaking()) void speech.word(sign.word); await wait(260); await half(front); front.style.scale = '1 1'; await wait(420); front.style.scale = '-1 1'; sfx.play('shop_hmm'); await wait(460); front.style.scale = ''; await half(look); await wait(620);
    for (let i = 0; i < 3 && el.isConnected && !calm; i++) { await half(front, 70); await half(back, 70); } show(back); if (el.isConnected) sfx.play('giggle'); busy = false; el.dispatchEvent(new CustomEvent('joked'));
  };
  el.addEventListener('pointerdown', e => { if (e.button === 0) void joke(); }); el.addEventListener('click', e => { if (e.detail === 0) void joke(); });
  return { el, joke, show, back, look };
}

/** `home`: the new home, standing. It calls this once; everything here goes away with its page. */
export async function wordsAbout(home) {
  const [places, ba] = await Promise.all([loadPlaces(), loadBa()]); if (!home._alive || !home.root) return;
  const door = home.root.querySelector('.next-place--boat .next-body'); if (door && places.boat) { const box = node('span', 'next-boat-box'); door.append(box); hang(box, places.boat.marks, { x: 45, y: 79.5, w: 42, h: 15, shape: 470 / 479, tilt: -2 }); }
  const cast = { ...home._here, host: HOSTS[home._here?.party], ...home._cast }, worn = ba.worn.dada, did = worn && whatHappens(worn.word, 'dada'), pane = home.root.querySelector('.next-window img');
  // Out of Ba's window looks the one who is a cat now, if he is at home.
  if (did?.kind === 'become' && pane && (cast.window === 'dada' || isFree('dada', cast))) { pane.src = did.art; pane.closest('.next-window').classList.add('is-changed'); home._cast.window = cast.window = 'dada'; }
  if (!places.back || !isFree('daddy', cast)) return;
  const there = () => { const lane = home._scenes.find(s => s.name === 'lane'); if (!lane || home._daddy || !home._alive) return; const d = daddy(places.back); home._daddy = d.el; lane.field.append(d.el); home._spots.push({ scene: 'lane', id: 'daddy', el: d.el }); home.arrange(); };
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
