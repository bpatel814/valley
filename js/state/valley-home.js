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
  const sameDay = previous !== -1 && saved.day === day;
  const winterYear = value => {
    if (!/^\d{4}-(12-\d{2}|01-01)$/.test(value || '')) return null;
    return Number(value.slice(0, 4)) - Number(value.endsWith('-01-01'));
  };
  const season = winterYear(day);
  const visited = Array.isArray(saved?.winterDays) ? saved.winterDays : [];
  const winterDays = season == null ? visited : [...new Set([...visited, saved?.day, day]
    .filter(value => typeof value === 'string' && winterYear(value) === season))].sort().slice(-32);
  if (sameDay && (season == null || visited.includes(day))) return { ...saved, winterDays };

  // Advance by one visit, even when several calendar days passed between games.
  const visitor = sameDay ? saved.visitor : VISITOR_IDS[(previous + 1) % VISITOR_IDS.length];
  const row = {day, visitor, winterDays};
  await db.put('kv', VALLEY_HOME_KEY, row);
  return row;
}

/** The first visit on a local calendar day chooses the friend for this saved world. */
export function loadMapVisit(at) {
  const day = today(at);
  const result = pendingVisit.then(() => visit(day));
  // A temporary read failure must not prevent later visits from retrying.
  pendingVisit = result.catch(() => {});
  return result;
}

export function loadDailyVisitor(at) {
  return loadMapVisit(at).then(row => row.visitor);
}
