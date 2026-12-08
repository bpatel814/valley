// House card picture: stickers/draw_house (480x480). Numbers are fractions of it.
// Guide strokes: 0 roof, 1 walls, 2 door, 3 window. Roof, walls and door are
// open strokes; `close` lets the line between her two ends close each one.
export default {
  art: 'stickers/draw_house',
  parts: {
    0: { close: true, from: [.08, .09, .93, .49], fill: '#fb8fae', grow: 1.04 },
    // Plain painted wall only: her own door and window go on it.
    1: { close: true, from: [.19, .78, .36, .87], fill: '#fbc79f', grow: 1.0 },
    2: { close: true, from: [.52, .575, .715, .925], fill: '#cfa6f5', grow: 1.06 },
    3: { from: [.225, .58, .425, .775], fill: '#93d1f7', grow: 1.06 },
  },
};
