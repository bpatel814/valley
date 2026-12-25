// word-places.js - where she has put words she wrote. A boat has one of them for its name and
// Daddy has one on his back; they stay there, in her own ink, until she puts another.
// (A word on Dada or Ba lives in Ba's own save, js/next/ba/save.js, because it does things there.)
import db from '../state/db.js';
import { drawMarks } from './ink-paint.js';

export const WORD_PLACES = 'next:word-places:v1';
export const SPOTS = Object.freeze(['boat', 'back']);
const COLOR = /^#[0-9a-f]{6}$/i, WORD = /^[A-Z]{1,12}$/, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = v => Number.isFinite(v), r = v => Math.round(v * 10) / 10;

/** Marks as WordStrip.getSheet() gives them, with nothing in them but lines. */
export function cleanSign(raw) {
  const word = String(raw?.word || ''), m = raw?.marks; if (!WORD.test(word) || !(m?.w > 0) || !(m?.h > 0) || !Array.isArray(m.strokes)) return null;
  const strokes = m.strokes.map(s => ({ letter: Math.max(0, s?.letter | 0), color: COLOR.test(s?.color) ? s.color : '#4a3b34', width: num(s?.width) ? Math.max(1, Math.min(20, s.width)) : 5.4,
    points: (Array.isArray(s?.points) ? s.points : []).filter(p => Array.isArray(p) && num(p[0]) && num(p[1])).map(p => [r(p[0]), r(p[1]), num(p[2]) ? r(p[2]) : .5]) })).filter(s => s.points.length);
  return strokes.length ? { word, marks: { v: 1, word, w: r(m.w), h: r(m.h), line: num(m.line) ? r(m.line) : r(m.h), strokes }, at: Number(raw.at) || 0 } : null;
}
export function cleanPlaces(raw) { const out = { v: 1 }; for (const spot of SPOTS) { const sign = cleanSign(raw?.[spot]); if (sign) out[spot] = sign; } return out; }
export async function loadPlaces(io = db) { try { return cleanPlaces(await io.get('kv', WORD_PLACES)); } catch { return cleanPlaces(null); } }
let tail = Promise.resolve();
/** Her word goes there and the one that was there comes off. Resolves with everything as it is now. */
export function putWord(spot, sign, io = db) {
  const work = async () => { const all = await loadPlaces(io), clean = cleanSign({ at: Date.now(), ...sign }); if (!clean || !SPOTS.includes(spot)) return all; all[spot] = clean; await io.put('kv', WORD_PLACES, all); return all; };
  const next = tail.then(work, work); tail = next.catch(e => { console.info('[word places] save skipped', e?.name); }); return next;
}

/** Her word on a card, painted once. */
export function signOf(marks) {
  const c = document.createElement('canvas'), H = 150, a = clamp((marks.w || 1) / (marks.h || 1), .7, 6), W = Math.round(H * .74 * a + 56); c.width = W * 2; c.height = H * 2; const g = c.getContext('2d');
  if (g) { g.scale(2, 2); g.lineJoin = 'round'; g.fillStyle = '#fff7df'; g.strokeStyle = '#6b4a33'; g.lineWidth = 7; g.beginPath(); if (g.roundRect) g.roundRect(5, 5, W - 10, H - 10, 20); else g.rect(5, 5, W - 10, H - 10); g.fill(); g.stroke(); drawMarks(g, marks, { x: 28, y: H * .13, w: W - 56, h: H * .74 }, { width: 1.35 }); }
  return c;
}
