// paint.js - what the rescue looks like. Reads the scene (scene.js) and draws it: nothing
// here decides anything.
import { SOURCES, STUCK, TOWERS, GUESTS, SITTERS } from './plan.js';
import { ENGINE_ART } from './scene.js';
import { clamp, ease, lerp } from '../../world/river-paint.js';
import { feet } from '../../world/river-anchors.js';
import { speck } from '../../world/canvas-care.js';

const TAU = Math.PI * 2;
const HOSE_IN = '#c0473f', HOSE_WET = '#e9534a', EDGE = '#4b2320';
const pulse = (r, id, ms = 620) => { const t = r.wobble[id] === undefined ? 1 : (r.clock - r.wobble[id]) / ms; return t < 0 || t >= 1 || r.calm ? 0 : Math.sin(t * TAU * 2) * (1 - t); };

export function paintBack(r, ctx, W, H) {
  const img = r.images[W / H < .92 ? 'yard-tall' : 'yard'] || r.images.yard; if (!img) return;
  const k = Math.max(W / img.width, H / img.height); ctx.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) * .5, img.width * k, img.height * k);
}

/** A painted thing standing at a point: w or h in yard units, feet at its bottom middle. */
function stand(r, key, [x, y], { w = 0, h = 0, flip = false, angle = 0, sx = 1, sy = 1, u = .5, v = .985, alpha = 1, shade = .42, tint = '' } = {}) {
  const img = tint ? tinted(r, key, tint) : r.images[key]; if (!img) return;
  const S = r.L.S, W = (w || h * img.width / img.height) * S, H = (h || w * img.height / img.width) * S;
  const { ctx } = r; ctx.save(); ctx.translate(x * S, y * S);
  if (shade) { ctx.save(); ctx.scale(1, .2); ctx.fillStyle = 'rgba(38,58,30,.24)'; ctx.beginPath(); ctx.arc(0, 0, W * shade, 0, TAU); ctx.fill(); ctx.restore(); }
  const kx = (flip ? -1 : 1) * sx * W / img.width, ky = sy * H / img.height;
  if (!speck(ctx, kx, ky)) { if (angle) ctx.rotate(angle); ctx.scale(kx, ky); ctx.globalAlpha *= alpha; ctx.drawImage(img, -u * img.width, -v * img.height); }
  ctx.restore();
}
const tints = new WeakMap();
function tinted(r, key, color) {
  const img = r.images[key]; if (!img) return null;
  let set = tints.get(img); if (!set) tints.set(img, set = {});
  if (set[color]) return set[color];
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d');
  g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .62;
  const colors = color.split(' '); const fill = g.createLinearGradient(0, 0, img.width, img.height); colors.forEach((q, i) => fill.addColorStop(colors.length > 1 ? i / (colors.length - 1) : 0, q)); g.fillStyle = fill; g.fillRect(0, 0, img.width, img.height);
  g.globalAlpha = .55; g.globalCompositeOperation = 'multiply'; g.drawImage(img, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0);
  return set[color] = c;
}
const RAINBOW = '#ff7fb8 #ffd44d #4fd3c4';

/** Bear and Chellar are painted sitting, with their own feet; people stand on theirs. */
function figure(r, key, p, size, o = {}) {
  const toy = feet[key], img = r.images[key]; if (!img) return;
  if (toy) stand(r, key, p, { h: size * img.height / 390, u: toy[0], v: toy[1], shade: false, ...o });
  else stand(r, key, p, { h: size, shade: false, ...o });
}

function trace(ctx, pts, dx = 0, dy = 0) {
  ctx.beginPath(); ctx.moveTo(pts[0][0] + dx, pts[0][1] + dy); if (pts.length === 1) ctx.lineTo(pts[0][0] + dx + .01, pts[0][1] + dy);
  for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0] + dx, pts[i][1] + dy, (pts[i][0] + pts[i + 1][0]) / 2 + dx, (pts[i][1] + pts[i + 1][1]) / 2 + dy);
  if (pts.length > 1) ctx.lineTo(pts.at(-1)[0] + dx, pts.at(-1)[1] + dy);
}
/** Her line as a hose: flat and dull while it is empty, fat and shining where the water is. */
export function hose(r, pts, { full = false, alpha = 1, thin = 1 } = {}) {
  if (!pts?.length) return;
  const { ctx } = r, S = r.L.S, w = S * (full ? .04 : .026) * thin, line = pts.map(p => [p[0] * S, p[1] * S]);
  ctx.save(); ctx.globalAlpha *= alpha; ctx.lineCap = ctx.lineJoin = 'round';
  trace(ctx, line, 0, w * .32); ctx.strokeStyle = 'rgba(38,58,30,.2)'; ctx.lineWidth = w * 1.25; ctx.stroke();
  trace(ctx, line); ctx.strokeStyle = EDGE; ctx.lineWidth = w + S * .0085; ctx.stroke();
  ctx.strokeStyle = full ? HOSE_WET : HOSE_IN; ctx.lineWidth = w; ctx.stroke();
  // Trunk wrinkles, so it is plainly part of the elephant.
  ctx.lineCap = 'butt'; ctx.setLineDash([S * .004, S * .02]); ctx.strokeStyle = 'rgba(105,24,30,.5)'; ctx.lineWidth = w * .92; ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'round';
  trace(ctx, line, 0, -w * .22); ctx.strokeStyle = full ? 'rgba(255,225,205,.75)' : 'rgba(255,214,190,.38)'; ctx.lineWidth = w * .17; ctx.stroke();
  if (full && !r.calm) { ctx.setLineDash([S * .05, S * .085]); ctx.lineDashOffset = -r.clock / 1000 * S * .55; trace(ctx, line, 0, w * .04); ctx.strokeStyle = 'rgba(146,216,250,.92)'; ctx.lineWidth = w * .3; ctx.stroke(); }
  ctx.restore();
}
/** Something fat going along inside it. */
function bulge(r, at, size, color = HOSE_WET) {
  const { ctx } = r, S = r.L.S, [x, y] = r.path.point(at), a = r.path.lean(at);
  ctx.save(); ctx.translate(x * S, y * S); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, 0, size * S * 1.15, size * S, 0, 0, TAU);
  ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = S * .0045; ctx.strokeStyle = EDGE; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-size * S * .2, -size * S * .42, size * S * .5, size * S * .16, 0, 0, TAU); ctx.fillStyle = 'rgba(255,232,215,.75)'; ctx.fill(); ctx.restore();
}
function nozzle(r, [x, y], angle, size = .088, shake = 0) {
  const img = r.images.nozzle, { ctx } = r, S = r.L.S; if (!img) return;
  const upside = Math.cos(angle) < 0;
  ctx.save(); ctx.translate(x * S, y * S); ctx.rotate(angle + shake); if (upside) ctx.scale(1, -1); const w = size * S, h = w * img.height / img.width; ctx.drawImage(img, -w * .3, -h / 2, w, h); ctx.restore();
}

function jet(r) {
  const w = r.water; if (!w.jet || !r.jetTo) return;
  const { ctx } = r, S = r.L.S, t = r.clock, tip = r.path.point(r.path.total), a = r.read.dir;
  const from = [tip[0] + Math.cos(a) * .05, tip[1] + Math.sin(a) * .05], hit = r.jetTo.hit, big = hit?.id === 'big', to = [r.jetTo.x + (big ? .04 : 0), r.jetTo.y - (big ? .17 : 0)];
  const on = clamp((t - w.jet) / 200), gone = Math.hypot(to[0] - from[0], to[1] - from[1]), high = Math.min(.05 + gone * .22, gone * .5), bow = big ? (from[0] < to[0] ? -1 : 1) * Math.max(0, .08 - Math.abs(from[0] - to[0])) : 0, at = k => [(lerp(from[0], to[0], k) + bow * 4 * k * (1 - k)) * S, (lerp(from[1], to[1], k) - high * 4 * k * (1 - k)) * S];
  const pts = Array.from({ length: 17 }, (_, i) => at(i / 16 * on)), [x, y] = at(1);
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
  if (gone > .05) for (const [wide, color] of [[.036, 'rgba(66,140,196,.55)'], [.028, 'rgba(120,199,240,.92)'], [.011, 'rgba(240,253,255,.95)']]) { trace(ctx, pts, 0, Math.sin(t / 45) * S * .0016); ctx.strokeStyle = color; ctx.lineWidth = wide * S * (1 + .08 * Math.sin(t / 60)); ctx.stroke(); }
  if (!r.calm) for (let i = 0; i < 15; i++) { // loose drops along and around it
    const k = ((t / 420 + i * .37) % 1), [px, py] = at(k), off = Math.sin(i * 7.3) * S * .03 * k;
    ctx.beginPath(); ctx.arc(px + off, py + Math.cos(i * 5.1) * S * .02 * k, S * (.003 + .0035 * ((i * 13) % 5) / 5), 0, TAU); ctx.fillStyle = i % 3 ? 'rgba(150,212,244,.95)' : 'rgba(255,255,255,.95)'; ctx.fill();
  }
  if (on >= 1) {
    const beat = r.calm ? 0 : Math.sin(t / 70), guarded = big && !r.got.length;
    if (!r.calm) for (let i = 0; i < (guarded ? 12 : 20); i++) { // flying up off whatever it hits, or bouncing off the umbrella
      const k = ((t / (guarded ? 520 : 430) + i * .618) % 1), dir = i % 2 ? 1 : -1, reach = guarded ? .15 : .05 + .09 * ((i * 7) % 5) / 5, up = guarded ? .05 : .05 + .11 * ((i * 11) % 7) / 7;
      ctx.beginPath(); ctx.arc(x + dir * S * (guarded ? .02 : 0) + dir * S * reach * k, y + S * (-up * 4 * k * (1 - k) + (guarded ? .16 : .03) * k * k), S * (.0045 + .004 * ((i * 5) % 3) / 3), 0, TAU); ctx.fillStyle = i % 4 ? 'rgba(134,205,242,.95)' : 'rgba(255,255,255,.95)'; ctx.fill();
    }
    if (!guarded) r.kit.draw('splash', x, y + S * .035, S * (.19 + .015 * beat), null, 0, .5, .75);
  }
  ctx.restore();
}

function spots(r) {
  const S = r.L.S;
  for (const s of r.L.spots) {
    const src = SOURCES[s.id], used = r.used.includes(s.id), p = pulse(r, s.id), key = used && r.images[src.art + '-empty'] ? src.art + '-empty' : src.art; if (!r.images[key]) continue;
    const w = s.rx * 2.05, sy = 1 + p * .1;
    stand(r, key, [s.x, s.y + s.ry * .95], { w, sy, sx: 1 - p * .06 });
    if (s.id === 'ducks' && !used) for (let i = 0; i < 3; i++) {
      const drift = r.calm ? 0 : Math.sin(r.clock / 900 + i * 2.1), x = s.x + (i - 1) * .055 + drift * .008, y = s.y + (i % 2 ? .012 : -.012) - Math.max(0, p) * .05;
      stand(r, i === 1 && p ? 'duck-fly' : 'duck', [x, y + .02], { w: .062, flip: i === 2, shade: false, angle: drift * .06 });
    }
    if (s.id === 'bubbles' && !used && !r.calm) for (let i = 0; i < 3; i++) { const k = (r.clock / 3400 + i / 3) % 1; r.kit.draw('bubble', (s.x + (i - 1) * .06 + Math.sin(k * 6 + i) * .015) * S, (s.y - .05 - k * .13) * S, S * .032, null, 0, .5, .5, false, 1 - k); }
  }
}

function sparkArt(r, s) {
  const t = r.clock;
  if (s.shock) return 'spark-shock';
  if (r.live || r.phase === 'flow') return s.i % 2 ? 'spark-tongue' : 'spark-grin';
  const beat = Math.floor(t / 900 + s.i * 1.7) % 5; return beat === 3 ? 'spark-tongue' : beat === 1 ? 'spark-jump' : 'spark-grin';
}
function glow(r, x, y, size) {
  const { ctx } = r, S = r.L.S, g = ctx.createRadialGradient(x * S, y * S, 0, x * S, y * S, size * S);
  g.addColorStop(0, 'rgba(255,196,84,.45)'); g.addColorStop(1, 'rgba(255,196,84,0)'); ctx.fillStyle = g; ctx.fillRect((x - size) * S, (y - size) * S, size * 2 * S, size * 2 * S);
}
function sparks(r, back) {
  if (r.act !== 0) return;
  for (const s of r.sparks) {
    if (!s.alive || s.hidden || (s.i === 2) !== back) continue;
    let { x, y } = s, art = sparkArt(r, s), h = .125;
    if (r.arriveAt > 0) { const k = clamp((r.clock - r.arriveAt - 1500 - s.i * 220) / 420); if (k <= 0) continue; y -= .2 * Math.sin(Math.PI * k) * (1 - k * .2); if (k < 1) art = 'spark-jump'; }
    if (s.hop) { const k = clamp((r.clock - s.hop) / 620); const [fx, fy] = s.from || [r.L.tower[0], r.L.tower[1]]; x = lerp(fx, x, k); y = lerp(fy, y, k) - .22 * Math.sin(Math.PI * k); if (k < 1) art = 'spark-jump'; }
    const up = r.calm ? 0 : Math.abs(Math.sin(r.clock / 260 + s.i * 1.9)) * (art === 'spark-jump' ? .035 : .012), j = s.jump ? clamp((r.clock - s.jump) / 480) : 1; if (j < 1) { y -= .07 * Math.sin(Math.PI * j); art = 'spark-tongue'; }
    glow(r, x, y - .05, .11); stand(r, art, [x, y - up], { h: h * (s.shock ? lerp(1, .7, clamp((r.clock - s.shock) / 420)) : 1), sx: 1 + Math.sin(r.clock / 130 + s.i) * .03, sy: 1 + Math.cos(r.clock / 110 + s.i) * .03 });
  }
}

/** The last one keeps out of sight behind the tower, not very well. */
function peek(r) {
  const s = r.sparks[2]; if (r.act !== 0 || !s?.hidden || !s.alive || (r.arriveAt > 0 && r.clock - r.arriveAt < 2000)) return;
  const out = r.calm ? 1 : clamp(Math.sin(r.clock / 1100) * 1.6 + .55), [x, y] = r.L.tower; stand(r, 'spark-peek', [x + .02 + .055 * out, y - .005], { h: .1, shade: 0, angle: .2 * out });
}
function bigOne(r) {
  const b = r.big; if (!b.alive || r.act > 1) return;
  const t = r.clock, p = pulse(r, 'big'), S = r.L.S; let [x, y] = r.L.big, h = .25, angle = 0;
  if (r.arriveAt > 0 && t - r.arriveAt < 1700) return;
  if (r.act === 0) { h = .22; } // he watches the little ones
  const at = b.gotAt ? t - b.gotAt : 0, got = b.got;
  if (b.pose === 'big-asleep') h = .13; if (b.pose === 'big-full') h = .25 + .05 * clamp(at / 2000);
  if (b.pose === 'big-sneeze') { angle = -.08 * clamp((at - 500) / 700); if (b.blow) { const k = clamp((t - b.blow) / 200); angle = .3 * k; h *= 1 - .6 * k; } }
  if (b.floatAt) { const k = (t - b.floatAt) / 2000; y -= .62 * k * k + .05 * k; x += Math.sin(k * 5) * .03; h *= .8; angle = Math.sin(t / 300) * .25; }
  glow(r, x, y - h * .5, h);
  const tint = b.tint ? RAINBOW : '';
  if (got === 'socks' && at < 700) angle = Math.sin(t / 50) * .06;
  stand(r, b.pose, [x, y], { h: h * (1 + p * .06), angle: angle + (b.pose === 'big-laugh' && !r.calm ? Math.sin(t / 60) * .04 : 0), sx: 1 + Math.sin(t / 170) * .02, sy: 1 + Math.cos(t / 150) * .025, tint, shade: b.floatAt ? 0 : .42 });
  if (b.floatAt) r.kit.draw('bubble', x * S, (y - h * .5) * S, S * .3, null, Math.sin(t / 500) * .2);
  // Whatever came out, on him.
  if (got === 'socks' && at > 200) for (let i = 0; i < 4; i++) stand(r, 'sock', [x + (i - 1.5) * .045, y - (b.pose === 'big-asleep' ? .0 : .15) + (i % 2) * .02], { w: .09, angle: (i - 1.5) * .7, shade: false });
  if (got === 'ducks' && b.sat) { const k = clamp((t - b.sat) / 500); for (let i = 0; i < 3; i++) stand(r, 'duck', [x + (i - 1) * .06, lerp(y - .5, y - h * (i === 1 ? .86 : .66), ease(k))], { w: .085, flip: i === 2, shade: false, sy: 1 + .08 * Math.sin(t / 90 + i) }); }
  if (got === 'flowers' && at < 1500) for (let i = 0; i < 3; i++) stand(r, 'marigold', [x + (i - 1) * .05, y - h * .55 + (i % 2) * .02], { w: .06, shade: false, angle: i });
}

/** What came out at the bottom of the tower, heaped up. */
function piles(r) { r.piles.forEach((q, i) => pile(r, q, r.piles.length > 1 ? i - .5 : 0)); }
function pile(r, q, side) {
  if (r.clock < q.at) return;
  const x = r.L.base[0] + side * .15, y = r.L.base[1] + Math.abs(side) * .02, k = ease((r.clock - q.at) / 420), hit = q.hit ? clamp((r.clock - q.hit) / 420) : 1, sy = k * (hit < 1 ? 1 - .45 * Math.sin(Math.PI * hit) : 1), src = SOURCES[q.id];
  if (q.id === 'ladoos') { for (let i = 0; i < 9; i++) { const row = i < 5 ? 0 : i < 8 ? 1 : 2, n = [5, 3, 1][row], j = i - [0, 5, 8][row]; stand(r, 'ladoo', [x + (j - (n - 1) / 2) * .058, y - row * .042 * sy + .02], { w: .07 * k, shade: row === 0 ? .4 : 0 }); } return; }
  if (q.id === 'colours') { ['puff-pink', 'puff-yellow', 'puff-blue', 'puff-yellow', 'puff-pink'].forEach((c, i) => stand(r, c, [x + [-.1, .1, 0, -.045, .055][i], y + [.02, .02, .0, .045, .045][i]], { w: [.13, .13, .15, .12, .12][i] * k, sy: sy * .8, shade: false })); return; }
  stand(r, src.pile, [x, y + .035], { w: .34 * k, sy: Math.max(.05, sy) });
}
/** What the one up high is hoping for: pale, sailing from where it stands to the foot of the tower, then gone. */
function dream(r) {
  const d = r.dream; if (!d || r.act !== 2) return; const t = r.clock - d.at, { ctx } = r; if (t > 3200) { r.dream = null; return; }
  const items = SOURCES[d.id].items, [bx, by] = r.L.base; ctx.save(); ctx.globalAlpha = .8 * clamp((3200 - t) / 500);
  for (let i = 0; i < 4 && !r.calm; i++) { const k = (t - 150 - i * 170) / 750; if (k <= 0 || k >= 1) continue; const x = lerp(d.from[0], bx, k), y = lerp(d.from[1] - .04, by, k) - .2 * Math.sin(Math.PI * k); r.kit.draw(d.id === 'ducks' ? 'duck-look' : items[i % items.length], x * r.L.S, y * r.L.S, r.L.S * r.itemSize(d.id), null, 0, .5, .5, false, 1); }
  if (t > 750) { ctx.globalAlpha *= .72; pile(r, { id: d.id, at: d.at + 750 }, 0); } ctx.restore();
}
/** What they come out wearing. */
function wear(r, id, x, y, size, i = 0) {
  if (id === 'ducks') stand(r, 'duck', [x, y], { w: size * .55, shade: false });
  else if (id === 'socks') { stand(r, 'sock', [x - size * .16, y + size * .1], { w: size * .5, angle: -.7, shade: false }); stand(r, 'sock', [x + size * .22, y + size * .12], { w: size * .5, angle: .5, flip: true, shade: false }); }
  else if (id === 'flowers') for (let j = 0; j < 3; j++) stand(r, 'marigold', [x + (j - 1) * size * .26, y + Math.abs(j - 1) * size * .06 + size * .06], { w: size * .32, shade: false });
  else if (id === 'ladoos') stand(r, 'ladoo', [x, y + size * .04], { w: size * .36, shade: false });
  else if (id === 'bubbles') stand(r, 'foam', [x, y + size * .1], { w: size * .72, shade: false });
  void i;
}
/** What the one up there is thinking of: pictures of it, with what has come already gone quiet. */
function wish(r) {
  if (r.act !== 2 || !r.wish.length || r.stuck.gone || r.stuck.jump) return;
  const { ctx } = r, S = r.L.S, [px, py] = r.perch(), n = r.wish.length, p = pulse(r, 'wish'), w = .075 + .068 * n, x = px - .12 - w, y = Math.max(.085, py - .06), k = 1 + p * .1;
  ctx.save(); ctx.translate(x * S, y * S); ctx.scale(k, k); ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = EDGE; ctx.lineWidth = S * .006;
  for (const [dx, dy, q] of [[w + .055, .062, .011], [w + .025, .042, .018]]) { ctx.beginPath(); ctx.arc(dx * S, dy * S, q * S, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(0, 0, w * S, .072 * S, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
  r.wish.forEach((id, i) => { const got = r.given.includes(id), kind = SOURCES[id], at = x + (i - (n - 1) / 2) * .115; r.kit.draw(id === 'ducks' ? 'duck-look' : kind.items[0], at * S, y * S, S * .09, null, 0, .5, .5, false, got ? .28 : 1); });
}
function person(r) {
  const st = r.stuck, who = STUCK[r.plan.who], t = r.clock; let [x, y] = r.perch(), key, size = who.size, angle = 0, tint = '', worn = false;
  const p = pulse(r, 'stuck');
  if (r.phase === 'arrive' && t - r.arriveAt < 700) { /* already up there */ }
  if (st.home !== undefined) { // on the engine's roof, being driven home
    [x, y] = r.enginePoint([ENGINE_ART.roof[0] + (r.plan.rider ? .06 : 0), ENGINE_ART.roof[1]]); const k = clamp((t - st.home) / 380); y -= .1 * Math.sin(Math.PI * k); key = who.happy; size *= .92; worn = true; x += r.engineX;
  } else if (r.ride) {
    const d = r.ride.d; [x, y] = r.path.point(d); key = who.jump; const lean = r.path.lean(d) + Math.PI; angle = r.calm ? 0 : Math.atan2(Math.sin(lean), Math.cos(lean)); worn = true;
    stand(r, key, [x, y], { h: size, u: .5, v: .8, angle: Math.cos(lean) < 0 ? angle + Math.PI : angle, flip: Math.cos(lean) < 0, shade: false, tint: st.wear === 'colours' ? RAINBOW : '' });
    return;
  } else if (st.jump) {
    const k = clamp((t - st.jump) / 750), [bx, by] = r.L.base; x = lerp(x, bx, k); y = lerp(y, by - .05, k * k) - .1 * Math.sin(Math.PI * k); key = who.jump; angle = .5 * k;
  } else if (st.down) {
    const k = (t - st.down) / 1000; [x, y] = r.L.base; y -= .04 + .07 * Math.max(0, Math.sin(Math.min(k * 5, Math.PI))) * (1 - k * .3); key = k < .9 ? who.land : who.happy; worn = true;
  } else {
    const k = Math.floor(t / 1700) % who.up.length; key = st.no && t - st.no < 1500 ? who.no : r.act === 2 && st.askAt && (t - st.askAt) % 4200 < 1500 ? who.ask : who.up[k];
    angle = p * .08 + (st.no && t - st.no < 1500 && !r.calm ? Math.sin(t / 55) * .05 : r.calm ? 0 : Math.sin(t / 420) * .02);
  }
  if (st.wear === 'colours' && worn) tint = RAINBOW;
  figure(r, key, [x, y], size, { angle, tint, sy: 1 + p * .06 });
  if (worn && st.wear !== 'colours') wear(r, st.wear, x + (feet[key] ? .01 : 0), y - size * (feet[key] ? .8 : .9), size);
}

/** Whoever she saved last time comes along on the engine. */
function rider(r) {
  if (!r.plan.rider || r.plan.rider === r.plan.who) return;
  const who = STUCK[r.plan.rider], [x, y] = r.enginePoint([ENGINE_ART.roof[0] - .2, ENGINE_ART.roof[1] + .03]), bob = r.calm ? 0 : Math.sin(r.clock / 300) * .02;
  figure(r, who.happy, [x + r.engineX, y], who.size * .74, { angle: bob });
}
function sitter(r) {
  const s = r.sitter; if (!s) return;
  const t = r.clock; let x = s.x, y = s.y, key = s.pose, angle = 0; const h = s.h;
  if (s.flung) { const k = clamp((t - s.flung) / 980); x = lerp(s.x, s.to[0], k); y = lerp(s.y, s.to[1], k) - .5 * Math.sin(Math.PI * k); angle = k * TAU * (s.right ? -1 : 1); stand(r, s.fly, [x, y - .1], { h, angle, v: .5, shade: false }); return; }
  if (!s.on && !s.sit) { const k = clamp((t - s.at) / 900); x = lerp(s.from, s.x, k); y = s.y - Math.abs(Math.sin(k * 15)) * .02; }
  if (s.on) { y -= s.lift * .075; angle = r.calm ? 0 : Math.sin(t / 90) * .04 * s.lift; }
  stand(r, key, [x, y + .012], { h, angle, flip: s.right && !s.sit });
}
function girl(r) {
  const g = r.girl, t = r.clock, wet = g.wet && (g.stay || t - g.wet < 3200), cheer = g.cheer && t - g.cheer < 1500, p = pulse(r, 'girl'), at = r.girlAt();
  const hop = cheer && !r.calm ? Math.abs(Math.sin((t - g.cheer) / 190)) * .04 : 0, big = r.L.tall ? .25 : .235;
  stand(r, wet ? 'rayna-wet' : cheer ? 'rayna-cheer' : 'rayna-point', [at[0], at[1] - hop], { h: big * (wet || !cheer ? 1 : 1.04), sy: 1 + p * .05, u: .45 });
}
function guest(r) {
  const g = r.guest; if (!g) return; const t = r.clock - g.at, k = clamp(t / 1150), x = lerp(r.L.sx + .2, g.x, k), y = g.y - (k < 1 ? Math.abs(Math.sin(k * 14)) * .015 : 0), keys = GUESTS[r.plan.guest], h = .33;
  const shake = g.hit && !r.calm ? Math.sin(r.clock / 45) * .03 * Math.max(0, 1 - (r.clock - g.hit) / 700) : 0;
  stand(r, keys[g.pose], [x, y], { h, flip: g.pose === 0, angle: shake, tint: g.pose && r.used.includes('colours') ? RAINBOW : '' });
  (g.wear || []).forEach((id, i) => wear(r, id, x + (i - 1) * .055, y - h * (i === 1 ? .97 : .88), .14, i));
  if (g.hit && r.clock - g.hit < 2400 && !r.calm) for (let i = 0; i < 8; i++) { const q = ((r.clock / 700 + i / 8) % 1); r.ctx.beginPath(); r.ctx.arc((x + (i - 3.5) * .026) * r.L.S, (y - h * .7 + q * h * .7) * r.L.S, r.L.S * .005, 0, TAU); r.ctx.fillStyle = 'rgba(120,196,240,.9)'; r.ctx.fill(); }
}
function engine(r) {
  const b = r.engineBox(), p = pulse(r, 'engine'), { ctx } = r, S = r.L.S, t = r.clock, moving = r.engineX < -.005, face = r.face;
  const shake = face === 'full' && !r.calm ? Math.sin(t / 34) * .004 : moving ? Math.sin(t / 40) * .004 : 0, sneeze = r.blast && t - r.blast < 420 ? -.05 * Math.sin((t - r.blast) / 420 * Math.PI) : 0;
  stand(r, 'engine-' + face, [b.x + b.w / 2 + r.engineX + shake + sneeze, b.y + b.h], { w: b.w * (1 + p * .02), sy: 1 + p * .05, sx: 1 - p * .03, v: 1 });
  void ctx; void S;
}

export function paint(r) {
  const { ctx } = r, S = r.L.S, t = r.clock, st = STUCK[r.plan.who], spec = TOWERS[st.tower];
  spots(r);
  for (const g of r.grown) { const k = clamp((t - g.at) / 420); if (k > 0) stand(r, 'marigold', [g.x, g.y], { w: .04 * (k < 1 ? k * (1.6 - .6 * k) : 1), shade: false, angle: g.k }); }
  peek(r);
  stand(r, 'tower-' + st.tower, r.L.tower, { h: r.L.towerH, u: spec.foot[0], v: spec.foot[1], shade: spec.shade || .22 });
  if (r.puddle && t - r.puddle.at < 5000) { ctx.save(); ctx.globalAlpha = .55 * (1 - (t - r.puddle.at) / 5000); ctx.fillStyle = '#7cc4ea'; ctx.beginPath(); ctx.ellipse(r.puddle.x * S, r.puddle.y * S, S * .09, S * .025, 0, 0, TAU); ctx.fill(); ctx.restore(); }

  // Her hose, all of it: what is joined, what is lying about, what is still in her hand.
  const path = r.read?.path, joined = !!path?.length;
  if (r.phase === 'slurp' && r.path) { const k = ease((t - r.slurpAt) / 800); const pts = r.path.upTo(r.path.total * (1 - k)); hose(r, pts, { full: false }); nozzle(r, pts.at(-1), r.path.lean(r.path.total * (1 - k)) + Math.sin(t / 30) * .5); }
  else {
    r.lines.forEach((line, i) => { const kind = r.read?.kinds[i]; if (!r.read || !kind || kind === 'loose' || (kind === 'knot' && !r.water.knot)) hose(r, line); });
    if (joined) {
      hose(r, path); const w = r.water;
      if (w.front > 0) { hose(r, r.path.upTo(w.front), { full: true }); if (w.front < r.path.total) bulge(r, w.front, .026); }
      for (const l of r.lumps) if (!(l.wait > 0)) lump(r, l);
      if (r.sitter?.on && r.sitter.lift) { const q = r.sitter.lift; bulge(r, Math.max(.02, r.sitter.d - .015), .03 + .055 * q); }
    }
    if (r.read?.knot >= 0 && r.water.knot && !r.loose) knot(r);
    const mine = r.live?.on ? r.live : null; if (mine) hose(r, mine.points);
    if (r.phase !== 'arrive' || !moving(r)) {
      const line = mine, tip = line?.held ? line.points.at(-1) : joined ? path.at(-1) : r.L.out;
      const dir = line?.held && line.points.length > 3 ? angleAt(line.points) : joined ? r.read.dir : .15 + (r.calm ? 0 : Math.sin(t / 380) * .22);
      if (!(r.ride || r.act === 3)) nozzle(r, tip, dir, line?.held ? .1 : .092, r.water.jet && !r.calm ? Math.sin(t / 30) * .05 : 0);
      if (!joined && !line && r.phase === 'draw' && r.act < 3) ring(r, tip);
    }
  }
  if (r.parade && t > r.parade.at) { parade(r); return; }
  engine(r); if (r.L.helmet) girl(r); sparks(r, true); if (!r.L.helmet) girl(r); sparks(r, false);
  bigOne(r);
  piles(r); dream(r);
  const items = [...r.litter].sort((a, b) => a.y - b.y);
  for (const o of items) { const duck = o.id === 'ducks', walk = duck && !r.calm ? Math.sin(t / 700 + o.at) : 0; stand(r, o.key, [o.x + walk * .02, o.y - (duck ? Math.abs(Math.sin(t / 150 + o.at)) * .004 : 0)], { w: o.size, angle: o.turn, flip: duck ? walk > 0 : o.flip }); }
  joint(r); guest(r); rider(r); person(r); wish(r); sitter(r);
  jet(r);
  for (const f of r.floaters || []) { const k = (t - f.at) / 4200, y = f.y - k * .5, x = f.x + Math.sin(k * 9 + f.k) * .03; r.kit.draw('bubble', x * S, y * S, S * .09, null, 0, .5, .5, false, Math.min(1, (1 - k) * 3)); }
  for (const f of r.flights) { const k = clamp((t - f.at) / f.ms), x = lerp(f.from[0], f.to[0], k), y = lerp(f.from[1], f.to[1], k) - f.arc * 4 * k * (1 - k); r.kit.draw(f.key, x * S, y * S, S * f.size * lerp(.6, 1, Math.min(1, k * 3)), null, f.spin * k + (f.spin ? 0 : lerp(-.5, .3, k)), .5, .5, !f.spin && f.to[0] < f.from[0]); }
  for (const p of r.puffs) puff(r, p);
  if (r.loose) balloon(r);
}
/** Everybody home along her own lines. They light up as the engine goes over them. */
function parade(r) {
  const q = r.parade, t = r.clock, { path } = q, k = clamp((t - q.at) / q.ms), front = path.total * k, who = STUCK[r.plan.who], tail = .19, hop = i => r.calm ? 0 : Math.abs(Math.sin(t / 150 + i * 1.3)) * (k >= 1 ? .035 : .016), S = r.L.S, { ctx } = r;
  const color = ['#ff7fb8', '#ffb13d', '#4fd3c4']; q.roads.forEach((road, i) => { if (road.length < 2) return; hose(r, road, { alpha: .5 }); ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; trace(ctx, road.map(p => [p[0] * S, p[1] * S])); ctx.strokeStyle = color[i]; ctx.globalAlpha = .9; ctx.lineWidth = S * .022; ctx.stroke(); ctx.restore(); });
  piles(r); for (const o of r.litter) if (o.id !== 'ducks') stand(r, o.key, [o.x, o.y], { w: o.size, angle: o.turn });
  const ducks = r.used.includes('ducks') ? 3 : 0, crew = [['engine'], ['girl'], ['guest'], ...(r.sat ? [['sitter']] : []), ...Array.from({ length: ducks }, () => ['duck'])], list = crew.map(([kind], i) => { const d = Math.max(0, front - i * tail - (i ? .06 : 0)), [x, y] = path.point(d), ahead = path.point(Math.min(path.total, d + .05)); return { kind, i, x: x - (d <= 0 ? i * .05 : 0), y, left: ahead[0] < x - .004 }; }).sort((a, b) => a.y - b.y);
  for (const { kind, i, x, y, left } of list) {
    const up = y - hop(i);
    if (kind === 'engine') { const w = .25, h = w * .637; stand(r, k >= 1 ? 'engine-laugh' : 'engine-calm', [x, up + .02], { w, flip: left }); const s = left ? 1 : -1; if (r.plan.rider && r.plan.rider !== r.plan.who) figure(r, STUCK[r.plan.rider].happy, [x + s * .09, up - h * .72], STUCK[r.plan.rider].size * .5); figure(r, who.happy, [x + s * .035, up - h * .74], who.size * .62, { tint: r.stuck.wear === 'colours' ? RAINBOW : '' }); if (r.stuck.wear && r.stuck.wear !== 'colours') wear(r, r.stuck.wear, x + s * .035, up - h * .74 - who.size * .5, who.size * .62); }
    else if (kind === 'girl') stand(r, 'rayna-cheer', [x, up + .02], { h: .20, flip: left });
    else if (kind === 'guest') { const key = GUESTS[r.plan.guest][1]; stand(r, key, [x, up + .02], { h: .26, flip: left, tint: r.used.includes('colours') ? RAINBOW : '' }); (r.guest?.wear || []).slice(0, 1).forEach(id => wear(r, id, x, up + .02 - .235, .11)); }
    else if (kind === 'sitter') { const s = SITTERS[r.plan.sitter]; stand(r, s.sit, [x, up + .02], { h: s.h * .85, flip: left }); }
    else stand(r, 'duck', [x, up + .02], { w: .062, flip: left });
  }
  for (const p of r.puffs) puff(r, p);
}
/** The place to mend. Two open ends that should be one: it drips from the wet one, and the way
 *  between them is dotted. It is painted over everything, so nobody can stand in front of it. */
function joint(r) {
  const gap = r.read?.gap; if (!gap || r.live?.on || !['draw', 'flow'].includes(r.phase)) return; const { ctx } = r, S = r.L.S, t = r.clock, [a, b] = gap, joined = !!r.read.path.length, n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / .03));
  ctx.save(); for (let i = 1; i < n; i++) { const k = i / n, on = r.calm ? 1 : .55 + .45 * Math.sin(t / 170 - i * .9), x = lerp(a[0], b[0], k) * S, y = lerp(a[1], b[1], k) * S; ctx.beginPath(); ctx.arc(x, y, S * .0085, 0, TAU); ctx.globalAlpha = on; ctx.fillStyle = '#ffd24a'; ctx.fill(); ctx.lineWidth = S * .003; ctx.strokeStyle = EDGE; ctx.stroke(); } ctx.globalAlpha = 1;
  for (const [i, [x, y]] of [a, b].entries()) { if (!i && !joined) continue; const q = r.calm ? 1 : 1 + .10 * Math.sin(t / 170 - i * 2); ctx.beginPath(); ctx.arc(x * S, y * S, S * .026 * q, 0, TAU); ctx.fillStyle = '#e2a93a'; ctx.fill(); ctx.lineWidth = S * .005; ctx.strokeStyle = EDGE; ctx.stroke(); ctx.beginPath(); ctx.arc(x * S, y * S, S * .013 * q, 0, TAU); ctx.fillStyle = '#3a1f1c'; ctx.fill(); }
  for (let i = 0; i < 2; i++) { const k = r.calm ? .4 : (t / 900 + i * .5) % 1, x = (a[0] + .012 * (i ? 1 : -1)) * S, y = (a[1] + .02 + .10 * k * k) * S, z = S * .011 * (1 - k * .3); ctx.globalAlpha = 1 - k * k; ctx.beginPath(); ctx.moveTo(x, y - z * 1.9); ctx.quadraticCurveTo(x + z * 1.2, y, x, y + z); ctx.quadraticCurveTo(x - z * 1.2, y, x, y - z * 1.9); ctx.fillStyle = '#4fb4ea'; ctx.fill(); ctx.lineWidth = S * .0025; ctx.strokeStyle = '#fff'; ctx.stroke(); }
  ctx.restore();
}
const moving = r => r.engineX < -.005;
const angleAt = pts => { const b = pts.at(-1); let i = pts.length - 1; while (i > 0 && Math.hypot(pts[i][0] - b[0], pts[i][1] - b[1]) < .05) i--; return Math.atan2(b[1] - pts[i][1], b[0] - pts[i][0]); };
function ring(r, [x, y]) {
  const { ctx } = r, S = r.L.S, k = r.calm ? .4 : (r.clock / 1500) % 1; ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#fff3b8'; ctx.lineWidth = S * .009; ctx.beginPath(); ctx.arc((x + .02) * S, y * S, S * (.05 + .05 * k), 0, TAU); ctx.stroke(); ctx.restore();
}
/** A duck-shaped something, going along inside her line. */
function lump(r, l) {
  const kind = SOURCES[l.id], S = r.L.S, size = l.id === 'ladoos' || l.id === 'flowers' ? .033 : .038; bulge(r, l.d, size, '#f0675a');
  const [x, y] = r.path.point(l.d), key = kind.items[l.k % kind.items.length]; r.kit.draw(key, x * S, y * S, S * size * 1.25, null, r.path.lean(l.d), .5, .5, false, .85);
}
function knot(r) {
  const line = r.lines[r.read.knot]; if (!line) return; const k = r.water.knot, xs = line.map(p => p[0]), ys = line.map(p => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2, q = 1 + .28 * k, s = r.calm ? 0 : Math.sin(r.clock / 26) * .006 * k;
  hose(r, line.map(p => [mx + (p[0] - mx) * q + s, my + (p[1] - my) * q]), { full: true, thin: 1 + 1.1 * k });
}
/** It gets away, the way a balloon does. */
function balloon(r) {
  const { line, mid, at } = r.loose, k = clamp((r.clock - at) / 1650), turn = k * 15, big = 1.3 * (1 - k * .75), cx = mid[0] + Math.sin(k * 9) * .34 * k + (.5 * r.L.sx - mid[0]) * k, cy = mid[1] - .5 * Math.sin(k * 7) * k - k * .3, c = Math.cos(turn) * big, s = Math.sin(turn) * big;
  hose(r, line.map(p => { const x = p[0] - mid[0], y = p[1] - mid[1]; return [cx + x * c - y * s, cy + x * s + y * c]; }), { full: true, thin: 2 * (1 - k * .7), alpha: Math.min(1, (1 - k) * 5) });
}
function puff(r, p) {
  const k = (r.clock - p.at) / p.life, S = r.L.S, y = p.y - (p.rise || 0) * ease(k), size = p.size * (1 + ((p.grow || 1) - 1) * ease(k));
  const x = p.x + (p.kind === 'spark-steam' && !r.calm ? Math.sin(k * 9) * .025 : 0), a = p.kind === 'splash' ? 1 - k : Math.min(1, (1 - k) * 2.4);
  r.kit.draw(p.kind, x * S, y * S, S * size * Math.min(1, .3 + k * 6), null, p.kind === 'spark-steam' ? Math.sin(r.clock / 260) * .16 : 0, .5, .6, false, a);
}
