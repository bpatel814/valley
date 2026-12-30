import { ease, lerp } from '../draw/scene.js';
import { paintKit } from '../../world/river-paint.js';
import { SPAN, BED_WIDTH, position, FOREGROUND } from './house-model.js';

const pictures = {
  wide: 'next/road/clearing', tall: 'next/road/clearing-tall',
  cart: 'next/draw/cart', wheel: 'next/draw/wheel', cloth: 'next/draw/den-cloth',
  log: 'next/road/log', flag: 'next/road/flag', bed: 'hide/cozy-bed-v1',
  reach: 'riverlight/bear-hug', sit: 'riverlight/bear-sit', hand: 'next/shared/hand',
  cat: 'riverlight/cat-sit', curled: 'riverlight/cat-sleep6',
  ...Object.fromEntries([2, 3, 4, 6, 7, 8].map(n => ['sleep' + n, 'riverlight/bear-sleep' + n])),
};

export const nightPictures = Object.fromEntries(
  ['wide','tall','cloth','log','flag','bed','curled','sleep6'].map(key => [key,pictures[key]])
);

export async function loadClearing() {
  const images = {};
  await Promise.all(Object.entries(pictures).map(async ([key, file]) => {
    try {
      const image = new Image();
      image.src = 'assets/art/final/' + file + '.webp';
      await image.decode();
      images[key] = image;
    } catch { /* keep the other poses */ }
  }));
  return images;
}

function glow(g, x, y, r, color) {
  const light = g.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, 'rgba(255,202,106,0)');
  g.fillStyle = light;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

export function stick(g, kit, L, shape, { x, y, scale }, lifted = false) {
  g.save();
  if (lifted) {
    g.shadowColor = '#58290980';
    g.shadowBlur = 14;
    g.shadowOffsetY = 11;
  }
  if (shape.log) kit.draw('log', x, y, scale * .32, null, shape.a);
  else {
    const map = ([a, b]) => [x + a * scale, y + b * scale];
    // A narrow timber edge behind the crayon. Every turn and repair stays
    // on the very same path she can pick up, even a single dot.
    const width = Math.max(12, L.unit * .017, scale * .025);
    for (const line of shape.lines) {
      const path = line.p.map(map);
      kit.stroke(path, '#64331f', width * 1.37);
      kit.stroke(path, '#e7a45e', width * 1.16);
      kit.stroke(path, line.c, width * .88);
      g.save();
      g.translate(0, -width * .22);
      kit.stroke(path, '#fff4bc', width * .14, .32);
      g.restore();
    }
  }
  g.restore();
}

// The high stick holds the drape. A taller roof makes a taller den, even
// when the ridge she picked is a knot or the leg of Elephant's bridge.
function den(g, kit, cloth, L, heights, flags) {
  const { w, ground, unit } = L;
  const n = heights ? heights.length - 1 : 0;
  if (heights && cloth) {
    kit.shadow(w / 2, ground, unit * .332);
    // Sample the ridge once per physical pixel. Whole columns meet without
    // translucent seams, and the bottom of every fold stays on the grass.
    const { a, d } = g.getTransform();
    const width = Math.round(unit * SPAN * a), left = Math.round((w * a - width) / 2);
    const strip = cloth.width / width;
    g.save();
    g.resetTransform();
    for (let x = 0; x < width; x++) {
      const t = (x + .5) * n / width, i = Math.floor(t);
      const tall = lerp(heights[i], heights[i + 1], t - i) * unit * d;
      g.drawImage(cloth, x * strip, 0, strip, cloth.height, left + x, ground * d - tall, 1, tall);
    }
    g.restore();
  }
  for (let i = 0; i < Math.min(flags, 2); i++) {
    const sign = i ? 1 : -1;
    const roof = heights ? ground - unit * (heights[i ? n - 13 : 13] - .026) : ground;
    kit.draw('flag', w / 2 + sign * unit * (heights ? .195 : .183),
      roof, null, .138 * unit,
      sign * .11, .11, .99, !i);
  }
}

export function meadow(g, images, L, built, cart, state, asleep, drag, heights) {
  const kit = paintKit(g, images);
  const { w, h, unit, ground, bed } = L;
  const sky = images[w < h ? 'tall' : 'wide'] || images.wide;
  if (sky) g.drawImage(sky, 0, 0, w, h);
  if (asleep) {
    g.fillStyle = 'rgba(28,19,86,.4)';
    g.fillRect(0, 0, w, h);
    glow(g, w / 2, ground - unit * .16, unit * .55, '#ffb74ade');
  }
  den(g, kit, images.cloth, L, heights, state.house.flags);
  // All settled strokes, including the oldest, share a single static
  // painting. Keep their original points for picking them back up.
  const old = built.length - FOREGROUND;
  const latest = !asleep && built.at(-1);
  g.save();
  built.forEach(({ shape, pose, item }, i) => {
    if (item === latest?.item) return;
    g.globalAlpha = i < old ? Math.min(.34, 2 / old) : 1;
    stick(g, kit, L, shape, position(L, shape, pose));
  });
  g.restore();
  // Leave the latest stroke visible even if she laid it right on the pillow.
  kit.shadow(bed.x, ground + unit * .02, unit * .197, .5);
  kit.draw('bed', bed.x, bed.y, unit * BED_WIDTH);
  if (latest) stick(g, kit, L, latest.shape, position(L, latest.shape, latest.pose));

  if (cart || drag?.fromCart) {
    const { x, y } = L.cart, size = unit * .287;
    kit.shadow(x, y, size * .56);
    const left = x - size * .396;
    kit.draw('cart', left, y, size, null, 0, 0, 1);
    kit.draw('wheel', left + size * .191, y - size * .142, size * .283);
    if (!cart) return;
    const where = position(L, cart.shape, cart.pose);
    glow(g, where.x, where.y, unit * .18, '#fff7c8ee');
    stick(g, kit, L, cart.shape, where, true);
  }
}

export function sleepy(kit, L, grip, asleep, ms, looking) {
  const { bear, bed, unit, ground } = L;
  const catX = bed.x + unit * .118, catY = ground + unit * .123;
  kit.shadow(catX, catY, unit * .11);
  kit.draw(asleep ? 'curled' : 'cat', catX, catY, asleep ? unit * .16 : null,
    asleep ? null : unit * .142, 0, .5, 1, true);
  if (!asleep) {
    if (looking && !grip) {
      kit.draw('sit', bed.x, ground - unit * .023, null, unit * .212, 0, .5, 1, true);
      return;
    }
    const { x, y } = grip || bear;
    const feet = y + unit * .122;
    kit.shadow(x, grip ? ground : feet, unit * .137);
    kit.draw(grip ? 'reach' : 'sit', x, feet, null, unit * .246, 0, .5, 1, true);
    return;
  }
  // One yawn, curl up, a single snore, then still. A reload opens on
  // that last still, never at the start of the animation.
  const pose = ms < 300 ? 2 : ms < 520 ? 3 : ms < 720 ? 4 :
    ms < 940 ? 6 : ms < 1090 ? 7 : ms < 1350 ? 8 : 6;
  kit.draw('sleep' + pose, bed.x, ground - unit * .023,
    pose < 4 ? null : unit * .224, pose < 4 ? unit * .212 : null, 0, .5, 1);
}

export function showHand(g, kit, L, from, to, ms, calm) {
  const t = calm ? 0 : ease((ms - 380) / 1250);
  const x = lerp(from.x, to.x, t), y = lerp(from.y, to.y, t);
  g.save();
  g.globalAlpha = calm ? 1 : Math.min(ease(ms / 220), ease((2200 - ms) / 360));
  glow(g, to.x, to.y, L.unit * .117, '#fff6bd66');
  g.shadowColor = '#43193288';
  g.shadowBlur = 8;
  kit.draw('hand', x, y, L.unit * .114, null, 0, .29, .015);
  g.restore();
}
