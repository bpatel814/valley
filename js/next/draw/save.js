// What she drew on the way, kept in this world's own database under one new key.
// Every line she made is kept. A very long page only gets fewer points inside each line.
import db from '../../state/db.js';

export const DRAW_SAVE = 'next:draw:v1';
export const OPEN_POINTS = 9000, KEPT_POINTS = 900, MAX_KEPT = 24;
export const INKS = Object.freeze(['#d7413b', '#265cc2', '#138257']);
const whole = n => Math.max(0, Math.min(1e6, Number(n) | 0));
const COLOR = /^#[0-9a-f]{6}$/i;
const away = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function thin(points, apart) {
  if (points.length < 3) return points;
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = out.at(-1), p = points[i], b = points[i + 1], d = away(a, p), e = away(p, b);
    const straight = d && e ? ((p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1])) / (d * e) : 1;
    if (d >= apart || (straight < .7 && d >= apart / 3)) out.push(p);
  }
  out.push(points.at(-1));
  return out;
}

/** Her lines as whole thousandths of the gap. Never drops one. */
export function cleanLines(value, budget = OPEN_POINTS) {
  const lines = [];
  for (const line of Array.isArray(value) ? value : []) {
    const p = (Array.isArray(line?.p) ? line.p : []).filter(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]))
      .map(q => [Math.round(Math.max(-2000, Math.min(4000, q[0]))), Math.round(Math.max(-3000, Math.min(3000, q[1])))]);
    if (p.length) lines.push({ c: COLOR.test(line.c) ? line.c : INKS[0], p });
  }
  const count = list => list.reduce((n, line) => n + line.p.length, 0);
  let out = lines;
  for (const apart of [8, 12, 18, 26, 40]) { if (count(out) <= budget) break; out = lines.map(line => ({ ...line, p: thin(line.p, apart) })); }
  return out;
}

/** What she made on this trip, by problem. */
// A trip is three problems and the den, and each problem gives the den one thing it needs:
// something to hang the blanket on, a roof, and a light. `gap`, `rain` and `dark` are the
// first trip; after that the pool takes turns.
export const POOL = Object.freeze({ way: ['gap', 'wall'], sky: ['rain', 'wind'], end: ['dark', 'cart', 'door'] });
export const SLOTS = Object.freeze(Object.keys(POOL));
export const PROBLEMS = Object.freeze(Object.values(POOL).flat());
export const ACTS = Object.freeze([...PROBLEMS, 'den']);
export const slotOf = act => SLOTS.find(slot => POOL[slot].includes(act)) || '';

/**
 * Pure. Which problems this trip has. New ones first, then the one she has been away from
 * longest. `want` is a problem she asked for by what she just drew; it goes first.
 */
export function planTrip({ last = {} } = {}, want = '') {
  const plan = SLOTS.map(slot => slotOf(want) === slot ? want : POOL[slot].reduce((a, b) => (last[b] || 0) < (last[a] || 0) ? b : a));
  return slotOf(want) ? [want, ...plan.filter(act => act !== want)] : plan;
}
/** Pure. Where she is when she comes in, given what she may have just drawn somewhere else. */
export function comeIn(state, want = '') {
  const now = state.now, done = Object.keys(state.made || {}), first = ['gap', 'rain', 'dark'];
  const plan = state.plan?.length === 3 ? state.plan : now ? first : planTrip(state, want);
  const asked = slotOf(want), busy = now?.lines?.length || now?.act === 'den' || done.some(act => slotOf(act) === asked);
  if (!now) return { plan, act: plan[0], fresh: true };
  // Never over something she is in the middle of.
  if (!asked || busy || now.act === want) return { plan, act: now.act, fresh: false };
  return { plan: [...done, want, ...plan.filter(act => !done.includes(act) && slotOf(act) !== asked)], act: want, fresh: true };
}
/** How much is asked of her at a problem: 0 at first, more once she has done it on her own. */
export const askOf = (state, act) => Math.min(2, state?.skill?.[act] || 0);
/** After a problem. A clean solve earns more next time; needing help takes a step back. */
export function learned(skill, act, { tries = 0, helped = false } = {}) {
  const now = skill?.[act] || 0;
  return { ...skill, [act]: helped ? Math.max(0, now - 1) : tries <= 1 ? Math.min(4, now + 1) : now };
}
/** An old ladder as the weather left it: the rails stand, the middle rungs have gone. */
export function brokenLadder(lines) {
  if ((lines || []).length < 4) return [];
  const kept = lines.filter(line => { const ys = line.p.map(p => p[1]), mid = (Math.min(...ys) + Math.max(...ys)) / 2; return Math.max(...ys) - Math.min(...ys) > 380 || mid > -330 || mid < -780; });
  return kept.length < lines.length ? kept : [];
}
const numbers = (raw, keys) => Object.fromEntries(keys.map(key => [key, whole(raw?.[key])]).filter(([, n]) => n));
const madeOf = raw => Object.fromEntries(PROBLEMS.map(act => [act, cleanLines(raw?.[act], KEPT_POINTS)]).filter(([, lines]) => lines.length));
/** An old bridge as the river left it: both ends still hold, the middle has gone. */
export function washedOut(lines, from = 350, to = 640) {
  const out = [];
  for (const line of lines || []) {
    let run = [];
    for (const p of line.p) { if (p[0] > from && p[0] < to) { if (run.length > 1) out.push({ c: line.c, p: run }); run = []; } else run.push(p); }
    if (run.length > 1) out.push({ c: line.c, p: run });
  }
  return out;
}
/** A half-written name on a door, as the word strip gave it. */
function boardOf(b) { if (!b || typeof b.word !== 'string' || !/^[A-Z]{1,12}$/.test(b.word) || !b.state || typeof b.state !== 'object') return null; try { return JSON.stringify(b.state).length < 400000 ? { word: b.word, state: b.state } : null; } catch { return null; } }
export function restoredDraw(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const now = s.now && ACTS.includes(s.now.act) ? { act: s.now.act, lines: cleanLines(s.now.lines), ink: whole(s.now.ink) % INKS.length, tries: whole(s.now.tries), helped: s.now.helped === true, ...(boardOf(s.now.board) ? { board: boardOf(s.now.board) } : {}) } : null;
  return { v: 1, trips: whole(s.trips), crossed: whole(s.crossed), made: madeOf(s.made), now,
    skill: numbers(s.skill, PROBLEMS), last: numbers(s.last, PROBLEMS), plan: (Array.isArray(s.plan) ? s.plan : []).filter(act => PROBLEMS.includes(act)).slice(0, 3),
    kept: (Array.isArray(s.kept) ? s.kept : []).filter(k => typeof k?.act === 'string').slice(-MAX_KEPT)
      .map(k => ({ act: k.act.slice(0, 16), lines: cleanLines(k.lines, KEPT_POINTS), tries: whole(k.tries), at: Number(k.at) || 0 })).filter(k => k.lines.length) };
}

export async function loadDraw() { try { return restoredDraw(await db.get('kv', DRAW_SAVE)); } catch { return restoredDraw(null); } }
/** Two copies of the game can be open. Neither may write over a drawing the other kept. */
export function together(mine, stored) {
  const seen = new Set(), key = k => `${k.act}:${k.at}`;
  const kept = [...stored.kept, ...mine.kept].filter(k => !seen.has(key(k)) && seen.add(key(k))).sort((a, b) => a.at - b.at).slice(-MAX_KEPT);
  return { ...mine, kept, trips: Math.max(mine.trips, stored.trips), crossed: Math.max(mine.crossed, stored.crossed) };
}
let tail = Promise.resolve();
export function saveDraw(state) {
  const copy = restoredDraw(state);
  const work = tail.then(async () => {
    // If the old record cannot be read, keep hers as it is now rather than nothing.
    let stored = null; try { stored = await db.get('kv', DRAW_SAVE); } catch { /* below */ }
    try { await db.put('kv', DRAW_SAVE, stored ? together(copy, restoredDraw(stored)) : copy); return true; } catch { return false; }
  });
  tail = work;
  return work;
}
