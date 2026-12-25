// A button that answers a quick finger. A tap in the first moments after a drawn line can
// lose its `click` (Chrome does this; found Dec 24 on the shop's "give" button), so a
// button here acts when the finger lifts on it. Keyboards and switches still use click.
import { restingPress } from '../../engine/pen.js';
let penAt = -Infinity, penDown = false, listening = false;
function listen() {
  if (listening || typeof document === 'undefined') return; listening = true;
  document.addEventListener('pointerdown', e => { if (e.pointerType === 'pen') { penAt = performance.now(); penDown = true; } }, true);
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, e => { if (e.pointerType === 'pen') { penAt = performance.now(); penDown = false; } }, true);
}
export function onPress(node, act) {
  listen(); let down = null, acted = -1e9;
  node.addEventListener('pointerdown', e => { down = { id: e.pointerId, at: performance.now(), penAt, penDown: penDown && e.pointerType !== 'pen', wide: Math.max(e.width || 0, e.height || 0) >= 44 }; });
  node.addEventListener('pointercancel', () => { down = null; });
  node.addEventListener('pointerup', e => {
    const d = down; down = null; if (!d || d.id !== e.pointerId || node.disabled) return;
    const r = node.getBoundingClientRect(); if (e.clientX < r.left - 12 || e.clientX > r.right + 12 || e.clientY < r.top - 12 || e.clientY > r.bottom + 12) return;
    if (restingPress({ pointerType: e.pointerType, at: d.at, upAt: performance.now(), penAt: e.pointerType === 'pen' ? -Infinity : d.penAt, penDown: d.penDown, wide: d.wide })) return;
    acted = performance.now(); act(e);
  });
  node.addEventListener('click', e => { if (node.disabled || performance.now() - acted < 700 || e.detail !== 0 && e.pointerType) return; act(e); });
}
