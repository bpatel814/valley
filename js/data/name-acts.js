// A name tag keeps its own joke AND its ordinary parcel. The paintings are in
// back-to-front order on a square stage: art, centre x/y, longest side (%),
// motion on reveal, resting tilt in degrees, mirror. Everything stays put
// after the one short reveal, including when motion is off.
const act = (id, title, sound, ...layers) => ({ id, title, sound, layers });
const duck = 'meadow-gifts/duck', wheel = 'meadow-gifts/pinwheel', sock = 'meadow-gifts/sock';
const bus = 'stickers/meadow_bus', ball = 'stories/ball', bow = 'meadow-gifts/bow';
const chellar = 'hide/picnic-cat', bear = 'hide/picnic-bear', mouse = 'meadow-gifts/mouse';
const baby = 'people/dada/baby', fish = 'stickers/draw_fish';

export const NAME_ACTS = {
  mama: [
    act('mouse-car', 'Mama drives a wind-up mouse', 'beep',
      ['people/mama/drive', 48, 37, 63], [mouse, 48, 65, 87, 'zip'], [ball, 57, 32, 21, 'spin']),
    act('ball-pancake', 'Mama flips a beach ball for breakfast', 'boing',
      ['people/mama/pancake', 56, 46, 105], [ball, 28, 39, 29, 'toss']),
    act('pet-bus', 'Mama walks the school bus', 'woof',
      ['people/mama/leash', 44, 48, 86], [bus, 78, 82, 41, 'hop']),
    act('snail-nap', 'Chellar naps on Mama the snail', 'snore',
      ['people/mama/snail', 50, 58, 96], ['hide/resting-cat', 42, 62, 56, 'drop']),
  ],
  daddy: [
    act('duck-mittens', 'Daddy wears ducks for mittens', 'boing',
      ['people/daddy/boothands', 50, 53, 88], [duck, 26, 26, 32, 'wiggle', -13, true], [duck, 74, 26, 32, 'wiggle', 13]),
    act('cat-horse', 'Chellar rides Daddy like a horse', 'meow',
      ['people/daddy/cow', 50, 63, 93], [chellar, 40, 36, 49, 'hop']),
    act('two-heads', 'A kitten pops out of Daddy’s shirt', 'meow',
      ['people/daddy/twohead', 46, 52, 91], ['stickers/draw_cat', 58, 32, 29, 'peek', 8]),
    act('tub', 'Daddy rows a bath bucket', 'splash',
      ['people/daddy/row', 50, 39, 98], ['hide/picnic-pail', 50, 69, 51, 'rock'], [duck, 82, 83, 23, 'hop']),
  ],
  dada: [
    act('bus-slippers', 'Dada wears buses for shoes', 'beep',
      ['people/dada/slippers', 45, 46, 83], [bus, 67, 48, 36, 'zip', -23], [bus, 32, 85, 37, 'zip', 0, true]),
    act('bow-moustache', 'Dada grows a polka-dot moustache', 'pop',
      ['people/dada/mustache', 50, 50, 94], [bow, 50, 29, 32, 'wiggle']),
    act('butterfly', 'Dada turns into a butterfly', 'twinkle',
      ['characters/butterfly_open', 41, 40, 72, 'flap'], ['people/dada/fairy', 49, 54, 84], ['stickers/draw_flower', 74, 21, 25, 'wiggle', 17]),
    act('little-cat', 'A giant mouse chases kitty Dada', 'meow',
      [mouse, 26, 53, 55, 'zip'], ['people/dada/cat', 73, 58, 55, 'hop']),
  ],
  hiralba: [
    act('fish-kiss', 'A fish kisses Hiral Ba', 'kiss',
      ['people/hiralba/fishface', 41, 51, 91], [fish, 64, 36, 46, 'kiss', 7]),
    act('toot', 'Hiral Ba brushes with a trumpet', 'beep',
      ['people/hiralba/brush', 49, 51, 91], ['meadow-gifts/trumpet', 41, 35, 35, 'scrub', -8, true]),
    act('bow-skirt', 'Hiral Ba dances in a bow tie', 'twinkle',
      ['people/hiralba/tutu', 50, 51, 93], [bow, 50, 58, 66, 'rock']),
    act('cat-crown', 'Hiral Ba finds a tower of cats', 'meow',
      ['people/hiralba/look-up', 50, 63, 73], [chellar, 49, 33, 30, 'drop'], ['stories/black-cat', 50, 16, 21, 'hop']),
  ],
  ba: [
    act('strong', 'Ba lifts two baby Dadas', 'boing',
      ['people/ba/lift', 50, 56, 84], [baby, 24, 17, 35, 'hop'], [baby, 76, 17, 35, 'hop', 0, true]),
    act('washing', 'Ba hangs drums out to dry', 'knock',
      ['people/ba/laundry', 45, 52, 85], ['meadow-gifts/drum', 62, 33, 23, 'swing', 7], ['meadow-gifts/drum', 82, 33, 23, 'swing', -7]),
    act('duckling', 'Ba rocks her baby duck', 'chime',
      ['people/ba/cradle', 50, 51, 90], [duck, 60, 36, 24, 'rock', 13, true]),
    act('flying', 'Bear rides a flying Ba', 'rocket',
      ['people/ba/rocket', 50, 54, 94], [bear, 45, 51, 42, 'hop']),
  ],
  veer: [
    act('sock-antlers', 'Veer grows stripy sock antlers', 'boing',
      ['people/veer/antlers', 50, 58, 79], [sock, 35, 18, 33, 'wiggle', 155, true], [sock, 65, 18, 33, 'wiggle', -155]),
    act('bee', 'Veer rides a giant bee', 'buzz',
      ['stories/bee', 50, 66, 86, 'zip'], ['people/veer/jumprope', 48, 31, 64]),
    act('juggle', 'Veer juggles three buses', 'beep',
      ['people/veer/juggle', 50, 49, 99], [bus, 21, 36, 32, 'toss', -26], [bus, 50, 14, 34, 'hop', 12], [bus, 79, 36, 32, 'toss', 25]),
    act('little-fire', 'Chellar dodges Veer’s shower', 'splash',
      ['people/veer/fire', 34, 52, 77], ['props/rain_umbrella', 75, 58, 45, 'drop'], [chellar, 75, 78, 36, 'wiggle']),
  ],
  ishan: [
    act('sock-seat', 'Ishan pops out of a sock', 'hatch',
      ['people/ishan/reach', 53, 31, 51, 'peek'], [sock, 46, 69, 58]),
    act('cat-hair', 'Chellar becomes Ishan’s hair', 'snore',
      ['people/ishan/looking', 50, 62, 70], ['hide/resting-cat', 54, 26, 60, 'drop', 6]),
    act('feet', 'Ishan gets giant duck feet', 'boing',
      ['characters/family_ishan_idle', 50, 44, 81], [duck, 29, 76, 43, 'hop', -8, true], [duck, 71, 76, 43, 'hop', 8]),
    act('backwards', 'Dada rides on baby Ishan', 'boing',
      ['people/ishan/reach', 50, 63, 78], [baby, 50, 35, 44, 'hop']),
  ],
  rayna: [
    act('hair', 'Rayna’s pigtails start spinning', 'whoosh',
      ['people/rayna/giggle', 50, 56, 83], [wheel, 24, 23, 36, 'spin', -18], [wheel, 76, 23, 36, 'spin', 18, true]),
    act('bear-glasses', 'Rayna wears teddy bear glasses', 'pop',
      ['people/rayna/glasses', 50, 51, 92], [bear, 44, 33, 17, 'peek', -12], [bear, 60, 30, 17, 'peek', 9, true]),
    act('tiny', 'Giant Bear cuddles tiny Rayna', 'kiss',
      ['hide/plush_bear_idle', 50, 50, 96], ['people/rayna/hug', 50, 66, 46, 'rock']),
    act('hop', 'Rayna hops in an upside-down hat', 'boing',
      ['people/rayna/giggle', 50, 42, 76, 'hop'], ['stories/hat', 50, 77, 85, 'rock', 180]),
  ],
};

// Keep the first encounter predictable. Later releases can add a new act to
// any row. The next new tag gets the first unseen one, then the oldest seen.
export function nextNameAct(personId, last) {
  const acts = NAME_ACTS[personId];
  const recent = new Set();
  for (const tag of last ? [last, ...(last.pastTags || [])] : []) {
    const act = acts.find(candidate => candidate.id === tag.nameAct);
    if (act) recent.add(act);
    if (recent.size === acts.length) return act;
  }
  return acts.find(act => !recent.has(act));
}
