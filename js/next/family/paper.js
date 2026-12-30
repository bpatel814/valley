import db from '../../state/db.js';
import { today } from '../../state/session.js';
import { words } from './evidence.js';
import { setAside } from '../recovery.js';

export const PAPER = 'next:paper:v1';
export const activities = {word:'Write MAMA', number:'Write 4', count:'Count out 7 things', story:'Tell a story', person:'Draw a person'};
export const choices = ['By herself','With help','Not yet'];
const record = x => x && typeof x === 'object' && !Array.isArray(x);
const valid = key => Object.hasOwn(activities,key) || words.includes(key);

function day(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(s)) return false;
  const stamp = Date.parse(s+'T00:00:00Z');
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10) === s;
}
export function validPaper(data) {
  return !!(record(data) && data.v === 1 && record(data.answers) &&
    Object.entries(data.answers).every(([key,a]) => valid(key) &&
      record(a) && choices.includes(a.choice) && day(a.day)));
}

export function recoverPaper(row) {
  if (row?.v!==1 || !record(row.answers)) return null;
  const answers=Object.entries(row.answers).filter(([key,a])=>validPaper({v:1,answers:{[key]:a}}));
  return answers.length ? {...row,answers:Object.fromEntries(answers)} : null;
}

export async function openPaper(io = db) {
  const version = io.rowVersion('kv',PAPER);
  const raw = await io.getStrict('kv',PAPER);
  const data = raw === undefined ? {v:1, answers:{}} : validPaper(raw) ? raw : recoverPaper(raw);
  if (!validPaper(data)) {
    throw Error('Cannot read paper notes');
  }
  // A restore while the page is open must invalidate this editor. Keep an
  // attempted answer separate until put completes, including in memory mode.
  let notes = data, pending = false, damaged = raw!==undefined && data!==raw;
  return {
    get answers() { return notes.answers; },
    get temporary() { return io.isMemory() || io.rowTemporary('kv',PAPER); },
    async choose(key,choice) {
      if (pending || !valid(key) || !choices.includes(choice)) return false;
      if (notes.answers[key]?.choice === choice) return true;
      pending = true;
      const next = {...notes, answers:{...notes.answers,[key]:{choice,day:today()}}};
      try {
        if (damaged) {
          await setAside(PAPER,raw,version,io);
          damaged=false;
        }
        if (await io.put('kv',PAPER,next,version) === false) return false;
        notes = next;
        return true;
      } finally { pending = false; }
    }
  };
}

export function paperFold(editor, el, when, word) {
  const fold = el('details','gr-fold');
  const summary = el('summary');
  fold.append(summary);
  if (!editor) {
    summary.textContent = 'Paper notes unavailable';
    fold.append(el('p','rv-note','Close and reopen the game to read your notes.'));
    return fold;
  }
  fold.append(el('p','rv-note','Optional · Try any of these away from the iPad. Mark what you saw. You can change a note here.'));
  const status = el('p','rv-note');
  status.setAttribute('role','status');
  const rows = [];
  function refresh() {
    summary.textContent = Object.keys(editor.answers).length ? 'Your notes from home' : 'Before we start · 2 minutes';
    for (const {key,buttons,date} of rows) {
      const answer = editor.answers[key];
      date.textContent = answer ? when(answer.day,today()) : '';
      for (const b of buttons.children) {
        b.disabled = false;
        b.setAttribute('aria-pressed',String(b.textContent === answer?.choice));
      }
    }
    status.textContent = editor.temporary ? 'Temporary play. Notes may disappear when you close the game.' : '';
  }
  const invited = words.filter(w => w === word || editor.answers[w]);
  const tasks = [...invited.map(w => [w,'On paper · ' + w]), ...Object.entries(activities)];
  for (const [key,task] of tasks) {
    if (invited.length && key === 'word') fold.append(el('h3','rv-h3','Before we start'));
    const label = el('legend','',task), date = el('small');
    label.append(' ',date);
    const row = el('fieldset'), buttons = el('div','gr-choices');
    rows.push({key,buttons,date});
    for (const choice of choices) {
      const b = el('button','',choice);
      b.type = 'button';
      b.onclick = async () => {
        for (const button of fold.querySelectorAll('button')) button.disabled = true;
        try {
          if (await editor.choose(key,choice)) return refresh();
        } catch { /* Leave the previous choice visible and refuse stale edits. */ }
        status.textContent = 'This change wasn’t saved. Reopen Grown-ups and try again.';
      };
      buttons.append(b);
    }
    row.append(label,buttons); fold.append(row);
  }
  fold.append(status);
  refresh();
  return fold;
}
