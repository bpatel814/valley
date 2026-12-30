import { GOODS, GUEST_IDS } from '../shop/plan.js';
import { THINGS } from '../shop/numbers.js';
import { capacity, quantity } from './economy.js';

const ask = (who,n) => ({who,n});
const trip = (good,...people) => ({good, people});
const first = [
  [trip('mango',ask('ba',4)),trip('apple',ask('veer',5))],
  [trip('banana',ask('dada',3),ask('veer',3))],
  [trip('honey',ask('bear',5)),trip('mango',ask('mama',4))],
  [trip('cookie',ask('ishan',5),ask('daddy',3))],
  [trip('roti',ask('hiralba',3),{...ask('dada',2),returns:2})],
  [trip('roti',ask('ba',4),ask('hiralba',4))],
];
export const openingGoods = ['mango','apple','banana','cookie','roti','honey','fish','carrot'];
export const sum = group => group.people.reduce((a,p)=>a+p.n,0);
export const target = s => sum(s.plan[0]) - quantity(s,s.plan[0].good);
export const guest = s => s.plan[0]?.people[0];
export const later = s => s.plan.slice(1).map(t=>t.good);
export const priority = s => Object.keys(s.shelf).filter(g=>quantity(s,g)>=3).sort((a,b)=>s.shelf[b]-s.shelf[a]);
const copy = x => JSON.parse(JSON.stringify(x));

// Earlier counters kept the individual slips but didn't track a high.
// A top-up, a tray answer and stock already on hand don't prove a sum.
export function bestOrder(s) {
  return s.best ?? s.slips.reduce((n,e)=>e.good!=='coin1' && !e.slips && e.help==='none' &&
    !e.erased && e.read===e.need && e.got===e.need ? Math.max(n,e.need) : n,0);
}

export function restAfter(s,t,rest=s.rest||0) {
  if (t.silent || t.wait) return rest;
  return t.barrow || sum(t)>Math.max(5,bestOrder(s)) ? 2 : Math.max(0,rest-1);
}

// Fit both opening stories and later orders to the same range. Keep
// everybody in a group, including a return or a promised customer.
export function fitOrder(s,t,rest=s.rest||0,ease=s.wrongFirst===2) {
  if (t.silent || t.barrow) return;
  const best=bestOrder(s);
  const easier=ease && !t.wait;
  const ceiling=Math.min(capacity(s),Math.max(5,best+(rest ? 0 : 2)));
  let n=Math.min(sum(t),ceiling);
  if (easier) n=Math.min(n,Math.max(t.people.length,(best||5)-2));
  while (sum(t)>n) t.people.reduce((a,b)=>a.n>=b.n?a:b).n--;
  if (t.box) t.box=10-n;
  if (easier || n>best) t.numerals=false;
}

function generated(s,level) {
  if (s.pins.length>=2) return [];
  const big = capacity(s)===20;
  const k = s.day-7;
  // Pinned shoppers keep their promises. For everyone else, use fresh
  // faces first, including Bear when yesterday's queue was unusually long.
  const free=GUEST_IDS.filter(w=>!['dada','chellar'].includes(w) && !s.pins.some(p=>p.who===w));
  const available=free.filter(w=>!s.last.includes(w));
  // The two extras can cover a long run of postponed customers.
  if (available.length<3) available.push(...['dada','chellar'].filter(w=>!s.last.includes(w) && !s.pins.some(p=>p.who===w)));
  if (available.length<3) available.push(...free.filter(w=>s.last.includes(w)));
  const face = i => available[(k+i)%available.length];
  const good = priority(s)[0] || s.feature || s.goods[(3*k+Math.floor(k/5))%s.goods.length];
  if (s.big.length===1 && s.boxSeen && s.jar>=20 && !s.limit && !s.pins.length &&
      bestOrder(s)>=6 && s.wrongFirst!==2) {
    s.limit=true;
    return [{...trip(good,ask(face(0),6)),limit:true}, {...trip(good,ask(face(1),6)),wait:true}];
  }
  // Bring back an earlier sum in a different order and picture. Alternate
  // those checks with a filled box, three shoppers and the long trips.
  if (s.big.length && (!s.boxSeen || (!s.pins.length && s.day%5===2))) {
    const gap=2+Math.floor(k/5)%5;
    return [{...trip(good,ask(face(0),gap)),box:10-gap},
      trip(s.goods.find(g=>g!==good),ask(face(1),big?8:4))];
  }
  if (!s.pins.length && level>=2 && s.day>=14 && s.day%5===4) return [trip(good,ask(face(0),3),ask(face(1),5))];
  if (!s.pins.length && level>=5 && s.day%5===3) return [trip(good,ask(face(0),2),ask(face(1),3),ask(face(2),4))];
  const a = 2+k%4, b = Math.max(2,Math.min(level<2?7:10,a+2+(k*7)%5)-a);
  const amounts = big && level>=4 ? [6+k%5,5+(k*3)%6] :
    level>=5 && k%3===1 ? [2,3,3+k%3] : k%2 ? [b,a] : [a,b];
  if (level===0 || s.pins.length) return [trip(good,ask(face(0),4+k%2)),
    trip(s.goods.find(g=>g!==good),ask(face(1),5-k%2))];
  return [trip(good,...amounts.map((n,i)=>ask(face(i),n)))];
}

export function planDay(s, level) {
  const d=s.day;
  s.best=bestOrder(s);
  const firstRide=s.big[1]?.day===d-1;
  let groups = firstRide ? [] : d<=6 ? copy(first[d-1]) : generated(s,level);
  if (d>6 && s.pins.length) groups=groups.slice(0,Math.max(1,3-s.pins.length));
  if (d>2 && d<=6 && level<2) for (const t of groups) {
    if (sum(t)>7) t.people[0].n -= sum(t)-7;
  }
  // Give a waiting visitor the first turn. Never schedule them twice.
  if (s.pins.length) {
    for (const t of groups) t.people=t.people.filter(p=>!s.pins.some(f=>f.who===p.who));
    // Rotate a long backlog in order. A customer who waits a second
    // time goes behind the other promises instead of crowding them out.
    const take=firstRide ? 1 : d<=6?s.pins.length:Math.max(0,3-groups.length);
    groups.unshift(...s.pins.splice(0,take).map(p=>({...trip(p.good,ask(p.who,p.n)),pinned:true})));
  }
  s.plan=groups.filter(t=>t.people.length);
  if (firstRide) {
    const held=[...s.pins.map(p=>p.who),...s.plan.map(t=>t.people[0].who)];
    const free=GUEST_IDS.filter(w=>!held.includes(w));
    const faces=[...free.filter(w=>!s.last.includes(w)),...free.filter(w=>s.last.includes(w))];
    let g=s.goods.find(g=>!quantity(s,g)) || s.goods[0];
    // In a very long queue there may be only one new face. Include
    // the first waiting shopper and carry the good they asked for.
    if (faces.length<2) {
      const due=s.plan.shift();
      g=due.good;
      faces.push(due.people[0].who);
      if (faces.length<2) faces.push(s.pins.shift().who);
    }
    s.plan.unshift({...trip(g,ask(faces[0],6),ask(faces[1],6)),barrow:true});
  }
  if (d>=5 && s.tinu && !s.met && !s.plan.some(t=>t.people[0].who==='tinu')) s.plan.push({...trip('carrot',ask('tinu',1)),silent:true});
  const built = s.big[0];
  if (built && built.day<d && !s.boxSeen) {
    // The table gets used its first morning, even when a waiting customer
    // comes first. Neither a return nor the quiet visit can be a box.
    const canPack=t=>!t.silent && !t.wait && !t.limit && t.people.length===1 &&
      !t.people[0].returns && t.people[0].n<10;
    const pair=s.plan.find(t=>!t.pinned && !t.barrow && t.people.length>1);
    if (pair) s.plan.splice(s.plan.indexOf(pair),1,...pair.people.map(p=>trip(pair.good,p)));
    const options=s.plan.filter(canPack);
    const item=options.find(t=>t.box) || options.find(t=>!t.pinned && t.people[0].who==='mama') ||
      options.find(t=>!t.pinned) || options[0];
    if (item) {
      item.box=10-sum(item);
      s.boxSeen=true;
    }
  }
  s.last=s.plan.flatMap(t=>t.people.map(p=>p.who));
  let rest=s.rest||0, ease=s.wrongFirst===2;
  for(const t of s.plan) {
    t.numerals=d>6 && level>=4 && d%4!==0 && !t.box && !t.silent && !quantity(s,t.good);
    if (t.barrow) t.numerals=false;
    fitOrder(s,t,rest,ease);
    if (!t.silent && !t.wait) ease=false;
    rest=restAfter(s,t,rest);
    t.scattered=level>=2 && !t.numerals && !t.box && !t.silent;
  }
  s.feature=null;
  s.offer = d>=5 ? THINGS.find(t=>!s.things.includes(t)) : null;
  s.smallToday=false;
  s.newGoods = d>=7 && (d-7)%3===0 ? GOODS.filter(g=>!s.goods.includes(g)).slice(0,2) : [];
  s.step='shut';
  s.draft=null;
  s.order=null;
  s.bag=0;
  s.salesToday=0;
  s.jarAtOpen=s.jar;
  s.returns=[];
  s.inDay=0;
}
