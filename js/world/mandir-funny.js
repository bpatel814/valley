// The funnier surprises after a puja (Balk, Dec 10 night: "And make more fun and
// funny surprises. Ishan's favorite."), run by js/world/mandir-surprises.js. The plan
// was reviewed by Gemini Neon High before building
// (runs/home_dec10/n10_surprises/neon/REVIEW1.md):
//   ishan_peek    Baby Ishan plays peekaboo from behind Ba, the prasad bowl and Dada;
//                 a tap on him, or on whoever he hides behind, and out he pops.
//   mushak_achoo  Mushak sniffs a marigold: each tap is a bigger "ah...", then
//                 "Achoo!" tumbles him head over heels in a burst of petals; twice.
//   vaanar        A little monkey, Hanuman's small friend: he rings the bell, sits on
//                 Dada's shoulder, sits by the prasad with his cheeks full of laddoo,
//                 and last folds his hands to Hanuman. Each tap and he jumps on.
//   mor           A peacock comes to Kanha's flute: three taps and its tail bursts
//                 open; it dances; one feather floats down into Dada's hair.
// Each goes on by itself when she does nothing, so no one is ever stuck; each holds
// its funny moment for a second or two, says a few words at most, and is over in
// about twenty to thirty seconds. Nobody's feet go on anyone's head, nothing goes
// into the prasad, and the lit diya and agarbatti are left alone (Neon's respect
// check). Ba and Dada laugh in their barefoot poses with their own musical cue: no
// synthesized laughter.

import sfx from '../audio/sfx.js';
import { MANDIR_SCENE, SURPRISE_ART } from './mandir-scene.js';
import { tapAnswers } from './mandir-puja.js';

export const FUNNY = Object.freeze(['ishan_peek', 'mushak_achoo', 'vaanar', 'mor']);

// Where things happen, as percent of the mandir painting (1536 x 1024).
const at = (x, y) => [+((x / 1536) * 100).toFixed(2), +((y / 1024) * 100).toFixed(2)];
export const FUNNY_SPOTS = Object.freeze({
  // The monkey folds his hands on the floor before Hanuman, beside the rangoli
  // (Kanha may be resting on the rangoli itself).
  namaste: at(948, 808),
  // The peacock stands on the floor to the right of the rangoli, in front of the cabinet.
  peacock: at(1030, 856),
});

/** Where a head or a shoulder is in Ba's and Dada's mandir poses, as a fraction of
 * the drawn picture (measured from the paintings' outlines). */
export const BODY = Object.freeze({
  dada: Object.freeze({ head: [0.535, 0.03], shoulder: [0.26, 0.37] }),
  ba: Object.freeze({ head: [0.46, 0.03], shoulder: [0.78, 0.3] }),
});

/** Peekaboo, beat by beat: how long she has before he waves bigger, and before he
 * pops out by himself. Taps on him, or on whoever he hides behind, all count. */
export const PEEK = Object.freeze({ spots: Object.freeze(['ba', 'prasad', 'dada']), nudge: 5500, alone: 9000, hold: 1600, lastHold: 2200, tapped: 700 });
/** The sneeze: "ah"s before each "Achoo!", and how long each waits for her tap. */
export const ACHOO = Object.freeze({ rounds: Object.freeze([3, 2]), alone: 3200, hold: 1800 });
/** The monkey: how long he sits before chattering, and before he jumps on by himself. */
export const VAANAR = Object.freeze({ spots: Object.freeze(['bell', 'dada', 'prasad', 'namaste']), nudge: 4000, alone: 7000, least: 1400 });
/** The peacock: taps to open the tail; how long before Kanha's flute moves it on alone. */
export const MOR = Object.freeze({ taps: 3, alone: 4000, turns: 3 });

/**
 * kit: ctx (openSurprises' context), stage, wait(ms), soon(fn, ms), live(my),
 * keep(el) (removed when the surprise ends), fromScene([x%, y%]), centreOf(el), ms(n),
 * roomWidth().
 */
export function openFunny(kit) {
  const { ctx, stage, wait, soon, live, keep, fromScene, centreOf, ms, roomWidth } = kit;
  const posed = new Set();
  const listeners = [];
  // Room things a surprise uses as its own (a tap on them is the surprise's, not the
  // room's usual answer, so nothing talks over the joke).
  const claimed = new Set();

  // ---------------------------------------------------------- small helpers
  function sprite(src, cls = '') {
    const img = document.createElement('img');
    Object.assign(img, { src, alt: '', draggable: false, className: cls });
    return img;
  }
  function hit(src, cls, label) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mandir-target mandir-funny ' + cls;
    b.setAttribute('aria-label', label);
    b.append(sprite(src));
    return b;
  }
  function put(el) {
    stage.append(el);
    keep(el);
    return el;
  }
  /** Its bottom centre at p (stage px), w x h. */
  function standAt(el, p, w, h) {
    Object.assign(el.style, { left: p.x - w / 2 + 'px', top: p.y - h + 'px', width: w + 'px', height: h + 'px' });
  }
  /** Move from a to b (bottom centres) along an arc `lift` px high, turning `spin` degrees. */
  async function travel(el, a, b, w, h, time, lift = 0, spin = 0) {
    standAt(el, b, w, h);
    const dx = a.x - b.x,
      dy = a.y - b.y,
      frames = [];
    for (let i = 0; i <= 12; i++) {
      const k = i / 12;
      frames.push({ translate: `${dx * (1 - k)}px ${dy * (1 - k) - lift * 4 * k * (1 - k)}px`, rotate: spin * k + 'deg' });
    }
    el.animate?.(frames, { duration: ms(time), easing: 'linear' });
    await wait(time);
  }
  function bob(el, height = 0.12, time = 420) {
    el.animate?.([{ translate: '0 0' }, { translate: `0 ${-height * 100}%`, offset: 0.45 }, { translate: '0 0' }], { duration: ms(time), easing: 'ease-out' });
  }
  function shake(el, deg = 5, time = 420) {
    el.animate?.([{ rotate: '0deg' }, { rotate: deg + 'deg' }, { rotate: -deg + 'deg' }, { rotate: deg / 2 + 'deg' }, { rotate: '0deg' }], { duration: ms(time) });
  }
  function fadeOut(el, time = 320) {
    el.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: ms(time), fill: 'forwards' });
    return wait(time);
  }
  function face(el, dir) {
    (el.firstElementChild || el).style.transform = dir < 0 ? 'scaleX(-1)' : '';
  }
  const picture = (el) => el.firstElementChild || el;

  /** Where Ba's or Dada's picture is drawn (object-fit: contain, bottom centre). */
  function drawn(who) {
    const img = ctx.people[who];
    const s = stage.getBoundingClientRect(),
      r = img.getBoundingClientRect();
    const nw = img.naturalWidth || r.width || 1,
      nh = img.naturalHeight || r.height || 1;
    const k = Math.min(r.width / nw, r.height / nh) || 1;
    const w = nw * k,
      h = nh * k;
    return { left: r.left - s.left + (r.width - w) / 2, top: r.bottom - s.top - h, width: w, height: h, bottom: r.bottom - s.top };
  }
  function body(who, part) {
    const d = drawn(who),
      [fx, fy] = BODY[who][part];
    return { x: d.left + d.width * fx, y: d.top + d.height * fy, d };
  }
  /** The outside of the leg nearer the middle of the room, as a fraction of the
   * picture's width, read from the painting's own outline near the floor (rows), or
   * higher up where a dupatta or a hand may hang out further. */
  function legEdge(img, sign, rows = [0.84, 0.88, 0.92]) {
    const fallback = sign > 0 ? 0.74 : 0.36;
    try {
      const W = img.naturalWidth,
        H = img.naturalHeight;
      if (!W || !H) return fallback;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      let best = sign > 0 ? 0 : W;
      for (const fy of rows) {
        const row = g.getImageData(0, Math.floor(fy * H), W, 1).data;
        for (let x = 0; x < W; x++) {
          if (row[x * 4 + 3] < 100) continue;
          if (sign > 0) best = Math.max(best, x);
          else best = Math.min(best, x);
        }
      }
      const f = best / W;
      return f > 0.05 && f < 0.95 ? f : fallback;
    } catch {
      return fallback;
    }
  }
  /** Ba or Dada in a pose, once its picture has loaded (so where they are is right). */
  async function pose(who, name) {
    posed.add(who);
    ctx.poses(who, name);
    const img = ctx.people[who];
    await Promise.race([img.decode?.().catch(() => {}), new Promise((r) => setTimeout(r, 400))]);
  }
  function laugh(who) {
    // Their own short musical cue and a happy bounce: never a synthesized laugh.
    sfx.play(sfx.familyCue(who));
    bob(ctx.people[who], 0.035, 460);
  }
  /** 'tap' when she touches one of els, else 'time'; nudge() once on the way. */
  function tapOr(els, time, nudge, nudgeAt = time / 2) {
    return new Promise((resolve) => {
      let over = false;
      const t1 = nudge ? soon(nudge, nudgeAt) : null;
      const t2 = soon(() => end('time'), time);
      function end(why) {
        if (over) return;
        over = true;
        for (const el of els) el?.removeEventListener('pointerdown', onTap);
        if (t1) ctx.cancel(t1);
        ctx.cancel(t2);
        resolve(why);
      }
      function onTap() {
        end('tap');
      }
      for (const el of els) el?.addEventListener('pointerdown', onTap);
    });
  }
  /** Taps on els, kept for a step that is still playing (at most two waiting), so a
   * quick finger is never lost: next(time) gives 'tap' for a waiting or new tap, or
   * 'time' when none comes. */
  function tapQueue(els) {
    let queued = 0,
      waiter = null;
    const onTap = () => {
      if (waiter) {
        const w = waiter;
        waiter = null;
        w('tap');
      } else queued = Math.min(2, queued + 1);
    };
    for (const el of els) el?.addEventListener('pointerdown', onTap);
    return {
      next(time) {
        if (queued) {
          queued--;
          return Promise.resolve('tap');
        }
        return new Promise((resolve) => {
          waiter = resolve;
          soon(() => {
            if (waiter !== resolve) return;
            waiter = null;
            resolve('time');
          }, time);
        });
      },
      /** Forget taps made while something else played (a tumble is not an "ah"). */
      clear() {
        queued = 0;
      },
      stop() {
        waiter = null;
        for (const el of els) el?.removeEventListener('pointerdown', onTap);
      },
    };
  }
  /** A touch anywhere in the room while a surprise runs (the room still answers too). */
  function onRoomTouch(fn) {
    const handler = (e) => fn(e);
    stage.addEventListener('pointerdown', handler);
    listeners.push(handler);
  }
  function petals(x, y, n = 8, reach = 1) {
    // Marigold petals thrown up from (x, y), drifting down.
    for (let i = 0; i < n; i++) {
      const p = put(sprite('assets/art/final/family-home/mandir-flower.webp', 'mandir-burst'));
      const size = Math.max(22, stage.clientHeight * (0.04 + Math.random() * 0.015));
      Object.assign(p.style, { width: size + 'px', height: size + 'px', left: x - size / 2 + 'px', top: y - size / 2 + 'px' });
      const a = -Math.PI * (0.15 + (0.7 * i) / Math.max(1, n - 1));
      const d = size * (2.2 + Math.random() * 1.6) * reach;
      const fall = size * (2 + Math.random() * 1.5);
      p.animate?.(
        [
          { translate: '0 0', rotate: '0deg', opacity: 1 },
          { translate: `${Math.cos(a) * d}px ${Math.sin(a) * d}px`, rotate: '120deg', opacity: 1, offset: 0.4 },
          { translate: `${Math.cos(a) * d * 1.3}px ${Math.sin(a) * d + fall}px`, rotate: '260deg', opacity: 0 },
        ],
        { duration: ms(1500 + Math.random() * 500), easing: 'ease-out', fill: 'forwards' },
      );
      soon(() => p.remove(), 2100);
    }
  }
  const mark = (beat) => (stage.dataset.funny = beat);
  const prasadBowl = () => stage.querySelector('.mandir-prasad');

  // ---------------------------------------------------------- Ishan's peekaboo
  async function ishanPeek(my) {
    const art = SURPRISE_ART.ishan_peek;
    for (const src of [art.peek, art.pop, art.wave]) new Image().src = src;
    const h = Math.max(110, drawn('ba').height * 0.37),
      w = (h * 392) / 524;
    let first = true;
    for (const [i, spot] of PEEK.spots.entries()) {
      if (!live(my)) return;
      const last = i === PEEK.spots.length - 1;
      await peekFrom(spot, { first, last, w, h, art, my });
      first = false;
    }
  }
  /** He hides behind Ba's or Dada's legs, or down behind the prasad bowl, and peeks
   * out: a window cut at the edge of whoever hides him shows only what peeks past it. */
  async function peekFrom(spot, { first, last, w, h, art, my }) {
    const clip = put(document.createElement('div'));
    clip.className = 'mandir-peek-clip';
    const baby = hit(art.peek, 'mandir-peek', 'Ishan peeking');
    clip.append(baby);
    let cover, hidden, peek, lean, popAt, side;
    if (spot === 'prasad') {
      // Down behind the bowl: the window's lower edge runs across the bowl's middle.
      const bowl = prasadBowl();
      cover = bowl;
      claimed.add('prasad');
      const c = centreOf(bowl);
      const line = c.y - c.h * 0.05;
      Object.assign(clip.style, { left: c.x - w / 2 + 'px', top: line - h + 'px', width: w + 'px', height: h + 'px', zIndex: 7 });
      Object.assign(baby.style, { left: '0px', top: '0px', width: w + 'px', height: h + 'px' });
      hidden = { translate: `0 ${h}px` };
      peek = { translate: `0 ${h * 0.3}px` };
      lean = { translate: `0 ${h * 0.12}px` };
      // He pops straight up behind the bowl (clear of the agarbatti beside it).
      popAt = { x: c.x, y: line, behind: true };
      side = 'ba';
    } else {
      // Behind Ba's or Dada's legs: the window's edge runs down the outside of the leg
      // nearer the middle of the room (read from the painting itself), so he leans
      // out past her leg, under her dupatta, or past his trouser leg.
      const d = drawn(spot);
      cover = ctx.people[spot].parentElement;
      const sign = spot === 'ba' ? 1 : -1;
      const edge = d.left + d.width * legEdge(ctx.people[spot], sign);
      // Where his face will be, Ba's dupatta (or Dada's hand) may hang further out:
      // he leans out past that too, so his face always shows.
      const upper = d.left + d.width * legEdge(ctx.people[spot], sign, [0.68, 0.72, 0.76]);
      const over = Math.max(0, sign * (upper - edge));
      Object.assign(clip.style, { left: (sign > 0 ? edge : edge - w) + 'px', top: d.bottom - h + 'px', width: w + 'px', height: h + 'px', zIndex: 4 });
      Object.assign(baby.style, { left: '0px', top: '0px', width: w + 'px', height: h + 'px' });
      hidden = { translate: `${-sign * w}px 0` };
      peek = { translate: `${-sign * Math.max(0, w * 0.4 - over)}px 0` };
      lean = { translate: `${-sign * Math.max(0, w * 0.2 - over)}px 0` };
      popAt = { x: edge + sign * w * 0.58, y: d.bottom };
      side = spot;
      if (sign > 0) face(baby, -1); // his picture looks to the left: from Ba's side he looks out
    }
    mark('peek:' + spot);
    // He slides by a CSS transition between hidden and peeking.
    const slide = (to, time) => {
      baby.style.transition = `translate ${ms(time)}ms ease-out`;
      baby.style.translate = to.translate;
    };
    baby.style.transition = 'none';
    baby.style.translate = hidden.translate;
    void baby.offsetWidth;
    sfx.play('giggle');
    slide(peek, 420);
    if (first) void ctx.say('ishan_who');
    // Peek, duck, peek: the peekaboo rhythm while she looks.
    let ducking = true;
    let wide = false;
    const rhythm = () => {
      if (!live(my) || !clip.isConnected) return;
      slide(ducking ? hidden : wide ? lean : peek, 260);
      if (!ducking) sfx.play('giggle');
      ducking = !ducking;
      soon(rhythm, ducking ? 1600 : 650);
    };
    soon(rhythm, 1600);
    await tapOr([baby, cover], PEEK.alone, () => {
      // Bigger: he leans right out and giggles.
      if (!live(my) || !clip.isConnected) return;
      wide = true;
      slide(lean, 300);
      sfx.play('giggle');
    }, PEEK.nudge);
    // (The bowl stays his until the surprise ends: the tap that found him must not
    // also hand out prasad when its click lands a moment later.)
    if (!live(my)) return;
    clip.remove();
    // Peekaboo! Out he pops, clapping.
    const pop = put(hit(last ? art.wave : art.pop, 'mandir-ishan', 'Ishan'));
    standAt(pop, popAt, w, h);
    if (popAt.behind) pop.style.zIndex = '7';
    mark('pop:' + spot);
    pop.animate?.([{ translate: '0 35%', opacity: 0 }, { translate: '0 -14%', opacity: 1, offset: 0.55 }, { translate: '0 0', opacity: 1 }], { duration: ms(480), easing: 'ease-out' });
    sfx.play('pop');
    sfx.play('giggle');
    if (side === 'ba' || last) void pose('ba', 'clapping');
    if (side === 'dada' || last) void pose('dada', 'laughing');
    laugh(side);
    const said = ctx.say(last ? 'ishan_found' : 'ishan_peekaboo');
    // One tap on him out in the open: a giggle and a bounce, and he is off to hide
    // again a little sooner. More taps earn nothing (Balk, Dec 11: "not as spammy").
    const held = tapOr([pop], last ? PEEK.lastHold : PEEK.hold).then(async (how) => {
      if (how !== 'tap' || !live(my)) return;
      bob(picture(pop), 0.1, 380);
      sfx.play('giggle');
      await wait(PEEK.tapped);
    });
    await Promise.all([said, held]);
    if (!live(my)) return;
    await fadeOut(pop, 300);
    pop.remove();
    if (posed.has('ba')) ctx.poses('ba', null);
    if (posed.has('dada')) ctx.poses('dada', null);
  }

  // ---------------------------------------------------------- Mushak's big sneeze
  async function mushakAchoo(my) {
    const art = { ...SURPRISE_ART.mushak, ...SURPRISE_ART.mushak_achoo };
    for (const src of [art.ah, art.choo, art.run, art.sit]) new Image().src = src;
    const size = Math.max(84, roomWidth() * 0.12);
    // He sits on the rug between the marigold and Dada, facing the marigold (to our
    // left), so his sneeze goes into the flower and tumbles him back toward Dada's
    // feet: away from the diya, the agarbatti, the prasad and the murtis.
    const f = centreOf(ctx.props.flowers);
    const dadaBox = drawn('dada');
    const sniff = { x: f.x + f.w * 0.5 + size * 0.32, y: f.y + f.h * 0.45 };
    const bump = { x: Math.max(sniff.x + size * 1.1, dadaBox.left + dadaBox.width * 0.42), y: Math.min(stage.clientHeight - 4, dadaBox.bottom + size * 0.2) };
    const ledge = fromScene(MANDIR_SCENE.murtis.ganpati.centre);
    const home = { x: ledge.x - size * 0.9, y: ledge.y };
    const mouse = put(hit(art.run, 'mandir-achoo', 'Mushak'));
    claimed.add('flowers');
    const img = picture(mouse);
    let where = { x: dadaBox.left + dadaBox.width * 0.5, y: sniff.y };
    standAt(mouse, where, size, size);
    face(mouse, -1);
    mark('achoo:in');
    // Out from behind Dada's feet he scurries.
    mouse.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: ms(200) });
    sfx.play('nibble');
    await travel(mouse, where, sniff, size, size, 900, size * 0.15);
    where = sniff;
    if (!live(my)) return;
    // Crouched, nose to the flower (his sitting picture holds a modak: that is for home).
    img.src = art.run;
    face(mouse, -1);
    // Sniff, sniff.
    for (let i = 0; i < 2; i++) {
      sfx.play('mandir_sniff');
      bob(img, 0.04, 260);
      await wait(380);
    }
    if (!live(my)) return;
    void ctx.say('achoo');
    const taps = tapQueue([mouse, ctx.props.flowers]);
    for (const [round, ahs] of ACHOO.rounds.entries()) {
      if (!live(my)) return;
      if (round > 0) {
        // Taps made while he tumbled were not "ah"s: this round starts from her next.
        taps.clear();
        // Back to the flower for another sniff: one petal lands on his nose.
        img.src = art.run;
        face(mouse, -1);
        await travel(mouse, where, sniff, size, size, 650, size * 0.12);
        where = sniff;
        if (!live(my)) return;
        img.src = art.run;
        face(mouse, -1);
        sfx.play('mandir_sniff');
        await wait(450);
      }
      for (let n = 1; n <= ahs; n++) {
        if (!live(my)) return;
        mark(`achoo:ah${n}`);
        await taps.next(n === 1 && round === 0 ? ACHOO.alone + 1200 : ACHOO.alone);
        if (!live(my)) return;
        img.src = art.ah;
        face(mouse, -1);
        const grow = 1 + 0.07 * (n + round);
        img.style.transformOrigin = '50% 100%';
        img.style.transform = `scaleX(-1) scale(${1 / Math.sqrt(grow)}, ${grow})`;
        sfx.play('mandir_ah' + Math.min(3, n + round));
        shake(mouse, 2 + n, 300);
        // However fast she taps, each "ah" gets its moment.
        await wait(480);
      }
      // The biggest "AH..." hangs for a beat...
      await wait(300);
      if (!live(my)) return;
      // ...ACHOO!
      mark('achoo:choo' + (round + 1));
      img.src = art.choo;
      img.style.transform = 'scaleX(-1)';
      void ctx.say('achoo_sneeze');
      sfx.play('mandir_choo');
      petals(f.x, f.y - f.h * 0.1, round ? 12 : 9, round ? 1.3 : 1);
      ctx.props.flowers.firstElementChild?.animate?.([{ rotate: '0deg' }, { rotate: '-14deg' }, { rotate: '8deg' }, { rotate: '0deg' }], { duration: ms(500) });
      await wait(150);
      if (!live(my)) return;
      // Head over heels, backwards, all the way to Dada's feet.
      const land = round ? { x: bump.x + size * 0.15, y: bump.y } : bump;
      await travel(mouse, where, land, size, size, round ? 900 : 760, size * (round ? 1.1 : 0.8), round ? 720 : 360);
      where = land;
      if (!live(my)) return;
      // He lands still in his sneeze, dizzy, for a moment; then up on all fours.
      sfx.play('boing');
      shake(mouse, 9, 700);
      soon(() => {
        if (!live(my)) return;
        img.src = art.run;
        face(mouse, -1);
      }, 950);
      await pose('dada', 'laughing');
      laugh('dada');
      if (round === 0) {
        void pose('ba', 'clapping');
        await Promise.all([wait(ACHOO.hold), wait(700).then(() => live(my) && ctx.say('achoo_bless'))]);
      } else {
        sfx.play('giggle');
        await wait(ACHOO.hold);
      }
    }
    taps.stop();
    if (!live(my)) return;
    // A little bow, and home to Ganpati Bappa.
    mark('achoo:home');
    img.src = art.run;
    face(mouse, home.x < where.x ? -1 : 1);
    sfx.play('nibble');
    await travel(mouse, where, home, size, size, 1300, size * 0.9);
    if (!live(my)) return;
    img.src = art.sit;
    face(mouse, 1);
    ctx.bless('ganpati');
    sfx.play('mandir_ganpati');
    ctx.poses('dada', null);
    ctx.poses('ba', null);
    await wait(900);
    await fadeOut(mouse, 400);
  }

  // ---------------------------------------------------------- the little monkey
  async function vaanar(my) {
    const art = SURPRISE_ART.vaanar;
    for (const src of [art.sit, art.leap, art.cheeks, art.namaste]) new Image().src = src;
    const size = () => Math.max(84, roomWidth() * 0.115);
    let s = size();
    const monkey = put(hit(art.leap, 'mandir-vaanar', 'the little monkey'));
    const img = picture(monkey);
    let where = { x: -s, y: stage.clientHeight * 0.8 };
    standAt(monkey, where, s, s);
    let busy = false;
    let landed = 0;
    let teased = false;
    // A touch elsewhere: he hops where he is and chatters, teasing, once at each
    // place he sits; more touches elsewhere earn nothing (Balk, Dec 11: "not as spammy").
    onRoomTouch((e) => {
      if (busy || teased || monkey.contains(e.target)) return;
      teased = true;
      bob(img, 0.14, 360);
      sfx.play('mandir_monkey');
    });
    async function leapTo(p, time = 850, lift = s * 0.9) {
      busy = true;
      img.src = art.leap;
      face(monkey, p.x < where.x ? -1 : 1);
      sfx.play('mandir_monkey');
      sfx.play('whoosh');
      await travel(monkey, where, p, s, s, time, lift);
      where = p;
      busy = false;
      teased = false;
      landed = performance.now();
    }
    async function sitAt(name, my2) {
      // Each place: what he does there, then he waits for her tap.
      if (name === 'bell') {
        const b = centreOf(ctx.props.bell);
        await leapTo({ x: b.x - b.w * 0.5 - s * 0.3, y: b.y + b.h * 0.42 }, 900, s * 1.2);
        if (!live(my2)) return;
        img.src = art.sit;
        face(monkey, 1);
        sfx.play('boing');
        void ctx.say('vaanar');
        // He swats the bell: ting, ting.
        for (let i = 0; i < 2; i++) {
          await wait(420);
          if (!live(my2)) return;
          shake(monkey, 7, 300);
          ctx.ringBell();
        }
      } else if (name === 'dada') {
        await pose('dada', 'laughing');
        if (!live(my2)) return;
        const sh = body('dada', 'shoulder');
        s = Math.max(70, sh.d.width * 0.58);
        await leapTo({ x: sh.x, y: sh.y }, 1000, stage.clientHeight * 0.22);
        if (!live(my2)) return;
        img.src = art.sit;
        face(monkey, 1);
        sfx.play('boing');
        laugh('dada');
        void ctx.say('vaanar_silly');
      } else if (name === 'prasad') {
        const c = centreOf(prasadBowl());
        s = size();
        ctx.poses('dada', null);
        // In front of the bowl's left side: clear of Ba, and of the lit agarbatti to its right.
        await leapTo({ x: c.x - c.w * 0.45, y: c.y + c.h * 0.58 }, 950, stage.clientHeight * 0.2);
        if (!live(my2)) return;
        img.src = art.cheeks;
        face(monkey, 1);
        sfx.play('munch');
        void pose('ba', 'clapping');
        laugh('ba');
        void ctx.say('vaanar_cheeks');
        for (let i = 0; i < 2; i++) {
          await wait(520);
          if (!live(my2)) return;
          img.animate?.([{ scale: '1' }, { scale: '1.08 0.95' }, { scale: '1' }], { duration: ms(300) });
          sfx.play('munch');
        }
      } else {
        const p = fromScene(FUNNY_SPOTS.namaste);
        ctx.poses('ba', null);
        await leapTo(p, 800, s * 0.7);
        if (!live(my2)) return;
        img.src = art.namaste;
        face(monkey, 1);
        ctx.bless('hanuman');
        sfx.play('mandir_hanuman');
        await Promise.all([ctx.say('hanuman'), wait(1600)]);
      }
    }
    mark('vaanar:in');
    claimed.add('prasad');
    for (const [i, name] of VAANAR.spots.entries()) {
      if (!live(my)) return;
      mark('vaanar:' + name);
      await sitAt(name, my);
      if (!live(my)) return;
      if (i === VAANAR.spots.length - 1) break;
      // Her turn: a tap and he jumps on (after a moment for the joke to land). A tap
      // on whatever he sits by or on counts too, for a small finger.
      const by = name === 'bell' ? ctx.props.bell : name === 'dada' ? ctx.people.dada.parentElement : prasadBowl();
      const tapped = await tapOr([monkey, by], VAANAR.alone, () => {
        if (!live(my)) return;
        bob(img, 0.16, 400);
        sfx.play('mandir_monkey');
      }, VAANAR.nudge);
      if (!live(my)) return;
      const wait2 = VAANAR.least - (performance.now() - landed);
      if (tapped === 'tap') {
        shake(monkey, 8, 260);
        sfx.play('giggle');
        if (wait2 > 0) await wait(wait2);
      }
    }
    if (!live(my)) return;
    // Off he goes, past Dada and out.
    mark('vaanar:out');
    await leapTo({ x: stage.clientWidth + s, y: stage.clientHeight * 0.75 }, 1000, s * 1.1);
  }

  // ---------------------------------------------------------- the peacock's dance
  async function mor(my) {
    const art = SURPRISE_ART.mor;
    for (const src of [art.walk, art.dance, art.feather]) new Image().src = src;
    ctx.kanha.rest(); // Kanha sits on the rangoli with his flute
    const w = Math.max(240, roomWidth() * 0.29),
      h = (w * 560) / 700;
    const spot = fromScene(FUNNY_SPOTS.peacock);
    const bird = put(hit(art.walk, 'mandir-mor', 'the peacock'));
    const img = picture(bird);
    img.style.objectPosition = 'center bottom';
    const start = { x: stage.clientWidth + w * 0.55, y: spot.y };
    standAt(bird, start, w, h);
    mark('mor:in');
    // In he walks from behind Dada, head bobbing.
    const steps = img.animate?.([{ translate: '0 0' }, { translate: '0 -2.5%' }, { translate: '0 0' }], { duration: ms(420), iterations: 5 });
    await travel(bird, start, spot, w, h, 2100);
    steps?.cancel();
    if (!live(my)) return;
    sfx.play('mandir_peacock');
    await ctx.say('mor_tap');
    // Three taps (or Kanha's flute, now and then) and the tail opens.
    const taps = tapQueue([bird]);
    for (let n = 1; n <= MOR.taps; n++) {
      if (!live(my)) return;
      mark('mor:tap' + (n - 1));
      const how = await taps.next(MOR.alone);
      if (!live(my)) return;
      if (how === 'time') sfx.play('mandir_flute');
      if (n < MOR.taps) {
        if (how === 'tap') ctx.sayDigit(n);
        shake(bird, 3, 360);
        img.style.transformOrigin = '70% 100%';
        img.animate?.([{ scale: '1' }, { scale: `1 ${1 + 0.05 * n}` }, { scale: '1' }], { duration: ms(420) });
        sfx.play('mandir_peacock');
        // However fast she taps, each number is heard.
        await wait(650);
      } else if (how === 'tap') ctx.sayDigit(n);
    }
    taps.stop();
    if (!live(my)) return;
    // WHOOSH: the great fan.
    mark('mor:fan');
    img.src = art.dance;
    img.style.transformOrigin = '50% 100%';
    img.animate?.([{ scale: '0.45 0.3', opacity: 0.6 }, { scale: '1.06 1.06', opacity: 1, offset: 0.7 }, { scale: '1 1', opacity: 1 }], { duration: ms(650), easing: 'ease-out' });
    sfx.play('mandir_fan');
    void pose('ba', 'clapping');
    void pose('dada', 'laughing');
    await wait(2000);
    if (!live(my)) return;
    // He dances: turns this way and that with a shiver of his feathers.
    mark('mor:dance');
    let turn = 1;
    // Her taps while he dances lead somewhere: the first, a shimmer and Kanha's trill;
    // the second, the feather comes now. Nothing more (Neon, Dec 11).
    const dance = tapAnswers(2, 450);
    let featherNow = null;
    const early = new Promise((resolve) => (featherNow = resolve));
    onRoomTouch((e) => {
      if (!bird.contains(e.target)) return;
      const n = dance.take(performance.now());
      if (n === 0) {
        shake(bird, 4, 360);
        sfx.play('sparkle');
        soon(() => live(my) && sfx.play('mandir_flute'), 120);
      } else if (n === 1) featherNow();
    });
    for (let i = 0; i < MOR.turns; i++) {
      if (!live(my)) return;
      turn = -turn;
      face(bird, turn);
      bob(bird, 0.05, 380);
      sfx.play('mandir_rattle');
      // The feather shimmer leads into Kanha's flute (Neon).
      if (i % 2 === 0) soon(() => live(my) && sfx.play('mandir_flute'), 150);
      if ((await Promise.race([wait(1200).then(() => 'time'), early.then(() => 'tap')])) === 'tap') break;
    }
    if (!live(my)) return;
    face(bird, 1);
    // A feather floats down from his tail, into Dada's hair.
    mark('mor:feather');
    await pose('dada', 'namaste');
    if (!live(my)) return;
    const head = body('dada', 'head');
    const fh = Math.max(64, head.d.height * 0.26),
      fw = (fh * 140) / 300;
    const tip = { x: head.x - head.d.width * 0.04, y: head.y + fh * 0.55 };
    const feather = put(hit(art.feather, 'mandir-mor-feather', 'a peacock feather'));
    const top = { x: spot.x - w * 0.1, y: spot.y - h * 0.78 };
    standAt(feather, top, fw * 1.6, fh * 1.1);
    feather.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: ms(300) });
    sfx.play('mandir_petals');
    // Lazy zigzag down toward him; a tap sends it straight there.
    const drift = [];
    const dx = tip.x - top.x,
      dy = tip.y - top.y;
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      drift.push({ translate: `${Math.sin(k * Math.PI * 3) * w * 0.12 * (1 - k)}px 0`, rotate: Math.sin(k * Math.PI * 3) * 25 + 'deg' });
    }
    const zig = picture(feather).animate?.(drift, { duration: ms(3400), easing: 'ease-in-out' });
    const fall = feather.animate?.([{ translate: '0 0' }, { translate: `${dx}px ${dy}px` }], { duration: ms(3400), easing: 'ease-in-out', fill: 'forwards' });
    const tapped = await tapOr([feather], 3400);
    if (!live(my)) return;
    if (tapped === 'tap') {
      zig?.cancel();
      fall?.pause();
      const now = feather.getBoundingClientRect(),
        s = stage.getBoundingClientRect();
      fall?.cancel();
      const from = { x: now.left - s.left + now.width / 2, y: now.bottom - s.top };
      sfx.play('whoosh');
      await travel(feather, from, tip, fw * 1.6, fh * 1.1, 420, 20);
    } else {
      fall?.cancel();
      zig?.cancel();
    }
    if (!live(my)) return;
    // It lands standing up in his hair, like Kanha's.
    standAt(feather, tip, fw, fh);
    feather.classList.add('is-worn');
    picture(feather).style.transformOrigin = '50% 100%';
    picture(feather).style.transform = 'rotate(-26deg)';
    feather.disabled = true;
    mark('mor:dada');
    await pose('dada', 'laughing');
    const worn = body('dada', 'head');
    standAt(feather, { x: worn.x - worn.d.width * 0.04, y: worn.y + fh * 0.55 }, fw, fh);
    sfx.play('boing');
    laugh('dada');
    ctx.kanha.rest();
    await Promise.all([ctx.say('mor_dada'), wait(2200)]);
    if (!live(my)) return;
    // The fan folds and he walks off the way he came.
    img.src = art.walk;
    face(bird, -1);
    const away = { x: stage.clientWidth + w * 0.6, y: spot.y };
    const out = img.animate?.([{ translate: '0 0' }, { translate: '0 -2.5%' }, { translate: '0 0' }], { duration: ms(420), iterations: 5 });
    await travel(bird, spot, away, w, h, 2000);
    out?.cancel();
    if (!live(my)) return;
    await fadeOut(feather, 500);
  }

  return {
    ishan_peek: ishanPeek,
    mushak_achoo: mushakAchoo,
    vaanar,
    mor,
    /** The helpers, for the round-two surprises (js/world/mandir-more.js); what they
     * put in the room, claim or pose is undone by reset() as for these. */
    tools: { sprite, hit, put, standAt, travel, bob, shake, fadeOut, face, picture, drawn, body, pose, laugh, tapOr, tapQueue, onRoomTouch, petals, mark, prasadBowl, claim: (what) => claimed.add(what) },
    /** A tap on a room thing the running surprise uses: true when it is the surprise's. */
    claim(what) {
      return claimed.has(what);
    },
    /** After a surprise, or when the room closes: nothing of these stays behind. */
    reset() {
      claimed.clear();
      for (const h of listeners.splice(0)) stage.removeEventListener('pointerdown', h);
      for (const who of posed) ctx.poses(who, null);
      posed.clear();
      delete stage.dataset.funny;
    },
  };
}
