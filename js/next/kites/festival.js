// January 2–31 has neighbours. Deliveries and the wall stay all year.
export function dayPlan(day) {
  const [,month,date] = day.split('-').map(Number);
  return {festival:month === 1 && date === 14, neighbors:month === 1 && date >= 2};
}
export function newSeason(s) {
  const year = Number(s.last.slice(0,4));
  if (!dayPlan(s.last).neighbors || year <= (s.january || 0)) return;
  if (s.january && s.ladder) {
    s.ladder = {...s.ladder,level:Math.max(0,s.ladder.level-2),clean:0,wins:0};
    s.rematches = 0;
  }
  s.january = year;
}

export function giftTarget(L) {
  return [L.wide*.93-.034, L.other[1]+.104-.17*.61];
}

// A wide phone shows more sky than the line can span in flight units.
// Project across the actual rooftops for both the bag and its hit test.
export function carrier(L,[x,y]) {
  const scale = Math.max(1,(giftTarget(L)[0]-L.hand[0])/.89);
  const across = Math.min(L.wide-.115,L.hand[0]+(x-L.hand[0])*scale);
  const rise = L.hand[1]+(y-L.hand[1])*(L.hand[1]-.165)/.5;
  // Keep the paper below the sound button on the far side, leaving
  // enough string above the waiting hands even on a short phone.
  const headroom = Math.min(L.other[1]-.169,90/L.U+.08);
  return [across, Math.max(rise,headroom)];
}
export function bagAt(L,kite) {
  const [x,y] = carrier(L,kite);
  return [x,y+.131];
}
export function overRoof(L,sky) {
  const [x,y] = bagAt(L,sky.kite), [u,v] = giftTarget(L);
  return sky.worked && !sky.down && Math.abs(x-u) < .135 && y < v+.072;
}
export function canLower(L,sky,[x,y]) {
  const [a,b] = bagAt(L,sky.kite);
  return overRoof(L,sky) && Math.abs(x-a)<Math.max(.104,44/L.U) && y>b-.1 && y<b+.161;
}
export function settle(L,sky,held,still,last,lowered) {
  // The flight puts her over the right roof. Holding the string feeds
  // the parcel down. She can also lower it herself and pause at the hands.
  if (!held || !overRoof(L,sky)) return 0;
  if (lowered) {
    const [x,y] = giftTarget(L);
    if (Math.hypot(lowered[0]-x,lowered[1]-y)>Math.max(.112,48/L.U)) return 0;
    return Math.min(1,last+still/.19);
  }
  return Math.min(1,last+still/.88);
}

export function festivalPlates({wide,U,other}) {
  const half = Math.max(44/U,.056), edge = wide*.99;
  return ['undhiyu','jalebi'].map((food,i)=>({
    id:'plate', food, half, x:edge-(3-2*i)*half, y:other[1]+.028,
  }));
}
