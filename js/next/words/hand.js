import { bounds, pathLength, resampleCount } from '../../engine/geom.js';
import { almost } from '../own-hand.js';

// Scale the reader's density limit to the mark, even for a tiny doodle.
// A lone bar, upright or unfinished letter is still editable.
export function tangledInk(paths) {
  if (!paths.length) return false;
  const b = bounds(paths.flat());
  const size = Math.max(b.w,b.h);
  const length = paths.reduce((n,line)=>n+pathLength(line),0);
  return paths.length > 7 || length > 6.4*size;
}

// A star-like scrawl can stay under the density limit. Look for three
// reversals and two separated crossings on THIS stroke. Leave a narrow
// letter or a stroke retraced in the opposite direction on the card.
export function starKnot(path) {
  const {w,h}=bounds(path), size=Math.max(w,h), length=pathLength(path);
  if (!(size>0) || w<.35*size || length<4*size || length>6.4*size) return false;
  const pts=resampleCount(path,Math.round(length/(.08*size))+1);
  let turns=0, retraced=0;
  for (let i=2; i<pts.length-2; i++) {
    const a=pts[i-2], b=pts[i], c=pts[i+2];
    const u=b.x-a.x, v=b.y-a.y, x=c.x-b.x, y=c.y-b.y;
    if (u*x+v*y<-.25*Math.hypot(u,v)*Math.hypot(x,y)) { turns++; i+=2; }
  }
  if (turns<3) return false;
  for (let i=0; i<pts.length; i++) {
    const a=pts[i], b=pts[pts.length-1-i];
    if (Math.hypot(a.x-b.x,a.y-b.y)<.12*size) retraced++;
  }
  if (retraced>.8*pts.length) return false;
  let first;
  for (let i=1; i<pts.length; i++) for (let j=i+3; j<pts.length; j++) {
    const a=pts[i-1], b=pts[i], c=pts[j-1], d=pts[j];
    const u=b.x-a.x, v=b.y-a.y, s=d.x-c.x, t=d.y-c.y, det=u*t-v*s;
    if (!det || Math.abs(det)<.45*Math.hypot(u,v)*Math.hypot(s,t)) continue;
    const f=((c.x-a.x)*t-(c.y-a.y)*s)/det;
    const g=((c.x-a.x)*v-(c.y-a.y)*u)/det;
    if (f<=0 || f>=1 || g<=0 || g>=1) continue;
    const x=a.x+u*f, y=a.y+v*f;
    if (!first) first={x,y};
    else if (Math.hypot(first.x-x,first.y-y)>.1*size) return true;
  }
  return false;
}

// Only delay a reading when the number of strokes and the absent part
// agree. Many complete Ys and rounded Ms fit a partial template too.
export function pendingPart(ink, char) {
  const missing = char === 'M' && ink.length === 3 ? [0,3]
    : char === 'N' && ink.length === 2 ? [1]
    : char === 'A' && ink.length === 2 ? [0,1] : null;
  if (!missing) return null;
  const part = almost(ink,char);
  return missing.includes(part?.without) ? part : null;
}

// A pair of strokes can double back through the same small space often
// enough to resemble a B. A deliberate stem and its two loops stay put.
export function crossedKnot(ink) {
  if (ink.length !== 2) return false;
  const {w,h} = bounds(ink.flat()), size = Math.max(w,h);
  if (!size || pathLength(ink[0])+pathLength(ink[1]) <= 4.5*size) return false;
  if (ink.some(line => {
    const b = bounds(line);
    return b.h > .55*size && b.w < .35*b.h && pathLength(line) < 1.25*b.h;
  })) return false;
  let turns = 0;
  for (const line of ink) {
    const pts = resampleCount(line,Math.max(3,Math.round(pathLength(line)/(.1*size))+1));
    for (let i = 2; i < pts.length; i++) {
      const a = pts[i-2], b = pts[i-1], c = pts[i];
      const dx=b.x-a.x, dy=b.y-a.y, x=c.x-b.x, y=c.y-b.y;
      if (dx*x+dy*y < -.2*Math.hypot(dx,dy)*Math.hypot(x,y) && ++turns >= 2) return true;
    }
  }
  return false;
}

// The picture names the request. Only a real written word can change the wearer.
export const FAMILY = ['CAT', 'HAT', 'BAT', 'RAT', 'MAT'];
// She can discover SAT on any family card. Never ask for it or add it to the ladder.
export const FREE_WORDS = [...FAMILY,'SAT'];
export const slotsFor = (word, i, swap) => swap && !i && FAMILY.includes(word)
  ? FREE_WORDS.map(w => w[0]).join('') : word[i];

export function blankCell() { return { paths: [], char: '', backwards: false, picked: false }; }

// Two long, separate uprights can look very like H to a distance-based reader.
// Wait for the middle. A bar joined to either stem already spans the gap.
export function onlyStems(paths) {
  if (paths.length !== 2) return false;
  const [l,r] = paths.map(bounds).sort((a,b) => a.x - b.x);
  const high = Math.max(l.h,r.h);
  return Math.min(l.h,r.h) > high * .48 && Math.max(l.w,r.w) < high * .32 &&
    r.x - l.x - l.w > high * .09;
}

// Some children start with the crossbar. Keep that stroke as the crossbar
// of the example, instead of showing a confusing second line underneath it.
export function guideParts(char, paths, model) {
  if (!'AH'.includes(char) || paths.length !== 1) return model;
  const b = bounds(paths[0]);
  return b.w > 22 && b.h < b.w * .2 && b.x < 42 && b.x+b.w > 58 && b.y > 30 && b.y < 70
    ? model.slice(0,2) : model;
}

export function blankCard(word) {
  return { word, cells: Array.from(word, blankCell) };
}

export function restoreCard(word, stored, swap, free = false) {
  if (stored?.word !== word || !Array.isArray(stored.cells) || stored.cells.length !== word.length) return blankCard(word);
  const cells = stored.cells.map((cell, i) => {
    if (!Array.isArray(cell?.paths) || !cell.paths.every(line => Array.isArray(line) && line.length &&
      line.every(p => Number.isFinite(p?.x) && Number.isFinite(p?.y)))) return blankCell();
    const accepted = cell.paths.length && /^[A-Z]$/.test(cell.char) && slotsFor(word, i, swap, free).includes(cell.char);
    return { ...blankCell(), ...cell, char: accepted ? cell.char : '' };
  });
  return { word, cells };
}

export function written(card) {
  return card.cells.every(c => c.char && c.paths.length) ? card.cells.map(c => c.char).join('') : '';
}

export function changeFirst(card) {
  const actual = written(card);
  if (!FAMILY.includes(actual) || !FAMILY.includes(card.word)) return null;
  const index = FAMILY.indexOf(card.word);
  const word = actual !== card.word ? card.word : FAMILY[(index + 1) % 3];
  return { word, cells: [blankCell(), ...card.cells.slice(1)] };
}
