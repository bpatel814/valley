// One rhythm for the Road. A try is provisional until the player can see its
// outcome. A touch freezes it. A real stroke replaces it; a stray tap never does.
import { readLine } from '../draw/way.js';
import { separate, settle, paintFall } from './falling.js';
import { TRY, NOTICE, ROAD_ARRIVAL, ROAD_SKIP_AFTER } from '../timing.js';

export const OPENING = 720, ARRIVAL = ROAD_ARRIVAL;

export class Stop {
  constructor(plan, scene, { sound, say, count, calm, onward, heard, endHint, over }) {
    Object.assign(this, { plan, scene, sound, say, count, calm, onward, heard, endHint, over });
    const s = this.state;
    this.returnCue = !!s.justReturned;
    this.lines = s.lines.slice();
    this.time = 0;
    this.helpTime = s.help ? 4000 : 0;
    this.help = s.help || 0;
    this.steered = s.most >= 3;
    this.begun = !!(s.pending || s.missed || this.lines.length > s.base);
    if (s.pending) this.set('waiting');
    else if (s.missed) {
      // Restore the original load. A stone may have risen since she last
      // tried it, but that must not invent a win on reopening the scene.
      if (s.mark !== false) {
        this.result = scene.read(this.lines, { ...s, help: s.gradedHelp ?? s.contact?.help ?? 0 });
      }
      this.set('quiet');
      this.time = Math.max(NOTICE + 1000, s.wait || 0);
    } else this.set('opening');
  }

  get state() { return this.plan.current(); }
  get busy() { return !!this.live; }
  get through() { return this.phase === 'through'; }
  get walkingOn() { return this.through && !this.calm ? Math.max(0,(this.time-ARRIVAL+920)/920) : 0; }
  tapArrival() {
    if (this.through && this.time >= ROAD_SKIP_AFTER) this.onward();
  }
  get canUndo() { return !this.live && !this.through && this.lines.length > (this.state.base || 0); }
  set(phase) { this.phase = phase; this.time = 0; }

  begin(point, c) {
    this.returnCue = false;
    this.plan.touch();
    this.live = { c, p: [point] };
  }
  move(point) {
    if (!this.live) return;
    const p = this.live.p.at(-1);
    if (Math.hypot(point[0] - p[0], point[1] - p[1]) >= .004) this.live.p.push(point);
  }
  end({ discarded, cancelled } = {}) {
    const line = this.live;
    this.live = null;
    if (!line || discarded) return;
    if (readLine(line.p).tap) {
      if (!cancelled && this.phase === 'quiet' && this.scene.onBear(line.p[0])) {
        if (!this.state.missed && !this.greeted && !this.help) {
          this.greeted = true;
          this.greeting = 840;
        }
        this.plan.ask();
        this.checkHelp();
      }
      return;
    }
    this.begun = true;
    this.lines = [...this.lines, line];
    this.plan.lift(this.lines);
    this.preview = false;
    this.result = null;
    this.set('waiting');
    if (cancelled) this.time = TRY - 4000; // a turn or an interrupted gesture, let her finish
  }
  undo() {
    if (!this.canUndo) return;
    this.lines = this.lines.slice(0, -1);
    const cue = this.plan.undo(this.lines);
    this.result = null;
    this.preview = false;
    this.set(this.state.pending ? 'waiting' : 'quiet');
    this.sound('ink_undo');
    this.checkHelp(cue);
  }
  checkHelp(cue) {
    if (cue) this.say(cue);
    const step = this.state.help || 0;
    if (this.help === step) return;
    this.help = step;
    this.helpTime = 0;
    if (step === 3 && !this.steered) {
      this.steered = true;
      if (!cue) this.say('road_again');
    }
  }
  startTry(preview = false) {
    this.preview = preview;
    // Compare misses under the original load. The same drawing can get
    // farther when the scene gets easier. Read the visible attempt last
    // so the wheels and footprints follow the real path.
    const before = !preview && this.state.help === 4
      ? this.scene.read(this.lines, { ...this.state, help: 0 }) : null;
    this.result = this.scene.read(this.lines, this.state);
    this.comparison = before && !before.solved && !this.result.solved &&
      before.why !== 'knot' && this.result.why !== 'knot' ? before : null;
    this.repeat = this.heard.has(this.state.stop + ':' + this.result.why);
    this.duration = this.scene.duration(this.result, this.calm, this.repeat);
    this.set('trying');
  }
  paintFalling(scene) { paintFall(scene,this.fallen); }
  land() {
    const r = this.result;
    let cue;
    if (!this.preview) this.endHint?.();
    if (this.preview) this.plan.preview(r);
    else {
      this.fallen = separate(this.lines,this.state,r);
      cue = this.plan.judged(r, this.comparison, this.fallen?.kept);
      if (this.fallen) {
        this.lines = this.fallen.kept;
        if (this.calm) settle(this.fallen,1400,this.sound);
      }
    }
    if (!this.repeat && !r.solved) {
      this.heard.add(this.state.stop + ':' + r.why);
      if (!this.fallen?.hit) this.sound(this.scene.missSound(r));
    }
    if (r.solved) {
      this.sound('success');
      this.scene.crossedWithHer?.();
    }
    this.set(r.solved ? 'through' : 'quiet');
    this.checkHelp(cue);
    if (r.solved && r.rungs > 1) this.count?.(r.rungs);
    else if (r.solved && !cue) this.over?.();
  }
  update(ms) {
    if (this.live) return;
    settle(this.fallen,ms,this.sound);
    if (this.returnCue) {
      this.returnCue = false;
      this.begun = true;
      this.say('road_return');
    }
    this.time += ms;
    this.helpTime += ms;
    if (this.greeting > 0) this.greeting = Math.max(0, this.greeting - ms);
    switch (this.phase) {
      case 'opening':
        if (!this.begun && this.time >= (this.calm ? 100 : 320)) {
          this.begun = true;
          this.say(this.state.stop === 1 && this.state.lap ? 'road_open_duck' : 'road_open_' + this.state.stop);
        }
        if (this.time >= (this.calm ? 350 : OPENING)) {
          if (this.scene.preview) this.startTry(true);
          else this.set('quiet');
        }
        break;
      case 'waiting':
        if (this.time >= TRY) this.startTry();
        break;
      case 'trying':
        if (this.time >= this.duration) this.land();
        break;
      case 'quiet':
        this.plan.tick(ms);
        this.checkHelp();
        break;
      case 'through':
        if (this.time >= ARRIVAL) this.onward();
        break;
    }
  }
}
