// What things cost in Rayna's shop, and how somebody pays. Pure, no DOM.
// The price is always the things themselves: a mango is a coin, a jar of honey three, and what
// somebody owes is exactly the coins on the tags she scanned. Nothing costs a number that
// came from nowhere.
const DEAR = Object.freeze({ milk: 2, bread: 2, fish: 2, ladoo: 2, broccoli: 2, grapes: 2, creme: 2, honey: 3, melon: 3, slime: 3 });
export const MOST = 10; // more than ten coins nobody counts out: that is what a card is for

/** One tag for each kind of thing. `top`: the dearest a thing may be for her yet. */
export function tagsFor(lines, top = 1) {
  for (let cap = Math.max(1, Math.min(3, top)); ; cap--) {
    const cost = Object.fromEntries(lines.map(l => [l.good, Math.min(cap, DEAR[l.good] || 1)]));
    if (cap === 1 || lines.reduce((n, l) => n + l.count * cost[l.good], 0) <= MOST) return cost;
  }
}
export const costOf = (order, good) => order?.cost?.[good] || 1;
export const totalOf = order => order.lines.reduce((n, l) => n + l.count * costOf(order, l.good), 0);

/** Coins, or a card. The first two pay with coins, the third with a card, so she meets both. */
export function paysBy(total, sales, roll) { return total > MOST ? 'card' : sales < 2 ? 'coins' : sales === 2 || roll < .3 ? 'card' : 'coins'; }
