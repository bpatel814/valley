// den.js - why Chellar took it all. He was making the two of them a den, and he needed a
// ridge to hang the blanket on, a roof, and a lamp. They are hers, exactly as she drew
// them, in the places they belong. Nothing to solve here, and nothing to judge.
import { WayScene, boxOf, clamp, ease, lerp } from './scene.js';

const ART = { wide: { w: 1536, h: 1024, ground: .795, posts: [.267, .734], top: .461 }, tall: { w: 1024, h: 1536, ground: .745, posts: [.148, .852], top: .492 } };

/** What this trip gave the den, whichever problems it had: a ridge, a roof, a light. */
export function denParts(made = {}) {
  const ladder = made.wall?.length ? made.wall : null;
  // A ladder is carried down and laid across the stumps, rails along the ridge.
  const laid = ladder && (() => { const b = boxOf(ladder), tall = Math.max(.2, b[3] - b[1]), mid = (b[0] + b[2]) / 2; return ladder.map(line => ({ ...line, p: line.p.map(([x, y]) => [(b[3] - y) / tall, clamp((x - mid) / tall, -.2, .2)]) })); })();
  return { ridge: made.gap?.length ? made.gap : laid || [], roof: made.rain?.length ? made.rain : made.wind || [], light: ['dark', 'cart', 'door'].map(act => made[act]).find(lines => lines?.length) || [], kite: !made.rain?.length && !!made.wind?.length };
}

export function denLayout(W, H) {
  const tall = W / H < .92, art = tall ? ART.tall : ART.wide, k = Math.max(W / art.w, H / art.h), ox = (W - art.w * k) / 2, oy = Math.min(0, (H - art.h * k) / 2);
  const x0 = ox + art.posts[0] * art.w * k, x1 = ox + art.posts[1] * art.w * k, top = oy + art.top * art.h * k, ground = oy + art.ground * art.h * k;
  const left = clamp(x0, W * .06, W * .3), width = clamp(x1, W * .7, W * .94) - left, size = Math.min(W, H) * .215;
  return { W, H, tall, left, width, grass: ground, ridge: top, size, bear: size / width, art: art.ground, ink: Math.max(14, width * .034),
    toPage: p => [left + p[0] * width, ground + p[1] * width], toGap: (x, y) => [(x - left) / width, (y - ground) / width] };
}

export class DenAct extends WayScene {
  constructor(options) {
    super(options); this.made = denParts(options.made); this.beat = -1; this.phase = 'gone'; this.lampAt = 0;
    this.bear.at = [-.5, 0]; Object.assign(this.cat, { x: .74, y: 0, pose: 'sit', blanket: false });
  }
  place(W, H) { return denLayout(W, H); }
  tickIntro() {} tickHelp() {} settle() {} step() {}
  begin() { return false; }
  /** A tap: they are pleased with it too. */
  poke() { if (this.beat < 5) return; this.react('laugh', 1100); this.setCat('laugh', 1100); this.play('giggle'); this.lampAt = this.clock; }

  update(dt) {
    this.clock += dt; const t = this.clock, b = this.bear, { cat } = this;
    // One thing at a time, each with room to be recognised.
    const beats = [[900, 'place'], [2300, 'whoosh'], [3700, 'pop'], [5100, 'ink_done'], [6500, 'giggle'], [8800, '']];
    beats.forEach(([at, sound], i) => { if (t >= (this.calm ? at * .5 : at) && this.beat < i) { this.beat = i; this[`at${i}`] = this.clock; if (sound) this.play(sound); if (i < 4) this.setCat('reach', 900); if (i === 5 && !this.told) { this.told = true; this.done({}); } } });
    if (b.at[0] < .3 && this.beat < 4) { if (b.at[0] < .02 || this.beat >= 3) this.stride(dt, .34); else { b.moving = false; if (!this.acting()) this.react('wow', 500); } }
    else b.moving = false;
    if (this.beat >= 4) { cat.x = lerp(cat.x, .62, 1 - Math.exp(-dt / 220)); cat.pose = 'hug'; }
    if (cat.act && t > cat.act.to) cat.act = null; if (b.act && t > b.act.to) b.act = null;
  }
  since_(i) { return this[`at${i}`] ? clamp((this.clock - this[`at${i}`]) / (this.calm ? 1 : 620)) : 0; }

  paintBack(ctx) { this.backdrop(ctx, this.L.tall ? 'den-tall' : 'den', this.L.art); }

  /** Her drawing, fitted into a place and still itself. */
  fit(lines, box, grow = 1) {
    if (!lines?.length) return null;
    const b = boxOf(lines), w = Math.max(.02, b[2] - b[0]), h = Math.max(.02, b[3] - b[1]), k = Math.min(box.w / w, box.h / h) * grow;
    return { k, map: p => [box.x + (p[0] - (b[0] + b[2]) / 2) * k, (box.top != null ? box.top + (p[1] - b[1]) * k : box.y + (p[1] - b[3]) * k)] };
  }

  paint() {
    const { ctx, L, kit, bear: b, cat, made } = this, wide = L.width, page = p => L.toPage(p);
    const x0 = L.left, x1 = L.left + wide, ridge = L.ridge, mid = (x0 + x1) / 2;
    // The ridge is her bridge again, from one stump to the other.
    const bridge = made.ridge.length ? made.ridge : [{ c: '#d7413b', p: [[0, 0], [.5, -.05], [1, 0]] }], a = ease(this.since_(0));
    const over = p => [x0 + clamp(p[0], -.04, 1.04) * wide, ridge + p[1] * wide * .55 * 1 - (1 - a) * L.H * .5];
    const lineY = (() => { const pts = bridge.flatMap(line => line.p.map(over)); return x => { let best = null; for (const p of pts) if (!best || Math.abs(p[0] - x) < Math.abs(best[0] - x)) best = p; return best[1]; }; })();
    const c = ease(this.since_(1));
    if (this.beat >= 1) this.paintCloth(lineY, x0, x1, c);
    if (this.beat >= 0) for (const line of bridge) this.ink(ctx, line, over, L.ink);
    // Her cover is the roof.
    const r = ease(this.since_(2));
    if (this.beat >= 2 && made.roof.length) { const f = this.fit(made.roof, { x: mid, y: lineY(mid) - L.ink * .4, w: wide * .62, h: L.tall ? L.H * .17 : L.H * .2 }); for (const line of made.roof) this.ink(ctx, line, p => { const q = f.map(p); return [q[0], q[1] - (1 - r) * L.H * .5]; }, L.ink * .9); }
    // Bear and Chellar underneath, and her light over them.
    const lampOn = ease(this.since_(3)), glow = lampOn * (this.calm ? 1 : 1 + Math.sin(this.clock / 380) * .05), hang = lineY(mid) + L.ink, lampY = hang + (L.grass - hang) * .16;
    if (lampOn > 0) { const g = ctx.createRadialGradient(mid, lampY + L.size * .3, 0, mid, lampY + L.size * .3, wide * .5 * glow); g.addColorStop(0, 'rgba(255,214,120,.62)'); g.addColorStop(.5, 'rgba(255,190,96,.26)'); g.addColorStop(1, 'rgba(255,180,90,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, L.W, L.H); }
    this.paintCat(page);
    const [bx, by] = page(b.at), act = b.act && this.clock >= b.act.from && !b.moving ? b.act.pose : '';
    this.paintFigure(bx, by, b.moving ? { walking: true } : { pose: act || (this.beat >= 4 ? 'hug' : 'wow') });
    if (lampOn > 0 && made.light.length) {
      const swing = this.calm ? 0 : Math.sin(this.clock / 700) * .05 + Math.sin((this.clock - this.lampAt) / 90) * .25 * Math.exp(-(this.clock - this.lampAt) / 500) * (this.lampAt ? 1 : 0);
      ctx.save(); ctx.translate(mid, hang); ctx.rotate(swing); ctx.strokeStyle = '#6d4a34'; ctx.lineWidth = L.ink * .24; ctx.beginPath(); ctx.moveTo(0, -L.ink * .4); ctx.lineTo(0, L.size * .16); ctx.stroke();
      const f = this.fit(made.light, { x: 0, top: L.size * .16, w: L.size * 1.15, h: L.size * .5 }), w = Math.max(5, L.ink * .5);
      for (const line of made.light) { for (const [k, alpha, colour] of [[3, .16 * lampOn, '#ffd27a'], [1.25, 1, line.c], [.55, lampOn, '#fff3c4']]) { ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = colour; ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = w * k; ctx.beginPath(); line.p.map(f.map).forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.stroke(); ctx.restore(); } }
      ctx.restore();
    }
  }

  /** Bear's blanket hung over her line, front open. It is cut into narrow strips and each one
   *  starts at her line, so a wavy ridge makes a wavy den and a steep one a steep den. */
  paintCloth(lineY, x0, x1, k) {
    const { ctx, L } = this, img = this.images['den-cloth']; if (!img) return;
    const wide = (x1 - x0) * 1.02, left = (x0 + x1) / 2 - wide / 2, foot = L.grass + L.size * .07;
    if (this.clothFor !== L) {
      this.clothFor = L; this.hung = null; const n = Math.ceil(wide / 1.5), raw = Array.from({ length: n }, (_, i) => clamp(lineY(left + (i + .5) * wide / n), L.ridge - L.H * .16, L.ridge + L.H * .12)), reach = Math.ceil(n * .03);
      this.hem = raw.map((_, i) => { let sum = 0, many = 0; for (let j = Math.max(0, i - reach); j <= Math.min(n - 1, i + reach); j++) { sum += raw[j]; many++; } return sum / many - L.ink * .35; });
    }
    if (this.hung) { ctx.drawImage(this.hung.page, left, this.hung.top, wide, foot - this.hung.top); return; }
    const n = this.hem.length, w = wide / n, cut = img.width / n;
    const strips = (to, ox, oy, k) => { for (let i = 0; i < n; i++) to.drawImage(img, i * cut, 0, cut, img.height, ox + i * w, this.hem[i] - oy, w + .6, (foot - this.hem[i]) * k); };
    strips(ctx, left, 0, k);
    // Once it hangs still it is one picture, not hundreds of strips a frame.
    if (k >= 1) { const top = Math.min(...this.hem), dpr = ctx.getTransform?.().a || 1, page = document.createElement('canvas'); page.width = Math.ceil(wide * dpr); page.height = Math.ceil((foot - top) * dpr); const to = page.getContext('2d'); to.scale(page.width / wide, page.height / (foot - top)); strips(to, 0, top, 1); this.hung = { page, top }; }
  }
}

/** Her drawings set out on the quilt they sleep under: the way in a band, two beside it. */
export function quiltMarks(made) {
  const { ridge, roof, light } = denParts(made || {}), places = [[ridge, [.12, .14, .76, .2]], [roof, [.1, .42, .38, .3]], [light, [.54, .42, .36, .32]]], out = [];
  for (const [lines, [x, y, w, h]] of places) {
    if (!lines.length) continue;
    const b = boxOf(lines), bw = Math.max(.02, b[2] - b[0]), bh = Math.max(.02, b[3] - b[1]), k = Math.min(w / bw, h / bh);
    for (const line of lines) out.push({ color: line.c, points: line.p.map(p => [clamp(x + w / 2 + (p[0] - (b[0] + b[2]) / 2) * k), clamp(y + h / 2 + (p[1] - (b[1] + b[3]) / 2) * k)]) });
  }
  return out;
}
