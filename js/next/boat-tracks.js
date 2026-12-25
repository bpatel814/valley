// The picnic's hide and seek, for the new Valley. She does not choose where Chellar
// hides any more: everybody covers their eyes, and he leaves wet paw prints. The first
// times there is one trail. Later Bear has walked across the sand too, and later still
// Chellar changes his mind half way. The prints are the whole answer; nobody explains.
import db from '../state/db.js';
import { note, cleanNotes } from './notes.js';

export const BOAT_SAVE = 'next:boat:v1';
export const PLACES = Object.freeze(['sail', 'basket', 'reeds']);
export const LEVELS = Object.freeze(['one', 'two', 'turned']);
const whole = (v, max) => Math.max(0, Math.min(max, Number(v) | 0));
function cleanHunt(h) {
  if (!PLACES.includes(h?.place)) return null;
  const bear = PLACES.includes(h.bear) && h.bear !== h.place ? h.bear : null, via = ['sail', 'basket'].includes(h.via) && h.via !== h.place ? h.via : null;
  return { place: h.place, bear: via ? null : bear, via };
}
/** `now` is the hiding she is in the middle of, so she comes back to the same one. */
export const cleanBoat = raw => ({ v: 1, finds: whole(raw?.finds, 1e6), run: whole(raw?.run, 9), level: whole(raw?.level, LEVELS.length - 1), last: PLACES.includes(raw?.last) ? raw.last : null, now: cleanHunt(raw?.now),
  found: cleanNotes(raw?.found, n => PLACES.includes(n.place) ? { place: n.place } : null) });
export async function loadBoat(io = db) { try { return cleanBoat(await io.get('kv', BOAT_SAVE)); } catch { return cleanBoat(null); } }
let tail = Promise.resolve();
export function saveBoat(state) { const copy = cleanBoat(state); tail = tail.then(() => db.put('kv', BOAT_SAVE, copy)).catch(e => console.info('[boat] save skipped', e?.name)); return tail; }

/** Where he is this time, and what else is on the sand. Never the same place twice running. */
export function planHide(state, rnd = Math.random) {
  const open = PLACES.filter(p => p !== state.last), place = open[Math.floor(rnd() * open.length)], rest = PLACES.filter(p => p !== place), other = rest[Math.floor(rnd() * rest.length)];
  const kind = LEVELS[state.level], turned = ['sail', 'basket'].filter(p => p !== place);
  return { place, bear: kind === 'two' ? other : null, via: kind === 'turned' ? turned[Math.floor(rnd() * turned.length)] : null };
}
/** Two clean finds in a row bring the next puzzle; a hard one steps back by itself. */
export function afterFind(state, misses) {
  const s = { ...state, finds: state.finds + 1, now: null, found: PLACES.includes(state.last) ? note(state.found, { place: state.last }) : state.found || [] };
  if (misses === 0) { s.run++; if (s.run >= 2 && s.level < LEVELS.length - 1) { s.level++; s.run = 0; } }
  else { s.run = 0; if (misses > 2) s.level = Math.max(0, s.level - 1); }
  return s;
}
// Every path is laid by hand, on a wide and on an upright picnic, so that no print is ever
// hidden behind the basket and each trail ends beside the thing it leads to.
export const REEDS = Object.freeze({ wide: [.925, .575], tall: [.84, .625] });
export const ROUTES = Object.freeze({
  wide: {
    'cat>sail': [[.447, .87], [.43, .945], [.36, .955], [.315, .92]], 'cat>basket': [[.447, .87], [.52, .95], [.65, .955], [.73, .92]], 'cat>reeds': [[.447, .87], [.56, .85], [.69, .76], [.735, .655], [.8, .61], [.865, .59]],
    'cat>basket>': [[.447, .87], [.57, .86], [.73, .865]], 'cat>sail>': [[.447, .87], [.38, .85], [.315, .86]],
    'basket>sail': [[.73, .935], [.6, .975], [.45, .97], [.315, .935]], 'sail>basket': [[.315, .935], [.45, .97], [.6, .975], [.73, .935]],
    'basket>reeds': [[.725, .8], [.7, .72], [.74, .645], [.8, .61], [.865, .59]], 'sail>reeds': [[.315, .79], [.46, .765], [.6, .79], [.7, .71], [.76, .63], [.865, .59]],
    'bear>sail': [[.275, .655], [.33, .7], [.325, .78]], 'bear>basket': [[.3, .66], [.45, .72], [.6, .79], [.725, .825]], 'bear>reeds': [[.31, .65], [.48, .655], [.7, .625], [.865, .59]],
  },
  tall: {
    'cat>sail': [[.492, .85], [.48, .925], [.42, .94], [.37, .915]], 'cat>basket': [[.492, .85], [.52, .925], [.59, .94], [.65, .915]], 'cat>reeds': [[.492, .85], [.53, .77], [.6, .695], [.72, .655]],
    'cat>basket>': [[.492, .85], [.56, .875], [.65, .875]], 'cat>sail>': [[.492, .85], [.43, .875], [.37, .875]],
    'basket>sail': [[.65, .935], [.51, .97], [.37, .935]], 'sail>basket': [[.37, .935], [.51, .97], [.65, .935]],
    'basket>reeds': [[.635, .82], [.585, .745], [.625, .69], [.72, .655]], 'sail>reeds': [[.385, .79], [.46, .735], [.58, .695], [.72, .655]],
    'bear>sail': [[.19, .62], [.17, .67], [.2, .72]], 'bear>basket': [[.25, .615], [.44, .665], [.55, .75], [.65, .8]], 'bear>reeds': [[.26, .605], [.44, .632], [.6, .642], [.72, .645]],
  },
});
/** The trails for this hiding, in the order they were walked: who, and which route. */
export function trails(hunt) {
  const out = []; if (hunt.bear) out.push(['bear', 'bear>' + hunt.bear]);
  if (hunt.via) out.push(['cat', 'cat>' + hunt.via + '>'], ['cat', hunt.via + '>' + hunt.place]); else out.push(['cat', 'cat>' + hunt.place]);
  return out;
}
/** Steps along a smooth path, left foot then right: [x, y, heading, side]. */
export function steps(points, every = 40) {
  const fine = [], at = i => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < 24; k++) {
    const t = k / 24, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    fine.push([0, 1].map(n => .5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3)));
  }
  fine.push(points.at(-1)); const run = [0]; for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const n = Math.max(2, Math.round(run.at(-1) / every)), out = [];
  for (let s = 0, j = 0; s <= n; s++) { const want = run.at(-1) * s / n; while (j < fine.length - 2 && run[j + 1] < want) j++; const p = fine[j], q = fine[j + 1], f = (want - run[j]) / (run[j + 1] - run[j] || 1); out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, Math.atan2(q[1] - p[1], q[0] - p[0]), s % 2 ? 1 : -1]); }
  return out;
}
/** One wet print. Chellar's are small with four round toes; Bear's are wide with five. */
export function paintPrint(ctx, [x, y, heading, side], who, size, alpha = 1) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x - Math.sin(heading) * side * size * .42, y + Math.cos(heading) * side * size * .3); ctx.scale(1, .72); ctx.rotate(heading + Math.PI / 2);
  const big = who === 'bear', r = big ? size * .62 : size * .36, toes = big ? 5 : 4;
  const dots = [[0, r * .35, r * (big ? .95 : .78), r * (big ? .72 : .62)], ...Array.from({ length: toes }, (_, i) => { const a = (i / (toes - 1) - .5) * (big ? 2.1 : 1.9); return [Math.sin(a) * r * 1.12, -Math.cos(a) * r * 1.02 + r * .2, r * (big ? .27 : .32), r * (big ? .34 : .36)]; })];
  for (const [fill, grow] of [['rgba(255,255,255,.75)', 1.5], ['rgba(24,84,112,.86)', 0]]) { ctx.fillStyle = fill; for (const [dx, dy, w, h] of dots) { ctx.beginPath(); ctx.ellipse(dx, dy, w + grow, h + grow, 0, 0, 7); ctx.fill(); } }
  ctx.restore();
}
