// visits.js - pages from the places she went: the clinic, the picnic and Ba's house. Each one
// lets the funny part of that visit happen again, and a touch makes it happen harder.
import { clamp, lerp, pop, TAU } from '../stories/stage.js';
import { CAUSES, FRIENDS } from '../clinic/plan.js';
import { CLAWS } from '../clinic/claws.js';
import { printMarks } from '../shop/paper.js';
import { whatHappens, poseArt, toranSpot, TORAN } from '../ba/plan.js';
import { drawLines } from './ink.js';
import speech from '../../audio/speech.js';
import { PHRASES } from '../../data/phrases.js';
import { Scene, wave, hopOf, bare, P, R } from './scene.js';

const DOC = 'doctor/', HOLDS = ['spider', 'flower', 'bell'], HELP = { cold: 'blanket', nose: 'tissue', hungry: 'mango', owie: 'bandage' };
const heart = (b, x, y, r, alpha = 1) => { const { ctx } = b, S = b.S; if (r <= 0 || alpha <= 0) return; ctx.save(); ctx.globalAlpha *= alpha; ctx.beginPath(); ctx.moveTo(x * S, (y + r) * S); ctx.bezierCurveTo((x - 2 * r) * S, (y - r * .3) * S, (x - r) * S, (y - 1.5 * r) * S, x * S, (y - r * .5) * S); ctx.bezierCurveTo((x + r) * S, (y - 1.5 * r) * S, (x + 2 * r) * S, (y - r * .3) * S, x * S, (y + r) * S); ctx.fillStyle = '#e8506f'; ctx.fill(); ctx.restore(); };

/** Somebody came in poorly, and she found out why. */
export class Clinic extends Scene {
  constructor(o) {
    super(o); const f = FRIENDS[o.who] || FRIENDS.bear, why = CAUSES[o.cause] || CAUSES.cold; this.f = f; this.claws = o.cause === 'claws'; this.back = [[tall => tall ? 'next/clinic-tall' : DOC + 'room', .8]];
    this.sound = { spider: 'squeak', bell: 'mandir_bell', flower: 'sneeze', claws: 'meow', cold: 'giggle', nose: 'giggle', hungry: 'munch', owie: 'clinic_strip' }[o.cause] || 'giggle';
    const thing = HOLDS.includes(o.cause) ? o.cause === 'bell' ? 'music-band/bell-v1' : bare(why.hides) : HELP[o.cause] === 'mango' ? 'next/shop/mango' : DOC + (HELP[o.cause] || 'blanket');
    this.files = { sick: bare(f.signs[why.sign] || f.well), well: bare(f.well), it: thing, doc: DOC + 'rayna-listen', joy: DOC + 'rayna-joy', ...(this.claws ? { paw: 'next/clinic/kitten-paw' } : {}) };
  }
  /** Her own painted claws, on the kitten's paw. */
  painted(b) {
    if (this.paw || !b.images.paw) return this.paw; const c = this.paw = document.createElement('canvas'), ink = document.createElement('canvas'); c.width = 500; c.height = 451; printMarks(ink, this.thing.claws || [], { width: 500, height: 451 });
    const g = ink.getContext('2d'), k = ink.width / 1000; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; g.beginPath(); for (const [x, y, rx, ry] of CLAWS) { g.moveTo((x + rx) * k, y * k); g.ellipse(x * k, y * k, rx * k, ry * k, 0, 0, TAU); } g.fill();
    const q = c.getContext('2d'); q.drawImage(b.images.paw, 0, 0, 500, 451); q.drawImage(ink, 0, 0, 500, 451); return c;
  }
  paint(b, t) {
    const { g, f } = this, cause = this.thing.cause; this.t0 ??= t; const n = t - (this.hit || this.t0 + 2300), sick = !this.hits && n < 0 && !this.claws, tall = f.tall, h = g.k * (tall ? .62 : .46), [x, y] = g.at(g.tall ? .64 : .60, .90), [dx, dy] = g.at(g.tall ? .24 : .22, .97), dh = g.k * .50, up = n >= 0 && n < 4000 ? Math.abs(wave(t, 190, .03)) : 0;
    b.put(sick ? 'doc' : 'joy', dx, dy - (sick ? 0 : Math.abs(wave(t, 230, .02))), { h: dh, shade: .3 });
    if (this.claws) { const paw = this.painted(b), [px, py] = g.at(g.tall ? .52 : .54, g.tall ? .42 : .98), big = n >= 0 && n < 1600 ? wave(t, 90, .16) : wave(t, 520, .05); b.put('well', ...g.at(g.tall ? .74 : .84, .93), { h: g.k * .42, shade: .3, flip: true }); if (paw) b.put(paw, px, py, { h: g.k * .62, angle: big, v: g.tall ? .5 : 1 }); return; }
    b.put(sick ? 'sick' : 'well', x + (sick ? wave(t, 32, .006) : 0), y - up, { h, shade: .32, sy: n >= 0 && n < 300 ? 1 - .10 * Math.sin(Math.PI * n / 300) : 1 });
    if (n < 0) return; const k = clamp(n / 620), arc = .34 * Math.sin(Math.PI * k), from = [x, y - h * .45];
    if (HOLDS.includes(cause)) { // Out it comes, over her head, and there it stays, very pleased with itself.
      const jig = n > 620 ? Math.abs(wave(t, 120, .035)) * (n < 3600 ? 1 : .3) : 0, tx = dx - .01, ty = dy - dh * .90; b.put('it', lerp(from[0], tx, k), lerp(from[1], ty, k) - arc - jig, { h: g.k * .17, v: k < 1 ? .5 : .9, angle: k < 1 ? (1 - k) * -TAU : wave(t, cause === 'bell' ? 70 : 240, cause === 'bell' ? .4 : .12) });
    } else if (cause === 'owie') { const [u, v] = f.spot || [50, 30], img = b.images.well, w = h * (img ? img.width / img.height : .7); b.put('it', lerp(dx, x + (u / 100 - .5) * w, k), lerp(dy - dh * .5, y - up - h * (1 - v / 100), k) - arc * .6, { w: g.k * .13 * (1 + .5 * (1 - pop(k))), v: .5 }); }
    else { const gone = cause === 'hungry' ? clamp((n - 620) / 500) : 0; b.put('it', lerp(dx, x, k), lerp(dy - dh * .5, y - h * (cause === 'cold' ? .02 : cause === 'hungry' ? .55 : .0), k) - arc * .7, { w: g.k * (cause === 'cold' ? .34 : .17) * (1 - gone), v: cause === 'hungry' ? .5 : .8 }); }
    if (n < 1900) for (let i = 0; i < 5; i++) { const q = clamp((n - 300 - i * 120) / 1200), a = -Math.PI * (.2 + i * .15); if (q > 0 && q < 1) heart(b, x + Math.cos(a) * g.k * (.17 + .16 * q), y - h * .82 + Math.sin(a) * g.k * (.12 + .14 * q), g.k * .026, 1 - q); }
  }
}

/** Hide and seek at the picnic. His ears stick up behind the very place he hid. */
export class Picnic extends Scene {
  constructor(o) { super(o); this.back = [[() => R + 'bay', .9]]; this.sound = 'cat_laugh'; this.files = { hide: R + { sail: 'sail', basket: 'basket', reeds: 'isle' }[o.place], peek: R + 'cat-peek', leap: R + 'cat-leap', laugh: R + 'cat-laugh', bear: R + 'bear-peek', wow: R + 'bear-wow', ha: R + 'bear-laugh', ...(o.place === 'sail' ? { mast: R + 'mast' } : {}) }; }
  paint(b, t) {
    const { g } = this, n = this.since(t), far = this.thing.place === 'reeds', [x, y] = far ? g.at(g.tall ? .78 : .84, g.tall ? .72 : .74) : g.at(.66, .90), [bx, by] = g.at(g.tall ? .20 : .18, .95), hh = g.k * (far ? .40 : .44), ch = g.k * .30, out = n < 4200;
    const rise = .5 - .5 * Math.cos(t / 760), back = g.at(g.tall ? .46 : .42, .96), k = clamp(n / 700); if (!out) b.put('peek', x + g.k * .05, y - hh * .50 - ch * (.10 + .45 * rise), { h: ch, v: .5 });
    if (this.thing.place === 'sail') b.put('mast', x - g.k * .21, y, { h: hh * 1.3, u: .1 }); b.put('hide', x + (out && n < 500 ? wave(t, 40, .008) : 0), y, { h: hh, sy: out && n < 300 ? 1 - .08 * Math.sin(Math.PI * n / 300) : 1 });
    if (out) b.put(k < 1 ? 'leap' : 'laugh', lerp(x, back[0], k), lerp(y - hh * .5, back[1], k) - .38 * Math.sin(Math.PI * k) - (k < 1 ? 0 : Math.abs(wave(t, 120, .02))), { h: ch, v: k < 1 ? .5 : 1, angle: k < 1 ? lerp(.5, -.5, k) : wave(t, 160, .08), flip: k < 1, shade: k < 1 ? 0 : .3 });
    b.put(!out ? 'bear' : n < 900 ? 'wow' : 'ha', bx, by - (out ? Math.abs(wave(t, 150, .018)) : 0), { h: g.k * .36, shade: .3 });
  }
}

/** Ba's house: a word on somebody, a garland over the door, or the lamp in front of the mandir. */
export class BaHouse extends Scene {
  constructor(o) {
    super(o); this.back = [[tall => tall ? 'next/ba-room-tall' : 'family-home/room', .9]]; const did = this.did = o.what === 'word' ? whatHappens(o.word, o.who) : null; this.sound = did?.sound || (o.what === 'aarti' ? 'mandir_bell' : 'twinkle');
    this.files = { ba: P + (o.what === 'aarti' ? 'ba/namaste' : 'ba/clapping'), dada: P + (o.what === 'aarti' ? 'dada/namaste' : 'dada/laughing'), ...(o.what === 'word' ? { who: bare(did?.art || poseArt(o.who, o.who === 'hiralba' ? 'cheer' : 'kite-cheer')), ...(did?.prop && !did.prop.endsWith('.svg') ? { prop: bare(did.prop) } : {}) } : {}), ...(o.what === 'aarti' ? { mandir: 'family-home/ba-room-mandir', thali: 'family-home/mandir-thali',
      mountain: 'family-home/mandir-hanuman-fly', mushak: 'family-home/mandir-mushak', modak: 'family-home/mandir-modak' } : { flower: 'family-home/mandir-flower' }) };
  }
  touch(p, t, s) {
    if (this.thing.what !== 'aarti') return super.touch(p,t,s);
    const u = (p[0] - this.g.x) / this.g.w;
    this.story = u < .47 ? 'share' : u > .53 ? 'help' : '';
    this.hit = Math.max(.001,t); this.hits++; this.told = 0;
    if (!this.lastChime || t - this.lastChime > 1000) {
      this.lastChime = t || .001;
      s.play(this.story === 'share' ? 'mandir_ganpati' : this.story === 'help' ? 'mandir_hanuman' : 'mandir_bell');
    }
    return true;
  }
  /** Ba tells the two halves of it, one after the other. What she says is on the page while she says it. */
  tells(first, second, elapsed) {
    if (this.told === 0 || this.told === 1 && elapsed > 2300 && !speech.isSpeaking()) {
      const key = this.told++ ? second : first, mine = this.words = { key };
      if (!speech.available(key)) { this.words = null; return ''; }
      void speech.say(key).then(() => { if (this.words === mine) this.words = null; });
    }
    return this.words ? PHRASES[this.words.key].text : '';
  }
  littleStory(b, elapsed, calm) {
    const g = this.g, k = g.k, active = this.story && elapsed < 5600;
    if (!active) return '';
    const t = clamp(elapsed/5200), grow = calm ? 1 : Math.min(clamp(t*6),clamp((1-t)*6));
    if (this.story === 'help') {
      // Hanuman brings the mountain. Keep it upright, with a gentle flight.
      const flight = calm ? .39 : .5 - .5*Math.cos(Math.PI*t), [x,y] = g.at(.65 - .34*flight, .50 - .125*Math.sin(flight*Math.PI));
      b.put('mountain', x, y, { h:k*.31*grow, shade:.2, v:.5 });
      return this.tells('gu_book_medicine', 'gu_book_mountain', elapsed);
    }
    const come = calm ? 1 : clamp(t*3), give = calm ? 1 : clamp((t-.32)*3);
    const [x,y] = g.at(.21 + .102*come, .80);
    b.put('mushak', x, y, { h: k*.156*grow, shade:.18 });
    b.put('modak', x + k*(.212-.139*give), y - k*(.155-.10*give+.075*Math.sin(Math.PI*give)), { h:k*.095*grow, shade:.25 });
    return this.tells('gu_book_mouse', 'gu_book_modak', elapsed);
  }
  paint(b, t, calm = false) {
    const { g } = this, o = this.thing, n = this.since(t), side = (u, who, h, flip) => { const p = g.at(u, .97); b.put(who, p[0], p[1] - (o.what === 'aarti' ? 0 : Math.abs(wave(t + u * 700, 260, n < 1800 ? .035 : .010))), { h: g.k * h, shade: .3, flip }); };
    if (o.what === 'toran') { const [x0, y0] = g.at(.06, .05), w = g.w * .88, h = g.k * .30, sway = wave(t, 700, .006) + (n < 1800 ? wave(t, 110, .02) * (1 - n / 1800) : 0); for (let i = 0; i < TORAN; i++) { const s = toranSpot(i), grow = pop(clamp((t - (this.t0 ??= t) - i * 90) / 300)); b.put('flower', x0 + s.x / 100 * w + sway * s.y / 40, y0 + s.y / 100 * h, { w: w / TORAN * 1.12 * grow, v: .5, angle: i + sway * 6 }); if (n < 2400) { const k = (n / 2400 + i * .13) % 1; b.put('flower', x0 + s.x / 100 * w + wave(i * 999 + t, 300, .02), y0 + h * .6 + k * g.h * .8, { w: g.k * .05, v: .5, angle: k * 7 + i, alpha: 1 - k }); } } side(g.tall ? .30 : .30, 'ba', .52); side(g.tall ? .72 : .70, 'dada', .54, true); return; }
    if (o.what === 'aarti') {
      const [x, y] = g.at(.5, g.tall ? .62 : .79), { ctx, S } = b;
      // One circle when the page opens. Another only when a hand asks.
      const run = this.story ? Math.max(3000,t) : this.hit ? n : t;
      const a = Math.PI * .5 + TAU * (calm ? 0 : clamp(run / 2650));
      let px = x + Math.cos(a) * g.k * .16, py = y - g.k * .155 + Math.sin(a) * g.k * .107;
      b.put('mandir', x, y, { h: g.k * .6 });
      const trace = o.marks?.[0]?.p;
      if (!calm && run < 2650 && trace?.length >= 6) {
        const points = trace.map(([dx, dy]) => [x + dx * .00039 * g.k, y - .22*g.k + dy * .00034 * g.k]);
        const here = (points.length - 1) * clamp(run / 2650), i = Math.floor(here);
        const left = points[i], right = points[Math.min(points.length - 1,i+1)];
        const settle = clamp((run - 2320) / 330);
        px = lerp(lerp(left[0], right[0], here-i), x, settle);
        py = lerp(lerp(left[1], right[1], here-i), y - g.k * .048, settle);
        ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; ctx.lineWidth = g.k * S * .009;
        ctx.globalAlpha = 1 - settle; ctx.strokeStyle = '#ffea86'; ctx.shadowColor = '#ff982e'; ctx.shadowBlur = 5;
        ctx.beginPath(); ctx.moveTo(...points[Math.max(0,i-10)].map(v => v * S));
        for (let j = Math.max(1,i-9); j <= i; j++) ctx.lineTo(points[j][0]*S,points[j][1]*S);
        ctx.lineTo(px*S,py*S); ctx.stroke(); ctx.restore();
      }
      const l = ctx.createRadialGradient(px * S, py * S, 0, px * S, py * S, g.k * .42 * S);
      l.addColorStop(0, 'rgba(255,214,101,.80)'); l.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.save(); ctx.fillStyle = l; ctx.fillRect(g.x * S, g.y * S, g.w * S, g.h * S);
      b.put('thali', px, py, { w: g.k * .21, v: .5 });
      b.dot(px - g.k * .019, py - g.k * .034, g.k * .013, '#fff6bc');
      const line = this.littleStory(b,n,calm);
      const size = g.k * S, half = Math.min(g.w*S*.291, size*(line.length > 15 ? .49 : .342));
      ctx.font = 'bold ' + Math.round(size * .068) + 'px "Nirmala UI", "Gujarati Sangam MN", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const [cx,cy] = g.at(.5, .896);
      if (line) {
        ctx.fillStyle = '#fff2d2'; ctx.beginPath();
        ctx.roundRect(cx*S-half, cy*S - size*.068, half*2, size*.135, size*.066); ctx.fill();
        ctx.fillStyle = '#773724'; ctx.fillText(line, cx*S, cy*S + size*.005, 1.83*half);
      }
      ctx.restore();
      side(g.tall ? .20 : .14, 'ba', .48); side(g.tall ? .80 : .86, 'dada', .50, true);
      return;
    }
    const did = this.did, u = g.tall ? .5 : .56, [x, y] = g.at(u, .95), size = did?.size || 1, h = g.k * .58 / Math.max(1, size * .8), move = did?.move, fast = n < 2000 ? 2.2 : 1, [cx, lift, tilt] = move === 'prowl' ? [wave(t * fast, 800, .10), Math.abs(wave(t * fast, 150, .012)), 0] : move === 'ride' ? [wave(t * fast, 1000, .16), Math.abs(wave(t * fast, 170, .03)), wave(t * fast, 170, .06)] : ['float', 'buzz'].includes(move) ? [wave(t * fast, move === 'buzz' ? 300 : 1100, .05), g.k * .06 + wave(t * fast, 420, .03), wave(t * fast, 420, .08)] : move === 'spin' ? [0, 0, n < 1200 ? n / 1200 * TAU : wave(t, 300, .10)] : [0, Math.abs(wave(t * fast, 260, .03)), wave(t * fast, 300, .07)], up = lift + hopOf(t, this.hit, 520, .08), X = x + cx * g.k;
    const ride = did?.at === 'ride', img = b.images.prop, pw = g.k * (ride ? .50 : did?.at === 'over' ? .22 : .28); if (did?.at === 'beside') b.put('prop', x + g.k * .34, y - Math.abs(wave(t + 300, 210, .02)), { w: pw, shade: .3 });
    b.put('who', X, y - up - (ride && img ? pw * img.height / img.width * .45 : 0), { h: h * (ride ? .8 : 1), v: 1, angle: tilt, shade: ride ? 0 : .3 }); if (ride) b.put('prop', X, y - up, { w: pw, angle: tilt * .5, shade: .4 }); if (did?.at === 'over') b.put('prop', X + wave(t, 330, .05), y - up - h * .98, { w: pw, angle: wave(t, 260, .14) });
    if (n < 1500) for (let i = 0; i < 6; i++) { const k = clamp((n - i * 60) / 1200), a = -Math.PI * (.1 + i * .16); if (k > 0) b.dot(X + Math.cos(a) * g.k * .44 * k, y - h * .6 + Math.sin(a) * g.k * .36 * k + .1 * k * k, .010 * (1 - k), ['#ffd45e', '#ff8fc0', '#6fdccb'][i % 3]); }
    if (o.who !== 'ba') side(g.tall ? .14 : .12, 'ba', .44); else side(g.tall ? .14 : .12, 'dada', .46);
    if (!o.marks?.length) return; // Her tag, on a string on the wall.
    const wide = Math.max(.5, o.wide || 2), tw = Math.min(g.k * .52, g.k * .20 * wide + .05), th = tw / wide * .9 + .03, [tx, ty] = g.at(g.tall ? .5 : .22, g.tall ? .20 : .24), { ctx } = b, S = b.S; ctx.save(); ctx.translate(tx * S, ty * S); ctx.rotate(-.05 + (n < 900 ? wave(t, 60, .05) : 0)); ctx.fillStyle = '#fff8e4'; ctx.strokeStyle = '#6a4030'; ctx.lineWidth = .005 * S; ctx.beginPath(); ctx.roundRect(-tw / 2 * S, -th / 2 * S, tw * S, th * S, .02 * S); ctx.fill(); ctx.stroke();
    const k = (tw - .06) / wide; if (!this.tag) this.tag = o.marks; drawLines(ctx, this.tag, 'pen', Math.max(2, k * .075 * S), ([a, c]) => [(a / 1000 - wide / 2) * k * S, (c / 1000 - .5) * k * S]); ctx.restore();
  }
}
