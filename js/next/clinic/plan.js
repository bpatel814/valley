// Doctor Rayna, the new clinic. The same shiver can have two reasons, so looking at the
// patient is not enough: she has to find out. Any tool, any order. Every tool tells the
// truth, and the wrong help is funny and gives something away. Pure data and choosing.
import { PATIENTS as OLD } from '../../data/doctor.js';

const ART = 'assets/art/final/', DOC = ART + 'doctor/';
/** `sign` is what she sees at once. The rest is what the tools find. */
export const CAUSES = Object.freeze({
  cold: { sign: 'shiver', temp: 'cold', fix: 'blanket', line: 'doctor_rule_blanket' },
  spider: { sign: 'shiver', temp: 'ok', hides: ART + 'hide/squishy_spider_idle.webp', fix: 'take' },
  nose: { sign: 'sneeze', temp: 'warm', fix: 'tissue', line: 'doctor_rule_tissue' },
  flower: { sign: 'sneeze', temp: 'ok', hides: ART + 'family-home/mandir-flower.webp', fix: 'take' },
  hungry: { sign: 'tummy', temp: 'ok', tummy: 'empty', fix: 'snack' },
  bell: { sign: 'tummy', temp: 'ok', tummy: 'bell', fix: 'rub' },
  owie: { sign: 'owie', temp: 'ok', fix: 'bandage', line: 'doctor_rule_bandage' },
});
export const PAIRS = Object.freeze({ shiver: ['cold', 'spider'], sneeze: ['nose', 'flower'], tummy: ['hungry', 'bell'], owie: ['owie'] });
export const LOOK_TOOLS = Object.freeze(['stethoscope', 'thermometer', 'earlight']);
export const HELP_TOOLS = Object.freeze(['blanket', 'tissue', 'snack', 'bandage']);
export const toolArt = id => id === 'snack' ? ART + 'next/shop/mango.webp' : DOC + id + '.webp';

const old = Object.fromEntries(OLD.map(p => [p.id, p]));
// How each friend looks for each sign. Points are hundredths of their own picture.
const who = (id, signs, more = {}) => ({ id, signs, well: DOC + id + '-well.webp', chest: old[id].chest, arm: old[id].arm, ear: old[id].ear, sound: old[id].sound, tummy: [50, 74], ...more });
export const FRIENDS = Object.freeze({
  bear: who('bear', { shiver: ART + 'next/clinic/bear-chilly.webp', sneeze: DOC + 'bear-sneezy.webp', tummy: DOC + 'bear-poorly.webp', owie: DOC + 'bear-scrape.webp' }, { spot: [76, 73] }),
  kitty: who('kitty', { shiver: ART + 'next/clinic/kitty-chilly.webp', sneeze: DOC + 'kitty-sneezy.webp', owie: DOC + 'kitty-poorly.webp' }, { spot: [37, 16] }),
  chellar: who('chellar', { shiver: DOC + 'chellar-chilly.webp', sneeze: DOC + 'chellar-sneezy.webp', owie: DOC + 'chellar-poorly.webp' }, { spot: [70, 51] }),
  daddy: who('daddy', { sneeze: DOC + 'daddy-poorly.webp' }, { tall: true }),
  dada: who('dada', { tummy: ART + 'people/dada/snowman.webp', owie: DOC + 'dada-poorly.webp' }, { tall: true, spot: [43, 12], tummy: [50, 48] }),
  mama: who('mama', { shiver: DOC + 'mama-chilly.webp', owie: DOC + 'mama-cut.webp' }, { tall: true, spot: [80, 35] }),
  caterpillar: who('caterpillar', { sneeze: DOC + 'caterpillar-sneezy.webp' }, { well: ART + 'characters/caterpillar_happy.webp' }),
  pip: who('pip', { owie: DOC + 'pip-scrape.webp' }, { well: ART + 'characters/pip_happy.webp', spot: [85, 75] }),
});
export const cardArt = id => DOC + 'card-' + id + '.webp';
export const PER_VISIT = 4;

/** The first line teaches the trick: two friends shiver, and the blanket only helps one. */
const FIRST = [['bear', 'cold'], ['kitty', 'spider'], ['daddy', 'nose'], ['dada', 'bell']];
export function planVisit(save = {}, rnd = Math.random) {
  if (!save.visits) return FIRST.map(([id, cause]) => ({ id, cause }));
  const last = { ...save.last }, seen = [...(save.recent || [])], line = [];
  const signs = ['shiver', 'sneeze', 'tummy', 'owie'].map(s => [rnd(), s]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  for (const sign of signs.slice(0, PER_VISIT)) {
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
export function restoredClinic(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, n = v => Math.max(0, Math.min(1e6, Number(v) | 0));
  const okCase = c => FRIENDS[c?.id] && CAUSES[c.cause] && FRIENDS[c.id].signs[CAUSES[c.cause].sign];
  const line = (Array.isArray(s.now?.line) ? s.now.line : []).filter(okCase).slice(0, PER_VISIT).map(({ id, cause }) => ({ id, cause }));
  return { v: 1, visits: n(s.visits), cured: n(s.cured), first: n(s.first),
    last: Object.fromEntries(Object.entries(s.last || {}).filter(([sign, c]) => PAIRS[sign]?.includes(c))),
    recent: (Array.isArray(s.recent) ? s.recent : []).filter(id => FRIENDS[id]).slice(-12),
    now: line.length ? { line, done: Math.min(n(s.now.done), line.length) } : null };
}
