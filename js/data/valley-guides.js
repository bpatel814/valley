// These guides share one boot request. Room code and pictures still load on demand.
export const KITTEN_PHRASES = {
  kitten_hold: { text: 'એનો પંજો પકડ ને.', speaker: 'guide', note: 'Painting on the cushion' },
  kitten_up: { text: 'બંને હાથ ઉપર!', speaker: 'guide', note: 'Paws up' },
  kitten_squeeze: { text: 'મુઠ્ઠી વાળ, ને હવે છોડ!', speaker: 'guide', note: 'Paws together' },
  kitten_shake: { text: 'હાથ હલાવ, હલાવ!', speaker: 'guide', note: 'Paws loose' },
  kitten_together: { text: 'તું પણ એની સાથે કર ને!', speaker: 'guide', note: 'Play with the kitten' },
  kitten_grew: { text: 'જો, પાછા મોટા થયા!', speaker: 'guide', note: 'The next day' },
};

// Daddy's opening questions. A steer is heard only after two quieter steps.
export const ROAD_PHRASES = {
  road_kept: { text: 'તું ફરી ફરી કરતી રહી, ને થઈ ગયું!', speaker: 'papa', note: 'Through after three independent tries' },
  road_slow: { text: 'ધીમેથી, ધીમેથી', reading: 'Dhimethi, dhimethi', meaning: 'Slowly, slowly.', speaker: 'papa', note: 'Three scribbles or undos in a row' },
  road_return: { text: 'જો, તારું ચિત્ર અહીં જ છે!', speaker: 'papa', note: 'Her flagged drawing on the next visit' },
  road_open_1: { text: 'રીંછને પેલી બાજુ જવું છે!', speaker: 'papa', note: 'Bear at the river' },
  road_open_duck: { text: 'Duck wants to cross, too.', speaker: 'papa', note: 'The wider crossing' },
  road_open_2: { text: "That's a tall wall.", speaker: 'papa', note: 'The wall' },
  road_open_3: { text: 'બિલાડીના પગ તો કેટલા નાના!', speaker: 'papa', note: 'The pond' },
  road_open_4: { text: 'Elephant wants to come too.', speaker: 'papa', note: 'Elephant at her bridge' },
  road_open_5: { text: "It's too deep to stand in.", speaker: 'papa', note: 'The deep river' },
  road_open_7: { text: 'Bear loves mangoes.', speaker: 'papa', note: 'The orchard' },
  road_again: { text: 'ફરીથી કર', reading: 'Farithi kar', meaning: 'Try again.', speaker: 'papa', note: 'Road help step three' },
};

// Whole words only. Individual phonemes wait for a listener.
const guide = text => ({ text, speaker: 'guide', note: 'Her Words, courtyard' });
export const HW_PHRASES = {
  hw_cat: guide('Cat.'),
  hw_hat: guide('Hat.'),
  hw_bat: guide('Bat.'),
  hw_sat: guide('Sat.'),
  hw_rat: guide('Rat.'),
  hw_mat: guide('Mat.'),
  hw_make_hat: guide('Now make it hat.'),
  hw_make_bat: guide('Now make it bat.'),
  hw_make_cat: guide('Now make it cat.'),
  hw_make_rat: guide('Now make it rat.'),
  hw_make_mat: guide('Now make it mat.'),
  hw_name: guide('ચાલ, તારું નામ લખીએ!'),
  hw_more: guide('Can you write it?'),
  hw_free: guide('બીજું શું બનાવીએ?'),
  hw_paper_ask: guide('કોઈને ચોંટાડ્યું કે નહીં?'),
  hw_remember_cat: guide('Can you write cat?'),
  hw_remember_hat: guide('Can you write hat?'),
  hw_remember_bat: guide('Can you write bat?'),
  hw_remember_rat: guide('Can you write rat?'),
  hw_remember_mat: guide('Can you write mat?'),
  hw_paper_cat: guide('Get real paper. Write cat. Stick it on somebody!'),
  hw_paper_hat: guide('Get real paper. Write hat. Stick it on somebody!'),
  hw_paper_bat: guide('Get real paper. Write bat. Stick it on somebody!'),
  hw_paper_rat: guide('Get real paper. Write rat. Stick it on somebody!'),
  hw_paper_mat: guide('Get real paper. Write mat. Stick it on somebody!'),
};

// Ba tells the bridge stories in Gujarati. A family recording of any line wins over the bundled voice.
const ba = (text, reading, meaning) => ({ speaker: 'grandma', place: 'Story box', text, reading, meaning, note: 'Story box · ' + reading + ' = ' + meaning });
// Keep the earlier recording slots for the story questions.
const also = text => ({ speaker: 'grandma', text, note: 'Story box · after Ba says it in Gujarati' });
export const STONE_LINES = {
  stone_sea: ba('સીતાજી દરિયાની પેલે પાર છે. રામ ભગવાન ત્યાં કેવી રીતે જશે?', 'Sitaji dariya ni pele paar chhe. Ram Bhagwan tya kevi rite jashe?', 'Sita is across the sea. How will Ram get there?'),
  stone_push: ba('બધાએ એક મોટો પથરો દરિયામાં નાખ્યો.', 'Badha e ek moto pathro dariya ma naakhyo.', 'Everyone pushed a big stone into the sea.'),
  stone_write: ba('હનુમાનજી કહે, એના પર રામનું નામ લખો!', 'Hanumanji kahe, ena par Ram nu naam lakho!', "Hanuman said, write Ram's name on it!"),
  stone_floats: ba('જો, પથરો તર્યો!', 'Jo, pathro taryo!', 'Look, the stone floated!'),
  stone_more: ba('પછી તો બધા પથરા પર રામનું નામ લખ્યું.', 'Pachhi to badha pathra par Ram nu naam lakhyu.', "Then Ram's name went on every stone."),
  stone_across: ba('એક એક પથરો મૂકતા ગયા, ને પુલ બની ગયો!', 'Ek ek pathro mookta gaya, ne pul bani gayo!', 'Stone by stone, and there was a bridge!'),
  box_choose: ba('આજે કઈ વાર્તા કહું?', 'Aaje kai vaarta kahu?', 'Which story shall I tell today?'),
  box_next: ba('પછી શું થયું?', 'Pachhi shu thayu?', 'And then what happened?'),
  box_order: ba('સૌથી પહેલાં શું થયું?', 'Sauthi pahela shu thayu?', 'What happened first of all?'),
  stone_why: ba('પથરો શેનાથી તર્યો?', 'Pathro shenathi taryo?', 'What made the stone float?'),
  stone_cat: ba('પછી બિલાડીએ રામનું નામ લખ્યું, હેં?', 'Pachhi bilaadi e Ram nu naam lakhyu, he?', "And then the cat wrote Ram's name, huh?"),
  squirrel_try: ba('એક નાની ખિસકોલી આવી. એને પણ મોટો પથરો ઉપાડવો હતો.', 'Ek naani khiskoli aavi. Ene pan moto pathro upaadvo hato.', 'A little squirrel came. She wanted to lift a big stone too.'),
  squirrel_sand: ba('એ રેતીમાં આળોટી, ને પુલ પર જઈને રેતી ખંખેરી.', 'E reti ma aaloti, ne pul par jai ne reti khankheri.', 'She rolled in the sand, and went and shook it out on the bridge.'),
  squirrel_little: ba('થોડી થોડી કરીને, બહુ બધી!', 'Thodi thodi kari ne, bahu badhi!', 'A little and a little makes a lot!'),
  squirrel_laugh: ba('વાંદરા હસવા લાગ્યા. તું તો સાવ નાની છે!', 'Vaandra hasva laagya. Tu to saav naani chhe!', "The monkeys laughed. You're so tiny!"),
  squirrel_hold: ba('પણ રામ ભગવાન કહે, તારી કાંકરીથી જ મોટા પથરા ટકે છે.', 'Pan Ram Bhagwan kahe, taari kaankri thi j mota pathra take chhe.', "But Ram said, it's your little pebbles that hold the big stones."),
  squirrel_stroke: ba('પછી એની પીઠ પર વહાલથી હાથ ફેરવ્યો.', 'Pachhi eni pith par vahaal thi haath feravyo.', 'Then he stroked her back, lovingly.'),
  squirrel_stripes: ba('એટલે જ ખિસકોલીની પીઠ પર પટ્ટા છે!', 'Etle j khiskoli ni pith par patta chhe!', "And that's why squirrels have stripes on their backs!"),
  squirrel_why: ba('રામ ભગવાને ખિસકોલીને કેમ વહાલ કર્યું?', 'Ram Bhagwan e khiskoli ne kem vahaal karyu?', 'Why was Ram so loving to the squirrel?'),
  squirrel_gap: ba('કાંકરી ના હોય તો પુલનું શું થાય?', 'Kaankri na hoy to pul nu shu thaay?', 'What happens to the bridge without the pebbles?'),
  squirrel_wrong: ba('પછી ખિસકોલીએ સૌથી મોટો પથરો ઉપાડ્યો, હેં?', 'Pachhi khiskoli e sauthi moto pathro upaadyo, he?', 'And then the squirrel lifted the biggest stone, huh?'),
  squirrel_show: ba('મને બતાવ, નાની ખિસકોલીએ કેવી રીતે મદદ કરી?', 'Mane bataav, naani khiskoli e kevi rite madad kari?', 'Show me, how did the little squirrel help?'),
  bridge_both: ba('હવે તું મને આખી વાર્તા કહે!', 'Have tu mane aakhi vaarta kahe!', 'Now you tell me the whole story!'),
  bridge_job: ba('હવે તું મદદ કર. મારા ચશ્મા લાવીશ, કે ચંપલ ગોઠવીશ?', 'Have tu madad kar. Maara chashma laavish, ke champal gothvish?', 'Now you help. Will you bring my glasses, or line up the shoes?'),
  box_choose_en: also('Which story today?'),
  box_order_en: also('Which picture comes first?'),
  stone_write_en: also('Hanuman said, “Write Ram’s name on it.”'),
  stone_why_en: also('What made the stone float?'),
  stone_cat_en: also('And then the cat wrote Ram’s name?'),
  squirrel_why_en: also('Why did Ram say thank you to the squirrel?'),
  squirrel_gap_en: also('What would happen without the little pebbles?'),
  squirrel_wrong_en: also('And then the squirrel carried the biggest stone?'),
  squirrel_show_en: also('Can you show my puppet how the smallest helper made the bridge work?'),
  bridge_both_en: also('Tell me the whole story of the bridge.'),
  bridge_job_en: also('Your turn to help. Bring me my glasses, or put the shoes in a row?'),
};

// The greeting can also be recorded in the usual slot.
export const GREEN_LINES = {
  green_praise: { text: 'You rolled it back.', speaker: 'papa', note: 'The return pass' },
  green_ask: { text: 'Hi, I\'m Rayna, can I play?', speaker: 'guide', note: 'The child waves on the green' },
  green_no: { text: 'Not right now. I\'m eating.', speaker: 'guide', note: 'A soft, friendly reply' },
  green_later: { text: 'That\'s fine. You can play with someone else.', speaker: 'papa', note: 'Other friends are free' },
  green_join: { text: 'Can I play now?', speaker: 'guide', note: 'The bunny comes over' },
  green_yes: { text: 'Yes! Let\'s roll!', speaker: 'guide', note: 'A friend rolls the ball' },
};

// ------------------------------------------------------------------ the family in Gujarati
// How Ba, Dada, Hiral Ba, Mama and Daddy talk to her: short, everyday, village Gujarati.
// Every line can be recorded in Grown-ups, and a recording wins over the bundled voice.
// `speaker` is whose recording slot it is. Hiral Ba's lines are kept in Ba's list, under her name.
const line = (speaker, place) => (text, reading, meaning) => ({ speaker, place, text, reading, meaning });
const RUPEES = { 2: ['બે', 'Be'], 4: ['ચાર', 'Chaar'], 6: ['છ', 'Chha'], 8: ['આઠ', 'Aath'], 10: ['દસ', 'Das'], 12: ['બાર', 'Baar'], 14: ['ચૌદ', 'Chaud'], 16: ['સોળ', 'Sol'], 18: ['અઢાર', 'Adhaar'], 20: ['વીસ', 'Vees'] };
const prices = (who, make) => Object.fromEntries(Object.entries(RUPEES).map(([n, [gu, en]]) => [`gu_${who}_rs_${n}`, make(gu, en, n)]));

const shopDada = line('grandpa', 'Shop'), shopBa = line('grandma', 'Shop'), shopHiral = line('grandma', 'Shop · Hiral Ba');
const shopMama = line('mama', 'Shop'), shopDaddy = line('papa', 'Shop');
const SHOP_TALK = {
  gu_shop_open: shopDada('ચાલો, દુકાન ખોલીએ!', 'Chalo, dukaan kholiye!', "Come on, let's open the shop!"),
  gu_shop_open_2: shopDada('દુકાન ખોલ, બેટા!', 'Dukaan khol, beta!', 'Open the shop, sweetheart!'),
  gu_bring_mango: shopDada('કેટલી કેરી લાવું?', 'Ketli keri laavu?', 'How many mangoes shall I bring?'),
  gu_bring_banana: shopDada('કેટલાં કેળાં લાવું?', 'Ketla kela laavu?', 'How many bananas shall I bring?'),
  gu_bring_apple: shopDada('કેટલાં સફરજન લાવું?', 'Ketla safarjan laavu?', 'How many apples shall I bring?'),
  gu_bring_cookie: shopDada('કેટલાં બિસ્કીટ લાવું?', 'Ketla biskit laavu?', 'How many cookies shall I bring?'),
  gu_bring_roti: shopDada('કેટલી રોટલી લાવું?', 'Ketli rotli laavu?', 'How many rotis shall I bring?'),
  gu_bring_honey: shopDada('કેટલું મધ લાવું?', 'Ketlu madh laavu?', 'How much honey shall I bring?'),
  gu_bring_fish: shopDada('કેટલી માછલી લાવું?', 'Ketli maachhli laavu?', 'How many fish shall I bring?'),
  gu_bring_carrot: shopDada('કેટલાં ગાજર લાવું?', 'Ketla gaajar laavu?', 'How many carrots shall I bring?'),
  gu_bring_milk: shopDada('કેટલું દૂધ લાવું?', 'Ketlu doodh laavu?', 'How much milk shall I bring?'),
  gu_bring_ladoo: shopDada('કેટલા લાડુ લાવું?', 'Ketla laadu laavu?', 'How many ladoos shall I bring?'),
  gu_bring_any: shopDada('કેટલાં લાવું?', 'Ketla laavu?', 'How many shall I bring?'),
  gu_bring_more: shopDada('હજી કેટલાં લાવું?', 'Haji ketla laavu?', 'How many more shall I bring?'),
  gu_box_full: shopDada('ખોખું ભરવા કેટલાં જોઈએ?', 'Khokhu bharva ketla joiye?', 'How many do we need to fill the box?'),
  gu_what_wrote: shopDada('કેટલા લખ્યા, બેટા?', 'Ketla lakhya, beta?', 'How many did you write, sweetheart?'),
  gu_give_slip: shopDada('લાવ, ચિઠ્ઠી આપ!', 'Laav, chitthi aap!', 'Come, give me the note!'),
  gu_zero: shopDada('મીંડું!', 'Meendu!', 'Zero!'),
  gu_nothing: shopDada('લે બેટા, કશું નઈ!', 'Le beta, kashu nai!', 'Here you go, sweetheart. Nothing at all!'),
  gu_one_more: shopDada('હજી એક?', 'Haji ek?', 'One more?'),
  gu_two_more: shopDada('હજી બે?', 'Haji be?', 'Two more?'),
  gu_three_more: shopDada('હજી ત્રણ?', 'Haji tran?', 'Three more?'),
  gu_short: shopDada('ઓછાં પડ્યાં! હજી લાવું?', 'Ochha padya! Haji laavu?', "Not enough! Shall I bring more?"),
  gu_just_right: shopDada('બરાબર થઈ ગયું!', 'Barabar thai gayu!', "That's just right!"),
  gu_who_first: shopDada('પહેલાં કોને આપીએ?', 'Pahela kone aapiye?', 'Who shall we give it to first?'),
  gu_cart_full: shopDada('બસ! લારી ભરાઈ ગઈ!', 'Bas! Laari bharai gai!', 'Stop! The cart is full!'),
  gu_tomorrow: shopDada('કંઈ વાંધો નઈ, કાલે આપીશું.', 'Kai vaandho nai, kaale aapishu.', "No problem, we'll give it tomorrow."),
  gu_fill_box: shopDada('ખોખું ભરી દે!', 'Khokhu bhari de!', 'Fill up the box!'),
  gu_too_many: shopDada('અરે, વધારે થઈ ગયાં!', 'Are, vadhare thai gaya!', "Oh, that's too many!"),
  gu_too_few: shopDada('હજી થોડાં જોઈએ!', 'Haji thoda joiye!', 'We still need a few!'),
  gu_slowly: shopDada('ધીમેથી, ધીમેથી.', 'Dhimethi, dhimethi.', 'Slowly, slowly.'),
  gu_take_back: shopDada('આ બે પાછાં લઈ લે.', 'Aa be paachha lai le.', 'Take these two back.'),
  gu_cat_bag: shopDada('અરે, આ તો બિલાડી છે!', 'Are, aa to bilaadi chhe!', "Hey, that's the cat!"),
  gu_tray: shopDada('પહેલાં કાલે સામાન લાવવાના પૈસા.', 'Pahela kaale saamaan laavva na paisa.', "First, the money for tomorrow's shopping."),
  gu_jar: shopDada('બાકીના બધા તારા!', 'Baaki na badha taara!', 'All the rest are yours!'),
  gu_choice: shopDada('હમણાં કંઈ લેવું છે, કે પૈસા ભેગા કરવા છે?', 'Hamna kai levu chhe, ke paisa bhega karva chhe?', 'Get something now, or save up the money?'),
  gu_cloth: shopDada('કપડું ખેંચ!', 'Kapdu khench!', 'Pull the cloth!'),
  gu_sell: shopDada('દુકાનમાં શું વેચીએ?', 'Dukaan ma shu vechiye?', 'What shall we sell in the shop?'),
  gu_make_ten: shopDada('દસ કરવા હજી કેટલા જોઈએ?', 'Das karva haji ketla joiye?', 'How many more to make ten?'),
  gu_shop_grew: shopDada('વાહ! આપણી દુકાન મોટી થઈ ગઈ!', 'Vaah! Aapni dukaan moti thai gai!', 'Wow! Our shop got bigger!'),
  gu_shop_shut: shopDada('દુકાન બંધ! કાલે પાછા આવીશું.', 'Dukaan bandh! Kaale paachha aavishu.', "Shop's closed! We'll be back tomorrow."),
  gu_saved: shopDada('વાહ, પૈસા ભેગા થાય છે!', 'Vaah, paisa bhega thaay chhe!', 'Look at that, the money is adding up!'),
  ...prices('dada', (gu, en, n) => shopDada(gu + ' રૂપિયા!', en + ' rupiya!', n + ' rupees! (what it costs)')),
  ...prices('ba', (gu, en, n) => shopBa('લે, ' + gu + ' રૂપિયા.', 'Le, ' + en.toLowerCase() + ' rupiya.', 'Here, ' + n + ' rupees. (Ba pays)')),
  gu_ba_count_them: shopBa('મને ગણીને આપજે, બેટા!', 'Mane gani ne aapje, beta!', 'Count them out for me, sweetheart!'),
  gu_ba_bag: shopBa('થેલી પર કંઈક દોરી આપ!', 'Theli par kaik dori aap!', 'Draw me something on the bag!'),
  gu_ba_thanks: shopBa('વાહ, સરસ! આવજે, બેટા!', 'Vaah, saras! Aavje, beta!', 'Lovely! Bye, sweetheart!'),
  gu_dada_my_turn: shopDada('ચાલો, હવે મારો વારો!', 'Chalo, have maaro vaaro!', 'Come on, my turn now!'),
  gu_dada_bag: shopDada('થેલી પર મારું મોઢું દોર!', 'Theli par maaru modhu dor!', 'Draw my face on the bag!'),
  gu_hiral_count_them: shopHiral('કેમ છે, બેટા? મને ગણીને આપ!', 'Kem chhe, beta? Mane gani ne aap!', 'How are you, sweetheart? Count them out for me!'),
  gu_hiral_bag: shopHiral('મને ફૂલ દોરી આપ ને!', 'Mane phool dori aap ne!', 'Draw me a flower, please!'),
  gu_hiral_thanks: shopHiral('બહુ સરસ! આવજે, બેટા!', 'Bahu saras! Aavje, beta!', 'Very nice! Bye, sweetheart!'),
  gu_mama_please: shopMama('મને પણ આપ ને, બેટા!', 'Mane pan aap ne, beta!', 'Some for me too, please, sweetheart!'),
  gu_mama_thanks: shopMama('વાહ, સરસ! થેન્ક યુ, બેટા!', 'Vaah, saras! Thank you, beta!', 'Lovely! Thank you, sweetheart!'),
  gu_daddy_hungry: shopDaddy('ચાલો, ચાલો! મને ભૂખ લાગી છે!', 'Chalo, chalo! Mane bhookh laagi chhe!', "Come on, come on! I'm hungry!"),
  gu_daddy_thanks: shopDaddy('વાહ, સરસ! થેન્ક યુ, બેટા!', 'Vaah, saras! Thank you, beta!', 'Lovely! Thank you, sweetheart!'),
};

// The ice cream counter. Whoever is waiting does the talking.
const ICE = 'Ice cream';
const iceVoice = { ba: line('grandma', ICE), dada: line('grandpa', ICE), hiral: line('grandma', ICE + ' · Hiral Ba'), mama: line('mama', ICE), daddy: line('papa', ICE) };
const ICE_ASK = {
  ba: [['મને કોન આપ, બેટા!', 'Mane cone aap, beta!', 'Give me a cone, sweetheart!'], ['મને કપમાં આપ, બેટા!', 'Mane cup ma aap, beta!', 'Give me mine in a cup, sweetheart!']],
  dada: [['મારે કોન ખાવો છે!', 'Maare cone khaavo chhe!', 'I want to eat a cone!'], ['મને કપમાં આપજે!', 'Mane cup ma aapje!', 'Give me mine in a cup!']],
  hiral: [['મને એક કોન આપ ને, બેટા.', 'Mane ek cone aap ne, beta.', 'One cone, please, sweetheart!'], ['મને કપમાં આપજે, બેટા!', 'Mane cup ma aapje, beta!', 'Give me mine in a cup, sweetheart!']],
  mama: [['મને પણ કોન આપ ને!', 'Mane pan cone aap ne!', 'A cone for me too, please!'], ['મને કપમાં આપ ને!', 'Mane cup ma aap ne!', 'In a cup for me, please!']],
  daddy: [['મને કોન આપ! જલ્દી, જલ્દી!', 'Mane cone aap! Jaldi, jaldi!', 'Give me a cone! Quick, quick!'], ['મને કપમાં આપ! જલ્દી, જલ્દી!', 'Mane cup ma aap! Jaldi, jaldi!', 'Give me a cup! Quick, quick!']],
};
const ICE_NAMES = {
  vanilla: ['વેનિલા.', 'Vanilla.', 'Vanilla.'], strawberry: ['સ્ટ્રોબેરી.', 'Strawberry.', 'Strawberry.'], chocolate: ['ચોકલેટ.', 'Chocolate.', 'Chocolate.'],
  mint: ['મિન્ટ.', 'Mint.', 'Mint.'], blueberry: ['બ્લુબેરી.', 'Blueberry.', 'Blueberry.'], honey: ['મધ.', 'Madh.', 'Honey.'],
  mango: ['કેરી.', 'Keri.', 'Mango.'], kesar: ['કેસર પિસ્તા.', 'Kesar pista.', 'Kesar pista.'], rose: ['ગુલાબ.', 'Gulab.', 'Rose.'],
  cherry: ['ઉપર ચેરી.', 'Upar cherry.', 'A cherry on top.'], star: ['ઉપર તારો મૂક ને.', 'Upar taaro mook ne.', 'A star on top.'], sauce: ['ઉપર ચોકલેટ.', 'Upar chocolate.', 'Chocolate on top.'],
};
const ICE_HELP = {
  scoop: ['હવે આઈસ્ક્રીમ મૂક!', 'Have ice cream mook!', 'Now put the ice cream on!'],
  one_more: ['હજી એક!', 'Haji ek!', 'One more!'],
  topping: ['ઉપર શું મૂકીએ?', 'Upar shu mookiye?', 'What shall we put on top?'],
  squeeze: ['ઉપર થોડી ચોકલેટ!', 'Upar thodi chocolate!', 'A little chocolate on top!'],
  serve: ['ઘંટડી વગાડ!', 'Ghantdi vagaad!', 'Ring the bell!'],
  again: ['ફરીથી કર.', 'Farithi kar.', 'Try again.'],
  row: ['હવે શું આવશે, બોલ તો?', 'Have shu aavshe, bol to?', 'What comes next?'],
  invent: ['તને ગમે એવો બનાવ!', 'Tane game evo banaav!', 'Make whatever kind you like!'],
};
const ICE_LAST = {
  ba: ['બહુ મસ્ત! મને બહુ ભાવ્યો!', 'Bahu mast! Mane bahu bhaavyo!', 'So good! I loved it!'],
  dada: ['ઠંડો, ઠંડો! મજા આવી ગઈ!', 'Thando, thando! Maja aavi gai!', 'Cold, cold! That was fun!'],
  hiral: ['વાહ! મને બહુ ભાવ્યો!', 'Vaah! Mane bahu bhaavyo!', 'Wow! I loved it!'],
  mama: ['અરે વાહ! બહુ મસ્ત છે!', 'Are vaah! Bahu mast chhe!', "Oh wow! It's so good!"],
  daddy: ['બહુ ભાવ્યો! હજી એક આપ!', 'Bahu bhaavyo! Haji ek aap!', 'I loved it! Give me another one!'],
};
const ICE_TALK = Object.fromEntries(Object.entries(iceVoice).flatMap(([who, says]) => [
  ['cone', ...ICE_ASK[who][0]], ['cup', ...ICE_ASK[who][1]],
  ['melt', 'ઓગળી જાય છે! યાદ રાખજે!', 'Ogli jaay chhe! Yaad raakhje!', "It's melting! Remember it!"],
  ['recall', 'મેં શું માંગ્યું’તું?', 'Me shu maangyu tu?', 'What did I ask for?'],
  ['knew', 'વાહ! તને યાદ રહ્યું!', 'Vaah! Tane yaad rahyu!', 'Wow! You remembered!'],
  ['yum', ...ICE_LAST[who]],
  // Mama and Daddy mix: the flavors and what went wrong stay in English. The grandparents do all of it in Gujarati.
  ...[...Object.entries(ICE_NAMES), ...Object.entries(ICE_HELP)].filter(([id]) => !['mama', 'daddy'].includes(who) || ['scoop', 'one_more', 'topping', 'squeeze', 'serve'].includes(id)).map(([id, words]) => [id, ...words]),
].map(([id, ...words]) => [`gu_${who}_ice_${id}`, says(...words)])));

const roofDada = line('grandpa', 'Kite roof'), roofBa = line('grandma', 'Kite roof');
const ROOF_TALK = {
  gu_kite_hello: roofDada('આવ, બેટા! પતંગ ચગાવીએ!', 'Aav, beta! Patang chagaaviye!', "Come, sweetheart! Let's fly kites!"),
  gu_kite_draw: roofDada('તારો પતંગ દોર!', 'Taaro patang dor!', 'Draw your kite!'),
  gu_kite_pull: roofDada('દોરી ખેંચ, નીચે સુધી!', 'Dori khench, niche sudhi!', 'Pull the string, all the way down!'),
  gu_kite_up: roofDada('ચગ્યો! ચગ્યો!', 'Chagyo! Chagyo!', "It's up! It's flying!"),
  gu_kite_slack: roofDada('ઢીલ મૂક! ઢીલ મૂક!', 'Dheel mook! Dheel mook!', 'Let it out! Let it out!'),
  gu_kite_who: roofDada('હવે કોને ઉડાડીએ?', 'Have kone udaadiye?', 'Who shall we fly now?'),
  gu_kite_many: roofDada('કેટલા પતંગ મળ્યા?', 'Ketla patang malya?', 'How many kites did you get?'),
  gu_kite_sun: roofBa('આજે ઉતરાણ! હવે દિવસ લાંબા થશે.', 'Aaje Utraan! Have divas laamba thashe.', "Today is Uttarayan! Now the days get longer."),
};

const homeBa = line('grandma', 'Ba’s house'), homeDada = line('grandpa', 'Ba’s house'), homeHiral = line('grandma', 'Ba’s house · Hiral Ba'), homeDaddy = line('papa', 'Ba’s house');
const HOUSE_TALK = {
  gu_ba_flowers: homeBa('ચાલ, તોરણ બનાવીએ!', 'Chaal, toran banaaviye!', "Come, let's make the toran!"),
  gu_ba_picture: homeBa('આ ક્યાં લગાવીએ?', 'Aa kya lagaaviye?', 'Where shall we put this up?'),
  gu_ba_rangoli: homeBa('ચાલ, રંગોળી પૂરીએ!', 'Chaal, rangoli pooriye!', "Come, let's make a rangoli!"),
  gu_ba_tilt: homeBa('અરે, ત્રાંસું છે!', 'Are, traansu chhe!', "Oh, it's crooked!"),
  gu_ba_ten: homeBa('દસ ફૂલ! બહુ સરસ!', 'Das phool! Bahu saras!', 'Ten flowers! Lovely!'),
  gu_ba_yes: homeBa('બોલ, બેટા!', 'Bol, beta!', 'Yes, sweetheart?'),
  gu_dada_yes: homeDada('શું કરે છે, બેટા?', 'Shu kare chhe, beta?', 'What are you up to, sweetheart?'),
  gu_hiral_yes: homeHiral('કેમ છે, બેટા?', 'Kem chhe, beta?', 'How are you, sweetheart?'),
  gu_prasad_all: homeBa('બધાને એક એક લાડુ આપ!', 'Badha ne ek ek laadu aap!', 'Give everybody one ladoo each!'),
  gu_prasad_who: homeBa('અરે, આ કોણ આવ્યું?', 'Are, aa kon aavyu?', "Well, who's this?"),
  gu_prasad_caught: homeDada('પકડાઈ ગયો!', 'Pakdai gayo!', 'Caught him!'),
  gu_prasad_half: homeDaddy('અડધો તારો, અડધો મારો!', 'Addho taaro, addho maaro!', 'Half for you, half for me!'),
  gu_prasad_yours: homeBa('લે, હવે તારો!', 'Le, have taaro!', 'Here, now one for you!'),
  gu_prasad_liked: homeBa('ભાવ્યો, બેટા?', 'Bhaavyo, beta?', 'Did you like it, sweetheart?'),
  gu_rangoli_dots: homeBa('ટપકાં જોડ!', 'Tapka jod!', 'Join the dots!'),
  gu_rangoli_round: homeBa('ગોળ, ગોળ, ગોળ!', 'Gol, gol, gol!', 'Round and round!'),
  gu_rangoli_own: homeBa('હવે તારી જાતે રંગોળી પૂર!', 'Have taari jaate rangoli poor!', 'Now make a rangoli all by yourself!'),
  gu_rangoli_diya: homeBa('હવે દીવો મૂક.', 'Have divo mook.', 'Now put down a diya.'),
  gu_rangoli_colour: homeBa('હવે રંગ પૂર!', 'Have rang poor!', 'Now fill in the color!'),
  gu_rangoli_sweep: homeBa('વાળી નાખ, ફરીથી કરીએ!', 'Vaali naakh, farithi kariye!', "Sweep it up, let's do it again!"),
  gu_rangoli_mend: homeBa('સરખું કરી દે, બેટા!', 'Sarkhu kari de, beta!', 'Put it right, sweetheart!'),
  gu_sleep: homeBa('ચાલ બેટા, હવે ઊંઘવાનું.', 'Chaal beta, have unghvanu.', 'Come, sweetheart, time to sleep now.'),
  gu_book_medicine: homeBa('લક્ષ્મણને દવા જોઈએ છે.', 'Lakshman ne dava joiye chhe.', 'Lakshman needs his medicine.'),
  gu_book_mountain: homeBa('હનુમાનજી આખો ડુંગર ઉપાડી લાવ્યા!', 'Hanumanji aakho dungar upaadi laavya!', 'Hanuman brought the whole mountain!'),
  gu_book_mouse: homeBa('જો, ઉંદર પણ આવ્યો!', 'Jo, undar pan aavyo!', 'Look, the mouse came too!'),
  gu_book_modak: homeBa('ઉંદરને પણ એક મોદક!', 'Undar ne pan ek modak!', 'A modak for the mouse, too!'),
};

const roadDaddy = line('papa', 'Bear’s Road'), wordDaddy = line('papa', 'Her Words'), doorDaddy = line('papa', 'Mystery House');
const drawMama = line('mama', 'Drawing'), nightDada = line('grandpa', 'Mystery House');
const PLACE_TALK = {
  gu_road_duck: roadDaddy('બતકને પણ આવવું છે!', 'Batak ne pan aavvu chhe!', 'Duck wants to come too!'),
  gu_road_wall: roadDaddy('બાપ રે, કેટલી ઊંચી દીવાલ!', 'Baap re, ketli unchi deevaal!', 'Oh boy, what a tall wall!'),
  gu_road_elephant: roadDaddy('હાથીને પણ આવવું છે!', 'Haathi ne pan aavvu chhe!', 'Elephant wants to come too!'),
  gu_road_deep: roadDaddy('પાણી તો બહુ ઊંડું છે!', 'Paani to bahu undu chhe!', 'The water is so deep!'),
  gu_road_mango: roadDaddy('રીંછને કેરી બહુ ભાવે!', 'Reenchh ne keri bahu bhaave!', 'Bear loves mangoes!'),
  gu_road_yes: roadDaddy('વાહ, સરસ! ચાલો!', 'Vaah, saras! Chalo!', "Lovely! Let's go!"),
  gu_chase_get: roadDaddy('હું તને પકડી લઈશ!', 'Hu tane pakdi laish!', "I'm going to catch you!"),
  gu_chase_tied: roadDaddy('અરે, હું તો બંધાઈ ગયો!', 'Are, hu to bandhai gayo!', "Oh no, I'm all tied up!"),
  gu_draw_come: drawMama('ચાલ, દોરીએ!', 'Chaal, doriye!', "Come, let's draw!"),
  gu_draw_again: drawMama('ફરીથી કર, બેટા.', 'Farithi kar, beta.', 'Try it again, sweetheart.'),
  gu_draw_nice: drawMama('વાહ, સરસ!', 'Vaah, saras!', 'Lovely!'),
  gu_draw_done: drawMama('અરે વાહ! કેટલું સરસ દોર્યું!', 'Are vaah! Ketlu saras doryu!', 'Oh wow! You drew that so nicely!'),
  gu_draw_your_turn: drawMama('હવે તારો વારો!', 'Have taaro vaaro!', 'Now your turn!'),
  gu_draw_their_turn: drawMama('હવે એનો વારો!', 'Have eno vaaro!', 'Now the other one gets a turn!'),
  gu_draw_together: drawMama('તમે બંનેએ સાથે દોર્યું!', 'Tame banne e saathe doryu!', 'You two drew it together!'),
  gu_purple: nightDada('જાંબલી', 'Jaambli', 'Purple'),
  gu_brown: nightDada('કથ્થઈ', 'Kaththai', 'Brown'),
  gu_words_come: wordDaddy('ચાલ, લખીએ!', 'Chaal, lakhiye!', "Come, let's write!"),
  gu_words_cat: wordDaddy('અરે! હું તો બિલાડી બની ગયો!', 'Are! Hu to bilaadi bani gayo!', "Hey! I turned into a cat!"),
  gu_words_hat: wordDaddy('મારી ટોપી કેવી લાગે છે?', 'Maari topi kevi laage chhe?', 'How does my hat look?'),
  gu_words_bat: wordDaddy('જો, હું તો ઊંધો લટકું છું!', 'Jo, hu to undho latku chhu!', "Look, I'm hanging upside down!"),
  gu_words_rat: wordDaddy('અરે! હું તો ઉંદર બની ગયો!', 'Are! Hu to undar bani gayo!', "Hey! I turned into a rat!"),
  gu_words_mat: wordDaddy('અરે, મારા પર કોણ ઊંઘે છે?', 'Are, maara par kon unghe chhe?', "Hey, who's asleep on me?"),
  gu_words_more: wordDaddy('હવે મને શું બનાવીશ?', 'Have mane shu banaavish?', 'What will you turn me into now?'),
  gu_words_mama: line('mama', 'Her Words')('વાહ! તેં મારું નામ લખ્યું!', 'Vaah! Te maaru naam lakhyu!', 'Wow! You wrote my name!'),
  gu_words_ba: line('grandma', 'Her Words')('વાહ બેટા! મારું નામ લખ્યું!', 'Vaah beta! Maaru naam lakhyu!', 'Wow, sweetheart! You wrote my name!'),
  gu_words_dada: line('grandpa', 'Her Words')('અરે વાહ! મારું નામ લખ્યું!', 'Are vaah! Maaru naam lakhyu!', 'Oh wow! You wrote my name!'),
  gu_words_hers: wordDaddy('વાહ! તેં તારું નામ લખ્યું!', 'Vaah! Te taaru naam lakhyu!', 'Wow! You wrote your name!'),
  gu_night_gone: nightDada('અરે! બિસ્કીટ કોણ ખાઈ ગયું?', 'Are! Biskit kon khai gayu?', 'Hey! Who ate the cookie?'),
  gu_night_dark: nightDada('લાઈટ બંધ!', 'Light bandh!', 'Lights out!'),
  gu_night_who: nightDada('શ્શ્શ! કોણ છે?', 'Shhh! Kon chhe?', "Shhh! Who's there?"),
  gu_night_light: nightDada('લાઈટ ચાલુ!', 'Light chaalu!', 'Lights on!'),
  gu_night_foot: nightDada('આ પગ કોનો છે?', 'Aa pag kono chhe?', 'Whose foot is this?'),
  gu_night_no: nightDada('ના, આ નઈ!', 'Na, aa nai!', 'No, not this one!'),
  gu_night_tickle: nightDada('ગલીપચી, ગલીપચી!', 'Galipachi, galipachi!', 'Tickle, tickle!'),
  gu_night_more: nightDada('હજી કોઈક છે!', 'Haji koik chhe!', 'There is somebody else!'),
  gu_night_next: nightDada('હવે કોનો વારો?', 'Have kono vaaro?', 'Whose turn now?'),
  gu_night_under: nightDada('કઈ ચાદર નીચે છે?', 'Kai chaadar niche chhe?', 'Which blanket is he under?'),
  gu_night_found: nightDada('મળી ગયો!', 'Mali gayo!', 'Found him!'),
  gu_night_spider: nightDada('અરે, કરોળિયો!', 'Are, karoliyo!', 'Oh, a spider!'),
  gu_night_horn: nightDada('અરે, શિંગડાવાળી બિલાડી!', 'Are, shingda vaali bilaadi!', 'Oh, a cat with a horn!'),
  gu_night_bear: nightDada('આ તો રીંછ છે!', 'Aa to reenchh chhe!', "Why, that's a bear!"),
  gu_night_mouse: nightDada('અરે, ઉંદર!', 'Are, undar!', 'Oh, a mouse!'),
  gu_night_crumbs: nightDada('આ ભૂકો કોણે કર્યો?', 'Aa bhuko kone karyo?', 'Who made all these crumbs?'),
  gu_plan_milk: nightDada('જો, દૂધની મૂછ!', 'Jo, doodh ni moochh!', 'Look, a milk mustache!'),
  gu_plan_wool: nightDada('ઊનમાં ફસાઈ ગયો!', 'Oon ma phasai gayo!', 'He got stuck in the wool!'),
  gu_plan_slipper: nightDada('ચંપલમાં ઊંઘી ગયો!', 'Champal ma unghi gayo!', 'He fell asleep in the slipper!'),
  gu_plan_mouse: nightDada('ઉંદર જોડે ચા પીવે છે!', 'Undar jode cha pive chhe!', "He's having tea with a mouse!"),
  gu_plan_fish: nightDada('માછલીને વહાલ કરે છે!', 'Maachhli ne vahaal kare chhe!', "He's cuddling a fish!"),
  gu_plan_bowl: nightDada('વાટકીની ટોપી!', 'Vaatki ni topi!', 'A bowl for a hat!'),
  gu_door_open: doorDaddy('બારણું ખોલ!', 'Baarnu khol!', 'Open the door!'),
  gu_door_knock: doorDaddy('બારણું ખખડાવ!', 'Baarnu khakhdaav!', 'Knock on the door!'),
  gu_door_give: doorDaddy('મને આપ ને!', 'Mane aap ne!', 'Give it to me, please!'),
  gu_door_high: doorDaddy('અરે, બહુ ઊંચું છે!', 'Are, bahu unchu chhe!', 'Oops, too high!'),
  gu_door_path: doorDaddy('મને રસ્તો દોરી આપ!', 'Mane rasto dori aap!', 'Draw me a path!'),
  gu_rain_ba: line('grandma', 'Rain at Ba’s')('અરે, હું પલળી ગઈ! છત્રી દોર!', 'Are, hu palli gai! Chhatri dor!', "Oh, I'm all wet! Draw an umbrella!"),
  gu_rain_dada: line('grandpa', 'Rain at Ba’s')('અરે, હું પલળી ગયો! છત્રી દોર!', 'Are, hu palli gayo! Chhatri dor!', "Oh, I'm all wet! Draw an umbrella!"),
  gu_rain_all: line('grandma', 'Rain at Ba’s')('હવે તો બધા પલળી ગયા!', 'Have to badha palli gaya!', 'Now everybody got wet!'),
  gu_rain_sleep: line('grandma', 'Rain at Ba’s')('શ્શ્શ! એને ઊંઘવા દે!', 'Shhh! Ene unghva de!', 'Shhh! Let him sleep!'),
};

export const FAMILY_TALK = Object.freeze({ ...SHOP_TALK, ...ICE_TALK, ...ROOF_TALK, ...HOUSE_TALK, ...PLACE_TALK });
