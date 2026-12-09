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

// Ba and Dada taking the aarti from her (cupped hands to their eyes): Ba's is in;
// Dada's stands in by MANDIR_POSE below until his barefoot one is painted.
export const AARTI_TAKE = Object.freeze({
  ready: true,
  pose: 'aarti-take',
  fallback: Object.freeze({ ba: 'clapping', dada: 'laughing' }),
});

// Indoors at the mandir everyone is barefoot (Neon's check, Dec 9). A pose painted
// with shoes stands in by a barefoot one until its barefoot version is painted
// (runs/r6_mandir/art/REQUEST_barefoot.md). Barefoot today: Ba namaste, prasad and
// aarti-take; Dada bell and aarti.
export const BAREFOOT = Object.freeze({ ba: ['namaste', 'prasad', 'aarti-take'], dada: ['bell', 'aarti'] });
export const MANDIR_POSE = Object.freeze({
  ba: Object.freeze({ clapping: 'namaste', looking: 'namaste' }),
  dada: Object.freeze({ laughing: 'bell', looking: 'bell', 'aarti-take': 'bell' }),
});
export const mandirPose = (person, id) => MANDIR_POSE[person]?.[id] ?? id;

// Surprises that need their own pictures. Each turns on (ready: true) once its art
// is in assets/art/final/family-home/ under these names.
export const SURPRISE_ART = Object.freeze({
  kanha_cow: { ready: true, cow: 'assets/art/final/stickers/meadow_cow.webp' },
  mushak: { ready: true, sit: ROOT + 'mandir-mushak.webp', run: ROOT + 'mandir-mushak-run.webp' },
  ganpati_modak: { ready: true, modak: ROOT + 'mandir-modak.webp', plate: ROOT + 'mandir-modak-plate.webp' },
  hanuman_leap: { ready: true, fly: ROOT + 'mandir-hanuman-fly.webp' },
});

// The aarti's Hanuman Chalisa: three excerpts of P.B. Sreenivas's recording (music
// M. Ranga Rao, Saregama Carnatic Classical, CC BY 3.0; credits in
// assets/audio/mandir-chalisa.CREDITS.txt), one a day in turn. `phrases` are the
// seconds where a sung line ends and the music breathes: once her circles are done
// the chant fades out at the next of them rather than mid-word.
export const CHALISA = Object.freeze([
  { file: 'assets/audio/mandir-chalisa-1.mp3', seconds: 23.6, phrases: [5.7, 10.25, 14.8, 19.9] },
  { file: 'assets/audio/mandir-chalisa-2.mp3', seconds: 22.1, phrases: [3.7, 8.85, 13.55, 17.7] },
  { file: 'assets/audio/mandir-chalisa-3.mp3', seconds: 22.0, phrases: [4.9, 8.4, 13.95, 18.1] },
]);
