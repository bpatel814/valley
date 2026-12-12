// Funny endings for Draw along. Dec 11, her dad's first 40 picks.
// Let her drawing start something. A grown-up copies it, it behaves like a
// living friend, or it does something big to someone she loves. Dada's sock
// ears can flap him off the ground. Mama roars and the ghost jumps.
// Give her a beat to spot the cause, then let her SEE the result with the
// sound off. Put the sound on the bite, splash or landing. Everyone is in
// on it. Leave a clear last picture and let a tap do it again.
// A new moustache, borrowed glasses or an object held like a tool is not a
// punchline. Keep a Funny ID for that same joke. A replacement gets a new ID.
// Some endings open on a harder rung (from 1 dots, 2 copy, 3 by heart).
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
  'daddy/proud':           { art: P + 'daddy/proud', h: 1, spots: { friend: [-.24,.55,.57,.61], face: [0.5, 0.2, 0.74, 0.32, 0], chin: [0.5, 0.425, 0.66, 0.19, 0], beard: [0.5, 0.47, 0.36, 0.20, 0], under: [0.5, 0.5, 0.5, 0.32, 180], pointy: [0.5, 0.47, 0.86, 0.34, 180] } },
  'daddy/smooch':          { art: P + 'daddy/smooch', h: 1, spots: { friend: [-.30,.55,.62,.7], hands: [0.5, 0.55, 0.5, 0.25, 0], kiss: [0.5, 0.43, 0.5, 0.25, 0] } },
  'daddy/tickle':          { art: P + 'daddy/tickle', h: 1, spots: { friend: [-.30,.55,.62,.7], beard: [0.5, 0.37, 0.64, 0.21, 0], near: [1.0, 0.2, 0.55, 0.3, -10], cheek: [0.82, 0.21, 0.55, 0.3, -18], tip: [0.5, 0.47, 0.34, 0.2, 0] } },
  'daddy/lick':            { art: P + 'daddy/lick', h: 1, spots: { hands: [0.28, 0.53, 0.56, 0.32, 0] } },
  'dada/laughing':         { art: P + 'dada/laughing', h: 0.98, spots: { cover: [0.5, 0.33, 1.7, 0.80, 0], peekout: [0.5, 0.58, 1.6, 0.58, 0],
    helmet: [0.5, 0.13, 1.0, 0.36, 0], band: [0.5, 0.04, 1.2, 0.26, 0], beside: [1.22, 0.58, 0.92, 0.62, 0], inpocket: [0.62, 0.60, 0.40, 0.30, 0], pocket: [0.62, 0.32, 0.40, 0.30, 0] } },
  'dada/kite-flying':      { art: P + 'dada/kite-flying', h: 0.88, spots: { up: [0.92, -0.055, 0.5, 0.3, 0] } },
  'dada/sneeze':           { art: P + 'dada/sneeze', h: 1.02, spots: { nose: [0.04, 0.24, 0.44, 0.24, -10], blown: [-0.30, 0.10, 0.44, 0.24, -30] } },
  'dada/ears':             { art: P + 'dada/ears', h: 1, spots: { earL: [0.05, 0.38, 0.58, 0.40, 22, 1], earR: [0.95, 0.38, 0.58, 0.40, -22], bow: [0.68, 0.02, 0.80, 0.29, 18] } },
  'dada/slippers':         { art: P + 'dada/slippers', h: 1, spots: { hook: [1.02,.62,.43,.5,174], shoeUp: [0.87, 0.53, 0.30, 0.20, -20], hatFoot: [0.87, 0.48, 0.56, 0.30, -14], shoeDown: [0.30, 0.91, 0.30, 0.20, 0, 1] } },
  'dada/cat':              { art: P + 'dada/cat', h: 0.6, spots: { front: [1.14, 0.50, 0.56, 0.82, 0] } },
  'dada/snowman':          { art: P + 'dada/snowman', h: 1, spots: { beside: [1.25, 0.62, 0.8, 0.75, 0], tummy: [0.50, 0.56, 0.48, 0.30, 0] } },
  'dada/puff':             { art: P + 'dada/puff', h: 1, spots: { mouth: [0.02, 0.33, 0.52, 0.40, -90], away: [-0.9, -0.2, 0.52, 0.40, -200] } },
  'mama/sneeze':           { art: P + 'mama/sneeze', h: 1.0, spots: { nose: [0.66, 0.22, 0.44, 0.24, 10], blown: [1.12, 0.06, 0.44, 0.24, 30] } },
  'mama/unicorn':          { art: P + 'mama/unicorn', h: 1, spots: { beside: [1.25, 0.45, 0.8, 0.6, 0] } },
  'ba/flap':               { art: P + 'ba/flap', h: 1, spots: { beside: [1.12, 0.30, 0.5, 0.32, 0], toeL: [0.26, 0.84, 0.36, 0.22, -10], toeR: [0.45, 0.93, 0.36, 0.22, 10] } },
  'hiralba/fishface':      { art: P + 'hiralba/fishface', h: 1, spots: { beside: [1.3, 0.40, 0.8, 0.36, 0] } },
  'veer/antlers':          { art: P + 'veer/antlers', h: 0.92, spots: { beside: [1.25, 0.36, 0.75, 0.5, 0] } },
  'ishan/christmas-wave':  { art: P + 'ishan/christmas-wave', h: 0.92, spots: { box: [0.56, 0.68, 0.92, 0.66, 0] } },
  'ishan/reach':           { art: P + 'ishan/reach', h: 1.02, spots: { pogo: [.49,1.14,.34,.44], arch: [.5,.99,1.28,.5], string: [0.84, 0.34, 0.49, 0.36, 0] } },
  'rayna/glasses':         { art: P + 'rayna/glasses', h: 0.8, spots: { lensL: [0.40, 0.285, 0.27, 0.21, -8], lensR: [0.63, 0.262, 0.27, 0.21, 6] } },
  'rayna/captain':         { art: P + 'rayna/captain', h: 0.93, spots: { hat: [0.46, -0.115, 1.18, 0.42, -5] } },
  // Dec 11 (more endings, for every picture; runs\home_dec11\d11_gags).
  'mama/pancake':          { art: P + 'mama/pancake', h: 1.5, spots: { pan: [0.16, 0.50, 0.30, 0.13, -8], air: [0.21, 0.30, 0.30, 0.16, 15] } },
  'ba/dhol':               { art: P + 'ba/dhol', h: 1.02, spots: { drum: [0.47, 0.585, 0.62, 0.27, 0] } },
  'mama/leash':            { art: P + 'mama/leash', h: 1, spots: { dog: [0.89, 0.85, 0.26, 0.25, 0] } },
  'ba/huh':                { art: P + 'ba/huh', h: 1.15, spots: { tree: [1.05,.66,.67,.7], beside: [0.98, 0.42, 0.50, 0.34, 0] } },
  'dada/water':            { art: P + 'dada/water', h: 1.26, spots: { sprout: [0.60, 0.17, 0.14, 0.08, 0], bloom: [0.60, 0.085, 0.40, 0.23, 0] } },
  'mama/lion':             { art: P + 'mama/lion', h: 1.35, spots: { friend: [1.13,.68,.57,.44], mane: [0.50, 0.40, 1.30, 0.68, 0] } },
  'mama/snail':            { art: P + 'mama/snail', h: 0.75, spots: { shell: [0.45, 0.56, 0.36, 0.50, 0] } },
  'veer/jumprope':         { art: P + 'veer/jumprope', h: 1.12, spots: { rope: [0.50, 0.85, 1.02, 0.46, 180] } },
  'dada/gallop':           { art: P + 'dada/gallop', h: 1, spots: { head: [0.87, 0.35, 0.36, 0.30, 0] } },
  'daddy/broccoli':        { art: P + 'daddy/broccoli', h: 1, spots: { plate: [0.84, 0.42, 0.44, 0.38, 0] } },
  'daddy/wings':           { art: P + 'daddy/wings', h: 1.25, spots: { wings: [0.50, 0.47, 1.9, 0.62, 0] } },
  'dada/givesock':         { art: P + 'dada/givesock', h: 0.85, spots: { floor: [1.08, 0.84, 0.52, 0.32, 0] } },
  'daddy/mwah':            { art: P + 'daddy/mwah', h: 1.38, spots: { kiss: [0.48, 0.33, 0.16, 0.10, 0], above: [0.48, 0.14, 0.44, 0.24, 0] } },
  'daddy/horn':            { art: P + 'daddy/horn', h: 1.05, spots: { horn: [0.66, 0.10, 0.30, 0.26, -135] } },
  'daddy/cow':             { art: P + 'daddy/cow', h: 0.62, spots: { bell: [0.76, 0.61, 0.30, 0.37, 0], beside: [1.22, 0.46, 0.62, 0.95, 0] } },
  'dada/baby':             { art: P + 'dada/baby', h: 0.88, spots: { beside: [1.2,.49,.56,.57], rattle: [0.30, 0.25, 0.26, 0.24, -8] } },
  'mama/sack':             { art: P + 'mama/sack', h: 1.05, spots: { sack: [0.49, 0.75, 0.56, 0.44, 0] } },
  'ba/puppet':             { art: P + 'ba/puppet', h: 1, spots: { hand: [0.74, 0.20, 0.32, 0.56, -120] } },
  'mama/feed':             { art: P + 'mama/feed', h: 1.05, spots: { cookie: [0.94, 0.48, 0.42, 0.50, 0] } },
  'ba/hang':               { art: P + 'ba/hang', h: 1.05, spots: { rack: [0.80, 0.30, 0.50, 0.40, 0] } },
  'dada/fairy':            { art: P + 'dada/fairy', h: 1.1, spots: { wand: [0.88, 0.19, 0.30, 0.22, 0] } },
  'dada/shoulders':        { art: P + 'dada/shoulders', h: 1.2, spots: { ride: [0.50, 0.27, 0.70, 0.42, 0] } },
  'hiralba/cape':          { art: P + 'hiralba/cape', h: 1, spots: { cape: [0.80, 0.40, 1.5, 0.80, 22] } },
  'ba/rocket':             { art: P + 'ba/rocket', h: 0.9, spots: { pack: [0.46, 0.645, 0.26, 0.80, 90] } },
  'daddy/row':             { art: P + 'daddy/row', h: 1.08, spots: { fish: [-.04,.77,.32,.31], boat: [0.50, 0.66, 1.0, 0.50, 0] } },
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
  'rayna/counting': { art: 'people/rayna/counting', h: 0.86, spots: { beside: [1.24,.48,.7,.55] } },
  'rayna/giggle': { art: 'people/rayna/giggle', h: 0.86, spots: { beside: [1.24,.48,.7,.55] } },
  'dada/squint': { art: 'people/dada/squint', h: 0.86, spots: { beside: [1.24,.48,.7,.55] } },
  'dada/kite-cheer': { art: 'people/dada/kite-cheer', h: 0.86, spots: { beside: [1.24,.48,.7,.55] } },
  'ba/garba': { art: 'people/ba/garba', h: 0.86, spots: { below: [.50,1,1.2,.46], beside: [1.24,.48,.7,.55] } },
  'dada/dandiya': { art: 'people/dada/dandiya', h: 0.86, spots: { beside: [1.24,.48,.7,.55] } },
  'dada/pulling': { art: 'people/dada/pulling', h: 0.88, spots: { hook: [-.22,.8,.43,.53,175] } },
  'dada/balance': { art: 'people/dada/balance', h: 0.82, spots: { left: [.405,1.105,.3,.42], right: [.79,.925,.3,.42], beside: [1.22,.58,.67,.6] } },
  'chellar/crouch': { art: 'gags/chellar-crouch', h: 0.45, spots: { toy: [1.1,.53,.51,.72] } },
  'chellar/pounce': { art: 'gags/chellar-pounce', h: 0.45, spots: { toy: [1.1,.53,.51,.72] } },
  'veer/chasing': { art: 'people/veer/chasing', h: 0.85, spots: { friend: [1.16,.58,.65,.61] } },
});

// Each beat can run two tracks together. A path is a series of [right, down,
// degrees, width scale, height scale] from rest in hundredths of stage height.
// A final [] returns to rest. 'solo' moves only the actor, 'person' carries the
// picture too. A number picks a single copy of her picture (left/right ear).
const g = (id, joke, who, pose, spot, act, more = {}) => ({ id, joke, who, pose, spot, x: 0.46, enter: 'left', land: 'pop', act, ...more });
const path = (target, ms, ...frames) => ['path', target, ms, frames];
const ink = (ms, ...frames) => path('prop', ms, ...frames);
const solo = (ms, ...frames) => path('solo', ms, ...frames);
const carry = (ms, ...frames) => path('person', ms, ...frames);
const guest = (ms, ...frames) => path('guest', ms, ...frames);
const beat = (cue, ...steps) => ['both', ...(cue ? [['sound', cue]] : []), ...steps];
const pause = ms => ['wait', ms];
const after = (ms, ...steps) => ['chain', pause(ms), ...steps];
const reveal = (key, x, y, height, behind = false) => ['guest', key, x, y, height, behind];
const hop = (who, h = .1, ms = 420) => ['hop', who, h, 1, ms];
const squash = (who = 'prop') => ['squash', who];

// The drawing teaches the person a move. Wait for an answer, then do it together.
function copycat(id, who, pose, sound, answer, move, spot = 'beside', x = .34) {
  return g(id, 'copycat', who, pose, spot, [
    beat(sound, ink(480, ...move, [])), pause(160),
    beat(answer, solo(540, ...move, [])), pause(110),
    beat('spring', carry(640, [0, 2, 0, 1.04, .94], [1, -13, 7], [-1, -9, -6], [])),
  ], { x });
}
const walksIn = id => g(id, 'walking', 'dada', 'dada/laughing', 'cover', [
  beat('patter', ['walk', .5, 3, null], after(470, ['sound', 'patter'])), pause(180),
  beat('spring', ['move', 'prop', 'peekout', 360], solo(460, [0, -6], [])), ['wiggle', 'prop', 6, 1, 360],
], { x:.25, enter:'none' });
const ridesChellar = id => g(id, 'ride', 'chellar', 'chellar/trot', 'back', [
  beat('patter', ['run', .58, 850]), pause(110),
  beat('meow', ink(780, [6,-16,20], [9,-19,30], [3,-7,8], []), solo(590, [-5,2,-5], [])),
  beat('squeak', squash()),
], { x:.27 });
const popsOut = (id, who, pose, spot, popout) => g(id, 'pop-out', who, pose, spot, [
  beat('squeak', ink(340, [-2,0,-9], [2,0,8], [])), pause(270),
  beat('stretch', ink(330, [0,2,0,1.14,.84])),
  beat('spring', ['rise', 560], ink(400, [0,-3,4,.93,1.15], [])),
  beat(who === 'chellar' ? 'meow' : 'squeak', solo(460, [0,-17,-6], [0,-13])),
], { popout, enter:'none' });
const slippers = (id, cue) => g(id, 'on-the-feet', 'dada', 'dada/slippers', ['shoeUp','shoeDown'], [
  beat(cue, path(0,380,[2,-6,-18],[])), beat(cue, path(1,360,[-1,-6,12],[])), pause(120),
  beat('spring', carry(760, [0,2,0,1,.94], [6,-15,-12], [12,-11,5], [13,0,3], [12,0])),
]);
const sneeze = (id, who) => g(id, 'sneeze', who, who+'/sneeze', 'nose', [
  beat('mandir_sniff', ['wiggle','prop',14,2,550]), ['shake','solo',450],
  beat(null, ['say','doctor_achoo'], solo(580, [0,-9,-9], []), ['move','prop','blown',530,.14]),
  beat('squeak', ['wiggle','prop',20,2,540]),
], { x:who === 'dada' ? .59 : .39 });
const leash = id => g(id, 'pet', 'mama', 'mama/leash', 'dog', [
  beat('patter', ['walk', .44, 2, null], ['hop','prop',.04,3,840]), pause(140),
  beat('woof', ink(410, [2,-6,-13], [])), pause(100),
  beat('spring', carry(690, [1,0,-3], [12,-9,8], [21,-4,5], [19,0]), after(270,['sound','patter'])),
], { x:.29 });
const launch = (id, who, pose, spot, kind, more = {}) => g(id, kind, who, pose, spot, [
  beat('stretch', ink(330, [0,-3,-8,1.12], [])), beat('squeak', hop('person',.035,300)), pause(170),
  beat('slide_up', carry(1200, [-3,-3,-4], [3,-13,4], [6,-20,7], [-1,-17,-3], [-5,-19,-6]), after(510,['sound','whoosh'])),
], more);
const magic = (id, who, pose, spot, key, x, y, h, cue, more = {}) => g(id, 'hatching', who, pose, spot, [
  beat('stretch', ['shake','prop',520]), pause(110), reveal(key,x,y,h,true),
  beat('spring', guest(590,[0,-12,-8,1.1],[]), ink(650, [0,2,0,1.2,.7], [2,-4,9], [])),
  beat(cue, guest(490, [-2,-3,-8], [2,-1,6], [])),
], more);

// A guest has a separate track. The child sees who started it and who got carried off.
const NEW = {
  pancake: g('mama-flips-star-pancake','pancake','mama','mama/pancake','pan',[
    beat('whoosh', ink(670, [-2,-16,90], [0,-25,180], [1,-19,270], [0,0,360])),
    beat('shop_plop', ink(260, [0,1,360,1.2,.65], [0,0,360])), pause(150),
    beat('slide_up', ink(680, [-2,-20,500], [2,-40,640], [5,-45,720,1.3])),
    beat('twinkle', ink(530, [3,-34,735,1.1], [2,-28,720])),
  ]),
  leash: leash('mama-walks-present-on-leash'),
  lion: g('mama-is-a-lion','lion','mama','mama/lion','mane',[
    beat('meow', solo(430,[0,3,-5,.92],[])), pause(230),
    beat('roar', carry(740,[0,3,0,.92],[0,-5,0,1.17],[0,-4,-5,1.13],[]), ink(710,[0,0,-10,1.22],[0,0,8,1.08],[])),
    beat('squeak', ink(340,[0,-2,7],[])),
  ], { back:true, x:.5 }),
  baby: g('dada-is-a-baby','baby','dada','dada/baby','rattle',[
    beat('ding',['wiggle','prop',25,2,560,'50% 100%']), pause(180),
    beat('mandir_rattle',['wiggle','prop',28,3,700], ['wiggle','solo',10,3,700]), beat('spring',hop('person',.14)),
  ]),
  cow: g('daddy-is-a-cow','cow','daddy','daddy/cow','bell',[
    beat('ding',['wiggle','prop',27,2,530,'50% 0%']), pause(170),
    beat(null,['say','gag_moo'],carry(850,[0,-5,-9],[3,0,3],[])), beat('ding',['wiggle','prop',26,2,580,'50% 0%']),
  ], { x:.5 }),
  sack: g('mama-hops-in-stocking','sack-race','mama','mama/sack','sack',[
    beat('squeak', carry(380, [3,-4,4],[5,0])), beat('boing',carry(460,[9,-9,-8],[13,0])),
    beat('stretch',carry(300,[13,4,0,1.07,.89])), beat('spring',carry(690,[20,-14,8],[24,-20,12],[27,-14,6],[30,0])),
    beat('shop_plop',squash()),
  ], { x:.35 }),
  feed: g('mama-feeds-the-cookie','feed','mama','mama/feed','cookie',[
    beat('chomp', ink(440,[-4,-1,-14],[0,0,0,1.14])), pause(210),
    beat('chomp', ink(470,[-6,-3,-12,1.12],[2,-2,0,1.42])), pause(170),
    beat(null,['say','gag_nom'], ink(710,[-3,-4,8,1.32],[3,-9,0,1.65],[3,-3,0,1.5]), solo(630,[-4,0,-6],[])),
  ], { x:.36 }),
  fairy: g('dada-is-a-fairy','fairy','dada','dada/fairy','wand',[
    beat('twinkle',['wiggle','prop',25,2,540,'50% 100%']), pause(170),
    beat('slide_up', carry(720,[2,-4,6],[4,-16,12],[1,-18,3])),
    beat('deflate', carry(650,[-5,-13,-12],[-7,-7,5],[-7,0])), beat('squeak',carry(300,[-6,-6,6],[-5,-4])),
  ]),
  shoulders: g('dada-gives-cookie-shoulder-ride','shoulder-ride','dada','dada/shoulders','ride',[
    beat('patter', ['walk',.5,2,null], ['hop','prop',.045,2,840]), pause(130),
    beat('spring', solo(530,[0,-9,6],[]), ink(840,[0,-4],[1,-18,14],[-2,-12,-12],[])),
    beat('shop_plop', squash()),
  ], { back:true, x:.36 }),
  mwah: g('mama-kisses-daddy-heart-pops','kiss','daddy','daddy/mwah','kiss',[
    beat('mwah', ink(270,[0,0,0,.4])), beat('pop',['move','prop','above',540], ink(560,[0,-6,-8,1.24],[])),
    pause(130), beat('doctor_heartbeat',ink(710,[0,0,0,1.22],[],[0,0,0,1.35],[]),carry(710,[0,-3],[],[0,-5],[])),
  ], { x:.5 }),
  cape: g('hiralba-kite-superhero-cape','cape','hiralba','hiralba/cape','cape',[
    beat('stretch',['flap','prop',2,570]), beat('whoosh', ['lift',.18,790], ['wiggle','prop',13,3,790]), beat('squeak', ['flap','prop',1,350]),
  ], { back:true }),
  row: g('daddy-rows-a-tiny-boat','tiny-boat','daddy','daddy/row','boat',[
    beat('paddle',carry(560,[-2,0,-6],[6,-3,4],[8,0])), beat('paddle',carry(540,[7,0,5],[14,-4,-6],[16,0])), pause(110),
    beat('splash', carry(780,[12,-5,-12],[3,-13,-18],[-2,-6,7],[]), after(440,['sound','paddle'])),
  ], { x:.43 }),
  barbell: g('ba-lifts-pumpkin-weights','strongwoman','ba','ba/lift',['endL','endR'],[
    beat('stretch', carry(450,[0,6,0,1,.88])), beat('spring',carry(610,[0,-9,-5],[]),ink(720,[0,-12],[0,-19,20],[])),
    beat('shop_thunk',carry(430,[0,5,0,1.05,.89],[])),
  ]),
  boo: g('mama-scares-the-ghost','boo','mama','mama/boo','ghost',[
    beat('squeak', ink(480,[-4,0,-10],[])), pause(240),
    beat(null,['say','gag_boo'], solo(470,[6,-6,11,1.12],[]), after(145, beat('spring',['move','prop','startled',360],ink(570,[8,-13,20,.72],[5,-5,-15],[])))),
    beat('deflate', ink(670,[3,-2,12,.9],[-3,4,-14,.8],[0,0,0,.86])),
  ], { x:.38 }),
  laundry: g('ba-hangs-ghost-to-dry','laundry','ba','ba/laundry','line',[
    beat('whoosh',['wiggle','prop',26,3,810,'50% 0%']), pause(125),
    beat('slide_up',carry(930,[2,-5,4],[-2,-12,-4],[0,-9]),['wiggle','prop',18,3,930,'50% 0%']),
  ], { x:.4 }),
  grow: g('flower-grows-on-dadas-head','grow','dada','dada/water','sprout',[
    beat('drip',squash()), beat('drip', ink(360,[0,-2,8,1.6],[])),pause(170),
    beat('spring',['move','prop','bloom',520], ink(560,[0,-5,-7,1.27],[]),solo(520,[0,3,0,1,.94],[])),
    beat('twinkle',['wiggle','prop',22,2,690,'50% 100%']),
  ]),
  woof: g('the-cat-says-woof','wrong-sound','ba','ba/huh','beside',[
    beat('meow',ink(550,[0,-3,7],[])), pause(230),
    beat(null,['say','gag_woof'],ink(480,[-4,-5,-12,1.3],[]),after(210,beat('spring',hop('solo',.14,520)))),
    beat('woof',hop('prop',.065)),
  ], { x:.35 }),
  hobbyHorse: g('dada-rides-unicorn-hobby-horse','hobby-horse','dada','dada/gallop','head',[
    beat('patter',carry(460,[6,-6,-6],[9,0,5])), beat('patter',carry(420,[13,-9,-9],[17,0,4])),
    beat('twinkle',ink(380,[0,-1,-13],[])),beat('slide_up',carry(800,[20,-7,-9],[25,-19,-13],[28,-16,-7])),
  ], { x:.34 }),
};

// Put the strongest first. A clean repeat gets an unseen ending when one is left.
export const DRAWING_GAGS = Object.freeze({
  bearfriend: [
    g('bear-roars-daddy-shrinks','shrink','daddy','daddy/looking','friend',[
      beat('squeak',ink(350,[0,-3,5],[])), pause(210),
      beat('roar',ink(650,[0,4,0,.88],[1,-5,-6,1.64],[0,-4,0,1.55]),
        after(220,solo(530,[5,-8,15,.8],[2,24,0,.4]))),
      beat('squeak',solo(410,[2,19,-8,.4],[2,24,0,.4])),
    ], { x:.68, title:'Bear roars. Daddy shrinks!' }),
    g('bear-on-daddys-head','where-is-it','daddy','daddy/looking','head',[
      beat('patter',['mirror']), pause(270),beat('patter',['mirror']), pause(200),
      beat('squeak',ink(550,[-9,-5,-17],[8,-4,14],[])), ['mirror'], pause(180), ['mirror'],
    ]),
    slippers('dada-wears-bear-slippers','squeak'),
    g('bear-plays-peekaboo-with-rayna','peek','rayna','rayna/counting','beside',[
      beat('shh',ink(520,[-30,2,8,.38])), pause(290),
      beat('spring',['pose','rayna/giggle','beside'],ink(610,[2,-13,-12,1.23],[])), pause(130),
      beat('squeak',hop('solo')), beat('squeak',hop('prop')),
    ], { x:.32, back:true, from:1 }),
  ],
  chellarfriend: [
    copycat('dada-is-a-cat','dada','dada/cat','meow', 'purr', [[0,4,5,1.04,.86],[-3,-7,-7]], 'front', .33),
    g('chellar-teaches-mama-to-roar','roar-off','mama','mama/lion','friend',[
      beat('meow', ink(390,[0,-6,10],[])), beat('roar',solo(640,[4,-2,6,1.14],[])), pause(170),
      beat('roar',ink(690,[-4,-6,-9,1.6],[0,-3,0,1.42]),after(220,solo(620,[-8,-7,-14],[-4,0]))),
    ], { x:.33 }),
    leash('chellar-takes-mama-for-a-walk'),
    g('chellar-chases-a-tiny-daddy','chase','daddy','daddy/tickle','friend',[
      beat('purr',solo(510,[1,22,0,.45])), pause(130),beat('meow',ink(340,[5,-6,-8,1.24],[6,0,0,1.24])),
      beat('patter',solo(870,[6,14,8,.45],[11,22,0,.45],[15,13,12,.45],[19,22,0,.45]),
        ink(900,[8,0,0,1.25],[15,-12,8,1.4],[26,1,0,1.4]),after(340,['sound','patter'])),
    ], { x:.62,from:1 }),
  ],
  mamaportrait: [
    g('mama-blows-daddy-a-giant-kiss','flying-kiss','daddy','daddy/smooch','friend',[
      beat('mwah',ink(320,[0,0,0,.9],[3,-2,12])), reveal('stickers/draw_heart',-18,46,20),
      beat('slide_up',guest(640,[-3,-10,0,.65],[7,-17,-8,1.15],[18,-9,0,1.7])),
      beat('pop',guest(650,[15,-21,6,1.5],[8,-35,0,1.26]),['pose','daddy/proud','friend'],solo(530,[4,-8,9],[])),
    ], { x:.67 }),
    g('mama-turns-dada-into-a-baby','baby-spell','dada','dada/laughing','beside',[
      beat('twinkle',ink(660,[0,-4,-20],[-3,-8,20],[])),pause(120),
      beat('spring',['pose','dada/baby','beside']),beat('mandir_rattle',solo(620,[0,-4,-10],[0,-5,10],[])),
    ], { x:.32 }),
    g('daddy-smooches-mamas-picture','smooch','daddy','daddy/smooch','hands',[
      ['move','prop','kiss',270],beat('mwah',squash()),['move','prop','hands',270],pause(100),
      beat('mwah',ink(510,[0,-7,6,1.5],[]),after(185,beat('spring',hop('solo',.14)))),
    ]),
  ],
  candycane: [
    g('dada-fishes-up-chellar','fishing','dada','dada/pulling','hook',[
      beat('stretch',ink(510,[0,3,10],[-2,-4,-7]),solo(500,[2,0,6],[])),pause(180),
      reveal('gags/chellar-crouch',-47,0,20),
      beat('splash',guest(470,[0,-6,10],[]),ink(470,[-1,0,-3])),
      beat('meow',guest(670,[3,-12,8],[4,-8,4]),ink(670,[2,-14,7],[3,-10,5]),solo(680,[4,0,9],[])),
    ], { x:.68 }),
    g('ishan-bounces-on-a-candy-cane','pogo','ishan','ishan/reach','pogo',[
      beat('stretch',ink(350,[0,5,0,1.14,.72]),solo(350,[0,9])),
      beat('spring',carry(640,[0,-13,-6],[]),ink(210,[]),solo(210,[])),pause(150),
      beat('slide_up',solo(870,[2,-16,9],[4,-27,13],[1,-16,6],[]),ink(440,[0,4,0,1.15,.74],[])),beat('squeak',squash()),
    ], { floor:.26 }),
    g('dada-walks-on-candy-cane-stilts','stilts','dada','dada/balance',['left','right'],[
      beat('knock',path(0,390,[-3,-6,-9],[]),carry(410,[2,-3,-5],[4,0])),
      beat('knock',path(1,390,[3,-7,9],[]),carry(410,[6,-3,6],[9,0])),
      beat('stretch',carry(480,[9,6,0,1.08,.85])), beat('spring',carry(740,[12,-16,10],[15,-12,5],[16,0])),
    ], { x:.4, floor:.16 }),
    g('candy-cane-hooks-dadas-sock','catch','dada','dada/slippers','hook',[
      beat('patter',ink(490,[8,9,25],[])),pause(150),beat('pop',['overlay','meadow-gifts/sock',.63,.24,.76]),
      beat('whoosh',ink(640,[9,-16,22],[6,-26,-12]),solo(640,[-4,0,-6],[])),beat('squeak',['wiggle','solo',5,1,360]),
    ], { from:1,x:.37 }),
  ],
  ornament: [
    g('chellar-pounces-and-the-ornament-escapes','pounce','chellar','chellar/crouch','toy',[
      beat('purr',solo(430,[0,3,2,1.1,.8])),pause(170),solo(90,[]),
      beat('spring',['pose','chellar/pounce','toy'],solo(600,[9,-18,-12],[17,-6,9],[15,0]),ink(650,[-8,-30,-100],[-33,-42,-210],[-60,-4,-360])),
      beat('squeak',['pose','chellar/crouch','toy']),solo(310,[14,0,0,-1,1]),
    ], { x:.37 }),
    g('ba-bounces-an-ornament-and-up-goes-ba','rebound','ba','ba/huh','beside',[
      beat('shop_plop',ink(520,[0,31,80],[0,0,160])),beat('shop_plop',ink(650,[-6,27,200],[-19,33,290],[-42,39,360])),
      beat('spring',solo(720,[0,-15,9],[0,-22,5],[0,-12]),ink(600,[-42,44,360,1.28,.71],[-42,39,360])),
    ], { x:.38, back:true }),
    launch('ishan-floats-off-with-an-ornament','ishan','ishan/reach','string','float'),
  ],
  star: [
    NEW.pancake, NEW.fairy,
    g('a-star-wakes-sleepy-dada','wake','dada','dada/squint','beside',[
      beat('snore',solo(600,[2,4,12],[])),beat('twinkle',ink(580,[-11,-20,-90],[-22,-30,-180],[-29,-19,-270])),
      beat('ding',['pose','dada/kite-cheer','beside'],ink(520,[-14,-30,-315],[0,-23,-360])),beat('patter',hop('solo')),
    ], { x:.36 }),
  ],
  present: [
    NEW.leash,
    popsOut('ishan-pops-out-of-present','ishan','ishan/christmas-wave','box',.3),
    walksIn('dada-walking-present'),
    g('ba-plays-present-dhol','drum','ba','ba/dhol','drum',[
      ...[0,1,2].map(() => beat('mandir_dhol',ink(320,[0,1,0,1.2,.8],[]))), pause(170),
      beat('spring',solo(640,[0,-14,7],[]),ink(520,[0,1,0,1.25,.65],[])),
    ], { from:1 }),
  ],
  bell: [
    NEW.baby, NEW.cow,
    g('the-bell-makes-ba-dance','dance','ba','ba/garba','beside',[
      beat('ding',ink(340,[0,0,-30],[])),beat('patter',solo(450,[0,-8,12],[])),pause(160),
      beat('ding',ink(300,[0,0,32],[])),beat('patter',solo(410,[0,-10,-13],[])),beat('jingle',['mirror'],hop('person')),
    ], { x:.36 }),
  ],
  stocking: [
    g('dada-wears-stockings-on-ears','on-the-ears','dada','dada/ears',['earL','earR'],[
      beat('squeak',['wiggle',0,34,1,370,'50% 6%']),pause(120),beat('squeak',['wiggle',1,34,1,370,'50% 6%']),pause(170),
      beat('slide_up',['wiggle',0,47,4,1120,'50% 6%'],['wiggle',1,-47,4,1120,'50% 6%'],carry(1120,[0,-3],[2,-12,-4],[-2,-18,5],[0,-14])),
    ]),
    NEW.sack, popsOut('chellar-pops-out-of-stocking','chellar','chellar/sitting','stocking',.21),
    g('bas-stocking-puppet-talks','puppet','ba','ba/puppet','hand',[
      ...['squeak','squeak','woof'].map(s => beat(s,['flap','prop',1,340,.63])),pause(100),beat('spring',hop('person')),
    ], { from:1 }),
  ],
  evergreen: [
    g('chellar-climbs-the-christmas-tree','climb','ba','ba/huh','tree',[
      reveal('gags/chellar-crouch',33,0,21),beat('patter',guest(360,[])),pause(140),
      beat('meow',guest(850,[-11,-16,-11],[6,-32,8],[-6,-46,-10],[0,-51]),ink(850,[0,0,-5],[0,0,6],[])),
      beat('squeak',guest(500,[-4,-56,-6],[0,-51]),solo(530,[-4,-6,-8],[])),
    ], { x:.32 }),
    g('the-tree-hides-behind-daddy','hide','daddy','daddy/looking','friend',[
      beat('patter',ink(490,[31,2,0,.6])),['mirror'],pause(170),['mirror'],
      beat('squeak',ink(540,[53,-3,18],[50,0,14])),pause(210),['mirror'],
    ], { x:.52,back:true }),
    walksIn('a-christmas-tree-grows-legs'),
  ],
  snowman: [
    copycat('dada-copies-snowman','dada','dada/snowman','snow','squeak',[[0,0,-14],[0,0,14]]),
    g('the-snowman-melts-and-springs-back','melt','hiralba','hiralba/warm','cake',[
      beat('drip',ink(460,[0,4,4,1.15,.71])), beat('deflate',ink(610,[0,9,0,1.48,.24])),pause(270),
      beat('spring',ink(710,[0,-16,0,.95,1.74],[0,-7,0,1.39]),after(180,solo(510,[-3,-7,-9],[]))),
    ], { x:.34 }),
    g('the-snowman-wants-a-bite','feed','mama','mama/feed','cookie',[
      beat('chomp',ink(460,[-5,-3,-14],[])),pause(160),beat('snow',ink(740,[0,4,22],[0,8,112],[0,0,226],[0,-9,360,1.34])),
      beat('squeak',solo(410,[-5,-4,-9],[])),
    ], { x:.35 }),
  ],
  gingerbread: [NEW.feed, NEW.shoulders, ridesChellar('gingerbread-rides-chellar')],
  reindeer: [
    copycat('veer-copies-reindeer','veer','veer/antlers','patter','sleigh',[[3,-3,12],[-1,-7,-9]]),
    g('reindeer-takes-veer-flying','take-off','veer','veer/chasing','friend',[
      beat('patter',ink(510,[4,-7,9],[]),after(170,solo(430,[4,-7,7],[]))),pause(170),
      beat('sleigh',ink(900,[2,-9],[6,-27,-16],[7,-24,-9]),after(160,solo(820,[2,-10,-6],[6,-19,-9],[5,-17,-7]))),
    ], { x:.31 }),
    g('ba-hangs-socks-on-reindeer','buck','ba','ba/hang','rack',[
      beat('pop',['overlay','gags/prop-socks',.5,.16,.86]), pause(190),beat('sleigh',ink(720,[3,-12,-13],[4,0,7],[8,-16,-9],[9,0])),
      beat('spring',hop('solo')),
    ], { x:.37 }),
  ],
  sun: [
    { ...NEW.lion, from:1 },
    g('rayna-wears-sun-glasses','glasses','rayna','rayna/glasses',['lensL','lensR'],[
      beat('ding',path(0,350,[0,0,-16,1.53],[])), beat('ding',path(1,350,[0,0,16,1.53],[])), pause(200),
      beat('twinkle',ink(730,[0,0,180,1.35],[0,0,360]),carry(730,[0,-6,-11],[0,0,8],[])),
    ]),
    g('the-sun-wakes-chellar','wake','chellar','chellar/crouch','toy',[
      beat('snore',solo(590,[0,3,0,1,.8],[])),beat('slide_up',ink(780,[0,-21,90],[-2,-56,180],[-10,-61,360])),
      beat('meow',['pose','chellar/pounce','toy'],solo(660,[9,-22,-21],[])),
    ], { x:.35 }),
  ],
  rainbow: [
    g('veer-jumps-the-rainbow','jump-rope','veer','veer/jumprope','rope',[
      ...[6,13,20].map(h => beat('whoosh',solo(560,[0,-h,6],[]),ink(560,[0,-13,0,1,.4],[0,2],[]),after(420,['sound','patter']))),
    ], { back:true }),
    g('ishan-slides-down-the-rainbow','slide','ishan','ishan/reach','arch',[
      beat('slide_up',solo(720,[-29,-4,-10],[-23,-15,-17],[-4,-21,2])),pause(150),
      beat('deflate',solo(670,[14,-19,10],[26,-10,15],[35,1,0])),beat('spring',solo(500,[36,-9,5],[36,0])),
    ], { back:true, x:.48, floor:.13 }),
    g('the-rainbow-springs-ba-into-the-air','trampoline','ba','ba/garba','below',[
      beat('patter',solo(480,[0,-5,6],[0,5]),ink(520,[0,0],[0,4,0,1,.6])),
      beat('spring',solo(700,[0,-12,14],[0,-21,-11],[]),ink(460,[0,0,0,1,1.3],[])),
    ], { back:true }),
  ],
  flower: [
    NEW.grow, sneeze('mama-sniffs-flower-and-sneezes','mama'),
    magic('a-bunny-blooms-in-the-flower','ba','ba/huh','beside','stories/rabbit',31,60,30,'squeak',{x:.34}),
  ],
  house: [
    magic('a-giant-cat-in-a-tiny-house','ba','ba/huh','beside','stories/black-cat',31,48,56,'meow',{x:.34}),
    g('mama-is-a-snail','snail','mama','mama/snail','shell',[
      beat('stretch',carry(840,[2,0,0,1.08,1],[4,0])),pause(250),beat('patter',carry(460,[5,-1],[7,0])),
      beat('whoosh',carry(480,[10,0,0,.9,1],[22,-4,5],[26,0])),
    ], { x:.36 }),
    walksIn('house-walks-on-dadas-legs'),
  ],
  balloon: [
    launch('ishan-floats-away-with-balloon','ishan','ishan/reach','string','float'),
    g('dada-blows-balloon-away','whoosh','dada','dada/puff','mouth',[
      beat('stretch',ink(420,[0,0,0,.78],[-4,0,0,1.4])),
      beat('whoosh',ink(670,[-21,-4,-18,1.25],[-30,-17,-125],[-16,-26,-228])),
      beat('deflate',ink(700,[-9,-21,-270],[-17,-14,-312],[-6,-10,-334], [0,0,-360])),
      beat('spring',solo(490,[9,-7,13],[])),
    ], { x:.65 }),
    g('the-balloon-walks-veer','chase','veer','veer/chasing','friend',[
      beat('patter',solo(480,[3,-4,5],[8,0]),ink(470,[7,0],[10,-6])),pause(130),
      beat('slide_up',ink(800,[9,-19],[6,-37]),after(170,solo(710,[11,-16,-9],[8,-24,-11]))),
    ], { x:.32 }),
  ],
  caterpillar: [
    g('caterpillar-tickles-daddy','tickle','daddy','daddy/tickle','beard',[
      beat('patter',ink(520,[-5,0,0,.6,1],[5,0,0,1.18,1],[])),pause(130),
      beat('squeak',['stir','prop',3,730],['wiggle','solo',7,3,730]), beat('spring',hop('person',.12)),
    ]),
    g('dada-learns-the-wiggle','inchworm','dada','dada/cat','front',[
      beat('patter',ink(600,[1,1,0,.64,1.27],[6,0,0,1.18,.9],[8,0])),
      beat('stretch',solo(740,[1,1,0,.67,1.22],[6,0,0,1.23,.86],[8,0])),
      beat('spring',carry(640,[2,0,0,.8,1.1],[6,-9,7],[9,0])),
    ], { x:.29 }),
    magic('the-caterpillar-hatches-a-butterfly','hiralba','hiralba/fishface','beside','stickers/draw_butterfly',33,51,28,'twinkle',{x:.32}),
  ],
  cat: [NEW.woof, g('mama-sneezes-out-two-cats','twins','mama','mama/sneeze','nose',[
      beat('mandir_sniff',['shake','prop',540]),beat(null,['say','doctor_achoo'],['move','prop','blown',490,.1],hop('solo',.08)),
      reveal('gags/chellar-crouch',27,0,28),beat('meow',guest(680,[-8,-21,12],[]),ink(700,[3,-4,15],[1,29,0])),
    ], { x:.33 }),
    g('a-kitten-calls-its-giant-mama','family','ba','ba/huh','beside',[
      beat('meow',ink(460,[0,3,3,.66])), pause(210),reveal('stories/black-cat',30,2,69,true),
      beat('purr',guest(710,[0,-5,5,1.1],[]),ink(600,[-9,23,-8,.6])),beat('squeak',solo(390,[-3,-5,-6],[])),
    ], { x:.32 }),
  ],
  butterfly: [
    g('daddy-has-butterfly-wings','wings','daddy','daddy/wings','wings',[
      beat('patter',['flap','prop',2,570,.57]),beat('slide_up',['flap','prop',4,1190,.65],['lift',.1,1190]),
    ], { back:true }), sneeze('butterfly-makes-dada-sneeze','dada'),
    copycat('ba-learns-to-flap','ba','ba/flap','twinkle','patter',[[0,-8,-9,.78,1],[0,-4,8]]),
  ],
  fish: [
    g('fish-jumps-over-daddys-oars','leapfrog','daddy','daddy/row','fish',[
      beat('paddle',ink(390,[4,-4,-12],[])),pause(140),
      beat('splash',ink(970,[12,-29,-49],[34,-58,-31],[58,-65,3],[84,-49,38],[101,0,0]),
        after(370,solo(590,[0,7,0,1.03,.76],[]))),
      beat('paddle',ink(450,[98,-6,-8],[95,0])),
    ], { x:.49 }),
    copycat('hiralba-copies-fish','hiralba','hiralba/fishface','bubble','splash',[[0,2,12],[0,-5,-12]]),
    g('a-fish-kisses-daddy','kiss-back','daddy','daddy/smooch','hands',[
      beat('bubble',['move','prop','kiss',470,.07]),beat('mwah',squash()),beat('splash',['move','prop','hands',440],hop('solo',.13)),
    ]),
  ],
  unicorn: [
    NEW.hobbyHorse, copycat('mama-is-a-unicorn','mama','mama/unicorn','twinkle','patter',[[0,1,13],[0,-9,-8]]),
    ridesChellar('a-unicorn-rides-chellar'),
  ],
  heart: [
    NEW.mwah,
    g('the-heart-makes-dada-bounce','heartbeat','dada','dada/laughing','beside',[
      ...[5,11,21].map(h => beat('doctor_heartbeat', ink(560,[0,0,0,1+h/31],[]),after(120,solo(530,[0,-h,-h/2],[])))),
      beat('squeak',hop('prop',.05)),
    ], { x:.32 }),
    magic('a-kitten-pops-out-of-a-heart','rayna','rayna/giggle','beside','gags/chellar-crouch',33,51,24,'meow',{x:.32}),
  ],
  icecream: [
    g('the-ice-cream-licks-daddy-back','lick-back','daddy','daddy/lick','hands',[
      beat('shop_lick',ink(440,[2,-4,9],[])), pause(180),
      beat('stretch',ink(480,[-6,5,-18,1.28])),beat('shop_lick',ink(580,[3,-10,11,1.65],[0,-5,4,1.42]),after(200,solo(530,[6,-9,14],[]))),
      beat('squeak',ink(350,[])),
    ]),
    g('daddy-ice-cream-horn','unicorn','daddy','daddy/horn','horn',[
      beat('twinkle',ink(490,[0,0,0,.3],[])),beat('patter',['walk',.53,2,null]),beat('spring',hop('person',.14)),
    ], { x:.39 }),
    g('ice-cream-runs-away-from-mama','runaway','mama','mama/feed','cookie',[
      beat('chomp',ink(460,[-3,0,-6],[6,-10,8])),pause(170),
      beat('patter',ink(850,[8,-14,12],[10,0],[13,-16,18],[16,0]),after(220,['walk',.46,2,null])),beat('squeak',hop('prop')),
    ], { x:.27 }),
  ],
  tree: [
    // The road gives two trunk lines. Two sticks are enough for this dance.
    g('dada-teaches-the-sticks-to-dance','dance','dada','dada/dandiya','beside',[
      beat('mandir_dandiya',solo(570,[0,-8,14],[0,0,-6],[])),beat('mandir_dandiya',ink(560,[0,-9,17],[0,0,-8],[])),
      beat('patter',carry(650,[0,-7,11],[0,0,-9],[])),
    ], { x:.32 }),
    g('daddy-eats-tree-broccoli','wrong-food','daddy','daddy/broccoli','plate',[
      beat('chomp',ink(540,[-9,-10,-18],[0,0,0,.62])),pause(150),beat('chomp',ink(520,[-9,-10,-18,.63],[0,0,0,.25])),
      beat('spring',ink(560,[0,-9,6,1.4],[]),hop('solo',.08)),
    ], { from:1 }),
    { ...walksIn('the-tree-goes-for-a-walk'),from:1 },
  ],
  veer: [ridesChellar('little-veer-rides-chellar'), copycat('veer-teaches-dada-to-jump','dada','dada/balance','patter','squeak',[[0,-11,7],[0,-6,-4]])],
  papercraftkite: [NEW.cape, launch('dada-flies-with-his-kite','dada','dada/kite-flying','up','float')],
  rocketship: [
    g('ba-rocket-backpack','jetpack','ba','ba/rocket','pack',[
      beat('stretch',carry(380,[-5,0,-6])),beat('rocket',carry(990,[0,-3,-6],[8,-18,-15],[19,-26,-4],[22,-23,0])),
    ], { x:.41 }), walksIn('rocket-walks-on-dadas-legs'),
    magic('a-rocket-full-of-cat','ba','ba/huh','beside','gags/chellar-crouch',31,59,26,'meow',{x:.33}),
  ],
  paperboat: [
    g('captain-raynas-banana-spyglass','banana-spyglass','rayna','rayna/captain','hat',[
      beat('paddle',carry(490,[0,-3,8],[])),['mirror'],pause(250),beat('paddle',carry(470,[0,-4,-9],[])),['mirror'],
      beat('splash',carry(650,[0,-8,8],[0,0,-3],[]),ink(640,[0,-4,9],[])),
    ], { title:'Captain Rayna’s banana spyglass',x:.5 }),
    NEW.row, slippers('dada-paper-boat-shoes','paddle'),
    magic('chellar-stows-away-in-the-boat','ba','ba/huh','beside','gags/chellar-crouch',30,63,21,'meow',{x:.33}),
  ],
  rainboots: [
    g('daddy-wears-boots-on-hands','on-the-hands','daddy','daddy/boothands',['bootL','bootR'],[
      beat('paddle',path(0,370,[0,-5,9],[])),beat('paddle',path(1,370,[0,-5,-9],[])),pause(140),
      beat('splash',carry(670,[0,-9,9],[0,-4,-9],[])),
    ]),
    popsOut('chellar-pops-out-of-a-boot','chellar','chellar/sitting','stocking',.18),
  ],
  partycake: [
    g('veer-puts-out-the-cake','firefighter','veer','veer/fire','cake',[
      beat('splash',ink(520,[5,0,15],[])),pause(170),beat('splash',ink(710,[7,-18,26],[10,-5,3],[8,0]),solo(670,[-6,-6,-10],[])),
    ], { x:.37 }), magic('a-rabbit-jumps-out-of-the-cake','hiralba','hiralba/warm','cake','stories/rabbit',25,17,38,'squeak',{x:.34}),
    ridesChellar('the-cake-escapes-on-chellar'),
  ],
  rainshade: [
    launch('the-umbrella-lifts-ishan','ishan','ishan/reach','string','float'),
    g('hiralba-umbrella-tutu','tutu','hiralba','hiralba/tutu','skirt',[
      beat('twinkle',['mirror']),['mirror'],beat('whoosh',['mirror'],hop('person')),['mirror'],beat('spring',hop('person',.14)),
    ]),
  ],
  pumpkin: [NEW.barbell,
    g('dadas-pumpkin-tummy','tummy','dada','dada/snowman','tummy',[
      beat('munch',ink(490,[0,0,0,1.42])),beat('chomp',ink(470,[0,1,0,1.88])),beat('deflate',ink(720,[0,0,13,1.5],[0,0,-14,1.25],[])),
    ]), popsOut('chellar-pops-out-of-a-pumpkin','chellar','chellar/sitting','house',.34)],
  friendlyghost: [NEW.boo, NEW.laundry, walksIn('a-ghost-with-dadas-feet')],
  spider: [
    g('dada-gives-spider-socks','socks','dada','dada/givesock','floor',[
      beat('patter',['wiggle','prop',9,2,420]),beat('pop',['overlay','gags/prop-socks',.5,.86,.72]),pause(140),
      beat('patter',ink(810,[3,-6,14],[6,0],[10,-9,-13],[10,0]),after(400,['sound','patter'])),beat('squeak',hop('solo',.06)),
    ], { x:.32 }),
    g('spider-tickles-mama','tickle','mama','mama/lion','friend',[
      beat('patter',ink(740,[0,15,6],[-12,12,-6],[-17,4,7],[-23,-4,-9])),
      beat('squeak',['wiggle','solo',9,3,660]),beat('spring',ink(620,[0,-18,90],[6,-12,270],[0,0,360]),hop('solo',.11)),
    ], { x:.34 }),
  ],
  skeleton: [
    g('veer-plays-skeleton-xylophone','xylophone','veer','veer/xylo','skeleton',[
      ...['doctor_note1','doctor_note3','doctor_note5'].map((s,i)=>beat(s,hop('prop',.03*(i+1),330))),
      pause(170),beat('doctor_note5',hop('solo',.14)),
    ], { x:.36 }),ridesChellar('skeleton-rides-chellar'),
  ],
  witchhat: [
    popsOut('chellar-pops-out-of-a-witch-hat','chellar','chellar/sitting','house',.41),
    g('a-hat-turns-dada-into-a-cat','spell','dada','dada/laughing','beside',[
      beat('twinkle',ink(740,[-7,-21,-90],[-18,-39,-230],[-28,-43,-360])),pause(190),
      beat('pop',['pose','dada/cat','front'],ink(480,[0,0,-360])),beat('meow',hop('solo')),
    ], { x:.34 }),
  ],
});


// Spelling mode. Some favourites cross over from Draw along. The others can use the
// fact that the child has just written the word. Her O gets loose, and the dog fetches
// it. The S misses the bus. These little scenes (word-antics.js) play before the last
// beats in act. A tap plays the joke again without drawing or saving any new ink.
const pick = (subject, id) => DRAWING_GAGS[subject].find(gag => gag.id === id);
export const WORD_GAGS = Object.freeze({
  HAT: [
    g('chellar-has-a-hat-under-the-hat', 'double-reveal', 'chellar', 'chellar/sitting', 'house', [], { antic: 'hat' }),
    g('dadas-hat-on-his-foot', 'on-the-feet', 'dada', 'dada/slippers', 'hatFoot', [['wait', 200],
      ['both', ['sound', 'stretch'], ['wiggle', 'prop', 12, 2, 340, '50% 90%']],
      ['both', ['sound', 'spring'], ['hop', 'prop', 0.26, 1, 620], ['hop', 'person', 0.06, 1, 430]],
      ['both', ['sound', 'pop'], ['squash', 'prop']]]),
  ],
  CAT: [NEW.woof, pick('chellarfriend', 'dada-is-a-cat')],
  SUN: [NEW.lion],
  BEAR: [g('giant-bear-gives-tiny-dada-a-ride', 'swap-sizes', 'dada', 'dada/laughing', 'beside', [], { x: 0.37, antic: 'bear' })],
  BUG: [
    g('bug-hiccups-the-u-back-up', 'hungry-letters', 'ba', 'ba/huh', 'beside', [], { x: 0.34, antic: 'gulp', title: 'The bug hiccups her U back up' }),
    { ...pick('caterpillar', 'caterpillar-tickles-daddy'), spot: 'cheek' },
  ],
  BEE: [g('one-bee-cant-lift-ishan-but-three-can', 'teamwork', 'ishan', 'ishan/reach', 'string', [], { x: 0.42, antic: 'lift', title: 'One bee can’t lift Ishan. Three can!' })],
  DOG: [
    g('dog-fetches-her-o', 'fetch', 'daddy', 'daddy/looking', 'friend', [], { x: 0.66, antic: 'fetch', title: 'The dog fetches her O' }),
    g('the-dog-says-meow', 'wrong-sound', 'ba', 'ba/huh', 'beside', [['wait', 230],
      ['both', ['sound', 'woof'], ['hop', 'prop', 0.06, 1, 350]], ['wait', 230],
      ['both', ['sound', 'meow'], ['wiggle', 'prop', 10, 1, 560]],
      ['both', ['sound', 'spring'], ['hop', 'person', 0.14, 1, 450]], ['wait', 140],
      ['both', ['sound', 'meow'], ['hop', 'prop', 0.04, 2, 560]]], { x: 0.36 }),
  ],
  PIG: [g('the-pig-kisses-daddy-back', 'kiss-back', 'daddy', 'daddy/smooch', 'hands', [], { antic: 'pig' })],
  COW: [g('daddy-moos-with-the-cow', 'cow', 'daddy', 'daddy/cow', 'beside', [['wait', 220],
    ['both', ['sound', 'moo'], ['wiggle', 'prop', 8, 2, 960]], ['wait', 180],
    ['both', ['say', 'gag_moo'], ['wiggle', 'person', 4, 2, 900]], ['wait', 260],
    ['both', ['sound', 'spring'], ['hop', 'prop', 0.16, 1, 480]]], { x: 0.34 })],
  BUS: [
    g('the-bus-backs-up-for-s', 'late-passenger', 'dada', 'dada/laughing', 'beside', [], { x: 0.33, antic: 'bus', title: 'Beep beep! The bus backs up for S' }),
    walksIn('the-bus-walks-on-dadas-legs'),
  ],
  UNICORNKITTY: [pick('unicorn', 'mama-is-a-unicorn')],
  CANDY: [g('every-kiss-makes-more-candy', 'multiplying', 'daddy', 'daddy/smooch', 'hands', [], { antic: 'candy' })],
  BOO: [NEW.boo],
  GHOST: [NEW.laundry],
  PUMPKIN: [NEW.barbell],
  KITE: [NEW.cape],
  WIND: [g('the-wind-blows-dada-backwards', 'blown-back', 'dada', 'dada/puff', 'mouth', [], { antic: 'wind' })],
  SKY: [g('dada-sneezes-out-baby-clouds', 'sneeze', 'dada', 'dada/sneeze', 'nose', [
    ['both', ['shake', 'person', 760], ['sound', 'stretch']], ['both', ['say', 'doctor_achoo'], ['jolt', 'person'], ['move', 'prop', 'blown', 540, 0.12]],
    ['both', ['sound', 'pop'], ['overlay', 'home/cloud-east', 0.1, 1.55, 0.75]],
    ['both', ['sound', 'squeak'], ['overlay', 'home/cloud-east', 0.6, 2.4, 0.52]],
    ['both', ['sound', 'squeak'], ['overlay', 'home/cloud-east', 0.24, 3.0, 0.38]]], { x: 0.62 })],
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
  return steps.flatMap(step => ['both', 'chain'].includes(step[0]) ? flatSteps(step.slice(1)) : [step]);
}

/** Every painting path one gag needs (poses and the painted things put on her drawing). */
export function gagArt(gag) {
  const poses = new Set([gag.pose]);
  const things = new Set();
  for (const step of flatSteps(gag.act)) {
    if (step[0] === 'pose') poses.add(step[1]);
    if (['overlay', 'guest'].includes(step[0])) things.add(step[1]);
  }
  return [...[...poses].map(key => GAG_POSES[key]?.art).filter(Boolean), ...things];
}

export const GAG_IDS = Object.freeze(Object.values(DRAWING_GAGS).flat().map(gag => gag.id));
/** Endings only spelling mode brings (the rest are shared with Draw along). */
export const WORD_GAG_IDS = Object.freeze([...new Set(Object.values(WORD_GAGS).flat().map(gag => gag.id))].filter(id => !GAG_IDS.includes(id)));
