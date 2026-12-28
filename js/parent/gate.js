// gate.js - the way into the parent corner: hold both bottom corners for three seconds.
//
// Two invisible 96 px zones sit in the very bottom corners, above everything. One corner
// alone does nothing (a resting palm is safe). With both held, a lilac ring appears at each
// corner and fills over 3 s; letting go of either fades it away. No sound, ever: a toddler
// should never learn that this corner makes a noise.

const HOLD_MS = 3000;
const ZONE_PX = 96;
const RADIUS = 34;
const CIRC = 2 * Math.PI * RADIUS;

let rootEl = null;
let host = null;
let zones = [];
let rafId = 0;
let holdStart = 0;
let opened = false;
let onOpenFn = null;
const cleanups = [];
let entryEl = null;
let entryOwnsElement = false;
let challengeEl = null;
let entryChallenge = null;
const entryCleanups = [];

function ensureGateStyles() {
  if (typeof document === "undefined") return;
  const href = new URL("../../css/parent.css", import.meta.url).href;
  for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
    if (link.href === href || /parent\.css(\?|$)/.test(link.getAttribute("href") || "")) return;
  }
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}

// The grown-up check is a sum with a one-digit answer on a ten-key pad: a
// grown-up reads "3 + 4" and taps 7, one tap (Balk, Dec 9: "one digit only and
// make it simple"). A random tap gets in about 1 time in 10 (it was 1 in 3 with
// three answer buttons), and any wrong key closes the card, so each new guess
// needs another one-second hold on the gear.
const SUMS = [
  [3, 4], [2, 5], [4, 4], [3, 5], [2, 6], [5, 4], [3, 6], [2, 7],
  [4, 3], [5, 2], [6, 3], [2, 3], [4, 2], [3, 3], [6, 2], [4, 5],
];
export const ADULT_KEYS = Object.freeze(["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]);

/** Pure helper, exported so the adult check can be verified without a browser. */
export function createChallenge(random = Math.random) {
  const n = Number(random());
  const i = Number.isFinite(n) ? Math.max(0, Math.min(SUMS.length - 1, Math.floor(n * SUMS.length))) : 0;
  const [a, b] = SUMS[i];
  return { question: a + " + " + b + " = ?", answer: String(a + b), choices: [...ADULT_KEYS] };
}

export function checkAnswer(challenge, answer) {
  return !!challenge && String(answer) === String(challenge.answer);
}

/** Keys tapped so far: "pass", "wrong" (closes the card) or "more" (never for a one-digit answer). */
export function answerProgress(challenge, typed) {
  const want = String(challenge?.answer || ""), got = String(typed || "");
  if (!want || !got || !want.startsWith(got)) return "wrong";
  return got === want ? "pass" : "more";
}

function gateKey(e) {
  if (!challengeEl) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeChallenge(); }
  if (e.key === 'Tab') {
    const buttons = [...challengeEl.querySelectorAll('button')];
    const at = buttons.indexOf(document.activeElement);
    const next = at < 0 ? (e.shiftKey ? buttons.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
    e.preventDefault(); buttons[next]?.focus();
  }
}
function closeChallenge() {
  if (challengeEl) document.removeEventListener?.("keydown", gateKey, true);
  if (challengeEl && challengeEl.parentNode) challengeEl.parentNode.removeChild(challengeEl);
  challengeEl = null;
}

/** Dispose only the dialog owned by the leaving screen. */
export function dismissAdultChallenge(overlay) {
  if (overlay === challengeEl) closeChallenge();
  else overlay?.remove();
}

/** The finger that opened it is still down, and its lifting is not a touch on the sheet. Only a
 * touch that began on the sheet counts (a key press has no finger and always counts). Call it
 * before the sheet's own listeners are added. */
export function onlyNewTouches(sheet) {
  let began = false;
  sheet.addEventListener('pointerdown', () => { began = true; }, true);
  sheet.addEventListener('click', event => {
    if (began || !event.detail) return;
    event.stopImmediatePropagation(); event.preventDefault();
  }, true);
  return sheet;
}

// The finger that opened the card does nothing to it, however long it stays down
// (onlyNewTouches). A second tap right after is still the same hand; later ones on the
// dimmed scene mean "back to the game".
const OUTSIDE_GRACE_MS = 600;

/**
 * Show the short read-and-answer adult check. It fails safe: a wrong key, or a
 * tap on the dimmed scene around the card, closes it and she is back in her game,
 * so random tapping cannot keep guessing until a number lets her in.
 */
export function showAdultChallenge(onPass) {
  ensureGateStyles();
  if (challengeEl?.isConnected) return challengeEl;
  closeChallenge();
  const openedAt = Date.now();
  const challenge = createChallenge();
  const overlay = document.createElement("div");
  overlay.className = "rv-adult-gate";
  onlyNewTouches(overlay);
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "rv-adult-question");
  const panel = document.createElement("div");
  panel.className = "rv-adult-gate-card";
  const title = document.createElement("h2");
  title.textContent = "Grown-ups";
  const question = document.createElement("p");
  question.id = "rv-adult-question";
  question.textContent = challenge.question;
  let typed = "";
  const choices = document.createElement("div");
  choices.className = "rv-adult-choices";
  for (const choice of challenge.choices) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = choice;
    b.addEventListener("click", () => {
      // Only this card's own buttons act; a card already replaced does nothing.
      if (challengeEl !== overlay) return;
      typed += choice;
      const step = answerProgress(challenge, typed);
      if (step === "more") return;
      closeChallenge();
      if (step === "pass" && checkAnswer(challenge, typed) && typeof onPass === "function") onPass();
    });
    choices.appendChild(b);
  }
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "rv-adult-cancel";
  cancel.textContent = "Back to the game";
  cancel.addEventListener("click", closeChallenge);
  panel.append(title, question, choices, cancel);
  overlay.appendChild(panel);
  // The initiating touch can leave focus on the document when it lifts.
  document.addEventListener?.("keydown", gateKey, true);
  // The dimmed scene around the card is a way back to the game, never a way in.
  overlay.addEventListener("click", (e) => {
    if (e.target !== overlay || challengeEl !== overlay) return;
    if (Date.now() - openedAt < OUTSIDE_GRACE_MS) return;
    closeChallenge();
  });
  document.body.appendChild(overlay);
  challengeEl = overlay;
  const first = choices.querySelector("button");
  if (first) first.focus();
  return overlay;
}

function svgRing() {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 80 80");
  svg.setAttribute("class", "rv-gate-ring");
  const track = document.createElementNS(NS, "circle");
  track.setAttribute("cx", "40"); track.setAttribute("cy", "40"); track.setAttribute("r", String(RADIUS));
  track.setAttribute("class", "rv-gate-track");
  const arc = document.createElementNS(NS, "circle");
  arc.setAttribute("cx", "40"); arc.setAttribute("cy", "40"); arc.setAttribute("r", String(RADIUS));
  arc.setAttribute("class", "rv-gate-arc");
  arc.setAttribute("transform", "rotate(-90 40 40)");
  arc.style.strokeDasharray = String(CIRC);
  arc.style.strokeDashoffset = String(CIRC);
  svg.appendChild(track);
  svg.appendChild(arc);
  return { svg, arc };
}

function makeZone(side) {
  const el = document.createElement("div");
  el.className = "rv-gate-zone rv-gate-" + side;
  el.setAttribute("aria-hidden", "true");
  el.style.width = ZONE_PX + "px";
  el.style.height = ZONE_PX + "px";
  const ring = svgRing();
  el.appendChild(ring.svg);
  return { el, arc: ring.arc, pointers: new Set(), side };
}

function bothHeld() { return zones.length === 2 && zones.every((z) => z.pointers.size > 0); }

function paint(p) {
  const clamped = Math.max(0, Math.min(1, p));
  for (const z of zones) {
    z.arc.style.strokeDashoffset = String(CIRC * (1 - clamped));
    z.el.classList.toggle("is-holding", clamped > 0);
  }
}

function stopLoop() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
}

function loop(t) {
  if (!bothHeld()) { reset(); return; }
  if (!holdStart) holdStart = t;
  const p = (t - holdStart) / HOLD_MS;
  paint(p);
  if (p >= 1) {
    stopLoop();
    reset();
    if (!opened && typeof onOpenFn === "function") {
      opened = true;
      try { showAdultChallenge(onOpenFn); } finally { setTimeout(() => { opened = false; }, 600); }
    }
    return;
  }
  rafId = requestAnimationFrame(loop);
}

function reset() {
  stopLoop();
  holdStart = 0;
  paint(0);
}

function onDown(z, e) {
  z.pointers.add(e.pointerId);
  try { z.el.setPointerCapture(e.pointerId); } catch (_) {}
  if (bothHeld() && !rafId) {
    holdStart = 0;
    rafId = requestAnimationFrame(loop);
  }
}

function onUp(z, e) {
  z.pointers.delete(e.pointerId);
  try { z.el.releasePointerCapture(e.pointerId); } catch (_) {}
  if (!bothHeld()) reset();
}

function clearAll() {
  for (const z of zones) z.pointers.clear();
  reset();
}

/** Mount the gate inside `rootEl`; `onOpen` runs when both corners have been held 3 s. */
export function installGate(el, onOpen) {
  uninstallGate();
  ensureGateStyles();
  rootEl = el || document.body;
  onOpenFn = onOpen;
  host = document.createElement("div");
  host.className = "rv-gate";
  zones = [makeZone("left"), makeZone("right")];
  for (const z of zones) {
    host.appendChild(z.el);
    const down = (e) => onDown(z, e);
    const up = (e) => onUp(z, e);
    z.el.addEventListener("pointerdown", down);
    z.el.addEventListener("pointerup", up);
    z.el.addEventListener("pointercancel", up);
    cleanups.push(() => {
      z.el.removeEventListener("pointerdown", down);
      z.el.removeEventListener("pointerup", up);
      z.el.removeEventListener("pointercancel", up);
    });
  }
  rootEl.appendChild(host);

  const winUp = (e) => { for (const z of zones) if (z.pointers.has(e.pointerId)) onUp(z, e); };
  const blur = () => clearAll();
  window.addEventListener("pointerup", winUp, true);
  window.addEventListener("pointercancel", winUp, true);
  window.addEventListener("blur", blur);
  cleanups.push(() => {
    window.removeEventListener("pointerup", winUp, true);
    window.removeEventListener("pointercancel", winUp, true);
    window.removeEventListener("blur", blur);
  });
  return host;
}

export function uninstallGate() {
  stopLoop();
  while (cleanups.length) { try { cleanups.pop()(); } catch (_) {} }
  if (host && host.parentNode) host.parentNode.removeChild(host);
  host = null;
  rootEl = null;
  zones = [];
  holdStart = 0;
  opened = false;
  onOpenFn = null;
}

// The gear opens on a press and hold, a deliberate grown-up act. A child's quick
// tap (or a second "home" tap landing here) fills nothing, makes no sound and
// opens nothing; a grown-up's finger held still for a moment opens the question.
export const ENTRY_HOLD_MS = 1000;
const ENTRY_SLOP_PX = 30;

/**
 * Install the adult entry. `target` may be an existing button placed by the
 * shell, or a container that should receive the provided button. Touch, pen and
 * mouse open it with a press and hold (a ring fills around the gear); a quick tap
 * shows a small worded "Hold" note for the grown-up. Keyboard activation (Enter
 * or Space, a click with no pointer) still opens it at once.
 */
export function installParentEntry(target, onOpen, opts = {}) {
  uninstallParentEntry();
  ensureGateStyles();
  const suppliedButton = target && String(target.tagName || "").toLowerCase() === "button";
  entryEl = suppliedButton ? target : document.createElement("button");
  entryOwnsElement = !suppliedButton;
  entryEl.type = "button";
  entryEl.classList.add("rv-parent-entry");
  entryEl.classList.toggle("is-compact", opts.compact !== false);
  entryEl.setAttribute("aria-label", opts.label || "Grown-up settings (press and hold)");
  entryEl.setAttribute("aria-haspopup", "dialog");
  entryEl.title = "Press and hold for grown-up settings";
  entryEl.innerHTML = '<span aria-hidden="true">⚙</span><span class="rv-parent-entry-text">Grown-ups</span>';
  const ring = svgRing();
  ring.svg.setAttribute("aria-hidden", "true");
  ring.svg.classList.add("rv-parent-entry-ring");
  entryEl.appendChild(ring.svg);
  if (!suppliedButton) (target || document.body).appendChild(entryEl);
  const hint = document.createElement("span");
  hint.className = "rv-parent-entry-hint";
  hint.setAttribute("aria-hidden", "true");
  hint.textContent = "Hold";
  entryEl.parentNode?.appendChild(hint);

  const button = entryEl;
  let pointer = null, start = null, startedAt = 0, timer = 0, frame = 0, hintTimer = 0, held = false;
  const paintHold = (p) => {
    const clamped = Math.max(0, Math.min(1, p));
    ring.arc.style.strokeDashoffset = String(CIRC * (1 - clamped));
    button.classList.toggle("is-holding", clamped > 0);
  };
  const stop = () => {
    clearTimeout(timer); timer = 0;
    if (frame) cancelAnimationFrame(frame);
    frame = 0; pointer = null; start = null;
    paintHold(0);
  };
  const open = () => { stop(); entryChallenge = showAdultChallenge(onOpen); };
  const showHint = () => {
    hint.classList.add("is-shown");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hint.classList.remove("is-shown"), 1800);
  };
  const down = (e) => {
    if (e.button !== 0 || pointer !== null) return;
    held = false;
    pointer = e.pointerId; start = [e.clientX, e.clientY]; startedAt = performance.now();
    try { button.setPointerCapture(e.pointerId); } catch (_) {}
    const tick = () => {
      paintHold((performance.now() - startedAt) / ENTRY_HOLD_MS);
      frame = timer ? requestAnimationFrame(tick) : 0;
    };
    timer = setTimeout(() => { held = true; open(); }, ENTRY_HOLD_MS);
    frame = requestAnimationFrame(tick);
  };
  const move = (e) => {
    if (e.pointerId !== pointer || !start) return;
    if (Math.hypot(e.clientX - start[0], e.clientY - start[1]) > ENTRY_SLOP_PX) stop();
  };
  const up = (e) => {
    if (e.pointerId !== pointer) return;
    const early = !!timer;
    stop();
    if (early && e.type === "pointerup") showHint();
  };
  // Enter or Space on a focused gear arrives as a click without a pointer.
  const click = (e) => {
    if (held) { held = false; return; }
    if (e.detail === 0 && pointer === null) open();
  };
  const menu = (e) => e.preventDefault();
  button.addEventListener("pointerdown", down);
  button.addEventListener("pointermove", move);
  button.addEventListener("pointerup", up);
  button.addEventListener("pointercancel", up);
  button.addEventListener("click", click);
  button.addEventListener("contextmenu", menu);
  entryCleanups.push(() => {
    stop(); clearTimeout(hintTimer); hint.remove();
    button.removeEventListener("pointerdown", down);
    button.removeEventListener("pointermove", move);
    button.removeEventListener("pointerup", up);
    button.removeEventListener("pointercancel", up);
    button.removeEventListener("click", click);
    button.removeEventListener("contextmenu", menu);
    if (!entryOwnsElement) { ring.svg.remove(); button.classList.remove("is-holding"); }
  });
  return entryEl;
}

export function uninstallParentEntry() {
  while (entryCleanups.length) { try { entryCleanups.pop()(); } catch (_) {} }
  if (entryOwnsElement && entryEl && entryEl.parentNode) entryEl.parentNode.removeChild(entryEl);
  if (entryEl) entryEl.classList.remove("is-compact");
  entryEl = null;
  entryOwnsElement = false;
  dismissAdultChallenge(entryChallenge);
  entryChallenge = null;
}

export const gate = {
  installGate, uninstallGate, installParentEntry, uninstallParentEntry,
  showAdultChallenge, createChallenge, checkAnswer, answerProgress, ADULT_KEYS, HOLD_MS, ZONE_PX,
};
export default gate;
