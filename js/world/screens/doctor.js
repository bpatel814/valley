import router, { homeButton, muteButton } from '../router.js';
import progress from '../../state/progress.js';
import speech from '../../audio/speech.js';
import sfx from '../../audio/sfx.js';
import settings from '../../state/settings.js';
import bus from '../bus.js';
import { PATIENTS, TOOLS, doctorHistory, patientsFor, extraFor } from '../../data/doctor.js';

const asset = (id) => 'assets/art/final/doctor/' + id + '.webp';
function node(tag, cls, host) {
  const el = document.createElement(tag);
  el.className = cls;
  host?.append(el);
  return el;
}
function picture(id, cls, host) {
  const im = node('img', cls, host);
  im.src = asset(id);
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

let clinic = null;
function open(host) {
  style();
  const root = node('section', 'doctor-room', host);
  root.setAttribute('aria-label', 'Doctor Rayna’s pretend clinic');
  picture('room', 'doctor-backdrop', root);
  const rayna = node('div', 'doctor-rayna', root);
  rayna.setAttribute('role', 'img');
  rayna.setAttribute('aria-label', 'Doctor Rayna in her pink coat and round glasses');
  for (const pose of ['welcome', 'listen', 'joy']) {
    picture('rayna-' + pose, 'doctor-rayna-' + pose, rayna);
  }
  const board = control('doctor-wall', 'Look at the thank-you drawings', root);
  const wallCards = node('span', 'doctor-wall-cards', board);
  const waiting = node('div', 'doctor-waiting', root);
  const patient = control('doctor-patient', 'Visit patient', root);
  const actor = picture('bear-poorly', 'doctor-actor', patient);
  const target = node('span', 'doctor-spot', patient);
  target.setAttribute('aria-hidden', 'true');
  const dressing = picture('bandage', 'doctor-dressing', patient);
  dressing.hidden = true;
  const reaction = node('span', 'doctor-reaction', patient);
  const needs = node('div', 'doctor-needs', root);
  needs.setAttribute('aria-hidden', 'true');
  const tools = node('div', 'doctor-tools', root);
  tools.setAttribute('role', 'group');
  tools.setAttribute('aria-label', 'Pretend care tools');
  const note = node('div', 'doctor-announcement', root);
  note.setAttribute('aria-live', 'polite');
  const cardViewer = node('div', 'doctor-viewer', root);
  cardViewer.hidden = true;
  const dismiss = control('doctor-close', 'Put the thank-you picture back', cardViewer);
  const viewed = picture('card-bear', 'doctor-view-card', dismiss);
  const stamp = picture('bandage', 'doctor-paper-stamp', dismiss);
  const older = control('doctor-older', 'See another thank-you picture', cardViewer);
  const arrow = node('img', '', older);
  arrow.src = 'assets/art/final/ui/arrow_right.webp';
  arrow.alt = '';
  const home = homeButton(),
    mute = muteButton();
  host.append(home, mute);
  let alive = true,
    person,
    history,
    order,
    appointment = '',
    selected = '',
    firstTool = '',
    extra = [],
    count = 0,
    needed = 2,
    well = false,
    saving = false,
    pointer = null,
    hintTimer = 0,
    temperatureTimer = 0,
    feedbackTimer = 0,
    overlay = null;
  const say = (id) => {
    speech.cancel();
    void speech.say(id);
  };
  const sayStatus = (text) => {
    note.textContent = text;
  };
  const engaged = () => bus.emit('play:engaged', { screen: 'doctor' });
  function cancelHint() {
    clearTimeout(hintTimer);
    tools.querySelector('[data-hint]')?.removeAttribute('data-hint');
  }
  function prompt() {
    cancelHint();
    if (well || cardViewer.hidden === false) return;
    hintTimer = setTimeout(() => {
      if (!alive || document.hidden || pointer || well) return;
      if (!selected) {
        const recommended = count && needed === 3 ? extra[0] : person.tool;
        tools.querySelector('[data-tool="' + recommended + '"]').dataset.hint = 'true';
      } else target.classList.add('is-shown');
    }, 4600);
  }
  function updateWall() {
    history = doctorHistory(progress.get().journey);
    wallCards.replaceChildren();
    for (const [i, row] of history.slice(-6).entries()) {
      const card = picture('card-' + row.key, 'doctor-wall-card', wallCards);
      card.dataset.index = String(Math.max(0, history.length - 6) + i);
    }
    board.dataset.cards = String(history.length);
    board.disabled = history.length === 0;
    board.setAttribute('aria-label', 'Open the thank-you wall, ' + history.length + ' pictures');
  }
  function showCard(row) {
    if (pointer || saving) return;
    cancelHint();
    const id = row.key;
    viewed.src = asset('card-' + id);
    stamp.hidden = !row.tool;
    if (row.tool) stamp.src = asset(row.tool);
    viewed.alt = 'A crayon thank-you from ' + PATIENTS.find((p) => p.id === id).name;
    cardViewer.hidden = false;
    older.hidden = history.length < 2;
    dismiss.focus({ preventScroll: true });
    sfx.play('place');
  }
  let wallIndex = 0;
  board.addEventListener('click', (event) => {
    if (!history.length) return;
    wallIndex =
      event.target.dataset.index === undefined ? history.length - 1 : Number(event.target.dataset.index);
    showCard(history[wallIndex]);
  });
  older.addEventListener('click', () => {
    wallIndex = (wallIndex + history.length - 1) % history.length;
    showCard(history[wallIndex]);
  });
  dismiss.addEventListener('click', () => {
    cardViewer.hidden = true;
    board.focus({ preventScroll: true });
    prompt();
  });
  function choose(next) {
    person = next;
    well = false;
    saving = false;
    count = 0;
    selected = '';
    firstTool = '';
    extra = extraFor(person, history);
    appointment = 'doctor-' + (globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random());
    needed = history.length >= 4 ? 3 : 2;
    rayna.dataset.pose = 'welcome';
    root.dataset.patient = person.id;
    root.dataset.phase = 'exam';
    root.dataset.care = '0';
    root.dataset.needs = String(needed);
    root.classList.toggle('doctor-wriggle', history.length >= 3 && history.length % 2 === 1);
    patient.dataset.family = String(['dada', 'daddy'].includes(person.id));
    patient.setAttribute('aria-label', 'Care for ' + person.name);
    const image = new Image();
    image.onload = () => {
      if (alive && next === person)
        patient.style.setProperty('--patient-ratio', image.naturalWidth + '/' + image.naturalHeight);
    };
    image.src = asset(person.id + '-poorly');
    actor.src = image.src;
    dressing.hidden = true;
    reaction.replaceChildren();
    target.className = 'doctor-spot';
    target.style.left = person.spot[0] + '%';
    target.style.top = person.spot[1] + '%';
    needs.replaceChildren();
    picture(person.tool, 'doctor-need', needs);
    if (needed === 3) picture(extra[0], 'doctor-need', needs);
    for (const btn of tools.children) {
      btn.setAttribute('aria-pressed', 'false');
      btn.disabled = false;
    }
    updateWaiting();
    const arrival = sfx.familyCue(person.id, null);
    if (arrival) sfx.play(arrival);
    sayStatus(person.name + ' is ready for a check-up.');
    say('doctor_' + person.id);
    prompt();
  }
  function updateWaiting() {
    order = patientsFor(history).filter((p) => p !== person);
    waiting.replaceChildren();
    if (!well && history.length < 2) return;
    const seats = history.length >= 2 ? 2 : 1;
    for (const next of order.slice(0, seats)) {
      const b = control('doctor-chair', 'See ' + next.name + ' next', waiting);
      b.dataset.patient = next.id;
      picture(next.id + '-poorly', 'doctor-wait-friend', b);
      b.disabled = !!count && !well;
      b.addEventListener('click', () => {
        if (!pointer && !saving && (well || count === 0)) {
          engaged();
          choose(next);
        }
      });
    }
  }
  function select(id) {
    if (well || saving || !cardViewer.hidden) return;
    selected = id;
    rayna.dataset.pose = 'listen';
    cancelHint();
    target.classList.add('is-shown');
    for (const b of tools.children) b.setAttribute('aria-pressed', String(b.dataset.tool === id));
    root.dataset.tool = id;
    sayStatus(TOOLS[id].label + '. Touch ' + person.name + '.');
    sfx.play('tap');
    prompt();
  }
  function showResponse(id, x, y) {
    clearTimeout(feedbackTimer);
    reaction.replaceChildren();
    if (id === 'bandage') {
      dressing.hidden = false;
      dressing.style.left = person.spot[0] + '%';
      dressing.style.top = person.spot[1] + '%';
      if (Number.isFinite(x) && Number.isFinite(y)) {
        const mark = target.getBoundingClientRect();
        const dx = x - mark.left - mark.width / 2,
          dy = y - mark.top - mark.height / 2;
        const precise = Math.hypot(dx, dy) < Math.max(28, patient.clientWidth * 0.15);
        dressing.dataset.placement = precise ? 'steady' : 'guided';
        if (!settings.get().reducedMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          dressing.animate?.(
            precise
              ? [{ scale: 1.16 }, { scale: 1 }]
              : [{ translate: dx + 'px ' + dy + 'px' }, { translate: '0 0' }],
            { duration: precise ? 250 : 440, easing: 'ease-out' },
          );
        }
      }
    }
    const item = picture(id === 'stethoscope' ? 'chestpiece' : id, 'doctor-effect', reaction);
    reaction.dataset.tool = id;
    feedbackTimer = setTimeout(() => {
      if (alive && item.isConnected) {
        reaction.replaceChildren();
        if (well) dressing.hidden = true;
      }
    }, 1050);
  }
  async function finish() {
    if (saving || well) return;
    saving = true;
    cancelHint();
    root.dataset.phase = 'thank-you';
    // One completed appointment lives in the same saved journey as its ornament.
    // The wall derives from that one row, including after backup and restore.
    try {
      await progress.recordPlay('doctor', person.id + '~' + firstTool, appointment);
    } catch {
      if (alive) {
        saving = false;
        count = needed - 1;
        root.dataset.phase = 'exam';
        sayStatus('Touch your friend to finish the check-up.');
      }
      return;
    }
    if (!alive) return;
    saving = false;
    well = true;
    rayna.dataset.pose = 'joy';
    updateWall();
    actor.src = asset(person.id + '-well');
    root.classList.remove('doctor-wriggle');
    target.classList.remove('is-shown');
    needs.replaceChildren();
    picture('card-' + person.id, 'doctor-need-card', needs);
    patient.setAttribute('aria-label', 'See the thank-you from ' + person.name);
    actor.classList.remove('is-well');
    void actor.offsetWidth;
    actor.classList.add('is-well');
    for (const b of tools.children) b.disabled = true;
    updateWaiting();
    sfx.play(person.sound);
    say('doctor_thanks');
    sayStatus(person.name + ' feels better and drew you a picture.');
  }
  function care(id, x, y) {
    if (!id || saving || well || !cardViewer.hidden) return;
    rayna.dataset.pose = 'listen';
    firstTool ||= id;
    engaged();
    cancelHint();
    count++;
    root.dataset.care = String(count);
    showResponse(id, x, y);
    target.classList.remove('is-shown');
    sfx.play(TOOLS[id].sound);
    sayStatus(TOOLS[id].label + ' for ' + person.name + '.');
    if (count >= needed) {
      void finish();
      return;
    }
    needs.firstElementChild?.classList.add('is-done');
    if (needed === 3 && count === 1) say(extra[1]);
    selected = '';
    for (const b of tools.children) b.setAttribute('aria-pressed', 'false');
    updateWaiting();
    prompt();
  }
  function endPointer(cancel = false) {
    if (!pointer) return null;
    const held = pointer;
    pointer = null;
    clearTimeout(temperatureTimer);
    try {
      held.el.releasePointerCapture(held.id);
    } catch {}
    overlay?.remove();
    overlay = null;
    root.classList.remove('is-taking-temperature');
    if (cancel) prompt();
    return held;
  }
  function down(e, id, el) {
    if (pointer || saving || well || !e.isPrimary || e.button > 0 || !cardViewer.hidden) return;
    if (id) select(id);
    else if (!selected) {
      select(person.tool);
      say('doctor_tools');
    }
    pointer = {
      id: e.pointerId,
      el,
      tool: selected,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    };
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}
    if (selected === 'thermometer') {
      root.classList.add('is-taking-temperature');
      temperatureTimer = setTimeout(() => {
        if (pointer && alive) {
          pointer.ready = true;
          sfx.play('tap');
        }
      }, 450);
    }
    e.preventDefault();
  }
  function move(e) {
    if (e.pointerId !== pointer?.id) return;
    if (!pointer.moved && Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) < 9) return;
    pointer.moved = true;
    if (!overlay) overlay = picture(pointer.tool, 'doctor-dragged', root);
    const r = root.getBoundingClientRect();
    overlay.style.left = e.clientX - r.left + 'px';
    overlay.style.top = e.clientY - r.top + 'px';
  }
  function up(e) {
    if (e.pointerId !== pointer?.id) return;
    const held = endPointer(),
      box = patient.getBoundingClientRect();
    const over =
      e.clientX >= box.left - 24 &&
      e.clientX <= box.right + 24 &&
      e.clientY >= box.top - 24 &&
      e.clientY <= box.bottom + 24;
    if (held.tool === 'thermometer' && !held.ready) {
      say('doctor_hold');
      prompt();
      return;
    }
    if (held.el === patient || over || (held.tool === 'thermometer' && held.ready)) {
      care(held.tool, e.clientX, e.clientY);
      return;
    }
    prompt();
  }
  function bind(el, id) {
    el.addEventListener('pointerdown', (e) => down(e, id, el));
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', (e) => {
      if (e.pointerId === pointer?.id) endPointer(true);
    });
    el.addEventListener('lostpointercapture', (e) => {
      if (e.pointerId === pointer?.id) endPointer(true);
    });
  }
  for (const [id, item] of Object.entries(TOOLS)) {
    const b = control('doctor-tool', item.label, tools);
    b.dataset.tool = id;
    picture(id, '', b);
    bind(b, id);
    b.addEventListener('click', (e) => {
      if (e.detail === 0 && !e.pointerType) select(id);
    });
  }
  let patientWasWell = false;
  patient.addEventListener('pointerdown', () => {
    patientWasWell = well;
  });
  bind(patient, null);
  const releaseGesture = () => endPointer(true);
  const visibility = () => {
    if (document.hidden) releaseGesture();
  };
  window.addEventListener('blur', releaseGesture);
  document.addEventListener('visibilitychange', visibility);
  patient.addEventListener('click', (e) => {
    const keyboard = e.detail === 0 && !e.pointerType;
    if (well) {
      if (patientWasWell || keyboard) {
        wallIndex = history.length - 1;
        showCard(history[wallIndex]);
      }
      return;
    }
    if (keyboard) care(selected || person.tool);
  });
  updateWall();
  choose(patientsFor(history)[0]);
  return {
    busy: () => saving || !!pointer,
    back() {
      if (!cardViewer.hidden) dismiss.click();
      else if (!saving && !pointer) void router.go('map', {}, { dir: 'right' });
    },
    close() {
      alive = false;
      window.removeEventListener('blur', releaseGesture);
      document.removeEventListener('visibilitychange', visibility);
      endPointer(true);
      clearTimeout(hintTimer);
      clearTimeout(feedbackTimer);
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
