import sfx from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import { guardHands } from '../../engine/hands.js';
import { answer, hint } from '../voice.js';
import { carry } from '../carry.js';
import { Patience } from '../patience.js';
import { onPress } from '../shop/press.js';
import { Paper, printMarks } from '../shop/paper.js';
import { cleanMarks } from '../shop/save.js';
import { POLISH, card, shape, clawAt, onClaw } from './plan.js';
import { BOWL, FILE, bottle, soreSVG, tips } from './tools.js';
import { make, press, pic, move, beat } from './pieces.js';

function masked(design, cls) {
  const ink = make('canvas', 'kpaw-ink ' + cls);
  const ovals = design.claws.map(([x,y,rx,ry]) => design.height === 901 ?
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>` :
    `<rect x="${x-rx}" y="${y-ry}" width="${2*rx}" height="${2*ry}" rx="${rx}" ry="${rx+6}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${design.height}" preserveAspectRatio="none">${ovals}</svg>`;
  ink.style.webkitMaskImage = ink.style.maskImage = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  return ink;
}

export function painted(s, large = false) {
  const design = shape(s.day);
  const paw = make('span', large ? 'kpaw-paw' : 'kpaw-paw kpaw-small');
  paw.style.aspectRatio = '1000/' + design.height;
  paw.append(pic(design.art));
  if (large && !s.soaked) paw.insertAdjacentHTML('beforeend', soreSVG());
  if (s.faded.length) {
    const old = masked(design, 'kpaw-worn');
    printMarks(old, s.faded, { width: large ? 760 : 260, height: (large ? .76 : .26) * design.height });
    paw.append(old);
  }
  const ink = masked(design, 'kpaw-fresh');
  if (!large) printMarks(ink, s.marks, { width:260, height:.26 * design.height });
  paw.append(ink);
  return paw;
}

// This contact is part of the paper. A wrist belongs here even during a pen stroke.
// Nothing else on the tray gets an exception to the usual resting-hand rules.
function wrist(paw, settle, room, guide) {
  const pad = press('kpaw-pad', 'Hold her paw');
  pad.append(pic('next/clinic/hand'));
  paw.append(pad);
  const memory = guardHands();
  memory.papers.add(pad);
  let contact = null, clearHeart;
  const release = e => {
    if (e && contact !== e.pointerId) return;
    pad.classList.remove('kpaw-held');
    if (e?.type === 'pointerup') {
      // A very short touch still shows which spot she found.
      pad.classList.add('kpaw-warm');
      clearHeart = room.after(820, () => pad.classList.remove('kpaw-warm'));
    }
    contact = null;
  };
  pad.addEventListener('pointerdown', e => {
    if (e.button > 0 || contact !== null) return;
    contact = e.pointerId;
    e.preventDefault();
    try { pad.setPointerCapture(contact); } catch {}
    settle();
    clearHeart?.();
    pad.classList.remove('kpaw-warm');
    pad.classList.add('kpaw-held');
    sfx.play('purr');
    room.after(480, () => { if (contact === e.pointerId) guide(); });
  });
  for (const name of ['pointercancel','pointerup','lostpointercapture']) pad.addEventListener(name, release);
  pad.addEventListener('pointerleave', e => { if (!pad.hasPointerCapture(e.pointerId)) release(e); });
  return { pad, release, held: () => contact !== null, close: () => memory.papers.delete(pad) };
}

export function paint(room, { grew }) {
  const {s, scene} = room, design = shape(s.day);
  const table = make('div','kpaw-table'), paw = painted(s, true);
  table.style.setProperty('--ratio', 901 / design.height);
  const ink = paw.querySelector('.kpaw-fresh');
  const rough = make('div','kpaw-rough', s.day === 1 ? tips() : '');
  const water = make('div','kpaw-water');
  const bowl = press('kpaw-tool kpaw-bowl', 'A warm bowl for her paw', BOWL);
  const file = press('kpaw-tool kpaw-file', 'A soft file', FILE);
  const done = press('kpaw-show','Show her the painting');
  done.append(pic('next/clinic/kitten-well'), pic('ui/heart', 'kpaw-heart'));
  const tray = make('div','kpaw-tray'), colors = make('div','kpaw-colors');
  const idea = make('div','kpaw-card');
  for (const color of card(s.day)) {
    const dot = make('span','kpaw-dot');
    if (color !== null) dot.style.backgroundColor = POLISH[color];
    idea.append(dot);
  }
  const tools = make('div','kpaw-tools');
  if (idea.children.length) tray.append(idea);
  tools.append(bowl,file);
  tray.append(tools,done);
  const hand = pic('ui/hand','kpaw-cue');
  hand.hidden = true;
  paw.append(rough);
  let heldOnce = false;
  const pad = wrist(paw, settle, room, () => {
    if (heldOnce || paper.live || wet || toolHeld) return;
    heldOnce = true;
    cue(ink, true);
  });
  paw.append(water);
  table.append(paw, make('div','kpaw-towel'));
  scene.append(table,tray,colors,hand);

  const patience = new Patience(4000, 8500);
  let wiggle, gesture, wait = 0, open = true, handling = false, wet = false, toolHeld = false;
  const base = s.marks.length;
  const ready = () => s.marks.length > 0 || s.faded.length > 0;
  function settle() { wiggle?.cancel(); wait = 0; }
  function hush() {
    patience.touch();
    hand.hidden = true;
    gesture?.cancel();
    settle();
  }
  const down = () => { handling = true; hush(); };
  const up = () => { handling = false; };
  scene.addEventListener('pointerdown', down, true);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) scene.addEventListener(type, up, true);
  const paper = new Paper(ink, {
    marks: s.marks, color: POLISH[s.color], width: 50, brush: true,
    onChange() {
      if (!open) return;
      const last = paper.marks.at(-1);
      if (last && !onClaw(last, design)) paper.marks.pop();
      room.keep();
      if (s.marks.length === base + 1) { beat(done); room.after(540, offer); }
    }
  });
  function snapshot() {
    s.marks = cleanMarks(paper.marks);
    done.classList.toggle('kpaw-ready', ready());
  }
  if (grew) answer('kitten_grew');
  else if (!s.soaked && !ready()) hint('dr_claws');
  let offered = false;
  function offer() {
    if (offered || pad.held() || paper.live || handling || wet || speech.isSpeaking?.()) return;
    offered = true;
    hint('kitten_hold');
    beat(pad.pad,1.15,760);
  }

  const pots = POLISH.map((c, i) => {
    const pot = press('kpaw-color', ['Pink','Purple','Blue','Orange','Green'][i], bottle(c));
    pot.setAttribute('aria-pressed', i === s.color);
    colors.append(pot);
    onPress(pot, () => {
      paper.color = c;
      s.color = i;
      pots.forEach(b => b.setAttribute('aria-pressed', b === pot));
      sfx.play('brush_load');
      room.after(300, offer);
    });
    return pot;
  });
  const over = (x,y) => {
    const r = paw.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom ? {el:paw} : null;
  };
  const start = () => { toolHeld = true; sfx.play('tap'); };
  const end = () => { toolHeld = false; };
  carry(bowl, { start, end, over, drop: at => { if (at) soak(); }, tap: soak });

  let finishSoak;
  function soak() {
    if (wet || paper.live || pad.held()) return;
    wet = true;
    water.classList.add('kpaw-wet');
    sfx.play('pond_swim');
    const positions = [[15,31], [38,19], [62,19], [85,31], [26,65], [50,55], [74,65]];
    let left = positions.length;
    for (const [i,[x,y]] of positions.entries()) {
      const b = press('kpaw-bubble','Pop a bubble');
      b.style.left = x + '%';
      b.style.top = y + '%';
      const pop = () => {
        if (!wet || b.disabled || !b.isConnected) return;
        b.disabled = true;
        sfx.play(i % 2 ? 'pond_lip' : 'pond_drop');
        move(b,[{scale:'1'}, {scale:'1.35',opacity:0}],130);
        room.after(125, () => b.remove());
        if (--left === 0) dry();
      };
      b.addEventListener('pointerdown', e => { e.preventDefault(); pop(); });
      b.addEventListener('pointerenter', e => { if (e.buttons) pop(); });
      b.addEventListener('click', pop);
      water.append(b);
    }
    finishSoak = room.after(9000, dry);
  }
  function dry() {
    if (!wet) return;
    wet = false;
    finishSoak?.();
    water.classList.remove('kpaw-wet');
    water.replaceChildren();
    paw.querySelector('.kpaw-sore')?.remove();
    s.soaked = true;
    room.keep();
    if (s.filed.every(f => f === 1)) room.after(700, offer);
    else beat(file);
  }

  let lastPoint;
  const tipsNow = rough.querySelectorAll('.kpaw-tip');
  function reveal(i) {
    const el = tipsNow[i];
    if (!el) return;
    el.style.opacity = s.filed[i] === 1 ? 0 : 1;
    el.style.translate = '0 ' + (-s.filed[i] * 34) + 'px';
  }
  s.filed.forEach((_,i) => reveal(i));
  function rub(i, amount) {
    if (wet || i < 0) return;
    if (s.filed[i] === 1) { beat(file,1.05,280); return; }
    s.filed[i] += amount;
    if (s.filed[i] > .8) s.filed[i] = 1;
    reveal(i);
    if (s.filed[i] === 1) {
      sfx.play('claw_smooth');
      room.keep();
      if (s.filed.every(f => f === 1)) room.after(640, offer);
    } else sfx.play('claw_file');
  }
  carry(file, {
    over, start() { start(); lastPoint = null; }, end() { end(); room.keep(); },
    move(x,y) {
      const r = paw.getBoundingClientRect();
      const u = (x-r.left)/r.width*1000, v = (y-r.top)/r.height*901;
      const i = clawAt(u,v);
      if (lastPoint && s.filed[i] < 1) rub(i, Math.min(90, Math.hypot(u-lastPoint.x,v-lastPoint.y))/190);
      lastPoint = {x:u,y:v};
    },
    tap() {
      const i = s.filed.findIndex(f => f < 1);
      if (i === -1) { beat(file); sfx.play('claw_smooth'); return; }
      for (let j = 0; j < 5; j++) room.after(j*82, () => rub(i,.2));
    }
  });

  onPress(done, () => {
    if (paper.live || wet || toolHeld) return;
    if (!ready()) { cue(ink, true); return; }
    snapshot();
    room.open('box');
  });
  function cue(target, draw = false) {
    if (!target || !open) return;
    const r = target.getBoundingClientRect(), p = scene.getBoundingClientRect();
    hand.hidden = false;
    hand.style.left = r.left - p.left + r.width * (draw ? .37 : .5) + 'px';
    hand.style.top = r.top - p.top + r.height * (draw ? .14 : .5) + 'px';
    gesture = move(hand, draw ? [{translate:'-20px 0'},{translate:'20px -8px'},{translate:'-10px 8px'}] :
      [{ scale:'1' }, { scale:'.83' }, { scale:'1' }], 950);
    room.after(1150, () => { hand.hidden = true; });
  }
  const busy = () => handling || toolHeld || !!paper.live || pad.held();
  function tick(dt) {
    if (busy()) { wait = 0; return; }
    const key = [wet, s.soaked, s.filed.join(), s.marks.length].join(':');
    if (!wet && patience.shown < 4 && (wait += dt) >= 4000) {
      wait = 0;
      wiggle = move(paw, [{rotate:'0deg'},{rotate:'-1.5deg'},{rotate:'1.5deg'},{rotate:'0deg'}],560);
    }
    if (!patience.tick(dt,key,speech.isSpeaking?.())) return;
    if (wet) cue(water.querySelector('button'));
    else if (s.marks.length > base) cue(done);
    else if (!s.soaked) cue(bowl);
    else if (s.filed.some(f => f < 1)) cue(file);
    else if (patience.shown === 1) { offer(); cue(pad.pad); }
    else cue(ink,true);
  }
  function release() {
    pad.release();
    up();
    settle();
  }
  function close() {
    open = false;
    pad.close();
    paper.destroy();
    scene.removeEventListener('pointerdown',down,true);
    for (const type of ['pointerup','pointercancel','lostpointercapture']) scene.removeEventListener(type, up, true);
  }
  return { close, release, snapshot, tick, busy };
}
