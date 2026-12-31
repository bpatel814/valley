import router from '../../world/router.js';
import { today } from '../../state/session.js';
import memory from '../writing-memory.js';
import { flushHands } from '../hand-samples.js';
import { hint, answer, newStep } from '../voice.js';
import { NOTICE, QUIET, WORD_REACTION, FIRST_WORD_REACTION, NAME_REACTION, WORD_SLIDE } from '../timing.js';
import { paperTaps } from '../paper-tap.js';
import { FAMILY, FREE_WORDS, written, restoreCard } from './hand.js';
import { WordCard, LOOK_MS } from './card.js';
import { Yard } from './yard.js';
import { picture, button, el, hangLine } from './line.js';
import { WORDS, PICTURES, wordKey } from './book.js';
import { TRACE, PEEK, REMEMBER } from './word-ladder.js';
import { startVisit, resumeReaction, begin, nextAfter, parkedChange, visibleWord, freeChange, paperWord } from './visit.js';
import { Practice } from './practice.js';
import { paperJob } from './paper-job.js';
import { archivePicture, load, store } from './save.js';
export { ROOM_KEY } from './save.js';

// Who answers when she has written them, or turned Daddy into something.
const REACTS = {CAT:'gu_words_cat',HAT:'gu_words_hat',BAT:'gu_words_bat',RAT:'gu_words_rat',MAT:'gu_words_mat',MAMA:'gu_words_mama',BA:'gu_words_ba',DADA:'gu_words_dada',RAYNA:'gu_words_hers'};

const model = (node,word) => {
  node.replaceChildren(...[...word].map(ch=>Object.assign(el('span',''),{textContent:ch})));
};
const poseOK = p => WORDS.includes(p) || ['ready','happy','reading','SAT'].includes(p);

class Courtyard extends Yard {
  async start(params) {
    this.visit = memory.visit();
    const shelf = this.shelf = await load();
    if (this.gone) return;
    this.heart = !!params.heart;
    this.build();
    paperTaps(this.root, () => this.gone ? null : this.card || this.s?.paper, 'button');
    this.line = el('div','hw-line');
    this.replayed = new Set();
    this.pencil.onclick = () => {
      if (!this.card?.kept) return this.card?.replay();
      this.card.kept = null;
      this.card.paint();
      this.startFree();
      hint('hw_free');
    };
    this.look = button('hw-model','Look again',()=>this.peek());
    this.unicorn = picture('next/words/unicorn-tag','hw-unicorn');
    this.paper.append(this.look,this.unicorn);
    this.root.append(this.line);
    this.observer.observe(this.line);
    const s = this.s = this.heart ? (shelf.heart ||= {
      v:1,words:{},cards:{},visits:1,days:1,day:today(),seen:[],paper:{done:[]},pending:{},played:{},complete:0
    }) : shelf;
    this.seen = new Set(s.seen || []);
    if (!this.heart) {
      for (const [char,r] of Object.entries((await memory.ready()).letters)) if (r.alone || r.mended || r.helped) this.seen.add(char);
    }
    if (this.gone) return;
    if (params.from === 'ba-house' || (s.from === 'ba-house' && (s.current || s.transition))) {
      this.home.addEventListener('click',e=>{e.stopImmediatePropagation();this.exit();},{capture:true});
      this.returnTo = 'ba-house';
    }
    if (this.heart) {
      if (!s.current) begin(s,{word:'CAT'});
      this.open(s.current);
    } else {
      const day = today();
      if (resumeReaction(s,day,params)) this.advance();
      else {
        startVisit(s,day,params);
        if (s.paper?.asked && !s.from && !s.current) this.showPaper(s.paper.asked.word,true);
        else if (s.current) this.open(s.current);
        else this.nextJob();
      }
    }
    this.frame = requestAnimationFrame(()=>this.tick());
  }

  nextJob(previous) {
    const s = this.s;
    const invite = !this.heart && paperWord(s,today());
    if (invite && !s.queue?.some(j=>!j.swap)) {
      s.queue = [];
      return this.showPaper(invite,false);
    }
    const job = s.queue?.shift();
    if (job) return this.open(begin(s,job,previous));
    const waiting = parkedChange(s);
    if (waiting) return this.open(waiting);
    // An invitation to stop. An unfinished last card never becomes a lesson simply
    // because she walked away. She can still try any real first letter once more.
    this.root.classList.add('hw-finished');
    // A name can't supply an A and T. Bring back her own last family
    // card, including a discovered SAT, without replaying its finish.
    if (!previous || !FREE_WORDS.includes(written(previous))) {
      previous = freeChange(s);
      if (previous) s.pose = written(previous);
    }
    const finalWord = previous && written(previous);
    if (FREE_WORDS.includes(finalWord) && !s.from) {
      // Keep the underlying family prompt when she discovers SAT. Only
      // the display and her own ink say SAT, never the next exercise.
      const word = finalWord === 'SAT' ? previous.word : finalWord;
      this.open(begin(s,{word,swap:true,play:true},previous));
    }
    else {
      this.card?.destroy();
      this.card = null;
      this.t = null;
      this.result = null;
      this.paper.hidden = true;
      this.dream.hidden = true;
      // An older in-progress visit can finish before she has ever written
      // a family card. Offer the cat instead of inventing an A and T.
      if (!s.from && !s.paper?.asked && !s.latestFamily) {
        const cat = button('hw-go-cat','Write about a cat',()=>{
          if (this.card) return;
          this.paper.hidden = false;
          this.open(begin(s,{word:'CAT'}));
        });
        cat.append(picture(PICTURES.CAT[0]),picture('ui/showme','hw-choose'));
        this.dream.replaceChildren(cat);
        this.dream.hidden = false;
      }
      this.pose(poseOK(s.pose) ? s.pose : 'happy');
      this.refreshLine();
      this.save();
    }
  }

  startFree() {
    this.root.classList.remove('hw-finished');
    this.pencil.hidden = true;
    this.dream.hidden = false;
  }

  skipToCat() {
    const {s,t} = this;
    if (this.card?.busy || this.result || t.word !== 'RAYNA') return;
    if (t.began) s.pending.RAYNA = t;
    this.practice.leave();
    s.queue = s.queue.filter(j=>j.word !== 'CAT');
    s.queue.unshift({word:'CAT'});
    this.nextJob();
  }

  showPaper(word,asking) {
    this.card?.destroy();
    this.card = null;
    this.result = this.temporary = null;
    this.line.hidden = this.paper.hidden = this.actor.hidden = this.dream.hidden = true;
    this.root.classList.add('hw-finished');
    const s = this.s;
    if (!asking) {
      s.paper.asked = {day:today(),word};
      s.paper.last = today();
      s.paper.next = s.days+3;
    }
    paperJob(this.root,s,word,asking,()=>{
      this.root.classList.remove('hw-finished');
      this.paper.hidden = this.actor.hidden = this.dream.hidden = false;
      this.nextJob();
    });
    this.save();
  }

  open(t,retry = false) {
    this.card?.destroy();
    this.t = t;
    const s = this.s;
    this.result = this.temporary = null;
    this.peekUntilTry = this.revealName = null;
    this.replayed = new Set();
    this.age = this.peekAge = 0;
    if (s.exposed?.[t.word]?.includes(today())) t.exposed = true;
    this.practice = new Practice(s,t,this.visit);
    this.draft = t.draft = restoreCard(t.word,t.draft,FAMILY.includes(t.word),t.play);
    const name = t.word === 'RAYNA' && s.visits === 1 && !s.from;
    this.root.classList.toggle('hw-name',name);
    this.paper.classList.toggle('hw-five',t.word.length===5);
    this.paper.classList.toggle('hw-two',t.word.length===2);
    this.unicorn.hidden = this.heart;
    this.look.hidden = true;
    const wearer = name ? 'writingName' : ((t.swap || t.repair) && poseOK(s.pose) ? s.pose : 'ready');
    const kept = t.play && !t.began && s.latestFamily?.cells[0];
    this.pencil.setAttribute('aria-label',kept ? 'Change the first letter' : 'Show me this letter');
    this.pencil.classList.toggle('hw-mystery',!!kept);
    this.root.classList.toggle('hw-finished',!!kept);
    this.pose(wearer);
    this.waitingCat = name;
    this.dream.hidden = !!kept || name;
    this.dream.replaceChildren();
    if (name) {
      const cat = button('hw-go-cat','Write about a cat',()=>this.skipToCat());
      cat.append(picture(PICTURES.CAT[0]),picture('ui/arrow_right','hw-switch'));
      this.dream.append(cat);
    } else if (t.play) {
      this.dream.append(Object.assign(el('span','hw-question'),{textContent:'?'}));
    } else {
      this.dream.append(picture(PICTURES[t.word][t.picture || 0]));
    }
    newStep();
    this.card = new WordCard(this.strip,{
      word:t.word, resume:t.draft, swap:FAMILY.includes(t.word), free:t.play, kept,
      misses:i=>t.letters[i]?.misses,
      onChange:d=>{
        if (t.play && d.cells[0].paths.length) t.began = true;
        this.practice.update(d);
        this.draft=d;
        this.update(); this.showFirst(); this.save();
      },
      onDown:()=>{
        this.age = 0;
        this.pencil.hidden = true;
        this.practice.down();
        if (t.play) this.startFree();
        else if (!t.began) { t.began = true; this.drawModel(); this.save(); }
        if (this.peekAge) { this.peekAge=0; this.drawModel(); }
        if (this.temporary) this.restorePose();
      },
      onUp:()=>this.update(),
      onMissGone:()=>this.offerCat(),
      onQuiet:i=>{
        if (t.play) return;
        if (name && !t.nameGiven) this.revealName = true;
        if (this.card.piece?.lit && ['A','H'].includes(t.word[i])) hint('ink_bar',{character:'daddy'});
        else hint(wordKey(t.word));
      },
      onPiece:(i,kind,asked)=>{
        this.practice.assist(i,kind || 'piece',asked);
        this.save();
      },
      onLetter:(i,c,result)=>this.practice.decide(i,c,result),
      onScribble:()=>{
        const pose=this.actor.dataset.pose;
        if (this.temporary || !['ready','reading','writingName','happy'].includes(pose)) return;
        this.temporary=pose;
        this.pose('reading');
        this.update(); this.age=0;
      },
      onUnclear:()=>{
        if (this.temporary || !['ready','reading'].includes(this.actor.dataset.pose)) return;
        this.temporary = this.actor.dataset.pose;
        this.pose('reading');
        this.age=0; this.update();
      },
      onOther:(i,c)=>{
        this.practice.decide(i,c);
        this.temporary = wearer;
        this.pose('shrug',true);
        this.update(); this.age=0; this.save();
      },
      onDone:r=>this.change(r)
    });
    this.drawModel();
    this.refreshLine();
    this.update();
    if (!t.play && !written(t.draft) && !retry && !t.began) {
      const w = t.word.toLowerCase();
      const key = name ? 'hw_name' : t.swap ? 'hw_make_'+w :
        t.step === REMEMBER && FAMILY.includes(t.word) ? 'hw_remember_'+w : wordKey(t.word);
      hint(key);
      this.showFirst();
    } else if (t.play && !t.began && !this.heart) hint('gu_words_more');
    this.save();
  }

  update() {
    super.update();
    if (this.t.play && !this.card.kept) this.pencil.hidden = true;
  }

  showFirst() {
    const i = this.card.active, t = this.t;
    if (i<0 || t.play || t.letters[i]?.misses >= 4) return;
    const char = t.word[i];
    if (t.step === TRACE && !t.swap) {
      const stuck = this.s.words[t.word]?.stuck ?? 0;
      if (i === stuck) { this.card.dots=i;this.card.paint(); }
    }
    if (!this.seen.has(char) && 'CTHMBD'.includes(char) && this.card.demonstrate(i)) {
      this.seen.add(char);
      t.letters[i].demo=true;
      t.exposed=true;
    }
  }

  drawModel() {
    const t=this.t;
    this.look.replaceChildren();
    const copy = !this.heart && (visibleWord(t) || this.peekAge > 0);
    const back = !this.heart && !t.swap && t.step === PEEK && !copy;
    this.look.hidden = !(copy || back);
    this.look.disabled = !back;
    this.look.classList.toggle('hw-turned',back);
    if (copy) {
      model(this.look,t.word);
      this.expose(t.word);
    } else if (back) this.look.append(picture('next/words/card'));
  }

  expose(word) {
    this.s.exposed ||= {};
    this.s.exposed[word] = [today()];
  }

  peek() {
    if (this.card.busy || this.result || this.peekAge || this.peekUntilTry === this.card.active) return;
    this.peekUntilTry = this.card.active;
    this.peekAge = LOOK_MS;
    this.practice.assist(this.card.active,'hint',true);
    this.drawModel(); this.save();
  }

  refreshLine() {
    if (this.heart) { this.line.hidden=true;return; }
    hangLine(this.line,this.s,this.t || {play:true},w=>{
      if (this.card?.busy || this.result || this.temporary || this.replayed.has(w)) return;
      const archive = !poseOK(w) && archivePicture(w);
      if (!poseOK(w) && !archive) return;
      this.replayed.add(w);
      this.temporary = this.actor.dataset.pose;
      this.pose(w,true,archive);
      this.age = 0;
    },w=>this.expose(w));
  }

  restorePose() {
    this.pose(this.temporary);
    this.temporary=null;
    if (this.card) this.update();
  }

  change(result) {
    const {t,s} = this;
    this.result = result;
    this.age = 0;
    this.temporary = null;
    const day=today();
    this.firstReaction=s.cards[result.word]?.day!==day;
    const {correct,whole} = nextAfter(s,result,day);
    const ending = this.heart ? t.play || t.word === 'BAT' : !s.queue?.length && !s.from;
    if (this.root.classList.contains('hw-name')) this.dream.hidden = true;
    if (correct && ending) {
      this.dream.hidden = true;
      this.root.classList.add('hw-finished');
    }
    if (correct && s.from === 'ba-house') this.fresh = result.word;
    if (whole && !this.heart) void this.practice.archive(result).catch(e=>console.warn('[her-words] archive',e?.name));
    if (FREE_WORDS.includes(result.word)) s.latestFamily = result.draft;
    s.pose = result.word;
    this.pose(s.pose,s.played[s.pose] <= 2);
    if (s.played[s.pose] <= 2) this.react(result,answer(wordKey(result.word)));
    this.pencil.hidden = this.rub.hidden = this.look.hidden = true;
    if (!this.heart) this.refreshLine();
    s.transition = {correct,draft:result.draft};
    this.save();
  }

  /** The word she wrote is heard first, in English. Then whoever it is about answers, and the card waits for that. */
  react(result,said) {
    const line = !this.heart && REACTS[result.word];
    if (!line) return;
    const mine = this.reacting = {};
    const over = ()=>{ if (this.reacting === mine) this.reacting = null; };
    void said.then(()=>this.result === result && this.root.isConnected ? answer(line) : null).then(over);
    setTimeout(over,5200);
  }

  advance() {
    const s = this.s;
    const {correct,draft} = s.transition;
    s.transition = null;
    if (!correct) return this.open(s.current,true);
    if (s.from === 'ba-house') {
      this.fresh = written(draft);
      this.result = null;
      this.root.classList.add('hw-finished');
      this.pose(this.fresh);
      this.returnFresh = true;
      return;
    }
    if (this.heart && !this.t?.play && draft.word !== 'BAT') {
      const word = {CAT:'HAT',HAT:'BAT'}[draft.word];
      return this.open(begin(s,{word,swap:true},draft));
    }
    this.nextJob(draft);
  }

  offerCat() {
    if (!this.waitingCat || this.result) return;
    this.waitingCat = false;
    this.dream.hidden = false;
  }

  tick() {
    const dt = this.time(this.card?.busy);
    this.cat?.advance(dt);
    this.age += dt;
    if (this.returnFresh && !router.isMoving()) {
      this.returnFresh = false;
      this.exit();
    }
    if (this.temporary && this.age > NOTICE) this.restorePose();
    if (this.card) {
      if (this.age >= 10000) this.offerCat();
      if (this.result) {
        const s = this.s;
        const name=!FREE_WORDS.includes(this.result.word);
        const hold = name ? NAME_REACTION : this.firstReaction ? FIRST_WORD_REACTION : s.transition.correct ? WORD_REACTION : NOTICE;
        const slide = s.transition.correct ? WORD_SLIDE : 350;
        if (this.reacting) this.age = Math.min(this.age,hold);
        if (this.age >= (name ? hold : this.fresh ? Math.max(hold,NOTICE*2) : hold+slide)) this.advance();
        else if (this.age > hold && FAMILY.includes(this.result.word)) {
          if ((this.heart && !this.t.play && this.result.word !== 'BAT') || !s.transition.correct ||
              (s.queue?.[0]?.swap && !paperWord(s,today()))) {
            this.card.releaseFirst((this.age-hold)/slide);
          }
        }
      }
      if (this.peekAge && (this.peekAge = Math.max(0,this.peekAge-dt)) === 0) this.drawModel();
      if (this.revealName && this.age >= QUIET+8000 && !this.draft.cells.some(c=>c.paths.length)) {
        this.revealName=false;
        this.t.nameGiven=true;
        this.peekAge=LOOK_MS;
        this.practice.assist(0,'shown');
        this.drawModel(); this.save();
      }
    }
    this.frame = requestAnimationFrame(()=>this.tick());
  }

  save() {
    this.s.seen = [...this.seen];
    this.saving = store(this.shelf);
    this.saving.catch(()=>{});
    return this.saving;
  }

  async checkpoint() {
    if (this.card?.busy) return false;
    if (!this.s) return true;
    this.practice?.leave();
    await Promise.all([this.save(),memory.flush(),flushHands()]);
    return true;
  }

  exit() {
    if (this.card?.busy) return;
    if (this.fresh) this.result = this.s.transition = null;
    void router.go(this.returnTo || 'map',this.fresh ? {fresh:this.fresh,requestedWord:this.s.requestedWord} : {});
  }
}

let room;
export default {
  id:'words-room',
  async mount(host,params={}) { room = new Courtyard(host); await room.start(params); },
  unmount() { room?.destroy(); room=null; },
  async beforeLeave() { return room ? room.checkpoint() : true; },
  async beforeBreak() { return room ? room.checkpoint() : true; },
  busy() { return !!room?.card?.busy; },
  onBack() { room?.exit(); }
};
