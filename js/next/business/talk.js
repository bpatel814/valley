// Dada fetches and carries, so he does most of the talking in her shop, in Gujarati.
// Whoever is at the counter asks for their own things, pays and says goodbye.
// The rooms still ask for a line by what it is for. This decides who says it and how.
import { PHRASES } from '../../data/phrases.js';

const DADA = {
  order_left:'gu_bring_more', order_missing:'gu_bring_more', order_pack:'gu_box_full',
  order_again:'gu_what_wrote', order_send:'gu_give_slip', order_zero:'gu_nothing', digit_0:'gu_zero',
  mkt_one_more:'gu_one_more', order_two:'gu_two_more', order_three:'gu_three_more',
  order_short:'gu_short', order_exact:'gu_just_right', order_start:'gu_who_first',
  order_full:'gu_cart_full', order_tomorrow:'gu_tomorrow', order_tray:'gu_tray', order_jar:'gu_jar',
  order_choice:'gu_choice', order_cloth:'gu_cloth', order_goods:'gu_sell',
  order_tray_question:'gu_make_ten', mkt_job_ten:'gu_fill_box',
};
const GUEST = {
  ba:{ask:'gu_ba_count_them',bag:'gu_ba_bag',thanks:'gu_ba_thanks'},
  dada:{ask:'gu_dada_my_turn',bag:'gu_dada_bag',thanks:'ba_dada_nice'},
  hiralba:{ask:'gu_hiral_count_them',bag:'gu_hiral_bag',thanks:'gu_hiral_thanks'},
  mama:{ask:'gu_mama_please',thanks:'gu_mama_thanks'},
  daddy:{ask:'gu_daddy_hungry',thanks:'gu_daddy_thanks'},
};
// These tell her what to do next. On her first days the guide says it in English
// as well, once Dada has finished and only if her hands are still free.
const STEERS = new Set(['mkt_open','order_mangoes','order_want','order_left','order_pack','order_again',
  'order_send','mkt_scan','order_choice','order_tray_question']);
const FIRST_DAYS = 2;

export const thanks = who => GUEST[who]?.thanks || null;
export const asksForPicture = who => !!GUEST[who]?.bag;

/** One count, one language, settled by who is at the counter. Dada helps the rest of the grown-ups. */
export function countFor(who) {
  return who==='ba' ? {counter:'ba'} : ['dada','hiralba','mama'].includes(who) ? {speaker:'grandpa'} : {language:'en'};
}

function gujarati(line,{who,good,day}) {
  if (line==='mkt_open') return day===1 ? 'gu_shop_open' : ['gu_shop_open_2','gu_shop_open'][day%2];
  if (line==='order_mangoes') return 'gu_bring_mango';
  if (line==='order_want') return PHRASES['gu_bring_'+good] ? 'gu_bring_'+good : 'gu_bring_any';
  if (line==='mkt_scan') return GUEST[who]?.ask;
  if (line==='mkt_bag_draw') return GUEST[who]?.bag;
  const cost=/^(?:mkt_total|order_price)_(\d+)$/.exec(line)?.[1];
  if (cost) return who==='ba' ? 'gu_ba_rs_'+cost : ['dada','hiralba','mama'].includes(who) ? 'gu_dada_rs_'+cost : null;
  return DADA[line];
}
/** The line for this moment, as [key, vars] for voice.js. English where nobody at the counter speaks Gujarati. */
export function talk(line,scene={}) {
  const key=gujarati(line,scene);
  if (!key || !PHRASES[key]) return [line];
  const both=STEERS.has(line) && scene.day<=FIRST_DAYS;
  return [key,{was:line,...(both ? {then:line} : {})}];
}
