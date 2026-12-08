// Witch hat card picture: stickers/draw_witchhat-v2 (1254x1254). Numbers are fractions of it.
// Guide strokes: 0 hat (open at the bottom), 1 brim, 2 band. `close` lets the
// line between her two ends close the hat into a shape.
export default {
  art: 'stickers/draw_witchhat-v2',
  parts: {
    0: {
      // Mirrored: her tip leans left, the painted one curls right, and this
      // way its own outline never crosses inside her hat.
      close: true, from: [.82, .08, .2, .75], fill: '#c39aed', grow: 1.04,
      over: [
        // The painted brim only until she draws her own.
        { unless: [1], poly: [[0,.7],[.06,.65],[.2,.6],[.25,.7],[.5,.76],[.76,.7],[.8,.6],[.94,.65],[1,.7],[1,.84],[.9,.89],[.75,.93],[.55,.95],[.35,.94],[.15,.9],[0,.83]] },
      ],
    },
    1: { ink: '#5a3d6b' },
    2: { ink: '#f59a3c' },
  },
};
