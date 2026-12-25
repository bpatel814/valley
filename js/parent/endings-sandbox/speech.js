// The little screen a written word's funny ending plays in (rayna/endings-word.html,
// inside the funny endings page) maps js/audio/speech.js here, so the game's spoken
// lines play through the endings page that holds it, like its sounds (see sfx.js here).
// Opened on its own, the little screen says nothing.
// Same names as js/audio/speech.js (tests/endings-gallery.test.js keeps them in step).

const host = (() => {
  try { return window.parent !== window ? window.parent.__endingsAudio?.speech || null : null; } catch { return null; }
})();
const pass = (name, quiet) => (...args) => {
  const fn = host?.[name];
  return typeof fn === 'function' ? fn(...args) : quiet;
};

export const volumeGain = pass('volumeGain', 0);
export const unlock = pass('unlock');
export const isUnlocked = pass('isUnlocked', false);
export const voiceName = pass('voiceName', null);
export const speakerOrder = pass('speakerOrder', []);
export const lastResolution = pass('lastResolution', {});
export const say = pass('say', Promise.resolve(false));
export const cancel = pass('cancel');
export const hushHint = pass('hushHint');
export const dialogSpeaker = pass('dialogSpeaker', () => Promise.resolve());
export const hasLocalLine = async () => false;
export const hasOwnLine = async () => false;
export const useFamilyLine = async () => false;
export const praise = pass('praise', Promise.resolve(false));
export const retry = pass('retry', Promise.resolve(false));
export const letter = pass('letter', Promise.resolve(false));
export const word = pass('word', Promise.resolve(false));
export const object = pass('object', Promise.resolve(false));
export const isSpeaking = pass('isSpeaking', false);
export const speech = { say, praise, retry, letter, word, object, cancel, hushHint, unlock, isUnlocked, isSpeaking, lastResolution, voiceName };
export default speech;
