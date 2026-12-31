import db from '../../state/db.js';
import { setAside } from '../recovery.js';
import { restoredShop, SHOP_SAVE, MAX_BAGS } from '../shop/save.js';
import { LEVELS } from '../shop/plan.js';
import { restoredNumbers, NUMBERS_SAVE } from '../shop/save-numbers.js';
import { firstDay } from './day.js';
import { capacity, projects, sweep } from './economy.js';
import { planDay } from './plan.js';
import { validDay, savedJar, savedHistory, sameRecovery, MOST_ICE } from './valid.js';

export const SHOP_DAY = 'next:shop-day:v1';
let owner, tail = Promise.resolve();
export const flushDay = () => tail;
const version = key => db.rowVersion('kv',key);
const changed = () => Error('This shop visit has ended.');
const damaged = () => Error('This shop needs its original save.');
const record = s => !!s && typeof s === 'object' && !Array.isArray(s);
const list = a => Array.isArray(a) ? a : [];
const whole = (n,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n>=0 && n<=max ? n : 0;
const lines = a => list(a).filter(record).map(l=>({
  c:typeof l.c==='string' ? l.c : undefined, w:whole(l.w) || undefined, p:l.p
}));

// Import only what the new shop uses. The old basket, partly paid orders
// and the original bank remain in place, even on the very first visit.
function migrate(shop,numbers) {
  const old=restoredShop({
    served:whole(shop?.served), level:whole(shop?.level,LEVELS.length-1),
    toys:[...new Set(list(shop?.toys))], sign:lines(shop?.sign), signBox:shop?.signBox,
    bags:list(shop?.bags).filter(record).map(b=>({
      who:b.who, word:b.word, marks:lines(b.marks), at:whole(b.at)
    }))
  });
  const skills=record(numbers?.skills) ? Object.fromEntries(['join','count','ten'].map(k=>
    [k,{at:whole(numbers.skills[k]?.at,4)}])) : undefined;
  const coins=restoredNumbers({bank:whole(numbers?.bank,99),things:numbers?.things,skills},old);
  return firstDay(old,coins);
}

// Never consult yesterday's bank if a day exists, even a damaged one.
// A real purchase has matching entries in both the build and choice logs.
// Keep those dates, but start a clean ledger with no made-up sales.
function recover(raw) {
  const s=migrate({served:raw?.served,toys:raw?.toys,sign:raw?.sign,signBox:2},{things:raw?.things});
  const choices=list(raw?.choices);
  for (const [i,p] of projects.entries()) {
    const b=raw?.big?.[i];
    if (b?.id!==p.id || b.price!==p.price || !whole(b.day,0x7fffffff) ||
        b.day<=(s.big.at(-1)?.day||0) || whole(b.at)!==b.at ||
        !choices.some(x=>x?.id===b.id && x.day===b.day && x.price===b.price && x.at===b.at)) break;
    const entry={...p,at:b.at,day:b.day};
    s.big.push(entry);
    s.choices.push(entry);
  }
  s.day=Math.max(whole(raw?.day,0x7fffffff),s.big.at(-1)?.day||0,1)+1;
  s.jar=savedJar(raw);
  s.tray=capacity(s);
  const {seq,bags,sales,slips,best}=savedHistory(raw,s.tray,s.served);
  s.oldJar.at=whole(raw?.oldJar?.at);
  // The ice cream coins are in that jar already, if they ever came.
  if (raw?.iceJar!==undefined) s.iceJar={coins:0,at:whole(raw.iceJar?.at)};
  s.recovery={day:s.day,jar:s.jar,seq,sales};
  Object.assign(s,{seq,bags,slips,best});
  planDay(s,s.rec.plan.level);
  return s;
}

// Preview the same repair for export. No legacy bank lookup, archive
// write or change of ownership. Imports still require validDay as-is.
export function recoverDay(raw) {
  if (!record(raw)) return null;
  const day=current(raw);
  if (!validDay(day) || !(whole(raw.day,0x7fffffff) || day.jar || day.served || day.best ||
      day.bags.length || day.slips.length || day.big.length || day.toys.length || day.sign.length ||
      day.things.length)) return null;
  return structuredClone(day);
}

function current(raw) {
  if (!validDay(raw)) return recover(raw);
  // Only an unanswered question from the two-tray version changes.
  // Old slips and partial sweeps keep their actual numbers. Keep her
  // marks too, but never accept an old reading for a different problem.
  if (raw.step==='ten') {
    const d=raw.draft, r=d?.read, fill=raw.needed>10;
    if (fill || d?.guide?.n>10 || r?.value>10 || (r?.status==='choice' && r.choices.some(n=>n>10))) {
      raw={...raw,draft:d?.ink.length ? {ink:d.ink,read:{status:'unsure'},uncertain:true} : null};
      if (fill) {
        sweep(raw,10);
        raw.needed-=10;
      }
    }
  }
  if (raw.oldJar.credited) return raw;
  // Before the change to the jar, oldJar.spent was consumed at opening.
  const credit=raw.oldJar.spent;
  const choices=raw.choices.map(x=>x.id==='save' && x.day===raw.day ? {...x,jar:x.jar+credit} : x);
  const events=raw.events.slice();
  const jar=raw.jar+credit;
  if (events.length) events[events.length-1]={...events.at(-1),jar};
  return {...raw,oldJar:{...raw.oldJar,credited:true},choices,events,jar,jarAtOpen:raw.jarAtOpen+credit};
}

// The ice cream shop is closed. Whatever was still in its jar comes to this one, once. Its own
// row is only read. The mark is in the same row as the coins, so neither is ever there without
// the other, in a backup too. Nothing there yet means no mark: an older backup may still bring some.
export const ICE_JAR = 'ice-cream-shop:visit:v1';
export function withIceJar(day,visit) {
  if (day.iceJar!==undefined || !record(visit)) return day;
  const coins=Math.min(MOST_ICE,whole(visit.bank)+whole(visit.jar));
  if (!coins) return day;
  const s={...day,iceJar:{coins,at:Date.now()},jar:day.jar+coins,jarAtOpen:day.jarAtOpen+coins,
    choices:day.choices.map(x=>x.id==='save' && x.day===day.day ? {...x,jar:x.jar+coins} : x), events:day.events.slice()};
  if (s.recovery) s.recovery={...s.recovery,jar:s.recovery.jar+coins};
  else s.oldJar={...s.oldJar,spent:s.oldJar.spent+coins};
  if (s.events.length) s.events[s.events.length-1]={...s.events.at(-1),jar:s.jar};
  return validDay(s) ? s : day;
}
async function addIceJar(day) {
  if (day.iceJar!==undefined || !validDay(day)) return day;
  // Not readable just now? The shop opens as it is, and this is tried again next time.
  try { return withIceJar(day,await db.getStrict('kv',ICE_JAR)); } catch { return day; }
}

// The route runs this before the previous room is torn down. Only a
// first visit depends on the two old accounts. New days stand alone.
export async function readableDay(io=db, existing) {
  const row=await io.getStrict('kv',SHOP_DAY);
  existing?.(row !== undefined);
  if (row!==undefined) return validDay(current(row));
  const old=await Promise.all([SHOP_SAVE,NUMBERS_SAVE].map(k=>io.getStrict('kv',k)));
  return validDay(migrate(...old));
}

async function open(visit) {
  await tail.catch(()=>{});
  const before=version(SHOP_DAY);
  const raw=await db.getStrict('kv',SHOP_DAY);
  let day;
  if (raw === undefined) {
    const a=version(SHOP_SAVE), b=version(NUMBERS_SAVE);
    const old=await Promise.all([db.getStrict('kv',SHOP_SAVE),db.getStrict('kv',NUMBERS_SAVE)]);
    if (a !== version(SHOP_SAVE) || b !== version(NUMBERS_SAVE)) throw changed();
    day=migrate(...old);
  } else day=current(raw);
  day=await addIceJar(day);
  if (before !== version(SHOP_DAY) || db.readLocked('kv',SHOP_DAY)) throw changed();
  if (!validDay(day)) throw damaged();
  // In temporary storage getStrict can return the actual stored object.
  const copy=structuredClone(day);
  if (visit) {
    if (visit !== owner) throw changed();
    const replacing=raw!==undefined && day!==raw;
    if (replacing && !validDay(raw)) {
      await setAside(SHOP_DAY,raw,before,db);
      if (visit !== owner || before !== version(SHOP_DAY)) throw changed();
    }
    Object.assign(visit,{day:copy,version:before,last:day});
    if (replacing) {
      await saveDay(copy);
      if (day.step==='ten' && raw.needed>10) visit.onRefill?.();
    }
  }
  return copy;
}

export function loadDay(onRefill) {
  owner={onRefill};
  return open(owner);
}

function waiting(s) {
  for (const [i,t] of s.plan.entries()) {
    if (t.silent || t.wait) continue;
    const done=i===0 && ['joke','cat','wait','returns'].includes(s.step);
    const p=t.people[done?1:0];
    if (p) return {who:p.who,good:t.good};
  }
  return null;
}
export async function waitingAtShop() {
  return waiting(await open());
}
export async function businessView() {
  const s=await open();
  return {...s, waiting:waiting(s)};
}

// Home, Ba's room and the day book only need a picture of her business.
// Never call the old loadShop here: it can finish an outstanding sale.
export function projectedShop(old,day) {
  if (!validDay(day)) return old;
  const stars={...old.stars};
  const recent=day.bags.filter(b=>b.id !== undefined && b.who !== 'tinu');
  for (const b of recent) stars[b.who]=b.star;
  const previous=(old.bags.length?old.bags:day.bags).filter(b=>b.id===undefined)
    .map(b=>old.stars[b.who] && !b.star ? {...b,star:old.stars[b.who]} : b);
  const bags=[...previous,...recent].sort((a,b)=>a.at-b.at).slice(-MAX_BAGS);
  return {...old,served:Math.max(old.served,day.served),sign:day.sign,signBox:2,
    things:day.things,bags,stars,now:bags.at(-1)?.id === undefined ? old.now : null};
}
export async function loadShopView() {
  await tail.catch(()=>{});
  const [old,day]=await Promise.all([db.get('kv',SHOP_SAVE),db.get('kv',SHOP_DAY)]);
  return structuredClone(projectedShop(restoredShop(old),day));
}

export async function saveDay(day) {
  if (!owner || owner.day !== day || owner.version !== version(SHOP_DAY) ||
      db.readLocked('kv',SHOP_DAY)) throw changed();
  const prev=owner.last;
  if (!validDay(day) || day.seq<prev.seq || day.day<prev.day || day.served<prev.served || day.earned<prev.earned ||
      (day.best||0)<(prev.best||0) ||
      (day.day===prev.day && day.jarAtOpen!==prev.jarAtOpen) ||
      day.oldJar.spent !== prev.oldJar.spent || day.oldJar.at !== prev.oldJar.at ||
      day.oldJar.credited !== prev.oldJar.credited ||
      !sameRecovery(day.recovery,prev.recovery) || (prev.iceJar && day.iceJar?.coins!==prev.iceJar.coins) ||
      day.big.length<prev.big.length || prev.things.some(t=>!day.things.includes(t)) ||
      prev.choices.some((x,i)=>['day','id','price','at','jar','added'].some(k=>x[k]!==day.choices[i]?.[k]))) throw damaged();
  // Freeze each lift immediately. db.put orders writes on this key, and
  // must see the request before a pagehide or a restore takes the pen.
  const copy=JSON.parse(JSON.stringify(day));
  const writing=db.put('kv',SHOP_DAY,copy,owner.version);
  owner.last=copy;
  tail=writing.then(ok=>{ if (ok===false) throw changed(); });
  tail.catch(()=>{});
  await tail;
  return true;
}
