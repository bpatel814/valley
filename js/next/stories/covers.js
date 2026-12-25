// covers.js - five painted covers. Once she has told a story, its cover shows what she made.
import { ageOf } from './birthday.js';
import { FACE } from './glasses.js';
import { lerp } from './stage.js';

const F = 'next/stories/';
export const LABELS = Object.freeze({ birthday: 'Whose birthday?', doorway: 'Where is Daddy?', glasses: 'Where are the glasses?', rain: 'Rain at Ba’s', rocket: 'Ba watches the rocket' });
export const COVER_FILES = { party: F + 'party', cake: F + 'cake', 'bear-self': F + 'bear-self', 'cat-self': F + 'cat-self', 'daddy-self': F + 'daddy-self', 'bear-old': F + 'bear-old', hall: F + 'hall', yard: 'next/fire/yard', bite: F + 'door-bite', ladoo: 'next/fire/ladoo', leaf: F + 'leaf', room: F + 'lookroom', 'daddy-wow': F + 'daddy-wow', 'daddy-squint': F + 'daddy-squint', 'dada-wow': F + 'dada-wow', glasses: 'stories/everyday/glasses', rain: F + 'rain', cloud: F + 'cloud', 'ba-wet': F + 'ba-wet', ba: 'people/ba/clapping', dada: 'people/dada/laughing', bear: 'riverlight/bear-sit', launch: F + 'launch', pad: F + 'pad', 'ba-calm': F + 'ba-calm', 'bear-in': 'riverlight/bear-peek', hand: 'ui/hand' };
const small = (b, marks, map, width) => { for (const m of marks || []) b.ink(m.p, m.c, width, { map: p => map([p[0] / 1000, p[1] / 1000]) }); };

/** b.S is the cover's height: everything here is in cover heights, `w` across. */
export function paintCover(id, b, w, page, W, H) {
  // Upright covers are taller than wide: the same picture stands at the foot of the page.
  const { ctx } = b, room = (...a) => { b.cover(...a); if (w < 1.15) { b.S = W / 1.15; ctx.translate(0, H - b.S); w = 1.15; } };
  ctx.save();
  if (id === 'birthday') {
    room('party', W, H, 1); const cx = w * .66, cw = .78, foot = 1.0, who = page?.who || 'bear', top = foot - cw * .60 * .70; b.put(who + '-self', w * .27, .70, { h: .56 }); b.put('cake', cx, foot, { w: cw });
    const marks = page?.marks || [{ c: '#e2463f', p: [[-120, -10], [-110, -160]] }, { c: '#2f7fd0', p: [[0, 10], [10, -170]] }, { c: '#2f9e62', p: [[130, -5], [120, -150]] }]; small(b, marks, p => [cx + p[0] * cw, top + p[1] * cw], .024);
    for (const m of marks) { const q = m.p.reduce((a, c) => c[1] < a[1] ? c : a); b.dot(cx + q[0] / 1000 * cw, top + q[1] / 1000 * cw - .028, .024, '#ffb13d'); b.dot(cx + q[0] / 1000 * cw, top + q[1] / 1000 * cw - .024, .012, '#fff6cf'); } void ageOf;
  } else if (id === 'doorway') {
    room('yard', W, H, .4); const img = b.images.hall, k = Math.max(1.16, H / b.S * 1.03), hw = k * (img ? img.width / img.height : 1.5), x0 = w / 2 - hw / 2, y0 = 1.03 - k, d = [x0 + .36 * hw, y0 + .16 * k, x0 + .64 * hw, y0 + .86 * k]; b.put('bite', d[2] + .012, d[1] + .56 * (d[3] - d[1]), { w: .36, u: 1, v: .589 }); b.put('hall', x0, y0, { w: hw, u: 0, v: 0 }); { const x = d[2] - .27, y = d[1] + .56 * (d[3] - d[1]), S = b.S; for (const [c, q] of [['#4b2c25', .014], ['#fff6df', .008]]) { ctx.strokeStyle = c; ctx.lineWidth = q * S; ctx.beginPath(); ctx.moveTo(x * S, (d[1] + .012) * S); ctx.lineTo(x * S, y * S); ctx.stroke(); } b.put('ladoo', x, y, { w: .13, v: .5 }); } b.put('leaf', d[0], d[3] + .01, { w: d[2] - d[0], u: 0, sx: .24, sy: 1 });
  } else if (id === 'glasses') {
    room('room', W, H, .5); const who = page?.who === 'dada' ? 'dada' : 'daddy', img = b.images[who + '-wow'], h = 1.12, fw = h * (img ? img.width / img.height : .75), x = w / 2, y = 1.10; b.put(page ? who + '-wow' : 'daddy-squint', x, y, { h }); if (page) small(b, page.marks, p => [x - fw / 2 + p[0] * fw, y - h + p[1] * h], .027); const hair = FACE[who].hair; b.put('glasses', x - fw / 2 + hair[0] * fw, y - h + hair[1] * h + .04, { w: .32, v: .5, angle: -.06 });
  } else if (id === 'rocket') {
    room('launch', W, H, 1); const x = w * .36, y = .80, marks = page?.marks || [{ c: '#e2463f', p: [[-70, 0], [-70, -230], [0, -360], [70, -230], [70, 0], [-70, 0]] }, { c: '#f0a52c', p: [[-70, -70], [-140, 0], [-70, 0]] }, { c: '#f0a52c', p: [[70, -70], [140, 0], [70, 0]] }], all = marks.flatMap(m => m.p), xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min(.55 / Math.max(80, y1 - y0), .6 / Math.max(80, x1 - x0));
    b.put('pad', x, .98, { w: .60 }); b.put('bear-in', x, y - (y1 - y0) * k + .06, { h: .20 }); for (const m of marks) b.ink(m.p, m.c, .028, { map: p => [x + (p[0] - (x0 + x1) / 2) * k, y + (p[1] - y1) * k] }); b.put('ba-calm', w * .80, .97, { h: .60, shade: .3 });
  } else {
    room('rain', W, H, .7); const who = ['ba', 'bear', 'dada'].includes(page?.who) ? page.who : 'ba', big = who === 'bear' ? .42 : .60; b.put(page ? who : 'ba-wet', w * .5, .96, { h: big, shade: .3 }); b.put('cloud', w * .5, .34, { w: .82 }); const marks = page?.marks?.slice(0, 3);
    if (marks?.length) { const xs = marks.flatMap(m => m.p.map(p => p[0])), ys = marks.flatMap(m => m.p.map(p => p[1])), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min(.95 / Math.max(60, x1 - x0), .26 / Math.max(40, y1 - y0)); for (const m of marks) b.ink(m.p, m.c, .026, { map: p => [w * .5 + (p[0] - (x0 + x1) / 2) * k, 1 - big - .09 + (p[1] - (y0 + y1) / 2) * k] }); }
    ctx.save(); ctx.strokeStyle = 'rgba(170,215,245,.9)'; ctx.lineWidth = b.S * .009; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 16; i++) { const x = w * .5 + ((i * 37) % 100 / 100 - .5) * .7, y = lerp(.36, .5, (i * 61) % 100 / 100); ctx.moveTo(x * b.S, y * b.S); ctx.lineTo((x - .005) * b.S, (y + .05) * b.S); } if (!page) ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}
