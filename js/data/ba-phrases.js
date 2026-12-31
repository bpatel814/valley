// Ba's house. The Gujarati voices yield to the family's own recordings in
// Grown-ups > Voices. The `ba_say_` lines are the English
// narrator's, for when there is no recording. Spoken Gujarati, the way Ba says it to her.
// Ba counts with her in Gujarati as she threads the marigolds.
export const GINTI = Object.freeze([['એક', 'ek'], ['બે', 'be'], ['ત્રણ', 'tran'], ['ચાર', 'chaar'], ['પાંચ', 'paanch'], ['છ', 'chha'], ['સાત', 'saat'], ['આઠ', 'aath'], ['નવ', 'nav'], ['દસ', 'das'],
  ['અગિયાર', 'agiyaar'], ['બાર', 'baar'], ['તેર', 'ter'], ['ચૌદ', 'chaud'], ['પંદર', 'pandar'], ['સોળ', 'sol'], ['સત્તર', 'sattar'], ['અઢાર', 'adhaar'], ['ઓગણીસ', 'ognis'], ['વીસ', 'vees']].map(Object.freeze));

const FAMILY = {
  ba_come: { speaker: 'grandma', text: 'આવ, બેટા!', reading: 'Aav, beta!', meaning: 'Come in, sweetheart! (when she arrives)' },
  ba_brought: { speaker: 'grandma', text: 'શું લાવી?', reading: 'Shu laavi?', meaning: 'What did you bring? (when she has something new)' },
  ba_wah: { speaker: 'grandma', text: 'વાહ! સરસ!', reading: 'Vaah! Saras!', meaning: 'Wow! Lovely! (she hangs a picture)' },
  ba_oh: { speaker: 'grandma', text: 'અરે વાહ!', reading: 'Are vaah!', meaning: 'Oh my! (somebody turns into her word)' },
  ba_still: { speaker: 'grandma', text: 'હજી એવા ને એવા!', reading: 'Haji eva ne eva!', meaning: 'Still just the same! (Dada is still what she left him as)' },
  ba_first: { speaker: 'grandma', text: 'પહેલાં ભગવાનને ધરાવીએ.', reading: 'Pahela Bhagwan ne dharaviye.', meaning: 'First we offer it to Bhagwan. (before anybody eats)' },
  ba_share: { speaker: 'grandma', text: 'લો, પ્રસાદ!', reading: 'Lo, prasad!', meaning: 'Here, prasad! (after it is offered)' },
  ba_toran: { speaker: 'grandma', text: 'તોરણ થઈ ગયું!', reading: 'Toran thai gayu!', meaning: 'The toran is finished! (all twenty flowers)' },
  ba_bye: { speaker: 'grandma', text: 'આવજે, બેટા!', reading: 'Aavje, beta!', meaning: 'Bye, sweetheart, come again! (she leaves)' },
  ba_dada_nice: { speaker: 'grandpa', text: 'મજા આવી ગઈ!', reading: 'Maja aavi gai!', meaning: 'That was fun! (Dada is himself again)' },
};
const COUNT = Object.fromEntries(GINTI.map(([text, reading], i) => ['ba_ginti_' + (i + 1), { speaker: 'grandma', text: text + '.', reading: reading[0].toUpperCase() + reading.slice(1) + '.', meaning: (i + 1) + ' (Ba counts the marigolds with her)' }]));
const guide = (text, meaning) => ({ speaker: 'guide', text, reading: '', meaning });
const NARRATOR = {
  ba_say_come: guide('Come in! What did you make?', 'Arriving'),
  ba_say_stick: guide('Who gets the tag?', 'She taps a tag and waits'),
  ba_say_still: guide('Still a cat!', 'Dada is still a cat from last time'),
  ba_say_back: guide('Dada is back!', 'She takes Dada’s tag off'),
  ba_say_hang: guide('Where shall we hang it?', 'She picks up a picture'),
  ba_say_tilt: guide('Hmm. A bit crooked!', 'A picture hangs crooked'),
  ba_say_share: guide('One bite for you, one for me.', 'Sharing the prasad'),
  ba_say_offer: guide('First, some for Bhagwan.', 'Before anybody eats'),
  ba_say_more: guide('Write another one!', 'She has used every word'),
  ba_say_ten: guide('Ten flowers! Beautiful!', 'Half the toran is up'),
};
const DADA_COUNT = Object.fromEntries(GINTI.map(([text, reading], i) => ['dada_ginti_' + (i + 1), {
  speaker: 'grandpa', text: text + '.', reading: reading[0].toUpperCase() + reading.slice(1) + '.',
  meaning: (i + 1) + ' (Dada counts at the shop)',
}]));
export const BA_LINES = Object.freeze({ ...FAMILY, ...COUNT, ...DADA_COUNT, ...NARRATOR });
/** Each moment pairs the Gujarati line with its English alternative. */
export const BA_SAY = Object.freeze({
  come: ['ba_come', null], brought: ['ba_brought', 'ba_say_come'], stick: [null, 'ba_say_stick'], still: ['ba_still', 'ba_say_still'], back: ['ba_dada_nice', 'ba_say_back'],
  hang: ['ba_wah', 'ba_say_hang'], tilt: ['gu_ba_tilt', 'ba_say_tilt'], offer: ['ba_first', 'ba_say_offer'], share: ['ba_share', 'ba_say_share'], more: [null, 'ba_say_more'], toran: ['ba_toran', null], bye: ['ba_bye', null], oh: ['ba_oh', null], ten: ['gu_ba_ten', 'ba_say_ten'],
});

export function baVoice(moment, recorded) {
  const [family, guide] = BA_SAY[moment] || [];
  if (family && recorded.has(family)) return family;
  if (guide && recorded.has(guide)) return guide;
  // A welcome works with or without a gift. Asking what she made only
  // makes sense when she really brought something.
  if (moment === 'brought' && recorded.has('ba_come')) return 'ba_come';
  return moment === 'come' ? 'grandma_hello' : guide;
}
