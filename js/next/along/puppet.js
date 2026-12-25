// puppet.js - her drawing, cut out along her own lines, able to move.
//
// Nothing here is painted for her. Her lines are the picture; the inside of whatever she
// closed takes a pale wash of the crayon she used, and a thin paper edge runs round it, as
// if somebody had cut it out with scissors. Parts that do a job (a tail, a door, a wheel)
// are cut out on their own, so they turn on their own.
import { speck } from '../../world/canvas-care.js';
import { targetStrokes } from '../../engine/scorer.js';
import { paintInk, paintPlain } from '../ink-paint.js';

const PAD = 14, SIDE = 100 + PAD * 2, PX = 4, GRID = 2, INK = 5.6;
const near = (p, path) => { let best = Infinity; for (const q of path) { const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (d < best) best = d; } return Math.sqrt(best); };
const inside = (p, path) => { let hit = false; for (let i = 0, j = path.length - 1; i < path.length; j = i++) { const a = path[i], b = path[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) hit = !hit; } return hit; };
/** The inside of a shape drawn in this crayon: the same colour, bright and pale. */
export function wash(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo;
  const h = !d ? 0 : hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4, s = d < 0.12 ? 0.25 : 0.66, l = 0.8, c = (1 - Math.abs(2 * l - 1)) * s;
  const at = n => { const k = ((n + h) % 6 + 6) % 6; return l - c / 2 + c * Math.max(0, Math.min(1, Math.abs(k - 3) - 1)); };
  return '#' + [at(0), at(4), at(2)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
}
export function boundsOf(lines) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of lines) for (const p of l.pts) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
  return x1 < x0 ? { x: 0, y: 0, w: 100, h: 100 } : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Which part each stretch of her ink belongs to. A line that ran on from one part into the
 * next is cut where it crosses over. Pure: [{ pts, c, f, layer, part }]. */
export function sortInk(picture, lines, has = null) {
  const targets = targetStrokes(picture.glyph), layerOf = i => picture.parts[i]?.layer || 'body';
  const own = targets.map((_t, i) => i).filter(i => !has || has.has(i)), out = [];
  for (const line of lines) {
    const pts = line.pts;
    if (!own.length) { out.push({ ...line, layer: 'body', part: null }); continue; }
    if (line.f) {
      // Something she added rides on whatever it was drawn on.
      const on = own.filter(i => picture.parts[i].layer && /Z\s*$/.test(picture.parts[i].d) && pts.filter(p => inside(p, targets[i])).length > pts.length * 0.6);
      out.push({ ...line, layer: on.length ? layerOf(on[0]) : 'body', part: null });
      continue;
    }
    const at = pts.map(p => { let best = own[0], d = Infinity; for (const i of own) { const v = near(p, targets[i]); if (v < d - 0.01) { d = v; best = i; } } return best; });
    const smooth = at.map((_v, i) => { const votes = new Map(); for (let j = Math.max(0, i - 5); j <= Math.min(at.length - 1, i + 5); j++) votes.set(at[j], (votes.get(at[j]) || 0) + 1); return [...votes].sort((a, b) => b[1] - a[1])[0][0]; });
    let from = 0;
    const cut = to => { out.push({ ...line, pts: pts.slice(Math.max(0, from - 1), to + 1), layer: layerOf(smooth[from]), part: smooth[from] }); from = to; };
    for (let i = 1; i < pts.length; i++) if (layerOf(smooth[i]) !== layerOf(smooth[from])) cut(i);
    cut(pts.length);
  }
  return out.filter(l => l.pts.length);
}

/** The inside of what she drew, on a small grid: 1 where it is closed (small gaps close by
 * themselves, as they do to the eye). Pure, so it can be tested without a canvas. */
export function insideOf(lines, gap = 7, n = SIDE * GRID) {
  const wall = new Uint8Array(n * n), R = (INK / 2 + gap / 2) * GRID;
  const put = p => {
    const cx = (p.x + PAD) * GRID, cy = (p.y + PAD) * GRID;
    for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(n - 1, cy + R); y++) for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(n - 1, cx + R); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= R * R) wall[y * n + x] = 1;
  };
  for (const { pts } of lines) {
    let last = null;
    for (const p of pts) {
      if (last) { const d = Math.hypot(p.x - last.x, p.y - last.y); if (d < 1.5 && p !== pts.at(-1)) continue; const k = Math.floor(d / 2); for (let j = 1; j < k; j++) put({ x: last.x + (p.x - last.x) * j / k, y: last.y + (p.y - last.y) * j / k }); }
      put(p); last = p;
    }
  }
  // Everything the outside air reaches; the rest is inside. Then draw back to her line.
  const out = new Uint8Array(n * n), stack = [0]; out[0] = 1;
  while (stack.length) {
    const i = stack.pop(), x = i % n;
    if (x && !out[i - 1] && !wall[i - 1]) { out[i - 1] = 1; stack.push(i - 1); }
    if (x < n - 1 && !out[i + 1] && !wall[i + 1]) { out[i + 1] = 1; stack.push(i + 1); }
    if (i >= n && !out[i - n] && !wall[i - n]) { out[i - n] = 1; stack.push(i - n); }
    if (i < n * n - n && !out[i + n] && !wall[i + n]) { out[i + n] = 1; stack.push(i + n); }
  }
  const deep = new Float32Array(n * n), far = 1e6, D = 1.41;
  for (let i = 0; i < n * n; i++) { if (out[i]) continue; const x = i % n, up = i >= n; deep[i] = Math.min(x ? deep[i - 1] + 1 : far, up ? deep[i - n] + 1 : far, x && up ? deep[i - n - 1] + D : far, up && x < n - 1 ? deep[i - n + 1] + D : far); }
  const mask = new Uint8Array(n * n); let area = 0, open = 0;
  for (let i = n * n - 1; i >= 0; i--) {
    if (out[i]) continue;
    const x = i % n, dn = i < n * n - n;
    deep[i] = Math.min(deep[i], x < n - 1 ? deep[i + 1] + 1 : far, dn ? deep[i + n] + 1 : far, x < n - 1 && dn ? deep[i + n + 1] + D : far, dn && x ? deep[i + n - 1] + D : far);
    if (deep[i] > R - 1) { mask[i] = 1; area++; if (!wall[i]) open++; }
  }
  // A bare line has no inside: the thickness of the line itself does not count.
  return { mask, n, area: area / GRID / GRID, solid: open / GRID / GRID > 6 };
}

/** The separate pieces in a small see-through picture, biggest first. `solid` is one byte a cell. */
export function piecesOf(solid, n) {
  const seen = new Uint8Array(solid.length), out = [];
  for (let start = 0; start < solid.length; start++) {
    if (!solid[start] || seen[start]) continue; const cells = [start]; seen[start] = 1; let x0 = n, x1 = 0, y0 = n, y1 = 0;
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k], x = i % n, y = (i - x) / n; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = i + dy * n + dx; if (x + dx < 0 || x + dx >= n || j < 0 || j >= solid.length || seen[j] || !solid[j]) continue; seen[j] = 1; cells.push(j); }
    }
    out.push({ cells, area: cells.length, x0, x1: x1 + 1, y0, y1: y1 + 1 });
  }
  return out.sort((a, b) => b.area - a.area);
}

const canvasOf = size => Object.assign(document.createElement('canvas'), { width: size, height: size });

export class Puppet {
  /** lines: [{ c, f, pts: [{ x, y }] }] on the picture's own 0..100 page. */
  constructor(picture, lines, { has = null, flip = false, from = null } = {}) {
    this.picture = picture; this.flip = !!flip;
    this.lines = sortInk(picture, lines, has);
    this.box = boundsOf(this.lines);
    this.layers = [];
    for (const name of ['body', ...new Set(picture.parts.map(p => p.layer).filter(Boolean))]) {
      const own = this.lines.filter(l => l.layer === name);
      if (!own.length) continue;
      // A part she did not touch is already cut out: only the new one costs anything.
      const key = own.map(l => { const a = l.pts[0], b = l.pts.at(-1); return [l.c, l.f || 0, l.pts.length, a.x, a.y, b.x, b.y].join(); }).join('|'), kept = from?.picture === picture && from.layers.find(l => l.name === name && l.key === key && !l.bitten);
      this.layers.push(kept || Object.assign(this._cut(name, own, picture.parts.find(p => p.layer === name)), { key }));
    }
  }

  _cut(name, lines, spec) {
    const canvas = canvasOf(SIDE * PX), ctx = canvas.getContext('2d'), b = boundsOf(lines);
    const layer = { name, canvas, box: b, at: spec?.at ? { x: spec.at[0], y: spec.at[1] } : { x: 50, y: 50 }, wheel: !!spec?.wheel };
    if (layer.wheel || name === 'eye') layer.at = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    if (!ctx) return layer;
    const drawn = lines.filter(l => !l.f), px = pts => pts.map(p => ({ x: (p.x + PAD) * PX, y: (p.y + PAD) * PX, p: p.p ?? 0.5 }));
    // Closed shapes have an inside. A ray or a whisker has none.
    let hole = null; const shapes = this.picture.parts.filter(p => (p.layer || 'body') === name);
    if (!shapes.length || shapes.some(p => p.fill || /Z\s*$/.test(p.d))) for (const gap of [6, 12, 20]) { hole = insideOf(drawn.length ? drawn : lines, gap); if (hole.solid) break; }
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const l of lines) paintPlain(ctx, px(l.pts), { color: '#fffdf6', width: (INK + 5.5) * PX });
    if (hole?.solid) {
      const tint = canvasOf(hole.n), g = tint.getContext('2d'), img = g.createImageData(hole.n, hole.n), main = drawn[0]?.c || lines[0].c, c = [1, 3, 5].map(i => parseInt(wash(main).slice(i, i + 2), 16));
      for (let i = 0; i < hole.mask.length; i++) if (hole.mask[i]) { img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255; }
      g.putImageData(img, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(tint, 0, 0, canvas.width, canvas.height);
      layer.solid = true;
    }
    lines.forEach((l, i) => paintInk(ctx, px(l.pts), { color: l.c, width: INK * PX, kind: 'crayon', seed: i + 1 }));
    return layer;
  }

  layer(name) { return this.layers.find(l => l.name === name) || null; }
  get base() { return this.box.y + this.box.h + INK / 2; }
  /** The spot of the drawing that stands where the actor stands, in page units. */
  spot(from = 'base') { const b = this.box, x = b.x + b.w / 2; return typeof from === 'object' ? { x: from.x ?? x, y: from.y } : { x, y: from === 'middle' ? b.y + b.h / 2 : from === 'top' ? b.y : this.base }; }

  /** How far her wheel reaches down when it has turned this far: a wobbly wheel bumps. */
  reach(name, turn) {
    const layer = this.layer(name); if (!layer) return 0;
    if (!layer.rim) {
      layer.rim = new Float32Array(48);
      for (const l of this.lines) if (l.layer === name) for (const p of l.pts) {
        const i = Math.round(Math.atan2(p.y - layer.at.y, p.x - layer.at.x) / 6.2832 * 48), r = Math.hypot(p.x - layer.at.x, p.y - layer.at.y);
        for (let k = -1; k <= 1; k++) { const j = (i + k + 96) % 48; if (r > layer.rim[j]) layer.rim[j] = r; }
      }
    }
    return layer.rim[((Math.round((Math.PI / 2 - turn) / 6.2832 * 48) % 48) + 48) % 48];
  }

  /** Draw it standing at (x, y), `size` px for a full 100-unit page. pose: { tail: radians,
   * door: { sx }, ... } moves single layers. from: which spot of the drawing is at (x, y). */
  draw(ctx, x, y, size, { rot = 0, sx = 1, sy = 1, alpha = 1, pose = {}, from = 'base', mirror = false, only = null } = {}) {
    const k = size / 100, { x: ox, y: cy } = this.spot(from); if (speck(ctx, k * sx, k * sy)) return;
    ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k * sx * (mirror !== this.flip ? -1 : 1), k * sy); ctx.translate(-ox, -cy);
    for (const layer of this.layers) {
      if (only && !only.includes(layer.name)) continue;
      const p = pose[layer.name], move = typeof p === 'number' ? { rot: p } : p;
      if (move?.hide || (move && speck(ctx, move.sx ?? 1, move.sy ?? 1))) continue;
      ctx.save();
      if (move) { const a = move.at || layer.at; ctx.translate(a.x + (move.x || 0), a.y + (move.y || 0)); ctx.rotate(move.rot || 0); if (move.skew) ctx.transform(1, move.skew, 0, 1, 0, 0); ctx.scale(move.sx ?? 1, move.sy ?? 1); ctx.translate(-a.x, -a.y); if (move.alpha != null) ctx.globalAlpha *= move.alpha; }
      ctx.drawImage(layer.canvas, -PAD, -PAD, SIDE, SIDE);
      ctx.restore();
    }
    ctx.restore();
  }

  /** Take a bite out of every layer, for good. Page units. */
  bite(x, y, r) {
    for (const layer of this.layers) {
      const g = layer.canvas.getContext('2d'); if (!g) continue; layer.bitten = true;
      g.save(); g.globalCompositeOperation = 'destination-out';
      for (const [dx, dy, s] of [[0, 0, 1], [-0.7, 0.35, 0.62], [0.7, 0.35, 0.62], [0, 0.75, 0.55]]) { g.beginPath(); g.arc((x + dx * r + PAD) * PX, (y + dy * r + PAD) * PX, r * s * PX, 0, 7); g.fill(); }
      g.restore();
    }
  }

  /** What is left of it, in pieces, biggest first. Page units, one cell to a unit. */
  pieces() {
    const c = canvasOf(SIDE), g = c.getContext('2d', { willReadFrequently: true }); if (!g) return []; for (const layer of this.layers) g.drawImage(layer.canvas, 0, 0, SIDE, SIDE);
    const { data } = g.getImageData(0, 0, SIDE, SIDE), solid = new Uint8Array(SIDE * SIDE); for (let i = 0; i < solid.length; i++) solid[i] = data[i * 4 + 3] > 40 ? 1 : 0; return piecesOf(solid, SIDE);
  }
  /** How much of it is still there round one spot. */
  leftAt(x, y, r) { const c = canvasOf(SIDE), g = c.getContext('2d', { willReadFrequently: true }); if (!g) return 0; for (const layer of this.layers) g.drawImage(layer.canvas, 0, 0, SIDE, SIDE); const a = Math.max(0, Math.round(x + PAD - r)), b = Math.max(0, Math.round(y + PAD - r)), w = Math.max(1, Math.round(r * 2)), { data } = g.getImageData(a, b, w, w); let n = 0; for (let i = 3; i < data.length; i += 4) if (data[i] > 40) n++; return n; }
  /** Between two bites a bit can be left hanging on nothing. Everything smaller than `limit` that
   * is no longer part of the biggest piece comes off. Returns where they were. */
  loose(limit = Infinity) {
    const [, ...rest] = this.pieces(), gone = rest.filter(p => p.area < limit); if (!gone.length) return [];
    const c = canvasOf(SIDE), g = c.getContext('2d'), img = g.createImageData(SIDE, SIDE), stay = new Uint8Array(SIDE * SIDE); for (const p of this.pieces()) if (!gone.some(q => q.cells[0] === p.cells[0])) for (const i of p.cells) stay[i] = 1;
    // A little past its edge, so no pale rim of it stays behind.
    for (const p of gone) for (const i of p.cells) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = i % SIDE + dx, j = i + dy * SIDE + dx; if (x >= 0 && x < SIDE && j >= 0 && j < stay.length && !stay[j]) img.data[j * 4 + 3] = 255; }
    g.putImageData(img, 0, 0); for (const layer of this.layers) { const q = layer.canvas.getContext('2d'); if (!q) continue; layer.bitten = true; q.save(); q.globalCompositeOperation = 'destination-out'; q.drawImage(c, 0, 0, layer.canvas.width, layer.canvas.height); q.restore(); }
    return gone.map(p => ({ x: (p.x0 + p.x1) / 2 - PAD, y: (p.y0 + p.y1) / 2 - PAD, area: p.area }));
  }
  /** Where what is left of it stands: its middle, and its lowest edge. */
  foot() { const [p] = this.pieces(); return p ? { x: (p.x0 + p.x1) / 2 - PAD, y: p.y1 - PAD } : null; }
  /** How far it reaches from one of its spots, whichever way its parts are turned. */
  round(from) { const o = this.spot(from); let far = 0; for (const l of this.lines) for (const p of l.pts) far = Math.max(far, Math.hypot(p.x - o.x, p.y - o.y)); return far + (INK + 5.5) / 2; }

  /** The whole cut-out as a picture for the album, see-through round the edge. */
  png(size = 640) {
    const c = canvasOf(size), g = c.getContext('2d'); if (!g) return null;
    this.draw(g, size / 2, size / 2, size * 0.94 / Math.max(this.box.w + 12, this.box.h + 12, 40) * 100, { from: 'middle' });
    try { return c.toDataURL('image/png'); } catch { return null; }
  }
}

/** From the page's own strokes (coach space) to lines for a puppet and for keeping. */
export function linesFrom(coach) {
  const l = coach.letters[0];
  const lines = coach.strokes.map(s => ({ pts: coach.inFrame(0, [s.pts])[0], c: s.c || '#4a3b34', ...(s.free ? { f: 1 } : {}) }));
  return { lines, flip: !!l.frame && l.frame.w < 0, has: l.done ? null : new Set(l.matched) };
}
export const toKept = lines => lines.map(l => ({ c: l.c, ...(l.f ? { f: 1 } : {}), p: l.pts.map(p => [p.x, p.y]) }));
export const fromKept = ink => (ink || []).map(l => ({ c: l.c, ...(l.f ? { f: 1 } : {}), pts: l.p.map(p => ({ x: p[0], y: p[1] })) }));
export default Puppet;
