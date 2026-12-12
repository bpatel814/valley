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
  'daddy/proud':           { art: P + 'daddy/proud', h: 1, spots: { face: [0.5, 0.2, 0.74, 0.32, 0], chin: [0.5, 0.425, 0.66, 0.19, 0], beard: [0.5, 0.47, 0.36, 0.20, 0], under: [0.5, 0.5, 0.5, 0.32, 180], pointy: [0.5, 0.47, 0.86, 0.34, 180] } },
  'daddy/smooch':          { art: P + 'daddy/smooch', h: 1, spots: { hands: [0.5, 0.55, 0.5, 0.25, 0], kiss: [0.5, 0.43, 0.5, 0.25, 0] } },
  'daddy/tada':            { art: P + 'daddy/tada', h: 1.2, spots: { lensL: [0.41, 0.31, 0.34, 0.18, -8], lensR: [0.61, 0.31, 0.34, 0.18, 8], box: [0.49, 0.25, 0.84, 0.30, 0] } },
  'daddy/phone':           { art: P + 'daddy/phone', h: 1, spots: { ear: [0.16, 0.34, 0.40, 0.30, 35] } },
  'daddy/tickle':          { art: P + 'daddy/tickle', h: 1, spots: { beard: [0.5, 0.37, 0.64, 0.21, 0], near: [1.0, 0.2, 0.55, 0.3, -10], cheek: [0.82, 0.21, 0.55, 0.3, -18], tip: [0.5, 0.47, 0.34, 0.2, 0] } },
  'daddy/lick':            { art: P + 'daddy/lick', h: 1, spots: { hands: [0.28, 0.53, 0.56, 0.32, 0] } },
  'dada/laughing':         { art: P + 'dada/laughing', h: 0.98, spots: { cover: [0.5, 0.33, 1.7, 0.80, 0], peekout: [0.5, 0.58, 1.6, 0.58, 0],
    helmet: [0.5, 0.13, 1.0, 0.36, 0], band: [0.5, 0.04, 1.2, 0.26, 0], beside: [1.22, 0.58, 0.92, 0.62, 0], inpocket: [0.62, 0.60, 0.40, 0.30, 0], pocket: [0.62, 0.32, 0.40, 0.30, 0] } },
  'dada/kite-flying':      { art: P + 'dada/kite-flying', h: 0.98, spots: { up: [0.86, -0.12, 0.5, 0.3, 0] } },
  'dada/sneeze':           { art: P + 'dada/sneeze', h: 1.02, spots: { nose: [0.04, 0.24, 0.44, 0.24, -10], blown: [-0.30, 0.10, 0.44, 0.24, -30] } },
  'dada/ears':             { art: P + 'dada/ears', h: 1, spots: { earL: [0.05, 0.38, 0.58, 0.40, 22, 1], earR: [0.95, 0.38, 0.58, 0.40, -22], bow: [0.68, 0.02, 0.80, 0.29, 18] } },
  'dada/slippers':         { art: P + 'dada/slippers', h: 1, spots: { shoeUp: [0.87, 0.53, 0.30, 0.20, -20], hatFoot: [0.87, 0.48, 0.56, 0.30, -14], shoeDown: [0.30, 0.91, 0.30, 0.20, 0, 1] } },
  'dada/cat':              { art: P + 'dada/cat', h: 0.6, spots: { front: [1.14, 0.50, 0.56, 0.82, 0] } },
  'dada/mustache':         { art: P + 'dada/mustache', h: 1, spots: { mustL: [0.34, 0.31, 0.24, 0.23, -90], mustR: [0.66, 0.31, 0.24, 0.23, 90, 1], must: [0.5, 0.32, 0.74, 0.16, 0], arch: [0.5, 0.33, 0.8, 0.2, 180] } },
  'dada/snowman':          { art: P + 'dada/snowman', h: 1, spots: { beside: [1.25, 0.62, 0.8, 0.75, 0], tummy: [0.50, 0.56, 0.48, 0.30, 0] } },
  'dada/puff':             { art: P + 'dada/puff', h: 1, spots: { mouth: [0.02, 0.33, 0.52, 0.40, -90], away: [-0.9, -0.2, 0.52, 0.40, -200] } },
  'mama/crosseyed':        { art: P + 'mama/crosseyed', h: 1, spots: { nose: [0.53, 0.24, 0.24, 0.12, 0], boop: [0.74, 0.27, 0.56, 0.30, -12], cheek: [0.88, 0.25, 0.44, 0.24, -10] } },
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
  'rayna/captain':         { art: P + 'rayna/captain', h: 0.98, spots: { hat: [0.46, -0.035, 1.18, 0.42, -5] } },
  // Dec 11 (more endings, for every picture; runs\home_dec11\d11_gags).
  'daddy/twohead':         { art: P + 'daddy/twohead', h: 1, spots: { down: [0.66, 0.47, 0.44, 0.30, 6], collar: [0.66, 0.255, 0.44, 0.30, 6] } },
  'mama/brush':            { art: P + 'mama/brush', h: 1.06, spots: { brush: [0.30, 0.40, 0.42, 0.26, -18] } },
  'hiralba/brush':         { art: P + 'hiralba/brush', h: 1, spots: { brush: [0.44, 0.335, 0.22, 0.32, -90] } },
  'mama/pancake':          { art: P + 'mama/pancake', h: 1.5, spots: { pan: [0.16, 0.50, 0.30, 0.13, -8], air: [0.21, 0.30, 0.30, 0.16, 15] } },
  'ba/dhol':               { art: P + 'ba/dhol', h: 1.02, spots: { drum: [0.47, 0.585, 0.62, 0.27, 0] } },
  'mama/leash':            { art: P + 'mama/leash', h: 1, spots: { dog: [0.89, 0.85, 0.26, 0.25, 0] } },
  'ba/huh':                { art: P + 'ba/huh', h: 1.15, spots: { beside: [0.98, 0.42, 0.50, 0.34, 0] } },
  'dada/water':            { art: P + 'dada/water', h: 1.26, spots: { sprout: [0.60, 0.17, 0.14, 0.08, 0], bloom: [0.60, 0.085, 0.40, 0.23, 0] } },
  'daddy/brows':           { art: P + 'daddy/brows', h: 0.95, spots: { browL: [0.33, 0.275, 0.40, 0.17, -8], browR: [0.65, 0.265, 0.40, 0.17, 8] } },
  'mama/lion':             { art: P + 'mama/lion', h: 1.35, spots: { mane: [0.50, 0.40, 1.30, 0.68, 0] } },
  'mama/snail':            { art: P + 'mama/snail', h: 0.75, spots: { shell: [0.45, 0.56, 0.36, 0.50, 0] } },
  'veer/jumprope':         { art: P + 'veer/jumprope', h: 1.12, spots: { rope: [0.50, 0.85, 1.02, 0.46, 180] } },
  'dada/gallop':           { art: P + 'dada/gallop', h: 1, spots: { head: [0.87, 0.35, 0.36, 0.30, 0] } },
  'daddy/broccoli':        { art: P + 'daddy/broccoli', h: 1, spots: { plate: [0.84, 0.42, 0.44, 0.38, 0] } },
  'daddy/wings':           { art: P + 'daddy/wings', h: 1.36, spots: { wings: [0.50, 0.47, 1.9, 0.62, 0] } },
  'mama/drive':            { art: P + 'mama/drive', h: 0.92, spots: { wheel: [0.70, 0.43, 0.40, 0.33, -20] } },
  'ba/cradle':             { art: P + 'ba/cradle', h: 1, spots: { face: [0.665, 0.25, 0.42, 0.25, 12] } },
  'dada/givesock':         { art: P + 'dada/givesock', h: 0.85, spots: { floor: [1.08, 0.84, 0.52, 0.32, 0] } },
  'daddy/mwah':            { art: P + 'daddy/mwah', h: 1.38, spots: { kiss: [0.48, 0.33, 0.16, 0.10, 0], above: [0.48, 0.14, 0.44, 0.24, 0] } },
  'daddy/horn':            { art: P + 'daddy/horn', h: 1.05, spots: { horn: [0.66, 0.10, 0.30, 0.26, -135] } },
  'ba/purse':              { art: P + 'ba/purse', h: 1, spots: { bag: [0.76, 0.53, 0.36, 0.30, 0] } },
  'daddy/cow':             { art: P + 'daddy/cow', h: 0.62, spots: { bell: [0.76, 0.61, 0.30, 0.37, 0], beside: [1.22, 0.46, 0.62, 0.95, 0] } },
  'dada/baby':             { art: P + 'dada/baby', h: 0.88, spots: { rattle: [0.30, 0.25, 0.26, 0.24, -8] } },
  'mama/sack':             { art: P + 'mama/sack', h: 1.05, spots: { sack: [0.49, 0.75, 0.56, 0.44, 0] } },
  'ba/puppet':             { art: P + 'ba/puppet', h: 1, spots: { hand: [0.74, 0.20, 0.32, 0.56, -120] } },
  'dada/hide':             { art: P + 'dada/hide', h: 1, spots: { front: [0.50, 0.62, 0.98, 0.56, 0] } },
  'mama/feed':             { art: P + 'mama/feed', h: 1.05, spots: { cookie: [0.94, 0.48, 0.42, 0.50, 0] } },
  'ba/hang':               { art: P + 'ba/hang', h: 1.05, spots: { rack: [0.80, 0.30, 0.50, 0.40, 0] } },
  'dada/fairy':            { art: P + 'dada/fairy', h: 1.1, spots: { wand: [0.88, 0.19, 0.30, 0.22, 0] } },
  'dada/shoulders':        { art: P + 'dada/shoulders', h: 1.2, spots: { ride: [0.50, 0.27, 0.70, 0.42, 0] } },
  'hiralba/cape':          { art: P + 'hiralba/cape', h: 1, spots: { cape: [0.80, 0.40, 1.5, 0.80, 22] } },
  'ba/rocket':             { art: P + 'ba/rocket', h: 0.9, spots: { pack: [0.46, 0.55, 0.26, 0.80, 90] } },
  'daddy/row':             { art: P + 'daddy/row', h: 1.08, spots: { boat: [0.50, 0.66, 1.0, 0.50, 0] } },
  'daddy/boothands':       { art: P + 'daddy/boothands', h: 1, spots: { bootL: [0.16, 0.24, 0.26, 0.26, 180, 1], bootR: [0.84, 0.24, 0.26, 0.26, 180] } },
  'veer/fire':             { art: P + 'veer/fire', h: 0.95, spots: { cake: [0.94, 0.62, 0.36, 0.32, 0] } },
  'hiralba/warm':          { art: P + 'hiralba/warm', h: 0.85, spots: { cake: [0.90, 0.72, 0.34, 0.34, 0] } },
  'hiralba/tutu':          { art: P + 'hiralba/tutu', h: 1.05, spots: { skirt: [0.50, 0.60, 0.78, 0.30, 0] } },
  'ba/lift':               { art: P + 'ba/lift', h: 1.15, spots: { endL: [0.11, 0.15, 0.30, 0.30, -6], endR: [0.89, 0.15, 0.30, 0.30, 6] } },
  'mama/boo':              { art: P + 'mama/boo', h: 1, spots: { ghost: [0.98, 0.38, 0.42, 0.40, 0], startled: [1.02, 0.22, 0.44, 0.42, 16] } },
  'ba/laundry':            { art: P + 'ba/laundry', h: 1.1, spots: { line: [0.82, 0.37, 0.42, 0.44, 0] } },
  'veer/xylo':             { art: P + 'veer/xylo', h: 0.95, spots: { skeleton: [0.92, 0.56, 0.40, 0.66, 0] } },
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

// Dec 11, her dad: "can we come up with more? Also for like all the drawings". Each new
// one went past an outside look first (Gemini Neon High, runs\home_dec11\d11_gags\neon):
// her drawing is the thing in the joke, a loved grown-up is in on it, and Mama, who she
// lights up for most, gets real jokes of her own. Each picture lists its endings
// strongest first: one she has never seen comes first, in this order.
const g = (id, joke, who, pose, spot, act, more = {}) => ({ id, joke, who, pose, spot, x: 0.46, enter: 'left', land: 'pop', act, ...more });
const NEW = {
  // Bear pops up out of Daddy's T-shirt collar beside his own head.
  twoHeads: g('daddy-has-two-heads', 'two-heads', 'daddy', 'daddy/twohead', 'down', [['wait', 350],
    ['both', ['move', 'prop', 'collar', 380], ['sound', 'boing']], ['wiggle', 'prop', 8, 2, 700, '50% 100%'], ['wait', 150], ['wiggle', 'person', 3, 2, 600]], { tuck: 0.385 }),
  hairbrush: g('mama-brushes-hair-with-chellar', 'hairbrush', 'mama', 'mama/brush', 'brush', [['wait', 250],
    ['stir', 'prop', 3, 1300], ['wait', 150], ['wiggle', 'person', 2, 2, 600]]),
  toothbrush: g('hiralba-brushes-teeth-with-cane', 'toothbrush', 'hiralba', 'hiralba/brush', 'brush', [['wait', 250],
    ['both', ['stir', 'prop', 4, 1200], ['wiggle', 'person', 2, 4, 1200], ['sound', 'bubble']], ['wait', 150], proud()]),
  pancake: g('mama-flips-star-pancake', 'pancake', 'mama', 'mama/pancake', 'pan', [['wait', 300],
    ['both', ['move', 'prop', 'air', 480], ['sound', 'whoosh']], ['both', ['move', 'prop', 'pan', 420], ['sound', 'pop']], ['squash', 'prop'],
    ['wait', 250], ['both', ['move', 'prop', 'air', 480], ['sound', 'whoosh']], ['wiggle', 'prop', 14, 1, 500]]),
  dhol: g('ba-plays-present-dhol', 'drum', 'ba', 'ba/dhol', 'drum', [['wait', 250],
    ...[0, 1, 2].map(() => ['both', ['squash', 'prop'], ['sound', 'knock'], ['hop', 'person', 0.02, 1, 360]]), ['wait', 120],
    ['both', ['squash', 'prop'], ['sound', 'boing'], ['hop', 'person', 0.035, 1, 420]]]),
  leash: g('mama-walks-present-on-leash', 'pet', 'mama', 'mama/leash', 'dog', [['wait', 250],
    ['both', ['walk', 0.56, 3, null], ['hop', 'prop', 0.06, 3, 1260]], ['both', ['wiggle', 'prop', 10, 3, 800, '50% 100%'], ['sound', 'boing']]], { x: 0.36 }),
  lion: g('mama-is-a-lion', 'lion', 'mama', 'mama/lion', 'mane', [['wait', 300],
    ['both', ['hop', 'person', 0.04, 1, 420], ['hop', 'prop', 0.04, 1, 420], ['sound', 'boing']], ['wait', 250], ['wiggle', 'person', 3, 2, 600]], { back: true }),
  baby: g('dada-is-a-baby', 'baby', 'dada', 'dada/baby', 'rattle', [['wait', 250],
    ['both', ['wiggle', 'prop', 22, 3, 900, '50% 100%'], ['sound', 'ding']], ['wait', 100], ['both', ['wiggle', 'prop', 22, 2, 600, '50% 100%'], ['sound', 'ding']],
    ['hop', 'person', 0.02, 2, 600]], { land: 'ding' }),
  cow: g('daddy-is-a-cow', 'cow', 'daddy', 'daddy/cow', 'bell', [['wait', 300],
    ['both', ['say', 'gag_moo'], ['wiggle', 'prop', 16, 2, 900, '50% 0%'], ['wiggle', 'person', 2, 2, 900]], ['wait', 250],
    ['both', ['sound', 'ding'], ['wiggle', 'prop', 12, 1, 500, '50% 0%']]], { enter: 'right', x: 0.5 }),
  sack: g('mama-hops-in-stocking', 'sack-race', 'mama', 'mama/sack', 'sack', [['wait', 200],
    ...[0, 1, 2].map(() => ['both', ['hop', 'person', 0.1, 1, 440], ['sound', 'boing']])]),
  puppet: g('bas-stocking-puppet-talks', 'puppet', 'ba', 'ba/puppet', 'hand', [['wait', 300],
    ...[0, 1, 2].map(() => ['both', ['flap', 'prop', 1, 300, 0.8], ['sound', 'pop']]), ['wait', 200], ['wiggle', 'person', 2, 2, 600]], { from: 1 }),
  hide: g('dada-hides-behind-tree', 'hiding', 'dada', 'dada/hide', 'front', [['wait', 400],
    ['wiggle', 'prop', 3, 2, 700, '50% 100%'], ['wait', 350], ['hop', 'person', 0.015, 2, 500]]),
  feed: g('mama-feeds-the-cookie', 'feed', 'mama', 'mama/feed', 'cookie', [['wait', 300],
    ['both', ['say', 'gag_nom'], ['hop', 'prop', 0.04, 3, 900]], ['wait', 200], ['wiggle', 'person', 2, 2, 600]]),
  fairy: g('dada-is-a-fairy', 'fairy', 'dada', 'dada/fairy', 'wand', [['wait', 250],
    ['both', ['wiggle', 'prop', 14, 2, 800, '50% 100%'], ['sound', 'twinkle'], ['hop', 'person', 0.03, 1, 500]], ['wait', 150], proud()]),
  shoulders: g('dada-gives-cookie-shoulder-ride', 'shoulder-ride', 'dada', 'dada/shoulders', 'ride', [['wait', 250],
    ['both', ['hop', 'person', 0.04, 2, 700], ['hop', 'prop', 0.04, 2, 700], ['sound', 'boing']], ['wait', 150], ['wiggle', 'prop', 6, 2, 600, '50% 100%']], { back: true }),
  // Mama kisses Daddy's cheek and her heart pops up out of the kiss. "Ewww!"
  mwah: g('mama-kisses-daddy-heart-pops', 'kiss', 'daddy', 'daddy/mwah', 'kiss', [['wait', 250],
    ['both', ['move', 'prop', 'above', 600], ['sound', 'pop']], ['wait', 120],
    ['both', ['squash', 'prop'], ['sound', 'boing']], ['wait', 160], ['squash', 'prop'], ['wait', 200], ['hop', 'person', 0.02, 1, 400]], { x: 0.44 }),
  cape: g('hiralba-kite-superhero-cape', 'cape', 'hiralba', 'hiralba/cape', 'cape', [['wait', 250],
    ['both', ['wiggle', 'prop', 5, 3, 1000, '50% 0%'], ['sound', 'whoosh']], ['wait', 150], proud()], { back: true }),
  rocket: g('ba-rocket-backpack', 'jetpack', 'ba', 'ba/rocket', 'pack', [['wait', 250],
    ['both', ['lift', 0.1, 900], ['sound', 'rocket']], ['wiggle', 'prop', 3, 2, 500]], { x: 0.44 }),
  row: g('daddy-rows-a-tiny-boat', 'tiny-boat', 'daddy', 'daddy/row', 'boat', [['wait', 250],
    ...[0, 1].map(() => ['both', ['wiggle', 'person', 5, 1, 700], ['sound', 'splash']]), ['wait', 150], proud()]),
  bootHands: g('daddy-wears-boots-on-hands', 'on-the-hands', 'daddy', 'daddy/boothands', ['bootL', 'bootR'], [['wait', 250],
    ...[0, 1, 2].map(() => ['both', ['wiggle', 'prop', 10, 1, 360], ['sound', 'pop']]), ['wait', 150], proud()]),
  fire: g('veer-puts-out-the-cake', 'firefighter', 'veer', 'veer/fire', 'cake', [['wait', 250],
    ['both', ['sound', 'splash'], ['wiggle', 'prop', 4, 2, 600, '50% 100%']], ['wait', 200], ['sound', 'drip'], proud()], { x: 0.4 }),
  campfire: g('hiralba-warms-hands-on-cake', 'campfire', 'hiralba', 'hiralba/warm', 'cake', [['wait', 300],
    ['wiggle', 'person', 2, 2, 900], ['wait', 200], ['both', ['hop', 'prop', 0.02, 1, 300], ['sound', 'twinkle']]], { x: 0.4 }),
  tutu: g('hiralba-umbrella-tutu', 'tutu', 'hiralba', 'hiralba/tutu', 'skirt', [['wait', 250],
    ['both', ['mirror'], ['sound', 'twinkle']], ['mirror'], ['wait', 150], proud()]),
  barbell: g('ba-lifts-pumpkin-weights', 'strongwoman', 'ba', 'ba/lift', ['endL', 'endR'], [['wait', 250],
    ['both', ['hop', 'person', 0.04, 2, 800], ['sound', 'boing']], ['wait', 150], proud()]),
  tummy: g('dadas-pumpkin-tummy', 'tummy', 'dada', 'dada/snowman', 'tummy', [['wait', 300],
    ['both', ['squash', 'prop'], ['sound', 'boing']], ['wait', 200], proud()]),
  boo: g('mama-scares-the-ghost', 'boo', 'mama', 'mama/boo', 'ghost', [['wait', 300],
    ['both', ['say', 'gag_boo'], ['move', 'prop', 'startled', 300], ['hop', 'person', 0.03, 1, 300]], ['wiggle', 'prop', 10, 3, 600]], { x: 0.4 }),
  laundry: g('ba-hangs-ghost-to-dry', 'laundry', 'ba', 'ba/laundry', 'line', [['wait', 300],
    ['both', ['wiggle', 'prop', 6, 3, 1200, '50% 0%'], ['sound', 'whoosh']], ['wait', 150], proud()], { x: 0.4 }),
  xylophone: g('veer-plays-skeleton-xylophone', 'xylophone', 'veer', 'veer/xylo', 'skeleton', [['wait', 250],
    ...['doctor_note1', 'doctor_note3', 'doctor_note5'].map(note => ['both', ['squash', 'prop'], ['sound', note]]), ['wait', 150], proud()], { x: 0.38 }),
  witchBeard: g('daddy-witch-hat-beard', 'beard', 'daddy', 'daddy/proud', 'pointy', [['wait', 300],
    ['both', ['wiggle', 'prop', 8, 2, 700, '50% 0%'], ['sound', 'boing']], ['wait', 150], proud()]),
  hang: g('ba-hangs-socks-on-reindeer', 'coat-rack', 'ba', 'ba/hang', 'rack', [['wait', 300],
    ['both', ['overlay', 'gags/prop-socks', 0.5, 0.16, 0.86], ['sound', 'boing']], ['wait', 200], ['wiggle', 'prop', 4, 2, 600, '50% 100%'], proud()], { x: 0.40 }),
  jumpRope: g('veer-jumps-the-rainbow', 'jump-rope', 'veer', 'veer/jumprope', 'rope', [['wait', 250],
    ...[0, 1, 2].map(() => ['both', ['hop', 'person', 0.1, 1, 460], ['sound', 'boing']])], { back: true }),
  eyebrows: g('daddy-rainbow-eyebrows', 'eyebrows', 'daddy', 'daddy/brows', ['browL', 'browR'], [['wait', 300],
    ['both', ['hop', 'prop', 0.05, 3, 1000], ['sound', 'boing']], ['wait', 200], ['wiggle', 'person', 2, 2, 600]]),
  grow: g('flower-grows-on-dadas-head', 'grow', 'dada', 'dada/water', 'sprout', [['wait', 300],
    ['both', ['sound', 'drip'], ['wiggle', 'prop', 6, 1, 500, '50% 100%']], ['wait', 200], ['both', ['move', 'prop', 'bloom', 700], ['sound', 'boing']],
    ['wiggle', 'prop', 6, 2, 700, '50% 100%'], proud()]),
  snail: g('mama-is-a-snail', 'snail', 'mama', 'mama/snail', 'shell', [['wait', 300],
    ['walk', 0.6, 2, null], ['wait', 150], ['both', ['wiggle', 'prop', 4, 2, 700, '50% 100%'], ['sound', 'boing']]], { x: 0.42 }),
  woof: g('the-cat-says-woof', 'wrong-sound', 'ba', 'ba/huh', 'beside', [['wait', 400],
    ['both', ['say', 'gag_woof'], ['hop', 'prop', 0.05, 2, 900]], ['wait', 250], ['wiggle', 'person', 3, 2, 600], ['hop', 'person', 0.02, 1, 400]], { x: 0.36 }),
  wings: g('daddy-has-butterfly-wings', 'wings', 'daddy', 'daddy/wings', 'wings', [['wait', 250],
    ['both', ['flap', 'prop', 3, 1100, 0.55], ['hop', 'person', 0.05, 3, 1100], ['sound', 'whoosh']], ['wait', 150], ['flap', 'prop', 1, 450, 0.7]], { back: true }),
  hobbyHorse: g('dada-rides-unicorn-hobby-horse', 'hobby-horse', 'dada', 'dada/gallop', 'head', [['wait', 250],
    ['walk', 0.6, 3, 'knock'], ['both', ['wiggle', 'prop', 8, 2, 600], ['sound', 'boing']]], { x: 0.4 }),
  steering: g('mama-drives-the-heart', 'steering-wheel', 'mama', 'mama/drive', 'wheel', [['wait', 250],
    ['both', ['wiggle', 'prop', 28, 2, 1100], ['wiggle', 'person', 3, 2, 1100], ['sound', 'beep']], ['wait', 150], ['hop', 'person', 0.02, 1, 400]]),
  horn: g('daddy-ice-cream-horn', 'horn', 'daddy', 'daddy/horn', 'horn', [['wait', 300],
    ['both', ['hop', 'person', 0.04, 2, 800], ['sound', 'twinkle']], ['wait', 200], proud()], { x: 0.42 }),
  hairBow: g('dada-butterfly-hair-bow', 'hair-bow', 'dada', 'dada/ears', 'bow', [['wait', 300],
    ['both', ['flap', 'prop', 2, 800, 0.7], ['sound', 'twinkle']], ['wait', 150], proud()]),
  babyMama: g('ba-made-mama-a-baby', 'baby-mama', 'ba', 'ba/cradle', 'face', [['wait', 300],
    ['both', ['wiggle', 'person', 3, 3, 1400, '50% 100%'], ['sound', 'twinkle']], ['wait', 200], proud()]),
  handbag: g('ba-house-handbag', 'handbag', 'ba', 'ba/purse', 'bag', [['wait', 250],
    ['both', ['walk', 0.58, 3, 'knock'], ['wiggle', 'prop', 8, 3, 1260, '50% 0%']], ['wait', 150], ['wiggle', 'prop', 10, 2, 700, '50% 0%']], { x: 0.38 }),
  broccoli: g('daddy-eats-tree-broccoli', 'wrong-food', 'daddy', 'daddy/broccoli', 'plate', [['wait', 300],
    ['both', ['hop', 'person', 0.03, 1, 420], ['sound', 'boing']], ['wait', 200], ['wiggle', 'prop', 8, 3, 800, '50% 100%'], ['wait', 150], ['hop', 'person', 0.02, 1, 360]]),
};

export const DRAWING_GAGS = Object.freeze({
  // Her own three open every shelf and come round most often.
  bearfriend: [
    NEW.twoHeads,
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
    NEW.hairbrush,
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
    NEW.babyMama,
    daddysMask('daddy-turns-into-mama'),
    smoochedByDaddy('daddy-smooches-mamas-picture'),
  ],

  // The Christmas shelf, in its order.
  candycane: [
    NEW.toothbrush,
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
    NEW.pancake,
    { id: 'daddy-star-shades', joke: 'glasses', who: 'daddy', pose: 'daddy/tada', spot: ['lensL', 'lensR'], x: 0.46, enter: 'up', land: 'pop',
      act: [['wait', 300], ['both', ['hop', 'person', 0.03, 2, 700], ['wiggle', 'prop', 8, 2, 700]], ['wait', 200], proud()] },
    NEW.fairy,
  ],
  present: [
    NEW.dhol,
    popsOut('ishan-pops-out-of-present', 'ishan', 'ishan/christmas-wave', 'box', 0.45),
    // The present walks in on Dada's legs, then lifts: it was Dada.
    walksIn('dada-walking-present'),
    { ...NEW.leash, from: 1 },
  ],
  bell: [
    NEW.baby,
    NEW.cow,
    { id: 'bell-on-daddys-beard', joke: 'under-the-chin', who: 'daddy', pose: 'daddy/tickle', spot: 'tip', x: 0.46, enter: 'left', land: 'ding',
      act: [['wait', 250], ['both', ['wiggle', 'prop', 16, 3, 900, '50% 0%'], ['wiggle', 'person', 2, 3, 900], ['sound', 'ding']], ['wait', 150], ['sound', 'ding'], proud()] },
    // Bells on her toes, as dancers wear them.
    { id: 'ba-bells-on-her-toes', joke: 'on-the-feet', who: 'ba', pose: 'ba/flap', spot: ['toeL', 'toeR'], x: 0.42, enter: 'left', land: 'ding', from: 1,
      act: [['wait', 250], ['both', ['hop', 'person', 0.03, 2, 700], ['wiggle', 'prop', 14, 2, 700, '50% 0%'], ['sound', 'ding']], ['wait', 120], ['both', ['hop', 'person', 0.03, 2, 700], ['sound', 'ding']]] },
  ],
  stocking: [
    NEW.sack,
    { id: 'dada-wears-stockings-on-ears', joke: 'on-the-ears', who: 'dada', pose: 'dada/ears', spot: ['earL', 'earR'], x: 0.46, enter: 'left', land: 'pop',
      act: [['wait', 300], ['both', ['wiggle', 'prop', 10, 3, 900, '50% 8%'], ['sound', 'boing']], ['wait', 150], proud()] },
    // Something is wriggling in her stocking: Chellar pops out of the top.
    popsOut('chellar-pops-out-of-stocking', 'chellar', 'chellar/sitting', 'stocking', 0.4),
    NEW.puppet,
  ],
  evergreen: [
    NEW.hide,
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
    NEW.feed,
    NEW.shoulders,
    ridesChellar('gingerbread-rides-chellar'),
  ],
  reindeer: [
    NEW.hang,
    copiedBy('veer-copies-reindeer', 'veer', 'veer/antlers'),
    earringsOnHiralBa('hiralba-reindeer-earrings', 'boing'),
  ],

  // The everyday shelf (after Christmas it comes first after her own three).
  sun: [
    // On the road her sun is its round face only; the mane needs its rays (the dots).
    { ...NEW.lion, from: 1 },
    { id: 'rayna-wears-sun-glasses', joke: 'glasses', who: 'rayna', pose: 'rayna/glasses', spot: ['lensL', 'lensR'], x: 0.44, enter: 'up', land: 'pop',
      act: [['wait', 300], ['hop', 'person', 0.03, 2, 700], ['wait', 200], ['wiggle', 'prop', 10, 2, 600]] },
    earringsOnHiralBa('hiralba-sun-earrings', 'boing'),
  ],
  rainbow: [
    NEW.jumpRope,
    NEW.eyebrows,
    // Upside down under his nose: a rainbow mustache.
    { ...mustacheOnDada('dada-rainbow-mustache'), spot: 'arch' },
  ],
  flower: [
    NEW.grow,
    { id: 'mama-sniffs-flower-and-sneezes', joke: 'sneeze', who: 'mama', pose: 'mama/sneeze', spot: 'nose', x: 0.36, enter: 'left', land: 'pop',
      act: [['wait', 300], ['wiggle', 'person', 3, 3, 900], ['both', ['say', 'doctor_achoo'], ['hop', 'person', 0.03, 1, 320], ['move', 'prop', 'blown', 520, 0.12]],
        ['wiggle', 'prop', 16, 2, 600], proud()] },
    sungByMama('mama-sings-into-flower'),
  ],
  house: [
    NEW.snail,
    NEW.handbag,
    walksIn('house-walks-on-dadas-legs'),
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
    NEW.woof,
    inDadasPocket('cat-in-dadas-pocket'),
  ],
  butterfly: [
    NEW.wings,
    sneezedByDada('butterfly-makes-dada-sneeze'),
    NEW.hairBow,
  ],
  fish: [
    phonedByDaddy('daddy-fish-phone', 'bubble'),
    copiedBy('hiralba-copies-fish', 'hiralba', 'hiralba/fishface', 'splash'),
  ],
  unicorn: [
    NEW.hobbyHorse,
    copiedBy('mama-is-a-unicorn', 'mama', 'mama/unicorn'),
  ],
  heart: [
    NEW.mwah,
    NEW.steering,
  ],
  icecream: [
    NEW.horn,
    // The cone is a microphone.
    sungByMama('mama-sings-into-ice-cream'),
  ],
  tree: [
    // On the road the leafy tree is only its two trunk lines (js/data/dressed/tree.js),
    // so the road brings the joke that works with two sticks, and the leaves' jokes
    // wait for the dots, where she draws the whole tree.
    scratchedByBa('ba-scratches-back-with-tree'),
    { ...NEW.broccoli, from: 1 },
    // Daddy's leafy hair.
    { ...onDaddysHead('tree-hat-on-daddy', 'boing'), from: 1 },
  ],
  veer: [
    ridesChellar('little-veer-rides-chellar'),
    inDadasPocket('little-veer-in-dadas-pocket'),
  ],

  // Arriving Jan 2: the family shelf.
  papercraftkite: [
    NEW.cape,
    // Up off the ground and stays up (Dec 11: an outside look saw his feet on the ground).
    { id: 'dada-flies-with-his-kite', joke: 'float', who: 'dada', pose: 'dada/kite-flying', spot: 'up', x: 0.46, enter: 'left', land: 'whoosh',
      act: [['wait', 300], ['both', ['lift', 0.32, 1600], ['wiggle', 'prop', 8, 3, 1600, '50% 100%'], ['sound', 'whoosh']], ['wait', 150], ['wiggle', 'prop', 6, 2, 900, '50% 100%']] },
  ],
  rocketship: [
    NEW.rocket,
    walksIn('rocket-walks-on-dadas-legs'),
  ],
  paperboat: [
    { id: 'captain-raynas-banana-spyglass', title: 'Captain Rayna’s banana spyglass', joke: 'banana-spyglass',
      who: 'rayna', pose: 'rayna/captain', spot: 'hat', x: 0.50, enter: 'left', land: 'pop',
      act: [['wait', 300], ['mirror'], ['wait', 400], ['mirror']] },
    NEW.row,
    { id: 'dada-paper-boat-shoes', joke: 'on-the-feet', who: 'dada', pose: 'dada/slippers', spot: ['shoeUp', 'shoeDown'], x: 0.46, enter: 'left', land: 'pop',
      act: [['wait', 250], ['both', ['wiggle', 'prop', 12, 3, 900, '50% 90%'], ['sound', 'splash']], ['wait', 150], proud()] },
  ],
  rainboots: [
    NEW.bootHands,
    earringsOnHiralBa('hiralba-boot-earrings', 'boing'),
  ],
  partycake: [
    NEW.fire,
    NEW.campfire,
  ],
  rainshade: [
    NEW.tutu,
    scratchedByBa('ba-scratches-back-with-umbrella'),
  ],

  // Halloween (October).
  pumpkin: [
    NEW.barbell,
    NEW.tummy,
  ],
  friendlyghost: [
    NEW.boo,
    NEW.laundry,
  ],
  spider: [
    // Eight cold feet: Dada gives the spider his stripy socks (the ones from his ears).
    g('dada-gives-spider-socks', 'socks', 'dada', 'dada/givesock', 'floor', [['wait', 300],
      ['both', ['overlay', 'gags/prop-socks', 0.5, 0.86, 0.6], ['sound', 'boing']], ['wait', 200], ['hop', 'prop', 0.04, 2, 600], proud()], { x: 0.34 }),
    inDadasPocket('spider-in-dadas-pocket'),
  ],
  skeleton: [
    NEW.xylophone,
    ridesChellar('skeleton-rides-chellar'),
  ],
  witchhat: [
    NEW.witchBeard,
    sungByMama('mama-sings-into-witch-hat'),
  ],
});

// Spelling mode (her dad, Dec 10: "this should be in the spelling mode and the drawing
// mode"). When she writes a word, its painted picture comes in as before; then someone
// she loves does one silly thing with that picture. Words that are also Draw along
// pictures share that picture's best joke (an outside look found a callback across the
// two fine at this age); the rest have their own. Keyed by the word as written.
const pick = (subject, id) => DRAWING_GAGS[subject].find(gag => gag.id === id);
export const WORD_GAGS = Object.freeze({
  HAT: [g('dadas-hat-on-his-foot', 'on-the-feet', 'dada', 'dada/slippers', 'hatFoot', [['wait', 250],
    ['both', ['wiggle', 'prop', 12, 3, 900, '50% 90%'], ['sound', 'boing']], ['wait', 150], proud()])],
  CAT: [NEW.woof, pick('chellarfriend', 'dada-is-a-cat')],
  SUN: [NEW.lion],
  BEAR: [NEW.twoHeads],
  BUG: [{ ...pick('caterpillar', 'caterpillar-tickles-daddy'), spot: 'cheek' }],
  BEE: [{ ...onMamasNose('bee-on-mamas-nose', 'boing'), spot: 'cheek' }],
  DOG: [{ ...pick('snowman', 'snowman-wears-daddys-glasses'), id: 'dog-wears-daddys-glasses',
    act: [['wait', 350], ['pose', 'daddy/missing-glasses', 'friend'], ['overlay', 'gags/prop-daddy-glasses', 0.36, 0.30, 0.5], ['sound', 'woof'], ['wait', 300], ['wiggle', 'person', 3, 2, 600], proud('prop')] }],
  PIG: [smoochedByDaddy('daddy-kisses-the-pig', 2)],
  COW: [g('daddy-moos-with-the-cow', 'cow', 'daddy', 'daddy/cow', 'beside', [['wait', 300],
    ['both', ['say', 'gag_moo'], ['wiggle', 'person', 2, 2, 900], ['hop', 'prop', 0.03, 2, 900]], ['wait', 200], ['hop', 'person', 0.02, 1, 400]], { x: 0.34 })],
  BUS: [walksIn('the-bus-walks-on-dadas-legs')],
  UNICORNKITTY: [pick('unicorn', 'mama-is-a-unicorn')],
  CANDY: [earringsOnHiralBa('hiralba-candy-earrings', 'boing')],
  BOO: [NEW.boo],
  GHOST: [NEW.laundry],
  PUMPKIN: [NEW.barbell],
  KITE: [NEW.cape],
  // From Jan 2 the Christmas scene is packed away and these three come in as plain
  // pictures (words.js JANUARY_WINTER_ART), so they share their Draw along picture's joke.
  STAR: [pick('star', 'mama-flips-star-pancake')],
  BELL: [pick('bell', 'dada-is-a-baby')],
  SNOW: [pick('snowman', 'dada-copies-snowman')],
});

/** The funny endings writing this word can bring (none for words without one). */
export function wordGagsFor(word) {
  return WORD_GAGS[String(word || '').toUpperCase()] || [];
}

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
/** Endings only spelling mode brings (the rest are shared with Draw along). */
export const WORD_GAG_IDS = Object.freeze([...new Set(Object.values(WORD_GAGS).flat().map(gag => gag.id))].filter(id => !GAG_IDS.includes(id)));
