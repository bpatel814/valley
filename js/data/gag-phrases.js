// The few words the funny endings say (js/data/drawing-gags.js, Dec 11). An outside
// listen (Gemini Neon High) found the synthetic animal and voice effects did not read
// on an iPad speaker (the woof sounded like a croak, the moo a foghorn, the shh a spray),
// so these are said by the game's own narrator voice instead, short and playful.
const guide = (text, note) => ({ text, speaker: 'guide', note });

export const GAG_PHRASES = {
  gag_woof: guide('Woof! Woof!', 'funny ending: the cat she drew barks like a dog'),
  gag_moo: guide('Moo! Moo!', 'funny ending: Daddy pretends to be a cow wearing her bell'),
  gag_boo: guide('Boo!', 'funny ending: Mama jumps out and scares her ghost'),
  gag_nom: guide('Nom nom nom!', 'funny ending: Mama feeds her gingerbread friend'),
};
