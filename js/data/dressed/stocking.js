// Stocking card picture: christmas/stocking (279x412). Numbers are fractions of it.
// Guide strokes: 0 stocking, 1 cuff line, 2 heel line.
export default {
  art: 'christmas/stocking',
  parts: {
    0: {
      from: [.12, .19, .975, .975], fill: '#df4a46', grow: 1.04,
      // The hanging loop sticks out above her stocking.
      over: [{ poly: [[.55,.21],[.555,.07],[.6,.02],[.665,.02],[.705,.07],[.71,.21]] }],
    },
    1: { ink: '#f7e6d3' },
    2: { ink: '#f7e6d3' },
  },
};
