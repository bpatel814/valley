// The puja at Ba and Dada's mandir as something Rayna learns. Since Dec 10 it is
// short, three things she does herself in order: light the diya, light the
// agarbatti from its flame, and circle the aarti while the Chalisa plays; then Ba
// and Dada take the aarti. The bell, the marigolds and the prasad are hers to touch
// whenever she likes and are never asked for (Balk, Dec 10: "just like a diya,
// agarbati ... and then like the bell and the flowers can be like an optional
// part"). The order is first shown, then asked ("what comes next?"), then from
// memory. Pure logic, no DOM, so it is tested.

import { cleanTrace } from './aarti-path.js';

export const PUJA_STEPS = Object.freeze(['diya', 'agarbatti', 'aarti']);

/** The steps in the room: the agarbatti joins once its painting is in. */
export function stepsFor(agarbatti = true) {
  return agarbatti ? PUJA_STEPS : PUJA_STEPS.filter((s) => s !== 'agarbatti');
}

// The Dec 9 puja had six steps and saved today's place as an index into them
// (`today.step`). Saves keep that number meaning the same, for a build rolled back
// to Dec 9, and say what she did by name in `today.did`.
export const DEC9_STEPS = Object.freeze(['bell', 'diya', 'flowers', 'aarti', 'namaste', 'prasad']);
function dec9Step(did, complete) {
  if (complete) return DEC9_STEPS.length;
  if (did.includes('agarbatti') || did.includes('aarti')) return DEC9_STEPS.indexOf('aarti');
  return did.includes('diya') ? DEC9_STEPS.indexOf('flowers') : 0;
}

/** What each rung of the ladder asks of her. helpAfter: ms of quiet before the
 * next thing glows; wrongBeforeHelp: out-of-order taps before it glows; circles:
 * rounds of the aarti (Neon, Dec 10: two at first so the Chalisa is not cut short,
 * three once she knows it; Balk: "U can do more arti circle"). */
export const PUJA_LEVELS = Object.freeze({
  1: Object.freeze({ cue: 'show', helpAfter: 0, wrongBeforeHelp: 0, circles: 2 }),
  2: Object.freeze({ cue: 'ask', helpAfter: 6000, wrongBeforeHelp: 1, circles: 3 }),
  3: Object.freeze({ cue: 'none', helpAfter: 10000, wrongBeforeHelp: 2, circles: 3 }),
});
export const TOP_LEVEL = 3;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 7;

/** A safe puja record from whatever is stored (or nothing). */
export function pujaRecord(value) {
  const v = value && typeof value === 'object' ? value : {};
  const level = Math.min(TOP_LEVEL, Math.max(1, Math.floor(Number(v.level)) || 1));
  const clean = Math.max(0, Math.floor(Number(v.clean)) || 0);
  const done = Math.max(0, Math.floor(Number(v.done)) || 0);
  const days = [...new Set((Array.isArray(v.days) ? v.days : []).filter((d) => typeof d === 'string' && DAY.test(d)))]
    .sort()
    .slice(-MAX_DAYS);
  const finds = Math.max(0, Math.floor(Number(v.kanha?.finds)) || 0);
  return { level, clean, done, days, today: todayRecord(v.today), kanha: { finds }, surprises: surpriseRecord(v.surprises) };
}

function todayRecord(value) {
  if (!value || typeof value !== 'object' || typeof value.day !== 'string' || !DAY.test(value.day)) return null;
  const complete = value.complete === true;
  let did;
  if (complete) did = [...PUJA_STEPS];
  else if (Array.isArray(value.did)) did = PUJA_STEPS.filter((s) => value.did.includes(s));
  // A save from the Dec 9 puja: its diya was lit from the flowers step on.
  else did = (Math.floor(Number(value.step)) || 0) > DEC9_STEPS.indexOf('diya') ? ['diya'] : [];
  const offered = (Array.isArray(value.offered) ? value.offered : []).filter((m) => m === 'ganpati' || m === 'hanuman');
  const bhog = [...new Set((Array.isArray(value.bhog) ? value.bhog : []).filter(m => m === 'ganpati' || m === 'hanuman'))];
  const extra = {};
  for (const id of new Set(offered)) {
    const n = Math.min(3, Math.floor(Number(value.flowers?.[id]) || 0));
    if (n > 1) extra[id] = n;
  }
  const shared = (Array.isArray(value.shared) ? value.shared : []).filter((p) => p === 'rayna' || p === 'dada' || p === 'ba');
  // A child's last circle is finished even if the music or family handoff is
  // interrupted. Only add fields for a visit with real progress, so old
  // checkpoints and old exports retain their shape.
  const rounds = !complete && did.includes('diya') && did.includes('agarbatti')
    ? Math.max(0, Math.min(3, Math.floor(Number(value.rounds)) || 0)) : 0;
  const trail = rounds ? cleanTrace(value.trail) : [];
  const helped = !complete && Array.isArray(value.helped) ? PUJA_STEPS.filter(s => value.helped.includes(s)) : [];
  return { day: value.day, step: dec9Step(did, complete), did, offered: [...new Set(offered)], shared: [...new Set(shared)], complete,
    ...(Object.keys(extra).length ? { flowers: extra } : {}), ...(bhog.length ? { bhog } : {}),
    ...(trail.length ? { trail } : {}), ...(rounds ? { rounds } : {}), ...(helped.length ? { helped } : {}) };
}

/** Progress to carry back into the room on the same day (or a fresh start). */
export function resumeFor(record, day) {
  const today = record.today;
  if (!today || today.day !== day) return { day, did: [], offered: [], shared: [], complete: false };
  return { day, did: [...today.did], offered: [...today.offered], shared: [...today.shared], complete: today.complete,
    ...(today.flowers ? { flowers: { ...today.flowers } } : {}), ...(today.bhog?.length ? { bhog: [...today.bhog] } : {}),
    ...(today.trail?.length ? { trail: cleanTrace(today.trail) } : {}), ...(today.rounds ? { rounds: today.rounds } : {}), ...(today.helped?.length ? { helped: [...today.helped] } : {}) };
}

/**
 * After a finished puja: one diya per day she finished one (the last seven days),
 * and the ladder. Two finished pujas move her from being shown to being asked;
 * two more where she needed help at most once move her to doing it from memory.
 */
export function finishPuja(record, day, helpedSteps, { offered = [], shared = [], flowers, bhog } = {}) {
  const r = pujaRecord(record);
  const helped = Math.max(0, Number(helpedSteps) || 0);
  const firstToday = !r.days.includes(day);
  const days = firstToday ? [...r.days, day].sort().slice(-MAX_DAYS) : r.days;
  let { level, clean } = r;
  const counts = level === 1 || helped <= 1;
  clean = counts ? clean + 1 : 0;
  let promoted = false;
  if (clean >= 2 && level < TOP_LEVEL) {
    level += 1;
    clean = 0;
    promoted = true;
  }
  const result = {
    level, clean, done: r.done + 1, days, kanha: r.kanha, surprises: r.surprises,
    today: todayRecord({ day, complete: true, offered, shared, flowers, bhog }),
  };
  return { record: result, firstToday, promoted, byHeart: r.level === TOP_LEVEL && helped === 0 };
}

/** Where her next marigold goes when she taps the flowers: whoever has fewer. */
export function nextMurti(counts = {}) {
  const g = counts.ganpati || 0,
    h = counts.hanuman || 0;
  return h < g ? 'hanuman' : 'ganpati';
}

/**
 * How many full loops a finger path has made, from how far its heading turns.
 * A loop in either direction counts; a straight scrub, a back-and-forth scratch
 * or a zigzag turns one way and then back, so it adds up to nothing. Points are
 * CSS pixels; tiny jitter under minStep is ignored. Four fifths of a turn is a
 * first loop: her circles need not close, and a small circle sampled by a finger loses
 * some of its turn at the ends (Dec 10: 0.86 missed child-sized circles of 18 px).
 */
export const LOOP_TURN = 0.8;
export function loopCount(points, minStep = 7) {
  const turns = Math.abs(headingTurn(points, minStep)) / (Math.PI * 2);
  // The first loop at four fifths of a turn; each one after it needs nine tenths of a turn more.
  return turns < LOOP_TURN ? 0 : 1 + Math.floor((turns - LOOP_TURN) / 0.9);
}

/** Touches of the thali that are not a circle (a tap, a push, a scribble, a held
 * finger) before Dada's hand helps hers round: each is shown, none counts against
 * her, and after this many each touch goes round with his help (Dec 10). */
export const AARTI_HELP_AFTER = 3;

export function headingTurn(points, minStep = 7) {
  const kept = [];
  for (const p of points || []) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const last = kept[kept.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= minStep) kept.push(p);
  }
  let turn = 0;
  let previous = null;
  for (let i = 1; i < kept.length; i++) {
    const heading = Math.atan2(kept[i].y - kept[i - 1].y, kept[i].x - kept[i - 1].x);
    if (previous !== null) {
      const delta = Math.atan2(Math.sin(heading - previous), Math.cos(heading - previous));
      // A sharp reversal (a scrub turning back on itself) is not part of a circle.
      if (Math.abs(delta) < 2.3) turn += delta;
    }
    previous = heading;
  }
  return turn;
}

/** One more time she found Kanha. */
export function foundKanha(record) {
  const r = pujaRecord(record);
  return { ...r, kanha: { finds: r.kanha.finds + 1 } };
}

// ---------------------------------------------------------------- surprises
// After a whole puja, one or two surprises drawn at random (js/world/mandir-surprises.js).
// Then the funnier ones from Dec 10 night (js/world/mandir-funny.js), and round two
// from Dec 11 (js/world/mandir-more.js).
export const SURPRISES = Object.freeze([
  'kanha_hide', 'petals', 'bell_echo', 'kanha_cow', 'mushak', 'ganpati_modak', 'hanuman_leap',
  'ishan_peek', 'mushak_achoo', 'vaanar', 'mor',
  'garba', 'haathi', 'chellar', 'chashma',
  'razai', 'dahaad', 'dhol',
]);
const RECENT = 8;

/** How many surprises a finished puja earns: one or two, 50/50 (Balk, Dec 11,
 * after first asking for two to be likelier: "Okay, if the project gives 1 or 2
 * surprises, 50-50 chance, that's fine."). */
export function earnSurprises(random = Math.random) {
  return random() < 0.5 ? 1 : 2;
}

/** Who each surprise is about, where two share a star: two in a row never share one
 * when another will do, so the pair after a puja is two different things. */
export const SURPRISE_STAR = Object.freeze({
  kanha_hide: 'kanha',
  kanha_cow: 'kanha',
  mor: 'kanha',
  mushak: 'mushak',
  mushak_achoo: 'mushak',
  ishan_peek: 'ishan',
  chashma: 'ishan',
});
const starOf = (id) => SURPRISE_STAR[id] || id;

/** Repeated taps on one thing in a surprise (Balk, Dec 11: "make them not as spammy
 * also, like the Hanuman flying around where she just keeps tapping and it just keeps
 * doing a flip"): a tap earns the next answer in turn, never two closer than `gap` ms,
 * and after the last one a tap earns nothing. take(now) gives the answer's index, or
 * -1 when this tap earns nothing. */
export function tapAnswers(count, gap = 0) {
  let given = 0;
  let at = -Infinity;
  return {
    take(now) {
      if (given >= count || now - at < gap) return -1;
      at = now;
      return given++;
    },
    get given() {
      return given;
    },
    get spent() {
      return given >= count;
    },
  };
}

/** Three moments in Hanuman’s flight. He returns to his seat after the third. */
export const HANUMAN_TRICKS = Object.freeze(['rise', 'swoop', 'jai']);

/** How many of the latest surprises sit out (Balk, Dec 10: "the last like 2 to 3
 * surprises won't repeat. Because it repeats even after skipping one"). */
export const SURPRISE_REST = 3;

/** The next surprise: never one of the last three again (fewer only when there are
 * too few to choose from: two are always left to pick between); among the rest,
 * unseen ones are likelier, then the ones seen longest ago. */
export function pickSurprise(available, recent = [], random = Math.random) {
  const list = [...available];
  if (!list.length) return null;
  const rest = Math.min(SURPRISE_REST, Math.max(1, list.length - 2));
  const resting = new Set(recent.slice(-rest));
  let pool = list.length > 1 ? list.filter((id) => !resting.has(id)) : list;
  // Not the same star as the one just before, when another will do.
  const last = recent[recent.length - 1];
  const fresh = last ? pool.filter((id) => starOf(id) !== starOf(last)) : pool;
  if (fresh.length) pool = fresh;
  const weights = pool.map((id) => {
    const at = recent.lastIndexOf(id);
    return at < 0 ? 4 : 1 + (recent.length - 1 - at) * 0.5;
  });
  let roll = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll < 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/** A clean surprises record from whatever is stored. */
export function surpriseRecord(value) {
  const v = value && typeof value === 'object' ? value : {};
  const left = Math.min(2, Math.max(0, Math.floor(Number(v.left)) || 0));
  const recent = (Array.isArray(v.recent) ? v.recent : []).filter((id) => SURPRISES.includes(id)).slice(-RECENT);
  return { left, recent };
}

export function earn(record, n) {
  const r = surpriseRecord(record);
  return { ...r, left: Math.min(2, Math.max(0, n)) };
}

export function spend(record, id) {
  const r = surpriseRecord(record);
  return { left: Math.max(0, r.left - 1), recent: [...r.recent, id].slice(-RECENT) };
}
