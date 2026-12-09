// Spoken lines for her Christmas tree, her summer keepsake garden and Christmas morning
// (js/world/keepsake-tree.js). Each line has an exact-text local Heart narrator clip.
const guide = (text, note) => ({ text, speaker: 'guide', note });

export const MORNING_FAMILY = ['mama', 'daddy', 'dada', 'hiralba', 'ba', 'veer', 'ishan'];
const MORNING_NAMES = { mama: 'Mama', daddy: 'Daddy', dada: 'Dada', hiralba: 'Hiral Ba', ba: 'Ba', veer: 'Veer', ishan: 'Ishan' };

export const TREE_PHRASES = {
  tree_hello_empty: guide('Here is your Christmas tree! Every time you play, you get an ornament for it.', 'Tree opens with nothing waiting and nothing hung yet'),
  tree_hello_waiting: guide('You have an ornament! Tap the tree to hang it.', 'Tree opens with an ornament waiting in the glow'),
  tree_hello_done: guide('What a pretty tree! Go and play to get another ornament.', 'Tree opens with every ornament already hung'),
  tree_tray: guide('Now tap the tree, right where it should go.', 'She taps the waiting ornament instead of the tree'),
  tree_all_hung: guide('All your ornaments are on the tree!', 'The last waiting ornament is hung'),
  tree_idle_waiting: guide('Your ornament is waiting. Tap the tree!', 'Idle with an ornament waiting'),
  tree_idle_empty: guide("Let's go and play! Every game gives you a new ornament.", 'Idle or tapping a tree with nothing waiting; the back arrow glows'),
  tree_drop_off: guide('Put it on the tree.', 'An ornament dragged off the tree goes back to the glow'),
  tree_lights_new: guide('A new string of lights, just for today!', "First look at the tree today: today's lights light up"),
  tree_star_waiting: guide('Here is the Christmas star! It goes on the very top. Tap the tree!', 'Christmas Eve: the star waits first in the glow'),
  tree_star_hung: guide('The star is on top of your tree. It shines for Christmas!', 'The star flies to the top of the tree'),

  garden_hello_empty: guide('Here is your garden! Every time you play, you get a flower to plant.', 'Garden opens with nothing waiting and nothing planted'),
  garden_hello_waiting: guide('You have a flower! Tap the earth to plant it.', 'Garden opens with a flower waiting'),
  garden_hello_done: guide('Your garden is growing! Go and play to get another flower.', 'Garden opens with every flower planted'),
  garden_tray: guide('Now tap the earth, right where it should grow.', 'She taps the waiting flower instead of the earth'),
  garden_all_planted: guide('All your flowers are planted!', 'The last waiting flower is planted'),
  garden_idle_waiting: guide('Your flower is waiting. Tap the earth!', 'Idle with a flower waiting'),
  garden_idle_empty: guide("Let's go and play! Every game gives you a new flower.", 'Idle in a garden with nothing waiting; the back arrow glows'),
  garden_drop_off: guide('Put it in the earth.', 'A flower dragged off the earth goes back'),
  garden_album: guide("Look, it's your Christmas tree!", 'Her Christmas tree picture opens in summer or January'),

  morning_invite: guide('Merry Christmas! Tap the big present when you are ready.', 'Christmas morning tree with ornaments still waiting'),
  morning_idle: guide('Tap the present to open it!', 'Christmas morning: a closed present waits'),
  morning_next_idle: guide('Tap the box again. Who has the next present?', 'Christmas morning: an opened present, next person waiting'),
  morning_done: guide('Everyone gave you a present! Merry Christmas, {name}!', 'Christmas morning: the last family present is open'),
  ...Object.fromEntries(MORNING_FAMILY.flatMap(id => [
    ['morning_from_' + id, guide(MORNING_NAMES[id] + ' has a present for you!', 'Christmas morning: ' + MORNING_NAMES[id] + ' holds a present under her tree')],
    ['morning_thanks_' + id, guide('Say thank you to ' + MORNING_NAMES[id] + '!', 'Christmas morning: ' + MORNING_NAMES[id] + "'s present is open")],
  ])),
};
