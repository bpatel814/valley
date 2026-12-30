// scenes.js - one page of her day, moving. Each scene takes one true thing she did and lets
// her own lines do again what they did then. A touch makes it happen harder.
import { clamp, lerp, pop, TAU } from '../stories/stage.js';
import { walkOn } from '../stories/walkon.js';
import { roof, step } from '../stories/water.js';
import { dropOf } from '../stories/rain.js';
import { FACE } from '../stories/glasses.js';
import { HOLES } from '../stories/doorway.js';
import { SOURCES } from '../fire/plan.js';
import { GUESTS, goodArt } from '../shop/plan.js';
import { showPage } from '../words/showable.js';
import { drawLines } from './ink.js';
import { Scene, inkBox, wave, hopOf, bare, T, P, R, D } from './scene.js';
import { Clinic, Picnic, BaHouse } from './visits.js';
import { BAG_FACE } from '../shop/layout.js';
import { measure } from '../fire/hose.js';
import { paintRangoli } from '../rangoli/keep.js';
import { strand, dye } from '../draw/wool.js';
import { river } from '../road/bridge.js';
import { bough } from '../road/branch.js';
import { orchard } from '../road/mango.js';

export { inkBox };

class Doorway extends Scene {
  constructor(o) {
    super(o); this.back = [[tall => tall ? 'next/fire/yard-tall' : 'next/fire/yard', .3], [tall => tall ? T + 'hall-tall' : T + 'hall', 1, true]]; this.sound = 'cat_spin';
    this.files = { walk0: T + 'walk-a', walk1: T + 'walk-b', dada: P + 'dada/gallop', ba: P + 'ba/purse', mama: P + 'mama/trumpet', cat: 'gags/chellar-trot', front: P + 'daddy/tada', eyes: T + 'pop-eyes', tongue: T + 'pop-tongue', flip: T + 'pop-flip' };
  }
  place(g) { this.g = g; this.lines = this.thing.marks.map(m => ({ c: m.c, p: m.p.map(([x, y]) => g.at(x / 1000, y / 1000)) })); this.walks = this.lines.map(m => walkOn(m.p, { pace: .7, most: 4600 })); }
  /** Where a hole of the wall is on this page: the painting is hung mirrored and cut to fit. */
  hole(id) { const { g } = this, tall = g.w / g.h < .92, [a, c, d, e] = HOLES[tall ? 'hall-tall' : 'hall'][id], A = tall ? 1024 / 1536 : 1536 / 1024, H = Math.max(g.h, g.w / A), W = H * A, x = g.x + (g.w - W) / 2, y = g.y + g.h - H; return [x + (1 - d) * W, y + c * H, x + (1 - a) * W, y + e * H]; }
  one(b, who, q, t, size) { const p = q.w.at(q.k), h = this.g.k * .27 * size * ({ daddy: 1, dada: .95, ba: .92, mama: .97, cat: .5 }[who]), grow = Math.min(1, q.k * 9, (1 - q.k) * 9); b.put(who === 'daddy' ? 'walk' + Math.floor(t / 150) % 2 : who, p.x, p.y - Math.abs(wave(t, 95, .006)), { h: h * grow, angle: p.angle + wave(t, 95, .05), flip: p.flip }); }
  paint(b, t) {
    if (!this.walks.length) { // Up, down, and in the window. A touch and he is somewhere else.
      const n = Math.floor(t / 1700) + this.hits, k = pop(clamp((t % 1700) / 260)) * (1 - clamp((t % 1700 - 1350) / 300)), id = ['door', 'top', 'window'][n % 3], [x0, y0, x1, y1] = this.hole(id === 'top' ? 'door' : id), w = (x1 - x0) * (id === 'window' ? 1 : .78), x = (x0 + x1) / 2, { ctx } = b, S = b.S, shake = this.since(t) < 700 ? wave(t, 40, .12) : 0;
      ctx.save(); ctx.beginPath(); ctx.rect(x0 * S, y0 * S, (x1 - x0) * S, (y1 - y0) * S); ctx.clip(); if (id === 'top') b.put('flip', x, y0 - w * (1 - k), { w, v: 0, angle: shake }); else b.put(id === 'door' ? 'eyes' : 'tongue', x, y1 + w * (1.02 - k), { w, angle: shake }); ctx.restore(); return; }
    for (const l of this.lines) b.ink(l.p, l.c, .013);
    const rush = this.since(t); if (rush < 5200) { ['daddy', 'dada', 'ba', 'cat', 'mama'].forEach((who, i) => { const w = this.walks[(i + this.hits) % this.walks.length], k = (rush - i * 260) / w.ms; if (k > 0 && k < 1) this.one(b, who, { w, k }, t + i * 77, 1); }); return; }
    let left = t % this.walks.reduce((n, w) => n + w.ms + 500, 0); for (const w of this.walks) { if (left < w.ms) { this.one(b, 'daddy', { w, k: left / w.ms }, t, 1); break; } left -= w.ms + 500; }
  }
}
class Rocket extends Scene {
  constructor(o) { super(o); this.back = [[tall => tall ? T + 'launch-tall' : T + 'launch', 1]]; this.sound = 'rocket'; this.files = { bear: R + 'bear-laugh', 'ba-calm': T + 'ba-calm', 'ba-blown': T + 'ba-blown', 'daddy-watch': T + 'daddy-watch', 'daddy-blast': T + 'daddy-blast', 'dada-watch': T + 'dada-watch', 'dada-blast': T + 'dada-blast', 'cat-watch': T + 'cat-watch', 'cat-puff': T + 'cat-puff' }; }
  spot(t) { const { g } = this, low = this.since(t), dive = low > 0 && low < 1700 ? Math.sin(Math.PI * low / 1700) : 0, a = t / 1500, [x, y] = g.at(.5 + Math.cos(a) * .32, .30 + Math.sin(a) * .15 + dive * .30); return [x, y]; }
  paint(b, t) {
    const { g } = this, trail = Array.from({ length: 34 }, (_, i) => this.spot(t - 34 * 34 + i * 34)), { ctx } = b, S = b.S; [['#ff8fc0', -.009], ['#ffd45e', 0], ['#6fdccb', .009]].forEach(([c, off]) => { ctx.save(); ctx.globalAlpha = .7; b.trace(trail, p => [p[0], p[1] + off]); ctx.strokeStyle = c; ctx.lineWidth = .008 * S; ctx.lineCap = 'round'; ctx.stroke(); ctx.restore(); });
    const wind = this.since(t) < 1700, n = this.since(t), blown = !!this.hits;
    [['ba', .24], ['daddy', .46], ['dada', .72], ['cat', .88]].forEach(([who, u]) => { const [x, y] = g.at(u, .96), h = g.k * (who === 'cat' ? .13 : .32), key = who === 'ba' ? blown ? 'ba-blown' : 'ba-calm' : who === 'cat' ? blown ? 'cat-puff' : 'cat-watch' : wind ? who + '-blast' : who + '-watch', up = who === 'dada' && wind ? .22 * Math.sin(Math.PI * n / 1700) : 0; b.put(key, x, y - up, { h: h * (who === 'daddy' && wind ? .72 : who === 'dada' && wind ? 1.08 : 1), u: who === 'ba' && blown ? .23 : who === 'daddy' && wind ? .15 : .5, v: up ? .8 : 1, angle: who === 'dada' && wind ? n / 1700 * TAU : 0, shade: up ? 0 : .3 }); });
    const [x, y] = this.spot(t), [x2, y2] = this.spot(t + 60), a = Math.atan2(y2 - y, x2 - x) + Math.PI / 2, size = g.k * .24, ys = this.thing.marks.flatMap(m => m.p.map(p => p[1])), top = Math.min(...ys) / 1000 * size, low = Math.max(...ys) / 1000 * size, on = (d, side = 0) => [x - Math.sin(a) * d + Math.cos(a) * side, y + Math.cos(a) * d + Math.sin(a) * side];
    ctx.save(); const f = on(low); ctx.translate(f[0] * S, f[1] * S); ctx.rotate(a); for (const [q, c] of [[1, '#f4792b'], [.62, '#ffc93d']]) { ctx.beginPath(); ctx.moveTo(-.02 * q * S, 0); ctx.quadraticCurveTo(0, (.13 + wave(t, 34, .014)) * q * S, .02 * q * S, 0); ctx.fillStyle = c; ctx.fill(); } ctx.restore();
    const seat = on(top - .012); b.put('bear', seat[0], seat[1], { h: g.k * .10, angle: a, v: .8 }); this.draw(b, this.thing.marks, x, y, size, { angle: a });
  }
}
class Birthday extends Scene {
  constructor(o) { super(o); const age = this.age = o.stays || 'self'; this.back = [[tall => tall ? T + 'party-tall' : T + 'party', 1]]; this.sound = age === 'dino' ? 'chomp' : age === 'baby' ? 'baby_laugh' : age === 'old' ? 'hoho' : 'cheer'; this.files = { who: T + o.who + '-' + age, ...(age === 'dino' ? { bite: T + o.who + '-chomp' } : {}), cake: T + 'cake' }; }
  paint(b, t) {
    const { g } = this, n = this.since(t), line = g.tall ? .63 : .645, [x, y] = g.at(g.tall ? .5 : .28, line), w = g.k * (g.tall ? .46 : .40), out = n < 1500, act = n < 900 && this.age === 'dino';
    b.put(act ? 'bite' : 'who', x + (act ? Math.sin(Math.PI * n / 900) * g.w * (g.tall ? 0 : .16) : 0), y - hopOf(t, this.hit), { w, sy: 1 + wave(t, 420, .008) });
    const [cx, cy] = g.at(g.tall ? .5 : .68, g.tall ? .96 : .95), cw = g.k * (g.tall ? .72 : .56), img = b.images.cake, ch = cw * (img ? img.height / img.width : .5), top = cy - ch * .75, map = p => [cx + p[0] / 1000 * cw, top + p[1] / 1000 * cw]; b.put('cake', cx, cy, { w: cw });
    for (const m of [...this.thing.marks].sort((a, c) => Math.max(...a.p.map(p => p[1])) - Math.max(...c.p.map(p => p[1])))) { b.ink(m.p, m.c, cw * .028, { map }); const tip = map(m.p.reduce((a, c) => c[1] < a[1] ? c : a)), { ctx } = b, S = b.S, h = cw * .06 * (out ? clamp((n - 900) / 600) : 1); if (h > .002) for (const [q, c] of [[1, '#f4792b'], [.6, '#ffd84d']]) { ctx.beginPath(); ctx.moveTo((tip[0] + wave(t + tip[0] * 900, 90, .1 * h)) * S, (tip[1] - .006 - h * q) * S); ctx.quadraticCurveTo((tip[0] + h * .5 * q) * S, (tip[1] - h * .25) * S, tip[0] * S, (tip[1] - .004) * S); ctx.quadraticCurveTo((tip[0] - h * .5 * q) * S, (tip[1] - h * .25) * S, (tip[0] + wave(t + tip[0] * 900, 90, .1 * h)) * S, (tip[1] - .006 - h * q) * S); ctx.fillStyle = c; ctx.fill(); } }
  }
}
class Glasses extends Scene {
  constructor(o) { super(o); this.back = [[tall => tall ? T + 'lookroom-tall' : T + 'lookroom', .8]]; this.sound = 'chuckle'; this.files = { squint: T + o.who + '-squint', wow: T + o.who + '-wow', laugh: T + o.who + '-laugh', real: 'stories/everyday/glasses', cat: R + 'cat-laugh' }; }
  paint(b, t) {
    const { g } = this, n = this.since(t), sleeping = this.thing.asleep && n > 4200, key = n < 700 ? 'wow' : n < 4200 ? 'laugh' : sleeping ? 'squint' : 'wow', img = b.images.squint, h = Math.min(g.h * (g.tall ? .66 : .97), g.w * 1.15), w = h * (img ? img.width / img.height : .75), [x, y] = g.at(.5, g.tall ? .84 : 1.0), f = FACE[this.thing.who] || FACE.daddy, up = hopOf(t, this.hit, 420, .05) - wave(t, 540, .006), at = p => [x - w / 2 + p[0] * w, y - h + p[1] * h - up];
    b.put(key, x, y - up, { h }); for (const m of this.thing.marks) b.ink(m.p, m.c, .018, { map: p => at([p[0] / 1000, p[1] / 1000]) });
    const [hx, hy] = at(f.hair); b.put('real', hx, hy + .03, { w: w * .38, v: .5, angle: -.06 }); const c = g.at(g.tall ? .20 : .15, .97); if (this.hits) b.put('cat', c[0], c[1] - Math.abs(wave(t, 170, .02)), { h: g.k * .22, shade: .3 });
    if (sleeping) { const [nx, ny] = at([.5, f.nose]), r = .045 * Math.max(0, wave(t, 700)) ** 2, { ctx } = b, S = b.S; if (r > .004) { ctx.save(); ctx.beginPath(); ctx.arc((nx + .02 + r) * S, ny * S, r * S, 0, TAU); ctx.fillStyle = 'rgba(214,240,255,.55)'; ctx.fill(); ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = S * .004; ctx.stroke(); ctx.restore(); } }
  }
}
class Rain extends Scene {
  constructor(o) { super(o); this.back = [[tall => tall ? T + 'rain-tall' : T + 'rain', .6]]; this.sound = 'boing'; const w = o.who === 'cat' ? R + 'cat-sit' : o.who === 'bear' ? R + 'bear-sit' : P + (o.who === 'dada' ? 'dada/laughing' : 'ba/clapping'); this.files = { who: w, cloud: T + 'cloud' }; this.drops = []; this.last = 0; }
  place(g) { this.g = g; this.roofs = this.thing.marks.slice(0, 3).map(m => roof(m.p.map(([x, y]) => g.at(x / 1000, y / 1000)), m.c)); this.drops = []; this.sprite ||= this.thing.own?.length ? dropOf(this.thing.own.map(m => ({ c: m.c, p: m.p.map(p => [p[0] / 1000, p[1] / 1000]) }))) : null; const l = this.roofs[0]?.p; this.x = l ? (l[0][0] + l.at(-1)[0]) / 2 : g.at(.5, 0)[0]; }
  paint(b, t) {
    const { g } = this, dt = clamp(t - this.last, 0, 40), small = ['cat', 'bear'].includes(this.thing.who), ground = g.y + g.h * .90; this.last = t; b.put('who', this.x, ground - hopOf(t, this.hit), { h: g.k * (small ? .27 : .42), shade: .3 });
    for (const r of this.roofs) b.ink(r.p, r.c, .017); this.more = (this.more || 0) + dt * (this.sprite ? .010 : .045) * (this.since(t) < 1200 ? 4 : 1); while (this.more > 1 && this.drops.length < 120) { this.more--; this.drops.push({ x: this.x + (Math.random() - .5) * g.w * .66, y: g.y + g.h * .15, v: .3, a: Math.random() * 6 }); }
    const { ctx } = b, S = b.S; ctx.save(); ctx.strokeStyle = 'rgba(150,205,245,.95)'; ctx.lineWidth = S * .007; ctx.lineCap = 'round';
    for (const d of this.drops) { step(d, this.roofs, dt); if (d.y > ground + .03) d.gone = true; if (this.sprite) { ctx.save(); ctx.translate(d.x * S, (d.y - (d.on ? .024 : 0)) * S); ctx.rotate(d.a + (d.on ? d.x * 22 : t / 500)); ctx.drawImage(this.sprite, -.028 * S, -.028 * S, .056 * S, .056 * S); ctx.restore(); } else { ctx.beginPath(); ctx.moveTo(d.x * S, d.y * S); ctx.lineTo(d.x * S, (d.y - .02) * S); ctx.stroke(); } }
    ctx.restore(); this.drops = this.drops.filter(d => !d.gone); b.put('cloud', this.x + wave(t, 900, .01), g.y + g.h * .21, { w: g.w * .62, sy: this.since(t) < 500 ? 1.08 : 1 });
  }
}
class Fire extends Scene {
  constructor(o) { super(o); this.back = [[tall => tall ? 'next/fire/yard-tall' : 'next/fire/yard', 1]]; this.src = SOURCES[o.used?.[0]] || null; this.sound = this.src ? this.src.call : 'splash'; this.files = { engine: 'next/fire/engine-laugh', who: { chellar: R + 'cat-laugh', bear: R + 'bear-laugh', daddy: 'next/fire/daddy-land' }[o.who], ...(this.src ? Object.fromEntries(this.src.items.map((f, i) => ['item' + i, 'next/fire/' + f])) : { item0: 'next/fire/bubble' }) }; }
  place(g) { this.g = g; this.way = measure(this.thing.marks[0].p.map(([x, y]) => g.at(x / 1000, y / 1000))); this.pts = this.way.upTo(9e9); }
  paint(b, t) {
    const { g, way } = this, { ctx } = b, S = b.S, a = way.point(0), n = this.src?.items.length || 1; b.put('engine', a[0] + g.k * .02, a[1] + g.k * .075, { w: g.k * .34, u: 1, shade: .3 });
    ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; b.trace(this.pts); for (const [c, w] of [['#4b2c25', .034], ['#d8443a', .024], ['#f07a68', .008]]) { ctx.strokeStyle = c; ctx.lineWidth = w * S; ctx.stroke(); } ctx.setLineDash([S * .018, S * .03]); ctx.lineDashOffset = -t / 1000 * S * .5; ctx.strokeStyle = 'rgba(160,225,250,.95)'; ctx.lineWidth = S * .008; ctx.stroke(); ctx.restore();
    const e = way.point(way.total), lean = way.lean(way.total), hard = this.since(t) < 2600 ? 3 : 1; for (let i = 0; i < 5 * hard; i++) { const k = (t / 1300 + i / (5 * hard)) % 1, far = g.k * (.10 + .16 * (i % 3) / 2 + .10 * (hard > 1)), x = e[0] + Math.cos(lean + ((i * 7) % 5 - 2) * .22) * far * k * 1.6, y = e[1] + Math.sin(lean) * far * k - .5 * k * (1 - k) + .16 * k * k; b.put('item' + i % n, x, y, { w: g.k * .075, v: .5, angle: k * 5 + i }); }
    const ride = (t / 3600) % 1, q = way.point(way.total * (1 - ride)); b.put('who', q[0], q[1] - Math.abs(wave(t, 120, .012)), { h: g.k * .19, angle: wave(t, 200, .1) });
  }
}
class Cookie extends Scene {
  constructor(o) { super(o); this.back = [[tall => tall ? 'next/cat/room-tall' : 'next/cat/room', .5]]; this.sound = 'cat_laugh'; this.files = { who: 'next/cat/' + o.joke, frame: 'next/cat/frame', cookie: 'next/shop/cookie' }; }
  paint(b, t) {
    const { g } = this, [x, y] = g.at(g.tall ? .62 : .68, .93), n = this.since(t); if (this.thing.marks.length) { const f = g.at(g.tall ? .30 : .27, g.tall ? .34 : .40), w = g.k * .44; b.put('frame', f[0], f[1], { w, v: .5, angle: -.03 }); this.draw(b, this.thing.marks, f[0], f[1], w * .60, { angle: -.03 });
      for (let i = 0; i < 6; i++) { const k = (t / 5200 + i / 6) % 1, p = g.at(.06 + .52 * k, .88 + (i % 2) * .05); this.draw(b, this.thing.marks, p[0], p[1], g.k * .10, { angle: Math.PI / 2, sy: 1, sx: .8, alpha: Math.min(1, k * 6, (1 - k) * 5) * .9 }); } }
    b.put('who', x + (n < 900 ? wave(t, 34, .008) : 0), y - hopOf(t, this.hit), { h: g.k * .66, shade: .32 }); if (n < 1100) for (let i = 0; i < 5; i++) { const k = n / 1100, a = -Math.PI * (.15 + i * .175); b.put('cookie', x + Math.cos(a) * g.k * .4 * k, y - g.k * .4 + Math.sin(a) * g.k * .4 * k + .5 * k * k, { w: g.k * .09, v: .5, angle: k * 6 + i, alpha: 1 - k * k }); }
  }
}
class Shop extends Scene {
  constructor(o) { super(o); const q = GUESTS[o.who] || GUESTS.ba; this.back = [[tall => tall ? 'next/shop/lane-tall' : 'next/shop/lane', 1]]; this.sound = 'shop_pop'; this.files = { who: bare(q.art(q.happy)), bag: 'next/shop/bag', good: bare(goodArt(o.good || q.stars[0])) }; this.small = !!q.small; this.known = !!o.good; }
  paint(b, t) {
    const { g } = this, n = this.since(t), [x, y] = g.at(g.tall ? .34 : .32, .93), [bx, by] = g.at(g.tall ? .70 : .70, .93), h = g.k * (this.small ? .46 : .62), w = g.k * .42, img = b.images.bag, bh = w * (img ? img.height / img.width : 1.1), up = hopOf(t, this.hit, 500, .05);
    b.put('who', x, y - Math.abs(wave(t, 330, .014)), { h, shade: .32 }); b.put('bag', bx, by - up, { w, shade: .4, sy: 1 + (n < 260 ? -.10 * Math.sin(Math.PI * n / 260) : 0) }); const cx = bx - w / 2 + (BAG_FACE.x + BAG_FACE.w / 2) * w, cy = by - up - bh + (BAG_FACE.y + BAG_FACE.h / 2) * bh; this.draw(b, this.thing.marks, cx, cy, Math.min(BAG_FACE.w * w, BAG_FACE.h * bh * 1.3) * .86, { width: .009 });
    if (this.hits && this.known) { const k = clamp(n / 700), hy = y - h * .98; b.put('good', lerp(bx, x, k), lerp(by - bh * .7, hy, k) - .30 * Math.sin(Math.PI * k) - (k >= 1 ? Math.abs(wave(t, 330, .014)) : 0), { w: g.k * .15, v: k >= 1 ? .8 : .5, angle: k < 1 ? k * TAU : wave(t, 330, .08) }); }
  }
}
const FLOAT = ['balloon', 'sun', 'star', 'moon', 'kite', 'rainbow', 'cloud', 'butterfly', 'bird', 'snowflake'], SWIM = ['fish', 'paperboat', 'boat', 'whale', 'duck'], ROLL = ['car', 'truck', 'train', 'bus'], EAT = ['cookie', 'icecream', 'partycake', 'apple', 'candycane', 'cupcake', 'gingerbread'];
const FRIEND = { bear: R + 'bear-laugh', cat: R + 'cat-laugh', mama: P + 'mama/clapping', daddy: P + 'daddy/proud', dada: P + 'dada/laughing', veer: P + 'veer/kite-cheer', ba: P + 'ba/clapping' };
/** Something she drew for somebody. It floats, swims, rolls, dangles, gets eaten, or hops about. */
class Drawing extends Scene {
  constructor(o) {
    super(o); const id = o.what; this.how = FLOAT.includes(id) ? 'float' : SWIM.includes(id) ? 'swim' : ROLL.includes(id) ? 'roll' : EAT.includes(id) ? 'eat' : id === 'spider' ? 'hang' : id === 'house' ? 'house' : 'hop'; this.sound = { float: 'boing', swim: 'splash', roll: 'beep', eat: 'munch', hang: 'giggle', house: 'door', hop: 'boing' }[this.how];
    this.back = [[tall => this.how === 'swim' ? D + (tall ? 'gorge-tall' : 'gorge') : this.how === 'roll' ? D + (tall ? 'road-tall' : 'road') : ['eat', 'hang'].includes(this.how) ? T + (tall ? 'lookroom-tall' : 'lookroom') : 'next/fire/' + (tall ? 'yard-tall' : 'yard'), .7]]; this.files = { who: FRIEND[o.who] || FRIEND.bear, fright: P + 'daddy/brows', cat: R + 'cat-wow' };
  }
  paint(b, t) {
    const { g } = this, m = this.thing.marks, n = this.since(t), how = this.how, small = ['bear', 'cat'].includes(this.thing.who), fh = g.k * (small ? .30 : .46), hop = hopOf(t, this.hit, 520, .10), who = (u, v, more = {}) => { const [x, y] = g.at(u, v); b.put('who', x, y - Math.abs(wave(t, 260, .012)), { h: fh, shade: .32, ...more }); return [x, y]; };
    if (how === 'float') { const a = t / 1700, [x, y] = g.at(.56 + Math.cos(a) * .16, .34 + Math.sin(a * 1.4) * .07); who(.22, .94); if (this.thing.what === 'balloon') { const h = g.at(.22, .94), { ctx } = b, S = b.S; ctx.beginPath(); ctx.moveTo((h[0] + .04) * S, (h[1] - fh * .6) * S); ctx.quadraticCurveTo(lerp(h[0], x, .5) * S, (h[1] - fh * .3) * S, x * S, (y + g.k * .23) * S); ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = S * .004; ctx.stroke(); } this.draw(b, m, x, y - hop, g.k * .50, { angle: (n < 1100 ? n / 1100 * TAU : 0) + wave(t, 800, .08) }); return; }
    if (how === 'swim') { const k = ((t / 6000) % 1), over = n < 1100 ? Math.sin(Math.PI * n / 1100) : 0, [x, y] = g.at(1.12 - 1.24 * k, .80); who(.84, .97, { flip: true }); this.draw(b, m, x, y - over * g.k * .5 + wave(t, 300, .012), g.k * .42, { angle: wave(t, 300, .08) - over * .5 }); const { ctx } = b, S = b.S; ctx.save(); ctx.beginPath(); ctx.rect(0, (g.y + g.h * .84) * S, 9 * S, g.h * .14 * S); ctx.clip(); ctx.fillStyle = 'rgba(74,190,190,.42)'; ctx.fillRect((g.x) * S, (g.y + g.h * .84) * S, g.w * S, g.h * .16 * S); ctx.restore(); return; }
    if (how === 'roll') { const fast = this.hits * .25, k = ((t / 5200 * (1 + fast)) % 1), [x, y] = g.at(-.18 + 1.36 * k, .80), size = g.k * .50, top = Math.min(...m.flatMap(q => q.p.map(p => p[1]))) / 1000 * size; b.put('who', x, y + top + .015 - Math.abs(wave(t, 90, .012)), { h: fh * .62, angle: -.06 }); this.draw(b, m, x, y - Math.abs(wave(t, 90, .006)) - hop, size, { angle: hop ? -.12 : 0 }); return; }
    if (how === 'hang') { const drop = .5 + .5 * wave(t, 1500), [x] = g.at(g.tall ? .5 : .46, 0), y = g.y + g.h * lerp(.20, .52, n < 900 ? 1 : drop), { ctx } = b, S = b.S, scared = n < 1700 || drop > .8, [dx, dy] = g.at(g.tall ? .5 : .46, 1.0); b.put('fright', dx + (scared ? wave(t, 26, .006) : 0), dy + (scared ? 0 : g.k * .10), { h: g.k * .40 }); ctx.beginPath(); ctx.moveTo(x * S, g.y * S); ctx.lineTo(x * S, y * S); ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = S * .004; ctx.stroke(); this.draw(b, m, x, y, g.k * .38, { angle: wave(t, 500, .10), sx: 1 + wave(t, 110, .05) }); const c = g.at(.88, .97); b.put('cat', c[0], c[1], { h: g.k * .24, shade: .3 }); return; }
    if (how === 'eat') { const bites = this.hits % 5, [x, y] = g.at(g.tall ? .5 : .58, g.tall ? .40 : .48), size = g.k * .56, w = who(g.tall ? .5 : .20, .96), { ctx } = b, S = b.S; void w; ctx.save(); for (let i = 0; i < bites; i++) { /* each bite runs into the last: a rim between two of them would hang on nothing */ const a = Math.PI * (.85 + i * .30), q = [x + Math.cos(a) * size * .40, y + Math.sin(a) * size * .40]; ctx.beginPath(); ctx.rect(0, 0, 9 * S, 9 * S); ctx.moveTo((q[0] + size * .23) * S, q[1] * S); ctx.arc(q[0] * S, q[1] * S, size * .23 * S, 0, TAU, true); ctx.clip('evenodd'); } this.draw(b, m, x, y - hop * .4, size, { angle: wave(t, 700, .04) }); ctx.restore(); return; }
    if (how === 'house') { const [x, y] = g.at(.56, .60), size = g.k * .66; this.draw(b, m, x, y, size, { sy: 1 + hop * .8 }); const peek = clamp((n < 2400 ? Math.sin(Math.PI * n / 2400) : 0) * 2); if (peek) b.put('who', x + size * .72 * peek, y + size * .48, { h: fh * .8, shade: .3, flip: true }); else who(.18, .94); return; }
    const [x, y] = g.at(g.tall ? .5 : .60, g.tall ? .44 : .52), beat = Math.abs(wave(t, 300, .03)); who(g.tall ? .5 : .20, .95); this.draw(b, m, x, y - beat - hop, g.k * .60, { angle: wave(t, 300, .05) + (n < 900 ? n / 900 * TAU : 0), sy: 1 - wave(t, 150, .02) });
  }
}
/** Daddy after her again, along the very line she ran. At the end of it, or when she touches the page, he is a ball of her wool. */
class Chase extends Scene {
  constructor(o) { super(o); this.back = [[tall => tall ? 'next/fire/yard-tall' : 'next/fire/yard', .5]]; const C = 'next/chase/'; this.files = { him1: C + 'daddy-run1', him2: C + 'daddy-run2', her1: C + 'rayna-run1', her2: C + 'rayna-run2', cheer: C + 'rayna-cheer', yarn: C + 'yarn', dizzy: C + 'daddy-dizzy', feet: C + 'daddy-feet' }; }
  place(g) { this.g = g; const size = g.k * .74, [x, y] = g.at(.5, .70), put = m => m.p.map(p => [x + p[0] / 1000 * size, y + p[1] / 1000 * size * .8]); this.lines = this.thing.marks.map(m => ({ c: m.c, p: put(m) })); this.way = measure([...this.lines].sort((a, b) => measure(b.p).total - measure(a.p).total)[0].p); }
  touch(p, t, s) { this.caught = t; return super.touch(p, t, s); }
  paint(b, t) {
    const { g, way } = this, { ctx } = b, S = b.S, run = way.total / (g.k * .34) * 1000, all = run + 2300, u = t % all, d = Math.min(1, u / run) * way.total, back = Math.max(0, d - g.k * .30), n = this.caught ? t - this.caught : 1e9, wound = u > run || n < 1700, c = this.lines.at(-1).c, tall = g.k * .27, leg = Math.floor(t / 130) % 2 + 1, bob = Math.abs(wave(t, 95, .010));
    for (const l of this.lines) strand(ctx, l.p.map(p => [p[0] * S, p[1] * S]), l.c, g.k * .024 * S); const her = way.point(d), him = way.point(back), left = q => { const a = way.point(Math.max(0, q - .03)), e = way.point(Math.min(way.total, q + .03)); return e[0] < a[0] - .001; };
    const paintHer = () => u > run ? b.put('cheer', her[0], her[1] - Math.abs(wave(t, 150, .02)), { h: tall * .78, shade: .3 }) : b.put('her' + leg, her[0], her[1] - bob, { h: tall * .74, shade: .3, flip: left(d) });
    const paintHim = () => { if (!wound) { b.put('him' + leg, him[0], him[1] - bob, { h: tall * .92, shade: .3, flip: left(back) }); return; } const since = Math.min(u > run ? u - run : 1e9, n), r = tall * .34 * pop(clamp(since / 260)); if (r < .004) return; this.ball ||= dye(b.images.yarn, c); ctx.save(); ctx.translate(him[0] * S, (him[1] - r) * S); ctx.rotate(wave(t, 90, .16)); ctx.translate(-him[0] * S, -(him[1] - r) * S); const x = him[0], y = him[1] - r; b.put('feet', x, y + r * 1.06, { w: r * 1.2, v: .62 }); if (this.ball) b.put(this.ball, x, y, { w: r * 2, v: .5 }); b.put('dizzy', x, y - r * .72, { w: r * 1.16, v: .96 }); ctx.restore(); };
    if (her[1] < him[1]) { paintHer(); paintHim(); } else { paintHim(); paintHer(); }
  }
}
// A still of the finished job. A book can be opened sideways a month
// later. Fit both the problem and every stray end, in the same units she
// drew in. No new attempt, visitor, hint or physics replay on a page turn.
class Crossing extends Scene {
  constructor(o) {
    super(o);
    const { stop, lap } = o;
    this.wall = stop === 2 || stop === 3;
    this.fruit = stop === 7 && orchard(o);
    this.deep = stop === 5;
    const path = this.wall ? D + 'wall' : this.fruit ? 'next/road/orchard' :
      this.deep ? 'next/road/deep' : D + 'gorge';
    this.back = [[tall => path + (tall ? '-tall' : ''), 1, this.fruit?.mirror]];
    this.files = { bear: R + 'bear-laugh', wow: R + 'bear-wow' };
    if (this.fruit) Object.assign(this.files, { basket: 'home/basket', mango: 'next/shop/mango' });
    else if (this.wall) {
      this.back = [];
      this.files.wall = path;
      this.files.tall = path + '-tall';
      this.files.friend = stop === 3 ? 'hide/plush_unicorn_kitty_idle' : R + 'cat-laugh';
      if (stop === 3) this.files.pond = D + 'pond';
    } else {
      this.files.bank = D + 'bank';
      this.files.friend = stop === 1 ? (lap ? 'next/fire/duck' : R + 'cat-laugh') : 'next/fire/engine-laugh';
      if (this.deep) this.files.branch = 'next/road/branch';
      if (stop === 4) this.files.stone = 'next/road/stone';
    }
  }
  place(g) {
    super.place(g);
    const { marks } = this.thing;
    const [cx, cy] = this.wall ? [0, -.5] : this.fruit ? [.72, .5] : [.5, 0];
    const [x, y] = g.at(this.wall ? (g.tall ? .65 : .58) : .5,
      this.wall ? (g.tall ? .627 : .57) : this.deep ? .64 : !this.fruit && g.tall ? .575 : .5);
    const margin = g.k * .055;
    let size = this.wall ? g.h * (g.tall ? .356 : .496) :
      this.fruit ? Math.min(g.w / 1.44, g.h) : Math.min(g.w * .54, g.h * .72);
    for (const m of marks) for (const [u, v] of m.p) {
      const dx = u / 1000 - cx, dy = v / 1000 - cy;
      if (dx) size = Math.min(size, ((dx < 0 ? x - g.x : g.x + g.w - x) - margin) / Math.abs(dx));
      if (dy) size = Math.min(size, ((dy < 0 ? y - g.y : g.y + g.h - y) - margin) / Math.abs(dy));
    }
    this.size = size;
    this.at = (a, b) => [x + size * (a - cx), y + size * (b - cy)];
  }
  ledge({ ctx, images, S }) {
    const { g, at } = this, image = g.tall ? images.tall : images.wall;
    if (!image) return;
    // Pin the painted lip and grass to her actual climb, even when a long
    // mark makes us pull back. Only the scenery adjusts to fit the ink.
    const source = g.tall ? [0, .449, .805, 1] : [0, .322, .818, 1];
    const edge = [g.y, at(0, -1)[1], at(0, 0)[1], g.y + g.h];
    const w = (at(0, 0)[0] - g.x) / .579;
    for (let i = 0; i < 3; i++) ctx.drawImage(image, 0, source[i] * image.height, image.width,
      (source[i + 1] - source[i]) * image.height, g.x * S, edge[i] * S, w * S, (edge[i + 1] - edge[i]) * S + 1);
  }
  paint(b, t) {
    const { g, size, at, thing, fruit, wall, deep } = this;
    const bear = this.since(t) < 800 ? 'wow' : 'bear';
    const h = Math.min(g.tall ? (fruit ? .20 : .185) * g.k : .26 * g.k, size * .44);
    if (!wall && !fruit) {
      const w = (g.w - size) / 2 / .775, height = (g.y + g.h - at(0, 0)[1]) / .823;
      for (const side of [0, 1]) b.put('bank', ...at(side, 0), { u: .775, v: .177, w, h: height, flip: !!side });
      if (deep) b.put('branch', g.x, at(0, bough(thing).y)[1], { u: 0, v: .87, w: (g.w + size * 1.08) / 2 });
      if (thing.stop === 4) for (const x of thing.lap ? [.32, .68] : [.5]) {
        b.put('stone', ...at(x, river(thing).bed), { v: .06, w: size * (thing.lap ? .21 : .26) });
      }
    } else if (wall) {
      this.ledge(b);
      if (thing.stop === 3) b.put('pond', ...at(-.46, 0), { u: 1, v: .31, w: size });
    }
    const [x, y] = at(0, 0);
    this.draw(b, thing.marks, x, y, size, { width: Math.min(size * .038, g.k * .023) });
    if (fruit) {
      const [gx, gy] = at(fruit.goal.x, fruit.goal.y);
      b.put(bear, gx, gy, { h, flip: !fruit.mirror });
      b.put('basket', gx, gy, { w: size * .32, v: .40 });
      b.put('mango', gx, gy, { w: size * .11, v: .46 });
    } else if (wall) {
      b.put('friend', ...at(.17, -1), { h: h * .73, flip: true, shade: .3 });
      b.put(bear, ...at(g.tall ? .41 : .59, -1), { h, flip: true, shade: .3 });
    } else {
      const inset = (g.w - size) * .25, foot = y;
      b.put(bear, g.x + inset, foot, { h, shade: .3 });
      const friend = thing.stop === 1 ? { h: h * .87 } : { w: Math.min(1.65 * inset, h * 1.45) };
      b.put('friend', g.x + g.w - inset, foot, { ...friend, flip: true, shade: .3 });
    }
  }
}

/** What she drew on the way after Chellar, still holding. */
class Way extends Scene {
  constructor(o) {
    super(o); const place = { gap: 'gorge', wall: 'wall', rain: 'rain', wind: 'wind', dark: 'cave', cart: 'road', door: 'porch' }[o.act]; this.back = [[tall => D + place + (tall ? '-tall' : ''), 1]]; this.sound = { gap: 'boing', wall: 'boing', rain: 'splash', wind: 'whoosh', dark: 'twinkle', cart: 'boing', door: 'knock' }[o.act];
    this.files = { ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['w' + i, R + 'walk' + i])), bear: R + 'bear-laugh', hug: R + 'bear-hug', cat: R + 'cat-laugh', cart: D + 'cart-bare' };
  }
  place(g) { this.g = g; const m = this.thing.marks, span = l => Math.max(...l.p.map(p => p[0])) - Math.min(...l.p.map(p => p[0])), long = [...m].sort((a, b) => span(b) - span(a))[0]; if (this.thing.act !== 'gap') return; const k = this.size = g.k * .82, [x, y] = this.mid = g.at(.5, .60), pts = long.p.map(p => [x + p[0] / 1000 * k, y + p[1] / 1000 * k]); this.walk = walkOn(pts[0][0] > pts.at(-1)[0] ? pts.reverse() : pts, { pace: .3, least: 2600, most: 5200 }); }
  paint(b, t) {
    const { g } = this, { act, marks: m } = this.thing, n = this.since(t), hop = hopOf(t, this.hit, 520, .10), leg = 'w' + Math.floor(t / 90) % 8, { ctx } = b, S = b.S;
    if (act === 'gap') { this.draw(b, m, ...this.mid, this.size); const back = Math.floor(t / (this.walk.ms + 900)) % 2, k = clamp((t % (this.walk.ms + 900)) / this.walk.ms), p = this.walk.at(back ? 1 - k : k); b.put(leg, p.x, p.y - hop, { h: g.k * .28, flip: !!back, angle: clamp(p.angle, -.5, .5) }); if (n < 1400) b.put('cat', p.x, p.y - g.k * .27 - hop, { h: g.k * .14 }); return; }
    if (act === 'wall') { const [x, y] = g.at(g.tall ? .40 : .46, .50), size = g.k * .68, k = .5 - .5 * Math.cos(t / 1900); this.draw(b, m, x, y, size); b.put('bear', x + wave(t, 160, .012), y + size * (.42 - .86 * k) - hop, { h: g.k * .22, angle: wave(t, 160, .07) }); return; }
    if (act === 'rain') { const [x, y] = g.at(.5, .46), size = g.k * .56; b.put('bear', x, g.y + g.h * .90 - Math.abs(wave(t, 260, .014)), { h: g.k * .28, shade: .3 }); this.draw(b, m, x, y - hop, size); ctx.save(); ctx.strokeStyle = 'rgba(140,200,245,.95)'; ctx.lineWidth = S * .006; ctx.lineCap = 'round'; for (let i = 0; i < (n < 1500 ? 90 : 36); i++) { const u = (i * .618) % 1, k = (t / 900 + i * .37) % 1, X = g.x + u * g.w, under = Math.abs(X - x) < size * .46, end = under ? y - size * .30 : g.y + g.h * .90, Y = lerp(g.y + g.h * .10, end, k); ctx.beginPath(); ctx.moveTo(X * S, Y * S); ctx.lineTo(X * S, (Y - .02) * S); ctx.stroke(); } ctx.restore(); return; }
    if (act === 'wind') { const a = t / 1300, [x, y] = g.at(.56 + Math.cos(a) * .13, .32 + Math.sin(a * 2) * .06), swing = wave(t, 700, .3) + (n < 1200 ? n / 1200 * TAU : 0), size = g.k * .46, r = g.k * .50, bx = x + Math.sin(swing) * r, by = y + Math.cos(swing) * r; ctx.beginPath(); ctx.moveTo(x * S, y * S); ctx.lineTo(bx * S, by * S); ctx.strokeStyle = '#4b2c25'; ctx.lineWidth = S * .005; ctx.stroke(); b.put('bear', bx, by + g.k * .12, { h: g.k * .22, angle: -swing * .6 }); this.draw(b, m, x, y, size, { angle: wave(t, 700, .12) }); return; }
    if (act === 'dark') { const [x, y] = g.at(.5, .40), glow = .5 + .08 * wave(t, 320) + (n < 1200 ? .35 * (1 - n / 1200) : 0); ctx.fillStyle = 'rgba(24,16,58,.62)'; ctx.fillRect(g.x * S, g.y * S, g.w * S, g.h * S); const q = ctx.createRadialGradient(x * S, y * S, 0, x * S, y * S, g.k * S * glow * 1.3); q.addColorStop(0, 'rgba(255,226,140,.85)'); q.addColorStop(1, 'rgba(255,200,90,0)'); ctx.fillStyle = q; ctx.fillRect(g.x * S, g.y * S, g.w * S, g.h * S); this.draw(b, m, x, y - hop, g.k * .42, { angle: wave(t, 900, .05) }); const p = g.at(.5, .95); b.put('hug', p[0], p[1], { h: g.k * .32, shade: .3 }); return; }
    if (act === 'cart') { const k = (t / 5600) % 1, [x, y] = g.at(-.25 + 1.5 * k, .84), w = g.k * .66, r = g.k * .22, roll = t / 5600 * 1.5 * g.w / (r / 2); b.put('bear', x - w * .1, y - r * .22 - w * .26 - Math.abs(wave(t, 110, .02)) - hop, { h: g.k * .24 }); b.put('cart', x, y - r * .22, { w, v: .84, angle: wave(t, 110, .012) }); for (const d of [-.27, .06]) this.draw(b, m, x + d * w, y - r * .22, r * 1.15, { angle: roll }); return; }
    const [x, y] = g.at(.5, .42), size = g.k * .56; this.draw(b, m, x, y, size, { angle: n < 700 ? wave(t, 40, .03) : 0 }); const p = g.at(.5, .97); b.put('bear', p[0], p[1] - hop - Math.abs(wave(t, 260, .014)), { h: g.k * .30, shade: .3 });
  }
}
class Butterfly extends Scene {
  constructor(o) { super(o); this.back = [[tall => 'next/fire/' + (tall ? 'yard-tall' : 'yard'), .7]]; this.sound = 'twinkle'; this.files = { fly: 'characters/butterfly_open' }; }
  paint(b, t) { const { g } = this, n = this.since(t), more = Math.min(6, this.hits); for (let i = more; i >= 0; i--) { const a = t / 1500 + i * 1.3, r = n < 1600 ? 1.35 : 1, [x, y] = g.at(.5 + Math.cos(a) * .24 * r + (i ? wave(i * 900, 100, .1) : 0), .48 + Math.sin(a * 2) * .16 * r), size = g.k * (i ? .16 : .42), beat = .72 + .28 * Math.abs(wave(t + i * 90, 110)), tilt = Math.cos(a) * .2; b.put('fly', x, y, { w: size, v: .5, sx: beat, angle: tilt }); for (const side of [-1, 1]) this.draw(b, this.thing.marks, x + side * size * .25 * beat, y - size * .08, size * .30, { sx: side * beat, angle: tilt, width: size * .022 }); } }
}
class Kite extends Scene {
  constructor(o) { super(o); this.back = [[tall => 'next/fire/' + (tall ? 'yard-tall' : 'yard'), .5]]; this.sound = 'whoosh'; this.files = { kite: 'january/patang-yellow', who: P + 'dada/kite-flying' }; }
  paint(b, t) { const { g } = this, n = this.since(t), a = t / 1200, dive = n < 1300 ? Math.sin(Math.PI * n / 1300) : 0, [x, y] = g.at(.62 + Math.cos(a) * .13 - dive * .2, .32 + Math.sin(a * 2) * .05 + dive * .3), [dx, dy] = g.at(.20, .95), { ctx } = b, S = b.S, w = g.k * .40, tilt = wave(t, 600, .14) + (n < 1300 ? n / 1300 * TAU : 0); b.put('who', dx, dy, { h: g.k * .46, shade: .3 }); ctx.beginPath(); ctx.moveTo((dx + .06) * S, (dy - g.k * .30) * S); ctx.quadraticCurveTo(lerp(dx, x, .5) * S, (lerp(dy, y, .4)) * S, x * S, y * S); ctx.strokeStyle = 'rgba(75,44,37,.7)'; ctx.lineWidth = S * .003; ctx.stroke(); b.put('kite', x, y, { w, v: .5, angle: tilt }); this.draw(b, this.thing.marks, x, y, w * .60, { angle: tilt }); }
}
const NAMED = { MAMA: FRIEND.mama, DADA: FRIEND.dada, DADDY: FRIEND.daddy, BA: FRIEND.ba, CAT: FRIEND.cat, BEAR: FRIEND.bear, VEER: FRIEND.veer };
class Word extends Scene {
  constructor(o) { super(o); this.back = [[tall => T + (tall ? 'lookroom-tall' : 'lookroom'), .8]]; this.sound = 'chime'; this.files = { who: NAMED[o.word] || (o.name ? 'next/fire/rayna-cheer' : FRIEND.bear) }; }
  paint(b, t) { const { g } = this, wide = Math.max(.4, this.thing.wide || 3), k = Math.min(g.w * .84 / wide, g.k * .42), [x, y] = g.at(.5, g.tall ? .34 : .36), n = this.since(t); for (const m of this.thing.marks) { const at = m.p[0][0] / 1000 / wide, up = n < 1400 ? .10 * Math.sin(Math.PI * clamp((n - at * 700) / 700)) : Math.max(0, wave(t - at * 1200, 420)) * .018; drawLines(b.ctx, [m], 'crayon', clamp(k * .062, .010, .03) * b.S, p => [(x + (p[0] / 1000 - wide / 2) * k) * b.S, (y + (p[1] / 1000 - .5) * k - up) * b.S], this.thing.marks.indexOf(m) + 1); } const p = g.at(.5, .96), small = ['CAT', 'BEAR'].includes(this.thing.word); b.put('who', p[0], p[1] - hopOf(t, this.hit) - Math.abs(wave(t, 330, .012)), { h: g.k * (small ? .30 : .44), shade: .32 }); }
}
/** A picture from Paint, in a frame, and somebody who loves it. */
class Picture extends Scene {
  constructor(o) { super(o); this.back = [[tall => T + (tall ? 'lookroom-tall' : 'lookroom'), .8]]; this.sound = 'cheer'; this.files = { frame: 'next/cat/frame', ba: FRIEND.ba, dada: FRIEND.dada, hug: R + 'bear-hug' }; this.gallery = o.ref; }
  paint(b, t) { const { g } = this, img = b.images.pic, [x, y] = g.at(.5, g.tall ? .34 : .42), w = g.k * .62, tilt = this.since(t) < 1200 ? wave(t, 70, .05) * (1 - this.since(t) / 1200) : 0; if (img) { const { ctx } = b, S = b.S, A = img.width / img.height, iw = w * (A > 1 ? 1 : A), ih = iw / A; ctx.save(); ctx.translate(x * S, y * S); ctx.rotate(tilt - .015); ctx.fillStyle = '#4b2c25'; ctx.fillRect((-iw / 2 - .028) * S, (-ih / 2 - .028) * S, (iw + .056) * S, (ih + .056) * S); ctx.fillStyle = '#e0a552'; ctx.fillRect((-iw / 2 - .022) * S, (-ih / 2 - .022) * S, (iw + .044) * S, (ih + .044) * S); ctx.fillStyle = '#fffaf0'; ctx.fillRect(-iw / 2 * S, -ih / 2 * S, iw * S, ih * S); ctx.drawImage(img, -iw / 2 * S, -ih / 2 * S, iw * S, ih * S); ctx.restore(); }
    for (const [who, u, ms] of [['ba', g.tall ? .24 : .13, 330], ['dada', g.tall ? .76 : .87, 290]]) { const p = g.at(u, .97); b.put(who, p[0], p[1] - hopOf(t, this.hit) - Math.abs(wave(t, ms, .012)), { h: g.k * .48, shade: .32, flip: who === 'dada' }); } if (!img) { const p = g.at(.5, .9); b.put('hug', ...p, { h: g.k * .4 }); } }
}
/** The party she made happen: her drawing on the New Year rocket, or Bear's cake. */
class Party extends Scene {
  constructor(o) { super(o); this.year = o.id2 === 'newyear'; this.back = [[tall => this.year ? T + (tall ? 'launch-tall' : 'launch') : T + (tall ? 'party-tall' : 'party'), 1]]; this.sound = this.year ? 'sparkle' : 'cheer'; this.files = { bear: R + 'bear-laugh', ba: FRIEND.ba, dada: FRIEND.dada, mama: FRIEND.mama, cat: R + 'cat-laugh', cake: T + 'bear-self' }; }
  paint(b, t) {
    const { g } = this, m = this.thing.marks, n = this.since(t); if (!this.year) { const line = g.at(.5, g.tall ? .63 : .645)[1], [x] = g.at(g.tall ? .5 : .28, 0); b.put('cake', x, line - hopOf(t, this.hit), { w: g.k * .40, sy: 1 + wave(t, 420, .008) }); const p = g.at(g.tall ? .5 : .68, g.tall ? .78 : .74); this.draw(b, m, p[0], p[1] - Math.abs(wave(t, 400, .008)) - hopOf(t, this.hit), g.k * .50); return; }
    const { ctx } = b, S = b.S, cycle = 3000, q = Math.min(t % cycle, n), up = clamp(q / 900), [x, y] = g.at(.5, lerp(.95, .32, up)); if (up < 1) this.draw(b, m, x, y, g.k * .22, { angle: wave(t, 60, .05) });
    else { const k = clamp((q - 900) / 500), fade = 1 - clamp((q - 2200) / 700); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, r = g.k * (.30 + .10 * (i % 2)) * k; b.dot(x + Math.cos(a) * r, y + Math.sin(a) * r + .05 * k * k, .009 * fade, ['#ffd45e', '#ff8fc0', '#6fdccb', '#fff6cf'][i % 4]); } this.draw(b, m, x, y, g.k * (.22 + .34 * pop(k)), { alpha: Math.max(.001, fade), width: .016 }); }
    [['ba', .14, .40], ['dada', .34, .42], ['mama', .66, .41], ['bear', .84, .24], ['cat', .50, .18]].forEach(([who, u, h], i) => { const p = g.at(u, .96); b.put(who, p[0], p[1] - Math.abs(wave(t + i * 130, 260, .014)), { h: g.k * h, shade: .3 }); });
  }
}
/** Her rangoli on the step at evening, lamps and all. A touch and it turns once, like a dance. */
class Rangoli extends Scene {
  constructor(o) { super(o); this.back = [[tall => 'next/rangoli/' + (tall ? 'step-tall' : 'step-wide'), .8]]; this.sound = 'mandir_dandiya'; this.files = { ba: P + 'ba/garba', dada: P + 'dada/dandiya', cat: R + 'cat-sit' }; }
  paint(b, t) {
    const { g } = this, n = this.since(t), size = g.k * .74, [x, y] = g.at(.5, g.tall ? .42 : .50), { ctx } = b, S = b.S; if (!this.art) { this.art = document.createElement('canvas'); paintRangoli(this.art, { ...this.thing.rangoli, lit: true }, { size: Math.min(620, size * S) }); }
    ctx.fillStyle = 'rgba(36,18,60,.44)'; ctx.fillRect(g.x * S, g.y * S, g.w * S, g.h * S); const l = ctx.createRadialGradient(x * S, y * S, 0, x * S, y * S, size * S * .8); l.addColorStop(0, `rgba(255,206,110,${.55 + .06 * wave(t, 260)})`); l.addColorStop(1, 'rgba(255,190,90,0)'); ctx.fillStyle = l; ctx.fillRect(g.x * S, g.y * S, g.w * S, g.h * S);
    ctx.save(); ctx.translate(x * S, y * S); ctx.rotate(n < 2200 ? (1 - (1 - n / 2200) ** 3) * TAU : 0); ctx.drawImage(this.art, -size / 2 * S, -size / 2 * S, size * S, size * S); ctx.restore();
    const beat = n < 2600 ? .05 : .014; [['ba', g.tall ? .20 : .11, .44], ['dada', g.tall ? .80 : .89, .46], ['cat', g.tall ? .5 : .74, .19]].forEach(([who, u, h], i) => { const p = g.at(u, .97); b.put(who, p[0], p[1] - Math.abs(wave(t + i * 90, 210)) * (who === 'cat' ? .006 : beat), { h: g.k * h, shade: .3, flip: who === 'dada' }); });
  }
}
const KIND = { doorway: Doorway, rocket: Rocket, birthday: Birthday, glasses: Glasses, rain: Rain, fire: Fire, cat: Cookie, shop: Shop, along: Drawing, way: Way, road: Crossing, butterfly: Butterfly, kite: Kite, word: Word, picture: Picture, party: Party, rangoli: Rangoli, clinic: Clinic, boat: Picnic, ba: BaHouse, chase: Chase };
export const sceneFor = thing => showPage(thing) ? new (KIND[thing.kind] || Drawing)(thing) : null;
