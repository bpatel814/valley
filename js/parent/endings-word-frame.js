// The funny endings page's little screen for a written word's ending: a frame holding
// rayna/endings-word.html at her iPad's size (1180 x 820), scaled to fit. The word
// result scene is laid out in screen units (vw, vh, landscape or upright), so only a
// screen of her iPad's own size lays it out as she sees it, on any phone.
// Its sounds come back through this page (js/parent/endings-sandbox/sfx.js), which
// holds the game's sound and speech for it.
import * as sfxModule from '../audio/sfx.js';
import * as speechModule from '../audio/speech.js';

export const IPAD = { w: 1180, h: 820 };
const PAGE = 'rayna/endings-word.html';

/** Lend the page's sound to the frames. Call once, before the first frame. */
export function shareAudio() {
  window.__endingsAudio = { sfx: sfxModule, speech: speechModule };
}

/**
 * A new little screen. live: the player's (taps reach the scene, to see the silly part
 * again); otherwise a still for a card (no taps, out of the tab order).
 * Returns { element, play(entry, options) -> Promise<boolean done>, stop() }.
 */
export function wordFrame({ live = false, title = 'A written word’s funny ending' } = {}) {
  const screen = document.createElement('div');
  screen.className = 'ep-screen ep-screen--words';
  const frame = document.createElement('iframe');
  frame.className = 'ep-word-frame';
  frame.width = String(IPAD.w); frame.height = String(IPAD.h);
  frame.setAttribute('scrolling', 'no');
  frame.title = title;
  if (!live) { frame.tabIndex = -1; frame.setAttribute('aria-hidden', 'true'); }
  frame.src = new URL(PAGE, document.baseURI).href;
  screen.append(frame);
  const fit = () => { const width = screen.clientWidth; if (width) frame.style.transform = `scale(${width / IPAD.w})`; };
  const watcher = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
  watcher?.observe(screen);
  requestAnimationFrame(fit);
  const ready = new Promise(resolve => {
    const api = () => { try { return frame.contentWindow?.endingsWordScene || null; } catch { return null; } };
    const settle = () => { const found = api(); if (found) return resolve(found); frame.contentWindow?.addEventListener?.('endings-word-scene-ready', () => resolve(api()), { once: true }); setTimeout(() => resolve(api()), 8000); };
    frame.addEventListener('load', settle, { once: true });
  });
  let run = null, stopped = false;
  return {
    element: screen,
    async play(entry, { quick = false } = {}) {
      const scene = await ready;
      if (stopped || !scene) return false;
      run = scene.show({ word: entry.word, gagId: entry.gag.id, art: entry.art, baseArt: entry.baseArt, background: entry.background, unicorn: entry.unicorn, winter: entry.winter, live, quick });
      return run.done;
    },
    stop() {
      stopped = true;
      watcher?.disconnect();
      try { run?.stop(); } catch { /* the frame is gone */ }
    },
  };
}
