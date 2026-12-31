import { prefersReducedMotion } from '../../../world/scene.js';
import { ShowingHand } from '../../hand.js';
import { idleClock, QUIET } from '../../timing.js';
import { handDown, tell } from '../../voice.js';
import speech from '../../../audio/speech.js';
import { item, picture } from './shore.js';
import { alsoEnglish } from './teller.js';

export const centre = el => {
  const r = el.getBoundingClientRect();
  return {x:r.left+r.width/2,y:r.top+r.height/2};
};
export function closeTo(el,x,y,pad=28) {
  const r = el.getBoundingClientRect();
  return x>=r.left-pad && x<=r.right+pad && y>=r.top-pad && y<=r.bottom+pad;
}
export function button(parent, name, cls, src, tap) {
  const b=item(parent,cls,'button',name);
  if (src) picture(b,src,'');
  b.onclick=tap;
  return b;
}

// One pointer, one job, one foreground clock per page of the box.
export class Stage {
  constructor(host,box) {
    this.box=box;
    this.host=host;
    this.page=box.play;
    this.hand=new ShowingHand(host,{calm:prefersReducedMotion});
    this.timers=new Set();
    this.reset=() => { this.cancel(); this.hand.hide(); };
    window.addEventListener('resize',this.reset);
    document.addEventListener('visibilitychange',this.reset);
    this.pulse=idleClock();
    this.tick();
  }
  get busy() { return !!this.drag || !!this.card?.busy; }
  async say(key) {
    // Never overlap the end of the previous page. If she already moved
    // on, don't say something that no longer fits the picture.
    const page=this.root;
    if (speech.current) await speech.current;
    if (!this.closed && this.root===page && !this.busy && !document.hidden) await tell(key,alsoEnglish(key,this.page,this.box.story));
  }
  tick() {
    if (this.closed) return;
    const dt=this.pulse(this.busy || !!document.querySelector('.play-entry-cover,[role="dialog"]'));
    if (dt>0) for (const timer of [...this.timers]) {
      timer.left-=dt;
      if (timer.left<=0) {
        this.timers.delete(timer);
        if (!this.closed) timer.run();
      }
    }
    if (!this.closed) this.frame=requestAnimationFrame(()=>this.tick());
  }
  later(ms,run) {
    const timer={left:ms,run};
    this.timers.add(timer);
    return timer;
  }
  cue(from,to,ms=QUIET) {
    this.timers.delete(this.pendingCue);
    this.pendingCue=this.later(ms,()=>{
      if (this.started || !from.isConnected) return;
      const a=centre(from), b=to?.getBoundingClientRect ? centre(to) : to || a;
      this.hand.show(a,b);
    });
  }
  cancel() {
    const d=this.drag;
    this.drag=null;
    if (d) { d.el.style.transform=''; d.el.classList.remove('sb-held'); }
  }
  carry(el,drop,move) {
    const update=e=>{
      const d=this.drag;
      if (!d || d.id!==e.pointerId || d.el!==el) return;
      const x=e.clientX,y=e.clientY,dx=x-d.x,dy=y-d.y;
      if (move) move({x,y,dx,dy,d});
      else el.style.transform='translate('+dx+'px,'+dy+'px)';
      if (e.type!=='pointerup') return;
      this.cancel();
      if (Math.hypot(dx,dy)>24 || d.rub) drop({x,y,dx,dy,d});
    };
    el.addEventListener('pointerdown',e=>{
      if (this.busy || this.lock || e.button!==0 || e.pointerType==='touch' && Math.max(e.width,e.height)>68) return;
      this.hand.hide();
      handDown();
      this.started=true;
      this.drag={id:e.pointerId,el,x:e.clientX,y:e.clientY,at:Date.now()};
      el.classList.add('sb-held');
      try { el.setPointerCapture(e.pointerId); } catch { /* Synthetic touch. */ }
    });
    el.addEventListener('pointermove',update);
    el.addEventListener('pointerup',update);
    for (const type of ['pointercancel','lostpointercapture']) el.addEventListener(type,e=>{
      if (e.pointerId===this.drag?.id) this.cancel();
    });
  }
  close() {
    this.closed=true;
    this.reset();
    this.timers.clear();
    this.card?.destroy();
    this.hand.destroy();
    cancelAnimationFrame(this.frame);
    window.removeEventListener('resize',this.reset);
    document.removeEventListener('visibilitychange',this.reset);
  }
}
