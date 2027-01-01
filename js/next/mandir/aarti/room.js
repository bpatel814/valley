import music from '../../../audio/music.js';
import sfx from '../../../audio/sfx.js';
import speech from '../../../audio/speech.js';
import db from '../../../state/db.js';
import settings from '../../../state/settings.js';
import { today } from '../../../state/session.js';
import { MANDIR_KEY, loadPuja, mandirDays } from '../../../state/mandir.js';
import { AGARBATTI } from '../../../world/mandir-scene.js';
import { nextMurti } from '../../../world/mandir-puja.js';
import { lightTrace, rejoinArc } from '../../../world/aarti-path.js';
import router from '../../../world/router.js';
import * as voice from '../../voice.js';
import { paperTaps } from '../../paper-tap.js';
import { idleClock, NOTICE, QUIET, TAKE_TURN, TRY } from '../../timing.js';
import { completeAarti, openAartiSave } from './save.js';
import { WHYS, resumeAarti, position, inRoom, sweep, roundAtEnd, take } from './puja.js';
import { altar, image, button, art, prop } from './altar.js';
import { singing } from './sing.js';

const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
const mid = el => {
  const b = el.getBoundingClientRect();
  return { x:b.left+b.width/2, y:b.top+b.height/2 };
};
const near = (p, el, margin=0) => {
  const b = el.getBoundingClientRect();
  return p.x >= b.left-margin && p.x <= b.right+margin && p.y >= b.top-margin && p.y <= b.bottom+margin;
};
const at = e => ({ x:e.clientX, y:e.clientY });
const quiet = () => settings.get().reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
const animate = (el, frames, duration) => !quiet() && el.animate?.(frames, { duration, easing:'ease-in-out' });
const tilt = el => animate(el, [{ rotate:'0deg' },{ rotate:'-6deg' },{ rotate:'3deg' },{ rotate:'0deg' }], 530);

export function openMandir(host, onBack, { from, after, pending, waiting } = {}) {
  const ui = altar(host, router.registered().includes('bridge-story'));
  const { stage, back, diya, thali, incense, flower, prasad, ba, dada, hands, box, light, murtis } = ui;
  const previous = music.currentLayer();
  music.layer('mandir');
  if (from?.width) {
    const r = stage.getBoundingClientRect();
    animate(stage, [{clipPath:'inset('+[from.top-r.top,r.right-from.right,r.bottom-from.bottom,from.left-r.left].join('px ')+'px round 18px)'},{clipPath:'inset(0px)'}], 490);
  }
  const now = idleClock();
  let p, old, song, book, closed = false, busy = false, held, idle = 0, guide = 0, helped = false;
  let noticed = false, missed = false, nudged = false, asked = false, half = false, lastSave = 0, nextTurn = 0;
  let why, waitForWhy = 0, readyToSay = false, invitation;
  const timers = new Set(), cooldown = new Map();
  const later = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); if (!closed) fn(); }, ms);
    timers.add(id);
  };
  const active = () => !closed && !busy && !!p && p.stage !== 'done';
  const ready = () => !closed && !busy && !!p;
  const allow = (name, gap) => {
    const t = performance.now(), before = cooldown.get(name) ?? -Infinity;
    cooldown.set(name,t);
    return t - before > gap;
  };
  function blocked() {
    if (closed) return;
    busy = false;
    p = null;
    ui.status.textContent = 'Please reopen the game to keep saving.';
    back.classList.add('is-waiting');
  }
  function keep() {
    if (!active()) return;
    lastSave = performance.now();
    void book.save(p).catch(blocked);
  }
  function explain(event) {
    if (p.why || !(event === why || (why === 'adult' && event === 'diya'))) return;
    p.why = why;
    readyToSay = true;
    waitForWhy = old.done ? TAKE_TURN : 0;
  }
  function sound(id) { if (speech.kind !== 'song') sfx.play(id); }
  function show() {
    const lit = p.lit.includes('diya'), burning = p.lit.includes('agarbatti');
    const offer = p.stage === 'offer', done = p.stage === 'done';
    stage.dataset.step = done ? 'done' : offer ? 'give' : lit ? 'aarti' : 'diya';
    stage.dataset.circles = p.circles;
    stage.dataset.gave = p.gave.join(',');
    stage.classList.toggle('mandir-is-lit', lit);
    stage.classList.toggle('mandir-incense', burning && !done && !(offer && p.gave.length === 2));
    stage.classList.toggle('mandir-complete', done);
    const change = (el, src) => { if (el.getAttribute('src') !== src) el.src = src; };
    change(diya.firstChild, prop(lit ? 'diya-lit' : 'diya'));
    change(thali.firstChild, prop(lit ? 'thali' : 'thali-unlit'));
    change(ui.sticks, burning ? AGARBATTI.lit : AGARBATTI.sticks);
    for (const el of [flower, incense, diya, thali]) el.hidden = done;
    murtis.ganpati.layer.classList.toggle('is-warm', p.circles >= 1);
    murtis.hanuman.layer.classList.toggle('is-warm', p.circles >= 2);
    for (const who of ['ba','dada']) {
      const given = p.gave.includes(who);
      ui.person(who, offer ? given ? 'aarti-take' : 'receive' : who === 'dada' && !done ? 'bell' : 'namaste');
      ui[who].classList.toggle('is-waiting', offer && !given);
      ui[who].setAttribute('aria-label', offer && !given ? 'Bring the flame to '+who : who === 'ba' ? 'Ba' : 'Dada and the bell');
    }
    hands.hidden = !offer || p.gave.length !== 2;
    stage.classList.toggle('aarti-for-me', !hands.hidden);
    thali.classList.toggle('is-waiting', lit && !offer && !held);
    if (done) {
      stage.dataset.done = p.turn;
      prasad.classList.add('is-ready');
      box?.classList.add('is-ready');
      prasad.setAttribute('aria-label','Share prasad with everyone');
      change(prasad.firstChild, art+'next/rangoli/plate.webp');
      for (const x of [38,24,52]) {
        const sweet = image(art+'next/rangoli/ladoo.webp','ladoo');
        sweet.style.setProperty('--across',x+'%');
        prasad.append(sweet);
      }
    }
  }
  function movePlate(point, rest = false) {
    const r = stage.getBoundingClientRect(), w = thali.offsetWidth, h = thali.offsetHeight;
    const x = Math.max(w*.48, Math.min(point.x-r.left,r.width-w*.48));
    const y = Math.max(h*.55, Math.min(point.y-r.top,r.height-h*.55-12));
    p.plate = position({x,y}, r);
    thali.style.left = p.plate.x*100+'%';
    thali.style.setProperty('--plate-y',p.plate.y*100+'%');
    if (rest) stage.classList.remove('mandir-circling');
  }
  function lightDiya() {
    if (!active() || p.lit.includes('diya')) return;
    p.lit.push('diya');
    explain('diya');
    sound('mandir_wick');
    show();
    light.shareFlame(false, mid(diya));
    keep();
  }
  function glow(id) {
    const { layer, painting } = murtis[id];
    layer.classList.add('mandir-answer');
    painting.src = ui.look.bless[id];
    later(() => { layer.classList.remove('mandir-answer'); painting.src = ui.look.murti[id]; }, 1700);
  }
  function chant(id) {
    if (!ready() || !allow('chant',20000)) return;
    glow(id);
    if (!speech.isSpeaking()) void voice.answer('mandir_'+id);
  }
  function bell() {
    if (!allow('bell',850)) return;
    sound('mandir_bell');
    tilt(dada.firstChild);
    if (!p.bell && active()) {
      p.bell = true;
      for (const id of Object.keys(murtis)) glow(id);
      explain('bell');
      keep();
    }
  }
  function bloom(id, fresh) {
    const item = image(prop('flower'), 'mandir-offered');
    if (fresh) item.dataset.fresh = '1';
    murtis[id].feet.append(item);
  }
  function offerFlower(id) {
    if (!active() || !allow('flower',480)) return;
    id ||= nextMurti(p.flowers);
    const n = p.flowers[id] || 0;
    if (n >= 3) return;
    p.flowers[id] = n+1;
    if (!n) p.offered.push(id);
    bloom(id,true);
    glow(id); explain(id);
    sound('mandir_petals');
    keep();
  }
  function sweet(id) {
    if (!active() || !allow('sweet',600)) return;
    if (!p.bhog.length || murtis[id]) {
      if (!murtis[id]) id = 'ganpati';
      if (p.bhog.includes(id)) return;
      p.bhog.push(id);
      murtis[id].feet.append(image(prop('modak'), 'mandir-bhog'));
      glow(id); explain('sweet');
      prasad.setAttribute('aria-label', 'Share with Ba and Dada');
    } else {
      const who = id || ['ba','dada'].find(w => !p.shared.includes(w));
      if (!who || p.shared.includes(who)) return;
      p.shared.push(who);
      animate(ui[who], [{scale:'1'},{scale:'1.04'},{scale:'1'}],500);
      sound('munch');
    }
    keep();
  }
  function lightSticks() {
    if (!active() || !allow('incense',850)) return;
    if (!p.lit.includes('diya')) { tilt(diya); void voice.hint('mandir_diya'); return; }
    if (p.lit.includes('agarbatti')) return;
    const a = mid(incense), b = mid(diya);
    animate(ui.sticks, [{translate:'0 0'}, {translate:(b.x-a.x)+'px '+(b.y-a.y+incense.offsetHeight*.32)+'px'}, {translate:'0 0'}], 750);
    p.lit.push('agarbatti');
    sound('mandir_agarbatti');
    show(); keep();
  }
  function goBack() { if (!held && !busy) onBack(); }
  // As after drawing, a touch browser can omit the very next click after
  // circling. Share the guarded tap fallback for the non-draggable targets.
  const taps = { get busy() { return !ready() || !!held; } };
  paperTaps(stage, () => taps, '.mandir-ba,.mandir-dada,.mandir-hands,.mandir-murti,.mandir-back,.mandir-box');
  back.addEventListener('click', goBack);
  box?.addEventListener('click', () => {
    if (ready() && !held && !router.isMoving()) void router.go('bridge-story', { from:'mandir' });
  });
  for (const [id,{ hit }] of Object.entries(murtis)) hit.addEventListener('click', () => { if (!held) chant(id); });
  ba.addEventListener('click', () => {
    if (!active() || held) return;
    if (p.stage === 'offer') give('ba');
    else if (allow('ask',3000)) {
      if (p.lit.length) guideOnce();
      else tilt(diya);
    }
  });
  dada.addEventListener('click', () => {
    if (!active() || held) return;
    if (p.stage === 'offer') give('dada');
    else bell();
  });
  hands.addEventListener('click', () => { if (active() && !held) give('rayna'); });

  function give(who) {
    if (!active() || !take(p,who)) return;
    p.arc = [];
    const target = who === 'rayna' ? hands : ui[who];
    const dest = mid(target);
    idle = 0;
    light.shareFlame(true, dest);
    if (who === 'rayna') {
      animate(hands, [{translate:'-50% 0'}, {translate:'-50% -45px'}], 480);
      void finish(false);
      return;
    }
    const r = stage.getBoundingClientRect();
    movePlate({x:r.left+r.width*.5, y:r.top+r.height*(p.gave.length===2 ? .60 : .72)}, true);
    show(); keep();
    void voice.answer(who === 'ba' ? 'mandir_done' : 'mandir_jai_dada');
  }
  function guest() {
    const pair = [['haathi-walk','haathi-bow'],['mushak','mushak-ah'],['mor-walk','mor-dance'],['vaanar-sit','vaanar-cheeks']][(p.turn-1)%4];
    const visit = button('guest', 'Who came to see us?', prop(pair[0]));
    visit.addEventListener('click', () => { visit.firstChild.src = prop(pair[1]); }, { once:true });
    stage.append(visit);
  }
  async function finish(settled) {
    if (!active() || p.circles < 2 || held) return;
    p.settled = settled;
    hands.hidden = true;
    p.day = today();
    busy = true;
    try {
      const done = await completeAarti(p);
      if (closed) return;
      p = done.today;
      ui.days(done.old.days, done.flowers);
      stage.dispatchEvent(new CustomEvent('puja-finished', { detail:{ turn:p.turn, trail:p.trail, state:done.state } }));
      busy = false;
      show();
      if (!settled) {
        guest();
        await song.rest(); // their line ends before Ba speaks
        if (!closed && !readyToSay) void voice.answer('mandir_prasad');
      }
    } catch { blocked(); }
  }

  // Keep a short arc in room coordinates, normalize only for the save.
  // Starting from the plate itself can always reconnect a previous grip.
  function local(pt, r) { return { x:pt.x-r.left, y:pt.y-r.top }; }
  function begin(e, el) {
    if (!ready() || held || e.button > 0 || (e.pointerType === 'touch' && Math.max(e.width, e.height)>70)) return;
    if (p.stage === 'done' && el !== prasad) return;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch {}
    const r = stage.getBoundingClientRect(), start = at(e), first = local(start,r);
    const path = el === thali && p.stage === 'circle' && p.arc.length ? rejoinArc({path:p.arc.map(pt => inRoom(pt,r)),at:0}, first,0,Math.min(r.width,r.height)) : [first];
    held = { el, id:e.pointerId, start, r, path, moved:false, before:p.circles };
    idle = 0;
    if (el !== thali) clearGuide();
  }
  function move(e) {
    if (!held || held.id !== e.pointerId || !active()) return;
    const {el, path, r, start} = held;
    const pt = at(e);
    if (!held.moved && dist(pt,start) < 6) return;
    if (!held.moved) {
      clearGuide();
      if (el === thali) nextTurn = 0;
    }
    held.moved = true;
    // A swipe across the wick is enough, even if the browser drops the click.
    if (el === diya) { lightDiya(); return; }
    el.classList.add('is-held');
    if (el !== thali) {
      el.style.translate = (pt.x-start.x)+'px '+(pt.y-start.y)+'px';
      return;
    }
    lightDiya();
    stage.classList.add('mandir-circling');
    movePlate(pt);
    if (p.gave.length) return;
    const q = local(pt,r);
    if (dist(q,path.at(-1)) < 4.5) return;
    path.push(q);
    if (path.length > 300) path.splice(0,50);
    const round = roundAtEnd(path);
    if (round) {
      if (!p.trail.length) p.trail = lightTrace(round);
      p.circles++;
      half = true;
      path.splice(0,path.length-1);
      if (p.circles === 2) { p.stage = 'offer'; explain('circles'); }
      show();
    } else if (!half && sweep(path) >= .5) half = true;
    if (half && !p.gave.length) song.arm();
    p.arc = path.map(pt => position(pt,r));
    if (round || performance.now()-lastSave > 450) keep();
  }
  function end(e, cancelled) {
    if (!held || held.id !== e.pointerId) return;
    const {el, moved, before} = held;
    el.classList.remove('is-held');
    el.style.removeProperty('translate');
    held = null;
    stage.classList.remove('mandir-circling');
    song?.pause();
    idle = 0;
    if (!ready()) return;
    const pt = at(e);
    if (p.stage === 'done') { if (!cancelled && el === prasad && !moved) after?.(); return; }
    if (el === thali) {
      if (cancelled) { if (moved) keep(); return; }
      if (moved && p.stage === 'offer') {
        const who = !hands.hidden && near(pt,hands,48) ? 'rayna' : ['ba','dada'].find(w => !p.gave.includes(w) && near(pt,ui[w],56));
        if (who) { give(who); return; }
      } else if (!moved) tapThali();
      if (moved) keep();
      if (before === 0 && p.circles === 1) {
        // Let her light land first. A continuous second turn needs no help.
        missed = false;
        thali.classList.add('is-waiting');
        nextTurn = TRY;
      }
      if (before === p.circles && moved && p.circles < 2) {
        missed = true; noticed = false;
        if (helped) thali.classList.add('is-waiting');
      }
      return;
    }
    if (cancelled) return;
    if (el === diya) { lightDiya(); return; }
    const id = Object.keys(murtis).find(id => near(pt,murtis[id].hit,22));
    if (el === incense && (!moved || near(pt,diya,50))) lightSticks();
    if (el === flower && (!moved || id)) offerFlower(id);
    if (el === prasad) {
      const who = moved && (id || ['ba','dada'].find(w => near(pt,ui[w],28)));
      if (!moved || who) sweet(who);
    }
  }
  stage.addEventListener('pointerdown', () => { voice.handDown(); idle = 0; }, {capture:true});
  for (const el of [diya, thali, incense, flower, prasad]) {
    el.addEventListener('pointerdown', e => begin(e,el));
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', e => end(e,false));
    el.addEventListener('pointercancel', e => end(e,true));
    el.addEventListener('lostpointercapture', e => end(e,true));
    el.addEventListener('click', e => {
      if (e.detail || !ready() || held) return;
      if (el === prasad) { if (p.stage === 'done') after?.(); else sweet(); }
      else if (el === diya) lightDiya();
      else if (el === flower) offerFlower();
      else if (el === incense) lightSticks();
      else tapThali();
    });
  }
  function interrupt() { if (held) end({pointerId:held.id},true); }
  function visibility() { if (document.hidden) interrupt(); }
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('resize', interrupt);
  window.addEventListener('pagehide', interrupt);
  function clearGuide() {
    invitation?.cancel();
    invitation = null;
    guide = 0;
    stage.classList.remove('mandir-show-circle');
  }
  function tapThali() {
    if (!allow('tilt',800) || guide > 0) return;
    if (p.stage !== 'circle') { tilt(thali.firstChild); return; }
    guideOnce();
    invitation = animate(thali.firstChild, [
      { transform:'none' }, { transform:'translateY(-12%) rotate(-7deg)', offset:.22 },
      { transform:'translateY(-5%) rotate(2deg)', offset:.72 }, { transform:'none' },
    ], 760) || null;
  }
  function guideOnce() {
    nextTurn = 0;
    guide = 4100;
    helped = true;
    stage.classList.add('mandir-show-circle');
  }
  const tick = setInterval(() => {
    const dt = now(!!document.querySelector('[role=dialog],.play-entry-cover'));
    if (!ready() || !dt) return;
    if (guide > 0 && (guide-=dt) <= 0) clearGuide();
    if (held) return;
    if (readyToSay && !speech.isSpeaking()) {
      waitForWhy -= dt;
      if (waitForWhy <= 0) {
        readyToSay = false;
        // Ba's adult line already explains who can light a real lamp.
        void voice.answer('aarti_why_'+p.why);
      }
    }
    if (p.stage === 'done') return;
    idle += dt;
    if (p.stage === 'offer') {
      if (!hands.hidden && !asked && !speech.isSpeaking()) { asked = true; void voice.answer('mandir_aarti_you'); }
      if (idle > 8000 && !nudged) {
        nudged = true;
        const target = !hands.hidden ? hands : p.gave.includes('ba') ? dada : ba;
        animate(target,[{scale:'1'},{scale:'1.08'},{scale:'1'}],960);
      }
      if (idle >= 20000) void finish(true);
    } else if (p.lit.length) {
      if (nextTurn && idle >= nextTurn) guideOnce();
      if (missed && !noticed && idle >= NOTICE) {
        noticed = true;
        animate(ba,[{rotate:'0deg'},{rotate:'4deg'},{rotate:'0deg'}],950);
      }
      if (!helped && idle >= QUIET) {
        guideOnce();
        if (!old.done && !p.circles) void voice.hint('mandir_aarti');
      }
    }
  }, 120);
  async function start() {
    const [entry, record, blooms] = await Promise.all([openAartiSave(),loadPuja(),db.getStrict('kv', MANDIR_KEY)]);
    if (closed) return;
    book = entry;
    const save = entry.saved;
    old = record;
    song = singing(today());
    ui.days(old.days, mandirDays(blooms));
    p = resumeAarti(save,old,today());
    why = WHYS[old.done % WHYS.length];
    if (pending?.(old.done) || waiting?.()) {
      const turn = waiting?.() || old.done;
      const completed = save.today?.turn === turn && save.today?.stage === 'done' ? save.today : {};
      p = { ...p, ...completed, stage:'done', turn, circles:Math.max(2,completed.circles||0), lit:completed.lit || ['diya'] };
    }
    for (const id of p.offered) for (let i=0; i<p.flowers[id]; i++) bloom(id,false);
    for (const id of p.bhog) murtis[id].feet.append(image(prop('modak'),'mandir-bhog'));
    show();
    if (p.stage === 'circle' && p.circles === 1) nextTurn = NOTICE;
    if (p.plate && active()) {
      const r = stage.getBoundingClientRect();
      movePlate({ x:r.left+p.plate.x*r.width, y:r.top+p.plate.y*r.height },true);
      ui.fitRug();
    }
    if (!p.lit.length && active()) void voice.hint('mandir_diya');
    stage.dataset.ready = 'yes';
  }
  void start().catch(blocked);
  return {
    holding: () => !!held || busy,
    settling: () => busy,
    close() {
      if (closed) return;
      interrupt();
      closed = true;
      clearInterval(tick);
      for (const id of timers) clearTimeout(id);
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('resize',interrupt);
      window.removeEventListener('pagehide',interrupt);
      song?.close();
      voice.leave();
      music.layer(previous);
      ui.close();
    }
  };
}
