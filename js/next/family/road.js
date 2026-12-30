// Read the event trail, never the ladder. A retry, a change and a solve are
// different things. A return may be a retry, but time away isn't thinking time.
import { WAY, inkLength } from '../draw/way.js';
export const ROAD = 'next:road:v1';
const titles = {1:'The bridge', 2:'The wall', 3:'The pond', 4:'Elephant’s bridge', 5:'The deep river', 7:'The mango tree'};
const aid = ['No hint', 'A look', 'A hint', 'The game showed a start', 'The game made it easier'];
const list = xs => Array.isArray(xs) ? xs : [];
const seconds = s => s < 1 ? 'under a second' : Math.round(s) + (Math.round(s) === 1 ? ' second' : ' seconds');
const ink = e => list(e?.lines).filter(l => Array.isArray(l?.p) && l.p.length &&
  l.p.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])));
export const actual = e => e?.type === 'go' && typeof e.miss === 'boolean' && e.problem &&
  !e.tap && !e.scribble && e.why !== 'knot' && inkLength(ink(e).at(-1)?.p || []) >= WAY.tap*1000;

// Preserve the axes across every attempt. Cropping each line to its own box
// makes a short bridge and one that crosses the whole gap look identical.
function views(goes) {
  const points = goes.flatMap(e => ink(e).flatMap(l => l.p));
  let left = 0, right = 1000, top = Infinity, bottom = -Infinity;
  for (const [x,y] of points) {
    left = Math.min(left,x); right = Math.max(right,x);
    top = Math.min(top,y); bottom = Math.max(bottom,y);
  }
  const h = Math.max(400,bottom-top+52), offset = (h-top-bottom)/2;
  return goes.map(e => ({
    day:e.day,
    label:e.miss ? 'Try ' + e.number : 'It worked',
    how:e.most >= 2 ? aid[e.most] : '',
    marks:{w:right-left+52,h,strokes:ink(e).map(l => ({
      color:l.c || '#146d71', width:22, points:l.p.map(([x,y]) => [x-left+26,y+offset])
    }))}
  }));
}

function attempts(archive,events) {
  const pending = new Map(), sets = [];
  // A thinned line can have a shorter path than the original. Archived
  // results have already been judged. Even a result without ink counts
  // toward the next picture's number, but cannot be shown as a picture.
  function count(e) {
    const id = e.problem, run = pending.get(id) || { pictures:[], n:0 };
    run.n++;
    if (ink(e).length) {
      if (!run.pictures.length) sets.push(run.pictures);
      run.pictures.push({...e,number:run.n});
    }
    if (e.miss) pending.set(id,run);
    else pending.delete(id);
  }
  for (const e of archive) {
    if (e?.type === 'go' && e.problem && typeof e.miss === 'boolean' &&
        !e.tap && !e.scribble && e.why !== 'knot') count(e);
  }
  for (const e of events) if (actual(e)) count(e);
  return sets;
}
const distinct = rows => [...new Set(rows.filter(Boolean))];
const place = stop => Number.isInteger(stop) && titles[stop] || '';
function visitFacts(v, events) {
  const recent = events.filter(e => e?.visit === v.visit && actual(e));
  const waits = list(v.waits).filter(n => Number.isFinite(n) && n >= 0);
  const spot = id => place(events.findLast(e => e?.problem === id && place(e.stop))?.stop) || 'an earlier stop';
  const left = distinct(list(v.left).map(spot)), back = distinct(list(v.returned).map(spot));
  const retry = Number.isSafeInteger(v.retries) && v.retries >= 0 ? v.retries : null;
  return [
    ['Time before trying again', waits.length ? waits.slice(-3).map(seconds).join(', ') + (waits.length > 3 ? ' (last three)' : '') : 'No wait recorded'],
    ['Tried again on her own', retry == null ? 'No count saved' : retry + (retry === 1 ? ' time' : ' times')],
    ['Most game help', aid[v.most] || 'No help record'],
    ['Left unfinished', left.join(', ') || 'None recorded'],
    ['Came back to', back.join(', ') || 'None recorded'],
    ['Last stop', place(v.stop) || place(recent.at(-1)?.stop) || 'No stop saved']
  ];
}
export function roadView(book = {}) {
  const archive = list(book?.archive), events = list(book?.goes?.recent);
  const v = list(book?.visits).findLast(row => Number.isInteger(row?.visit));
  const sets = attempts(archive,events);
  const seq = sets.findLast(s => s.length > 1 && !s.at(-1).miss) ||
    sets.findLast(s => s.length > 1) || sets.at(-1) || [];
  const show = seq.length > 3 ? [...seq.slice(0,2),seq.at(-1)] : seq;
  // A single visit can span several days. Match the last dated action
  // in that visit, keeping its opening date intact in the saved book.
  const trail = [...archive,...events];
  const last = v && trail.findLast(e => e?.visit === v.visit && typeof e.day === 'string' && e.day);
  return {day:last?.day || v?.day, facts:v ? visitFacts(v,trail) : [],
    title:place(seq[0]?.stop), pictures:views(show)};
}
