// Grown-ups > Crayon Check: the note-taker behind the test pad (js/parent/crayon-check.js).
//
// Pure: no screen, no storage, no clock of its own (tests/crayon-check.test.js runs it in
// Node). The pad feeds it two things and it keeps counts, ranges and a short log:
//   raw(...)      every pointer event exactly as the browser sent it, coalesced samples too
//   stroke...()   what the game's own pen engine (js/engine/pen.js) decided to do with it
// receipt() turns that into the text a grown-up copies into a chat: a few plain lines
// first, then the same facts as JSON for whoever builds on them.
import { PEN_MEMORY_MS, normalizeTilt } from "../engine/pen.js";

export const RECEIPT_NAME = "Rayna's Valley Crayon Check";
export const RECEIPT_VERSION = 1;

const TYPES = ["pen", "touch", "mouse"];
const typeOf = value => (TYPES.includes(value) ? value : "other");
const num = value => (typeof value === "number" && Number.isFinite(value) ? value : null);
const round = (value, digits = 2) => { const k = 10 ** digits; return Math.round(value * k) / k; };
const DEG = 180 / Math.PI;

const QUICK_TAPS = 5;            // "five quick dots"
const QUICK_WINDOW_MS = 4000;
const TILT_SPAN_DEG = 15;        // how far the lean must swing before we call tilt "seen"
const MAX_LOG = 160, MAX_STROKES = 40, MAX_GAPS = 400, MAX_VALUES = 24;

const range = () => ({ min: Infinity, max: -Infinity, n: 0, sum: 0 });
function note(r, value) {
  if (value === null) return;
  r.n++; r.sum += value;
  if (value < r.min) r.min = value;
  if (value > r.max) r.max = value;
}
const spanOf = r => (r.n ? r.max - r.min : 0);
const shown = (r, digits = 2, scale = 1) => (r.n
  ? { min: round(r.min * scale, digits), max: round(r.max * scale, digits), mean: round((r.sum / r.n) * scale, digits) }
  : null);

function typeStats() {
  return {
    downs: 0, ups: 0, cancels: 0, moveEvents: 0, samples: 0, hoverMoves: 0, ids: new Set(), notPrimary: 0,
    pressure: range(), pressureValues: new Set(),
    tiltX: range(), tiltY: range(), altitudeAngle: range(), azimuthAngle: range(),
    // Which of the two ways of describing the lean the browser itself filled in.
    reported: { tilt: 0, altitudeAzimuth: 0 },
    twist: range(), contactWidth: range(), contactHeight: range(),
    coalesced: { events: 0, samples: 0, max: 0, unavailable: 0 }, predictedMax: 0, gaps: [],
  };
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b), mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * @param {object} options
 * @param {() => number} options.now  a millisecond clock (performance.now on the pad)
 */
export function createCrayonRecorder({ now = () => Date.now() } = {}) {
  let startedAt = now();
  let stats, counters, log, strokes, down, live, lastPenContact, last, penStarts, strokeCount;

  function reset() {
    startedAt = now();
    stats = { pen: typeStats(), touch: typeStats(), mouse: typeStats(), other: typeStats() };
    counters = {
      penDownOverTouch: 0,        // palm first: a pen landed while a touch was already down
      touchDownNearPen: 0,        // palm after: a touch landed while the pen was down or inside its window
      touchStrokesDiscarded: 0,   // engine: a touch stroke thrown away because the pen took over
      fingerHandoffs: 0,          // engine (Draw Along): a resting touch thrown away for the finger that moved
      touchWeighed: 0,            // engine: after the pen window, a touch that must move like a finger before it inks
      touchRefusedPenWindow: 0,   // engine: a touch refused inside PEN_MEMORY_MS of pen contact
      touchRefusedPencilOnly: 0,  // engine: a touch refused because only the Pencil may draw
      refusedBusy: 0,             // engine: another pointer already owned the stroke
      secondFingerWaiting: 0,     // engine (Draw Along): a second finger held back until it moves
      leaveWhileCaptured: 0, leaveWithoutCapture: 0, lostCapture: 0,
      strokesSurvivedOutside: 0, strokesEndedOutside: 0,
      touchStrokesKept: 0,        // a finger drew, or a palm the guard did not catch
    };
    log = []; strokes = []; down = new Map(); live = null; lastPenContact = null; last = null; penStarts = []; strokeCount = 0;
  }
  reset();

  const clock = () => Math.round(now() - startedAt);
  function say(text) {
    log.push({ ms: clock(), text });
    if (log.length > MAX_LOG) log.splice(0, log.length - MAX_LOG);
  }
  const tag = e => `${typeOf(e.pointerType)}#${e.pointerId}`;

  function sample(st, e, { contact, rect, key }) {
    st.samples++;
    const lean = normalizeTilt(e);
    if (num(e.tiltX) !== null && num(e.tiltY) !== null) st.reported.tilt++;
    if (num(e.altitudeAngle) !== null && num(e.azimuthAngle) !== null) st.reported.altitudeAzimuth++;
    note(st.tiltX, lean.tiltX); note(st.tiltY, lean.tiltY);
    note(st.altitudeAngle, lean.altitudeAngle); note(st.azimuthAngle, lean.azimuthAngle);
    note(st.twist, num(e.twist));
    if (contact) {
      const pressure = num(e.pressure);
      note(st.pressure, pressure);
      if (pressure !== null && st.pressureValues.size < MAX_VALUES) st.pressureValues.add(round(pressure, 3));
      note(st.contactWidth, num(e.width)); note(st.contactHeight, num(e.height));
      const stamp = num(e.timeStamp), held = down.get(key);
      if (held && stamp !== null) {
        if (held.stamp !== null && stamp > held.stamp && st.gaps.length < MAX_GAPS) st.gaps.push(stamp - held.stamp);
        held.stamp = stamp;
      }
      if (rect && live && live.id === e.pointerId) {
        const x = num(e.clientX), y = num(e.clientY);
        const outside = x !== null && y !== null && (x < rect.left || y < rect.top || x > rect.left + rect.width || y > rect.top + rect.height);
        if (outside) live.outside = true; else if (live.outside) live.cameBack = true;
      }
    }
    last = { type: typeOf(e.pointerType), id: e.pointerId, contact, pressure: num(e.pressure), ...lean,
      leanReported: num(e.tiltX) !== null || num(e.altitudeAngle) !== null, primary: e.isPrimary !== false };
  }

  /**
   * One browser pointer event, untouched.
   * info: { samples: PointerEvent[] | null (getCoalescedEvents; null when the browser has none),
   *         predicted: number | null, rect: the pad's box, captured: boolean, duringStroke: boolean }
   */
  function raw(kind, e, info = {}) {
    if (!e) return;
    const type = typeOf(e.pointerType), st = stats[type], key = e.pointerId;
    if (kind === "pointerdown") {
      st.downs++; st.ids.add(key);
      if (e.isPrimary === false) st.notPrimary++;
      const others = [...down.values()];
      if (type === "pen" && others.some(p => p.type === "touch")) counters.penDownOverTouch++;
      const sincePen = lastPenContact === null ? Infinity : clock() - lastPenContact;
      if (type === "touch" && (others.some(p => p.type === "pen") || sincePen < PEN_MEMORY_MS)) counters.touchDownNearPen++;
      down.set(key, { type, stamp: num(e.timeStamp) });
      if (type === "pen") lastPenContact = clock();
      sample(st, e, { contact: true, rect: info.rect, key });
      say(`down ${tag(e)}${e.isPrimary === false ? " (not primary)" : ""}${others.length ? `, ${others.length} other pointer${others.length > 1 ? "s" : ""} down` : ""}`);
      return;
    }
    if (kind === "pointermove") {
      const contact = down.has(key);
      if (!contact) {
        // In the air: only a pen that can hover reports this (a Crayon should not).
        if (type === "pen") { st.hoverMoves++; sample(st, e, { contact: false, key }); }
        return;
      }
      st.moveEvents++;
      if (type === "pen") lastPenContact = clock();
      const list = Array.isArray(info.samples) && info.samples.length ? info.samples : null;
      if (info.samples === null || info.samples === undefined) st.coalesced.unavailable++;
      else {
        const n = list ? list.length : 1;
        st.coalesced.events++; st.coalesced.samples += n;
        if (n > st.coalesced.max) st.coalesced.max = n;
      }
      if (num(info.predicted) !== null && info.predicted > st.predictedMax) st.predictedMax = info.predicted;
      for (const ev of list || [e]) sample(st, ev, { contact: true, rect: info.rect, key });
      if (last) last.coalesced = info.samples === null || info.samples === undefined ? null : (list ? list.length : 1);
      return;
    }
    if (kind === "pointerup" || kind === "pointercancel") {
      if (kind === "pointerup") st.ups++; else st.cancels++;
      if (type === "pen" && down.has(key)) lastPenContact = clock();
      down.delete(key);
      say(kind === "pointerup" ? `up ${tag(e)}` : `CANCEL ${tag(e)} (the system took this pointer away)`);
      return;
    }
    if (kind === "pointerleave") {
      // A contact the pad does not hold has gone for good: its lift will never be reported here.
      if (!info.captured) down.delete(key);
      if (!info.duringStroke) return;
      if (info.captured) { counters.leaveWhileCaptured++; if (live) live.leaves = (live.leaves || 0) + 1; }
      else counters.leaveWithoutCapture++;
      say(`leave ${tag(e)} mid-stroke, ${info.captured ? "capture held: stroke continues" : "no capture: stroke ends"}`);
      return;
    }
    if (kind === "lostpointercapture") {
      if (!info.duringStroke) return;
      counters.lostCapture++;
      say(`lost capture ${tag(e)} mid-stroke`);
    }
  }

  /** The engine began a stroke for this pointer. */
  function strokeStart({ type, id }) {
    type = typeOf(type);
    live = { n: ++strokeCount, type, id, at: clock(), outside: false, cameBack: false, leaves: 0 };
    if (type === "pen") { penStarts.push(live.at); if (penStarts.length > 60) penStarts.shift(); }
    say(`draws: ${type}#${id}`);
  }

  /** The engine ended the stroke in progress. by: the pointer type that took the paper, when one did. */
  function strokeEnd({ points = 0, cancelled = false, discarded = false, by = "" } = {}) {
    if (!live) return;
    const byPen = typeOf(by) === "pen";
    const outcome = discarded ? "discarded" : cancelled ? "cancelled" : "kept";
    const record = { n: live.n, type: live.type, id: live.id, points, ms: clock() - live.at, outcome,
      wentOutside: live.outside, cameBack: live.cameBack, leavesWhileCaptured: live.leaves };
    strokes.push(record);
    if (strokes.length > MAX_STROKES) strokes.shift();
    if (discarded && live.type === "touch") { if (byPen) counters.touchStrokesDiscarded++; else counters.fingerHandoffs++; }
    if (live.outside && outcome !== "discarded") {
      if (outcome === "kept" && live.cameBack) counters.strokesSurvivedOutside++; else counters.strokesEndedOutside++;
    }
    if (outcome === "kept" && live.type === "touch") counters.touchStrokesKept++;
    say(discarded ? `thrown away: ${live.type}#${live.id} (${points} points). ${byPen ? "The pen took the paper" : "The finger that moved took over (Draw along)"}`
      : cancelled ? `ended by the system: ${live.type}#${live.id}, ink kept (${points} points)`
      : `kept: ${live.type}#${live.id} (${points} points, ${record.ms} ms)`);
    live = null;
  }

  /** The engine did not let this pointerdown draw. reason: pencil-only | pen-window | weighing | busy | waiting | unreadable */
  function refused({ type, id, reason, sincePen = null }) {
    type = typeOf(type);
    if (reason === "waiting") counters.secondFingerWaiting++;
    else if (reason === "busy") counters.refusedBusy++;
    else if (type === "touch" && reason === "pencil-only") counters.touchRefusedPencilOnly++;
    else if (type === "touch" && reason === "pen-window") counters.touchRefusedPenWindow++;
    else if (type === "touch" && reason === "weighing") counters.touchWeighed++;
    say(`ignored: ${type}#${id} (${reason === "pencil-only" ? "Pencil only is on"
      : reason === "pen-window" ? `palm guard, ${sincePen === null ? "just" : Math.round(sincePen) + " ms"} after the pen`
      : reason === "waiting" ? "second finger waits until it moves"
      : reason === "weighing" ? "the pen was in use: waits to see if it is a finger drawing or a hand resting"
      : reason === "busy" ? "another pointer is drawing" : "no usable position"})`);
  }

  function quickTaps() {
    let best = 0;
    for (let i = 0; i < penStarts.length; i++) {
      let j = i;
      while (j + 1 < penStarts.length && penStarts[j + 1] - penStarts[i] <= QUICK_WINDOW_MS) j++;
      if (j - i + 1 > best) best = j - i + 1;
    }
    return best;
  }

  const tiltSpanDeg = st => Math.max(spanOf(st.tiltX), spanOf(st.tiltY), spanOf(st.altitudeAngle) * DEG);
  const rateHz = st => { const gap = median(st.gaps); return gap ? Math.round(1000 / gap) : null; };
  const kept = type => strokes.filter(s => s.type === type && s.outcome === "kept").length;

  /** The seven things to try, each ticked once the pad has seen it happen. */
  function checks({ allowFinger = true } = {}) {
    const pen = stats.pen, taps = quickTaps();
    return [
      { id: "pen", label: "Scribble with the Crayon", done: pen.downs > 0,
        detail: pen.downs ? "Safari calls it a pen" : stats.touch.downs ? "only touch seen so far" : "" },
      { id: "tilt", label: "Lean it over like shading", done: tiltSpanDeg(pen) >= TILT_SPAN_DEG,
        detail: pen.samples ? `lean swung ${Math.round(tiltSpanDeg(pen))}°` : "" },
      { id: "palmFirst", label: "Rest your hand first, then write", done: counters.penDownOverTouch > 0,
        detail: counters.penDownOverTouch ? `pen took over ${counters.touchStrokesDiscarded} palm mark${counters.touchStrokesDiscarded === 1 ? "" : "s"}` : "" },
      { id: "palmAfter", label: "Write, then let your hand land", done: counters.touchDownNearPen > 0,
        detail: counters.touchDownNearPen ? `${counters.touchRefusedPenWindow + counters.touchRefusedPencilOnly + counters.refusedBusy} hand touch${counters.touchRefusedPenWindow + counters.touchRefusedPencilOnly + counters.refusedBusy === 1 ? "" : "es"} ignored` : "" },
      { id: "taps", label: `${QUICK_TAPS} quick dots`, done: taps >= QUICK_TAPS, detail: taps > 1 ? `${taps} in a row` : "" },
      { id: "edge", label: "Draw off the pad’s edge and back", done: counters.strokesSurvivedOutside > 0,
        detail: counters.strokesSurvivedOutside ? "the line stayed whole" : counters.strokesEndedOutside ? "that line ended outside: come back onto the pad" : "" },
      { id: "finger", label: "Wait 2 seconds, then draw with a finger",
        done: allowFinger ? counters.touchStrokesKept > 0 : counters.touchRefusedPencilOnly > 0,
        detail: allowFinger ? (counters.touchStrokesKept ? "the finger drew" : "") : (counters.touchRefusedPencilOnly ? "ignored, as Pencil only should" : "") },
    ];
  }

  function describe(name) {
    const st = stats[name];
    return {
      downs: st.downs, ups: st.ups, cancels: st.cancels, moveEvents: st.moveEvents, samples: st.samples,
      hoverMoves: st.hoverMoves, pointerIds: st.ids.size, notPrimaryDowns: st.notPrimary,
      pressure: shown(st.pressure, 3), pressureDistinct: [...st.pressureValues].sort((a, b) => a - b),
      tiltXDeg: shown(st.tiltX, 1), tiltYDeg: shown(st.tiltY, 1),
      altitudeDeg: shown(st.altitudeAngle, 1, DEG), azimuthDeg: shown(st.azimuthAngle, 1, DEG),
      leanReported: { tiltSamples: st.reported.tilt, altitudeAzimuthSamples: st.reported.altitudeAzimuth, ofSamples: st.samples },
      twistDeg: shown(st.twist, 1), contactWidthPx: shown(st.contactWidth, 1), contactHeightPx: shown(st.contactHeight, 1),
      coalesced: { moveEventsWithList: st.coalesced.events, samples: st.coalesced.samples, maxPerMove: st.coalesced.max,
        meanPerMove: st.coalesced.events ? round(st.coalesced.samples / st.coalesced.events, 2) : null, moveEventsWithoutList: st.coalesced.unavailable },
      predictedMax: st.predictedMax, sampleRateHz: rateHz(st),
      strokesKept: kept(name),
    };
  }

  /** What the pad paints: the last sample, the ticks and the newest log lines. */
  function snapshot(mode = {}) {
    const pen = stats.pen;
    return {
      last, checks: checks(mode), counters: { ...counters },
      pen: { downs: pen.downs, samples: pen.samples, pressure: shown(pen.pressure, 3), pressureDistinct: pen.pressureValues.size,
        coalescedMax: pen.coalesced.max, coalescedUnavailable: pen.coalesced.unavailable > 0 && pen.coalesced.events === 0, rateHz: rateHz(pen), hoverMoves: pen.hoverMoves },
      touch: { downs: stats.touch.downs, cancels: stats.touch.cancels },
      log: log.slice(-12), events: log.length,
    };
  }

  function summaryLines(mode = {}, env = {}) {
    const pen = stats.pen, touch = stats.touch, lines = [];
    const pressures = [...pen.pressureValues].sort((a, b) => a - b);
    if (!pen.downs) lines.push(touch.downs ? "Pen: NOT seen. Everything arrived as touch (if that was the Crayon, Safari reports it as a finger)." : "Pen: not seen yet (nothing drawn).");
    else {
      lines.push(`Pen: seen as pointerType "pen". ${pen.downs} contact${pen.downs === 1 ? "" : "s"}, ${kept("pen")} stroke${kept("pen") === 1 ? "" : "s"} kept, ${pen.samples} samples.`);
      lines.push(pen.pressure.n === 0 ? "Pressure: none reported."
        : pressures.length === 1 ? `Pressure: flat ${pressures[0]} on every sample (no pressure sensing).`
        : `Pressure: varies, ${round(pen.pressure.min, 3)} to ${round(pen.pressure.max, 3)} (${pressures.length}${pressures.length >= MAX_VALUES ? "+" : ""} different values).`);
      const span = Math.round(tiltSpanDeg(pen));
      lines.push(`Tilt: ${span >= TILT_SPAN_DEG ? "changes" : span > 0 ? "barely changes" : "did not change"} (swing ${span}°). tiltX ${round(pen.tiltX.min, 0)}..${round(pen.tiltX.max, 0)}°, tiltY ${round(pen.tiltY.min, 0)}..${round(pen.tiltY.max, 0)}°, altitude ${round(pen.altitudeAngle.min * DEG, 0)}..${round(pen.altitudeAngle.max * DEG, 0)}°. `
        + `Browser filled in tiltX/Y on ${pen.reported.tilt} and altitude/azimuth on ${pen.reported.altitudeAzimuth} of ${pen.samples} samples.`);
      lines.push(pen.coalesced.events ? `Coalesced samples: up to ${pen.coalesced.max} per move (mean ${round(pen.coalesced.samples / pen.coalesced.events, 2)}), about ${rateHz(pen) ?? "?"} samples a second.`
        : pen.moveEvents ? `Coalesced samples: not available here${env.secure === false ? " (this page is not https, where Safari offers them)" : ""}. About ${rateHz(pen) ?? "?"} samples a second from plain moves.`
        : "Coalesced samples: no pen movement recorded.");
      lines.push(pen.hoverMoves ? `Hover: ${pen.hoverMoves} in-the-air moves seen.` : "Hover: none seen.");
    }
    lines.push(`Palm first, then pen: ${counters.penDownOverTouch} time${counters.penDownOverTouch === 1 ? "" : "s"}; the pen took over and ${counters.touchStrokesDiscarded} palm mark${counters.touchStrokesDiscarded === 1 ? " was" : "s were"} thrown away.`);
    lines.push(`Palm during or just after the pen: ${counters.touchDownNearPen} touch${counters.touchDownNearPen === 1 ? "" : "es"} landed; ignored ${counters.touchRefusedPenWindow} by the ${PEN_MEMORY_MS / 1000} s palm guard, ${counters.refusedBusy} because the pen was drawing, ${counters.touchRefusedPencilOnly} by Pencil only.`);
    if (counters.touchWeighed) lines.push(`Later touches that had to move like a finger before they drew: ${counters.touchWeighed}.`);
    // Safari gives twice the finger's radius here. What her own fingertip reads is the one number only this iPad knows.
    if (touch.contactWidth.n) lines.push(`Touch width: ${round(touch.contactWidth.min, 0)} to ${round(touch.contactWidth.max, 0)} px. The game takes 60 px and more for a hand until it has seen three of her own taps.`);
    lines.push(`System cancels: ${touch.cancels} touch, ${pen.cancels} pen. Leaves mid-stroke: ${counters.leaveWhileCaptured} with capture held (stroke continued), ${counters.leaveWithoutCapture} without (stroke ended). Lost capture mid-stroke: ${counters.lostCapture}.`);
    lines.push(`Off the edge: ${counters.strokesSurvivedOutside} stroke${counters.strokesSurvivedOutside === 1 ? "" : "s"} left the pad and came back whole, ${counters.strokesEndedOutside} ended outside.`);
    lines.push(`Touch that drew: ${counters.touchStrokesKept} stroke${counters.touchStrokesKept === 1 ? "" : "s"} (a finger on purpose, or a palm the guard did not catch)${mode.allowFinger === false ? `; ${counters.touchRefusedPencilOnly} ignored by Pencil only` : ""}. `
      + `Resting-finger handoffs with no pen (Draw along): ${counters.fingerHandoffs}; second fingers held back: ${counters.secondFingerWaiting}.`);
    const done = checks(mode).filter(item => item.done).length;
    lines.push(`Tried ${done} of 7 steps.`);
    return lines;
  }

  /** The copied text: plain lines, then everything as JSON. */
  function receipt({ env = {}, mode = {}, when = "" } = {}) {
    const data = {
      receipt: RECEIPT_NAME, version: RECEIPT_VERSION, when, seconds: round(clock() / 1000, 1),
      mode: { whatCanDraw: mode.allowFinger === false ? "pencil-only" : "finger-or-pencil", secondFinger: mode.restingTouch ? "draw-along-handoff" : "ignored" },
      device: env,
      steps: Object.fromEntries(checks(mode).map(item => [item.id, item.done])),
      pen: describe("pen"), touch: describe("touch"),
      ...(stats.mouse.downs ? { mouse: describe("mouse") } : {}),
      ...(stats.other.downs ? { other: describe("other") } : {}),
      engine: { penMemoryMs: PEN_MEMORY_MS, ...counters },
      strokes: strokes.slice(-MAX_STROKES).map(s => [s.n, s.type, s.outcome, s.points, s.ms, s.wentOutside ? (s.cameBack ? "out+back" : "out") : "in", s.leavesWhileCaptured]),
      strokeColumns: ["n", "type", "outcome", "points", "ms", "edge", "leavesWhileCaptured"],
      log: log.slice(-80).map(line => `${line.ms} ${line.text}`),
    };
    const head = [`${RECEIPT_NAME} · receipt v${RECEIPT_VERSION}`, [when, env.build ? "build " + env.build : "", data.mode.whatCanDraw, "second finger " + data.mode.secondFinger].filter(Boolean).join(" · ")];
    const text = [...head, "", ...summaryLines(mode, env), "", "JSON for the builder:", JSON.stringify(data)].join("\n");
    return { text, data, lines: summaryLines(mode, env) };
  }

  return { raw, strokeStart, strokeEnd, refused, snapshot, checks, receipt, reset, get drawing() { return !!live; } };
}

export default createCrayonRecorder;
