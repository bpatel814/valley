// Ornament card picture: christmas/ornament-red (305x388). Numbers are fractions of it.
// Guide strokes: 0 round bauble, 1 hanging loop, 2 stripe.
export default {
  art: 'christmas/ornament-red',
  parts: {
    0: {
      from: [.026, .232, .977, .979], fill: '#dc3d3a', grow: 1.08,
      over: [
        // The gold cap always sits on top of her bauble.
        { poly: [[.29,.24],[.31,.195],[.37,.18],[.63,.18],[.69,.195],[.705,.24],[.69,.31],[.62,.325],[.5,.335],[.38,.325],[.31,.31]] },
        // The painted ring only until she draws her own loop.
        { unless: [1], poly: [[.37,.185],[.36,.12],[.40,.06],[.47,.035],[.56,.04],[.61,.08],[.63,.14],[.62,.185]] },
      ],
    },
    1: { ink: '#d89a2c' },
    2: { ink: '#f6d27a' },
  },
};
