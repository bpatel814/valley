// Which Valley she comes home to: the usual map, or the new home (js/next/home.js).
// The everyday one is set in js/next/everyday.js. A choice made here on this iPad lives in
// its own kv row, never in the old settings object, so an older build simply does not see
// it and every old save reads exactly as before.
//
// Only a choice to be somewhere OTHER than the everyday Valley counts, and only while that
// Valley is still the everyday one. `first` in the row says which was. So a tap on "Old
// Valley" back when the new one was an extra does not hold her in the old one after the
// switch, and a tap back to the new one does not hold her there if the switch is undone.
import db from '../state/db.js';
import settings from '../state/settings.js';
import { savedWorld, temporaryDemo } from '../state/saved-world.js';
import { setHomeRoute } from '../world/router.js';
import { NEW_VALLEY_FIRST } from './everyday.js';

export const NEXT_HOME_KEY = 'next:home';
export const NEXT_HOME = 'next-home';
let on = false, asked = false, everyday = NEW_VALLEY_FIRST;

/** The new home is Rayna's. Veer's own world and the temporary demo keep the map. */
export const nextHomeAvailable = (world = savedWorld, demo = temporaryDemo) => !demo && world.id !== 'veer';
export const nextHomeOn = () => on;
/** True when the new Valley is where she lands unless somebody chose otherwise. */
export const newValleyFirst = () => everyday;
/** Pure: where the row and the switch put her. `child` matters only in the shared world. */
export function landsInNew(row, first = NEW_VALLEY_FIRST, child = 'rayna') {
  if (!first) return row?.on === true && !row.first;
  return row?.first ? row.on !== false : row?.on === true || child !== 'veer';
}
/** True once when the address itself asked for a Valley (?valley=new or ?valley=old). */
export const takeAsked = () => { const was = asked; asked = false; return was; };

const apply = value => { on = value === true && nextHomeAvailable(); setHomeRoute(on ? NEXT_HOME : 'map'); return on; };

/** Reads the choice. Settings are loaded first: they say whose shared world this is. */
export async function loadNextHome({ io = db, win = globalThis.window, first = NEW_VALLEY_FIRST } = {}) {
  everyday = first === true;
  let row = null;
  // A failed read opens the everyday Valley. It never blocks the game or writes anything.
  try { row = await io.get('kv', NEXT_HOME_KEY); } catch (_) { row = null; }
  apply(landsInNew(row, everyday, settings.get()?.valleyProfile));
  try {
    const url = new URL(win.location.href), want = url.searchParams.get('valley');
    if (want === 'new' || want === 'old') {
      url.searchParams.delete('valley');
      win.history.replaceState(win.history.state, '', url.href);
      asked = true;
      await setNextHome(want === 'new', { io });
    }
  } catch (_) { /* no address to read */ }
  return on;
}

export async function setNextHome(value, { io = db } = {}) {
  apply(value === true);
  try { await io.put('kv', NEXT_HOME_KEY, { v: 1, on, at: Date.now(), ...(everyday ? { first: true } : {}) }); }
  catch (error) { console.info('[next] choice kept for this visit only', error?.name); }
  return on;
}
