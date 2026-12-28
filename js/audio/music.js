// music.js - the procedural bed. Gentle pentatonic D major (D E F# A B), 72 bpm,
// a 16-bar loop, two layers: 'play' (pads + plucked arpeggio + soft bass) and
// 'calm' (pads only, arpeggio every other beat), cross-fading over 3 s.
//
// It is a background bed with conservative software attenuation. Device loudness
// is not established by the gain values below. The bed ducks within 70 ms for speech and cheers, with
// the plucked melody receding further to leave the foreground clear.
//
// Riverlight has its own 6/8 score, sharing the same mixer and scheduler.
// Scheduled with a lookahead scheduler (25 ms tick, 100 ms lookahead) so the loop is
// seamless and a throttled tab cannot tear it. Pauses on document.hidden, resumes on
// visible without a click.

import bus from "../world/bus.js";
import * as sfx from "./sfx.js";
import * as settingsMod from "../state/settings.js";
import { halloweenActive, christmasActive } from "../data/season.js";

const S = () => settingsMod.settings || settingsMod.default || settingsMod;
const currentSettings = () => {
  try { const g = S().get; return (g && g()) || {}; } catch { return {}; }
};

function clamp01(n, dflt) {
  const v = Number(n);
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : dflt;
}

// Volume contract (shared with sfx.js and speech.js): settings.volume is the master
// slider (default 0.8), settings.musicVolume is this category's slider (default 0.45).
/** The music category multiplier right now, 0..1. Exported for tests. */
export function musicGain(s) {
  s = s || currentSettings();
  return clamp01(s.volume, 0.8) * clamp01(s.musicVolume, 0.45);
}

// ------------------------------------------------------------------ musical material

const BPM = 72;
const BEAT = 60 / BPM;            // 0.8333 s
const STEP = BEAT / 2;            // eighth note
const STEPS_PER_BAR = 8;
const BARS = 16;
const LOOP_STEPS = BARS * STEPS_PER_BAR;   // 128 steps, 53.3 s

const N = {
  D2: 73.42, A2: 110.0, B2: 123.47,
  A3: 220.0, B3: 246.94,
  D4: 293.66, E4: 329.63, FS4: 369.99, A4: 440.0, B4: 493.88,
  D5: 587.33, E5: 659.25, FS5: 739.99, A5: 880.0, B5: 987.77,
};

// One chord per four bars. Every tone is in the D major pentatonic.
const SECTIONS = [
  { pad: [N.D4, N.FS4, N.A4], bass: N.D2, arp: [N.D5, N.FS5, N.A5, N.FS5] },
  { pad: [N.B3, N.D4, N.FS4], bass: N.B2, arp: [N.B4, N.D5, N.FS5, N.D5] },
  { pad: [N.A3, N.D4, N.E4], bass: N.A2, arp: [N.A4, N.D5, N.E5, N.A5] },
  { pad: [N.D4, N.E4, N.A4], bass: N.D2, arp: [N.D5, N.E5, N.A5, N.E5] },
];

// A two-bar plucked figure. null is a rest; numbers index the section's arp notes.
const FIGURES = [
  [
    0, null, 1, null, 2, null, 1, null,
    3, null, 2, null, 0, null, null, null,
  ],
  [
    0, null, null, 1, 2, null, null, null,
    1, null, 0, null, 3, null, null, null,
  ],
  [
    2, null, 1, null, 0, null, null, null,
    3, null, null, 2, 1, null, 0, null,
  ],
];

// Conservative software attenuation following a reported excessive-volume issue.
// This is 1/4 of the former mix gain (about -12.04 dB), including existing saves.
// It is NOT a measured device loudness or a hearing-safety guarantee.
const MUSIC_PEAK = 0.0825;
let lastAction = 0, quietPause = false;
function playingAgain() {
  if (!ctx) return;
  lastAction = ctx.currentTime;
  if (quietPause) { quietPause = false; applyVolume(2); }
}
const PAD_PEAK = 0.10;
const PLUCK_PEAK = 0.18;
const BASS_PEAK = 0.16;
const FADE = 3.0;          // layer cross-fade, seconds

// ------------------------------------------------------------------ state

let ctx = null;
let mix = null;      // overall bed level
let duckG = null, melodyDuck = null;
let speaking = false, cheerUntil = 0;
let muteG = null;    // mute
let padG = null, pluckG = null, bassG = null;

let started = false;
let startWhenVisible = false;
let running = false;
let timer = 0;
let step = 0;            // position across three 128-step passes
let nextTime = 0;        // ctx time of the next step
let current = "play";
let muted = false;
let muteHalt = 0;        // timer that parks the scheduler once a mute has faded out

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD = 0.1;   // 100 ms

// ------------------------------------------------------------------ graph

function build(shared = sfx.unlock()) {
  if (!shared) return false;
  if (ctx === shared && mix) return true;
  ctx = shared;
  lastAction = ctx.currentTime; quietPause = false;

  muteG = ctx.createGain();
  muteG.gain.value = muted ? 0 : 1;
  muteG.connect(ctx.destination);

  duckG = ctx.createGain();
  duckG.gain.value = 1;
  duckG.connect(muteG);

  mix = ctx.createGain();
  mix.connect(duckG);
  applyVolume(0);

  padG = ctx.createGain(); padG.gain.value = 1; padG.connect(mix);
  melodyDuck = ctx.createGain(); melodyDuck.connect(mix);
  pluckG = ctx.createGain(); pluckG.gain.value = 1; pluckG.connect(melodyDuck);
  if (speaking || cheerUntil > ctx.currentTime) applyDuck();
  bassG = ctx.createGain(); bassG.gain.value = 1; bassG.connect(mix);
  return true;
}

// ------------------------------------------------------------------ voices

// Stop owns already-scheduled notes as well as the lookahead timer. Without
// this registry a long pad can ring beneath Music Band after the bed is stopped.
const activeVoices = new Set();
function trackVoice(oscillator, envelope, onset) {
  const voice = { oscillator, envelope, onset };
  activeVoices.add(voice);
  oscillator.onended = () => {
    activeVoices.delete(voice);
    try { oscillator.disconnect(); } catch { /* already released */ }
    try { envelope.disconnect(); } catch { /* already released */ }
    oscillator.onended = null;
  };
}

function stopVoices(fade = .02) {
  if (!ctx) return;
  const t = ctx.currentTime, end = t + fade;
  for (const voice of activeVoices) {
    const { oscillator, envelope } = voice;
    try {
      // A suspended or replaced context may never advance far enough for a
      // tail or onended. Retire these voices before a later resume.
      // Don't ramp a future note from the GainNode's default value of 1.
      if (!fade || ctx.state !== 'running' || voice.onset >= t) {
        oscillator.stop();
        oscillator.onended?.();
        continue;
      }
      const gain = envelope.gain;
      if (typeof gain.cancelAndHoldAtTime === 'function') gain.cancelAndHoldAtTime(t);
      else { const value = gain.value; gain.cancelScheduledValues(t); gain.setValueAtTime(value, t); }
      gain.linearRampToValueAtTime(0, end);
      oscillator.stop(end);
    } catch {
      // A closed context or already-ended voice must not retain a connection.
      try { oscillator.stop(); } catch { /* already stopped */ }
      oscillator.onended?.();
    }
  }
  activeVoices.clear();
}


function pad(freq, t, dur) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "triangle";
  o.frequency.value = freq;
  // Slow swell in, slow fall out: nothing in a pad should ever have an edge.
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(PAD_PEAK, t + 1.2);
  g.gain.setValueAtTime(PAD_PEAK, t + dur - 1.6);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(padG);
  trackVoice(o, g, t);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function pluck(freq, t, peak) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "sine";
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  o.connect(g).connect(pluckG);
  trackVoice(o, g, t);
  o.start(t);
  o.stop(t + 1.0);
}

function bass(freq, t) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "sine";
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(BASS_PEAK, t + 0.15);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
  o.connect(g).connect(bassG);
  trackVoice(o, g, t);
  o.start(t);
  o.stop(t + 2.3);
}

// Seasonal colour shares the pluck bus, so calm mode, voice ducking, category
// volume and mute all apply to it exactly as they do to the original arpeggio.
function seasonalNote(freq, t, { type = "sine", peak, attack, decay }) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  o.connect(g).connect(pluckG);
  trackVoice(o, g, t);
  o.start(t);
  o.stop(t + attack + decay + 0.05);
}

function seasonalPluck(freq, t, onBeat, i) {
  if (i % 4 === 0) {
    // Rounded celesta: a sine bell with a much quieter octave, no metallic edge.
    seasonalNote(freq, t, { peak: 0.105, attack: 0.025, decay: 0.95 });
    seasonalNote(freq * 2, t, { peak: 0.015, attack: 0.035, decay: 0.5 });
  } else {
    // The short triangle is the soft pizzicato answer between the celesta notes.
    seasonalNote(freq, t, { type: "triangle", peak: 0.07 * (onBeat ? 1 : 0.75), attack: 0.018, decay: 0.35 });
  }
}

// ------------------------------------------------------- Riverlight, "Two Paws Aboard"
// A B D A is the call in river-sound's launch and night-sound's goodnight.
// Six eighths per bar. Lower case is the upper octave, '-' holds a note,
// '.' breathes, and 1..4 let her last four sail marks answer the call.
const call = [
  'ABdA-.', 'F-E.D.', 'E-.AB.', 'A--...',
  '1.23.4', '...FE.', 'D--...', '......',
];
const crossing = [
  'd-.ABd', 'B-.A.F', 'E.FA-B', 'A--..F',
  'ABd.e.', 'f-.edB', 'A--.FE', 'D--...',
];
const paws = [
  'A.B.d.', 'A...FA', 'B.B..d', '...A..',
  '12.34.', '...F.A', 'E.D..B', 'A.....',
];
const moon = [
  'A-Bd--', 'A--.F.', 'E--.D.', 'F--...',
  '1--2..', '3--4..', 'E-.F-E', 'D---..',
];
const tuck = [
  'd--.BA', 'F---..', 'E--.F.', 'A--...',
  'A--B..', 'd--A..', 'F-.E..', 'D----.',
];
const answer = [
  'F--.AB', 'd--...', 'B-.A.F', 'E--...',
  '...DEF', 'A-.F..', 'D---..', '......',
];
const reflection = [
  '......', '1-2.34', '......', 'A--.B.',
  'd---..', 'A--...', 'F--E..', 'D---..',
];
// Vary the orchestration and tempo at page turns, never on each scribble.
// One circuit is four eight-bar phrases, roughly 50 to 90 seconds.
const movements = {
  draw:   { pulse: .327, level: .90, phrases: [call, answer, moon, reflection] },
  lake:   { pulse: .254, level: 1,   phrases: [crossing, call, paws, answer], rocking: true },
  invite: { pulse: .336, level: .89, phrases: [answer, call, moon, reflection] },
  picnic: { pulse: .271, level: .94, phrases: [paws, call, crossing, reflection], rocking: true },
  end:    { pulse: .354, level: .84, phrases: [answer, reflection, call, moon] },
  walk:   { pulse: .388, level: .83, phrases: [moon, answer, call, reflection], night: true },
  sleep:  { pulse: .462, level: .72, phrases: [tuck, reflection, moon, reflection], night: true },
};
const melodyHz = { D:N.D4, E:N.E4, F:N.FS4, A:N.A4, B:N.B4, d:N.D5, e:N.E5, f:N.FS5 };
const harmony = {
  D: [146.83, N.A3, N.FS4],
  B: [N.B2, 185, N.D4],
  E: [164.81, N.B3, N.D4],
  A: [N.A2, N.E4 / 2, N.D4],
};
const chords = ['DBEADBAD', 'DBEABADD', 'DDEABADD', 'DBAABADD'];
const markScale = [-12, -10, -7, -5, -3, 0, 2, 5, 7, 9, 12];
let marks = [];
let movement = null;

// The low string speaks a little sharp then settles. The upper string of
// each pair arrives a few milliseconds behind, as if brushed with a thumb.
function string(out, t, hz, level, attack, hold, length, bend = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(hz * (1 + bend), t);
  if (bend) o.frequency.exponentialRampToValueAtTime(hz, t + attack + .033);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + attack);
  g.gain.linearRampToValueAtTime(level * .64, t + hold);
  g.gain.exponentialRampToValueAtTime(level * .005, t + length - .012);
  g.gain.linearRampToValueAtTime(0, t + length);
  o.connect(g).connect(out);
  trackVoice(o, g, t);
  o.start(t);
  o.stop(t + length);
}

function sailStep(i, time) {
  const part = movements[movement];
  if (!part) return; // ice cream in flight, or the final snore
  const phrase = Math.floor(i / 48), bar = Math.floor(i / 6) % 8, beat = i % 6;
  const { pulse, night, rocking } = part;
  const short = movement === 'picnic' && phrase % 2 === 0;
  const t = time + [0,.017,.003,.009,.021,.005][beat];
  const loud = part.level * [1,.88,.95,.72][phrase];
  const [root, fifth, top] = harmony[chords[phrase][bar]];
  if (!beat && (bar !== 7 || phrase === 1)) {
    const length = pulse * (short ? 3 : 6);
    string(bassG, t, root, .24*loud, .029, .13, length, .008);
    string(bassG, t+.007, root*2, .083*loud, .016, .065, length*.54);
    if (!short) {
      // In the lullaby the dyad rises and falls with the blanket.
      string(padG, t+.023, fifth, .108*loud, .27, length*.56, length*1.16);
      string(padG, t+.058, top, .089*loud, .34, length*.58, length*1.12, -.004);
    }
  }
  if (rocking && phrase !== 3 && bar !== 7 && (beat === 3 || (beat === 2 && bar % 2 === 0))) {
    const hz = beat === 3 ? top : fifth;
    string(bassG, t, hz, .155*loud, .016, .063, short ? .29 : .53, .009);
    string(bassG, t+.006, hz*2, .037*loud, .009, .031, .19);
  }
  const notes = part.phrases[phrase][bar], key = notes[beat];
  if (key === '.' || key === '-') return;
  const f = (melodyHz[key] || marks[key-1] || [N.A4,N.B4,N.D5,N.A4][key-1]);
  const hz = night ? f / 2 : f;
  let held = 1;
  while (notes[beat+held] === '-') held++;
  const length = pulse * held;
  const level = loud * [.37,.26,.31,.34,.27,.25][beat] * (f > N.D5 ? .84 : 1);
  const ring = length + (short ? .12 : night ? 1.1 : .61);
  const attack = short ? .011 : night ? .055 : .023;
  string(pluckG, t, hz, level, attack, length * (short ? .24 : .55), ring, short ? .013 : -.006);
  string(pluckG, t+.005, hz*2.003, level*(night ? .22 : .17), .009, .042, ring*.51);
  if (short) string(pluckG, t, hz*3.96, level*.09, .007, .023, .147);
  else string(pluckG, t+.037, hz*.997, level*.17, .094, length*.59, ring*1.05);
}

function resting() { return movement === 'pause' || movement === 'asleep'; }

function score(name) {
  if (movement === name) return;
  stopVoices(name === 'pause' ? .024 : .14);
  movement = name;
  step = 0;
  if (resting()) { haltLoop(); return; }
  // Let the hand-played launch/hug sing the marks first. The final sleep
  // cue is a complete arrangement of this theme by night-sound.
  const delay = name === 'lake' ? 1.03 : name === 'end' ? 2.4 : .08;
  if (running) nextTime = ctx.currentTime + delay;
  else if (started) runLoop(delay);
}

bus.on('voyage:marks', pitches => {
  marks = pitches.slice(-4).map(pitch => {
    const note = markScale.reduce((a, b) => Math.abs(pitch-a) < Math.abs(pitch-b) ? a : b);
    return 440 * 2 ** (note / 12);
  });
});
bus.on('voyage:score', stage => {
  const name = ['hide','guess','serve'].includes(stage) ? 'picnic' : stage;
  if (Object.hasOwn(movements, name) || name === 'pause' || name === 'asleep') score(name);
});
bus.on('screen:leave', ({ id, next } = {}) => {
  if (id !== 'riverlight' && id !== 'moonpath') return;
  if (next === 'moonpath' || next === 'riverlight') return;
  marks = [];
  score(null);
});

// ------------------------------------------------------------------ scheduler

function scheduleStep(i, t) {
  if (current === 'mandir') {
    // Plucked open strings alternate tonic, fifth and octave. A quieter
    // second partial gives the lingering string its tanpura-like resonance.
    if (i % 2 === 0) {
      const f = [146.83, 220, 293.66, 146.83][Math.floor(i / 2) % 4];
      seasonalNote(f, t, {type:'triangle', peak:.31, attack:.04, decay:2.2});
      seasonalNote(f * 2.004, t, {peak:.099, attack:.08, decay:1.7});
    }
    if (i % 32 === 17) {
      seasonalNote(1175,t,{peak:.037,attack:.04,decay:.12});
      seasonalNote(1480,t+.17,{peak:.03,attack:.03,decay:.15});
    }
    return;
  }
  const bar = Math.floor(i / STEPS_PER_BAR);
  const section = SECTIONS[Math.floor(bar / 4) % SECTIONS.length];
  const preferences = currentSettings();
  const seasonal = halloweenActive(preferences);
  const winter = christmasActive(preferences);

  // Pads: one chord every four bars, held for the whole section.
  if (i % (STEPS_PER_BAR * 4) === 0) {
    const dur = STEP * STEPS_PER_BAR * 4;
    for (const f of section.pad) pad(f, t, dur);
  }

  // Bass root on the downbeat of each bar (play layer only; calm fades it out).
  if (i % STEPS_PER_BAR === 0) bass(section.bass, t);

  // Plucked arpeggio.
  const figure = FIGURES[Math.floor(i / LOOP_STEPS)];
  const slot = figure[i % figure.length];
  if (slot != null) {
    const onBeat = i % 4 === 0;   // every other beat, for the calm layer
    if (current === "play" || onBeat) {
      const freq = section.arp[slot % section.arp.length];
      if (seasonal) seasonalPluck(freq, t, onBeat, i);
      else if (winter && onBeat) {
        seasonalNote(freq, t, { peak: .092, attack: .028, decay: .85 });
        if (i % 8 === 0) seasonalNote(freq * 2, t + .12, { peak: .024, attack: .025, decay: .62 });
      } else pluck(freq, t, PLUCK_PEAK * (onBeat ? 1 : 0.75));
    }
  }

  // One light chime per four bars. Calm keeps only its sparse, lower celesta.
  if (seasonal && current === "play" && i % (STEPS_PER_BAR * 4) === 24) {
    seasonalNote(section.arp[0] * 2, t, { peak: 0.025, attack: 0.05, decay: 1.4 });
  }
}

function tick() {
  // A denied/pending resume has a frozen audio clock. Do not accumulate notes
  // there; a later running clock schedules only the current musical position.
  if (!ctx || !running || ctx.state !== "running" || hidden()) return;
  // Give her space to think. Use the existing audio clock so a parked
  // or muted room never needs a separate timer.
  if (!quietPause && ctx.currentTime - lastAction >= 10) {
    quietPause = true;
    applyVolume(4);
  }
  while (nextTime < ctx.currentTime + SCHEDULE_AHEAD) {
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.02;  // woken from a throttle
    if (movement) {
      sailStep(step, nextTime);
      nextTime += movements[movement]?.pulse || STEP;
      step = (step + 1) % 192;
    } else {
      scheduleStep(step, nextTime);
      nextTime += STEP;
      step = (step + 1) % (LOOP_STEPS * FIGURES.length);
    }
  }
}

// While muted the scheduler is parked: no 40 Hz timer and no silent notes to render.
function runLoop(delay = .06) {
  if (running || !ctx || hidden() || muted || resting()) return;
  running = true;
  nextTime = ctx.currentTime + delay;
  timer = setInterval(tick, LOOKAHEAD_MS);
  tick();
}

function haltLoop() {
  running = false;
  if (timer) { clearInterval(timer); timer = 0; }
}

// ------------------------------------------------------------------ api

/** Start the bed. Idempotent, and only ever after a user gesture (sfx.unlock()). */
export function start() {
  if (started) { if (!running && !hidden()) runLoop(); return; }
  if (hidden()) { startWhenVisible = true; return; }
  startWhenVisible = false;
  // The first graph must start at zero for a persisted mute. Applying a fade
  // after building it lets the first scheduled notes escape during that fade.
  const s = currentSettings();
  if (typeof s.muted === "boolean") mute(s.muted);
  if (!build()) return;                       // no WebAudio or no gesture yet
  applyLayer(0);        // a layer() call made before start() still counts
  started = true;
  step = 0;
  runLoop();
}

function applyLayer(seconds) {
  if (!ctx || !padG) return;
  const t = ctx.currentTime;
  const ramp = (node, to) => {
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(node.gain.value, t);
    if (seconds > 0) node.gain.linearRampToValueAtTime(to, t + seconds);
    else node.gain.setValueAtTime(to, t);
  };
  if (current === "calm") { ramp(padG, 1.15); ramp(pluckG, 0.45); ramp(bassG, 0.0); }
  else { ramp(padG, 1.0); ramp(pluckG, 1.0); ramp(bassG, 1.0); }
}

/** Cross-fade between the full 'play' bed and the 'calm' pads-only bed over 3 s. */
export function layer(name) {
  const nextLayer = name === 'mandir' ? name : name === 'calm' ? 'calm' : 'play';
  if (current !== nextLayer && (current === 'mandir' || nextLayer === 'mandir')) {
    stopVoices();
    step = 0;
    if (ctx) nextTime = ctx.currentTime + .03;
  }
  current = nextLayer;
  applyLayer(FADE);
}

/** Which layer is playing. */
export function currentLayer() { return current; }

// The plucked line shares the narrator's register, so it recedes a little
// further than the pads and bass. Both releases follow the audio clock.
let picturePlaying = false;
bus.on('picture:audio', active => { picturePlaying = active; applyDuck(); });
function applyDuck() {
  if (!ctx || !melodyDuck) return;
  const t = ctx.currentTime;
  function ramp(param, low) {
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
    else {
      const value = param.value;
      param.cancelScheduledValues(t);
      param.setValueAtTime(value, t);
    }
    if (picturePlaying || speaking || cheerUntil > t) {
      param.linearRampToValueAtTime(low, t + 0.07);
      if (picturePlaying || speaking) return;
      const end = Math.max(t + 0.07, cheerUntil);
      param.setValueAtTime(low, end);
      param.linearRampToValueAtTime(1, end + 0.6);
    } else param.linearRampToValueAtTime(1, t + 0.6);
  }
  ramp(duckG.gain, 0.4);
  ramp(melodyDuck.gain, 0.72);
}

export function duck(on) {
  speaking = !!on;
  applyDuck();
}

/** Ramp the bed's overall level to MUSIC_PEAK * musicGain(). seconds=0 jumps immediately. */
function applyVolume(seconds) {
  if (!ctx || !mix) return;
  const target = MUSIC_PEAK * musicGain() * (quietPause ? .38 : 1);
  const t = ctx.currentTime;
  const gain = mix.gain;
  if (seconds <= 0) {
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(target, t);
    return;
  }
  // A read of .value can still be the default 1 before an audio block
  // renders. Hold the scheduled level instead of starting the fade at unity.
  if (typeof gain.cancelAndHoldAtTime === 'function') gain.cancelAndHoldAtTime(t);
  else {
    const at = Math.min(MUSIC_PEAK, Math.max(0, gain.value));
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(at, t);
  }
  gain.linearRampToValueAtTime(target, t + seconds);
}

/** Mute just the music (the sfx master has its own mute). The bed fades for 150 ms,
 *  then its scheduler stops until unmuted; unmuting picks the tune up where it was. */
export function mute(on) {
  muted = !!on;
  clearTimeout(muteHalt); muteHalt = 0;
  if (!ctx || !muteG) return;
  const t = ctx.currentTime;
  muteG.gain.cancelScheduledValues(t);
  muteG.gain.setValueAtTime(muteG.gain.value, t);
  muteG.gain.linearRampToValueAtTime(muted ? 0 : 1, t + 0.15);
  if (muted) muteHalt = setTimeout(() => { muteHalt = 0; if (muted) { haltLoop(); stopVoices(); } }, 200);
  else if (started) runLoop();
}

export function isMuted() { return muted; }
// A muted bed still counts as playing, as it did before the scheduler parked:
// Music Band restores the bed on exit from this, then the mute keeps it quiet.
export function isPlaying() { return running || (started && (muted || resting()) && !hidden()); }

/** Stop the bed and fade any active/future voices within 20 ms. */
export function stop() {
  startWhenVisible = false;
  clearTimeout(muteHalt); muteHalt = 0;
  haltLoop();
  stopVoices();
  started = false;
}

// ------------------------------------------------------------------ wiring

function hidden() {
  return typeof document !== "undefined" && document.hidden;
}

function parkForReturn() {
  haltLoop();
  stopVoices(0);
  // Begin a fresh bar with its accompaniment, even if the interrupted
  // phrase ended on a long rest. Never catch up missing notes.
  if (movement) step = Math.floor(step / 6) * 6;
  else if (current !== 'mandir') step = Math.floor(step / 32) * 32;
  cheerUntil = 0;
}

bus.on('audio:replaced', () => {
  const shared = sfx.context();
  if (!ctx || !shared || ctx === shared) return;
  parkForReturn();
  muteG.disconnect();
  ctx = mix = muteG = duckG = melodyDuck = padG = pluckG = bassG = null;
  if (started && build(shared)) {
    applyLayer(0);
    runLoop();
  }
});

bus.on("sfx:cheer", ({ end }) => {
  cheerUntil = end;
  applyDuck();
});
bus.on("say:start", () => duck(true));
bus.on("say:end", () => duck(false));
bus.on("mute:changed", (d) => {
  const v = typeof d === "boolean" ? d : d && (d.muted ?? d.value);
  mute(!!v);
});

// A volume slider move (settings.volume / settings.musicVolume) must be heard right
// away, mid-bar: ramp the bed's overall gain, same as a layer cross-fade.
bus.on("settings:changed", () => applyVolume(0.3));
bus.on("stroke:move", playingAgain);

if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", playingAgain, { capture: true, passive: true });
  document.addEventListener("keydown", playingAgain, true);
  document.addEventListener("visibilitychange", () => {
    if (startWhenVisible && !document.hidden) { start(); return; }
    if (!started) return;
    if (document.hidden) {
      parkForReturn();
    } else if (ctx) {
      // sfx owns recovery, including WebKit interruption and replacement.
      applyDuck();
      runLoop();
    }
  });
}

export const music = {
  start, layer, currentLayer, duck, mute, isMuted, isPlaying, stop,
  BPM, BARS,
};
export default music;
