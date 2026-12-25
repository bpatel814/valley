// Who comes next and what they ask for, settled before anybody sees them. The same people and
// numbers always give the same visit, so the picture over their head on the path, the one
// beside them in the shop and the order at the counter can never be three different things.
import { GUEST_IDS } from './plan.js';
import { planVisit, nextSkill } from './numbers.js';

/** A small dice that falls the same way every time for the same number. */
export function dice(seed) {
  let a = Math.imul(seed + 1, 0x9e3779b1) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** `not`: the play the other person in the queue already has. `mark` is how the bag is finished. */
export function visitFor(save, nums, who, { skill = null, not = null, mark = 'draw' } = {}) {
  // One dice for the play and one for the order, so naming the play changes nothing else.
  const seed = save.served * 31 + GUEST_IDS.indexOf(who), rnd = dice(seed), first = save.served === 0;
  const play = skill || nextSkill(who, nums.skills, { last: nums.last, not, rnd: dice(seed + 1e6) });
  return planVisit({ who, skill: play, skills: nums.skills, first, rnd, lastStar: save.stars[who], mark, ways: nums.ways, avoid: nums.log.at(-1)?.want });
}
