// The picture that goes with a word she writes: a painted friend, or this season's version of it.
import { wordInfo } from '../data/words.js';
import { seasonalWordArtKey } from '../data/season.js';
import { picture } from '../world/scene.js';
import art from '../world/art.js';
import settings from '../state/settings.js';

const keysOf = word => { const key = wordInfo(word)?.art; return key ? [seasonalWordArtKey(key, settings.get()), key] : []; };
export const readyPicture = word => art.ensure(keysOf(word)).catch(() => {});
export function wordPicture(word, cls = '') {
  const [seasonal, key] = keysOf(word), painted = key && (picture(seasonal, { className: cls }) || picture(key, { className: cls }));
  if (painted) return painted;
  const el = document.createElement('img'); if (cls) el.className = cls;
  return Object.assign(el, { src: './assets/art/final/' + key + '.webp', alt: '', draggable: false });
}
