import sfx from '../../audio/sfx.js';
import { Paper, printMarks } from '../shop/paper.js';
import { GUESTS,shopArt } from '../shop/plan.js';
import { JOKES } from '../shop/jokes.js';
import { guest } from './plan.js';
import { quantity } from './economy.js';
import { node, image, button, painted, move, happyGuest, fullBox } from './stage.js';
import { room, grid, number, price, prop, tap, cue, arrow, frame, fits, glow } from './objects.js';
import { answer, hint } from '../voice.js';
import { thanks, asksForPicture } from './talk.js';

const bag=shopArt('bag');
const bagFront=fits(7/52*100,33/78*100,37/52*100,36/78*100);
const scanSound='shop_count';
export function sell(ui) {
  const {s,root,doIt,tall,left}=ui, t=s.plan[0], p=guest(s), g=t.good, who=p.who;
  const art=GUESTS[who];
  const portrait=pose=>who==='tinu'?'assets/art/final/next/green/tinu-wave.webp':art.art(pose);
  const good=shopArt(g), cost=p.n*2;
  room(root,tall);
  if (s.step==='cat') {
    let scanned=false;
    const scanCat=()=>{
      if (scanned) return;
      scanned=true;
      screen.replaceChildren();number(screen,'?',22,8,56,21);
      sfx.play('market_joke');
      void answer('gu_cat_bag');
      cat.firstChild.src=shopArt('chellar-guilty');
      cat.style.filter='';
      cat.lastChild.hidden=true;
      cue(next);
    };
    const cat=tap(root,'Scan Chellar',shopArt('chellar-bag'),scanCat,30,14,39,58);
    prop(root,shopArt('crate'),28,55,43,29);
    tap(root,'Ring the till',shopArt('till'),scanCat,70,43,24,32);
    const screen=node(root,fits(70,43,24,32)+';pointer-events:none');

    cue(cat);
    const next=arrow(root,()=>doIt('next'));
    return;
  }
  if (['wait','returns'].includes(s.step)) {
    prop(root,portrait(art?.ask),18,10,44,58);
    const sign=node(root,fits(56,20,31,23)+';'+frame);
    if (t.box) fullBox(sign,good);
    else for(const cell of grid(sign,p.n,Math.min(3,p.n),8,8,84,84)) image(cell,good);
    if (s.step==='wait') {
      if (t.wait) {
        prop(root,painted('wheelbarrow'),18,53,52,37);
        for(const slot of grid(root,10,5,26,56,29,14)) image(slot,good);
      } else {
        prop(root,shopArt('tray'),25,61,48,31);
        const stock=quantity(s,g);
        for(const [index,slot] of grid(root,p.n,Math.min(3,p.n),34,64,30,24).entries()) {
          if(index<stock) image(slot,good);
          else {
            const outline=node(slot,'inset:8%;border-radius:50%;border:2px dashed #804426');
            image(outline,good,'opacity:.18');
          }
        }
      }
      if (!t.silent) ui.say(t.wait?'order_full':'order_tomorrow');
    } else {
      prop(root,shopArt('tray'),25,61,48,31);
      for(const cell of grid(root,2,2,32,65,34,21)) image(cell,good);
      if (p.returns===2) void hint('gu_take_back');
    }
    arrow(root,()=>doIt('next'));
    return;
  }
  if (s.step==='joke') {
    const poses=JOKES[who+':'+g];
    const picture=poses?.[0].art() || happyGuest(who);
    const party=node(root,'inset:0');
    const hero=tap(party,'Another customer',picture,()=>leave(),37,tall?6:9,50,tall?69:72);
    // Keep both poses planted on the same spot, clear of the front of her bag.
    const actor=hero.firstChild;
    actor.style.objectPosition='center bottom';
    if(tall && who==='bear') Object.assign(actor.style,{left:'10%',width:'90%',height:'90%'});
    hero.style.background=tall && who==='bear'
      ? 'radial-gradient(ellipse 46% 4% at 55% 89%,#72350c66,transparent)'
      : 'radial-gradient(ellipse 37% 4% at 50% 99%,#72350c75,transparent)';
    if (poses) ui.after(950,()=>{hero.firstChild.src=poses.at(-1).art();});
    // Reprint her actual strokes at the same place on the bag she gave.
    const carried=node(party,(tall?fits(8,47,35,27):fits(14,47,31,43))+';pointer-events:none');
    image(carried,bag,'object-fit:fill;filter:drop-shadow(0 5px 3px #7036124d)');
    if(!poses) for(const [i,slot] of grid(carried,p.n,Math.min(5,p.n),15,16,70,22).entries()) {
      const item=image(slot,good);
      move(item,[{transform:'translateY(-64%)'},{transform:'none'}],360,i*40);
    }
    const drawing=node(carried,bagFront,'canvas');
    printMarks(drawing,s.marks);
    const leave=()=>{
      if(!ui.change('next')) return;
      const trip=move(party,[{transform:'none'},{transform:'translateX(104%)'}],550);
      if(!trip) return ui.finishTrip();
      // The sale is already safe. A touch skips the walk, as on delivery.
      const skip=node(root,'inset:0;touch-action:none');
      skip.addEventListener('pointerdown',()=>ui.finishTrip(),{once:true});
      ui.after(540,()=>ui.finishTrip());
    };
    if (thanks(who)) ui.after(420,()=>void answer(thanks(who)));
    arrow(root,leave);
    return;
  }
  if (s.step==='bag') {
    const hand=tap(root,'Give the bag',happyGuest(who),()=>doIt('give'),tall?53:61,tall?13:18,tall?41:34,tall?29:54);
    cue(hand);
    const paper=node(root,tall?fits(9,43,65,49):fits(8,13,52,78));
    image(paper,bag,'object-fit:fill');
    const canvas=node(paper,bagFront+';touch-action:none','canvas');
    prop(paper,painted('crayon'),73,43,27,22);
    ui.paper=new Paper(canvas,{marks:s.marks,onChange:m=>{s.marks=m;ui.save();}});
    // The grandparents always ask for a picture. For the others it is only a reminder.
    if (!s.marks.length && (asksForPicture(who) || s.plan.length===1 && t.people.length===1)) ui.say('mkt_bag_draw');
    arrow(root,()=>doIt('give'),'Hand over the bag');
    return;
  }
  const paying=s.step==='pay', pack=s.step==='pack';
  const at=left?61:17;
  const person=prop(root,paying && art ? shopArt(who+'-pay'):portrait(art?.ask),at,7,26,53);
  person.style.objectPosition='bottom';
  if (paying) {
    const remaining=cost-s.paid;
    price(root,remaining,left?30:47,15,23,12);
    const drawer=prop(root,shopArt('drawer'),16,56,68,38);
    drawer.style.objectFit='fill';
    // A pair of coin places for each piece of fruit. Fill left to right
    // from the actual payment balance, including on a mid-sale return.
    const receipt=node(root,fits(21,60,58,24)+';pointer-events:none');
    const groups=grid(receipt,p.n,Math.min(5,p.n),0,0,100,100);
    for (const [i,slot] of groups.entries()) {
      const paid=s.paid-2*i;
      const pair=node(slot,'inset:1% 3%;border-radius:2vmin;background:#fff0be28;box-shadow:inset 0 0 0 2px #fff2b95c');
      image(pair,good,'left:22%;width:56%;top:4%;height:44%');
      for(let k=0;k<2;k++) {
        const coin=image(pair,shopArt('coin1'),'left:'+(5+46*k)+'%;width:44%;top:51%;height:43%');
        if(k>=paid) coin.style.opacity='.25';
        else if(k===paid-1 && ui.action==='pay') move(coin,[{transform:'scale(.55)'},{transform:'none'}],180);
      }
    }
    if (cost>10) {
      prop(root,shopArt('reader'),left?15:62,28,22,27);
      const card=tap(root,'Tap the card',shopArt('card'),()=>doIt('pay'),left?37:45,31,18,20);
      cue(card);
    } else {
      const pay=tap(root,'Take a coin',shopArt('coin1'),()=>doIt('pay'),left?31:47,30,21,23);
      cue(pay);
      tap(root,'Put a coin in the drawer',null,()=>doIt('pay'),16,56,68,38);
    }
    if (!s.paid) ui.say((cost<=10?'mkt_total_':'order_price_')+cost,true);
    return;
  }

  const bubble=node(root,fits(left?25:45,tall?16:11,30,tall?15:22)+';'+frame);
  if (pack) fullBox(bubble,good);
  const want=pack?[]:grid(bubble,p.n,Math.min(5,p.n),5,7,90,86);
  for (const [i,cell] of want.entries()) {
    image(cell,good,'opacity:'+(s.checked && i>=s.bag?'.18':'1'));
    if(s.checked && i>=s.bag) cell.style.border='2px dashed #b57a3f';
  }
  const excess=s.bag>p.n && s.checked;
  if (excess) {
    const extra=tap(root,'Take one back',good,()=>doIt('undo'),at+7.5,1,11,13);
    // The shopper is bottom-aligned. The height of the actual painting
    // can be much less than its frame, especially when held upright.
    extra.style.visibility='hidden';
    extra.firstChild.style.objectPosition='bottom';
    const balance=()=>{
      const h=Math.min(person.offsetHeight,person.offsetWidth*person.naturalHeight/person.naturalWidth);
      const crown=person.offsetTop+person.offsetHeight-h*.92;
      extra.style.top=Math.max(0,crown-extra.offsetHeight)+'px';
      extra.style.visibility='';
    };
    if (person.naturalWidth) balance();
    else person.addEventListener('load',balance,{once:true});
  }
  const from=left?64:2, to=left?3:64;
  const till=tap(root,'Ring the till',shopArt('till'),()=>doIt('ring'),left?5:75,29,20,31);
  till.firstChild.style.objectPosition='bottom';
  const ledge=node(root,fits(from,60,34,32));
  image(ledge,shopArt('tray'),'object-fit:fill');
  const n=quantity(s,g);
  const slots=grid(ledge,Math.max(n,10),5,5,8,90,84);
  const beep=(dragged=false)=>{
    if (n) doIt('scan',{dragged,rushed:ui.rapid()});
  };
  function carry() {
    let down;
    // Every fruit here does the same thing. Give the last one the whole
    // tray to grab, and lift whichever fruit is closest to her finger.
    const fruit=slots.slice(0,n).map(slot=>image(slot,good,'padding:3%'));
    // A tap still serves the shopper. To record a count, the fruit itself
    // has to travel from the tray to the scanner or all the way to the bag.
    const b=button(ledge,'Scan '+g,e=>{
      if (!down || e.type==='click') return beep();
      if (down.id!==e.pointerId) return;
      if (!down.moved) beep();
      else if (over(e,scanner) || over(e,holder)) beep(true);
    },'inset:0;width:100%;height:100%');
    function over(e,el) {
      const r=el.getBoundingClientRect();
      return e.clientX>=r.left-10 && e.clientX<=r.right+10 &&
        e.clientY>=r.top-10 && e.clientY<=r.bottom+10;
    }
    b.addEventListener('pointerdown',e=>{
      if (e.isPrimary===false || down) return;
      let nearest, distance=Infinity;
      for (const f of fruit) {
        const r=f.getBoundingClientRect();
        const delta=Math.hypot(r.left+r.width/2-e.clientX,r.top+r.height/2-e.clientY);
        if (delta<distance) { nearest=f;distance=delta; }
      }
      down={x:e.clientX,y:e.clientY,id:e.pointerId,fruit:nearest};
      try {b.setPointerCapture(e.pointerId);} catch {}
    });
    const moveFruit=e=>{
      if(e.pointerId!==down?.id) return;
      const dx=e.clientX-down.x, dy=e.clientY-down.y;
      if (Math.hypot(dx,dy)>16) down.moved=true;
      b.style.transform='translate('+dx+'px,'+dy+'px)';
      if (down.moved) {
        down.fruit.style.zIndex=1;
        down.fruit.style.transform=b.style.transform;
      }
      ledge.style.zIndex=3;
    };
    b.addEventListener('pointermove',moveFruit);
    b.addEventListener('pointerup',moveFruit,true);
    for(const kind of ['pointerup','pointercancel','lostpointercapture']) b.addEventListener(kind,e=>{
      if (e.pointerId!==down?.id) return;
      down.fruit.style.transform=''; down.fruit.style.zIndex='';
      down=null; b.style.transform=''; ledge.style.zIndex='';
    });
  }
  if (n) carry();
  const scanner=tap(root,'Scan one',shopArt('scanner'),()=>beep(),38,66,22,21);
  if (!s.bag) cue(scanner);
  else till.style.filter=glow;
  if(pack) {
    const strips=node(root,fits(left?26:1,tall?57:46,73,tall?10:12)+';display:flex;justify-content:center;align-items:center;gap:.5vmin;pointer-events:none');
    for(let k=1;k<=5;k++) {
      const strip=button(strips,'Pack '+k,()=>doIt('strip',k),frame+';pointer-events:auto;position:relative;min-width:88px;flex:'+k+' 1 88px;height:100%;display:flex;align-items:center;justify-content:center;border-radius:1.5vmin');
      strip.disabled=n<k;
      strip.style.opacity=strip.disabled?'.46':'1';
      for(let j=0;j<k;j++) image(strip,good,'position:relative;width:'+(100/k)+'%;height:80%');
    }
    prop(root,painted('table'),to-2,83,37,16);
  }
  if(pack && tall) Object.assign(ledge.style,{top:'68%',height:'24%'});
  const holder=tap(root,'Put one back',pack?shopArt('tray'):bag,()=>doIt('undo'),to,pack&&tall?68:59,33,pack?(tall?19:28):35);
  holder.firstChild.style.objectFit='fill';
  const seen=pack?t.box+s.bag:s.bag;
  const contents=grid(holder,Math.max(10,seen),5,7,pack?10:39,86,pack?80:50);
  for(let i=0;i<contents.length;i++) {
    const slot=contents[i];
    if (i<seen) image(slot,good);
    else if(pack) slot.style.cssText+=';border:2px dashed #9c6039;border-radius:50%';
  }
  if (excess) holder.style.filter=glow;
  if (ui.action==='scan' || ui.action==='strip') {
    sfx.play(scanSound);ui.count(s.bag);
    move(scanner,[{filter:glow},{filter:'none'}],250);
  } else if (ui.action==='ring') {
    const item=excess?holder:bubble;
    move(item,[{filter:'none'},{filter:glow},{filter:'none'}],900);
    // Dada helps with the difference when a price check needs another try.
    if (!t.silent && s.checked) void answer((s.miscounts||0)>=3 ? 'gu_slowly' : excess ? 'gu_too_many' : 'gu_too_few');
  } else if(!s.bag && !s.checked && ui.action!=='undo') ui.say(pack?'mkt_job_ten':'mkt_scan');
}
