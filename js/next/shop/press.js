// A button that answers a quick finger. A tap in the first moments after a drawn line can
// lose its `click` (Chrome does this; found Dec 24 on the shop's "give" button), so a
// button here acts when the finger lifts on it. Keyboards and switches still use click.
// The hand that holds the Crayon is turned away before it gets here (engine/hands.js).
import { guardHands, restingPress } from '../../engine/hands.js';
export function onPress(node, act) {
  let down = null, acted = -1e9;
  node.addEventListener('pointerdown', e => { down = { id: e.pointerId, at: performance.now() }; });
  node.addEventListener('pointercancel', () => { down = null; });
  node.addEventListener('pointerup', e => {
    const d = down; down = null; if (!d || d.id !== e.pointerId || node.disabled) return;
    const r = node.getBoundingClientRect(); if (e.clientX < r.left - 12 || e.clientX > r.right + 12 || e.clientY < r.top - 12 || e.clientY > r.bottom + 12) return;
    if (restingPress({ pointerType: e.pointerType, at: d.at, upAt: performance.now(), penAt: guardHands().penAt, lineAt: -Infinity })) return;
    acted = performance.now(); act(e);
  });
  node.addEventListener('click', e => { if (node.disabled || performance.now() - acted < 700 || e.detail !== 0 && e.pointerType) return; act(e); });
}
