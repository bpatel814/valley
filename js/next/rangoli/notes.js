// Keep the room's petal pitches and use the same recorded tine as the garden.
import { playTine } from '../../audio/tine.js';
import sfx from '../../audio/sfx.js';
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
export function pluck(i, level = .5) {
  const f = 392 * 2 ** (SCALE[((i % SCALE.length) + SCALE.length) % SCALE.length] / 12);
  playTine(f, level * .15);
}
export function clay(i) { sfx.play(i % 2 ? 'diya_low' : 'diya_set'); }
