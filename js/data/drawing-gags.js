// Funny endings for Draw along (Dec 10). Her dad, on the sock gag in name writing:
// "That is hilarious. That is an amazing way to get her to draw." So a clean finish
// brings one short silly thing that someone she loves does WITH the thing she drew:
// her own drawing is what they wear, hold, stir or chase. Then it is over.
//
// Pure data. The stage that plays these is js/world/drawing-gag.js; who earns one and
// which one comes is js/state/drawing-gags.js. Every picture is a painting from
// assets/art/final; nothing here is drawn in code. Her drawing is placed on a person
// at a "spot": [centre x, centre y, box width, box height, turn in degrees], all as
// fractions of that painting's own frame (her drawing keeps its shape inside the box).

const P = 'people/';

/** Each painting a gag uses, with the places her drawing can sit on it.
 * `h` is the figure's height beside a standing grown-up (1 = standing tall), so a
 * bent or close-up painting is not shown bigger than the same person standing. */
export const GAG_POSES = Object.freeze({
  'daddy/looking':         { art: P + 'daddy/looking', h: 1, spots: { head: [0.53, -0.07, 0.62, 0.30, 0], beside: [-0.26, 0.30, 0.50, 0.28, 0] } },
  'daddy/catching':        { art: P + 'daddy/catching', h: 1, spots: { hands: [0.24, 0.29, 0.58, 0.27, 0], face: [0.56, 0.18, 0.56, 0.30, 0], head: [0.55, -0.07, 0.62, 0.30, 0] } },
  'daddy/missing-glasses': { art: P + 'daddy/missing-glasses', h: 1.08, spots: { beside: [-0.02, 0.30, 0.30, 0.26, 0] } },
  'daddy/found-glasses':   { art: P + 'daddy/found-glasses', h: 1.15, spots: { beside: [-0.06, 0.32, 0.30, 0.26, 0] } },
  'ishan/kite-cheer':      { art: P + 'ishan/kite-cheer', h: 0.66, spots: { lap: [0.50, 0.64, 0.56, 0.34, 0] } },
  'dada/laughing':         { art: P + 'dada/laughing', h: 0.98, spots: { head: [0.50, -0.08, 0.80, 0.27, 0], earR: [0.84, 0.28, 0.40, 0.36, 6], earL: [0.16, 0.28, 0.40, 0.36, -6] } },
  'dada/looking':          { art: P + 'dada/looking', h: 0.98, spots: { stick: [0.91, 0.76, 0.26, 0.46, 0] } },
  'ba/top':                { art: P + 'ba/top', h: 1.05, spots: { crouch: [1.02, 0.86, 0.30, 0.24, 0], pounce: [0.78, 0.74, 0.30, 0.24, -8] } },
  'veer/chasing':          { art: P + 'veer/chasing', h: 0.86, spots: { ahead: [1.22, 0.66, 0.44, 0.30, 0] } },
  'mama/trumpet':          { art: P + 'mama/trumpet', h: 1.08, spots: { bell: [1.16, 0.25, 0.42, 0.30, 0] } },
  'ba/christmas-wave':     { art: P + 'ba/christmas-wave', h: 1.0, spots: { hand: [0.97, 0.21, 0.32, 0.34, 0] } },
});

// One step of a gag: [what, ...]. 'sound' plays one effect; 'say' one narrator line;
// 'wait' ms; 'wiggle'/'hop'/'shake'/'squash'/'stir'/'jolt' move 'prop' (her drawing)
// or 'person'; 'pose' swaps the painting (her drawing goes to the spot of the same
// name, or the one given); 'move' takes her drawing to another spot; 'mirror' turns
// the person round; 'walk' and 'run' carry the person across; 'both' plays its steps
// at once.
export const DRAWING_GAGS = Object.freeze({
  bearfriend: [
    { id: 'bear-on-daddys-head', who: 'daddy', pose: 'daddy/looking', spot: 'head', x: 0.46, enter: 'left', land: 'boing',
      act: [['wait', 350], ['mirror'], ['wait', 450], ['mirror'], ['wiggle', 'prop', 10, 2, 600],
        ['pose', 'daddy/catching', 'hands'], ['sound', 'pop'], ['wait', 300], ['both', ['sound', 'giggle'], ['hop', 'person', 0.03, 2, 650]]] },
    { id: 'bear-sneezes-daddys-glasses', who: 'daddy', pose: 'daddy/looking', spot: 'beside', x: 0.62, enter: 'right', land: 'pop',
      act: [['wait', 250], ['shake', 'prop', 900], ['both', ['say', 'doctor_achoo'], ['jolt', 'prop'], ['pose', 'daddy/missing-glasses']],
        ['wait', 700], ['wiggle', 'person', 4, 2, 600], ['pose', 'daddy/found-glasses'], ['sound', 'twinkle'], ['hop', 'prop', 0.04, 1, 450]] },
    { id: 'bear-tickles-ishan', who: 'ishan', pose: 'ishan/kite-cheer', spot: 'lap', x: 0.46, enter: 'up', land: 'boing',
      act: [['wait', 250], ['both', ['wiggle', 'prop', 14, 4, 900, '50% 100%'], ['sound', 'giggle'], ['hop', 'person', 0.025, 3, 900]],
        ['wait', 200], ['both', ['wiggle', 'prop', 12, 3, 700, '50% 100%'], ['sound', 'giggle']]] },
  ],
  chellarfriend: [
    { id: 'chellar-naps-on-dada', who: 'dada', pose: 'dada/laughing', spot: 'head', x: 0.46, enter: 'left', land: 'boing',
      act: [['sound', 'purr'], ['squash', 'prop'], ['wait', 400], ['sound', 'snore'], ['wait', 700],
        ['both', ['sound', 'giggle'], ['hop', 'person', 0.02, 2, 700]]] },
    { id: 'chellar-pounces-on-bas-top', who: 'ba', pose: 'ba/top', spot: 'crouch', x: 0.36, enter: 'left', land: 'pop',
      act: [['wait', 300], ['squash', 'prop'], ['both', ['move', 'prop', 'pounce', 520, 0.22], ['sound', 'boing']], ['sound', 'meow'],
        ['wait', 250], ['both', ['sound', 'giggle'], ['hop', 'person', 0.02, 2, 700]]] },
    { id: 'veer-chases-chellar', who: 'veer', pose: 'veer/chasing', spot: 'ahead', x: 0.12, enter: 'left', land: 'pop',
      act: [['wait', 300], ['sound', 'meow'], ['wait', 450], ['run', 0.42, 1500], ['wait', 150], ['both', ['sound', 'giggle'], ['hop', 'prop', 0.05, 2, 650]]] },
  ],
  mamaportrait: [
    { id: 'mama-toots-for-your-picture', who: 'mama', pose: 'mama/trumpet', spot: 'bell', x: 0.34, enter: 'left', land: 'pop',
      act: [['wait', 250], ['both', ['sound', 'beep'], ['hop', 'prop', 0.07, 1, 380], ['hop', 'person', 0.015, 1, 380]], ['wait', 120],
        ['both', ['sound', 'beep'], ['hop', 'prop', 0.07, 1, 380], ['hop', 'person', 0.015, 1, 380]], ['wait', 120],
        ['both', ['sound', 'beep'], ['hop', 'prop', 0.10, 1, 480], ['wiggle', 'prop', 14, 1, 480]], ['sound', 'giggle']] },
    { id: 'daddy-peekaboo-as-mama', who: 'daddy', pose: 'daddy/catching', spot: 'face', x: 0.48, enter: 'up', land: 'pop',
      act: [['wait', 300], ['wiggle', 'person', 3, 2, 600], ['move', 'prop', 'hands', 380], ['sound', 'giggle'], ['wait', 450],
        ['move', 'prop', 'face', 380], ['wait', 450], ['move', 'prop', 'hands', 380], ['both', ['sound', 'giggle'], ['hop', 'person', 0.02, 2, 600]]] },
  ],
  candycane: [
    { id: 'dada-hooks-cane-on-ear', who: 'dada', pose: 'dada/laughing', spot: 'earR', x: 0.44, enter: 'left', land: 'pop',
      act: [['wait', 250], ['both', ['wiggle', 'prop', 16, 3, 900, '40% 6%'], ['sound', 'giggle']], ['hop', 'person', 0.02, 2, 600]] },
    { id: 'dada-walks-with-cane', who: 'dada', pose: 'dada/looking', spot: 'stick', x: 0.30, enter: 'left', land: 'knock',
      act: [['wait', 350], ['walk', 0.52, 3], ['mirror'], ['wait', 300], ['both', ['sound', 'giggle'], ['hop', 'person', 0.02, 2, 600]]] },
    { id: 'ba-does-garba-with-cane', who: 'ba', pose: 'ba/christmas-wave', spot: 'hand', x: 0.42, enter: 'left', land: 'chime',
      act: [['wiggle', 'prop', 14, 2, 700, '50% 90%'], ['mirror'], ['mirror'], ['both', ['sound', 'twinkle'], ['hop', 'person', 0.03, 1, 450]],
        ['mirror'], ['mirror'], ['both', ['sound', 'giggle'], ['wiggle', 'prop', 12, 1, 500, '50% 90%']]] },
  ],
});

/** The gags a picture can bring (an empty list for pictures with none yet). */
export function gagsFor(subjectId) {
  return DRAWING_GAGS[subjectId] || [];
}

/** Every painting path one gag needs. */
export function gagArt(gag) {
  const poses = new Set([gag.pose]);
  for (const step of flatSteps(gag.act)) if (step[0] === 'pose') poses.add(step[1]);
  return [...poses].map(key => GAG_POSES[key]?.art).filter(Boolean);
}

export function flatSteps(steps = []) {
  return steps.flatMap(step => step[0] === 'both' ? flatSteps(step.slice(1)) : [step]);
}

export const GAG_IDS = Object.freeze(Object.values(DRAWING_GAGS).flat().map(gag => gag.id));
