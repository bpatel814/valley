// Spider card picture: stickers/draw_spider-v2 (1254x1254). Numbers are fractions of it.
// Guide strokes: 0 body, 1 to 4 left legs, 5 to 8 right legs.
export default {
  art: 'stickers/draw_spider-v2',
  parts: {
    0: {
      from: [.245, .305, .745, .665], fill: '#d8acea', grow: 1.05,
      over: [
        // The painted legs on each side only until she draws legs there.
        { unless: [1, 2, 3, 4], poly: [[.27,.36],[.2,.2],[.1,.2],[.04,.3],[.05,.37],[0,.45],[0,.56],[.05,.6],[.04,.7],[.06,.8],[.16,.82],[.2,.76],[.22,.86],[.3,.86],[.33,.76],[.3,.66],[.26,.6],[.25,.5]] },
        { unless: [5, 6, 7, 8], poly: [[.73,.36],[.8,.2],[.9,.2],[.96,.3],[.95,.37],[1,.45],[1,.56],[.95,.6],[.96,.7],[.94,.8],[.84,.82],[.8,.76],[.78,.86],[.7,.86],[.67,.76],[.7,.66],[.74,.6],[.75,.5]] },
      ],
    },
    1: { ink: '#5a3560' }, 2: { ink: '#5a3560' }, 3: { ink: '#5a3560' }, 4: { ink: '#5a3560' },
    5: { ink: '#5a3560' }, 6: { ink: '#5a3560' }, 7: { ink: '#5a3560' }, 8: { ink: '#5a3560' },
  },
};
