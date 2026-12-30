// The party she is putting together, and the ones she has had. One new kv key.
// What she made lives in its own room; this keeps only the copy she brought to the party.
import db from '../../state/db.js';
import { seasonNow } from '../../data/season.js';
import { cleanMarks } from '../shop/save.js';
import { PARTIES, arrange, wants, dayOf } from './plan.js';

export const PARTY_SAVE = 'next:party:v1';
// R49 rewrites the active row without the retired list. Keep finished
// pictures independently so returning to R50 recovers them from either row.
export const PARTY_KEPT = 'next:party-kept:v1';
// A quota failure can leave just this archive in memory. R49 won't
// preserve resting on its next visit, so keep a second row in that case.
export const PARTY_SPARE = 'next:party-spare:v1';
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
  if (!Object.hasOwn(PARTIES, n?.id)) return null; const made = {};
  for (const { kind } of PARTIES[n.id].needs) { const m = cleanMade(kind, n.made?.[kind]); if (m) made[kind] = m; }
  return { id: n.id, made, visits: whole(n.visits), day: DAY.test(n.day) ? n.day : '', held: DAY.test(n.held) ? n.held : '', ...(DAY.test(n.held) && Number.isFinite(n.heldAt) ? { heldAt: n.heldAt } : {}), times: whole(n.times) };
}
// A room (including a delivery still on its way home) belongs to the rows
// it opened. A confirmed restore or erase retires it, even before its next save.
const origin = new WeakMap();
const rowKeys = [PARTY_SAVE, PARTY_KEPT, PARTY_SPARE];
const versions = io => new Map(rowKeys.map(key => [key, io.rowVersion?.('kv', key)]));
const current = (io, rows) => rowKeys.every(key => rows.get(key) === io.rowVersion?.('kv', key) && !io.readLocked?.('kv', key));
function unreadable() {
  const empty = restoredParty(null);
  origin.set(empty, null);
  return empty;
}
export function restoredParty(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const now = cleanParty(s.now), also = cleanParty(s.also);
  const parties = list => (Array.isArray(list) ? list : []).map(cleanParty).filter(Boolean);
  const copy = { v: 1, now, ...(also && also.id !== now?.id ? { also } : {}),
    // An old waiting list can contain a party given today. Classify it in
    // arrange(), after reading all of her work, never by dropping it here.
    waiting: parties(s.waiting),
    resting: parties(s.resting),
    past: (Array.isArray(s.past) ? s.past : []).filter(p => Object.hasOwn(PARTIES, p?.id) && DAY.test(p.day)).map(p => ({ id: p.id, day: p.day })),
    // Her New Year drawings go on bursting over the valley at night.
    sky: (Array.isArray(s.sky) ? s.sky : []).map(cleanLines).filter(l => l.length).slice(-3) };
  if (origin.has(s)) origin.set(copy, origin.get(s));
  return copy;
}
/** Keep the stage she chose in front until she gives that party. */
export function today(save, date = seasonNow()) {
  const { up, waiting, resting, past } = arrange(save, date);
  const now = up.find(p => p.id === save.now?.id) || up[0] || null, also = up.find(p => p !== now);
  Object.assign(save, { now, waiting, resting, past });
  if (also) save.also = also; else delete save.also;
  return save;
}
/** Both, as they stand on the home page: the everyday one first. */
export const stages = (save, date = seasonNow()) => arrange(save, date).up;
/** She goes to the other one: from now on that is the one she is at. */
export function goTo(save, id) { if (save.also?.id === id) [save.now, save.also] = [save.also, save.now]; return save; }
/** Who has a place for this: the party she is at, or else the other one. */
export const wantedBy = (save, kind, made, requested) => [save?.now, save?.also].find(p => p && (!requested || p.id === requested) && wants(p, kind, made)) || null;
/** Put what she made into the party that is waiting for it. Returns that party. */
export function take(save, kind, made, at = Date.now(), requested) {
  const party = wantedBy(save, kind, made, requested); if (!party) return null;
  // A plain one that only holds the place is not carried in with a parade.
  const m = cleanMade(kind, { ...made, at, seen: false, home: made?.theirs === true }); if (!m) return null;
  party.made[kind] = m; return party;
}
// Something she has just made is on its way in: whoever looks at the party next waits for it, so
// that it is there however quickly she comes home.
let coming = Promise.resolve();
export function onItsWay(job) { coming = job; return job; }
let tail = Promise.resolve();
export const flushParties = () => tail;
function archived(save) {
  return [save.now, save.also, ...save.waiting, ...save.resting].filter(p => p?.held);
}
// With neither archive on disk, R49 can still replay a finished everyday
// party from a stage. It ignores resting and discards held waiting entries.
// Share the same drawing with a free stage in the disk copy only. A pristine
// New Year invitation can be put back by arrange(). Never evict real work.
function keepForReplay(save) {
  const { now, also, waiting, resting } = save;
  if (also && (!now || also.id !== 'newyear' || also.visits || also.day || also.times ||
      also.held || Object.keys(also.made).length)) return;
  const occupied = new Set([now, also, ...waiting].map(p => p?.id));
  let latest;
  for (const p of resting) {
    if (!p.held || occupied.has(p.id) || PARTIES[p.id].from ||
        !Object.values(p.made).some(item => !item.theirs)) continue;
    if (!latest || p.held > latest.held || (p.held === latest.held && p.heldAt > latest.heldAt)) latest = p;
  }
  if (!latest) return;
  if (also) resting.push(also);
  if (now) save.also = latest;
  else save.now = latest;
}
function recover(save, ...archives) {
  for (const kept of archives) {
    if (kept == null) continue;
    if (kept.v !== 1 || !Array.isArray(kept.held)) throw Error('Party history needs a newer game.');
    for (const raw of kept.held) {
      const item = cleanParty(raw);
      if (!item?.held) throw Error('Unreadable party history.');
      save.resting.push(item);
    }
  }
  // given() saves before held() increments the replay count. Match the
  // actual work as well as the date, since old parties may have no clock.
  const found = new Map();
  function first(p) {
    if (!p?.held) return true;
    const work = Object.entries(p.made).map(([kind, { home, seen, ...art }]) => [kind, art]);
    const key = JSON.stringify([p.id, p.held, p.heldAt, work]);
    const prior = found.get(key);
    if (!prior) { found.set(key, p); return true; }
    prior.times = Math.max(prior.times, p.times);
    prior.visits = Math.max(prior.visits, p.visits);
    if (p.day > prior.day) prior.day = p.day;
    for (const [kind, made] of Object.entries(p.made)) {
      prior.made[kind].home ||= made.home;
      prior.made[kind].seen ||= made.seen;
    }
    return false;
  }
  first(save.now);
  first(save.also);
  save.waiting = save.waiting.filter(first);
  save.resting = save.resting.filter(first);
  return save;
}
export async function loadParty(io = db, { carrying = false } = {}) {
  let timer;
  try {
    const rows = versions(io);
    // A stuck delivery must not strand home or let a stale row overwrite it.
    const ready = Promise.all([tail, carrying ? null : coming]).then(() => true);
    if (!await Promise.race([ready, new Promise(done => { timer = setTimeout(done, 2500, false); })])) return unreadable();
    const read = key => (io.getStrict || io.get)('kv', key);
    const [raw, ...archives] = await Promise.all((io.getStrict ? rowKeys : [PARTY_SAVE]).map(read));
    const save = today(recover(restoredParty(raw), ...archives));
    if (!current(io, rows)) return unreadable();
    origin.set(save, rows);
    return save;
  }
  catch { return unreadable(); } // no new invitation on an unreadable row
  finally { clearTimeout(timer); }
}
export function saveParty(save, io = db) {
  if (!save || typeof save !== 'object' || origin.get(save) === null) return Promise.resolve(false);
  if (!origin.has(save)) origin.set(save, versions(io));
  const rows = origin.get(save);
  const copy = restoredParty(save);
  tail = tail.then(async () => {
    try {
      let historyTemporary = false;
      if (!current(io, rows)) return false;
      if (io.getStrict) {
        const [kept, spare] = await Promise.all([PARTY_KEPT, PARTY_SPARE].map(key => io.getStrict('kv', key)));
        recover(copy, kept, spare);
        const held = archived(copy);
        if (!current(io, rows)) return false;
        const content = JSON.stringify(held);
        if (held.length && content !== JSON.stringify(kept?.held)) {
          if (await io.put('kv', PARTY_KEPT, { v: 1, held }, rows.get(PARTY_KEPT)) === false) return false;
        }
        const status = io.status?.();
        const temporary = io.rowTemporary?.('kv', PARTY_KEPT) ?? (status?.persistent === false);
        if (held.length && temporary && !status?.isolated && content !== JSON.stringify(spare?.held)) {
          if (!current(io, rows) || await io.put('kv', PARTY_SPARE, { v: 1, held }, rows.get(PARTY_SPARE)) === false) return false;
        }
        if (held.length && temporary && !status?.isolated && io.rowTemporary?.('kv', PARTY_SPARE)) {
          historyTemporary = true;
          keepForReplay(copy);
        }
      }
      if (!current(io, rows) || await io.put('kv', PARTY_SAVE, copy, rows.get(PARTY_SAVE)) === false) return false;
      return !historyTemporary;
    }
    catch (e) { console.info('[party] save skipped', e?.name); return false; }
  });
  return tail;
}
export const todayKey = () => dayOf(seasonNow());
