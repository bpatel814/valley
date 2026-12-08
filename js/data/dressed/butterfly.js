// Butterfly card picture: stickers/draw_butterfly (480x480). Numbers are fractions of it.
// Guide strokes: 0 left wing, 1 right wing (open: `close` shuts each along the
// body), 2 body line, 3 left antenna, 4 right antenna.
// Each wing takes only its own painted wing; the painted head and body (with
// its face) ride on her body line instead, sized by how long she drew it.

// The painted head (an oval) and the segmented body under it, outline included.
const head = Array.from({ length: 13 }, (_, i) => {
  const a = (-90 + i * 12.5) * Math.PI / 180; // top, round the right side to the body
  return [+(0.5 + Math.cos(a) * .132).toFixed(3), +(0.437 + Math.sin(a) * .112).toFixed(3)];
});
const mirror = poly => poly.map(([x, y]) => [+(1 - x).toFixed(3), y]).reverse();
const rightHalf = [...head, [.568, .56], [.571, .62], [.571, .70], [.56, .725], [.545, .76], [.525, .788], [.5, .797]];
const body = [...rightHalf, ...mirror(rightHalf).slice(1)];
// Antenna on her left: the stalk from the head top and its round tip.
const feeler = [[.346, .218], [.352, .196], [.367, .183], [.388, .179], [.408, .186], [.42, .2], [.432, .222],
  [.448, .244], [.462, .272], [.472, .305], [.478, .336], [.458, .34], [.452, .31], [.441, .28], [.428, .258],
  [.414, .246], [.398, .254], [.378, .257], [.36, .25], [.349, .236]];
// Her wing paints everything of the picture on its side except the head and body.
const leftWing = [[0, 0], [.4, 0], ...mirror(head).reverse(),
  [.432, .56], [.429, .62], [.429, .70], [.44, .725], [.455, .76], [.475, .788], [.48, 1], [0, 1]];

export default {
  art: 'stickers/draw_butterfly',
  parts: {
    0: {
      close: true, from: [.065, .245, .5, .79], fill: '#d0bcfa', grow: 1.04, inside: { poly: leftWing },
      // Wings alone (the first step): the painted body joins them where her wing ends.
      over: [{ unless: [2], poly: body }, { unless: [2, 3], poly: feeler }, { unless: [2, 4], poly: mirror(feeler) }],
    },
    1: { close: true, from: [.5, .245, .935, .79], fill: '#d0bcfa', grow: 1.04, inside: { poly: mirror(leftWing) } },
    // A line has no width, so a thin sliver of the picture sizes the head and
    // body by her line's length alone (keep 1: never squashed).
    2: {
      from: [.495, .33, .505, .79], grow: 1, keep: 1, ink: '#4c2b1e',
      over: [{ poly: body }, { unless: [3], poly: feeler }, { unless: [4], poly: mirror(feeler) }],
    },
    3: { ink: '#4c2b1e' },
    4: { ink: '#4c2b1e' },
  },
};
