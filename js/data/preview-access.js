// Temporary home-play restriction requested by Balk. Revert by changing ONLY
// this value to false, then run python tools/version_modules.py and refresh.
// This never rewrites saved parent settings, drawings, or activity progress.
export const DRAWING_ONLY_PREVIEW = false;

const PAUSED_ROUTES = new Set([
  'stories', 'studio', 'bridge', 'discovery', 'treehouse', 'grandma', 'play-stage',
]);

// A door can have both an old and a new address. Keep this separate from
// family switches and save lists so resting a room never changes either.
const RESTING = new Set([
  'toy-till', 'doctor', 'caterpillar', 'garden', 'riverlight', 'stowaway',
  'next-music', 'piano', 'music-band', 'studio', 'stories', 'ice-cream-shop',
  'cat-mystery', 'animal-friends', 'story-room', 'fire-rescue',
  'party', 'day-book', 'moonpath',
]);

// Shared by the shelf and callers. TALES remains the full save vocabulary.
export const SHOWN = Object.freeze([]);

export function isPreviewRouteEnabled(route) {
  if (RESTING.has(route)) return false;
  return !DRAWING_ONLY_PREVIEW || !PAUSED_ROUTES.has(route);
}
