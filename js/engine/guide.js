// guide.js - the ghost letter under the ink, and the "show me" hand.
//
// The guide is the whole teaching mechanism: at level 0 it is a thick pastel road she
// drives along, and it thins, dots, and finally disappears as she gets it. Nothing here
// judges or corrects; the only moving parts are an invitation (the pulsing lemon start
// dot) and a clear arrow that shows which way to go.
//
// Everything is drawn in CSS pixels into a box `{x,y,w,h}`; the glyph itself lives in a
// 100 x 100 space and is mapped through that box.

import { targetStrokes } from "./scorer.js";
import { parsePath } from "./geom.js";
import { P } from "../world/palette.js";
import { art } from "../world/art.js";
import { beaconSpot, markSizes } from "../next/stroke-look.js";

// One look for every page she writes or draws on (Dec 24, with js/next/stroke-look.js):
// lilac = still to do, mint = done, amber dashes = this piece, please. The full road
// is a rail with a pale middle, so her ink lies on near-paper whatever its colour.
// Where to begin is a hollow gate around the start, open toward the way to go, with
// a little star standing up and away from her writing hand: nothing sits on the line.
export const GUIDE_COLORS = {
  base: "#e6ddf3",     // a part she is not on yet: the palest rail
  current: "#cbb6fb",  // the part she is on now
  done: "#a5e6c6",     // parts already matched
  core: "#fbf8ff",     // the pale middle of a rail
  coreCurrent: "#f6f0ff",
  coreDone: "#f3fcf7",
  dot: P.lemon,        // the start cue on a picture
  dotRing: P.lemonDeep,
  gate: "#ffe873",     // the start gate and its star
  arrow: P.lilacDeep,
  // What is still to draw after she lifts. It was a wide pink band (which read as
  // "wrong" over a letter she was doing right); now amber dashes along just that part.
  missing: "#ee9440",
  missingCore: "#fff1df",
  point: "#c9b8ee",    // a key point of a part she is not on yet
};

const LEVEL_WIDTH = { 0: 0.07, 1: 0.025, 2: 0.03 };
const DOT_R = 0.075;         // large enough to find before a preschool hand covers it
const DOT_PERIOD = 900;      // ms, 1.0 -> 1.18 -> 1.0

// Pixel-space polylines per (glyph, box). Rebuilt only when the letter or the box changes,
// so the per-frame cost of the guide is a blit plus the dot.
const pxCache = new Map();
const PX_CACHE_MAX = 8;

/** The glyph's strokes as pixel polylines inside `box`. */
export function pixelStrokes(glyph, box) {
  const key = glyph.strokes.join("|") + "@" + box.x + "," + box.y + "," + box.w + "," + box.h;
  let hit = pxCache.get(key);
  if (!hit) {
    const sx = box.w / 100, sy = box.h / 100;
    hit = targetStrokes(glyph).map((s) => s.map((p) => ({ x: box.x + p.x * sx, y: box.y + p.y * sy })));
    if (pxCache.size >= PX_CACHE_MAX) pxCache.delete(pxCache.keys().next().value);
    pxCache.set(key, hit);
  }
  return hit;
}

// The points guide (name writing's step between the dots and blank paper): no line,
// only where each part starts, turns and ends. A curve that bows well away from its
// chord also shows its middle, so a bowl keeps its size.
const POINT_BULGE = 6, POINT_MERGE = 6;
const keyPointCache = new Map();

/** Each part's start, turn and end points in glyph space, shared corners once:
 * [{ x, y, strokes: [index...], start: bool }]. Pure; cached per glyph. */
export function keyPoints(glyph) {
  const key = (glyph?.strokes || []).join("|");
  let hit = keyPointCache.get(key);
  if (hit) return hit;
  hit = [];
  const add = (p, stroke, start = false) => {
    const near = hit.find(q => Math.hypot(q.x - p.x, q.y - p.y) < POINT_MERGE);
    if (near) { if (!near.strokes.includes(stroke)) near.strokes.push(stroke); near.start ||= start; return; }
    hit.push({ x: p.x, y: p.y, strokes: [stroke], start });
  };
  (glyph?.strokes || []).forEach((d, stroke) => {
    let cur = null, first = null;
    for (const { cmd, args } of parsePath(d)) {
      const C = cmd.toUpperCase();
      if (C === "M") { cur = { x: args[0], y: args[1] }; first = cur; add(cur, stroke, true); }
      else if (C === "L" && cur) { cur = { x: args[0], y: args[1] }; add(cur, stroke); }
      else if (C === "C" && cur) {
        const c1 = { x: args[0], y: args[1] }, c2 = { x: args[2], y: args[3] }, end = { x: args[4], y: args[5] };
        const mid = { x: (cur.x + 3 * c1.x + 3 * c2.x + end.x) / 8, y: (cur.y + 3 * c1.y + 3 * c2.y + end.y) / 8 };
        if (Math.hypot(mid.x - (cur.x + end.x) / 2, mid.y - (cur.y + end.y) / 2) > POINT_BULGE) add(mid, stroke);
        cur = end; add(cur, stroke);
      } else if (C === "Z" && first) cur = first;
    }
  });
  if (keyPointCache.size > 64) keyPointCache.delete(keyPointCache.keys().next().value);
  keyPointCache.set(key, hit);
  return hit;
}

function drawKeyPoints(ctx, glyph, box, { strokeIndex, matchedStrokes, done }) {
  const r = Math.max(4, box.w * 0.024);
  for (const p of keyPoints(glyph)) {
    const isDone = done || p.strokes.every(i => matchedStrokes ? matchedStrokes.has(i) : i < strokeIndex);
    const isCurrent = !done && p.strokes.includes(strokeIndex);
    const x = box.x + p.x * box.w / 100, y = box.y + p.y * box.h / 100;
    ctx.globalAlpha = isDone ? 0.55 : 1;
    ctx.fillStyle = isDone ? GUIDE_COLORS.done : isCurrent ? GUIDE_COLORS.current : GUIDE_COLORS.point;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // A thin ink ring so a point reads on the paper as a place to go, not a smudge.
    ctx.globalAlpha = isDone ? 0.3 : 0.55;
    ctx.lineWidth = Math.max(1.5, r * 0.22);
    ctx.strokeStyle = GUIDE_COLORS.arrow;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/**
 * drawGuide(ctx, glyph, box, opts)
 *   level       0 thick, 1 thin, 2 dotted, 3 and 4 draw nothing inside the box
 *   points      on level 2: only the start, turn and end points of each part, no line
 *   strokeIndex the suggested next part; matchedStrokes explicitly tracks any drawn parts
 *   t           a timestamp in ms, for the start-dot pulse
 *   done        the whole letter is finished: everything reads as done, no dot, no arrow
 *   nudge       0..1 extra swell on the start dot (the idle nudge)
 *
 * `drawStrokes` and `drawDot` split the static half (guide strokes plus the direction
 * arrow) from the animated half (the breathing start dot). The tracer paints the static
 * half into a buffer once and blits it, so a frame costs a blit plus one circle.
 */
export function drawGuide(ctx, glyph, box, { level = 0, picture = false, gap = null, points = false, strokeIndex = 0, matchedStrokes = null, t = 0, done = false, nudge = 0, drawStrokes = true, drawDot = true } = {}) {
  if (!ctx || !glyph || !box || !box.w) return;
  if (level >= 3) return;                 // level 3 shows the model beside the box; 4 is memory

  const strokes = pixelStrokes(glyph, box);
  const w = (LEVEL_WIDTH[level] || 0.03) * box.w;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (points && level === 2) {
    if (drawStrokes) drawKeyPoints(ctx, glyph, box, { strokeIndex, matchedStrokes, done });
    ctx.globalAlpha = 1;
    if (drawDot && !done && strokes[strokeIndex] && strokes[strokeIndex].length > 1) {
      drawGate(ctx, strokes, strokeIndex, box, { level, t, nudge });
    }
    ctx.restore();
    return;
  }

  // The full road (level 0, and every picture) is a rail: a coloured edge with a pale
  // middle. The thin and dotted guides stay single lines in the same colours.
  const rail = level === 0;
  if (drawStrokes) {
    const state = (i) => (done || (matchedStrokes ? matchedStrokes.has(i) : i < strokeIndex)) ? "done" : (!done && i === strokeIndex) ? "current" : "base";
    for (let i = 0; i < strokes.length; i++) {
      const s = state(i);
      ctx.strokeStyle = GUIDE_COLORS[s];
      ctx.fillStyle = ctx.strokeStyle;
      ctx.globalAlpha = rail ? 1 : s === "done" ? 0.5 : s === "current" ? 1 : 0.75;
      ctx.lineWidth = w;
      if (level === 2) drawDotted(ctx, strokes[i], w * 0.6, w * 1.9);
      else drawPolyline(ctx, strokes[i]);
    }
    if (rail) {
      // The part she is on last, so its pale middle is whole where parts cross.
      const order = strokes.map((_, i) => i).sort((a, b) => (state(a) === "current") - (state(b) === "current"));
      ctx.globalAlpha = 1;
      ctx.lineWidth = w * 0.7;
      for (const i of order) {
        const s = state(i);
        if (s === "current") { ctx.strokeStyle = GUIDE_COLORS.current; ctx.lineWidth = w; drawPolyline(ctx, strokes[i]); ctx.lineWidth = w * 0.7; }
        ctx.strokeStyle = s === "done" ? GUIDE_COLORS.coreDone : s === "current" ? GUIDE_COLORS.coreCurrent : GUIDE_COLORS.core;
        drawPolyline(ctx, strokes[i]);
      }
    }
  }

  ctx.globalAlpha = 1;
  if (!done && strokes[strokeIndex] && strokes[strokeIndex].length > 1) {
    const cue = strokeCue(strokes[strokeIndex], box);
    if (picture) {
      if (drawStrokes && !gap?.length) drawWay(ctx, strokes[strokeIndex], box, level, cue);
      if (drawDot) {
        const path = gap?.length ? gap.map(p => ({ x: box.x + p.x * box.w / 100, y: box.y + p.y * box.h / 100 })) : strokes[strokeIndex];
        // After a lift, show just the part still to go (the old opaque dot hid the
        // whole middle of a flower: the path stays legible).
        if (gap?.length) {
          ctx.strokeStyle = '#7341ac'; ctx.lineWidth = Math.max(3, box.w * .013);
          drawPolyline(ctx, path);
        }
        const here = strokeCue(path, box);
        if (here.compact || path.length <= 3) {
          const r = Math.max(4, Math.min(13, box.w * .032));
          drawStartDot(ctx, path[0], box, t, nudge, { picture: true, compact: true, core: Math.min(r, cue.compact ? cue.core : r) });
        } else {
          // A long part of a picture begins like a letter does: the hollow gate.
          drawGate(ctx, [path], 0, box, { level, t, nudge, cue: here, roads: strokes });
        }
      }
      ctx.restore(); return;
    }
    if (drawStrokes) drawWay(ctx, strokes[strokeIndex], box, level, cue);
    if (drawDot) drawGate(ctx, strokes, strokeIndex, box, { level, t, nudge, cue });
  }
  ctx.restore();
}

/** The road's width a start cue is sized for at this guide level. */
function cueWidth(level, box) { return (level === 0 ? LEVEL_WIDTH[0] : 0.045) * box.w; }
const writingHand = () => (typeof document !== "undefined" && document.documentElement?.classList?.contains("hand-left") ? "left" : "right");

/**
 * Where to begin: a hollow gate around the start, open toward the way to go, a tiny
 * seed on the exact spot, and a star on a dotted stalk standing up and away from her
 * writing hand. The line she needs stays clear; a part too small for a gate (the dot
 * of an i) keeps a small ring and no star.
 */
function drawGate(ctx, strokes, strokeIndex, box, { level = 0, t = 0, nudge = 0, cue = null, roads = strokes } = {}) {
  const path = strokes[strokeIndex];
  if (!path || path.length < 2) return;
  cue = cue || strokeCue(path, box);
  const start = path[0], ahead = arcPoint(path, 0.04) || { dx: 1, dy: 0 };
  const way = Math.atan2(ahead.dy, ahead.dx);
  const w = cueWidth(level, box), size = markSizes(w);
  const phase = (t % DOT_PERIOD) / DOT_PERIOD;
  const swell = (1 + 0.045 * (1 - Math.cos(phase * Math.PI * 2))) * (1 + 0.3 * nudge);
  const r = (cue.compact ? Math.max(cue.core * 2.4, 9) : size.gate * 0.39) * swell;
  const band = cue.compact ? Math.max(2.5, r * 0.22) : size.gate * 0.07;
  const open = cue.compact ? 0.6 : 0.89;      // half the opening, radians
  ctx.save();
  ctx.lineCap = "round";
  if (cue.compact) {
    // A part too small for a gate (the dot of an i, a cat's eye) is hard to find: a wide
    // soft glow says where, and the part itself stays visible through it.
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = GUIDE_COLORS.dot;
    ctx.beginPath();
    ctx.arc(start.x, start.y, DOT_R * box.w * 1.6 * swell, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // A thin cream edge keeps it clear of busy paper, then ink, then the lemon band.
  for (const [colour, width] of [["#fffaf0", band * 1.78 + 3], [P.ink, band * 1.78], [GUIDE_COLORS.gate, band]]) {
    ctx.strokeStyle = colour; ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(start.x, start.y, r, way + open, way - open + Math.PI * 2);
    ctx.stroke();
  }
  if (!cue.compact) {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = P.ink;
    ctx.beginPath();
    ctx.arc(start.x, start.y, Math.max(2.5, band * 0.62), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    const m = box.w * 0.05;
    const spot = beaconSpot({ start, dir: ahead, w, box: { x: box.x - m, y: box.y - m, w: box.w + m * 2, h: box.h + m * 2 }, roads, hand: writingHand() });
    drawStar(ctx, start, spot, size, r + band, t, nudge);
  }
  ctx.restore();
}

/** The star and its dotted stalk. It bobs a little; on a nudge it jumps. */
function drawStar(ctx, start, spot, size, rim, t, nudge) {
  if (typeof ctx.moveTo !== "function") return;
  const bob = Math.sin((t % 1500) / 1500 * Math.PI * 2);
  const x = spot.x, y = spot.y - size.star * 0.06 * bob - size.star * 0.22 * nudge;
  const outer = size.star * 0.375 * (1 + 0.22 * nudge), inner = outer * 0.48;
  // The stalk: a few dots from the star back toward the gate's rim.
  const dx = start.x - spot.x, dy = start.y - spot.y, far = Math.hypot(dx, dy) || 1;
  ctx.fillStyle = "rgba(74,59,52,.5)";
  for (let d = outer + 6; d < far - rim - 3; d += 7) {
    ctx.beginPath();
    ctx.arc(spot.x + dx / far * d, spot.y + dy / far * d, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const trace = () => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? inner : outer, a = -Math.PI / 2 + i * Math.PI / 5 - 0.12 * bob;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath?.();
  };
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#fffaf0"; ctx.lineWidth = Math.max(5, outer * 0.42); trace(); ctx.stroke();
  ctx.fillStyle = GUIDE_COLORS.gate; trace(); ctx.fill();
  ctx.strokeStyle = P.ink; ctx.lineWidth = Math.max(2, outer * 0.17); trace(); ctx.stroke();
  ctx.fillStyle = "rgba(255,253,248,.92)";
  ctx.beginPath();
  ctx.arc(x - outer * 0.25, y - outer * 0.28, outer * 0.14, 0, Math.PI * 2);
  ctx.fill();
}

/** The way to go: one small chevron inside the road just past the gate, not an arrow on top of it. */
function drawWay(ctx, pts, box, level, cue) {
  if (cue.compact || typeof ctx.moveTo !== "function") return;
  const w = cueWidth(level, box), size = markSizes(w);
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  if (total < size.gate * 0.9) return;
  const at = arcPoint(pts, Math.min(0.6, (size.gate * 0.39 + w * 0.9) / total));
  if (!at) return;
  const len = Math.hypot(at.dx, at.dy) || 1, ux = at.dx / len, uy = at.dy / len, nx = -uy, ny = ux;
  const s = level === 0 ? w * 0.3 : Math.max(7, box.w * 0.026);
  const chevron = () => {
    ctx.beginPath();
    ctx.moveTo(at.x - ux * s * 0.35 + nx * s, at.y - uy * s * 0.35 + ny * s);
    ctx.lineTo(at.x + ux * s, at.y + uy * s);
    ctx.lineTo(at.x - ux * s * 0.35 - nx * s, at.y - uy * s * 0.35 - ny * s);
  };
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.globalAlpha = 1;
  if (level !== 0) { ctx.strokeStyle = P.paper; ctx.lineWidth = s * 0.95; chevron(); ctx.stroke(); }
  ctx.strokeStyle = level === 0 ? "#a88fe6" : GUIDE_COLORS.arrow;
  ctx.lineWidth = level === 0 ? w * 0.16 : s * 0.5;
  chevron(); ctx.stroke();
  ctx.restore();
}

/**
 * The parts still to draw after she lifts, painted UNDER the guide: amber dashes along
 * just those parts. On the full road they show as a dashed edge either side of it; on
 * the thin and dotted guides, and on her own letter on blank paper, as two dashed rails
 * with a warm middle. `breathe` 0..1 swells them a little while they are new.
 */
export function drawMissing(ctx, paths, box, { level = 0, breathe = 0.5 } = {}) {
  if (!ctx || !box || !paths?.length) return;
  const road = (LEVEL_WIDTH[level] || 0.03) * box.w;
  const band = (level === 0 ? road * 1.34 : level >= 3 ? box.w * 0.062 : box.w * 0.09) * (1 + 0.08 * breathe);
  // One loud thing at a time: the first part still to draw is the one she is sent to,
  // the others wait more quietly.
  const strong = 0.62 + 0.38 * breathe;
  const lines = (width, alpha = 1) => {
    ctx.lineWidth = width;
    paths.forEach((path, n) => {
      if (!path || path.length < 2) return;
      ctx.globalAlpha = alpha * (n ? 0.42 : 1);
      ctx.beginPath();
      ctx.moveTo(path[0].x, path[0].y);
      for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
      ctx.stroke();
    });
  };
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "butt";
  const dash = Math.max(9, box.w * 0.03);
  ctx.setLineDash?.([dash, dash * 0.72]);
  ctx.strokeStyle = GUIDE_COLORS.missing;
  lines(band, strong);
  ctx.setLineDash?.([]);
  if (level !== 0) {
    ctx.lineCap = "round";
    ctx.strokeStyle = GUIDE_COLORS.missingCore;
    lines(band * 0.7, 2.4);
  }
  ctx.restore();
}

function drawPolyline(ctx, pts) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

function drawDotted(ctx, pts, r, gap) {
  let acc = gap;   // start with a dot on the first point
  let prev = pts[0];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    acc += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
    if (acc < gap && i !== pts.length - 1) continue;
    acc = 0;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A lemon dot on the first point that breathes, so the eye knows where to land. */
function drawStartDot(ctx, p, box, t, nudge = 0, cue) {
  const phase = (t % DOT_PERIOD) / DOT_PERIOD;
  const pulse = 1 + 0.14 * (1 - Math.cos(phase * Math.PI * 2));  // 1.00 .. 1.28
  const r = DOT_R * box.w * pulse * (1 + 0.35 * nudge);
  ctx.save();
  ctx.globalAlpha = cue.compact ? 0.18 : 0.34;
  ctx.fillStyle = GUIDE_COLORS.dot;
  ctx.beginPath();
  ctx.arc(p.x, p.y, cue.picture ? Math.min(r*1.6,cue.core*1.65*pulse) : r*1.6, 0, Math.PI * 2);
  ctx.fill();
  // Keep the invitation large, but let a knot, eye or short ray remain visible
  // through its halo. An opaque letter-sized disc could hide that whole stroke.
  const core = cue.compact ? cue.core : r;
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(p.x, p.y, core, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = cue.compact ? 2 : Math.max(3, box.w * 0.014);
  ctx.strokeStyle = P.ink;
  ctx.stroke();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = "rgba(255,253,248,.9)";
  ctx.beginPath();
  ctx.arc(p.x - core * 0.27, p.y - core * 0.3, core * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function strokeCue(pts, box) {
  let length = 0, left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    left = Math.min(left, p.x); right = Math.max(right, p.x);
    top = Math.min(top, p.y); bottom = Math.max(bottom, p.y);
    if (i) length += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
  }
  const span = Math.max(right - left, bottom - top);
  const compact = span < DOT_R * box.w * 2.3 || length < DOT_R * box.w * 3;
  return {
    compact,
    core: Math.max(3, Math.min(7, span * 0.16)),
    arrow: Math.max(3, Math.min(box.w * 0.078, length * 0.18, span * 0.24)),
  };
}

/** Point (and tangent) at fraction `u` of a polyline's arc length. */
export function arcPoint(pts, u) {
  if (!pts || pts.length < 2) return null;
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  if (total === 0) return { x: pts[0].x, y: pts[0].y, dx: 1, dy: 0 };
  let want = total * Math.max(0, Math.min(1, u));
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (want <= d || i === pts.length - 1) {
      const k = d ? want / d : 0;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: b.x - a.x, dy: b.y - a.y };
    }
    want -= d;
  }
  return null;
}

/**
 * animateHand(ctx, glyph, box, strokeIndex, opts) - "show me".
 * A soft round pointer travels the current stroke over ~900 ms with an ease-in-out and
 * leaves a lilac trail that lingers 600 ms. Pass `redraw(now)` to repaint whatever lives
 * under the hand each frame (the tracer passes its guide redraw); without it the guide is
 * drawn from `level` / `strokeIndex`.
 *
 * Returns a Promise that also carries `.cancel()`, so `await animateHand(...)` works and
 * a screen teardown can stop it mid-flight.
 */
export function animateHand(ctx, glyph, box, strokeIndex = 0, opts = {}) {
  const { onDone, redraw, level = 0, duration = 900, trailMs = 600 } = opts;
  const path = pixelStrokes(glyph, box)[strokeIndex] || [];
  const r = Math.max(14, box.w * 0.075);

  let cancelled = false;
  let raf = 0;
  let settle;
  const trail = [];     // {x, y, born}

  const promise = new Promise((resolve) => {
    settle = resolve;
    if (!ctx || path.length < 2) { resolve(false); return; }
    let start = 0;

    const frame = (now) => {
      raf = 0;
      if (cancelled) { resolve(false); return; }
      if (!start) start = now;
      const u = Math.min(1, (now - start) / duration);
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;   // ease-in-out
      const at = arcPoint(path, e);

      if (u < 1) trail.push({ x: at.x, y: at.y, born: now });
      while (trail.length && now - trail[0].born > trailMs) trail.shift();

      if (redraw) redraw(now);
      else {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        drawGuide(ctx, glyph, box, { level, strokeIndex, t: now });
      }

      // trail first, so the hand always sits on top of its own wake. It is the deeper
      // lilac, because the pale one is exactly the colour of the guide it runs along.
      ctx.save();
      ctx.fillStyle = P.lilacDeep;
      for (const q of trail) {
        const age = (now - q.born) / trailMs;
        ctx.globalAlpha = Math.max(0, 0.45 * (1 - age));
        ctx.beginPath();
        ctx.arc(q.x, q.y, r * 0.42 * (1 - 0.45 * age), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (u < 1) drawHand(ctx, at.x, at.y, r);

      if (u >= 1 && !trail.length) {
        if (onDone) onDone();
        resolve(true);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  });

  promise.cancel = () => {
    cancelled = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    // A cancelled RAF will never enter frame() again. Release callers awaiting
    // the demonstration so they can leave/replay without an orphaned promise.
    settle(false);
  };
  return promise;
}

/** The pointer itself: the painted hand if the asset lane has shipped one, else a warm disc. */
function drawHand(ctx, x, y, r) {
  const img = art.get ? art.get("ui/hand") : null;
  if (img) {
    ctx.drawImage(img, x - r, y - r * 1.1, r * 2, r * 2.2);
    return;
  }
  ctx.save();
  ctx.fillStyle = "rgba(74,59,52,.18)";
  ctx.beginPath();
  ctx.arc(x, y + r * 0.22, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = P.peach;
  ctx.strokeStyle = P.ink;
  ctx.lineWidth = Math.max(2, r * 0.16);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(255,253,248,.55)";
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.34, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * A centred square box for one glyph. The glyph space already reaches y=100 for
 * descenders, so the whole square must sit inside the canvas; `gutter*` reserve the strip
 * the button column lives in so the letter never hides behind her own hand.
 */
export function glyphBox(canvasW, canvasH, glyph, { pad = 0.06, gutterLeft = 0, gutterRight = 0, gutterTop = 0, gutterBottom = 0, alignX = 0.5, alignY = 0.5 } = {}) {
  const padPx = Math.min(canvasW, canvasH) * pad;
  const left = padPx + gutterLeft;
  const right = padPx + gutterRight;
  const top = padPx + gutterTop;
  const bottom = padPx + gutterBottom;
  const availW = Math.max(40, canvasW - left - right);
  const availH = Math.max(40, canvasH - top - bottom);
  const size = Math.min(availW, availH);
  return {
    x: left + (availW - size) * alignX,
    y: top + (availH - size) * alignY,
    w: size,
    h: size,
  };
}

export default { drawGuide, drawMissing, animateHand, glyphBox, pixelStrokes, arcPoint, keyPoints, GUIDE_COLORS };
