// The counter clerk's little paper order, left to right, bottom to top.
// Before the cup is set down she can study the full order. During recall
// empty places record how many scoops, never the missing flavours.
export function recipe(order, dish, { hidden = false, fixing = false, gap = null } = {}) {
  if (!order || order.mine || order.swirl || order.kind || !order.scoops?.length) return null;
  const want = [order.base, ...order.scoops, ...(order.topping ? [order.topping] : [])];
  const scoops = [...dish.scoops];
  if (gap != null && gap < scoops.length) scoops.splice(gap, 0, '');
  const made = [dish.base, ...order.scoops.map((_, i) => scoops[i]), ...(order.topping ? [dish.topping] : [])];
  let next = -1;
  const parts = want.map((id,i) => {
    const shown = !hidden || fixing, picked = made[i] || '';
    // A guess is allowed to be a guess until the customer sees the dish.
    const done = fixing ? picked === id : !!picked;
    if (next < 0 && !done) next = i;
    return { tile: shown ? id : picked, done, checked: shown && picked === id, missing: !shown && !picked, wrong: !!(fixing && picked && !done) };
  });
  return { parts, next, hidden: hidden && !fixing };
}
