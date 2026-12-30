import db from '../../../state/db.js';
import { loadPuja, savePuja, visitMandir } from '../../../state/mandir.js';
import { finishPuja } from '../../../world/mandir-puja.js';
import { cleanTrace } from '../../../world/aarti-path.js';
import { interrupted } from './puja.js';
import { BA_SAVE, restoredBa, saveBaStrict, flushBa } from '../../ba/save.js';
import { note } from '../../notes.js';
import session from '../../../state/session.js';

export const MANDIR_SAVE = 'next:mandir:v1';
let tail = Promise.resolve();
const enqueue = work => {
  const next = tail.then(work);
  tail = next.catch(() => {});
  return next;
};
export const flushMandir = () => tail;
async function read() {
  const saved = await db.getStrict('kv', MANDIR_SAVE);
  if (saved != null && (saved.v !== 1 || Array.isArray(saved))) throw new Error('Unknown mandir save');
  return saved ?? { v: 1 };
}
export const loadMandir = () => enqueue(read);
// One room owns this row. Capture its version on entry. Put each interrupted
// gesture on the database writer immediately, without a read on every move.
// A restore or reset invalidates the whole open room's writes.
export async function openAartiSave() {
  const version = db.rowVersion?.('kv',MANDIR_SAVE);
  const saved = await loadMandir();
  return {
    saved,
    save(progress) {
      const snapshot = { ...saved, today:structuredClone(progress) };
      const write = db.put('kv',MANDIR_SAVE,snapshot,version).then(result => {
        if (result === false) throw new Error('Aarti was replaced');
      });
      tail = Promise.all([tail,write]).then(() => {},() => {});
      return write;
    },
  };
}
async function patch(update) {
  const after = { ...await read(), ...update, v: 1 };
  if (await db.put('kv', MANDIR_SAVE, after) === false) throw new Error('Save was replaced');
  return after;
}
export function patchMandir(changes) {
  const snapshot = structuredClone(changes);
  return enqueue(() => patch(snapshot));
}

// A single writer owns the game. Journal the *completed* gesture before
// updating the three older rows through their regular writers. Replaying a
// closing record only fills in missing rows, never resets a partly shared plate.
async function deliver(p, old) {
  if (!interrupted(p, old.done)) throw new Error('Not a completed aarti');
  await flushBa();
  const state = restoredBa(await db.getStrict('kv', BA_SAVE));
  if (state.prasad && state.prasad.turn !== p.turn) throw new Error('Another plate is waiting');
  if (old.done < p.turn) {
    const completed = finishPuja(old, p.day, 0, p).record;
    if (await savePuja(completed) === false) throw new Error('Puja was replaced');
    old = completed;
  }
  const flowers = await visitMandir(p.day);
  state.prasad ??= { turn: p.turn, day: p.day, guest: state.guest?.who || null, at: 0, last: '' };
  const prior = state.did.find(n => n.what === 'aarti' && session.today(n.at) === p.day);
  const trail = cleanTrace(p.trail);
  if (!prior) state.did = note(state.did, { what: 'aarti', trail }, p.at);
  else if (!prior.trail?.length && trail.length) prior.trail = trail;
  await saveBaStrict(state);
  const today = { ...p, stage: 'done' };
  await patch({ today });
  return { state, today, old, flowers };
}

export function completeAarti(progress) {
  const p = { ...structuredClone(progress), stage: 'closing', at: Date.now() };
  return enqueue(async () => {
    const old = await loadPuja();
    if (old.done + 1 !== p.turn || !interrupted(p, old.done)) throw new Error('Already completed or unfinished');
    await patch({ today: p });
    return deliver(p, old);
  });
}

export function recoverAarti() {
  return enqueue(async () => {
    const { today } = await read();
    if (today?.stage !== 'closing') return;
    const old = await loadPuja();
    if (interrupted(today, old.done)) await deliver(today, old);
  });
}
