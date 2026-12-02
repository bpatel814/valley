import db from './db.js';
import { today } from './session.js';

export const MANDIR_KEY = 'mandir:flowers:v1';
const dayKey = /^\d{4}-\d{2}-\d{2}$/;
let pending = Promise.resolve();

export function mandirDays(value) {
  return [
    ...new Set(
      (Array.isArray(value) ? value : []).filter((day) => typeof day === 'string' && dayKey.test(day)),
    ),
  ]
    .sort()
    .slice(-7);
}

// Count one flower per distinct visit day. The garland keeps the last seven
// visiting days, so missing a day never takes back a flower.
export function visitMandir(day = today()) {
  const next = pending.then(async () => {
    const old = mandirDays(await db.getStrict('kv', MANDIR_KEY));
    if (old.includes(day)) return old;
    const days = mandirDays([...old, day]);
    await db.put('kv', MANDIR_KEY, days);
    return days;
  });
  pending = next.catch(() => {});
  return next;
}

export function flushMandirVisits() {
  return pending;
}
