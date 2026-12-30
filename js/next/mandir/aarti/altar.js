import { AGARBATTI, MANDIR_SCENE, mandirArt, mandirPose } from '../../../world/mandir-scene.js';
import { sceneBox } from '../../../world/mandir.js';
import { followAarti } from '../../ba/aarti-light.js';

export const art = 'assets/art/final/';
export const prop = name => art + 'family-home/mandir-' + name + '.webp';
const pose = (who, name) => art + 'people/' + who + '/' + mandirPose(who, name) + '.webp';
const el = (className, tag = 'div') => Object.assign(document.createElement(tag), { className });
export const image = (src, cls = '') => Object.assign(el(cls, 'img'), { src, alt: '', draggable: false });
export function button(name, label, src) {
  const b = el('mandir-target mandir-' + name, 'button');
  b.type = 'button';
  b.setAttribute('aria-label', label);
  if (src) b.append(image(src));
  return b;
}
function place(el, [x, y, r, b]) {
  Object.assign(el.style, { left:x+'%', top:y+'%', width:(r-x)+'%', height:(b-y)+'%' });
}

export function altar(host, storyOpen) {
  const look = mandirArt();
  const stage = el('mandir-room mandir-has-agarbatti aarti-room', 'section');
  stage.setAttribute('aria-label', 'Aarti with Ba and Dada');
  const scene = el('mandir-scene');
  scene.append(image(look.room, 'mandir-background'));
  const murtis = {};
  for (const id of ['ganpati', 'hanuman']) {
    const spot = MANDIR_SCENE.murtis[id];
    const layer = el('mandir-murti-layer'), feet = el('mandir-feet');
    const hit = button('murti', id === 'ganpati' ? 'Ganpati Bappa' : 'Hanuman');
    layer.dataset.murti = feet.dataset.murti = hit.dataset.murti = id;
    place(feet, spot.feet);
    place(hit, spot.hit);
    const painting = image(look.murti[id], 'mandir-murti-paint');
    layer.append(painting);
    scene.append(layer, feet, hit);
    murtis[id] = { layer, feet, hit, painting };
  }
  const diyas = el('mandir-diyas'), garland = el('mandir-garland');
  scene.append(diyas, garland);
  const ba = button('ba', 'Ba', pose('ba','namaste'));
  const dada = button('dada', 'Dada and the bell', pose('dada','bell'));
  const back = button('back', "Return to Ba's room", art + 'home/family-house.webp');
  const diya = button('diya', 'Light the diya', prop('diya'));
  const thali = button('thali', 'Circle the aarti thali', prop('thali-unlit'));
  const flower = button('flower', 'Offer marigolds', prop('flower'));
  const prasad = button('prasad', 'Offer the first sweet', prop('prasad'));
  const sticks = image(AGARBATTI.sticks, 'mandir-sticks'), smoke = el('mandir-smoke', 'span');
  AGARBATTI.smoke.forEach((src, i) => smoke.append(image(src, 'mandir-wisp mandir-wisp-' + (i+1))));
  const incense = button('agarbatti', 'Light the agarbatti');
  incense.append(image(AGARBATTI.stand, 'mandir-stand'), sticks, smoke);
  const hands = button('hands', 'Bring the warmth to me', art + 'next/mandir/hands.webp');
  const box = storyOpen ? button('box', "Ba's stories", art + 'next/mandir/box.webp') : null;
  const status = el('mandir-status');
  status.setAttribute('aria-live', 'polite');
  hands.hidden = true;
  stage.append(scene, ba, dada, diya, incense, thali, flower, prasad, hands, back, status);
  if (box) {
    box.append(image(prop('vaanar-sit'), 'box-peek'));
    stage.append(box);
  }
  const sheet = el('', 'style');
  sheet.textContent = styles;
  stage.append(sheet);
  host.prepend(stage);
  const light = followAarti(stage);
  // The plate's old screen percentage can straddle a neighbouring grip
  // after a turn of the screen. Use the new rug slot only in that case.
  // Keep her actual stroke and saved position in their original coordinates.
  function fitRug() {
    if (!thali.style.left || thali.hidden || thali.classList.contains('is-held') || stage.dataset.gave) return;
    const plate = thali.getBoundingClientRect(), a = incense.getBoundingClientRect(), b = flower.getBoundingClientRect();
    const x = plate.left + plate.width/2, y = plate.top + plate.height/2;
    if (y < Math.max(a.top,b.top) || x < a.right || x > b.left) return;
    if (plate.left < a.right || plate.right > b.left) {
      thali.style.removeProperty('left');
      thali.style.removeProperty('--plate-y');
    }
  }
  function layout() {
    const rect = sceneBox(stage.clientWidth, stage.clientHeight);
    for (const [name, value] of Object.entries(rect)) scene.style[name] = value+'px';
    // Keep the translucent ends of herMandir's wall and rug on the painting
    // as we extend them to the viewport edges on taller phones.
    scene.style.setProperty('--wall-gap', Math.ceil(rect.top)+'px');
    scene.style.setProperty('--rug-gap', Math.ceil(stage.clientHeight-rect.top-rect.height)+'px');
    fitRug();
  }
  layout();
  const observer = new ResizeObserver(layout);
  observer.observe(stage);
  function days(visits, blooms) {
    diyas.replaceChildren();
    garland.replaceChildren();
    for (const [i, day] of visits.entries()) {
      const lamp = image(prop('diya-lit'), 'mandir-day-diya');
      lamp.dataset.day = day;
      lamp.style.setProperty('--slot', String([0,6,1,5,2,4,3][i]));
      diyas.append(lamp);
    }
    for (const [i, day] of blooms.entries()) {
      const bloom = image(prop('flower'), 'mandir-visit-flower');
      bloom.dataset.day = day;
      bloom.style.setProperty('--drop', Math.sin((i+.5)*Math.PI/blooms.length)*30+'%');
      garland.append(bloom);
    }
    diyas.dataset.days = visits.length;
    garland.dataset.days = blooms.length;
  }
  function person(who, name) {
    const src = name === 'receive' ? art+'next/mandir/'+who+'-receive.webp' : pose(who, name);
    const picture = (who === 'ba' ? ba : dada).firstChild;
    if (picture.getAttribute('src') !== src) picture.src = src;
  }
  function close() { observer.disconnect(); light.stop(); stage.remove(); }
  return { stage, scene, ba, dada, back, diya, thali, flower, prasad, incense, hands, box,
    light, look, murtis, days, person, sticks, close, status, fitRug };
}

const styles = `
.aarti-room.mandir-room .mandir-target:not(.mandir-back) { min-width:88px; min-height:88px; touch-action:none }
.aarti-room.mandir-room .mandir-back { z-index:33 }
.aarti-room .mandir-scene { transition:filter 1.1s ease }
.aarti-room .nb-more-wall { top:min(-12.2%, -1 * var(--wall-gap)); height:max(14.16%, var(--wall-gap) * 1.161) }
.aarti-room .nb-more-rug { bottom:min(-13.77%, -1 * var(--rug-gap)); top:auto; height:max(15.72%, var(--rug-gap) * 1.142) }
.aarti-room:not(.mandir-is-lit) .mandir-scene { filter:brightness(.52) saturate(.78) }
.aarti-room:not(.mandir-is-lit) :is(.mandir-ba,.mandir-dada,.mandir-agarbatti,.mandir-flower,.mandir-prasad) { filter:brightness(.78) }
.aarti-room:not(.mandir-is-lit) .mandir-diya, .aarti-room .is-waiting { filter:drop-shadow(0 0 5px #fffad0) drop-shadow(0 0 17px #ffb22ccc) }
.aarti-room:not(.mandir-is-lit) .mandir-diya:before { content:""; position:absolute; inset:-42%; background:radial-gradient(ellipse,#fff6aaac,transparent 68%); z-index:-1 }
.aarti-room.mandir-show-circle .mandir-thali:before {
  content:""; position:absolute; inset:-35%; pointer-events:none; z-index:-1;
  background:radial-gradient(ellipse,#fff5aeeb 12%,#ffce5688 44%,transparent 69%)
}
.aarti-room .mandir-murti-layer.is-warm { filter:brightness(1.11) saturate(1.13) drop-shadow(0 0 14px #ffc45a) }
.aarti-room .mandir-target.mandir-thali { z-index:26; width:clamp(136px,19vmin,205px); height:var(--plate-height); left:54%; bottom:auto; top:var(--plate-y,86%); translate:-50% -50% }
.aarti-room { --hands-bottom:120px; --hands-height:max(88px,19vmin); --plate-height:clamp(96px,14vmin,150px) }
.aarti-room .mandir-target.mandir-hands { z-index:27; left:50%; translate:-50% 0; bottom:var(--hands-bottom); width:clamp(168px,27vmin,326px); height:var(--hands-height); filter:drop-shadow(0 0 14px #ffd267) }
/* Leave a grip above her hands, including after rotation or a reload. */
.aarti-room.aarti-for-me .mandir-target.mandir-thali:not(.is-held) {
  top:min(var(--plate-y,60%), 100% - var(--hands-bottom) - var(--hands-height) - var(--plate-height)/2 - 8px)
}
.aarti-room .mandir-target.mandir-box { left:57%; width:13%; height:13%; bottom:22%; z-index:8 }
.aarti-room .mandir-target.mandir-box .box-peek { position:absolute; width:42%; height:45%; top:30%; left:29% }
.aarti-room .mandir-prasad.is-ready .ladoo { position:absolute; width:25%; height:39%; bottom:29%; left:var(--across); filter:drop-shadow(0 3px 2px #8a360255) }
.aarti-room .mandir-prasad.is-ready .ladoo:nth-child(2) { bottom:46% }
.aarti-room.aarti-for-me .mandir-target:is(.mandir-prasad,.mandir-box,.mandir-agarbatti,.mandir-diya,.mandir-flower) { visibility:hidden }
.aarti-room .mandir-target.mandir-agarbatti { left:38%; height:18%; bottom:5.5% }
.aarti-room .mandir-target.mandir-diya { left:27% }
.aarti-room .mandir-target.mandir-flower { left:65% }
.aarti-room .mandir-target.mandir-prasad { left:29%; bottom:23% }
.aarti-room.mandir-complete :is(.mandir-prasad,.mandir-box) { z-index:26; bottom:10%; width:20%; height:20%; filter:drop-shadow(0 0 12px #ffcd65) }
.aarti-room.mandir-complete .mandir-prasad { left:28% }
.aarti-room.mandir-complete .mandir-box { left:52% }
.aarti-room.mandir-complete:not(:has(.mandir-box)) .mandir-prasad { left:40% }
.aarti-room [hidden] { display:none!important }
.aarti-room .mandir-target.mandir-ba,.aarti-room .mandir-target.mandir-dada { bottom:14%; height:47% }
.aarti-room .mandir-target.mandir-ba { left:2% }
.aarti-room .mandir-target.mandir-dada { right:2% }
.aarti-room .mandir-wisp { animation-iteration-count:2; animation-fill-mode:forwards }
.aarti-room:not(.mandir-incense) .mandir-wisp { animation-play-state:paused }
.aarti-room .mandir-guest { bottom:4%; right:17%; width:13vmin; height:14vmin; z-index:26 }
.aarti-room .mandir-target.mandir-agarbatti.is-held, .aarti-room .mandir-target.is-held { z-index:28 }
.aarti-room .mandir-target.is-held img { pointer-events:none }
@media (orientation:portrait) {
  /* The sweets are positioned on the plate. Keep its box close to the
     painted proportions so a ladoo can't float above it on a tall phone. */
  .aarti-room.mandir-complete .mandir-prasad {
    height:max(88px, 16vw); bottom:calc(20% - max(44px, 8vw))
  }
  .aarti-room.mandir-complete:not(:has(.mandir-box)) .mandir-prasad { left:36%; width:28% }
  .aarti-room .mandir-diyas { left:35%; width:30% }
  .aarti-room .mandir-garland { left:35%; width:30% }
  .aarti-room .mandir-target.mandir-agarbatti { left:30%; height:15% }
  .aarti-room .mandir-target.mandir-diya { left:12% }
  .aarti-room .mandir-target.mandir-thali { left:57%; top:var(--plate-y,88%) }
  .aarti-room .mandir-target.mandir-flower { left:74% }
  .aarti-room .mandir-target.mandir-prasad:not(.is-ready) { left:29%; bottom:23%; width:14% }
  .aarti-room .mandir-target.mandir-box:not(.is-ready) { left:57%; bottom:23%; width:14% }
  .aarti-room .mandir-target.mandir-ba,.aarti-room .mandir-target.mandir-dada { bottom:24%; height:27%; width:23% }
}
/* Keep four independent grips on the rug even when each reaches its
   88px minimum. Position the plate by its centre, like movePlate(). */
@media (orientation:portrait) and (max-width:599px), (orientation:landscape) and (max-width:1023px) {
  .aarti-room {
    --grip:88px; --gap:clamp(1px, 1vw, 10px);
    --plate:clamp(88px, 17vw, 136px);
    --row-start:calc((100% - var(--grip)*3 - var(--plate) - var(--gap)*3)/2);
  }
  .aarti-room .mandir-target.mandir-diya { left:var(--row-start); width:var(--grip) }
  .aarti-room .mandir-target.mandir-agarbatti { left:calc(var(--row-start) + var(--grip) + var(--gap)); width:var(--grip) }
  .aarti-room .mandir-target.mandir-thali { left:calc(50% + (var(--grip) + var(--gap))/2); width:var(--plate) }
  .aarti-room .mandir-target.mandir-flower { left:calc(100% - var(--row-start) - var(--grip)); width:var(--grip) }
  .aarti-room[data-step=give]:not([data-gave=""]) :is(.mandir-prasad,.mandir-box) { visibility:hidden }
}
@media (orientation:portrait) and (max-width:599px) {
  .aarti-room { --plate:clamp(88px, 93vw - 264px, 136px); --gap:clamp(1px, (100vw - 352px)/5, 4px) }
  .aarti-room .mandir-target.mandir-thali { top:var(--plate-y,87%) }
}
@media (orientation:landscape) and (max-height:530px) {
  .aarti-room .mandir-target:is(.mandir-diya,.mandir-agarbatti,.mandir-flower) { bottom:5.5% }
  .aarti-room .mandir-target.mandir-thali { top:var(--plate-y,calc(94.5% - 48px)) }
  .aarti-room .mandir-target.mandir-prasad:not(.is-ready), .aarti-room .mandir-target.mandir-box:not(.is-ready) { bottom:calc(5.5% + 94px) }
  .aarti-room { --hands-bottom:76px; --hands-height:88px }
}
@media(prefers-reduced-motion: reduce) { .aarti-room * { transition:none!important } }
html.reduced-motion .aarti-room * { transition:none!important }
`;
