// Chellar and the disappearing ears. One beat of stillness before each answer.
// Anchors measured at the tab and feet on each painting, so his coat stays put.
const anchor=[null,null,[201,488],[222,487],[214,486],[222,486],[217,498],
  [223,486],[224,498],[222,498],[224,497],[226,497]];
const degree=Math.PI/180;
function smooth(t,start,end) {
  const u=Math.min(1,Math.max(0,(t-start)/(end-start)));
  return u*u*(3-2*u);
}
function sway(t, ...pts) {
  let j=1;
  while(j<pts.length && t>pts[j][0]) j++;
  if(j===pts.length) return pts[j-1].slice(1);
  const a=pts[j-1], b=pts[j], f=smooth(t,a[0],b[0]);
  return b.slice(1).map((v,i)=>a[i+1]+f*(v-a[i+1]));
}
function shadow(ctx,x,width,opacity) {
  ctx.save();ctx.translate(x,92);ctx.scale(width,4.2);
  const grad=ctx.createRadialGradient(0,0,0,0,0,1);
  grad.addColorStop(0,'rgba(72,61,121,'+opacity+')');
  grad.addColorStop(1,'rgba(95,84,162,0)');
  ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
function piece(ctx,img,x,y,h,ax,ay,a=0) {
  const scale=h/img.height;
  ctx.save();ctx.translate(x,y);ctx.rotate(a*degree);
  ctx.drawImage(img,-ax*scale,-ay*scale,img.width*scale,h);
  ctx.restore();
}
function patch(ctx,ink,x,y,size,a) {
  // Her actual drawing, now stitched on the outer fabric like a maker’s mark.
  ctx.save();
  ctx.shadowColor='rgba(69,30,81,.36)';ctx.shadowBlur=Math.max(1,ctx.canvas.height*.002);
  ctx.shadowOffsetY=ctx.canvas.height*.0016;
  ink(x,y,size,a);ctx.restore();
}
function fitting({ctx,t,images,ink}) {
  const [cx,cy,height,angle] = sway(t,[0,-26,92,62,0],[470,-26,92,62,0],
    [650,-26,92,58,1],[930,-26,92,70,2.1],[1120,-26,92,68,0],
    [1410,-26,92,68,0],[1590,-26,92,63,-4],[1810,-9,84,69,6],[1990,0,92,70,0]);
  const cold=t<680;
  const shake=cold ? .52*Math.sin(.058*t)*(1-smooth(t,405,641)):0;
  shadow(ctx,cx,30,Math.min(.48,.28+(cy-84)*.025));
  if(cold)piece(ctx,images[13],cx+shake,cy,height,images[13].width*.5,images[13].height,angle);
  else piece(ctx,images[1],cx,cy,height,...anchor[2],angle);
  // The outline swings in from her paper. The coat grows behind it, then
  // the little mark travels to the breast as Chellar hops into both sleeves.
  const [x,y,h,a]=sway(t,[0,23,42,57,5],[620,23,40,57,5],
    [1250,21,43,61,-4],[1520,23,39,63,5],[1920,0,54,84,0],[1980,0,54,84,0]);
  const cloth=smooth(t,1270,1435);
  if(cloth>0){
    ctx.save();ctx.globalAlpha*=cloth;piece(ctx,images[0],x,y,h,203,241,a);ctx.restore();
  }
  const k=smooth(t,1370,1620);
  ctx.save();ctx.globalAlpha*=1-cloth;patch(ctx,ink,x,y,h,a);ctx.restore();
  if(k>0){ctx.save();ctx.globalAlpha*=k;patch(ctx,ink,x-h*.18,y+h*.31,h*(.14-.025*k),a-9*k);ctx.restore();}
}
function ear(ctx,images,t,side) {
  const u=t-(side<0?4500:5070);
  if(u<0)return;
  const [up,tilt]=sway(u,[0,0,34],[230,157,-7],[360,133,9],[530,139,3],
    [740,137,5],[1000,140,3]);
  const [dip]=sway(t,[5510,0],[5730,30],[6020,-9],[6210,8],[6410,0],
    [7340,3],[7560,0],[8000,0],[8300,6],[8520,0]);
  const flick=side===1?sway(t,[7160,0],[7250,13],[7420,-8],[7580,0])[0]:0;
  // The hood occludes the roots. Their recoil lags the kitten's head.
  piece(ctx,images[side<0?11:12],side*79,-270-up+dip,191,104,242,side*(tilt+flick));
}
function look({ctx,t,images,ink}) {
  let n=t<2460?3:t<2900?4:t<3210?5:t<3480?6:t<3720?7:t<3880?8:t<5910?9:t<6170?10:t<6930?11:10;
  const [h,y,a]=sway(t,[1970,75,92,0],[2070,69,92,0],[2300,77,92,0],
    [2430,76,92,0],[2630,71,92,-1.2],[2820,72,92,-1],[3090,76,92,1.8],
    [3310,80,92,0],[3510,78,92,0],[3690,77,92,1.7],[3950,68,92,-1.7],
    [4190,73,92,0],[4450,72,92,0],[4700,71,92,-3],[4910,72,92,-1],
    [5250,72,92,2.6],[5490,72,92,0],[5700,69,92,0],[6020,72.8,89,0],
    [6260,71,92,0],[6510,74,92,-1.2],[6690,72,92,0],[6890,74,92,1],
    [7170,73,92,0],[7750,72,92,0],[8560,73,92,0],[9400,72,92,0]);
  shadow(ctx,0,39,.47-(92-y)*.035);
  // Compose in painting coordinates, rotating around the weight-bearing feet.
  ctx.save();ctx.translate(0,y);ctx.rotate(a*degree);ctx.scale(h/500,h/500);
  ear(ctx,images,t,-1);ear(ctx,images,t,1);
  const pose=(i)=>piece(ctx,images[i-1],0,0,500,...anchor[i]);
  if(t>=5790 && t<5970){
    // First his eyes come back up inside the opening. Only the face passes
    // through the hood. The outer sleeves keep their shape until he waves.
    pose(9);
    ctx.save();ctx.beginPath();ctx.ellipse(0,-329,102,78,0,0,Math.PI*2);ctx.clip();
    ctx.translate(0,160*(1-smooth(t,5790,5970)));
    ctx.beginPath();ctx.ellipse(0,-332,102,76,0,0,Math.PI*2);ctx.clip();
    pose(10);ctx.restore();
  }else pose(n);
  patch(ctx,ink,-109,-57,56,-7);
  ctx.restore();
}
export const scene={
  duration:8500,
  paint(s) {
    if(s.t<1970)fitting(s);else look(s);
  }
};


