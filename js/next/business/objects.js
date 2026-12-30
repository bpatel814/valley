import { image,node, button, move, painted } from './stage.js';
import { shopArt } from '../shop/plan.js';
import { finger } from './tools.js';
export const glow = 'drop-shadow(0 0 4px #fff) drop-shadow(0 0 12px #ffe384)';
export const frame = 'border:4px solid #774124;box-shadow:0 5px #8a4623,0 8px 9px #69321547;background:#fff6df;border-radius:26px';
export const fits = (x,y,w,h) => `left:${x}%;top:${y}%;width:${w}%;height:${h}%`;
export const prop = (root,src,...at) => image(root,src,fits(...at));
export function tap(root,label,src,fn,...at) {
  const b=button(root,label,fn,fits(...at));
  if (src) image(b,src);
  return b;
}
export function cue(b) {
  b.style.filter=glow;
  const hand=node(b,'pointer-events:none;bottom:0;right:0;width:min(46%,8vmin);height:min(48%,9vmin)');
  hand.innerHTML=finger;
  move(hand,[{transform:'translateY(0)'},{transform:'translateY(-14%)'},{transform:'none'}],750);
}
export function arrow(root,fn,label='Next',x=84,y=79) {
  const b=tap(root,label,null,fn,x,y,13,16);
  b.innerHTML='<svg viewBox="0 0 100 100" width="100%" height="100%"><circle cx="50" cy="51" r="45" fill="#843f22"/><circle cx="50" cy="47" r="43" fill="#4fa981" stroke="#633b27" stroke-width="4"/><path d="M23 47H77M51 24L77 47 51 70" fill="none" stroke="#fffde9" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  return b;
}
export function number(root,n,...at) {
  const el=node(root,fits(...at)+';font-size:5.6vmin;font-weight:900;color:#612d4a;line-height:1;display:grid;place-items:center;pointer-events:none');
  el.textContent=n;
  return el;
}
export function room(root,tall) {
  image(root,shopArt(tall?'room-tall':'room'),'object-fit:cover');
}
export function grid(root,n,cols,...at) {
  const rows=Math.ceil(n/cols);
  const board=node(root,fits(...at)+`;display:grid;grid-template:repeat(${rows},1fr)/repeat(${cols},1fr)`);
  return Array.from({length:n},()=>node(board,'position:relative'));
}
export function price(root,n,...at) {
  const tag=node(root,fits(...at)+';'+frame+';display:flex;align-items:center;justify-content:center');
  image(tag,shopArt('coin1'),'position:relative;width:35%;height:78%');
  const total=number(tag,n,0,0,60,100);
  total.style.position='relative';
  total.style.fontSize='4.8vmin';
  return tag;
}
export const downArrow='<svg viewBox="0 0 90 90" width="100%" height="100%"><path d="M45 9V76M16 48L45 76 74 48" fill="none" stroke="#6c3a22" stroke-width="21" stroke-linecap="round" stroke-linejoin="round"/><path d="M45 9V76M16 48L45 76 74 48" fill="none" stroke="#fffada" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// Deliberate pull to buy. An exploratory tap shows the path without spending.
export function pull(root,label,src,fn,x,y,w,h,tapToKeep=false) {
  const b=tap(root,label,src,e=>{ if (e.type==='click' && e.detail===0) fn(); },x,y,w,h);
  const drag=node(b,'pointer-events:none;bottom:1%;left:32%;width:36%;height:32%');
  drag.innerHTML=downArrow;
  let start;
  b.addEventListener('pointerdown',e=>{
    if(b.disabled || e.isPrimary===false || start || e.button>0 || Math.max(e.width,e.height)>48) return;
    start={id:e.pointerId,y:e.clientY,x:e.clientX};
    try { b.setPointerCapture(e.pointerId); } catch {}
  });
  b.addEventListener('pointermove',e=>{
    if(e.pointerId===start?.id) b.style.transform='translateY('+Math.min(95,Math.max(0,e.clientY-start.y))+'px)';
  });
  b.addEventListener('pointercancel',()=>{ start=null; b.style.transform=''; });
  b.addEventListener('pointerup',e=>{
    if (e.pointerId!==start?.id) return;
    b.style.transform='';
    const down=e.clientY-start.y;
    const across=Math.abs(e.clientX-start.x);
    if (!b.disabled && ((down>45 && down>across) || (tapToKeep && Math.hypot(down,across)<14))) fn();
    else move(drag,[{transform:'none'},{transform:'translateY(45%)'},{transform:'none'}],900);
    start=null;
  });
  return b;
}
export function keepsakes(root,s) {
  for (let i=0;i<s.things.length;i++) {
    const col=i%2;
    prop(root,shopArt('thing-'+s.things[i]),1+col*7,19+Math.floor(i/2)*7,7,7);
  }
  if (s.big.length) prop(root,painted('table'),78,42,21,20);
  if (s.big.length===2) prop(root,painted('wheelbarrow-big'),79,35,19,15);
}
