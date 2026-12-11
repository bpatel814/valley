// The funny endings page (rayna/endings.html) maps js/state/saved-world.js here.
// The real module remembers which child's world a Home Screen copy last opened, as
// soon as it loads; this one names no child's world and remembers nothing, so the
// page cannot change where her game opens. Same names as js/state/saved-world.js
// (tests/endings-gallery.test.js keeps them in step).

export const temporaryDemo = true;
export const SAVED_WORLDS = Object.freeze({
  shared: Object.freeze({ id: 'shared', label: 'Shared earlier play', database: 'rainbow-valley', profile: null }),
  rayna: Object.freeze({ id: 'rayna', label: 'Rayna’s saved world', database: 'rainbow-valley-rayna', profile: 'rayna' }),
  veer: Object.freeze({ id: 'veer', label: 'Veer’s saved world', database: 'rainbow-valley-veer', profile: 'veer' }),
});
export const HOME_SCREEN_WORLD_KEY = 'valley:home-screen-world:v1';
export const savedWorld = Object.freeze({ id: 'demo', label: 'Funny endings page', database: null, profile: null });

export function savedWorldFromSearch() { return savedWorld; }
export function launchedFromHomeScreen() { return false; }
export function rememberHomeScreenWorld() { return false; }
export function savedWorldLink(href) { return String(href); }
export function savedWorldStorageKey(legacyKey) { return legacyKey + ':endings-page'; }
export function checkBackupWorld() {
  throw Object.assign(new Error('The funny endings page has no saved world.'), { code: 'backup-world-invalid' });
}
