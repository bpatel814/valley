// Home is one painting. Logical coordinates are measured at the foot of
// each illustration. Keep the same six landmarks when the screen turns.
export const HOME_PLACES = Object.freeze([
  { id: 'shop', route: 'corner-shop', label: 'Her Shop', sound: 'chime' },
  { id: 'names', route: 'words-room', label: 'Her Words', sound: 'sparkle' },
  { id: 'way', route: 'draw-room', label: "Bear’s Road", sound: 'pop' },
  { id: 'ba', route: 'ba-house', label: "Ba’s House", sound: 'door' },
  { id: 'draw', route: 'draw-along', label: 'Drawing', sound: 'pop' },
  { id: 'doctor', route: 'clinic', label: "Doctor Rayna’s Clinic", sound: 'chime' },
].map(Object.freeze));

// Metadata for older invitations and saves. A saved address is never itself a Home door.
export const ALL_PLACES = Object.freeze([...HOME_PLACES, ...Object.entries({
  cat: 'cat-mystery', stories: 'story-room', music: 'next-music', boat: 'riverlight',
  garden: 'caterpillar', paint: 'studio', fire: 'fire-rescue', kitten: 'kitten',
  till: 'toy-till', icecream: 'ice-cream-shop',
}).map(([id, route]) => Object.freeze({ id, route }))]);

// x centre, foot, height, width. The friends are playing on the path itself.
function layout(w, h, spots) {
  const home = Object.fromEntries(Object.entries(spots).map(([key, [x, foot, h, w]]) =>
    [key, Object.freeze({ x, foot, h, w })]));
  return Object.freeze({ w, h, home: Object.freeze(home) });
}
export const PAGES = Object.freeze({
  wide: layout(1180, 820, {
    ba: [169,434,246,267], shop: [516,555,330,337], doctor: [889,404,253,231],
    draw: [165,753,228,202], names: [799,779,220,180], way: [1037,614,174,263],
    friends: [500,800,197,282],
  }),
  tall: layout(820, 1180, {
    ba: [146,498,214,232], shop: [407,769,290,296], doctor: [629,473,234,214],
    draw: [148,1050,229,203], names: [617,1086,234,190], way: [690,810,157,245],
    friends: [381,1147,205,269],
  }),
  phone: layout(390, 844, {
    ba: [72,326,121,132], shop: [191,514,184,188], doctor: [303,323,140,128],
    draw: [66,724,132,117], names: [309,755,148,120], way: [327,563,88,123],
    friends: [184,811,125,139],
  }),
  short: layout(844, 390, {
    ba: [126,215,142,154], shop: [360,260,177,181], doctor: [604,203,130,119],
    draw: [137,369,116,103], names: [564,370,118,96], way: [732,302,99,155],
    friends: [346,381,109,156],
  }),
});
export function pageFor(width, height) {
  const ratio = width / Math.max(1, height);
  if (ratio >= 1.75) return PAGES.short;
  if (ratio >= 1) return PAGES.wide;
  return ratio < .6 ? PAGES.phone : PAGES.tall;
}
export function placeOn(page, spot, width, height) {
  const scale = Math.min(width / page.w, height / page.h);
  const w = Math.max(64, spot.w * scale), h = Math.max(64, spot.h * scale);
  const x = Math.max(4, Math.min(width - w - 4, spot.x / page.w * width - w / 2));
  const y = Math.max(4, Math.min(height - h - 4, spot.foot / page.h * height - h));
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}
