import { Paper } from '../shop/paper.js';
import { GUESTS, shopArt } from '../shop/plan.js';
import { readNumber } from '../own-hand.js';
import * as voice from '../voice.js';
import { idleClock, PEN_PAUSE, FIRST_LOOK, FIRST_NUDGE } from '../timing.js';
import { acceptOrder, logicalInk, isMark, cardsFor } from './order.js';
import { talk } from './talk.js';
import { node, place, button, image, move, painted } from './stage.js';
import { finger } from './tools.js';
import { GLYPHS } from '../../data/letters.js';
import { targetStrokes } from '../../engine/scorer.js';

function dots(page,n,firstOnly) {
  const guide=node(page,'left:18%;top:12%;width:64%;height:80%;pointer-events:none','canvas');
  guide.width=640;
  guide.height=400;
  const ctx=guide.getContext('2d'), text=String(n);
  ctx.fillStyle='#ac7c57';
  for(let digit=0;digit<text.length;digit++) {
    for(const line of targetStrokes(GLYPHS[text[digit]],7)) {
      for(const p of line) {
        ctx.beginPath();
        ctx.arc(320+(digit-(text.length-1)/2)*268+(p.x-50)*3.8,p.y*4,firstOnly?16:6,0,Math.PI*2);
        ctx.fill();
        if(firstOnly) return;
      }
    }
  }
}

const tile = 'background:linear-gradient(#fffcee,#ffe2ab);border:3px solid #884429;border-radius:23%;box-shadow:inset 0 -5px #f3c276,0 4px #8d4529,0 7px 7px #71341048;color:#572450;font-weight:800;line-height:1';
const warm = 'drop-shadow(0 0 4px white) drop-shadow(0 0 10px #ffe984)';

export class Slip {
  constructor(root, stage, { good, max, draft, line, save, send, guide, hint, scene }) {
    Object.assign(this,{ stage, good, max, draft, line, save, send, hint, scene });
    const sheet = this.sheet = node(root, 'border-radius:6%;background:#935021;box-shadow:0 6px 0 #6e3d20,0 10px 10px #81391266');
    sheet.style.background='none';
    image(sheet, painted('slip'), 'object-fit:fill;top:-12%;height:112%');
    const page = node(sheet, 'left:5%;width:90%;top:9%;height:84%');
    this.item=image(page, shopArt(good), 'top:4%;left:3%;width:13%;height:20%;opacity:.9');
    const cue = this.cue = node(page,'pointer-events:none;top:2%;left:18%;height:22%;width:12%;color:#b58560;font-weight:800;line-height:1.15');
    cue.textContent = '?';
    // The example stays beside the paper as she adds her own marks.
    this.example = node(root,'pointer-events:none;transform:rotate(3deg);border-radius:9%;background:linear-gradient(135deg,#356458,#14473f);border:6px solid #a85421;box-shadow:0 0 0 3px #703313,inset 0 0 0 3px #ffc875,inset 0 5px 10px #152817,0 7px 7px #71341066');
    this.example.hidden=true;
    if(guide) dots(page,guide.n,guide.startOnly);
    const canvas = this.canvas = node(page,'inset:0;width:100%;height:100%;touch-action:none','canvas');
    canvas.setAttribute('aria-label','Write a number or make marks');
    const wax = this.wax = node(sheet,'top:3%;right:-4%;width:19%;height:54%;pointer-events:none;filter:drop-shadow(4px 6px 2px #6a3b2159);transform:rotate(35deg)');
    // The middle of the crayon is a real place to begin a stroke.
    Object.assign(wax.style,{width:'28%',right:'5%',top:'10%',transform:'none'});
    image(wax,painted('crayon'));
    const erase = this.erase = button(root,'Rub it out', () => this.clear(), 'filter:drop-shadow(0 4px 1px #66331155)');
    image(erase,painted('eraser'));
    this.selection = button(root,'Choose a different number',() => this.pickAll(), 'display:flex;justify-content:center;align-items:center;background:#fff6d9;border:3px solid #9e643e;box-shadow:0 4px 3px #7134104d;border-radius:15px;color:#7b336f;font-weight:800');
    this.cards = node(root, 'display:grid;justify-content:center;align-content:center;gap:8px;pointer-events:none;z-index:3');
    this.tip = node(stage.dada,'left:9%;top:61%;width:29%;height:22%;pointer-events:none;filter:drop-shadow(0 4px 1px #773a254d)');
    this.tip.style.top='34%';
    this.tip.innerHTML = finger;
    this.paper = new Paper(canvas,{ marks:draft.ink, color:'#793477', width:24, onChange: marks => this.change(marks) });
    const start = this.paper.pen.onStrokeStart;
    this.paper.pen.onStrokeStart = (point, event) => {
      start(point,event);
      if (this.resting) {
        this.resting=false;
        stage.pose.src=GUESTS.dada.art('looking');
      }
      if (!draft.ink.length) { draft.started=Date.now(); draft.waited=this.idle; }
      voice.handDown();
      this.example.getAnimations({subtree:true}).forEach(a=>a.finish());
      this.wax.getAnimations().forEach(a => a.cancel());
      this.wax.hidden = this.cue.hidden = true;
      this.tip.hidden = this.selection.hidden = this.cards.hidden = true;
      this.canvas.style.opacity = 1;
      this.canvas.style.transform = 'none';
      stage.dada.disabled = true;
    };
    stage.send = () => draft.ink.length ? this.commit() : this.demonstrate();
    this.ask=[];
    if (hint) for (const {bubble} of stage.guests) {
      const ask=button(bubble,'Show how to make marks',()=>this.demonstrate(),'inset:0;pointer-events:auto');
      this.ask.push(ask);
    }
    this.idle = 0;
    this.render();
    voice.newStep();
    const clock = idleClock();
    const tick = () => {
      this.idle += clock(!!this.paper.live);
      if (!draft.read && draft.ink.length && this.idle >= PEN_PAUSE) {
        draft.read = readNumber(logicalInk(draft.ink), { max });
        if (draft.read.status!=='clear') draft.uncertain=true;
        this.save();
        this.render(true);
      }
      // Somebody may still be saying goodbye. Dada lets them finish.
      if (!draft.ink.length && !this.prompted && this.idle > 450 && voice.free()) {
        this.prompted = true;
        if (line) this.hintLine(line);
        if(this.example.hidden) this.introduce();
      }
      if (!draft.ink.length && !this.look && this.idle > FIRST_LOOK) {
        this.look = true;
        for (const { bubble } of stage.guests) move(bubble, [{filter:'none'},{filter:warm},{filter:'none'}],950);
        this.demonstrate();
      }
      if (!this.nudge && this.idle > FIRST_NUDGE) {
        this.nudge = true;
        if (draft.read?.status === 'clear') this.hintLine('order_send');
        else if (!draft.ink.length && line) this.hintLine(line);
      }
      if (!draft.ink.length && !this.resting && !this.paper.live && this.idle>45000) {
        this.resting=true;
        stage.pose.src=painted('dada-seated');
      }
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }
  hintLine(line) { return voice.hint(...talk(line,this.scene)); }
  introduce() {
    move(this.wax, [{transform:'none'},{transform:'translate(-70%,25%) rotate(-6deg)'},{transform:'none'}],1250);
  }
  // Model the correspondence with a different good. The actual question
  // stays on the slip. Neither the sample nor a hint enters the ink.
  demonstrate() {
    if (this.done || this.paper.live || this.draft.ink.length || this.demonstrated) return;
    this.demonstrated=true;
    if (!this.hint || this.draft.guide) {this.introduce();return;}
    this.wax.getAnimations().forEach(a=>a.cancel());
    const count=this.hint();
    this.example.replaceChildren();
    this.example.hidden=false;
    for (let i=0;i<count;i++) {
      const x=50+(i-(count-1)/2)*39;
      const fruit=image(this.example,shopArt(this.good==='apple'?'mango':'apple'),`left:${x-18}%;top:8%;width:36%;height:39%`);
      const mark=node(this.example,`left:${x-2.5}%;top:52%;height:38%;width:5%;border-radius:14px;background:#fffbe3;transform-origin:top`);
      move(fruit,[{transform:'scale(.4)'},{transform:'scale(1)'}],250,600*i);
      move(mark,[{transform:'scaleY(0)'},{transform:'scaleY(1)'}],420,230+600*i);
    }
    this.introduce();
  }
  change(marks) {
    this.idle = 0;
    const p = marks.at(-1);
    if (p && !isMark(p)) marks.pop();
    if (marks.length !== this.draft.ink.length) {
      if (marks.length) this.demonstrated=false;
      this.draft.ink = marks.slice();
      this.draft.read = null;
      this.save();
    }
    this.paper.paint();
    this.render();
  }
  clear() {
    if (this.paper.live) return;
    this.draft.erased = true;
    this.paper.marks = [];
    this.change([]);
  }
  arrange({ W,H,C,left,tall,depth,trayY }) {
    const area = tall ? trayY-C : depth;
    const w = tall ? Math.min(W*.74, (area-W*(this.max===20 ? .015 : .05)-10)/.647) : Math.min(W*.458,area*1.6);
    const h = w*.647;
    const y = tall ? trayY-h-10-(this.max===20?W*.16:0) : H-h-16;
    const x = (W-w)/2;
    place(this.sheet, x,y,w,h);
    const coins=this.stage.coins.el;
    const slate=Math.min(coins.offsetWidth*.8,h*.69);
    place(this.example,coins.offsetLeft+(coins.offsetWidth-slate)/2,
      Math.min(H-slate*.8-18,coins.offsetTop),slate,slate*.8);
    const e = Math.min(w*.165,W*.115);
    place(this.erase, left ? x-e*.89 : x+w-e*.11, tall ? y+e*.4 : y+e*.55,e,e);
    const bar = Math.max(90,w*.123);
    const edge=Math.min(x+w*.92,this.stage.dada.offsetLeft-6);
    place(this.selection,x+w*.08,y-bar+5,edge-x-w*.08,bar);
    this.selection.style.fontSize = bar*.72+'px';
    this.cue.style.fontSize = bar*.91+'px';
    this.frameSize = {W,H,y,tall,trayY};
    if (this.done) this.paper.paint();
    else this.arrangeCards();
  }
  arrangeCards() {
    if (!this.frameSize || this.cards.hidden) return;
    const { W,H,y,tall,trayY } = this.frameSize;
    const n = this.cards.childElementCount;
    const cols = n<6 ? n : n===11 ? 6 : W>=1092 ? 11 : 7;
    const rows = Math.ceil(n/cols);
    const below=tall && this.max===10 && this.stage.goods.el.style.visibility==='hidden' && H-trayY>=184;
    const u = below?88:Math.max(88,Math.min(100, (W-36)/cols-8, (y*.44)/rows-8));
    this.cards.style.gridTemplate = `repeat(${rows},${u}px)/repeat(${cols},${u}px)`;
    this.cards.style.fontSize = u*.56+'px';
    const top = below?H-(u+8)*rows-10:y-(u+8)*rows-14;
    this.stage.clearSpace(top,below?0:(u+8)*cols);
    this.example.style.visibility=below?'hidden':'';
    place(this.cards,0,top,W,(u+8)*rows);
  }
  render(fresh = false) {
    const { ink, read } = this.draft;
    const sure = read?.status === 'clear';
    const { pose, dada } = this.stage;
    this.item.hidden = !!ink.length;
    this.wax.hidden = this.cue.hidden = !!ink.length;
    this.erase.hidden = !ink.length;
    this.selection.hidden = this.tip.hidden = !sure;
    dada.disabled = !sure && (!this.hint || ink.length>0);
    dada.setAttribute('aria-label', sure ? 'Give the order to Dada' : 'Show how to make marks');
    for(const ask of this.ask) ask.hidden=!!ink.length;
    this.cards.hidden = true;
    this.stage.clearSpace();
    this.example.style.visibility='';
    this.canvas.style.opacity = (read && !sure) || read?.source==='card' ? .41 : 1;
    this.canvas.style.transform = read?.backwards ? 'scaleX(-1)' : 'none';
    pose.src = sure ? painted('dada-accept') : GUESTS.dada.art('looking');
    pose.style.filter = sure ? warm : '';
    if (!read) return;
    if (sure) {
      this.preview(read.value);
      if (fresh) {
        if (read.value===0) voice.answer(...talk('digit_0',this.scene));
        else voice.count(read.value, {speaker:'grandpa'});
        move(this.tip, [{transform:'translateY(12%)'},{transform:'translateY(-10%)'},{transform:'none'}],660);
        if (read.backwards) move(this.canvas,[{ transform:'scaleX(1)' }, { transform:'scaleX(-1)' }],700);
      }
    } else {
      this.showCards(read);
      if (fresh) this.hintLine('order_again');
    }
  }
  pickAll() {
    if (this.paper.live) return;
    this.draft.uncertain=true;
    this.draft.read = { status:'unsure' };
    this.save();
    this.render();
  }
  showCards(read) {
    this.cards.replaceChildren();
    this.cards.hidden = false;
    for (const n of cardsFor(read,this.max)) {
      const card = button(this.cards,String(n),() => {
        if (this.done || this.paper.live) return;
        this.draft.picked=true;
        this.draft.read = {status:'clear', source:'card', value:n, backwards:false};
        this.save();
        this.render(true);
      },tile+';pointer-events:auto;position:relative');
      // A player who cannot read a digit can match a quantity. Keep
      // the same groups of five on both the small and large cards.
      const twoRows = this.max===10 && n>0;
      const numeral=node(card,'top:3%;left:0;width:100%;height:51%;display:grid;place-items:center;font-size:.76em;pointer-events:none','span');
      numeral.textContent=n;
      const dots=node(card,'left:6%;width:88%;top:54%;height:36%;display:grid;align-items:center;justify-items:center;pointer-events:none;grid-template:repeat('+(twoRows?2:4)+',1fr)/repeat(5,1fr)');
      for (let i=0;i<n;i++) {
        node(dots,'position:static;border-radius:50%;width:'+(twoRows?11:6)+'px;aspect-ratio:1;background:'+(i<10?'#6c3477':'#08684e'));
      }
    }
    if (read.status === 'choice') {
      const more = button(this.cards,'All the numbers',() => this.pickAll(),tile+';pointer-events:auto;position:relative');
      more.textContent = '…';
    }
    this.arrangeCards();
  }
  preview(n) {
    const b = this.selection;
    b.replaceChildren();
    node(b,'position:static;margin:0 3%','span').textContent = n;
    if (!n) return;
    const row = node(b,'position:relative;width:76%;height:92%;display:flex;align-items:center;justify-content:center');
    for (let i=0; i<n; i++) {
      image(row, shopArt(this.good), `position:static;opacity:.62;width:${Math.min(16,98/n)}%;height:88%`);
    }
  }
  commit(card) {
    if (this.done || this.paper.live) return;
    const order = acceptOrder(this.draft,this.max,card);
    if (!order) return;
    this.done = true;
    this.send({...order,started:this.draft.started,waited:this.draft.waited});
  }
  destroy() {
    cancelAnimationFrame(this.frame);
    this.done = true;
    this.paper.destroy();
    this.paper.paint();
    this.stage.send = null;
    this.stage.clearSpace();
    this.stage.dada.disabled = true;
    for (const el of [this.tip,this.cards,this.erase,this.selection,this.wax,this.example,...this.ask]) el.remove();
    this.canvas.style.pointerEvents = 'none';
    this.canvas.style.transform = 'none';
  }
}
