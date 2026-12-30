import { GLYPHS } from '../../../data/letters.js';
import { samplePath } from '../../../engine/geom.js';
import { paintInk, paintPlain } from '../../ink-paint.js';

const ART = 'assets/art/final/';
export function item(parent, cls, tag = 'div', label = '') {
  const el = document.createElement(tag);
  el.className = cls;
  if (tag === 'button') el.type = 'button';
  if (label) el.setAttribute('aria-label', label);
  parent.append(el);
  return el;
}
export function picture(parent, path, cls) {
  const el = item(parent, cls, 'img');
  el.draggable = false;
  el.alt = '';
  el.src = ART + path + '.webp';
  return el;
}

export function shore(host) {
  const root = item(host, 'stones-shore', 'main');
  item(root, '', 'style').textContent = STYLE;
  picture(root, 'next/mandir/shore', 'ss-sea');
  const monkeys = ['left','right'].map(side => {
    const seat = item(root, 'ss-seat ss-'+side);
    return picture(seat, 'family-home/mandir-vaanar-sit', 'ss-monkey');
  });
  // Stay behind every stone throughout the leaps. Even a rotation mid-jump
  // can never put a paw over a letter on a front face.
  const travellers = monkeys.map(()=>{
    const traveller=picture(root,'family-home/mandir-vaanar-leap','ss-crossing');
    traveller.hidden=true;
    return traveller;
  });
  const line = item(root, 'ss-bridge');
  const target = item(root, 'ss-target');
  item(target, 'ss-inner');
  const cue = item(root,'ss-trail-drops');
  for (let i=0; i<4; i++) item(cue,'ss-glint').style.setProperty('--drop',i);
  const light = item(root, 'ss-light');
  const splash = picture(root, 'riverlight/splash', 'ss-splash');
  const bubbles = [1,2,3].map(() => picture(root, 'marks/bubble', 'ss-bubble'));
  const stone = rock(root,'ss-stone ss-big');
  const board = item(stone, 'ss-ink');
  const sample = item(root, 'ss-model', 'canvas', 'RAM');
  sample.width = 600;
  sample.height = 200;
  write(sample, null);
  const undo = item(stone, 'ss-undo', 'button', 'Try this letter again');
  picture(undo,'ui/undo','');
  const ba = item(root, 'ss-ba', 'button', 'Write together with Ba');
  picture(ba,'people/ba/looking','');
  const teller = item(root, 'ss-teller');
  picture(teller,'people/ba/looking','');
  const again = item(root, 'ss-again', 'button', 'Back to the story box');
  picture(again, 'family-home/room-book','');
  return {root, monkeys, travellers, line, cue, target, light, splash, bubbles, stone, board, sample, undo, ba, teller, again};
}

export function rock(parent, cls) {
  const body = item(parent, cls);
  item(body, 'ss-surface');
  return body;
}

// Same boxes, point coordinates and strokes as the live card. When she invites
// Ba's hand, only unfinished letters get gold. Her own chalk stays alongside.
export function printStone(parent, page, fraction = 1) {
  const canvas = item(parent, '', 'canvas', page.draft.word);
  canvas.width = 300*page.draft.word.length;
  canvas.height = 300;
  write(canvas, page, fraction);
  return canvas;
}

function glyph(g, letter, fraction, color, width) {
  const paths = GLYPHS[letter].strokes;
  let tip;
  for (let j=0; j<paths.length; j++) {
    const pts = samplePath(paths[j]);
    const line=pts.slice(0,Math.max(0,Math.ceil((fraction*paths.length-j)*pts.length)));
    if (line.length) tip=line.at(-1);
    paintPlain(g,line,{color,width});
  }
  return tip;
}

// Keep her chalk beside Ba's writing, even when that chalk filled the square.
// This is paint only. The original, unscaled strokes remain in the story.
export function togetherInk(g,i,cell,fraction=1) {
  let tip;
  g.save();
  g.translate(i*100,0);
  if (cell.char) {
    g.save();
    g.scale(.89,1);
    tip=glyph(g,cell.char,fraction,'#ffd663',6);
    g.restore();
  }
  g.restore();
  cornerInk(g,i,cell.paths);
  if (tip) return {x:tip.x*.89,y:tip.y};
}

export function cornerInk(g,i,paths) {
  g.save();
  g.translate(i*100+81,5);
  g.scale(.14,.14);
  paths.forEach((pts,j) => paintInk(g,pts,{color:'#fff6d2', width:8, seed:j+1}));
  g.restore();
}

export function write(canvas, page, fraction = 1, word = page?.draft.word || 'RAM', active = 0) {
  const g = canvas.getContext('2d');
  const k = canvas.height/100;
  g.setTransform(k,0,0,k,0,0);
  g.clearRect(0,0,word.length*100,100);
  for (let i=0; i<word.length; i++) {
    const cell = page?.draft.cells[i];
    g.save();
    g.translate(i*100,0);
    if (!cell) {
      if (i === active) {
        g.fillStyle = '#ffc553';
        g.beginPath();
        g.roundRect(3,1,94,98,22);
        g.fill();
      }
      glyph(g,word[i],1,i===active ? '#62210b' : '#775035',i===active ? 11 : 8);
    } else if (cell.picked || (!cell.char && page.together)) {
      glyph(g,word[i],fraction,'#ffd663',6);
    } else cell.paths.forEach((pts,j) => paintInk(g,pts,{color:'#fff6d2',width:5.4,seed:j+1}));
    g.restore();
  }
}

export function bridge({line}, page) {
  line.replaceChildren();
  for (let i=page.placed-1; i>=0; --i) {
    const body = rock(line,'ss-stone ss-float');
    body.style.setProperty('--i',i);
    printStone(item(body,'ss-ink'),page.extra?.slot===i && page.placed>i ? page.extra : page);
  }
}

const STYLE = `
.stones-shore {
  position:absolute; inset:0; overflow:hidden; touch-action:none; user-select:none;
  background:linear-gradient(#e5c17c,#359aa4 44%,#245d62); isolation:isolate;
}
.stones-shore img {pointer-events:none;position:absolute}
.stones-shore button {position:absolute; border:0; padding:0; background:transparent; touch-action:manipulation}
.stones-shore button img {width:100%; height:100%; inset:0; object-fit:contain}
.stones-shore [hidden] {display:none!important}
.ss-sea {width:100%; height:100%; object-fit:fill}

.ss-light {position:absolute;pointer-events:none;left:50%;top:49%;transform:translate(-50%,-50%);width:98vmin;height:65vmin;
  background:radial-gradient(ellipse,#fffce4 18%,#ffd0658c 41%,transparent 68%);opacity:0}
.ss-light:after {content:'';position:absolute; inset:45% 10% 14%; border:2px solid #fff8cdde; border-radius:50%}
.ss-seat {position:absolute; width:min(26%,40vh); height:35%; top:61%}
.ss-left {left:calc(50% - min(26.5vw,40vh) - min(13vw,20vh) - 6.4vh)}
.stones-shore[data-step=write] .ss-left {left:14%}
.stones-shore[data-step=write] .ss-right {right:14%}
.ss-title .ss-seat {display:none}
.stones-shore.ss-title {background:transparent}
.ss-title .ss-sea {content:url("assets/art/final/next/mandir/box.webp")!important;object-fit:contain}
.ss-right {right:calc(50% - min(26.5vw,40vh) - min(13vw,20vh) - 6.4vh)}
.ss-press .ss-seat,.stones-shore[data-step=build] .ss-seat {z-index:1;pointer-events:none}
.ss-press .ss-monkey,.stones-shore[data-step=build] .ss-monkey {pointer-events:auto;touch-action:none;cursor:grab}
.ss-press .ss-big.ss-held {z-index:2}
.ss-monkey {height:80%; bottom:18%; width:100%; object-fit:contain; object-position:bottom; transform-origin:50% 92%; transition:transform .42s}
.ss-right .ss-monkey {scale:-1 1}
.stones-shore.is-curious .ss-monkey {transform:rotate(12deg) translateY(12%)}
.stones-shore.is-leaning .ss-monkey {transform:rotate(19deg) translateY(4%)}
.ss-target {position:absolute; left:50%; top:49%; transform:translate(-50%,-50%); width:30vmin; height:6vmin;
  border:3px solid #fff6cfba; box-shadow:0 0 12px #faffce9e, inset 0 0 13px #fff1a866; border-radius:50%}
.ss-inner {position:absolute; inset:16%; border:2px solid #fff6cfb0; border-radius:50%}
.ss-splash,.ss-bubble {opacity:0; left:50%; top:51%; transform:translate(-50%,-78%); height:25vmin}
.ss-bubble {height:4vmin}
.ss-stone {position:absolute; aspect-ratio:2.48; left:50%; transform:translate(-50%,-50%); touch-action:none}
.ss-surface {position:absolute; inset:0; background:url("assets/art/final/next/mandir/stone.webp") center/100% 100% no-repeat;
  filter:drop-shadow(0 6px 5px #172c4077)}
.ss-big {width:min(53vw,80vh); top:77%; cursor:grab}
.ss-ink {position:absolute; width:78%; height:65%; top:25.5%; left:11%;display:grid; place-items:center}
.ss-wave {top:0;height:100%;object-fit:contain}
.ss-chalk-hand {left:0;top:0;width:clamp(56px,9vmin,90px)}
.ss-ink canvas:not(.hw-writing) {width:100%;height:100%;object-fit:contain; pointer-events:none}
.ss-big.ss-lit .ss-ink {filter:drop-shadow(0 0 8px #ffc856) drop-shadow(0 0 16px #ffe896)}
.ss-float {width:calc(min(37vh,43vw) - var(--i)*5vmin);
  left:calc(29% + var(--i)*14%);top:calc(63% - var(--i)*13.6%)}
.ss-float:before {content:'';position:absolute;inset:52% -10% -6%;border-radius:50%; background:#09546958; box-shadow:0 1px 4px #fff6c4}
.ss-crossing {object-fit:contain;transform:translate(-50%,-100%);pointer-events:none}
.stones-shore[data-step=end] .ss-left {visibility:hidden}
.stones-shore[data-step=end] .ss-again {top:81%}
.stones-shore[data-step=build] .ss-seat {top:70%;width:18%;height:25%;transition:none}
.stones-shore[data-step=build] .ss-left {left:17%}
.stones-shore[data-step=build] .ss-right {right:17%}
.stones-shore[data-placed="1"] .ss-target {left:43%;top:49.4%}
.stones-shore[data-placed="2"] .ss-target {left:57%;top:35.8%}
.ss-target.ss-ready {border-color:#fff3ae;background:#fffbe54d;box-shadow:0 0 25px #ffee8d}
.ss-trail-drops {position:absolute;pointer-events:none;inset:0}
.stones-shore[data-step=plain] .ss-trail-drops {z-index:1}
.ss-glint {position:absolute;width:2.6vmin;height:2.6vmin;
  background:#fffcd2;box-shadow:0 0 8px 3px #ffce61;transform:translate(-50%,-50%) rotate(-45deg);opacity:0;border-radius:50% 0 50% 50%}
.ss-trail .ss-glint {animation:ss-flash 1.65s ease-out calc(var(--drop)*.17s) both}
@keyframes ss-flash {0%,100%{opacity:0} 18%,69%{opacity:1}}
.ss-model {position:absolute; width:min(24vw,33vh); height:auto; min-height:72px; left:50%;top:29%; transform:translate(-50%,-50%);
  background:radial-gradient(ellipse,#fffadc 34%,#ffe094); border-radius:19% 21% 18% 22% / 35% 40% 38% 44%;
  box-shadow:0 3px 0 #ae6134,0 6px 14px #24172c40; padding:8px 14px; box-sizing:content-box}
.ss-model.ss-peek {opacity:1;object-fit:none;object-position:-1000px -1000px;
  height:clamp(66px,10vmin,96px);width:clamp(66px,10vmin,96px);cursor:pointer;
  background:url("assets/art/final/ui/showme.webp") center/contain no-repeat;box-shadow:none}
.stones-shore .ss-ba,.ss-teller {position:absolute;right:max(100px,13vmin);top:2%;width:max(99px,15vmin);
  aspect-ratio:1.05;overflow:hidden;border-radius:7%;
  background:url("assets/art/final/next/cat/frame.webp") center/100% 100% no-repeat;
  filter:drop-shadow(0 4px 6px #45251b60)}
.stones-shore .ss-ba {filter:drop-shadow(0 0 8px #ffdf65) drop-shadow(0 4px 5px #45251b60)}
.stones-shore .ss-ba img,.ss-teller img {inset:13% auto auto -9%;width:118%;height:130%;object-fit:contain;
  clip-path:inset(0 20% 44% 20%)}
.ss-focus {position:absolute;pointer-events:none;top:50%;transform:translate(-50%,-50%);aspect-ratio:1}
.ss-focus:before {content:'';position:absolute;inset:3%;border-radius:10%;box-shadow:0 0 11px #ffd668,inset 0 0 16px #ffc73380}
.ss-focus:after {content:'';position:absolute;left:50%;top:-9%;width:12%;aspect-ratio:1;transform:translate(-50%,-50%) rotate(45deg);
  background:#ffcf54;border:2px solid #fff3b6;border-radius:50% 50% 8% 50%;box-shadow:3px 3px 7px #33272580}
.ss-undo {width:max(78px,11vmin);height:max(78px,11vmin);top:94%;transform:translateX(-50%);filter:drop-shadow(0 0 6px #ffea98);z-index:2}
.ss-undo:before {content:'';position:absolute;left:35%;top:-7%;width:30%;height:30%;background:#fff2b8;transform:rotate(45deg)}
.ss-again {width:max(106px,15vmin); height:max(106px,15vmin); top:73%;left:50%;transform:translateX(-50%);
  filter:drop-shadow(0 0 9px #fff) drop-shadow(0 0 16px #f39623)}
.ss-again:before {content:'';position:absolute;inset:6%;border-radius:50%;background:#ffe99a;border:4px solid #fff8ce;box-shadow:0 4px 0 #754727}
.stones-shore[data-step=write] .ss-seat {top:16%;scale:.8}
.stones-shore[data-step=write] .ss-big {width:min(80vw,102vh);top:58%;cursor:default}
.stones-shore[data-step=build] .ss-big {width:min(38vw,48vh);top:82%}
@media (orientation:portrait) {
  .ss-sea {content:url('assets/art/final/next/mandir/shore-tall.webp')}
  .ss-seat {top:65%;height:24%;width:19%}
  .ss-left {left:3.5%}
  .ss-right {right:3.5%}
  .ss-float {width:calc(42vmin - var(--i)*4vmin);left:calc(36% + var(--i)*14%)}
  .stones-shore[data-placed="1"] .ss-target {left:50%}
  .stones-shore[data-placed="2"] .ss-target {left:64%}
  .ss-big {width:66%;top:77%}

  .ss-model {width:37vw;top:34%}
  .stones-shore[data-step=write] .ss-big {width:96%;top:59%}
  .stones-shore[data-step=write] .ss-seat {top:calc(42% - 19.35vw);scale:.92}
  .stones-shore[data-step=write] .ss-left {left:11%}
  .stones-shore[data-step=write] .ss-right {right:11%}
  .stones-shore[data-step=build] .ss-big {width:56%}
  .ss-target {top:49%}
  .stones-shore[data-step=build] .ss-seat {width:20%;top:71%;height:18%}
  .stones-shore[data-step=build] .ss-left {left:1%}
  .stones-shore[data-step=build] .ss-right {right:1%}
}
@media (prefers-reduced-motion:reduce) { .ss-monkey,.ss-seat {transition:none} }
.reduced-motion .ss-monkey,.reduced-motion .ss-seat {transition:none}
`;
