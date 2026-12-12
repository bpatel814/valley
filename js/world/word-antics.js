// The word, animal and grown-up have to meet at the same point, including when
// the word is above them in portrait. Measure the actual canvas in the meadow.
// Only move it for the duration of the joke. No copies, changes to ink or saves.
export async function playWordAntic(key, { stage, animate, sound, reduced, alive }) {
  const person = stage.querySelector('.gag-person');
  const prop = stage.querySelector('.gag-move');
  const ink = stage.parentElement.querySelector('.word-alive__ink');
  const letters = ink?.querySelectorAll('canvas');
  const box = stage.getBoundingClientRect(), H = box.height;
  if (!person || !prop || !H || !alive()) return;
  stage.querySelectorAll('.word-extra').forEach(el => el.remove());
  person.style.transform = prop.style.transform = '';
  // Centre x and y, scale, turn and optional vertical squash, in stage heights.
  const centre = el => {
    const r = el.getBoundingClientRect();
    return [(r.left + r.width / 2 - box.left - box.width / 2) / H, (r.top + r.height / 2 - box.top) / H];
  };
  const home = new Map();
  function pose(el, [x, y, scale = 1, turn = 0, sy = scale]) {
    if (!home.has(el)) home.set(el, centre(el));
    const [cx, cy] = home.get(el);
    return 'translate(' + (x-cx)*H + 'px,' + (y-cy)*H + 'px) rotate(' + turn + 'deg) scale(' + scale + ',' + sy + ')';
  }
  function go(el, duration, ...points) {
    if (!alive()) return;
    const frames = [el.style.transform || 'none', ...points.map(p => pose(el, p))];
    const done = animate(el, frames.map(transform => ({ transform })), { duration, easing: 'ease-in-out' });
    el.style.transform = frames.at(-1);
    return done;
  }
  const together = (...motions) => Promise.all(motions);
  const pause = duration => animate(stage, [{}, {}], { duration });
  const cue = name => { if (!reduced && alive()) sound(name); };
  // Extra bees, candy or the tiny hat are copies of the same cropped painting.
  function extra(start) {
    const el = prop.querySelector('.gag-prop').cloneNode();
    el.classList.add('word-extra');
    Object.assign(el.style, { position: 'absolute', left: '0', top: '0',
      width: prop.offsetWidth + 'px', height: prop.offsetHeight + 'px' });
    stage.append(el);
    el.style.transform = pose(el, start);
    return el;
  }

  // Her O drops out of DOG. The pup brings it back dangling from its mouth.
  async function fetchO(o) {
    const [x, y] = centre(o), [px, py] = centre(person);
    const mouth = (cx, cy) => [cx - .05, cy + .024, .74];
    cue('squeak');
    await together(go(o, 600, [x - .11, y + .04, 1, -18], [-.41, .8, 1, -75]),
      go(person, 520, [px, py, 1, -8]), go(prop, 460, [-.07, .72, 1.32, -9]));
    cue('woof');
    await together(go(o, 420, [-.45, .64, .9, -65], mouth(-.34, .77)),
      go(prop, 420, [-.14, .52, 1.32, -15], [-.34, .77, 1.32]));
    await pause(360);
    cue('spring');
    await together(go(prop, 520, [-.19, .43, 1.32, 7], [x + .05, .14, 1.32]),
      go(o, 520, mouth(-.19, .43), mouth(x + .05, .14)));
    cue('ding');
    await together(go(o, 330, [x, y, 1.13], [x, y]), go(prop, 530, [-.06, .8, 1.4, 0, .95], [-.08, .77, 1.32]),
      go(person, 360, [px, py - .06], [px, py]));
    cue('woof');
    await go(prop, 310, [-.08, .66, 1.32, -9], [-.08, .77, 1.32]);
  }

  async function gulp(u) {
    const [x, y] = centre(u), [bx, by] = centre(person);
    cue('nibble');
    await together(go(prop, 570, [.17, .44, 1.45, -8], [.16, .52, 1.6]),
      go(u, 570, [x, y + .1, 1.1, 20], [.21, .42, .86]));
    cue('chomp');
    await together(go(u, 220, [.21, .48, 0]), go(prop, 230, [.16, .58, 1.85, 0, 1.34]));
    await pause(230);
    cue('squeak');
    await together(go(prop, 270, [.16, .42, 1.64], [.16, .56, 1.6]), go(person, 270, [bx, by, 1, 8]));
    await pause(170);
    cue('spring');
    await together(go(prop, 640, [.16, .28, 1.5, 10], [.16, .61, 1.6]),
      go(u, 640, [.19, .15, 1.2, 18], [x, y]), go(person, 580, [bx, by - .09], [bx, by]));
    cue('pop');
    await go(u, 240, [x, y, 1.25], [x, y]);
  }

  async function bus(s) {
    const [x, y] = centre(s);
    cue('beep');
    await go(prop, 610, [.46, .68, 1.12]);
    cue('squeak');
    await go(s, 480, [x, y + .08, 1, -15], [-.01, .67, 1, -12]);
    cue('beep');
    await together(go(prop, 580, [.42, .67, 1.15, -5], [.03, .72, 1.58]),
      go(s, 580, [-.02, .32, 1.1, -18], [.03, .42, 1]));
    await pause(270);
    cue('whoosh');
    await together(go(prop, 650, [.26, .63, 1.58, -4], [.34, .68, 1.58]),
      go(s, 650, [.26, .33, 1, -4], [.34, .38]));
    cue('spring');
    await together(go(s, 560, [.29, .18, 1.1, 24], [x, y]),
      go(prop, 430, [.34, .74, 1.64, 0, 1.25], [.34, .68, 1.58]));
    cue('beep');
  }

  async function bear() {
    // Big and little switch places. Dada lands between the bear's ears.
    cue('stretch');
    await together(go(prop, 360, [.21, .76, 1.2, -8, .74]), go(person, 360, [-.21, .66, 1.04, 0, .86]));
    cue('spring');
    await together(go(prop, 760, [.06, .55, 1.74, 4], [0, .63, 1.47]),
      go(person, 760, [-.24, .23, .54, -18], [-.025, .215, .4]));
    for (const x of [.13, -.05]) {
      cue('patter');
      await together(go(prop, 410, [x, .56, 1.47, 5], [x, .63, 1.47]),
        go(person, 410, [x, .145, .4, 9], [x - .025, .215, .4]));
    }
  }

  async function hat() {
    person.style.visibility = 'hidden';
    cue('meow');
    await go(prop, 580, [-.04, .68, 1.2, -10], [-.04, .68, 1.2, 10], [-.04, .68, 1.2]);
    person.style.transform = pose(person, [-.08, .68, .12]);
    person.style.visibility = '';
    const small = extra([-.08, .65, .05]);
    cue('spring');
    await together(go(prop, 670, [.19, .35, 1.1, 20], [.38, .78, 1.06, 6]),
      go(person, 670, [-.14, .51, 1.08], [-.14, .62]), go(small, 670, [-.14, .21, .75], [-.14, .32, .69]));
    cue('meow');
    await go(small, 450, [-.14, .18, .69, -8], [-.14, .32, .69, -5]);
  }

  async function lift() {
    // The little boy reaches with both hands. One bee tugs at his right hand,
    // a second takes the left and the third settles on his hair.
    const [ix, iy] = centre(person);
    const x = ix + .21, y = iy + .005;
    cue('buzz');
    await go(prop, 430, [x, y, .8]);
    cue('stretch');
    await together(go(prop, 370, [x, y - .04, .8, -15], [x, y, .8]), go(person, 370, [ix, iy - .035], [ix, iy]));
    cue('squeak');
    const bees = [[prop, x, y], [extra([ix - .4, y + .3, 0]), ix - .2, y], [extra([ix + .45, .32, 0]), ix, iy - .22]];
    await together(...bees.slice(1).map(([bee, a, b]) => go(bee, 420, [a, b, .8])));
    cue('buzz');
    await together(...bees.map(([bee, a, b]) => go(bee, 520, [a, b - .03, .8, -12], [a, b, .8, 12])));
    cue('slide_up');
    await together(...[...bees, [person, ix, iy]].map(([el, a, b]) => {
      const k = el === person ? 1 : .8;
      return go(el, 890, [a + .13, b - .18, k], [a + .18, b - .13, k]);
    }));
  }

  async function kisses() {
    const [x, y] = centre(prop), [dx, dy] = centre(person);
    await go(prop, 350, [x, y - .12]);
    cue('mwah');
    await together(go(person, 350, [dx, dy - .02, 1.04], [dx, dy]), go(prop, 350, [x, y - .095, .86], [x, y]));
    if (key === 'pig') {
      cue('oink');
      await go(prop, 480, [x + .16, y + .07, 1.7, -12]);
      await go(prop, 260, [x + .15, y - .11, 2.25, -12]);
      cue('mwah');
      await pause(205);
      cue('spring');
      await together(go(person, 600, [dx - .19, dy - .09, 1, -18], [dx - .18, dy, 1, -6]),
        go(prop, 600, [x + .23, y - .15, 2.65], [x + .22, .75, 2.3]));
    } else {
      for (const heights of [[.9], [.64, .38]]) {
        cue('pop');
        await together(...heights.flatMap(h => [-1, 1].map(side =>
          go(extra([x, y, .4]), 560, [x + .31 * side, h * .44, 1, side * 105],
            [x + .31 * side, h, 1.12, side * 170]))));
        if (heights.length === 1) {
          cue('mwah');
          await go(prop, 480, [x, y - .12], [x, y]);
        }
      }
    }
  }

  async function wind() {
    prop.parentElement.style.transition = 'none';
    prop.parentElement.style.transform = '';
    cue('whoosh');
    await go(prop, 490, [-.41, .29, 1.3, 8]);
    cue('stretch');
    await go(person, 330, [-.06, .59, 1.16, -9]);
    cue('deflate');
    await together(go(prop, 660, [-.18, .37, 1.5, -17], [.23, .51, 1.6, 24]),
      go(person, 660, [.16, .41, .96, 23], [.4, .59, 1, 12]));
    cue('patter');
    await together(go(person, 320, [.36, .53, 1, 6], [.34, .6]), go(prop, 320, [.15,.39,1.5,8], [.07,.43,1.35]));
  }

  const acts = { fetch: fetchO, gulp, bus, bear, hat, lift, pig: kisses, candy: kisses, wind };
  const letter = letters?.[{ fetch: 1, gulp: 1, bus: 2 }[key]];
  if (['fetch', 'gulp', 'bus'].includes(key) && !letter) return;
  const layer = ink?.style.zIndex;
  if (letter) ink.style.zIndex = '2';
  try { await acts[key]?.(letter); }
  finally {
    if (letter) { letter.style.transform = ''; ink.style.zIndex = layer; }
  }
}
