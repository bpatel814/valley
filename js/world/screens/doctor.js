// Doctor Rayna's clinic. A line of friends waits; each gets a check-up in order
// (listen to the heart and tap along with it, hold the thermometer until it
// beeps, then choose what helps what is wrong). Hearts from friends she helped
// by her own choice bring new friends and tools over days. Data and rules are
// in js/data/doctor.js.
import router, { homeButton, muteButton } from '../router.js';
import { paintArrow, paintClose } from '../way-back.js';
import progress from '../../state/progress.js';
import speech from '../../audio/speech.js';
import sfx from '../../audio/sfx.js';
import settings from '../../state/settings.js';
import db from '../../state/db.js';
import bus from '../bus.js';
import {
  PATIENTS, TOOLS, PROBLEMS, BY_ID, GOALS, DOCTOR_KEY, STEP_TOOL, STEP_PROMPT, HEART_LINE,
  doctorHistory, cleanDoctor, freshDoctor, planLine, addHearts, nextGoal, stepLadder,
  careFor, ruleFor, toolsFor, stepsFor, poseFor, wellFor, hasCard, artPath, tempoOf,
  beatPlan, judgeBeatTap, holdPlan,
} from '../../data/doctor.js';

function node(tag, cls, host) {
  const el = document.createElement(tag);
  el.className = cls;
  host?.append(el);
  return el;
}
function picture(id, cls, host) {
  const im = node('img', cls, host);
  im.src = artPath(id);
  im.alt = '';
  im.draggable = false;
  return im;
}
function control(cls, label, host) {
  const b = node('button', cls, host);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  return b;
}
function style() {
  if (document.querySelector('link[data-doctor-css]')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = new URL('../../../css/doctor.css', import.meta.url).href;
  l.dataset.doctorCss = '1';
  document.head.append(l);
}
const still = () => settings.get().reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
const restart = (el, cls) => {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
};
const lineOf = (entry) => BY_ID[entry.id].problems[entry.problem].line;

let clinic = null;
function open(host) {
  style();
  const root = node('section', 'doctor-room', host);
  root.setAttribute('aria-label', 'Doctor Rayna’s pretend clinic');
  root.dataset.phase = 'loading';
  picture('room', 'doctor-backdrop', root);
  // Doctor Rayna herself: a tap makes her hop and say what to do next.
  const rayna = control('doctor-rayna', 'Doctor Rayna: what do we do now?', root);
  for (const pose of ['welcome', 'listen', 'joy']) picture('rayna-' + pose, 'doctor-rayna-' + pose, rayna);
  rayna.dataset.pose = 'welcome';

  // The thank-you wall (her saved cards) and, under it, what she is saving hearts for.
  const board = control('doctor-wall', 'Look at the thank-you drawings', root);
  const wallCards = node('span', 'doctor-wall-cards', board);
  const goalBox = control('doctor-goal', 'What the hearts will bring', root);
  const goalArt = node('img', 'doctor-goal-art', goalBox);
  goalArt.alt = '';
  const goalSlots = node('span', 'doctor-goal-slots', goalBox);
  goalBox.hidden = true;

  // The line of friends waiting, as round portraits along the top.
  const lineBox = node('div', 'doctor-line', root);
  lineBox.setAttribute('role', 'group');
  lineBox.setAttribute('aria-label', 'Friends waiting to see the doctor');

  // The patient on the bench and everything that happens on them.
  const patient = control('doctor-patient', 'Patient', root);
  const actor = node('img', 'doctor-actor', patient);
  actor.alt = '';
  actor.draggable = false;
  const target = node('span', 'doctor-spot', patient);
  const dressing = node('img', 'doctor-dressing', patient);
  dressing.alt = '';
  dressing.hidden = true;
  const chest = picture('chestpiece', 'doctor-chest', patient);
  chest.hidden = true;
  const therm = node('span', 'doctor-therm', patient);
  picture('thermometer', 'doctor-therm-art', therm);
  const thermFill = node('span', 'doctor-therm-fill', therm);
  node('span', 'doctor-therm-bar', thermFill);
  therm.hidden = true;
  const ear = node('img', 'doctor-ear', patient);
  ear.alt = '';
  ear.hidden = true;
  const reaction = node('span', 'doctor-reaction', patient);
  const beats = node('span', 'doctor-beats', patient);
  beats.setAttribute('aria-hidden', 'true');
  const needs = node('div', 'doctor-needs', root);
  needs.setAttribute('aria-hidden', 'true');

  const tools = node('div', 'doctor-tools', root);
  tools.setAttribute('role', 'group');
  tools.setAttribute('aria-label', 'Doctor tools');
  const closingBox = node('div', 'doctor-closing', root);
  closingBox.hidden = true;
  const note = node('div', 'doctor-announcement', root);
  note.setAttribute('aria-live', 'polite');

  const cardViewer = node('div', 'doctor-viewer', root);
  cardViewer.hidden = true;
  const dismiss = control('doctor-close', 'Put the thank-you picture back', cardViewer);
  const viewed = node('img', 'doctor-view-card', dismiss);
  viewed.alt = '';
  const stamp = picture('bandage', 'doctor-paper-stamp', dismiss);
  const older = paintArrow(control('doctor-older', 'See another thank-you picture', cardViewer), 'next');
  // Dec 11: the picture also has the family's close cross on its top-right corner
  // (tapping the picture itself still puts it back).
  const putBack = paintClose(control('doctor-put-back', 'Put the thank-you picture back', cardViewer));
  putBack.addEventListener('click', () => dismiss.click());
  const home = homeButton(),
    mute = muteButton();
  host.append(home, mute);

  let alive = true,
    saved = freshDoctor(),
    history = [],
    cur = null,
    gen = 0,
    grab = null,
    press = null,
    raf = 0,
    beatTimer = 0,
    pendingNext = null,
    wallIndex = 0,
    talkId = 0,
    lastShow = 0;
  const timers = new Set();
  // A timer that belongs to the patient (or closing) it was set for.
  function later(fn, ms) {
    const g = gen;
    const id = setTimeout(() => {
      timers.delete(id);
      if (alive && g === gen) fn();
    }, ms);
    timers.add(id);
    return id;
  }
  function clearTimers() {
    for (const id of timers) clearTimeout(id);
    timers.clear();
    clearTimeout(beatTimer);
    cancelAnimationFrame(raf);
  }
  let lastTalk = 0,
    lastActivity = performance.now();
  async function talk(...keys) {
    const my = ++talkId;
    lastTalk = performance.now();
    for (const key of keys.filter(Boolean)) {
      if (!alive || my !== talkId) return;
      await speech.say(key);
    }
  }
  const hush = () => {
    talkId++;
    speech.cancel();
  };
  const status = (text) => (note.textContent = text);
  const engaged = () => bus.emit('play:engaged', { screen: 'doctor' });
  let saving = Promise.resolve();
  function save() {
    const copy = JSON.parse(JSON.stringify(saved));
    saving = saving.then(() => db.put('kv', DOCTOR_KEY, copy)).catch(() => {});
    return saving;
  }

  // ---------------------------------------------------------------- the wall
  function cardOf(id) {
    const p = BY_ID[id];
    return hasCard(p) ? 'card-' + id : wellFor(p);
  }
  function updateWall() {
    history = doctorHistory(progress.get().journey);
    wallCards.replaceChildren();
    for (const [i, row] of history.slice(-6).entries()) {
      const card = picture(cardOf(row.key), 'doctor-wall-card', wallCards);
      card.classList.toggle('is-pose', !hasCard(BY_ID[row.key]));
      card.dataset.index = String(Math.max(0, history.length - 6) + i);
    }
    board.dataset.cards = String(history.length);
    board.disabled = history.length === 0;
    board.setAttribute('aria-label', 'Open the thank-you wall, ' + history.length + ' pictures');
  }
  function showCard(row) {
    if (grab || press || !row) return;
    viewed.src = artPath(cardOf(row.key));
    dismiss.classList.toggle('is-pose', !hasCard(BY_ID[row.key]));
    stamp.hidden = !row.tool;
    if (row.tool) stamp.src = artPath(row.tool);
    viewed.alt = 'A crayon thank-you from ' + BY_ID[row.key].name;
    cardViewer.hidden = false;
    older.hidden = history.length < 2;
    dismiss.focus({ preventScroll: true });
    sfx.play('place');
  }
  board.addEventListener('click', (event) => {
    if (!history.length) return;
    wallIndex = event.target.dataset.index === undefined ? history.length - 1 : Number(event.target.dataset.index);
    showCard(history[wallIndex]);
  });
  older.addEventListener('click', () => {
    wallIndex = (wallIndex + history.length - 1) % history.length;
    showCard(history[wallIndex]);
  });
  dismiss.addEventListener('click', () => {
    cardViewer.hidden = true;
    board.focus({ preventScroll: true });
    if (pendingNext) {
      const go = pendingNext;
      pendingNext = null;
      later(go, 900);
    }
  });

  // ---------------------------------------------------------------- the goal
  function renderGoal(filled = saved.hearts, g = nextGoal(saved)) {
    goalBox.hidden = !g;
    if (!g) return null;
    goalArt.src = artPath(g.art);
    goalBox.dataset.kind = g.kind;
    goalBox.dataset.goal = g.id;
    goalSlots.replaceChildren();
    goalSlots.style.setProperty('--cols', String(g.cost <= 6 ? g.cost : Math.ceil(g.cost / 2)));
    for (let i = 0; i < g.cost; i++) {
      const h = node('img', 'doctor-goal-heart', goalSlots);
      h.src = 'assets/art/final/ui/heart.webp';
      h.alt = '';
      h.classList.toggle('is-empty', i >= filled);
    }
    goalBox.setAttribute('aria-label', 'Hearts saved: ' + Math.min(filled, g.cost) + ' of ' + g.cost);
    return g;
  }
  goalBox.addEventListener('click', () => {
    const g = nextGoal(saved);
    if (!g || root.dataset.phase === 'closing') return;
    restart(goalBox, 'is-told');
    talk(g.kind === 'friend' ? 'doctor_goal_friend' : 'doctor_goal_tool');
  });

  // ---------------------------------------------------------------- the line
  function renderLine() {
    const v = saved.visit;
    lineBox.replaceChildren();
    if (!v) return;
    v.line.forEach((entry, i) => {
      const p = BY_ID[entry.id];
      const state = i < v.done ? 'well' : i === v.done && root.dataset.phase !== 'closing' ? 'now' : 'waiting';
      const face = control('doctor-face', p.name + (state === 'well' ? ', all better' : state === 'now' ? ', with the doctor' : ', waiting'), lineBox);
      face.dataset.state = state;
      face.style.setProperty('--fx', p.face[0] + '%');
      face.style.setProperty('--fy', p.face[1] + '%');
      face.style.setProperty('--z', String(p.face[2]));
      // The portrait is a background of the round button itself, so the whole picture she
      // sees is the target (an <img> zoomed inside it reached past the circle).
      const pic = node('span', 'doctor-face-pic', face);
      const src = artPath(state === 'well' ? wellFor(p) : poseFor(p, entry.problem));
      const im = new Image();
      im.onload = () => {
        const [fx, fy, z] = [p.face[0] / 100, p.face[1] / 100, p.face[2]];
        const a = im.naturalHeight / im.naturalWidth;
        const pos = (f, s) => (s === 1 ? 50 : ((0.5 - f * s) / (1 - s)) * 100);
        pic.style.backgroundImage = 'url("' + src + '")';
        pic.style.backgroundSize = z * 100 + '% auto';
        pic.style.backgroundPosition = pos(fx, z).toFixed(2) + '% ' + pos(fy, z * a).toFixed(2) + '%';
      };
      im.src = src;
      if (state === 'well' && v.hearts[i]) {
        const h = node('img', 'doctor-face-heart', face);
        h.src = 'assets/art/final/ui/heart.webp';
        h.alt = '';
      }
      face.addEventListener('click', () => {
        if (pendingNext && i === v.done) {
          const go = pendingNext;
          pendingNext = null;
          go();
        } else {
          restart(face, 'is-told');
          sfx.play('tap');
        }
      });
    });
  }

  // ---------------------------------------------------------------- the tray
  let glowing = '';
  function glow(id) {
    glowing = id;
    for (const b of tools.children) b.toggleAttribute('data-hint', b.dataset.tool === id);
  }
  function renderTray() {
    tools.replaceChildren();
    for (const id of toolsFor(saved.unlocked)) {
      const b = control('doctor-tool', TOOLS[id].label, tools);
      b.dataset.tool = id;
      picture(id, '', b);
      b.addEventListener('pointerdown', (e) => grabTool(e, id, b));
      b.addEventListener('pointermove', moveGrab);
      b.addEventListener('pointerup', dropGrab);
      b.addEventListener('pointercancel', cancelGrab);
      b.addEventListener('lostpointercapture', cancelGrab);
      b.addEventListener('click', (e) => {
        if (e.detail === 0 && !e.pointerType) use(id);
      });
    }
    tools.style.setProperty('--n', String(tools.children.length));
    if (glowing) glow(glowing);
  }

  // ---------------------------------------------------------------- a patient arrives
  function placeAt(el, [x, y]) {
    el.style.left = x + '%';
    el.style.top = y + '%';
  }
  function setActor(id) {
    const src = artPath(id);
    const image = new Image();
    image.onload = () => {
      if (alive && actor.src === image.src) patient.style.setProperty('--patient-ratio', image.naturalWidth + '/' + image.naturalHeight);
    };
    image.src = src;
    actor.src = image.src;
  }
  function arrive(entry, step = 'heart') {
    gen++;
    clearTimers();
    pendingNext = null;
    const p = BY_ID[entry.id];
    const steps = stepsFor(saved.unlocked);
    cur = {
      entry, p, problem: entry.problem, steps, i: Math.max(0, steps.indexOf(step)),
      care: careFor(entry.problem, saved.unlocked), hints: 0, wrong: 0, idleHelped: false, mode: null,
      acted: false, beat: null, hold: null, beatResult: null, holdResult: null, tool: '',
      appointment: 'doctor-' + (globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random()),
    };
    root.dataset.phase = 'exam';
    root.dataset.patient = p.id;
    root.dataset.problem = cur.problem;
    root.dataset.show = PROBLEMS[cur.problem].show;
    patient.dataset.family = String(!!p.family);
    patient.setAttribute('aria-label', p.name);
    setActor(poseFor(p, cur.problem));
    actor.classList.remove('is-well', 'is-nope', 'is-sneeze');
    dressing.hidden = true;
    chest.hidden = true;
    therm.hidden = true;
    ear.hidden = true;
    reaction.replaceChildren();
    beats.replaceChildren();
    needs.replaceChildren();
    target.className = 'doctor-spot';
    const spot = p.problems[cur.problem].spot;
    target.hidden = !spot;
    if (spot) placeAt(target, spot);
    placeAt(chest, p.chest);
    placeAt(therm, p.arm);
    rayna.dataset.pose = 'welcome';
    root.classList.remove('is-beat-help');
    glow('');
    renderLine();
    for (const b of tools.children) b.disabled = false;
    const arrival = sfx.familyCue(p.id, null);
    if (arrival) sfx.play(arrival);
    status(p.name + ' is here for a check-up.');
    problemLoop();
    startStep(lineOf(entry));
  }

  // What is wrong keeps showing until it is helped: sneezes every few seconds,
  // teeth chattering, the owie's ring glowing in the help step.
  function problemLoop() {
    const show = PROBLEMS[cur.problem].show;
    let gap = show === 'sneeze' ? 6500 : 7000;
    const tick = () => {
      if (!cur || cur.mode === 'cured' || root.dataset.phase !== 'exam') return;
      if (cur.mode !== 'beating' && !press) {
        if (show === 'sneeze') sneeze();
        else if (show === 'shiver') sfx.play('doctor_chatter');
      }
      // Further apart the longer she leaves it, so a pause is not filled with noise.
      gap = Math.min(gap * 1.35, 30000);
      later(tick, gap);
    };
    later(tick, show === 'sneeze' ? 4200 : 3000);
  }
  function sneeze(voice = !speech.isSpeaking()) {
    if (!still()) restart(actor, 'is-sneeze');
    if (voice) void speech.say('doctor_achoo');
  }
  function reShow(say = true) {
    const now = performance.now();
    if (now - lastShow < 1500) return;
    lastShow = now;
    const show = PROBLEMS[cur.problem].show;
    if (show === 'sneeze') sneeze(false);
    else if (show === 'shiver') sfx.play('doctor_chatter');
    else restart(target, 'is-shown');
    if (say) talk(lineOf(cur.entry));
  }

  // ---------------------------------------------------------------- the check-up, in order
  function startStep(intro) {
    const step = cur.steps[cur.i];
    cur.mode = step === 'help' ? 'help' : null;
    cur.acted = false;
    cur.nudged = false;
    root.dataset.step = step;
    saved.visit.step = step;
    void save();
    glow('');
    if (step === 'help') return startHelp(intro);
    rayna.dataset.pose = 'listen';
    const level = saved.order.level;
    const prompt = level >= 2 ? (cur.i === 0 ? 'doctor_what_first' : 'doctor_what_next') : STEP_PROMPT[step];
    talk(intro, prompt);
    status(TOOLS[STEP_TOOL[step]].label + '.');
    const mine = cur.i;
    if (level === 0) later(() => cur.i === mine && cur.mode === null && glow(STEP_TOOL[step]), intro ? 1600 : 300);
    later(() => {
      if (cur.acted || cur.mode !== null || cur.i !== mine) return;
      if (level > 0) cur.hints++;
      glow(STEP_TOOL[step]);
      talk(STEP_PROMPT[step]);
    }, level === 0 ? 12000 : level === 1 ? 7000 : 9000);
  }
  function nextStep(intro) {
    cur.i++;
    later(() => startStep(intro), 350);
  }
  function wrongOrder(id) {
    const step = cur.steps[cur.i];
    if (saved.order.level > 0) cur.hints++;
    nudge(id);
    glow(STEP_TOOL[step]);
    talk(STEP_PROMPT[step]);
  }
  function nudge(id) {
    const b = tools.querySelector('[data-tool="' + id + '"]');
    if (b) restart(b, 'is-nudged');
  }

  // Step: the heart. She taps along with this patient's own heartbeat.
  function startBeats() {
    const plan = beatPlan(saved.beat.level);
    cur.mode = 'beating';
    chest.hidden = false;
    restart(chest, 'is-on');
    beats.replaceChildren();
    for (let i = 0; i < plan.count; i++) {
      const h = node('img', 'doctor-beat-slot', beats);
      h.src = 'assets/art/final/stickers/draw_heart.webp';
      h.alt = '';
    }
    const ioi = cur.p.beat;
    cur.beat = { plan, ioi, times: [], credited: new Set(), filled: 0, lastTap: -Infinity, n: 0, misses: 0, said: false, auto: false, next: performance.now() + 700 };
    status('Tap along with ' + cur.p.name + '’s heartbeat.');
    const g = gen;
    const beat = () => {
      if (!alive || g !== gen || cur.mode !== 'beating') return;
      const B = cur.beat;
      B.times.push(performance.now());
      B.n++;
      sfx.play('doctor_beat');
      restart(chest, 'is-beat');
      if (B.auto) fillBeat(B.times.length - 1);
      if (!B.said && B.n >= B.plan.helpAfter && B.filled === 0) {
        B.said = true;
        root.classList.add('is-beat-help');
        talk('doctor_tap_heart');
      }
      if (!B.auto && B.n >= B.plan.autoAfter && B.filled < B.plan.count) B.auto = true;
      if (B.filled >= B.plan.count) return;
      // The next beat is one gap after this one sounded, so a late timer never squeezes the rhythm.
      B.next = B.times.at(-1) + B.ioi;
      beatTimer = setTimeout(beat, Math.max(0, B.next - performance.now()));
    };
    beatTimer = setTimeout(beat, 700);
  }
  function fillBeat(index) {
    const B = cur.beat;
    if (B.credited.has(index) || B.filled >= B.plan.count) return;
    B.credited.add(index);
    const slot = beats.children[B.filled];
    B.filled++;
    slot?.classList.add('is-full');
    sfx.play('doctor_note' + Math.min(5, B.filled));
    if (B.filled >= B.plan.count) finishBeats();
  }
  function beatTap(t) {
    const B = cur.beat;
    const index = judgeBeatTap({ t, beats: B.times, next: B.next, ioi: B.ioi, plan: B.plan, credited: B.credited, lastTap: B.lastTap });
    B.lastTap = t;
    if (index >= 0) fillBeat(index);
    else {
      B.misses++;
      restart(chest, 'is-tap');
      if (!B.said && B.misses >= 4) {
        B.said = true;
        root.classList.add('is-beat-help');
        talk('doctor_tap_heart');
      }
    }
  }
  function finishBeats() {
    const B = cur.beat;
    cur.mode = 'heard';
    clearTimeout(beatTimer);
    root.classList.remove('is-beat-help');
    cur.beatResult = B.auto ? 'auto' : 'self';
    const clean = !B.auto && B.n <= B.plan.count + 4;
    saved.beat = stepLadder(saved.beat, clean, B.auto);
    restart(beats, 'is-done');
    later(() => {
      chest.hidden = true;
      beats.replaceChildren();
      nextStep(HEART_LINE[tempoOf(cur.p)]);
    }, 900);
  }

  // Step: the temperature. Holding fills it; taps fill it slowly; nothing is refused.
  function startTemp() {
    cur.mode = 'holding';
    const plan = holdPlan(saved.hold.level);
    cur.hold = { plan, fill: 0, taps: 0, presses: 0, said: false, t: 0, ticks: 0 };
    therm.hidden = false;
    therm.style.setProperty('--fill', '0');
    restart(therm, 'is-on');
    status('Hold the thermometer still.');
    if (saved.hold.level === 0) {
      cur.hold.said = true;
      talk('doctor_keep_holding');
    }
    later(() => {
      if (cur.mode === 'holding' && !press && cur.hold.fill === 0 && !cur.hold.said) {
        cur.hold.said = true;
        restart(therm, 'is-told');
        talk('doctor_keep_holding');
      }
    }, 4500);
  }
  function startPress(e, el) {
    press = { id: e.pointerId, el, t0: performance.now() };
    cur.hold.presses++;
    cur.hold.t = press.t0;
    therm.classList.add('is-pressed');
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}
    const tick = () => {
      if (!press || !cur || cur.mode !== 'holding') return;
      const now = performance.now();
      addFill((now - cur.hold.t) / cur.hold.plan.ms);
      cur.hold.t = now;
      if (cur.mode === 'holding') raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  function addFill(amount) {
    const H = cur.hold;
    H.fill = Math.min(1, H.fill + amount);
    therm.style.setProperty('--fill', H.fill.toFixed(3));
    const ticks = Math.floor(H.fill * 3);
    if (ticks > H.ticks && H.fill < 1) {
      H.ticks = ticks;
      sfx.play('tap');
    }
    if (H.fill >= 1) tempDone();
  }
  function endPress() {
    if (!press) return;
    const held = press;
    press = null;
    cancelAnimationFrame(raf);
    therm.classList.remove('is-pressed');
    try {
      held.el.releasePointerCapture(held.id);
    } catch {}
    if (!cur || cur.mode !== 'holding') return;
    const dur = performance.now() - held.t0;
    if (dur < 260) {
      cur.hold.taps++;
      addFill(cur.hold.plan.tap);
    } else if (!cur.hold.said) {
      cur.hold.said = true;
      talk('doctor_keep_holding');
    }
  }
  function tempDone() {
    const H = cur.hold;
    cur.mode = 'read';
    cancelAnimationFrame(raf);
    therm.classList.remove('is-pressed');
    restart(therm, 'is-done');
    sfx.play('doctor_beeps');
    cur.holdResult = H.presses <= 1 && H.taps === 0 ? 'held' : 'helped';
    saved.hold = stepLadder(saved.hold, cur.holdResult === 'held', H.taps >= 6);
    later(() => {
      therm.hidden = true;
      nextStep(PROBLEMS[cur.problem].reading || 'doctor_temp_ok');
    }, 1100);
  }

  // Step: the ears (once the ear light is in her clinic).
  function lookInEars() {
    cur.mode = 'looked';
    ear.src = artPath('earlight');
    ear.hidden = false;
    placeAt(ear, cur.p.ear);
    restart(ear, 'is-on');
    sfx.play('twinkle');
    later(() => {
      ear.hidden = true;
      nextStep('doctor_ears_ok');
    }, 1300);
  }

  // Step: help. She looks and listens, and chooses what helps.
  function startHelp(intro) {
    rayna.dataset.pose = 'listen';
    const key = cur.problem + ':' + cur.care;
    status('What will help ' + cur.p.name + '?');
    if (!saved.seen.includes(key)) {
      // The first time she meets this problem, the rule is said and the tool shown.
      cur.taught = true;
      saved.seen.push(key);
      void save();
      talk(intro, 'doctor_next_help', ruleFor(cur.problem, saved.unlocked));
      later(() => cur.mode === 'help' && glow(cur.care), intro ? 3600 : 2200);
    } else talk(intro, 'doctor_next_help');
    later(() => reShow(false), intro ? 2600 : 1400);
    const g = gen;
    later(() => {
      if (g !== gen || cur.mode !== 'help' || cur.acted) return;
      reShow();
    }, 9000);
    later(() => {
      if (g !== gen || cur.mode !== 'help' || glowing === cur.care) return;
      cur.idleHelped = true;
      glow(cur.care);
      talk(ruleFor(cur.problem, saved.unlocked));
    }, 20000);
  }
  function judge(id, x, y) {
    if (id === cur.care) return helped(id, x, y);
    cur.wrong++;
    actor.classList.remove('is-nope');
    if (!still()) restart(actor, 'is-nope');
    sfx.play('doctor_nope');
    const bounce = picture(id === 'stethoscope' ? 'chestpiece' : id, 'doctor-effect is-bounce', reaction);
    later(() => bounce.remove(), 900);
    nudge(id);
    if (cur.wrong === 1) {
      talk('doctor_not_that', lineOf(cur.entry));
      later(() => reShow(false), 900);
    } else {
      glow(cur.care);
      talk('doctor_not_that', ruleFor(cur.problem, saved.unlocked));
    }
    status('Not that one. ' + cur.p.name + ' still needs help.');
  }
  function helped(id, x, y) {
    cur.mode = 'cured';
    cur.tool = id;
    glow('');
    root.dataset.show = '';
    sfx.play(TOOLS[id].sound);
    const p = cur.p;
    if (id === 'bandage' || id === 'icepack') {
      const spot = p.problems[cur.problem].spot || p.chest;
      dressing.src = artPath(id);
      dressing.hidden = false;
      dressing.dataset.tool = id;
      placeAt(dressing, spot);
      target.classList.remove('is-shown');
      if (Number.isFinite(x) && Number.isFinite(y)) {
        const mark = target.getBoundingClientRect();
        const dx = x - mark.left - mark.width / 2,
          dy = y - mark.top - mark.height / 2;
        const precise = Math.hypot(dx, dy) < Math.max(28, patient.clientWidth * 0.15);
        dressing.dataset.placement = precise ? 'steady' : 'guided';
        if (!still()) {
          dressing.animate?.(
            precise ? [{ scale: 1.16 }, { scale: 1 }] : [{ translate: dx + 'px ' + dy + 'px' }, { translate: '0 0' }],
            { duration: precise ? 250 : 440, easing: 'ease-out' },
          );
        }
      }
    } else {
      reaction.dataset.tool = id;
      const fx = picture(id, 'doctor-effect is-help', reaction);
      fx.dataset.tool = id;
    }
    for (const b of tools.children) b.disabled = true;
    // She sees what she did for at least a moment, while the rule is said.
    const t0 = performance.now();
    talk(ruleFor(cur.problem, saved.unlocked)).then(() => later(() => cur.mode === 'cured' && well(), Math.max(200, 1500 - (performance.now() - t0))));
    later(() => cur.mode === 'cured' && well(), 3600);
  }

  // ---------------------------------------------------------------- all better
  async function well() {
    if (cur.mode !== 'cured') return;
    cur.mode = 'well';
    const entry = cur.entry,
      p = cur.p;
    root.dataset.phase = 'well';
    rayna.dataset.pose = 'joy';
    setActor(wellFor(p));
    reaction.replaceChildren();
    dressing.hidden = true;
    restart(actor, 'is-well');
    sfx.play(p.sound);
    needs.replaceChildren();
    const card = picture(cardOf(p.id), 'doctor-need-card', needs);
    card.classList.toggle('is-pose', !hasCard(p));
    talk('doctor_thanks');
    status(p.name + ' feels better and drew you a picture.');
    // What she did, for her ladders and for tomorrow.
    const heart = cur.wrong < 2 && !cur.idleHelped;
    saved.order = stepLadder(saved.order, cur.hints === 0, cur.hints >= 2);
    if (cur.wrong === 0 && !cur.idleHelped) saved.known[cur.problem] = (saved.known[cur.problem] || 0) + 1;
    saved.log = [...saved.log, { id: p.id, problem: cur.problem, first: cur.wrong === 0, helped: !heart, order: cur.hints === 0, beat: cur.beatResult || 'self', at: Date.now() }].slice(-12);
    saved.patients++;
    const v = saved.visit;
    v.hearts.push(heart);
    v.done++;
    v.step = 'heart';
    void save();
    renderLine();
    if (heart) {
      const face = lineBox.children[v.done - 1];
      if (face) restart(face, 'is-heart');
    }
    try {
      await progress.recordPlay('doctor', p.id + '~' + cur.tool, cur.appointment);
    } catch {}
    if (!alive) return;
    updateWall();
    const go = v.done < v.line.length ? () => arrive(v.line[v.done]) : () => closing();
    pendingNext = go;
    later(() => {
      if (pendingNext !== go || !cardViewer.hidden) return;
      pendingNext = null;
      go();
    }, v.done < v.line.length ? 3600 : 3000);
  }
  patient.addEventListener('click', (e) => {
    if (e.detail !== 0 || e.pointerType) return;
    // Keyboard: the same as a touch.
    if (root.dataset.phase === 'well' && history.length) showCard(history[history.length - 1]);
    else if (cur?.mode === 'beating') beatTap(performance.now());
    else if (cur?.mode === 'holding') addFill(cur.hold.plan.tap);
  });

  // ---------------------------------------------------------------- the end of a visit
  function closing() {
    gen++;
    clearTimers();
    const v = saved.visit;
    root.dataset.phase = 'closing';
    rayna.dataset.pose = 'joy';
    glow('');
    for (const b of tools.children) b.disabled = true;
    needs.replaceChildren();
    renderLine();
    const earned = v.hearts.filter(Boolean).length;
    const goal = nextGoal(saved);
    const before = saved.hearts;
    let arrived = null;
    if (!v.counted) {
      const out = addHearts(saved, earned);
      arrived = out.arrived;
      saved = { ...out.state, visit: { ...v, counted: true }, visits: saved.visits + 1 };
      void save();
    }
    // Everyone she helped, all better on the bench together.
    closingBox.replaceChildren();
    closingBox.hidden = false;
    const badges = [];
    v.line.forEach((entry, i) => {
      const p = BY_ID[entry.id];
      const spot = node('span', 'doctor-closing-friend', closingBox);
      spot.dataset.family = String(!!p.family);
      picture(wellFor(p), '', spot);
      if (v.hearts[i]) {
        const h = node('img', 'doctor-closing-heart', spot);
        h.src = 'assets/art/final/ui/heart.webp';
        h.alt = '';
        badges.push(h);
      }
    });
    sfx.play('doctor_allwell');
    status('Everyone feels better.');
    // The hearts count into what she was saving for before this visit's hearts were added.
    renderGoal(goal ? before : 0, goal);
    talk('doctor_all_better');
    // Then each heart is counted aloud into what she is saving for.
    let t = 2300;
    badges.forEach((h, i) => {
      later(() => {
        const slot = goal ? goalSlots.children[before + i] : null;
        fly(h, slot || goalBox);
        sfx.play('doctor_note' + Math.min(5, i + 1));
        void speech.say('digit_' + (i + 1));
        if (slot) later(() => slot.classList.remove('is-empty'), 520);
      }, t);
      t += 950;
    });
    if (arrived) {
      later(() => {
        renderGoalArrival(arrived);
      }, t + 400);
      t += 3600;
    }
    later(() => {
      closingBox.hidden = true;
      closingBox.replaceChildren();
      renderGoal();
      if (arrived?.kind === 'tool') renderTray();
      saved.visit = { line: planLine(saved, history), done: 0, hearts: [], step: 'heart', counted: false };
      void save();
      root.dataset.phase = 'next';
      renderLine();
      for (const face of lineBox.children) restart(face, 'is-arriving');
      talk('doctor_more_friends');
      const go = () => arrive(saved.visit.line[0]);
      pendingNext = go;
      later(() => {
        if (pendingNext === go && cardViewer.hidden) {
          pendingNext = null;
          go();
        }
      }, 3800);
    }, t + 900);
  }
  function fly(el, to) {
    const a = el.getBoundingClientRect(),
      r = root.getBoundingClientRect();
    let b = to.getBoundingClientRect();
    // Nothing to save for yet (waiting on new art): the heart floats up and away.
    if (!b.width) b = { left: a.left, top: a.top - 160, width: a.width * 0.5, height: a.height * 0.5 };
    const flyer = node('img', 'doctor-flying-heart', root);
    flyer.src = el.src;
    flyer.alt = '';
    flyer.style.left = a.left - r.left + 'px';
    flyer.style.top = a.top - r.top + 'px';
    flyer.style.width = a.width + 'px';
    el.style.visibility = 'hidden';
    const dx = b.left + b.width / 2 - (a.left + a.width / 2),
      dy = b.top + b.height / 2 - (a.top + a.height / 2),
      s = Math.max(0.3, Math.min(1, b.width / a.width));
    const anim = flyer.animate?.([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: to.getBoundingClientRect().width ? 1 : 0 }], { duration: still() ? 1 : 520, easing: 'ease-in-out', fill: 'forwards' });
    if (anim) anim.onfinish = () => flyer.remove();
    else flyer.remove();
  }
  function renderGoalArrival(goal) {
    goalBox.classList.add('is-arrived');
    goalArt.src = artPath(goal.art);
    sfx.play('twinkle');
    talk(goal.line);
    status(goal.kind === 'friend' ? BY_ID[goal.id]?.name + ' is coming to the clinic.' : 'Something new for the clinic.');
    later(() => goalBox.classList.remove('is-arrived'), 3300);
  }

  // ---------------------------------------------------------------- using a tool
  function canAct() {
    return alive && cur && root.dataset.phase === 'exam' && cardViewer.hidden;
  }
  function use(id, x, y) {
    if (!canAct()) return;
    engaged();
    cur.acted = true;
    const step = cur.steps[cur.i];
    const check = TOOLS[id].check;
    if (cur.mode === 'beating') {
      if (id !== 'stethoscope') talk('doctor_tap_heart');
      return;
    }
    if (cur.mode === 'holding') {
      if (id !== 'thermometer') talk('doctor_keep_holding');
      return;
    }
    if (cur.mode && cur.mode !== 'help') return; // between steps
    if (step !== 'help') {
      if (check !== step) return wrongOrder(id);
      // She knew what to do: the step's own prompt, if it has not started yet, is dropped.
      hush();
      glow('');
      sfx.play('place');
      if (step === 'heart') startBeats();
      else if (step === 'temp') startTemp();
      else if (step === 'ears') lookInEars();
      return;
    }
    if (!TOOLS[id].care) {
      nudge(id);
      talk('doctor_next_help');
      return;
    }
    judge(id, x, y);
  }

  // A tool from the tray: a tap uses it; a drag uses it where it is let go on the
  // patient. Holding the thermometer on the patient at the end of a drag counts.
  const overPatient = (x, y) => {
    const box = patient.getBoundingClientRect();
    return x >= box.left - 24 && x <= box.right + 24 && y >= box.top - 24 && y <= box.bottom + 24;
  };
  function grabTool(e, id, el) {
    if (grab || press || !e.isPrimary || e.button > 0 || !canAct() || el.disabled) return;
    grab = { id, el, pid: e.pointerId, x: e.clientX, y: e.clientY, moved: false, overlay: null, used: false };
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}
    sfx.play('tap');
    e.preventDefault();
  }
  function moveGrab(e) {
    if (!grab || e.pointerId !== grab.pid) return;
    if (!grab.moved && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 10) return;
    grab.moved = true;
    if (!grab.overlay) grab.overlay = picture(grab.id, 'doctor-dragged', root);
    const r = root.getBoundingClientRect();
    grab.overlay.style.left = e.clientX - r.left + 'px';
    grab.overlay.style.top = e.clientY - r.top + 'px';
    if (grab.id === 'thermometer' && !grab.used && cur?.steps[cur.i] === 'temp' && !cur.mode && overPatient(e.clientX, e.clientY)) {
      grab.used = true;
      use('thermometer');
      if (cur.mode === 'holding') {
        grab.overlay.hidden = true;
        startPress(e, grab.el);
      }
    }
  }
  function dropGrab(e) {
    if (!grab || e.pointerId !== grab.pid) return;
    const g = grab;
    grab = null;
    g.overlay?.remove();
    if (press && press.id === e.pointerId) return endPress();
    try {
      g.el.releasePointerCapture(g.pid);
    } catch {}
    if (g.used) return;
    if (!g.moved) return use(g.id);
    if (overPatient(e.clientX, e.clientY)) use(g.id, e.clientX, e.clientY);
  }
  function cancelGrab(e) {
    if (!grab || e.pointerId !== grab.pid) return;
    grab.overlay?.remove();
    grab = null;
    if (press && press.id === e.pointerId) endPress();
  }

  // Touching the patient: tapping along, holding the thermometer, or asking again.
  patient.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button > 0) return;
    if (root.dataset.phase === 'well') {
      if (history.length) {
        wallIndex = history.length - 1;
        showCard(history[wallIndex]);
      }
      return;
    }
    if (!canAct()) return;
    e.preventDefault();
    engaged();
    if (cur.mode === 'beating') return beatTap(performance.now());
    if (cur.mode === 'holding') {
      if (!press) startPress(e, patient);
      return;
    }
    if (cur.mode === 'help') return reShow();
    if (cur.mode === null) {
      // Asking the patient: the step's tool lights up, and is named again now and then.
      const step = cur.steps[cur.i];
      glow(STEP_TOOL[step]);
      const now = performance.now();
      if (now - lastShow > 4000) {
        lastShow = now;
        talk(STEP_PROMPT[step]);
      }
    }
  });
  const releasePatient = (e) => {
    if (press && press.id === e.pointerId && press.el === patient) endPress();
  };
  patient.addEventListener('pointerup', releasePatient);
  patient.addEventListener('pointercancel', releasePatient);
  patient.addEventListener('lostpointercapture', releasePatient);
  const releaseAll = () => {
    if (press) endPress();
    if (grab) {
      grab.overlay?.remove();
      grab = null;
    }
  };
  const visibility = () => document.hidden && releaseAll();
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', visibility);

  // ---------------------------------------------------------------- when she stops, or asks
  // What to do now, said once more: the step's tool lights, or the patient shows what is
  // wrong again. Tapping Doctor Rayna asks for it; a long pause gets it once per step.
  function guide() {
    if (!cur || root.dataset.phase !== 'exam' || !cardViewer.hidden) return false;
    const step = cur.steps[cur.i];
    if (cur.mode === null) {
      if (saved.order.level > 0 && glowing !== STEP_TOOL[step]) cur.hints++;
      glow(STEP_TOOL[step]);
      talk(STEP_PROMPT[step]);
    } else if (cur.mode === 'beating') {
      root.classList.add('is-beat-help');
      talk('doctor_tap_heart');
    } else if (cur.mode === 'holding') {
      restart(therm, 'is-told');
      talk('doctor_keep_holding');
    } else if (cur.mode === 'help') {
      reShow(false);
      talk(lineOf(cur.entry), 'doctor_next_help');
    } else return false;
    return true;
  }
  rayna.addEventListener('click', () => {
    lastActivity = performance.now();
    restart(rayna, 'is-told');
    const cue = sfx.familyCue('rayna', null);
    if (cue) sfx.play(cue);
    if (!speech.isSpeaking() && performance.now() - lastTalk > 1500) guide();
  });
  root.addEventListener('pointerdown', () => (lastActivity = performance.now()), true);
  const watch = setInterval(() => {
    if (!alive || !cur || cur.nudged || document.hidden) return;
    const now = performance.now();
    if (now - lastActivity < 15000 || now - lastTalk < 12000) return;
    if (guide()) {
      cur.nudged = true;
      restart(rayna, 'is-told');
    }
  }, 2000);

  // ---------------------------------------------------------------- opening
  (async () => {
    let raw = null;
    try {
      raw = await db.get('kv', DOCTOR_KEY);
    } catch {}
    if (!alive) return;
    saved = cleanDoctor(raw);
    updateWall();
    renderTray();
    renderGoal();
    const v = saved.visit;
    if (v && v.done >= v.line.length && !v.counted) return closing();
    if (!v || v.done >= v.line.length) {
      saved.visit = { line: planLine(saved, history), done: 0, hearts: [], step: 'heart', counted: false };
      void save();
    }
    arrive(saved.visit.line[saved.visit.done], saved.visit.step);
  })();

  return {
    busy: () => !!grab || !!press,
    back() {
      if (!cardViewer.hidden) dismiss.click();
      else if (!grab && !press) void router.go('map', {}, { dir: 'right' });
    },
    close() {
      alive = false;
      gen++;
      clearInterval(watch);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', visibility);
      releaseAll();
      clearTimers();
      speech.cancel();
      home.destroy?.();
      mute.destroy?.();
      host.replaceChildren();
    },
  };
}
export default {
  id: 'doctor',
  mount(host) {
    clinic = open(host);
  },
  unmount() {
    clinic?.close();
    clinic = null;
  },
  busy() {
    return !!clinic?.busy();
  },
  breakBusy() {
    return !!clinic?.busy();
  },
  beforeLeave() {
    return !clinic?.busy();
  },
  beforeBreak() {
    return !clinic?.busy();
  },
  onBack() {
    clinic?.back();
  },
};
