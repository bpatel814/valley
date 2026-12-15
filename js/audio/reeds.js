// Foley for the name tags. Each note has a tiny rush of air before the two
// slightly separated reeds speak. Let the attack miss the pitch on the squat.
export function reedSounds({bend,noiseBurst,tone}) {
  const effects = {};
  function squeeze(key, hz, ms, entry, exit) {
    effects[key] = (t,out) => {
      noiseBurst({t0:t, dur:ms*.0008, center:520,sweepTo:1750, q:.85,attack:.026,peak:.78,out});
      tone({t0:t,f0:510,f1:172,dur:.065,peak:.36,attack:.004,out});
      for (const [partial,amp,type] of [[1,.32,'triangle'],[1.017,.15,'triangle'],[2,.166,'sine'],[3,.074,'sine']]) {
        const f=hz*partial;
        bend(t+.014,out,[[0,f*entry,0],[32,f*.975,amp],[ms*.39,f*1.01,amp*.96],
          [ms*.63,f,amp*.84],[ms*.86,f*exit,amp*.69],[ms,f*exit*.97,0]],type);
      }
    };
  }
  squeeze('loved_low',196,335,1.6,.79);
  squeeze('loved_up',392,366,.63,1.02);
  squeeze('loved_da',293.66,192,.85,.93);
  squeeze('loved_dee',493.88,245,.82,1.015);
  squeeze('loved_toot',587.33,345,.72,.84);
  // Slow sticky little foot, then the same sound follows an entire lap.
  effects.loved_creep = (t,out) => {
    noiseBurst({t0:t,dur:.26,center:570,sweepTo:1370,peak:1,attack:.06,out});
    bend(t,out,[[0,210,0],[86,380,.3],[181,410,.35],[217,605,.25],[232,741,.4],[281,220,0]]);
  };
  effects.loved_zoom = (t,out) => {
    noiseBurst({t0:t,dur:.47,center:630,sweepTo:2650,peak:1.4,attack:.19,q:.6,out});
    bend(t,out,[[0,150,0],[70,210,.26],[164,443,.4],[207,570,.33],[260,921,.27],
      [282,471,.39],[390,183,.26],[510,156,0]],'triangle');
  };
  // Tiny answering hops inside the pouch. One large, one small, one very small.
  for(const [i,f] of [290,450,720].entries()){
    effects[['loved_bop','loved_bip','loved_bit'][i]]=(t,out)=>{
      bend(t,out,[[0,f,0],[27,f*.75,.43],[72,f*1.57,.45],[132,f*1.23,.36],[194,f*1.32,0]],'triangle');
      noiseBurst({t0:t,dur:.124,center:820,sweepTo:1840,peak:1,attack:.012,q:.72,out});
    };
  }
  // Petal wings opening a little quicker each time.
  effects.loved_petals = (t,out) => {
    for(const [i,d] of [0,.14,.26,.36].entries()){
      const f=[587,740,880,988][i];
      noiseBurst({t0:t+d,dur:.135,center:f,sweepTo:1420,peak:.048,attack:.045,q:.72,out});
      tone({t0:t+d,f0:f,f1:f*1.04,dur:.19,peak:.036,attack:.032,out});
    }
  };
  effects.loved_silk = (t,out) => {
    noiseBurst({t0:t,dur:.29,center:750,sweepTo:1480,peak:.097,attack:.107,q:.85,out});
    tone({t0:t+.035,f0:440,f1:660,dur:.26,peak:.063,attack:.11,out});
  };
  return effects;
}
