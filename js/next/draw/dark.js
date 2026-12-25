// dark.js - the third problem: Chellar has gone into the tunnel, and it is dark in there.
//
// Her ink glows. Wherever she draws, the tunnel appears around it, so she finds out what is
// in there by drawing, and Bear follows the light while she is still making it. A closed
// shape is a lamp and shines further. light.js decides what is lit; this paints it.
import { readLight, lamp, lit, LIGHT } from './light.js';
import { WayScene, STAND, PERCH, boxOf, clamp, ease, lerp } from './scene.js';

const NIGHT = 'rgba(16,12,42,.94)';
// Two friends who were in there all along. In the dark they are only eyes.
const HIDING = [{ id: 'spider', x: .34, size: .5, eyes: '#ffe27a' }, { id: 'kitty', x: .72, size: .62, eyes: '#bfe8ff' }];

export function darkLayout(W, H) {
  const tall = W / H < .92, art = tall ? [1024, 1536, .752] : [1536, 1024, .775];
  const left = W * (tall ? .22 : .2), width = W * (tall ? .6 : .6), k = Math.max(W / art[0], H / art[1]);
  const grass = Math.min(0, Math.max(H - art[1] * k, (H - art[1] * k) / 2)) + art[1] * k * art[2], size = Math.min(W, H) * (tall ? .22 : .205);
  return { W, H, tall, left, width, grass, size, bear: size / width, art: art[2],
    ink: Math.max(13, width * .026), toPage: p => [left + p[0] * width, grass + p[1] * width], toGap: (x, y) => [(x - left) / width, (y - grass) / width] };
}

export class DarkAct extends WayScene {
  constructor(options) {
    super(options);
    // Later on a line only just glows, and it is the closed shapes that shine.
    this.asks = ['way_dark']; this.dim = LIGHT.line * (this.hard ? .62 : 1);
    this.read = readLight([]); this.flies = []; this.seen = new Set(); this.night = 0;
    if (this.lines.length) { this.skipIntro(); this.settle({ resumed: true }); }
  }
  place(W, H) { return darkLayout(W, H); }

  tickIntro() {
    const t = this.clock - this.since, { cat, bear } = this;
    if (this.calm) { this.skipIntro(); return; }
    cat.blanket = true;
    if (t < 1100) { cat.pose = 'leap'; const u = t / 1100; cat.x = lerp(-.5, PERCH - .04, u); cat.y = -.1 * Math.abs(Math.sin(u * Math.PI * 3)); if (!this.heard) { this.heard = 1; this.play('whoosh'); } }
    else { cat.pose = 'sit'; cat.x = PERCH - .04; cat.y = 0; }
    this.night = ease((t - 700) / 900);
    if (t < 1500) { bear.at = [Math.max(bear.at[0], -.4), 0]; if (t < 60) bear.at = [-.4, 0]; if (bear.at[0] < STAND) this.stride(16, .3); else bear.moving = false; }
    else if (t < 2500) { bear.moving = false; bear.at = [STAND, 0]; this.react('wow', 80); }
    else this.skipIntro();
  }
  skipIntro() {
    if (!this.intro) return;
    this.phase = 'ready'; this.since = this.clock; this.night = 1; this.bear.at = [STAND, 0]; this.bear.moving = false;
    Object.assign(this.cat, { x: PERCH - .04, y: 0, pose: 'sit', act: null, blanket: true });
  }

  /** Everything that shines now, the line in her hand included. */
  shining() {
    const live = this.live && this.live.p.length > 1 ? this.live : null;
    if (live && (this.liveAt || 0) + 70 < this.clock) { this.liveAt = this.clock; const l = lamp(live.p, this.dim); this.liveLamp = { ...l, lamp: false, reach: l.knot && !this.calm ? this.dim * (.5 + .3 * Math.sin(this.clock / 37)) : this.dim }; }
    if (!live) this.liveLamp = null;
    return [...this.lamps(), ...(this.liveLamp?.at?.length ? [this.liveLamp] : []), ...this.blooming()];
  }
  /** Just lifted: it stays lit, and a closed shape opens out into the lamp it is. */
  blooming() {
    const fresh = this.lines.filter(line => line.fresh);
    return fresh.map(line => { line.lamp ||= lamp(line.p, this.dim); const l = line.lamp; return l.knot ? null : { ...l, reach: l.lamp ? lerp(this.dim, l.reach, ease((this.clock - this.since) / 400)) : l.reach }; }).filter(l => l?.at.length);
  }
  lamps() { return this.read.lamps.filter((_, i) => this.read.kinds[i] === 'light'); }

  settle({ resumed = false, undone = false } = {}) {
    const was = this.read, first = readLight(this.lines.map(line => line.p), { glow: this.dim }), keep = []; let knot = null;
    this.lines.forEach((line, i) => { if (first.kinds[i] === 'light') keep.push(line); else if (first.kinds[i] === 'knot') knot = line; });
    for (const line of keep) line.fresh = false;
    this.lines = keep; this.read = readLight(keep.map(line => line.p), { glow: this.dim }); this.since = this.clock; this.onWay = true;
    if (undone && this.bear.at[0] > this.read.far) this.bear.at = [Math.max(STAND, this.read.far - .02), 0];
    if (knot) { this.scatter(knot); this.tries++; this.clue(null); this.phase = 'ready'; if (this.bear.at[0] > this.read.far) this.backTo = { x: Math.max(STAND, this.read.far - .02), at: this.clock + 1500 }; return; }
    if (this.read.kind === 'lit') {
      this.phase = 'cross'; this.clue(null);
      if (!resumed) this.play(this.tries ? 'ink_fix' : 'ink_step');
      this.crossed({ tries: this.tries }); return;
    }
    this.phase = 'ready';
    if (undone || resumed || this.read.kind === 'blank') return;
    this.tries++; this.play(this.read.far > was.far + .08 ? 'ink_step' : 'ink_hint');
  }

  /** Too much at once: it buzzes, and then it is fireflies, all over the place. */
  scatter(line) {
    const box = boxOf([line]), n = this.calm ? 10 : 26; this.play('spring');
    this.buzz = { line, from: this.clock };
    this.flies = Array.from({ length: n }, (_, i) => { const p = line.p[Math.floor(line.p.length * i / n)]; return { x: p[0], y: p[1], a: i * 2.4, r: .12 + (i % 5) * .07, at: this.clock + 700, c: ['#ffe27a', '#ffc9e6', '#bff3d2'][i % 3] }; });
    this.box = box; this.react('wow', 1200, 500); this.setCat('laugh', 1800, 900);
  }

  step(dt) {
    const b = this.bear, shining = this.shining();
    // A tangle sputters in her hand: he waits rather than trust it. When it has flown away he
    // backs up to where her real light ends.
    if (this.backTo && this.live) this.backTo = null;
    if (this.backTo && this.clock > this.backTo.at) {
      this.stride(dt, -.62); if (b.at[0] <= this.backTo.x) { b.at = [this.backTo.x, 0]; b.moving = false; this.backTo = null; this.react('peek', 900); }
    } else if (this.liveLamp?.knot || this.backTo) { if (b.moving) { b.moving = false; this.react('wow', 700); } }
    // He walks in the light, even light she has not finished drawing.
    else if (['ready', 'cross'].includes(this.phase)) {
      const dry = this.phase === 'cross', end = dry ? 1 : 1.0;
      const ahead = b.at[0] + .06, can = ahead <= STAND + .1 || lit(shining, ahead, LIGHT.floor);
      if (b.at[0] < end - .03 && can && (this.lines.length || this.live)) { this.stride(dt, this.calm ? 2.4 : dry ? .42 : .34); this.walked = this.clock; }
      else {
        if (b.moving && this.phase === 'ready' && !this.live) { this.react('peek', 900, 100); this.pointAt = this.clock + 1200; }
        b.moving = false;
        if (this.onWay && !this.live && this.phase === 'ready' && !this.pointAt && this.lines.length) this.pointAt = this.clock + 1200;
        this.onWay = false;
        if (dry && b.at[0] >= end - .04) { this.phase = 'gone'; this.since = this.clock; this.play('ink_done'); }
      }
    }
    for (const friend of HIDING) if (!this.seen.has(friend.id) && this.phase !== 'intro' && lit(shining, friend.x, -.12)) { this.seen.add(friend.id); friend.at = this.clock; this.play(friend.id === 'spider' ? 'giggle' : 'twinkle'); if (!this.live) this.changed(); }
    this.catSeen = lit(shining, this.cat.x - .02, -.14);
    if (this.phase === 'gone') this.tickGone(this.clock - this.since, dt);
    if (this.buzz && this.clock - this.buzz.from > 700) { if (!this.buzz.pop) { this.buzz.pop = true; this.play('sparkle'); } }
    if (this.buzz && this.clock - this.buzz.from > 760) this.buzz = null;
    this.flies = this.flies.filter(f => this.clock - f.at < 4200);
  }

  /** Found him. And off goes the lamp as well, in his teeth. */
  tickGone(t, dt) {
    const { cat } = this; if (t > 120) this.cheer(); t -= 1100;
    if (t < 0) { this.wave(); cat.pose = 'wow'; }
    else if (t < 1000) { cat.pose = 'laugh'; this.react('laugh', 80); }
    else if (t < 1400) cat.pose = 'crouch';
    else if (t < 2300) { if (!this.stolen) { this.stolen = true; this.play('whoosh'); } const u = (t - 1400) / 900; cat.pose = 'leap'; cat.x = PERCH - .04 + 1.1 * u; cat.y = -.2 * Math.abs(Math.sin(u * Math.PI)); this.react('wow', 80); }
    else { cat.x = 3; this.react('wow', 80); }
    if (t > (this.calm ? 0 : 3000)) { cat.x = 3; this.stolen = true; this.rest({ lines: this.lines, tries: this.tries, helped: this.helped }); }
  }
  shift() { return this.stolen ? this.cat.x - (PERCH - .04) : 0; }

  tickHelp(dt) {
    if (this.live || this.wantAt || this.phase !== 'ready' || this.bear.moving) { this.quiet = 0; return; }
    this.quiet += dt;
    if (!this.acting() && this.quiet % 4200 < 1300) this.react('reach', 60);
    const ask = level => { const [a, z] = this.read.gap || [STAND + .1, 1], x0 = Math.max(a, this.bear.at[0] + .08), x1 = Math.min(z, x0 + .62); this.clue({ gap: Array.from({ length: 13 }, (_, i) => [lerp(x0, x1, i / 12), -.17 - .03 * Math.sin(Math.PI * i / 12)]), tries: this.tries, level, why: this.read.kind }); };
    if (this.pointAt && this.clock >= this.pointAt) { this.pointAt = 0; this.level = 1; if (this.read.kind === 'dark') this.tell('way_stop'); ask(this.tries > 2 ? 3 : 1); }
    if (this.quiet > (this.tries ? 8000 : 6500) && this.level < 2) { this.level = 2; if (this.tries) this.helped = true; ask(3); }
    if (this.quiet > 26000) { this.quiet = 0; this.level = 1; }
  }
  begin(p, color) { const ok = super.begin(p, color); if (ok) { this.pointAt = 0; this.liveAt = 0; } return ok; }

  // -------------------------------------------------------------------- painting
  paintBack(ctx) { this.backdrop(ctx, this.L.tall ? 'cave-tall' : 'cave', this.L.art); }

  paint() {
    const { ctx, L, kit } = this, page = p => L.toPage(p), dx = this.shift(), pulse = this.calm ? 1 : 1 + Math.sin(this.clock / 420) * .03;
    for (const f of HIDING) {
      const id = f.id, img = this.images[id]; if (!img) continue;
      const on = this.seen.has(id), up = on && !this.calm ? Math.abs(Math.sin(clamp((this.clock - (f.at || 0)) / 700) * Math.PI * 2)) * .05 : 0, [x, y] = page([f.x, -up]);
      kit.shadow(x, y + up * L.width, L.size * .3, .3); kit.draw(id, x, y, null, L.size * f.size, on && !this.calm ? Math.sin(this.clock / 300) * .04 : 0, .5, .98);
    }
    this.paintCat(page);
    const b = this.bear, [bx, by] = page(b.at), act = b.act && this.clock >= b.act.from && !b.moving ? b.act.pose : '';
    this.paintFigure(bx, by, b.moving ? { walking: true } : { pose: act || (this.over ? 'laugh' : 'peek') });
    this.paintNight(page, dx, pulse);
    this.paintEyes(page);
    for (const line of this.lines) { const at = p => page([p[0] + dx, p[1]]); this.glow(ctx, line, at, 1); this.paintGlint(line, at); }
    if (this.buzz) { const t = (this.clock - this.buzz.from) / 700, k = Math.sin(this.clock / 17) * .01 * (1 + t); this.glow(ctx, this.buzz.line, p => page([p[0] + k, p[1] - k]), .5 + .5 * Math.abs(Math.sin(this.clock / 45))); }
    for (const f of this.flies) if (this.clock >= f.at) { const u = (this.clock - f.at) / 4200, s = (this.clock - f.at) / 1000, [x, y] = page([f.x + Math.sin(f.a + s * 2.1) * f.r * (s + .2), f.y - .1 * s + Math.cos(f.a * 1.7 + s * 2.6) * f.r * .8]); ctx.save(); ctx.globalAlpha = clamp((1 - u) * 2) * (.55 + .45 * Math.sin(this.clock / 90 + f.a)); ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(x, y, L.ink * .34, 0, 7); ctx.fill(); ctx.globalAlpha *= .3; ctx.beginPath(); ctx.arc(x, y, L.ink, 0, 7); ctx.fill(); ctx.restore(); }
    this.paintPeek();
    if (this.live) this.glow(ctx, this.live, page, 1);
  }

  /** Her line as light: a wide soft halo, her colour, and a bright heart. */
  glow(ctx, line, map, on) {
    const pts = line.p.map(map); if (!pts.length) return;
    const w = this.L.ink; ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(...pts[0]); if (pts.length === 1) ctx.lineTo(pts[0][0] + .01, pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); if (pts.length > 1) ctx.lineTo(...pts.at(-1));
    for (const [k, a, c] of [[3.6, .1, line.c], [2.3, .2, line.c], [1.25, .95, line.c], [.62, 1, '#fff3c4']]) { ctx.globalAlpha = a * on; ctx.strokeStyle = c; ctx.lineWidth = w * k; ctx.stroke(); }
    ctx.restore();
  }

  paintNight(page, dx, pulse) {
    if (this.night <= 0) return;
    const { L } = this, q = .25, w = Math.ceil(L.W * q), h = Math.ceil(L.H * q);
    const cover = this.cover ||= typeof document !== 'undefined' ? document.createElement('canvas') : null; if (!cover?.getContext) return;
    if (cover.width !== w || cover.height !== h) { cover.width = w; cover.height = h; }
    const g = cover.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.fillStyle = NIGHT; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    const hole = (p, r, strength = 1) => { const [x, y] = page(p), R = r * L.width * q; const shade = g.createRadialGradient(x * q, y * q, 0, x * q, y * q, R); shade.addColorStop(0, `rgba(0,0,0,${strength})`); shade.addColorStop(.62, `rgba(0,0,0,${strength * .86})`); shade.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = shade; g.fillRect(x * q - R, y * q - R, R * 2, R * 2); };
    // The way in is behind him, so there is always a little light where he stands.
    hole([-.42, -.25], .5, .85); hole([this.bear.at[0], -.13], .17, .55);
    for (const l of this.shining()) l.at.forEach((p, i) => { if (l.lamp && i && i % 2) return; hole([p[0] + dx, p[1]], (l.lamp && i ? Math.min(l.reach, this.dim) : l.reach) * 1.3 * pulse, i && l.lamp ? .5 : l.lamp ? 1 : .62); });
    for (const f of this.flies) if (this.clock >= f.at) hole([f.x, f.y], .14, .3 * clamp(1 - (this.clock - f.at) / 3000));
    const { ctx } = this; ctx.save(); ctx.globalAlpha = this.night * (this.phase === 'gone' && this.told ? .8 : 1); ctx.imageSmoothingEnabled = true; ctx.drawImage(cover, 0, 0, L.W, L.H); ctx.restore();
  }

  /** In the dark, only eyes. They blink, and they follow the light. */
  paintEyes(page) {
    if (this.night < .6) return;
    const { ctx, L } = this, pair = (x, y, size, colour, seed) => {
      const blink = !this.calm && (this.clock + seed) % 3700 < 150, [a, b] = page([x, y]), look = clamp((this.live?.p.at(-1)?.[0] ?? this.bear.at[0]) - x, -1, 1) * size * .22;
      for (const side of [-1, 1]) { ctx.save(); ctx.translate(a + side * size * .95, b); ctx.scale(1, blink ? .1 : 1); ctx.fillStyle = colour; ctx.beginPath(); ctx.ellipse(0, 0, size * .62, size * .74, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#1b1430'; ctx.beginPath(); ctx.ellipse(look, 0, size * .3, size * .42, 0, 0, 7); ctx.fill(); ctx.restore(); }
    };
    for (const f of HIDING) if (!this.seen.has(f.id)) pair(f.x, -.1 - f.size * .06, L.size * .085, f.eyes, f.x * 9000);
    if (!this.catSeen && this.cat.x < 1.6 && !this.over) pair(this.cat.x - .03, -.2, L.size * .1, '#ffd23f', 700);
  }
}
