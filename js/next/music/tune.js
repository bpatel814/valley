// The copying game in the music treehouse, pure choosing: how long a tune is, when the band
// dances to it, and how much of it she has to hold in her own head.
//
// A tune starts with two or three players. Each time she copies it she picks who joins in at the
// end, until it is long enough for a dance. What grows with her is `ear`: a few clean copies and the
// last faces on the board close up. The first one always says where to start, and the last is the one
// she picked herself.
// A slip opens that face again, and two slips in one tune give one back.
export const WHO = Object.freeze(['ba', 'dada', 'mama', 'veer']);
export const MOST = 7, STEP = 640, EARS = MOST + 2;

const whole = (v, most) => Math.max(0, Math.min(most, Math.floor(Number(v) || 0)));
/** How long her tune gets before everybody dances to it. A little longer each time. */
export const goal = (tunes = 0) => Math.min(MOST, 4 + whole(tunes, 1e6));
/** How the band starts. The very first two are as different as they come: a drum and a xylophone. */
export function fresh(tunes = 0, rnd = Math.random) {
  if (!tunes) return ['ba', 'veer'];
  const out = []; while (out.length < 3) { const left = WHO.filter(w => !out.includes(w)); out.push(left[Math.floor(rnd() * left.length)]); } return out;
}
/** How many faces, from the last one back, are closed. The first closes last of all. */
export const shut = (ear = 0, length = 0) => Math.max(0, Math.min(length, whole(ear, EARS) - 2));
export const listenBetter = (ear, { slips = 0, shown = false } = {}) => whole(ear + (slips > 1 ? -1 : !slips && !shown ? 1 : 0), EARS);
/** Her own taps, in her own time, but never with a hole in it from looking for somebody. */
export function song(taps) { let at = 0; return taps.map((t, i) => ({ who: t.who, at: i ? at += Math.max(120, Math.min(820, t.at - taps[i - 1].at)) : 0 })); }
export const evenly = (order, step = STEP) => order.map((who, i) => ({ who, at: i * step }));
// A rolling strip of six marks made by the player. Intervals are stored
// relative to one another and only within this saved world.
export function keyMarks(list) {
  return (Array.isArray(list) ? list : []).slice(-6)
    .filter(m => Number.isInteger(m?.n) && m.n >= 0 && m.n <= 12)
    .map((m, i) => ({ n: m.n, gap: i ? Math.max(130, whole(m.gap, 960)) : 0 }));
}
export function restoredEar(raw) { const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; return { v: 1, ear: whole(s.ear, EARS), tunes: whole(s.tunes, 1e6), best: whole(s.best, MOST), ...(s.keys?.length ? { keys: keyMarks(s.keys) } : {}) }; }
