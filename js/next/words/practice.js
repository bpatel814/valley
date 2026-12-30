import { today } from '../../state/session.js';
import memory from '../writing-memory.js';
import { rememberHand } from '../hand-samples.js';
import { stronger } from '../ladder.js';
import { helped, go, left } from '../goes.js';
import { TRACE, REMEMBER } from './word-ladder.js';

// One attempt begins with the first real stroke. A tap, a shrug at unreadable
// ink, or a second trip through the same screen is never a fresh attempt.
export class Practice {
  constructor(s,t,visit = memory.visit()) {
    this.visit = visit;
    this.s = s;
    this.t = t;
    this.starts = {};
    t.letters ||= Array.from(t.word,()=>({}));
  }
  problem(i) { return this.t.word+'/'+i; }
  down() { this.at = Date.now(); }
  update(draft) {
    const t = this.t;
    draft.cells.forEach((cell,i) => {
      const before = t.draft.cells[i].paths.length;
      if (cell.paths.length > before) this.starts[i] ||= this.at || Date.now();
      if (before && !cell.paths.length) {
        t.letters[i].erased = true;
        // A clear wrong letter already counted at the decision. Unclear ink
        // sliding away on its own is neither a miss nor an eraser tap.
        if (cell.erased) t.slips++;
        delete this.starts[i];
      }
    });
    t.draft = draft;
  }
  assist(i,kind,asked = false) {
    const t = this.t;
    if (i < 0) return;
    if (kind === 'piece') {
      if (!t.letters[i].piece) t.slips++;
      t.letters[i].piece = true;
      return;
    }
    t.letters[i].aid = stronger(t.letters[i].aid,kind);
    t.help = stronger(t.help,kind);
    this.s.goes = helped(this.s.goes,kind,this.problem(i),asked);
  }
  decide(i,value,result = null) {
    const {s,t} = this;
    const record = t.letters[i];
    // An accepted alternate makes its own word. It neither earns the
    // requested letter nor adds a miss to this box or the retry count.
    if (result && value !== t.word[i]) {
      delete this.starts[i];
      return;
    }
    if (result?.picked) this.assist(i,'shown',true);
    const miss = !t.play && value !== t.word[i];
    if (miss) { t.slips++; record.misses = (record.misses || 0)+1; }
    if (!t.play) {
      s.goes = go(s.goes,{ problem:this.problem(i), started:this.starts[i] || Date.now(), day:today(),
        most:t.help,miss,why:miss ? 'another letter' : '' });
    }
    delete this.starts[i];
    if (miss || !result || t.play || record.misses || record.piece) return;
    void rememberHand(t.draft.cells[i].paths,result,{
      expected:t.word[i], traced:t.step === TRACE || record.aid === 'shown' || record.demo,
      erased:record.erased, picked:result.picked
    });
  }
  leave() {
    for (let i=0;i<this.t.word.length;i++) this.s.goes = left(this.s.goes,Date.now(),this.problem(i));
  }
  archive({word,draft,sheet}) {
    const t = this.t;
    const opened = t.step === TRACE ? 2 : 4;
    const letters = draft.cells.map((c,i) => {
      const rec = t.letters[i];
      const aided = t.step < REMEMBER || t.help !== 'none' || t.exposed || c.picked || rec.demo;
      return {char:c.char,opened,stage:opened,turned:c.backwards,misses:rec.misses || 0,
        help:aided ? 2 : 0, how:aided ? 'helped' : rec.erased || rec.piece || rec.misses ? 'mended' : 'alone'};
    });
    return memory.finish({word,sheet,letters},{day:today(),visit:this.visit});
  }
}
