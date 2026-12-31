// One format for the live counter and for a backup. Never repair a quantity
// in isolation: it may already have moved to the bag, drawer or jar.
import { GOODS, GUEST_IDS } from '../shop/plan.js';
import { THINGS } from '../shop/numbers.js';
import { capacity, capital, projects, quantity } from './economy.js';
import { openingGoods } from './plan.js';
import { isMark } from './order.js';

const record = x => !!x && typeof x === 'object' && !Array.isArray(x);
const list = (a, test) => {
  if (!Array.isArray(a)) return false;
  for (const x of a) if (!test(x)) return false; // holes count too
  return true;
};
const unique = a => new Set(a).size === a.length;
const map = (x, test) => record(x) && Object.entries(x).every(([k,v]) => test(k,v));
const count = n => Number.isSafeInteger(n) && n >= 0;
const amount = (n,max=20) => count(n) && n <= max;
const positive = n => count(n) && n > 0;
const text = s => typeof s === 'string' && s.length > 0;
const date = s => text(s) && /^\d{4}-\d{1,2}-\d{1,2}$/.test(s);
const bool = b => typeof b === 'boolean';
const flags = (x,keys) => keys.every(k=>x[k] === undefined || bool(x[k]));
const good = g => GOODS.includes(g);
const person = who => GUEST_IDS.includes(who) || who === 'tinu';
const thing = id => THINGS.includes(id);
const source = h => ['card','numeral','tally'].includes(h);
const point = p => list(p,Number.isSafeInteger) && p.length === 2;
const ink = lines => list(lines,l => list(l?.p,point) && l.p.length > 0 &&
  (l.c === undefined || (text(l.c) && /^#[a-f0-9]{6}$/i.test(l.c))) &&
  (l.w === undefined || positive(l.w)));
const timing = t => (t.started === undefined || count(t.started)) &&
  (t.waited === undefined || (Number.isFinite(t.waited) && t.waited >= 0));

function draft(d,cap) {
  if (d === null) return true;
  if (!ink(d?.ink) || !timing(d) || !flags(d,['picked','erased','uncertain']) ||
      (d.guide !== undefined && (!amount(d.guide?.n,cap) || !bool(d.guide.startOnly)))) return false;
  const r = d.read;
  if (r == null) return true;
  if (!d.ink.length || !flags(r,['backwards','contextual','partial'])) return false;
  if (r.status === 'unsure') return true;
  if (!source(r.source)) return false;
  return r.status === 'choice' ? list(r.choices,n=>amount(n,cap)) && r.choices.length === 2 :
    r.status === 'clear' && amount(r.value,cap);
}

function slip(e,cap) {
  if (!amount(e?.read,cap) || !source(e.how) || !positive(e.need) ||
      !list(e.parts,n=>amount(n,cap)) || !e.parts.length || !count(e.slips) ||
      !['none','shown','hint'].includes(e.help) || !bool(e.eligible) || !date(e.date) ||
      !timing(e) || !flags(e,['back','erased','independent']) ||
      (e.at !== undefined && !count(e.at)) || (e.ink !== undefined && !ink(e.ink))) return false;
  if (e.eligible && (!e.ink?.length || !e.ink.every(isMark) || e.how === 'card' || !e.independent ||
      (e.how==='tally' && e.ink.length!==e.read) ||
      e.erased || e.slips || e.help !== 'none' || e.read !== e.need)) return false;
  if (e.good === 'coin1') return e.parts.length === 1 && [10,20].includes(e.need+e.parts[0]);
  return good(e.good) && amount(e.before,cap) && amount(e.got,e.read) && e.before+e.got <= cap &&
    e.before+e.need === e.parts.reduce((a,b)=>a+b,0) && (!e.eligible || e.need === e.got);
}

const evidence = e => date(e?.day) && text(e.problem);
const ladder = r => record(r) && ['level','wins','clean','shown','turn'].every(k=>count(r[k])) &&
  bool(r.ease) && list(r.evidence,evidence);
const digit = k => /^(?:[0-9]|1[0-9]|20)$/.test(k);
function learning(s) {
  const r=s.rec, g=s.goes;
  if (!ladder(r?.plan) || !ladder(r.count) || !ladder(r.ten) || r.plan.level>6 || r.count.level>5 || r.ten.level>5 ||
      !map(r.numerals,(k,v)=>digit(k) && list(v,e=>evidence(e) && flags(e,['back']))) ||
      (r.practice !== undefined && !map(r.practice,(k,v)=>digit(k) && [-1,0,1,2].includes(v))) ||
      !list(s.pairs,e=>evidence(e) && list(e.parts,positive) && e.parts.length === 2 &&
        list(e.who,person) && e.who.length === 2 && unique(e.who) &&
        e.need === e.parts[0]+e.parts[1] && e.read === e.need && e.got === e.need &&
        e.before === 0 && e.eligible === true && ['tally','numeral'].includes(e.how)) ||
      !map(s.prompted,(k,v)=>/^[123]$/.test(k) && bool(v)) || !record(g)) return false;
  return !Object.keys(g).length || (count(g.misses) && count(g.returns) && count(g.retries) &&
    map(g.open,(k,v)=>['arrived','order'].includes(s.step) && k===s.problem && date(v?.day) && count(v.at) && timing(v)) &&
    list(g.recent,e=>evidence(e) && count(e.when) && timing(e) && ['go','left'].includes(e.type)));
}

function purchases(s) {
  if (!list(s.things,thing) || !unique(s.things) || !list(s.big,record) ||
      s.big.length > projects.length || !list(s.choices,x=>positive(x?.day) && x.day <= s.day && count(x.at) &&
        (x.id === 'save' ? x.price===undefined && count(x.jar) && positive(x.added) && x.added <= x.jar :
          thing(x.id) ? x.price === 5 && s.things.includes(x.id) :
          projects.some(p=>p.id === x.id && p.price === x.price)))) return false;
  const bought=s.choices.filter(x=>x.id !== 'save');
  const built=bought.filter(x=>!thing(x.id));
  return s.choices.every((x,i)=>!i || x.day>s.choices[i-1].day) &&
    unique(bought.map(x=>x.id)) && built.length === s.big.length &&
    s.big.every((x,i)=>x.id === projects[i].id && ['id','price','at','day'].every(k=>x[k] === built[i][k])) &&
    (s.step !== 'built' || (bought.at(-1)?.day === s.day && s.bought === bought.at(-1).id));
}

const opening = ['shut','goods'];
const counter = ['order','arrived','returns','wait','scan','pack','pay','bag','joke','cat'];
const closing = ['ten','closing','choose','built','closed'];
const steps = [...opening,...counter,...closing];
const actions = ['open','choose','send','return','more','defer','serve','next','strip','scan',
  'undo','ring','pay','give','sweep','spend','save','tomorrow'];
const sale = x => bool(x?.eligible) && person(x?.who) && count(x.at) && ink(x.marks) && positive(x.n) && x.n<=20 && good(x.star);
const oldBag = x => GUEST_IDS.includes(x?.who) && count(x.at) && ink(x.marks);
const dated = (x,day) => positive(x?.day) && x.day<=day;
const recorded = (x,day,seq) => dated(x,day) && count(x.id) && x.id<seq;
function sameBag(b,sold) {
  return ['id','day','who','star','at','n','eligible'].every(k=>b[k]===sold[k]) &&
    b.marks.length===sold.marks.length && b.marks.every((m,j)=>{
      const original=sold.marks[j];
      return m.c===original.c && m.w===original.w && m.p.length===original.p.length &&
        m.p.every(([x,y],k)=>x===original.p[k][0] && y===original.p[k][1]);
    });
}

export function sameRecovery(a,b) {
  return a?.day===b?.day && a?.jar===b?.jar && a?.seq===b?.seq &&
    a?.sales?.length===b?.sales?.length && (!a?.sales || a.sales.every((x,i)=>sameBag(x,b.sales[i])));
}

// Recover finished pieces independently. The receipt for each newer bag
// stays outside the fresh ledger. A saved drawing can never pay her twice.
export function savedHistory(raw,cap,served) {
  const recent=(a,n)=>Array.isArray(a) ? a.slice(-n) : [];
  const seq=count(raw?.seq) && raw.seq<Number.MAX_SAFE_INTEGER ? raw.seq : 0;
  const day=amount(raw?.day,0x7fffffff) ? raw.day : 0;
  const seen=new Set(), events=recent(raw?.events,96);
  const r=raw?.recovery;
  const start=amount(r?.seq,seq) && positive(r.day) && r.day<=day ? r.seq : 0;
  const matches=(x,action)=>{
    if (!recorded(x,day,seq) || seen.has(x.id)) return false;
    if (x.id<start) return x.day<r.day;
    if (start && x.day<r.day) return false;
    if (seq-x.id>96) return true;
    const e=events.find(event=>event?.id===x.id+1);
    return e?.day===x.day && e.action===action && steps.includes(e.step);
  };
  const archived=start ? recent(r.sales,12).filter(x=>recorded(x,r.day-1,start)) : [];
  const receipts=[...archived,...recent(raw?.sales,12).filter(x=>count(x?.id) && x.id>=start)].slice(-12);
  const sales=[];
  const bags=recent(raw?.bags,12).filter(b=>{
    if (b?.id===undefined) return oldBag(b);
    if (!matches(b,'give') || !sale(b) || sales.length>=served) return false;
    const sold=receipts.find(x=>x?.id===b.id && sale(x) && sameBag(b,x));
    if (!sold) return false;
    seen.add(b.id);
    sales.push(sold);
    return true;
  });
  const slips=recent(raw?.slips,60).filter(x=>{
    if (!matches(x,'send') || !slip(x,cap)) return false;
    seen.add(x.id);
    return true;
  });
  return {seq,bags,sales,slips,best:amount(raw?.best,cap) ? raw.best : undefined};
}

function history(s,cap) {
  // A repair starts a new event log at the old revision. Earlier slips
  // and receipts retain their IDs and must predate this new morning.
  const r=s.recovery, start=r?.seq ?? 0, archived=r?.sales ?? [];
  if ((r?.seq!==undefined || r?.sales!==undefined) &&
      (!amount(r.seq,s.seq) || !positive(r.day) || !list(r.sales,x=>recorded(x,r.day-1,start) && sale(x)) ||
        archived.length>12)) return false;
  const entry = x => recorded(x,s.day,s.seq) && (!r || (x.id<start)===(x.day<r.day));
  if (s.slips?.length>60 || s.sales?.length>60 || s.bags?.length>12 ||
      !list(s.events,x=>dated(x,s.day) && (!r || x.day>=r.day) && steps.includes(x.step) && actions.includes(x.action) &&
        (x.jar===undefined || (s.oldJar?.credited===true && count(x.jar)))) ||
      s.events.length !== Math.min(96,s.seq-start) ||
      (s.events.at(-1)?.jar!==undefined && s.events.at(-1).jar!==s.jar) ||
      !s.events.every((x,i)=>x.id === s.seq-s.events.length+i+1) ||
      !list(s.sales,x=>entry(x) && sale(x)) || !list(s.slips,x=>entry(x) && slip(x,cap)) ||
      !unique([...archived,...s.sales,...s.slips].map(x=>x.id)) || s.served < archived.length+s.sales.length ||
      s.salesToday !== s.sales.filter(x=>x.day === s.day).length ||
      !list(s.bags,x=>x?.id === undefined ? oldBag(x) : entry(x) && sale(x))) return false;
  // Old bags have no transaction id. Every newer one must still have
  // its matching sale, including the same customer, quantity and ink.
  const bags=s.bags.filter(b=>b.id!==undefined);
  const sold=[...archived,...s.sales].slice(-12);
  if (bags.length!==sold.length || bags.some((b,i)=>!sameBag(b,sold[i]))) return false;
  // A give or send records the revision *before* its event. Both logs
  // roll over, so compare the intersection, never assume a zero offset.
  for (const [action,rows] of [['give',s.sales],['send',s.slips]]) {
    const ids=new Set(rows.map(x=>x.id));
    const first=rows.length === 60 ? rows[0].id : 0;
    if (s.events.some(e=>e.id>first && (e.action===action) !== ids.has(e.id-1))) return false;
  }
  const order=s.order, latest=s.slips.at(-1);
  return order === null || (entry(order) && order.id>=start && slip(order,cap) && order.id === latest?.id &&
    ['day','good','read','need','got','before','how','eligible'].every(k=>order[k]===latest[k]) &&
    order.good === s.plan[0]?.good && list(order.taken,good) && order.held === order.read-order.got);
}

function phase(s,cap) {
  const step=s.step, t=s.plan[0];
  if (closing.includes(step) === !!t || !amount(s.bag,cap) || !draft(s.draft,cap)) return false;
  if (opening.includes(step)) return s.tray === cap && !s.till && !s.bag && !s.inDay &&
    !s.order && !s.draft && (step !== 'goods' || s.newGoods.length>0);
  if (!amount(s.needed,cap) || !count(s.missed) || !bool(s.solved) ||
      !bool(s.usedHelp) || !bool(s.shown)) return false;
  if (!t) return !s.order && !s.bag && s.till+s.tray >= cap &&
    (step === 'ten' ? s.needed > 0 && s.needed === cap-s.tray :
      step === 'closing' || (!s.till && s.tray === cap));
  const p=t.people[0], stock=quantity(s,t.good)+s.bag, price=p.n*2;
  if (s.problem !== s.day+'/'+s.inDay || !ink(s.marks) || !bool(s.checked) ||
      !amount(s.paid,price) || stock>cap || s.paid>s.till) return false;
  if (['pack','scan','pay','bag'].includes(step) &&
      (!amount(s.carried,s.bag) || !bool(s.rushed) || !count(s.miscounts))) return false;
  if (step === 'pay') return s.bag === p.n && s.paid < price && (!s.paid || price<=10);
  if (step === 'bag') return s.bag === p.n && s.paid === price;
  if (step === 'joke' || step === 'cat') return !s.bag && s.paid === price &&
    s.sales.at(-1)?.who === p.who && s.sales.at(-1).star === t.good;
  if (s.paid || (step==='returns' && !p.returns)) return false;
  if (step === 'pack' || step === 'scan') return stock >= p.n && !!t.box === (step==='pack');
  if (step==='order' && t.people.reduce((n,x)=>n+x.n,0)<=stock) return false;
  return !s.bag;
}

// The opening balance is never a sale. Older test versions recorded
// the exchange but gave no savings. Only an intact old ledger with
// that exact balance is eligible for its one-time credit.
// Her first counter's bank was never more than 99. What was left in the ice cream jar is added
// to it once (save-day.js), and `iceJar` is the mark that it has been.
export const MOST_ICE = 999;
const OPENING = 99 + MOST_ICE;
export const iceMark = m => m === undefined || (amount(m?.coins,MOST_ICE) && count(m.at));
const openingBalance = s => s.recovery?.jar ?? (s.oldJar.credited ? s.oldJar.spent : 0);
const paidOut = s => s.choices.reduce((n,x)=>n+(s.recovery && x.day<s.recovery.day ? 0 : x.price||0),0);
const partial = s => ['pay','bag'].includes(s.step) ? s.paid : 0;
const maxJar = day => OPENING + day * 20 * (GUEST_IDS.length+1);
function openingAccount(s) {
  const r=s.recovery;
  if (!amount(s.oldJar?.spent,OPENING) || !count(s.oldJar.at) || !iceMark(s.iceJar) ||
      (s.oldJar.credited!==undefined && s.oldJar.credited!==true)) return false;
  if (r!==undefined && (!s.oldJar.credited || s.oldJar.spent!==0 || !positive(r?.day) || r.day>s.day ||
      !amount(r.jar,maxJar(r.day-1)) || s.choices.some(x=>x.day<r.day && !projects.some(p=>p.id===x.id)) ||
      s.sales.some(x=>x.day<r.day))) return false;
  if (s.day===(r?.day ?? 1) && s.jarAtOpen!==openingBalance(s)) return false;
  if (!closing.includes(s.step) && s.jarAtOpen!==s.jar) return false;
  const last=s.choices.at(-1);
  if (last?.day===s.day && last.id==='save') {
    return s.step==='closed' && s.jar===last.jar && s.jarAtOpen+last.added===last.jar;
  }
  return !last || last.day<s.day || s.step==='built' || s.step==='closed';
}

function earningsMatch(s) {
  const recent=s.sales.reduce((n,x)=>n+x.n,0);
  return s.sales.length<60 ? recent===s.earned : recent<=s.earned;
}

// Pick a supported balance without accepting a damaged day's transactions.
// A broken slip doesn't affect the jar. If the jar itself is broken the
// ledger and morning balance provide two independent points of reference.
export function savedJar(s) {
  if (!record(s)) return 0;
  const day=positive(s.day) && s.day<=0x7fffffff ? s.day : 1;
  const usable=n=>amount(n,maxJar(day));
  const last=Array.isArray(s.events) && s.events.at(-1);
  const receipt=last && last.id===s.seq && last.day===day ? last.jar : undefined;
  const atOpen=!closing.includes(s.step) && usable(s.jarAtOpen);
  if (usable(s.jar) && (s.jar===receipt || (atOpen && s.jar===s.jarAtOpen))) return s.jar;
  if (positive(s.day) && count(s.earned) && amount(s.oldJar?.spent,OPENING) && purchases(s) &&
      list(s.sales,x=>positive(x?.n) && x.n<=20) && earningsMatch(s) &&
      amount(s.tray) && count(s.till) && amount(s.bag) && map(s.shelf,(g,n)=>good(g) && amount(n)) &&
      count(partial(s)) && (s.recovery===undefined || (positive(s.recovery?.day) && usable(s.recovery.jar)))) {
    const expected=openingBalance(s)+s.earned+partial(s)-paidOut(s)+capacity(s)-capital(s);
    const choice=s.choices.at(-1);
    const saved=choice?.day===day && choice.id==='save' ? choice.jar : undefined;
    if (usable(expected) && (!usable(s.jar) || expected===receipt || expected===saved ||
        expected===s.jar || expected===s.jarAtOpen)) return expected;
  }
  if (atOpen) return s.jarAtOpen;
  return usable(s.jar) ? s.jar : 0;
}

export function validDay(s) {
  if (s?.v !== 1 || !positive(s.day) || !steps.includes(s.step) ||
      (s.best!==undefined && !amount(s.best)) ||
      !['wrongFirst','rest'].every(k=>s[k]===undefined || amount(s[k],2)) ||
      !['served','earned','seq','till','jar','jarAtOpen','inDay','salesToday'].every(k=>count(s[k])) ||
      !purchases(s) || !ink(s.sign) ||
      !list(s.toys,id=>['spider','kitty','bear','chellar'].includes(id)) ||
      !flags(s,['smallToday','met','tinu','limit','boxSeen','rushed','catToday']) ||
      (s.offer!=null && !thing(s.offer)) || (s.feature!=null && !good(s.feature)) ||
      !list(s.goods,good) || !unique(s.goods) || !openingGoods.every(g=>s.goods.includes(g)) ||
      !list(s.newGoods,good) || !list(s.last,person) || !list(s.returns,good)) return false;
  const cap=capacity(s);
  const ask=p=>person(p?.who) && positive(p.n) && p.n<=cap && flags(p,['counting']) &&
    (p.returns===undefined || positive(p.returns));
  if (s.best>cap || !amount(s.tray,cap) || !map(s.shelf,(g,n)=>s.goods.includes(g) && amount(n,cap)) ||
      !list(s.pins,p=>ask(p) && p.who!=='tinu' && s.goods.includes(p.good)) ||
      !unique(s.pins.map(p=>p.who)) ||
      !list(s.plan,t=>s.goods.includes(t?.good) && list(t.people,ask) && t.people.length>0 &&
        flags(t,['silent','limit','wait','pinned','scattered','numerals','opened','barrow']) &&
        (!t.barrow || (cap===20 && !t.numerals && t.people.length<=2 && t.people.every(p=>p.n===6))) &&
        (t.box===undefined || (s.big.length && positive(t.box) && t.people.length===1 && t.box+t.people[0].n===10)) &&
        (t.silent ? t.good==='carrot' && t.people.length===1 && t.people[0].who==='tinu' && t.people[0].n===1 :
          t.people.every(p=>p.who!=='tinu')) &&
        t.people.reduce((n,x)=>n+x.n,0)<=cap) ||
      !unique([...s.pins.map(p=>p.who),...s.plan.flatMap(t=>t.people.map(p=>p.who))]) ||
      !learning(s) || !history(s,cap) || !phase(s,cap) || capital(s)<cap || !openingAccount(s)) return false;
  // The recent bags roll off, the lifetime balance never does.
  const funds=cap+s.earned+partial(s)+openingBalance(s);
  return earningsMatch(s) && count(funds) && capital(s)+s.jar+paidOut(s)===funds;
}
