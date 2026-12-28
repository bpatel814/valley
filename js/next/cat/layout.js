// Where everything stands in the evening room, for any screen. Pure: CSS pixels.
const ROOM = { wide: { w: 1536, h: 1024, wall: .442 }, tall: { w: 1024, h: 1536, wall: .365 } };
const box = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export function catLayout(W, H, { door = false } = {}) {
  const tall = H > W * 1.05, room = tall ? ROOM.tall : ROOM.wide, s = Math.max(W / room.w, H / room.h) * (tall ? 1.2 : 1), rw = room.w * s, rh = room.h * s;
  const top = clamp(H * (tall ? .425 : .41) - room.wall * rh, H - rh, 0), wall = Math.round(top + room.wall * rh), u = Math.min(W, H);
  const L = { tall, W, H, u, wall, room: box((W - rw) * (tall ? .30 : .5), top, rw, rh) };
  const at = (x, y) => ({ x: Math.round(x * W), y: Math.round(y * H) });
  if (tall) {
    // Held upright everybody comes nearer: as tall as they are lying down and more, and the floor is full.
    L.person = Math.min(H * .36, W * .53); L.line = { x0: W * (door ? .36 : .06), x1: W * .83, y: wall + H * .065 };
    L.table = { ...at(.79, .80), w: W * .39 }; L.thing = { ...at(.43, .665), w: W * .24 }; L.lump = { ...at(.15, .88), h: H * .31 };
    L.trail = [at(-.06, .965), at(.10, .955), at(.26, .93), at(.42, .895), at(.55, .85), at(.63, .80)];
    L.hideTrail = [at(.70, .875), at(.60, .905), at(.49, .92), at(.38, .925), at(.28, .92)]; L.sideTrail = [at(.93, 1.07), at(.91, .985), at(.87, .905), at(.83, .85)];
    L.catTrail = [at(-.05, .66), at(.05, .663), at(.14, .665), at(.22, .667), at(.29, .668)];
    L.foot = W * .205; L.lamp = { x: W * .885, y: H * .056, w: W * .24 }; L.cord = { x: W * .885, y: H * .172, h: H * .165 };
    L.frames = [0, 1, 2].map(i => box(W * (.385 + i * .145), H * .02 + (i % 2) * 8, W * .13, W * .13));
    L.door = [.091, .297, .1015, .3655];
    L.big = { foot: box(W * .13, H * .36, W * .74, H * .62), face: box(W * .27, H * .105, W * .46, W * .46), seat: box(-W * .1, H * .105 + W * .37, W * 1.2, H) };
    L.stage = { x: W * .5, y: H * .84, h: H * .58 }; L.card = { x: W * .5, y: H * .62, size: W * .46 };
  } else {
    L.person = H * .385; L.line = { x0: W * .27, x1: W * .74, y: wall + H * .065 };
    L.table = { ...at(.885, .715), w: H * .29 }; L.thing = { ...at(.44, .685), w: H * .16 }; L.lump = { ...at(.10, .88), h: H * .33 };
    L.trail = [at(-.05, .93), at(.08, .915), at(.21, .89), at(.34, .875), at(.47, .865), at(.60, .845), at(.72, .80)];
    L.hideTrail = [at(.74, .80), at(.63, .855), at(.52, .88), at(.40, .885), at(.28, .885), at(.17, .88)]; L.sideTrail = [at(.955, 1.07), at(.925, .97), at(.885, .87), at(.86, .79)];
    L.catTrail = [at(-.03, .67), at(.06, .665), at(.15, .665), at(.24, .665), at(.345, .665)];
    L.foot = H * .185; L.lamp = { x: W * .815, y: -H * .012, w: H * .20 }; L.cord = { x: W * .815, y: H * .15, h: H * .20 };
    L.door = [.071, .24, .155, .4415];
    L.frames = [0, 1, 2, 3].map(i => box(W * (.27 + i * .115), H * .035 + (i % 2) * 8, H * .115, H * .115));
    L.big = { foot: box(W * .40, H * .03, H * .70, H * .94), face: box(W * .115, H * .17, H * .50, H * .50), seat: box(W * .095, H * .572, W * .62, H * .6) };
    if (H <= 575) {
      const side = W * .228;
      L.big.face = box(side - H * .22, H * .20, H * .44, H * .44);
      L.big.seat = box(side - Math.max(112, H * .29), H * .565, W * .54, H * .55);
      L.big.foot = box(W * .57 - H * .33, H * .055, H * .66, H * .89);
    } else if (W < 1.42 * H) {
      L.big.foot = box(W * .39, H * .065, H * .65, H * .87);
    }
    L.stage = { x: W * .5, y: H * .93, h: H * .80 }; L.card = { x: W * .47, y: H * .60, size: H * .46 };
  }
    // The opening of the painted doorway, in page pixels, whatever part of the room the screen shows.
  L.door = box(L.room.x + L.door[0] * rw, L.room.y + L.door[2] * rh, (L.door[1] - L.door[0]) * rw, (L.door[3] - L.door[2]) * rh);
  if (door) {   // his prints go up to the doorway, so Chellar's business moves to the front
    const foot = { x: L.door.x + L.door.w * .55, y: L.door.y + L.door.h + H * .045 };
    L.hideTrail = tall ? [at(.72, .885), at(.61, .80), at(.47, .72), at(.31, .635), foot] : [at(.73, .77), at(.61, .70), at(.48, .65), at(.35, .60), foot];
    Object.assign(L.thing, at(tall ? .37 : .44, tall ? .955 : .92)); const y = tall ? .94 : .895; L.catTrail = (tall ? [-.05, .03, .10, .17, .235] : [-.03, .06, .15, .24, .345]).map(x => at(x, y));
  }
  // Her light in the dark: always wide enough for somebody's head and shoulders.
  L.light = Math.round(Math.max(u * .2, L.person * .5));
  // Between nights the room is empty and the pictures of everybody she has caught hang big.
  L.gallery = n => { const w = tall ? Math.min(W * .185, H * .125) : Math.min(H * .29, W * .182), gap = tall ? W * .03 : H * .03, cols = tall ? 2 : 4, x0 = tall ? W * .42 : W * .585 - n * w * .41 - (n - 1) * gap / 2, y0 = tall ? H * .085 : H * .075; return Array.from({ length: n }, (_, i) => box(tall ? x0 + (i % cols) * (w + gap) : x0 + i * (w * .82 + gap), y0 + Math.floor(i / cols) * (w + H * .008), w * (tall ? 1 : .82), w * (tall ? 1 : .82))); };
  return L;
}
/** Where each of them stands. Spread evenly, whoever they are; upright every second one a step nearer, so nobody is hidden. */
export function spots(L, n) { const { x0, x1, y } = L.line, gap = Math.min((x1 - x0) / n, L.person * .82), mid = (x0 + x1) / 2, step = L.tall && n > 2 ? L.H * .022 : 0; return Array.from({ length: n }, (_, i) => ({ x: Math.round(mid + (i - (n - 1) / 2) * gap), y: Math.round(y + (i % 2 ? step : 0)) })); }
/** A point and heading `t` (0..1) of the way along a path. */
export function along(points, t) {
  const len = []; let sum = 0; for (let i = 1; i < points.length; i++) { const d = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y); len.push(d); sum += d; }
  let d = clamp(t, 0, 1) * sum, i = 0; while (i < len.length - 1 && d > len[i]) d -= len[i++];
  const a = points[i], b = points[i + 1], k = len[i] ? d / len[i] : 0;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, a: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, length: sum };
}
// Prints lean a little the way they are going, never far: an X leaned halfway over reads as a plus.
const lean = a => { let d = a + 90; while (d > 180) d -= 360; return Math.max(-22, Math.min(22, d * .25)); };
/** The footprints of one walk: one painted foot, so evenly spaced, with a small natural sway. */
export function printSpots(points, foot, gap = 1.3) {
  const n = Math.max(2, Math.round(along(points, 0).length / (foot * gap)));
  return Array.from({ length: n }, (_, i) => { const p = along(points, (i + .62) / n); return { x: Math.round(p.x), y: Math.round(p.y), a: Math.round(lean(p.a) + (i % 2 ? 5 : -5)), t: (i + .62) / n }; });
}
