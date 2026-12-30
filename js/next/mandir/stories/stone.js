import { bounds, pathLength } from '../../../engine/geom.js';

// Her hand stays in the story box. No word card, sign, receipt or gallery entry.
export const STORY_KEY = 'next:story-box:v1';
export const STILL = 1000;
export const reachesSea = (dy, side) => -dy >= Math.max(26, side * .055);

export function freshStone() {
  return { step: 'plain', draft: null, aided: false, together: false, placed: 0 };
}

const object = value => value && typeof value === 'object' && !Array.isArray(value);
const validPoint = p => object(p) && Number.isFinite(p.x) && Number.isFinite(p.y)
  && p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100 && (p.p == null || Number.isFinite(p.p));
const validPaths = paths => Array.isArray(paths) && Object.keys(paths).length===paths.length &&
  paths.every(line => Array.isArray(line) && line.length && Object.keys(line).length===line.length && line.every(validPoint));

export function validDraft(draft,word='RAM') {
  return draft?.word === word && Array.isArray(draft.cells) && draft.cells.length === word.length &&
    Object.keys(draft.cells).length===word.length && draft.cells.every((c,i) => validPaths(c?.paths) &&
      ['picked','backwards','contextual','erased'].every(k=>c[k]===undefined || typeof c[k]==='boolean') &&
      (c.margin === undefined || validPaths(c.margin)) &&
      (c.folded === undefined || (c.folded === c.paths.length && canTuck(c.paths))) &&
      (c.char === '' || (c.char === word[i] && c.paths.length)));
}

// Only after an inconclusive read. Keep room for a shaky or re-traced letter.
export function crowded(paths) {
  const {w,h}=bounds(paths.flat());
  return Math.min(w,h)>35 && paths.reduce((n,line)=>n+pathLength(line),0)>550;
}

// Only called after the reader rejects a shape and rules out a missing
// piece. An upright, crossbar or unfinished arch is still editable.
export function canTuck(paths) {
  if (!paths.length) return false;
  if (crowded(paths)) return true;
  const {w,h}=bounds(paths.flat());
  if (Math.min(w,h)<26) return false;
  return paths.reduce((n,line)=>n+pathLength(line),0) > Math.max(w,h)*2.45;
}

export function makeRoom(cell,count) {
  cell.margin=[...(cell.margin || []), ...cell.paths.splice(0,count)];
  delete cell.folded;
}

// A tap, a tiny flick or chalk in a later square never asks Ba to finish this one.
export function triedLetter(cell) {
  if (!cell || cell.char) return false;
  return cell.paths.some(line => line.some(p => Math.hypot(p.x-line[0].x,p.y-line[0].y) >= 20));
}

const hasInk = draft => draft?.cells.some(c => c.paths.length);
function validStone(s) {
  if (!s || !['plain','write','push','build','end'].includes(s.step)) return false;
  if (s.draft !== null && !validDraft(s.draft)) return false;
  if (s.extra) {
    if (!['build','end'].includes(s.step)) return false;
    const {slot,word,draft,step,together} = s.extra;
    if (!((slot===1 && word==='RAM') || (slot===2 && word==='SITA')) ||
      (draft!==null && !validDraft(draft,word)) ||
      (step==='write' ? s.placed!==slot : step!=='push' || !hasInk(draft) ||
        (!together && !draft.cells.every(c=>c.char)))) return false;
  }
  if (typeof s.aided !== 'boolean' || typeof s.together !== 'boolean') return false;
  if (s.step === 'plain' && s.draft !== null) return false;
  if (s.step === 'build') {
    if (s.placed !== 1 && s.placed !== 2) return false;
  } else if (s.placed !== (s.step === 'end' ? 3 : 0)) return false;
  if (s.step === 'plain' || s.step === 'write') return !s.together;
  return hasInk(s.draft) && (s.together ? s.aided : s.draft.cells.every(c => c.char));
}

// Unknown story ids stay intact. Never reinterpret a damaged or newer box as empty.
export function openBook(raw) {
  if (raw === undefined) return { v:1, stories:{stones:{now:freshStone(), last:[], told:0}} };
  const s = raw?.stories?.stones;
  if (raw?.v !== 1 || !object(raw.stories) || !validStone(s?.now) ||
    !Number.isSafeInteger(s.told) || s.told < 0 || !Array.isArray(s.last) ||
    s.last.length !== Math.min(3,s.told) || s.last.some(p => !validStone(p) || p.step !== 'end') ||
    (s.told ? !validStone(s.first) || s.first.step !== 'end' : s.first != null || s.now.step === 'end') ||
    (s.goes && (!Array.isArray(s.goes.recent) || !object(s.goes.open)))) {
    throw new Error('Cannot read the story box');
  }
  return raw;
}

export function putStone(story, day) {
  const s = story.now;
  if (s.step !== 'push' && s.step !== 'build') return;
  if (++s.placed < 3) { s.step = 'build'; return; }
  s.step = 'end';
  const page = { ...s, day };
  story.days ||= [];
  if (!story.days.includes(day)) story.days.push(day);
  story.first ||= page;
  story.last = [...story.last, page].slice(-3);
  story.told++;
}
