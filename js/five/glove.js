// A little glove has a mind of its own. All times in ms on the recording.
// Poses 1–6 are the main exposures, 7–12 are the hand-painted inbetweens.
// Each hand rotates independently around its own cuff, with one long fingertip
// planted against Dada's nose during the tickle.
const rad=Math.PI/180;
const ease=(a,b,t)=>{const u=Math.min(1,Math.max(0,(t-a)/(b-a)));return u*u*(3-2*u)};
function at(t, keys) {
  let j=0;
  while(j+1<keys.length && t>=keys[j+1][0])j++;
  const a=keys[j],b=keys[j+1];
  if(!b)return a.slice(1);
  const k=ease(a[0],b[0],t);
  return a.slice(1).map((v,i)=>v+k*(b[i+1]-v));
}
// Time, x at button placket, y at crop, units per 100 illustration pixels, lean.
const chest=[
 [0,0,104,19,0],[760,0,106,19.1,0],[1250,0,104,19.2,0],
 [1760,-.8,105,19.25,-2],[2150,-.8,106,19.15,-3],
 [2490,-.3,105.3,19.2,-.4],[2550,.4,104.8,19.25,.6],
 [2730,-.4,105.3,19.25,-.8],[2930,.1,105.1,19.25,.75],
 [3130,.6,104.5,19.5,.6],[3330,1,105,19.6,.6],
 [3710,0,109.5,20,0],[4020,0,105,20,0],[4240,0,104,20,0],
 [4420,0,105,20,0],[4610,0,103,20.4,0],
 [4700,0,107,20,0],[4810,0,117,19.8,0],[5030,0,113,19.6,0],
 [5190,0,114,19.4,0],[5350,0,109,19.3,0],[5500,0,103,19.6,0],
 [5700,0,106,19.35,0],[6010,0,105,19.2,0],[6280,0,105.2,19.2,0],
 [6410,0,106,19.2,0],[6540,0,103,19.2,.4],[6760,0,106.4,19.2,1],
 [6950,0,103.2,19.25,1.8],[7120,0,106,19.25,1.6],[7340,0,104.5,19.25,.5],
 [7720,0,105.5,19.15,.6],[8230,0,104.4,19.15,.5],[8730,0,105.4,19.15,0],
 [9390,0,104.5,19.15,0]
];
const exposures=[
 [0,1],[1450,7],[2190,1],[2540,2],[2980,8],[3200,2],
 [3540,8],[3880,9],[4050,3],[4390,9],[4490,3],[4690,4],
 [4850,10],[5360,11],[5660,5],[6330,11],[6420,6],
 [7490,12],[8180,6],[8310,12]
];
// x relative to centre, y at sleeve base, angle inward, length to tip
const child=[
 [0,11,136,0,35],[850,11,136,0,35],[1100,18,119,1,39],
 [1460,32,106,-7,49],[1700,34,108,-2,49],
 [1890,34,112,-5,49],[2130,30,109,6,49],[2330,26,108,16,50],
 [2540,25,105.8,23,50],[2750,24.8,106.6,22,50],
 [2920,24.1,105.4,23,50],
 [3130,24.4,107,22,50],[3260,24.5,105.3,22.6,50],
 [3450,28,109,15,49],[3770,34,114,-4,48],
 [4150,34,110,-8,48],[4560,36,112,-10,48],
 [4770,14,107,13,46],[4830,14,108,10,46],[5110,12,112,11,46],
 [5360,14,109,11,47],[5660,22,114,6,47],[5940,32,111,-5,47],
 [6330,34,111,-7,47],[6590,33,106,1,48],[6760,34,109,-7,48],
 [6970,35,107,-1,48],[7220,35,110,-4,48],[7780,34,107,-7,48],
 [8530,34,108,-3,48],[9380,34,107,-6,48]
];
const buddy=[
 [0,11,136,0,35],[850,11,136,0,35],[1100,18,119,1,39],
 [1470,33,107,-7,49],[1840,35,109,-4,49],[2410,35,110,1,49],
 [2840,34,109,4,49],[3280,34,110,2,49],[3800,36,113,-4,49],
 [4170,34,112,-8,48],[4560,34,111,-9,48],
 [4760,15,108,14,46],[4830,14,108,10,46],[5140,12,111,10,46],
 [5360,15,110,9,47],[5710,22,115,5,47],[5970,32,111,-6,47],
 [6340,35,111,-5,47],[6680,33,106,1,48],[6870,34,109,-6,48],
 [7050,34,106,-2,48],[7220,34,109,-5,48],[7960,35,108,-9,48],
 [8610,34,109,-4,48],[9380,34,107,-6,48]
];
const cuffX=[112/243,91/216,104/237,101/228];
function paw(ctx,sprites,i,coords,left){
 const img=sprites[12+i];
 const [x,y,a,h]=coords;
 ctx.save();
 ctx.translate((left?-1:1)*Math.min(x,34),y);
 if(!left)ctx.scale(-1,1);
 ctx.rotate(a*rad);
 const w=img.width*h/img.height;
 ctx.drawImage(img,-w*cuffX[i],-h,w,h);
 ctx.restore();
}
export const scene={
 duration:8600,
 paint({t,body,images,ctx,ink}){
  let pose=1;
  for(const [time,index] of exposures)if(t>=time)pose=index;
  const [x,y,s,tilt]=at(t,chest);
  body(pose,x,y,s*images[pose-1].height/100,tilt*rad);
  const giggle=t>=6340, together=t>=4650&&t<5390;
  const tip=t<1870||t>=3610?0:
    (t<2030||t>=3380||t>=2630&&t<2810||t>=3030&&t<3240)?2:1;
  const mode=together||giggle?3:0;
  // Follow her stitches out of the original drawing. When the pair
  // part, the little drawing stays pinned over the shirt button.
  const [ix,iy,d,a]=at(t,[[0,0,82,44,-.03],[665,0,83,43,-.01],[800,0,79,46,0],[1110,0,91,13,0],[1280,0,89,15,0],[1470,0,90,14,0]]);
  const badge=()=>ink(ix+x,iy+(y-104)*ease(900,1300,t),d,a+tilt*rad);
  badge();
  if(t>=850){
    paw(ctx,images,mode,at(t,buddy),false);
    const glove=at(t,child);
    const touch=ease(1820,2300,t)*(1-ease(3350,3890,t));
    glove[0]+=touch*6.1;
    glove[1]+=5.7*touch;
    paw(ctx,images,mode||tip,glove,true);
  }

 }
};

