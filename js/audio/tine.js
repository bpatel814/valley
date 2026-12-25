import { context as soundContext, effectsInput, isMuted } from './sfx.js';
import bus from '../world/bus.js';

/** A Sound recording of one thumb piano tine. Her stroke supplies all the pitches. */
let tine, warming;
export function warmTine() {
  const c = soundContext();
  if (tine || warming || !c?.decodeAudioData || isMuted()) return;
  warming = fetch('assets/audio/sprout.mp3')
    .then(r => { if (!r.ok) throw Error(); return r.arrayBuffer(); })
    .then(bytes => c.decodeAudioData(bytes))
    .then(buffer => { tine = buffer; })
    .catch(() => {}).finally(() => { warming = null; });
}

export function playTine(pitch, loud) {
  const c = soundContext(), out = effectsInput();
  if (!c || !out || isMuted() || document.hidden || c.state !== 'running') return;
  if (!tine) { warmTine(); return; }
  const src = c.createBufferSource(), amp = c.createGain(), t = c.currentTime + .005;
  src.buffer = tine;
  src.playbackRate.value = pitch / 261;
  amp.gain.setValueAtTime(loud * 1.4, t);
  amp.gain.setTargetAtTime(0, t + .038, .079);
  src.connect(amp).connect(out);
  src.onended = () => { src.disconnect(); amp.disconnect(); };
  src.start(t, tine.duration > 1.81 ? 1105 / 48000 : 0);
  src.stop(t + .4);
  bus.emit('sfx:cheer', { end: t + .27 });
}
