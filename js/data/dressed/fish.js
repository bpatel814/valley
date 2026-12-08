// Fish card picture: stickers/draw_fish (480x480). Numbers are fractions of it.
// Guide strokes: 0 body, 1 tail, 2 eye, 3 fin (an open curve).
// The painted eye is cut out of the body (that hole shows the body's own blue)
// and comes back as a piece only until she draws her own eye, which then takes
// the painted eye. So the fish never has two eyes.
const EYE = [.255, .48, .062];
// A circle as a polygon, from its left point, turning `way` (1 or -1).
const ring = ([x, y, r], way = 1, n = 18) => Array.from({ length: n + 1 }, (_, i) => {
  const a = Math.PI + way * i / n * Math.PI * 2;
  return [+(x + Math.cos(a) * r).toFixed(3), +(y + Math.sin(a) * r).toFixed(3)];
});
// The whole picture less the eye: a keyhole from the left edge, the hole
// turning against the outside so it stays out under the nonzero rule.
const noEye = [[0, 0], [1, 0], [1, 1], [0, 1], [0, EYE[1]], ...ring(EYE, -1), [0, EYE[1]]];

export default {
  art: 'stickers/draw_fish',
  parts: {
    0: {
      from: [.065, .245, .715, .75], fill: '#97d5fc', grow: 1.08,
      inside: { poly: noEye },
      over: [{ unless: [2], poly: ring(EYE) }],
    },
    1: { from: [.685, .31, .93, .68], fill: '#fcabb8', grow: 1.06 },
    2: { from: [.2, .425, .31, .535], fill: '#4c2b1e', grow: 1.12 },
    3: { ink: '#f2c437' },
  },
};
