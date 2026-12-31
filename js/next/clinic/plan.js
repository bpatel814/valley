// Doctor Rayna's clinic, pure data and choosing. One idea: look inside first, then help.
//
// Somebody comes in and it shows on the outside: they shiver, they sneeze, they hold their tummy.
// The same shiver can have two reasons, and the reason is INSIDE. Her round looking glass shows it.
// Once she has found it, a few things to help with come out, and the reason stays in view while she
// chooses. The right one can be seen working in there.
//
// What grows with her is `sharp`: the glow that says where to look goes away, more is offered, and
// at last somebody comes in with two things wrong at once.
import { PATIENTS as OLD, doctorHistory } from '../../data/doctor.js';
import { TOYS } from '../kitten/plan.js';
import { cleanMarks } from '../shop/save.js';
import { cleanNotes } from '../notes.js';

const ART = 'assets/art/final/', DOC = ART + 'doctor/', HERE = ART + 'next/clinic/';
// Bear, Chellar, the caterpillar and Pip are painted for this room, in the same hand as the room and its doctor. The old doctor's room keeps its own.
const painted = (id, signs, more) => who(id, Object.fromEntries(Object.entries(signs).map(([sign, look]) => [sign, HERE + id + '-' + look + '.webp'])), { well: HERE + id + '-well.webp', ...more });
/** `sign` is what she sees at once, `place` where the reason is, `inside` what the glass shows there. */
export const CAUSES = Object.freeze({
  cold: { sign: 'shiver', place: 'chest', inside: HERE + 'in-cold.webp', after: HERE + 'in-warm.webp', fix: 'blanket', found: 'dr_cold', line: 'dr_warm' },
  spider: { sign: 'shiver', place: 'ear', inside: ART + 'hide/squishy_spider_idle.webp', hides: ART + 'hide/squishy_spider_idle.webp', fix: 'hand', found: 'dr_spider', line: 'dr_out' },
  nose: { sign: 'sneeze', place: 'nose', inside: HERE + 'in-nose.webp', fix: 'tissue', found: 'dr_nose', line: 'dr_blown' },
  flower: { sign: 'sneeze', place: 'nose', inside: ART + 'family-home/mandir-flower.webp', hides: ART + 'family-home/mandir-flower.webp', fix: 'hand', found: 'dr_flower', line: 'dr_out' },
  hungry: { sign: 'tummy', place: 'tummy', inside: HERE + 'in-empty.webp', after: HERE + 'in-full.webp', fix: 'snack', found: 'dr_empty', line: 'dr_full' },
  bell: { sign: 'tummy', place: 'tummy', inside: HERE + 'in-bell.webp', fix: 'hand', found: 'dr_bell', line: 'dr_bell_out' },
  owie: { sign: 'owie', place: 'spot', fix: 'bandage', found: 'dr_ouch', line: 'dr_better' },
  // 'nibble' stays the save key. She holds her paw out for a look.
  claws: { sign: 'nibble', place: 'paw', inside: HERE + 'kitten-paw.webp', fix: 'claws', found: 'dr_claws' },
});
/** What is said when they come in. It names what she can see, and what to do about it. */
export const ASKS = Object.freeze({ shiver: 'dr_shiver', sneeze: 'dr_sneeze', tummy: 'dr_tummy', owie: 'dr_owie', nibble: 'kitten_hold' });
export const PAIRS = Object.freeze({ shiver: ['cold', 'spider'], sneeze: ['nose', 'flower'], tummy: ['hungry', 'bell'], owie: ['owie'], nibble: ['claws'] });
export const HELP_TOOLS = Object.freeze(['blanket', 'tissue', 'snack', 'bandage', 'hand']);
/** Her hand is shown doing it: lifting the spider off, pulling the flower out, or rubbing a tummy. */
export const toolArt = (id, cause = '') => id === 'snack' ? ART + 'next/shop/mango.webp' : id === 'hand' ? HERE + (cause === 'spider' ? 'hand-spider' : cause === 'flower' ? 'hand-flower' : 'hand-rub') + '.webp' : DOC + id + '.webp';
/** What anybody at all has inside, so the glass is worth moving about. */
export const ALWAYS = Object.freeze({ chest: ART + 'ui/heart.webp', tummy: ART + 'next/shop/cookie.webp' });

const old = Object.fromEntries(OLD.map(p => [p.id, p]));
// How each friend looks for each sign. Points are hundredths of their own picture.
const who = (id, signs, more = {}) => ({ id, name: old[id].name, beat: old[id].beat, signs, well: DOC + id + '-well.webp', chest: old[id].chest, arm: old[id].arm, ear: old[id].ear, sound: old[id].sound, tummy: [50, 74], nose: [50, 36], ...more });
export const FRIENDS = Object.freeze({
  bear: painted('bear', { shiver: 'chilly', sneeze: 'sneezy', tummy: 'poorly', owie: 'scrape' }, { spot: [64, 72], nose: [54, 36] }),
  kitty: who('kitty', { shiver: ART + 'next/clinic/kitty-chilly.webp', sneeze: DOC + 'kitty-sneezy.webp', owie: DOC + 'kitty-poorly.webp' }, { spot: [37, 16], nose: [43, 35] }),
  kitten: { id: 'kitten', name: 'Kitten', beat: 500, signs: { nibble: ART + 'next/kitten/offer.webp' }, well: ART + 'next/clinic/kitten-well.webp', chest: [54, 64], arm: [84, 60], ear: [78, 17], tummy: [50, 78], paw: [9, 52], sound: 'meow' },
  chellar: painted('chellar', { shiver: 'chilly', sneeze: 'sneezy', owie: 'poorly' }, { spot: [70, 51], nose: [44, 42] }),
  daddy: who('daddy', { sneeze: DOC + 'daddy-poorly.webp' }, { tall: true, nose: [47, 27] }),
  dada: who('dada', { tummy: HERE + 'dada-tummy.webp', owie: DOC + 'dada-poorly.webp' }, { tall: true, spot: [43, 12], tummy: [50, 48], mouth: [50, 22] }),
  mama: who('mama', { shiver: ART + 'next/clinic/mama-chilly.webp', owie: DOC + 'mama-cut.webp' }, { tall: true, spot: [80, 35] }),
  caterpillar: painted('caterpillar', { sneeze: 'sneezy' }, { nose: [61, 36] }),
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
  // Once she is good at it, one of them has something else as well.
  if ((save.sharp || 0) >= 4) for (const c of [...line].reverse()) { const other = ['sneeze', 'tummy', 'owie', 'shiver'].find(s => s !== CAUSES[c.cause].sign && FRIENDS[c.id].signs[s]); if (c.id === 'kitten' || !other) continue; c.also = PAIRS[other][Math.floor(rnd() * PAIRS[other].length)]; break; }
  return line;
}

/** Somebody is always in line: whoever she left waiting, or else a new line. Asked by the room and
 * by the home page (calls.js), so the one who comes to fetch her is the one she finds inside. */
export function lineUp(save, rnd = Math.random) {
  if (save.now && save.now.done >= save.now.line.length) { save.visits++; save.now = null; }
  if (!save.now) save.now = { line: planVisit(save, rnd), done: 0 };
  return save.now.line[save.now.done];
}
export const helps = (cause, tool) => CAUSES[cause]?.fix === tool;
/** How many things are offered. It grows as she gets sharper. */
export const offers = (sharp = 0) => sharp < 2 ? 2 : sharp < 5 ? 3 : 4;
// The wrong one that is offered first is always the one that would have been right last time, or looks it.
const TEMPTS = { cold: ['snack', 'tissue'], spider: ['blanket', 'tissue'], nose: ['blanket', 'snack'], flower: ['bandage', 'snack', 'blanket'], hungry: ['hand', 'blanket'], bell: ['snack', 'bandage'], owie: ['tissue', 'blanket'] };
export function choicesFor(cause, sharp = 0, rnd = Math.random) {
  const fix = CAUSES[cause]?.fix; if (!HELP_TOOLS.includes(fix)) return []; const rest = HELP_TOOLS.filter(t => t !== fix && !TEMPTS[cause].includes(t)), out = [fix, ...[...TEMPTS[cause], ...rest].slice(0, offers(sharp) - 1)];
  return out.map(t => [rnd(), t]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
}
/** First time right makes her sharper; two wrong and it is made a little easier again. */
export const sharpen = (sharp, { wrong = 0, shown = false } = {}) => Math.max(0, Math.min(9, sharp + (wrong > 1 ? -1 : !wrong && !shown ? 1 : 0)));
/** Something better for busy paws when the wish to nibble comes back. All of them work. */
export const BUSY = Object.freeze(TOYS.map(([id, path, label]) => Object.freeze({
  id, label, art: ART + path + '.webp', sound: { carrot: 'crunch', spider: 'squeak', bell: 'mandir_bell' }[id],
})));
const friend = id => typeof id === 'string' && Object.hasOwn(FRIENDS, id);
const okCase = c => friend(c?.id) && typeof c.cause === 'string' && Object.hasOwn(CAUSES, c.cause) && FRIENDS[c.id].signs[CAUSES[c.cause].sign];

/** Each friend has one drawing. A return visit puts it on top with a new stamp.
 * Never duplicate a painting in this list. Kitten's print is already in claws. */
export function drawings(rows) {
  const wall = new Map();
  for (const row of rows) {
    if (!friend(row?.id)) continue;
    const { id, cause, tool } = row;
    const stamp = okCase(row) ? { cause } :
      ['blanket', 'bandage', 'tissue', 'icepack'].includes(tool) ? { tool } : {};
    wall.delete(id);
    wall.set(id, { id, ...stamp });
  }
  return [...wall.values()];
}

/** Show the old doctor's keepsakes too, without copying them into a new save. */
export function wallPictures(save, journey) {
  const old = doctorHistory(journey).map(({ key, tool }) => ({ id: key, tool }));
  return drawings([...old, ...save.wall]);
}

export function restoredClinic(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, n = v => Math.max(0, Math.min(1e6, Number(v) | 0));
  const recent = (Array.isArray(s.recent) ? s.recent : []).filter(friend).slice(-12);
  const done = cleanNotes(s.done, c => okCase({ id: c.who, cause: c.cause }) ? { who: c.who, cause: c.cause, tool: typeof c.tool === 'string' ? c.tool.slice(0, 16) : '', ...(c.who === 'kitten' && Array.isArray(c.marks) ? { marks: cleanMarks(c.marks, 900) } : {}) } : null);
  // Before the wall, recent was the record of finished patients. A day-book
  // note alone can also be the first half of a two-part visit.
  const wall = drawings(Array.isArray(s.wall) ? s.wall : recent.map(id => ({
    id, cause: done.findLast(row => row.who === id)?.cause,
  })));
  const line = (Array.isArray(s.now?.line) ? s.now.line : []).filter(okCase).slice(0, PER_VISIT).map(({ id, cause, also }) => ({ id, cause, ...(also && also !== cause && okCase({ id, cause: also }) ? { also } : {}) }));
  return { v: 1, visits: n(s.visits), cured: n(s.cured), first: n(s.first), sharp: Math.min(9, s.sharp === undefined ? Math.floor(n(s.first) / 3) : n(s.sharp)),
    last: Object.fromEntries(Object.entries(s.last || {}).filter(([sign, c]) => PAIRS[sign]?.includes(c))),
    recent, done, wall, beat: { level: Math.min(2, n(s.beat?.level)), run: Math.min(1, n(s.beat?.run)) },
    claws: cleanMarks(s.claws, 4000), // the claws as she last painted them
    now: line.length ? { line, done: Math.min(n(s.now.done), line.length) } : null };
}
