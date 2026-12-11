// Inside rayna/endings-word.html: one written word's funny ending, played by the game's
// own word result scene (js/world/word-alive.js mountArrival, js/world/word-friend.js,
// js/world/drawing-gag.js) on the meadow as she sees it, at the size of her iPad. The
// funny endings page (js/parent/endings-gallery.js) holds this page in a frame, scales
// it to fit, and calls window.endingsWordScene.show(entry) with an entry from
// js/parent/endings-words.js.
//
// Nothing here is saved: the ending to play is handed in (claimGag), where the game's
// meadow would pick one and record it in her seen list (js/state/drawing-gags.js), and
// the page's import map swaps the game's storage modules for in-memory stand-ins.
// Her written word is a stand-in too: the game's own letter guides, a little wobbly, in
// the meadow's inks, since her letters live only on her iPad.
import { mountArrival } from '../world/word-alive.js';
import { wordGagsFor } from '../data/drawing-gags.js';
import { GLYPHS } from '../data/letters.js';
import speech from '../audio/speech.js';
import sfx from '../audio/sfx.js';
import { artFile } from './endings-art.js';

/** The meadow's letter inks, in its order (js/world/screens/meadow.js meadowInks;
 * tests/endings-gallery.test.js keeps them in step). */
export const INKS = ['#873860', '#146d71', '#aa541c', '#494da2', '#287845', '#a33d47'];

const sceneRoot = document.getElementById('scene');
const background = sceneRoot.querySelector('.ep-ws-bg');
const unicorn = sceneRoot.querySelector('.meadow-unicorn img');
const stage = sceneRoot.querySelector('.meadow-stage');

// ------------------------------------------------------------------ her word, stood in for

const NS = 'http://www.w3.org/2000/svg';
let sampler = null;
function sample(d, step = 2.2) {
  if (!sampler) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    Object.assign(svg.style, { position: 'absolute', width: '0', height: '0', overflow: 'hidden' });
    document.body.append(svg);
    sampler = document.createElementNS(NS, 'path');
    svg.append(sampler);
  }
  sampler.setAttribute('d', d);
  const length = sampler.getTotalLength();
  const n = Math.max(2, Math.ceil(length / step));
  const out = [];
  for (let i = 0; i <= n; i++) { const p = sampler.getPointAtLength(length * i / n); out.push({ x: p.x, y: p.y }); }
  return out;
}
const wobble = (stroke, seed, a = 1.4) => stroke.map((p, i) => ({ x: p.x + a * Math.sin(i * .29 + seed), y: p.y + a * Math.cos(i * .23 + seed * 1.7) }));

// As the meadow draws her saved letters (meadow.js drawInk): a soft shadow line under
// the ink line, both in 100 x 100 glyph space, centred in the letter's box.
function drawLetter(canvas, strokes, color) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || 60, h = canvas.clientHeight || 60;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const k = Math.min(w, h) / 100, ox = (w - 100 * k) / 2, oy = (h - 100 * k) / 2;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const stroke of strokes) {
    if (stroke.length < 2) continue;
    const path = () => { ctx.beginPath(); ctx.moveTo(ox + stroke[0].x * k, oy + stroke[0].y * k); for (const p of stroke.slice(1)) ctx.lineTo(ox + p.x * k, oy + p.y * k); ctx.stroke(); };
    ctx.lineWidth = Math.max(3, 12 * k); ctx.strokeStyle = 'rgba(74, 59, 52, 0.34)'; path();
    ctx.lineWidth = Math.max(2, 8 * k); ctx.strokeStyle = color; path();
  }
}
function writtenWord(word) {
  const label = document.createElement('div');
  label.className = 'meadow-ink-label meadow-ink-label--result';
  label.dataset.word = word;
  const letters = [...word].map((char, i) => {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    label.append(canvas);
    const strokes = (GLYPHS[char]?.strokes || []).map((d, j) => wobble(sample(d), i * 3 + j));
    return { canvas, strokes, color: INKS[(word.charCodeAt(0) + i) % INKS.length] };
  });
  const draw = () => { for (const l of letters) if (l.canvas.isConnected) drawLetter(l.canvas, l.strokes, l.color); };
  return { label, draw };
}

// ------------------------------------------------------------------ the scene

let current = null;

function stop() {
  const run = current;
  current = null;
  if (!run) return;
  run.on = false;
  try { run.arrival?.destroy(); } catch { /* gone */ }
  stage.replaceChildren();
}

function untilDone(run, ms) {
  return new Promise(resolve => {
    const started = performance.now();
    const tick = () => {
      if (!run.on) return resolve(false);
      if (stage.querySelector('.bridge-gag')?.dataset.phase === 'done') return resolve(true);
      if (performance.now() - started > ms) return resolve(false);
      setTimeout(tick, 80);
    };
    tick();
  });
}

/**
 * Play one ending. live: motion, sounds and the word said aloud, as she gets it;
 * otherwise the still (no motion, silent) of where it ends. quick: straight to the
 * joke (no word said, the picture's own entrance skipped).
 * Returns { done: Promise<boolean> (true once the ending has finished), stop() }.
 */
function show({ word, gagId, art, baseArt, background: scene = {}, unicorn: unicornArt = 'characters/unicorn_cheer', winter = false, live = false, quick = false } = {}) {
  stop();
  const run = { on: true, arrival: null };
  current = run;
  document.documentElement.classList.toggle('reduced-motion', !live);
  const gag = wordGagsFor(word).find(g => g.id === gagId) || null;
  const done = (async () => {
    // Its picture for that day (Halloween's own, else the plain one), as the meadow
    // falls back from the seasonal picture to the plain one.
    const [pictureSrc, sceneSrc, unicornSrc] = await Promise.all([artFile(art, baseArt !== art ? baseArt : null),
      scene.url || artFile(scene.key), artFile(unicornArt, 'characters/unicorn_cheer')]);
    if (!run.on) return false;
    if (sceneSrc) background.src = sceneSrc;
    if (unicornSrc && !unicorn.src.endsWith(unicornSrc)) unicorn.src = unicornSrc;
    const picture = new Image();
    picture.alt = ''; picture.draggable = false;
    picture.src = pictureSrc;
    const ink = writtenWord(word);
    run.arrival = mountArrival({
      word, picture, ink: ink.label, winter, edition: 0, snapshots: null, labels: {}, plays: {}, fresh: true,
      // quick ("Start at the joke"): the picture is already standing there, silent, and
      // the person walks in at once; the ending itself still moves and sounds.
      reduced: () => !live || quick, active: () => run.on && current === run,
      sound: live && !quick ? name => sfx.play(name) : () => {},
      inkLabel: () => writtenWord(word).label, speak: () => {},
      // The ending he chose, where the meadow would pick one and save it to her seen list.
      claimGag: async () => gag,
    });
    stage.append(run.arrival.element);
    // As the meadow does: the word is said as the picture comes in, and the ending
    // waits for the line to finish.
    if (live && !quick) void speech.word(word);
    run.arrival.enter();
    requestAnimationFrame(() => { if (run.on) ink.draw(); });
    return untilDone(run, live ? 20000 : 12000);
  })().catch(() => false);
  return { done, stop: () => { if (current === run) stop(); } };
}

window.endingsWordScene = { show, stop };
window.dispatchEvent(new Event('endings-word-scene-ready'));
