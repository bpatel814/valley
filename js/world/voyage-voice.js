import speech from '../audio/speech.js';
import { isBreakLocked } from '../state/session.js';

// The first painting can already be mounted behind the full-screen Play
// invitation. Wait for her touch there. After that, let the action lead:
// leave a breath between lines and skip a missed beat instead of queuing it.
export function voyageVoice(root) {
  let next = 0, previous = '', started = 0;
  function ready() {
    return speech.isUnlocked() && !document.hidden && root.isConnected &&
      !root.closest('[inert]') && !isBreakLocked();
  }
  function say(key) {
    const now = performance.now();
    if (!ready() || speech.isSpeaking() || now < next ||
        (key === previous && now - started < 5500)) return;
    previous = key;
    started = now;
    void speech.say(key).then(() => { next = performance.now() + 680; });
  }
  return { ready, say };
}
