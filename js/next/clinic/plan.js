// Doctor Rayna, the new clinic. The same shiver can have two reasons, so looking at the
// patient is not enough: she has to find out. Any tool, any order. Every tool tells the
// truth, and the wrong help is funny and gives something away. Pure data and choosing.
import { PATIENTS as OLD } from '../../data/doctor.js';
import { cleanMarks } from '../shop/save.js';
import { cleanNotes } from '../notes.js';

const ART = 'assets/art/final/', DOC = ART + 'doctor/';
// Bear, Chellar, the caterpillar and Pip are painted for this room, in the same hand as the room and its doctor. The old doctor's room keeps its own.
const HERE = ART + 'next/clinic/', painted = (id, signs, more) => who(id, Object.fromEntries(Object.entries(signs).map(([sign, look]) => [sign, HERE + id + '-' + look + '.webp'])), { well: HERE + id + '-well.webp', ...more });
/** `sign` is what she sees at once. The rest is what the tools find. */
export const CAUSES = Object.freeze({
  cold: { sign: 'shiver', temp: 'cold', fix: 'blanket', line: 'doctor_rule_blanket' },
  spider: { sign: 'shiver', temp: 'ok', hides: ART + 'hide/squishy_spider_idle.webp', fix: 'take' },
  nose: { sign: 'sneeze', temp: 'warm', fix: 'tissue', line: 'doctor_rule_tissue' },
  flower: { sign: 'sneeze', temp: 'ok', hides: ART + 'family-home/mandir-flower.webp', fix: 'take' },
  hungry: { sign: 'tummy', temp: 'ok', tummy: 'empty', fix: 'snack' },
  bell: { sign: 'tummy', temp: 'ok', tummy: 'bell', fix: 'rub' },
  owie: { sign: 'owie', temp: 'ok', fix: 'bandage', line: 'doctor_rule_bandage' },
  // A kitten who nibbles her claws: see claws.js.
  claws: { sign: 'nibble', temp: 'ok', fix: 'claws' },
});
export const PAIRS = Object.freeze({ shiver: ['cold', 'spider'], sneeze: ['nose', 'flower'], tummy: ['hungry', 'bell'], owie: ['owie'], nibble: ['claws'] });
export const LOOK_TOOLS = Object.freeze(['stethoscope', 'thermometer', 'earlight']);
export const HELP_TOOLS = Object.freeze(['blanket', 'tissue', 'snack', 'bandage']);
export const toolArt = id => id === 'snack' ? ART + 'next/shop/mango.webp' : DOC + id + '.webp';

const old = Object.fromEntries(OLD.map(p => [p.id, p]));
// How each friend looks for each sign. Points are hundredths of their own picture.
const who = (id, signs, more = {}) => ({ id, signs, well: DOC + id + '-well.webp', chest: old[id].chest, arm: old[id].arm, ear: old[id].ear, sound: old[id].sound, tummy: [50, 74], ...more });
export const FRIENDS = Object.freeze({
  bear: painted('bear', { shiver: 'chilly', sneeze: 'sneezy', tummy: 'poorly', owie: 'scrape' }, { spot: [64, 72] }),
  kitty: who('kitty', { shiver: ART + 'next/clinic/kitty-chilly.webp', sneeze: DOC + 'kitty-sneezy.webp', owie: DOC + 'kitty-poorly.webp' }, { spot: [37, 16] }),
  // Painted with her paw at her mouth. Her own painted claws go on top once she has them.
  kitten: { id: 'kitten', signs: { nibble: ART + 'next/clinic/kitten-nibble.webp' }, well: ART + 'next/clinic/kitten-well.webp', chest: [54, 64], arm: [84, 60], ear: [78, 17], tummy: [50, 78], paw: [27, 60], sound: 'meow' },
  chellar: painted('chellar', { shiver: 'chilly', sneeze: 'sneezy', owie: 'poorly' }, { spot: [70, 51] }),
  daddy: who('daddy', { sneeze: DOC + 'daddy-poorly.webp' }, { tall: true }),
  dada: who('dada', { tummy: ART + 'people/dada/snowman.webp', owie: DOC + 'dada-poorly.webp' }, { tall: true, spot: [43, 12], tummy: [50, 48] }),
  mama: who('mama', { shiver: ART + 'next/clinic/mama-chilly.webp', owie: DOC + 'mama-cut.webp' }, { tall: true, spot: [80, 35] }),
  caterpillar: painted('caterpillar', { sneeze: 'sneezy' }),
  pip: painted('pip', { owie: 'scrape' }, { spot: [85, 75] }),
});
export const cardArt = id => DOC + 'card-' + id + '.webp';
export const PER_VISIT = 4;

/** The first line teaches the trick: two friends shiver, and the blanket only helps one. */
const FIRST = [['bear', 'cold'], ['kitty', 'spider'], ['daddy', 'nose'], ['dada', 'bell']];
export function planVisit(save = {}, rnd = Math.random) {
  if (!save.visits) return FIRST.map(([id, cause]) => ({ id, cause }));
  const last = { ...save.last }, seen = [...(save.recent || [])], line = [];
  // The kitten comes on her second visit, and after that when it is her turn.
  if (save.visits === 1) line.push({ id: 'kitten', cause: 'claws' });
  const signs = ['shiver', 'sneeze', 'tummy', 'owie', ...(save.visits > 1 ? ['nibble'] : [])].map(s => [rnd(), s]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  for (const sign of signs) {
    if (line.length >= PER_VISIT) break;
    const can = Object.values(FRIENDS).filter(f => f.signs[sign] && !line.some(l => l.id === f.id)).sort((a, b) => seen.lastIndexOf(a.id) - seen.lastIndexOf(b.id));
    const pair = PAIRS[sign], other = pair.find(c => c !== last[sign]) || pair[0];
    // Usually the other reason from last time, not always: she cannot answer from memory.
    const cause = last[sign] && rnd() < .3 ? last[sign] : other;
    if (can[0]) { line.push({ id: can[0].id, cause }); last[sign] = cause; }
  }
  return line;
}

/** What happens when this help meets this reason. */
export function tryHelp(cause, help) {
  const c = CAUSES[cause]; if (!c) return null;
  if (c.fix === help) return { better: true };
  // What the wrong help gives away.
  const clue = { blanket: { spider: 'legs', nose: 'blown', flower: 'blown' }, tissue: { flower: 'petals' }, snack: { bell: 'jingles', spider: 'shares' }, bandage: {} }[help]?.[cause] || 'nothing';
  return { better: false, clue };
}
/** What to show somebody who has stopped: first how to find out, then what to do about it. */
export function nextStep(cause, { found = false, looked = new Set() } = {}) {
  const c = CAUSES[cause]; if (!c) return null;
  if (!found) { const first = { shiver: 'thermometer', sneeze: 'earlight', tummy: 'stethoscope' }[c.sign]; if (first && !looked.has(first)) return { tool: first, finding: true }; if (c.hides) return { tool: 'earlight', finding: true }; }
  return HELP_TOOLS.includes(c.fix) ? { tool: c.fix } : { hand: c.fix };
}
/** Something better for busy paws when the wish to nibble comes back. All of them work. */
export const BUSY = Object.freeze([
  { id: 'carrot', art: ART + 'next/shop/carrot.webp', sound: 'crunch', label: 'A crunchy carrot' },
  { id: 'spider', art: ART + 'hide/squishy_spider_idle.webp', sound: 'squeak', label: 'Squeeze Squishy Spider' },
  { id: 'bell', art: ART + 'music-band/bell-v1.webp', sound: 'mandir_bell', label: 'Ring a bell' },
].map(Object.freeze));
export function restoredClinic(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, n = v => Math.max(0, Math.min(1e6, Number(v) | 0));
  const okCase = c => FRIENDS[c?.id] && CAUSES[c.cause] && FRIENDS[c.id].signs[CAUSES[c.cause].sign];
  const line = (Array.isArray(s.now?.line) ? s.now.line : []).filter(okCase).slice(0, PER_VISIT).map(({ id, cause }) => ({ id, cause }));
  return { v: 1, visits: n(s.visits), cured: n(s.cured), first: n(s.first),
    last: Object.fromEntries(Object.entries(s.last || {}).filter(([sign, c]) => PAIRS[sign]?.includes(c))),
    recent: (Array.isArray(s.recent) ? s.recent : []).filter(id => FRIENDS[id]).slice(-12),
    claws: cleanMarks(s.claws, 4000), // the claws as she last painted them
    done: cleanNotes(s.done, c => okCase({ id: c.who, cause: c.cause }) ? { who: c.who, cause: c.cause, tool: typeof c.tool === 'string' ? c.tool.slice(0, 16) : '', ...(c.who === 'kitten' && Array.isArray(c.marks) ? { marks: cleanMarks(c.marks, 900) } : {}) } : null),
    now: line.length ? { line, done: Math.min(n(s.now.done), line.length) } : null };
}
