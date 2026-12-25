import { laughFor } from '../audio/room-sounds.js';
// Uttarayan on Dada's roof (January 2 to 31, or any day through Grown-ups > Seasons).
//
// A visit: pick a patang; fly it with her finger (the kite follows, with the wind's lag);
// steer to a neighbour's kite; when the strings cross Dada counts and she pulls on
// "Pull!" to cut it (too early only restarts the count); catch it as it tumbles down;
// it goes on Dada's kite line along the roof wall. After two to four kites she winds the
// string home with circles round the firki, gives everyone a sweet, and Dada counts
// today's kites. The line fills toward Uttarayan day and the kites get quicker as she
// gets better (js/data/uttarayan.js holds the rules).

import { PEOPLE, personPose } from '../data/people.js';
import { paintedPoses } from '../data/people-poses.js';
import { paintWayBack } from './way-back.js';
import progress from '../state/progress.js';
import db from '../state/db.js';
import settings from '../state/settings.js';
import sfx from '../audio/sfx.js';
import { dialogSpeaker, cancel as hush, useFamilyLine } from '../audio/speech.js';
import { dayKey, seasonNow, seasonPreview } from '../data/season.js';
import { kiteSound } from './kite-sounds.js';
import { GUJARATI_COLOR, KITE_GUJARATI } from '../data/kite-phrases.js';
import {
  ROOF_KEY, LEVELS, LINE_GOAL, COLORS, FALLBACK_HUE, cleanRoof, levelFor, settleKite, markDay, keptOn,
  judgePull, sweep, roofCast, todaysChoices, rivalColor, bigDay,
} from '../data/uttarayan.js';
// Her own kite and its paper load when a roof or its sky opens, not when the game starts.
let mineKit = null;
const withMine = () => import('../next/my-kite.js').then(kit => (mineKit = kit)).catch(() => null);
// And the one that carried Bear over the windy valley (js/next/draw), once she has drawn one.
let windKite = null;
const withWind = () => import('../next/draw/kite.js').then(async kit => { const kite = await kit.loadKite(); windKite = kite ? kit.kiteCanvas(kite) : null; return windKite; }).catch(() => null);
function windPaper(cls = '') { const el = node('span', 'kite-paper is-painted is-wind ' + cls), copy = windKite.cloneNode(); copy.getContext('2d').drawImage(windKite, 0, 0); el.append(copy); return el; }

const art = 'assets/art/final/';
export const patangArt = color => art + 'january/patang-' + color + '.webp';
export const kiteArt = patangArt('red');
const OLD_KITE = art + 'marks/kite.webp';
const FIRKI = art + 'january/firki.webp';
const SWEET = { ladu: art + 'january/tal-na-ladu.webp', chikki: art + 'january/chikki.webp', jalebi: art + 'january/jalebi.webp', undhiyu: art + 'january/undhiyu.webp' };
const OLD_SWEET = art + 'family-home/mandir-prasad.webp';

// The painted patangs, firki and sweets drop in by file name. Until they exist the old
// kite (hue-shifted) and the laddoo bowl stand in. One probe per picture per session.
const probes = new Map();
function hasArt(src) {
  if (!probes.has(src)) probes.set(src, new Promise(ok => {
    if (typeof Image === 'undefined') { ok(false); return; }
    const img = new Image();
    img.onload = () => ok(img.naturalWidth > 0);
    img.onerror = () => ok(false);
    img.src = src;
  }));
  return probes.get(src);
}
let painted = false;

// Poses that exist for every relative, chosen so nobody wears a birthday hat on the roof.
const LOOK = { mama: 'looking', daddy: 'looking', hiralba: 'looking', ba: 'looking', veer: 'looking', ishan: 'looking', dada: 'looking' };
// Painted for the roof (people/<id>/kite-*.webp); personPose falls back to standing without them.
const CHEER = { mama: 'kite-cheer', daddy: 'kite-cheer', hiralba: 'cheer', ba: 'kite-cheer', veer: 'kite-cheer', ishan: 'kite-cheer', dada: 'kite-cheer', rayna: 'kite-cheer' };
const CATCH = { mama: 'catching', daddy: 'catching', hiralba: 'cheer', ba: 'kite-cheer', veer: 'chasing', ishan: 'kite-cheer' };
const TALL = { mama: 29, daddy: 30, hiralba: 28, ba: 28, veer: 23, ishan: 17 };
const YUM = { mama: 'shop_mama', daddy: 'shop_daddy', hiralba: 'shop_hiralba', ba: 'shop_ba', veer: 'shop_veer', dada: 'shop_dada' };

const SKY = { left: .07, right: .93, top: .08, bottom: .58 };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const calm = () => settings.get?.().reducedMotion || document.documentElement.classList.contains('reduced-motion')
  || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function node(tag, cls) {
  const el = document.createElement(tag);
  el.className = cls;
  return el;
}
function image(src, cls = '') {
  const el = node('img', cls);
  el.src = src; el.alt = ''; el.draggable = false;
  return el;
}
function button(label, cls, click) {
  const el = node('button', cls);
  el.type = 'button'; el.setAttribute('aria-label', label);
  if (click) el.addEventListener('click', click);
  return el;
}
const paintedPose = (id, pose) => paintedPoses[id]?.includes(pose);
function place(el, x, y) { el.style.left = (x * 100) + '%'; el.style.top = (y * 100) + '%'; }

/** A patang of one colour: the painted one when present, the old kite tinted until then. */
function patang(color, cls = '') {
  const el = node('span', 'kite-paper ' + cls);
  el.dataset.color = color;
  const img = image(painted ? patangArt(color) : OLD_KITE);
  if (!painted) el.style.setProperty('--kite-hue', (FALLBACK_HUE[color] || 0) + 'deg');
  else el.classList.add('is-painted');
  el.append(img);
  return el;
}
function repaint(scope) {
  scope.querySelectorAll('.kite-paper[data-color]').forEach(el => {
    el.classList.add('is-painted');
    el.style.removeProperty('--kite-hue');
    const img = el.querySelector('img');
    if (img) img.src = patangArt(el.dataset.color);
  });
}

async function loadRoof() {
  try { return cleanRoof(await db.get('kv', ROOF_KEY)); } catch { return cleanRoof(null); }
}

// The January map's sky: one small kite for each kite on Dada's line (up to twenty),
// so what she caught on the roof is in the valley's sky too.
function distantKites(host, count, colors = []) {
  host.querySelectorAll('.kite-distant').forEach(el => el.remove());
  for (let i = 0; i < count; i++) {
    const kite = patang(colors[i] || COLORS[i % COLORS.length], 'kite-distant');
    kite.style.setProperty('--lean', ((i * 23) % 30 - 15) + 'deg');
    place(kite, (7 + (i * 33) % 87) / 100, (9 + (i * 13) % 38) / 100);
    host.append(kite);
  }
}
export function paintJanuarySky(host, date = seasonNow()) {
  const sky = node('div', 'valley-kite-sky');
  sky.setAttribute('aria-hidden', 'true');
  const festival = bigDay(date) ? 10 : 2;
  distantKites(sky, festival);
  host.append(sky);
  hasArt(patangArt('red')).then(ok => { if (!ok) return; painted = true; if (sky.isConnected) repaint(sky); });
  loadRoof().then(roof => {
    if (!sky.isConnected) return;
    const colors = roof.line.slice(-20).map(k => k.c).reverse();
    distantKites(sky, Math.min(20, colors.length + festival), colors);
    // The one she drew flies among them, bigger than the rest.
    void withMine().then(kit => kit?.loadKite() || []).then(marks => { if (!sky.isConnected || !marks.length) return; const mine = mineKit.herKite(marks, 'kite-distant is-mine'); place(mine, .3, .2); sky.append(mine); });
    void withWind().then(kite => { if (!kite || !sky.isConnected) return; const wind = windPaper('kite-distant is-mine'); place(wind, .56, .16); sky.append(wind); });
  });
  return sky;
}

// ------------------------------------------------------------------ the roof

export function openKiteRoof(root, { onClose, showAlbum, date = seasonNow() }) {
  const view = node('dialog', 'kite-rooftop');
  view.setAttribute('aria-label', 'Fly kites with Dada');
  const today = dayKey(date);
  const festival = bigDay(date);
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (view.open) fn(); }, ms); timers.add(t); return t; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers.clear(); };

  const sky = node('div', 'kite-flight-sky');
  const cord = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  cord.setAttribute('class', 'kite-cord'); cord.setAttribute('viewBox', '0 0 100 100');
  cord.setAttribute('preserveAspectRatio', 'none'); cord.setAttribute('aria-hidden', 'true');
  const path = cls => { const p = document.createElementNS(cord.namespaceURI, 'path'); p.setAttribute('class', cls); cord.append(p); return p; };
  const lineString = path('kite-line-string');
  const myString = path('kite-my-string');
  const rivalStrings = [path('kite-rival-string'), path('kite-rival-string')];
  const looseString = path('kite-loose-string');
  const hung = node('div', 'kite-hung');
  // Dada flies; Rayna holds the firki for him, as children do on Uttarayan.
  const DADA_HAND = { 'kite-flying': [.88, .22], 'kite-cheer': [.42, .08], 'kite-spool': [.92, .28] };
  let dadaPose = paintedPose('dada', 'kite-flying') ? 'kite-flying' : 'kite-spool';
  const dada = image(art + 'people/dada/' + dadaPose + '.webp', 'kite-dada');
  const rayna = image(art + 'people/rayna/' + (paintedPose('rayna', 'kite-firki') ? 'kite-firki' : 'giggle') + '.webp', 'kite-rayna');
  const family = node('div', 'kite-family');
  const mineEl = node('span', 'kite-mine');
  const rivalEls = [node('span', 'kite-rival'), node('span', 'kite-rival')];
  const ring = node('span', 'kite-ring');
  const falling = button('Catch the kite', 'kite-falling');
  const choices = node('div', 'kite-pick');
  const reel = node('div', 'kite-reel');
  const plate = button('Take a sweet', 'kite-plate');
  const end = node('div', 'kite-end');
  const home = button('Back to my valley', 'kite-home', () => view.close());
  paintWayBack(home, 'valley');
  [mineEl, ...rivalEls, ring, falling, reel, plate, end].forEach(el => { el.hidden = true; });
  view.append(sky, cord, hung, dada, rayna, family, ...rivalEls, mineEl, ring, falling, choices, reel, plate, end, home);
  const album = showAlbum?.();
  if (album) view.append(album);
  // Outside the map's own element, so the map's tap sparkles and pops stay on the map.
  (document.body || root).append(view);
  view.showModal();
  const speak = dialogSpeaker(view);

  // ---------------------------------------------------------------- state
  let roof = cleanRoof(null);
  let level = LEVELS[1];
  let phase = 'loading';
  let color = 'red';
  let herMarks = [];
  let studio = null;
  let W = 1, H = 1;
  const mine = { x: .3, y: .45, vx: 0, vy: 0, tilt: 0, jerk: 0 };
  let finger = null, fingerId = null, lastTouch = performance.now();
  let rivals = [];
  let pech = null;
  let fall = null;
  let cutThisVisit = 0;
  let wanted = null;
  let rivalSerial = 0;
  let firstWatch = true;
  let firstCatchCall = true;
  let waits = 0; // "Wait for it" is said twice in a visit at most
  let reelState = null;
  let fed = new Set();
  let sweetsTouched = () => {};
  let raf = 0;
  let saving = Promise.resolve();
  const cast = roofCast(date);
  const people = new Map();
  let hand = [.17, .71];

  // On a grown-up's pretend day the roof plays fully but keeps nothing.
  const pretend = Boolean(seasonPreview());
  function save() {
    if (pretend) return saving;
    const copy = JSON.parse(JSON.stringify(roof));
    saving = saving.then(() => db.put('kv', ROOF_KEY, copy)).catch(error => console.warn('Kite roof not saved', error));
    return saving;
  }

  // Decide before the kite goes up, so the count never waits on a lookup.
  const fallback = {
    kite_gu_ek: 'gu_count_1', kite_gu_be: 'gu_count_2', kite_gu_tran: 'gu_count_3',
    kite_gu_kai_po_che: 'kite_cut', kite_gu_jo_patang: 'kite_rival', kite_gu_khench: 'kite_pull',
    kite_gu_firki: 'kite_reel', kite_gu_tal_na_ladu: 'kite_sweets',
  };
  const recorded = new Set();
  void Promise.all(Object.keys(KITE_GUJARATI).map(async key => {
    if (await useFamilyLine(key, fallback[key])) recorded.add(key);
  }));
  function say(key) { return speak(key).catch(() => {}); }
  // One remark for a kite, and Dada's count. What she can see for herself is only explained the first time she is up here.
  const newHere = () => roof.days.length <= 1 && cutThisVisit === 0;
  function sayFamily(guKey, englishKey) {
    if (recorded.has(guKey)) return say(guKey);
    return englishKey ? say(englishKey) : Promise.resolve();
  }

  // ---------------------------------------------------------------- layout
  function measure() {
    const box = view.getBoundingClientRect();
    W = box.width || 1; H = box.height || 1;
    const d = dada.getBoundingClientRect();
    const [hx, hy] = DADA_HAND[dadaPose] || DADA_HAND['kite-spool'];
    if (d.width) hand = [(d.left - box.left + d.width * hx) / W, (d.top - box.top + d.height * hy) / H];
    drawLine();
  }
  const resize = new ResizeObserver(() => { measure(); render(); });
  dada.addEventListener('load', () => measure());
  resize.observe(view);

  function standFamily() {
    family.replaceChildren();
    people.clear();
    const span = [.36, .97];
    cast.forEach((id, i) => {
      const step = (span[1] - span[0]) / Math.max(1, cast.length);
      const x = span[0] + step * (i + .5);
      const el = button('Give ' + (PEOPLE.find(p => p.id === id)?.name || id) + ' a sweet', 'kite-relative');
      el.dataset.member = id;
      el.style.left = (x * 100) + '%';
      el.style.height = (TALL[id] || 26) + '%';
      const img = image(personPose(id, LOOK[id] || 'standing'));
      el.append(img);
      el.addEventListener('click', () => feed(id));
      family.append(el);
      people.set(id, { el, img, x });
    });
  }
  const raynaRest = () => art + 'people/rayna/' + (paintedPose('rayna', 'kite-firki') ? 'kite-firki' : 'giggle') + '.webp';
  function cheerHome(ms) {
    if (paintedPose('rayna', 'kite-cheer')) rayna.src = art + 'people/rayna/kite-cheer.webp';
    if (paintedPose('dada', 'kite-cheer')) { dadaPose = 'kite-cheer'; dada.src = art + 'people/dada/kite-cheer.webp'; }
    later(() => {
      rayna.src = raynaRest();
      dadaPose = paintedPose('dada', 'kite-flying') ? 'kite-flying' : 'kite-spool';
      dada.src = art + 'people/dada/' + dadaPose + '.webp';
    }, ms);
  }
  function pose(id, name, ms = 0) {
    const p = people.get(id);
    if (!p) return;
    p.img.src = personPose(id, name);
    if (ms) later(() => { p.img.src = personPose(id, LOOK[id] || 'standing'); }, ms);
  }

  // Dada's kite line along the top of the roof wall.
  function slot(i, n = Math.max(roof.line.length, LINE_GOAL)) {
    const left = .30, right = .985;
    const per = n <= LINE_GOAL ? (right - left) / LINE_GOAL : (right - left) / n;
    const x = left + per * (i + .5);
    const sag = Math.sin(Math.PI * (x - left) / (right - left)) * .018;
    return [x, .705 + sag];
  }
  function drawLine() {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const x = .30 + (.985 - .30) * i / 24;
      pts.push([x * 100, (.705 + Math.sin(Math.PI * i / 24) * .018) * 100 - 2.2]);
    }
    lineString.setAttribute('d', pts.map(([a, b], i) => (i ? 'L' : 'M') + a.toFixed(2) + ' ' + b.toFixed(2)).join(' '));
  }
  function hangLine(wiggleLast = false) {
    hung.replaceChildren();
    const n = Math.max(roof.line.length, LINE_GOAL);
    roof.line.forEach((k, i) => {
      const el = patang(k.c, 'kite-hung-one');
      const [x, y] = slot(i, n);
      place(el, x, y);
      el.style.setProperty('--lean', ((i * 37) % 16 - 8) + 'deg');
      el.dataset.day = k.day;
      hung.append(el);
    });
    if (wiggleLast) hung.lastElementChild?.classList.add('is-new');
  }

  // ---------------------------------------------------------------- drawing
  function stringPath(from, to, sag) {
    const [ax, ay] = from, [bx, by] = to;
    const mx = (ax + bx) / 2, my = Math.max(ay, by) + sag;
    return 'M ' + (ax * 100).toFixed(2) + ' ' + (ay * 100).toFixed(2) + ' Q ' + (mx * 100).toFixed(2) + ' ' + (my * 100).toFixed(2) + ' ' + (bx * 100).toFixed(2) + ' ' + (by * 100).toFixed(2);
  }
  function render() {
    if (!mineEl.hidden) {
      place(mineEl, mine.x, mine.y);
      mineEl.style.setProperty('--tilt', mine.tilt.toFixed(1) + 'deg');
      myString.setAttribute('d', stringPath(hand, [mine.x, mine.y + (painted ? .015 : .05)], pech ? .02 : .12));
    } else myString.setAttribute('d', '');
    rivalEls.forEach((el, i) => {
      const r = rivals[i];
      if (!r || r.gone) { el.hidden = true; rivalStrings[i].setAttribute('d', ''); return; }
      el.hidden = false;
      place(el, r.x, r.y);
      el.style.setProperty('--tilt', (r.tilt || 0).toFixed(1) + 'deg');
      rivalStrings[i].setAttribute('d', stringPath([r.x, r.y + (painted ? .012 : .045)], [1.08, .66], .06));
    });
    if (pech) place(ring, (mine.x + pech.rival.x) / 2, (mine.y + pech.rival.y) / 2 + .02);
    if (fall) {
      place(falling, fall.x, fall.y);
      falling.style.setProperty('--tilt', fall.tilt.toFixed(1) + 'deg');
      looseString.setAttribute('d', 'M ' + (fall.x * 100).toFixed(2) + ' ' + ((fall.y + .05) * 100).toFixed(2) + ' q 2 6 -1 12 t 1 10');
    } else looseString.setAttribute('d', '');
  }

  // ---------------------------------------------------------------- the loop
  let last = performance.now();
  // The loop runs only while something is in the sky, and sleeps on the ground.
  const idle = () => mineEl.hidden && !fall && !rivals.some(r => !r.gone);
  function wake() {
    if (raf || !view.open) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    raf = 0;
    if (!view.open) return;
    if (idle()) { render(); return; }
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    stepMine(dt, now);
    stepRivals(dt, now);
    stepFall(dt, now);
    render();
    raf = requestAnimationFrame(frame);
  }

  function stepMine(dt, now) {
    if (mineEl.hidden || phase === 'reel') return;
    const px = mine.x * W, py = mine.y * H;
    let ax, ay;
    if (pech) {
      const r = pech.rival;
      const cx = ((mine.x + r.x) / 2) * W - 34, cy = ((mine.y + r.y) / 2) * H + 6;
      const wob = calm() ? 0 : Math.sin(now / 120) * (pech.shake > now ? 16 : 4);
      ax = 40 * (cx + wob - px) - 10 * mine.vx;
      ay = 40 * (cy - py) - 10 * mine.vy;
    } else if (finger && (phase === 'fly' || phase === 'pick')) {
      ax = 22 * (finger[0] - px) - 8.5 * mine.vx;
      ay = 22 * (finger[1] - py) - 8.5 * mine.vy;
    } else {
      // No finger: the wind holds it up and nudges it along. It never falls.
      const bob = calm() ? 0 : Math.sin(now / 900) * 22;
      ax = 2.2 * (Math.min(px + 40, SKY.right * W) - px) - 2.4 * mine.vx;
      ay = 3 * (clamp(py, SKY.top * H, .42 * H) + bob - py) - 2.4 * mine.vy;
    }
    if (mine.jerk > now) ay -= 2600;
    mine.vx = clamp(mine.vx + ax * dt, -1500, 1500);
    mine.vy = clamp(mine.vy + ay * dt, -1500, 1500);
    mine.x = clamp((px + mine.vx * dt) / W, SKY.left, SKY.right);
    mine.y = clamp((py + mine.vy * dt) / H, SKY.top, SKY.bottom);
    const lean = calm() ? 0 : Math.sin(now / 700) * 4;
    mine.tilt = clamp(mine.vx * .025, -24, 24) + lean;
  }

  function stepRivals(dt, now) {
    for (const r of rivals) {
      if (r.locked && !r.gone) {
        // A crossing at the edge of the sky drifts in, so the ring is never cut off.
        r.x += (clamp(r.x, .28, .8) - r.x) * Math.min(1, dt * 1.6);
        r.y += (clamp(r.y, .16, .5) - r.y) * Math.min(1, dt * 1.6);
      }
      if (r.gone || r.locked) continue;
      const speed = level.speed / 100 * W * (r.slipping ? 2.4 : 1);
      let tx, ty;
      if (r.slipping) { tx = 1.12; ty = .12; }
      else if (r.homing()) { tx = mine.x; ty = mine.y - .02; }
      else { [tx, ty] = r.wander; }
      const dx = (tx - r.x) * W, dy = (ty - r.y) * H, d = Math.hypot(dx, dy);
      if (d > 1) {
        const step = Math.min(d, speed * dt);
        r.x += dx / d * step / W;
        r.y += dy / d * step / H;
      }
      if (!r.slipping && !r.homing() && d < 18) r.wander = wanderPoint();
      r.tilt = calm() ? 0 : Math.sin(now / 500 + r.phase) * 10;
      if (r.slipping && r.x > 1.06) {
        r.slipping = false; r.gone = true;
        later(() => { r.gone = false; r.x = 1.06; r.y = .2 + Math.random() * .2; r.born = performance.now() - level.homeAfter; r.wander = wanderPoint(); }, r.returnIn || 1800);
      }
      if (phase === 'fly' && !r.slipping && !mineEl.hidden) {
        const near = Math.hypot((mine.x - r.x) * W, (mine.y - r.y) * H);
        if (near < level.reach * Math.min(W, H) * (r.misses ? 1.2 : 1)) touchRival(r);
      }
    }
  }
  const wanderPoint = () => [.34 + Math.random() * .52, .12 + Math.random() * .36];

  function makeRival(c, i) {
    const r = {
      i, color: c, x: 1.06, y: .16 + Math.random() * .24, tilt: 0, phase: Math.random() * 6,
      wander: wanderPoint(), born: performance.now(), misses: 0, slipping: false, gone: false, locked: false,
    };
    r.homing = () => (!wanted || wanted === r.color) && (performance.now() - r.born > (r.misses ? 0 : level.homeAfter) || performance.now() - lastTouch > 6000);
    rivalEls[i].replaceChildren(patang(c));
    rivalEls[i].dataset.color = c;
    return r;
  }

  // ---------------------------------------------------------------- a visit
  function begin(first) {
    clearTimers();
    phase = 'pick';
    view.dataset.phase = 'pick';
    level = LEVELS[levelFor(roof, painted)];
    cutThisVisit = 0; rivals = []; pech = null; fall = null; reelState = null; fed = new Set(); wanted = null;
    mineEl.hidden = true; ring.hidden = true; falling.hidden = true; reel.hidden = true; plate.hidden = true; end.hidden = true;
    rayna.src = raynaRest();
    choices.replaceChildren();
    const picks = windKite ? todaysChoices(date).slice(0, 2) : todaysChoices(date);
    picks.forEach((c, i) => {
      const b = button('Fly the ' + c + ' kite', 'kite-choice', () => launch(c, b));
      b.append(patang(c));
      b.style.setProperty('--i', i);
      choices.append(b);
    });
    if (windKite) {
      const wind = button('Fly the kite from the windy hill', 'kite-choice kite-choice--wind', () => launch('wind', wind));
      wind.append(windPaper()); wind.style.setProperty('--i', picks.length); choices.append(wind);
    }
    // A white one she draws on herself. Once drawn it is hers, and it waits for her here.
    if (mineKit) {
      const own = button(herMarks.length ? 'Fly the kite I drew' : 'Draw my own kite', 'kite-choice kite-choice--hers', () => drawOwn(own));
      own.append(mineKit.herKite(herMarks), node('span', 'kite-pencil'));
      own.style.setProperty('--i', choices.children.length);
      choices.append(own);
    }
    choices.hidden = false;
    const opener = first && festival ? 'kite_big_day' : first && !roof.days.length ? 'kite_first' : first && !roof.days.includes(today) ? 'kite_hello' : 'kite_pick';
    const visit = ++pickVisit;
    const stillChoosing = () => view.open && phase === 'pick' && !studio && visit === pickVisit;
    void say(opener).then(() => {
      if (opener === 'kite_pick' || !stillChoosing()) return;
      later(() => { if (stillChoosing()) void say('kite_pick'); }, 1100);
    });
    // The invitation is spoken once (above); after that the kites only sway.
    let nudged = 0;
    later(function nudge() {
      if (phase !== 'pick') return;
      if (studio) { later(nudge, 9000); return; } // she is drawing: nobody hurries her
      choices.classList.remove('is-nudged'); void choices.offsetWidth; choices.classList.add('is-nudged');
      nudged += 1;
      if (nudged < 5) later(nudge, 9000 * nudged);
    }, 7600);
  }

  function drawOwn() {
    if (phase !== 'pick' || studio) return;
    choices.hidden = true;
    hush();
    sfx.play('sparkle');
    studio = mineKit.openKitePaper(view, { marks: herMarks, onFly: (marks, sheet) => {
      const from = { getBoundingClientRect: () => box };
      const box = sheet.isConnected ? sheet.getBoundingClientRect() : { left: W * .42, top: H * .3, width: W * .16, height: H * .2 };
      studio = null; herMarks = marks;
      launch('mine', from);
    } });
  }

  function launch(c, from) {
    if (phase !== 'pick') return;
    hush();
    color = c;
    const fb = from.getBoundingClientRect(), box = view.getBoundingClientRect();
    mine.x = (fb.left - box.left + fb.width / 2) / W;
    mine.y = (fb.top - box.top + fb.height / 2) / H;
    mine.vx = 0; mine.vy = -300;
    mineEl.replaceChildren(c === 'mine' ? mineKit.herKite(herMarks) : c === 'wind' ? windPaper() : patang(c));
    mineEl.hidden = false;
    choices.hidden = true;
    phase = 'fly';
    view.dataset.phase = 'fly';
    wake();
    sfx.play('whoosh');
    roof = markDay(roof, today);
    void save();
    if (roof.days.length <= 1 && cutThisVisit === 0) void say('kite_up');
    later(nextRival, roof.days.length <= 1 ? 3200 : 1400);
  }

  function nextRival() {
    if (!view.open || phase !== 'fly') return;
    pech = null;
    const n = level.rivals === 2 && painted ? 2 : 1;
    const used = new Set([color]);
    rivals = [];
    for (let i = 0; i < n; i++) {
      let c = rivalColor(color, rivalSerial++);
      while (used.has(c)) c = rivalColor(color, rivalSerial++);
      used.add(c);
      rivals.push(makeRival(c, i));
    }
    wanted = n === 2 ? rivals[Math.floor(Math.random() * 2)].color : null;
    wake();
    if (wanted) void (recorded.has(GUJARATI_COLOR[wanted]) ? say(GUJARATI_COLOR[wanted]).then(() => say('kite_find_' + wanted)) : say('kite_find_' + wanted));
    else if (!cutThisVisit) void sayFamily('kite_gu_jo_patang', 'kite_rival');
  }

  function touchRival(r) {
    if (wanted && r.color !== wanted) {
      r.slipping = true; r.returnIn = 2600;
      kiteSound('slip');
      void say('kite_not_that');
      return;
    }
    startPech(r);
  }

  // ---------------------------------------------------------------- the pech: timing
  function startPech(r) {
    phase = 'pech';
    view.dataset.phase = 'pech';
    r.locked = true;
    for (const other of rivals) if (other !== r && !other.gone) { other.slipping = true; other.returnIn = 99999; }
    pech = { rival: r, early: 0, pullAt: null, shake: 0, aloud: level.count === 'aloud' || r.misses >= 2, window: level.window * (r.misses ? 1.4 : 1), first: true };
    ring.hidden = false;
    ring.className = 'kite-ring';
    kiteSound('rub');
    count();
  }

  function count() {
    if (!pech) return;
    const p = pech;
    p.pullAt = null;
    ring.className = 'kite-ring';
    ring.style.setProperty('--ring', '1');
    const shine = () => {
      if (pech !== p) return;
      p.pullAt = performance.now();
      ring.className = 'kite-ring is-shining';
      ring.style.setProperty('--ring', '.34');
      kiteSound('shine');
      void sayFamily('kite_gu_khench', 'kite_pull');
      later(() => { if (pech === p && p.pullAt != null) missed(); }, p.window + 160);
    };
    if (p.aloud) {
      const beat = (level.beat || 750) * (p.early >= 3 ? 1.25 : 1);
      const first = p.first;
      p.first = false;
      const words = [['kite_gu_ek', 'gu_count_1'], ['kite_gu_be', 'gu_count_2'], ['kite_gu_tran', 'gu_count_3']];
      // Each word is heard to its end before the next, and the ring closes with it. A slow
      // clip only makes the count slower: the ring, the tick, the word and "Pull!" stay
      // together. With the voice off the beat keeps the time. An early pull clears the
      // timers, which leaves this round unfinished; count() then starts a new one.
      const round = p.round = (p.round || 0) + 1;
      const still = () => pech === p && p.round === round;
      const pause = ms => new Promise(done => later(done, ms));
      const heard = (said, least, most) => Promise.all([pause(least), Promise.race([said, pause(most)])]);
      void (async () => {
        await (first && newHere() ? heard(say('kite_get_ready'), 950, 2400) : pause(first ? 900 : 450));
        for (const [i, [gu, en]] of words.entries()) {
          if (!still()) return;
          kiteSound('tick');
          ring.style.setProperty('--ring', String(1 - .22 * (i + 1)));
          await heard(sayFamily(gu, en), beat, 1700);
        }
        if (still()) shine();
      })();
    } else {
      if (p.first && firstWatch) { firstWatch = false; void say('kite_watch'); }
      const lead = p.first ? 2200 : 500;
      p.first = false;
      const hold = 1300 + Math.random() * 1300;
      later(() => {
        if (pech !== p) return;
        ring.classList.add('is-closing');
        ring.style.setProperty('--close', hold + 'ms');
        ring.style.setProperty('--ring', '.34');
      }, lead);
      later(shine, lead + hold);
    }
  }

  function press(now) {
    const p = pech;
    if (!p || p.dadaPulls) return;
    const result = judgePull(now, p.pullAt, p.window);
    if (result === 'cut') { cut(p.early <= 1 && p.rival.misses === 0 ? 'clean' : 'self'); return; }
    if (result === 'early') {
      if (p.pullAt == null && performance.now() - (p.lastEarly || 0) < 600) return;  // one wobble per burst of taps
      p.early += 1;
      p.lastEarly = performance.now();
      p.shake = now + 500;
      kiteSound('rub');
      clearTimers();
      if (p.early >= 12) { p.dadaPulls = true; ring.hidden = true; void say('kite_dada_pull'); later(() => cut('dada'), 1400); return; }
      if ((p.early === 1 || p.early === 4) && waits < 2) { waits += 1; void say('kite_wait'); }
      if (p.early >= 3) p.aloud = true;
      later(count, 900);
    }
  }

  function missed() {
    const p = pech;
    if (!p) return;
    const r = p.rival;
    r.misses += 1;
    ring.hidden = true;
    if (r.misses >= 3) {
      p.dadaPulls = true;
      void say('kite_dada_pull');
      later(() => cut('dada'), 1200);
      return;
    }
    pech = null;
    r.locked = false; r.slipping = true; r.returnIn = 1600;
    phase = 'fly';
    view.dataset.phase = 'fly';
    kiteSound('slip');
    void say('kite_away');
  }

  // ---------------------------------------------------------------- the cut and the catch
  function cut(how) {
    const p = pech;
    if (!p || phase !== 'pech') return;
    clearTimers();
    phase = 'cut';
    view.dataset.phase = 'cut';
    const r = p.rival;
    ring.hidden = true;
    mine.jerk = performance.now() + 140;
    kiteSound('tug');
    later(() => kiteSound('snap'), 110);
    r.gone = true;
    rivals.forEach(o => { if (o !== r) { o.slipping = true; o.returnIn = 99999; } });
    pech = null;
    for (const id of cast) pose(id, CHEER[id] || 'looking', 1800);
    cheerHome(1800);
    later(() => sfx.play('cheer'), 260);
    // The kite tumbles toward whoever is nearest on the roof.
    const catcher = cast.filter(id => people.has(id)).sort((a, b) => Math.abs(people.get(a).x - r.x) - Math.abs(people.get(b).x - r.x))[0];
    const to = catcher ? [people.get(catcher).x, 1 - (TALL[catcher] || 26) / 100 * .78] : [.6, .8];
    fall = { color: r.color, how, x: r.x, y: r.y, from: [r.x, r.y], to, start: performance.now() + 500, dur: levelFor(roof, painted) === 1 ? 4600 : 3800, tilt: 0, catcher, done: false };
    falling.replaceChildren(patang(r.color));
    falling.hidden = false;
    wake();
    const thisKite = fall;
    const offerCatch = firstCatchCall && newHere();
    if (offerCatch) firstCatchCall = false;
    // Give a family shout its whole breath. A long take can outlast the fall.
    thisKite.shouting = true;
    later(async () => {
      await sayFamily('kite_gu_kai_po_che', how === 'dada' || cutThisVisit ? null : 'kite_cut');
      thisKite.shouting = false;
      if (!offerCatch || !view.open || fall !== thisKite || thisKite.done) return;
      later(() => {
        if (phase === 'cut' && fall === thisKite && !fall.done &&
            performance.now() + 1100 < fall.start + fall.dur) void say('kite_catch');
      }, Math.max(180, thisKite.start + 1000 - performance.now()));
    }, 200);
  }

  function stepFall(dt, now) {
    if (!fall || fall.done) return;
    const t = clamp((now - fall.start) / fall.dur, 0, 1);
    const sway = calm() ? 0 : Math.sin(t * Math.PI * 3) * .06 * (1 - t);
    fall.x = fall.from[0] + (fall.to[0] - fall.from[0]) * t + sway;
    fall.y = fall.from[1] + (fall.to[1] - fall.from[1]) * (t * t * .4 + t * .6);
    fall.tilt = calm() ? 0 : Math.sin(now / 260) * 34;
    if (t >= 1) landed(false);
  }

  function catchFalling() {
    if (fall && !fall.done && phase === 'cut') landed(true);
  }

  function landed(byHer) {
    const f = fall;
    if (!f || f.done) return;
    f.done = true;
    kiteSound('catch');
    if (byHer) {
      if (!f.shouting && cutThisVisit === 1) void say('kite_caught');
      sfx.play('sparkle');
      cheerHome(1600);
    } else if (f.catcher) {
      pose(f.catcher, CATCH[f.catcher] || 'looking', 1400);
      if (!f.shouting && cutThisVisit) void say('kite_caught_' + f.catcher);
    }
    // Fly to the next peg on the line.
    const index = roof.line.length;
    const [sx, sy] = slot(index, Math.max(index + 1, LINE_GOAL));
    const from = [f.x, f.y];
    const t0 = performance.now();
    const fly = now => {
      const t = clamp((now - t0) / 900, 0, 1);
      const e = 1 - (1 - t) * (1 - t);
      place(falling, from[0] + (sx - from[0]) * e, from[1] + (sy - from[1]) * e - Math.sin(Math.PI * t) * .08);
      falling.style.setProperty('--shrink', String(1 - .62 * e));
      if (t < 1 && view.open) requestAnimationFrame(fly);
      else settle(f, byHer);
    };
    later(() => requestAnimationFrame(fly), byHer ? 350 : 900);
  }

  function settle(f, byHer) {
    fall = null;
    falling.hidden = true;
    falling.style.removeProperty('--shrink');
    const firstEver = roof.line.length === 0;
    const { roof: next, change } = settleKite(roof, { color: f.color, day: today, how: f.how, caught: byHer }, painted);
    roof = next;
    void save();
    hangLine(true);
    kiteSound('peg');
    cutThisVisit += 1;
    const visitKites = LEVELS[levelFor(roof, painted)].kites + (festival ? 1 : 0);
    level = LEVELS[levelFor(roof, painted)];
    let wait = 1300;
    if (firstEver) { later(() => { if (!f.shouting) void say('kite_line'); }, 500); wait += 1900; }
    if (change === 1) { later(() => say('kite_faster'), wait); wait += 3200; }
    phase = 'fly';
    view.dataset.phase = 'fly';
    rivals = [];
    if (cutThisVisit >= visitKites) later(startReel, wait + 300);
    else later(nextRival, wait + 400);
  }

  // ---------------------------------------------------------------- winding the firki: circles
  async function startReel() {
    phase = 'reel';
    view.dataset.phase = 'reel';
    finger = null;
    const turns = level.turns;
    const firki = await hasArt(FIRKI);
    if (!view.open) return;
    reel.replaceChildren();
    const guide = node('span', 'kite-reel-guide');
    guide.append(node('i', 'kite-reel-dot'));
    reel.append(guide);
    let spin = null;
    if (firki) { spin = image(FIRKI, 'kite-reel-firki'); reel.append(spin); reel.classList.add('has-firki'); }
    else reel.classList.remove('has-firki');
    reel.hidden = false;
    const r = reel.getBoundingClientRect(), box = view.getBoundingClientRect();
    reelState = {
      center: [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2],
      total: turns * Math.PI * 2, wound: 0, ticks: 0, prev: null, from: [mine.x, mine.y], spin, idle: performance.now(), helped: false,
    };
    void sayFamily('kite_gu_firki', 'kite_reel');
    later(function idleCheck() {
      const s = reelState;
      if (!s || phase !== 'reel') return;
      const quiet = performance.now() - s.idle;
      if (quiet > 15000) { dadaWinds(); return; }
      if (quiet > 7000 && !s.helped) { s.helped = true; reel.classList.add('is-hinting'); void say('kite_reel_help'); }
      later(idleCheck, 1000);
    }, 1000);
  }
  function wind(point) {
    const s = reelState;
    if (!s || phase !== 'reel') return;
    if (s.prev) {
      const d = sweep(s.center, s.prev, point, { near: 14, far: Math.max(W, H) * .42 });
      if (d) {
        s.wound = s.wound + d;
        s.idle = performance.now();
        const done = Math.min(1, Math.abs(s.wound) / s.total);
        const ticks = Math.floor(Math.abs(s.wound) / (Math.PI / 2));
        if (ticks > s.ticks) { s.ticks = ticks; kiteSound('reel'); }
        if (s.spin) s.spin.style.transform = 'rotate(' + (s.wound * 180 / Math.PI).toFixed(0) + 'deg)';
        reelKite(done);
        if (done >= 1) reeled(false);
      }
    }
    s.prev = point;
  }
  function reelKite(done) {
    const s = reelState;
    mine.x = s.from[0] + (hand[0] - s.from[0]) * done;
    mine.y = s.from[1] + (hand[1] - .06 - s.from[1]) * done;
    mine.tilt = (1 - done) * mine.tilt;
  }
  function dadaWinds() {
    const s = reelState;
    if (!s) return;
    void say('kite_reel_dada');
    const start = Math.min(1, Math.abs(s.wound) / s.total), t0 = performance.now();
    const go = now => {
      if (reelState !== s || !view.open) return;
      const t = clamp((now - t0) / 2200, 0, 1);
      const done = start + (1 - start) * t;
      if (s.spin) s.spin.style.transform = 'rotate(' + (done * s.total * 180 / Math.PI).toFixed(0) + 'deg)';
      if (Math.floor(done * 12) > s.ticks) { s.ticks = Math.floor(done * 12); kiteSound('reel'); }
      reelKite(done);
      if (t < 1) requestAnimationFrame(go); else reeled(true);
    };
    requestAnimationFrame(go);
  }
  function reeled() {
    if (!reelState) return;
    reelState = null;
    reel.hidden = true;
    reel.classList.remove('is-hinting');
    mineEl.hidden = true;
    sfx.play('success');
    void say('kite_home');
    void progress.recordPlay('kite', 'Uttarayan with Dada', 'kite-' + today + '-' + roof.line.length).catch(() => {});
    later(sweets, 2000);
  }

  // ---------------------------------------------------------------- sweets, then count
  async function sweets() {
    phase = 'sweets';
    view.dataset.phase = 'sweets';
    const big = festival && await hasArt(SWEET.undhiyu) && await hasArt(SWEET.jalebi);
    const chikki = date.getDate() % 2 === 1 && await hasArt(SWEET.chikki);
    const ladu = !chikki && await hasArt(SWEET.ladu);
    if (!view.open) return;
    plate.replaceChildren(image(big ? SWEET.jalebi : chikki ? SWEET.chikki : ladu ? SWEET.ladu : OLD_SWEET));
    if (big) plate.append(image(SWEET.undhiyu, 'kite-plate-second'));
    plate.hidden = false;
    fed = new Set();
    void (big ? say('kite_sweets_big') : chikki ? say('kite_sweets_chikki') : sayFamily('kite_gu_tal_na_ladu', 'kite_sweets'));
    let quietSince = performance.now();
    const check = () => {
      if (phase !== 'sweets') return;
      const everyone = [...people.keys()].every(id => fed.has(id));
      if (everyone && fed.has('rayna')) { later(counting, 1400); return; }
      if (fed.size && performance.now() - quietSince > 14000) { counting(); return; }
      if (!fed.size && performance.now() - quietSince > 22000) { counting(); return; }
      later(check, 700);
    };
    sweetsTouched = () => { quietSince = performance.now(); };
    later(check, 700);
  }
  function feed(id) {
    if (phase !== 'sweets' || fed.has(id)) {
      if (phase !== 'sweets') sfx.play(laughFor(id));
      return;
    }
    fed.add(id);
    sweetsTouched();
    tossSweet(people.get(id)?.el || rayna);
    later(() => {
      sfx.play('munch');
      pose(id, 'tasting', 2200);
      if (YUM[id]) void say(YUM[id]); else sfx.play(laughFor(id));
    }, 450);
  }
  function tossSweet(to) {
    const src = plate.querySelector('img')?.src;
    if (!src) return;
    const bit = image(src, 'kite-sweet-bit');
    const a = plate.getBoundingClientRect(), b = to.getBoundingClientRect(), box = view.getBoundingClientRect();
    bit.style.left = (a.left - box.left + a.width / 2) + 'px';
    bit.style.top = (a.top - box.top + a.height / 3) + 'px';
    view.append(bit);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height * .25 - (a.top + a.height / 3);
    const anim = bit.animate?.([{ transform: 'translate(-50%,-50%)' }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.6)`, opacity: .9 }], { duration: calm() ? 1 : 420, easing: 'ease-in' });
    if (anim) anim.onfinish = () => bit.remove(); else bit.remove();
  }
  plate.addEventListener('click', () => {
    if (phase !== 'sweets') return;
    if (!fed.has('rayna')) {
      fed.add('rayna');
      sweetsTouched();
      sfx.play('munch');
      later(() => sfx.play('laugh_rayna'), 400);
      rayna.animate?.([{ transform: 'none' }, { transform: 'translateY(-6%)' }, { transform: 'none' }], { duration: 420 });
    } else {
      const next = [...people.keys()].find(id => !fed.has(id));
      if (next) feed(next);
    }
  });

  function counting() {
    if (phase === 'count' || phase === 'done') return;
    phase = 'count';
    view.dataset.phase = 'count';
    plate.hidden = true;
    const todays = [...hung.children].filter(el => el.dataset.day === today);
    const n = Math.min(10, todays.length);
    const pause = ms => new Promise(done => later(done, ms));
    const heard = (said, least, most) => Promise.all([pause(least), Promise.race([said, pause(most)])]);
    const full = roof.line.length >= LINE_GOAL && roof.line.length - keptOn(roof, today) < LINE_GOAL;
    void (async () => {
      await heard(say('kite_count'), 1500, 3200);
      for (let i = 0; i < n; i++) {
        const el = todays[i];
        el.classList.remove('is-counted'); void el.offsetWidth; el.classList.add('is-counted');
        kiteSound('peg');
        await heard(say('digit_' + (i + 1)), 820, 1700);
      }
      await pause(300);
      if (full) { sfx.play('cheer'); for (const id of cast) pose(id, CHEER[id] || 'looking', 2000); cheerHome(2000); }
      await heard(say(full ? 'kite_line_full' : 'kite_bye'), 1500, 3200);
      finish();
    })();
  }

  function finish() {
    phase = 'done';
    view.dataset.phase = 'done';
    end.replaceChildren();
    const again = button('Fly another kite', 'kite-again', () => begin(false));
    again.append(patang(todaysChoices(date)[(cutThisVisit + 1) % 3]));
    end.append(again);
    end.hidden = false;
  }

  // ---------------------------------------------------------------- her finger
  const local = event => {
    const box = view.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };
  view.addEventListener('pointerdown', event => {
    lastTouch = performance.now();
    if (event.target.closest('.kite-home,.kite-album-open,.kite-studio')) return;
    if (phase === 'pech') { press(performance.now()); return; }
    if (phase === 'cut' && fall && !fall.done) {
      const [x, y] = local(event);
      if (event.target.closest('.kite-falling') || Math.hypot(x - fall.x * W, y - fall.y * H) < Math.max(95, Math.min(W, H) * .13)) catchFalling();
      return;
    }
    if (event.target.closest('button')) return;
    if (!event.isPrimary) return;
    fingerId = event.pointerId;
    try { view.setPointerCapture(fingerId); } catch { /* a synthetic or ended pointer */ }
    const p = local(event);
    if (phase === 'reel') { if (reelState) { reelState.prev = p; reelState.idle = performance.now(); } return; }
    finger = p;
  });
  view.addEventListener('pointermove', event => {
    if (event.pointerId !== fingerId) return;
    lastTouch = performance.now();
    const p = local(event);
    if (phase === 'reel') { wind(p); return; }
    finger = p;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(type, event => {
    if (event.pointerId !== fingerId) return;
    fingerId = null; finger = null;
    if (reelState) reelState.prev = null;
  });
  falling.addEventListener('click', catchFalling);

  let pickVisit = 0;
  // Taps on the roof are not taps on the valley map underneath it.
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'click', 'touchstart', 'touchend'])
    view.addEventListener(type, event => event.stopPropagation());
  view.addEventListener('close', () => {
    clearTimers();
    studio?.close(); studio = null;
    hush(); // nobody on the roof goes on talking over the valley
    cancelAnimationFrame(raf);
    resize.disconnect();
    view.remove();
    onClose?.();
  }, { once: true });

  // ---------------------------------------------------------------- start
  standFamily();
  drawLine();
  distantKites(sky, festival ? 12 : 4);
  hasArt(patangArt('red')).then(ok => {
    if (!ok || painted) return;
    painted = true;
    if (view.open) repaint(view);
  });
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  Promise.all([loadRoof(), Promise.race([hasArt(patangArt('red')), wait(1500)]), withMine().then(kit => kit?.loadKite() || []), withWind()]).then(([saved, ok, drawn]) => {
    if (!view.open) return;
    herMarks = drawn;
    if (ok === true && !painted) { painted = true; repaint(view); }
    roof = saved;
    measure();
    hangLine();
    begin(true);
    render();
  });
  return () => { if (view.open) view.close(); };
}
