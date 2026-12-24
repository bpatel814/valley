// Grown-ups > Crayon Check: a two-minute test pad for a new pen on this iPad.
//
// Rayna's first real pen is an orange Logitech Crayon (her dad, Dec 15: "I'm going to
// buy that pen also"). What Safari on her iPad really reports for it was untested: is it
// a `pen` or a `touch`, is the pressure flat, does tilt arrive, what does a resting palm
// send. This pad answers that on the device itself.
//
// It draws with the game's own pen engine (js/engine/pen.js PenInput), so what a grown-up
// sees here is what her drawing screens would do, and it reads the browser's raw pointer
// events beside it. Nothing is saved and no setting of hers changes; the switches on the
// pad are the pad's own. It lives behind the grown-up sum, like the rest of this page.
import { PenInput, shouldAccept } from "../engine/pen.js";
import { createCrayonRecorder } from "./crayon-telemetry.js";

const INK = { pen: "#f0841f", touch: "#3f8fd6", mouse: "#8a6fd8", other: "#6b5d55" };
const DEG = 180 / Math.PI;
const typeOf = value => (value === "pen" || value === "touch" || value === "mouse" ? value : "other");

function el(doc, tag, cls, text) {
  const node = doc.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

/** What this browser is and offers: the top of the receipt. Reads only, sends nothing. */
export function deviceFacts(win = globalThis) {
  const nav = win.navigator || {}, scr = win.screen || {};
  const pointer = win.PointerEvent?.prototype, has = name => !!pointer && name in pointer;
  let homeScreenApp = nav.standalone === true;
  try { homeScreenApp = homeScreenApp || !!win.matchMedia?.("(display-mode: standalone)").matches; } catch { /* not asked */ }
  return {
    userAgent: String(nav.userAgent || ""), platform: String(nav.platform || ""), maxTouchPoints: Number(nav.maxTouchPoints) || 0,
    devicePixelRatio: Number(win.devicePixelRatio) || 1, screen: [scr.width || 0, scr.height || 0], viewport: [win.innerWidth || 0, win.innerHeight || 0],
    homeScreenApp, secure: win.isSecureContext === true, protocol: String(win.location?.protocol || ""),
    offers: {
      pointerEvents: !!win.PointerEvent, coalescedEvents: has("getCoalescedEvents"), predictedEvents: has("getPredictedEvents"),
      altitudeAngle: has("altitudeAngle"), azimuthAngle: has("azimuthAngle"), tiltX: has("tiltX"),
      pointerCapture: !!win.Element?.prototype && "hasPointerCapture" in win.Element.prototype, clipboard: typeof nav.clipboard?.writeText === "function",
    },
  };
}

/** The game build this device is running, asked of its service worker ("" when there is none). */
function askBuild(win) {
  const sw = win.navigator?.serviceWorker;
  if (!sw?.controller) return Promise.resolve("");
  return new Promise(resolve => {
    const done = value => { sw.removeEventListener("message", heard); win.clearTimeout(timer); resolve(value); };
    const heard = event => { if (event.data?.type === "RV_VERSION" && event.data.version) done(String(event.data.version)); };
    const timer = win.setTimeout(() => done(""), 2500);
    sw.addEventListener("message", heard);
    try { sw.controller.postMessage({ type: "RV_VERSION" }); } catch { done(""); }
  });
}

/**
 * Open the test pad over the whole screen. Returns { close }.
 * allowFinger starts as her own "What can draw" setting; changing it here stays here.
 */
export function openCrayonPad({ doc = document, allowFinger = true, onClose = () => {} } = {}) {
  const win = doc.defaultView || globalThis;
  const mode = { allowFinger: allowFinger !== false, restingTouch: true };
  const recorder = createCrayonRecorder({ now: () => win.performance.now() });
  let build = "";
  void askBuild(win).then(value => { build = value; });

  const root = el(doc, "div", "rv-crayon");
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Crayon Check test pad");

  // ---------------------------------------------------------------- the pad
  const stage = el(doc, "div", "rv-crayon-stage");
  const canvas = el(doc, "canvas", "rv-crayon-pad");
  canvas.setAttribute("aria-label", "Test pad. Draw here with the Crayon, a finger or a mouse.");
  const hint = el(doc, "p", "rv-crayon-hint", "Draw here");
  const badge = el(doc, "div", "rv-crayon-badge", "waiting");
  badge.dataset.type = "none";
  const dial = el(doc, "canvas", "rv-crayon-dial");
  dial.width = dial.height = 168;
  dial.setAttribute("aria-hidden", "true");
  stage.append(canvas, hint, badge, dial);

  // ---------------------------------------------------------------- the side panel
  const panel = el(doc, "div", "rv-crayon-panel");
  const head = el(doc, "div", "rv-crayon-head");
  const done = el(doc, "button", "rv-btn rv-btn-soft rv-crayon-done", "Done");
  done.type = "button";
  head.append(el(doc, "h2", "rv-h2", "Crayon Check"), done);

  const steps = el(doc, "ol", "rv-crayon-steps");
  steps.setAttribute("aria-label", "Things to try");
  const stepNodes = new Map();
  for (const item of recorder.checks(mode)) {
    const li = el(doc, "li", "rv-crayon-step");
    const label = el(doc, "span", "rv-crayon-step-label", item.label);
    const detail = el(doc, "span", "rv-crayon-step-detail");
    li.append(label, detail);
    steps.append(li);
    stepNodes.set(item.id, { li, label, detail });
  }

  const readout = el(doc, "dl", "rv-crayon-readout");
  const cells = {};
  for (const [key, label] of [["pointer", "Pointer"], ["pressure", "Pressure"], ["tilt", "Tilt X / Y"], ["sphere", "Altitude / azimuth"],
    ["samples", "Samples per move"], ["hand", "Hand on the glass"], ["hover", "Hover"]]) {
    const value = el(doc, "dd", "", "-");
    readout.append(el(doc, "dt", "", label), value);
    cells[key] = value;
  }

  function segmented(labelText, options, current, pick) {
    const wrap = el(doc, "div", "rv-crayon-mode");
    wrap.append(el(doc, "span", "rv-crayon-mode-label", labelText));
    const row = el(doc, "div", "rv-seg");
    const paint = value => { for (const b of row.children) b.setAttribute("aria-pressed", String(b.dataset.value === String(value))); };
    for (const [value, text] of options) {
      const b = el(doc, "button", "rv-seg-btn", text);
      b.type = "button";
      b.dataset.value = String(value);
      b.addEventListener("click", () => { paint(value); pick(value); });
      row.append(b);
    }
    paint(current);
    wrap.append(row);
    return wrap;
  }

  const copy = el(doc, "button", "rv-btn rv-btn-go", "Copy receipt");
  copy.type = "button";
  const clear = el(doc, "button", "rv-btn rv-btn-soft", "Clear");
  clear.type = "button";
  const actions = el(doc, "div", "rv-btn-row");
  actions.append(copy, clear);
  const status = el(doc, "p", "rv-note");
  status.setAttribute("role", "status");
  status.textContent = "Work down the list, then tap Copy receipt and paste it into the chat. Nothing here is saved.";
  const area = el(doc, "textarea", "rv-crayon-receipt");
  area.readOnly = true;
  area.hidden = true;
  area.rows = 6;
  area.spellcheck = false;
  area.setAttribute("aria-label", "The receipt as text");
  const logBox = el(doc, "pre", "rv-crayon-log");
  logBox.setAttribute("aria-label", "What just happened");

  // ---------------------------------------------------------------- painting
  let strokes = [], ghosts = [], liveStroke = null, rect = null, scale = 1, frame = 0, closed = false;

  function styleFor(ctx, stroke) {
    ctx.setLineDash(stroke.state === "discarded" ? [3 * scale, 9 * scale] : []);
    ctx.globalAlpha = stroke.state === "discarded" ? 0.5 : stroke.state === "cancelled" ? 0.6 : 1;
    ctx.strokeStyle = ctx.fillStyle = stroke.state === "discarded" ? "#e0527c" : INK[stroke.type];
    ctx.lineCap = ctx.lineJoin = "round";
  }
  function paintStroke(ctx, stroke, from = 0) {
    const pts = stroke.pts;
    styleFor(ctx, stroke);
    if (pts.length === 1 || from === 0) {
      const first = pts[0];
      ctx.beginPath();
      ctx.arc(first.x * scale, first.y * scale, 2.6 * (first.width || 1) * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = Math.max(1, from); i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      ctx.lineWidth = (stroke.state === "discarded" ? 3 : 5.2 * ((a.width || 1) + (b.width || 1)) / 2) * scale;
      ctx.beginPath();
      ctx.moveTo(a.x * scale, a.y * scale);
      ctx.lineTo(b.x * scale, b.y * scale);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
  }
  function paintGhost(ctx, ghost) {
    // A touch the engine refused: a hollow grey ring where the hand landed.
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = "#8d827b";
    ctx.lineWidth = 2.5 * scale;
    ctx.beginPath();
    ctx.arc(ghost.x * scale, ghost.y * scale, 15 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function repaint() {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const ghost of ghosts) paintGhost(ctx, ghost);
    for (const stroke of strokes) paintStroke(ctx, stroke);
  }
  function resize() {
    if (closed) return;
    rect = canvas.getBoundingClientRect();
    scale = Math.min(2, win.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(rect.width * scale)), h = Math.max(1, Math.round(rect.height * scale));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    repaint();
  }

  function paintDial(last) {
    const ctx = dial.getContext("2d");
    if (!ctx) return;
    const s = dial.width, c = s / 2, r = s * 0.4;
    ctx.clearRect(0, 0, s, s);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#4a3b34";
    ctx.fillStyle = "rgba(255, 253, 248, .9)";
    ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (!last || last.type !== "pen") return;
    // Seen from above: the needle points where the pen leans and grows as it lies down.
    const reach = r * Math.cos(last.altitudeAngle);
    const x = c + reach * Math.cos(last.azimuthAngle), y = c + reach * Math.sin(last.azimuthAngle);
    ctx.strokeStyle = ctx.fillStyle = INK.pen;
    ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(x, y); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
  }

  const deg = radians => Math.round(radians * DEG) + "°";
  function render() {
    frame = 0;
    if (closed) return;
    const view = recorder.snapshot(mode), last = view.last;
    badge.dataset.type = last ? last.type : "none";
    badge.textContent = last ? last.type : "waiting";
    hint.hidden = strokes.length > 0 || ghosts.length > 0;
    paintDial(last);
    if (last) {
      cells.pointer.textContent = `${last.type} #${last.id}${last.primary ? "" : " (not primary)"}${last.contact ? "" : " in the air"}`;
      cells.tilt.textContent = `${Math.round(last.tiltX)}° / ${Math.round(last.tiltY)}°`;
      cells.sphere.textContent = `${deg(last.altitudeAngle)} / ${deg(last.azimuthAngle)}${last.leanReported ? "" : " (none reported)"}`;
    }
    const pen = view.pen;
    cells.pressure.textContent = (last && last.pressure !== null ? last.pressure.toFixed(3) : "-")
      + (pen.pressure ? (pen.pressureDistinct === 1 ? " · pen: flat so far" : ` · pen: ${pen.pressure.min} to ${pen.pressure.max}`) : "");
    cells.samples.textContent = pen.coalescedUnavailable ? (win.isSecureContext === false ? "not offered on http" : "not offered here")
      : pen.coalescedMax ? `up to ${pen.coalescedMax}${pen.rateHz ? ` · about ${pen.rateHz} a second` : ""}` : (pen.rateHz ? `about ${pen.rateHz} a second` : "-");
    const c = view.counters;
    cells.hand.textContent = `${c.touchRefusedPenWindow + c.touchRefusedPencilOnly + c.refusedBusy} ignored · ${c.touchStrokesDiscarded + c.fingerHandoffs} thrown away · ${view.touch.cancels} cancelled by iPadOS · ${c.touchStrokesKept} drew`;
    cells.hover.textContent = pen.hoverMoves ? `${pen.hoverMoves} moves in the air` : pen.downs ? "none (a Crayon has none)" : "-";
    for (const item of view.checks) {
      const node = stepNodes.get(item.id);
      if (!node) continue;
      node.li.dataset.done = String(item.done);
      node.label.textContent = item.label;
      node.detail.textContent = item.detail ? " " + item.detail : "";
    }
    logBox.textContent = view.log.length ? view.log.map(line => `${(line.ms / 1000).toFixed(2)}  ${line.text}`).join("\n") : "Events will list here.";
  }
  const schedule = () => { if (!frame && !closed) frame = win.requestAnimationFrame(render); };

  // ---------------------------------------------------------------- raw events, then the engine
  const held = id => { try { return canvas.hasPointerCapture?.(id) === true; } catch { return false; } };
  let pen = null;
  function onRaw(e) {
    const info = { rect };
    if (e.type === "pointerdown") { rect = canvas.getBoundingClientRect(); info.rect = rect; }
    else if (e.type === "pointermove") {
      info.samples = null;
      if (typeof e.getCoalescedEvents === "function") { try { info.samples = e.getCoalescedEvents(); } catch { info.samples = null; } }
      if (typeof e.getPredictedEvents === "function") { try { info.predicted = e.getPredictedEvents().length; } catch { /* not offered */ } }
    } else if (e.type === "pointerleave" || e.type === "lostpointercapture") {
      info.duringStroke = !!pen && pen.activeId === e.pointerId;
      info.captured = held(e.pointerId);
    }
    recorder.raw(e.type, e, info);
    schedule();
  }
  const RAW = ["pointerdown", "pointermove", "pointerup", "pointercancel", "pointerleave", "lostpointercapture"];
  // Registered before the engine's own listeners, so each event is noted as it arrived.
  for (const name of RAW) canvas.addEventListener(name, onRaw);

  pen = new PenInput(canvas, {
    allowFinger: mode.allowFinger, restingTouch: mode.restingTouch,
    onStrokeStart: (pt, e) => {
      liveStroke = { type: typeOf(e.pointerType), pts: [pt], state: "live" };
      strokes.push(liveStroke);
      if (strokes.length > 400) strokes.shift();
      recorder.strokeStart({ type: e.pointerType, id: e.pointerId });
      const ctx = canvas.getContext("2d");
      if (ctx) paintStroke(ctx, liveStroke);
      schedule();
    },
    onStrokeMove: pt => {
      if (!liveStroke) return;
      liveStroke.pts.push(pt);
      const ctx = canvas.getContext("2d");
      if (ctx) paintStroke(ctx, liveStroke, liveStroke.pts.length - 1);
    },
    onStrokeEnd: (points, info) => {
      if (!liveStroke) return;
      liveStroke.state = info.discarded ? "discarded" : info.cancelled ? "cancelled" : "kept";
      // A thrown-away stroke was taken by the contact that ended it: the pen, or (Draw along) the finger that moved.
      recorder.strokeEnd({ points: points.length, cancelled: !!info.cancelled, discarded: !!info.discarded, by: info.discarded ? info.event?.pointerType : "" });
      const redraw = liveStroke.state !== "kept";
      liveStroke = null;
      if (redraw) repaint();
      schedule();
    },
  });

  // Registered after the engine's listeners: by now it has taken this contact or refused it.
  function afterDown(e) {
    if (pen.activeId === e.pointerId || e.button > 0) return;
    // The engine's own clock, so "how long after the pen" is exactly what it judged by.
    const now = pen._now(), type = typeOf(e.pointerType);
    // The engine's own order: a stroke already in progress first, then who may draw at all.
    const reason = pen.activeId !== null ? (pen._waitingTouch?.pointerId === e.pointerId ? "waiting" : "busy")
      : type === "touch" && !mode.allowFinger ? "pencil-only"
      : pen.weighing(e.pointerId) ? "weighing"
      : !shouldAccept({ pointerType: e.pointerType, lastPenAt: pen.lastPenAt, now, allowFinger: mode.allowFinger }) ? "pen-window" : "unreadable";
    recorder.refused({ type, id: e.pointerId, reason, sincePen: Number.isFinite(pen.lastPenAt) ? now - pen.lastPenAt : null });
    if (reason !== "waiting" && rect) {
      ghosts.push({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      if (ghosts.length > 80) ghosts.shift();
      const ctx = canvas.getContext("2d");
      if (ctx) paintGhost(ctx, ghosts[ghosts.length - 1]);
    }
    schedule();
  }
  canvas.addEventListener("pointerdown", afterDown);

  // ---------------------------------------------------------------- buttons
  const modes = el(doc, "div", "rv-crayon-modes");
  modes.append(
    segmented("What can draw (this pad only)", [[true, "finger or Pencil"], [false, "Pencil only"]], mode.allowFinger, value => {
      mode.allowFinger = value; pen.setAllowFinger(value); schedule();
    }),
    segmented("A second finger", [[true, "may take over (Draw along)"], [false, "is ignored (letters)"]], mode.restingTouch, value => {
      mode.restingTouch = value; pen.restingTouch = value; schedule();
    }),
  );

  function copyReceipt() {
    const { text } = recorder.receipt({ env: { ...deviceFacts(win), build }, mode, when: new Date().toISOString() });
    area.value = text;
    const selectAll = () => {
      area.hidden = false;
      try { area.focus({ preventScroll: true }); area.select(); area.setSelectionRange(0, text.length); } catch { /* still shown */ }
    };
    const copied = () => { area.hidden = true; status.textContent = "Receipt copied. Paste it into the chat."; };
    const byHand = () => { selectAll(); status.textContent = "Could not copy by itself. The receipt is selected below: tap Copy on it, then paste it into the chat."; };
    const clipboard = win.navigator?.clipboard;
    if (win.isSecureContext !== false && typeof clipboard?.writeText === "function") {
      clipboard.writeText(text).then(copied, byHand);
      return;
    }
    // No clipboard here (an http preview): the older way works inside a tap.
    selectAll();
    let ok = false;
    try { ok = doc.execCommand?.("copy") === true; } catch { ok = false; }
    if (ok) copied(); else byHand();
  }
  copy.addEventListener("click", copyReceipt);
  clear.addEventListener("click", () => {
    // Mid-stroke the engine still owns that pointer: clearing now would lose the rest of the line.
    if (pen.drawing) { status.textContent = "Lift the pen or finger first, then tap Clear."; return; }
    strokes = []; ghosts = []; liveStroke = null;
    recorder.reset();
    area.hidden = true;
    status.textContent = "Cleared. The receipt starts again from here.";
    repaint();
    schedule();
  });

  function close() {
    if (closed) return;
    closed = true;
    if (frame) win.cancelAnimationFrame(frame);
    for (const name of RAW) canvas.removeEventListener(name, onRaw);
    canvas.removeEventListener("pointerdown", afterDown);
    pen.destroy();
    observer?.disconnect();
    win.removeEventListener("resize", resize);
    doc.removeEventListener("keydown", onKey, true);
    root.remove();
    onClose();
  }
  function onKey(event) {
    if (event.key !== "Escape") return;
    // Only this pad closes: the page behind must not also treat it as "back".
    event.preventDefault();
    event.stopPropagation();
    close();
  }
  done.addEventListener("click", close);

  // Copy receipt stays at the top, in reach without scrolling past the list.
  panel.append(head, actions, status, area, steps, readout, modes, logBox);
  root.append(stage, panel);
  doc.body.append(root);
  doc.addEventListener("keydown", onKey, true);
  win.addEventListener("resize", resize);
  const observer = typeof win.ResizeObserver === "function" ? new win.ResizeObserver(resize) : null;
  observer?.observe(stage);
  resize();
  render();
  try { done.focus({ preventScroll: true }); } catch { /* focus is a nicety */ }
  return { close, element: root };
}

/**
 * The Grown-ups card. penOnly: reads her "What can draw" setting when the pad opens.
 * onCleanup: the corner hands in a way to register "close the pad when this page goes".
 */
export function crayonCheckSection({ doc = document, penOnly = () => false, onCleanup = () => {} } = {}) {
  const card = el(doc, "section", "rv-card rv-crayon-card");
  card.append(el(doc, "h2", "rv-h2", "Crayon Check"));
  card.append(el(doc, "p", "rv-note", "A two-minute test for a new pen (Logitech Crayon, Apple Pencil) on this iPad: what Safari reports for it (pen or touch, pressure, tilt, a resting hand) and what the game’s drawing does with it. It opens a test pad over this page, saves nothing and changes nothing in her game."));
  const row = el(doc, "div", "rv-btn-row");
  const open = el(doc, "button", "rv-btn rv-btn-go", "Open the test pad");
  open.type = "button";
  row.append(open);
  card.append(row);
  card.append(el(doc, "p", "rv-note", "When you are done, tap Copy receipt on the pad and paste it into the chat."));
  let pad = null;
  open.addEventListener("click", () => {
    if (pad) return;
    pad = openCrayonPad({ doc, allowFinger: !penOnly(), onClose: () => { pad = null; try { open.focus({ preventScroll: true }); } catch { /* gone */ } } });
  });
  onCleanup(() => pad?.close());
  return card;
}

export default crayonCheckSection;
