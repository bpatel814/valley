import { homeButton, muteButton } from '../../world/router.js';
import settings from '../../state/settings.js';
import sfx from '../../audio/sfx.js';
import * as voice from '../voice.js';
import { left } from '../goes.js';
import { flushHands } from '../hand-samples.js';
import { bring } from '../asks.js';
import { node } from './stage.js';
import { loadDay, saveDay } from './save-day.js';
import { act } from './day.js';
import { morning } from './morning.js';
import { sell } from './selling.js';
import { closeUI } from './closing.js';
import { talk, countFor } from './talk.js';
import { guest } from './plan.js';

class Shop {
  constructor(host, day, visitor) {
    this.visitor=visitor;
    this.s=day;
    this.home=homeButton();
    this.mute=muteButton();
    this.root=node(host,'inset:0;overflow:hidden;touch-action:none');
    host.append(this.home,this.mute);
    this.lastScan=-Infinity;
    this.observer=new ResizeObserver(()=>{
      const size=this.root.clientWidth+'/'+this.root.clientHeight;
      if (this.size===size || !this.ready) return;
      if (this.ui?.paper?.live || this.ui?.slip?.paper.live) {this.resizePending=true;return;}
      this.paint('resume');
    });
    this.observer.observe(this.root);
    for (const event of ['pointerup','pointercancel']) this.root.addEventListener(event,()=>{
      if(this.resizePending) {
        this.resizePending=false;
        this.paint('resume');
      }
    });
    this.root.addEventListener('contextmenu',e=>e.preventDefault());
  }
  meet() {
    const s=this.s;
    if (!this.visitor || s.day<5 || s.met || !s.plan.length || s.plan[0].silent) return;
    const day=s.day;
    void this.visitor.canMeet('shop').then(yes=>{
      if (!this.ready || s.met || day!==s.day || !s.plan.length || s.plan[0].silent) return;
      s.tinu=yes;
      if(yes && !s.plan.some(t=>t.silent) && s.plan.length) s.plan.push({good:'carrot',people:[{who:'tinu',n:1}],silent:true});
      if(!yes) s.plan=s.plan.filter(t=>!t.silent);
      this.save();
    }).catch(()=>{});
  }
  open(refilled) {
    this.ready=true;
    this.meet();
    this.paint(refilled?'refill':'resume');
  }
  clear() {
    const ui=this.ui;
    if(!ui) return;
    for(const id of ui.timers) clearTimeout(id);
    if(ui.trip) ui.trip();
    if(ui.slip && !ui.slip.done) ui.slip.destroy();
    ui.paper?.destroy();
    this.root.replaceChildren();
  }
  paint(action,jarGain=0) {
    this.clear();
    const root=this.root, s=this.s, revision=s.seq;
    // The ledger already moved the coins, including on a one-time
    // upgrade of an old question. A repaint never moves any money.
    const closing=s.step==='ten' || (s.step==='closing' && s.day<=3);
    const refilled=action==='refill' ? 10 : closing && (action==='next' || action==='delivered')
      ? Math.max(0,this.ui.tillAtEntry-s.till) : 0;
    this.size=root.clientWidth+'/'+root.clientHeight;
    this.home.style.filter='';
    if (!['scan','pay','undo','sweep','return'].includes(action)) voice.newStep();
    const ui=this.ui={
      root,s,home:this.home,timers:[],action,jarGain,tillAtEntry:s.till,refilled,
      left:settings.get().handedness==='left',tall:root.clientHeight>root.clientWidth*1.05,
      save:()=>this.save(),
      scene:()=>({who:guest(s)?.who,good:s.plan[0]?.good,day:s.day}),
      say:(line,answer=false)=>{
        const said=talk(line,ui.scene());
        return answer?voice.answer(...said):voice.hint(...said);
      },
      count:n=>voice.count(n,countFor(guest(s)?.who)),
      after:(ms,fn)=>ui.timers.push(setTimeout(fn,ms)),
      rapid:()=>{
        const now=performance.now(), rapid=now-this.lastScan<170;
        this.lastScan=now;
        return rapid;
      },
      change:(type,value)=>{
        if(!this.ready || this.ui!==ui || ui.paper?.live || ui.slip?.paper.live) return false;
        const prior=s.met;
        if(!act(s,revision,type,value)) return false;

        if(type==='tomorrow') this.meet();
        if(type==='pay'||type==='sweep'||type==='return') sfx.play('shop_coin');
        if(type==='ring') sfx.play('shop_bell');
        const writing=this.save();
        if (type==='give') {
          // A party gets a copy only after the sale is safe. Never take
          // anything out of the customer's bag or ring the same sale twice.
          const bag=s.bags.at(-1);
          if (bag?.who && bag.who!=='tinu') void writing.then(()=>bring('bag',
            {who:bag.who,good:bag.star,marks:bag.marks},
            {after:1600,still:()=>this.ready})).catch(()=>{});
        }
        if (!prior && s.met) void writing.then(()=>this.visitor?.met('shop')).catch(()=>{});
        return true;
      },
      doIt:(type,value)=>{
        const before=s.jar;
        if(ui.change(type,value)) this.paint(type,type==='sweep'?s.jar-before:0);
      },
      finishTrip:()=>{ui.trip=null;this.paint('delivered');},
    };
    root.dataset.step=s.step;
    if(refilled) closeUI(ui);
    else if(['order','arrived','ten'].includes(s.step)) morning(ui);
    else if(['shut','closed','goods','closing','choose','built'].includes(s.step)) closeUI(ui);
    else sell(ui);
  }
  save() {
    const writing=saveDay(this.s);
    writing.catch(()=>{});
    return writing;
  }
  busy() { return !!(this.ui?.slip?.paper.live || this.ui?.paper?.live); }
  async checkpoint(leaving) {
    if (this.busy()) return false;
    if (leaving && this.s.goes.open?.[this.s.problem]) {
      this.s.goes=left(this.s.goes,Date.now(),this.s.problem);
    }
    try {
      await Promise.all([this.save(),flushHands()]);
      return true;
    } catch { return false; } // Keep the same page and ink available to retry.
  }
  destroy() {
    this.ready=false;
    this.observer.disconnect();
    this.clear();
    this.home.destroy?.();
    this.mute.destroy?.();
    voice.newStep();
  }
}

// The quiet visitor arrives with the green. Until then the counter
// has no dependency on that room, its art, or its optional save.
export function shopRoom(visitor) {
  let shop;
  return {
    id:'corner-shop',
    async mount(host) {
      let refilled=false;
      shop=new Shop(host,await loadDay(()=>{refilled=true;}),visitor);
      shop.open(refilled);
    },
    async beforeLeave() { return shop ? shop.checkpoint(true) : true; },
    async beforeBreak() { return shop ? shop.checkpoint(false) : true; },
    busy() { return !!shop?.busy(); },
    unmount() { shop?.destroy(); shop=null; },
  };
}
import * as visitor from '../tinu.js';
export default shopRoom(visitor);
