// Pure projections of local records. A visit, a shop day or a replay can
// never substitute for a different date on the device's calendar.
import { actual, ROAD } from './road.js';
const list = xs => Array.isArray(xs) ? xs : [];
export function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d?-\d\d?$/.test(value)) return '';
  const [y,m,d] = value.split('-').map(Number);
  const key = [y,String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
  const t = new Date(Date.UTC(y,m-1,d));
  return t.toISOString().slice(0,10) === key ? key : '';
}
const timely = (day,today) => !!date(day) && date(day) <= today;
const clear = row => !row.shown && !row.hint && !row.eased && !row.exposed && !row.asked &&
  !row.tap && !row.scribble && !row.rushed && !row.picked && !row.erased &&
  (row.most == null || row.most === 'none' || row.most === 0 || row.most === 1);
const newest = rows => rows.sort((a,b) => b.day.localeCompare(a.day));
function different(rows,distinct) {
  for (const a of rows) {
    const b = rows.find(b => a.day !== b.day && distinct(a,b));
    if (b) return [b,a];
  }
  return [];
}
function examples(record,today,allow) {
  // Each ladder keeps at most two eligible day/picture pairs. Never use a
  // cached "owned" bit, a stage reached by practice, or a paper invitation.
  const valid = list(record?.evidence).filter(e => timely(e?.day,today) &&
    typeof e.problem === 'string' && e.problem && clear(e) &&
    (e.help == null || e.help === 'none') && allow(e));
  return different(newest(valid.map(e => ({day:date(e.day),problem:e.problem}))),
    (a,b) => a.problem !== b.problem);
}

export const words = ['RAYNA','CAT','HAT','MAMA','BA','DADA','BAT','RAT','MAT'];
export function memory(book,today) {
  return newest(words.flatMap(word => {
    const r = book?.words?.[word];
    const pair = examples(r,today,e => list(r.hers).includes(e.day) && !list(book.exposed?.[word]).includes(e.day));
    return pair.length ? [{word,day:pair[1].day,first:pair[0].day}] : [];
  }));
}

export function storyFacts(book,today) {
  const facts = [];
  for (const [id,name] of [['stones','The floating stones'],['squirrel','The squirrel']]) {
    const s = book?.stories?.[id];
    if (!s || !(s.told > 0)) continue;
    const pair = examples(s.rec,today,e => /^order-[0-3]$/.test(e.problem));
    const end = list(s.last).findLast(e => e?.step === 'end' && timely(e.day,today));
    if (!end && !pair.length) continue;
    const text = pair.length ?
      'She put the pictures in order and picked the right picture for “why” on two days without a game hint.' :
      'She reached the end of the scene.';
    facts.push({id,name,day:date(end?.day) || pair[1].day,text,ordered:!!pair.length});
  }
  return newest(facts);
}

const quantity = n => Number.isInteger(n) && n > 0 && n <= 20;
const inkSource = how => how === 'numeral' || how === 'tally';
const sum = p => list(p.parts).length === 2 && p.parts.every(quantity) &&
  quantity(p.need) && p.parts[0]+p.parts[1] === p.need;
const key = xs => [...xs].sort().join('/');
function cleanSum(p,today) {
  return timely(p?.day,today) && p.eligible === true && sum(p) && list(p.who).length === 2 &&
    p.who.every(id => typeof id === 'string' && /^[a-z]+$/.test(id)) && p.who[0] !== p.who[1] &&
    inkSource(p.how) && clear(p) && p.slips === 0 && p.help === 'none' && p.before === 0 &&
    p.need === p.read && p.got === p.read;
}
function writtenOrder(p,today) {
  return timely(p?.date,today) && quantity(p.need) && p.good !== 'coin1' &&
    Number.isInteger(p.read) && p.read >= 0 && p.read <= 20 && inkSource(p.how) &&
    list(p.ink).length && p.ink.every(l => list(l?.p).length &&
      l.p.every(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])));
}
function describeOrder(p) {
  const more = p.before > 0 || p.slips > 0;
  const parts = list(p.parts);
  const forWhom = !more && parts.length >= 2 && parts.every(quantity) &&
    parts.reduce((a,b)=>a+b,0)===p.need ? parts.join(' and ') : p.need + (more ? ' more' : '');
  const asked = p.help === 'shown' ? ' (she traced it)' : p.help === 'hint' ? ' (after an example)' : '';
  const line = p.how === 'tally' ? 'Made ' + p.read + (p.read===1 ? ' mark' : ' marks') :
    p.read === p.need ? 'Wrote ' + p.read : 'The shop read ' + p.read;
  if (p.read !== p.need) return line + ' for ' + forWhom + asked + '.';
  const task = more ? 'Needed ' + p.need + ' more' :
    sum(p) ? parts.join(' + ') : 'Order of ' + p.need;
  return task + ' · ' + line + asked + '. Correct.';
}
export function shopFacts(book,today) {
  const orders = newest(list(book?.pairs).filter(p => cleanSum(p,today)).map(p => ({...p,day:date(p.day)})));
  const pair = different(orders,(a,b) => key(a.parts) !== key(b.parts) && !a.who.some(w => b.who.includes(w)));
  // Show the real attempts together. Only a clean first slip can suggest
  // something to try at home or support an independent sum.
  const ink = list(book?.slips).filter(p=>writtenOrder(p,today));
  const recent = ink.slice(-3).reverse().map(p=>({slip:p,text:describeOrder(p)}));
  const slip = ink.findLast(p=>p.need === p.read && p.eligible === true &&
    p.help === 'none' && p.slips === 0 && clear(p));
  const saved = new Set();
  for (const e of list(book?.choices)) {
    if (e?.id !== 'save' || !Number.isSafeInteger(e.jar) || e.jar < 1 || !Number.isSafeInteger(e.at) || e.at <= 0) continue;
    const d = new Date(e.at), day = date([d.getFullYear(),d.getMonth()+1,d.getDate()].join('-'));
    if (day && day <= today) saved.add(day);
  }
  return {day:date(slip?.date) || orders[0]?.day, order:orders[0], pair, slip, recent, saved:saved.size};
}

// A single invitation for something away from the screen, based on a
// finished activity. Use calendar dates for ties between different rooms.
export function tonight(books,today) {
  const ideas = [];
  const offer = (day,text,word) => {
    if (timely(day,today)) ideas.push({day:date(day),text,word});
  };
  const paper = books.words?.paper?.asked;
  const invite = word => 'Give her a crayon and ask her to write ' + word + ' on blank paper.';
  if (words.includes(paper?.word)) offer(paper.day,invite(paper.word),paper.word);
  for (const story of storyFacts(books.stories,today)) offer(story.day,story.id === 'stones' ?
    'Ask her to tell you what happened to the stones when Ram’s name went on them.' :
    'Ask her to tell you how the squirrel got its stripes.');
  for (const word of words) {
    const rec = books.words?.words?.[word];
    if (rec?.lastDay && rec.visits > 0) offer(rec.lastDay,invite(word),word);
  }
  const shop = shopFacts(books.shop,today);
  if (shop.day) offer(shop.day,'Ask how many rotis to make for everyone. Let her write it down for you.');
  for (const e of list(books.road?.goes?.recent).filter(actual).reverse()) {
    if (!e.miss) offer(e.day,e.stop === 2 ?
      'Give her a few blocks. Can she make stairs for a toy?' :
      e.stop === 7 ? 'Put a toy just out of reach. Ask her to make a tool to bring it closer.' :
      'Lay a piece of paper across two books. Can she make it hold a toy?');
  }
  const game = books.green;
  const tips = [
    'Roll a ball between two toys. A third wants to play. Ask her, “What could he do first?”',
    'Let her pick one friend to invite over. Put a ball where they can both reach it.',
    'Arrive a little early at the park. Watch together and ask, “What are they playing?”',
    'Give her something that fits the game, like chalk or a ball. Stay close and let her do the talking.',
    'Try this with two toys. One is busy. The other says, “That’s fine.” Who else can play?',
    'Offer a high five and say what you saw. “You went over and rolled it back.”',
  ];
  const tip = game?.later ? 4 : Math.max(0,(game?.games || 1)-1) % tips.length;
  for (const day of Object.values(game?.played || {})) offer(day,tips[tip]);
  for (const [day,entry] of Object.entries(books.kites?.days || {})) {
    if (entry?.made > 0) offer(day,'Ask her to draw a kite on paper. What would she put on its tail?');
  }
  return newest(ideas)[0];
}

// Each open miss is counted once, even if she leaves. A retry may follow an
// earlier hint on the problem. It says nothing about solving without help.
export function retries(books,today) {
  const first = Date.parse(today)-6*86400000;
  const recent = day => timely(day,today) && Date.parse(date(day)) >= first;
  const out = {misses:0,retries:0,returns:0,further:0};
  const sources = [books.road,books.words,books.shop,books.kites,
    books.stories?.stories?.stones,books.stories?.stories?.squirrel];
  for (const source of sources) {
    const open = new Map();
    for (const e of list(source?.goes?.recent)) {
      if (e?.type !== 'go' || !e.problem || typeof e.miss !== 'boolean' || !recent(e.day) ||
          e.tap || e.scribble || e.why === 'knot' || (source === books.road && !actual(e))) continue;
      const prev = open.get(e.problem);
      if (prev) {
        if (e.returned === true) out.returns++;
        if (e.own === true && (e.help === 0 || e.help === 1)) out.retries++;
        // A moved start alone doesn't show a bridge carried Bear farther.
        if (source === books.road && e.stop === 1 && e.changed === true &&
            Number.isFinite(e.reach) && Number.isFinite(prev.reach) && e.reach-prev.reach >= .06) out.further++;
      }
      if (e.miss) { out.misses++; open.set(e.problem,e); }
      else open.delete(e.problem);
    }
  }
  return out;
}

const keys = {road:ROAD, words:'next:her-words:v1', shop:'next:shop-day:v1',
  stories:'next:story-box:v1', kites:'next:kites:v1', green:'next:tinu:v1'};
async function readable(name,raw) {
  if (name==='road') return (await import('../road/book.js')).validRoad(raw);
  if (name==='words') return (await import('../words/valid.js')).validWords(raw);
  if (name==='shop') return (await import('../business/valid.js')).validDay(raw);
  if (name==='stories') return (await import('../mandir/stories/teller.js')).validBook(raw);
  if (name==='green') return (await import('../tinu.js')).validBunny(raw);
  return raw?.v===1 && raw.days && typeof raw.days==='object' && !Array.isArray(raw.days);
}
export async function readBooks(io) {
  // Use strict reads independently so one unavailable room can't blank
  // another. Opening this card never runs a room's migration or autosave.
  const rows = await Promise.all(Object.entries(keys).map(async ([name,key]) => {
    try {
      const raw = await io.getStrict('kv',key);
      return [name,raw === undefined ? {} : await readable(name,raw) ? raw : null];
    } catch { return [name,null]; }
  }));
  return Object.fromEntries(rows);
}
