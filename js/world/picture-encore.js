const take0 = {
  drawing:'butterfly', id:'the-butterfly-out-snores-bear', play:'snorelift', who:'bear',
  title:'Who snores louder?',
  art:['riverlight/bear-sleep0','riverlight/bear-sleep1','riverlight/bear-sleep2',
    'riverlight/bear-sleep3','riverlight/bear-sleep4','riverlight/bear-sleep5',
    'riverlight/bear-wow','riverlight/bear-laugh','marks/bubble'],
  scene:{
    duration:6380,
    cues:[[310,'wool_flap'],[620,'big_inhale'],[1430,'snore'],[1660,'bubble'],
      [2110,'lip_pop'],[2690,'snuffle'],[2960,'bubble'],[3310,'lip_pop'],
      [3890,'tiny_peep'],[4280,'snore'],[4480,'stretch'],[5130,'soap_pop'],
      [5570,'shop_coilplop'],[5880,'snuffle']],
    paint({t,body,ink,track}) {
      // Bear's nose blows her butterfly out of bed. It comes back twice.
      if(t<3970) {
        if(t<1310) {
          const pose=t<390?1:t<640?2:t<1010?3:4;
          body(pose,...track([0,-85,97,57,0],[380,-20,97,64,0],
            [640,-20,97,62,0],[850,-21,97,70,-3],[1000,-20,97,65,0],
            [1180,-20,97,60,3],[1310,-17,98,54,12]));
        } else {
          const [h]=track([1310,54],[1450,60],[1660,62],[2000,59],
            [2630,59],[2910,62],[3250,59],[3970,60]);
          body(5,-13,97,h);
        }
        const [d]=track([1560,0],[1670,5],[1870,21],[2030,23],[2109,23],
          [2110,0],[2880,0],[3000,7],[3220,34],[3309,34],[3310,0]);
        if(d)body(9,7,74,d);
        ink(...track([0,0,47,73,0],[350,27,29,46,19],[640,32,41,42,-9],
          [970,14,25,38,-21],[1270,5,43,34,8],[1540,7,62,32,0],
          [1670,7,57,32,-5],[1870,7,41,32,4],[2109,7,39,32,-6],
          [2250,8,29,32,15],[2370,10,29,32,15],[2630,7,61,32,-4],
          [2860,7,62,32,0],[3000,8,55,32,8],[3220,7,28,32,-10],
          [3310,7,28,32,-8],[3470,27,17,34,28],[3590,38,28,35,38],
          [3780,38,67,36,23],[3910,33,84,36,0],[3970,33,84,36,0]));
        return;
      }
      // A tiny answering snore. This time the bubble is UNDER Bear.
      const [x,y,size,tilt]=track([3970,33,84,36,0],[4220,29,86,32,-16],
        [4510,17,83,38,-7],[4790,0,85,37,0],[5130,0,85,37,0],
        [5360,0,82,46,4],[5570,0,76,61,0],[5650,0,79,52,0],
        [5840,0,74,64,0],[6380,0,75,62,0]);
      ink(x,y,size,tilt);
      const [cx,cy,d]=track([4230,24,80,0],[4430,21,80,11],[4600,13,80,22],
        [4820,0,79,38],[5020,0,77,46],[5130,0,77,46]);
      if(t<5130&&d)body(9,cx,cy,d);
      const [bx,by,bh,a]=track([3970,-13,97,60,0],[4310,-13,97,60,0],
        [4430,-13,94,59,-5],[4600,-9,78,54,-13],[4820,0,44,41,-6],
        [5020,0,34,32,0],[5130,0,34,32,0],[5260,0,31,28,0],
        [5350,0,33,29,0],[5460,0,44,33,0],[5570,0,61,36,0],
        [5650,0,65,34,0],[5840,0,57,39,0],[6100,0,57,38,0],[6380,0,58,38,0]);
      body(t<4630?5:t<5220?7:t<5570?8:6,bx,by,bh,a);
    },
  },
};

const take1 = {
  drawing:'chellarfriend', id:'chellar-rides-his-own-snore',
  play:'snoozebubble', who:'chellar', title:'Chellar rides his own snore',
  art:['riverlight/cat-sleep6','riverlight/cat-sleep7','riverlight/cat-wow',
    'riverlight/cat-sleep1','riverlight/cat-sleep2','riverlight/cat-sleep3',
    'riverlight/cat-sleep4','riverlight/cat-sleep5','riverlight/cat-land',
    'gags/plays/yum5'],
  scene:{
    duration:6070,
    cues:[[410,'pillow_snore'],[1270,'lip_pop'],[1760,'sleep_yawn'],
      [2330,'pillow_snore'],[2780,'rubber_fill'],[3200,'slide_up'],
      [4070,'lip_pop'],[4280,'fall_whistle'],[4660,'shop_plop'],
      [5120,'purr'],[5530,'pillow_snore']],
    paint({t,body,ink,track}) {
      // The first poke wakes him. For the second, her cat has to
      // creep right up to the bubble again. No sound needed to guess it.
      const face=track([0,0,48,77,0],[480,29,56,52,-9],[920,29,56,52,-9],
        [1170,25,63,50,-14],[1270,22,64,51,-14],[1420,32,45,46,14],
        [1640,30,52,49,2],[2150,27,54,53,-7],[2650,27,61,53,-9],
        [3040,33,53,44,13],[3390,34,51,45,12],[3700,33,51,46,3],
        [3950,30,56,49,-7],[4070,27,57,50,-9],[4220,33,61,46,7],
        [4460,12,74,56,5],[4660,0,70,69,0],[4750,0,73,62,0],
        [4890,0,67,74,0],[5050,0,69,71,0]);
      ink(...face);
      if(t<1270){
        body(t<710?1:2,...track([0,-92,96,44],[420,-24,96,44],[770,-24,96,46],[1270,-24,96,44]));
        body(10,-4,82,track([450,0],[830,21],[1090,18],[1270,22])[0]);
      } else if(t<2260){
        body(t<1600?3:t<1760?4:t<2110?5:6,...track(
          [1270,-22,96,53],[1360,-23,90,65],[1520,-23,96,59],
          [1740,-23,96,57],[1910,-23,96,65],[2110,-23,96,58],[2260,-23,96,48]));
      } else if(t<4070){
        // As his second bubble hits the floor it lifts his chin,
        // then his paws. He sleeps through the entire ride.
        const [x,y,d]=track([2260,-6,83,0],[2500,-6,88,15],[2700,-10,96,26],
          [2910,-18,96,41],[3140,-21,96,51],[3400,-22,90,56],
          [3580,-21,87,56],[3820,-19,91,56],[4070,-20,88,56]);
        body(10,x,y,d);
        const [cx,cy,h,r]=track([2260,-23,96,44,0],[2580,-23,96,44,0],
          [2700,-24,93,43,-9],[2820,-24,82,42,-17],[2950,-22,64,38,-11],
          [3140,-21,51,35,0],[3400,-22,40,34,3],[3580,-21,38,34,4],
          [3820,-19,41,34,-4],[4070,-20,38,34,-5]);
        body(7,cx,cy,h,r);
      } else {
        // The ink slides underneath him. A last tiny snore stays put.
        const [cx,cy,h,r]=track([4070,-20,38,34,-5],[4210,-17,34,34,4],
          [4310,-14,33,34,8],[4430,-10,36,35,7],[4560,-4,44,36,3],
          [4660,0,55,37,0],[4750,0,61,31,0],[4890,0,51,36,0],
          [5060,0,54,35,0],[5520,0,54,35,0],[5800,0,54,37,0],[6040,0,54,35,0]);
        body(t<4180?7:t<4660?8:t<4910?9:t<5370?7:1,cx,cy,h,r);
        if(t>5530) body(10,17,43,track([5530,0],[5830,16],[6070,13])[0]);
      }
    }
  }
};

const take2 = {
  drawing:'fish', id:'the-fish-catches-chellar', play:'finflip', who:'chellar',
  title:'The fish catches Chellar',
  art:['riverlight/cat-sit','riverlight/cat-crouch','riverlight/cat-leap',
    'riverlight/cat-wow','riverlight/cat-land','riverlight/cat-laugh',
    'riverlight/splash','riverlight/drops'],
  scene:{
    duration:5760,
    cues:[[420,'sea_slosh'],[900,'meow'],[1310,'cat_zip'],[1650,'splash'],
      [2130,'shop_hmm'],[2560,'shop_coil'],[2830,'spring'],[3230,'fall_whistle'],
      [3600,'shop_plop'],[3780,'splash'],[4140,'cat_binky'],[4850,'splash'],[5140,'purr']],
    paint({t,body,ink,track}) {
      // A pounce, a miss... and two wet ears waiting for a ride.
      const spray=(hit,x,y,size)=>{
        const u=(t-hit)/610;
        if(u<0||u>=1)return;
        if(u<.7)body(7,x,y,size*Math.sin(Math.PI*u/.7));
        for(const s of [-1,1])body(8,x+s*size*(.12+.55*u),y-size*(2.5*u-2.45*u*u),
          .31*size*Math.sin(Math.PI*u),s*(u*53-26),s<0);
      };
      if(t<2300) {
        ink(...track([0,0,47,83,0],[420,25,67,57,-9],[750,22,55,57,8],
          [1120,21,61,57,-3],[1310,25,65,56,16],[1510,13,82,51,-35],
          [1690,-19,83,50,11],[1950,-34,72,46,0],[2180,-34,72,46,0],
          [2300,-33,72,51,-8]),.5,.5,t>=2180);
        const p=t<910?1:t<1310?2:t<1650?3:t<2010?5:4;
        body(p,...track([0,-74,95,46,0],[420,-33,96,48,0],[900,-31,96,50,0],
          [910,-30,96,39,0],[1180,-30,96,37,0],[1309,-32,96,33,0],
          [1310,-30,94,42,-12],[1440,-10,65,42,3],[1500,0,63,42,18],
          [1580,12,73,42,36],[1649,21,93,41,45],[1650,24,97,37,0],
          [1740,24,97,31,0],[1870,24,97,37,0],[2010,24,97,40,0],
          [2160,23,97,49,0],[2300,23,97,46,0]),t>=2010);
        spray(1650,24,99,36);
        return;
      }
      // Tail scoops under the kitten. It takes a beat to bend, then lets go.
      const [x,y,h,a]=track([2300,-33,72,51,-8],[2460,-20,79,61,18],
        [2660,3,84,71,5],[2780,12,83,78,-6],[2890,14,65,81,-21],
        [3120,6,76,83,1],[3380,1,70,83,5],[3600,0,72,83,0],
        [3700,0,81,82,0],[3830,0,70,83,0],[4050,-7,74,83,0],
        [4160,-12,78,83,0],[4310,-5,53,78,-74],[4500,0,43,74,-180],
        [4690,5,52,78,-286],[4850,12,77,83,-360],
        [4940,12,80,83,-360],[5140,6,70,86,-363],[5400,1,74,86,-360],[5760,1,73,86,-360]);
      if(t<3600) {
        body(t<2840?4:6,...track([2300,23,97,46,0],[2460,23,97,46,0],
          [2660,20,72,41,-6],[2780,20,69,38,-7],[2910,14,43,38,-9],
          [3050,8,31,33,-5],[3180,6,30,30,0],[3310,5,33,31,4],
          [3460,6,42,34,3],[3600,7,54,38,0]),true);
      } else {
        // After the solo toss they do a full loop together. Rotate their
        // common centre of mass, keeping paws pinned to the fish's back.
        const r=a*Math.PI/180;
        const height=track([3600,34],[3710,30],[3910,39],[4160,34],[4500,32],
          [4850,37],[4940,31],[5140,42],[5360,40])[0];
        const dy=h*.22;
        body(t<3790||t>=4850&&t<5080?5:t<4160?4:6,
          x+7*Math.cos(r)+dy*Math.sin(r),y+7*Math.sin(r)-dy*Math.cos(r),height,a);
      }
      ink(x,y,h,a,.5,.5,true);
      spray(3710,0,99,26);
      spray(4850,12,99,33);
    },
  },
};

const take3 = {
  drawing:'house', id:'the-mouse-takes-the-house', play:'movingday',
  who:'chellar', title:'The mouse takes the house',
  art:['gags/plays/pursuit1','gags/plays/pursuit2','gags/plays/pursuit3',
    'gags/plays/pursuit4','gags/plays/pursuit5','gags/plays/pursuit6',
    'gags/plays/nanny1','gags/plays/nanny2','gags/plays/nanny3',
    'gags/plays/nanny4','riverlight/cat-land'],
  scene:{
    duration:5530,
    cues:[[360,'squeak'],[670,'cat_scamp'],[1120,'shop_pick'],[1390,'cat_mew'],
      [1890,'shop_hmm'],[2260,'shop_thunk'],[2650,'heave'],[2910,'slide_up'],
      [3270,'cat_zip'],[3410,'spring'],[3840,'shop_plop'],[4010,'toy_click'],
      [4390,'mouse_chat'],[4730,'giggles'],[5010,'squeak']],
    paint({t,body,ink,track}) {
      // A tiny mouse dives through her door. Chellar listens at the step.
      if(t<1200) {
        const [x,y,h]=track([285,-70,96,23],[890,6,96,23],[1040,20,96,18],
          [1140,26,94,10],[1200,26,94,0]);
        body(7,x,y-Math.abs(Math.sin((t-285)/52))*4,h);
      }
      if(t<1160) body(2,...track([580,-86,91,34,-4],[775,-55,88,34,3],
        [865,-44,96,34,6],[1000,-31,87,34,-8],[1160,-23,97,34,0]));
      else if(t<3260) {
        const pose=t<1400?1:t<1950?5:t<2880?1:5;
        body(pose,...track([1160,-21,97,30,0],[1250,-17,97,26,0],[1399,-18,97,30,0],
          [1400,-21,97,44,0],[1600,-18,97,46,7],[1949,-18,97,46,7],
          [1950,-16,97,30,0],[2210,-12,97,30,0],[2260,-11,97,27,0],
          [2350,-17,97,30,0],[2730,-17,97,30,0],[2879,-19,97,25,0],
          [2880,-21,97,46,0],[3010,-24,94,49,-7],[3150,-24,97,46,0],
          [3260,-24,97,41,0]));
      } else if(t<3840) {
        // Chellar sails through the empty spot underneath the moving house.
        body(t<3550?3:4,...track([3260,-23,93,24,-5],[3430,-7,86,24,0],
          [3549,7,85,24,3],[3550,9,85,35,5],[3670,22,87,35,16],[3840,35,97,35,0]));
      } else {
        const pose=t<4230?11:t<4730?5:6;
        body(pose,...track([3840,35,98,26,0],[3910,34,98,23,0],[4050,34,98,29,0],
          [4229,34,98,29,0],[4230,32,98,44,0],[4380,32,98,47,-5],[4700,32,98,46,0],
          [4730,28,98,35,0],[4820,28,94,39,4],[4950,28,98,35,0],
          [5070,28,94,38,4],[5220,28,98,36,0]),t>=4230);
      }
      if(t<2260) {
        ink(...track([0,0,87,76,0],[425,26,97,59,0],[1100,26,97,59,0],
          [1140,26,97,60,3],[1250,26,97,59,0],[2190,26,97,59,0],[2260,26,97,59,-5]),.5,1);
        return;
      }
      // The mouse takes the WHOLE house. The roof lags the carrier on takeoff,
      // then settles with two smaller bobs as the mouse turns to show Chellar.
      const [mx,my,mh,r]=track([2260,26,97,8,-5],[2400,26,97,16,4],
        [2570,26,97,14,0],[2710,26,97,12,-3],[2900,26,97,32,4],
        [3010,26,97,28,-2],[3170,26,97,30,0],[3340,25,97,24,6],
        [3510,14,63,23,9],[3620,3,54,22,6],[3690,-5,54,22,0],
        [3810,-16,63,23,-7],[4010,-29,98,27,-8],[4070,-29,98,21,5],
        [4190,-29,98,30,-3],[4340,-29,98,29,0],[4390,-29,98,29,0],
        [4520,-29,95,31,6],[4670,-29,98,29,0],[5010,-29,98,29,0],
        [5100,-29,95,31,4],[5220,-29,98,29,0]);
      const mouse=t<2890?10:t<3340?9:t<4390?7:8;
      body(mouse,mx,my,mh,0,mouse===7||mouse===8);
      const [size]=track([2260,59],[2900,53],[3340,53],[3580,29],[3710,29],[4010,51],[4190,54]);
      ink(mx,my-mh*.91,size,r,.5,1);
    },
  },
};

const take4 = {
  drawing:'partycake', id:'the-cake-blows-dada-onto-the-frosting',
  play:'topper', who:'dada', title:'The cake blows back!',
  art:['gags/plays/air1','gags/plays/air2','gags/plays/air3','gags/plays/air4',
    'gags/plays/sputter4','gags/plays/sputter5','gags/plays/sputter6',
    'gags/plays/belch5','gags/plays/belch6','riverlight/bear-sit',
    'riverlight/bear-wow','riverlight/bear-laugh','gags/plays/yum2'],
  scene:{
    duration:5360,
    cues:[[460,'shop_hmm'],[780,'big_inhale'],[1120,'whoosh'],[1640,'tiny_peep'],
      [2120,'big_inhale'],[2710,'air_return'],[2940,'slide_up'],[3450,'fall_whistle'],
      [3820,'shop_plop'],[4280,'shop_cherry'],[4650,'chuckle']],
    paint({t,body,ink,track}) {
      // One space left beside Bear. Keep both seats fixed to her frosting,
      // even as the cake takes a breath and rocks back on its base.
      const [x,y,s]=track([0,0,51,85],[470,-23,63,69],[1140,-23,63,69],
        [1300,-28,67,61],[1440,-26,65,65],[1610,-23,63,69],
        [2110,-23,63,69],[2440,-25,66,63],[2660,-25,68,59],
        [2790,-22,59,76],[3030,-19,60,75],[3450,-6,56,83],[3820,0,54,87],
        [3900,0,58,79],[4030,0,52,89],[4190,0,54,87]);
      ink(x,y,s);
      const seat=y-.045*s, left=x-.226*s, right=x+.226*s;
      body(t<2180?10:t<3860?11:12,left,seat,.32*s*track([90,0],[390,1.12],[500,1],[3780,1],
        [3900,.89],[4040,1.06],[4180,1],[4660,1],[4760,1.1],[4890,1])[0]);
      if(t<2680) {
        const pose=t<1080?1:t<1600?2:t<2150?3:t<2440?1:4;
        body(pose,...track([0,69,97,72,3],[460,26,97,72,-4],[750,26,97,72,-4],
          [1030,30,97,78,4],[1130,24,97,71,0],[1420,21,97,68,-4],[1600,25,97,75,0],
          [2070,25,97,75,0],[2260,21,97,73,-5],[2440,23,97,70,1],[2680,23,97,68,3]));
        if(t>=1110 && t<1450){
          const u=(t-1110)/340;
          body(9,-3-30*u,48+5*u,15*Math.sin(Math.PI*u),0,true);
        }
      }
      // A tiny answering squeak. Silence. Then the whole cake inhales.
      if(t>1600 && t<3180) body(8,x,y+.238*s,track([1600,0],[1660,8],[1780,4],
        [2100,4],[2530,21],[2680,20],[2780,15],[3030,14],[3180,0])[0]);
      if(t>2690 && t<3030){
        const u=(t-2690)/340;
        body(9,x+9+55*u,y+16-33*u,26*Math.sin(Math.PI*u),-22);
      }
      if(t>=2680 && t<3820){
        // Travel back into the picture, feet first. Dada lands in miniature.
        body(t<2880?4:5,...track([2680,23,97,68,3],[2770,24,93,63,13],
          [2910,27,77,49,20],[3080,32,55,37,14],[3240,31,40,31,5],
          [3370,29,35,30,-2],[3490,27,34,30,-6],[3630,24,38,31,-5],
          [3740,22,46,32,-2],[3820,right,seat,33,0]));
      } else if(t>=3820){
        const h=s*track([3820,.327],[3900,.26],[4020,.35],[4170,.32],
          [4280,.32],[4340,.29],[4490,.32],[4660,.32],[4760,.34],[4880,.32])[0];
        body(t<4650?6:7,right,seat,h);
        // One last topping arrives a beat late.
        const [cx,cy,cr]=track([3890,33,-2,91],[4100,26,5,40],[4280,right,seat-h+3,0]);
        if(t>3890) body(13,cx,t<4280?cy:seat-h+3,14,t<4280?cr:track([4280,0],[4360,-18],[4480,9],[4600,0])[0]);
      }
    }
  }
};

const take5 = // A big stomp, a little splash. A little stomp...
{
  drawing:'rainboots', id:'the-smallest-duck-makes-the-biggest-splash',
  play:'duckstomp', who:'bear', title:'The smallest duck makes the biggest splash',
  art:['riverlight/bear-sit','riverlight/bear-reach','riverlight/bear-wow',
    'riverlight/bear-land','riverlight/bear-laugh','gags/plays/bathtime2',
    'riverlight/splash','riverlight/drops','gags/plays/yum6'],
  scene:{
    duration:5360,
    cues:[[420,'shop_plop'],[850,'stretch'],[1360,'sea_slosh'],[1730,'drip'],
      [2050,'duck_call'],[2500,'squeak'],[2850,'duck_squirt'],[2900,'slide_up'],
      [3450,'fall_whistle'],[3840,'shop_thunk'],[4260,'drip'],[4600,'chuckle'],[4930,'duck_call']],
    paint({t,body,ink,track}){
      const [bx,by,bh]=track([0,-71,96,43],[440,-32,96,48],[1100,-32,96,48],
        [1360,-32,94,49],[1510,-32,96,48],[2710,-32,96,48],[2870,-32,96,45],
        [3040,-35,96,50],[3800,-35,96,50],[3840,-35,97,41],[3970,-35,92,48],
        [4130,-35,96,47],[4530,-35,96,47],[4610,-35,93,48],[4750,-35,96,47],
        [4930,-35,94,48],[5110,-35,96,47]);
      body(t<940?1:t<1670?2:t<2860?1:t<3840?3:t<4130?4:t<4530?3:5,bx,by,bh);
      // The duck barely clears the floor. Hold for a beat after it lands.
      const [dx,dy,dh,da]=track([0,64,95,17,0],[440,34,95,17,0],[1450,34,95,17,0],
        [1720,34,95,17,0],[1800,37,94,17,13],[1960,36,95,17,0],[2120,36,95,18,-8],
        [2380,36,95,17,0],[2490,36,95,14,8],[2580,32,88,17,-5],[2630,30,87,17,0],
        [2740,27,96,15,-2],[2790,27,95,17,0],[2870,27,95,17,0],[3140,30,62,18,13],
        [3230,30,61,18,7],[3380,30,67,18,0],[3570,27,96,16,-7],[3690,26,95,18,0],
        [4760,26,95,18,0],[4930,24,90,19,-11],[5070,23,95,18,0]);
      if(t>=1360 && t<1660) body(7,4,98,18*Math.sin(Math.PI*(t-1360)/300));
      if(t>=2860 && t<3680) body(7,...track([2860,24,98,2],[3000,18,98,51],
        [3120,17,98,54],[3300,18,98,38],[3530,22,98,13],[3680,24,98,0]));
      body(6,dx,dy,dh,da);
      if(t>=1370 && t<1770){
        const u=(t-1370)/400;
        body(9,7+28*u,88-77*u+70*u*u,6,35-48*u);
      }
      if(t<3840){
        const boot=track([0,0,47,75,0],[420,3,77,49,0],[540,3,74,49,4],[670,3,77,49,0],
          [870,3,77,49,-7],[1070,3,42,49,-13],[1140,3,40,49,-8],[1240,3,48,49,2],
          [1360,3,77,49,0],[1440,3,73,49,4],[1570,3,77,49,0],[2250,3,77,49,0],
          [2430,3,76,49,11],[2800,3,76,49,11],[2860,3,77,49,0],
          [3020,-7,43,49,-46],[3190,-18,24,49,-99],[3320,-25,21,49,-138],
          [3450,-30,23,49,-165],[3670,-33,30,49,-185],[3810,-35,36,49,-179],
          [3840,-35,42,49,-180]);
        ink(...boot);
      } else {
        // Keep the cuff seated on Bear's crown through the bounce and laugh.
        ink(bx,by-bh+3,49,track([3840,180],[3950,168],[4100,185],[4300,178],
          [4530,178],[4630,171],[4760,180],[5020,176])[0],.5,.18);
      }
      for(const [start,x,s] of [[2890,12,1],[2970,9,-1]]){
        const u=(t-start)/630;
        if(u>=0&&u<1) body(8,x+s*24*u,85-152*u+170*u*u,16*Math.sin(Math.PI*u),s*33*u);
      }
      if(t>4000&&t<4360){
        const u=(t-4000)/360;
        body(9,bx+12,49+47*u*u,Math.min(6,28*u),0);
      }
    }
  }
};

const take6 = {
  drawing:'rainbow', id:'chellar-borrows-dadas-rainbow-moustache',
  play:'whiskers', who:'dada', title:'One moustache for two',
  art:['gags/plays/land2','gags/plays/land1','gags/plays/land3',
    'riverlight/cat-sit','riverlight/cat-crouch','riverlight/cat-reach',
    'riverlight/cat-wow','riverlight/cat-laugh'],
  scene:{
    duration:5100,
    cues:[[380,'slide_up'],[840,'lip_pop'],[1270,'shop_hmm'],[1710,'tiny_peep'],
      [2120,'toy_click'],[2310,'stretch'],[2900,'shop_pop'],[3430,'lip_pop'],
      [3810,'snuffle'],[4280,'chuckle'],[4540,'giggles']],
    paint({t,body,ink,track}) {
      // Dada tries to keep a perfectly straight face.
      const [x,y,h]=track([0,38,119,68],[490,20,98,84],[640,20,98,82],
        [840,20,98,82],[916,20,98,77],[1060,20,98,82],[2090,20,98,82],
        [2270,17,98,81],[2440,19,98,82],[2830,12,98,78],[2900,12,98,78],
        [3030,28,95,86],[3200,24,98,81],[4280,24,98,81],
        [4380,24,95,85],[4510,24,98,79],[4650,24,96,84],[4800,24,98,81]);
      const p=t<2120?1:t<3450?2:t<4280?1:3;
      body(p,x,y,h);
      // Registered just below the nose on each of the three painted faces.
      const nx=x-(p===3?.026:0)*h, ny=y-h*(p===1?.598:p===2?.571:.68);
      const [cx,cy,ch]=track([950,-72,98,29],[1290,-37,98,39],[1530,-37,98,39],
        [1720,-35,98,32],[1920,-31,98,31],[2110,-18,86,53],[2250,-18,88,53],
        [2440,-21,89,51],[2840,-38,98,48],[2900,-38,98,48],[3010,-39,90,45],
        [3210,-33,98,48],[3430,-33,98,48],[3500,-33,98,44],[3620,-33,98,48],
        [4540,-33,98,48],[4640,-33,94,50],[4770,-33,98,46],[4900,-33,98,48]);
      if(t>=950) body(t<1620?4:t<1920?5:t<2900?6:t<4540?7:8,cx,cy,ch);
      if(t<840) {
        ink(...track([0,0,48,78,0],[275,-8,39,68,-12],[505,3,24,52,9],
          [640,13,25,43,4],[840,20,49,36,0]));
        return;
      }
      const [twitch]=track([1180,0],[1260,-9],[1350,8],[1420,0],[3810,0],[3900,10],[3990,-7],[4090,0]);
      // The right end stays on his lip while the paw pulls the left end away.
      const [width,tilt]=track([840,36,0],[2120,36,0],[2270,40,-3],[2440,38,-2],
        [2830,48,-10],[2900,48,-10],[3000,30,9],[3170,37,-3],[3320,36,0]);
      ink(nx-(width-36)*.63,ny,width,tilt+twitch,.5,.08);
      if(t<2900) return;
      // A second, kitten-sized rainbow springs free. A long, serious look.
      const mx=cx+ch*(t<4540?.17:-.055), my=cy-ch*(t<4540?.49:.58);
      if(t<3430) ink(...track([2900,-17,55,8,0],[3040,-32,35,28,-128],
        [3140,-38,33,30,-210],[3260,-34,40,32,-302],[3430,mx,my,32,-360]),.5,.08);
      else ink(mx,my,32,-twitch,.5,.08);
    },
  },
};

const take7 = // Keep her rocket on its launch pad, looking up at the wrong astronaut.
{
  drawing:'rocketship',id:'dada-blasts-off-instead-of-the-rocket',
  play:'wrongastronaut',who:'dada',title:'Dada blasts off instead',
  art:['gags/plays/air1','gags/plays/frost1','gags/plays/air4',
    'gags/plays/land4','gags/plays/land5','gags/plays/land6',
    'gags/plays/breathe2','gags/plays/land1','gags/plays/land2','gags/plays/land3',
    'gags/plays/santa3','stories/moon','riverlight/star'],
  scene:{
    duration:5820,
    cues:[[430,'shop_plop'],[760,'stretch'],[1150,'tiny_peep'],[1490,'shop_hmm'],
      [1890,'big_inhale'],[2200,'slide_up'],[2760,'whoosh'],[3210,'toy_click'],
      [3680,'fall_whistle'],[4140,'shop_thunk'],[4690,'tiny_peep'],[5000,'spring'],[5400,'chuckle']],
    paint({t,body,ink,track}){
      const puff=(start,span,x,y,size,dx,dy)=>{
        const u=(t-start)/span;
        if(u>=0&&u<1) body(11,x+dx*u,y-dy*u,size*Math.sin(Math.PI*Math.sqrt(u)));
      };
      const sky=track([0,0],[2340,0],[2880,1],[3540,1],[4030,0])[0];
      if(sky>0){
        body(12,40,32*sky,27,5*Math.sin(t/240));
        body(13,-41,16*sky,11,-12);
        if(t<3210) body(13,7,36*sky,15,12);
        body(13,49,58*sky,8,15);
      }
      puff(1150,620,-24,96,10,22,9);
      puff(2090,490,-23,96,12,39,3);
      puff(2190,830,18,96,24,-7,13);
      puff(2260,690,23,97,22,17,6);
      puff(2310,510,19,80,13,-2,18);
      puff(2390,430,17,61,10,1,20);
      puff(4140,460,24,96,13,19,8);
      puff(4140,470,15,96,12,-17,10);
      // Two distinct preparations. Dada bends so close he catches the second puff.
      let star;
      if(t<2200){
        const pose=t<1350?1:t<1740?2:t<2090?1:3;
        body(pose,...track([0,66,97,55,2],[440,20,97,61,0],[1090,20,97,61,0],
          [1220,19,97,61,-4],[1350,20,97,68,0],[1690,20,97,68,0],
          [1750,15,97,61,-2],[2050,10,97,58,-6],[2090,19,97,64,0],[2200,19,97,59,0]));
      } else if(t<2940){
        body(t<2490?4:t<2770?5:6,...track([2200,19,97,65],[2350,19,89,67],
          [2520,18,61,59],[2700,16,20,45],[2810,15,-2,40],[2940,15,-2,40]));
      } else if(t<3600){
        // His hair combs a star out of the sky. Anchor it to the moving hairline.
        const u=(t-2940)/660;
        const x=-71+178*u, y=61-9*Math.sin(Math.PI*u);
        body(7,x,y,26);
        if(t>=3210) star=[x+4,y-18,15,12+u*38];
      } else {
        const [x,y,h]=track([3600,20,-1,32],[3710,20,5,36],[3870,20,23,44],
          [4010,20,55,54],[4140,20,97,64],[4141,20,98,48],[4240,20,92,56],
          [4390,20,97,53],[4940,20,97,53],[5260,20,97,53],
          [5410,20,94,55],[5560,20,97,53],[5670,20,95,54],[5790,20,97,53]);
        body(t<=4140?6:t<4580?8:t<5360?9:10,x,y,h);
        if(t<4140) star=[x+2,y-h+4,15,48];
        else star=track([4140,22,37,15,48],[4250,23,23,15,120],
          [4340,25,20,15,165],[4480,25,27,15,201],[4590,23,48,15,230],
          [4680,20,66,15,221],[4770,20,62,15,210],[4900,20,66,15,219],
          [5360,20,66,15,219],[5420,20,61,15,208],[5560,20,66,15,219],[5670,20,63,15,215],[5790,20,66,15,219]);
      }
      // A thoughtful lean, then her rocket finally flies one *tiny* hop.
      const shake=t>=730&&t<1150||t>=1850&&t<2090?Math.sin(t/21)*2:0;
      const [rx,ry,rh,ra]=track([0,0,49,76,0],[430,-26,73,52,0],[530,-26,70,52,0],
        [630,-26,73,52,0],[1090,-26,73,52,0],[1150,-26,70,52,-3],[1270,-26,73,52,0],
        [2090,-26,73,52,0],[2280,-26,73,52,0],[2620,-23,78,41,21],[2910,-27,80,37,1],
        [3120,-30,80,37,-12],[3480,-25,80,37,22],[3840,-25,80,37,22],
        [4140,-26,73,52,0],[4380,-26,73,52,0],[4920,-26,73,52,0],
        [5060,-24,62,52,8],[5130,-23,60,52,4],[5200,-22,62,52,0],
        [5340,-21,73,52,0],[5440,-21,71,52,-4],[5540,-21,73,52,0]);
      ink(rx,ry,rh,ra+shake);
      if(star) body(13,...star);
    }
  }
};

export const encore = {
  snorelift: take0.scene,
  snoozebubble: take1.scene,
  finflip: take2.scene,
  movingday: take3.scene,
  topper: take4.scene,
  duckstomp: take5.scene,
  whiskers: take6.scene,
  wrongastronaut: take7.scene,
};
