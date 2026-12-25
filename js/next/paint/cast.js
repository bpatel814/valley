import { laughFor } from '../../audio/room-sounds.js';
// cast.js - who comes to ride on her lines. Everybody here is already in the game; this only
// says which of their pictures is for sitting, for going fast, for the air, and for afterwards.
const T = 'next/';
const one = (id, name, sit, go, air, more = {}) => Object.freeze({ id, name, sit, go, air, dizzy: more.dizzy || go, voice: more.voice || laughFor(id), big: more.big || 1, sat: more.sat ?? 1, faces: more.faces || '', wait: more.wait || go });
export const CAST = Object.freeze([
  one('bear', 'Bear', T + 'party/bear-peek', T + 'clinic/bear-well', T + 'party/bear-fly', { voice: 'chuckle', dizzy: T + 'party/bear-asleep' }),
  one('daddy', 'Daddy', 'people/daddy/row', 'people/daddy/row', 'people/daddy/kite-cheer', { big: 1.12, dizzy: 'people/daddy/tada', wait: 'people/daddy/kite-cheer' }),
  one('chellar', 'Chellar', T + 'clinic/chellar-well', T + 'clinic/chellar-well', T + 'cat/held-chellar', { voice: 'meow', dizzy: T + 'shop/chellar-roll' }),
  one('ba', 'Ba', 'people/ba/clapping', 'people/ba/flap', 'people/ba/rocket', { big: 1.2, faces: 'air', wait: 'people/ba/kite-cheer' }),
  one('kitty', 'Unicorn Kitty', T + 'unicorn-kitty-stand', T + 'unicorn-kitty-stand', T + 'shop/kitty-caught', { voice: 'meow', dizzy: T + 'shop/kitty-caught' }),
  one('dada', 'Dada', 'people/dada/looking', 'people/dada/balance', 'people/dada/kite-cheer', { big: 1.2, dizzy: 'people/dada/dizzy', wait: 'people/dada/kite-cheer' }),
  one('ishan', 'Ishan', 'people/ishan/kite-cheer', 'people/ishan/reach', 'people/ishan/reach', { dizzy: 'people/ishan/kite-cheer' }),
  one('mama', 'Mama', 'people/mama/drive', 'people/mama/drive', 'people/mama/kite-cheer', { big: 1.12, dizzy: 'people/mama/crosseyed', faces: 'sit go', wait: 'people/mama/kite-cheer' }),
  one('dog', 'the dog', 'stickers/meadow_dog', 'stickers/meadow_dog', 'stickers/meadow_dog', { voice: 'woof' }),
  one('veer', 'Veer', 'people/veer/looking', 'people/veer/kite-cheer', 'people/veer/jumprope', { big: 1.15 }),
  one('rayna', 'Rayna', 'people/rayna/giggle', 'people/rayna/kite-cheer', 'people/rayna/kite-cheer', { big: 1.12 }),
]);
/** Pictures with empty paper round them: [how much bigger to show it, how much is empty underneath]. */
export const FIT = Object.freeze({ 'people/daddy/row': [1.36, .18], 'people/ishan/reach': [1.3, 0], 'people/dada/balance': [1.16, 0], 'people/daddy/tada': [1.12, 0], 'people/veer/jumprope': [1.12, 0], 'stickers/meadow_dog': [1.1, .08] });
export const WHO = Object.freeze(Object.fromEntries(CAST.map(who => [who.id, who])));
export const pictureFor = (id, pose) => 'assets/art/final/' + (WHO[id]?.[pose] || WHO[id]?.sit) + '.webp';
/** Somebody different is on the paper each day. `day` is a date like 2026-12-25. */
export function firstToday(day) { const n = Math.floor(Date.parse(day + 'T12:00:00Z') / 864e5); return CAST[Number.isFinite(n) ? ((n % CAST.length) + CAST.length) % CAST.length : 0].id; }
/** On a picture that hangs somewhere it is one of her toys: the family may be standing in that very room. */
export function toyToday(day) { const n = Math.floor(Date.parse(day + 'T12:00:00Z') / 864e5); return ['kitty', 'bear', 'dog'][Number.isFinite(n) ? ((n % 3) + 3) % 3 : 0]; }
/** Who waits beside the paper: the next in line who is not on it. */
export function nextUp(on, after) { const from = Math.max(0, CAST.findIndex(who => who.id === after)); for (let i = 1; i <= CAST.length; i++) { const who = CAST[(from + i) % CAST.length]; if (!on.includes(who.id)) return who.id; } return null; }
