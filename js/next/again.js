// again.js - what made her laugh stays where she can ask for it again.
//
// Being chased by Daddy, and knocking until his head pops out, are two of her biggest laughs.
// He comes to her first page to ask her for them (calls.js), and from the day she has had one
// it also has a place of its own down by the water: her ball of wool lies beside Bear's bridge,
// in the colour she ran with, and the painted doorway stands beside the story book, with him
// leaning out of it after the ladoo when he is not somewhere else. One touch and it starts. Until then neither is there.
import { prefersReducedMotion } from '../world/scene.js';
import db from '../state/db.js';
import sfx from '../audio/sfx.js';
import { pictureOf } from './entry.js';
import { dye } from './draw/wool.js';

const A = 'assets/art/final/', WOOL = '#e2463f';
const node = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
/** Which of the two she has had, and the colour of her last ball of wool. Only read. */
export async function laughedAt(io = db) {
  const row = async key => { try { return await io.get('kv', key) || {}; } catch { return {}; } };
  const [road,draw,tales,calls] = await Promise.all([
    row('next:road:v1'),row('next:draw:v1'),row('next:stories:v1'),row('next:calls:v1')]);
  const run = road.chase || draw.chase || {}, ball = Array.isArray(run.balls) ? run.balls.at(-1) : null;
  return { chase: run.won > 0 || run.caught > 0 || calls.at?.chase > 0, doorway: tales.visits?.doorway > 0 || calls.at?.doorway > 0, wool: /^#[0-9a-f]{6}$/i.test(ball?.c) ? ball.c : WOOL };
}
function ballOf(colour) {
  const box = node('span', 'next-wool'), white = pictureOf(A + 'next/chase/yarn.webp'), sheet = new Image(); box.append(white); sheet.src = white.src; // its own copy, at the size it was painted
  void sheet.decode().then(() => { const page = dye(sheet, colour); if (page) white.replaceWith(page); }).catch(() => {});
  return box;
}
const PLACES = {
  chase: { id: 'again-chase', route: 'draw-room', params: { act: 'chase' }, label: 'Daddy is going to chase you', sound: 'boing' },
  doorway: { id: 'again-doorway', route: 'story-room', params: { story: 'doorway' }, label: 'Where is Daddy? Knock on the door', sound: 'knock' },
};
export function addAgain(home, had) {
  const scene = home._scenes.find(s => s.name === 'creek'); if (!scene || !had) return; home._wool = had.chase ? had.wool : '';
  for (const key of ['chase', 'doorway']) {
    const place = PLACES[key]; if (!had[key] || !home._open(place.route)) continue;
    const el = node('button', 'next-again next-' + place.id), body = node('span', 'next-body'); el.type = 'button'; el.dataset.destination = place.route; el.setAttribute('aria-label', place.label);
    if (key === 'chase') body.append(ballOf(had.wool)); else { const dark = node('span', 'next-again-in'), him = pictureOf(A + 'next/stories/door-lick.webp', 'next-again-daddy'); dark.append(pictureOf(A + 'next/fire/ladoo.webp', 'next-again-ladoo'), him); body.append(dark, pictureOf(A + 'next/again-door.webp', 'next-art')); }
    el.append(body); home.answerTaps(el, place, null, body); scene.field.append(el); scene.doors.push(el); home._spots.push({ scene: 'creek', id: place.id, el });
  }
}
/** She has come home from being chased: her ball of wool rolls along the road after her and off to its place, past the arrow that goes there. */
export async function rollAway(home) {
  if (!home._wool || home._page || prefersReducedMotion()) return; const root = home.root, W = root.clientWidth, H = root.clientHeight, size = Math.min(W, H) * .13, y = H * .66 + size * .1, ball = ballOf(home._wool); ball.classList.add('is-rolling');
  Object.assign(ball.style, { width: size + 'px', height: size + 'px', left: '0px', top: y + 'px' }); root.append(ball); sfx.play('whoosh');
  const turns = (W + size * 2) / (Math.PI * size) * 360, go = ball.animate([{ transform: `translateX(${-size}px) rotate(0)` }, { transform: `translate(${W * .32}px,0) rotate(${turns * .36}deg)`, offset: .36 }, { transform: `translate(${W * .42}px,${-size * .6}px) rotate(${turns * .46}deg)`, offset: .46 }, { transform: `translate(${W * .52}px,0) rotate(${turns * .56}deg)`, offset: .56 }, { transform: `translateX(${W + size}px) rotate(${turns}deg)` }], { duration: 2300, easing: 'linear' });
  const nudge = setTimeout(() => { if (home.root === root && !home._page) home._next?.animate?.([{ transform: 'none' }, { transform: 'scale(1.16)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); }, 1950);
  await go.finished.catch(() => {}); clearTimeout(nudge); ball.remove();
}
