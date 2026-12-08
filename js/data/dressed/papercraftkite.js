// Dada's kite card picture: marks/kite (199x360). Numbers are fractions of it.
// Guide strokes: 0 kite, 1 spine, 2 cross spar, 3 tail.
export default {
  art: 'marks/kite',
  parts: {
    0: {
      from: [0, 0, 1, .6], fill: '#f59d89', grow: 1.04,
      over: [
        // The painted bow and ribbon tail only until she draws her own tail.
        { unless: [3], poly: [[.25,.62],[.40,.59],[.46,.575],[.54,.575],[.60,.59],[.75,.63],[.80,.66],[.80,.72],[.88,.78],[.95,.86],[.9,.92],[.68,.92],[.68,.98],[.55,1],[.38,1],[.30,.92],[.33,.85],[.40,.80],[.33,.80],[.25,.78],[.25,.70]] },
      ],
    },
    1: { ink: '#9c6350' },
    2: { ink: '#9c6350' },
    3: { ink: '#d9675b' },
  },
};
