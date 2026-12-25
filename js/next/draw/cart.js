// cart.js - Chellar has rolled off with the wheel of Veer's cart, and Bear is riding in it.
//
// wheel.js knows how her shape turns. Here it is put on the axle and it really turns: the
// cart rides up and down on it, and Bear with it. A shape that keeps the cart level enough
// takes them home, as bumpy as she drew it. One that does not tips Bear off, and rolls away
// by itself. From the second time on both wheels are gone, and the two have to match.
import { readCart, heightAt, WHEEL } from './wheel.js';
import { WayScene, clamp, ease, lerp } from './scene.js';

const ART = { wide: { w: 1536, h: 1024, ground: .8 }, tall: { w: 1024, h: 1536, ground: .785 } };
// Measured on the painting: 1000 px wide, axles at 191 and 561, the painted wheel's hub at 430.
const CART = { w: 1000, h: 572, a: 191, b: 561.5, hub: 430, seat: 262, wheel: 283 };
const R = WHEEL.R, SEAT = [.42, -(CART.hub - 168) / (CART.b - CART.a)], HAND = 2.16;

export function cartLayout(W, H) {
  const tall = W / H < .92, art = tall ? ART.tall : ART.wide, k = Math.max(W / art.w, H / art.h), ox = (W - art.w * k) / 2, oy = clamp((H - art.h * k) / 2, H - art.h * k, 0);
  const width = tall ? W * .235 : W * .203, left = tall ? W * .185 : W * .2, grass = oy + art.ground * art.h * k, size = width * .78;
  return { W, H, tall, left, width, grass, size, bear: size / width, k, ox, oy, ink: Math.max(13, width * .085), toPage: p => [left + p[0] * width, grass + p[1] * width], toGap: (x, y) => [(x - left) / width, (y - grass) / width] };
}

export class CartAct extends WayScene {
  constructor(options) {
    super(options); this.lands = 'pop'; this.asks = ['way_wheel']; this.need = this.hard > 0 ? [0, 1] : [0]; this.read = readCart([], { need: this.need });
    this.h = [R, R]; this.x = 0; this.turn = [0, 0]; this.on = [null, null]; this.off = []; this.seat = { y: 0, v: 0, x: 0 }; this.resumed = this.lines.length > 0; this.stolen = 0;
  }
  place(W, H) { return cartLayout(W, H); }
  layout(W, H) { const first = !this.L; super.layout(W, H); if (first && this.resumed) { this.skipIntro(); this.settle({ resumed: true }); } }

  tickIntro() {
    const t = this.clock - this.since, { cat } = this; if (this.calm) { this.skipIntro(); return; }
    cat.blanket = true; const two = this.need.length > 1;
    if (t < 900) { cat.pose = 'crouch'; cat.x = lerp(-1.1, -.42, ease(t / 900)); cat.y = 0; }
    else if (t < 1500) { cat.pose = 'reach'; if (!this.heard) { this.heard = 1; this.play('pop'); } }
    else if (t < 3600) {
      // Off they come, and off he goes behind them.
      if (!this.stolen) { this.stolen = this.clock; this.play('whoosh'); this.drop = this.clock; } const u = (t - 1500) / 2100; cat.pose = 'leap'; cat.x = lerp(-.42, 3.75, u); cat.y = -.09 * Math.abs(Math.sin(u * Math.PI * 6));
    } else { cat.pose = 'laugh'; cat.x = this.catHome(); cat.y = 0; if (this.heard < 3) { this.heard = 3; this.play('meow'); } }
    if (this.stolen) { const u = clamp((this.clock - this.stolen - 60) / 420), y = lerp(R, WHEEL.bare, u * u); this.h = [y, two ? y : R]; if (u >= 1 && this.heard < 2) { this.heard = 2; this.play('place'); this.jolt(-.5); this.react('land', 900); } }
    if (t > 4300) this.skipIntro();
  }
  catHome() { return Math.min(3.72, (this.L.W - this.L.left - this.L.size * .5) / this.L.width); }
  skipIntro() {
    if (!this.intro) return; this.phase = 'ready'; this.since = this.clock; this.stolen ||= this.clock - 9999; this.h = [WHEEL.bare, this.need.length > 1 ? WHEEL.bare : R];
    Object.assign(this.cat, { x: this.catHome(), y: 0, pose: 'sit', act: null, blanket: true });
  }

  settle({ resumed = false, undone = false } = {}) {
    const paths = () => this.lines.map(line => line.p), first = readCart(paths(), { need: this.need }); let knot = null;
    // A tangle is not a wheel, whatever else is there.
    this.lines = this.lines.filter((line, i) => { const w = first.wheels[this.need.length > 1 ? first.sides[i] : 0]; if (w?.why === 'knot') { knot ||= line; return knot === line ? false : (this.fall(line), false); } return true; });
    for (const line of this.lines) line.fresh = false;
    const read = this.read = readCart(paths(), { need: this.need }); this.since = this.clock; this.pointAt = 0;
    if (knot) { this.tries++; this.clue(null); this.knot = { line: knot, from: this.clock, axle: first.sides[this.lines.length] || 0 }; this.phase = 'spring'; return; }
    // Closed ones go on their axles. Nothing else moves.
    this.need.forEach((axle, i) => {
      const w = read.wheels[i]; if (!w?.closed) { if (this.on[axle]) this.on[axle] = null; return; }
      const mine = this.lines.filter((_, k) => (this.need.length > 1 ? read.sides[k] : 0) === axle); this.on[axle] = { wheel: w, lines: mine, from: this.clock, drawn: w.hub.slice(), start: this.h[axle] };
    });
    if (read.why === 'blank') { this.phase = 'ready'; return; }
    const wrong = ['low', 'high', 'odd'].includes(read.why);
    if (read.why === 'open') { this.phase = 'ready'; if (!undone && !resumed) { this.tries++; this.play('ink_hint'); this.react('wow', 1200, 200); this.setCat('laugh', 1500, 600); this.pointAt = this.clock + 1500; } return; }
    if (read.why === 'one') { this.phase = 'ready'; if (!undone && !resumed) this.play('ink_step'); this.pointAt = this.clock + 1900; return; }
    if (resumed && wrong) { this.phase = 'ready'; return; }
    this.phase = wrong ? 'tip' : 'cross'; this.tipped = false;
    if (wrong) { this.tries++; this.play('ink_hint'); } else { if (!resumed) this.play(this.tries ? 'ink_fix' : 'ink_step'); this.clue(null); this.crossed({ tries: this.tries }); }
  }

  /** Something under him jumped. */
  jolt(v) { this.seat.v += v; }
  step(dt) {
    const t = this.clock - this.since, bare = axle => this.need.includes(axle) ? WHEEL.bare : R;
    const want = [0, 1].map(axle => { const on = this.on[axle]; if (!on) return this.phase === 'intro' ? this.h[axle] : bare(axle); const u = clamp((this.clock - on.from - 260) / 340); return lerp(on.start, heightAt(on.wheel, this.turn[axle]), ease(u)); });
    if (this.phase !== 'intro') this.h = want.map((v, i) => this.on[i] ? v : lerp(this.h[i], v, 1 - Math.exp(-dt / 60)));
    for (const on of this.on) if (on && !on.set && this.clock - on.from > 420) { on.set = true; this.play('place'); this.jolt(-.35); }
    if (this.phase === 'spring') this.tickSpring();
    else if (this.phase === 'tip') this.tickTip(t, dt);
    else if (this.phase === 'cross') this.tickRoll(t, dt);
    else if (this.phase === 'gone') { this.pulling = false; if (t > 200) this.cheer(); if (t > 350 && t < 2100) this.wave(); if (t > (this.calm ? 700 : 2300)) this.rest({ lines: this.lines, tries: this.tries, helped: this.helped }); }
    this.tickSeat(dt);
  }
  ambient(dt) { this.tickSeat(dt); }
  tickSeat(dt) {
    // Bear on the cushions: he leaves them when they drop faster than he does.
    const s = this.seat, top = -this.seatUp(); if (this.lastTop == null) this.lastTop = top;
    const push = (top - this.lastTop) / Math.max(dt, 1) * 1000; this.lastTop = top; s.v += 7.5 * dt / 1000; s.y += s.v * dt / 1000;
    if (s.y >= top) { const hit = s.v; s.y = top; s.v = Math.min(push * .9, 0, hit > 1.1 ? -hit * .3 : 0); }
    this.off = this.off.filter(o => this.clock - o.at < 3200);
  }
  /** How high the seat is just now, over where it sits when the cart is level. */
  seatUp() { return lerp(this.h[0], this.h[1], SEAT[0]) - R; }
  tilt() { return Math.asin(clamp(this.h[0] - this.h[1], -.7, .7)); }

  roll(dt, pace) {
    const go = pace * dt / 1000 * (this.calm ? 2.4 : 1); this.x += go;
    this.turn = this.turn.map((a, i) => a + go / Math.max(.16, this.on[i] ? this.on[i].wheel.mean : R)); this.pulling = true;
    const n = Math.floor(this.turn[0] / (Math.PI / 2)); if (n !== this.beat) { this.beat = n; this.play('step'); if (this.on[0]?.wheel.bump > .09 && Math.abs(this.seat.v) > .5) this.play('boing'); }
  }
  tickRoll(t, dt) {
    if (t < 1250) return;
    if (!this.going) { this.going = true; this.play('whoosh'); this.react('hug', 700); }
    // A chase: the lane goes by under them, so her wheel stays where she can see it turn.
    const long = this.calm ? 1200 : 7200, u = (t - 1250) / long, pace = clamp((t - 1250) / 900, .12, 1) * clamp((1 - u) * 5, .1, 1) * 1.35, was = this.x; this.roll(dt, pace); this.x = was;
    const go = pace * dt / 1000 * (this.calm ? 2.4 : 1); this.road = (this.road || 0) + go; const { cat } = this; cat.act = null; cat.pose = 'leap';
    if (u < .72) { cat.x = this.catHome() - .12 + .12 * Math.sin(this.clock / 700); cat.y = -.16 * Math.abs(Math.sin(this.clock / 170)); } else { cat.x += dt / 1000 * 1.6; cat.y = -.12 * Math.abs(Math.sin(this.clock / 150)); }
    if (u >= 1) { this.phase = 'gone'; this.since = this.clock; this.play('ink_done'); }
  }

  /** Not level: a try, a lean, and down he slides. Then the wheel goes off on its own. */
  tickTip(t, dt) {
    if (t < 1100) return;
    if (this.read.why === 'odd' && !this.tipped && Math.abs(this.h[0] - this.h[1]) < WHEEL.level + .04 && t < 4200) { this.roll(dt, .5); return; }
    this.pulling = false; const low = this.h[0] < this.h[1] ? -1 : 1;
    if (!this.tipped) { this.tipped = this.clock; this.play('whoosh'); this.react('wow', 700); this.setCat('laugh', 2200, 700); }
    const u = this.clock - this.tipped, s = this.seat;
    if (u < 620) { s.x = low * ease(u / 620) * 1.0; s.down = ease(clamp((u - 260) / 360)); }
    else if (u < 1700) { if (!s.sat) { s.sat = true; this.play('boing'); this.react('land', 900); const axle = this.read.axle; this.shed(axle); } }
    else if (u < 2300) { const k = (u - 1700) / 600; s.x = low * (1 - ease(k)); s.down = 1 - ease(k); s.hop = Math.sin(Math.PI * k) * .35; }
    else { Object.assign(s, { x: 0, down: 0, hop: 0, sat: false }); this.x = lerp(this.x, 0, 1); this.turn = [0, 0]; this.phase = 'ready'; this.since = this.clock; this.quiet = 0; this.pointAt = this.clock + 700; this.changed(); }
  }
  /** It leaves the axle and rolls off down the road, just as it rolls. */
  shed(axle) {
    const on = this.on[axle]; if (!on) return; this.on[axle] = null; this.lines = this.lines.filter(line => !on.lines.includes(line));
    this.off.push({ ...on, axle, at: this.clock, x: axle + this.x, turn: this.turn[axle] }); this.keptGap = this.read.gap; this.keptWhy = this.read.why;
  }
  undo() { if (this.over || ['tip', 'spring'].includes(this.phase)) return false; return super.undo(); }
  /** They ride, he does not walk. */
  bearOff(dt) { this.pulling = true; this.roll(dt, 2); }
  woolAt() { return [HAND + .95, 0]; }
  begin(p, color) { if (['tip', 'spring'].includes(this.phase)) return false; const ok = super.begin(p, color); if (ok) this.pointAt = 0; return ok; }

  tickSpring() {
    const k = this.knot, t = this.clock - k.from, s = this.seat;
    if (t < 520) k.at = ease(t / 520);
    else if (t < 1300) { k.squash = .5 + .5 * Math.cos((t - 520) / 60); if (!k.heard) { k.heard = 1; this.play('spring'); } }
    else if (t < 2300) { const u = (t - 1300) / 1000; if (!k.up) { k.up = 1; this.play('boing'); this.setCat('laugh', 2200, 300); this.react('wow', 1000); } s.hop = Math.sin(Math.PI * u) * 1.5; this.bear.spin = -Math.PI * 2 * u; this.bear.wig = k.line; }
    else { s.hop = 0; this.bear.spin = 0; this.knot = null; this.react('land', 700); this.play('giggle'); this.phase = 'ready'; this.since = this.clock; this.quiet = 0; this.pointAt = this.clock + 1500; this.changed(); }
  }

  tickHelp(dt) {
    if (this.live || this.wantAt || this.phase !== 'ready') { this.quiet = 0; return; }
    this.quiet += dt; const now = this.read.why, gone = now !== 'one' && now !== 'open', why = gone && this.keptGap ? this.keptWhy : now;
    const fresh = readCart(this.lines.map(line => line.p), { need: this.need }), gap = fresh.gap || this.keptGap;
    const ask = level => this.clue({ gap, tries: this.tries, level, why });
    if (this.pointAt && this.clock >= this.pointAt) { this.pointAt = 0; this.level = 1; if (why === 'open') this.tell('way_open'); ask(this.tries > 2 ? 3 : 1); }
    if (this.quiet > (this.tries ? 8000 : 6500) && this.level < 2) { this.level = 2; if (this.tries) this.helped = true; ask(3); }
    if (this.quiet > 26000) { this.quiet = 0; this.level = 1; }
  }

  // -------------------------------------------------------------------- painting
  paintBack(ctx) { const { L } = this, img = this.images[L.tall ? 'road-tall' : 'road'] || this.images[L.tall ? 'road' : 'road-tall'], art = L.tall ? ART.tall : ART.wide; if (img) ctx.drawImage(img, L.ox, L.oy, art.w * L.k, art.h * L.k); }

  /** Painted wheel, hub at x, y in page px. */
  painted(x, y, turn) { const { ctx, L } = this, img = this.images.wheel; if (!img) return; const d = CART.wheel / (CART.b - CART.a) * L.width; ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.drawImage(img, -d / 2, -d / 2, d, d); ctx.restore(); }

  /** Her wheel with its hub at a place in units, turned. Every spoke and face she drew turns with it. */
  hers(on, hub, turn, alpha = 1) {
    const c = Math.cos(turn), s = Math.sin(turn), from = on.wheel.hub;
    for (const line of on.lines) this.ink(this.ctx, line, p => { const x = p[0] - from[0], y = p[1] - from[1]; return this.L.toPage([hub[0] + x * c - y * s, hub[1] + x * s + y * c]); }, this.L.ink, alpha);
    if (alpha === 1) for (const line of on.lines) this.paintGlint(line, p => { const x = p[0] - from[0], y = p[1] - from[1]; return this.L.toPage([hub[0] + x * c - y * s, hub[1] + x * s + y * c]); });
  }

  paint() {
    const { ctx, L, bear: b, seat: s } = this, u = L.width, page = p => L.toPage(p), scale = u / (CART.b - CART.a), bare = this.need.length > 1, tilt = this.tilt();
    if (this.road) {
      // The painted lane and its mirror, end to end.
      const img = this.images[L.tall ? 'road-tall' : 'road'], art = L.tall ? ART.tall : ART.wide, w = art.w * L.k; if (img) { const far = (this.road * u) % (2 * w); for (let i = 0; i < 4; i++) { const x = L.ox + i * w - far; if (x > L.W || x + w < 0) continue; ctx.save(); if (i % 2) { ctx.translate(x + w, L.oy); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, w, art.h * L.k); } else ctx.drawImage(img, x, L.oy, w, art.h * L.k); ctx.restore(); } }
    }
    this.paintCat(page);
    // What Chellar rolled away with.
    if (this.stolen && this.clock - this.stolen < 4200 && this.intro) { const x = -.0 + (this.clock - this.stolen) / 1000 * 1.95; for (const d of bare ? [0, .62] : [0]) { const [px, py] = page([x + .5 - d, -R]); this.painted(px, py, x / R); } }
    // Veer, one hand back on the handle.
    const pullX = this.x + HAND + .3, stepping = this.pulling && (this.phase === 'cross' || this.phase === 'peek' || this.phase === 'tip'), img = this.images[stepping ? 'veer-chasing' : ['cross', 'gone', 'peek'].includes(this.phase) ? 'veer-kite-cheer' : 'veer-looking'] || this.images['veer-looking'];
    if (img) { const [vx, vy] = page([pullX, 0]), tall = u * 1.42, wide = tall * img.width / img.height, hop = stepping && !this.calm ? Math.abs(Math.sin(this.clock / 95)) * u * .05 : 0; this.kit.shadow(vx, vy, tall * .22, .3); ctx.drawImage(img, vx - wide / 2, vy - tall - hop, wide, tall); }

    const [hx, hy] = page([1 + this.x, -this.h[1]]), cart = this.images[bare ? 'cart-bare' : 'cart'] || this.images.cart;
    const back = [1 + this.x - Math.cos(tilt), -this.h[1] - Math.sin(tilt)];
    this.kit.shadow(...page([.5 + this.x, .01]), u * 1.2, .26);
    // Bear is in it, behind the front board, and wherever the cushions throw him.
    const seatAt = () => { const dx = (SEAT[0] - 1), dy = SEAT[1], c = Math.cos(tilt), n = Math.sin(tilt), up = Math.min(0, s.y - -this.seatUp()); return [1 + this.x + dx * c - dy * n, -this.h[1] + dx * n + dy * c + up]; };
    const seat = seatAt(), low = s.x * 1.05, spot = [seat[0] + low, lerp(seat[1], 0, s.down || 0) - (s.hop || 0)], [bx, by] = page(spot), act = b.act && this.clock >= b.act.from ? b.act.pose : '';
    if (cart) { ctx.save(); ctx.translate(hx, hy); ctx.rotate(tilt); ctx.drawImage(cart, -CART.b * scale, -CART.hub * scale, CART.w * scale, CART.h * scale); ctx.restore(); }
    this.paintFigure(bx, by, { pose: act || (this.phase === 'cross' ? 'laugh' : 'sit'), shadow: (s.down || 0) > .9, tilt: (b.spin || 0) + (s.down ? 0 : tilt * .8) });
    if (!bare) this.painted(hx, hy, this.turn[1]);
    for (const axle of this.need) {
      const on = this.on[axle], hub = axle ? [1 + this.x, -this.h[1]] : back; if (!on) continue;
      const k = ease(clamp((this.clock - on.from) / 420)), at = [lerp(on.drawn[0], hub[0], k), lerp(on.drawn[1], hub[1], k) - Math.sin(Math.PI * k) * .12]; this.hers(on, at, this.turn[axle]);
      if (k >= 1) { const [x, y] = page(hub); ctx.fillStyle = '#8a5226'; ctx.beginPath(); ctx.arc(x, y, u * .045, 0, 7); ctx.fill(); ctx.fillStyle = '#d99a4e'; ctx.beginPath(); ctx.arc(x - u * .008, y - u * .01, u * .028, 0, 7); ctx.fill(); }
    }
    const shown = new Set(this.on.flatMap(on => on ? on.lines : [])); for (const line of this.lines) if (!shown.has(line)) this.ink(ctx, line, page, L.ink);
    for (const o of this.off) { const t = (this.clock - o.at) / 1000, dir = o.axle ? 1 : -1, go = t * .75 * dir, turn = o.turn + go / Math.max(.16, o.wheel.mean); this.hers(o, [o.x + go, -heightAt(o.wheel, turn)], turn, clamp(3 - t)); }
    if (this.knot && !b.wig) { const k = this.knot, box = k.line.p, mx = box.reduce((a, p) => a + p[0], 0) / box.length, my = box.reduce((a, p) => a + p[1], 0) / box.length, e = k.at || 0, sq = 1 - (k.squash || 0) * .35; this.ink(ctx, k.line, p => page([lerp(mx, k.axle + this.x, e) + (p[0] - mx) * lerp(1, .7, e), lerp(my, -.22, e) + (p[1] - my) * lerp(1, .55 * sq, e)]), L.ink * .85); }
    for (const f of this.falling) this.paintLoose(f);
    this.paintPeek();
    if (this.live) this.ink(ctx, this.live, page, L.ink);
  }
}
