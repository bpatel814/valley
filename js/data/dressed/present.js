// Present card picture: christmas/gift-closed (359x360). Numbers are fractions of it.
// Guide strokes: 0 box, 1 upright ribbon, 2 crossing ribbon, 3 bow.
// There is one upright ribbon, whether or not she draws hers. The painted one
// on the box's front is covered with the box's own red (taken from just right
// of it), and the painted ribbon is laid along her own ribbon line (under it)
// wherever she drew it, or back in the middle if she left it out. Only a
// short end, fading out under the knot, stays in the middle of the lid.
const FRONT_RIBBON = [[.387,.597],[.56,.597],[.56,.952],[.387,.952]];
const LID_RIBBON = [[.387,.42],[.556,.42],[.556,.572],[.387,.572]];
const LID_EDGE = [[.387,.57],[.556,.57],[.556,.6],[.387,.6]];
// The painted ribbon below the knot, side edges included.
const RIBBON = [[.386,.41],[.553,.41],[.553,.955],[.386,.955]];
export default {
  art: 'christmas/gift-closed',
  parts: {
    0: {
      from: [.04, .30, .97, .985], fill: '#e0524d', grow: 1.04,
      over: [
        { clip: true, shift: [.19, 0], poly: FRONT_RIBBON },
        { clip: true, shift: [.19, .25], poly: LID_RIBBON, fade: [.42, .48] },
        { clip: true, shift: [-.19, 0], poly: LID_EDGE },
        { unless: [1], poly: [[.387,.40],[.556,.40],[.556,.957],[.387,.957]] },
        // The painted bow sits on her box until she draws her own.
        { unless: [3], poly: [[.13,.30],[.13,.20],[.2,.07],[.3,.035],[.4,.07],[.47,.16],[.53,.16],[.6,.07],[.72,.035],[.83,.06],[.885,.16],[.875,.28],[.8,.33],[.62,.335],[.56,.37],[.44,.37],[.38,.335],[.2,.335]] },
      ],
    },
    // Her ribbon line carries the painted ribbon, sized by how long she drew it:
    // the `from` spans the box's height and the grow matches the box's (her
    // line runs top to bottom of a box grown 1.04), so a ribbon drawn where the
    // guide shows lands exactly on the painted one.
    1: { ink: '#3f9e92', from: [.387, .30, .554, .985], grow: 1.087, over: [{ behind: true, poly: RIBBON }] },
    2: { ink: '#3f9e92' },
    3: { from: [.13, .035, .885, .40], fill: '#5bb3a6', grow: 1.06 },
  },
};
