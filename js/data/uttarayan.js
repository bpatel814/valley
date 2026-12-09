// Uttarayan on Dada's roof: the rules, kept apart from the screen so they can be tested.
//
// Flying is steering: her finger holds the string and the kite follows it.
// Cutting is timing: when the strings cross, Dada counts and she pulls on "Pull!".
// A tap too early only restarts the count, so tapping fast never wins.
// What she works toward: Dada's kite line along the roof wall, filling toward
// Uttarayan day (January 14), and kites that get quicker as she gets better.

export const ROOF_KEY = 'uttarayan:roof:v1';
export const LINE_GOAL = 14;   // pegs on Dada's line; Uttarayan is January 14
export const LINE_MAX = 60;

// Painted patangs by their colour word. The screen uses these when the art is present
// and the old pastel kite (hue-shifted) until then.
export const COLORS = Object.freeze(['red', 'yellow', 'green', 'blue', 'pink', 'orange']);
// The old kite, hue-rotated, for each colour while the painted patangs are on their way.
export const FALLBACK_HUE = Object.freeze({ red: 0, yellow: 50, green: 120, blue: 200, pink: 300, orange: 25 });

// count: 'aloud' = Dada says one, two, three, pull; 'watch' = Dada says only "ready",
// and she watches the ring close and shine at a moment she cannot predict.
// window: ms after "Pull!" in which a press cuts. reach: how close the kites must
// come, as a share of the screen's shorter side. homeAfter: ms before a neighbour's
// kite comes to hers by itself, so a child who never steers still gets to pull.
export const LEVELS = Object.freeze([
  null,
  Object.freeze({ kites: 2, window: 1600, count: 'aloud', beat: 750, speed: 7, homeAfter: 5000, reach: .13, rivals: 1, turns: 2 }),
  Object.freeze({ kites: 3, window: 1150, count: 'aloud', beat: 650, speed: 10, homeAfter: 9000, reach: .11, rivals: 1, turns: 3 }),
  Object.freeze({ kites: 3, window: 900, count: 'watch', beat: 0, speed: 13, homeAfter: 13000, reach: .10, rivals: 1, turns: 3 }),
  Object.freeze({ kites: 3, window: 800, count: 'watch', beat: 0, speed: 15, homeAfter: 16000, reach: .09, rivals: 2, named: true, turns: 3 }),
  Object.freeze({ kites: 4, window: 650, count: 'watch', beat: 0, speed: 18, homeAfter: 20000, reach: .085, rivals: 2, named: true, turns: 3 }),
]);
export const TOP_LEVEL_UNPAINTED = 3;   // naming colours needs kites a child can name
export const LEVEL_UP_AFTER = 3;        // clean cuts in a row
export const LEVEL_DOWN_AFTER = 3;      // kites in a row that Dada had to pull

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const int = (n, lo, hi, d) => Number.isInteger(n) && n >= lo && n <= hi ? n : d;

export function freshRoof() {
  return { v: 1, level: 1, clean: 0, helped: 0, line: [], days: [] };
}

/** Validate anything read from storage or a backup. Unknown fields are dropped. */
export function cleanRoof(raw) {
  const out = freshRoof();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  out.level = int(raw.level, 1, LEVELS.length - 1, 1);
  out.clean = int(raw.clean, 0, 99, 0);
  out.helped = int(raw.helped, 0, 99, 0);
  if (Array.isArray(raw.line)) out.line = raw.line
    .filter(k => k && COLORS.includes(k.c) && DAY.test(k.day))
    .map(k => ({ c: k.c, day: k.day, ...(k.self === true ? { self: true } : {}) }))
    .slice(-LINE_MAX);
  if (Array.isArray(raw.days)) out.days = [...new Set(raw.days.filter(d => typeof d === 'string' && DAY.test(d)))].slice(-62);
  return out;
}

export function levelFor(roof, painted) {
  return Math.min(roof.level, painted ? LEVELS.length - 1 : TOP_LEVEL_UNPAINTED);
}

/**
 * One kite settled. how: 'clean' (she cut it herself, at most one early tap, no miss),
 * 'self' (she cut it herself after trying again), 'dada' (Dada pulled for her).
 * Returns { roof, change: 1 | -1 | 0 }.
 */
export function settleKite(roof, { color, day, how, caught }, painted) {
  const next = cleanRoof(roof);
  if (COLORS.includes(color) && DAY.test(day)) {
    next.line.push({ c: color, day, ...(caught ? { self: true } : {}) });
    next.line = next.line.slice(-LINE_MAX);
  }
  let change = 0;
  if (how === 'clean') { next.clean += 1; next.helped = 0; }
  else if (how === 'dada') { next.helped += 1; next.clean = 0; }
  else { next.clean = 0; next.helped = 0; }
  const top = painted ? LEVELS.length - 1 : TOP_LEVEL_UNPAINTED;
  if (next.clean >= LEVEL_UP_AFTER && next.level < top) { next.level += 1; next.clean = 0; change = 1; }
  else if (next.helped >= LEVEL_DOWN_AFTER && next.level > 1) { next.level -= 1; next.helped = 0; change = -1; }
  return { roof: next, change };
}

export function markDay(roof, day) {
  const next = cleanRoof(roof);
  if (DAY.test(day) && !next.days.includes(day)) next.days = [...next.days, day].slice(-62);
  return next;
}

/** Kites on the line from one day. */
export const keptOn = (roof, day) => roof.line.filter(k => k.day === day).length;

/**
 * Judge one press during a pech. now and pullAt are ms on the same clock; pullAt is
 * null while Dada is still counting. Returns 'early', 'cut' or 'late'.
 */
export function judgePull(now, pullAt, window, grace = 140) {
  if (pullAt == null || now < pullAt - grace) return 'early';
  return now <= pullAt + window ? 'cut' : 'late';
}

/**
 * Winding the firki: add the angle swept by one finger move around the firki's centre.
 * Moves too near the centre (a tap on it) or too far away (a scribble elsewhere) do not
 * count; back-and-forth scrubbing cancels itself out. Returns radians, signed.
 */
export function sweep(center, from, to, { near = 18, far = 340 } = {}) {
  const r1 = Math.hypot(from[0] - center[0], from[1] - center[1]);
  const r2 = Math.hypot(to[0] - center[0], to[1] - center[1]);
  if (Math.min(r1, r2) < near || Math.max(r1, r2) > far) return 0;
  let d = Math.atan2(to[1] - center[1], to[0] - center[0]) - Math.atan2(from[1] - center[1], from[0] - center[0]);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return Math.abs(d) > 1.2 ? 0 : d;  // a jump across the middle is not a circle
}

/** Who stands on the roof today. Everyone on the 14th; otherwise two, changing daily. */
export function roofCast(date) {
  if (date.getMonth() === 0 && (date.getDate() === 14 || date.getDate() === 15)) return ['mama', 'daddy', 'hiralba', 'ba', 'veer', 'ishan'];
  const pairs = [['mama', 'veer'], ['daddy', 'hiralba'], ['mama', 'ba'], ['daddy', 'veer'], ['hiralba', 'mama'], ['ba', 'daddy'], ['veer', 'hiralba']];
  return pairs[date.getDate() % pairs.length];
}

/** Three colours to choose from today, a different three each day. */
export function todaysChoices(date) {
  const start = (date.getDate() * 2) % COLORS.length;
  return [0, 1, 2].map(i => COLORS[(start + i * 2 + (i === 2 ? 1 : 0)) % COLORS.length]);
}

/** A neighbour's kite colour, never the one she is flying, varied through a visit. */
export function rivalColor(mine, n) {
  const others = COLORS.filter(c => c !== mine);
  return others[(n * 3 + 1) % others.length];
}

export const bigDay = date => date.getMonth() === 0 && date.getDate() === 14;
