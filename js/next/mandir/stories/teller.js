// The next picture and every half-finished job are saved on the same page.
import { makeLadder } from '../../ladder.js';
import { freshStone, validDraft, openBook } from './stone.js';

import { freshSquirrel, goodSquirrel } from './pebbles.js';

const ladder = makeLadder({max:4});
const integer = n => Number.isSafeInteger(n) && n >= 0;
const dayOK = day => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day);
const steps = ['play','order','count','lamp','why','joke','show','job','end'];
const help = h => ['none','hint','shown'].includes(h);
export const names = Object.freeze(['stones','squirrel']);
export function available(book,day,ready=true) {
  const {stones,squirrel}=book.stories;
  const unlocked=squirrel || (dayOK(day) && stones.first && stones.first.day<day);
  return ready && unlocked ? names : ['stones'];
}
export const sceneFor=(id,p)=>p.whole ? names[p.round] : id;
export const titleWord=id=>id==='stones' ? 'RAM':'SAND';
export const owned = story => ladder.owned(story?.rec);

function validTitle(t,done,word) {
  return t?.word===word && typeof t.aided==='boolean' &&
    (done ? t.step==='push' && validDraft(t.draft,word) && t.draft.cells.every(c=>c.char)
      : t.step==='write' && (t.draft===null || validDraft(t.draft,word)));
}

function recordOK(rec) {
  return ['turn','level','wins','clean','shown'].every(key=>integer(rec?.[key])) &&
    rec.level<=4 && typeof rec.ease==='boolean' && Array.isArray(rec.evidence) &&
    rec.evidence.every(e=>dayOK(e?.day) && typeof e.problem==='string');
}

function progressOK(p,story,id) {
  if (p.interrupted!==undefined && (p.interrupted!==true || p.rung!==0 || p.title || p.whole ||
    p.show || p.joke || !['play','end'].includes(p.step))) return false;
  if (!steps.includes(p.step) || !integer(p.rung) || p.rung>4 ||
      !integer(p.version) || p.version>3 || !integer(p.visit) || !p.visit ||
      !integer(p.slips) || !help(p.help) || !integer(p.pos) || p.pos>4 ||
      ['quiet','prediction','title','joke'].some(k=>typeof p[k]!=='boolean') ||
      p.quiet!==(p.rung>=3 || !!p.whole) || p.prediction!==(p.rung===1 && !p.whole) ||
      (p.whole && ![0,1].includes(p.round)) || (p.step==='job' && !p.whole) ||
      (p.puppet && !goodSquirrel(p.puppet)) || (p.step==='show' && !p.show)) return false;
  const done=story.now.step==='end';
  if (p.step==='count') return id==='stones' && story.now.step==='build' && p.visit>=6 && !p.counted;
  if (p.step==='play') return !done;
  if (p.step==='order') {
    if (p.pos>=4 || (!p.rung && !p.whole)) return false;
    if (p.prediction && id==='squirrel') return (p.pos===1 && story.now.step==='sand') ||
      (p.pos===3 && story.now.step==='stroke');
    if (p.prediction) return (p.pos===1 && story.now.step==='write') ||
      (p.pos===3 && story.now.step==='build' && story.now.placed===1);
    return done || (p.quiet && p.pos<2 && story.now.step===(id==='stones'?'plain':'heavy'));
  }
  if (!done || (p.step==='lamp' && p.pos!==4)) return false;
  if (p.inscription) return p.step==='end' && p.title && validTitle(p.inscription,!!story.title,titleWord(id));
  return true;
}

function checkStory(story,id) {
  if (id==='squirrel' && (!integer(story.told) || !goodSquirrel(story.now) ||
      !Array.isArray(story.last) || story.last.length!==Math.min(story.told,3) ||
      story.last.some(page=>!goodSquirrel(page) || page.step!=='end') ||
      (story.told ? !goodSquirrel(story.first) || story.first.step!=='end' : !!story.first || story.now.step==='end') ||
      (story.goes && (!Array.isArray(story.goes.recent) || !story.goes.open)))) {
    throw Error('Unreadable squirrel marks');
  }
  const {rec,play,first,title}=story;
  if ((title && !validTitle(title,true,titleWord(id))) || (first && !dayOK(first.day)) ||
    story.last.some(s=>!dayOK(s.day)) || (rec && !recordOK(rec)) ||
    (play && (!rec || !progressOK(play,story,id))) ||
    (story.days && (!Array.isArray(story.days) || !story.days.every(dayOK))) ||
    (story.latestOrders && (!Array.isArray(story.latestOrders) || !story.latestOrders.every(
      row=>dayOK(row?.day) && integer(row.slips) && help(row.help))))) {
    throw Error('Unreadable story progress');
  }
}

export function checkBook(book) {
  for (const id of names) {
    const story=book.stories[id];
    if (story===undefined) continue;
    checkStory(story,id);
    if (story.play?.whole && !book.stories.squirrel?.first) throw Error('Unfinished bridge');
  }
  return book;
}

export function validBook(raw) {
  if (raw===undefined) return false;
  try { checkBook(openBook(raw)); return true; } catch { return false; }
}

export function begin(book,id,day,ready=true) {
  if (!available(book,day,ready).includes(id)) return null;
  const story=book.stories[id] ||= {told:0,last:[]};
  if (story.play && (story.play.step!=='end' || !story.play.recorded)) return story.play;
  story.rec ||= ladder.start();
  if (!story.now || story.now.step==='end') story.now=id==='stones' ? freshStone():freshSquirrel(story.told);
  // Her picture survived but its ordering job didn't. Finish the picture
  // without guessing which predictions she has already made.
  const interrupted=story.now.step!==(id==='stones' ? 'plain':'heavy');
  // A half-finished telling keeps its own number even if she turns to the other door.
  const told=names.reduce((sum,key)=>sum+(book.stories[key]?.told || 0),0);
  const visit=Math.max(told,...names.map(key=>book.stories[key]?.play?.visit || 0))+1;
  const rung=interrupted ? 0 : ladder.next(story.rec);
  const whole=!!(!interrupted && ready && visit>=20 && visit%4===0 && book.stories.squirrel?.first);
  // The quiet retelling starts at the doors and pauses at the writing picture.
  return story.play={
    step:rung>=3 && !whole ? 'order' : 'play', rung, visit, pos:0, slips:0, help:'none',
    prediction:rung===1 && !whole, quiet:rung>=3 || whole, joke:!interrupted && visit===10,
    whole,round:0,show:!interrupted && visit===5 && available(book,day,ready).length===2,
    ...(interrupted ? {interrupted:true} : {}),
    title:rung===4 && !story.title, version:story.told%4,
  };
}

// Alternate the last missing stone and the last two. Never interrupt
// either prediction, or ask the same question twice after a reload.
export function countGap(p,placed) {
  if (p.interrupted || p.visit<6 || p.prediction || p.counted || placed!==1+(p.visit%2)) return false;
  p.step='count';
  return true;
}

export function predict(p,pos) {
  if (!p.prediction || p.pos>=pos) return false;
  p.pos=pos;
  p.step='order';
  return true;
}

export function afterPlay(p) {
  if (p.show) p.step='show';
  else if (p.joke) p.step='joke';
  else if (p.whole) { p.step='order'; p.pos=0; }
  else if (p.prediction) p.step='lamp';
  else p.step=p.rung ? 'order':'end';
}

export function usePicture(p,number) {
  if (p.step!=='order') return false;
  if (number!==p.pos) { p.slips++; return false; }
  p.pos++;
  if (p.prediction || p.quiet && !p.whole && p.pos===2) p.step='play';
  else if (p.pos===4) p.step='lamp';
  return true;
}

export function choices(p) {
  const order=[[2,0,3,1],[1,3,0,2],[3,2,1,0],[2,1,3,0]][p.version];
  if (p.prediction) {
    const alt=p.pos===1 ? 2:1;
    return (p.version+Math.floor(p.pos/2))%2 ? [p.pos,alt]:[alt,p.pos];
  }
  return order.filter(n=>n>=p.pos);
}

export function answered(p) {
  if (p.step==='joke') { p.joke=false; afterPlay(p); }
  else if (p.step==='why') {
    if (p.whole && !p.round) {
      p.round=1;
      p.pos=0;
      p.step='order';
    } else {
      p.answered=true;
      p.step=p.whole ? 'job':'end';
    }
  } else if (p.step==='job') p.step='end';
}

export function finish(story,day) {
  const p=story.play;
  if (!p || p.step!=='end' || p.recorded || p.title && !story.title) return;
  p.recorded=true;
  if (p.interrupted) return;
  story.rec=ladder.done(story.rec,{
    day, problem:'order-'+p.version, help:p.help, slips:p.slips,
    eligible:!p.whole && p.rung>=2 && !p.slips && p.answered===true,
  });
  if (!p.rung) return;
  const result={day,version:p.version,help:p.help,slips:p.slips,rung:p.rung,why:!!p.answered};
  story.firstOrder ||= result;
  story.latestOrders=[...(story.latestOrders || []),result].slice(-3);
}

// Ba tells it all in Gujarati. What there is to do or to answer is said in English too, for her
// first two of each: rungs 0 to 2 are two tellings apiece. Some only ever come once.
const NEW={
  box_choose:()=>true, squirrel_show:()=>true, stone_cat:()=>true, squirrel_wrong:()=>true,
  stone_write:(p,story)=>story.told<2, box_order:p=>p.rung<=2 && !p.whole,
  stone_why:p=>p.rung<=1 && !p.whole, squirrel_why:p=>p.rung<=1 && !p.whole, squirrel_gap:p=>p.rung===2 && !p.whole,
  bridge_both:p=>p.visit<28, bridge_job:p=>p.visit<28,
};
export const alsoEnglish=(line,p,story)=>NEW[line]?.(p,story) ? {then:line+'_en'} : undefined;

export function question(p,id='stones') {
  if (p.step==='job') return ['bridge_job','glasses','shoes'];
  if (id==='squirrel') {
    if (p.step==='joke') return ['squirrel_wrong','pebbles','heavy','drum'];
    return p.rung>=2 || p.whole ? ['squirrel_gap','wobble','rain','night']:['squirrel_why','pebbles','fast','flower'];
  }
  return p.step==='joke' ? ['stone_cat','hanuman','cat','fish'] : ['stone_why','name','balloon','fish'];
}
