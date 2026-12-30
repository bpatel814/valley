import { available, markBeat } from '../tinu.js';

// Three friends at a time leaves room to walk. A sleeping friend never takes
// either of the other two places. A skipped errand can't hold up an invitation.
const others = ['bear', 'puppy', 'penguin', 'chellar', 'squirrel'];
export const PASSES = 6;
export function circle(book, day, roster = new Set([...others,'tinu'])) {
  const game = book.game || {}, old = game.who;
  const visiting=['home','shop','road'].some(k=>book.beats[k]===day);
  const bunny = (!game.retry && available(book, 'green', day)) || available(book, 'ball', day) || (book.beats.ball && !visiting);
  const free = id => roster.has(id) && (others.includes(id) || (id === 'tinu' && bunny));
  const busy = book.later?.day === day && roster.has(book.later.who) ? book.later.who : null;
  const join = roster.has('tinu') && available(book, 'ball', day) ? 'tinu' :
    book.later?.who && !busy && free(book.later.who) ? book.later.who : null;
  const offset = (book.games || 0) % others.length;
  const choices = [...others.slice(offset), ...others.slice(0, offset)];
  // If she closed the game on her turn, it is still her turn when she returns.
  const resume = free(old) && old !== busy && ['wave','ball','reply'].includes(game.phase);
  const guest = resume ? old : join;
  const faces = [...new Set([guest, busy, bunny && 'tinu', ...choices].filter(id => free(id) || (id === 'tinu' && busy === id && !visiting)))].slice(0, 3);
  [faces[0], faces[1]] = [faces[1], faces[0]];
  return { faces, busy, who: guest, phase: resume ? game.phase : join ? 'join' : 'walk',
    pass: resume ? (game.pass || 0) : 0 };
}

export function reply(book, who, day) {
  const first = who === 'tinu' && markBeat(book, 'green', day);
  book.asked = (book.asked || 0) + 1;
  book.firstWave ||= day;
  // The friend she asks after a no is free. Never chain two refusals.
  const later = first || (!book.game?.retry && !available(book, 'green', day) && book.asked >= (book.restAt || 4));
  if (later) {
    book.later = { who, day };
    book.restAt = book.asked + 4;
  }
  book.game = later ? { retry: true } : { phase: 'ball', who, pass: 0 };
  return later;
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
