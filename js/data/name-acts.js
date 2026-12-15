// In name writing the family play the joke. A little cause, a big response,
// then a still she can read without words. Carry riders with their rides.
// Save by ID, never by list position. Gifts have a separate shuffle.
//
// Layer, back to front: painting, centre x/y and longest side (% of stage),
// motion, resting tilt, mirror. A beat is [ms, dx, dy, degrees, scale] from
// that pose, also in stage units. A final [ms] means back to the painting.
// A group track moves the whole assembly, keeping contact points together.
const act = (id, title, cues, layers, group) => ({ id, title, sound:cues[0][1], cues, layers, group });
const pop = (t, y = 6) => [[t,0,y,0,0],[t+210,0,-2,4,1.09],[t+340]];
const land = t => [[t],[t+110,0,2,3,.97],[t+255]];
const hop = (t, h = 9) => [[t],[t+180,0,-h,4],[t+355,0,1,-2],[t+455]];
const turn = t => [[t],[t+175,0,0,-11],[t+390,0,0,9],[t+560]];
// Arc across the two hands, then pass low under Veer's chin. All three
// buses travel the same loop a third of a turn apart.
function juggle(start) {
  const path = [[21,36,-26],[29,14,-10],[50,14,12],[71,14,21],[79,36,25],[50,64,0]];
  const [x,y,tilt] = path[start];
  return [...path,path[0]].map((_,i) => {
    const [px,py,angle] = path[(start+i)%path.length];
    return [i*270,px-x,py-y,angle-tilt];
  });
}
const duck = 'meadow-gifts/duck', wheel = 'meadow-gifts/pinwheel', sock = 'meadow-gifts/sock';
const bus = 'stickers/meadow_bus', ball = 'stories/ball', bow = 'meadow-gifts/bow';
const chellar = 'hide/picnic-cat', bear = 'hide/picnic-bear', mouse = 'meadow-gifts/mouse';
const baby = 'people/dada/baby', fish = 'stickers/draw_fish', sleeping = 'hide/resting-cat';
const flower = 'stickers/draw_flower', pig = 'stickers/meadow_pig', ghost = 'stickers/draw_friendlyghost-v2';
const drum = 'meadow-gifts/drum', heart = 'stickers/draw_heart', rabbit = 'stories/rabbit';

// The first staged tags remain playable from history only.
const past = {
  mama: [
    act('mouse-car', 'Mama rides a wind-up mouse', [[0,'stretch'],[310,'beep'],[885,'squeak']], [
      ['people/mama/drive',44,41,63,[[830],[955,3,-1,11],[1200]]], [mouse,48,65,87],
    ], [[0,-10],[305,-16,1,-6,.92],[675,2,-5,5],[865,9],[1020,-2,0,-4],[1240]]),
    act('ball-pancake', 'Mama flips a beach ball for breakfast', [[0,'spring'],[665,'shop_plop'],[960,'pop']], [
      ['people/mama/pancake',56,46,105,[[0,0,4,-5],[205,1,-2,6],[580],[680,0,2,-4],[990]]],
      [ball,28,39,29,[[0,0,4],[222,5,-23,135],[360,7,-26,200],[500,6,-22,265],[650,0,1,360],[815,-1,-8,338],[990,0,0,360]]],
    ]),
    act('pet-bus', 'Mama walks the school bus', [[0,'patter'],[350,'woof'],[825,'beep']], [
      ['people/mama/leash',44,48,86,[[340],[580,4,0,2],[880,-1,0,-3],[1150]]],
      [bus,78,82,41,[[300],[540,2,-7,12],[800,0,1,-4],[990]]],
    ], [[0,-8],[135,-5,-2],[250,-3],[500,1],[900]]),
    act('snail-nap', 'Chellar naps on Mama the snail', [[0,'patter'],[400,'purr'],[935,'snore']], [
      ['people/mama/snail',50,58,96], [sleeping,42,62,56,[[0,-8,-5,-8],[350,-4],[680,0,-2],[930],[1320,0,-1,1,1.06],[1710]]],
    ], [[0,-6],[250,-3,-4,3],[425,-2],[800,2,-3,3],[1030]]),
    act('kitten-roar', 'Mama roars. A tiny kitten scares her back!', [[0,'roar'],[715,'meow'],[952,'spring']], [
      ['people/mama/lion',36,54,92,[[0,1,2,-8,.93],[265,12,-3,10,1.17],[665,10,0,8,1.09],[875,10,0,7],[1100,-6,-13,-12],[1350,1,1,2],[1570]]],
      [chellar,79,76,37,[[0,0,4,0,.72],[610,0,4,0,.72],[850,-5,-10,-6,1.28],[1070,0,1],[1270]]],
    ]),
  ],
  daddy: [
    act('duck-mittens', 'Daddy’s duck mittens kiss', [[0,'squeak'],[300,'squeak'],[700,'mwah']], [
      ['people/daddy/boothands',50,53,88,land(850)],
      [duck,26,26,32,[[0,0,-4,-18],[280],[540],[860,10,-2,14],[1050],[1280]],-13],
      [duck,74,26,32,[[260],[365,0,-4,18],[540],[860,-10,-2,-14],[1110]],13,true],
      [heart,50,12,19,pop(860)],
    ]),
    act('cat-horse', 'Chellar rides Daddy like a horse', [[0,'patter'],[410,'patter'],[790,'meow']], [
      ['people/daddy/cow',50,63,93], [chellar,40,36,49,hop(645,16)],
    ], [[0,-8],[120,-5,-5,4],[250,-3],[540,0,-6,5],[665,3],[910,1,-2,-4],[1060]]),
    act('tub', 'Daddy rows a bath bucket', [[0,'paddle'],[535,'paddle'],[945,'squeak']], [
      ['people/daddy/row',50,39,98,[[0,0,2,-6],[260,1,-2,5],[545,0,2,-5],[815,1,-1,4],[1070]]],
      ['hide/picnic-pail',50,69,51,[[0,0,1,-9],[290,1,-2,7],[570,0,1,-8],[820,1,-1,6],[1080]]],
      [duck,82,83,23,hop(825,13),0,true],
    ]),
    act('calf', 'Daddy moos. A tiny cow climbs aboard', [[0,'moo'],[670,'spring'],[1190,'moo']], [
      ['people/daddy/cow',50,64,94,land(1090)],
      ['stickers/meadow_cow',40,41,46,[[0,-28,42,0,.68],[640,-28,42,0,.68],[875,-14,-9,7],[1090,0,1,-6],[1270]]],
    ]),
    act('roll-away', 'Daddy tries to catch a ball. It catches him!', [[0,'shop_roll'],[485,'spring'],[1090,'boing']], [
      [ball,50,71,57,[[0,-39,6,-135,.72],[440,-7,2,-38],[640,5,0,13],[895,-4,0,-9],[1200]]],
      ['people/daddy/catching',51,26,53,[[0,19,46,12,1.4],[415,10,42,-8,1.25],[690,7,-3,23],[885,-5,-2,-21],[1125,3,0,9],[1420]]],
    ]),
  ],
  dada: [
    act('bus-slippers', 'Dada skates away on school buses', [[0,'beep'],[425,'whoosh'],[1080,'beep']], [
      ['people/dada/slippers',45,46,83], [bus,67,48,36,turn(720),-23], [bus,32,85,37,undefined,0,true],
    ], [[0,7,0,9],[370,-10,1,-11],[875,12,-4,13],[1090,6,-1,7],[1430]]),
    act('butterfly', 'Dada turns into a butterfly', [[0,'twinkle'],[410,'slide_up'],[1130,'deflate']], [
      ['characters/butterfly_open',41,40,72,[[0,0,0,0,0],[340,0,0,0,1.08],[525,0,0,0,.6],[730],[900,0,0,0,.7],[1100]]],
      ['people/dada/fairy',49,54,84], [flower,74,21,25,turn(450),17],
    ], [[0,0,7],[360,0,7],[775,5,-9,7],[1100,0,-8,-7],[1420,-5,-1,4],[1690]]),
    act('little-cat', 'A giant mouse chases kitty Dada', [[0,'squeak'],[470,'meow'],[815,'patter']], [
      [mouse,26,53,55,[[0,-10,12,0,.4],[405,1,0,6,1.05],[680,1],[930,5,-2,5],[1200]]],
      ['people/dada/cat',73,58,55,[[0,-9],[320,-9],[615,4,-17,-9],[815,0,2],[955,5,-5,6],[1200]]],
    ]),
    act('flower-lift', 'Dada waters his head. Up grows a flower!', [[0,'drip'],[445,'stretch'],[805,'slide_up'],[1240,'spring']], [
      [flower,50,73,56,[[0,0,21,0,.22],[600,0,21,0,.22],[785,0,16,0,.38],[1040,0,-5,0,1.18],[1270],[1450,0,-2,0,1.06],[1650]]],
      ['people/dada/water',50,29,50,[[0,0,43],[600,0,43],[785,0,32],[1060,0,-7,-9],[1270,0,1,5],[1460,0,-3,-4],[1650]]],
    ]),
    act('tug', 'One little puppy pulls Dada right off his feet', [[0,'woof'],[330,'stretch'],[740,'whoosh'],[1190,'patter']], [
      ['people/dada/pulling',64,51,86], ['stickers/meadow_dog',26,51,44,turn(0),0,true],
    ], [[0,9],[390,9,1,3],[700,14,2,11,.95],[1010,-10,-8,-19],[1220,-3,2,5],[1500]]),
  ],
  hiralba: [
    act('fish-kiss', 'A fish kisses Hiral Ba', [[0,'bubble'],[460,'mwah'],[940,'bubble']], [
      ['people/hiralba/fishface',41,51,91,[[610],[775,-4,0,-6],[1110]]],
      [fish,64,36,46,[[0,22,20,-24,.7],[340,13,-4,4],[650,-3,0,-2],[890,6,-3,6],[1180]],7],
      [heart,63,15,19,pop(650)],
    ]),
    act('cat-crown', 'One cat lands on Hiral Ba. Then another!', [[0,'meow'],[445,'shop_plop'],[880,'squeak'],[1240,'shop_plop']], [
      ['people/hiralba/look-up',50,63,73,[...land(440),...land(1220)]],
      [chellar,49,33,30,[[0,-28,45,0,.78],[235,-15,-9,10],[450,0,2,-5],[675],...land(1220)]],
      ['stories/black-cat',50,16,21,[[0,32,67],[775,32,67],[1050,10,-7,-7],[1240,0,1,5],[1430]]],
    ]),
    act('ghost-dance', 'A ghost copies Hiral Ba’s ballet', [[0,'whoosh'],[530,'squeak'],[750,'whoosh']], [
      ['people/hiralba/tutu',32,50,90,[[0],[210,0,-6,-15],[400,1,-3,12],[600]]],
      [ghost,75,61,41,[[510],[770,0,-11,-15],[990,1,-6,12],[1220]]],
    ]),
    act('piggy-pilot', 'Hiral Ba flies away on a pig', [[0,'oink'],[460,'rocket'],[1300,'oink']], [
      [pig,52,68,74,undefined,0,true], ['people/hiralba/cape',50,31,62,turn(810)],
    ], [[0,-6,11],[355,-8,13,-8,.92],[780,4,-7,-12],[1115,7,-3,7],[1370,0,2,3],[1610]]),
    act('warm-up', 'Hiral Ba warms a basket. Out pops a puppy!', [[0,'stretch'],[510,'shop_rattle'],[795,'spring'],[1310,'woof']], [
      ['people/hiralba/warm',32,59,65,[[450],[770,-5,0,-9],[1050]]],
      ['stickers/meadow_dog',72,52,49,[[610,0,23,0,0],[780,0,17,0,.27],[1040,0,-19,-13,1.15],[1310],[1460,0,-3,4],[1600]]],
      ['stories/basket',72,77,46,[[0,0,0,0,.87],[240,0,0,9],[470,0,0,-10],[650,0,0,7],[900]]],
    ]),
  ],
  ba: [
    act('strong', 'Ba lifts two baby Dadas', [[0,'stretch'],[360,'spring'],[875,'boing']], [
      ['people/ba/lift',50,56,84], [baby,24,17,35,hop(660,10)], [baby,76,17,35,hop(880,9),0,true],
    ], [[0,0,8,0,.81],[330,0,13,0,.72],[670,0,-2,-4,1.05],[835,0,0,5],[1120,0,0,-5],[1340]]),
    act('duckling', 'Ba rocks one duck. Here come all the babies!', [[0,'shh'],[650,'squeak'],[920,'squeak'],[1190,'squeak']], [
      ['people/ba/cradle',50,51,90,turn(0)], [duck,60,36,24,turn(0),13,true],
      [duck,74,80,29,pop(605),0,true], [duck,28,83,25,pop(875)], [duck,17,63,20,pop(1140)],
    ]),
    act('flying', 'Bear rides a flying Ba', [[0,'stretch'],[410,'rocket'],[1050,'squeak']], [
      ['people/ba/rocket',50,54,94], [bear,45,51,42,hop(900,12)],
    ], [[0,-9,15],[365,-12,17,5,.88],[810,5,-15,-15],[1030,8,-5,11],[1350,0,2],[1630]]),
    act('cat-puppet', 'Chellar springs onto Ba’s fingertips', [[0,'patter'],[400,'meow'],[770,'spring'],[1230,'purr']], [
      ['people/ba/puppet',35,51,92,[[640],[855,-2,-4,-10],[1260]]],
      [chellar,55,15,27,[[0,18,64],[350,18,59,9],[580,18,68,0,.82],[780,18,67,0,.8],[990,5,-6,-10],[1220,0,2,3],[1460]]],
    ]),
    act('drum-trampoline', 'Ba jumps on a trampoline drum', [[0,'mandir_dhol'],[320,'spring'],[1020,'mandir_dhol']], [
      ['people/ba/dhol',50,36,67,[[0],[300,0,7,6,.89],[610,0,-15,-12],[745,0,-17,-7],[1040,0,5,5],[1250,0,-4,-4],[1440]]],
      [drum,50,79,53,[[0],[300,0,5,0,.8],[465],[910],[1040,0,4,0,.84],[1230]]],
    ]),
  ],
  veer: [
    act('sock-antlers', 'Veer sprouts two wiggling sock antlers', [[0,'stretch'],[310,'spring'],[630,'spring']], [
      ['people/veer/antlers',50,58,79], [sock,35,18,33,[...pop(250),...turn(660)],155,true],
      [sock,65,18,33,[...pop(565),...turn(940)],-155],
    ]),
    act('bee', 'Veer rides a giant bee', [[0,'buzz'],[555,'slide_up'],[1170,'buzz']], [
      ['stories/bee',50,66,86], ['people/veer/jumprope',48,31,64,turn(760)],
    ], [[0,-6,5],[140,-6,2,-5],[270,-6,5],[475,-7,6,-6],[820,7,-10,12],[1130,3,3,-8],[1430]]),
    act('juggle', 'Veer juggles three buses', [[0,'beep'],[540,'whoosh'],[1080,'beep']], [
      ['people/veer/juggle',50,49,99,turn(300)],
      [bus,21,36,30,juggle(0),-26], [bus,50,14,30,juggle(2),12], [bus,79,36,30,juggle(4),25],
    ]),
    act('little-fire', 'Chellar dodges Veer’s shower', [[0,'splash'],[415,'meow'],[795,'pop']], [
      ['people/veer/fire',34,52,77,turn(0)],
      ['props/rain_umbrella',75,58,45,pop(740)], [chellar,75,78,36,hop(380,13)],
    ]),
    act('bunny-drum', 'Veer taps a drum. A rabbit shoots out!', [[0,'knock'],[355,'knock'],[710,'mandir_dhol'],[860,'spring']], [
      ['people/veer/xylo',36,53,87,[[0,3,3,18],[170,-1,0,-12],[355,3,3,18],[540,-1,0,-12],[710,3,3,20],[1000]]],
      [rabbit,71,45,48,[[780,0,28,0,0],[870,0,21,0,.4],[1120,0,-24,9],[1430,0,2,-4],[1600]]],
      [drum,71,71,45,[...land(0),...land(355),...land(710)]],
    ]),
  ],
  ishan: [
    act('sock-seat', 'Ishan pops out of a sock', [[0,'stretch'],[495,'spring'],[1020,'squeak']], [
      ['people/ishan/reach',53,31,51,[[0,0,37,0,0],[445,0,32,0,0],[725,0,-9,8],[1010,0,2,-4],[1250]]],
      [sock,46,69,58,[[0],[145,0,0,8],[295,0,0,-9],[455,0,4,8,.87],[630],[1010,0,1,5],[1260]]],
    ]),
    act('cat-hair', 'Chellar naps on Ishan. Up he pops!', [[0,'snore'],[785,'spring'],[1100,'meow']], [
      ['people/ishan/looking',50,62,70,[[0,0,12,0,.72],[750,0,12,0,.72],[920,0,-2,4,1.07],[1160]]],
      [sleeping,54,26,60,[[0,0,20],[350,0,18,0,1.05],[745,0,20],[1040,0,-9,13],[1310,0,2,-4],[1510]],6],
    ]),
    act('feet', 'Ishan waddles on giant duck feet', [[0,'squeak'],[445,'squeak'],[885,'patter']], [
      ['characters/family_ishan_idle',50,44,81], [duck,29,76,43,hop(0,8),-8,true], [duck,71,76,43,hop(440,8),8],
    ], [[0],[155,7,-1,9],[385],[615,-7,-1,-9],[885],[1010,3,0,4],[1190]]),
    act('backwards', 'Dada rides on baby Ishan', [[0,'patter'],[440,'spring'],[880,'boing']], [
      ['people/ishan/reach',50,63,78], [baby,50,35,44,hop(420,16)],
    ], [[0,-4],[125,-1,-3,7],[255,0,1,-6],[415,1,-5,4],[585],[870,0,2,-5],[1130]]),
    act('balloon-race', 'Three balloons lift Ishan. One lets go!', [[0,'pop'],[260,'pop'],[525,'pop'],[760,'slide_up'],[1250,'deflate']], [
      ['stickers/draw_balloon',29,38,61,pop(0),-16], ['stickers/draw_balloon',70,39,61,pop(240),16],
      ['stickers/draw_balloon',50,37,58,[...pop(485),[1200],[1480,14,-18,24,.84],[1810,-25,-58,-21,0]]],
      ['people/ishan/reach',50,63,66],
    ], [[0,0,6],[745,0,6],[1110,0,-9,-4],[1300,0,-8,6],[1650,3,1,8],[1880]]),
  ],
  rayna: [
    act('hair', 'Rayna takes off on spinning pigtails', [[0,'whoosh'],[515,'slide_up'],[1140,'deflate']], [
      ['people/rayna/giggle',50,56,83],
      [wheel,24,23,36,[[0],[440,0,0,150],[1060,0,0,845],[1620,0,0,1080]],-18],
      [wheel,76,23,36,[[0],[440,0,0,-150],[1060,0,0,-845],[1620,0,0,-1080]],18,true],
    ], [[0],[425,0,3,0,.96],[835,4,-10,7],[1120,-4,-10,-7],[1520,0,2,3],[1730]]),
    act('tiny', 'Giant Bear cuddles tiny Rayna', [[0,'stretch'],[465,'slide_up'],[1050,'mwah']], [
      ['hide/plush_bear_idle',50,50,96,[[0,-16,21,0,.4],[340,-16,21,0,.4],[845,0,0,-7,1.06],[1210],[1440,0,0,4],[1660]]],
      ['people/rayna/hug',50,66,46,[[0,13,-14,0,1.87],[380,13,-14,0,1.87],[870,6,5,9,.87],[1210],[1440,0,0,4],[1660]]],
    ]),
    act('hop', 'Rayna hops in an upside-down hat', [[0,'stretch'],[305,'spring'],[910,'boing']], [
      ['people/rayna/giggle',50,42,76,hop(770,7)], ['stories/hat',50,77,85,undefined,180],
    ], [[0,-7],[280,-7,4,-7,.9],[555,0,-17,7],[850,3,2,-4],[1060,5,-5,4],[1280]]),
    act('look-behind', 'Captain Rayna looks for Chellar. Behind you!', [[0,'patter'],[740,'squeak'],[1080,'meow']], [
      ['people/rayna/captain',55,50,90,[[0,-10],[405,1,0,7],[790,3,0,4],[1030,1],[1280,6,-6,8],[1530]]],
      [chellar,23,67,43,[[0,25,0,0,0],[620,23,0,0,0],[885,0,0,-10],[1120],[1290,0,-9,-8],[1490]]],
    ]),
    act('pig-race', 'Rayna races a piglet on a big pink pig', [[0,'oink'],[545,'patter'],[1030,'oink']], [
      [pig,44,66,73,undefined,0,true], ['people/rayna/giggle',41,32,60,hop(565,5)],
      [pig,82,83,30,[[0,-21],[295,-12,-4,8],[575,-8],[815,-1,-7,8],[1050,7],[1390]],0,true],
    ], [[0,-9],[215,-6,-5,6],[410,-1],[680,2,-6,6],[920,4],[1280]]),
  ],
};

// Replay the exact old joke from her shelf. No new tags or gallery cards
// for these six, or for the earlier plain gift gestures.
const legacy = (id, title, sound, ...layers) => ({ id, title, sound, layers });
const retired = {
  daddy: [
    legacy('two-heads', 'A kitten pops out of Daddy’s shirt', 'meow',
      ['people/daddy/twohead', 46, 52, 91], ['stickers/draw_cat', 58, 32, 29, 'peek', 8]),
  ],
  dada: [
    legacy('bow-moustache', 'Dada grows a polka-dot moustache', 'pop',
      ['people/dada/mustache', 50, 50, 94], [bow, 50, 29, 32, 'wiggle']),
  ],
  hiralba: [
    legacy('toot', 'Hiral Ba brushes with a trumpet', 'beep',
      ['people/hiralba/brush', 49, 51, 91], ['meadow-gifts/trumpet', 41, 35, 35, 'scrub', -8, true]),
    legacy('bow-skirt', 'Hiral Ba dances in a bow tie', 'twinkle',
      ['people/hiralba/tutu', 50, 51, 93], [bow, 50, 58, 66, 'rock']),
  ],
  ba: [
    legacy('washing', 'Ba hangs drums out to dry', 'knock',
      ['people/ba/laundry', 45, 52, 85], ['meadow-gifts/drum', 62, 33, 23, 'swing', 7], ['meadow-gifts/drum', 82, 33, 23, 'swing', -7]),
  ],
  rayna: [
    legacy('bear-glasses', 'Rayna wears teddy bear glasses', 'pop',
      ['people/rayna/glasses', 50, 51, 92], [bear, 44, 33, 17, 'peek', -12], [bear, 60, 30, 17, 'peek', 9, true]),
  ],
};
export const NAME_ACTS = Object.fromEntries(Object.keys(past).map(id => [id, []]));
NAME_ACTS.rayna.push({ id:'presto', title:'Rayna’s magic hat', play:'presto' });
NAME_ACTS.daddy.push({ id:'peel', title:'Daddy needs a hand', play:'stuck' });
NAME_ACTS.mama.push({ id:'joystick', title:'Who’s driving Mama?', play:'mouse' });
NAME_ACTS.ba.push({ id:'featherweight', title:'Who can lift Ba?', play:'lift' });

NAME_ACTS.dada.push({"id": "dada-plays-his-own-belly","title": "Dada plays his own belly","play": "pleats"});
NAME_ACTS.ishan.push({"id": "ishan-wins-the-slowest-race","title": "The world’s fastest snail","play": "crawlprix"});
NAME_ACTS.veer.push({"id": "veer-in-a-pouch-in-a-pouch","title": "Who’s in Veer’s pocket?","play": "pocketroo"});
NAME_ACTS.hiralba.push({"id": "hiralbas-dress-flies-away","title": "Hiralba’s flowers won’t sit still","play": "blueflutter"});

// New tags without a special performance keep the normal present and play.
const gift = { id:'gift-only', giftOnly:true };
export function savedNameAct(personId, id) {
  if (id === gift.id) return gift;
  return NAME_ACTS[personId].find(act => act.id === id) || past[personId].find(act => act.id === id) || retired[personId]?.find(act => act.id === id);
}

// Keep the first encounter predictable. Later releases can add a new act to
// any row. The next new tag gets the first unseen one, then the oldest seen.
export function nextNameAct(personId, last) {
  const acts = NAME_ACTS[personId];
  if (!acts.length) return gift;
  const recent = new Set();
  for (const tag of last ? [last, ...(last.pastTags || [])] : []) {
    const act = acts.find(candidate => candidate.id === tag.nameAct);
    if (act) recent.add(act);
    if (recent.size === acts.length) return act;
  }
  return acts.find(act => !recent.has(act));
}
