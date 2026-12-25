// picture.js - one friend on a picture of hers that already hangs somewhere.
//
//   const rider = rideOnPicture(frame, row.document, { who: 'bear', calm });
//   rider?.go();        // she touched the picture: he rides one of her lines, another each time
//   rider?.destroy();
//
// `frame` is whatever holds the <img>; it only has to be positioned. He sits still on the lines
// she painted until she touches it. Null when there is no line of hers to sit on.
import { spotOn, trackOf } from './ride.js';
import { Riders } from './riders.js';

const SIT = 14;     // seconds of rolling, worked out beforehand, after which he is simply where he ends up
export class OnPicture extends Riders {
  constructor(frame, page, { who = 'bear', calm = false, tall = .3 } = {}) {
    super(frame); this.layer.classList.add('is-on-picture'); this.who = who; this.rides.calm = calm; this.turn = 0;
    const img = frame.querySelector('img'), style = getComputedStyle(img), edge = parseFloat(style.borderLeftWidth) || 0, w = img.offsetWidth - edge * 2, h = img.offsetHeight - edge * 2, A = page.aspect || 1, iw = Math.min(w, h * A), ih = iw / A;
    const x0 = img.offsetLeft + edge + (w - iw) / 2, y0 = img.offsetTop + edge + (h - ih) / 2, least = Math.min(iw, ih), k = least * tall / 100; this.ok = w > 30 && h > 30; if (!this.ok) return;
    this.size([x0, y0, x0 + iw, y0 + ih], k);
    this.lines = page.strokes.map(s => trackOf(s.id, s.points.map(p => [x0 + p.x * iw, y0 + p.y * ih]), { width: s.width * least, kind: s.brush, k })).filter(Boolean); for (const line of this.lines) this.rides.set(line);
    this.ways = this.lines.filter(line => !line.dot && line.length > 46 * k).sort((a, b) => b.length - a.length).slice(0, 5); this.ok = this.ways.length > 0; if (!this.ok) return;
    const [x, y] = spotOn(this.ways[0], this.ways[0].length / 2), r = this.him = this.rides.add(who, x, Math.max(y0, y - 110 * k)); for (let t = 0; t < SIT && (this.rides.busy || !t); t += 1 / 30) this.rides.step(1 / 30); r.ox = r.oy = 0; this.body(r); this.wake();
  }
  go() { if (!this.ok || !this.alive) return; if (this.rides.calm) return; this.rides.send(this.him, this.ways[this.turn++ % this.ways.length]); this.wake(); }
}
/** Pure enough to ask first: is there a line in this picture somebody could sit on? */
export const hasWay = page => !!page?.strokes?.some(s => { let d = 0; for (let i = 1; i < s.points.length; i++) d += Math.hypot(s.points[i].x - s.points[i - 1].x, s.points[i].y - s.points[i - 1].y); return d > .16; });
export function rideOnPicture(frame, page, options) { if (!hasWay(page)) return null; const it = new OnPicture(frame, page, options); if (it.ok) return it; it.destroy(); return null; }
