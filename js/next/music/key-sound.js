// A playable instrument. A strike is a single key under a finger, or a note
// copied from the player's own last few taps. No melody is stored in the game.
import { effectsGain, effectsInput, ensure, isMuted } from '../../audio/sfx.js';
import bus from '../../world/bus.js';

export function pianoVoice() {
  const ringing = new Set();
  const silence = () => { for (const note of [...ringing]) note.release(.035); };
  const onMute = bus.on('mute:changed', () => { if (isMuted()) silence(); });
  return {
    press(n) {
      if (isMuted() || !effectsGain() || document.hidden) return;
      const ctx = ensure(), out = effectsInput();
      if (!ctx || !out) return;
      // The felt hammer has a rounded attack. The brighter partials damp
      // first. A lifted key closes its own damper, not its neighbour's.
      const at = ctx.currentTime + .004, hz = 261.6256 * Math.pow(2, n / 12);
      const loud = ctx.createGain(); loud.connect(out);
      const note = { release(decay = .14) {
        if (!ringing.delete(note)) return;
        const now = Math.max(ctx.currentTime, at + (decay < .1 ? .006 : .12));
        loud.gain.setTargetAtTime(.0001, now, decay / 4);
        for (const src of sources) src.stop(now + decay * 2);
      } };
      while (ringing.size >= 7) ringing.values().next().value.release(.05);
      ringing.add(note);
      const sources = [[1,.47,2.4], [2.002,.135,1.5], [3.006,.057,.64], [4.016,.028,.34]].map(([ratio, gain, length]) => {
        const src = ctx.createOscillator(), env = ctx.createGain();
        src.frequency.value = hz * ratio;
        env.gain.setValueAtTime(.0001, at);
        env.gain.linearRampToValueAtTime(gain, at + .012);
        env.gain.exponentialRampToValueAtTime(gain * .36, at + .125);
        env.gain.exponentialRampToValueAtTime(.0001, at + length);
        src.connect(env); env.connect(loud); src.start(at); src.stop(at + 2.5);
        return src;
      });
      sources[0].onended = () => { ringing.delete(note); loud.disconnect(); };
      return note;
    },
    silence, destroy() { onMute?.(); silence(); },
  };
}
