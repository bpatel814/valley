/*
 * A moving hand makes the wind, pencil and wake above the shared score.
 * The tune is four marks on the sail, in the Valley bed's D pentatonic.
 * All times inside a gesture are milliseconds from visual contact.
 */
import { context, ensure, effectsInput, effectsGain, isMuted } from '../audio/sfx.js';
import { on } from './bus.js';

const gaps = {
  rub: 47, stroke: 106, motif: 740, flutter: 240, launch: 900,
  plip: 97, wake: 101, knock: 82, fish: 385, mew: 665, purr: 1030,
  leap: 263, catch: 232, stretch: 78, pop: 225, splat: 310,
  cherry: 61, land: 274, hug: 1320, page: 330, wicker: 245, paws: 223, gulp: 360,
};

const ratio = steps => 2 ** (steps / 12);
const scale = [-12, -10, -7, -5, -3, 0, 2, 5, 7, 9, 12];
function note(pitch) {
  const step = scale.reduce((a, b) => Math.abs(pitch - a) < Math.abs(pitch - b) ? a : b);
  return 440 * ratio(step);
}

let fibre;
function grain(ctx) {
  if (fibre?.sampleRate !== ctx.sampleRate) {
    fibre = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = fibre.getChannelData(0);
    let seed = 113;
    for (let i = 0; i < samples.length; i++) {
      seed = seed * 16807 % 2147483647;
      samples[i] = seed / 1073741824 - 1;
    }
  }
  return fibre;
}

// strength = 0..1.5, pitch = signed semitones. Only a pen lift adds a note.
// Supplying up to four prior lift pitches lets a saved sail sing on a later visit.
export function createRiverSound(priorPitches = []) {
  const tune = Array.isArray(priorPitches)
    ? priorPitches.filter(Number.isFinite).slice(-4).map(note) : [];
  const played = new Map();
  let disposed = false, stillUntil = 0;
  let line, clock;
  function hush() {
    if (!line) return;
    const { output, sources } = line;
    line = null;
    const ctx = output.context, t = ctx.currentTime;
    const end = t + (ctx.state === 'running' && !globalThis.document?.hidden ? .017 : 0);
    output.gain.setValueAtTime(1, t);
    output.gain.linearRampToValueAtTime(0, end);
    if (end === t || !sources.size) output.disconnect();
    for (const source of sources) {
      try { source.stop(end); } catch { /* already ended */ }
    }
  }

  function quiet() {
    if (globalThis.document?.hidden || isMuted() || !effectsGain()) hush();
  }
  const offMute = on('mute:changed', quiet);
  const offVolume = on('settings:changed', quiet);
  globalThis.document?.addEventListener('visibilitychange', quiet);

  function play(name, strength = 1, pitch = 0) {
    if (disposed) return;
    if (name === 'pause') {
      hush();
      stillUntil = (context()?.currentTime || 0) + .42;
      return;
    }
    if (!Object.hasOwn(gaps, name) || !(strength > 0)) return;
    const p = Number.isFinite(pitch) ? Math.max(-12, Math.min(12, pitch)) : 0;
    try {
      if (name === 'stroke') {
        tune.push(note(p));
        if (tune.length > 4) tune.shift();
      }
      if (globalThis.document?.hidden || isMuted() || !effectsGain()) return;
      const current = context();
      const ctx = current?.state === 'running' ? current : ensure();
      if (ctx?.state !== 'running' || isMuted()) return;
      // A replacement iPad context starts at zero, even if we already
      // hushed every source. Retire both the old graph and its timestamps.
      if (ctx !== clock) {
        clock = ctx;
        played.clear();
        stillUntil = 0;
        hush();
      }
      if (ctx.currentTime - played.get(name) < gaps[name] / 1000) return;
      if (ctx.currentTime < stillUntil && ['rub', 'wake', 'stretch'].includes(name)) return;
      if (!line) {
        const output = ctx.createGain();
        output.connect(effectsInput());
        line = { output, sources: new Set() };
      }
      if (line.sources.size >= 52) return;
      played.set(name, ctx.currentTime);
      gesture(ctx, line, name, Math.min(1.5, strength), ratio(p), tune);
    } catch { /* A lost audio device cannot interrupt play. */ }
  }

  function dispose() {
    disposed = true;
    offMute();
    offVolume();
    globalThis.document?.removeEventListener('visibilitychange', quiet);
    hush();
  }
  return { play, dispose };
}

function gesture(ctx, { output, sources }, name, level, key, tune) {
  const start = ctx.currentTime + .003;
  const wobble = .955 + Math.random() * .09;
  // Rounded attack, a short shoulder for weight, then a decay to true zero.
  // Both an oscillator and the centre of a brush of noise follow a pitch curve.
  function layer(delay, ms, hz, amp, attack, shoulder, q) {
    const t = start + delay / 1000, end = t + ms / 1000;
    const env = ctx.createGain();
    const src = q ? ctx.createBufferSource() : ctx.createOscillator();
    let voice = src;
    if (q) {
      src.buffer = grain(ctx);
      voice = ctx.createBiquadFilter();
      voice.type = 'bandpass';
      voice.Q.value = q;
      src.connect(voice);
    }
    const path = Array.isArray(hz) ? hz : [hz];
    voice.frequency.setValueAtTime(path[0], t);
    for (let i = 1; i < path.length; i++) {
      voice.frequency.exponentialRampToValueAtTime(path[i], t + (end - t) * i / (path.length - 1));
    }
    const peak = amp * level;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(peak, t + attack / 1000);
    env.gain.linearRampToValueAtTime(peak * .66, t + Math.max(attack + 1, shoulder * ms) / 1000);
    env.gain.exponentialRampToValueAtTime(Math.max(.00001, peak * .01), end - .004);
    env.gain.linearRampToValueAtTime(0, end);
    voice.connect(env).connect(output);
    sources.add(src);
    src.onended = () => {
      sources.delete(src);
      src.onended = null;
      src.disconnect();
      if (q) voice.disconnect();
      env.disconnect();
      if (!sources.size && output.gain.value === 0) output.disconnect();
    };
    if (q) src.start(t, Math.random() * .85);
    else src.start(t);
    src.stop(end);
  }
  const tone = (d, ms, hz, a, attack = 4, shoulder = .19) =>
    layer(d, ms, hz, a, attack, shoulder, 0);
  const brush = (d, ms, hz, a, attack = 5, shoulder = .34, q = .85) =>
    layer(d, ms, hz, a, attack, shoulder, q);

  // Soft felt on a wooden bar. The very short, slightly sharp partial at the
  // front keeps quiet notes recognisable through a small tablet speaker.
  function mallet(d, f, a, length = 1) {
    tone(d, 480 * length, [f * 1.002, f, f], a, 9, .13);
    tone(d, 195 * length, f * 2.004, a * .24, 6, .09);
    tone(d, 89 * length, f * 3.96, a * .13, 4, .08);
    brush(d, 42, [1740, 620], a * .38, 3);
  }
  function echo(d, pace, a) {
    const notes = tune.length ? tune : [440, 494, 587.33, 440];
    const beats = [0, 1, 1.75, 3];
    notes.forEach((f, i) => mallet(d + beats[i] * pace, f, a * [1, .74, .88, .8][i], pace / 188));
  }
  function drop(d, f, a) {
    tone(d, 89, [f * .67, f, f * 1.56, f * 1.84], a, 5, .33);
    tone(d + 3, 53, [f * 1.48, f * 2.53], a * .22, 2);
    brush(d, 43, [1900, 790], a * .42, 3);
  }
  function wood(d, f, a) {
    tone(d, 148, [1.08 * f, f, .97 * f], a, 3, .11);
    tone(d, 81, [2.57 * f, 2.41 * f], a * .52, 2);
    tone(d, 51, 4.77 * f, a * .22, 2);
    brush(d, 49, [2400, 580], a * .76, 2);
  }
  function cloth(d, a) {
    brush(d, 163, [510, 1750, 620], 1.24 * a, 31, .49);
    brush(d + 73, 122, [2470, 710], .83 * a, 12, .27);
    brush(d + 154, 144, [640, 2010, 880], .66 * a, 25, .42);
  }

  switch (name) {
    case 'rub': {
      const f = (650 + 485 * level) * wobble * key;
      brush(0, 99, [f * .72, f, f * .69], .65, 18, .52, 1.78);
      brush(11, 57, [f * 2.1, f * 1.51], .16, 6, .41, 2.2);
      // The wax catches on the canvas at uneven intervals.
      brush(7 + Math.random() * 22, 36, [f * .52, f * .43], 1.14, 7, .46, 5.7);
      break;
    }
    case 'stroke': mallet(0, tune[tune.length - 1], .42, .78); break;
    case 'motif': echo(0, 208, .54); break;
    case 'flutter':
      cloth(0, .86);
      tone(21, 172, [114, 228, 139, 107], .27, 15, .35);
      tone(166, 117, [163, 301, 182], .18, 16, .26);
      break;
    case 'launch':
      wood(0, 254, .58);
      brush(39, 459, [390, 1460, 620], 1.26, 79, .52);
      drop(104, 385, .34);
      drop(180, 703, .23);
      echo(218, 188, .62);
      break;
    case 'plip': drop(0, 610 * key * wobble, .62); break;
    case 'wake': {
      const f = 206 + 216 * Math.random();
      brush(0, 286, [254, 488 * wobble, 273], .71, 74, .58, .96);
      brush(41, 183, [980 * wobble, 520], .39, 27, .58, 2.3);
      tone(16, 116, [f * .73, f, f * 1.4, f * 1.38], .092, 13, .42);
      tone(77, 66, [f * 1.43, f * 1.91, f * 2.48], .058, 7, .37);
      break;
    }
    case 'knock': wood(0, 354 * key * wobble, .65); break;
    case 'wicker':
      // A hollow basket, then the handle rocking back to its rim.
      wood(0, 245 * key, .61);
      brush(6, 205, [490, 2080, 865], 1.02, 23, .38, 1.23);
      wood(108, 463 * key * wobble, .29);
      wood(196, 442 * key * wobble, .19);
      break;
    case 'paws':
      // Forepaws touch the picnic rug a fraction before the back paws.
      for (const [d, f, v] of [[0, 326, 1], [94, 255, .81]]) {
        tone(d, 142, [f * 1.15, f * .74, f * .62], .44 * v, 8, .22);
        brush(d, 138, [1502, 620, 384], 1.12 * v, 9, .22);
      }
      break;
    case 'fish':
      brush(0, 178, [550, 1970, 1120], 1.36, 23, .42);
      drop(9, 370 * key, .55);
      drop(69, 627 * key, .36);
      tone(103, 200, [639, 917, 1067, 1047, 790].map(f => f * key), .24, 37, .62);
      break;
    case 'mew': {
      // Chellar's questioning call. The upper harmonics open late and tuck
      // away before the last down-turn. A tiny intake precedes the pitch.
      const bend = [277, 297, 312, 306, 324, 416, 503, 553, 588, 576, 580,
        568, 549, 516, 483, 449, 439, 422, 383, 364, 349, 351, 336, 319, 280]
        .map(f => f * Math.sqrt(key) * wobble);
      brush(0, 138, [490, 950], .35, 30);
      tone(15, 600, bend, .3, 76, .74);
      tone(15, 600, bend.map(f => f * 2), .24, 180, .53);
      tone(15, 600, bend.map(f => f * 3), .14, 148, .42);
      tone(15, 600, bend.map(f => f * 4), .092, 145, .38);
      tone(15, 600, bend.map(f => f * 5), .066, 154, .36);
      tone(15, 600, bend.map(f => f * 6), .035, 127, .28);
      tone(15, 600, bend.map(f => .51 * f), .092, 42, .19);
      brush(111, 374, [2420, 1360, 867], .47, 84, .49, 3.5);
      break;
    }
    case 'purr': {
      // Two breaths of 24 Hz throat pulses. Leave the audible harmonics in
      // the low mids, where a small speaker can play them.
      for (const [d, f, v] of [[0, 24, 1], [495, 26, .85]]) {
        for (const n of [7, 8, 9, 13, 14, 15, 16]) {
          tone(d, 555, [f * n, .978 * f * n, f * n], v * (n < 10 ? .078 : .065), 95, .74);
        }
        brush(d, 550, [580, 393], .5 * v, 109, .64);
      }
      break;
    }
    case 'leap':
      wood(0, 253, .45);
      tone(15, 367, [226, 182, 354, 555, 476, 632, 679], .55, 31, .53);
      tone(19, 289, [456, 362, 745, 1115, 963], .14, 27, .46);
      brush(50, 349, [480, 1920], .91, 81, .42);
      break;
    case 'catch':
      brush(0, 184, [1390, 470], 1.64, 11, .23);
      tone(0, 229, [376, 186, 139, 152], .7, 9, .28);
      wood(58, 317, .45);
      drop(143, 412, .39);
      drop(216, 664, .24);
      break;
    case 'stretch':
      tone(0, 137, [208, 253, 248, 279].map(f => f * key), .22, 28, .58);
      tone(0, 116, [417, 498, 493, 543].map(f => f * key), .119, 28, .51);
      brush(7, 113, [1010 * key, 530], .65, 19, .38, 2);
      break;
    case 'pop':
      brush(0, 76, [2130, 580], 1.14, 4, .22);
      tone(0, 117, [237, 408, 793, 876], .82, 6, .29);
      tone(73, 376, [415, 623, 837, 987, 1093, 1118], .36, 35, .57);
      brush(61, 337, [470, 2200], .83, 67, .54);
      break;
    case 'splat':
      // Contact, sideways squish, two flecks and a delayed last drip.
      tone(0, 194, [428, 205, 156, 121], .8, 6, .27);
      brush(0, 145, [2190, 820, 391], 1.6, 4, .29);
      tone(34, 175, [171, 248, 188, 147], .39, 14, .37);
      brush(39, 241, [620, 1770, 680], 1.31, 26, .36);
      for (let i = 0; i < 4; i++) {
        const f = 350 + (i * 239) % 403;
        tone(29 + i * 26, 81, [f, f * 1.7, f * 1.3], .24 - i * .034);
      }
      drop(73, 618, .31);
      drop(141, 346, .34);
      drop(348, 495, .39);
      break;
    case 'gulp':
      // A soft lip smack, the scoop sliding down, then a tiny hiccup.
      brush(0, 97, [2410, 740, 551], 1.4, 6, .21);
      tone(0, 97, [815, 460, 233, 172], .52, 4, .25);
      tone(69, 222, [233, 318, 294, 165, 139], .42, 21, .48);
      tone(70, 178, [473, 636, 581, 334], .16, 19, .47);
      brush(87, 172, [490, 854, 340], .72, 33);
      tone(319, 106, [286, 319, 436, 419], .27, 16, .43);
      break;
    case 'cherry':
      tone(0, 121, [600, 751, 714, 653].map(f => f * key), .59, 4, .2);
      tone(1, 66, [1213 * key, 1510 * key], .19, 3);
      brush(0, 40, [2090, 770], .51, 3);
      break;
    case 'land':
      wood(0, 227, .58);
      brush(18, 307, [836, 446], .99, 41, .44);
      wood(117, 348, .31);
      break;
    case 'hug':
      cloth(0, .64);
      tone(60, 1390, 220, .19, 190, .58);
      tone(87, 1370, 293.66, .13, 223, .54);
      echo(189, 248, .49);
      break;
    case 'page':
      brush(0, 326, [631, 2750, 750], 1.39, 85, .48, 1.12);
      brush(135, 264, [1790, 410], .83, 51, .41);
      wood(231, 271, .28);
      break;
  }
}

