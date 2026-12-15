// One balloon, one cloud. Stage units are 1/100 of the picture height.
// Curves ease through the key drawings, going still only at a reversal.
function follow(t, keys) {
  let i=1;
  while(i<keys.length && t>keys[i][0])i++;
  if(i===keys.length)return keys[i-1].slice(1);
  const a=keys[i-1], b=keys[i];
  if(t<=a[0])return a.slice(1);
  const h=b[0]-a[0], u=(t-a[0])/h, v=1-u;
  function slope(left,mid,right,j) {
    if(!left||!right)return 0;
    const x=(mid[j]-left[j])/(mid[0]-left[0]);
    const y=(right[j]-mid[j])/(right[0]-mid[0]);
    return x*y>0 ? 2*x*y/(x+y) : 0;
  }
  return b.slice(1).map((n,k)=>{
    const j=k+1;
    return a[j]+(n-a[j])*u*u*(3-2*u)
      + h*u*v*(v*slope(keys[i-2],a,b,j)-u*slope(a,b,keys[i+1],j));
  });
}

const tips=new WeakMap();
function stringTip(art) {
  if(!art)return [.5,.98,'#9872ba'];
  if(tips.has(art))return tips.get(art);
  // Her string may finish off-centre, or the balloon might be a loop
  // with no tail at all. Attach to an actual opaque pixel near its foot.
  let result=[.5,.98,'#9872ba'];
  try {
    const c=document.createElement('canvas');
    const w=c.width=art.width, h=c.height=art.height;
    const pen=c.getContext('2d',{willReadFrequently:true});
    pen.drawImage(art,0,0);
    const rgba=pen.getImageData(0,0,w,h).data;
    for(let y=h-1;y>=0;y--) {
      let left=-1,right=-1,span=0,start=-1;
      for(let x=0;x<=w;x++) {
        if(x<w&&rgba[(y*w+x)*4+3]>160) {
          if(start<0)start=x;
        } else if(start>=0) {
          if(x-start>span){left=start;right=x-1;span=x-start;}
          start=-1;
        }
      }
      if(span>=Math.max(1,Math.floor(w*.012))){
        const x=Math.floor((left+right)*.5),k=(y*w+x)*4;
        result=[(x+.5)/w,(y+.5)/h,'rgb('+rgba[k]+','+rgba[k+1]+','+rgba[k+2]+')'];
        break;
      }
    }
  } catch { /* a drawing without readable pixels still gets a string */ }
  tips.set(art,result);
  return result;
}

const rad=Math.PI/180;
// Centre of the curled fingers in each exposure, measured in sprite
// heights from the foot anchor. The open reaching palm is number 3.
const grips=[
  null,null,null,[-.278,-.806],[-.290,-.746],[-.288,-.891],
  [-.269,-.87],[-.231,-.928],[-.248,-.92],[-.352,-.856],
  [-.254,-.914],[-.217,-.922],[-.228,-.858],[-.287,-.739]
];

function exposure(t) {
  if(t<860)return 1;
  if(t<1240)return 2;
  if(t<1690)return 3;
  if(t<2130)return 4;
  if(t<2470)return 5;
  if(t<2700)return 6;
  if(t<3650)return 7;
  if(t<4680)return 9;
  if(t<5450)return 8;
  if(t<6270)return 10;
  if(t<8340)return 11;
  if(t<8540)return 12;
  if(t<8790)return 13;
  if(t<9330)return 14;
  if(t<9840)return 19;
  if(t<10230)return 20;
  if(t<10580)return 15;
  if(t<11470)return 16;
  if(t<11850)return 15;
  return 17;
}

// The raised hand takes the weight before either heel moves. First
// the knee comes under him, then the toes hang, then the legs trail.
const blocking=[
  [0,23,96,63,0],[450,22,96,64,-1],[810,20.5,96,62,0],
  [860,20,96,62,0],[1100,17.5,96,62.5,-1],[1239,15.5,96,63,-1],
  [1240,15.5,96,62,-1],[1490,13,96,61,-2],[1689,12,96,60,-2],
  [1690,11,96,63,-1],[1860,11,96,62.5,0],[2129,10,96,64,-2],
  [2130,10,96,62,-2],[2320,9,96,63,-2],[2469,8,96,64,-2],
  [2470,7,96,65,-2],[2699,6,96,67,-2],
  [2700,5,96,69,-2],[2840,5,96,69.5,-2],[3070,4,93,67,-1],
  [3400,1,87,61,-1],[3649,0,82,56,0],
  [3650,4,79,51,0],[3930,6,76,49,-1],[4310,10,73,47,0],
  [4679,15,70,45,1],[4680,12,73,48,2],[5100,16,72,47,4],
  [5449,19,71,46,4],[5450,19,71,46,4],[5850,20,68,44,2],
  [6269,21,66,43,0],[6270,20,66,43,0],[6560,19,67,44,-2],
  [6850,18,71,47,-3],[7300,16,78,54,-3],[7790,14,86,62,-2],
  [8160,13,93,68,-1],[8339,13,96,72,0],
  [8340,14,96,71,0],[8450,14,96,69,0],[8690,14,96,72,1],
  [8789,14,96,72,1],[8790,14,96,72,1],[9030,14,96,73,0],
  [9329,14,96,73,0],[9330,12,96,73,0],[9680,12,96,73,-1],
  [9950,12,96,74,-1],[10229,12,96,74,0],[10230,12,96,73,0],
  [10470,12,96,72,-1],[10579,12,96,73,0],[10580,12,96,74,0],
  [10790,12,96,76,2],[10865,12,96,74,1],[10940,12,96,74,1],
  [10970,12,96,75.5,2],[11040,12,96,74.5,1],[11090,12,96,75.3,1],
  [11160,12,96,74.8,1],[11210,12,96,75.7,2],[11470,12,96,73,0],
  [11670,12,96,73,-1],[11850,12,96,74,0],
  [12200,12,96,75.5,.5],[12900,12,96,74.7,0],
  [13750,12,96,75.6,-.5],[14400,12,96,75.2,0]
];
const drift=[
  [0,-18,37,64,-9],[530,-20,36,61,-9],[1000,-20,31,52,-10],
  [1450,-20,25,43,-12],[1690,-19,23.5,39,-10],[1920,-19,22,37,-10],
  [2130,-19,19,32,-11],[2460,-20,17.5,29,-10],
  [2700,-21,15,25,-9],[2840,-21,14,24,-8],[3140,-23,13.5,23,-8],
  [3450,-24,13,22,-7],[3650,-23,13,22,-5],[3960,-20,13,22,-4],
  [4350,-15,12.5,21,-3],[4670,-9,12.5,21,-3],[5100,-3,12,20,-2],
  [5500,1,12,20,-4],[5900,2,11.5,19,-5],[6300,2,11,18.5,-6],
  [6650,0,11.5,19,-8],[7100,-3,12,20,-8],[7600,-7,13,22,-9],
  [8050,-10,13,22,-9],[8340,-13,15,25,-11],[8600,-17,19,31,-13],
  [8880,-21,22,36,-12],[9310,-27,25,42,-10],[9790,-32,29,46,-7],
  [10550,-34,34,48,-4],[11300,-35,32,48,-1],[12100,-34,31,48,2],
  [13000,-33,32.5,48,1],[13900,-33.5,34,48,-2],[14400,-34,33.3,48,-3]
];

function thread(t,ctx,tipX,tipY,handX,handY,colour,h) {
  // Let the free end swing through his open palm. Keep a little length
  // below his knuckles so we can see him holding the cord, even muted.
  const [freeX,freeY,sag,tailX,tailY]=follow(t,[
    [0,-9,83,5,0,0],[650,-11,80,5,0,0],[1120,-7,68,6,0,0],
    [1480,-4,59,5,0,0],[1689,-7,55,3,0,0],
    [1690,-7,55,3,1.7,7.5],[2040,-9,52,1.6,.4,8.5],
    [2400,-11,46,1,-1,8],[2710,-11,41,.15,.4,7],
    [3520,-11,41,.1,1.1,6],[4250,-11,41,.1,-1,6],
    [5620,-11,41,.1,-1.6,6],[7100,-11,41,.1,.5,6],
    [8100,-11,41,.1,1,7],[8350,-7,53,.5,1,9],
    [8600,-6,55,3,-1.5,8],[8789,-6,55,5,-2,8],
    [8790,-8,51,5,0,0],[9100,-15,64,6,0,0],[9810,-24,79,5,0,0],
    [10600,-36,88,3,0,0],[11900,-40,88,4,0,0],
    [13100,-35,89,4.5,0,0],[14400,-34,89,5,0,0]
  ]);
  const caught=t>=1690&&t<8790;
  const qx=caught?handX:freeX,qy=caught?handY:freeY;
  ctx.save();
  ctx.beginPath();ctx.moveTo(tipX,tipY);
  ctx.bezierCurveTo(tipX+(qx-tipX)*.30+sag*.35,tipY+(qy-tipY)*.35+sag*.45,
    tipX+(qx-tipX)*.66-sag,tipY+(qy-tipY)*.65+sag*.35,qx,qy);
  if(caught)ctx.quadraticCurveTo(qx-1.8,qy+tailY*.6,qx+tailX,qy+tailY);
  ctx.lineCap='round';
  const width=Math.max(.65,Math.min(.94,h*.018));
  ctx.strokeStyle='rgba(73,42,58,.66)';ctx.lineWidth=width+.28;ctx.stroke();
  ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.stroke();
  ctx.restore();
}

function cloud(t,ctx,body) {
  if(t<2140||t>=8610)return;
  // The cloud comes nearer as the floor recedes. Its near edge brushes
  // his cheeks. When he falls clear, one puff comes down with his chin.
  const [x,y,h,alpha]=follow(t,[
    [2140,40,23,16,0],[2930,40,29,16,.38],[3680,41,42,18,.7],
    [4350,42,51,20,.97],[4870,41,57,22,1],[5330,35,63,31,1],
    [5700,24,68,43,1],[5980,21,70,48,1],[6380,20,69,48,1],
    [6700,21,65,47,1],[6910,23,59,43,1],[7160,29,47,36,1],
    [7470,35,35,27,.97],[7950,39,26,20,.61],[8610,41,20,16,0]
  ]);
  ctx.save();
  ctx.globalAlpha*=alpha;
  if(t>=5880&&t<7530){
    const [cx,cy,ch,opacity]=follow(t,[
      [5880,22,65,24,0],[6100,20,67,24,1],[6630,18,63,24,1],
      [6890,16,59,23,1],[7060,15,58,20,1],
      [7240,13,60,17,.89],[7410,11,63,14,.4],[7530,10,65,12,0]
    ]);
    ctx.save();ctx.globalAlpha*=opacity;body(18,cx,cy,ch);ctx.restore();
  }
  body(18,x,y,h);
  ctx.restore();
}

// A soft patch on the snow gives his toes a fixed point to leave.
// The tight occlusion at the seat is gone first. The wider, fainter
// shadow lingers below him until the camera has followed him into air.
function ground(t,ctx) {
  if(t>4230&&t<7420)return;
  const [x,w,d,light]=follow(t,[
    [0,23,28,3.4,1],[860,20,28,3.4,1],[1460,13,27,3.3,1],
    [2050,11,26,3.2,1],[2290,10,22,3.1,1],[2530,5,20,3,1],
    [2700,1,14,2.5,1],[2840,1,14,2.5,1],[3060,1,16,2.9,.68],
    [3520,0,20,3.6,.31],[4230,4,24,4,0],
    [7420,18,24,4,0],[7860,14,24,3.8,.31],[8180,13,23,3.6,.56],
    [8330,12,23,3.3,.76],[8430,12,31,3.45,1],[8750,12,30,3.4,1],
    [9300,12,31,3.4,1],[11200,12,33,3.55,1],[14400,12,33,3.55,1]
  ]);
  ctx.save();ctx.translate(x,95.65);ctx.scale(w,d);
  const shade=ctx.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'rgba(78,67,101,.31)');
  shade.addColorStop(.46,'rgba(88,80,116,.235)');
  shade.addColorStop(.79,'rgba(102,95,126,.085)');
  shade.addColorStop(1,'rgba(106,96,132,0)');
  ctx.globalAlpha*=light;ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);
  ctx.restore();
}

export const scene={
  duration:14400,
  paint({t,body,ink,art,ctx}) {
    const pose=exposure(t);
    const [x,y,h,angle]=follow(t,blocking);
    const [bx,by,s,tilt]=follow(t,drift);
    const [u,v,colour]=stringTip(art);
    const aspect=art?.width/art?.height||.64;
    const w=s*Math.min(1,aspect),bh=s/Math.max(1,aspect);
    const ux=(u-.5)*w,uy=(v-.5)*bh;
    const tipX=bx+ux*Math.cos(rad*tilt)-uy*Math.sin(rad*tilt);
    const tipY=by+uy*Math.cos(rad*tilt)+ux*Math.sin(rad*tilt);
    const [fx,fy]=grips[pose]||[0,0];
    const handX=x+h*(fx*Math.cos(rad*angle)-fy*Math.sin(rad*angle));
    const handY=y+h*(fy*Math.cos(rad*angle)+fx*Math.sin(rad*angle));

    ground(t,ctx);
    thread(t,ctx,tipX,tipY,handX,handY,colour,bh);
    // The balloon always clears the cloud. Fist and fingers cover
    // the grip section of string, which goes behind the drawing too.
    ink(bx,by,s,tilt);
    body(pose,x,y,h,angle);
    cloud(t,ctx,body);
  }
};
