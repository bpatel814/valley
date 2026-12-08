// Bell card picture: christmas/bell (361x420). Numbers are fractions of it.
// Guide strokes: 0 bell, 1 clapper, 2 ringing edge.
export default {
  art: 'christmas/bell',
  parts: {
    0: {
      from: [.005, .255, .995, .935], fill: '#f6b93b', grow: 1.05,
      over: [
        // The red bow and its ring are tied on top of her bell.
        { poly: [[.12,.31],[.14,.15],[.2,.05],[.3,.02],[.4,.06],[.45,.12],[.55,.12],[.6,.06],[.7,.02],[.8,.05],[.86,.15],[.88,.31],[.84,.40],[.76,.44],[.73,.36],[.66,.29],[.6,.27],[.4,.27],[.34,.29],[.27,.36],[.24,.44],[.16,.40]] },
        // The painted clapper only until she draws her own.
        { unless: [1], poly: [[.37,.88],[.38,.82],[.44,.78],[.56,.78],[.62,.82],[.64,.88],[.62,.95],[.56,.985],[.44,.985],[.38,.95]] },
      ],
    },
    1: { ink: '#c98a2b' },
    2: { ink: '#e09a2a' },
  },
};
