import { button, image, node, move, happyGuest } from './stage.js';
import { pull, glow } from './objects.js';
import { GUESTS,shopArt } from '../shop/plan.js';

export function compare(stage, have, arrived=false) {
  let need = 0;
  for (const {row,who,face,bubble,tail,box,n} of stage.guests) {
    if (box) need+=n;
    else for (const slot of row.children) {
      const missing = need++ >= have;
      slot.firstChild.style.opacity = missing ? .22 : 1;
      slot.style.outline = missing ? '3px dashed #976132' : '';
      slot.style.outlineOffset = '-3px';
      slot.style.borderRadius = '50%';
    }
    if (!arrived) continue;
    const ready=need<=have, person=GUESTS[who];
    if(person && who!=='dada') face.src=ready ? happyGuest(who) : person.art(person.look);
    if (ready) {
      bubble.style.background='#eeffde';
      tail.style.background='#eeffde';
      const seal=node(bubble,'right:-12%;bottom:-16%;width:27%;height:34%;pointer-events:none');
      image(seal,shopArt('bag'));
      move(seal,[{transform:'scale(.2)'},{transform:'scale(1.2)'},{transform:'none'}],550);
    }
  }
  stage.goods.slots.forEach((slot,i) => {
    if (i>=need && i<have) slot.style.boxShadow = '0 0 0 4px #2a8e81';
  });
}

const disc = 'bottom:4%;height:90%;aspect-ratio:1;border-radius:50%;border:4px solid #713427;box-shadow:0 5px #8c4c23';
export function actions(sheet, short, go) {
  if (short) {
    const retry = button(sheet,'Order the missing ones', () => go(true),disc+';background:#a5e293;left:1%;height:96%');
    retry.style.filter=glow;
    const bell=image(retry,'assets/art/final/ice-cream-shop/bell.webp','inset:7%;width:86%;height:86%');
    move(bell,[{transform:'none'},{transform:'rotate(16deg)'},{transform:'rotate(-16deg)'},{transform:'none'}],760);
    const tomorrow=pull(sheet,'Pull to save this order for tomorrow','assets/art/final/next/stories/moon.webp',()=>go(false),64,17,34,68);
    tomorrow.style.cssText+=';background:#fff1cd;border:3px solid #966137;border-radius:50%';
    tomorrow.firstChild.style.cssText+=';top:2%;height:68%';
    return;
  }
  const onward = button(sheet,'Start selling', () => go(false),disc+';background:#59b68d;right:17%');
  onward.innerHTML = '<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M17 50H80M54 20L84 50 54 80" fill="none" stroke="#fffde9" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
