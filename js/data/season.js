// Grown-ups can open any season on any day (Grown-ups > Seasons). The pretend day
// lives in this browser's localStorage, never in her saves, and ends at midnight:
// tomorrow the real calendar is back without anyone remembering to switch it off.
// Every default date below asks seasonNow(), so callers that pass nothing follow it.
const PREVIEW_KEY = 'valley.seasonPreview';
const pad = n => String(n).padStart(2, '0');
export const dayKey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
function previewStore() { try { return globalThis.localStorage || null; } catch { return null; } }
let memo = { raw: undefined, parsed: null };
function savedPreview() {
  let raw = null;
  try { raw = previewStore()?.getItem(PREVIEW_KEY) ?? null; } catch { raw = null; }
  if (raw !== memo.raw) {
    let parsed = null;
    try { parsed = JSON.parse(raw || 'null'); } catch { parsed = null; }
    memo = { raw, parsed: parsed && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date) && typeof parsed.setOn === 'string' ? parsed : null };
  }
  return memo.parsed;
}
export function seasonPreview(real = new Date()) {
  const saved = savedPreview();
  if (!saved || !Number.isFinite(real?.getTime?.()) || saved.setOn !== dayKey(real)) return null;
  const [y, m, d] = saved.date.split('-').map(Number);
  const when = new Date(real.getTime());
  when.setFullYear(y, m - 1, d);
  return when.getMonth() === m - 1 ? { date: saved.date, when } : null;
}
export function seasonNow(real = new Date()) {
  return seasonPreview(real)?.when || real;
}
/** date: 'YYYY-MM-DD' to pretend, or null to return to the real calendar. */
export function setSeasonPreview(date, real = new Date()) {
  const store = previewStore();
  if (!store) return false;
  try {
    if (!date) { store.removeItem(PREVIEW_KEY); return true; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    store.setItem(PREVIEW_KEY, JSON.stringify({ date, setOn: dayKey(real) }));
    if (seasonPreview(real)) return true;
    store.removeItem(PREVIEW_KEY);
    return false;
  } catch { return false; }
}

// A small content flag, not a new save format. Boo Hollow itself is year-round.
export function halloweenActive(settings = {}, date = seasonNow()) {
  if (settings.halloweenOff === true || !Number.isFinite(date?.getTime?.())) return false;
  const month = date.getMonth(), day = date.getDate();
  return (month === 9 && day >= 15) || (month === 10 && day <= 3);
}

export function christmasActive(settings = {}, date = seasonNow()) {
  if (settings.christmasOff === true || !Number.isFinite(date?.getTime?.())) return false;
  return date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() === 1);
}

// The rooftop opens after the Christmas tree is put away and stays through January.
export function uttarayanActive(settings = {}, date = seasonNow()) {
  return Number.isFinite(date?.getTime?.()) && date.getMonth() === 0 && date.getDate() >= 2;
}

export function christmasArt(key) {
  return 'assets/art/final/christmas/' + key + '.webp';
}

// Snow lasts through February. December festivities have their own switch.
export function snowySeason(date = seasonNow()) {
  return [11, 0, 1].includes(date.getMonth());
}

export function valleyLandscape(region, preferences = {}, date = seasonNow()) {
  if (halloweenActive(preferences, date)) return null;
  if (christmasActive(preferences, date) && region === 'map') return christmasArt('valley-snow');
  if (snowySeason(date)) return 'assets/art/final/winter/bridge-snow.webp';
  return 'assets/art/final/bg/valley/garden.webp';
}

export function seasonHero(profile, settings = {}, date = seasonNow()) {
  return profile.id === 'rayna' && halloweenActive(settings, date)
    ? { art: 'halloween/rayna-trex-idle-v2', alt: 'Rayna in her pink T-rex costume', costume: true }
    : { art: profile.heroArt, alt: profile.heroAlt, costume: false };
}

// Explicit replacements only: family identities, child drawings and expression states
// retain their own artwork. Every lookup falls back if seasonal art cannot decode.
const HALLOWEEN_ART = Object.freeze({
  'characters/unicorn_happy': 'unicorn-happy',
  'characters/unicorn_happy_grey': 'unicorn-happy-grey',
  'characters/unicorn_cheer': 'unicorn-cheer',
  'characters/unicorn_cheer_grey': 'unicorn-cheer-grey',
  'characters/unicorn_sleepy': 'unicorn-sleepy',
  'characters/unicorn_sleepy_grey': 'unicorn-sleepy-grey',

  'characters/pip_happy': 'pip-happy',
  'characters/pip_cheer': 'pip-cheer',
  'characters/pip_sleepy': 'pip-sleepy',
  'characters/caterpillar_nibble': 'caterpillar-nibble',
  'characters/caterpillar_happy': 'caterpillar-happy',
  'characters/caterpillar_cheer': 'caterpillar-cheer',
  'characters/caterpillar_sleepy': 'caterpillar-sleepy',
  'characters/butterfly_open': 'butterfly-open',
  'characters/butterfly_closed': 'butterfly-closed',
  'stories/black-cat': 'cat',
  'props/wg-cat-resting-v1': 'cat-resting',
  'play-stage/backdrop': 'play-stage-background',

  'characters/pip_idle': 'pip',
  'characters/caterpillar_idle': 'caterpillar',
  'characters/unicorn_idle': 'unicorn',
  'characters/unicorn_idle_grey': 'unicorn-grey',
  'characters/discovery_idle': 'explore',
  'places/art': 'art',
  'places/together': 'together',
  'halloween/boo-hollow-background-v1': 'world',
});
export function seasonalArtKey(key, preferences = {}, date = seasonNow()) {
  return halloweenActive(preferences, date) && HALLOWEEN_ART[key]
    ? 'halloween/refresh/' + HALLOWEEN_ART[key] : key;
}
export function seasonalBackgroundKey(region, preferences = {}, date = seasonNow()) {
  if (!halloweenActive(preferences, date)) return null;
  const name = ({garden:'garden-background', meadow:'meadow-background', treehouse:'together-background'})[region] || 'world';
  return 'halloween/refresh/' + name;
}

// The seasonal title is a separate asset; original logos remain untouched.
export function seasonLogo(profile, preferences = {}, date = seasonNow()) {
  return profile.id === 'rayna' && halloweenActive(preferences, date)
    ? 'assets/art/final/halloween/refresh/title-rebuilt-v1.webp'
    : `assets/art/final/ui/${profile.logo}.webp`;
}

// Only Meadow's live word-picture UI uses these. Saved sticker identities do not.
const HALLOWEEN_WORD_ART = Object.freeze({
  'stickers/draw_cat':'cat', 'stickers/meadow_dog':'dog',
  'stickers/draw_caterpillar':'bug', 'stories/bee':'bee',
  'stickers/meadow_pig':'pig', 'stickers/meadow_cow':'cow',
});
export function seasonalWordArtKey(key, preferences = {}, date = seasonNow()) {
  return halloweenActive(preferences, date) && HALLOWEEN_WORD_ART[key]
    ? 'halloween/refresh/word-' + HALLOWEEN_WORD_ART[key] : key;
}

export function seasonLogoFallback(profile, preferences = {}, date = seasonNow()) {
  // If October's special title fails, the regular painting still works.
  return profile.id === 'rayna' && halloweenActive(preferences, date)
    ? `assets/art/final/ui/${profile.logo}.webp` : '';
}
