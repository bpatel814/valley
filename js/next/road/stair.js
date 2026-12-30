// Stops 2 and 3. A rung takes time, even when it is only a short hop.
// Between rungs, follow the reader's actual route along the wax.
import { WayScene, clamp, ease, lerp, soles } from '../draw/scene.js';
import { evenly } from '../draw/way.js';
import { NOTICE } from '../timing.js';
import { wall, climb } from './wall.js';

export const wallPictures = {
  wall: 'next/draw/wall', wallTall: 'next/draw/wall-tall', pond: 'next/draw/pond',
  kitty: 'hide/plush_unicorn_kitty_idle', snail: 'next/road/snail', blanket: 'next/draw/blanket',
  bunny: 'gags/more/snow/ears3', hop: 'gags/more/snow/ears5',
  sit: 'next/green/tinu-sit', run: 'next/green/tinu-run',
  'bear-leap': 'riverlight/bear-leap',
};

export function stairLayout(W, H, state) {
  const tall = W / H < .92, spec = wall(state);
  const art = tall ? { top: .449, grass: .805 } : { top: .322, grass: .818 };
  const size = Math.min(W * .157, H * .188);
  // Keep the grass and the ledge on the measured features of the painting.
  // Zoom on the second wall so the extra height is visible, even in portrait.
  const zoom = Math.min(spec.height, tall ? 1.12 : 1.10);
  const h = H * zoom;
  const width = (art.grass - art.top) * h;
  const left = Math.max(W * (tall ? .646 : .579), width * 1.04 + size * .57);
  const w = left / .579;
  const grass = H - h * (1 - art.grass);
  const toPage = ([x, y]) => [left + x * width, grass + y * width];
  const toGap = (x, y) => [(x - left) / width, (y - grass) / width];
  return { W, H, tall, width, size, left, grass, toPage, toGap, w, h, ink: Math.max(13, width * .042) };
}

function route(path, calm) {
  const segments = [];
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1].p, { p: b, hop } = path[i];
    const part = Math.hypot(b[0] - a[0], b[1] - a[1]) + (hop ? .14 : 0);
    if (part > 0) segments.push({ a, b, hop, start: length, part });
    length += part;
  }
  function point(t) {
    const s = segments.find(e => t * length < e.start + e.part);
    if (!s) return path.at(-1).p;
    const u = clamp((t * length - s.start) / s.part);
    return [lerp(s.a[0], s.b[0], u),
      lerp(s.a[1], s.b[1], u) - (s.hop && !calm ? .096 * Math.sin(Math.PI * u) : 0)];
  }
  return { length, point };
}

// A complete rung, or the first part of a slope. Anchor it to something
// that holds even when the fourth hint lengthens it. Work in pixels.
export function chalk(L, spec, result, help) {
  const start = !result || ['knot', 'blank', 'loose'].includes(result.why);
  const [x, y] = start ? [spec.stand, 0] : result.path.at(-1).p;
  const pole = !start && result.why !== 'short' && result.pole;
  if ((!spec.small && start) || (!start && !pole && (x < -.4 || result.why === 'away'))) {
    const a = L.toPage([x, y]);
    if (start) a[0] += Math.min(L.size * .56,L.width * .19);
    const b = L.toPage([0, -1]);
    // Leave a little wobble room under the climb reader's 1-radian limit.
    // Close to the wall, a step works where a line to the lip would slip.
    if (Math.atan2(a[1] - b[1], b[0] - a[0]) <= 50 * Math.PI / 180) {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const portion = Math.max(96 / length, 1 / 3) * (help === 4 ? 1.5 : 1);
      return [a, a.map((v, i) => lerp(v, b[i], portion))];
    }
  }
  // The new rung needs to reach back to within one step of his feet.
  const back = Math.min(-.21,x + .16);
  const [a, b] = pole ? result.gap : [[back, y - spec.reach * .7], [.03, y - spec.reach * .7]];
  const width = Math.max(96, L.width * (b[0] - a[0]));
  const [end, height] = L.toPage(b);
  const step = help === 4 ? width * 1.45 : width;
  const left = Math.max(L.ink / 2, end - step);
  return [[left, height], [left + step, height]];
}

// Let her see the scuffs and the whole rung. Step back onto the way
// he actually took, so he never ends the slide perched in mid-air.
function beside(path, left, right, clearance, edge) {
  const limit = left - clearance;
  if (limit - clearance < edge) return [right + clearance, 0];
  return path.findLast(s => s.p[0] <= limit && s.p[0] >= edge + clearance)?.p || [limit, 0];
}

export class StairScene extends WayScene {
  constructor(ctx, images, state, calm) {
    super({ ctx, images, calm });
    this.state = state;
    this.spec = wall(state);
    if (this.spec.small && state.lap) void this.visitor();
  }
  async visitor() {
    try {
      const bunny = await import('../tinu.js');
      if (!await bunny.canMeet('road')) return;
      const book = await bunny.visitBunny();
      if (!book) return;
      // A first glimpse uses the early bunny. After a visit elsewhere she
      // sees the same scarf and long ears as on the green.
      const known = Object.values(book.beats).some(Boolean);
      const pair = known ? ['sit', 'run'] : ['bunny', 'hop'];
      if (!pair.every(name => this.images[name])) return;
      this.visitorPoses = pair;
      this.tinu = bunny;
    } catch { /* Duck can always come. */ }
  }
  crossedWithHer() { if (this.tinu) void this.tinu.met('road'); }
  place(w, h) { return stairLayout(w, h, this.state); }
  backdrop(g) {
    const { H, tall, w, h, width, grass, toPage } = this.L;
    const image = this.images[tall ? 'wallTall' : 'wall'];
    if (image) g.drawImage(image, 0, H - h, w, h);
    const pond = this.images.pond;
    if (!this.spec.small || !pond) return;
    const [lip] = toPage([this.spec.from, 0]);
    const wide = Math.min(lip + .05 * width, width * 1.18), deep = wide * pond.height / pond.width;
    g.drawImage(pond, lip - wide, grass - deep * .31, wide, deep);
  }
  read(lines, state) {
    const r = climb(lines, state);
    this.steps = route(r.path, this.calm);
    this.prints = r.stretch ? r.trail : evenly(r.trail, .135);
    return r;
  }
  duration(r, calm, repeat) {
    const work = this.steps.length + (r.why === 'steep' || r.stretch ? .80 : 0);
    return calm ? 460 : clamp(work * (repeat ? 550 : 740), 590, 1620);
  }
  missSound(r) { return r.why === 'steep' ? 'way_tug' : 'ink_step'; }
  onBear(p) {
    const [x, y] = this.L.toPage(p);
    return Math.abs(x - this.bx) < this.hit && Math.abs(y - this.by) < this.hit;
  }
  marks(stop) {
    const { result, time } = stop;
    const { ctx, L, kit } = this;
    if (!result || stop.phase !== 'quiet' || result.why === 'knot') return;
    ctx.save();
    ctx.globalAlpha = ease(time / 450);
    ctx.shadowColor = '#673d23';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    const slide = result.why === 'steep';
    if (slide) {
      // Two wax scuffs down her pole. They are never placed on missing rungs.
      const pts = result.trail.map(L.toPage);
      for (const dx of [-.25, .25]) {
        kit.stroke(pts.map(([x, y]) => [x + L.ink * dx, y]), '#fff8cc', L.ink * .19, .88);
      }
    }
    for (const [i, p] of this.prints.entries()) {
      if (p[1] >= -.025 || (slide && i > 0)) continue;
      const [x, y] = L.toPage(p);
      kit.draw('print', x, y - (result.stretch ? 0 : L.ink * .75), L.ink * (this.spec.small ? 1.9 : .95), null, slide ? 2.8 : .37);
    }
    ctx.restore();
  }
  clueAt(stop, mark) {
    const { help, helpTime, live } = stop;
    if (live || stop.phase !== 'quiet') return;
    const { kit, L, spec } = this;
    const alpha = 1 - ease((helpTime - 2800) / 1200);
    if (help === 2 && !spec.small && helpTime < 4000) {
      // A miniature event on the far side of the ledge, away from her line.
      const shift = ease(helpTime / 2350);
      const x = L.W - L.size * 1.35, y = L.grass - L.width * .25;
      // The painted twig tilts up from its foot on the far ledge.
      kit.draw('snail', x, y, L.size * 1.08, null, .28 - shift * .52, .03, .94, false, alpha);
    }
    if (!mark) return;
    kit.stroke(mark, '#65432d', L.ink * .77, .66, L.ink * .86);
    kit.stroke(mark, '#fff7cf', L.ink * .55, 1, L.ink * .86);
  }

  paint(stop) {
    const { ctx, L, kit, spec, calm } = this;
    const { phase, time, result: r, live, state, helpTime, help } = stop;
    const trying = phase === 'trying' && !live;
    const through = phase === 'through', quiet = phase === 'quiet' && !live;
    const progress = trying ? ease(time / stop.duration) : 1;
    const sliding = r?.why === 'steep', reaching = !!r?.stretch;
    const comingDown = quiet && time < (calm ? 160 : 590);
    const climbing = (sliding || reaching) && ((trying && progress >= .57) || comingDown);
    const clearance = L.size * (spec.small ? .39 : .55) / L.width;
    const edge = -L.left / L.width;
    const mark = quiet && help >= 3 && !climbing && chalk(L, spec, r, help);
    let p = [spec.stand, 0];
    let lift = 0;
    if (r && !live && r.why !== 'knot') {
      p = this.steps.point(sliding || reaching ? clamp(progress / .57) : progress);
      if ((sliding || reaching) && progress >= .57) {
        lift = trying ? ease((progress - .57) / .43) : 1 - ease(time / (calm ? 160 : 590));
        let base = r.path.at(-1).p;
        if (sliding && !trying) {
          const a = r.pole.from[0], b = r.pole.to[0];
          base = beside(r.path, Math.min(a, b), Math.max(a, b), clearance, edge);
        }
        p = base.map((n, i) => lerp(n, r.at[i], lift));
        if (reaching && base[1] === 0) p[0] -= clearance * (1 - lift);
      }
    }
    if (!calm && phase === 'opening' && !live) {
      const u = clamp((time - 80) / 620);
      p = [p[0], p[1] - spec.reach * Math.sin(Math.PI * u)];
    }
    const stretch = quiet && help === 2 && helpTime < 1800 && spec.small;
    if (stretch) p = [p[0], p[1] - spec.reach * Math.sin(Math.PI * helpTime / 1800)];
    if (mark) {
      const left = L.toGap(...mark[0])[0], right = L.toGap(...mark[1])[0];
      if (p[0] > left - clearance) p = beside(r?.path || [], left, right, clearance, edge);
    }
    const [x, y] = L.toPage(p);
    const foot = y - (p[1] < -.02 && p[1] > -.975 ? L.ink * .49 * (1 - lift) : 0);
    const crest = L.grass - L.width;
    const depart = stop.walkingOn || 0;
    for (const line of stop.lines) this.ink(ctx, line, L.toPage, L.ink);
    stop.paintFalling?.(this);
    this.marks(stop);
    if (spec.small) {
      // The smaller friend tries her way, not Bear's more generous one.
      const size = L.size * .67;
      if (state.lap) {
        const [dx, dy] = through
          ? L.toPage([.25, -1])
          : trying && !sliding && progress > .22
            ? L.toPage(this.steps.point(progress - .22))
            : L.toPage([this.tinu ? -.54 : -.57, this.tinu ? 0 : .01]);
        if (this.tinu) {
          const hopping = trying && !calm && progress > .22 && !sliding;
          kit.draw(this.visitorPoses[hopping ? 1 : 0], dx, dy, null, size * (hopping ? .70 : .96), 0, .5, .99);
        } else {
          kit.draw('duck', dx, dy, null, size * .80, 0, .5, .99);
        }
      }
      if (!climbing && !stretch && !(trying && p[1] < 0)) kit.shadow(x, foot, size * .43);
      kit.draw('kitty', x, foot, null, size, trying && !calm ? -.08 : 0, .5, .98, true);
    } else {
      const rest = Math.min(L.W - L.size * .52, L.left + L.size * 1.56);
      const cx = lerp(rest, L.W - L.size * .52, clamp(depart*1.28));
      kit.shadow(cx, crest, L.size * .4);
      const hop = depart ? L.size * .08 * Math.abs(Math.sin(depart*10)) : 0;
      this.figure('cat', through ? 'laugh' : 'sit', cx, crest-hop, L.size * .91, { flip: true });
      kit.draw('blanket', rest - L.size * .14, crest + L.ink, L.size * .72, null, -.12);
    }
    const start = spec.small ? Math.min(L.W - L.size * .57, L.left + L.size * 1.53) : x;
    const bx = lerp(start, Math.max(start,L.W - L.size * (spec.small ? .57 : 1.46)), depart);
    const by = spec.small ? crest : foot;
    this.bx = bx; this.by = by - L.size * .46; this.hit = Math.max(44, L.size * .52);
    const up = !spec.small && (climbing || (trying && p[1] < 0));
    if (!up) kit.shadow(bx, by, L.size * .39);
    if (up) {
      this.figure('bear', this.images['bear-leap'] ? 'leap' : 'reach', bx, by, L.size);
    } else if (depart || (trying && !spec.small && !calm && this.steps.length)) {
      const frame = Math.floor(time / 105) % 8;
      const img = this.images['walk' + frame];
      if (img) kit.draw('walk' + frame, bx, by, img.width * L.size / 240, null, 0, ...soles[frame]);
    } else if (quiet && this.images.look) {
      const peer = stop.greeting > 0 || (state.notice && time < NOTICE + 860) || (help === 1 && helpTime < 1800);
      const flip = spec.small || (mark ? bx > mark[1][0] : sliding && p[0] > r.pole.from[0]);
      const lean = peer && !calm ? (flip ? -.12 : .12) : 0;
      kit.draw('look', bx, by, null, L.size, lean, .5, .99, flip);
    } else {
      const pose = through ? 'laugh' : quiet ? 'sit' : 'reach';
      this.figure('bear', pose, bx, by, L.size, { flip: spec.small });
    }
    this.clueAt(stop, mark);
    if (live) this.ink(ctx, live, L.toPage, L.ink);
  }
}
