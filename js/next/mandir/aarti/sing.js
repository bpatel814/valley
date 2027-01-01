// Use the existing whole daily piece and its existing phrase endings. The singer
// takes the speaker itself, holds it while it loads and sounds, and gives it back.
import { openChalisa } from '../../../world/mandir-chalisa.js';
import speech, { hasLocalLine } from '../../../audio/speech.js';
import { answer } from '../../voice.js';

export function singing(day) {
  const singer = openChalisa();
  const local = hasLocalLine('mandir_chalisa').catch(() => false);
  let closed = false, begun = false, moving = false, stopAt = Infinity;
  let timer;
  const quiet = () => clearInterval(timer);
  function arm() {
    moving = true;
    stopAt = Infinity;
    if (begun || closed || document.hidden || speech.isSpeaking()) return;
    begun = true;
    void local.then(async own => {
      if (closed || document.hidden || speech.isSpeaking()) { begun = false; return; }
      if (own) { void answer('mandir_chalisa'); return; }
      await singer.start(day);
      if (closed || !singer.playing) return;
      let fading = false;
      timer = setInterval(() => {
        if (!singer.playing) quiet();
        else if (!moving && !fading && performance.now() > stopAt) {
          fading = true;
          void singer.finish().catch(singer.stop);
        }
      }, 120);
    });
  }
  return {
    arm,
    pause() { moving = false; stopAt = performance.now() + 900; },
    /** Resolves when the line being sung has ended and faded. */
    rest: () => singer.finish().catch(singer.stop),
    close() { closed = true; singer.close(); quiet(); }
  };
}
