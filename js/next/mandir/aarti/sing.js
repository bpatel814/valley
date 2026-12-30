// Use the existing whole daily piece and its existing phrase endings. Keep a
// single claim while the player loads and while the last phrase is sounding.
import { openChalisa } from '../../../world/mandir-chalisa.js';
import speech, { hasLocalLine } from '../../../audio/speech.js';
import { answer } from '../../voice.js';

export function singing(day) {
  const singer = openChalisa();
  const local = hasLocalLine('mandir_chalisa').catch(() => false);
  let closed = false, begun = false, moving = false, stopAt = Infinity;
  let release, timer;
  function quiet() {
    clearInterval(timer);
    release?.();
    release = null;
  }
  function stop() { singer.stop(); quiet(); }
  function arm() {
    moving = true;
    stopAt = Infinity;
    if (begun || closed || document.hidden || speech.isSpeaking()) return;
    begun = true;
    void local.then(async own => {
      if (closed || document.hidden || speech.isSpeaking()) { begun = false; return; }
      if (own) { void answer('mandir_chalisa'); return; }
      release = speech.beginSong(stop);
      if (!release) { begun = false; return; }
      try { await singer.start(day); }
      catch { quiet(); return; }
      if (closed || !release || !singer.playing) { quiet(); return; }
      let fading = false;
      timer = setInterval(() => {
        if (!singer.playing) quiet();
        else if (!moving && !fading && performance.now() > stopAt) {
          fading = true;
          void singer.finish().catch(stop);
        }
      }, 120);
    });
  }
  return {
    arm,
    pause() { moving = false; stopAt = performance.now() + 900; },
    close() { closed = true; singer.close(); quiet(); }
  };
}
