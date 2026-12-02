import { paintedPoses } from './people-poses.js';

const root = 'assets/art/final/';
const family = [
  ['mama', 'Mama', 'family_adult1_idle', 'family-cheer/celebrate_mommy'],
  ['daddy', 'Daddy', 'family_adult2_idle', 'family-cheer/celebrate_daddy'],
  ['dada', 'Dada', 'family_grandpa_idle', 'family-cheer/celebrate_grandpa'],
  ['hiralba', 'Hiral Ba'],
  ['ba', 'Ba', 'family_grandma_idle', 'family-cheer/celebrate_ba'],
  ['veer', 'Veer', 'veer_idle', 'characters/veer_cheer'],
  ['ishan', 'Ishan', 'family_ishan_idle', 'family-cheer/celebrate_ishan'],
  ['rayna', 'Rayna', 'family_child1_idle', 'family-cheer/celebrate_rayna'],
];

export const PEOPLE = Object.freeze(family.map(([id, name, oldStanding, cheerArt]) =>
  Object.freeze({
    id, name, word: name.replace(/ /g, '').toUpperCase(),
    standing: oldStanding ? root + 'characters/' + oldStanding + '.webp' : root + 'people/' + id + '/standing.webp',
    cheer: root + (cheerArt || 'people/' + id + '/cheer') + '.webp',
  })));

const byId = new Map(PEOPLE.map(person => [person.id, person]));

export function personPose(id, pose = 'standing') {
  const person = byId.get(id);
  if (!person) return null;
  if (paintedPoses[id]?.includes(pose)) return root + 'people/' + id + '/' + pose + '.webp';
  return ['cheer', 'opening-gift', 'giggle'].includes(pose) ? person.cheer : person.standing;
}

export const TOYS = Object.freeze([
  { id: 'bear', name: 'Bear', art: root + 'hide/plush_bear_idle.webp' },
  { id: 'unicorn-kitty', name: 'Unicorn Kitty', art: root + 'hide/plush_unicorn_kitty_idle.webp' },
  { id: 'chellar', name: 'Chellar', art: root + 'stories/black-cat.webp' },
  { id: 'spider', name: 'Squishy Spider', art: root + 'hide/squishy_spider_idle.webp' },
  { id: 'pip', name: 'Pip', art: root + 'characters/pip_idle.webp' },
]);
