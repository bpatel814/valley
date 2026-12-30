// Each outing offers at most two problems. A flag owns its paper, so the
// same problem must never be scheduled again as a fresh blank page.
export const STOPS = Object.freeze([1, 2, 3, 4, 5, 7]);
export const problem = s => s.stop + ':' + s.lap;
const loaded = stop => stop === 4 || stop === 5;

export function originalBridge(book) {
  return book.kept.find(k => k.stop === 1 && k.lines.length)?.lines;
}

export function itinerary(book) {
  const deck = originalBridge(book);
  const wall = book.flags.some(s => s.stop === 2);
  const allowed = n => !(n === 3 && wall) && (!loaded(n) || deck) && !book.flags.some(s => s.stop === n);
  const fresh = STOPS.filter(n => !book.met.includes(n));
  if (book.flags.length) {
    // A second departure leaves a returning paper. Only offer a new idea
    // when there's room to keep that one too. With the wall still flagged,
    // Elephant can try the bridge she built before Kitty needs a ladder.
    const papers = book.flags.filter(s => !(s.stop === 3 && wall));
    const flags = papers.map(({stop,lap}) => ({stop,lap,flag:true}));
    const newStop = fresh.find(n => !(wall && n === 3));
    if (book.flags.length === 1 && papers[0].returning && newStop && allowed(newStop))
      return [{stop:newStop,lap:0}, flags[0]];
    const warm = book.kept.findLast(k => k.most < 2 && allowed(k.stop));
    if (warm) return [{ stop:warm.stop, lap:warm.lap, warm:true }, flags[0]];
    return flags;
  }
  const queue = [];
  // Keep the order of ideas. If her first bridge is still unfinished,
  // don't make up a straight bridge for Elephant or open the orchard early.
  for (const stop of fresh) {
    if (!allowed(stop) || queue.length >= (book.visit <= 2 ? 2 : 1)) break;
    queue.push({ stop, lap:0 });
  }
  // The oldest outstanding harder lap comes first. After that, rotate
  // through the same six ideas with the physical quantities moved.
  const repeats = STOPS.filter(n => allowed(n) && book.met.includes(n)).map(stop => {
    const last = book.kept.findLastIndex(k => k.stop === stop);
    const lap = book.kept.reduce((v,k) => k.stop === stop ? Math.max(v, k.lap + 1) : v, 1);
    return { stop, lap: lap === 1 && book.skipped.includes(stop) ? 2 : lap, last };
  }).sort((a,b) => a.lap - b.lap || a.last - b.last);
  for (const { stop, lap } of repeats) {
    if (queue.length >= 2) break;
    queue.push({ stop, lap });
  }
  return queue;
}

export function canMake(book) {
  return !book.flags.length && STOPS.every(stop => book.kept.some(k =>
    k.stop === stop && (k.lap > 0 || book.skipped.includes(stop))));
}

// A double step can only retire a harder repeat of an idea already solved
// cleanly. Even that idea comes back with a variation on a later outing.
export function skipRepeat(book, before) {
  if (book.ladder.level <= before + 1) return;
  const solved = book.kept.find(k => k.lap === 0 && k.most < 2 && !k.slips &&
    !book.skipped.includes(k.stop) && !book.kept.some(h => h.stop === k.stop && h.lap > 0) &&
    !book.flags.some(f => f.stop === k.stop) && !book.queue.some(f => f.stop === k.stop));
  if (solved) book.skipped.push(solved.stop);
}
