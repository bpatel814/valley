// Doctor Rayna's clinic: who comes, what is wrong with them, what helps, and how
// the check-up asks more of her as she gets better. Pure data and pure functions;
// the screen is js/world/screens/doctor.js.
//
// What she learns here:
//  - what helps what: sneezes get a tissue, shivers get a blanket, an owie gets a
//    bandage (a bump gets ice once the ice pack is in her clinic). The patient shows
//    it and says it; she chooses.
//  - a check-up has an order: listen to the heart, take the temperature, then help.
//    Shown at first, then only said, then she does it from memory.
//  - a heartbeat she taps along to: each patient has their own heart speed.
//  - holding the thermometer still until it beeps.
//  - a line of four friends to see through, hearts toward a new friend or tool.

export const DOCTOR_KEY = 'doctor:v2';

/** Art that has been painted and checked. A pose or tool listed with `needsArt`
 *  only appears once its file name is here (and the file is in the repo). */
export const ART_READY = new Set([
  'bear-sneezy', 'bear-chilly', 'bear-scrape', 'kitty-sneezy', 'kitty-chilly', 'chellar-sneezy', 'chellar-chilly',
  'pip-scrape', 'caterpillar-sneezy', 'card-pip', 'card-caterpillar', 'icepack', 'earlight',
  // Mama (Balk: "mama yes", Dec 9), in the lighthearted repaint he asked for.
  'mama-chilly', 'mama-cut', 'mama-well', 'card-mama',
]);

export const TOOLS = {
  stethoscope: { label: 'Listen to the heart', sound: 'doctor_heartbeat', check: 'heart' },
  thermometer: { label: 'Take the temperature', sound: 'ding', check: 'temp' },
  earlight: { label: 'Look in the ears', sound: 'twinkle', check: 'ears', needsArt: true },
  bandage: { label: 'A heart bandage', sound: 'doctor_plaster', care: true },
  icepack: { label: 'An ice pack', sound: 'snow', care: true, needsArt: true },
  tissue: { label: 'A tissue', sound: 'whoosh', care: true },
  blanket: { label: 'A warm blanket and a cuddle', sound: 'kiss', care: true },
};

/** What can be wrong, what she sees or hears, and what helps. */
export const PROBLEMS = {
  sneezy: { show: 'sneeze', tool: 'tissue', rule: 'doctor_rule_tissue' },
  chilly: { show: 'shiver', tool: 'blanket', rule: 'doctor_rule_blanket', reading: 'doctor_temp_cold' },
  scrape: { show: 'spot', tool: 'bandage', rule: 'doctor_rule_bandage' },
  bump: { show: 'spot', tool: 'bandage', rule: 'doctor_rule_bandage', ice: true },
};

// Heart speeds are the time between beats in ms. Small friends have fast hearts and
// big ones slow, which is true, and gives her fast and slow to tap along to. Kept
// between 460 and 860 ms, where children her age keep a beat best.
// `chest`, `arm` (where the thermometer tucks in), `spot` are [left %, top %] in the patient's picture.
// `face` is where the face is in the poorly picture and how far to zoom, for the round waiting-line portraits.
export const PATIENTS = [
  {
    id: 'bear', name: 'Bear', sound: 'boing', beat: 720, chest: [50, 63], arm: [80, 50], ear: [84, 26], face: [51, 36, 1.5],
    problems: {
      chilly: { line: 'doctor_bear_chilly', pose: 'bear-chilly', fallback: 'bear-poorly' },
      sneezy: { line: 'doctor_bear_sneezy', pose: 'bear-sneezy', fallback: 'bear-poorly' },
      scrape: { line: 'doctor_bear_scrape', pose: 'bear-scrape', needsArt: true, spot: [76, 73] },
    },
  },
  {
    id: 'kitty', name: 'Unicorn Kitty', sound: 'twinkle', beat: 520, chest: [50, 62], arm: [70, 56], ear: [74, 26], face: [45, 38, 1.5],
    problems: {
      bump: { line: 'doctor_kitty', pose: 'kitty-poorly', spot: [37, 16] },
      sneezy: { line: 'doctor_kitty_sneezy', pose: 'kitty-sneezy', needsArt: true },
      chilly: { line: 'doctor_kitty_chilly', pose: 'kitty-chilly', needsArt: true },
    },
  },
  {
    id: 'chellar', name: 'Chellar', sound: 'purr', beat: 560, chest: [48, 62], arm: [66, 52], ear: [72, 20], face: [54, 31, 1.6],
    problems: {
      scrape: { line: 'doctor_chellar', pose: 'chellar-poorly', spot: [70, 51] },
      sneezy: { line: 'doctor_chellar_sneezy', pose: 'chellar-sneezy', needsArt: true },
      chilly: { line: 'doctor_chellar_chilly', pose: 'chellar-chilly', needsArt: true },
    },
  },
  {
    id: 'daddy', name: 'Daddy', family: true, sound: 'giggle', beat: 660, chest: [54, 46], arm: [72, 44], ear: [68, 22], face: [47, 18, 1.7],
    problems: { sneezy: { line: 'doctor_daddy', pose: 'daddy-poorly' } },
  },
  {
    id: 'dada', name: 'Dada', family: true, sound: 'cheer', beat: 800, chest: [52, 42], arm: [74, 42], ear: [70, 20], face: [50, 17, 1.8],
    problems: { bump: { line: 'doctor_dada', pose: 'dada-poorly', spot: [43, 12] } },
  },
  // Friends who come to the clinic as she earns hearts (GOALS below).
  {
    id: 'pip', name: 'Pip', joins: true, sound: 'twinkle', beat: 460, chest: [50, 58], arm: [74, 56], ear: [66, 36], face: [50, 40, 1.5],
    well: 'characters/pip_happy',
    problems: {
      chilly: { line: 'doctor_pip_chilly', pose: 'characters/pip_sleepy' },
      scrape: { line: 'doctor_pip_scrape', pose: 'pip-scrape', needsArt: true, spot: [85, 75] },
    },
  },
  {
    id: 'caterpillar', name: 'the caterpillar', joins: true, sound: 'nibble', beat: 860, chest: [57, 66], arm: [74, 58], ear: [66, 36], face: [45, 40, 1.5],
    well: 'characters/caterpillar_happy',
    problems: {
      chilly: { line: 'doctor_caterpillar_chilly', pose: 'characters/caterpillar_sleepy' },
      sneezy: { line: 'doctor_caterpillar_sneezy', pose: 'caterpillar-sneezy', needsArt: true },
    },
  },
  {
    id: 'mama', name: 'Mama', joins: true, family: true, sound: 'chime', beat: 640, chest: [50, 44], arm: [72, 44], ear: [62, 19], face: [50, 21, 1.8],
    problems: {
      chilly: { line: 'doctor_mama_chilly', pose: 'mama-chilly', needsArt: true },
      scrape: { line: 'doctor_mama_scrape', pose: 'mama-cut', needsArt: true, spot: [80, 35] },
    },
  },
];
export const BY_ID = Object.fromEntries(PATIENTS.map((p) => [p.id, p]));
const BASE = PATIENTS.filter((p) => !p.joins).map((p) => p.id);

/** Things she earns over days, in order. Hearts carry over from one to the next. */
// Mama first: her favourite person, after one good waiting room, so the first thing she
// learns about hearts is that they bring something she loves.
export const GOALS = [
  { id: 'mama', kind: 'friend', cost: 4, line: 'doctor_comes_mama', art: 'mama-well', needsArt: true, poses: ['mama-chilly', 'mama-cut'] },
  { id: 'pip', kind: 'friend', cost: 6, line: 'doctor_comes_pip', art: 'characters/pip_happy' },
  { id: 'caterpillar', kind: 'friend', cost: 6, line: 'doctor_comes_caterpillar', art: 'characters/caterpillar_happy' },
  { id: 'icepack', kind: 'tool', cost: 8, line: 'doctor_comes_icepack', art: 'icepack', needsArt: true },
  { id: 'earlight', kind: 'tool', cost: 10, line: 'doctor_comes_earlight', art: 'earlight', needsArt: true },
];

export const DOCTOR_LINES = {
  // Patients and what is wrong. The first five are the original clips.
  doctor_bear: 'Bear\'s tummy is rumbling.',
  doctor_kitty: 'Unicorn Kitty bumped her horn.',
  doctor_chellar: 'A leaf on Chellar\'s paw!',
  doctor_daddy: 'Achoo! Daddy has the sneezes.',
  doctor_dada: 'Dada bumped his head.',
  doctor_bear_chilly: 'Brrr! Bear is cold.',
  doctor_bear_sneezy: 'Achoo! Bear has the sneezes.',
  doctor_bear_scrape: 'Oopsie! Bear scraped his knee.',
  doctor_kitty_sneezy: 'Achoo! Unicorn Kitty has the sneezes.',
  doctor_kitty_chilly: 'Brrr! Unicorn Kitty is cold.',
  doctor_chellar_sneezy: 'Achoo! Chellar has the sneezes.',
  doctor_chellar_chilly: 'Let\'s warm up those chilly paws!',
  doctor_pip_chilly: 'Brrr! Pip is cold.',
  doctor_pip_scrape: 'Oopsie! Pip bonked her wing.',
  doctor_caterpillar_chilly: 'Brrr! The caterpillar is cold.',
  doctor_caterpillar_sneezy: 'Achoo! The caterpillar has the sneezes.',
  doctor_mama_chilly: 'Brrr! I\'m so cold!',
  doctor_mama_scrape: 'Ouch! I hurt my finger!',
  doctor_achoo: 'Achoo!',
  // The check-up, in order.
  doctor_first_heart: 'Let\'s listen to the heartbeat first.',
  doctor_next_temp: 'Let\'s check the temperature.',
  doctor_next_ears: 'Now, look in the ears.',
  doctor_next_help: 'Now, what will help?',
  doctor_what_first: 'What do we do first?',
  doctor_what_next: 'What comes next?',
  doctor_tap_heart: 'Tap along with the heartbeat!',
  doctor_heart_fast: 'A fast little heart!',
  doctor_heart_slow: 'A big, slow heart!',
  doctor_heart_steady: 'A strong, steady heart!',
  doctor_keep_holding: 'Keep your finger on it!',
  doctor_temp_ok: 'Just right!',
  doctor_temp_cold: 'A little bit cold!',
  doctor_ears_ok: 'All clear!',
  // Choosing what helps.
  doctor_not_that: 'Try another one.',
  doctor_rule_tissue: 'A tissue helps sneezes!',
  doctor_rule_blanket: 'A blanket keeps you warm!',
  doctor_rule_bandage: 'A bandage helps an owie!',
  doctor_rule_icepack: 'Ice helps a bump!',
  doctor_thanks: 'I made you a picture, Doctor!',
  // The end of a visit and what she is working toward.
  doctor_all_better: 'Everyone\'s all better!',
  doctor_more_friends: 'More friends are waiting!',
  doctor_goal_friend: 'Shall we help another friend?',
  doctor_goal_tool: 'What else do we need?',
  doctor_comes_pip: 'Pip is coming to your clinic!',
  doctor_comes_caterpillar: 'The caterpillar is coming to your clinic!',
  doctor_comes_icepack: 'An ice pack for your clinic!',
  doctor_comes_earlight: 'An ear light for your clinic!',
  doctor_comes_mama: 'Here I come, Doctor!',
  // Kept for older builds' clips; not spoken by this clinic any more.
  doctor_tools: 'Which tool will help?',
  doctor_hold: 'Hold it here.',
  doctor_cold: 'Brrr! How about a blanket?',
  doctor_listen: 'Hear the heartbeat?',
  doctor_sniffle: 'Sniff! A tissue?',
  doctor_warm: 'Feeling warm?',
};

export const STEP_TOOL = { heart: 'stethoscope', temp: 'thermometer', ears: 'earlight' };
export const STEP_PROMPT = { heart: 'doctor_first_heart', temp: 'doctor_next_temp', ears: 'doctor_next_ears', help: 'doctor_next_help' };

const artReady = (item) => !item?.needsArt || ART_READY.has(item.pose || item.art || item.id);

/** Is this friend able to come today (art painted, and approved for a person)? */
export function patientReady(p) {
  if (!p) return false;
  return Object.values(p.problems).some(artReady);
}
export function problemsFor(p) {
  return Object.entries(p.problems).filter(([, v]) => artReady(v)).map(([k]) => k);
}
/** The picture for a patient with a problem: its own pose once painted, else the stand-in. */
export function poseFor(p, problem) {
  const v = p.problems[problem];
  if (!v) return null;
  return v.needsArt || ART_READY.has(v.pose) || !v.fallback ? v.pose : v.fallback;
}
export const wellFor = (p) => p.well || p.id + '-well';
export const hasCard = (p) => !p.joins || ART_READY.has('card-' + p.id);
export function artPath(id) {
  return 'assets/art/final/' + (id.includes('/') ? id : 'doctor/' + id) + '.webp';
}

/** What helps this problem in her clinic as it is now. */
export function careFor(problem, unlocked = []) {
  const pr = PROBLEMS[problem];
  if (!pr) return null;
  return pr.ice && unlocked.includes('icepack') ? 'icepack' : pr.tool;
}
export function ruleFor(problem, unlocked = []) {
  return careFor(problem, unlocked) === 'icepack' ? 'doctor_rule_icepack' : PROBLEMS[problem]?.rule;
}
export function toolsFor(unlocked = []) {
  return Object.keys(TOOLS).filter((id) => !TOOLS[id].needsArt || (unlocked.includes(id) && ART_READY.has(id)));
}
export function stepsFor(unlocked = []) {
  return unlocked.includes('earlight') && ART_READY.has('earlight') ? ['heart', 'temp', 'ears', 'help'] : ['heart', 'temp', 'help'];
}
export function tempoOf(p) {
  return p.beat <= 560 ? 'fast' : p.beat >= 760 ? 'slow' : 'steady';
}
export const HEART_LINE = { fast: 'doctor_heart_fast', slow: 'doctor_heart_slow', steady: 'doctor_heart_steady' };

// ------------------------------------------------------------------ the heartbeat

/** How many beats to tap, how close to the beat a tap must land (a fraction of the
 *  gap between beats), and how soon after her last tap the next may count (so a
 *  drum roll of taps does not fill the hearts). */
export function beatPlan(level = 0) {
  const l = Math.max(0, Math.min(2, level | 0));
  return { count: [3, 4, 5][l], window: [0.42, 0.32, 0.25][l], gap: [0.3, 0.5, 0.55][l], helpAfter: 4, autoAfter: [12, 14, 16][l] };
}
/**
 * Which beat a tap at time t counts for, or -1. `beats` are the times the beats
 * sounded; `next` is when the coming beat will sound. A beat counts once.
 */
export function judgeBeatTap({ t, beats, next, ioi, plan, credited, lastTap = -Infinity }) {
  if (t - lastTap < plan.gap * ioi) return -1;
  const lastIndex = beats.length - 1;
  const last = lastIndex >= 0 ? beats[lastIndex] : -Infinity;
  const toLast = Math.abs(t - last),
    toNext = Math.abs(next - t);
  const [index, err] = toLast <= toNext ? [lastIndex, toLast] : [lastIndex + 1, toNext];
  if (index < 0 || err > plan.window * ioi || credited.has(index)) return -1;
  return index;
}

// ------------------------------------------------------------------ the thermometer

export function holdPlan(level = 0) {
  const l = Math.max(0, Math.min(2, level | 0));
  return { ms: [1200, 1800, 2400][l], tap: 0.16 };
}

// ------------------------------------------------------------------ her progress

const LADDER = { level: 0, run: 0 };
export function freshDoctor() {
  return {
    v: 1, hearts: 0, unlocked: [], order: { ...LADDER }, beat: { ...LADDER }, hold: { ...LADDER },
    seen: [], known: {}, log: [], visits: 0, patients: 0, visit: null,
  };
}
const int = (n, lo, hi, d = lo) => (Number.isInteger(n) && n >= lo && n <= hi ? n : d);
const ladder = (l) => ({ level: int(l?.level, 0, 2), run: int(l?.run, 0, 9) });
function cleanVisit(v) {
  if (!v || !Array.isArray(v.line)) return null;
  const line = v.line
    .filter((e) => BY_ID[e?.id] && BY_ID[e.id].problems[e.problem])
    .slice(0, 6)
    .map((e) => ({ id: e.id, problem: e.problem }));
  if (!line.length) return null;
  const done = int(v.done, 0, line.length);
  const hearts = (Array.isArray(v.hearts) ? v.hearts : []).slice(0, done).map(Boolean);
  while (hearts.length < done) hearts.push(false);
  const step = ['heart', 'temp', 'ears', 'help'].includes(v.step) ? v.step : 'heart';
  return { line, done, hearts, step, counted: v.counted === true };
}
/** Read a saved clinic back, keeping only what this build understands. */
export function cleanDoctor(raw) {
  const s = freshDoctor();
  if (!raw || typeof raw !== 'object') return s;
  s.hearts = int(raw.hearts, 0, 999);
  s.unlocked = GOALS.map((g) => g.id).filter((id) => Array.isArray(raw.unlocked) && raw.unlocked.includes(id));
  s.order = ladder(raw.order);
  s.beat = ladder(raw.beat);
  s.hold = ladder(raw.hold);
  s.seen = Object.keys(PROBLEMS).filter((p) => Array.isArray(raw.seen) && raw.seen.includes(p));
  for (const p of Object.keys(PROBLEMS)) if (raw.known && Number.isInteger(raw.known[p]) && raw.known[p] > 0) s.known[p] = Math.min(raw.known[p], 9999);
  s.log = (Array.isArray(raw.log) ? raw.log : [])
    .filter((r) => BY_ID[r?.id] && PROBLEMS[r.problem])
    .slice(-12)
    .map((r) => ({ id: r.id, problem: r.problem, first: !!r.first, helped: !!r.helped, order: !!r.order, beat: r.beat === 'auto' ? 'auto' : 'self', at: Number.isFinite(r.at) ? r.at : 0 }));
  s.visits = int(raw.visits, 0, 99999);
  s.patients = int(raw.patients, 0, 999999);
  s.visit = cleanVisit(raw.visit);
  return s;
}

/** Two clean in a row move up one; one real struggle moves down one at once. */
export function stepLadder(l, clean, struggled) {
  const out = { ...l };
  if (struggled) return { level: Math.max(0, out.level - 1), run: 0 };
  if (!clean) return { ...out, run: 0 };
  out.run += 1;
  if (out.run >= 2 && out.level < 2) return { level: out.level + 1, run: 0 };
  return out;
}

/** The next thing she is saving hearts for, if any can come yet. */
export function nextGoal(state) {
  return GOALS.find((g) => !state.unlocked.includes(g.id) && (!g.needsArt || ART_READY.has(g.art)) && (g.poses || []).every((p) => ART_READY.has(p))) || null;
}
/** Add the hearts from a visit. Returns the new state and the goal that just arrived, if one did. */
export function addHearts(state, n) {
  const s = { ...state, unlocked: [...state.unlocked], hearts: state.hearts + Math.max(0, n | 0) };
  const goal = nextGoal(s);
  if (goal && s.hearts >= goal.cost) {
    s.hearts -= goal.cost;
    s.unlocked.push(goal.id);
    return { state: s, arrived: goal };
  }
  return { state: s, arrived: null };
}

/**
 * Who waits today, and what is wrong with each. Friends seen longest ago come
 * first; each friend's problem rotates through the ones that can be shown, and
 * a new arrival (a friend she just earned) is always in the next line.
 */
export function planLine(state, history = [], size = 4) {
  const ids = [...BASE, ...state.unlocked.filter((id) => BY_ID[id])].filter((id) => patientReady(BY_ID[id]));
  const lastSeen = new Map();
  history.forEach((row, i) => lastSeen.set(row.key, i - 100000));
  state.log.forEach((row, i) => lastSeen.set(row.id, i));
  const fresh = state.unlocked.filter((id) => ids.includes(id) && !state.log.some((r) => r.id === id));
  const order = [...ids].sort((a, b) => {
    const fa = fresh.includes(a) ? 0 : 1,
      fb = fresh.includes(b) ? 0 : 1;
    if (fa !== fb) return fa - fb;
    return (lastSeen.get(a) ?? -1e9) - (lastSeen.get(b) ?? -1e9) || ids.indexOf(a) - ids.indexOf(b);
  });
  const line = [];
  for (const id of order.slice(0, size)) {
    const choices = problemsFor(BY_ID[id]);
    const used = state.log.filter((r) => r.id === id).map((r) => r.problem);
    // The problem this friend had least recently (never had = first).
    const pick = [...choices].sort((a, b) => used.lastIndexOf(a) - used.lastIndexOf(b))[0];
    line.push({ id, problem: pick });
  }
  return line;
}

/** Older saves: the thank-you wall is the doctor keepsakes in her journey. */
export function doctorHistory(journey) {
  return (Array.isArray(journey?.keepsakes) ? journey.keepsakes : []).flatMap((row) => {
    if (row?.kind !== 'doctor' || typeof row.key !== 'string') return [];
    const [id, tool] = row.key.split('~');
    return BY_ID[id] ? [{ ...row, key: id, tool: Object.hasOwn(TOOLS, tool) ? tool : null }] : [];
  });
}
export function patientsFor(history) {
  // The five who were always here, longest-waiting first.
  const lastSeen = new Map(history.map((row, i) => [row.key, i]));
  return PATIENTS.filter((p) => !p.joins).sort((a, b) => (lastSeen.get(a.id) ?? -1) - (lastSeen.get(b.id) ?? -1));
}

// ------------------------------------------------------------------ for her grown-ups

const LEVEL_WORDS = {
  order: ['shown each step', 'told each step', 'remembers the order'],
  beat: ['3 beats, a wide beat', '4 beats, a closer beat', '5 beats, right on the beat'],
  hold: ['1 second', 'nearly 2 seconds', '2.5 seconds'],
};
const PROBLEM_WORDS = { sneezy: 'sneezes → tissue', chilly: 'cold → blanket', scrape: 'scrape → bandage', bump: 'bump → bandage or ice' };
/** Plain lines for Grown-ups, Progress. */
export function doctorProgressWords(raw) {
  const s = cleanDoctor(raw);
  if (!s.patients) return [];
  const goal = nextGoal(s);
  const lines = [
    'Doctor Rayna: ' + s.patients + (s.patients === 1 ? ' patient' : ' patients') + ', ' + s.visits + (s.visits === 1 ? ' full waiting room.' : ' full waiting rooms.') +
      ' Check-up order: ' + LEVEL_WORDS.order[s.order.level] + '. Heartbeat: ' + LEVEL_WORDS.beat[s.beat.level] + '. Thermometer hold: ' + LEVEL_WORDS.hold[s.hold.level] + '.',
  ];
  const known = Object.keys(PROBLEMS).filter((p) => s.known[p]);
  if (known.length) lines.push('Chose the right help herself: ' + known.map((p) => PROBLEM_WORDS[p] + ' (' + s.known[p] + ')').join(', ') + '.');
  const helped = s.log.slice(-5).map((r) => BY_ID[r.id].name + (r.first ? ' right first time' : r.helped ? ' needed the glow' : ' fixed it'));
  if (helped.length) lines.push('Last patients: ' + helped.join('; ') + '.');
  lines.push(
    (goal ? 'Saving hearts for ' + (goal.kind === 'friend' ? BY_ID[goal.id].name : 'the ' + (goal.id === 'icepack' ? 'ice pack' : 'ear light')) + ': ' + Math.min(s.hearts, goal.cost) + ' of ' + goal.cost + '. ' : '') +
      (s.unlocked.length ? 'Earned so far: ' + s.unlocked.map((id) => (BY_ID[id] ? BY_ID[id].name : id === 'icepack' ? 'ice pack' : 'ear light')).join(', ') + '.' : ''),
  );
  return lines.filter(Boolean);
}
