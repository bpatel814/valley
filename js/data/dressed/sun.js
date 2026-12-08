// Sun card picture: stickers/draw_sun (480x480). Numbers are fractions of it.
// Guide strokes: 0 face disc, 1-8 rays (her own lines).
// The painted face (brows, eyes, cheeks, smile) is cut out of the disc and laid
// back inside her line only while she has drawn no face of her own on it, so
// her own face never sits beside a painted one. The cut shows plain yellow.
const FACE = [[.32,.39],[.68,.39],[.71,.42],[.71,.59],[.68,.62],[.32,.62],[.29,.59],[.29,.42]];
const DISC_WITHOUT_FACE = [[0,0],[1,0],[1,1],[0,1],[0,.5],[.29,.5],[.29,.59],[.32,.62],[.68,.62],[.71,.59],[.71,.42],[.68,.39],[.32,.39],[.29,.42],[.29,.5],[0,.5]];
export default {
  art: 'stickers/draw_sun',
  parts: {
    0: {
      from: [.238, .238, .762, .762], fill: '#fbe481', grow: 1.1, inside: { poly: DISC_WITHOUT_FACE },
      over: [{ unless: ['marks'], clip: true, poly: FACE }],
    },
    1: { ink: '#f4b942' }, 2: { ink: '#f4b942' }, 3: { ink: '#f4b942' }, 4: { ink: '#f4b942' },
    5: { ink: '#f4b942' }, 6: { ink: '#f4b942' }, 7: { ink: '#f4b942' }, 8: { ink: '#f4b942' },
  },
};
