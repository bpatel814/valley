// Mama's pancake. All movement is on the story clock; no wall clock animation
// is left running when the child is looking at the ready-to-flip pose.
const RAD = Math.PI / 180;
function ease(t, a, b) {
  const f = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return f*f*(3 - 2*f);
}
function alpha(ctx, value, paint) {
  if (value <= 0) return;
  ctx.save(); ctx.globalAlpha *= Math.min(1, value);
  paint();
  ctx.restore();
}

// Pin the lip of the painted skillet to one position across changes of pose.
// Coordinates measured in each of the first five cels, expressed in heights.
const pans = [
  null,
  [.261, .217, .262, .086],
  [.284, .224, .273, .091],
  [.256, .215, .255, .086],
  [.314, .211, .303, .098],
  [.292, .331, .224, .076]
];
function kitchen(stage) {
  const {t, track, ctx, body, ink} = stage;
  const p = t < 1580 ? 1 : t < 3920 ? 2 : t < 4660 ? 3 : t < 4920 ? 4 : 5;
  const [px, py, unit, tilt] = track(
    [0,4,217,97,0],[340,4,217,97,0],[580,14,137,97,0],[810,24,89,97,0],
    [980,26,82,97,0],[1190,26,83,97,0],[1560,26,83,97,0],
    [1800,26,83,97,0],[1890,26,85,97,0],[2110,26,83,97,0],
    [3370,26,83,97,0],[3720,26,84,97,0],[4020,26,82,97,0],
    [4250,26,83,97,0],[4550,26,83,97,0],[4600,26,83,97,0],
    [4660,26,88,97,1],[4760,27,89,97,2],[4830,27,89,97,2],[4920,26,86,97,-1],
    [5040,26,71,97,-7],[5100,27,68,97,-10]);
  const [u,v,rw,rh] = pans[p];
  const h = unit * [0,1,.95,1.02,.835,.99][p];
  ctx.save();
  ctx.translate(px,py); ctx.rotate(tilt*RAD);
  body(p,-u*h,v*h,h);
  ctx.restore();

  if(t<1800){
    // Let the star rest on the palm before the small hop into the pan.
    const [x,y,s,a] = track([0,0,48,73,0],[330,0,48,73,0],
      [570,16,35,53,8],[800,25,31,40,5],[970,25,35,38,0],
      [1230,25,35,38,0],[1330,25,36,38,-4],[1450,29,26,37,3],
      [1510,32,25,36,6],[1600,35,31,34,5],[1700,31,48,32,3],[1800,26,75,29,0]);
    ink(x,y,s,a);
    return;
  }

  // Batter slowly rises around her mark. Keep the near half of the iron
  // lip in front, so the star sits in the pan instead of floating above it.
  const [w,ht,bottom,s] = track(
    [1800,27,17,5,29],[1910,34,14,6,24],[2190,35,17,6,22],
    [2530,38,21,6,21],[3090,41,24,6,21],[3670,43,28,6,22],
    [4060,43,29,6,22],[4600,43,29,6,22],[4850,43,27,6,22],
    [4960,41,27,5,22],[5100,40,28,-3,21]);
  ctx.save();
  ctx.translate(px,py); ctx.rotate(tilt*RAD);
  ctx.beginPath();
  ctx.moveTo(-60,-100);ctx.lineTo(60,-100);ctx.lineTo(60,0);
  ctx.ellipse(0,0,rw*h-.7,rh*h,0,0,Math.PI);
  ctx.lineTo(-60,0);ctx.closePath();ctx.clip();
  const y = bottom-ht/2;
  const draw = (frame,ratio) => {
    ctx.save();
    ctx.translate(0,y);ctx.scale(w/(ht*ratio),1);
    body(frame,0,ht/2,ht);ctx.restore();
  };
  alpha(ctx,ease(t,1800,2080),()=>draw(17,1.04));
  alpha(ctx,ease(t,2240,2780),()=>draw(18,1.044));
  alpha(ctx,ease(t,2820,3520),()=>draw(19,1.019));
  alpha(ctx,ease(t,3430,3810),()=>draw(24,1.589));
  ink(0,y-1,s);
  ctx.restore();

  // Steam rises in three overlapping soft curls and clears before the wait.
  for(const [birth,side,n] of [[1910,-1,21],[2320,1,22],[2820,-1,21]]){
    const q=(t-birth)/1200;
    if(q>0&&q<1)alpha(ctx,.82*Math.sin(Math.PI*q),()=>{
      body(n,px+3+side*8+4*q,py-10-32*q,15+q*10,side*(3+q*6));
    });
  }
}

function toss({t, body, track}) {
  if(t<5100)return;
  // Lift, follow the arc with her eyes, lower the pan out of view.
  if(t<6250){
    const p=t<5440?6:7;
    body(p,...track(
      [5100,-5,121,95,4],[5200,-4,107,97,0],[5300,-4,111,97,1],
      [5430,-3,123,96,6],[5440,-2,116,95,0],[5640,-1,119,91,0],[5980,-1,128,87,0],
      [6250,-1,134,85,0]));
  }else if(t<7200){
    body(8,...track([6250,0,128,81,0],[6530,0,113,71,0],
      [6710,0,111,69,0],[6840,0,110,69,0],[6950,0,115,68,0],
      [7070,0,111,75,0],[7200,0,107,86,0]));
  }
}

// A bite has a shallow scalloped crust, a real open centre and a pale spongy
// edge. These are clip paths for the painted cake and crumb cels.
function edge(ctx,x,y,rx,ry,cut) {
  const sides=21;
  const tau=2*Math.PI;
  const r=1-cut/Math.max(1,rx);
  ctx.moveTo(x+rx*r,y);
  for(let i=1;i<=sides;i++){
    const a=tau*(i-.5)/sides, b=tau*i/sides;
    const bulge=1+.12+.04*Math.sin(i*18.16);
    ctx.quadraticCurveTo(x+Math.cos(a)*rx*bulge*r,y+Math.sin(a)*ry*bulge*r,
      x+Math.cos(b)*rx*r,y+Math.sin(b)*ry*r);
  }
  ctx.closePath();
}

function munch({t,body,track,ctx}){
  if(t<7200)return;
  // The tongue and teeth belong to the same face as the payoff.
  const p=t<8130?13:t<8300?9:t<8420?14:t<8900?10:
    t<9240?13:t<9700?9:t<9830?14:t<10270?10:
    t<10580?13:t<11100?9:t<11240?14:t<11690?10:
    t<12180?11:t<12330?15:t<12500?11:t<12890?12:
    t<13020?15:t<13690?12:t<13860?15:t<14890?16:t<15050?15:16;
  const [x,y,h,a]=track(
    [7200,0,106,85,0],[7590,0,103,96,0],[7930,0,104,96,0],
    [8120,0,104,96,0],[8300,0,104,99,0],[8410,0,106,95,0],
    [8810,0,104,96,0],[9120,0,104,97,0],[9430,-1,105,98,-1],
    [9700,-2,104,100,-1],[9850,-1,106,96,0],[10150,-1,104,96,0],
    [10440,0,105,96,0],[10740,0,105,97,0],[11100,0,105,99,0],
    [11250,0,108,96,0],[11520,0,105,96,0],[11780,0,103,99,0],
    [12000,0,104,98,0],[12400,0,104,98,0],
    [12620,0,103,99,-1],[12870,0,105,98,0],[13210,0,103,99,1],
    [13590,0,105,98,0],[13780,0,104,98,0],[14200,0,104,98,0],
    [14800,0,105,98,0],[15370,0,104,98,0],[15800,0,104,98,0]);
  // Top of her hair tucks underneath the syrup. Preserve her little shrug.
  ctx.save();
  ctx.beginPath();ctx.moveTo(-60,36);ctx.lineTo(-30,30);
  ctx.quadraticCurveTo(0,0,30,30);ctx.lineTo(60,36);
  ctx.lineTo(60,110);ctx.lineTo(-60,110);ctx.closePath();ctx.clip();
  body(p,x,y,h,a);
  ctx.restore();
}

function pancake({t,ctx,track,body,ink}) {
  if(t<5100)return;
  // Show its thick edge during the flip. Only the pancake travels above her.
  const [x,y,w,h,a,stamp,dx,dy]=track(
    [5100,24,51,40,28,-10,21,0,-1],[5200,24,29,40,31,-23,21,0,-1],
    [5360,23,23,40,36,-30,21,0,-1],[5500,21,22,40,38,-18,21,0,0],
    [5700,17,21,41,33,-7,21,0,0],[5930,12,19,42,24,0,21,0,0],
    [6110,7,17,44,15,0,21,0,0],[6300,2,16,47,17,0,21,0,0],
    [6520,0,17,51,22,0,21,0,0],[6650,0,19,55,27,0,21,0,0],
    [6760,0,21,58,31,0,22,-1,0],[6840,0,24,61,35,0,22,-2,1],
    [6960,0,28,69,40,0,23,-4,4],[7090,0,34,73,55,0,24,-8,9],
    [7230,0,46,78,76,0,25,-12,12],[7430,0,51,88,91,0,26,-19,19],
    [7640,0,48,89,91,0,26,-21,22],[7890,0,49,89,91,0,26,-21,22],
    [8120,-1,48,89,91,-1,26,-21,22],[8310,0,51,88,90,0,26,-21,22],
    [8500,0,49,89,91,0,26,-21,22],[9330,0,49,89,91,0,26,-21,22],
    [9570,-1,48,89,91,-2,26,-21,22],[9720,0,51,88,90,0,26,-21,22],
    [9920,0,49,89,91,0,26,-21,22],[10650,0,49,89,91,0,26,-21,22],
    [10900,1,48,89,91,1,26,-21,22],[11130,0,51,88,90,0,26,-21,22],
    [11400,0,49,89,91,0,26,-21,22],[11600,0,50,89,91,0,26,-21,22],
    [11780,0,48,89,91,0,26,-21,22],[11970,0,49,89,91,0,26,-21,22],
    [12500,0,49,89,91,0,26,-21,22],[12620,0,48,89,91,-1,26,-21,22],
    [12910,0,50,89,91,0,26,-21,22],[13210,0,48,89,91,1,26,-21,22],
    [13590,0,50,89,91,0,26,-21,22],[14100,0,49,89,91,0,26,-21,22],
    [14800,0,50,89,91,0,26,-21,22],[15400,0,49,89,91,0,26,-21,22]);
  ctx.save();
  ctx.translate(x,y);ctx.rotate(a*RAD);
  const baked=(pose,ratio)=>{
    ctx.save();ctx.scale(w/(h*ratio),1);body(pose,0,h/2,h);ctx.restore();
  };
  if(t<7020){
    baked(24,1.589);
    const front=ease(t,5200,5420)*(1-ease(t,5560,5920));
    alpha(ctx,front,()=>baked(19,1.019));
  }
  // The three bites all start at Mama's mouth. Each new bite reaches farther
  // up. The finished hole is wide enough for her eyes, cheeks and chin.
  const [bx,by,rx,ry]=track([7880,1,7,0,0],[8040,1,7,4,2.5],
    [8200,1,6,6,4],[8290,1,6,6,4],[8420,1,6,10,8],
    [9520,1,6,10,8],[9690,1,6,10,8],[9850,-1,3,15,12],
    [10950,-1,3,15,12],[11090,-1,3,15,12],[11320,0,-3,19.4,20],
    [11650,0,-3,19.4,20],[11790,0,-3,19.9,20.4],[12000,0,-3,19.4,20]);
  if(t>=6660)alpha(ctx,ease(t,6660,7020),()=>{
    ctx.save();
    if(rx>0){
      // Expose the cross-section only inside the outer scallops.
      ctx.beginPath();ctx.rect(-65,-65,130,130);
      edge(ctx,bx,by,rx,ry,0);ctx.clip('evenodd');
      ctx.save();ctx.beginPath();edge(ctx,bx,by,rx+2,ry+2,0);ctx.clip();
      body(25,bx,by+31,62);
      ctx.restore();
      ctx.beginPath();ctx.rect(-65,-65,130,130);
      edge(ctx,bx,by,rx+1.8,ry+1.8,0);ctx.clip('evenodd');
    }
    baked(20,.983);
    ctx.restore();
  });
  ctx.save();ctx.translate(dx,dy);
  // Her actual mark stays on the upper surface as the cake turns, then
  // slides down the left point clear of the expanding hole.
  if(t<6840)ctx.scale(1,Math.min(1,h/(stamp*1.48)));
  ink(0,0,stamp);
  ctx.restore();ctx.restore();

  for(const [i,hit] of [8300,9700,11100].entries()){
    const u=(t-hit)/810;
    if(u<0 || u>=1)continue;
    const side=i===1?-1:1;
    const size=[7,8,10][i];
    alpha(ctx,1-ease(u,.65,1),()=>{
      body(23,side*(5+i*3+u*21),55-31*u+78*u*u,size,side*68*u);
    });
  }
}
export const scene = {
  duration:15800,waitAt:4550,
  paint(stage) {
    if(stage.t<5100)kitchen(stage);
    else {
      toss(stage);
      munch(stage);
      pancake(stage);
    }
  }
};
