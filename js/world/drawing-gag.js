// Her drawing comes alive first. Wait for praise to finish, bring on the family
// and play the joke. Hold the last picture. A tap repeats just the joke.
//
// Paintings only (assets/art/final/gags/plays/...); her drawing is her own painted PNG,
// cut to its edges. Effects follow the action, including delayed answers.
import sfx from '../audio/sfx.js';
import speech from '../audio/speech.js';
import { preparePlay, performPlay } from './picture-play.js';
import { endingReplays } from './ending-replays.js';

const FIRST_PLAY_MS = 1100;
const DRESS_MS = 1700;            // drawing-alive.js: a dressed drawing turns painted first
const SPEECH_WAIT_MS = 7000;      // never wait on a stuck line longer than this

const reducedMotion = () => document.documentElement?.classList.contains('reduced-motion')
  || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Her painted drawing cut to its own edges: { src, x, y, w, h, size } in PNG pixels. */
export async function cropDrawing(png) {
  if (typeof png !== 'string' || !png.startsWith('data:image/png')) return null;
  const image = new Image();
  image.src = png;
  try { await image.decode(); } catch { return null; }
  const size = image.naturalWidth || 512, tall = image.naturalHeight || size;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = tall;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0);
  let data;
  try { data = ctx.getImageData(0, 0, size, tall).data; } catch { return null; }
  let x0 = size, y0 = tall, x1 = -1, y1 = -1;
  for (let y = 0; y < tall; y++) {
    for (let x = 0; x < size; x++) {
      if (data[(y * size + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  if (x1 < x0 || y1 < y0) return null;
  const pad = 3;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(size - 1, x1 + pad); y1 = Math.min(tall - 1, y1 + pad);
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  out.getContext('2d').drawImage(canvas, x0, y0, w, h, 0, 0, w, h);
  return { src: out.toDataURL('image/png'), x: x0, y: y0, w, h, size, tall };
}

/** A painted picture (the word she wrote, as the game paints it) as a PNG her
 * drawing's own code can cut and fly, or null if it will not load. */
export async function paintedPng(src) {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
  const image = await loadPicture(src);
  if (!image?.naturalWidth) return null;
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0);
  try { return canvas.toDataURL('image/png'); } catch { return null; }
}

function loadPicture(src) {
  const image = new Image();
  image.decoding = 'async';
  image.src = src;
  return image.decode().then(() => image, () => null);
}

// Keep the living drawing and praise until *all* of the new art is ready.
export function playDrawingGag({ stage, preview, gag, png, dressed = false, freeze = () => {},
  startAfter = null, speaking = () => speech.isSpeaking(), source = null, still = false }) {
  let on = true, timer;
  const alive = () => on && stage.isConnected;
  const replays = endingReplays(() => alive() && stage.dataset.phase === 'done');
  const wait = ms => new Promise(resolve => { timer = setTimeout(resolve, ms); });
  stage.classList.add('bridge-gag');
  Object.assign(stage.style, { position:'absolute', pointerEvents:'none', zIndex:1, touchAction:'manipulation' });
  Object.assign(stage.dataset, { gag:gag.id, phase:'waiting' });
  stage.setAttribute('aria-hidden','true');
  const quiet = still || reducedMotion();
  async function run() {
    const [crop, images] = await Promise.all([cropDrawing(png), preparePlay(gag.play),
      wait(startAfter ?? (quiet ? 600 : (dressed ? DRESS_MS : 0) + FIRST_PLAY_MS + 250))]);
    if (!alive() || !crop || !images) return;
    const art = await loadPicture(crop.src);
    if (!art) return;
    for (let waited = 0; speaking() && waited < SPEECH_WAIT_MS && alive(); waited += 150) await wait(150);
    if (!still) await wait(200);
    if (!alive()) return;
    // The bridge's replay surface follows the paper in CSS even after a rotation.
    // Word and review layouts still measure their own ink.
    if (!stage.parentElement.classList.contains('bridge-reward')) {
      const box = preview.getBoundingClientRect(), host = stage.parentElement.getBoundingClientRect();
      Object.assign(stage.style,{ left:box.left-host.left+'px', top:box.top-host.top+'px', width:box.width+'px', height:box.height+'px' });
    }
    const ink = source || preview.querySelector('.bridge-preview-ink');
    const letterIndex = gag.letter ?? (gag.play === 'cat' ? 0 : 1);
    const letter = source && stage.parentElement.querySelectorAll('.word-alive__ink canvas')[letterIndex];
    if (source && !letter) return;
    freeze();
    if (ink) ink.style.visibility = 'hidden';
    async function act() {
      if (!alive() || ['act','again'].includes(stage.dataset.phase)) return;
      stage.dataset.phase = stage.dataset.phase === 'done' ? 'again' : 'act';
      await performPlay({ stage, play:gag.play, images, art, letter, alive, still:quiet, sound:key => sfx.play(key, 'ending') });
      if (alive()) stage.dataset.phase = 'done';
    }
    await act();
    if (!alive() || still) return;
    stage.classList.add('is-ready');
    Object.assign(stage.style,{ pointerEvents:'auto', cursor:'pointer' });
    stage.removeAttribute('aria-hidden');
    stage.setAttribute('role', 'button');
    stage.setAttribute('aria-label', 'Play again: ' + gag.title);
    stage.tabIndex = 0;
    if (preview.tagName === 'BUTTON') preview.disabled = true;
    replays.shown(gag.id);
    replays.bind(stage, () => gag.id, act);
  }
  void run().catch(() => { /* A missing picture must never break a reward. */ });
  return () => { on = false; clearTimeout(timer); replays.cancel(); };
}
export default { playDrawingGag, cropDrawing };
