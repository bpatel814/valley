import { available, markBeat } from '../tinu.js';

const others = ['bear', 'puppy', 'penguin', 'chellar', 'squirrel'];
export const PASSES = 6;

// Only the friend who was already eating can decline. The first play date
// stays easy however many games they play, and the next friend is always free.
const snackTime = (book, day) => !book.game?.retry && !book.later && book.games >= 3 &&
  book.firstWave && book.firstWave < day && book.asked >= Math.max(3, (book.restAt || 4) - 1);

export function circle(book, day, roster = new Set([...others,'tinu'])) {
  const game = book.game || {}, old = game.who, games = book.games || 0;
  const busy = book.later?.day === day && roster.has(book.later.who) ? book.later.who : null;
  const visiting = ['home','shop','road'].some(k => book.beats[k] === day);
  const returning = available(book, 'ball', day);
  // On the third game Tinu can be the one to ask. He gets his own first
  // turn as a guest, without spending either of the two story visits.
  const invite = games === 2 && book.asked >= 2 && !book.played?.tinu &&
    !book.beats.green && !game.retry && !Object.values(book.beats).includes(day);
  const bunny = !visiting && (old === 'tinu' || busy === 'tinu' || returning || invite ||
    book.beats.ball || (book.asked >= 3 && available(book, 'green', day)));
  const free = id => roster.has(id) && (others.includes(id) || id === 'tinu' && bunny);
  const resume = free(old) && old !== busy && ['wave','ball','reply'].includes(game.phase);
  // A child can join by rolling back or by going straight to Puppy.
  if (!resume && !old && !games && !book.firstWave && !book.asked && !book.later &&
      !book.beats.green && !Object.keys(book.played || {}).length && free('puppy')) {
    return { faces:['puppy'], who:'puppy', phase:'incoming', pass:0, intro:true };
  }
  const join = (returning || invite) && free('tinu') ? 'tinu' :
    !busy && free(book.later?.who) ? book.later.who : null;
  const who = resume ? old : join;
  const offset = games % others.length;
  const choices = [...others.slice(offset), ...others.slice(0, offset)];
  const count = busy || book.beats.green || games >= 2 ? 4 : 2;
  const faces = [...new Set([who, busy, 'tinu', ...choices].filter(free))].slice(0,count);
  if (faces.length >= 3) [faces[0], faces[1]] = [faces[1], faces[0]];
  const phase = resume ? game.phase : join ? 'join' : 'walk';
  const eating = !busy && snackTime(book,day) && ['walk','wave','reply'].includes(phase) ?
    (faces.includes('tinu') ? 'tinu' : faces[1]) : null;
  return { faces, busy, eating, who, phase, pass:resume ? (game.pass || 0) : 0 };
}

export function reply(book, who, day, eating = circle(book,day).eating) {
  const later = who === eating && snackTime(book,day);
  if (who === 'tinu') markBeat(book, 'green', day);
  book.asked = (book.asked || 0) + 1;
  book.firstWave ||= day;
  if (later) {
    book.later = { who, day };
    book.restAt = book.asked + 4;
  }
  book.game = later ? { retry:true } : { phase:'ball', who, pass:0 };
  return !!later;
}

export function passTo(book, who, pass, day) {
  if (who === 'tinu') markBeat(book, 'ball', day);
  if (book.later?.who === who) delete book.later;
  book.played[who] = day;
  book.game = pass < PASSES ? { phase: 'ball', who, pass } : null;
  if (!book.game) book.games = (book.games || 0) + 1;
}

export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// Project the push on the line between players. The cross component picks
// which side the friend has to reach to. It isn't a test of fine motor control.
export function push(a, b, dx, dy, elapsed) {
  const x = b.x - a.x, y = b.y - a.y, d = Math.max(1, Math.hypot(x,y));
  const along = (dx*x + dy*y) / d;
  if (along < Math.min(38, d * .19)) return null;
  return {
    reach: clamp(along / d, 0, 1),
    side: clamp((dx*y - dy*x) / d, -d*.24, d*.24),
    speed: clamp(along / Math.max(100, elapsed), .1, 1.4),
  };
}
