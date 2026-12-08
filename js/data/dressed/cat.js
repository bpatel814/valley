// Cat card picture: stickers/draw_cat (480x480). Numbers are fractions of it.
// Guide strokes: 0 head with ears, 1 left eye, 2 right eye, 3 mouth,
// 4-5 whiskers on her left, 6-7 whiskers on her right.
// Her head takes the painted ears, stripes and forehead. The painted face
// (eyes, muzzle with nose and mouth, whiskers) comes back piece by piece only
// until she draws that part herself, so a cat never gets four eyes or two
// mouths. Her own eyes take the painted eyes; the pink nose always stays.
const round = (x, y, rx, ry, n = 20) => Array.from({ length: n }, (_, i) => {
  const a = i / n * Math.PI * 2;
  return [+(x + Math.cos(a) * rx).toFixed(3), +(y + Math.sin(a) * ry).toFixed(3)];
});
const mirror = poly => poly.map(([x, y]) => [+(1 - x).toFixed(3), y]).reverse();
// Painted where her face is not: the lower face (eyes, muzzle, whiskers) is
// cut out down to the bottom and shows the head's own orange.
const faceLeft = [[.245, .505], [.17, .58], [.125, .64], [.115, .78], [.115, 1]];
const head = [[0, 0], [1, 0], [1, 1], ...mirror(faceLeft), ...faceLeft, [0, 1]];
// The muzzle (with the painted nose and mouth), faded out low on the chin so it
// stays inside a narrower jaw than the painted one.
const muzzleLeft = [[.5, .58], [.447, .591], [.404, .609], [.36, .635], [.321, .674], [.287, .717], [.256, .76], [.24, .797], [.24, .81], [.5, .81]];
const muzzle = [...muzzleLeft, ...mirror(muzzleLeft).slice(1, -1)];
// Each painted whisker, hugged closely so the pieces stay thin.
const whiskers = [
  [[.13, .658], [.15, .643], [.2, .638], [.262, .644], [.284, .658], [.279, .677], [.2, .672], [.136, .677]],
  [[.136, .703], [.16, .688], [.2, .678], [.257, .676], [.279, .685], [.277, .703], [.2, .713], [.16, .727], [.138, .719]],
  [[.172, .763], [.173, .746], [.2, .726], [.245, .707], [.27, .702], [.288, .708], [.29, .723], [.265, .737], [.22, .753], [.192, .769]],
];
const nose = [[.541, .643], [.533, .654], [.524, .661], [.516, .666], [.508, .67], [.499, .67], [.49, .67], [.482, .666], [.472, .662],
  [.463, .654], [.455, .643], [.455, .629], [.467, .619], [.479, .616], [.49, .615], [.499, .616], [.508, .615], [.519, .616], [.531, .619], [.543, .629]];

export default {
  art: 'stickers/draw_cat',
  parts: {
    0: {
      from: [.067, .097, .93, .9], fill: '#fbbe85', grow: 1.06,
      inside: { poly: head },
      over: [
        { unless: [1], poly: round(.3245, .581, .063, .068) },
        { unless: [2], poly: round(.674, .581, .063, .068) },
        { unless: [3], poly: muzzle, fade: [.81, .75] },
        { poly: nose },
        ...whiskers.map(poly => ({ unless: [4, 5], poly })),
        ...whiskers.map(poly => ({ unless: [6, 7], poly: mirror(poly) })),
      ],
    },
    1: { from: [.265, .517, .384, .645], fill: '#4b3229', grow: 1.1 },
    2: { from: [.614, .517, .734, .645], fill: '#4b3229', grow: 1.1 },
    3: { ink: '#4b3229' },
    4: { ink: '#4b3229' },
    5: { ink: '#4b3229' },
    6: { ink: '#4b3229' },
    7: { ink: '#4b3229' },
  },
};
