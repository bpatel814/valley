import { homeButton, muteButton } from '../../world/router.js';
import settings from '../../state/settings.js';
import { drawMarks } from '../ink-paint.js';
import { crayon } from '../crayon-box.js';
import { leave } from '../voice.js';
import { idleClock } from '../timing.js';
import { picture, el } from './line.js';
import { poseKey, PICTURES } from './book.js';
import { style } from './style.js';
import { catCostume, loadCat } from './cat.js';

const poses = {
  writingName:PICTURES.RAYNA[0],
  ready:'next/words/daddy-tag', reading:'next/words/daddy-read', shrug:'next/words/daddy-puzzled',
  happy:'next/words/daddy-delighted', SAT:'next/fire/daddy-land'
};
// Fractions of the portrait itself, so rotation never shifts ink off the painted tag.
const tags = {
  ready:[50,49,44,0], reading:[45,51,37,3], shrug:[50,49,30,0], happy:[50,50,33,0], SAT:[50,72,30,-3]
};

export class Yard {
  constructor(host) {
    this.host = host;
    this.saving = Promise.resolve();
    this.seen = new Set();
    this.time = idleClock();
  }

  build() {
    const root = this.root = el('div','hw-yard');
    const css = el('style','');
    css.textContent = style;
    root.classList.toggle('hw-left',settings.get().handedness === 'left');
    this.dream = el('div','hw-dream');
    this.actor = el('div','hw-actor');
    this.catSheets = loadCat();
    this.paper = el('div','hw-paper');
    this.strip = el('div','hw-strip');
    this.pencil = el('button','hw-pencil');
    this.pencil.type = 'button';
    this.pencil.setAttribute('aria-label','Show me this letter');
    const wax = crayon('#b04272');
    wax.classList.add('hw-crayon');
    this.pencil.append(wax,picture('ui/showme','hw-touch'));
    this.rub = el('button','hw-eraser');
    this.rub.type = 'button';
    this.rub.setAttribute('aria-label','Rub out this letter');
    this.rub.append(picture('ui/clear',''));
    this.rub.onclick = () => this.card?.undo();
    this.paper.append(this.strip,this.pencil,this.rub);
    this.home = homeButton(); this.mute = muteButton();
    root.append(css,this.actor,this.dream,this.paper,this.home,this.mute);
    this.host.append(root);
    this.observer = new ResizeObserver(() => {
      root.classList.toggle('hw-tall',root.clientHeight > root.clientWidth);
      if (this.line && !this.line.hidden && this.line.children.length &&
          this.line.classList.contains('hw-short-line') !== (this.line.clientWidth < 510)) this.refreshLine();
    });
    this.observer.observe(root);
  }

  update() {
    const i = this.card.active;
    this.pencil.hidden = i < 0 || this.card.busy;
    this.pencil.style.left = Math.min(67,4+(i+.28)*92/this.card.n)+'%';
    this.rub.hidden = !this.draft.cells.some(c => !c.char && c.paths.length);
    if (this.actor.dataset.pose === 'ready' && this.draft.cells.some(c => c.char)) this.pose('reading');
    // The cookie jar is a completed label, not a live writing surface.
    if (this.tag && this.actor.dataset.pose !== 'SAT') this.printTag(this.card.sheet());
  }

  printTag(sheet) {
    const g = this.tag.getContext('2d');
    g.clearRect(0,0,300,132);
    drawMarks(g, sheet, {x:8,y:8,w:284,h:116});
  }

  pose(key,animate = false,archive) {
    this.actor.dataset.pose = key;
    this.cat = this.tag = null;
    if (key === 'CAT' && !archive && this.catSheets.every(sheet => sheet.naturalWidth)) {
      const marks = (animate || this.result?.word === 'CAT') && this.s.cards.CAT?.marks;
      this.cat = catCostume(this.catSheets,marks,animate);
      this.actor.replaceChildren(this.cat.body);
      return;
    }
    const body = el('div','hw-costume'+(animate ? ' hw-change' : ''));
    const p = picture(archive || poses[key] || poseKey(key),'hw-person');
    if (tags[key]) {
      const [x,y,w,tilt] = tags[key], portrait = el('div','hw-worn');
      this.tag = el('canvas','hw-tag');
      this.tag.width = 300; this.tag.height = 132;
      Object.assign(this.tag.style, {left:x+'%',top:y+'%',width:w+'%',transform:'translate(-50%,-50%) rotate('+tilt+'deg)'});
      portrait.append(p,this.tag);
      if (key === 'SAT') this.printTag(this.s.cards.SAT?.marks);
      body.append(portrait);
    } else if (key === 'MAT') {
      const nap = el('div','hw-nap');
      nap.append(p,picture('riverlight/cat-sleep0','hw-catnap'));
      body.append(nap);
    } else body.append(p);
    this.actor.replaceChildren(body);
  }

  destroy() {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    this.observer?.disconnect();
    this.card?.destroy(); this.home?.destroy?.(); this.mute?.destroy?.();
    this.root?.remove();
    leave();
  }
}
