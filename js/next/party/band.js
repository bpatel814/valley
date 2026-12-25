// Her tune, at a party: her own beats on a string of lanterns, played by the four who
// played it with her in the music treehouse, exactly as she timed it.
import { treehouseKit } from '../../audio/treehouse.js';
import { pictureOf } from '../entry.js';
import { BAND } from './things.js';

const LANTERN = 'assets/art/final/next/party/lantern.webp';
/** Where lantern `i` of `n` hangs on the rope, in hundredths of the rope's own box. */
export const onRope = (i, n) => { const t = (i + 1) / (n + 1); return [t * 100, 6 + 2 * t * (1 - t) * 42]; };
export const ROPE = '<svg class="np-cord" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6Q50 48 100 6" fill="none" stroke="#7a4a24" stroke-width="5" vector-effect="non-scaling-stroke"/><path d="M0 6Q50 48 100 6" fill="none" stroke="#e0b277" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>';

export function lanterns(host, beats) {
  const lit = beats?.length ? beats.map(b => BAND[b.who]) : Array.from({ length: 7 }, () => '');
  const row = lit.map((who, i) => { const el = document.createElement('i'), [x, y] = onRope(i, lit.length); el.className = 'np-lantern' + (who ? ' is-lit' : ''); if (who) el.style.setProperty('--who', who); el.style.left = x + '%'; el.style.top = y + '%'; el.append(pictureOf(LANTERN), document.createElement('b')); return el; });
  host.replaceChildren(...row); return row;
}

export class Tune {
  constructor(place, beats, row = []) { this.place = place; this.beats = beats; this.row = row; this.kit = treehouseKit(); this.ids = []; }
  /** Play it `times` over. `hit(who, i)` on every beat. Resolves when it is done. */
  async play({ times = 1, hit = () => {} } = {}) {
    this.hush(); const mine = this.turn = (this.turn || 0) + 1;
    for (let n = 0; n < times; n++) {
      const heard = this.kit.answer(this.beats), long = this.beats.at(-1).at + 700;
      this.ids = this.beats.map((b, i) => this.place.later(() => { if (this.turn !== mine) return; if (!heard) this.kit.tap({ id: b.who, sound: { ba: 'mandir_dhol', dada: 'mandir_dandiya', mama: 'mandir_trumpet', veer: 'ding' }[b.who] }, true); this.twinkle(i); hit(b.who, i); }, b.at));
      await this.place.wait(long); if (this.turn !== mine) return;
    }
  }
  twinkle(i) { const el = this.row[i]; if (el) this.place.move(el, [{ transform: 'translate(-50%,0)', filter: 'brightness(1)' }, { transform: 'translate(-50%,6%) scale(1.3) rotate(7deg)', filter: 'brightness(1.5)', offset: .3 }, { transform: 'translate(-50%,0)', filter: 'brightness(1)' }], { duration: 320, easing: 'ease-out' }); }
  hush() { this.turn = (this.turn || 0) + 1; this.ids.forEach(id => this.place.drop(id)); this.ids = []; this.kit.interrupt?.(); }
  destroy() { this.hush(); this.kit.destroy?.(); }
}
