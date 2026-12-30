import { cleanTrace, wideEnough } from '../../../world/aarti-path.js';
import { resumeFor, loopCount, headingTurn } from '../../../world/mandir-puja.js';

export const FAMILY = ['ba', 'dada', 'rayna'];
export const WHYS = ['diya', 'circles', 'bell', 'sweet', 'ganpati', 'hanuman', 'adult'];
const only = (list, choices) => [...new Set((Array.isArray(list) ? list : []).filter(v => choices.includes(v)))];
const positive = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
const valid = p => p && [p.x, p.y].every(k => Number.isFinite(k) && k >= 0 && k <= 1);
export function position(point, bounds) {
  return { x: Math.min(1, Math.max(0, point.x / bounds.width)), y: Math.min(1, Math.max(0, point.y / bounds.height)) };
}
export const inRoom = (p, bounds) => ({ x: p.x * bounds.width, y: p.y * bounds.height });

// Turn is the *next* old-format completion number. A later completed puja,
// even in the old game, supersedes this partial one. A new day alone doesn't.
export function resumeAarti(saved, old, day) {
  const prior = resumeFor(old, day);
  const fromOld = old.today && !prior.complete && old.today.day === day;
  const s = saved?.today;
  const live = s?.turn === old.done + 1 && ['circle', 'offer', 'closing'].includes(s.stage);
  const p = live ? s : fromOld ? { lit: prior.did, circles: prior.rounds, ...prior } : {};
  const lit = only(p.lit, ['diya', 'agarbatti']);
  const circles = lit.includes('diya') ? positive(p.circles) : 0;
  const gave = circles >= 2 ? only(p.gave, FAMILY) : [];
  if (gave.length < 3) {
    const self = gave.indexOf('rayna');
    if (self !== -1) gave.splice(self, 1);
  }
  const offered = only(p.offered, ['ganpati','hanuman']);
  return {
    turn: old.done + 1, day, lit, circles, gave,
    stage: circles >= 2 ? 'offer' : 'circle',
    plate: valid(p.plate) ? p.plate : null,
    arc: Array.isArray(p.arc) ? p.arc.filter(valid).slice(-300) : [],
    trail: cleanTrace(p.trail), offered,
    flowers: Object.fromEntries(offered.map(id => [id, Math.min(3, positive(p.flowers?.[id]) || 1)])),
    bhog: only(p.bhog, ['ganpati','hanuman']), shared: only(p.shared, FAMILY),
    why: WHYS.includes(p.why) ? p.why : '', bell: !!p.bell
  };
}

// A torn or interrupted completion can be retried from the new save.
// Never synthesize a completion out of an ordinary unfinished circle.
export function interrupted(p, done) {
  return p?.stage === 'closing' && (p.turn === done || p.turn === done + 1) &&
    positive(p.turn) && positive(p.circles) >= 2 && Array.isArray(p.lit) && p.lit.includes('diya') &&
    /^\d{4}-\d{2}-\d{2}$/.test(p.day) && Number.isFinite(p.at) && p.at > 0;
}

export function take(p, person) {
  if (p.stage !== 'offer' || !FAMILY.includes(person) || p.gave.includes(person)) return false;
  if (person === 'rayna' && p.gave.length !== 2) return false;
  p.gave.push(person);
  return true;
}

// Heading alone can count a zigzag or scribble. Check the path also swept
// around a centre and enclosed area. Use smooth knots for a trembling hand.
export function sweep(points) {
  if (points.length < 5 || !wideEnough(points)) return 0;
  const path = points.map((p, i) => {
    if (!i || i === points.length - 1) return p;
    const a = points[i - 1], b = points[i + 1];
    return { x: (2*p.x+a.x+b.x)/4, y: (2*p.y+a.y+b.y)/4 };
  });
  const xs = path.map(p => p.x), ys = path.map(p => p.y);
  const l = Math.min(...xs), t = Math.min(...ys), w = Math.max(...xs)-l, h = Math.max(...ys)-t;
  if (Math.min(w, h) < 19 || Math.min(w, h) < Math.max(w, h)*.24) return 0;
  let angle = 0, travel = 0, area = 0, length = 0, rawLength = 0;
  const azimuth = p => Math.atan2((p.y-t)/h-.5, (p.x-l)/w-.5);
  for (let i=1; i<path.length; i++) {
    const p = path[i-1], q = path[i], a = azimuth(q) - azimuth(p);
    const step = Math.atan2(Math.sin(a), Math.cos(a));
    angle += step; travel += Math.abs(step);
    length += Math.hypot(p.x-q.x, p.y-q.y);
    // Smoothing can flatten a whole row of up/down scrubs into one
    // gentle curve. Check the original travel too, with room for shakes.
    rawLength += Math.hypot(points[i].x-points[i-1].x, points[i].y-points[i-1].y);
    if (rawLength > (w+h)*3.5) return 0;
    area += (p.x-path[0].x)*(q.y-path[0].y) - (q.x-path[0].x)*(p.y-path[0].y);
  }
  if (Math.abs(angle) < travel*.7 || length > (w+h)*2.65 || Math.abs(area) < w*h*.62) return 0;
  if (Math.abs(angle) >= Math.PI*1.62 && (loopCount(path, 5) || Math.abs(angle) >= Math.PI*1.8)) return 1;
  return Math.abs(angle) >= Math.PI*.91 && Math.abs(headingTurn(path, 5)) > 1.4 ? .5 : 0;
}

// Consume one real round at a time. A straight approach to the shrine
// shouldn't cost her the first circle, nor should reversing cost the next.
export function roundAtEnd(path) {
  const n = path.length;
  for (let start = 0; start < n-5; start += Math.max(1, Math.floor(n/18))) {
    const arc = path.slice(start);
    if (sweep(arc) === 1) return arc;
  }
  return null;
}
