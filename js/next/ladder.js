// A look reveals nothing. A hint counts as a solve, but only unprompted
// solutions to different problems on different days are evidence of ownership.
export const helpKind = h => h === 'shown' || h >= 3 ? 'shown' : h === 'hint' || h === 2 ? 'hint' : 'none';
export const stronger = (a, b) => [a, b].map(helpKind).reduce((x, y) =>
  x === 'shown' || y === 'shown' ? 'shown' : x === 'hint' || y === 'hint' ? 'hint' : 'none');
const whole = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
export function makeLadder({ need = 2, clean = 2, skip = true, shown = 'stay', max = Number.MAX_SAFE_INTEGER } = {}) {
  const cap = n => Math.min(whole(n), max);
  const start = (seen = 0) => ({ level: cap(seen), wins: 0, clean: 0, shown: 0, ease: false, evidence: [], turn: 0 });
  const next = rec => cap(whole(rec?.level) - (rec?.ease ? 1 : 0));
  function owned(rec) {
    const a = rec?.evidence || [];
    return a.some(x => a.some(y => x.day && y.day && x.problem && y.problem && x.day !== y.day && x.problem !== y.problem));
  }
  function done(rec, { slips = 0, help = 'none', most, day, problem, eligible = true } = {}) {
    const r = { ...start(), ...rec };
    r.level = cap(r.level);
    r.turn = whole(r.turn) + 1;
    const kind = stronger(help, most);
    if (kind === 'shown') {
      r.shown = whole(r.shown) + 1;
      r.clean = 0;
      // The Road keeps the outstanding flag independently of the next stop.
      if (shown === 'on') { r.level = cap(r.level + 1); r.wins = 0; }
      else if (r.shown >= 2) r.ease = true;
      return r;
    }
    r.shown = 0;
    if (r.ease && r.level > 0) { r.ease = false; return r; }
    r.ease = false;
    const alone = kind === 'none' && eligible;
    if (alone && typeof day === 'string' && day && problem != null && String(problem) && !owned(r)) {
      // Keep the first observation plus one other day or picture. Once a pair
      // proves transfer, repeated play cannot crowd the evidence out.
      const item = { day, problem: String(problem) };
      const prior = Array.isArray(r.evidence) ? r.evidence : [];
      const other = prior.find(x => x.day !== day && x.problem !== item.problem);
      if (other) r.evidence = [other, item];
      else if (!prior.some(x => x.day === day && x.problem === item.problem)) r.evidence = [prior[0], item].filter(Boolean);
    }
    r.wins = whole(r.wins) + 1;
    r.clean = alone && !slips ? whole(r.clean) + 1 : 0;
    const leap = skip && r.clean >= clean;
    if (r.wins >= need || leap) {
      r.level = cap(r.level + (leap ? 2 : 1));
      r.wins = 0;
      if (leap) r.clean = 0;
    }
    return r;
  }
  return Object.freeze({ start, next, done, owned });
}
