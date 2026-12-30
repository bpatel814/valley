import { crossing } from './flight.js';
import { ropeVisible } from './invitation.js';
import { lineOfPegs, ropeTop, pullGuide, PULL_PIXELS } from './plan.js';
import { giftTarget, bagAt, carrier, overRoof, festivalPlates } from './festival.js';
import { stamp } from './tag.js';
// All geometry here is in flight units. Paper, the door and sound stay DOM controls.
const pictures = {
  dada:'people/dada/kite-spool', ray:'people/rayna/kite-cheer',
  daddy:'next/kites/daddy-hold', flop:'people/daddy/looking',
  reach:'next/kites/rayna-reach', pull:'next/kites/rayna-pull', lean:'next/kites/rayna-lean',
  watch:'next/kites/rayna-watch', leaves:'next/kites/daddy-leaves', sheet:'next/kites/daddy-flop',
  rope:'next/kites/rope', peg:'next/kites/peg',
  spool:'january/firki',
  tag:'next/shop/tag',
  plate:'next/mandir/ba-receive', rayBite:'people/rayna/tasting',
  laddu:'january/tal-na-ladu',
  jalebi:'january/jalebi', undhiyu:'january/undhiyu',
  hiralba:'next/kites/hiralba-fly', ba:'next/kites/ba-fly',
  catch:'next/kites/hiralba-catch', bag:'next/kites/laddu-bag',
  sun:'home/sun', prayDada:'people/dada/namaste', prayBa:'people/ba/namaste',
  ishan:'people/ishan/kite-cheer', hWave:'people/hiralba/cheer', mWave:'people/mama/kite-cheer',
  ...Object.fromEntries(['ring','tuft','puff','knot','neighbor','neighbor-tall','dada-sheet','dada-dangle','dada-cloud','white'].map(k => [k,'next/kites/'+k])),
  chikki:'january/chikki', dadFly:'people/daddy/kite-cheer', tasting:'people/dada/tasting',
  ...Object.fromEntries(Array.from({length:6},(_,i)=>['patch'+i,'next/kites/patch-'+(i+1)])),
  cheer:'people/dada/kite-cheer', mama:'next/kites/mama-fly',
  veer:'people/veer/kite-cheer', bear:'next/party/bear-fly', hand:'ui/hand',
  nap:'next/party/bear-asleep',
  ...Object.fromEntries(['blue','green','orange','pink','red','yellow'].map(c => [c, 'january/patang-' + c])),
};
export async function loadArt() {
  const art = {};
  await Promise.all(Object.entries(pictures).map(async ([id, path]) => {
    const img = new Image();
    img.src = 'assets/art/final/' + path + '.webp';
    try { await img.decode(); art[id] = img; } catch { /* a missing pose must not block the door */ }
  }));
  return art;
}
const RED = '#c92d38', GOLD = '#ffda65', UMBER = '#673224';
const clamp = t => Math.max(0, Math.min(1, t));
export const between = (a,b,t) => [a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t];
export function picture(g, img, [x,y], h, lean = 0, feet = false) {
  if (!img?.width) return;
  const w = h * img.width / img.height;
  g.save(); g.translate(x,y); g.rotate(lean);
  if (feet) {
    g.fillStyle = '#782d2130'; g.beginPath(); g.ellipse(0,0,w*.42,h*.036,0,0,7); g.fill();
  }
  // WebKit can round a destination smaller than one unit down to zero.
  g.scale(w/img.width,h/img.height);
  g.drawImage(img, -img.width/2, feet ? -img.height : -img.height/2); g.restore();
}
function thread(g, a, b, color, width, sag = 0) {
  g.beginPath(); g.moveTo(...a);
  g.quadraticCurveTo((a[0]+b[0])/2,(a[1]+b[1])/2+sag,...b);
  g.lineWidth = width+.002; g.strokeStyle = UMBER; g.stroke();
  g.lineWidth = width; g.strokeStyle = color; g.stroke();
}
function ring(g, p, taut, art) {
  g.save(); g.translate(...p);
  const gleam = g.createRadialGradient(0,0,.018,0,0,.072);
  gleam.addColorStop(0,taut ? '#fffacf' : '#ffe284d0'); gleam.addColorStop(1,'#ffdc4800');
  g.fillStyle = gleam; g.fillRect(-.072,-.072,.144,.144);
  if (art?.ring) { picture(g,art.ring,[0,0],.069); g.restore(); return; }
  g.beginPath(); g.arc(0,0,.027,0,Math.PI*2);
  g.strokeStyle = UMBER; g.lineWidth = .013; g.stroke();
  g.strokeStyle = taut ? '#fff7ad' : '#f3bc69'; g.lineWidth = .007; g.stroke(); g.restore();
}
function pullHere(g, p, h) {
  g.save(); g.translate(...p);
  g.beginPath(); g.moveTo(0,.045); g.lineTo(0,h);
  g.moveTo(-.021,h-.025); g.lineTo(0,h); g.lineTo(.021,h-.025);
  g.strokeStyle = UMBER; g.lineWidth = .014; g.stroke();
  g.strokeStyle = '#fff5b2'; g.lineWidth = .008; g.stroke(); g.restore();
}

function herKite(room, at, h, lean = 0, id=room.s.active, mending=false) {
  const {g, art} = room;
  const patches = id === 'red' ? room.s.redPatches : room.s.kites.find(k=>k.id === id)?.patches || 0;
  g.save(); g.translate(...at); g.rotate(lean);
  picture(g,room.image(id),[0,0],h);
  for (let i=0; i<Math.min(patches+Number(mending),6); i++) {
    const x = (i%2 === 0 ? 1 : -1)*(.229-.048*Math.floor(i/2))*h;
    const y = Math.floor(i/2)*h*.082;
    if (art['patch'+i]) picture(g,art['patch'+i],[x,y],h*.21);
    else {
      g.fillStyle = ['#ffdf45','#42e8b7','#97dcff'][i%3];
      g.fillRect(x-h*.094,y-h*.09,h*.19,h*.18);
      g.save(); g.setLineDash([h*.023,h*.012]); g.lineWidth = h*.01; g.strokeStyle = UMBER;
      g.strokeRect(x-h*.074,y-h*.07,h*.15,h*.14); g.restore();
    }
  }
  g.restore();
}
const project = ({ hand }, [x,y]) => [x,hand[1]+(y-hand[1])*(hand[1]-.165)/.5];

// One loose kite rides in from the open sky. Two pulls get it onto
// her line, the third sends it home. Never add one per touch.
function stray(room,from,kite) {
  const {L,art,g,s} = room;
  const tugs = s.now.tugs || 0;
  const at = tugs === 0 ? [L.wide*.77,L.high*.165] :
    tugs === 1 ? [kite[0]-.136,kite[1]-.078] :
    between(from,kite,.58);
  if (tugs === 1) thread(g,at,kite,GOLD,.003,.028);
  picture(g,art[room.color],at,.102+tugs*.009,tugs===1 ? .46 : -.25);
}

// The string recoils on the broken side only. The paper keeps going.
function snap(room, from) {
  const {L, art, g, sky:s, age} = room;
  const lost = room.phase === 'lost', r = s.rival;
  const mine = project(L,s.kite), theirs = project(L,r?.kite || L.invite);
  const cross = crossing(from,mine,L.other,theirs)?.at || between(from,mine,.66);
  const found = room.s.now.found;
  const good = lost ? theirs : mine, loose = lost ? mine : found ? between(from,mine,.58) : theirs;
  const palm = rivalHand(L,r?.who);
  const winner = lost ? palm : from, loser = lost ? from : palm;
  const u = clamp(age/(lost ? 1.26 : 1.92)), recoil = clamp(age/.46);
  const comingHome = lost && age >= 1.26;
  if (r) neighbor(room,comingHome ? null : r.who);
  if ((r || found) && !comingHome && age < 2) {
    const down = lost ? between(good,palm,clamp((age-.81)/.45)) : between(good,L.launch,u*u);
    thread(g,winner,down,lost ? GOLD : RED,.005,.027*recoil);
    if (lost) picture(g,art[room.color],down,.116);
    else herKite(room,down,.145);
  }
  if (!found && recoil < 1) thread(g,loser,between(cross,loser,recoil),lost ? RED : GOLD,.004,.12*recoil);
  const to = lost ? [L.wide*.945,L.other[1]+.108] : [L.daddy[0],L.daddy[1]-.36];
  const p = between(loose,to,u);
  p[1] -= Math.sin(Math.PI*u)*.058;
  if (!room.still) p[0] += Math.sin(Math.PI*u)*Math.sin(4*Math.PI*u)*.083;
  const lean = room.still ? 0 : Math.sin(5*Math.PI*u)*.48;
  if (lost) {
    if (!comingHome) herKite(room,p,.145-.09*u,lean);
    else {
      const t = room.still ? 1 : clamp((age-1.26)/.3);
      const parent = room.s.mended ? art.leaves : art.mama;
      const at = [L.daddy[0],L.daddy[1]+.36*(1-t)];
      wall(room);
      picture(g,parent,at,.36,0,true);
      // Preview the repair in her hand. Only recover() records it.
      const [gx,gy] = room.s.mended ? [.08,.34] : [.07,.274];
      const knot = [at[0]+(gx-.5)*.36*(parent ? parent.width/parent.height : .68),at[1]-(1-gy)*.36];
      herKite(room,[knot[0]-.009,knot[1]-.068],.176,-.13,room.s.active,true);
    }
  } else {
    picture(g,art.flop,L.daddy,.35,0,true);
    room.prizeAt = room.grip?.prize ? room.grip.point : p;
    picture(g,art[room.color],room.prizeAt,.157,lean+.12);
    if (u === 1 && !room.grip) {
      const next = lineOfPegs(L,room.s.rope.goal)[room.s.rope.got.length];
      if (next) {
        const start = [p[0]+.071,p[1]-.041];
        const end = [next[0],next[1]-.064];
        g.save(); g.setLineDash([.007,.014]);
        thread(g,start,end,GOLD,.006,-.052); g.restore();
        if (!room.selected) picture(g,art.hand,[p[0]+.055,p[1]+.029],.097);
      }
    }
  }
}

function rivalHand(L,name,lean=0) {
  const [x,y] = name === 'bear' ? [-.054,-.094] : name === 'ba' ? [-.043,-.139] :
    ['mama','hiralba'].includes(name) ? [-.04,-.124] : [-.043,-.106];
  return [L.wide*.93+x*Math.cos(lean)-y*Math.sin(lean), L.other[1]+.104+x*Math.sin(lean)+y*Math.cos(lean)];
}
function neighbor(room,name,lean=0) {
  const {art,g,L} = room;
  const ledge = L.other[1]+.104;
  const roof = art[L.tall ? 'neighbor-tall' : 'neighbor'];
  const h = L.tall ? .231 : .18;
  picture(g,roof,[L.wide*.936,ledge+h*.47],h);
  // The open palms face left. Step to the right of the landing spot as
  // the kite approaches, and stay there through the handoff and wave.
  const receiving = name === 'catch' || name === 'hWave';
  let x = L.wide*.93;
  if (receiving) {
    const gap = giftTarget(L)[0]-carrier(L,room.sky.kite)[0];
    const step = room.still || room.phase === 'delivered' ? 1 : clamp((.315-gap)/.18);
    x += .021*step;
  }
  if (name) picture(g,art[name],[x,ledge],.17,lean,true);
}

function pegs(room) {
  if (!ropeVisible(room.s)) return;
  const { g, L, art, s:{rope:{goal,got}}, phase } = room;
  const pegs = lineOfPegs(L,goal), a = pegs[0], b = pegs.at(-1);
  if (phase === 'falling' && !got.length && !room.still && room.age < .9) {
    const u=clamp(room.age/.9);
    const start=L.tall ? [L.dada[0]-.029,L.dada[1]-.202] : [L.dada[0],L.dada[1]-.16];
    const end=between(start,b,u);
    thread(g,between(start,a,u*u),end,'#f3cf8a',.008,.036*u);
    picture(g,art.peg,end,.048,.18);
    return;
  }
  const w = b[0]-a[0]+.08;
  if (art.rope) picture(g,art.rope,[(a[0]+b[0])/2,ropeTop(L)+w*40/760],w*art.rope.height/art.rope.width);
  else thread(g,[a[0]-.04,a[1]],[b[0]+.04,b[1]],'#f3cf8a',.003,.022);
  const size = Math.min(.085,(b[0]-a[0])/(goal-1)*.95);
  for (let i=0;i<goal;i++) {
    const [x,y] = pegs[i], filled = i<got.length;
    const ready = !filled && i === got.length && phase === 'falling';
    if (ready) ring(g,[x,y],!!room.selected,art);
    if (filled && !room.lift) picture(g,art[got[i]],[x,y+size*.51],size,.06);
    if (art.peg) picture(g,art.peg,[x,y],.041,.045);
    else thread(g,[x,y-.014],[x,y+.014],'#ab692e',.007);
    g.save(); g.translate(x,a[1]+size+.073); g.scale(.001,.001);
    const radius = Math.min(29,(b[0]-a[0])*455/(goal-1));
    g.beginPath(); g.arc(0,0,radius,0,Math.PI*2);
    g.fillStyle = ready ? GOLD : '#fff3cf'; g.strokeStyle = '#ba692e'; g.lineWidth = 3;
    g.fill(); g.stroke();
    g.font = 'bold '+Math.round(radius*1.42)+'px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = filled ? RED : UMBER; g.strokeStyle = '#fff9de'; g.lineWidth = 2;
    g.strokeText(i+1,0,0); g.fillText(i+1,0,0); g.restore();
  }
}

function flyingFamily(room,from) {
  const {art,g,lift,grip,L} = room;
  const hand = lift.at;
  thread(g,from,hand,RED,.005,.027);
  const bunch = lift.balloons();
  for (const {p} of bunch) thread(g,hand,p,GOLD,.002,.008);
  for (const {color,p} of bunch) picture(g,art[color],p,.101,-.08);
  const person = lift.state.who === 'bear' ? art.bear : lift.state.who === 'daddy' ? art.dadFly : art['dada-dangle'];
  g.save(); g.translate(...hand); g.rotate(room.still ? 0 : lift.lean || 0);
  thread(g,[-.026,0],[.025,0],GOLD,.004);
  picture(g,person,[-.008,.106],.238); g.restore();
  const at = grip?.point || pullGuide(L,between(from,L.launch,.35));
  if (!lift.active || grip) {
    thread(g,from,at,RED,.004);
    ring(g,at,grip?.far > 70,art);
    if (!grip) pullHere(g,at,Math.max(.14,96/L.U));
  }
}

function wall(room) {
  const {g,art} = room;
  const lost = room.phase === 'lost';
  const lean = lost ? (room.still ? -.42 : .12-.54*clamp((room.age-1.26)/.38)) : .12;
  for (const {id,x,y,size} of room.wall) {
    if (lost && id === room.s.active) continue;
    if (id === 'new') picture(g,art.white,[x,y],size,lost ? lean : -.14);
    else herKite(room,[x,y],size*.91,lean,id);
  }
}

function company(room) {
  const {L,art,g,s,phase} = room;
  const tags = Object.entries(s.days).filter(([key,d])=>key!==s.last && d.tag).sort().slice(-4);
  if (room.today.cut || tags.length) {
    const x = L.wide*.178, y=L.high*.349;
    thread(g,[x-.08,y-.087],[x+.48,y-.09],GOLD,.004,.032);
    if (room.today.cut) {
      const tag = room.today.tag?.target === room.today.cut ? room.today.tag : null;
      picture(g,stamp(art,tag),[x,y],.179);
      room.choices.push({id:'tag',x,y});
    }
    tags.forEach(([,d],i)=>picture(g,stamp(art,d.tag),[x+.12+i*.099,y-.007],.139));
  }
  if (room.riders && phase === 'rest') {
    for (const [id,x,image,num] of [['daddy',.664,art.dadFly,7],['bear',.837,art.bear,8]]) {
      const p = [x*L.wide,L.floor-.057];
      picture(g,image,p,.244,0,true);
      g.save(); g.translate(p[0],p[1]+.037); g.scale(.001,.001);
      g.font = 'bold 54px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = RED; g.strokeStyle = '#fffbea'; g.lineWidth = 8;
      g.strokeText(num,0,0); g.fillText(num,0,0); g.restore();
      room.choices.push({id,x:p[0],y:p[1]-.085});
    }
  }
  if (phase === 'hold' && !s.now.retry) {
    const x = L.wide*.721, y = L.high*.362;
    thread(g,[x,y-.064],[L.wide,y-.125],GOLD,.004,.03);
    picture(g,art.peg,[x,y-.065],.04,.13);
    if (s.now.gift) {
      picture(g,art.white,[x,y],.118);
      room.choices.push({id:'bag',x,y});
      neighbor(room,'catch');
      return;
    }
    picture(g,art.bag,[x,y],.142);
    room.choices.push({id:'bag',x,y});
  }
  if (!room.today.ate && (s.launched || phase === 'rest' || room.plan.festival) && room.landing?.where !== 'far' && !s.now.retry) {
    const x = L.wide*.924, y = L.other[1]+.104;
    neighbor(room,null);
    picture(g,art.plate,[x,y],.216,0,true);
    if (room.plan.festival) {
      const plates = festivalPlates(L);
      const [first,last] = plates;
      // Ba holds the two dishes on one brass tray.
      g.save();
      g.lineCap='round';
      thread(g,[first.x-.048,first.y+.031],[last.x+.048,last.y+.031],GOLD,.009,.004);
      g.restore();
      for (const plate of plates) {
        picture(g,art[plate.food],[plate.x,plate.y],.087);
        room.choices.push(plate);
      }
    } else {
      const food = ['laddu','chikki','jalebi','undhiyu'][(s.visits-1)%4];
      ring(g,[x-.042,y-.078],true,art);
      picture(g,art[food],[x-.042,y-.078],.079);
      room.choices.push({id:'plate',x:x-.026,y:y-.1,food});
    }
  }
}

function uttarayan(room) {
  const {L,g,art,phase} = room;
  const sun = [L.wide*(L.tall ? .49 : .275),L.high*(L.tall ? .115 : .19)];
  picture(g,art.sun,sun,L.tall ? .098 : .129);
  for (let i=0;i<12;i++) {
    const x = L.wide*(.29+.052*i), y = .051+.032*(i%3);
    if (Math.hypot(sun[0]-x,sun[1]-y)<.092 || (L.tall && L.W < 500 && x>L.wide*.76)) continue;
    picture(g,art[['red','yellow','blue','green','pink','orange'][i%6]],[x,y],.027+.009*(i%3),.13*(i%4-2));
  }
  if (phase !== 'draw' && !room.greeting) return;
  const family = ['dadFly','mWave','veer','ishan','hWave',room.morning ? 'prayBa' : 'plate'];
  const rows = room.greeting ? 0 : Math.min(L.tall ? 2 : 1,Math.ceil(room.s.kites.length/3));
  const wall = rows ? Math.max(.07,46/L.U)+Math.max(.112,92/L.U)*(rows-.5) : 0;
  const short = !L.tall && L.H < 600;
  const h = L.tall ? .203 : short ? .174 : rows ? .134 : .215;
  const width = L.wide*(short ? .053 : .095);
  family.forEach((who,i)=>{
    const x = L.wide*(short ? .687 : .425)+i*width;
    const y = L.floor-wall-(L.tall ? .107 : 0);
    picture(g,art[who],[x,y],h*(i===2 || i===3 ? .73 : 1),0,true);
  });
}

function gift(room,kite) {
  const {L,g,art,sky,settling} = room;
  const to = giftTarget(L);
  const hanging = room.grip?.lowered || [kite[0],kite[1]+.131];
  const bag = room.phase === 'fly' ? between(hanging,to,settling || room.bounce || 0) : [kite[0]+.116,kite[1]-.079];
  // Guide the last stretch of string down the palm side of her glasses,
  // even when a wide phone lets the kite fly past her. Keep the real
  // finger position for the pause and hit test.
  const clearance = Math.max(0,Math.abs(bag[1]-to[1]+.03)-.087);
  if (room.phase === 'fly') bag[0] = Math.min(bag[0],to[0]+clearance*3);
  thread(g,kite,bag,'#faba52',.003);
  const ready = room.phase === 'fly' && !settling && overRoof(L,sky);
  if (ready) ring(g,[to[0]-.027,to[1]+.01],true,art);
  picture(g,art.bag,bag,.089);
  if (!room.grip && ready) {
    const [x,y] = bagAt(L,sky.kite);
    return y>to[1]-.19 ? [x-.1,y-.056] : [x-.025,y+.087];
  }
}

function landed(room) {
  const {L,art,g,landing:{where,who}} = room;
  const onRoof = where === 'far';
  const image = who === 'bear' ? 'bear' : who === 'daddy' ? 'dadFly' :
    where === 'cloud' ? 'dada-cloud' : onRoof ? 'tasting' : 'dada-sheet';
  if (onRoof) {
    neighbor(room,image);
    picture(g,art.chikki,[L.wide*.89,L.other[1]+.022],.046);
  } else picture(g,art[image],L.daddy,.34,0,true);
}

function countKites(room) {
  const {g,L,art,tag} = room;
  const n = tag.target, guess = tag.result?.value;
  const shown = Math.min(99,Math.max(n,guess || 0));
  const cols = Math.min(10,shown), rows = Math.ceil(shown/cols);
  const gap = Math.min(.094,L.wide*.65/cols,(L.tall?.19:.13)*L.high/rows);
  for (let i=0;i<shown;i++) {
    const k = i%cols, row = Math.floor(i/cols);
    const x = L.wide*.5 + (k-(cols-1)/2)*gap;
    const y = L.high*(L.tall ? .135 : .075)+(row-(rows-1)/2)*gap;
    const color = i < n ? ['blue','green','orange','pink','yellow'][i%5] : 'white';
    g.globalAlpha = Number.isInteger(guess) && i>=guess ? .42 : 1;
    picture(g,art[color],[x,y],gap*.94);
  }
  g.globalAlpha = 1;
  picture(g,art.plate,[L.wide*(L.tall ? .82 : .877),L.floor],.33,0,true);
}

export function paint(room) {
  const { L, g, art, sky:s, phase, grip, age, opponent } = room;
  const { wide, high, tall, hand, dada, ray, daddy, launch, other } = L;
  g.clearRect(0,0,wide,high);
  room.choices = [];
  g.lineJoin = g.lineCap = 'round';
  if (phase==='tag') { countKites(room); return; }
  if (room.plan.festival) uttarayan(room);
  for (let i=0;i<Math.min(room.plan.festival ? 0 : 15,room.s.sky);i++) {
    const p = [wide*(.28+(i%8)*.065),Math.max(.071,high*(L.W < 720 ? .157 : .062))+.077*Math.floor(i/8)+.018*Math.sin(i)];
    picture(g,art[room.s.lifts.length ? ['blue','green','orange','pink','yellow'][i%5] : 'red'],p,.046,i%2?.16:-.1);
  }
  const hold = phase === 'hold', flop = phase === 'flop', flying = phase === 'fly';
  if (room.snack) {
    const food = room.today.food, y = L.floor-.034;
    // Stagger the morning crowd so each face has a gap in the front row.
    const back = y-.107;
    picture(g,art.mWave,[wide*.197,back],.316,0,true);
    picture(g,art.veer,[wide*.418,back],.226,0,true);
    picture(g,art.ishan,[wide*.65,back],.198,0,true);
    picture(g,art.hWave,[wide*.906,back],.312,0,true);
    picture(g,art.cheer,[wide*.081,y],.35,0,true);
    picture(g,art.dadFly,[wide*.778,y],.38,0,true);
    picture(g,art.plate,[wide*.535,y],.418,0,true);
    picture(g,art[food],[wide*.535,y-.208],.126);
    picture(g,food==='undhiyu' ? art.rayBite : art.ray,[wide*.292,y+.019],.33,0,true);
    const x=wide*.47;
    picture(g,art.spool,[x,y-.018],.114);
    ring(g,[x,y-.018],true,art);
    return;
  }
  const effort = grip ? clamp(grip.far / 130) : 0;
  const size = tall ? .38 : .335;
  const r = s.rival;
  const [pose, hx, hy] = effort > .8 ? ['lean',.931,.622] : effort > .3 ? ['pull',.898,.419] : ['reach',.944,.238];
  const who = (['lost','rest'].includes(phase) && art.watch) || art[pose] || art.ray;
  const from = [ray[0] + (hx-.5)*size*who.width/who.height, ray[1] - size*(1-hy)];
  const dadaH = tall ? .43 : .368;
  const tiptoe = room.s.rope.got.length*.007;
  const spool = [dada[0]-(tall ? .029 : .022),dada[1]-dadaH*(tall ? .47 : .45)-tiptoe];
  if ((room.lift?.state.who || room.landing?.who) !== 'dada') picture(g,room.morning ? art.prayDada : art.dada,[dada[0],dada[1]-tiptoe],dadaH,-tiptoe,true);
  if (['draw','fly','hold','flop'].includes(phase)) thread(g,spool,from,RED,.003,.044);
  picture(g,who,ray,size,0,true);
  if (room.greeting) {
    const kite = [wide*.55,high*.35];
    thread(g,from,kite,RED,.004,.05);
    herKite(room,kite,.29);
    return;
  }
  if (phase === 'rest' || hold) company(room);
  if (phase === 'draw') {
    wall(room);
    thread(g,from,room.studio.center,RED,.004,.037);
    if (!room.studio.spool.hidden) {
      const {at,sample,preview} = room.studio;
      thread(g,at,sample,RED,.004,.032);
      picture(g,preview,sample,.194,.18);
    }
    return;
  }
  if (hold) wall(room);
  if (phase === 'lift') return flyingFamily(room,from);
  if (phase === 'delivered') {
    const caught = age < .92 && !room.still;
    const [x,y] = giftTarget(L);
    thread(g,from,carrier(L,s.kite),RED,.005,.03);
    picture(g,art.dadFly,daddy,size*.98,0,true);
    neighbor(room,caught ? 'catch' : 'hWave');
    picture(g,art.laddu,caught ? [x,y-.012] : [x-.004,other[1]+.083],.052);
    herKite(room,carrier(L,s.kite),.145);
    pegs(room);
    return;
  }
  if (phase === 'rest') { landed(room); if (!room.riders) pegs(room); return; }
  if (phase === 'lost' || phase === 'falling') { snap(room,from); pegs(room); return; }
  const height = size*1.12;
  const ringAt = grip?.point || pullGuide(L,between(from,launch,.29));
  if (hold) {
    thread(g,from,ringAt,RED,.005,.05*(1-effort));
    thread(g,ringAt,launch,RED,.005,.082*(1-effort));
    picture(g,art.daddy,daddy,height,0,true);
    if (effort < 1) pullHere(g,ringAt,Math.max(.08,(PULL_PIXELS-(grip?.far || 0))/L.U));
  }
  if (flop) {
    const p = between(launch,[daddy[0],daddy[1]-size*.89],clamp(age/.22)**2);
    thread(g,from,p,RED,.004,.145);
    // Hold his complete pose until the kite actually covers his face.
    picture(g,age < .22 ? art.daddy : (art.sheet || art.daddy),daddy,height,0,true);
    herKite(room,p,.197,.18);
  }
  if (hold && room.loose && room.s.now.tugs) stray(room,from,launch);
  if (hold) {
    if (room.s.now.gift) gift(room,launch);
    herKite(room,[launch[0],launch[1]-.022*effort],.207,-.1*effort);
  }
  if (flying) {
    const kite = between(launch,room.s.now.gift ? carrier(L,s.kite) : project(L,s.kite),clamp(age/.23));
    let bagHint;
    if (room.s.now.gift) { neighbor(room,'catch'); bagHint = gift(room,kite); }
    if (opponent && age > .35) {
      const pos = project(L,r?.kite || opponent.kite), warn = r?.phase === 'warn', yank = r?.phase === 'yank';
      const lean = warn ? .18 : yank ? .1 : 0;
      neighbor(room,r?.resting && r.who==='bear' ? 'nap' : opponent.who,lean);
      const palm = rivalHand(L,opponent.who,lean);
      thread(g,palm,pos,warn ? '#fff' : GOLD,.005*(1-.8*(r?.wear || 0)),r ? 0 : .025);
      if (r?.wear > .24) picture(g,art.knot,between(palm,pos,.262),.022,Math.atan2(pos[1]-palm[1],pos[0]-palm[0]));
      picture(g,art[room.color],pos,.116,warn ? .62 : -.14);
    }
    thread(g,from,kite,RED,.006*(1-.78*s.wear),r ? 0 : .035*(1-s.moving));
    if (!grip?.bag) thread(g,from,ringAt,RED,.004,.044*(1-effort));
    // He steps in front of the trailing string. Keep his head the same size
    // as when his arms were up, even as the line sinks back to the roof.
    picture(g,age < .45 ? art.daddy : art.flop,daddy,age < .45 ? height : size*.98,0,true);
    if (room.loose) stray(room,from,kite);
    herKite(room,kite,.145,room.still ? 0 : -s.spin*.29);
    if (bagHint) picture(g,art.hand,bagHint,.101);
    const p = r?.crossed && crossing(from,kite,rivalHand(L,r.who,r.phase === 'warn' ? .18 : r.phase === 'yank' ? .1 : 0),project(L,r.kite))?.at;
    if (p) {
      picture(g,art.puff,p,.034+.016*s.moving);
      if (r.wear > .48) picture(g,art.tuft,between(p,project(L,r.kite),.23),.029,.6);
      if (s.wear > .48) picture(g,art.tuft,between(p,from,.19),.036,-.54);
    }
  }
  pegs(room);
  // The first-time flyer reaches for this loop again. Keep it in the same
  // place even when a neighbour arrives. A white line means let go.
  if (flying && !grip && !(room.s.now.gift && overRoof(L,s)) && (!r || r.phase === 'rest') &&
      (!room.s.cuts || !s.worked || s.still > 1.2)) pullHere(g,ringAt,Math.min(PULL_PIXELS/L.U,Math.max(.17,112/L.U)));
  if (hold || (flying && !grip?.bag)) ring(g,ringAt,effort>=1,art);
  if (room.showHand) picture(g,art.hand,[ringAt[0]+.032,ringAt[1]+.058+.145*(room.still ? .65 : room.showHand)],.116);
}
