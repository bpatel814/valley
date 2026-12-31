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
import { colors as shades, maskInk, roughTips, sheen } from './tools.js';
import { make, press, pic, kitty, move, beat } from './pieces.js';

function masked(design, cls) {
  const ink = make('canvas', 'kpaw-ink ' + cls);
  maskInk(ink, design);
  return ink;
}

export function painted(s, large = false) {
  const design = shape(s.day);
  const paw = make('span', large ? 'kpaw-paw' : 'kpaw-paw kpaw-small');
  paw.style.aspectRatio = '1000/' + design.height;
  paw.append(pic(design.art));
  if (large && s.day === 1) {
    const rough = make('span', 'kpaw-rough');
    rough.append(...roughTips());
    paw.append(rough);
    paw.classList.toggle('kpaw-tender', !s.soaked);
  }
  if (s.faded.length) {
    const old = masked(design, 'kpaw-worn');
    printMarks(old, s.faded, { width: large ? 760 : 260, height: (large ? .76 : .26) * design.height });
    paw.append(old);
  }
  const ink = masked(design, 'kpaw-fresh');
  if (!large) printMarks(ink, s.marks, { width:260, height:.26 * design.height });
  paw.append(ink, sheen(design));
  return paw;
}

// This contact is part of the paper. A wrist belongs here even during a pen stroke.
// Nothing else on the tray gets an exception to the usual resting-hand rules.
function wrist(paw, settle, room, guide) {
  const pad = press('kpaw-pad', 'Hold her paw');
  pad.append(kitty('hold-heart'), pic('next/clinic/hand', 'kpaw-guide'));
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
  const water = make('div','kpaw-water');
  const bowl = press('kpaw-tool kpaw-bowl', 'A warm bowl for her paw');
  bowl.append(kitty('soak-bowl'));
  const file = press('kpaw-tool kpaw-file', 'A soft file');
  file.append(kitty('emery'));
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
  let heldOnce = false;
  const pad = wrist(paw, settle, room, () => {
    if (heldOnce || paper.live || wet || toolHeld) return;
    heldOnce = true;
    cue(ink, true);
  });
  paw.append(water);
  table.append(paw, kitty('towel','kpaw-towel'));
  scene.append(table,tray,colors,hand);

  const patience = new Patience(4000, 8500);
  let gesture, filing = false, open = true, handling = false, wet = false, toolHeld = false;
  const base = s.marks.length;
  const ready = () => s.marks.length > 0 || s.faded.length > 0;
  function settle() { hand.hidden = true; gesture?.cancel(); }
  function hush() {
    patience.touch();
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
      if (last && !onClaw(last, design)) {
        paper.marks.pop();
        paper.paint();
        patience.fumble();
        return;
      }
      room.keep();
      if (s.marks.length === base + 1) { beat(done); room.after(540, offer); }
    }
  });
  function snapshot() {
    s.marks = cleanMarks(paper.marks);
    done.classList.toggle('kpaw-ready', ready());
  }
  if (grew) answer('kitten_grew');
  else if (!s.soaked && !ready() && !room.fromExam) hint('dr_claws');
  let offered = false;
  function offer() {
    if (offered || pad.held() || paper.live || handling || wet || speech.isSpeaking?.()) return;
    offered = true;
    hint('kitten_hold');
    beat(pad.pad,1.15,760);
  }

  const pots = POLISH.map((c, i) => {
    const pot = press('kpaw-color', shades[i]);
    pot.append(kitty('polish-' + shades[i].toLowerCase()));
    pot.setAttribute('aria-pressed', i === s.color);
    colors.append(pot);
    onPress(pot, () => {
      if (wet) dry();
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

  function soak() {
    if (wet || paper.live || pad.held() || filing) return;
    water.append(kitty('lather','kpaw-lather'));
    wet = true;
    water.classList.add('kpaw-wet');
    sfx.play('pond_swim');
    const positions = [[15,42], [38,24], [62,24], [85,42], [28,72], [50,59], [72,72]];
    let left = positions.length;
    for (const [i,[x,y]] of positions.entries()) {
      const b = press('kpaw-bubble','Pop a bubble');
      b.append(kitty('bubble'));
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
  }
  function dry() {
    if (!wet) return;
    wet = false;
    water.classList.remove('kpaw-wet');
    water.replaceChildren();
    paw.classList.remove('kpaw-tender');
    s.soaked = true;
    room.keep();
    if (s.filed.every(f => f === 1)) room.after(700, offer);
    else beat(file);
  }

  let lastPoint;
  const tipsNow = paw.querySelectorAll('.kpaw-tip');
  function reveal(i) {
    const el = tipsNow[i];
    if (!el) return;
    el.classList.toggle('kpaw-smooth', s.filed[i] === 1);
    el.style.scale = '1 ' + (1 - s.filed[i] * .09);
  }
  s.filed.forEach((_,i) => reveal(i));
  function rub(i, amount) {
    if (wet || i < 0) return;
    if (s.filed[i] === 1) return;
    const previous = s.filed[i];
    s.filed[i] += amount;
    if (s.filed[i] > .8) s.filed[i] = 1;
    reveal(i);
    if (s.filed[i] === 1) {
      sfx.play('claw_smooth');
      room.keep();
      if (s.filed.every(f => f === 1)) room.after(640, offer);
    } else if (Math.floor(previous * 3) !== Math.floor(s.filed[i] * 3)) sfx.play('claw_file');
  }
  carry(file, {
    over, start() { if (wet) dry(); start(); lastPoint = null; }, end() { end(); room.keep(); },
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
      if (filing || wet) return;
      filing = true;
      file.disabled = true;
      const board = kitty('emery', 'kpaw-filing');
      const [cx, cy] = design.claws[i];
      board.style.left = cx / 10 + '%';
      board.style.top = 100 * (cy - 65) / design.height + '%';
      paw.append(board);
      move(board, [{transform:'translateX(-16%)'}, {transform:'translateX(15%)'}, {transform:'translateX(-16%)'}], 300, 2);
      for (let j = 1; j <= 5; j++) room.after(j * 105, () => rub(i,.2));
      room.after(600, () => { board.remove(); filing = file.disabled = false; });
    }
  });

  onPress(done, () => {
    if (paper.live || wet || filing || toolHeld || pad.held()) return;
    if (!ready()) { cue(ink, true); return; }
    snapshot();
    room.open('box');
  });
  function cue(target, draw = false) {
    if (!target || !open) return;
    const r = target.getBoundingClientRect(), p = scene.getBoundingClientRect();
    hand.hidden = false;
    hand.style.left = r.left - p.left + r.width * (draw ? .37 : .5) + 'px';
    hand.style.top = r.top - p.top + r.height * (draw ? .14 : target === done ? .8 : .5) + 'px';
    gesture = move(hand, draw ? [{translate:'-20px 0'},{translate:'20px -8px'},{translate:'-10px 8px'}] :
      [{ scale:'1' }, { scale:'.83' }, { scale:'1' }], 950);
    room.after(1150, () => { hand.hidden = true; });
  }
  const busy = () => filing || handling || toolHeld || !!paper.live || pad.held();
  function tick(dt) {
    if (busy()) return;
    const key = [wet, s.soaked, s.filed.join(), s.marks.length].join(':');
    if (!patience.tick(dt,key,speech.isSpeaking?.())) return;
    if (wet) cue(water.querySelector('button:not(:disabled)'));
    else if (s.marks.length > base || ready() && patience.shown > 1) cue(done);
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
