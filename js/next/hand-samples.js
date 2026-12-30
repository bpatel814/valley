// This shelf is local, optional history. Recognition never consults it.
import db from '../state/db.js';
import { keepSample } from './own-hand.js';
export const HAND_SAVE = 'next:own-hand:v1';
const record = x => !!x && typeof x === 'object' && !Array.isArray(x);
const point = p => record(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
const stroke = line => Array.isArray(line) && line.length >= 2 && line.length <= 64 && line.every(point);
const sample = s => record(s) && typeof s.backwards === 'boolean' && Array.isArray(s.strokes) &&
  s.strokes.length > 0 && s.strokes.length <= 20 && s.strokes.every(stroke);

// The same bounds as keepSample. Check every prior sample before appending
// or restoring, including glyphs other than the one on today's tag.
export function validHands(row) {
  return record(row) && row.v === 1 && record(row.samples) &&
    Object.entries(row.samples).every(([glyph, list]) =>
      /^(?:[A-Z]|[0-9]|1[0-9]|20)$/.test(glyph) &&
      Array.isArray(list) && list.length > 0 && list.length <= 8 && list.every(sample));
}

let tail = Promise.resolve();
export function rememberHand(strokes, result, context, io = db) {
  // Snapshot before returning control to the pen. Never keep a choice, trace,
  // correction or recognition that only worked because we supplied the word.
  const candidate = keepSample(null, strokes, result, context);
  if (!candidate || !validHands({v:1,samples:candidate})) return Promise.resolve(false);
  const [glyph] = Object.keys(candidate);
  // A tap or speck ignored by recognition mustn't silently disappear from a sample.
  if (candidate[glyph][0].strokes.length !== strokes.length) return Promise.resolve(false);
  const version = io.rowVersion?.('kv', HAND_SAVE);
  const save = async () => {
    const raw = await io.getStrict('kv', HAND_SAVE);
    if (raw !== undefined && !validHands(raw)) return false;
    const samples = { ...raw?.samples };
    const prior = samples[glyph] ?? [];
    samples[glyph] = [...candidate[glyph], ...prior.slice(0, 7)];
    return (await io.put('kv', HAND_SAVE, { ...raw, v: 1, samples }, version)) !== false;
  };
  tail = tail.then(save).catch(() => false);
  return tail;
}
export const flushHands = () => tail;
