// crawl.js - he walks where her line goes. Pure: no page, no clock.
//
// There is nothing to mark right or wrong here. The caterpillar stands somewhere, and only a
// line that starts from him can carry him on. He goes along her own ink, wobbles and all, as
// long as it is heading along the way; if it runs off he waits at the last good spot, and if
// it comes back he takes her whole detour. A line that comes from the far end has nobody to
// walk it. A scribble makes him dizzy and he slides back to where it stopped being a line.
//
// And a line that fairly follows the way is never thrown out, wherever he happens to stand:
//   * begun behind him, it takes him along as it passes;
//   * along a later part of the way, he follows it there, and what she left out is left out;
//   * begun further on, it stays where she drew it, and he walks it when he gets that far.
import { GROUND } from './paths.js';

/** How far from the way still counts, by how much of it is shown: road, line, dots, leaves. */
export const REACH = Object.freeze([10, 10.5, 12, 14]);
const START = 13, AHEAD = 13, DRIFT = 13, OFF = 30, DIZZY = 2.3;
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Which way the way itself runs at `j`, looked at over a few steps. */
function heading(way, j) { const a = way[Math.max(0, j - 2)], b = way[Math.min(way.length - 1, j + 2)], d = far(a, b) || 1; return { x: (b.x - a.x) / d, y: (b.y - a.y) / d }; }

/**
 * Does a line follow the way, and which part of it? Fed one step at a time. It may be any part:
 * loops lie side by side, so every place she might be is followed until one of them holds.
 * A run is { from, to } on the way and `ink`, how much line that took.
 */
export class Along {
  constructor(way, near, from = 0) { this.way = way; this.near = near; this.from = from; this.runs = []; this.best = null; }
  step(p, dir, d, n) {
    const { way, near } = this, fits = (j, tight, least) => { const w = way[j], a = far(p, w); if (a > tight) return Infinity; const t = heading(way, j), along = t.x * dir.x + t.y * dir.y; return along < least ? Infinity : a + (1 - along) * 4; };
    for (const r of this.runs) {
      let to = -1, cost = Infinity; for (let j = r.to; j <= Math.min(way.length - 1, r.to + 8); j++) { const c = fits(j, near, 0.4); if (c < cost) { cost = c; to = j; } }
      r.ink += d; if (to >= 0) { r.to = to; r.miss = 0; r.end = n; r.path.push([n, to]); r.good = r.ink; } else r.miss += d;
    }
    this.runs = this.runs.filter(r => { const live = r.miss <= 7 && (r.ink < 30 || r.to - r.from >= 0.5 * r.ink); if (!live) this._keep(r); return live; });
    // Somewhere new to begin: the nearest places of the way, wherever nobody is following yet.
    let last = Infinity, now = this.from < way.length ? fits(this.from, near * 0.9, 0.6) : Infinity;
    for (let j = this.from; j < way.length; j++) { const next = j + 1 < way.length ? fits(j + 1, near * 0.9, 0.6) : Infinity; if (now < Infinity && now <= last && now < next && !this.runs.some(r => Math.abs(r.to - j) <= 10)) this.runs.push({ from: j, to: j, ink: 0, good: 0, miss: 0, n, end: n, path: [[n, j]] }); last = now; now = next; }
    if (this.runs.length > 6) this.runs = this.runs.sort((a, b) => (b.to - b.from) - (a.to - a.from)).slice(0, 6);
  }
  _keep(r) { if (!this.best || r.to - r.from > this.best.to - this.best.from) this.best = r; }
  /** The longest run so far that got on with it, `least` steps or more. Null when there is none. */
  run(least = 30, share = 0.62) { let top = null; for (const r of this.runs) if (r.to - r.from >= least && r.to - r.from >= share * r.good && (!top || r.to - r.from > top.to - top.from)) top = r; return top; }
  /** The same for a line that is over. */
  whole(least) { for (const r of this.runs) this._keep(r); const r = this.best; return r && r.to - r.from >= least && r.to - r.from >= 0.62 * r.good ? r : null; }
}
/** A finished line, read from end to end. */
export function follows(pts, way, near, { from = 0, least = 10 } = {}) {
  const a = new Along(way, near, from); let all = 0;
  for (let i = 1; i < pts.length; i++) { const back = pts[Math.max(0, i - 4)], h = far(pts[i], back) || 1, d = far(pts[i], pts[i - 1]); all += d; a.step(pts[i], { x: (pts[i].x - back.x) / h, y: (pts[i].y - back.y) / h }, d, i); }
  const r = a.whole(least); return r && r.good >= 0.7 * all ? r : null;
}

export class Crawl {
  constructor(points, { stage = 0, at = 0, spot = null, reach = 1, waiting = [] } = {}) {
    this.way = points; this.stage = stage; this.near = reach; this.at = Math.max(0, Math.min(points.length - 1, at)); this.spot = spot ? { ...spot } : { ...points[this.at] };
    this.drift = { x: this.spot.x - points[this.at].x, y: this.spot.y - points[this.at].y }; this.live = null;
    // Lines of hers that lie on the way further on. He walks them when he gets there.
    this.waiting = []; for (const pts of waiting) this._hold(pts.map(q => Array.isArray(q) ? { x: q[0], y: q[1] } : { ...q }));
  }
  get done() { return this.at >= this.way.length - 1; }
  get reach() { return REACH[Math.min(REACH.length - 1, this.stage)] * this.near; }
  /** Closer than `reach`: near enough to say she means this part of the way and no other. */
  get close() { return Math.min(8, REACH[Math.min(REACH.length - 1, this.stage)] * 0.66) * this.near; }

  /** Her finger lands. 'on' him, or 'away' from him ('end' when it is at the far end). */
  down(p) {
    const on = far(p, this.spot) <= START || far(p, this.way[this.at]) <= START;
    this.live = { on, from: this.at, spot: { ...this.spot }, drift: { ...this.drift }, pts: [{ x: p.x, y: p.y }], join: 0, good: 0, ink: 0, off: 0, dizzy: false, marks: [], stray: 0, fair: null, along: new Along(this.way, this.close, this.at) };
    if (on) return 'on'; const end = this.way.at(-1); return far(p, end) < far(p, this.way[0]) && far(p, end) < 22 ? 'end' : 'away';
  }
  /** Her finger moves. Returns how many of this line's points he may walk now. */
  move(p) {
    const l = this.live; if (!l) return 0;
    const prev = l.pts.at(-1), d = far(p, prev); if (d < 0.4) return l.good; const n = Math.max(1, Math.ceil(d / 1.4));
    for (let i = 1; i <= n; i++) this._step({ x: prev.x + (p.x - prev.x) * i / n, y: prev.y + (p.y - prev.y) * i / n });
    return l.good;
  }
  _step(p) {
    const l = this.live, prev = l.pts.at(-1), d = far(p, prev); l.pts.push(p); l.ink += d; if (l.dizzy) return;
    // Which way her hand is going, over the last few steps: one shaky point says nothing.
    const back = l.pts[Math.max(0, l.pts.length - 5)], h = far(p, back) || 1, dir = { x: (p.x - back.x) / h, y: (p.y - back.y) / h }; l.along.step(p, dir, d, l.pts.length - 1);
    if (!l.on) {
      // She began behind him, or beside him, and now her line goes past him his way: up he gets.
      const t = heading(this.way, this.at); if (l.pts.length < 4 || t.x * dir.x + t.y * dir.y < 0.3 || (far(p, this.spot) > 8 && far(p, this.way[this.at]) > 7)) return;
      l.on = true; l.join = l.good = l.pts.length - 1; l.ink = 0;
    }
    let best = -1, cost = Infinity; const top = Math.min(this.way.length - 1, this.at + AHEAD);
    for (let j = this.at; j <= top; j++) {
      const w = this.way[j], q = { x: p.x - this.drift.x * 0.75, y: p.y - this.drift.y * 0.75 }, away = Math.min(far(q, w), far(p, w)); if (away > this.reach) continue;
      const t = heading(this.way, j), along = t.x * dir.x + t.y * dir.y; if (along < 0.12) continue;
      const c = away + (1 - along) * 4; if (c < cost) { cost = c; best = j; }
    }
    // Is she on a later part of it altogether? Then that is where he is going. Not where the way
    // lies close beside itself (the shell, the stairs): there any swirl is near some part of it.
    const later = this.near < 1 ? null : l.along.run(30); if (later && later.miss === 0 && later.to > this.at + AHEAD && later.good >= 0.6 * l.ink) { best = later.to; this.drift = { x: 0, y: 0 }; }
    if (best >= 0) {
      const w = this.way[best]; this.at = Math.max(this.at, best); l.good = l.pts.length; l.off = 0; this.spot = { x: p.x, y: p.y };
      // A line that sits a little high or to one side all along is still the same line.
      const k = 0.06; this.drift = { x: Math.max(-DRIFT, Math.min(DRIFT, this.drift.x + (p.x - w.x - this.drift.x) * k)), y: Math.max(-DRIFT, Math.min(DRIFT, this.drift.y + (p.y - w.y - this.drift.y) * k)) };
      const mark = { n: l.good, at: this.at, away: far(p, this.way[this.at]), spot: { ...this.spot }, drift: { ...this.drift } }; l.marks.push(mark); l.stray += mark.away;
      // As far as this it was a line and not a tangle: it got on, it lay close, and it did not keep leaving.
      if (this.at - l.from >= 12 && this.at - l.from >= 0.74 * l.ink && l.stray <= 0.5 * this.reach * l.marks.length && l.marks.length >= 0.9 * (l.good - l.join)) l.fair = mark;
      // Close enough to the last of it is there.
      if (this.at >= this.way.length - 1 - Math.round(this.reach * 0.45)) this.at = this.way.length - 1;
    } else l.off += d;
    // Not while she is plainly on some part of the way: it only takes a moment longer to be sure of it.
    const following = l.along.run(8, 0.5); if (l.ink > 46 && l.ink > DIZZY * (this.at - l.from + 8) && !(following && following.miss === 0)) { l.dizzy = true; }
  }
  get lost() { return !!this.live?.on && this.live.off > OFF; }
  /** What she needs to see to go on: him, and the next bend of the way, there and back. */
  get next() { let lo = this.spot.x, hi = this.spot.x; for (let j = this.at; j < this.way.length && j <= this.at + 120; j++) { lo = Math.min(lo, this.way[j].x); if (j <= this.at + 34) hi = Math.max(hi, this.way[j].x); } return { lo, hi }; }
  _back(to) { this.at = to.at; this.spot = { ...to.spot }; this.drift = { ...to.drift }; }
  /**
   * Her finger leaves.
   *   kind    'on' | 'dizzy' | 'away'
   *   pts     her line as far as he walks it       before  what of it lay behind him
   *   walk    lines that were waiting for him and that he now walks too
   *   held    this line, or the end of it, now waits for him further on
   *   passed  lines that waited where he has already been: hers, and they stay
   *   rest    the part nobody walks                gained
   */
  up() {
    const l = this.live; this.live = null; if (!l) return null; const out = { kind: 'on', pts: [], before: [], walk: [], held: null, passed: [], rest: [], gained: 0 };
    if (!l.on) { out.kind = 'away'; if (!(out.held = this._hold(l.pts))) out.rest = l.pts; return out; }
    let cut = l.good;
    if (l.dizzy && !this.done) { out.kind = 'dizzy'; if (l.fair) l.marks.length = l.marks.indexOf(l.fair) + 1; else { this._back({ at: l.from, spot: l.spot, drift: l.drift }); cut = l.join; } }
    if (!this.done && (l.fair || !l.dizzy) && l.marks.length) {
      // Did it run away from the way at the end? He goes back to where it last lay on it, so what
      // comes next is always the part right in front of him. Every step further along counts for
      // him and every step to the side against, so a line that is a little off all the way is not cut.
      const worth = m => m.at - 1.5 * Math.max(0, m.away - this.reach * 0.5); let k = l.marks.length - 1; for (let i = k - 1; i >= 0; i--) if (worth(l.marks[i]) > worth(l.marks[k]) + 0.5) k = i;
      if (l.dizzy || k < l.marks.length - 1) { this._back(l.marks[k]); cut = l.marks[k].n; }
    }
    out.pts = l.pts.slice(l.join, cut); out.before = l.pts.slice(0, l.join); out.rest = l.pts.slice(cut); out.gained = this.at - l.from;
    if (out.kind === 'on' && !this.done && out.rest.length > 1 && (out.held = this._hold(out.rest, 30))) out.rest = [];
    this._ride(out); return out;
  }
  /** Keep a line that fairly follows some part of the way still to come, `least` steps of it: a
   * straight line under the loops touches the bottom of each, and that is not one of them. */
  _hold(pts, least = 18) { const r = pts.length > 3 && this.waiting.length < 12 ? follows(pts, this.way, this.close, { from: this.at, least }) : null; if (!r || r.to <= this.at + 4) return null; const w = { pts, from: r.from, to: r.to, end: r.end, path: r.path }; this.waiting.push(w); return pts; }
  /** He has come to where one of them begins. Then the next, and the next. */
  _ride(out) {
    for (;;) {
      const w = this.waiting.filter(q => q.to > this.at + 2 && (q.from - this.at <= 10 || (q.to - q.from >= 30 && far(this.spot, q.pts[q.path[0][0]]) <= START))).sort((a, b) => a.from - b.from)[0]; if (!w || this.done) break;
      this.waiting.splice(this.waiting.indexOf(w), 1); const from = w.path.find(([, j]) => j >= this.at)?.[0] ?? w.path[0][0]; out.walk.push({ pts: w.pts.slice(from, w.end + 1), from: this.at, to: w.to }); if (from > 3) out.passed.push(w.pts.slice(0, from + 1));
      this.at = w.to; this.spot = { ...w.pts[w.end] }; const q = this.way[this.at]; this.drift = { x: this.spot.x - q.x, y: this.spot.y - q.y }; out.gained += 1; if (this.at >= this.way.length - 1 - Math.round(this.reach * 0.45)) this.at = this.way.length - 1;
    }
    this.waiting = this.waiting.filter(w => { const ahead = w.to > this.at + 2 && !this.done; if (!ahead) out.passed.push(w.pts); return ahead; });
  }
}

/**
 * The same walk with no way laid out: he goes wherever her line goes, loops and all, and is
 * there when it reaches the flower. Nothing is off the way because there is none, and a line
 * drawn from the flower back to him is a bridge like any other.
 */
export class Free {
  constructor(points, { spot = null } = {}) { this.way = points; this.end = points.at(-1); this.spot = spot ? { ...spot } : { ...points[0] }; this.at = spot ? 1 : 0; this.done = false; this.live = null; }
  get lost() { return false; }
  down(p) { const on = far(p, this.spot) <= START; this.live = { on, pts: [{ x: p.x, y: p.y }], good: on ? 1 : 0, ink: 0, dizzy: false }; return on ? 'on' : far(p, this.end) < 14 ? 'end' : 'away'; }
  move(p) {
    const l = this.live; if (!l) return 0; const prev = l.pts.at(-1), d = far(p, prev); if (d < 0.4) return l.good; const n = Math.max(1, Math.ceil(d / 1.4)); l.ink += d;
    for (let i = 1; i <= n; i++) l.pts.push({ x: prev.x + (p.x - prev.x) * i / n, y: prev.y + (p.y - prev.y) * i / n });
    if (l.on && !this.done) { l.good = l.pts.length; this.spot = { x: p.x, y: p.y }; this.at = 1; if (l.ink > 12 && far(p, this.end) < 8) this.done = true; } return l.good;
  }
  up() {
    const l = this.live; this.live = null; if (!l) return null; let pts = l.pts;
    if (!l.on && l.ink > 8 && far(pts.at(-1), this.spot) <= START) { pts = [...pts].reverse(); l.on = true; l.good = pts.length; this.spot = { ...pts.at(-1) }; this.at = 1; this.turned = true; if (far(this.spot, this.end) < 14) this.done = true; }
    return l.on ? { kind: 'on', turned: !!this.turned, pts: pts.slice(0, l.good), rest: pts.slice(l.good), gained: l.ink } : { kind: 'away', pts: [], rest: pts, gained: 0 };
  }
}
/** What is fun about a line when you ride it: loops, sharp corners and long drops, in order,
 * each at a share 0..1 of the way along. */
export function moments(pts) {
  const p = []; for (const q of pts) if (!p.length || far(p.at(-1), q) >= 1.5) p.push(q); if (p.length < 6) return []; const out = [], turn = [0]; let sum = 0;
  const angle = i => Math.atan2(p[i].y - p[i - 1].y, p[i].x - p[i - 1].x), step = i => { let d = angle(i) - angle(i - 1); while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  for (let i = 2; i < p.length; i++) turn.push(sum += step(i));
  let from = 0, drop = null, told = false; const at = i => i / (p.length - 1);
  for (let i = 1; i < turn.length; i++) {
    let lo = i; while (lo > from && Math.abs(turn[i] - turn[lo]) < 5.6 && i - lo < 60) lo--; if (Math.abs(turn[i] - turn[lo]) >= 5.6) { out.push({ kind: 'loop', at: at(i) }); from = i; drop = null; continue; }
    if (i > 4 && Math.abs(turn[i] - turn[i - 3]) > 1.5 && !(out.at(-1)?.kind === 'corner' && at(i) - out.at(-1).at < 5 / p.length)) out.push({ kind: 'corner', at: at(i) });
    if (p[i + 1].y - p[i].y <= 0.8) { drop = null; told = false; continue; } drop ??= i; if (!told && p[i + 1].y - p[drop].y > 14) { out.push({ kind: 'drop', at: at(drop) }); told = true; }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Does this line lie on the way that is still to come? Then it would only be in his way. */
export function inTheWay(pts, way, at, reach = 9) {
  if (pts.length < 2) return true; let n = 0;
  for (const p of pts) for (let j = at; j < way.length; j += 2) if (far(p, way[j]) < reach) { n++; break; }
  return n > pts.length * 0.35;
}
/** Fewer points, same line. */
export function thin(pts, apart = 1.1) { const out = []; for (const p of pts) if (!out.length || far(out.at(-1), p) >= apart) out.push({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }); const end = pts.at(-1); if (end && out.length && far(out.at(-1), end) > 0.3) out.push({ x: Math.round(end.x * 10) / 10, y: Math.round(end.y * 10) / 10 }); return out; }
/** Her line as a tune: a few notes, as high as she went. 0 (the ground) .. 1 (as high as it gets). */
export function tune(pts, notes = 11) { if (!pts.length) return []; return Array.from({ length: notes }, (_, i) => { const p = pts[Math.round(i / (notes - 1) * (pts.length - 1))]; return { x: p.x, y: p.y, high: Math.max(0, Math.min(1, (GROUND - p.y) / 42)) }; }); }
export default Crawl;
