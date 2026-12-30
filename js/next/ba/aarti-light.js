// Light is anchored to the wick of the painted brass plate, even at the
// very top of the shrine and while she is passing it to somebody else.
import { prefersReducedMotion } from '../../world/scene.js';
import { orbitAt } from '../../world/aarti-path.js';

const TAU = Math.PI * 2;
export const STEP = Math.PI;
export function turned(last, now, mid) {
  const a = Math.atan2(last.y - mid.y, last.x - mid.x);
  const b = Math.atan2(now.y - mid.y, now.x - mid.x);
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

export function wickAt(box, room, aspect = 380 / 260) {
  // The image uses object-fit:contain. The box is not the painted plate.
  const w = Math.min(box.width, box.height * aspect), h = w / aspect;
  return { x: box.left - room.left + box.width / 2 - .087 * w,
    y: box.top - room.top + box.height / 2 - .097 * h, w };
}

export function followAarti(stage) {
  const noop = () => {};
  const silent = { shareFlame: noop, stop: noop, offer: noop, round: noop, continueFrom: noop, bless: noop };
  if (!stage || !globalThis.document) return silent;
  const plate = stage.querySelector('.mandir-thali img');
  const canvas = document.createElement('canvas');
  canvas.className = 'nb-aarti'; canvas.setAttribute('aria-hidden', 'true');
  const g = canvas.getContext('2d');
  if (!g || !plate) return silent;
  stage.append(canvas);
  const murtis = [...stage.querySelectorAll('.mandir-murti-layer')];
  const calm = prefersReducedMotion();
  const dots = [], petals = [];
  let alive = true, raf = 0, last = 0, start = 0, dusk = 0, was = null;
  const handLed = stage.classList.contains('aarti-room');
  const painting = handLed && stage.querySelector('.mandir-scene');
  let restingSince = 0;
  let leaning = 0, inHand = false, hint = null, known = '', crossing = null;
  const sticks = stage.querySelector('.mandir-sticks');
  let w = 0, h = 0, shortest = 0, scale = 1;
  const hasLight = () => stage.classList.contains('nb-aarti-on');
  const has = name => stage.classList.contains('mandir-' + name);

  function size() {
    w = stage.clientWidth; h = stage.clientHeight;
    shortest = Math.min(w, h);
    scale = Math.min(2, devicePixelRatio || 1, (handLed ? 1400 : 2200) / (Math.max(w, h) || 1));
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
      dots.length = 0; was = null;
    }
    g.setTransform(scale, 0, 0, scale, 0, 0);
  }
  function glow(x, y, r, rgb, a) {
    const fill = g.createRadialGradient(x, y, 0, x, y, r);
    fill.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
    fill.addColorStop(.39, 'rgba(' + rgb + ',' + a * .46 + ')');
    fill.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = fill;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function flame(p, now) {
    const k = p.w * .205 * (1 + (calm ? 0 : Math.sin(now / 128) * .04));
    const tip = Math.max(-k * .72, Math.min(k * .72, leaning));
    for (const [fraction, tall, colour] of [[.34, 1.08, '#f79020'], [.25, .91, '#ffcd41'], [.14, .64, '#fffce5']]) {
      const y = p.y, x = p.x, half = k * fraction, t = x + tip * tall;
      g.fillStyle = colour; g.beginPath(); g.moveTo(t, y - k * tall);
      g.bezierCurveTo(x + half * .5 + tip * .48, y - k * tall * .55, x + half, y - k * tall * .31, x + half * .52, y - half * .13);
      g.quadraticCurveTo(x, y + half * .38, x - half * .52, y - half * .13);
      g.bezierCurveTo(x - half, y - k * tall * .3, x - half * .4 + tip * .48, y - k * tall * .55, t, y - k * tall); g.fill();
    }
  }
  function petal(x, y, r, angle, tint, alpha = 1) {
    g.save(); g.translate(x, y); g.rotate(angle); g.globalAlpha *= alpha;
    g.fillStyle = tint; g.beginPath(); g.moveTo(0, r);
    g.bezierCurveTo(-r, 0, -r * .75, -r * 1.2, 0, -r);
    g.bezierCurveTo(r * .8, -r * 1.2, r, 0, 0, r); g.fill();
    g.strokeStyle = '#ffe999'; g.lineWidth = Math.max(.7, r * .13);
    g.beginPath(); g.moveTo(-r * .06, r * .6); g.quadraticCurveTo(-r * .37, 0, 0, -r * .6); g.stroke(); g.restore();
  }
  function sprinkle(cx, cy, count, spread, drift) {
    if (calm || !alive) return;
    const now = performance.now();
    for (let i = 0; i < count; i++) {
      const k = Math.sin(i * 7.85 + cx * 17);
      petals.push({ at: now + 38 * i, duration: 1400 + i % 4 * 180, x: cx + spread * Math.sin(i * 14.8),
        y: cy + .025 * k, travel: drift * (1 + .22 * k), sway: k * .037,
        r: .007 + (i % 5) * .0016, turn: i * 1.7, hue: ['#ff942c', '#f65d46', '#ffc845', '#ef8870'][i % 4] });
    }
    if (petals.length > 30) petals.splice(0, petals.length - 30);
  }
  function marigolds(now) {
    for (let i = petals.length - 1; i >= 0; i--) {
      const f = petals[i], t = (now - f.at) / f.duration;
      if (t >= 1) { petals.splice(i, 1); continue; }
      if (t < 0) continue;
      petal((f.x + f.sway * Math.sin(t * 4.3)) * w, (f.y + t * t * f.travel) * h,
        f.r * shortest, f.turn + t * 5, f.hue, Math.min(1, t * 9, (1 - t) * 4));
    }
  }
  // Tip of the finger rides the lower turn. The hand steps out as soon
  // as her finger lands or the guide reaches the murtis.
  function guidingHand(p, t) {
    const alpha = calm ? .86 : Math.min(1, (.226 - t) * 19, t * 23);
    if (alpha <= 0) return;
    g.save(); g.globalAlpha *= alpha;
    const k = Math.max(.84, shortest / 514);
    g.translate(p.x, p.y + 3); g.scale(k,k);
    g.rotate(-.31 + t * .64);
    g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 2;
    g.strokeStyle = '#67361e';
    const colour = g.createLinearGradient(-5,0,18,44);
    colour.addColorStop(0,'#ffecca'); colour.addColorStop(.62,'#ffc681'); colour.addColorStop(1,'#cf753b');
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(-4,25); g.lineTo(-4,5); g.bezierCurveTo(-4,-1,4,-1,4,5); g.lineTo(4,16);
    g.bezierCurveTo(5,11,11,12,11,17); g.bezierCurveTo(13,13,18,15,18,20);
    g.bezierCurveTo(20,17,25,19,25,24); g.lineTo(25,32); g.quadraticCurveTo(25,38,21,43);
    g.lineTo(21,48); g.lineTo(2,48); g.lineTo(2,43); g.lineTo(-13,30);
    g.bezierCurveTo(-18,24,-13,20,-8,23); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle='#fff8d6'; g.beginPath(); g.moveTo(-1,5); g.lineTo(-1,14); g.stroke();
    g.strokeStyle='#783125'; g.fillStyle='#fcb530'; g.beginPath();
    g.moveTo(1,42); g.quadraticCurveTo(11,45,22,42); g.lineTo(23,48);
    g.quadraticCurveTo(11,52,0,48); g.closePath(); g.fill(); g.stroke();
    g.fillStyle='#d14b3c'; g.beginPath(); g.arc(11,47,2.5,0,TAU); g.fill();
    g.restore();
  }
  function spark(now, wick, room) {
    if (!crossing) return;
    const t = (now - crossing.at) / 680;
    if (t >= 1 || !has('is-lit')) { crossing = null; return; }
    const { hand, x, y } = crossing;
    const u = calm ? 1 : (.5 - .5 * Math.cos(Math.PI * Math.max(0, t)));
    const f = hand ? u : 1 - u;
    const point = { x: (x - room.left) * f + wick.x * (1 - f),
      y: (y - room.top) * f + wick.y * (1 - f) - Math.sin(f * Math.PI) * h * .185,
      w: shortest * .19 };
    glow(point.x, point.y, shortest * .137, '255,199,57', .82);
    if (!calm) flame(point, now);
  }
  function embers(room, now) {
    if (!sticks || !has('incense')) return;
    const r = sticks.getBoundingClientRect(), k = Math.min(r.width / 300, r.height / 460);
    if (!k) return;
    const x0 = r.left - room.left + r.width / 2, y0 = r.top - room.top + r.height / 2;
    for (const i of [-1, 0, 1]) {
      const x = x0 + i * 84 * k, y = y0 - (i ? 202 : 212) * k;
      const shine = calm ? 1 : .85 + .15 * Math.sin(now / 290 + i * 1.8);
      glow(x,y,Math.max(8, k*41),'255,113,26',shine);
      g.fillStyle = '#fff5b9'; g.beginPath(); g.arc(x,y,Math.max(1.6,k*8),0,TAU); g.fill();
      // A thread of light at the foot of the existing painted smoke.
      const s = calm ? 0 : Math.sin(now / 985 + i);
      g.beginPath(); g.moveTo(x,y - 2);
      g.bezierCurveTo(x + 6*s, y-72*k, x - 56*k, y-73*k, x + k*4, y-144*k);
      g.bezierCurveTo(x + (24 + 48*s)*k, y-184*k, x + 33*k, y-228*k, x - 18*k, y-286*k);
      const fade = g.createLinearGradient(x,y,x,y-286*k);
      fade.addColorStop(0,'#fff1c5b0'); fade.addColorStop(.56,'#fff3d880'); fade.addColorStop(1,'#fffdf000');
      g.strokeStyle = fade; g.lineWidth = Math.max(1.1,k*8); g.stroke();
    }
  }
  function guide(now, strength) {
    const t = calm ? .13 : ((now - start) / 3900) % 1;
    const k = Math.max(3.05, shortest * .0072);
    // Portrait crops the sides of the room, leaving both faces farther
    // apart on screen. Widen only the petals and finger, around the same
    // centre. The child's plate and the stroke reader stay independent.
    const spread = painting ? Math.max(1, painting.clientWidth * .8 / w) : 1;
    const point = phase => {
      const p = orbitAt(w, h, phase);
      return { x:w/2 + (p.x-w/2)*spread, y:p.y };
    };
    g.save(); g.globalAlpha = strength;
    // A garland around the shrine. Its leading petal turns the
    // corner slowly enough to copy, without a hand covering either face.
    g.beginPath();
    for (let i = 0; i <= 68; i++) {
      const p = point(i / 68);
      if (i) g.lineTo(p.x,p.y); else g.moveTo(p.x,p.y);
    }
    g.strokeStyle = '#65300f80'; g.lineWidth = k * 1.42; g.stroke();
    g.strokeStyle = '#ffe9a4cc'; g.lineWidth = k * .55; g.stroke();
    for (let i = 0; i < 34; i++) {
      const a = i / 34, p = point(a);
      const light = calm ? .7 : Math.max(0, 1 - ((t - a + 1) % 1) * 4.7);
      petal(p.x, p.y, k * (.95 + light), a * TAU + Math.PI / 2, light > .12 ? '#fffbd4' : '#ffb933', .88 + light * .12);
    }
    // Keep the whole shape visible behind the travelling thali. A second
    // moving arrow would compete with the demonstration.
    if (has('aarti-show') && !calm) { g.restore(); return; }
    const p = point(t);
    if (!has('circling')) guidingHand(p, t);
    glow(p.x, p.y, k * 6.7, '255,192,59', .7);
    g.translate(p.x, p.y); g.rotate(t * TAU); g.scale(1.21,1.21);
    g.beginPath(); g.moveTo(k, -1.65 * k); g.lineTo(-.84 * k, 0); g.lineTo(k, 1.65 * k);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.lineWidth = k * 1.85; g.strokeStyle = '#783e23'; g.stroke();
    g.lineWidth = k; g.strokeStyle = '#fffad2'; g.stroke();
    g.restore();
  }
  function ribbon(now) {
    if (calm) return;
    g.lineCap = 'round'; g.lineJoin = 'round';
    // Draw three continuous ribbons instead of several hundred piles of
    // translucent line caps. Gaps between lifts stay empty.
    for (const [width, colour, opacity] of [[.036, '#ff8c19', .27], [.014, '#ffbf32', .8], [.005, '#fff9ba', .96]]) {
      let band = -1;
      g.lineWidth = Math.max(1.7, shortest * width); g.strokeStyle = colour;
      for (let i = 1; i < dots.length; i++) {
        const p = dots[i], a = dots[i - 1], bucket = Math.max(0, Math.floor((1 - (now - p.at) / 1720) * 8));
        if (band !== bucket || p.first) {
          if (band >= 0) g.stroke();
          band = bucket; g.globalAlpha = opacity * bucket / 8;
          g.beginPath(); g.moveTo(p.first ? p.x : a.x, p.first ? p.y : a.y);
        }
        g.lineTo(p.x, p.y);
      }
      if (band >= 0) g.stroke();
    }
    g.globalAlpha = 1;
  }
  function tick(now) {
    if (!alive) return;
    raf = requestAnimationFrame(tick);
    const circling = has('circling'), active = circling || has('aarti') || has('aarti-show') || has('aarti-lit');
    const guiding = has('show-circle'), lit = has('is-lit');
    const state = [active, guiding, lit, circling, stage.dataset.step, stage.dataset.circles].join('/');
    if (handLed) {
      if (state !== known || active || guiding || crossing || dots.length || w !== stage.clientWidth || h !== stage.clientHeight) restingSince = now;
      if (now - restingSince > 2400) return;
    }
    if (document.hidden || (state === known && now - last < (active ? 14 : guiding || dots.length || petals.length ? 31 : 70))) return;
    known = state;
    const dt = Math.min(1, Math.max(0, (now - last) / 240)); last = now;
    size(); if (!w || !h) return;
    const room = stage.getBoundingClientRect();
    const wick = wickAt(plate.getBoundingClientRect(), room);
    if (guiding && !start) start = now;
    if (!guiding) start = 0;
    const aarti = lit && (stage.dataset.step === 'aarti' || has('aarti'));
    dusk += ((aarti ? active ? .9 : .63 : lit ? .22 : 0) - dusk) * (calm ? 1 : Math.min(1, dt * .53));
    if (was) leaning += ((active && !calm ? -(wick.x - was.x) * 3 : 0) - leaning) * Math.min(1, dt * 2.2);
    was = wick;
    g.clearRect(0, 0, w, h);
    const pulsing = calm ? 0 : Math.sin(now / 1850);
    if (dusk > .012) {
      // Dusk falls around the shrine. The lit wick warms the room and each
      // murti as she passes. Keep the two faces legible when the plate rests.
      g.fillStyle = 'rgba(38,12,53,' + .69 * dusk + ')'; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-out';
      glow(w * .5, h * .345, Math.min(w * .36, h * .57), '0,0,0', .73);
      glow(wick.x, wick.y, h * .47, '0,0,0', .99);
      g.globalCompositeOperation = 'source-over';
    }
    if (lit && !plate.parentNode.hidden) {
      glow(wick.x, wick.y, wick.w * 1.1, '255,180,48', (active ? .105 : .19) + pulsing * .032);
      if (active || aarti) glow(wick.x, wick.y, h * .52, '255,203,78', active ? .17 : .1);
      embers(room, now);
      spark(now, wick, room);
    }
    if (active && lit) {
      if (!hasLight()) stage.classList.add('nb-aarti-on');
      for (const m of murtis) {
        const x = (m.dataset.murti === 'ganpati' ? .402 : .598) * w;
        const amount = Math.max(0, 1 - Math.hypot(wick.x - x, wick.y - h * .4) / (shortest * .59));
        const v = (Math.round(amount * 12) / 12).toFixed(2);
        if (m.style.getPropertyValue('--aarti') !== v) m.style.setProperty('--aarti', v);
      }
    } else if (stage.classList.contains('nb-aarti-on')) {
      stage.classList.remove('nb-aarti-on');
      for (const m of murtis) m.style.removeProperty('--aarti');
    }
    while (dots.length && now - dots[0].at > 1720) dots.shift();
    if (lit && !calm && (circling || has('aarti-show') || has('aarti-lit'))) {
      const point = dots.at(-1);
      const gap = point && Math.hypot(point.x - wick.x, point.y - wick.y);
      if (!point || !inHand || gap > 2) {
        dots.push({ x: wick.x, y: wick.y, at: now, first: !inHand || gap > h * .23 });
      }
      inHand = true;
    } else inHand = false;
    if (guiding) guide(now, circling ? .32 : has('aarti-show') ? .7 : .96);
    if (dots.length) ribbon(now);
    if (lit && (aarti || active)) flame(wick, now);
    if (hint && now - hint.at < 3200 && !circling) {
      const q = .5 + (calm ? 0 : .16 * Math.cos((now - hint.at) / 260));
      glow(hint.x, hint.y, h * .066, '255,230,99', q);
      g.lineWidth = 2; g.strokeStyle = '#fff7be'; g.beginPath(); g.arc(hint.x, hint.y, h * .026, 0, TAU); g.stroke();
    } else hint = null;
    marigolds(now);
  }
  raf = requestAnimationFrame(tick);
  return {
    shareFlame(hand, point) { crossing = { hand, ...point, at: performance.now() }; },
    continueFrom(last) { const r = stage.getBoundingClientRect(); hint = { x: last.x - r.left, y: last.y - r.top, at: performance.now() }; },
    offer(id, n) {
      if (n <= 3) sprinkle(id === 'ganpati' ? .399 : .601, .44, 6, .047, .19);
    },
    round(n) { sprinkle(n % 2 ? .35 : .65, .125, 6, .074, .35); },
    bless() { sprinkle(.5, .07, 19, .28, .63); },
    stop() { alive = false; cancelAnimationFrame(raf); canvas.remove(); }
  };
}
