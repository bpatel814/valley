// The ice cream counter in the family's own voices. Ba, Dada and Hiral Ba do all their own
// asking in Gujarati, Mama and Daddy mix it in, and the guide speaks for everybody else.
// The shop still asks for a line by its English name. This finds who is really there to say it.
import { PHRASES } from '../../data/phrases.js';

const VOICE = { ba: 'ba', dada: 'dada', hiralba: 'hiral', mama: 'mama', daddy: 'daddy' };
const STEP = { scoop: 'scoop', topping: 'topping', squeeze: 'squeeze', serve: 'serve', again: 'again', memory: 'recall', remembered: 'knew' };
const OTHER = { shop_fixed: { ba: 'ba_wah', dada: 'gu_just_right', mama: 'gu_draw_nice' } };
/** So many orders long the guide also says it in English, if her hands are still free. */
const FIRST_ORDERS = 6;

/** Pure. `key` is the English line's key. `scoops`: how many she has on already. */
export function iceTalk(key, guest, { served = 0, scoops = 0, hidden = false } = {}) {
  const who = VOICE[guest], plain = [key, { character: guest }];
  if (!who) return plain;
  const id = key.replace(/^shop_/, '');
  let line = null;
  if (key === 'ice_melt') line = 'melt';
  else if (key === 'mkt_cone' || key === 'mkt_cup') line = key.slice(4);
  else if (id === 'intro') return plain;
  else if (id === 'scoop' && hidden) line = 'recall';
  else if (id === 'scoop' && scoops) line = 'one_more';
  else if (STEP[id]) line = STEP[id];
  else if (id === guest) line = 'yum';
  else if (key === 'ice_row' || key === 'ice_invent') line = key.slice(4);
  else line = /^name_(\w+)$/.exec(id)?.[1];
  const gu = OTHER[key]?.[guest] || (line && `gu_${who}_ice_${line}`);
  if (!gu || !PHRASES[gu]) return plain;
  const steer = ['ice_melt', 'shop_memory', 'shop_scoop', 'shop_topping', 'shop_squeeze', 'shop_serve', 'ice_row'].includes(key);
  return [gu, { was: key, ...(steer && served < FIRST_ORDERS && gu !== `gu_${who}_ice_one_more` ? { then: key === 'shop_scoop' && hidden ? 'shop_memory' : key } : {}) }];
}
/** Coins are counted in Gujarati, by Dada for his own. Veer counts his in English. */
export const coinTalk = (k, guest) => guest === 'dada' ? ['dada_ginti_' + k, { was: 'mkt_count_' + k }]
  : guest === 'veer' ? ['mkt_count_' + k] : ['gu_count_' + k, ...(guest === 'ba' ? [{ counter: 'ba' }] : [])];
