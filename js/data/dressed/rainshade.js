// Ba's umbrella card picture: props/rain_umbrella (1024x990). Numbers are fractions of it.
// Guide strokes: 0 canopy, 1 handle, 2 left rib, 3 right rib.
export default {
  art: 'props/rain_umbrella',
  parts: {
    0: {
      from: [.015, .06, .985, .505], fill: '#fbb6d6', grow: 1.04,
      over: [
        // The little knob on top.
        { poly: [[.465,.068],[.465,.02],[.5,0],[.535,.02],[.535,.068]] },
        // The painted handle only until she draws her own.
        { unless: [1], poly: [[.485,.41],[.522,.41],[.522,.83],[.538,.84],[.538,.86],[.528,.87],[.53,.94],[.515,.975],[.48,.99],[.44,.99],[.40,.97],[.38,.93],[.385,.9],[.405,.885],[.43,.9],[.435,.93],[.45,.95],[.47,.95],[.485,.93],[.485,.875],[.468,.865],[.468,.84],[.485,.83]] },
      ],
    },
    1: { ink: '#c0794c' },
    2: { ink: '#582d21' },
    3: { ink: '#582d21' },
  },
};
