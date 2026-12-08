// Present card picture: christmas/gift-closed (359x360). Numbers are fractions of it.
// Guide strokes: 0 box, 1 upright ribbon, 2 crossing ribbon, 3 bow.
export default {
  art: 'christmas/gift-closed',
  parts: {
    0: {
      from: [.04, .30, .97, .985], fill: '#e0524d', grow: 1.04,
      // The painted bow sits on her box until she draws her own.
      over: [{ unless: [3], poly: [[.13,.30],[.13,.20],[.2,.07],[.3,.035],[.4,.07],[.47,.16],[.53,.16],[.6,.07],[.72,.035],[.83,.06],[.885,.16],[.875,.28],[.8,.33],[.62,.335],[.56,.37],[.44,.37],[.38,.335],[.2,.335]] }],
    },
    1: { ink: '#3f9e92' },
    2: { ink: '#3f9e92' },
    3: { from: [.13, .035, .885, .40], fill: '#5bb3a6', grow: 1.06 },
  },
};
