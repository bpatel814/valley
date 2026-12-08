// Reindeer: a front-view face painted for this, christmas/reindeer-face
// (420x380, no antlers and no nose, to match the fawn in christmas/reindeer).
// Numbers are fractions of it.
// Guide strokes: 0 face, 1-2 antler stems, 3-4 antler branches, 5 round nose.
// Her face takes the painted face; the painted ears sit outside her line.
// Her antlers and her red nose are her own, on top.
const mirror = poly => poly.map(([x, y]) => [+(1 - x).toFixed(3), y]).reverse();
// The ear on her left, cut along the edge of the painted head.
const leftEar = [[.327, .215], [.3, .145], [.258, .09], [.198, .044], [.13, .018], [.075, .018], [.035, .075], [.013, .165],
  [.022, .265], [.058, .345], [.105, .41], [.155, .457], [.172, .44], [.195, .4], [.222, .35], [.255, .3], [.295, .25]];

export default {
  art: 'christmas/reindeer-face',
  parts: {
    0: {
      from: [.138, .158, .862, .995], fill: '#ec9549', grow: 1.06,
      // Under: the ears stay behind her antlers and nose, drawn after her face.
      over: [{ under: true, poly: leftEar }, { under: true, poly: mirror(leftEar) }],
    },
    1: { ink: '#8b5a3c' },
    2: { ink: '#8b5a3c' },
    3: { ink: '#8b5a3c' },
    4: { ink: '#8b5a3c' },
    5: { fill: '#e75742' },
  },
};
