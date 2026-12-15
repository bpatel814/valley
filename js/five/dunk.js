// Her cookie has the same painted milk moustache as Santa at the end.
// All positions are stage coordinates. Time is in ms, including the pauses.
const rad = deg => deg * Math.PI / 180;
const rise = (time,from,to) => {
  const u=Math.max(0,Math.min(1,(time-from)/(to-from)));
  return u*u*(3-2*u);
};
const beat = (t,hit,width) => Math.exp(-(((t-hit)/width)**2));
const cupX = 1, cupH = 36, floor = 96;
const milk = floor-cupH*.814; // just inside the near edge of the oval
function poseAt(t) {
  if(t<1130) return 1;
  if(t<2150) return 2;
  if(t<4320) return 3;
  if(t<5410) return 5;
  if(t<6830) return 6;
  if(t<7330) return 4;
  if(t<8080) return 7;
  if(t<8950) return 8;
  if(t<10280) return 9;
  if(t<11050) return 10;
  return t<11850?11:12;
}

// Draw the submerged part behind the opaque front of the milk, not behind
// the back lip. The occluding edge follows the milk's shallow ellipse.
function aboveMilk(ctx) {
  ctx.beginPath();
  ctx.moveTo(-64,-4);ctx.lineTo(64,-4);ctx.lineTo(64,104);
  ctx.lineTo(cupX+20,104);ctx.lineTo(cupX+20,milk-1.1);
  ctx.quadraticCurveTo(cupX,milk+1.1,cupX-20,milk-1.1);
  ctx.lineTo(cupX-20,104);ctx.lineTo(-64,104);ctx.closePath();ctx.clip();
}

function santaAt(t,track) {
  // x, y of centre, height, unwrapped rotation. Meet the hand at full size.
  const [x,y,h,a]=track(
    [0,-37,66,59,0],[600,-37,66,59,0],[920,-34,65,59,-2],
    [1140,-30,65,60,0],[1460,-30,64,62,0],[1660,-29,64,62,0],
    [1900,-29,64,62,0],[2240,-29,64.4,61.2,0],[2740,-28,65.3,59.4,0],
    [3010,-28,65.7,58.6,0],[3350,-28,65.7,58.6,0],[3950,-29,64,62,0],
    [4250,-29,64,62,0],[4480,-31,64,62,-4],[4760,-32,64.5,61,-2],
    [5180,-32,65,60,-2],[5400,-32,65,60,-2],[5550,-32,65.5,59,0],
    [5900,-32,65.3,59.4,0],[6120,-31,65.3,59.4,0],
    [6320,-30.5,66.2,57.6,-2],[6510,-31.7,65.8,58,-6],
    [6680,-31,62,57,-17],[6830,-29,57,52,-34],
    [7010,-27,49,49,-60],[7190,-25,41,48,-92],[7330,-22,36,49,-117],
    [7510,-16,33,50,-146],[7680,-9,32.5,50,-169],
    [7880,-5,33,50,-184],[8020,-4.5,33.5,50,-182],
    [8160,-4,34,54,-178],[8340,-4,34,54,-180],
    [8530,-4,34,54,-180],[8650,-4,35,54,-180],
    [8800,-4,39.8,54,-180],[8940,-4,47,54,-180],
    [9060,-4,49.3,54,-180],[9260,-4,49.3,54,-180],
    [9390,-4,47.3,54,-180],[9620,-4,38,54,-180],
    [9760,-5,34,54,-182],[9900,-6,33,53,-173],
    [10080,-15,33,52,-151],[10280,-23,37,51,-117],
    [10460,-27,44,49,-84],[10660,-29,53,48,-49],
    [10880,-31.5,62,47,-22],[11050,-33,68,51,-5],
    [11140,-33,71,50,0],[11280,-33,69.5,53,0],
    [11490,-33,70,52,0],[11840,-33,70,52,0],
    [12030,-33,69.4,53.2,-1],[13400,-33,69.4,53.2,0]);
  const p=poseAt(t);
  const rotation=a+(p>=7&&p<=9?180:0);
  return {x,y,h,r:rad(rotation),p};
}

// Positions on the painted boot in the six changing exposures. The cookie
// carries his ankle on the way in AND the way out.
function boot({x,y,h,r,p}) {
  const [u,v]=({
    6:[.258,.215],4:[.296,.31],7:[-.22,-.364],
    8:[-.202,-.366],9:[-.192,-.362],10:[.358,.182],11:[.26,.335],
  })[p]||[.2,.3];
  return [x+h*(u*Math.cos(r)-v*Math.sin(r)),y+h*(u*Math.sin(r)+v*Math.cos(r))];
}

// Isolate his far arm along the painted edge of his beard. Rotate the sleeve
// at the shoulder, then put his mitten in front of her ink at the same pivot.
function reaching({ctx,images},s,angle) {
  const scale=s.h/424;
  ctx.save();
  ctx.translate(s.x,s.y);
  ctx.scale(scale,scale);ctx.translate(-205,-212);
  const seam=()=>{
    ctx.moveTo(278,184);
    ctx.bezierCurveTo(296,199,282,239,248,252);
    ctx.lineTo(410,267);ctx.lineTo(410,167);ctx.lineTo(278,184);
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(253,222);
  ctx.rotate(rad(angle));
  ctx.translate(-253,-222);
  ctx.beginPath();seam();ctx.clip();
  ctx.drawImage(images[2],0,0,410,424);
  ctx.restore();
  ctx.beginPath();ctx.rect(0,0,410,424);seam();ctx.clip('evenodd');
  ctx.drawImage(images[2],0,0,410,424);
  ctx.restore();
  return [s.x+scale*(48+113*Math.cos(rad(angle))),s.y+scale*(10+113*Math.sin(rad(angle)))];
}

// Two chocolate arms. Separate elbow and wrist pivots keep the cuffs and
// hand size constant as he takes Santa's weight.
function arm({ctx},x,y,wx,wy,bow,up=0) {
  // The elbow rises as the boot comes overhead. Keep the forearm above
  // Santa's other shoe so the silhouette reads in the pause before the dip.
  const mx=(x+wx)*.5,my=(y+wy)*.5;
  const ex=mx+(16-mx)*up,ey=(my+bow)*(1-up)+(wy-7.1)*up;
  const cpX=2*ex-mx,cpY=2*ey-my;
  ctx.save();
  ctx.lineCap='round';
  for(const [width,offset,colour] of [[4.2,0,'#401f18'],[3.1,0,'#683d2b'],[1.5,-.48,'#86543a'],[.56,-.87,'#a97655']]) {
    ctx.beginPath();
    ctx.moveTo(x,y+offset);
    ctx.quadraticCurveTo(cpX,cpY+offset,wx,wy+offset);
    ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.stroke();
  }
  ctx.restore();
}

function glove({ctx,body},x,y,r,h,open=false){
  ctx.save();ctx.translate(x,y);ctx.rotate(r);
  body(open?19:20,0,h*.5,h);
  ctx.restore();
}

function milkEffects({body,track,t,ctx}) {
  // Small ring and droplets first. The returning hat makes the same ring
  // but sends a sheet of milk to either side of his face.
  const splash=(at,peak,until,high,side)=>{
    if(t<at||t>=until)return;
    const u=rise(t,at,peak)*(1-rise(t,peak,until));
    const h=high*u;
    if(side) {
      const d=12+4*rise(t,at,until);
      body(15,cupX-4+d,milk+2,h);
      body(15,cupX-4-d,milk+2,h*.86,0,true);
    } else body(14,at>8000?cupX-4:cupX,milk+2,h);
  };
  splash(2700,2850,3090,7.5,false);
  splash(8800,9020,9440,19,true);
  splash(8810,9050,9450,12,false);
  for(const [a,b] of [[2690,3900],[8790,10040]]) {
    if(t<a||t>b)continue;
    const spread=rise(t,a,a+260);
    const h=spread*(1-rise(t,b-440,b))*5.5;
    body(17,cupX,milk+2,h);
  }
}

function ground(ctx,x,y,w,h,strength) {
  if(strength<=0)return;
  ctx.save();
  ctx.globalAlpha=strength;
  ctx.translate(x,y);ctx.scale(w,h);
  const shade=ctx.createRadialGradient(0,0,.03,0,0,1);
  shade.addColorStop(0,'rgba(88,43,29,.38)');
  shade.addColorStop(.56,'rgba(112,62,43,.18)');
  shade.addColorStop(1,'rgba(114,72,45,0)');
  ctx.fillStyle=shade;
  ctx.fillRect(-1,-1,2,2);
  ctx.restore();
}

function paint(frame) {
  const {t,body,ink,ctx,track,art}=frame;
  const s=santaAt(t,track);
  const laugh=beat(t,12220,118)+.79*beat(t,12580,102)+.55*beat(t,13040,140);
  // The laugh comes from the shoulders. Both feet stay on the ground.
  if(t>=11850){
    const breath=.31*Math.sin((t-11850)/490);
    const lift=1.65*laugh+breath;
    s.y-=lift*.5;s.h+=lift;s.r-=.033*laugh;
  }
  const [xx,y,baseSize,lean]=track(
    [0,0,44,65,0],[410,0,44,65,0],[810,1,38,48,-4],
    [1280,3,39,36,-7],[1600,2,40,34,-7],
    [1970,2,41.4,34,-5],[2160,2,42.5,34,-5],
    [2400,2,43.4,34,-3],[2700,2,49.7,34,0],[2950,2,59.1,34,0],
    [3070,2,60.2,34,0],[3320,2,60.2,34,0],[3490,2,57,34,0],
    [3830,2,44,34,-3],[4030,2,42,34,-5],[4260,2,42,34,-5],
    [4520,8,40,38,-8],[4900,21,38,44,-7],[5270,29,43,46,3],
    [5580,29,52,47,2],[5980,26,56,47,-7],[6240,26,56,47,-8],
    [6460,27,57,47,-10],[6880,34,54,47,4],[7410,34,46,47,5],
    [7890,34,45,47,0],[8390,34,45,47,-3],[8670,34,46,47,-3],
    [9050,34,54,47,-9],[9260,34,54,47,-9],[9790,34,46,47,1],
    [10250,34,48,47,4],[11130,34,65,47,-6],[11420,34,64,47,-4],
    [11830,34,64,47,-4],[12100,34,65,47,0],[13220,34,65,47,0],
    [14420,34,64.3,47,-2],[14900,34,64.6,47,-2]);
  const overhead=rise(t,6400,7690)*(1-rise(t,9870,11130));
  const size=baseSize-3*overhead;
  const x=Math.min(32,xx)+2.6*overhead;
  const inkH=size/Math.max(1,art.width/art.height),inkW=inkH*art.width/art.height;
  const cy=y-laugh*1.1;
  const waking=rise(t,3740,4210);
  const reach=rise(t,4610,5100);
  const [bx,by]=boot(s);
  const lift=rise(t,5470,6130)*(1-rise(t,11150,11740));
  const restingX=x-inkW*.44,restingY=cy+inkH*.19;
  const wx=restingX+(bx-restingX)*lift,wy=restingY+(by-restingY)*lift;
  const [bend]=track([5100,0],[5980,-10],[6800,-8],[7650,1],
    [8370,2],[9100,-4],[9750,0],[10490,-7],[11100,-12],[11700,0]);
  const otherX=x+inkW*.377,otherY=cy+inkH*.22-laugh*1.5;
  const arrive=rise(t,620,1090);
  const standing=arrive*(1-rise(t,6510,6880)),land=rise(t,10780,11130);
  const step=rise(t,5340,5550);
  ground(ctx,cupX,95.2,24.7,3.8,rise(t,740,1160));
  ground(ctx,s.x,95.1,25.3,3.6,standing*.43+land);
  ground(ctx,s.x-s.h*(.23-.14*step),94.5,10.4,2.5,standing);
  ground(ctx,s.x+s.h*.23,94.5,10.4,2.5,standing*(1-step));
  ground(ctx,x,94.9,20,2.8,.52*rise(t,4600,5950)*(1-.74*overhead));
  ctx.save();ctx.globalAlpha=rise(t,740,1160);
  body(13,cupX,floor,cupH);
  ctx.restore();
  const up=rise(t,6930,7530)*(1-rise(t,10000,10550));
  if(reach>0){
    arm(frame,x+inkW*.26,cy+inkH*.07,otherX,otherY,-4);
    arm(frame,x-inkW*(.29-up*.14),cy+inkH*(.04-.33*up),wx,wy,bend,up);
  }

  let hand;
  ctx.save();
  if(t>=8400&&t<9820)aboveMilk(ctx);
  ctx.globalAlpha=rise(t,620,1090);
  if(s.p===3){
    const [a]=track([2150,-48],[2250,-48],[2700,-41],
      [2970,-25],[3310,-25],[3550,-36],[3890,-49],[4080,-49],[4320,-45]);
    hand=reaching(frame,s,a);
  } else {
    ctx.translate(s.x,s.y);ctx.rotate(s.r);
    body(s.p,0,s.h*.5,s.h);
  }
  ctx.restore();

  ctx.save();
  if(t>=2200&&t<3880)aboveMilk(ctx);
  ctx.translate(x,cy);ctx.rotate(rad(lean-laugh*1.3));
  ink(0,0,size);
  // A narrow white crescent stays on her actual cookie after it comes out.
  const foam=rise(t,3250,3630);
  const span=Math.min(inkH,inkW);
  if(foam)body(18,0,inkH*.54,span*.31*foam);
  if(waking){
    ctx.save();ctx.globalAlpha=waking;
    const smiling=t>=8900&&t<9430 || t>=11930&&t<13660;
    const f=span*(smiling?.29:.34);
    body(smiling?23:22,-span*.029,f*.35,f);
    ctx.restore();
  }
  ctx.restore();
  if(s.p===2){
    body(21,s.x+s.h*.329,s.y-s.h*.127,10.8,-15);
  }
  if(hand && t<4190){
    ctx.save();
    ctx.globalAlpha=1-rise(t,4010,4190);
    body(21,hand[0]-.5,hand[1]+5.4,10.8,-10);
    ctx.restore();
  }
  if(reach){
    glove(frame,otherX,otherY,-1,10.8*reach);
    // A real open hand, closing around the raised boot. Let go only on landing.
    glove(frame,wx,wy,Math.PI-.28+.5*rise(t,6190,6890)-.5*up,
      reach*11.4,t<6130||t>=11120&&t<11550);
  }
  milkEffects(frame);
  for(const [start,end,x0,y0] of [[3730,4050,5,60],[9630,9970,-3,61],[11190,11700,-25,72]]){
    if(t<start||t>=end)continue;
    const u=(t-start)/(end-start);
    const h=4*(1-u**5);
    body(16,x0,y0+(start<11000?milk-y0:22)*u*u,h);
  }
}

export const scene={duration:14900,paint};
