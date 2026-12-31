// Only rows this room owns or can change. Optional previews (yesterday's
// picture, another shop's customer, the party invitation) must not close it.
import db from '../state/db.js';

const writing = ['next:writing:v1', 'next:word-places:v1'];
const prayer = ['mandir:flowers:v1', 'mandir:puja:v1'];
const pictures = ['drawing-ladder:v1', 'drawing-gags:v1'];
const rooms = new Map(Object.entries({
  'corner-shop': ['next:shop-day:v1','next:own-hand:v1'],
  'draw-along': ['next:draw-along:v1', ...pictures],
  'draw-room': ['next:road:v1', 'next:draw:v1'],
  'words-room': ['next:her-words:v1', 'next:words-room:v1', 'meadow_word_labels:v1', ...writing, 'next:own-hand:v1'],
  'cat-mystery': ['next:cat-mystery:v1'],
  'fire-rescue': ['next:fire:v1'],
  kitten: ['next:kitten:v1'],
  clinic: ['next:clinic:v1'],
  'story-room': ['next:stories:v1'],
  'day-book': ['next:daybooks:v1'],
  'bridge-story':['next:story-box:v1'],
  'ba-house': ['next:ba:v1', ...prayer, 'next:mandir:v1', 'next:rangoli:v1'],
  'ba-roof': ['next:kites:v1', 'next:kite:v1', 'next:wind-kite:v1'],
  rangoli: ['next:rangoli:v1'],
  party: ['next:party:v1', 'next:party-kept:v1', 'next:party-spare:v1'],
  'ice-cream-shop': [
    'ice-cream-shop:v1', 'ice-cream-shop:memory:v1', 'ice-cream-shop:visit:v1',
    'ice-cream-shop:favorites:v1', 'next:icecream:v1', 'next:icecream:errand:v1',
  ],
  // A grown-up can still choose the earlier map and its additional activities.
  grandma: [...prayer, 'family_mural_draft'], treehouse: ['scrapbook'],
  bridge: ['bridgeDraftsV1', ...pictures], discovery: ['discovery', 'hide:memory:v1'],
  meadow: ['meadow_word_drafts:v1', 'meadow_word_labels:v1'],
  'play-stage': ['play-stage:current:v1'], picnic: ['picnic:v1'],
  'build-lab': ['buildLabV1'], 'water-garden': ['water-garden:v1'],
  'picture-post': ['picturePostV1'], 'toy-workshop': ['toy-workshop:v1'],
  'rolling-run': ['rolling-run:v1'], 'town-tracks': ['town-tracks:v1'],
  'animal-friends': ['animal-friends:v1'], 'river-run': ['river-run:v1'],
}));

// The old painting is a dependency only until the first save on the green.
const needsOldPainting = new WeakSet();
const hasShopDay = new WeakSet();
export function roomIsSleeping(id, io = db) {
  if (id === 'corner-shop' && !hasShopDay.has(io) &&
      ['next:shop','next:shop-numbers:v1'].some(key=>io.readLocked('kv',key))) return true;
  if (id === 'kitten' && needsOldPainting.has(io) && io.readLocked('kv', 'next:clinic:v1')) return true;
  return rooms.get(id)?.some(key => io.readLocked('kv', key)) ?? false;
}
export async function roomIsReadable(id, io = db) {
  if (!rooms.has(id)) return true;
  if (id === 'corner-shop') {
    try {
      const { readableDay } = await import('./business/save-day.js');
      if (!await readableDay(io,exists=>exists ? hasShopDay.add(io) : hasShopDay.delete(io))) return false;
      if (roomIsSleeping(id,io)) return false;
      await io.getStrict('kv','next:own-hand:v1');
      return !roomIsSleeping(id,io);
    } catch { return false; }
  }
  if (id === 'kitten') needsOldPainting.delete(io);
  if (roomIsSleeping(id, io)) return false;
  try {
    const [row] = await Promise.all(rooms.get(id).map(key => io.getStrict('kv', key)));
    if (id === 'kitten' && row === undefined) {
      needsOldPainting.add(io);
      await io.getStrict('kv', 'next:clinic:v1');
    }
    return !roomIsSleeping(id, io);
  } catch { return false; }
}

export function markSleepingDoors(host) {
  for (const door of host?.querySelectorAll?.('[data-room], [data-destination]') || []) {
    const asleep = roomIsSleeping(door.dataset.room || door.dataset.destination);
    if (asleep && !door.hasAttribute('data-sleeping')) {
      door.setAttribute('data-sleeping', '');
      door.setAttribute('aria-disabled', 'true');
      const badge = document.createElement('span');
      badge.className = 'sleeping-door';
      badge.setAttribute('aria-hidden', 'true');
      door.append(badge);
    } else if (!asleep && door.hasAttribute('data-sleeping')) {
      door.removeAttribute('data-sleeping');
      door.removeAttribute('aria-disabled');
      door.querySelector('.sleeping-door')?.remove();
    }
  }
}
