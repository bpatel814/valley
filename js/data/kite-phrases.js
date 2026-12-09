// Every line spoken on Dada's kite roof. English is the narrator now (one local voice).
// The Gujarati lines are hooks: they stay silent until a family member records them in
// Grown-ups (or a Gujarati voice is chosen), and the roof then plays them in place of
// the English or alongside the sound. Spelling to be checked by the family.

const guide = (text, note) => ({ text, speaker: 'guide', note });

export const KITE_LINES = {
  kite_hello: guide("Happy Uttarayan! Let's fly kites with Dada.", 'first visit to the roof today'),
  kite_first: guide("Christmas is all packed away. Now it's kite time with Dada!", 'her first visit to the roof: the tree is gone from the map'),
  kite_pick: guide('Pick a kite.', 'choosing her kite'),
  kite_up: guide('Up it goes! Move your finger, and your kite follows.', 'her kite is in the sky, first time'),
  kite_rival: guide('Here comes a kite! Fly over to it.', 'a neighbour kite comes in'),
  kite_more: guide('Here comes another one!', 'the next neighbour kite'),
  kite_get_ready: guide('Get ready!', 'the strings crossed; Dada will count'),
  kite_pull: guide('Pull!', 'the moment to pull'),
  kite_watch: guide('Watch the circle. Pull when it shines!', 'first crossing without the count'),
  kite_wait: guide('Wait for it...', 'she pulled before Dada said pull'),
  kite_cut: guide('You cut it!', 'she cut the neighbour kite'),
  kite_dada_pull: guide('Dada pulls with you! You cut it together!', 'Dada helps after three tries'),
  kite_away: guide('Whoosh! It wiggled free. Here it comes again!', 'she did not pull in time'),
  kite_catch: guide('Catch it!', 'the cut kite is falling'),
  kite_caught: guide('You caught it!', 'she caught the falling kite'),
  kite_caught_mama: guide('Mama caught it!', 'the falling kite landed with Mama'),
  kite_caught_daddy: guide('Daddy caught it!', 'the falling kite landed with Daddy'),
  kite_caught_veer: guide('Veer caught it!', 'the falling kite landed with Veer'),
  kite_caught_hiralba: guide('Hiral Ba caught it!', 'the falling kite landed with Hiral Ba'),
  kite_caught_ba: guide('Ba caught it!', 'the falling kite landed with Ba'),
  kite_caught_ishan: guide('Ishan found it!', 'the falling kite landed by Ishan'),
  kite_line: guide("It goes on Dada's kite line.", 'first kite hung on the line'),
  kite_find_red: guide('Fly to the red kite!', 'two kites; Dada names one'),
  kite_find_yellow: guide('Fly to the yellow kite!', 'two kites; Dada names one'),
  kite_find_green: guide('Fly to the green kite!', 'two kites; Dada names one'),
  kite_find_blue: guide('Fly to the blue kite!', 'two kites; Dada names one'),
  kite_find_pink: guide('Fly to the pink kite!', 'two kites; Dada names one'),
  kite_find_orange: guide('Fly to the orange kite!', 'two kites; Dada names one'),
  kite_not_that: guide('Not that one! Find the one Dada said.', 'she flew to the other colour'),
  kite_faster: guide("You're getting so good! The kites are quicker now.", 'she moved up a level'),
  kite_reel: guide('Time to wind the string. Round and round!', 'winding the firki'),
  kite_reel_help: guide('Draw circles around the firki.', 'winding: a hint after a pause'),
  kite_reel_dada: guide('Dada winds it up!', 'winding: Dada finishes after a long pause'),
  kite_home: guide('The kite is home.', 'winding finished'),
  kite_sweets: guide('Til laddoos! Give one to everyone.', 'sweets after flying'),
  kite_sweets_chikki: guide('Til chikki! Give one to everyone.', 'sweets after flying, odd days'),
  kite_sweets_big: guide('Uttarayan treats! Give everyone some.', 'sweets on Uttarayan day'),
  kite_count: guide("Let's count today's kites!", 'counting the kites on the line'),
  kite_line_full: guide("Dada's kite line is full! Happy Uttarayan!", 'fourteen kites on the line'),
  kite_big_day: guide("It's Uttarayan! Everyone is on the roof!", 'January 14'),
  kite_bye: guide('Come back tomorrow to fly again!', 'end of a visit'),
};

// Hooks for Dada's own words. Silent unless recorded; never sent to the English voice.
export const KITE_GUJARATI = {
  kite_gu_kai_po_che: { speaker: 'grandpa', text: 'કાઈ પો છે!', reading: 'Kai po che!', meaning: 'I cut it! (the Uttarayan shout)' },
  kite_gu_ek: { speaker: 'grandpa', text: 'એક', reading: 'Ek', meaning: 'One' },
  kite_gu_be: { speaker: 'grandpa', text: 'બે', reading: 'Be', meaning: 'Two' },
  kite_gu_tran: { speaker: 'grandpa', text: 'ત્રણ', reading: 'Tran', meaning: 'Three' },
  kite_gu_khench: { speaker: 'grandpa', text: 'ખેંચ!', reading: 'Khench!', meaning: 'Pull!' },
  kite_gu_lapet: { speaker: 'grandpa', text: 'લપેટ!', reading: 'Lapet!', meaning: 'Wind it up! (shouted at a cut)' },
  kite_gu_jo_patang: { speaker: 'grandpa', text: 'જો, પતંગ આવ્યો!', reading: 'Jo, patang aavyo!', meaning: 'Look, a kite is coming!' },
  kite_gu_shabash: { speaker: 'grandpa', text: 'શાબાશ!', reading: 'Shabash!', meaning: 'Well done!' },
  kite_gu_firki: { speaker: 'grandpa', text: 'ફિરકી ફેરવ.', reading: 'Firki pherav.', meaning: 'Turn the firki.' },
  kite_gu_laal: { speaker: 'grandpa', text: 'લાલ', reading: 'Laal', meaning: 'Red' },
  kite_gu_peelo: { speaker: 'grandpa', text: 'પીળો', reading: 'Peelo', meaning: 'Yellow' },
  kite_gu_leelo: { speaker: 'grandpa', text: 'લીલો', reading: 'Leelo', meaning: 'Green' },
  kite_gu_vaadli: { speaker: 'grandpa', text: 'વાદળી', reading: 'Vaadli', meaning: 'Blue' },
  kite_gu_gulaabi: { speaker: 'grandpa', text: 'ગુલાબી', reading: 'Gulaabi', meaning: 'Pink' },
  kite_gu_kesari: { speaker: 'grandpa', text: 'કેસરી', reading: 'Kesari', meaning: 'Orange (saffron)' },
  kite_gu_tal_na_ladu: { speaker: 'grandma', text: 'તલના લાડુ લો!', reading: 'Tal na ladu lo!', meaning: 'Have some sesame laddoos!' },
};

export const GUJARATI_COLOR = Object.freeze({ red: 'kite_gu_laal', yellow: 'kite_gu_peelo', green: 'kite_gu_leelo', blue: 'kite_gu_vaadli', pink: 'kite_gu_gulaabi', orange: 'kite_gu_kesari' });

export const KITE_PHRASES = {
  ...KITE_LINES,
  ...Object.fromEntries(Object.entries(KITE_GUJARATI).map(([key, p]) => [key, { text: p.text, speaker: p.speaker, note: p.reading + ' = ' + p.meaning }])),
};
