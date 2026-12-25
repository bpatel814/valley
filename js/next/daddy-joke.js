// daddy-joke.js - Daddy goes past her valley. He walks by behind the shop as if nothing is funny.
// He comes back past it in reverse. He goes past spinning, and this time he does not come out the
// other side. It is quiet. Then his head comes out beside the shop, over its roof, in from the edge
// of the glass, upside down from the top of it. It is their own joke from the doorway at home, and
// here the doorway is the iPad.
//
// It must stay a surprise, so nothing announces it, nothing on the page leads to it, and it comes
// by itself at some homecoming or other: hardly ever two days running, and never on a day he
// has already done it in the shop, at Ba's door or in his story. Nothing has to be done. But touch
// him and she has caught him: he squeaks and comes out somewhere else, for as long as she goes on.
import { prefersReducedMotion } from '../world/scene.js';
import sfx from '../audio/sfx.js';
import db from '../state/db.js';
import { changeCalls } from './calls.js';

const F = 'assets/art/final/next/stories/', D = 'assets/art/final/people/daddy/';
const ART = { walk0: F + 'walk-a.webp', walk1: F + 'walk-b.webp', back: D + 'back.webp', front: D + 'tada.webp', lean: F + 'pop-lean.webp', cheeks: F + 'pop-cheeks.webp', eyes: F + 'pop-eyes.webp', flip: F + 'pop-flip.webp', tongue: F + 'pop-tongue.webp', caught: F + 'pop-caught.webp' };
export const JOKE_ART = Object.freeze(Object.values(ART));
const dayOf = at => { const d = new Date(at); return at ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` : ''; };
const DAY = 86400000;

/** Pure. Does he come now? `last` his last time here, `elsewhere` his last time anywhere else, `homecomings`
 * how often she has come home since the game was opened. Never on her first time home, so it is
 * never the first thing of a day. The very first time is sure, once she has been in and out; after that, seldom enough to forget. */
export function jokeDue({ now = Date.now(), last = 0, elsewhere = 0, homecomings = 0, begun = true } = {}, rnd = Math.random) {
  if (!begun || homecomings < 2 || [last, elsewhere].some(at => dayOf(at) === dayOf(now))) return false;
  if (!last) return homecomings > 2;
  const days = Math.round((now - last) / DAY); return rnd() < (days <= 1 ? .15 : days === 2 ? .35 : .6);
}
/** When he last did it anywhere else: in the shop window, at Ba's door, in his own story. Only read. */
export async function jokedElsewhere(io = db) {
  const row = async key => { try { return await io.get('kv', key) || {}; } catch { return {}; } }, [nums, draw, tales] = await Promise.all([row('next:shop-numbers:v1'), row('next:draw:v1'), row('next:stories:v1')]), at = list => (Array.isArray(list) ? list : []).map(p => Number(p?.at) || 0);
  return Math.max(0, Number(nums.gagAt) || 0, ...at(Array.isArray(draw.kept) ? draw.kept.filter(k => k?.act === 'door') : []), ...at(tales.pages?.doorway));
}

// Where his head comes out. `behind`: from behind her shop, in shares of the shop's own picture;
// else in over an edge of the glass, in shares of the screen. `from` is the side he comes in by.
const NEAR = [
  { behind: true, art: 'lean', from: 'left', x: .77, y: .66, size: .46 },
  { behind: true, art: 'cheeks', from: 'bottom', x: .41, y: .08, size: .42 },
  { behind: true, art: 'eyes', from: 'bottom', x: .3, y: .05, size: .32 },
];
const FAR = [
  { art: 'flip', from: 'top', x: .34, size: .4 }, { art: 'lean', from: 'left', y: .52, size: .44 },
  { art: 'tongue', from: 'bottom', x: .68, size: .42 }, { art: 'lean', from: 'right', y: .4, size: .44 }, { art: 'flip', from: 'top', x: .66, size: .4 },
];
const LAST = { art: 'caught', from: 'bottom', x: .5, size: .62, last: true };
/** The order of one telling: beside the shop, over its roof, upside down from the top of the glass, and then
 * wherever. The rest are for when she catches him. */
export function placesFor(rnd = Math.random) {
  const far = FAR.slice(1).map(p => [rnd(), p]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  const fourth = far.find(p => p.art !== 'flip'), rest = far.filter(p => p !== fourth); // not upside down twice running
  return { sure: [NEAR[0], NEAR[1], FAR[0], fourth], more: [NEAR[2], ...rest, NEAR[0], FAR[0], fourth] };
}
export const MOST_MORE = 6;

/** `home`: the new home, standing. Resolves when he is gone, true if she got to see his head. */
export async function daddyJoke(home, { rnd = Math.random } = {}) {
  const root = home.root, field = home._scenes[0].field, shop = field.querySelector('.next-place--shop'), calm = prefersReducedMotion(); if (!shop) return false;
  const timers = new Set(), wait = ms => new Promise(done => { const t = setTimeout(() => { timers.delete(t); done(); }, ms); timers.add(t); });
  const pics = Object.fromEntries(await Promise.all(Object.entries(ART).map(async ([key, src]) => { const i = new Image(); i.src = src; try { await i.decode(); } catch { return [key, null]; } return [key, i]; })));
  if (Object.values(pics).some(p => !p)) return false; // a joke with half its pictures missing is no joke
  const here = () => home._alive && home.root === root && !home._page && !home._leaving && !root.classList.contains('is-night') && !document.querySelector('dialog[open]'), play = name => { if (here()) sfx.play(name); };
  const man = document.createElement('button'), img = document.createElement('img'); man.type = 'button'; man.className = 'next-joker'; man.setAttribute('aria-label', 'Daddy!'); img.alt = ''; img.draggable = false; man.append(img); man.hidden = true;
  // Beside the shop his head lies under the shop's own touch, and she would be in the shop instead of
  // catching him. So what is out of him has a touch of its own, on top of everything.
  const hit = document.createElement('span'); hit.className = 'next-joker-hit'; hit.hidden = true; hit.setAttribute('aria-hidden', 'true'); root.append(hit);
  // There is one Daddy. If he was standing about, at her counter or by the rocket, it is he who walks off.
  const stood = [...root.querySelectorAll('.next-scene--home [data-customer="daddy"], .next-scene--home [data-visitor="daddy"], .next-scene--home [data-caller="daddy"]')];
  const host = root.querySelector('.next-scene--home .npm[data-party="newyear"] .npm-host'); if (host) stood.push(host);
  let caught = null, stepping = 0; const show = key => { if (man.dataset.pose !== key) { img.src = pics[key].src; man.dataset.pose = key; } return pics[key].naturalWidth / pics[key].naturalHeight; };
  for (const el of [man, hit]) el.addEventListener('pointerdown', e => { if (e.button === 0) { e.stopPropagation(); caught?.(); } });
  man.addEventListener('click', e => { if (e.detail === 0) caught?.(); });

  /** Past, behind her shop. `to` in shares of the screen; `spin` turns him round and round. */
  const cross = async (from, to, ms, { spin = false, sound, every = 2 } = {}) => {
    const W = root.clientWidth, s = shop.getBoundingClientRect(), o = root.getBoundingClientRect(), foot = s.bottom - o.top - s.height * .02, H = Math.min(s.height * .56, root.clientHeight * .32), w = H * show('walk0');
    field.append(man); Object.assign(man.style, { left: '0px', top: foot - H + 'px', width: w + 'px', height: H + 'px', zIndex: String((Number(shop.style.zIndex) || 60) - 5), transform: '' }); man.className = 'next-joker'; man.hidden = false;
    const a = from * W - w / 2, b = to * W - w / 2, go = man.animate([{ transform: `translateX(${a}px)` }, { transform: `translateX(${b}px)` }], { duration: ms, easing: 'linear', fill: 'both' });
    const turn = ['front', 'walk0', 'back', 'walk1'], beat = spin ? 95 : 190; let k = 0;
    stepping = setInterval(() => { if (!here()) { go.cancel(); return; } k++; if (spin) { const n = k % 4; show(turn[n]); img.style.transform = `translateY(${-Math.abs(Math.sin(k * .6)) * 5}%)${n === 3 ? ' scaleX(-1)' : ''}`; } else { show(k % 2 ? 'walk1' : 'walk0'); img.style.transform = k % 2 ? 'translateY(-3%) rotate(-1.5deg)' : 'rotate(1.5deg)'; } if (k % (spin ? 8 : every) === 0) play(sound); }, beat);
    caught = () => { sfx.play('squeak'); go.updatePlaybackRate?.(Math.min(3, go.playbackRate * 1.6)); }; // touch him and he hurries
    await go.finished.catch(() => {}); clearInterval(stepping); caught = null; man.hidden = true; go.cancel(); img.style.transform = '';
  };
  /** Out comes his head, and stays until she has had time to find him, or to catch him. */
  const pop = async p => {
    const W = root.clientWidth, H = root.clientHeight, o = root.getBoundingClientRect(), s = shop.getBoundingClientRect(), ratio = show(p.art), h = p.behind ? Math.min(s.height * p.size, H * .34) : Math.min(H * p.size, W * .62 / ratio), w = h * ratio;
    let x, y; if (p.behind) { x = s.left - o.left + s.width * p.x - (p.from === 'left' ? w * .16 : w / 2); y = s.top - o.top + s.height * p.y - (p.from === 'left' ? h / 2 : h * .82); }
    else { x = p.from === 'left' ? -w * .05 : p.from === 'right' ? W - w * .95 : W * p.x - w / 2; y = p.from === 'top' ? -h * .03 : p.from === 'bottom' ? H - h * .97 : H * p.y - h / 2; }
    const out = { left: [-1.1, 0], right: [1.1, 0], top: [0, -1.1], bottom: [0, 1.1] }[p.from].map((v, i) => v * (i ? h : w) * (p.behind ? .86 : 1)), at = (dx, dy, k = 1) => `translate(${dx}px,${dy}px) scale(${k})`;
    (p.behind ? field : root).append(man); man.className = 'next-joker is-head' + (p.behind ? '' : ' is-near') + (p.from === 'right' ? ' is-flipped' : ''); man.dataset.from = p.from;
    Object.assign(man.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', zIndex: p.behind ? String((Number(shop.style.zIndex) || 60) - 1) : '' }); man.hidden = false;
    const wall = p.behind ? s.left - o.left + s.width * .74 : 0, edge = p.behind && p.from === 'left' ? wall : x; Object.assign(hit.style, { left: edge - 18 * !(edge === wall) + 'px', top: y - 18 + 'px', width: x + w - edge + 36 + 'px', height: (p.behind && p.from === 'bottom' ? h * .8 : h) + 30 + 'px' }); hit.hidden = false;
    let got = false; const taken = new Promise(done => { caught = () => { if (got) return; got = true; caught = null; done(); }; });
    play(p.last ? 'boing' : 'cat_peek'); if (!calm) await man.animate([{ transform: at(...out) }, { transform: 'none' }], { duration: p.last ? 420 : 210, easing: 'cubic-bezier(.3,1.5,.5,1)' }).finished.catch(() => {});
    if (p.last) play('laugh_daddy');
    await Promise.race([wait(p.last ? 2600 : 1500), taken]); if (!here()) { man.hidden = hit.hidden = true; return false; }
    if (got) { sfx.play('squeak'); if (p.art === 'tongue' || p.art === 'cheeks') show('caught'); setTimeout(() => play('laugh_daddy'), 160); if (!calm) await man.animate([{ transform: 'none' }, { transform: 'scale(1.12,.9)' }, { transform: 'rotate(-7deg)' }, { transform: 'rotate(7deg)' }, { transform: 'none' }], { duration: 460 }).finished.catch(() => {}); else await wait(460); }
    caught = null; hit.hidden = true; play('whoosh'); if (!calm) await man.animate([{ transform: 'none' }, { transform: at(...out) }], { duration: 190, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}); man.hidden = true; man.getAnimations?.().forEach(a => a.cancel()); return got;
  };

  let seen = false;
  try {
    for (const el of stood) el.classList.add('is-off'); root.classList.add('is-joking');
    const beats = calm ? [] : [
      () => cross(-.12, 1.12, 3700, { sound: 'cat_steps', every: 4 }), () => wait(750),       // past, as if nothing is funny
      () => cross(1.12, -.12, 3700, { sound: 'cat_back', every: 6 }), () => wait(800),          // the same walk, in reverse
      () => { const s = shop.getBoundingClientRect(), o = root.getBoundingClientRect(); return cross(-.12, (s.left - o.left + s.width * .41) / root.clientWidth, 2400, { spin: true, sound: 'cat_spin' }); },
      () => wait(1700),                                                                           // and he does not come out. Is he gone?
    ];
    for (const beat of beats) { if (!here()) return false; await beat(); }
    const { sure, more } = placesFor(rnd); let left = MOST_MORE;
    for (const list = [...sure]; list.length;) {
      if (!here()) return seen; const p = list.shift(), first = !seen; seen = true; if (first) void changeCalls(s => { s.joke = { at: Date.now(), times: s.joke.times + 1 }; return s; });
      const got = await pop(p); if (got && left && more.length) { left--; list.push(more.shift()); } await wait(got ? 420 : 520 + rnd() * 380);
    }
    if (here()) { await wait(700); if (here()) await pop(LAST); } return seen;
  } finally { clearInterval(stepping); for (const t of timers) clearTimeout(t); caught = null; man.remove(); hit.remove(); for (const el of stood) el.classList.remove('is-off'); root.classList.remove('is-joking'); }
}
