// Ice cream card picture: stickers/draw_icecream (480x480). Numbers are fractions of it.
// Guide strokes: 0 scoop, 1 cone, 2 and 3 waffle lines (her own lines).
export default {
  art: 'stickers/draw_icecream',
  parts: {
    // The painted scoop's scalloped bottom would sit as a second line above her
    // flat one; it fades into plain pink there.
    0: { from: [.198, .067, .80, .52], fill: '#fcb2c9', grow: 1.18, inside: { fade: [.445, .405] } },
    // The painted scoop hangs over the cone's top; only the cone below it shows.
    1: { from: [.285, .46, .715, .933], fill: '#fbc78b', grow: 1.1, inside: { fade: [.53, .575] } },
    2: { ink: '#d08a55' },
    3: { ink: '#d08a55' },
  },
};
