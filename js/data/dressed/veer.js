// Veer, her real cousin: his own card painting, stickers/draw_veer (480x480).
// Numbers are fractions of it.
// Guide strokes: 0 round head, 1 body, 2-3 arms, 4-5 legs (lines).
// Her round head takes his painted face; his hair and ears sit on top of her
// line, like his painting. keep 1.15: his face is never stretched more than
// a little, however oval she draws the head (the rest of her shape is skin). Her stick body stays her own
// lines, in his green shirt and blue shorts.
const hair = [[.256, .320], [.256, .307], [.257, .293], [.261, .281], [.249, .265], [.248, .250], [.252, .236], [.259, .224], [.270, .213], [.280, .203], [.290, .193], [.304, .186], [.303, .169], [.300, .150], [.301, .132], [.326, .136], [.347, .139], [.361, .135], [.374, .133], [.385, .128], [.398, .125], [.394, .092], [.402, .076], [.420, .087], [.435, .090], [.449, .093], [.461, .092], [.474, .092], [.486, .090], [.498, .091], [.510, .070], [.523, .068], [.537, .067], [.550, .067], [.563, .071], [.575, .077], [.587, .082], [.598, .090], [.608, .099], [.616, .112], [.638, .098], [.652, .102], [.662, .111], [.671, .121], [.676, .136], [.681, .149], [.707, .143], [.717, .152], [.721, .167], [.716, .186], [.714, .202], [.725, .210], [.736, .219], [.743, .230], [.750, .242], [.751, .255], [.748, .269], [.734, .284], [.736, .296], [.735, .308], [.731, .320], [.722, .345], [.712, .362], [.684, .345], [.674, .290], [.630, .255], [.565, .243], [.505, .258], [.462, .285], [.405, .270], [.360, .300], [.345, .340], [.322, .390], [.280, .385], [.258, .345]];
const leftEar = [[.350, .375], [.322, .375], [.290, .385], [.284, .420], [.293, .448], [.322, .470], [.356, .465]];
const rightEar = [[.676, .345], [.705, .343], [.735, .352], [.745, .390], [.725, .437], [.690, .455], [.672, .450]];

export default {
  art: 'stickers/draw_veer',
  parts: {
    0: {
      from: [.342, .153, .683, .494], fill: '#fcc092', grow: 1.07, keep: 1.15,
      // Nothing below his chin: a long head shows skin there, not his collar.
      inside: { rect: [0, 0, 1, .5] },
      over: [{ poly: hair }, { poly: leftEar }, { poly: rightEar }],
    },
    1: { ink: '#5fbf98' },
    2: { ink: '#5fbf98' },
    3: { ink: '#5fbf98' },
    4: { ink: '#4a8fd8' },
    5: { ink: '#4a8fd8' },
  },
};
