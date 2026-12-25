// canvas-care.js - keeps a painted scene from going blank, and mends it if it does.
//
// Why: a picture squashed to about a hundred-thousandth of its size (something growing from
// nothing, caught on just the wrong frame) broke the canvas for good in the WebKit we test in.
// Nothing painted on it showed again, and because the page could not lay that canvas down,
// every button above it was gone too, while the game went on underneath. A canvas can also be
// emptied from outside, when the iPad is short of memory.

/** Pure enough to test: is something about to be painted far too small to see? `kx, ky` are the
 * scale the painter is about to ask for. It leaves such a picture out instead of painting it. */
export function speck(ctx, kx, ky) {
  const m = ctx.getTransform?.(); if (!m) return false;
  return !(Math.abs(kx) * Math.hypot(m.a, m.b) >= 1e-4 && Math.abs(ky) * Math.hypot(m.c, m.d) >= 1e-4);
}

let probe = null;
/** Is there paint at this pixel? One pixel is copied out, so the canvas itself is never read. */
function painted(canvas, x, y) {
  try {
    if (!probe) { const c = document.createElement('canvas'); c.width = c.height = 1; probe = c.getContext('2d', { willReadFrequently: true }); }
    probe.clearRect(0, 0, 1, 1);             // or a copy that fails would show the last good one
    probe.drawImage(canvas, x, y, 1, 1, 0, 0, 1, 1);
    if (probe.getImageData(0, 0, 1, 1).data[3] > 0) return true;
  } catch { /* the same as nothing there */ }
  probe = null; return false;               // a broken canvas breaks the one it is copied to
}
/** Does this canvas still take paint? One corner pixel is painted, looked at and wiped again. */
export function beats(canvas) {
  const ctx = canvas.getContext('2d'), dot = () => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#fff'; };
  dot(); ctx.fillRect(0, 0, 1, 1); ctx.restore(); const ok = painted(canvas, 0, 0);
  dot(); ctx.clearRect(0, 0, 1, 1); ctx.restore(); return ok;
}
/** A canvas given the size it already has keeps its broken store, so it is made another size first. */
export function renew(canvas) { const w = canvas.width; canvas.width = w + 1; canvas.width = w; }

/** Looks after one scene: `stage` is painted every frame, `back` once, by `repaint`. */
export class CanvasCare {
  constructor(stage, { back = null, repaint = null, every = 2000 } = {}) { Object.assign(this, { stage, back, repaint, every, last: 0, mended: 0 }); }
  /** At the very start of a frame, before the wipe. `busy`: her hand is down, so wait. */
  check(now, busy = false) {
    if (busy || now - this.last < this.every || !this.stage.width) return;
    this.last = now; if (!beats(this.stage)) this.mend(this.stage);
    const { back } = this; if (back?.width && !painted(back, back.width >> 1, back.height >> 1)) { this.mend(back); this.repaint?.(); }
  }
  mend(canvas) { renew(canvas); if (!this.mended++) console.warn('[canvas] a scene had gone blank and was painted again:', canvas.className); }
}
