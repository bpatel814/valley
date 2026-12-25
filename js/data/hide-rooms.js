// Coordinates refer to each painting framed at a 3:2 aspect ratio. Leave painted
// landmarks in place. Some outdoor rooms get a toy placed on empty foreground.
const spot = (id, label, x, y, w, h, prop = '') => ({ id, label, x, y, w, h, prop });
// Each tap area covers the whole painted object (Dec 9: the edge of the armchair and
// the ends of the rug answered nothing).
const hearth = [
  spot('curtain', 'the curtain', 32, 28, 14, 48),
  spot('seat', 'the window cushion', 13, 47, 22, 17),
  spot('books', 'the bookshelf', 56, 18, 18, 28),
  spot('chair', 'the armchair', 57, 48, 26, 32),
  spot('rug', 'the braided rug', 50, 72, 74, 14),
];
const meadow = [
  spot('tree', 'the little tree', 13, 47, 16, 28),
  spot('bridge', 'the stone bridge', 51, 58, 18, 12),
  spot('apples', 'the apple branches', 85, 24, 20, 19),
  spot('orchard', 'the orchard', 77, 46, 20, 23),
];
const beach = [
  spot('hut', 'the little beach hut', 16, 22, 16, 19),
  spot('dock', 'the wooden pier', 25, 37, 23, 10),
  spot('island', 'the little island', 83, 27, 20, 13),
  spot('castle', 'the sandcastle', 72, 65, 21, 23, 'picnic-castle'),
  spot('pail', 'the sand pail', 38, 70, 13, 18, 'picnic-pail'),
  spot('shell', 'the seashell', 90, 86, 10, 11, 'picnic-shell'),
];
export const HIDE_ROOMS = ['hearth', 'garden', 'meadow', 'beach'];
export function roomSpots(room, winter) {
  if (room === 'hearth')
    return [
      ...hearth,
      winter
        ? spot('stockings', 'the stockings', 85, 30, 24, 19)
        : spot('logs', 'the log basket', 84, 52, 18, 18),
    ];
  if (room === 'meadow')
    return [
      ...meadow,
      winter
        ? spot('snowman', 'the snowman', 27, 71, 18, 30, 'winter/snowfriend')
        : spot('basket', 'the picnic basket', 27, 75, 18, 16, 'hiding-basket-v1'),
      spot('den', 'the blanket tent', 63, 80, 24, 19, 'blanket-shelter-v1'),
    ];
  if (room === 'beach') return beach;
  return winter
    ? [
        spot('pine', 'the pine branches', 19, 30, 25, 22),
        spot('berries', 'the berry bush', 13, 52, 21, 15),
        spot('gate', 'the garden gate', 48, 47, 14, 20),
        spot('window', 'the golden window', 83, 24, 12, 12),
        spot('fort', 'the snow fort', 84, 51, 22, 18),
        spot('snowman', 'the snowman', 62, 74, 19, 30, 'winter/snowfriend'),
      ]
    : [
        spot('tree', 'the shady tree', 11, 23, 17, 22),
        spot('flowers', 'the orange flowers', 27, 48, 20, 19),
        spot('window', 'the cottage window', 44, 24, 18, 19),
        spot('roses', 'the rose arch', 70, 21, 23, 18),
        spot('gate', 'the garden fence', 89, 45, 16, 21),
        spot('can', 'the watering can', 60, 72, 16, 20, 'watering-can'),
      ];
}

// ---- Looking is the game (Dec 9, round 6) ----------------------------------------
// A hider gives itself away by tells, from hardest to notice to easiest:
//   moved  - the place it hid in is a little out of place (puffed, askew)
//   rustle - the place wiggles with a soft rustle now and then
//   part   - feet, a tail, ears or antlers stick out (a crop of its own painting)
//   peek   - its head pops out (the old clue, now only the last help)
// `seen` is how she sees them hide while she counts: watch (in full light), shadow
// (a dark shape in the dimmed room), hear (only the place stirs), none.
// `first` is what shows when she opens her eyes. Each `ladder` step adds a tell
// after that many seconds or that many empty places, so she is never stuck.
const level = (hiders, seen, first, ladder) => Object.freeze({ hiders, seen, first, ladder });
export const HIDE_LEVELS = Object.freeze([
  level(1, 'watch', 'part', [['rustle', 5, 1], ['peek', 9, 2]]),
  level(1, 'shadow', 'part', [['rustle', 6, 1], ['peek', 12, 3]]),
  level(1, 'hear', 'rustle', [['part', 7, 2], ['peek', 15, 3]]),
  level(1, 'none', 'moved', [['rustle', 6, 1], ['part', 11, 2], ['peek', 18, 4]]),
  level(2, 'shadow', 'part', [['rustle', 7, 2], ['peek', 14, 4]]),
  level(2, 'hear', 'moved', [['rustle', 6, 2], ['part', 12, 3], ['peek', 18, 5]]),
  level(3, 'shadow', 'part', [['rustle', 8, 2], ['peek', 16, 5]]),
  level(3, 'none', 'moved', [['rustle', 8, 2], ['part', 14, 4], ['peek', 22, 6]]),
]);
export const MAX_HIDE_LEVEL = HIDE_LEVELS.length;
export const TELLS = Object.freeze(['moved', 'rustle', 'part', 'peek']);
export function levelPlan(n) {
  return HIDE_LEVELS[Math.min(MAX_HIDE_LEVEL, Math.max(1, Math.round(Number(n) || 1))) - 1];
}

// What sticks out of a hiding place: a crop [x0, y0, x1, y1] (fractions) of the
// hider's own painting, where it shows, and its height as a share of the room.
const art = 'assets/art/final/';
const part = (src, crop, at, size) => Object.freeze({ src: art + src + '.webp', crop, at, size });
const feet = (src, crop) => part(src, crop, 'below', 5.4);
export const HIDER_PARTS = Object.freeze({
  mama: feet('characters/family_adult1_idle', [0.2, 0.86, 0.8, 0.99]),
  daddy: feet('characters/family_adult2_idle', [0.25, 0.87, 0.85, 0.99]),
  dada: feet('characters/family_grandpa_idle', [0.1, 0.88, 0.95, 0.99]),
  ba: feet('characters/family_grandma_idle', [0.3, 0.87, 0.72, 0.99]),
  hiralba: feet('people/hiralba/standing', [0.15, 0.9, 0.85, 0.995]),
  veer: feet('characters/veer_idle', [0.1, 0.87, 0.95, 0.99]),
  ishan: part('characters/family_ishan_idle', [0, 0.72, 1, 0.96], 'below', 6),
  bear: part('hide/plush_bear_idle', [0.03, 0, 0.97, 0.25], 'above', 7.5),
  kitty: part('hide/plush_unicorn_kitty_idle', [0.08, 0, 0.92, 0.33], 'above', 10),
  cat: part('stories/black-cat', [0.15, 0.05, 0.85, 0.33], 'above', 6),
  pip: part('characters/pip_idle', [0, 0.2, 0.42, 0.8], 'side', 10),
  spider: part('hide/squishy_spider_idle', [0, 0.62, 1, 1], 'below', 6),
  santa: part('christmas/santa-chimney', [0, 0, 1, 0.55], 'above', 9),
  reindeer: part('christmas/reindeer', [0, 0, 1, 0.3], 'above', 7.5),
});

// Each person found is themselves: a painted pose, a spoken line, and a second
// pose when she taps them. Toys keep their own picture and sound.
const react = (found, tap, line, sound) => Object.freeze({ found, tap, line, sound });
export const HIDE_REACTIONS = Object.freeze({
  mama: react('clapping', 'catching', 'hide_found_mama', 'kiss'),
  daddy: react('sneaking-cookie', 'duck', 'hide_found_daddy', 'crunch'),
  dada: react('laughing', 'sock', 'hide_found_dada', 'laugh_dada'),
  ba: react('namaste', 'top', 'hide_found_ba', 'chime'),
  hiralba: react('cocoa', 'cheer', 'hide_found_hiralba', 'giggle'),
  veer: react('chasing', 'cheer', 'hide_found_veer', 'boing'),
  ishan: react('rabbit', 'cheer', 'hide_found_ishan', 'boing'),
  cat: react('', '', 'hide_found_chellar', 'meow'),
  bear: react('', '', 'hide_found_bear', 'giggle'),
  kitty: react('', '', 'hide_found_kitty', 'twinkle'),
  pip: react('', '', 'hide_found_pip', 'whoosh'),
  spider: react('', '', 'hide_found_spider', 'boing'),
  santa: react('', '', 'hide_found_santa', 'hoho'),
  reindeer: react('', '', 'hide_found_reindeer', 'jingle'),
});

// ---- Rooms that remember ----------------------------------------------------------
// One saved record, separate from progress: how good a finder she is, the room she
// was last in, where each friend last hid in each room, and where she hides.
export const HIDE_MEMORY_KEY = 'hide:memory:v1';
const ROUND_HISTORY = 8;
const placeId = (value) => (typeof value === 'string' && /^[a-z]{2,16}$/.test(value) ? value : '');
const count = (value, max) => Math.min(max, Math.max(0, Math.floor(Number(value) || 0)));
export function freshHideMemory(pastRounds = 0) {
  // A child who has already played a lot of the old game starts one rung up.
  return { v: 1, level: pastRounds >= 12 ? 2 : 1, best: pastRounds >= 12 ? 2 : 1, streak: 0, slump: 0, rounds: 0, room: 'hearth', rooms: {} };
}
export function cleanHideMemory(value) {
  const src = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const out = freshHideMemory();
  out.level = Math.min(MAX_HIDE_LEVEL, Math.max(1, count(src.level, MAX_HIDE_LEVEL) || 1));
  out.best = Math.min(MAX_HIDE_LEVEL, Math.max(out.level, count(src.best, MAX_HIDE_LEVEL)));
  out.streak = count(src.streak, 9);
  out.slump = count(src.slump, 9);
  out.rounds = count(src.rounds, 1e6);
  out.room = HIDE_ROOMS.includes(src.room) ? src.room : 'hearth';
  const rooms = src.rooms && typeof src.rooms === 'object' ? src.rooms : {};
  for (const room of HIDE_ROOMS) {
    const r = rooms[room];
    if (!r || typeof r !== 'object') continue;
    const hid = {};
    if (r.hid && typeof r.hid === 'object')
      for (const [who, where] of Object.entries(r.hid).slice(0, 24))
        if (/^[a-z]{2,16}$/.test(who) && placeId(where)) hid[who] = where;
    const her = (Array.isArray(r.her) ? r.her : []).map(placeId).filter(Boolean).slice(-ROUND_HISTORY);
    out.rooms[room] = { hid, her };
  }
  return out;
}
function roomOf(memory, room) {
  memory.rooms[room] ||= { hid: {}, her: [] };
  return memory.rooms[room];
}
export function rememberHider(memory, room, who, where) {
  if (HIDE_ROOMS.includes(room) && placeId(where)) roomOf(memory, room).hid[who] = where;
  return memory;
}
export function rememberHerPlace(memory, room, where) {
  if (!HIDE_ROOMS.includes(room) || !placeId(where)) return memory;
  const r = roomOf(memory, room);
  r.her = [...r.her, where].slice(-ROUND_HISTORY);
  return memory;
}

/**
 * A round is sharp when every friend was found before their head had to pop out
 * and she looked in no more empty places than there were friends. Two sharp rounds
 * running move her up a rung; needing the head to pop out twice running moves her
 * down one, so it is never too hard for long.
 */
export function afterRound(memory, { peeked = false, misses = 0, hiders = 1 } = {}) {
  memory.rounds++;
  if (!peeked && misses <= hiders) {
    memory.slump = 0;
    if (++memory.streak >= 2) {
      memory.streak = 0;
      if (memory.level < MAX_HIDE_LEVEL) memory.level++;
    }
  } else if (peeked) {
    memory.streak = 0;
    if (++memory.slump >= 2) {
      memory.slump = 0;
      if (memory.level > 1) memory.level--;
    }
  } else memory.streak = 0;
  memory.best = Math.max(memory.best || 1, memory.level);
  return memory;
}

/** Friends pick places she has not just seen them use in this room. */
export function pickHidingPlaces(ids, placeIds, memoryRoom = {}, lastPlace = '', random = Math.random) {
  const taken = new Set();
  return ids.map((who) => {
    const avoid = new Set([memoryRoom.hid?.[who], lastPlace].filter(Boolean));
    let pool = placeIds.filter((p) => !taken.has(p) && !avoid.has(p));
    if (!pool.length) pool = placeIds.filter((p) => !taken.has(p));
    const pick = pool[Math.floor(random() * pool.length) % pool.length];
    taken.add(pick);
    return pick;
  });
}

/**
 * Her turn: the order a seeker looks in. Seekers remember her: the place she hid
 * last time in this room first, then the places she often uses, then anywhere.
 * Unless she used the very same place as last time, the first look is a miss.
 * After `giveUpAfter` misses the seeker gives up and she shows where she hid.
 */
export function seekerPlan(placeIds, hiddenIds, history = [], random = Math.random, giveUpAfter = 3) {
  const hidden = new Set(hiddenIds);
  const last = history.at(-1);
  const often = new Map();
  history.forEach((p, i) => often.set(p, (often.get(p) || 0) + 1 + i / 100));
  const habits = [...often.keys()].filter((p) => placeIds.includes(p) && p !== last).sort((a, b) => often.get(b) - often.get(a));
  const rest = placeIds.filter((p) => p !== last && !habits.includes(p));
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  let order = [...(placeIds.includes(last) ? [last] : []), ...habits, ...rest];
  const sameAsLast = hidden.has(last);
  if (!sameAsLast && hidden.has(order[0])) {
    const miss = order.findIndex((p) => !hidden.has(p));
    if (miss > 0) order = [order[miss], ...order.filter((_, i) => i !== miss)];
  }
  const visits = [];
  let misses = 0, left = hidden.size;
  for (const p of order) {
    if (!left || misses >= giveUpAfter) break;
    visits.push(p);
    if (hidden.has(p)) left--;
    else misses++;
  }
  return { order, visits, gaveUp: left > 0, sameAsLast };
}
