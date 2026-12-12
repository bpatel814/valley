// Only authored surprises appear on the judging page. A toy is still
// playable beside each scene, and old plain tags replay from her shelf.
import { NAME_ACTS } from '../data/name-acts.js';
import { PEOPLE } from '../data/people.js';
import { nameGift } from '../world/name-gifts.js';
import { mountArrival } from '../world/word-alive.js';
import { christmasActive } from '../data/season.js';

export function nameEndings({ people = PEOPLE, editions = Infinity } = {}) {
  const out = [];
  for (const person of people) {
    for (const [edition, act] of NAME_ACTS[person.id].entries()) {
      if (edition >= editions) break;
      out.push({ kind:'names', id:'name-' + person.id + '-act-' + act.id, nameAct:act.id,
        person:person.id, word:person.word, edition, gift:nameGift(person, edition)[0],
        group:person.name, title:act.title, meta:'Name surprise ' + (edition + 1) });
    }
  }
  return out;
}

/** Mount one name writing ending in a fresh little screen. live: motion and sound. */
export function mountNameEnding(entry, { live = false, quick = false, sound = () => {}, scene = '' } = {}) {
  const screen = document.createElement('div');
  screen.className = 'ep-screen ep-screen--names';
  if (scene) screen.style.backgroundImage = `url("${scene}")`;
  const host = document.createElement('div');
  host.className = 'ep-names-host meadow';
  screen.append(host);
  let on = true;
  const picture = document.createElement('img');
  picture.alt = ''; picture.draggable = false;
  const tag = word => {
    const label = document.createElement('div');
    label.className = 'meadow-ink-label ep-name-tag';
    label.textContent = String(word || '').replace(/^HIRALBA$/, 'HIRAL BA');
    return label;
  };
  const arrival = mountArrival({
    word: entry.word, picture, ink: tag(entry.word), reduced: () => !live, sound: live ? sound : () => {},
    // No snapshots: her small name tags under the friends need her own letters.
    active: () => on && screen.isConnected, winter: christmasActive({}), edition: entry.edition,
    snapshots: null, labels: { [entry.word]: { nameAct:entry.nameAct, giftEdition:entry.edition, updatedAt:0 } },
    inkLabel: word => tag(word), speak: () => {}, fresh: false, plays: {},
  });
  host.append(arrival.element);
  arrival.enter();
  if (!live) {
    // The still: skip the walk-in and unwrap, straight to the gift on the person. The
    // tap stays on the person (it must not reach the card it sits in) and the still
    // takes no touches of its own.
    screen.inert = true;
  }
  if (!live || quick) {
    const visitor = arrival.element.querySelector('.word-alive__visitor');
    setTimeout(() => { if (on) visitor?.dispatchEvent(new MouseEvent('click', { bubbles: false, cancelable: true, detail: 1 })); }, 60);
  }
  // Stopping leaves the picture where it is: every timer in the scene asks active().
  return { screen, stop() { on = false; } };
}
