// The party she is putting together, and the ones she has had. One new kv key.
// What she made lives in its own room; this keeps only the copy she brought to the party.
import db from '../../state/db.js';
import { seasonNow } from '../../data/season.js';
import { cleanMarks } from '../shop/save.js';
import { PARTIES, SHUT, arrange, wants, dayOf } from './plan.js';

export const PARTY_SAVE = 'next:party:v1';
const COLOR = /^#[0-9a-f]{6}$/i, DAY = /^\d{4}-\d{2}-\d{2}$/, WHO = ['ba', 'dada', 'mama', 'veer'];
const num = (v, lo, hi) => Math.round(Math.max(lo, Math.min(hi, v)) * 10) / 10;
const points = list => (Array.isArray(list) ? list : []).filter(q => Array.isArray(q) ? Number.isFinite(q[0]) && Number.isFinite(q[1]) : Number.isFinite(q?.x) && Number.isFinite(q?.y)).map(q => Array.isArray(q) ? [num(q[0], -40, 140), num(q[1], -40, 140)] : [num(q.x, -40, 140), num(q.y, -40, 140)]);
/** Every line is kept; a long one only gets fewer points inside it. */
function thin(p, most) { if (p.length <= most) return p; const step = (p.length - 1) / (most - 1); return Array.from({ length: most }, (_, i) => p[Math.round(i * step)]); }
export function cleanLines(value) {
  const lines = (Array.isArray(value) ? value : []).map(l => ({ c: COLOR.test(l?.c) ? l.c : '#4a3b34', p: points(l?.p) })).filter(l => l.p.length);
  const each = Math.max(12, Math.floor(1400 / Math.max(1, lines.length)));
  return lines.map(l => ({ ...l, p: thin(l.p, each) }));
}
const CLEAN = {
  word: m => { const word = typeof m.word === 'string' ? m.word.slice(0, 9) : '', letters = (Array.isArray(m.letters) ? m.letters : []).map(strokes => (Array.isArray(strokes) ? strokes : []).map(points).filter(p => p.length).map(p => thin(p, 60))); return word && letters.length === word.length && letters.every(l => l.length) ? { word, letters } : null; },
  picture: m => { const lines = cleanLines(m.lines); return lines.length ? { id: typeof m.id === 'string' ? m.id.slice(0, 40) : 'own', lines } : null; },
  tune: m => { const beats = (Array.isArray(m.beats) ? m.beats : []).filter(b => WHO.includes(b?.who) && Number.isFinite(b.at)).slice(0, 10).map(b => ({ who: b.who, at: Math.round(b.at) })), from = beats[0]?.at || 0; return beats.length > 1 ? { beats: beats.map(b => ({ who: b.who, at: Math.max(0, Math.min(16000, b.at - from)) })) } : null; },
  cone: m => { const id = s => typeof s === 'string' && /^[a-z-]{2,24}$/.test(s); return id(m.base) ? { base: m.base, scoops: (Array.isArray(m.scoops) ? m.scoops : []).filter(id).slice(0, 4), topping: id(m.topping) ? m.topping : '', ...(id(m.swirl?.flavor) && [1, 2, 3].includes(m.swirl.coils) ? { swirl: { flavor: m.swirl.flavor, coils: m.swirl.coils } } : {}) } : null; },
  bag: m => ({ who: typeof m.who === 'string' ? m.who.slice(0, 16) : '', good: typeof m.good === 'string' ? m.good.slice(0, 16) : '', marks: cleanMarks(m.marks, 1800) }),
  kite: m => { const lines = cleanLines(m.lines); return lines.length ? { lines } : null; },
};
const cleanMade = (kind, m) => { if (!m || typeof m !== 'object') return null; const c = CLEAN[kind]?.(m); return c ? { ...c, at: Number(m.at) || 0, seen: m.seen === true, home: m.home === true, ...(m.theirs === true ? { theirs: true } : {}) } : null; };
const whole = v => Math.max(0, Math.min(1e6, Number(v) | 0));

function cleanParty(n) {
  if (!PARTIES[n?.id]) return null; const made = {};
  for (const { kind } of PARTIES[n.id].needs) { const m = cleanMade(kind, n.made?.[kind]); if (m) made[kind] = m; }
  return { id: n.id, made, visits: whole(n.visits), day: DAY.test(n.day) ? n.day : '', held: DAY.test(n.held) ? n.held : '', ...(DAY.test(n.held) && Number.isFinite(n.heldAt) ? { heldAt: n.heldAt } : {}), times: whole(n.times) };
}
export function restoredParty(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, now = cleanParty(s.now), second = cleanParty(s.also), also = now && second && second.id !== now.id ? second : null;
  return { v: 1, now,
    // The other one, while two are up (plan.js). `now` is the one she is at.
    ...(also ? { also } : {}),
    // Half made, and both stages taken. It comes back with everything she had put in it.
    waiting: (Array.isArray(s.waiting) ? s.waiting : []).map(cleanParty).filter((p, i, all) => p && (SHUT.has(p.id) || !p.held && Object.keys(p.made).length) && p.id !== now?.id && p.id !== also?.id && all.findIndex(q => q?.id === p.id) === i),
    past: (Array.isArray(s.past) ? s.past : []).filter(p => PARTIES[p?.id] && DAY.test(p.day)).slice(-12).map(p => ({ id: p.id, day: p.day })),
    // Her New Year drawings go on bursting over the valley at night.
    sky: (Array.isArray(s.sky) ? s.sky : []).map(cleanLines).filter(l => l.length).slice(-3) };
}
/** The save, with today's party already standing in it, and the season's beside it if there are two. */
export function today(save, date = seasonNow()) {
  const { up, waiting, past } = arrange(save, date), now = up.find(p => p.id === save.now?.id && (!p.held || p.held === dayOf(date))) || up.find(p => !p.held) || up[0], also = up.find(p => p !== now);
  Object.assign(save, { now, waiting, past }); if (also) save.also = also; else delete save.also;
  return save;
}
/** Both, as they stand on the home page: the everyday one first. */
export const stages = (save, date = seasonNow()) => arrange(save, date).up;
/** She goes to the other one: from now on that is the one she is at. */
export function goTo(save, id) { if (save.also?.id === id) [save.now, save.also] = [save.also, save.now]; return save; }
/** Who has a place for this: the party she is at, or else the other one. */
export const wantedBy = (save, kind, made) => [save?.now, save?.also].find(p => p && wants(p, kind, made)) || null;
/** Put what she made into the party that is waiting for it. Returns that party. */
export function take(save, kind, made, at = Date.now()) {
  const party = wantedBy(save, kind, made); if (!party) return null;
  // A plain one that only holds the place is not carried in with a parade.
  const m = cleanMade(kind, { ...made, at, seen: false, home: made?.theirs === true }); if (!m) return null;
  party.made[kind] = m; return party;
}
// Something she has just made is on its way in: whoever looks at the party next waits for it, so
// that it is there however quickly she comes home.
let coming = Promise.resolve();
export function onItsWay(job) { coming = job; return job; }
export async function loadParty(io = db, { carrying = false } = {}) { if (!carrying) await Promise.race([coming, new Promise(done => setTimeout(done, 2500))]).catch(() => {}); let s; try { s = restoredParty(await io.get('kv', PARTY_SAVE)); } catch { s = restoredParty(null); } return today(s); }
let tail = Promise.resolve();
export function saveParty(save, io = db) { const copy = restoredParty(JSON.parse(JSON.stringify(save))); tail = tail.then(() => io.put('kv', PARTY_SAVE, copy)).catch(e => console.info('[party] save skipped', e?.name)); return tail; }
export const todayKey = () => dayOf(seasonNow());
