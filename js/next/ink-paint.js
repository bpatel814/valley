// ink-paint.js - paints her strokes, live and kept, exactly the same way both times.
//
// Each point finishes one short curve (midpoint to midpoint), so a live line is only ever
// added to: no clearing, no copying, nothing between her finger and the ink. The same
// function repaints a kept stroke, prints a tag in the shop and draws an old word beside
// a new one for a grown-up.

import { strokeWidthAt } from '../engine/ink.js';
import { layoutStrip, letterInk } from './strip-layout.js';

/** Dark enough to read on paper, and one per letter so she can see whose line is whose. */
export const LETTER_INKS = ['#873860', '#146d71', '#a94f12', '#494da2', '#22713e', '#a8323f'];
export const letterColor = (index, ink = null) => {
  if (Array.isArray(ink?.colors) && ink.colors.length) return ink.colors[index % ink.colors.length];
  return ink?.color || LETTER_INKS[index % LETTER_INKS.length];
};

function grain(a, b) {
  let h = (a * 374761393 + b * 668265263) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  h = (h * 1274126177) >>> 0;
  return ((h >>> 8) / 0x7fffff) - 1;
}

const half = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/**
 * paintInk(ctx, pts, { color, width, kind, seed, from, to, tail }) paints the curves that
 * points from..to finish. `tail` also joins the last midpoint to the newest point.
 */
export function paintInk(ctx, pts, { color = LETTER_INKS[0], width = 10, kind = 'crayon', seed = 1, from = 0, to = pts?.length ?? 0, tail = true, tint = null } = {}) {
  if (!ctx || !pts?.length) return;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const wide = p => strokeWidthAt(width, Number.isFinite(p.p) ? p.p : 0.5, kind);
  if (pts.length === 1) {
    if (from > 0) return;
    ctx.fillStyle = tint?.(0) || color;
    ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, wide(pts[0]) / 2, 0, Math.PI * 2); ctx.fill();
    return;
  }
  for (let i = Math.max(1, from); i < to; i++) {
    const a = i > 1 ? half(pts[i - 2], pts[i - 1]) : pts[0], c = pts[i - 1], b = half(c, pts[i]);
    const w = (wide(c) + wide(pts[i])) / 2;
    ctx.strokeStyle = tint?.(i) || color;
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(c.x, c.y, b.x, b.y); ctx.stroke();
    if (kind === 'crayon' && w > 5) {
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, r = w * 0.42;
      ctx.globalAlpha *= 0.24;
      ctx.strokeStyle = '#fff6ea';
      for (let g = 0; g < 2; g++) {
        const off = grain(seed * 31 + i, g) * r;
        ctx.lineWidth = Math.max(0.8, r * 0.22 * (0.6 + Math.abs(grain(i, g + 7))));
        ctx.beginPath(); ctx.moveTo(a.x + nx * off, a.y + ny * off); ctx.lineTo(b.x + nx * off, b.y + ny * off); ctx.stroke();
      }
      ctx.globalAlpha /= 0.24;
    }
  }
  if (tail && to === pts.length) {
    const a = half(pts.at(-2), pts.at(-1)), b = pts.at(-1);
    ctx.strokeStyle = tint?.(to - 1) || color;
    ctx.lineWidth = wide(b);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}

/** A word's strokes, each in its own letter's 0..100 space, set side by side as `marks`:
 * { v, word, w, h, line, strokes: [{ letter, char, color, width, points: [[x, y, pressure]] }] }.
 * One unit is one glyph unit (a capital is 76 tall); cropped to her ink. */
export function marksFrom(word, strokes, { color, colors, width = 5.4 } = {}) {
  const lay = layoutStrip(word, 4000, 106, { max: 1 }), r = v => Math.round(v * 10) / 10;
  const list = strokes.filter(s => lay.frames[s.letter] && s.pts?.length).map(s => {
    const f = lay.frames[s.letter];
    return { letter: s.letter, char: word[s.letter], color: letterColor(s.letter, { color, colors }), width,
      points: s.pts.map(p => [f.x + p.x, f.y + p.y, Math.round((p.p ?? 0.5) * 100) / 100]) };
  });
  const all = list.flatMap(s => s.points), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const first = lay.frames[0], last = lay.frames.at(-1), a = letterInk(word[0]), z = letterInk(word.at(-1));
  const x0 = xs.reduce((m, v) => Math.min(m, v), first.x + a.x) - 6, x1 = xs.reduce((m, v) => Math.max(m, v), last.x + z.x + z.w) + 6;
  const y0 = ys.reduce((m, v) => Math.min(m, v), lay.line - 76) - 6, y1 = ys.reduce((m, v) => Math.max(m, v), lay.line) + 6;
  for (const s of list) s.points = s.points.map(p => [r(p[0] - x0), r(p[1] - y0), p[2]]);
  return { v: 1, word, w: r(x1 - x0), h: r(y1 - y0), line: r(lay.line - y0), strokes: list };
}

/**
 * Print a word she wrote. `marks` is WordStrip.getMarks() (or a saved copy of it).
 * box: { x, y, w, h } in the canvas's current units; the word is fitted and centred.
 * color: one colour for the whole word, or leave out for her own.
 */
export function drawMarks(ctx, marks, box, { color = null, width = 1, kind = 'marker' } = {}) {
  if (!ctx || !marks?.strokes?.length || !(marks.w > 0) || !(marks.h > 0)) return 0;
  const k = Math.min(box.w / marks.w, box.h / marks.h);
  const ox = box.x + (box.w - marks.w * k) / 2, oy = box.y + (box.h - marks.h * k) / 2;
  for (const [i, s] of marks.strokes.entries()) {
    const pts = s.points.map(p => ({ x: ox + p[0] * k, y: oy + p[1] * k, p: p[2] ?? 0.5 }));
    paintInk(ctx, pts, { color: color || s.color, width: Math.max(1.2, s.width * k * width), kind, seed: i + 1 });
  }
  return k;
}

const esc = value => String(value).replace(/[^#a-zA-Z0-9(),.% -]/g, '');
/** The same word as an SVG string, for signs and receipts built from markup. */
export function marksSVG(marks, { color = null, width = 1, className = 'her-word', label = '' } = {}) {
  if (!marks?.strokes?.length) return '';
  const paths = marks.strokes.map(s => {
    const p = s.points;
    let d = `M${p[0][0]} ${p[0][1]}`;
    for (let i = 1; i < p.length - 1; i++) d += `Q${p[i][0]} ${p[i][1]} ${((p[i][0] + p[i + 1][0]) / 2).toFixed(1)} ${((p[i][1] + p[i + 1][1]) / 2).toFixed(1)}`;
    if (p.length > 1) d += `L${p.at(-1)[0]} ${p.at(-1)[1]}`; else d += 'l.1 0';
    return `<path d="${d}" stroke="${esc(color || s.color)}" stroke-width="${(s.width * width).toFixed(1)}"/>`;
  }).join('');
  const aria = label ? `role="img" aria-label="${String(label).replace(/["<>&]/g, '')}"` : 'aria-hidden="true"';
  return `<svg class="${esc(className)}" viewBox="0 0 ${marks.w} ${marks.h}" ${aria} fill="none" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}

export default { paintInk, marksFrom, drawMarks, marksSVG, letterColor, LETTER_INKS };
