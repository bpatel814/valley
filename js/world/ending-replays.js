// A showing belongs to this result screen only. Several controls can point
// at the same joke (the person, their parcel and a saved handwriting tag).
export function endingReplays(ready) {
  const left = new Map();
  let press = null;
  // The grown-ups' review page and its spelling frame use the game's player,
  // including a scripted click to skip the approach in quick previews.
  const gallery = !!document.querySelector('#ep-p-screen, #scene > .ep-ws-bg');
  function shown(id) {
    if (!left.has(id)) left.set(id, 3);
  }
  function cancel() {
    if (!press) return;
    clearTimeout(press.timer);
    press = null;
    window.removeEventListener('blur', cancel);
    window.removeEventListener('pagehide', cancel);
    document.removeEventListener('visibilitychange', cancel);
  }
  function bind(node, idFor, play) {
    if (gallery) {
      node.addEventListener('click', play);
      return;
    }
    const available = () => ready() && node.isConnected && !document.hidden
      && !node.closest('[hidden],[inert]') && node.getClientRects().length
      && getComputedStyle(node).visibility === 'visible';
    const inside = (x,y) => node.contains(document.elementFromPoint(x,y));
    function run(id, held) {
      if (!available() || id !== idFor()) return;
      // Unseen saved tags get their first showing free. A null id is ordinary
      // play with a toy or sharing it with a different person.
      if (left.has(id)) {
        const count = left.get(id);
        if (!count && !held) return;
        if (count) left.set(id, count - 1);
      }
      play();
    }
    function start(pointer, key, x, y) {
      if (press || !available()) return;
      const id = idFor();
      press = { node, pointer, key, x, y, id };
      window.addEventListener('blur', cancel);
      window.addEventListener('pagehide', cancel);
      document.addEventListener('visibilitychange', cancel);
      if (left.get(id) === 0) {
        press.timer = setTimeout(() => {
          const over = key ? document.activeElement === node : inside(press.x, press.y);
          cancel();
          if (over) run(id, true);
        }, 1000);
      }
    }
    function release() {
      const { id, timer } = press;
      cancel();
      if (!timer) run(id, false);
    }
    const owns = e => press?.node === node && press.pointer === e.pointerId;
    node.style.webkitTouchCallout = 'none';
    node.addEventListener('contextmenu', e => e.preventDefault());
    node.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.isPrimary === false || press) return;
      start(e.pointerId, null, e.clientX, e.clientY);
      if (owns(e)) {
        try { node.setPointerCapture(e.pointerId); } catch { /* pointer ended */ }
      }
    });
    node.addEventListener('pointermove', e => {
      if (!owns(e)) return;
      press.x = e.clientX; press.y = e.clientY;
      if (!inside(press.x, press.y)) cancel();
    });
    node.addEventListener('pointerup', e => {
      if (!owns(e)) return;
      if (inside(e.clientX, e.clientY)) release(); else cancel();
    });
    for (const type of ['pointercancel','pointerleave','lostpointercapture']) {
      node.addEventListener(type, e => { if (owns(e)) cancel(); });
    }
    node.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (!e.repeat) start(null, e.key);
    });
    node.addEventListener('keyup', e => {
      if (press?.node === node && press.key === e.key) release();
    });
    node.addEventListener('blur', () => { if (press?.node === node && press.key) cancel(); });
    // Assistive activation without a pointer. Never count the follow-up
    // compatibility click from a touch, canceled drag or held key.
    node.addEventListener('click', e => {
      if (e.isTrusted && e.detail === 0 && !press) run(idFor(), false);
    });
  }
  return { bind, shown, cancel };
}
