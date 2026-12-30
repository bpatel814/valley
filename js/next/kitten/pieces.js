import { pictureOf } from '../entry.js';
import { prefersReducedMotion } from '../../world/scene.js';

export function make(tag, cls, html = '') {
  const el = document.createElement(tag);
  el.className = cls;
  if (html) el.innerHTML = html;
  return el;
}
export function press(cls, label, html) {
  const el = make('button', cls, html);
  el.type = 'button';
  el.setAttribute('aria-label', label);
  return el;
}
export const art = key => 'assets/art/final/' + key + '.webp';
export const pic = (key, cls = '') => pictureOf(art(key), cls);
export const kitty = (name, cls) => pic('next/kitten/' + name, cls);
export const move = (el, frames, duration, iterations = 1) => prefersReducedMotion() ? null :
  el.animate(frames, { duration, iterations, easing: 'ease-in-out' });
export function beat(el, at = 1.12, duration = 440) {
  return move(el, [{scale:'1'}, {scale:String(at)}, {scale:'1'}], duration);
}
