// Large turns first. The second paper repeats the shape with two new marks.
// Picture paint is clipped to her outline by the corresponding dressings.
const cones = [
  'M50 9 C61 9 68 19 67 28 C76 30 81 39 77 49 C86 56 85 66 77 71 C79 83 64 90 50 87 C36 90 21 83 23 71 C15 66 14 56 23 49 C19 39 24 30 33 28 C32 19 39 9 50 9 Z',
  'M23 49 C34 52 42 45 50 38 C58 45 66 52 77 49',
  'M23 71 C33 73 41 67 50 60 C59 67 67 73 77 71',
  'M50 87 C50 94 54 95 64 94',
];
const puffer = [
  'M50 8 C74 8 84 30 72 44 C83 46 90 59 91 72 L77 78 L70 65 L76 89 C62 93 38 93 24 89 L30 65 L23 78 L9 72 C10 59 17 46 28 44 C16 30 26 8 50 8 Z',
  'M50 47 L50 91',
  'M30 65 C43 67 57 67 70 65',
  'M28 44 C38 50 62 50 72 44',
];
// Give the thumb its own big turn. The four little finger bumps are close
// together so a smooth sweep across the fingertips still follows the guide.
const left = 'M16 78 L13 51 C2 40 2 28 13 35 C8 24 15 17 21 28 C20 15 29 12 30 27 C37 18 43 23 37 46 C45 37 52 48 44 54 L35 66 L35 79 C29 82 22 82 16 78 Z';
const mirror = d => { let i = 0; return d.replace(/\d+/g, s => i++ % 2 ? s : String(100 - Number(s))); };
const cuff = 'M16 68 C21 70 29 70 35 68';
const gloves = [left, mirror(left), cuff, mirror(cuff)];
// Follow the whole soft hat, then add the brim. The dotted paper adds the bobble and fold.
const jingleHat = [
  'M10 59 C13 40 32 21 53 18 C73 16 84 34 86 59 C100 62 96 84 82 82 C75 81 72 76 73 70 C72 81 65 83 56 80 C41 77 29 78 17 81 C4 84 1 66 10 59 Z',
  'M10 59 C24 51 56 49 71 60',
  'M74 70 C74 62 79 58 86 59',
  'M70 58 C67.33 49.33 62.67 42.67 56 38',
];
export const OUTSIDE_DRAWINGS = [
  ['pinecone', 'pinecone', cones, '#c98246', 'rock', 'Round the bumpy sides and make a hill across the middle. Add another row and a little stem.'],
  ['jacket', 'jacket', puffer, '#cfbee2', 'rock', 'Round the hood, down each sleeve and around the bottom. Zip down the middle. Add the waist and hood seams.'],
  ['gloves', 'gloves', gloves, '#ab4777', 'swing', 'Sweep over the fingers and round each thumb. Add the cuffs.'],
  ['jinglehat', 'Jingle Doggy’s Santa hat', jingleHat, '#ce343c', 'rock', 'Follow the soft hat and sweep across the white brim. Add the pompom and fold.'],
].map(([id,label,strokes,color,motion,guideDescription]) => ({
  id, label, strokes, color, motion, guideDescription, intro: 2, art: { jinglehat: 'gags/five/jingle/hat', pinecone: 'gags/five/cone/shell', jacket: 'gags/five/coat/coat', gloves: 'models/draw_gloves' }[id],
  model: '<g stroke="#674736" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">' +
    strokes.map(d => '<path d="' + d + '" fill="' + (d.endsWith('Z') ? color : 'none') + '"/>').join('') + '</g>',
}));
