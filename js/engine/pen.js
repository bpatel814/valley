// pen.js - Pointer Events wrapper for a pen (S Pen, Apple Pencil, Logitech Crayon), a
// finger, or a mouse.
//
// The hard part on a Galaxy Note is the palm: resting a hand on the screen fires `touch`
// pointers that would otherwise draw. Touch is suppressed briefly after real pen contact,
// and a pen contact pre-empts a touch that is already down. Hover still drives character
// reactions, but it never locks a finger user out of drawing.
//
// Every point carries a smoothed speed `v` (px/ms) and a smoothed pressure `p`. Raw
// digitiser pressure is noisy enough that feeding it straight into stroke width makes the
// ink look like a caterpillar; a 4-sample exponential moving average is cheap and enough.
//
// Every point also carries how the pen leans (`tiltX`, `tiltY`, `altitudeAngle`,
// `azimuthAngle`; see normalizeTilt). Nothing draws or scores with the lean yet: a
// Logitech Crayon has tilt but no pressure sensor, and this is the record a later
// shading brush can read. A finger or a mouse reads as an upright pen.

import { pageMemory, restingPress, PALM_GUARD_MS, PALM_TAP_MS } from "./hands.js";
export { restingPress, PALM_GUARD_MS };

export const PEN_MEMORY_MS = 1500;

// Dec 24: the 1.5 s above is not long enough on its own. She pauses longer than that
// between lines with her hand still on the glass, and the hand then drew. So for a while
// after a pen has touched, a touch does not ink on contact: it waits until it moves like
// a finger that is drawing, and then its whole path appears at once. A hand that rests,
// settles, creeps or is taken away by the system (pointercancel) leaves nothing. The first
// real finger line ends the waiting, so a Crayon that has run flat costs her one line's
// first few millimetres of delay and no ink at all. (How long that is, how wide a hand is and
// what a hand may press live in hands.js: one answer for paper, buttons and things.)
const PROOF_PX = 26;             // travel from touchdown that shows a finger is drawing
const SOON_PROOF_PX = 48;        // the same within PEN_MEMORY_MS of the pen, when a hand is on the move
const PALM_PROOF_PX = 72;        // the same for a contact as wide as a hand
const PROOF_PX_PER_MS = 0.05;    // a creeping wrist is slower than any drawing finger
const TAP_MS = 600;              // a quick finger dot, allowed once the pen has been quiet
const TAP_AFTER_PEN_MS = 6000;
const STUCK_PEN_MS = 2500;       // a pen that is really down keeps reporting
const PAUSE_MS = 1500;           // a page that lost the front waits this long for the finger still on it

// Dec 24: a turned iPad or a page that lays itself out again must never cost her a line.
const PAPER_LOOK_MS = 120;       // how often a line asks whether its paper is still there
const PAPER_STILL_PX = 1.5;
const PAPER_DRIFT_PX = 40;       // sliding this far between two looks is still the same place
const TURN_LEAP_PX = 90;         // after a turn, a finger this far off has not moved: the page has

// Exponential moving average over roughly the last 4 samples: alpha = 2 / (N + 1).
const EMA_ALPHA = 0.4;

/**
 * The accept decision, pulled out as a pure function so it can be unit tested without a
 * DOM. `now` and `lastPenAt` are both performance.now() style milliseconds.
 *   pen   -> always draws
 *   touch -> only when finger drawing is on AND no pen has been seen for PEN_MEMORY_MS
 *   mouse and anything exotic -> always draws (desktop testing)
 */
export function shouldAccept({ pointerType, lastPenAt = -Infinity, now = 0, allowFinger = true } = {}) {
  if (pointerType === "pen") return true;
  if (pointerType === "touch") {
    if (!allowFinger) return false;
    if (!Number.isFinite(lastPenAt)) return true;
    return now - lastPenAt >= PEN_MEMORY_MS;
  }
  return true;
}

const HALF_PI = Math.PI / 2;
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const real = value => (typeof value === "number" && Number.isFinite(value) ? value : null);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
// A heading already inside one turn is kept exactly as the browser gave it.
const wrapTurn = angle => (angle >= 0 && angle < TAU ? angle : ((angle % TAU) + TAU) % TAU);

// Pointer Events 3, "Converting between tiltX / tiltY and altitudeAngle / azimuthAngle".
function sphereFromTilt(tiltX, tiltY) {
  if (Math.abs(tiltX) === 90 || Math.abs(tiltY) === 90) {
    // Flat on the glass: one plane alone still gives a heading, two do not.
    const azimuthAngle = tiltY === 0 ? (tiltX < 0 ? Math.PI : 0) : tiltX === 0 ? (tiltY < 0 ? 3 * HALF_PI : HALF_PI) : 0;
    return { altitudeAngle: 0, azimuthAngle };
  }
  const tanX = Math.tan(tiltX * DEG), tanY = Math.tan(tiltY * DEG);
  if (tiltX === 0 && tiltY === 0) return { altitudeAngle: HALF_PI, azimuthAngle: 0 };
  let azimuthAngle = Math.atan2(tanY, tanX);
  if (azimuthAngle < 0) azimuthAngle += TAU;
  return { altitudeAngle: Math.atan(1 / Math.hypot(tanX, tanY)), azimuthAngle };
}

function tiltFromSphere(altitudeAngle, azimuthAngle) {
  if (altitudeAngle >= HALF_PI) return { tiltX: 0, tiltY: 0 };
  const cos = Math.cos(azimuthAngle), sin = Math.sin(azimuthAngle);
  const flat = value => (Math.abs(value) < 1e-9 ? 0 : value);
  if (altitudeAngle <= 0) return { tiltX: 90 * Math.sign(flat(cos)), tiltY: 90 * Math.sign(flat(sin)) };
  const tanAltitude = Math.tan(altitudeAngle);
  return { tiltX: flat(Math.atan(cos / tanAltitude) / DEG), tiltY: flat(Math.atan(sin / tanAltitude) / DEG) };
}

/**
 * How the pen leans, in one shape whatever the browser reports. Pure, so it can be unit
 * tested and reused by the Grown-ups Crayon Check.
 *   tiltX, tiltY      degrees, -90..90: lean to the right, lean toward the writer
 *   altitudeAngle     radians, 0 (lying on the glass) .. PI/2 (standing straight up)
 *   azimuthAngle      radians, 0..2*PI clockwise from "pointing right": where it leans
 * A browser may report either pair or both. The missing pair is worked out from the
 * other; nothing at all (a finger, a mouse, an old browser) reads as standing upright.
 */
export function normalizeTilt(e) {
  const rawX = real(e?.tiltX), rawY = real(e?.tiltY);
  const rawAltitude = real(e?.altitudeAngle), rawAzimuth = real(e?.azimuthAngle);
  const tilt = rawX === null && rawY === null ? null
    : { tiltX: clamp(rawX ?? 0, -90, 90), tiltY: clamp(rawY ?? 0, -90, 90) };
  const sphere = rawAltitude === null ? null
    : { altitudeAngle: clamp(rawAltitude, 0, HALF_PI), azimuthAngle: wrapTurn(rawAzimuth ?? 0) };
  if (!tilt && !sphere) return { tiltX: 0, tiltY: 0, altitudeAngle: HALF_PI, azimuthAngle: 0 };
  // A pair left at its "upright" default while the other one leans was never filled in.
  const tiltLeans = !!tilt && (tilt.tiltX !== 0 || tilt.tiltY !== 0);
  const sphereLeans = !!sphere && sphere.altitudeAngle < HALF_PI - 1e-6;
  if (!sphere || (tiltLeans && !sphereLeans)) return { ...tilt, ...sphereFromTilt(tilt.tiltX, tilt.tiltY) };
  if (!tilt || (sphereLeans && !tiltLeans)) return { ...tiltFromSphere(sphere.altitudeAngle, sphere.azimuthAngle), ...sphere };
  return { ...tilt, ...sphere };
}

/** Every sample the digitiser caught between two frames, or the event itself. */
function samplesOf(e) {
  const raw = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : null;
  return raw && raw.length ? raw : [e];
}
const sampleOf = ev => ({ clientX: ev.clientX, clientY: ev.clientY, pressure: ev.pressure, timeStamp: ev.timeStamp });

/** How far the paper has gone, and how much its size has changed, in px. */
function paperShift(was, now) {
  const d = (a, b) => Math.abs(a - b) || 0;
  return { by: Math.hypot(d(was.rect.left, now.rect.left), d(was.rect.top, now.rect.top)), sized: Math.max(d(was.w, now.w), d(was.h, now.h)) };
}

/**
 * Must this touch prove itself before it inks? `penAt` and `fingerAt` are the last pen
 * contact and the last real finger line, on any paper of this page.
 */
export function touchNeedsProof({ penAt = -Infinity, fingerAt = -Infinity, now = 0 } = {}) {
  return Number.isFinite(penAt) && now - penAt < PALM_GUARD_MS && !(fingerAt > penAt);
}

/** Has a waiting touch shown that it is drawing? Pure, so the numbers can be pinned. */
export function touchProven({ travel = 0, ms = 0, wide = false, soon = false } = {}) {
  if (travel < (wide ? PALM_PROOF_PX : soon ? SOON_PROOF_PX : PROOF_PX)) return false;
  return !(ms > 0) || travel / ms >= PROOF_PX_PER_MS;
}

/** A running EMA of position-derived speed and pressure for one pointer. */
function newTrack() {
  return { has: false, x: 0, y: 0, t: 0, v: 0, p: 0.5 };
}

export class PenInput {
  constructor(canvasEl, { onStrokeStart, onStrokeMove, onStrokeEnd, onHover, onPredict, allowFinger = true, restingTouch = false, whenPaperMoves = "split", laidOut, taps = false } = {}) {
    this.el = canvasEl;
    this.onStrokeStart = onStrokeStart || (() => {});
    this.onStrokeMove = onStrokeMove || (() => {});
    this.onStrokeEnd = onStrokeEnd || (() => {});
    this.onHover = onHover || (() => {});
    // Optional: where the browser thinks the tip is about to be. Never recorded.
    this.onPredict = typeof onPredict === "function" ? onPredict : null;
    this.allowFinger = allowFinger;
    this.restingTouch = restingTouch;
    // This canvas is a scene with things in it to tap, not only paper. A quick, still touch is
    // her finger on one of them, straight after a Crayon line and even when only the Crayon
    // may draw. It arrives like any other tap: a line that begins and ends in one place.
    this.taps = taps;
    // The page changed size under a line. "hold": this room lays nothing out again until she
    // lifts, so the line is finished in the frame it began in. "follow": it keeps every point
    // in paper units and may lay itself out at any time. "split": two lines, one either side.
    this.whenPaperMoves = whenPaperMoves;
    // Optional: `() => [width, height]` the room last laid itself out at. For a frame or two
    // after a turn the picture she sees is still the old one, stretched to the new paper; her
    // finger is read against what she sees. The same goes for paper that is popping up.
    this.laidOut = typeof laidOut === "function" ? laidOut : null;
    this._waitingTouch = null;
    this._cut = null;             // her finger, still down, whose line something else ended
    this._unproven = new Map();   // touches that have not shown they are drawing yet
    this._stuckPen = null;        // a silent pen a finger has taken over from

    this.activeId = null;      // only one pointer draws at a time
    this.activeType = null;
    this.lastPenAt = -Infinity;
    this.points = [];
    this._draw = newTrack();   // smoothing state for the stroke in progress
    this._hover = newTrack();  // ...and for the hovering pen, kept apart so a hover never
                               //    bleeds a stale velocity into the first drawn point

    // A canvas that scrolls the page while you draw on it is useless.
    this.el.style.touchAction = "none";
    this.el.style.msTouchAction = "none";

    this._down = this._onDown.bind(this);
    this._move = this._onMove.bind(this);
    this._up = this._onUp.bind(this);
    this._leave = this._onLeave.bind(this);
    this._cancel = event => this._onCancel(event, true);
    this._lost = event => this._onCancel(event, false);

    this.el.addEventListener("pointerdown", this._down);
    this.el.addEventListener("pointermove", this._move);
    this.el.addEventListener("pointerup", this._up);
    this.el.addEventListener("pointercancel", this._cancel);
    this.el.addEventListener("lostpointercapture", this._lost);
    this.el.addEventListener("pointerleave", this._leave);
    // Stop the browser turning a long press into a text selection / context menu.
    this._ctx = (e) => e.preventDefault();
    this.el.addEventListener("contextmenu", this._ctx);
    // A page can lose visibility/focus without a reliable pointercancel. End
    // ownership through the normal cancellation path: callers keep ink but may
    // discard transient stamp previews. Never synthesize a final input point.
    this._document = this.el.ownerDocument || (typeof document !== "undefined" ? document : null);
    this._window = this._document?.defaultView || (typeof window !== "undefined" ? window : null);
    this._memory = pageMemory(this._document);
    this._memory.papers.add(this.el);
    this._interrupt = event => {
      this._unproven.clear();
      this._memory.penDown = false;
      this._lostSight(event?.type || "interruption");
    };
    // The iPad turned over, or the window split, under a line: every later sample would
    // land somewhere else on the paper. What she drew stays, and her finger is still down.
    this._moved = event => {
      if (this.activeId === null || !this._strokeRect) return;
      const lying = this._lying();
      this._jolted ||= lying !== null && lying !== this._lineLying;
      if (!this._followPaper(true)) this._breakOff(event?.type || "resize");
    };
    // Out of sight there may never be a lift, so nothing carries on across it.
    this._visibility = event => { if (this._document?.hidden) { this._interrupt(event); this._cut = null; } };
    this._document?.addEventListener?.("visibilitychange", this._visibility);
    this._window?.addEventListener?.("blur", this._interrupt);
    this._window?.addEventListener?.("resize", this._moved);
  }

  /** Parent setting: pen only, or let a finger draw too. */
  setAllowFinger(on) {
    this.allowFinger = !!on;
  }

  _now() {
    return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
  }

  /** Should this pointer be allowed to draw right now? */
  _accepts(e) {
    return shouldAccept({
      pointerType: e.pointerType,
      lastPenAt: this.lastPenAt,
      now: this._now(),
      allowFinger: this.allowFinger,
    });
  }

  _point(e, track) {
    // One layout read per stroke, not one per digitiser sample (A9, Dec 9). The paper
    // cannot move under a stroke: it captures the pointer and blocks scrolling.
    const r = (track === this._draw && this._strokeRect) || this.el.getBoundingClientRect();
    const k = track === this._draw && this._stretch;
    const x = k ? (e.clientX - r.left) * k[0] : e.clientX - r.left;
    const y = k ? (e.clientY - r.top) * k[1] : e.clientY - r.top;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const t = typeof e.timeStamp === "number" && e.timeStamp > 0 ? e.timeStamp : this._now();

    // Pen pressure is 0..1; mice report 0.5 when down and 0 otherwise. Normalise so the
    // width multiplier lands in the same range for everything.
    let raw = Number(e.pressure);
    if (!Number.isFinite(raw) || raw <= 0) raw = 0.5;
    raw = Math.max(0, Math.min(1, raw));

    let v = 0;
    let p = raw;
    if (track.has) {
      const dt = t - track.t;
      const inst = dt > 0 ? Math.hypot(x - track.x, y - track.y) / dt : track.v;
      v = track.v + (inst - track.v) * EMA_ALPHA;
      p = track.p + (raw - track.p) * EMA_ALPHA;
    }
    track.has = true;
    track.x = x; track.y = y; track.t = t; track.v = v; track.p = p;

    // width is the pressure multiplier the ink layer applies to its base width; the same
    // 0.6..1.4 curve lives in ink.js `pressureWidth` (style bible, Ink section).
    // The lean rides along unsmoothed and unused: ink, scoring and saved strokes copy
    // only the fields they know (x, y, p, t), so it changes nothing she sees or keeps.
    return { x, y, p, pRaw: raw, t, v, width: 0.6 + 0.8 * p, ...normalizeTilt(e) };
  }

  _notePen() {
    this.lastPenAt = this._now();
    this._memory.penAt = this._memory.lineAt = this.lastPenAt;
  }

  /** Too soon after the pen to draw at a touch, or not allowed to draw. It may still be her other hand. */
  _mayWait(e) {
    if (e.pointerType !== "touch" || e.button > 0 || this._memory.penDown) return false;
    return (this.allowFinger || this.taps) && this._now() - this._memory.lineAt >= PALM_TAP_MS;
  }

  // ---------------------------------------------------------- a line is never lost

  /** Paper on screen to the size the room laid it out at, or null when they are the same. */
  _stretchOf({ rect }) {
    const size = this.laidOut?.();
    if (!size || !(size[0] > 0 && size[1] > 0 && rect.width > 0 && rect.height > 0)) return null;
    const k = [size[0] / rect.width, size[1] / rect.height];
    return k.some(v => Math.abs(v - 1) > 0.005) ? k : null;
  }

  /** Is the window wider than tall? Null when nobody can say. */
  _lying() {
    const w = this._window?.innerWidth, h = this._window?.innerHeight;
    return w > 0 && h > 0 ? w > h : null;
  }

  /** Where the paper is, and how big it is laid out: a tilt or a pop is not a new size. */
  _paper() {
    const rect = this.el.getBoundingClientRect(), { offsetWidth: w, offsetHeight: h } = this.el;
    return { rect, w: w > 0 ? w : rect.width, h: h > 0 ? h : rect.height };
  }

  /**
   * End the line but not her drawing. The finger is still on the glass, and when it moves
   * again it goes on in a new line. Until December 24 it was ignored until she lifted, so a
   * turned iPad could swallow nearly the whole of a first line.
   */
  _breakOff(type, paper = null) {
    if (this.activeId === null) return;
    const cut = { id: this.activeId, type: this.activeType, samples: [], paper: paper || this._linePaper };
    this._finish({ pointerId: cut.id, type }, true, false, cut.id, true);
    this._cut = cut;
  }

  /**
   * The page is no longer in front (a notice slid in), or somebody else took the pointer. In
   * most rooms that ends the line. A room that holds its paper still keeps it open a moment:
   * her finger has not lifted, and a scene must not act on half a line. If nothing more is
   * heard from the finger, the line ends then.
   */
  _lostSight(type) {
    if (this.activeId === null || this.whenPaperMoves !== "hold" || this._document?.hidden) { this._breakOff(type); return; }
    clearTimeout(this._pause);
    this._pause = setTimeout(() => { this._pause = 0; this._breakOff(type); }, PAUSE_MS);
    this._pause?.unref?.();
  }
  _here() { if (this._pause) { clearTimeout(this._pause); this._pause = 0; } }

  /**
   * Her finger went on after its line was ended for her. `e` is its latest move, or its lift.
   * Nothing is drawn until two looks at the paper agree; what she did meanwhile is kept.
   */
  _carryOn(e, lifting = false) {
    const cut = this._cut, paper = this._paper(), off = paperShift(cut.paper, paper);
    if (!lifting && Math.max(off.by, off.sized) > PAPER_STILL_PX) { cut.paper = paper; return; }
    this._cut = null;
    const first = cut.samples[0];
    if (!first || !this._accepts(e)) return;
    if (cut.type === "touch" && touchNeedsProof({ penAt: this._memory.penAt, fingerAt: this._memory.fingerAt, now: this._now() })) {
      // Beside a pen it has to show again that it is a finger, not the hand that holds it.
      this._waitForProof(e);
      const touch = this._unproven.get(e.pointerId);
      touch.down = { ...sampleOf(first), pointerId: e.pointerId, pointerType: cut.type, preventDefault() {} };
      touch.samples = cut.samples.slice(1).map(sampleOf);
      return;
    }
    this._begin(e, false, first);
    if (this.activeId === null) return;
    for (const ev of cut.samples.slice(1)) this._add(ev);
  }

  /**
   * Is the paper still where it was? Rooms move theirs without telling the window: a sheet
   * sliding in, a scene laid out again a few frames after a turn. Looked at on the first
   * move, while it keeps moving, and then about eight times a second. False when the line
   * cannot go on where it is.
   */
  _followPaper(now = false) {
    const t = this._now();
    if (!this._strokeRect || (!now && t < this._lookAt)) return true;
    const paper = this._paper(), off = paperShift(this._linePaper, paper);
    if (Math.max(off.by, off.sized) <= PAPER_STILL_PX) { this._lookAt = t + PAPER_LOOK_MS; return true; }
    const how = this.whenPaperMoves, sized = off.sized > PAPER_STILL_PX;
    if (sized && how === "hold") { this._lookAt = Infinity; return true; }
    if (how === "split" && (sized || off.by > PAPER_DRIFT_PX)) { this._newPaper = paper; return false; }
    // It is only sliding, or this room follows it: her line goes on, on the paper as it lies now.
    this._lookAt = t;
    this._draw.x += this._strokeRect.left - paper.rect.left;   // the paper jumped, not her finger
    this._draw.y += this._strokeRect.top - paper.rect.top;
    this._linePaper = paper;
    this._strokeRect = paper.rect;
    this._stretch = this._stretchOf(paper);
    return true;
  }

  /** The iPad was turned with her finger down: the same spot on the glass has a new address. */
  _leapt(e) {
    const jolted = this._jolted, tip = this._tip;
    this._jolted = false;
    return !!jolted && !!tip && Math.hypot(e.clientX - tip[0], e.clientY - tip[1]) > TURN_LEAP_PX;
  }

  /** How long the pointer that owns the paper has said nothing. */
  _silence() { return this._now() - (this._heardAt ?? -Infinity); }

  // A control overlapping the edge of the paper can defer its decision
  // until a press turns into a drag. Apply the normal palm and pen guards.
  beginDrag(down, moves) {
    this._onDown(down);
    for (const move of moves) this._onMove(move);
  }

  _onDown(e) {
    // Not heard since the page lost the front, and now a new contact of the same kind: that one
    // has gone. (A second finger may land beside the first; a pen or a mouse is only ever one.)
    if (this._pause && this.activeId !== null && e.pointerType === this.activeType && e.pointerType !== "touch") this._finish({ pointerId: this.activeId, type: "lost-lift" }, true);
    if (e.pointerType === "pen") {
      this._notePen();
      // Whatever was waiting to prove itself is the hand that holds this pen.
      this._unproven.clear();
      this._stuckPen = null;
      // A palm can land a fraction before the pen. Let the intentional pen own the
      // surface and tell the consumer to discard the partial touch stroke.
      if (this.activeId !== null && this.activeType === "touch") {
        this._finish(e, true, true, this.activeId);
      } else if (this.activeType === "pen" && (e.pointerId === this.activeId || this._silence() > STUCK_PEN_MS)) {
        // Its last lift never reached us. Keep that line and start this one.
        this._finish({ pointerId: this.activeId, type: "lost-lift" }, true);
      }
    } else if (e.pointerType === "touch" && e.isPrimary === true && this.activeType === "touch" && e.pointerId !== this.activeId) {
      // The first finger on the glass while we still hold another: that one is gone and
      // its lift never came. Without this her paper would stay locked.
      this._finish({ pointerId: this.activeId, type: "lost-lift" }, true);
    }
    if (this.activeId !== null) {
      if (this.activeType === "pen" && e.pointerType === "touch" && this.allowFinger && this._silence() > STUCK_PEN_MS) {
        this._waitForProof(e);
        return;
      }
      // Draw Along only. Wait for movement before deciding which finger
      // is drawing. A second tap must never interrupt a line or a small dot.
      if (this.restingTouch && !this._waitingTouch && this.activeType === "touch" &&
          e.pointerType === "touch" && e.pointerId !== this.activeId &&
          !(e.button > 0) && this._accepts(e) && this._tipStill()) {
        this._waitingTouch = e;
        e.preventDefault();
      }
      return;
    }
    if (!this._accepts(e)) { if (this._mayWait(e)) this._waitForProof(e); return; }
    if (e.button !== undefined && e.button > 0) return; // right/middle mouse does not draw
    if (e.pointerType === "touch" && touchNeedsProof({ penAt: this._memory.penAt, fingerAt: this._memory.fingerAt, now: this._now() })) {
      this._waitForProof(e);
      return;
    }
    this._begin(e);
  }

  _begin(e, guarded = false, first = e) {
    this._guarded = guarded;
    this._cut = null;
    this._jolted = false;
    this._lineLying = this._lying();
    this._lookAt = 0;
    this._heardAt = this._now();
    this.activeId = e.pointerId;
    this.activeType = e.pointerType || "mouse";
    // Capture keeps the stroke alive when the pen slides outside the canvas.
    try { this.el.setPointerCapture(e.pointerId); } catch { /* not fatal */ }
    e.preventDefault();

    this._draw = newTrack();
    this._linePaper = this._paper();
    this._strokeRect = this._linePaper.rect;
    this._stretch = this._stretchOf(this._linePaper);
    const pt = this._point(first, this._draw);
    if (!pt) {
      this._strokeRect = null;
      this.activeId = null;
      this.activeType = null;
      try { this.el.releasePointerCapture(e.pointerId); } catch { /* not captured */ }
      return;
    }
    this.points = [pt];
    this._tip = [first.clientX, first.clientY];
    this.onStrokeStart(pt, e);
  }

  // ---------------------------------------------------------- finger or hand?

  _waitForProof(e) {
    try { this.el.setPointerCapture(e.pointerId); } catch { /* not fatal */ }
    e.preventDefault();
    const at = this._now();
    this._unproven.set(e.pointerId, { down: e, at, samples: [], wide: this._memory.wide(e), soon: at - this.lastPenAt < PEN_MEMORY_MS });
  }

  /** A waiting touch moved. True when it was one of ours, inked or not. */
  _weigh(e) {
    const touch = this._unproven.get(e.pointerId);
    if (!touch) return false;
    e.preventDefault();
    touch.wide ||= this._memory.wide(e);
    for (const ev of samplesOf(e)) touch.samples.push({ ...sampleOf(ev), pointerId: e.pointerId, pointerType: "touch" });
    if (touch.samples.length > 600) touch.samples.splice(1, touch.samples.length - 600);
    const from = p => Math.hypot(p.clientX - touch.down.clientX, p.clientY - touch.down.clientY), travel = from(e);
    touch.reach = Math.max(touch.reach || 0, ...samplesOf(e).map(from));
    if (!this.allowFinger || !touchProven({ travel, ms: this._now() - touch.at, wide: touch.wide, soon: touch.soon })) return true;
    if (this.activeId !== null) {
      if (this.activeType !== "pen" || this._silence() <= STUCK_PEN_MS) return true;
      // The pen went dead on the glass. Its line stays; the finger carries on.
      this._stuckPen = this.activeId;
      this._memory.penDown = false;
      this._finish({ pointerId: this.activeId, type: "silent-pen" }, true);
    }
    this._ink(e.pointerId);
    return true;
  }

  /** Give a proven touch the paper, with its whole path from the moment it landed. */
  _ink(pointerId) {
    const touch = this._unproven.get(pointerId);
    this._unproven.clear();
    this._begin(touch.down, true);
    if (this.activeId !== pointerId) return false;
    for (const sample of touch.samples) this._add(sample);
    return true;
  }

  _add(ev) {
    const pt = this._point(ev, this._draw);
    if (!pt) return;
    this.points.push(pt);
    this._tip = [ev.clientX, ev.clientY];
    this.onStrokeMove(pt, ev);
  }

  _tipStill() {
    const start = this.points[0];
    // Check the entire stroke once at handoff. A loop may end at its start.
    return start && this.points.every(p => Math.hypot(p.x-start.x, p.y-start.y) < 10);
  }

  _tryHandoff(e) {
    const down = this._waitingTouch;
    if (!down || down.pointerId !== e.pointerId ||
        Math.hypot(e.clientX-down.clientX, e.clientY-down.clientY) < 14) return;
    this._waitingTouch = null;
    if (this.activeType !== "touch" || !this._accepts(down) || !this._tipStill()) return;
    // Discard just the live wrist mark. Replay the drawing finger's own
    // touchdown so there is no line between the two contacts.
    this._finish(e, true, true, this.activeId);
    this._onDown(down);
  }

  _onMove(e) {
    if (this._waitingTouch) this._tryHandoff(e);
    if (this._unproven.size && this._weigh(e)) return;
    if (e.pointerType === "pen" && e.pointerId === this._stuckPen && e.buttons) {
      // It was only resting after all, and the touch that took over was the hand.
      this._stuckPen = null;
      if (this.activeId !== null) this._finish(e, true, true, this.activeId);
      this._notePen();
      this._begin(e);
      return;
    }
    if (this._cut?.id === e.pointerId) {
      if (this.activeId === null && e.pointerType === this._cut.type && e.buttons & 1) {
        e.preventDefault();
        this._cut.samples.push(...samplesOf(e));
        this._carryOn(e);
        return;
      }
      this._cut = null; // only hovering now, or somebody else has the paper
    }
    if (e.pointerId !== this.activeId) {
      // S Pen hover: the tip is above the glass, no button down. Friends look toward it.
      if (e.pointerType === "pen" && this.activeId === null && (e.buttons === 0 || e.buttons === undefined)) {
        const pt = this._point(e, this._hover);
        if (pt) this.onHover(pt, e);
      }
      return;
    }
    this._heardAt = this._now();
    if (this._pause) {
      this._here();
      if (e.buttons === 0) { this._finish({ pointerId: e.pointerId, type: "lost-lift" }, true); return; }
      if (!this._holdsCapture(e.pointerId)) try { this.el.setPointerCapture(e.pointerId); } catch { /* not fatal */ }
    }
    if (e.pointerType === "pen") { this._notePen(); this._memory.penDown = true; }
    e.preventDefault();

    // Coalesced events give every sample the digitiser captured between frames, which is
    // the difference between a smooth curve and a polygon on a fast flick.
    const events = samplesOf(e);
    const leapt = this._leapt(events[0]);
    if (leapt || !this._followPaper()) {
      this._breakOff("paper-moved", leapt ? null : this._newPaper);
      if (this._cut) { this._cut.samples.push(...events); if (leapt) this._carryOn(e); }
      return;
    }
    for (const ev of events) this._add(ev);
    if (this.onPredict && this.activeId !== null && typeof e.getPredictedEvents === "function") this._foresee(e);
  }

  _foresee(e) {
    const rect = this._strokeRect;
    const next = e.getPredictedEvents()[0];
    if (!rect || !next) return;
    const k = this._stretch || [1, 1], x = (next.clientX - rect.left) * k[0], y = (next.clientY - rect.top) * k[1];
    if (Number.isFinite(x) && Number.isFinite(y)) this.onPredict({ x, y, p: this._draw.p });
  }

  _onUp(e) {
    if (this._waitingTouch?.pointerId === e.pointerId) {
      this._tryHandoff(e); // a fast stroke may have no intermediate event
      this._waitingTouch = null;
    }
    if (e.pointerId === this._stuckPen) this._stuckPen = null;
    if (e.pointerId === this._cut?.id) {
      if (this.activeId === null && this._cut.samples.length) this._carryOn(e, true);
      this._cut = null;
    }
    const touch = this._unproven.get(e.pointerId);
    if (touch) {
      this._weigh(e);                          // a fast line may have no move event at all
      if (this.activeId !== e.pointerId) {
        const now = this._now();
        const tap = !touch.wide && now - touch.at < TAP_MS && (this.taps || now - this._memory.penAt >= TAP_AFTER_PEN_MS) &&
          touch.reach < PROOF_PX;              // the farthest it went: a quick circle ends where it began
        if (!tap || this.activeId !== null) { this._unproven.delete(e.pointerId); return; }
        if (!this._ink(e.pointerId)) return;
      }
    }
    if (e.pointerId !== this.activeId) return;
    // On paper that has gone from under it, the lift itself is no longer a place on her line.
    if (this._leapt(e) || !this._followPaper()) { this._finish({ pointerId: e.pointerId, type: "paper-moved" }, true); return; }
    this._finish(e, false);
  }

  /** True while the canvas itself holds this pointer, so its release must arrive here. */
  _holdsCapture(pointerId) {
    try { return typeof this.el.hasPointerCapture === "function" && this.el.hasPointerCapture(pointerId) === true; }
    catch { return false; }
  }

  _onLeave(e) {
    // While the canvas holds the pointer, its pointerup, pointercancel or
    // lostpointercapture is delivered here wherever the tip is, so a leave is not the
    // end of the line: a pen sliding over the paper's edge or toward the bezel keeps its
    // stroke whole. Without capture (it failed, or an old browser) nothing else would
    // tell us the pointer has gone, so a leave still ends the stroke as a lift.
    if (this._holdsCapture(e.pointerId)) return;
    this._onUp(e);
  }

  _onCancel(e, takenBack = false) {
    if (this._waitingTouch?.pointerId === e.pointerId) this._waitingTouch = null;
    this._unproven.delete(e.pointerId);
    if (takenBack && e.pointerId === this._cut?.id) this._cut = null;
    if (e.pointerId !== this.activeId) return;
    // Capture lost with the finger still down: the line is kept, and she may go on.
    if (!takenBack) { this._lostSight(e.type || "lost-capture"); return; }
    // The OS took the pointer away (palm gesture, system edge swipe). Keep the ink that
    // exists rather than losing the child's work; just end the stroke. The one exception:
    // while a pen is in use, a touch the system takes back is the hand it recognised.
    this._finish(e, true, this.activeType === "touch" && this._guarded);
  }

  _finish(e, cancelled, discarded = false, pointerId = e.pointerId, stillDown = false) {
    this._here();
    if (this.activeType === "pen") this._memory.penDown = false;
    // A quick line may have only down/up events. The lift position is still
    // real ink, and can be the last section missing from a completed letter.
    // Cancellation and pen pre-emption have no reliable final touch position.
    if (!cancelled && !discarded) {
      const pt = this._point(e, this._draw);
      const last = this.points[this.points.length - 1];
      if (pt && (!last || pt.x !== last.x || pt.y !== last.y)) {
        this.points.push(pt);
        this.onStrokeMove(pt, e);
      }
      if (this.activeType === "pen") this._notePen();
      // A finger has drawn a real line: the next one inks the moment it lands.
      const first = this.points[0], end = this.points[this.points.length - 1];
      if (this.activeType === "touch" && first && Math.hypot(end.x - first.x, end.y - first.y) >= PROOF_PX) this._memory.fingerAt = this._now();
    }
    this._guarded = false;
    this._waitingTouch = null;
    // Retire ownership before release, which may synchronously dispatch loss.
    this._strokeRect = null;
    this.activeId = null;
    this.activeType = null;
    const pts = this.points;
    this.points = [];
    this._hover = newTrack();
    // A finger that may go on keeps the paper: its next move must arrive here.
    if (!stillDown) try { this.el.releasePointerCapture(pointerId); } catch { /* already released */ }
    this.onStrokeEnd(pts, { cancelled, discarded, stillDown, event: e });
  }

  /** Is this touch down but not inking, because it has not moved like a finger yet? */
  weighing(pointerId) { return this._unproven.has(pointerId); }

  /** After an end that said `stillDown`: is that finger still there, and may it go on? */
  get holding() { return this._cut !== null; }

  /** True while a stroke is in progress (used by the exit guard). */
  get drawing() { return this.activeId !== null; }

  destroy() {
    this._here();
    this._memory.papers.delete(this.el);
    this._waitingTouch = null;
    this._cut = null;
    this._unproven.clear();
    this.el.removeEventListener("pointerdown", this._down);
    this.el.removeEventListener("pointermove", this._move);
    this.el.removeEventListener("pointerup", this._up);
    this.el.removeEventListener("pointercancel", this._cancel);
    this.el.removeEventListener("lostpointercapture", this._lost);
    this.el.removeEventListener("pointerleave", this._leave);
    this.el.removeEventListener("contextmenu", this._ctx);
    this._document?.removeEventListener?.("visibilitychange", this._visibility);
    this._window?.removeEventListener?.("blur", this._interrupt);
    this._window?.removeEventListener?.("resize", this._moved);
    this.activeId = null;
    this.activeType = null;
    this.points = [];
  }
}

export default PenInput;
