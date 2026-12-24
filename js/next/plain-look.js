// plain-look.js - what the coach's decisions look like until js/next/stroke-look.js is
// here, and whenever it is not. Same interface: attach(host, { toPage, hand, under }) ->
// { event(name, detail), frame(t), relayout(), busy, destroy() }.
//
// Rules learned from watching her: the old start dot was so big she drew circles round
// it, and once everything glowed pink, pink meant nothing. So: nothing sits on the line
// she has to write, only ONE piece ever lights, and it lights at the exact place to start.
// All of this is painted under her ink, which never changes.

import { P } from '../world/palette.js';

const ROAD = '#e7def5', ROAD_NOW = '#cbb6f4', LANE = '#fffdf8', THIN = '#cfc3e2', POINT = '#a58fdc';
const CLUE = '#ff8a4c', CLUE_DEEP = '#d9591b', FILL = '#a9e7c4';
const BEAD_EVERY = 2600, BEAD_MS = 1150, SHOW_MS = 1500;

const HAND = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g stroke="#4a3b34" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="M9 14c-3-8 8-13 13-5l22 33 8-6c4-4 10-3 13 1 4-3 10-2 12 3 5-2 10 1 11 6l4 22c1 9-3 16-10 20l-22 9c-10 3-19-1-25-8L19 68c-6-7 2-15 9-11l8 5z" fill="#fbd3ab"/><path d="M57 38l6 10M70 42l5 9" fill="none"/><path d="M52 88l32-14 8 14-34 12z" fill="#d9c7ff"/></g></svg>');

function reduced() {
  return typeof document !== 'undefined' && (document.documentElement.classList.contains('reduced-motion') ||
    !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}
const ease = u => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);

function lengthOf(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); return L; }
function along(pts, u) {
  let want = lengthOf(pts) * Math.max(0, Math.min(1, u));
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b.x - a.x, b.y - a.y);
    if (want <= d || i === pts.length - 1) { const k = d ? Math.min(1, want / d) : 0; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: b.x - a.x, dy: b.y - a.y, i }; }
    want -= d;
  }
  return { ...pts[0], dx: 1, dy: 0, i: 0 };
}

export function attach(host, { toPage = p => p, hand = 'right', under = null } = {}) {
  const canvas = under || document.createElement('canvas');
  if (!under) { canvas.className = 'nx-strip__guide'; host.prepend(canvas); }
  const ctx = canvas.getContext('2d');
  const pointer = new Image(); pointer.src = HAND; pointer.alt = ''; pointer.draggable = false;
  pointer.className = 'nx-strip__hand'; pointer.hidden = true; host.append(pointer);
  let w = 0, h = 0, guide = null, dirty = true, last = -1;
  let clue = null, track = null, demo = null, shine = [], penDown = false, bead = 0;
  const page = pts => pts.map(p => toPage(Array.isArray(p) ? { x: p[0], y: p[1] } : p));
  const unit = part => { const a = toPage({ x: 0, y: 0, l: part.letter }), b = toPage({ x: 100, y: 0, l: part.letter }); return (b.x - a.x) / 100; };

  function size() {
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1), nw = host.clientWidth, nh = host.clientHeight;
    if (!nw || !nh) return;
    w = nw; h = nh;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dirty = true;
  }
  const line = pts => { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke(); };
  const slice = (pts, u0, u1) => { const a = along(pts, u0), b = along(pts, u1); return [a, ...pts.slice(a.i, b.i), b]; };

  function dots(pts, gap, r) {
    const n = Math.max(1, Math.round(lengthOf(pts) / gap));
    for (let i = 0; i <= n; i++) { const p = along(pts, i / n); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); }
  }
  /** A hollow ring round the place to begin, so the beginning itself stays in view. */
  function ring(p, r, color, t) {
    const swell = reduced() ? 1 : 1 + 0.12 * Math.sin(t / 260);
    ctx.lineWidth = Math.max(3, r * 0.34); ctx.strokeStyle = '#fffdf8';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * swell, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = Math.max(2.4, r * 0.24); ctx.strokeStyle = color; ctx.stroke();
  }
  function chevron(p, s, color) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.dy, p.dx));
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(2.4, s * 0.42);
    ctx.beginPath(); ctx.moveTo(-s * 0.5, -s * 0.62); ctx.lineTo(s * 0.35, 0); ctx.lineTo(-s * 0.5, s * 0.62); ctx.stroke();
    ctx.restore();
  }

  function paint(t) {
    ctx.clearRect(0, 0, w, h);
    pointer.hidden = true;
    if (!guide) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const done = new Set(guide.done), calm = reduced();
    for (const part of guide.parts) {
      const pts = page(part.pts), k = unit(part), now = part.id === guide.current, here = part.letter === guide.active;
      if (done.has(part.id)) continue;
      ctx.globalAlpha = here ? 1 : 0.62;
      const road = Math.max(15, 9.5 * k);
      if (part.stage === 0) {
        ctx.strokeStyle = now ? ROAD_NOW : ROAD; ctx.lineWidth = road; line(pts);
        if (now) { ctx.setLineDash([Math.max(5, 4 * k), Math.max(8, 7 * k)]); ctx.strokeStyle = LANE; ctx.lineWidth = Math.max(2, 1.3 * k); line(pts); ctx.setLineDash([]); }
      } else if (part.stage === 1) { ctx.strokeStyle = now ? ROAD_NOW : THIN; ctx.lineWidth = Math.max(4, 2.6 * k); line(pts); }
      else if (part.stage === 2) { ctx.fillStyle = now ? POINT : THIN; dots(pts, Math.max(11, 8 * k), Math.max(2.6, 1.6 * k)); }
      else if (part.stage === 3) { ctx.fillStyle = now ? POINT : THIN; for (const u of lengthOf(pts) > 100 * k ? [0, 0.33, 0.67, 1] : [0, 1]) { const p = along(pts, u); ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(4.5, 3 * k), 0, Math.PI * 2); ctx.fill(); } }
      ctx.globalAlpha = 1;
    }
    // Her line is on the road: it fills up behind her.
    if (track && track.on && track.u > 0.02 && penDown) {
      const part = guide.parts.find(p => p.id === track.part);
      if (part && part.stage < 3) { ctx.strokeStyle = FILL; ctx.lineWidth = Math.max(18, 11 * unit(part)); ctx.globalAlpha = 0.85; line(slice(page(part.pts), 0, track.u)); ctx.globalAlpha = 1; }
    }
    // The one piece to look at.
    if (clue && !done.has(clue.part)) {
      const part = guide.parts.find(p => p.id === clue.part), pts = page(clue.gap?.length > 1 ? clue.gap : part?.pts || []);
      if (part && pts.length > 1) {
        const k = unit(part), beat = calm ? 0.6 : 0.5 + 0.5 * Math.sin((t - clue.t0) / 230);
        ctx.strokeStyle = CLUE; ctx.globalAlpha = 0.34 + 0.3 * beat; ctx.lineWidth = Math.max(16, (10 + 2.5 * beat) * k); line(pts);
        ctx.globalAlpha = 1;
        if (!demo) { ring(pts[0], Math.max(9, 6.2 * k), CLUE_DEEP, t); if (lengthOf(pts) > 34 * k) chevron(along(pts, 0.55), Math.max(8, 5.5 * k), CLUE_DEEP); }
      }
    } else if (guide.current && !penDown && !demo) {
      const part = guide.parts.find(p => p.id === guide.current);
      if (part && part.stage < 4) {
        const pts = page(part.pts), k = unit(part);
        ring(pts[0], Math.max(8, 5.6 * k), P.lilacDeep, t);
        // A light runs down the road now and then: start here, go this way.
        const u = ((t - bead) % BEAD_EVERY) / BEAD_MS;
        if (!calm && part.stage < 2 && u < 1) { const p = along(pts, ease(u)); ctx.globalAlpha = Math.sin(u * Math.PI); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(5, 3.2 * k), 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = P.lilacDeep; ctx.stroke(); ctx.globalAlpha = 1; }
        else if (calm) chevron(along(pts, 0.4), Math.max(7, 5 * k), P.lilacDeep);
      }
    }
    for (const s of shine) {
      const u = (t - s.t0) / 820;
      ctx.globalAlpha = Math.max(0, 1 - u);
      for (let i = 0; i < s.n; i++) {
        const a = i / s.n * Math.PI * 2 + s.t0, r = s.r * (0.55 + 0.75 * ease(Math.min(1, u))), x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r * s.flat, q = 7 * (1 - u) + 3;
        ctx.fillStyle = i % 2 ? '#ffd45c' : s.color;
        ctx.beginPath(); for (let j = 0; j < 10; j++) { const b = j * Math.PI / 5 - Math.PI / 2, m = j % 2 ? q * 0.45 : q; ctx.lineTo(x + Math.cos(b) * m, y + Math.sin(b) * m); } ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (demo) {
      const pts = page(demo.pts), k = demo.k(), u = calm ? 1 : Math.min(1, Math.max(0, (t - demo.t0 - 260) / demo.ms)), e = ease(u);
      ctx.strokeStyle = CLUE_DEEP; ctx.lineWidth = Math.max(6, 4.2 * k); ctx.globalAlpha = 0.9;
      if (e > 0.01) line(slice(pts, 0, e));
      ctx.globalAlpha = 1;
      if (demo.hand && !calm) {
        // The fingertip is on the line, the hand is away from it, on the side of her own.
        const p = along(pts, e), s = Math.max(46, Math.min(96, 34 * k)), flip = hand === 'left' ? -1 : 1;
        pointer.hidden = false;
        pointer.style.width = s + 'px';
        pointer.style.transform = `translate(${p.x}px, ${p.y}px) scaleX(${flip}) translate(${-s * 0.12}px, ${-s * 0.08}px)`;
      } else if (!calm) { const p = along(pts, e); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(6, 4 * k), 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = CLUE_DEEP; ctx.stroke(); }
    }
  }

  const look = {
    get busy() { return !!demo; },
    event(name, d = {}) {
      const kind = String(name).replace('coach:', '');
      dirty = true;
      if (kind === 'guide') { guide = d; if (clue && d.done.includes(clue.part)) clue = null; }
      else if (kind === 'track') { track = d; }
      else if (kind === 'miss') { if (d.part && d.counted !== false || d.left) clue = { part: d.part, gap: d.gap, t0: performance.now() }; }
      else if (kind === 'help') {
        clue = { part: d.part, gap: d.gap, t0: performance.now() };
        if (d.level >= 2) {
          const part = guide?.parts.find(p => p.id === d.part), pts = d.gap?.length > 1 ? d.gap : part?.pts;
          if (part && pts) demo = { pts, k: () => unit(part), hand: d.level >= 3, t0: performance.now(), ms: SHOW_MS * Math.max(0.7, Math.min(1.5, lengthOf(page(pts)) / 230)) };
        }
      } else if (kind === 'step' || kind === 'fix') { clue = null; demo = null; }
      else if (kind === 'done' && d.scope !== 'word') {
        const part = guide?.parts.find(p => p.letter === d.letter); clue = null; demo = null;
        if (part) { const k = unit(part), c = toPage({ x: 50, y: 50, l: d.letter }); shine.push({ x: c.x, y: c.y, r: 52 * k, flat: 1, n: 9, color: d.independent ? '#ffb545' : '#7fd8a8', t0: performance.now() }); }
      } else if (kind === 'clear') { clue = null; demo = null; track = null; }
    },
    pen(down) { penDown = down; track = null; if (down) { demo = null; } else bead = performance.now(); dirty = true; },
    relayout() { size(); },
    /** Paints only when something on it moves: 30 frames a second at most. */
    frame(t) {
      if (demo && t > demo.t0 + 260 + demo.ms + 650) { demo = null; dirty = true; }
      if (shine.length) shine = shine.filter(s => t - s.t0 < 820);
      const moving = demo || shine.length || clue || (!penDown && guide?.current);
      if (!dirty && !(moving && t - last > 32)) return;
      dirty = false; last = t; paint(t);
    },
    destroy() { guide = null; pointer.remove(); if (!under) canvas.remove(); else ctx.clearRect(0, 0, w, h); },
  };
  size();
  return look;
}

export default { attach };
