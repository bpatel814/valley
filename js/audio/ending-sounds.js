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
