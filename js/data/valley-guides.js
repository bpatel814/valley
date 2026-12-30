// These guides share one boot request. Room code and pictures still load on demand.
export const KITTEN_PHRASES = {
  kitten_hold: { text: 'Hold her paw.', speaker: 'guide', note: 'Painting on the cushion' },
  kitten_up: { text: 'Paws up!', speaker: 'guide', note: 'Paws up' },
  kitten_squeeze: { text: 'Squeeze, squeeze, squeeze!', speaker: 'guide', note: 'Paws together' },
  kitten_shake: { text: 'Shake, shake, shake!', speaker: 'guide', note: 'Paws loose' },
  kitten_together: { text: 'Do it with her!', speaker: 'guide', note: 'Play with the kitten' },
  kitten_grew: { text: 'They grew!', speaker: 'guide', note: 'The next day' },
};

// Daddy's opening questions. A steer is heard only after two quieter steps.
export const ROAD_PHRASES = {
  road_kept: { text: 'You kept trying.', speaker: 'papa', note: 'Through after three independent tries' },
  road_slow: { text: 'ધીમેથી, ધીમેથી', reading: 'Dhimethi, dhimethi', meaning: 'Slowly, slowly.', speaker: 'papa', note: 'Three scribbles or undos in a row' },
  road_return: { text: "It's still here.", speaker: 'papa', note: 'Her flagged drawing on the next visit' },
  road_open_1: { text: 'Bear wants to get over there.', speaker: 'papa', note: 'Bear at the river' },
  road_open_duck: { text: 'Duck wants to cross, too.', speaker: 'papa', note: 'The wider crossing' },
  road_open_2: { text: "That's a tall wall.", speaker: 'papa', note: 'The wall' },
  road_open_3: { text: 'Kitty has little legs.', speaker: 'papa', note: 'The pond' },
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
  hw_name: guide('Write your name.'),
  hw_more: guide('Can you write it?'),
  hw_free: guide('What else could he be?'),
  hw_paper_ask: guide('Did you stick it on somebody?'),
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

// Ba's English telling. The family can supply Gujarati later.
const ba = text => ({ speaker: 'grandma', text, note: 'Story box · floating stones' });
export const STONE_LINES = {
  stone_sea: ba('Sita is across the sea. How will Ram and everyone get there?'),
  stone_push: ba('They pushed a big stone into the sea.'),
  stone_write: ba('Hanuman said, “Write Ram’s name on it.”'),
  stone_floats: ba('It floats!'),
  stone_more: ba('Then every stone got Ram’s name.'),
  stone_across: ba('Stone by stone, all the way across.'),
  box_choose: { speaker:'guide', text:'Which story today?', note:'Story box' },
  box_next: ba('And then?'),
  box_order: ba('Which picture comes first?'),
  stone_why: ba('What made the stone float?'),
  stone_cat: ba('And then the cat wrote Ram’s name?'),
  squirrel_try: ba('A tiny squirrel wanted to help too. She tried a big stone.'),
  squirrel_sand: ba('So she rolled in the sand, and shook it out on the bridge.'),
  squirrel_little: ba('A little. And a little more.'),
  squirrel_laugh: ba('The monkeys laughed. “You’re too small!”'),
  squirrel_hold: ba('But Ram said, “Your little pebbles hold the big stones together.”'),
  squirrel_stroke: ba('And he stroked her back.'),
  squirrel_stripes: ba('That’s how the squirrel got her stripes.'),
  squirrel_why: ba('Why did Ram say thank you to the squirrel?'),
  squirrel_gap: ba('What would happen without the little pebbles?'),
  squirrel_wrong: ba('And then the squirrel carried the biggest stone?'),
  squirrel_show: ba('Can you show my puppet how the smallest helper made the bridge work?'),
  bridge_both: ba('Tell me the whole story of the bridge.'),
  bridge_job: ba('Your turn to help. Bring me my glasses, or put the shoes in a row?'),
};

// A public, nameless model. The local recording slot can contain her own greeting.
export const GREEN_LINES = {
  green_ask: { text: 'Hi! Can I play?', speaker: 'guide', note: 'The child waves on the green' },
  green_no: { text: 'Not right now.', speaker: 'guide', note: 'A soft, friendly reply' },
  green_later: { text: 'That’s fine. You can play with someone else.', speaker: 'papa', note: 'Other friends are free' },
  green_join: { text: 'Can I play now?', speaker: 'guide', note: 'The bunny comes over' },
  green_yes: { text: 'Yes! Let’s roll!', speaker: 'guide', note: 'A friend rolls the ball' },
};
