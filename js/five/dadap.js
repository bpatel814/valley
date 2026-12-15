// Pinch the loop, open the pair, try both earlobes. Every stocking below
// is the one she painted. The second copy faces its toe the other way.
const grip = [
  null, null, [-102,152,-102,152], [-107,154,107,154], [-82,128,91,147],
  [-91,139,92,139], [-94,145,94,145], [-85,138,85,138], [-84,146,84,146],
  [-83,165,83,165], [-90,193,96,193], [-94,196,105,196], [-91,199,91,193],
  [-90,197,90,182], [-97,174,91,201], [-87,208,108,179], [-98,195,95,209],
  [-99,233,-99,233], [-3,193,-3,193], [-35,184,35,184], [-95,120,92,132],
];

// Keep the soles planted through the inhale and the hips planted in the laugh.
// The two rises ease to a stop, so the gap under his shoes can register.
const blocking = [
  [0,14,96,71],[740,14,96,71.6],[1450,12,96,69.4],
  [1630,10,96,71],[1990,8,96,73],[2230,5,96,71],
  [2500,1,96,75],[2850,0,96,77],[3190,0,96,77.5],[3440,0,96,78],
  [3770,0,96,77],[4060,0,96,76],[4290,0,96,74.5],[4730,0,96,75],
  [5070,0,96,74],[5550,0,96,68.5],[5770,0,96,69],[5930,0,96,74],
  [6210,0,87.8,75.5],[6420,0,86.5,75.5],[6760,0,88,75.5],[6890,0,88.4,75.5],
  [7280,0,80.5,75],[7520,0,79,74.5],[8090,0,79.8,74.5],[8500,0,80,74.5],
  [8830,0,78,75],[9070,0,79,73],[9220,0,78,68],[9400,0,84,66],[9590,0,93,65],
  [9660,0,96,63],[9740,0,96,60.5],[9900,0,96,65],[10120,0,96,64.3],
  [10380,0,96,65.2],[10450,0,96,64.8],[10640,0,96,68.1],[10790,0,96,66.5],
  [10860,0,96,67.6],[10950,0,96,66.3],[11060,0,96,67.4],[11290,0,96,65.1],
  [11640,0,96,65.8],[12000,0,96,65.2],[12700,0,96,66.2],
  [13460,0,96,65.4],[14150,0,96,66.0],[14400,0,96,66],
];

// Angles are measured from gravity. A small offset between his ears keeps
// the toes from reversing at precisely the same time.
const swings = [
  [0,0],[1150,0],[1560,-4],[1910,9],[2260,3],[2480,0],[2770,7],[3020,18],
  [3270,10],[3540,18],[3980,13],[4320,21],[4720,17],[5090,19],
  [5650,73],[6070,16],[6310,23],[6760,69],[7180,19],[7490,42],
  [7950,49],[8390,45],[8750,41],[9180,51],[9570,68],[9690,71],[10060,15],
  [10300,24],[10550,18],[10710,22],[10920,19],[11200,23],[11680,17],
  [12200,20],[13000,18],[13800,19],[14400,18.5],
];
const poses = [
  [0,1],[1610,2],[2150,17],[2430,18],[2620,19],[2830,3],[3250,20],[3470,4],
  [4130,5],[5250,6],[5900,7],[7130,8],[8730,9],[9190,10],
  [9660,11],[9860,12],[10250,13],[10540,14],[11140,15],[11960,16],
];

// Monotone cubic interpolation. Turnarounds have zero velocity, while
// intermediate keys carry motion through rather than stopping each time.
function sample(t, keys) {
  let i=0;
  while(i+1<keys.length && t>=keys[i+1][0]) i++;
  const a=keys[i], b=keys[i+1];
  if (!b || t<=a[0]) return a.slice(1);
  const dt=b[0]-a[0], u=(t-a[0])/dt;
  function tangent(j,k) {
    if(j===0 || j===keys.length-1)return 0;
    const p=keys[j-1], q=keys[j], r=keys[j+1];
    const l=(q[k]-p[k])/(q[0]-p[0]), v=(r[k]-q[k])/(r[0]-q[0]);
    return l*v<=0 ? 0 : 2*l*v/(l+v);
  }
  return a.slice(1).map((v,j)=>v+(b[j+1]-v)*u*u*(3-2*u)
    +dt*u*(1-u)*((1-u)*tangent(i,j+1)-u*tangent(i+1,j+1)));
}

function floor(ctx,x,w,h,alpha) {
  ctx.save();
  ctx.translate(x,95.5);ctx.scale(w,h);
  const shade=ctx.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'rgba(81,51,64,'+alpha+')');
  shade.addColorStop(.53,'rgba(96,63,81,'+alpha*.59+')');
  shade.addColorStop(1,'rgba(108,75,91,0)');
  ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);
  ctx.restore();
}

// Locate the hanging loop even on an undecorated or off-centre tracing.
// Read only the upper band once. Its registration point moves, never its ink.
const loops=new WeakMap();
function hanger(art) {
  if(!art?.width || typeof document==='undefined')return [.62,.094];
  if(loops.has(art))return loops.get(art);
  let x=.62;
  try{
    const can=document.createElement('canvas');
    can.width=88; can.height=16;
    const c=can.getContext('2d');
    c.drawImage(art,0,0,88,100);
    const pix=c.getImageData(0,0,88,16).data;
    let mass=0,sum=0;
    for(let j=0;j<pix.length;j+=4) {
      const a=pix[j+3];
      mass+=a;sum+=a*((j/4)%88+.5);
    }
    if(mass>0)x=Math.max(.45,Math.min(.8,sum/mass/88));
  }catch{}
  const result=[x,.094];
  loops.set(art,result);
  return result;
}

// During the handover the loop follows the hand from one drawn pinch to the next.
// Limit the play in the fabric to the width of his fingertips. Once worn it is registered to each painted lobe on every frame.
function contact(t,i,side,x,y,h) {
  const k=side===1 ? 2 : 0;
  const at=p=>[x+h*grip[p][k]/480, y-h+h*grip[p][k+1]/480];
  const marker=t<1610?2:poses[i][1];
  let a=at(marker);
  if(t<1880) {
    const u=Math.max(0,Math.min(1,(t-1370)/490));
    const ease=u*u*(3-2*u);
    return [-26+(a[0]+26)*ease,32+(a[1]-32)*ease];
  }
  if(t<4000) {
    const j=(poses[i+1]&&poses[i+1][0]-t<88)?i+1:i;
    const delta=t-poses[j][0];
    if(Math.abs(delta)<88) {
      const from=at(poses[j-1][1]), to=at(poses[j][1]);
      const u=.5+.5*Math.sin(delta*Math.PI/176);
      const slack=1.15/Math.max(1,Math.hypot(to[0]-from[0],to[1]-from[1]));
      const pull=delta<0?Math.min(slack,u):Math.max(1-slack,u);
      a=from.map((v,k)=>v+(to[k]-v)*pull);
    }
  }
  return a;
}

export const scene={
  duration:14400,
  paint({t,ctx,body,ink,art}) {
    let i=0;
    while(i+1<poses.length && t>=poses[i+1][0])i++;
    const p=poses[i][1];
    const [x,y,h]=sample(t,blocking);
    const [width,opacity]=sample(t,[[0,24,.23],[5660,25,.23],[6300,21,.16],
      [7490,18,.1],[8600,18,.1],[9350,23,.17],[9660,37,.27],[10030,34,.24]]);
    floor(ctx,x+(t<2400?h*.055:0),width,3.6,opacity);
    if(p!==1)body(p,x,y,h);
    const [ax,ay]=hanger(art);
    const [size]=sample(t,[[0,49],[1130,49],[1900,39],[2450,36],[3040,35],[14400,35]]);
    for (const side of [1,-1]) {
      if(side===1 && t<2430)continue;
      const [cx,cy]=contact(t,i,side,x,y,h);
      const [swing]=sample(t-(side===1?54:0),swings);
      ctx.save();
      if(side===1&&t<2600)ctx.globalAlpha*=(t-2430)/170;
      ink(cx,cy,size,-side*swing,ax,ay,side===1);
      ctx.restore();
    }
    if(p===1)body(p,x,y,h);
    if(t>=1800 && t<4130) {
      // The thumb and index finger close in front of the little loop.
      ctx.save();
      ctx.beginPath();
      for(const side of [-1,1]){
        const k=side===1?2:0;
        const fx=x+h*grip[p][k]/480, fy=y-h+h*grip[p][k+1]/480;
        ctx.moveTo(fx+2.4,fy);
        ctx.ellipse(fx,fy,2.4,1.6,0,0,Math.PI*2);
      }
      ctx.clip();
      body(p,x,y,h);
      ctx.restore();
    }
  }
};
