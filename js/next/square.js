// The village green, js/next/square-plan.js, as she sees it. Loaded when she walks that way.
import router from '../world/router.js';
import { prefersReducedMotion } from '../world/scene.js';
import sfx from '../audio/sfx.js';
import { targetStrokes } from '../engine/scorer.js';
import { pictureOf } from './entry.js';
import { pictureSVG } from './party/things.js';
import { loadAlong } from './along/save.js';
import { pictureById } from './along/pictures.js';
import { loadPlaces } from './word-places.js';
import { houseOf, cakeOf } from './words-about.js';
import { HERS, PLINTH, HOUSE_WIDE, CAKE_WIDE, onScreen, standing, nextMissing } from './square-plan.js';

const ART = 'assets/art/final/', PEEP = ['ishan', 'veer', 'hiralba', 'mama'];
const PENCIL = '<svg class="nsq-pencil" viewBox="0 0 64 64" aria-hidden="true"><path d="M12 52 17 36 44 9q4-4 8 0l3 3q4 4 0 8L28 47Z" fill="#ffd34d" stroke="#5a3a2c" stroke-width="5" stroke-linejoin="round"/><path d="m12 52 5-16 11 11Z" fill="#fff3dc" stroke="#5a3a2c" stroke-width="5" stroke-linejoin="round"/></svg>';
const make = (cls, html = '', tag = 'span') => { const el = document.createElement(tag); el.className = cls; if (html) el.innerHTML = html; return el; };
const press = (cls, label) => { const b = make(cls, '', 'button'); b.type = 'button'; b.setAttribute('aria-label', label); return b; };
// Only the outline of it, cut out of paper: a door and a window in dots this small are just crumbs.
const boxOf = s => { const x = s.map(p => p.x ?? p[0]), y = s.map(p => p.y ?? p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
const outline = id => { const all = targetStrokes(pictureById(id).glyph).map(s => ({ d: 'M' + s.map(p => `${(p.x ?? p[0]).toFixed(1)} ${(p.y ?? p[1]).toFixed(1)}`).join('L'), b: boxOf(s) })); return all.filter((s, i) => !all.some((o, j) => j < i && s.b[0] >= o.b[0] - 1 && s.b[1] >= o.b[1] - 1 && s.b[2] <= o.b[2] + 1 && s.b[3] <= o.b[3] + 1)); };
const dotted = id => { const lines = outline(id), draw = (extra, some = lines) => some.map(s => `<path d="${s.d}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`).join(''); return `<svg viewBox="0 0 100 100" aria-hidden="true">${draw('fill="#fffdf6" stroke="#fffdf6" stroke-width="11"', lines.filter(s => Math.min(s.b[2] - s.b[0], s.b[3] - s.b[1]) > 20))}${draw('fill="none" stroke="#fffdf6" stroke-width="10"')}${draw('fill="none" stroke="#8a5a3c" stroke-width="5" stroke-dasharray=".1 9.6"')}</svg>`; };

let seenAt = 0; // the newest of hers that has already been seen here since the game was opened

export async function openSquare(home, scene) {
  const [along, words] = await Promise.all([loadAlong().catch(() => null), loadPlaces().catch(() => null)]), { here, door, cake, statue } = standing(along?.made, words), named = door ? await houseOf(door).catch(() => null) : null; if (!home._alive) return null;
  const canDraw = home._open('draw-along'), things = new Map(), spots = [], timers = new Set(), calm = prefersReducedMotion(); let alive = true, peeps = 0;
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms); timers.add(t); }, wait = ms => new Promise(done => later(done, ms));
  const play = name => { try { sfx.play(name); } catch { /* quiet is fine */ } }, size = () => scene.field.clientHeight || innerHeight;
  const move = (el, frames, opts) => calm ? null : el.animate?.(frames, opts)?.finished.catch(() => {}) ?? null;
  const hop = (el, k = 1) => move(el, [{ transform: 'none' }, { transform: 'scale(1.08,.88)', offset: .22 }, { transform: `translateY(${-16 * k}%) scale(.95,1.07)`, offset: .52 }, { transform: 'none' }], { duration: 460, easing: 'ease-out' });

  // What each of them does when she touches it. They are hers, so they do it in her own lines.
  const ACT = {
    async house({ el, body }) {
      play('door'); hop(body, .4); const who = PEEP[peeps++ % PEEP.length], face = pictureOf(ART + 'people/' + who + '/looking.webp', 'nsq-peep'); el.prepend(face); play('tiny_peep');
      await move(face, [{ transform: 'translate(-50%,24%)' }, { transform: 'translate(-50%,-31%)', offset: .22 }, { transform: 'translate(-50%,-27%)', offset: .8 }, { transform: 'translate(-50%,24%)' }], { duration: 1700, easing: 'ease-out' }) ?? await wait(900); face.remove();
    },
    async sun({ body }) { play('sparkle'); body.classList.add('is-shining'); await move(body, [{ transform: 'rotate(0)' }, { transform: 'rotate(200deg) scale(1.28)', offset: .5 }, { transform: 'rotate(360deg)' }], { duration: 1500, easing: 'ease-in-out' }); play('chime'); await wait(700); body.classList.remove('is-shining'); },
    async fish({ el, body }) {
      play('splash'); const up = size() * .2, drops = make('nsq-drops', '<i></i><i></i><i></i><i></i><i></i>'); el.append(drops); later(() => drops.remove(), 800);
      await move(body, [{ transform: 'none' }, { transform: `translate(-18%,${-up}px) rotate(38deg)`, offset: .3, easing: 'ease-out' }, { transform: `translate(-46%,${-up * 1.15}px) rotate(-4deg)`, offset: .5 }, { transform: `translate(-78%,${-up * .8}px) rotate(-50deg)`, offset: .72, easing: 'ease-in' }, { transform: 'translate(-92%,30%) rotate(-74deg) scale(.7)', offset: .86, opacity: 1 }, { transform: 'translateY(60%) scale(.6)', offset: .87, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 1700 }); play('drip');
    },
    async car({ el, body }) {
      play('beep'); const W = scene.field.clientWidth, at = el.offsetLeft, right = W - at + el.offsetWidth * .3, left = -(at + el.offsetWidth * 1.3); play('whoosh');
      await move(body, [{ transform: 'none' }, { transform: 'translateX(-9%) rotate(-3deg)', offset: .12, easing: 'ease-in' }, { transform: `translateX(${right}px)`, offset: .56 }, { transform: `translateX(${left}px)`, offset: .561, easing: 'ease-out' }, { transform: 'translateX(4%) rotate(2deg)', offset: .93 }, { transform: 'none' }], { duration: 2600 }); play('boing');
    },
    async balloon({ body }) { play('float_away'); await move(body, [{ transform: 'none' }, { transform: `translate(24%,${-size() * .5}px) rotate(9deg)`, offset: .42, easing: 'ease-in' }, { transform: `translate(-12%,${-size() * .5}px)`, offset: .5 }, { transform: 'translate(-9%,-12%) rotate(-7deg)', offset: .86, easing: 'ease-out' }, { transform: 'none' }], { duration: 3200, easing: 'ease-in-out' }); play('pop'); },
    async spider({ body }) { play('slide_up'); const far = size() * .16; await move(body, [{ transform: 'none' }, { transform: `translateY(${far}px)`, offset: .3, easing: 'ease-out' }, { transform: `translateY(${far * .8}px)`, offset: .4 }, { transform: `translateY(${far}px)`, offset: .52 }, { transform: 'translateY(-6%)', offset: .9 }, { transform: 'none' }], { duration: 1900 }); play('giggle'); },
    async statue({ body }) { play('sparkle'); await hop(body, 1.4); play('cheer'); await move(body, [{ transform: 'none' }, { transform: 'rotate(-12deg)' }, { transform: 'rotate(12deg)' }, { transform: 'rotate(-8deg)' }, { transform: 'none' }], { duration: 900, easing: 'ease-in-out' }); },
  };
  const put = (el, spot, { sky = spot.sky, hangs = spot.hangs, wide = 1, tall = 1, up = 0 } = {}) => { scene.field.append(el); spots.push({ el, spot, sky, hangs, wide, tall, up }); };
  const stand = (id, row, spot) => {
    const b = press('nsq-hers nsq-hers--' + id, id === 'statue' ? 'My picture, on its pedestal' : 'My own ' + pictureById(id).label), body = make('nsq-body', pictureSVG(row.ink)); b.dataset.hers = id; if (spot.hangs) body.prepend(make('nsq-thread')); b.append(body); put(b, spot, id === 'statue' ? { up: .5 } : {});
    const t = { el: b, body, busy: false, run: async () => { if (t.busy) { return; } t.busy = true; try { await ACT[id](t); } finally { t.busy = false; } } }; things.set(id, t);
    b.addEventListener('click', () => { if (!home._swiped && !home._leaving) void t.run(); }); return t;
  };
  const draw = (b, id) => b.addEventListener('click', () => {
    if (home._leaving || home._swiped || router.isMoving()) return; home._leaving = true; home.hint(null); play('pop'); hop(b.firstElementChild);
    later(async () => { if (!await router.go('draw-along', { id })) home._leaving = false; }, calm ? 60 : 280);
  });

  // The pedestal is part of the green. Her newest other picture stands on it.
  const stone = press('nsq-plinth', statue || cake ? 'On the pedestal: what I made' : 'Draw something to stand here'), stoneArt = make('nsq-body'); stoneArt.append(pictureOf(ART + 'next/square/plinth.webp')); stone.append(stoneArt); put(stone, PLINTH);
  for (const id of Object.keys(here)) stand(id, here[id], HERS[id]);
  const missing = canDraw ? nextMissing(here, door) : null;
  // Her word on the door of the house on the knoll, and in icing on the cake on the pedestal (words-about.js).
  if (named) { put(named, HERS.house, { wide: HOUSE_WIDE }); const sign = named.querySelector('.next-sign-on'); if (sign) sign.style.scale = door.word.length > 3 ? '1.34' : '1.08'; } // to be read from here
  let cakeEl = null;
  if (cake) { const el = cakeEl = cakeOf(cake); put(el, PLINTH, { wide: CAKE_WIDE, tall: .72, up: .5 }); stone.addEventListener('click', () => { if (!home._swiped) el.click(); }); }
  else if (statue) { const t = stand('statue', statue, PLINTH); stone.addEventListener('click', () => { if (!home._swiped) void t.run(); }); }
  else if (canDraw) { draw(stone, 'own'); if (!missing) stoneArt.insertAdjacentHTML('beforeend', PENCIL); }
  let ghost = null;
  if (missing) { ghost = press('nsq-ghost nsq-hers--' + missing, 'Draw a ' + pictureById(missing).label + ' for here'); ghost.dataset.destination = 'draw-along'; ghost.append(make('nsq-body', dotted(missing) + PENCIL)); draw(ghost, missing); put(ghost, HERS[missing]); scene.doors.unshift(ghost); }

  const fresh = [...Object.values(here), ...(statue ? [{ ...statue, id: 'statue' }] : [])].filter(r => r.at > seenAt && Date.now() - r.at < 60 * 60000).sort((a, b) => a.at - b.at); for (const r of fresh) things.get(r.id).el.style.visibility = 'hidden';
  return {
    arrange() { const W = scene.field.clientWidth, H = scene.field.clientHeight; if (!W || !H) return; for (const { el, spot, sky, hangs, wide, tall, up } of spots) { const at = onScreen(wide > 1 && !up ? { ...spot, half: wide / 2 + .02 } : spot, W, H, sky), h = at.h * tall; Object.assign(el.style, { left: at.x - h * wide / 2 + 'px', top: at.y - (hangs ? 0 : h) - at.h * up + 'px', width: h * wide + 'px', height: h + 'px', zIndex: sky ? 1 : String(2 + Math.round(at.y / H * 100) + (up ? 1 : 0)) }); } },
    /** Where the newest of hers stands, for the one she has sent ahead from her first page (hers.js). It is not brought down twice. */
    place({ kind, id }) {
      const t = kind === 'drawn' ? things.get(id) || things.get('statue') : null, el = kind === 'door' ? named : kind === 'cake' ? cakeEl : t?.el; if (!el) return null;
      const i = t ? fresh.findIndex(r => things.get(r.id) === t) : -1; if (i >= 0) { seenAt = Math.max(seenAt, fresh[i].at); fresh.splice(i, 1); }
      return { el, run: async () => { if (t) await t.run(); else el.click(); } };
    },
    /** She has walked in. What she has just drawn comes down into its place; then one of them says hello, or, when she came to see them, all of them in turn. */
    async enter({ hello = 'one' } = {}) {
      await wait(calm ? 100 : 650); while (router.isMoving()) await wait(120);
      for (const r of fresh.splice(0)) { const t = things.get(r.id); seenAt = Math.max(seenAt, r.at); t.el.style.visibility = ''; play('twinkle'); await move(t.body, [{ transform: `translateY(${-size() * .5}px) scale(1.7)`, opacity: 0 }, { transform: 'translateY(0) scale(1.14,.8)', opacity: 1, offset: .62, easing: 'ease-out' }, { transform: 'translateY(-10%) scale(.96,1.06)', offset: .8 }, { transform: 'none' }], { duration: 900, easing: 'ease-in' }); play('place'); await wait(260); await t.run(); if (!alive) return; }
      if (calm || home._page !== home._scenes.indexOf(scene)) return;
      const all = [...things.values()]; if (hello === 'all') { for (const [i, t] of all.entries()) later(() => { if (!t.busy) { hop(t.body, .8); play('tiny_peep'); } }, 160 + i * 200); return; }
      const one = all[new Date().getMinutes() % Math.max(1, all.length)]; if (one && !one.busy) { hop(one.body, .8); play('tiny_peep'); }
    },
    stop() { alive = false; for (const t of timers) clearTimeout(t); timers.clear(); },
  };
}
export default openSquare;
