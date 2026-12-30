// Keep the drawing in the book and cart exactly as she made it. A fallen
// piece is scenery until the next landing, never a foothold or an Undo.
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => a + (b - a) * t;
const impact = 440;

function piece(line, pivot, water) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  let longest = 0, angle = 0;
  for (const [x, y] of line.p) {
    left = Math.min(left,x); right = Math.max(right,x);
    top = Math.min(top,y); bottom = Math.max(bottom,y);
    if (pivot) {
      const u = x - pivot[0], v = y - pivot[1];
      const radius = Math.hypot(u,v);
      if (radius > longest) {
        longest = radius;
        angle = Math.atan2(u, v);
      }
    }
  }
  const mid = (left + right) / 2;
  const x = water ? clamp(mid,.15,.85) : Math.min(mid,-.19);
  const y = water ? .36 : .032;
  // A wild sweep settles small, but keeps its colour and bends.
  const scale = Math.min(1, .57 / (right - left), .095 / (bottom - top));
  return { line, pivot, angle, mid, bottom, x, y, scale };
}

export function separate(lines, state, result) {
  if (state.stop === 7 || result.solved || !result.kinds) return;
  const water = ![2,3].includes(state.stop);
  const kept = [], pieces = [];
  lines.forEach((line,i) => {
    if (i < (state.base || 0) || !['loose','knot','swing'].includes(result.kinds[i])) kept.push(line);
    else pieces.push(piece(line,result.pivots?.[i],water));
  });
  if (!pieces.length) return;
  const hit = pieces.findLast(p => !p.pivot);
  return { kept, pieces, water, hit, time:0 };
}

export function settle(fall, ms, sound) {
  if (!fall || fall.time >= 1400) return;
  const was = fall.time;
  fall.time += ms;
  if (fall.hit && was < impact && fall.time >= impact) sound(fall.water ? 'pond_dip' : 'ink_step');
}

export function paintFall(scene, fall) {
  if (!fall) return;
  const { L, kit, ctx } = scene;
  const { pieces, hit, time, water } = fall;
  const t = clamp(time / impact), u = t*t;
  for (const p of pieces) {
    if (p.pivot) {
      const [a,b] = p.pivot;
      const turn = time >= 1400 ? p.angle : p.angle * (1 - Math.cos(time / 131) * Math.exp(-time / 290));
      const c = Math.cos(turn), s = Math.sin(turn);
      scene.ink(ctx, p.line, ([x,y]) =>
        L.toPage([a+(x-a)*c-(y-b)*s,b+(x-a)*s+(y-b)*c]), L.ink, 1-.2*t);
    } else {
      const k = mix(1,p.scale,u);
      const cx = mix(p.mid,p.x,u), cy = mix(p.bottom,p.y,u);
      scene.ink(ctx, p.line, ([x,y]) =>
        L.toPage([cx+(x-p.mid)*k,cy+(y-p.bottom)*k]), L.ink*(1-.32*u), 1-.28*u);
    }
  }
  if (!hit || time < impact || time >= impact+430) return;
  const [x,y] = L.toPage([hit.x, hit.y]), f = (time-impact)/430;
  if (water) kit.draw('splash', x, y, L.ink*(4+f*3), null, 0, .5, .71, false, 1-f*f);
  else for (const sign of [-1,1]) {
    const dx = sign * L.ink * (1+f*2);
    kit.stroke([[x+dx,y-L.ink*.4],[x+dx*1.36,y-L.ink*(1.1+f)]], '#fff5bd', L.ink*.22, 1-f);
  }
}
