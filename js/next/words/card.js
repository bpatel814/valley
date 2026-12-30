// One pointer for the whole card, including a margin for oversized writing.
// Read only on a rested hand. Multiple boxes can be in flight at once.
import { PenInput } from '../../engine/pen.js';
import { bounds, pathLength, samplePath } from '../../engine/geom.js';
import { GLYPHS } from '../../data/letters.js';
import settings from '../../state/settings.js';
import bus from '../../world/bus.js';
import sfx, { scratch, stopScratch } from '../../audio/sfx.js';
import { handDown } from '../voice.js';
import { idleClock, NOTICE, PEN_PAUSE, QUIET, FIRST_NUDGE, SHAPE_AFTER } from '../timing.js';
import { readLetter, almost } from '../own-hand.js';
import { marksFrom, letterColor, paintInk, paintPlain } from '../ink-paint.js';
import { blankCell, crossedKnot, guideParts, onlyStems, pendingPart, restoreCard, slotsFor, starKnot, tangledInk, written } from './hand.js';

const cream = '#fff6d2';
const beat = 680;
const slideTime = 700;
const lookAtInk = 1000;
export const LOOK_MS = 3000;
const reduced = () => document.documentElement.classList.contains('reduced-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const clip = x => Math.max(1,Math.min(99,x));
const point = (p, i, stone) => ({ x:stone ? clip(p.x-100*i) : p.x-100*i, y:stone ? clip(p.y) : p.y, p:p.p });
export function settledPaths(paths) {
  if (!paths.length) return paths;
  const b=bounds(paths.flat());
  if (b.x>=4 && b.x+b.w<=96 && b.y>=4 && b.y+b.h<=96) return paths;
  // Fit all strokes together so the crossbar and both legs keep their
  // relationship. The actual saved draft retains every original point.
  const k=Math.min(1,86/Math.max(1,b.w,b.h));
  const dx=Math.max(7,Math.min(93-k*b.w,50+k*(b.x-50)));
  const dy=Math.max(7,Math.min(93-k*b.h,50+k*(b.y-50)));
  return paths.map(line=>line.map(p=>({...p,x:dx+(p.x-b.x)*k,y:dy+(p.y-b.y)*k})));
}
export function writingCell(cells,x,stone=false,left=x) {
  const hit=Math.min(cells.length-1,Math.max(0,Math.floor(x/100)));
  if (stone) return cells[hit].char ? -1 : hit;
  const next=cells.findIndex(c=>!c.char);
  if (next<0 || cells[hit].char) return next;
  // An opening curve or a wide crossbar can begin inside the next
  // blank square. Once she has ink down, keep fast writing across
  // several unfinished letters possible without a recognition pause.
  if (hit===next+1 && !cells[next].paths.length && x<(next+1.5)*100 && left<(next+.8)*100) return next;
  return hit;
}
const square = (g, i) => {
  g.beginPath();
  g.roundRect(i * 100 + 3, 3, 94, 94, 9);
};
function strokePath(g, path, frame, color, width) {
  const pts = samplePath(path).map(p => ({ x:frame.x + frame.w*p.x/100, y:frame.y + frame.h*p.y/100 }));
  paintPlain(g, pts, {color,width});
}

// host is positioned by the caller. The stone supplies its own paper, help and story.
// No storage here. Only a complete card yields a sheet for drawMarks().
export class WordCard {
  constructor(host, options) {
    this.o = options;
    this.word = options.word;
    this.n = this.word.length;
    this.stone = !!options.stone;
    this.swap = !this.stone && !!options.swap;
    // A finished word can stay on display without becoming the next answer.
    this.kept = options.free && this.swap && options.kept;
    this.card = restoreCard(this.word, options.resume, this.swap, options.free);
    this.cells = this.card.cells;
    this.slides = new Map();
    this.host = host;
    const el = this.canvas = document.createElement('canvas');
    el.className = 'hw-writing';
    el.setAttribute('aria-label', 'Write one letter in each box');
    Object.assign(el.style, { position:'absolute', left:'50%', top:'50%', transform:'translate(-50%, -50%)' });
    // The visible row is the coordinate system. Its transparent top
    // layer also receives strokes which begin just outside that row.
    if (!this.stone) {
      this.surface=document.createElement('div');
      Object.assign(this.surface.style,{position:'absolute',left:'50%',top:'50%',transform:'translate(-50%,-50%)'});
      this.extra=document.createElement('canvas');
      this.extra.className='hw-margin';
      this.extra.setAttribute('aria-hidden','true');
      Object.assign(this.extra.style,{position:'absolute',left:'50%',top:'50%',transform:'translate(-50%,-50%)'});
      this.ink=this.extra.getContext('2d');
      this.surface.append(el,this.extra);
      host.append(this.surface);
    } else host.append(el);
    this.g = el.getContext('2d');
    this.resize();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.pen = new PenInput(this.surface || el, {
      allowFinger:!settings.get().penOnly, restingTouch:true, whenPaperMoves:'split',
      laidOut:() => [100*this.n, 100],
      onStrokeStart:(p,e) => this.start(p,e),
      onStrokeMove:p => this.move(p),
      onStrokeEnd:(_,info) => this.lift(info)
    });
    if (this.surface) this.marginControls(host.closest('.hw-paper'));
    this.later = idleClock();
    this.elapsed = 0;
    this.turns = new Map();
    this.pieces = {};
    this.queue = new Set();
    this.cells.forEach((c,i) => { if (!c.char && c.paths.length) this.queue.add(i); });
    this.frame = requestAnimationFrame(() => this.tick());
  }

  marginControls(paper) {
    if (!paper) return;
    this.controls = new AbortController();
    const opts = { capture:true,signal:this.controls.signal };
    let down, moves;
    paper.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button!==0 || !e.target.closest?.('.hw-pencil,.hw-eraser,.hw-model')) return;
      const r=this.extra.getBoundingClientRect();
      if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) return;
      down=e;
      moves=[];
    },opts);
    paper.addEventListener('pointermove', e => {
      if (down?.pointerId!==e.pointerId) return;
      if (moves.length<64) moves.push(e);
      else moves[63]=e;
      if (Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)<9) return;
      const start=down;
      down=null;
      // On a mouse the last move may already be over the canvas. Let
      // that event reach its regular listener just once.
      if (this.surface.contains(e.target)) moves.pop();
      this.pen.beginDrag(start,moves);
    },opts);
    const clear=e=>{ if (down?.pointerId===e.pointerId) down=null; };
    paper.addEventListener('pointercancel',clear,opts);
    paper.addEventListener('pointerup',clear,opts);
  }

  resize() {
    const a = Math.min(this.host.clientWidth / this.n, this.host.clientHeight);
    if (!(a > 0)) return;
    const b = Math.round(a * Math.min(2, devicePixelRatio || 1));
    this.canvas.width = b * this.n;
    this.canvas.height = b;
    this.canvas.style.width = a*this.n + 'px';
    this.canvas.style.height = a + 'px';
    this.g.setTransform(b/100,0,0,b/100,0,0);
    if (this.extra) {
      this.surface.style.width=this.canvas.style.width;
      this.surface.style.height=this.canvas.style.height;
      this.extra.width=b*(this.n+1);
      this.extra.height=b*2;
      this.extra.style.width=a*(this.n+1)+'px';
      this.extra.style.height=a*2+'px';
      this.ink.setTransform(b/100,0,0,b/100,b/2,b/2);
    }
    this.paint();
  }

  get busy() { return !!this.live; }
  get active() { return this.cells.findIndex(c => !c.char); }
  state() { return JSON.parse(JSON.stringify(this.card)); }
  changed() { this.paint(); this.o.onChange?.(this.state()); }

  start(p,e) {
    if (this.done) return;
    const i=writingCell(this.cells,p.x,this.stone);
    if (i<0) return;
    this.pendingP = null;
    this.slides.delete(i);
    this.kept = null;
    this.elapsed = 0;
    if (this.piece && this.piece.i !== i) this.queue.add(this.piece.i);
    if (this.flash && this.flash.i !== i) this.queue.add(this.flash.i);
    const demo = this.demo;
    this.demo = this.piece = this.flash = null;
    this.dismiss();
    this.live = { i, pts:[point(p,i,this.stone)], demo };
    handDown();
    bus.emit('stroke:start', {x:p.x,y:p.y,v:0,pointerType:e?.pointerType});
    this.o.onDown?.(i);
    this.paint();
  }

  move(p) {
    if (!this.live) return;
    const {i,pts} = this.live, last = pts.at(-1), q = point(p,i,this.stone);
    if (Math.hypot(q.x-last.x, q.y-last.y) < .6 || pts.length >= 1500) return;
    pts.push(q);
    scratch(p.v || .2);
    this.drawLine(i,pts,this.cells[i].paths.length,pts.length-1,this.ink || this.g);
  }

  lift(info) {
    if (!this.live) return;
    let { i,pts,demo } = this.live;
    const b = bounds(pts);
    // Wait for the whole stroke to tell a big opening curve from a
    // deliberate start in a different blank square.
    const target=writingCell(this.cells,pts[0].x+100*i,this.stone,b.x+100*i);
    if (target>=0 && target!==i) {
      for (const p of pts) p.x+=100*(i-target);
      i=target;
    }
    this.live = null;
    stopScratch();
    bus.emit('stroke:end', { cancelled:info.cancelled });
    this.elapsed = 0;
    this.o.onUp?.(i);
    if (!info.discarded && Math.max(b.w,b.h) >= 5) {
      const c = this.cells[i];
      this.asked = this.auto = this.dots = this.bright = null;
      // A knot over a half-letter leaves those earlier lines intact.
      // Keep it off the tag and out of the reader, even on a quick retry.
      if (!this.stone && (tangledInk([pts]) || starKnot(pts))) {
        this.slide(i,[pts]);
        if (c.paths.length) this.queue.add(i);
        return;
      }
      c.paths.push(pts);
      this.last = i;
      this.queue.add(i);
      this.changed();
    } else {
      // A tap or discarded palm should not consume a just-requested example.
      this.demo = demo;
      this.paint();
    }
  }

  tick() {
    const dt = this.later(this.busy);
    if (dt > 0) {
      this.elapsed += dt;
      if (this.slides.size) {
        for (const [i,slide] of this.slides) {
          slide.age += dt;
          if (slide.age >= slideTime) this.slides.delete(i);
        }
        this.paint();
      }
      if (this.turns.size) {
        for (const [i,age] of this.turns) {
          if (age+dt >= beat) this.turns.delete(i);
          else this.turns.set(i,age+dt);
        }
        this.paint();
      }
      if (this.demo) {
        this.demo.age += dt;
        if (this.demo.age >= this.demo.end) {
          this.demo = null;
          if (!this.stone) this.asked = null;
        }
        this.paint();
      }
      if (this.flash && this.elapsed >= this.flash.end) {
        const {i,clear} = this.flash;
        this.flash = null;
        if (clear) {
          this.clear(i);
          this.afterMiss(i);
          this.o.onMissGone?.(i);
        }
        else this.paint();
      }
      if (this.pendingP != null && this.elapsed >= SHAPE_AFTER) {
        const i = this.pendingP;
        this.pendingP = null;
        if (!this.cells[i].char && this.cells[i].paths.length) {
          this.o.onOther?.(i,'P');
          this.flash = {i,clear:true,end:this.elapsed + NOTICE};
          this.paint();
        }
      }
      if (this.piece && !this.piece.lit && this.elapsed >= PEN_PAUSE+NOTICE) {
        this.piece.lit = true;
        const i = this.piece.i;
        this.pieces[i] = (this.pieces[i] || 0)+1;
        this.o.onPiece?.(this.piece.i);
        this.paint();
      }
      if (this.piece?.lit && !this.piece.repeated && this.pieces[this.piece.i] >= 3 && this.elapsed >= SHAPE_AFTER) {
        this.piece.repeated = true;
        this.paint();
      }
      if (this.elapsed >= PEN_PAUSE && !this.choice && !this.flash && this.queue.size) {
        const i = this.queue.values().next().value;
        this.queue.delete(i);
        this.read(i);
      }
      if (!this.o.free && !this.done && !this.choice && !this.queue.size && this.active >= 0) this.waitForHand();
      if (!this.done && written(this.card)) this.finish();
    }
    if (!this.gone) this.frame = requestAnimationFrame(() => this.tick());
  }

  // A word can be unfamiliar even when she has already made a good start.
  // Count only the clear letters that got a shrug, in this particular box.
  misses(i) { return this.stone || this.o.free ? 0 : this.o.misses?.(i) || 0; }
  afterMiss(i) {
    const tries = this.misses(i);
    if (tries === 2) {
      this.bright = i;
      this.o.onQuiet?.(i);
      this.o.onPiece?.(i,'hint');
    } else if (tries === 3) {
      this.replay(i,false);
    } else if (tries >= 4) {
      this.dots = i;
      this.o.onPiece?.(i,'shown');
    }
    this.paint();
  }

  // The demonstration is a different paint layer. It never enters her ink.
  waitForHand() {
    const i = this.active, c = this.cells[i];
    if (this.misses(i) >= 4) return;
    if (this.elapsed >= QUIET && this.bright !== i) {
      this.bright = i;
      this.o.onQuiet?.(i);
      this.paint();
    }
    const when = c.paths.length || c.erased ? QUIET : (QUIET + FIRST_NUDGE) / 2;
    if (this.elapsed >= when && this.auto !== i && !this.demo && !this.piece?.lit) {
      this.replay(i,false);
    }
    if (!this.stone && this.elapsed >= FIRST_NUDGE && this.dots !== i && !this.demo) {
      this.dots = i;
      this.o.onPiece?.(i,'shown');
      this.paint();
    }
  }

  read(i) {
    const c = this.cells[i], expected = this.word[i], options = slotsFor(this.word,i,this.swap,this.o.free);
    if (c.char || !c.paths.length) return;
    const ink = c.paths;
    if (!this.stone && crossedKnot(ink)) {
      this.slide(i,ink);
      this.clear(i);
      return;
    }
    const result = readLetter(ink,this.o.free ? {} : {expected,options});
    if (result.value === 'H' && onlyStems(ink)) {
      const piece = expected === 'H' && almost(ink,'H');
      if (piece) this.piece = { i, ...piece };
      return;
    }
    if (result.status === 'clear' && options.includes(result.value)) {
      const part = pendingPart(ink,result.value);
      if (part) {
        if (!this.o.free && result.value === expected) this.piece = {i,...part};
        return;
      }
      this.accept(i,result.value,result);
      return;
    }
    // Her letter can sit on top of a stray line or an older try. Read the
    // newest strokes by themselves before giving up on the whole square.
    // A clear N in its usual three strokes is an N, never a V on a stick.
    const other = result.status === 'clear' && ink.length <= (GLYPHS[result.value]?.strokes.length || 0);
    const under = this.o.free || other ? 0 : this.under(ink,expected,options);
    if (under) {
      this.setAside(i,under);
      this.read(i);
      return;
    }
    if (result.status === 'choice' && result.choices.every(ch => options.includes(ch))) {
      this.ask(i,result.choices);
      return;
    }
    // A pause after the stem or the top bowl of a B is still her turn.
    // A clear *different word* has already won above.
    const piece = this.o.free ? null : almost(ink,expected);
    if (piece) { this.piece = { i, ...piece }; return; }
    if (options.includes('B') && result.value === 'P' && almost(ink,'B')) {
      if (this.o.free) this.pendingP = i;
      return;
    }
    // Held-out pen letters often needed a second look. Offer just the two readings,
    // never the requested letter as a third guess or a replacement for either.
    if (!this.stone && result.status === 'choice' && result.choices.some(ch => options.includes(ch))) {
      this.ask(i,result.choices);
      return;
    }
    if (!this.stone && result.status === 'unsure' && (tangledInk(ink) ||
        ink.reduce((n,p) => n+pathLength(p),0) > 550)) {
      this.slide(i,ink);
      this.clear(i);
      return;
    }
    const definite = result.status === 'clear' && !(result.value === 'I' && ink.length === 1);
    if (definite) this.o.onOther?.(i,result.value);
    if (!definite && !this.stone) this.o.onUnclear?.(i);
    this.flash = {i,clear:!this.stone && definite,end:this.elapsed + NOTICE};
    this.paint();
  }

  under(ink,expected,options) {
    const all = bounds(ink.flat()), size = Math.max(all.w,all.h);
    let stray=0;
    // Only reconsider the last few strokes even on a very full page.
    for (let k = Math.max(1,ink.length-6); k < ink.length; k++) {
      const top = ink.slice(k), b = bounds(top.flat());
      if (Math.max(b.w,b.h) < .6*size || onlyStems(top)) continue;
      const r = readLetter(top,{expected,options});
      // The same rule applies after a stray mark. A clear T remains a T.
      if (k===1 && pathLength(ink[0])<.8*size && r.status==='clear' && !options.includes(r.value) &&
          top.length === GLYPHS[r.value]?.strokes.length) break;
      if (r.status !== 'clear' || !options.includes(r.value) || pendingPart(top,r.value)) continue;
      // A leg of an earlier N can fit the new M. Prefer the complete N
      // in the corner, otherwise keep as much of her new ink as possible.
      const prior = k <= 6 ? readLetter(ink.slice(0,k)) : null;
      if (prior?.status==='clear' && prior.value!=='I' && prior.value!==r.value) return k;
      stray ||= k;
    }
    return stray;
  }
  setAside(i,count) {
    const paths = this.cells[i].paths.splice(0,count);
    this.slides.set(i,{paths,age:0,still:reduced()});
    this.changed();
  }

  ask(i,choices) {
    const el = document.createElement('div');
    this.choice = {i,el};
    if (!this.stone) el.className = 'hw-options';
    Object.assign(el.style, {position:'absolute',bottom:this.stone ? '100%' : '',left:Math.min(this.stone ? 80 : 68,Math.max(20,(i+.5)*100/this.n))+'%',
      transform:'translateX(-50%)', display:'flex', gap:'12px', zIndex:3 });
    for (const ch of choices) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = ch;
      Object.assign(b.style,{ width:'88px', height:'88px', border:'3px solid #bb833f', background:'#fffae8',
        color:'#743357', borderRadius:'20px', font:'bold 42px sans-serif' });
      b.onclick = () => {
        if (this.choice?.el !== el || this.busy) return;
        this.choice = null;
        el.remove();
        if (slotsFor(this.word,i,this.swap,this.o.free).includes(ch)) this.accept(i,ch,{picked:true});
        else {
          this.o.onOther?.(i,ch);
          this.flash = {i,clear:true,end:this.elapsed + NOTICE};
          this.paint();
        }
      };
      el.append(b);
    }
    this.host.append(el);
  }

  dismiss() {
    if (!this.choice) return;
    this.queue.add(this.choice.i);
    this.choice.el.remove();
    this.choice = null;
  }

  accept(i,char,result) {
    Object.assign(this.cells[i], {char, backwards:!!result.backwards, picked:!!result.picked, contextual:!!result.contextual});
    if (result.backwards && !this.stone && !reduced()) this.turns.set(i,0);
    this.o.onLetter?.(i,char,result);
    this.changed();
    if (!written(this.card)) sfx.play('ink_step');
  }

  // Ba may join one attempted letter after the stone has finished reading it.
  // Preserve her original paths. Ba's chalk belongs to the scene, not the sheet.
  assist(i) {
    const c = this.cells[i];
    if (!this.stone || this.gone || this.done || this.busy || this.choice || this.queue.has(i) ||
        i !== this.active || c?.char || !c?.paths.length) return false;
    if (this.flash?.i === i) this.flash = null;
    if (this.piece?.i === i) this.piece = null;
    if (this.demo?.i === i) this.demo = null;
    this.elapsed = 0;
    this.asked = this.auto = this.bright = null;
    this.accept(i,this.word[i],{picked:true});
    return true;
  }

  sheet() {
    const strokes=this.cells.flatMap((c,i)=>(this.stone?c.paths:settledPaths(c.paths)).map(pts=>({pts,letter:i})));
    return marksFrom(written(this.card) || this.word,strokes,{color:this.stone ? cream : undefined});
  }

  finish() {
    this.done = true;
    this.o.onDone?.({word:written(this.card),draft:this.state(),sheet:this.sheet()});
  }

  // Let go of the first letter while her own remaining letters stay perfectly still.
  releaseFirst(fraction) {
    if (!this.done || !this.swap || reduced()) return;
    this.release = Math.min(1,Math.max(0,fraction));
    this.paint();
  }

  slide(i,paths) {
    this.o.onScribble?.(i);
    this.slides.set(i,{paths,age:-lookAtInk,still:reduced()});
    this.paint();
  }

  clear(i,erased = false) {
    if (this.pendingP === i) this.pendingP = null;
    this.queue.delete(i);
    this.cells[i] = blankCell();
    if (erased) this.cells[i].erased = true;
    this.changed();
  }

  undo() {
    if (this.done || this.busy) return false;
    const c = this.cells[this.last];
    const i = c && !c.char && c.paths.length ? this.last : this.cells.findIndex(s => !s.char && s.paths.length);
    if (i < 0) return false;
    this.dismiss();
    this.piece = this.flash = this.demo = this.dots = this.asked = this.auto = this.bright = null;
    this.elapsed = 0;
    this.clear(i,true);
    sfx.play('ink_undo');
    return true;
  }

  replay(i = this.active,asked = true) {
    // One tap can restart an automatic example, even in its last frame.
    if (this.choice || (this.demo && (!asked || this.stone)) || (asked && this.asked === i) || !this.demonstrate(i,true)) return false;
    if (asked) this.asked = i;
    this.auto = i;
    this.o.onPiece?.(i,'shown',asked);
    return true;
  }

  demonstrate(i,keepInk = false) {
    if (this.done || this.busy || !this.cells[i] || this.cells[i].char || (!keepInk && this.cells[i].paths.length)) return false;
    const paths = this.parts(i).map(d => samplePath(d));
    // New letters draw themselves once. A requested look shows the whole
    // shape immediately on release, including on a multi-stroke letter.
    const drawn = paths.length*beat;
    const age = keepInk ? (this.stone ? 0 : drawn) : -300;
    this.demo = {i,paths,age,end:drawn + (this.stone ? 2300 : LOOK_MS)};
    this.paint();
    return true;
  }

  parts(i) { return guideParts(this.word[i],this.cells[i].paths,GLYPHS[this.word[i]].strokes); }

  drawLine(i,pts,seed,from=0,g=this.g) {
    g.save(); g.translate(i*100,0);
    paintInk(g,pts,{color:this.stone ? cream : letterColor(i),width:5.4,seed:seed+1,from});
    g.restore();
  }

  paint() {
    const g = this.g;
    g.clearRect(0,0,100*this.n,100);
    this.ink?.clearRect(-50,-50,100*(this.n+1),200);
    const next = this.kept ? -1 : this.active;
    this.cells.forEach((cell,i) => {
      const c = !i && this.kept ? this.kept : cell;
      square(g,i);
      const focus = i === next || this.flash?.i === i;
      g.strokeStyle = this.stone ? (focus ? '#fff0bd' : '#fff4ce99') : c.char ? '#c9b17d88' : focus ? '#bd6d28' : '#a28963aa';
      if ((this.bright === i && !c.char) || this.flash?.i === i) {
        g.strokeStyle = this.stone ? '#ffde77' : '#e18920';
        g.lineWidth = 3;
      } else g.lineWidth = focus ? 1.9 : 1.2;
      if (!this.stone) {
        g.fillStyle = focus ? '#fff8d7' : '#fffdf5b3';
        g.fill();
      }
      g.stroke();
      if (this.piece?.lit && this.piece.i === i) {
        const {without,frame:f} = this.piece;
        strokePath(g,GLYPHS[this.word[i]].strokes[without],{...f,x:i*100+f.x},this.stone ? '#ffce55' : this.piece.repeated ? '#c88418' : '#efb64f',this.piece.repeated ? 6 : 4.2);
      }
      if (this.demo?.i === i) {
        const {paths,age} = this.demo;
        const progress = reduced() ? paths.length : Math.max(0,age/beat);
        paths.forEach((line,j) => {
          const part = line.slice(0,Math.max(0,Math.ceil((progress-j)*line.length))).map(p => ({x:p.x+i*100,y:p.y}));
          paintPlain(g,part,{color:this.stone ? '#ffdf61' : '#c88418',width:5.2});
          if (part.length && j === Math.floor(progress)) paintPlain(g,part.slice(-1),{color:this.stone ? cream : '#884413',width:8});
        });
      } else if ((this.dots === i && i === next) || (!c.char && this.misses(i) >= 4)) {
        g.save();
        g.setLineDash([.1,7]);
        for (const path of this.parts(i)) strokePath(g,path,{x:i*100,y:0,w:100,h:100},'#bd843f',3.6);
        g.restore();
      }
      g.save();
      if (!i && this.release) {
        const scale = 1 - this.release;
        g.translate(50,50-32 * this.release);
        g.scale(scale,scale);
        g.translate(-50,-50);
      }
      // Turn the displayed letter in place. Her line, tag and saved sheet
      // keep the original direction and the reader's backwards flag.
      const paths = !this.stone && c.char ? settledPaths(c.paths) : c.paths;
      if (!this.stone && c.backwards) {
        const b = bounds(paths.flat()), x = i*100+b.x+b.w/2;
        g.translate(x,0);
        g.scale(Math.cos(Math.PI*(this.turns?.get(i) ?? beat)/beat),1);
        g.translate(-x,0);
      }
      if (this.stone && c.picked && c.char && this.o.paintTogether) this.o.paintTogether(g,i,c);
      else if (this.stone && c.paths.length && this.demo?.i === i && this.o.paintTogether) this.o.paintTogether(g,i,c,true);
      else paths.forEach((pts,k) => this.drawLine(i,pts,k,0,c.char ? g : this.ink || g));
      g.restore();
      const slide = this.slides.get(i);
      if (slide) {
        const progress = Math.max(0,slide.age/slideTime);
        g.save();
        square(g,i);
        g.clip();
        if (!slide.still) g.translate(0,100*progress*progress);
        g.globalAlpha = 1-progress;
        slide.paths.forEach((pts,k)=>this.drawLine(i,pts,k));
        g.restore();
      }
      if (this.live?.i === i) this.drawLine(i,this.live.pts,c.paths.length,0,this.ink || g);
    });
  }

  destroy() {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    if (this.busy) { stopScratch(); bus.emit('stroke:end', {cancelled:true}); }
    this.dismiss();
    this.observer.disconnect();
    this.controls?.abort();
    this.pen.destroy();
    (this.surface || this.canvas).remove();
  }
}
