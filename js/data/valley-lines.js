// Game narration with the same local override and bundled fallback as the guide.
export const VALLEY_LINES = {
  "way_blanket": "He took my blanket!",
  "way_draw": "Can you draw me a way over?",
  "way_stop": "Oh! It stops here.",
  "gu_count_1": "એક.",
  "gu_count_2": "બે.",
  "gu_count_3": "ત્રણ.",
  "gu_count_4": "ચાર.",
  "gu_count_5": "પાંચ.",
  "gu_count_6": "છ.",
  "gu_count_7": "સાત.",
  "gu_count_8": "આઠ.",
  "gu_count_9": "નવ.",
  "gu_count_10": "દસ.",
  "gu_count_11": "અગિયાર.",
  "gu_count_12": "બાર.",
  "gu_count_13": "તેર.",
  "gu_count_14": "ચૌદ.",
  "gu_count_15": "પંદર.",
  "gu_count_16": "સોળ.",
  "gu_count_17": "સત્તર.",
  "gu_count_18": "અઢાર.",
  "gu_count_19": "ઓગણીસ.",
  "gu_count_20": "વીસ.",
  "cat_paint_chellar": "Paint Chellar's paw!",
  "cat_paint_foot": "Paint the foot!",
  "cat_lights_out": "Lights out!",
  "cat_shine": "Shhh. Who's that?",
  "cat_lights_on": "Lights on!",
  "cat_blame": "Was it Chellar?",
  "cat_try": "Whose foot fits?",
  "cat_nope": "Not the same.",
  "cat_you": "It was you, Rayna!",
  "cat_more": "Somebody else, too!",
  "cat_tickle": "Tickle, tickle!",
  "cat_again": "Who's next?",
  "cat_gone": "Where did the cookies go?",
  "fire_start": "Pull the hose!",
  "fire_drink": "Have a drink!",
  "fire_slide": "Can you make me a slide?",
  "story_rocket_draw": "Draw a rocket!",
  "story_party_who": "Whose birthday is it?"
};

// A complete guide take that is also true at this point in another room.
// Never redirect local recording IDs. Each room can still acquire its own line.
export const GUIDE_REUSE = Object.freeze({
  // Keep the family's recording keys intact. These stock takes already say
  // the same number, greeting or invocation in the room's language.
  ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => ['ba_ginti_' + (i + 1), 'gu_count_' + (i + 1)])),
  kite_gu_ek: 'gu_count_1',
  kite_gu_be: 'gu_count_2',
  kite_gu_tran: 'gu_count_3',
  mandir_ganpati: 'mandir_say_ganpati',
  mandir_hanuman: 'mandir_say_hanuman',
  mandir_done: 'mandir_say_jai_you',
  mandir_jai_dada: 'mandir_say_jai_you',
  rg_cat: 'word_CHELLAR',
});

export function guideInstead(key) {
  return Object.hasOwn(GUIDE_REUSE, key) ? GUIDE_REUSE[key] : null;
}
