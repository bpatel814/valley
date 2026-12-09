// The mandir's words. Two kinds live here:
//
// 1. Family lines (speaker 'grandma' for Ba, 'grandpa' for Dada): the Gujarati a
//    relative says at home. Grown-ups can record each one on the tablet; a
//    recording always wins. They also wait for a Gujarati voice service.
// 2. Narrator lines (speaker 'guide'): what the room says in English today, read
//    by the bundled Kokoro Heart narrator. Some words are spelled the way they
//    should sound ("Gunpatee Buppa", "pooja", "deeya", "Pruh saad") because the
//    narrator reads English spelling; the family lines keep the real spelling.
//
// MANDIR_SAY pairs each moment with its family line and its narrator line.

const FAMILY = {
  mandir_come: {
    speaker: 'grandma',
    text: 'ચાલ, મંદિરે જઈએ.',
    reading: 'Chaal, mandire jaiye.',
    meaning: "Come, let's go to the mandir.",
  },
  mandir_bell: {
    speaker: 'grandpa',
    text: 'ઘંટડી વગાડીએ.',
    reading: 'Ghantadi vagadiye.',
    meaning: "Let's ring the bell.",
  },
  mandir_diya: {
    speaker: 'grandma',
    text: 'દીવો પ્રગટાવીએ.',
    reading: 'Divo pragataviye.',
    meaning: "Let's light the diya.",
  },
  mandir_flower: {
    speaker: 'grandma',
    text: 'ફૂલ ચઢાવીએ.',
    reading: 'Phool chadhaviye.',
    meaning: "Let's offer a flower.",
  },
  mandir_aarti: {
    speaker: 'grandpa',
    text: 'આરતી કરીએ.',
    reading: 'Aarti kariye.',
    meaning: "Let's do aarti.",
  },
  mandir_namaste: {
    speaker: 'grandpa',
    text: 'હાથ જોડીએ.',
    reading: 'Haath jodiye.',
    meaning: "Let's fold our hands.",
  },
  mandir_prasad: {
    speaker: 'grandma',
    text: 'લે, પ્રસાદ.',
    reading: 'Le, prasad.',
    meaning: 'Here is prasad.',
  },
  mandir_next: {
    speaker: 'grandma',
    text: 'હવે શું કરીશું?',
    reading: 'Have shu karishu?',
    meaning: 'What do we do now?',
  },
  mandir_ganpati: {
    speaker: 'grandpa',
    text: 'ગણપતિ બાપ્પા મોરયા!',
    reading: 'Ganpati Bappa Morya!',
    meaning: 'Hail Ganpati Bappa! (when she offers him a flower)',
  },
  mandir_hanuman: {
    speaker: 'grandpa',
    text: 'જય હનુમાન!',
    reading: 'Jai Hanuman!',
    meaning: 'Glory to Hanuman! (when she offers him a flower)',
  },
  mandir_share: {
    speaker: 'grandma',
    text: 'દાદાને પણ આપ.',
    reading: 'Dada ne pan aap.',
    meaning: 'Give some to Dada too.',
  },
  mandir_done: {
    speaker: 'grandma',
    text: 'જય શ્રી કૃષ્ણ!',
    reading: 'Jai Shri Krishna!',
    meaning: 'Jai Shri Krishna! (the puja is finished)',
  },
  mandir_aarti_give: {
    speaker: 'grandma',
    text: 'આરતી અહીં લાવ.',
    reading: 'Aarti ahin laav.',
    meaning: 'Bring the aarti here. (after her circles, to give the aarti to Ba and Dada)',
  },
  mandir_jai_dada: {
    speaker: 'grandpa',
    text: 'જય શ્રી કૃષ્ણ!',
    reading: 'Jai Shri Krishna!',
    meaning: 'Jai Shri Krishna! (Dada takes the aarti from her)',
  },
  mandir_aarti_you: {
    speaker: 'grandma',
    text: 'હવે તું લે.',
    reading: 'Have tu le.',
    meaning: 'Now you take it. (her own turn to take the aarti)',
  },
  mandir_chalisa: {
    speaker: 'grandpa',
    text: 'जय हनुमान ज्ञान गुन सागर। जय कपीस तिहुँ लोक उजागर॥',
    reading: 'Jai Hanuman gyan gun sagar, jai kapis tihun lok ujagar.',
    meaning: 'Hanuman Chalisa (sing or say it slowly): plays while she circles the aarti thali',
  },
  mandir_kanha_where: {
    speaker: 'grandma',
    text: 'કાનો ક્યાં ગયો?',
    reading: 'Kano kya gayo?',
    meaning: 'Where did Kanha go?',
  },
};

const guide = (text, meaning) => ({ speaker: 'guide', text, reading: '', meaning });
const NARRATOR = {
  mandir_say_hello: guide("Let's do pooja with Ba and Dada.", 'Arriving, while Ba still shows each step'),
  mandir_say_yourself: guide('Can you do the pooja by yourself?', 'Arriving, once she knows the order'),
  mandir_say_again: guide('We did our pooja today. Ring the bell to do it again.', 'Coming back after finishing today'),
  mandir_say_next: guide('What comes next?', 'Between steps, once she knows the order'),
  mandir_say_bell: guide('First, ring the bell.', 'Step 1'),
  mandir_say_diya: guide('Now light the deeya.', 'Step 2 (diya)'),
  mandir_say_flowers: guide('Flowers for Gunpatee Buppa and Hunumaan.', 'Step 3 (Ganpati Bappa and Hanuman)'),
  mandir_say_find_ganpati: guide('Where is Gunpatee Buppa?', 'Step 3, finding Ganpati Bappa by sight'),
  mandir_say_find_hanuman: guide('Where is Hunumaan?', 'Step 3, finding Hanuman by sight'),
  mandir_say_ganpati: guide('Gunpatee Buppa Moreya!', 'Ganpati Bappa answers her'),
  mandir_say_hanuman: guide('Jai Hunumaan!', 'Hanuman answers her'),
  mandir_say_aarti: guide('Now the aarti. Round and round.', 'Step 4'),
  mandir_say_aarti_give: guide('Bring the aarti to Ba and Dada!', 'Step 4, after her circles: the aarti goes to Ba and Dada'),
  mandir_say_jai_ba: guide('Jai Shree Krishna, says Ba!', 'Ba takes the aarti'),
  mandir_say_jai_dada: guide('Jai Shree Krishna, says Dada!', 'Dada takes the aarti'),
  mandir_say_aarti_you: guide('Now one for you! Tap the aarti.', 'Step 4, her own turn to take the aarti'),
  mandir_say_jai_you: guide('Jai Shree Krishna!', 'She takes the aarti'),
  mandir_say_namaste: guide('Fold your hands with Ba. Be very still.', 'Step 5'),
  mandir_say_prasad: guide('Pruh saad! One for you.', 'Step 6 (prasad)'),
  mandir_say_share: guide('Now share with Dada and Ba.', 'Step 6, sharing'),
  mandir_say_yum_dada: guide('Mmm, says Dada!', 'Dada eats his prasad'),
  mandir_say_yum_ba: guide('Mmm, says Ba!', 'Ba eats her prasad'),
  mandir_say_done: guide('Our pooja is done. Jai Shree Krishna!', 'The end of the puja'),
  mandir_say_new_diya: guide('A new deeya for today!', 'A diya added for a new day'),
  mandir_say_by_heart: guide('You did it all by yourself!', 'A whole puja from memory'),
  mandir_say_kanha_shh: guide('Shh! Who is that?', 'Kanha peeks out'),
  mandir_say_kanha_where: guide('Where did Kaanha go?', 'Kanha has hidden'),
  mandir_say_kanha_found: guide('You found Kaanha!', 'She found him'),
  mandir_say_kanha_watch: guide('Watch Kaanha very carefully!', 'Before he hides somewhere new'),
  mandir_say_kanha_makhan: guide('Kaanha loves maakhan!', 'Kanha eats his butter'),
  mandir_say_petals: guide('Flowers are falling! Catch five!', 'Surprise: marigolds fall from the toran'),
  mandir_say_petals_done: guide('Five flowers for Gunpatee Buppa and Hunumaan!', 'Surprise: she caught five'),
  mandir_say_petals_pretty: guide('What pretty flowers!', 'Surprise: the marigolds end anyway'),
  mandir_say_bell_echo: guide("Listen to Dada's bell. Ring it like Dada!", "Surprise: Dada's bell game"),
  mandir_say_bell_same: guide('Just like Dada!', 'Surprise: she rang the same number'),
  mandir_say_bell_again: guide('Listen again!', 'Surprise: Dada rings it once more'),
  mandir_say_cow_call: guide("Kaanha's flute calls the cow. Tap Kaanha to play!", "Surprise: Kanha's flute and the cow"),
  mandir_say_cow_moo: guide("Moo! The cow loves Kaanha's music.", 'Surprise: the cow arrives'),
};

/** Every mandir line, family and narrator, merged into PHRASES by js/data/phrases.js.
 * Grown-ups lists only the family ones (speaker grandma/grandpa) for recording. */
export const MANDIR_LINES = { ...FAMILY, ...NARRATOR };

/** Each moment: the family line that wins when recorded, else the narrator line. */
export const MANDIR_SAY = Object.freeze({
  hello: ['mandir_come', 'mandir_say_hello'],
  yourself: ['mandir_come', 'mandir_say_yourself'],
  again: [null, 'mandir_say_again'],
  next: ['mandir_next', 'mandir_say_next'],
  bell: ['mandir_bell', 'mandir_say_bell'],
  diya: ['mandir_diya', 'mandir_say_diya'],
  flowers: ['mandir_flower', 'mandir_say_flowers'],
  find_ganpati: [null, 'mandir_say_find_ganpati'],
  find_hanuman: [null, 'mandir_say_find_hanuman'],
  ganpati: ['mandir_ganpati', 'mandir_say_ganpati'],
  hanuman: ['mandir_hanuman', 'mandir_say_hanuman'],
  aarti: ['mandir_aarti', 'mandir_say_aarti'],
  aarti_give: ['mandir_aarti_give', 'mandir_say_aarti_give'],
  jai_ba: ['mandir_done', 'mandir_say_jai_ba'],
  jai_dada: ['mandir_jai_dada', 'mandir_say_jai_dada'],
  aarti_you: ['mandir_aarti_you', 'mandir_say_aarti_you'],
  jai_you: ['mandir_done', 'mandir_say_jai_you'],
  namaste: ['mandir_namaste', 'mandir_say_namaste'],
  prasad: ['mandir_prasad', 'mandir_say_prasad'],
  share: ['mandir_share', 'mandir_say_share'],
  yum_dada: [null, 'mandir_say_yum_dada'],
  yum_ba: [null, 'mandir_say_yum_ba'],
  done: ['mandir_done', 'mandir_say_done'],
  new_diya: [null, 'mandir_say_new_diya'],
  by_heart: [null, 'mandir_say_by_heart'],
  kanha_shh: [null, 'mandir_say_kanha_shh'],
  kanha_where: ['mandir_kanha_where', 'mandir_say_kanha_where'],
  kanha_found: [null, 'mandir_say_kanha_found'],
  kanha_watch: [null, 'mandir_say_kanha_watch'],
  kanha_makhan: [null, 'mandir_say_kanha_makhan'],
  petals: [null, 'mandir_say_petals'],
  petals_done: [null, 'mandir_say_petals_done'],
  petals_pretty: [null, 'mandir_say_petals_pretty'],
  bell_echo: [null, 'mandir_say_bell_echo'],
  bell_same: [null, 'mandir_say_bell_same'],
  bell_again: [null, 'mandir_say_bell_again'],
  cow_call: [null, 'mandir_say_cow_call'],
  cow_moo: [null, 'mandir_say_cow_moo'],
});
