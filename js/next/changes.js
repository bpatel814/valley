// What changed in play, newest first. Shown to a grown-up under "What's new".
// Play changes only: no file names, no fixes she would never notice.
//
// BUILT_AT is stamped by `node tools/stamp-build.mjs` just before the release build
// (then run tools/build_precache.py as always). To add a line, put a new entry on top:
//   { at: '2026-12-25T09:30:00-05:00', title: 'Short name', play: 'One sentence a parent can act on.' }
export const BUILT_AT = '2026-12-24T18:47:00-05:00';

export const CHANGES = [
  { at: '2026-12-24T18:44:00-05:00', title: 'Rayna’s shop',
    play: 'She pulls up the shutter, scans what each person asked for, catches the toy dressed as a mango, puts a wrong bag right and takes the coins. Then watch what they do with it.' },
  { at: '2026-12-24T18:44:00-05:00', title: 'Her drawing goes home on the bag',
    play: 'She draws on each customer’s bag, and they carry it away. Close the shop to see the day’s bags, and draw a sign on the shutter.' },
  { at: '2026-12-24T18:44:00-05:00', title: 'A whole name on one tag',
    play: 'Every second customer gets a name tag: BA, DADA, BEAR. Leave a piece out and that piece lights up. The tricky letter comes closer by itself.' },
  { at: '2026-12-24T18:44:00-05:00', title: 'A new home',
    play: 'A few big places instead of a crowded map. The person at the shop is really her next customer. The arrow leads to more places, and the little red door always brings her home.' },
  { at: '2026-12-24T18:44:00-05:00', title: 'Calmer, real sounds',
    play: 'The drawing endings now use recorded sounds with room to laugh. A missed letter no longer sounds like a win.' },
];

/** The sign's one line: what to try right now. */
export const TRY_FIRST = 'Play first: Rayna’s shop';
