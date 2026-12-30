// This shelf owns the room, not the original writing archive. Read old ink again
// each visit so a trip back to an older release cannot make a newer card disappear.
import db from '../../state/db.js';
import { flushMeadowLabelWrites, MEADOW_LABELS_KEY, normaliseMeadowLabel } from '../../state/meadow-labels.js';
import { today } from '../../state/session.js';
import { WORDS as catalog, RETIRED_FAMILY_WORDS } from '../../data/words.js';
import memory from '../writing-memory.js';
import { marksFrom } from '../ink-paint.js';
import { WORDS } from './book.js';
import { first } from './word-ladder.js';
import { LEGACY_KEY, validLegacyWords } from './legacy.js';
import { blankCard } from './hand.js';
import { ROOM_KEY, cardWord, marksOK, validWords, recoverWords } from './valid.js';
import { setAside } from '../recovery.js';

export { ROOM_KEY };
const allowed = new Set([...WORDS,...catalog.map(w => w.word),...Object.keys(RETIRED_FAMILY_WORDS)]);
// Old spellings keep their original ink. Only the portrait is shared.
export const archivePicture = word => cardWord(word) &&
  catalog.find(w => w.word === (RETIRED_FAMILY_WORDS[word] || word))?.art;
const read = k => db.getStrict('kv',k);
const version = () => db.rowVersion?.('kv',ROOM_KEY);
const damaged = () => Error('This writing shelf could not be opened safely.');

// Only a successful room open owns a writer. Looking at the line elsewhere
// never takes its turn. The database orders strokes on this row, even across
// a restore, so submit the frozen snapshot before pagehide can give up the pen.
let owner, tail = Promise.resolve();
export async function store(save) {
  if (!owner || owner.save !== save || owner.version !== version()) throw Error('This writing visit has ended.');
  if (!validWords(save)) throw damaged();
  const write = db.put('kv',ROOM_KEY,structuredClone(save),owner.version);
  tail = write.catch(()=>{});
  if (await write === false) throw Error('The writing shelf changed.');
}

function snapshots(word,tag) {
  if (!Array.isArray(tag.snapshots) || tag.snapshots.length !== word.length ||
      (tag.word !== undefined && tag.word !== word) || !Number.isSafeInteger(tag.updatedAt)) throw damaged();
  const paths = [];
  for (const [letter,s] of tag.snapshots.entries()) {
    if (!Array.isArray(s?.strokes) || (s.glyph !== undefined && s.glyph !== word[letter])) throw damaged();
    for (const pts of s.strokes) {
      if (!Array.isArray(pts) || !pts.length || !pts.every(q=>Number.isFinite(q?.x) && Number.isFinite(q?.y))) throw damaged();
      paths.push({letter,pts});
    }
  }
  return paths.length ? marksFrom(word,paths,{colors:tag.inkColors}) : null;
}

function fromLegacy(word,d) {
  if (d?.word !== word || (d.v !== undefined && d.v !== 1) || !Array.isArray(d.letters) ||
      d.letters.length !== word.length || !Array.isArray(d.strokes) ||
      (d.pool !== undefined && !Array.isArray(d.pool))) throw damaged();
  const draft = blankCard(word);
  for (const s of [...(d.strokes || []),...(d.pool || [])]) {
    const c = draft.cells[s?.l];
    if (!c || !Number.isInteger(s.l) || !Array.isArray(s.p) || !s.p.length ||
        !s.p.every(p=>Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))) throw damaged();
    c.paths.push(s.p.map(([x,y,p])=>({x,y,p})));
    if (d.letters[s.l]?.done) c.char = word[s.l];
  }
  return draft.cells.some(c=>c.paths.length) ? draft : null;
}

async function archive() {
  if (memory.readyStrict) {
    try { return await memory.readyStrict(); }
    catch (e) { if (e.code!=='writing-format') throw e; }
  }
  const raw = await read(memory.WRITING_KEY);
  try { return memory.normaliseWriting(raw); } catch { return {words:{}}; }
}

async function meadow() {
  await flushMeadowLabelWrites();
  const raw=await read(MEADOW_LABELS_KEY);
  if (raw?.v!==1) return {};
  const labels={};
  for (const word of allowed) {
    try {
      const value=normaliseMeadowLabel(raw.labels?.[word]);
      if (value?.word===word) labels[word]=value;
    } catch { /* A single retired label cannot close the cupboard. */ }
  }
  return {labels};
}

function oldDraft(w,source) {
  if (!Array.isArray(source?.strokes)) return null;
  const strokes=lines=>Array.isArray(lines)?lines.filter(line=>Array.isArray(line?.p) && line.p.length &&
    validLegacyWords({v:1,drafts:{[w]:{...source,strokes:[line],pool:[]}}})):[];
  const d={...source,strokes:strokes(source.strokes),pool:strokes(source.pool)};
  return validLegacyWords({v:1,drafts:{[w]:d}}) ? fromLegacy(w,d) : null;
}

async function open(visit) {
  await tail;
  const before = version();
  const [raw,older,oldest,history] = await Promise.all([
    read(ROOM_KEY),read(LEGACY_KEY),meadow(),archive()
  ]);
  if (before !== version()) throw damaged();
  const repair=raw!==undefined && !validWords(raw);
  const legacy=older?.v===1 ? older : null;
  // The temporary database returns the stored object itself. Never lend that
  // object (or the original writing archive's marks) to the mutable room.
  const save = raw===undefined || repair ? recoverWords(raw) : structuredClone(raw);
  const cards = save.cards;
  for (const w of allowed) {
    if (!cardWord(w)) continue;
    const row = history.words?.[w];
    const latest = [row?.first,...(row?.recent||[])].findLast(e=>e && marksOK(e.marks,w));
    const tags = [oldest?.labels?.[w],legacy?.labels?.[w]].filter(t=>t &&
      validLegacyWords({v:1,labels:{[w]:t}})).sort((a,b)=>b.updatedAt-a.updatedAt);
    const kept = cards[w];
    if (latest && (!kept || (kept.day || today(kept.at)) < latest.day)) {
      cards[w] = {day:latest.day,marks:structuredClone(latest.marks)};
    }
    for (const tag of tags) {
      if (cards[w] && tag.updatedAt <= (cards[w].at || Date.parse(cards[w].day+'T23:59:59'))) continue;
      const marks = snapshots(w,tag);
      if (marksOK(marks,w)) { cards[w] = {at:tag.updatedAt,day:'',marks}; break; }
    }
    if (WORDS.includes(w) && !save.words[w] && ((cards[w] && !cards[w].play) || row)) {
      save.words[w] = {...first(w,!!row?.alone),imported:true};
    }
  }
  // Older rooms keep their original copy. Migrate only supported words and only
  // re-offer a draft if its actual ink changed since the last import.
  for (const w of [legacy?.word,...WORDS]) {
    if (!WORDS.includes(w)) continue;
    const d = legacy?.drafts?.[w];
    if (!d || save.pending[w] || save.current?.word === w) continue;
    const draft = oldDraft(w,d);
    if (!draft) continue;
    const ink = JSON.stringify(draft.cells);
    if (save.imports[w] === ink) continue;
    save.imports[w] = ink;
    save.pending[w] = {word:w,draft,help:'shown',began:true,legacy:true};
  }
  if (!validWords(save)) throw damaged();
  if (visit) {
    if (repair && owner===visit) await setAside(ROOM_KEY,raw,before,db);
    if (owner !== visit) throw Error('This writing visit has ended.');
    Object.assign(visit,{save,version:before});
  }
  return save;
}

export function load() {
  owner = {};
  return open(owner);
}

export async function herCards() {
  const save = await open();
  return new Map(Object.entries(save.cards).filter(([w])=>w !== 'SAT')
    .sort(([,a],[,b]) => (b.at || 0)-(a.at || 0)).map(([w,c]) => [w,c.marks]));
}
