// "I'm a pinecone!" Her own cone nods, and Rayna copies it.
const step=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)));
const ease=(t,a,b)=>{const v=step(t,a,b);return v*v*(3-2*v)};
const mix=(t, ...keys)=>{
  let start=keys[0];
  for (const next of keys.slice(1)){
    if(t<next[0])return start[1]+(next[1]-start[1])*ease(t,start[0],next[0]);
    start=next;
  }
  return start[1];
};
function shadow(ctx,x,w,y,opacity){
 ctx.save();ctx.translate(x,y);ctx.scale(w,3.7);
 const g=ctx.createRadialGradient(0,0,.14,0,0,1);
 g.addColorStop(0,'rgba(85,45,63,'+opacity+')');g.addColorStop(1,'transparent');
 ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
export const scene={
 duration:9400,
 paint({t,ctx,body,ink}){
   const m=(...a)=>mix(t,...a);
   const left=-31, x=14;
   // The first nod gives her the idea. Nothing else moves at the same time.
   const nod=m([0,0],[490,0],[820,12],[1100,-5],[1440,0],[6510,0],[6750,9],[7040,0]);
   shadow(ctx,left,17,91,.25);
   body(12,left-12,94,16,-22);
   ink(left,92,36,nod,.5,1);
   const breath=Math.sin(t*.004);
   const hop=m([0,0],[2660,0],[2980,4.2],[3330,0]);
   shadow(ctx,x,m([0,23],[2750,22],[3040,18],[3590,30],[4100,32]),92,.26-.023*hop);
   if(t<4070){
    const [pose,h,offset]=t<980?[1,76,0]:t<1860?[2,76,-2]:t<2810?[3,75,0]:t<3190?[4,74,0]:t<3510?[5,56,0]:[6,49,0];
    const angle=m([0,0],[640,-4],[980,0],[1380,-3],[1850,0],[2140,3],[2400,0],[2670,-4],[2980,0],[3300,0]);
    const sink=m([0,0],[2550,0],[2760,3],[2910,0],[3010,0],[3185,9],[3340,0]);
    body(pose,x+offset,93-hop,h+breath*.48-sink,angle);
   }
   // The overlapping rows fold upward, as if buttoning her own little coat.
   if(t>=3370){
    const lean=m([0,0],[4200,0],[4660,-7],[4970,7],[5220,0],[5600,0],[5810,5],[6090,-4],[6380,1],[6700,0],[7160,-4],[7520,3],[8020,-1],[8530,0]);
    const lift=m([0,0],[4600,0],[4910,3.4],[5180,0],[5610,0],[5930,8],[6240,2],[6410,5],[6610,4],[7140,4],[7300,5.5],[7490,4],[7690,5],[7900,4]);
    const kick=m([0,0],[4250,0],[4650,1],[5050,1],[5370,.55],[5800,1]);
    // Two independent boot pivots; a toe sticks out before she gives herself away.
    if(kick>0){
      const toe=m([0,0],[4320,0],[4630,1],[4950,0]);
      const second=m([0,0],[4780,0],[5030,1],[5460,.6],[5760,1]);
      const leftFoot=x-10-5*kick-6*toe;
      shadow(ctx,leftFoot,11,94,.26*kick);
      shadow(ctx,x+16,10,94,.25*second);
      body(11,leftFoot,90+3*kick-3*toe,17,-kick*14+lean+toe*31);
      if(second>0)body(11,x+10+6*second,89+4*second,17,second*12+lean,true);
    }
    ctx.save();ctx.translate(x,93-lift);ctx.rotate(lean*Math.PI/180);
    const size=65+m([0,0],[4050,0],[4260,-1.8],[4480,0],[5490,0],[5730,-2],[5990,1],[6280,0])+breath*.37;
    const face=t>=5870;
    const laugh=(t>=6480&&t<7030)||(t>=7240&&t<7810);
    if(t<4210){
     // Open a scalloped edge along the top of each new layer.
     const h=70*ease(t,3370,4160);
     ctx.save();ctx.beginPath();ctx.moveTo(-40,4);ctx.lineTo(-40,-h+6);
     for(let i=-40;i<40;i+=20)ctx.quadraticCurveTo(i+10,-h-6,i+20,-h+6);
     ctx.lineTo(40,4);ctx.closePath();ctx.clip();body(7,0,0,size);ctx.restore();
     if(t<4040) for(const side of [-1,1]){
       const z=ease(t,3370,3560)*(1-ease(t,3760,4040));
       body(10,side*(23-7*z),-h+12,21*z,side*22);
     }
    }else{
     body(face?(laugh?9:8):7,0,0,size);
     if(t>=5670&&t<6200){
       // Two scales part to reveal the face, then tuck behind her cheeks.
       const f=ease(t,5670,5860)*(1-ease(t,5890,6200));
       for(const side of [-1,1])body(10,side*(18-10*f),-26,24*f,side*(48-31*f));
     }
    }
    ctx.restore();
   }
 }
};
