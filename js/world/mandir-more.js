// Round two of the surprises after a puja (Balk, Dec 11: "add more on things to the
// arty thing, like different surprises ... And make them not as spammy also"), run by
// js/world/mandir-surprises.js with the helpers of js/world/mandir-funny.js. Chosen
// with Gemini Neon High (runs/home_dec11/d11_surprises/neon/plan1.json):
//   garba    Ba and Dada dance garba with dandiya sticks. Each tap is a clack and a
//            step, a little quicker each time; on the sixth Dada twirls once too
//            often and wobbles, dizzy and laughing, while Ba laughs.
//   haathi   A baby elephant wanders in, sniffs Dada with its trunk, picks up a
//            marigold and offers it to Ganpati Bappa, and bows.
//   chellar  Chellar, her black cat, chases a marigold she slides along the floor
//            (or taps to toss): a miss, an overshoot, then the catch.
//   chashma  Dada has lost his glasses and squints about. Baby Ishan, at his feet,
//            is wearing them. Her taps: they slip down Ishan's nose, go back to Dada,
//            and back to Ishan again.
// Each tap moves the joke on; a tap while a beat plays, or after the end, earns
// nothing; each goes on by itself if she only watches. Nobody stands on anyone, the
// lit diya and agarbatti are left alone, nothing touches the prasad, Ba and Dada are
// barefoot, and the elephant only honours Ganpati Bappa (Neon's respect check).

import sfx from '../audio/sfx.js';
import { SURPRISE_ART } from './mandir-scene.js';
import { tapAnswers } from './mandir-puja.js';

export const MORE = Object.freeze(['garba', 'haathi', 'chellar', 'chashma']);

/** Garba: six beats; a tap is a beat (never two closer than `gap`); with no taps a
 * beat comes by itself, sooner each time. The sixth is Dada's twirl. */
export const GARBA = Object.freeze({ beats: 6, gap: 420, clack: 450, alone: Object.freeze([2600, 2300, 2000, 1800, 1600, 1400]), hold: 2200 });
/** The elephant: how long each beat waits for her, and how long its funny bit holds. */
export const HAATHI = Object.freeze({ alone: 4500, hold: 2000 });
/** Chellar: three pounces (a miss, an overshoot, the catch). */
export const CHELLAR = Object.freeze({ pounces: 3, alone: 4000, hold: 2000 });
/** Dada's glasses: three beats, each waiting this long for her. */
export const CHASHMA = Object.freeze({ beats: 3, alone: 5000, nudge: 2600, hold: 1800 });

// Where Ishan's eyes are in his pictures (fraction of the picture), how wide Dada's
// glasses sit on him (fraction of the picture's width), and their tilt in degrees.
export const ON_ISHAN = Object.freeze({
  looking: Object.freeze({ at: Object.freeze([0.405, 0.345]), w: 0.5, tilt: 7 }),
  cheer: Object.freeze({ at: Object.freeze([0.423, 0.34]), w: 0.47, tilt: 4 }),
});
// Where Dada's glasses are in his standing pictures (fraction of the picture).
const DADA_EYES = [0.52, 0.135];
// The elephant's pictures share one scale: 560 wide; walking and bowing 440 tall,
// the rest 520. Its lifted trunk tip, and the marigold it holds, in its pictures.
const CALF = Object.freeze({ w: 560, tall: 520, short: 440, tip: Object.freeze([0.938, 0.012]), flower: Object.freeze([0.884, 0.421]) });
// The floor behind the rug, where animals stand (percent of the painting's height).
const FLOOR_Y = 83.6;

/**
 * kit: as for openFunny, plus T: openFunny's helpers.
 */
export function openMore(kit) {
  const { ctx, stage, wait, soon, live, fromScene, centreOf, ms, roomWidth, T } = kit;
  const { sprite, hit, put, standAt, travel, bob, shake, fadeOut, face, picture, drawn, pose, laugh, tapOr, onRoomTouch, mark } = T;
  const restore = [];

  /** Wait for a tap on els, or `time`; a nudge once on the way. */
  const turn = (els, time, nudge, nudgeAt) => tapOr(els, time, nudge, nudgeAt);
  const floorY = () => fromScene([0, FLOOR_Y]).y;

  // ---------------------------------------------------------- garba
  async function garba(my) {
    const people = ctx.people;
    // Every dancing picture loaded before the first beat, so each clack shows at once.
    const art = SURPRISE_ART.garba;
    await Promise.all(
      [art.ba, art.baClack, art.dada, art.dadaClack, art.dizzy].map((src) => {
        const im = new Image();
        im.src = src;
        return Promise.race([im.decode?.().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
      }),
    );
    if (!live(my)) return;
    // Their dancing pictures are a little wider than their standing ones.
    stage.classList.add('mandir-garba');
    restore.push(() => stage.classList.remove('mandir-garba'));
    mark('garba:in');
    await Promise.all([pose('ba', 'dandiya'), pose('dada', 'dandiya')]);
    if (!live(my)) return;
    sfx.play('mandir_dhol');
    bob(people.ba, 0.04, 380);
    bob(people.dada, 0.04, 380);
    void ctx.say('garba');
    let asked = false;
    let wake = null;
    let locked = false;
    let lastBeat = -Infinity;
    // Any touch in the room is a beat (Ba, Dada, the floor): never two too close.
    onRoomTouch(() => {
      if (locked || asked || performance.now() - lastBeat < GARBA.gap) return;
      asked = true;
      wake?.();
    });
    let facing = 1;
    for (let i = 0; i < GARBA.beats; i++) {
      if (!asked)
        await new Promise((resolve) => {
          const t = soon(resolve, GARBA.alone[i]);
          wake = () => {
            ctx.cancel(t);
            resolve();
          };
        });
      wake = null;
      asked = false;
      if (!live(my)) return;
      lastBeat = performance.now();
      mark('garba:beat' + (i + 1));
      if (i === GARBA.beats - 1) break;
      // Clack! Both sticks together and a step; every other beat they turn about.
      locked = true;
      sfx.play('mandir_dandiya');
      sfx.play('mandir_dhol');
      ctx.poses('ba', 'dandiya-clack');
      ctx.poses('dada', 'dandiya-clack');
      bob(people.ba, 0.05, 300);
      bob(people.dada, 0.05, 300);
      // Held long enough to see (Neon, Dec 11: at 280 ms it never showed).
      await wait(GARBA.clack);
      if (!live(my)) return;
      if (i % 2 === 1) facing = -facing;
      for (const who of ['ba', 'dada']) {
        ctx.poses(who, 'dandiya');
        people[who].style.scale = facing < 0 ? '-1 1' : '';
      }
      locked = false;
    }
    if (!live(my)) return;
    // The sixth: Dada twirls, once, twice, three times... and is dizzy.
    locked = true;
    mark('garba:twirl');
    sfx.play('mandir_dandiya');
    sfx.play('whoosh');
    people.ba.style.scale = '';
    ctx.poses('ba', 'dandiya-clack');
    for (let i = 0; i < 6; i++) {
      people.dada.style.scale = i % 2 ? '1 1' : '-1 1';
      await wait(120);
      if (!live(my)) return;
    }
    people.dada.style.scale = '';
    await pose('dada', 'dizzy');
    if (!live(my)) return;
    mark('garba:dizzy');
    sfx.play('boing');
    people.dada.style.transformOrigin = '50% 100%';
    people.dada.animate?.(
      [{ rotate: '0deg' }, { rotate: '-5deg' }, { rotate: '4deg' }, { rotate: '-3deg' }, { rotate: '2deg' }, { rotate: '0deg' }],
      { duration: ms(1800), easing: 'ease-in-out' },
    );
    void pose('ba', 'clapping');
    laugh('ba');
    soon(() => live(my) && laugh('dada'), 500);
    await Promise.all([ctx.say('garba_dizzy'), wait(GARBA.hold)]);
    if (!live(my)) return;
    // Then, a happy namaste, both of them.
    ctx.poses('dada', 'namaste');
    ctx.poses('ba', 'namaste');
    sfx.play('chime');
    await wait(1300);
  }

  // ---------------------------------------------------------- the baby elephant
  async function haathi(my) {
    const art = SURPRISE_ART.haathi;
    for (const src of [art.walk, art.sniff, art.flower, art.bow]) new Image().src = src;
    const d = drawn('dada');
    const floor = floorY();
    // Its lifted trunk reaches Dada's shoulder: that sets its size (within reason).
    const target = { x: d.left + d.width * 0.3, y: d.top + d.height * 0.2 };
    const tall = Math.max(d.height * 0.55, Math.min(d.height * 0.8, (floor - target.y) / (1 - CALF.tip[1])));
    const k = tall / CALF.tall;
    const W = CALF.w * k;
    const sizeOf = (name) => [W, (name === 'walk' || name === 'bow' ? CALF.short : CALF.tall) * k];
    // Its spot: the bottom centre that puts the trunk tip at Dada's shoulder.
    const spot = { x: Math.max(W / 2, target.x - CALF.tip[0] * W + W / 2), y: floor };
    const calf = put(hit(art.walk, 'mandir-haathi', 'the baby elephant'));
    const img = picture(calf);
    let at = { x: stage.clientWidth + W * 0.6, y: floor };
    const show = (name, dir) => {
      img.src = art[name];
      const [w, h] = sizeOf(name);
      standAt(calf, at, w, h);
      face(calf, dir);
    };
    show('walk', -1);
    mark('haathi:in');
    // In it walks from Dada's side, swinging its trunk.
    const steps = img.animate?.([{ translate: '0 0' }, { translate: '0 -2%' }, { translate: '0 0' }], { duration: ms(450), iterations: 5 });
    const [w0, h0] = sizeOf('walk');
    await travel(calf, at, spot, w0, h0, 2200);
    steps?.cancel();
    at = spot;
    if (!live(my)) return;
    sfx.play('mandir_trumpet');
    void ctx.say('haathi');
    const beats = tapAnswers(3);
    const next = async (els, nudge) => {
      const how = await turn(els, HAATHI.alone, nudge, HAATHI.alone * 0.55);
      beats.take(performance.now());
      return how;
    };
    const nudge = () => {
      if (!live(my)) return;
      bob(img, 0.05, 420);
      sfx.play('mandir_trumpet');
    };

    // 1. It turns to Dada and sniffs him: Dada laughs.
    await next([calf, ctx.people.dada.parentElement], nudge);
    if (!live(my)) return;
    mark('haathi:sniff');
    // In front of Dada while its trunk reaches him; behind him when it walks by.
    calf.classList.add('is-near');
    show('sniff', 1);
    sfx.play('mandir_sniff');
    soon(() => live(my) && sfx.play('mandir_sniff'), 380);
    await pose('dada', 'laughing');
    if (!live(my)) return;
    laugh('dada');
    shake(ctx.people.dada, 2, 500);
    void ctx.say('haathi_sniff');
    await wait(HAATHI.hold);
    if (!live(my)) return;
    show('walk', 1);

    // 2. It picks up her marigold from the rug and holds it up.
    await next([calf, ctx.props.flowers], nudge);
    if (!live(my)) return;
    mark('haathi:flower');
    T.claim('flowers');
    T.claim('ganpati');
    const from = centreOf(ctx.props.flowers);
    const bloomSize = Math.max(36, W * 0.12);
    const bloom = put(sprite('assets/art/final/family-home/mandir-flower.webp', 'mandir-burst'));
    // Facing Ganpati Bappa (to our left), its marigold is at the mirrored spot.
    const [fw, fh] = sizeOf('flower');
    const held = { x: at.x - fw / 2 + (1 - CALF.flower[0]) * fw, y: at.y - fh + CALF.flower[1] * fh };
    Object.assign(bloom.style, { width: bloomSize + 'px', height: bloomSize + 'px', left: held.x - bloomSize / 2 + 'px', top: held.y - bloomSize / 2 + 'px' });
    sfx.play('pop');
    await new Promise((resolve) => {
      const a = bloom.animate?.(
        [
          { translate: `${from.x - held.x}px ${from.y - held.y}px` },
          { translate: `${(from.x - held.x) / 2}px ${(from.y - held.y) / 2 - stage.clientHeight * 0.08}px`, offset: 0.5 },
          { translate: '0 0' },
        ],
        { duration: ms(600), easing: 'ease-in-out' },
      );
      soon(resolve, 600);
      if (!a) resolve();
    });
    if (!live(my)) return;
    bloom.remove();
    show('flower', -1);
    calf.classList.remove('is-near');
    ctx.poses('dada', null);
    const line = ctx.say('haathi_flower');
    const shownAt = performance.now();

    // 3. A tap (on it or on Ganpati Bappa, at once: Neon), and the marigold goes to
    // his feet; it bows.
    await next([calf, ctx.murtis.ganpati.hit], () => {
      if (!live(my)) return;
      bob(img, 0.05, 420);
      ctx.murtis.ganpati.layer.classList.add('mandir-answer');
      soon(() => ctx.murtis.ganpati.layer.classList.remove('mandir-answer'), 700);
    });
    if (!live(my)) return;
    // Long enough to see it holding the flower up.
    const held2 = performance.now() - shownAt;
    if (held2 < 700) await wait(700 - held2);
    if (!live(my)) return;
    mark('haathi:offer');
    const feet = centreOf(ctx.murtis.ganpati.feet);
    const gift = put(sprite('assets/art/final/family-home/mandir-flower.webp', 'mandir-burst'));
    Object.assign(gift.style, { width: bloomSize + 'px', height: bloomSize + 'px', left: feet.x - bloomSize / 2 + 'px', top: feet.y - bloomSize * 0.7 + 'px' });
    show('walk', -1);
    sfx.play('mandir_petals');
    gift.animate?.(
      [
        { translate: `${held.x - feet.x}px ${held.y - feet.y + bloomSize * 0.2}px`, rotate: '0deg' },
        { translate: `${(held.x - feet.x) / 2}px ${(held.y - feet.y) / 2 - stage.clientHeight * 0.14}px`, rotate: '160deg', offset: 0.55 },
        { translate: '0 0', rotate: '340deg' },
      ],
      { duration: ms(900), easing: 'ease-in-out', fill: 'backwards' },
    );
    await wait(900);
    if (!live(my)) return;
    ctx.bless('ganpati');
    sfx.play('mandir_ganpati');
    show('bow', -1);
    void pose('ba', 'namaste');
    void pose('dada', 'namaste');
    // An eager tap never cuts "A flower for Ganpati Bappa" short.
    await Promise.race([line, wait(2600)]);
    if (!live(my)) return;
    await Promise.all([ctx.say('ganpati'), wait(1600)]);
    if (!live(my)) return;

    // Off it goes, the way it came, with a happy little toot.
    mark('haathi:out');
    ctx.poses('ba', null);
    ctx.poses('dada', null);
    show('walk', 1);
    sfx.play('mandir_trumpet');
    const out = img.animate?.([{ translate: '0 0' }, { translate: '0 -2%' }, { translate: '0 0' }], { duration: ms(450), iterations: 5 });
    await travel(calf, at, { x: stage.clientWidth + W * 0.7, y: floor }, w0, h0, 2000);
    out?.cancel();
    if (!live(my)) return;
    await fadeOut(gift, 500);
  }

  // ---------------------------------------------------------- Chellar and the marigold
  async function chellar(my) {
    const art = SURPRISE_ART.chellar;
    for (const src of [art.trot, art.crouch, art.pounce, art.roll]) new Image().src = src;
    // Her playground: the floor just behind the rug, from past the agarbatti to Dada
    // and beyond, in front of everything. The flames (diya, the aarti's little diya)
    // and the agarbatti's tips stay clear: she is never over them (Neon, Dec 11:
    // bigger, with room to run).
    const s = stage.getBoundingClientRect();
    const catW = Math.max(150, Math.min(stage.clientWidth * 0.24, roomWidth() * 0.18));
    const thali = ctx.props.thali.getBoundingClientRect();
    const sticks = stage.querySelector('.mandir-agarbatti')?.getBoundingClientRect() || thali;
    const floor = Math.min(stage.clientHeight - 8, thali.top - s.top + catW * 0.04);
    // She is behind the rug, so behind Dada too: the flower stays just short of his
    // legs, and only her overshoot takes her a little behind them (Neon, Dec 11).
    const dd = drawn('dada');
    const edgeRight = stage.clientWidth - catW * 0.6;
    const right = Math.min(edgeRight, dd.left + dd.width * 0.1);
    const beyond = Math.min(edgeRight, dd.left + dd.width * 0.4);
    let left = sticks.right - s.left + catW * 0.55;
    if (right - left < catW * 1.2) left = right - catW * 1.2;
    const size = (name) => [catW, (catW * (name === 'roll' ? 360 : name === 'trot' ? 380 : 340)) / (name === 'trot' ? 560 : 520)];
    const cat = put(hit(art.trot, 'mandir-chellar', 'Chellar'));
    const img = picture(cat);
    let at = { x: stage.clientWidth + catW, y: floor };
    const show = (name, dir) => {
      img.src = art[name];
      const [w, h] = size(name);
      standAt(cat, at, w, h);
      face(cat, dir);
    };
    // The marigold she plays with, on the floor.
    // A big target for a finger of three going on four: the flower shows at 60% of
    // it, resting on the floor.
    const bloomSize = Math.max(92, catW * 0.42);
    const toy = put(hit('assets/art/final/family-home/mandir-flower.webp', 'mandir-chellar-toy', 'a marigold for Chellar'));
    toy.style.padding = bloomSize * 0.2 + 'px';
    let ball = { x: left + (right - left) * 0.3, y: floor + bloomSize * 0.15 };
    const placeToy = (p, time = 0) => {
      const from = ball;
      ball = { x: Math.max(left, Math.min(right, p.x)), y: floor + bloomSize * 0.15 };
      standAt(toy, ball, bloomSize, bloomSize);
      if (time)
        toy.animate?.([{ translate: `${from.x - ball.x}px 0`, rotate: '0deg' }, { translate: '0 0', rotate: (ball.x < from.x ? -1 : 1) * 300 + 'deg' }], {
          duration: ms(time),
          easing: 'ease-out',
        });
    };
    placeToy(ball);
    toy.animate?.([{ opacity: 0, scale: '0.4' }, { opacity: 1, scale: '1' }], { duration: ms(350), easing: 'ease-out' });
    sfx.play('pop');
    mark('chellar:in');
    // In she trots past Dada, and crouches, eyes on the flower.
    show('trot', -1);
    const [tw, th] = size('trot');
    const start = { x: beyond, y: floor };
    await travel(cat, at, start, tw, th, 1300);
    at = start;
    if (!live(my)) return;
    show('crouch', -1);
    sfx.play('meow');
    void ctx.say('chellar');

    let busy = false;
    let asked = null;
    let wake = null;
    const ask = (why) => {
      if (busy || asked) return;
      asked = why;
      wake?.();
    };
    // She slides the flower along the floor (a drag), or taps to toss it.
    let drag = null;
    toy.style.touchAction = 'none';
    toy.addEventListener('pointerdown', (e) => {
      if (busy || !live(my)) return;
      drag = { id: e.pointerId, x: e.clientX, from: ball.x, moved: false };
      try {
        toy.setPointerCapture(e.pointerId);
      } catch {}
    });
    toy.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id || busy) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 12) drag.moved = true;
      if (drag.moved) placeToy({ x: drag.from + dx });
    });
    const letGo = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved;
      drag = null;
      if (busy) return;
      if (!moved) toss();
      ask('drag');
    };
    toy.addEventListener('pointerup', letGo);
    toy.addEventListener('pointercancel', letGo);
    // A tap on the floor near them tosses the flower there.
    onRoomTouch((e) => {
      if (busy || toy.contains(e.target) || cat.contains(e.target)) return;
      const y = e.clientY - s.top,
        x = e.clientX - s.left;
      if (Math.abs(y - floor) > catW * 0.8 || x < left - catW * 0.5 || x > right + catW * 0.5) return;
      placeToy({ x }, 420);
      sfx.play('pop');
      ask('tap');
    });
    cat.addEventListener('pointerdown', () => ask('cat'));
    function toss() {
      // Away from Chellar, somewhere she can pounce.
      const away = at.x > (left + right) / 2 ? left + (right - left) * (0.1 + Math.random() * 0.3) : right - (right - left) * (0.1 + Math.random() * 0.3);
      placeToy({ x: away }, 420);
      sfx.play('pop');
    }

    for (let n = 0; n < CHELLAR.pounces; n++) {
      if (!live(my)) return;
      mark('chellar:wait' + n);
      if (!asked)
        await new Promise((resolve) => {
          const t = soon(() => {
            // She only watches: the flower rolls by itself.
            if (!busy && !asked) {
              toss();
              asked = 'alone';
            }
            resolve();
          }, CHELLAR.alone);
          wake = () => {
            ctx.cancel(t);
            resolve();
          };
        });
      wake = null;
      asked = null;
      if (!live(my)) return;
      busy = true;
      drag = null;
      // A wiggle... and she leaps.
      const dir = ball.x < at.x ? -1 : 1;
      show('crouch', dir);
      shake(cat, 3, 360);
      await wait(380);
      if (!live(my)) return;
      mark('chellar:pounce' + (n + 1));
      const aim = { x: ball.x, y: floor };
      // The overshoot lands past it, but never off her playground.
      let over = aim.x + dir * catW * 0.55;
      if (over < left || over > beyond) over = aim.x - dir * catW * 0.55;
      const land = n === 1 ? { x: Math.max(left, Math.min(beyond, over)), y: floor } : aim;
      show('pounce', dir);
      sfx.play('whoosh');
      if (n === 0) {
        // Just as she lands, the flower skitters away: missed!
        soon(() => {
          if (!live(my)) return;
          let away = aim.x + dir * catW * 0.6;
          if (away < left || away > right) away = aim.x - dir * catW * 0.6;
          placeToy({ x: away }, 380);
          sfx.play('pop');
        }, 520);
      }
      const [pw, ph] = size('pounce');
      await travel(cat, at, land, pw, ph, 700, catW * 0.35);
      at = land;
      if (!live(my)) return;
      if (n === 0) {
        show('crouch', ball.x < at.x ? -1 : 1);
        sfx.play('meow');
        await wait(700);
      } else if (n === 1) {
        // Too far! She skids, and turns round, surprised.
        sfx.play('boing');
        show('crouch', dir);
        shake(cat, 6, 420);
        await wait(450);
        if (!live(my)) return;
        show('crouch', -dir);
        bob(img, 0.08, 380);
        await wait(900);
      } else {
        // Got it! She rolls on her back hugging it.
        mark('chellar:caught');
        toy.remove();
        show('roll', -dir);
        sfx.play('purr');
        void pose('dada', 'laughing');
        laugh('dada');
        void ctx.say('chellar_got');
      }
      if (!live(my)) return;
      if (n < CHELLAR.pounces - 1) busy = false;
    }
    // One purr more for a tap on her, then she rests.
    let purred = false;
    cat.addEventListener('pointerdown', () => {
      if (purred || !live(my)) return;
      purred = true;
      bob(img, 0.06, 380);
      sfx.play('purr');
    });
    await wait(CHELLAR.hold + 400);
    if (!live(my)) return;
    // Off she trots with it, past Dada.
    show('trot', 1);
    const [w2, h2] = size('trot');
    await travel(cat, at, { x: stage.clientWidth + catW, y: floor }, w2, h2, 1300);
  }

  // ---------------------------------------------------------- Dada's glasses
  async function chashma(my) {
    const art = SURPRISE_ART.chashma;
    for (const src of [art.looking, art.cheer, art.glasses]) new Image().src = src;
    await pose('dada', 'squint');
    if (!live(my)) return;
    const d = drawn('dada');
    const h = Math.max(110, drawn('ba').height * 0.37);
    const sizes = { looking: [(h * 392) / 524, h], cheer: [(h * 351) / 524, h] };
    // Ishan sits at Dada's feet, copying him, in his glasses.
    const seat = { x: d.left + d.width * 0.22, y: d.bottom + 2 };
    const ishan = put(hit(art.looking, 'mandir-ishan', 'Ishan'));
    const img = picture(ishan);
    let look = 'looking';
    const showIshan = (name) => {
      look = name;
      img.src = art[name];
      standAt(ishan, seat, ...sizes[name]);
    };
    showIshan('looking');
    const specs = put(sprite(art.glasses, 'mandir-chashma'));
    const specsAt = (box, at, w, tilt) => {
      const gh = (w * 96) / 240;
      Object.assign(specs.style, { width: w + 'px', height: gh + 'px', left: box.x - w / 2 + 'px', top: box.y - gh / 2 + 'px', rotate: tilt + 'deg' });
      void at;
    };
    const onIshan = (slip = 0) => {
      const r = { left: parseFloat(ishan.style.left), top: parseFloat(ishan.style.top), w: sizes[look][0], h: sizes[look][1] };
      const g = ON_ISHAN[look];
      const p = { x: r.left + r.w * g.at[0], y: r.top + r.h * (g.at[1] + slip) };
      return { p, w: r.w * g.w, tilt: g.tilt + slip * 120 };
    };
    const onDada = () => {
      const dd = drawn('dada');
      return { p: { x: dd.left + dd.width * DADA_EYES[0], y: dd.top + dd.height * DADA_EYES[1] }, w: dd.width * 0.42, tilt: 0 };
    };
    const wear = (spot) => specsAt(spot.p, null, spot.w, spot.tilt);
    wear(onIshan());
    ishan.animate?.([{ opacity: 0, translate: '0 20%' }, { opacity: 1, translate: '0 0' }], { duration: ms(420), easing: 'ease-out' });
    specs.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: ms(420) });
    sfx.play('giggle');
    mark('chashma:in');
    // Dada peers this way and that.
    // He peers away from Ishan, the wrong way, of course (Neon).
    const peer = ctx.people.dada.animate?.([{ rotate: '0deg' }, { rotate: '3.5deg' }, { rotate: '1deg' }, { rotate: '4deg' }, { rotate: '0deg' }], {
      duration: ms(1600),
      iterations: Infinity,
      easing: 'ease-in-out',
    });
    ctx.people.dada.style.transformOrigin = '50% 100%';
    sfx.play(sfx.familyCue('dada'));
    void ctx.say('chashma');
    const els = () => [ishan, ctx.people.dada.parentElement];
    const nudge = () => {
      if (!live(my)) return;
      bob(img, 0.08, 380);
      sfx.play('giggle');
    };
    /** Fly the glasses from one face to the other. */
    async function fly(from, to, time = 650) {
      wear(to);
      specs.animate?.(
        [
          { translate: `${from.p.x - to.p.x}px ${from.p.y - to.p.y}px`, scale: String(from.w / to.w) },
          { translate: `${(from.p.x - to.p.x) / 2}px ${(from.p.y - to.p.y) / 2 - stage.clientHeight * 0.1}px`, offset: 0.5 },
          { translate: '0 0', scale: '1' },
        ],
        { duration: ms(time), easing: 'ease-in-out' },
      );
      await wait(time);
    }

    // 1. A tap: they slip down Ishan's nose, and he giggles.
    await turn(els(), CHASHMA.alone, nudge, CHASHMA.nudge);
    if (!live(my)) return;
    mark('chashma:slip');
    const slipped = onIshan(0.07);
    specs.animate?.([{ translate: '0 0' }, { translate: `0 ${slipped.p.y - onIshan().p.y}px` }], { duration: ms(350), easing: 'ease-in' });
    wear(slipped);
    sfx.play('boing');
    sfx.play('giggle');
    bob(img, 0.06, 380);
    void ctx.say('chashma_ishan');
    await wait(CHASHMA.hold);
    if (!live(my)) return;

    // 2. A tap: back to Dada they fly, and Dada laughs; Ishan claps.
    await turn(els(), CHASHMA.alone, nudge, CHASHMA.nudge);
    if (!live(my)) return;
    mark('chashma:dada');
    peer?.cancel();
    sfx.play('whoosh');
    await fly(slipped, onDada());
    if (!live(my)) return;
    specs.hidden = true;
    await pose('dada', 'laughing');
    if (!live(my)) return;
    laugh('dada');
    void pose('ba', 'clapping');
    showIshan('cheer');
    sfx.play('giggle');
    void ctx.say('chashma_found');
    await wait(CHASHMA.hold);
    if (!live(my)) return;

    // 3. A tap: Dada puts them back on Ishan, and squints, laughing.
    await turn(els(), CHASHMA.alone, nudge, CHASHMA.nudge);
    if (!live(my)) return;
    mark('chashma:again');
    const onHim = onDada();
    await pose('dada', 'squint-laugh');
    if (!live(my)) return;
    specs.hidden = false;
    sfx.play('pop');
    await fly(onHim, onIshan(), 600);
    if (!live(my)) return;
    sfx.play('giggle');
    bob(img, 0.1, 400);
    laugh('dada');
    await wait(2200);
    if (!live(my)) return;

    // Ishan hands them back with a wave, and off he goes.
    mark('chashma:out');
    await fly(onIshan(), onDada(), 500);
    if (!live(my)) return;
    specs.hidden = true;
    ctx.poses('dada', null);
    ctx.poses('ba', null);
    await fadeOut(ishan, 400);
  }

  return {
    garba,
    haathi,
    chellar,
    chashma,
    /** After a surprise, or when the room closes: undo what these changed in the room. */
    reset() {
      for (const undo of restore.splice(0)) undo();
      for (const who of ['ba', 'dada']) {
        const el = ctx.people[who];
        el.style.scale = '';
        el.style.transformOrigin = '';
        el.getAnimations?.().forEach((a) => a.cancel());
      }
    },
  };
}
