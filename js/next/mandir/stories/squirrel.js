import { predict } from './teller.js';
import { today } from '../../../state/session.js';
import { newStep } from '../../voice.js';
import { go } from '../../goes.js';

import { Stage, button, centre, closeTo } from './stage.js';
import { item,picture } from './shore.js';
import { stripes } from './pages.js';
import { addPebbles, strokeBack, keepSquirrel, freshSquirrel, sandAfter } from './pebbles.js';

const art='next/mandir/';
const clamp=v=>Math.max(0,Math.min(100,v));
const source=pose=>'assets/art/final/'+art+'squirrel-'+pose+'.webp';
const short = () => Math.min(innerWidth,innerHeight);

export async function squirrelPictures() {
  const poses={};
  try {
    await Promise.all(['push','roll','sandy','shake','back','hand'].map(pose=>{
      const img=poses[pose]=new Image();
      img.alt=''; img.draggable=false;
      img.src=pose==='hand' ? 'assets/art/final/next/mandir/ram-hand.webp':source(pose);
      return img.decode();
    }));
    return {push:poses.push,back:poses.back};
  } catch { return null; }
}

export class Squirrel extends Stage {
  constructor(host,box) {
    super(host,box);
    item(host,'','style').textContent=css;
    this.story=box.story;
    if (this.page.step==='show') {
      this.s=this.page.puppet ||= {...freshSquirrel(),step:'gap',pebbles:3};
    } else {
      if (!this.story.now || this.story.now.step==='end') this.story.now=freshSquirrel(this.story.told);
      this.s=this.story.now;
    }
    this.box.save();
    this.draw();
  }
  say(key) { if (!this.page.quiet || this.page.step==='show') return super.say(key); }
  next(step) {
    this.s.step=step;
    if (step==='sand' && predict(this.page,1)) {
      this.box.save();
      this.box.advance();
      return;
    }
    this.box.save();
    this.draw();
  }
  draw() {
    this.timers.clear();
    newStep();
    this.hand.hide();
    this.lock=this.started=false;
    this.root?.remove();
    this.root=item(this.host,'sq-shore');
    const s=this.s;
    this.root.dataset.step=s.step;
    if (s.step==='heavy') this.heavy();
    else if (s.step==='sand') this.sand();
    else if (s.step==='run' || s.step==='gap') this.gap();
    else this.back();
  }
  animal(pose,cls='sq-animal') {
    const animal=item(this.root,cls);
    picture(animal,art+'squirrel-'+pose,'sq-pose');
    return animal;
  }
  heavy() {
    const rock=button(this.root,'Push the heavy stone','sq-heavy',art+'stone');
    const pet=this.animal('push');
    // Show the direction even with motion reduced or the hand at rest.
    const path=item(this.root,'sq-push-path');
    path.setAttribute('aria-hidden','true');
    path.innerHTML='<svg viewBox="0 0 300 70" width="100%" height="100%"><g fill="#fff6b5" stroke="#884622" stroke-width="4"><circle cx="20" cy="35" r="8"/><circle cx="54" cy="35" r="10"/><circle cx="95" cy="35" r="12"/><path d="M131 23H231V6Q231 0 239 4L292 31Q298 35 292 39L239 66Q231 70 231 64V47H131Q119 35 131 23Z"/></g></svg>';
    this.say('squirrel_try');
    const attempt=()=> {
      if (this.lock) return;
      this.lock=true;
      this.hand.hide();
      path.hidden=true;
      pet.classList.add('sq-effort');
      this.later(890,()=>this.next('sand'));
    };
    for (const el of [rock,pet]) this.carry(el,({x,y,dx})=>{
      if (closeTo(el===pet ? rock:pet,x,y,52) || (el===pet ? dx>36 : Math.abs(dx)>36)) attempt();
      else { this.started=false; this.cue(pet,rock,750); }
    },()=>{});
    this.cue(pet,rock,550);
  }
  sand() {
    item(this.root,'sq-dust');
    const pet=this.animal('roll'), s=this.s;
    const grains=[[31,60],[73,52],[34,72],[54,71],[29,54],[42,80],[72,59],[37,63],[60,77],[27,68]].map(([x,y])=>{
      const grain=item(pet,'sq-grain','span');
      grain.style.left=x+'%';
      grain.style.top=y+'%';
      return grain;
    });
    const coat=fraction=>grains.forEach((grain,i)=>{ grain.hidden=i>=fraction*grains.length; });
    coat(s.sand || 0);
    this.say('squirrel_sand');
    this.carry(pet,({d})=>{
      if (d.coat<1) {
        s.sand=d.coat;
        coat(s.sand);
      } else {
        this.lock=true;
        delete s.sand;
        s.step='run';
        coat(0);
        pet.firstChild.src=source('sandy');
        this.later(480,()=>this.draw());
      }
      this.box.save();
    },({x,y,dx,dy,d})=>{
      // Ignore tap jitter. Once moving, count the path, even across a reversal.
      if (!d.rub && Math.hypot(dx,dy)<3) return;
      d.rub=true;
      d.travel=(d.travel || 0)+Math.hypot(x-(d.lastX ?? d.x),y-(d.lastY ?? d.y));
      d.lastX=x; d.lastY=y;
      d.coat=sandAfter(s,d.travel,short());
      d.resetSand ||= ()=>coat(s.sand || 0);
      coat(d.coat);
      const k=Math.max(-1,Math.min(1,(dx+dy*.6)/(short()*.18)));
      pet.style.transform='translateX('+k*18+'%) rotate('+k*35+'deg)';
    });
    this.rubCue(pet);
  }
  rubCue(pet) {
    this.timers.delete(this.pendingCue);
    this.pendingCue=this.later(850,()=>{
      if (this.started || this.lock || !pet.isConnected) return;
      const a=centre(pet);
      this.hand.show(a,{x:a.x+short()*.18,y:a.y},a);
    });
  }
  gap() {
    const s=this.s, run=s.step==='run', puppet=this.page.step==='show';
    const scene=item(this.root,'sq-pair');
    const left=picture(scene,art+'stone','sq-left');
    picture(scene,art+'stone','sq-right');
    const slot=item(scene,'sq-gap');
    if (s.turn>=4) slot.classList.add('sq-double');
    slot.style.setProperty('--rows',s.need>=8 ? 2 : 1);
    slot.style.setProperty('--cols',s.need===8 ? 4 : 5);
    for (let j=0;j<s.need;j++) {
      const hole=item(slot,'sq-place');
      const index=s.turn>=4 ? (j%4)*2+Math.floor(j/4) : j;
      if (index<s.pebbles) picture(hole,art+'stone','');
    }
    if (!run && !puppet) slot.classList.add('sq-sand');
    if (run) {
      const pet=this.animal('sandy');
      this.carry(pet,({x,y,dy})=>{
        if (!closeTo(slot,x,y,65)) {
          this.started=false;
          this.cue(pet,slot,1100);
          return;
        }
        this.lock=true;
        pet.classList.add('sq-shake');
        pet.firstChild.src=source('shake');
        this.later(810,()=>this.next('gap'));
      });
      this.cue(pet,slot,920);
      return;
    }
    const start=puppet ? 3 : s.turn>=4 ? 4:0;
    if (s.pebbles===start) this.say(puppet ? 'squirrel_show':'squirrel_little');
    if (puppet) {
      const ba=item(this.root,'sq-listener');
      picture(ba,'people/ba/puppet','');
      picture(ba,'family-home/mandir-vaanar-sit','sq-puppet');
    } else this.animal('sandy','sq-watch');
    const choices=item(this.root,'sq-pile');
    const options=puppet ? [0,1] : s.turn>=3 ? [1,2] : [1];
    for (const n of options) {
      const el=button(choices,n ? (n===1 ? 'Carry a small pebble' : 'Carry two pebbles') : 'Try the big stone','sq-pebble',null);
      if (!n) el.classList.add('sq-too-big');
      for(let j=0;j<Math.max(n,1);j++) picture(el,art+'stone','');
      this.carry(el,({x,y,d})=>{
        if (!closeTo(slot,x,y,72)) { this.started=false; this.cue(el,slot,1100); return; }
        const ok=addPebbles(s,n);
        this.story.goes=go(this.story.goes,{problem:'gap-'+s.need,day:today(),miss:!ok,why:ok ? '' : 'too big',started:d.at});
        if (!ok) {
          this.page.slips++;
          left.classList.add('sq-loose');
          this.later(750,()=>left.classList.remove('sq-loose'));
          this.box.save();
          return;
        }
        if (s.step!=='stroke') { this.box.save(); this.draw(); return; }
        this.lock=true;
        for (const hole of slot.children) if (!hole.children.length) picture(hole,art+'stone','');
        if (puppet) {
          this.page.show=false;
          delete this.page.puppet;
          this.box.completed();
          this.later(760,()=>this.box.advance());
          return;
        }
        const ordering=predict(this.page,3);
        this.box.save();
        const friend=picture(this.root,'family-home/mandir-vaanar-sit','sq-friend');
        this.say('squirrel_laugh');
        this.later(1150,()=>{ friend.src='assets/art/final/family-home/mandir-vaanar-namaste.webp'; });
        this.later(1750,()=>ordering ? this.box.advance() : this.draw());
      });
      if (n===1 && !puppet && s.pebbles===start) this.cue(el,slot,970);
    }
    if (puppet) this.cue(slot,null,1650);
  }

  back() {
    const s=this.s;
    const pet=this.animal('back','sq-back');
    let marks=stripes(pet,s.stripes);
    const hand=picture(this.root,art+'ram-hand','sq-stroke-hand');
    hand.hidden=true;
    Promise.resolve(this.say('squirrel_hold')).then(()=>{
      if (!this.closed && !this.started) this.later(200,()=>{ if (!this.started) this.say('squirrel_stroke'); });
    });
    this.carry(pet,({d,dy})=>{
      hand.hidden=true;
      if (!d.path || dy<short()*.1 || !strokeBack(s,d.path,Date.now()-d.at)) {
        this.started=false;
        this.showStroke(pet);
        return;
      }
      marks.remove();
      marks=stripes(pet,s.stripes);
      if (s.step==='end') {
        this.lock=true;
        keepSquirrel(this.story,today());
        this.box.completed();
        this.say('squirrel_stripes');
        button(this.root,'Tell the story','sq-done','family-home/room-book',()=>this.box.advance());
      } else this.box.save();
    },({x,y,d})=>{
      const r=pet.getBoundingClientRect();
      const pt=(a,b)=>[clamp((a-r.left)*100/r.width),clamp((b-r.top)*100/r.height)];
      d.path ||= [pt(d.x,d.y)];
      if (d.path.length<256) d.path.push(pt(x,y));
      const [a,b]=d.path[0];
      const [end,low]=d.path.at(-1);
      if ((a+end)/2<42 || b>78 || low<39 || low-b<3) return;
      // A pale trail comes out behind the three fingers. It only becomes
      // one of her stripes after a deliberate downward stroke.
      if (!this.live) {
        this.live=stripes(pet,[[]]);
        this.live.style.opacity='.76';
      }
      this.live.firstChild.setAttribute('points',d.path.map(([u,v])=>
        [62+s.stripes.length*8+Math.max(-2,Math.min(2,(u-a)*.45)),44+Math.max(0,Math.min(37,v-b))].join(',')
      ).join(' '));
      hand.hidden=false;
      // Keep the wrist off the page even when she starts from the tail.
      const tx=Math.max(r.left+r.width*.55,Math.min(x,r.left+r.width*.84));
      const ty=Math.max(r.top+r.height*.4,Math.min(y,r.top+r.height*.86));
      hand.style.left=tx+'px';
      hand.style.top=ty+'px';
    });
    this.showStroke(pet);
  }
  showStroke(pet) {
    this.timers.delete(this.pendingCue);
    this.pendingCue=this.later(1300,()=>{
      if (this.lock || this.started) return;
      const r=pet.getBoundingClientRect();
      const x=r.left+(0.62+this.s.stripes.length*.08)*r.width;
      this.hand.show({x,y:r.top+.44*r.height},{x,y:r.top+.81*r.height});
    });
  }
  carry(el,drop,move) {
    super.carry(el,drop,move);
    el.addEventListener('pointerup',()=>{
      if (this.lock || this.busy || !el.isConnected || !this.started) return;
      this.started=false;
      const step=this.s.step;
      if (step==='heavy') this.cue(this.root.querySelector('.sq-animal'),this.root.querySelector('.sq-heavy'),700);
      if (step==='run' || step==='gap') this.cue(el,this.root.querySelector('.sq-gap'),750);
      if (step==='stroke') this.showStroke(el);
    });
  }
  cancel() {
    this.drag?.resetSand?.();
    super.cancel();
    if (!this.closed && this.s.step==='sand') {
      this.started=false;
      this.rubCue(this.root.querySelector('.sq-animal'));
    }
    this.live?.remove();
    this.live=null;
    const h=this.root?.querySelector('.sq-stroke-hand');
    if (h) h.hidden=true;
  }
}

const css=`
.sq-shore {position:absolute;inset:0;background:#70b2ac url("assets/art/final/next/mandir/shore.webp") center/100% 100%;overflow:hidden}
.sq-shore img {pointer-events:none;object-fit:contain;width:100%;height:100%}
.sq-heavy,.sq-animal,.sq-back,.sq-watch,.sq-friend,.sq-done,.sq-pair,.sq-pile {position:absolute}
.sq-heavy {width:43%;height:34%;left:46%;top:52%}
.sq-push-path {position:absolute;pointer-events:none;left:39%;top:66%;width:35%;height:11%;filter:drop-shadow(0 3px 5px #80310099)}
.sq-animal {width:33%;aspect-ratio:1.38;left:15%;top:67%;translate:0 -50%}
.sq-effort {animation:sq-push .17s ease-in-out 5 alternate;transform-origin:right bottom}
@keyframes sq-push {to{scale:.95 1.04}}
.sq-shore[data-step=sand] .sq-animal {left:27%;width:46%;top:69%}
.sq-shore[data-step=run] .sq-animal {left:37%;width:26%;top:79%}
.sq-dust {position:absolute;left:25%;width:50%;top:74%;height:16%;border-radius:50%;background:radial-gradient(ellipse, #ffcf7c, transparent 70%);pointer-events:none}
.sq-grain {position:absolute;pointer-events:none;font-size:1.25vmin;width:1em;height:.85em;border-radius:55% 40% 65% 43%;background:#ffda8a;
  box-shadow:1.1em .3em 0 -.1em #ffd579,.5em -.85em 0 -.13em #ffe8b0,-.9em -.42em 0 -.14em #edb453,-.6em .84em 0 -.2em #ffd786;
  filter:drop-shadow(0 .16em .1em #8f461b)}
.sq-grain:nth-child(odd) {rotate:53deg;font-size:1vmin}
.sq-pair {width:100%;height:27%;top:31%}
.sq-pair>img.sq-left,.sq-pair>img.sq-right {position:absolute;width:32%;height:100%;object-fit:fill;left:-3%}
.sq-pair>img.sq-right {left:auto;right:-3%}
.sq-gap {position:absolute;inset:12% 29%;display:grid;grid-template-columns:repeat(var(--cols),1fr);grid-template-rows:repeat(var(--rows),1fr);align-items:center;gap:2%;background:#18455238;border-radius:4vmin}
.sq-gap.sq-sand {background:radial-gradient(ellipse,#ffce75ad 20%,#ffe3af40 65%,transparent 85%)}
.sq-gap.sq-double {row-gap:9%;background:linear-gradient(#08506466 45%,#70513a 45% 55%,#08506466 55%)}
.sq-place {width:100%;height:100%;max-height:9vmin;border:3px dashed #ffedc9;border-radius:40%}
.sq-place img {object-fit:fill;filter:sepia(.5) brightness(1.35)}
.sq-pile {display:flex;left:22%;right:22%;top:69%;justify-content:center;gap:4vmin}
.sq-pebble {display:flex;align-items:center;justify-content:center;min-width:98px;min-height:94px;filter:drop-shadow(0 2px 8px #ffdc89)}
.sq-pebble img {width:max(78px,13vmin);height:max(68px,11vmin);object-fit:fill;filter:sepia(.5) brightness(1.35)}
.sq-too-big img {width:24vmin;height:16vmin;filter:none}
.sq-watch,.sq-shore img.sq-watch,.sq-shore img.sq-friend {width:21%;height:24%;left:5%;top:61%}
.sq-listener {position:absolute;left:10%;top:61%;height:24vmin;aspect-ratio:.7}
.sq-listener img.sq-puppet {position:absolute;width:55%;height:42%;left:54%;top:-10%}
.sq-shore img.sq-friend {left:75%}
.sq-shake {top:51%!important;animation:sq-toss .13s ease-in-out 6 alternate}
.sq-loose {rotate:8deg}
@keyframes sq-toss {from{rotate:-6deg}to{rotate:7deg}}
.sq-back {width:78vmin;aspect-ratio:1.16;top:50%;left:50%;translate:-50% -50%;filter:drop-shadow(0 9px 8px #4c352652)}
.sq-shore img.sq-stroke-hand {position:absolute;width:55vw;height:auto;translate:-5% -96%;z-index:15}
.sq-done {width:max(98px,15vmin);height:max(98px,15vmin);right:8%;bottom:10%;filter:drop-shadow(0 0 14px #fff5a4)}
@media (orientation:portrait) {
  .sq-shore {background-image:url("assets/art/final/next/mandir/shore-tall.webp")}
  .sq-animal {width:40%;left:8%}
  .sq-shore[data-step=sand] .sq-animal {width:62%;left:19%}
  .sq-shore[data-step=run] .sq-animal {width:35%;left:32%}
  .sq-pair {height:17%;top:39%}
  .sq-place {max-height:7vmin}
}
.reduced-motion .sq-effort,.reduced-motion .sq-shake {animation:none}
@media (prefers-reduced-motion:reduce) { .sq-effort,.sq-shake {animation:none} }
`;
