// The room gets quiet with her. One invitation to breathe, then stillness.
import router, { muteButton } from '../router.js';
import bus from '../bus.js';
import settings from '../../state/settings.js';
import speech, { volumeGain } from '../../audio/speech.js';
import music from '../../audio/music.js';
import session from '../../state/session.js';
import { showAdultChallenge, dismissAdultChallenge } from '../../parent/gate.js';
import { BREAK_REMINDERS } from '../../data/break-reminders.js';

const back = () => router.go('parent', { onBack: () => router.go('map', {}, { dir: 'right' }) }, { dir: 'right' });
const ART = 'assets/art/final/';
const heart = '<svg viewBox="0 0 64 60" aria-hidden="true"><path fill="currentColor" d="M32 55C23 46 4 35 4 20A15 15 0 0 1 32 12 15 15 0 0 1 60 20C60 35 41 46 32 55Z"/><path d="M12 19q1-7 8-7" fill="none" stroke="#fff" stroke-width="4" opacity=".64" stroke-linecap="round"/></svg>';

// Hold and then solve the same simple sum as the home gear. Releasing the
// hold on top of the keypad cannot answer it. Assistive activation is a click
// with no pointer and still requires the sum.
function installHold(button, enter) {
  let held = null, timer = 0;
  function clear() {
    clearTimeout(timer); held = null;
    button.classList.remove('is-holding');
  }
  button.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || held !== null) return;
    held = e.pointerId;
    try { button.setPointerCapture(held); } catch {}
    button.classList.add('is-holding');
    timer = setTimeout(() => { clear(); if (!document.hidden && button.isConnected) enter(); }, 1100);
  });
  button.addEventListener('pointermove', e => {
    if (e.pointerId !== held) return;
    const r = button.getBoundingClientRect();
    if (e.clientX < r.left - 8 || e.clientX > r.right + 8 || e.clientY < r.top - 8 || e.clientY > r.bottom + 8) clear();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, e => { if (held === e.pointerId) clear(); });
  }
  button.addEventListener('contextmenu', e => e.preventDefault());
  button.addEventListener('click', e => { if (!e.detail && !e.pointerType) enter(); });
  return clear;
}

export const mamaBreak = {
  id: 'mama-break',
  mount(host, params = {}) {
    const timed = params.sessionEnd === true || session.isBreakLocked();
    const reminder = BREAK_REMINDERS[timed ? 'timed' : 'manual'];
    host.dataset.mamaMode = timed ? 'timed' : 'manual';
    host.setAttribute('aria-label', 'A little break with Mama');
    const root = document.createElement('div');
    root.className = 'mama-break';
    root.innerHTML = `
      <div class="rest-glow" aria-hidden="true"></div>
      <div class="rest-stars" aria-hidden="true">
       <i></i><i></i><i></i><i></i><i></i>
      </div>
      <div class="mama-break__top">
        <button type="button" class="mama-break__back" aria-label="Back to parent corner">Back</button>
        <span class="mama-break__sound"></span>
      </div>
      <div class="rest-friends">
        <img class="mama-break__picture" src="${ART}next/day/mama-listen.webp" alt="Mama" draggable="false">
        <img class="rest-bear" src="${ART}riverlight/bear-sleep4.webp" alt="Bear tucked in" draggable="false">
        <img class="rest-cat" src="${ART}riverlight/cat-sleep4.webp" alt="A sleepy cat" draggable="false">
        <span class="rest-breath" aria-hidden="true">${heart}</span>
      </div>
      <div class="mama-break__body">
        <div class="rest-pillow">
          <div class="rest-flower" aria-hidden="true"><i></i></div>
          <h1>Time for a break</h1>
          <p class="rest-gu" lang="gu">ચાલ, થોડો આરામ કરીએ.</p>
          <p class="mama-break__message">Let’s put the game down and take a slow breath together.</p>
          <button class="mama-break__hear" type="button">${heart}<span>Hear Mama</span></button>
          <p class="mama-break__status" role="status" aria-live="polite"></p>
        </div>
      </div>`;
    host.append(root);
    const backButton = root.querySelector('.mama-break__back');
    if (timed) {
      backButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="currentColor" stroke-width="2" fill="none"><rect x="5" y="10" width="14" height="12" rx="4"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" stroke-linecap="round"/></g></svg><span>Hold to unlock</span>';
      backButton.classList.add('mama-break__back--settings');
      backButton.setAttribute('aria-haspopup', 'dialog');
      backButton.setAttribute('aria-label', 'Hold to unlock. Grown-ups, hold for just over a second, then answer the sum.');
    }
    this._mute = muteButton();
    root.querySelector('.mama-break__sound').append(this._mute);
    const hear = root.querySelector('.mama-break__hear');
    const label = hear.querySelector('span');
    const status = root.querySelector('.mama-break__status');
    const mama = root.querySelector('.mama-break__picture');
    const audio = document.createElement('audio');
    audio.src = reminder.file;
    audio.preload = 'auto';
    root.append(audio);
    const stopBed = music.isPlaying();
    music.stop();
    speech.cancel();
    let alive = true, attempt = 0, challenge = null, field = null, nap = 0;
    const gain = () => settings.get().muted ? 0 : volumeGain(settings.get());
    function tuck() {
      if (!alive) return;
      mama.src = ART + 'next/day/mama-sleep.webp';
      root.classList.add('is-resting');
    }
    function stop() {
      attempt++;
      clearTimeout(nap);
      audio.pause();
      audio.currentTime = 0;
      field?.(); field = null;
    }
    function refresh() {
      const level = gain();
      // iOS can ignore a media element's volume. Always pause on mute.
      audio.muted = !level;
      try { audio.volume = level; } catch {}
      if (!level) { stop(); tuck(); }
      label.textContent = level ? 'Hear Mama' : 'Sound is off';
      hear.disabled = !level;
      hear.setAttribute('aria-disabled', String(!level));
      hear.setAttribute('aria-label', level ? reminder.text : 'Sound is off');
    }
    const atmosphere = import('../../audio/night.js').catch(() => null);
    const playVoice = async (first = false) => {
      if (!alive || document.hidden || !gain() || !audio.paused) return;
      stop();
      speech.cancel();
      status.textContent = '';
      const current = attempt;
      mama.src = ART + 'next/day/mama-listen.webp';
      root.classList.remove('is-resting');
      nap = setTimeout(tuck, 8200);
      try {
        await audio.play();
        if (!alive || attempt !== current) return;
        if (first) void atmosphere.then(sound => {
          if (alive && current === attempt && gain() && !document.hidden) field = sound?.lantern(() => {}, { gain: .32 });
        });
        label.textContent = 'Listen again';
      } catch {
        if (alive && attempt === current) { label.textContent = 'Hear Mama'; tuck(); }
      }
    };
    refresh();
    hear.addEventListener('click', () => void playVoice());
    this._back = () => {
      stop(); tuck();
      if (timed) challenge = showAdultChallenge(() => {
        if (alive) { if (params.onAdultBack) params.onAdultBack(); else void back(); }
      });
      else void back();
    };
    const release = timed ? installHold(backButton, () => this._back?.()) : () => {};
    if (!timed) backButton.addEventListener('click', () => this._back?.());
    let autoTried = false;
    const offEnter = bus.on('screen:enter', ({ id }) => {
      if (id !== 'mama-break' || autoTried) return;
      autoTried = true;
      if (timed && gain()) void playVoice(true);
      else nap = setTimeout(tuck, 4500);
    });
    audio.addEventListener('ended', () => {
      if (!alive) return;
      clearTimeout(nap);
      nap = setTimeout(tuck, 480);
    });
    audio.addEventListener('error', () => {
      if (alive) { tuck(); status.textContent = 'The reminder is on the pillow.'; }
    });
    const hidden = () => { if (document.hidden) { release(); stop(); tuck(); } };
    const offSettings = bus.on('settings:changed', refresh);
    const offLeave = bus.on('screen:leave', stop);
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', stop);
    this._cleanup = () => {
      alive = false;
      release(); stop();
      offSettings(); offLeave(); offEnter();
      dismissAdultChallenge(challenge);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', stop);
      audio.removeAttribute('src'); audio.load();
      if (!document.hidden && (stopBed || speech.isUnlocked())) music.start();
    };
  },
  busy() { return true; },
  onBack() { this._back?.(); },
  unmount() { this._cleanup?.(); this._cleanup = null; this._back = null; this._mute?.destroy?.(); this._mute = null; },
};
export default mamaBreak;
