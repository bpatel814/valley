// Spelling mode's funny endings, for the funny endings page (rayna/endings.html).
// When she writes a word that has one (js/data/drawing-gags.js WORD_GAGS), its painted
// picture comes in as before and then someone she loves does one silly thing with it.
// This lists every one, grouped by when she can meet it, read from the game's own data
// (the words she is offered, their pictures and their seasons), so a word given an
// ending later shows up here by itself. Pure: no screen, no storage
// (tests/endings-gallery.test.js runs it in Node).
import { WORD_GAGS, DRAWING_GAGS } from '../data/drawing-gags.js';
import { WORDS, CHRISTMAS_WORDS, JANUARY_WINTER_ART, wordsForProfile, displayWord } from '../data/words.js';
import { halloweenActive, christmasActive, uttarayanActive, seasonalArtKey, seasonalWordArtKey, seasonalBackgroundKey, valleyLandscape, seasonNow } from '../data/season.js';
import { endingTitle, whoName, pictureName } from './endings-data.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY = 86400000;
const christmasWords = new Set(CHRISTMAS_WORDS.map(entry => entry.word));
const jokeName = joke => String(joke || '').replace(/-/g, ' ');
const capital = text => text ? text[0].toUpperCase() + text.slice(1).toLowerCase() : '';

/** The word as she is offered it on this day (its picture for that day), or null when
 * it brings no ending that day: not offered, or (Christmas words in December) the
 * winter scene instead of a picture (js/world/word-alive.js). */
export function wordOnDay(word, date) {
  const s = {};
  const winter = christmasActive(s, date);
  const entry = wordsForProfile('rayna', halloweenActive(s, date), winter, uttarayanActive(s, date)).find(e => e.word === word);
  if (!entry) return null;
  if (christmasWords.has(word) && (winter || !JANUARY_WINTER_ART[word])) return null;
  return entry;
}

// Day numbers 0..365 of a plain year on which the word brings its ending.
function daysOf(word) {
  const days = [];
  for (let i = 0; i < 365; i++) if (wordOnDay(word, new Date(2026, 0, 1 + i))) days.push(i);
  return days;
}
const dayName = i => { const d = new Date(2026, 0, 1 + i); return `${MONTHS[d.getMonth()]} ${d.getDate()}`; };
function rangesText(days) {
  if (days.length >= 365) return 'All year.';
  if (!days.length) return 'Not offered to her at the moment.';
  const runs = [];
  for (const day of days) {
    const last = runs.at(-1);
    if (last && day === last[1] + 1) last[1] = day; else runs.push([day, day]);
  }
  // A run over New Year is one run.
  if (runs.length > 1 && runs[0][0] === 0 && runs.at(-1)[1] === 364) { runs.at(-1)[1] = runs[0][1]; runs.shift(); }
  return runs.map(([a, b]) => a === b ? dayName(a) : `${dayName(a)} to ${dayName(b)}`).join(', ') + '.';
}

/** The first day from `today` on which the word brings its ending (today if it does). */
function nextDay(word, today) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  for (let i = 0; i < 366; i++) {
    const date = new Date(start.getTime() + i * DAY);
    if (wordOnDay(word, date)) return date;
  }
  return null;
}

/** Which shelf of the page a word sits on, from the days it brings its ending. */
function shelfOf(days) {
  if (days.length >= 365) return { id: 'everyday', title: 'Every day' };
  if (!days.length) return { id: 'none', title: 'Not offered to her now' };
  const date = new Date(2026, 0, 1 + days[0]);
  if (days.every(i => halloweenActive({}, new Date(2026, 0, 1 + i)))) return { id: 'halloween', title: 'Halloween' };
  if (days.every(i => uttarayanActive({}, new Date(2026, 0, 1 + i)))) return { id: 'january', title: 'January' };
  return { id: 'days-' + days[0], title: MONTHS[date.getMonth()] };
}

/** The painted meadow behind the word on that day (as js/world/scene.js paints it):
 * an art key (Halloween's themed meadow) or a file. */
export function meadowBackground(date) {
  const seasonal = seasonalBackgroundKey('meadow', {}, date);
  return seasonal ? { key: seasonal } : { url: valleyLandscape('meadow', {}, date) || 'assets/art/final/bg/valley/garden.webp' };
}

const catalogue = new Map(WORDS.map((entry, index) => [entry.word, index]));
const sharedWith = id => Object.keys(DRAWING_GAGS).find(picture => DRAWING_GAGS[picture].some(gag => gag.id === id)) || null;

/**
 * Every spelling-mode ending in page order: shelves (every day first, then by which
 * comes soonest), each word in the game's own catalogue order.
 * Entry: { kind:'words', id, word, display, gag, shelf, group, title, meta, date, art, background, unicorn, when }.
 */
export function wordEndings({ gags = WORD_GAGS, today = seasonNow() } = {}) {
  const words = Object.keys(gags).filter(word => (gags[word] || []).some(gag => gag && typeof gag.id === 'string'))
    .sort((a, b) => (catalogue.get(a) ?? 1e3) - (catalogue.get(b) ?? 1e3) || a.localeCompare(b));
  const rows = words.map(word => {
    const days = daysOf(word);
    const date = nextDay(word, today) || today;
    const entry = wordOnDay(word, date);
    const art = entry?.art ? seasonalWordArtKey(entry.art, {}, date) : null;
    return { word, days, date, art, base: entry?.art || null, shelf: shelfOf(days), when: rangesText(days) };
  });
  const soon = row => row.shelf.id === 'everyday' ? -1 : row.shelf.id === 'none' ? 1e9 : Math.round((row.date - today) / DAY);
  const order = [...new Set(rows.slice().sort((a, b) => soon(a) - soon(b)).map(row => row.shelf.id))];
  const out = [];
  for (const shelf of order) {
    for (const row of rows.filter(r => r.shelf.id === shelf)) {
      const display = displayWord(row.word);
      for (const gag of gags[row.word]) {
        if (!gag || typeof gag.id !== 'string') continue;
        const shared = sharedWith(gag.id);
        out.push({
          kind: 'words', id: `word:${row.word}:${gag.id}`, word: row.word, display, gag,
          shelf: row.shelf.id, shelfTitle: row.shelf.title, when: row.when,
          group: capital(display), title: endingTitle(gag),
          meta: [whoName(gag.who), jokeName(gag.joke), shared ? `same joke as Draw along’s ${pictureName(shared)}` : ''].filter(Boolean).join(' · '),
          date: new Date(row.date.getTime()).toISOString(), art: row.art, baseArt: row.base,
          background: meadowBackground(row.date), winter: christmasActive({}, row.date),
          // The unicorn cheering beside it (in her Halloween costume in October).
          unicorn: seasonalArtKey('characters/unicorn_cheer', {}, row.date),
        });
      }
    }
  }
  return out;
}
