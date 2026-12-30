import { makeLadder } from '../ladder.js';
import { go } from '../goes.js';
import { isMark } from './order.js';
import { capacity, quantity, available, buy, closeTray, sweep, spend, returnOne } from './economy.js';
import { openingGoods, guest, planDay, later, target, sum, bestOrder, fitOrder, restAfter } from './plan.js';

const plan = makeLadder({max:6}), count = makeLadder({max:5}), ten = makeLadder({max:5});
const localDay = () => {
  const date = new Date();
  return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
};
const keep = (arr,x,limit=60) => [...arr.slice(1-limit),x];

export function firstDay(shop={},numbers={}) {
  const skills = numbers.skills || {};
  // The float buys goods. Her old savings go straight to the jar, not
  // into earnings or the amount she saves on the first evening.
  const jar = numbers.bank || 0;
  const state = {
    v:1, day:1, seq:0, tray:10, till:0, jar, shelf:{}, goods:[...openingGoods],
    best:0, wrongFirst:0, rest:2,
    oldJar:{spent:jar,at:Date.now(),credited:true}, things:[...(numbers.things||[])],
    earned:0, served:shop.served||0, bags:[...(shop.bags||[])], sign:shop.sign||[], toys:shop.toys||[],
    big:[], pins:[], slips:[], choices:[], sales:[], events:[], prompted:{}, goes:{}, pairs:[],
    rec:{plan:plan.start(skills.join?.at),count:count.start(skills.count?.at),ten:ten.start(skills.ten?.at),numerals:{}},
  };
  planDay(state,plan.next(state.rec.plan));
  return state;
}

// An over-order can lock the float into goods for a later customer.
// Release only the shortfall, starting with stock beyond their request.
function freeFloat(s,t) {
  const waiting=s.plan.slice(1).filter(x=>x.good!==t.good);
  const reserved=new Map();
  for (const x of waiting) reserved.set(x.good,(reserved.get(x.good)||0)+sum(x));
  let short=target(s)-available(s);
  for (const [g,n] of Object.entries(s.shelf)) if (g!==t.good && !reserved.has(g)) short-=n;
  for (const extraOnly of [true,false]) for (const [g,n] of reserved) {
    while (short>0 && quantity(s,g)>(extraOnly?n:0) && returnOne(s,g)) short--;
  }
}

function begin(s) {
  s.order=null;
  s.draft=null;
  s.missed=0;
  s.solved=false;
  s.guess=null;
  s.shown=false;
  s.needed=0;
  s.usedHelp=false;
  if (!s.plan.length) {
    s.needed=closeTray(s);
    s.step=s.needed && s.trayPractice>=2 ? 'ten' : 'closing';
    return;
  }
  const t=s.plan[0];
  // A preceding slip today may have made this the easier turn.
  fitOrder(s,t);
  // A visiting friend asks for one fresh carrot. Buy back any leftovers
  // first so that yesterday's stock cannot skip his slip or the cushion.
  if (t.silent || t.barrow) while (quantity(s,t.good)) returnOne(s,t.good);
  if (!t.wait && target(s)>available(s)) freeFloat(s,t);
  s.problem=s.day+'/'+(++s.inDay);
  s.marks=[];
  s.bag=0;
  s.paid=0;
  s.checked=false;
  s.step=t.wait ? 'wait' : target(s)<=0 ? 'arrived' : 'order';
}

function pin(s,p,g) {
  // Tinu can come back only through his quiet visit, never via a queue.
  if (p.who==='tinu') return;
  if (!s.pins.some(x=>x.who===p.who)) s.pins.push({who:p.who,good:g,n:p.n});
}
// An unanswered order stays open across a trip home. Once she has
// moved past that slip, there is no longer an attempt she can retry.
function finishAttempt(s) {
  if (s.goes.open) delete s.goes.open[s.problem];
  if (s.goes.active===s.problem) delete s.goes.active;
}
function next(s) {
  const t=s.plan[0];
  t.people.shift();
  if (!t.people.length) {
    s.plan.shift();
    begin(s);
  } else {
    s.marks=[];
    s.paid=s.bag=0;
    s.checked=false;
    s.step='arrived';
  }
}

function write(s,order) {
  const t=s.plan[0], tenQuestion=s.step==='ten', need=tenQuestion?s.needed:target(s);
  const problem = tenQuestion ? 'tray/'+s.day : s.problem;
  const help = s.shown ? 'shown' : s.usedHelp || t?.opened ? 'hint' : 'none';
  const match = order.read===need, day=localDay();
  const received = tenQuestion ? null : buy(s,t.good,order.read,later(s));
  const eligible = match && !s.missed && help==='none' && order.independent===true &&
    !order.erased && order.ink?.length>0 && order.ink.every(isMark) &&
    (order.how==='numeral' || (order.how==='tally' && order.ink.length===order.read)) &&
    (tenQuestion || received.got===need);
  const entry = { ...order,day:s.day,date:day,need,good:tenQuestion?'coin1':t.good,help,eligible,
    before:received?.before,got:received?.got,
    slips:s.missed,parts:tenQuestion?[10-need]:t.people.map(p=>p.n),id:s.seq };
  s.slips=keep(s.slips,entry);
  if (tenQuestion) s.draft=null;
  if (order.how!=='card' && !tenQuestion) s.goes=go(s.goes,{problem,miss:!match,day,help,why:match?'amount':'quantity',started:order.started,waited:order.waited});
  if (!tenQuestion && !t.silent) {
    const practice=s.rec.practice ||= {};
    if (order.how==='card') practice[order.read]=Math.min(2,Math.max(0,practice[order.read]||0)+1);
    else if (order.how==='numeral' && practice[order.read]) practice[order.read]=practice[order.read]===2?-1:0;
  }
  if (eligible && order.how==='numeral') {
    const v=s.rec.numerals[need] ||= [];
    s.rec.numerals[need]=keep(v,{day,problem,back:order.back},8);
  }
  if (tenQuestion) {
    if (match) s.rec.ten=ten.done(s.rec.ten,{day,problem:'tray/'+need,help,eligible});
    s.guess=order.read;
    s.step='closing';
    return;
  }
  s.order={...entry,...received};
  if (t.silent && match && received.got===1) s.met=true;
  if (target(s)<=0) finishAttempt(s);
  // Count the first slip once, independently of how many smaller slips
  // are needed to finish delivery. A card proves the math, never the ink.
  if (!s.missed && !t.silent) {
    s.rest=restAfter(s,t);
    s.wrongFirst=match ? 0 : Math.min(2,(s.wrongFirst||0)+1);
  }
  if (match && !s.missed && !s.solved && !t.silent && received.got===need && help==='none' && !order.erased) {
    s.best=Math.max(bestOrder(s),need);
    const id=t.good+'/'+entry.parts.join('+')+'/'+received.before;
    const attempt={day,problem:id,help,slips:s.missed,eligible};
    s.rec.plan=plan.done(s.rec.plan,attempt);
    if (t.box) s.rec.ten=ten.done(s.rec.ten,attempt);
    const who=t.people.map(p=>p.who);
    if (eligible && !received.before && who.length===2 && who[0]!==who[1]) {
      s.pairs=keep(s.pairs,{...attempt,parts:entry.parts,need,who,how:order.how,
        read:order.read,got:received.got,before:received.before});
    }
    s.solved=true;
  }
  if (!match) s.missed++;
  const short=target(s);
  if (short>0 && short<=3 && !s.prompted[short] && !t.silent) {
    s.shown=true;
    s.prompted[short]=true;
    s.order.line=['','mkt_one_more','order_two','order_three'][short];
  }
  s.step='arrived';
}
function settle(s) {
  const t=s.plan[0], p=guest(s);
  const eligible=s.carried===p.n && !s.rushed && !s.checked && !s.miscounts;
  const record={eligible,day:s.day,who:p.who,star:t.good,at:Date.now(),n:p.n,id:s.seq,marks:s.marks};
  s.sales=keep(s.sales,record);
  s.bags=keep(s.bags,record,12);
  s.earned+=p.n;
  s.served++;
  s.salesToday++;
  if (s.carried===p.n && !s.rushed) s.rec.count=count.done(s.rec.count,{day:localDay(),problem:p.who+'/'+p.n,
    eligible,slips:s.miscounts||0,help:s.checked?'hint':'none'});
  s.bag=0;
  s.step='joke';
}
function choose(s,who) {
  const t=s.plan[0], i=t.people.findIndex(p=>p.who===who);
  if (i<0) return false;
  // Keep a combined order together even when one person could go first.
  if (target(s)>0 && quantity(s,t.good)<capacity(s)) return false;
  if (quantity(s,t.good)<t.people[i].n) return false;
  t.people.unshift(t.people.splice(i,1)[0]);
  const p=guest(s);
  s.carried=0;
  s.rushed=false;
  s.miscounts=0;
  if (p.returns) s.step='returns';
  else s.step=t.box?'pack':'scan';
  return true;
}
function advance(s, action, value) {
  const t=s.plan[0], p=guest(s), g=t?.good;
  switch(s.step) {
    case 'shut':
      if (action!=='open') return false;
      if (s.newGoods.length) s.step='goods';
      else begin(s);
      break;
    case 'goods':
      if (action!=='choose' || !s.newGoods.includes(value)) return false;
      s.goods.push(value);
      s.feature=value;
      if (!s.plan[0].pinned && !s.plan[0].limit && !s.plan[0].box && !quantity(s,s.plan[0].good)) s.plan[0].good=value;
      begin(s);
      break;
    case 'order':
    case 'ten':
      if (s.step==='ten' && action==='sweep') { s.step='closing'; return advance(s,action,value); }
      if (action==='return' && s.step==='order' && value!==g && !later(s).includes(value)) return returnOne(s,value);
      if (action!=='send' || !Number.isInteger(value?.read) || value.read<0 || value.read>(s.step==='ten'?10:capacity(s))) return false;
      write(s,value);
      break;
    case 'arrived':
      if (action==='more' && target(s)>0 && quantity(s,g)<capacity(s)) { s.step='order'; s.draft=null; }
      else if (action==='defer' && target(s)>0) { finishAttempt(s); s.step='wait'; }
      else if (action==='serve') return choose(s,value);
      else return false;
      break;
    case 'returns':
    case 'wait':
      if (action!=='next') return false;
      if (s.step==='wait') pin(s,p,g);
      next(s);
      break;
    case 'scan':
    case 'pack':
      if (s.step==='pack' && action==='strip' && Number.isInteger(value) && value>=1 && value<=5 && value<=quantity(s,g)) {
        s.shelf[g]-=value;
        s.bag+=value;
      } else if (action==='scan' && quantity(s,g)>0) {
        s.shelf[g]--; s.bag++;
        if (value?.dragged===true) s.carried++;
        if (value?.rushed) s.rushed=true;
      } else if (action==='undo' && s.bag>0) {
        s.shelf[g]++; s.bag--;
        s.carried=Math.max(0,s.carried-1);
        s.miscounts++;
      } else if (action==='ring') {
        if (s.bag!==p.n) { s.checked=true; s.miscounts++; }
        else s.step='pay';
      } else return false;
      break;
    case 'pay': {
      const cost=p.n*2;
      if (action!=='pay') return false;
      const paid=cost>10 ? cost : 1;
      s.till+=paid;
      s.paid+=paid;
      if (s.paid===cost) s.step='bag';
      break;
    }
    case 'bag':
      if (action!=='give') return false;
      settle(s);
      break;
    case 'joke':
      if (action!=='next') return false;
      if (!quantity(s,g) && !s.catToday && p.who!=='chellar' && !t.silent) { s.catToday=true; s.step='cat'; }
      else next(s);
      break;
    case 'cat':
      if (action!=='next') return false;
      next(s);
      break;
    case 'closing':
      if (action!=='sweep' || !Number.isInteger(value) || value<1) return false;
      sweep(s,value);
      if (!s.till) {
        if (s.needed) s.trayPractice=(s.trayPractice||0)+1;
        s.step='choose';
      }
      break;
    case 'choose':
      if (action==='spend' && spend(s,value)) { s.step='built'; s.bought=value; }
      else if (action==='save') {
        const added=s.jar-s.jarAtOpen;
        if (added>0) s.choices.push({id:'save',day:s.day,at:Date.now(),jar:s.jar,added});
        s.step='closed';
      } else return false;
      break;
    case 'built':
      if (action!=='next') return false;
      s.step='closed';
      break;
    case 'closed':
      if (action!=='tomorrow') return false;
      s.day++;
      s.catToday=false;
      planDay(s,plan.next(s.rec.plan));
      break;
    default: return false;
  }
  return true;
}

// A button belongs to one revision. Double lifts on a departing screen
// cannot buy or pay twice, including after a reload during the animation.
export function act(s,revision,action,value) {
  if (revision!==s.seq) return false;
  const step=s.step;
  if (!advance(s,action,value)) return false;
  // The last receipt distinguishes damage to the jar from damage to the
  // drawer, including a pause halfway through sweeping the coins.
  s.events=keep(s.events,{id:++s.seq,action,step,day:s.day,jar:s.jar},96);
  return true;
}
