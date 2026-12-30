export const RIVALS = { // rest, warn, yank seconds: how each one flies the second time she meets them
  veer:   { strong: .45, tough: 1.0, rhythm: [9, 1, .8] },
  bear:   { strong: 1.1, tough: 1.4,  rhythm: [3.5, 1, 1.3], first: { strong: .6, tough: 1.15, rhythm: [8.4, 1, 1.0] } },
  mama:   { strong: 1.45, tough: 1.6, rhythm: [2.2, .9, 1.5], first: { strong: 1.25, tough: 1.5, rhythm: [2.4, .8, 1.5] } },
  hiralba:{ strong: 1.5, tough: 1.7, rhythm: [2.1, .8, 1.55] },
  ba:     { strong: 1.6, tough: 1.8, rhythm: [1.9, .7, 1.6] },
};
/** Ten steps: everybody twice, gentler the first time (`first`, or a longer rest and a weaker string). */
export const STEPS = Object.entries(RIVALS).flatMap(([who, { first, ...r }]) => [{ who, ...(first || { ...r, tough: r.tough - .1, rhythm: [r.rhythm[0] * 1.4, r.rhythm[1], r.rhythm[2]] }) }, { who, ...r }]);
/** Until Hiral Ba and Ba arrive, Mama comes back this much tougher each time she's been cut, up to Ba's `strong`. */
export const againMama = n => { const { first, ...r } = RIVALS.mama; return { who: 'mama', ...r, strong: Math.min(RIVALS.ba.strong, r.strong * 1.08 ** n), tough: r.tough * 1.08 ** n }; };
/** After two losses to the same person he rests longer between yanks, more each time. */
export const eased = (r, losses) => losses < 2 ? r : { ...r, rhythm: [r.rhythm[0] * (1 + .5 * (losses - 1)), r.rhythm[1], r.rhythm[2]] };

export function layout(W, H) {
  // Unit of flight is a virtual 820px. The scene itself scales to the roof.
  const tall = H > W, U = Math.min(W / (tall ? 1.20 : 1.32), H);
  const wide = W / U, high = H / U, floor = high * .962;
  const hand = [wide * .29, high * .66];
  const other = [wide * .911, high * (tall ? .55 : .451)];
  return { W, H, U, wide, high, tall, floor, hand, other,
    ray: [wide * (tall ? .283 : .235), floor], dada: [wide * (tall ? .12 : .098), floor],
    daddy: [wide * .465, floor - .014],
    launch: [wide * .465, floor - (tall ? .513 : .459)],
    invite: [wide * .816, hand[1] - .401] };
}

export function flyOut(sky, opponent) {
  if (sky.rival && (sky.down || sky.still >= 4)) {
    sky.rival = null;
    sky.wear = 0;
    return 'left';
  }
  if (!opponent || sky.rival || sky.down || !sky.flying) return;
  if (sky.kite[0] > sky.wide * 2 / 3 && sky.speed > 0) {
    sky.meet(opponent);
    return 'met';
  }
}

// Project side pulls along the line. A vertical stroke is always a full pull.
export function travel(dx, dy, [x, y], kite) {
  if (Math.abs(dy) >= Math.abs(dx)) return dy;
  const u = x - kite[0], v = y - kite[1];
  return (u * dx + v * dy) / (Math.hypot(u, v) || 1);
}


// Both orientations need room to pull a little beyond the 130 px launch.
export const PULL_PIXELS = 154;
export const launchLength = (flops, easier = false) =>
  easier || flops >= 2 ? 80 : flops === 1 ? 100 : 130;
export const pullGuide = ({U,H},[x,y]) => [x,Math.min(y,(H-PULL_PIXELS-18)/U)];
export const ropeTop = ({tall,high,floor,U}) =>
  Math.min(high*(tall ? .661 : .594),floor - 92/U - .235);
export function lineOfPegs(L,goal) {
  const {wide,tall} = L;
  const lo = wide*(tall ? .584 : .58), hi = wide*.83;
  return Array.from({length:goal}, (_,i) => {
    const x = lo + (hi-lo)*i/(goal-1), w = hi-lo+.08;
    const t = (x-lo+.04)/w;
    return [x, ropeTop(L) + w*80/760*(.16+.68*4*t*(1-t))];
  });
}
export function nearRope(L,point) {
  const [x,y] = point, [first,last] = lineOfPegs(L,2);
  return x >= first[0]-.074 && x <= last[0]+.086 && y > first[1]-.14 && y < first[1]+.18;
}

export const prize = n => ['blue','green','orange','pink','yellow'][n%5];

// On the launch ledge, the white kite opens the full wall. A narrow roof
// gets two rows in the studio instead of squeezing six prints into one.
export function wallSlots({U,W,wide,floor,tall},kites,holding,active) {
  const pitch = Math.max(92/U,.112);
  const ids = kites.slice(0,6).map(k => k.id);
  const cols = holding ? Math.max(2,Math.floor(.4*wide/pitch)) : tall ? 3 : 6;
  if (holding) {
    ids.unshift('new',...(active === 'red' ? [] : ['red']));
    ids.length = Math.min(ids.length,cols);
  }
  return ids.map((id,i) => {
    const row = Math.floor(i/cols), end = Math.min((row+1)*cols,ids.length);
    const x = W*.962/U - pitch*(end-i-.5);
    const y = floor - Math.max(.07,pitch/2) - pitch*row;
    return {id,x,y,size:pitch*.92,hit:pitch*.49};
  });
}
