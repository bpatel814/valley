// Where things are in the mandir painting, as percent of its 1536 x 1024 canvas,
// and which pictures make the room. Ganpati Bappa, Hanuman and little Kanha were
// painted for this game (Dec 9) as their own layers over a room with empty niches,
// registered to the same canvas, so murtis answer and Kanha can hide behind them.

const ROOT = 'assets/art/final/family-home/';
const px = (x, y) => [+((x / 1536) * 100).toFixed(2), +((y / 1024) * 100).toFixed(2)];
const box = (x0, y0, x1, y1) => [...px(x0, y0), ...px(x1, y1)];

export const MANDIR_SCENE = Object.freeze({
  aspect: 1536 / 1024,
  // Never crop so far that the shrine (x 24% to 76% of the painting) leaves the screen.
  keepWidth: 0.56,
  focusY: 0.47,
  murtis: {
    // hit: where a finger reaches him (generous); feet: where her flowers land.
    ganpati: { hit: box(486, 232, 776, 566), feet: box(560, 515, 700, 568), centre: px(630, 552) },
    hanuman: { hit: box(778, 236, 1048, 566), feet: box(838, 515, 978, 568), centre: px(908, 552) },
  },
  // One lit diya per day she finished a puja, along the front of the ledge.
  diyaRow: box(470, 548, 1066, 606),
  // The visit-day marigolds hang across the drawers.
  garland: box(470, 596, 1066, 640),
  // Kanha's size: his 420 x 560 pictures drawn at 38% of the painting's scale.
  kanha: { w: (420 * 0.38) / 1536, h: (560 * 0.38) / 1024, foot: 16 / 560 },
  // Where Kanha stands (feet, painting %) to be hidden, and to peek into the gap
  // between the two murtis (lean: 1 leans to our right, -1 to our left).
  hides: {
    ganpati: { hide: px(630, 554), peek: px(771, 522), lean: 1 },
    hanuman: { hide: px(908, 554), peek: px(773, 522), lean: -1 },
  },
  makhan: box(728, 548, 808, 612),
  // After he is found he sits on the rangoli in front of the mandir, a little bigger.
  rest: { at: px(768, 812), scale: 1.18 },
});

export const KANHA_POSES = Object.freeze(['peek', 'sneak', 'run', 'makhan', 'tease', 'giggle', 'flute']);
export const kanhaArt = (pose) => ROOT + 'kanha-' + pose + '.webp';

export function mandirArt() {
  return {
    room: ROOT + 'mandir-room-empty.webp',
    murti: { ganpati: ROOT + 'mandir-ganpati.webp', hanuman: ROOT + 'mandir-hanuman.webp' },
    bless: { ganpati: ROOT + 'mandir-ganpati-bless.webp', hanuman: ROOT + 'mandir-hanuman-bless.webp' },
    makhan: ROOT + 'mandir-makhan.webp',
    feather: ROOT + 'mandir-feather.webp',
  };
}

// The agarbatti on the rug beside the diya (Astra, Dec 10): an empty brass stand
// and its three sticks as separate layers on one 300 x 460 canvas, so the sticks
// can lift out to the diya's flame; a wisp of smoke rises from each lit tip.
// tip: the middle stick's tip, as a fraction of the canvas (x, y); the outer two
// are at about (0.22, 0.06) and (0.78, 0.06). Until `ready`, the puja is the diya
// and the aarti.
export const AGARBATTI = Object.freeze({
  ready: true,
  stand: ROOT + 'mandir-agarbatti-stand.webp',
  sticks: ROOT + 'mandir-agarbatti-sticks.webp',
  lit: ROOT + 'mandir-agarbatti-sticks-lit.webp',
  smoke: Object.freeze([ROOT + 'mandir-smoke-1.webp', ROOT + 'mandir-smoke-2.webp', ROOT + 'mandir-smoke-1.webp']),
  tip: Object.freeze([0.5, 0.04]),
});
// Where the big diya's wick burns, as a fraction of mandir-diya-lit.webp (372 x 342).
export const DIYA_FLAME = Object.freeze([0.87, 0.22]);

// Ba and Dada taking the aarti from her (cupped hands to their eyes), barefoot.
export const AARTI_TAKE = Object.freeze({
  ready: true,
  pose: 'aarti-take',
  fallback: Object.freeze({ ba: 'clapping', dada: 'laughing' }),
});

// Indoors at the mandir everyone is barefoot (Neon's check, Dec 9). Poses painted
// with shoes for other rooms show their barefoot versions here (Astra, Dec 9);
// looking around, Ba and Dada fold their hands instead.
export const BAREFOOT = Object.freeze({
  // Dec 11 (Astra): garba with dandiya; Dada dizzy; Dada without his glasses.
  ba: ['namaste', 'prasad', 'aarti-take', 'clapping-barefoot', 'dandiya', 'dandiya-clack'],
  dada: ['bell', 'aarti', 'aarti-take', 'namaste', 'laughing-barefoot', 'dandiya', 'dandiya-clack', 'dizzy', 'squint', 'squint-laugh'],
});
export const MANDIR_POSE = Object.freeze({
  ba: Object.freeze({ clapping: 'clapping-barefoot', looking: 'namaste' }),
  dada: Object.freeze({ laughing: 'laughing-barefoot', looking: 'namaste' }),
});
export const mandirPose = (person, id) => MANDIR_POSE[person]?.[id] ?? id;

// Surprises that need their own pictures. Each turns on (ready: true) once its art
// is in assets/art/final/ under these names.
const visitors = (...poses) => Object.freeze({
  ready: true,
  ...Object.fromEntries(poses.map(name => [name, 'assets/art/final/mandir-visitors/' + name + '.webp'])),
});
export const SURPRISE_ART = Object.freeze({
  razai: visitors('yawn', 'nap', 'baby', 'wake', 'cuddle'),
  dahaad: visitors('cub', 'puff', 'peep', 'wind', 'chick', 'roar'),
  dhol: visitors('drum', 'step', 'squat', 'soar', 'flip'),
  // A white Indian gau comes to Kanha's flute (Neon's check: not a Holstein).
  kanha_cow: { ready: true, cow: ROOT + 'mandir-gau.webp' },
  mushak: { ready: true, sit: ROOT + 'mandir-mushak.webp', run: ROOT + 'mandir-mushak-run.webp' },
  ganpati_modak: { ready: true, modak: ROOT + 'mandir-modak.webp', plate: ROOT + 'mandir-modak-plate.webp' },
  hanuman_leap: { ready: true, fly: ROOT + 'mandir-hanuman-fly.webp' },
  // Dec 10 night, the funnier ones (js/world/mandir-funny.js). Baby Ishan's peekaboo
  // uses his existing barefoot pictures; the monkey, the peacock and Mushak's sneeze
  // were painted for them by Astra (animals only: no new art of family or deities).
  ishan_peek: {
    ready: true,
    peek: 'assets/art/final/people/ishan/looking.webp',
    pop: 'assets/art/final/people/ishan/kite-cheer.webp',
    wave: 'assets/art/final/family-home/ishan-greeting.webp',
  },
  mushak_achoo: { ready: true, ah: ROOT + 'mandir-mushak-ah.webp', choo: ROOT + 'mandir-mushak-choo.webp' },
  vaanar: {
    ready: true,
    sit: ROOT + 'mandir-vaanar-sit.webp',
    leap: ROOT + 'mandir-vaanar-leap.webp',
    cheeks: ROOT + 'mandir-vaanar-cheeks.webp',
    namaste: ROOT + 'mandir-vaanar-namaste.webp',
  },
  mor: { ready: true, walk: ROOT + 'mandir-mor-walk.webp', dance: ROOT + 'mandir-mor-dance.webp', feather: ROOT + 'mandir-feather.webp' },
  // Dec 11, round two (js/world/mandir-more.js), painted by Astra: Ba and Dada with
  // dandiya, Dada dizzy and Dada without his glasses (new family paintings, listed
  // for Balk on a check sheet), the baby elephant, and Chellar crouching and rolling.
  garba: {
    ready: true,
    ba: 'assets/art/final/people/ba/dandiya.webp',
    baClack: 'assets/art/final/people/ba/dandiya-clack.webp',
    dada: 'assets/art/final/people/dada/dandiya.webp',
    dadaClack: 'assets/art/final/people/dada/dandiya-clack.webp',
    dizzy: 'assets/art/final/people/dada/dizzy.webp',
  },
  haathi: {
    ready: true,
    walk: ROOT + 'mandir-haathi-walk.webp',
    sniff: ROOT + 'mandir-haathi-sniff.webp',
    flower: ROOT + 'mandir-haathi-flower.webp',
    bow: ROOT + 'mandir-haathi-bow.webp',
  },
  chellar: {
    ready: true,
    trot: 'assets/art/final/gags/chellar-trot.webp',
    crouch: 'assets/art/final/gags/chellar-crouch.webp',
    pounce: 'assets/art/final/gags/chellar-pounce.webp',
    roll: 'assets/art/final/gags/chellar-roll.webp',
  },
  chashma: {
    ready: true,
    looking: 'assets/art/final/people/ishan/looking.webp',
    cheer: 'assets/art/final/people/ishan/kite-cheer.webp',
    glasses: ROOT + 'mandir-dada-glasses.webp',
    squint: 'assets/art/final/people/dada/squint.webp',
    squintLaugh: 'assets/art/final/people/dada/squint-laugh.webp',
  },
});

// The aarti's Hanuman Chalisa: Ba and Dada singing it at home (Balk, Dec 10: "my
// parents singing Hanuman Chalisa ... use that as the Hanuman Chalisa clips"). Five
// pieces of their recording, tidied and levelled, one a day in turn (credits in
// assets/audio/mandir-chalisa.CREDITS.txt). `phrases` are the seconds where a
// chaupai ends and they breathe: once her circles are done the singing fades out
// at the next of them rather than mid-word. The files are numbered in the
// Chalisa's own order; the list is turned so that piece 1 fell on the day they
// went in (Dec 10 2026) and the days after follow the Chalisa.
export const CHALISA = Object.freeze([
  { file: 'assets/audio/mandir-chalisa-4.mp3', seconds: 27, phrases: [6.82, 13.32, 19.45] }, // Aur devta chitt na dharai ... Jai jai jai Hanuman gosain ... Jo sat bar path kar koi
  { file: 'assets/audio/mandir-chalisa-5.mp3', seconds: 29.5, phrases: [6.72, 13.17, 19.66, 25.23] }, // Jo yah padhe Hanuman Chalisa ... Pavan tanay sankat haran ... Siyavar Ramchandra ki jai
  { file: 'assets/audio/mandir-chalisa-1.mp3', seconds: 26.5, phrases: [6.6, 13.33, 19.32] }, // Opening dohas: Guru charan saroj raj ... Buddhiheen tanu janike
  { file: 'assets/audio/mandir-chalisa-2.mp3', seconds: 27.8, phrases: [6.77, 13.53, 20.14] }, // Jai Hanuman gyan gun sagar ... Kanchan baran biraj subesa
  { file: 'assets/audio/mandir-chalisa-3.mp3', seconds: 26.6, phrases: [6.43, 13.03, 19.29] }, // Sankat te Hanuman chhudave ... Charon jug partap tumhara
]);
