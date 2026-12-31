import { textFor } from '../data/phrases.js';
import { BA_LINES } from '../data/ba-phrases.js';
import { MANDIR_LINES } from '../data/mandir-phrases.js';
import { KITE_GUJARATI } from '../data/kite-phrases.js';
import { FAMILY_TALK, STONE_LINES } from '../data/valley-guides.js';

// Ba's recording list shows the lines that have a reading guide.
const STORIES = Object.fromEntries(Object.entries(STONE_LINES).filter(([, line]) => line.reading));

// Two possible greetings, then what she can carry into Ba's house and the
// short puja she can do there. Keep the wording and owners from the rooms.
const thisWeek = [
  'ba_come', 'ba_brought', 'ba_oh', 'ba_dada_nice', 'ba_wah', 'ba_first', 'ba_share',
  'mandir_come', 'mandir_diya', 'mandir_agarbatti', 'mandir_ganpati', 'mandir_hanuman',
  'mandir_aarti', 'mandir_done', 'mandir_jai_dada',
];
const familyChecks = {
  mandir_agarbatti: 'Ba, please check the wording for lighting the incense at home.',
  kite_gu_kai_po_che: 'Dada, please check the spelling and use your own kite shout.',
};

function familyPrompt(id) {
  const line = BA_LINES[id] || MANDIR_LINES[id] || KITE_GUJARATI[id] || FAMILY_TALK[id] || STORIES[id];
  const place = line.place || (id === 'kite_gu_vaah_saras' ? 'Writing' : id.startsWith('dada_ginti_') ? 'Shop' : id.startsWith('ba_') ? 'Ba’s house' : id.startsWith('kite_') ? 'Kite roof' : 'Mandir');
  return {
    key: () => id, label: line.text, place,
    family: { ...line, check: familyChecks[id] },
  };
}

export const GUJARATI_VOICES = thisWeek.map(familyPrompt);

// Keep existing saves intact, but don't ask for takes no room plays. The
// current puja lets her ring the bell or offer flowers whenever she likes.
const unused = new Set([
  'ba_bye', 'mandir_bell', 'mandir_flower', 'mandir_namaste', 'mandir_share',
  'mandir_aarti_give', 'kite_gu_vaah_saras',
]);
// The January roof calls six colors by ID as well as the cut, pull and count.
const later = Object.keys({ ...BA_LINES, ...MANDIR_LINES, ...KITE_GUJARATI, ...FAMILY_TALK, ...STORIES })
  .filter(id => !thisWeek.includes(id) && !unused.has(id))
  .map(familyPrompt);

export function otherFamilyVoices(speaker) {
  return later.filter(({ family }) => family.speaker === speaker && speaker !== 'guide');
}

// The person is a suggestion. Keep the original shared key whatever tab is selected.
export const FIRST_VOICES = [
  ["chase_get", "Daddy", "Say it the way you do just before a tickle."],
  ["cat_paint_chellar", "Ba", "Invite her to dab the little paw."],
  ["cat_try", "Daddy", "Ask like a detective. Leave the answer to her."],
  ["mkt_job_more_dada", "Veer", "Point out Dada’s pile as you say “more”."],
  ["mkt_job_join", "Ba", "Ask as if you’re choosing a box together."],
  ["mkt_job_hidden", "Daddy", "Sound curious about what’s under the cloth."],
  ["mkt_job_share", "Mama", "Put a little bounce in “fair and square”."],
  ["mkt_want_slime", "Ba", "Stretch out “slime” for fun."],
  ["mkt_job_most", "Daddy", "Stretch the word “most” a little."],
  ["mkt_job_more_veer", "Mama", "Make “one more” easy to hear."],
  ["cat_paint_foot", "Ba", "Sound like you’re handing her the brush."],
  ["fire_start", "Daddy", "Give one clear invitation to pull."],
  ["fire_drink", "Daddy", "As if the elephant is thirsty."],
  ["story_party_who", "Mama", "Give her time to choose."],
  ["mkt_job_ways", "Mama", "Make “two kinds” stand out."],
  ["mkt_job_fill", "Ba", "Invite her to fill the empty spaces."],
  ["mkt_job_push", "Daddy", "Let the two piles come together."],
  ["mkt_job_fewest", "Mama", "Keep “a few” gentle and clear."],
  ["mkt_job_ten", "Ba", "Make the last number clear."],
  ["mkt_job_same_veer", "Mama", "Emphasize “same” without counting for her."],
  ["mkt_job_less_dada", "Veer", "Say “less” slowly."],
  ["mkt_job_less_veer", "Mama", "Give “one less” a little space."],
  ["mkt_not_fair", "Veer", "Sound puzzled about the bigger share."],
  ["mkt_too_much", "Ba", "Suggest giving a coin back gently."],
  ["cat_nope", "Daddy", "Stay curious so she wants another try."],
  ["mkt_job_two_more_dada", "Veer", "Make “two” sound different from “one”."],
  ["mkt_job_two_more_veer", "Mama", "Make “two more” the clearest part."],
  ["mkt_want_creme", "Daddy", "Say both words of the cookie’s name."],
  ["mkt_want_orange", "Ba", "Ask as you would at the fruit stall."],
  ["mkt_want_grapes", "Mama", "Ask for a bunch of grapes."],
].map(([id, who, hint]) => ({ key: () => id, label: textFor(id), first: { who, hint } }));

export function firstUnrecorded(rows) {
  const index = rows.findIndex(row => !row.querySelector('.is-saved'));
  return index < 0 ? 0 : index;
}
