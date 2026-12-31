// stroke-look.js - what writing and drawing LOOK like while she works (Dec 24).
//
// The coach (js/next/coach.js) decides: on the line, a part accepted, a part missed,
// what to fix, when to help. This module only draws those decisions. It never judges,
// never touches her ink, and play is unchanged if it is missing.
//
// What had to be true (lead.md): on track is unmistakable, a miss shows the exact
// part and where to start, nothing sits on top of the line she needs, her good ink
// never changes, and nothing hides under a right hand holding a Crayon. So:
//
//   - The road she follows is drawn UNDER her ink. As she goes, it fills with light
//     behind the tip (lilac = to do, gold = you are doing it, mint = done).
//   - Where to begin is a HOLLOW gate around the start, open toward the way to go,
//     with a little star on a stalk standing up and away from her writing hand. The
//     line itself stays clear. The gate leaves the moment she touches down.
//   - A miss lights only the piece still to draw, in warm amber dashes, and the gate
//     moves to the exact place to start again. Ink that did not count gets a soft
//     wash behind it, never a cross.
//   - Every accepted part sends a light up to a string of lights along the top
//     edge, one per part, grouped by letter: the longer she stays with it, the more
//     of the string is lit. A repair sends a star, which is worth more than a step.
//
// Layers: an <svg> under her ink (prepended to the host), a <div> over it (appended),
// and the string of lights. All motion that loops is CSS (css/next/stroke.css); the
// only JavaScript animation is the fill easing toward the pen and the two
// demonstrations (comet, crayon), and the frame loop stops when they do.

import bus from '../world/bus.js';
import { crayon } from './crayon-box.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
export const EVENTS = Object.freeze(['coach:guide', 'coach:track', 'coach:lift', 'coach:step', 'coach:miss',
  'coach:help', 'coach:fix', 'coach:done', 'coach:letter', 'coach:clear', 'coach:next', 'coach:way']);
// Reasons that mean "the whole piece again" (her progress along it is not kept).
const WHOLE_AGAIN = new Set(['off', 'backwards', 'extra', 'start', 'missing']);
const LIFT_AFTER_MS = 900;     // no track for this long while down = she lifted
// The deep ends of the game's pastels: a spark has to show on cream paper.
const SPARK_COLORS = ['#f2c230', '#f2799b', '#5aa9e6', '#4fc38a', '#f2a565', '#9a7fe0'];
const NEXT_AFTER_MS = 520;     // the win lands where she is looking, then the gate moves on

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const now = () => (globalThis.performance?.now?.() ?? Date.now());
const r1 = n => Math.round(n * 10) / 10;

// ------------------------------------------------------------------ geometry (pure)

/** `{x,y}` from `{x,y}` or `[x,y]`; null for anything else. */
export function toPoint(p) {
  if (!p) return null;
  const x = Array.isArray(p) ? Number(p[0]) : Number(p.x);
  const y = Array.isArray(p) ? Number(p[1]) : Number(p.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

/** A polyline with its running length, so a place along it is a single lookup. */
export function geometry(points) {
  const pts = [];
  for (const raw of points || []) {
    const p = toPoint(raw);
    if (!p) continue;
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.01) pts.push(p);
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  return { pts, cum, len: cum[cum.length - 1] || 0 };
}

/** The point `dist` px along `g`, with the unit direction of travel there. */
export function pointAt(g, dist) {
  const { pts, cum } = g;
  if (!pts.length) return null;
  if (pts.length === 1) return { x: pts[0].x, y: pts[0].y, dx: 1, dy: 0 };
  const d = clamp(dist, 0, g.len);
  let i = 1;
  while (i < pts.length - 1 && cum[i] < d) i++;
  const a = pts[i - 1], b = pts[i], seg = cum[i] - cum[i - 1] || 1, k = clamp((d - cum[i - 1]) / seg, 0, 1);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: (b.x - a.x) / seg, dy: (b.y - a.y) / seg };
}

/** The piece of `g` between two distances along it, as points. */
export function sliceOf(g, d0, d1) {
  const from = clamp(Math.min(d0, d1), 0, g.len), to = clamp(Math.max(d0, d1), 0, g.len);
  const first = pointAt(g, from), last = pointAt(g, to);
  if (!first || !last) return [];
  const out = [{ x: first.x, y: first.y }];
  for (let i = 0; i < g.pts.length; i++) if (g.cum[i] > from && g.cum[i] < to) out.push(g.pts[i]);
  out.push({ x: last.x, y: last.y });
  return out;
}

/** SVG path data for a polyline. */
export function pathD(pts) {
  if (!pts?.length) return '';
  let d = 'M' + r1(pts[0].x) + ' ' + r1(pts[0].y);
  for (let i = 1; i < pts.length; i++) d += 'L' + r1(pts[i].x) + ' ' + r1(pts[i].y);
  // A single point still has to paint (round caps draw it as a dot).
  return pts.length === 1 ? d + 'l0.01 0' : d;
}

/** How far along `g` the place nearest to `p` is. */
export function alongOf(g, p) {
  let best = Infinity, at = 0;
  for (let i = 1; i < g.pts.length; i++) {
    const a = g.pts[i - 1], b = g.pts[i], vx = b.x - a.x, vy = b.y - a.y, len2 = vx * vx + vy * vy || 1;
    const k = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / len2, 0, 1);
    const d = Math.hypot(p.x - (a.x + vx * k), p.y - (a.y + vy * k));
    if (d < best) { best = d; at = g.cum[i - 1] + (g.cum[i] - g.cum[i - 1]) * k; }
  }
  return at;
}

/** Shortest distance from a point to a polyline. */
export function distanceTo(p, pts) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], vx = b.x - a.x, vy = b.y - a.y, len2 = vx * vx + vy * vy || 1;
    const k = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / len2, 0, 1);
    best = Math.min(best, Math.hypot(p.x - (a.x + vx * k), p.y - (a.y + vy * k)));
  }
  if (pts.length === 1) best = Math.hypot(p.x - pts[0].x, p.y - pts[0].y);
  return best;
}

/** Sizes of the start marks for a road `w` wide: they grow with the road, but slowly,
 * so a two-letter word does not get a gate the size of her hand. Mirrors css/next/stroke.css. */
export function markSizes(w) {
  const gate = Math.max(w * 2.2 + 14, Math.min(w, 30) * 3.3), star = Math.min(w, 32) * 2.1;
  return { gate, rim: gate * 0.4575, star, reach: gate * 0.4575 + star * 0.5 + 7 };
}

// Where the little star stands, as directions from the start in screen degrees
// (0 = right, 90 = down). A right hand covers what is below and to the right of the
// tip, so the first choice is up and to the left; a left hand mirrors that.
const BEACON_ANGLES = [-135, -90, 180, -45, 135, 0];

/**
 * Pick the star's place: `reach` px from the start, off every road, inside the page,
 * not on the way she is about to travel, and away from the writing hand.
 * Returns `{x, y, angle}`; never null (the first choice, clamped, as a last resort).
 */
export function beaconSpot({ start, dir = { dx: 1, dy: 0 }, w = 22, box = null, roads = [], hand = 'right' }) {
  const size = markSizes(w), reach = size.reach, clear = size.star * 0.5 + w * 0.6, margin = size.star * 0.55;
  const travel = Math.atan2(dir.dy, dir.dx);
  let best = null;
  BEACON_ANGLES.forEach((deg, order) => {
    const a = ((hand === 'left' ? 180 - deg : deg) * Math.PI) / 180;
    const x = start.x + Math.cos(a) * reach, y = start.y + Math.sin(a) * reach;
    if (box && (x < box.x + margin || y < box.y + margin || x > box.x + box.w - margin || y > box.y + box.h - margin)) return;
    let turn = Math.abs(a - travel) % (Math.PI * 2);
    if (turn > Math.PI) turn = Math.PI * 2 - turn;
    if (turn < 0.9) return;                                   // that is where the line goes
    let room = Infinity;
    for (const road of roads) room = Math.min(room, distanceTo({ x, y }, road));
    const score = Math.min(room, clear) - order * w * 0.12;
    if (!best || score > best.score) best = { x, y, angle: a, score };
  });
  if (best) return { x: best.x, y: best.y, angle: best.angle };
  const a = ((hand === 'left' ? -45 : -135) * Math.PI) / 180;
  const x = start.x + Math.cos(a) * reach, y = start.y + Math.sin(a) * reach;
  return box
    ? { x: clamp(x, box.x + margin, box.x + box.w - margin), y: clamp(y, box.y + margin, box.y + box.h - margin), angle: a }
    : { x, y, angle: a };
}

/** A star's outline as path data, centred on 0,0. */
export function starD(points = 5, outer = 10, inner = 4.4, turn = -Math.PI / 2) {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer, a = turn + (i * Math.PI) / points;
    d += (i ? 'L' : 'M') + r1(Math.cos(a) * r) + ' ' + r1(Math.sin(a) * r);
  }
  return d + 'Z';
}

/** The road's width for these parts (`[{pts, letter}]`) when the coach does not give one. */
export function roadWidth(geoms) {
  const byLetter = new Map();
  for (const g of geoms) {
    const key = g.letter ?? 0;
    const b = byLetter.get(key) || { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const p of g.pts) { b.x0 = Math.min(b.x0, p.x); b.y0 = Math.min(b.y0, p.y); b.x1 = Math.max(b.x1, p.x); b.y1 = Math.max(b.y1, p.y); }
    byLetter.set(key, b);
  }
  const sizes = [...byLetter.values()].map(b => Math.max(b.x1 - b.x0, b.y1 - b.y0)).filter(n => n > 0).sort((a, b) => a - b);
  if (!sizes.length) return 22;
  return clamp(sizes[sizes.length >> 1] * 0.14, 16, 48);
}

// ------------------------------------------------------------------------- the look

class StrokeLook {
  constructor(host, opts = {}) {
    this.host = host;
    this.doc = host.ownerDocument || globalThis.document;
    // The coach's points are handed to toPage exactly as given (any shape it likes).
    this.toPage = typeof opts.toPage === 'function' ? opts.toPage : p => p;
    this.opts = opts;
    this.parts = new Map();      // id -> part record
    this.order = [];             // ids in the order the coach gave them
    this.current = null;         // id of the part she is on
    this.w = opts.width || 22;
    this._down = false;
    this._raf = 0;
    this._jobs = [];             // running JavaScript animations
    this._timers = new Set();
    this._offs = [];
    this._frame = this._frame.bind(this);

    const html = (cls, tag = 'div') => { const el = this.doc.createElement(tag); el.className = cls; el.setAttribute('aria-hidden', 'true'); return el; };
    this.under = this._svg('stroke-look stroke-look-under');
    this.roads = this._s('g', 'sl-roads'); this.under.append(this.roads);
    this.over = html('stroke-look stroke-look-over');
    this.lines = this._svg('sl-lines'); this.over.append(this.lines);
    this.gate = this._gate(); this.over.append(this.gate.el);
    this.beacon = this._beacon(); this.over.append(this.beacon.el);
    this.bead = html('sl-bead'); this.bead.append(html('sl-bead-core', 'i')); this.bead.hidden = true; this.over.append(this.bead);
    this.thread = this._s('path', 'sl-thread'); this.lines.append(this.thread);
    // `start: 'crayon'`: a crayon waits where she can begin, and nods the way to go. (Else the ring and its star.)
    this.pointer = html('sl-here'); this.nod = html('sl-here-nod', 'i'); this.pointer.append(html('sl-here-dot', 'i'), this.nod); this.pointer.hidden = true;
    if (opts.start === 'crayon') {
      this.setWax(opts.wax || '#9a7fe0');
      this.over.append(this.pointer);
    }
    this.trail = html('stroke-look-trail');
    this._applyHand();
    // A painted scene has no page: nothing is "to do" there, so only a hint ever shows,
    // as a ghost of ink the painting shows through (see .is-scene in stroke.css).
    this.scene = opts.surface === 'scene';
    if (this.scene) { this.under.classList.add('is-scene'); this.over.classList.add('is-scene'); }

    const under = opts.under, over = opts.over;
    if (under?.before) under.before(this.under); else if (host.prepend) host.prepend(this.under); else host.append(this.under);
    if (over?.after) over.after(this.over); else host.append(this.over);
    (opts.trailHost || host).append(this.trail);
    if (opts.trail === false) this.trail.hidden = true;
    ensureStyles(this.doc, opts.css);

    if (opts.bus !== false) for (const name of EVENTS) this._offs.push(bus.on(name, detail => {
      // Several pages may be alive at once (a strip inside a scene); a coach can aim
      // an event at one host. Without a host on the event, every look hears it.
      if (detail?.host && detail.host !== this.host) return;
      this.event(name, detail);
    }));
    if (typeof globalThis.ResizeObserver === 'function') {
      this._ro = new globalThis.ResizeObserver(() => this.resize());
      try { this._ro.observe(host); } catch { this._ro = null; }
    }
  }

  // ------------------------------------------------------------------- the one door

  /** Draw a coach decision. Unknown names and missing fields are ignored. */
  event(name, detail = {}) {
    if (this._gone) return this;
    const d = detail || {};
    try {
      switch (String(name).replace(/^coach:/, '')) {
        case 'guide': this.guide(d); break;
        case 'track': this._track(d); break;
        case 'lift': this._lift(); break;
        case 'step': this._accept(d, false); break;
        case 'fix': this._accept(d, true); break;
        case 'miss': this._miss(d); break;
        case 'help': this._help(d); break;
        // A finished letter is not the finished word: the coach says which with `scope`.
        case 'done': if (d.scope === 'letter') this._letter(d); else this._done(d); break;
        case 'letter': this._letter(d); break;
        case 'clear': this.clear(); break;
        case 'next': this._next(d); break;
        case 'way': this._way(d); break;
        // Her finger is on the page, or off it again, whatever the coach makes of the line.
        case 'down': this._touching = true; this._stopDemos(); this._placeStart({ instant: true }); break;
        case 'up': this._touching = false; this._placeStart(); break;
        default: break;
      }
    } catch (error) {
      // A drawing fault must never stop her writing.
      globalThis.console?.warn?.('[stroke-look]', name, error);
    }
    return this;
  }

  /** The roads to follow: `{ parts: [{id, pts, letter}], current, done: [id], width }`. */
  guide({ parts = [], current = null, done = [], mended = [], width = null } = {}) {
    const keepState = new Map([...this.parts].map(([id, p]) => [id, p]));
    this._wipeParts();
    this._guided = true;
    this._rawWidth = width;
    const doneSet = new Set(done.map(String)), mendedSet = new Set(mended.map(String));
    for (const raw of parts) {
      const id = String(raw?.id ?? this.order.length);
      const before = keepState.get(id);
      const part = this._register(id, raw, true);
      if (!part) continue;
      if (doneSet.has(id) || mendedSet.has(id) || (before?.state === 'done' && !done.length)) {
        part.state = 'done'; part.u = part.target = 1; part.mended = mendedSet.has(id) || !!before?.mended;
      } else if (before && sameShape(before.raw, raw.pts)) {
        // The coach may send the same word again (after a lift, an undo elsewhere): what she
        // has poured into this part, and a miss still showing on it, stay as they were.
        part.u = part.target = before.u; part.tries = before.tries;
        if (before.missed && before.gap) { part.missed = true; part.gap = before.gap; part.gapRaw = before.gapRaw; part.mendAt = before.mendAt; part.reason = before.reason; }
      }
    }
    this._measure();
    for (const part of this.parts.values()) {
      this._paintPart(part);
      if (part.state === 'done') this._raise(part);
      if (part.missed) { part.el.classList.add('is-missed'); part.el.dataset.tries = String(Math.min(part.tries || 1, 3)); if (part.reason) part.el.dataset.reason = part.reason; }
    }
    this._buildTrail();
    const first = current != null && this.parts.has(String(current)) ? String(current) : this.order.find(id => this.parts.get(id).state !== 'done');
    this._setCurrent(first ?? null, { instant: true });
    this.host.classList?.add('has-stroke-look');
    // A word that is sent again with parts still to do is not finished (an undo, a new word).
    if (first != null) { this.host.classList?.remove('sl-finished'); this.trail.querySelector?.('.sl-seal')?.remove(); }
    return this;
  }

  /** The page changed size or turned: map every part through `toPage` again. */
  resize() {
    if (this._gone || !this.parts.size) return;
    for (const wash of [...(this.roads.querySelectorAll?.('.sl-stray') || [])]) wash.remove();   // it marked the old place
    for (const part of this.parts.values()) {
      part.g = geometry((part.raw || []).map(p => this.toPage(p)));
      if (part.gapRaw) part.gap = geometry(part.gapRaw.map(p => this.toPage(p)));
    }
    this._measure();
    for (const part of this.parts.values()) this._paintPart(part);
    this._placeStart({ instant: true });
    this._demo?.resize();
  }

  clear() {
    this._wipeParts();
    this._guided = false;
    this._down = false;
    this._setCurrent(null);
    this.trail.replaceChildren?.();
    for (const el of [...(this.over.querySelectorAll?.('.sl-temp') || [])]) el.remove();
    for (const el of [...(this.lines.querySelectorAll?.('.sl-temp') || [])]) el.remove();
    this.host.classList?.remove('has-stroke-look', 'sl-drawing', 'sl-finished');
    return this;
  }

  destroy() {
    if (this._gone) return;
    this.clear();
    this._gone = true;
    for (const off of this._offs) off();
    this._offs.length = 0;
    this._ro?.disconnect?.();
    for (const t of this._timers) clearTimeout(t);
    this._timers.clear();
    if (this._raf) { if (this._rafIsTimer) clearTimeout(this._raf); else globalThis.cancelAnimationFrame?.(this._raf); }
    this._raf = 0; this._jobs.length = 0;
    clearTimeout(this._liftTimer);
    this.under.remove(); this.over.remove(); this.trail.remove();
  }

  // ----------------------------------------------------------------- coach decisions

  _track(d) {
    const part = this._partOf(d);
    if (!part) return;
    if (this.current !== part.id) this._setCurrent(part.id, { instant: true });
    if (!this._down) {
      this._down = true; this._lit = new Map();
      this.host.classList?.add('sl-drawing');
      this._settleMiss(part, { keepGap: true });
      this._stopDemos();
      this._placeStart();          // the gate and its star step away the moment she touches down
    }
    const u = Number(d.u);
    if (!this._lit.has(part.id)) this._lit.set(part.id, part.target);
    if (Number.isFinite(u)) part.target = Math.max(part.target, clamp(u, 0, 1));
    part.on = d.on !== false;
    part.at = d.at != null ? toPoint(this.toPage(d.at)) : null;
    this._hitStones(part);
    clearTimeout(this._liftTimer);
    this._liftTimer = setTimeout(() => this._lift(), LIFT_AFTER_MS);
    this._wake();
  }

  /** Roads her line only brushed past go back to how they were before she touched down. */
  _unlight(keep) {
    for (const [id, u] of this._lit || []) {
      const part = this.parts.get(id);
      if (part && id !== keep && part.state !== 'done' && part.target > u) { part.u = part.target = u; this._paintFill(part); }
    }
    this._lit = new Map();
  }

  /** She took the pen off without the coach deciding anything (a pause mid-part). */
  _lift() {
    clearTimeout(this._liftTimer);
    if (!this._down) return;
    this._down = false;
    this.host.classList?.remove('sl-drawing');
    const part = this.parts.get(this.current);
    if (part) { part.on = true; part.at = null; part.u = part.target; this._paintFill(part); }
    this._paintBead();
    this._placeStart();
  }

  _accept(d, mended) {
    const part = this._partOf(d) || this.parts.get(this.current);
    this._down = false;
    clearTimeout(this._liftTimer);
    this.host.classList?.remove('sl-drawing');
    if (!part) return;
    const wasMissed = part.missed;
    this._unlight(this.current);
    this._settleMiss(part);
    part.state = 'done'; part.mended = mended || part.mended; part.u = part.target = 1; part.on = true; part.at = null;
    this._paintPart(part);
    this._raise(part);
    this._paintBead();
    part.el.classList.add('is-set');
    this._later(() => part.el.classList.remove('is-set'), 700);
    const end = pointAt(part.g, part.g.len), mend = (mended && part.mendAt) || end;
    if (end) this._burst(end, mended ? 9 : 6, mended);
    this._light(part, mended, mend || end);
    part.missed = false; part.mendAt = null;
    if (mended || wasMissed) this._knot(mend);
    if (this.opts.autoAdvance !== false) {
      // Unless the coach names the next part first, the gate glides to it by itself.
      const turn = (this._turn = (this._turn || 0) + 1);
      this._setCurrent(null);
      this._later(() => {
        if (turn !== this._turn || this._down || this.current) return;
        this._setCurrent(this.order.find(id => this.parts.get(id).state !== 'done') ?? null);
      }, this._calm() ? 0 : NEXT_AFTER_MS);
    }
  }

  /** The coach names where to go on (she may have skipped ahead): the gate glides there. */
  _next(d) {
    const part = this._partOf(d);
    if (!part || part.state === 'done' || this._down) return;
    const turn = (this._turn = (this._turn || 0) + 1);
    this._later(() => { if (turn === this._turn && !this._down) this._setCurrent(part.id); }, this._calm() || d.now ? 0 : NEXT_AFTER_MS);
  }

  /** It counted, but she drew it the other way round: a light runs along it the usual way. */
  _way(d) {
    const part = this._partOf(d);
    if (part && !this._down) { this._stopDemos(); this._comet(part); }
  }

  _miss(d) {
    const part = this._partOf(d) || this.parts.get(this.current);
    this._down = false;
    clearTimeout(this._liftTimer);
    this.host.classList?.remove('sl-drawing');
    if (!part) return;
    // The road she was lighting up did not count: its light goes out again.
    this._unlight(part.id);
    if (this.current !== part.id) this._setCurrent(part.id, { instant: true });
    const reason = String(d.reason || 'short'), tries = clamp(Number(d.tries) || 1, 1, 9);
    part.missed = true; part.tries = tries; part.on = true; part.at = null;
    // What is still to draw: the coach's own gap, or from where she got to, or all of it.
    let gap = null;
    if (Array.isArray(d.gap) && d.gap.length) {
      part.gapRaw = d.gap; gap = geometry(d.gap.map(p => this.toPage(p)));
      // The coach's gap begins where the part begins: it is the whole part again, so
      // nothing she poured into it stays and the gate is the ordinary one, open one way.
      // Otherwise what lies before the gap is hers: lit up to where the gap begins.
      const head = gap.pts[0], first = part.g.pts[0];
      if (head && first && Math.hypot(head.x - first.x, head.y - first.y) < this.w * 0.6) part.u = part.target = 0;
      else if (head && part.g.len) part.u = part.target = clamp(alongOf(part.g, head) / part.g.len, 0, 1);
    }
    else {
      part.gapRaw = null;
      const from = Number.isFinite(Number(d.from)) ? Number(d.from) : Number.isFinite(Number(d.u)) ? Number(d.u) : part.target;
      const keep = !WHOLE_AGAIN.has(reason) && from > 0.08 && from < 0.97;
      if (!keep) part.u = part.target = 0;
      else part.u = part.target = clamp(from, 0, 1);
      gap = geometry(sliceOf(part.g, part.u * part.g.len, part.g.len));
    }
    part.gap = gap.len > 1 ? gap : part.g;
    part.mendAt = pointAt(part.gap, 0);
    this._paintPart(part);
    this._paintBead();
    part.el.classList.remove('is-missed'); void part.el.getBoundingClientRect?.();   // restart the one-shot pulse
    part.el.classList.add('is-missed');
    part.el.dataset.tries = String(Math.min(tries, 3));
    part.el.dataset.reason = part.reason = reason; if (this.opts.lampFor && d.counted !== false || d.left) part.light?.classList.add('is-missed');
    // Ink that did not count: a soft wash behind it, gone in a moment.
    const strays = Array.isArray(d.stray) && d.stray.length ? (toPoint(d.stray[0]) ? [d.stray] : d.stray) : [];
    for (const stray of strays) {
      const g = geometry(stray.map(p => this.toPage(p)));
      if (g.pts.length < 1) continue;
      const wash = this._s('path', 'sl-stray sl-temp', { d: pathD(g.pts) });
      this.roads.prepend ? this.roads.prepend(wash) : this.roads.append(wash);
      this._later(() => wash.remove(), 2600);
    }
    this._placeStart({ hop: true });
    if (reason === 'backwards') this._hurry(part);
  }

  _help(d) {
    const part = this._partOf(d) || this.parts.get(this.current);
    if (!part) return;
    if (this.current !== part.id) this._setCurrent(part.id, { instant: true });
    const level = clamp(Math.round(Number(d.level) || 1), 1, 4);
    this._stopDemos();
    this._hurry(part);
    this._hop();
    if (level === 2) this._comet(part, { hold: !!d.hold });
    if (level === 3) this._comet(part, { hold: d.hold !== false, crayon: true });
    if (level === 4) this._stones(part);
  }

  /** One whole letter: a glint runs along it and its lights are gathered up. The word goes on. */
  _letter(d = {}) {
    const key = String(d.letter ?? d.index ?? '');
    const mine = this.order.map(id => this.parts.get(id)).filter(p => String(p.letter) === key);
    if (!mine.length) return;
    this._glints(mine);
    const all = mine.flatMap(p => p.g.pts || []);
    if (all.length) {
      const xs = all.map(p => p.x), top = Math.min(...all.map(p => p.y));
      this._later(() => this._burst({ x: (Math.min(...xs) + Math.max(...xs)) / 2, y: top }, 7, true), this._calm() ? 0 : 200);
    }
    const group = mine[0].light?.parentNode;
    // On her own it is gold; with help it is just as finished, in mint.
    if (group) group.classList.toggle('is-helped', d.independent === false || d.how === 'helped');
  }

  /** One glint along each of these parts in turn, over her ink. Returns how long it takes. */
  _glints(parts) {
    let delay = 0;
    for (const part of parts) {
      if (!part?.g.len) continue;
      const glint = this._s('path', 'sl-glint sl-temp', { d: pathD(part.g.pts) });
      glint.style.setProperty('--sl-len', r1(part.g.len));
      glint.style.animationDelay = delay + 'ms';
      this.lines.append(glint);
      this._later(() => glint.remove(), delay + 900);
      delay += this._calm() ? 0 : 90;
    }
    return delay;
  }

  _done(d = {}) {
    this._down = false;
    clearTimeout(this._liftTimer);
    this._stopDemos();
    this.host.classList?.remove('sl-drawing');
    this.host.classList?.add('sl-finished');
    for (const part of this.parts.values()) {
      this._settleMiss(part);
      if (part.state !== 'done') { part.state = 'done'; part.u = part.target = 1; this._paintPart(part); this._light(part, false, null); }
    }
    this._setCurrent(null);
    this._paintBead();
    // One glint runs along every part in turn, over her ink, then the roads are gone.
    const delay = this._glints(this.order.map(id => this.parts.get(id)));
    this._seal(d.independent !== false && d.independent !== 0, delay);
  }

  // ------------------------------------------------------------------------ parts

  _partOf(d) {
    const raw = d?.part;
    if (raw == null) return null;
    const id = String(typeof raw === 'object' && !Array.isArray(raw) ? (raw.id ?? raw.key ?? keyOf(raw.pts)) : Array.isArray(raw) ? keyOf(raw) : raw);
    const known = this.parts.get(id);
    if (known) return known;
    // A part the coach never sent in a guide: the page draws its own road, so only
    // the feedback is drawn here.
    const pts = Array.isArray(raw) ? raw : raw?.pts;
    if (!Array.isArray(pts) || pts.length < 1) return null;
    const part = this._register(id, { ...(Array.isArray(raw) ? {} : raw), pts }, false);
    if (!part) return null;
    this._measure();
    this._paintPart(part);
    this._buildTrail();
    return part;
  }

  _register(id, raw, guided) {
    const g = geometry((raw?.pts || []).map(p => this.toPage(p)));
    if (!g.pts.length) return null;
    const el = this._s('g', 'sl-part');
    el.dataset.part = id;
    // How much of the road is left (0 road, 1 thin line, 2 dots, 3 points, 4 blank paper).
    if (raw.stage) el.dataset.stage = String(raw.stage);
    if (raw.bend) el.dataset.bend = '1';
    const part = {
      id, raw: raw.pts, g, letter: raw.letter ?? 0, guided, state: 'todo', u: 0, target: 0, on: true, at: null,
      missed: false, mended: false, tries: 0, gap: null, gapRaw: null, mendAt: null, stones: null, el,
      road: this._s('path', 'sl-road'), roadCore: this._s('path', 'sl-road-core'), flow: this._s('path', 'sl-flow'),
      fill: this._s('path', 'sl-fill'), fillCore: this._s('path', 'sl-fill-core'),
      shine: this._s('path', 'sl-shine'), gapEl: this._s('path', 'sl-gap'), gapCore: this._s('path', 'sl-gap-core'), mark: this._s('path', 'sl-way'),
    };
    // Every band is a rail with a pale middle, so her ink always lies on near-paper.
    if (guided) el.append(part.road, part.roadCore, part.flow, part.mark);
    el.append(part.fill, part.fillCore, part.gapEl, part.gapCore, part.shine);
    this.roads.append(el);
    this.parts.set(id, part);
    this.order.push(id);
    return part;
  }

  _wipeParts() {
    for (const part of this.parts.values()) part.el.remove();
    this.parts.clear();
    this.order.length = 0;
    this.current = null;
  }

  _measure() {
    const geoms = [...this.parts.values()].map(p => ({ pts: p.g.pts, letter: p.letter }));
    this.w = this._rawWidth || this.opts.width || roadWidth(geoms);
    for (const el of [this.under, this.over, this.trail]) el.style.setProperty('--sl-w', r1(this.w) + 'px');
  }

  _paintPart(part) {
    const d = pathD(part.g.pts), w = this.w;
    for (const el of [part.road, part.roadCore, part.flow, part.fill, part.fillCore, part.shine]) el.setAttribute('d', d);
    part.el.style.setProperty('--sl-len', r1(part.g.len));
    part.el.classList.toggle('is-done', part.state === 'done');
    part.el.classList.toggle('is-mended', !!part.mended);
    part.el.classList.toggle('is-current', part.id === this.current && part.state !== 'done');
    if (part.state === 'done') part.el.classList.remove('is-missed');
    // The way to go: one small chevron inside the road, just past the gate.
    const at = pointAt(part.g, Math.min(part.g.len * 0.5, w * 1.9));
    if (at && part.g.len > w * 1.4) {
      const s = w * 0.3, nx = -at.dy, ny = at.dx;
      const tip = { x: at.x + at.dx * s, y: at.y + at.dy * s };
      part.mark.setAttribute('d', 'M' + r1(at.x - at.dx * s * .35 + nx * s) + ' ' + r1(at.y - at.dy * s * .35 + ny * s) + 'L' + r1(tip.x) + ' ' + r1(tip.y)
        + 'L' + r1(at.x - at.dx * s * .35 - nx * s) + ' ' + r1(at.y - at.dy * s * .35 - ny * s));
    } else part.mark.setAttribute('d', '');
    const gapD = part.gap && part.missed ? pathD(part.gap.pts) : '';
    part.gapEl.setAttribute('d', gapD); part.gapCore.setAttribute('d', gapD);
    this._paintFill(part);
  }

  _paintFill(part) {
    const len = part.g.len, lit = clamp(part.u, 0, 1) * len;
    const dash = r1(lit) + ' ' + r1(len + this.w * 4), show = lit > 0.5 || part.state === 'done' ? '' : '0';
    part.fill.style.strokeDasharray = part.fillCore.style.strokeDasharray = dash;
    part.fill.style.opacity = part.fillCore.style.opacity = show;
  }

  _setCurrent(id, { instant = false } = {}) {
    if (id != null) this._turn = (this._turn || 0) + 1;      // a named part cancels a pending glide
    const before = this.parts.get(this.current);
    this.current = id != null && this.parts.has(String(id)) ? String(id) : null;
    if (before) before.el.classList.remove('is-current');
    const part = this.parts.get(this.current);
    if (part && part.state !== 'done') { part.el.classList.add('is-current'); this._raise(part); }
    this._placeStart({ instant });
  }

  /** Layer order under her ink: roads still to do, then finished parts, then the one she is on. */
  _raise(part) {
    if (part.state === 'done') {
      const current = this.parts.get(this.current);
      if (current && current !== part && current.el.parentNode === this.roads) current.el.before(part.el);
      else this.roads.append(part.el);
    } else this.roads.append(part.el);
  }

  // -------------------------------------------------------- where to begin (the gate)

  _gate() {
    const el = this.doc.createElement('div'); el.className = 'sl-gate'; el.setAttribute('aria-hidden', 'true'); el.hidden = true;
    const turn = this.doc.createElement('i'); turn.className = 'sl-gate-turn';
    const svg = this._svg('sl-gate-art'); svg.setAttribute('viewBox', '-50 -50 100 100');
    // A ring with an opening toward +x; the wrapper turns the opening to the way to go.
    // Where she is carrying on from the middle of a part, her own ink lies behind the
    // start, so the ring opens at the back too: two arcs, one each side of the line.
    const arc = 'M24.5 -30.5A39 39 0 1 0 24.5 30.5', sides = 'M24.5 -30.5A39 39 0 0 0 -24.5 -30.5M-24.5 30.5A39 39 0 0 0 24.5 30.5';
    svg.append(this._s('path', 'sl-gate-edge sl-gate-whole', { d: arc }), this._s('path', 'sl-gate-band sl-gate-whole', { d: arc }),
      this._s('path', 'sl-gate-edge sl-gate-sides', { d: sides }), this._s('path', 'sl-gate-band sl-gate-sides', { d: sides }),
      this._s('circle', 'sl-gate-seed', { cx: 0, cy: 0, r: 4.6 }));
    turn.append(svg); el.append(turn);
    return { el, turn };
  }

  _beacon() {
    const el = this.doc.createElement('div'); el.className = 'sl-beacon'; el.setAttribute('aria-hidden', 'true'); el.hidden = true;
    const stalk = this.doc.createElement('i'); stalk.className = 'sl-beacon-stalk';
    const bob = this.doc.createElement('i'); bob.className = 'sl-beacon-bob';
    const svg = this._svg('sl-beacon-art'); svg.setAttribute('viewBox', '-14 -14 28 28');
    svg.append(this._s('path', 'sl-star', { d: starD(5, 10.5, 5) }), this._s('circle', 'sl-star-glint', { cx: -2.6, cy: -3, r: 1.5 }));
    bob.append(svg); el.append(stalk, bob);
    return { el, stalk, bob };
  }

  /** Put the gate and its star where the next ink should begin. */
  _placeStart({ instant = false, hop = false } = {}) {
    const part = this.parts.get(this.current);
    const show = !!part && part.state !== 'done' && !this._down && !this._touching;
    const from = show ? this._startOf(part) : null, crayon = this.opts.start === 'crayon';
    this.gate.el.hidden = this.beacon.el.hidden = !from || crayon; this.pointer.hidden = !from || !crayon;
    if (!from) return;
    if (crayon) {
      this.pointer.classList.toggle('is-instant', !!instant); this.pointer.style.transform = `translate(${r1(from.x)}px,${r1(from.y)}px)`; const far = Math.min(26, part.g.len * .35);
      this.nod.style.setProperty('--sl-nx', r1(from.dx * far) + 'px'); this.nod.style.setProperty('--sl-ny', r1(from.dy * far) + 'px'); this._lean = this._leanOf(from); this.nod.style.setProperty('--sl-lean', this._lean + 'deg'); if (hop) this._hop(); return;
    }
    const w = this.w;
    // In a scene a gate bigger than the piece it starts would hide the piece, and whoever is
    // standing there waiting for it. A short piece is shown by its dashes alone.
    if (this.scene) {
      const piece = part.missed && part.gap ? part.gap : part.g;
      if (piece.len < (w * 1.7 + 10) * 2.2) { this.gate.el.hidden = this.beacon.el.hidden = true; return; }
    }
    for (const el of [this.gate.el, this.beacon.el]) el.classList.toggle('is-instant', !!instant);
    this.gate.el.classList.toggle('is-resume', !!from.resume);
    this.gate.el.style.transform = `translate(${r1(from.x)}px,${r1(from.y)}px)`;
    this.gate.turn.style.transform = `rotate(${r1((Math.atan2(from.dy, from.dx) * 180) / Math.PI)}deg)`;
    const box = this._box();
    const roads = [...this.parts.values()].map(p => p.g.pts);
    const spot = beaconSpot({ start: from, dir: from, w, box, roads, hand: this._hand() });
    this.beacon.el.style.transform = `translate(${r1(spot.x)}px,${r1(spot.y)}px)`;
    // The stalk reaches from the star back toward the gate's rim.
    const back = Math.atan2(from.y - spot.y, from.x - spot.x);
    const size = markSizes(w);
    const length = Math.max(0, Math.hypot(from.x - spot.x, from.y - spot.y) - size.rim - size.star * 0.46);
    this.beacon.stalk.style.transform = `rotate(${r1((back * 180) / Math.PI)}deg) translateX(${r1(size.star * 0.46)}px)`;
    this.beacon.stalk.style.width = r1(length) + 'px';
    if (instant) this._later(() => { this.gate.el.classList.remove('is-instant'); this.beacon.el.classList.remove('is-instant'); }, 40);
    if (hop) this._hop();
  }

  /** Which way the waiting crayon leans: never over what she has drawn, the line she is to follow or the word she looks at.
   * It comes from above first, since her hand will come from below. 0 is the body to the lower right. */
  _leanOf(from) {
    const box = this._box(), long = this.w * 3.4, keep = this.opts.keepOff?.() || null, ink = [...this.parts.values()].filter(p => p.state === 'done' || p.u > .2).flatMap(p => p.g.pts), way = this.parts.get(this.current)?.g.pts.filter(q => Math.hypot(q.x - from.x, q.y - from.y) > this.w * .8) || [], left = this._hand() === 'left';
    for (const lean of left ? [270, 180, 90, 0] : [180, 270, 0, 90]) {
      const a = (45 + lean) * Math.PI / 180, body = [.3, .55, .8, 1].map(k => ({ x: from.x + Math.cos(a) * long * k, y: from.y + Math.sin(a) * long * k }));
      if (body.every(p => (!box || p.x > 2 && p.x < box.w - 2 && p.y > 2 && p.y < box.h - 2) && !(keep && p.x > keep.x && p.x < keep.x + keep.w && p.y > keep.y && p.y < keep.y + keep.h) && !ink.some(q => Math.hypot(q.x - p.x, q.y - p.y) < this.w * .7) && !way.some(q => Math.hypot(q.x - p.x, q.y - p.y) < this.w * .7))) return lean;
    }
    return left ? 90 : 0;
  }

  /** Where ink should begin on this part: its start, the gap's start, or where she stopped. */
  _startOf(part) {
    const resume = part.u > 0.05 && part.u < 0.97;
    const at = part.missed && part.gap ? pointAt(part.gap, 0) : pointAt(part.g, resume ? part.u * part.g.len : 0);
    if (at) at.resume = resume;
    return at;
  }

  _hop() {
    for (const el of [this.gate.el, this.beacon.el, this.pointer]) {
      el.classList.remove('is-hopping'); void el.getBoundingClientRect?.(); el.classList.add('is-hopping');
    }
    this._later(() => { this.gate.el.classList.remove('is-hopping'); this.beacon.el.classList.remove('is-hopping'); this.pointer.classList.remove('is-hopping'); }, 1300);
  }

  /** The road's own lights run the way to go, quicker and brighter, for a moment. */
  _hurry(part) {
    part.el.classList.remove('is-hurrying'); void part.el.getBoundingClientRect?.(); part.el.classList.add('is-hurrying');
    this._later(() => part.el.classList.remove('is-hurrying'), 1900);
  }

  // ------------------------------------------------------------- while she is drawing

  _wake() {
    if (this._raf || this._gone) return;
    const raf = globalThis.requestAnimationFrame;
    // No frame clock (a test, a page in the background): a plain timer keeps the same steps.
    this._raf = typeof raf === 'function' ? raf(this._frame) : setTimeout(() => this._frame(now()), 16);
    this._rafIsTimer = typeof raf !== 'function';
  }

  _frame(t) {
    this._raf = 0;
    let busy = false;
    const part = this.parts.get(this.current);
    if (part && this._down) {
      const gap = part.target - part.u;
      if (Math.abs(gap) > 0.002) { part.u += gap * 0.4; busy = true; } else part.u = part.target;
      this._paintFill(part);
      this._paintBead();
    }
    for (let i = this._jobs.length - 1; i >= 0; i--) {
      const job = this._jobs[i];
      const k = clamp((t - (job.t0 ??= t)) / job.ms, 0, 1);
      job.tick(k);
      if (k >= 1 || job.stop) { this._jobs.splice(i, 1); job.end?.(job.stop); } else busy = true;
    }
    if (busy) this._wake();
  }

  /** The leader: a bead of light just ahead of the tip; it waits behind if she leaves the road. */
  _paintBead() {
    const part = this.parts.get(this.current);
    const show = !!part && this._down && part.state !== 'done';
    this.bead.hidden = !show;
    if (!show) { this.thread.setAttribute('d', ''); return; }
    const lead = part.on ? this.w * 0.95 : 0;
    const at = pointAt(part.g, Math.min(part.g.len, part.u * part.g.len + lead));
    this.bead.style.transform = `translate(${r1(at.x)}px,${r1(at.y)}px)`;
    this.bead.classList.toggle('is-waiting', !part.on);
    // Off the road: a thread from the pen back to where the light is waiting.
    this.thread.setAttribute('d', !part.on && part.at ? 'M' + r1(part.at.x) + ' ' + r1(part.at.y) + 'L' + r1(at.x) + ' ' + r1(at.y) : '');
  }

  // --------------------------------------------------------------------- little wins

  /** A handful of sparks from a point, thrown up and away from the writing hand. */
  _burst(at, count = 6, big = false) {
    if (this._calm()) return;
    const lean = this._hand() === 'left' ? -0.6 : -2.55;      // radians: up-right, or up-left
    for (let i = 0; i < count; i++) {
      const el = this.doc.createElement('i');
      el.className = 'sl-spark sl-temp' + (big ? ' is-big' : '');
      const a = lean + (i / (count - 1 || 1) - 0.5) * 1.6 + (Math.random() - 0.5) * 0.3;
      const far = this.w * (1.5 + Math.random() * 1.5) * (big ? 1.25 : 1);
      el.style.setProperty('--sl-dx', r1(Math.cos(a) * far) + 'px');
      el.style.setProperty('--sl-dy', r1(Math.sin(a) * far) + 'px');
      el.style.setProperty('--sl-c', SPARK_COLORS[(i + (big ? 2 : 0)) % SPARK_COLORS.length]);
      el.style.animationDelay = i * 18 + 'ms';
      el.style.left = r1(at.x) + 'px'; el.style.top = r1(at.y) + 'px';
      this.over.append(el);
      this._later(() => el.remove(), 900);
    }
  }

  /** A repair: a ribbon star pops where the piece was mended. */
  _knot(at) {
    if (!at || this._calm()) return;
    const el = this.doc.createElement('i');
    el.className = 'sl-knot sl-temp';
    el.style.left = r1(at.x) + 'px'; el.style.top = r1(at.y) + 'px';
    const svg = this._svg('sl-knot-art'); svg.setAttribute('viewBox', '-16 -16 32 32');
    svg.append(this._s('path', 'sl-star', { d: starD(8, 13, 7.4) }), this._s('circle', 'sl-star-glint', { cx: -3, cy: -3.4, r: 1.8 }));
    el.append(svg);
    this.over.append(el);
    this._later(() => el.remove(), 1100);
  }

  // ----------------------------------------------------------- the string of lights

  _buildTrail() {
    // The page has a better place for them: every part of the printed word is its own light.
    if (this.opts.lampFor) {
      for (const id of this.order) {
        const part = this.parts.get(id), lamp = part.light = this.opts.lampFor(id); if (!lamp) continue;
        lamp.classList.toggle('is-on', part.state === 'done'); lamp.classList.toggle('is-mended', !!part.mended); lamp.classList.toggle('is-missed', !!part.missed && part.state !== 'done'); lamp.classList.remove('is-new');
        const group = lamp.parentNode; if (group) group.classList.toggle('is-whole', [...group.children].every(el => el.classList.contains('is-on')));
      }
      return;
    }
    const groups = new Map();
    for (const id of this.order) {
      const part = this.parts.get(id), key = String(part.letter ?? 0);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(part);
    }
    const kids = [];
    for (const [key, list] of groups) {
      const group = this.doc.createElement('span');
      group.className = 'sl-letter'; group.dataset.letter = key;
      for (const part of list) {
        const light = this.doc.createElement('i');
        light.className = 'sl-light' + (part.state === 'done' ? ' is-on' : '') + (part.mended ? ' is-mended' : '');
        light.dataset.part = part.id;
        part.light = light;
        group.append(light);
      }
      if (list.every(p => p.state === 'done')) group.classList.add('is-whole');
      kids.push(group);
    }
    this.trail.replaceChildren(...kids);
    this.trail.dataset.count = String(this.order.length);
    this.trail.classList.toggle('is-long', this.order.length > 14);
    this.trail.classList.remove('is-complete');
  }

  /** Light this part's lamp. If there is a place it came from, the light flies up from there. */
  _light(part, mended, from) {
    const light = part.light;
    if (!light) return;
    const settle = () => {
      light.classList.add('is-on', 'is-new');
      if (mended) light.classList.add('is-mended');
      this._later(() => light.classList.remove('is-new'), 700);
      const group = light.parentNode;
      if (group && [...(group.children || [])].every(el => el.classList.contains('is-on'))) {
        group.classList.add('is-whole', 'is-new');
        this._later(() => group.classList.remove('is-new'), 900);
      }
    };
    const a = this.host.getBoundingClientRect?.(), b = light.getBoundingClientRect?.();
    if (!from || this._calm() || !a || !b || !(b.width || b.height) || (this.trail.hidden && !this.opts.lampFor)) { settle(); return; }
    const to = { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2 };
    const fly = this.doc.createElement('i');
    fly.className = 'sl-fly sl-temp' + (mended ? ' is-star' : '');
    this.over.append(fly);
    const lift = Math.min(90, Math.hypot(to.x - from.x, to.y - from.y) * 0.25);
    const mid = { x: (from.x + to.x) / 2 + (this._hand() === 'left' ? lift : -lift) * 0.6, y: Math.min(from.y, to.y) - lift * 0.2 };
    const frames = [
      { transform: `translate(${r1(from.x)}px,${r1(from.y)}px) scale(.4)`, opacity: 0 },
      { transform: `translate(${r1(from.x)}px,${r1(from.y - this.w * 0.6)}px) scale(1.15)`, opacity: 1, offset: 0.16 },
      { transform: `translate(${r1(mid.x)}px,${r1(mid.y)}px) scale(1)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${r1(to.x)}px,${r1(to.y)}px) scale(.7)`, opacity: 1 },
    ];
    const ms = clamp(Math.hypot(to.x - from.x, to.y - from.y) * 1.1, 420, 760);
    const run = fly.animate?.(frames, { duration: ms, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'forwards' });
    const land = () => { fly.remove(); settle(); };
    if (run?.finished) run.finished.then(land, land); else this._later(land, run ? ms : 0);
  }

  /** The finish: the whole string glows, and a seal lands on its end (gold on her own, mint with help). */
  _seal(independent, delay = 0) {
    this._later(() => {
      if (this.opts.lampFor) { for (const group of new Set([...this.parts.values()].map(p => p.light?.parentNode).filter(Boolean))) group.classList.add('is-cheering'); return; }
      this.trail.classList.add('is-complete');
      this.trail.querySelector?.('.sl-seal')?.remove();
      const seal = this.doc.createElement('span');
      seal.className = 'sl-seal ' + (independent ? 'is-gold' : 'is-mint');
      const svg = this._svg('sl-seal-art'); svg.setAttribute('viewBox', '-20 -20 40 40');
      svg.append(this._s('path', 'sl-seal-rim', { d: starD(12, 18.5, 15.6) }), this._s('circle', 'sl-seal-face', { cx: 0, cy: 0, r: 12.4 }),
        independent ? this._s('path', 'sl-seal-mark', { d: starD(5, 8.4, 3.8) })
          : this._s('path', 'sl-seal-mark', { d: 'M0 7.4C-9.5 1.2-8.2-6.4-3.6-6.4C-1.6-6.4-.5-5.2 0-3.9C.5-5.2 1.6-6.4 3.6-6.4C8.2-6.4 9.5 1.2 0 7.4Z' }));
      seal.append(svg);
      this.trail.append(seal);
    }, Math.max(0, delay));
  }

  // ----------------------------------------------------------------------- showing how

  /** A light (or a crayon) draws the piece once, at a pace she can follow. */
  _comet(part, { hold = false, crayon = false } = {}) {
    const route = () => part.missed && part.gap ? part.gap : part.u > 0.05 && part.u < 0.97 ? geometry(sliceOf(part.g, part.u * part.g.len, part.g.len)) : part.g;
    let g = route(), progress = 0;
    if (!g.len) return;
    // On a page the shown line may stay to be drawn over. In a scene it would pass for a
    // line of hers that nobody will walk on, so it always leaves.
    if (this.scene) hold = false;
    const tail = this._s('path', 'sl-demo sl-temp', { d: pathD(g.pts) });
    tail.style.strokeDasharray = '0 ' + r1(g.len + this.w * 4);
    this.lines.append(tail);
    const head = this.doc.createElement('i');
    head.className = 'sl-temp ' + (crayon ? 'sl-crayon' : 'sl-comet');
    if (crayon) head.append(this._crayonArt());
    this.over.append(head);
    const ms = clamp((g.len / (crayon ? 150 : 250)) * 1000, crayon ? 900 : 600, crayon ? 3200 : 1900);
    const place = k => {
      progress = k;
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const at = pointAt(g, e * g.len);
      head.style.transform = `translate(${r1(at.x)}px,${r1(at.y)}px)`;
      tail.style.strokeDasharray = r1(e * g.len) + ' ' + r1(g.len + this.w * 4);
    };
    if (this._calm()) { place(1); head.remove(); }
    else if (crayon && this.opts.start === 'crayon') { this.pointer.classList.add('is-away'); head.classList.add('is-led'); head.style.setProperty('--sl-lean', (this._lean || 0) + 'deg'); }       // one crayon: the one that waits is the one that shows
    place(0);
    const job = { ms: this._calm() ? 1 : ms, tick: place, end: () => {
      head.classList.add('is-leaving');
      this.pointer.classList.remove('is-away');
      this._later(() => head.remove(), 380);
      if (!hold) { tail.classList.add('is-leaving'); this._later(() => tail.remove(), 900); }
    } };
    // A turn of the tablet can move the paper during a demonstration,
    // or while its trace is waiting for the next stroke.
    this._demo = { job, head, tail, resize: () => {
      const next = route();
      if (!next.len) return;
      g = next;
      tail.setAttribute('d', pathD(g.pts));
      if (head.classList.contains('is-led')) head.style.setProperty('--sl-lean', (this._lean || 0) + 'deg');
      place(progress);
    } };
    this._jobs.push(job);
    this._wake();
  }

  setWax(colour) {
    if (colour === this._wax) return;
    this._wax = colour;
    this.nod.replaceChildren(this._crayonArt());
    const head = this._demo?.head;
    if (head?.classList.contains('sl-crayon')) head.replaceChildren(this._crayonArt());
  }

  _crayonArt() {
    const face = crayon(this._wax || '#9a7fe0');
    // The tray's crayon-face style stands every pencil upright. The
    // guide must instead keep its tip on the dot and follow --sl-lean.
    face.className = 'sl-crayon-art';
    return face;
  }

  /** Stepping stones along the piece; each one lights as she reaches it. */
  _stones(part) {
    const g = part.missed && part.gap ? part.gap : part.g;
    const base = part.missed && part.gap ? part.g.len - g.len : 0;
    const gapPx = this.w * 1.55, n = Math.max(2, Math.round(g.len / gapPx));
    const group = this._s('g', 'sl-stones sl-temp');
    part.stones = [];
    for (let i = 0; i <= n; i++) {
      const at = pointAt(g, (g.len * i) / n);
      const stone = this._s('circle', 'sl-stone', { cx: r1(at.x), cy: r1(at.y), r: r1(this.w * 0.2) });
      stone.style.animationDelay = (this._calm() ? 0 : i * 70) + 'ms';
      group.append(stone);
      part.stones.push({ el: stone, u: (base + (g.len * i) / n) / (part.g.len || 1) });
    }
    part.el.append(group);
    part.stonesEl = group;
    this._hitStones(part);
  }

  _hitStones(part) {
    if (!part.stones) return;
    for (const stone of part.stones) if (!stone.hit && part.target >= stone.u - 0.02) { stone.hit = true; stone.el.classList.add('is-hit'); }
  }

  _stopDemos() {
    const demo = this._demo;
    this._demo = null;
    if (!demo) return;
    demo.job.stop = true; demo.job.end = null; this.pointer.classList.remove('is-away');
    demo.head.remove();
    demo.tail.classList.add('is-leaving');
    this._later(() => demo.tail.remove(), 500);
  }

  /** A miss is over (she is drawing again, or the part was accepted): put its cues away. */
  _settleMiss(part, { keepGap = false } = {}) {
    if (this.opts.lampFor) part.light?.classList.remove('is-missed');
    if (!keepGap) { part.gap = null; part.gapRaw = null; part.gapEl.setAttribute('d', ''); part.gapCore.setAttribute('d', ''); part.el.classList.remove('is-missed'); }
    if (!keepGap && part.stonesEl) { part.stonesEl.remove(); part.stonesEl = null; part.stones = null; }
  }

  // -------------------------------------------------------------------------- helpers

  _s(tag, cls, attrs) {
    const el = this.doc.createElementNS(SVG_NS, tag);
    if (cls) el.setAttribute('class', cls);
    if (attrs) for (const key in attrs) el.setAttribute(key, attrs[key]);
    return el;
  }

  _svg(cls) {
    const el = this._s('svg', cls);
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('focusable', 'false');
    return el;
  }

  _later(fn, ms) {
    const t = setTimeout(() => { this._timers.delete(t); if (!this._gone) fn(); }, ms);
    this._timers.add(t);
    return t;
  }

  _box() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    return w && h ? { x: 0, y: 0, w, h } : null;
  }

  _hand() {
    if (this.opts.hand === 'left' || this.opts.hand === 'right') return this.opts.hand;
    return this.doc.documentElement?.classList?.contains('hand-left') ? 'left' : 'right';
  }

  _applyHand() { this.over.dataset.hand = this._hand(); }

  _calm() {
    if (this.opts.reducedMotion != null) return !!this.opts.reducedMotion;
    return !!(this.doc.documentElement?.classList?.contains('reduced-motion')
      || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  }
}

/** The same line, even if it arrives as a new array: same number of points, same ends. */
function sameShape(a, b) {
  if (a === b) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || !a.length) return false;
  const same = (p, q) => { const x = toPoint(p), y = toPoint(q); return !!x && !!y && Math.abs(x.x - y.x) < 0.01 && Math.abs(x.y - y.y) < 0.01 && JSON.stringify(p) === JSON.stringify(q); };
  return same(a[0], b[0]) && same(a[a.length - 1], b[b.length - 1]);
}

function keyOf(pts) {
  const a = toPoint(pts?.[0]), b = toPoint(pts?.[pts.length - 1]);
  return a && b ? `${r1(a.x)},${r1(a.y)}>${r1(b.x)},${r1(b.y)}#${pts.length}` : 'part';
}

/** The stylesheet normally comes from index.html. If a page forgot it, fetch it once. */
function ensureStyles(doc, href) {
  if (href === false || !doc?.head || typeof doc.createElement !== 'function') return;
  if (doc.querySelector?.('link[data-stroke-look], link[href*="next/stroke.css"]')) return;
  const link = doc.createElement('link');
  link.rel = 'stylesheet'; link.href = href || 'css/next/stroke.css'; link.dataset.strokeLook = '1';
  doc.head.append(link);
}

/** Put the look on the element her page lives in. See the header for `opts`. */
export function attach(host, opts = {}) {
  return new StrokeLook(host, opts);
}

export const strokeLook = { attach, EVENTS };
export default strokeLook;
