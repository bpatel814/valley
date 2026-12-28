// What stands in the new home and where. Pure data and arithmetic, no page needed.
//
// The valley is one road with four stops. The first has four places and no more: her shop, Ba's
// house, the drawing board and the unicorn with her name. Whatever is worth doing today comes to
// her there by itself (calls.js), so the first page never has to show everything at once. The
// rest stands along the road, a few at a time and always in the same place, because she finds
// things by where they are.
// Positions are drawn on four pages (tablet on its side, tablet upright, phone
// upright, phone on its side) and scaled to the real screen: `x` is the middle of
// the thing, `foot` is where it touches the ground, both in that page's own pixels.
export const HOME_PLACES = Object.freeze([
  { id: 'shop', route: 'corner-shop', label: 'Rayna’s shop', sound: 'chime' },
  { id: 'draw', route: 'draw-along', was: 'bridge', looks: 'bridge', label: 'Draw a picture', sound: 'pop', line: 'ui_lets_draw' },
  { id: 'names', route: 'words-room', label: 'Write a name with the unicorn', sound: 'sparkle', line: 'ui_write_your_name' },
  { id: 'ba', route: 'ba-house', looks: 'grandma', label: 'Aarti with Ba · મંદિર', sound: 'mandir_bell', params: Object.freeze({ visit: 'mandir' }) },
].map(Object.freeze));

// Down the road, by the water: Bear and his bridge, the cat, the book and the band.
export const CREEK_PLACES = Object.freeze([
  { id: 'way', route: 'draw-room', label: 'Draw a way for Bear', sound: 'pop', line: 'way_draw', art: 'assets/art/final/next/way-bridge.webp' },
  { id: 'cat', route: 'cat-mystery', was: 'animal-friends', label: 'Chellar', sound: 'meow', line: 'cat_missing' },
  { id: 'stories', route: 'story-room', was: 'stories', label: 'Stories', sound: 'chime', line: 'play_stage_invite', art: 'assets/art/final/next/storybook.webp' },
  { id: 'music', route: 'next-music', label: 'Music treehouse', sound: 'sparkle', art: 'assets/art/final/home/music-house.webp' },
].map(Object.freeze));

// Over the bridge.
export const LANE_PLACES = Object.freeze([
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
export const ALL_PLACES = Object.freeze([...HOME_PLACES, ...CREEK_PLACES, ...LANE_PLACES, ...BEND_PLACES]);

/** The room behind a door today: the new one once it is in the game, else the one it replaces. */
export function doorNow(place, open) { return open(place.route) ? place : place.was && open(place.was) ? { ...place, route: place.was } : null; }

// Rooms a grown-up can switch back on. They stand past the lane, six to a page.
export const EXTRA_ROUTES = Object.freeze(['picnic', 'music-band', 'play-stage', 'treehouse', 'discovery', 'build-lab',
  'water-garden', 'toy-workshop', 'rolling-run', 'river-run', 'town-tracks', 'picture-post', 'boo-hollow']);
export const EXTRAS_PER_PAGE = 6;

// `caller` stands in the middle of the path, close by. A party has its stage there too, so while somebody is
// calling her the stages stand aside and are small (`party2`, `party3`): whoever is in the light is the biggest.
export const PAGES = Object.freeze({
  wide: { w: 1180, h: 820,
    home: {
      shop: { x: 562, foot: 579, w: 434, h: 412 }, customer: { x: 798, foot: 550, w: 126, h: 174, flip: true },
      ba: { x: 168, foot: 435, w: 273, h: 259 }, tree: { x: 318, foot: 215, w: 90, h: 118 }, hers: { x: 954, foot: 402, w: 142, h: 172 },
      draw: { x: 166, foot: 747, w: 279, h: 218 }, names: { x: 834, foot: 786, w: 214, h: 203 },
      caller: { x: 578, foot: 805, w: 177, h: 207 }, party3: { x: 976, foot: 565, w: 132, h: 122 }, visitor: { x: 968, foot: 600, w: 128, h: 176 },
      moon: { x: 930, foot: 208, w: 98, h: 117 }, party: { x: 556, foot: 812, w: 214, h: 200 }, party2: { x: 379, foot: 810, w: 132, h: 122 }, nap: { x: 770, foot: 650, w: 104, h: 84 },
    },
    creek: {
      way: { x: 196, foot: 530, w: 262, h: 232 }, music: { x: 590, foot: 486, w: 284, h: 268 },
      cat: { x: 300, foot: 786, w: 230, h: 204 }, stories: { x: 700, foot: 786, w: 262, h: 186 },
      line: { x: 938, foot: 522, w: 262, h: 114 }, daddy: { x: 500, foot: 660, w: 104, h: 170 }, visitor: { x: 1010, foot: 776, w: 118, h: 162 },
      'again-chase': { x: 388, foot: 566, w: 92, h: 92 }, 'again-doorway': { x: 896, foot: 786, w: 118, h: 172 },
    },
    lane: {
      doctor: { x: 224, foot: 474, w: 240, h: 243 }, icecream: { x: 568, foot: 486, w: 178, h: 214 }, boat: { x: 990, foot: 540, w: 212, h: 208 },
      garden: { x: 266, foot: 780, w: 170, h: 230 }, paint: { x: 640, foot: 790, w: 288, h: 243 }, tree: { x: 890, foot: 770, w: 190, h: 128 },
    },
    bend: { fire: { x: 252, foot: 690, w: 440, h: 412 }, till: { x: 832, foot: 700, w: 292, h: 272 } },
    grid: { columns: 3, top: 360, w: 170, h: 170 } },
  tall: { w: 820, h: 1180,
    home: {
      // Upright there is a lot of ground: the four places come well down it, so on a quiet day it is not half empty.
      shop: { x: 420, foot: 766, w: 462, h: 438 }, customer: { x: 706, foot: 774, w: 172, h: 238, flip: true },
      ba: { x: 101, foot: 520, w: 194, h: 176 }, tree: { x: 94, foot: 748, w: 142, h: 187 }, hers: { x: 734, foot: 482, w: 134, h: 162 },
      draw: { x: 162, foot: 1016, w: 268, h: 210 }, names: { x: 610, foot: 1024, w: 222, h: 214 },
      caller: { x: 396, foot: 1168, w: 185, h: 226 }, party3: { x: 716, foot: 1168, w: 148, h: 134 }, visitor: { x: 712, foot: 1162, w: 116, h: 152 },
      moon: { x: 596, foot: 236, w: 100, h: 119 }, party: { x: 396, foot: 1168, w: 232, h: 216 }, party2: { x: 122, foot: 1168, w: 148, h: 134 }, nap: { x: 388, foot: 866, w: 120, h: 92 },
    },
    creek: {
      way: { x: 182, foot: 540, w: 272, h: 241 }, music: { x: 584, foot: 562, w: 330, h: 312 },
      line: { x: 212, foot: 738, w: 290, h: 126 }, daddy: { x: 500, foot: 772, w: 104, h: 170 },
      cat: { x: 214, foot: 1060, w: 268, h: 238 }, stories: { x: 560, foot: 1070, w: 296, h: 210 }, visitor: { x: 394, foot: 1168, w: 116, h: 158 },
      'again-chase': { x: 366, foot: 590, w: 96, h: 96 }, 'again-doorway': { x: 656, foot: 796, w: 126, h: 183 },
    },
    lane: {
      doctor: { x: 210, foot: 520, w: 250, h: 253 }, icecream: { x: 566, foot: 540, w: 188, h: 226 },
      boat: { x: 540, foot: 790, w: 220, h: 216 }, garden: { x: 214, foot: 850, w: 180, h: 242 },
      paint: { x: 300, foot: 1130, w: 296, h: 249 }, tree: { x: 596, foot: 1072, w: 210, h: 142 },
    },
    bend: { fire: { x: 256, foot: 632, w: 450, h: 410 }, till: { x: 524, foot: 984, w: 322, h: 302 } },
    grid: { columns: 2, top: 520, w: 190, h: 190 } },
  phone: { w: 390, h: 844,
    home: {
      shop: { x: 206, foot: 482, w: 264, h: 251 }, customer: { x: 342, foot: 508, w: 92, h: 128, flip: true },
      ba: { x: 72, foot: 246, w: 128, h: 116 }, tree: { x: 206, foot: 238, w: 76, h: 100 }, hers: { x: 340, foot: 254, w: 78, h: 94 },
      draw: { x: 92, foot: 668, w: 146, h: 115 }, names: { x: 274, foot: 676, w: 126, h: 121 },
      caller: { x: 190, foot: 818, w: 112, h: 144 }, party3: { x: 346, foot: 522, w: 74, h: 68 }, visitor: { x: 224, foot: 800, w: 84, h: 116 },
      moon: { x: 268, foot: 158, w: 66, h: 78 }, party: { x: 92, foot: 806, w: 128, h: 120 }, party2: { x: 40, foot: 520, w: 74, h: 68 }, nap: { x: 182, foot: 560, w: 72, h: 72 },
    },
    creek: {
      way: { x: 90, foot: 300, w: 148, h: 131 }, music: { x: 280, foot: 312, w: 172, h: 163 },
      line: { x: 116, foot: 430, w: 206, h: 90 }, cat: { x: 96, foot: 610, w: 150, h: 133 }, stories: { x: 282, foot: 584, w: 160, h: 114 }, visitor: { x: 150, foot: 780, w: 84, h: 116 },
      'again-chase': { x: 340, foot: 430, w: 74, h: 74 }, 'again-doorway': { x: 262, foot: 796, w: 76, h: 111 },
    },
    lane: {
      doctor: { x: 96, foot: 316, w: 146, h: 148 }, icecream: { x: 276, foot: 326, w: 110, h: 132 },
      boat: { x: 280, foot: 500, w: 136, h: 134 }, garden: { x: 96, foot: 530, w: 108, h: 146 },
      paint: { x: 116, foot: 730, w: 176, h: 148 }, tree: { x: 300, foot: 640, w: 118, h: 80 },
    },
    bend: { fire: { x: 150, foot: 430, w: 250, h: 230 }, till: { x: 236, foot: 700, w: 210, h: 196 } },
    grid: { columns: 2, top: 260, w: 124, h: 124 } },
  short: { w: 844, h: 390,
    home: {
      shop: { x: 406, foot: 275, w: 249, h: 236 }, customer: { x: 546, foot: 264, w: 72, h: 100, flip: true },
      ba: { x: 139, foot: 197, w: 158, h: 149 }, tree: { x: 245, foot: 100, w: 72, h: 94 }, hers: { x: 702, foot: 178, w: 74, h: 90 },
      draw: { x: 134, foot: 368, w: 159, h: 125 }, names: { x: 600, foot: 378, w: 131, h: 124 },
      caller: { x: 408, foot: 386, w: 92, h: 101 }, party3: { x: 710, foot: 270, w: 78, h: 74 }, visitor: { x: 704, foot: 294, w: 72, h: 96 },
      moon: { x: 552, foot: 84, w: 64, h: 76 }, party: { x: 404, foot: 388, w: 96, h: 90 }, party2: { x: 266, foot: 388, w: 80, h: 74 }, nap: { x: 498, foot: 372, w: 64, h: 60 },
    },
    creek: {
      way: { x: 156, foot: 246, w: 144, h: 128 }, music: { x: 400, foot: 236, w: 150, h: 142 },
      cat: { x: 220, foot: 380, w: 132, h: 117 }, stories: { x: 476, foot: 380, w: 146, h: 104 }, line: { x: 630, foot: 236, w: 176, h: 78 }, visitor: { x: 716, foot: 376, w: 74, h: 100 },
      'again-chase': { x: 276, foot: 254, w: 72, h: 72 }, 'again-doorway': { x: 610, foot: 378, w: 74, h: 108 },
    },
    lane: {
      doctor: { x: 180, foot: 226, w: 124, h: 126 }, icecream: { x: 396, foot: 232, w: 96, h: 115 },
      boat: { x: 640, foot: 262, w: 110, h: 108 }, garden: { x: 190, foot: 380, w: 92, h: 124 },
      paint: { x: 420, foot: 382, w: 148, h: 125 }, tree: { x: 600, foot: 376, w: 112, h: 76 },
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
