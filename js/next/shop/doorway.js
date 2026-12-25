// Daddy's joke, the one that makes Rayna laugh hardest at home: he walks past the opening,
// then back past it in reverse, then past again spinning, then his head pops out at
// different heights. It happens in the shop window now and then when nobody is at the
// counter, and only on a day she has not had it at Ba's door. No words, no prompt, nothing to win. The pauses are where she laughs, so they stay.
import { GUESTS } from './plan.js';
import db from '../../state/db.js';
const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
// The opening between the shelves and the wall, as shares of the room painting.
const WINDOW = { wide: { x: .197, w: .571, floor: .592 }, tall: { x: .108, w: .744, floor: .54 } };
// The same pictures of him as at Ba's door (js/next/draw/door.js), so it is one joke he has.
const WALK = 'horn', SPIN = 'proud', FACE = 'brows';
export const DOORWAY_ART = Object.freeze([WALK, SPIN, FACE].map(p => GUESTS.daddy.art(p)));
/** Where his head comes out: which side of the opening, how far along it, how big, how long he stays. */
const PEEKS = [
  { side: 'right', at: .34, size: .42, turn: -24, stay: 950 },
  { side: 'bottom', at: .24, size: .3, stay: 1100 },
  { side: 'right', at: .78, size: .38, turn: -34, stay: 800 },
  { side: 'top', at: .52, size: .44, turn: 180, stay: 1150 },
  { side: 'left', at: .56, size: .42, turn: 26, stay: 750 },
];
const LAST = { side: 'bottom', at: .5, size: .8, stay: 2300 };

/** First after her third customer, then at least seven apart, once a day at the most, and
 * never on a day she already laughed at it at Ba's door: it must stay a surprise. */
export function doorwayDue({ served = 0, last = 0, lastGuest = '', today = '', gagDay = '', doorDay = '' } = {}, rnd = Math.random) {
  if (lastGuest === 'daddy' || served < 3 || today && (gagDay === today || doorDay === today)) return false; if (!last) return true;
  const since = served - last; return since >= 11 || since >= 7 && rnd() < .4;
}
export const dayOf = at => { const d = new Date(at); return at ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` : ''; };
/** The last day Daddy went past Ba's door in Draw the Way, or past the shop on the home page (daddy-joke.js). Only read, never written. */
export async function doorDay() {
  const [door, home] = await Promise.all([
    import('../draw/save.js').then(m => m.loadDraw()).then(s => Math.max(0, ...s.kept.filter(k => k.act === 'door').map(k => k.at))).catch(() => 0),
    db.get('kv', 'next:calls:v1').then(s => Number(s?.joke?.at) || 0).catch(() => 0),
  ]);
  return dayOf(Math.max(door, home));
}
export async function doorway(shop, rnd = Math.random) {
  const box = el('mk-doorway'), man = el('mk-daddy', 'img'); man.alt = ''; man.draggable = false; box.append(man); shop.root.insertBefore(box, shop.street.nextSibling);
  const poses = new Map(await Promise.all(DOORWAY_ART.map(async n => { const i = new Image(); i.src = n; try { await i.decode(); } catch { /* the next pose still plays */ } return [n, i]; })));
  let G, pokes = 0, duck = null; const place = () => { const r = shop.L.room, w = WINDOW[shop.L.tall ? 'tall' : 'wide']; G = { x: r.x + r.w * w.x, w: r.w * w.w, h: shop.L.counter, floor: r.y + r.h * w.floor, tall: r.h * w.floor * .78 }; Object.assign(box.style, { left: G.x + 'px', width: G.w + 'px', height: G.h + 'px' }); }; place();
  const pose = n => { const i = poses.get(n); if (i && man.dataset.pose !== n) { man.src = i.src; man.dataset.pose = n; } return i?.naturalHeight ? i.naturalWidth / i.naturalHeight : .5; };
  const still = shop.calm() || !man.animate, ok = () => shop.alive && box.isConnected;
  const [walk, spin, face] = DOORWAY_ART;
  const cross = async (art, { back = false, ms, beat, sound, every, turns = 0 }) => {
    place(); const ratio = pose(art), w = G.tall * ratio; Object.assign(man.style, { height: G.tall + 'px', width: 'auto', left: '0', top: G.floor - G.tall + 'px', transform: '' }); if (still) return;
    const a = -w * 1.1, b = G.w + w * .3, from = back ? b : a, to = back ? a : b, steps = Math.round(ms / beat), n = turns ? 60 : steps * 2, move = man.animate(Array.from({ length: n + 1 }, (_, i) => ({ transform: `translate(${from + (to - from) * i / n}px, ${turns ? -Math.abs(Math.sin(i / n * Math.PI * 5)) * G.tall * .03 : i % 2 ? -G.tall * .045 : 0}px) rotate(${turns ? 0 : (Math.floor(i / 2) % 2 ? 1 : -1) * 2.5}deg) scaleX(${turns ? (c => (Math.sign(c) || 1) * Math.max(.14, Math.abs(c)))(Math.cos(i / n * Math.PI * 2 * turns)).toFixed(3) : 1})` })), { duration: ms, easing: 'linear', fill: 'both' });
    let k = 0; const feet = setInterval(() => { if (ok() && ++k % every === 0) shop.play(sound); }, beat); duck = () => shop.play('squeak');
    await move.finished.catch(() => {}); clearInterval(feet); duck = null; man.style.transform = 'translateX(-300%)'; move.cancel();
  };
  const peek = async p => {
    place(); const ratio = pose(face), h = G.h * p.size, w = h * ratio, out = p.side === 'bottom' ? [0, h * 1.05] : p.side === 'top' ? [0, -h * 1.1] : [(p.side === 'left' ? -1 : 1) * w * 1.1, 0], flip = p.turn ? ` rotate(${p.turn}deg)` : '';
    const x = p.side === 'right' ? G.w - w * .7 : p.side === 'left' ? -w * .3 : G.w * p.at - w / 2, y = p.side === 'bottom' ? G.h - h * .985 : p.side === 'top' ? -h * .02 : G.h * p.at - h * .35; Object.assign(man.style, { height: h + 'px', left: x + 'px', top: y + 'px', transform: `translate(${out[0]}px,${out[1]}px)${flip}` });
    const at = (a, b) => still ? Promise.resolve(man.style.transform = `translate(${b[0]}px,${b[1]}px)${flip}`) : man.animate([{ transform: `translate(${a[0]}px,${a[1]}px)${flip}` }, { transform: `translate(${b[0]}px,${b[1]}px)${flip}` }], { duration: p === LAST ? 420 : 190, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'forwards' }).finished.catch(() => {});
    shop.play(p === LAST ? 'boing' : 'pop'); await at(out, [0, 0]); if (!ok()) return; if (p === LAST) shop.play('laugh_daddy');
    await Promise.race([shop.wait(p.stay), new Promise(go => { duck = () => { pokes++; shop.play('squeak'); go(); }; })]); duck = null; if (!ok()) return; await at([0, 0], out); man.getAnimations?.().forEach(a => a.cancel()); man.style.transform = 'translateX(-900%)';
  };
  box.addEventListener('pointerdown', e => { const r = man.getBoundingClientRect(); if (e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 20 && e.clientY < r.bottom + 20) duck?.(); });
  try {
    const beats = [
      () => shop.wait(700),
      () => cross(walk, { ms: 2300, beat: 230, sound: 'tap', every: 2 }),          // past, as if nothing is funny
      () => shop.wait(1000),
      () => cross(walk, { back: true, ms: 2100, beat: 230, sound: 'tap', every: 2 }), // the same walk, in reverse
      () => shop.wait(1100),
      () => cross(spin, { ms: 2500, beat: 280, sound: 'whoosh', every: 2, turns: 4 }),
      () => shop.wait(1300),                                                        // is he gone?
    ];
    for (const b of beats) { if (!ok()) return; await b(); }
    const first = PEEKS.slice(0, 2), rest = PEEKS.slice(2).sort(() => rnd() - .5).slice(0, 2), again = PEEKS.filter(p => !first.includes(p) && !rest.includes(p));
    for (const p of [...first, ...rest]) { if (!ok()) return; await peek(p); await shop.wait(p === first[0] ? 700 : 380 + rnd() * 500); }
    // If she is catching him, he keeps going a little longer.
    for (const p of again.slice(0, Math.min(2, pokes))) { if (!ok()) return; await peek(p); await shop.wait(420); }
    if (ok()) { await shop.wait(900); if (ok()) await peek(LAST); await shop.wait(400); }
  } finally { box.remove(); }
}
