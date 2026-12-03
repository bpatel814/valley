const P = (text, note) => ({ text, speaker: 'guide', note });
export const HIDE_PHRASES = {
  hide_chellar: P("Where's Chellar? Look for her little ears.", "Chellar's first hiding round"),
  hide_family: P("Someone's hiding. Who can you find?", 'people and toy search'),
  hide_pair: P("Two friends are hiding. Let's find them both!", 'two hidden friends'),
  hide_three: P("Three friends! Who's peeking out?", 'three hidden friends'),
  hide_pick: P('Your turn to hide! Pick a toy.', 'child chooses a toy'),
  hide_tuck: P('Where shall we hide it? Tap a hiding place.', 'child chooses a hiding spot'),
  hide_choose_seeker: P('Who should look?', 'choose a family seeker'),
  hide_another: P('Hide one more friend!', 'hide a second toy'),
  hide_tracks: P('Follow the little pawprints!', 'follow a pawprint trail'),
  hide_crumbs: P('Follow the cookie crumbs!', 'follow Santa’s cookie trail'),
  hide_look: P('Ready or not, here I come!', 'family starts searching'),
  hide_there: P('There you are!', "the searcher finds the child's toy"),
  hide_nap: P("Let's curl up together. Tap Chellar when you want to play.", 'quiet fireplace rest'),
};
