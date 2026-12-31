import { shopArt, GUESTS } from '../shop/plan.js';
import { rememberHand } from '../hand-samples.js';
import { logicalInk } from './order.js';
import { compare,actions } from './compare.js';
import { node,button,image,counter,painted,place } from './stage.js';
import { prop,tap,grid,fits,glow } from './objects.js';
import { capacity,quantity,available } from './economy.js';
import { guest,later,sum } from './plan.js';
import { Slip } from './slip.js';
import { stock,deliver } from './delivery.js';
import { count } from '../voice.js';

function line(s,t) {
  if (t.silent) return null;
  if (s.day===1 && s.inDay===1 && !s.missed) return 'order_mangoes';
  if (t.box) return 'order_pack';
  if (s.missed) return 'order_missing';
  return quantity(s,t.good)?'order_left':'order_want';
}
function balance(s) { return Math.min(capacity(s),available(s)); }
export function morning(ui) {
  // The other ten is already put away. Only this tray belongs on the
  // slip, in the number picker and in the handwriting comparison.
  const {root,s,doIt}=ui, t=s.plan[0], ten=s.step==='ten', cap=ten?10:capacity(s);
  const good=ten?'coin1':t.good;
  const list=ten?[{who:'ba',n:10}]:t.people;
  const stage=counter(root,list,good,cap,!!t?.box);
  const have=ten?10-s.needed:quantity(s,good);
  if(s.step==='order') {
    // Leave her writing space clear. The two trays come out with the
    // delivery, or earlier if there's actual stock left to count.
    if(!have) stage.goods.el.style.visibility='hidden';
  }
  const demand=ten?cap:sum(t);
  const draft = s.draft ||= {ink:[]};
  const practice=s.rec.practice?.[demand-have];
  if(s.step==='order' && !t.silent && !s.missed && (practice===2 || practice===-1) && !draft.guide) {
    if(practice===2) s.shown=true;
    else s.usedHelp=true;
    draft.guide={n:demand-have,startOnly:practice===-1};
    ui.save();
  }
  const slip=ui.slip=new Slip(root,stage,{
    good,max:cap,draft,guide:draft.guide,line:ten?'order_tray_question':line(s,t),scene:ui.scene(),
    save:()=>ui.save(),
    hint:s.step==='order' && !t.silent && demand-have>1 ? ()=>{
      s.usedHelp=true;
      ui.save();
      return Math.min(2,demand-have-1);
    } : null,
    send:order=>{
      if(order.independent && order.how==='numeral' && !s.missed && !s.shown && !s.usedHelp) {
        void rememberHand(logicalInk(order.ink),draft.read,{expected:demand-have,erased:order.erased,picked:!!draft.picked,traced:!!draft.guide});
      }
      if (ten) {doIt('send',order);return;}
      if (!ui.change('send',order)) return;
      slip.destroy();
      stage.goods.el.style.visibility=stage.coins.el.style.visibility='';
      ui.trip=deliver(root,stage,good,s.order.got,balance(s),()=>ui.finishTrip(),have);
    },
  });
  const dimensions=stage.arrange(root.clientWidth,root.clientHeight,ui.home);
  slip.arrange(dimensions);
  stock(stage,good,have,ten?s.till:balance(s));
  if (ten) {
    stage.guests[0].bubble.hidden=true;
    stage.coins.el.hidden=true;
    const sweep=tap(root,'Sweep instead',shopArt('drawer'),()=>doIt('sweep',s.needed),ui.tall?(ui.left?1:53):(ui.left?1:75),ui.tall?83:65,ui.tall?45:24,ui.tall?15:25);
    sweep.firstChild.style.objectFit='fill';
    const source=grid(sweep,s.till,Math.ceil(s.till/4),8,12,84,55);
    source.forEach(slot=>image(slot,shopArt('coin1')));
    stage.goods.el.style.filter=glow;
    prop(root,shopArt('coin1'),44,13,10,13);
    node(root,fits(55,13,10,13)+';font-weight:800;color:#693326;font-size:10vmin').textContent='?';
    return;
  }
  stage.coins.el.style.visibility='hidden';
  if (have || s.step==='arrived' || s.missed) compare(stage,have,s.step==='arrived');
  if(s.step==='order' && !have && !s.missed && !t.box) {
    for(const [i,{bubble,row,n}] of stage.guests.entries()) {
      const guest=t.people[i];
      if(t.numerals && !guest.counting) {
        row.style.display='none';
        const token=button(bubble,'Count the '+good+' with customer '+(i+1),()=>{
          if (s.step!=='order' || s.plan[0]!==t || guest.counting) return;
          guest.counting=t.opened=s.usedHelp=true;
          token.remove();
          row.style.display='grid';
          ui.save();
        },'inset:0;display:flex;align-items:center;justify-content:center;pointer-events:auto;background:none;padding:0;border:0;border-radius:32%;color:#633447;font-size:5.4vmin;font-weight:800');
        token.textContent=n;
        image(token,shopArt(good),'position:relative;width:48%;height:72%;margin-left:4%');
      } else if(t.scattered) {
        for(const [i,slot] of [...row.children].entries()) slot.style.transform='translateY('+(i%2===1?10:-10)+'%) rotate('+(i%2===1?12:-10)+'deg) scale(.88)';
      }
    }
  }
  if (t.box) {
    // The twenty-place counter stands higher. Keep the empty rings
    // above the slip in both layouts, including a picked number card.
    const {W,ledge,tall}=dimensions;
    const w=W*.33, h=Math.min(w*.43,ledge*.30);
    const edge=Math.min(ledge*(tall ? .94 : .84),slip.sheet.offsetTop-slip.sheet.offsetHeight*.20);
    const tray=place(node(root,'pointer-events:none'),W*.34,edge-h,w,h);
    image(tray,shopArt('tray'),'object-fit:fill');
    const cells=grid(tray,10,5,7,8,86,84);
    for(const [i,cell] of cells.entries()) {
      if(i<t.box) image(cell,shopArt(good));
      else cell.style.cssText+=';border-radius:50%;border:2px dashed #804426';
    }
  }
  if (s.step==='order') {
    const sellBack=Object.keys(s.shelf).find(g=>s.shelf[g] && g!==good && !later(s).includes(g));
    if(sellBack) {
      const cart=tap(root,'Return '+sellBack,painted('wheelbarrow'),()=>doIt('return',sellBack),2,28,17,21);
      prop(cart,shopArt(sellBack),16,12,35,38);
    }
    return;
  }
  slip.destroy();
  stage.pose.style.filter='';
  stage.pose.src=have>=demand ? GUESTS.dada.art('laughing') : GUESTS.dada.art('looking');
  const short=have<demand;
  if (s.order?.how==='card') {
    const picked=node(slip.sheet,'left:40%;top:-19%;width:20%;height:27%;background:#fff8de;border:3px solid #83462c;border-radius:22%;display:grid;place-items:center;box-shadow:0 6px #8c482b;color:#763276;font-size:6vmin;font-weight:800');
    picked.textContent=s.order.read;
  }
  if (!s.order) {
    slip.sheet.hidden=true;
    prop(root,shopArt('crate'),37,63,26,24);
    prop(root,shopArt(good),44,56,11,15);
  }
  const issue=short && have<cap;
  // Use the now empty payment side of the counter. The bell and the
  // onward arrow must never cover the marks she is checking.
  const side=stage.coins.el;
  const surface=place(node(root),side.offsetLeft,side.offsetTop,side.offsetWidth,
    Math.min(side.offsetWidth*.5,side.offsetHeight));
  actions(surface,issue,more=>more?doIt('more'):doIt(issue?'defer':'serve',guest(s).who));
  for (const {who,bubble,face,n} of stage.guests) {
    const pickGuest=()=>issue || have<n ? doIt('more') : doIt('serve',who);
    const pick=button(root,(issue?'Order more for ':'Serve ')+who,pickGuest,'background:transparent;border-radius:32%');
    Object.assign(pick.style,{left:bubble.style.left,top:bubble.style.top,width:bubble.style.width,height:bubble.style.height});
    if (!short) bubble.style.filter=glow;
    if(who==='dada') {
      stage.dada.setAttribute('aria-label','Serve Dada next');
      stage.dada.disabled=false;
      stage.send=pickGuest;
    } else {
      const person=button(face.parentNode,(issue?'Get more for ':'Choose ')+who,pickGuest,'pointer-events:auto');
      Object.assign(person.style,{top:face.style.top,left:face.style.left,width:face.style.width,height:face.style.height});
    }
  }
  if(issue) {
    stage.dada.disabled=false;
    stage.dada.setAttribute('aria-label','Call Dada back');
    stage.send=()=>doIt('more');
  }
  if(s.order?.taken.length) {
    prop(root,painted('wheelbarrow'),1,32,17,20);
    prop(root,shopArt(s.order.taken[0]),4,30,8,11);
  }

  if (!t.silent && ui.action!=='resume') {
    if (short) ui.say(s.order?.line||'order_short',true);
    else if(t.people.length>1) ui.say('order_start');
    else if (have===demand) ui.say('order_exact',true);
    else if (ui.action==='delivered' && s.order?.got) count(s.order.got,{speaker:'grandpa'});
  }
}
