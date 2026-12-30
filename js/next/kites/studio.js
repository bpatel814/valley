// White patang, the red one ready to fly, and the newest six from her wall.
// The very same ink canvas is printed onto the kite that flies and comes home.
import { Paper, printMarks } from '../shop/paper.js';
import { onPress } from '../shop/press.js';
import { crayon } from '../crayon-box.js';
import { KITE_INKS } from '../my-kite.js';
import { kiteCanvas } from '../draw/kite.js';
import { cleanMarks } from '../shop/save.js';
import { hasLine } from './save.js';
import { handWidth } from '../../engine/hands.js';
import { PenInput } from '../../engine/pen.js';

const abs = (tag, attrs={}) => {
  const el = document.createElement(tag);
  Object.assign(el.style,{position:'absolute',touchAction:'none',...attrs});
  return el;
};
const rect = (n,x,y,w,h=w) => Object.assign(n.style,{
  left:(x-w/2)+'px',top:(y-h/2)+'px',width:w+'px',height:h+'px',
});
const diamond = 'polygon(50% 0,100% 48%,50% 92%,0 48%)';
const clone = img => {
  if (!img) return document.createElement('span');
  const n = img.cloneNode(); n.draggable = false; n.alt = '';
  Object.assign(n.style,{width:'100%',height:'100%',objectFit:'contain',pointerEvents:'none'});
  return n;
};

export function kiteImage(art,paper) {
  if (!paper) return art.red;
  if (paper.lines) return kiteCanvas(paper,380);
  const ink = document.createElement('canvas'), kite = document.createElement('canvas');
  printMarks(ink,paper.marks,{width:370,height:400});
  kite.width = 370; kite.height = 400;
  const g = kite.getContext('2d');
  if (art.white) g.drawImage(art.white,0,0,370,400);
  else { g.fillStyle = '#fff'; g.fillRect(0,0,370,400); }
  g.globalCompositeOperation = 'source-atop';
  g.drawImage(ink,0,0,370,400);
  return kite;
}

export class Studio {
  constructor(room) {
    this.room = room;
    const {art,s} = room;
    const root = this.root = abs('div',{inset:'0',pointerEvents:'none'});
    root.className = 'roof-paper';
    room.root.insertBefore(root,room.home);
    const btn = (label,child,act) => {
      const node = abs('button',{pointerEvents:'auto',border:'0',padding:'0',background:'transparent',boxShadow:'none'});
      node.type='button'; node.setAttribute('aria-label',label);
      node.append(child); root.append(node);
      onPress(node, e => {
        if (this.paper?.live || this.room.grip || !node.isConnected) return;
        if (e.pointerType === 'touch' && Math.max(e.width,e.height) >= handWidth()) return;
        act();
      });
      return node;
    };
    this.blank = clone(art.white);
    Object.assign(this.blank.style,{position:'absolute',filter:'drop-shadow(0 5px 6px #69412b40)'});
    this.ink = abs('canvas',{pointerEvents:'auto',clipPath:diamond});
    this.ink.setAttribute('aria-label','Draw on your kite');
    root.append(this.blank,this.ink);
    // The red kite never moves out from under her hand. Keep the paper
    // on the wall before flying any other kite.
    this.red = btn('Fly the red kite',clone(art.red),()=>{
      room.choose('red');
    });
    this.red.style.transform = 'rotate(13deg)';
    this.spool = btn('Fly my kite',clone(art.spool),()=>room.choose());
    this.spool.style.filter = 'drop-shadow(0 0 9px #ffdd55) drop-shadow(0 0 5px #ffed9b)';
    Object.assign(this.spool.firstChild.style,{position:'absolute',left:'14%',width:'72%',height:'42%',bottom:0});
    this.tray = abs('div',{borderRadius:'30px',border:'3px solid #a35324',
      background:'linear-gradient(#fdae51,#ffe497 12%,#ffc75c 27%,#e28a35 80%,#ffe587 85%,#ffc950 94%,#ac5529)',
      boxShadow:'0 5px 5px #97402355'});
    root.append(this.tray);
    this.cue = clone(art.hand);
    Object.assign(this.cue.style,{position:'absolute',pointerEvents:'none'});
    this.cue.hidden = true;
    root.append(this.cue);
    root.addEventListener('pointerdown',()=>this.pause(),true);
    this.crayons = KITE_INKS.slice(0,3).map((c,i) => {
      const wax = crayon(c); wax.style.cssText = 'width:100%;height:100%;pointer-events:none';
      return btn(['Red','Blue','Green'][i]+' crayon',wax,()=>this.select(i));
    });
    this.undo = btn('Undo','↶',()=>this.paper.undo());
    Object.assign(this.undo.style,{font:'bold 43px/1 system-ui',color:'#663925',background:'#fff5d9',border:'3px solid #a6642e',borderRadius:'50%'});
    this.arrange();
    this.paper = new Paper(this.ink,{marks:s.draft,width:36,color:KITE_INKS[0],onChange:now=>{
      s.draft = cleanMarks(now,6000); this.ready(); room.save();
    }});
    this.pens = this.crayons.map((button,i)=>this.pickUp(button,i));
    this.ink.addEventListener('pointerdown',e=>{
      if (this.held != null) e.stopImmediatePropagation();
    },true);
    this.select(0); this.ready();
  }
  // A first-time player often picks a crayon up and draws in one motion.
  // Start the mark only when the tip reaches the paper. Keep the same pen
  // and palm rules, ink history and Undo as a stroke begun on the diamond.
  pickUp(button,i) {
    let offset;
    return new PenInput(button,{
      allowFinger:this.paper.pen.allowFinger, restingTouch:true, whenPaperMoves:'hold',
      onStrokeStart:()=>{
        if (this.held != null || this.room.grip || this.paper.live || this.paper.pen.drawing) return;
        const a=button.getBoundingClientRect(), b=this.ink.getBoundingClientRect();
        offset=[a.left-b.left,a.top-b.top,b.width,b.height];
        this.held=i;
      },
      onStrokeMove:pt=>{
        if (this.held !== i) return;
        const [dx,dy,w,h]=offset, p={...pt,x:pt.x+dx,y:pt.y+dy};
        if (this.paper.live) return this.paper.move(p);
        const y=p.y/h, span=y < .48 ? y/.48 : (.92-y)/.44;
        if (Math.abs(2*p.x/w-1)>span) return;
        this.select(i);
        this.paper.start(p);
      },
      onStrokeEnd:(_,info)=>{
        if (this.held !== i) return;
        this.held=null;
        this.paper.end(info);
      },
    });
  }
  select(i) {
    this.paper.color = KITE_INKS[i];
    this.crayons.forEach((node,k)=>{
      node.firstChild.style.transform = i===k ? 'translateY(-9%)' : 'none';
      node.firstChild.style.filter = i===k ? 'drop-shadow(0 0 5px #fff4a9)' : '';
    });
  }
  pause() { this.quiet = 0; this.cue.hidden = true; }
  tick(dt) {
    if (this.paper.live) return this.pause();
    this.quiet += dt;
    if (this.quiet < 4 || this.quiet > 5.7 || !this.cue.hidden) {
      if (this.quiet > 5.7) this.cue.hidden = true;
      return;
    }
    const {U} = this.room.L, [x,y] = this.spool.hidden ? this.center : this.at;
    rect(this.cue,(x+.033)*U,(y+.055)*U,.125*U);
    this.cue.hidden = false;
  }
  ready() {
    const s = this.room.s;
    const real = hasLine(s.draft);
    this.pause();
    this.spool.hidden = !real;
    this.red.firstChild.style.transform = real ? 'scale(.73)' : '';
    this.preview = real ? kiteImage(this.room.art,{marks:s.draft}) : null;
    this.undo.hidden = !s.draft.length;
    this.room.dirty = true;
  }
  arrange() {
    const {W,H,tall,U} = this.room.L;
    const h = Math.min(H*.54,W*.525), x=W*.465, y=tall ? H*.34 : H*.329;
    this.center = [x/U,y/U];
    for (const n of [this.blank,this.ink]) rect(n,x,y,h*.925,h);
    rect(this.red,W*.829,y+.08*U,.254*U,.297*U);
    const sx=W*(tall ? .114 : .154), sy=Math.max(y+.045*U,102+.204*U);
    rect(this.spool,sx,sy,Math.max(88,Math.min(.302*U,sx*1.94)),.408*U);
    this.at = [sx/U,sy/U+.118];
    this.sample = [this.at[0]+.024,this.at[1]-.226];
    const size = Math.max(88,.104*U), shelf = y+h*.51+size*.62;
    rect(this.tray,x,shelf+.15*size,size*3.36,size*.84);
    this.crayons.forEach((n,i)=>rect(n,x+(i-1)*size*1.04,shelf,size));
    const undo=Math.max(88,size*.79);
    if (x+size*2.19+undo/2>W-6) rect(this.undo,W-undo/2-10,shelf+size*1.18,undo);
    else rect(this.undo,x+size*2.19,shelf,undo);
  }
  stop() {
    this.pens.forEach(p=>p.destroy());
    if (this.paper.live) this.paper.end({cancelled:true});
    this.paper.destroy(); this.root.remove();
  }
}
