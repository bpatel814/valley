// One roof, one record. The old roof is never read. Both kinds of handmade
// kite can arrive late (for example after a restore), and remain read-only.
import db from '../../state/db.js';
import { cleanMarks } from '../shop/save.js';
import { KITE_SAVE as WHITE, cleanKite } from '../my-kite.js';
import { KITE_SAVE as WIND, restoredKite } from '../draw/kite.js';
import { RIVALS, prize } from './plan.js';

export const ROOF_SAVE = 'next:kites:v1';
export const ROOF_KEYS = [ROOF_SAVE, WHITE, WIND];
const list = a => Array.isArray(a) ? a : [];
const obj = a => a && typeof a === 'object' && !Array.isArray(a) ? a : {};
const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
const dayKey = s => /^\d{4}-\d\d-\d\d$/.test(s);
const people = {dada:5, daddy:7, bear:8};
const colors = ['blue','green','yellow','orange','pink','red'];
const isPrize = c => colors.includes(c);

function paper(k) {
  if (typeof k?.id !== 'string' || k.id === 'red') return null;
  const marks = cleanKite(k), wind = restoredKite({ ...k, v:1 });
  if (!marks.length && !wind) return null;
  return {id:k.id, at:count(k.at), marks, patches:count(k.patches), ...(wind && {lines:wind.lines})};
}

export function newestKite(raw) {
  const kite = list(raw?.kites).find(k => k?.marks?.length);
  return kite ? { v:1, at:kite.at, marks:cleanKite(kite) } : null;
}

function today(day) {
  const d = obj(day);
  return {
    ...d, air:Math.max(0,Number.isFinite(d.air) ? d.air : 0), cut:count(d.cut),
    lost:count(d.lost), again:count(d.again), made:count(d.made),
    helped:count(d.helped), high:count(d.high),
  };
}

export function restore(raw, white, wind) {
  if (raw != null && raw.v !== 1) throw new Error('Unknown kite roof');
  const s = obj(raw);
  const kites = list(s.kites).map(paper).filter(Boolean);
  const add = kite => { if (!kites.some(k => k.id === kite.id)) kites.push(kite); };
  const at = count(white?.at), marks = cleanKite(white);
  if (marks.length) add({id:'white-'+at,at,marks,patches:0});
  const old = restoredKite(wind);
  if (old) add({id:'wind-'+old.at,at:count(old.at),lines:old.lines,marks:[],patches:0});
  kites.sort((a,b) => b.at-a.at);
  const has = id => kites.some(k => k.id === id);
  const who = Object.hasOwn(people,s.rope?.who) ? s.rope.who : 'dada';
  const goal = people[who];
  const got = list(s.rope?.got).filter(isPrize).slice(0,goal);
  const active = has(s.active) ? s.active : 'red';
  const now = {...obj(s.now)};
  if (now.phase === 'delivered') now.phase = 'hold';
  if (!['draw','hold','fly','falling','lost','lift','rest','tag'].includes(now.phase)) now.phase = 'draw';
  if (!isPrize(now.won)) delete now.won;
  if (![1,2].includes(now.tugs)) delete now.tugs;
  if (!has(now.lost) && now.lost !== 'red') delete now.lost;
  if (now.lost) now.phase = 'lost';
  else if (now.won) now.phase = 'falling';
  else if (got.length === goal || now.lift && Object.hasOwn(people,now.lift.who)) {
    now.phase = 'lift';
    now.lift = got.length === goal ? {who,replay:false} : {who:now.lift.who,replay:true};
  } else if (['lost','falling','lift'].includes(now.phase)) now.phase = 'hold';
  const wear = {};
  for (const who of Object.keys(RIVALS)) {
    const n = s.wear?.[who];
    wear[who] = Number.isFinite(n) ? Math.max(0,Math.min(.999999,n)) : 0;
  }
  return {
    ...s, v:1, kites, active, now, wear, redPatches:count(s.redPatches), draft:cleanMarks(s.draft,6000),
    visits:count(s.visits), last:dayKey(s.last) ? s.last : '', sky:count(s.sky),
    losses:count(s.losses), cuts:count(s.cuts), rematches:count(s.rematches),
    rope:{who,goal,got}, lifts:list(s.lifts).filter(l => Object.hasOwn(people,l?.who)),
    days:Object.fromEntries(Object.entries(obj(s.days)).filter(([day]) => dayKey(day)).map(([day,d]) => [day,today(d)])),
  };
}
export function visit(s,day) {
  s.visits++;
  s.last = day;
  s.days[day] ||= today();
}

export function hasLine(marks) {
  return marks.some(line => line.p.some(([x,y]) => Math.hypot(x-line.p[0][0],y-line.p[0][1]) >= 28));
}

export function draw(s,at) {
  const marks = cleanMarks(s.draft,6000);
  if (!hasLine(marks)) return false;
  while (s.kites.some(k => k.id === 'roof-'+at)) at++;
  s.active = 'roof-'+at;
  s.kites.unshift({id:s.active,at,marks,patches:0});
  s.draft = [];
  s.days[s.last].made++;
  return true;
}

export function recover(s) {
  const id = s.now.lost;
  if (!id) return false;
  const k = s.kites.find(k => k.id === id);
  if (k) k.patches++;
  else s.redPatches++;
  s.mended = count(s.mended)+1;
  delete s.now.lost;
  s.now.phase = 'hold';
  return true;
}

// Outside the January fights one stray patang can catch on her line.
// Keep each pull across landings and exits. Never count one as a cut.
export function gather(s,far,turned) {
  if (turned || !Number.isFinite(far) || far < 70-1e-6 || s.now.won || s.now.lift || s.now.gift) return false;
  if (s.now.tugs !== 2) {
    s.now.tugs = (s.now.tugs || 0)+1;
    return false;
  }
  delete s.now.tugs;
  s.now.won = prize(s.rope.got.length);
  s.now.found = true;
  return true;
}

export function peg(s) {
  const {got,goal,who} = s.rope;
  if (!s.now.won || got.length >= goal) return false;
  got.push(s.now.won);
  delete s.now.won; delete s.now.found;
  const d = s.days[s.last];
  d.high = Math.max(d.high,got.length);
  s.now.phase = got.length === goal ? 'lift' : 'hold';
  if (got.length === goal) s.now.lift = {who,replay:false};
  return true;
}

export function land(s,where) {
  if (!s.now.lift) return false;
  if (!s.now.lift.replay) {
    const {who,goal} = s.rope;
    s.lifts.push({who,n:goal,where,day:s.last});
    s.sky += goal;
    const next = who === 'daddy' ? 'bear' : 'daddy';
    s.rope = {who:next,goal:people[next],got:[]};
  }
  delete s.now.lift;
  s.now.phase = 'rest';
  return true;
}

// Serial writes, frozen at the instant of the gesture. A quick door out and
// straight back waits for the last patch instead of seeing it still in flight.
let writing = Promise.resolve();
export const flushRoof = () => writing;
const openedAt = new WeakMap();
export async function loadRoof(io = db) {
  await writing;
  const version = io.rowVersion?.('kv', ROOF_SAVE);
  const s = restore(...await Promise.all(ROOF_KEYS.map(key =>
    io.getStrict ? io.getStrict('kv',key) : io.get('kv',key))));
  openedAt.set(s,version);
  return s;
}
export function saveRoof(s,io = db) {
  const copy = structuredClone(s), version = openedAt.get(s);
  const write = () => io.put('kv', ROOF_SAVE, copy, version);
  // The app's writer already serializes. Submit before a same-tick pagehide.
  const result = io === db ? write() : writing.then(write);
  writing = result.catch(e => console.info('[roof] could not save', e?.name));
  return result;
}
