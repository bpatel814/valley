// A short crossfaded field of rain from Sound, decoded only for this story.
import { context, effectsGain, effectsInput, isMuted } from './sfx.js';
import bus from '../world/bus.js';

let bed;
export function umbrellaRain() {
  let alive = true, source, volume, tone, cover = 0;
  const quiet = () => !alive || typeof document === 'undefined' || document.hidden || isMuted() || !effectsGain();
  function shelter(fraction) {
    cover = Math.min(1, Math.max(0, fraction));
    if (!source) return;
    const now = source.context.currentTime;
    volume.gain.setTargetAtTime(1.35 - cover * .99, now, .2);
    tone.frequency.setTargetAtTime(7400 - cover * 6250, now, .14);
  }
  function fade() {
    if (!source) return;
    const now = source.context.currentTime;
    try {
      volume.gain.setTargetAtTime(0, now, .065);
      source.stop(now + .32);
    } catch { source.disconnect(); }
    source = volume = tone = null;
  }
  function sync() {
    const ctx = context();
    if (quiet() || !ctx) { fade(); return; }
    if (source && source.context !== ctx) fade();
    if (source) return;
    bed ||= fetch('assets/audio/umbrella.mp3')
      .then(r => { if (!r.ok) throw Error(); return r.arrayBuffer(); })
      .then(b => ctx.decodeAudioData(b)).catch(() => { bed = null; });
    bed.then(buffer => {
      if (!buffer || quiet() || source || context() !== ctx) return;
      const src = ctx.createBufferSource(), g = ctx.createGain(), filter = ctx.createBiquadFilter();
      src.buffer = buffer;
      src.loop = true;
      src.loopStart = buffer.duration > 8.7 ? 1105 / 48000 : 0;
      src.loopEnd = src.loopStart + 8.68;
      g.gain.value = 0;
      filter.type = 'lowpass';
      filter.Q.value = .4;
      src.connect(filter).connect(g).connect(effectsInput());
      src.onended = () => { src.disconnect(); filter.disconnect(); g.disconnect(); };
      src.start(0, src.loopStart);
      source = src; volume = g; tone = filter;
      shelter(cover);
    }).catch(() => {});
  }
  const offs = ['audio:replaced', 'mute:changed', 'settings:changed'].map(key => bus.on(key, sync));
  globalThis.document?.addEventListener?.('visibilitychange', sync);
  sync();
  return {
    shelter,
    stop() {
      alive = false;
      fade();
      for (const off of offs) off();
      globalThis.document?.removeEventListener?.('visibilitychange', sync);
    }
  };
}
