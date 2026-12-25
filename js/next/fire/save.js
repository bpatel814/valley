// The rescues she has done and the one she is in the middle of, under one new key.
// Lines are shares of the screen in whole thousandths, so they hold when the iPad turns.
import db from '../../state/db.js';
import { SOURCE_IDS, STUCK, GUESTS, SITTERS, WEAK, SOFT, LEVELS, planRescue, stepsFor } from './plan.js';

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
const ids = v => (Array.isArray(v) ? v : []).filter(id => SOURCE_IDS.includes(id));
function cleanPlan(p) {
  if (!p || !STUCK[p.who] || !WEAK[p.weak] || !ids(p.sources).includes(p.weak)) return null;
  return { n: whole(p.n), who: p.who, weak: p.weak, sources: ids(p.sources).slice(0, 3), soft: SOFT.includes(p.soft) ? p.soft : SOFT[0], guest: GUESTS[p.guest] ? p.guest : 'mama', sitter: SITTERS[p.sitter] ? p.sitter : 'dada', rider: STUCK[p.rider] ? p.rider : null, level: whole(p.level, LEVELS - 1) };
}
/** Kept rescues stay as they were (her book of the day tells them). A rescue left half way in the
 *  old game is not carried over: it starts from the beginning of the new one. */
export function restoredFire(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const kept = (Array.isArray(s.kept) ? s.kept : []).filter(k => STUCK[k?.who]).slice(-MAX_KEPT).map(k => ({
    who: k.who, guest: GUESTS[k.guest] ? k.guest : 'mama', used: ids(k.used), hoses: (Array.isArray(k.hoses) ? k.hoses : []).slice(0, 3).map(cleanLines), at: Number(k.at) || 0, ...(Number.isFinite(k.bumps) ? { bumps: whole(k.bumps), level: whole(k.level, LEVELS - 1) } : {}) }));
  const plan = s.v === 2 ? cleanPlan(s.now?.plan) : null;
  const now = plan ? { plan, step: whole(s.now.step, stepsFor(plan.n).length - 1), used: ids(s.now.used), hoses: (Array.isArray(s.now.hoses) ? s.now.hoses : []).slice(0, 3).map(cleanLines), bumps: whole(s.now.bumps), steers: whole(s.now.steers) } : null;
  // What she did in the old game does not count as knowing the new one.
  return { v: 2, done: s.v === 2 ? whole(s.done) : 0, level: whole(s.level, LEVELS - 1), kept, now };
}
export const nextPlan = save => planRescue({ n: save.done, kept: save.kept, level: save.level });
export async function loadFire() { try { return restoredFire(await db.get('kv', FIRE_SAVE)); } catch { return restoredFire(null); } }
let tail = Promise.resolve();
export function saveFire(state) {
  const copy = restoredFire(state), work = tail.then(() => db.put('kv', FIRE_SAVE, copy).then(() => true, () => false));
  tail = work; return work;
}
