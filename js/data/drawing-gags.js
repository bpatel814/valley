// Funny endings for Draw along. Her dad, Dec 10, on Dada with socks on his ears:
// "That is hilarious. That is an amazing way to get her to draw." And that night:
// "Make them more funny. Like the Dada with the ears, socks was funny. Not a lot of the
// other ones are. So like replace them and replace them and make them all better."
//
// The test every ending here is held to (runs\home_dec10\n10_gags\PLAN.md):
//  1. Wrong, and she knows it: her drawing worn or used where it plainly does not go
//     (ears, feet, nose, chin, lip, a back scratcher, a broom), or a grown-up plainly
//     pretending to be something. Hugging, holding, balancing or chasing is cute, not funny.
//  2. Someone dignified she loves, in on it: proud, cheeky or laughing, never hurt.
//  3. Built into the person, read in one look: her drawing changes their outline
//     (covers the face, hangs from the ears), big; never a sticker above a head.
//  4. She can tell it in five words: "Dada has a candy cane mustache!"
//  5. Not the same joke under another name (`joke` names the kind; the picker never
//     gives the same kind or the same painting twice running).
// Some endings only open on a harder rung (`from`: 1 dots, 2 copy, 3 by heart), so
// climbing the ladder is how she meets the next joke.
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
  'daddy/looking':         { art: P + 'daddy/looking', h: 1, spots: { head: [0.55, 0.0, 0.72, 0.34, 0], beside: [-0.26, 0.30, 0.50, 0.28, 0], friend: [-0.30, 0.55, 0.62, 0.70, 0] } },
  'daddy/missing-glasses': { art: P + 'daddy/missing-glasses', h: 1.08, spots: { beside: [0.02, 0.30, 0.46, 0.38, 0], friend: [-0.06, 0.55, 0.62, 0.70, 0] } },
  'daddy/proud':           { art: P + 'daddy/proud', h: 1, spots: { face: [0.5, 0.2, 0.74, 0.32, 0], chin: [0.5, 0.425, 0.66, 0.19, 0], beard: [0.5, 0.47, 0.36, 0.20, 0], under: [0.5, 0.5, 0.5, 0.32, 180] } },
  'daddy/smooch':          { art: P + 'daddy/smooch', h: 1, spots: { hands: [0.5, 0.55, 0.5, 0.25, 0], kiss: [0.5, 0.43, 0.5, 0.25, 0] } },
  'daddy/tada':            { art: P + 'daddy/tada', h: 1.2, spots: { lensL: [0.41, 0.31, 0.34, 0.18, -8], lensR: [0.61, 0.31, 0.34, 0.18, 8], box: [0.49, 0.25, 0.84, 0.30, 0] } },
  'daddy/phone':           { art: P + 'daddy/phone', h: 1, spots: { ear: [0.16, 0.34, 0.40, 0.30, 35] } },
  'daddy/tickle':          { art: P + 'daddy/tickle', h: 1, spots: { beard: [0.5, 0.37, 0.64, 0.21, 0], near: [1.0, 0.2, 0.55, 0.3, -10], cheek: [0.82, 0.21, 0.55, 0.3, -18], tip: [0.5, 0.47, 0.34, 0.2, 0] } },
  'daddy/lick':            { art: P + 'daddy/lick', h: 1, spots: { hands: [0.28, 0.53, 0.56, 0.32, 0] } },
  'dada/laughing':         { art: P + 'dada/laughing', h: 0.98, spots: { cover: [0.5, 0.33, 1.7, 0.80, 0], peekout: [0.5, 0.58, 1.6, 0.58, 0],
    helmet: [0.5, 0.13, 1.0, 0.36, 0], band: [0.5, 0.04, 1.2, 0.26, 0], inpocket: [0.62, 0.60, 0.40, 0.30, 0], pocket: [0.62, 0.32, 0.40, 0.30, 0] } },
  'dada/kite-flying':      { art: P + 'dada/kite-flying', h: 0.98, spots: { up: [0.86, -0.12, 0.5, 0.3, 0] } },
  'dada/sneeze':           { art: P + 'dada/sneeze', h: 1.02, spots: { nose: [0.04, 0.24, 0.44, 0.24, -10], blown: [-0.30, 0.10, 0.44, 0.24, -30] } },
  'dada/ears':             { art: P + 'dada/ears', h: 1, spots: { earL: [0.05, 0.38, 0.58, 0.40, 22, 1], earR: [0.95, 0.38, 0.58, 0.40, -22] } },
  'dada/slippers':         { art: P + 'dada/slippers', h: 1, spots: { shoeUp: [0.87, 0.53, 0.30, 0.20, -20], shoeDown: [0.30, 0.91, 0.30, 0.20, 0, 1] } },
  'dada/cat':              { art: P + 'dada/cat', h: 0.6, spots: { front: [1.14, 0.50, 0.56, 0.82, 0] } },
  'dada/mustache':         { art: P + 'dada/mustache', h: 1, spots: { mustL: [0.34, 0.31, 0.24, 0.23, -90], mustR: [0.66, 0.31, 0.24, 0.23, 90, 1], must: [0.5, 0.32, 0.74, 0.16, 0], arch: [0.5, 0.33, 0.8, 0.2, 180] } },
  'dada/snowman':          { art: P + 'dada/snowman', h: 1, spots: { beside: [1.25, 0.62, 0.8, 0.75, 0] } },
  'dada/puff':             { art: P + 'dada/puff', h: 1, spots: { mouth: [0.02, 0.33, 0.52, 0.40, -90], away: [-0.9, -0.2, 0.52, 0.40, -200] } },
  'mama/crosseyed':        { art: P + 'mama/crosseyed', h: 1, spots: { nose: [0.53, 0.24, 0.24, 0.12, 0], boop: [0.74, 0.27, 0.56, 0.30, -12] } },
  'mama/tree':             { art: P + 'mama/tree', h: 1.2, spots: { costume: [0.5, 0.63, 0.62, 0.52, 0] } },
  'mama/sneeze':           { art: P + 'mama/sneeze', h: 1.0, spots: { nose: [0.66, 0.22, 0.44, 0.24, 10], blown: [1.12, 0.06, 0.44, 0.24, 30] } },
  'mama/sing':             { art: P + 'mama/sing', h: 1, spots: { mic: [0.80, 0.26, 0.40, 0.31, -15] } },
  'mama/unicorn':          { art: P + 'mama/unicorn', h: 1, spots: { beside: [1.25, 0.45, 0.8, 0.6, 0] } },
  'ba/scratch':            { art: P + 'ba/scratch', h: 1, spots: { fist: [0.17, 0.17, 0.32, 0.5, -12] } },
  'ba/flap':               { art: P + 'ba/flap', h: 1, spots: { beside: [1.12, 0.30, 0.5, 0.32, 0], toeL: [0.26, 0.84, 0.36, 0.22, -10], toeR: [0.45, 0.93, 0.36, 0.22, 10] } },
  'hiralba/sweep':         { art: P + 'hiralba/sweep', h: 1, spots: { broom: [0.92, 0.72, 0.62, 0.68, -30] } },
  'hiralba/tada':          { art: P + 'hiralba/tada', h: 1, spots: { earL: [0.33, 0.37, 0.24, 0.18, 0], earR: [0.67, 0.37, 0.24, 0.18, 0] } },
  'hiralba/fishface':      { art: P + 'hiralba/fishface', h: 1, spots: { beside: [1.3, 0.40, 0.8, 0.36, 0] } },
  'veer/antlers':          { art: P + 'veer/antlers', h: 0.92, spots: { beside: [1.25, 0.36, 0.75, 0.5, 0] } },
  'ishan/christmas-wave':  { art: P + 'ishan/christmas-wave', h: 0.92, spots: { box: [0.56, 0.68, 0.92, 0.66, 0] } },
  'ishan/reach':           { art: P + 'ishan/reach', h: 1.15, spots: { string: [0.86, 0.08, 0.42, 0.36, 0] } },
  'rayna/glasses':         { art: P + 'rayna/glasses', h: 0.8, spots: { lensL: [0.40, 0.285, 0.27, 0.21, -8], lensR: [0.63, 0.262, 0.27, 0.21, 6] } },
  'chellar/trot':          { art: 'gags/chellar-trot', h: 0.68, spots: { back: [0.40, 0.22, 0.56, 0.66, 0] } },
  'chellar/sitting':       { art: 'stories/black-cat', h: 0.85, spots: { stocking: [0.5, 0.65, 1.1, 0.8, 0], house: [0.5, 0.66, 1.3, 0.8, 0] } },
});

// One step of a gag: [what, ...]. 'sound' plays one effect; 'say' one narrator line;
// 'wait' ms; 'wiggle'/'hop'/'shake'/'squash'/'stir'/'jolt' move 'prop' (her drawing)
// or 'person'; 'pose' swaps the painting (her drawing goes to the spot of the same
// name, or the one given); 'move' takes her drawing to another spot; 'mirror' turns
// the person round; 'walk' and 'run' carry the person across; 'rise' pops a person
// up from behind her drawing (`popout`); 'overlay' puts a painted thing on her
// drawing; 'flat' squashes her drawing flat and keeps it so; 'both' plays its steps
// at once. A gag may tuck her drawing behind a line across the person (`tuck`, a
// shirt pocket) or put it behind them (`back`).
//
// Sounds: only those an outside listen (Gemini Neon, Dec 10 night) found read as what
// they are on an iPad speaker (pop, boing, whoosh, ding) plus the existing "Achoo!"
// and a few soft effects. No canned laugh: the synthetic giggle sounded robotic, and
// the laugh is hers and her dad's to supply.
const proud = (who = 'person') => ['hop', who, 0.025, 2, 600];
// It walks in on Dada's legs; then it slips down and his laughing face pops out the top.
const walksIn = id => ({ id, joke: 'walking', who: 'dada', pose: 'dada/laughing', spot: 'cover', x: 0.24, enter: 'none', land: 'pop',
  act: [['wait', 150], ['walk', 0.5, 3], ['wait', 300], ['both', ['move', 'prop', 'peekout', 420], ['sound', 'boing']], ['wait', 150], proud()] });
const inDadasPocket = (id, peek = 'pop') => ({ id, joke: 'where-is-it', who: 'dada', pose: 'dada/laughing', spot: 'inpocket', tuck: 0.405, x: 0.46, enter: 'left', land: 'pop',
  act: [['wait', 450], ['both', ['move', 'prop', 'pocket', 380], ['sound', peek]], ['wiggle', 'prop', 10, 2, 600], ['wait', 150], proud()] });
const ridesChellar = id => ({ id, joke: 'ride', who: 'chellar', pose: 'chellar/trot', spot: 'back', x: 0.24, enter: 'left', land: 'boing',
  act: [['wait', 250], ['run', 0.52, 1500], ['both', ['sound', 'boing'], ['hop', 'prop', 0.08, 2, 600]]] });
const onDaddysHead = (id, ring = 'pop') => ({ id, joke: 'hat', who: 'daddy', pose: 'daddy/tada', spot: 'box', x: 0.46, enter: 'up', land: ring,
  act: [['wait', 300], ['both', ['wiggle', 'person', 3, 2, 700], ['wiggle', 'prop', 6, 2, 700, '50% 100%']], ['wait', 150], proud()] });
const onDadasHead = (id, ring = 'ding') => ({ id, joke: 'helmet', who: 'dada', pose: 'dada/laughing', spot: 'helmet', x: 0.46, enter: 'left', land: ring,
  act: [['wait', 300], ['both', ['wiggle', 'person', 4, 2, 600], ['sound', ring]], ['wait', 120], ['both', ['wiggle', 'person', 4, 2, 600], ['sound', ring]], ['wait', 200], proud()] });
const sneezedByDada = id => ({ id, joke: 'sneeze', who: 'dada', pose: 'dada/sneeze', spot: 'nose', x: 0.6, enter: 'right', land: 'pop',
  act: [['wait', 300], ['wiggle', 'person', 3, 3, 900], ['both', ['say', 'doctor_achoo'], ['hop', 'person', 0.03, 1, 320], ['move', 'prop', 'blown', 520, 0.12]],
    ['wiggle', 'prop', 16, 2, 600], proud()] });
const onMamasNose = (id, ring = 'boing') => ({ id, joke: 'on-the-nose', who: 'mama', pose: 'mama/crosseyed', spot: 'nose', x: 0.46, enter: 'left', land: 'pop',
  act: [['wait', 300], ['both', ['sound', ring], ['squash', 'prop']], ['wait', 250], ['wiggle', 'person', 3, 2, 600]] });
const earringsOnHiralBa = (id, ring = 'ding') => ({ id, joke: 'too-big', who: 'hiralba', pose: 'hiralba/tada', spot: ['earL', 'earR'], x: 0.46, enter: 'left', land: ring,
  act: [['wait', 250], ['both', ['wiggle', 'prop', 18, 3, 1200, '50% 0%'], ['sound', ring]], ['wait', 150], proud()] });
const sungByMama = id => ({ id, joke: 'microphone', who: 'mama', pose: 'mama/sing', spot: 'mic', x: 0.46, enter: 'left', land: 'pop',
  act: [['wait', 300], ['wiggle', 'person', 3, 3, 900], ['wait', 150], proud()] });
const phonedByDaddy = (id, ring = 'ding') => ({ id, joke: 'phone', who: 'daddy', pose: 'daddy/phone', spot: 'ear', x: 0.5, enter: 'right', land: 'pop',
  act: [['wait', 300], ['both', ['sound', ring], ['wiggle', 'prop', 8, 2, 500]], ['wait', 200], ['both', ['sound', ring], ['wiggle', 'prop', 8, 2, 500]], ['wait', 300], ['wiggle', 'person', 3, 2, 600]] });
const tickledDaddy = id => ({ id, joke: 'tickle', who: 'daddy', pose: 'daddy/tickle', spot: 'beard', x: 0.46, enter: 'left', land: 'pop',
  act: [['wait', 300], ['both', ['stir', 'prop', 3, 1000], ['wiggle', 'person', 4, 4, 1000]], ['wait', 150], proud()] });
const sweptByHiralBa = id => ({ id, joke: 'wrong-tool', who: 'hiralba', pose: 'hiralba/sweep', spot: 'broom', x: 0.40, enter: 'left', land: 'pop',
  act: [['wait', 250], ['both', ['stir', 'prop', 3, 1200], ['sound', 'whoosh']], ['wait', 150], ['stir', 'prop', 2, 700], proud()] });
const scratchedByBa = id => ({ id, joke: 'wrong-tool', who: 'ba', pose: 'ba/scratch', spot: 'fist', back: true, x: 0.44, enter: 'left', land: 'pop',
  act: [['wait', 250], ['both', ['stir', 'prop', 3, 1100], ['wiggle', 'person', 3, 3, 1100]], ['wait', 150], ['stir', 'prop', 2, 700], proud()] });
const copiedBy = (id, who, pose, ring = 'pop') => ({ id, joke: 'copycat', who, pose, spot: 'beside', x: 0.36, enter: 'left', land: ring,
  act: [['wait', 350], ['both', ['hop', 'person', 0.03, 3, 1000], ['hop', 'prop', 0.03, 3, 1000]], ['wait', 200], ['wiggle', 'person', 2, 2, 600]] });
const popsOut = (id, who, pose, spot, popout, ring = 'boing') => ({ id, joke: 'pop-out', who, pose, spot, popout, back: who === 'chellar', x: 0.46, enter: 'none', land: 'pop',
  act: [['wait', 300], ['shake', 'prop', 700], ['both', ['rise', 620], ['sound', ring]], ['wait', 250], proud('prop')] });
const smoochedByDaddy = (id, times = 3) => ({ id, joke: 'smooch', who: 'daddy', pose: 'daddy/smooch', spot: 'hands', x: 0.46, enter: 'right', land: 'pop',
  act: [['wait', 300], ...Array.from({ length: times }, () => [['move', 'prop', 'kiss', 230], ['both', ['sound', 'pop'], ['squash', 'prop']], ['move', 'prop', 'hands', 230], ['wait', 120]]).flat(),
    ['move', 'prop', 'kiss', 300], ['hop', 'person', 0.02, 1, 400]] });
const mustacheOnDada = id => ({ id, joke: 'mustache', who: 'dada', pose: 'dada/mustache', spot: 'must', x: 0.46, enter: 'left', land: 'pop',
  act: [['wait', 300], ['both', ['wiggle', 'prop', 6, 3, 900], ['sound', 'boing']], ['wait', 200], proud()] });
// Dada puffs into it; it whooshes off round the room and comes back to his lips.
const blownByDada = id => ({ id, joke: 'whoosh', who: 'dada', pose: 'dada/puff', spot: 'mouth', x: 0.6, enter: 'right', land: 'pop',
  act: [['wait', 300], ['squash', 'prop'], ['wait', 150], ['both', ['move', 'prop', 'away', 600, 0.2], ['sound', 'whoosh']], ['move', 'prop', 'mouth', 600, 0.1], ['sound', 'boing'], proud()] });
const daddysMask = (id, ring = 'pop') => ({ id, joke: 'mask', who: 'daddy', pose: 'daddy/proud', spot: 'face', x: 0.46, enter: 'left', land: 'pop',
  act: [['wait', 450], ['hop', 'person', 0.02, 2, 700], ['wait', 350], ['move', 'prop', 'chin', 360], ['sound', 'boing'], ['wait', 450], ['move', 'prop', 'face', 360], ['sound', ring], proud()] });

export const DRAWING_GAGS = Object.freeze({
  // Her own three open every shelf and come round most often.
  bearfriend: [
    // "He's on your head, Daddy!" Hide and seek, which she plays at home. He never
    // finds Bear: she gets to tell him.
    { id: 'bear-on-daddys-head', joke: 'where-is-it', who: 'daddy', pose: 'daddy/looking', spot: 'head', x: 0.46, enter: 'left', land: 'boing',
      act: [['wait', 400], ['mirror'], ['wait', 500], ['mirror'], ['wait', 300], ['both', ['wiggle', 'prop', 10, 2, 700], ['sound', 'pop']], ['wait', 300], ['mirror'], ['wait', 500], ['mirror']] },
    { id: 'dada-wears-bear-slippers', joke: 'on-the-feet', who: 'dada', pose: 'dada/slippers', spot: ['shoeUp', 'shoeDown'], x: 0.46, enter: 'left', land: 'pop',
      act: [['wait', 250], ['both', ['wiggle', 'prop', 12, 3, 900, '50% 90%'], ['sound', 'boing']], ['wait', 150], proud()] },
    // Bear sneezes; Daddy's glasses fly off and land on Bear. "Bear has your glasses!"
    { id: 'bear-wears-daddys-glasses', joke: 'swap', who: 'daddy', pose: 'daddy/looking', spot: 'beside', x: 0.62, enter: 'right', land: 'pop', from: 1,
      act: [['wait', 250], ['shake', 'prop', 900], ['both', ['say', 'doctor_achoo'], ['jolt', 'prop'], ['pose', 'daddy/missing-glasses', 'beside']],
        ['overlay', 'gags/prop-daddy-glasses', 0.5, 0.47, 0.8], ['sound', 'pop'], ['wait', 300], ['wiggle', 'person', 3, 2, 600], proud('prop')] },
  ],
  chellarfriend: [
    { id: 'dada-is-a-cat', joke: 'copycat', who: 'dada', pose: 'dada/cat', spot: 'front', x: 0.36, enter: 'left', land: 'pop',
      act: [['wait', 300], ['wiggle', 'person', 3, 2, 700], ['wait', 300], ['hop', 'prop', 0.04, 2, 600], ['wait', 150], ['wiggle', 'person', 3, 2, 600]] },
    { id: 'chellar-bow-tie-on-daddy', joke: 'under-the-chin', who: 'daddy', pose: 'daddy/proud', spot: 'chin', x: 0.46, enter: 'left', land: 'pop',
      act: [['wait', 250], ['wiggle', 'prop', 6, 3, 900], ['wait', 150], proud()] },
    // Chellar boops Mama's nose; Mama goes cross-eyed, fingers out like whiskers.
    { id: 'chellar-boops-mamas-nose', joke: 'boop', who: 'mama', pose: 'mama/crosseyed', spot: 'boop', x: 0.40, enter: 'left', land: 'pop', from: 1,
      act: [['wait', 350], ['both', ['squash', 'prop'], ['sound', 'boing']], ['wait', 250], ['both', ['squash', 'prop'], ['sound', 'pop']], ['wait', 200], ['wiggle', 'person', 3, 2, 600]] },
  ],
  mamaportrait: [
    // Daddy turns into Mama, proud as anything, then peeks out.
    daddysMask('daddy-turns-into-mama'),
    smoochedByDaddy('daddy-smooches-mamas-picture'),
  ],

  // The Christmas shelf, in its order.
  candycane: [
    scratchedByBa('ba-scratches-back-with-cane'),
    { id: 'dada-candy-cane-mustache', joke: 'mustache', who: 'dada', pose: 'dada/mustache', spot: ['mustL', 'mustR'], x: 0.46, enter: 'left', land: 'pop',
      act: [['wait', 300], ['both', ['wiggle', 'prop', 8, 3, 900, '50% 100%'], ['sound', 'boing']], ['wait', 200], proud()] },
    { ...phonedByDaddy('daddy-candy-cane-phone'), from: 1 },
  ],
  ornament: [
    // A red nose like Rudolph's.
    onMamasNose('mama-ornament-red-nose'),
    earringsOnHiralBa('hiralba-ornament-earrings'),
  ],
  star: [
    { id: 'daddy-star-shades', joke: 'glasses', who: 'daddy', pose: 'daddy/tada', spot: ['lensL', 'lensR'], x: 0.46, enter: 'up', land: 'pop',
      act: [['wait', 300], ['both', ['hop', 'person', 0.03, 2, 700], ['wiggle', 'prop', 8, 2, 700]], ['wait', 200], proud()] },
    sneezedByDada('star-tickles-dada-sneeze'),
  ],
  present: [
    popsOut('ishan-pops-out-of-present', 'ishan', 'ishan/christmas-wave', 'box', 0.45),
    // The present walks in on Dada's legs, then lifts: it was Dada.
    walksIn('dada-walking-present'),
    { ...onDaddysHead('present-box-hat-on-daddy'), from: 1 },
  ],
  bell: [
    { id: 'bell-on-daddys-beard', joke: 'under-the-chin', who: 'daddy', pose: 'daddy/tickle', spot: 'tip', x: 0.46, enter: 'left', land: 'ding',
      act: [['wait', 250], ['both', ['wiggle', 'prop', 16, 3, 900, '50% 0%'], ['wiggle', 'person', 2, 3, 900], ['sound', 'ding']], ['wait', 150], ['sound', 'ding'], proud()] },
    onDadasHead('dada-bell-helmet'),
    // Bells on her toes, as dancers wear them.
    { id: 'ba-bells-on-her-toes', joke: 'on-the-feet', who: 'ba', pose: 'ba/flap', spot: ['toeL', 'toeR'], x: 0.42, enter: 'left', land: 'ding', from: 1,
      act: [['wait', 250], ['both', ['hop', 'person', 0.03, 2, 700], ['wiggle', 'prop', 14, 2, 700, '50% 0%'], ['sound', 'ding']], ['wait', 120], ['both', ['hop', 'person', 0.03, 2, 700], ['sound', 'ding']]] },
  ],
  stocking: [
    { id: 'dada-wears-stockings-on-ears', joke: 'on-the-ears', who: 'dada', pose: 'dada/ears', spot: ['earL', 'earR'], x: 0.46, enter: 'left', land: 'pop',
      act: [['wait', 300], ['both', ['wiggle', 'prop', 10, 3, 900, '50% 8%'], ['sound', 'boing']], ['wait', 150], proud()] },
    // Something is wriggling in her stocking: Chellar pops out of the top.
    popsOut('chellar-pops-out-of-stocking', 'chellar', 'chellar/sitting', 'stocking', 0.4),
  ],
  evergreen: [
    sweptByHiralBa('hiralba-sweeps-with-tree'),
    // Mama stands stiff as a tree with her tree worn as a costume, arms out like branches.
    { id: 'mama-is-a-christmas-tree', joke: 'costume', who: 'mama', pose: 'mama/tree', spot: 'costume', x: 0.46, enter: 'left', land: 'pop',
      act: [['wait', 350], ['both', ['wiggle', 'person', 2, 2, 700], ['sound', 'boing']], ['wait', 200], proud()] },
  ],
  snowman: [
    copiedBy('dada-copies-snowman', 'dada', 'dada/snowman'),
    // Daddy puts his glasses on the snowman and squints: "The snowman has your glasses!"
    { id: 'snowman-wears-daddys-glasses', joke: 'swap', who: 'daddy', pose: 'daddy/looking', spot: 'friend', x: 0.64, enter: 'right', land: 'pop',
      act: [['wait', 350], ['pose', 'daddy/missing-glasses', 'friend'], ['overlay', 'gags/prop-daddy-glasses', 0.5, 0.33, 0.62], ['sound', 'pop'], ['wait', 300], ['wiggle', 'person', 3, 2, 600], proud('prop')] },
  ],
  gingerbread: [
    inDadasPocket('gingerbread-in-dadas-pocket'),
    ridesChellar('gingerbread-rides-chellar'),
  ],
  reindeer: [
    copiedBy('veer-copies-reindeer', 'veer', 'veer/antlers'),
    earringsOnHiralBa('hiralba-reindeer-earrings', 'boing'),
  ],

  // The everyday shelf (after Christmas it comes first after her own three).
  sun: [
    { id: 'rayna-wears-sun-glasses', joke: 'glasses', who: 'rayna', pose: 'rayna/glasses', spot: ['lensL', 'lensR'], x: 0.44, enter: 'up', land: 'pop',
      act: [['wait', 300], ['hop', 'person', 0.03, 2, 700], ['wait', 200], ['wiggle', 'prop', 10, 2, 600]] },
    earringsOnHiralBa('hiralba-sun-earrings', 'boing'),
  ],
  rainbow: [
    // Over Dada's head like a hairband.
    { ...onDadasHead('rainbow-hairband-on-dada', 'boing'), spot: 'band' },
    // Upside down under his nose: a rainbow mustache.
    { ...mustacheOnDada('dada-rainbow-mustache'), spot: 'arch' },
  ],
  flower: [
    { id: 'mama-sniffs-flower-and-sneezes', joke: 'sneeze', who: 'mama', pose: 'mama/sneeze', spot: 'nose', x: 0.36, enter: 'left', land: 'pop',
      act: [['wait', 300], ['wiggle', 'person', 3, 3, 900], ['both', ['say', 'doctor_achoo'], ['hop', 'person', 0.03, 1, 320], ['move', 'prop', 'blown', 520, 0.12]],
        ['wiggle', 'prop', 16, 2, 600], proud()] },
    sungByMama('mama-sings-into-flower'),
  ],
  house: [
    walksIn('house-walks-on-dadas-legs'),
    popsOut('chellar-pops-out-of-house', 'chellar', 'chellar/sitting', 'house', 0.35),
  ],
  balloon: [
    { id: 'ishan-floats-away-with-balloon', joke: 'float', who: 'ishan', pose: 'ishan/reach', spot: 'string', x: 0.46, enter: 'up', land: 'pop',
      act: [['wait', 300], ['both', ['lift', 0.14, 1600], ['sound', 'whoosh']], ['wiggle', 'prop', 6, 2, 900, '50% 100%']] },
    blownByDada('dada-blows-balloon-away'),
  ],
  caterpillar: [
    tickledDaddy('caterpillar-tickles-daddy'),
    { ...mustacheOnDada('dada-caterpillar-mustache'), act: [['wait', 300], ['stir', 'prop', 2, 800], ['wait', 200], proud()] },
  ],
  cat: [
    inDadasPocket('cat-in-dadas-pocket'),
    ridesChellar('cat-rides-chellar'),
  ],
  butterfly: [
    sneezedByDada('butterfly-makes-dada-sneeze'),
    { ...copiedBy('ba-flaps-like-butterfly', 'ba', 'ba/flap'), x: 0.40 },
  ],
  fish: [
    phonedByDaddy('daddy-fish-phone', 'bubble'),
    copiedBy('hiralba-copies-fish', 'hiralba', 'hiralba/fishface', 'splash'),
  ],
  unicorn: [
    copiedBy('mama-is-a-unicorn', 'mama', 'mama/unicorn'),
    daddysMask('unicorn-on-daddys-face'),
  ],
  heart: [
    smoochedByDaddy('daddy-smooches-heart', 2),
    earringsOnHiralBa('hiralba-heart-earrings', 'pop'),
  ],
  icecream: [
    sungByMama('mama-sings-into-ice-cream'),
    onMamasNose('mama-ice-cream-on-nose', 'pop'),
  ],
  tree: [
    onDaddysHead('tree-hat-on-daddy', 'boing'),
    scratchedByBa('ba-scratches-back-with-tree'),
  ],
  veer: [
    ridesChellar('little-veer-rides-chellar'),
    inDadasPocket('little-veer-in-dadas-pocket'),
  ],

  // Arriving Jan 2: the family shelf.
  papercraftkite: [
    { id: 'dada-flies-with-his-kite', joke: 'float', who: 'dada', pose: 'dada/kite-flying', spot: 'up', x: 0.46, enter: 'left', land: 'whoosh',
      act: [['wait', 300], ['both', ['hop', 'person', 0.3, 1, 2200], ['wiggle', 'prop', 8, 3, 2200, '50% 100%'], ['sound', 'whoosh']], ['wait', 150], proud()] },
    onDaddysHead('kite-hat-on-daddy'),
  ],
  rocketship: [
    walksIn('rocket-walks-on-dadas-legs'),
    sungByMama('mama-sings-into-rocket'),
  ],
  paperboat: [
    onDaddysHead('paper-boat-hat-on-daddy', 'splash'),
    { id: 'dada-paper-boat-shoes', joke: 'on-the-feet', who: 'dada', pose: 'dada/slippers', spot: ['shoeUp', 'shoeDown'], x: 0.46, enter: 'left', land: 'pop',
      act: [['wait', 250], ['both', ['wiggle', 'prop', 12, 3, 900, '50% 90%'], ['sound', 'splash']], ['wait', 150], proud()] },
  ],
  rainboots: [
    phonedByDaddy('daddy-boot-phone'),
    earringsOnHiralBa('hiralba-boot-earrings', 'boing'),
  ],
  partycake: [
    onMamasNose('mama-cake-on-nose', 'pop'),
    blownByDada('dada-blows-cake-away'),
  ],
  rainshade: [
    scratchedByBa('ba-scratches-back-with-umbrella'),
    onDaddysHead('umbrella-hat-on-daddy', 'drip'),
  ],

  // Halloween (October).
  pumpkin: [
    onDadasHead('dada-pumpkin-helmet', 'boing'),
    walksIn('pumpkin-walks-on-dadas-legs'),
  ],
  friendlyghost: [
    daddysMask('daddy-is-a-ghost', 'halloween_boo'),
    inDadasPocket('ghost-in-dadas-pocket', 'halloween_boo'),
  ],
  spider: [
    tickledDaddy('spider-tickles-daddy'),
    earringsOnHiralBa('hiralba-spider-earrings', 'boing'),
  ],
  skeleton: [
    ridesChellar('skeleton-rides-chellar'),
    walksIn('skeleton-walks-on-dadas-legs'),
  ],
  witchhat: [
    onDadasHead('dada-witch-hat-helmet', 'boing'),
    sungByMama('mama-sings-into-witch-hat'),
  ],
});

/** The gags a picture can bring (an empty list for pictures with none yet). */
export function gagsFor(subjectId) {
  return DRAWING_GAGS[subjectId] || [];
}

export function flatSteps(steps = []) {
  return steps.flatMap(step => step[0] === 'both' ? flatSteps(step.slice(1)) : [step]);
}

/** Every painting path one gag needs (poses and the painted things put on her drawing). */
export function gagArt(gag) {
  const poses = new Set([gag.pose]);
  const things = new Set();
  for (const step of flatSteps(gag.act)) {
    if (step[0] === 'pose') poses.add(step[1]);
    if (step[0] === 'overlay') things.add(step[1]);
  }
  return [...[...poses].map(key => GAG_POSES[key]?.art).filter(Boolean), ...things];
}

export const GAG_IDS = Object.freeze(Object.values(DRAWING_GAGS).flat().map(gag => gag.id));
