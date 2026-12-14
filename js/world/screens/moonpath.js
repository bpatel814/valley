import router,{homeButton,muteButton} from '../router.js';
import {paintArrow} from '../way-back.js';
import bus from '../bus.js';
import {readVoyage,patchVoyage} from '../../state/voyage.js';
import {createNightSound} from '../night-sound.js';
import {voyageVoice} from '../voyage-voice.js';
import {paintKit,clamp,ease,lerp} from '../river-paint.js';
import {start,door,tip,treasures,gap,buildThread,keepRun,measurePath} from '../moon-thread.js';

const soles=[[.419,.992],[.351,.992],[.343,.992],[.364,.992],[.425,.992],[.343,.992],[.343,.992],[.367,.992]];
const walk=soles.map((_,i)=>'walk'+i);
const resources=['cottage','moss','lotus','moon','star','night','braid','drops','sail','red','cat-sit','bear-sleep0','bear-sleep1','bear-sleep2','bear-sleep3',...walk];
async function paintings(trip){
  const images={};
  await Promise.all([...resources,...(trip.ink?['ink']:[])].map(async id=>{
    const img=new Image();img.src=id==='ink'?trip.ink:'assets/art/final/riverlight/'+id+'.webp';
    try { await img.decode(); images[id]=img; }catch{/* A decorative sprite can be skipped. */}
  }));
  if(!images.night||!images.walk0||!images.cottage)throw Error('Moonlit lake missing');
  // Let reflections and light fall away into the moving water.
  for(const key of ['moss','lotus','cottage']){
    const img=images[key];if(!img)continue;
    const glass=document.createElement('canvas');
    const w=glass.width=img.width,h=glass.height=img.height;
    const c=glass.getContext('2d');c.drawImage(img,0,0);
    c.globalCompositeOperation='destination-in';
    for(const fade of [c.createLinearGradient(0,0,w,0),c.createLinearGradient(0,0,0,h)]){
      fade.addColorStop(0,'transparent');fade.addColorStop(.092,'black');
      fade.addColorStop(.908,'black');fade.addColorStop(1,'transparent');
      c.fillStyle=fade;c.fillRect(0,0,w,h);
    }
    images[key]=glass;
  }
  return images;
}
function walkHome(host,trip,remembered,images){
  const root=document.createElement('div'),stage=document.createElement('canvas');
  root.className='riverlight moon-path';stage.className='river-stage';
  stage.setAttribute('aria-label','Draw a moonbeam from Bear to the little house');
  const home=homeButton(),mute=muteButton(),back=paintArrow(document.createElement('button'),'back');
  back.classList.add('river-back');back.setAttribute('aria-label','Take back the last piece of moonbeam');
  root.append(stage,home,mute,back);host.append(root);
  const ctx=stage.getContext('2d',{alpha:false}),kit=paintKit(ctx,images);
  const {draw,shadow,cloth,water,stroke}=kit;
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches||document.documentElement.classList.contains('reduced-motion');
  const sound=createNightSound();
  const voice=voyageVoice(root);
  let opening=true;
  bus.emit('voyage:marks',trip.strokes.slice(-4).map(({points})=>Math.round((.5-points[Math.floor(points.length/2)][1])*12)));
  bus.emit('voyage:score','walk');
  const play=(...a)=>sound.play(...a);
  let runs=remembered && remembered.quilt<1 ? remembered.runs : [];
  let quilt=runs.length ? remembered.quilt : 0;
  let path,walked=0,w,h,u,clock=0,prior=0,last=0,raf,stamp=-1,nightfall=null,alive=true;
  let active=null,cache=null,save=Promise.resolve(),sleep=null,souvenir='',depart=0,turn=1;
  const fingers=new Map();
  const world=p=>[p[0]*w,p[1]*h];
  function redraw() {
    path=measurePath(runs,w,h);cache=null;
    back.hidden=runs.length===0;
    root.dataset.pieces=String(runs.length);root.dataset.phase='walk';
    root.dataset.souvenir=souvenir;
  }
  function write(arrived=false){
    save=patchVoyage({night:{at:trip.at,runs,arrived,quilt}});
  }
  function measure(){
    if(active)lift(active.id);
    if(!root.clientWidth||!root.clientHeight)return;
    const fraction=path?.total?walked/path.total:1;
    w=root.clientWidth;h=root.clientHeight;u=Math.min(w,h);
    const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(2450000/(w*h)));
    stage.width=w*ratio;stage.height=h*ratio;
    ctx.setTransform(ratio,0,0,ratio,0,0);redraw();
    walked=path.total*fraction;
    if(sleep){root.dataset.phase='sleep';back.hidden=true;}
  }
  function buildBackdrop(){
    cache=document.createElement('canvas');cache.width=stage.width;cache.height=stage.height;
    const c=cache.getContext('2d'),p=paintKit(c,images);c.scale(stage.width/w,stage.height/h);
    const width=Math.max(w,h*1.5),height=width/1.5;
    p.draw('night',w*.5,(h-height)*.25,width,height,0,.5,0);
    p.draw('moss',...world(start),Math.min(.275*w,.38*h),null,0,.5,.58);
    const house=Math.min(.287*w,.41*h);
    p.draw('cottage',w*.846,h*.483,house,null,0,.5,.76);
    p.cloth(w*.928,h*.498,house*.22,trip.strokes,trip.ink,.118);
    if(path.total){
      const pts=path.pts.map(world);
      const b=Math.max(7,u*.019);
      p.stroke(pts,'#513941',b*1.3,.91);
      p.stroke(pts,'#f6b146',b*1.05);
      p.stroke(pts,'#ffeab4',b*.57,.85);
      // Interlock short lengths of the painted yarn along her exact line.
      for(let j=0;j<path.total;j+=b*1.19){
        const a=world(path.at(j)),z=world(path.at(j+b*1.28));
        const angle=Math.atan2(z[1]-a[1],z[0]-a[0]);
        p.draw('braid',...a,b*1.33,b,angle,0,.5);
      }
    }
  }
  function paint(dt){
    if(!cache)buildBackdrop();
    if(opening&&clock>355&&voice.ready()){
      opening=false;
      if(!path.home)voice.say('prewrite_plot_beartrail');
    }
    ctx.drawImage(cache,0,0,w,h);
    const time=calm?0:clock, motion=Math.sin(time/550);
    const size=u*(w/h<.92?.221:.232), from=walked;
    const speed=Math.min(.89*u,Math.max(.345*u,(path.total-walked)*.69));
    if(walked<path.total)walked=calm?path.total:Math.min(path.total,walked+speed*dt/1000);
    const moving=walked>from;
    const [x,y]=world(path.at(walked));
    water(w*start[0],h*start[1]+u*.063,u*.29,time,.38);
    water(w*.833,h*.492,u*.29,time,.33);
    for(const [id,p] of Object.entries(treasures)){
      const got=path.found.find(v=>v.id===id);
      const [a,b]=world(p);
      if(got&&walked>=got.at){
        if(got.at>from){
          souvenir=id;root.dataset.souvenir=id;
          if(id==='lotus')play('bubble',.8,3);
          play('star',.98,id==='star'?7:3);
        }
      }else{
        if(id==='lotus')water(a,b+.023*u,u*.19,time,.55);
        draw(id,a,b+.008*u*motion,id==='star'?u*.092:u*.168,null,.065*motion);
      }
    }
    if(active?.pts?.length>1){
      const points=active.pts.map(world);
      stroke(points,'#fff8d4',u*.017,.93);
      stroke(points,'#ffd488',u*.031,.31);
    }
    const end=world(tip(runs));
    if(!path.home){
      if(path.total-walked>size*.33)draw('star',...end,u*.052,null,.08*motion);
      if(!active&&clock-last>1100){
        // The first two inches are demonstrated. The rest is her decision.
        const f=calm?.255:clamp(((clock-last-1100)%3300)/1850);
        const a=world(door);
        const dx=lerp(end[0],a[0],f),dy=lerp(end[1],a[1],f)-u*.058*Math.sin(f*Math.PI);
        draw('red',dx,dy,u*.095,null,-Math.PI/2,.08,.08,false,calm?.8:clamp((1-f)*7));
      }
    }
    shadow(x,y,size*.49,.42);
    if(moving||path.total){
      const ahead=world(path.at(walked+size*.17)),behind=world(path.at(walked-size*.17));
      const dx=ahead[0]-behind[0];
      if(Math.abs(dx)>size*.04)turn=dx>0?1:-1;
      const tick=Math.floor(walked/(size*.103));
      if(tick!==stamp&&moving&&tick%4===0)play('step',.68,turn>0?1:-2);
      stamp=tick;
      const frame=moving?tick%8:1, img=images[walk[frame]]||images.walk0;
      const angle=clamp(Math.atan2(ahead[1]-behind[1],Math.abs(dx)),-.26,.26);
      const pose=images[walk[frame]]?frame:0;
      draw(walk[pose],x,y,img.width*size/240,img.height*size/240,calm?0:angle,...soles[pose],turn<0);
    }else{
      const yawn=(time+600)%9300;
      const id=yawn<520?0:yawn<1000?1:yawn<1890?2:yawn<2450?3:0;
      draw('bear-sleep'+id,x,y,null,size*.97,0,.5,.994);
    }
    if(souvenir){
      const when=path.found.find(it=>it.id===souvenir)?.at??0;
      const t=calm?1:ease((walked-when)/(size*.6));
      const [a,b]=world(treasures[souvenir]);
      draw(souvenir,lerp(a,x+turn*.223*size,t),lerp(b,y-.283*size,t)-Math.sin(t*Math.PI)*.08*u,u*.082*(1-t*.2),null,.055*motion);
    }
    if(path.home&&walked===path.total){
      if(nightfall===null){nightfall=clock;play('land');}
      if(clock-nightfall>670)bedtime();
    }
  }
  async function bedtime(){
    if(depart)return;
    depart=1;write(true);back.hidden=true;
    try {
      const {openGoodnight}=await import('../goodnight.js');
      if(!alive)return;
      root.dataset.phase='sleep';
      sleep=openGoodnight(root,{trip,sound,voice,calm,souvenir,quilt,remember:v=>{quilt=v;write(true);},again:()=>router.go('riverlight',{trip})});
      bus.emit('voyage:score','sleep');
    }catch(err){
      console.error('[moonpath]',err);depart=0;nightfall=null;previous();
    }
  }
  function tick(now){
    if(!alive||sleep)return;
    raf=requestAnimationFrame(tick);
    const dt=clamp(now-prior,0,65);
    if(document.hidden||dt<14)return;
    clock+=dt;prior=now;
    paint(dt);
  }
  function position(e){
    const b=stage.getBoundingClientRect();
    return [clamp((e.clientX-b.left)/b.width),clamp((e.clientY-b.top)/b.height)];
  }
  function down(e){
    if(e.button>0||path.home||depart)return;
    e.preventDefault();last=clock;
    fingers.set(e.pointerId,{id:e.pointerId,pts:[position(e)]});
    try{stage.setPointerCapture(e.pointerId);}catch{}
  }
  function move(e){
    const f=fingers.get(e.pointerId);
    if(!f||active&&active!==f||path.home)return;
    const p=position(e);
    if(gap(p,f.pts.at(-1))<(active?.005:.023))return;
    if(!active){active=f;bus.emit('stroke:start');}
    if(f.pts.length>=380)f.pts=f.pts.filter((_,i)=>i%2===0);
    f.pts.push(p);last=clock;
    play('thread',.69,Math.round((.5-p[1])*12));
  }
  function lift(id){
    const f=fingers.get(id);fingers.delete(id);
    if(!f||active!==f)return;
    const run=buildThread(runs,f.pts);
    if(run){runs=keepRun(runs,run);redraw();write();play('hop',.55);}
    active=null;last=run?clock:clock-1250;
    void save.finally(()=>{if(!active)bus.emit('stroke:end');});
  }
  function previous(){
    if(sleep||!runs.length){void router.go('map');return;}
    if(depart)return;
    runs=runs.slice(0,-1);redraw();walked=Math.min(walked,path.total);
    nightfall=null;souvenir=path.found.filter(it=>it.at<=walked).at(-1)?.id||'';
    write();play('step');last=clock;
  }
  const pause=()=>{if(active)lift(active.id);fingers.clear();return save;};
  stage.addEventListener('pointerdown',down);stage.addEventListener('pointermove',move);
  for(const name of ['pointercancel','pointerup','lostpointercapture'])stage.addEventListener(name,e=>lift(e.pointerId));
  back.addEventListener('click',previous);
  document.addEventListener('visibilitychange',pause);
  measure();souvenir=path.found.at(-1)?.id||'';root.dataset.souvenir=souvenir;
  const resize=new ResizeObserver(measure);resize.observe(root);
  raf=requestAnimationFrame(tick);
  return {pause,previous,busy:()=>!!active&&clock-last<1600,dispose(){
    alive=false;cancelAnimationFrame(raf);resize.disconnect();sound.dispose();sleep?.();
    document.removeEventListener('visibilitychange',pause);home.destroy?.();mute.destroy?.();
  }};
}
export default {
  id:'moonpath',
  async mount(host){
    const state=await readVoyage();
    const trip=state.book[0];
    if(!trip){host.append(homeButton());return;}
    this.visit=walkHome(host,trip,state.night,await paintings(trip));
  },
  busy(){return this.visit?.busy();},
  async beforeLeave(){await this.visit?.pause();},
  async beforeBreak(){await this.visit?.pause();},
  onBack(){this.visit?.previous();},
  unmount(){this.visit?.dispose();this.visit=null;}
};

