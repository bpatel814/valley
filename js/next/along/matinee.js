// A ticket chooses the actors. Only a drawing she has completed can start the show.
import Act from './act.js';
import { picture } from './stage.js';
import { preparePlay, performPlay } from '../../world/picture-play.js';
import { cropDrawing } from '../../world/drawing-gag.js';
import { endingReplays } from '../../world/ending-replays.js';
import { loadStory, present, prime, sizePicture } from '../../five/stage.js';
import { stories } from '../../five/stories.js';
import { claimDrawingGag } from '../../state/drawing-gags.js';
import bus from '../../world/bus.js';
import { isMuted, effectsGain } from '../../audio/sfx.js';

export default class Matinee extends Act {
  async ready() {
    this.ticket = this.room.ticket;
    this.guest = await picture(this.ticket.portrait);
    this.story = Object.hasOwn(stories, this.ticket.play);
    if (!this.story) this.frames = preparePlay(this.ticket.play);
  }
  begin() {
    this.live = true;
    this.friend = this.s.add({ x: .70, h: 48, img: this.guest, shadow: 14, z: 3 });
  }
  seat() { return { x: .3, size: 43, y: 5 }; }
  part(name, i) {
    if (this.s.calm) return;
    return this.s.to(this.friend, { rot: 0, sy: 1 }, 420, 'both', { rot: i % 2 ? -.13 : .13, sy: .94 });
  }
  arm() {
    if (this.story && !this.s.calm && !isMuted() && effectsGain() > 0) prime();
  }
  async play() {
    const { play, picture: subject } = this.ticket;
    const crop = await cropDrawing(this.puppet.png(640));
    if (!crop || !this.live) return;
    let story, art, images;
    try {
      if (this.story) story = await loadStory(play, crop.src, { inline: true });
      else {
        art = new Image(); art.src = crop.src; await art.decode();
        images = await this.frames;
        if (!images) return;
      }
    } catch { return; } // The child's own puppet and their guest stay on the stage.
    if (!this.live) return;
    void claimDrawingGag(subject, [this.ticket], { matched: true, helped: this.helped, rung: Math.min(3, this.level) });
    this.s.drop(this.friend); this.s.drop(this.me);
    const theatre = this.theatre = document.createElement('div');
    theatre.className = 'da-cinema'; theatre.dataset.play = play;
    const again = this.again = document.createElement('button');
    again.type = 'button'; again.className = 'da-encore';
    again.setAttribute('aria-label', 'See my drawing come to life again');
    again.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 22a15 15 0 1 1 3 11M8 9v14l12-4" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="5"/></svg>';
    this.room.root.append(theatre, again);
    const alive = () => this.live && theatre.isConnected;
    const replay = this.replay = endingReplays(() => !this.running && alive());
    const settle = document.createElement('canvas');
    const paint = () => {
      if (!alive() || !story || this.running) return;
      sizePicture(settle, theatre.clientWidth, theatre.clientHeight);
      story.paint(settle, story.scene.duration);
    };
    if (story) {
      this.fit = new ResizeObserver(paint);
      this.fit.observe(theatre);
    }
    const perform = async () => {
      if (!alive() || this.running) return;
      this.running = true; again.hidden = true; theatre.dataset.finished = 'false';
      if (story) {
        if (!this.s.calm) {
          bus.emit('picture:audio', true);
          await new Promise(resolve => {
            this.stop = present(story, {
              host: theatre, level: () => isMuted() ? 0 : effectsGain() / .56,
              onClose: () => { bus.emit('picture:audio', false); resolve(); },
            });
          });
          this.stop = null;
        }
        if (alive()) theatre.replaceChildren(settle);
      } else {
        await performPlay({ stage: theatre, play, images, art, alive,
          still: this.s.calm, sound: key => this.s.play(key) });
      }
      this.running = false;
      if (!alive()) return;
      paint();
      theatre.dataset.finished = 'true'; again.hidden = this.s.calm; replay.shown(play);
    };
    replay.bind(again, () => play, () => { this.arm(); void perform(); });
    await perform();
  }
  destroy() {
    this.live = false;
    this.stop?.(); this.replay?.cancel(); this.fit?.disconnect();
    this.theatre?.remove(); this.again?.remove();
  }
}
