// run.js - she runs along the line she draws, and somebody comes after her along the same line.
// Pure: no canvas, no page, no sounds. chase.js shows it.
//
// The line under her finger IS the way: she is always at the end of it, he follows every bend.
// While her finger moves he cannot get her, however close his fingers come. When it stops, he
// creeps up, winds up and dives. A loop in the line closes round him as he comes out of it,
// and each one is a turn of rope. So the longer she goes on without stopping, and the more
// loops she makes, the longer she gets away. Being caught costs nothing: the rope stays on him.
//
// Units: 1 is the short side of the screen, y down. Time is in milliseconds.
/** While he waits for her to go, over and over: up to her on tiptoe, down low, nearly on her, a good laugh, and back. When each part ends. */
export const TEASE = Object.freeze([['creep', 1900], ['crouch', 2400], ['lunge', 2780], ['laugh', 3700], ['back', 5200]]);
export const RUN = Object.freeze({
  step: .012,           // how far apart the points of the way are
  behind: .085,         // how far behind her finger she runs, so she is never under it
  loop: .0014,          // the smallest loop that goes round him: about as wide as a coin
  curl: .0004,          // smaller than that is a wobble and not a loop at all
  clear: .21,           // while she moves he gets no nearer than this
  start: 520, wrap: 640, windup: 520, dive: 260, flop: 1250, hug: 3000, hugLeast: 1000, count: 1500, countLeast: 650, mess: 900,
});
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** What a piece of line goes round: how much, how round it is, and its middle. */
export function around(raw) {
  // Way samples by distance. Measure larger rings every five steps so
  // small hand tremors don't turn a round loop into a long jagged one.
  // Keep every point on small rings, and always keep the actual drawing.
  const pts = raw.length > 25 ? raw.filter((_, i) => i % 5 === 0) : raw;
  let area = 0, long = 0, x = 0, y = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; long += far(a, b); x += a[0]; y += a[1]; }
  area = Math.abs(area) / 2; return { area, round: long ? 4 * Math.PI * area / (long * long) : 0, mid: [x / pts.length, y / pts.length], r: Math.sqrt(area / Math.PI) };
}

const inside = (p, ring) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) odd = !odd; } return odd; };

/** The way she has drawn, from his feet to her finger. Loops in it are found while she draws. */
export class Way {
  constructor(at, { least = RUN.loop } = {}) { this.p = [at.slice()]; this.s = [0]; this.turn = [0]; this.loops = []; this.least = least; this.low = this.high = { t: 0, s: 0 }; this.mark = 0; this.news = []; }
  get total() { return this.s.at(-1); }
  get end() { return this.p.at(-1); }
  /** The point after arc length `s`. */
  index(s) { let l = 0, r = this.s.length - 1; while (l < r) { const m = (l + r) >> 1; if (this.s[m] < s) l = m + 1; else r = m; } return l; }
  at(s) { const i = this.index(s); if (!i || this.s[i] <= s) return this.p[i].slice(); const a = this.p[i - 1], b = this.p[i], t = (s - this.s[i - 1]) / (this.s[i] - this.s[i - 1] || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  /** Which way it goes there: -1 left, 1 right, 0 when straight up or down. */
  side(s) { const a = this.at(s - .03), b = this.at(s + .03), dx = b[0] - a[0]; return Math.abs(dx) < .006 ? 0 : Math.sign(dx); }
  part(from, to) { const i = this.index(from), j = this.index(to), out = [this.at(from)]; for (let k = i; k < j; k++) if (this.s[k] > from) out.push(this.p[k].slice()); out.push(this.at(to)); return out; }
  /** Forget what lies before `s`: it has been run, and nobody is on it any more. */
  trim(s) { const n = this.index(s) - 1; if (n < 200) return; this.p.splice(0, n); this.s.splice(0, n); this.turn.splice(0, n); }

  add(p) {
    const a = this.end, d = far(a, p); if (d < RUN.step) return;
    const n = Math.max(1, Math.round(d / RUN.step)); for (let i = 1; i <= n; i++) this.push([a[0] + (p[0] - a[0]) * i / n, a[1] + (p[1] - a[1]) * i / n]);
  }
  push(p) {
    const a = this.end, s = this.total + far(a, p), k = this.p.length, look = 3;
    // Which way she is heading, added up, so a coil that never touches itself is a loop too.
    let t = this.turn.at(-1); if (k > look * 2) { const b = this.p[k - look], c = this.p[k - look * 2], h = Math.atan2(p[1] - b[1], p[0] - b[0]), g = Math.atan2(b[1] - c[1], b[0] - c[0]), w = this.head === undefined ? wrap(h - g) : wrap(h - this.head); t += w; this.head = h; }
    this.p.push(p); this.s.push(s); this.turn.push(t);
    if (t < this.low.t) this.low = { t, s }; if (t > this.high.t) this.high = { t, s };
    const cross = this.crossed(a, p), from = cross ?? this.coiled(p, t, s);
    // An open spiral can go nearly twice round before it comes back
    // close enough. Its extra length makes it a little less round.
    if (from !== null) this.found(from, s, cross === null ? .48 : .5);
    if (s - (this.looked || this.mark) > .2) { this.looked = s; this.scribbled(s); }
  }
  /** Back and forth over the same bit of grass: no loop in it, only a tangle. */
  scribbled(s) {
    const from = s - 1.3; if (from < this.mark || this.loops.some(l => l.to > from)) return; const pts = this.part(from, s), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys); if (Math.hypot(w, h) > .30) return;
    const loop = { from, to: s, pts, mid: [(Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2], r: Math.max(w, h) / 2, big: false, knot: true, id: (this.made = (this.made || 0) + 1) }; this.loops.push(loop); this.news.push({ what: 'knot', loop });
  }
  /** Where the newest bit crosses an older one, the last time she was there. */
  crossed(a, b) {
    for (let j = this.p.length - 9; j > 0; j--) {
      if (this.s[j] <= this.mark) return null;
      const c = this.p[j - 1], d = this.p[j]; if (Math.max(c[0], d[0]) < Math.min(a[0], b[0]) || Math.min(c[0], d[0]) > Math.max(a[0], b[0]) || Math.max(c[1], d[1]) < Math.min(a[1], b[1]) || Math.min(c[1], d[1]) > Math.max(a[1], b[1])) continue;
      const x = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
      if (x(a, b, c) * x(a, b, d) <= 0 && x(c, d, a) * x(c, d, b) <= 0) return this.s[j - 1];
    }
    return null;
  }
  coiled(p, t, s) {
    for (const was of [this.low, this.high]) if (Math.abs(t - was.t) >= Math.PI * 1.96 && was.s >= this.mark) { const ring = around(this.part(was.s, s)); if (far(this.at(was.s), p) < Math.max(.03, ring.r * .95)) return was.s; }
    return null;
  }
  found(from, to, minRound = .5) {
    const long = to - from; if (long < .10) return false;
    const pts = this.part(from, to), { area, round, mid, r } = around(pts); if (area < RUN.curl || round < minRound) return false;
    // The same turn of a coil is one loop, whichever older turn it touches.
    let old = 0; for (const l of this.loops) old += Math.max(0, Math.min(to, l.to) - Math.max(from, l.from)); if (old > long * .28) return false;
    const big = area >= this.least, knot = big && this.full(from, pts, mid, r), loop = { from, to, pts, mid, r, big: big && !knot, knot, id: (this.made = (this.made || 0) + 1) };
    if (big) { this.loops = this.loops.filter(l => l.big || l.from < from); this.low = this.high = { t: this.turn.at(-1), s: to }; } else if (this.loops.some(l => l.from <= from && l.to >= from)) return false;
    this.loops.push(loop); this.news.push({ what: knot ? 'knot' : big ? 'loop' : 'curl', loop }); return true;
  }
  /** A loop she meant is empty in the middle. In a scribble her line goes through the middle again and again. */
  full(from, pts, [x, y], r) {
    if (r > .17) return false; const core = pts.filter((_, i) => i % 2 === 0).map(p => [x + (p[0] - x) * .62, y + (p[1] - y) * .62]); let n = 0, first = -1;
    for (let j = this.index(Math.max(this.mark, from - 3)); this.s[j] < from; j++) if (Math.abs(this.p[j][0] - x) < r * 1.6 && Math.abs(this.p[j][1] - y) < r * 1.6 && inside(this.p[j], core)) { n++; if (first < 0) first = this.turn[j]; }
    // (A snail is full in the middle too, but it goes round one way all the time.)
    return n * RUN.step > r * 1.7 && Math.abs(this.turn[this.index(from)] - first) < 4.4;
  }
  /** She lifted a little short of closing it: a ring that nearly meets is a ring. */
  close() {
    const e = this.end, s = this.total; let best = null;
    for (let j = this.p.length - 12; j > 0 && this.s[j] > this.mark; j--) { const d = far(this.p[j], e); if (d < .075 && s - this.s[j] > .2 && (!best || d < best.d)) best = { d, s: this.s[j] }; }
    return !!best && this.found(best.s, s);
  }
}

/**
 * Him after her. `wait` until she draws; `run` along her way; `wrap` in a loop; `windup`, `dive`, and then
 * either `hug` or `flop`; `count` with his hands over his eyes; `mess` in something she led him through;
 * `won` when he has as many turns of rope as he can take.
 * step(dt, hand) takes whether her finger is down, and returns what happened.
 */
export class Chase {
  constructor({ him = [.2, .6], her = [.55, .6], need = 3, least = RUN.loop, room = [0, 0, 1, 1], things = [], brave = true, patience = 11000 } = {}) {
    Object.assign(this, { need, least, room, things, brave, patience }); this.turns = []; this.news = []; this.alone = 0; this.ran = 0; this.caught = 0; this.begin(him, her);
  }
  begin(him, her) {
    this.way = new Way(him, { least: this.least }); this.soft = []; this.link(her); this.way.mark = this.way.total; this.way.low = this.way.high = { t: this.way.turn.at(-1), s: this.way.total };
    this.her = { s: this.way.total, v: 0, at: her.slice() }; this.him = { s: 0, v: 0, at: him.slice() }; this.mine = this.way.total;   // `mine`: from here on it is her line
    this.state = 'wait'; this.since = 0; this.still = 0; this.drawn = false; this.gone = 0; this.tease = ''; this.teased = 0;
  }
  say(what, more = {}) { this.news.push({ what, ...more }); }
  to(state) { this.state = state; this.since = 0; }
  get gap() { return this.her.s - this.him.s; }
  get held() { return this.state === 'hug' || this.state === 'count'; }
  inside(p) { const [x0, y0, x1, y1] = this.room; return [clamp(p[0], x0, x1), clamp(p[1], y0, y1)]; }

  /** Her finger comes down: she runs to it and on from there. */
  down(p) { if (this.state === 'won') return; this.touch = this.inside(p); this.lead = this.way.total; }
  move(p) {
    if (this.state === 'won' || !this.touch) return; const q = this.inside(p); if (far(this.touch, q) < .01 && this.lead !== null) return;
    if (this.lead !== null) { this.way.add(this.touch); this.lead = null; if (!this.drawn) { this.drawn = true; this.say('off'); } this.alone = 0; }
    this.way.add(q); this.still = 0; this.touch = q; this.report();
  }
  /** Lifted, or only a tap: then she runs straight there. */
  up(tap = false) { if (this.touch && this.state !== 'won') { if (tap) { const before = this.way.total; this.way.add(this.touch); if (this.way.total > before + .03) { this.drawn = true; this.alone = 0; this.say('off'); } } else if (this.lead === null) { this.way.close(); this.skip(); } this.report(); this.still = 0; } this.touch = null; this.lead = null; }
  /** Her line stopped just where a loop closed: she skips a few steps on, so that he can come round it. */
  skip() { const { way } = this, last = way.loops.at(-1), e = way.end; if (!last?.big || way.total - last.to > .15) return; const b = way.at(way.total - .05), d = far(b, e) || 1, u = [(e[0] - b[0]) / d, (e[1] - b[1]) / d], best = [0, .7, -.7, 1.4, -1.4, 2.4, -2.4, 3.1].map(a => { const c = Math.cos(a), k = Math.sin(a), q = this.inside([e[0] + (u[0] * c - u[1] * k) * .24, e[1] + (u[0] * k + u[1] * c) * .24]); return { q, d: far(q, e) - Math.abs(a) * .02 }; }).sort((a, b) => b.d - a.d)[0].q; this.link(best); }
  /** A bit of way that is not her line: nothing is painted there, and it makes no loops. */
  link(p) { const from = this.way.total, news = this.way.news.length, had = this.way.loops.slice(); this.way.add(p); this.way.loops = had; this.way.news.length = news; this.soft.push([from, this.way.total]); }
  report() { for (const n of this.way.news.splice(0)) this.news.push(n); }

  step(dt, hand = false) {
    const { her, him, way } = this; this.since += dt; this.still += dt;
    // Her: towed by the finger, at its end when it is lifted. In his arms she stays where she is.
    if (!this.held || (this.state === 'count' && this.since > 120)) {
      const target = Math.max(her.s, hand ? way.total - RUN.behind : way.total), v = clamp((target - her.s) * 9, 0, 7), was = her.s;
      her.v += (v - her.v) * Math.min(1, dt / 60); her.s = Math.min(target, her.s + her.v * dt / 1000); if (this.drawn) this.ran += her.s - was;
    } else her.v = 0;
    her.at = way.at(her.s);
    this[this.state]?.(dt, hand); him.at = this.state === 'dive' || this.state === 'flop' ? this.divedTo() : way.at(him.s);
    way.trim(him.s - 1.2); return this.news.splice(0);
  }
  /** Until she goes he cannot stand still (TEASE). Left alone a good while, he creeps up and tickles her all the same. `hold`: something is being shown to her, and he keeps out of it. */
  wait(dt) {
    // She is off! He needs a moment to believe it: that is her head start.
    if (this.drawn) { this.gone ||= this.since; if (this.since - this.gone > RUN.start) this.to('run'); return; }
    if (this.brave && this.alone < 2) this.play(dt);
    if (this.brave && this.alone < 2 && this.since > this.patience && (this.tease === 'creep' || !this.tease)) { this.tease = ''; this.to('run'); this.say('creep'); }
  }
  play(dt) {
    const { him } = this, was = him.s; if (this.hold && !this.teased) { him.v = 0; return; } this.teased += dt; const t = this.teased % TEASE.at(-1)[1], i = TEASE.findIndex(([, end]) => t < end), [part, end] = TEASE[i], from = i ? TEASE[i - 1][1] : 0, u = (t - from) / (end - from), e = u * u * (3 - 2 * u), near = Math.max(0, this.her.s - .30), nearly = Math.max(near, this.her.s - .20);
    if (part !== this.tease) { this.tease = part; if (part === 'lunge') this.say('lunge'); if (part === 'laugh') this.say('haha'); } this.part = u;
    him.s = Math.min(this.her.s - .1, { creep: near * u, crouch: near, lunge: near + (nearly - near) * Math.min(1, u * 1.6), laugh: nearly, back: nearly * (1 - e) }[part]); him.v = dt ? Math.abs(him.s - was) / dt * 1000 : him.v;
  }
  pace(dt, hand) {
    const g = this.gap, moving = hand && this.still < 260 || this.her.v > .12, inLoop = this.way.loops.some(l => l.big && this.him.s > l.from && this.him.s < l.to), ahead = inLoop || this.way.loops.some(l => l.to > this.him.s), stiff = 1 - .07 * Math.min(5, this.turns.length);
    let v = this.drawn ? Math.min(2.1, .2 + .62 * g) * stiff : .13; if (inLoop) v = Math.max(v, .95);
    // Near her he goes on tiptoe. As long as she keeps going he only just does not reach her.
    // (Unless a loop is still waiting for him: he runs straight into that.)
    if (ahead) v = Math.max(v, .55);
    if (g < .34 && !ahead) v = Math.min(v, moving ? Math.max(.02, this.her.v * .96) : .2);
    if (moving && !ahead && g < RUN.clear) v = Math.min(v, this.her.v * .9);
    this.him.v += (v - this.him.v) * Math.min(1, dt / 90);
  }
  run(dt, hand) {
    const { him, way } = this; this.pace(dt, hand); const was = him.s; const ahead = way.loops.some(l => l.to > him.s); him.s = Math.max(was, Math.min(this.her.s - (hand || this.her.v > .12 ? .20 : .02), him.s + him.v * dt / 1000));
    const loop = way.loops.find(l => l.to > was - .001 && l.to <= him.s + .001);
    if (loop) {
      way.loops = way.loops.filter(l => l !== loop && l.to > loop.to);
      if (loop.big) { him.s = loop.to; way.mark = Math.max(way.mark, loop.to); this.turns.push(loop); this.to('wrap'); this.say('wrap', { loop, n: this.turns.length }); return; }
      if (!loop.knot) this.say('hop', { loop });
      else if (!this.wigAt || loop.to - this.wigAt > 1.6) { this.wigAt = loop.to; this.to('mess'); this.say('wig', { loop }); return; }
    }
    const p = way.at(him.s); for (const t of this.things) if (far(p, [t.x, t.y]) < t.r && !(t.till > 0) && him.s > this.mine) { t.till = 1; t.used = (t.used || 0) + 1; this.to('mess'); this.say('mess', { thing: t }); return; }
    for (const t of this.things) if (t.till && far(p, [t.x, t.y]) > t.r * 1.5) t.till = 0;
    const g = this.gap; if (g < .30 && !this.close) { this.close = true; this.say('near'); } else if (g > .42) this.close = false;
    if (!ahead && (g < .2 && !hand && this.still > 420 || g < .2 && hand && this.still > 900)) { this.to('windup'); this.say('windup'); }
  }
  wrap() { if (this.since < RUN.wrap) return; if (this.turns.length >= this.need) { this.to('won'); this.say('won', { ran: this.ran, turns: this.turns.length }); } else this.to('run'); }
  mess() { if (this.since >= RUN.mess) this.to('run'); }
  windup() { if (this.since < RUN.windup) return; this.from = this.way.at(this.him.s); this.aim = this.her.at.slice(); this.at_ = this.her.s; this.to('dive'); this.say('dive'); }
  /** He lands where she was. If she has gone on by then, he has a tummy full of grass. */
  dive() {
    if (this.since < RUN.dive) return;
    if (this.her.s - this.at_ > .07) { this.him.s = Math.min(this.at_, this.her.s - .06); this.to('flop'); this.say('flop'); } else { this.caught++; this.alone = this.drawn ? 0 : this.alone + 1; this.hugged(); }
  }
  divedTo() { const u = this.state === 'dive' ? clamp(this.since / RUN.dive) : 1, k = this.state === 'flop' ? clamp((this.since - RUN.flop + 320) / 320) : 0, back = this.way.at(this.him.s), x = this.from[0] + (this.aim[0] - this.from[0]) * u, y = this.from[1] + (this.aim[1] - this.from[1]) * u; return [x + (back[0] - x) * k, y + (back[1] - y) * k]; }
  flop() { if (this.since >= RUN.flop) this.to('run'); }
  /** In his arms. What she draws meanwhile is where she runs when she wriggles out. */
  hugged() { const at = this.her.at.slice(), drew = this.drawn; this.begin(at, at); this.to('hug'); this.say('caught', { drew }); }
  hug() { if (this.since > (this.drawn ? RUN.hugLeast : RUN.hug)) { if (!this.drawn) this.scamper(); this.to('count'); this.say('free'); } }
  /** He covers his eyes, and she skips off to wherever there is most room. */
  scamper() { const [x, y] = this.way.end, [x0, y0, x1, y1] = this.room, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, a = Math.atan2(my - y, mx - x), d = Math.max(.36, Math.min(.5, far([x, y], [mx, my]))), drawn = this.drawn; this.link(this.inside([x + Math.cos(a) * d, y + Math.sin(a) * d])); this.way.mark = this.mine = this.way.total; this.drawn = drawn; }
  count() { if (this.since < (this.drawn ? RUN.countLeast : RUN.count)) return; this.to(this.drawn ? 'run' : 'wait'); this.say('coming'); }
  won() {}
}
