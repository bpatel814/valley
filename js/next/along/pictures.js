// pictures.js - what somebody needs, as a picture she can draw. Pure data.
//
// Every part is a thing with a job, and the job starts the moment the part is drawn (see
// acts.js): the roof keeps the rain off, the tail swishes, the wheels turn. The painted
// version never replaces hers. `layer` parts move by themselves; `at` is what they turn on.
import { drawingById } from '../../data/drawings.js';

const ring = (x, y, r, ry = r) => `M${x} ${y - ry} C${x - r * 1.33} ${y - ry} ${x - r * 1.33} ${y + ry} ${x} ${y + ry} C${x + r * 1.33} ${y + ry} ${x + r * 1.33} ${y - ry} ${x} ${y - ry} Z`;
const part = (name, d, more = {}) => ({ name, d, ...more });
/** A picture from the old shelf, drawn here by the coach, with its own parts. */
const old = (id, act, more = {}) => { const d = drawingById(id); return { id, act, label: d.label, art: d.art, ...more, parts: d.glyph.strokes.map((s, i) => part(more.names?.[i] || 'part' + i, s, more.moving?.[i])) }; };

const finished = p => Object.freeze({ ...p, glyph: Object.freeze({ name: 'along-' + p.id, strokes: Object.freeze(p.parts.map(q => q.d)) }) });
const list = [
  { id: 'house', act: 'house', label: 'house', who: 'bear', pen: 0, parts: [
    part('roof', 'M12 46 L50 12 L88 46 Z'),
    part('walls', 'M21 46 L21 90 L79 90 L79 46'),
    part('door', 'M29 90 L29 62 L46 62 L46 90', { layer: 'door', at: [29, 76], fill: true }),
    part('window', 'M55 58 L71 58 L71 74 L55 74 Z', { layer: 'window', at: [63, 66] })] },
  { id: 'fish', act: 'fish', label: 'fish', who: 'cat', pen: 1, faces: -1, parts: [
    part('body', 'M14 50 C26 20 62 20 74 50 C62 80 26 80 14 50 Z'),
    part('tail', 'M74 50 L95 30 L95 70 Z', { layer: 'tail', at: [75, 50] }),
    part('eye', ring(34, 42, 5.5), { layer: 'eye', at: [34, 42] }),
    part('fin', 'M50 44 C61 50 61 62 50 68', { layer: 'fin', at: [50, 56] })] },
  { id: 'balloon', act: 'balloon', label: 'balloon', who: 'bear', pen: 4, parts: [
    part('balloon', 'M50 6 C28 6 21 24 24 40 C27 56 40 65 50 70 C60 65 73 56 76 40 C79 24 72 6 50 6 Z'),
    part('string', 'M50 70 C40 77 60 87 50 97', { layer: 'string', at: [50, 70] }),
    part('eye', 'M41 30 L41 41', { layer: 'eyes', at: [50, 36] }),
    part('other eye', 'M59 30 L59 41', { layer: 'eyes', at: [50, 36] }),
    part('smile', 'M38 48 C43 58 57 58 62 48')] },
  { id: 'car', act: 'car', label: 'car', who: 'mama', pen: 2, parts: [
    part('body', 'M8 42 L92 42 L92 68 L8 68 Z'),
    part('top', 'M25 42 L34 18 L66 18 L77 42'),
    part('wheel', ring(28, 72, 11), { layer: 'back', at: [28, 72], wheel: true }),
    part('other wheel', ring(72, 72, 11), { layer: 'front', at: [72, 72], wheel: true })] },
  { id: 'sun', act: 'sun', label: 'sun', who: 'bear', pen: 3, parts: [
    part('sun', ring(50, 50, 22)),
    ...[[50, 22, 50, 5], [70, 30, 82, 18], [78, 50, 95, 50], [70, 70, 82, 82], [50, 78, 50, 95], [30, 70, 18, 82], [22, 50, 5, 50], [30, 30, 18, 18]]
      .map(([a, b, c, d], i) => part('ray ' + (i + 1), `M${a} ${b} L${c} ${d}`, { layer: 'rays', at: [50, 50] }))] },
  { id: 'spider', act: 'spider', label: 'spider', who: 'cat', pen: 5, parts: [
    part('body', ring(50, 48, 17)),
    part('eye', 'M44 40 L44 49', { layer: 'eyes', at: [50, 45] }),
    part('other eye', 'M56 40 L56 49', { layer: 'eyes', at: [50, 45] }),
    ...['M36 37 C26 25 16 23 7 30', 'M33 45 C22 39 13 41 5 50', 'M34 55 C23 55 14 61 8 72', 'M39 62 C30 67 22 77 18 90', 'M64 37 C74 25 84 23 93 30', 'M67 45 C78 39 87 41 95 50', 'M66 55 C77 55 86 61 92 72', 'M61 62 C70 67 78 77 82 90']
      .map((d, i) => part('leg ' + (i + 1), d, { layer: (i + (i > 3 ? 1 : 0)) % 2 ? 'legsB' : 'legsA', at: [50, 48] }))] },
  old('pinecone', 'cone', { who: 'rayna', pen: 3, names: ['cone', 'scale', 'scale', 'stem'] }),
  old('cookie', 'eat', { who: 'daddy', pen: 3, names: ['cookie', 'chip', 'chip', 'chip'] }),
  old('icecream', 'eat', { who: 'dada', pen: 4, names: ['scoop', 'cone', 'line', 'line'] }),
  old('partycake', 'eat', { who: 'veer', pen: 4, names: ['cake', 'frosting', 'candle', 'flame'] }),
  old('mamaportrait', 'meet', { who: 'mama', pen: 0, names: ['face', 'hair', 'eye', 'eye', 'smile'], moving: [null, null, { layer: 'eyes', at: [50, 47] }, { layer: 'eyes', at: [50, 47] }] }),
  old('bearfriend', 'meet', { who: 'bear', pen: 3, names: ['head', 'eye', 'eye', 'nose', 'smile', 'smile'], moving: [null, { layer: 'eyes', at: [50, 43] }, { layer: 'eyes', at: [50, 43] }] }),
  old('chellarfriend', 'meet', { who: 'cat', pen: 5, names: ['head', 'tail', 'eye', 'eye', 'smile', 'whisker', 'whisker', 'whisker', 'whisker'], moving: [null, { layer: 'tail', at: [68, 74] }, { layer: 'eyes', at: [50, 48] }, { layer: 'eyes', at: [50, 48] }] }),
];

/** Six crayons, dark enough to read on paper, the same on every page. */
export const CRAYONS = Object.freeze(['#b8323f', '#1f6fb2', '#1f7a44', '#c8650f', '#8a3aa0', '#4a3b34']);
/** Nothing is asked for here: whatever she draws is the thing, and she says how it goes. */
export const OWN = Object.freeze({ id: 'own', act: 'own', label: 'my own', who: 'bear', pen: 4, parts: [], glyph: Object.freeze({ name: 'own', strokes: Object.freeze([]) }) });

export const PICTURES = Object.freeze(list.map(p => finished(p)));
const shelf = new Map();
/** One of these, a blank sheet, or anything on the old Valley's shelf: her Flower still opens. */
export function pictureById(id) {
  if (id === 'own') return OWN;
  const mine = PICTURES.find(p => p.id === id); if (mine) return mine;
  if (!shelf.has(id)) shelf.set(id, typeof id === 'string' && drawingById(id)?.id === id ? finished(old(id, 'meet', { who: 'bear', pen: 1 })) : null);
  return shelf.get(id);
}

/** Small parts are real parts here: an eye is not a slip of the hand. */
export const DRAWING_TUNING = Object.freeze({ tap: 4, tick: 8 });
export default PICTURES;
