// Single acoustic hits from Sound. Live taps and the answer use the
// same recording, without pitch changes or a second music bed.
import { context, ensure, effectsInput, effectsGain, isMuted, play } from './sfx.js';
import bus from '../world/bus.js';

const instruments = {
  ba:   [.1, 1.22, 1.12],
  dada: [1.42, .36083, 1.78],
  mama: [1.88083, .70212, 1.35],
  veer: [2.68296, 1.55075, 1.2],
};
let bank, loading;
function prepare() {
  const ctx = context();
  if (!ctx || bank || loading) return;
  loading = fetch('assets/audio/treehouse.mp3').then(r => {
    if (!r.ok) throw Error();
    return r.arrayBuffer();
  }).then(b => ctx.decodeAudioData(b)).then(b => {
    if (b.duration > 4.30 && b.duration < 4.43) bank = b;
  }).catch(() => {}).finally(() => { loading = null; });
}

export function treehouseKit() {
  const voices = new Set();
  let active = true;
  function stop(all = false) {
    for (const v of voices) {
      if (!all && !v.echo) continue;
      voices.delete(v);
      const now = v.src.context.currentTime;
      try {
        v.amp.gain.setTargetAtTime(0,now,.004);
        v.src.stop(now+.021);
      } catch { v.src.disconnect(); }
    }
  }
  function strike(who, at, echo) {
    const ctx = context(), out = effectsInput();
    if (!active || !out || ctx?.state !== 'running' || !bank || !instruments[who]) return false;
    const [offset, length, gain] = instruments[who];
    const src = ctx.createBufferSource(), amp = ctx.createGain();
    src.buffer = bank;
    amp.gain.value = gain * (echo ? .84 : 1);
    src.connect(amp).connect(out);
    const v = { src, amp, echo };
    src.onended = () => { voices.delete(v); src.disconnect(); amp.disconnect(); };
    src.start(at, offset + (bank.duration > 4.35 ? 1105 / 48000 : 0), length);
    voices.add(v);
    return true;
  }
  const quiet = () => !active || isMuted() || !effectsGain() || document.hidden;
  const reset = () => stop(true);
  const offs = [bus.on('audio:replaced',reset),bus.on('mute:changed',reset),
    bus.on('settings:changed',()=>{if (quiet()) reset();})];
  prepare();
  return {
    tap(player, soft) {
      if (quiet()) return;
      const ctx = ensure();
      prepare();
      if (!ctx || !strike(player.id,ctx.currentTime,soft)) play(player.sound);
    },
    answer(beats) {
      if (quiet()) return true;
      const ctx = context();
      if (!bank || ctx?.state !== 'running') return false;
      // One anchor on the speaker clock. Slow painting cannot bunch or
      // stretch the sounds, even when two fingers land together.
      const start = ctx.currentTime + .018;
      for (const beat of beats) strike(beat.who,start + beat.at / 1000,true);
      return true;
    },
    interrupt: () => stop(),
    destroy() { active = false; reset(); for (const off of offs) off?.(); },
  };
}
