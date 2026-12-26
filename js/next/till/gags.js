// What her toy does with whoever bought it. How it goes, she has chosen: feet run after them,
// wheels take them for a ride, wings take them up, a spring lands on their head. The first is
// Rayna's own favorite: past, past again backwards, past once more spinning, and then the heads.
import { artOf } from './toys.js';
import { el, pic, calm } from './bits.js';

export async function gag(m, toy, who) {
  const stage = el('tm-stage'), H = m.H, W = m.W, tall = m.L.tall, A = Math.min(H * (tall ? .4 : .56), W * .6), P = Math.min(H * (tall ? .3 : .42), W * .46), floor = H * .955; m.world.append(stage);
  const alive = () => m.alive && stage.isConnected;
  /** A thing on two layers: the outer one goes places, the inner one bounces while it does. */
  const thing = (body, h, w) => { const o = el('tm-actor'), i = el('tm-bob'); i.append(body); o.append(i); Object.assign(o.style, { width: w + 'px', height: h + 'px' }); o.w = w; o.h = h; o.bob = i; stage.append(o); return o; };
  /** Feet at x, y. `q`: how squashed, 1 is not at all. `mid`: turn round their middle, not round their feet. */
  const at = (o, x, y, { flip = 1, turn = 0, k = 1, q = 1, mid = false } = {}) => `translate(${x - o.w / 2}px,${y - o.h}px) ${mid ? `translateY(${-o.h / 2}px) rotate(${turn}deg) translateY(${o.h / 2}px)` : `rotate(${turn}deg)`} scale(${flip * k / Math.sqrt(q)},${k * q})`;
  const face = async (o, pose) => { const i = o.bob.firstChild; i.src = artOf(who, pose); await m.loaded(i); };
  const body = pic(artOf(who, 'run'), 'tm-actor-pic'); await m.loaded(body); if (!alive()) return; const man = thing(body, A, A), toyEl = thing(m.toyEl(toy, P), P, P); toyEl.addEventListener('pointerdown', () => { m.play('squeak'); m.hop(toyEl.bob.firstChild, 'hop'); }); man.addEventListener('pointerdown', () => { m.laugh(); m.hop(body, 'hop'); });
  const go = (o, frames, ms, more = {}) => m.move(o, frames.map(f => ({ transform: at(o, f[0], f[1], f[2] || {}), ...(f[3] === undefined ? {} : { offset: f[3] }) })), ms, { fill: 'forwards', easing: 'linear', ...more });
  const hide = o => { o.getAnimations?.().forEach(a => a.cancel()); o.style.transform = 'translate(-200vw,0)'; }; hide(man); hide(toyEl);
  if (calm()) { man.style.transform = at(man, W * .62, floor); toyEl.style.transform = at(toyEl, W * .3, floor); await face(man, 'ride'); m.laugh(); await new Promise(ok => { const t = setTimeout(ok, 1700); m.timers.add(t); }); stage.remove(); return; }
  const off = A * .75, L = -off, R = W + off, thud = n => m.play(n);
  /** One on top of the other. `f(t)` says where the lowest point is, from 0 to 1, how far they lean and how big they are. */
  const ride = (up, f, ms, easing = 'linear') => {
    const steps = Array.from({ length: 49 }, (_, i) => f(i / 48)), over = q => { const a = (q.turn || 0) * Math.PI / 180, r = up * (q.k || 1); return [q.x + Math.sin(a) * r, q.y - Math.cos(a) * r, q]; };
    return Promise.all([go(toyEl, steps.map(q => [q.x, q.y, q]), ms, { easing }), go(man, steps.map(over), ms, { easing })]);
  };
  const between = (x, y, t) => x + (y - x) * Math.max(0, Math.min(1, t)), part = (t, x, y) => Math.max(0, Math.min(1, (t - x) / (y - x)));
  if (toy.on === 'wheels') {
    // Over the rug comes the toy with them on top. Back again leaning over, then once round in the air, and crash.
    await face(man, 'ride'); if (!alive()) return; man.bob.classList.add('is-rattling'); const up = P * .62;
    thud('shop_roll'); m.laugh(); await ride(up, t => ({ x: between(L, R, t), y: floor }), 1100, 'ease-in'); if (!alive()) return;
    thud('milk_skid'); await ride(up, t => ({ x: between(R + A * .3, L - A * .3, t), y: floor, flip: -1, turn: 10 + 14 * Math.sin(t * Math.PI) }), 1250); if (!alive()) return;
    thud('slide_up'); m.laugh(); const k = .62, r = Math.min(H * .3, W * .36), cx = W * .5; await ride(up, t => { const a = part(t, .28, .74) * Math.PI * 2; return { x: t < .28 ? between(L, cx, t / .28) : t > .74 ? between(cx, R, (t - .74) / .26) : cx + Math.sin(a) * r, y: floor - r + Math.cos(a) * r, turn: -a * 180 / Math.PI, k }; }, 2300); if (!alive()) return;
    thud('pan_clang'); m.hop(m.machine, 'shake'); await m.wait(420);
  } else if (toy.on === 'wings') {
    // It carries them off, round and round and out through the top. Then they come down again without it.
    await face(man, 'ride'); if (!alive()) return; toyEl.bob.classList.add('is-flapping'); const up = P * .46, all = up + A, k = .72, about = (x, y, turn, o = {}) => { const a = turn * Math.PI / 180, half = all * k / 2; return { x: x - Math.sin(a) * half, y: y + Math.cos(a) * half, turn, k, ...o }; };
    thud('wool_flap'); m.laugh(); await ride(up, t => about(between(R, L, t), H * (.5 - .07 * Math.sin(t * 9)), 9 * Math.sin(t * 9), { flip: -1 }), 1800); if (!alive()) return;
    thud('fall_whistle'); await ride(up, t => about(between(L, W * .56, t / .4) + W * .2 * part(t, .75, 1), H * .5 - (H * .5 + all) * part(t, .76, 1) ** 2, -720 * part(t, .22, .76) + 12 * part(t, .8, 1)), 2500); if (!alive()) return;
    hide(man); hide(toyEl); await face(man, 'flop'); await m.wait(260); if (!alive()) return; const x = W * .5; await go(man, [[x, -A * .1], [x, floor]], 420, { easing: 'ease-in' }); thud('sack_boing'); m.hop(m.machine); await go(man, [[x, floor], [x, floor, { q: .4 }, .3], [x, floor, { q: 1.15 }, .65], [x, floor]], 460); m.laugh(); await go(man, [[x, floor], [x, floor, { turn: -7 }], [x, floor, { turn: 7 }], [x, floor]], 700);
  } else if (toy.on === 'spring') {
    // Boing on the head, and every time they get a bit shorter. Then they spring up and bounce away themselves.
    await face(man, 'look'); if (!alive()) return; const x = W * .54, top = q => floor - A * q; man.style.transform = at(man, x, floor); let was = { x: L, y: floor }, q = 1; thud('coil_release');
    for (const [i, short] of [.8, .62, .44].entries()) { const y = top(q) + A * .08; await go(toyEl, [[was.x, was.y], [(was.x + x) / 2, Math.min(was.y, y) - H * .24, { turn: i ? 0 : -14 }, .55], [x, y]], i ? 620 : 760, { easing: 'ease-in' }); if (!alive()) return; if (!i) void face(man, 'shock'); thud('sack_boing'); await Promise.all([go(man, [[x, floor, { q }], [x, floor, { q: short * .8 }, .5], [x, floor, { q: short }]], 200), go(toyEl, [[x, y], [x, top(short) + A * .08, { q: .8 }]], 120)]); q = short; was = { x, y: top(short) + A * .08 }; if (!alive()) return; }
    m.laugh(); await m.wait(260); if (!alive()) return; await face(man, 'ride'); thud('sack_launch'); const hop = (x0, x1, hi) => [[x0, floor], [(x0 + x1) / 2, floor - hi, { turn: 8 }, .5], [x1, floor]];
    await Promise.all([go(man, [...hop(x, W * .78, H * .3).map((f, i) => [f[0], f[1], f[2], i * .25]), [W * .92, floor - H * .24, { turn: -8 }, .75], [R, floor, {}, 1]], 1500), go(toyEl, [[x, was.y, {}, 0], [x + 10, floor - H * .5, { turn: 180 }, .3], [W * .6, floor, { turn: 360 }, .55], [W * .85, floor - H * .26, { turn: 360 }, .8], [R + P, floor, { turn: 360 }, 1]], 1900)]);
  } else {
    // Feet: it runs after them. Then all of it backwards. Then spinning.
    man.bob.classList.add('is-running'); toyEl.bob.classList.add('is-running'); const gap = A * .5 + P * .42; const both = (a, b, ms, more) => Promise.all([go(man, a, ms, more), go(toyEl, b, ms, more)]);
    thud('patter'); m.laugh(); await both([[L + gap, floor], [R + gap, floor]], [[L - P * .3, floor], [R, floor]], 1350); if (!alive()) return; await m.wait(160);
    thud('rubber_pull'); await both([[R + gap, floor], [L, floor]], [[R, floor], [L - gap, floor]], 950); if (!alive()) return; await m.wait(160);
    thud('fall_whistle'); m.laugh(); const spin = (n, y) => [[L, y, { mid: true, turn: 0 }], [R, y, { mid: true, turn: n * 360 }]]; await both(spin(3, floor), spin(-4, floor - H * .3), 1700); if (!alive()) return; hide(man); hide(toyEl); man.bob.classList.remove('is-running'); toyEl.bob.classList.remove('is-running');
    // And the heads. Only the hair, then from the side, then from above, and last of all very big.
    const peek = (o, out, there, ms = 760) => go(o, [out, [...there, .28], [...there, .74], out].map(f => [...f]), ms, { easing: 'ease-out' }); await face(man, 'shock'); await m.wait(260); if (!alive()) return;
    thud('pop'); await peek(man, [W * .24, H + A], [W * .24, H + A * .66, {}]); if (!alive()) return;
    thud('pop'); await peek(toyEl, [W + P, H * .62, { turn: -70 }], [W + P * .18, H * .56, { turn: -70 }], 680); if (!alive()) return;
    thud('pop'); await peek(man, [W * .66, -A, { turn: 180 }], [W * .66, -A * .46, { turn: 180 }]); if (!alive()) return; await face(man, 'ride'); await m.wait(380); if (!alive()) return;
    const k = Math.min(H * 1.75, W * 1.9) / A, low = H + A * k * .42; thud('boing'); m.laugh(); await go(man, [[W * .5, H + A * k, { k }], [W * .5, low, { k }, .2], [W * .5, low, { k, turn: 4 }, .45], [W * .5, low, { k, turn: -4 }, .75], [W * .5, H + A * k, { k }]], 1500, { easing: 'ease-out' });
  }
  stage.remove();
}
