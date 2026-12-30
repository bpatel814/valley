// Shared Web Audio effects, short recorded gestures and foreground shows.
//
// Music and live effects share a context created on the first gesture.
// Soft clippers limit the two live effects buses independently. The
// second carries foreground contacts, recorded effects and the counter
// bell. Picture recordings have their own reusable media element.

import { endingSounds } from './ending-sounds.js';
import { reedSounds } from './reeds.js';
import { warmRooms, roomSound, stopRooms, warmLaughs, familyLaugh, laughLevel, LAUGH_NAMES } from './room-sounds.js';
import { get as getRecording } from '../state/db.js';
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
const BELL_GAIN = 0.62;   // the counter bell's own ceiling: -4 dBFS at full effects gain
// The bell's chain also carries the shop's coins and the sounds of her own taps on
// the jar and the dish, so they sit just under the voice rather than 7 dB below it.
const BELLS = new Set(["shop_bell", "shop_coin", "shop_count", "shop_jar", "shop_pop",
  "shop_scrape", "shop_plop", "shop_rattle", "shop_pick", "shop_cherry", "shop_cookie", "shop_lick",
  "shop_lever", "shop_coil", "shop_coilplop", "shop_thunk", "shop_slot",
  // The clinic's heartbeat she taps along to, and the bells her taps ring, sit there too.
  "doctor_beat", "doctor_note1", "doctor_note2", "doctor_note3", "doctor_note4", "doctor_note5", "doctor_beeps"]);
const AC = typeof window !== "undefined"
  ? (window.AudioContext || window.webkitAudioContext)
  : null;
// The narrator's media route works even when a running AudioContext
// is inaudible. Use one foreground recording on every picture stage.
const appleTouch = typeof navigator !== "undefined" &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
let player = null, soundtrack = null;
function primePlayer() {
  if (player || typeof Audio !== "function") return;
  try {
    const a = player = new Audio();
    a.preload = "auto";
    // A short silent MP3 primes the same decoder as the shows. A one-sample
    // WAV can fail before WebKit grants playback to this element.
    a.src = "assets/audio/ending-silence.mp3";
    a.play()?.catch(() => { if (a === player && a.src.endsWith("/ending-silence.mp3")) player = null; });
  } catch { player = null; }
}
function stageVolume() {
  if (!soundtrack) return;
  if (muted || !effectsGain()) { soundtrack.stop(); return; }
  try { player.volume = Math.min(1, effectsGain() / .56); } catch {}
}
function endingTrack(play, picture = false) {
  // The separate Mandir visit sequences have their own desktop timing.
  if (!picture && !appleTouch && AC) return null;
  if (soundtrack?.play === play && soundtrack?.picture === picture) return soundtrack;
  soundtrack?.stop();
  if (muted || currentSettings().muted || hidden() || !effectsGain() || !/^[a-z]+[0-9]*$/i.test(play)) return null;
  primePlayer();
  const a = player;
  if (!a) return null;
  let timer, lastTime = 0, advanced = performance.now();
  const track = soundtrack = { play, picture, active: true, position() {
    const time = a.currentTime * 1000;
    if (time > lastTime) {
      lastTime = time;
      advanced = performance.now();
    } else if (performance.now() - advanced > 620) track.stop();
    return time;
  }, stop() {
    if (track !== soundtrack) return;
    track.active = false;
    soundtrack = null;
    if (picture) bus.emit('picture:audio', false);
    clearTimeout(timer);
    a.onerror = a.onended = null;
    a.pause();
  } };
  stageVolume();
  try {
    if (picture) bus.emit('picture:audio', true);
    a.src = "assets/audio/endings/" + play + ".mp3";
    a.onerror = a.onended = track.stop;
    // Never layer the two paths. If media is denied or does not begin,
    // subsequent actions use their individual live cues, without catch-up.
    timer = setTimeout(() => { if (!a.currentTime) track.stop(); }, 850);
    a.play()?.catch(track.stop);
  } catch { track.stop(); }
  return track;
}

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
let bellMaster = null, bellCeiling = null, softBell = null;
let muted = false;
let noiseBuf = null;
let pinkBuf = null;

// ------------------------------------------------------------------ context

let away = false, lastClock = null, probe = 0, rebuildOnTap = false;
const hidden = () => away || (typeof document !== "undefined" && document.hidden);

function resumeAudio() {
  if (!ctx || hidden() || ctx.state === "running" || ctx.state === "closed") return;
  const current = ctx;
  const failed = () => {
    if (ctx === current && !hidden() && ctx.state !== "running") rebuildOnTap = true;
  };
  try { current.resume()?.catch(failed); } catch { failed(); }
}

// WebKit can say "running" on a wedged output. Observe audio time, not
// the resume promise. Retry inside a gesture, never in a background loop.
function checkClock() {
  const now = performance.now(), time = ctx.currentTime;
  if (!lastClock || time !== lastClock.time) {
    lastClock = { time, now };
    if (ctx.state === "running") rebuildOnTap = false;
  } else if (now - lastClock.now > 500) rebuildOnTap = true;
}

function createGraph() {
    const old = ctx;
    let fresh;
    try { fresh = new AC({ latencyHint: "interactive" }); } catch { return; }
    if (old) {
      clearHands();
      clearTimeout(stillTimer);
      clearTimeout(scrStopTimer);
      scrStopTimer = 0;
      scr = null;
      stopHum(true);
      try { ceiling.disconnect(); bellCeiling.disconnect(); } catch {}
      try { old.close()?.catch(() => {}); } catch {}
      noiseBuf = pinkBuf = bellCeiling = null;
    }
    ctx = fresh;
    rebuildOnTap = false;
    lastClock = null;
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

    // The counter bell: the same sum -> soft clip -> ceiling, with a higher ceiling.
    bellCeiling = ctx.createGain();
    bellCeiling.connect(ctx.destination);
    const bellLimiter = ctx.createWaveShaper();
    bellLimiter.curve = tanhCurve();
    bellLimiter.oversample = "2x";
    bellLimiter.connect(bellCeiling);
    bellMaster = ctx.createGain();
    bellMaster.gain.value = 0.5;
    bellMaster.connect(bellLimiter);
    softBell = ctx.createGain();
    softBell.gain.value = REPEAT_GAIN;
    softBell.connect(bellMaster);
    syncMuteFromSettings();
    if (typeof performance !== "undefined") {
      checkClock();
      clearTimeout(probe);
      probe = setTimeout(() => { if (!hidden() && ctx === fresh) checkClock(); }, 650);
    }
    if (old) bus.emit("audio:replaced");
}

/** Also called in the capture phase on later gestures, before a game makes sound. */
export function unlock() {
  if (hidden()) return null;
  if (!muted && !currentSettings().muted) primePlayer();
  if (!AC) return null;
  if (ctx && typeof performance !== "undefined") checkClock();
  if (!ctx || ctx.state === "closed" || rebuildOnTap) createGraph();
  if (!muted && effectsGain()) {
    warmHands();
    warmRooms(ctx);
    warmLaughs(ctx, id => getRecording('voices', id));
  }
  resumeAudio();
  return ctx;
}

/** The shared AudioContext, or null before unlock(). music.js uses this. */
export function effectsInput() { return master; }
export function context() {
  return ctx;
}

/** Ensure the context exists and is running; returns it or null. */
export function ensure() {
  return unlock();
}

function leaveAudio() {
  if (away) return;
  away = true;
  clearHands();
  soundtrack?.stop();
  player = null;
  clearTimeout(probe);
  if (!ctx) return;
  stopScratch();
  stopHum(true);
  try { ctx.suspend()?.catch(() => {}); } catch {}
}
function returnAudio() {
  if (typeof document !== "undefined" && document.hidden) return;
  const returning = away;
  away = false;
  if (!ctx) return;
  // A progressing clock cannot tell us if the hardware route survived.
  // Renew it once per actual absence, not on every focus, tap or key.
  if (returning && typeof ctx.close === "function") createGraph();
  resumeAudio();
}
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => document.hidden ? leaveAudio() : returnAudio());
  if (typeof window !== "undefined") {
    window.addEventListener?.("pagehide", leaveAudio);
    window.addEventListener?.("pageshow", returnAudio);
    window.addEventListener?.("focus", returnAudio);
  }
}

// ------------------------------------------------------------------ mute and volume

/** Ramp the ceiling to the current mute/volume state. seconds=0 jumps immediately. */
function applyCeiling(seconds) {
  if (!ceiling || !ctx) return;
  const t = ctx.currentTime;
  for (const [node, gain] of [[ceiling, MASTER_GAIN], [bellCeiling, BELL_GAIN]]) {
    if (!node) continue;
    const target = muted ? 0 : gain * effectsGain();
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(node.gain.value, t);
    if (seconds > 0) node.gain.linearRampToValueAtTime(target, t + seconds);
    else node.gain.setValueAtTime(target, t);
  }
}

export function setMuted(v) {
  explicitMute = true;
  muted = !!v;
  stageVolume();
  applyCeiling(0.08);
  if (muted) { clearHands(); stopScratch(); stopHum(true); }
}

export function isMuted() { return muted; }

bus.on("mute:changed", (d) => {
  const v = typeof d === "boolean" ? d : d && (d.muted ?? d.value);
  setMuted(!!v);
});

// A volume slider move (settings.volume / settings.effectsVolume) must be heard right
// away, including mid-sound: ramp the shared ceiling, which every sound already runs
// through, so nothing needs to touch each voice individually.
bus.on("settings:changed", () => {
  if (!effectsGain()) { clearHands(); stopScratch(); }
  laughLevel(ctx, clamp01(currentSettings().voiceVolume, 1));
  applyCeiling(0.08); stageVolume();
});
bus.on("screen:leave", () => { soundtrack?.stop(); stopScratch(); clearHands(); });
bus.on("laugh:changed", key => warmLaughs(ctx, id => getRecording('voices', id), key));
bus.on("say:start", line => laughLevel(ctx, clamp01(currentSettings().voiceVolume, 1), line?.path === 'silent' ? '' : line?.key));
bus.on("say:end", () => laughLevel(ctx, clamp01(currentSettings().voiceVolume, 1), ''));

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

function noiseBurst({ t0, dur, center, q = 1, peak = 0.15, type = "bandpass", sweepTo = null, buffer = null, out, attack = null }) {
  const src = ctx.createBufferSource();
  src.buffer = buffer || noise();
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(center, t0);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t0 + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  // attack: a slower swell for a breath drawn in (default: a quick 12 ms onset).
  env(g, t0, peak, attack ?? Math.min(0.012, dur * 0.25), Math.max(0.02, dur));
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
  // The agarbatti catches from the diya (Dec 10): a soft breath of air as the tips
  // take the flame, two tiny ember crackles, and a warm low glow under them.
  mandir_agarbatti(t,out) {
    noiseBurst({t0:t,dur:.5,center:2600,sweepTo:1500,q:.7,peak:.16,buffer:pink(),out});
    [[.07,3400],[.19,2900]].forEach(([d,f0]) => tone({f0,t0:t+d,dur:.06,peak:.035,attack:.002,out}));
    tone({type:'triangle',f0:523,f1:587,t0:t+.04,dur:.55,peak:.05,attack:.08,out});
  },
  mandir_aarti(t,out) {
    [294,330,370,440,370,330,294].forEach((f0,i)=>tone({f0,t0:t+i*.37,dur:.57,peak:.13,attack:.07,out}));
  },
  mandir_petals(t,out) {
    [0,.09,.21].forEach(d=>noiseBurst({t0:t+d,dur:.11,center:1150,sweepTo:580,q:.8,peak:.13,buffer:pink(),out}));
  },
  // Ganpati Bappa answers: two warm temple-chime strikes, low then high, each with
  // the inharmonic shimmer of brass. Bright enough for a tablet speaker.
  mandir_ganpati(t,out) {
    [[0,784],[.2,1047]].forEach(([d,f]) => [[1,1.3,.11],[2.01,.8,.04],[2.76,.5,.025]].forEach(([m,dur,peak]) =>
      tone({f0:f*m,t0:t+d,dur,peak,attack:.003,out})));
  },
  // Hanuman answers: a rising rush of air, as if he leaps, and one strong bright strike.
  mandir_hanuman(t,out) {
    noiseBurst({t0:t,dur:.38,center:700,sweepTo:2600,q:.8,peak:.2,buffer:pink(),out});
    [[1319,1.1,.12],[2637,.6,.04],[3520,.35,.02]].forEach(([f0,dur,peak]) => tone({f0,t0:t+.3,dur,peak,attack:.003,out}));
  },
  // The puja is done: a soft bell and a warm open chord that fades before Ba speaks.
  mandir_done(t,out) {
    [[587,1.15,.08],[740,1.1,.06],[880,1.05,.06],[1175,.9,.035]].forEach(([f0,dur,peak],i) =>
      tone({f0,t0:t+.04*i,dur,peak,attack:.05,out}));
    [[1568,.9,.05],[3136,.45,.015]].forEach(([f0,dur,peak]) => tone({f0,t0:t,dur,peak,attack:.003,out}));
  },
  // Little Kanha's bansuri: a short breathy phrase, never the same one twice running.
  mandir_flute(t,out) {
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
  // A soft breathy "shh" before the mischief.
  shh(t,out) {
    noiseBurst({t0:t,dur:.42,center:3600,sweepTo:2900,q:.7,peak:.07,buffer:pink(),out});
  },
  shop_scoop(t,out) {
    noiseBurst({t0:t,dur:.29,center:880,sweepTo:1750,q:.7,peak:.17,buffer:pink(),out});
    tone({f0:375,f1:510,t0:t+.21,dur:.12,attack:.018,peak:.10,out});
  },
  shop_bell(t,out) {
    // A brass desk bell (measured in the Dec 8 bell choices, letter A): the plunger's
    // bright strike, then two close modes near 2.35 kHz that shimmer against each other
    // and three quicker inharmonic overtones. 3 ms attack, about 1.4 s to -50 dB.
    noiseBurst({t0:t,dur:.016,center:5200,q:.9,peak:.5,out});
    tone({type:'triangle',f0:900,f1:520,t0:t,dur:.03,peak:.12,attack:.001,out});
    for (const [f0, dur, peak] of [[2349,2.0,.16],[2355,1.5,.11],[5422,.75,.08],[6930,.4,.045],[9010,.18,.02]]) {
      tone({f0,t0:t+.002,dur,peak,attack:.002,out});
    }
  },
  // ---- The ice cream shop's visit (Dec 8). Strikes start within 2 ms of the call
  // and carry most of their energy above 1 kHz, where a tablet speaker is strong.
  shop_coin(t,out) {
    // A coin dropped into a glass jar: a bright strike, three quick coin modes,
    // one small bounce, and the glass answering underneath.
    const p = variation();
    noiseBurst({t0:t,dur:.012,center:6400,q:1,peak:.32,out});
    for (const [f0, dur, peak] of [[2960,.3,.15],[4710,.2,.09],[6830,.13,.06],[8920,.07,.035]])
      tone({f0:f0*p,t0:t,dur,peak,attack:.001,out});
    for (const [f0, dur, peak] of [[3020,.16,.07],[4790,.1,.04]])
      tone({f0:f0*p,t0:t+.078,dur,peak,attack:.001,out});
    tone({f0:1870*p,t0:t+.002,dur:.42,peak:.04,attack:.002,out});
  },
  shop_count(t,out) {
    // A coin set down on the wooden counter, one per number: a small tock and a ring.
    noiseBurst({t0:t,dur:.01,center:4200,q:.9,peak:.24,out});
    tone({type:'triangle',f0:300,f1:190,t0:t,dur:.07,peak:.15,attack:.001,out});
    for (const [f0, dur, peak] of [[3350,.17,.11],[5150,.1,.06],[7400,.06,.03]])
      tone({f0,t0:t+.002,dur,peak,attack:.001,out});
  },
  shop_jar(t,out) {
    // A tap on the jar: the glass, and the coins inside jingling.
    noiseBurst({t0:t,dur:.01,center:5000,q:1,peak:.14,out});
    tone({f0:1850,t0:t,dur:.3,peak:.05,attack:.001,out});
    [.04,.1,.17].forEach((d, i) => {
      const p = variation();
      tone({f0:(3300+i*420)*p,t0:t+d,dur:.09,peak:.07-.015*i,attack:.001,out});
      tone({f0:(5100+i*500)*p,t0:t+d,dur:.06,peak:.035,attack:.001,out});
    });
  },
  shop_sign(t,out) {
    // The hanging sign turns on its hook and knocks twice against the post.
    noiseBurst({t0:t,dur:.22,center:1100,sweepTo:2300,q:.8,peak:.08,buffer:pink(),out});
    [.2,.36].forEach((d, i) => {
      tone({type:'triangle',f0:980-i*90,f1:760,t0:t+d,dur:.07,peak:.13-.03*i,attack:.002,out});
      noiseBurst({t0:t+d,dur:.022,center:2600,q:1.2,peak:.14-.03*i,out});
    });
  },
  shop_tip(t,out) {
    // The jar tips over: glass sliding on wood, coins sliding inside.
    noiseBurst({t0:t,dur:.36,center:1200,sweepTo:2600,q:1.4,peak:.07,buffer:pink(),out});
    [.08,.15,.21,.3].forEach((d, i) => tone({f0:(3600+i*370)*variation(),t0:t+d,dur:.07,peak:.05,attack:.001,out}));
  },
  shop_save(t,out) {
    // The counted coins swept away to the shop's savings.
    noiseBurst({t0:t,dur:.5,center:900,sweepTo:3000,q:1,peak:.05,buffer:pink(),out});
    [0,.07,.14,.21,.28].forEach((d, i) => tone({f0:2600+i*260,t0:t+d,dur:.12,peak:.06,attack:.001,out}));
  },
  shop_hmm(t,out) {
    // The dish lifted up to the customer, and a curious little rising question.
    noiseBurst({t0:t,dur:.3,center:500,sweepTo:1400,q:.9,peak:.06,buffer:pink(),out});
    tone({type:'triangle',f0:988,t0:t+.05,dur:.22,peak:.1,attack:.008,out});
    tone({type:'triangle',f0:1175,t0:t+.22,dur:.32,peak:.09,attack:.008,out});
  },
  shop_wobble(t,out) {
    // The parts that are not what was asked for give a little shake.
    [0,.11,.22,.33].forEach((d, i) => {
      tone({type:'triangle',f0:i % 2 ? 1109 : 1245,t0:t+d,dur:.09,peak:.08-.012*i,attack:.003,out});
      noiseBurst({t0:t+d,dur:.012,center:3200,q:1.4,peak:.05-.008*i,out});
    });
  },
  shop_pop(t,out) {
    // A part tapped off her dish: a soft rising pop.
    tone({f0:820,f1:1800,t0:t,dur:.07,peak:.16,attack:.002,out});
    noiseBurst({t0:t,dur:.03,center:3000,q:.9,peak:.1,out});
  },
  // ---- Her hands (Dec 8, step 2): each act sounds the instant it happens.
  shop_scrape(t,out) {
    // The scooper drawn through firm ice cream as the ball curls up.
    noiseBurst({t0:t,dur:.23,center:1400,sweepTo:2700,q:1.6,peak:.16,buffer:pink(),out});
    [.02,.06,.1,.13,.17,.2].forEach((d, i) => noiseBurst({t0:t+d,dur:.008,center:3600+(i%3)*700,q:2,peak:.05,out}));
  },
  shop_plop(t,out) {
    // A scoop landing on her dish: a soft squashy thud with a wet click on top.
    tone({f0:420,f1:190,t0:t,dur:.1,peak:.2,attack:.002,out});
    noiseBurst({t0:t,dur:.06,center:1100,q:.7,peak:.12,buffer:pink(),out});
    noiseBurst({t0:t+.004,dur:.018,center:2600,q:1.2,peak:.32,out});
    tone({f0:1700,f1:1000,t0:t+.01,dur:.05,peak:.11,attack:.002,out});
  },
  shop_roll(t,out) {
    // Let go away from the dish: the scoop rolls softly back into its tub.
    noiseBurst({t0:t,dur:.3,center:1900,sweepTo:1150,q:.9,peak:.05,buffer:pink(),out});
    [0,.08,.17,.27].forEach((d, i) => tone({type:'triangle',f0:1400-i*70,t0:t+d,dur:.05,peak:.07-.012*i,attack:.003,out}));
  },
  shop_hop(t,out) {
    // A tap on a tub: the scoop hops toward the dish and back, showing the way.
    tone({type:'triangle',f0:700,f1:1180,t0:t,dur:.09,peak:.1,attack:.004,out});
    tone({type:'triangle',f0:1180,f1:700,t0:t+.3,dur:.09,peak:.08,attack:.004,out});
  },
  shop_rattle(t,out) {
    // One shake of the sprinkle shaker: sprinkles pattering against the glass.
    tone({f0:2900,t0:t,dur:.05,peak:.03,attack:.001,out});
    for (let i = 0; i < 9; i++) noiseBurst({t0:t+i*.012+(i%2)*.004,dur:.009,center:4800+(i%4)*600,q:1.8,peak:.1-.006*i,out});
  },
  shop_pick(t,out) {
    // A cherry or a cookie lifted out of its pot.
    noiseBurst({t0:t,dur:.015,center:3000,q:1.2,peak:.1,out});
    tone({f0:900,f1:1350,t0:t,dur:.045,peak:.07,attack:.002,out});
  },
  shop_cherry(t,out) {
    // The cherry drops on top and bounces once.
    noiseBurst({t0:t,dur:.012,center:3400,q:1.2,peak:.1,out});
    tone({type:'triangle',f0:1500,f1:1120,t0:t,dur:.04,peak:.13,attack:.001,out});
    tone({type:'triangle',f0:1380,f1:1100,t0:t+.085,dur:.03,peak:.06,attack:.001,out});
  },
  shop_cookie(t,out) {
    // A cookie set on top: a crisp little tock and a few crumbs.
    noiseBurst({t0:t,dur:.035,center:2400,q:1,peak:.16,out});
    tone({type:'triangle',f0:620,f1:420,t0:t,dur:.05,peak:.1,attack:.001,out});
    [.045,.07,.1].forEach((d, i) => noiseBurst({t0:t+d,dur:.008,center:4200-i*500,q:1.6,peak:.05,out}));
  },
  shop_lick(t,out) {
    // The customer's first lick.
    noiseBurst({t0:t,dur:.14,center:2800,sweepTo:1100,q:2,peak:.14,out});
    tone({f0:1800,f1:1500,t0:t+.13,dur:.02,peak:.04,attack:.002,out});
  },
  // ---- The soft-serve machine (Dec 8, step 3).
  shop_lever(t,out) {
    // The lever pulled down: a mechanical click and a short clunk.
    noiseBurst({t0:t,dur:.012,center:3800,q:1.4,peak:.2,out});
    tone({type:'triangle',f0:1150,f1:720,t0:t+.03,dur:.06,peak:.12,attack:.001,out});
    noiseBurst({t0:t+.03,dur:.02,center:2200,q:1,peak:.1,out});
  },
  shop_coil(t,out) {
    // A coil of soft serve settles: a soft squishy "fwip".
    noiseBurst({t0:t,dur:.09,center:1500,sweepTo:2600,q:1.6,peak:.12,buffer:pink(),out});
    tone({f0:900,f1:1400,t0:t,dur:.07,peak:.06,attack:.004,out});
  },
  shop_coilplop(t,out) {
    // One coil too many tumbles off: a falling "bloop" and a soft plop. Funny, not wrong.
    tone({type:'triangle',f0:1900,f1:800,t0:t,dur:.28,peak:.11,attack:.006,out});
    tone({f0:420,f1:200,t0:t+.3,dur:.09,peak:.16,attack:.002,out});
    noiseBurst({t0:t+.302,dur:.018,center:2600,q:1.2,peak:.18,out});
  },
  shop_thunk(t,out) {
    // The machine set down: a solid wooden thunk with a little ring of metal.
    tone({f0:150,f1:85,t0:t,dur:.16,peak:.22,attack:.002,out});
    noiseBurst({t0:t,dur:.04,center:1800,q:.8,peak:.16,out});
    tone({f0:2350,t0:t+.004,dur:.35,peak:.03,attack:.002,out});
    tone({f0:3460,t0:t+.004,dur:.2,peak:.018,attack:.002,out});
  },
  shop_slot(t,out) {
    // A coin into its slot on the shelf: a small bright click.
    noiseBurst({t0:t,dur:.01,center:5200,q:1.2,peak:.22,out});
    tone({f0:3900,t0:t+.001,dur:.12,peak:.08,attack:.001,out});
    tone({f0:6100,t0:t+.001,dur:.06,peak:.04,attack:.001,out});
  },
  doctor_plaster(t,out) {
    noiseBurst({t0:t,dur:.20,center:2100,sweepTo:980,q:.75,peak:.22,out});
    tone({f0:173,f1:108,t0:t+.23,dur:.095,peak:.12,attack:.012,out});
  },
  // ---- Doctor Rayna's check-up (Dec 9). One heartbeat per call, so the clinic can
  // play each patient's own heart speed and she can tap along. A stethoscope thump
  // is all low end, which a tablet speaker barely plays, so each thump also carries
  // a soft knock near 1 kHz and a triangle body whose overtones reach the speaker.
  doctor_beat(t,out) {
    for (const [d, f, k] of [[0, 1, 1], [.17, 1.12, .72]]) {
      tone({f0:150*f,f1:86*f,t0:t+d,dur:.12,peak:.09*k,attack:.003,out});
      tone({type:'triangle',f0:340*f,f1:210*f,t0:t+d,dur:.09,peak:.16*k,attack:.002,out});
      noiseBurst({t0:t+d,dur:.018,center:1400*f,q:1,peak:.42*k,out});
    }
  },
  // One heart filled: soft bells up a pentatonic scale, one note per beat she caught.
  ...Object.fromEntries([1046.5, 1174.66, 1318.51, 1567.98, 1760].map((f, i) => ['doctor_note' + (i + 1), (t, out) => {
    tone({f0:f,t0:t,dur:.42,peak:.11,attack:.003,out});
    tone({f0:f*2,t0:t,dur:.14,peak:.025,attack:.002,out});
  }])),
  // A cold patient's chattering teeth: seven tiny clicks.
  doctor_chatter(t,out) {
    for (let i = 0; i < 7; i++) noiseBurst({t0:t+i*.048,dur:.012,center:i % 2 ? 3300 : 2800,q:2.2,peak:.16,out});
  },
  // The thermometer is done: three short soft beeps.
  doctor_beeps(t,out) {
    for (const d of [0, .14, .28]) {
      tone({f0:2093,t0:t+d,dur:.075,peak:.09,attack:.002,out});
      tone({f0:4186,t0:t+d,dur:.04,peak:.015,attack:.002,out});
    }
  },
  // A patient gently shaking their head at a tool that does not help: a soft
  // brush, twice. Same pitch both times, so it never reads as a "wrong" buzzer.
  doctor_nope(t,out) {
    for (const d of [0, .2]) noiseBurst({t0:t+d,dur:.07,center:1500,sweepTo:1100,q:.8,peak:.17,buffer:pink(),out});
  },
  // Everyone in the line is better: four bells rising.
  doctor_allwell(t,out) {
    [1046.5, 1318.51, 1567.98, 2093].forEach((f, i) => {
      tone({f0:f,t0:t+i*.13,dur:.5,peak:.1,attack:.003,out});
      tone({f0:f*2,t0:t+i*.13,dur:.16,peak:.02,attack:.002,out});
    });
  },
});


let lastFlute = -1;
// One bansuri note for little Kanha: a soft sine with a breath at the start and a slow vibrato.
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
  mandir_bell: 3.0, shop_coin: 2.1, shop_lever: 4.6, shop_coil: 6.9, shop_coilplop: 3.3, shop_thunk: 2.6, shop_slot: 3, shop_scrape: 14.3, shop_plop: 2.3, shop_rattle: 8, shop_pick: 3.7, shop_cherry: 4.2, shop_cookie: 5.6, shop_lick: 7.3, shop_roll: 9.9, shop_hop: 7.4, shop_count: 2.7, shop_jar: 3.9, shop_pop: 3, shop_sign: 5.8, shop_tip: 14.5, shop_save: 11.5, shop_hmm: 8.2, shop_wobble: 9, mandir_wick: 10, mandir_aarti: 4.5, mandir_petals: 21, shop_scoop: 7, shop_bell: 2.2, doctor_plaster: 4.5,
  doctor_heartbeat: 4, doctor_beat: 3.6, doctor_note1: 5.5, doctor_note2: 5.5, doctor_note3: 5.5, doctor_note4: 5.5, doctor_note5: 5.5,
  doctor_beeps: 6.5, doctor_chatter: 13, doctor_nope: 30, doctor_allwell: 9, jingle: 4, ding: 4, snow: 17, unwrap: 6, crunch: 7, munch: 5, sleigh: 4, hoho: 4,
  knock: 8, door: 4, giggle: 4, cheer: 5, boing: 5, kiss: 7, snore: 5, meow: 4, purr: 5,
  woof: 4, moo: 4, oink: 5, beep: 5, buzz: 5, splash: 5, drip: 6, bubble: 6, rocket: 6, twinkle: 7,
  place: 6, success: 7, draw: 35,
  tap: 11, sparkle: 8, pop: 6, chime: 6, crack: 5, hatch: 6.5, nibble: 6.5, whoosh: 32,
  halloween_knock: 2, halloween_candy: 7, halloween_boo: 3,
  mandir_ganpati: 4, mandir_hanuman: 4, mandir_done: 4, mandir_flute: 5, shh: 30, mandir_agarbatti: 10,
};

// The funnier mandir surprises (Dec 10 night, js/world/mandir-funny.js). Following
// Neon's listening advice: no synthesized laughter or shrieks; soft breaths and
// rounded sine and triangle chirps; the "Achoo!" itself is the narrator's line.
Object.assign(SOUNDS, {
  // Mushak sniffs the marigold: a quick little in-breath that swells inward.
  mandir_sniff(t,out) {
    noiseBurst({t0:t,dur:.13,center:1100,sweepTo:2400,q:1.2,peak:.14,attack:.07,buffer:pink(),out});
  },
  // "Ah... ah... AH...": a longer, higher in-breath each time, with a tiny squeak.
  mandir_ah1(t,out) { ahBreath(t, out, 0); },
  mandir_ah2(t,out) { ahBreath(t, out, 1); },
  mandir_ah3(t,out) { ahBreath(t, out, 2); },
  // The sneeze's puff of air, rounded and falling (the narrator says "Achoo!").
  mandir_choo(t,out) {
    noiseBurst({t0:t,dur:.38,center:2000,sweepTo:550,q:.55,peak:.2,attack:.018,buffer:pink(),out});
    tone({type:'triangle',f0:760,f1:260,t0:t+.01,dur:.22,peak:.085,attack:.008,out});
  },
  // The little monkey: two or three bouncy toy-like "oo-oo!" glides.
  mandir_monkey(t,out) {
    const n = Math.random() < .5 ? 2 : 3, p = variation();
    for (let i = 0; i < n; i++) {
      tone({f0:520*p*(1+i*.06),f1:880*p*(1+i*.06),t0:t+i*.1,dur:.07,peak:.12,attack:.01,out});
      tone({type:'triangle',f0:1040*p,f1:1700*p,t0:t+i*.1,dur:.05,peak:.025,attack:.01,out});
    }
  },
  // The peacock: a soft, sweet two-note trill (never its real scream).
  mandir_peacock(t,out) {
    [[0,1047,1319],[.12,1319,1175],[.24,1047,1319],[.36,1319,1568]].forEach(([d,f0,f1]) =>
      tone({f0,f1,t0:t+d,dur:.09,peak:.08,attack:.008,out}));
  },
  // The tail opens: a silky rustle of feathers sweeping up, and a bright pentatonic shimmer.
  mandir_fan(t,out) {
    noiseBurst({t0:t,dur:.6,center:700,sweepTo:2400,q:.8,peak:.16,buffer:pink(),out});
    [1047,1175,1319,1568,1760,2093].forEach((f0,i) =>
      tone({type:'triangle',f0,t0:t+.25+i*.075,dur:.42,peak:.06,attack:.006,out}));
  },
  // A dancing peacock shivers its feathers: soft overlapping swells of rustle and a
  // few delicate sparkles (Neon, Dec 10: a click train sounded like a zipper).
  mandir_rattle(t,out) {
    [[0,1400,2600],[.09,1600,2900],[.18,1300,2400]].forEach(([d,c,to]) =>
      noiseBurst({t0:t+d,dur:.28,center:c,sweepTo:to,q:.7,peak:.11,attack:.08,buffer:pink(),out}));
    [[.05,1760],[.16,2093],[.27,2637]].forEach(([d,f0]) => tone({f0,t0:t+d,dur:.3,peak:.025,attack:.02,out}));
  },
});
function ahBreath(t, out, step) {
  // A breath drawn in (swelling, then quickly gone) under a soft rising squeak.
  const dur = .34 + step * .1;
  noiseBurst({t0:t,dur,center:950+step*120,sweepTo:1900+step*320,q:.9,peak:.12+step*.02,attack:dur*.55,buffer:pink(),out});
  tone({f0:680+step*95,f1:920+step*135,t0:t+.04,dur:dur*.8,peak:.022,attack:.06,out});
}
Object.assign(TRIM, { mandir_sniff: 24, mandir_ah1: 14, mandir_ah2: 14, mandir_ah3: 14, mandir_choo: 9.5, mandir_monkey: 6.2, mandir_peacock: 7.5, mandir_fan: 8.7, mandir_rattle: 13 });

// Round two of the mandir surprises (Dec 11, js/world/mandir-more.js).
Object.assign(SOUNDS, {
  // Two dandiya sticks struck together: a bright wooden "tok-tok".
  mandir_dandiya(t,out) {
    for (const [d, f] of [[0, 1180], [.1, 1040]]) {
      noiseBurst({t0:t+d,dur:.035,center:f*2,q:3.5,peak:.16,out});
      tone({type:'triangle',f0:f,f1:f*.9,t0:t+d,dur:.06,peak:.12,attack:.002,out});
    }
  },
  // The dhol under the garba: a round low "dhum" with a light slap on top, so a
  // tablet speaker still carries it.
  mandir_dhol(t,out) {
    tone({f0:150,f1:72,t0:t,dur:.32,peak:.24,attack:.004,out});
    // The drum-skin overtone a tablet speaker can carry (Neon, Dec 11).
    tone({type:'triangle',f0:340,f1:210,t0:t,dur:.2,peak:.2,attack:.004,out});
    tone({f0:260,f1:190,t0:t,dur:.14,peak:.1,attack:.004,out});
    noiseBurst({t0:t,dur:.06,center:1600,q:1,peak:.22,buffer:pink(),out});
  },
  // The baby elephant: a short, soft, rounded toot rising and falling (never a blare).
  mandir_trumpet(t,out) {
    // Rising at the end, with a little bubbly flutter: a happy baby toot (Neon, Dec 11).
    voiced(t, out, { pitch: [340, 430, 600], vowel: [1300, 1700], dur: .42, attack: .05, pulse: 30, level: .14 });
    tone({type:'triangle',f0:680,f1:900,t0:t+.08,dur:.3,peak:.03,attack:.04,out});
  },
});
Object.assign(TRIM, { mandir_dandiya: 7.5, mandir_dhol: 4, mandir_trumpet: 5 });

// Picture, word and name finales. Follow a moving prop with one continuous
// pitch bend. Each point gives elapsed ms, pitch (Hz) and gain. Drift the
// pitch a little on replays, but keep each contact on its animation beat.
function bend(t, out, points, type = "sine") {
  const o = ctx.createOscillator(), g = ctx.createGain(), p = variation();
  o.type = type;
  o.frequency.setValueAtTime(points[0][1] * p, t);
  g.gain.setValueAtTime(0, t);
  for (let i = 1; i < points.length; i++) {
    const [ms, hz, level] = points[i];
    o.frequency.exponentialRampToValueAtTime(hz * p, t + ms / 1000);
    g.gain.linearRampToValueAtTime(level, t + ms / 1000);
  }
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + points[points.length - 1][0] / 1000);
}

Object.assign(SOUNDS, {
  // Pull tight over 300 ms. A little slip, then a much tighter pull.
  stretch(t, out) {
    bend(t, out, [[0,215,0],[42,275,.09],[125,430,.14],[146,385,.08],
      [240,645,.13],[277,670,.09],[300,660,0]], "triangle");
    noiseBurst({ t0:t, dur:.21, attack:.08, center:580, sweepTo:1650, peak:.13, out });
  },
  // Snap loose. The rubber band swings past its resting pitch and settles.
  spring(t, out) {
    bend(t, out, [[0,620,0],[8,375,.2],[35,156,.17],[86,580,.12],[131,225,.09],
      [176,458,.066],[217,280,.044],[253,395,.026],[306,320,.016],[360,342,0]], "triangle");
    noiseBurst({ t0:t, dur:.06, center:1250, peak:.14, attack:.004, out });
  },
  slide_up(t, out) {
    bend(t, out, [[0,295,0],[55,284,.1],[210,502,.13],[325,965,.078],[400,1050,0]]);
    noiseBurst({ t0:t, dur:.27, attack:.12, center:500, sweepTo:2300, peak:.105, out });
  },
  // Air escaping around a fluttering balloon neck.
  deflate(t, out) {
    voiced(t, out, { pitch:[495,285,106], vowel:[1430,450], pulse:23, dur:.56, level:.13 });
    noiseBurst({ t0:t, dur:.45, attack:.08, center:2650, sweepTo:680, peak:.18, out });
    bend(t+.34, out, [[0,275,0],[65,217,.06],[113,246,.055],[220,150,0]]);
  },
  patter(t, out) {
    for (const [d, hz] of [[0,355],[.135,290]]) {
      bend(t+d, out, [[0,hz*1.6,0],[6,hz,.16],[33,hz*.65,.038],[110,hz*.53,0]]);
      noiseBurst({ t0:t+d, dur:.09, center:hz*5, sweepTo:720, q:.7, peak:.2, attack:.016, out });
    }
  },
  // Oar entering the water, then a pair of bubbles breaking behind it.
  paddle(t, out) {
    noiseBurst({ t0:t, dur:.26, center:2100, sweepTo:380, q:.55, peak:.3, attack:.06, out });
    bend(t+.075, out, [[0,220,0],[13,255,.16],[61,515,.046],[90,610,0]]);
    bend(t+.208, out, [[0,358,0],[9,395,.1],[48,760,.04],[78,890,0]]);
    noiseBurst({ t0:t+.13, dur:.15, center:1220, sweepTo:2510, peak:.21, attack:.05, out });
  },
  squeak(t, out) {
    bend(t, out, [[0,535,0],[32,825,.11],[62,975,.073],[92,718,.016],
      [126,860,.07],[190,522,0]]);
  },
  // Mama's pretend lion. Round "raaawr" that ends in a small purr.
  roar(t, out) {
    bend(t, out, [[0,132,0],[83,189,.09],[170,224,.124],[324,143,.09],[510,98,.042],[620,88,0]], "triangle");
    bend(t, out, [[0,268,0],[85,378,.06],[175,452,.078],[340,284,.055],[510,196,0]]);
    voiced(t+.23, out, { pitch:[158,116,88], vowel:[460,280], pulse:18, dur:.39, attack:.08, level:.075 });
    noiseBurst({ t0:t, dur:.43, attack:.165, center:1180, sweepTo:390, q:.65, peak:.21, out });
  },
  // A single bite. Crumbs break away after the jaw shuts.
  chomp(t, out) {
    bend(t, out, [[0,525,0],[8,440,.09],[44,245,.065],[103,192,0]], "triangle");
    for (const [d, hz, peak] of [[0,1830,.38],[.032,2810,.32],[.082,1540,.29],[.125,2140,.18]]) {
      noiseBurst({ t0:t+d, dur:.075, center:hz, q:.75, peak, attack:.012, out });
    }
  },
  // Pucker, then the actual kiss at +185 ms.
  mwah(t, out) {
    voiced(t, out, { pitch:[220,325,450], vowel:[350,880], dur:.185, attack:.08, level:.135 });
    noiseBurst({ t0:t+.185, dur:.083, center:2320, sweepTo:880, q:.75, peak:.31, attack:.004, out });
    bend(t+.185, out, [[0,1130,0],[6,865,.082],[25,430,.028],[100,270,0]]);
  },
});
Object.assign(TRIM, {
  stretch:4.3, spring:4.3, slide_up:4, deflate:5, patter:4, paddle:3.8, squeak:5.1, roar:3, chomp:3.35, mwah:4.6,
});

Object.assign(SOUNDS, endingSounds({ bend, noiseBurst, tone, voiced }));
Object.assign(SOUNDS, reedSounds({ bend, noiseBurst, tone, voiced }));
// Only the short, foreground picture/word/tag performances use this mix.
// Keep identical effects in the shop, drawing tools and other rooms quiet.
// Auditioned in 100 ms windows, allowing for a small speaker's bass rolloff.
// Bring breath, cloth and tiny contacts forward without pushing the laughs
// and whistles through hard saturation. The existing bell shaper limits sums.
const STAGE_TRIM = {
  baby_laugh: 1, chuckle: 1, cub_roar: 1.15, giggles: 1.15, boo_answer: 1.2,
  fall_whistle: 1.25, slide_up: 1.25, sock_fizz: 1.25, ding: 1.25, hatch: 1.25,
  wool_flap: 3, whoosh: 2.6, velvet_scritch: 3, purr: 2.4, heel_tap: 2.6,
  frost_pick: 2.6, frost_pose: 2.6, oar_lock: 2.7, antler_jingle: 2.6,
  shop_pick: 4, shop_plop: 2.6, shop_pop: 2.6, shop_cookie: 2.6, shop_hop: 2.3,
  shop_rattle: 3, shop_scrape: 3, shop_lever: 2.5, shop_coil: 2.5, shop_cherry: 3,
};

// One mono sprite, recorded with Sound. Cues share the actual materials
// under her hand. The bell belongs to the payoff, never to a missing part.
const cuts = {
  bead: [.10,.277], snap: [.457,.254], pit: [.791,.297], beep: [1.168,.329],
  bell: [1.577,1.253], drawer: [2.91,.645], spring: [3.635,.691],
  crinkle: [4.406,.735], fold: [5.221,.32], rub: [5.621,.256],
  tip: [5.957,.165], wax: [6.202,1.555], coins: [7.837,.59],
  printWet: [8.507,.39], light: [8.977,.53], held: [9.587,.373],
  chuckle: [10.040,2], foot: [12.120,.245], toe: [12.445,.40],
  munch: [12.925,.586], air: [13.591,.45], giggle: [14.121,.45], cloth: [14.651,.493],
  pulse: [15.224,1.90], jet: [17.204,1.261], vapor: [18.545,.83],
  quack: [19.455,.355], lump: [19.890,.23], swell: [20.200,1.518],
  tipout: [21.798,.82], nose: [22.698,.81], sneeze: [23.588,1.453], liftoff: [25.121,3.045],
  dip: [28.246,.756], gulp: [29.082,.428], ripples: [29.590,1.09],
  wet: [30.760,.572], dab: [31.412,.41], file: [31.902,.474], fine: [32.456,.326],
  press: [32.862,.25], heel: [33.192,.33], pillow: [33.602,1.835], leaf: [35.517,.254],
  powder: [35.851,.335], pour: [36.266,.84], clay: [37.186,.371], sweep: [37.637,.501],
  starfall: [38.218,2.18],
};
let hands, fetchingHands, nextAttempt = 0, contactIndex = 0;
const contacts = ['bead','pit','snap'];
const playingHands = new Set();
const lastTouch = new Map();
const repeats = new Map();
const REPEAT_GAIN = .35;
// These contacts carry beats or actual quantities. Keep the scanner's own
// duplicate-contact guard, and leave authored song and show timings alone.
const rhythmic = new Set(['market_scan', 'shop_count', 'shop_coin',
  'mandir_dhol', 'mandir_dandiya', 'mandir_trumpet', 'doctor_beat',
  'doctor_note1', 'doctor_note2', 'doctor_note3', 'doctor_note4', 'doctor_note5']);
function tapGain(name, scene) {
  if (scene === 'instrument' || scene === 'song' || scene === 'ending' || rhythmic.has(name)) return 1;
  const now = ctx.currentTime, last = repeats.get(name);
  // Count even the quiet taps. A held button stays quiet until a real pause.
  const gain = !last || now - last.at >= .5 ? 1 : last.gain === 1 ? REPEAT_GAIN : 0;
  repeats.set(name, { at: now, gain });
  return gain;
}
function clearHands() {
  stopRooms();
  lastTouch.clear();
  repeats.clear();
  for (const src of playingHands) {
    try { src.stop(); src.disconnect(); } catch {}
  }
  playingHands.clear();
}
function warmHands() {
  if (hands || fetchingHands || !ctx?.decodeAudioData || typeof fetch !== 'function' || Date.now() < nextAttempt) return;
  const ac = ctx;
  fetchingHands = fetch('assets/audio/hands.mp3')
    .then(r => { if (!r.ok) throw Error(); return r.arrayBuffer(); })
    .then(bytes => ac.decodeAudioData(bytes))
    .then(buffer => {
      // The bank ends one spacer after the last cut. Reject stale or partial files.
      const expected = Math.max(...Object.values(cuts).map(([a, d]) => a + d)) + .08;
      if (buffer.duration < expected - .012 || buffer.duration > expected + .08) throw Error();
      // Some decoders retain the MP3 priming frames. Locate the first knock.
      const pcm = buffer.getChannelData(0);
      const onset = pcm.findIndex(v => Math.abs(v) > .15) / buffer.sampleRate;
      const offset = Math.max(0, Math.min(.04, onset - .12));
      const [start, duration] = cuts.wax;
      const wax = ac.createBuffer(1, Math.floor(duration * buffer.sampleRate), buffer.sampleRate);
      const i = Math.round((start + offset) * buffer.sampleRate);
      wax.getChannelData(0).set(pcm.subarray(i, i + wax.length));
      hands = { buffer, offset, wax };
    })
    .catch(() => { nextAttempt = Date.now() + 5000; })
    .finally(() => { fetchingHands = null; });
}
// [fallback, minimum separation in ms, [sample, gain, delay, playback rate]...]
// A repaired order has the same scan and landing, plus the bag unfolding.
const gestures = {
  market_open: ['shop_lever', 550, ['drawer',.93,0,.81], ['bell',.45,.31,1.12]],
  market_pick: ['shop_pick', 75, ['tip',.75], ['wood',.45,0,1.25]],
  market_scan: ['shop_count', 85, ['beep',1], ['wood',1.14,.162,.94]],
  market_five: ['shop_count', 305, ['snap',1.06,0,.87], ['wood',1.08,.074], ['wood',.61,.121,1.12]],
  market_roll: ['shop_coin', 570, ['coins',1.38,0,.91]],
  market_drawer: ['shop_lever', 440, ['drawer',1.02,0,1.1]],
  cat_print: ['heel_tap', 155, ['printWet',.92]],
  cat_light: ['toy_click', 310, ['light',1.21]],
  cat_crunch: ['crunch', 540, ['munch',.49,0,.92]],
  leaf_bite: ['nibble', 325, ['munch',.33,0,1.32]],
  pond_lip: ['bubble', 145, ['gulp',.55,0,1.16]],
  pond_drop: ['bubble', 195, ['lump',.53,0,1.32]],
  pond_dip: ['splash', 360, ['dip',.48,0,1.19]],
  pond_swim: ['splash', 550, ['ripples',.6]],
  brush_load: ['tap', 275, ['wet',.61]],
  brush_dab: ['tap', 175, ['dab',.55]],
  claw_file: ['draw', 163, ['file',.38,0,1.77]],
  claw_smooth: ['tap', 210, ['fine',.68]],
  paw_squeeze: ['squeak', 390, ['swell',.33,0,1.72]],
  paw_ring: ['ding', 1100, ['bell',.41,0,1.13]],
  stamp_press: ['place', 95, ['press',.83]],
  wall_step: ['step', 135, ['heel',.42,0,1.24]],
  wall_toe: ['step', 135, ['leaf',.68]],
  wall_snore: ['pillow_snore', 2900, ['pillow',.65]],
  colour_trail: ['draw', 270, ['powder',.18]],
  colour_pour: ['snow', 380, ['pour',.24]],
  diya_set: ['tap', 170, ['clay',.41]],
  diya_low: ['tap', 170, ['clay',.45,0,.86]],
  broom: ['sheet_swish', 430, ['sweep',.23]],
  sky_bloom: ['pop', 1200, ['starfall',.82]],
  cat_hold: ['squeak', 430, ['held',.66]],
  cat_laugh: ['giggle', 720, ['giggle',.72,0,.94]],
  cat_chuckle: ['chuckle', 1760, ['chuckle',.69]],
  cat_steps: ['patter', 490, ['foot',.69], ['toe',.82,.175], ['foot',.47,.38]],
  cat_back: ['patter', 490, ['toe',.44,0,1.06], ['foot',.7,.175], ['toe',.83,.38,1.06]],
  cat_spin: ['whoosh', 360, ['air',.86,0,1.15]],
  cat_peek: ['spring', 360, ['spring',.71,0,1.34]],
  clinic_heart: ['doctor_heartbeat', 1280, ['pulse',.89,0,1.46]],
  clinic_quick: ['doctor_heartbeat', 1050, ['pulse',.81,0,1.78]],
  clinic_read: ['toy_click', 440, ['beep',.52,0,1.22]],
  clinic_strip: ['doctor_plaster', 225, ['fold',.75,0,1.11], ['tip',.55,.155]],
  fire_jet: ['pour', 760, ['jet',.55,0,.92]],
  steam: ['whoosh', 540, ['vapor',.71]],
  quack: ['duck_call', 240, ['quack',.62,0,1.11]],
  hose_duck: ['duck_call', 290, ['lump',.65,0,1.21], ['quack',.71,.134]],
  hose_lump: ['shop_pop', 78, ['lump',.69,0,1.12]],
  hose_swell: ['stretch', 1280, ['swell',.72]],
  elephant_in: ['mandir_sniff', 720, ['nose',.92,0,1.09]],
  elephant_sneeze: ['mandir_choo', 1380, ['sneeze',.97]],
  pour: ['splash', 620, ['tipout',.66]],
  blast: ['rocket', 2730, ['liftoff',.76]],
  market_mixup: ['squeak', 330, ['spring',.74,0,1.21]],
  market_fix: ['shop_coin', 160, ['beep',1], ['wood',1.1,.16], ['fold',.85,.29,1.2]],
  market_bag: ['unwrap', 300, ['crinkle',1.04,0,1.14]],
  market_stamp: ['place', 120, ['snap',1.3,0,.79], ['fold',.69,.02,1.44]],
  market_pay: ['shop_bell', 600, ['drawer',1.28], ['bell',.93,.12,.92]],
  market_joke: ['boing', 440, ['spring',1.05,0,.72], ['pit',.72,.39,1.18]],
  market_close: ['shop_thunk', 470, ['drawer',.97,0,.83], ['pit',.87,.55,.74]],
  ink_touch: ['tap', 92, ['tip',.59]],
  ink_hint: ['draw', 420, ['rub',.48,0,.78]],
  ink_step: ['place', 105, ['wood',.86,0,1.13]],
  ink_fix: ['pop', 160, ['wood',.99], ['beep',.55,.065,1.12]],
  ink_done: ['ding', 380, ['snap',.87], ['bell',.62,.058,1.05]],
  ink_undo: ['draw', 140, ['fold',.77,0,1.42]],
  step: ['tap', 155, ['foot',.77]],
  way_step: ['step', 188, ['foot',.45,0,.89]],
  way_tug: ['unwrap', 420, ['cloth',.50,0,1.13]],
  way_mend: ['place', 250, ['fold',.65,0,1.28], ['wood',.93,.135,.94]],
};
function gesture(key, scene, level) {
  const [fallback, gap, ...layers] = gestures[key];
  // The bag lands on the last consonant of ek. The drawer opens on the final coin.
  const scale = scene === 'ending' ? .83 : scene !== 'counting' ? 1 : key === 'market_bag' ? .42 : key === 'market_pay' ? .60 : 1;
  const now = ctx.currentTime;
  if ((now - (lastTouch.get(key) ?? -Infinity)) * 1000 < gap) return;
  lastTouch.set(key, now);
  if (!hands) {
    warmHands();
    return playCue(fallback, scene, level);
  }
  for (const [cut, gain, wait = 0, rate = 1] of layers) {
    const wood = cut === 'wood';
    const [at, length] = cuts[wood ? contacts[contactIndex++ % 3] : cut];
    const src = ctx.createBufferSource(), levelNode = ctx.createGain();
    src.buffer = hands.buffer;
    src.playbackRate.value = rate * (wood ? variation() : 1);
    levelNode.gain.value = gain * scale * level;
    src.connect(levelNode).connect(bellMaster);
    src.onended = () => {
      playingHands.delete(src);
      src.disconnect();
      levelNode.disconnect();
    };
    src.start(now + wait, at + hands.offset, length);
    playingHands.add(src);
  }
}

/** Names play() accepts. */
export const NAMES = [...Object.keys(SOUNDS), ...Object.keys(gestures), ...LAUGH_NAMES];
const knownCues = new Set(NAMES);

function readyForEffect() {
  if (muted || effectsGain() === 0 || hidden()) return false;
  if ((!ctx || ctx.state === "closed") && !unlock()) return false;
  // unlock() can discover a persisted mute. resume() is asynchronous and may
  // remain blocked by the browser: do not queue sources whose scheduled stops
  // cannot advance on a suspended audio clock, or replay old taps upon resume.
  if (muted) return false;
  resumeAudio();
  return ctx.state === "running";
}

/** Play a one-shot sound effect by name. Never throws, never blocks. */
export function play(name, scene) {
  if (!knownCues.has(name) || !readyForEffect()) return;
  const level = tapGain(name, scene);
  if (level) playCue(name, scene, level);
}

function playCue(name, scene, level) {
  const recorded = level === 1 ? bellMaster : softBell;
  if (typeof name === 'string' && name.startsWith('laugh_')) {
    const [key, fallback = 'giggle'] = name.split(':');
    try { if (familyLaugh(key, ctx, recorded, clamp01(currentSettings().voiceVolume, 1))) return; }
    catch { /* use the room's original cue */ }
    name = fallback;
  }
  if (Object.hasOwn(gestures, name)) {
    try { gesture(name, scene, level); } catch { /* feedback must never block input */ }
    return;
  }
  const fn = SOUNDS[name];
  if (!fn) return;
  try {
    if (roomSound(name, ctx, recorded, scene === 'ending' ? scene : BELLS.has(name))) return;
  } catch { /* the live fallback is still available */ }
  const trim = ctx.createGain();
  const onStage = scene === "ending";
  trim.gain.value = level * (TRIM[name] || 1) * (onStage ? Math.min(1.55, STAGE_TRIM[name] ?? 1.35) : 1);
  const out = (onStage || BELLS.has(name)) && bellMaster ? bellMaster : master;
  // Offline synthesis should sit at the same soft edge as the recorded effects.
  if (onStage && ctx.createBiquadFilter) {
    const air = ctx.createBiquadFilter();
    air.type = 'highshelf'; air.frequency.value = 2800; air.gain.value = -4;
    trim.connect(air); air.connect(out);
  } else trim.connect(out);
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
let scrStopTimer = 0, stillTimer = 0;

function scratchNodes() {
  if (scr) return scr;
  const src = ctx.createBufferSource();
  const wax = hands?.wax;
  src.buffer = wax || pink();
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = wax ? "lowpass" : "bandpass";
  filter.frequency.value = 2500;
  filter.Q.value = wax ? .5 : 1.2;
  const gain = ctx.createGain();
  gain.gain.value = 0.0001;
  const trim = ctx.createGain();
  trim.gain.value = wax ? 10 : SCRATCH_TRIM;
  src.connect(filter).connect(gain).connect(trim).connect(master);
  src.start(0, wax ? Math.random() * wax.duration : 0);
  scr = { src, filter, gain, trim, wax };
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
  if (n.wax) n.src.playbackRate.setTargetAtTime(.78 + .42 * speed, t, .025);
  n.filter.frequency.setTargetAtTime(n.wax ? 2800 + speed * 3300 : 2200 + speed * 1200, t, 0.05);
  n.gain.gain.cancelScheduledValues(t);
  n.gain.gain.setTargetAtTime(target, t, SCRATCH_ATTACK / 3);
  if (scrStopTimer) { clearTimeout(scrStopTimer); scrStopTimer = 0; }
  // A resting hand often sends no more moves and no lift for seconds.
  clearTimeout(stillTimer);
  stillTimer = setTimeout(stopScratch, 90);
}

/** Fade the scratch out over 120 ms and free the source shortly after. */
export function stopScratch() {
  clearTimeout(stillTimer);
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

// ------------------------------------------------------------------ machine hum
// The soft-serve machine runs while she holds its lever: a low motor and a whirr
// that rise in pitch as the swirl grows (level 0..1 over three coils). It sits
// well under the counting voice (about -24 dBFS at the default sliders).
let hum = null;
const HUM_TRIM = 14, HUM_LEVEL = 0.1;
export function startHum(level = 0) {
  stopHum(true);
  if (!readyForEffect()) return;
  const t = ctx.currentTime;
  const motor = ctx.createOscillator();
  motor.type = "sawtooth";
  const soft = ctx.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 1400;
  const whirr = ctx.createBufferSource();
  whirr.buffer = pink();
  whirr.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 2.2;
  const wobble = ctx.createOscillator(), depth = ctx.createGain(), whirrGain = ctx.createGain();
  wobble.frequency.value = 26;
  depth.gain.value = 0.35;
  whirrGain.gain.value = 1;
  wobble.connect(depth).connect(whirrGain.gain);
  const motorGain = ctx.createGain();
  motorGain.gain.value = 0.1;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(HUM_LEVEL, t + 0.03);
  const trim = ctx.createGain();
  trim.gain.value = HUM_TRIM;
  motor.connect(soft).connect(motorGain).connect(env);
  whirr.connect(band).connect(whirrGain).connect(env);
  env.connect(trim).connect(master);
  for (const node of [motor, whirr, wobble]) node.start(t);
  hum = { motor, whirr, wobble, band, env, trim, soft };
  humLevel(level, 0);
}
export function humLevel(level, glide = 0.06) {
  if (!hum || !ctx) return;
  const v = Math.max(0, Math.min(1.2, Number(level) || 0)), t = ctx.currentTime;
  hum.motor.frequency.setTargetAtTime(110 * Math.pow(2, v * 0.9), t, glide || 0.001);
  hum.band.frequency.setTargetAtTime(1500 * Math.pow(2, v * 0.8), t, glide || 0.001);
}
export function stopHum(now = false) {
  if (!hum || !ctx) return;
  const h = hum, t = ctx.currentTime;
  hum = null;
  h.env.gain.cancelScheduledValues(t);
  h.env.gain.setValueAtTime(HUM_LEVEL, t);
  h.env.gain.linearRampToValueAtTime(0.0001, t + (now ? 0.01 : 0.08));
  for (const node of [h.motor, h.whirr, h.wobble]) try { node.stop(t + (now ? 0.02 : 0.1)); } catch { /* fine */ }
  setTimeout(() => { try { h.trim.disconnect(); } catch { /* gone */ } }, 300);
}

export const sfx = {
  unlock, context, ensure, play, endingTrack, preferMedia: appleTouch, familyCue, scratch, stopScratch, startHum, humLevel, stopHum,
  setMuted, isMuted, NAMES, MASTER_GAIN,
};
export default sfx;
