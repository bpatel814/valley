// The funny endings page's list (rayna/endings.html, js/parent/endings-gallery.js):
// every Draw along ending, grouped by picture in the game's own shelf order, read from
// the game's own data so endings added later show up by themselves. Pure: no screen,
// no storage (tests/endings-gallery.test.js runs it in Node).
import { DRAWING_GAGS } from '../data/drawing-gags.js';
import { DRAWINGS, HER_OWN_DRAWINGS, drawingById, drawingShelf } from '../data/drawings.js';
import { WINTER_DRAWINGS } from '../data/winter-drawings.js';
import { FAMILY_DRAWINGS } from '../data/family-drawings.js';
import { stories } from '../five/stories.js';

const NAMES = { daddy: 'Daddy', daddys: 'Daddy’s', dada: 'Dada', dadas: 'Dada’s', mama: 'Mama', mamas: 'Mama’s',
  ba: 'Ba', bas: 'Ba’s', hiralba: 'Hiral Ba', hiralbas: 'Hiral Ba’s', ishan: 'Ishan', ishans: 'Ishan’s',
  veer: 'Veer', veers: 'Veer’s', rayna: 'Rayna', raynas: 'Rayna’s', chellar: 'Chellar', chellars: 'Chellar’s' };
/** The rung an ending first comes on (`from` on the gag), in words. */
export const RUNGS = ['', 'from the dots rung', 'from the copy rung', 'by heart only'];

/** "dada-wears-stockings-on-ears" -> "Dada wears stockings on ears" (a `title` in the data wins). */
export function endingTitle(gag) {
  if (typeof gag?.title === 'string' && gag.title.trim()) return gag.title.trim();
  const words = String(gag?.id || '').split('-').filter(Boolean).map(word => NAMES[word] || word);
  const text = words.join(' ');
  return text ? text[0].toUpperCase() + text.slice(1) : 'An ending';
}
export const whoName = id => NAMES[id] || (id ? id[0].toUpperCase() + id.slice(1) : '');
const capital = text => text ? String(text)[0].toUpperCase() + String(text).slice(1) : '';
export const pictureName = id => capital(drawingById(id)?.label || id);
const jokeName = joke => String(joke || '').replace(/-/g, ' ');

/** The pictures with endings, in the game's shelf order, grouped as she meets them. */
export function drawAlongShelves(gags = DRAWING_GAGS) {
  const has = id => (gags[id] || []).length > 0;
  const own = HER_OWN_DRAWINGS.slice();
  const july = drawingShelf({}, new Date(2026, 6, 15)).map(item => item.id);
  const christmasShelf = drawingShelf({}, new Date(2026, 11, 20)).map(item => item.id).filter(id => !own.includes(id));
  const winter = new Set(WINTER_DRAWINGS.map(item => item.id));
  const lastWinter = christmasShelf.reduce((at, id, i) => winter.has(id) ? i : at, -1);
  // The star joins the winter row. The snack pair stays on Every day.
  const christmas = christmasShelf.slice(0, lastWinter + 1).filter(id => winter.has(id) || id === 'star');
  const halloween = drawingShelf({}, new Date(2026, 9, 31)).map(item => item.id).filter(id => !july.includes(id) && !own.includes(id));
  const family = FAMILY_DRAWINGS.map(item => item.id).filter(id => !own.includes(id));
  const placed = new Set([...own, ...christmas, ...halloween, ...family]);
  const everyday = july.filter(id => !placed.has(id));
  everyday.forEach(id => placed.add(id));
  // Anything new that no shelf above holds still shows, at the end.
  const other = [...DRAWINGS.map(item => item.id), ...Object.keys(gags)].filter((id, i, all) => all.indexOf(id) === i && !placed.has(id));
  return [
    { id: 'own', title: 'Her own', note: 'All year, first on every shelf.', ids: own },
    { id: 'christmas', title: 'Christmas', note: 'December.', ids: christmas },
    { id: 'everyday', title: 'Every day', note: 'All year. Milk and cookies open the second page.', ids: everyday },
    { id: 'family', title: 'Family shelf', note: 'Arrives January 2.', ids: family },
    { id: 'halloween', title: 'Halloween', note: 'October 15 to November 3.', ids: halloween },
    { id: 'other', title: 'Other pictures', note: '', ids: other },
  ].map(shelf => ({ ...shelf, pictures: shelf.ids.filter(has), bare: shelf.ids.filter(id => !has(id) && drawingById(id)) }))
    .filter(shelf => shelf.pictures.length || shelf.bare.length);
}

/**
 * The little-stage story an ending plays as in her game, or '' for the older player.
 * Draw along hands the Dec 15 remakes (star, balloon, cookie, stocking, gingerbread) and
 * the outdoor four (jingle hat, pinecone, jacket, gloves) to js/five/game.js; every
 * other ending still plays through js/world/drawing-gag.js. The game decides by the
 * picture (js/world/screens/bridge.js `remakes` and `outdoor`); this page decides by
 * the ending's own play key, and tests/endings-gallery.test.js holds the two together.
 */
export const storyKey = gag => (typeof gag?.play === 'string' && Object.hasOwn(stories, gag.play) ? gag.play : '');
/** True when that story stops and waits for a tap part-way (Mama's pancake flip). */
export const storyWaits = gag => !!stories[storyKey(gag)]?.scene.waitAt;

/** Every Draw along ending as a flat list, in page order. */
export function drawAlongEntries(gags = DRAWING_GAGS) {
  const out = [];
  for (const shelf of drawAlongShelves(gags)) {
    for (const pictureId of shelf.pictures) {
      for (const gag of gags[pictureId]) {
        if (!gag || typeof gag.id !== 'string') continue;
        const from = Number.isInteger(gag.from) && gag.from > 0 ? Math.min(3, gag.from) : 0;
        out.push({ kind: 'draw', id: gag.id, gag, pictureId, shelf: shelf.id, group: pictureName(pictureId),
          title: endingTitle(gag), meta: [whoName(gag.who), jokeName(gag.joke)].filter(Boolean).join(' · '), from });
      }
    }
  }
  return out;
}

/** Each kind of ending as the page names it (its tabs, and the copied picks). */
export const KIND_NAMES = Object.freeze({ draw: 'Draw along', words: 'Spelling', names: 'Name writing' });

/** The text he pastes into a chat: his funny and not-funny picks, each with its id. */
export function picksText(entries, marks = {}, build = '') {
  const funny = entries.filter(e => marks[e.id] === 'funny');
  const not = entries.filter(e => marks[e.id] === 'not');
  const line = e => `- ${KIND_NAMES[e.kind] || KIND_NAMES.draw}, ${e.group}: ${e.title} [${e.id}]`;
  const out = [`Funny endings: my picks (${funny.length + not.length} of ${entries.length} marked)`];
  if (funny.length) out.push('', `😂 Funny (${funny.length})`, ...funny.map(line));
  if (not.length) out.push('', `😐 Not funny (${not.length})`, ...not.map(line));
  out.push('', `Not marked yet: ${entries.length - funny.length - not.length}`);
  if (build) out.push(`Game build ${build}`);
  return out.join('\n');
}
