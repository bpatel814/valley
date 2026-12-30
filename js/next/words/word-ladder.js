import { makeLadder } from '../ladder.js';
import { FAMILY } from './hand.js';
import { WORDS, PRACTICE, PICTURES } from './book.js';

export const TRACE = 0, LOOK = 1, PEEK = 2, REMEMBER = 3;
const ladder = makeLadder({max:REMEMBER});
const delay = [1,3,7,16,35];
const after = (day,n) => new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export const first = (word,alone = false) => ({
  ...ladder.start(word === 'RAYNA' ? REMEMBER : alone ? PEEK : LOOK),
  visits:0, due:'', picture:0, gap:0, hers:[]
});
export const level = (save,word) => ladder.next(save.words?.[word] || first(word));
export const owned = rec => ladder.owned(rec);
const ready = (r,day) => !r?.rest || r.rest <= day;

// Only a whole word can climb. Picking a card, copying the suffix or ticking
// a paper invitation earns no memory evidence, however many times she does it.
export function finish(save,word,{day,visit,slips = 0,help = 'none',picture = 0,swap = false,exposed = false}) {
  if (!WORDS.includes(word) || swap) return save;
  const row = save.words?.[word] || first(word);
  if (row.lastVisit === visit) return save;
  const step = ladder.next(row);
  const canCount = step === REMEMBER && !exposed && !save.exposed?.[word]?.includes(day) &&
    row.lastDay !== day && help === 'none';
  const rec = ladder.done(row,{day,slips,help:step === TRACE ? 'none' : help,
    problem:canCount ? PICTURES[word][picture] : null});
  rec.visits = row.visits+1;
  rec.lastVisit = visit;
  rec.lastDay = day;
  rec.picture = 1-picture;
  rec.step = ladder.next(rec);
  rec.same = step === rec.step && !canCount ? (row.same || 0)+1 : 0;
  rec.rest = rec.same >= 3 ? after(day,7) : '';
  if (rec.rest) rec.same = 0;
  rec.gap = canCount ? Math.min(delay.length-1,(row.gap || 0)+1) : 0;
  rec.due = after(day,canCount ? delay[row.gap || 0] : 1);
  // The shared ladder saves just the two transfer examples. Paper invitations
  // can also follow later, genuinely independent days.
  rec.hers = canCount ? [...(row.hers || []),day].slice(-40) : row.hers || [];
  rec.owned = owned(rec);
  rec.lastHelp = help;
  return {...save,words:{...save.words,[word]:rec}};
}

const whole = word => ({word,swap:false});
const swap = word => ({word,swap:true});
// Imported cards are her work, but she has never played the changing-letter game.
// A single errand for Ba can come before her first visit to the courtyard.
const opening = save => !save.visits || (save.from === 'ba-house' && save.visits === 1);

export function today(save,day) {
  const book = save.words || {}, visit = (save.visits || 0)+1;
  if (opening(save)) {
    const jobs = [whole('CAT'),swap('HAT'),swap('BAT')];
    if (!book.RAYNA && !save.cards?.RAYNA) jobs.unshift(whole('RAYNA'));
    return jobs;
  }
  const available = w => ready(book[w],day) && (!book[w]?.due || book[w].due <= day);
  const list = PRACTICE.filter(available);
  const byAge = (a,b) => (book[a]?.due || '').localeCompare(book[b]?.due || '') ||
    (book[a]?.lastVisit || 0)-(book[b]?.lastVisit || 0);
  const known = w => book[w]?.visits || book[w]?.imported;
  const due = list.filter(known).sort(byAge);
  const fresh = list.filter(w => !known(w));
  const plan = [];
  // A long break can bring the whole line due at once. Keep room for a
  // new word, and at most two requests to remember a whole spelling.
  let recalls = 0;
  const offer = w => {
    if (!w || plan.length >= 3 || plan.includes(w)) return;
    if (level(save,w) === REMEMBER) {
      if (recalls >= 2) return;
      recalls++;
    }
    plan.push(w);
  };
  // Matching drafts already resume in begin() on the opening visit. Put
  // the oldest remaining draft into today's plan before choosing its final
  // swap, so bringing back a name never separates a change from its A and T.
  offer(Object.keys(save.pending || {}).find(w => WORDS.includes(w)));
  if (visit === 2 && due.includes('CAT')) offer('CAT');
  offer(due[0]);
  // By the second visit a family name can bring someone into the courtyard.
  if (visit === 2 && !book.MAMA) offer('MAMA');
  if (visit % 4 === 0 && available('RAYNA')) offer('RAYNA');
  offer(fresh[0]);
  // An empty plan is a chance to play with her own ink. Never fill the
  // gaps with tomorrow's words and reset their spacing ahead of time.
  for (const w of [...due,...fresh]) offer(w);
  // Leave a real word on the paper to change. A requested swap is short play,
  // never used in place of the next day's whole-word recall.
  const jobs = plan.map(whole);
  // Selection above still owns spacing and the recall limit. Within each
  // group, ask from memory before showing any examples with the same ending.
  jobs.sort((a,b)=>Number(FAMILY.includes(a.word))-Number(FAMILY.includes(b.word)) ||
    Number(level(save,b.word) === REMEMBER)-Number(level(save,a.word) === REMEMBER));
  const last = jobs.at(-1)?.word;
  if (FAMILY.includes(last)) jobs.push(swap(FAMILY[(FAMILY.indexOf(last)+1)%FAMILY.length]));
  return jobs;
}

export function askFor({written = [],max = 5} = {}) {
  const have = new Set(written);
  return PRACTICE.find(w => w.length <= max && !have.has(w)) || null;
}

export function tagsFor(written,max = 3) {
  const have = [...new Set(written)].filter(w => WORDS.includes(w));
  const alike = FAMILY.filter(w => have.includes(w));
  return [...new Set([...(alike.length >= 2 ? alike : []),...have])].slice(0,max);
}

export function paperDue(save,day) {
  if (save.paper?.asked || save.paper?.last === day || save.paper?.next > (save.days || 1)) return null;
  return FAMILY.find(w => save.words?.[w]?.hers?.includes(day)) || null;
}

export function familyWords(save = {}) {
  const records = WORDS.filter(w => save.words?.[w]);
  return {
    owned:records.filter(w => owned(save.words[w])),
    paper: FAMILY.includes(save.paper?.asked?.word) ? save.paper.asked : null,
    recent:records.filter(w => save.words[w].lastDay).map(word => {
      const r = save.words[word];
      return {word,day:r.lastDay,help:r.lastHelp,days:r.hers || []};
    }).sort((a,b)=>b.day.localeCompare(a.day)).slice(0,9)
  };
}
