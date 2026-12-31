// Ba's house: what a word does. She sticks a tag she wrote on somebody and they become
// it. A family name does something else: that person comes in. Pure data, no page needed.
import { WORDS } from '../../data/words.js';
import { GINTI } from '../../data/ba-phrases.js';

const ART = 'assets/art/final/', FAMILY = Object.freeze(['dada', 'ba', 'mama', 'daddy', 'hiralba', 'veer', 'ishan']);
// How each person does it. `all` is for anybody without a pose of their own.
// `ride`: the picture stands in front and carries them. `over`: above the head. `beside`: next to them.
const DO = {
  BAT: { sound:'whoosh', move:'float', all:'looking', prop:['next/words/bat','beside'] },
  RAT: { sound:'patter', move:'wobble', all:'looking', prop:['next/words/rat','beside'] },
  MAT: { sound:'whoosh', move:'ride', all:'looking', prop:['next/words/mat','ride'] },
  CAT: { sound: 'meow', move: 'prowl', dada: 'cat', ba: 'scratch', mama: 'lion', daddy: 'lick', all: 'counting', prop: ['riverlight/cat-sit', 'beside'] },
  CHELLAR: { sound: 'purr', move: 'prowl', dada: 'cat', ba: 'scratch', mama: 'lion', daddy: 'lick', all: 'looking', prop: ['riverlight/cat-sit', 'beside'] },
  DOG: { sound: 'woof', move: 'wag', dada: 'cat', ba: 'scratch', mama: 'leash', daddy: 'cow', veer: 'chasing', all: 'looking', prop: ['stickers/meadow_dog', 'beside'] },
  BEAR: { sound: 'roar', move: 'wobble', dada: 'snowman', ba: 'scratch', mama: 'lion', daddy: 'found-bear', veer: 'antlers', all: 'cheer' },
  UNICORNKITTY: { sound: 'sparkle', move: 'float', dada: 'fairy', ba: 'garba', mama: 'unicorn', daddy: 'horn', hiralba: 'tutu', veer: 'antlers', all: 'cheer', prop: ['hide/plush_unicorn_kitty_idle', 'beside'] },
  BEE: { sound: 'buzz', move: 'buzz', dada: 'fairy', ba: 'flap', daddy: 'wings', hiralba: 'tutu', veer: 'jumprope', all: 'cheer', prop: ['stories/bee', 'over'] },
  BUG: { sound: 'buzz', move: 'buzz', dada: 'fairy', ba: 'flap', mama: 'snail', daddy: 'wings', hiralba: 'tutu', veer: 'jumprope', all: 'cheer' },
  PIG: { sound: 'oink', move: 'wobble', dada: 'puff', all: 'tasting', prop: ['stickers/meadow_pig', 'beside'] },
  COW: { sound: 'moo', move: 'ride', daddy: 'cow', all: 'cheer', prop: ['stickers/meadow_cow', 'ride'] },
  BUS: { sound: 'beep', move: 'ride', mama: 'drive', daddy: 'row', all: 'cheer', prop: ['stickers/meadow_bus', 'ride'] },
  TREE: { sound: 'drip', move: 'sway', dada: 'water', ba: 'hang', mama: 'tree', daddy: 'tada', hiralba: 'tada', all: 'cheer', prop: ['christmas/tree', 'beside'] },
  KITE: { sound: 'whoosh', move: 'float', dada: 'kite-flying', ba: 'rocket', all: 'cheer', prop: ['marks/kite', 'over'] },
  SKY: { sound: 'whoosh', move: 'float', dada: 'fairy', ba: 'rocket', daddy: 'wings', hiralba: 'tutu', veer: 'jumprope', all: 'cheer', prop: ['home/cloud-east', 'over'] },
  WIND: { sound: 'whoosh', move: 'spin', dada: 'sneeze', ba: 'top', mama: 'sneeze', daddy: 'twohead', hiralba: 'sweep', all: 'cheer' },
  SNOW: { sound: 'snow', move: 'sway', dada: 'snowman', ba: 'garba', hiralba: 'warm', all: 'cheer', prop: ['christmas/snow', 'over'] },
  SUN: { sound: 'twinkle', move: 'sway', dada: 'snowman', mama: 'crown', daddy: 'proud', hiralba: 'tada', all: 'cheer', prop: ['stickers/draw_sun', 'over'] },
  STAR: { sound: 'twinkle', move: 'float', dada: 'fairy', mama: 'crown', daddy: 'tada', hiralba: 'tada', all: 'cheer', prop: ['christmas/star', 'over'] },
  HAT: { sound: 'boing', move: 'wobble', dada: 'balance', ba: 'head-carry', mama: 'crown', daddy: 'duck', veer: 'fire', all: 'cheer', prop: ['stories/hat', 'over'] },
  BELL: { sound: 'mandir_bell', move: 'sway', dada: 'dandiya', ba: 'dhol', mama: 'trumpet', daddy: 'phone', veer: 'xylo', all: 'cheer', prop: ['music-band/bell-v1', 'beside'] },
  GIFT: { sound: 'unwrap', move: 'wobble', all: 'opening-gift' },
  SANTA: { sound: 'hoho', move: 'wobble', all: 'christmas-wave', prop: ['christmas/santa-sack', 'beside'] },
  CANDY: { sound: 'munch', move: 'wobble', all: 'tasting' },
  BOO: { sound: 'halloween_boo', move: 'sway', dada: 'hide', mama: 'boo', daddy: 'boothands', all: 'counting', prop: ['halloween/friendly-ghost-word', 'over'] },
  GHOST: { sound: 'halloween_boo', move: 'float', dada: 'hide', mama: 'boo', daddy: 'boothands', all: 'counting', prop: ['halloween/friendly-ghost-word', 'over'] },
  PUMPKIN: { sound: 'boing', move: 'ride', all: 'cheer', prop: ['halloween/pumpkin-paper-v1-runtime', 'ride'] },
  RAYNA: { sound: 'laugh_rayna', move: 'wobble', dada: 'baby', ba: 'top', mama: 'sack', daddy: 'tickle', hiralba: 'cape', veer: 'jumprope', ishan: 'rabbit', all: 'cheer' },
};
/** Names of family who are not in the room yet: writing one brings them. */
export const COMES = Object.freeze({ MAMA: 'mama', MOM: 'mama', DADDY: 'daddy', DAD: 'daddy', MASA: 'daddy', VEER: 'veer', ISHAN: 'ishan', HIRALBA: 'hiralba' });
export const HERE = Object.freeze({ BA: 'ba', DADA: 'dada' });
export const HOSTS = Object.freeze(['dada', 'ba']);
export { FAMILY };
const CHEER = { hiralba: 'cheer' }; // everybody else cheers with arms up in the kite pose
const NOT_PAINTED = { 'ishan/counting': 'looking' };
/** Painted poses are not all drawn at one size. 1 is standing height; measured from the paintings. */
export const POSE_SIZE = Object.freeze({ 'dada/baby': 1.12, 'mama/sack': 1.09, 'hiralba/cape': 1.03, 'veer/jumprope': 0.91, 'ishan/rabbit': 0.56, 'dada/cat': 0.8, 'mama/lion': 1.10, 'veer/counting': 0.76, 'ishan/looking': 0.58, 'mama/crown': 1.27, 'hiralba/tada': 1.05, 'veer/kite-cheer': 0.75, 'ishan/kite-cheer': 0.57, 'daddy/cow': 0.92, 'hiralba/looking': 1.03, 'hiralba/look-up': 1.22, 'veer/chasing': 0.74, 'dada/balance': 1.34, 'ba/head-carry': 1.27, 'veer/fire': 0.8, 'dada/fairy': 1.18, 'mama/snail': 0.68, 'daddy/wings': 1.36, 'hiralba/tutu': 1.03, 'veer/tasting': 0.74, 'ishan/tasting': 0.56, 'daddy/row': 1.05, 'dada/hide': 1.03, 'ba/counting': 1.03, 'mama/boo': 1.04, 'daddy/boothands': 1.03, 'veer/antlers': 0.75, 'daddy/horn': 1.07, 'veer/looking': 0.76, 'dada/water': 1.03, 'ba/hang': 1.12, 'mama/tree': 1.27, 'daddy/tada': 1.27, 'dada/christmas-wave': 1.03, 'ba/christmas-wave': 1.03, 'mama/christmas-wave': 1.03, 'daddy/christmas-wave': 1.03, 'hiralba/christmas-wave': 1.03, 'veer/christmas-wave': 0.76, 'ishan/christmas-wave': 0.58, 'dada/opening-gift': 1.03, 'ba/opening-gift': 1.03, 'mama/opening-gift': 1.04, 'daddy/opening-gift': 1.03, 'hiralba/opening-gift': 1.03, 'veer/opening-gift': 0.76, 'ishan/opening-gift': 0.58, 'veer/xylo': 0.85, 'hiralba/warm': 0.94, 'ba/rocket': 0.87, 'dada/sneeze': 1.16 });
export const poseArt = (who, pose) => ART + 'people/' + who + '/' + pose + '.webp';
export function poseFor(who, name) {
  const pose = name === 'cheer' ? CHEER[who] || 'kite-cheer' : name;
  return NOT_PAINTED[who + '/' + pose] || pose;
}

/** What her tag does on this person. */
export function whatHappens(word, who) {
  if (HERE[word]) return HERE[word] === who ? { kind: 'theirs' } : { kind: 'pass', to: HERE[word] };
  if (COMES[word]) return COMES[word] === who ? { kind: 'theirs' } : { kind: 'comes', guest: COMES[word] };
  const row = DO[word]; if (!row || !FAMILY.includes(who)) return null;
  const pose = poseFor(who, row[who] || row.all), own = !!row[who], [prop, at] = row.prop || [];
  // Somebody with a real pose for a cow or a bus does it themselves and rides nothing.
  const carried = at === 'ride' && own;
  return { kind: 'become', pose, art: poseArt(who, pose), size: POSE_SIZE[who + '/' + pose] || 1, sound: row.sound,
    move: carried ? 'wobble' : row.move, prop: prop && !carried ? ART + prop + (prop.endsWith('word') ? '.svg' : '.webp') : null, at: prop && !carried ? at : null };
}
export const canDo = word => !!(HERE[word] || COMES[word] || DO[word]);
export const POWER_WORDS = Object.freeze(WORDS.map(w => w.word).filter(canDo));

// Short words with the biggest surprises first. MAMA early: writing it brings her in.
const NEXT = ['COW', 'BEE', 'MAMA', 'BUS', 'DOG', 'TREE', 'PIG', 'KITE', 'HAT', 'CAT', 'DADDY', 'SNOW', 'STAR', 'BUG', 'SUN', 'BEAR', 'VEER', 'BELL', 'WIND', 'GIFT', 'ISHAN', 'SKY'];
/** The word the blank tag asks her for: one that will do something new here. */
export const nextWord = written => NEXT.find(w => !written.includes(w)) || null;

/** Which tags lie on the rug: the ones on nobody, newest writing first, a few at a time. */
export function tagsOut(words, worn, turn = 0, room = 3) {
  const free = words.filter(w => canDo(w) && !worn.includes(w));
  if (free.length <= room) return free;
  const from = (turn * room) % free.length;
  return Array.from({ length: room }, (_, i) => free[(from + i) % free.length]);
}

export { GINTI };
export const TORAN = GINTI.length;
/** Where the nth flower hangs on its thread, in hundredths of the toran's box. */
export function toranSpot(i, count = TORAN) {
  const x = (i + .5) / count, swag = 1 - (2 * ((x * 2) % 1) - 1) ** 2;
  return { x: x * 100, y: 12 + swag * 62 };
}
