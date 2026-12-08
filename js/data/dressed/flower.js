// Flower card picture: stickers/draw_flower (480x480). Numbers are fractions of it.
// Guide strokes: 0 petals, 1 round centre, 2 stem, 3 left leaf, 4 right leaf.
export default {
  art: 'stickers/draw_flower',
  parts: {
    // The inside of one painted petal, soft shading and all, fills her petals:
    // her petals rarely match the card's five, so their outlines stay hers.
    0: { from: [.42, .10, .58, .255], fill: '#fba6bf', grow: 1.0 },
    1: { from: [.385, .28, .62, .52], fill: '#fbe07e', grow: 1.15 },
    2: { ink: '#6dbb78' },
    3: { from: [.25, .665, .465, .855], fill: '#b2e8b2', grow: 1.08 },
    4: { from: [.535, .665, .75, .855], fill: '#b2e8b2', grow: 1.08 },
  },
};
