import { today } from '../../../state/session.js';
import { prefersReducedMotion } from '../../../world/scene.js';
import { newStep } from '../../voice.js';
import { QUIET } from '../../timing.js';
import { go, helped } from '../../goes.js';
import { button, Stage, closeTo } from './stage.js';
import { item, picture, printStone } from './shore.js';
import { usePicture, answered, choices, question, sceneFor } from './teller.js';

const home='family-home/mandir-', art='next/mandir/';
const pictures={
  name:art+'stone', balloon:'stickers/draw_balloon', fish:'riverlight/fish',
  hanuman:home+'hanuman-bless', cat:'riverlight/cat-sit', drum:'mandir-visitors/drum',
  heavy:art+'stone', fast:art+'squirrel-push', flower:home+'flower',
  rain:'props/rain_umbrella',night:'riverlight/moon',glasses:home+'dada-glasses', shoes:'gags/plays/shoes6',
};
const labels={
  stones:['The stone sinks','Write the name','It floats','The bridge'],
  squirrel:['Too heavy','Sand','The monkeys laughed','Three stripes'],
};

function slab(parent,book,cls,blank=false,slot=-1) {
  const rock=item(parent,'sb-mini '+cls);
  picture(rock,art+'stone','');
  const page=book.stories.stones.last.at(-1);
  if (!blank && page) printStone(rock,page.extra?.slot===slot ? page.extra:page);
  return rock;
}

export function panel(tile,id,n,book,doorArt) {
  const scene=item(tile,'sb-scene sb-'+id+'-'+n);
  tile.setAttribute('aria-label',labels[id][n]);
  if (id==='stones') {
    if (n===0) {
      slab(scene,book,'sb-down',true);
      picture(scene,'marks/bubble','sb-blub');
      picture(scene,home+'vaanar-sit','sb-above');
    } else if (n===1) {
      // Keep the clue inside the picture. The full writing stays on
      // the floating stone and in her saved story.
      const stone=slab(scene,book,'sb-writing');
      item(stone,'sb-chalk');
    } else if (n===2) {
      picture(scene,'riverlight/splash','sb-pop');
      slab(scene,book,'sb-rising');
    } else {
      for (let j=2;j>=0;j--) slab(scene,book,'sb-row-'+j,false,j);
    }
  } else {
    const poses=['push','roll','sandy','back'];
    if (n===0) slab(scene,book,'sb-heavy',true);
    if (n===2) picture(scene,home+'vaanar-sit','sb-above');
    const sq=item(scene,'sb-tiny');
    if (doorArt?.[poses[n]]) sq.append(doorArt[poses[n]]);
    else picture(sq,art+'squirrel-'+poses[n],'');
    if (n===3) stripes(sq,book.stories.squirrel?.last.at(-1)?.stripes);
  }
  return scene;
}

export function stripes(host,marks=[]) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 100 100');
  svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('class','sb-stripes');
  for (const mark of marks) {
    const path=document.createElementNS(ns,'polyline');
    path.setAttribute('points',mark.map(xy=>xy.join(',')).join(' '));
    svg.append(path);
  }
  host.append(svg);
  return svg;
}

function choice(parent,key,book) {
  const el=button(parent,key,'sb-answer',null);
  if (key==='name') slab(el,book,'sb-writing');
  else if (key==='pebbles' || key==='wobble') {
    slab(el,book,'sb-r1',true); slab(el,book,'sb-r2',true);
    if (key==='pebbles') {
      for (let j=0;j<3;j++) picture(el,art+'stone','sb-bit').style.top=(15+24*j)+'%';
    } else el.classList.add('sb-wobble');
  } else {
    picture(el,pictures[key],'sb-single'+(key==='hanuman' ? ' sb-murti':''));
    if (key==='fast') item(el,'sb-speed');
  }

  return el;
}

// A DOM clone alone loses every painted letter in the picture.
function copyTile(el) {
  const copy=el.cloneNode(true);
  const originals=el.querySelectorAll('canvas');
  copy.querySelectorAll('canvas').forEach((canvas,i)=>canvas.getContext('2d').drawImage(originals[i],0,0));
  return copy;
}

export class Telling extends Stage {
  constructor(host,box) {
    super(host,box);
    const p=this.page;
    this.id=sceneFor(box.id,p);
    this.mat=item(host,'sb-mat');
    item(this.mat,'sb-ledge');
    this.ba=button(this.mat,'Ask Ba','sb-ba','next/day/ba-listen',()=>this.hint(true));
    this.dada=picture(this.mat,'next/day/dada-listen','sb-dada');
    this.row=item(this.mat,'sb-row');
    this.tray=item(this.mat,'sb-tray');
    if (p.step==='order' || p.step==='lamp') this.order();
    else if (p.step==='count') this.count();
    else this.ask();
  }
  get problem() { return this.id+'-'+this.page.step+'-'+this.page.pos; }
  record(miss,d) {
    const p=this.page, story=this.box.story;
    story.goes=go(story.goes,{problem:this.problem,day:today(),started:d.at,miss,most:p.help,why:miss ? 'story gap':''});
    if (miss) p.slips++;
    this.box.save();
  }
  hint(asked) {
    if (this.busy || this.lock || !this.correct || this.shown) return;
    this.timers.delete(this.wait);
    const level=this.level=(this.level || 0)+1;
    if (level===1) {
      // A hint can point to the gap. Lighting the answer is already a
      // demonstration, even before the first movement of the hand.
      this.target.classList.add('sb-lit');
      if (this.page.help==='none') this.page.help='hint';
      this.box.story.goes=helped(this.box.story.goes,'hint',this.problem,asked);
      this.box.save();
    } else if (level===2) {
      this.page.help='shown';
      const story=this.box.story;
      story.goes=helped(story.goes,'shown',this.problem,asked);
      this.box.save();
      this.correct.classList.add('sb-lit');
    }
    else {
      this.shown=true;
      const wrong=Array.from(this.tray.children).filter(el=>el!==this.correct);
      if (wrong.length>1) wrong[0].hidden=true;
    }
    if (level<3) {
      this.wait=this.later(QUIET,()=>this.hint(false));
      return;
    }
    this.page.help='shown';
    const s=this.box.story;
    s.goes=helped(s.goes,'shown',this.problem,asked);
    this.box.save();
    this.correct.classList.add('sb-lit');
    this.hand.show(...[this.correct,this.target].map(el=>{
      const r=el.getBoundingClientRect();
      return {x:r.left+r.width/2,y:r.top+r.height/2};
    }));
  }
  miss(el) {
    this.lock=true;
    this.hand.hide();
    this.mat.classList.add('sb-look');
    this.target.classList.add('sb-gap');
    if (this.page.step==='order' && this.id==='stones') {
      const gap=this.target.querySelector('.sb-clue') || item(this.target,'sb-clue');
      // Show the consequence of the missing beat, never a duplicate answer.
      gap.replaceChildren();
      const n=this.page.pos;
      if (n===3) {
        slab(gap,this.box.book,'sb-row-0');
        slab(gap,this.box.book,'sb-row-2');
      } else {
        slab(gap,this.box.book,n===0 ? 'sb-writing':'sb-down',n!==2);
        if (n) picture(gap,'marks/bubble','sb-blub');
      }
    }
    if (this.page.step==='order' && this.id==='squirrel') {
      const gap=this.target.querySelector('.sb-clue') || item(this.target,'sb-clue');
      gap.replaceChildren();
      const n=this.page.pos;
      if (n===0) slab(gap,this.box.book,'sb-heavy',true);
      else if (n===2) {
        slab(gap,this.box.book,'sb-r1',true);
        slab(gap,this.box.book,'sb-r2',true);
      } else picture(gap,art+'squirrel-'+(n===1 ? 'push':'back'),'sb-single');
    }
    // See the piece slip out of the story. The hole that remains is the clue.
    const piece=copyTile(el);
    piece.disabled=true;
    piece.classList.add('sb-falling');
    this.target.append(piece);
    el.classList.add('sb-loose');
    this.later(810,()=>{
      this.lock=false;
      piece.remove();
      this.mat.classList.remove('sb-look');
      el.classList.remove('sb-loose');
    });
    this.timers.delete(this.wait);
    this.wait=this.later(QUIET,()=>this.hint(false));
  }
  choose(el,right,act) {
    if (right) this.correct=el;
    this.carry(el,({x,y,d})=>{
      if (!closeTo(this.target,x,y,38) && !closeTo(this.row,x,y,24)) return;
      this.record(!right,d);
      if (!right) { this.miss(el); return; }
      this.lock=true;
      this.timers.delete(this.wait);
      this.target.classList.remove('sb-gap');
      this.target.replaceChildren(copyTile(el));
      el.style.visibility='hidden';
      if (this.page.step==='joke') {
        this.ba.firstChild.src='assets/art/final/next/day/ba-laugh.webp';
        this.dada.src='assets/art/final/next/day/dada-laugh.webp';
      } else if (!prefersReducedMotion()) {
        this.ba.animate([{translate:'0 0'},{translate:'0 6%'},{translate:'0 0'}],{duration:370});
      }
      act();
      this.box.save();
      this.later(420,()=>this.box.advance());
    });
    el.onclick=()=>{
      if (!this.lock && !this.tapped) {
        this.tapped=true;
        this.started=false;
        this.cue(el,this.target,0);
      }
    };
  }
  order() {
    const p=this.page;
    const slots=[];
    for(let n=0;n<4;n++) {
      const tile=item(this.row,'sb-slot');
      if (n<p.pos) panel(tile,this.id,n,this.box.book);
      if (n===p.pos) { this.target=tile; tile.classList.add('sb-next'); }
      slots.push(tile);
    }
    if (p.step==='lamp') {
      const lamp=button(this.tray,'Tell the pictures','sb-lamp',home+'diya-lit',()=>{
        if (this.lock) return;
        this.lock=true;
        lamp.hidden=true;
        slots.forEach((el,n)=>this.later(630*n,()=>{
          for (const tile of slots) tile.classList.toggle('sb-lit',tile===el);
        }));
        this.later(2650,()=>{ p.step='why';this.box.save();this.box.advance(); });
      });
      this.cue(lamp,null,3500);
      return;
    }
    if (p.whole && !p.pos && !p.round) void this.say('bridge_both');
    else if (p.prediction) void this.say('box_next');
    else if (p.pos===0 && !p.quiet) void this.say('box_order');
    for (const n of choices(p)) {
      const el=button(this.tray,labels[this.id][n],'sb-tile',null);
      panel(el,this.id,n,this.box.book);
      this.choose(el,n===p.pos,()=>usePicture(p,n));
    }
    // A direction on the empty door, never a finger on the answer.
    this.cue(this.target,null,2800);
    this.wait=this.later(QUIET*2,()=>this.hint(false));
  }
  count() {
    const placed=this.box.story.now.placed;
    const row=item(this.row,'sb-span');
    for (let i=0;i<placed;i++) {
      const fixed=slab(row,this.box.book,'sb-fixed',true);
      const now=this.box.story.now;
      printStone(fixed,now.extra?.slot===i ? now.extra:now);
    }
    this.target=item(row,'sb-slot sb-next sb-missing');
    for (let i=placed;i<3;i++) item(this.target,'sb-outline');
    for (let i=0;i<3;i++) {
      const n=1+(i+this.page.version)%3;
      const group=button(this.tray,n===1 ? 'One stone':n+' stones','sb-answer sb-pack',null);
      for (let j=0;j<n;j++) slab(group,this.box.book,'sb-fixed');
      this.choose(group,n===3-placed,()=>{
        this.page.counted=true;
        this.page.step='play';
      });
    }
    this.cue(this.target,null,2800);
    this.wait=this.later(QUIET*2,()=>this.hint(false));
  }
  ask() {
    const p=this.page;
    const [line,...items]=question(p,this.id);
    this.row.classList.add('sb-why');
    const job=p.step==='job';
    const ask=item(this.row,'sb-question');
    if (this.id==='stones') {
      panel(ask,this.id,p.step==='joke' ? 1:2,this.box.book);
      if (p.step==='joke') picture(ask,pictures.cat,'sb-cat');
    } else {
      panel(ask,this.id,3,this.box.book);
      if (p.step==='joke') picture(ask,art+'stone','sb-cat');
    }
    this.target=item(this.row,'sb-slot sb-next');
    this.target.textContent='?';
    const right=items[0];
    for (let i=0;i<items.length;i++) {
      const key=items[(i+p.visit+p.version)%items.length];
      const el=choice(this.tray,key,this.box.book);
      this.choose(el,job || key===right,()=>{
        if (job) this.box.story.job={day:today(),key};
        answered(p);
      });
    }
    newStep();
    if (job || !p.quiet || p.step==='joke') void this.say(line);
    this.cue(this.target,null,2600);
    if (!job) this.wait=this.later(QUIET*2,()=>this.hint(false));
  }
}

export const styles=`
.sb-stage,.sb-mat,.sb-doors {position:absolute;inset:0;overflow:hidden;touch-action:none;isolation:isolate}
.sb-stage {background:#682f20 url('assets/art/final/family-home/mandir-room-empty.webp') center/cover}
.sb-stage button:not(.ss-ba,.ss-undo,.ss-again) {padding:0; border:none; background:transparent; touch-action:none}
.sb-stage img {pointer-events:none}
.sb-back.btn {position:absolute;left:2%;bottom:5%;z-index:8}
:where(.sb-doors,.sb-mat) img {position:absolute;width:100%;height:100%;object-fit:contain;inset:0}
.sb-doors,.sb-mat {background:radial-gradient(ellipse,#fffac212,#541d0c87)}
.sb-doors .sb-box {transform:scale(.93);filter:drop-shadow(0 9px 8px #3e1d17ab)}
.sb-pair,.sb-row,.sb-tray {position:absolute;display:flex;align-items:center;justify-content:center;gap:3vmin;inset:30% 8%;height:40%}
.sb-pair .sb-door,.sb-tray .sb-tile,.sb-slot,.sb-question,.sb-tray .sb-answer {
 position:relative;width:24vmin;aspect-ratio:1;border-radius:15% 15% 9% 9%;
 box-shadow:0 0 0 4px #d99743,0 0 0 8px #753511,0 0 0 10px #f5d079,0 10px 16px #36110288}
.sb-pair {top:34%;gap:4vw}
.sb-pair .sb-door {width:19vw}
.sb-door .sb-diya {transform:translateY(53%) scale(.34)}
.sb-door .sb-title {position:absolute;top:84%;left:15%;width:70%;background:#793722;box-shadow:0 0 0 3px #ecb96b;border-radius:12%}
.sb-door .sb-title canvas {width:92%;display:block;margin:2% auto}
.sb-door .sb-title+.sb-diya {transform:translate(48%,42%) scale(.3)}
.sb-prasad {position:absolute;bottom:3%;right:3%;width:19vmin;height:17vmin}
.sb-lit {filter:drop-shadow(0 0 10px #fffbce) drop-shadow(0 0 18px #ffa91b)}
.sb-scene {position:absolute;inset:0;overflow:hidden;border-radius:inherit;background:#92dadf url('assets/art/final/next/mandir/shore.webp') center/cover}
.sb-mini {position:absolute;width:78%;aspect-ratio:2.2;top:35%;left:11%}
.sb-scene .sb-mini img,.sb-answer .sb-mini img {object-fit:fill}
.sb-mini canvas {position:absolute;left:11%;width:78%;height:65%;top:26%;object-fit:contain}
.sb-mini.sb-down {top:68%;width:61%;left:20%;filter:brightness(.72);opacity:.88}
.sb-scene .sb-above {transform:translate(18%,-22%) scale(.53)}
.sb-scene .sb-blub {transform:translate(-23%,-4%) scale(.26)}
.sb-stones-1 .sb-writing canvas {clip-path:inset(0 50% 0 0)}
.sb-chalk {position:absolute;left:50%;top:25%;width:38%;height:18%;transform-origin:0 50%;transform:rotate(-37deg);
  border-radius:12% 8% 8% 12% / 50%;background:linear-gradient(#d5c395,#fffdfa 20%,#fff7db 54%,#e2c99d 84%,#c09a6e);
  box-shadow:0 2px 3px #24172977,inset 0 0 0 1px #95663259}
.sb-chalk::after {content:"";position:absolute;inset:0 -1% 0 auto;width:16%;border-radius:50%;background:#fffbed;
  box-shadow:inset 0 0 0 1px #a6804f55}
.sb-scene .sb-pop {transform:translateY(-5%) scale(.96)}
.sb-rising {top:27%}
.sb-mini.sb-row-0 {width:69%;top:65%;left:16%}
.sb-mini.sb-row-1 {width:53%;top:42%;left:23%}
.sb-mini.sb-row-2 {width:40%;top:25%;left:30%}
.sb-mini.sb-heavy {left:54%;top:44%;width:45%;height:31%}
.sb-door:has(.sb-title) .sb-mini {margin-top:-11%}
.sb-door:has(.sb-title) .sb-squirrel-3 .sb-tiny {inset:1% 12% 17%}
.sb-door .sb-scene {overflow:hidden}
.sb-squirrel-0 .sb-heavy img {object-fit:fill}
.sb-tiny {position:absolute;inset:6%}
.sb-squirrel-0 .sb-tiny {inset:35% 43% 12% 2%}
.sb-squirrel-2 .sb-tiny {inset:39% 34% 3% 0}
.sb-stripes {position:absolute;inset:0;width:100%;height:100%;fill:none;stroke:#fff0bd;stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round}
.sb-stage .sb-mat {background:radial-gradient(ellipse at 50% 22%,#a65a31bd,#582717df),url('assets/art/final/family-home/mandir-room-empty.webp') center/cover}
.sb-mat .sb-ba,.sb-mat .sb-dada {position:absolute;width:19vmin;height:21vmin;bottom:77%;left:28%;object-fit:contain;object-position:bottom}
.sb-ba img {object-position:bottom}
.sb-ledge {position:absolute;bottom:76%;left:24%;right:24%;height:1.8vmin;border-radius:1vmin;
 background:linear-gradient(#ffdb94,#b05722 48%,#5f230d);box-shadow:0 4px 7px #40180d80}
.sb-mat .sb-dada {top:auto;left:auto;right:28%}
.sb-row {inset:27% 6% auto;height:26%}
.sb-slot {background:#44221488;box-shadow:inset 0 0 10px #421611,0 0 0 4px #d49251}
.sb-slot.sb-next {background:#ffd47d57;outline:5px dashed #ffe7a5;outline-offset:-5px;color:#ffe5ab;display:grid;place-items:center;font:700 10vmin serif}
.sb-slot.sb-next.sb-gap {box-shadow:inset 0 0 2vmin #ec9441,0 0 2vmin #ffc465}
.sb-slot button {position:absolute;inset:0;border-radius:inherit}
.sb-tray {inset:61% 8% auto;height:29%}
.sb-tray .sb-answer {background:#ffedc6!important;overflow:hidden}
.sb-answer .sb-single {transform:scale(.83)}
/* The seated figure has a whole shrine's transparent surround. */
.sb-answer .sb-murti {transform:translate(-32%,23%) scale(3.9)}
.sb-mini.sb-r1,.sb-mini.sb-r2 {width:40%;height:72%;left:1%;top:14%}
.sb-mini.sb-r2 {left:59%}
.sb-wobble .sb-r1 {transform:rotate(-14deg)}
.sb-wobble .sb-r2 {transform:rotate(14deg)}
.sb-answer .sb-bit {width:22%!important;height:23%!important;left:39%!important;object-fit:fill!important}
.sb-speed {position:absolute;left:5%;top:47%;height:3%;width:28%;background:white;box-shadow:4px 9px white}
.sb-why .sb-slot {position:relative}
.sb-why .sb-slot .sb-answer {background:#ffedc6!important;overflow:hidden}
.sb-tray .sb-lamp {position:relative; width:23vmin;height:23vmin;filter:drop-shadow(0 0 16px #ffcc53)}
.sb-held {z-index:12!important;filter:drop-shadow(0 1vmin 1vmin #39120088)}
.sb-loose {rotate:-8deg}
.sb-falling {transform-origin:8% 0;animation:sb-fall .81s ease-in both}
@keyframes sb-fall {0%,35% {rotate:-4deg} 73%{rotate:16deg;opacity:1} 100% {rotate:24deg;opacity:0}}
.reduced-motion .sb-falling {animation:none}
.sb-look .sb-ba {rotate:8deg}
.sb-span,.sb-missing,.sb-pack {display:flex;align-items:center;justify-content:center;gap:1.7vmin}
.sb-span {width:100%;height:100%;border-radius:4vmin;background:url('assets/art/final/next/mandir/shore.webp') center 64%/cover}
.sb-span .sb-fixed,.sb-outline {width:20vmin;aspect-ratio:2.2}
.sb-fixed {position:relative;left:auto;top:auto}
.sb-missing.sb-next {display:flex;width:auto;aspect-ratio:auto;outline:0;background:none;box-shadow:none}
.sb-outline {border:4px dashed #fffccd;border-radius:26%;box-sizing:border-box;background:#ffcb5038}
.sb-pack {flex-direction:column;gap:.3vmin}
.sb-pack .sb-fixed {width:65%}
.sb-missing .sb-pack {height:100%;width:100%;flex-direction:row;gap:1.7vmin}
.sb-missing .sb-fixed {width:20vmin}
.sb-replay {position:absolute;right:-8%;top:-8%;width:36%;aspect-ratio:1;display:grid;place-items:center;color:#5d3018;
 border-radius:50%;background:#ffdf89;border:4px solid #fffae5;box-shadow:0 4px 4px #4b1e1680}
.sb-replay svg {width:72%;height:72%}
.sb-question .sb-cat {transform:translate(-28%,30%) scale(.36)}
.sb-question:has(.sb-cat) .sb-writing {top:21%}
.sb-clue {position:absolute;inset:0;overflow:hidden;border-radius:inherit;background:#4fadaf url('assets/art/final/next/mandir/shore.webp') center/cover}
.sb-clue .sb-blub {transform:translate(-20%,-5%) scale(.28)}
.sb-gap:after {content:'';position:absolute;inset:10%;border:4px dashed #fff8bd;border-radius:14%;pointer-events:none}
@media (orientation:portrait) {
 .sb-pair .sb-door {width:21vmin}
 .sb-mat .sb-ba,.sb-mat .sb-dada {height:21vmin}
 .sb-row,.sb-tray {inset-inline:3%;gap:3.3vmin}
 .sb-tray {top:54%}
 .sb-row .sb-question,.sb-row .sb-slot,.sb-tray .sb-tile,.sb-tray .sb-answer {width:20.2vmin}
}
`;
