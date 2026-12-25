// word-where-more.js - two of the places her word can go (word-where.js asks which).
//
// Over the door of a little house: then that is who lives there. Knock, and see who comes
// out before the right one does, and how in the world it ever got in.
// On a cake, in icing: then that is what is inside it. The cake will not be eaten.
//
// Both take `w`, the WhereTo that is playing, and `a`, the house or the cake with her word on it.
const PAGE = { w: 640, h: 506 }, DOOR = { x: 210, y: 248, w: 116, h: 174 };   // the door in the painted house
const HW = 36, HH = HW * PAGE.h / PAGE.w;
export const HOUSE = Object.freeze({ w: HW, h: HH, sign: [19.4, 18.5, 8, -3.6], door: [-2.9, 9.6], chimney: [10.4, 21] });
export const CAKE = Object.freeze({ h: 25.4, sign: [19.2, 28, 9] });

const arch = (g, x, y, w, h) => { const r = w / 2; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + r); g.arc(x + r, y + r, r, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); };
/** The house, standing on 0,0. `open` 0..1 swings the door in; `eyes` look out of the dark. */
export function housePicture(g, u, img, { open = 0, eyes = 0 } = {}) {
  if (!img) return; const k = HW * u / PAGE.w, { x, y, w, h } = DOOR; g.save(); g.scale(k, k); g.translate(-PAGE.w / 2, -PAGE.h); g.drawImage(img, 0, 0, PAGE.w, PAGE.h);
  if (open > .01) {
    g.save(); arch(g, x + 2, y + 2, w - 4, h - 2); g.clip(); g.fillStyle = '#33243f'; g.fillRect(x, y, w, h);
    if (eyes > .02) for (const d of [-22, 16]) { g.fillStyle = '#fffbe8'; g.beginPath(); g.ellipse(x + w / 2 + d, y + 78, 15, 18 * eyes, 0, 0, 7); g.fill(); if (eyes > .5) { g.fillStyle = '#2c2130'; g.beginPath(); g.arc(x + w / 2 + d, y + 80, 7, 0, 7); g.fill(); } }
    // The door itself, on its hinges at the right.
    g.translate(x + w, 0); g.scale(Math.max(.1, 1 - open * .86), 1); arch(g, -w, y, w, h); g.clip(); g.drawImage(img, x * img.width / PAGE.w, y * img.height / PAGE.h, w * img.width / PAGE.w, h * img.height / PAGE.h, -w, y, w, h); g.restore();
  }
  g.restore();
}

/** Who lives here? */
export async function door(w, a) {
  const s = w.s, mid = w.mid, low = w.low, tall = w.tall, voice = w.voice, k = a.h / a.h0, at = { x: mid + HOUSE.door[0] * k / s.wide, y: low + HOUSE.door[1] * k }, ring = () => ({ x: at.x, y: at.y, r: 10 });
  const swing = (open, ms = 170) => s.to(a, { open }, ms, open ? 'back' : 'in'), slam = async () => { await swing(0, 110); s.play('shop_thunk'); s.shake = .35; void s.to(a, { sy: 1 }, 240, 'back', { sy: .95 }); };
  const inside = (high = 4) => { s.play(voice); return s.hop(a, {}, { high, ms: 280 }); };
  const knock = async () => { for (let i = 0; i < 3; i++) { s.play('knock'); void s.to(a, { sx: 1 }, 120, 'out', { sx: 1.025 }); await s.wait(170); } await s.wait(160); };
  await s.wait(250); await inside(3);
  // The first knock: only two eyes.
  await w.forTouch(4800, ring); await knock(); s.play('door'); a.eyes = 1; await swing(1, 520); await s.wait(520); await s.to(a, { eyes: 0 }, 90); await s.to(a, { eyes: 1 }, 110); await s.wait(380); void inside(5); await s.wait(160); await slam(); a.eyes = 0;
  // Then two who do not live here at all.
  const out = [];
  for (const [i, [leap, sit, h, sound]] of w.friends().entries()) {
    await w.forTouch(3600, ring); await knock(); const side = i ? 1 : -1, f = s.add({ img: leap, x: at.x, y: low + 5, h: h * .5, z: 5, mirror: side < 0 }); out.push(f); void swing(1); s.play('spring'); void s.to(f, { h: h * 1.05 }, 420, 'out'); await s.hop(f, { x: mid + side * (tall ? .36 : .3) + (i && !tall ? .06 : 0), y: low - 3 }, { ms: 620, high: 15 }); f.img = sit; f.shadow = 7; f.mirror = false; s.play(sound); await s.to(f, { sy: 1, sx: 1 }, 200, 'back', { sy: .8, sx: 1.12 }); await slam(); void inside(3 + i * 2); await s.wait(420);
  }
  // And now it is really coming. The house can hardly hold it.
  await w.forTouch(3600, ring); await knock(); await s.wait(420);
  for (let i = 0; i < 5; i++) { s.play(i % 2 ? voice : 'stretch'); s.shake = .15 + i * .12; await s.to(a, { sx: 1.05 + i * .035, sy: .97 - i * .012 }, 150, 'back'); await s.to(a, { sx: .97, sy: 1.03 + i * .02 }, 130, 'both'); }
  const big = w.o.person ? 41 : 39, pal = s.add({ img: w.o.picture, x: at.x, y: low + 5, h: big * .3, sx: .5, z: 6, shadow: 0 }), stand = mid + (tall ? .24 : .19); a.open = 1; s.play('pop'); s.play('hose_swell'); s.shake = .8; s.burst(at.x, at.y, { n: 16, colors: ['#ffffff', '#ffd45c', '#ffe3ee'], size: 2.6, up: 30, out: 34, fall: 40, life: 760 }); void s.to(a, { sx: 1, sy: 1 }, 420, 'back');
  await Promise.all([s.hop(pal, { x: stand, y: low - 7 }, { ms: 620, high: 16 }), s.to(pal, { h: big, sx: 1 }, 620, 'back')]); s.play('shop_thunk'); pal.shadow = 13; await s.to(pal, { sx: 1, sy: 1 }, 300, 'back', { sx: 1.2, sy: .8 }); s.play(voice); s.stars(stand, low + big, 9); for (const [i, f] of out.entries()) void s.hop(f, {}, { high: 8 + i * 3, ms: 420 }); await s.hop(pal, {}, { high: 7, ms: 420 }); s.play('giggles');
  // Home again. It does not fit, and then it does.
  await w.forTouch(3200, () => ({ x: pal.x, y: pal.y + pal.h * .5, r: 12 })); pal.shadow = 0;
  for (let i = 0; i < 2; i++) { await s.to(pal, { x: at.x + (stand - at.x) * .25, y: low - 1 }, 260, 'in'); s.play('shop_thunk'); s.shake = .5; void s.to(a, { sx: 1, sy: 1 }, 260, 'back', { sx: 1.07, sy: .95 }); await s.to(pal, { x: stand, y: low - 7, sx: 1, sy: 1 }, 300, 'back', { sx: .8, sy: 1.15 }); await s.wait(160); }
  s.play('whoosh'); void s.to(pal, { h: big * .3, sx: .4 }, 300, 'in'); await s.to(pal, { x: at.x, y: low + 5 }, 320, 'in'); pal.alpha = 0; await swing(0, 110); s.play('shop_pop'); await s.to(a, { sx: 1.16, sy: .92 }, 160, 'out'); await s.wait(300); s.play('stretch'); await s.to(a, { sx: .92, sy: 1.1 }, 260, 'both');
  // There is another way out of a house.
  const top = { x: mid + HOUSE.chimney[0] * k / s.wide, y: low + HOUSE.chimney[1] * k - (w.o.person ? 7 : 0) }, small = w.o.person ? 31 : 23, puff = () => s.burst(top.x, low + HOUSE.chimney[1] * k + 8, { n: 12, colors: ['#ffffff', '#e6dcef', '#cfc4dc'], size: 3.2, up: 26, out: 14, fall: -8, life: 900 });
  Object.assign(pal, { x: top.x, z: 2.6, h: small, sx: 1, sy: 1, rot: 0, shadow: 0, alpha: 1, ...(w.o.person ? { rim: low + 25 * k } : {}) }); const peep = async () => { puff(); s.play('pop'); void s.to(a, { sx: 1, sy: 1 }, 380, 'back'); await s.to(pal, { y: top.y }, 340, 'back', { y: top.y - small }); s.play(voice); }; await peep(); s.play('success'); s.stars(top.x, top.y + small, 9); for (const f of out) void s.hop(f, {}, { high: 8, ms: 400 }); await s.hop(pal, {}, { high: 4, ms: 360 }); s.play('giggles');
  w.touch = kind => { if (kind !== 'down' || w.busy) return; w.busy = true; void s.script(async () => { await s.to(pal, { y: top.y - small }, 160, 'in'); await knock(); await peep(); for (const f of out) void s.hop(f, {}, { high: 6, ms: 340 }); await s.wait(300); w.busy = false; }); };
}

/** What is in it? Somebody would like to find out with a spoon. */
export async function cake(w, a) {
  const s = w.s, im = w.img, mid = w.mid, low = w.low, tall = w.tall, voice = w.voice, dada = w.o.word === 'DADDY', P = 43, who = dada ? { sneak: im.dadasneak, huh: im.dada, want: im.dadawant, fly: im.dadacheer, end: im.dadalaugh } : { sneak: im.sneak, huh: im.huh, want: im.want, fly: im.dive, end: im.dizzy };
  const step = tall ? .2 : .17, shout = (high = 6) => { s.play(voice); void s.to(a, { sx: 1, sy: 1 }, 320, 'back', { sx: 1.07, sy: .9 }); return s.hop(a, {}, { high, ms: 300 }); }, cream = (x, y, n = 14) => s.burst(x, y, { n, colors: ['#ffffff', '#ff9fc0', '#ffb347', '#fff2d8'], size: 2.5, up: 34, out: 30, fall: 70, life: 820 });
  const d = s.add({ img: who.sneak, x: 1.25, y: low - 4, h: P, z: 5, shadow: 9 }), ring = () => ({ x: d.x, y: d.y + d.h * .5, r: 11 }); await s.wait(250); await shout(4);
  // On his toes. Nobody saw him.
  s.play('patter'); d.faces = 'left'; await s.walk(d, mid + (tall ? .33 : .27), { ms: 1700, bob: 1.6 }); s.play('shh'); await w.forTouch(4600, ring); void shout(9); s.pose(d, who.huh); s.play('boing'); await s.hop(d, {}, { high: 12, ms: 420 }); await s.wait(260); s.play('whoosh'); await s.walk(d, 1.3, { ms: 620, bob: 4 });
  // From the other side, with his tongue out. And the cake runs away from him.
  d.img = who.want; d.x = -.25; d.faces = 'left'; s.play('patter'); await s.walk(d, mid - (tall ? .33 : .28), { ms: 900 }); s.play('shop_lick'); let side = 1;
  for (let i = 0; i < 4; i++) {
    await w.forTouch(i ? 1500 : 3600, () => ({ x: a.x, y: a.y + a.h * .5, r: 13 })); const over = i > 0, to = mid + side * step; s.play('spring'); void s.wait(160).then(() => s.play(voice), () => {}); a.rot = 0; void s.to(a, { rot: side * .1 }, 300).then(() => s.to(a, { rot: 0 }, 300), () => {});
    await Promise.all([s.hop(a, { x: to }, { ms: 640, high: over ? P * .92 : 12 }), s.wait(over ? 240 : 120).then(() => s.walk(d, to - side * (tall ? .3 : .24), { ms: 520, bob: 4 }))]); s.play('shop_thunk'); void s.to(a, { sy: 1, sx: 1 }, 260, 'back', { sy: .84, sx: 1.1 }); cream(a.x, a.y + 3, 5); s.play('giggle'); side = -side;
  }
  // Now he has had enough: one enormous jump.
  await s.to(a, { x: mid }, 420, 'both'); const from = d.x < mid ? -1 : 1; await s.walk(d, mid + from * (tall ? .36 : .3), { ms: 420 }); d.mirror = false; await s.to(d, { sy: .8, sx: 1.1 }, 260); await w.forTouch(1800, ring); d.sx = d.sy = 1; d.img = who.fly; s.play('fall_whistle'); await s.hop(d, { x: mid, y: low + a.h * .95 }, { ms: 720, high: 34 });
  // And what is in the cake comes out of it.
  const h = w.o.person ? 38 : 29, pal = s.add({ img: w.o.picture, x: mid, y: low, h, z: 2.6, sy: .3 }); let up = 0; w.lift = 0; const was = s.tick; s.tick = dt => { was?.(dt); pal.x = a.x; pal.y = a.y + a.h * (.08 + .6 * w.lift); }; const pop = async () => { up++; s.play(up % 2 ? 'pop' : 'boing'); void s.to(pal, { sy: 1 }, 240, 'back', { sy: .4 }); cream(a.x, a.y + a.h * .9, up > 1 ? 9 : 22); await s.to(w, { lift: 1 }, 300, 'back'); };
  s.shake = .9; s.play('hose_swell'); const thrown = mid + from * (tall ? .33 : .28); d.z = 5; d.img = who.end; d.shadow = 0; void s.to(d, { rot: from * Math.PI * 2 }, 760, 'out'); await Promise.all([pop(), s.hop(d, { x: thrown, y: low - 4 }, { ms: 760, high: 30 })]); d.rot = 0; d.shadow = 9; s.play('shop_thunk');
  const hat = s.add({ img: im.splat, h: 11, x: d.x, y: 130, z: 5.2 }), [friend] = w.friends(), pet = w.o.word === 'BEAR' ? friend[1] : im.bearcake; await s.to(hat, { y: d.y + d.h * .8 }, 420, 'in'); s.play('shop_plop'); void s.to(d, { sy: 1, sx: 1 }, 300, 'back', { sy: .82, sx: 1.12 }); cream(d.x, d.y + d.h * .9, 12); s.play(voice); await s.wait(320);
  const b = s.add({ img: pet, x: mid - from * (tall ? .34 : .27), y: low - 3, h: 27, z: 4.6, sy: .05 }); s.play('chomp'); await s.to(b, { sy: 1 }, 260, 'back'); s.play('giggles'); void s.hop(b, {}, { high: 7 }); await s.to(w, { lift: 1 }, 260, 'back', { lift: .72 }); s.stars(mid, low + a.h + h * .7, 9); await s.wait(400); s.play('success');
  w.touch = kind => { if (kind !== 'down' || w.busy) return; w.busy = true; void s.script(async () => { await s.to(w, { lift: 0 }, 150, 'in'); await s.wait(260); void shout(5); await pop(); void s.hop(b, {}, { high: 6 }); await s.wait(260); w.busy = false; }); };
}
