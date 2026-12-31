import { drawMarks } from '../ink-paint.js';
import { el, picture } from './line.js';

// Two sheets of six drawings, three across. Each cell is 512px square with
// the soles at y=494. The last pose holds while the next word is offered.
// [start in foreground milliseconds, centre of the tag on his shirt]
const poses = [
  [  0,244,258], [100,248,260], [176,255,257], [240,248,251],
  [316,256,305], [405,265,309], [478,241,325], [550,241,350],
  [618,243,367], [699,247,376], [770,250,387], [860,250,387]
];
const last = poses.length - 1;

function catFrame(age, animate) {
  if (!animate) return last;
  for (let i = 1; i <= last; i++) if (age < poses[i][0]) return i - 1;
  return last;
}

export function loadCat() {
  const sheets = ['cat','cat-paws'].map(id => picture('next/word61/' + id,'hw-cat-sheet'));
  for (const sheet of sheets) sheet.decode?.().catch(()=>{});
  return sheets;
}

export function catCostume(sheets, marks, animate) {
  const body = el('div','hw-costume hw-cat');
  const view = el('div','hw-cat-view');
  body.append(view);
  view.append(...sheets);
  // The completed card is already on the shelf. Use its actual ink and
  // keep this tag separate from the live canvas for the next exercise.
  const tag = marks && el('canvas','hw-cat-tag');
  if (tag) {
    tag.width = 300;
    tag.height = 132;
    drawMarks(tag.getContext('2d'), marks, {x:8,y:8,w:284,h:116});
    view.append(tag);
  }
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let elapsed = 0, previous = -1;
  function advance(dt) {
    if (previous === last) return;
    elapsed += dt;
    const i = catFrame(elapsed, animate && !motion.matches && !document.documentElement.classList.contains('reduced-motion'));
    if (i === previous) return;
    previous = i;
    view.dataset.frame = i;
    const sheet = sheets[Math.floor(i / 6)];
    for (const page of sheets) page.hidden = page !== sheet;
    sheet.style.left = -(i % 3) * 100 + '%';
    sheet.style.top = -Math.floor(i % 6 / 3) * 100 + '%';
    if (tag) {
      const [,x,y] = poses[i];
      tag.style.left = x / 512 * 100 + '%';
      tag.style.top = y / 512 * 100 + '%';
    }
  }
  advance(0);
  return {body, advance};
}
