// The room owns the step. The speaker owns the line, even during a slow
// recording lookup. No deferred instructions or backlog of old reactions.
import speech from '../audio/speech.js';
import bus from '../world/bus.js';

let hints = 0, burst = null;
const told = new Map();
const silent = Promise.resolve();

export function hint(line, vars) {
  if (burst || hints >= 2) return silent;
  const spoken = speech.request(line, vars, 'hint');
  if (spoken) hints++;
  return spoken || silent;
}

export function answer(line, vars) {
  return speech.request(line, vars, 'answer') || silent;
}

export function tell(line, vars) {
  if (told.has(line)) return told.get(line);
  const spoken = speech.request(line, vars, 'tell');
  if (spoken) told.set(line, spoken);
  return spoken || silent;
}

function dropCount() {
  if (!burst) return;
  clearTimeout(burst.timer);
  burst.resolve();
  burst = null;
}

// A quick run of taps has one total. Keep the latest while a previous
// number finishes, but discard it if the step, speaker or room goes away.
export function count(n, vars) {
  const key = (vars?.speaker === 'grandpa' ? 'dada_ginti_' : vars?.language === 'en' ? 'mkt_count_' : 'gu_count_') + n;
  if (!speech.available(key) || speech.kind === 'song') return silent;
  if (speech.kind === 'hint') speech.cancel();
  dropCount();
  const item = burst = {};
  return new Promise(resolve => {
    item.resolve = resolve;
    item.timer = setTimeout(async () => {
      if (speech.current) await speech.current;
      if (burst !== item) return;
      burst = null;
      resolve(answer(key, vars));
    }, 220);
  });
}

/** Is nobody talking or singing? */
export const free = () => !speech.isSpeaking();

export function newStep() {
  speech.dropEnglish();
  if (speech.kind === 'hint') speech.cancel();
  hints = 0;
  told.clear();
  dropCount();
}

export function handDown() { speech.handDown(); }
export function leave() { speech.leave(); newStep(); }

bus.on('say:cancel', dropCount);
bus.on('screen:leave', newStep);
