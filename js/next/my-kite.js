// Her own patang. She draws on a white one and flies exactly that kite from Dada's roof.
// It is kept, so tomorrow it is still hers, and in January it hangs in the valley's sky.
import db from '../state/db.js';
import sfx from '../audio/sfx.js';
import { cleanMarks } from './shop/save.js';
import { Paper, printMarks } from './shop/paper.js';

export const KITE_SAVE = 'next:kite:v1';
const ART = 'assets/art/final/';
const WHITE = ART + 'january/patang-yellow.webp'; // the painted patang with its colour taken out
export const KITE_INKS = Object.freeze(['#d7413b', '#265cc2', '#2f9e5b', '#7a4fd0']);
const make = (tag, cls) => { const el = document.createElement(tag); el.className = cls; return el; };
const image = (src, cls = '') => Object.assign(make('img', cls), { src, alt: '', draggable: false });
const press = (cls, label) => { const b = make('button', cls); b.type = 'button'; b.setAttribute('aria-label', label); return b; };

export const cleanKite = raw => cleanMarks(raw?.marks, 6000);
export async function loadKite(io = db) { try { return cleanKite(await io.get('kv', KITE_SAVE)); } catch { return []; } }
export function saveKite(marks) { return db.put('kv', KITE_SAVE, { v: 1, marks: cleanMarks(marks, 6000), at: Date.now() }).catch(e => console.info('[kite] save skipped', e?.name)); }

/** The white patang with her marks on it, at any size. */
export function herKite(marks, cls = '') {
  const el = make('span', 'kite-paper is-painted is-hers ' + cls), ink = make('canvas', 'kite-ink');
  el.append(image(WHITE), ink);
  if (marks?.length) printMarks(ink, marks, { width: 200, height: 200 });
  return el;
}

/** A big white patang to draw on. Dada holds the firki: touch it and the kite goes up. */
export function openKitePaper(view, { marks = [], onFly }) {
  const panel = make('div', 'kite-studio'), sheet = make('div', 'kite-paper is-painted is-hers kite-studio-kite'), ink = make('canvas', 'kite-ink'), tools = make('div', 'kite-studio-tools');
  sheet.append(image(WHITE), ink); panel.append(sheet, tools);
  let paper = null;
  const fly = press('kite-studio-fly', 'Fly my kite'); fly.append(image(ART + 'january/firki.webp'));
  const undo = press('kite-studio-tool', 'Undo'); undo.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#fffaf0" stroke="#5a3a2c" stroke-width="4"/><path d="M27 19 15 30l12 11M16 30h20q12 0 12 11 0 5-4 8" fill="none" stroke="#5a3a2c" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const crayons = KITE_INKS.map((c, i) => { const b = press('kite-studio-crayon' + (i ? '' : ' is-on'), 'Crayon ' + (i + 1)); b.style.setProperty('--ink', c); b.innerHTML = '<svg viewBox="0 0 40 90" aria-hidden="true"><path d="M8 34 20 6l12 28v50H8Z" fill="var(--ink)" stroke="#4a2f22" stroke-width="4" stroke-linejoin="round"/><path d="M8 40h24M8 74h24" stroke="#4a2f22" stroke-width="4" opacity=".45"/></svg>'; b.addEventListener('click', () => { paper.color = c; crayons.forEach(o => o.classList.toggle('is-on', o === b)); sfx.play('tap'); }); return b; });
  undo.addEventListener('click', () => paper.undo());
  let gone = false;
  const close = () => { gone = true; paper?.destroy(); panel.remove(); };
  fly.addEventListener('click', () => { if (gone) return; const drawn = cleanMarks(paper.marks, 6000); void saveKite(drawn); close(); onFly(drawn, sheet); });
  tools.append(...crayons, undo); panel.append(fly); view.append(panel);
  paper = new Paper(ink, { marks, color: KITE_INKS[0], width: 34, onChange: now => { fly.classList.toggle('is-ready', now.length > 0); void saveKite(now); } });
  fly.classList.toggle('is-ready', marks.length > 0);
  return { close, paper };
}
