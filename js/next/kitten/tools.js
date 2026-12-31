import { shortClaws } from './plan.js';
import { kitty } from './pieces.js';

export const colors = ['Pink', 'Purple', 'Blue', 'Orange', 'Green'];

// Only the paint is masked. Keep the whole paper touchable so a stroke can
// start on the fur and carry across two nails in a single sweep.
const masks = new Map();
export function maskInk(canvas, { height, claws }) {
  if (!masks.has(height)) {
    const matte = document.createElement('canvas');
    matte.width = 1000;
    matte.height = height;
    const g = matte.getContext('2d');
    for (const [x, y, rx, ry] of claws) {
      const cap = claws === shortClaws ? ry : Math.min(ry, rx + 6);
      const straight = ry - cap;
      g.beginPath();
      g.ellipse(x, y - straight, rx, cap, 0, Math.PI, 2 * Math.PI);
      g.ellipse(x, y + straight, rx, cap, 0, 0, Math.PI);
      g.fill();
    }
    masks.set(height, 'url(' + matte.toDataURL() + ')');
    matte.width = matte.height = 0;
  }
  canvas.style.webkitMaskImage = canvas.style.maskImage = masks.get(height);
}

// The paint takes the light of the curved paw, even on a single thin stroke.
// A still layer leaves the original colour and all the saved points alone.
export function sheen(design) {
  const layer = document.createElement('span');
  Object.assign(layer.style, {
    position:'absolute', inset:'0', pointerEvents:'none',
    webkitMaskSize:'100% 100%', maskSize:'100% 100%',
  });
  maskInk(layer, design);
  for (const [x,y,rx,ry] of design.claws) {
    const gloss = document.createElement('span');
    Object.assign(gloss.style, {
      position:'absolute', left:(x-rx)/10+'%', top:100*(y-ry)/design.height+'%',
      width:rx/5+'%', height:200*ry/design.height+'%',
      background:[
        'radial-gradient(ellipse 5% 4% at 40% 14%,#fffdea9e,transparent)',
        'radial-gradient(ellipse 27% 16% at 32% 22%,#fffce25c,transparent)',
        'radial-gradient(ellipse 56% 60% at 42% 34%,transparent 54%,#77323020 91%,#74312239 115%)',
      ].join(','),
    });
    layer.append(gloss);
  }
  return layer;
}

// A rough tip sits over the smooth painting, under her own ink. Filing
// takes just that tip away, leaving even a freshly painted design in place.
export function roughTips() {
  return shortClaws.map(([x,y,rx,ry]) => {
    const tip = kitty('rough-tip', 'kpaw-tip');
    Object.assign(tip.style, {
      left: (x - rx - 20) / 10 + '%', width: (2*rx + 40) / 10 + '%',
      top: (y - ry - 38) / 9.01 + '%', height: (2*ry + 53) / 9.01 + '%',
    });
    return tip;
  });
}
