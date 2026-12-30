// Fullscreen is presentation, never a device lock. Play offers entry; parent controls retain exit.
export function isStandalone(win = globalThis.window, nav = globalThis.navigator) {
  return !!(nav?.standalone || win?.matchMedia?.('(display-mode: standalone)').matches);
}
export function fullscreenElement(doc = globalThis.document) { return doc?.fullscreenElement || doc?.webkitFullscreenElement || null; }
export async function enterFullscreen(doc = globalThis.document) {
  if (fullscreenElement(doc)) return { entered: true, reason: '' };
  const target = doc?.documentElement;
  const request = target?.requestFullscreen || target?.webkitRequestFullscreen;
  if (!request) return { entered: false, reason: 'unsupported' };
  try { await request.call(target); return { entered: !!fullscreenElement(doc), reason: '' }; }
  catch (_) { return { entered: false, reason: 'declined' }; }
}
export function isIpad(nav = globalThis.navigator) {
  return /iPad/i.test(nav?.userAgent || '') || (/Mac/i.test(nav?.platform || '') && nav?.maxTouchPoints > 1);
}

// iPadOS draws its own round exit (X) over the top-left corner of a page in
// element fullscreen (Balk saw it sit on the Piano's Home button). While that
// is showing, any control in that corner steps down below it.
export const IPAD_CORNER = 108;
export const IPAD_CORNER_DROP = 94; // matches the translate in css/child-targets.css
// Corner chrome only: a small control whose box starts in the corner, or one
// stacked right below it (Stories keeps "choose a story" under Home), so the
// whole little column steps down together and keeps its spacing.
export function cornerControl(rect, zone = IPAD_CORNER) {
  return rect.width > 1 && rect.width <= 130 && rect.height <= 130 && rect.right > 0 && rect.bottom > 0 &&
    rect.left < zone && rect.top < zone * 2.05;
}
// The new Valley's rooms keep the whole top line for the door and the sound button, and put
// her paper, paints and shutters right under it. There the door steps sideways, past the X,
// and stays on its own layer: nothing below it moves, and nothing can lie over it.
// Paint too: one step down, the door stood on her first crayon, and choosing white went home.
export const SIDE_ROOMS = new Set(['next-home', 'corner-shop', 'toy-till', 'cat-mystery', 'fire-rescue', 'kitten', 'story-room', 'day-book',
  'words-room', 'draw-along', 'caterpillar', 'draw-room', 'next-music', 'rangoli', 'ba-house', 'ba-roof', 'clinic', 'party', 'studio']);
export function topLineControl(rect) {
  return rect.width > 1 && rect.width <= 130 && rect.height <= 130 && rect.right > 0 && rect.bottom > 0 && rect.left < IPAD_CORNER * 2 && rect.top < 60;
}
export function watchIpadCorner({ doc = globalThis.document, win = globalThis.window, nav = globalThis.navigator } = {}) {
  if (!doc || !isIpad(nav)) return () => {};
  const html = doc.documentElement;
  let frame = 0, late = 0, observer = null;
  const mark = () => {
    frame = 0;
    if (html.dataset.ipadChrome !== 'fullscreen') return;
    for (const el of doc.querySelectorAll('button, a[href], [role="button"]')) {
      // Grown-ups reserves the corner in its sticky header. Moving individual
      // scrolling buttons can put a paper answer over the next question.
      if (el.closest('.rv-parent[data-screen="parent"]')) continue;
      const rect = el.getBoundingClientRect();
      if (SIDE_ROOMS.has(el.closest('.screen')?.dataset.screen)) {
        const by = el.classList.contains('steps-aside') ? IPAD_CORNER_DROP : 0;
        const own = { left: rect.left - by, right: rect.right - by, width: rect.width, height: rect.height, top: rect.top, bottom: rect.bottom };
        el.classList.toggle('steps-aside', topLineControl(own) && !el.parentElement?.closest('button, .steps-aside'));
        continue;
      }
      if (el.classList.contains('in-ipad-corner')) {
        // Re-check where it would sit without the step (late styles can move it).
        const home = { left: rect.left, right: rect.right, width: rect.width, height: rect.height,
          top: rect.top - IPAD_CORNER_DROP, bottom: rect.bottom - IPAD_CORNER_DROP };
        if (!cornerControl(home)) el.classList.remove('in-ipad-corner');
        continue;
      }
      if (!cornerControl(rect)) continue;
      el.classList.add('in-ipad-corner');
      // A top bar that is its own layer must sit above the scene below it, or the
      // stepped-down control would slide under the scene (Garden, Meadow).
      for (let up = el.parentElement; up && up !== doc.body && !up.matches('.screen'); up = up.parentElement) {
        if (win.getComputedStyle(up).zIndex !== 'auto' && up.getBoundingClientRect().height < win.innerHeight * .3) up.classList.add('lifts-ipad-corner');
      }
    }
  };
  const schedule = () => {
    if (!frame) frame = win.requestAnimationFrame(mark);
    // A screen's own stylesheet can arrive after its buttons; look once more.
    win.clearTimeout(late);
    late = win.setTimeout(() => { if (!frame) frame = win.requestAnimationFrame(mark); }, 450);
  };
  const sync = () => {
    const on = !!fullscreenElement(doc);
    if (on) html.dataset.ipadChrome = 'fullscreen';
    else delete html.dataset.ipadChrome;
    if (on && !observer && win.MutationObserver) {
      observer = new win.MutationObserver(schedule);
      observer.observe(doc.body, { childList: true, subtree: true });
    } else if (!on && observer) { observer.disconnect(); observer = null; }
    if (!on) for (const el of doc.querySelectorAll('.in-ipad-corner, .lifts-ipad-corner, .steps-aside')) el.classList.remove('in-ipad-corner', 'lifts-ipad-corner', 'steps-aside');
    schedule();
  };
  doc.addEventListener('fullscreenchange', sync);
  doc.addEventListener('webkitfullscreenchange', sync);
  sync();
  return () => {
    doc.removeEventListener('fullscreenchange', sync);
    doc.removeEventListener('webkitfullscreenchange', sync);
    observer?.disconnect();
  };
}

export async function exitFullscreen(doc = globalThis.document) {
  if (!fullscreenElement(doc)) return { exited: true, reason: '' };
  const exit = doc?.exitFullscreen || doc?.webkitExitFullscreen;
  if (!exit) return { exited: false, reason: 'unsupported' };
  try {
    await exit.call(doc);
    const exited = !fullscreenElement(doc);
    return { exited, reason: exited ? '' : 'unchanged' };
  } catch (_) { return { exited: !fullscreenElement(doc), reason: fullscreenElement(doc) ? 'declined' : '' }; }
}
