// A short listen during the exam. The doctor's own heart speeds and teaching
// steps still apply. Waiting is a rest, never a successful tap or a lost heart.
import { beatPlan, judgeBeatTap, stepLadder, HEART_LINE, tempoOf } from '../../data/doctor.js';
import { paintClose } from '../../world/way-back.js';
import session from '../../state/session.js';
import sfx from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import { make, press, pic } from '../kitten/pieces.js';

const notes = ['doctor_note1','doctor_note2','doctor_note3','doctor_note4','doctor_note5'];

// The edge of the bell needs clearance even at the height of the pulse.
// These are the chests on the current sitting and standing poses, in percent.
const BELL = {
  bear: [50, 69], kitty: [48, 71], kitten: [48, 65], chellar: [55, 66],
  daddy: [59, 55], dada: [52, 48], mama: [53, 53], caterpillar: [61, 77], pip: [50, 78],
};

export class Rhythm {
  constructor(ioi, skill, now) {
    this.ioi = ioi;
    this.skill = skill;
    this.plan = beatPlan(skill.level);
    this.filled = this.total = 0;
    this.begin(now);
  }
  begin(now) {
    this.beats = [];
    this.credited = new Set();
    this.lastTap = -Infinity;
    this.next = now + 500;
  }
  get done() { return this.filled === this.plan.count; }
  get quiet() { return this.next === Infinity; }
  rest() { this.next = Infinity; }
  sound(t) {
    if (this.done || t < this.next) return false;
    if (this.beats.length >= this.plan.autoAfter) {
      this.rest();
      return false;
    }
    this.beats.push(t);
    this.total++;
    this.next = t + this.ioi; // A late frame never shortens the next interval.
    return true;
  }
  tap(t) {
    if (this.done) return false;
    if (this.quiet) {
      this.begin(t);
      return false;
    }
    if (!this.beats.length) return false;
    const { beats, next, ioi, credited, lastTap, plan } = this;
    // Judge from the last touch, including misses. A drum roll cannot earn a
    // row of hearts even at Pip's quick tempo.
    this.lastTap = t;
    if (t - lastTap < ioi * .62) return false;
    const index = judgeBeatTap({ t, beats, next, ioi, plan, credited, lastTap });
    if (index < 0) return false;
    credited.add(index);
    this.filled++;
    return true;
  }
  result() {
    if (!this.done) return this.skill;
    return stepLadder(this.skill, this.total <= this.plan.count + 4, this.total >= this.plan.autoAfter);
  }
}

export class Listening {
  constructor(room) {
    this.room = room;
    this.rhythm = new Rhythm(room.friend.beat, room.save.beat, performance.now());
    const pulse = this.pulse = press('cl-pulse', 'Tap with ' + room.friend.name + '’s heartbeat');
    pulse.append(pic('doctor/chestpiece'));
    const [x, y] = BELL[room.who] || room.friend.chest;
    pulse.style.left = x + '%';
    pulse.style.top = y + '%';
    this.tube = make('canvas', 'cl-tube');
    this.tube.setAttribute('aria-hidden', 'true');
    room.body.append(this.tube, pulse);
    const row = this.row = press('cl-beats', 'Tap with the heartbeat');
    for (let i = 0; i < this.rhythm.plan.count; i++) row.append(pic('stickers/draw_heart', 'cl-slot'));
    const close = this.close = paintClose(press('cl-stow', 'Put the stethoscope away'));
    close.addEventListener('click', () => room.stopListening());
    room.root.append(row, close);
    for (const b of [pulse, row]) {
      b.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0) return;
        e.preventDefault();
        this.tap();
      });
      b.addEventListener('click', e => { if (!e.detail) this.tap(); });
    }
    this.visibility = () => { if (document.hidden) this.rest(); };
    document.addEventListener('visibilitychange', this.visibility);
    this.adjust();
  }
  // A little extra tubing between the painted end in her hand and the
  // chestpiece. Measure only the fitted picture, even on a very tall screen.
  adjust() {
    const { room, tube } = this;
    const a = room.box(room.rayna), b = room.box(room.body);
    const h = Math.min(a.h, a.w * 651 / 453), w = h * 453 / 651;
    const x = a.x + a.w * .54 + w * .433 - b.x, y = a.y + a.h - h * .573 - b.y;
    const endX = this.pulse.offsetLeft, endY = this.pulse.offsetTop;
    const below = Math.max(y, endY) + room.r * 1.1;
    const left = Math.min(x, endX) - 16, top = Math.min(y, endY) - 16;
    const width = Math.ceil(Math.abs(endX - x) + 32), height = Math.ceil(below - top + 16);
    Object.assign(tube.style, { left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px' });
    tube.width = width * room.k;
    tube.height = height * room.k;
    const g = tube.getContext('2d');
    g.scale(room.k, room.k);
    g.translate(-left, -top);
    g.lineCap = 'round';
    for (const [size, dy, color] of [[.146, 0, '#75203d'], [.11, 0, '#db215b'], [.066, -1, '#f65488'], [.02, -2, '#ffb5cd']]) {
      g.beginPath();
      g.moveTo(x, y + dy);
      g.bezierCurveTo(x + room.r * .12, below + dy, endX - room.r * .5, below + dy, endX, endY + dy);
      g.strokeStyle = color;
      g.lineWidth = room.r * size;
      g.stroke();
    }
  }
  get blocked() {
    return document.hidden || this.room.root.inert || this.room.host.inert || session.isBreakLocked() ||
      !!document.querySelector('.play-entry-cover, [role="dialog"], dialog[open]');
  }
  rest() {
    this.rhythm.rest();
    this.row.classList.add('is-resting');
    this.pulse.classList.remove('is-sounding');
    this.row.querySelector('.is-next')?.classList.remove('is-next');
  }
  step(t) {
    const { rhythm, room, pulse, row } = this;
    if (this.off && t >= this.off) {
      pulse.classList.remove('is-sounding');
      row.querySelector('.is-next')?.classList.remove('is-next');
      this.off = 0;
    }
    if (rhythm.quiet && !rhythm.done) return;
    if (this.blocked) {
      this.rest();
      return;
    }
    if (rhythm.done) {
      if (!this.heard && !speech.isSpeaking()) {
        this.heard = true;
        room.say(HEART_LINE[tempoOf(room.friend)]);
      }
      if (t >= this.finish) room.stopListening();
      return;
    }
    if (t - rhythm.next > 1000 && rhythm.total) this.rest();
    if (!rhythm.sound(t)) {
      if (rhythm.quiet) row.classList.add('is-resting');
      return;
    }
    const n = rhythm.beats.length;
    pulse.dataset.beat = String(rhythm.total);
    pulse.classList.add('is-sounding');
    row.children[rhythm.filled].classList.add('is-next');
    sfx.play('doctor_beat');
    room.move(pulse.firstChild, [{scale: '1'}, {scale: '1.2', offset: .16}, {scale: '1', offset: .4}, {scale: '1.1', offset: .58}, {scale: '1'}],
      {duration: 355, easing: 'ease-out'});
    this.off = t + 210;
    if (n >= 3 && !rhythm.filled && !this.asked && !speech.isSpeaking()) {
      this.asked = true;
      room.say('doctor_tap_heart');
    }
    if (n === rhythm.plan.helpAfter && !rhythm.filled && !this.shown && performance.now() - room.touched > 1400) {
      this.shown = true;
      room.point({ from: row.firstChild });
    }
  }
  tap() {
    const { room, rhythm, row } = this;
    if (rhythm.done || this.blocked) return;
    const now = performance.now();
    if (rhythm.quiet) {
      row.classList.remove('is-resting');
      room.say('doctor_listen');
    }
    if (!rhythm.tap(now)) return;
    const slot = row.children[rhythm.filled - 1];
    slot.classList.add('is-full');
    room.move(slot, [{ scale: '.8' }, { scale: '1.25', offset: .5 }, { scale: '1' }], { duration: 320 });
    sfx.play(notes[rhythm.filled - 1]);
    if (rhythm.done) {
      room.save.beat = rhythm.result();
      void room.keep();
      this.finish = now + 1500;
    }
  }
  stop() {
    document.removeEventListener('visibilitychange', this.visibility);
    this.row.remove();
    this.close.remove();
    this.pulse.remove();
    this.tube.width = this.tube.height = 0;
    this.tube.remove();
  }
}
