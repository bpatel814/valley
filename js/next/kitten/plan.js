export const POLISH = ['#e0457b', '#7a4fd0', '#2f9ed8', '#f4a62a', '#38a86b'];
export const TOYS = [
  ['carrot', 'next/shop/carrot', 'A crunchy carrot'],
  ['spider', 'hide/squishy_spider_idle', 'Squeeze Squishy Spider'],
  ['bell', 'music-band/bell-v1', 'Ring a bell'],
];

export function card(day) {
  if (day < 3) return [];
  const pair = [[0,2], [1,3], [4,0], [2,3], [1,4], [3,0], [4,2]][Math.floor(Math.max(day - 8, 0) / 2) % 7];
  return [...pair, pair[0], day >= 5 ? null : pair[1]];
}

// Time in ms from the two open paws. A counted squeeze has room for one complete word.
export function game(day) {
  const squeezes = day >= 8 ? 10 : day >= 5 ? 5 : 3;
  const beat = squeezes === 3 ? 1000 : 1150;
  const shake = 1500 + squeezes * beat + 500;
  return { squeezes, beat, shake, jump: shake + 2500, land: shake + 3300, language: day >= 8 ? 'gu' : 'en' };
}

export const shortClaws = [[144.5,234,98,104], [370,122,100,108], [622,124,99,107], [846,239,100,105]];
export function shape(day) {
  if (day < 2) return { art: 'next/clinic/kitten-paw', claws: shortClaws, height: 901 };
  if (day < 5) return { art: 'next/kitten/paw-long', height: 965,
    claws: [[144.5,269.5,98.5,132.5],[370,157.5,100,136.5],[622,158.5,99,136.5],[846,274.5,100,133.5]] };
  return { art: 'next/kitten/paw-longer', height: 1045,
    claws: [[144.5,308.5,98.5,173.5],[370,195.5,100,178.5],[622,196,99,179],[846,313.5,100,174.5]] };
}
export const clawAt = (x, y, reach = 1.4) => shortClaws.findIndex(([cx, cy, rx, ry]) =>
  ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < reach ** 2);

// A long, fast brush stroke might cross a claw without leaving a sample inside it.
export function onClaw({p, w}, {claws, height}) {
  return claws.some(([cx,cy,rx,ry]) => {
    // The longer claws have straight sides between their rounded ends.
    const side = Math.max(0, ry - rx - 6);
    const point = ([x,y]) => [(x - cx) / (rx + w / 2), (y * height / 1000 - cy) / (ry - side + w / 2)];
    const mid = side / (ry - side + w/2);
    const inside = (x,y) => x*x + Math.max(0,Math.abs(y) - mid)**2 < 1;
    let [x,y] = point(p[0]);
    if (inside(x,y)) return true;
    for (let i = 1; i < p.length; i++) {
      const [u,v] = point(p[i]), dx = u-x, dy = v-y;
      if (inside(u,v)) return true;
      for (const end of [-mid,mid]) {
        const t = Math.min(1, Math.max(0, -(x*dx+(y-end)*dy) / (dx*dx+dy*dy || 1)));
        if (inside(x+dx*t,y+dy*t)) return true;
      }
      x = u;
      y = v;
    }
    return false;
  });
}
