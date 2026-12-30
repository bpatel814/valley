// growth.js - for the grown-up: her own marks then and now, what she does by herself, and
// what she is working on. Real lines from her saves, plain counts, nothing invented: where
// there is only one example it says so, and help is called help.
import { ready, growth, written } from './writing-memory.js';
import { cardWord } from './words/showable.js';
import { marksSVG } from './ink-paint.js';
import { loadAlong } from './along/save.js';
import { pictureById } from './along/pictures.js';
import { loadCrawl } from './crawl/save.js';
import db from '../state/db.js';
import { openPaper, paperFold } from './family/paper.js';
import { roadView } from './family/road.js';
import { date as dateKey, readBooks, memory, retries, shopFacts, storyFacts, tonight } from './family/evidence.js';
import { style } from './family/style.js';
import settings from '../state/settings.js';

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${NUM[n] || n} times`;
/** "R, A and Y" */
export const listed = items => items.length < 2 ? items[0] || '' : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
const HOW = { alone: 'by herself', mended: 'fixed it herself', helped: 'with some help' };
export function when(day, today) {
  const [y, m, d] = String(day || '').split('-').map(Number); if (!d) return 'earlier';
  if (day === today) return 'today'; const gap = Math.round((Date.parse(today) - Date.parse(day)) / 86400000); if (gap === 1) return 'yesterday';
  return `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${d}${today && Number(today.slice(0, 4)) !== y ? `, ${y}` : ''}`;
}
export const localDay = at => { const d = new Date(at); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };

/** Lines kept as { c, p: [[x, y]] } as marks for marksSVG. */
export function inkMarks(ink, width = 4.4) {
  const all = (ink || []).flatMap(l => l.p || []); if (!all.length) return null; const xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs) - 5, y0 = Math.min(...ys) - 5, r = v => Math.round(v * 10) / 10;
  return { w: r(Math.max(...xs) - x0 + 5), h: r(Math.max(...ys) - y0 + 5), strokes: ink.map(l => ({ color: l.c || '#4a3b34', width, points: l.p.map(p => [r(p[0] - x0), r(p[1] - y0)]) })) };
}

const PAGE = ['on a wide road', 'on a thin line', 'on dots', 'on a blank page, looking at a picture', 'from memory'];
const SHORT = ['wide road', 'thin line', 'dots', 'blank page', 'from memory'];
const NEXT_PAGE = ['the road becomes a thin line', 'the line becomes dots', 'the dots go and the page is blank', 'the picture is put away and she draws from memory'];
const NEXT_WAY = ['the road becomes a thin line', 'the line becomes dots', 'only the leaves are left'];

/**
 * Pure. What to show a grown-up.
 *   words   rows from writing-memory growth(): { word, times, alone, mended, helped, first, latest }
 *   letters { R: { stage, alone, mended, helped } }      along, crawl: their saves      own: her name
 * -> { pairs: [{ title, then: {when, how, marks}, now, same }], alone: [text], working: [text], tryThis }
 */
export function read({ words = [], letters = {}, along = null, crawl = null, own = 'RAYNA', today = localDay(Date.now()) } = {}) {
  const pairs = [], alone = [], working = [], side = e => e && { when: when(e.day, today), how: [HOW[e.how], e.page].filter(Boolean).join(', '), marks: e.marks }, far = p => p.days;
  const between = (a, b) => Math.max(0, Math.round((Date.parse(b.day) - Date.parse(a.day)) / 86400000)) || 0;
  const pair = (title, a, b) => { if (!a?.marks && !b?.marks) return null; const same = !a?.marks || !b?.marks || a === b || JSON.stringify(a.marks) === JSON.stringify(b.marks); return { title, then: side(a?.marks ? a : b), now: same ? null : side(b), days: same ? -1 : between(a, b) }; };

  // Her name first, then whatever word has the longest story.
  const rows = words.filter(w => cardWord(w?.word) && (w.first || w.latest)), name = rows.find(w => w.word === own), rest = rows.filter(w => w !== name).map(w => [w, pair(w.word, w.first, w.latest)]).filter(e => e[1]).sort((a, b) => far(b[1]) - far(a[1]) || b[0].times - a[0].times);
  if (name) { const p = pair('Her name', name.first, name.latest); if (p) pairs.push(p); } if (rest[0]) pairs.push(rest[0][1]);
  const drawn = Object.entries(along?.made || {}).filter(([id, list]) => id !== 'own' && pictureById(id) && list.length).map(([id, list]) => { const e = m => ({ day: localDay(m.at), how: m.how, page: SHORT[m.level], marks: inkMarks(m.ink) }); return { id, list, p: pair('Her ' + pictureById(id).label, e(list[0]), e(list.at(-1))) }; }).filter(d => d.p);
  const best = [...drawn].sort((a, b) => far(b.p) - far(a.p) || b.list.length - a.list.length)[0]; if (best) pairs.push(best.p);

  // By herself: finished with no clue and no second go. What was on the page is said too.
  const by = rows.filter(w => w.alone > 0).sort((a, b) => (b.word === own) - (a.word === own) || b.alone - a.alone);
  if (by.length) alone.push(`Wrote ${listed(by.slice(0, 4).map(w => w.word))} without needing a hint${by[0].alone > 1 ? `, ${by.length > 1 ? by[0].word + ' ' : ''}${times(by[0].alone)}` : ''}.`);
  const capitals = Object.entries(letters).filter(([char]) => /^[A-Z]$/.test(char));
  const known = capitals.filter(([, l]) => l.alone > 0), blank = known.filter(([, l]) => l.stage >= 4).map(([c]) => c).sort(), dots = known.filter(([, l]) => l.stage === 3).map(([c]) => c).sort();
  if (blank.length) alone.push(`${listed(blank)} on blank paper.`); if (dots.length) alone.push(`${listed(dots)} from the starting ${dots.length > 1 ? 'dots' : 'dot'} only.`);
  const free = drawn.flatMap(d => d.list.filter(m => m.how === 'alone' && m.level >= 3).map(m => ({ label: pictureById(d.id).label, level: m.level }))).sort((a, b) => b.level - a.level);
  const seen = [...new Map(free.reverse().map(f => [f.label, f])).values()].reverse(); for (const level of [4, 3]) { const l = [...new Set(seen.filter(f => f.level === level).map(f => f.label))].slice(0, 4); if (l.length) alone.push(`Drew ${listed(l.map(x => (/^[aeiou]/i.test(x) ? 'an ' : 'a ') + x))} ${PAGE[level]}.`); }
  if (along?.made?.own?.length) alone.push(`Made up ${along.made.own.length > 1 ? 'pictures' : 'a picture'} of her own on a clean sheet.`);
  if (crawl?.count) alone.push(`Walked the caterpillar all the way home ${times(crawl.count)}.`);

  // Working on: where help was needed, most of it first. Three things at most.
  const hard = capitals.map(([c, l]) => ({ c, l, need: l.helped * 2 + l.mended - l.alone * 0.5 })).filter(e => e.need > 0 && e.l.stage < 4).sort((a, b) => b.need - a.need).slice(0, 3).map(e => e.c);
  if (hard.length) working.push(`${hard.length > 1 ? 'The letters' : 'The letter'} ${listed(hard)}. The game shows a bit more of ${hard.length > 1 ? 'those' : 'that one'} and takes it away as she manages alone.`);
  if (along && (along.count || drawn.length) && along.level < 4) working.push(`Pictures ${PAGE[along.level]}. When she can do ${along.level < 2 ? 'two' : 'it on two different days'} alone, ${NEXT_PAGE[along.level]}.`);
  if (crawl && (crawl.leg || crawl.count || crawl.at) && crawl.level < 3) working.push(`Hills, loops, corners and a spiral for the caterpillar, ${PAGE[crawl.level]}. Next, ${NEXT_WAY[crawl.level]}.`);

  const paper = hard[0] ? `Write a big ${hard[0]} together on paper, one line each. Then leave her to try it alone.` : pairs.length ? 'Ask her to draw one of these for you on paper, and leave her to it. She tries longest when nobody is telling her how.' : '';
  return { pairs: pairs.slice(0, 3), alone: alone.slice(0, 5), working: working.slice(0, 3), tryThis: paper };
}

export async function gather({ today } = {}) {
  const [shelf, names, along, crawl] = await Promise.all([ready(), written(), loadAlong().catch(() => null), loadCrawl().catch(() => null)]);
  const own = settings.get()?.valleyProfile === 'veer' ? 'VEER' : 'RAYNA', ids = [...new Set([own, ...names.filter(cardWord)])];
  return read({ words: (await Promise.all(ids.map(w => growth(w).catch(() => null)))).filter(Boolean), letters: shelf.letters, along, crawl, own, ...(today ? { today } : {}) });
}

// ------------------------------------------------------------------ the page
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
function dress() { if (!document.querySelector('link[href*="css/next/growth.css"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: './css/next/growth.css' })); }
function paper(side, label, title) {
  const box = el('figure', 'gr-paper'), sheet = el('div', 'gr-sheet' + (side.marks.w > side.marks.h * 1.7 ? ' is-wide' : ''));
  const marks = side.marks;
  if (![marks.w,marks.h].every(Number.isFinite) || !Array.isArray(marks.strokes) ||
      !marks.strokes.every(s => Array.isArray(s?.points) && s.points.length &&
        s.points.every(p => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1])))) {
    sheet.textContent = 'Ink unavailable';
  } else sheet.innerHTML = marksSVG(marks,{className:'gr-ink',label:title + ', ' + label});
  const cap = el('figcaption');
  // Early saves don't say whether a model was visible. Their "alone" counter
  // can't establish memory, or who else was in the room.
  const how = side.how?.replace('by herself','no extra hint recorded')
    .replace('fixed it herself','after a correction').replace('with some help','with a guide or hint');
  cap.append(el('b','',label),el('span','',[side.when,how].filter(Boolean).join(', ')));
  box.append(sheet,cap);
  return box;
}

function pair(p) {
  const row = el('div','gr-pair'), two = el('div','gr-two');
  two.append(paper(p.then,p.now ? 'Then' : 'So far',p.title));
  if (p.now) two.append(paper(p.now,'Now',p.title));
  else two.append(el('p','rv-note gr-wait','The next one will stand here beside it.'));
  row.append(el('h3','rv-h3',p.title),two);
  return row;
}

function paintRoad(host,r,today) {
  if (!r) return host.append(el('p','rv-note','Bear’s Road couldn’t be read just now.'));
  if (r.pictures.length) {
    const row = el('div','gr-road');
    for (const p of r.pictures) row.append(paper({...p,when:when(p.day,today)},p.label,r.title));
    host.append(el('p','gr-kicker',r.title || 'Bear’s Road'),row);
  }
  if (r.facts.length) {
    const dl = el('dl');
    for (const [key,value] of r.facts) {
      const fact = el('div');
      fact.append(el('dt','',key),el('dd','',value));
      dl.append(fact);
    }
    const fold = el('details','gr-fold');
    fold.append(el('summary','','Last time on Bear’s Road' + (r.day ? ' · ' + when(r.day,localDay(Date.now())) : '')),dl);
    host.append(fold);
  } else if (!r.pictures.length) host.append(el('p','rv-note','After she tries a crossing on Bear’s Road, look here for her lines.'));
}

const note = text => el('p','rv-note',text);
function week(host,books,today) {
  const w = retries(books,today);
  const missing = [books.road,books.shop,books.words,books.stories,books.kites].includes(null);
  if (!w.misses) return host.append(note(missing ? 'Some tries couldn’t be read just now.' : 'No missed tries saved in the last seven days.'));
  const tries = w.misses === 1 ? 'one miss' : w.misses + ' misses';
  const retry = w.retries ? ' She tried again ' + times(w.retries) + ' before a new hint.' : '';
  const returned = w.returns ? ' She came back to try again ' + times(w.returns) + '.' : '';
  const changed = w.further ? ' Her bridge reached farther ' + times(w.further) + '.' : '';
  host.append(note('The past seven days show ' + tries + '.' + retry + returned + changed));
  if (missing || [books.road,books.shop,books.words,books.kites].some(b => b?.goes?.recent?.length >= 120) ||
      Object.values(books.stories?.stories || {}).some(s => s?.goes?.recent?.length >= 120))
    host.append(note('Only recent tries that could be read are included.'));
}

function writing(host,books,r,today) {
  const drawings = [], writing = [];
  for (const p of r?.pairs || []) (p.title.startsWith('Her ') && p.title !== 'Her name' ? drawings : writing).push(p);
  for (const p of writing) host.append(pair(p));
  if (!writing.length) host.append(el('h3','rv-h3','Her words'),note(r && books.words !== null ? 'Her first saved word will go here.' : 'Her marks couldn’t be read just now.'));
  const remembered = memory(books.words,today);
  if (remembered.length) {
    const proof = el('details','gr-fold');
    proof.append(el('summary','','From memory · ' + listed(remembered.map(p => p.word))),
      note('She wrote each word for two different pictures on two days with no model or game hint.'));
    for (const p of remembered) proof.append(note(p.word + ' · ' + when(p.first,today) + ' and ' + when(p.day,today)));
    host.append(proof);
  } else if (writing.length) host.append(note(books.words === null ? 'Word practice couldn’t be read.' :
    'Look here for words she writes without a model or game hint for different pictures on two days.'));
  return drawings;
}
const sumText = p => p.parts.join(' and ') + ' made ' + p.need;
function numbers(host,shop,today) {
  host.append(el('h3','rv-h3','At the shop'));
  if (!shop) return host.append(note('The shop record couldn’t be read just now.'));
  const {pair:two,order,slip,recent,saved} = shopFacts(shop,today);
  if (two.length) host.append(note('On two days, she ordered the right total for different customers without a game hint.'),
    ...two.map(p => el('p','rv-note gr-sum',when(p.day,today) + ' · ' + sumText(p) + '.')));
  else if (order) host.append(note('One order with no game hint · ' + sumText(order) + '.'));
  else if (!slip && !recent.length) host.append(note('Her handwritten orders will appear here.'));
  for (const {slip,text} of recent) {
    const marks = {w:520,h:330,strokes:slip.ink.filter(l => l?.p?.length).map(l => ({
      color:l.c || '#146d71',width:9,points:l.p.map(([x,y]) => [x*.5+10,y*.31+10])
    }))};
    const row = el('div','gr-two');
    row.append(paper({marks,when:when(dateKey(slip.date),today)},'Her order','Shop'),el('p','rv-note gr-wait',text));
    host.append(row);
  }
  if (saved) host.append(note('She chose to save coins on ' + (saved === 1 ? 'one day.' : saved + ' different days.')));
}
function stories(host,source,today) {
  host.append(el('h3','rv-h3','Stories'));
  if (!source) return host.append(note('The story record couldn’t be read just now.'));
  const facts = storyFacts(source,today);
  if (!facts.length) host.append(note('No finished story scene here yet.'));
  for (const story of facts) {
    const row = note('');
    row.append(el('b','',story.name + '. '),story.text);
    host.append(row);
  }
  if (facts.length) host.append(note('The game can’t hear her retell a story. Ask her to tell you.'));
}

export function paint(host,r,{books = {},editor,today = localDay(Date.now())} = {}) {
  host.replaceChildren();
  const idea = tonight(books,today);
  const quiet = !idea && r && !r.pairs.length && !Object.values(books).some(b => !b || Object.keys(b).length);
  if (quiet) {
    host.append(note('Her first word, drawing or bridge will go here. Look for her tries side by side as she plays.'));
    if (editor !== undefined) host.append(paperFold(editor,el,when));
    return host;
  }
  if (idea) {
    const task = el('div','gr-try');
    task.append(el('h3','rv-h3','Try this tonight'),el('p','',idea.text));
    host.append(task);
  }
  host.append(el('h3','rv-h3','Trying again'));
  week(host,books,today);
  paintRoad(host,books.road === null ? null : roadView(books.road),today);
  const drawings = writing(host,books,r,today);
  numbers(host,books.shop,today);
  stories(host,books.stories,today);
  if (drawings.length) for (const p of drawings) host.append(pair(p));
  else host.append(el('h3','rv-h3','Drawing'),note(r ? 'Her first saved picture from a drawing lesson will go here.' : 'Drawing couldn’t be read just now.'));
  if (editor !== undefined) host.append(paperFold(editor,el,when,idea?.word));
  host.append(el('p','rv-note','From this iPad. The game can record its own hints, but it can’t tell who helped at home.'));
  return host;
}

/** One card for the grown-ups' page. */
export function growthSection(refreshers = []) {
  dress(); style();
  const card = el('section','rv-card gr-card'), body = el('div','gr-body');
  card.append(el('h2','rv-h2','What she tried'),body);
  let turn = 0;
  const fill = async () => {
    const t = ++turn;
    const [r,books,editor] = await Promise.all([
      gather().catch(() => null),
      readBooks(db),
      openPaper().catch(() => null)
    ]);
    if (t === turn) paint(body,r,{books,editor});
  };
  refreshers.push(() => void fill()); void fill(); return card;
}
export default growthSection;
