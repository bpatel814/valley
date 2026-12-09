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
//   mushak, ganpati_modak, hanuman_leap: wired by file name, on once their art is in.

import sfx from '../audio/sfx.js';
import { SURPRISE_ART } from './mandir-scene.js';
import { SURPRISES, pickSurprise, spend } from './mandir-puja.js';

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
  const timers = new Set();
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
  async function bellEcho(my) {
    const first = Math.random() < 0.5 ? 1 : 2;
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
        claimBell = null;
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

  // ------------------------------------------------------------ the runner
  const RUN = {
    kanha_hide: () => ctx.kanha.playHide({ finds: ctx.getRecord().finds }),
    petals,
    bell_echo: bellEcho,
    kanha_cow: () => ctx.kanha.callCow(SURPRISE_ART.kanha_cow.cow),
  };

  async function run({ returning = false } = {}) {
    if (running) return;
    running = true;
    const my = ++token;
    if (returning) await wait(2600);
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
      } catch {
        // A broken surprise must never break the mandir.
      }
      delete stage.dataset.surprise;
      if (!live(my)) break;
      await wait(1600);
    }
    running = false;
    if (live(my)) ctx.kanha.rest();
  }

  return {
    run,
    /** A tap on the rug bell while she is echoing Dada. True when it was hers. */
    claim(what) {
      if (what === 'bell' && claimBell) {
        claimBell();
        return true;
      }
      return false;
    },
    get running() {
      return running;
    },
    stop() {
      token++;
      running = false;
      claimBell = null;
      for (const t of timers) cancel(t);
      timers.clear();
      ctx.kanha.stop();
      delete stage.dataset.surprise;
    },
  };
}

