// Read after the pen lifts. The caller owns the pause, cancel on a new down.
// No DOM, timers, store or learned family examples. Inputs use logical screen pixels.
import { bounds, pathLength, resampleCount } from '../engine/geom.js';
import { identify } from './reader-shape.js';

function ink(strokes) {
  if (!Array.isArray(strokes) || strokes.length > 20) return [];
  const parts = [];
  for (const p of strokes) {
    if (!Array.isArray(p) || p.some((q) => !Number.isFinite(q?.x) || !Number.isFinite(q?.y))) return [];
    if (p.length > 1 && pathLength(p) > 1) parts.push(p);
  }
  const { w, h } = bounds(parts.flat());
  return Math.max(w, h) >= 5 ? parts : [];
}

const unsure = (source) => ({
  status: 'unsure',
  value: null,
  choices: [],
  backwards: false,
  source,
  contextual: false,
});
const choose = (source, a, b) => ({ ...unsure(source), status: 'choice', choices: [a, b] });
const clear = (source, value, backwards = false, contextual = false) => ({
  ...unsure(source),
  status: 'clear',
  value,
  backwards,
  contextual,
});

/**
 * Read the entire alphabet first. Only resolve a close pair with context when
 * one is expected AND the other cannot make a word here. A clear unrelated
 * letter still wins. Omit options for a free box with no such constraint.
 */
export function readLetter(strokes, { expected, options } = {}) {
  const result = identify(ink(strokes), false);
  if (!result) return unsure('letter');
  const { first, second } = result;
  if (!second) return clear('letter', first.char, first.backwards);
  const pair = [first, second];
  if (
    result.canResolve &&
    options?.includes(expected) &&
    pair.some((r) => r.char === expected) &&
    !pair.every((r) => options.includes(r.char))
  ) {
    return clear('letter', expected, pair.find((r) => r.char === expected).backwards, true);
  }
  return choose('letter', first.char, second.char);
}

function digit(parts) {
  const result = identify(parts, true);
  if (!result) return unsure('numeral');
  const { first, second } = result;
  return second
    ? choose('numeral', Number(first.char), Number(second.char))
    : clear('numeral', Number(first.char), first.backwards);
}

function mark(path) {
  const box = bounds(path),
    size = Math.max(box.w, box.h);
  const dx = path.at(-1).x - path[0].x,
    dy = path.at(-1).y - path[0].y;
  const span = Math.hypot(dx, dy),
    length = pathLength(path);
  const line = size >= 5 && span >= 0.86 * length && Math.abs(dy) > 0.95 * Math.abs(dx);
  const ring =
    size >= 4 && Math.min(box.w, box.h) > 0.36 * size && span < 0.38 * size && length > 2 * size && length < 4.5 * size;
  return { ...box, line, ring, size, slope: dx / dy, cx: box.x + box.w / 2, cy: box.y + box.h / 2 };
}

function tallies(marks, max) {
  const n = marks.length;
  const lines = marks.every((p) => p.line);
  if (n < 2 || !(lines || marks.every((p) => p.ring))) return null;
  const size = Math.max(...marks.map((p) => p.size));
  if (marks.some((p) => p.size < 0.48 * size)) return null;
  const side = marks.slice().sort((a, b) => a.cx - b.cx);
  for (let i = 1; i < n; i++) {
    const a = side[i - 1],
      b = side[i];
    const gap = lines ? Math.max(2, 0.055 * size) : 0.36 * (a.w + b.w);
    if (Math.abs(b.cy - a.cy) > 0.62 * size || b.cx - a.cx < gap) return null;
    if (lines) {
      if (Math.abs(b.slope - a.slope) > 0.55) return null;
      // The arms of a W meet. Separate tally marks keep their order at both ends.
      const left = (y) => a.cx + (y - a.cy) * a.slope;
      const right = (y) => b.cx + (y - b.cy) * b.slope;
      for (const y of [Math.max(a.y, b.y), Math.min(a.y + a.h, b.y + b.h)]) {
        if (right(y) - left(y) < gap / 2) return null;
      }
    }
  }
  if (n > max) return unsure('tally');
  return lines && n === 2 && max >= 11 ? choose('tally', 2, 11) : clear('tally', n);
}

// Test the drawn segments, not the infinite line or just the bounding boxes.
// Bound the work even if the pen was down a long time.
function crossingHeight(bar, slash) {
  for (let i = 1; i < bar.length; i++) {
    const a = bar[i - 1], dx = bar[i].x - a.x, dy = bar[i].y - a.y;
    for (let j = 1; j < slash.length; j++) {
      const b = slash[j - 1], sx = slash[j].x - b.x, sy = slash[j].y - b.y;
      const det = dx * sy - dy * sx;
      if (!det) continue;
      const t = ((b.x - a.x) * sy - (b.y - a.y) * sx) / det;
      const u = ((b.x - a.x) * dy - (b.y - a.y) * dx) / det;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return a.y + t * dy;
    }
  }
  return null;
}

function crossedFive(parts, marks) {
  if (parts.length !== 5) return false;
  const compact = (p) => p.length > 64 ? resampleCount(p, 64) : p;
  return parts.some((path, i) => {
    const first = path[0], last = path.at(-1);
    const span = Math.hypot(last.x - first.x, last.y - first.y);
    if (Math.abs(last.x - first.x) < 0.3 * span || span < 0.9 * pathLength(path)) return false;
    const bars = marks.filter((_, j) => i !== j);
    if (!bars.every((b) => b.line) || !tallies(bars, 4)) return false;
    const slash = compact(path);
    let inside = 0;
    for (let j = 0; j < parts.length; j++) {
      if (j === i) continue;
      const y = crossingHeight(compact(parts[j]), slash);
      if (y === null) return false;
      const depth = (y - marks[j].y) / marks[j].h;
      if (depth > 0.1 && depth < 0.9) inside++;
    }
    // A diagonal can touch two tips. A line joining all the tops or bottoms isn't five.
    return inside >= 2;
  });
}

// Only split at actual blank space between two full-height symbols.
// Sorting strokes by their left edges keeps a late crossbar with its digit.
function twoDigits(parts, max) {
  const sorted = parts.map((p) => ({ ...bounds(p), p })).sort((a, b) => a.x - b.x);
  let end = -Infinity,
    cut = 0,
    widest = 0;
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    if (i && p.x - end > widest) {
      cut = i;
      widest = p.x - end;
    }
    end = Math.max(end, p.x + p.w);
  }
  if (!cut) return null;
  const left = sorted.slice(0, cut).map((q) => q.p),
    right = sorted.slice(cut).map((q) => q.p);
  const a = bounds(left.flat()),
    b = bounds(right.flat());
  const h = Math.max(a.h, b.h);
  if (widest < 0.04 * h || Math.min(a.h, b.h) < Math.max(5, 0.52 * h) || Math.abs(a.y - b.y) > 0.5 * h) return null;
  const tens = digit(left),
    units = digit(right);
  if (tens.status !== 'clear' || units.status !== 'clear') return unsure('numeral');
  const value = tens.value * 10 + units.value;
  if (!tens.value || value > max) return unsure('numeral');
  return clear('numeral', value, tens.backwards || units.backwards);
}

/** The needed quantity is deliberately absent. max controls the available cards. */
export function readNumber(strokes, { max = 10 } = {}) {
  const parts = ink(strokes);
  if (!parts.length) return unsure('numeral');
  const marks = parts.map(mark);
  if (marks.length === 1 && marks[0].line && Math.abs(marks[0].slope) < 0.45) {
    const { w, h } = marks[0];
    if (Math.hypot(w, h) >= 0.97 * pathLength(parts[0])) return clear('numeral', 1);
  }
  if (parts.length > 1) {
    if (marks.length === 2 && marks.every((m) => m.ring)) {
      const [a, b] = marks,
        separation = Math.abs(a.cy - b.cy);
      if (
        Math.abs(a.cx - b.cx) < 0.3 * (a.w + b.w) &&
        separation > 0.28 * (a.h + b.h) &&
        separation < 0.79 * (a.h + b.h)
      )
        return clear('numeral', 8);
    }
    const tally = tallies(marks, max);
    if (tally) return tally;
    if (crossedFive(parts, marks)) return max < 5 ? unsure('tally') : clear('tally', 5);
    const both = twoDigits(parts, max);
    if (both) return both;
  }
  return digit(parts);
}

/**
 * Local archive only, called by the room once a final answer is committed.
 * Each key holds up to eight newest-first samples. Never feed this into identify.
 */
export function keepSample(record, strokes, result, { expected, traced, erased, picked } = {}) {
  if (
    result?.status !== 'clear' ||
    expected !== result.value ||
    result.contextual ||
    !['letter', 'numeral'].includes(result.source) ||
    traced ||
    erased ||
    picked
  )
    return record;
  const key = String(expected);
  if (!/^(?:[A-Z]|[0-9]|1[0-9]|20)$/.test(key)) return record;
  const parts = ink(strokes);
  if (!parts.length) return record;
  const sample = {
    backwards: !!result.backwards,
    strokes: parts.map((p) => (p.length > 64 ? resampleCount(p, 64) : p).map(({ x, y }) => ({ x, y }))),
  };
  const prior = Array.isArray(record?.[key]) ? record[key] : [];
  return { ...record, [key]: [sample, ...prior.slice(0, 7)] };
}
