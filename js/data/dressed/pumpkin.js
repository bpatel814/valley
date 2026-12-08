// Pumpkin card picture: stickers/draw_pumpkin-v2 (1254x1254). Numbers are fractions of it.
// Guide strokes: 0 pumpkin, 1 stem (open at the bottom), 2 and 3 ribs.
export default {
  art: 'stickers/draw_pumpkin-v2',
  parts: {
    0: {
      from: [.04, .255, .965, .925], fill: '#fb963f', grow: 1.04,
      over: [
        // The painted stem only until she draws her own.
        { unless: [1], poly: [[.43,.34],[.44,.24],[.48,.17],[.53,.12],[.58,.095],[.63,.09],[.67,.11],[.68,.15],[.65,.18],[.61,.21],[.6,.27],[.61,.34]] },
      ],
    },
    1: { close: true, from: [.46, .14, .6, .32], fill: '#64732d', grow: 1.08 },
    2: { ink: '#d0602a' },
    3: { ink: '#d0602a' },
  },
};
