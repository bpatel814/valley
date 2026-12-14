// Geometry here comes only from the child's saved pen samples. Closed strokes
// accept paint; open strokes retain their own outline and end positions.
import { planDressing, renderDressing, inlineDressArt, sitsFor, stackStrokes } from './drawing-dress.js';
const palette = ['#ea9490','#90c5ab','#f2ca76','#90bddb','#bf9dd5'];
const motions = { star:'twirl', rainbow:'swing', heart:'dance', fish:'swim', butterfly:'fly', balloon:'fly', sun:'twirl', flower:'nod', cat:'nod', icecream:'swing', tree:'lights', house:'lights', caterpillar:'hop', unicorn:'hop', pumpkin:'lights', friendlyghost:'fly', spider:'swing', skeleton:'dance', witchhat:'fly' };
export const drawingMotion = item => item.motion || motions[item.id] || 'dance';

// These colors are applied to the child's detail strokes on the second visit.
const familyInk = {
  mamaportrait: ['#593b32','#503831','#503831','#ad575f'],
  bearfriend: ['#503b31','#503b31','#67432e','#67432e','#67432e'],
  chellarfriend: ['#62566a','#edce74','#edce74','#eeb0a8','#f0dcc9','#f0dcc9','#f0dcc9','#f0dcc9'],
  papercraftkite: ['#9c6350','#9c6350','#977a54'],
  rocketship: ['#d47d6e','#d47d6e','#75aab3','#f0aa57'],
};

// Dress the single outline just long enough to show what she made. The next
// visit supplies its own eyes, hair, tail or window from her pen.
function decorateFirstOutline(id,shape,add,svg,paper) {
  const {loX:x,loY:y,w,h}=shape;
  const group=add('g',{class:'bridge-first-details',transform:`translate(${x} ${y}) scale(${w/100} ${h/100})`},paper);
  const path=(d,stroke,width=3,fill='none')=>add('path',{d,stroke,fill,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'},group);
  const oval=(cx,cy,rx,ry,fill)=>add('ellipse',{cx,cy,rx,ry,fill},group);
  const eyes=(cy,color,pupils=false)=>{for(const cx of [34,66]) {
    oval(cx,cy,4.1,5.3,color);
    if(pupils) oval(cx,cy,1.8,4,'#483d41');
    oval(cx-1.1,cy-1.8,1.2,1.5,'#fff9ef');
  }};
  if(id==='mamaportrait') {
    const clipId='bridge-mama-hair';
    const clip=add('clipPath',{id:clipId},svg);
    add('path',{d:shape.path.getAttribute('d')},clip);
    const hair=add('g',{'clip-path':'url(#'+clipId+')'},paper);
    add('path',{d:'M-4 -6 H105 V55 Q69 49 49 19 Q33 46 -4 53 Z',fill:'#4d342f',
      transform:group.getAttribute('transform')},hair);
    eyes(54,'#51372f');
    path('M36 70 Q50 84 64 69','#a95354',3.3);
  } else if(id==='bearfriend') {
    oval(50,68,18,13,'#efd1a4');eyes(50,'#503b31');
    path('M44 63 Q50 58 56 63 Q53 70 50 70 Q47 69 44 63 Z','#67432e',1.7,'#67432e');
    path('M50 69 Q46 77 41 72 M50 69 Q54 77 59 72','#67432e',2.5);
  } else if(id==='chellarfriend') {
    eyes(54,'#eacf79',true);
    path('M45 67 Q50 71 55 67 Q51 75 50 75 Z','#efb7ae',1.7,'#efb7ae');
    path('M28 65 L4 57 M28 72 L4 79 M72 65 L96 57 M72 72 L96 79','#f0dcc9',2.2);
  } else if(id==='papercraftkite') {
    path('M50 4 V97 M3 50 Q50 40 97 50','#a0634d',2.7);
    path('M50 98 C34 114 66 119 55 135','#826852',2.5);
    path('M49 110 l-9 -5 v9 Z M49 110 l10 -4 v8 Z','#b96965',1,'#e88d83');
    return .35;
  } else if(id==='rocketship') {
    oval(50,48,17,12,'#527b89');oval(50,48,12,8,'#c3e9e6');
    path('M31 101 Q34 117 49 130 Q64 116 68 101','#c97948',2,'#f2b15f');
    return .30;
  }
  return 0;
}

// Old saves don't identify the coordinate system of their points. Their PNG
// is authoritative. Move that exact picture even when no vector ink survives.
export function showSavedDrawing(button,item,png,onPlay) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('class','bridge-preview-ink'); svg.setAttribute('viewBox','0 0 100 100');
  svg.setAttribute('aria-hidden','true');
  const add=(tag,attrs,parent)=>{
    const el=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(attrs)) el.setAttribute(key,String(value));
    parent.appendChild(el);return el;
  };
  const paper=add('g',{},svg);
  add('image',{x:0,y:0,width:100,height:100,href:png},paper);
  button.appendChild(svg); button.dataset.subject=item.id; button.dataset.motion=drawingMotion(item);
  return animateDrawing({button,item,motion:drawingMotion(item),svg,paper,shapes:[],
    bounds:{x:18,y:18,w:64,h:64},add,onPlay});
}

export function showLivingDrawing(button,item,strokes,onPlay,{still=false,plain=false}={}) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  const paper = document.createElementNS(ns,'g');
  svg.setAttribute('class','bridge-preview-ink'); svg.setAttribute('aria-hidden','true');
  const marks=strokes.filter(s => s.length && s.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
  if (!marks.length) return;
  const shapes=[];
  const add=(tag,attributes,parent=paper)=>{
    const node=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(attributes)) node.setAttribute(key,value);
    parent.appendChild(node); return node;
  };
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  const motion=drawingMotion(item);
  // A dressed subject lays its painted picture inside her own shapes.
  const plan=plain ? null : planDressing(item,marks), strokePaths=[];
  for (const [i,stroke] of marks.entries()) {
    let loX=Infinity,loY=Infinity,hiX=-Infinity,hiY=-Infinity;
    for (const p of stroke) {
      loX=Math.min(loX,p.x); loY=Math.min(loY,p.y); hiX=Math.max(hiX,p.x); hiY=Math.max(hiY,p.y);
    }
    minX=Math.min(minX,loX); minY=Math.min(minY,loY); maxX=Math.max(maxX,hiX); maxY=Math.max(maxY,hiY);
    const path=document.createElementNS(ns,'path');
    const a=stroke[0], b=stroke.at(-1);
    const role=plan?.roleOf.get(i), part=role===undefined ? null : plan.entry.parts?.[role];
    const closed=(stroke.length>4 && Math.min(hiX-loX,hiY-loY)>5 && Math.hypot(a.x-b.x,a.y-b.y)<Math.max(5,Math.hypot(hiX-loX,hiY-loY)*.20))
      || !!plan?.painted.has(i);
    const bodyColor=item.id==='snowman' || item.id==='gingerbread';
    const color=part?.fill || ((i===0 || (bodyColor && i===1)) && item.color ? item.color : familyInk[item.id]?.[i-1] || palette[i%palette.length]);
    const coords=stroke.map((p,j)=>(j?'L':'M')+p.x.toFixed(2)+' '+p.y.toFixed(2)).join(' ');
    path.setAttribute('d',coords+(stroke.length===1?' l.01 0':''));
    // A second loop on top of a matched part is still her ink. Filling the
    // entire loop again can hide the painted face under a solid disk.
    path.setAttribute('fill',closed && !(plan && role===undefined) ? color : 'none');
    path.setAttribute('stroke',closed?'#695049':part?.ink || color);
    path.setAttribute('stroke-width',closed?'2.1':'3.4');
    path.setAttribute('stroke-linecap','round'); path.setAttribute('stroke-linejoin','round');
    path.setAttribute('class','bridge-child-mark'); path.style.setProperty('--paint-delay',i*65+'ms');
    // A snowman's arm is the child's actual open stroke, wherever it landed.
    if (motion==='wave' && !closed && item.id!=='mamaportrait') path.classList.add('bridge-waving-mark');
    paper.appendChild(path); strokePaths.push(path);
    shapes.push({loX,loY,w:hiX-loX,h:hiY-loY,path,closed});
  }
  const shape=shapes.find(part=>part.closed);
  // Eyes or a nose she drew before the face stay on top of the face's fill.
  if (!plan) stackStrokes(paper,strokePaths.map(path=>[path]),sitsFor(item,marks,shapes.map(part=>part.closed)));
  if (plan) {
    // Painted pieces that stick out (a hat, a cap) widen the frame.
    const reach=renderDressing({plan,svg,paper,add,strokePaths});
    minX=Math.min(minX,reach.loX); minY=Math.min(minY,reach.loY); maxX=Math.max(maxX,reach.hiX); maxY=Math.max(maxY,reach.hiY);
  }
  if (!plain && !plan && shape) {
    const {loX:x,loY:y,w,h}=shape, mid=x+w/2;
    // Mama is never given a face drawn in code (her painted face fills her outline
    // when it fits; otherwise her outline keeps its plain fill).
    if(marks.length===1 && Object.hasOwn(familyInk,item.id) && item.id!=='mamaportrait') {
      maxY+=h*decorateFirstOutline(item.id,shape,add,svg,paper);
    }
    const capped = item.id==='ornament';
    if (capped && marks.length===1) {
      add('ellipse',{cx:mid,cy:y-h*.09,rx:w*.064,ry:h*.083,fill:'none',stroke:'#a16e31','stroke-width':1.8});
      add('rect',{x:mid-w*.11,y:y-h*.048,width:w*.22,height:h*.074,rx:1,fill:'#e2ae52',stroke:'#a16e31','stroke-width':1});
      minY-=h*.17;
    }
    if (capped || item.id==='bell' || item.id==='candycane' || item.id==='present') {
      const id='bridge-painted-'+item.id;
      const clip=add('clipPath',{id},svg);
      add('path',{d:shape.path.getAttribute('d')},clip);
      const details=add('g',{'clip-path':'url(#'+id+')','class':'bridge-painted-detail'});
      if(capped) {
        add('path',{d:`M${x-2} ${y+h*.57} Q${mid} ${y+h*.76} ${x+w+2} ${y+h*.53}`,fill:'none',stroke:'#f5d482','stroke-width':h*.07},details);
        add('ellipse',{cx:x+w*.29,cy:y+h*.25,rx:w*.062,ry:h*.095,fill:'#fff3da'},details);
      } else if(item.id==='candycane') {
        for(let i=0;i<5;i++) add('path',{d:`M${x-w} ${y+h*i*.25+w} l${w*3} ${-w*1.5}`,stroke:'#fffaee','stroke-width':h*.08},details);
      } else if(item.id==='present' && marks.length===1) {
        add('path',{d:`M${mid} ${y} v${h} M${x} ${y+h*.45} h${w}`,stroke:'#68b6a9','stroke-width':w*.085},details);
      } else if(item.id==='bell' && marks.length===1) {
        add('circle',{cx:mid,cy:y+h,r:w*.075,fill:'#bc8841',stroke:'#6f5043','stroke-width':1.5});
      }
    }
    if(item.id==='snowman') {
      const round=shapes.filter(part=>part.closed).sort((a,b)=>a.loY-b.loY);
      if(round.length>=2) {
        const head=round[0],body=round[1],cx=head.loX+head.w/2,cy=head.loY+head.h*.43;
        for(const dx of [-.16,.16]) add('circle',{cx:cx+dx*head.w,cy,r:head.w*.045,fill:'#4b4440'});
        add('path',{d:`M${cx} ${cy+head.h*.09} l${head.w*.24} ${head.h*.06} l${-head.w*.24} ${head.h*.04} Z`,fill:'#df924c'});
        for (const dy of [.31,.56]) add('circle',{cx:body.loX+body.w*.5,cy:body.loY+body.h*dy,r:body.w*.047,fill:'#486c77'});
        if(marks.length===2) {
          const ax=body.loX+body.w*.90,ay=body.loY+body.h*.35,bx=ax+body.w*.25,by=ay-body.h*.24;
          add('path',{d:`M${ax} ${ay} L${bx} ${by} m${-body.w*.10} ${body.h*.10} v${-body.h*.15}`,stroke:'#775e47','stroke-width':2,'stroke-linecap':'round',class:'bridge-waving-mark',fill:'none'});
          maxX=Math.max(maxX,bx);
        }
      }
    }
    if(item.id==='reindeer') {
      for(const dx of [.30,.70]) {
        add('ellipse',{cx:x+w*dx,cy:y+h*.38,rx:w*.034,ry:h*.048,fill:'#48362e'});
        add('circle',{cx:x+w*(dx-.008),cy:y+h*.363,r:w*.008,fill:'#fff5df'});
      }
      const nose=shapes.length>=6 && shapes.at(-1).closed ? shapes.at(-1) : null;
      add('ellipse',{cx:nose ? nose.loX+nose.w/2 : mid,cy:nose ? nose.loY+nose.h/2 : y+h*.74,
        rx:w*.112,ry:h*.102,fill:'#e75742',class:'bridge-reindeer-nose'});
    }
  } else if(!shape && item.id==='rainbow' && marks.length===1) {
    for (const [dy,color] of [[3.4,'#e9bf61'],[6.8,'#78b7b0']]) {
      add('path',{d:shapes[0].path.getAttribute('d'),transform:`translate(0 ${dy})`,fill:'none',stroke:color,'stroke-width':3.4,'stroke-linecap':'round'});
    }
    maxY+=7;
  }
  if(item.id==='reindeer' && shape) {
    // Her one antler (the first step) gets its twin, plain or dressed, and
    // her own nose glows when the painted face has no code-drawn one.
    if(shapes.length===2 && !shapes[1].closed) {
      const mid=shape.loX+shape.w/2, other=shapes[1].path.cloneNode(); other.setAttribute('transform',`translate(${mid*2} 0) scale(-1 1)`);
      paper.appendChild(other); maxX=Math.max(maxX,mid*2-shapes[1].loX);
    }
    if(plan) strokePaths[plan.roles.get(5)]?.classList.add('bridge-reindeer-nose');
  }
  // The lights go round her first stroke, unless that is a line (a tree's
  // trunk) and she drew a bigger shape: then round the biggest shape.
  const lit=!shapes[0].closed && shapes.filter(part=>part.closed && part.w*part.h>shapes[0].w*shapes[0].h)
    .sort((a,b)=>b.w*b.h-a.w*a.h)[0];
  const edge=lit ? marks[shapes.indexOf(lit)] : marks[0];
  if (motion==='lights' && edge.length>8) {
    for (const t of [.21,.36,.52,.7,.84]) {
      const p=edge[Math.floor(t*(edge.length-1))]; const bulb=document.createElementNS(ns,'circle');
      bulb.setAttribute('cx',p.x);bulb.setAttribute('cy',p.y);bulb.setAttribute('r','2.4');
      bulb.setAttribute('fill',palette[Math.floor(t*5)]);bulb.setAttribute('class','bridge-ink-light'); paper.appendChild(bulb);
    }
  }
  const bounds={x:minX,y:minY,w:Math.max(1,maxX-minX),h:Math.max(1,maxY-minY)};
  const side=Math.max(36,bounds.w,bounds.h)*1.48;
  svg.setAttribute('viewBox',[(minX+maxX-side)/2,(minY+maxY-side)/2,side,side].join(' '));
  svg.appendChild(paper); button.appendChild(svg);
  button.dataset.motion=motion; button.dataset.strokes=String(marks.length);
  button.dataset.subject=item.id;
  if (plan) button.dataset.dressed='true';
  if (still) return;
  return animateDrawing({button,item,motion,svg,paper,shapes,bounds,add,onPlay,dressed:!!plan});
}

// Keep the same painted ink for the gallery and the home ornament. The
// unmodified point data stays alongside it for resizing and backup.
export async function livingDrawingPng(item,strokes,{plain=false}={}) {
  if (typeof Image==='undefined' || typeof XMLSerializer==='undefined') return null;
  try {
    const holder=document.createElement('button');
    showLivingDrawing(holder,item,strokes,()=>{},{still:true,plain});
    const svg=holder.querySelector('svg'); if (!svg) return null;
    await inlineDressArt(svg);
    // WebKit says an SVG picture has loaded before the paintings inside it are
    // decoded, so the first save of a session kept only the plain fill. Decode
    // each painting first, and draw once more a moment later.
    const paints=[...new Set([...svg.querySelectorAll('image[data-art]')].map(image=>image.getAttribute('href')))]
      .map(src=>{const paint=new Image(); paint.src=src; return paint;});
    await Promise.all(paints.map(paint=>paint.decode?.().catch(()=>{})));
    svg.setAttribute('width','512'); svg.setAttribute('height','512');
    const pic=new Image();
    const loaded=new Promise((ok,fail)=>{pic.onload=ok;pic.onerror=fail;});
    pic.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await loaded;
    const canvas=document.createElement('canvas'); canvas.width=canvas.height=512;
    const ctx=canvas.getContext('2d'); if (!ctx) return null;
    ctx.drawImage(pic,0,0,512,512);
    if (paints.length) {
      await new Promise(done=>setTimeout(done,150));
      ctx.clearRect(0,0,512,512); ctx.drawImage(pic,0,0,512,512);
    }
    return canvas.toDataURL('image/png');
  } catch { return null; }
}

function animateDrawing({button,item,motion,paper,svg,shapes,bounds,add,onPlay,dressed=false}) {
  const {x,y,w,h}=bounds, cx=x+w/2, cy=y+h/2;
  const dots=[], limbs=[...paper.querySelectorAll('.bridge-waving-mark')];
  const over=add('g',{'aria-hidden':'true'},svg);
  const subject=item.id;
  let movingTop, light, moving, anchored;
  if (subject==='present') {
    // Split her outline: the top of the very same pen path lifts as a lid.
    const cap=y+h*.25;
    const lid=add('clipPath',{id:'bridge-lid'},svg);
    add('rect',{x:x-w,y:y-h,width:w*3,height:h*1.25},lid);
    const base=add('clipPath',{id:'bridge-box'},svg);
    add('rect',{x:x-w,y:cap,width:w*3,height:h*2},base);
    movingTop=add('g',{},svg);
    const topCopy=paper.cloneNode(true); topCopy.setAttribute('clip-path','url(#bridge-lid)'); movingTop.append(topCopy);
    paper.setAttribute('clip-path','url(#bridge-box)');
    light=add('path',{d:'M0 3 C-11 -4 -8 -12 0 -7 C8 -13 12 -4 0 3Z',fill:'#cf4c72'},over);
  } else if (subject==='reindeer') {
    light=paper.querySelector('.bridge-reindeer-nose');
  } else if (subject==='stocking') {
    moving=add('g',{},svg); const toySize=w*.28;
    add('rect',{x:-toySize/2,y:-toySize,width:toySize,height:toySize,rx:2,fill:'#68b7a8',stroke:'#705040','stroke-width':1.4},moving);
    add('path',{d:'M0 '+(-toySize)+'V0',stroke:'#f4c15f','stroke-width':toySize*.22},moving);
    svg.insertBefore(moving,paper);
  } else if(subject==='bell' && !dressed) {
    moving=add('g',{},paper);
    add('line',{x1:cx,y1:y+h*.77,x2:cx,y2:y+h*1.04,stroke:'#815e3b','stroke-width':2},moving);
    add('circle',{cx,cy:y+h*1.04,r:w*.07,fill:'#b67b36',stroke:'#654936','stroke-width':1.3},moving);
  }
  if(subject==='ornament') anchored=add('line',{x1:cx,y1:y-h*.23,x2:cx,y2:y,stroke:'#9b6a36','stroke-width':1.5,...(dressed?{class:'bridge-dress-over'}:{})},svg);
  if (subject==='gingerbread' && shapes[0]?.closed && !dressed) {
    const head=shapes[0]; for(const dx of [.33,.66]) add('circle',{cx:head.loX+head.w*dx,cy:head.loY+head.h*.42,r:head.w*.043,fill:'#5a3933'},paper);
  }
  const bulbs=[...paper.querySelectorAll('.bridge-ink-light')];
  if(motion==='lights' && !bulbs.length) {
    for(const p of [.27,.5,.73]) bulbs.push(add('circle',{cx:x+w*p,cy:y+h*(.62-(p%0.2)),r:Math.max(1.2,w*.036),fill:'#f8c344'},paper));
  }
  if(motion==='rock') {
    for(let i=0;i<3;i++) dots.push(add('circle',{r:Math.max(.8,w*(.023+i*.008)),fill:'#fffdf6',stroke:'#70bfc8','stroke-width':.65,opacity:0},over));
  } else if(motion!=='roll') {
    for(let i=0;i<4;i++) dots.push(add('circle',{r:Math.max(.8,w*.022),fill:palette[i],opacity:0},over));
  }
  svg.appendChild(over);
  let frame=0, wake=0, replay=0;
  const rad=Math.PI;
  function pose(t) {
    const arc=Math.sin(rad*t), beat=Math.sin(rad*4*t)*arc, sway=Math.sin(rad*2*t)*arc;
    let dx=0,dy=0,angle=0,sx=1,sy=1, pivotX=cx,pivotY=cy;
    switch(motion) {
      case 'rock':
        // Tip the whole glass from one corner of its foot to the other.
        angle=12*Math.sin(rad*4*t)*Math.sin(rad*Math.sqrt(t))*(1-.60*t);
        pivotX=cx+Math.sign(angle)*w*.29; pivotY=y+h;
        break;
      case 'roll':
        // Roll back to her starting spot. Turn by the distance travelled.
        dx=w*.20*Math.sin(rad*3*t)*Math.sin(rad*t);
        angle=dx/(w/2)*180/rad;
        break;
      case 'swing': case 'ring': pivotY=y-h*.12; angle=beat*(motion==='ring'?25:29); break;
      case 'twirl': angle=subject==='candycane'?sway*48:t*360; dy=-h*.11*arc; break;
      case 'nod': pivotY=y+h; angle=beat*10; sy=1-.12*arc; break;
      case 'wave': angle=beat*4; break;
      case 'fly': dx=w*.20*sway; dy=-h*.18*arc; angle=beat*9; sx=1-.15*Math.abs(beat); break;
      case 'sail': case 'swim': dx=w*.24*sway; dy=h*.06*beat; angle=beat*8; break;
      case 'hop': case 'dance': dx=w*.12*sway; dy=-h*.21*Math.abs(beat); angle=beat*15; break;
      case 'lights': angle=beat*2; break;
      case 'open': break;
      default: dy=-h*.12*arc; angle=beat*10;
    }
    paper.setAttribute('transform',`translate(${dx} ${dy}) rotate(${angle} ${pivotX} ${pivotY}) translate(${cx} ${cy}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`);
    for(const limb of limbs) limb.setAttribute('transform',`rotate(${beat*33} ${cx+w*.24} ${cy+h*.12})`);
    if(movingTop) {
      movingTop.setAttribute('transform',`translate(0 ${-h*.24*arc}) rotate(${-arc*11} ${x} ${y+h*.24})`);
      light.setAttribute('transform',`translate(${cx} ${y+h*(.29-.13*arc)}) scale(${arc*w/59})`);
    } else if(light) light.setAttribute('opacity',String(.35+.65*Math.abs(beat)));
    if(moving) moving.setAttribute('transform',subject==='bell'? `rotate(${-beat*55} ${cx} ${y+h*.77})` :
      `translate(${x+w*.72} ${y+h*(.15-.22*arc)}) rotate(${beat*12})`);
    if(anchored) anchored.setAttribute('transform',`rotate(${angle} ${pivotX} ${pivotY})`);
    bulbs.forEach((b,i)=>{b.setAttribute('opacity',String(.30+.70*(.5+.5*Math.sin(t*rad*5-i)))); b.setAttribute('r',String(Math.max(1.4,w*.035)*(1+.4*Math.max(0,beat))));});
    dots.forEach((dot,i)=>{
      if(motion==='rock') {
        const u=Math.max(0,Math.min(1,(t-.12-i*.14)*2.15));
        dot.setAttribute('cx',String(cx+h*Math.sin(angle*rad/180)*(1-u)+w*(i-1)*.125));
        dot.setAttribute('cy',String(y+h*(.14-.31*u)));
        dot.setAttribute('opacity',String(Math.sin(rad*u)*.92));
        return;
      }
      const u=(t+i*.19)%1;
      const swim=motion==='swim'||motion==='sail';
      dot.setAttribute('cx',String(swim?x-w*.12-w*.16*u:cx+w*(i-1.5)*.23));
      dot.setAttribute('cy',String(swim?cy+h*(.2-.38*u):y+h*(.13-.25*u)));
      dot.setAttribute('opacity',String(Math.max(0,arc*Math.sin(u*rad)*.8)));
    });
  }
  function play(remaining=1,manual=false) {
    cancelAnimationFrame(frame);clearTimeout(wake);
    const reduced=document.documentElement?.classList.contains('reduced-motion') || window.matchMedia('(prefers-reduced-motion:reduce)').matches;
    button.dataset.take=String(++replay);
    if(manual) onPlay(motion);
    if(reduced) {pose(replay%2?.36:0);return;}
    let began;
    function tick(now) {
      if(!button.isConnected) return;
      began??=now;
      // Settle the pair before the family scene picks up her picture.
      const t=Math.min(1,(now-began)/(motion==='rock'||motion==='roll'?1320:2150));
      pose(t);
      if(t<1) frame=requestAnimationFrame(tick);
      else if(remaining>0) wake=setTimeout(()=>{if(button.isConnected && !document.hidden) play(remaining-1);},1400);
    }
    frame=requestAnimationFrame(tick);
  }
  const activate=()=>play(0,true);
  // A dressed drawing first turns from her flat lines into the painted
  // picture (CSS, about 1.6s); its own motion follows.
  button.addEventListener('click',activate);
  if(dressed) wake=setTimeout(()=>{if(button.isConnected) play();},1700); else play();
  return ()=>{cancelAnimationFrame(frame);clearTimeout(wake);button.removeEventListener('click',activate);};
}
