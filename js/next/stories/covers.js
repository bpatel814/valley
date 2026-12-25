// covers.js - four painted covers. Once she has told a story, its cover shows what she made.
import { ageOf } from './birthday.js';
import { FACE } from './glasses.js';
import { lerp } from './stage.js';

const F = 'next/stories/';
export const LABELS = Object.freeze({ birthday: 'Whose birthday?', doorway: 'Where is Daddy?', glasses: 'Where are the glasses?', rain: 'Rain at Ba’s' });
export const COVER_FILES = { party: F + 'party', cake: F + 'cake', 'bear-self': F + 'bear-self', 'cat-self': F + 'cat-self', 'daddy-self': F + 'daddy-self', 'bear-old': F + 'bear-old', hall: F + 'hall', yard: 'next/fire/yard', lean: F + 'pop-lean', leaf: F + 'leaf', room: F + 'lookroom', 'daddy-wow': F + 'daddy-wow', 'daddy-squint': F + 'daddy-squint', 'dada-wow': F + 'dada-wow', glasses: 'stories/everyday/glasses', rain: F + 'rain', cloud: F + 'cloud', 'ba-wet': F + 'ba-wet', ba: 'people/ba/clapping', dada: 'people/dada/laughing', bear: 'riverlight/bear-sit', hand: 'ui/hand' };
const small = (b, marks, map, width) => { for (const m of marks || []) b.ink(m.p, m.c, width, { map: p => map([p[0] / 1000, p[1] / 1000]) }); };

/** b.S is the cover's height: everything here is in cover heights, `w` across. */
export function paintCover(id, b, w, page, W, H) {
  const { ctx } = b;
  if (id === 'birthday') {
    b.cover('party', W, H, 1); const cx = w * .66, cw = .78, foot = 1.0, who = page?.who || 'bear', top = foot - cw * .60 * .70; b.put(who + '-self', w * .27, .70, { h: .56 }); b.put('cake', cx, foot, { w: cw });
    const marks = page?.marks || [{ c: '#e2463f', p: [[-120, -10], [-110, -160]] }, { c: '#2f7fd0', p: [[0, 10], [10, -170]] }, { c: '#2f9e62', p: [[130, -5], [120, -150]] }]; small(b, marks, p => [cx + p[0] * cw, top + p[1] * cw], .024);
    for (const m of marks) { const q = m.p.reduce((a, c) => c[1] < a[1] ? c : a); b.dot(cx + q[0] / 1000 * cw, top + q[1] / 1000 * cw - .028, .024, '#ffb13d'); b.dot(cx + q[0] / 1000 * cw, top + q[1] / 1000 * cw - .024, .012, '#fff6cf'); } void ageOf;
  } else if (id === 'doorway') {
    b.cover('yard', W, H, .4); const img = b.images.hall, k = 1.16, hw = k * (img ? img.width / img.height : 1.5), x0 = w / 2 - hw / 2, y0 = -.13, d = [x0 + .36 * hw, y0 + .16 * k, x0 + .64 * hw, y0 + .86 * k]; b.put('lean', d[2] + .01, d[1] + .52 * (d[3] - d[1]), { w: .42, u: .55, v: .5, angle: -.12, flip: true }); b.put('hall', x0, y0, { w: hw, u: 0, v: 0 }); b.put('leaf', d[0], d[3] + .01, { w: d[2] - d[0], u: 0, sx: .24, sy: 1 });
  } else if (id === 'glasses') {
    b.cover('room', W, H, .5); const who = page?.who === 'dada' ? 'dada' : 'daddy', img = b.images[who + '-wow'], h = 1.12, fw = h * (img ? img.width / img.height : .75), x = w / 2, y = 1.10; b.put(page ? who + '-wow' : 'daddy-squint', x, y, { h }); if (page) small(b, page.marks, p => [x - fw / 2 + p[0] * fw, y - h + p[1] * h], .027); const hair = FACE[who].hair; b.put('glasses', x - fw / 2 + hair[0] * fw, y - h + hair[1] * h + .04, { w: .32, v: .5, angle: -.06 });
  } else {
    b.cover('rain', W, H, .7); const who = ['ba', 'bear', 'dada'].includes(page?.who) ? page.who : 'ba', big = who === 'bear' ? .42 : .60; b.put(page ? who : 'ba-wet', w * .5, .96, { h: big, shade: .3 }); b.put('cloud', w * .5, .34, { w: .82 }); const marks = page?.marks?.slice(0, 3);
    if (marks?.length) { const xs = marks.flatMap(m => m.p.map(p => p[0])), ys = marks.flatMap(m => m.p.map(p => p[1])), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min(.95 / Math.max(60, x1 - x0), .26 / Math.max(40, y1 - y0)); for (const m of marks) b.ink(m.p, m.c, .026, { map: p => [w * .5 + (p[0] - (x0 + x1) / 2) * k, 1 - big - .09 + (p[1] - (y0 + y1) / 2) * k] }); }
    ctx.save(); ctx.strokeStyle = 'rgba(170,215,245,.9)'; ctx.lineWidth = b.S * .009; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 16; i++) { const x = w * .5 + ((i * 37) % 100 / 100 - .5) * .7, y = lerp(.36, .5, (i * 61) % 100 / 100); ctx.moveTo(x * b.S, y * b.S); ctx.lineTo((x - .005) * b.S, (y + .05) * b.S); } if (!page) ctx.stroke(); ctx.restore();
  }
}
