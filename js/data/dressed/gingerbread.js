// Gingerbread card picture: christmas/gingerbread (364x420). Numbers are fractions of it.
// Guide strokes: 0 round head, 1 arms-and-legs body, 2 icing.
export default {
  art: 'christmas/gingerbread',
  parts: {
    0: { from: [.285, .02, .785, .44], fill: '#d9914f', grow: 1.06 },
    // The painted chin stays out of her body.
    1: { from: [0, .37, .985, .985], fill: '#d9914f', grow: 1.04, inside: { fade: [.41, .46] } },
    2: { ink: '#fff6ea' },
  },
};
