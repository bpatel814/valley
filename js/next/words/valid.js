// The room and backup restore must agree on what can be replayed intact.
// Never repair a damaged card by dropping a path, a cell or a word.
import { WORDS as catalog, RETIRED_FAMILY_WORDS } from '../../data/words.js';
import { WORDS } from './book.js';
import { FAMILY, FREE_WORDS, slotsFor, written } from './hand.js';

export const ROOM_KEY = 'next:her-words:v1';
const shelf = new Set([...WORDS,...catalog.map(w=>w.word),...Object.keys(RETIRED_FAMILY_WORDS)]);
export const cardWord = word => shelf.has(word) && word !== 'RAM' && /^[A-Z]+$/.test(word);
const lesson = w => WORDS.includes(w);
const family = w => FAMILY.includes(w);
const display = w => cardWord(w) || w === 'SAT';
const object = v => !!v && typeof v === 'object' && [Object.prototype,null].includes(Object.getPrototypeOf(v));
const map = (obj,key,value) => object(obj) && Object.entries(obj).every(([k,v])=>key(k) && value(v,k));
const list = (a,fn) => {
  if (!Array.isArray(a)) return false;
  for (let i=0;i<a.length;i++) if (!fn(a[i],i)) return false; // includes sparse slots
  return true;
};
const count = n => Number.isSafeInteger(n) && n >= 0;
const positive = n => Number.isFinite(n) && n > 0;
const bool = b => typeof b === 'boolean';
const flags = (row,keys) => keys.every(k=>row[k] === undefined || bool(row[k]));
const day = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d);
const help = h => ['none','hint','shown'].includes(h);
const step = n => count(n) && n <= 3;
const picture = n => n === 0 || n === 1;
// Legacy glyphs can extend beyond their 100-unit box and pressure is optional.
const coord = n => Number.isFinite(n) && Math.abs(n) <= 64000;
const point = p => object(p) && coord(p.x) && coord(p.y) && (p.p == null || Number.isFinite(p.p));
const path = line => list(line,point) && line.length > 0;

export function marksOK(m,word) {
  return object(m) && (m.v === undefined || m.v === 1) && (m.word === undefined || m.word === word) &&
    positive(m.w) && positive(m.h) && (m.line === undefined || Number.isFinite(m.line)) &&
    list(m.strokes,s => object(s) && (s.width === undefined || positive(s.width)) &&
      (s.color === undefined || typeof s.color === 'string') &&
      (s.letter === undefined || (count(s.letter) && s.letter < word.length &&
        (s.char === undefined || s.char === word[s.letter]))) &&
      list(s.points,p=>Array.isArray(p) && coord(p[0]) && coord(p[1]) && (p[2] == null || Number.isFinite(p[2]))) &&
      s.points.length > 0) && m.strokes.length > 0;
}
const card = (c,w) => object(c) && marksOK(c.marks,w) && (day(c.day) || c.day === '') &&
  (c.at === undefined || count(c.at)) && flags(c,['play']) && (w !== 'SAT' || c.play === true) &&
  (c.backwards === undefined || (list(c.backwards,bool) && c.backwards.length === w.length));

function draft(d,w) {
  return lesson(w) && d?.word === w && d.cells?.length === w.length && list(d.cells,(c,i) =>
    object(c) && list(c.paths,path) && flags(c,['backwards','picked','contextual','erased']) &&
    (c.char === '' || (c.paths.length && typeof c.char === 'string' && c.char.length === 1 &&
      slotsFor(w,i,family(w),true).includes(c.char))));
}
const letter = l => object(l) && flags(l,['demo','piece','erased']) &&
  (l.misses === undefined || count(l.misses)) && (l.aid === undefined || help(l.aid));
const job = j => object(j) && lesson(j.word) && flags(j,['swap','play']) &&
  (!j.swap || family(j.word)) && (!j.play || j.swap);
function turn(t,w,pending = false) {
  if (!job(t) || t.word !== w || !draft(t.draft,w) || !help(t.help) || !bool(t.began) ||
      !flags(t,['copy','exposed','nameGiven','legacy','repair']) ||
      (t.letters !== undefined && (!list(t.letters,letter) || t.letters.length !== w.length))) return false;
  // A draft imported from the old strip has no level until begin() picks it up.
  if (pending && t.legacy && t.step === undefined)
    return t.began && t.help === 'shown' && !t.play && !t.swap && t.draft.cells.some(c=>c.paths.length);
  return step(t.step) && picture(t.picture) && bool(t.swap) && bool(t.play) && count(t.slips);
}
function record(r,w) {
  return object(r) && step(r.level) && bool(r.ease) && picture(r.picture) && count(r.gap) && r.gap <= 4 &&
    ['visits','turn','wins','clean','shown'].every(k=>count(r[k])) && (r.due === '' || day(r.due)) &&
    list(r.hers,day) && list(r.evidence,e=>day(e?.day) && typeof e.problem === 'string' && e.problem.length) &&
    flags(r,['owned','imported']) && (r.stuck === undefined || (count(r.stuck) && r.stuck < w.length)) &&
    (!r.visits ? r.lastDay === undefined && r.lastVisit === undefined :
      (day(r.lastDay) && count(r.lastVisit) && count(r.same) && step(r.step) &&
      help(r.lastHelp) && (r.rest === '' || day(r.rest))));
}
const problem = k => typeof k === 'string' && WORDS.some(w=>k.startsWith(w+'/') &&
  k.length === w.length+2 && /^[0-9]$/.test(k.at(-1)) && +k.at(-1) < w.length);
const aid = a => count(a) && a <= 4;
const elapsed = n => Number.isFinite(n) && n >= 0;
function history(g) {
  return object(g) && count(g.misses) && count(g.retries) && count(g.returns) &&
    (g.active === undefined || problem(g.active)) &&
    map(g.open,problem,p => count(p?.at) && day(p.day) && aid(p.help) && aid(p.most) &&
      (p.leftAt === undefined || (count(p.leftAt) && elapsed(p.waited)))) &&
    list(g.recent,e=>problem(e?.problem) && day(e.day) && count(e.when) && elapsed(e.waited) &&
      (e.type === 'left' || (e.type === 'go' && aid(e.help) && aid(e.most) &&
        ['own','miss','changed','asked','returned','laterDay'].every(k=>bool(e[k])))));
}
const invitation = p => family(p?.word) && day(p.day);
const paper = p => object(p) && list(p.done,e=>invitation(e) && bool(e.yes)) &&
  (p.asked == null || invitation(p.asked)) && (p.last === undefined || day(p.last)) &&
  (p.next === undefined || count(p.next));

function validShelf(s,heart) {
  if (!object(s) || s.v !== 1 || !count(s.visits) || !count(s.days) || !paper(s.paper) ||
      !list(s.seen,c=>typeof c === 'string' && /^[A-Z0-9]$/.test(c)) ||
      !map(s.words,lesson,record) || !map(s.cards,display,card) ||
      !map(s.pending,lesson,(t,w)=>turn(t,w,true)) ||
      (!(heart && s.imports === undefined) && !map(s.imports,lesson,v=>typeof v === 'string')) ||
      (s.heart !== undefined && (heart || !validShelf(s.heart,true)))) return false;
  if ((s.visits && (!day(s.day) || !count(s.complete) || !map(s.played,w=>lesson(w) || w === 'SAT',count))) ||
      (s.queue === undefined ? s.visits && !heart : !list(s.queue,job)) ||
      (s.from != null && s.from !== 'ba-house') || (s.memory != null && !family(s.memory)) ||
      (s.requestedWord != null && (s.from !== 'ba-house' || !lesson(s.requestedWord))) ||
      (s.pose !== undefined && !lesson(s.pose) && !['ready','happy','reading','SAT'].includes(s.pose)) ||
      (s.goes !== undefined && !history(s.goes)) ||
      (s.exposed !== undefined && !map(s.exposed,display,days=>list(days,day))) ||
      (s.freeDraft !== undefined && (!turn(s.freeDraft,s.freeDraft?.word) ||
        !s.freeDraft.play || !s.freeDraft.draft.cells[0].paths.length)) ||
      (s.current != null && (!s.visits || !turn(s.current,s.current.word)))) return false;
  const latest = s.latestFamily;
  if (latest !== undefined && (!family(latest?.word) || !draft(latest,latest.word) ||
      !FREE_WORDS.includes(written(latest)))) return false;
  const t = s.transition;
  if (t == null) return true;
  if (!s.visits || !bool(t.correct) || !draft(t.draft,t.draft?.word)) return false;
  const actual = written(t.draft);
  if (!actual || !s.cards[actual]) return false;
  // A different first letter is a real completed word AND an unfinished request.
  return t.correct ? heart || s.current == null :
    s.current?.word === t.draft.word && FREE_WORDS.includes(actual) && actual !== s.current.word;
}

export function validWords(row) { return validShelf(row,false); }

// Keep good cards, unfinished writing and the next turn independently.
// This projection is only for opening a local room, never a backup import.
export function recoverWords(raw) {
  const fresh={v:1,words:{},cards:{},visits:0,days:0,seen:[],paper:{done:[]},pending:{},imports:{}};
  if (!object(raw) || raw.v!==1) return fresh;
  const keep=(map,key,ok)=>Object.fromEntries(Object.entries(object(map)?map:{}).filter(([w,v])=>key(w)&&ok(v,w)));
  const parts={
    cards:keep(raw.cards,display,card),
    words:keep(raw.words,lesson,record),
    pending:keep(raw.pending,lesson,(t,w)=>turn(t,w,true)),
    imports:keep(raw.imports,lesson,v=>typeof v==='string'),
    exposed:keep(raw.exposed,display,v=>list(v,day)),
    seen:Array.isArray(raw.seen)?raw.seen.filter(c=>typeof c==='string'&&/^[A-Z0-9]$/.test(c)):[],
    paper:paper(raw.paper)?raw.paper:fresh.paper
  };
  const shelf={...raw,...parts};
  if (validWords(shelf)) return structuredClone(shelf);
  delete shelf.transition;
  if (validWords(shelf)) return structuredClone(shelf);
  const safe={...fresh,...parts};
  const t=raw.current;
  if (turn(t,t?.word) && t.began && !t.play && !safe.pending[t.word]) safe.pending[t.word]=t;
  if (draft(raw.latestFamily,raw.latestFamily?.word) && family(raw.latestFamily.word) &&
      FREE_WORDS.includes(written(raw.latestFamily))) safe.latestFamily=raw.latestFamily;
  return structuredClone(safe);
}
