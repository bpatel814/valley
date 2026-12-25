// hands.js - whose hand is this? One answer for every room.
//
// She draws with the Crayon in one hand and taps with the other. The hand that holds the
// Crayon rests on the glass, and it must not press, pick up or colour anything; the other
// one must be answered at once. Until December 24 every room had its own rule for telling
// them apart. Some waited nearly a second after the Crayon, some a second and a half, and
// some had none, so a palm could change her colour. Now the page decides, before any room
// hears of the touch:
//
//   - while the Crayon is on paper, and for a moment after, a touch anywhere else is the hand
//   - so is one as wide as a hand, as long as a Crayon has been in use lately
//   - a touch that lay there when the Crayon landed was the hand too: it is taken back
//   - everything else is a finger, straight away
//
// A room that lets her carry things also needs to hear when a finger has gone without a word:
// the page put away, a lift that never came. It gets an ordinary `pointercancel`.
//
// Paper (a canvas with a PenInput, engine/pen.js) looks after itself: there a touch has to
// move like a finger before it inks.

export const PALM_GUARD_MS = 30000;     // how long after a Crayon touch a hand may still be about
export const PALM_TAP_MS = 350;         // this soon after a line, a touch is the hand coming off
const REST_PRESS_MS = 1800;             // and one that lies on a button this long is resting
const REST_MOVE_PX = 26;                // a touch that has come this far is carrying something
const LOST_PEN_MS = 2500;                // a pen that is really on the glass keeps reporting
const REST_LAID_MS = 250;               // laid down this long before the Crayon touched a thing

// How wide is a hand? Safari gives twice the finger's radius (WebKit, PointerEventIOS), so a
// plain fingertip can read 40 px and more, and nobody has measured hers. Until her own
// finger has been seen, only something clearly wider counts. Then it is a matter of
// comparing: half as wide again as her usual touch.
const HAND_PX = 60, HAND_LEAST = 44, HAND_MOST = 96, WIDER = 1.6, SAMPLES = 9;

const widthOf = e => Math.max(Number(e?.width) || 0, Number(e?.height) || 0);
const time = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

/** The width in CSS px from which a touch is a hand, given the fingertips seen so far. */
export function handWidth(tips = []) {
  if (tips.length < 3) return HAND_PX;
  const mid = [...tips].sort((a, b) => a - b)[tips.length >> 1];
  return Math.max(HAND_LEAST, Math.min(HAND_MOST, mid * WIDER));
}

/**
 * Was this press on a control the hand that holds the pen, rather than a tap? Only asked
 * of touches, and only while a pen is in use; the pen itself can always tap. `lineAt` is
 * the last time the pen was on paper, `penAt` the last time it touched anything.
 */
export function restingPress({ pointerType, at = 0, upAt = at, penAt = -Infinity, lineAt = penAt, penDown = false, wide = false } = {}) {
  if (pointerType !== 'touch') return false;
  if (penDown || at - lineAt < PALM_TAP_MS) return true;
  if (!(at - penAt < PALM_GUARD_MS)) return false;
  return wide || upAt - at > REST_PRESS_MS;
}

/** What one page remembers of her hands. */
class Memory {
  constructor() {
    this.penAt = -Infinity;      // the pen last touched anything
    this.lineAt = -Infinity;     // the pen was last on paper
    this.fingerAt = -Infinity;   // a finger last drew a real line
    this.penDown = false;        // the pen is on paper now
    this.papers = typeof WeakSet === 'function' ? new WeakSet() : new Set();
    this.live = new Map();       // everything on the glass now
    this.ended = [];             // presses just lifted: one of them is behind the next click
    this.tips = []; this.palms = [];
  }
  get handWidth() { return handWidth(this.tips); }
  wide(e) { return widthOf(e) >= this.handWidth; }
  /** Somebody drew, or tapped, with a finger this wide, and no pen was about. */
  sawFinger(w) { if (w > 1) { this.tips.push(w); if (this.tips.length > SAMPLES) this.tips.shift(); } }
}

const pages = new WeakMap();
/** One memory per page, not per paper: a new sheet does not turn a hand into a finger. */
export function pageMemory(doc) {
  if (!doc || typeof doc.addEventListener !== 'function') return new Memory();
  let memory = pages.get(doc);
  if (!memory) { memory = new Memory(); pages.set(doc, memory); watch(doc, memory); }
  return memory;
}
/** From the first moment, not from the first paper. */
export const guardHands = (doc = globalThis.document) => pageMemory(doc);

const isPaper = (memory, target) => !!target && (memory.papers.has(target) || target.tagName === 'CANVAS');

function watch(doc, memory) {
  const hush = e => { if (e.cancelable !== false) e.preventDefault?.(); e.stopImmediatePropagation?.(); };

  /** Tell the room this one is over, as the system would, and say nothing more about it. */
  const takeBack = (id, touch) => {
    if (touch.gone) return;
    touch.gone = true;
    const holder = touch.holder?.isConnected ? touch.holder : touch.target;
    if (!holder?.isConnected || typeof PointerEvent !== 'function') return;
    memory.telling = true;
    try { holder.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, composed: true, pointerId: id, pointerType: touch.pointerType, isPrimary: touch.isPrimary, clientX: touch.x, clientY: touch.y })); }
    finally { memory.telling = false; }
  };

  /** The pen has landed. Whatever else was lying there, and not carrying anything, is its hand. */
  const penLands = (now, onPaper) => {
    for (const [id, t] of memory.live) {
      if (t.pointerType !== 'touch' || t.gone || t.paper || t.far) continue;
      if (onPaper || t.wide || now - t.at > REST_LAID_MS) takeBack(id, t);
    }
  };

  const down = e => {
    const now = time(), paper = memory.papers.has(e.target), pen = e.pointerType === 'pen';
    if (memory.quiet === e.pointerId) memory.quiet = null;
    // The first finger on the glass, or the same pen again: the one before has gone, and its lift never came.
    for (const [id, t] of memory.live) if (id === e.pointerId || (pen ? t.pointerType === 'pen' : e.isPrimary === true && t.pointerType === e.pointerType)) { if (!t.paper) takeBack(id, t); memory.live.delete(id); }
    if (pen) {
      const onPaper = isPaper(memory, e.target);
      memory.penAt = now; memory.penDown = onPaper; if (onPaper) memory.lineAt = now;
      penLands(now, onPaper);
    }
    const touch = { pointerType: e.pointerType, isPrimary: e.isPrimary, target: e.target, x: e.clientX, y: e.clientY, from: [e.clientX, e.clientY], at: now, penAt: memory.penAt, lineAt: memory.lineAt, penDown: memory.penDown && !pen && now - memory.penAt < LOST_PEN_MS, w: widthOf(e), wide: memory.wide(e), paper, far: false, gone: false };
    memory.live.set(e.pointerId, touch);
    if (memory.live.size > 12) memory.live.delete(memory.live.keys().next().value);
    if (paper || !restingPress({ ...touch, upAt: now })) return;
    // A drum is there to be hit with a whole hand: such a room says data-hands="free".
    if (touch.wide && !restingPress({ ...touch, wide: false, upAt: now }) && e.target?.closest?.('[data-hands="free"]')) { touch.wide = false; touch.free = true; return; }
    touch.gone = true;
    hush(e);
  };

  const move = e => {
    const touch = memory.live.get(e.pointerId);
    if (!touch) return;
    touch.x = e.clientX; touch.y = e.clientY;
    if (touch.pointerType === 'pen') memory.penAt = time();   // its lift may never come: silence is how we know
    touch.far ||= Math.hypot(e.clientX - touch.from[0], e.clientY - touch.from[1]) > REST_MOVE_PX;
    touch.w = Math.max(touch.w, widthOf(e));
    // A hand lands on one edge and then spreads.
    if (!touch.wide && !touch.free && memory.wide(e)) { touch.wide = true; if (!touch.paper && !touch.far && restingPress({ ...touch, upAt: touch.at })) takeBack(e.pointerId, touch); }
    if (touch.gone) hush(e);
  };

  const up = e => {
    if (memory.telling) return;               // this is us, speaking to a room
    if (e.pointerType === 'pen') { memory.penAt = time(); if (memory.penDown) memory.lineAt = memory.penAt; memory.penDown = false; }
    const touch = memory.live.get(e.pointerId);
    if (!touch) return;
    memory.live.delete(e.pointerId);
    const now = time();
    memory.ended.push({ ...touch, id: e.pointerId, upAt: now }); if (memory.ended.length > 6) memory.ended.shift();
    if (e.pointerType === 'touch' && e.type === 'pointerup' && !touch.gone && !touch.far && now - touch.at < 400 && !(now - memory.penAt < PALM_GUARD_MS)) memory.sawFinger(touch.w);
    if (touch.gone) { memory.quiet = e.pointerId; hush(e); }
  };

  // Which part of the room holds this finger: that is who must hear when it is taken back.
  const held = e => { const touch = memory.live.get(e.pointerId); if (touch) touch.holder = e.target; };
  const lost = e => { if (memory.live.get(e.pointerId)?.gone || memory.quiet === e.pointerId) hush(e); };

  const click = e => {
    // Whose click is it? Safari sends it a moment after the lift, and another hand may have
    // lifted since; not every browser says which pointer it was, so then it is the nearest.
    const fresh = memory.ended.filter(p => time() - p.upAt <= 700);
    const far = p => Math.hypot(p.x - e.clientX, p.y - e.clientY) || 0;
    const press = fresh.findLast(p => p.id === e.pointerId && p.pointerType === e.pointerType) || [...fresh].reverse().sort((a, b) => far(a) - far(b))[0];
    memory.ended = fresh.filter(p => p !== press);
    // No fresh press behind it: a keyboard, a script or assistive tech. Always let it through.
    if (!press || e.detail === 0 || !(press.gone || restingPress(press))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };

  // Out of sight there may never be a lift. Everything she was carrying goes back to its place.
  const hidden = () => {
    if (!doc.hidden) return;
    memory.penDown = false;
    for (const [id, touch] of memory.live) if (!touch.paper) takeBack(id, touch);
  };

  const on = (type, act) => doc.addEventListener(type, act, true);
  on('pointerdown', down); on('pointermove', move); on('pointerup', up); on('pointercancel', up);
  on('gotpointercapture', held); on('lostpointercapture', lost); on('click', click);
  doc.addEventListener('visibilitychange', hidden);
  doc.defaultView?.addEventListener?.('blur', () => { memory.penDown = false; });
}
