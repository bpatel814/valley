// One spoonful for her gingerbread friend. The painted eyes and smile on
// the head move with the child's outline, so find their positions once.
const faces = new WeakMap();
const clamp = x => Math.max(0,Math.min(1,x));
function ease(t,a,b) {
  const x=clamp((t-a)/(b-a));
  return x*x*(3-2*x);
}
function faceOn(art) {
  if(faces.has(art)) return faces.get(art);
  const f={x:.47,y:.27,eyes:[],gap:.19};
  faces.set(art,f);
  try {
    const side=352, c=document.createElement('canvas');
    c.width=side;c.height=side;
    const g=c.getContext('2d',{willReadFrequently:true});
    g.drawImage(art,0,0,side,side);
    const pixels=g.getImageData(0,0,side,side).data;
    // Project her actual icing and the three buttons over a round surface.
    // Reuse a small texture for the whole breath rather than sampling the
    // stage every frame. Keep the brown contour on her limbs.
    const patch=document.createElement('canvas'),n=264;
    patch.width=patch.height=n;
    const surface=patch.getContext('2d'),out=surface.createImageData(n,n);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=2*(x+.5)/n-1,v=2*(y+.5)/n-1;
      if(u*u+v*v>1)continue;
      const sx=Math.round((.51+u*(.199-.056*u*u))*side);
      const sy=Math.round((.587+.191*v)*side);
      const k=(sy*side+sx)*4,j=(y*n+x)*4;
      const rim=pixels[k+3]<232 || (pixels[k]<148&&pixels[k+1]<104&&
        pixels[k+2]<95&&(Math.abs(u)>.34||v>.83));
      const edge=ease(Math.abs(u),.66,.99);
      out.data[j]=rim?228:pixels[k];
      out.data[j+1]=rim?148:pixels[k+1];
      out.data[j+2]=rim?69:pixels[k+2];
      out.data[j+3]=255-65*edge;
    }
    surface.putImageData(out,0,0);
    f.patch=patch;
    const bits=new Uint8Array(side*side);
    for(let y=22;y<146;y++)for(let x=62;x<290;x++) {
      const i=y*side+x,k=4*i;
      if(pixels[k+3]>208 && pixels[k]<128 && pixels[k+1]<63 && pixels[k+2]<53)bits[i]=1;
    }
    const shapes=[];
    for(let i=0;i<bits.length;i++) {
      if(!bits[i])continue;
      const queue=[i];bits[i]=0;
      let l=side,r=0,u=side,d=0;
      for(let j=0;j<queue.length;j++) {
        const p=queue[j],x=p%side,y=Math.floor(p/side);
        l=Math.min(x,l);r=Math.max(x,r);u=Math.min(y,u);d=Math.max(y,d);
        for(const n of [p-1,p+1,p-side,p+side])if(bits[n]){bits[n]=0;queue.push(n);}
      }
      if(queue.length>=44)shapes.push({x:(l+r+1)/2/side,y:(u+d+1)/2/side,w:(r-l+1)/side,h:(d-u+1)/side});
    }
    const mouth=shapes.find(m=>m.w>.052 && m.w<.24 && m.w>m.h*1.35 && m.y>.18 && Math.abs(m.x-.48)<.19);
    if(mouth){
      f.x=mouth.x; f.y=mouth.y;
      const eyes=shapes.filter(m=>m.y<mouth.y-.02 && m.y>mouth.y-.16 && m.h>.029 && m.h<.13 && m.w<.12 && m.h>=m.w*.67);
      if(eyes.length===2) {
        f.eyes=eyes;f.gap=Math.abs(eyes[1].x-eyes[0].x);
      }
    }
  }catch { /* An older picture may have only her marks. Its own ink still plays. */ }
  return f;
}

// Round out her own buttoned tummy. The cookie's centre projects toward
// the viewer and the icing follows it over the curve. Keep the fingers,
// feet and head on the original plane. No replacement cookie.
function tummy(ctx,art,w,h,amount){
  if(amount<=0)return;
  ctx.save();
  ctx.globalAlpha=ease(amount,0,.28);
  const rx=w*(.156+.138*amount),ry=h*(.181+.039*amount);
  ctx.translate(w*(.015+.04*amount),h*(-.403+.014*amount));
  ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);
  ctx.fillStyle='#eda854';ctx.fill();
  ctx.strokeStyle='#6a4132';ctx.lineWidth=1.55;ctx.stroke();ctx.clip();
  const texture=faceOn(art).patch;
  if(texture)ctx.drawImage(texture,-rx,-ry,2*rx,2*ry);
  ctx.scale(rx,ry);
  const shade=ctx.createRadialGradient(-.38,-.49,.11,-.1,-.12,1.12);
  shade.addColorStop(0,'rgba(255,238,181,.31)');
  shade.addColorStop(.32,'rgba(255,223,122,.04)');
  shade.addColorStop(.58,'rgba(174,89,20,.03)');
  shade.addColorStop(.91,'rgba(151,54,10,.31)');
  shade.addColorStop(1,'rgba(128,48,9,.52)');
  ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);
  ctx.restore();
}


const rad = a => a*Math.PI/180;
function ground(ctx,x,y,width,height) {
  ctx.save();
  ctx.translate(x,y);ctx.scale(width,height);
  const shade=ctx.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'rgba(100,50,27,.235)');
  shade.addColorStop(.55,'rgba(107,62,35,.139)');
  shade.addColorStop(1,'rgba(116,65,39,0)');
  ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
function pose(t,keys) {
  for(let i=1;i<keys.length;i++)if(t<keys[i][0]) {
    const a=keys[i-1],b=keys[i],u=ease(t,a[0],b[0]);
    return a.slice(1).map((n,j)=>n+(b[j+1]-n)*u);
  }
  return keys.at(-1).slice(1);
}

function mama({t,ctx,body}){
  // Each exposure uses the same pair of planted knees. x is the centre
  // of the crop, not the centre of the pose. Match the eyes and the bowl.
  const p=t<1480?1:t<1770?2:t<2050?19:t<2570?3:t<3400?4:t<3920?5:
    t<4250?20:t<4640?6:t<5640?21:t<7770?7:t<7960?8:t<8110?22:
    t<8560?9:t<8770?23:t<9310?10:t<9640?11:t<11180?12:11;
  const [x,h,a]=pose(t,[
    [0,33,73,2],[1150,25,75,0],[1410,25,74.5,-1],[1640,25,75,0],
    [1810,24,76,0],[2040,22,76,-1],[2300,20,76,-1],[2550,19,76,-1],
    [2810,14,76,0],[3240,11,76,-1],[3400,11,76,-1],[3700,14,76,0],
    [3910,17,76,0],[3970,22,76,0],[4300,25,75,0],[4830,25,75,0],
    [5180,24,75,0],[5550,22,74,-1],[5930,19,72,-2],[6690,12,70,-3],
    [7200,11,70,-3],[7720,11,70,-3],[7850,10,68,0],
    [7959,10,69,0],[7960,16,69,0],[8109,17,69,1],[8110,21,69,0],
    [8340,21.5,69.5,1],[8560,20,69,0],[8769,20,69,0],[8770,18,69,0],
    [8990,18,69.5,0],[9320,17,69,0],[9600,17,68,-1],[9640,19,68,-1],
    [9900,20,69.5,1],[10300,20,69,0],[10800,20,69.5,1],
    [11179,20,69,0],[11180,17,69,0],[11700,17,69.3,-1],
    [12800,17,68.8,-1],[13500,17,69,-1]]);
  ctx.save();
  ctx.globalAlpha=ease(t,670,1220);
  const seat=p<4?22:p<=5?x+.1*h:p<=6?22:p===7?x:p===8?x-2:
    p<=12?4:p<=21?22:p===22?5:4;
  ground(ctx,seat,91.6,h*.36,3.85);
  const laugh=ease(t,9620,9770)*(1-ease(t,10300,11120));
  // The chuckle lifts her shoulders, while her feet stay down.
  const height=h+laugh*(.73*Math.sin((t-9670)/67)+.4*Math.sin((t-9710)/43));
  ctx.translate(x,92.5);ctx.rotate(rad(a));
  if(p===4||p===5){
    // The filled and empty spoon poses share a sleeve seam.
    // Move the extended forearm from that seam, with the hand and spoon attached.
    const turn=pose(t,[[2570,-8],[2800,-3],[3120,1],[3390,0],[3580,0],[3760,-4],[3920,-16]])[0];
    const seam=-.089*height,bend=-.485*height;
    const cutout=()=>{
      ctx.beginPath();
      ctx.moveTo(-height*.5,-height*.625);
      ctx.lineTo(-height*.197,-height*.625);
      ctx.lineTo(-height*.15,-height*.545);
      ctx.lineTo(seam,-height*.532);
      ctx.lineTo(seam,-height*.397);
      ctx.lineTo(-height*.5,-height*.397);
      ctx.closePath();
    };
    ctx.save();
    cutout();ctx.rect(-100,-100,200,200);ctx.clip('evenodd');
    body(p,0,0,height);ctx.restore();
    ctx.save();
    ctx.beginPath();ctx.rect(seam-height*.035,-height*.532,height*.05,height*.122);ctx.clip();
    body(p,0,0,height);ctx.restore();
    ctx.save();ctx.translate(seam,bend);ctx.rotate(rad(turn));ctx.translate(-seam,-bend);
    cutout();ctx.clip();
    body(p,0,0,height);ctx.restore();
  }else body(p,0,0,height);
  ctx.restore();
}

function squeezeEyes(ctx,art,body,f,w,h) {
  for(const eye of f.eyes) {
    const ex=(eye.x-.5)*w,ey=(eye.y-1)*h;
    const ew=(eye.w+.016)*w,eh=(eye.h+.016)*h;
    // Close the painted eyes with the cookie's own baked colour.
    ctx.save();
    ctx.beginPath();ctx.ellipse(ex,ey,ew*.61,eh*.62,0,0,Math.PI*2);ctx.clip();
    ctx.drawImage(art,(f.x-.024)*art.width,(eye.y-.022)*art.height,
      .044*art.width,.043*art.height,ex-ew,ey-eh,ew*2,eh*2);
    ctx.restore();
    body(15,ex,ey+.23*eh,.49*eh);
  }
}

function cookie({t,ctx,art,ink,body}){
  const f=faceOn(art);
  const [x,y,s,a]=pose(t,[
    [0,0,87,74,0],[210,0,87,74,0],[1230,-29,92,57,0],
    [1780,-29,92,57,0],[2170,-29,92,57,4],[2620,-29,92,57,4],
    [3150,-28,92,57,10],[3380,-28,92,57,10],[3700,-29,92,57,3],
    [4000,-29,92,57,0],[4390,-29,92,57,-4],[4650,-29,92,57,-5],
    [4970,-29,92,57,0],[5470,-29,92,57,0],[6360,-33,92,55,0],
    [6900,-34,92,54,-2],[7260,-34,92,54,-1],[7490,-34,92,55,7],
    [7750,-33,92,55,6],[8220,-33,92,55,0],[8580,-33,92,55,-2],
    [9160,-33,92,55,0],[9750,-33,92,55,4],[10700,-33,92,55,2],
    [11500,-33,92,55,3],[13000,-33,92,55,2]]);
  const chuckle=ease(t,9800,10140)*(1-ease(t,10400,11160));
  const angle=rad(a+chuckle*1.1*Math.sin((t-9660)/107));
  const w=s*Math.min(1,art.width/art.height),h=s*Math.min(1,art.height/art.width);
  const mx=(f.x-.5)*w,my=(f.y-1)*h;
  const mouthX=x+mx*Math.cos(angle)-my*Math.sin(angle);
  const mouthY=y+mx*Math.sin(angle)+my*Math.cos(angle);
  const feet=ease(t,350,1200);
  for(const sign of [-1,1]){
    const offset=sign*w*.197;
    ground(ctx,x+offset,y+offset*Math.sin(angle)-.75,11*feet+.01,2.9);
  }
  ctx.save();
  ctx.translate(x,y);ctx.rotate(angle);
  ink(0,0,s,0,.5,1);
  const swell=pose(t,[[0,0],[4720,0],[5190,.68],[5860,.92],[6350,1],
    [6810,1],[7260,.85],[7690,.24],[8060,0]])[0];
  tummy(ctx,art,w,h,swell);
  const closed=(t>=3650&&t<4820)||(t>=7060&&t<7960)||(t>=9860&&t<11160);
  if(closed)squeezeEyes(ctx,art,body,f,w,h);
  const span=w*Math.max(.164,Math.min(.224,f.gap));
  if(t>=2130&&t<3400) {
    const opening=ease(t,2130,2530);
    ctx.save();ctx.globalAlpha=ease(t,2130,2330);
    body(13,mx,my+span*(.36+.11*opening),span*(.54+.20*opening));
    ctx.restore();
  }else if((t>=3400&&t<4890)||(t>=6670&&t<7320)){
    const heft=pose(t,[[3400,.63],[3610,1.14],[3880,.93],[4050,1.04],[4560,1.04],
      [4890,.35],[6670,.3],[6970,.96],[7250,1.14]])[0];
    ctx.save();ctx.globalAlpha=ease(t,3400,3510)*(1-ease(t,4690,4890))+ease(t,6670,6850);
    body(14,mx,my+span*.55*heft,span*heft);ctx.restore();
  }else if(t>=7320&&t<8540) {
    const open=pose(t,[[7320,.89],[7500,1.38],[7790,1.31],[8190,1.19],[8540,.81]])[0]*span;
    ctx.save();ctx.globalAlpha=1-ease(t,8360,8540);
    body(24,mx,my+open*.64,open);
    ctx.restore();
  }else if(t>=9490){
    const joy=pose(t,[[9490,.45],[9880,.91],[10760,.88],[11500,.74],[13500,.73]])[0]*span;
    ctx.save();ctx.globalAlpha=ease(t,9490,9660);
    body(13,mx,my+joy*.63,joy);ctx.restore();
  }
  ctx.restore();
  return [mouthX,mouthY+span*.11];
}


// The narrow end stays in Gingerbread's O until the cloud reaches Mama.
// Its leading curl presses against her cheek, then unravels to the side.
function gust({t,body,ctx,images},mx,my) {
  if(t<7320||t>8390)return;
  const [left,right,angle]=pose(t,[
    [7320,0,.7,-3],[7470,1,8,-4],[7570,1.3,15,-6],
    [7770,2,21.5,-7],[7930,2.3,25,-8],[8070,3,27,-10],
    [8210,5,29,-12],[8390,12,31,-17]]);
  const w=right-left;
  const puff=(p,alpha,anchor)=>{
    if(alpha<=0)return;
    const height=w*images[p-1].height/images[p-1].width;
    ctx.save();ctx.globalAlpha=alpha;ctx.translate(mx+left,my);ctx.rotate(rad(angle));
    body(p,w/2,height*(1-anchor),height);
    ctx.restore();
  };
  const curl=ease(t,7460,7600),dissolve=ease(t,8110,8280);
  puff(16,1-curl,.54);
  puff(17,curl*(1-dissolve),.65);
  puff(18,dissolve*(1-ease(t,8210,8390)),.77);
}

export const scene={
  duration:13500,
  paint(frame){
    const mouth=cookie(frame);
    mama(frame);
    gust(frame,...mouth);
  }
};
