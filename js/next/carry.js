// Pick a thing up and carry it, or just tap it. One small helper for every new room.
//  over(x, y)          the thing under her finger that would answer, so it can light up
//  drop(at, point, from)  she let go; `at` is what over() found, or null
//  tap(event)          she touched it and let go without carrying it
export function carry(el, { over = () => null, drop = () => {}, tap = () => {}, start = () => {}, move = () => {}, end = () => {} } = {}) {
  let held = null, hot = null, last = -999;
  const cool = () => { hot?.classList.remove('is-hot'); hot = null; };
  el.addEventListener('pointerdown', e => {
    if (e.button > 0 || !e.isPrimary || held || el.disabled) return;
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; try { el.setPointerCapture(e.pointerId); } catch { /* the pointer has already gone */ }
    el.classList.add('is-held'); start(e); e.preventDefault();
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== held?.id) return;
    const dx = e.clientX - held.x, dy = e.clientY - held.y; if (Math.hypot(dx, dy) > 9) held.far = true;
    if (!held.far) return;
    el.style.translate = dx + 'px ' + dy + 'px'; move(e.clientX, e.clientY);
    const at = over(e.clientX, e.clientY)?.el || null; if (at !== hot) { cool(); hot = at; hot?.classList.add('is-hot'); }
  });
  const finish = (e, cancelled) => {
    if (e.pointerId !== held?.id) return;
    const far = held.far, from = el.style.translate; held = null; cool(); el.classList.remove('is-held'); el.style.translate = ''; last = performance.now(); end();
    if (cancelled) return;
    if (far) drop(over(e.clientX, e.clientY), { x: e.clientX, y: e.clientY }, from); else tap(e);
  };
  el.addEventListener('pointerup', e => finish(e, false)); el.addEventListener('pointercancel', e => finish(e, true)); el.addEventListener('lostpointercapture', e => finish(e, true));
  // A keyboard or switch press arrives as a click with no finger before it.
  el.addEventListener('click', e => { if (e.detail === 0 && performance.now() - last > 400) tap(e); });
}
