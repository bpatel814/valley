// Miniature foley for the picture stage. Keep these on the effects bus so
// muting, the category slider and the peak ceiling also apply to replays.
// Times in each gesture are seconds from the frame that starts the gesture.
export function endingSounds({ bend, noiseBurst, tone, voiced }) {
  const effects = {};
  function cue(key, gesture) {
    effects[key] = (t, out) => {
      const slide = (d, ms, hz, v = .48, type = 'sine') =>
        bend(t+d, out, hz.map((f,i) => [ms*i/(hz.length-1), f,
          i === 0 || i === hz.length-1 ? 0 : v*Math.sin(Math.PI*i/(hz.length-1))]), type);
      const note = (d,f,dur,v=.45,end=f) => tone({t0:t+d,f0:f,f1:end,dur,peak:v,out});
      const air = (d,dur,center,sweepTo,peak=.95,attack=.018,q=.85) =>
        noiseBurst({t0:t+d,dur,center,sweepTo,peak,attack,q,out});
      const throat = (d,dur,pitch,vowel,level=.45,pulse=0) =>
        voiced(t+d,out,{dur,pitch,vowel,level,pulse,attack:.02});
      const drops = (d,count,step,f) => {
        for(let i=0;i<count;i++){
          const pitch = f*(1+((i*7)%11)/9);
          slide(d+i*step,82,[pitch*.55,pitch,pitch*1.5,pitch*1.35],.31);
        }
      };
      gesture({slide,note,air,throat,drops});
    };
  }

  effects.cub_roar = (t,out) => call(t,out,'roar');
  cue('rooster_crow',({throat,air,slide})=>{
    // Three short calls, a catch of breath and the long falling note.
    for (const [d,dur,a,b,c] of [[0,.15,527,685,626],[.13,.19,635,855,750],
      [.32,.135,620,701,596],[.446,.22,635,946,861],[.64,.455,855,765,484]]) {
      air(d,.071,1900,2620,.48,.013);
      throat(d,dur,[a,b,c],[1850,2650],.31,26);
      slide(d,dur*990,[a*2,b*2,b*2,c*2],.085);
    }
  });
  cue('big_inhale', ({air,slide}) => {
    air(0,.29,600,2800,1.95,.14);
    slide(0,310,[320,435,535,735,845],.15);
  });
  cue('tiny_peep',({slide}) => slide(0,148,[1280,1620,2060,1790,1390],.52));
  cue('snuffle',({air,throat})=>{
    throat(0,.4,[227,174,249],[490,790],.45,17);
    air(0,.43,750,1380,1.1,.14);
    air(.46,.18,1650,920,.7);
  });
  cue('lick_sweep',({air,slide,drops})=>{
    air(0,.36,480,3000,1.7,.11);
    slide(0,355,[263,296,413,741,1010,980,1340],.22,'triangle');
    drops(.08,6,.044,425);
    air(.19,.14,1660,527,1.6,.076);
    slide(.31,80,[840,640,210,125],.49);
  });
  cue('lip_pop',({air,slide})=>{
    air(0,.064,2250,560,1.35,.004);
    slide(0,105,[1160,706,366,188,149],.65);
  });
  cue('wool_flap',({air,note})=>{
    air(0,.165,440,1730,1.68,.032);
    note(.02,192,.096,.46,93);
    air(.096,.091,1990,520,1.32,.009);
  });
  cue('fall_whistle',({slide,air})=>{
    slide(0,580,[1630,1580,1490,1210,921,692,431,260],.39);
    air(.16,.37,1970,650,1.14,.105);
  });
  effects.giggles = (t,out) => call(t,out,'laugh');
  cue('pan_clang',({note,air})=>{
    air(0,.08,3020,460,1,.003);
    for(const [f,a] of [[525,.42],[842,.33],[1533,.22],[2740,.12]]) note(0,f,.36,a);
  });
  cue('crisp_bite',({air,note})=>{
    for(const [d,f] of [[0,1880],[.038,4100],[.063,3240],[.112,2450]]){
      air(d,.065,f,950,1.34,.003,.54);
      note(d,f/5,.052,.24,163);
    }
  });
  cue('kiss_flight',({slide,air})=>{
    slide(0,345,[240,368,655,996,808,715,1040],.45);
    air(.027,.24,440,2100,1.2,.104);
  });
  cue('chick_call',({slide})=>{
    for(const [d,f] of [[0,1620],[.13,1970],[.31,1500]])
      slide(d,116,[f*.75,f,f*1.16,f*.8],.42);
  });
  cue('shell_split',({air,note})=>{
    for(const [d,f] of [[0,810],[.08,930],[.25,520]]){
      air(d,.096,f*3,590,1.25,.004,.5);
      note(d,f,.083,.47,f*.57);
    }
  });
  cue('captain_pipe',({slide})=>{
    slide(0,550,[871,1016,1510,1524,1502,1130,975,960,963],.4);
  });
  cue('sea_slosh',({air,drops})=>{
    air(0,.48,620,2390,1.25,.08);
    air(.12,.35,2110,420,1.1,.09);
    drops(.027,7,.061,430);
  });
  cue('sheet_swish',({air})=>{
    air(0,.32,485,2740,2,.097,.45);
    air(.12,.25,2350,460,1.9,.06,.6);
  });
  cue('boo_answer',({throat,slide})=>{
    throat(0,.49,[310,735,371],[1310,650],.41);
    slide(0,490,[336,467,728,653,536,417,368],.37);
  });
  cue('shoe_skip',({note,air})=>{
    for(const [d,f] of [[0,381],[.148,535]]){
      note(d,f,.1,.54,128); air(d,.086,1940,680,1.3,.005);
      note(d+.035,f*1.93,.055,.21,760);
    }
  });
  cue('soap_spin',({air,drops})=>{
    for(let i=0;i<3;i++) air(i*.162,.187,310+i*210,2300,1.35,.055);
    drops(0,9,.057,420);
  });
  cue('wet_shake',({air,drops})=>{
    for(let i=0;i<6;i++) air(i*.071,.091,i%2?710:1720,3140,1.5,.018);
    drops(.02,7,.063,710);
  });
  cue('heave',({throat,air})=>{
    throat(0,.36,[212,375,288],[690,940],.64);
    air(.12,.21,610,1950,1,.06);
  });
  cue('toy_click',({note,air})=>{
    note(0,978,.071,.5,390); air(0,.067,3610,650,1.3,.004);
    note(.072,610,.076,.36,259);
  });
  cue('mouse_chat',({slide})=>{
    slide(0,103,[1710,2060,1265],.4);
    slide(.126,175,[1640,1320,1980,1560],.42);
  });
  effects.chuckle = (t,out) => call(t,out,'laugh',.72);
  effects.baby_laugh = (t,out) => call(t,out,'laugh',1.24);
  cue('magic_tap',({note,air})=>{
    air(0,.06,2850,800,1.1,.004);
    [688,1032,1376,2064].forEach((f,i)=>note(.055*i,f,.28,.47-i*.065));
  });
  cue('magic_tada',({slide,note})=>{
    slide(0,168,[301,384,412,532,601],.54,'triangle');
    for (const f of [523,659,784]) note(.14,f,.44,.37);
    note(.24,1568,.38,.21);
  });
  cue('sticky',({air,slide,drops})=>{
    air(.03,.084,1960,520,1.4,.006);
    slide(0,164,[122,263,545,206,90],.63);
    drops(.08,2,.046,320);
  });
  cue('rubber_pull',({air,slide})=>{
    slide(0,469,[201,237,320,265,339,315,582,558,690],.46,'triangle');
    air(.1,.37,760,1740,1.13,.19);
    slide(.41,116,[690,836,276,85],.64);
  });
  cue('cat_scamp',({air,note})=>{
    for(let i=0;i<8;i++){
      const d=i*.05;
      air(d,.047,2500,810,1.18,.008);
      note(d,310+i*33,.06,.38,180);
    }
  });
  cue('cat_zip',({slide,air})=>{
    slide(0,365,[153,176,255,374,599,986,1590],.53,'triangle');
    air(0,.32,550,2900,1.18,.12);
  });
  cue('cat_mew',({throat,slide})=>{
    throat(0,.5,[304,477,1060],[980,2100],.53);
    slide(0,530,[325,410,558,842,1080,941,812],.34);
  });
  cue('cat_binky',({slide,air})=>{
    for(const d of [0,.24]){
      slide(d,175,[325,666,890,1104,419],.46);
      air(d+.13,.09,1460,630,1.5,.005);
      slide(d+.14,89,[781,425,123],.56);
    }
  });
  cue('pig_board',({slide,air})=>{
    slide(0,440,[361,134,271,190,457,314,556,495,711,690,780],.6,'triangle');
    air(0,.26,580,2040,1.3,.085);
  });
  cue('pig_mud',({air,drops,slide})=>{
    air(0,.26,2800,346,1.6,.008,.47);
    slide(0,260,[372,215,125,91,72],.68,'triangle');
    drops(.088,7,.061,235);
  });
  cue('pig_wipe',({slide,air})=>{
    air(0,.35,440,3020,1.3,.09);
    slide(0,364,[330,410,563,505,784,1016,978,1120,893],.44,'triangle');
  });
  cue('pig_snort',({throat,air,drops})=>{
    for(const d of [0,.275]){
      throat(d,.235,[178,340,151],[1210,500],.65,34);
      air(d,.2,780,1540,1.2,.06);
      drops(d+.11,2,.047,290);
    }
  });

  cue('cloud_puff',({air,drops})=>{
    air(0,.35,510,2380,2.1,.075,.56);
    air(.12,.24,2250,460,1.7,.05);
    drops(.1,4,.062,790);
  });
  cue('float_away',({slide,air})=>{
    air(0,.63,430,3200,1.6,.26);
    slide(0,710,[305,330,404,541,693,940,1318,1890],.39);
  });
  cue('air_return',({slide,air})=>{
    slide(0,532,[1580,1480,873,476,362,338,470],.39);
    air(.05,.52,2190,730,1.44,.125);
  });
  cue('rubber_fill',({slide,air})=>{
    air(0,.45,580,2500,1.45,.17);
    slide(0,516,[167,207,289,250,417,540,496,683],.4,'triangle');
  });
  cue('raspberry',({throat,air})=>{
    throat(0,.68,[343,214,110],[1450,490],.57,24);
    air(0,.55,2290,530,1.57,.155);
    air(.41,.18,1830,620,1.52,.045);
  });
  cue('cookie_burp',({throat,air,slide})=>{
    throat(0,.59,[125,237,94],[600,1150],.65,32);
    throat(.04,.48,[182,304,122],[1440,605],.47,19);
    air(.08,.47,760,1920,1.27,.08);
    slide(.47,190,[153,102,94,162],.39);
  });
  cue('gulp',({slide,drops})=>{
    slide(0,233,[574,432,362,182,112,220,309],.66);
    drops(.06,2,.065,309);
  });
  cue('hoofbeats',({air,note})=>{
    for(const [d,f] of [[0,322],[.084,417],[.194,215]]){
      air(d,.065,2210,310,.96,.004);
      note(d,f,.11,.6,f*.82);
      note(d,f*2.41,.095,.33);
    }
  });
  cue('whinny',({throat,slide})=>{
    throat(0,.61,[537,975,385],[1820,1040],.49,12);
    slide(0,620,[490,967,1110,1008,788,823,608,686,435],.35);
  });
  cue('icing_squirt',({drops,air,slide})=>{
    drops(.04,4,.042,435);
    air(0,.235,1730,610,1.35,.064);
    slide(0,270,[427,689,738,575,227],.39,'triangle');
  });
  cue('wand_gliss',({note,air})=>{
    air(0,.31,730,2900,1.16,.12);
    for(const [i,f] of [587,740,880,1175,1480].entries()) {
      note(.053*i,f,.32,.31); note(.053*i,f*2.03,.14,.095);
    }
  });
  cue('froufrou',({air,note})=>{
    air(0,.17,520,3160,1.5,.054); air(.086,.16,2120,590,1.12,.04);
    note(.035,1175,.15,.22,1319);
  });
  cue('fairy_kick',({note,slide})=>{
    note(0,1397,.27,.41); note(.014,2093,.22,.2);
    slide(.05,281,[241,337,560,505,596],.4,'triangle');
  });
  cue('heel_tap',({air,note})=>{
    air(0,.046,2110,590,1.44,.004,.67);
    note(0,387,.081,.5,162); note(.05,741,.043,.23,426);
  });

cue('lens_snap',({air,note,slide})=>{
    air(0,.043,3280,620,1.4,.003); note(0,921,.071,.46,366);
    slide(.019,123,[1140,1710,1940,1510],.24);
  });
  cue('sleep_yawn',({throat,air})=>{
    throat(0,.46,[275,470,205],[1050,570],.42);
    air(.05,.38,450,1400,1.52,.19);
  });
  cue('pillow_snore',({throat,air,slide})=>{
    throat(0,.36,[114,192,265],[400,720],.44,23);
    air(0,.34,470,1920,1.44,.1);
    slide(.36,300,[789,987,1320,1020,946,735],.32);
  });
  cue('alarm_trill',({note})=>{
    for(let i=0;i<6;i++){
      note(i*.049,i%2?1318:988,.08,.32); note(i*.049,2110,.066,.13);
    }
  });
  cue('frizz',({air,slide})=>{
    air(0,.174,760,3710,1.68,.027);
    slide(0,230,[215,1030,571,770,590,650],.43,'triangle');
  });

cue('antler_jingle',({note})=>{
    for(const [d,f] of [[0,1640],[.032,1455],[.13,1890]]){
      note(d,f,.19,.24); note(d,f*1.68,.117,.12);
    }
  });
  cue('antler_grow',({slide,air})=>{
    air(.01,.17,630,1960,1.1,.055);
    slide(0,242,[280,431,774,643,735],.44,'triangle');
    slide(.067,196,[447,901,1018,905],.26);
  });
  cue('pine_rustle',({air,note})=>{
    for(let i=0;i<5;i++) {
      air(i*.073,.113,1830+i*180,390,1.4,.01,.7);
      note(i*.073,490-i*65,.056,.24,104);
    }
  });
  cue('tree_on',({note,air})=>{
    air(0,.046,2300,590,1.5,.002);
    for(const [i,f] of [784,988,1175,1568].entries()) {
      note(i*.049,f,.36,.25); note(i*.049,f*2,.14,.09);
    }
  });

cue('lion_bloom',({air,slide})=>{
    air(0,.29,420,3200,1.6,.06,.9); slide(0,281,[166,292,631,817,770],.34,'triangle');
  });
  cue('lion_bellow',({throat,air})=>{
    throat(0,.48,[124,291,148],[990,610],.68,31);
    air(.015,.45,540,1270,1.7,.084);
    throat(.12,.35,[143,172,84],[620,481],.36,25);
  });
  cue('kitten_ask',({throat,slide})=>{
    throat(0,.22,[650,941,740],[1810,1120],.35);
    slide(.02,243,[681,850,912,683,604],.31);
  });
  cue('velvet_scritch',({air})=>{
    for(let i=0;i<3;i++) air(i*.061,.067,2310,615,1.46,.007,.9);
  });
  cue('lion_purr',({air,throat})=>{
    throat(0,.4,[105,157,129],[510,385],.74,23);
    air(.058,.32,450,890,.78,.1);
  });
  cue('kitten_roar',({throat,air})=>{
    throat(0,.26,[303,660,314],[1020,1360],.44,24);
    air(0,.24,1170,2230,1.2,.043);
  });

cue('horn_glint',({note,slide})=>{
    slide(0,167,[420,747,1047,1568],.37);
    note(.069,1568,.32,.26); note(.081,2637,.235,.10);
  });
  cue('hoof_pair',({note,air})=>{
    for(const [d,f] of [[0,518],[.091,690]]) {
      note(d,f,.057,.47,f*.61); note(d+.015,f*1.9,.074,.18,f*.8);
      air(d,.041,2260,720,1.14,.004);
    }
  });
  cue('soap_blow',({slide,air})=>{
    air(0,.26,670,1820,1.12,.054);
    slide(.026,241,[435,608,732,801,612],.26);
  });
  cue('soap_pop',({air,slide})=>{
    air(0,.045,3620,880,1.44,.004);
    slide(0,95,[1460,898,310,159],.62);
  });
  cue('big_blow',({slide,air})=>{
    air(0,.42,2050,491,1.4,.084);
    slide(.01,390,[440,532,408,379,301,258,183],.42);
  });
  cue('gulp_in',({slide,drops})=>{
    slide(0,255,[253,711,327,221,558,705],.5);
    drops(.052,4,.042,598);
  });
  cue('bubble_tumble',({air,slide})=>{
    air(.08,.22,450,2190,1.42,.068);
    slide(0,390,[387,751,912,749,578,380,236],.39);
  });
  cue('nose_squish',({throat,air,slide})=>{
    air(0,.095,1330,440,1.49,.009);
    slide(0,169,[470,235,147,187],.52);
    throat(.08,.218,[319,551,339],[1240,780],.42,16);
  });
  cue('oar_lock',({note,air})=>{
    note(0,510,.067,.42,248); note(.028,680,.08,.27,430);
    air(.01,.06,2800,570,1.45,.004);
  });
  cue('oar_pull',({air,drops,throat})=>{
    air(0,.19,700,2280,1.8,.023);
    drops(.025,4,.042,514);
    throat(0,.17,[146,211,161],[770,1230],.55,17);
  });
  cue('oar_pride',({throat})=>{
    throat(0,.135,[245,275,316],[820,1430],.55);
    throat(.16,.34,[310,380,324],[1010,1570],.53);
  });
  cue('tub_fill',({drops,air,slide})=>{
    air(0,.5,480,1950,1.8,.2);
    drops(.12,7,.051,260);
    slide(.04,405,[280,556,1115,855,632],.36);
  });
  cue('duck_call',({throat,slide})=>{
    for(const d of [0,.215]) {
      throat(d,.185,[490,303,205],[1490,2260],.73,39);
      slide(d,178,[575,435,298,230],.24,'triangle');
    }
  });
  cue('duck_squirt',({air,drops,slide})=>{
    air(0,.42,3420,1250,2.15,.02);
    slide(0,335,[960,2080,1940,1490,1082],.38);
    drops(.12,6,.05,300);
  });
  cue('duck_sputter',({air,throat})=>{
    for(const d of [0,.071,.148,.25]) {
      throat(d,.078,[212,161,116],[450,761],.68,22);
      air(d,.067,1350,430,1.42,.009);
    }
  });
  cue('soap_whiskers',({drops,slide})=>{
    drops(0,6,.043,640);
    slide(.013,218,[185,468,1130,1340],.39);
  });
  cue('tub_hoho',({throat})=>{
    for(let i=0;i<3;i++)throat(.174*i,.158,[178,277-i*24,151],[480,843],.68);
  });
  cue('sack_step',({air,note})=>{
    air(0,.216,3300,380,1.55,.031);
    note(.035,333,.087,.55,104);
  });
  cue('sack_boing',({air,slide})=>{
    air(0,.12,450,1960,1.18,.04);
    slide(0,265,[349,158,571,331,702,497,686],.46,'triangle');
  });
  cue('sack_land',({note,air})=>{
    note(0,273,.144,.58,82);
    air(0,.145,1270,520,1.64,.007);
  });
  cue('roo_skip',({slide,air})=>{
    slide(0,273,[234,148,372,310,601,897,837],.56,'triangle');
    air(.042,.182,450,2880,1.41,.039);
  });
  cue('roo_land',({note,air})=>{
    note(0,285,.125,.64,102);
    note(.067,213,.126,.51,85);
    air(0,.188,980,346,1.67,.042);
  });
  cue('joey_peep',({slide})=>{
    slide(0,136,[1380,1940,1050,932],.4);
    slide(.133,167,[1217,1584,1960,1380],.36);
  });
  cue('sack_stretch',({air,throat})=>{
    air(0,.373,800,2300,1.65,.2);
    throat(0,.362,[284,340,440],[650,1430],.52,15);
  });
  cue('sack_launch',({air,slide})=>{
    air(.02,.32,322,2390,1.54,.041);
    slide(0,530,[189,443,950,1500,1830,1560,890,490,280],.42);
  });
  cue('pouch_catch',({note,air,slide})=>{
    note(0,234,.19,.67,85); air(0,.186,1300,280,2,.01);
    slide(.067,276,[232,441,202,429,287,329],.42);
  });
  cue('pouch_laugh',({throat})=>{
    for(let i=0;i<4;i++)throat(.124*i,.112,[389+i*13,540,390],[1080,1690],.59);
  });
  cue('stock_rustle',({air})=>{
    air(0,.14,530,2870,1.63,.055);
    air(.111,.15,1750,650,1.34,.064);
  });
  cue('kitty_peek',({slide})=>slide(0,245,[599,1223,1460,1150],.39));
  cue('box_wind',({air,note})=>{
    for(let i=0;i<5;i++){
      note(.07*i,880-70*i,.055,.42,240);
      air(.07*i,.048,2310,842,1.15,.003);
    }
  });
  cue('kitty_pop',({air,slide})=>{
    air(0,.095,1020,2450,1.07,.004);
    slide(0,176,[172,411,950,1510,1240],.58,'triangle');
  });
  cue('stock_creak',({slide,air})=>{
    slide(0,236,[188,412,386,519,501,640],.37,'triangle');
    air(0,.211,784,1600,1.13,.04);
  });
  cue('cat_stretch',({throat,slide})=>{
    throat(0,.519,[280,517,890],[912,1610],.53);
    slide(0,509,[285,330,410,535,705,950],.31);
  });
  cue('coil_twist',({slide})=>{
    slide(0,259,[612,1204,709,380,632,935],.4,'triangle');
  });
  cue('coil_thump',({note,slide,air})=>{
    note(0,230,.11,.54,86); air(0,.131,1520,550,1.21,.01);
    slide(0,187,[626,269,422,237,368,255],.4);
  });
  cue('coil_release',({slide,air})=>{
    slide(0,418,[178,714,258,912,519,617,993,834,886],.5,'triangle');
    air(.02,.19,380,2700,1.25,.048);
  });
  cue('coil_purr',({throat,air})=>{
    throat(0,.605,[170,195,150],[410,775],.6,24);
    air(.048,.475,800,500,1,.19);
  });
  cue('frost_hmm',({throat})=>throat(0,.38,[162,151,274],[460,893],.51));
  cue('frost_pose',({note,air})=>{
    air(0,.154,820,2360,1.37,.025); note(.075,489,.125,.44,174);
  });
  cue('frost_cap',({air,slide})=>{
    air(0,.18,2212,534,1.74,.019);
    slide(.08,113,[541,216,164,327],.53);
  });
  cue('frost_pick',({air,note})=>{
    air(0,.105,2200,880,.96,.008);
    note(.034,836,.124,.38,1430);
  });
  cue('frost_nose',({slide,throat})=>{
    slide(0,181,[639,1217,764,385,675],.46);
    throat(.083,.17,[223,357,271],[570,1630],.42);
  });
  cue('frost_tilt',({slide,air})=>{
    slide(0,206,[409,821,1024,910,644],.36);
    air(0,.19,881,1980,.97,.046);
  });
  cue('frost_drips',({air,drops})=>{
    air(0,.45,2400,569,1.67,.104);
    drops(.005,5,.092,426);
  });
  cue('frost_glug',({slide,air,drops})=>{
    slide(0,322,[1090,543,689,412,300,128,331,162],.51);
    air(.008,.295,1280,401,1.88,.059);
    drops(.196,4,.05,292);
  });
  cue('frost_heave',({throat,air})=>{
    throat(0,.526,[118,185,279],[642,993],.64,16);
    air(.26,.262,470,1370,1.24,.102);
  });
  cue('frost_back',({slide,air})=>{
    slide(0,242,[104,589,1138,838,1060],.47);
    air(0,.17,530,2550,1.2,.023);
  });
  cue('frost_chortle',({throat,drops})=>{
    for(let i=0;i<3;i++)throat(i*.149,.126,[186,302-i*23,163],[740,1210],.55);
    drops(.065,6,.065,665);
  });
  cue('basket_trudge',({note,air})=>{
    for(const d of [0,.245]) {
      air(d,.15,1340,430,1.53,.029); note(d,224,.108,.56,94);
    }
  });
  cue('basket_offer',({throat,slide})=>{
    throat(0,.216,[185,271,354],[807,1520],.52);
    slide(.27,172,[802,1660,1090,1023],.29);
  });
  cue('basket_tip',({air,slide})=>{
    air(0,.252,1160,3160,1.71,.071);
    slide(0,281,[243,578,740,646,430],.42);
  });
  for(const [kind,f] of [['one',462],['two',588],['three',692],['four',920]]){
    cue('sock_'+kind,({note,air})=>{
      for(const d of [0,.059]){
        note(d,d?f*1.29:f,.115,.48,d?f*1.36:f*.9);
        air(d,.083,2480,856,1.03,.013);
      }
    });
  }
  cue('sock_tap',({note,air})=>{
    for(let i=0;i<6;i++) {
      note(i*.075,i%2?892:610,.058,.44,239);
      air(i*.075,.053,2640,720,1.38,.003);
    }
  });
  cue('sock_launch',({slide,air})=>{
    slide(0,416,[342,676,951,1285,1063,610,239],.38);
    air(.05,.28,552,1570,1.33,.07);
  });
  cue('sock_catch',({slide,note})=>{
    note(0,236,.133,.59,90);
    slide(.03,108,[1290,829,411,367],.45);
  });
  cue('sock_wind',({air,slide})=>{
    for(let i=0;i<2;i++) {
      air(.186*i,.186,531,2860,1.44,.046);
      slide(.186*i,174,[438,900,1094,381,281],.34,'triangle');
    }
  });
  cue('sock_snap',({slide,air,throat})=>{
    air(0,.114,3450,920,1.88,.008);
    slide(0,156,[267,489,828,389,542],.5);
    throat(.075,.285,[214,393,319],[600,940],.49);
  });
  cue('sock_fizz',({slide,air})=>{
    slide(0,151,[1116,1662,1780,936],.4);
    air(0,.213,3410,1130,1.79,.046);
  });
  cue('sock_laugh',({throat})=>{
    for(let i=0;i<3;i++)throat(i*.146,.133,[219,325-i*19,171],[941,1578],.61);
  });
  // The little glass has a two-note ring in both scenes. The gulp is
  // followed by the stocking spring, higher with each new stripe.
  cue('milk_clink',({note,air})=>{
    air(0,.052,2660,720,1.2,.003);
    note(0,1290,.22,.48);note(.006,2150,.16,.21);note(.053,980,.17,.22);
  });
  cue('milk_sip',({slide,air})=>{
    air(0,.23,1390,3150,1.85,.073);
    slide(0,225,[482,587,685,835,916,1190],.35,'triangle');
    slide(.056,94,[390,520,780,970],.27);
    slide(.14,84,[480,760,891,823],.26);
  });
  cue('milk_swallow',({slide,air})=>{
    air(0,.09,1815,480,1.3,.005);
    slide(0,103,[860,590,306,204,186],.55,'triangle');
    slide(.052,101,[286,378,518,814],.48);
  });
  for(const [key,f,d] of [['milk_cuff',340,259],['milk_knee',445,295],['milk_high',580,409]]){
    cue(key,({slide,air})=>{
      const hz=[.83,.69,.94,1.45,1.96,1.77,1.43,1.55,1.51].map(p=>p*f);
      slide(0,d,hz,.54,'triangle');
      slide(.008,d,hz.map(p=>2*p),.23);
      air(0,d*.00062,690,2850,1.5,.057);
    });
  }
  cue('milk_skid',({slide,air})=>{
    air(0,.19,1360,2700,1.42,.049);
    slide(.035,142,[808,1426,1190,1246,835],.39);
  });
  cue('milk_split',({slide,air})=>{
    air(0,.36,780,2090,1.9,.103);
    slide(0,388,[611,887,1070,985,827,711,455,303,220],.49,'triangle');
  });
  cue('milk_kick',({slide,air})=>{
    air(0,.075,3500,560,1.57,.005);
    slide(0,122,[410,484,571,910,1214],.48);
    slide(.08,499,[930,1148,1340,1373,1306,1026,717,621],.31);
  });
  cue('milk_seat',({air,note,slide})=>{
    air(0,.161,1680,440,1.9,.006);
    note(0,358,.152,.53,126);
    slide(.032,160,[670,472,338,405,294],.41,'triangle');
  });
  effects.milk_hoho = (t,out) => call(t,out,'laugh',.82);
  cue('dunk_dip',({air,slide,drops})=>{
    air(0,.11,2480,590,1.39,.009);
    slide(0,126,[1280,829,492,312,244],.52);
    drops(.027,3,.037,580);
  });
  cue('dunk_lift',({air,slide})=>{
    air(0,.14,520,1910,1.2,.042);
    slide(0,139,[270,331,612,828,1100],.48);
    slide(.099,90,[531,828,1031,931],.36);
  });
  cue('dunk_blink',({slide})=>{
    slide(0,79,[650,966,1060,863],.54);
    slide(.09,113,[840,1278,1481,1346],.47);
  });
  cue('dunk_paws',({note,air})=>{
    for(const [d,hz] of [[0,710],[.085,986]]){
      air(d,.066,2380,790,1.28,.006);
      note(d,hz,.083,.48,hz*.5);
    }
  });
  cue('dunk_swell',({air,slide})=>{
    air(0,.303,610,2450,1.54,.092);
    slide(0,350,[346,441,595,820,747,511,315,237],.5,'triangle');
  });
  cue('dunk_thump',({air,note})=>{
    air(0,.127,1740,770,1.62,.007);
    note(0,452,.161,.54,129);note(.039,806,.113,.31,324);
  });
  cue('dunk_grab',({air,slide})=>{
    air(0,.086,2260,461,1.65,.004);
    slide(0,104,[675,1054,854,340],.49);
  });
  cue('dunk_flip',({air,slide})=>{
    air(0,.281,607,2720,1.72,.086);
    slide(0,316,[289,381,521,696,897,1210,1114],.52);
  });
  cue('dunk_splash',({air,drops,slide})=>{
    air(0,.236,3030,426,2.13,.008);
    air(.072,.278,670,2980,1.84,.058);
    slide(0,169,[912,611,342,235,290],.53,'triangle');
    drops(.023,7,.043,510);
  });
  cue('dunk_blub',({slide})=>{
    slide(0,102,[280,342,496,840],.5);
    slide(.118,126,[237,295,406,696],.49);
  });
  cue('dunk_spurt',({air,slide,drops})=>{
    air(0,.225,450,3150,1.96,.036);
    slide(0,185,[234,363,637,966,1455],.56);
    drops(.037,4,.052,427);
  });
  cue('dunk_turn',({air,slide})=>{
    air(0,.347,2380,540,1.7,.076);
    slide(0,375,[1087,957,844,689,480,320,210],.44);
  });
  cue('dunk_drip',({slide,note})=>{
    slide(0,112,[433,545,807,1204,1265],.48);
    note(.021,1560,.083,.15);
  });
  effects.dunk_chuckle = (t,out) => call(t,out,'laugh',1.28);
  return effects;
}


// Make a short, breathy, vowel-shaped call with irregular vocal pulses.
// Noise carries through the full call. A resonator pair follows the mouth
// opening, independently from the pitch. One cached buffer per call.
const calls = new WeakMap();
function call(t, out, kind, speed=1) {
  const ctx = out.context;
  if (!calls.has(ctx)) calls.set(ctx, new Map());
  const bank = calls.get(ctx);
  if (!bank.has(kind)) {
    const laugh = kind === 'laugh';
    const dur = laugh ? .48 : .74, rate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, Math.floor(rate*dur), rate);
    const wave = buffer.getChannelData(0);
    const resonator = width => {
      const r = Math.exp(-Math.PI * width / rate);
      let last = 0, prev = 0;
      return (x,hz) => {
        const w = 2*Math.PI*hz/rate;
        const sample = (1-r)*x*Math.sin(w) + 2*r*Math.cos(w)*last - r*r*prev;
        prev = last; last = sample;
        return sample;
      };
    };
    const low=resonator(180), mid=resonator(245), high=resonator(450);
    let phase=0, jitter=1, level=.8, peak=0;
    for (let i=0; i<wave.length; i++) {
      const s=i/rate, u=s/dur, beat=(s%.16)/.16;
      const gate=laugh ? Math.pow(Math.sin(Math.PI*beat),1.6) : Math.min(1,u*9)*Math.pow(1-u,.62);
      const open=laugh ? .7+.3*gate : Math.sin(Math.PI*Math.pow(u,.56));
      const pitch=laugh ? 315+110*gate+55*Math.sin(s*28) : 72+68*open+16*Math.sin(s*18);
      phase+=pitch*jitter/rate;
      if(phase>=1){
        phase-=1;
        jitter=1+(Math.random()-.5)*(laugh?.05:.6);
        level=.48+Math.random()*.52;
      }
      const glottis=phase<.44?Math.sin(phase*2*Math.PI/.44)*level:0;
      const x=glottis+(Math.random()-.5)*(laugh?.38:1.85);
      const value=low(x,280+open*(laugh?590:410)) + .67*mid(x,860+open*(laugh?700:370)) + .4*high(x,2350);
      wave[i]=value*gate;
      peak=Math.max(peak,Math.abs(wave[i]));
    }
    for(let i=0;i<wave.length;i++) wave[i]=Math.tanh(wave[i]*2.2/peak);
    bank.set(kind,buffer);
  }
  const node=ctx.createBufferSource();
  node.buffer=bank.get(kind);
  node.connect(out);
  if(node.playbackRate) node.playbackRate.value=speed;
  node.start(t);
  node.stop(t+(kind==='laugh' ? .48 : .74)/speed);
}
