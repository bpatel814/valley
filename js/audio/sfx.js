// sfx.js - every sound effect, synthesized in WebAudio. No files, no samples.
//
// Bible rules: soft and short, peak -12 dBFS, never above voice, nothing that startles,
// no "wrong" sound anywhere. One shared AudioContext (created lazily on the first user
// gesture via unlock(); music.js borrows it), everything summed through a soft clipper
// so the output is mathematically incapable of passing -12 dBFS, however many sounds
// land in the same millisecond.
//
// Measured (OfflineAudioContext render, see the lane report): one sound -14.3 to -17.1
// dBFS, pen scratch at full speed -21.0, a three-sound celebration -12.6, all eight at
// once -12.4. Music sits at -20 and voice above both.

import bus from "../world/bus.js";
import * as settingsMod from "../state/settings.js";

const S = () => settingsMod.settings || settingsMod.default || settingsMod;
const currentSettings = () => {
  try { const g = S().get; return (g && g()) || {}; } catch { return {}; }
};

function clamp01(n, dflt) {
  const v = Number(n);
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : dflt;
}

// Volume contract (shared with music.js and speech.js): settings.volume is the master
// slider (default 0.8), settings.effectsVolume is this category's slider (default 0.7).
// Effective gain is always master * category, clamped, with a safe default when the
// settings module (owned elsewhere) has not populated these keys yet.
/** The effects category multiplier right now, 0..1. Exported for tests. */
export function effectsGain(s) {
  s = s || currentSettings();
  return clamp01(s.volume, 0.8) * clamp01(s.effectsVolume, 0.7);
}

const MASTER_GAIN = 0.25; // -12 dBFS peak at full (1.0) effects gain
const AC = typeof window !== "undefined"
  ? (window.AudioContext || window.webkitAudioContext)
  : null;

// out(u) = tanh(2u) for u in [-1, 1]: the WaveShaper's input range maps to +/- 2 of
// signal, and |out| < 1 always.
function tanhCurve(n = 2048) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(2 * u);
  }
  return c;
}

let ctx = null;
let master = null;   // sum -> soft clip -> ceiling -> destination
let limiter = null;
let ceiling = null;
let muted = false;
let noiseBuf = null;
let pinkBuf = null;

// ------------------------------------------------------------------ context

/** Create (or resume) the shared AudioContext. Safe to call many times. */
export function unlock() {
  if (!AC) return null;
  if (!ctx) {
    try { ctx = new AC({ latencyHint: "interactive" }); } catch { return null; }
    // Master chain: sum -> soft clip -> ceiling.
    // Not a DynamicsCompressorNode: Chrome's adds its own makeup gain, so cascading one
    // actually raises the peak (measured). A tanh shaper is arithmetic, not a guess:
    // out = MASTER_GAIN * tanh(sum), so the output can never exceed -12 dBFS, a single
    // sound sits near -15, and three at once land just under the ceiling instead of
    // stacking to -7. Below about half scale tanh is linear, so nothing is coloured.
    ceiling = ctx.createGain();
    ceiling.connect(ctx.destination);
    applyCeiling(0);

    limiter = ctx.createWaveShaper();
    limiter.curve = tanhCurve();
    limiter.oversample = "2x";
    limiter.connect(ceiling);

    master = ctx.createGain();
    master.gain.value = 0.5;   // the shaper's input range is [-1, 1] = [-2, 2] of signal
    master.connect(limiter);
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  syncMuteFromSettings();
  return ctx;
}

/** The shared AudioContext, or null before unlock(). music.js uses this. */
export function context() {
  return ctx;
}

/** Ensure the context exists and is running; returns it or null. */
export function ensure() {
  return unlock();
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) {
      // A hidden tab (or the parent stepping away) must never leave a sound playing
      // silently in the background: cut the loop and suspend the context outright.
      stopScratch();
      try { ctx.suspend(); } catch { /* fine */ }
    } else if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
  });
}

// ------------------------------------------------------------------ mute and volume

/** Ramp the ceiling to the current mute/volume state. seconds=0 jumps immediately. */
function applyCeiling(seconds) {
  if (!ceiling || !ctx) return;
  const target = muted ? 0 : MASTER_GAIN * effectsGain();
  const t = ctx.currentTime;
  ceiling.gain.cancelScheduledValues(t);
  ceiling.gain.setValueAtTime(ceiling.gain.value, t);
  if (seconds > 0) ceiling.gain.linearRampToValueAtTime(target, t + seconds);
  else ceiling.gain.setValueAtTime(target, t);
}

export function setMuted(v) {
  explicitMute = true;
  muted = !!v;
  applyCeiling(0.08);
  if (muted) stopScratch();
}

export function isMuted() { return muted; }

bus.on("mute:changed", (d) => {
  const v = typeof d === "boolean" ? d : d && (d.muted ?? d.value);
  setMuted(!!v);
});

// A volume slider move (settings.volume / settings.effectsVolume) must be heard right
// away, including mid-sound: ramp the shared ceiling, which every sound already runs
// through, so nothing needs to touch each voice individually.
bus.on("settings:changed", () => applyCeiling(0.08));

// Pick up a persisted mute once, at unlock. A later settings read must never undo a
// mute the child just tapped, so an explicit setMuted() or a bus event wins forever.
let explicitMute = false;
function syncMuteFromSettings() {
  if (explicitMute) {
    applyCeiling(0);
    return;
  }
  const s = currentSettings();
  if (s && typeof s.muted === "boolean") muted = !!s.muted;
  applyCeiling(0);
}

// ------------------------------------------------------------------ buffers

function noise() {
  if (noiseBuf) return noiseBuf;
  const n = Math.floor(ctx.sampleRate * 1.0);
  noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

// Paul Kellet's pink-noise filter: warmer than white, closer to paper fibre.
function pink() {
  if (pinkBuf) return pinkBuf;
  const n = Math.floor(ctx.sampleRate * 2.0);
  pinkBuf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = pinkBuf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.96900 * b2 + w * 0.1538520;
    b3 = 0.86650 * b3 + w * 0.3104856;
    b4 = 0.55000 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.0168980;
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return pinkBuf;
}

// ------------------------------------------------------------------ voice helpers

function env(gain, t0, peak, attack, decay) {
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(peak, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
}

function tone({ type = "sine", f0, f1, t0, dur, peak = 0.2, attack = 0.008, out }) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  env(g, t0, peak, attack, Math.max(0.02, dur - attack));
  o.connect(g).connect(out || master);
  o.start(t0);
  o.stop(t0 + dur + 0.06);
  return o;
}

function noiseBurst({ t0, dur, center, q = 1, peak = 0.15, type = "bandpass", sweepTo = null, buffer = null, out }) {
  const src = ctx.createBufferSource();
  src.buffer = buffer || noise();
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(center, t0);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t0 + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  env(g, t0, peak, Math.min(0.012, dur * 0.25), Math.max(0.02, dur));
  src.connect(f).connect(g).connect(out || master);
  src.start(t0);
  src.stop(t0 + dur + 0.08);
  return src;
}

// ------------------------------------------------------------------ the sounds

const NOTES = { C6: 1046.5, E6: 1318.51, G6: 1567.98, D5: 587.33, FS5: 739.99 };

// A voiced breath with a moving mouth resonance. A low-pass keeps the buzz rounded;
// changing the pitch and mouth opening independently gives the animals distinct calls.
function voiced(t, out, { pitch, vowel, dur, attack = 0.035, pulse = 0, level = 0.16 }) {
  const drift = variation();
  const voice = ctx.createOscillator();
  voice.type = "sawtooth";
  voice.frequency.setValueAtTime(pitch[0] * drift, t);
  voice.frequency.exponentialRampToValueAtTime(pitch[1] * drift, t + dur * 0.42);
  voice.frequency.exponentialRampToValueAtTime(pitch[2] * drift, t + dur);
  const mouth = ctx.createBiquadFilter();
  mouth.type = "lowpass";
  mouth.Q.value = 2;
  mouth.frequency.setValueAtTime(vowel[0] * drift, t);
  mouth.frequency.exponentialRampToValueAtTime(vowel[1] * drift, t + dur * 0.7);
  const breath = ctx.createGain();
  breath.gain.value = pulse ? 0.68 : 1;
  if (pulse) {
    const flutter = ctx.createOscillator(), depth = ctx.createGain();
    flutter.frequency.value = pulse * drift;
    depth.gain.value = 0.3;
    flutter.connect(depth).connect(breath.gain);
    flutter.start(t);
    flutter.stop(t + dur);
  }
  const envelope = ctx.createGain();
  envelope.gain.setValueAtTime(0, t);
  envelope.gain.linearRampToValueAtTime(level, t + attack);
  envelope.gain.exponentialRampToValueAtTime(level * 0.72, t + dur * 0.62);
  envelope.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  voice.connect(mouth).connect(breath).connect(envelope).connect(out);
  voice.start(t);
  voice.stop(t + dur);
}


function variation() { return 0.975 + Math.random() * 0.05; }

const SOUNDS = {
  jingle(t, out) {
    [784, 988, 1175].forEach((f0, i) => tone({ f0, t0: t + i * .105, dur: .31, peak: .11, attack: .014, out }));
  },
  doctor_heartbeat(t, out) {
    for (const start of [0, 0.57]) {
      tone({ f0: 145, f1: 78, t0: t + start, dur: 0.13, peak: 0.15, attack: 0.018, out });
      tone({ f0: 132, f1: 85, t0: t + start + 0.17, dur: 0.1, peak: 0.11, attack: 0.014, out });
    }
  },
  ding(t, out) {
    tone({ f0: 880, t0: t, dur: .78, peak: .16, attack: .012, out });
    tone({ f0: 2200, t0: t, dur: .2, peak: .026, out });
  },
  snow(t, out) {
    noiseBurst({ t0: t, dur: .48, center: 1600, sweepTo: 750, q: .65, peak: .13, buffer: pink(), out });
  },
  unwrap(t, out) {
    [.0, .11, .23].forEach((delay, i) => noiseBurst({ t0: t + delay, dur: .1 + .045 * i, center: 2600 - 330 * i, q: .8, peak: .18, out }));
  },
  crunch(t, out) {
    [0, .048].forEach(delay => noiseBurst({ t0: t + delay, dur: .081, center: 1450, sweepTo: 720, peak: .19, out }));
  },
  munch(t, out) {
    [0, .22].forEach(delay => {
      noiseBurst({ t0: t + delay, dur: .1, center: 830, peak: .17, out });
      tone({ f0: 350, f1: 209, t0: t + delay, dur: .14, peak: .055, out });
    });
  },
  sleigh(t, out) {
    [0, .13, .35, .49].forEach((delay, i) => tone({ f0: i % 2 ? 1175 : 988, t0: t + delay, dur: .2, peak: .10, out }));
    noiseBurst({ t0: t + .1, dur: .53, center: 860, sweepTo: 1500, peak: .13, buffer: pink(), out });
  },
  hoho(t, out) {
    [0, .22, .46].forEach((delay, i) => tone({ type: 'triangle', f0: 240 - i * 12, f1: 161, t0: t + delay, dur: .17, peak: .15, attack: .045, out }));
  },
  knock(t, out) {
    SOUNDS.halloween_knock(t, out, variation());
  },
  door(t, out) {
    voiced(t, out, { pitch: [84, 145, 116], vowel: [660, 990], pulse: 19, dur: 0.36 });
    tone({ f0: 290 * variation(), f1: 155, t0: t + 0.38, dur: 0.065, peak: 0.14, out });
  },
  giggle(t, out) {
    [0, 0.13, 0.25].forEach((delay, i) => {
      const f = 310 + i * 55;
      voiced(t + delay, out, { pitch: [f, f * 1.26, f * 0.92], vowel: [870, 1500], dur: 0.11, attack: 0.018 });
    });
  },
  cheer(t, out) {
    bus.emit("sfx:cheer", { end: t + 0.48 });
    voiced(t, out, { pitch: [305, 510, 475], vowel: [460, 1680], dur: 0.48, attack: 0.065 });
  },
  boing(t, out) {
    const p = variation();
    [0, 0.095, 0.18, 0.26].forEach((d, i) => {
      tone({ type: "triangle", f0: (145 + 35 * i) * p, f1: (620 - 75 * i) * p, t0: t + d, dur: 0.15, peak: 0.17 / (1 + i), out });
    });
  },
  kiss(t, out) {
    const p = variation();
    noiseBurst({ t0: t, dur: 0.09, center: 1000 * p, sweepTo: 2200 * p, q: 0.7, peak: 0.14, out });
    tone({ f0: 620 * p, f1: 290 * p, t0: t + 0.09, dur: 0.045, peak: 0.12, out });
  },
  snore(t, out) {
    voiced(t, out, { pitch: [90, 119, 95], vowel: [310, 560], pulse: 13, attack: 0.18, dur: 0.61 });
    noiseBurst({ t0: t + 0.58, dur: 0.32, center: 680, sweepTo: 320, q: 0.65, peak: 0.22, buffer: pink(), out });
  },
  meow(t, out) {
    voiced(t, out, { pitch: [365, 570, 265], vowel: [1480, 515], dur: 0.56, attack: 0.065 });
  },
  purr(t, out) {
    voiced(t, out, { pitch: [92, 98, 90], vowel: [250, 320], pulse: 26, dur: 0.88, attack: 0.13 });
  },
  woof(t, out) {
    voiced(t, out, { pitch: [180, 215, 87], vowel: [890, 305], dur: 0.20, attack: 0.02 });
    noiseBurst({ t0: t + 0.10, dur: 0.13, center: 650, sweepTo: 280, peak: 0.12, buffer: pink(), out });
  },
  moo(t, out) {
    voiced(t, out, { pitch: [108, 143, 91], vowel: [275, 480], dur: 0.94, attack: 0.15 });
  },
  oink(t, out) {
    voiced(t, out, { pitch: [142, 206, 128], vowel: [1200, 630], pulse: 35, dur: 0.19, attack: 0.023 });
    voiced(t + 0.24, out, { pitch: [155, 200, 118], vowel: [1050, 590], pulse: 37, dur: 0.15, attack: 0.025 });
  },
  beep(t, out) {
    const p = variation();
    [0, 0.19].forEach(delay => {
      [311, 392].forEach(f => tone({ type: "triangle", f0: f * p, t0: t + delay, dur: 0.16, peak: 0.095, attack: 0.024, out }));
    });
  },
  buzz(t, out) {
    voiced(t, out, { pitch: [198, 242, 181], vowel: [1400, 820], pulse: 48, dur: 0.53, attack: 0.07 });
  },
  splash(t, out) {
    const p = variation();
    noiseBurst({ t0: t, dur: 0.25, center: 1750 * p, sweepTo: 560 * p, q: 0.55, peak: 0.28, out });
    [0.085, 0.145, 0.22].forEach((d,i) => tone({ f0: (640 + 95 * i) * p, f1: (940 + 110 * i) * p, t0: t + d, dur: 0.055, peak: 0.09-i * 0.015, out }));
  },
  drip(t, out) {
    const p = variation();
    tone({ f0: 670 * p, f1: 1370 * p, t0: t, dur: 0.09, peak: 0.15, attack: 0.015, out });
  },
  bubble(t, out) {
    const p = variation();
    [0, 0.12, 0.265].forEach((d,i) => tone({ f0: (250 + 75 * i) * p, f1: (625 + 130 * i) * p, t0: t + d, dur: 0.095, peak: 0.14, out }));
  },
  rocket(t, out) {
    const p = variation();
    noiseBurst({ t0: t, dur: 0.62, center: 280 * p, sweepTo: 2000 * p, q: 0.75, peak: 0.30, out });
    voiced(t, out, { pitch: [110, 250, 755], vowel: [340, 1200], dur: 0.58, attack: 0.12, level: 0.10 });
    [880, 1108].forEach((f,i) => tone({ f0: f * p, t0: t + 0.55 + i * 0.09, dur: 0.18, peak: 0.10, out }));
  },
  twinkle(t, out) {
    const p = variation();
    [988, 1480, 1245].forEach((f,i) => {
      tone({ f0: f * p, t0: t + i * 0.105, dur: 0.27, peak: 0.12-i * 0.018, attack: 0.015, out });
      tone({ f0: f * p * 2, t0: t + i * 0.105, dur: 0.095, peak: 0.021, out });
    });
  },


  // A rubber stamp settling on paper, followed by a short brush of fibres.
  place(t, out) {
    const p = variation();
    tone({ f0: 180 * p, f1: 92 * p, t0: t, dur: 0.12, peak: 0.14, out });
    noiseBurst({ t0: t, dur: 0.055, center: 1150 * p, peak: 0.09, buffer: pink(), out });
  },
  success(t, out) {
    const p = variation();
    tone({ type: "triangle", f0: 392 * p, t0: t, dur: 0.24, peak: 0.13, attack: 0.022, out });
    tone({ type: "triangle", f0: 494 * p, t0: t + 0.16, dur: 0.34, peak: 0.13, attack: 0.022, out });
  },
  draw(t, out) {
    const p = variation();
    noiseBurst({ t0: t, dur: 0.19, center: 2400 * p, sweepTo: 930 * p, q: 0.8, peak: 0.16, buffer: pink(), out });
  },


  // soft click: 8 ms noise burst through a bandpass at 1.8 kHz
  tap(t, out) { noiseBurst({ t0: t, dur: 0.008, center: 1800, q: 1.1, peak: 0.15, out }); },

  // three-note high sine arpeggio, 60 ms each, gentle decay
  sparkle(t, out) {
    [NOTES.C6, NOTES.E6, NOTES.G6].forEach((f, i) => {
      tone({ f0: f, t0: t + i * 0.06, dur: 0.16, peak: 0.11 - i * 0.015, attack: 0.006, out });
    });
  },

  // short sine, 520 down to 260 Hz over 90 ms
  pop(t, out) { tone({ f0: 520, f1: 260, t0: t, dur: 0.09, peak: 0.18, attack: 0.005, out }); },

  // two notes a major third apart, triangle, 400 ms decay
  chime(t, out) {
    tone({ type: "triangle", f0: NOTES.D5, t0: t, dur: 0.4, peak: 0.13, attack: 0.01, out });
    tone({ type: "triangle", f0: NOTES.FS5, t0: t + 0.06, dur: 0.4, peak: 0.11, attack: 0.01, out });
  },

  // cocoon crack: filtered noise burst plus a low wood knock
  crack(t, out) {
    noiseBurst({ t0: t, dur: 0.12, center: 1400, q: 0.9, peak: 0.13, sweepTo: 700, out });
    tone({ f0: 180, f1: 120, t0: t + 0.01, dur: 0.09, peak: 0.16, attack: 0.003, out });
  },

  // rising sine glissando 400 to 1200 Hz over 500 ms, with a shimmer on top
  hatch(t, out) {
    tone({ f0: 400, f1: 1200, t0: t, dur: 0.5, peak: 0.14, attack: 0.03, out });
    [0.18, 0.3, 0.42].forEach((d, i) => {
      tone({ f0: [NOTES.C6, NOTES.E6, NOTES.G6][i], t0: t + d, dur: 0.22, peak: 0.07, attack: 0.01, out });
    });
  },

  // two tiny pops: the caterpillar taking a bite
  nibble(t, out) {
    tone({ f0: 430, f1: 240, t0: t, dur: 0.05, peak: 0.1, attack: 0.003, out });
    tone({ f0: 470, f1: 250, t0: t + 0.09, dur: 0.05, peak: 0.09, attack: 0.003, out });
  },

  // bandpass noise sweep, 300 ms
  whoosh(t, out) { noiseBurst({ t0: t, dur: 0.3, center: 300, sweepTo: 2600, q: 1.4, peak: 0.09, out }); },

  // Two rounded wooden taps. Slow attacks and low tones keep the door friendly.
  halloween_knock(t, out, p = 1) {
    [0, 0.24].forEach((delay, i) => {
      tone({ f0: 190*p, f1: 155*p, t0: t + delay, dur: 0.16, peak: 0.09 - i * 0.01, attack: 0.018, out });
      tone({ f0: 310*p, t0: t + delay, dur: 0.10, peak: 0.025, attack: 0.016, out });
    });
  },

  // Warm paper rustles, without the bright wrapper crackle of white noise.
  halloween_candy(t, out) {
    [0, 0.15, 0.32].forEach((delay, i) => {
      noiseBurst({ t0: t + delay, dur: 0.19, center: 1100 - i * 130,
        q: 0.55, peak: 0.10 - i * 0.015, buffer: pink(), out });
    });
  },

  // A little breath and two warm motes support the authored spoken Boo line.
  // This is a nonvocal reaction, never a synthesized laugh or a startling stinger.
  halloween_boo(t, out) {
    noiseBurst({ t0: t, dur: 0.42, center: 650, q: 0.5, peak: 0.035, buffer: pink(), out });
    tone({ f0: 587.33, t0: t + 0.04, dur: 0.38, peak: 0.055, attack: 0.045, out });
    tone({ f0: 440, t0: t + 0.24, dur: 0.40, peak: 0.035, attack: 0.045, out });
  },
};

// Short musical greetings: a distinct contour for each person, all from the same scale.
const FAMILY_NOTES = {
  mama: [392, 494, 587], daddy: [294, 440, 370], dada: [247, 294, 370], hiralba: [494, 440, 587],
  ba: [370, 330, 294], veer: [440, 587, 659], ishan: [659, 587, 494], rayna: [587, 740, 659],
};
export function familyCue(id, fallback = 'giggle') {
  return Object.hasOwn(FAMILY_NOTES, id) ? 'family_' + id : fallback;
}
for (const [id, notes] of Object.entries(FAMILY_NOTES)) {
  SOUNDS['family_' + id] = (t, out) => notes.forEach((f0, i) => {
    tone({ type:'triangle', f0, t0:t + [.0,.16,.37][i], dur:i===2?.42:.23, attack:.025, peak:.14, out });
  });
}
Object.assign(SOUNDS, {
  mandir_bell(t, out) {
    // Inharmonic modes decay at different rates, as in a small hanging brass bell.
    [[466,2.9,.16],[938,2.1,.065],[1262,1.45,.055],[1780,.70,.025],[2320,.32,.013]].forEach(([f0,dur,peak]) =>
      tone({f0,t0:t,dur,peak,attack:.013,out}));
  },
  mandir_wick(t,out) {
    noiseBurst({t0:t,dur:.34,center:1600,sweepTo:590,q:.65,peak:.24,buffer:pink(),out});
    tone({f0:350,f1:430,t0:t+.09,dur:.25,peak:.055,attack:.06,out});
  },
  mandir_aarti(t,out) {
    [294,330,370,440,370,330,294].forEach((f0,i)=>tone({f0,t0:t+i*.37,dur:.57,peak:.13,attack:.07,out}));
  },
  mandir_petals(t,out) {
    [0,.09,.21].forEach(d=>noiseBurst({t0:t+d,dur:.11,center:1150,sweepTo:580,q:.8,peak:.13,buffer:pink(),out}));
  },
  shop_scoop(t,out) {
    noiseBurst({t0:t,dur:.29,center:880,sweepTo:1750,q:.7,peak:.17,buffer:pink(),out});
    tone({f0:375,f1:510,t0:t+.21,dur:.12,attack:.018,peak:.10,out});
  },
  shop_bell(t,out) {
    [988,1978,2950].forEach((f0,i)=>tone({f0,t0:t,dur:[.68,.27,.16][i],peak:[.16,.04,.012][i],attack:.012,out}));
  },
  doctor_plaster(t,out) {
    noiseBurst({t0:t,dur:.20,center:2100,sweepTo:980,q:.75,peak:.22,out});
    tone({f0:173,f1:108,t0:t+.23,dur:.095,peak:.12,attack:.012,out});
  },
  // Little Kanha's bansuri: a short breathy phrase, one of three, never the same twice running.
  krishna_flute(t,out) {
    const phrases = [
      [[880,.16],[988,.16],[880,.16],[740,.42]],
      [[587,.14],[740,.14],[880,.14],[988,.18],[880,.38]],
      [[988,.15],[880,.15],[740,.15],[659,.15],[587,.4]],
    ];
    let pick = Math.floor(Math.random() * phrases.length);
    if (pick === lastFlute) pick = (pick + 1) % phrases.length;
    lastFlute = pick;
    let at = t;
    for (const [f, dur] of phrases[pick]) { flute(at, f, dur, out); at += dur * .92; }
  },
  // A toddler's giggle, higher and quicker than the grown-up one.
  krishna_giggle(t,out) {
    const lift = .94 + Math.random() * .14;
    [0,.1,.19,.29].forEach((delay,i) => {
      const f = (420 + i * 38) * lift;
      voiced(t + delay, out, { pitch:[f, f * 1.3, f * .95], vowel:[1000, 1750], dur:.085, attack:.014 });
    });
  },
  // A soft breathy "shh" before the mischief.
  shh(t,out) {
    noiseBurst({t0:t,dur:.42,center:3600,sweepTo:2900,q:.7,peak:.07,buffer:pink(),out});
  },
  makhan(t,out) {
    noiseBurst({t0:t,dur:.22,center:520,sweepTo:950,q:.9,peak:.16,type:'lowpass',buffer:pink(),out});
    tone({f0:300,f1:430,t0:t+.08,dur:.12,peak:.08,attack:.02,out});
  },
  bubbles(t,out) {
    [0,.11,.19,.31,.4,.52].forEach((d,i) => tone({f0:420 + i * 55,f1:1100 + i * 90,t0:t + d,dur:.07,peak:.09,attack:.006,out}));
  },
});

let lastFlute = -1;
// One flute note: a soft sine with a breath at the start and a slow vibrato.
function flute(t0, f, dur, out) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  const lfo = ctx.createOscillator(), depth = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(f * .985, t0);
  o.frequency.linearRampToValueAtTime(f, t0 + .05);
  lfo.frequency.value = 5.4;
  depth.gain.setValueAtTime(0, t0);
  depth.gain.linearRampToValueAtTime(f * .011, t0 + dur * .7);
  lfo.connect(depth).connect(o.frequency);
  env(g, t0, .12, .045, dur + .12);
  o.connect(g).connect(out || master);
  o.start(t0); lfo.start(t0);
  o.stop(t0 + dur + .25); lfo.stop(t0 + dur + .25);
  tone({ f0:f * 2, t0, dur:dur * .9, peak:.012, attack:.05, out });
  noiseBurst({ t0, dur:Math.min(.1, dur), center:f * 2.4, q:.8, peak:.025, buffer:pink(), out });
}


// Per-sound trim, measured by rendering each sound through an OfflineAudioContext.
// A narrow bandpass on noise, or a 50 ms envelope, throws away 15 to 30 dB, so the
// nominal envelope peaks above would arrive at -28 to -48 dBFS: inaudible next to a
// voice on a tablet speaker. These land every sound between -14 and -17 dBFS, with the
// click, the nibble and the whoosh at the quiet end. The soft clipper holds the ceiling.
const TRIM = {
  ...Object.fromEntries(Object.keys(FAMILY_NOTES).map(id => [familyCue(id), 5])),
  mandir_bell: 3.0, mandir_wick: 10, mandir_aarti: 4.5, mandir_petals: 21, shop_scoop: 7, shop_bell: 4, doctor_plaster: 4.5,
  krishna_flute: 4, krishna_giggle: 4, makhan: 6, bubbles: 5, shh: 8,
  doctor_heartbeat: 4, jingle: 4, ding: 4, snow: 17, unwrap: 6, crunch: 7, munch: 5, sleigh: 4, hoho: 4,
  knock: 8, door: 4, giggle: 4, cheer: 5, boing: 5, kiss: 7, snore: 5, meow: 4, purr: 5,
  woof: 4, moo: 4, oink: 5, beep: 5, buzz: 5, splash: 5, drip: 6, bubble: 6, rocket: 6, twinkle: 7,
  place: 6, success: 7, draw: 35,
  tap: 11, sparkle: 8, pop: 6, chime: 6, crack: 5, hatch: 6.5, nibble: 6.5, whoosh: 32,
  halloween_knock: 2, halloween_candy: 7, halloween_boo: 3,
};

/** Names play() accepts. */
export const NAMES = Object.keys(SOUNDS);

function readyForEffect() {
  if (muted || effectsGain() === 0 || (typeof document !== "undefined" && document.hidden)) return false;
  if (!ctx && !unlock()) return false;
  // unlock() can discover a persisted mute. resume() is asynchronous and may
  // remain blocked by the browser: do not queue sources whose scheduled stops
  // cannot advance on a suspended audio clock, or replay old taps upon resume.
  if (muted) return false;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx.state === "running";
}

/** Play a one-shot sound effect by name. Never throws, never blocks. */
export function play(name) {
  if (!readyForEffect()) return;
  const fn = SOUNDS[name];
  if (!fn) return;
  const trim = ctx.createGain();
  trim.gain.value = TRIM[name] || 1;
  trim.connect(master);
  try { fn(ctx.currentTime + 0.001, trim); } catch { /* never let a sound break a frame */ }
  setTimeout(() => { try { trim.disconnect(); } catch { /* already gone */ } }, 4000);
}

// ------------------------------------------------------------------ pen scratch

const SCRATCH_PEAK = 0.08;
const SCRATCH_TRIM = 20;       // measured, like TRIM above: pink noise through a narrow
                               // bandpass loses about 26 dB; full speed lands at -21 dBFS
const SCRATCH_ATTACK = 0.04;   // 40 ms
const SCRATCH_RELEASE = 0.12;  // 120 ms
const V_FULL = 1.5;            // px/ms that counts as a full-gain scribble

let scr = null;      // { src, filter, gain, trim }
let scrStopTimer = 0;

function scratchNodes() {
  if (scr) return scr;
  const src = ctx.createBufferSource();
  src.buffer = pink();
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 2500;
  filter.Q.value = 1.2;
  const gain = ctx.createGain();
  gain.gain.value = 0.0001;
  const trim = ctx.createGain();
  trim.gain.value = SCRATCH_TRIM;
  src.connect(filter).connect(gain).connect(trim).connect(master);
  src.start();
  scr = { src, filter, gain, trim };
  return scr;
}

/**
 * Pen on paper. Call on every stroke:move with pt.v (px/ms).
 * scratch(0) or stopScratch() fades it out.
 */
export function scratch(v) {
  const speed = Math.max(0, Math.min(1, (Number(v) || 0) / V_FULL));
  if (speed <= 0.001) { stopScratch(); return; }
  if (!readyForEffect()) return;
  const n = scratchNodes();
  const t = ctx.currentTime;
  const target = SCRATCH_PEAK * (0.25 + 0.75 * speed);
  // A little brighter when she moves fast, the way paper really sounds.
  n.filter.frequency.setTargetAtTime(2200 + speed * 1200, t, 0.05);
  n.gain.gain.cancelScheduledValues(t);
  n.gain.gain.setTargetAtTime(target, t, SCRATCH_ATTACK / 3);
  if (scrStopTimer) { clearTimeout(scrStopTimer); scrStopTimer = 0; }
}

/** Fade the scratch out over 120 ms and free the source shortly after. */
export function stopScratch() {
  if (!scr || !ctx) return;
  const t = ctx.currentTime;
  scr.gain.gain.cancelScheduledValues(t);
  scr.gain.gain.setTargetAtTime(0.0001, t, SCRATCH_RELEASE / 3);
  if (scrStopTimer) clearTimeout(scrStopTimer);
  scrStopTimer = setTimeout(() => {
    scrStopTimer = 0;
    if (!scr) return;
    try { scr.src.stop(); } catch { /* already stopped */ }
    try {
      scr.src.disconnect(); scr.filter.disconnect(); scr.gain.disconnect(); scr.trim.disconnect();
    } catch { /* gone */ }
    scr = null;
  }, 700);
}

export const sfx = {
  unlock, context, ensure, play, familyCue, scratch, stopScratch,
  setMuted, isMuted, NAMES, MASTER_GAIN,
};
export default sfx;
