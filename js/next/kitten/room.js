import router, { homeButton, muteButton } from '../../world/router.js';
import { paintWayBack } from '../../world/way-back.js';
import { seasonNow, dayKey } from '../../data/season.js';
import { newStep, leave } from '../voice.js';
import { paperTaps } from '../paper-tap.js';
import { openKitten, keepKitten } from './save.js';
import { make, kitty, press, pic } from './pieces.js';
import { paint } from './studio.js';
import { show, paws } from './show.js';
import { styles } from './style.js';

export class KittenRoom {
  constructor(host, { back, fromExam = false, onHelped } = {}) {
    this.host = host;
    this.fromExam = fromExam;
    this.onHelped = onHelped;
    this.scene = make('main', 'kitten');
    if (back) {
      this.home = paintWayBack(press('btn home', 'Back to the clinic'), 'clinic');
      const view = this.home.querySelector('.way-back-view');
      view.style.backgroundImage = 'url(assets/art/final/doctor/room.webp)';
      view.append(pic('doctor/rayna-welcome','way-back-place'));
      this.home.addEventListener('click', back);
    } else this.home = homeButton();
    this.mute = muteButton();
    const sheet = make('style', '');
    sheet.textContent = styles;
    host.append(sheet, this.scene, this.home, this.mute);
    // Keep the paw and its tools on their own handlers, including a two-hand hold.
    paperTaps(host, () => !this.closed && this.s?.phase === 'paint' && !this.page?.busy()
      ? this.scene : null, '.home, .mute');
    this.agenda = [];
    this.rest = () => {
      this.previous = null;
      if (document.hidden) {
        this.page?.release?.();
        this.keep();
        leave();
        this.paused = this.scene.getAnimations({subtree:true}).filter(a => a.playState === 'running');
        for (const a of this.paused) a.pause();
      } else {
        for (const a of this.paused || []) a.play();
        this.paused = [];
      }
    };
    this.blur = () => this.page?.release?.();
  }

  async start() {
    const { state, grew } = await openKitten(dayKey(seasonNow()));
    if (this.closed) return;
    this.s = state;
    this.images = ['up','squeeze','shake','jump','offer','cushion','fist'].map(name => kitty(name));
    this.open(state.phase, { grew, resume: true });
    document.addEventListener('visibilitychange', this.rest);
    window.addEventListener('blur', this.blur);
    this.frame = requestAnimationFrame(t => this.tick(t));
  }
  open(name, options = {}) {
    this.page?.close?.();
    this.agenda.length = 0;
    for (const c of this.scene.querySelectorAll('canvas')) c.width = c.height = 0;
    this.scene.replaceChildren();
    this.scene.dataset.phase = this.s.phase = name;
    newStep();
    this.page = ({ paint, box: show, paws })[name](this, options);
    this.keep();
  }
  keep() {
    if (this.closed || !this.s) return;
    this.page?.snapshot?.();
    this.saved = keepKitten(this.s).catch(error => {
      console.info('[kitten] painting in memory', error?.name);
      return false;
    });
  }
  after(ms, doIt) {
    const job = { left: ms, doIt };
    this.agenda.push(job);
    return () => { job.doIt = null; };
  }
  tick(t) {
    if (this.closed) return;
    this.frame = requestAnimationFrame(now => this.tick(now));
    const dt = t - (this.previous ?? t);
    this.previous = t;
    if (document.hidden || dt > 500) return;
    this.page?.tick?.(dt);
    for (const job of [...this.agenda]) {
      if ((job.left -= dt) > 0) continue;
      const index = this.agenda.indexOf(job);
      if (index < 0) continue;
      this.agenda.splice(index, 1);
      job.doIt?.();
    }
  }
  async checkpoint() {
    this.keep();
    return await this.saved !== false;
  }
  stop() {
    this.closed = true;
    this.agenda.length = 0;
    cancelAnimationFrame(this.frame);
    document.removeEventListener('visibilitychange', this.rest);
    window.removeEventListener('blur', this.blur);
    this.page?.close?.();
    for (const c of this.scene.querySelectorAll('canvas')) c.width = c.height = 0;
    this.home.destroy?.();
    this.mute.destroy?.();
    leave();
  }
}

let room;
export const screen = {
  id: 'kitten',
  async mount(host) { room = new KittenRoom(host); await room.start(); },
  unmount() { room?.stop(); room = null; },
  beforeLeave: () => room?.checkpoint(),
  beforeBreak: () => room?.checkpoint(),
  onBack() { void router.go('map', {}, { dir: 'right' }); },
  busy: () => !!room?.page?.busy?.(),
};
export default screen;
