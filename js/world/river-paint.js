import { feet } from './river-anchors.js';
import { speck } from './canvas-care.js';
import { flavors } from '../state/voyage.js';
import { patterns } from './sail-lines.js';
const A='assets/art/final/';
const src={};
for(const name of [...Object.keys(feet),'lake','bay','sail','mast','hull','paw','isle','fish','basket','splash','door','moon','red','blue','green','arm','pawbear','oar','drops'])
  src[name]='riverlight/'+name;
for(const name of ['berry','biscuit','melon'])src[name]='hide/picnic-'+name;
for(const name of [...flavors,'cup','cherry'])src[name]='ice-cream-shop/'+name;
for(const person of ['mama','daddy']){
  for(const pose of ['counting','catching','looking','tasting','ordering',...(person==='mama'?['crosseyed','clapping','sing']:['tada','proud','tickle'])])
    src[person+'-'+pose]='people/'+person+'/'+pose;
}
Object.assign(src,{book:'home/storybook-door',rainbow:'stickers/draw_rainbow',girl:'characters/family_child1_idle',blink:'gags/plays/lick1',stumble:'gags/plays/lick3'});
export const palette=['#d7413b','#265cc2','#138257'];
export const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
const pi=Math.PI, sin=Math.sin;
export const ease=t=>clamp(t)**2*(3-2*clamp(t));
function load(file) {
  return new Promise(resolve=>{
    const img=new Image();
    img.onload=()=>resolve(img); img.onerror=()=>resolve(null);
    img.src=file;
  });
}
/** Ba and Dada come to the picnic in the new Valley. How each guest does each thing is `guestPose`. */
const GUEST={mama:{silly:'crosseyed',happy:'clapping',glad:'clapping'},daddy:{silly:'tada',happy:'proud',glad:'tada'},
  ba:{catching:'kite-cheer',silly:'flap',happy:'clapping',glad:'kite-cheer'},dada:{catching:'kite-cheer',silly:'dizzy',happy:'laughing',glad:'kite-cheer'}};
export const guestPose=(who,what)=>who+'-'+(GUEST[who]?.[what]||what);
export const guestArt=who=>[...new Set(['counting','looking','tasting','ordering','catching','silly','happy','glad'].map(k=>guestPose(who,k)))];
export async function loadGuests(images,who=['ba','dada']) {
  await Promise.all(who.flatMap(guestArt).map(async key=>{const i=key.indexOf('-');images[key]||=await load(A+'people/'+key.slice(0,i)+'/'+key.slice(i+1)+'.webp');}));
}
export async function loadArt(ink) {
  const images={};
  await Promise.all(Object.entries(src).map(async ([key,file])=>{images[key]=await load(A+file+'.webp');}));
  if(ink)images.ink=await load(ink);
  return images;
}
export function paintKit(ctx,images) {
  function draw(id,x,y,w,h,angle=0,u=.5,v=.5,flip=false,alpha=1){
    const img=images[id]; if(!img||alpha<=0)return;
    w=w||h*img.width/img.height; h=h||w*img.height/img.width;
    ctx.save();ctx.translate(x,y);if(angle)ctx.rotate(angle);
    if(flip)ctx.scale(-1,1);ctx.globalAlpha*=alpha;
    // WebKit rounds drawImage destination dimensions below a pixel to zero
    // before applying the boat's world transform. Paint in source pixels.
    if(!speck(ctx,w/img.width,h/img.height)){ctx.scale(w/img.width,h/img.height);ctx.drawImage(img,-u*img.width,-v*img.height);}ctx.restore();
  }
  function toy(name,pose,x,y,size,left=false,angle=0){
    const k=name+'-'+pose, img=images[k];
    if(img)draw(k,x,y,img.width*size/390,img.height*size/390,angle,...feet[k],left);
  }
  function shadow(x,y,r,alpha=.34) {
    ctx.save();ctx.translate(x,y);ctx.scale(1,.19);const g=ctx.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,'rgba(55,29,24,'+alpha+')');g.addColorStop(1,'rgba(55,29,24,0)');
    ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2);ctx.restore();
  }
  function stroke(points,color,width,alpha=1,dash=0) {
    if(!points?.length)return;
    ctx.save();ctx.lineCap=ctx.lineJoin='round';ctx.strokeStyle=color;ctx.globalAlpha*=alpha;ctx.lineWidth=width;
    if(dash)ctx.setLineDash([.001,dash]);
    ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points)ctx.lineTo(...p);
    if(points.length===1)ctx.lineTo(points[0][0]+.001,points[0][1]);
    ctx.stroke();ctx.restore();
  }
  function cloth(x,y,s,marks,ink,angle=0,guide=null) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(s,s);ctx.translate(-.5,-.5);
    draw('sail',.5,.5,1,1);
    if(ink)draw('ink',.5,.73,.36,.36);
    if(guide){
      const {prog,key,hint,level}=guide;
      if(!prog.done&&!prog.own){
        for(const path of patterns[key].slice(prog.part+1))stroke(path,'#ad835b',.011,.45,.026);
        const road=prog.line.slice(prog.a,prog.b+1);
        if(level<3 || hint)stroke(road,'#cb9d54',.068,.33);
        stroke(road,'#75493c',.014,(level>=3&&!hint) ? .45 : .73,.038);
      }
    }
    for(const s of marks) {
      stroke(s.points,s.color,.036,.93);
      stroke(s.points,'#fff3c0',.005,.19,.009);
    }
    if(guide){
      const {prog,key,trace,miss,time,hint,swatch,level}=guide;
      if(prog.own&&!marks.length&&!trace){ // an empty sail that is plainly waiting for something
        ctx.save();ctx.strokeStyle='#cb9d54';ctx.lineWidth=.014;ctx.lineCap='round';ctx.setLineDash([.035,.035]);ctx.globalAlpha*=.75;ctx.beginPath();ctx.ellipse(.5,.5,.27,.23,0,0,pi*2);ctx.stroke();ctx.restore();
        const a=time/900;draw(['red','blue','green'][swatch],.5+.27*Math.cos(a),.5+.23*sin(a),.15,.15,-pi/2,.065,.065,false,.95);
      }
      if(miss)stroke(miss.points,miss.color,.032,.62*clamp(1-(guide.now-miss.at)/850));
      if(!prog.done&&!prog.own&&!trace && (level<3||hint)){
        const span=prog.b-prog.a;
        const pt=prog.line[prog.a+Math.round(span*clamp((time%2850-550)/1600))];
        const [x,y]=prog.line[prog.a];
        stroke([[x,y]],'#ffffff',.077,.93);
        stroke([[x,y]],palette[swatch],.052,.95);
        draw(['red','blue','green'][swatch],pt[0],pt[1],.135,.135,-pi/2,.065,.065,false,.92);
      }
      if(trace){
        const p=trace.points[Math.max(0,trace.points.length-4)];
        draw('paw',p[0],p[1],.112,null,-.12,.5,.2,false,.35);
        stroke(trace.points,trace.color,.035);
      }
    }
    ctx.restore();
  }
  function water(x,y,w,time,alpha=.7){
    ctx.save();ctx.translate(x,y);ctx.scale(w,w);
    for(let j=0;j<3;j++){
      const f=(time/2400+j/3)%1;
      ctx.strokeStyle='rgba(248,255,245,'+alpha*(1-f)+')';ctx.lineWidth=.009*(1-f)+.002;
      ctx.beginPath();ctx.ellipse(0,0,.28+.36*f,.042+.039*f,0,0,pi*2);ctx.stroke();
    }
    ctx.restore();
  }
  /** The boat's name, when she has given it one (js/next/word-places.js). Centre and width of the hull. */
  function plate(x,y,w){const n=images.name;if(!n)return;const pw=Math.min(w*.47,w*.155*n.width/n.height);draw('name',x-w*.03,y+w*.012,pw);}
  function boat(d,x,y,w,time,tilt,bob,bearPose,catPose,snack,row=0) {
    const a=tilt*.11;
    water(x,y,w,time);
    ctx.save();ctx.translate(x,y+bob);ctx.rotate(a);ctx.scale(w,w);
    draw('mast',-.205,-.22,null,.96,0,.062,1);
    cloth(.066,-.704,.545,d.strokes,d.ink,-.024+tilt*.035);
    if(catPose)toy('cat',catPose,-.284,-.144,.365,false,-a*.6);
    if(bearPose)toy('bear',bearPose,.17,-.157,.37,true,-a*.55);
    if(snack&&bearPose)draw(snack,.06,-.34,.113);
    draw('hull',0,-.135,1,.33);plate(0,-.135,1);
    // The oar pivots at the gunwale. Solve for the reach from the near
    // shoulder to the grip each frame, then put the paw over the handle.
    function paddle(bear,phase){
      const shoulderX=bear?.192:-.31, shoulderY=bear?-.332:-.309;
      const heading=.79+sin(phase)*.32;
      const pivot=bear?.275:-.242;
      const gripX=pivot-.064*Math.cos(heading),gripY=-.20-.064*Math.sin(heading);
      const dx=gripX-shoulderX,dy=gripY-shoulderY;
      draw('oar',pivot,-.20,.416,null,heading,.184,.5);
      draw(bear?'pawbear':'arm',shoulderX,shoulderY,Math.hypot(dx,dy)+.05,.058,Math.atan2(dy,dx),.13,.5);
      if(Math.sin(phase)>.29)draw('drops',pivot+.315*Math.cos(heading),-.012,.123,null,-.06,.5,1,false,.8*sin(phase));
    }
    if(catPose)paddle(false,row);
    if(bearPose==='sit'&&!snack)paddle(true,row+.25);
    ctx.save();ctx.scale(1,-.38);ctx.globalAlpha=.18;draw('hull',0,-.18,1,.33);ctx.restore();
    ctx.restore();
  }
  /** What she drew on her sail, out of the water like a fish: her own lines, a tail and an eye. */
  function swimmer(marks,x,y,w,angle=0,left=false,alpha=1){
    const all=marks.flatMap(m=>m.points);if(!all.length||w<2||alpha<=0)return;
    const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),k=1/Math.max(x1-x0,y1-y0,.1);
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);if(left)ctx.scale(-1,1);ctx.scale(w*k,w*k);ctx.globalAlpha*=alpha;const line=.055/k;
    ctx.save();ctx.lineJoin='round';ctx.fillStyle='#f6b73c';ctx.strokeStyle='#5b3a2c';ctx.lineWidth=line*.5;const e=-(x1-x0)/2,t=.2/k;
    ctx.beginPath();ctx.moveTo(e,0);ctx.lineTo(e-t,-t*.8);ctx.quadraticCurveTo(e-t*.6,0,e-t,t*.8);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    ctx.translate(-(x0+x1)/2,-(y0+y1)/2);
    for(const m of marks)stroke(m.points,'#fffdf2',line*2.1);for(const m of marks)stroke(m.points,m.color,line);
    ctx.translate(x1-.06/k,(y0+y1)/2-.1/k);for(const [r,c] of [[.075,'#5b3a2c'],[.062,'#fff'],[.032,'#2b1a16']]){ctx.fillStyle=c;ctx.beginPath();ctx.arc(0,0,r/k,0,pi*2);ctx.fill();}
    ctx.restore();
  }
  return {draw,toy,shadow,stroke,cloth,water,boat,plate,swimmer};
}

