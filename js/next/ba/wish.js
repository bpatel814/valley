// What Ba and Dada want, one thing at a time. A room full of things to touch has no aim; a wish has.
// Pure data, no page needed: the facts of the room go in, the one wish of this moment comes out.
//   flowers  ten marigolds for the toran, counted one by one
//   word     somebody dreams of something: find the word that says it, among the ones she wrote
//   write    the same dream, but she has not written that word yet
//   picture  her newest picture has no place on the wall
//   food     what they bought at her shop, first to Bhagwan and then shared
//   rangoli  one for the step, today
//   puja     the aarti, today
import { whatHappens, nextWord, HERE, COMES, HOSTS, TORAN } from './plan.js';

export const TEN = 10;
const EVERY_DAY = ['flowers', 'word', 'rangoli', 'puja'], AFTER = ['write', 'flowers', 'word'];
/** A day has the same few wishes, beginning with another one each day. */
export const wishesOf = turn => { const k = turn % EVERY_DAY.length; return [...EVERY_DAY.slice(k), ...EVERY_DAY.slice(0, k), ...AFTER]; };
export const cleanAsked = raw => ({ day: typeof raw?.day === 'string' ? raw.day.slice(0, 10) : '', turn: Math.max(0, Math.min(1e6, Number(raw?.turn) | 0)), done: (Array.isArray(raw?.done) ? raw.done : []).filter(k => EVERY_DAY.includes(k) || AFTER.includes(k)).slice(-12), words: (Array.isArray(raw?.words) ? raw.words : []).filter(w => typeof w === 'string').slice(-24) });
export function askedToday(asked, today) { return asked?.day === today ? asked : { day: today, turn: asked?.day ? asked.turn + 1 : 0, done: [], words: [] }; }

// The trip may have made several new tags. Only the request she carried
// out, not a guess from the cards she brought back, finishes this errand.
export function errandDone(f,asked) {
  if (f.fresh) return f.fresh === asked && !f.asked.done.includes('write') ? 'write' : null;
  return f.rangoli && nextWish({...f,rangoli:false})?.kind === 'rangoli' ? 'rangoli' : null;
}

/** Who dreams: Dada if he is just himself, else Ba. A person is always missed by Ba. */
const dreamer = (word, dressed) => (COMES[word] ? 'ba' : HERE[word] || HOSTS.find(h => !dressed.includes(h)) || 'dada');
function reading(word, f) {
  const available = f.own.filter(w => !f.worn.includes(w));
  const similar = f.lesson?.tagsFor(available,3) || [];
  const others = [...new Set([...similar,...available])].filter(w => w !== word).slice(0, 2);
  const at = (word.length + f.asked.done.length) % (others.length + 1);
  return { kind: 'word', word, who: dreamer(word, f.dressed), words: [...others.slice(0, at), word, ...others.slice(at)] };
}
/** f: { asked, food, picture, fresh, toran, own, worn, dressed, rangoli, puja }. The wish, or null: they have all they want. */
export function nextWish(f) {
  if (f.food) return { kind: 'food', who: 'ba' };
  if (f.fresh) return { ...reading(f.fresh, f), fresh: true };
  if (f.picture) return { kind: 'picture', who: 'ba', picture: f.picture };
  const done = [...f.asked.done];
  for (const kind of wishesOf(f.asked.turn)) {
    const had = done.indexOf(kind); if (had >= 0) { done.splice(had, 1); continue; }
    if (kind === 'flowers' && f.toran < TORAN) return { kind, who: 'ba', upto: (Math.floor(f.toran / TEN) + 1) * TEN };
    if (kind === 'rangoli' && !f.rangoli || kind === 'puja' && !f.puja) return { kind, who: 'ba' };
    if (kind === 'word') {
      // Her own words, her name last. The very first time Ba lends her one.
      const own = f.own.length ? [...f.own.filter(w => w !== 'RAYNA'), ...f.own.filter(w => w === 'RAYNA')] : f.lesson ? [] : ['CAT'];
      const word = own.find(w => !f.worn.includes(w) && !f.asked.words.includes(w) && (f.lesson || !HERE[w]) && whatHappens(w, dreamer(w, f.dressed)));
      if (word) return reading(word, f);
    }
    if (kind === 'write') {
      const word = f.lesson ? f.lesson.askFor({place:'ba',written:f.own,max:5}) : nextWord(f.own);
      if (word) return { kind, word, who: dreamer(word, f.dressed) };
    }
  }
  return null;
}
