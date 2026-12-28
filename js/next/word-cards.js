// A name tag, not a level selector. A half-written name comes to the front of the pack.
import { wordPicture } from './word-picture.js';
import sfx from '../audio/sfx.js';
import speech from '../audio/speech.js';

const make = (className, tag = 'div') => Object.assign(document.createElement(tag), { className });
const control = (cls, label, act) => {
  const b = make(cls, 'button'); b.type = 'button'; b.setAttribute('aria-label', label);
  b.addEventListener('click', act); return b;
};
const icon = name => Object.assign(new Image(), { alt: '', draggable: false, src: './assets/art/final/ui/' + name + '.webp' });
const featured = ['BA', 'RAYNA', 'MAMA', 'CAT', 'BEAR', 'DADDY', 'DADA', 'VEER', 'CHELLAR', 'SUN'];

export function addCards(room) {
  const pane = make('wr-rack'), tray = make('wr-tray'), list = make('wr-tags');
  pane.setAttribute('role', 'dialog'); pane.setAttribute('aria-modal', 'true');
  pane.setAttribute('aria-label', 'Whose name shall we write?'); pane.hidden = true;
  let rows, start, hidden = [];
  const show = control('wr-more', 'Choose a name or a shorter word', () => {
    if (!room.strip || room.strip.busy || room.strip.done || room.stage !== 'write' || !pane.hidden) return;
    speech.cancel?.(); sfx.play('sheet_swish');
    const allowed = room.deck.map(d => d.word);
    rows = [...new Set([...Object.keys(room.shelf.drafts).reverse(), ...featured, ...allowed])].filter(w => allowed.includes(w));
    start = 0;
    for (const e of room.root.children) if (e !== pane && !e.inert) { hidden.push(e); e.inert = true; }
    pane.hidden = false; paint(); close.focus({ preventScroll: true });
  });
  const back = () => {
    for (const e of hidden.splice(0)) e.inert = false;
    pane.hidden = true; list.replaceChildren(); show.focus({ preventScroll: true });
  };
  const close = control('wr-card-close', 'Back to writing', back); close.append(icon('close-x'));
  const next = control('wr-more-tags', 'More names', () => {
    sfx.play('sheet_swish'); start = start + 6 >= rows.length ? 0 : start + 6; paint();
  });
  next.append(icon('page-arrow-right'));
  const head = make('wr-rack-title'); head.lang = 'gu'; head.textContent = 'કોનું નામ લખીએ?';
  function paint() {
    list.replaceChildren(...rows.slice(start, start + 6).map(word => {
      const draft = room.shelf.drafts[word];
      const b = control('wr-pick', (draft ? 'Continue ' : 'Write ') + word, () => {
        if (room.strip?.busy || room.stage !== 'write') return;
        back(); if (room.word === word) return;
        sfx.play('tap'); room.open(word);
      });
      const name = make('wr-pick-name', 'span'); name.textContent = word;
      b.setAttribute('aria-current', String(room.word === word)); b.dataset.word = word;
      if (draft) b.classList.add('has-ink');
      b.append(wordPicture(word,'wr-pick-pic'), name); return b;
    }));
    next.hidden = rows.length < 7;
  }
  pane.addEventListener('keydown', e => { if (e.key === 'Escape') back(); });
  pane.addEventListener('click', e => { if (e.target === pane) back(); });
  tray.append(head, list, close, next); pane.append(tray); room.root.append(show, pane);
  return {
    update(word) {
      const tag = make('wr-mini-tag', 'span');
      const short = word === 'BA' ? 'CAT' : 'BA';
      const sample = room.deck.some(w => w.word === short) ? short : room.deck.find(w => w.word !== word)?.word || word;
      tag.textContent = sample;
      show.replaceChildren(wordPicture(sample, 'wr-mini-face'), tag);
    },
    get open() { return !pane.hidden; },
    close: back,
  };
}
