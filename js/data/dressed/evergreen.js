// Christmas tree card picture: christmas/tree (754x1036). Numbers are fractions of it.
// Guide strokes: 0 zigzag tree, 1 trunk, 2 string of lights.
export default {
  art: 'christmas/tree',
  parts: {
    0: {
      from: [.01, .005, .99, .835], fill: '#4f9a6a', grow: 1.04,
      // The painted trunk and basket stand under her tree until she draws a trunk.
      over: [{ unless: [1], poly: [[.38,.80],[.62,.80],[.64,.86],[.70,.90],[.70,.97],[.62,.997],[.38,.997],[.30,.97],[.30,.90],[.36,.86]] }],
    },
    1: { ink: '#8a5a3a' },
    2: { ink: '#f2c14e' },
  },
};
