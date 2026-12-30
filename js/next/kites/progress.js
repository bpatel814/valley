import { makeLadder, stronger } from '../ladder.js';
import { go, left, helped } from '../goes.js';
import { STEPS, eased } from './plan.js';

const ladder = makeLadder({max:9});
export function level(s) {
  s.ladder ||= ladder.start();
  return ladder.next(s.ladder);
}
export function rival(s,step) {
  const base = step === 9 && s.rematches > 1 ? rematch(s.rematches) : STEPS[step];
  // Veer waves and Bear dozes before the child's string can go. Mama
  // is the first to finish a counterpull. She brings the patch herself.
  return { ...eased(base,s.losses), gentle: !s.mended && step < 4 };
}
function rematch(n) {
  const r = STEPS[1+2*((n-2)%5)];
  const factor = 1.08 ** Math.min(6,Math.floor((n-2)/5)+1);
  return {...r,tough:r.tough*factor,strong:Math.min(1.6,r.strong*factor)};
}
export function help(s,kind) {
  s.now.help = stronger(s.now.help,kind);
  s.goes = helped(s.goes,kind);
}
export function away(s) {
  s.goes = left(s.goes);
}
export function attempt(s,{started,miss,why,reach}) {
  s.goes = go(s.goes,{problem:'patang',day:s.last,started,miss,why,reach,help:s.now.help});
  if (!miss && s.now.retry) {
    s.days[s.last].again++;
    delete s.now.retry;
  }
}
export function won(s,step,who) {
  const d = s.days[s.last];
  const assisted = s.now.help || (s.losses >= 2 ? 'hint' : 'none');
  if (assisted !== 'none') d.helped++;
  const slips = s.losses + (s.now.slips || 0);
  // Only a real counterpull on another day can count as hers.
  const previous = s.ladder.evidence;
  s.ladder = ladder.done(s.ladder,{slips,help:assisted,day:s.last,problem:who+'-'+step});
  if (!s.now.yanked) s.ladder.evidence = previous;
  if (!s.cuts && !slips && assisted === 'none') s.ladder.level = 1;
  if (step === 9) s.rematches++;
  s.wear[who] = s.losses = 0;
  s.cuts++; d.cut++;
  delete s.now.help; delete s.now.slips; delete s.now.yanked;
  return level(s);
}
