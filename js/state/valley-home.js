import db from './db.js';
import { today } from './session.js';

export const VALLEY_HOME_KEY = 'valley-home:v1';
export const VISITOR_IDS = Object.freeze([
  'rabbit', 'boat', 'moon', 'fish', 'icecream', 'bus', 'bear', 'unicorn-kitty', 'spider',
]);

let pendingVisit = Promise.resolve();

async function visit(day) {
  const saved = await db.getStrict('kv', VALLEY_HOME_KEY);
  const previous = VISITOR_IDS.indexOf(saved?.visitor);
  if (previous !== -1 && saved.day === day) return saved.visitor;

  // Advance by one visit, even when several calendar days passed between games.
  const visitor = VISITOR_IDS[(previous + 1) % VISITOR_IDS.length];
  await db.put('kv', VALLEY_HOME_KEY, { day, visitor });
  return visitor;
}

/** The first visit on a local calendar day chooses the friend for this saved world. */
export function loadDailyVisitor(at) {
  const day = today(at);
  const result = pendingVisit.then(() => visit(day));
  // A temporary read failure must not prevent later visits from retrying.
  pendingVisit = result.catch(() => {});
  return result;
}
