// What she drew on the way, kept in this world's own database under one new key.
// Every line she made is kept. A very long page only gets fewer points inside each line.
import db from '../../state/db.js';

export const DRAW_SAVE = 'next:draw:v1';
export const OPEN_POINTS = 9000, KEPT_POINTS = 900, MAX_KEPT = 24;
export const INKS = Object.freeze(['#d7413b', '#265cc2', '#138257']);
const COLOR = /^#[0-9a-f]{6}$/i;
const away = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function thin(points, apart) {
  if (points.length < 3) return points;
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = out.at(-1), p = points[i], b = points[i + 1], d = away(a, p), e = away(p, b);
    const straight = d && e ? ((p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1])) / (d * e) : 1;
    if (d >= apart || (straight < .7 && d >= apart / 3)) out.push(p);
  }
  out.push(points.at(-1));
  return out;
}

/** Her lines as whole thousandths of the gap. Never drops one. */
export function cleanLines(value, budget = OPEN_POINTS) {
  const lines = [];
  for (const line of Array.isArray(value) ? value : []) {
    const p = (Array.isArray(line?.p) ? line.p : []).filter(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]))
      .map(q => [Math.round(Math.max(-2000, Math.min(4000, q[0]))), Math.round(Math.max(-3000, Math.min(3000, q[1])))]);
    if (p.length) lines.push({ c: COLOR.test(line.c) ? line.c : INKS[0], p });
  }
  const count = list => list.reduce((n, line) => n + line.p.length, 0);
  let out = lines;
  for (const apart of [8, 12, 18, 26, 40]) { if (count(out) <= budget) break; out = lines.map(line => ({ ...line, p: thin(line.p, apart) })); }
  return out;
}

/** What she made on this trip, by problem. */
export const ACTS = Object.freeze(['gap', 'rain', 'dark', 'den']);
const madeOf = raw => Object.fromEntries(['gap', 'rain', 'dark'].map(act => [act, cleanLines(raw?.[act], KEPT_POINTS)]).filter(([, lines]) => lines.length));
/** An old bridge as the river left it: both ends still hold, the middle has gone. */
export function washedOut(lines, from = 350, to = 640) {
  const out = [];
  for (const line of lines || []) {
    let run = [];
    for (const p of line.p) { if (p[0] > from && p[0] < to) { if (run.length > 1) out.push({ c: line.c, p: run }); run = []; } else run.push(p); }
    if (run.length > 1) out.push({ c: line.c, p: run });
  }
  return out;
}
const whole = n => Math.max(0, Math.min(1e6, Number(n) | 0));
export function restoredDraw(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const now = s.now && ACTS.includes(s.now.act) ? { act: s.now.act, lines: cleanLines(s.now.lines), ink: whole(s.now.ink) % INKS.length, tries: whole(s.now.tries), helped: s.now.helped === true } : null;
  return { v: 1, trips: whole(s.trips), crossed: whole(s.crossed), made: madeOf(s.made), now,
    kept: (Array.isArray(s.kept) ? s.kept : []).filter(k => typeof k?.act === 'string').slice(-MAX_KEPT)
      .map(k => ({ act: k.act.slice(0, 16), lines: cleanLines(k.lines, KEPT_POINTS), tries: whole(k.tries), at: Number(k.at) || 0 })).filter(k => k.lines.length) };
}

export async function loadDraw() { try { return restoredDraw(await db.get('kv', DRAW_SAVE)); } catch { return restoredDraw(null); } }
/** Two copies of the game can be open. Neither may write over a drawing the other kept. */
export function together(mine, stored) {
  const seen = new Set(), key = k => `${k.act}:${k.at}`;
  const kept = [...stored.kept, ...mine.kept].filter(k => !seen.has(key(k)) && seen.add(key(k))).sort((a, b) => a.at - b.at).slice(-MAX_KEPT);
  return { ...mine, kept, trips: Math.max(mine.trips, stored.trips), crossed: Math.max(mine.crossed, stored.crossed) };
}
let tail = Promise.resolve();
export function saveDraw(state) {
  const copy = restoredDraw(state);
  const work = tail.then(async () => {
    // If the old record cannot be read, keep hers as it is now rather than nothing.
    let stored = null; try { stored = await db.get('kv', DRAW_SAVE); } catch { /* below */ }
    try { await db.put('kv', DRAW_SAVE, stored ? together(copy, restoredDraw(stored)) : copy); return true; } catch { return false; }
  });
  tail = work;
  return work;
}
