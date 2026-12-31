import { muteButton } from '../../world/router.js';
import { paintWayBack } from '../../world/way-back.js';
import { prefersReducedMotion } from '../../world/scene.js';
import { isBreakLocked, today } from '../../state/session.js';
import db from '../../state/db.js';
import sfx from '../../audio/sfx.js';
import * as voice from '../voice.js';
import { Patience } from '../patience.js';
import { idleClock, TAKE_TURN, TRY, NOTICE } from '../timing.js';
import { go } from '../goes.js';
import { visitBunny, TINU_SAVE } from '../tinu.js';
import { circle, reply, passTo, push, clamp, PASSES } from './play.js';
import { button } from './art.js';
import { field } from './field.js';

// Once the returning ball has rolled about a third of the way back,
// she can take it in her hand. The last catch ends their game together.
const CATCH_AFTER = 240;

export async function openGame(home, scene, art) {
  const version = db.rowVersion('kv',TINU_SAVE);
  const book = await visitBunny();
  if (!book || version !== db.rowVersion('kv',TINU_SAVE)) return false;
  const state = circle(book,today(),art.faces);
  if (!home._alive || home._scenes[home._page] !== scene || home._leaving) return;
  const root = document.createElement('dialog'), mute = muteButton();
  root.setAttribute('aria-label','On the green'); root.setAttribute('open','');
  Object.assign(root.style,{ position:'absolute', inset:'0', zIndex:'155', margin:'0', border:'0', padding:'0',
    overflow:'hidden', width:'100%', height:'100%', maxWidth:'none', maxHeight:'none', touchAction:'none' });
  home.root.append(root);
  home.hint(null);
  const back = paintWayBack(button('Back to the green'));
  Object.assign(back.style,{ top:'var(--gutter,14px)', left:'var(--gutter,14px)', zIndex:'10' });
  const calm = prefersReducedMotion(), view = field(root,state,home._child,calm,art);
  root.append(back,mute);
  let frame, held, flight, age = 0, stopped = false, silent = true, caught;
  let shown = book.game?.help === 'shown';
  const clock = idleClock(), patience = new Patience(3200);
  const enabled = () => !stopped && !document.hidden && !isBreakLocked() && !home._leaving &&
    !document.querySelector('.rv-adult-gate, .play-entry-cover, dialog[open]:not([data-green])');
  root.dataset.green = '';
  const put = () => {
    // Immutable while queued, including the memory store on an offline device.
    const { beats, played, ...rest } = JSON.parse(JSON.stringify(book));
    void visitBunny(saved => {
      if (version !== db.rowVersion('kv',TINU_SAVE)) return false;
      // A visitor to a different room may have taken this day before a delayed roll.
      const prior=Object.entries(saved.beats);
      if (Object.entries(beats).some(([key,day])=>prior.some(([k,d])=>
        k===key ? day!==d : day===d))) return false;
      delete saved.later;
      Object.assign(saved,rest);
      saved.played = { ...saved.played, ...played };
      saved.beats = { ...saved.beats, ...beats };
      return true;
    });
  };
  const move = (el, frames, ms) => {
    if (!calm) el.animate(frames, { duration:ms, easing:'ease-in-out' });
  };
  function change(phase) {
    state.phase = phase; root.dataset.turn = phase; age = 0;
    view.hush(); view.layout();
  }
  function speak(id, character) {
    silent = false;
    const line = voice.answer(id, character ? { character } : undefined);
    line.finally(() => { silent = true; });
  }
  function approach(who) {
    const first = state.intro && ['incoming','offer','give'].includes(state.phase);
    if (!who || who === state.busy || !first && (who === state.who || !['walk','wave'].includes(state.phase))) return;
    state.intro = false;
    held = null; flight = null;
    const before = view.child.getBoundingClientRect();
    state.who = who;
    book.game = { phase:'wave', who, retry:book.game?.retry };
    put(); change('wave');
    const after = view.child.getBoundingClientRect();
    // Move the picture into place without sliding the child's hit area
    // underneath the raised palm during her first chance to wave.
    move(view.child.firstChild,[{translate:(before.x-after.x)+'px '+(before.y-after.y)+'px'},{translate:'0 0'}],440);
    wiggle();
  }
  function wiggle() {
    if (view.hi.firstChild.getAnimations?.().length) return;
    move(view.hi.firstChild,[{transform:'rotate(-17deg)'},{transform:'rotate(21deg)'},{transform:'rotate(-12deg)'},{transform:'none'}],850);
  }
  let modelAt = 0, asked = false;
  function ask() {
    held = null;
    book.game = { phase:'reply', who:state.who, retry:book.game?.retry };
    put(); change('reply'); wiggle();
    modelAt = book.firstWave && book.firstWave !== today() ? NOTICE : 0;
    asked = false;
  }
  function respond() {
    const who = state.who;
    if (reply(book,who,today(),state.eating)) {
      state.busy = who;
      change('no');
      speak('green_no', who);
    } else {
      change('ball'); speak('green_yes', who);
    }
    put();
  }
  function later() {
    state.who = null;
    change('later'); speak('green_later');
  }
  function setUp() {
    if (state.phase==='join') {
      change('join');
      if (state.who==='tinu') view.runIn(0);
      else move(view.point(state.who), [{ transform:'translateY(-48%) scale(.55)' },{transform:'none'}],670);
      // He's coming over with his own ball. He asks after it reaches her.
    } else if (state.phase==='reply') {
      // A wave survives leaving. Give her the quiet again, without repeating it.
      asked = true; change('reply');
    } else { change(state.phase); if (state.phase==='wave') wiggle(); }
  }
  function down(e) {
    if (e.button !== 0 || held || !enabled() || e.pointerType==='touch' && Math.max(e.width,e.height)>68) return;
    const b = e.target.closest('button');
    if (!b || b === back || b === mute || b.disabled) return;
    if (state.phase==='five') { highFive(); return; }
    if (state.phase==='return' && b===view.toy && age>=CATCH_AFTER) {
      const rect = view.toy.getBoundingClientRect();
      const here = { x:rect.x+rect.width/2, y:rect.y+rect.height/2 };
      sfx.play('paw_squeeze');
      if (state.pass===PASSES) {
        finish(here);
        return;
      }
      caught = here;
      change('ball');
      view.roll(caught.x,caught.y);
    }
    const phase = state.phase;
    if (b.dataset.friend) { approach(b.dataset.friend); return; }
    if (phase==='wave' && b!==view.hi && b!==view.child) return;
    if (['offer','ball'].includes(phase) && b!==view.toy) return;
    if (!['walk','wave','offer','ball'].includes(phase)) return;
    e.preventDefault();
    try { b.setPointerCapture(e.pointerId); } catch { /* synthetic pointers */ }
    held = { phase, id:e.pointerId, x:e.clientX,y:e.clientY,dx:0,dy:0,ms:0,at:Date.now() };
    held.width=root.clientWidth;
    held.height=root.clientHeight;
    if (phase==='wave') view.hold(0);
    view.hush(); patience.touch();
  }
  function drag(e) {
    if (!held || held.id!==e.pointerId) return;
    const h = held;
    h.dx=e.clientX-h.x; h.dy=e.clientY-h.y;
    if (h.phase==='walk') view.walk(e.clientX,e.clientY);
    if (h.phase==='ball' || h.phase==='offer') {
      const a=caught||view.near, b=view.far;
      const s=push(a,b,h.dx,h.dy,h.ms), t=Math.min(.75,s?.reach || 0);
      const x=a.x+(b.x-a.x)*t, y=a.y+(b.y-a.y)*t;
      view.roll(x,y,Math.hypot(x-a.x,y-a.y)*2/view.size);
    }
  }
  function lift(e) {
    if (!held || held.id!==e.pointerId) return;
    const h=held; held=null;
    if (root.clientWidth!==h.width || root.clientHeight!==h.height) { cancel(); return; }
    view.layout();
    if (caught) view.roll(caught.x,caught.y);
    if (e.type!=='pointerup' || !enabled()) return;
    if (h.phase==='walk') approach(view.findFriend(e.clientX,e.clientY));
    if (h.phase==='wave') { if (h.ms>=TRY) ask(); else wiggle(); }
    if (h.phase==='ball' || h.phase==='offer') {
      const s=push(caught||view.near,view.far,h.dx,h.dy,h.ms);
      if (h.phase==='offer') {
        give(s || { reach:0, speed:.5, side:0 });
        return;
      }
      if (!s) { patience.fumble(); return; }
      send(s,h.at);
    }
  }
  // A first free roll is an invitation. It isn't an ask, a pass or a game.
  function give(s) {
    flight = { ...s, start:Math.min(.75,s.reach), drift:0 };
    change('give'); travel();
    sfx.play('shop_roll');
  }
  function send(s,started) {
    const day = today(), who = state.who;
    state.pass++;
    // No claim about speech or social ability. A go is a physical roll only.
    book.goes = go(book.goes, { problem:who, started, day, reach:s.reach, help:shown ? 'shown' : 'none' });
    shown=false;
    passTo(book,who,state.pass,day); put();
    const from=caught||view.near, distance = Math.hypot(from.x-view.far.x,from.y-view.far.y);
    flight = { ...s, start:Math.min(.75,s.reach), from:caught, drift:s.side/distance,
      funny:s.speed>.95 || state.pass===PASSES };
    caught=null;
    change('send'); travel();
    sfx.play('shop_roll');
  }
  function highFive() {
    if (state.phase!=='five') return;
    change('done');
    const travel = Math.min(root.clientHeight,root.clientWidth)*.04;
    for (const [friend,offset] of [[view.child,-travel],[view.point(state.who),travel]]) {
      move(friend,[{translate:offset+'px 0'},{translate:'0 -5px', offset:.65},{translate:'0 0'}],320);
    }
    sfx.play('paw_squeeze');
    speak('green_praise');
  }
  function finish(here) {
    change('five');
    if (here) {
      const ball = view.toy.getBoundingClientRect();
      const dx = here.x-ball.x-ball.width/2, dy=here.y-ball.y-ball.height/2;
      move(view.toy,[{translate:dx+'px '+dy+'px'},{translate:'0 0'}],320);
    }
  }
  function rollOver() {
    // Puppy nudges the ball away, then lets it run all the way to her.
    const t = clamp((age-370)/1180,0,1);
    const {near:a,far:b,size} = view;
    const u = t * (1.73-.73*t), dx = a.x-b.x, dy = a.y-b.y;
    const arc = Math.sin(Math.PI*t)*.067;
    if (!calm) view.roll(b.x+dx*u-dy*arc, b.y+dy*u+dx*arc, -u*Math.hypot(dx,dy)*2/size);
    if (!calm && t<1) return;
    if (state.intro) change('offer');
    else {
      change('accept');
      speak('green_join',state.who);
    }
  }
  // Both halves of the roll run on the foreground clock. Spin follows the
  // distance on the ground. The friend has a turn of their own in between.
  function travel() {
    const { far:b, size:D } = view;
    const back=state.phase==='return', a=back ? view.near : flight.from || view.near;
    const dx=b.x-a.x, dy=b.y-a.y, length=Math.hypot(dx,dy);
    const f=flight, t=clamp(age/(back ? 1080 : (1-f.start)*(1220-440*f.speed)+160),0,1);
    const eased=t*(1.57-.57*t);
    const progress = back ? 1-eased : f.start+(1-f.start)*eased;
    const curve = back ? f.bend : f.drift;
    const bend = Math.sin(t*Math.PI)*curve;
    view.roll(clamp(a.x+dx*progress+dy*bend,D/2,root.clientWidth-D/2),
      clamp(a.y+dy*progress-dx*bend,D/2,root.clientHeight-D/2),progress*length*2/D);
    if (t<1) return;
    if (state.phase==='give') {
      approach(state.who);
      return;
    }
    if (back) {
      if (state.pass >= PASSES) finish();
      else change('ball');
    } else {
      change('catch'); view.roll(b.x,b.y,length*2/D);
      view.look(state.who,f.funny?'laugh':'reach');
      if (f.funny) {
        // A hard push runs up a paw, tips the friend back and lands on
        // their nose before it falls. A gentle one stays on the grass.
        const head = view.point(state.who), height = head.offsetHeight;
        const dx = head.offsetLeft+head.offsetWidth/2-b.x;
        const dy = head.offsetTop+height*.32-b.y;
        const tip = 'translate('+dx+'px,'+dy+'px)';
        move(view.toy,[{transform:'none'}, {transform:tip,offset:.36},
          {transform:tip,offset:.65}, {transform:'none'}],860);
        move(view.point(state.who),[{transform:'none'},{transform:'rotate(19deg)'},{transform:'none'}],580);
        sfx.play('giggle');
      }
    }
  }
  function tick() {
    if (stopped) return;
    frame=requestAnimationFrame(tick);
    const dt=clock(false,!enabled());
    if (!dt) return;
    age+=dt;
    if (held) {
      held.ms+=dt;
      if (held.phase==='wave') {
        view.hold(clamp(held.ms/TRY,0,1));
        if (held.ms>=TRY) ask();
      }
      return;
    }
    if (state.phase==='reply') {
      if (!asked && age>=modelAt) { asked=true; speak('green_ask'); age=0; }
      if (!silent) age=0;
      if (asked && age>=TAKE_TURN) respond();
    } else if (state.phase==='no') {
      if (!silent) age=0;
      if (age>=TAKE_TURN) later();
    } else if (state.phase==='later' && silent) change('walk');
    else if (state.phase==='join') {
      view.runIn(age);
      if (age>=1000) change('incoming');
    }
    else if (state.phase==='incoming') rollOver();
    else if (state.phase==='accept' && silent) change('ball');
    else if (['send','give','return'].includes(state.phase)) travel();
    else if (state.phase==='catch' && age>=(flight.funny?950:660)) {
      // A familiar friend tries a wider return once they've played together.
      const swing = Math.min(.23,.04+.01*(book.games||0));
      flight.bend = (state.pass%2 ? -1 : 1)*swing;
      view.look(state.who,'reach'); change('return'); travel();
    } else if (state.phase==='five') {
      // The offered paw also meets hers when she watches without tapping.
      if (age>=TAKE_TURN) highFive();
    } else if (state.phase==='done') {
      if (!silent) age=0;
      if (age>=1600) close();
    }
    else if (['walk','wave','offer','ball'].includes(state.phase) &&
      patience.tick(dt,state.phase+state.pass,!silent)) {
      view.showMove();
      if (!calm && state.phase==='ball' && !shown) {
        shown=true;
        if (book.game?.phase==='ball') {
          book.game = { ...book.game, help:'shown' };
          put();
        }
      }
    }
  }
  function cancel() {
    held=null; caught=null;
    if (flight) flight.from=null;
    view.hush(); view.layout();
    if (state.phase==='catch') view.roll(view.far.x,view.far.y);
  }
  const resize=new ResizeObserver(cancel);
  resize.observe(root);
  function close() {
    if (stopped) return;
    stopped=true;
    cancelAnimationFrame(frame); resize.disconnect(); mute.destroy?.(); voice.leave();
    document.removeEventListener('visibilitychange',cancel);
    root.remove();
    const i=home._offs.indexOf(close);
    if (i>=0 && home._alive) home._offs.splice(i,1);
  }
  home._offs.push(close);
  document.addEventListener('visibilitychange',cancel);
  back.addEventListener('click',close);
  root.addEventListener('cancel',close);
  root.addEventListener('keydown',e=>{if (e.key==='Escape') close();});
  root.addEventListener('click',e => {
    if (e.detail || e.pointerType || !enabled()) return;
    const b = e.target.closest('button');
    if (!b || b.disabled || b===back || b===mute) return;
    if (state.phase==='five') highFive();
    else if (b.dataset.friend) approach(b.dataset.friend);
    else if (state.phase==='wave' && (b===view.hi || b===view.child)) ask();
    else if (state.phase==='offer' && b===view.toy) give({ reach:0, speed:.5, side:0 });
  });
  root.addEventListener('pointerdown',down);
  root.addEventListener('pointermove',drag);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) root.addEventListener(type,lift);
  for (const type of ['pointerdown','pointermove','pointerup','pointercancel','click']) root.addEventListener(type,e=>e.stopPropagation());
  voice.newStep(); setUp(); frame=requestAnimationFrame(tick);
}
