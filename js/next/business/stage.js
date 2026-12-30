import settings from '../../state/settings.js';
import { onPress } from '../shop/press.js';
import { shopLayout, openingOf } from '../shop/layout.js';
import { shopArt, GUESTS } from '../shop/plan.js';
export const painted = id => 'assets/art/final/next/business/'+id+'.webp';

export function node(parent, css = '', tag = 'div') {
  const el = document.createElement(tag);
  el.style.cssText = 'position:absolute;' + css;
  parent.append(el);
  return el;
}
export function place(el, x, y, w, h) {
  Object.assign(el.style, { left:x+'px', top:y+'px', width:w+'px', height:h+'px' });
  return el;
}
export function image(parent, src, css = '') {
  const img = node(parent, 'pointer-events:none;object-fit:contain;inset:0;width:100%;height:100%;' + css, 'img');
  img.alt = '';
  img.draggable = false;
  img.addEventListener('error',()=>{
    if (/\/next\/(?:business|till|shop)\/dada-/.test(img.src)) {
      img.style.clipPath='';
      img.src=GUESTS.dada.art('looking');
    }
  });
  img.src = src;
  return img;
}
export function button(parent, label, fn, css = '') {
  const el = node(parent, 'touch-action:none;' + css, 'button');
  el.setAttribute('aria-label', label);
  onPress(el, fn);
  return el;
}
export const calm = () => settings.get().reducedMotion ||
  document.documentElement.classList.contains('reduced-motion') || matchMedia('(prefers-reduced-motion:reduce)').matches;
export function move(el, frames, duration, delay = 0) {
  if (!calm()) return el.animate?.(frames, { duration, delay, fill:'backwards', easing:'ease-in-out' });
}

export function happyGuest(who) {
  if (who==='bear') return 'assets/art/final/next/till/bear-glad.webp';
  if (who==='tinu') return 'assets/art/final/next/green/tinu-wave.webp';
  return GUESTS[who].art(GUESTS[who].happy);
}

// The customer shows the finished box. Only the real tray shows the gaps.
export function fullBox(bubble,src) {
  image(bubble,shopArt('tray'),'inset:6% 5%;width:90%;height:88%;object-fit:fill');
  const row=node(bubble,'inset:14% 11%;display:grid;grid-template:repeat(2,1fr)/repeat(5,1fr)');
  for(let i=0;i<10;i++) image(node(row,'position:relative'),src,'padding:3%');
  return row;
}

// Both trays have the same reading direction, including in left-hand mode.
export function tray(root, label, count=10, stock=false) {
  const el = node(root, 'pointer-events:none;filter:drop-shadow(0 5px 3px #5927004a)');
  el.setAttribute('aria-label', label);
  const half=1000/count;
  for (let i=0;i<count/10;i++) image(el, stock ? shopArt('tray') : painted('tray'), `object-fit:fill;top:${(i+(stock ? .11 : 0))*half}%;height:${half*(stock ? .89 : 1)}%`);
  const slots = Array.from({ length: count }, (_, i) => {
    const x = 8.7 + i%5*17, y = (.23+Math.floor(i%10/5)*.335+Math.floor(i/10))*half;
    const slot=node(el, `left:${x}%;top:${y}%;width:14.6%;height:${half*.327}%;border-radius:50%`);
    if (stock) slot.style.boxShadow='inset 0 3px 4px #8137075c,0 2px #ffefd9';
    return slot;
  });
  return { el, slots };
}

export function counter(root, ask, good, max=10, box=false) {
  const room = image(root, shopArt('room'));
  const window = node(root, 'overflow:hidden;pointer-events:none');
  const guests = ask.map(({ who, n }) => {
    const guest = GUESTS[who];
    const face = image(window, who==='tinu' ? 'assets/art/final/next/green/tinu-point.webp' : guest.art(guest.ask), 'object-position:bottom');
    if (who==='dada') face.hidden = true;
    const bubble = node(root, 'pointer-events:none;background:linear-gradient(#fff,#fff8db);border:4px solid #74462f;border-radius:32%;box-shadow:0 5px 0 #65300c42');
    if (box) bubble.style.borderRadius='14%';
    const tail = node(bubble, 'left:-7%;bottom:10%;width:14%;height:17%;transform:skewY(-32deg) rotate(-11deg);border:solid #74462f;border-width:0 0 4px 4px;background:#fff8de;border-radius:0 0 0 42%');
    const row = box ? fullBox(bubble,shopArt(good)) : node(bubble,'display:grid;justify-content:center;align-content:center;inset:0');
    if (!box) for (let i=0; i<n; i++) image(node(row,'position:relative'), shopArt(good), 'padding:3%');
    // Don't flash an empty balloon while its first image is decoding.
    const first=row.firstChild?.firstChild;
    if (first && !first.complete) {
      bubble.style.visibility='hidden';
      const reveal=()=>{ bubble.style.visibility=''; };
      first.addEventListener('load',reveal,{once:true});
      first.addEventListener('error',reveal,{once:true});
    }
    return { face, bubble, row, tail, n, who, box };
  });
  const dada = button(root, 'Give the order to Dada', () => api.send?.());
  const pose = image(dada, GUESTS.dada.art('looking'), 'object-position:bottom');
  const goods = tray(root, 'Delivery tray',max,good!=='coin1'), coins = tray(root, 'Shop coins',max);
  const api = { guests, dada, pose, goods, coins,
    clearSpace(y = Infinity, width = 0) {
      const W=root.clientWidth, margin=(W-width)/2;
      const crowd=guests.filter(g=>g.who!=='dada');
      // Stand beside the tiles when there's room, otherwise peer over
      // their top edge. Never move a speech bubble across a face.
      const spread=width && margin>=W*.18 && width>W*.3 && crowd.length===1;
      window.style.overflow=spread?'visible':'hidden';
      const scale=Math.min(1,(y-8)/window.offsetHeight);
      for(const {face,bubble,who} of guests) {
        bubble.style.transformOrigin='center top';
        face.style.transformOrigin='center top';
        if (spread) {
          const x=margin*.54;
          const f=Math.min(1,margin*.78/face.offsetWidth);
          const dx=x-window.offsetLeft-face.offsetLeft-face.offsetWidth/2;
          const dy=window.offsetHeight-face.offsetTop-face.offsetHeight*.87*f;
          face.style.transform='translate('+dx+'px,'+dy+'px) scale('+f+')';
          const bx=who==='dada'||guests.length===1?0:Math.max(W*.12-bubble.offsetLeft,Math.min(0,x-bubble.offsetLeft-bubble.offsetWidth/2));
          const by=Math.min(0,y-12-bubble.offsetTop-bubble.offsetHeight);
          bubble.style.transform='translate('+bx+'px,'+by+'px)';
        } else {
          for(const el of [face,bubble]) el.style.transform=scale>=1?'':'translateY('+((scale-1)*el.offsetTop)+'px) scale('+scale+')';
        }
      }
      const beside = spread || width && margin>=132 && width>W*.3 && y<window.offsetHeight*.7;
      dada.style.transformOrigin=beside?'center bottom':'center top';
      const roomAbove=(y-dada.offsetTop-6)/(dada.offsetHeight*.45);
      dada.style.transform=beside?'translateX('+(W*.18-margin*.49)+'px) scale('+Math.min(1,margin*.94/dada.offsetWidth)+')':
        width && roomAbove<1 ? 'scale('+Math.max(.55,roomAbove)+')' : '';
    },
    arrange(W,H,home) {
    const left = settings.get().handedness === 'left';
    const { room:r, counter:counterY, tall } = shopLayout(W,H);
    const C = tall && max===20 ? counterY-W*.19 : counterY;
    if(C!==counterY) {
      r.h=(H-C)/.45;
      r.w=r.h*2/3;
      r.y=H-r.h;
      r.x=(W-r.w)/2;
    }
    const [a,b] = openingOf(r,tall);
    const src = shopArt(tall ? 'room-tall' : 'room');
    if (room.getAttribute('src') !== src) room.src = src;
    place(room,r.x,r.y,r.w,r.h);
    place(window,a,0,b-a,C);
    const many = guests.length > 1;
    // In left-handed mode Home sits above the delivery side. Leave the
    // character's glasses and the whole order button clear of that door.
    const door=left ? (home?.offsetTop||0)+(home?.offsetHeight||112)+8 : 0;
    const d=Math.min(C*.91,W*.54,Math.max(C*.56,(C-door)/.96));
    const others=guests.filter(g=>g.who!=='dada');
    guests.forEach(({face,bubble,row,n,who}, i) => {
      const size = Math.min(C*(many ? .54 : .82), W*(guests.length===3 && others.length===3 ? .17 : many ? .28 : .46))*(who==='tinu' ? .77 : many && ['ishan','veer'].includes(who) ? .82 : 1);
      const x = W * (many ? (guests.length===3 ? .275 + i*.174 : .26+i*.23) : box ? .27 : .3);
      const h = size*1.14;
      place(face, Math.max(who==='tinu'?4:-size*.105,x-size/2-a), C-h*.87, size, h);
      const cols = Math.min(n, n>4 ? Math.ceil(n/2) : n===4 ? 2 : 3);
      const unit = Math.min(W*(many ? .051 : .071), C*.184, W*(guests.length===3 ? .126 : many ? .185 : .29)/cols);
      const w = Math.max(98,unit*(cols+.55)), bh = Math.max(98,unit*(Math.ceil(n/cols)+.5));
      place(bubble, many ? x-w*.42 : W*(tall ? .422 : .455), many ? Math.max(18,C-.94*h-bh) : C*(tall ? .23 : .12), w,bh);
      if (who==='dada') {
        place(bubble,Math.min(W*(tall ? .64 : .695),W*.82-d*.36-6)-w,Math.max(C*.14,C-d*.89),w,bh);
        bubble.firstChild.style.left='92%';
        bubble.firstChild.style.transform='scaleX(-1) skewY(-32deg) rotate(-11deg)';
        bubble.style.transformOrigin='right';
      } else if (many && others.length<guests.length) {
        // When the delivery driver also orders, the remaining shoppers
        // still need distinct spots and non-overlapping speech balloons.
        const at=others.length===1 ? .30 : .255+.195*others.findIndex(g=>g.who===who);
        place(face,W*at-size/2-a,C-h*.87,size,h);
        place(bubble,W*at-w/2,Math.max(22,C-.93*h-bh),w,bh);
      }
      if (box) {
        // Keep all ten clear of Dada's outstretched arm.
        const edge=Math.min(W*.675,W*.82-d*.36-10);
        const width=Math.min(W*.275,C*.72);
        place(bubble,edge-width,C*.09,width,width*.5);
      } else row.style.gridTemplate = `repeat(${Math.ceil(n/cols)},${unit}px)/repeat(${cols},${unit}px)`;
    });
    place(dada, W*.82-d*.36, C-d*.96, d*.72,d);
    const depth = H-counterY;
    const w = tall ? Math.min(W*.46,depth*.69) : Math.min(W*.235,depth*1.24);
    const y = tall ? H-w*.53-9 : C+depth*.55-w*.25;
    const far = W-w-W*.015, near=W*.015;
    const h = w*(max===20 ? .86 : .48);
    const top = Math.min(y,H-h-14);
    place(goods.el,left?far:near,top,w,h);
    place(coins.el,left?near:far,top,w,h);
    return { W,H,C:counterY,left,tall,depth,trayY:y,ledge:C };
  } };
  return api;
}
