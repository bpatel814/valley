// What stands in the new home and where. Pure data and arithmetic, no page needed.
//
// One picture, one big thing to do first (her shop), six old favourites around it,
// and an arrow to the next bit of the valley. Nothing here hides behind a word.
// Positions are drawn on four pages (tablet on its side, tablet upright, phone
// upright, phone on its side) and scaled to the real screen: `x` is the middle of
// the thing, `foot` is where it touches the ground, both in that page's own pixels.
export const HOME_PLACES = Object.freeze([
  { id: 'shop', route: 'corner-shop', label: 'Rayna’s shop', sound: 'chime' },
  { id: 'draw', route: 'draw-along', was: 'bridge', looks: 'bridge', label: 'Draw a picture', sound: 'pop', line: 'ui_lets_draw' },
  { id: 'names', route: 'words-room', label: 'Write a name with the unicorn', sound: 'sparkle', line: 'ui_write_your_name' },
  { id: 'ba', route: 'ba-house', looks: 'grandma', label: 'Visit Ba', sound: 'door', line: 'halloween_ba_knock' },
  { id: 'cat', route: 'cat-mystery', was: 'animal-friends', label: 'Chellar', sound: 'meow', line: 'object_cat' },
  { id: 'stories', route: 'story-room', was: 'stories', label: 'Stories', sound: 'chime', line: 'play_stage_invite', art: 'assets/art/final/next/storybook.webp' },
  { id: 'way', route: 'draw-room', label: 'Draw a way for Bear', sound: 'pop', art: 'assets/art/final/next/way-bridge.webp' },
].map(Object.freeze));

// Over the bridge: everything else she has played, a few at a time.
export const LANE_PLACES = Object.freeze([
  { id: 'music', route: 'next-music', label: 'Music treehouse', sound: 'sparkle', art: 'assets/art/final/home/music-house.webp' },
  { id: 'doctor', route: 'clinic', label: 'Doctor Rayna', sound: 'chime' },
  { id: 'icecream', route: 'ice-cream-shop', label: 'Ice cream shop', sound: 'chime', line: 'object_icecream' },
  { id: 'boat', route: 'riverlight', label: 'The Stowaway Picnic', sound: 'splash' },
  { id: 'garden', route: 'caterpillar', was: 'garden', label: 'Caterpillar garden', sound: 'nibble', line: 'ui_lets_feed' },
  { id: 'paint', route: 'studio', label: 'Paint and stamp', sound: 'pop', line: 'family_mural_intro' },
].map(Object.freeze));

// Past the bridge and round the bend, on the village green: the big new places, and round them
// whatever she has drawn (square-plan.js). A door stands here as soon as
// its room is in the game, so nothing has to be moved to make space for it.
export const BEND_PLACES = Object.freeze([
  { id: 'fire', route: 'fire-rescue', label: 'The elephant fire engine', sound: 'mandir_trumpet', art: 'assets/art/final/next/fire/engine-calm.webp' },
  { id: 'till', route: 'toy-till', label: 'The toy machine', sound: 'market_scan', art: 'assets/art/final/next/till/door.webp' },
].map(Object.freeze));
export const ALL_PLACES = Object.freeze([...HOME_PLACES, ...LANE_PLACES, ...BEND_PLACES]);

/** The room behind a door today: the new one once it is in the game, else the one it replaces. */
export function doorNow(place, open) { return open(place.route) ? place : place.was && open(place.was) ? { ...place, route: place.was } : null; }

// Rooms a grown-up can switch back on. They stand past the lane, six to a page.
export const EXTRA_ROUTES = Object.freeze(['picnic', 'music-band', 'play-stage', 'treehouse', 'discovery', 'build-lab',
  'water-garden', 'toy-workshop', 'rolling-run', 'river-run', 'town-tracks', 'picture-post', 'boo-hollow']);
export const EXTRAS_PER_PAGE = 6;

export const PAGES = Object.freeze({
  wide: { w: 1180, h: 820,
    home: {
      shop: { x: 612, foot: 612, w: 440, h: 418 }, customer: { x: 340, foot: 632, w: 168, h: 232 },
      ba: { x: 116, foot: 470, w: 212, h: 192 }, tree: { x: 322, foot: 376, w: 140, h: 184 },
      way: { x: 976, foot: 506, w: 206, h: 206 },
      draw: { x: 142, foot: 776, w: 218, h: 171 }, names: { x: 392, foot: 802, w: 176, h: 168 },
      cat: { x: 818, foot: 792, w: 214, h: 190 }, stories: { x: 1062, foot: 794, w: 204, h: 144 },
      visitor: { x: 962, foot: 640, w: 111, h: 150 }, moon: { x: 930, foot: 208, w: 98, h: 117 }, party: { x: 598, foot: 812, w: 214, h: 200 }, party2: { x: 128, foot: 598, w: 132, h: 122 },
    },
    lane: {
      music: { x: 196, foot: 470, w: 262, h: 248 }, doctor: { x: 566, foot: 452, w: 206, h: 209 }, icecream: { x: 822, foot: 476, w: 150, h: 180 },
      boat: { x: 1068, foot: 508, w: 184, h: 180 }, garden: { x: 200, foot: 776, w: 166, h: 224 },
      paint: { x: 560, foot: 786, w: 268, h: 226 }, tree: { x: 372, foot: 560, w: 190, h: 128 }, line: { x: 872, foot: 760, w: 270, h: 118 },
      daddy: { x: 372, foot: 806, w: 104, h: 170 },
    },
    bend: { fire: { x: 252, foot: 690, w: 440, h: 412 }, till: { x: 832, foot: 700, w: 292, h: 272 } },
    grid: { columns: 3, top: 360, w: 170, h: 170 } },
  tall: { w: 820, h: 1180,
    home: {
      shop: { x: 420, foot: 738, w: 452, h: 429 }, customer: { x: 716, foot: 778, w: 176, h: 244, flip: true },
      ba: { x: 100, foot: 522, w: 192, h: 174 }, tree: { x: 108, foot: 722, w: 142, h: 187 },
      way: { x: 730, foot: 474, w: 164, h: 152 },
      draw: { x: 168, foot: 936, w: 226, h: 177 }, names: { x: 592, foot: 944, w: 192, h: 184 },
      cat: { x: 206, foot: 1146, w: 226, h: 200 }, stories: { x: 548, foot: 1130, w: 226, h: 160 },
      visitor: { x: 730, foot: 1086, w: 128, h: 176 }, moon: { x: 596, foot: 236, w: 100, h: 119 }, party: { x: 385, foot: 936, w: 208, h: 196 }, party2: { x: 377, foot: 1110, w: 118, h: 109 },
    },
    lane: {
      music: { x: 190, foot: 560, w: 292, h: 277 }, doctor: { x: 520, foot: 566, w: 210, h: 213 }, icecream: { x: 426, foot: 806, w: 140, h: 168 },
      boat: { x: 640, foot: 766, w: 200, h: 196 }, garden: { x: 180, foot: 860, w: 180, h: 242 },
      paint: { x: 300, foot: 1130, w: 290, h: 244 }, tree: { x: 596, foot: 1072, w: 210, h: 142 }, line: { x: 590, foot: 960, w: 270, h: 118 },
      daddy: { x: 74, foot: 1116, w: 104, h: 170 },
    },
    bend: { fire: { x: 256, foot: 632, w: 450, h: 410 }, till: { x: 524, foot: 984, w: 322, h: 302 } },
    grid: { columns: 2, top: 520, w: 190, h: 190 } },
  phone: { w: 390, h: 844,
    home: {
      shop: { x: 206, foot: 482, w: 264, h: 251 }, customer: { x: 342, foot: 508, w: 92, h: 128, flip: true },
      ba: { x: 66, foot: 262, w: 118, h: 107 }, tree: { x: 200, foot: 238, w: 76, h: 100 },
      way: { x: 326, foot: 270, w: 108, h: 108 },
      draw: { x: 92, foot: 634, w: 134, h: 105 }, names: { x: 262, foot: 640, w: 118, h: 113 },
      cat: { x: 92, foot: 778, w: 132, h: 117 }, stories: { x: 246, foot: 762, w: 126, h: 89 },
      visitor: { x: 40, foot: 516, w: 72, h: 100 }, moon: { x: 268, foot: 158, w: 66, h: 78 }, party: { x: 48, foot: 520, w: 96, h: 90 }, party2: { x: 350, foot: 706, w: 74, h: 68 },
    },
    lane: {
      music: { x: 100, foot: 330, w: 158, h: 150 }, doctor: { x: 288, foot: 340, w: 124, h: 126 }, icecream: { x: 192, foot: 494, w: 84, h: 101 },
      boat: { x: 302, foot: 492, w: 116, h: 114 }, garden: { x: 88, foot: 520, w: 104, h: 140 },
      paint: { x: 122, foot: 712, w: 170, h: 143 }, tree: { x: 300, foot: 640, w: 118, h: 80 }, line: { x: 268, foot: 800, w: 210, h: 92 },
    },
    bend: { fire: { x: 150, foot: 430, w: 250, h: 230 }, till: { x: 236, foot: 700, w: 210, h: 196 } },
    grid: { columns: 2, top: 260, w: 124, h: 124 } },
  short: { w: 844, h: 390,
    home: {
      shop: { x: 438, foot: 300, w: 224, h: 213 }, customer: { x: 296, foot: 314, w: 88, h: 122 },
      ba: { x: 88, foot: 226, w: 122, h: 110 }, tree: { x: 202, foot: 186, w: 72, h: 94 },
      way: { x: 646, foot: 240, w: 108, h: 108 },
      draw: { x: 88, foot: 370, w: 124, h: 97 }, names: { x: 222, foot: 380, w: 98, h: 94 },
      cat: { x: 592, foot: 380, w: 118, h: 104 }, stories: { x: 726, foot: 372, w: 118, h: 83 },
      visitor: { x: 734, foot: 268, w: 72, h: 96 }, moon: { x: 590, foot: 100, w: 64, h: 76 }, party: { x: 420, foot: 388, w: 96, h: 90 }, party2: { x: 322, foot: 388, w: 80, h: 74 },
    },
    lane: {
      music: { x: 176, foot: 226, w: 132, h: 125 }, doctor: { x: 372, foot: 214, w: 104, h: 106 }, icecream: { x: 506, foot: 232, w: 86, h: 103 },
      boat: { x: 640, foot: 262, w: 104, h: 102 }, garden: { x: 150, foot: 378, w: 90, h: 122 },
      paint: { x: 360, foot: 380, w: 142, h: 120 }, tree: { x: 520, foot: 370, w: 112, h: 76 }, line: { x: 690, foot: 376, w: 200, h: 88 },
    },
    bend: { fire: { x: 200, foot: 326, w: 220, h: 200 }, till: { x: 570, foot: 330, w: 184, h: 172 } },
    grid: { columns: 6, top: 200, w: 96, h: 96 } },
});

export function pageFor(width, height) {
  const shape = width / Math.max(1, height);
  if (shape >= 1.75) return PAGES.short;
  if (shape >= 1) return PAGES.wide;
  return shape < .6 ? PAGES.phone : PAGES.tall;
}

/** Real pixels for one thing: its page position, scaled, kept whole on the screen. */
export function placeOn(page, spot, width, height) {
  const scale = Math.min(width / page.w, height / page.h);
  // Never below a comfortable finger, whatever the screen.
  const grow = Math.max(1, 72 / (Math.min(spot.w, spot.h) * scale));
  const w = spot.w * scale * grow, h = spot.h * scale * grow;
  const x = Math.min(width - w - 4, Math.max(4, spot.x / page.w * width - w / 2));
  const y = Math.min(height - h - 4, Math.max(4, spot.foot / page.h * height - h));
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}
export function gridSpot(page, index) {
  const { columns, top, w, h } = page.grid;
  const col = index % columns, row = Math.floor(index / columns);
  const rows = Math.ceil(EXTRAS_PER_PAGE / columns), depth = (page.h - top) / rows;
  return { x: page.w * (col + .5) / columns, foot: top + depth * (row + 1) - (depth - h) / 2, w, h };
}
