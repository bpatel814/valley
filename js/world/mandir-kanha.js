// Little Kanha and the makhan: after the puja he peeks out from between Ganpati
// Bappa and Hanuman, steals the butter and hides. She watches where he goes and
// finds him. At first he walks slowly behind one of the two murtis; later he runs
// and may hide behind Ba or Dada; later still he hides and then dashes somewhere
// else while she watches. A wrong guess gets a giggle from the right place, then
// his peacock feather, so she is never stuck. Found, he makes his teasing face.

import sfx from '../audio/sfx.js';
import { MANDIR_SCENE, kanhaArt } from './mandir-scene.js';

export const KANHA_ROUNDS = 3;

/** Her hide-and-find rung from how many times she has found him. */
export function kanhaLevel(finds) {
  const n = Math.max(0, Number(finds) || 0);
  return n < 3 ? 1 : n < 9 ? 2 : 3;
}

/** Where he may hide on a rung. */
export function kanhaSpots(level) {
  return level <= 1 ? ['ganpati', 'hanuman'] : ['ganpati', 'hanuman', 'ba', 'dada'];
}

/** The next hiding place: never the same twice running, and a dash at the top rung. */
export function planHide(level, previous, random = Math.random) {
  const spots = kanhaSpots(level).filter((s) => s !== previous);
  const first = spots[Math.floor(random() * spots.length)];
  if (level < 3) return { first, final: first };
  const others = kanhaSpots(level).filter((s) => s !== first && s !== previous);
  return { first, final: others[Math.floor(random() * others.length)] };
}

const reduced = () =>
  document.documentElement.classList.contains('reduced-motion') ||
  globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * opts: stage, scene, people ({ ba, dada } picture elements), say(moment),
 * later(fn, ms), cancel(t), current(), onFound(spot) to save a find, art (makhan,
 * feather), poses(who, pose|null) to set Ba's and Dada's pictures.
 */
export function openKanha(opts) {
  const { stage, scene, people, say, later, cancel, current } = opts;
  const S = MANDIR_SCENE;
  const kanha = document.createElement('img');
  kanha.className = 'mandir-kanha';
  kanha.alt = '';
  kanha.draggable = false;
  kanha.hidden = true;
  const pot = document.createElement('img');
  pot.className = 'mandir-makhan';
  pot.src = opts.art.makhan;
  pot.alt = '';
  pot.hidden = true;
  const feather = document.createElement('img');
  feather.className = 'mandir-feather';
  feather.src = opts.art.feather;
  feather.alt = '';
  feather.hidden = true;
  const tapMe = document.createElement('button');
  tapMe.type = 'button';
  tapMe.className = 'mandir-target mandir-kanha-hit';
  tapMe.setAttribute('aria-label', 'Kanha');
  tapMe.hidden = true;
  tapMe.addEventListener('click', () => teaseAgain());
  stage.append(kanha, pot, feather, tapMe);
  for (const pose of ['peek', 'sneak', 'run', 'makhan', 'tease', 'giggle', 'flute']) new Image().src = kanhaArt(pose);

  const state = { phase: 'off', round: 0, level: 1, spot: null, last: null, misses: 0, at: null, scale: 1, timers: [] };
  let idle = 0;

  // ---------------------------------------------------------- geometry (stage px)
  function sceneRect() {
    return {
      left: parseFloat(scene.style.left) || 0,
      top: parseFloat(scene.style.top) || 0,
      width: parseFloat(scene.style.width) || stage.clientWidth,
      height: parseFloat(scene.style.height) || stage.clientHeight,
    };
  }
  function fromScene([x, y]) {
    const r = sceneRect();
    return { x: r.left + (x / 100) * r.width, y: r.top + (y / 100) * r.height };
  }
  function personFeet(who) {
    const pic = people[who];
    const s = stage.getBoundingClientRect(),
      r = pic.getBoundingClientRect();
    return { x: r.left - s.left + r.width * (who === 'ba' ? 0.52 : 0.48), y: r.bottom - s.top - r.height * 0.035 };
  }
  function spotFeet(spot, peek = false) {
    if (spot === 'ba' || spot === 'dada') return personFeet(spot);
    return fromScene(peek ? S.hides[spot].peek : S.hides[spot].hide);
  }
  function size(scale = 1) {
    const r = sceneRect();
    return { w: S.kanha.w * r.width * scale, h: S.kanha.h * r.height * scale };
  }
  /** Put his feet at a stage point; ms > 0 glides there. */
  function stand(p, { ms = 0, scale = state.scale, face = 1, layer = 'roam' } = {}) {
    state.scale = scale;
    const { w, h } = size(scale);
    const quick = !ms || reduced();
    kanha.style.transition = quick ? 'none' : `left ${ms}ms linear, top ${ms}ms linear, width ${ms}ms linear, height ${ms}ms linear`;
    Object.assign(kanha.style, {
      left: p.x - w / 2 + 'px',
      top: p.y - h * (1 - S.kanha.foot) + 'px',
      width: w + 'px',
      height: h + 'px',
    });
    kanha.style.setProperty('--face', String(face < 0 ? -1 : 1));
    // Coming out from behind a murti (or going back) is a quick blink, not a pop.
    if (kanha.dataset.layer && kanha.dataset.layer !== layer && !kanha.hidden && !reduced())
      kanha.animate?.([{ opacity: 1 }, { opacity: 0.15 }, { opacity: 1 }], { duration: 240 });
    kanha.dataset.layer = layer;
    state.at = p;
    Object.assign(tapMe.style, { left: p.x - w * 0.45 + 'px', top: p.y - h * 0.95 + 'px', width: w * 0.9 + 'px', height: h * 0.95 + 'px' });
  }
  function pose(name) {
    kanha.src = kanhaArt(name);
    kanha.dataset.pose = name;
  }
  const wait = (ms) => new Promise((resolve) => state.timers.push(later(resolve, reduced() ? Math.min(ms, 250) : ms)));

  // ---------------------------------------------------------- a round
  async function round() {
    const my = ++state.token;
    state.round++;
    state.misses = 0;
    state.nudges = 0;
    // The first round of a visit is a rung easier, to warm up.
    const level = Math.max(1, state.round === 1 ? state.level - 1 : state.level);
    const plan = planHide(level, state.last);
    stage.dataset.kanha = 'peek';
    // The butter appears on the ledge; Kanha peeks out between the murtis.
    const potBox = S.makhan;
    const a = fromScene([potBox[0], potBox[1]]),
      b = fromScene([potBox[2], potBox[3]]);
    Object.assign(pot.style, { left: a.x + 'px', top: a.y + 'px', width: b.x - a.x + 'px', height: b.y - a.y + 'px' });
    pot.hidden = false;
    sfx.play('pop');
    const from = state.last && S.hides[state.last] ? state.last : 'ganpati';
    pose('peek');
    kanha.hidden = false;
    tapMe.hidden = true;
    stand(spotFeet(from), { layer: 'hidden', face: S.hides[from].lean, scale: 1 });
    await wait(500);
    if (!live(my)) return;
    stand(spotFeet(from, true), { ms: 520, layer: 'hidden', face: S.hides[from].lean });
    sfx.play('shh');
    if (state.round === 1) say('kanha_shh');
    await wait(1500);
    if (!live(my)) return;
    // He tiptoes to the pot, grabs it and runs to his hiding place.
    pose('sneak');
    const potFeet = { x: (a.x + b.x) / 2, y: b.y - (b.y - a.y) * 0.1 };
    const potFace = potFeet.x >= state.at.x ? 1 : -1;
    stand(state.at, { layer: 'roam', face: potFace });
    stand(potFeet, { ms: 900, face: potFace, layer: 'roam' });
    await wait(950);
    if (!live(my)) return;
    pot.hidden = true;
    sfx.play('nibble');
    pose('run');
    if (level >= 2 && state.round > 1) say('kanha_watch');
    await hideAt(plan.first, level, my);
    if (!live(my)) return;
    if (plan.final !== plan.first) {
      // Top rung: a beat, then a quick dash somewhere else while she watches.
      await wait(900);
      if (!live(my)) return;
      pose('run');
      stand(state.at, { layer: 'roam', face: 1 });
      kanha.hidden = false;
      sfx.play('whoosh');
      await hideAt(plan.final, level, my, true);
      if (!live(my)) return;
    }
    state.spot = plan.final;
    state.last = plan.final;
    seek(my);
  }

  async function hideAt(spot, level, my, dash = false) {
    const ms = reduced() ? 0 : dash ? 650 : level <= 1 ? 1500 : 950;
    const target = spotFeet(spot);
    const murti = spot === 'ganpati' || spot === 'hanuman';
    // Murtis: run to the gap beside him, then step behind. People: run behind them.
    const via = murti ? spotFeet(spot, true) : target;
    const face = via.x >= state.at.x ? 1 : -1;
    stand(state.at, { layer: 'roam', face });
    stand(via, { ms, face, layer: 'roam', scale: murti ? 1 : 0.86 });
    sfx.play('whoosh');
    await wait(ms + 60);
    if (!live(my)) return;
    if (murti) {
      stand(via, { layer: 'hidden', face });
      stand(target, { ms: 380, layer: 'hidden', face, scale: 1 });
      await wait(420);
    }
    if (!live(my)) return;
    kanha.hidden = true;
  }

  function seek(my) {
    state.phase = 'seek';
    stage.dataset.kanha = 'seek';
    stage.dataset.kanhaAt = state.spot; // for the play checks; she cannot see it
    opts.poses('ba', 'looking');
    opts.poses('dada', 'looking');
    say('kanha_where');
    nudgeLater(my, 14000);
  }
  function nudgeLater(my, ms) {
    cancel(idle);
    idle = later(() => {
      if (!live(my) || state.phase !== 'seek') return;
      // His feather shows, and Ba asks again; after three asks the feather just waits.
      clue(true);
      if ((state.nudges = (state.nudges || 0) + 1) > 3) return;
      say('kanha_where');
      nudgeLater(my, 16000);
    }, ms);
  }

  /** A tap on a murti, Ba or Dada while he hides. True when it was his game's tap. */
  function claim(spot) {
    if (state.phase !== 'seek') return false;
    if (spot === state.spot) {
      void found();
      return true;
    }
    state.misses++;
    // Not there: that place answers softly, a giggle comes from where he really
    // is, and from the second try his peacock feather pokes out.
    const m = opts.murtis?.[spot];
    if (m) {
      m.layer.classList.add('mandir-answer');
      later(() => m.layer.classList.remove('mandir-answer'), 700);
    } else people[spot]?.animate?.([{ transform: 'none' }, { transform: 'rotate(-2deg)' }, { transform: 'none' }], { duration: 400 });
    later(() => sfx.play('giggle'), 350);
    clue(state.misses >= 2);
    nudgeLater(state.token, 14000);
    return true;
  }
  function clue(featherToo) {
    const spot = state.spot;
    if (!spot) return;
    stage.dataset.clue = spot;
    if (!featherToo) return;
    const p = spotFeet(spot);
    const { h } = size(1);
    const fw = h * 0.24,
      fh = h * 0.52;
    const murti = spot === 'ganpati' || spot === 'hanuman';
    const top = murti ? fromScene([0, 22.5]).y - fh * 0.62 : p.y - h * 0.95;
    Object.assign(feather.style, { left: p.x - fw / 2 + (murti ? 0 : spot === 'ba' ? h * 0.32 : -h * 0.32) + 'px', top: top + 'px', width: fw + 'px', height: fh + 'px' });
    feather.dataset.layer = murti ? 'hidden' : 'roam';
    feather.hidden = false;
    feather.animate?.([{ transform: 'translateY(40%) rotate(0)' }, { transform: 'translateY(0) rotate(-8deg)' }, { transform: 'rotate(6deg)' }, { transform: 'none' }], { duration: reduced() ? 1 : 900, easing: 'ease-out' });
  }

  async function found() {
    const my = ++state.token;
    cancel(idle);
    state.phase = 'found';
    stage.dataset.kanha = 'found';
    feather.hidden = true;
    delete stage.dataset.clue;
    opts.poses('ba', 'clapping');
    opts.poses('dada', 'laughing');
    // He hops out in front, giggling, then the teasing face she loves.
    const out = state.spot === 'ganpati' || state.spot === 'hanuman' ? spotFeet(state.spot, true) : spotFeet(state.spot);
    pose('giggle');
    kanha.hidden = false;
    stand(out, { layer: 'front', face: 1, scale: state.spot === 'ba' || state.spot === 'dada' ? 0.92 : 1 });
    hop();
    sfx.play('giggle');
    opts.onFound?.(state.spot);
    await say('kanha_found');
    if (!live(my)) return;
    // Down onto the rangoli in front of everyone, big, with the teasing face she loves.
    pose('run');
    const rest = fromScene(S.rest.at);
    stand(rest, { ms: 520, layer: 'front', face: rest.x >= state.at.x ? 1 : -1, scale: S.rest.scale });
    await wait(560);
    if (!live(my)) return;
    pose('tease');
    stand(rest, { layer: 'front', face: 1, scale: S.rest.scale * 1.4 });
    hop();
    sfx.play('mandir_flute');
    await wait(1900);
    if (!live(my)) return;
    // Then he sits with his butter.
    pose('makhan');
    stand(rest, { layer: 'front', face: 1, scale: S.rest.scale });
    pot.hidden = true;
    await wait(300);
    if (!live(my)) return;
    tapMe.hidden = false;
    say('kanha_makhan');
    sfx.play('munch');
    await wait(2600);
    if (!live(my)) return;
    opts.poses('ba', null);
    opts.poses('dada', null);
    if (state.round < KANHA_ROUNDS) {
      tapMe.hidden = true;
      return round();
    }
    settle();
  }

  function settle() {
    state.phase = 'rest';
    stage.dataset.kanha = 'rest';
    pose('flute');
    kanha.hidden = false;
    tapMe.hidden = false;
    stand(fromScene(S.rest.at), { layer: 'front', face: 1, scale: S.rest.scale });
    sfx.play('mandir_flute');
  }
  async function teaseAgain() {
    if (state.phase !== 'rest' && state.phase !== 'found') return;
    const my = state.token;
    const back = kanha.dataset.pose;
    pose('tease');
    hop();
    sfx.play('giggle');
    await wait(1300);
    if (live(my) && kanha.dataset.pose === 'tease') pose(back === 'tease' ? 'flute' : back);
  }
  function hop() {
    if (reduced()) return;
    kanha.animate?.(
      [{ translate: '0 0' }, { translate: '0 -14%', offset: 0.45 }, { translate: '0 0' }],
      { duration: 420, easing: 'ease-out' },
    );
  }

  const live = (my) => current() && state.token === my && state.phase !== 'off';

  return {
    claim,
    start({ finds = 0, returning = false } = {}) {
      if (state.phase !== 'off') return;
      state.level = kanhaLevel(finds);
      state.round = 0;
      state.token = (state.token || 0) + 1;
      state.phase = 'intro';
      stage.dataset.kanhaLevel = String(state.level);
      const go = () => {
        if (state.phase === 'intro') void round();
      };
      if (returning) later(go, 2600);
      else go();
    },
    stop() {
      state.phase = 'off';
      state.token = (state.token || 0) + 1;
      cancel(idle);
      for (const t of state.timers) cancel(t);
      state.timers = [];
      kanha.hidden = pot.hidden = feather.hidden = tapMe.hidden = true;
      delete stage.dataset.kanha;
      delete stage.dataset.clue;
    },
    get phase() {
      return state.phase;
    },
  };
}
