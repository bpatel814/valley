// Bear's cake card picture: stories/everyday/cake (353x360). Numbers are fractions of it.
// Guide strokes: 0 cake, 1 frosting wave, 2 candle (open at the bottom), 3 flame.
export default {
  art: 'stories/everyday/cake',
  parts: {
    0: {
      from: [.115, .30, .885, .87], fill: '#f79c8d', grow: 1.05,
      over: [
        // The two strawberries sit up on top of her cake line.
        { poly: [[.21,.34],[.214,.245],[.25,.215],[.27,.185],[.30,.195],[.328,.175],[.35,.2],[.37,.215],[.41,.235],[.44,.27],[.455,.31],[.45,.35],[.33,.36],[.23,.36]] },
        { poly: [[.575,.35],[.578,.30],[.60,.25],[.645,.215],[.675,.19],[.726,.17],[.76,.175],[.79,.215],[.815,.25],[.81,.29],[.79,.33],[.78,.36],[.65,.36]] },
        // The painted candle and flame only until she draws her own.
        { unless: [2], rect: [.468, .15, .556, .40] },
        { unless: [3], rect: [.45, 0, .565, .17] },
      ],
    },
    1: { ink: '#fbe5c3' },
    2: { close: true, from: [.474, .165, .551, .42], fill: '#f4b4b4', grow: 1.06 },
    3: { from: [.455, 0, .56, .17], fill: '#f8ba34', grow: 1.08 },
  },
};
