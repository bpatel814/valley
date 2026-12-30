// One petal or arch is enough, anywhere around the circle. A dot is
// connected by ink, not by having been touched once. Work from saved strokes
// so a lifted finger, a rotation or coming back later keep the same gap.
import { turn } from './plan.js';

const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
const point = ([x,y]) => ({x,y});
const gap = (a,b) => dist(point(a),point(b));
const route = line => line.reduce((s,q,i) => s + (i ? gap(q,line[i-1]) : 0), 0);

// Permit an ordinary change of grip. Taps never make a stroke, even together.
function strokes(marks) {
  const paths = [];
  for (const m of marks.slice(-20)) {
    if (m.k === 'wipe' || m.k === 'paw') { paths.length = 0; continue; }
    if (m.k !== 'line' || !m.p || m.p.length < 2 || route(m.p) < 17) continue;
    // Each new stroke is also a fresh attempt. Starting over at the dot
    // where an earlier scribble ended must not inherit the scribble.
    for (const last of paths) {
      if (gap(last.at(-1),m.p[0]) <= 26) last.push(...m.p);
      else if (gap(last[0],m.p[0]) <= 26) last.unshift(...m.p.toReversed());
      else if (gap(last.at(-1),m.p.at(-1)) <= 26) last.push(...m.p.toReversed());
      else if (gap(last[0],m.p.at(-1)) <= 26) last.unshift(...m.p);
    }
    paths.unshift([...m.p]);
    paths.length = Math.min(paths.length,10);
  }
  return paths;
}

// A line can pass through a dot between two pointer samples.
function samples(line) {
  const path = [point(line[0])];
  for (let i=1; i<line.length; i++) {
    const a = path.at(-1), b = point(line[i]);
    const count = Math.max(1, Math.ceil(dist(a,b)/7));
    for (let j=1; j<=count; j++) path.push({ x:a.x+(b.x-a.x)*j/count, y:a.y+(b.y-a.y)*j/count });
  }
  return path;
}

function follow(path, dots, closed) {
  const count = dots.length;
  const step = (a,b) => closed ? (b-a+count)%count === 1 ? 1 : (a-b+count)%count === 1 ? -1 : 0 : Math.abs(b-a) === 1 ? b-a : 0;
  const hits = [];
  let length = 0;
  for (let i=0; i<path.length; i++) {
    const p = path[i];
    if (i) length += dist(p,path[i-1]);
    let index = -1, distance = 30;
    for (let j=0; j<count; j++) {
      const d = dist(p,dots[j]);
      if (d < distance) { index = j; distance = d; }
    }
    if (index < 0) continue;
    const last = hits.at(-1);
    if (last?.index !== index) hits.push({index,length,distance,p});
    else if (distance < last.distance) Object.assign(last, {length,distance,p});
  }
  const chain = [];
  let direction = 0;
  const closest = dots.map(() => Infinity);
  for (const h of hits) closest[h.index] = Math.min(closest[h.index],h.distance);
  for (const hit of hits) {
    // A curl crosses itself. Passing a nearby dot on the other side of the
    // crossing isn't a visit if she came right up to it later.
    if (hit.distance > closest[hit.index]+12) continue;
    const prev = chain.at(-1);
    if (prev) {
      const next = step(prev.index,hit.index);
      const span = dist(dots[prev.index],dots[hit.index]);
      // Skip jitter on the boundary between very close dots.
      if (hit.length-prev.length < Math.min(17,span*.52)) continue;
      if (!next || direction && next !== direction || hit.length-prev.length > span*2.35+20) return [];
      direction = next;
    }
    chain.push(hit);
    if (chain.length === count + Number(closed)) break;
  }
  if (chain.length < 2) return [];
  // The first part of an arbitrary scribble should not buy a flower.
  if (chain.at(-1).length-chain[0].length < length*.65) return [];
  return chain.map(h => h.index);
}

export function joinedDots(dots, marks, fold, closed, only = null) {
  let best = [];
  const slices = only ?? Array.from({length:fold},(_,i)=>i);
  const need = dots.length + Number(closed);
  if (dots.length < 2) return { joined:false, seen:[] };
  const sectors = slices.map(k => dots.map(d => turn(d,k,fold)));
  for (const line of strokes(marks)) {
    const path = samples(line);
    for (const points of sectors) {
      const chain = follow(path,points,closed);
      if (chain.length > best.length) best = chain;
      if (best.length === need) return {joined:true,seen:best};
    }
  }
  // For an unfinished loop, keep its two open ends visible.
  return { joined:false, seen:closed ? best.slice(1,-1) : best.slice(0,-1) };
}
