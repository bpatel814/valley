import { hint, newStep } from '../voice.js';
import { el, button, picture } from './line.js';
import { PICTURES } from './book.js';

export function paperJob(root,s,word,asking,after) {
  newStep();
  const page = el('section','hw-paper-job');
  if (asking) {
    page.classList.add('hw-asking');
    const pick = yes => {
      if (!page.isConnected) return;
      s.paper.done = [...(s.paper.done || []),{...s.paper.asked,yes}].slice(-50);
      s.paper.asked = null;
      page.remove();
      after();
    };
    for (const yes of [true,false]) {
      const b = button('hw-paper-answer '+(yes?'hw-made':'hw-blank'),yes?'I used my paper':'Another day',()=>pick(yes));
      b.append(picture('people/daddy/back','hw-answer-back'));
      if (yes) {
        const note = el('span','hw-stuck');
        note.append(picture('next/words/card'),picture(PICTURES[word][0],'hw-paper-prompt'));
        b.append(note);
      }
      page.append(b);
    }
  } else {
    const paper = el('div','hw-real-paper');
    paper.append(picture('next/words/paper','hw-real-mat'),picture(PICTURES[word][0],'hw-paper-prompt'));
    page.append(picture('people/daddy/back','hw-back'),paper);
  }
  root.append(page);
  hint(asking?'hw_paper_ask':'hw_paper_'+word.toLowerCase());
}
