// Coordinates refer to each painting framed at a 3:2 aspect ratio. Leave painted
// landmarks in place. Some outdoor rooms get a toy placed on empty foreground.
const spot = (id, label, x, y, w, h, prop = '') => ({ id, label, x, y, w, h, prop });
const hearth = [
  spot('curtain', 'the curtain', 32, 25, 12, 27),
  spot('seat', 'the window cushion', 13, 47, 22, 17),
  spot('books', 'the bookshelf', 56, 22, 16, 18),
  spot('chair', 'the armchair', 57, 49, 24, 24),
  spot('rug', 'the braided rug', 40, 72, 32, 13),
];
const meadow = [
  spot('tree', 'the little tree', 13, 47, 16, 28),
  spot('bridge', 'the stone bridge', 51, 58, 18, 12),
  spot('apples', 'the apple branches', 85, 24, 20, 19),
  spot('orchard', 'the orchard', 77, 46, 20, 23),
];
const beach = [
  spot('hut', 'the little beach hut', 16, 22, 16, 19),
  spot('dock', 'the wooden pier', 25, 37, 23, 10),
  spot('island', 'the little island', 83, 27, 20, 13),
  spot('castle', 'the sandcastle', 72, 65, 21, 23, 'picnic-castle'),
  spot('pail', 'the sand pail', 38, 70, 13, 18, 'picnic-pail'),
  spot('shell', 'the seashell', 90, 86, 10, 11, 'picnic-shell'),
];
export const HIDE_ROOMS = ['hearth', 'garden', 'meadow', 'beach'];
export function roomSpots(room, winter) {
  if (room === 'hearth')
    return [
      ...hearth,
      winter
        ? spot('stockings', 'the stockings', 85, 30, 24, 19)
        : spot('logs', 'the log basket', 84, 52, 18, 18),
    ];
  if (room === 'meadow')
    return [
      ...meadow,
      winter
        ? spot('snowman', 'the snowman', 27, 71, 18, 30, 'winter/snowfriend')
        : spot('basket', 'the picnic basket', 27, 75, 18, 16, 'hiding-basket-v1'),
      spot('den', 'the blanket tent', 63, 80, 24, 19, 'blanket-shelter-v1'),
    ];
  if (room === 'beach') return beach;
  return winter
    ? [
        spot('pine', 'the pine branches', 19, 30, 25, 22),
        spot('berries', 'the berry bush', 13, 52, 21, 15),
        spot('gate', 'the garden gate', 48, 47, 14, 20),
        spot('window', 'the golden window', 83, 24, 12, 12),
        spot('fort', 'the snow fort', 84, 51, 22, 18),
        spot('snowman', 'the snowman', 62, 74, 19, 30, 'winter/snowfriend'),
      ]
    : [
        spot('tree', 'the shady tree', 11, 23, 17, 22),
        spot('flowers', 'the orange flowers', 27, 48, 20, 19),
        spot('window', 'the cottage window', 44, 24, 18, 19),
        spot('roses', 'the rose arch', 70, 21, 23, 18),
        spot('gate', 'the garden fence', 89, 45, 16, 21),
        spot('can', 'the watering can', 60, 72, 16, 20, 'watering-can'),
      ];
}
