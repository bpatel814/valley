// Geometry here comes only from the child's saved pen samples. Closed strokes
// accept paint; open strokes retain their own outline and end positions.
const palette = ['#ea9490','#90c5ab','#f2ca76','#90bddb','#bf9dd5'];
const motions = { star:'twirl', rainbow:'swing', heart:'dance', fish:'swim', butterfly:'wave', balloon:'swing', sun:'twirl', flower:'nod', cat:'nod', icecream:'swing', tree:'lights' };

export function showLivingDrawing(button,item,strokes,onPlay) {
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
  const motion=item.motion || motions[item.id] || 'dance';
  for (const [i,stroke] of marks.entries()) {
    let loX=Infinity,loY=Infinity,hiX=-Infinity,hiY=-Infinity;
    for (const p of stroke) {
      loX=Math.min(loX,p.x); loY=Math.min(loY,p.y); hiX=Math.max(hiX,p.x); hiY=Math.max(hiY,p.y);
    }
    minX=Math.min(minX,loX); minY=Math.min(minY,loY); maxX=Math.max(maxX,hiX); maxY=Math.max(maxY,hiY);
    const path=document.createElementNS(ns,'path');
    const a=stroke[0], b=stroke.at(-1);
    const closed=stroke.length>4 && Math.min(hiX-loX,hiY-loY)>5 && Math.hypot(a.x-b.x,a.y-b.y)<Math.max(5,Math.hypot(hiX-loX,hiY-loY)*.20);
    const bodyColor=item.id==='snowman' || item.id==='gingerbread';
    const color=(i===0 || (bodyColor && i===1)) && item.color ? item.color : palette[i%palette.length];
    const coords=stroke.map((p,j)=>(j?'L':'M')+p.x.toFixed(2)+' '+p.y.toFixed(2)).join(' ');
    path.setAttribute('d',coords+(stroke.length===1?' l.01 0':''));
    path.setAttribute('fill',closed?color:'none');
    path.setAttribute('stroke',closed?'#695049':color);
    path.setAttribute('stroke-width',closed?'2.1':'3.4');
    path.setAttribute('stroke-linecap','round'); path.setAttribute('stroke-linejoin','round');
    path.setAttribute('class','bridge-child-mark'); path.style.setProperty('--paint-delay',i*65+'ms');
    // A snowman's arm is the child's actual open stroke, wherever it landed.
    if (motion==='wave' && !closed) path.classList.add('bridge-waving-mark');
    paper.appendChild(path);
    shapes.push({loX,loY,w:hiX-loX,h:hiY-loY,path,closed});
  }
  const shape=shapes.find(part=>part.closed);
  if (shape) {
    const {loX:x,loY:y,w,h}=shape, mid=x+w/2;
    const capped = item.id==='ornament';
    if (capped && marks.length===1) {
      add('ellipse',{cx:mid,cy:y-h*.09,rx:w*.064,ry:h*.083,fill:'none',stroke:'#a16e31','stroke-width':1.8});
      add('rect',{x:mid-w*.11,y:y-h*.048,width:w*.22,height:h*.074,rx:1,fill:'#e2ae52',stroke:'#a16e31','stroke-width':1});
      minY-=h*.17;
    }
    if (capped || item.id==='bell' || item.id==='candycane' || item.id==='present') {
      const id='bridge-painted-boundary';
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
  } else if(item.id==='rainbow' && marks.length===1) {
    for (const [dy,color] of [[3.4,'#e9bf61'],[6.8,'#78b7b0']]) {
      add('path',{d:shapes[0].path.getAttribute('d'),transform:`translate(0 ${dy})`,fill:'none',stroke:color,'stroke-width':3.4,'stroke-linecap':'round'});
    }
    maxY+=7;
  }
  if (motion==='lights' && marks[0].length>8) {
    const edge=marks[0];
    for (const t of [.21,.36,.52,.7,.84]) {
      const p=edge[Math.floor(t*(edge.length-1))]; const bulb=document.createElementNS(ns,'circle');
      bulb.setAttribute('cx',p.x);bulb.setAttribute('cy',p.y);bulb.setAttribute('r','2.4');
      bulb.setAttribute('fill',palette[Math.floor(t*5)]);bulb.setAttribute('class','bridge-ink-light'); paper.appendChild(bulb);
    }
  }
  const side=Math.max(36,maxX-minX,maxY-minY)*1.36;
  svg.setAttribute('viewBox',[(minX+maxX-side)/2,(minY+maxY-side)/2,side,side].join(' '));
  svg.appendChild(paper); button.appendChild(svg);
  button.dataset.motion=motion; button.dataset.strokes=String(marks.length);
  const start=() => {
    button.classList.remove('is-playing');
    void button.offsetWidth;
    button.classList.add('is-playing');
  };
  start();
  button.addEventListener('click',() => { start(); onPlay(motion); });
}

// Keep the same painted ink for the gallery and the home ornament. The
// unmodified point data stays alongside it for resizing and backup.
export async function livingDrawingPng(item,strokes) {
  if (typeof Image==='undefined' || typeof XMLSerializer==='undefined') return null;
  try {
    const holder=document.createElement('button');
    showLivingDrawing(holder,item,strokes,()=>{});
    const svg=holder.querySelector('svg'); if (!svg) return null;
    svg.setAttribute('width','512'); svg.setAttribute('height','512');
    const pic=new Image();
    const loaded=new Promise((ok,fail)=>{pic.onload=ok;pic.onerror=fail;});
    pic.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await loaded;
    const canvas=document.createElement('canvas'); canvas.width=canvas.height=512;
    const ctx=canvas.getContext('2d'); if (!ctx) return null;
    ctx.drawImage(pic,0,0,512,512);
    return canvas.toDataURL('image/png');
  } catch { return null; }
}
