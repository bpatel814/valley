// Her lines, dressed. A subject's dressing (js/data/dressed/<id>.js) names
// regions of that subject's existing painted picture. Her own pen strokes
// decide where those regions land and how big they are: the painting is laid
// inside her closed shapes, clipped by her line, and her line stays on top.
// Nothing here draws an object. With no entry, or nothing she drew that fits,
// the drawing keeps its plain fill.
import { DRESSINGS } from '../data/dressed/index.js';
import { ART_SIZES } from '../data/dressed/sizes.js';

export const dressArtUrl = key => 'assets/art/final/' + key + '.webp';
export const dressingFor = id => DRESSINGS[id] || null;

// Reads the absolute M/L/C/Z paths every drawing guide uses, following each
// curve (not its control points) so the box is the shape's own.
export function guideShape(d) {
  const points = [];
  for (const [, cmd, args] of String(d).matchAll(/([MLCZ])([^MLCZ]*)/gi)) {
    const n = (args.match(/-?\d*\.?\d+/g) || []).map(Number);
    const up = cmd.toUpperCase();
    if (up === 'C') {
      for (let i = 0; i + 5 < n.length; i += 6) {
        const p0 = points.at(-1) || { x: n[i], y: n[i + 1] };
        for (let k = 1; k <= 8; k++) {
          const t = k / 8, u = 1 - t;
          const c = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
          points.push({ x: c[0] * p0.x + c[1] * n[i] + c[2] * n[i + 2] + c[3] * n[i + 4],
            y: c[0] * p0.y + c[1] * n[i + 1] + c[2] * n[i + 3] + c[3] * n[i + 5] });
        }
      }
    } else if (up !== 'Z') for (let i = 0; i + 1 < n.length; i += 2) points.push({ x: n[i], y: n[i + 1] });
  }
  const shape = describe(points);
  if (/z\s*$/i.test(String(d))) shape.closed = true;
  shape.points = points;
  return shape;
}

// Bounding box, length and closure of one stroke. `loose` also accepts the
// round shape a small child leaves open: it went most of the way around and
// the gap is under half its size. Only a dressed subject uses loose closure.
export function describe(points) {
  let loX = Infinity, loY = Infinity, hiX = -Infinity, hiY = -Infinity, length = 0;
  for (const [i, p] of points.entries()) {
    loX = Math.min(loX, p.x); loY = Math.min(loY, p.y); hiX = Math.max(hiX, p.x); hiY = Math.max(hiY, p.y);
    if (i) length += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
  }
  const w = hiX - loX, h = hiY - loY, diag = Math.hypot(w, h);
  const a = points[0] || { x: 0, y: 0 }, b = points.at(-1) || a;
  const gap = Math.hypot(a.x - b.x, a.y - b.y);
  const closed = points.length > 4 && Math.min(w, h) > 5 && gap < Math.max(5, diag * .20);
  const loose = closed || (points.length > 6 && Math.min(w, h) > 2.5 && gap < Math.max(4, diag * .5) && length > diag * 1.5);
  return { loX, loY, hiX, hiY, w, h, cx: loX + w / 2, cy: loY + h / 2, diag, length, gap, closed, loose };
}

// Least squares for one axis: guide coordinate p maps to her coordinate s*p+t.
function axisFit(pairs) {
  const n = pairs.length; let mp = 0, mq = 0;
  for (const [p, q] of pairs) { mp += p / n; mq += q / n; }
  let num = 0, den = 0;
  for (const [p, q] of pairs) { num += (p - mp) * (q - mq); den += (p - mp) ** 2; }
  const s = den > 1e-9 ? num / den : 1, t = mq - s * mp;
  let err = 0; for (const [p, q] of pairs) err += (s * p + t - q) ** 2;
  return { s, t, err };
}

function fitPairs(pairs) {
  const xs = [], ys = [];
  for (const [g, h] of pairs) { xs.push([g.loX, h.loX], [g.hiX, h.hiX]); ys.push([g.loY, h.loY], [g.hiY, h.hiY]); }
  return { x: axisFit(xs), y: axisFit(ys) };
}

/** Which of her strokes plays which guide stroke. Closed shapes are matched
 * by trying every assignment and keeping the one whose layout best agrees with
 * the guide after one stretch and shift (so a snowman drawn tiny in a corner,
 * out of order, or beside a scribble still finds his head). Open strokes then
 * take the nearest open guide stroke at its predicted place.
 * A guide with no closed shape at all (a rainbow) is matched as a whole.
 * Returns Map(guideIndex -> herIndex), or null when nothing closed fits. */
export function matchStrokes(guide, hers) {
  const G = guide.map((g, i) => ({ ...g, i })).filter(g => g.closed);
  const H = hers.map((h, i) => ({ ...h, i })).filter(h => h.loose)
    .sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 6);
  if (!G.length) return matchOpen(guide, hers, null);
  if (!H.length) return null;
  let best = null;
  const used = new Set(), pick = [];
  const score = () => {
    const pairs = pick.filter(([, h]) => h);
    if (!pairs.length) return;
    const fit = fitPairs(pairs.map(([g, h]) => [g, h]));
    if (fit.x.s <= 0 || fit.y.s <= 0) return;
    let loX = Infinity, loY = Infinity, hiX = -Infinity, hiY = -Infinity;
    for (const [, h] of pairs) { loX = Math.min(loX, h.loX); loY = Math.min(loY, h.loY); hiX = Math.max(hiX, h.hiX); hiY = Math.max(hiY, h.hiY); }
    const frame = Math.max(8, hiX - loX, hiY - loY);
    const stretch = Math.abs(Math.log(fit.x.s / fit.y.s));
    let cost = (fit.x.err + fit.y.err) / (pairs.length * frame * frame) * 4
      + Math.max(0, stretch - Math.log(1.6)) + .3 * (G.length - pairs.length) + .04 * (H.length - pairs.length);
    for (const [g] of pairs) cost += g.i * .002;
    if (!best || cost < best.cost) best = { cost, fit, frame, pairs: pairs.map(([g, h]) => [g.i, h.i]) };
  };
  const walk = k => {
    if (k === G.length) return score();
    pick.push([G[k], null]); walk(k + 1); pick.pop();
    for (const h of H) {
      if (used.has(h.i)) continue;
      used.add(h.i); pick.push([G[k], h]); walk(k + 1); pick.pop(); used.delete(h.i);
    }
  };
  walk(0);
  return best ? matchOpen(guide, hers, best) : null;
}

const union = shapes => {
  let loX = Infinity, loY = Infinity, hiX = -Infinity, hiY = -Infinity;
  for (const s of shapes) { loX = Math.min(loX, s.loX); loY = Math.min(loY, s.loY); hiX = Math.max(hiX, s.hiX); hiY = Math.max(hiY, s.hiY); }
  return { loX, loY, hiX, hiY, w: hiX - loX, h: hiY - loY };
};

// Open strokes take the nearest open guide stroke at its predicted place.
function matchOpen(guide, hers, best) {
  if (!best) {
    const g = union(guide), h = union(hers.filter(s => Number.isFinite(s.loX)));
    if (!(h.w + h.h > 4) || !(g.w > 1 && g.h > 1)) return null;
    best = { pairs: [], frame: Math.max(8, h.w, h.h), fit: fitPairs([[g, h]]) };
  }
  const roles = new Map(best.pairs);
  const taken = new Set(roles.values());
  const { x, y } = best.fit;
  const open = guide.map((g, i) => ({ g, i })).filter(({ g, i }) => !g.closed && !roles.has(i));
  const options = [];
  for (const { g, i } of open) {
    const px = x.s * g.cx + x.t, py = y.s * g.cy + y.t, size = Math.max(x.s * g.w, y.s * g.h, 1);
    for (const [j, h] of hers.entries()) {
      if (taken.has(j) || h.closed) continue;
      const far = Math.hypot(h.cx - px, h.cy - py) / best.frame;
      const cost = far + .25 * Math.abs(Math.log(Math.max(h.w, h.h, 1) / size));
      if (cost < .45) options.push({ i, j, cost });
    }
  }
  for (const o of options.sort((a, b) => a.cost - b.cost)) {
    if (roles.has(o.i) || taken.has(o.j)) continue;
    roles.set(o.i, o.j); taken.add(o.j);
  }
  return roles.size ? roles : null;
}

/** Everything needed to dress one drawing, or null to keep the plain fill. */
export function planDressing(item, marks) {
  const entry = dressingFor(item?.id);
  if (!entry || !item.glyph?.strokes?.length || !marks?.length) return null;
  const parts = entry.parts || {};
  // `close: true` makes an open guide stroke (a roof, a hat, a sail) a shape:
  // the straight line between her two ends closes it.
  const closing = Object.keys(parts).filter(g => parts[g].close).map(Number);
  const guide = item.glyph.strokes.map(guideShape);
  for (const g of closing) if (guide[g]) guide[g] = { ...guide[g], closed: true };
  const hers = marks.map(describe);
  if (closing.length) for (const h of hers) if (!h.loose && Math.max(h.w, h.h) > 4 && h.length > 4) h.loose = h.closable = true;
  const roles = matchStrokes(guide, hers);
  if (!roles) return null;
  const roleOf = new Map([...roles].map(([g, h]) => [h, g]));
  // Her strokes that take paint; a matched open stroke can still carry pieces.
  const painted = new Set([...roles].filter(([g, h]) => parts[g]?.from && guide[g].closed && hers[h].loose
    && (!hers[h].closable || parts[g].close)).map(([, h]) => h));
  if (![...roles].some(([g]) => parts[g]?.from)) return null;
  return { entry, guide, hers, roles, roleOf, painted, marks };
}

// Height over width of a painting in its own pixels (1 when not listed).
const aspectOf = art => { const size = ART_SIZES[art]; return size ? size[1] / size[0] : 1; };

// Her shape's box, grown about its centre so the painting's own outline falls
// just outside her line, then held to a sane stretch, counted in the
// painting's own pixels (a tall candy cane is not a square). A `from` whose x
// runs right to left (x0 > x1) lays the painting mirrored (a boot whose toe
// points the other way). A line she drew (an open stroke carrying a piece: a
// ribbon, a body) has almost no width, so when it is out of proportion the
// piece is laid evenly, sized by her line's long side, never squashed thin.
function targetBox(shape, part, art, line = false) {
  const grow = part.grow ?? 1.06, keep = part.keep ?? 1.5;
  const [u0, v0, u1, v1] = part.from;
  // The `from` box in painting pixels, counted in units of the painting's width.
  const pw = Math.abs(u1 - u0), ph = (v1 - v0) * aspectOf(art);
  let w = Math.max(shape.w, 2) * grow, h = Math.max(shape.h, 2) * grow;
  const kx = w / pw, ky = h / ph;
  if (line && Math.max(kx / ky, ky / kx) > keep) {
    const k = shape.h >= shape.w ? ky : kx;
    w = k * pw; h = k * ph;
  } else if (kx / ky > keep) w = ky * keep * pw;
  else if (ky / kx > keep) h = kx * keep * ph;
  return { x: shape.cx - w / 2, y: shape.cy - h / 2, w, h };
}

// Picture fraction (u,v) -> her drawing space.
function placement(part, box) {
  const [u0, v0, u1, v1] = part.from;
  const a = box.w / (u1 - u0), d = box.h / (v1 - v0);
  return { a, d, e: box.x - a * u0, f: box.y - d * v0 };
}

function regionPoints(region) {
  if (region.rect) { const [x0, y0, x1, y1] = region.rect; return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
  if (region.poly) return region.poly;
  return [[0, 0], [1, 0], [1, 1], [0, 1]];
}

// Is point p inside the shape her stroke `poly` makes (closed end to start)?
function inShape(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Which of her filled shapes each stroke sits on: a smaller stroke with most
 * of its points inside the shape (eyes on a head, a ribbon on a box). */
export function sitsOn(marks, filled) {
  const box = marks.map(describe), area = b => Math.max(b.w, .5) * Math.max(b.h, .5);
  return marks.map((points, i) => marks.flatMap((shape, j) => {
    if (j === i || !filled[j] || area(box[j]) <= area(box[i])) return [];
    const b = box[i], s = box[j];
    if (b.hiX < s.loX || b.loX > s.hiX || b.hiY < s.loY || b.loY > s.hiY) return [];
    // Measured along the stroke (a guide's straight line is only its two ends).
    let n = 0, all = 0;
    for (const [k, p] of points.entries()) {
      const q = points[k - 1] || p, steps = Math.max(1, Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) / 2));
      for (let t = k ? 1 : steps; t <= steps; t++) {
        all++;
        if (inShape({ x: q.x + (p.x - q.x) * t / steps, y: q.y + (p.y - q.y) * t / steps }, shape)) n++;
      }
    }
    return n >= all * .6 ? [j] : [];
  }));
}

/** Which of her filled shapes each of her strokes sits on, judged by the
 * guide where it can be: a stroke playing the eyes sits on the stroke playing
 * the head however far off she drew them, and a mane she drew over the face
 * still does not sit on it. Her own extra marks (a face on the sun) and
 * drawings the guide cannot place are judged by where she drew them. */
export function sitsFor(item, marks, filled, plan = null) {
  const mine = sitsOn(marks, filled);
  const guide = plan?.guide || item?.glyph?.strokes?.map(guideShape);
  const roles = plan?.roles || (guide?.length ? matchStrokes(guide, marks.map(describe)) : null);
  if (!roles) return mine;
  const roleOf = new Map([...roles].map(([g, h]) => [h, g]));
  const onGuide = sitsOn(guide.map(g => g.points), guide.map(g => !!g.closed));
  return mine.map((on, i) => {
    const gi = roleOf.get(i);
    if (gi === undefined) return on;
    return marks.flatMap((_, j) => {
      if (j === i || !filled[j]) return [];
      const gj = roleOf.get(j);
      return (gj === undefined ? on.includes(j) : onGuide[gi].includes(gj)) ? [j] : [];
    });
  });
}

/** Lay her strokes into `paper` in the order she drew them, except that a
 * stroke sitting on a shape goes above that shape however early she drew it,
 * so the shape's fill or painting never covers her eyes, nose or ribbon.
 * `layers[i]` is everything belonging to stroke i, bottom first (its fill,
 * its painting, her line, pieces kept with it). */
export function stackStrokes(paper, layers, sits) {
  const key = layers.map((_, i) => i);
  for (let pass = 0; pass <= layers.length; pass++) {
    let lifted = false;
    for (const [i, on] of sits.entries()) for (const j of on) if (key[i] <= key[j]) { key[i] = key[j] + .5; lifted = true; }
    if (!lifted) break;
  }
  const order = layers.map((_, i) => i).sort((a, b) => key[a] - key[b] || a - b);
  for (const i of order) for (const node of layers[i]) paper.appendChild(node);
}

let uid = 0;

/** Build the dressing into her drawing. `strokePaths[i]` is the SVG path of her
 * stroke i. Returns the extent of anything that sticks out of her shapes. */
export function renderDressing({ plan, svg, paper, add, strokePaths }) {
  const { entry, hers, roles, marks } = plan;
  const tag = 'dz' + (++uid) + '-';
  const defs = add('defs', {}, svg);
  svg.insertBefore(defs, svg.firstChild);
  const ext = { loX: Infinity, loY: Infinity, hiX: -Infinity, hiY: -Infinity };
  const image = (parent, art, m, region, name) => {
    const placed = add('g', { transform: `matrix(${m.a} 0 0 ${m.d} ${m.e} ${m.f})` }, parent);
    let holder = placed;
    if (region?.rect || region?.poly) {
      const id = tag + name;
      const clip = add('clipPath', { id }, defs);
      add('polygon', { points: regionPoints(region).map(p => p.join(',')).join(' ') }, clip);
      holder = add('g', { 'clip-path': `url(#${id})` }, holder);
    }
    if (region?.fade) {
      // A soft edge across the picture: hidden above fade[0], whole below fade[1]
      // (or the other way round when fade[0] is the larger).
      const [v0, v1] = region.fade, id = tag + name + 'f';
      const ramp = add('linearGradient', { id: id + 'g', gradientUnits: 'userSpaceOnUse', x1: 0, y1: v0, x2: 0, y2: v1 }, defs);
      add('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': 0 }, ramp);
      add('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 1 }, ramp);
      const mask = add('mask', { id, maskUnits: 'userSpaceOnUse', maskContentUnits: 'userSpaceOnUse', x: -1, y: -1, width: 3, height: 3 }, defs);
      add('rect', { x: -1, y: -1, width: 3, height: 3, fill: `url(#${id}g)` }, mask);
      holder = add('g', { mask: `url(#${id})` }, holder);
    }
    // `shift` fills the region from the painting that far away (the box's
    // own red laid where its painted ribbon was).
    const [sx, sy] = region?.shift || [0, 0];
    add('image', { href: dressArtUrl(art), 'data-art': art, x: -sx, y: -sy, width: 1, height: 1, preserveAspectRatio: 'none' }, holder);
    return placed;
  };
  // Everything belonging to each of her strokes, bottom first; stacked at the end.
  const layers = strokePaths.map(path => [path]);
  const filled = strokePaths.map(path => path.getAttribute('fill') !== 'none');
  const sits = sitsFor(null, marks, filled, plan);
  // Her own marks that no guide stroke asked for, sitting on shape h (a face
  // she gave the sun), judged by where she drew them: `unless: ['marks']`
  // steps a painted part aside for them.
  const loose = sitsOn(marks, filled);
  const ownMarks = h => loose.some((on, i) => !plan.roleOf.has(i) && on.includes(h));
  const tops = [];
  for (const [g, h] of roles) {
    const part = entry.parts?.[g], path = strokePaths[h], shape = hers[h];
    if (!part?.from || !path) continue;
    const art = part.art || entry.art;
    // An open stroke (a rainbow arc, a ribbon) only carries pieces; it takes no paint.
    const line = !plan.painted.has(h);
    const m = placement(part, targetBox(shape, part, art, line));
    let mine = path, id = null;
    if (!line) {
      id = tag + 'in' + h;
      const clip = add('clipPath', { id }, defs);
      add('path', { d: path.getAttribute('d') }, clip);
      const inside = add('g', { 'clip-path': `url(#${id})`, class: 'bridge-dress', 'data-role': String(g) });
      image(inside, art, m, part.inside, 'r' + h);
      // Her own line goes back over the paint.
      mine = path.cloneNode();
      mine.setAttribute('fill', 'none'); mine.removeAttribute('style');
      mine.setAttribute('class', 'bridge-child-line');
      layers[h].push(inside, mine);
    }
    for (const [k, over] of (part.over || []).entries()) {
      if ((over.unless || []).some(other => other === 'marks' ? ownMarks(h) : roles.has(other))) continue;
      const piece = { art: over.art || art, m, over, name: `o${h}-${k}` };
      // `clip` keeps a piece inside her line like the paint (a face that steps
      // aside for hers); it never sticks out, so it does not widen the frame.
      if (over.clip && id) {
        const holder = add('g', { 'clip-path': `url(#${id})`, class: 'bridge-dress' });
        image(holder, piece.art, m, over, piece.name);
        layers[h].splice(layers[h].indexOf(mine), 0, holder);
        continue;
      }
      for (const [u, v] of regionPoints(over)) {
        const x = m.a * u + m.e, y = m.d * v + m.f;
        ext.loX = Math.min(ext.loX, x); ext.hiX = Math.max(ext.hiX, x);
        ext.loY = Math.min(ext.loY, y); ext.hiY = Math.max(ext.hiY, y);
      }
      // `under` keeps a piece just above this shape's line, below the strokes
      // she drew after it (a reindeer's ears stay behind her antlers); `behind`
      // lays it just under her own line (the painted ribbon under hers).
      if (!over.under && !over.behind) { tops.push(piece); continue; }
      const holder = add('g', { class: 'bridge-dress-over' });
      image(holder, piece.art, m, over, piece.name);
      const at = layers[h].indexOf(mine);
      layers[h].splice(over.behind ? at : layers[h].length, 0, holder);
    }
  }
  stackStrokes(paper, layers, sits);
  if (tops.length) {
    const top = add('g', { class: 'bridge-dress-over' });
    for (const { art, m, over, name } of tops) image(top, art, m, over, name);
  }
  return ext;
}

const inlined = new Map();
/** An SVG drawn into a PNG cannot fetch files, so the paintings go in as data. */
export async function inlineDressArt(svg) {
  const pictures = [...svg.querySelectorAll('image[data-art]')];
  try {
    await Promise.all(pictures.map(async picture => {
      const key = picture.getAttribute('data-art');
      if (!inlined.has(key)) inlined.set(key, fetch(dressArtUrl(key)).then(r => {
        if (!r.ok) throw new Error('art ' + r.status);
        return r.blob();
      }).then(blob => new Promise((ok, fail) => {
        const reader = new FileReader();
        reader.onload = () => ok(reader.result); reader.onerror = fail; reader.readAsDataURL(blob);
      })).catch(error => { inlined.delete(key); throw error; }));
      picture.setAttribute('href', await inlined.get(key));
    }));
    return true;
  } catch {
    for (const layer of svg.querySelectorAll('.bridge-dress,.bridge-dress-over')) layer.remove();
    return false;
  }
}
