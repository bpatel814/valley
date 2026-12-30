// The old room's normaliseRoom drops unfamiliar words and damaged tags. A
// restore must keep the original row, or reject it before replacing any ink.
import { WORDS } from './book.js';
import { cardWord } from './valid.js';

export const LEGACY_KEY = 'next:words-room:v1';
const record = x => !!x && typeof x === 'object' && [Object.prototype,null].includes(Object.getPrototypeOf(x));
const list = (a,check) => {
  if (!Array.isArray(a)) return false;
  for (let i=0;i<a.length;i++) if (!check(a[i],i)) return false;
  return true;
};
const line = (a,check) => list(a,check) && a.length > 0;
const index = (i,word) => Number.isInteger(i) && i >= 0 && i < word.length;
const pressure = n => n == null || (Number.isFinite(n) && Number.isFinite(n * 100));
const coord = (n,max=64000) => Number.isFinite(n) && Math.abs(n) <= max;
const packed = p => Array.isArray(p) && coord(p[0]) && coord(p[1]) && pressure(p[2]);
// A finished tag fits several glyphs side by side and moves the leftmost
// point to the origin. Allow ink well outside the usual 100-unit box.
const point = p => record(p) && coord(p.x,30000) && coord(p.y,30000) && pressure(p.p);

function draft(word,d) {
  if (!record(d) || d.word !== word || (d.v !== undefined && d.v !== 1) ||
      d.letters?.length !== word.length || !list(d.letters,(l,i)=>record(l) &&
        (l.c === undefined || l.c === word[i]) && (l.done === undefined || typeof l.done === 'boolean'))) return false;
  // Coach.state packs both accepted and undecided strokes. Some archived
  // words outside the new lessons used the older object-point layout.
  const stroke = s => record(s) && (s.l !== undefined || s.p !== undefined
    ? index(s.l,word) && line(s.p,packed)
    : !WORDS.includes(word) && index(s.letter,word) && line(s.pts,point));
  return list(d.strokes,stroke) && (d.pool === undefined || list(d.pool,stroke)) &&
    (d.strokes.length > 0 || !!d.pool?.length);
}

function label(word,t) {
  return record(t) && (t.word === undefined || t.word === word) &&
    Number.isSafeInteger(t.updatedAt) && t.updatedAt >= 0 &&
    (t.inkColors === undefined || list(t.inkColors,c=>typeof c === 'string')) &&
    t.snapshots?.length === word.length && list(t.snapshots,(s,i)=>record(s) &&
      (s.glyph === undefined || s.glyph === word[i]) &&
      (s.version === undefined || s.version === 1) &&
      (s.coordinateSpace === undefined || s.coordinateSpace === 'glyph') &&
      list(s.strokes,pts=>line(pts,point)));
}

const entries = (map,check) => map === undefined || (record(map) &&
  Object.entries(map).every(([word,value])=>!cardWord(word) || check(word,value)));

export function validLegacyWords(row) {
  return record(row) && row.v === 1 &&
    entries(row.drafts,draft) && entries(row.labels,label);
}

// The older room still owns its originals. Only the outgoing copy changes.
export function recoverLegacyWords(row) {
  if (!record(row) || row.v!==1) return null;
  const kept={...row};
  for (const [key,check] of [['labels',label],['drafts',draft]]) {
    if (row[key]===undefined) continue;
    if (!record(row[key])) { delete kept[key]; continue; }
    kept[key]=Object.fromEntries(Object.entries(row[key]).filter(([word,item])=>!cardWord(word) || check(word,item)));
  }
  return Object.keys(kept.labels || {}).length || Object.keys(kept.drafts || {}).length ? kept : null;
}
