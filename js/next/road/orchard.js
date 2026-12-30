// The second orchard is the same drawing space reversed. Only the background
// and the origin change, so a stored ramp still plays after turning the glass.
import { WayScene, clamp, ease, lerp } from '../draw/scene.js';
import { evenly } from '../draw/way.js';
import { NOTICE } from '../timing.js';
import { orchard, roll } from './mango.js';

export const fruitPictures = {
  orchard: 'next/road/orchard', orchardTall: 'next/road/orchard-tall',
  fruit: 'next/shop/mango', basket: 'home/basket', leaf: 'next/road/leaf', juice: 'next/road/juice-drop',
};

export function orchardLayout(W, H) {
  const tall = W / H < .92;
  const width = W / 1.44, height = H * .99;
  const top = (H - height) * .50;
  const toPage = ([x, y]) => [width * x, top + y * height];
  const toGap = (x, y) => [x / width, (y - top) / height];
  const size = Math.min(H * .225, W * .175);
  return { W, H, tall, width, height, top, size, toPage, toGap, ink: Math.max(13, width * .022) };
}

export class MangoScene extends WayScene {
  constructor(ctx, images, state, calm) {
    super({ ctx, images, calm });
    this.state = state;
  }
  place(W, H) { return orchardLayout(W, H); }
  backdrop(g) {
    const { W, H, tall } = this.L;
    const sky = this.images[tall ? 'orchardTall' : 'orchard'];
    if (!sky) return;
    g.save();
    const { mirror, from } = orchard(this.state);
    if (mirror) { g.translate(W, 0); g.scale(-1, 1); }
    g.drawImage(sky, 0, 0, W, H);
    g.restore();
    // A narrow stem from the painted bough to the stem on the fruit. The
    // fruit breaks away from this same point in portrait and landscape.
    const fruit = Math.max(58, this.L.width * .087);
    const [x, y] = this.L.toPage(from);
    const stem = y - this.L.ink * .47 - fruit * .44;
    const sign = mirror ? -1 : 1;
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = '#64641a';
    g.lineWidth = fruit * .054;
    g.beginPath();
    g.moveTo(x - sign * W * .017, H * (tall ? .152 : .139));
    g.quadraticCurveTo(x + sign * W * .012, stem - fruit * .33, x + fruit * .045, stem);
    g.stroke();
    g.restore();
  }
  read(lines, state) {
    const r = roll(lines, state);
    this.prints = evenly(r.trail, .06).slice(-5);
    return r;
  }
  duration(r, calm, repeat) {
    return clamp(r.ms * (calm ? .34 : repeat ? .50 : .76), 500, calm ? 860 : 2050);
  }
  missSound(r) { return r.why === 'still' ? 'place' : 'drip'; }
  onBear(p) {
    const [x, y] = this.L.toPage(p);
    const d = Math.max(44, this.L.size * .52);
    return Math.abs(x - this.bx) < d && Math.abs(y - this.by) < d;
  }
  marks(r, time) {
    if (!r || r.why === 'knot') return;
    const { L, kit, ctx } = this;
    const [x, y] = L.toPage(r.at);
    ctx.save();
    ctx.shadowColor = '#8b4407'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 2;
    ctx.globalAlpha = ease(time / 360);
    if (r.why === 'still') {
      for (const i of [-1, 0, 1]) kit.draw('juice', x + i * L.ink * .81, y + L.ink * (i ? 2.4 : 2.7),
        L.ink * (i ? .7 : .9), null, i * .35);
    } else {
      for (const p of this.prints) kit.draw('juice', ...L.toPage(p), L.ink * .9, null);
    }
    ctx.restore();
  }
  helpAt(stop, spec) {
    const { help, helpTime, live, phase } = stop;
    if (live || phase !== 'quiet' || helpTime >= 4000) return;
    const { kit, L } = this;
    const sign = spec.mirror ? -1 : 1;
    const alpha = 1 - ease((helpTime - 2700) / 1300);
    if (help === 2) {
      // A falling bead runs down a leaf away from the working area.
      const [x, y] = L.toPage([.72, .19]);
      const s = L.size * .84, u = ease(helpTime / 1800);
      kit.draw('leaf', x, y, s, null, Math.PI * .50 * sign, .5, .5, spec.mirror, alpha);
      kit.draw('drop', x + sign * (u - .46) * s * .89, y + (u - .60) * s * .87
        + ease((helpTime - 1800) / 750) * s * .64, L.ink, null, 0, .5, .5, false, alpha);
    }
    if (help === 3) {
      const start = [spec.from[0] - sign * .12, .395];
      kit.stroke([L.toPage(start), L.toPage([start[0] + sign * .29, .46])],
        '#fff5ce', L.ink * .58, alpha, L.ink * .75);
    }
  }

  paint(stop) {
    const { L, kit, ctx } = this;
    const { time, phase, live, result: r, state, help, helpTime } = stop;
    const spec = orchard(state);
    const busy = phase === 'trying' && !live;
    const waiting = phase === 'quiet';
    const through = phase === 'through';
    const inspect = waiting && !live && (stop.greeting > 0 || (state.notice && time <= NOTICE + 860) || (help === 1 && helpTime < 1950));
    const [gx, gy] = L.toPage([spec.goal.x, spec.goal.y]);
    const basket = 2 * spec.goal.half * L.width;
    this.bx = gx; this.by = gy - L.size * .46;
    kit.shadow(gx, gy + basket * .33, basket * .70);
    if (waiting && this.images.look) {
      const lean = inspect && !this.calm ? (spec.mirror ? .12 : -.12) : 0;
      kit.draw('look', gx, gy, null, L.size, lean, .5, .995, !spec.mirror);
    } else {
      this.figure('bear', through ? 'laugh' : 'reach',
        gx, gy, L.size, { flip: !spec.mirror });
    }
    kit.draw('basket', gx, gy, basket, null, 0, .5, .40);
    for (const line of stop.lines) this.ink(ctx, line, L.toPage, L.ink);

    let p = spec.from;
    if (r && (busy || waiting || through)) {
      const t = (busy ? clamp(time / stop.duration) : 1) * (r.path.length - 1);
      const i = Math.floor(t), a = r.path[i], b = r.path[i + 1] || a;
      p = [lerp(a[0], b[0], t - i), lerp(a[1], b[1], t - i)];
    }
    const settled = through ? ease(time / 430) : 0;
    const [x, y] = L.toPage([clamp(p[0], .05, 1.39), p[1]]);
    const fruit = Math.max(58, L.width * .087);
    const rocking = r?.why === 'still' && waiting && time < 790 ? .32 * Math.sin(time / 70) * (1 - time / 790) : 0;
    const turn = this.calm ? 0 : (p[0] - spec.from[0]) / spec.radius + rocking;
    const fx = lerp(x, gx, settled), fy = lerp(y - L.ink * .47, gy + basket * .035, settled);
    if (p[1] > .73 && !through) kit.shadow(fx, fy + fruit * .38, fruit * .54);
    kit.draw('fruit', fx, fy, fruit, null, turn, .48, .54);
    if (through) {
      // The mango settles behind the painted front rim, inside the basket.
      ctx.save();
      ctx.beginPath(); ctx.rect(gx - basket / 2, gy + basket * .157, basket, basket * .25); ctx.clip();
      kit.draw('basket', gx, gy, basket, null, 0, .5, .4);
      ctx.restore();
    }
    if (waiting) this.marks(r, time);
    this.helpAt(stop, spec);
    if (live) this.ink(ctx, live, L.toPage, L.ink);
  }
}
