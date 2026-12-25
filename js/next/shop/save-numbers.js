// What she can do with numbers, her ten-coin tray and what she bought. Its own kv key, so
// `next:shop` keeps the shape the released shop reads (and an older build loses nothing).
import db from '../../state/db.js';
import { SKILLS, THINGS, cleanSkill } from './numbers.js';
import { cleanMarks } from './save.js';

export const NUMBERS_SAVE = 'next:shop-numbers:v1';
const whole = (v, top) => Math.max(0, Math.min(top, Math.floor(Number(v)) || 0));

export function restoredNumbers(raw, shop = null) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const skills = Object.fromEntries(SKILLS.map(k => [k, cleanSkill(s.skills?.[k])]));
  // Yesterday's shop only counted. Someone who had already moved up there does not start over.
  if (!s.skills && shop) { const up = whole(shop.level, 3); skills.list.at = up; if (up >= 2) { skills.count.at = 1; skills.price.at = 1; } }
  const ways = {};
  for (const [n, list] of Object.entries(s.ways && typeof s.ways === 'object' ? s.ways : {})) if (whole(n, 10) > 1 && Array.isArray(list)) ways[n] = [...new Set(list.map(v => whole(v, 9)).filter(Boolean))].slice(0, 9);
  const things = (Array.isArray(s.things) ? s.things : []).filter((t, i, a) => THINGS.includes(t) && a.indexOf(t) === i);
  return {
    v: 1, skills, last: SKILLS.includes(s.last) ? s.last : null, bank: whole(s.bank, 99), ways, sales: whole(s.sales, 1e6),
    // `sales`: how many she has rung up herself, scan to bye. `goal`: what her jar is for.
    things, goal: THINGS.includes(s.goal) && !things.includes(s.goal) ? s.goal : null,
    wheels: (Array.isArray(s.wheels) ? s.wheels : []).slice(0, 2).map(m => cleanMarks(m, 1800)), trips: whole(s.trips, 1e6), gag: whole(s.gag, 1e6), gagAt: Number(s.gagAt) || 0,
    // What really happened, newest last, for a grown-up or a builder to read back.
    log: (Array.isArray(s.log) ? s.log : []).filter(e => e && SKILLS.includes(e.skill)).slice(-60).map(e => ({ skill: e.skill, step: whole(e.step, 9), want: whole(e.want, 99), missed: whole(e.missed, 99), shown: whole(e.shown, 99), peeks: whole(e.peeks, 99), at: Number(e.at) || 0 })),
  };
}
export async function loadNumbers(shop = null) { try { return restoredNumbers(await db.get('kv', NUMBERS_SAVE), shop); } catch { return restoredNumbers(null, shop); } }
let writing = Promise.resolve();
export function saveNumbers(state) {
  const copy = JSON.parse(JSON.stringify(state));
  writing = writing.then(() => db.put('kv', NUMBERS_SAVE, copy)).catch(e => console.info('[shop] numbers save skipped', e?.name));
  return writing;
}
