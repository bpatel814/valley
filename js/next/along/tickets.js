// The sketches invite a specific guest. Picking the same object with a different
// guest changes the story, never the lines the child has already drawn.
import { DRAWING_GAGS } from '../../data/drawing-gags.js';

const cast = {
  rayna: 'people/rayna/kite-cheer', mama: 'people/mama/kite-cheer', daddy: 'people/daddy/ordering',
  dada: 'people/dada/ordering', chellar: 'riverlight/cat-reach',
  ishan: 'people/ishan/ordering', veer: 'people/veer/kite-cheer',
};
const tickets = new Map();
for (const [picture, scenes] of Object.entries(DRAWING_GAGS)) for (const gag of scenes) {
  if (cast[gag.who]) tickets.set(gag.play, { picture, ...gag, portrait: cast[gag.who] });
}

// Spread the original favourite performances over three turns of the page.
export const SHOWS = [
  ['captain', 'pan', 'dadap', 'flight', 'mane', 'garden', 'kiss', 'antler'],
  ['scull', 'fairy', 'sled', 'peeker', 'frost', 'shades', 'darn', 'bubbles'],
  ['pudding', 'inflate', 'ghost', 'ride', 'sackhop', 'gallop'],
].map(page => page.map(key => tickets.get(key)));
const favourites = SHOWS.flat();
export function ticketFor(key, picture) {
  return favourites.find(t => t.play === key && t.picture === picture) || null;
}

/** After the curtain, two different visitors, each with a different drawing. */
export function encores(ticket, made) {
  const next = [], cast = new Set([ticket.who]), pictures = new Set([ticket.picture]);
  // Prefer something she hasn't made in a while. Rotate ties, including a clean install.
  const start = favourites.indexOf(ticket) + 1;
  const queue = [...favourites.slice(start), ...favourites.slice(0, start)];
  const when = t => made?.[t.picture]?.at(-1)?.at || 0;
  queue.sort((a, b) => when(a) - when(b));
  for (const t of queue) {
    if (cast.has(t.who) || pictures.has(t.picture)) continue;
    cast.add(t.who); pictures.add(t.picture); next.push(t);
    if (next.length === 2) break;
  }
  return next;
}
