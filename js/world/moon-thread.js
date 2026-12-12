// A bridge is grown in her writing direction or joined from the other end.
// There is no template, path score, clock, or reset on missing the bank.
export const start=[.134,.774], door=[.805,.482];
export const treasures={star:[.403,.41],lotus:[.585,.817]};
export const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const tip=runs=>runs.at(-1)?.at(-1)||start;
const mix=(a,b,t)=>a.map((v,j)=>v+(b[j]-v)*t);

export function buildThread(runs,raw) {
  if(raw.length<2)return null;
  const origin=tip(runs);
  const points=gap(raw.at(-1),origin)<gap(raw[0],origin)&&gap(raw[0],origin)>.163 ? [...raw].reverse():raw;
  if(gap(points[0],origin)>.199)return null;
  // Starting on Bear's nose counts as starting at his feet. Keep the shape
  // of a finger stroke, easing the initial offset away over its first inch.
  const run=[origin];
  let travel=0;
  for(let j=1;j<points.length;j++){
    travel+=gap(points[j-1],points[j]);
    // A very long tangle becomes a first piece, so Bear never spends a
    // minute running in circles while she's waiting for the door.
    if(travel>2.8)break;
    if(travel<.012)continue;
    const q=points[j].map((v,i)=>v+(origin[i]-points[0][i])*Math.max(0,1-travel/.14));
    const p=[Math.min(.958,Math.max(.052,q[0])),Math.min(.921,Math.max(.299,q[1]))].map(n=>Math.round(n*1000)/1000);
    if(gap(p,run.at(-1))<.006)continue;
    run.push(p);
    if(gap(p,door)<.123||(p[0]>.768&&p[1]<.51)){
      run.push(door);
      break;
    }
  }
  if(travel<.035 || run.length<2 || gap(origin,run.at(-1))<.028&&travel<.14)return null;
  return slim(run);
}
function slim(run){
  if(run.length<221)return run;
  return Array.from({length:221},(_,i)=>run[Math.round((run.length-1)*i/220)]);
}
export function keepRun(runs,run){
  const copy=[...runs,run];
  // Bound a very long outing without ever stranding the tip.
  if(copy.length>30)copy.splice(0,2,slim([...copy[0],...copy[1].slice(1)]));
  return copy;
}
export function measurePath(runs,w,h) {
  const pts=[start],lengths=[0];
  const found=[];
  let total=0;
  for(const run of runs)for(const p of run){
    const a=pts.at(-1),dx=(p[0]-a[0])*w,dy=(p[1]-a[1])*h;
    const d=Math.hypot(dx,dy);
    if(d<.001)continue;
    for(const [id,pos] of Object.entries(treasures)){
      if(found.some(item=>item.id===id))continue;
      const k=Math.max(0,Math.min(1,((pos[0]-a[0])*w*dx+(pos[1]-a[1])*h*dy)/(d*d)));
      if(gap(mix(a,p,k),pos)<.098)found.push({id,at:total+k*d});
    }
    total+=d;lengths.push(total);pts.push(p);
  }
  const at=t=>{
    if(t<=0)return start;if(t>=total)return pts.at(-1);
    let l=0,r=lengths.length-1;
    while(l+1<r){const j=(l+r)>>1;if(lengths[j]<t)l=j;else r=j;}
    return mix(pts[l],pts[r],(t-lengths[l])/(lengths[r]-lengths[l]));
  };
  return {pts,total,at,found,home:gap(pts.at(-1),door)<.01};
}

