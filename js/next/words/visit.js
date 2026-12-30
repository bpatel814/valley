import { FAMILY, FREE_WORDS, blankCard, restoreCard, written, blankCell } from './hand.js';
import { WORDS } from './book.js';
import { LOOK, PEEK, REMEMBER, TRACE, today, level, finish, paperDue } from './word-ladder.js';

const valid = j => WORDS.includes(j?.word) && (!j.swap || FAMILY.includes(j.word));
const differentDay = (s,day) => s.day !== day;
const jobFor = word => ({word,swap:false});
const freshTurn = (word,swap,step,picture) => ({
  word,swap,step,picture,help:'none',slips:0,began:false,draft:blankCard(word)
});

// Keep every stroke. Finishing yesterday's card is practice, never proof
// of writing the whole word from memory today, even after a detour via Ba.
function crossDate(s,day) {
  for (const t of [s.current,...Object.values(s.pending)]) {
    if (t?.began && !t.play && t.draft.cells.some(c=>c.paths.length)) t.exposed = true;
  }
  s.days++;
  s.day = day;
  s.memory = null;
}

// nextAfter already saved the card and its credit before the reaction.
// A new date needs new requests, unless Ba is still waiting for the card.
export function resumeReaction(s,day,{from}={}) {
  return !!s.transition && !from && (!differentDay(s,day) ||
    (s.from === 'ba-house' && s.transition.correct));
}

export function startVisit(s,day,{word,from,requestedWord}={}) {
  s.transition = null;
  const away = differentDay(s,day);
  if (away) crossDate(s,day);
  const current = s.current;
  const requested = from === 'ba-house' && WORDS.includes(word);
  // A half-written request stays put. Only the first cell of an encore
  // is new ink. The A and T must never keep an empty encore open.
  if (valid(current) && current.play) {
    if (current.draft.cells[0].paths.length) {
      if (!away && !requested) return;
      s.freeDraft = current;
    }
  } else if (!requested && valid(current) && (current.began || !away)) {
    if (away) s.visits++;
    return;
  }
  if (valid(current) && current.began && !current.play) s.pending[current.word] = current;
  s.queue = requested ? [jobFor(word)] : today(s,day);
  s.visits++;
  s.from = requested ? from : null;
  s.requestedWord = requested && requestedWord === word ? word : null;
  s.current = null;
  s.pose = 'ready';
  s.played = {};
  s.complete = 0;
  s.memory = null;
}

// A free change started on another day is still hers. Give it back at
// the end, after today's requests, without making it the next lesson.
export function parkedChange(s) {
  if (s.from || !s.freeDraft) return null;
  s.current = s.freeDraft;
  delete s.freeDraft;
  s.pose = s.current.word;
  return s.current;
}

// The shelf's printable marks are cropped and rounded. Only the last
// complete family draft has her original paths in each letter's own box.
export function freeChange(s) {
  const last = s.latestFamily;
  if (s.from || s.current || s.queue?.length || s.freeDraft || s.paper?.asked ||
      !FAMILY.includes(last?.word)) return null;
  const card = restoreCard(last.word,last,true,true);
  return FREE_WORDS.includes(written(card)) ? structuredClone(card) : null;
}

export function begin(s,job,previous) {
  const word = job.word;
  if (!valid(job)) throw new Error('Unavailable word');
  const swap = !!job.swap && (!!job.play || FAMILY.includes(written(previous || blankCard('CAT'))));
  const step = swap ? LOOK : level(s,word);
  const turn = freshTurn(word,swap,step,s.words[word]?.picture || 0);
  if (swap && previous) turn.draft.cells = [blankCell(),...previous.cells.slice(1)];
  else if (s.pending[word]) {
    Object.assign(turn,s.pending[word]);
    delete s.pending[word];
    turn.draft = restoreCard(word,turn.draft,FAMILY.includes(word));
  }
  turn.play = !!job.play;
  // A first change is still a new spelling. A different real word can
  // interrupt Look, but mustn't turn the retry into a memory test.
  turn.copy = !turn.play && step === LOOK && (!swap || !s.cards[word]);
  s.current = turn;
  return turn;
}

export const unassisted = t => !t.swap && !t.repair && t.step === REMEMBER && !t.exposed && t.help === 'none';
export const visibleWord = t => !!t && !t.play && (t.copy || (!t.swap &&
  (t.step === LOOK || t.step === TRACE || (t.step === PEEK && !t.began))));

// Finish the requested whole cards. If she wrote one from memory today,
// the paper game can take the place of the optional first-letter change.
export function paperWord(s, day) {
  if (s.from || !s.memory || !s.words?.[s.memory]?.hers?.includes(day)) return null;
  return paperDue(s,day) ? s.memory : null;
}

// Conceal the suffix as well as the target, including from the first frame
// of the preceding job. Free play after the last job may show the whole line.
export function covered(s,t) {
  const hidden = new Set();
  function hide(word) {
    if (FAMILY.includes(word)) FREE_WORDS.forEach(w=>hidden.add(w));
    else hidden.add(word);
  }
  if (!t.play && t.step >= PEEK) hide(t.word);
  if (paperWord(s,s.day)) hide(s.memory);
  for (const job of s.queue || []) {
    if (!job.swap && (s.pending?.[job.word]?.step ?? level(s,job.word)) >= PEEK) hide(job.word);
  }
  return hidden;
}

export function nextAfter(s,result,day) {
  if (s.day && differentDay(s,day)) crossDate(s,day);
  const t = s.current, actual = result.word;
  const correct = t.play || t.word === actual;
  s.cards[actual] = {marks:result.sheet,day,at:Date.now(),backwards:result.draft.cells.map(c=>c.backwards),play:t.play || t.swap || !correct};
  s.played[actual] = (s.played[actual] || 0)+1;
  if (!correct) {
    // A different real word leaves the original invitation open.
    // Her own A and T still belong to this whole request. Keep a real
    // change-one-letter job separate even after several different words.
    t.repair = true;
    t.began = true;
    t.draft = {word:t.word,cells:[blankCell(),...result.draft.cells.slice(1)]};
    return {correct:false};
  }
  if (!t.swap && !t.play) {
    const exposed = !unassisted(t) || s.exposed?.[actual]?.includes(day);
    const updated = finish(s,actual,{day,visit:s.visits,help:t.help,slips:t.slips,picture:t.picture,exposed});
    s.words = updated.words;
    const stuck = t.letters?.findIndex(l=>l.aid === 'shown' || l.misses || l.piece);
    if (stuck >= 0) s.words[actual].stuck = stuck;
    if (s.words[actual]?.hers.includes(day) && FAMILY.includes(actual) && !exposed) s.memory = actual;
  }
  s.complete++;
  s.current = null;
  return {correct:true,whole:!t.swap && !t.play};
}
