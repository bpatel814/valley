// Unicorn: the drawing frame's painted head, models/draw_unicorn (480x480),
// which matches what she draws (a head, horn, two ears, a mane) better than
// the standing unicorn sticker. Numbers are fractions of it.
// Guide strokes: 0 head, 1 horn, 2 ear on her left, 3 ear on her right,
// 4 mane. The horn, ears and mane are open strokes; `close` shuts each one
// so it takes its own painted part. Any of them she leaves out comes back
// as a painted piece. The painted horn is cut out of the head, so a horn she
// draws is never doubled.
const horn = [[.64, .112], [.662, .128], [.664, .17], [.658, .215], [.662, .26], [.668, .30], [.66, .34], [.638, .372], [.6, .388],
  [.56, .382], [.53, .36], [.518, .325], [.528, .29], [.548, .24], [.575, .19], [.6, .15], [.622, .122]];
const leftEar = [[.183, .3], [.195, .262], [.222, .238], [.255, .232], [.295, .242], [.33, .262], [.347, .282], [.366, .33],
  [.373, .39], [.373, .44], [.33, .455], [.27, .462], [.225, .456], [.196, .425], [.183, .36]];
const rightEar = [[.757, .29], [.775, .26], [.8, .243], [.835, .233], [.87, .24], [.9, .262], [.917, .3], [.917, .35], [.906, .395],
  [.886, .425], [.86, .44], [.82, .43], [.79, .4], [.77, .36], [.758, .32]];
const mane = [[.175, .46], [.206, .437], [.26, .45], [.316, .47], [.3, .52], [.29, .62], [.292, .73], [.31, .79], [.347, .835],
  [.3, .862], [.25, .867], [.163, .85], [.1, .814], [.068, .75], [.068, .69], [.095, .654], [.125, .66], [.135, .69], [.14, .62], [.145, .53]];
// The head less the painted horn: a keyhole from the top edge, the hole
// turning against the outside so it stays out under the nonzero rule.
const noHorn = [[0, 0], [horn[0][0], 0], ...horn.slice().reverse(), horn[0], [horn[0][0], 0], [1, 0], [1, 1], [0, 1]];

export default {
  art: 'models/draw_unicorn',
  parts: {
    0: {
      from: [.27, .27, .84, .875], fill: '#fcf6ed', grow: 1.05,
      inside: { poly: noHorn },
      over: [
        { unless: [1], poly: horn },
        { unless: [2], poly: leftEar },
        { unless: [3], poly: rightEar },
        { unless: [4], poly: mane },
      ],
    },
    1: { close: true, from: [.518, .112, .668, .388], fill: '#d3a5f4', grow: 1.06, inside: { poly: horn } },
    2: { close: true, from: [.183, .232, .373, .462], fill: '#fcf5ee', grow: 1.06, inside: { poly: leftEar } },
    3: { close: true, from: [.757, .233, .917, .44], fill: '#fcf5ee', grow: 1.06, inside: { poly: rightEar } },
    4: { close: true, from: [.068, .437, .347, .867], fill: '#a8dca0', grow: 1.04, inside: { poly: mane } },
  },
};
