// A room she cannot go to: a grown-up has switched it off. Nobody asks her for what is made
// there and no party waits for it for ever. One of the family brings one along instead, and
// it is plainly theirs: ready-made letters, the first sun in the book, a bag with nothing on
// it. If the room opens again and she makes her own, hers takes its place.
import { GLYPHS } from '../../data/letters.js';
import { targetStrokes } from '../../engine/scorer.js';
import { pictureById } from '../along/pictures.js';

const points = glyph => targetStrokes(glyph).map(s => s.filter((_, i) => i % 2 === 0 || i === s.length - 1).map(p => [p.x ?? p[0], p.y ?? p[1]]));
const MADE = {
  tune: () => ({ beats: ['ba', 'dada', 'ba', 'mama', 'veer', 'veer'].map((who, i) => ({ who, at: i * 360 })) }),
  cone: () => ({ base: 'cone', scoops: ['strawberry', 'vanilla'], topping: 'cherry' }),
  bag: () => ({ who: 'ba', good: 'mango', marks: [] }),
  word: need => ({ word: need.word, letters: [...need.word].map(l => points(GLYPHS[l])) }),
  picture: need => { const id = need.id || need.pick?.[0] || 'sun'; return { id, lines: points(pictureById(id).glyph).map(p => ({ c: '#c8650f', p })) }; },
  kite: () => ({ lines: [{ c: '#d7413b', p: [[50, 6], [90, 46], [50, 92], [10, 46], [50, 6]] }, { c: '#1f6fb2', p: [[50, 6], [50, 92]] }, { c: '#1f6fb2', p: [[10, 46], [50, 30], [90, 46]] }] }),
};
/** What the family brings for one empty place, ready to be carried in. */
export const standIn = (need, at = Date.now()) => ({ ...MADE[need.kind](need), at, seen: false, home: true, theirs: true });
export default standIn;
