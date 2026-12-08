// Star card picture: stickers/draw_star (480x480). Numbers are fractions of it.
// Guide strokes: 0 five-pointed star.
// The painted face is cut out of the star and laid back inside her line only
// while she has drawn no face of her own on it ("You can add your own face"),
// so her face never sits beside a painted one. The cut shows plain yellow.
const FACE = [[.31,.475],[.69,.475],[.705,.49],[.705,.62],[.69,.635],[.31,.635],[.295,.62],[.295,.49]];
const STAR_WITHOUT_FACE = [[0,0],[1,0],[1,1],[0,1],[0,.55],[.295,.55],[.295,.62],[.31,.635],[.69,.635],[.705,.62],[.705,.49],[.69,.475],[.31,.475],[.295,.49],[.295,.55],[0,.55]];
export default {
  art: 'stickers/draw_star',
  parts: {
    0: {
      from: [.067, .0875, .933, .91], fill: '#fde27c', grow: 1.04, inside: { poly: STAR_WITHOUT_FACE },
      over: [{ unless: ['marks'], clip: true, poly: FACE }],
    },
  },
};
