// Three animal visits after a puja. The floor's local units are percentages of
// one square behind the thali. The drawings keep their own aspect and the same
// ground line as the iPad turns. No props are borrowed from the puja.
import sfx from '../audio/sfx.js';
import { SURPRISE_ART } from './mandir-scene.js';

export const VISITORS = Object.freeze(['razai', 'dahaad', 'dhol']);
export const VISIT_TURN = 3700;

export function openVisitors({ ctx, soon, live, reduced, T, audio = {} }) {
  async function play(id, my) {
    const art = SURPRISE_ART[id];
    const stage = T.put(document.createElement('div'));
    stage.className = 'mandir-visit';
    const floor = document.createElement('div');
    floor.className = 'mandir-visit-floor';
    floor.dataset.story = id;
    stage.append(floor);
    // Stop a previous Kanha game before bringing anyone else into his space.
    // The puja runner returns him to the rangoli after the last surprise.
    if (ctx.kanha.phase !== 'off') ctx.kanha.stop();
    const actors = [];
    const mark = (beat) => T.mark(id + ':' + beat);
    // Each little scene starts on her tap. A single long audio file would
    // race ahead while she waits to see what the animals will do.
    const segment = n => { if (live(my)) audio.track = sfx.endingTrack?.(id + n); };
    const sound = key => { if (live(my) && !audio.track?.active) sfx.play(key, 'ending'); };
    // Keep the comic pause and the listening time even with movement switched off.
    const hold = (time) => new Promise(resolve => soon(resolve, time));
    function move(el, frames, time, easing = 'ease-in-out') {
      if (!reduced()) el.animate?.(frames, { duration: time, easing });
    }
    function actor(label, name, x, y, w, h) {
      const el = T.hit(art[name], 'mandir-visitor', label);
      floor.append(el);
      actors.push(el);
      const img = T.picture(el);
      const show = (pose, left, bottom, width, height) => {
        img.src = art[pose];
        el.dataset.pose = pose;
        Object.assign(el.style, { left: left - width / 2 + '%', bottom: bottom + '%', width: width + '%', height: height + '%' });
      };
      show(name, x, y, w, h);
      return { el, img, show };
    }
    // The only input window. Each opens after the previous action has settled.
    // tapOr removes all targets together on the FIRST contact. A resting finger,
    // a tap during the movement and auto-advance cannot queue the next beat.
    async function turn(number, lead, nudge) {
      mark('wait' + number);
      await T.tapOr(actors.filter(el => !el.hidden), VISIT_TURN, () => {
        if (!live(my)) return;
        move(lead.img, nudge || { rotate: ['0deg', '-5deg', '3deg', '0deg'] }, 540);
      }, 1850);
      segment(number);
    }
    function settle(body, strength = 0.1) {
      move(body.img, { scale: ['1', (1 + strength) + ' ' + (1 - strength), '0.98 1.03', '1'] }, 320);
    }
    function wiggle(body) {
      move(body.img, { rotate: ['0deg', '5deg', '-4deg', '3deg', '-2deg', '0deg'] }, 420);
    }
    const comeIn = () => move(floor, { opacity: [0, 1], translate: ['0 5%', '0 0'] }, 380, 'ease-out');

    // The tail quilt. A tiny tug in the wrong direction... a whole other
    // squirrel! The little one's two hands come to rest on the end of the tail.
    async function razai() {
      const big = actor('Sleepy squirrel', 'yawn', 43, 0, 56, 54);
      const baby = actor('Baby squirrel', 'baby', 86, 1, 29, 27);
      baby.el.hidden = true;
      comeIn();
      sound('stretch');
      move(big.img, { scale: ['0.94 0.79', '1 1.06', '1'] }, 840);
      await hold(880);
      await turn(1, big);
      mark('nap');
      move(big.img, { rotate: ['0deg', '14deg'], scale: ['1', '1.02 0.78'] }, 230, 'ease-in');
      sound('wool_flap');
      await hold(230);
      big.show('nap', 42, 0, 61, 42);
      settle(big);
      await hold(360);
      sound('snore');
      move(big.img, { scale: ['1', '1 1.08', '1'] }, 960);
      await hold(840);
      baby.el.hidden = false;
      sound('patter');
      move(baby.el, [
        { translate: '84% 0', opacity: 0 }, { translate: '62% -24%', opacity: 1 },
        { translate: '46% 0' }, { translate: '23% -15%' }, { translate: '0 0' },
      ], 630, 'linear');
      await hold(630);
      wiggle(baby);
      await turn(2, baby, { rotate: ['0deg', '-10deg', '0deg'] });
      mark('tug');
      // A gentle pull, then both pop upright as the tail slips free.
      sound('velvet_scritch');
      move(baby.el, { translate: ['0 0', '-16% 0', '12% 0'], rotate: ['0deg', '-7deg', '12deg'] }, 480);
      move(big.img, { scale: ['1', '1', '1.11 0.94'] }, 480);
      await hold(480);
      big.show('wake', 42, 0, 60, 54);
      sound('spring');
      move(big.el, { translate: ['0 0', '0 -14%', '0 0'] }, 390);
      move(baby.el, { translate: ['12% 0', '20% -20%', '0 0'] }, 360);
      await hold(630);
      await turn(3, baby);
      mark('tuck');
      sound('shop_hop');
      move(baby.el, [
        { translate: '0 0' }, { translate: '-44% -84%', rotate: '-12deg' },
        { translate: '-82% -102%', rotate: '-8deg' }, { translate: '-125% -59%', rotate: '0deg' },
      ], 610, 'linear');
      await hold(610);
      baby.el.hidden = true;
      big.show('cuddle', 48, 0, 65, 57);
      mark('payoff');
      settle(big, 0.06);
      sound('mwah');
      await hold(860);
      sound('snore');
      move(big.img, { scale: ['1', '1 1.055', '1', '1 1.03', '1'] }, 1920);
      await hold(1920);
    }

    // A chick gives the cub a new hairdo. It turns out to be a fine nest.
    async function dahaad() {
      const cub = actor('Lion cub', 'cub', 40, 0, 49, 55);
      const chick = actor('Little chick', 'chick', 79, 0, 29, 28);
      chick.img.style.transform = 'scaleX(-1)';
      comeIn();
      sound('patter');
      move(chick.img, { rotate: ['0deg', '-14deg', '0deg'] }, 670);
      await hold(700);
      await turn(1, cub);
      mark('puff');
      cub.show('puff', 40, 0, 50, 56);
      sound('mandir_ah2');
      move(cub.img, { scale: ['1', '1.06 1.05', '1.05 1.06'] }, 780);
      await hold(780);
      cub.show('peep', 40, 0, 49, 55);
      sound('squeak');
      settle(cub);
      move(chick.img, { rotate: ['0deg', '-20deg', '0deg'] }, 620);
      await hold(750);
      await turn(2, chick);
      mark('breath');
      move(chick.img, { scale: ['1', '1.12 0.78', '0.95 1.08'], rotate: ['0deg', '0deg', '12deg'] }, 490);
      sound('mandir_ah1');
      await hold(600);
      mark('gust');
      chick.img.style.transform = '';
      chick.show('roar', 78, 0, 35, 34);
      sound('roar');
      wiggle(chick);
      await hold(100);
      cub.show('wind', 33, 0, 61, 55);
      sound('whoosh');
      move(cub.el, { translate: ['9% 0', '-9% -6%', '-4% 0', '0 0'] }, 490, 'ease-out');
      move(cub.img, { rotate: ['0deg', '-6deg', '-2deg', '-5deg', '0deg'] }, 610);
      await hold(620);
      chick.show('chick', 79, 0, 29, 28);
      chick.img.style.transform = 'scaleX(-1)';
      settle(chick);
      void T.pose('dada', 'laughing');
      await hold(620);
      await turn(3, chick);
      mark('nest');
      // Hop onto the windswept mane. Two tiny shuffles and it springs
      // back into a cushion with the chick tucked between the cub's ears.
      sound('slide_up');
      chick.show('chick', 27, 48, 27, 25);
      move(chick.el, [
        { translate: '193% 192%' }, { translate: '148% 63%', rotate: '-15deg' },
        { translate: '96% -2%', rotate: '-8deg' }, { translate: '45% -14%' }, { translate: '0 0' },
      ], 740, 'linear');
      await hold(740);
      sound('velvet_scritch');
      settle(chick);
      wiggle(cub);
      await hold(460);
      cub.show('cub', 40, 0, 49, 55);
      chick.show('chick', 44, 49, 27, 25);
      move(chick.el, { translate: ['-63% 4%', '-26% -33%', '0 0'] }, 350, 'ease-out');
      sound('spring');
      settle(cub, 0.045);
      await hold(350);
      mark('payoff');
      settle(chick);
      await hold(420);
      sound('purr');
      move(chick.img, { rotate: ['0deg', '-14deg', '0deg'] }, 780);
      await hold(1530);
    }

    // The drummer becomes the drumstick. A light toe tap, a bounce, then
    // a tumbling drum roll. The last soft beat is from the tail, feet up.
    async function dhol() {
      const bird = actor('Little green drummer', 'step', 61, 31, 41, 39);
      const drum = actor('Play the drum', 'drum', 61, 0, 52, 41);
      bird.el.style.zIndex = '1';
      const stand = () => bird.show('step', 61, 31, 41, 39);
      const crouch = () => bird.show('squat', 61, 31, 35, 30);
      const strike = () => {
        sound('mandir_dhol');
        move(drum.img, { scale: ['1', '1.04 0.93', '0.98 1.04', '1'] }, 235);
      };
      comeIn();
      wiggle(bird);
      await hold(700);
      await turn(1, bird);
      mark('stomp');
      move(bird.img, { rotate: ['0deg', '-7deg', '8deg'] }, 270);
      await hold(270);
      crouch();
      strike();
      settle(bird);
      await hold(470);
      stand();
      wiggle(bird);
      await hold(430);
      await turn(2, drum);
      mark('bounce');
      crouch();
      strike();
      await hold(170);
      sound('spring');
      bird.show('soar', 61, 30, 39, 42);
      move(bird.el, [
        { translate: '0 0' }, { translate: '-5% -28%' }, { translate: '-8% -36%' },
        { translate: '-5% -28%' }, { translate: '0 0' },
      ], 660, 'linear');
      await hold(660);
      strike();
      crouch();
      settle(bird);
      await hold(390);
      stand();
      await hold(360);
      await turn(3, bird);
      mark('roll');
      void T.pose('dada', 'laughing');
      crouch();
      sound('patter');
      move(bird.img, { rotate: ['0deg', '-9deg', '8deg', '0deg'], scale: ['1', '1.06 0.88', '1.1 0.81'] }, 410);
      await hold(410);
      strike();
      await hold(100);
      bird.show('soar', 61, 30, 39, 42);
      sound('slide_up');
      // Tuck over the center of the belly so the head lands on the skin.
      move(bird.el, [
        { translate: '0 0', rotate: '0deg' }, { translate: '8% -46%', rotate: '22deg' },
        { translate: '14% -64%', rotate: '65deg' }, { translate: '13% -60%', rotate: '120deg' },
        { translate: '7% -38%', rotate: '166deg' }, { translate: '0 0', rotate: '180deg' },
      ].map(frame => ({ ...frame, transformOrigin: '50% 50%' })), 1060, 'linear');
      await hold(560);
      sound('fall_whistle');
      await hold(500);
      bird.show('flip', 61, 31, 41, 39);
      strike();
      settle(bird, 0.14);
      mark('payoff');
      void T.pose('ba', 'clapping');
      await hold(510);
      wiggle(bird);
      sound('squeak');
      await hold(820);
      // One last involuntary upside-down hop.
      move(bird.el, { translate: ['0 0', '0 -12%', '0 0'] }, 340);
      await hold(340);
      strike();
      settle(bird, 0.06);
      await hold(1030);
    }

    mark('in');
    // Decode only this story. A slow image must never strand the child here.
    const loaded = Object.values(art).filter(src => typeof src === 'string').map(src => {
      const img = new Image();
      img.src = src;
      return img.decode?.().catch(() => {});
    });
    await Promise.race([Promise.all(loaded), hold(700)]);
    if (!live(my)) return;
    if (id !== 'dhol') segment(0);
    await ({ razai, dahaad, dhol })[id]();
    if (!live(my)) return;
    mark('out');
    if (reduced()) floor.hidden = true;
    else floor.animate?.({ opacity: [1, 0] }, { duration: 510, fill: 'forwards' });
    await hold(520);
  }

  return Object.fromEntries(VISITORS.map(id => [id, my => play(id, my)]));
}
