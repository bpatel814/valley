// rain.js - the second problem: it is pouring, and Bear will not go out in it.
//
// The rain is real rain. Every drop stops at the first ink it meets, so a line keeps him
// dry the moment it passes over him, a hole drips on his nose, a bowl fills and tips, and
// a scribble drinks until it wrings itself out. cover.js reads it; the drops show why.
import { readCover, skyline } from './cover.js';
import { WayScene, STAND, PERCH, boxOf, near, clamp, ease, lerp } from './scene.js';

const WET = { x0: -.46, x1: 1.5, n: 196 };

export function rainLayout(W, H) {
  const tall = W / H < .92, art = tall ? [1024, 1536, .744] : [1536, 1024, .755];
  const left = W * (tall ? .335 : .3), width = W * (tall ? .5 : .48), k = Math.max(W / art[0], H / art[1]);
  const grass = Math.min(0, Math.max(H - art[1] * k, (H - art[1] * k) / 2)) + art[1] * k * art[2], size = Math.min(W, H) * (tall ? .23 : .22);
  return { W, H, tall, left, width, grass, size, bear: size / width, art: art[2],
    ink: Math.max(14, width * .034), toPage: p => [left + p[0] * width, grass + p[1] * width], toGap: (x, y) => [(x - left) / width, (y - grass) / width] };
}

export class RainAct extends WayScene {
  constructor(options) {
    super(options); this.asks = ['way_rain'];
    this.drop = Array.from({ length: this.calm ? 60 : 210 }, (_, i) => ({ x: lerp(WET.x0, WET.x1, (i * .618034) % 1), y: -1.6 * ((i * .7548) % 1), v: 1.5 + (i % 7) * .09 }));
    this.splash = []; this.read = readCover([]); this.drip = 0; this.fill = 0; this.soak = 0; this.hold = 0; this.gone = 0;
    if (this.lines.length) { this.skipIntro(); this.settle({ resumed: true }); }
  }
  place(W, H) { return rainLayout(W, H); }
  ambient(dt) { this.sky = new Array(WET.n).fill(null); this.tickRain(dt); }
  /** Who has to be dry: Bear, and later a small friend beside him, under the same cover. */
  who() { return this.hard ? { x: STAND + .13, half: .3, head: this.headAt() } : { x: STAND, half: .155, head: this.headAt() }; }
  headAt() { return -(this.L?.bear || .4) * .92; }

  tickIntro() {
    const t = this.clock - this.since, { cat, bear } = this;
    if (this.calm) { this.skipIntro(); return; }
    // Chellar goes by with the blanket over his ears. Bear puts one foot out. Plink.
    cat.blanket = true;
    if (t < 1500) { cat.pose = 'leap'; const u = t / 1500; cat.x = lerp(-.75, PERCH, u); cat.y = -.13 * Math.abs(Math.sin(u * Math.PI * 4)); if (!this.heard) { this.heard = 1; this.play('whoosh'); } }
    else { cat.pose = 'sit'; cat.x = PERCH; cat.y = 0; }
    if (t < 700) { bear.at = [-.62, 0]; } else if (t < 1900) { if (bear.at[0] < STAND) this.stride(16, .42); else { bear.moving = false; bear.at = [STAND, 0]; } }
    else if (t < 2700) { bear.moving = false; bear.at = [STAND, 0]; if (this.heard < 2) { this.heard = 2; this.play('bubble'); this.react('land', 800); } }
    else this.skipIntro();
  }
  skipIntro() {
    if (!this.intro) return;
    this.phase = 'ready'; this.since = this.clock; this.bear.at = [STAND, 0]; this.bear.moving = false;
    Object.assign(this.cat, { x: PERCH, y: 0, pose: 'sit', act: null, blanket: true });
  }

  /** Lifted: is he dry now? What is hers and over him stays; what is not lets go. */
  settle({ resumed = false, undone = false } = {}) {
    const was = this.read; let read = readCover(this.lines.map(line => line.p), this.who());
    const keep = []; let knot = null;
    this.lines.forEach((line, i) => {
      const kind = read.kinds[i];
      if (kind === 'cover') keep.push(line);
      else if (kind === 'knot' && !knot && read.kind === 'sponge') knot = line;
      else if (kind !== 'tap') this.fall(line);
    });
    this.lines = keep;
    this.read = read = readCover(keep.map(line => line.p), this.who());
    this.fill = 0; this.since = this.clock;
    if (knot) { this.sponge = { line: knot, from: this.clock }; this.phase = 'sponge'; this.tries++; this.clue(null); return; }
    if (read.kind === 'dry') {
      this.phase = 'cross'; this.hold = 0; this.clue(null); this.setCat('wow', 1e9);
      if (!resumed) this.play(this.tries ? 'ink_fix' : 'ink_step');
      this.crossed({ tries: this.tries }); return;
    }
    this.phase = 'ready';
    if (undone || resumed) return;
    if (read.kind === 'blank') { if (this.falling.length) { this.tries++; this.setCat('laugh', 1500, 500); } return; }
    this.tries++; this.play(was.kind === 'open' && read.kind === 'open' && read.share > was.share + .1 ? 'ink_step' : 'ink_hint');
    this.pointAt = this.clock + (read.kind === 'bowl' ? 4200 : 1300);
  }

  step(dt) {
    const b = this.bear, t = this.clock - this.since;
    this.sky = skyline([...this.lines, ...(this.live ? [this.live] : [])].map(line => line.p.map(p => [p[0] + this.shift(), p[1] + this.lift0()])), WET.x0, WET.x1, WET.n, { from: -4, to: .02 });
    if (this.phase === 'sponge') this.tickSponge(t);
    if (this.phase === 'ready' && this.read.kind === 'bowl') this.tickBowl(t);
    if (this.phase === 'cross') {
      this.hold = clamp(t / 420);
      if (t > 520) this.stride(dt, .4);
      if (b.at[0] >= PERCH - .25) { this.phase = 'gone'; this.since = this.clock; b.moving = false; this.play('ink_done'); }
    }
    if (this.phase === 'gone') this.tickGone(this.clock - this.since, dt);
    this.tickRain(dt);
  }

  /** Once he has it, her cover goes where he goes. */
  shift() { return this.over ? (this.stolen ? this.cat.x - PERCH + .02 : 0) + this.bear.at[0] - STAND : 0; }
  lift0() { const step = this.bear.moving && !this.calm ? Math.abs(Math.sin(this.clock / 130)) * .012 : 0; if (this.stolen) return (this.sinks || 0) + this.cat.y * .7; return (this.sinks || 0) * ease(this.hold) - step; }

  tickRain(dt) {
    const s = dt / 1000, cell = (WET.x1 - WET.x0) / WET.n, bx = this.bear.at[0], head = this.headAt();
    let nose = false;
    for (const d of this.drop) {
      const y0 = d.y; d.y += d.v * s;
      const top = this.sky[Math.floor((d.x - WET.x0) / cell)];
      let stop = null;
      if (top !== null && top !== undefined && y0 <= top && d.y >= top) stop = top;
      else if (Math.abs(d.x - bx) < .13 && y0 <= head && d.y >= head && !this.intro) { stop = head; nose = true; }
      else if (d.y >= 0) stop = 0;
      if (stop === null) continue;
      if (this.splash.length < 70) this.splash.push({ x: d.x, y: stop, at: this.clock });
      if (stop < 0 && this.phase === 'ready' && this.read.kind === 'bowl' && stop !== head) this.fill = Math.min(1, this.fill + .012);
      d.y = -1.5 - ((d.x * 7919) % 1) * .3; d.x = lerp(WET.x0, WET.x1, Math.abs(Math.sin(d.x * 91.7 + this.clock)) % 1);
    }
    this.splash = this.splash.filter(p => this.clock - p.at < 240);
    // Rain on his nose: he screws up his face. Ink over him and he looks up at it.
    if (!['ready'].includes(this.phase)) return;
    const over = this.sky.slice(Math.floor((bx - .13 - WET.x0) / cell), Math.floor((bx + .13 - WET.x0) / cell)), dry = over.filter(y => y !== null && y < head + .05).length / over.length;
    this.dryness = lerp(this.dryness || 0, dry, .12);
    if (nose && dry < .85 && this.clock - this.drip > 1500) { this.drip = this.clock; this.react('land', 420); if (!this.live) this.play('bubble'); }
  }

  /** A bowl: it fills, it wobbles, and all of it comes down at once. */
  tickBowl(t) {
    this.fill = Math.max(this.fill, clamp((t - 300) / 2300));
    if (this.fill < 1 || this.poured) return;
    this.poured = this.clock; this.play('splash'); this.react('land', 1700, 120); this.setCat('laugh', 2000, 500);
  }

  /** A scribble drinks, swells, and wrings itself out over him. */
  tickSponge(t) {
    this.soak = ease(t / 1500);
    if (t > 1650 && !this.sponge.wrung) { this.sponge.wrung = this.clock; this.play('splash'); this.setCat('laugh', 2200, 400); }
    if (t > 2500) { this.bear.wig = this.sponge.line; this.sponge = null; this.soak = 0; this.phase = 'ready'; this.since = this.clock; this.quiet = 0; this.react('land', 900); this.play('giggle'); this.pointAt = this.clock + 1500; this.changed(); }
  }

  /** He gets there, holds it over the pair of them, and that is stolen too. */
  tickGone(t, dt) {
    const b = this.bear, { cat } = this;
    if (t > 120) this.cheer(); t -= 1100;
    if (t < 0) { this.wave(); cat.act = null; cat.pose = 'wow'; }
    else if (t < 900) { this.react('hug', 80); cat.act = null; cat.pose = 'reach'; }
    else if (t < 1250) { cat.pose = 'crouch'; if (!this.took) { this.took = true; this.play('pop'); } }
    else if (t < 2750) { if (!this.stolen) { this.stolen = true; this.from = b.at[0]; this.play('whoosh'); } // Two bounces, slowly enough to see that it is hers he is carrying.
      const u = (t - 1250) / 1500; cat.pose = 'leap'; cat.x = PERCH + 1.15 * u * (.55 + .45 * u); cat.y = -.13 * Math.abs(Math.sin(u * Math.PI * 2)); this.react('wow', 80); }
    else if (t < 3500) { this.react('laugh', 80); cat.x = 3; }
    if (t > (this.calm ? 0 : 3700)) { cat.x = 3; this.stolen = true; this.rest({ lines: this.lines, tries: this.tries, helped: this.helped }); }
  }

  tickHelp(dt) {
    if (this.live || this.wantAt || this.phase !== 'ready') { this.quiet = 0; return; }
    this.quiet += dt;
    if (!this.acting() && this.quiet % 4200 < 1300) this.react('reach', 60);
    const ask = level => {
      const h = this.headAt(), g = this.read.kind === 'open' ? this.read.gaps[0] : [this.who().x - this.who().half - .08, this.who().x + this.who().half + .08], y = this.read.kind === 'open' ? h - .1 : h - .08, up = (g[1] - g[0]) * (this.read.kind === 'open' ? .12 : .34);
      this.clue({ gap: Array.from({ length: 13 }, (_, i) => [lerp(g[0] - .02, g[1] + .02, i / 12), y - up * Math.sin(Math.PI * i / 12)]), tries: this.tries, level, why: this.read.kind });
    };
    if (this.pointAt && this.clock >= this.pointAt) { this.pointAt = 0; this.level = 1; if (this.read.kind === 'open') this.tell('way_drip'); ask(this.tries > 2 ? 3 : 1); }
    if (this.quiet > (this.tries ? 8000 : 6500) && this.level < 2) { this.level = 2; if (this.tries) this.helped = true; ask(3); }
    if (this.quiet > 26000) { this.quiet = 0; this.level = 1; }
  }
  begin(p, color) { const ok = super.begin(p, color); if (ok) { this.poured = 0; this.fill = 0; this.pointAt = 0; } return ok; }

  // -------------------------------------------------------------------- painting
  paintBack(ctx) { this.backdrop(ctx, this.L.tall ? 'rain-tall' : 'rain', this.L.art); }

  paint() {
    const { ctx, L, kit, bear: b } = this, page = p => L.toPage(p), dx = this.shift(), dy = this.lift0();
    this.paintDrops(page, 0);
    this.paintCat(page);
    const held = line => p => page([p[0] + dx, p[1] + dy]);
    const wring = this.poured ? clamp((this.clock - this.poured) / 420) : 0;
    // Once it is his he holds it up by a pole, behind his face, right to the underside of
    // whatever she drew over it.
    if (this.over && this.lines.length && this.cat.x < 2) {
      const his = this.stolen, at = his ? this.cat.x + .06 : STAND + dx + .05, box = boxOf(this.lines), near = this.lines.flatMap(line => line.p).filter(p => Math.abs(p[0] + dx - at) < .05).map(p => p[1] + dy);
      const top = page([at, near.length ? Math.max(...near) : box[3] + dy]), paw = his ? page([this.cat.x + .04, this.cat.y - L.bear * .34]) : page([b.at[0] + L.bear * .2, -L.bear * .3]);
      if (top[1] < paw[1] - L.size * .2) kit.stroke([paw, [lerp(paw[0], top[0], .5) + 2, lerp(paw[1], top[1], .5)], top], '#7b4a2d', L.ink * .42);
    }
    if (this.hard) { const out = this.phase === 'peek' && this.leaving ? .3 : .34, [kx, ky] = page([b.at[0] + out, 0]), k = L.size * .5, wet = (this.phase === 'ready' || this.intro) && !this.calm ? Math.sin(this.clock / 45) * .03 : 0, hop = b.moving && !this.calm ? Math.abs(Math.sin(this.clock / 95)) * L.size * .05 : 0; if (!this.intro || b.at[0] >= STAND) { kit.shadow(kx, ky, k * .5, .25); kit.draw('kitty', kx, ky - hop, k, null, wet, .5, .99); } }
    this.paintBear(page);
    for (const line of this.lines) { this.ink(ctx, line, held(line), L.ink); this.paintGlint(line, held(line)); }
    if (this.read.kind === 'bowl' && this.phase === 'ready' && !this.live) this.paintPool(page, wring);
    if (this.sponge) {
      const k = 1 + this.soak * .5, box = boxOf([this.sponge.line]), mid = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2], out = this.sponge.wrung ? clamp((this.clock - this.sponge.wrung) / 700) : 0;
      const squeeze = 1 - out * .5, shake = out ? Math.sin(this.clock / 24) * .012 * (1 - out) : 0, sag = this.soak * .05 + out * (this.headAt() - mid[1] - .05);
      this.ink(ctx, this.sponge.line, p => page([mid[0] + (p[0] - mid[0]) * k * squeeze + shake, mid[1] + (p[1] - mid[1]) * k * squeeze + sag]), L.ink * (1 + this.soak * .55) * squeeze);
      if (this.sponge.wrung) this.paintPour(page, mid[0], mid[1] + sag, (box[2] - box[0]) * .8, this.sponge.wrung);
    }
    for (const f of this.falling) this.paintLoose(f);
    if (this.poured) { const box = boxOf(this.lines); this.paintPour(page, (box[0] + box[2]) / 2, box[3], (box[2] - box[0]) * .5, this.poured); }
    this.paintPeek(); this.paintDrops(page, 1);
    if (this.live) this.ink(ctx, this.live, page, L.ink);
  }

  paintBear(page) {
    const b = this.bear, act = b.act && this.clock >= b.act.from && !b.moving ? b.act.pose : '';
    const [x, y] = page(b.at), dry = (this.dryness || 0) > .85;
    if (b.moving) this.paintFigure(x, y, { walking: true });
    else this.paintFigure(x, y, { pose: act || (this.over ? 'reach' : dry ? 'wow' : 'peek') });
  }

  paintDrops(page, front) {
    const { ctx, L } = this, len = L.width * (front ? .05 : .036), wide = L.width * (front ? .0125 : .009);
    ctx.save(); ctx.lineCap = 'round';
    // Fat painted drops: a tail, a round belly, and a glint on the near ones.
    const mine = this.drop.filter((_, i) => i % 3 === (front ? 0 : 1) || (!front && i % 3 === 2)).map(d => page([d.x, d.y]));
    ctx.fillStyle = front ? '#3f86cf' : 'rgba(92,136,196,.62)'; ctx.beginPath();
    for (const [x, y] of mine) { ctx.moveTo(x, y - len); ctx.quadraticCurveTo(x + wide * 1.1, y - wide * 1.6, x + wide * .62, y - wide * .5); ctx.quadraticCurveTo(x, y + wide * .35, x - wide * .62, y - wide * .5); ctx.quadraticCurveTo(x - wide * 1.1, y - wide * 1.6, x, y - len); }
    ctx.fill();
    if (front) { ctx.strokeStyle = 'rgba(236,249,255,.95)'; ctx.lineWidth = Math.max(1.5, wide * .26); ctx.beginPath(); for (const [x, y] of mine) { ctx.moveTo(x - wide * .22, y - wide * 1.5); ctx.lineTo(x - wide * .3, y - wide * .8); } ctx.stroke(); }
    if (front) { ctx.strokeStyle = '#5b9bdc'; ctx.lineWidth = Math.max(2, L.width * .006); for (const s of this.splash) { const k = (this.clock - s.at) / 240, [x, y] = page([s.x, s.y]), r = L.width * .022 * (.4 + k); ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(x - r * .8, y - r * .5, r, Math.PI * 1.25, Math.PI * 1.85); ctx.moveTo(x + r * .3, y - r * .9); ctx.arc(x + r * .8, y - r * .5, r, Math.PI * 1.15, Math.PI * 1.75); ctx.stroke(); } }
    ctx.restore();
  }

  /** The water in a bowl she drew: only where it would really stand. */
  paintPool(page, wring) {
    const { ctx } = this, box = boxOf(this.lines), n = 60, top = skyline(this.lines.map(line => line.p), box[0], box[2], n, { from: -4, to: 0 }), level = this.fill * (1 - wring);
    if (level < .02) return;
    let hi = -Infinity; const left = top.map(y => hi = y === null ? -Infinity : Math.max(hi, -y)); hi = -Infinity; const right = new Array(n); for (let i = n - 1; i >= 0; i--) right[i] = hi = top[i] === null ? -Infinity : Math.max(hi, -top[i]);
    const floor = Math.max(...top.filter(y => y !== null)); ctx.save(); ctx.fillStyle = 'rgba(96,178,226,.86)';
    for (let i = 0; i < n; i++) { if (top[i] === null) continue; const brim = Math.min(left[i], right[i]), y = lerp(floor, -brim, level) + (this.calm ? 0 : Math.sin(this.clock / 90 + i * .5) * .004); if (y >= top[i] - .004) continue; const [x0, y0] = page([lerp(box[0], box[2], i / n), y]), [x1, y1] = page([lerp(box[0], box[2], (i + 1) / n), top[i]]); ctx.fillRect(x0, y0, x1 - x0 + 1, y1 - y0); }
    ctx.restore();
  }

  paintPour(page, x, y, width, at) {
    const k = (this.clock - at) / 900; if (k > 1) return;
    const { ctx, L, kit } = this; ctx.save(); ctx.globalAlpha = 1 - ease(clamp(k * 1.6 - .6)); ctx.fillStyle = 'rgba(120,196,236,.9)';
    const [x0, y0] = page([x - width / 2, y]), [x1] = page([x + width / 2, y]), [, end] = page([0, lerp(y, this.headAt() * .7, ease(k * 2.4))]);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, y0 - 6, x1, y0); ctx.lineTo(lerp(x1, x0, .18), end); ctx.quadraticCurveTo((x0 + x1) / 2, end + L.size * .12, lerp(x0, x1, .18), end); ctx.closePath(); ctx.fill(); ctx.restore();
    if (k > .25) kit.draw('splash', (x0 + x1) / 2, end + L.size * .1, L.size * 1.15 * ease((k - .25) * 3), null, 0, .5, .8, false, clamp(1.5 - k * 1.5));
  }

  paintLoose(f) {
    const wet = f.wet ? this.clock - f.wet : 0, c = Math.cos(f.spin || 0), s = Math.sin(f.spin || 0);
    this.ink(this.ctx, f.line, p => { const x = p[0] - f.mid[0], y = p[1] - f.mid[1], flat = f.wet ? lerp(1, .16, ease(wet / 260)) : 1; return this.L.toPage([f.mid[0] + x * c - y * s, f.mid[1] + f.y + (x * s + y * c) * flat]); }, this.L.ink * .9, clamp(1.6 - wet / 1500));
    if (f.wet && wet < 500) { const [x, y] = this.L.toPage([f.mid[0], 0]); this.kit.draw('splash', x, y, this.L.size * .7 * ease(wet / 160), null, 0, .5, .8, false, 1 - wet / 500); }
  }
}
