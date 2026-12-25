// quick-tap.js - a finger's tap on something painted, right after a Crayon line.
// Writing paper turns a finger away for a second and a half after the pen, and a finger's dot for six, so a resting
// hand leaves no ink. A big red button or a head in a doorway is not paper: there a quick,
// still, small touch is a tap, by the same rule the buttons use (restingPress in engine/pen.js).
import { restingPress } from '../engine/pen.js';

/** Calls tap({x, y}) in canvas pixels for a tap the paper turned away. Make it after the PenInput. Returns off(). */
export function quickTaps(canvas, pen, tap) {
  let down = null, penAt = -Infinity, penDown = false;
  const now = () => performance.now(), wide = e => Math.max(e.width || 0, e.height || 0) >= 44;
  const start = e => { if (e.pointerType === 'pen') { penAt = now(); penDown = true; down = null; } else down = pen.allowFinger && pen.activeId === null ? { id: e.pointerId, x: e.clientX, y: e.clientY, at: now(), penAt, penDown, wide: wide(e) } : null; };
  // The paper may still take the tap itself as it lifts, so look again a moment later.
  const lifting = e => { if (e.pointerType === 'pen') { penAt = now(); penDown = false; return; } if (down?.id !== e.pointerId) return; const d = down; down = null; if (pen.activeId !== null) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10 || now() - d.at > 450 || restingPress({ pointerType: 'touch', at: d.at, upAt: now(), penAt: d.penAt, penDown: d.penDown, wide: d.wide || wide(e) })) return;
    const heard = pen.points; setTimeout(() => { if (pen.points !== heard || pen.activeId !== null) return; const r = canvas.getBoundingClientRect(); tap({ x: d.x - r.left, y: d.y - r.top }); }, 0); };
  const drop = () => { down = null; };
  canvas.addEventListener('pointerdown', start); canvas.addEventListener('pointerup', lifting, true); canvas.addEventListener('pointercancel', drop);
  return () => { canvas.removeEventListener('pointerdown', start); canvas.removeEventListener('pointerup', lifting, true); canvas.removeEventListener('pointercancel', drop); };
}
