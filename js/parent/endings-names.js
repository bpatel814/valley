// Name writing's funny endings for the funny endings page (rayna/endings.html).
// When she writes a family name, a parcel comes for that person and they do something
// silly with the gift inside (js/world/name-gifts.js). Which gift and which trick come
// depends on how many times she has written that name (the "edition"), so the list here
// is each person's distinct endings, each shown with the first edition that brings it:
// the new surprises, then their own gift, painted tricks and classic gifts.
// The scene is the game's own (js/world/word-alive.js mountArrival); her written name
// is a stand-in tag, since her letters live only on her iPad.
import { NAME_ACTS } from '../data/name-acts.js';
import { PEOPLE } from '../data/people.js';
import { nameGift, nameGiftTrick } from '../world/name-gifts.js';
import { mountArrival } from '../world/word-alive.js';
import { christmasActive } from '../data/season.js';

const EDITIONS = 96;           // eight full decks of twelve gifts
const NAMES_PER = { mama: 'Mama', daddy: 'Daddy', dada: 'Dada', hiralba: 'Hiral Ba', ba: 'Ba', veer: 'Veer', ishan: 'Ishan', rayna: 'Rayna' };
// What each painted trick does with the gift, in words (js/world/name-gifts.js paintedTricks).
const TRICKS = {
  sneeze: 'on the nose, sneezed off', puff: 'blown away', mustache: 'as a mustache', slippers: 'on the foot',
  proud: 'under the chin', smooch: 'kissed', phone: 'as a phone', dunk: 'dunked', tada: 'as earrings',
  sweep: 'as a broom', scratch: 'as a back scratcher', crosseyed: 'on the nose, cross-eyed', sing: 'as a microphone',
  juggle: 'juggled', reach: 'reached for', hug: 'hugged',
};
// "Blow on the cocoa" -> "cocoa", "Try on the star glasses" -> "star glasses".
const giftWord = action => String(action || '').split(/\bthe\b/i).pop().trim() || 'gift';

/** Every name writing ending, in page order: { kind:'names', id, person, edition, gift, trick, ... }. */
export function nameEndings({ people = PEOPLE, editions = EDITIONS } = {}) {
  const out = [];
  for (const person of people) {
    // Show a new player's first cycle, then all the ordinary parcel tricks
    // still available on a tap. A gallery entry selects its own exact replay.
    for (const [edition, act] of NAME_ACTS[person.id].entries()) {
      if (edition >= editions) break;
      out.push({ kind:'names', id:'name-' + person.id + '-act-' + act.id, nameAct:act.id,
        person:person.id, word:person.word, edition, gift:nameGift(person, edition)[0],
        group:person.name, title:act.title, meta:'Name surprise ' + (edition + 1) });
    }
    const [own] = nameGift(person, 0);
    const seen = new Set();
    const mine = [];
    for (let edition = 0; edition < editions; edition++) {
      const [key, action] = nameGift(person, edition);
      const trick = nameGiftTrick(person.id, key, edition);
      const kind = key === own ? 'own' : trick ? 'trick-' + trick[0] : 'classic-' + key;
      if (seen.has(kind)) continue;
      seen.add(kind);
      const who = NAMES_PER[person.id] || person.name;
      const gift = giftWord(action);
      const what = kind === 'own' ? `${who}’s own gift: the ${gift}`
        : trick ? `${who}: the ${gift} ${TRICKS[trick[0]] || trick[0].replace(/-/g, ' ')}`
        : `${who} wears the ${gift}`;
      mine.push({ kind: 'names', id: `name-${person.id}-${kind}`, person: person.id, word: person.word, edition, gift: key,
        trick: trick ? trick[0] : kind === 'own' ? 'own' : 'classic', group: who, title: what,
        meta: `${ordinal(edition + 1)} parcel for ${who}` });
    }
    // Their own gift, then tricks, then the classic way: the order the joke gets sillier.
    const rank = entry => entry.trick === 'own' ? 0 : entry.trick === 'classic' ? 2 : 1;
    out.push(...mine.sort((a, b) => rank(a) - rank(b) || a.edition - b.edition));
  }
  return out;
}
function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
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
