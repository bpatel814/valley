import db from '../../state/db.js';
import { today } from '../../state/session.js';
import { NOTICE, FIRST_LOOK, FIRST_NUDGE, HELP_AT } from '../timing.js';
import { go, helped, left } from '../goes.js';
import { ROAD_SAVE, begin, loadBook, pack, unpack, page, ladder } from './book.js';
import { recordEvent } from './history.js';
import { canMake, originalBridge, problem, skipRepeat } from './itinerary.js';
import { emptyRiver } from './make-model.js';
export { ROAD_SAVE, validRoad } from './book.js';

function fresh(stop, lap, lines = []) {
  return { stop, lap, lines, base:lines.length, fresh:lines.length, wait:0, notice:false,
    help:0, most:0, asks:false, pending:false, missed:false, mark:false, side:false,
    slips:0, best:0, repeated:0, undos:0, knots:0, solved:false };
}

export async function openRoad({ io = db, now = Date.now, day = today, rooms = {}, chaseFirst = false } = {}) {
  const version = io.rowVersion?.('kv', ROAD_SAVE);
  const book = await loadBook(io);
  let s, touched, parked, leftHere = false;
  const visit = () => book.visits.at(-1);
  function interlude(name) {
    s = { interlude:name, visit:book.visit, house:book.house, sticks:book.sticks, chase:book.chase };
    // Keep their shared picture with this outing, apart from her own attempts.
    if (name === 'make') s.make = visit().make ??= emptyRiver();
  }
  function keepInterlude() {
    if (s.interlude === 'chase') book.chase = s.chase;
  }
  function openNext() {
    const card = book.queue.shift();
    if (!card) return interlude('house');
    const { stop, lap } = card;
    if (card.flag) {
      const i = book.flags.findIndex(f => problem(f) === problem(card));
      if (i < 0) throw Error('The flagged paper could not be found.');
      const [paper] = book.flags.splice(i,1);
      // Keep her ink, the last mark and evidence of the miss. The previous
      // pen contact and hint clock belong to the visit she left.
      s = { ...paper, returning:true, lines:unpack(paper.lines), wait:0, notice:false,
        help:0, most:0, asks:false, offered:false, side:false, repeated:0, undos:0, undid:false, knots:0 };
      delete s.contact;
      Object.defineProperty(s,'justReturned',{value:true}); // opening cue, never saved
      // goes.js also consults the open miss when grading her next try.
      // Retain its timing and comparison, without rewriting any past event.
      const id = problem(s), open = book.goes?.open[id];
      if (open) book.goes.open[id] = { ...open, help:0, most:0, asked:false };
    } else {
      const deck = stop === 4 || stop === 5 ? originalBridge(book) : [];
      if (!deck) throw Error('Her bridge is missing.');
      s = fresh(stop,lap,unpack(deck));
      if (card.warm) s.warm = true;
    }
    if (!book.met.includes(stop)) book.met.push(stop);
    s.visit = book.visit;
    visit().stop = stop;
    touched = null;
  }
  // The database preserves order within a row. Submit now, before pagehide
  // can release our turn, and freeze everything the hand could change next.
  function save() {
    keepInterlude();
    const copy = structuredClone({ ...book, now:page(parked || s) });
    const result = (async () => {
      if (await io.put('kv', ROAD_SAVE, copy, version) === false) throw Error('Road not saved');
    })();
    result.catch(() => {}); // checkpoint and leave observe the failure
    return result;
  }
  function noteLeft() {
    const id = problem(s);
    const open = book.goes?.open[id];
    if (!open || open.leftAt != null) return;
    const event = recordEvent(book,left,now(),id,s.pending ? s.contact.wait : s.wait);
    event.visit = book.visit;
    event.day = day();
    event.help = open.help;
    event.most = s.most;
    event.asked = !!open.asked;
    visit().left.push(id);
  }
  function next() {
    if (s.done) return;
    if (s.interlude === 'chase') {
      keepInterlude();
      if (parked) { s = parked; parked = null; }
      else openNext();
    } else if (s.interlude === 'make') {
      interlude('house');
    } else if (s.interlude === 'house') {
      if (book.house.asleep !== book.visit) return;
      s = { done:true };
    } else {
      if (s.pending || (!s.solved && !s.side)) return;
      if (!s.solved || s.most >= 3) {
        // A demonstrated solution stays in her book. The return asks for a
        // new idea on the original deck. An unfinished page keeps all ink.
        noteLeft();
        // A practice round at capacity still keeps her tries and sticks.
        // It cannot displace either of the two unfinished papers.
        if (s.warm && book.flags.length === 2) {
          if (book.goes) delete book.goes.open[problem(s)];
        } else {
          const flag = s.solved ? fresh(s.stop,s.lap,s.lines.slice(0,s.base)) : s;
          if (s.returning) flag.returning = true;
          if (s.warm) flag.warm = true;
          book.flags.push(page(flag));
          // This pair may have been scheduled before she set the wall aside.
          if (s.stop === 2 && book.queue[0]?.stop === 3) book.queue.shift();
        }
      } else if (s.returning) book.house.flags = Math.min(2,book.house.flags+1);
      interlude(book.queue.length ? 'chase' : canMake(book) ? 'make' : 'house');
    }
    save();
  }
  if (!book.now || book.now.done || (book.now.interlude === 'house' && book.house.asleep === book.visit)) {
    book.visit++;
    begin(book,day());
    openNext();
  } else if (book.now.interlude) interlude(book.now.interlude);
  else {
    s = { ...book.now, lines:unpack(book.now.lines) };
    // Closing during the celebration cannot award the same crossing twice.
    if (s.solved) next();
  }
  // The ball of wool is a side entrance. Never spend a stop, bury the
  // half-built house or turn an unfinished line into a fresh visit.
  if (chaseFirst && s.interlude !== 'chase') {
    parked = s;
    interlude('chase');
  }
  function moreHelp(asked = false) {
    const limit = !s.slips ? 2 : 4;
    if (s.help >= limit || s.solved || s.pending) return;
    s.help++;
    s.most = Math.max(s.help,s.most);
    visit().most = Math.max(visit().most,s.most);
    if (s.help === 4) s.side = true;
    if (asked) s.asks = true;
    book.goes = helped(book.goes,s.help,problem(s),asked);
  }
  function frustrated() {
    s.side = true;
    // The automatic look uses this turn's cue. It is never a request by her.
    if (!s.asks && !s.offered && !(s.repeated >= 3 && s.help === 1)) moreHelp();
    s.offered = true;
    if (!visit().slow) {
      visit().slow = true;
      return 'road_slow';
    }
  }
  function encouraged() {
    if (visit().keptTrying) return;
    // Count the first real go too. A look is still independent. Don't
    // borrow tries from a different crossing or a previous outing.
    const recent = book.goes.recent;
    let own = 0;
    for (let i = recent.length - 1; i >= 0; i--) {
      const e = recent[i];
      if (e.type !== 'go') continue;
      if (e.visit !== book.visit || e.problem !== problem(s) || (i < recent.length - 1 && !e.miss)) break;
      if (e.help <= 1 && ++own === 3) {
        visit().keptTrying = true;
        return 'road_kept';
      }
    }
  }
  function miss(r, changed) {
    const better = r.reach >= s.best + .06;
    s.repeated = !better && !changed && s.why === r.why && !s.preview ? s.repeated+1 : 1;
    s.preview = false;
    s.slips++;
    Object.assign(s,{missed:true, why:r.why, at:r.at, wait:0, notice:false, asks:false, offered:false});
    if (better) s.help = 0;
    s.best = Math.max(s.best,r.reach || 0);
    if (s.repeated >= 3 && s.help === 0) moreHelp();
  }
  function win() {
    s.solved = true;
    s.missed = false;
    book.kept.push({stop:s.stop,lap:s.lap,lines:pack(s.lines),most:s.most,
      help:s.gradedHelp,slips:s.slips,day:day(),at:now()});
    if (!s.warm) {
      const before = book.ladder.level;
      book.ladder = ladder.done(book.ladder,{slips:s.slips,help:s.most,problem:problem(s),day:day()});
      skipRepeat(book,before);
    }
  }
  function record(r, pen) {
    const id = problem(s), prev = book.goes?.open[id];
    const event = recordEvent(book,go,{problem:id,stop:s.stop,visit:book.visit,miss:!r.solved,why:r.why,
      reach:r.reach,start:s.lines[s.fresh]?.p[0],lines:pack(s.lines),help:pen.help,asked:pen.asked,
      most:s.most,day:day(),at:now(),started:pen.at,waited:pen.wait});
    const v = visit();
    if (prev) v.waits.push(event.waited);
    if (event.returned) v.returned.push(id);
    if (event.own) v.retries++;
    if (event.miss) v.misses++;
    return event;
  }
  const penDown = () => ({at:now(),wait:s.wait,help:s.help,asked:s.asks});
  return {
    current:() => s, next, checkpoint:save,
    interlude(opts) { return rooms[s.interlude](opts); },
    touch() { touched = penDown(); },
    lift(lines) {
      if (s.solved || lines.length <= s.lines.length) return;
      if (!s.pending) {
        s.contact = touched || penDown();
        s.fresh = s.lines.length;
      }
      s.pending = true;
      s.mark = false;
      s.lines = unpack(pack(lines));
      save();
    },
    preview(r) {
      if (r.solved || s.preview || s.pending || s.slips) return;
      Object.assign(s,{preview:true,missed:true,mark:true,why:r.why,at:r.at,gradedHelp:0,wait:0});
      save();
    },
    judged(r, comparison, keptLines) {
      if (!s.pending || s.solved) return;
      let cue;
      s.pending = false;
      s.mark = true;
      s.gradedHelp = s.contact.help;
      const ink = pack(s.lines.slice(s.fresh));
      if (!r.solved) book.sticks.push({stop:s.stop,ink});
      if (r.why === 'knot') {
        s.knots++;
        s.wait = 0;
        s.missed = true;
        s.notice = false;
        s.why = 'knot';
        if (s.knots === 3) cue = frustrated();
      } else {
        s.knots = 0;
        // An Undo after every landing is the same plea for a way out as
        // three quick Undos while the lines are still on the page.
        if (!s.undid) s.undos = 0;
        s.undid = false;
        const evidence = comparison || r;
        const event = record(evidence,s.contact);
        if (r.solved) { win(); cue = encouraged(); }
        else miss({ ...r, reach:evidence.reach },event.changed);
      }
      if (!r.solved && keptLines) {
        // The try and cart above keep the original. Only the next drawing
        // loses fallen ink, never the bridge she brought to this stop.
        s.lines = s.lines.slice(0,s.base).concat(unpack(pack(keptLines.slice(s.base))));
        s.fresh = s.lines.length;
        s.mark = false;
      }
      save();
      return cue;
    },
    tick(ms) {
      if (s.solved || s.pending || !(ms > 0)) return;
      s.wait += ms;
      s.notice = s.missed && s.wait >= NOTICE;
      const at = s.slips ? HELP_AT : [FIRST_LOOK,FIRST_NUDGE];
      if (s.wait >= at[s.help]) { moreHelp(); save(); }
    },
    ask() {
      if (s.missed && !s.asks && !s.offered && s.help < (s.slips ? 4 : 2)) { moreHelp(true); save(); }
    },
    undo(lines) {
      if (s.solved || lines.length < s.base || lines.length >= s.lines.length) return;
      // A last-minute Undo cannot create a judged miss. A remaining fresh
      // stroke still gets its half second before Bear sets out.
      s.lines = unpack(pack(lines));
      s.mark = false;
      s.undos++;
      s.undid = true;
      s.wait = 0;
      s.notice = false;
      s.pending = s.pending && lines.length > s.fresh;
      const cue = s.undos === 3 ? frustrated() : undefined;
      save();
      return cue;
    },
    async leave() {
      if (!leftHere && s.stop && !s.solved) noteLeft();
      leftHere = true;
      try { await save(); return true; }
      catch { leftHere = false; return false; }
    },
  };
}
