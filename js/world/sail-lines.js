// Geometry is in the sail's coordinates so a tablet rotation cannot move a mark.
// Each section is sampled at equal distances. Accept useful runs in either
// direction, stitched across lifts. A flurry crossing a guide earns no section.
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
const curve=(f,n=60)=>Array.from({length:n+1},(_,i)=>f(i/n));
function even(path,n=40){
  const lens=[0];
  for(let i=1;i<path.length;i++)lens.push(lens[i-1]+dist(path[i-1],path[i]));
  let j=1;
  return curve(t=>{
    const here=lens.at(-1)*t;
    while(j<lens.length-1&&lens[j]<here)j++;
    return mix(path[j-1],path[j],(here-lens[j-1])/(lens[j]-lens[j-1]||1));
  },n);
}
const arch=r=>curve(t=>[.5-r*Math.cos(Math.PI*t),.66-r*1.1*Math.sin(Math.PI*t)]);
export const patterns={
  arc:[arch(.35),arch(.255),arch(.16)],
  D:[[[.29,.2],[.29,.8]],curve(t=>[.29+.46*Math.sin(Math.PI*t),.5-.3*Math.cos(Math.PI*t)])],
  B:[[[.3,.2],[.3,.8]],curve(t=>[.3+.36*Math.sin(Math.PI*t),.345-.145*Math.cos(Math.PI*t)]),curve(t=>[.3+.42*Math.sin(Math.PI*t),.645-.155*Math.cos(Math.PI*t)])],
  M:[[[.2,.8],[.2,.21]],[[.2,.21],[.5,.57]],[[.5,.57],[.8,.21]],[[.8,.21],[.8,.8]]],
  R:[[[.31,.2],[.31,.8]],curve(t=>[.31+.39*Math.sin(Math.PI*t),.37-.17*Math.cos(Math.PI*t)]),[[.45,.54],[.73,.8]]]
};
for(const [key,lines] of Object.entries(patterns)) patterns[key]=lines.map(p=>even(p));
export function trail(line,points) {
  let travel=0;
  for(let i=1;i<points.length;i++)travel+=dist(points[i-1],points[i]);
  // Allow a trembly approach and retracing. A long wandering line which
  // happens to cross this section many times isn't a partial outline.
  const span=line.slice(1).reduce((s,p,i)=>s+dist(line[i],p),0);
  if(travel<.034 || travel>Math.max(1.32,span*2.55)) return [];
  const samples=even(points,Math.ceil(travel/.012));
  let last=-1, start=-1, sign=0, on=0, reversals=0, walked=0, gap=0;
  const indices=new Set();
  for(const p of samples){
    let best=.11,j=-1;
    for(let i=0;i<line.length;i++){
      const d=dist(p,line[i]); if(d<best){best=d;j=i;}
    }
    if(j<0){last=-1;continue;}
    on++;gap+=best;
    if(last<0){start=j;last=j;continue;}
    if(Math.abs(j-last)>7){last=j;start=j;continue;}
    walked+=Math.abs(j-last);
    if(Math.abs(j-last)>1&&sign&&sign!==Math.sign(j-last))reversals++;
    if(j!==last)sign=Math.sign(j-last);
    if(Math.abs(j-start)>=4){
      for(let i=Math.min(start,j);i<=Math.max(start,j);i++)indices.add(i);
      start=j;
    }
    last=j;
  }
  if(last>=0&&indices.has(start)){
    for(let i=Math.min(start,last);i<=Math.max(start,last);i++)indices.add(i);
  }
  if(on<samples.length*.51 || reversals>8 || walked>120 || indices.size<5 || gap/on>.079) return [];
  return [...indices];
}
/** Whose letter goes on the invitation. */
export const INITIAL=Object.freeze({mama:'M',daddy:'D',dada:'D',ba:'B'});
const inkOf=points=>points.slice(1).reduce((n,p,i)=>n+dist(points[i],p),0);
export function progressFor(key,strokes) {
  // Her own sail: no dots to follow. It is a drawing as soon as there is one on it.
  if(key==='own')return {part:Math.min(strokes.length,5),own:true,done:strokes.reduce((n,s)=>n+inkOf(s.points),0)>.45};
  const all=patterns[key];
  for(let part=0;part<all.length;part++){
    const line=all[part], filled=new Set();
    for(const s of strokes)if(s.part===part)for(const i of trail(line,s.points))filled.add(i);
    const open=line.map((_,i)=>i).filter(i=>!filled.has(i));
    if(filled.size<30 || ![...filled].some(i=>i<=8) || ![...filled].some(i=>i>=32)){
      let a=0,b=0;
      for(let i=0;i<open.length;i++){
        let j=i;
        while(j+1<open.length&&open[j+1]===open[j]+1)j++;
        if(open[j]-open[i]>=b-a){a=open[i];b=open[j];}
        i=j;
      }
      return {part,line,filled,a:Math.max(0,a-2),b:Math.min(40,b+2)};
    }
  }
  return {part:all.length,done:true};
}
function single(key,strokes,points,color) {
  const p=progressFor(key,strokes);
  const ink=points.length<=160 ? points : even(points,159);
  const stroke={points:ink,color,part:p.part};
  if(p.done)return strokes.length<46&&points.length>1 ? [...strokes,stroke]:strokes;
  const hit=trail(p.line,ink);
  if(!hit.some(i=>!p.filled.has(i)))return strokes;
  // Bound fragmented attempts without deleting any earlier completed section.
  const next=[...strokes,stroke];
  if(next.length>46){
    const hits=next.map(s=>patterns[key][s.part]?trail(patterns[key][s.part],s.points):[]);
    const duplicates=hits.findIndex((set,i)=>set.length&&set.every(j=>
      next.some((v,k)=>i!==k&&v.part===next[i].part&&hits[k].includes(j))));
    if(duplicates!==-1)next.splice(duplicates,1);
  }
  return next;
}

// A child may write M or D in one go. Try a split only where the next
// section really touches this one. Both pieces must earn their own ink.
export function tryLine(key,strokes,points,color) {
  if(key==='own')return strokes.length<46&&points.length>1&&inkOf(points)>.05?[...strokes,{points:points.length<=160?points:even(points,159),color,part:0}]:strokes;
  const guide=progressFor(key,strokes), path=guide.line;
  if(key==='M'&&guide.part===0&&points.length>3&&dist(points[0],[.8,.8])<.118&&dist(points.at(-1),[.2,.8])<.118){
    points=points.slice().reverse();
  }
  const next=patterns[key][guide.part+1];
  let travel=0;
  for(let i=1;i<points.length;i++)travel+=dist(points[i-1],points[i]);
  if(key!=='arc'&&next&&travel<4.2&&points.length>2){
    const joined=[next[0],next.at(-1)].filter(q=>Math.min(dist(q,path[0]),dist(q,path.at(-1)))<.158);
    for (const corner of joined){
      // Match the closest approach after traversing the preceding part.
      let i=-1,gap=.108;
      for(let j=1;j<points.length-1;j++){
        const d=dist(corner,points[j]);
        if(d<gap){i=j;gap=d;}
        if(i!==-1&&d>.14)break;
      }
      if(i<1)continue;
      const first=single(key,strokes,points.slice(0,i+1),color);
      if(first!==strokes&&progressFor(key,first).part>guide.part){
        return tryLine(key,first,points.slice(i),color);
      }
    }
  }
  return single(key,strokes,points,color);
}


/**
 * She drew a quick rainbow, but not on the one the sail shows. If it really is an arch
 * the wind pulls it over: the same line, wobbles and all, moved and stretched to sit
 * there. Null for anything that is not an arch, which is then simply a miss.
 */
export function settleArch(points,line) {
  if(!points||points.length<5)return null;
  const [a,b]=[points[0],points.at(-1)], net=b[0]-a[0];
  let sideways=0, top=points[0];
  for(let i=1;i<points.length;i++){sideways+=Math.abs(points[i][0]-points[i-1][0]);if(points[i][1]<top[1])top=points[i];}
  const foot=(a[1]+b[1])/2, high=foot-top[1], where=(top[0]-a[0])/net;
  if(Math.abs(net)<.14||high<.08||sideways>Math.abs(net)*1.5||where<.2||where>.8||Math.abs(a[1]-b[1])>high*1.1)return null;
  const ends=net>0?[line[0],line.at(-1)]:[line.at(-1),line[0]], crown=Math.min(...line.map(p=>p[1])), base=line[0][1];
  return points.map(([x,y])=>{
    const t=(x-a[0])/net, lean=a[1]+(b[1]-a[1])*t; // level the two feet first
    return [ends[0][0]+(ends[1][0]-ends[0][0])*t, base-(lean-y)/high*(base-crown)].map(v=>Math.round(Math.max(.105,Math.min(.895,v))*1000)/1000);
  });
}
