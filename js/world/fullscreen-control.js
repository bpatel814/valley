// One full-screen button, on every play screen. Balk, Dec 8: "the full screen
// button should be visible on every screen in the Valley and the piano."
// Screens place their own sound button differently (and shrink it while she
// draws), so this single control lives outside the screens and sits beside
// whichever sound button is showing.
import bus from './bus.js';
import sfx from '../audio/sfx.js';
import { iconSVG, tapify, current } from './router.js';
import { enterFullscreen, fullscreenElement, isStandalone } from '../engine/immersive.js';

// The grown-up corner and Mama's break keep their own worded full-screen controls.
const OWN_CONTROL = new Set(['parent', 'mama-break']);
const GAP = 10;

export function fullscreenSupported(doc = globalThis.document) {
  const el = doc?.documentElement;
  return !!(el?.requestFullscreen || el?.webkitRequestFullscreen);
}

// Where the button goes: on the inner side of the sound button, same size, same line. If another
// control already stands there, it tucks under the sound button instead, then lower down that same
// edge, and only then steps past whatever is in the way. Balk wants it on every screen, so a bit of
// `paper` (a canvas she draws on) moves it but never sends it away; another control does.
export function placeBeside(mute, viewportWidth, others = [], gap = GAP, papers = []) {
  if (!mute || mute.width < 2 || mute.height < 2) return null;
  const size = Math.max(44, Math.round(Math.min(mute.width, mute.height)));
  const onRight = mute.left + mute.width / 2 >= viewportWidth / 2;
  const over = (list, left, top) => list.find(r => r.width > 1 && r.height > 1 &&
    r.left < left + size && r.left + r.width > left && r.top < top + size && r.top + r.height > top);
  const top = Math.round(mute.top);
  const beside = { left: Math.round(onRight ? mute.left - gap - size : mute.left + mute.width + gap), top, size };
  const under = { left: Math.round(mute.left + (mute.width - size) / 2), top: Math.round(mute.top + mute.height + gap), size };
  // A card may reach a few pixels under the sound button: hug the edge of the screen instead.
  const edge = { ...under, left: onRight ? Math.max(under.left, viewportWidth - size - 6) : Math.min(under.left, 6) };
  const near = [beside, under, edge], all = [...others, ...papers];
  const free = near.find(at => !over(all, at.left, at.top)); if (free) return free;
  // Something small stands under the sound button (Undo): under that one, still at the same edge.
  let low = under.top; for (let tries = 0; tries < 3; tries++) { const hit = over(all, edge.left, low); if (!hit) return { left: edge.left, top: low, size }; low = Math.round(hit.top + hit.height + gap); if (low > mute.top + mute.height * 4.5) break; }
  if (papers.length) { const onPaper = near.find(at => !over(others, at.left, at.top)); if (onPaper) return onPaper; }
  let left = beside.left;
  for (let tries = 0; tries < 12; tries++) {
    const hit = over(others, left, top);
    if (!hit) return left >= 0 && left + size <= viewportWidth ? { left, top, size } : null;
    left = Math.round(onRight ? hit.left - gap - size : hit.left + hit.width + gap);
  }
  return null; // no room for it: better away than on top of her way home
}

export function mountFullscreenControl({ doc = globalThis.document, win = globalThis.window, nav = globalThis.navigator } = {}) {
  // An iPhone has no element fullscreen, and a Home Screen copy is already full screen.
  if (!fullscreenSupported(doc) || isStandalone(win, nav)) return null;
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'btn btn--sky fullscreen-toggle';
  tapify(button);
  const paint = () => {
    button.innerHTML = iconSVG('fullscreen');
    button.setAttribute('aria-label', 'Full screen');
    button.title = 'Full screen';
  };
  const place = () => {
    queued = 0;
    const app = doc.getElementById('app');
    const screen = current();
    // It only ever offers the way in. Once she is in full screen it steps away,
    // so a stray finger beside the sound button cannot drop her out (Balk, Dec 8:
    // "a lot of other actions are taking us out of full screen mode. Mainly on
    // the right."). The way out stays with the iPad's own X and the grown-up corner.
    const blocked = !screen || OWN_CONTROL.has(screen) || app?.hasAttribute('inert') || !!fullscreenElement(doc);
    const mutes = blocked ? [] : [...(app?.querySelectorAll('.screen:not(.is-leaving) .mute') || [])];
    const muteEl = mutes.find(el => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < win.innerHeight; });
    const mute = muteEl?.getBoundingClientRect();
    // Other controls: never on top of one. A canvas as big as the screen is the room itself, not paper in it.
    const W = win.innerWidth, H = win.innerHeight, boxes = sel => mute ? [...app.querySelectorAll('.screen:not(.is-leaving) :is(' + sel + ')')]
      .filter(el => el !== muteEl && !el.hidden && (el.classList?.contains('ss-teller') || win.getComputedStyle(el).pointerEvents !== 'none'))
      .map(el => el.getBoundingClientRect()) : [];
    const papers = boxes('canvas').filter(r => r.width * r.height < W * H * .7);
    const spot = mute ? placeBeside(mute, W, boxes('button, [role="button"], .ss-teller'), GAP, papers)
      : blocked ? null : { left: win.innerWidth - 18 - 64, top: 18, size: 64 };
    button.hidden = !spot;
    if (!spot) return;
    button.style.left = spot.left + 'px';
    button.style.top = spot.top + 'px';
    button.style.width = button.style.height = spot.size + 'px';
  };
  let queued = 0, settle = 0;
  // Look once more when things have come to rest: a paper turning over is in the way only for a moment.
  const later = () => { if (!queued) queued = win.requestAnimationFrame(place); win.clearTimeout?.(settle); settle = win.setTimeout?.(place, 800) || 0; };
  button.addEventListener('click', async () => {
    try { sfx.play('tap'); } catch (_) {}
    if (!fullscreenElement(doc)) await enterFullscreen(doc);
    paint(); later();
  });
  const onChange = () => { paint(); later(); };
  doc.addEventListener('fullscreenchange', onChange);
  doc.addEventListener('webkitfullscreenchange', onChange);
  win.addEventListener('resize', later);
  const offEnter = bus.on('screen:enter', later);
  const offLeave = bus.on('screen:leave', later);
  // Screens move or resize their sound button in place (drawing mode, a chooser opening).
  const app = doc.getElementById('app');
  const watcher = typeof MutationObserver === 'function' && app ? new MutationObserver(later) : null;
  watcher?.observe(app, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'inert'] });
  paint();
  doc.body.append(button);
  place();
  return {
    button,
    destroy() {
      doc.removeEventListener('fullscreenchange', onChange);
      doc.removeEventListener('webkitfullscreenchange', onChange);
      win.removeEventListener('resize', later);
      offEnter?.(); offLeave?.(); watcher?.disconnect();
      if (queued) win.cancelAnimationFrame(queued);
      win.clearTimeout?.(settle);
      button.remove();
    },
  };
}
