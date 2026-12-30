// Per-place evidence. A real miss remains open across a trip home. Thinking
// time is measured at the next stroke's start, never at the end of a show.
const level = v => v === 'hint' ? 2 : v === 'shown' ? 3 : Math.min(4, Math.max(0, Number(v) || 0));
const keyOf = p => String(p ?? '');
const keep = rec => ({ recent: [], open: {}, misses: 0, retries: 0, returns: 0, ...rec });
const add = (r, e) => { r.recent = [...r.recent, e].slice(-120); return r; };
const current = (r, problem) => keyOf(problem ?? r.active);

export function helped(rec, help, problem, asked = false) {
  const r = keep(rec), id = current(r, problem), pending = r.open[id];
  if (pending) r.open = { ...r.open, [id]: { ...pending, help: Math.max(pending.help, level(help)), asked: pending.asked || asked } };
  return r;
}
export function left(rec, at = Date.now(), problem, waited) {
  const r = keep(rec), id = current(r, problem), pending = r.open[id];
  if (!pending || pending.leftAt != null) return r;
  const elapsed = Number.isFinite(waited) ? waited : Math.max(0, at - pending.at);
  r.open = { ...r.open, [id]: { ...pending, leftAt: at, waited: elapsed } };
  return add(r, { type: 'left', problem: id, when: at, day: pending.day, waited: elapsed / 1000 });
}
export function go(rec, { problem, stop, miss, help, most, asked = false, at = Date.now(), started = at,
  day, visit, ink, lines = ink, why = '', reach = 0, waited, start, closed, tap = false, scribble = false } = {}) {
  const r = keep(rec), id = keyOf(problem ?? stop);
  if (!id || tap || scribble || why === 'knot') return r;
  const prev = r.open[id], back = prev?.leftAt != null;
  const step = Math.max(level(help), level(prev?.help));
  // Asking for just a look is recorded separately. Without a hint she
  // still found her next idea herself.
  const own = !!prev && step <= 1;
  const ms = Number.isFinite(waited) ? waited : back ? prev.waited : prev ? started - prev.at : 0;
  const changed = !!prev && (prev.why !== why || reach - prev.reach >= .06 ||
    (prev.start && start && Math.hypot(start[0] - prev.start[0], start[1] - prev.start[1]) > .12) ||
    (!!closed && !prev.closed));
  const highest = Math.max(step, level(most), level(prev?.most));
  const e = { type: 'go', problem: id, stop, when: at, day, miss: !!miss, why, reach, own, changed,
    asked: asked || !!prev?.asked, help: step, most: highest, waited: Math.max(0, ms) / 1000,
    returned: back, laterDay: back && !!day && day !== prev.day };
  if (lines) e.lines = JSON.parse(JSON.stringify(lines));
  if (visit != null) e.visit = visit;
  r.active = id;
  r.open = { ...r.open };
  if (back) r.returns++;
  if (own) r.retries++;
  if (miss) {
    r.misses++;
    r.open[id] = { at, day, why, reach, start, closed, help: 0, most: highest };
  } else delete r.open[id];
  return add(r, e);
}
