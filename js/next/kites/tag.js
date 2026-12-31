// One unruled tag. The shared number reader sees ink only, never the day's
// count. Keep this drawing even if she goes straight back to the sky.
import { Paper, printMarks } from '../shop/paper.js';
import { cleanMarks } from '../shop/save.js';
import { onPress } from '../shop/press.js';
import { readNumber } from '../own-hand.js';
import { rememberHand } from '../hand-samples.js';
import { PEN_PAUSE } from '../timing.js';
import { hint, newStep } from '../voice.js';

const element = (tag,styles={}) => {
  const el = document.createElement(tag);
  Object.assign(el.style,{position:'absolute',touchAction:'none',...styles});
  return el;
};
const square = (n,x,y,size) => Object.assign(n.style,{left:x-size/2+'px',top:y-size/2+'px',width:size+'px',height:size+'px'});

export function stamp(art,tag) {
  if (!tag?.marks?.length) return art.tag;
  const card = document.createElement('canvas'), ink = document.createElement('canvas');
  card.width = 223; card.height = 342;
  const g = card.getContext('2d');
  if (art.tag) g.drawImage(art.tag,0,0);
  printMarks(ink,tag.marks,{width:179,height:179});
  g.drawImage(ink,22,146,179,179);
  return card;
}

const strokes = marks => marks.map(line => line.p.map(([x,y]) => ({x:x*.29,y:y*.29})));
export function decode(marks,big=false) {
  return readNumber(strokes(marks),{max:big ? 99 : 20});
}

export class DayTag {
  constructor(room,day) {
    this.room = room; this.day = day;
    this.target = day.cut;
    this.panel = element('div',{inset:'0',background:'rgba(63,44,27,.17)'});
    this.panel.className = 'roof-tag';
    this.card = room.art.tag.cloneNode();
    this.card.style.cssText = 'position:absolute;pointer-events:none;filter:drop-shadow(2px 6px 7px #462c2236)';
    this.canvas = element('canvas');
    this.canvas.setAttribute('aria-label','Write a number or make tally marks');
    this.panel.append(this.card,this.canvas);
    this.buttons = element('div',{inset:'0',pointerEvents:'none'});
    this.panel.append(this.buttons);
    this.undo = this.button('Undo','↶',()=>this.paper.undo(),this.panel);
    const kite = document.createElement('canvas');
    kite.width = kite.height = 144;
    const image = room.image(room.s.active);
    if (image) kite.getContext('2d').drawImage(image,5,0,134,144);
    kite.style.cssText = 'width:100%;height:100%;object-fit:contain;pointer-events:none';
    this.back = this.button('Back to my kite',kite,()=>this.finish(),this.panel);
    this.back.style.background = '#fff8e5';
    room.root.insertBefore(this.panel,room.home);
    this.arrange();
    this.beginDraft();
    this.paper = new Paper(this.canvas,{marks:cleanMarks(day.draft,6000),width:38,color:'#254c91',
      onChange:marks=>this.changed(marks)});
    this.canvas.addEventListener('pointerdown',()=>this.stopReading(),true);
    if (day.draft?.length) {
      if (day.tag && JSON.stringify(day.tag.marks)===JSON.stringify(day.draft)) this.show({status:'clear',value:day.tag.n});
      else this.changed(day.draft);
    }
    newStep(); hint('gu_kite_many',{was:'roof_how_many',then:'roof_how_many'});
  }
  beginDraft() {
    const day = this.day;
    if (day.tag && day.tag.target !== this.target && day.tag.target === day.draftFor) day.draft = [];
    // draftFor survives undoing the last stroke, leaving and restoring a backup.
    this.firstTry = !day.draft?.length && day.tag?.target !== this.target && day.draftFor !== this.target;
  }
  button(label,content,action,host=this.buttons) {
    const b = element('button',{pointerEvents:'auto',borderRadius:'50%',border:'3px solid #7c4426',
      padding:'5px',background:'#fff7d9',color:'#5a351f',font:'bold 42px/1 system-ui',boxShadow:'0 4px 0 #6b352570'});
    b.type='button'; b.setAttribute('aria-label',label); b.append(content);
    onPress(b,()=>{if (b.isConnected && !this.paper.live) action();});
    host.append(b);
    return b;
  }
  arrange() {
    const {W,H,U,tall} = this.room.L;
    const h = Math.min(.624*H,.68*W);
    const x = W*.5,y = H*(tall ? .236 : .145);
    const w = h*.652;
    this.box = {x,y,w,h};
    Object.assign(this.card.style,{width:w+'px',height:h+'px',left:x-w/2+'px',top:y+'px'});
    square(this.canvas,x,y+.689*h,.524*h);
    square(this.undo,x-w*.83,y+h*.8,Math.max(88,.098*U));
    square(this.back,x+w*.83,y+h*.8,Math.max(88,.111*U));
    if (this.result) this.show(this.result);
  }
  stopReading() {
    clearTimeout(this.timer);
    this.candidate = null;
    this.result = null;
    this.buttons.replaceChildren();
  }
  changed(marks) {
    this.stopReading();
    if (marks.length <= (this.day.draft?.length || 0)) this.firstTry = false;
    this.day.draftFor = this.target;
    this.day.draft = cleanMarks(marks,6000);
    this.room.save();
    if (!marks.length) return;
    this.timer = setTimeout(()=>{
      if (this.paper.live || !this.panel.isConnected || document.hidden) return;
      const result = decode(this.day.draft,this.target>20);
      if (this.firstTry && result.status==='clear' && result.source==='numeral' && result.value===this.target) {
        this.candidate = result;
      }
      this.firstTry = false;
      this.show(result);
      if (result.status==='clear') this.record(result.value,result);
    },PEN_PAUSE);
  }
  finish() {
    // Wait for the child's own return to flight. Another pen-down, Undo,
    // a choice, leaving the room or restoring a draft can't confirm a sample.
    if (this.candidate && this.day.cut===this.target) {
      void rememberHand(strokes(this.day.draft),this.candidate,{expected:this.target});
    }
    this.room.closeTag();
  }
  show(result) {
    this.result = result;
    this.buttons.replaceChildren();
    const {x,y,w,h} = this.box;
    if (result.status === 'choice') {
      result.choices.forEach((n,i)=>{
        const b = this.button(String(n),String(n),()=>{
          this.record(n,result);
          this.show({...result,status:'clear',value:n});
        });
        square(b,x+(i ? 1 : -1)*Math.max(48,.177*w),y+h*1.106,Math.max(88,h*.16));
      });
    } else if (result.status === 'clear') {
      // The number she actually wrote. A different count stays visible.
      const output = element('span',{top:y+h*.43+'px',left:x+w*.677+'px',color:'#fff1b9',
        font:'bold '+h*.135+'px/1 system-ui',textShadow:'0 2px 4px #492616',webkitTextStroke:'2px #713c20'});
      output.textContent = String(result.value);
      this.buttons.append(output);
    } else {
      // Another way to write, off the tag. No example of today's answer.
      const marks = element('span',{top:y+h*.51+'px',left:x-w*.87+'px',
        font:'bold '+h*.084+'px/1 system-ui',color:'#fff8e3',textShadow:'1px 2px 3px #4d311c'});
      marks.textContent='Ⅰ Ⅱ …';
      this.buttons.append(marks);
    }
    this.room.dirty = true;
  }
  record(n,result) {
    const tag = {n,marks:cleanMarks(this.day.draft,6000),target:this.target,correct:n===this.target,source:result.source,
      choice:result.status==='choice',backwards:!!result.backwards};
    if (this.day.tag && this.day.tag.target !== this.target) {
      (this.day.earlier ||= []).push(this.day.tag);
    }
    this.day.tag = tag;
    this.room.save();
  }
  stop() {
    this.stopReading();
    this.paper.destroy();
    this.panel.remove();
  }
}
