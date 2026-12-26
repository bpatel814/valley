// paint.js - what the rescue looks like. Reads the scene (scene.js) and draws it: nothing
// here decides anything.
import { SOURCES, STUCK, TOWERS, GUESTS, SITTERS, ENGINE_ART } from './plan.js';
import { heading } from './hose.js';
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
  if (shade && Math.abs(sx * sy) > .02) { ctx.save(); ctx.scale(1, .2); ctx.fillStyle = 'rgba(38,58,30,.24)'; ctx.beginPath(); ctx.arc(0, 0, W * shade, 0, TAU); ctx.fill(); ctx.restore(); }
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
  if (full && !r.calm) { ctx.setLineDash([S * .05, S * .085]); ctx.lineDashOffset = -r.clock / 1000 * S * .55 * Math.sign(full); trace(ctx, line, 0, w * .04); ctx.strokeStyle = 'rgba(146,216,250,.92)'; ctx.lineWidth = w * .3; ctx.stroke(); }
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

/** Water from its end, in one bow, to wherever it is going. Only water: anything else has the stage to itself. */
function jet(r) {
  const w = r.water; if (!w.jet || !r.goal || r.bringing || !r.tip) return;
  const { ctx } = r, S = r.L.S, t = r.clock, a = r.dir, g = r.goal, dome = g.id === 'big' ? shieldAt(r) : null, from = [r.tip[0] + Math.cos(a) * .05, r.tip[1] + Math.sin(a) * .05], to = dome ? [dome.x + Math.cos(dome.a) * r.L.bigH * .10, dome.y + Math.sin(dome.a) * r.L.bigH * .10] : [g.x, g.y];
  const on = clamp((t - w.jet) / 170), gone = Math.hypot(to[0] - from[0], to[1] - from[1]), high = dome ? 0 : Math.min(.05 + gone * .22, gone * .5) * (from[1] < to[1] - .1 ? .4 : 1), at = k => [lerp(from[0], to[0], k) * S, (lerp(from[1], to[1], k) - high * 4 * k * (1 - k)) * S], pts = Array.from({ length: 17 }, (_, i) => at(i / 16 * on)), [x, y] = at(1);
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
  if (gone > .04) for (const [wide, color] of [[.052, 'rgba(66,140,196,.55)'], [.042, 'rgba(120,199,240,.94)'], [.016, 'rgba(240,253,255,.95)']]) { trace(ctx, pts, 0, Math.sin(t / 45) * S * .0016); ctx.strokeStyle = color; ctx.lineWidth = wide * S * (1 + .10 * Math.sin(t / 50)); ctx.stroke(); }
  if (on >= 1 && dome) for (let i = 0; i < 28 && !r.calm; i++) { // off his umbrella, both ways, and down: it got there, and he is dry
    const k = (t / 560 + i * .618) % 1, q = dome.a + (i % 2 ? 1 : -1) * (.75 + .5 * ((i * 7) % 5) / 5), reach = (.10 + .20 * ((i * 3) % 4) / 4) * k; ctx.beginPath(); ctx.arc(x + Math.cos(q) * reach * S, y + (Math.sin(q) * reach + .16 * k * k) * S, S * (.008 + .006 * (i % 3) / 2), 0, TAU); ctx.fillStyle = i % 4 ? 'rgba(110,190,236,.95)' : '#fff'; ctx.fill(); }
  else if (on >= 1) { for (let i = 0; i < 18 && !r.calm; i++) { const k = (t / 430 + i * .618) % 1, dir = i % 2 ? 1 : -1, reach = .05 + .10 * ((i * 7) % 5) / 5; ctx.beginPath(); ctx.arc(x + dir * S * reach * k, y + S * (-(.05 + .11 * ((i * 11) % 7) / 7) * 4 * k * (1 - k) + .03 * k * k), S * (.005 + .005 * (i % 3) / 2), 0, TAU); ctx.fillStyle = i % 4 ? 'rgba(134,205,242,.95)' : '#fff'; ctx.fill(); } r.kit.draw('splash', x, y + S * .035, S * (.24 + .02 * Math.sin(t / 70)), null, 0, .5, .75); }
  ctx.restore();
}

const inn = (r, at, ms = 420) => { const k = clamp((r.clock - at) / ms); return k >= 1 ? 1 : k <= 0 ? 0 : 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2; };
function spots(r) {
  const S = r.L.S;
  for (const s of r.spots) {
    const src = SOURCES[s.id], p = pulse(r, s.id), k = s.gone ? 1 - clamp((r.clock - s.gone) / 300) : inn(r, s.at), drained = s.empty ? clamp((r.clock - s.emptied - 200) / 500) : 0, key = drained > .5 && r.images[src.art + '-empty'] ? src.art + '-empty' : src.art; if (k <= .02 || !r.images[key]) continue;
    const near = r.live?.near?.spot === s || r.thought?.spot === s, sq = Math.sin(drained * Math.PI) * .10; if (near) halo(r, s.x, s.y, s.rx * 1.15);
    stand(r, key, [s.x, s.y + s.ry * .95], { w: s.rx * 2.05 * k * (1 + .04 * (near ? 1 : 0)), sy: 1 + p * .12 - sq, sx: 1 - p * .06 + sq });
    if (s.id === 'ducks' && !s.empty && k >= 1) for (let i = 0; i < 3; i++) { const drift = r.calm ? 0 : Math.sin(r.clock / 900 + i * 2.1), x = s.x + (i - 1) * .066 + drift * .008, y = s.y + (i % 2 ? .014 : -.014) - Math.max(0, p) * .05; stand(r, i === 1 && p ? 'duck-fly' : 'duck', [x, y + .02], { w: .076, flip: i === 2, shade: false, angle: drift * .06 }); }
    if (s.id === 'bubbles' && !s.empty && !r.calm) for (let i = 0; i < 3; i++) { const q = (r.clock / 3400 + i / 3) % 1; r.kit.draw('bubble', (s.x + (i - 1) * .06 + Math.sin(q * 6 + i) * .015) * S, (s.y - .05 - q * .13) * S, S * .036, null, 0, .5, .5, false, (1 - q) * k); }
  }
}
/** Soft light under the thing it is about. */
function halo(r, x, y, size) { const { ctx } = r, S = r.L.S, k = r.calm ? .8 : .7 + .3 * Math.sin(r.clock / 180); ctx.save(); ctx.translate(x * S, y * S); ctx.scale(1, .7); const g = ctx.createRadialGradient(0, 0, size * S * .4, 0, 0, size * S * 1.35); g.addColorStop(0, `rgba(255,250,190,${.95 * k})`); g.addColorStop(1, 'rgba(255,250,190,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, size * S * 1.35, 0, TAU); ctx.fill(); ctx.restore(); }
function bushes(r) { for (const b of r.bushes) { const k = inn(r, b.at), q = b.hit ? clamp((r.clock - b.hit) / 520) : 1, shake = q < 1 && !r.calm ? Math.sin(q * TAU * 3) * (1 - q) : 0; if (k <= 0) continue; stand(r, 'bush', [b.x, b.y + b.r * .72], { w: b.r * 2.55 * k * (1 - .22 * b.shy), sy: 1.12 + shake * .10, sx: 1 - shake * .08, angle: shake * .10, tint: '#2c7a35' }); if (q < 1) for (let i = 0; i < 6; i++) { const a = i * 1.05, d = b.r * (.5 + q); r.ctx.save(); r.ctx.globalAlpha = 1 - q; r.ctx.fillStyle = '#3f8f3c'; r.ctx.beginPath(); r.ctx.ellipse((b.x + Math.cos(a) * d) * r.L.S, (b.y - .02 + Math.sin(a) * d * .8 + q * q * .06) * r.L.S, r.L.S * .012, r.L.S * .006, a + q * 5, 0, TAU); r.ctx.fill(); r.ctx.restore(); } } }

function glow(r, x, y, size) {
  const { ctx } = r, S = r.L.S, g = ctx.createRadialGradient(x * S, y * S, 0, x * S, y * S, size * S);
  g.addColorStop(0, 'rgba(255,196,84,.45)'); g.addColorStop(1, 'rgba(255,196,84,0)'); ctx.fillStyle = g; ctx.fillRect((x - size) * S, (y - size) * S, size * 2 * S, size * 2 * S);
}
/** The one on her helmet stands in front of Rayna, but its light stays behind her. */
function sparks(r, back) {
  for (const s of r.fires) {
    const up2 = s.i === 2; if (!s.alive || (back && !up2) || r.clock < s.at) continue; let { x, y } = s, t = r.clock, k = clamp((t - s.at) / 620), art = Math.floor(t / 900 + s.i * 1.7) % 4 === 1 ? 'spark-jump' : 'spark-grin';
    const scared = r.live?.near?.fire === s; if (s.shock) art = 'spark-shock'; else if (scared) art = 'spark-shock'; else if (s.jump && t - s.jump < 900) art = 'spark-tongue';
    if (k < 1) { const [fx, fy] = s.from || [r.L.sx + .1, y]; x = lerp(fx, x, k); y = lerp(fy, y, k) - .26 * Math.sin(Math.PI * k); art = 'spark-jump'; }
    const up = r.calm ? 0 : Math.abs(Math.sin(t / 260 + s.i * 1.9)) * (art === 'spark-jump' ? .035 : .012), j = s.jump ? clamp((t - s.jump) / 480) : 1; if (j < 1) y -= .07 * Math.sin(Math.PI * j);
    if (!back) { if (scared || r.thought?.fire === s) halo(r, x, y - .07, .12); glow(r, x, y - .06, .15); if (up2) continue; } stand(r, art, [x + (scared && !r.calm ? Math.sin(t / 28) * .005 : 0), y - up], { h: (r.L.sy > 1.7 ? .22 : .18) * (s.shock ? lerp(1, .62, clamp((t - s.shock) / 380)) : 1), sx: 1 + Math.sin(t / 130 + s.i) * .03, sy: 1 + Math.cos(t / 110 + s.i) * .03 });
  }
}

/** Water: he holds his umbrella in its way. Just the top of it, cut from the painting of him with it. */
const CANOPY = [[.335, .236], [.324, .222], [.332, .206], [.352, .196], [.388, .156], [.435, .118], [.495, .086], [.58, .062], [.675, .058], [.68, .02], [.72, .008], [.765, .028], [.77, .065], [.87, .13], [.955, .24], [.99, .36], [.965, .388], [.78, .38], [.62, .338], [.485, .29]];
function shieldAt(r) { const [bx, by] = r.L.big, H = r.L.bigH, x = bx, y = by - H * .46, a = Math.atan2(r.tip[1] - y, r.tip[0] - x); return { x: x + Math.cos(a) * H * .40, y: y + Math.sin(a) * H * .36, a }; }
function shield(r) { const d = shieldAt(r); brolly(r, d.x + (r.calm ? 0 : Math.sin(r.clock / 38) * .004), d.y, d.a + 1.33, r.L.bigH * 1.02 * ease(clamp((r.clock - r.water.jet) / 160 + .3))); }
function brolly(r, x, y, angle, z, stick = false) {
  const img = r.images['big-umbrella']; if (!img) return; const { ctx } = r, S = r.L.S, W = z * img.width / img.height; if (speck(ctx, W, z)) return;
  ctx.save(); ctx.translate(x * S, y * S); ctx.rotate(angle); ctx.scale(W * S, z * S); ctx.translate(-.655, -.21);
  if (stick) { ctx.lineCap = 'round'; for (const [w, wood, hook] of [[.05, '#5a2c16', '#3d1460'], [.028, '#b9783a', '#9a4fd0']]) { ctx.lineWidth = w; ctx.strokeStyle = wood; ctx.beginPath(); ctx.moveTo(.665, .2); ctx.quadraticCurveTo(.66, .4, .72, .6); ctx.stroke(); ctx.strokeStyle = hook; ctx.beginPath(); ctx.moveTo(.725, .62); ctx.quadraticCurveTo(.76, .72, .82, .66); ctx.stroke(); } }
  ctx.beginPath(); CANOPY.forEach(([u, v], i) => i ? ctx.lineTo(u, v) : ctx.moveTo(u, v)); ctx.closePath(); ctx.clip(); ctx.drawImage(img, 0, 0, 1, 1); ctx.restore();
}
function bigOne(r) {
  const b = r.big; if (!b?.alive) return; const t = r.clock, S = r.L.S, { ctx } = r, H = r.L.bigH, p = pulse(r, 'big'), come = clamp((t - b.at) / 420); let [x, y] = r.L.big, h = H, angle = 0, sx = 1, sy = 1, pose = b.pose; y -= (1 - ease(come)) * .9;
  const guard = r.water.jet && r.goal?.id === 'big' && !r.bringing; if (guard) pose = 'big-laugh';
  if (come >= 1 && t - b.at < 800) { const q = Math.sin(clamp((t - b.at - 420) / 380) * Math.PI); sy -= .22 * q; sx += .16 * q; }
  const nose = () => [x + h * .035, y - h * .53 * sy], z = b.tease, T = z ? t - z.at : 0, at = b.gotAt ? t - b.gotAt : 0; let hold = 0;
  if (z?.id === 'flowers') { if (T > 900 && T < 2300) { pose = 'big-sneeze'; const q = clamp((T - 900) / 1300); sy += .08 * q; sx -= .03 * q; angle = -.10 * q; x += r.calm ? 0 : Math.sin(t / 30) * .004 * q; } else if (T >= 2300) { const c = clamp((T - 2300) / 90), up = clamp((T - 2850) / 350); hold = T < 2850 ? c : 0; h *= 1 - .20 * c * (1 - up); if (T < 2850) { pose = 'big-sneeze'; angle = .24 * c; sx += .08; sy -= .08; } else pose = 'big-wow'; } }
  if (z?.id === 'ladoos') { if (T > 800 && T < 2500) { pose = 'big-wow'; angle = .06 * Math.sin(T / 140); sx += .03 * Math.sin(T / 70); } }
  if (z?.id === 'bubbles') { const q = clamp((T - 900) / 1300); if (T > 900 && T < 2300) { pose = 'big-laugh'; y -= .13 * Math.sin(q * Math.PI / 2); angle = Math.sin(T / 200) * .08; } else if (T >= 2300) { const d = clamp((T - 2300) / 260); y -= .13 * (1 - d * d); pose = 'big-wow'; } }
  if (b.got === 'flowers') { if (b.ah) { const q = b.ah === 1 ? .35 : b.ah === 2 ? .7 : 1, pull = b.blow ? 0 : q; sy += .16 * pull; sx -= .05 * pull; angle = -.13 * pull; if (b.ah === 3 && !b.blow) x += r.calm ? 0 : Math.sin(t / 24) * .006; } if (b.blow) { const k = clamp((t - b.blow) / 120), out = clamp((t - b.blow - 760) / 480); angle = .30 * k * (1 - out); sy = lerp(1.16, .84, k); sx = lerp(.95, 1.16, k); if (!r.calm) x += Math.sin(t / 22) * .006 * (1 - out); h *= 1 - .62 * out; } }
  if (b.got === 'ladoos' && b.bites) { const q = clamp((t - b.biteAt) / 260), n = b.bites - 1 + q; h *= 1; sx += .08 * n; sy += .04 * n + .05 * Math.sin(q * Math.PI); if (b.burp) { const k = clamp((t - b.burp) / 700); sx -= .30 * k; h *= 1 - .45 * k; } }
  if (b.floatAt) { const k = (t - b.floatAt) / 2400; y -= .50 * k * k + .06 * k; x += Math.sin(k * 6) * .03; h *= .86; angle = Math.sin(t / 300) * .2; }
  if (b.spin && t - b.spin < 1000 && !r.calm) x += Math.sin(t / 60) * .004; if (pose === 'big-laugh' && !b.floatAt && !r.calm) angle += Math.sin(t / 60) * .04;
  glow(r, x, y - h * .5, h); if (r.live?.near?.id === 'big' || r.thought?.id === 'big') halo(r, x, y - h * .1, h * .5);
  stand(r, pose, [x, y], { h: h * (1 + p * .05), angle, sx: sx + Math.sin(t / 170) * .015, sy: sy + Math.cos(t / 150) * .02, shade: b.floatAt ? 0 : .42 });
  if (guard) shield(r);
  // Whenever he lets go of it, his umbrella is on the grass beside him. The big sneeze takes it along.
  else if (pose !== 'big-umbrella' && !b.floatAt) { const k = b.blow ? clamp((t - b.blow) / 700) : 0, [bx, by] = r.L.big; if (k < 1) brolly(r, bx + H * (.50 - 1.5 * k), by - H * .16 - H * .7 * Math.sin(k * Math.PI / 2), 1.15 - 7 * k, H * .72 * (1 - k * .5), true); }
  // The thing that is about to happen to him, right in front of his nose.
  if (z && T > 0 && T < 2400) { const k = ease(clamp(T / 1000)), [nx, ny] = nose(), over = z.id === 'bubbles' ? [x, y - .02] : z.id === 'ladoos' ? [x - h * .42, y - h * .36] : [nx, ny], X = lerp(z.from[0], over[0], k), Y = lerp(z.from[1], over[1], k) - .20 * Math.sin(Math.PI * k), key = SOURCES[z.id].items[0], w = z.id === 'bubbles' ? lerp(.09, h * .95, clamp((T - 800) / 500)) : z.id === 'ladoos' ? .11 : .058, away = z.id === 'flowers' ? clamp((T - 2100) / 300) : 0; r.kit.draw(key, (X - away * .10) * S, (Y - away * .12 - (z.id === 'bubbles' && T > 900 ? h * .42 : 0)) * S, w * S, null, Math.sin(T / 160) * .3, .5, .5, false, 1 - away); }
  if (z?.id === 'ladoos' && T > 1500 && T < 2500) for (let i = 0; i < 3; i++) { const q = ((T - 1500) / 700 + i / 3) % 1; ctx.strokeStyle = `rgba(120,50,20,${1 - q})`; ctx.lineWidth = S * .006; ctx.beginPath(); ctx.arc(x * S, (y - h * .26) * S, (h * .10 + h * .16 * q) * S, -.7, .7); ctx.stroke(); ctx.beginPath(); ctx.arc(x * S, (y - h * .26) * S, (h * .10 + h * .16 * q) * S, Math.PI - .7, Math.PI + .7); ctx.stroke(); }
  if (z && T < 0) for (let i = 0; i < 9; i++) { const q = ((T + 1000) / 460 - i * .13); if (q <= 0 || q > 1.6) continue; const u = x + h * (.05 + .055 * ((i * 4) % 9)), top = y - h * .93 + Math.abs(u - x - h * .27) * .35, k = Math.min(1, q), off = Math.max(0, q - 1) / .6; drop(ctx, S, u + (u > x + h * .27 ? 1 : -1) * off * .10, lerp(top - .34, top, k * k) - .10 * off * (1 - off) * 4 + .10 * off * off, .017 * (1 - off * .5)); }   // water: off his umbrella
  if (hold > .1) for (let i = 0; i < 4; i++) { const a = -2.6 + i * .7, [nx, ny] = nose(); ctx.strokeStyle = 'rgba(122,46,20,.8)'; ctx.lineWidth = S * .006; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo((nx + Math.cos(a) * h * .50) * S, (ny + Math.sin(a) * h * .44) * S); ctx.lineTo((nx + Math.cos(a) * h * .58) * S, (ny + Math.sin(a) * h * .52) * S); ctx.stroke(); }
  if (b.got === 'flowers' && !b.blow) for (let i = 0; i < 5; i++) { const [nx, ny] = nose(), q = clamp((at - i * 60) / 240); if (q > 0) stand(r, 'marigold', [nx + (i - 2) * h * .115, ny + h * .11 + Math.abs(i - 2) * h * .03 + (r.calm ? 0 : Math.sin(t / 60 + i) * .003)], { w: h * .155 * q, shade: false, angle: i * 1.3 }); }
  if (b.blow) { const k = clamp((t - b.blow) / 1100), [nx, ny] = [r.L.big[0] - H * .10, r.L.big[1] - H * .5]; ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#fffdf2'; ctx.lineCap = 'round'; for (let i = 0; i < 14; i++) { const a = Math.PI + (i - 6.5) * .16, d0 = H * (.25 + 1.1 * k), d1 = d0 + H * .34 * (1 - k); ctx.lineWidth = S * (.010 + .006 * (i % 3)); ctx.beginPath(); ctx.moveTo((nx + Math.cos(a) * d0) * S, (ny + Math.sin(a) * d0 * .8) * S); ctx.lineTo((nx + Math.cos(a) * d1) * S, (ny + Math.sin(a) * d1 * .8) * S); ctx.stroke(); } ctx.restore(); for (let i = 0; i < 9; i++) { const a = Math.PI + (i - 4) * .17, d = H * (.05 + (1.1 + .9 * ((i * 5) % 9) / 9) * k); r.kit.draw('marigold', (nx + Math.cos(a) * d) * S, (ny + Math.sin(a) * d * .7 + .3 * k * k) * S, H * .2 * S, null, k * 9 + i, .5, .5, false, 1 - k * k); } }
  if (b.burp) { const k = clamp((t - b.burp) / 700); for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc((x + Math.sin(i * 2) * .05) * S, (y - h * .7 - k * (.14 + .05 * i)) * S, S * (.03 + .03 * k) * (1 - k * .5), 0, TAU); ctx.fillStyle = `rgba(245,238,226,${.9 * (1 - k)})`; ctx.fill(); } }
  if (b.floatAt) r.kit.draw('bubble', x * S, (y - h * .5) * S, S * h * 1.25, null, Math.sin(t / 500) * .2);
}

/** What came out at the bottom of the tower, heaped up. */
function piles(r) {
  for (const q of r.piles) { const [x, y] = r.L.base, k = ease((r.clock - q.at) / 420), hit = q.hit ? clamp((r.clock - q.hit) / 420) : 1; stand(r, SOURCES[q.id].pile, [x, y + .035], { w: .38 * k, sy: Math.max(.05, k * (hit < 1 ? 1 - .45 * Math.sin(Math.PI * hit) : 1)) }); }
}
/** What they come out wearing. */
function wear(r, id, x, y, size, i = 0) {
  if (id === 'ducks') stand(r, 'duck', [x, y], { w: size * .55, shade: false });
  else if (id === 'socks') { stand(r, 'sock', [x - size * .16, y + size * .1], { w: size * .5, angle: -.7, shade: false }); stand(r, 'sock', [x + size * .22, y + size * .12], { w: size * .5, angle: .5, flip: true, shade: false }); }
  else if (id === 'flowers') for (let j = 0; j < 3; j++) stand(r, 'marigold', [x + (j - 1) * size * .26, y + Math.abs(j - 1) * size * .06 + size * .06], { w: size * .32, shade: false });
  else if (id === 'ladoos') stand(r, 'ladoo', [x, y + size * .04], { w: size * .36, shade: false });
  else if (id === 'bubbles') stand(r, 'foam', [x, y + size * .1], { w: size * .72, shade: false });
}
function person(r) {
  const st = r.stuck; if (!st) return; const who = STUCK[r.plan.who], t = r.clock; let [x, y] = r.perch(), key, size = who.size, angle = 0, worn = false; const p = pulse(r, 'stuck'), S = r.L.S;
  if (st.home !== undefined) { [x, y] = r.enginePoint([ENGINE_ART.roof[0] - .19, ENGINE_ART.roof[1] + .02]); const k = clamp((t - st.home) / 380); y -= .1 * Math.sin(Math.PI * k); key = who.happy; size *= .80; worn = true; }
  else if (r.ride) { const d = r.ride.d; [x, y] = r.path.point(d); const lean = r.path.lean(d) + Math.PI, left = Math.cos(lean) < 0, a = Math.atan2(Math.sin(lean), Math.cos(lean)); key = who.jump; stand(r, key, [x, y], { h: size * 1.1, u: .5, v: .85, angle: r.calm ? 0 : left ? a + Math.PI : a, flip: left, shade: false }); if (!r.calm) for (let i = 1; i < 5; i++) { const [u, v] = r.path.point(Math.min(r.path.total, d + i * .06)); r.ctx.beginPath(); r.ctx.arc(u * S, (v - .03) * S, S * .011 * (1 - i / 6), 0, TAU); r.ctx.fillStyle = 'rgba(255,255,255,.9)'; r.ctx.fill(); } return; }
  else if (st.jump) { const k = clamp((t - st.jump) / 750), [bx, by] = r.L.base; x = lerp(x, bx, k); y = lerp(y, by - .05, k * k) - .1 * Math.sin(Math.PI * k); key = who.jump; angle = .5 * k; }
  else if (st.down) { const k = (t - st.down) / 1000; [x, y] = r.L.base; y -= .04 + .07 * Math.max(0, Math.sin(Math.min(k * 5, Math.PI))) * (1 - k * .3); key = k < .9 ? who.land : who.happy; worn = true; }
  else { if (t < st.at + 250) return; const reach = r.live?.near && ['perch', 'base'].includes(r.live.near.id) || st.grip || st.askAt && (t - st.askAt) % 3600 < 1900; key = st.grip ? who.happy : st.no && t - st.no < 900 ? who.no : reach ? who.ask : who.up[Math.floor(t / 1700) % who.up.length]; angle = p * .08 + (st.no && t - st.no < 900 && !r.calm ? Math.sin(t / 45) * .07 : r.calm ? 0 : Math.sin(t / 420) * .02); if (st.no && t - st.no < 900) for (let i = 0; i < 8; i++) { const q = (t / 400 + i / 8) % 1, a = i * .8; r.ctx.beginPath(); r.ctx.arc((x + Math.cos(a) * .13 * q) * S, (y - size * .5 + Math.sin(a) * .13 * q) * S, S * .007, 0, TAU); r.ctx.fillStyle = 'rgba(120,196,240,.95)'; r.ctx.fill(); } }
  if (r.thought?.id === 'perch' || r.live?.near?.id === 'perch') halo(r, x, y - size * .4, .13);
  const sliding = r.demo?.then?.ride && r.clock - r.demo.at > 250 + r.demo.ms; figure(r, key, [x, y], size, { angle, sy: 1 + p * .06, alpha: sliding ? .25 : 1 }); if (worn && st.wear) wear(r, st.wear, x, y - size * (feet[key] ? .8 : .9), size);
  if (r.step.kind === 'soft' && !st.jump && !st.down && !r.loaded && t - st.at > 700) cloud(r, x - .16, Math.max(.10, y - size * .7), x - .06, y - size * .55, [r.plan.soft], pulse(r, 'wish'));
}
/** Whoever she saved last time comes along on the engine. */
function rider(r) { if (!r.plan.rider || r.plan.rider === r.plan.who || r.stuck?.home !== undefined) return; const who = STUCK[r.plan.rider], [x, y] = r.enginePoint([ENGINE_ART.roof[0] - .19, ENGINE_ART.roof[1] + .02]), bob = r.calm ? 0 : Math.sin(r.clock / 300) * .02; if (r.fires.some(f => f.i === 2 && f.alive && !r.L.helmet)) return; figure(r, who.happy, [x + r.engineX, y], who.size * .72, { angle: bob }); }
function sitter(r) {
  const s = r.sitter; if (!s) return;
  const t = r.clock; let x = s.x, y = s.y, key = s.pose, angle = 0; const h = s.h;
  if (s.flung) { const k = clamp((t - s.flung) / 980); x = lerp(s.x, s.to[0], k); y = lerp(s.y, s.to[1], k) - .5 * Math.sin(Math.PI * k); angle = k * TAU * (s.right ? -1 : 1); stand(r, s.fly, [x, y - .1], { h, angle, v: .5, shade: false }); return; }
  if (!s.on && !s.sit) { const k = clamp((t - s.at) / 900); x = lerp(s.from, s.x, k); y = s.y - Math.abs(Math.sin(k * 15)) * .02; }
  if (s.on) { y -= s.lift * .075; angle = r.calm ? 0 : Math.sin(t / 90) * .04 * s.lift; }
  stand(r, key, [x, y + .012], { h, angle, flip: s.right && !s.sit });
}
function guest(r) {
  const g = r.guest; if (!g) return; const t = r.clock - g.at, k = clamp(t / 1150), x = lerp(r.L.sx + .2, g.x, k), y = g.y - (k < 1 ? Math.abs(Math.sin(k * 14)) * .015 : 0), keys = GUESTS[r.plan.guest], h = .33;
  if (r.thought?.id === 'guest' || r.live?.near?.id === 'guest') halo(r, x, y - .16, .17); const shake = g.hit && !r.calm ? Math.sin(r.clock / 45) * .03 * Math.max(0, 1 - (r.clock - g.hit) / 700) : 0;
  stand(r, keys[g.pose], [x, y], { h, flip: g.pose === 0, angle: shake });
  (g.wear || []).forEach((id, i) => wear(r, id, x + (i - 1) * .055, y - h * (i === 1 ? .97 : .88), .14, i));
  if (g.hit && r.clock - g.hit < 2400 && !r.calm) for (let i = 0; i < 8; i++) { const q = ((r.clock / 700 + i / 8) % 1); r.ctx.beginPath(); r.ctx.arc((x + (i - 3.5) * .026) * r.L.S, (y - h * .7 + q * h * .7) * r.L.S, r.L.S * .005, 0, TAU); r.ctx.fillStyle = 'rgba(120,196,240,.9)'; r.ctx.fill(); }
}
const GIRL = .235;
/** She stands on the engine and points at what it is about. */
function girl(r) {
  const g = r.girl, t = r.clock, wet = g.wet && t - g.wet < 2600, cheer = g.cheer && t - g.cheer < 1500, p = pulse(r, 'girl'), [x, y] = r.L.girl, hop = cheer && !r.calm ? Math.abs(Math.sin((t - g.cheer) / 190)) * .04 : 0, aim = r.phase === 'draw' && !cheer ? r.goalFor() : null;
  stand(r, wet ? 'rayna-wet' : cheer ? 'rayna-cheer' : 'rayna-point', [x + r.engineX, y - hop + .01], { h: GIRL, sy: 1 + p * .05, u: .45, shade: 0, flip: !!aim && aim.x < x - .05, angle: aim && !wet ? clamp((aim.y - y + .1) * .12, -.09, .07) : 0 });
}
/** A thought: puffs from a head, and pictures. */
function cloud(r, x, y, hx, hy, ids, p = 0, draw = null, w = .10, h = .085) {
  const { ctx } = r, S = r.L.S; ctx.save(); ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = EDGE; ctx.lineWidth = S * .006;
  for (const [k, q] of [[.18, .010], [.45, .017]]) { ctx.beginPath(); ctx.arc(lerp(hx, x, k) * S, lerp(hy, y, k) * S, q * S, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.translate(x * S, y * S); ctx.scale(1 + p * .1, 1 + p * .1); const bumps = Array.from({ length: 11 }, (_, i) => { const a = i / 11 * TAU; return [Math.cos(a) * w * .80, Math.sin(a) * h * .74]; }); ctx.beginPath(); for (const [u, v] of bumps) { ctx.moveTo((u + .036) * S, v * S); ctx.arc(u * S, v * S, .036 * S, 0, TAU); } ctx.stroke(); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, 0, w * .86 * S, h * .82 * S, 0, 0, TAU); ctx.fill();
  if (draw) draw(ctx, S); else ids.forEach(id => { ctx.restore(); ctx.save(); r.kit.draw(SOURCES[id].face, x * S, y * S, S * .125, null, 0, .5, .5); }); ctx.restore();
}
const BEATEN = { flowers: 'big-sneeze', ladoos: 'big-full', bubbles: 'big-laugh' };
/** What Rayna is thinking: the trunk, an arrow, and where it should go. */
function thought(r) {
  const q = r.thought; if (!q || r.phase !== 'draw') return; const k = inn(r, r.thoughtAt, 300); if (k <= .05) return;
  const [gx, gy] = r.L.girl, more = q.id === 'spot' && r.big?.alive ? 1 : 0, w = more ? .25 : .215, hot = q.fire?.i === 2, x = hot ? gx + .30 : clamp(gx + .08, w + .03, r.L.sx - w - .03), y = Math.max(.13, gy - GIRL - (hot ? .26 : more && r.L.tall ? .095 : .13)), S = r.L.S, pic = (key, u, v, size, o = {}) => { const img = r.images[key]; if (!img) return; const z = size / Math.max(img.width, img.height); r.ctx.drawImage(img, u * S - img.width * z * S / 2, v * S - img.height * z * S / 2, img.width * z * S, img.height * z * S); void o; };
  r.ctx.save(); r.ctx.translate(gx * S, gy * S); r.ctx.scale(Math.min(1, k), Math.min(1, k)); r.ctx.translate(-gx * S, -gy * S); cloud(r, x, y, gx + (hot ? .09 : .05), gy - GIRL * (hot ? .62 : .9), [], r.calm ? 0 : Math.sin(r.clock / 300) * .12, (ctx) => {
    if (more) { ctx.scale(.87, .87); ctx.translate(-.055 * S, 0); } const id = r.loaded; pic('nozzle', -.135, .012, .105); if (id) pic(SOURCES[id].face, -.092, -.032, .075); else if (q.id !== 'spot' && q.id !== 'perch') drop(ctx, S, -.075, -.008);
    ctx.strokeStyle = '#d8443a'; ctx.fillStyle = '#d8443a'; ctx.lineWidth = S * .012; ctx.lineCap = 'round'; const a = r.calm ? 0 : Math.sin(r.clock / 160) * .008; ctx.beginPath(); ctx.moveTo((-.045 + a) * S, 0); ctx.lineTo((.010 + a) * S, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo((.038 + a) * S, 0); ctx.lineTo((.006 + a) * S, -.023 * S); ctx.lineTo((.006 + a) * S, .023 * S); ctx.fill();
    pic(q.id === 'fire' ? 'spark-grin' : q.id === 'big' ? (r.loaded ? BEATEN[r.loaded] || 'big-laugh' : 'big-umbrella') : q.id === 'guest' ? GUESTS[r.plan.guest][1] : q.id === 'spot' ? SOURCES[q.spot?.id || 'ducks'].art : q.id === 'perch' ? STUCK[r.plan.who].ask : STUCK[r.plan.who].land, .112, 0, .135);
    if (more) { pic(BEATEN[r.plan.weak], .245, 0, .12); }
  }, w, .10); r.ctx.restore();
}
function drop(ctx, S, x, y, z = .02) { ctx.beginPath(); ctx.moveTo(x * S, (y - z * 1.6) * S); ctx.quadraticCurveTo((x + z * 1.3) * S, y * S, x * S, (y + z) * S); ctx.quadraticCurveTo((x - z * 1.3) * S, y * S, x * S, (y - z * 1.6) * S); ctx.fillStyle = '#4fb4ea'; ctx.fill(); }
function engine(r) {
  const b = r.L.engine, p = pulse(r, 'engine'), t = r.clock, moving = r.engineX < -.005, face = r.face, shake = face === 'full' && !r.calm ? Math.sin(t / 34) * .004 : moving ? Math.sin(t / 40) * .004 : 0, sneeze = r.blast && t - r.blast < 420 ? -.05 * Math.sin((t - r.blast) / 420 * Math.PI) : 0, pull = r.live?.on && !r.calm ? .02 + Math.sin(t / 60) * .006 : 0;
  stand(r, 'engine-' + face, [b.x + b.w / 2 + r.engineX + shake + sneeze + pull * .3, b.y + b.h], { w: b.w * (1 + p * .02), sy: 1 + p * .05 - pull, sx: 1 - p * .03 + pull, v: 1 });
}
/** What is in it looks out of the end. */
function peeking(r, [x, y], dir) { const id = r.loaded; if (!id || r.phase === 'flow') return; const k = r.calm ? .5 : .5 + .5 * Math.sin(r.clock / 260), d = .085 + .012 * k; r.kit.draw(SOURCES[id].face, (x + Math.cos(dir) * d) * r.L.S, (y + Math.sin(dir) * d) * r.L.S, r.L.S * .085, null, Math.sin(r.clock / 300) * .2, .5, .5); }
/** The trunk is stuck behind a bush and her hand is over there: a dotted bit between them. */
function wanting(r) { const l = r.live; if (!l?.want) return; const { ctx } = r, S = r.L.S, [ax, ay] = l.points.at(-1), [bx, by] = l.want; ctx.save(); ctx.setLineDash([S * .002, S * .028]); ctx.lineCap = 'round'; ctx.lineWidth = S * .011; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.moveTo(ax * S, ay * S); ctx.lineTo(bx * S, by * S); ctx.stroke(); ctx.restore(); }
/** A pale trunk showing the way, with the hand on its end. */
function demo(r) {
  const d = r.demo, img = r.images.hand; if (!d || !img || r.live?.on) return; const { ctx } = r, S = r.L.S, t = r.clock - d.at, life = d.tap ? 2300 : d.ms + d.after, fade = Math.min(1, t / 200, (life - t) / 320); if (fade <= 0) return; let x, y, press = true;
  if (d.tap) { [x, y] = d.tap; const q = (t % 1100) / 1100; press = q > .35 && q < .6; if (!press) y += .025; }
  else { const k = ease(clamp((t - 250) / d.ms)), n = d.route.length, m = Math.max(1, Math.round(k * (n - 1))); [x, y] = d.route[Math.round(k * (n - 1))]; if (k > 0) { hose(r, d.route.slice(0, m + 1), { alpha: .72 * fade, thin: 1.1 }); const dir = m > 2 ? heading(d.route.slice(0, m + 1)) : -.4; ctx.save(); ctx.globalAlpha = .85 * fade; if (t < 250 + d.ms + 400) peeking(r, [x, y], dir); nozzle(r, [x, y], dir, .115); ctx.restore(); }
    // And then what it does there: in goes the water, out come the flowers, down slides the cat.
    const u = t - 250 - d.ms, q = d.then, away = i => d.route[Math.round(clamp(i) * (n - 1))]; if (u > 0) { ctx.save(); ctx.globalAlpha = .92 * fade; if (q.ride) { const [a, b] = away(1 - ease(u / 1150)); r.kit.draw(q.ride, a * S, (b - .04) * S, S * .12, null, 0, .5, .6); } else for (let i = 0; i < 3; i++) { const w = (u - i * 170) / 800; if (w <= 0 || w >= 1) continue; const [a, b] = away(q.in ? 1 - w : w), id = q.in || q.out; if (id === 'water') drop(ctx, S, a, b, .024); else r.kit.draw(SOURCES[id].face, a * S, b * S, S * .075, null, w * 4, .5, .5); } ctx.restore(); if (q.out === 'water' && u > 650) { const z = clamp((u - 650) / 700), [a, b] = q.at; r.kit.draw('spark-steam', a * S, (b - .03 - .12 * z) * S, S * .20 * (.75 + .25 * z), null, 0, .5, .6, false, .85 * fade * Math.min(1, 3 - 3 * z)); } if (u > 250) press = false; } }
  ctx.save(); ctx.globalAlpha = fade; const w = S * .145 * (press ? .93 : 1); if (press) { ctx.strokeStyle = 'rgba(255,250,215,.95)'; ctx.lineWidth = S * .009; ctx.beginPath(); ctx.arc(x * S, y * S, S * .045, 0, TAU); ctx.stroke(); } ctx.drawImage(img, x * S - w * .3, y * S - w * .08, w, w * img.height / img.width); ctx.restore();
}

export function paint(r) {
  const { ctx } = r, S = r.L.S, t = r.clock, st = STUCK[r.plan.who], spec = TOWERS[st.tower], jolt = r.shake && t - r.shake < 260 && !r.calm ? Math.sin((t - r.shake) / 16) * .006 * (1 - (t - r.shake) / 260) : 0;
  ctx.save(); ctx.translate(jolt * S, jolt * .6 * S);
  for (const g of r.grown) { const k = clamp((t - g.at) / 420); if (k > 0) stand(r, 'bloom', [g.x, g.y], { w: .042 * (k < 1 ? k * (1.7 - .7 * k) : 1), shade: false, angle: (g.k % 5 - 2) * .12 }); }
  spots(r); if (r.stuck && r.step.kind !== 'guest') { const k = inn(r, r.stuck.at, 380); if (k > .02) stand(r, 'tower-' + st.tower, r.L.tower, { h: r.L.towerH, u: spec.foot[0], v: spec.foot[1], shade: .22, sy: k, sx: .6 + .4 * k }); }
  if (r.parade && t > r.parade.at) { parade(r); ctx.restore(); return; }
  bushes(r); sparks(r, false); bigOne(r); piles(r);
  for (const o of [...r.litter].sort((a, b) => a.y - b.y)) { const duck = o.id === 'ducks', walk = duck && !r.calm ? Math.sin(t / 700 + o.at) : 0; stand(r, o.key, [o.x + walk * .02, o.y], { w: o.size, angle: o.turn, flip: duck ? walk > 0 : o.flip, shade: o.free ? 0 : .42 }); }
  engine(r); girl(r); sparks(r, true);
  // Her trunk, on top of everything it goes past.
  const live = r.live?.on ? r.live.points : null, pts = live || r.path?.points; let tip = r.L.out, dir = .12 + (r.calm ? 0 : Math.sin(t / 380) * .16);
  if (!pts && r.thought && r.phase === 'draw') { // it leans to where it would like to go
    const g = r.goalFor(), a = g.fire?.i === 2 ? -1.35 : Math.atan2(g.y - tip[1], g.x - tip[0]), pull = r.calm ? .02 : .022 + .022 * Math.sin(t / 240); dir = a + (r.calm ? 0 : Math.sin(t / 380) * .06); hose(r, [tip, [tip[0] + Math.cos(a) * pull, tip[1] + Math.sin(a) * pull]], { thin: 1.15 }); tip = [tip[0] + Math.cos(a) * pull, tip[1] + Math.sin(a) * pull]; }
  if (pts) {
    if (r.phase === 'slurp' || r.reeling) { const k = ease((t - r.slurpAt) / r.slurpMs), part = r.path.upTo(r.path.total * (1 - k)); hose(r, part, { thin: 1.15 }); tip = part.at(-1); dir = r.path.lean(r.path.total * (1 - k)) + Math.sin(t / 30) * .5; }
    else { const w = r.water; hose(r, pts, { full: r.gulping === 'ducks' ? -1 : false, thin: 1.15 * (live && !r.calm ? 1 + .05 * Math.sin(t / 50) : 1) }); if (w.front > 0 && r.path) { hose(r, r.path.upTo(w.front), { full: true, thin: 1.1 }); if (w.front < r.path.total) bulge(r, w.front, .032); } for (const l of r.lumps) if (!(l.wait > 0) && r.path) lump(r, l); if (r.sitter?.on && r.sitter.lift && r.path) bulge(r, Math.max(.02, r.sitter.d - .015), .03 + .055 * r.sitter.lift); tip = pts.at(-1); dir = heading(pts); }
  }
  if (!['arrive', 'visit', 'end'].includes(r.phase) && !r.ride) { const wob = r.wobble.tip && t - r.wobble.tip < 600 && !r.calm ? Math.sin((t - r.wobble.tip) / 40) * .35 * (1 - (t - r.wobble.tip) / 600) : r.water.jet && !r.calm ? Math.sin(t / 30) * .06 : 0; const shown = r.demo?.route && !live && t - r.demo.at > 280 && t - r.demo.at < r.demo.ms + r.demo.after - 200; if (!shown) { peeking(r, tip, dir); nozzle(r, tip, dir + wob, live ? .125 : .115); if (r.phase === 'draw' && !live) ring(r, tip); } if (r.dryAt && r.step.kind === 'drink' && r.phase === 'draw' && !live && !r.path && !shown) { const k = ((t - r.dryAt) / 1500) % 1; ctx.globalAlpha = 1 - k; drop(ctx, S, tip[0] + .085, tip[1] + .03 + .12 * k * k, .026); ctx.globalAlpha = 1; } }
  person(r); rider(r); guest(r); sitter(r); wanting(r); jet(r);
  for (const f of r.floaters) { const k = (t - f.at) / 4200; r.kit.draw('bubble', (f.x + Math.sin(k * 9 + f.k) * .03) * S, (f.y - k * .5) * S, S * .09, null, 0, .5, .5, false, Math.min(1, (1 - k) * 3)); }
  for (const f of r.flights) { const k = clamp((t - f.at) / f.ms), x = lerp(f.from[0], f.to[0], k), y = lerp(f.from[1], f.to[1], k) - f.arc * 4 * k * (1 - k); r.kit.draw(f.key, x * S, y * S, S * f.size * lerp(.6, 1, Math.min(1, k * 3)), null, f.spin * k + (f.spin ? 0 : lerp(-.5, .3, k)), .5, .5, !f.spin && f.to[0] < f.from[0]); }
  for (const p of r.puffs) puff(r, p);
  thought(r); demo(r); ctx.restore();
}
/** Everybody home along her own lines. They light up as the engine goes over them. */
function parade(r) {
  const q = r.parade, t = r.clock, { path } = q, k = clamp((t - q.at) / q.ms), front = path.total * k, who = STUCK[r.plan.who], tail = .19, hop = i => r.calm ? 0 : Math.abs(Math.sin(t / 150 + i * 1.3)) * (k >= 1 ? .035 : .016), S = r.L.S, { ctx } = r;
  const color = ['#ff7fb8', '#ffb13d', '#4fd3c4']; q.roads.forEach((road, i) => { if (road.length < 2) return; hose(r, road, { alpha: .5 }); ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; trace(ctx, road.map(p => [p[0] * S, p[1] * S])); ctx.strokeStyle = color[i]; ctx.globalAlpha = .9; ctx.lineWidth = S * .022; ctx.stroke(); ctx.restore(); });
  piles(r); for (const o of r.litter) if (o.id !== 'ducks') stand(r, o.key, [o.x, o.y], { w: o.size, angle: o.turn });
  const ducks = 3, crew = [['engine'], ['girl'], ['guest'], ...(r.sat ? [['sitter']] : []), ...Array.from({ length: ducks }, () => ['duck'])], list = crew.map(([kind], i) => { const d = Math.max(0, front - i * tail - (i ? .06 : 0)), [x, y] = path.point(d), ahead = path.point(Math.min(path.total, d + .05)); return { kind, i, x: x - (d <= 0 ? i * .05 : 0), y, left: ahead[0] < x - .004 }; }).sort((a, b) => a.y - b.y);
  for (const { kind, i, x, y, left } of list) {
    const up = y - hop(i);
    if (kind === 'engine') { const w = .25, h = w * .637; stand(r, k >= 1 ? 'engine-laugh' : 'engine-calm', [x, up + .02], { w, flip: left }); const s = left ? 1 : -1; if (r.plan.rider && r.plan.rider !== r.plan.who) figure(r, STUCK[r.plan.rider].happy, [x + s * .09, up - h * .72], STUCK[r.plan.rider].size * .5); figure(r, who.happy, [x + s * .035, up - h * .74], who.size * .62); if (r.stuck.wear) wear(r, r.stuck.wear, x + s * .035, up - h * .74 - who.size * .5, who.size * .62); }
    else if (kind === 'girl') stand(r, 'rayna-cheer', [x, up + .02], { h: .20, flip: left });
    else if (kind === 'guest') { const key = GUESTS[r.plan.guest][1]; stand(r, key, [x, up + .02], { h: .26, flip: left }); (r.guest?.wear || []).slice(0, 1).forEach(id => wear(r, id, x, up + .02 - .235, .11)); }
    else if (kind === 'sitter') { const s = SITTERS[r.plan.sitter]; stand(r, s.sit, [x, up + .02], { h: s.h * .85, flip: left }); }
    else stand(r, 'duck', [x, up + .02], { w: .062, flip: left });
  }
  for (const p of r.puffs) puff(r, p);
}
function ring(r, [x, y]) {
  const { ctx } = r, S = r.L.S, k = r.calm ? .4 : (r.clock / 1300) % 1; ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = S * .013; ctx.beginPath(); ctx.arc((x + .03) * S, y * S, S * (.06 + .06 * k), 0, TAU); ctx.stroke(); ctx.restore();
}
/** A duck-shaped something, going along inside her line. */
function lump(r, l) { const kind = SOURCES[l.id], S = r.L.S, size = .045, d = clamp(l.d, 0, r.path.total); bulge(r, d, size); const [x, y] = r.path.point(d); r.kit.draw(kind.items[l.k % kind.items.length], x * S, y * S, S * size * 1.3, null, r.path.lean(d), .5, .5, false, .9); }
function puff(r, p) {
  const k = (r.clock - p.at) / p.life, S = r.L.S, y = p.y - (p.rise || 0) * ease(k), size = p.size * (1 + ((p.grow || 1) - 1) * ease(k));
  const x = p.x + (p.kind === 'spark-steam' && !r.calm ? Math.sin(k * 9) * .025 : 0), a = p.kind === 'splash' ? 1 - k : Math.min(1, (1 - k) * 2.4);
  r.kit.draw(p.kind, x * S, y * S, S * size * Math.min(1, .3 + k * 6), null, p.kind === 'spark-steam' ? Math.sin(r.clock / 260) * .16 : 0, .5, .6, false, a);
}
