import { EVERYDAY_TALES } from './everyday-tales.js';
import { PEOPLE, TOYS, personPose } from './people.js';
import { christmasArt } from './season.js';

const pieces = Object.create(null);
const prop = (id, label, src, motion, sound) => {
  pieces[id] = {id, label, picture:{kind:'painted', id, src}, motion, sound, zone:'ground'};
};
const winter = (id, label, key, motion, sound) => prop(id,label,christmasArt(key),motion,sound);
const family = (id, pose, motion = 'bob') => prop(id, PEOPLE.find(p => p.id === id).name, personPose(id,pose), motion,'giggle');
const toy = (id, motion, sound) => {
  const item = TOYS.find(t => t.id === id);
  prop(id,item.name,item.art,motion,sound);
};
toy('chellar','hop','meow'); toy('bear','bob','boing'); toy('unicorn-kitty','hop','twinkle');
family('mama','catching'); family('daddy','catching'); family('dada','pulling'); family('ba','carrying-tray');
family('rayna','standing'); family('hiralba','christmas-wave');
prop('sneaky-daddy','Daddy',personPose('daddy','sneaking-cookie'),'hop','crunch');
prop('basket','basket','assets/art/final/stories/basket.webp','bob','whoosh');
prop('bed','soft bed','assets/art/final/hide/cozy-bed-v1.webp','bob','purr');
prop('blanket','blanket','assets/art/final/stories/blanket.webp','wave','whoosh');
winter('bauble','shiny ball','ornament-red','roll','jingle');
winter('star','star','star','twinkle','twinkle');
winter('tree','tree','tree','sway','jingle');
winter('santa','Santa','santa-laugh','bob','hoho');
winter('boots','Santa’s boots','santa-chimney','wiggle','hoho');
winter('reindeer','reindeer','reindeer','hop','sleigh');
winter('cookie','star cookie','cookie','bob','crunch');
winter('sleigh','sleigh','sleigh','roll','sleigh');
winter('gift','present','gift-closed','bob','unwrap');
winter('stocking','stocking','stocking','sway','jingle');
winter('snowman','snowman','snowman','bob','snow');
winter('scarf','scarf','scarf','wave','snow');
winter('hat','hat','hat','bob','snow');
winter('snow','snow','snow','float','snow');

const ordinary = (id,label,key,motion,sound) => prop(id,label,'assets/art/final/'+key+'.webp',motion,sound);
ordinary('box','open box','stories/everyday/box','bob','tap');
ordinary('glasses','glasses','stories/everyday/glasses','bob','tap');
ordinary('cake','birthday cake','stories/everyday/cake','bob','twinkle');
ordinary('boots-rain','rain boots','stories/everyday/boots','hop','splash');
ordinary('ribbon','ribbon','stories/ribbon','wave','whoosh');
ordinary('ball','ball','stories/ball','roll','boing');
ordinary('sunhat','sun hat','stories/hat','bob','tap');
ordinary('book','book','family-home/room-book','bob','tap');
ordinary('butterfly','butterfly','characters/butterfly_open','float','twinkle');
ordinary('balloon','balloon','stickers/draw_balloon','float','pop');
ordinary('raindrop','raindrop','stories/raindrop','float','splash');
ordinary('umbrella','umbrella','props/rain_umbrella','sway','whoosh');
ordinary('boat','boat','stories/boat','roll','splash');
ordinary('flower','flower','props/counting-flower','sway','twinkle');
family('veer','standing');
prop('hiral-wave','Hiral Ba',personPose('hiralba','wave'),'bob','giggle');
const phrases = {};
function script(key, text, winter) {
  phrases[key] = {text,speaker:'guide',note:winter ? 'Christmas Storybook, child-authored picture path' : 'Everyday family story'};
  return key;
}

function tale({id,label,cast,cover,intro,beats,second,endings}, winter = true) {
  const prefix = (winter ? 'story_winter_' : 'story_family_') + id.replaceAll('-','_');
  const say = (key, text) => script(prefix + '_' + key.replaceAll('-','_'),text,winter);
  const encounters = beats.map(([prompt, pair], i) => {
    const choices = pair.map(([piece,text]) => ({...pieces[piece], reactionKey:say('choose_'+piece,text), ...(i === 0 ? {path:piece} : {})}));
    const beat = {id:'picture-'+(i+1),focus:'story-meaning',promptKey:say('prompt_'+i,prompt),choices};
    if (i === 1) beat.promptByPath = Object.fromEntries(beats[0][1].map(([piece],n) => [piece,say('after_'+piece,second[n])]));
    return beat;
  });
  const endingByPath = {}, endingByChoices = {};
  // An ending remembers both the opening and the child's final action. The saved
  // page also keeps the middle character or object exactly as she placed it.
  encounters[0].choices.forEach((first,a) => {
    encounters[2].choices.forEach((last,b) => {
      const key = say('end_'+first.id+'_'+last.id,endings[a][b]);
      if (b === 0) endingByPath[first.id] = key;
      for (const middle of encounters[1].choices) endingByChoices[[first.id,middle.id,last.id].join('|')] = key;
    });
  });
  return {id,label,winter,familyTale:!winter,actors:cast.map(key => pieces[key]),cover:cover.map(key => pieces[key].picture),
    host:'family_child1',introKey:say('intro',intro),encounters,endingByPath,endingByChoices};
}

export const WINTER_STORIES = [
  tale({id:'chellars-tree',label:'Chellar and the Christmas tree',cast:['tree','chellar'],cover:['chellar','bauble','tree'],
    intro:'Chellar spots something shiny in the tree. Up goes one little paw!',
    beats:[
      ['What does Chellar bat?', [['bauble','The shiny ball swings from its string.'],['star','The star slips off the very top!']]],
      ['Who can catch it?', [['mama','Mama reaches up. Caught it!'],['daddy','Daddy catches it with both hands.']]],
      ['Where does Chellar curl up?', [['bed','Chellar curls up under the branches.'],['basket','Chellar climbs into the little basket by the tree.']]],
    ],second:['The ball is swinging. Who will catch it?','The star is falling. Who will catch it?'],
    endings:[['The red ball is safe. Chellar purrs in the soft bed.','The red ball shines above a sleepy basket cat.'],['The star is back on top. Chellar snoozes below.','The star watches over Chellar in the basket.']]}),
  tale({id:'santa-stuck',label:'Santa is stuck',cast:['boots'],cover:['boots','dada','bear'],
    intro:'Wiggle, wiggle! Two boots are sticking out of the chimney.',
    beats:[
      ['Who will give Santa a tug?', [['dada','Dada takes hold of a boot. One, two, pull!'],['bear','Bear hugs the boot and leans way back!']]],
      ['What will bring out Santa’s nose?', [['cookie','Santa smells the cookie. Up pops his nose!'],['reindeer','Reindeer gives a little nudge. Out pops Santa!']]],
      ['How should Santa travel now?', [['sleigh','Santa slides into his little sleigh.'],['blanket','Santa settles on the picnic blanket. Time for a rest.']]],
    ],second:['Dada has the boot. A cookie or a reindeer nudge?','Bear has the boot. A cookie or a reindeer nudge?'],
    endings:[['Dada waves as Santa rides away.','Santa rests his tired boots beside Dada.'],['Bear waves both paws as the sleigh glides away.','Santa and Bear take a cozy blanket break.']]}),
  tale({id:'santas-cookies',label:'Cookies for Santa',cast:['rayna','cookie'],cover:['cookie','rayna','santa'],
    intro:'Rayna has baked a star cookie. Where can she leave it for Santa?',
    beats:[
      ['A basket or a stocking?', [['basket','Rayna sets the star cookie in her basket.'],['stocking','Rayna slips the star cookie into a stocking.']]],
      ['Who sneaks a nibble?', [['sneaky-daddy','Daddy sneaks one tiny bite. Crunch!'],['unicorn-kitty','Unicorn Kitty nibbles a crumb.']]],
      ['What will Santa leave in the morning?', [['gift','Santa sets down a present with a bow.'],['star','Santa leaves a golden star for Rayna.']]],
    ],second:['Someone smells the cookie in the basket. Who is it?','Someone smells the cookie in the stocking. Who is it?'],
    endings:[['The basket holds crumbs. A new present waits for Rayna.','The basket holds crumbs. A golden star shines beside it.'],['Rayna finds crumbs in the stocking and a wrapped present.','A golden star glows beside Rayna’s empty stocking.']]}),
  tale({id:'bears-snow-day',label:'Bear’s snowy day',cast:['bear','snowman'],cover:['bear','snowman','scarf'],
    intro:'Bear has made a round snow friend. Brr! It needs something warm.',
    beats:[
      ['A hat or a scarf?', [['hat','Bear pats a cozy hat onto the snowman.'],['scarf','Bear loops a scarf around the snowman.']]],
      ['Who comes to visit?', [['ba','Ba carries out a tray of winter treats.'],['hiralba','Hiral Ba waves hello to Bear and the snowman.']]],
      ['What should Bear do before going home?', [['snow','Bear catches the soft falling snow.'],['cookie','Bear warms his paws around a star cookie.']]],
    ],second:['The hat fits. Who is coming through the snow?','The scarf is snug. Who is coming through the snow?'],
    endings:[['Snow settles on the new hat. Bear catches one more flake.','Bear shares a cookie beside the snowman in the hat.'],['Bear catches a snowflake beside the scarf-wrapped snowman.','The scarf stays snug while Bear enjoys his cookie.']]})
];
export const FAMILY_STORIES = EVERYDAY_TALES.map(t => tale(t,false));
export const WINTER_PHRASES = Object.freeze(phrases);
