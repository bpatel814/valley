// wind.js - a valley too wide for any bridge, and a wind blowing the right way. Chellar went
// over it hanging from the blanket.
//
// sail.js says what the wind does: it fills whatever ink closes round, even while she is still
// drawing it, and goes straight through whatever is open. Everything she draws hangs in the
// air here and nothing falls. When the sail is big enough and something of hers reaches Bear,
// it takes him across, with every face, pattern and tail she put on it.
import { readSail, inSail } from './sail.js';
import { WayScene, STAND, clamp, ease, lerp } from './scene.js';

const ART = { wide: { w: 1536, h: 1024, ground: .7207, a: .2598, b: .7949 }, tall: { w: 1024, h: 1536, ground: .7555, a: .2461, b: .7842 } };
const CLOTH = { '#d7413b': '#ffb9a8', '#265cc2': '#b4d3ff', '#138257': '#b5e6be' };
const FAR = 1.27, LAND = 1.075;              // Chellar's place on the far hill, and Bear's


export function windLayout(W, H) {
  const tall = W / H < .92, art = tall ? ART.tall : ART.wide, k = Math.max(W / art.w, H / art.h), ox = (W - art.w * k) / 2, oy = clamp((H - art.h * k) / 2, H - art.h * k, 0);
  const left = ox + art.a * art.w * k, width = (art.b - art.a) * art.w * k, grass = oy + art.ground * art.h * k, size = Math.min(W, H) * (tall ? .2 : .2);
  return { W, H, tall, left, width, grass, size, bear: size / width, k, ox, oy, ink: Math.max(13, width * .032), toPage: p => [left + p[0] * width, grass + p[1] * width], toGap: (x, y) => [(x - left) / width, (y - grass) / width] };
}

export class WindAct extends WayScene {
  constructor(options) {
    super(options); this.with = this.hard > 0; this.read = readSail([]); this.off = [0, 0]; this.swing = 0; this.full = 0; this.away = [];
    this.gusts = Array.from({ length: this.calm ? 9 : 24 }, (_, i) => ({ x: ((i * .618) % 1) * 2.6 - .8, y: -.05 - 1.15 * ((i * .7548) % 1), v: .8 + (i % 5) * .13, long: .16 + (i % 4) * .05, w: i * 1.7 }));
    this.puffs = []; this.resumed = this.lines.length > 0;
  }
  place(W, H) { return windLayout(W, H); }
  layout(W, H) { const first = !this.L; super.layout(W, H); if (first && this.resumed) { this.skipIntro(); this.settle({ resumed: true }); } }
  hand() { return [STAND + this.L.bear * .3, -this.L.bear * .74]; }
  least() { return (this.L.bear * .6) ** 2 * (this.with ? 2 : 1); }
  look(lines) { return readSail(lines.map(line => line.p), { hand: this.hand(), least: this.least() }); }

  tickIntro() {
    const t = this.clock - this.since, { cat, bear: b } = this; if (this.calm) { this.skipIntro(); return; }
    // He runs off the edge with it over his head, and it opens.
    if (t < 620) { cat.pose = 'leap'; cat.blanket = true; cat.x = lerp(-.75, -.03, t / 620); cat.y = -.05 * Math.abs(Math.sin(t / 90)); if (!this.heard) { this.heard = 1; this.play('whoosh'); } }
    else if (t < 2900) { const u = (t - 620) / 2280; cat.pose = 'reach'; cat.sail = true; cat.x = lerp(-.03, FAR, ease(u)); cat.y = -.36 * Math.sin(Math.PI * u) - .02 * Math.sin(t / 150); if (this.heard < 2) { this.heard = 2; this.play('spring'); } }
    else { cat.sail = false; cat.pose = t < 3200 ? 'land' : 'laugh'; cat.x = FAR; cat.y = 0; if (this.heard < 3) { this.heard = 3; this.play('meow'); } }
    if (t < 1500) { if (t < 40) b.at = [-.62, 0]; if (b.at[0] < STAND) this.stride(16, .5); else b.at = [STAND, 0]; } else { b.moving = false; b.at = [STAND, 0]; this.react('wow', 60); }
    if (t > 3900) this.skipIntro();
  }
  skipIntro() {
    if (!this.intro) return; this.phase = 'ready'; this.since = this.clock; this.bear.at = [STAND, 0]; this.bear.moving = false;
    Object.assign(this.cat, { x: FAR, y: 0, pose: 'sit', act: null, blanket: true, sail: false });
  }

  settle({ resumed = false, undone = false } = {}) {
    const was = this.read, first = this.look(this.lines); let knot = null;
    this.lines = this.lines.filter((line, i) => { if (first.kinds[i] === 'knot') { knot ||= line; this.blow(line); return false; } return first.kinds[i] !== 'tap'; });
    for (const line of this.lines) line.fresh = false;
    const read = this.read = knot ? this.look(this.lines) : first; this.since = this.clock; this.pointAt = 0; this.liveRead = null;
    if (read.why !== 'small' && read.why !== 'flies' && this.phase === 'hop') this.bear.at = [STAND, 0];
    if (knot) { this.tries++; this.phase = 'ready'; this.clue(null); this.react('wow', 1500, 150); this.setCat('laugh', 2000, 700); this.play('spring'); this.pointAt = this.lines.length ? this.clock + 2200 : 0; return; }
    if (read.why === 'flies') {
      this.phase = 'cross'; this.clue(null); if (!resumed) this.play(this.tries ? 'ink_fix' : 'ink_step');
      this.lines = this.lines.filter((line, i) => { if (['sail', 'string', 'mark'].includes(read.kinds[i])) return true; this.blow(line); return false; });
      this.read = this.look(this.lines); this.setCat('wow', 1e9); this.crossed({ tries: this.tries }); return;
    }
    this.phase = read.why === 'small' ? 'hop' : 'ready'; this.hops = 0;
    if (undone || resumed || read.why === 'blank') return;
    // Closing the shape is getting somewhere, even before it is tied to him.
    const order = { open: 0, small: 1, free: 2 }, better = was.why !== 'blank' && order[read.why] > (order[was.why] ?? -1);
    if (read.why === 'free' && was.why === 'blank') { this.play('ink_step'); this.pointAt = this.clock + 1500; return; }   // she is not finished, not wrong
    this.tries++; this.play(better ? 'ink_step' : 'ink_hint'); this.pointAt = this.clock + (read.why === 'small' ? 2600 : 1500);
    if (read.why === 'open') { this.react('wow', 1200, 200); this.setCat('laugh', 1400, 700); }
  }
  blow(line) { this.away.push({ line, at: this.clock, mid: [line.p.reduce((s, p) => s + p[0], 0) / line.p.length, line.p.reduce((s, p) => s + p[1], 0) / line.p.length] }); }

  step(dt) {
    const b = this.bear, { cat } = this, t = this.clock - this.since;
    // While it is still in her hand the wind already knows whether it is closed.
    if (this.live && (this.lookedAt || 0) + 110 < this.clock) { this.lookedAt = this.clock; const now = this.look([...this.lines, this.live]), had = this.liveRead?.mask || this.read.mask; this.liveRead = now; if (now.mask && !had) { this.full = 0; this.play('pop'); } }
    if (!this.live && !this.wantAt) this.liveRead = null;
    const shown = this.liveRead || this.read; this.full = shown.mask ? Math.min(1, this.full + dt / 260) : 0;
    this.tickWind(dt, shown.mask);
    this.away = this.away.filter(a => this.clock - a.at < 2600);
    if (this.phase === 'hop') { const n = Math.floor(t / 620), u = (t % 620) / 620; if (n < 4 && !this.live) { b.at = [STAND, -.1 * Math.sin(Math.PI * u)]; this.off = [0, b.at[1]]; if (n !== this.hops) { this.hops = n; this.play('boing'); } this.react(n % 2 ? 'wow' : 'reach', 40); } else { b.at = [STAND, 0]; this.off = [0, 0]; this.phase = 'ready'; this.since = this.clock; } }
    else if (this.phase === 'cross') this.tickFly(t);
    else if (this.phase === 'gone') this.tickGone(t, dt);
    else if (this.phase === 'ready') this.off = [0, 0];
  }

  tickWind(dt, mask) {
    for (const g of this.gusts) {
      g.x += g.v * dt / 1000 * (this.calm ? .35 : 1); const y = g.y + .025 * Math.sin(g.x * 5 + g.w);
      // It stops at the cloth, and that is what holds the cloth up.
      if (mask && !g.held && inSail(mask, g.x - this.off[0], y - this.off[1])) { g.held = this.clock; this.puffs.push({ x: g.x, y, at: this.clock }); }
      if (g.x > 2 || (g.held && this.clock - g.held > 260)) { g.held = 0; g.x = -.75 - (g.w % .4); g.y = -.05 - 1.15 * (((g.w += .7548) * .37) % 1); }
    }
    this.puffs = this.puffs.filter(p => this.clock - p.at < 420);
  }

  /** Up on his toes, up off his toes, and over. */
  tickFly(t) {
    const b = this.bear, tug = this.calm ? 80 : 760, long = this.calm ? 700 : 4300, top = this.read.box ? this.L.grass / this.L.width + this.read.box[1] - .04 : .3, rise = clamp(top, .1, .34), far = LAND - STAND;
    if (t < tug) { this.off = [0, -.012 * Math.abs(Math.sin(t / 55))]; b.at = [STAND, this.off[1]]; if (!this.up) { this.up = 1; this.play('whoosh'); } return; }
    const u = clamp((t - tug) / long), e = u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u); b.fly = true;
    this.off = [far * e, -rise * Math.sin(Math.PI * u) ** .7 - (this.calm ? 0 : .014 * Math.sin(t / 260))]; this.swing = this.calm ? 0 : Math.sin(t / 420) * .1 + .16 * Math.sin(Math.PI * u); b.at = [STAND + this.off[0], u < 1 ? this.off[1] : 0];
    if (u > .42 && u < .46 && !this.sang) { this.sang = 1; this.play('twinkle'); }
    if (u >= 1) { b.fly = false; this.swing = 0; this.off = [far, 0]; b.at = [STAND + far, 0]; this.phase = 'gone'; this.since = this.clock; this.play('ink_done'); this.react('land', 500); }
  }

  /** Lovely, thinks Chellar, and has that as well. */
  tickGone(t, dt) {
    const b = this.bear, { cat } = this, far = LAND - STAND;
    if (t < 1000) { if (t > 500) this.react('laugh', 80); cat.act = null; cat.pose = t < 600 ? 'wow' : 'reach'; }
    else if (t < 1300) cat.pose = 'crouch';
    else if (t < 3000) { if (!this.stolen) { this.stolen = true; this.play('whoosh'); } const u = (t - 1300) / 1700; cat.pose = 'reach'; cat.x = FAR + .95 * u * (.4 + .6 * u); cat.y = -.42 * u; this.off = [far + (cat.x - FAR) + .1, cat.y + .06]; this.react('wow', 80); }
    else { cat.x = 3; this.off = [4, 0]; if (t < 3600) this.react('laugh', 80); else this.stride(dt, .55); }
    if (t > (this.calm ? 900 : 4400) && !this.told) { this.told = true; const body = this.lines.filter((_, i) => this.read.kinds[i] !== 'string'); this.done({ lines: this.lines, tries: this.tries, helped: this.helped, kite: body.length ? body : this.lines }); }
  }
  get over() { return this.phase === 'cross' || this.phase === 'gone'; }

  tickHelp(dt) {
    if (this.live || this.wantAt || this.phase !== 'ready') { this.quiet = 0; return; }
    this.quiet += dt; const { why, gap } = this.read;
    if (!this.acting() && this.quiet % 3800 < 1500) this.react('reach', 60);
    const hand = this.hand(), ring = Array.from({ length: 25 }, (_, i) => { const a = Math.PI / 2 + i / 24 * Math.PI * 2, r = Math.sqrt(this.least()) * .8; return [hand[0] + r * 1.4 + r * Math.cos(a), hand[1] - r * 2 + r * 1.15 * Math.sin(a)]; });
    const ask = level => this.clue({ gap: gap || ring, tries: this.tries, level, why });
    if (this.pointAt && this.clock >= this.pointAt) { this.pointAt = 0; this.level = 1; ask(this.tries > 2 ? 3 : 1); }
    if (this.quiet > (this.tries ? 8000 : 6500) && this.level < 2) { this.level = 2; if (this.tries) this.helped = true; ask(3); }
    if (this.quiet > 26000) { this.quiet = 0; this.level = 1; }
  }
  begin(p, color) { const ok = super.begin(p, color); if (ok) { this.pointAt = 0; this.lookedAt = 0; if (this.phase === 'hop') { this.phase = 'ready'; this.bear.at = [STAND, 0]; this.off = [0, 0]; } } return ok; }

  // -------------------------------------------------------------------- painting
  paintBack(ctx) {
    const { L } = this, img = this.images[L.tall ? 'wind-tall' : 'wind'] || this.images[L.tall ? 'wind' : 'wind-tall'], art = L.tall ? ART.tall : ART.wide;
    if (img) ctx.drawImage(img, L.ox, L.oy, art.w * L.k, art.h * L.k);
  }

  /** The cloth: paper in the colour of her line, with two thin sticks behind it. */
  makeCloth(mask, color, box) {
    if (typeof document === 'undefined') return null;
    const small = document.createElement('canvas'); small.width = mask.w; small.height = mask.h; const g = small.getContext('2d'), data = g.createImageData(mask.w, mask.h);
    for (let n = 0; n < mask.on.length; n++) if (mask.on[n]) { data.data[n * 4] = data.data[n * 4 + 1] = data.data[n * 4 + 2] = data.data[n * 4 + 3] = 255; } g.putImageData(data, 0, 0);
    const zoom = 6, big = document.createElement('canvas'); big.width = mask.w * zoom; big.height = mask.h * zoom; const c = big.getContext('2d'); c.imageSmoothingEnabled = true; c.drawImage(small, 0, 0, big.width, big.height);
    c.globalCompositeOperation = 'source-atop'; const at = p => [(p[0] - mask.x) / mask.cell * zoom, (p[1] - mask.y) / mask.cell * zoom], a = at([box[0], box[1]]), b = at([box[2], box[3]]);
    const shade = c.createLinearGradient(a[0], a[1], b[0], b[1]); shade.addColorStop(0, '#fffdf4'); shade.addColorStop(1, CLOTH[color] || '#ffe9c4'); c.fillStyle = shade; c.fillRect(0, 0, big.width, big.height);
    c.strokeStyle = 'rgba(150,104,60,.55)'; c.lineWidth = zoom * .55; c.beginPath(); const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; c.moveTo(m[0], a[1]); c.lineTo(m[0], b[1]); c.moveTo(a[0], m[1]); c.quadraticCurveTo(m[0], m[1] - (b[1] - a[1]) * .22, b[0], m[1]); c.stroke();
    return big;
  }

  paint() {
    const { ctx, L, bear: b, cat } = this, page = p => L.toPage(p), flap = this.calm ? 0 : 1, shown = this.liveRead || this.read;
    this.paintGusts(page);
    if (cat.sail) { const [cx, cy] = page([cat.x, cat.y]); this.kit.draw('blanket', cx + L.size * .1, cy - L.size * 1.15, L.size * 1.05, null, 1.05 + Math.sin(this.clock / 160) * .07, .5, .4); const was = cat.blanket; cat.blanket = false; this.paintCat(page); cat.blanket = was; }
    else { const was = cat.blanket; if (this.stolen) cat.blanket = false; this.paintCat(page); cat.blanket = was; }
    const [x, y] = page(b.at), pose = b.act && this.clock >= b.act.from && !b.moving ? b.act.pose : '';
    if (this.with) { const kx = x - L.size * (b.fly || this.phase === 'gone' ? .3 : .62), ky = y - (b.fly ? L.size * .2 : 0), k = L.size * .48; if (!b.fly) this.kit.shadow(kx, ky, k * .5, .26); this.kit.draw('kitty', kx, ky, k, null, b.fly ? .12 + this.swing : 0, .5, .99); }
    if (b.moving) this.paintFigure(x, y, { walking: true });
    else this.paintFigure(x, y, { pose: b.fly ? 'reach' : pose || (this.phase === 'cross' ? 'reach' : 'peek'), shadow: b.at[1] > -.02, tilt: b.fly ? this.swing * 1.4 : 0 });

    // Everything of hers, held up by the wind and going where it goes.
    const hold = shown.grip || this.hand(), [hx, hy] = page([hold[0] + this.off[0], hold[1] + this.off[1]]), [gx, gy] = page(hold);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(this.swing * .5 + (shown.mask && flap ? Math.sin(this.clock / 520) * .012 : 0)); ctx.translate(-gx, -gy);
    if (shown.mask && this.full > 0) {
      const color = this.lines[shown.kinds.indexOf('sail')]?.c || this.live?.c || '#d7413b'; if (this.clothOf !== shown.mask) { this.clothOf = shown.mask; this.cloth = this.makeCloth(shown.mask, color, shown.box); }
      if (this.cloth) { const [mx, my] = page([shown.mask.x, shown.mask.y]); ctx.globalAlpha = .94 * ease(this.full); ctx.drawImage(this.cloth, mx, my, shown.mask.w * shown.mask.cell * L.width, shown.mask.h * shown.mask.cell * L.width); ctx.globalAlpha = 1; }
    }
    this.lines.forEach((line, i) => { const loose = this.read.kinds[i] === 'loose' && flap; this.ink(ctx, line, p => { const [px, py] = page(p); return loose ? [px, py + Math.sin(this.clock / 110 + p[0] * 16) * L.ink * .22] : [px, py]; }, L.ink); });
    ctx.restore();
    if (shown.tied && !this.stolen && b.at[0] < LAND + .01) { const [px, py] = [x + L.size * .3, y - L.size * .72]; this.kit.stroke([[px, py], [hx, hy]], '#fff3d6', L.ink * .3); }
    for (const a of this.away) this.paintAway(a);
    if (this.live) this.ink(ctx, this.live, page, L.ink);
  }
  /** A tangle is no use to the wind but it does like rolling it away. */
  paintAway(a) {
    const t = (this.clock - a.at) / 1000, spin = t * 5, c = Math.cos(spin), s = Math.sin(spin), k = Math.max(.4, 1 - t * .3);
    this.ink(this.ctx, a.line, p => { const x = (p[0] - a.mid[0]) * k, y = (p[1] - a.mid[1]) * k; return this.L.toPage([a.mid[0] + t * .35 + t * t * .55 + x * c - y * s, a.mid[1] - .12 * Math.abs(Math.sin(t * 4)) + x * s + y * c]); }, this.L.ink * .85, clamp(2.4 - t));
  }
  paintGusts(page) {
    const { ctx, L } = this; ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.62)'; ctx.lineWidth = Math.max(2.5, L.width * .0075);
    for (const g of this.gusts) { if (g.held) continue; ctx.beginPath(); for (let i = 0; i <= 8; i++) { const x = g.x - g.long * (1 - i / 8), [px, py] = page([x, g.y + .025 * Math.sin(x * 5 + g.w)]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    for (const p of this.puffs) { const u = (this.clock - p.at) / 420, [x, y] = page([p.x, p.y]), r = L.width * .03 * (.5 + u); ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.arc(x - r * .6, y, r, Math.PI * .6, Math.PI * 1.4); ctx.stroke(); }
    ctx.restore();
  }
}
