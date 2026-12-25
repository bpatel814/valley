// crawl.js - he walks where her line goes. Pure: no page, no clock.
//
// There is nothing to mark right or wrong here. The caterpillar stands somewhere, and only a
// line that starts from him can carry him on. He goes along her own ink, wobbles and all, as
// long as it is heading along the way; if it runs off he waits at the last good spot, and if
// it comes back he takes her whole detour. A line that comes from the far end has nobody to
// walk it. A scribble makes him dizzy and he slides back to where it began.
import { GROUND } from './paths.js';

/** How far from the way still counts, by how much of it is shown: road, line, dots, leaves. */
export const REACH = Object.freeze([10, 10.5, 12, 14]);
const START = 13, AHEAD = 13, DRIFT = 13, OFF = 30, DIZZY = 2.3;
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class Crawl {
  constructor(points, { stage = 0, at = 0, spot = null, reach = 1 } = {}) {
    this.way = points; this.stage = stage; this.near = reach; this.at = Math.max(0, Math.min(points.length - 1, at)); this.spot = spot ? { ...spot } : { ...points[this.at] };
    this.drift = { x: this.spot.x - points[this.at].x, y: this.spot.y - points[this.at].y }; this.live = null;
  }
  get done() { return this.at >= this.way.length - 1; }
  get reach() { return REACH[Math.min(REACH.length - 1, this.stage)] * this.near; }
  /** Which way the line runs here, looked at over a few steps. */
  heading(j) { const a = this.way[Math.max(0, j - 2)], b = this.way[Math.min(this.way.length - 1, j + 2)], d = far(a, b) || 1; return { x: (b.x - a.x) / d, y: (b.y - a.y) / d }; }

  /** Her finger lands. 'on' him, or 'away' from him ('end' when it is at the far end). */
  down(p) {
    const on = far(p, this.spot) <= START || far(p, this.way[this.at]) <= START;
    this.live = { on, from: this.at, spot: { ...this.spot }, drift: { ...this.drift }, pts: [{ x: p.x, y: p.y }], good: 0, ink: 0, off: 0, dizzy: false };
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
    const l = this.live, prev = l.pts.at(-1), d = far(p, prev); l.pts.push(p); l.ink += d; if (!l.on || l.dizzy) return;
    // Which way her hand is going, over the last few steps: one shaky point says nothing.
    const back = l.pts[Math.max(0, l.pts.length - 5)], h = far(p, back) || 1, dir = { x: (p.x - back.x) / h, y: (p.y - back.y) / h };
    let best = -1, cost = Infinity; const top = Math.min(this.way.length - 1, this.at + AHEAD);
    for (let j = this.at; j <= top; j++) {
      const w = this.way[j], q = { x: p.x - this.drift.x * 0.75, y: p.y - this.drift.y * 0.75 }, away = Math.min(far(q, w), far(p, w)); if (away > this.reach) continue;
      const t = this.heading(j), along = t.x * dir.x + t.y * dir.y; if (along < 0.12) continue;
      const c = away + (1 - along) * 4; if (c < cost) { cost = c; best = j; }
    }
    if (best >= 0) {
      const w = this.way[best]; this.at = Math.max(this.at, best); l.good = l.pts.length; l.off = 0; this.spot = { x: p.x, y: p.y };
      // A line that sits a little high or to one side all along is still the same line.
      const k = 0.06; this.drift = { x: Math.max(-DRIFT, Math.min(DRIFT, this.drift.x + (p.x - w.x - this.drift.x) * k)), y: Math.max(-DRIFT, Math.min(DRIFT, this.drift.y + (p.y - w.y - this.drift.y) * k)) };
      // Close enough to the last of it is there.
      if (this.at >= this.way.length - 1 - Math.round(this.reach * 0.45)) this.at = this.way.length - 1;
    } else l.off += d;
    if (l.ink > 46 && l.ink > DIZZY * (this.at - l.from + 8)) { l.dizzy = true; }
  }
  get lost() { return !!this.live?.on && this.live.off > OFF; }
  /** Her finger leaves. { kind: 'on' | 'dizzy' | 'away', pts: her line as far as he walks it,
   * rest: the part nobody walks, gained } */
  up() {
    const l = this.live; this.live = null; if (!l) return null;
    if (l.on && l.dizzy && !this.done) { this.at = l.from; this.spot = l.spot; this.drift = l.drift; return { kind: 'dizzy', pts: [], rest: l.pts, gained: 0 }; }
    if (!l.on) return { kind: 'away', pts: [], rest: l.pts, gained: 0 };
    return { kind: 'on', pts: l.pts.slice(0, l.good), rest: l.pts.slice(l.good), gained: this.at - l.from };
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
