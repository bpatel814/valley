// The aarti answers her hand. The light follows the thali, leaves the circle she drew
// glowing in the air, warms whichever murti it passes, and a small bell keeps time with
// her circles, twice each time round, whichever way she goes. For the aarti the room grows dim,
// so it is her flame that lights each face as it passes, and the flame leans with her hand.
// When her hand rests, the light settles. It only watches the mandir; the puja itself is unchanged.
import sfx from '../../audio/sfx.js';
import { prefersReducedMotion } from '../../world/scene.js';

const TRAIL_MS = 2400;
export const STEP = Math.PI; // a small bell each half of the way round
/** How far round her hand has gone since the last point, about the middle of the circle. */
export function turned(last, now, mid) {
  const a = Math.atan2(last.y - mid.y, last.x - mid.x), b = Math.atan2(now.y - mid.y, now.x - mid.x);
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

export function followAarti(stage) {
  if (!stage) return { stop() {} };
  const canvas = document.createElement('canvas'); canvas.className = 'nb-aarti'; canvas.setAttribute('aria-hidden', 'true'); stage.append(canvas);
  const tray = stage.querySelector('.mandir-thali'), plate = tray.querySelector('img') || tray, murtis = [...stage.querySelectorAll('.mandir-murti-layer')], g = canvas.getContext('2d');
  let points = [], frame = 0, last = 0, alive = true, round = 0, glow = 0, dusk = 0, lean = 0, was = null, fresh = true;
  const middle = () => { const t = tray.getBoundingClientRect(), s = stage.getBoundingClientRect(); return { x: t.left + t.width / 2 - s.left, y: t.top + t.height / 2 - s.top }; };
  /** The wick on the thali, wherever her hand has carried it. */
  const wick = () => { const t = plate.getBoundingClientRect(), s = stage.getBoundingClientRect(); return { x: t.left + t.width * .41 - s.left, y: t.top + t.height * .4 - s.top, w: t.width }; };
  function flame(p, now) {
    const k = p.w * .34 * (1 + Math.sin(now / 90) * .035), tip = Math.max(-k * .75, Math.min(k * .75, lean)), sway = calm ? 0 : Math.sin(now / 140) * k * .04;
    for (const [w, tall, colour] of [[.36, 1, 'rgba(255,140,26,.95)'], [.25, .8, '#ffc93c'], [.12, .5, '#fffbe0']]) { const y = p.y + k * .06, half = k * w, x = p.x; g.fillStyle = colour; g.beginPath(); g.moveTo(x + tip * tall + sway, y - k * tall); g.bezierCurveTo(x + half * .5 + tip * .5 * tall, y - k * tall * .55, x + half, y - k * tall * .28, x + half * .55, y - half * .15); g.quadraticCurveTo(x, y + half * .5, x - half * .55, y - half * .15); g.bezierCurveTo(x - half, y - k * tall * .28, x - half * .5 + tip * .5 * tall, y - k * tall * .55, x + tip * tall + sway, y - k * tall); g.fill(); }
  }
  const size = () => { const k = Math.min(2, devicePixelRatio || 1), w = stage.clientWidth, h = stage.clientHeight; if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); } g.setTransform(k, 0, 0, k, 0, 0); return { w, h }; };
  const calm = prefersReducedMotion();
  function tick(now) {
    if (!alive) return;
    if (document.hidden) { frame = requestAnimationFrame(tick); return; }
    const circling = stage.classList.contains('mandir-circling'), { w, h } = size(); g.clearRect(0, 0, w, h);
    points = points.filter(p => now - p.at < TRAIL_MS); const step = Math.min(1, (now - last) / 260), aarti = stage.classList.contains('mandir-is-lit') && (stage.dataset.step === 'aarti' || stage.classList.contains('mandir-aarti'));
    glow += ((circling || stage.classList.contains('mandir-aarti') ? 1 : 0) - glow) * step; dusk += ((aarti ? circling ? 1 : .72 : 0) - dusk) * step * .3; last = now;
    const lit = wick(); if (was) lean += (-(lit.x - was.x) * 5 - lean) * Math.min(1, step * 1.6); was = lit;
    if (dusk > .01) {
      g.fillStyle = `rgba(26,10,40,${(.6 * dusk).toFixed(3)})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out'; const r = h * (.46 + Math.sin(now / 160) * .006), hole = g.createRadialGradient(lit.x, lit.y - lit.w * .15, h * .03, lit.x, lit.y - lit.w * .15, r); hole.addColorStop(0, 'rgba(0,0,0,1)'); hole.addColorStop(.42, 'rgba(0,0,0,.82)'); hole.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = hole; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
    }
    if (points.length > 1 && !calm) {
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (let i = 1; i < points.length; i++) {
        if (points[i].first) continue; // a new circle, not a line across the old one
        const life = 1 - (now - points[i].at) / TRAIL_MS; if (life <= 0) continue;
        for (const [width, colour, alpha] of [[h * .06, '255,150,30', .1], [h * .026, '255,168,38', .5], [h * .012, '255,226,120', .85], [h * .005, '255,255,240', .95]]) { g.strokeStyle = `rgba(${colour},${(alpha * life).toFixed(3)})`; g.lineWidth = width * (.4 + life * .6); g.beginPath(); g.moveTo(points[i - 1].x, points[i - 1].y); g.lineTo(points[i].x, points[i].y); g.stroke(); }
      }
    }
    if (glow > .02) {
      const at = circling ? points.at(-1) || middle() : lit, shine = g.createRadialGradient(at.x, at.y, 0, at.x, at.y, h * .42); shine.addColorStop(0, `rgba(255,214,120,${(.42 * glow).toFixed(3)})`); shine.addColorStop(1, 'rgba(255,214,120,0)'); g.fillStyle = shine; g.fillRect(0, 0, w, h);
      const s = stage.getBoundingClientRect();
      for (const m of murtis) { const r = (m.querySelector('img') || m).getBoundingClientRect(), d = Math.hypot(at.x - (r.left + r.width / 2 - s.left), at.y - (r.top + r.height / 2 - s.top)); m.style.setProperty('--aarti', (glow * Math.max(0, 1 - d / (h * .62))).toFixed(2)); }
      stage.classList.add('nb-aarti-on');
    } else if (stage.classList.contains('nb-aarti-on')) { stage.classList.remove('nb-aarti-on'); for (const m of murtis) m.style.removeProperty('--aarti'); }
    if (dusk > .05 && stage.classList.contains('mandir-is-lit')) flame(lit, now);
    frame = requestAnimationFrame(tick);
  }
  /** Straight from her finger, so the light is under it and not behind it. */
  function follow(e) {
    if (!stage.classList.contains('mandir-circling') || !e.isPrimary) return;
    const s = stage.getBoundingClientRect(), p = { x: e.clientX - s.left, y: e.clientY - s.top, at: performance.now(), first: fresh }, before = fresh ? null : points.at(-1);
    if (before && Math.hypot(p.x - before.x, p.y - before.y) < 3) return;
    fresh = false; points.push(p); if (points.length > 160) points.shift();
    if (before && points.length > 8) {
      const mid = points.reduce((m, q) => ({ x: m.x + q.x / points.length, y: m.y + q.y / points.length }), { x: 0, y: 0 }); round += turned(before, p, mid);
      if (Math.abs(round) >= STEP) { round -= Math.sign(round) * STEP; sfx.play('ding'); }
    }
  }
  const lift = () => { round = 0; fresh = true; };
  stage.addEventListener('pointermove', follow, { capture: true }); stage.addEventListener('pointerup', lift, { capture: true }); stage.addEventListener('pointercancel', lift, { capture: true });
  last = performance.now(); frame = requestAnimationFrame(tick);
  return { stop() { alive = false; cancelAnimationFrame(frame); canvas.remove(); } };
}
