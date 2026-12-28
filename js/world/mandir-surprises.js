// After a whole puja Rayna earns one or two surprises, drawn at random from a pool,
// never the same one twice running and favouring the ones she has not seen lately.
// Once they are used, coming back into the mandir does not start them again: only
// the next whole puja earns more (Balk, Dec 9: "just once or twice after every time
// she does aarti ... more like a RNG sort of thing").
//
// Each surprise is short and has something for her to do:
//   kanha_hide  Kanha steals the makhan and hides; she watches and finds him.
//   petals      Marigolds fall from the toran; she catches five, counting aloud.
//   bell_echo   Dada rings the bell one, two or three times; she rings it back.
//   kanha_cow   Kanha's flute calls a cow; each tap on Kanha brings it closer.
//   mushak      Mushak hides by the bell and marigolds, away from the lights.
//   ganpati_modak  Ganpati Bappa asks for one, two or three modaks; she gives them.
//   hanuman_leap   Hanuman leaves his seat and flies the room with the mountain; she taps him.
// and since Dec 10 night the funnier ones in js/world/mandir-funny.js: baby Ishan's
// peekaboo, Mushak's big sneeze, the little monkey, and the peacock's dance; since
// Dec 11 round two in js/world/mandir-more.js: garba with Ba and Dada, the baby
// elephant, Chellar and the marigold, and Dada's lost glasses.

import sfx from '../audio/sfx.js';
import { SURPRISE_ART, MANDIR_SCENE } from './mandir-scene.js';
import { SURPRISES, pickSurprise, spend, tapAnswers, HANUMAN_TRICKS } from './mandir-puja.js';
import { openFunny } from './mandir-funny.js';
import { openMore } from './mandir-more.js';
import { openVisitors } from './mandir-visitors.js';

export { SURPRISES };

const reduced = () =>
  document.documentElement.classList.contains('reduced-motion') ||
  globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * ctx: stage, scene, kanha (openKanha), murtis, people { ba, dada }, poses(who, pose|null),
 * say(moment), sayDigit(n), later, cancel, current(), bellButton, ringBell(), art,
 * getRecord() / setRecord(surprises) to read and save { left, recent }, bless(id).
 */
export function openSurprises(ctx) {
  const { stage, scene, later, cancel, current } = ctx;
  let running = false;
  let token = 0;
  let claimBell = null;
  let claimProp = null;
  let claimMurti = null;
  const timers = new Set();
  // Pictures a surprise put in the room: all gone when it ends or is stopped.
  const leftovers = new Set();
  const soon = (fn, ms) => {
    const t = later(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
    return t;
  };
  const clearLeftovers = () => {
    for (const el of leftovers) el.remove();
    leftovers.clear();
  };
  const wait = (ms) =>
    new Promise((resolve) => {
      const t = later(() => {
        timers.delete(t);
        resolve();
      }, reduced() ? Math.min(ms, 300) : ms);
      timers.add(t);
    });
  const live = (my) => current() && my === token;

  function fromScene([x, y]) {
    const r = {
      left: parseFloat(scene.style.left) || 0,
      top: parseFloat(scene.style.top) || 0,
      width: parseFloat(scene.style.width) || stage.clientWidth,
      height: parseFloat(scene.style.height) || stage.clientHeight,
    };
    return { x: r.left + (x / 100) * r.width, y: r.top + (y / 100) * r.height };
  }
  function available() {
    return SURPRISES.filter((id) => !SURPRISE_ART[id] || SURPRISE_ART[id].ready);
  }

  // ------------------------------------------------------------ marigolds falling
  async function petals(my) {
    const need = 5;
    let caught = 0;
    let spawned = 0;
    const tray = document.createElement('div');
    tray.className = 'mandir-catch';
    for (let i = 0; i < need; i++) tray.append(Object.assign(document.createElement('span'), { className: 'mandir-catch-slot' }));
    stage.append(tray);
    const falling = new Set();
    let finished;
    const done = new Promise((resolve) => (finished = resolve));
    ctx.say('petals');
    function drop() {
      if (!live(my) || caught >= need || spawned >= 16) return;
      spawned++;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mandir-target mandir-falling';
      btn.setAttribute('aria-label', 'a falling marigold');
      btn.append(Object.assign(document.createElement('img'), { src: 'assets/art/final/family-home/mandir-flower.webp', alt: '', draggable: false }));
      const from = fromScene([34 + Math.random() * 32, 17]);
      const floor = stage.clientHeight * (0.62 + Math.random() * 0.1);
      const size = Math.max(64, stage.clientHeight * 0.085);
      Object.assign(btn.style, { left: from.x - size / 2 + 'px', top: from.y - size / 2 + 'px', width: size + 'px', height: size + 'px' });
      stage.append(btn);
      falling.add(btn);
      const ms = reduced() ? 0 : 4600 + Math.random() * 1200;
      const sway = (Math.random() < 0.5 ? -1 : 1) * stage.clientWidth * 0.04;
      const fall = btn.animate?.(
        [
          { translate: '0 0', rotate: '0deg' },
          { translate: `${sway}px ${(floor - from.y) * 0.5}px`, rotate: '40deg', offset: 0.5 },
          { translate: `${-sway * 0.4}px ${floor - from.y}px`, rotate: '80deg' },
        ],
        { duration: ms || 1, easing: 'ease-in', fill: 'forwards' },
      );
      // A flower that lands stays a moment, still catchable, then fades.
      later(() => {
        if (!btn.isConnected || btn.disabled) return;
        btn.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' });
        later(() => {
          btn.remove();
          falling.delete(btn);
        }, 620);
      }, (ms || 1) + 3200);
      btn.addEventListener('pointerdown', () => {
        if (btn.disabled || !live(my)) return;
        btn.disabled = true;
        caught++;
        sfx.play('mandir_petals');
        sfx.play('chime');
        ctx.sayDigit(caught);
        fall?.pause();
        const slot = tray.children[caught - 1];
        slot.classList.add('is-full');
        const a = btn.getBoundingClientRect(),
          b = slot.getBoundingClientRect();
        btn.animate?.([{ transform: 'none', opacity: 1 }, { transform: `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(.6)`, opacity: 0.2 }], {
          duration: reduced() ? 1 : 520,
          easing: 'ease-in',
          fill: 'forwards',
        });
        later(() => {
          btn.remove();
          falling.delete(btn);
        }, 540);
        if (caught >= need) finished();
      });
      later(drop, reduced() ? 400 : 1150);
    }
    drop();
    // However she plays, it ends happily within about forty seconds.
    const cap = later(finished, 40000);
    await done;
    cancel(cap);
    if (!live(my)) return cleanup();
    for (const f of falling) f.disabled = true;
    await wait(1000); // let "Five." be heard
    if (!live(my)) return cleanup();
    ctx.bless('ganpati');
    ctx.bless('hanuman');
    await ctx.say(caught >= need ? 'petals_done' : 'petals_pretty');
    await wait(900);
    cleanup();
    function cleanup() {
      for (const f of falling) f.remove();
      tray.remove();
    }
  }

  // ------------------------------------------------------------ Dada's bell, echoed
  // While Dada rings, and between turns, the rug bell only wobbles: she listens, and
  // a finger on it cannot muddle his count (Neon, Dec 11).
  const listening = () => ctx.wobble(ctx.bellButton);
  async function bellEcho(my) {
    const first = Math.random() < 0.5 ? 1 : 2;
    claimBell = listening;
    await ctx.say('bell_echo');
    for (const n of [first, first + 1]) {
      let tries = 0;
      for (;;) {
        if (!live(my)) return;
        await dadaRings(n, my);
        if (!live(my)) return;
        const taps = await herRings(my);
        if (!live(my)) return;
        if (taps === n) {
          ctx.poses('dada', 'laughing');
          sfx.play('chime');
          await ctx.say('bell_same');
          await wait(500);
          ctx.poses('dada', null);
          break;
        }
        tries++;
        if (tries >= 2) {
          // Two tries is plenty: Dada laughs and they move on together.
          ctx.poses('dada', 'laughing');
          await wait(1200);
          ctx.poses('dada', null);
          break;
        }
        if (taps) await ctx.say('bell_again');
      }
    }
    claimBell = null;
  }
  async function dadaRings(n, my) {
    ctx.poses('dada', 'bell');
    await wait(500);
    for (let i = 0; i < n; i++) {
      if (!live(my)) return;
      sfx.play('mandir_bell');
      ctx.people.dada.animate?.([{ rotate: '0deg' }, { rotate: '3deg' }, { rotate: '-2deg' }, { rotate: '0deg' }], { duration: 420 });
      await wait(750);
    }
    ctx.bellButton.classList.add('mandir-next');
  }
  function herRings(my) {
    return new Promise((resolve) => {
      let taps = 0;
      let settle = later(() => finish(), 8000);
      function finish() {
        claimBell = listening;
        ctx.bellButton.classList.remove('mandir-next');
        resolve(taps);
      }
      claimBell = () => {
        if (!live(my)) return finish();
        taps++;
        ctx.ringBell();
        cancel(settle);
        settle = later(finish, 1500);
      };
    });
  }

  // ------------------------------------------------------------ shared helpers
  function sprite(src, className) {
    const img = document.createElement('img');
    Object.assign(img, { src, alt: '', draggable: false, className });
    return img;
  }
  function hitButton(src, className, label) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mandir-target ' + className;
    btn.setAttribute('aria-label', label);
    btn.append(sprite(src, ''));
    return btn;
  }
  /** Where an element sits, in the stage's own pixels. */
  function centreOf(el) {
    const r = el.getBoundingClientRect(),
      s = stage.getBoundingClientRect();
    return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, w: r.width, h: r.height };
  }
  const roomWidth = () => parseFloat(scene.style.width) || stage.clientWidth;
  const ms = (n) => (reduced() ? 1 : n);
  function burst(x, y) {
    // A few marigold petals fly out from where she touched.
    for (let i = 0; i < 6; i++) {
      const petal = sprite('assets/art/final/family-home/mandir-flower.webp', 'mandir-burst');
      const size = Math.max(18, stage.clientHeight * 0.03);
      Object.assign(petal.style, { width: size + 'px', height: size + 'px', left: x - size / 2 + 'px', top: y - size / 2 + 'px' });
      stage.append(petal);
      leftovers.add(petal);
      const a = (i / 6) * Math.PI * 2,
        d = size * 2.6;
      petal.animate?.([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) rotate(90deg)`, opacity: 0 }], {
        duration: ms(700),
        easing: 'ease-out',
        fill: 'forwards',
      });
      soon(() => {
        petal.remove();
        leftovers.delete(petal);
      }, 760);
    }
  }

  // ------------------------------------------------------------ Mushak hides
  async function mushak(my) {
    const art = SURPRISE_ART.mushak;
    const size = Math.max(56, roomWidth() * 0.085);
    const mouse = sprite(art.sit, 'mandir-mushak');
    Object.assign(mouse.style, { width: size + 'px', height: size + 'px' });
    const ledge = fromScene(MANDIR_SCENE.murtis.ganpati.centre);
    const home = { x: ledge.x - size * 0.9, y: ledge.y };
    let at = home,
      face = 1;
    const tf = (p, f) => `translate(${p.x - size / 2}px, ${p.y - size * 0.92}px) scaleX(${f})`;
    const put = (p) => (mouse.style.transform = tf(p, face));
    async function go(to, time) {
      const from = at;
      face = to.x < from.x ? -1 : 1;
      at = to;
      mouse.src = art.run;
      mouse.animate?.([{ transform: tf(from, face) }, { transform: tf(to, face) }], { duration: ms(time), easing: 'ease-in-out' });
      put(to);
      await wait(time);
    }
    stage.append(mouse);
    leftovers.add(mouse);
    put(home);
    mouse.animate?.([{ opacity: 0, scale: '0.5' }, { opacity: 1, scale: '1' }], { duration: ms(420), easing: 'ease-out' });
    sfx.play('pop');
    await ctx.say('mushak');
    if (!live(my)) return;
    await wait(300);
    const places = ['bell', 'flowers'].filter((name) => ctx.props[name] && !ctx.props[name].hidden);
    let last = null;
    for (let round = 0; round < 2; round++) {
      if (!live(my)) return;
      const choices = places.filter((name) => name !== last);
      const spot = choices[Math.floor(Math.random() * choices.length)];
      last = spot;
      stage.dataset.mushak = spot;
      const prop = ctx.props[spot];
      const c = centreOf(prop);
      mouse.hidden = false;
      mouse.style.opacity = '';
      mouse.style.zIndex = '';
      sfx.play('whoosh');
      await go({ x: c.x, y: c.y + c.h * 0.3 }, round ? 1100 : 1800);
      if (!live(my)) return;
      // Under it he goes; it wiggles.
      mouse.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: ms(240), fill: 'forwards' });
      await wait(250);
      mouse.hidden = true;
      ctx.wobble(prop);
      sfx.play('nibble');
      void ctx.say('mushak_where');
      await hunt(spot, my);
      if (!live(my)) return;
      // Out he pops beside it, in front of everything, holding his modak.
      mouse.getAnimations?.().forEach((a) => a.cancel());
      mouse.hidden = false;
      mouse.src = art.sit;
      mouse.style.zIndex = '9';
      face = 1;
      at = { x: c.x + (c.x > stage.clientWidth / 2 ? -1 : 1) * (c.w / 2 + size * 0.35), y: c.y + c.h * 0.35 };
      put(at);
      mouse.animate?.([{ opacity: 0, translate: '0 30%' }, { opacity: 1, translate: '0 -30%', offset: 0.6 }, { opacity: 1, translate: '0 0' }], {
        duration: ms(500),
        easing: 'ease-out',
      });
      sfx.play('pop');
      sfx.play('giggle');
      const p = centreOf(mouse);
      burst(p.x, p.y);
      await ctx.say('mushak_found');
      await wait(500);
    }
    if (!live(my)) return;
    await go(home, 1700);
    if (!live(my)) return;
    mouse.src = art.sit;
    face = 1;
    put(home);
    sfx.play('nibble');
    ctx.bless('ganpati');
    await ctx.say('mushak_home');
    await wait(600);
    mouse.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: ms(400), fill: 'forwards' });
    await wait(420);
  }
  /** Until she taps the thing he is under: a miss, or a long wait, and it wiggles. */
  function hunt(spot, my) {
    return new Promise((resolve) => {
      const hint = () => {
        if (!live(my)) return;
        ctx.wobble(ctx.props[spot]);
        sfx.play('nibble');
      };
      let nudge = soon(function again() {
        hint();
        nudge = soon(again, 7000);
      }, 8000);
      const cap = soon(finish, 30000);
      function finish() {
        cancel(nudge);
        cancel(cap);
        timers.delete(nudge);
        timers.delete(cap);
        claimProp = null;
        resolve();
      }
      // A wrong place answers once, then rests a moment: mashing it gives nothing more.
      let wrongAt = -Infinity;
      claimProp = (name) => {
        if (!live(my) || name === spot) return finish();
        if (performance.now() - wrongAt < 700) return;
        wrongAt = performance.now();
        ctx.wobble(ctx.props[name]);
        sfx.play('tap');
        soon(hint, 600);
      };
    });
  }

  // ------------------------------------------------------------ modaks for Ganpati Bappa
  async function ganpatiModak(my) {
    const art = SURPRISE_ART.ganpati_modak;
    const want = 1 + Math.floor(Math.random() * 3);
    stage.dataset.modaks = String(want);
    const w = Math.max(130, roomWidth() * 0.16),
      h = (w * 260) / 380;
    // On the rangoli, in front of the mandir.
    const spot = fromScene([50, 77]);
    const plate = hitButton(art.plate, 'mandir-modak-plate', 'A plate of modaks for Ganpati Bappa');
    Object.assign(plate.style, { left: spot.x - w / 2 + 'px', top: Math.min(spot.y, stage.clientHeight * 0.76) - h / 2 + 'px', width: w + 'px', height: h + 'px' });
    stage.append(plate);
    leftovers.add(plate);
    plate.animate?.([{ opacity: 0, transform: 'translateY(25%) scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: ms(420), easing: 'ease-out' });
    sfx.play('pop');
    const given = [];
    let finished;
    const done = new Promise((resolve) => (finished = resolve));
    const feet = ctx.murtis.ganpati.feet;
    // Accept a quick first offering immediately. Let the invitation finish,
    // then speak the count in order even if she offered all three together.
    // Speech follows the audio clock even when reduced motion shortens travel.
    const pause = ms => new Promise(resolve => soon(resolve, ms));
    const invite = () => Promise.race([ctx.say('modak_' + want), pause(5500)]);
    let spoken = invite();
    let wobbledAt = -Infinity;
    plate.addEventListener('pointerdown', (e) => {
      if (!live(my)) return;
      if (given.length >= want) {
        // Enough for him: the plate only wobbles, at most now and then.
        if (performance.now() - wobbledAt > 700) ctx.wobble(plate);
        wobbledAt = performance.now();
        return;
      }
      const n = given.length + 1;
      const s = stage.getBoundingClientRect();
      const f = feet.getBoundingClientRect();
      const mw = Math.max(26, roomWidth() * 0.04),
        mh = (mw * 180) / 160;
      const to = { x: f.left - s.left + f.width * (n === 1 ? 0.5 : n === 2 ? 0.22 : 0.78), y: f.top - s.top + f.height * 0.55 };
      const from = { x: e.clientX - s.left, y: e.clientY - s.top };
      const modak = sprite(art.modak, 'mandir-modak');
      Object.assign(modak.style, { width: mw + 'px', height: mh + 'px', left: to.x - mw / 2 + 'px', top: to.y - mh * 0.85 + 'px' });
      stage.append(modak);
      leftovers.add(modak);
      given.push(modak);
      const dx = from.x - to.x,
        dy = from.y - to.y;
      modak.animate?.(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(1.3)` },
          { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - stage.clientHeight * 0.12}px) scale(1.15)`, offset: 0.5 },
          { transform: 'none' },
        ],
        { duration: ms(650), easing: 'ease-in-out' },
      );
      sfx.play('pop');
      const landed = wait(650).then(() => { if (live(my)) sfx.play('chime'); });
      spoken = Promise.all([spoken, landed]).then(() => {
        if (!live(my)) return;
        ctx.sayDigit(n);
        return pause(970);
      });
      if (n >= want) spoken.then(finished);
    });
    const again = soon(() => {
      if (!given.length) spoken = invite();
    }, 12000);
    const cap = soon(finished, 40000);
    await done;
    cancel(again);
    cancel(cap);
    plate.disabled = true;
    await spoken;
    if (!live(my)) return;
    // A glow and chime acknowledge the offering. Keep the modaks in place.
    ctx.bless('ganpati');
    sfx.play('mandir_ganpati');
    await wait(600);
    if (given.length) sfx.play('chime');
    await Promise.all([ctx.say('ganpati'), wait(1600)]);
    if (!live(my)) return;
    plate.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: ms(400), fill: 'forwards' });
    await wait(450);
    delete stage.dataset.modaks;
  }

  // ------------------------------------------------------------ Hanuman's big leap
  // The mountain stays upright throughout. Her three taps guide the ascent,
  // a shower of marigolds, and the return to Hanuman's own niche.
  async function hanumanLeap(my) {
    const art = SURPRISE_ART.hanuman_leap;
    const seatLayer = ctx.murtis.hanuman.layer;
    const [x0, y0, x1, y1] = MANDIR_SCENE.murtis.hanuman.hit;
    const seat = fromScene([(x0 + x1) / 2, (y0 + y1) / 2]);
    const W = stage.clientWidth,
      H = stage.clientHeight;
    const w = Math.min(W * 0.236, H * 0.39, roomWidth() * 0.26),
      h = (w * 480) / 700;
    const flyer = hitButton(art.fly, 'mandir-flyer', 'Hanuman flying');
    Object.assign(flyer.style, { width: w + 'px', height: h + 'px' });
    const tricks = tapAnswers(HANUMAN_TRICKS.length);
    let busy = false;
    let homeward = false;
    let asked = -1;
    let wake = null;
    flyer.addEventListener('pointerdown', (e) => {
      if (!live(my) || busy || homeward || asked >= 0) return;
      const n = tricks.take(performance.now());
      if (n < 0) return;
      asked = n;
      const s = stage.getBoundingClientRect();
      burst(e.clientX - s.left, e.clientY - s.top);
      sfx.play('sparkle');
      wake?.();
    });
    // He answers, then leaves his seat.
    ctx.bless('hanuman');
    sfx.play('mandir_hanuman');
    await wait(900);
    if (!live(my)) return;
    claimMurti = (id) => id === 'hanuman';
    seatLayer.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: ms(250), fill: 'forwards' });
    stage.append(flyer);
    leftovers.add(flyer);
    let at = { x: seat.x, y: seat.y, s: 0.45, f: 1 };
    const tf = (p) => `translate(${p.x - w / 2}px, ${p.y - h / 2}px) scale(${p.s * p.f}, ${p.s})`;
    flyer.style.transform = tf(at);
    let flight = null;
    /** Fly to `to`; a tap that asks for a trick stops him where he is (true). */
    async function fly(to, time, wave = 0, { stoppable = true } = {}) {
      const from = at;
      const f = Math.abs(to.x - from.x) < 2 ? from.f : to.x < from.x ? -1 : 1;
      const frames = [];
      for (let i = 0; i <= 8; i++) {
        const k = i / 8;
        frames.push({
          transform: tf({
            x: from.x + (to.x - from.x) * k,
            y: from.y + (to.y - from.y) * k + Math.sin(k * Math.PI * 2) * wave,
            s: from.s + (to.s - from.s) * k,
            f,
          }),
        });
      }
      at = { ...to, f };
      flight = flyer.animate?.(frames, { duration: ms(time), easing: 'linear' }) || null;
      flyer.style.transform = tf(at);
      if (stoppable && asked >= 0) return stopHere();
      await new Promise((resolve) => {
        const t = soon(resolve, reduced() ? 1 : time);
        wake = stoppable
          ? () => {
              cancel(t);
              timers.delete(t);
              resolve();
            }
          : null;
      });
      wake = null;
      if (stoppable && asked >= 0) return stopHere();
      return false;
    }
    /** Where he is this moment, mid-flight, becomes where he is. */
    function stopHere() {
      const m = new globalThis.DOMMatrixReadOnly(getComputedStyle(flyer).transform);
      if (flight && Number.isFinite(m.d) && m.d > 0) at = { x: m.e + w / 2, y: m.f + h / 2, s: m.d, f: m.a < 0 ? -1 : 1 };
      flight?.cancel();
      flight = null;
      flyer.style.transform = tf(at);
      return true;
    }
    // He stays below the buttons along the top and inside the room's edges.
    const hud = stage.querySelector('.mandir-back')?.getBoundingClientRect();
    const top = (hud ? hud.bottom - stage.getBoundingClientRect().top : 90) + 10;
    const lane = (k) => Math.max(H * k, top + h / 2);
    const edge = (x) => Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, x));

    // Stay on Hanuman's side of the shrine. The lower passage across the
    // drawers is below Ganpati's face even on a short landscape phone.
    const highX = edge(Math.max(seat.x, W * 0.63));
    const passage = Math.min(H - h / 2 - 8, fromScene([50, 58]).y);
    async function rise() {
      sfx.play('mandir_petals');
      await fly({ x: highX, y: lane(0.24), s: 1 }, 950, 0, { stoppable: false });
      if (!live(my)) return;
      flyer.classList.add('is-jai');
      await wait(640);
      flyer.classList.remove('is-jai');
    }
    async function swoop() {
      // Low over the rug, below the murtis, from Ba's side to Dada's, marigolds
      // falling from him onto the rug in front of them.
      const low = passage;
      const baSide = edge(W * 0.28),
        dadaSide = edge(W * 0.72);
      const first = dadaSide, second = baSide;
      sfx.play('whoosh');
      await fly({ x: first, y: low, s: 1 }, 900, 0, { stoppable: false });
      if (!live(my)) return;
      sfx.play('mandir_petals');
      const shower = setInterval(() => {
        if (!live(my) || !flyer.isConnected) return;
        const r = flyer.getBoundingClientRect(),
          s = stage.getBoundingClientRect();
        drop(r.left - s.left + r.width * 0.5, r.top - s.top + r.height * 0.7);
      }, ms(120));
      void ctx.poses('ba', 'clapping');
      void ctx.poses('dada', 'namaste');
      await fly({ x: second, y: low, s: 1 }, 1800, H * 0.025, { stoppable: false });
      clearInterval(shower);
      if (!live(my)) return;
      await fly({ x: highX, y: passage, s: 0.9 }, 1350, 0, { stoppable: false });
      if (!live(my)) return;
      ctx.poses('ba', null);
      ctx.poses('dada', null);
    }
    function drop(x, y) {
      const petal = sprite('assets/art/final/family-home/mandir-flower.webp', 'mandir-burst');
      const size = Math.max(26, stage.clientHeight * (0.04 + Math.random() * 0.015));
      Object.assign(petal.style, { width: size + 'px', height: size + 'px', left: x - size / 2 + 'px', top: y - size / 2 + 'px' });
      stage.append(petal);
      leftovers.add(petal);
      const fall = Math.max(40, H * 0.86 - y);
      petal.animate?.(
        [
          { translate: '0 0', rotate: '0deg', opacity: 1 },
          { translate: `${(Math.random() - 0.5) * size * 2}px ${fall}px`, rotate: `${Math.random() < 0.5 ? -200 : 200}deg`, opacity: 0.2 },
        ],
        { duration: ms(1300), easing: 'ease-in', fill: 'forwards' },
      );
      soon(() => {
        petal.remove();
        leftovers.delete(petal);
      }, 1350);
    }
    async function jai() {
      // Big, in front of his own niche (never over Ganpati Bappa's face: Neon), the
      // mountain held high: Jai Hanuman!
      const g = fromScene(MANDIR_SCENE.murtis.ganpati.centre).x,
        hx = fromScene(MANDIR_SCENE.murtis.hanuman.centre).x;
      const mid = edge(hx + (hx - g) * 0.18);
      await fly({ x: mid, y: lane(0.3), s: 1 }, 700, 0, { stoppable: false });
      if (!live(my)) return;
      sfx.play('mandir_hanuman');
      flyer.classList.add('is-jai');
      await fly({ x: mid, y: lane(0.32), s: 1.15 }, 600, 0, { stoppable: false });
      if (!live(my)) return;
      void ctx.poses('dada', 'namaste');
      void ctx.poses('ba', 'namaste');
      await Promise.all([ctx.say('hanuman'), wait(1600)]);
      flyer.classList.remove('is-jai');
      ctx.poses('dada', null);
      ctx.poses('ba', null);
    }
    const TRICK = { rise, swoop, jai };
    /** If she asked for a trick, play it; true when it was the last one. */
    async function trick() {
      if (asked < 0) return false;
      busy = true;
      const name = HANUMAN_TRICKS[asked];
      stage.dataset.hanuman = 'trick:' + name;
      await TRICK[name]();
      busy = false;
      asked = -1;
      return name === 'jai';
    }

    void ctx.say('hanuman_fly');
    stage.dataset.hanuman = 'fly';
    let ended = false;
    if (await fly({ x: edge(W * 0.705), y: lane(0.17), s: 1 }, 1100)) ended = await trick();
    const laps = [
      [highX, lane(0.40), 2700],
      [W * 0.705, lane(0.28), 2400],
      [highX, lane(0.22), 2600],
    ];
    for (let i = 0; i < laps.length && !ended; i++) {
      if (!live(my)) return;
      const [x, y, time] = laps[i];
      const to = { x: edge(x), y: Math.max(lane(0), y), s: 1 };
      const far = Math.hypot(to.x - at.x, to.y - at.y) || 1;
      // A trick stops him mid-lap; after it he finishes that lap, at the same speed.
      let left = time;
      while (!ended && (await fly(to, left, Math.min(H * 0.04, Math.max(0, y - lane(0)))))) {
        if (!live(my)) return;
        ended = await trick();
        if (!live(my)) return;
        left = Math.max(900, (time * Math.hypot(to.x - at.x, to.y - at.y)) / far);
      }
    }
    if (!live(my)) return;
    // Home to his seat.
    homeward = true;
    stage.dataset.hanuman = 'home';
    await fly({ x: seat.x, y: seat.y, s: 0.45 }, 1300, 0, { stoppable: false });
    flyer.remove();
    leftovers.delete(flyer);
    seatLayer.getAnimations?.().forEach((a) => a.cancel());
    claimMurti = null;
    ctx.bless('hanuman');
    sfx.play('mandir_hanuman');
    stage.dataset.hanumanTaps = String(tricks.given);
    // After "Jai Hanuman!" in the middle of the room, his seat answers without words.
    if (!ended) await ctx.say('hanuman');
    await wait(ended ? 900 : 500);
  }

  // ------------------------------------------------------------ the funnier ones (Dec 10 night)
  const funny = openFunny({
    ctx,
    stage,
    wait,
    soon,
    live,
    keep: (el) => leftovers.add(el),
    fromScene,
    centreOf,
    ms,
    roomWidth,
  });

  // ------------------------------------------------------------ round two (Dec 11)
  const more = openMore({ ctx, stage, wait, soon, live, fromScene, centreOf, ms, roomWidth, T: funny.tools });

  // ------------------------------------------------------------ the runner
  const visitorAudio = {};
  const RUN = {
    ...openVisitors({ ctx, soon, live, reduced, T: funny.tools, audio: visitorAudio }),
    kanha_hide: () => ctx.kanha.playHide({ finds: ctx.getRecord().finds }),
    petals,
    bell_echo: bellEcho,
    kanha_cow: () => ctx.kanha.callCow(SURPRISE_ART.kanha_cow.cow),
    mushak,
    ganpati_modak: ganpatiModak,
    hanuman_leap: hanumanLeap,
    ishan_peek: funny.ishan_peek,
    mushak_achoo: funny.mushak_achoo,
    vaanar: funny.vaanar,
    mor: funny.mor,
    garba: more.garba,
    haathi: more.haathi,
    chellar: more.chellar,
    chashma: more.chashma,
  };

  async function run({ returning = false } = {}) {
    if (running) return;
    running = true;
    const my = ++token;
    // Time to reach the lamp belongs to the player, even in reduced motion.
    if (returning) await new Promise(resolve => soon(resolve, 3200));
    while (live(my)) {
      const record = ctx.getRecord();
      if (!record.surprises.left) break;
      const ids = available().filter((id) => RUN[id]);
      // globalThis.__mandirSurprise lets the play checks choose one; she never sets it.
      const id = ids.includes(globalThis.__mandirSurprise) ? globalThis.__mandirSurprise : pickSurprise(ids, record.surprises.recent);
      if (!id) break;
      ctx.setSurprises(spend(record.surprises, id));
      stage.dataset.surprise = id;
      try {
        await RUN[id](my);
      } catch (e) {
        // A broken surprise must never break the mandir (but say so, for the checks).
        console.error('[mandir surprise]', id, e);
      }
      if (my !== token) return;
      clearLeftovers();
      more.reset();
      funny.reset();
      ctx.murtis.hanuman.layer.getAnimations?.().forEach((a) => a.cancel());
      claimProp = claimMurti = null;
      delete stage.dataset.surprise;
      delete stage.dataset.mushak;
      delete stage.dataset.modaks;
      if (!live(my)) break;
      await wait(1600);
    }
    if (my !== token) return;
    running = false;
    if (live(my)) ctx.kanha.rest();
  }

  return {
    run,
    /** A tap on the rug bell while she is echoing Dada, on a puja thing while she
     * looks for Mushak, or on Hanuman's empty seat. True when it was the surprise's. */
    claim(what) {
      if (what === 'bell' && claimBell) {
        claimBell();
        return true;
      }
      if (claimProp && ['bell', 'diya', 'flowers', 'thali'].includes(what)) {
        claimProp(what);
        return true;
      }
      if (claimMurti?.(what)) return true;
      if (running && funny.claim(what)) return true;
      return false;
    },
    get running() {
      return running;
    },
    stop() {
      visitorAudio.track?.stop();
      token++;
      running = false;
      claimBell = claimProp = claimMurti = null;
      for (const t of timers) cancel(t);
      timers.clear();
      clearLeftovers();
      more.reset();
      funny.reset();
      ctx.murtis.hanuman.layer.getAnimations?.().forEach((a) => a.cancel());
      ctx.kanha.stop();
      delete stage.dataset.mushak;
      delete stage.dataset.modaks;
      delete stage.dataset.surprise;
    },
  };
}

