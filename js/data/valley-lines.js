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
  mkt_count_6: 'digit_6',
  mkt_count_7: 'digit_7',
  mkt_count_8: 'digit_8',
  mkt_count_9: 'digit_9',
  mkt_want_strawberry: 'shop_name_strawberry',
  mkt_job_push: 'shop_slide',
  mkt_job_same_dada: 'mandir_say_bell_same',
  mkt_fits: 'ink_match',
  mkt_too_long: 'doctor_not_that',
  mkt_fair: 'discovery_share_success',
  mkt_not_fair: 'shop_again',
  mkt_old_way: 'discovery_replay',
  mkt_too_much: 'play_stage_capacity_swap',
  mkt_not_enough: 'retry_1',
  mkt_chellar_took: 'mandir_say_chellar_got',
  cat_lights_out: 'kite_pull',
  cat_shine: 'hide_family',
  cat_lights_on: 'kite_pull',
  cat_try: 'story_winter_santas_cookies_prompt_1',
  cat_nope: 'doctor_not_that',
  cat_you: 'word_RAYNA',
  cat_again: 'shop_next',
  fire_start: 'kite_pull',
  story_party_who: 'christmas_give',
  rg_dots: 'ui_dot_to_dot',
  rg_own: 'ui_now_you_draw',
  rg_light: 'mandir_say_diya',
  rg_cat: 'word_CHELLAR',
});

export function guideInstead(key, scene) {
  if (key === 'mkt_job_share') return scene?.plates === 2 ? 'discovery_share_intro' : null;
  if (key === 'mkt_job_more_dada' || key === 'mkt_job_more_veer') {
    // "One more" is relative to the other person's row, not her unfinished pile.
    return scene?.besideEmpty === true ? 'mkt_one_more' : null;
  }
  return Object.hasOwn(GUIDE_REUSE, key) ? GUIDE_REUSE[key] : null;
}
