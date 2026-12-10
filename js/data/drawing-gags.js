// Funny endings for Draw along (Dec 10). Her dad, on the sock gag in name writing:
// "That is hilarious. That is an amazing way to get her to draw." So a clean finish
// brings one short silly thing that someone she loves does WITH the thing she drew:
// her own drawing is what they wear, hold, dunk or chase. Then it is over.
//
// Pure data. The stage that plays these is js/world/drawing-gag.js; who earns one and
// which one comes is js/state/drawing-gags.js. Every picture is a painting from
// assets/art/final; nothing here is drawn in code. Her drawing is placed on a person
// at a "spot": [centre x, centre y, box width, box height, turn in degrees, mirrored],
// all as fractions of that painting's own frame (her drawing keeps its shape inside
// the box). tools/gag-lab.html shows every gag, to tune these numbers by eye.

const P = 'people/';

/** Each painting a gag uses, with the places her drawing can sit on it.
 * `h` is the figure's height beside a standing grown-up (1 = standing tall), so a
 * bent or close-up painting is not shown bigger than the same person standing. */
export const GAG_POSES = Object.freeze({
  'daddy/looking':         { art: P + 'daddy/looking', h: 1, spots: { head: [0.53, -0.07, 0.62, 0.30, 0], beside: [-0.26, 0.30, 0.50, 0.28, 0] } },
  'daddy/head-look':       { art: P + 'daddy/head-look', h: 1.22, spots: { head: [0.52, 0.12, 0.52, 0.24, 0] } },
  'daddy/catching':        { art: P + 'daddy/catching', h: 1, spots: { hands: [0.24, 0.29, 0.58, 0.27, 0], face: [0.56, 0.18, 0.56, 0.30, 0] } },
  'daddy/missing-glasses': { art: P + 'daddy/missing-glasses', h: 1.08, spots: { beside: [-0.02, 0.30, 0.30, 0.26, 0] } },
  'daddy/found-glasses':   { art: P + 'daddy/found-glasses', h: 1.15, spots: { beside: [-0.06, 0.32, 0.30, 0.26, 0] } },
  'daddy/sneaking-cookie': { art: P + 'daddy/sneaking-cookie', h: 1, spots: { mouth: [0.29, 0.41, 0.40, 0.21, -10], away: [-0.45, 0.78, 0.60, 0.34, 0] } },
  'ishan/kite-cheer':      { art: P + 'ishan/kite-cheer', h: 0.8, spots: { lap: [0.50, 0.64, 0.56, 0.34, 0] } },
  'ishan/christmas-wave':  { art: P + 'ishan/christmas-wave', h: 0.92, spots: { box: [0.56, 0.68, 0.92, 0.66, 0] } },
  'dada/laughing':         { art: P + 'dada/laughing', h: 0.98, spots: { head: [0.50, -0.08, 0.80, 0.27, 0], earR: [0.84, 0.28, 0.40, 0.36, 6], earL: [0.16, 0.28, 0.40, 0.36, -6, 1],
    ringR: [0.80, 0.30, 0.24, 0.15, 0], flower: [0.82, 0.17, 0.30, 0.18, 18] } },
  'dada/looking':          { art: P + 'dada/looking', h: 0.98, spots: { stick: [0.91, 0.76, 0.26, 0.46, 0] } },
  'dada/balance':          { art: P + 'dada/balance', h: 1.25, spots: { nose: [0.45, 0.12, 0.60, 0.23, 0] } },
  'ba/top':                { art: P + 'ba/top', h: 1.05, spots: { crouch: [1.02, 0.86, 0.30, 0.24, 0], pounce: [0.78, 0.74, 0.30, 0.24, -8] } },
  'ba/garba':              { art: P + 'ba/garba', h: 1.0, spots: { fist: [0.89, -0.02, 0.45, 0.20, 0], hang: [0.90, 0.17, 0.30, 0.18, 0], cane: [0.97, 0.05, 0.40, 0.30, 0] } },
  'veer/chasing':          { art: P + 'veer/chasing', h: 0.86, spots: { ahead: [1.22, 0.62, 0.48, 0.40, 0] } },
  'mama/trumpet':          { art: P + 'mama/trumpet', h: 1.08, spots: { bell: [1.16, 0.25, 0.42, 0.30, 0] } },
  'hiralba/dunk':          { art: P + 'hiralba/dunk', h: 1.0, spots: { pinch: [0.26, 0.42, 0.32, 0.22, -8], mug: [0.49, 0.40, 0.32, 0.20, 0],
    caneUp: [0.27, 0.44, 0.30, 0.26, 0], caneIn: [0.48, 0.42, 0.30, 0.26, 0] } },
  'rayna/glasses':         { art: P + 'rayna/glasses', h: 0.8, spots: { lensL: [0.40, 0.285, 0.27, 0.21, -8], lensR: [0.63, 0.262, 0.27, 0.21, 6] } },
  'chellar/pounce':        { art: 'gags/chellar-pounce', h: 0.55, spots: { dangle: [1.35, -0.45, 0.40, 0.60, 0], paws: [1.06, 0.22, 0.40, 0.60, 0] } },
  'chellar/sitting':       { art: 'stories/black-cat', h: 0.7, spots: { box: [0.52, 0.76, 1.0, 0.70, 0] } },
  'bear/sitting':          { art: 'hide/plush_bear_idle', h: 0.7, spots: { box: [0.50, 0.76, 1.1, 0.70, 0] } },
});

// One step of a gag: [what, ...]. 'sound' plays one effect; 'say' one narrator line;
// 'wait' ms; 'wiggle'/'hop'/'shake'/'squash'/'stir'/'jolt' move 'prop' (her drawing)
// or 'person'; 'pose' swaps the painting (her drawing goes to the spot of the same
// name, or the one given); 'move' takes her drawing to another spot; 'mirror' turns
// the person round; 'walk' and 'run' carry the person across; 'rise' pops a person
// up from behind her drawing (`popout`); 'both' plays its steps at once.
const hidesOnDaddysHead = id => ({ id, who: 'daddy', pose: 'daddy/looking', spot: 'head', x: 0.46, enter: 'left', land: 'boing',
  act: [['wait', 350], ['mirror'], ['wait', 450], ['mirror'], ['wiggle', 'prop', 10, 2, 600],
    ['pose', 'daddy/head-look', 'head'], ['sound', 'pop'], ['wait', 300], ['both', ['sound', 'giggle'], ['hop', 'person', 0.03, 2, 650]]] });
const balancesOnDadasNose = (id, ring = 'boing') => ({ id, who: 'dada', pose: 'dada/balance', spot: 'nose', x: 0.44, enter: 'left', land: ring,
  act: [['wait', 200], ['both', ['wiggle', 'prop', 14, 3, 1300, '50% 100%'], ['wiggle', 'person', 3, 3, 1300]], ['sound', ring], ['wait', 250],
    ['both', ['hop', 'prop', 0.12, 1, 600], ['sound', 'whoosh']], ['both', ['sound', 'giggle'], ['hop', 'person', 0.02, 2, 600]]] });
const pouncedByChellar = (id, ring = 'pop') => ({ id, who: 'chellar', cue: 'meow', pose: 'chellar/pounce', spot: 'dangle', x: 0.18, enter: 'left', land: ring,
  act: [['wiggle', 'prop', 14, 2, 900, '50% 0%'], ['both', ['hop', 'person', 0.5, 1, 650], ['move', 'prop', 'paws', 650]], ['sound', ring],
    ['wait', 200], ['both', ['sound', 'purr'], ['wiggle', 'prop', 8, 2, 700]]] });
const popsOutOf = (id, who, pose, x = 0.46) => ({ id, who, cue: who === 'chellar' ? 'meow' : undefined, pose, spot: 'box', popout: 0.45, x, enter: 'none', land: 'pop',
  act: [['wait', 300], ['shake', 'prop', 700], ['both', ['rise', 620], ['sound', 'boing']], ['wait', 250],
    ['both', ['sound', who === 'chellar' ? 'meow' : 'giggle'], ['hop', 'prop', 0.03, 2, 600]]] });
const chasedByVeer = id => ({ id, who: 'veer', pose: 'veer/chasing', spot: 'ahead', x: 0.12, enter: 'left', land: 'pop',
  act: [['wait', 450], ['run', 0.42, 1500], ['wait', 150], ['both', ['sound', 'giggle'], ['hop', 'prop', 0.05, 2, 650]]] });
const garbaWithBa = (id, spot = 'fist') => ({ id, who: 'ba', pose: 'ba/garba', spot, x: 0.40, enter: 'left', land: 'chime',
  act: [['wiggle', 'prop', 14, 2, 700, '50% 90%'], ['mirror'], ['mirror'], ['both', ['sound', 'twinkle'], ['hop', 'person', 0.03, 1, 450]],
    ['mirror'], ['mirror'], ['both', ['sound', 'giggle'], ['wiggle', 'prop', 12, 1, 500, '50% 90%']]] });
const wornAsGlassesByRayna = (id, land = 'twinkle') => ({ id, who: 'rayna', pose: 'rayna/glasses', spot: ['lensL', 'lensR'], x: 0.44, enter: 'up', land,
  act: [['wait', 300], ['both', ['hop', 'person', 0.03, 2, 700], ['sound', 'giggle']], ['wait', 200], ['both', ['wiggle', 'prop', 10, 2, 600], ['sound', 'sparkle']]] });
const tootedByMama = id => ({ id, who: 'mama', pose: 'mama/trumpet', spot: 'bell', x: 0.34, enter: 'left', land: 'pop',
  act: [['wait', 250], ['both', ['sound', 'beep'], ['hop', 'prop', 0.07, 1, 380], ['hop', 'person', 0.015, 1, 380]], ['wait', 120],
    ['both', ['sound', 'beep'], ['hop', 'prop', 0.07, 1, 380], ['hop', 'person', 0.015, 1, 380]], ['wait', 120],
    ['both', ['sound', 'beep'], ['hop', 'prop', 0.10, 1, 480], ['wiggle', 'prop', 14, 1, 480]], ['sound', 'giggle']] });
const napsOnDada = id => ({ id, who: 'dada', pose: 'dada/laughing', spot: 'head', x: 0.46, enter: 'left', land: 'boing',
  act: [['sound', 'purr'], ['squash', 'prop'], ['wait', 400], ['sound', 'snore'], ['wait', 700],
    ['both', ['sound', 'giggle'], ['hop', 'person', 0.02, 2, 700]]] });
const sneakedByDaddy = id => ({ id, who: 'daddy', pose: 'daddy/sneaking-cookie', spot: 'mouth', x: 0.56, enter: 'right', land: 'pop',
  act: [['wait', 300], ['sound', 'crunch'], ['wait', 300], ['shake', 'prop', 500], ['both', ['move', 'prop', 'away', 600, 0.18], ['sound', 'boing']],
    ['both', ['sound', 'giggle'], ['hop', 'prop', 0.05, 2, 600], ['wiggle', 'person', 3, 2, 600]]] });
const dunkedByHiralBa = (id, from = 'pinch', into = 'mug') => ({ id, who: 'hiralba', pose: 'hiralba/dunk', spot: from, x: 0.44, enter: 'left', land: 'pop',
  act: [['wait', 300], ['move', 'prop', into, 420], ['sound', 'splash'], ['move', 'prop', from, 380], ['wait', 150],
    ['move', 'prop', into, 380], ['sound', 'drip'], ['move', 'prop', from, 380], ['sound', 'munch'], ['wait', 300],
    ['both', ['sound', 'giggle'], ['hop', 'person', 0.02, 2, 600]]] });

export const DRAWING_GAGS = Object.freeze({
  bearfriend: [
    hidesOnDaddysHead('bear-on-daddys-head'),
    { id: 'bear-sneezes-daddys-glasses', who: 'daddy', pose: 'daddy/looking', spot: 'beside', x: 0.62, enter: 'right', land: 'pop',
      act: [['wait', 250], ['shake', 'prop', 900], ['both', ['say', 'doctor_achoo'], ['jolt', 'prop'], ['pose', 'daddy/missing-glasses']],
        ['wait', 700], ['wiggle', 'person', 4, 2, 600], ['pose', 'daddy/found-glasses'], ['sound', 'twinkle'], ['hop', 'prop', 0.04, 1, 450]] },
    balancesOnDadasNose('dada-balances-bear'),
  ],
  chellarfriend: [
    napsOnDada('chellar-naps-on-dada'),
    { id: 'chellar-pounces-on-bas-top', who: 'ba', pose: 'ba/top', spot: 'crouch', x: 0.36, enter: 'left', land: 'pop',
      act: [['wait', 300], ['squash', 'prop'], ['both', ['move', 'prop', 'pounce', 520, 0.22], ['sound', 'boing']], ['sound', 'meow'],
        ['wait', 250], ['both', ['sound', 'giggle'], ['hop', 'person', 0.02, 2, 700]]] },
    { ...chasedByVeer('veer-chases-chellar'), act: [['wait', 300], ['sound', 'meow'], ['wait', 450], ['run', 0.42, 1500], ['wait', 150],
      ['both', ['sound', 'giggle'], ['hop', 'prop', 0.05, 2, 650]]] },
  ],
  mamaportrait: [
    tootedByMama('mama-toots-for-your-picture'),
    { id: 'daddy-peekaboo-as-mama', who: 'daddy', pose: 'daddy/catching', spot: 'face', x: 0.48, enter: 'up', land: 'pop',
      act: [['wait', 300], ['wiggle', 'person', 3, 2, 600], ['move', 'prop', 'hands', 380], ['sound', 'giggle'], ['wait', 450],
        ['move', 'prop', 'face', 380], ['wait', 450], ['move', 'prop', 'hands', 380], ['both', ['sound', 'giggle'], ['hop', 'person', 0.02, 2, 600]]] },
  ],
  candycane: [
    { id: 'dada-hooks-cane-on-ear', who: 'dada', pose: 'dada/laughing', spot: 'earR', x: 0.44, enter: 'left', land: 'pop',
      act: [['wait', 250], ['both', ['wiggle', 'prop', 16, 3, 900, '40% 6%'], ['sound', 'giggle']], ['hop', 'person', 0.02, 2, 600]] },
    garbaWithBa('ba-does-garba-with-cane', 'cane'),
    dunkedByHiralBa('hiralba-dunks-cane-in-cocoa', 'caneUp', 'caneIn'),
  ],
  ornament: [
    { id: 'dada-wears-ornament-earring', who: 'dada', pose: 'dada/laughing', spot: 'ringR', x: 0.44, enter: 'left', land: 'ding',
      act: [['wait', 250], ['both', ['wiggle', 'prop', 22, 3, 1100, '50% 0%'], ['sound', 'jingle']], ['both', ['sound', 'giggle'], ['hop', 'person', 0.02, 2, 600]]] },
    pouncedByChellar('chellar-pounces-on-ornament', 'ding'),
    garbaWithBa('ba-does-garba-with-ornament', 'hang'),
  ],
  star: [
    wornAsGlassesByRayna('rayna-wears-star-glasses'),
    balancesOnDadasNose('dada-balances-star', 'twinkle'),
    garbaWithBa('ba-does-garba-with-star'),
  ],
  present: [
    popsOutOf('ishan-pops-out-of-present', 'ishan', 'ishan/christmas-wave'),
    popsOutOf('chellar-pops-out-of-present', 'chellar', 'chellar/sitting'),
    popsOutOf('bear-pops-out-of-present', 'bear', 'bear/sitting'),
  ],
  bell: [
    balancesOnDadasNose('dada-balances-bell', 'ding'),
    pouncedByChellar('chellar-pounces-on-bell', 'ding'),
    { id: 'ishan-rings-bell', who: 'ishan', pose: 'ishan/kite-cheer', spot: 'lap', x: 0.46, enter: 'up', land: 'ding',
      act: [['wait', 250], ['both', ['hop', 'person', 0.03, 3, 900], ['wiggle', 'prop', 18, 3, 900, '50% 10%'], ['sound', 'jingle']],
        ['wait', 200], ['both', ['sound', 'giggle'], ['wiggle', 'prop', 12, 1, 500, '50% 10%']]] },
  ],
  stocking: [
    { id: 'dada-wears-stockings-on-ears', who: 'dada', pose: 'dada/laughing', spot: ['earL', 'earR'], x: 0.46, enter: 'left', land: 'pop',
      act: [['wait', 300], ['both', ['wiggle', 'prop', 14, 3, 900, '50% 8%'], ['sound', 'giggle']], ['both', ['hop', 'person', 0.02, 2, 600], ['sound', 'boing']]] },
    hidesOnDaddysHead('stocking-on-daddys-head'),
  ],
  evergreen: [
    hidesOnDaddysHead('tree-on-daddys-head'),
    balancesOnDadasNose('dada-balances-tree', 'jingle'),
  ],
  snowman: [
    balancesOnDadasNose('dada-balances-snowman'),
    chasedByVeer('veer-chases-snowman'),
  ],
  gingerbread: [
    dunkedByHiralBa('hiralba-dunks-gingerbread'),
    chasedByVeer('veer-chases-gingerbread'),
    sneakedByDaddy('daddy-sneaks-gingerbread'),
  ],
  reindeer: [
    hidesOnDaddysHead('reindeer-on-daddys-head'),
    balancesOnDadasNose('dada-balances-reindeer'),
  ],
  // The everyday shelf (after Christmas it comes first after her own three).
  sun: [wornAsGlassesByRayna('rayna-wears-sun-glasses'), balancesOnDadasNose('dada-balances-sun', 'twinkle')],
  rainbow: [hidesOnDaddysHead('rainbow-on-daddys-head'), garbaWithBa('ba-does-garba-with-rainbow')],
  flower: [
    { id: 'dada-tucks-flower-behind-ear', who: 'dada', pose: 'dada/laughing', spot: 'flower', x: 0.44, enter: 'left', land: 'pop',
      act: [['wait', 250], ['both', ['wiggle', 'prop', 12, 2, 800, '30% 90%'], ['sound', 'giggle']], ['both', ['hop', 'person', 0.02, 2, 600], ['sound', 'twinkle']]] },
    garbaWithBa('ba-does-garba-with-flower'),
  ],
  house: [balancesOnDadasNose('dada-balances-house'), hidesOnDaddysHead('house-on-daddys-head')],
  balloon: [garbaWithBa('ba-does-garba-with-balloon'), chasedByVeer('veer-chases-balloon')],
  caterpillar: [hidesOnDaddysHead('caterpillar-on-daddys-head'), pouncedByChellar('chellar-pounces-on-caterpillar')],
  cat: [napsOnDada('cat-naps-on-dada'), chasedByVeer('veer-chases-cat')],
  butterfly: [pouncedByChellar('chellar-pounces-on-butterfly'), hidesOnDaddysHead('butterfly-on-daddys-head')],
  fish: [pouncedByChellar('chellar-pounces-on-fish'), dunkedByHiralBa('hiralba-dunks-fish'), balancesOnDadasNose('dada-balances-fish', 'splash')],
  unicorn: [hidesOnDaddysHead('unicorn-on-daddys-head'), garbaWithBa('ba-does-garba-with-unicorn')],
  heart: [wornAsGlassesByRayna('rayna-wears-heart-glasses', 'kiss'), tootedByMama('mama-toots-for-your-heart')],
  icecream: [sneakedByDaddy('daddy-sneaks-ice-cream'), dunkedByHiralBa('hiralba-dunks-ice-cream'), balancesOnDadasNose('dada-balances-ice-cream')],
  tree: [hidesOnDaddysHead('big-tree-on-daddys-head'), balancesOnDadasNose('dada-balances-big-tree')],
  veer: [chasedByVeer('veer-chases-little-veer'), balancesOnDadasNose('dada-balances-little-veer')],
});

/** The gags a picture can bring (an empty list for pictures with none yet). */
export function gagsFor(subjectId) {
  return DRAWING_GAGS[subjectId] || [];
}

export function flatSteps(steps = []) {
  return steps.flatMap(step => step[0] === 'both' ? flatSteps(step.slice(1)) : [step]);
}

/** Every painting path one gag needs. */
export function gagArt(gag) {
  const poses = new Set([gag.pose]);
  for (const step of flatSteps(gag.act)) if (step[0] === 'pose') poses.add(step[1]);
  return [...poses].map(key => GAG_POSES[key]?.art).filter(Boolean);
}

export const GAG_IDS = Object.freeze(Object.values(DRAWING_GAGS).flat().map(gag => gag.id));
