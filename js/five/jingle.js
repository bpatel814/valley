// Jingle Doggy and the hat he used to have. Everything follows the recorded track.
function ramp(t,a,b) {
  const u=Math.max(0, Math.min(1,(t-a)/(b-a)));
  return u*u*(3-2*u);
}
function move(t,keys){
  let last=keys[0];
  for (const next of keys.slice(1)){
    if (t < next[0]) return last.slice(1).map((v,i)=>v+(next[i+1]-v)*ramp(t,last[0],next[0]));
    last=next;
  }
  return last.slice(1);
}
const dog=[
 [0,-10,93,64,0],[680,-10,93,64,1],[1030,-10,93,63,4],
 [1450,-10,93,66,2],[1800,-10,93,65,0],[2070,-9,93,65,-2],
 [2410,-8,93,69,0],[2690,-8,93,62,0],[2960,-8,93,65,0],
 [3270,-8,93,63,0],[3500,-8,93,52,0],[3840,-8,93,54,0],
 [4180,-8,93,53,-4],[4500,-8,93,53,4],[4820,-8,93,49,0],
 [4960,-8,92,54,0],[5130,-8,86,67,0],[5300,-8,88,65,0],
 [5530,-8,93,60,0],[5740,-8,93,65,0],[5990,-8,93,63,0],
 [6200,-8,93,65,0],[6520,-8,93,64,1],[6830,-8,93,65,0],
 [7250,-8,93,64,-1],[7600,-8,93,65,0],[8300,-8,93,64,0]
];
// Drawn brim is anchored slightly left of centre because of the bobble.
const hat=[
 [0,32,51,34,8],[530,32,48,34,4],[1030,30,55,34,12],
 [1380,25,60,35,12],[1620,24,60,35,10],[1870,22,45,39,-6],
 [2170,9,34,43,-13],[2410,-6,33,45,-6],[2640,-8,44,46,1],
 [2840,-8,40,46,0],[3080,-8,43,46,-2],[3320,-8,51,49,-2],
 [3520,-8,69,52,2],[3720,-8,66,52,1],[3860,-8,67,52,0],
 [4170,-11,68,52,-5],[4480,-5,68,52,6],[4810,-8,71,52,0],
 [4950,-8,64,51,0],[5110,-8,43,48,-6],[5340,-7,35,42,-5],
 [5500,-6,35,42,2],[5740,-7,32,40,1],[5940,-8,35,41,0],
 [6150,-8,32,40,0],[6360,-8,34,41,0],[6590,-12,41,45,-12],
 [6900,-12,40,45,-11],[7260,-13,41,45,-12],[7620,-12,40,45,-11],[8320,-12,41,45,-12]
];
export const scene = {
  duration:8400,
  paint({t,body,ink,ctx}){
    const [x,y,h,angle]=move(t,dog);
    const [cx,cy,width,tilt]=move(t,hat);
    const pose=t<1080?1:t<2030?2:t<3410?3:t<5020?4:t<5450?5:t<6440?3:6;
    ctx.save();ctx.translate(-8,92);ctx.scale(33-(93-y)*.7,4.6);
    const shade=ctx.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'rgba(104,48,27,.37)');shade.addColorStop(1,'rgba(104,48,27,0)');
    ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
    // The tail stops when the lights go out. It starts again just before the spring.
    const wag=1-ramp(t,3120,3500)+ramp(t,4730,5050);
    const swing=Math.sin(t*.0105+Math.max(0,t-5900)*.005);
    ctx.save();ctx.translate(x+15,y-4);ctx.rotate((.51+swing*.39*wag));
    body(8,5,1,26,0);
    ctx.restore();
    body(pose,x,y,h,angle);
    // A little bell hangs from the collar and trails his head toss.
    const by=pose===4?.84:pose===5?.63:.69;
    const bellAngle=angle*2+Math.sin(t*.015)*9*wag+Math.sin((t-5440)*.017)*21*ramp(t,5070,5440)*(1-ramp(t,5550,6560));
    body(9,x+(pose===6?-1:0),y-h*(1-by),7.4,bellAngle);
    ink(cx,cy,width,tilt,.395,.966);
  }
};
