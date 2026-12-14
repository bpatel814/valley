// The hand draws in D pentatonic above the shared score.
import { context, ensure, effectsInput, effectsGain, isMuted } from '../audio/sfx.js';
import { on } from './bus.js';

const gap = {
  thread: .058, step: .112, hop: .19, land: .19, star: .119,
  yawn: 1.25, snore: 1.36, bubble: .146, kiss: .32, sleep: 4,
  quilt: .18, nestle: .65,
};
const scale = [-12, -10, -7, -5, -3, 0, 2, 5, 7, 9, 12];
const hz = n => 440 * 2 ** (n / 12);
let cotton;
function fibre(ctx) {
  if (cotton?.sampleRate !== ctx.sampleRate) {
    cotton = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = cotton.getChannelData(0);
    let seed = 713;
    for (let i = 0; i < data.length; i++) {
      seed = seed * 16807 % 2147483647;
      data[i] = seed / 1073741824 - 1;
    }
  }
  return cotton;
}

export function createNightSound() {
  const last = new Map();
  let line, clock, closed = false, foot = false, lastNote = -1;
  function hush() {
    if (!line) return;
    const { out, active } = line;
    line = null;
    const ctx = out.context, now = ctx.currentTime;
    const stop = now + (ctx.state === 'running' && !globalThis.document?.hidden ? .025 : 0);
    out.gain.setValueAtTime(1, now);
    out.gain.linearRampToValueAtTime(0, stop);
    if (!active.size || stop === now) out.disconnect();
    for (const source of active) {
      try { source.stop(stop); } catch { /* finished */ }
    }
  }
  const quiet = () => globalThis.document?.hidden || isMuted() || !effectsGain();
  const check = () => { if (quiet()) hush(); };
  const unmute = on('mute:changed', check);
  const unvolume = on('settings:changed', check);
  globalThis.document?.addEventListener('visibilitychange', check);
  function dispose() {
    closed = true;
    unmute();
    unvolume();
    globalThis.document?.removeEventListener('visibilitychange', check);
    hush();
  }
  function play(name, strength = 1, pitch = 0) {
    if (closed || !Object.hasOwn(gap, name) || !(strength > 0)) return;
    try {
      if (quiet()) return;
      const current = context();
      const ctx = current?.state === 'running' ? current : ensure();
      if (ctx?.state !== 'running' || isMuted()) return;
      if (clock !== ctx) {
        // The replacement context also replaces the effect clock.
        clock = ctx;
        last.clear();
        lastNote = -1;
        hush();
      }
      if (ctx.currentTime - last.get(name) < gap[name]) return;
      if (!line) {
        const out = ctx.createGain();
        out.connect(effectsInput());
        line = { out, active: new Set() };
      }
      if (line.active.size >= 54 && name !== 'sleep') return;
      const now = ctx.currentTime;
      last.set(name, now);
      const p = Number.isFinite(pitch) ? Math.max(-12, Math.min(12, pitch)) : 0;
      const key = hz(scale.reduce((a, b) => Math.abs(p - a) < Math.abs(p - b) ? a : b));
      const { tone, air, tine } = voices(ctx, line, Math.min(1.5, strength), now + .003);
      switch (name) {
        case 'thread':
          air(0, 139, [710, 1180 + Math.random() * 360, 730], .39, 22, .54, 1.55);
          air(7, 78, [430, 318], .72, 11, .38, 4.8);
          if (now - lastNote > .322) {
            tine(5, key, .216, 542);
            lastNote = now;
          }
          break;
        case 'step': {
          foot = !foot;
          const f = (foot ? 286 : 251) * (1 + p * .018);
          tone(0, 134, [f * 1.09, f, f * .93], .36);
          tone(2, 73, f * 2.45, .139);
          air(0, 101, [1180, 475], .74, 11);
          air(47, 84, [470, 940, 519], .52, 16);
          break;
        }
        case 'hop':
          tone(0, 238, [219, 197, 313, 415, 439], .34, 24, .47);
          air(17, 220, [380, 1670], .92, 47, .48);
          break;
        case 'land':
          air(0, 207, [1360, 589, 355], 1.26, 11);
          tone(0, 207, [327, 198, 169, 142], .53, 11);
          tone(33, 146, [479, 361, 343], .19, 10);
          air(96, 188, [435, 1190, 630], .65, 27);
          break;
        case 'star':
          tine(0, key, .43, 872);
          tone(52, 519, key * 2.006, .064, 45, .38);
          break;
        case 'yawn':
          // Breath and a sleepy stretching string. No speech.
          air(0, 738, [375, 642, 1160, 887], .84, 393, .62);
          tone(93, 849, [233, 269, 324, 338, 327, 306, 263, 210], .225, 287, .55);
          air(551, 555, [1210, 980, 374], .68, 101, .49);
          break;
        case 'snore':
          // A blanket lifting on the inhale, then a small whistling exhale.
          air(0, 762, [350, 513, 696, 423], .85, 246, .72);
          for (const n of [9, 10, 11, 16, 17, 18]) {
            tone(0, 722, [17, 19, 21, 18].map(f => f * n), .072, 216, .7);
          }
          air(749, 455, [612, 1830, 770], .57, 117, .51);
          tone(772, 401, [721, 860, 885, 846, 656], .117, 99, .5);
          break;
        case 'bubble':
          tone(0, 123, [.72 * key, key, 1.67 * key, 1.92 * key], .42, 9, .36);
          tone(4, 96, [1.55 * key, 2.72 * key], .091);
          air(2, 59, [1690, 760], .49, 4);
          break;
        case 'kiss':
          air(0, 135, [1740, 513], .97, 9);
          tone(0, 85, [794, 611, 367, 222, 185], .39, 5);
          tone(13, 112, [568, 337, 224], .2, 9);
          air(64, 198, [440, 1150, 590], .49, 33);
          break;
        case 'quilt':
          // A gentler echo of the fluttering canvas beneath her crayon.
          air(0, 245, [447, 1070 + Math.random() * 250, 504], .92, 42, .5);
          air(63, 180, [1430, 830, 407], .53, 30, .42, 1.54);
          break;
        case 'nestle':
          // The duvet gives under Chellar, then a paw lifts the edge.
          tone(0, 201, [273, 151, 128], .37, 17, .32);
          air(0, 239, [1115, 481, 327], 1.22, 18);
          air(111, 311, [417, 1030, 391], .84, 68, .49);
          break;
        case 'sleep':
          // Riverlight's A B D A, with a slower answering line that finds D.
          // The left hand leans just ahead of the melody, then lets it settle.
          for (const [time, note, a, ring] of [
            [22, 0, .33, 834], [417, 2, .259, 716], [725, 5, .351, 991],
            [1235, 0, .295, 828], [1648, -3, .279, 920], [1905, -5, .223, 767],
            [2212, -3, .269, 854], [2718, -7, .343, 1265],
          ]) tine(time, hz(note), a, ring);
          for (const [time, note, a, ring] of [
            [0, -19, .19, 1620], [198, -12, .127, 1110], [676, -7, .113, 840],
            [1174, -22, .15, 1440], [1583, -12, .112, 863],
            [2103, -17, .143, 1000], [2666, -19, .194, 1300], [2914, -12, .094, 1051],
          ]) {
            tone(time, ring, hz(note), a, 36, .27);
            tone(time, ring * .62, hz(note) * 2.002, a * .45, 19, .19);
          }
          break;
      }
    } catch { /* A lost audio device cannot interrupt play. */ }
  }
  return { play, dispose };
}

function voices(ctx, { out, active }, level, start) {
  function layer(d, ms, path, volume, attack, hold, q) {
    const t = start + d / 1000, end = t + ms / 1000;
    const src = q ? ctx.createBufferSource() : ctx.createOscillator();
    const sound = q ? ctx.createBiquadFilter() : src;
    if (q) {
      src.buffer = fibre(ctx);
      sound.type = 'bandpass';
      sound.Q.value = q;
      src.connect(sound);
    }
    const f = Array.isArray(path) ? path : [path];
    sound.frequency.setValueAtTime(f[0], t);
    for (let i = 1; i < f.length; ++i) {
      sound.frequency.exponentialRampToValueAtTime(f[i], t + (end - t) * i / (f.length - 1));
    }
    const env = ctx.createGain(), peak = volume * level;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(peak, t + attack / 1000);
    env.gain.linearRampToValueAtTime(peak * .66, t + (end - t) * hold);
    env.gain.exponentialRampToValueAtTime(Math.max(.00001, peak * .01), end - .006);
    env.gain.linearRampToValueAtTime(0, end);
    sound.connect(env).connect(out);
    active.add(src);
    src.onended = () => {
      active.delete(src);
      src.onended = null;
      src.disconnect();
      if (q) sound.disconnect();
      env.disconnect();
      if (!active.size && out.gain.value === 0) out.disconnect();
    };
    if (q) src.start(t, Math.random() * .89);
    else src.start(t);
    src.stop(end);
  }
  const tone = (d, ms, f, a, attack = 5, hold = .2) => layer(d, ms, f, a, attack, hold, 0);
  const air = (d, ms, f, a, attack, hold = .35, q = .85) => layer(d, ms, f, a, attack, hold, q);
  function tine(d, f, a, ring) {
    tone(d, ring, f, a, 10, .16);
    tone(d, ring * .55, 2.002 * f, a * .24, 7, .12);
    tone(d, ring * .24, 4.09 * f, a * .117, 4, .13);
    tone(d + 39, ring * .83, f * .996, a * .138, 73, .22);
  }
  return { tone, air, tine };
}
