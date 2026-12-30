// The newest sixty drawings are working copies. The older trail keeps every
// result, in play order (two genuine tries can share a clock time and ink).
const FULL = 60;

// Forty points across the picture. Keep both ends of every stroke, even
// when there are more than twenty strokes. Never thin a stick or a crossing.
function miniature(lines) {
  let spare = 40 - 2 * lines.length;
  let inside = lines.reduce((n,l) => n + l.p.length - 2,0);
  if (inside <= spare) return lines;
  return lines.map(({c,p}) => {
    const take = inside && spare > 0 ? Math.round(spare * (p.length-2) / inside) : 0;
    spare -= take;
    inside -= p.length-2;
    return { c, p:Array.from({length:take+2}, (_,i) => p[Math.round(i*(p.length-1)/(take+1))]) };
  });
}

// A crossing beats a miss. Otherwise take the farthest, then the one with
// less help. On a tie keep the earlier example. A replay can reuse the ID.
function better(a,b) {
  if (a.miss !== b.miss) return !a.miss;
  return a.reach > b.reach || (a.reach === b.reach && a.most < b.most);
}
function examplesOf(archive) {
  const examples = new Map();
  for (const e of archive) {
    if (e.type !== 'go') continue;
    const row = examples.get(e.problem);
    if (!row) examples.set(e.problem,{ first:e, best:e, last:e });
    else {
      if (better(e,row.best)) row.best = e;
      row.last = e;
    }
  }
  return examples;
}
export function hasExamples(archive) {
  for (const { first, best, last } of examplesOf(archive).values()) {
    if (!first.lines || !best.lines || !last.lines) return false;
  }
  return true;
}
function compact(archive) {
  const examples = examplesOf(archive);
  for (const e of archive) {
    if (e.type !== 'go' || !e.lines) continue;
    const row = examples.get(e.problem);
    if (e === row.first || e === row.best || e === row.last) e.lines = miniature(e.lines);
    else delete e.lines;
  }
}

export function trimHistory(book) {
  const events = book.goes?.recent;
  if (!events || events.length <= FULL) return;
  let count = 0;
  const split = events.findLastIndex(e => e.type === 'go' && ++count === FULL);
  if (split <= 0) return;
  if (!book.archive) {
    book.archive = [];
    book.goes.omitted ??= 0; // distinguish a lost archive from a legacy 120-event log
  }
  for (const e of events.splice(0,split)) book.archive.push(e);
  compact(book.archive);
}

// Let shared goes.js judge the new event with all open misses intact. Its
// 120-event limit would silently evict ink on a long series of departures.
export function recordEvent(book, action, ...args) {
  const recent = book.goes?.recent || [];
  const next = action({ ...book.goes, recent:[] }, ...args);
  recent.push(...next.recent);
  book.goes = { ...next, recent };
  trimHistory(book);
  return next.recent[0];
}
