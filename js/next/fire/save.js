// The rescues she has done and the one she is in the middle of, under one new key.
// Lines are shares of the screen in whole thousandths, so they hold when the iPad turns.
import db from '../../state/db.js';
import { SOURCE_IDS, STUCK, GUESTS, SITTERS, planRescue } from './plan.js';

export const FIRE_SAVE = 'next:fire:v1';
export const MAX_KEPT = 30, POINTS = 1600;
const whole = (n, top = 1e6) => Math.max(0, Math.min(top, Math.floor(Number(n)) || 0));

/** Her strokes. None is ever dropped; a very long page gets fewer points in each. */
export function cleanLines(value) {
  let lines = (Array.isArray(value) ? value : []).map(line => (Array.isArray(line) ? line : [])
    .filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(p => [Math.max(-200, Math.min(1200, Math.round(p[0]))), Math.max(-200, Math.min(1200, Math.round(p[1])))])).filter(line => line.length);
  const total = lines.reduce((n, line) => n + line.length, 0);
  if (total > POINTS) { const every = Math.ceil(total / POINTS); lines = lines.map(line => line.filter((_, i) => i % every === 0 || i === line.length - 1)); }
  return lines;
}
function cleanPlan(p) {
  if (!p || !STUCK[p.who] || !Array.isArray(p.sources) || p.sources.length !== 3 || !p.sources.every(id => SOURCE_IDS.includes(id))) return null;
  return { n: whole(p.n), who: p.who, lawn: whole(p.lawn, 2), sources: [...p.sources], guest: GUESTS[p.guest] ? p.guest : 'mama', sitter: SITTERS[p.sitter] ? p.sitter : 'dada', rider: STUCK[p.rider] ? p.rider : null };
}
export function restoredFire(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const kept = (Array.isArray(s.kept) ? s.kept : []).filter(k => STUCK[k?.who]).slice(-MAX_KEPT).map(k => ({
    who: k.who, guest: GUESTS[k.guest] ? k.guest : 'mama', lawn: (Array.isArray(k.lawn) ? k.lawn : []).filter(id => SOURCE_IDS.includes(id)),
    used: (Array.isArray(k.used) ? k.used : []).filter(id => SOURCE_IDS.includes(id)), hoses: (Array.isArray(k.hoses) ? k.hoses : []).slice(0, 3).map(cleanLines), at: Number(k.at) || 0 }));
  const plan = cleanPlan(s.now?.plan);
  const now = plan ? { plan, act: whole(s.now.act, 3), out: whole(s.now.out, 3), used: (Array.isArray(s.now.used) ? s.now.used : []).filter(id => plan.sources.includes(id)),
    lines: cleanLines(s.now.lines), hoses: (Array.isArray(s.now.hoses) ? s.now.hoses : []).slice(0, 3).map(cleanLines), tries: whole(s.now.tries), given: (Array.isArray(s.now.given) ? s.now.given : []).filter(id => plan.sources.includes(id)), wish: (Array.isArray(s.now.wish) ? s.now.wish : []).filter(id => plan.sources.includes(id)), sat: s.now.sat === true } : null;
  return { v: 1, done: Math.max(whole(s.done), kept.length), kept, now };
}
export const nextPlan = save => planRescue({ n: save.done, kept: save.kept });
export async function loadFire() { try { return restoredFire(await db.get('kv', FIRE_SAVE)); } catch { return restoredFire(null); } }
let tail = Promise.resolve();
export function saveFire(state) {
  const copy = restoredFire(state), work = tail.then(() => db.put('kv', FIRE_SAVE, copy).then(() => true, () => false));
  tail = work; return work;
}
