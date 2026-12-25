import { laughFor } from '../../audio/room-sounds.js';
// scene.js - what every page of her book is made of: her lines, put down anywhere in the ink
// she knows, and a scene that answers a touch.
import { clamp } from '../stories/stage.js';
import { sheet, lookOf } from './ink.js';

export const T = 'next/stories/', P = 'people/', R = 'riverlight/', D = 'next/draw/', bare = src => src.replace('assets/art/final/', '').replace('.webp', '');
/** Her lines round a point, `size` across, in the ink of `look` (ink.js). */
export function inkBox(b, marks, x, y, size, { angle = 0, sx = 1, sy = 1, width = 0, alpha = 1, look = 'wax' } = {}) {
  if (!marks?.length || size * b.S < .5) return; if (look !== 'wax') {
    const { ctx } = b, S = b.S, has = ctx.getTransform(), px = size * S * Math.hypot(has.a, has.b), q = sheet(marks, look, px, width ? clamp(width / size, .02, .12) : look === 'crayon' ? .064 : .05), w = size * q.room * S;
    ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x * S, y * S); ctx.rotate(angle); ctx.scale(sx, sy); ctx.drawImage(q.c, -w / 2, -w / 2, w, w); ctx.restore(); return;
  }
  const co = Math.cos(angle), si = Math.sin(angle), k = size / 1000; for (const m of marks) b.ink(m.p, m.c, width || clamp(size * .055, .007, .024), { alpha, edge: size > .16, map: p => { const u = p[0] * k * sx, v = p[1] * k * sy; return [x + u * co - v * si, y + u * si + v * co]; } });
}
export const wave = (t, ms, by = 1) => Math.sin(t / ms) * by, hopOf = (t, at, ms = 460, high = .06) => { const q = at ? clamp((t - at) / ms) : 1; return q < 1 ? high * Math.sin(Math.PI * q) : 0; };

/** Base: `g` is the page: x, y, w, h, k (a size that fits either way up), tall, at(u, v). */
export class Scene {
  constructor(thing) { this.thing = thing; this.hit = 0; this.hits = 0; this.files = {}; this.back = []; this.sound = 'giggle'; }
  place(g) { this.g = g; }
  draw(b, marks, x, y, size, o = {}) { inkBox(b, marks, x, y, size, { look: lookOf(this.thing.kind), ...o }); }
  touch(p, t, s) { this.hit = t; this.hits++; s.play(laughFor(this.thing?.who, this.sound)); return true; }
  since(t) { return this.hit ? t - this.hit : 1e9; }
  paint() {}
}
