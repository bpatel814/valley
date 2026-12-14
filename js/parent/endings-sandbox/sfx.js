// The little screen a written word's funny ending plays in (rayna/endings-word.html,
// inside the funny endings page) maps js/audio/sfx.js here, so its sounds play through
// the endings page that holds it: a phone lets a page make sound only after a tap on
// that page, and the endings page unlocks its sound on his tap and mutes it while he
// is only looking at the list. Opened on its own, the little screen is silent.
// Same names as js/audio/sfx.js (tests/endings-gallery.test.js keeps them in step).

const host = (() => {
  try { return window.parent !== window ? window.parent.__endingsAudio?.sfx || null : null; } catch { return null; }
})();
const pass = (name, quiet) => (...args) => {
  const fn = host?.[name];
  return typeof fn === 'function' ? fn(...args) : quiet;
};

export const effectsInput = pass('effectsInput', null);
export const effectsGain = pass('effectsGain', 0);
export const unlock = pass('unlock');
export const context = pass('context', null);
export const ensure = pass('ensure', null);
export const setMuted = pass('setMuted');
export const isMuted = pass('isMuted', true);
export const familyCue = (id, fallback = 'giggle') => (typeof host?.familyCue === 'function' ? host.familyCue(id, fallback) : fallback);
export const NAMES = Array.isArray(host?.NAMES) ? host.NAMES : [];
export const play = pass('play');
export const scratch = pass('scratch');
export const stopScratch = pass('stopScratch');
export const startHum = pass('startHum');
export const humLevel = pass('humLevel');
export const stopHum = pass('stopHum');
export const sfx = { unlock, context, ensure, play, endingTrack: host?.sfx?.endingTrack, familyCue, scratch, stopScratch, startHum, humLevel, stopHum, setMuted, isMuted, NAMES, MASTER_GAIN: host?.sfx?.MASTER_GAIN };
export default sfx;
