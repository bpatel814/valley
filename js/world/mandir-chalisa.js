// The Hanuman Chalisa while Rayna circles the aarti thali (Balk, Dec 9: "add in some
// Hanuman Chalisa ... That can be like the Arthi part"). Since Dec 10 it is Ba and
// Dada's own singing, one piece a day in turn (see CHALISA in mandir-scene.js and
// its credits file). It is played through Web Audio so it can fade out gracefully
// on every device: when her circles are done it carries on to the end of the
// chaupai, then fades.

import { ensure, isMuted } from '../audio/sfx.js';
import { volumeGain } from '../audio/speech.js';
import settings from '../state/settings.js';
import bus from './bus.js';
import { CHALISA } from './mandir-scene.js';

const buffers = new Map();
function load(ctx, file) {
  if (!buffers.has(file)) {
    const pending = fetch(file)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('missing ' + file))))
      .then((data) => new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject)));
    pending.catch(() => buffers.delete(file));
    buffers.set(file, pending);
  }
  return buffers.get(file);
}

/** Today's piece: they take turns, one a day. */
export function chalisaFor(day) {
  const n = Math.floor(Date.parse(day + 'T12:00:00Z') / 86400000) || 0;
  return CHALISA[((n % CHALISA.length) + CHALISA.length) % CHALISA.length];
}

/** Where to let it end: the first line end at least `lead` seconds from now, and
 * never before `atLeast` seconds in (so two quick rounds of the aarti do not cut
 * the singing off after a second and a half). */
export function nextPhraseEnd(clip, at, lead = 0.4, atLeast = 0) {
  return clip.phrases.find((p) => p >= at + lead && p >= atLeast) ?? clip.seconds;
}

/** The Chalisa sings at least this long before it may fade (Dec 10). */
export const CHALISA_AT_LEAST = 8;

export function openChalisa() {
  let source = null,
    gain = null,
    clip = null,
    startedAt = 0,
    token = 0,
    loading = false;
  const stopNow = () => {
    if (!source) return;
    const ctx = ensure();
    try {
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
      source.stop(ctx.currentTime + 0.3);
    } catch {}
    source = null;
  };
  const offMute = bus.on?.('mute:changed', () => {
    if (isMuted()) stopNow();
  });
  document.addEventListener('visibilitychange', onHidden);
  function onHidden() {
    if (document.hidden) stopNow();
  }

  let starting = null;
  return {
    /** Fetch and decode today's excerpt ahead of time, so it sings on her first touch. */
    preload(day) {
      const s = settings.get();
      if (s?.muted || isMuted()) return;
      const ctx = ensure();
      if (ctx) void load(ctx, chalisaFor(day).file).catch(() => {});
    },
    /** Start today's excerpt (on her first touch of the thali). */
    start(day) {
      starting = this._start(day);
      return starting;
    },
    /** Resolves once a start in progress has begun singing (or given up), at most `ms`. */
    whenStarted(ms = 2500) {
      return Promise.race([starting || Promise.resolve(), new Promise((r) => setTimeout(r, ms))]);
    },
    async _start(day) {
      if (source) return;
      const s = settings.get();
      const level = s?.muted || isMuted() ? 0 : volumeGain(s);
      const ctx = level ? ensure() : null;
      if (!ctx) return;
      if (loading) return;
      const my = ++token;
      clip = chalisaFor(day);
      loading = true;
      const buffer = await load(ctx, clip.file).catch(() => null);
      if (my === token) loading = false;
      if (!buffer || my !== token || source) return;
      source = ctx.createBufferSource();
      source.buffer = buffer;
      gain = ctx.createGain();
      gain.gain.value = level;
      source.connect(gain).connect(ctx.destination);
      startedAt = ctx.currentTime;
      const mine = source;
      mine.onended = () => {
        if (source === mine) source = null;
      };
      source.start();
    },
    get playing() {
      return !!source;
    },
    /** Fetching or decoding today's excerpt: it is about to sing. */
    get loading() {
      return loading;
    },
    /** Let it reach the end of the line (and at least `atLeast` seconds in), then
     * fade; resolves when it is quiet. */
    finish(atLeast = 0) {
      return new Promise((resolve) => {
        // Still loading: drop it, so it cannot start singing into the next step.
        if (!source) {
          token++;
          loading = false;
          return resolve();
        }
        const ctx = ensure();
        const at = ctx.currentTime - startedAt;
        const end = nextPhraseEnd(clip, at, 0.4, atLeast);
        const when = ctx.currentTime + Math.max(0, end - at);
        const mine = source;
        try {
          gain.gain.setValueAtTime(gain.gain.value, when);
          gain.gain.linearRampToValueAtTime(0.0001, when + 1.5);
          mine.stop(when + 1.6);
        } catch {}
        mine.onended = () => {
          if (source === mine) source = null;
          resolve();
        };
        // A suspended clock never ends the source: never wait on it for long.
        setTimeout(resolve, (end - at + 2.5) * 1000);
      });
    },
    stop() {
      token++;
      loading = false;
      stopNow();
    },
    close() {
      token++;
      loading = false;
      stopNow();
      offMute?.();
      document.removeEventListener('visibilitychange', onHidden);
    },
  };
}
