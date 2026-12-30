import { drawMarks } from '../ink-paint.js';
import { covered } from './visit.js';

export const file = key => './assets/art/final/' + key + '.webp';
export const el = (tag, cls) => Object.assign(document.createElement(tag), { className:cls });
export const picture = (key,cls='') => Object.assign(el('img',cls),{src:file(key), alt:'', draggable:false});
export const button = (cls,label,fn) => {
  const b = el('button',cls);
  b.type='button'; b.setAttribute('aria-label',label); b.onclick = fn;
  return b;
};

export function hangLine(root,s,t,replay,expose,page=0) {
  root.replaceChildren();
  // Hiding just the exact word would still leave a model of the whole suffix.
  const hide = covered(s,t);
  const words = Object.keys(s.cards).sort((a,b)=>(s.cards[b].at||0)-(s.cards[a].at||0))
    .filter(w=>!hide.has(w));
  root.hidden = !words.length;
  if (!words.length) return;
  const sag = words.length > 18 ? 3 : words.length >= 10 ? 2 : 1;
  root.append(picture('next/words/line-'+sag,'hw-rope'));
  // The system corner and door can leave less than 450px for the line.
  // Reserve a full touch target for paging rather than squeezing the cards.
  const count = root.clientWidth < 510 ? 3 : 4;
  const visible = words.slice(page*count,page*count+count);
  root.classList.toggle('hw-short-line',count === 3);
  visible.forEach((w,i) => {
    expose(w);
    const card = button('hw-kept','Her writing: '+w.toLowerCase(),()=>replay(w));
    const x = (words.length > count ? (count === 3 ? .39 : .44) : .5) +
      (i-(visible.length-1)/2)*(count === 3 ? .25 : .195);
    const y = (sag === 3 ? .34+.6*(1-((x-.5)/.43)**2) : sag === 2 ? .38+.22*(1-((x-.5)/.43)**2) : .43);
    Object.assign(card.style,{left:x*100+'%',top:y*55+'%',transform:'translateX(-50%) rotate('+(i%2?3:-4)+'deg)'});
    const canvas = el('canvas','');
    canvas.width=300;canvas.height=150;
    drawMarks(canvas.getContext('2d'),s.cards[w].marks,{x:5,y:8,w:290,h:134},{width:1.25});
    const color = s.paper?.done?.some(p=>p.word === w && p.yes);
    card.append(canvas,picture('next/words/peg'+(color ? '-color' : '')));
    root.append(card);
  });
  if (words.length > count) {
    const more = button('hw-next-cards','More of her words',()=>hangLine(root,s,t,replay,expose,(page+1)%Math.ceil(words.length/count)));
    more.append(picture('ui/page-arrow-right'));
    root.append(more);
  }
}
