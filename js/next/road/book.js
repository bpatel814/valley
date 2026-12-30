// Paper coordinates are thousandths of this gap, including ink on the banks
// (which can be negative). Only an active page uses fractional coordinates.
import { DRAW_SAVE, chaseOf } from '../draw/save.js';
import { validChase } from './chase-run.js';
import { STOPS, canMake, problem, itinerary, originalBridge } from './itinerary.js';
import { validMake } from './make-model.js';
import { FOREGROUND, placed } from './house-model.js';
import { hasExamples, trimHistory } from './history.js';
import { makeLadder } from '../ladder.js';

export const ROAD_SAVE = 'next:road:v1';
export const ladder = makeLadder({ need:1, clean:2, skip:true, shown:'on' });
const mapPoints = (lines, f) => lines.map(({ c, p }) => ({
  c, p:p.map(([x,y]) => [f(x),f(y)]),
}));
export const pack = lines => mapPoints(lines, x => Math.round(1000 * x));
export const unpack = lines => mapPoints(lines, x => x / 1000);
export const page = s => s.stop ? { ...s, lines:pack(s.lines) } :
  s.done ? { done:true } : { interlude:s.interlude };

const record = x => !!x && typeof x === 'object' && !Array.isArray(x);
const list = (a, fn) => {
  if (!Array.isArray(a)) return false;
  for (const item of a) if (!fn(item)) return false; // include missing slots
  return true;
};
const unique = a => new Set(a).size === a.length;
const integer = n => Number.isSafeInteger(n) && n >= 0;
const elapsed = n => Number.isFinite(n) && n >= 0;
const bool = b => typeof b === 'boolean';
const day = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
const aid = n => integer(n) && n <= 4;
const key = k => typeof k === 'string' && /^[123457]:(0|[1-9]\d*)$/.test(k) && integer(+k.slice(2));
const pair = (a, fn) => list(a,fn) && a.length === 2;
const color = c => typeof c === 'string' && /^#[a-f0-9]{6}$/i.test(c);
// The judges interpolate each segment every .016 gaps. Leave generous room
// past both banks but reject a damaged coordinate spanning millions of gaps.
const coordinate = n => Number.isSafeInteger(n) && Math.abs(n) <= 64000;
const ink = a => list(a, l => color(l?.c) && list(l.p,p => pair(p,coordinate)) && l.p.length >= 2);
const drawing = a => ink(a) && a.length > 0;
const stop = n => STOPS.includes(n);
const card = s => stop(s?.stop) && integer(s.lap);
const loaded = s => s.stop === 4 || s.stop === 5;
function paper(s, bridge) {
  if (!card(s) || !ink(s.lines) || s.done !== undefined || s.interlude !== undefined ||
      !['base','fresh','slips','knots','undos','repeated'].every(k => integer(s[k])) ||
      !['mark','missed','asks','notice','pending','side','solved'].every(k => bool(s[k])) ||
      !['returning','warm','preview','offered','undid'].every(k => s[k] === undefined || bool(s[k])) ||
      !elapsed(s.wait) || !elapsed(s.best) || !aid(s.most) || !aid(s.help) || s.help > s.most ||
      (s.gradedHelp !== undefined && !aid(s.gradedHelp)) ||
      (s.at !== undefined && !pair(s.at,Number.isFinite)) ||
      (s.missed && typeof s.why !== 'string') ||
      s.base > s.lines.length || s.base !== (loaded(s) ? bridge?.length : 0)) return false;
  // Undo can shorten the page below the old lift index once that go is over.
  if (s.pending && (s.solved || s.mark || s.fresh < s.base || s.fresh >= s.lines.length || !s.contact)) return false;
  if (s.solved && (s.missed || !s.mark || s.lines.length <= s.base)) return false;
  const c = s.contact;
  return c === undefined || (elapsed(c?.wait) && integer(c.at) && aid(c.help) && c.help <= s.most && bool(c.asked));
}

function event(e, archived = false) {
  if (!key(e?.problem) || !integer(e.when) || !day(e.day) || !elapsed(e.waited)) return false;
  if (e.type === 'left') return e.visit === undefined || (integer(e.visit) && e.visit > 0);
  return e.type === 'go' && e.stop === Number(e.problem[0]) && integer(e.visit) && e.visit > 0 &&
    ['own','miss','changed','asked','returned','laterDay'].every(k => bool(e[k])) &&
    typeof e.why === 'string' && Number.isFinite(e.reach) && aid(e.help) && aid(e.most) && e.help <= e.most &&
    ((archived && e.lines === undefined) || drawing(e.lines));
}
const openGo = e => integer(e?.at) && day(e.day) && typeof e.why === 'string' &&
  Number.isFinite(e.reach) && pair(e.start,Number.isFinite) && aid(e.help) && aid(e.most) &&
  (e.asked === undefined || bool(e.asked)) && (e.leftAt === undefined || (integer(e.leftAt) && elapsed(e.waited)));
const history = a => a === null || (record(a) && list(a.recent,event) &&
  (a.active === undefined || key(a.active)) && record(a.open) &&
  Object.entries(a.open).every(([k,e]) => key(k) && openGo(e)) &&
  integer(a.misses) && integer(a.retries) && integer(a.returns));
const visit = v => integer(v?.visit) && day(v.day) && stop(v.stop) && aid(v.most) && integer(v.misses) &&
  (v.make === undefined || validMake(v.make)) &&
  (v.slow === undefined || bool(v.slow)) && (v.keptTrying === undefined || bool(v.keptTrying)) &&
  integer(v.retries) && list(v.waits,elapsed) && list(v.left,key) && list(v.returned,key);

// Only the old shared rolling log could have discarded earlier events.
// Carry that shortfall explicitly after the first trim. Never fill it with
// imagined tries or accept a newly truncated archive on the next restore.
function missingEvents(b) {
  const left = b.visits.reduce((n,v) => n+v.left.length,0);
  return b.goes.misses + b.kept.length + left - b.goes.recent.length - (b.archive?.length || 0);
}
function completeTrail(b) {
  const g = b.goes;
  if (!g) return !b.archive?.length;
  const missing = missingEvents(b);
  if (missing < 0) return false;
  const legacy = g.omitted === undefined && b.archive === undefined && g.recent.length === 120;
  if (!legacy && missing !== (g.omitted ?? 0)) return false;
  if (g.omitted !== undefined && (!integer(g.omitted) || (b.archive && !hasExamples(b.archive)))) return false;
  let misses = g.misses, solves = b.kept.length, retries = g.retries, returns = g.returns;
  for (const events of [b.archive || [],g.recent]) for (const e of events) {
    if (e.visit > b.visit || !b.met.includes(Number(e.problem[0]))) return false;
    if (e.type === 'left') continue;
    if (e.miss) misses--;
    else solves--;
    if (e.own) retries--;
    if (e.returned) returns--;
  }
  return misses >= 0 && solves >= 0 && misses + solves <= missing &&
    retries >= 0 && retries <= misses + solves && returns >= 0 && returns <= misses + solves;
}
function house(h, count) {
  const id = k => k === 'log' || (integer(k) && k < count);
  return integer(h?.flags) && h.flags <= 2 && integer(h.asleep) && record(h.places) &&
    list(h.front,k => id(k) && placed(h.places[k])) && h.front.length <= FOREGROUND && unique(h.front) &&
    Object.entries(h.places).every(([k,p]) => (k === 'log' || (id(+k) && String(+k) === k)) &&
      integer(p?.turn) && p.turn < 8 && ((p.x === undefined && p.y === undefined) ||
        (placed(p) && Math.abs(p.x) <= .48 && p.y >= -.573 && p.y <= .033)));
}

// validChase also accepts legacy totals alone. A Road snapshot has already
// been converted, so missing totals or a truncated ball list are not legacy.
function chase(c) {
  if (!integer(c?.won) || !integer(c.caught) || !list(c.balls,b => color(b?.c) &&
      Number.isFinite(b.r) && b.r >= .5 && b.r <= 40) || !validChase(c)) return false;
  const r = c.resume;
  if (r === undefined) return true;
  if (!record(r)) return false;
  if (r.finish) return r.tickles <= 1 && r.state === undefined && r.points === undefined;
  // Long runs trim old points, but the actors and loops still use absolute
  // distances along the original route. Keep the nonzero offset intact.
  return record(r.told) && elapsed(r.lengths[0]) && integer(r.hugs) &&
    r.strokes.every(l => color(l.c)) && r.ropes.every(l => color(l.c) && integer(l.n) && elapsed(l.at)) &&
    r.things.every(t => ['pool','flowers','wash'].includes(t.kind) && elapsed(t.r)) &&
    (r.hat == null || ['marigold','sock'].includes(r.hat) || (color(r.hat.c) && !!r.hat.p));
}

// An unfinished chase is independent of every crossing, flag, ball and
// stick. Discard just an unreadable run on a copy. The normal Road check
// still has to accept every other field before the copy can be used.
export function recoverChase(row) {
  if (!record(row) || !record(row.chase) || !Object.hasOwn(row.chase,'resume') || chase(row.chase)) return row;
  const {resume,...totals} = row.chase;
  return {...row,chase:totals};
}

// The same check runs on opening the room and before importing a backup.
// In particular, an unreadable page must never turn into a new visit.
export function validRoad(b) {
  if (b?.v !== 1 || !integer(b.visit) || b.visit < 1 || !list(b.visits,visit) ||
      b.visits.length !== b.visit || b.visits.some((v,i) => v.visit !== i+1) ||
      !list(b.met,stop) || !unique(b.met) || !list(b.skipped,n => b.met.includes(n)) || !unique(b.skipped) ||
      !list(b.kept,k => card(k) && b.met.includes(k.stop) && aid(k.most) && integer(k.slips) &&
        day(k.day) && (k.at === undefined || integer(k.at)) &&
        (k.help === undefined || (aid(k.help) && k.help <= k.most)) && drawing(k.lines)) ||
      !list(b.sticks,k => b.met.includes(k?.stop) && drawing(k.ink)) ||
      !history(b.goes) || (b.archive !== undefined && !list(b.archive,e => event(e,true))) || !completeTrail(b) ||
      !house(b.house,b.sticks.length) || b.house.asleep > b.visit || !chase(b.chase) ||
      !['level','wins','clean','shown','turn'].every(k => integer(b.ladder?.[k])) || !bool(b.ladder.ease) ||
      !list(b.ladder.evidence, e => key(e?.problem) && day(e.day)) ||
      !list(b.queue,card) || b.queue.length > 1 || !record(b.now)) return false;
  const deck = originalBridge(b);
  if (!list(b.flags,f => paper(f,deck) && b.met.includes(f.stop) && !f.solved && !f.pending) ||
      b.flags.length > 2 || !unique(b.flags.map(f => f.stop))) return false;
  // A missing flag or bridge would strand the next visit. Replaying a
  // completed page on top of a draft would silently discard her paper.
  const waiting = b.queue[0], s = b.now;
  if (b.visits.some(v => !b.met.includes(v.stop)) ||
      b.met.some(n => !b.kept.some(k => k.stop === n) && !b.flags.some(f => f.stop === n) && s.stop !== n) ||
      (!b.goes && (b.kept.length || b.visits.some(v => v.misses))) ||
      (b.goes && (b.goes.misses !== b.visits.reduce((n,v) => n+v.misses,0) ||
        b.goes.retries !== b.visits.reduce((n,v) => n+v.retries,0) ||
        b.goes.returns !== b.visits.reduce((n,v) => n+v.returned.length,0)))) return false;
  if (waiting && ((loaded(waiting) && !deck) || (waiting.flag !== undefined && !bool(waiting.flag)) ||
      (waiting.flag ? !b.flags.some(f => problem(f) === problem(waiting)) :
        b.flags.some(f => f.stop === waiting.stop)))) return false;
  if (s.done !== undefined || s.interlude !== undefined) {
    if (Object.keys(s).length !== 1) return false;
    if (s.done === true) return !waiting && b.house.asleep === b.visit;
    if (s.interlude === 'make') return !waiting && canMake(b) && b.visits.at(-1).make !== undefined &&
      b.house.asleep < b.visit;
    return s.interlude === 'house' ? !waiting : s.interlude === 'chase' && !!waiting;
  }
  return paper(s,deck) && s.visit === b.visit && b.visits.at(-1).stop === s.stop &&
    b.met.includes(s.stop) && waiting?.stop !== s.stop &&
    (b.flags.length <= 1 || (s.warm === true && waiting?.flag === true)) &&
    !b.flags.some(f => f.stop === s.stop) && (!s.solved || (b.kept.length > 0 && problem(b.kept.at(-1)) === problem(s)));
}

export function begin(book, day) {
  book.visits.push({ visit:book.visit, day, most:0, misses:0, retries:0, waits:[], left:[], returned:[] });
  book.queue = itinerary(book);
}
export async function loadBook(io) {
  const saved = recoverChase(await io.getStrict('kv',ROAD_SAVE));
  if (saved !== undefined) {
    if (!validRoad(saved)) throw Error('This road needs its original save.');
    const book = structuredClone(saved);
    if (book.goes) {
      const omitted = missingEvents(book);
      if (omitted) book.goes.omitted = omitted;
      trimHistory(book);
    }
    return book;
  }
  const old = recoverChase(await io.getStrict('kv',DRAW_SAVE));
  if ((old != null && !record(old)) || !validChase(old?.chase)) throw Error('The old chase could not be read.');
  return { v:1, visit:0, flags:[], kept:[], sticks:[], met:[], skipped:[], visits:[],
    ladder:ladder.start(), goes:null, house:{places:{},front:[],flags:0,asleep:0}, chase:chaseOf(old?.chase) };
}
