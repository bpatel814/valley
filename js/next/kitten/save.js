import db from '../../state/db.js';
import { cleanMarks } from '../shop/save.js';
import { shape } from './plan.js';

export const KITTEN_SAVE = 'next:kitten:v1';
const LEGACY = 'next:clinic:v1';
const opened = new WeakMap();
const dayStamp = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s)
  && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const between = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
const listOf = (a, ok) => Array.isArray(a) && Object.keys(a).length === a.length && a.every(ok);
const lines = a => listOf(a, m => m && typeof m.c === 'string' && /^#[0-9a-f]{6}$/i.test(m.c)
  && between(m.w, 4, 120) && m.p?.length > 0 && listOf(m.p, p =>
    Array.isArray(p) && p.length === 2 && between(p[0], -60, 1060) && between(p[1], -60, 1060)));

export function validKitten(s) {
  return !!s && !Array.isArray(s) && s.v === 1 && dayStamp(s.last) && between(s.day, 1, 1e6)
    && ['paint', 'box', 'paws', 'rest'].includes(s.phase)
    && typeof s.soaked === 'boolean' && s.filed?.length === 4 && listOf(s.filed, f => Number.isFinite(f) && f >= 0 && f <= 1)
    && between(s.color, 0, 4) && between(s.landing, 0, 4) && typeof s.intro === 'boolean'
    && lines(s.marks) && lines(s.faded);
}

export function morning(raw, old, stamp) {
  if (!dayStamp(stamp)) throw new Error('Invalid date');
  if (raw === undefined) {
    if (old !== undefined && (old?.v !== 1 || !lines(old.claws))) throw new Error('Unknown paw painting');
    const marks = cleanMarks(old?.claws), ready = marks.length > 0;
    return { v: 1, day: 1, last: stamp, phase: 'paint', soaked: ready, filed: Array(4).fill(+ready),
      marks, faded: [], color: 0, landing: 0, intro: true };
  }
  if (!validKitten(raw)) throw new Error('Unknown kitten save');
  const s = structuredClone(raw);
  if (stamp !== s.last) {
    s.last = stamp;
    const before = shape(s.day).height;
    s.day = Math.min(s.day + 1, 1e6);
    const after = shape(s.day).height;
    s.faded = cleanMarks([...s.faded, ...s.marks]);
    // Only the top edge grew. Keep the old colours anchored to the wrist.
    if (before !== after) for (const m of s.faded) {
      for (const q of m.p) q[1] = Math.round(1000 - (1000-q[1])*before/after);
    }
    s.marks = [];
    s.soaked = true;
    s.filed.fill(1);
    // A show interrupted at bedtime still belongs to her.
    if (s.phase === 'rest') s.phase = 'paint';
  } else if (s.phase === 'rest') s.phase = 'paint';
  return s;
}

export async function openKitten(stamp, io = db) {
  const version = io.rowVersion('kv', KITTEN_SAVE);
  const raw = await io.getStrict('kv', KITTEN_SAVE);
  const old = raw === undefined ? await io.getStrict('kv', LEGACY) : undefined;
  const state = morning(raw, old, stamp);
  opened.set(state, version);
  return { state, grew: state.day === 2 && stamp !== raw?.last };
}

export function keepKitten(state, io = db) {
  if (!opened.has(state) || !validKitten(state)) throw new Error('Invalid paw painting');
  return io.put('kv', KITTEN_SAVE, structuredClone(state), opened.get(state));
}
