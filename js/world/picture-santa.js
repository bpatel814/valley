// Milk and cookies. Keep the child's cropped picture intact through both turns.
const rad = degrees => Math.PI*degrees/180;

function longlegs({t,body,ink,track,ctx}) {
  // Each swallow lets out more stocking. The boots stay on the ground.
  const [x,h,leg,spread] = track(
    [0,-35,0,0,0],[290,-29,72,0,0],[440,-25,67,0,0],
    [650,-20,70,0,0],[850,-20,69,0,0],[1120,-20,72,0,0],
    [1250,-20,65,0,0],[1430,-16,69,24,1],[1580,-16,65,22,0],
    [1820,-16,65,21,0],[2070,-15,66,23,0],[2240,-15,67,24,0],
    [2350,-15,63,20,0],[2510,-11,60,41,2],[2680,-11,59,36,0],
    [2890,-11,58,36,0],[3140,-11,58,37,0],[3400,-11,57,39,0],
    [3520,-11,57,34,0],[3760,-2,47,54,1],[3960,-2,46,51,0],
    [4160,-2,46,53,0],[4520,-3,46,53,0],[4710,-2,46,53,6],
    [4870,-1,46,53,0],[5120,0,46,53,0],[5280,0,47,53,13],
    [5440,0,47,52,45],[5580,0,48,48,86],[5650,0,51,47,91],
    [5810,0,52,49,77],[5980,0,52,49,85],[6200,0,53,49,86],
    [6400,0,48,49,88],[6630,0,53,49,85],[6900,0,53,49,86]);
  const p=t<420?1:t<770?2:t<1120?3:t<1440?4:t<1800?5:t<1970?2:t<2240?3:
    t<2530?4:t<2880?5:t<3030?2:t<3400?3:t<3740?4:t<5820?5:t<6180?6:t<6430?4:6;
  const smile = t>=6430 && t<6890 ? 2*Math.abs(Math.sin((t-6430)/49)) : 0;
  const floor=96;
  const angle=rad(spread);
  const l=Math.max(h*.165,leg);
  const hip=floor-l*Math.cos(angle)-8*Math.sin(angle)-smile;
  const hem=[0,.846,.85,.842,.84,.827,.81][p];
  const bottom=leg?hip+(1-hem)*h:floor;

  // The toe of the left boot catches the cookie as his feet slide apart.
  if (t<5440) body(9,...track([0,-43,95,0],[640,-44,96,0],[910,-44,95,17],
    [1140,-44,96,17],[3740,-42,96,18],[4650,-40,96,19],[5440,-36,96,19]));
  if (leg) {
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(x+side*h*(.112-.075*Math.sin(angle)),hip);
      ctx.rotate(-side*angle);
      ctx.beginPath(); ctx.rect(-30,-3,60,75); ctx.clip();
      const length=Math.max(h*.46,l+4);
      ctx.scale(Math.min(1,h*.66/length),1);
      body(7,side*length*.105,l,length,0,side<0);
      ctx.restore();
    }
    // Stop just below the fur hem; boots and legs now have their own pivots.
    ctx.save();
    ctx.beginPath(); ctx.rect(-60,0,120,hip+1); ctx.clip();
  }
  body(p,x,bottom,h);
  if (leg) ctx.restore();

  // Tip the glass about its lip. The near mitten goes in front of her ink.
  const [gx,gy,s,a] = track(
    [0,0,50,77,0,0],[330,23,61,53,6,0],[520,15,66,42,1,0],
    [740,7,62,37,-8,1],[860,5,55,37,-35,1],[1110,7,49,37,-57,1],
    [1250,10,64,37,-8,1],[1430,13,48,36,8,1],[1600,12,54,36,0,1],
    [1800,12,54,36,0,1],[1950,10,50,35,-4,1],[2060,8,42,35,-33,1],
    [2240,9,36,35,-59,1],[2350,12,49,35,-13,1],[2520,16,35,34,5,1],
    [2700,14,40,34,0,1],[2860,14,40,34,0,1],[3030,13,38,34,-14,1],
    [3160,12,32,34,-43,1],[3400,12,27,34,-62,1],[3520,13,42,33,-6,1],
    [3760,23,22,30,12,1],[3970,22,30,30,0,1],[4250,22,28,30,0,1],
    [4520,22,29,30,-4,1],[4710,24,32,30,7,1],[4870,23,28,30,-4,1],
    [5120,23,28,30,-4,1],[5280,24,29,31,0,1],[5450,27,39,33,7,0],
    [5580,31,60,36,6,0],[5670,31,65,36,-3,0],[5800,31,55,36,2,0],
    [6000,31,62,36,0,0],[6300,31,62,36,0,0],[6440,31,64,36,0,0],
    [6650,31,61,36,0,0],[6900,31,62,36,0,0]);
  if(p===5 && t<5630) {
    // Anchor her glass at the pictured right hand throughout the splits.
    // His grip slides down the glass so it can balance on the stocking.
    const handX=x+.346*h, handY=bottom-.428*h;
    ink(handX+s*.277,handY-s*(.085+.22*Math.sin(angle)),s,a);
    body(8,handX,handY+h*.085,h*.17,-23);
  } else if(p===3) {
    // The sipping pose already has both mittens. Pivot the lip at his mouth.
    ink(x+.205*h,bottom-.574*h,s,a,.5,.115);
  } else if(p===4 && t<3740) {
    // The swallow brings the glass back down to his outer mitten.
    ink(x+.236*h+.245*s,bottom-.385*h-.13*s,s,Math.max(-23,a));
  } else ink(gx,gy,s,a);
  if(t>=5440 && t<6180) {
    const [cx,cy,size,r]=track([5440,-36,86,19,0],[5560,-39,65,20,65],
      [5700,-28,41,22,167],[5820,-15,34,21,251],[5950,-3,39,20,319],
      [6070,4,61,18,362],[6140,4,66,14,400],[6180,4,66,1,425]);
    ctx.save();ctx.translate(cx,cy);ctx.rotate(rad(r));body(9,0,size/2,size);ctx.restore();
  }
}

function dunk({t,body,ink,track,ctx}) {
  // Two dips in the same place. The third time, the cookie has other ideas.
  const [g,base,cup] = track([0,17,96,0],[460,15,96,49],[640,15,96,47],
    [2650,15,96,47],[3140,5,96,42],[3570,-8,96,43],[3970,-13,96,45],
    [4300,-13,96,45],[4520,-13,98,42],[4660,-13,96,45],[4870,-13,96,45],
    [5170,-10,96,38],[5490,3,96,25],[5800,4,96,25]);
  const surface=base-.864*cup;
  const [cx,cy,size,a] = track([0,0,48,75,0],[300,10,31,39,-23],
    [560,15,31,28,-7],[810,15,33,27,0],[1050,15,52,27,6],
    [1140,15,53,27,2],[1380,15,27,27,-7],[1540,15,31,27,0],
    [1760,15,53,27,5],[1900,15,54,27,0],[2130,15,28,28,-7],
    [2230,15,30,29,0],[2460,15,28,36,-4],[2680,16,30,38,0],
    [2840,20,36,42,9],[3070,28,31,50,-9],[3250,28,58,54,6],
    [3370,29,67,53,1],[3520,29,63,55,-5],[3740,29,65,55,-3],
    [3930,29,60,55,3],[4170,29,63,55,3],[4310,29,60,56,9],
    [4490,28,68,54,-9],[4660,28,66,55,-6],[4830,28,64,55,-5],
    [4950,29,69,52,-9],[5100,29,55,54,6],[5340,30,64,51,4],
    [5530,31,70,50,-6],[5680,31,67,50,-4],[6080,31,67,50,-6],
    [6260,31,55,51,6],[6420,31,70,50,-4],[6570,31,62,50,3],[6800,31,68,50,-4]);
  // Santa reaches for her picture, then stares up as it grows bigger than him.
  const [sx,sy,h,turn]=track(
    [0,-35,93,0,0],[360,-29,96,66,0],[550,-24,96,67,0],
    [670,-19,96,80,0],[790,-19,96,77,0],[930,-22,96,75,1],
    [1040,-22,96,73,1],[1170,-22,96,73,0],
    [1380,-20,96,82,0],[1550,-19,96,78,0],[1760,-22,96,73,0],
    [1920,-22,96,72,0],[2130,-20,96,82,0],[2330,-20,96,80,0],
    [2480,-26,96,75,-3],[2630,-26,96,72,0],[2920,-26,96,70,0],
    [3190,-30,96,58,-3],[3400,-29,96,51,0],[3630,-29,96,50,0],
    [3730,-29,96,43,0],[3860,-31,78,40,-39],[3980,-27,59,35,-98],
    [4100,-17,48,33,-154],[4200,-13,44,34,-180],[4320,-13,41,34,-180],
    [4490,-13,63,34,-180],[4560,-13,70,34,-180],[4690,-13,64,34,-174],
    [4830,-13,61,34,-186],[4950,-13,65,34,-180],[5070,-14,43,34,-180],
    [5190,-20,48,40,-208],[5330,-23,58,49,-295],[5420,-26,72,54,-337],
    [5530,-27,96,58,360],[5640,-27,96,52,360],[5780,-27,96,58,360],
    [6020,-27,96,58,360],[6190,-27,96,54,360],[6330,-27,96,58,360],
    [6470,-27,96,56,360],[6800,-27,96,57,360]);
  const p=t<460?7:t<600?8:t<900?14:t<1270?15:t<1650?14:t<2020?15:t<2390?14:
    t<3520?2:t<3770?1:t<4040?3:t<5170?4:t<6190?5:6;
  const laugh=t>=6190&&t<6760?Math.abs(Math.sin((t-6190)/64))*2.3:0;
  const inCup=t>=4330&&t<5100;
  body(13,g,base,cup);
  ctx.save();
  if(inCup) {ctx.beginPath();ctx.rect(-60,0,120,surface);ctx.clip();}
  if (t<3770||t>=5530) body(p,sx,sy-laugh,h,turn);
  else {
    ctx.translate(sx,sy-h/2);ctx.rotate(rad(turn+(p===4?180:0)));
    body(p,0,h/2,h);
  }
  ctx.restore();
  ctx.save();
  if(t<2700) {ctx.beginPath();ctx.rect(-60,0,120,surface);ctx.clip();}
  ink(cx,cy,size,a);
  ctx.translate(cx,cy);ctx.rotate(rad(a));
  if(t>=2200){
    const [face]=track([2200,0],[2350,.44],[2480,.39]);
    const open=t<2740||t>=3190&&t<4470||t>=4740&&t<6130;
    body(open?11:12,-size*.025,size*face*.5,size*face*(open?1:.84));
  }
  ctx.restore();

  // The cookie gets a grip on the boot and swings Santa over the glass.
  if(t>=2570){
    const [mx,my,mh,r]=track([2570,1,38,0,-40],[2760,-3,39,12,-40],
      [3100,5,41,14,-50],[3360,3,71,14,-66],[3520,-1,77,14,-70],
      [3710,-8,88,15,-96],[3860,-12,69,15,-66],[3960,-18,48,14,-20],
      [4120,-6,34,14,-40],[4320,-3,29,14,-30],[4490,-3,59,14,-70],
      [4730,-4,57,14,-69],[4950,-3,60,14,-70],[5090,-3,34,14,-15],
      [5260,5,48,14,4],[5540,9,75,13,-75],[6070,9,72,13,-48],
      [6300,9,53,13,-44],[6470,9,71,13,-38],[6800,9,72,13,-60]);
    if (t>=3490 && t<5140) {
      const grab=t>=3770 && t<=5090;
      const targetX=grab?sx+h*(Math.cos(rad(turn))*(p===4?-.24:.27)-Math.sin(rad(turn))*.4):mx;
      const targetY=grab?sy-h/2+h*(Math.cos(rad(turn))*.4+Math.sin(rad(turn))*(p===4?-.24:.27)):my-4;
      const dx=targetX-(cx-size*.35),dy=targetY-cy;
      ctx.save();ctx.translate(targetX,targetY);
      ctx.rotate(Math.atan2(dy,dx));
      ctx.scale(Math.max(.5,Math.hypot(dx,dy)/40),1);
      body(16,-17,6,12);
      ctx.restore();
    } else body(9,mx,my,mh,r,true);
    body(9,cx+size*.335,cy+size*(t<3690?.25:.16),mh,t<3690?43:24);
  }
  for (const [hit,w] of [[1000,8],[1710,10],[4450,29],[5010,22]]) {
    const dt=t-hit;
    if(dt<0||dt>=350) continue;
    const u=dt/350;
    const z=Math.sin(Math.PI*Math.pow(u,.72));
    if(w>10) body(10,g,surface+7,w*z);
    else for(const sign of [-1,1]) body(10,g+sign*9,surface+3,w*z,sign*11);
  }
}

export const santa = {
  longlegs:{duration:6900, paint:longlegs, cues:[
    [240,'shoe_skip'],[690,'milk_clink'],[850,'milk_sip'],[1120,'milk_swallow'],
    [1260,'milk_cuff'],[1970,'milk_sip'],[2240,'milk_swallow'],[2350,'milk_knee'],
    [3050,'milk_sip'],[3400,'milk_swallow'],[3520,'milk_high'],[4630,'milk_skid'],
    [5190,'milk_split'],[5440,'milk_kick'],[5590,'milk_seat'],[5660,'milk_clink'],
    [6100,'crisp_bite'],[6430,'milk_hoho'],
  ]},
  dunk:{duration:6800, paint:dunk, cues:[
    [430,'milk_clink'],[970,'dunk_dip'],[1180,'dunk_lift'],[1690,'dunk_dip'],
    [1920,'dunk_lift'],[2220,'dunk_blink'],[2630,'dunk_paws'],[2870,'dunk_swell'],
    [3250,'dunk_thump'],[3680,'dunk_grab'],[3790,'dunk_flip'],[4450,'dunk_splash'],
    [4660,'dunk_blub'],[5000,'dunk_spurt'],[5140,'dunk_turn'],[5530,'milk_seat'],
    [5810,'dunk_drip'],[6190,'milk_hoho'],[6350,'dunk_chuckle'],
  ]},
};

