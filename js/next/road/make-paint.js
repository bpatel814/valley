import { RiverScene, pictures } from './scene.js';
import { ease, soles } from '../draw/scene.js';
import { evenly, measure } from '../draw/way.js';
import { BED, bend, bendInk } from './bridge.js';
import { RED } from './make-model.js';

export const art = 'assets/art/final/';
export const LAND = 1120, SETTLED = LAND + 800;
export const dad = {
  draw: 'next/road/daddy-draw', think: 'next/road/daddy-think', red: 'riverlight/red',
  soaked: 'next/fire/daddy-wet', proud: 'people/daddy/proud',
};
export async function loadRiver() {
  const images = {};
  const keys = ['gorge', 'tall', 'bank', 'stone', 'print', 'drop', 'splash', 'engine', 'wet', 'laugh',
    'bear-sit', 'bear-laugh', 'bear-reach', ...soles.map((_, i) => 'walk' + i)];
  await Promise.all([...keys, 'draw', 'think', 'blue'].map(async key => {
    const img = new Image();
    img.src = art + (dad[key] || pictures[key] || 'riverlight/blue') + '.webp';
    try { await img.decode(); images[key] = img; } catch { /* keep the remaining poses */ }
  }));
  return images;
}

export function landscape(w, h, span) {
  const unit = Math.min(w * .59, h * .84), width = unit * span / 1000;
  const left = (w - unit) / 2, grass = h * (w < h ? .51 : .46);
  const size = Math.min(w * .144, h * .19);
  return { w, h, unit, left, width, grass, size, ink: Math.max(12, width * .034),
    toPage: ([x, y]) => [left + width * x, grass + width * y],
    toGap: ({ x, y }) => [(x - left) / width, (y - grass) / width] };
}

export class MakeScene extends RiverScene {
  backdrop(g) {
    const { w, h, left, width, grass } = this.L, { bank } = this.images;
    const sky = this.images[w < h ? 'tall' : 'gorge'];
    const water = grass + width * (BED - .035);
    if (sky) {
      const horizon = sky.height * .74;
      g.drawImage(sky, 0, 0, sky.width, horizon, 0, 0, w, water);
      g.drawImage(sky, 0, horizon, sky.width, sky.height - horizon, 0, water - 1, w, h - water + 1);
    }
    if (!bank) return;
    // Scale the flat outside of the far cliff separately. Its lip is always
    // the same size, even for the narrow river on a wide screen.
    const bh = (h - grass) / .823, bw = Math.max(left / .755, bh * bank.width / bank.height);
    for (const right of [false, true]) {
      g.save();
      g.translate(right ? left + width : left, grass);
      if (right) g.scale(-1, 1);
      const outer = right ? w - left - width : left;
      const extra = Math.max(0, outer - bw * .775 + 10);
      const cut = Math.round(bank.width * .58), inner = cut / bank.width * bw;
      g.drawImage(bank, 0, 0, cut, bank.height,
        -.775 * bw - extra, -.177 * bh, extra + inner + .5, bh);
      g.drawImage(bank, cut, 0, bank.width - cut, bank.height, inner - .775 * bw,
        -.177 * bh, bw - inner, bh);
      g.restore();
    }
  }

  prepare({ lines, state, result }, who) {
    this.who = who;
    this.lines = lines;
    this.state = state;
    this.result = result;
    this.walk = measure(result.path);
    this.tracks = evenly(result.trail, .059);
    this.deck = result.depth ? lines.slice(0, state.base).map(l => ({ ...l, p: evenly(l.p) })) : [];
  }

  render({ time, drawing, live, moving, cue }) {
    const { ctx, kit, L, result: r, lines, calm } = this;
    const { width, size, ink, toPage } = L;
    const loaded = this.who !== 'bear';
    const testing = lines.length && !moving && !live && time >= 0;
    const t = testing ? ease(time / (calm ? 1 : LAND)) : 0;
    const back = !r.solved && testing ? ease((time - LAND - 110) / (calm ? 1 : 640)) : 0;
    const arc = r.depth ? ease((t - .28) / .72) * (1 - back) : 0;
    const finish = t === 1 && r.solved;
    ctx.clearRect(0, 0, L.w, L.h);
    if (loaded) {
      for (const x of this.state.free < .5 ? [.33, .67] : [.5])
        kit.draw('stone', ...toPage([x, BED]), width * .24, null, 0, .5, .06);
    }
    let tip;
    lines.forEach((line, i) => {
      if (drawing && i === lines.length - 1) {
        const p = line.p.slice(0, 1 + Math.floor(ease(drawing) * (line.p.length - 1)));
        this.ink(ctx, { ...line, p }, toPage, ink);
        tip = p.at(-1);
      } else if (arc && this.deck[i]) this.ink(ctx, this.deck[i], p => toPage(bendInk(p, r, arc, BED)), ink);
      else this.ink(ctx, line, toPage, ink);
    });
    if (testing && !r.solved && time >= LAND) this.mark(r, calm ? 1 : ease((time - LAND) / 320), time - LAND);
    const d = t * (1 - back) * (r.travel ?? this.walk.total);
    const foot = this.walk.point(d);
    const track = arc ? bend(foot, r, arc) : foot;
    let [x, y] = toPage(track);
    const enter = ease(t * (1 - back) / .25);
    x -= (1 - enter) * size * .69;
    if (r.solved) x += ease((t - .78) / .22) * size * .54;
    y -= enter * ink * .45 * (r.solved ? 1 - ease((t - .86) / .14) : 1);
    const tilt = calm ? 0 : Math.max(-.21, Math.min(.21, this.walk.lean(d))) * enter * (finish ? 0 : 1);
    kit.shadow(x, y, size * .52);
    const pose = finish ? 'laugh' : testing && !r.solved && t === 1 ? 'sit' : 'reach';
    if (loaded) {
      const engine = size * 1.32;
      kit.draw(finish ? 'laugh' : r.depth && back && this.images.wet ? 'wet' : 'engine',
        x, y, engine, null, tilt, .46, .975);
      if (this.who === 'both') this.figure('bear', pose, x - size * .22, y - size * .66, size * .72, { angle: tilt });
    } else if (enter && (t < 1 || back > 0) && !calm) {
      const n = Math.floor(time / 94) % 8;
      kit.draw('walk' + n, x, y, null, size, tilt, ...soles[n]);
    } else this.figure('bear', pose, x, y, size, { angle: tilt });
    if (arc > .69) kit.draw('splash', x, y, size * 1.1, null, 0, .5, .67, false, ease((arc - .69) / .31));
    if (tip) {
      const [tx, ty] = toPage(tip);
      kit.draw('draw', tx, ty, size * 1.06, null, 0, .975, .976, tx < size * 1.1);
    }
    this.daddyAt = null;
    if (testing && back === 1 && !r.solved && lines.at(-1).c === RED) {
      const [tx, ty] = toPage([1, 0]);
      kit.draw('think', tx + size * .58, ty, null, size * 1.17, -.12, .5, .99, true);
      this.daddyAt = [tx + size * .58, ty - size * .58];
    }
    if (cue) kit.draw('blue', ...toPage([0, 0]), null, size * .65, 0, .02, .02, true);
    if (live) this.ink(ctx, live, toPage, ink);
  }
}
