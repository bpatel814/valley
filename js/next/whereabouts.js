// Who is where on the home page. Everybody she knows is a real somebody, so nobody stands in
// two places at once: Dada cannot wait at her counter, fly a kite on the hill and stand on the
// stage of his own party. Pure, and only loaded with the home page.
//
// The one who has come to see her keeps his place: the customer at the counter, the last
// customer with her bag, whoever has come to fetch her (calls.js), then whoever's party it is.
// Everything after that makes do: another
// one of the family flies the kite, brings the present or looks out of Ba's window, and
// Chellar's basket and Bear's bridge stand empty until they are back.
export const HOSTS = Object.freeze({ newyear: 'daddy', bear: 'bear', uttarayan: 'dada', chellar: 'chellar' });
const ROOF = ['dada', 'veer', 'ishan', 'ba', 'mama', 'daddy'], WINDOW = ['ba', 'dada', 'hiralba'];

/** Who is asked to be there today. `givers`: the family, today's turn first. */
export function cast({ customer = '', guest = '', caller = '', party = '', also = '', january = false, givers = [] } = {}) {
  const out = new Set([customer, guest, caller, HOSTS[party], HOSTS[also]].filter(Boolean));
  const ask = list => { const who = list.find(id => !out.has(id)) || null; if (who) out.add(who); return who; };
  return { roof: january ? ask(ROOF) : null, giver: ask(givers), window: ask(WINDOW) };
}
/** Which of the painted ones are really there now. At night the customers have gone home and
 * everybody is in bed; `lantern` is Bear waiting to be walked home; `water`: she is on the page down by the water. */
export function seats({ customer = '', guest = '', caller = '', party = '', also = '', night = false, guestHere = true, lantern = false, water = false } = {}) {
  const out = new Set(), sit = who => !!who && !out.has(who) && !!out.add(who), second = () => also ? { stage2: sit(HOSTS[also]) } : {}; // the season's party beside it
  if (night) { if (lantern) sit('bear'); const basket = sit('chellar'); return { stage: sit(HOSTS[party]), ...second(), basket, bridge: false, doorway: false }; }
  sit(customer); if (guestHere) sit(guest); sit(caller);
  // When she walks down to the water, Daddy leaves his rocket and is in the painted doorway there (again.js) before she is.
  const early = water && sit('daddy');
  return { stage: sit(HOSTS[party]), ...second(), basket: sit('chellar'), bridge: sit('bear'), doorway: early || sit('daddy') };
}
