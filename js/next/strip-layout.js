// strip-layout.js - where each letter of a word sits on a strip of any size. Pure.
//
// Letters are set by the width of their own ink, not in equal boxes, so BEAR is one word
// and not four pages. Each letter gets a square glyph box in pixels (its 0..100 space);
// boxes may overlap, the ink never does. Bringing one letter closer makes the others
// step back beside it: every letter stays in view, in order, on the same line.

import { GLYPHS } from '../data/letters.js';
import { targetStrokes } from '../engine/scorer.js';
import { bounds } from '../engine/geom.js';

const TOP = 12, FOOT = 88, HEAD = 15, UNDER = 15, SIDE = 15;
/** Largest letter worth drawing with a small hand: px per glyph unit (about 300 px tall). */
export const MAX_SCALE = 4;
const CLOSER = 1.8;

const inkCache = new Map();
export function letterInk(char) {
  let hit = inkCache.get(char);
  if (!hit) {
    const glyph = GLYPHS[char];
    hit = glyph ? bounds(targetStrokes(glyph).flat()) : { x: 20, y: TOP, w: 60, h: FOOT - TOP };
    if (hit.w < 30) hit = { ...hit, x: hit.x + hit.w / 2 - 15, w: 30 };
    inkCache.set(char, hit);
  }
  return hit;
}

const gapFor = n => (n >= 5 ? 21 : n === 4 ? 24 : 28);

/** { k, frames: [{x,y,w,h}], line, tall } in host pixels. `focus`: the letter that has come
 * closer. `left`, `right`, `top`: pixels kept clear at the edges. `clear`: no letter's top
 * line starts above this, so her road never runs into the string of lights. */
export function layoutStrip(word, width, height, { focus = null, left = 0, right = 0, top = 0, clear = 0, max = MAX_SCALE } = {}) {
  const chars = [...String(word || '').toUpperCase()], n = chars.length;
  const w = Math.max(40, width - left - right), h = Math.max(40, height - top);
  if (!n) return { k: 1, frames: [], line: h, tall: 0 };
  const inks = chars.map(letterInk), gap = gapFor(n);
  const units = inks.reduce((sum, ink) => sum + ink.w, 0) + gap * (n - 1) + SIDE * 2;
  const tallest = Math.min(h / (FOOT - TOP + HEAD + UNDER), Math.max(40, height - clear) / (FOOT - TOP + UNDER));
  const k = Math.min(max, w / units, tallest);
  let scales = chars.map(() => k);
  if (Number.isInteger(focus) && focus >= 0 && focus < n && n > 1) {
    const others = units - SIDE * 2 - inks[focus].w - gap;
    let near = Math.min(k * CLOSER, max * 1.25, tallest);
    const room = scale => (w - SIDE * 2 * Math.min(scale, k) - (inks[focus].w + gap) * scale) / Math.max(1, others);
    while (near > k && room(near) < k * 0.42) near -= k * 0.04;
    if (near >= k * 1.12) { const back = Math.min(k, room(near)); scales = chars.map((_c, i) => (i === focus ? near : back)); }
  }
  // Gaps belong half to each neighbour, so a big letter keeps its own elbow room.
  let total = 0;
  const lefts = [];
  for (let i = 0; i < n; i++) {
    if (i) total += gap * (scales[i - 1] + scales[i]) / 2;
    lefts.push(total);
    total += inks[i].w * scales[i];
  }
  const start = left + (w - total) / 2;
  const biggest = Math.max(...scales);
  const line = Math.max(top + (h + (FOOT - TOP) * biggest) / 2, clear + (FOOT - TOP) * biggest);     // where the letters stand
  const frames = chars.map((_c, i) => {
    const size = 100 * scales[i];
    return { x: start + lefts[i] - inks[i].x * scales[i], y: line - FOOT * scales[i], w: size, h: size };
  });
  return { k, frames, line, tall: (FOOT - TOP) * k, zoomed: scales.some(s => s !== k) };
}

/** The least that has to change so that everything in `holds` is on the paper: moved if that
 * is enough, else made smaller too. `side` and `top` are the pixels a box keeps from the edge. */
function heldOn(f, width, height, holds) {
  if (!holds.length) return f;
  let k = f.w / 100;
  for (const a of holds) for (const b of holds) {
    const wide = b.x + b.w - a.x, tall = b.y + b.h - a.y;
    if (wide > 0) k = Math.min(k, (width - a.side - b.side) / wide);
    if (tall > 0) k = Math.min(k, (height - a.top - b.side) / tall);
  }
  const place = (at, low, high) => Math.min(high, Math.max(low, at)), shrunk = f.w - 100 * k;
  return { w: 100 * k, h: 100 * k,
    x: place(f.x + shrunk / 2, Math.max(...holds.map(b => b.side - b.x * k)), Math.min(...holds.map(b => width - b.side - (b.x + b.w) * k))),
    y: place(f.y + shrunk / 2, Math.max(...holds.map(b => b.top - b.y * k)), Math.min(...holds.map(b => height - b.side - (b.y + b.h) * k))) };
}

/** One big picture on its page: its own ink (`ink`, a box on a 0..100 square) fitted under
 * the lights, as large as the page allows. `guide` is where the guide really stands (it may
 * have come to her) and `hers` is all she has drawn: whatever shape the page has now, both
 * are on it. `near` is a place ({ x, y, w, h }) to bring closer, never so close that it does
 * not fit; the page follows as far as its own edges. */
export function layoutSheet(width, height, { clear = 0, near = null, closer = 1.55, ink = { x: 0, y: 0, w: 100, h: 100 }, pad = 7, foot = 0, guide = null, hers = null } = {}) {
  const roomW = Math.max(60, width - 12), roomH = Math.max(60, height - clear - foot - 12);
  const k = Math.min(roomW / (ink.w + pad * 2), roomH / (ink.h + pad * 2), Math.min(roomW, roomH) / 100 * 1.4), size = 100 * k;
  const middle = { x: width / 2 - (ink.x + ink.w / 2) * k, y: clear + (height - clear - foot) / 2 - (ink.y + ink.h / 2) * k, w: size, h: size };
  const home = heldOn(middle, width, height - foot, [guide && { ...guide, side: 12, top: clear + 8 }, hers && { ...hers, side: 0, top: 0 }].filter(Boolean));
  if (!near) return { k: home.w / 100, frames: [home], line: home.y + home.h, tall: home.h, zoomed: false };
  const place = { w: 0, h: 0, ...near }, unit = home.w / 100, much = Math.max(1, Math.min(closer, (width - 32) / Math.max(1, place.w * unit), (height - foot - clear - 24) / Math.max(1, place.h * unit)));
  // As far as the edge of everything there is on the page, and no further.
  const all = [{ x: 0, y: 0, w: 100, h: 100 }, guide, hers].filter(Boolean), big = home.w * much, u = big / 100, keep = (low, high, v) => Math.min(Math.max(low, high), Math.max(Math.min(low, high), v));
  const x = keep(8 - Math.min(...all.map(b => b.x)) * u, width - 8 - Math.max(...all.map(b => b.x + b.w)) * u, width / 2 - (place.x + place.w / 2) * u);
  const y = keep(clear + 4 - Math.min(...all.map(b => b.y)) * u, height - foot - 8 - Math.max(...all.map(b => b.y + b.h)) * u, clear + (height - clear - foot) / 2 - (place.y + place.h / 2) * u);
  return { k: unit, frames: [{ x, y, w: big, h: big }], line: y + big, tall: home.h, zoomed: true };
}

export const mixFrames = (a, b, u) => b.map((to, i) => {
  const from = a[i] || to;
  return { x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u, w: from.w + (to.w - from.w) * u, h: from.h + (to.h - from.h) * u };
});

export default { layoutStrip, layoutSheet, mixFrames, letterInk, MAX_SCALE };
