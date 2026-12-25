// ride.js - her lines are ground. Pure: no page, no clock, no saves.
//
// A friend on a little rolling board. While she draws, the crayon tows him along the line.
// When she lifts, he runs on to the end of it and is let go: he rolls back down a hill, swings in a dip, goes round a
// loop, flies off the end, and lands on whatever else she drew, or on the bottom of the paper.
// A dot is something to bounce on, and so is anything she stamped. Nothing here knows what a good line is.
//
// Every place is in page pixels, y grows downward, and `k` is how big the paper is (1 is the
// iPad on its side), so a ride looks the same with the iPad the other way up.
//
// What a line is made of comes from the crayon she used: rainbow pushes, sparkle bounces,
// snow is slippery, everything else just rolls.

export const RIDE = Object.freeze({
  step: 1 / 120, grid: 6, gravity: 1300, along: .82, tall: 100, base: 18,
  gap: 76,            // how far behind her crayon he stays, so he is never under the tip
  tow: 1500, hop: .3, run: 520, hurry: 640, top: 1500,
  push: 9,            // seconds the rainbow goes on carrying him after her hand last had to do with it
  dot: 34,            // ink shorter than this is a dot
  slip: Object.freeze({ plain: .55, rainbow: .02, sparkle: .3, snow: .05 }),
  stick: Object.freeze({ plain: 60, rainbow: 8, sparkle: 40, snow: 10 }),
});
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };

/** The same way, with a point every `grid`. */
function evenly(px, py, grid) {
  const xs = [px[0]], ys = [py[0]]; let need = grid, length = 0;
  for (let i = 1; i < px.length; i++) {
    const ax = px[i - 1], ay = py[i - 1], dx = px[i] - ax, dy = py[i] - ay, d = Math.hypot(dx, dy); let at = need;
    for (; at <= d; at += grid) { xs.push(ax + dx * at / d); ys.push(ay + dy * at / d); }
    need = at - d; length += d;
  }
  return [xs, ys, length];
}
/** Her line as something to ride on: a point every few pixels, the shake of a small hand ironed out. */
export function trackOf(id, points, { width = 26, kind = 'plain', k = 1 } = {}) {
  const pts = points.filter((p, i) => !i || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);
  if (!pts.length) return null;
  const grid = RIDE.grid * k; let [xs, ys, length] = evenly(pts.map(p => p[0]), pts.map(p => p[1]), grid);
  if (length < RIDE.dot * k) {
    const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
    return { id, kind, dot: true, x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: width / 2 + length / 2, half: width / 2, length };
  }
  for (let pass = 0; pass < 3; pass++) for (const v of [xs, ys]) { let before = v[0]; for (let i = 1; i < v.length - 1; i++) { const now = v[i]; v[i] = (before + 2 * now + v[i + 1]) / 4; before = now; } }
  [xs, ys] = evenly(xs, ys, grid);        // ironing shortens it, and his speed is measured along what is left
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < xs.length; i++) { box[0] = Math.min(box[0], xs[i]); box[1] = Math.min(box[1], ys[i]); box[2] = Math.max(box[2], xs[i]); box[3] = Math.max(box[3], ys[i]); }
  return { id, kind, xs, ys, grid, half: width / 2, box, length: (xs.length - 1) * grid };
}
export function spotOn(track, s) {
  const { xs, ys, grid } = track, n = xs.length - 1, u = clamp(s / grid, 0, n), i = Math.min(n - 1, Math.floor(u)), t = u - i;
  return n < 1 ? [xs[0], ys[0]] : [xs[i] + (xs[i + 1] - xs[i]) * t, ys[i] + (ys[i + 1] - ys[i]) * t];
}
/** Which way the line runs at `s`, felt by two wheels and not by one point. */
export function runsOn(track, s, reach = RIDE.base) {
  const a = spotOn(track, Math.max(0, s - reach)), b = spotOn(track, Math.min(track.length, s + reach)), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
}
/** The side of the line he stands on: +1 or -1 times the line's left. */
const upFor = (t, side) => [t[1] * side, -t[0] * side];

/**
 * The page and everybody riding on it. `box` is the paper: [left, top, right, bottom].
 * step(dt) returns what happened: { what: 'on'|'land'|'boing'|'dot'|'off'|'wall'|'rest', who, ... }.
 */
export class Rides {
  constructor() { this.tracks = new Map(); this.stamps = []; this.riders = []; this.box = [0, 0, 1000, 800]; this.k = 1; this.live = null; this.calm = false; this.left = 0; this.news = []; this.paper(this.box, 1); }
  paper(box, k) { this.box = box; this.k = k; this.floor = trackOf('floor', [[box[0] - 60 * k, box[3]], [box[2] + 60 * k, box[3]]], { width: 6 * k, k }); }

  // ---- her lines
  set(track) { if (!track) return; this.tracks.set(track.id, track); for (const r of this.riders) if (r.track?.id === track.id) { r.s = clamp(r.s, 0, track.length); r.track = track; } }
  drop(id) { this.tracks.delete(id); for (const r of this.riders) if (r.track?.id === id || r.on === id) this.fall(r); }
  /** Drop everything that is not in `ids`: undo, a fresh page, another picture. */
  only(ids) { for (const id of [...this.tracks.keys()]) if (!ids.has(id) && id !== this.live?.id) this.drop(id); }

  // ---- who rides
  add(who, x, y, { vx = 0, vy = 0 } = {}) { const r = { who, mode: 'air', x, y, vx, vy, rot: 0, spin: 0, s: 0, v: 0, side: 1, ox: 0, oy: 0, turned: 0, still: 0, flew: 0, age: 0, track: null, on: null }; this.riders.push(r); return r; }
  remove(r) { this.riders = this.riders.filter(one => one !== r); }
  /** Whoever is under her finger. */
  under(x, y, reach = .5) { let best = null, far = Math.max(30, RIDE.tall * reach * this.k); for (const r of this.riders) { const d = Math.hypot(r.x + r.ox - x, r.y + r.oy - y); if (d < far) { far = d; best = r; } } return best; }
  grab(r) { this.leave(r); r.age = 0; r.mode = 'held'; r.vx = r.vy = r.spin = 0; r.on = null; }
  carry(r, x, y) { r.x = x; r.y = y; r.still = 0; }
  toss(r, vx = 0, vy = 0) { r.age = 0; const most = 1150 * this.k; r.mode = 'air'; r.vx = clamp(vx, -most, most); r.vy = clamp(vy, -most, most); r.flew = 0; }
  /** A tap: up he goes, once round, and down on whatever is there. */
  poke(r) { this.leave(r); r.age = 0; this.left ^= 1; r.mode = 'air'; r.vx = (this.left ? 1 : -1) * 130 * this.k + r.vx * .3; r.vy = -640 * this.k; r.spin = (this.left ? 1 : -1) * 6.6; r.flew = 0; }
  fall(r) { if (r.mode === 'held') return; this.leave(r); if (r.mode !== 'air') { r.mode = 'air'; r.flew = 0; } }

  // ---- the crayon
  /** The line in her hand, as far as it goes. Once it is a line and not a dot, the nearest friend
   * gets on where it begins and comes after her crayon, so he rides all of it. */
  draw(track) {
    this.live = track; if (!track || track.dot) return;
    const r = this.riders.find(one => one.tow); if (r) { r.track = track; return; }
    if (track.length < 44 * this.k) return;
    const [x, y] = spotOn(track, 0); let near = null, far = Infinity;
    for (const one of this.riders) { if (one.mode === 'held') continue; const d = Math.hypot(one.x - x, one.y - y); if (d < far) { far = d; near = one; } }
    if (near) this.call(near, track);
  }
  call(r, track) {
    this.leave(r); r.age = 0; r.tow = true; r.track = track; r.s = Math.max(0, track.length - RIDE.gap * this.k); r.v = 0; r.on = null;
    const t = runsOn(track, r.s); r.side = Math.abs(t[0]) > .2 ? Math.sign(t[0]) : Math.sign((r.x - spotOn(track, 0)[0]) * t[1]) || 1;
    r.mode = 'hop'; r.t = 0; r.from = [r.x, r.y]; r.turned = 0; r.still = 0;
  }
  /** Up to the higher end of one of her lines, and let go. For a picture that hangs on a wall. */
  send(r, track) {
    this.call(r, track); r.tow = false; const start = spotOn(track, 0)[1] <= spotOn(track, track.length)[1], s = start ? Math.min(track.length * .06, 40 * this.k) : track.length - Math.min(track.length * .06, 40 * this.k);
    r.s = s; const t = runsOn(track, s); r.side = Math.sign(t[0]) || 1; r.goal = { s, v: (start ? 1 : -1) * 260 * this.k };
  }
  /** She lifted. `track` is the line as it was kept, or null when it was not a line after all. */
  lift(track) {
    const live = this.live; this.live = null; if (track) this.set(track);
    for (const r of this.riders) if (r.tow) {
      r.tow = false; r.age = 0; if (!track || track.dot) { this.fall(r); continue; }
      if (live?.length) r.s = r.s / live.length * track.length;
      r.track = track; r.run = !this.calm; r.v = this.calm ? 0 : Math.max(0, r.v);
    }
    if (track?.dot && !this.calm) this.bounceTo(track);
  }
  /** A dot calls the nearest friend: he hops over to it, and it sends him up again. */
  bounceTo(dot) {
    let near = null, far = Infinity; for (const one of this.riders) { if (one.mode === 'held' || one.tow) continue; const d = Math.hypot(one.x - dot.x, one.y - dot.y); if (d < far) { far = d; near = one; } }
    // Quick, so that tap, tap, tap is hop, hop, hop.
    if (near) { this.leave(near); Object.assign(near, { mode: 'hop', t: 0, from: [near.x, near.y], to: dot, age: 0, still: 0, spin: 0 }); }
  }

  /** His middle, from where his wheels are. */
  middle(r, x, y) { const h = RIDE.tall * this.k / 2; return [x + Math.sin(r.rot) * h, y - Math.cos(r.rot) * h]; }
  leave(r) { r.goal = null; r.track = null; r.tow = r.run = false; r.on = null; r.to = null; }
  say(what, r, more) { this.news.push({ what, who: r.who, rider: r, ...more }); }
  /** Move him without a jump: what is left of the step fades away. */
  ease(r, x, y) { r.ox += r.x - x; r.oy += r.y - y; r.x = x; r.y = y; }

  get busy() { return !!this.live || this.riders.some(r => r.mode === 'held' || r.mode === 'hop' || r.still < .3 || Math.hypot(r.ox, r.oy) > .3); }

  step(dt) {
    this.left_ = Math.min(.06, dt) + (this.left_ || 0); const h = RIDE.step;
    while (this.left_ >= h) { this.left_ -= h; for (const r of this.riders) this.move(r, h); if (this.riders.length > 1) this.meet(h); }
    const news = this.news; this.news = []; return news;
  }
  move(r, dt) {
    r.age += dt; const fade = Math.exp(-dt * 15); r.ox *= fade; r.oy *= fade;
    if (r.mode === 'held') { r.rot += wrap(clamp(r.sway || 0, -.6, .6) - r.rot) * Math.min(1, dt * 10); return; }
    if (r.mode === 'hop') return this.hop(r, dt);
    if (r.mode === 'line') return this.roll(r, dt);
    if (r.mode === 'air') return this.fly(r, dt);
  }
  /** Two on the same line: whoever is run into rolls on, and two who have stopped shuffle apart. */
  meet(dt) {
    const { k, riders } = this; for (let i = 0; i < riders.length; i++) for (let j = i + 1; j < riders.length; j++) {
      const a = riders[i], b = riders[j]; if (a.mode !== 'line' || b.mode !== 'line' || a.track !== b.track || a.tow || b.tow || this.calm) continue;
      const gap = b.s - a.s, way = gap < 0 ? -1 : 1, room = 74 * k; if (Math.abs(gap) > room) continue;
      const into = (a.v - b.v) * way;
      if (into > 70 * k) { [a.v, b.v] = [b.v * .9, a.v * .9]; if (Math.max(a.age, b.age) > .4) this.say('bump', a, { other: b, force: into / k }); }
      // In a dip there is no room to shuffle: they lean on each other and stay.
      else if (Math.max(Math.abs(a.v), Math.abs(b.v)) < 70 * k && [a, b].some(one => Math.abs(runsOn(one.track, one.s, RIDE.base * k)[1]) > .06)) a.lean = b.lean = true;
      else if (into > -90 * k) { a.v -= way * 330 * k * dt; b.v += way * 330 * k * dt; a.still = b.still = 0; }
    }
  }
  target(r) { return Math.max(0, r.track.length - RIDE.gap * this.k); }
  hop(r, dt) {
    r.t += dt / RIDE.hop; const u = Math.min(1, r.t), dot = r.to; if (!dot) r.s = r.goal ? r.goal.s : Math.min(r.s, this.target(r)); else r.rot += wrap(-r.rot) * Math.min(1, dt * 12);
    const [x, y] = dot ? [dot.x, dot.y - dot.r - RIDE.tall * this.k / 2] : this.stand(r, true), e = u * u * (3 - 2 * u), up = Math.sin(u * Math.PI) * 54 * this.k;
    r.x = r.from[0] + (x - r.from[0]) * e; r.y = r.from[1] + (y - r.from[1]) * e - up;
    if (u >= 1 && dot) { this.leave(r); r.mode = 'air'; r.vx = clamp((dot.x - r.from[0]) * .5, -130 * this.k, 130 * this.k); r.vy = 260 * this.k; this.dot(r, dot, 0, -1); }
    else if (u >= 1) { r.mode = 'line'; r.v = r.goal?.v || 0; r.goal = null; this.say('on', r); }
  }
  /** Where his middle is when his wheels are on the line at `s`. Turns him with it. */
  stand(r, quick = false, dt = RIDE.step) {
    const t = runsOn(r.track, r.s, RIDE.base * this.k), n = upFor(t, r.side), want = this.calm ? 0 : Math.atan2(n[0], -n[1]), turn = wrap(want - r.rot);
    const moved = turn * (quick ? Math.min(1, dt * 12) : Math.min(1, dt * 20)); r.rot += moved; if (!quick) r.turned = r.turned * (1 - dt * .12) + moved;
    const [x, y] = spotOn(r.track, r.s), half = r.track.half; r.n = n; return this.middle(r, x + n[0] * half, y + n[1] * half);
  }
  roll(r, dt) {
    const { k } = this, track = r.track, kind = track.kind, t = runsOn(track, r.s, RIDE.base * k), pull = RIDE.gravity * k * RIDE.along * t[1];
    if (r.tow) {
      const want = clamp((this.target(r) - r.s) * 8, 0, (this.calm ? 520 : RIDE.tow) * k); r.v += (want - r.v) * Math.min(1, dt * 14); r.still = 0;
    } else if (r.run) {
      // All of her line is his: on to the very end. Uphill he tips over there and rolls back down it.
      r.v += (RIDE.run * k - r.v) * Math.min(1, dt * 12); r.still = 0; if (r.s >= track.length - 14 * k) { r.run = false; r.v = t[1] < -.14 ? 0 : Math.min(r.v, RIDE.hurry * k); r.age = 0; }
    } else if (this.calm) { r.v = 0; }
    else {
      const stick = (RIDE.stick[kind] ?? 60) * k; r.v += pull * dt; r.v *= Math.exp(-(kind === 'rainbow' && r.age > RIDE.push ? .7 : RIDE.slip[kind] ?? .55) * dt);
      // The rainbow carries him along whichever way he is going.
      if (kind === 'rainbow' && r.age < RIDE.push && Math.abs(r.v) > 30 * k && Math.abs(r.v) < 780 * k) r.v += Math.sign(r.v) * 620 * k * dt;
      if (Math.abs(pull) < stick * 1.6) { const slow = stick * dt; r.v = Math.abs(r.v) <= slow ? 0 : r.v - Math.sign(r.v) * slow; }
      r.v = r.lean ? 0 : clamp(r.v, -RIDE.top * k, RIDE.top * k); r.lean = false;
      // Hanging upside down only works at speed.
      if (r.n && r.n[1] > .3 && Math.abs(r.v) < 130 * k) { this.leave(r); r.mode = 'air'; r.vx = r.vy = 0; r.flew = 0; return; }
      if (kind === 'sparkle' && r.age < RIDE.push && Math.abs(r.v) > 60 * k && (r.skip = (r.skip || 0) + dt) > .34) { r.skip = 0; return this.spring(r, t, 300 * k); }
    }
    r.s += r.v * dt;
    if (track.id === 'floor') {
      const [l, , rr] = this.box, x = spotOn(track, r.s)[0], edge = 34 * k;
      if ((x < l + edge && r.v < 0) || (x > rr - edge && r.v > 0)) { if (Math.abs(r.v) > 60 * k) this.say('wall', r, { force: Math.abs(r.v) / k }); r.v *= -.55; r.s = clamp(r.s, 0, track.length); }
    } else if (!r.tow && (r.s < 0 || r.s > track.length)) {
      const out = r.s < 0 ? -1 : 1, down = pull * out; r.s = clamp(r.s, 0, track.length);
      // Slow and level at the very end: he stops there and looks over.
      if (Math.abs(r.v) < 70 * k && down < 130 * k) { r.v = 0; }
      else { const vx = t[0] * r.v, vy = t[1] * r.v; this.say('off', r, { speed: Math.abs(r.v) / k }); this.leave(r); r.mode = 'air'; r.vx = vx; r.vy = vy; r.flew = 0; r.spin = 0; r.just = track.id; return; }
    }
    r.s = clamp(r.s, 0, track.length); const [x, y] = this.stand(r, false, dt); r.x = x; r.y = y; r.vx = t[0] * r.v; r.vy = t[1] * r.v;
    if (!r.tow && !r.v) { r.still += dt; if (r.still >= .3 && r.still - dt < .3) { this.say('rest', r, { turned: Math.abs(r.turned) }); r.turned = 0; } } else r.still = 0;
  }
  spring(r, t, up) { const n = upFor(t, r.side); this.leave(r); r.mode = 'air'; r.vx = t[0] * r.v + n[0] * up; r.vy = t[1] * r.v + n[1] * up; r.x += n[0] * 2; r.y += n[1] * 2; r.flew = 0; r.hops = (r.hops || 0) + 1; this.say('boing', r, { force: up / this.k }); }

  fly(r, dt) {
    const { k } = this, g = RIDE.gravity * k, tall = RIDE.tall * k, foot = tall / 2; r.flew += dt; r.still = 0;
    if (this.calm) { r.spin = 0; r.vx = 0; }
    r.vy = Math.min(1500 * k, r.vy + g * dt); r.vx *= Math.exp(-dt * .15);
    if (r.spin) { r.rot += r.spin * dt; if (r.flew > .95) r.spin = 0; } else r.rot += wrap(clamp(r.vx / (1400 * k), -.4, .4) - r.rot) * Math.min(1, dt * 7);
    const x0 = r.x, y0 = r.y + foot, [left, , right, bottom] = this.box; r.x += r.vx * dt; r.y += r.vy * dt;
    if (r.x < left + 34 * k && r.vx < 0 || r.x > right - 34 * k && r.vx > 0) { if (Math.abs(r.vx) > 120 * k) this.say('wall', r, { force: Math.abs(r.vx) / k }); r.vx *= -.6; r.x = clamp(r.x, left + 34 * k, right - 34 * k); }
    // The top edge is an edge too: thrown hard, he bumps his head on it and is never out of sight.
    const lid = this.box[1] + foot * .55; if (r.y < lid && r.vy < 0) { if (r.vy < -200 * k) this.say('wall', r, { force: -r.vy / k }); r.vy *= -.3; r.y = Math.max(r.y, lid); }
    const x1 = r.x, y1 = r.y + foot; let hit = null;
    if (r.vy > -60 * k) for (const track of this.tracks.values()) {
      if (track.id === r.just && r.flew < .3) continue;      // the line he has just run out of
      if (track.dot) {
        const R = track.r + 17 * k, dx = x1 - track.x, dy = y1 - track.y, was = Math.hypot(x0 - track.x, y0 - track.y);
        if (Math.hypot(dx, dy) < R && was >= R && r.vy > 0) return this.dot(r, track, dx, dy);
        continue;
      }
      const b = track.box; if (Math.max(x0, x1) < b[0] - 2 || Math.min(x0, x1) > b[2] + 2 || Math.max(y0, y1) < b[1] - track.half - 2 || Math.min(y0, y1) > b[3] + 2) continue;
      const found = crossing(track, x0, y0, x1, y1); if (found && (!hit || found.u < hit.u)) hit = { ...found, track };
    }
    if (hit) return this.land(r, hit);
    if (r.vy > 0) for (const stamp of this.stamps) {
      const R = stamp.r + 12 * k, dx = x1 - stamp.x, dy = y1 - stamp.y; if (Math.hypot(dx, dy) < R && Math.hypot(x0 - stamp.x, y0 - stamp.y) >= R) return this.dot(r, stamp, dx, dy);
    }
    if (y1 >= bottom - 3 * k) { r.y = bottom - 3 * k - foot; this.land(r, { track: this.floor, s: r.x - (left - 60 * k), side: 1 }); }
  }
  dot(r, dot, dx, dy) {
    const { k } = this, d = Math.hypot(dx, dy) || 1, n = d < 2 ? [0, -1] : [dx / d, Math.min(-.55, dy / d)], m = Math.hypot(...n); n[0] /= m; n[1] /= m;
    const into = -(r.vx * n[0] + r.vy * n[1]), up = Math.max(330 * k, into * (dot.kind === 'sparkle' ? 1.05 : .74)); r.vx += n[0] * (into + up); r.vy += n[1] * (into + up); r.vx = clamp(r.vx * .7, -420 * k, 420 * k);
    r.flew = 0; r.dots = r.last === dot.id ? (r.dots || 0) + 1 : 1; r.last = dot.id; if (r.dots > 3) { r.vx = (r.x < dot.x ? -1 : 1) * 190 * k; r.dots = 0; }
    this.say(dot.stamp ? 'stamp' : 'dot', r, { dot, high: 1 - clamp((dot.y - this.box[1]) / (this.box[3] - this.box[1]), 0, 1) });
  }
  land(r, { track, s, side }) {
    const { k } = this, t = runsOn(track, s, RIDE.base * k), n = upFor(t, side), into = Math.max(0, -(r.vx * n[0] + r.vy * n[1])), along = r.vx * t[0] + r.vy * t[1], flew = r.flew;
    if (track.kind === 'sparkle' && into > 95 * k) { r.v = along; const p = spotOn(track, s); r.track = track; r.side = side; const foot = RIDE.tall * k / 2; r.x = p[0]; r.y = p[1] - track.half - foot; return this.spring(r, t, Math.min(690 * k, into * .86)); }
    const keep = [r.x, r.y]; r.mode = 'line'; r.track = track; r.side = side; r.s = s; r.v = clamp(along, -RIDE.top * k, RIDE.top * k); r.spin = 0; r.turned = 0; r.still = 0; r.hops = 0; r.n = n;
    const [x, y] = this.stand(r, false, RIDE.step); r.x = keep[0]; r.y = keep[1]; this.ease(r, x, y);
    this.say('land', r, { force: into / k, flew, floor: track.id === 'floor' });
  }
}

/** Where the way he just fell meets a line, and which side of it he came from. Null when it does not, or when he would end up underneath. */
export function crossing(track, x0, y0, x1, y1) {
  const { xs, ys, half, grid } = track; let best = null; const lo = Math.min(x0, x1) - half - 1, hi = Math.max(x0, x1) + half + 1, top = Math.min(y0, y1) - half - 1, low = Math.max(y0, y1) + half + 1;
  for (let i = 0; i < xs.length - 1; i++) {
    const ax = xs[i], ay = ys[i], bx = xs[i + 1], by = ys[i + 1]; if ((ax < lo && bx < lo) || (ax > hi && bx > hi) || (ay < top && by < top) || (ay > low && by > low)) continue;
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, tx = dx / d, ty = dy / d, side = tx > 0 ? 1 : -1;
    // Its upper edge is what he meets: half a line above the middle of it.
    const nx = ty * side, ny = -tx * side, ox = ax + nx * half, oy = ay + ny * half, d0 = (x0 - ox) * nx + (y0 - oy) * ny, d1 = (x1 - ox) * nx + (y1 - oy) * ny;
    if (ny > -.12 || d0 < -.01 || d1 > 0) continue;
    const u = d0 / ((d0 - d1) || 1), px = x0 + (x1 - x0) * u, py = y0 + (y1 - y0) * u, along = (px - ox) * tx + (py - oy) * ty; if (along < -grid * .5 || along > d + grid * .5) continue;
    if (!best || u < best.u) best = { u, s: clamp((i + along / d) * grid, 0, track.length), side };
  }
  return best;
}
