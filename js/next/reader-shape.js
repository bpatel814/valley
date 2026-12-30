// Reader for one unprompted symbol. The reference comparison is independent
// of stroke order, direction and speed. The classifier can also use the path
// of the longest stroke. Neither sees the prompt or stored examples.
import { GLYPHS, UPPER, DIGITS } from '../data/letters.js';
import { flattenPath, bounds, pathLength, resampleCount, smoothPolyline } from '../engine/geom.js';

import {
  HIDDEN,
  OUTPUT,
  LABELS,
  PRINT_HIDDEN,
  PRINT_OUTPUT,
  ORIGINAL as FOLDED_LABELS,
  FIRST as FOLDED_HIDDEN,
  LAST as FOLDED_OUTPUT,
} from './reader-weights.js';

// Additional ways to print a symbol. All shapes are drawn here or in letters.js.
const extra = {
  1: ['M20 40L65 10L65 90', 'M30 28L50 10L50 90', 'M15 60L70 10L70 90'],
  2: ['M18 42C30 -6 83 -2 50 55L16 90L97 86', 'M15 33C44 -2 82 5 63 40Q45 70 17 76Q0 94 88 91'],
  3: ['M22 20Q112 -10 37 50Q133 56 12 88', 'M25 15Q108 -7 34 56C90 27 92 89 20 86'],
  4: ['M35 10Q-10 72 70 48|M58 25L58 90', 'M25 12Q5 99 65 15L65 90', 'M35 10L10 65L73 65|M58 46L58 90'],
  5: [
    'M20 12L15 45C71 20 96 89 10 89|M15 10L80 10',
    'M15 38Q32 0 90 10|M20 10L16 44Q96 78 20 90',
    'M20 10L12 42C70 50 76 78 15 87|M15 12Q50 6 88 10',
  ],
  6: ['M70 10C25 22 15 89 43 89C78 89 76 47 31 70', 'M75 12Q0 17 25 82C41 113 99 45 21 69'],
  7: ['M12 14Q89 -4 60 40L28 90|M10 61L76 61', 'M15 10Q87 4 61 47L40 90'],
  8: ['M62 16C24 -4 20 28 50 50C98 95 8 110 31 70C50 45 84 31 62 16'],
  9: [
    'M66 28C66 0 37 0 37 28C37 56 66 56 66 28Q85 105 15 78',
    'M67 22C32 -5 23 46 49 41C64 40 76 30 65 12Q79 120 14 77',
    'M62 21C62 4 27 4 27 25C27 46 62 46 62 21L61 90',
    'M67 30C66 4 26 3 26 25C26 47 67 47 67 30Q50 90 15 90',
  ],
  A: ['M25 90L51 10L81 90|M35 62L72 62'],
  B: [
    'M20 20L20 90L23 15C85 -10 89 47 21 49C92 34 94 91 15 90',
    'M34 13L34 88|M14 25C52 -8 93 14 51 44C89 52 90 90 21 90',
    'M32 11L32 88|M17 35C44 -18 109 15 55 42Q107 94 17 89',
  ],
  D: ['M20 13L20 90L20 13C85 0 94 95 12 88', 'M30 15L30 90|M10 15C100 -17 100 110 13 88'],
  E: [
    'M80 10L22 10L22 90L80 90|M20 49L65 49',
    'M23 12Q3 125 84 73|M21 13L75 13|M24 50L64 50',
    'M77 10Q-9 25 56 48Q-29 85 76 90',
  ],
  F: [
    'M80 10L22 10L22 90|M20 49L65 49',
    'M24 10L24 90L24 10L75 10|M12 54L75 54',
    'M25 10L25 90L25 10Q120 0 25 23L25 53L65 53',
  ],
  G: ['M79 16C24 -12 -15 99 66 72L66 90|M40 56L83 56', 'M76 17C30 -15 0 91 40 91Q84 90 76 46L36 46'],
  K: ['M20 10L20 90|M80 10L22 50L80 90', 'M16 10L16 90L77 10|M44 53L80 90'],
  L: ['M18 10L18 74Q17 96 80 84'],
  M: ['M20 90L20 10L50 52L80 10L80 90', 'M14 84L21 11L50 65L80 10L83 80'],
  N: [
    'M20 90L20 10L80 90L80 10',
    'M18 10L18 90L18 14L75 90L75 10',
    'M20 90L20 18C30 -8 68 151 80 12',
    'M17 82Q14 -21 42 23L66 88L80 10',
  ],
  P: ['M20 21L20 90L20 12C90 -7 98 50 20 52', 'M20 10L20 90|M12 20C82 -19 98 43 18 63'],
  Q: [
    'M25 45C25 -4 76 -4 76 45C76 94 25 94 25 45|M40 59L80 96',
    'M43 15C0 24 3 84 44 80C86 80 85 9 43 15|M33 60L89 90',
  ],
  R: [
    'M20 21L20 90L20 12C90 -7 98 50 20 52L80 90',
    'M24 90L24 10C92 3 81 48 37 49L85 90',
    'M27 20L27 90|M8 24C68 -10 87 33 43 49L83 90',
    'M26 12L26 89|M12 34Q95 -24 66 35L46 55L80 88',
  ],
  U: ['M10 10Q10 172 90 10', 'M18 10C0 121 76 107 76 10L76 88'],
  V: ['M15 10L49 88L80 10', 'M15 10Q45 94 50 90L82 10', 'M20 10Q20 91 37 89L84 10', 'M23 10Q21 143 85 10'],
  W: ['M14 10L30 90L50 48L70 90L85 10', 'M10 10Q20 137 50 43Q74 145 90 10', 'M10 10L30 90L55 25L67 90L90 10'],
  Y: ['M23 10L50 50|M78 10L25 90'],
  Z: ['M16 10L82 10L16 90L82 90'],
  a: [
    'M66 47C66 30 20 30 20 63C20 98 66 98 66 47L67 85L82 85',
    'M59 20C12 4 4 126 43 67L59 21Q58 92 84 85',
    'M65 21C56 2 10 43 22 81Q35 110 64 19Q57 100 84 82',
    'M18 39Q72 -6 70 85L73 44Q12 35 22 76Q39 106 65 68',
  ],
  b: ['M25 10L25 88C30 25 89 38 67 74Q53 90 25 88', 'M16 80C53 -26 64 13 33 49Q24 114 52 81Q88 44 43 60L78 71'],
  d: [
    'M72 45C55 18 3 73 41 85C71 92 72 40 72 10L72 85',
    'M62 57C26 45 5 124 62 62L62 12Q50 94 83 89',
    'M67 53Q23 40 22 83Q56 111 69 10Q56 80 84 85',
  ],
  e: [
    'M26 59C89 66 62 9 35 43C7 81 39 105 79 69',
    'M11 63C83 41 81 2 43 33C0 63 49 107 89 79',
    'M9 61C76 51 73 -1 42 29C14 57 32 101 83 74',
    'M24 55C77 32 50 6 29 43Q0 81 84 89',
  ],
  f: [
    'M72 13Q30 -1 33 91|M9 48L74 48',
    'M25 77C77 15 61 -17 35 32C2 110 72 106 37 57L83 45',
    'M58 16C9 -7 43 99 18 91|M14 53L64 53',
    'M62 26C43 -1 23 32 46 89|M13 54L64 46',
    'M67 18Q37 -12 23 89|M14 51L62 51',
  ],
  g: [
    'M70 25C70 6 20 6 20 30C20 54 70 54 70 25L70 75Q63 100 28 83',
    'M71 14C12 -8 2 65 45 45Q72 35 71 14C76 79 52 113 25 84Q0 70 73 53',
    'M71 14C24 -8 9 57 55 38L71 14L61 76Q60 101 21 84',
    'M58 20C15 5 24 55 52 40Q66 36 67 17Q71 102 29 83Q8 68 81 37',
  ],
  h: [
    'M20 10L20 90C20 42 69 24 69 82L77 89',
    'M28 10L28 90Q63 35 67 74L80 90',
    'M20 88C57 13 54 4 38 11Q19 16 25 90C51 36 71 51 72 88',
    'M35 17L25 88Q42 30 61 55L84 85',
  ],
  i: [
    'M40 40L40 79L60 88|M40 10L40 13',
    'M15 82Q36 36 39 67Q43 98 70 72|M40 20L40 21',
    'M26 38Q5 99 69 79|M24 10L24 14',
    'M35 41L35 81L50 88|M40 10L40 12',
    'M20 82Q49 47 45 76Q44 104 75 72|M44 13L44 14',
  ],
  j: [
    'M56 35L56 71Q48 90 24 90|M56 11L56 14',
    'M68 38Q48 112 27 84Q18 69 81 47|M68 14L68 17',
    'M53 34L53 90Q41 103 19 87|M53 10L53 12',
  ],
  l: [
    'M33 57C80 -18 30 -1 30 57Q30 99 65 88',
    'M20 88C75 13 48 -18 27 51Q15 103 76 81',
    'M51 10Q34 103 64 81',
    'M30 75C64 6 60 -1 39 21Q14 80 73 86',
  ],
  m: ['M15 33L15 83C20 30 50 5 50 83C54 24 85 15 85 83', 'M13 80C12 27 35 21 32 75C36 31 67 17 57 80Q74 1 84 81'],
  n: ['M22 30L22 89C22 35 70 3 70 80L85 89'],
  p: ['M25 12L25 90L25 15C82 -9 95 58 25 54', 'M34 16L34 90|M34 23C94 2 81 53 34 39'],
  q: [
    'M75 20C13 -3 10 62 49 52Q75 46 75 20L75 90',
    'M74 15C23 -6 11 64 66 35L74 15L74 92L88 74',
    'M66 14C42 3 22 39 42 46Q67 46 66 12L66 84L94 84',
    'M75 15Q30 -7 17 38Q54 75 75 15L75 85L95 71',
    'M64 16Q30 3 22 43Q41 64 64 16L64 85L78 66',
  ],
  r: ['M20 30L20 88Q23 32 70 30', 'M23 12Q12 152 35 54L77 12', 'M16 78L37 23Q12 28 72 23L79 80'],
  t: ['M50 10L50 84L69 90|M22 45L80 45', 'M35 10Q26 112 80 80|M12 39L76 39', 'M23 75Q56 0 43 22L43 87|M22 54L78 54'],
  u: ['M24 30Q0 154 72 30L72 80L89 89', 'M5 66Q56 -3 23 72Q30 103 64 22Q59 99 90 68'],
  y: [
    'M23 13Q21 90 76 18Q68 111 19 86',
    'M16 11Q12 76 63 10Q60 116 18 83Q7 73 87 37',
    'M20 13Q42 81 68 14L47 82Q24 99 15 81',
    'M25 10L49 45L71 10L56 74Q35 107 18 76L83 31',
  ],
  C: ['M74 10C20 19 -9 108 81 81', 'M63 10C7 16 5 110 78 83'],
  H: [
    'M20 10L20 90L20 54L80 54L80 10L80 90',
    'M26 10L26 90|M70 10L70 90|M8 61L86 61',
    'M18 10L18 90L18 54L79 54L79 10L79 90',
  ],
  T: ['M18 10L82 10Q48 10 48 36L48 90', 'M50 10L50 90L50 12L15 12L82 12', 'M24 13L77 13|M51 13Q43 85 55 81'],
  X: ['M22 10L74 90|M18 86L75 10'],
  c: ['M85 10C12 7 -7 90 85 80', 'M78 19C34 -17 -12 120 82 74'],
  s: ['M9 71L53 18C100 73 40 112 20 77'],
  o: ['M51 13C-5 38 43 113 67 69Q84 7 36 38L87 16'],
  v: ['M19 33Q29 112 53 70Q64 13 76 33L95 27', 'M24 13L36 81L74 20L92 21'],
  z: ['M17 16Q91 5 55 49L19 79L81 70|M19 48L78 48'],
};
// Joined paths, overshoots and displaced bars used by the print classifier.
const printForms = {
  A: ['M15 90Q36 -40 62 86L85 95|M4 67L80 54', 'M12 85L52 11L84 84|M7 59L96 59', 'M11 85L43 14L74 89L64 56L14 56'],
  B: ['M23 86L23 16C75 -2 85 47 34 48C96 44 84 98 19 86', 'M20 18L20 88|M11 18Q95 -15 49 44Q112 91 15 88'],
  C: ['M78 10C10 -5 -17 115 78 80'],
  D: ['M19 88L19 12C99 12 89 94 9 88', 'M24 10L24 78|M12 12C93 4 101 75 9 90'],
  E: [
    'M70 11L16 11L16 86L85 86|M7 54L54 47',
    'M87 8Q-8 14 34 55Q-8 98 81 88|M9 53L65 45',
    'M79 8L21 12Q1 107 86 84|M9 54L58 44',
    'M80 10L20 10L20 49L63 49L20 49L20 88L85 88',
  ],
  F: ['M79 13L21 13L21 90|M5 48L58 49', 'M26 90L26 21L80 10|M11 51L65 44'],
  G: [
    'M75 13C7 -1 -4 119 73 77L69 55L39 58',
    'M70 13C9 -9 -13 101 53 91Q85 74 71 48L71 90|M41 53L90 53',
    'M80 17C8 -26 -9 101 42 88Q114 51 41 58',
  ],
  H: ['M24 11L24 93|M77 7L77 86|M6 61L81 46', 'M15 10L15 88Q15 52 42 52L75 52L75 16L75 89'],
  I: [
    'M55 15L50 87|M21 20L74 10|M14 88L85 81',
    'M20 15L72 10L42 15L38 88|M10 89L91 80',
    'M18 12L77 10L41 11L41 90L87 85L15 89',
  ],
  J: [
    'M67 10L67 59Q67 110 13 74',
    'M67 11Q82 128 12 79',
    'M22 14L92 11L62 13L62 64Q63 106 12 76',
    'M15 14L80 14|M69 14L69 76Q55 97 16 84',
    'M74 10C72 94 83 95 13 87',
  ],
  K: [
    'M27 10L27 91|M82 10L10 60L31 50L87 87',
    'M29 10L29 90|M83 10L19 60|M38 45L81 90',
    'M22 90L22 10L22 65L82 10L32 54L89 90',
  ],
  L: ['M20 11L20 88L86 87', 'M23 10L20 87L86 77'],
  M: ['M13 83L22 13L49 46L65 16L87 88', 'M16 86Q23 -32 44 51Q70 -28 80 83', 'M19 89L22 13L50 77L76 10L80 75'],
  N: ['M23 86L23 12L68 75L68 6', 'M25 77Q8 -44 61 74Q82 114 71 10', 'M24 82L24 10L72 87L72 11L75 86'],
  P: ['M27 86L27 19C45 -1 123 17 16 58', 'M31 10L31 89|M9 26C44 -8 114 31 23 50'],
  Q: ['M45 11C12 11 0 89 50 89C104 89 90 10 45 11|M51 68L87 97'],
  R: [
    'M25 90L25 12Q130 -1 31 54L89 85',
    'M25 9L25 85|M9 22Q108 -3 31 58L87 90',
    'M20 10L20 90L20 10Q117 10 23 56L87 84',
  ],
  S: [
    'M75 14Q-18 11 47 47Q116 85 13 89',
    'M76 13C-23 8 58 54 67 57Q92 90 15 88',
    'M74 16C40 -2 -7 26 33 47C110 70 79 103 15 84',
  ],
  T: ['M29 13L86 13|M46 10L46 87', 'M10 16L80 7|M42 9L41 87'],
  U: ['M20 10L20 73Q49 119 76 64L76 10', 'M23 11C-1 124 98 105 70 11'],
  V: ['M12 13L41 87L83 8', 'M15 7Q40 128 80 10', 'M22 19Q28 61 43 90L91 11'],
  W: ['M15 18L28 87L49 32L60 90L85 7', 'M10 10C33 171 46 10 49 43Q57 152 90 12'],
  Y: ['M14 10L52 53L79 11L21 89', 'M11 13Q33 66 57 45L80 11L40 90', 'M20 10L50 53|M80 10L43 90'],
  Z: ['M15 17L72 10L19 90L86 83|M8 58L77 46', 'M20 14L78 10L22 83L89 83|M28 50L66 50', 'M14 16L82 10L20 88L86 76'],
};
const ALSO = {
  1: [
    'M33 30L56 10L56 90L23 90L84 90',
    'M10 45L56 10L56 90L85 90',
    'M24 36L50 10L50 90L68 90',
    'M44 28L50 12|M50 12L50 88',
    'M50 10L50 90',
    'M22 36L50 10L50 90|M24 90L76 90',
    'M15 52L60 10L60 90',
  ],
  2: ['M20 25C30 -5 80 10 66 40L25 85C12 95 10 65 36 74L87 90'],
  3: ['M18 10L75 10L40 47C90 27 96 95 21 90', 'M20 21C70 -4 96 26 32 45C107 39 75 92 18 90'],
  4: ['M22 10L22 60L80 60|M62 10L62 90', 'M44 10L15 62L84 62|M64 33L64 90'],
  6: ['M70 10C26 42 12 86 50 90C88 91 82 33 33 57'],
  7: ['M24 12L78 12L40 88|M35 49L75 49', 'M18 25L18 10L80 10L40 90|M36 50L73 50'],
  8: ['M50 10C18 10 18 50 50 50C82 50 82 10 50 10|M50 50C16 50 16 90 50 90C84 90 84 50 50 50'],
  9: ['M72 34C72 2 24 2 24 34C24 64 66 60 72 34C72 72 48 90 25 88', 'M70 32C70 4 24 4 24 32C24 60 70 60 70 32L30 90'],
  A: ['M16 91L50 10L85 91|M10 60L81 60'],
  B: ['M22 10L22 90|M20 16C72 -6 94 38 32 49C97 30 93 96 20 90'],
  G: ['M77 20C49 -12 16 25 16 55C16 95 65 101 74 58L74 88|M43 56L85 56'],
  H: [
    'M27 10L27 90|M72 10L73 90|M10 51L90 53',
    'M32 10L32 90|M70 13L70 86|M13 66L81 36',
    'M25 12L25 90|M78 20L78 90|M17 60L90 59',
    'M20 10L20 90L29 76Q75 52 77 10L77 90',
    'M14 10L14 88|M14 64L78 51L81 11L81 89',
  ],
  F: ['M29 10L29 90|M11 18L76 18|M11 53L69 53', 'M20 12L20 90|M18 19L80 13|M14 63L59 57'],
  I: ['M50 10Q30 55 50 90', 'M16 12L76 12L50 12L50 88L20 88L84 88', 'M50 22L50 88|M50 6L50 9'],
  J: ['M20 10L80 10|M59 10L59 68C59 92 24 96 18 71'],
  M: ['M20 90L20 10L50 22L80 10L80 90', 'M20 90L20 10L50 43L80 10L80 90', 'M13 90L21 10L50 85L76 10L85 90'],
  R: ['M28 15L28 85|M14 30Q74 -16 70 32Q65 48 35 53L86 90', 'M20 10L20 90|M15 15C85 -12 99 45 20 52L82 90'],
  T: ['M49 10L49 90|M15 20L82 20', 'M45 10L45 70Q45 100 70 82|M24 42L70 42'],
  Y: ['M23 10L50 50L74 10L74 59C74 90 21 93 26 75'],
  Z: ['M24 12L76 12L24 88L76 88|M27 50L73 50'],
};

function smooth(strokes, resolution = 27) {
  const { w, h } = bounds(strokes.flat()),
    step = Math.max(w, h) / resolution;
  return strokes.map((p) =>
    smoothPolyline(resampleCount(p, Math.max(2, Math.min(150, 1 + Math.round(pathLength(p) / step)))), 1)
  );
}

const N = 6,
  D = 4,
  SIZE = D * N * N;
// Soft histogram in a 6 x 6 grid, four unoriented directions per cell.
// Cap dense retraces and pad very narrow letters before stretching.
function feature(strokes, lean = 0) {
  const ink = strokes.map((s) => s.map((q) => ({ x: q.x + lean * q.y, y: q.y })));
  const { x, y, w, h } = bounds(ink.flat());
  const sx = 1 / Math.max(w, 0.29 * h),
    sy = 1 / Math.max(h, 0.5 * w);
  let sum = 0;
  const grid = new Float32Array(SIZE);
  for (let p of ink) {
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i];
      const dx = (b.x - a.x) * sx,
        dy = (b.y - a.y) * sy;
      const len = Math.sqrt(dx * dx + dy * dy);
      if (!len) continue;
      sum += len;
      const ox = ((a.x + b.x) / 2 - x - w / 2) * sx * (N - 1) + (N - 1) / 2;
      const oy = ((a.y + b.y) / 2 - y - h / 2) * sy * (N - 1) + (N - 1) / 2;
      const ix = Math.max(0, Math.min(N - 2, Math.floor(ox))),
        iy = Math.max(0, Math.min(N - 2, Math.floor(oy)));
      const angle = D + (D * Math.atan2(dy, dx)) / Math.PI,
        da = angle % 1,
        u = Math.floor(angle) % D,
        v = (u + 1) % D;
      for (let j = 0; j <= 1; j++)
        for (let k = 0; k <= 1; k++) {
          const mass = len * (k ? ox - ix : 1 - ox + ix) * (j ? oy - iy : 1 - oy + iy);
          const cell = ((iy + j) * N + ix + k) * D;
          grid[cell + u] += mass * (1 - da);
          grid[cell + v] += mass * da;
        }
    }
  }
  let norm = 0;
  for (let i = 0; i < SIZE; i++) {
    const weight = Math.min(grid[i], 0.3);
    grid[i] = Math.sqrt(weight);
    norm += weight;
  }
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < SIZE; i++) grid[i] /= norm;
  return { grid, length: sum, lean, ink };
}

let letters, numbers;
function models(nums) {
  const list = [];
  for (const char of nums ? DIGITS : UPPER) {
    const glyph = GLYPHS[char];
    const add = (paths, small = false) => {
      const p = smooth(paths.map(flattenPath));
      list.push({ char, small, backwards: false, ...feature(p) });
      if (!small && !'AHIMOTUVWXY08'.includes(char)) {
        list.push({ char, small, backwards: true, ...feature(p.map((s) => s.map((q) => ({ x: -q.x, y: q.y })))) });
      }
    };
    add(glyph.strokes);
    for (const d of printForms[char] || []) add(d.split('|'));
    for (const p of extra[char] || []) add(p.split('|'));
    for (const p of extra[char.toLowerCase()] || []) if (!nums) add(p.split('|'), true);
    for (const g of glyph.recognitionVariants || []) add(g.strokes);
    for (const d of ALSO[char] || []) add(d.split('|'));
    if (!nums && 'ABDEFGHIJKMNPQRTUY'.includes(char)) add(GLYPHS[char.toLowerCase()].strokes, true);
  }
  return list;
}

// A high or low crossbar still has to be a bar. A shallow V between
// the uprights could be M. Keep the ordinary close-pair test for that.
function hasBar(strokes) {
  if (strokes.length !== 2 && strokes.length !== 3) return false;
  const { w, h } = bounds(strokes.flat());
  return strokes.some((path) => {
    const a = path[0], b = path.at(-1), dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) < 0.18 * w || Math.abs(dy) > Math.min(0.18 * h, 0.45 * Math.abs(dx))) return false;
    return path.every((p) => Math.abs((p.y - a.y) * dx - (p.x - a.x) * dy) <= 0.085 * h * Math.abs(dx));
  });
}

let barred;
function rank(strokes, nums = false) {
  let list = nums ? (numbers ||= models(true)) : (letters ||= models(false));
  if (!nums && hasBar(strokes)) {
    barred ||= [
      ['A', 'M50 10L15 90|M50 10L85 90|M40 32L60 32'],
      ['A', 'M50 10L15 90|M50 10L85 90|M21 76L79 76'],
      ['H', 'M20 10L20 90|M80 10L80 90|M20 32L80 32'],
      ['H', 'M20 10L20 90|M80 10L80 90|M20 74L80 74'],
    ].map(([char, d]) => ({ char, small: false, backwards: false, ...feature(smooth(d.split('|').map(flattenPath))) }));
    list = list.concat(barred);
  }
  const p = strokes,
    best = new Map();
  for (const lean of [0, 0.18, -0.18, 0.36, -0.36]) {
    const q = feature(p, lean);
    for (const model of list) {
      let match = 0;
      for (let i = 0; i < SIZE; i++) match += q.grid[i] * model.grid[i];
      const ratio = q.length / model.length;
      const score =
        20 * (1 - match) +
        Math.abs(lean) * 1 +
        (model.small ? 0.14 : model.backwards ? 0.6 : 0) +
        Math.max(0, 0.85 - ratio, ratio - 1.45) * 3;
      if (score < (best.get(model.char)?.score ?? Infinity))
        best.set(model.char, { char: model.char, score, ratio, model, q });
    }
  }
  return [...best.values()].sort((a, b) => a.score - b.score);
}

function normalized(strokes) {
  const { x, y, w, h } = bounds(strokes.flat());
  const sx = 0.68 / Math.max(w, 0.25 * h),
    sy = 1 / Math.max(h, 0.5 * w);
  const points = [];
  for (let part = 0; part < strokes.length; part++) {
    const s = strokes[part],
      n = s.map((q) => ({ x: (q.x - x - w / 2) * sx, y: (q.y - y - h / 2) * sy }));
    const p = resampleCount(n, Math.max(2, Math.round(pathLength(n) * 15)));
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)],
        b = p[Math.min(p.length - 1, i + 1)];
      const l = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      points.push({ ...p[i], part, dx: (b.x - a.x) / l, dy: (b.y - a.y) / l });
    }
  }
  return points;
}
function distance(a, b) {
  let s = 0,
    n = 0,
    parts = [],
    bare = [],
    far = 0;
  for (let p of a) {
    let best = 1;
    for (let q of b) {
      const turn = p.dx * q.dy - q.dx * p.dy;
      const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + 0.016 * turn * turn;
      if (d < best) best = d;
    }
    best = Math.sqrt(best);
    s += best;
    far = Math.max(far, best);
    n++;
    parts[p.part] = (parts[p.part] || 0) + 1;
    if (best > 0.175) bare[p.part] = (bare[p.part] || 0) + 1;
  }
  return { mean: s / n, far, gap: Math.max(...parts.map((k, i) => (bare[i] || 0) / k)) };
}
function coverage(r) {
  let a = normalized(r.q.ink),
    b = normalized(r.model.ink);
  let seen = distance(a, b),
    needed = distance(b, a);
  return { ink: seen.mean, line: needed.mean, stray: seen.gap, lack: needed.gap, fari: seen.far, farl: needed.far };
}

function trace(ink) {
  const { x, y, w, h } = bounds(ink.flat()),
    cx = x + w / 2,
    cy = y + h / 2;
  const s = ink.reduce((a, b) => (pathLength(a) > pathLength(b) ? a : b));
  const t = resampleCount(s, 16),
    p = [];
  for (const q of t) p.push(((q.x - cx) / Math.max(0.32 * h, w)) * 2, ((q.y - cy) / Math.max(0.42 * w, h)) * 2);
  return p;
}

// A dense zigzag can cover all the bars of E or M. Look at the actual
// trajectory before smoothing it, including doubled-back corners.
function tangled(s, size) {
  if (s.length < 6) return false;
  const stride = 0.07 * size;
  const points = [s[0]];
  for (let i = 1; i < s.length; i++) {
    const dx = s[i].x - points.at(-1).x,
      dy = s[i].y - points.at(-1).y;
    if (dx * dx + dy * dy > stride * stride) points.push(s[i]);
  }
  let hairpins = 0,
    corners = 0;
  for (let i = 2; i < points.length; i++) {
    const a = points[i - 2],
      b = points[i - 1],
      c = points[i];
    const x = b.x - a.x,
      y = b.y - a.y,
      u = c.x - b.x,
      v = c.y - b.y;
    const cos = (x * u + y * v) / Math.sqrt((x * x + y * y) * (u * u + v * v));
    if (cos < -0.66) hairpins++;
    if (cos < 0.05) corners++;
  }
  return hairpins >= 5 || corners >= 7 || (hairpins >= 2 && corners >= 5);
}

// Reject a box drawn round an empty answer.
function rectangular(paths) {
  const { x, y, w, h } = bounds(paths.flat());
  let corners = 0,
    edges = 0;
  for (const path of paths)
    for (const p of path) {
      const u = (p.x - x) / w,
        v = (p.y - y) / h;
      const side = u < 0.06 || u > 0.94,
        edge = v < 0.06 || v > 0.94;
      if (!side && !edge) return false;
      if (side && v > 0.3 && v < 0.7) edges |= u < 0.5 ? 1 : 2;
      if (edge && u > 0.3 && u < 0.7) edges |= v < 0.5 ? 4 : 8;
      if (side && edge) corners |= 1 << ((u > 0.5 ? 1 : 0) + (v > 0.5 ? 2 : 0));
    }
  return corners === 15 && edges === 15;
}

// The isolated stem and leg of R are much nearer to an incomplete R
// than a complete H. Only veto a close match to an incomplete form
// when the whole-symbol match is weak, so a plain F can still be F.
let incompleteLetters, incompleteDigits;
function missingPart(q, nums) {
  const collect = (keys) =>
    keys.flatMap((c) => {
      const parts = GLYPHS[c].strokes;
      if (parts.length < 2) return [];
      return parts.map((_, i) => feature(smooth(parts.filter((_, j) => j !== i).map(flattenPath))));
    });
  const list = nums ? (incompleteDigits ||= collect(DIGITS)) : (incompleteLetters ||= collect(UPPER));
  return list.some((form) => difference(q, form) < 0.65);
}

// A plausible label cannot excuse a missing part. Compare the whole shape
// with its own unfinished versions. Conversely check if deleting a mark
// recovers a much better complete version: a cross-out is not a repair.
function difference(a, b) {
  let sum = 0;
  for (let i = 0; i < SIZE; i++) sum += a.grid[i] * b.grid[i];
  return 20 * (1 - sum);
}
function unfinished(r) {
  const { q, model, ratio } = r;
  if (model.ink.length < 2 || ratio > 0.95) return false;
  const whole = difference(q, model);
  model.partial ||= model.ink.map((_, i) => feature(model.ink.filter((p, j) => i !== j)));
  return model.partial.some((form) => difference(q, form) < Math.min(3.5, whole - 1));
}
function extraStroke(r, paths, forms) {
  // A substantial mark may be distant from every stroke even where
  // a densely drawn letter keeps the average distance low.
  if (paths.length < 2 || r.score < 1.35) return false;
  const same = forms.filter((m) => m.char === r.char);
  const full = forms === letters && bounds(paths.flat());
  for (let i = 0; i < paths.length; i++) {
    const less = feature(paths.filter((_, k) => k !== i));
    // A diagonal through a complete letter may suggest a different letter.
    // Require a long straight slash and a close match after lifting it.
    if (full && r.score > 2.2) {
      const s = paths[i],
        x = Math.abs(s.at(-1).x - s[0].x),
        y = Math.abs(s.at(-1).y - s[0].y);
      if (x > 0.53 * full.w && y > 0.53 * full.h && Math.hypot(x, y) > 0.93 * pathLength(s)) {
        for (const model of forms) {
          if (!model.small && difference(less, model) < 1.2) return true;
        }
      }
    }
    for (const model of same) {
      if (less.length < 0.82 * model.length || less.length > 1.25 * model.length) continue;
      if (difference(less, model) < Math.min(2.75, r.score - 1.2)) return true;
    }
  }
  return false;
}

// Votes are in logit units, with a mild prior for forward writing.
// The longest stroke is supporting evidence only. Most of the input
// describes the whole undirected shape, including retraced lines.
function layer(input, weights) {
  weights.bytes ||= Int8Array.from(atob(weights.data), (c) => c.charCodeAt(0));
  const out = new Float32Array(weights.scale.length);
  for (let row = 0, k = 0; row < out.length; row++) {
    let sum = 0;
    for (let i = 0; i < input.length; i++) sum += input[i] * weights.bytes[k++];
    out[row] = (sum + weights.bytes[k++]) * weights.scale[row];
  }
  return out;
}

// In addition to local line direction, record stroke ends and changes of
// direction on two 4 x 4 grids. Weight each bend by 1 - cos(turn).
function detail(q) {
  const { x, y, w, h } = bounds(q.ink.flat());
  const sx = 1 / Math.max(w, 0.29 * h),
    sy = 1 / Math.max(h, 0.5 * w);
  const values = Array.from(q.grid, (v) => 10 * v);
  const ends = new Float32Array(16),
    bends = new Float32Array(16);
  function add(grid, p, weight) {
    const u = (p.x - x - w / 2) * sx * 3 + 1.5,
      v = (p.y - y - h / 2) * sy * 3 + 1.5;
    const i = Math.max(0, Math.min(2, Math.floor(u))),
      j = Math.max(0, Math.min(2, Math.floor(v)));
    const a = u - i,
      b = v - j,
      k = i + j * 4;
    grid[k] += weight * (1 - a) * (1 - b);
    grid[k + 1] += weight * a * (1 - b);
    grid[k + 4] += weight * (1 - a) * b;
    grid[k + 5] += weight * a * b;
  }
  for (const s of q.ink) {
    add(ends, s[0], 1);
    add(ends, s.at(-1), 1);
    const p = s.map((z) => ({ x: (z.x - x) * sx, y: (z.y - y) * sy }));
    const segment = resampleCount(p, Math.min(80, Math.max(2, Math.round(pathLength(p) * 9))));
    for (let i = 1; i < segment.length - 1; i++) {
      const a = segment[i - 1],
        b = segment[i],
        c = segment[i + 1];
      const dot = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y);
      const len = Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(c.x - b.x, c.y - b.y);
      if (len) add(bends, { x: x + b.x / sx, y: y + b.y / sy }, 1 - dot / len);
    }
  }
  values.push(...ends, ...bends, Math.min(2, w / h) - 0.75, q.length / 4 - 0.75, (q.ink.length - 3) / 4);
  for (const z of trace(q.ink)) values.push(z * 0.85);
  return values;
}

function penFeatures(q) {
  const { w, h } = bounds(q.ink.flat());
  const input = Array.from(q.grid, (x) => 10 * x);
  input.push(Math.min(2, w / h) - 0.75, q.length / 4 - 0.75, (q.ink.length - 3) / 4);
  for (const v of trace(q.ink)) input.push(v * 0.65);
  return input;
}

function votes(input, labels, hiddenWeights, outputWeights, reversePenalty = 3.3, flipped = false) {
  const hidden = layer(input, hiddenWeights);
  const values = layer(
    hidden.map((x) => Math.max(0, x)),
    outputWeights
  );
  const result = new Map();
  result.small = new Map();
  for (let i = 0; i < labels.length; i++) {
    if (flipped && /[a-z]/.test(labels[i])) continue;
    const c = labels[i].at(-1).toUpperCase();
    const inverted = flipped && !'AHIMOTUVWXY08'.includes(c);
    const backwards = labels[i].startsWith('~') !== inverted;
    const value = values[i] - (backwards ? reversePenalty : 0);
    if (/[a-z]/.test(labels[i])) result.small.set(c, value);
    if (value > (result.get(c) ?? -Infinity)) result.set(c, value);
  }
  return result;
}

// A second pass directly over a letter can turn D into B. Compare each
// stroke in page coordinates, never two independently centered symbols.
function overlaid(strokes, size) {
  const cut = strokes.length / 2;
  for (let i = 0; i < cut; i++) {
    const a = resampleCount(strokes[i], 16);
    const b = resampleCount(strokes[i + cut], 16);
    let total = 0;
    for (let j = 0; j < a.length; j++) {
      const d = Math.hypot(a[j].x - b[j].x, a[j].y - b[j].y);
      if (d > 0.15 * size) return false;
      total += d;
    }
    if (total > 0.095 * size * a.length) return false;
  }
  return true;
}

export function identify(strokes, nums) {
  if (!strokes.length || strokes.length > 7) return null;
  const { w, h } = bounds(strokes.flat());
  if (h < 4 || w > 2.5 * h || strokes.reduce((n, p) => n + pathLength(p), 0) > 6.4 * Math.max(w, h)) return null;
  if (strokes.some((s) => tangled(s, Math.max(w, h)))) return null;
  if (!nums && strokes.length % 2 === 0 && overlaid(strokes, Math.max(w, h))) {
    // Every point is accounted for and each half must pass independently.
    const a = identify(strokes.slice(0, strokes.length / 2), false);
    const b = identify(strokes.slice(strokes.length / 2), false);
    if (a && b && !a.second && !b.second && a.first.char === b.first.char && a.first.backwards === b.first.backwards)
      return a;
    return null;
  }

  const p = smooth(strokes, nums ? 27 : 20);
  if (w >= 0.4 * h && rectangular(p)) return null;
  if (p.length === 1 && w < 0.5 * h && pathLength(p[0]) < (nums ? 1.19 : 1.25) * h) {
    const path = p[0];
    const a = path[0],
      b = path.at(-1);
    const span = Math.abs(b.y - a.y);
    if (
      span > (nums ? 0.94 : 0.9) * h &&
      path.every((q) => Math.abs((q.x - a.x) * (b.y - a.y) - (q.y - a.y) * (b.x - a.x)) < (nums ? 0.105 : 0.13) * h * h)
    ) {
      return { first: { char: nums ? '1' : 'I', backwards: false }, second: null };
    }
  }
  const desc = feature(p);
  const input = penFeatures(desc);
  const predictions = votes(input, LABELS, HIDDEN, OUTPUT);
  // One model separates upper/lower forms, the other pools both cases.
  // Both were made entirely from synthetic variations of game paths.
  const secondPass = votes(input, FOLDED_LABELS, FOLDED_HIDDEN, FOLDED_OUTPUT);
  const likelySmall = new Set([...predictions].filter(([k, v]) => predictions.small.get(k) === v).map(([k]) => k));
  for (const [c, v] of predictions) predictions.set(c, (v + secondPass.get(c)) / 2);
  const prior = nums ? predictions : new Map(predictions);
  if (!nums) {
    // Check print in both directions with the same network. A reflected
    // lowercase letter can be a different letter, e.g. b and d.
    const direct = votes(detail(desc), LABELS, PRINT_HIDDEN, PRINT_OUTPUT, 1.6);
    const reflection = feature(p.map((s) => s.map((q) => ({ x: -q.x, y: q.y }))));
    const flipped = votes(detail(reflection), LABELS, PRINT_HIDDEN, PRINT_OUTPUT, 1.6, true);
    for (const [c, v] of prior) {
      const b = direct.get(c);
      predictions.set(c, v * 0.4 + b * 0.35 + 0.25 * (likelySmall.has(c) ? b : flipped.get(c)));
    }
  }
  const ranked = rank(p, nums);
  for (const r of ranked) {
    r.total = 3 * r.score - predictions.get(r.char);
    r.backwards = r.model.backwards;
  }
  ranked.sort((a, b) => a.total - b.total);
  const [first, second] = ranked;
  const priorGap = 3 * (second.score - first.score) + prior.get(first.char) - prior.get(second.char);
  const gap = second.total - first.total;

  const { ink, line, lack, stray, fari, farl } = coverage(first);

  const lower = likelySmall.has(first.char);
  // Calibrated on the development writers only. These combined scores
  // have different units from the legacy guide's HAND distances. A weak
  // lowercase form needs more separation before it can count by itself.
  const print = !nums && !lower && !first.model.small && !first.backwards;
  const consistent =
    print &&
    first.score < 6.5 &&
    first.score < second.score &&
    predictions.get(first.char) > predictions.get(second.char);
  // Ask when case and shape disagree or the shape fit is weak. An exact
  // drawing keeps its own margin even if its pen order suggests another case.
  const uncertain = first.score > 5 || first.model.small !== lower;
  const margin = nums ? 4 : first.score < 1 ? 1.8 : first.model.small && lower ? 13 : uncertain ? 3 : consistent ? 1 : 1.75;
  // Allow displaced ends on strong print matches. A stray vertical
  // through X is a scribble even when all four tips line up.
  const displaced = (print || (!nums && first.backwards && !lower)) && gap > 2 && first.char !== 'X';
  const other = Math.max(...(nums ? UPPER : DIGITS).map((c) => predictions.get(c))) - predictions.get(first.char);
  if (
    first.score > (nums ? 8 : 8.2) ||
    first.ratio < (displaced ? 0.55 : 0.61) ||
    first.ratio > (displaced ? 1.67 : 1.55) ||
    ink > 0.118 ||
    line > 0.125 ||
    stray > (displaced ? 0.46 : 0.32) ||
    lack > 0.34 ||
    fari > (displaced ? 0.5 : 0.44) ||
    farl > 0.42 ||
    (other > (nums || (first.score < 4 && !lower) ? 4 : 3) &&
      first.score > 1.4 &&
      !(
        'O0'.includes(first.char) &&
        first.score < 3.6 &&
        strokes.length === 1 &&
        Math.hypot(p[0].at(-1).x - p[0][0].x, p[0].at(-1).y - p[0][0].y) < 0.32 * Math.max(w, h)
      ))
  )
    return null;
  if (first.score > 3 && first.ratio > 1.25 && ink > 0.085 && (!displaced || p.length === 1)) return null;
  // A single shaky stroke can have many fine wiggles. Count only turns
  // through more than a right angle at the scale of a letter part.
  if (!nums && first.score > 3 && p.length === 1) {
    if (first.model.small && other > 0) return null;
    const stroke = resampleCount(p[0], Math.max(3, Math.round(pathLength(p[0]) / (0.17 * Math.max(w, h)))));
    let turns = 0;
    for (let i = 2; i < stroke.length; i++) {
      const a = stroke[i - 2],
        b = stroke[i - 1],
        c = stroke[i];
      if ((a.x - b.x) * (c.x - b.x) + (a.y - b.y) * (c.y - b.y) > 0) turns++;
    }
    if (gap < 16 && turns >= 3 && ink > 0.075) return null;
  }
  if (first.score > 1.6 && missingPart(desc, nums)) return null;
  if (unfinished(first) || (first.score > 1.6 && extraStroke(first, p, nums ? numbers : letters))) return null;
  // Two joined lowercase arches can be either printed M or cursive n.
  if (!nums && first.char === 'M' && p.length === 1 && first.score > 1 && (first.model.small || lower)) {
    return { first, second: ranked.find((r) => r.char === 'N'), canResolve: false };
  }
  // Without a visible upturn, J and a backwards L can be the same stroke.
  if (!nums && first.char === 'J' && second.char === 'L' && p.length === 1) {
    const a = p[0][0],
      b = p[0].at(-1);
    const box = bounds(p[0]);
    const hook = box.y + box.h - Math.max(a.y, b.y);
    if (hook < 0.13 * h && gap < 12) return { first, second, canResolve: false };
  }
  // Don't let the print network settle a close pair if both geometry
  // and the original classifiers favor the other reading (e.g. H/M).
  const disputed =
    !nums && p.length > 1 && first.score < 4.5 && second.score < 4.5 && priorGap < 0 && first.score > second.score;
  if (!disputed && gap >= margin) return { first, second: null };
  const canResolve =
    !nums &&
    (gap < 2 || (disputed && Math.abs(priorGap) < 2)) &&
    !lower &&
    !first.model.small &&
    second.score < 6 &&
    coverage(second).lack < 0.3 &&
    !unfinished(second) &&
    !extraStroke(second, p, letters);
  return { first, second, canResolve };
}
