// The kite roof's own sounds, synthesized like js/audio/sfx.js and played through its
// AudioContext, mute and effects slider, on a soft-clipped chain of their own so this
// screen never edits the shared sound file. Measured levels are in the run folder's
// listening page (runs\r6_uttarayan\sounds.html).

import { effectsGain, ensure, isMuted } from '../audio/sfx.js';

const CEILING = 0.25;  // the same -12 dBFS ceiling as every other effect
let chain = null;

function tanh(n = 1024) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = Math.tanh(2 * ((i / (n - 1)) * 2 - 1));
  return c;
}

function outFor(ctx) {
  if (chain?.ctx === ctx) return chain;
  const ceiling = ctx.createGain();
  ceiling.connect(ctx.destination);
  const shaper = ctx.createWaveShaper();
  shaper.curve = tanh();
  shaper.connect(ceiling);
  const input = ctx.createGain();
  input.gain.value = 0.5;
  input.connect(shaper);
  chain = { ctx, input, ceiling };
  return chain;
}

function tone(ctx, out, { type = 'sine', f0, f1, t0, dur, peak, attack = 0.004 }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(out);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

let noise = null;
function noiseBuffer(ctx) {
  if (noise?.sampleRate === ctx.sampleRate) return noise;
  noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
  const d = noise.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 2147483647) * 2 - 1; }
  return noise;
}

function hiss(ctx, out, { t0, dur, center, sweepTo, q = 1, peak, attack = 0.003 }) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuffer(ctx);
  f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(center, t0);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t0); src.stop(t0 + dur + 0.02);
}

export const KITE_SOUNDS = {
  // Dada counting: a soft wooden tock, the same every beat.
  tick(ctx, out, t) {
    tone(ctx, out, { type: 'triangle', f0: 980, f1: 720, t0: t, dur: 0.09, peak: 0.42, attack: 0.002 });
    hiss(ctx, out, { t0: t, dur: 0.02, center: 3200, q: 1.2, peak: 0.25, attack: 0.001 });
  },
  // "Pull!": the ring shines. Two bright bell partials, no rise, so it reads as now.
  shine(ctx, out, t) {
    tone(ctx, out, { f0: 1568, t0: t, dur: 0.5, peak: 0.3, attack: 0.002 });
    tone(ctx, out, { f0: 2350, t0: t, dur: 0.3, peak: 0.12, attack: 0.002 });
  },
  // Her tug on the string: a quick taut twang.
  tug(ctx, out, t) {
    tone(ctx, out, { type: 'triangle', f0: 760, f1: 1180, t0: t, dur: 0.16, peak: 0.45, attack: 0.002 });
    hiss(ctx, out, { t0: t, dur: 0.12, center: 1400, sweepTo: 3600, q: 1.4, peak: 0.3, attack: 0.002 });
  },
  // The neighbour's string snaps: a sharp tick and a falling paper whistle.
  snap(ctx, out, t) {
    hiss(ctx, out, { t0: t, dur: 0.035, center: 4200, q: 1.1, peak: 0.7, attack: 0.001 });
    tone(ctx, out, { f0: 1900, f1: 700, t0: t + 0.03, dur: 0.55, peak: 0.16, attack: 0.01 });
  },
  // Too early: the strings rub. Low and soft, never a "wrong" buzzer.
  rub(ctx, out, t) {
    hiss(ctx, out, { t0: t, dur: 0.22, center: 900, sweepTo: 1300, q: 2, peak: 0.28, attack: 0.02 });
  },
  // The kite slips free: a rising breath of wind.
  slip(ctx, out, t) {
    hiss(ctx, out, { t0: t, dur: 0.45, center: 500, sweepTo: 2400, q: 1.3, peak: 0.3, attack: 0.04 });
  },
  // A kite caught in her hand or a relative's: paper crumple.
  catch(ctx, out, t) {
    [0, 0.05, 0.11].forEach((d, i) => hiss(ctx, out, { t0: t + d, dur: 0.05, center: 2600 + i * 500, q: 1.3, peak: 0.42 - i * 0.08, attack: 0.002 }));
  },
  // One click of the firki's ratchet per quarter turn.
  reel(ctx, out, t) {
    tone(ctx, out, { type: 'triangle', f0: 1250, f1: 900, t0: t, dur: 0.04, peak: 0.3, attack: 0.001 });
    hiss(ctx, out, { t0: t, dur: 0.015, center: 5200, q: 1.5, peak: 0.22, attack: 0.001 });
  },
  // Hung on the line: a little wooden peg.
  peg(ctx, out, t) {
    tone(ctx, out, { type: 'triangle', f0: 880, f1: 600, t0: t, dur: 0.07, peak: 0.35, attack: 0.001 });
    tone(ctx, out, { f0: 2640, t0: t, dur: 0.08, peak: 0.08, attack: 0.001 });
  },
};

// Per-sound trim, measured through this chain at the default sliders (OfflineAudioContext,
// listening page in the run folder): strikes land near -18 dBFS like the rest of the game's
// effects, the winding click and the peg a little under, the soft rub and slip lower still.
const TRIM = { tick: 3, shine: 3.1, tug: 2.7, snap: 2.8, catch: 4.2, reel: 2.2, peg: 2.4, rub: 7.5, slip: 6 };

function play(name, ctx, out, t) {
  const trim = ctx.createGain();
  trim.gain.value = TRIM[name] || 1;
  trim.connect(out);
  KITE_SOUNDS[name](ctx, trim, t);
  setTimeout(() => { try { trim.disconnect(); } catch { /* gone */ } }, 3000);
}

/** Render one sound into any context (the listening page measures with this). */
export function renderKiteSound(name, ctx, out, t = 0) {
  if (KITE_SOUNDS[name]) play(name, ctx, out, t);
}

export function kiteSound(name) {
  try {
    if (isMuted() || effectsGain() === 0 || (typeof document !== 'undefined' && document.hidden)) return;
    const ctx = ensure();
    if (!ctx || ctx.state !== 'running' || !KITE_SOUNDS[name]) return;
    const c = outFor(ctx);
    c.ceiling.gain.value = CEILING * effectsGain();
    play(name, ctx, c.input, ctx.currentTime + 0.002);
  } catch { /* a sound must never break the roof */ }
}
