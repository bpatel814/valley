// What somebody at her counter wants, asked so that she understands it without reading and with
// nobody beside her. The question itself is `own`; it is said when there is a recording of it.
// Until the family makes one, bench.js acts the question out with the things themselves, and
// `spare` are recordings that already exist and are true at that very moment of the acting.
// A question with nothing true to say is only acted out. Never add a line here that is only close.
import { GUJARATI } from './numbers.js';
import { ENGLISH_COUNT_MAX } from '../../data/counter-lines.js';

const BESIDE = { 2: 'two_more', 1: 'more', 0: 'same', '-1': 'less' };
/** `lined`: the two piles of a join are already one, and now she looks for its box. */
export function askWords(job, { lined = false } = {}) {
  switch (job.skill) {
    case 'more': return { own: `mkt_job_${BESIDE[job.d]}_${job.other}`,
      // Theirs is matched one for one in her row first. Only then is it "one more", or one too many.
      spare: job.d > 0 ? Array.from({ length: job.d }, () => job.d === 1 ? 'mkt_one_more' : 'discovery_count_added') : job.d < 0 ? ['play_stage_capacity_swap'] : job.other === 'dada' ? ['mandir_say_bell_same'] : [] };
    // The strips are pieces for a gap, and both tapping and dragging one works.
    case 'ten': return { own: job.cells === 10 ? 'mkt_job_ten' : 'mkt_job_fill', spare: ['discovery_fit_intro'] };
    // On their card one tower is lit: that is the one that is spoken of.
    case 'compare': return { own: job.fewest ? 'mkt_job_fewest' : 'mkt_job_most', spare: [job.fewest ? 'discovery_size_tiny' : 'discovery_size_big'] };
    case 'share': return { own: 'mkt_job_share', spare: [job.plates.length === 2 ? 'discovery_share_intro' : 'discovery_share_success'] };
    case 'ways': return { own: 'mkt_job_ways', spare: job.goods.map(g => 'mkt_want_' + g) };
    case 'join': return lined ? { own: 'mkt_job_join', spare: [] } : { own: 'mkt_job_push', spare: ['shop_slide'] };
    case 'take': return { own: 'mkt_job_hidden', spare: [] };
    default: return { own: '', spare: [] };
  }
}
/** The choice when her tray of coins is full. "Ten coins!" is only true when it was ten. */
export const treatWords = cost => ({ own: cost === 10 ? 'mkt_ten_coins' : '', spare: ['play_stage_choose_stage_item'] });

/** How far somebody may count aloud while she does this. */
export const countsTo = job => Math.max(0, ...[job.want, job.start, job.n, job.base, job.skill === 'ten' ? job.cells : 0, ...(job.piles || [])].filter(Number.isFinite));
/** One count is in one language from its first number to its last. `english`: the highest number
 * there is an English recording of. She knows Gujarati to ten and only listens above that. */
export const tongueFor = (who, top, english = ENGLISH_COUNT_MAX) => (GUJARATI.has(who) || top > english ? 'gu' : 'en');
/** Only quote a complete price. A bare count is a different action. */
export const totalKey = n => Number.isInteger(n) && n >= 1 && n <= 5 ? 'mkt_total_' + n : null;
/** The recordings to try for one number, best first. None of them: the numeral says it. */
export function numberKeys(n, tongue, asking = false) {
  if (tongue === 'gu') return n <= 10 || !asking ? ['gu_count_' + n] : [];
  return ['mkt_count_' + n];
}
