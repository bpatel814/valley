// Some touch browsers give a down and a lift but no click on the first button
// after drawing. Keep the same palm / door guards and honour only a still,
// deliberate tap on that button. A normal click or any new contact wins.
export function paperTaps(root, current, selector) {
  let down, pending, delivered;
  root.addEventListener('pointerdown', e => {
    down = null; pending = null; delivered = null;
    const b = e.target.closest?.(selector), paper = current();
    if (!b || !paper || paper.busy || !e.isPrimary || !['pen', 'touch'].includes(e.pointerType) || e.button !== 0) return;
    if (performance.now() - paper._liftedAt < 410 || Math.max(e.width, e.height) > 48) return;
    down = { b, paper, id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now() };
  }, true);
  root.addEventListener('pointercancel', () => { down = pending = null; }, true);
  const moved = e => !down || e.pointerId !== down.id || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 16;
  root.addEventListener('pointermove', e => { if (moved(e)) down = null; }, true);
  root.addEventListener('pointerup', e => {
    const tap = down, ok = !moved(e); down = null;
    if (!ok || performance.now() - tap.at > 820 || !tap.b.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
    pending = tap;
    setTimeout(() => {
      if (pending !== tap || !tap.b.isConnected || !tap.b.offsetWidth || tap.b.closest('[inert]') || document.hidden || current() !== tap.paper || tap.paper.busy) return;
      pending = null;
      tap.b.click(); delivered = tap;
    }, 130);
  }, true);
  root.addEventListener('click', e => {
    pending = null;
    if (delivered && e.detail && delivered.b.contains(e.target) && performance.now() - delivered.at < 900) {
      e.stopImmediatePropagation(); e.preventDefault(); delivered = null;
    }
  }, true);
}
