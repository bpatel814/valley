import { prefersReducedMotion } from '../../../world/scene.js';
import music from '../../../audio/music.js';
import speech from '../../../audio/speech.js';
import sfx from '../../../audio/sfx.js';

import { today } from '../../../state/session.js';

import { alsoEnglish, countGap, predict } from './teller.js';
import { ShowingHand } from '../../hand.js';
import { paperTaps } from '../../paper-tap.js';
import { WordCard } from '../../words/card.js';
import { idleClock, QUIET, PEN_PAUSE } from '../../timing.js';
import { handDown, newStep, tell } from '../../voice.js';
import { go, helped } from '../../goes.js';
import { shore, bridge, printStone, write, item, picture, togetherInk, cornerInk } from './shore.js';
import { STILL, putStone, reachesSea, triedLetter, canTuck, makeRoom } from './stone.js';

const centre = element => {
  const r = element.getBoundingClientRect();
  return {x:r.left + r.width/2, y:r.top + r.height/2};
};
const atRest = 'translate(-50%,-50%)';
const push = (x,y,k=1) => atRest + ' translate('+x+'px,'+y+'px) scale('+k+')';
const problem = i => 'stone-letter-' + i;

// Leave the attempt available to Undo and Ba. Only a new, retained stroke
// starts fresh ink for the reader. A tap, interrupted pen or return can't.
class ChalkCard extends WordCard {
  read(i) {
    const c=this.cells[i];
    if (c.folded) return;
    super.read(i);
    if (this.flash?.i!==i || !canTuck(c.paths)) return;
    c.folded=c.paths.length;
    this.changed();
    this.o.onWave(i);
  }
  setAside(i,count) { makeRoom(this.cells[i],count); this.changed(); }
  changed() {
    const c=this.cells[this.last];
    if (c?.folded && c.paths.length>c.folded) makeRoom(c,c.folded);
    super.changed();
  }
  drawLine(i,pts,seed,from) {
    if (seed<(this.cells[i].folded || 0)) cornerInk(this.g,i,[pts]);
    else super.drawLine(i,pts,seed,from);
  }
  paint() {
    super.paint();
    this.cells.forEach((c,i)=>{ if (c.margin) cornerInk(this.g,i,c.margin); });
  }
}

export class Shore {
  constructor(host, box, title=false) {
    this.box = box;
    this.story = box.story;
    this.title = title;
    this.seenM = box.seenM;
    this.ui = shore(host);
    this.hand = new ShowingHand(this.ui.root,{calm:prefersReducedMotion});
    this.starts = {};
    this.pulse = idleClock();
    const {stone,again,undo,ba,root,sample} = this.ui;
    paperTaps(root,()=>this,'.ss-undo,.ss-ba,.ss-model,.ss-again');
    root.addEventListener('pointerup', e => {
      if (this.busy || this.action || this.card || this.page.step === 'end' ||
          e.target.closest('button')) return;
      // Let a burst of exploratory taps settle before showing the push.
      this.cued = true;
      this.retryCue = 750;
    });
    sample.onclick = () => {
      if (this.action || this.busy) return;
      if (sample.classList.contains('ss-peek')) {
        this.revealModel(true);
      } else this.card?.replay?.();
    };
    // Starting on either helper is the same push as starting on the stone.
    for (const grip of [stone,...this.ui.monkeys]) {
      grip.addEventListener('pointerdown',e => this.startPush(e));
      grip.addEventListener('pointermove',e => this.movePush(e));
      grip.addEventListener('pointerup',e => this.endPush(e));
      for (const type of ['pointercancel','lostpointercapture']) {
        grip.addEventListener(type,e => { if (this.drag?.id === e.pointerId) this.resetPush(); });
      }
    }
    this.reset = () => { this.hand.hide(); this.resetPush(); };
    window.addEventListener('resize',this.reset);
    document.addEventListener('visibilitychange',this.reset);
    undo.onclick = () => {
      if (!undo.hidden && !this.action && this.card?.undo()) {
        this.ui.board.querySelector('.ss-wave')?.remove();
        this.resetWriting();
        this.revealModel(true);
      }
    };
    ba.onclick = () => this.together();
    again.onclick = () => { if (this.page.step==='end') this.box.advance(); };
    this.show();
    this.tick();
  }
  get busy() { return this.card?.busy || !!this.drag; }
  get page() {
    const now=this.story.now;
    if (this.title) return this.story.play.inscription;
    return now.extra?.step==='write' ? now.extra : now;
  }

  readyToPush() {
    const page=this.page;
    page.writtenDay=today();
    page.step='push';
    if (this.title) {
      this.story.title=page;
      this.box.advance();
      return;
    }
    this.save();
    this.show();
  }

  save() { return this.box.save(); }

  revealModel(asked=false) {
    if (!this.story.told || this.page.peek || this.card.active<0) return;
    this.ui.sample.classList.remove('ss-peek');
    this.page.peek=this.page.aided=true;
    this.story.goes=helped(this.story.goes,'shown',problem(this.card.active),asked);
    this.save();
  }

  // Only visible time counts for both the suspense and the help. No delayed
  // nudge, narration or release if the game goes into the background.
  tick() {
    if (this.closed) return;
    const dt = this.pulse(this.busy || !!document.querySelector('.play-entry-cover,#boot-cover:not(.is-ready),[role="dialog"]'));
    if (dt > 0) {
      if (this.action) {
        const a = this.action;
        a.time += dt;
        const t = Math.min(1,a.time/a.duration);
        a.paint?.(t);
        if (t === 1) { this.action = null; a.finish(); }
      } else this.rest(dt);
    }
    this.frame = requestAnimationFrame(() => this.tick());
  }

  animate(duration, paint, finish) {
    this.action = {duration,paint,finish,time:0};
    paint?.(0);
  }

  rest(dt) {
    const step = this.page.step;
    this.age += dt;
    if (step==='write' && this.story.told>0 && this.age>3100 && !this.page.peek &&
        (this.page.word!=='SITA' || this.story.last.some(page=>page.extra?.word==='SITA'))) {
      this.ui.sample.classList.add('ss-peek');
    }
    if (step === 'end') return;
    if (step === 'write') {
      const i = this.card.active;
      const attempted = triedLetter(this.card.cells[i]);
      if (this.age > PEN_PAUSE + 120 && !this.noticed && !this.ui.undo.hidden) {
        this.noticed = true;
        this.ui.root.classList.add('is-curious');
        if (!prefersReducedMotion()) this.ui.undo.animate(
          [{scale:1},{scale:1.24},{scale:1}],{duration:670});
      }
      if (this.age > QUIET && attempted && this.ui.ba.hidden) {
        this.revealModel();
        this.ui.ba.setAttribute('aria-label','Write '+this.card.word[i]+' together with Ba');
        this.ui.ba.hidden = false;
      }
      return;
    }
    if (this.retryCue>0) {
      this.retryCue-=dt;
      if (this.retryCue>0) return;
      this.moveHand();
      if (this.age>QUIET) this.helped=true;
      return;
    }
    if (!this.cued && this.age > (step === 'build' ? 1350 : 180)) {
      this.cued = true;
      this.moveHand();
    }
    if (this.age > QUIET && !this.helped) {
      this.helped = true;
      this.moveHand();
    }
  }

  moveHand() {
    const {root,stone,target,cue} = this.ui;
    const start = centre(stone), end = centre(target);
    if (this.page.step !== 'plain') {
      const radius=Math.max(32,Math.min(48,Math.min(innerWidth,innerHeight)*.05));
      start.y -= stone.offsetHeight*.41+radius;
      end.y -= radius;
    }
    root.classList.remove('ss-trail');
    // The first drops begin right on the rock. A tap anywhere in the sea
    // starts the trail again, including when there is already a stone afloat.
    Array.from(cue.children).forEach((drop,i) => {
      const t = (i+.4)/4;
      drop.style.left = (start.x + (end.x-start.x)*t) + 'px';
      drop.style.top = (start.y + (end.y-start.y)*t) + 'px';
    });
    void cue.offsetWidth;
    root.classList.add('ss-trail');
    this.hand.show(start,start,end);
  }

  show(line) {
    newStep();
    this.hand.hide();
    this.age = 0;
    this.cued = this.helped = false;
    this.retryCue = 0;
    this.ui.root.classList.remove('ss-trail');
    const {root, board, stone, sample, ba, undo, again, target, monkeys} = this.ui;
    const s = this.page;
    const writing = s.step === 'write', end = s.step === 'end';
    root.dataset.step = s.step;
    root.dataset.placed = s.placed || 0;
    root.classList.toggle('ss-press',s.step==='plain' || s.step==='push');
    stone.classList.remove('ss-lit');
    this.copy?.cancel();
    this.ui.light.style.opacity = 0;
    root.classList.remove('is-leaning','is-curious');
    stone.hidden = end;
    stone.style.transform = '';
    stone.style.opacity = '';
    stone.setAttribute('aria-label',writing ? 'Write '+(s.word || 'RAM')+' on the stone' : 'Push the stone into the sea');
    const pose=end ? 'family-home/mandir-vaanar-sit' :
      s.step==='build' ? 'next/mandir/monkey-copy' :
      writing ? 'next/mandir/monkey-look' : 'next/mandir/monkey-push';
    for (const m of monkeys) m.src='assets/art/final/'+pose+'.webp';
    this.ui.teller.hidden=this.title || this.story.play.quiet || (writing && !!s.draft);
    if (writing) {
      const word=s.word || 'RAM';
      sample.setAttribute('aria-label',word);
      sample.width=word.length*200;
      write(sample,null,1,word);
      stone.setAttribute('aria-label','Write '+word);
      root.classList.toggle('ss-title',this.title);
    }
    target.hidden = writing || end;
    again.hidden = !end;
    sample.hidden = !writing;
    sample.classList.remove('ss-peek');
    ba.hidden = undo.hidden = true;
    this.card?.destroy();
    this.card = null;
    board.replaceChildren();
    bridge(this.ui,s);
    if (writing) this.writing();
    else if (s.draft && !end) printStone(board,s.extra?.slot===s.placed ? s.extra : s);
    if (s.step==='build' && s.extra?.slot!==s.placed && !prefersReducedMotion()) {
      this.copy = board.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)'}],
        {duration:1080,easing:'ease-in-out'});
    }
    if (end) this.cross();
    if (this.story.play.quiet || this.title) return;
    if (s.step === 'plain') {
      Promise.resolve(speech.current).then(() => {
        if (!this.closed && this.page===s && !this.busy && !this.action && s.step==='plain') return tell('stone_sea');
      }).then(() => {
        if (!this.closed && this.page === s && this.age > 300 && !this.drag && !this.action && s.step === 'plain') void tell('stone_push');
      });
    } else if (writing && !s.draft && !s.word) {
      Promise.resolve(speech.current).then(() => {
        if (!this.closed && this.card && !this.busy && !s.draft) void tell('stone_write',alsoEnglish('stone_write',this.story.play,this.story));
      });
    } else if (line) {
      // “It floated!” is still being said. What came of it waits for that, if she hasn't moved on.
      const placed=s.placed;
      Promise.resolve(speech.current).then(() => {
        if (!this.closed && this.page===s && s.placed===placed && !this.busy) void tell(line);
      });
    }
  }

  tryLetter(i, wrong, picked) {
    if (!this.starts[i]) return; // Reading a draft again is not a try.
    this.story.goes = go(this.story.goes,{
      problem:problem(i), day:today(), started:this.starts[i], miss:!!wrong,
      most:this.page.aided || picked ? 'shown' : 'none', why:wrong ? 'different letter' : '',
    });
    delete this.starts[i];
    if (wrong) this.save();
  }

  writing() {
    const s = this.page, {board,ba,undo} = this.ui;
    const focus = item(board,'ss-focus');
    const buttons = draft => {
      const i = this.card.active;
      const n = this.card.word.length;
      const open = c => c && !c.char && c.paths.length;
      const last = this.card.last;
      const undoIndex = open(draft?.cells[last]) ? last : draft?.cells.findIndex(open) ?? -1;
      undo.hidden = undoIndex < 0;
      if (undoIndex >= 0) {
        undo.style.left = (11 + (undoIndex+.5)*78/n) + '%';
        undo.setAttribute('aria-label','Try the '+draft.word[undoIndex]+' again');
      }
      focus.hidden = i < 0;
      focus.style.width = 100/n+'%';
      focus.style.left = (i+.5)*100/n+'%';
      write(this.ui.sample,null,1,this.card.word,i);
      this.ui.sample.setAttribute('aria-label','Show me '+(this.card.word[i] || this.card.word));
      if (!this.shared && i === 2 && !s.word && !this.story.metM && !this.seenM && this.card.demonstrate(i)) {
        this.story.metM = s.aided = true;
        this.save();
      }
    };
    this.refresh = buttons;
    this.card = new ChalkCard(board,{
      word:s.word || 'RAM', stone:true, resume:s.draft,
      onWave:i => {
        if (prefersReducedMotion()) return;
        const wave=picture(board,'riverlight/splash','ss-wave');
        wave.style.width=100/this.card.word.length+'%';
        wave.style.left=i*100/this.card.word.length+'%';
        const wash=wave.animate([{opacity:0,translate:'0 24%'},{opacity:.96},{opacity:0,translate:'0 -16%'}],
          {duration:740,easing:'ease-out'});
        wash.onfinish=()=>wave.remove();
      },
      paintTogether:(g,i,c,preview) => {
        const joining=this.shared?.i===i && !preview;
        const tip=togetherInk(g,i,c,preview ? 0 : joining ? this.shared.fraction : 1);
        if (!joining || !tip || prefersReducedMotion()) return;
        const canvas=g.canvas, size=canvas.clientHeight;
        const x=(board.clientWidth-canvas.clientWidth)/2+(i+tip.x/100)*size;
        const y=(board.clientHeight-size)/2+tip.y*size/100;
        const hand=this.shared.hand ||= picture(board,'ui/hand','ss-chalk-hand');
        hand.style.transform='translate('+x+'px,'+y+'px) translate(-35%,-12%)';
        hand.style.opacity=Math.min(1,(1-this.shared.fraction)*5);
      },
      onChange:draft => {
        // The card discards taps and resting palms. Only newly retained ink
        // can mark the beginning of a retry, including after a reload.
        draft.cells.forEach((c,i) => {
          const prev=s.draft?.cells[i];
          if (prev?.folded && !c.folded && c.paths.length) this.starts[i]=this.downAt;
          else if (c.paths.length > (prev?.paths.length || 0)) this.starts[i] ||= this.downAt;
          if (!c.paths.length) delete this.starts[i];
        });
        s.draft = draft;
        if (!this.shared) buttons(draft);
        else undo.hidden = true;
        this.save();
      },
      onDown:() => {
        this.ui.teller.hidden=true;
        board.querySelector('.ss-wave')?.remove();
        this.wet?.cancel();
        this.reveal?.cancel();
        this.resetWriting();
        this.downAt = Date.now();
      },
      onUp:() => { this.age = 0; this._liftedAt=performance.now(); },
      onOther:(i,ch) => this.tryLetter(i,ch),
      onLetter:(i,ch,result) => {
        this.resetWriting();
        if (!prefersReducedMotion()) for (const m of this.ui.monkeys) {
          m.animate([{translate:'0 0'},{translate:'0 -9%'},{translate:'0 0'}],{duration:460});
        }
        if (result.picked) {
          s.aided = true;
          this.story.goes = helped(this.story.goes,'shown',problem(i),true);
          delete this.starts[i];
          return;
        }
        this.tryLetter(i,false,result.picked);
      },
      onPiece:(i,kind,asked) => {
        this.story.goes = helped(this.story.goes,'shown',problem(i),asked);
        s.aided = true;
        this.save();
      },
      onDone:({draft}) => {
        s.draft = draft;
        if (!this.shared) this.readyToPush();
      },
    });
    buttons(s.draft);
  }

  resetWriting() {
    this.hand.hide();
    this.age = 0;
    this.noticed = this.helped = false;
    this.ui.root.classList.remove('is-curious');
    this.ui.ba.hidden = true;
  }

  together() {
    if (!this.card || this.busy || this.action || this.ui.ba.hidden || this.age < QUIET) return;
    const i = this.card.active;
    if (!triedLetter(this.card.cells[i])) return;
    this.shared = {i, fraction:0};
    if (!this.card.assist(i)) { this.shared=null; return; }
    this.resetWriting();
    const {board} = this.ui;
    board.style.pointerEvents='none';
    this.animate(prefersReducedMotion() ? 180 : 1500,t => {
      this.shared.fraction = Math.min(1,t*1.24);
      this.card.paint();
    },() => {
      this.shared.hand?.remove();
      this.shared = null;
      board.style.pointerEvents='';
      if (this.card.done) this.readyToPush();
      else this.refresh(this.page.draft);
    });
  }

  startPush(e) {
    if (this.action || this.drag || this.card || this.page.step === 'end' ||
        e.button !== 0 || (e.pointerType === 'touch' && Math.max(e.width,e.height) > 70)) return;
    this.hand.hide();
    this.ui.root.classList.remove('ss-trail');
    this.copy?.cancel();
    handDown();
    music.stop();
    this.drag = {x:e.clientX,y:e.clientY,id:e.pointerId};
    this.ui.stone.classList.add('ss-held');
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* Synthetic pointer. */ }
  }

  movePush(e) {
    const d = this.drag;
    if (d?.id !== e.pointerId) return;
    const k = Math.min(1,Math.max(0,(d.y-e.clientY)/(innerHeight*.28)));
    const x = Math.max(-innerWidth*.25,Math.min(innerWidth*.25,e.clientX-d.x));
    const y = Math.max(-innerHeight*.43,Math.min(innerHeight*.055,e.clientY-d.y));
    this.ui.stone.style.transform = push(x,y,1-.32*k);
    this.ui.target.classList.toggle('ss-ready',reachesSea(e.clientY-d.y,Math.min(innerWidth,innerHeight)));
  }

  resetPush() {
    if (!this.drag) return;
    this.drag = null;
    this.ui.stone.classList.remove('ss-held');
    this.ui.target.classList.remove('ss-ready');
    this.ui.stone.style.transform = '';
  }

  endPush(e) {
    if (this.drag?.id !== e.pointerId) return;
    if (!reachesSea(e.clientY-this.drag.y,Math.min(innerWidth,innerHeight))) {
      this.resetPush();
      return;
    }
    const {stone,root,target} = this.ui;
    const start = centre(stone);
    const scale = stone.getBoundingClientRect().width / stone.offsetWidth;
    this.resetPush();
    this.starts = {};
    const home = centre(stone);
    const extra = this.page.step === 'build';
    const dest = centre(target);
    target.hidden = true;
    if (root.classList.contains('ss-press')) {
      root.classList.remove('ss-press');
      for (const m of this.ui.monkeys) m.src='assets/art/final/next/mandir/monkey-look.webp';
    }
    root.classList.add('is-leaning');
    this.animate(prefersReducedMotion() ? 120 : 470, t => {
      // The push can start anywhere on the rock. Let the sea take it the
      // rest of the way, even if she lets go well short of the ring.
      const k = extra ? this.slotWidth(this.page.placed) : Math.min(innerWidth,innerHeight)*.36;
      stone.style.transform = push((start.x-home.x)*(1-t)+(dest.x-home.x)*t,
        (start.y-home.y)*(1-t)+(dest.y-home.y)*t,scale+(k/stone.offsetWidth-scale)*t);
    }, () => {
      if (extra) this.land();
      else this.sink();
    });
  }

  sink() {
    const {stone, splash, bubbles} = this.ui;
    const plain = this.page.step === 'plain';
    sfx.play(plain ? 'bubble' : 'splash');
    const base = stone.style.transform;
    this.animate(550, t => {
      stone.style.transform = base + ' translateY('+(t*64)+'%)';
      stone.style.opacity = 1 - Math.min(1,t*1.6);
      splash.style.opacity = Math.sin(t*Math.PI);
      splash.style.height = (14+t*11)+'vmin';
    }, () => {
      stone.hidden = true;
      splash.style.opacity = 0;
      if (plain) {
        this.animate(840,t => {
          bubbles.forEach((b,i) => {
            const u = Math.max(0,Math.min(1,t*1.8-i*.35));
            b.style.opacity = Math.sin(Math.PI*u);
            b.style.transform = 'translate('+((i-1)*125-50)+'%,'+(-350*u)+'%) scale('+(1-u*.35)+')';
          });
        }, () => {
          this.page.step = 'write';
          if (predict(this.story.play,1)) {
            this.save();
            this.box.advance();
            return;
          }
          this.save();
          this.show();
          // Carry the wet face forward without moving the live pen coordinates.
          if (!prefersReducedMotion()) {
            this.wet = stone.firstElementChild.animate(
              [{transform:'translateY(-24%) scale(.4)',opacity:.4},{transform:'none',opacity:1}],
              {duration:460,easing:'ease-out'});
            this.reveal = this.ui.board.animate([{opacity:0},{opacity:1}],{duration:380,delay:180,fill:'backwards'});
          }
        });
      } else {
        // Even a long local telling must finish before the silent beat.
        const quiet = () => {
          if (!this.closed) this.animate(STILL,null,() => this.rise());
        };
        if (speech.current) speech.current.then(quiet);
        else quiet();
      }
    });
  }

  slotWidth(i) {
    const v = Math.min(innerWidth,innerHeight);
    return innerWidth > innerHeight ? Math.min(.37*innerHeight,.43*innerWidth) - i*.05*v : (.42-.04*i)*v;
  }

  rise() {
    const {stone,splash,light,root,monkeys} = this.ui;
    for (const m of monkeys) m.src='assets/art/final/family-home/mandir-vaanar-namaste.webp';
    stone.hidden = false;
    stone.classList.add('ss-lit');
    root.classList.remove('is-leaning');
    sfx.play('pop');
    const place = (rise,settle) => {
      const homeY = root.clientHeight*.77;
      const crest = Math.min(innerWidth,innerHeight)*.59;
      stone.style.transform = push(-root.clientWidth*(innerWidth>innerHeight ? .21 : .14)*settle,
        root.clientHeight*(.49+.14*settle)-homeY+rise*crest,
        (crest+(this.slotWidth(0)-crest)*settle)/stone.offsetWidth);
    };
    const calm = prefersReducedMotion();
    this.animate(760,t => {
      light.style.opacity = Math.min(1,t*3);
      stone.style.opacity = Math.min(1,t*3);
      place(calm ? 0 : .25*(1-t)-Math.sin(Math.PI*t)*.16,0);
      splash.style.opacity = Math.sin(t*Math.PI);
    },() => {
      splash.style.opacity = 0;
      if (!this.story.play.quiet) void tell('stone_floats');
      this.animate(1160,t => {
        const travel = Math.max(0,(t-.5)*2);
        const u = travel*travel*(3-2*travel);
        light.style.opacity = 1-u;
        place(calm ? 0 : Math.sin(t*Math.PI*2)*.018,calm ? 0 : u);
      },() => this.land());
    });
  }

  cross() {
    const {travellers,line,again,root,monkeys} = this.ui;
    const hops = [0,1,2].map(i => line.children[2-i]);
    const calm=prefersReducedMotion();
    again.hidden=true;
    // A hop apart, so both friends use every stone without landing on
    // each other. Recompute the tops on rotation, always behind the fronts.
    const paint = t => {
      const wide=root.clientWidth>root.clientHeight;
      // Land on the near corner. From the centre the next stone would
      // hide a face, especially on the narrower portrait crossing.
      const tops=hops.map((rock,i) => [(rock.offsetLeft-(i===2 ? .1 : .29)*rock.offsetWidth)/root.clientWidth,
        (rock.offsetTop-rock.offsetHeight*.38)/root.clientHeight,18-i*3]);
      travellers.forEach((traveller,j)=>{
        const progress=t*5.4-j;
        // The friend on the right first bounds along the beach to join
        // the line. A diagonal jump would put his face behind the bridge.
        const joining=progress<0;
        monkeys[j].hidden=true;
        traveller.hidden=false;
        const i=Math.max(0,Math.min(3,Math.floor(progress)));
        const f=joining ? 1+progress : Math.min(1,(progress-i)*1.35);
        const landed=i===3 && f===1;
        const seats=[
          wide ? [.12,.87,21] : [.095,.87,18], ...tops,
          [(wide ? .59 : .62)+(j ? -.051 : .051)*Math.min(1,root.clientHeight/root.clientWidth),.273,10],
        ];
        const from=joining ? [.88,.87,21] : seats[i], to=joining ? seats[0] : seats[i+1];
        const lerp=n=>from[n]+f*(to[n]-from[n]);
        const pose=landed ? 'next/mandir/monkey-wave' : 'family-home/mandir-vaanar-'+(f===1 ? 'sit' : 'leap');
        const src='assets/art/final/'+pose+'.webp';
        if (traveller.getAttribute('src')!==src) traveller.src=src;
        const wave=landed && !calm ? Math.sin(Math.min(1,(progress-3.75)/.65)*Math.PI*2)*6 : 0;
        traveller.style.transform='translate(-50%,-100%)'+(joining || (landed && !j) ? ' scaleX(-1)' : '')+
          ' rotate('+wave+'deg)';
        const across=joining || i===3 ? f : f*f;
        traveller.style.left=(from[0]+across*(to[0]-from[0]))*100+'%';
        traveller.style.top=(lerp(1)*100-Math.sin(f*Math.PI)*(joining ? 2 : i===3 ? 5 : 10))+'%';
        traveller.style.width=lerp(2)+'vmin';
      });
    };
    const finish = () => { paint(1); again.hidden=false; };
    if (calm) finish();
    else this.animate(2760,paint,finish);
  }

  land() {
    putStone(this.story,today());
    const s = this.story.now;
    if (s.step === 'end') this.box.completed();
    if (s.step==='build' && this.story.told>=2) {
      const slot=this.story.told>=4 && this.story.told%2===0 ? 2 : 1;
      if (s.placed===slot) s.extra={word:slot===2 ? 'SITA' : 'RAM',step:'write',slot,draft:null,aided:false,together:false};
    }
    if ((s.placed===1 && predict(this.story.play,3)) || countGap(this.story.play,s.placed)) {
      this.save();
      this.box.advance();
      return;
    }
    this.save();
    this.show(s.placed === 3 ? 'stone_across' : s.placed === 1 ? 'stone_more' : null);
  }

  close() {
    this.closed = true;
    window.removeEventListener('resize',this.reset);
    document.removeEventListener('visibilitychange',this.reset);
    cancelAnimationFrame(this.frame);
    this.card?.destroy();
    this.hand.destroy();

  }
}
