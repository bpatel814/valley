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
/** Not a problem: Daddy is after her on the lawn (chase.js). Once on every trip, and whenever she wants him. */
export const CHASE = 'chase';
export const ACTS = Object.freeze([...PROBLEMS, CHASE, 'den']);
export const slotOf = act => SLOTS.find(slot => POOL[slot].includes(act)) || '';

/**
 * Pure. Which problems this trip has. New ones first, then the one she has been away from
 * longest. `want` is a problem she asked for by what she just drew; it goes first.
 */
export function planTrip({ last = {} } = {}, want = '') {
  const plan = SLOTS.map(slot => slotOf(want) === slot ? want : POOL[slot].reduce((a, b) => (last[b] || 0) < (last[a] || 0) ? b : a));
  return slotOf(want) ? [want, ...plan.filter(act => act !== want)] : plan;
}
/**
 * Pure. Somebody asked her for this very thing (Dada wants a kite), so this is what opens,
 * whatever she was in the middle of. The trip she was on is set aside whole, with every line
 * she had drawn, and `goBack` gives it to her again.
 */
export function comeFor(state, want) {
  const now = state.now, aside = state.aside || [];
  if (now?.act === want) return { plan: state.plan?.length ? state.plan : [want], act: want, fresh: false, aside };
  return { plan: [want], act: want, fresh: true, made: {}, aside: [...aside, { plan: state.plan || [], made: state.made || {}, now: now || null }].slice(-3) };
}
/** Pure. The door of this room. `from`: somebody sent her for `act`. Without it, `act` is only
 * something she just drew that would like to be next, and what she had begun comes first. */
export const comeInto = (state, { act = '', from = '' } = {}) => (act === CHASE || (from && slotOf(act)) ? comeFor(state, act) : comeIn(state, act));
/** Pure. Where the trip goes on after `act`. Behind her first problem on every trip, Daddy is waiting on the lawn. */
export function nextStop({ plan = [], made = {} } = {}, act) {
  if (act === CHASE) return plan.find(id => id !== CHASE && !made[id]?.length) || 'den';
  return plan.length > 1 && act === plan[0] ? CHASE : plan[plan.indexOf(act) + 1] || 'den';
}
/** Pure. That thing is made. The trip that was set aside last is on again, just as it was. */
export function goBack(state) {
  const aside = [...(state.aside || [])], was = aside.pop(); if (!was) return null;
  const trip = { ...state, aside, plan: was.plan, made: was.made, now: was.now }, here = comeIn(trip);
  return { aside, plan: here.plan, made: was.made, now: was.now || { act: here.act, lines: [], ink: 0, tries: 0, helped: false }, act: here.act };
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
/** After a problem. A clean solve earns more next time; one she was shown counts for nothing, either way. */
export function learned(skill, act, { tries = 0, helped = false } = {}) {
  const now = skill?.[act] || 0;
  return { ...skill, [act]: helped ? now : tries <= 1 ? Math.min(4, now + 1) : now };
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
/** What came of the chases: how many she has won, how often he got her, and her balls of wool. */
const ballsOf = list => (Array.isArray(list) ? list : []).filter(b => COLOR.test(b?.c) && Number.isFinite(b.r)).slice(-9).map(b => ({ c: b.c, r: Math.max(.5, Math.min(40, b.r)) }));
export const chaseOf = raw => ({ won: whole(raw?.won), caught: whole(raw?.caught), balls: ballsOf(raw?.balls) });
const planOf = plan => (Array.isArray(plan) ? plan : []).filter(act => PROBLEMS.includes(act)).slice(0, 3);
/** The problem she is at, and everything she has drawn on it so far. */
const nowOf = n => n && ACTS.includes(n.act) ? { act: n.act, lines: cleanLines(n.lines), ink: whole(n.ink) % INKS.length, tries: whole(n.tries), helped: n.helped === true, ...(boardOf(n.board) ? { board: boardOf(n.board) } : {}) } : null;
export function restoredDraw(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const aside = (Array.isArray(s.aside) ? s.aside : []).filter(t => t && typeof t === 'object').slice(-3).map(t => ({ plan: planOf(t.plan), made: madeOf(t.made), now: nowOf(t.now) }));
  return { v: 1, trips: whole(s.trips), crossed: whole(s.crossed), made: madeOf(s.made), now: nowOf(s.now), ...(aside.length ? { aside } : {}), ...(s.chase ? { chase: chaseOf(s.chase) } : {}),
    skill: numbers(s.skill, PROBLEMS), last: numbers(s.last, PROBLEMS), plan: planOf(s.plan),
    kept: (Array.isArray(s.kept) ? s.kept : []).filter(k => typeof k?.act === 'string').slice(-MAX_KEPT)
      .map(k => ({ act: k.act.slice(0, 16), lines: cleanLines(k.lines, KEPT_POINTS), tries: whole(k.tries), ...(k.helped === true ? { helped: true } : {}), at: Number(k.at) || 0 })).filter(k => k.lines.length) };
}

const origin = Symbol('drawing visit');
export async function loadDraw() {
  const version = db.rowVersion('kv', DRAW_SAVE);
  const state = restoredDraw(await db.get('kv', DRAW_SAVE));
  state[origin] = version;
  return state;
}
/** Two copies of the game can be open. Neither may write over a drawing the other kept. */
export function together(mine, stored) {
  const seen = new Set(), key = k => `${k.act}:${k.at}`;
  const kept = [...stored.kept, ...mine.kept].filter(k => !seen.has(key(k)) && seen.add(key(k))).sort((a, b) => a.at - b.at).slice(-MAX_KEPT);
  const run = (mine.chase?.won || 0) >= (stored.chase?.won || 0) ? mine.chase || stored.chase : stored.chase;
  return { ...mine, kept, ...(run ? { chase: run } : {}), trips: Math.max(mine.trips, stored.trips), crossed: Math.max(mine.crossed, stored.crossed) };
}
let tail = Promise.resolve();
export const flushDraw = () => tail;
export function saveDraw(state) {
  const copy = restoredDraw(state), version = state[origin] ?? db.rowVersion('kv', DRAW_SAVE);
  const work = tail.then(async () => {
    // If the old record cannot be read, keep hers as it is now rather than nothing.
    let stored = null; try { stored = await db.get('kv', DRAW_SAVE); } catch { /* below */ }
    try { return await db.put('kv', DRAW_SAVE, stored ? together(copy, restoredDraw(stored)) : copy, version) !== false; } catch { return false; }
  });
  tail = work;
  return work;
}
