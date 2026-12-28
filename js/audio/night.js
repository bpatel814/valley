// A single dusk field from Sound. The room falls silent after the goodnight.
import { context, effectsInput, effectsGain, ensure, isMuted } from './sfx.js';
import bus from '../world/bus.js';

let field;
export function lantern(onGoodnight, { gain = 1 } = {}) {
  let live = true, source, volume;
  const ctx = ensure();
  const quiet = () => !live || isMuted() || document.hidden;
  const timer = setTimeout(() => { if (!quiet()) onGoodnight(); }, 1050);
  function stop() {
    if (!live) return;
    live = false;
    clearTimeout(timer);
    for (const off of offs) off();
    document.removeEventListener('visibilitychange', stop);
    if (source) {
      try {
        volume.gain.setTargetAtTime(0, ctx.currentTime, .035);
        source.stop(ctx.currentTime + .18);
      } catch { source.disconnect(); }
    }
  }
  const offs = [bus.on('audio:replaced', stop), bus.on('mute:changed', stop),
    bus.on('settings:changed', () => { if (quiet()) stop(); })];
  document.addEventListener('visibilitychange', stop);
  if (ctx && effectsGain() && !quiet()) {
    field ||= fetch('assets/audio/night.mp3').then(r => r.arrayBuffer())
      .then(data => ctx.decodeAudioData(data)).catch(() => { field = null; });
    field.then(buffer => {
      if (!buffer || quiet() || ctx !== context() || !effectsGain() || ctx.state !== 'running') return;
      source = ctx.createBufferSource();
      source.buffer = buffer;
      volume = ctx.createGain();
      volume.gain.value = Math.max(0, Math.min(1, gain));
      source.connect(volume).connect(effectsInput());
      source.onended = () => { source.disconnect(); volume.disconnect(); };
      source.start();
    }).catch(() => {});
  }
  return stop;
}
