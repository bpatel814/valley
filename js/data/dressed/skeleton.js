// Friendly skeleton card picture: stickers/draw_skeleton-v2 (1145x1374). Numbers are fractions of it.
// Guide strokes: 0 skull, 1 spine, 2 and 3 arms, 4 and 5 legs.
export default {
  art: 'stickers/draw_skeleton-v2',
  parts: {
    0: {
      from: [.225, .03, .79, .43], fill: '#fdf2d8', grow: 1.05,
      over: [
        // The painted bones below the skull only until she draws her own.
        { unless: [1, 2, 3, 4, 5], poly: [[.4,.425],[.6,.425],[.64,.45],[.75,.46],[.84,.6],[.92,.63],[.93,.72],[.86,.74],[.8,.68],[.72,.6],[.7,.72],[.73,.82],[.74,.92],[.84,.95],[.84,.99],[.65,.99],[.62,.86],[.55,.72],[.45,.72],[.38,.86],[.35,.99],[.15,.99],[.16,.94],[.27,.92],[.28,.82],[.31,.72],[.28,.6],[.2,.68],[.14,.74],[.07,.72],[.08,.63],[.16,.6],[.25,.46],[.36,.45]] },
      ],
    },
    1: { ink: '#6b4a3a' }, 2: { ink: '#6b4a3a' }, 3: { ink: '#6b4a3a' }, 4: { ink: '#6b4a3a' }, 5: { ink: '#6b4a3a' },
  },
};
