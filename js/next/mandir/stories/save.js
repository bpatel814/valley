import { setAside } from '../../recovery.js';
import { STORY_KEY, openBook, freshStone } from './stone.js';
import { freshSquirrel } from './pebbles.js';
import { names, validBook } from './teller.js';

export function recoverBook(raw) {
  const book=openBook();
  if (raw?.v!==1 || !raw.stories || typeof raw.stories!=='object' || Array.isArray(raw.stories)) return book;
  if (raw.seen===true) book.seen=true;
  // Resolve the squirrel first. An unfinished two-part telling needs its first page.
  for (const id of ['squirrel','stones']) {
    const old=raw.stories[id];
    if (!old || typeof old!=='object') continue;
    const fits=story=>validBook({...book,stories:{...book.stories,[id]:story}});
    if (fits(old)) {
      book.stories[id]=old;
      continue;
    }
    // Keep a complete history together. Never manufacture a missing page or
    // infer a win from a half-finished telling.
    const {first,last,told,now}=old;
    let story={told:0,last:[],now:id==='stones' ? freshStone() : freshSquirrel()};
    if (fits({...story,first,last,told})) story={...story,first,last,told};
    const playable=fits({...story,now});
    if (playable) story.now=now;
    if (id==='squirrel' && !playable && !story.told) continue;
    if (id==='squirrel' && !playable) story.now=freshSquirrel(story.told);
    for (const key of ['title','days','goes','rec','latestOrders','play']) {
      if (key==='play' && !playable) continue;
      if (old[key] && fits({...story,[key]:old[key]})) story[key]=old[key];
    }
    book.stories[id]=story;
  }
  const other=Object.entries(raw.stories).filter(([id])=>!names.includes(id));
  book.stories={...book.stories,...Object.fromEntries(other)};
  return book;
}

// Only mounting the room may replace the row. Hold the original generation
// across read, archive and write.
export async function loadBook(db,version) {
  const current=()=>version===db.rowVersion('kv',STORY_KEY);
  const raw=await db.getStrict('kv',STORY_KEY);
  if (!current()) throw Error('The story box changed.');
  if (raw===undefined || validBook(raw)) return structuredClone(openBook(raw));
  const book=recoverBook(raw);
  await setAside(STORY_KEY,raw,version,db);
  if (!current() || !validBook(book) ||
      !await db.put('kv',STORY_KEY,structuredClone(book),version) || !current()) {
    throw Error('The story box changed.');
  }
  return structuredClone(book);
}
