// Which Valley she comes home to: the usual map, or the new home (js/next/home.js).
// The choice lives in its own kv row, never in the old settings object, so an older
// build simply does not see it and every old save reads exactly as before.
import db from '../state/db.js';
import { savedWorld, temporaryDemo } from '../state/saved-world.js';
import { setHomeRoute } from '../world/router.js';

export const NEXT_HOME_KEY = 'next:home';
export const NEXT_HOME = 'next-home';
let on = false, asked = false;

/** The new home is Rayna's. Veer's own world and the temporary demo keep the map. */
export const nextHomeAvailable = (world = savedWorld, demo = temporaryDemo) => !demo && world.id !== 'veer';
export const nextHomeOn = () => on;
/** True once when the address itself asked for a Valley (?valley=new or ?valley=old). */
export const takeAsked = () => { const was = asked; asked = false; return was; };

const apply = value => { on = value === true && nextHomeAvailable(); setHomeRoute(on ? NEXT_HOME : 'map'); return on; };

export async function loadNextHome({ io = db, win = globalThis.window } = {}) {
  let row = null;
  // A failed read opens the usual map. It never blocks the game or writes anything.
  try { row = await io.get('kv', NEXT_HOME_KEY); } catch (_) { row = null; }
  apply(row?.on === true);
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
  try { await io.put('kv', NEXT_HOME_KEY, { v: 1, on, at: Date.now() }); }
  catch (error) { console.info('[next] choice kept for this visit only', error?.name); }
  return on;
}
