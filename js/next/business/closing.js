import { Paper, printMarks } from '../shop/paper.js';
import { shopArt } from '../shop/plan.js';
import { node,image,move,painted,tray,calm } from './stage.js';
import { capacity,project } from './economy.js';
import { room,grid,number,price,prop,tap,cue,arrow,pull,frame,fits,glow,keepsakes,downArrow } from './objects.js';
import { answer } from '../voice.js';

const jarArt='assets/art/final/ice-cream-shop/tip-jar.webp';
const projectArt=id=>id==='table'?painted('table'):id==='barrow'?painted('wheelbarrow-big'):shopArt('thing-'+id);
export function jar(root,n,at,gain=0) {
  const glass=node(root,fits(...at));
  image(glass,jarArt,'object-fit:fill');
  const spaces=Math.max(15,Math.ceil(Math.min(40,n)/5)*5);
  for (const [i,c] of grid(glass,spaces,5,15,22,70,55).entries()) {
    const index=spaces-5-Math.floor(i/5)*5+i%5;
    if(index>=n) continue;
    const coin=image(c,shopArt('coin1'));
    if(index>=n-gain) {
      const distance=c.getBoundingClientRect().top-glass.getBoundingClientRect().top;
      move(coin,[{transform:'translateY('+(-distance)+'px)'},{transform:'none'}],320,(index-n+gain)*17);
    }
  }
  price(glass,n,17,81,66,22);
  return glass;
}
function shutter(ui) {
  const {root,s,doIt}=ui;
  const opening=s.step==='shut';
  const door=node(root,'inset:0');
  image(door,shopArt('shutter'),'object-fit:fill');
  const sign=node(door,fits(20,10,60,47),'canvas');
  if (opening) {
    printMarks(sign,s.sign);
    keepsakes(door,s);
    // Hang the last three actual slips on the shutter. Never replace her
    // writing with a font or suggest that a selected tile is handwriting.
    for (const [i,slip] of s.slips.slice(-3).entries()) {
      const card=node(door,fits(23+i*18,58,15,15)+';transform:rotate('+(i-1)*4+'deg);pointer-events:none');
      image(card,painted('slip'),'object-fit:fill');
      const mark=node(card,fits(18,19,68,66),'canvas');
      printMarks(mark,slip.ink);
      prop(card,shopArt(slip.good),5,22,23,31);
      if(slip.how==='card') {
        mark.style.opacity=.25;
        number(card,slip.read,23,15,60,75);
      }
    }
    if (!s.sign.length) {
      prop(door,shopArt('keeper-hello'),38,12,24,43);
      prop(door,shopArt('mango'),25,25,13,20);
      prop(door,shopArt('apple'),62,25,13,20);
    }
    const lift=node(door,fits(45,75,10,14));
    lift.innerHTML='<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M50 88V16M17 50L50 16 83 50" stroke="#804320" stroke-width="25" stroke-linejoin="round" stroke-linecap="round" fill="none"/><path d="M50 88V16M17 50L50 16 83 50" stroke="#fff7d9" stroke-width="14" stroke-linejoin="round" stroke-linecap="round" fill="none"/></svg>';
    cue(lift);
    // The painting fills the screen. Only the sign and handle are the
    // latch, leaving the upper corners free for the three global controls.
    const latch=tap(door,'Open the shop',null,()=>doIt('open'),20,10,60,90);
    latch.addEventListener('pointerdown',e=>{
      if (e.isPrimary!==false) try { latch.setPointerCapture(e.pointerId); } catch {}
    });
    ui.say('mkt_open');
  } else {
    ui.paper=new Paper(sign,{marks:s.sign,onChange:m=>{s.sign=m;ui.save();}});
    prop(root,painted('crayon'),69,36,14,20);
    jar(root,s.jar,[8,59,22,32]);
    prop(root,'assets/art/final/next/stories/moon.webp',39,63,22,21);
    arrow(root,()=>doIt('tomorrow'),'Another day');
    if (ui.action!=='resume') ui.after(350,()=>void answer(ui.action==='save' && s.jar>s.jarAtOpen ? 'gu_saved' : 'gu_shop_shut'));
    ui.home.style.filter=glow;
  }
}
export function closeUI(ui) {
  const {root,s,doIt,tall}=ui;
  room(root,tall);
  if(['closed','shut'].includes(s.step)) return shutter(ui);
  if(s.step==='goods') {
    prop(root,painted('dada-accept'),40,6,26,49);
    for(const [i,g] of s.newGoods.entries()) {
      const option=tap(root,'Sell '+g,shopArt(g),()=>doIt('choose',g),12+47*i,48,29,36);
      option.style.cssText+=';'+frame;
      option.firstChild.style.padding='14%';
    }
    ui.say('order_goods');
    return;
  }
  if(s.step==='built') {
    prop(root,painted('dada-hammer'),12,13,34,53);
    const project=prop(root,projectArt(s.bought),41,29,46,45);
    move(project,[{transform:'translateY(12%)'},{transform:'none'}],500);
    if (ui.action!=='resume') ui.after(420,()=>void answer('gu_shop_grew'));
    arrow(root,()=>doIt('next'));
    return;
  }
  if (s.step==='choose') {
    const big=project(s);
    const offer=s.offer && !s.smallToday;
    const left=offer?15:34;
    if (big) {
      const x=offer?54:34;
      const cost=big.price;
      const progress=Math.min(1,s.jar/cost);
      prop(root,projectArt(big.id),x,12,34,32);
      const cloth=pull(root,'Pull to build '+big.id,shopArt('cloth'),()=>doIt('spend',big.id),x,12+progress*13,34,32-progress*13);
      if (s.jar<cost) {cloth.disabled=true; cloth.lastChild.hidden=true;}
      else { cloth.style.filter=glow; ui.say('order_cloth'); }
      price(root,cost,x+7,44,20,11);
    } else keepsakes(root,s);
    if(offer) {
      const item=pull(root,'Pull to buy '+s.offer,projectArt(s.offer),()=>doIt('spend',s.offer),left,13,28,30);
      if(s.jar<5) {item.disabled=true;item.lastChild.hidden=true;}
      price(root,5,left+4,44,20,11);
    }
    if(s.jar>0) {
      // A tap on the jar always saves. Only a purchase needs a pull.
      const onlySave=!(big && s.jar>=big.price) && !(offer && s.jar>=5);
      const save=pull(root,'Save the coins',null,()=>doIt('save'),34,57,41,37,true);
      const arrow=save.firstChild;
      jar(save,s.jar,[0,0,78,100],ui.jarGain);
      arrow.style.cssText+=';left:75%;top:30%;width:25%';
      save.append(arrow);
      if (onlySave) cue(save);
    } else {
      jar(root,0,[34,57,32,37]);
      arrow(root,()=>doIt('save'),'Close the shop');
    }
    if(offer) ui.say('order_choice');
    return;
  }
  if (ui.refilled) return showRefill(ui);
  sweepDrawer(ui);
}

function drawer(root) {
  const till=prop(root,shopArt('drawer'),23,5,54,39);
  till.style.objectFit='fill';
  return till;
}

// The ledger is already settled. This picture uses the drawer on either
// side of that one change, even if she bought extra or returned stock.
function showRefill(ui) {
  const {root,s,refilled,tall}=ui, still=calm(), cap=capacity(s);
  const ten=s.step==='ten';
  const scene=node(root,'inset:0');
  drawer(scene);
  const total=s.till+refilled;
  const columns=tall ? 5 : Math.min(10,Math.max(5,s.till,refilled));
  const money=ten ? grid(scene,s.till,Math.ceil(s.till/4),28,10,19,23) : grid(scene,total,columns,28,10,44,24);
  let group;
  if (ten) {
    // This whole group goes in together, just as it sits on the tray.
    group=node(scene,fits(48,10,25,23)+';border:3px solid #ffdd65;background:#fff8bc36;border-radius:2vmin');
    money.push(...grid(group,10,5,2,3,96,94));
  }
  for(const cell of money) image(cell,shopArt('coin1'));
  const amount=number(scene,total,16,18,11,9);
  amount.style.cssText+=';'+frame;

  const delivery=node(scene,'inset:0');
  prop(delivery,painted('dada-accept'),...(tall?[57,40,41,43]:[61,36,36,60]));
  const goods=[...new Set(s.sales.filter(sale=>sale.day===s.day).map(sale=>sale.star))].slice(0,3);
  if (goods.length) {
    const crate=node(delivery,fits(4,46,18,tall?8:13));
    image(crate,shopArt('crate'),'object-fit:fill');
    for(const [i,cell] of grid(crate,goods.length,goods.length,9,-46,82,86).entries()) image(cell,shopArt(goods[i]));
  }
  const trayOfCoins=tray(delivery,'Coins for tomorrow',cap);
  const position=cap===20 ? (tall?[4,55,58,39]:[25,51,38,44]) : (tall?[4,58,58,20]:[12,58,52,34]);
  trayOfCoins.el.style.cssText+=';'+fits(...position);
  const start=s.tray-refilled;
  const offset=ten ? 10 : 0;
  for(const cell of trayOfCoins.slots.slice(offset,offset+start)) image(cell,shopArt('coin1'));
  move(delivery,[{transform:'translateX(105%)'},{transform:'none'}],390);
  const line=ui.say('order_tray');
  const arrow=still && node(scene,fits(37,44,10,11));
  if (arrow) arrow.innerHTML=downArrow;
  for(let i=0;i<refilled;i++) {
    const target=trayOfCoins.slots[ten?i:start+i], source=money[s.till+i];
    ui.after(still ? 1050 : ten ? 900 : 850+i*630/Math.max(1,refilled-1),()=>{
      if(!scene.parentNode) return;
      const coin=source.firstChild;
      const a=source.getBoundingClientRect(), b=target.getBoundingClientRect();
      target.append(coin);
      const x=a.x-b.x+(a.width-b.width)/2, y=a.y-b.y+(a.height-b.height)/2;
      const scale=Math.min(a.width,a.height)/Math.min(b.width,b.height);
      move(coin,[{transform:`translate(${x}px,${y}px) scale(${scale})`},{transform:'none'}],ten?670:400);
      amount.textContent=total-i-1;
      if(arrow) arrow.hidden=true;
    });
  }
  if (ten) {
    // Pair each badge with its own tray before the full ten goes away.
    ui.after(1650,()=>{
      group.remove();
      number(scene,10,tall?63:13,tall?60:58,11,9).style.cssText+=';'+frame;
    });
    ui.after(2150,()=>{
      number(scene,'?',tall?63:13,80,11,9).style.cssText+=';'+frame+';filter:'+glow;
    });
  }
  const finish=()=>{
    if(!scene.parentNode) return;
    if(ten) return ui.finishTrip();
    scene.remove();
    sweepDrawer(ui,line);
  };
  // A deliberate skip ends the tray hint as well as the picture.
  tap(scene,ten?'Show the other tray':'Show my coins',null,()=>{if(scene.parentNode) ui.finishTrip();},0,0,100,100);
  ui.after(ten?3250:2300,finish);
}

function sweepDrawer(ui,line) {
  const {root,s,doIt}=ui, cap=capacity(s), due=cap-s.tray;
  const till=drawer(root);
  const money=grid(root,Math.max(1,s.till),s.till>15?8:5,28,10,44,24);
  for (let i=0;i<s.till;i++) image(money[i],shopArt('coin1'));
  const send=amount=>doIt('sweep',amount);
  // One transfer at a time. Dada puts the float back automatically on
  // early days. Only the spendable remainder goes into the glass jar.
  if(due) {
    const slots=tray(root,'Coins for tomorrow',cap);
    slots.el.style.cssText+=';'+fits(27,cap===20?54:59,46,cap===20?42:29);
    slots.slots.slice(0,s.tray).forEach(el=>image(el,shopArt('coin1')));
    prop(root,painted('dada-bow'),4,48,22,40);
    cue(tap(root,'Fill tomorrow’s tray',null,()=>send(due),27,54,46,42));
    if(s.guess!=null) number(root,s.guess,63,44,11,11);
  } else {
    jar(root,s.jar,[34,57,32,37],ui.jarGain);
    if(s.till) cue(tap(root,'Sweep to the jar',null,()=>send(s.till),34,57,32,37));
  }
  if(s.till) {
    const path=node(root,fits(45,44,10,11)+';pointer-events:none');
    path.innerHTML=downArrow;
  }
  const sweep=tap(root,'Sweep the coins',null,()=>send(1),23,5,54,39);
  let held;
  sweep.addEventListener('pointerdown',e=>{
    held=[e.clientX,e.clientY,e.pointerId];
    try {sweep.setPointerCapture(e.pointerId);} catch{}
  });
  sweep.addEventListener('pointermove',e=>{
    if(e.pointerId!==held?.[2]) return;
    const dy=Math.max(0,e.clientY-held[1]);
    const dx=e.clientX-held[0];
    money.forEach((el,i)=>el.style.transform='translate('+dx*(1-i*.01)+'px,'+dy*(1-i*.015)+'px)');
  });
  sweep.addEventListener('pointerup',e=>{
    if(e.pointerId===held?.[2] && e.clientY-held[1]>28) send(due||s.till||1);
    held=null;
  },true);
  sweep.addEventListener('pointercancel',()=>{held=null; money.forEach(el=>el.style.transform='');});
  if(s.returns.length) {
    prop(root,painted('wheelbarrow'),73,16,23,24);
    prop(root,shopArt(s.returns[0]),78,14,9,10);
  }
  if(!s.till) arrow(root,()=>send(1));
  // The guide can finish the tray line while the jar is already usable.
  if (line) line.then(()=>{if(till.isConnected && s.till) ui.say('order_jar');});
  else if(ui.action!=='sweep') ui.say(due?'order_tray':'order_jar');
}
