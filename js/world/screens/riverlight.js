import router,{homeButton,muteButton} from '../router.js';
import {paintArrow} from '../way-back.js';
import bus from '../bus.js';
import {readVoyage,patchVoyage,cleanTrip,completeTrip} from '../../state/voyage.js';
import {progressFor,tryLine,settleArch,INITIAL} from '../sail-lines.js';
import {nextHomeOn} from '../../next/pref.js';
import {loadBoat,saveBoat,planHide,afterFind,steps,trails,paintPrint,ROUTES,REEDS} from '../../next/boat-tracks.js';
import {loadArt,loadGuests,guestPose,paintKit,palette,clamp,lerp,ease} from '../river-paint.js';
import {createRiverSound} from '../river-sound.js';
import sfx from '../../audio/sfx.js';
import {voyageVoice} from '../voyage-voice.js';

const sin=Math.sin, pi=Math.PI;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const pitch=points=>Math.round((.5-points[Math.floor(points.length/2)][1])*12);
const point=(x,y)=>({x,y});
const keyOf=d=>d.stage==='invite'?INITIAL[d.parent]||'M':(d.letter||'arc');
// What is new each time, from how many trips there have been. Two other people wave from the
// islands. The second time there is ice cream for one more, the third for two more. And every
// third trip is hers all through: nothing dotted on the sail, and it is she who hides Chellar.
const COUPLES=[['mama','daddy'],['ba','dada'],['daddy','ba'],['dada','mama']];
const hersOn=turn=>turn%3===2;
const SCOOPS=['mango','strawberry','blueberry','chocolate','mint','vanilla'];
const drawing=d=>d.stage==='draw'||d.stage==='invite';
const nameOf=d=>d.stage==='invite'?'invite':'strokes';
const nextColor=part=>[0,1,2,0][part%4];
const reduced=()=>document.documentElement.classList.contains('reduced-motion')||matchMedia('(prefers-reduced-motion:reduce)').matches;

/** The next trip. In the new Valley its number says what is new about it. */
function nextTrip(state,seek,flavor){
  const turn=seek?seek.finds:0,plain=state.book.length&&!state.book[0].letter?'R':'';
  return cleanTrip({turn,letter:seek&&hersOn(turn)?'own':plain,flavor:state.flavor||flavor});
}
function makeVisit(host,state,images,d,sideTrip,seek=null){
  const root=document.createElement('div'),canvas=document.createElement('canvas');
  root.className='riverlight';
  canvas.className='river-stage';canvas.role='img';
  const back=paintArrow(document.createElement('button'),'back');
  back.classList.add('river-back');back.type='button';
  const home=homeButton(),mute=muteButton();
  root.append(canvas,home,mute,back);host.append(root);
  const ctx=canvas.getContext('2d',{alpha:false});
  const {draw,toy,shadow,stroke,cloth,water,boat,plate,swimmer}=paintKit(ctx,images);
  const sound=createRiverSound(d.strokes.slice(-4).map(s=>pitch(s.points)));
  const voice=voyageVoice(root);
  const play=(...args)=>sound.play(...args);
  let W,H,U,S,portrait,dpr,frame,alive=true;
  let time=0,entered=0,lastAction=0,prior=0,calm=reduced(),penDown=false;
  let guide,swatch=0,miss,errors=0,active,drift=null,boatSpeed=0,boarding=-5000,launch=-5000;
  let toss,guess,leap,wiggle=0,fish=null,finish=0;
  // The new Valley's hide and seek (js/next/boat-tracks.js). `seek` is null in the old one,
  // where she still chooses the place herself.
  let hunt=null,eyes=0,eyesAt=0,misses=0,settling=null,quest=null,worn=[],heads={},served=false,giggled=0;
  const hers=()=>!!seek&&hersOn(d.turn),pair=()=>seek?COUPLES[d.turn%COUPLES.length]:COUPLES[0];
  let left=0;const extra=()=>seek&&!sideTrip?Math.min(2,d.turn):0;left=extra();
  const COVER=2900;
  let rowing=0,targets={},save=Promise.resolve(),pointers=new Map();
  const waitSounds=[],COME=1500; // how soon a finished page sends somebody to fetch her
  const later=(delay,fn)=>waitSounds.push([time+delay,fn]);
  const inScene=(stage)=>d.stage===stage;
  const hit=(p,n)=>targets[n]&&distance(p,targets[n])<=targets[n].r;
  const target=(n,x,y,r)=>targets[n]={x,y,r:Math.max(30,r)};
  const a11y=()=> {
    bus.emit('voyage:marks',d.strokes.slice(-4).map(s=>pitch(s.points)));
    bus.emit('voyage:score',d.stage);
    root.dataset.phase=d.stage;
    canvas.setAttribute('aria-label',({
      draw:'Draw on the sail with Chellar',lake:'Steer to Bear, then choose a shore',
      invite:'Sign the invitation for '+d.parent,hide:seek&&!hers()?'Everybody covers their eyes':'Hide Chellar under the sail or in the basket',
      guess:'Find Chellar',serve:'Share the ice cream',end:'Our picnic story'
    })[d.stage]);
    if(drawing(d)){
      guide=progressFor(keyOf(d),d[nameOf(d)]);
      swatch=nextColor(guide.part);
      root.dataset.part=String(guide.part);root.dataset.ready=String(!!guide.done);
    } else {guide=null;delete root.dataset.part;delete root.dataset.ready;}
    back.hidden=inScene('draw')&&!d.strokes.length;
    back.setAttribute('aria-label',drawing(d)&&d[nameOf(d)].length?'Undo my last line':'Go back one page');
    root.dataset.bear=String(d.bear);
    root.dataset.parent=d.parent;
    root.dataset.spot=d.spot;
    root.dataset.gag=d.gag;
  };
  function remember() {
    if(sideTrip||served||inScene('end')||toss)return;
    save=patchVoyage({draft:d}).then(ok=>{root.dataset.saved=ok?'yes':'session';});
  }
  // A restored visit can start on any of these pages. Use the same scene
  // clock as the leap and the reveal so Back also retires delayed lines.
  let opening=true;
  function welcome(){
    if(drawing(d)){
      if(guide.done)return;
      const key=keyOf(d);
      const line=inScene('invite')?{daddy:'voyage_daddy',mama:'voyage_mama'}[d.parent]:{arc:'voyage_sail_arc',R:'voyage_sail_r'}[key];
      if(line)voice.say(line);
    }else if(inScene('lake')){
      voice.say(d.bear?'living_message_invitation':'voyage_bear');
    }else if(inScene('hide')){if(!seek||hers())voice.say('voyage_hide');}
    else if(inScene('guess'))voice.say('hide_chellar');
    else if(inScene('serve')&&!toss)voice.say('beach_picnic_choose');
  }
  function scene(stage){
    active=null;pointers.clear();miss=guess=leap=toss=drift=null;errors=0;
    entered=lastAction=time;waitSounds.length=0;
    d.stage=stage;targets={};
    if(seek&&stage==='hide')coverEyes();
    if(seek&&stage==='guess'&&!hunt&&!hers())startHunt();
    a11y();remember();paint();
    opening=false;
    if(stage!=='serve')later(stage==='guess'?810:stage==='lake'?740:245,welcome);
  }
  /** Everybody covers their eyes, and so does the picture: one, two, three. */
  /** The hiding she was in the middle of, or a new one. */
  function startHunt(){
    hunt=seek.now||planHide(seek);misses=0;d.spot=hunt.place==='sail'?'sail':'basket';
    if(!seek.now){seek={...seek,now:hunt};void saveBoat(seek);}
  }
  function coverEyes(){
    if(hers())return; // this time it is she who hides him, and the guest who covers his eyes
    eyesAt=time;startHunt();
    for(const i of [0,1,2])later(760+i*560,()=>sfx.play('knock'));
    later(2210,()=>sfx.play('sheet_swish'));
    later(COVER-420,()=>{scene('guess');eyesAt=time-(COVER-420);});
  }
  function drawEyes(){
    const t=time-eyesAt;if(!eyesAt||t>COVER+260)return;
    const shut=calm?(t>420&&t<COVER?1:0):t<420?0:t<COVER-300?ease(clamp((t-420)/300)):1-ease(clamp((t-(COVER-300))/520));
    if(shut<=0)return;
    // Two soft lids, dark enough that nobody can see where he goes.
    ctx.save();ctx.fillStyle='#2f2348';
    ctx.beginPath();ctx.rect(0,0,W,H*.5*shut);ctx.ellipse(W/2,H*.5*shut,W*.62,H*.09*shut,0,0,pi*2);ctx.fill();
    ctx.beginPath();ctx.rect(0,H-H*.5*shut,W,H*.5*shut+2);ctx.ellipse(W/2,H-H*.5*shut,W*.62,H*.06*shut,0,0,pi*2);ctx.fill();
    const n=Math.floor((t-760)/560);
    if(shut>.9&&n>=0&&n<3){const k=clamp((t-760-n*560)/180);ctx.fillStyle='#ffe9a8';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 '+Math.round(U*.3*(.7+.3*k))+'px ui-rounded, system-ui, sans-serif';ctx.fillText(String(n+1),W/2,H/2);}
    ctx.restore();
  }
  function measure(){
    W=root.clientWidth;H=root.clientHeight;if(!W||!H)return;
    dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(2600000/(W*H)));
    canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    U=Math.min(W,H);portrait=W/H<.92;
    S=Math.min(W*(portrait?.884:.606),H*(portrait?.571:.748));
    keepPartial();drift=null;paint();
  }
  function background(name){
    // The image is drawn in the same buffer for an exact replay/capture.
    const img=images[name],width=Math.max(W,H*img.width/img.height),height=width*img.height/img.width;
    ctx.drawImage(img,(W-width)/2,(H-height)*(name==='lake'?.31:.54),width,height);
  }
  /** Her boat at the beach, under the sail. Upright there is less room below: it lies higher, and smaller. */
  const berth=()=>({y:H*(portrait?.852:.901),w:portrait?S*.86:Math.min(S*.97,H*.68)});
  function page(){
    const isInvite=inScene('invite'), key=keyOf(d), n=nameOf(d);
    const x=W*.5,y=H*(portrait?.455:.444),left=x-S/2;
    target('paper',x,y,S*.5); const t=time-entered;
    const glow=calm?0:sin(time/530);
    const trace=active?.kind==='ink'?active:null;
    // How long her finished page has been waiting for her: from 0 to 1 as they set off.
    const come=guide.done&&!trace?clamp((time-lastAction-COME)/(calm?1:680)):0;
    const helper=state.counts[key]||0;
    const hint=time-lastAction>1800||errors>0;
    const scale=portrait?Math.min(W*.22,(H*.46-S*.5)/(isInvite?1.35:1)):Math.min(.23*W,H*.36);
    const ax=portrait?W*.198:left*.55,ay=portrait?H*.932:H*.72;
    const shore=()=>{
      if(!portrait){
        draw('isle',ax,ay,scale*1.24,scale*.78,0,.5,.72);
        water(ax,ay+.14*scale,scale*1.25,calm?0:time);
      }else draw('isle',ax,ay,scale*1.33,scale*.68,0,.5,.72);
      if(isInvite){
        const h=scale*1.35;
        shadow(ax,ay,h*.4);
        const pointing=come>0&&(calm||sin(time/900)>-.35);
        draw(guestPose(d.parent,pointing?'ordering':guide.done?'glad':trace?'catching':'looking'),ax,ay,null,h,0,.5,1,d.parent==='daddy'&&!pointing);
      } else {
        shadow(ax,ay,scale*.5);
        const pose=guide.done?'laugh':trace?'reach':t<1100?'peek':miss&&time-miss.at<900?'wow':'sit';
        if(!come)toy('cat',pose,ax,ay,scale,false,trace?clamp((trace.points.at(-1)[1]-.5)*.24,-.15,.12):.02*glow);
      }
    };
    // Upright, Chellar's little island lies in front of the boat, so it is painted after it.
    if(!portrait||isInvite)shore();
    if(!isInvite){const foot=portrait?berth().y:H*.916;draw('mast',x-.207*S,foot,null,foot,0,.06,1);}
    if(!portrait)shadow(x,y+S*.51,S*.56);
    cloth(x,y,S,d[n],!isInvite&&d.ink,0,{prog:guide,key,level:helper,trace,miss,now:time,time:calm?0:time-lastAction,hint,swatch});
    if(!calm&&(settling||miss)&&!trace){
      // Where her line went, and where it belongs. A miss slides over to the shining road
      // and fades there, so she sees which part is still waiting.
      const s=settling,age=time-(s?s.at:miss.at),long=s?620:1250;
      if(age>=long){if(s)settling=null;}
      else{
        const goal=s?s.to:guide?.line,f=ease(clamp((age-(s?0:260))/(s?560:760))),pts=(s?s.from:miss.points);
        if(goal)stroke(pts.map((p,i)=>{const g=goal[Math.round(i/(pts.length-1||1)*(goal.length-1))];return [x+(lerp(p[0],g[0],f)-.5)*S,y+(lerp(p[1],g[1],f)-.5)*S];}),s?s.color:'#8d93b8',S*.034,s?1:.85*(1-f*.8));
      }
    }
    // Actual crayons invite free drawing once the design is sewn.
    const cw=portrait?Math.min(W*.132,H*.1):Math.min((W-S)*.22,H*.117);
    for(let i=0;i<3;i++){
      const beckon=guide.done&&!trace&&!calm&&swatch===i?clamp(sin((time-lastAction)/490))*.48:0;
      // Upright they stand in the boat like oars, points up, with its side in front of them.
      const cx=portrait?W*((isInvite?.35:.355)+(isInvite?.15:.135)*i):W-left*.52+(swatch===i?-cw*(.18+beckon):0);
      const cy=portrait?H*(isInvite?.818:.792)-cw*beckon*.4:H*(.306+i*.16);
      target('c'+i,cx,cy,Math.max(cw*(portrait&&!isInvite?.5:.64),30));
      if(!portrait||isInvite)shadow(cx,cy+cw*.39,cw*.65);
      draw(['red','blue','green'][i],cx,cy,cw*(swatch===i?1.25:1),null,portrait?.61:-.63);
    }
    if(!isInvite&&!d.strokes.length){
      // The captain and rainbow are drawings, not a written level selector. Upright she is aboard.
      const t=U*.064, id=d.letter?'rainbow':'girl';
      const cx=portrait?W*.745:ax, cy=portrait?H*.79:H*.268;
      target('change',cx,cy,t*1.25);
      draw(id,cx,cy,null,t*2.72);
    }
    if(!isInvite){
      const b=berth();
      draw('hull',x,b.y,b.w,b.w*.24);plate(x,b.y,b.w);
      water(x,b.y+H*.059,b.w,time);
      if(portrait)shore();
    }
    const r=portrait?U*.184:Math.min(H*.16,(W-S)*.365);
    const bx=portrait?W*.846:W-left*.51, by=portrait?H*(isInvite?.862:.885):H*.838;
    if(guide.done){
      const f=calm?0:Math.max(0,sin((time-lastAction)/400));
      const grow=1+(isInvite?.3:.55)*ease(come);
      target('go',bx,by,r*.69*(come?1.5:1));
      if(come){
        const halo=ctx.createRadialGradient(bx,by,r*.2,bx,by,r*(1.25+.12*glow));halo.addColorStop(0,'rgba(255,236,150,.95)');halo.addColorStop(1,'rgba(255,236,150,0)');
        ctx.save();ctx.globalAlpha=come;ctx.fillStyle=halo;ctx.beginPath();ctx.arc(bx,by,r*1.4,0,pi*2);ctx.fill();ctx.restore();
      }
      shadow(bx,by+r*.46,r*.72);
      if(isInvite)toy('cat','peek',bx,by-r*(.23+f*.15),r*.84,true);
      draw(isInvite?'basket':'door',bx,by-f*r*.076,r*1.16*grow,null,.072*glow);
      water(bx,by+r*.44,r*1.16*grow,time);
      if(come&&!isInvite){
        // Chellar jumps over into the little boat, and it comes nearer with him.
        const q=ease(come);
        if(come<1)toy('cat','leap',lerp(ax,bx,q),lerp(ay,by+r*.3,q)-sin(pi*q)*scale*1.1,lerp(scale*.92,r*.8,q),false,0);
      }
      if(come===1&&time-lastAction>COME+1500){
        const k=calm?.7:.5+.5*sin((time-lastAction)/330);
        draw('paw',bx-r*(isInvite?.62:.58),by+r*(.62-.2*k),r*.62,null,.3,.5,.5,false,1);
      }
    }
    if(active?.kind==='crayon'&&active.moved)draw(['red','blue','green'][swatch],active.pos.x,active.pos.y,cw,null,-pi/2,.05,.05);
  }
  function paperPoint(p){
    const c=targets.paper;
    return [p.x-c.x,p.y-c.y].map(v=>Math.round(clamp(.5+v/S,.105,.895)*1000)/1000);
  }
  function mark(a){
    const n=nameOf(d),before=guide;
    if(a.points.length<2)return;
    if(a.fromCrayon&&!before.done&&before.line){
      const ends=[before.line[before.a],before.line[before.b]];
      const candidates=ends.map(q=>a.points.findIndex(p=>Math.hypot(p[0]-q[0],p[1]-q[1])<.066))
        .filter(i=>i>=0).sort((a,b)=>b-a);
      // Pick the shorter run only when it genuinely covers the shown guide.
      for(const i of candidates){
        const run=a.points.slice(i);
        if(run.length<2)continue;
        const result=tryLine(keyOf(d),d[n],run,a.color);
        if(progressFor(keyOf(d),result).part>before.part){a.points=run;break;}
      }
      if(a.points.length<2)return;
    }
    let next=tryLine(keyOf(d),d[n],a.points,a.color);
    // Reaching in from a crayon may leave a long lead-in. Preserve the
    // portion from the beginning of the demonstrated path.
    if(next===d[n]&&a.fromCrayon&&!before.done&&before.line&&a.points.length>=5){
      const begin=before.line[before.a];
      const i=a.points.findIndex(p=>Math.hypot(p[0]-begin[0],p[1]-begin[1])<.066);
      if(i>0)next=tryLine(keyOf(d),d[n],a.points.slice(i),a.color);
    }
    // A quick rainbow that is not quite where the sail shows one, or only brushes it: the
    // wind carries her line over, wobbles and all, and it counts as the whole rainbow it is.
    if(keyOf(d)==='arc'&&!before.done&&(next===d[n]||progressFor('arc',next).part===before.part)){
      const moved=settleArch(a.points,before.line),whole=moved&&tryLine('arc',d[n],moved,a.color);
      if(whole&&progressFor('arc',whole).part>before.part){next=whole;settling={from:a.points,to:moved,color:a.color,at:time};play('flutter',.7);}
    }
    if(next===d[n]){
      if(a.points.length>1){
        miss={...a,at:time}; errors++;if(errors>=2)d.helped=true;
        if(errors===2&&!before.done)later(1350,()=>{
          if(miss&&!active&&time-lastAction>=1300)voice.say('retry_2');
        });
      }
      return;
    }
    d[n]=next;miss=null;
    const color=swatch;a11y();
    if(guide.part===before.part)swatch=color;
    play('stroke',.94,pitch(a.points));
    if(guide.done&&!before.done){
      later(330,()=>{if(guide.done)play('flutter',.8);});
      later(850,()=>{
        if(!guide.done)return;
        if(errors>=2)voice.say('praise_1_6');
        else if(inScene('draw'))voice.say('praise_1_2');
      });
      // Finished, and somebody is already there: come on! Twice out loud, then only to look at.
      for(const at of [COME,COME+5200])later(at,()=>{if(guide?.done&&!active&&time-lastAction>=COME-60)play(inScene('draw')?'mew':'purr',.8);});
    }
    remember();
  }
  function startSail(){
    play('launch');launch=time;
    d.bearing=.225;d.depth=.778;d.bear=false;boarding=-5000;fish=null;boatSpeed=0;
    scene('lake');
  }
  function islands(){
    const seaW=Math.min(W*.341,H*.353), islandW=Math.min(W*.27,H*.304);
    return {seaW,islandW,ax:W*.756,ay:H*(portrait?.51:.594)};
  }
  function crossing(dt){
    const {seaW:w,ax,ay,islandW:r}=islands();
    const loading=time-boarding,arriving=loading<1080;
    const scale=clamp((time-launch)/850);
    const t=calm?0:time;
    const wasX=d.bearing,wasY=d.depth;
    if(drift&&!arriving){
      let amount=1-Math.exp(-dt/118);
      const way=distance(point(d.bearing*W,d.depth*H),point(clamp(drift.x,W*.155,W*.845),clamp(drift.y,H*.459,H*.92)));
      if(drift.sail)amount=Math.min(amount,S*.00068*dt/Math.max(1,way)); // pointed at: it sails there, it does not jump
      d.bearing=lerp(d.bearing,clamp(drift.x/W,.155,.845),amount);
      d.depth=lerp(d.depth,clamp(drift.y/H,.459,.92),amount);
      if(distance(point(d.bearing*W,d.depth*H),drift)<9)drift=null;
    }
    boatSpeed=lerp(boatSpeed,clamp((d.bearing-wasX)*40,-1,1),clamp(dt/84));
    const speed=Math.min(1,Math.hypot(boatSpeed,(d.depth-wasY)*35));
    if(speed>.12)play('wake',speed*.91);
    if(!calm)rowing+=dt*(Math.min(1,Math.abs(boatSpeed)*2)*.008+.0004);
    const bx=W*d.bearing,by=H*d.depth;
    target('boat',bx,by-w*.45,w*.65);
    const sway=calm?0:sin(t/560);
    const hop=d.bear?clamp((loading-245)/570):0, land=clamp((loading-815)/242);
    const boatBob=calm?0:sway*w*.012+sin(land*pi)*.045*w;
    const movingW=w;
    const open=d.bear&&!arriving;
    if(!open){
      target('bear',ax,ay-r*.32,r*.6);
      draw('isle',ax,ay,r,r*.69,0,.5,.86);
      water(ax,ay+.02*r,r,t,.5);
    }
    if(drift?.sail&&!open&&!calm){ // the water runs ahead of it to where she pointed
      const to=drift.bear?point(ax-.10*r,ay+.05*r):drift;
      for(let i=0;i<4;i++){const k=(t/1500+i/4)%1;water(lerp(bx,to.x,k),lerp(by,to.y,k),w*(.30+.12*k),t,.62*sin(pi*k));}
    }
    if(open){
      // The little headland slips out of sight as we round the bend.
      const pan=ease((loading-1080)/850);
      if(pan<1&&!calm) {
        d.bearing=lerp(d.bearing,.5,clamp(dt/168));
        d.depth=lerp(d.depth,.855,clamp(dt/168));
      }
      for(const [i,who] of pair().entries()){
        const x=W*(i?.799:.20)+(calm?0:(1-pan)*W*(i?.32:-.32)),y=H*(portrait?.395:.453),sz=Math.min(W*.225,H*.29);
        const near=distance({x,y},point(bx,by))<sz*.96;
        draw('isle',x,y,sz*1.24,sz*.72,0,.5,.64);
        shadow(x,y,sz*.44);draw(guestPose(who,near?'catching':'glad'),x,y,null,sz*1.12,sway*.022,.5,1,i===1);
        target(who,x,y-sz*.4,sz*.72);
      }
    }
    function jumpingBear(){
      const pose=!d.bear?(drift?.bear||Math.abs(bx-ax)<W*.31?'reach':'sit'):hop>0?'leap':'crouch';
      const x=lerp(ax,bx+w*.17,hop),y=lerp(ay-.012*r,by-w*.192,hop)-(calm?0:sin(pi*hop)*H*.194);
      shadow(ax,ay-.012*r,.36*r,.35*(1-hop));
      toy('bear',pose,x,y,lerp(.63*r,.37*w,hop),x>bx,calm?0:hop*(1-hop)*.8);
    }
    if(!d.bear||loading<245)jumpingBear();
    const catPose=arriving?(hop>.12?'wow':'reach'):seek&&fish?'wow':'sit';
    if(scale<1&&!calm){
      const f=ease(scale), z=lerp(S,.545*w,f);
      const x=lerp(W*.5,bx,f),y=lerp(portrait?berth().y:H*.904,by,f);
      const hx=lerp(W*.5,bx+.066*w,f),hy=lerp(H*(portrait?.455:.444),by-.704*w,f)-sin(pi*f)*H*.092;
      const hullW=lerp(berth().w,w,f);
      const foot=portrait?berth().y:H*.916;draw('mast',lerp(W*.5-S*.207,bx-w*.205,f),lerp(foot,by-w*.22,f),null,lerp(foot,w*.96,f),0,.062,1);
      const catX=lerp(portrait?W*.2:(W-S)*.275,bx-.284*w,f);
      toy('cat',f<.11?'crouch':f<.84?'leap':'land',catX,lerp(H*(portrait?.9:.72),by-.144*w,f)-sin(f*pi)*H*.206,lerp(U*.302,w*.365,f),false,(f-.5)*.4);
      cloth(hx,hy,z,d.strokes,d.ink,-sin(f*pi)*.091);
      draw('hull',x,y-.135*w*f,hullW,hullW*(.24+.09*f));plate(x,y-.135*w*f,hullW);water(x,y,hullW,time);
    }else boat(d,bx,by,movingW,t,calm?0:sway*.19+boatSpeed+sin(pi*land)*.44,boatBob,d.bear&&loading>=815?(arriving?'land':'sit'):null,catPose,state.snack,rowing);
    if(d.bear&&loading>=245&&loading<815)jumpingBear();
    if(arriving&&loading>790)draw('splash',bx,by,w*.75,null,0,.5,.65,false,1-land);
    if(!arriving&&!d.bear&&scale===1&&Math.hypot((bx-ax)/W,(by-ay)/H)<.177){
      boarding=time;d.bear=true;drift=null;
      play('knock');later(245,()=>play('leap'));later(815,()=>{play('catch');remember();});
      later(1110,()=>voice.say('object_bearfriend'));
      later(4200,()=>{if(!active&&time-lastAction>2300)voice.say('living_message_invitation');});
      a11y();remember();
    }
    if(open&&drift?.who && (Math.abs(d.bearing-(drift.who===pair()[0]?.2:.8))<.16 && d.depth<.57)){
      invite(drift.who);return;
    }
    if(fish){
      const f=clamp((time-fish.at)/1000);
      if(f<.91){
        const z=fish.points[Math.floor(f*(fish.points.length-1))];
        if(seek){const side=fish.x>W*.6?-1:1;swimmer(d.strokes,fish.x+side*w*(.35+.62*f),fish.y+w*.05-sin(pi*f)*w*.95,w*.52,side*(f-.5)*1.9,side<0);}
        else draw('fish',fish.x+(z[0]-.5)*w,fish.y+(z[1]-.66)*w*.6,w*.225,null,(f-.5)*1.9);
      }else draw('splash',fish.x,fish.y,w*.29);
      if(f>=1){play('plip',.72,-4);fish=null;}
    }
    if(!arriving&&!active?.moved&&time-lastAction>1350){
      const to=open?targets[pair()[sin((time-lastAction)/1200)>.1?1:0]]:targets.bear;
      const k=calm?.55:((time-lastAction-1350)%2400)/2400;
      const x=lerp(bx,to.x,ease(k)),y=lerp(by,to.y+to.r*.41,ease(k));
      water(to.x,to.y+to.r*.48,w*.63,t,.45);
      if(seek)swimmer(d.strokes,x,y-(calm?0:Math.abs(sin(k*pi*3)))*w*.14,w*.27,-.12,to.x<bx,sin(k*pi));
      else draw('fish',x,y,w*.247,null,-.21,.5,.5,to.x<bx,.95*sin(k*pi));
    }
  }
  function invite(who){
    d.parent=who;d.invite=[];play('page');scene('invite');
  }
  function steer(a,p){
    const {seaW:w}=islands();
    const x=p.x+(a.offset?.x||0), y=p.y+(a.offset?.y||0);
    const who=pair().find(id=>hit(p,id));
    drift=who?{...targets[who],who}:hit(p,'bear')?{x:targets.bear.x-w*.24,y:targets.bear.y+w*.45,bear:true}:{x,y};
  }

  function shore(){
    const c=U*(portrait?.282:.276);
    const adultH=Math.min(W*.51,H*.55);
    const adultX0=W*(portrait?.53:.63),adultY0=H*(portrait?.594:.753);
    const sx=W*(portrait?.228:.203), bx=W*(portrait?.79:.836),y=H*(portrait?.849:.88);
    const cx=W*(portrait?.492:.447),cy=H*(portrait?.84:.884);
    const bearX=W*(portrait?.191:.25),bearY=H*(portrait?.589:.627);
    const theirs=hers(),covering=!!seek&&!theirs&&inScene('hide'),free=inScene('hide')&&(!seek||theirs),seeking=inScene('guess'),end=inScene('end');
    const [reedX,reedY]=REEDS[portrait?'tall':'wide'],rx=W*reedX,ry=H*reedY;
    const t=calm?0:time, pulse=sin(t/470);
    const dt=toss?time-toss.at:0;
    const onHead=theirs&&leap&&!leap.into;const reveal=leap?clamp((time-leap.at-160)/(onHead?1900:510)):1;
    const wrong=guess?clamp((time-guess.at)/610):1;
    const jump=leap&&reveal<1, head=toss?.hat;
    const close=end&&time-finish>230;
    const hush=free||covering||jump&&leap.into;
    const p=d.parent;
    // The reeds and the prints lie on the ground, so everybody stands in front of them.
    if(seek&&(covering||free||seeking||jump)){
      target('reeds',rx,ry-c*.4,c*.6);
      draw('isle',rx,ry,c*1.05,null,calm||guess?.id!=='reeds'?0:sin(pi*wrong*4)*.07,.5,.86);
      if(hunt&&seeking&&!theirs)tracks(c);
    }
    // The one who is looking walks over to each place she sends him to.
    const seeker=seeking&&theirs&&quest?walkTo({sail:[sx+c*(portrait?.95:1.2),y-c*.06],basket:[bx-c*.8,y-c*.06],reeds:[rx-c*.7,ry+c*.05]},[adultX0,adultY0]):null;
    const adultX=seeker?seeker[0]:adultX0,adultY=seeker?seeker[1]:adultY0;
    const hatY=adultY-adultH*.946;
    const hang=head?880:570;
    const recoil=calm?0:sin(pi*clamp((dt-hang)/270));
    const actorY=adultY+recoil*adultH*.036;
    const laughing=toss&&dt>hang+95;
    const mine=!toss?.to; // the ice cream is for the guest, not for Bear or Chellar
    const pose=hush?'counting':seeking?wrong<1||seek?'looking':'ordering':jump?onHead?'silly':'catching':
       active?.kind==='food'?'catching':!toss?'looking':!mine?dt<hang?'looking':'happy':dt<hang?'catching':
       dt<hang+470?(head?'silly':'tasting'):'happy';
    // Her actual initial stays on the invitation by Bear's paws; whoever is out looking walks in front of it, so it never hides a face.
    const flag=()=>{if(d.invite.length)cloth(W*(portrait?.31:.389),H*(portrait?.636:.514),c*.51,d.invite,false,.14);};
    if(seeker)flag();
    shadow(adultX,adultY,adultH*.36);
    draw(guestPose(p,seeker&&wrong<1?'silly':pose),adultX,actorY-(seeker?.[2]||0),null,adultH,calm?0:(seeking?pulse*.032:mine?recoil*.084:0),.5,1,seeker?seeker[3]:seeking?(seek?sin(time/1900)>0:d.spot==='sail'):p==='mama'&&!free);
    heads.adult=[adultX+(p==='mama'?.045:0)*adultH,actorY-.988*adultH];
    const mouth=point(adultX+(p==='mama'?-.037:.008)*adultH,actorY-adultH*.717);
    target('face',mouth.x,mouth.y,adultH*.305);
    target('head',adultX,hatY,adultH*.21);
    if(!seeker)flag();
    if(!close) {
      shadow(bearX,bearY,c*.57);
      toy('bear',wrong<1?theirs?'laugh':'wow':hush?'peek':jump?'reach':laughing?'laugh':toss?'wow':'sit',bearX,bearY,c*.93,false,wrong<1?-.23*sin(pi*wrong):pulse*.025);
      heads.bear=[bearX+c*.02,bearY-c*.98];target('pal-bear',bearX,bearY-c*.45,c*.46);
    }
    target('sail',sx,y-c*.45,c*.629);target('basket',bx,y-c*.435,c*.61);
    const far=seek&&hunt?.place==='reeds'&&(seeking||jump);
    const hiddenX=far?rx:d.spot==='basket'?bx:sx,hiddenY=far?ry:y;
    const tracing=active?.kind==='cat';
    const f=clamp((time-finish-230)/760);
    if(free||jump||(!seeking&&!close)){
      let x=tracing?active.pos.x:cx,z=tracing?active.pos.y+c*.41:cy;
      if(jump){
        const k=leap.into?reveal:1-reveal;
        x=lerp(leap.into?leap.from.x:cx,hiddenX,k);
        z=lerp(leap.into?leap.from.y:cy,hiddenY-c*.04,k)-(calm?0:sin(pi*k)*c*1.17);
        if(onHead){ // up on to the guest's head, a good look round, and down again
          const u=clamp(reveal/.26),v=clamp((reveal-.74)/.26),top=[adultX,hatY+c*.10];
          x=v>0?lerp(top[0],cx,v):lerp(hiddenX,top[0],u);z=(v>0?lerp(top[1],cy,v):lerp(hiddenY,top[1],u))-(calm?0:(v>0?sin(pi*v):sin(pi*u))*c*.5);
        }
      }
      target('cat',x,z-c*.39,c*.5);shadow(x,cy,c*.48);
      toy('cat',jump?onHead&&reveal>.26&&reveal<.74?'laugh':reveal<.03?'crouch':'leap':tracing?'reach':free?'sit':laughing?'laugh':toss?'wow':time-wiggle<340?'land':'reach',
        x,z,c*.91,jump?leap.into?hiddenX<cx:hiddenX>cx:false,jump&&!calm?onHead?0:(reveal-.5)*.59:pulse*.026);
      heads.cat=[x+c*.02,z-c*.94];
    }
    if(theirs&&seeking&&!jump){peekabo(hiddenX,hiddenY,c);if(far)draw('isle',rx,ry,c*1.05,null,0,.5,.86);}
    for(const [i,id] of ['sail','basket'].entries()){
      const x=i?bx:sx;
      const tilt=calm?0:(jump&&(seek?hunt?.place===id:d.spot===id)?sin(pi*reveal)*.23:guess?.id===id?sin(pi*wrong*4)*.09:
          free&&time-lastAction>1700?sin(time/420+i*pi)*.056:0);
      shadow(x,y,c*.78);
      if(id==='sail') cloth(x,y-.48*c,1.04*c,d.strokes,d.ink,-.075+tilt);
      else draw('basket',x,y,c*1.02,null,tilt,.5,1);
    }
    // In the new game the paw only waves once she has looked in two wrong places.
    if(seeking&&!jump&&!theirs&&(seek?misses>1:time-lastAction>3200||guess)){
      const f=calm?.82:.5+.5*sin((time-lastAction-3200)/480);
      target('paw',hiddenX,hiddenY-c, c*.35);
      draw('paw',hiddenX,hiddenY-c*.85-.19*c*f,c*.196,null,.3,.5,.5,false,f);
    }
    if(free&&!active&&time-lastAction>1650){
      const k=calm?.45:((time-lastAction-1650)%2400)/2400;
      const endX=sin((time-lastAction-1650)/763)>0?sx:bx; // the reeds are hers to find
      draw('paw',lerp(cx,endX,ease(k)),cy-(.22+.16*sin(pi*k))*c,.21*c,null,.32,.5,.5,false,sin(pi*k));
    }
    if(close){
      const h=c*1.11;
      const center=W*(portrait?.49:.436);
      const q=calm?1:ease(f);
      const left=lerp(bearX,center-h*.273,q),right=lerp(cx,center+h*.273,q);
      shadow(center,cy,h*.99);
      toy('bear',q<.94?'reach':'hug',left,lerp(bearY,cy,q)-sin(pi*q)*h*.55,h);
      toy('cat',q<.94?'reach':'hug',right,cy,h,true);
      heads.bear=[left,lerp(bearY,cy,q)-sin(pi*q)*h*.55-h*.98];heads.cat=[right,cy-h*.92];
    }
    const size0=Math.min(c*.548,adultH*.243);
    if(inScene('serve')||end){
      const size=size0;
      const cupX=d.spot==='basket'?bx:sx;
      const start=point(cupX,y-c*1.102);
      const holding=active?.kind==='food';
      if(!toss){
        const pos=holding?active.pos:start;
        const float=calm||holding?0:Math.max(0,pulse)*size*.11;
        for(let i=left;i>0;i--)draw('cup',cupX+(d.spot==='basket'?-1:1)*i*size*.62,start.y+.44*size,size*.66); // one for every scoop still to come
        target('scoop',pos.x,pos.y,size*.94);
        draw('cup',cupX,start.y+.36*size,size*.94);
        draw(d.flavor,pos.x,pos.y-float,size);
        if(!holding&&time-lastAction>1550){
          const k=calm?.52:((time-lastAction-1550)%2850)/2850;
          const aim=Math.floor((time-lastAction-1550)/2850)%2===1?mouth.y:hatY;
          draw('paw',lerp(pos.x,adultX,ease(k)),lerp(pos.y,aim,ease(k))-.11*H*sin(k*pi),.49*size,null,.32,.5,.5,false,.93*sin(pi*k));
        }
      }else{
        const pal=toss.to&&heads[toss.to],endX=pal?pal[0]:adultX+(p==='mama'?.045:0)*adultH;
        const q=clamp(dt/hang), lift=head?Math.min(.265*H,Math.max(0,(pal?pal[1]:hatY)-.08*H)):.082*H;
        const hop=calm?0:4*q*(1-q)*lift;
        const dest=pal?point(pal[0],pal[1]):head?point(endX,actorY-.988*adultH):mouth;
        const x=lerp(toss.from.x,dest.x,q),yy=lerp(toss.from.y,dest.y,q)-hop;
        const sizeNow=size*(head?1+.48*ease(q):1-.91*ease(q));
        if(head || q<1)draw(d.flavor,x,yy,sizeNow,null,head&&!calm?(-pi*2*(1-q)+sin(pi*q*2)*.12):0);
        if(head&&dt>hang+220){
          const k=dt-hang-220;
          const fall=clamp(k/365), cherryY=yy-sizeNow*.468;
          const b=clamp((k-365)/340), bounce=sin(b*pi)*size*.335;
          draw('cherry',endX+size*.061,calm?cherryY:lerp(.026*H,cherryY,fall*fall)-bounce,size*.38,null,b*.27);
        }
      }
    }
    for(const w of worn){const at=heads[w.who];if(at&&!(toss&&(toss.to||'adult')===w.who&&toss.hat)){draw(w.flavor,at[0],at[1],size0*1.2,null,calm?0:pulse*.05);draw('cherry',at[0]+size0*.06,at[1]-size0*.56,size0*.34);}}
    if(seeking)surprise({sail:point(sx,y),basket:point(bx,y),reeds:point(rx,ry)},c);
    if(end){
      const mx=W*(portrait?.493:.395),my=H*(portrait?.169:.157);
      target('moon',mx,my,c*.444);
      draw('moon',mx,my,null,c*.845,calm?0:sin(time/675)*.055);
      for(const [i,img] of ['door','book'].entries()){
        const x=W*(i?.799:.2),yy=H*.18;
        target(img,x,yy,c*.435);
        draw(img,x,yy,c*.77,null,i?.05:-.05);
      }
    }
  }
  /** Wet prints on the sand: his, and later on Bear's too. */
  function tracks(c){
    const age=time-entered,lanes=ROUTES[portrait?'tall':'wide'];let delay=250;
    for(const [who,name] of trails(hunt)){
      const walk=steps(lanes[name].map(([x,y])=>[x*W,y*H]),c*(who==='bear'?.27:.2));
      walk.forEach((s,i)=>{const born=calm?1:clamp((age-delay-i*80)/160);if(born>0)paintPrint(ctx,s,who,c*(who==='bear'?.2:.21),born);});
      delay+=walk.length*80+(name.endsWith('>')?700:0);
    }
  }
  /** What was in the wrong place: a fish out of the reeds, a splash off the wet sail. */
  function surprise(at,c){
    if(!seek||!guess)return;
    const k=clamp((time-guess.at)/900),p=at[guess.id];
    if(k<1&&p)draw({reeds:'fish',basket:'cherry',sail:'drops'}[guess.id],p.x+c*.3*k,p.y-c*.5-sin(pi*k)*c*.95,c*(guess.id==='sail'?.8:.42),null,k*4);
  }
  /** Chellar cannot keep quite still in there: ears, eyes, down again. */
  function peekabo(x,y,c){
    const k=(time/1500)%2;if(!quest||quest.id===hunt?.place||k>1)return;
    toy('cat','peek',x,y-c*((hunt?.place==='reeds'?.12:.30)+.36*sin(pi*k)),c*.7,false,0);
  }
  /** Where the seeker is now: [x, y, hop, facing left]. */
  function walkTo(at,home){
    const q=quest,to=q.id?at[q.id]:home,from=q.from||home,k=ease(clamp((time-q.at)/q.ms));
    const x=lerp(from[0],to[0],k),y=lerp(from[1],to[1],k);q.now=[x,y];
    return [x,y,calm||k>=1?0:Math.abs(sin((time-q.at)/95))*H*.012,k<1?to[0]<from[0]:sin(time/420)>0];
  }
  /** Off he goes to look there. She can send him; left alone he tries the wrong ones first. */
  function send(id){
    if(leap||!quest||quest.id===id&&time-quest.at<1500)return;
    quest={id,at:time,ms:calm?200:760,from:quest.now||null,tried:[...quest.tried,id],now:quest.now};
    waitSounds.length=0;sfx.play('patter');
    later(quest.ms+260,()=>{
      if(!quest||quest.id!==id)return;
      if(id===hunt.place){found();return;}
      guess={at:time,id};misses++;sfx.play(id==='reeds'?'pine_rustle':id==='basket'?'knock':'sheet_swish');
      later(420,()=>sfx.play(misses%2?'giggle':'cat_laugh'));later(2100,nextLook);
    });
  }
  function nextLook(){
    if(!quest||!inScene('guess'))return;
    const open=['basket','sail','reeds'].filter(id=>id!==hunt.place&&!quest.tried.includes(id));
    send(open.length&&misses<2?open[0]:hunt.place);
  }
  function hide(spot,from){
    if(hers()){hunt={place:spot,bear:null,via:null};misses=0;d.spot=spot==='sail'?'sail':'basket';scene('guess');quest={id:'',at:time,ms:1,tried:[]};
      leap={at:time,into:true,from};sfx.play('pop');later(675,()=>{sfx.play(spot==='reeds'?'pine_rustle':spot==='basket'?'knock':'sheet_swish');leap=null;});
      later(1500,()=>sfx.play('shop_hmm'));later(3000,nextLook);return;}
    d.spot=spot;scene('guess');
    leap={at:time,into:true,from};play('leap');later(675,()=>{
      play(spot==='basket'?'wicker':'flutter');leap=null;
    });
  }
  function find(spot){
    if(leap||time-entered<580)return;
    if(hers()){send(spot);return;}
    if(spot!==(seek?hunt.place:d.spot)){
      guess={at:time,id:spot};
      if(seek){misses++;sfx.play(spot==='reeds'?'pine_rustle':spot==='basket'?'knock':'sheet_swish');}
      else play(spot==='basket'?'wicker':'flutter',.7,-5);
      return;
    }
    found();
  }
  function found(){
    if(seek){seek=afterFind({...seek,last:hunt.place},hers()?1:misses);void saveBoat(seek);}
    const long=hers()?1390:0;quest=null;scene('serve');leap={at:time,into:false};if(long)later(620,()=>sfx.play('cat_laugh'));
    if(seek)sfx.play('meow');else{play('mew');later(180,()=>play('pop',.55));}
    later(670+long,()=>{if(seek)sfx.play('cat_print');else play('paws');wiggle=time;leap=null;});
    // A quick hand can already be flinging the scoop. Leave room for the
    // comic pause and the sound of her chosen landing in that case.
    later(1250,()=>{if(!active&&!toss)voice.say('hide_found_chellar');});
    later(3790,()=>{if(!active&&!toss)voice.say('beach_picnic_choose');});
  }
  function serve(a,p){
    if(toss||leap)return;
    const pal=seek?['bear','cat'].find(id=>hit(p,id==='cat'?'cat':'pal-bear')&&!hit(p,'face')&&!hit(p,'head')):null;
    const face=targets.face,hat=targets.head;
    const direct=pal||hit(p,'face')||hit(p,'head');
    const high=p.y<face.y-(face.y-hat.y)*.41;
    const flick=a?.kind==='food'&&a.from.y-p.y>U*.13;
    if(!direct&&!flick)return;
    const silly=pal?true:direct?high:true;
    let from=a.kind==='food'?a.from:targets.scoop;
    if(a.kind==='food'&&a.moved)from={x:p.x,y:Math.max(p.y,H*.185)};
    if(!d.gag||!served)d.gag=silly?'hat':'taste';toss={at:time,hat:silly,from:{...from},to:pal||''};
    play('pop');later(silly?338:260,()=>{play('pause');bus.emit('voyage:score','pause');});
    later(silly?880:570,()=>play(silly?'splat':'gulp'));
    if(silly){
      later(1465,()=>play('cherry'));later(1805,()=>play('cherry',.57,6));
    }
    if(pal)later(silly?900:590,()=>sfx.play(pal==='cat'?'meow':'giggle'));
    // The picnic is hers from the first scoop: the rest is for the fun of it.
    if(!served){
      served=true;state=completeTrip(state,d,Date.now());
      save=patchVoyage({book:state.book,counts:state.counts,...(sideTrip?{}:{draft:null})});
    }
    later(silly?1620:930,()=>{
      if(toss?.hat)worn=[...worn.filter(w=>w.who!==(toss.to||'adult')),{who:toss.to||'adult',flavor:d.flavor}];
      if(left>0){ // another cup, another flavour, and somebody else to give it to
        left--;toss=null;d.flavor=SCOOPS[(SCOOPS.indexOf(d.flavor)+1)%SCOOPS.length];lastAction=time;sfx.play('pop');return;
      }
      finish=time;d.stage='end';a11y();
      later(365,()=>voice.say(silly?'voyage_hat':'picnic_enjoy'));
      later(1000,()=>play('hug'));
    });
  }
  function paint(dt=0){
    if(!W||!H||!alive)return;
    targets={};
    paintScene(dt);
    if(seek)drawEyes();
  }
  function paintScene(dt){
    background(drawing(d)||inScene('lake')?'lake':'bay');
    if(drawing(d))page();else if(inScene('lake'))crossing(dt);else shore();

  }
  function tick(now){
    if(!alive)return;
    frame=requestAnimationFrame(tick);
    const dt=clamp(now-prior,0,55);
    if(document.hidden||dt<14)return;
    prior=now;time+=dt;
    if(opening&&time>355&&voice.ready()){opening=false;welcome();}
    for(const task of waitSounds.slice())if(task[0]<=time&&waitSounds.includes(task)){
      waitSounds.splice(waitSounds.indexOf(task),1);task[1]();
    }
    // A finger that only rests on the water, or on Bear, steers too: the boat sails to it.
    if(inScene('lake')&&time-boarding>1080&&active?.kind==='sail'&&!active.moved&&!active.resting&&time-active.at>320){steer(active,active.pos);drift.sail=true;lastAction=time;}
    paint(dt);
  }

  function where(e) {
    const box=canvas.getBoundingClientRect();return point(e.clientX-box.left,e.clientY-box.top);
  }
  function down(e){
    if(e.button>0||router.isMoving())return;
    e.preventDefault();
    const p=where(e);
    const a={id:e.pointerId,from:p,pos:p,stage:d.stage,kind:'tap',at:time,moved:false};
    const inPaper=drawing(d)&&Math.abs(p.x-targets.paper.x)<S*.51&&Math.abs(p.y-targets.paper.y)<S*.51;
    const crayon=drawing(d)&&[0,1,2].find(i=>hit(p,'c'+i));
    if(typeof crayon==='number'){
      swatch=crayon;a.kind='crayon';a.fromCrayon=true;play('knock',.48,swatch*4);
    }else if(inPaper){
      a.kind='ink';a.points=[paperPoint(p)];a.color=palette[swatch];
    }else if(inScene('lake')&&time-boarding>1080){
      a.kind='sail';
      if(hit(p,'boat'))a.offset={x:d.bearing*W-p.x,y:d.depth*H-p.y};
    }else if(inScene('hide')&&hit(p,'cat'))a.kind='cat';
    else if(inScene('serve')&&!leap&&hit(p,'scoop'))a.kind='food';
    a.onPaw=!!hit(p,'paw');
    pointers.set(a.id,a);try{canvas.setPointerCapture(a.id);}catch{}
    if(!active||!active.moved&&a.kind!=='tap')active=a;
    if(active===a&&a.kind==='ink'&&!penDown){penDown=true;bus.emit('stroke:start');}
    lastAction=time;
  }
  function move(e){
    const a=pointers.get(e.pointerId);if(!a||a.stage!==d.stage)return;
    const p=where(e),dif=distance(p,a.pos);a.pos=p;
    if(!a.moved&&distance(p,a.from)<5)return;
    if(active!==a&&active?.moved){
      // A resting thumb may twitch a few pixels. Prefer the first deliberate
      // movement or the pencil, including when the thumb went down first.
      if(e.pointerType!=='pen'&&(distance(active.from,active.pos)>18||distance(a.from,p)<12))return;
      active.resting=true;
    }
    if(a.resting&&distance(a.from,p)<18)return;
    a.moved=true;
    a.resting=false;
    for(const other of pointers.values())if(other!==a)other.resting=true;
    active=a;lastAction=time;
    if(a.kind==='ink'&&!penDown){penDown=true;bus.emit('stroke:start');}
    if(a.kind==='crayon'&&Math.abs(p.x-targets.paper.x)<S*.415&&Math.abs(p.y-targets.paper.y)<S*.415){
      a.kind='ink';a.points=[];a.color=palette[swatch];
      if(!penDown){penDown=true;bus.emit('stroke:start');}
    }
    if(a.kind==='ink'){
      if(a.points.length>=360)a.points=a.points.filter((_,i)=>i%2===0);
      a.points.push(paperPoint(p));if(dif>1)play('rub',clamp(dif/10,.28,.98),4-8*p.y/H);
    }else if(a.kind==='sail'&&time-boarding>1080)steer(a,p);
    else if(a.kind==='food')play('stretch',.73,clamp((a.from.y-p.y)/H*18,-6,10));
  }
  function settlePen(){
    if(!penDown)return;
    penDown=false;
    void save.finally(()=>{if(!penDown)bus.emit('stroke:end');});
  }
  function keepPartial(){
    if(active?.kind==='ink'&&active.moved&&drawing(d))mark(active);
    settlePen();
    pointers.clear();active=null;
  }
  function up(e,cancelled=false){
    try{ release(e,cancelled); }
    finally{ if(!active||active.kind!=='ink')settlePen(); }
  }
  function release(e,cancelled){
    const a=pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if(cancelled&&a&&a===active){keepPartial();return;}
    if(!a||a.resting||a.stage!==d.stage||cancelled||time-a.at>890&&!a.moved||active!==a&&active?.moved){
      if(active===a)active=null;return;
    }
    if(active===a)active=null;
    const p=where(e);lastAction=time;
    if(drawing(d)){
      if(a.kind==='ink'){if(a.moved)mark(a);return;}
      for(let i=0;i<3;i++)if(hit(p,'c'+i)){swatch=i;play('knock',.48,i*4);return;}
      const hull=!portrait&&inScene('draw')&&Math.abs(p.x-W*.5)<S*.49&&p.y>H*.804;
      if(guide.done&&(hit(p,'go')||hull)){
        if(inScene('invite')){play('land');scene('hide');}else startSail();
      }else if(hit(p,'change')){d.letter=d.letter?'':'R';a11y();play('page');remember();welcome();}
    }else if(inScene('lake')&&time-boarding>1080){
      if(!a.moved){
        const who=pair().find(id=>hit(p,id));
        if(who){invite(who);return;}
        if(hit(p,'boat')&&!hit(p,'bear')){
          if(!fish){play('fish',.87);fish={at:time,points:d.strokes[0].points,x:W*d.bearing,y:H*d.depth};}
        } else {
          steer(a,p);drift.sail=true;play('plip');
        }
      }
      remember();
    }else if(inScene('hide')){
      if(seek&&!hers())return; // everybody has their eyes covered
      const id=hit(p,'basket')?'basket':hit(p,'sail')?'sail':seek&&hit(p,'reeds')?'reeds':null;
      if(id)hide(id,a.kind==='cat'&&a.moved?point(p.x,p.y+U*.12):point(targets.cat.x,targets.cat.y+U*.11));
      else if(a.kind==='cat')play('purr',.62);
    }else if(inScene('guess')&&hers())return;
    else if(inScene('guess')){
      if(hit(p,'paw')||a.onPaw)find(seek?hunt.place:d.spot);
      else if(seek&&hit(p,'reeds'))find('reeds');
      else if(hit(p,'basket')||hit(p,'sail'))find(hit(p,'basket')?'basket':'sail');
    }else if(inScene('serve'))serve(a,p);
    else if(inScene('end')){
      if(hit(p,'moon'))void router.go('moonpath');
      else if(hit(p,'book'))void router.go('stories',{picnic:true});
      else if(hit(p,'door'))again();
    }
    paint();
  }
  function again(){
    if(sideTrip){void router.go('map');return;}
    d=nextTrip(state,seek,['mango','blueberry','strawberry'][state.book.length%3]);
    sideTrip=served=false;worn=[];heads={};quest=null;hunt=null;misses=0;left=extra();play('page');scene('draw');
  }
  function previous(){
    keepPartial();
    if(toss&&!inScene('end'))return;
    play('page');
    if(drawing(d)&&d[nameOf(d)].length){
      d[nameOf(d)].pop();miss=null;lastAction=time;a11y();remember();
    }else if(inScene('lake')){
      if(d.old){void router.go('stories');return;}
      scene('draw');
    }else if(inScene('invite')){d.parent='';scene('lake');}
    else if(inScene('hide'))scene('invite');
    else if(inScene('guess')||inScene('serve'))scene('hide');
    else if(inScene('end'))again();
    else void router.go('map');
  }
  function pause(){keepPartial();drift=null;if(!toss)remember();return save;}
  // She may come back in the middle of the game: count again, or put fresh prints down.
  if(hers()&&inScene('guess'))d.stage='hide';
  if(seek&&inScene('hide'))coverEyes();
  if(seek&&inScene('guess'))startHunt();
  a11y();measure();
  canvas.addEventListener('pointerdown',down);
  canvas.addEventListener('pointermove',move);
  canvas.addEventListener('pointerup',e=>up(e));
  for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>up(e,true));
  back.addEventListener('click',previous);
  const watch=new ResizeObserver(measure);watch.observe(root);
  const visibility=()=>{if(document.hidden)pause();else {prior=performance.now();calm=reduced();}};
  document.addEventListener('visibilitychange',visibility);
  frame=requestAnimationFrame(tick);
  return {pause,previous,look:()=>({quest,left,worn,misses,trips:seek?.finds,served,d,targets,hunt,seek,state,time,toss,leap,guide,W,H,S,entered,boarding}),busy:()=>!!(active?.moved&&time-lastAction<2200)||!!toss&&!inScene('end'),dispose(){
    alive=false;watch.disconnect();cancelAnimationFrame(frame);waitSounds.length=0;
    document.removeEventListener('visibilitychange',visibility);
    sound.dispose();home.destroy?.();mute.destroy?.();pointers.clear();
  }};
}

export default {
  id:'riverlight',
  async mount(host,params={}){
    const state=await readVoyage(),seek=nextHomeOn()?await loadBoat():null;
    const trip=state.book.find(t=>t.at===params.trip?.at);
    const d=trip ? cleanTrip({...trip,stage:'lake',old:true,invite:[],gag:'',parent:'',spot:'',bear:false,helped:false,bearing:.225,depth:.778}):
      state.draft||nextTrip(state,seek,'mango');
    if(params.ink&&!trip)d.ink=cleanTrip(params).ink||d.ink;
    if(state.flavor)d.flavor=state.flavor;
    if(!d.strokes.length)d.stage='draw';
    if(!d.invite.length&&['hide','guess','serve'].includes(d.stage))d.stage='invite';
    const images=await loadArt(d.ink);
    // Ba and Dada wave from the islands too. Only waited for when it is their turn.
    if(seek){const guests=loadGuests(images);if(COUPLES[d.turn%COUPLES.length].some(w=>w==='ba'||w==='dada')||['ba','dada'].includes(d.parent))await guests;}
    // The name she gave the boat, in her own ink.
    if(nextHomeOn())await import('../../next/word-places.js').then(async m=>{const name=(await m.loadPlaces()).boat;if(name)images.name=m.signOf(name.marks);}).catch(()=>{});
    if(!images.lake||!images.bay||!images.sail||!images.door)throw Error('The picnic paintings could not open');
    this.visit=makeVisit(host,state,images,d,!!trip&&!!state.draft,seek);
  },
  busy(){return this.visit?.busy();},
  async beforeLeave(){await this.visit?.pause();},
  async beforeBreak(){await this.visit?.pause();},
  onBack(){this.visit?.previous();},
  unmount(){this.visit?.dispose();this.visit=null;}
};

