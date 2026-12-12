// Old ids remain valid for marks, backups and seen history. They don't earn new plays.
export const PAST_ENDINGS = Object.freeze({
  "bearfriend": ["bear-roars-daddy-shrinks","bear-on-daddys-head","dada-wears-bear-slippers","bear-plays-peekaboo-with-rayna"],
  "chellarfriend": ["dada-is-a-cat","chellar-teaches-mama-to-roar","chellar-takes-mama-for-a-walk","chellar-chases-a-tiny-daddy"],
  "mamaportrait": ["mama-blows-daddy-a-giant-kiss","mama-turns-dada-into-a-baby","daddy-smooches-mamas-picture"],
  "candycane": ["dada-fishes-up-chellar","ishan-bounces-on-a-candy-cane","dada-walks-on-candy-cane-stilts","candy-cane-hooks-dadas-sock"],
  "ornament": ["chellar-pounces-and-the-ornament-escapes","ba-bounces-an-ornament-and-up-goes-ba","ishan-floats-off-with-an-ornament"],
  "star": ["mama-flips-star-pancake","dada-is-a-fairy","a-star-wakes-sleepy-dada"],
  "present": ["mama-walks-present-on-leash","ishan-pops-out-of-present","dada-walking-present","ba-plays-present-dhol"],
  "bell": ["dada-is-a-baby","daddy-is-a-cow","the-bell-makes-ba-dance"],
  "stocking": ["dada-wears-stockings-on-ears","mama-hops-in-stocking","chellar-pops-out-of-stocking","bas-stocking-puppet-talks"],
  "evergreen": ["chellar-climbs-the-christmas-tree","the-tree-hides-behind-daddy","a-christmas-tree-grows-legs"],
  "snowman": ["dada-copies-snowman","the-snowman-melts-and-springs-back","the-snowman-wants-a-bite"],
  "gingerbread": ["mama-feeds-the-cookie","dada-gives-cookie-shoulder-ride","gingerbread-rides-chellar"],
  "reindeer": ["veer-copies-reindeer","reindeer-takes-veer-flying","ba-hangs-socks-on-reindeer"],
  "sun": ["mama-is-a-lion","rayna-wears-sun-glasses","the-sun-wakes-chellar"],
  "rainbow": ["veer-jumps-the-rainbow","ishan-slides-down-the-rainbow","the-rainbow-springs-ba-into-the-air"],
  "flower": ["flower-grows-on-dadas-head","mama-sniffs-flower-and-sneezes","a-bunny-blooms-in-the-flower"],
  "house": ["a-giant-cat-in-a-tiny-house","mama-is-a-snail","house-walks-on-dadas-legs"],
  "balloon": ["ishan-floats-away-with-balloon","dada-blows-balloon-away","the-balloon-walks-veer"],
  "caterpillar": ["caterpillar-tickles-daddy","dada-learns-the-wiggle","the-caterpillar-hatches-a-butterfly"],
  "cat": ["the-cat-says-woof","mama-sneezes-out-two-cats","a-kitten-calls-its-giant-mama"],
  "butterfly": ["daddy-has-butterfly-wings","butterfly-makes-dada-sneeze","ba-learns-to-flap"],
  "fish": ["fish-jumps-over-daddys-oars","hiralba-copies-fish","a-fish-kisses-daddy"],
  "unicorn": ["dada-rides-unicorn-hobby-horse","mama-is-a-unicorn","a-unicorn-rides-chellar"],
  "heart": ["mama-kisses-daddy-heart-pops","the-heart-makes-dada-bounce","a-kitten-pops-out-of-a-heart"],
  "icecream": ["the-ice-cream-licks-daddy-back","daddy-ice-cream-horn","ice-cream-runs-away-from-mama"],
  "tree": ["dada-teaches-the-sticks-to-dance","daddy-eats-tree-broccoli","the-tree-goes-for-a-walk"],
  "veer": ["little-veer-rides-chellar","veer-teaches-dada-to-jump"],
  "papercraftkite": ["hiralba-kite-superhero-cape","dada-flies-with-his-kite"],
  "rocketship": ["ba-rocket-backpack","rocket-walks-on-dadas-legs","a-rocket-full-of-cat"],
  "paperboat": ["captain-raynas-banana-spyglass","daddy-rows-a-tiny-boat","dada-paper-boat-shoes","chellar-stows-away-in-the-boat"],
  "rainboots": ["daddy-wears-boots-on-hands","chellar-pops-out-of-a-boot"],
  "partycake": ["veer-puts-out-the-cake","a-rabbit-jumps-out-of-the-cake","the-cake-escapes-on-chellar"],
  "rainshade": ["the-umbrella-lifts-ishan","hiralba-umbrella-tutu"],
  "pumpkin": ["ba-lifts-pumpkin-weights","dadas-pumpkin-tummy","chellar-pops-out-of-a-pumpkin"],
  "friendlyghost": ["mama-scares-the-ghost","ba-hangs-ghost-to-dry","a-ghost-with-dadas-feet"],
  "spider": ["dada-gives-spider-socks","spider-tickles-mama"],
  "skeleton": ["veer-plays-skeleton-xylophone","skeleton-rides-chellar"],
  "witchhat": ["chellar-pops-out-of-a-witch-hat","a-hat-turns-dada-into-a-cat"],
  "word:HAT": ["chellar-has-a-hat-under-the-hat","dadas-hat-on-his-foot"],
  "word:CAT": ["the-cat-says-woof","dada-is-a-cat"],
  "word:SUN": ["mama-is-a-lion"],
  "word:BEAR": ["giant-bear-gives-tiny-dada-a-ride"],
  "word:BUG": ["bug-hiccups-the-u-back-up","caterpillar-tickles-daddy"],
  "word:BEE": ["one-bee-cant-lift-ishan-but-three-can"],
  "word:DOG": ["dog-fetches-her-o","the-dog-says-meow"],
  "word:PIG": ["the-pig-kisses-daddy-back"],
  "word:COW": ["daddy-moos-with-the-cow"],
  "word:BUS": ["the-bus-backs-up-for-s","the-bus-walks-on-dadas-legs"],
  "word:UNICORNKITTY": ["mama-is-a-unicorn"],
  "word:CANDY": ["every-kiss-makes-more-candy"],
  "word:BOO": ["mama-scares-the-ghost"],
  "word:GHOST": ["ba-hangs-ghost-to-dry"],
  "word:PUMPKIN": ["ba-lifts-pumpkin-weights"],
  "word:KITE": ["hiralba-kite-superhero-cape"],
  "word:WIND": ["the-wind-blows-dada-backwards"],
  "word:SKY": ["dada-sneezes-out-baby-clouds"],
  "word:STAR": ["mama-flips-star-pancake"],
  "word:BELL": ["dada-is-a-baby"],
  "word:SNOW": ["dada-copies-snowman"],
});

// Start with her own drawing or writing. Give her time to guess what
// happens next, then let the family be wrong with her. The turn and
// the last pose must read on mute. One telling per idea across all tabs.
// Keep the id when the same ending is repainted.
const show = (id, play, who, title) => [{ id, play, who, title, joke:play, pose:play }];
export const DRAWING_GAGS = Object.freeze({
  bearfriend: show('bear-roars-daddy-shrinks','bear','daddy','Who has the biggest roar?'),
  paperboat: show('captain-raynas-banana-spyglass','captain','rayna','Captain Rayna’s banana spyglass'),
  star: show('mama-flips-star-pancake','pan','mama','Mama flips a star pancake'),
  present: show('mama-walks-present-on-leash','sled','mama','Mama takes a present for a walk'),
  stocking: show('dada-wears-stockings-on-ears','dadap','dada','Dada wears stockings on his ears'),
  icecream: show('the-ice-cream-licks-daddy-back','lick','daddy','The ice cream licks Daddy back'),
  flower: show('flower-grows-on-dadas-head','garden','dada','Dada waters his hair'),
  heart: show('mama-kisses-daddy-heart-pops','kiss','mama','Just one kiss'),
  friendlyghost: show('mama-scares-the-ghost','ghost','mama','Mama scares the ghost'),
});
export const WORD_GAGS = Object.freeze({
  CAT: show('chellar-chases-the-c','cat','chellar','Chellar catches a mouse?'),
  PIG: show('piglet-dives-from-the-i','pig','piglet','The cleanest little pig'),
  DOG: show('dog-fetches-her-o','dog','puppy','The puppy fetches her O'),
});
export const gagsFor = id => DRAWING_GAGS[id] || [];
export const wordGagsFor = word => WORD_GAGS[String(word || '').toUpperCase()] || [];
// Exposure order in picture-scenes.js. Load only the paintings the cut uses.
const reels = {
  cat:["pursuit1","pursuit2","pursuit3","pursuit4","pursuit5","pursuit6","nanny1","nanny2","nanny3","nanny4","nanny5","nanny6"],
  pig:["dive1","dive2","dive3","dive4","dive5","dive6","window1","window2","window3","window4","window5","window6"],
  presto:["presto1","presto2","presto3","presto4","presto5","presto6","abracadabra1","abracadabra2","abracadabra3","abracadabra4","abracadabra5","abracadabra6","flourish1","flourish2","flourish3","flourish4","flourish5","flourish6"],
  stuck:["stuck1","stuck2","stuck3","stuck4","stuck5","stuck6","tentacles1","tentacles2","tentacles3","tentacles4","tentacles5","tentacles6","peel1","peel2","peel3","peel4","peel5","peel6"],
  lift:['lift1','lift2','lift3','lift4','lift5','lift6','power1','power2','power3','power4','power5','power6'],
  kiss:['kiss1','kiss2','kiss3','kiss4','kiss5','kiss6','retake1','retake2','retake3','props3'],
  ghost:['ghost1','ghost2','ghost3','ghost4','ghost5','ghost6','breathe4','breathe5'],
  lick:['lick1','lick2','lick3','lick4','lick5','lick6','brave4','brave5','brave6','yum1','yum2','yum3'],
  bear:['bear1','bear2','bear3','bear4','bear5','bear6','brave1','brave2','brave3','yum4','belch6','yum5'],
  sled:['sled1','sled2','sled3','shoes1','shoes2','shoes3','shoes4','shoes5','shoes6','retake5'],
  dog:['dog1','dog2','dog3','dog4','fluff1','fluff2','fluff3','fluff4','fluff5','fluff6','retake6','yum5','yum6'],
  mouse:['mouse1','mouse2','mouse3','mouse5','mouse6','rat1','rat2','rat3','rat4','rat5','rat6','retake4','props5','switcheroo1','switcheroo2','switcheroo3','switcheroo4','switcheroo5','switcheroo6'],
  captain:['captain1','captain2','captain3','mutiny2','mutiny3','mutiny4','mutiny5','mutiny6','props1','yum6'],
  dadap:['dadap1','dadap2','dadap3','land4','land5','land6','land1','land2','land3','breathe1','breathe2','breathe3'],
  pan:['pan1','pan2','pan3','batter1','batter2','batter3','batter4','batter5','batter6','breathe6','props4'],
  garden:['garden1','garden2','garden3','garden4','chick1','chick2','chick3','nest1','nest2','nest3','props2','props6','yum6','nest4','nest5','nest6'],
};
export const gagArt = ({play}) => (reels[play] || Array.from({length:6}, (_,i)=>play+(i+1)))
  .map(frame => 'gags/plays/'+frame);
export const GAG_IDS = Object.freeze(Object.values(DRAWING_GAGS).flat().map(gag => gag.id));
export const WORD_GAG_IDS = Object.freeze(Object.values(WORD_GAGS).flat().map(gag => gag.id));
