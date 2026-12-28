// Two hands can play at once. The music is theirs: listen to the last few
// taps, then take a turn together. No score, wrong note buzzer or preset song.
import { pictureOf } from '../entry.js';
import { keyMarks } from './tune.js';
import { pianoVoice } from './key-sound.js';

const ART = 'assets/art/final/';
const stamps = ['house', 'fish', 'cat', 'sun', 'flower', 'balloon', 'icecream', 'heart'];
const letters = ['સા', 'રે', 'ગ', 'મ', 'પ', 'ધ', 'નિ', 'સાં'];
const step = [0, 2, 4, 5, 7, 9, 11, 12];
const keys = ['a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j', 'k'];
const words = ['Sa','C sharp','Re','D sharp','Ga','Ma','F sharp','Pa','G sharp','Dha','A sharp','Ni','High Sa'];
const node = (name, tag = 'div') => Object.assign(document.createElement(tag), { className: 'kp-' + name });
const image = (id, cls = '') => pictureOf(ART + id + '.webp', cls);
const button = (name, label, art, run) => {
  const b = node(name, 'button'); b.type = 'button'; b.setAttribute('aria-label', label);
  if (art) b.append(image(art));
  if (run) b.addEventListener('click', run);
  return b;
};

export function keyboard({ root, saved, keep, leave }) {
  const sound = pianoVoice(), sources = stamps.map(k => ART + 'stickers/draw_' + k + '.webp');
  const view = node('player'), panel = node('wood'), board = node('keys'), card = node('card'), roll = node('roll');
  const cat = image('riverlight/cat-sit', 'kp-cat'), bear = image('riverlight/bear-sit', 'kp-bear');
  const legend = node('prompt', 'span'); legend.lang = 'gu';
  const band = button('band', 'Back to the family band', 'home/music-house', leave);
  const hear = button('hear', 'Echo my notes, then let me try', 'next/music/listen', echo);
  const clear = button('clear', 'New turn at the piano', 'ui/clear', blank);
  card.append(legend, roll); panel.append(board);
  view.append(panel, cat, bear, card, hear, clear, band);
  view.setAttribute('role', 'group'); view.setAttribute('aria-label', 'Our treehouse piano');
  const controls = [], contacts = new Map(), events = new Set();
  let tune = keyMarks(saved), mode = 'record', matched = 0, last = 0, alive = true, reveal = false;
  const later = (fn, delay) => {
    const id = setTimeout(() => { events.delete(id); if (alive) fn(); }, delay);
    events.add(id);
  };
  function restoreTouch() {
    for (const pointer of [...contacts.keys()]) release(pointer);
    sound.silence();
    for (const id of events) clearTimeout(id);
    events.clear();
    if (mode === 'listen') mode = 'copy';
    if (mode === 'solved') mode = 'record';
    pose(); sheet();
  }
  function pose(cheer = false) {
    cat.src = ART + 'riverlight/cat-' + (cheer ? 'laugh' : 'sit') + '.webp';
    bear.src = ART + 'riverlight/bear-' + (cheer ? 'laugh' : 'sit') + '.webp';
  }
  function sheet(heard = -1) {
    view.dataset.mode = mode; view.dataset.matched = String(matched);
    legend.textContent = mode === 'copy' ? reveal ? 'ફરી પ્રયત્ન કરીએ!' : 'હવે તારો વારો!' :
      mode === 'solved' ? 'અરે વાહ, થઈ ગયું!' : mode === 'listen' ? 'ધ્યાનથી સાંભળીએ.' : 'સાથે વગાડીએ!';
    hear.disabled = tune.length < 2 || mode === 'listen'; clear.disabled = tune.length === 0;
    for (const b of controls) b.classList.toggle('is-hint', mode === 'copy' && reveal && +b.dataset.note === tune[matched]?.n);
    roll.replaceChildren(...Array.from({ length: 6 }, (_, i) => {
      const slot = node('token','span'), n = tune[i]?.n;
      if (n === undefined) return slot;
      const j = step.indexOf(n), shown = mode !== 'copy' || i < matched || (i === matched && reveal);
      slot.classList.add('is-filled');
      if (mode === 'solved' || mode === 'copy' && i < matched) slot.classList.add('is-right');
      if (i === heard || mode === 'copy' && i === matched) slot.classList.add('is-here');
      if (!shown) slot.textContent = '•';
      else if (j >= 0) slot.append(pictureOf(sources[j]));
      else { slot.classList.add('is-ink'); slot.textContent = words[n][0] + '♯'; }
      return slot;
    }));
  }
  function blank() {
    restoreTouch(); mode = 'record'; matched = 0; last = 0; tune = []; reveal = false;
    keep(tune); sheet();
  }
  function echo() {
    if (tune.length < 2 || mode === 'listen') return;
    restoreTouch(); matched = 0; mode = 'listen'; reveal = false; sheet();
    let at = 140;
    tune.forEach((m, i) => {
      if (i) at += Math.max(420, m.gap);
      later(() => {
        press('echo', m.n, false); sheet(i);
        later(() => release('echo'), 300);
      }, at);
    });
    later(() => { mode = 'copy'; sheet(); }, at + 570);
  }
  function note(n) {
    if (mode === 'listen') {
      // Joining before the echo ends is allowed. Keep their first note.
      restoreTouch(); matched = 0; mode = 'copy';
    }
    if (mode === 'copy') {
      if (tune[matched]?.n === n) { matched++; reveal = false; }
      else reveal = true;
      if (matched === tune.length) {
        mode = 'solved'; pose(true); last = 0;
        later(() => { pose(); if (mode === 'solved') { mode = 'record'; sheet(); } }, 2200);
      }
    } else {
      const t = performance.now();
      if (mode === 'solved') { mode = 'record'; pose(); }
      if (!last || t - last > 6500) tune = [];
      tune = keyMarks([...tune, { n, gap: Math.round(t - last) }]); last = t; matched = 0;
      keep(tune);
    }
    sheet();
  }
  function press(pointer, n, own = true) {
    if (contacts.has(pointer)) release(pointer);
    if (document.hidden || !alive || !controls[n]) return;
    if (own) note(n);
    const key = controls[n]; key.classList.add('is-down');
    contacts.set(pointer, { n, voice: sound.press(n) });
  }
  function release(pointer) {
    const held = contacts.get(pointer);
    if (!held) return;
    held.voice?.release(); contacts.delete(pointer);
    if (![...contacts.values()].some(c => c.n === held.n)) controls[held.n].classList.remove('is-down');
  }
  for (let n = 0; n < words.length; n++) {
    const j = step.indexOf(n), key = button(j < 0 ? 'black' : 'ivory', words[n]);
    key.dataset.note = String(n);
    if (j >= 0) {
      const text = node('swar', 'span'); text.lang = 'gu'; text.textContent = letters[j];
      key.append(pictureOf(sources[j]), text);
    } else {
      key.style.left = (step.findIndex(x => x > n) * 12.5) + '%';
      key.textContent = words[n][0] + '♯';
    }
    key.addEventListener('click', e => { if (e.detail === 0) { press('switch', n); later(() => release('switch'), 320); } });
    controls.push(key); board.append(key);
  }
  board.addEventListener('pointerdown', e => {
    const key = e.target.closest('[data-note]');
    if (!key || e.button > 0) return;
    e.preventDefault();
    try { board.setPointerCapture(e.pointerId); } catch { /* early lift */ }
    press(e.pointerId, +key.dataset.note);
  });
  board.addEventListener('pointermove', e => {
    const from = contacts.get(e.pointerId);
    if (!from) return;
    const key = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-note]');
    if (key && board.contains(key) && +key.dataset.note !== from.n) press(e.pointerId, +key.dataset.note);
  });
  for (const type of ['lostpointercapture','pointerup','pointercancel']) board.addEventListener(type, e => release(e.pointerId));
  const down = e => {
    const n = keys.indexOf(e.key.toLowerCase());
    if (n < 0 || e.ctrlKey || e.metaKey || e.altKey || e.repeat || root.closest('[inert]') || !root.isConnected) return;
    e.preventDefault(); press(e.code || e.key, n);
  };
  const up = e => release(e.code || e.key);
  window.addEventListener('keydown', down); window.addEventListener('keyup', up);
  window.addEventListener('blur', restoreTouch);
  root.append(view); sheet();
  // Her marks become the actual keys. A clean install has matching painted stamps.
  void Promise.all([import('../along/save.js'), import('../along/pictures.js'), import('../along/puppet.js')])
    .then(async ([{ loadAlong }, { pictureById }, { Puppet, fromKept }]) => {
      const { made } = await loadAlong();
      if (!alive) return;
      stamps.forEach((stamp, i) => {
        const id = stamp === 'cat' ? 'chellarfriend' : stamp, drawing = made?.[id]?.at(-1);
        if (!drawing?.ink?.length) return;
        const art = new Puppet(pictureById(id), fromKept(drawing.ink), { flip: !!drawing.flip }).png(176);
        if (!art) return;
        sources[i] = art;
        const key = controls[step[i]]; key.firstChild.src = art; key.classList.add('is-hers');
      });
      if (mode !== 'listen') sheet();
    }).catch(() => { /* Without the picture book the painted stamps still play. */ });
  return {
    hush: restoreTouch,
    busy: () => !!contacts.size || mode === 'listen',
    destroy() {
      alive = false; restoreTouch(); sound.destroy(); view.remove();
      window.removeEventListener('keydown', down); window.removeEventListener('keyup', up);
      window.removeEventListener('blur', restoreTouch);
    },
  };
}
