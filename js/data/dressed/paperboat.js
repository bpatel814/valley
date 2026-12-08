// Paper boat card picture: stories/boat (480x439). Numbers are fractions of it.
// Guide strokes: 0 hull, 1 left sail, 2 right sail, 3 water wave. Sails are
// open strokes; `close` lets the line between her two ends close each one.
export default {
  art: 'stories/boat',
  parts: {
    0: {
      from: [.165, .66, .835, .945], fill: '#82d0fa', grow: 1.05, keep: 1.7,
      over: [
        // The painted sail, mast and flag only until she draws her own sails.
        { unless: [1, 2], poly: [[.2,.655],[.19,.58],[.3,.42],[.42,.25],[.53,.14],[.54,.06],[.58,.045],[.61,.07],[.66,.07],[.75,.12],[.84,.13],[.83,.16],[.75,.22],[.66,.22],[.61,.23],[.61,.70],[.54,.70],[.54,.66],[.45,.665],[.3,.665]] },
      ],
    },
    // Both sails take the inside of the painted yellow sail (its own outline
    // would cross hers). The right sail's ends close on a slant, so the part
    // of it beside the left sail stays paper: it reads as a white panel.
    1: { close: true, from: [.36, .42, .535, .61], fill: '#fce746', grow: 1.06 },
    2: { close: true, from: [.36, .42, .535, .61], fill: '#fce746', grow: 1.06 },
    3: { ink: '#56ade9' },
  },
};
