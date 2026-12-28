// One physical path for the lesson, the brass plate, the wick and the light.
// The lesson goes clockwise. A child's own shape may go either way.
const tau = Math.PI * 2;
export function orbitAt(w, h, t) {
  const a = t * tau;
  // A little wider around the crowns, drawing inward at the ledge so
  // neither the bowl nor the flowers sit in the path of the first turn.
  const rise = Math.cos(a);
  const rx = Math.min(w * .221, h * .51) * (.96 - .135 * rise);
  const ry = Math.min(h * .327, w * .252);
  return { x: w * .5 - rx * Math.sin(a), y: h * .432 + ry * rise };
}

export function orbitFrames(width, height, from, { settle = true } = {}) {
  const frame = (x, y, offset) => ({ transform: 'translate(' + x + 'px,' + y + 'px)', offset });
  const out = [], lead = settle ? .115 : 0;
  if (settle) out.push(frame(0, 0, 0));
  for (let i = 0; i <= 36; i++) {
    const p = orbitAt(width, height, i / 36);
    out.push(frame(p.x - from.x, p.y - from.y, lead + (1 - lead * 2) * i / 36));
  }
  if (settle) out.push(frame(0, 0, 1));
  return out;
}

// A margin protects the wick at the very edge. There is no invisible leash
// between a child's finger and the plate in front of the shrine.
export function carryPlate(p, bounds, origin, size) {
  const keep = (v, min, max) => Math.min(max, Math.max(min, v));
  const x = keep(p.x - bounds.left, size.width * .26, bounds.width - size.width * .26);
  const y = keep(p.y - bounds.top, size.height * .37, bounds.height - size.height * .19);
  return { x: x + bounds.left - origin.x, y: y + bounds.top - origin.y };
}

// A change of grip is common halfway round. Rejoin only close, recent ends,
// never a string of taps or widely separated swipes.
export function rejoinArc(arc, p, at, scale) {
  const last = arc?.path?.at(-1);
  if (!last || at < arc.at || at - arc.at > 5200 || arc.path.length < 5 ||
    Math.hypot(last.x - p.x, last.y - p.y) > Math.max(36, scale * .155)) return [p];
  return [...arc.path, p];
}

// Some wobbly lines turn their heading several times but never go round
// anything. Require actual width, height and travel as well as a turn.
export function wideEnough(points) {
  let x = Infinity, y = Infinity, xx = -Infinity, yy = -Infinity;
  for (const p of points) {
    x = Math.min(x, p.x); xx = Math.max(xx, p.x);
    y = Math.min(y, p.y); yy = Math.max(yy, p.y);
    if (xx - x >= 23 && yy - y >= 23) return true;
  }
  return false;
}

// Keep just the shape of the first real circuit, not screen coordinates or
// timing. This is the little trail of light that reappears in her bedtime book.
export function lightTrace(points) {
  if (!points?.length || points.length < 6) return [];
  const count = Math.min(48, points.length);
  const path = Array.from({length:count}, (_, i) => points[Math.round(i * (points.length - 1) / (count - 1))]);
  const xs = path.map(p => p.x), ys = path.map(p => p.y);
  const left = Math.min(...xs), top = Math.min(...ys), width = Math.max(...xs) - left, height = Math.max(...ys) - top;
  if (!Number.isFinite(width + height) || Math.min(width, height) < 20) return [];
  const k = 1000 / Math.max(width, height);
  return path.map(p => [Math.round((p.x - left - width / 2) * k), Math.round((p.y - top - height / 2) * k)]);
}
export function cleanTrace(p) {
  if (!Array.isArray(p) || p.length < 6 || p.length > 48 ||
      !p.every(q => Array.isArray(q) && q.length === 2 && q.every(v => Number.isInteger(v) && Math.abs(v) <= 500))) return [];
  return p.map(([x,y]) => [x,y]);
}
