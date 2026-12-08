// Candy cane card picture: christmas/candy-cane (246x420). Numbers are fractions of it.
// Guide strokes: 0 hooked cane, 1 and 2 stripes.
export default {
  art: 'christmas/candy-cane',
  parts: {
    // `keep` counts fractions, not pixels: this tall picture (246x420) needs 2.6 to
    // allow the same stretch the default 1.5 allows a square one, or the cane
    // is squashed inside her outline and its painted edge shows within hers.
    0: { from: [.01, .02, .995, .985], fill: '#fbeee6', grow: 1.08, keep: 2.6 },
    1: { ink: '#e0504b' },
    2: { ink: '#e0504b' },
  },
};
