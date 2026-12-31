import { laughFor } from '../../audio/room-sounds.js';
// Who took the cookie? She paints the feet, puts the lamp out, and in the morning-dark
// somebody has walked across the floor on her own drawings. Everybody blames Chellar.
// She picks people up and stands them on the prints until she knows who it was.
import router, { homeButton, muteButton, iconSVG } from '../../world/router.js';
import settings from '../../state/settings.js';
import speech from '../../audio/speech.js';
import { PHRASES } from '../../data/phrases.js';
import sfx from '../../audio/sfx.js';
import { PEOPLE, PLANS, catArt, planCase, nextFaces, lineUp, trailsOf, fits, thieves, hides, jokeArt, nestOf, crumbsOn, CHOCOLATE } from './plan.js';
import { loadCat, saveCat } from './save.js';
import { catLayout, spots, along, printSpots } from './layout.js';
import { footprint, stamp, picture, forget, paintedArea } from './prints.js';
import { onPress } from '../shop/press.js';
import { Paper, printMarks } from '../shop/paper.js';
import { Patience } from '../patience.js';

const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
function pic(src, cls = '') { const i = el(cls, 'img'); i.src = src; i.alt = ''; i.draggable = false; i.decoding = 'async'; return i; }
function press(cls, label, act) { const b = el(cls, 'button'); b.type = 'button'; b.setAttribute('aria-label', label); if (act) b.addEventListener('click', act); return b; }
const put = (node, r) => Object.assign(node.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const INKS = ['#e2463f', '#2f9e62', '#2f7fd0', '#8a4fd0', '#e0559b', '#33282b'];   // each shows on skin, on a paw and on the pale floor
const FIRST_MS = { dark: 1500, look: 6500, seek: 4300, paint: 4600, tickle: 3600 }, IDLE_MS = 6500;
const HAND = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M24 58c-7-8-13-16-14-21-1-4 4-6 7-2l5 6V11c0-6 9-6 9 0v17c1-5 9-5 9 1 1-5 9-4 9 2 1-4 8-3 8 3 0 12-3 18-6 24Z" fill="#fffaf0" stroke="#4b3730" stroke-width="4" stroke-linejoin="round"/></svg>';
const COOKIE = 'assets/art/final/next/shop/cookie.webp', CAT_WALK = 'assets/art/final/gags/chellar-trot.webp';
const CAT_FACE = 'face-chellar-hold';
const WHOLE = new Set(['veer', 'bear', 'ishan', 'chellar', 'rayna']);   // small, or the joke is not up by the face
const HANG = { chellar: 1.4, ishan: 1.4, bear: 1.22, rayna: 1.12 };   // those who stand sitting down hang longer

/** Whoever stands where she let go, the nearest first. */
export const nearestFig = (figs, p) => figs.map(o => ({ ...o, d: Math.hypot(o.at.x - p.x, o.at.y - p.y) })).filter(o => o.d < o.r).sort((a, b) => a.d - b.d)[0]?.f || null;
const NIGHT = { cat_missing: 'gu_night_gone', cat_lights_out: 'gu_night_dark', cat_shine: 'gu_night_who', cat_lights_on: 'gu_night_light', cat_try: 'gu_night_foot', cat_nope: 'gu_night_no', cat_tickle: 'gu_night_tickle', cat_more: 'gu_night_more', cat_again: 'gu_night_next' };
class Mystery {
  constructor(host) { this.host = host; this.alive = true; this.timers = new Set(); this.stops = new Set(); this.phase = 'start'; this.held = null; this.figs = new Map(); this.trails = []; this.solo = 0; }
  wait(ms, hold = false) { return new Promise(done => { const t = setTimeout(() => { this.timers.delete(t); done(this.alive); }, !hold && calm() ? Math.min(ms, 600) : ms); this.timers.add(t); }); }
  // One calm line, twice at most in a visit, then the picture has to carry it (Balk, Dec 24).
  say(key) { this.said ||= {}; if (!this.alive || (this.said[key] = (this.said[key] || 0) + 1) > (key === 'ink_match' ? 99 : 2)) return Promise.resolve();
    // Dada is the detective. On the first two nights the guide says her own two jobs in English as well.
    const own = NIGHT[key], both = own && ['cat_try', 'cat_lights_out'].includes(key) && this.save?.solved < 2;
    return speech.say(own || key, own && { was: key, ...(both ? { then: key } : {}) });
  }
  play(name) { if (this.alive) { try { sfx.play(name); } catch { /* a missing sound never stops play */ } } }
  until(wire) { return new Promise(done => { const end = v => { this.stops.delete(end); done(v); }; this.stops.add(end); wire(end); }); }

  async start() {
    this.save = await loadCat(); if (!this.alive) return;
    const root = this.root = el('cm'); this.room = pic('', 'cm-room');
    this.doorway = press('cm-doorway', 'The doorway', null); this.dad = pic('', 'cm-dad'); this.dad.hidden = true; this.doorway.append(this.dad); this.frames = el('cm-frames'); this.floor = el('cm-floor'); this.people = el('cm-people');
    this.thing = press('cm-thing', 'What Chellar wanted', () => void this.showPlan()); this.thing.append(pic(''));
    this.table = press('cm-table', 'The cookies', () => this.countCookies()); this.plate = el('cm-plate'); this.table.append(pic(catArt('table'), 'cm-table-art'), this.plate);
    this.quilt = press('cm-quilt', 'Somebody under a blanket'); this.quilt.append(pic(catArt('quilt-a'))); this.quilt.hidden = true;
    this.people.append(this.thing, this.table, this.quilt);
    this.moon = el('cm-moon'); this.night = el('cm-night'); this.shade = el('cm-shade'); this.night.append(this.shade, this.moon); this.eyes = el('cm-eyes'); this.eyes.append(el('', 'i'), el('', 'i')); this.eyes.hidden = true;
    this.lamp = el('cm-lamp'); this.lamp.append(pic(catArt('lamp'))); this.cord = press('cm-cord', 'Pull the lamp cord'); this.cord.append(pic(catArt('cord')));
    this.lure = el('cm-lure'); this.lure.hidden = true; this.bits = []; this.air = el('cm-air'); this.hand = el('cm-hand'); this.hand.innerHTML = HAND; this.hand.hidden = true;
    root.append(this.room, this.doorway, this.frames, this.floor, this.people, this.night, this.lure, this.eyes, this.lamp, this.cord, this.air, this.hand);
    this.home = homeButton(); this.mute = muteButton(); root.append(this.home, this.mute); this.host.append(root);
    this.wire(); this.resize = new ResizeObserver(() => this.arrange()); this.resize.observe(root); this.arrange(); this.idle();
    root.dataset.ready = 'true';
    const now = this.save.now;
    void (now ? this.resume(now) : this.save.solved && this.save.caught.length ? this.again() : this.begin()).catch(e => console.error('[cat]', e));
  }
  setPhase(p) { this.phase = p; this.root.dataset.phase = p; this.touched(); }
  keep(phase) {
    if (phase !== undefined) this.savedPhase = phase;
    this.save.now = this.case && this.savedPhase ? {
      case: this.case, phase: this.savedPhase, painted: this.painted, tested: this.tested,
      eaten: this.savedPhase === 'ready' ? this.nightStart : this.eaten, planSeen: this.planSeen, found: this.found, hit: this.hit,
      ...(this.nest ? { nest: this.nest } : {}), ...(this.brushed?.length ? { brushed: this.brushed } : {}),
    } : null;
    return saveCat(this.save);
  }

  // ------------------------------------------------------------------ the room, at any size
  arrange() {
    const W = this.root.clientWidth, H = this.root.clientHeight; if (!W || !H) return;
    if (this.held) this.letGo(true);
    const L = this.L = catLayout(W, H, { door: this.case?.trick === 'door' }); this.root.classList.toggle('is-tall', L.tall);
    const src = catArt(L.tall ? 'room-tall' : 'room'); if (!this.room.src.endsWith(src)) this.room.src = src; put(this.room, L.room); put(this.doorway, L.door); Object.assign(this.moon.style, { left: L.door.x + L.door.w / 2 - W * .75 + 'px', top: L.door.y + L.door.h + 'px', width: W * 1.5 + 'px', height: H - L.door.y - L.door.h + 'px' });
    Object.assign(this.table.style, { left: L.table.x + 'px', top: L.table.y + 'px', width: L.table.w + 'px', zIndex: 10 + Math.round(L.table.y) });
    const t = PLANS[this.case?.plan]; Object.assign(this.thing.style, { left: L.thing.x + 'px', top: L.thing.y + 'px', width: L.thing.w * (t?.size || 1) + 'px', zIndex: 10 + L.thing.y });
    Object.assign(this.lamp.style, { left: L.lamp.x + 'px', top: L.lamp.y + 'px', width: L.lamp.w + 'px' });
    Object.assign(this.cord.style, { left: L.cord.x + 'px', top: L.cord.y + 'px', height: L.cord.h + 'px' });
    this.night.style.setProperty('--r', L.light + 'px'); this.shine();
    this.stand(); this.drawFrames(); this.placeTrails(); this.placeSheet?.(); this.placeStage?.();
    if (this.phase === 'look' && this.case.trick === 'hide') this.lump();
  }
  drawFrames() {
    const again = this.root.classList.contains('is-gallery'), last = this.save.caught.slice(again ? -4 : -this.L.frames.length), spots = again ? this.L.gallery(last.length) : this.L.frames; this.frames.replaceChildren(...last.map((c, i) => { const f = press('cm-frame', c.who, () => {
      if (this.phase === 'again') { void this.joke(c); return; }
      this.hop(f, 'pulse'); this.play(PEOPLE[c.who].joke.sound);
    }); f.dataset.who = c.who; put(f, spots[i]); this.fillFrame(f, c); return f; }));
  }
  fillFrame(f, c) { const face = pic(catArt(c.joke || 'joke-' + c.who), 'cm-frame-face' + (WHOLE.has(c.who) ? ' is-whole' : '')); f.append(face, pic(catArt('frame'), 'cm-frame-art')); void footprint(c.who, c.marks, .5).then(p => { if (this.alive) f.append(stamp(p, 'cm-frame-print')); }); }
  fig(id) {
    let f = this.figs.get(id); if (f) return f;
    const node = press('cm-fig', id), img = pic(catArt('stand-' + id)); node.dataset.who = id; node.append(img); f = { id, el: node, img, x: 0, y: 0 }; node.addEventListener('pointerdown', e => this.grab(e, f)); this.figs.set(id, f); return f;
  }
  pose(f, name) { const src = catArt(name + '-' + f.id); if (!f.img.src.endsWith(src)) f.img.src = src; if (this.L) this.tall(f); }
  height(id) { return Math.round(this.L.person * PEOPLE[id].size); }
  tall(f) { const h = this.height(f.id) * (/held-/.test(f.img.src) ? HANG[f.id] || 1 : 1); f.img.style.height = h + 'px'; f.el.style.setProperty('--h', h + 'px'); }
  stand() {
    if (!this.L) return; const line = this.line || [], at = spots(this.L, line.length);
    line.forEach((id, i) => { const f = this.fig(id); f.home = at[i]; this.tall(f); if (!f.away) this.place(f, at[i]); });
  }
  place(f, p) { f.x = p.x; f.y = p.y; Object.assign(f.el.style, { transform: `translate(${p.x}px,${p.y}px)`, zIndex: 10 + Math.round(p.y) }); }
  setLine(ids) { this.line = ids; for (const [id, f] of this.figs) if (!ids.includes(id)) { f.el.remove(); this.figs.delete(id); } for (const id of ids) { const f = this.fig(id); f.away = false; if (!f.el.isConnected) this.people.append(f.el); this.pose(f, 'stand'); } this.stand(); }
  hop(node, name = 'hop') { if (!node) return; node.classList.remove('do-hop', 'do-shake', 'do-nod', 'do-pulse', 'do-stomp', 'do-pop', 'do-chew', 'do-wiggle'); void node.offsetWidth; node.classList.add('do-' + name); }
  setCookies(eaten) {
    this.eaten = eaten; const n = Math.max(0, 5 - eaten), spot = [[50, 58], [27, 50], [73, 50], [39, 24], [62, 24]];
    this.plate.replaceChildren(pic(catArt('plate'), 'cm-plate-art'), ...spot.slice(0, n).map(([x, y], i) => { const c = pic(COOKIE, 'cm-cookie'); Object.assign(c.style, { left: x + '%', top: y + '%', zIndex: 5 - Math.floor(i / 3) * 2 }); return c; }), ...spot.slice(n).map(([x, y]) => { const g = el('cm-hole', 'i'); Object.assign(g.style, { left: x + '%', top: y + '%' }); return g; }));
    this.shine();
  }
  /** What it is all about. In the dark the cookies shine a little, so whoever comes is coming for them. */
  shine() {
    const { lure } = this; if (!lure) return; lure.hidden = !this.root.classList.contains('is-dark'); if (lure.hidden) return; const r = this.plate.getBoundingClientRect(), o = this.root.getBoundingClientRect();
    const copy = this.plate.cloneNode(true); copy.className = 'cm-plate-lit'; lure.replaceChildren(copy); put(lure, { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height });
  }
  /** Up it goes, one cookie, under the blanket. Three bites. */
  async snatch(q, tall) {
    const a = this.centre(this.plate), at = this.pathEnd, b = { x: at.x + this.L.foot * .1, y: at.y - tall * .62 }, w = this.L.table.w * .30, c = pic(COOKIE, 'cm-snatch'); c.style.width = w + 'px'; this.root.append(c); const to = (p, z, turn = 0) => `translate(${p.x - w / 2}px,${p.y - w / 2}px) rotate(${turn}deg) scale(${z})`;
    c.style.transform = to(b, 1); if (!calm() && c.animate) await c.animate([{ transform: to(a, 1) }, { transform: to({ x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - w * .5 }, 1.25, -20), offset: .5 }, { transform: to(b, 1, -8) }], { duration: 420, easing: 'ease-in-out' }).finished.catch(() => {});
    for (const z of [.72, .42, 0]) { if (!this.alive) return; this.play('cat_crunch'); this.crumbs(c, 6); this.hop(q.firstChild); c.style.transform = to({ x: b.x + w * (1 - z) * .16, y: b.y }, z, z * 60); if (!await this.wait(z ? 230 : 120)) return; } c.remove();
  }
  countCookies() {
    if (!this.case || !['ready', 'look', 'missing'].includes(this.phase)) return;
    this.hop(this.plate, 'pulse'); this.play('tap');
    this.count(Math.max(1, 5 - this.eaten));
  }
  count(n) {
    if (!this.alive || performance.now() - (this.countedAt ?? -1000) < 450) return;
    this.countedAt = performance.now();
    return speech.say('gu_count_' + n, { counter: this.case?.cast.includes('ba') ? 'ba' : 'dada' });
  }

  // ------------------------------------------------------------------ a new night
  async begin(invited = null) {
    const c = this.case = planCase(this.save, { invited }); this.painted = []; this.tested = []; this.found = []; this.hit = null; this.planSeen = false;
    for (const id of c.paint) delete this.save.feet[id];
    this.dress(); this.setCookies(0); this.keep('paint'); if (!this.told) await this.missing(); if (!this.alive) return; await this.paint();
  }
  /** Why there is paint at all: in the dark somebody takes a cookie, and nobody knows who. Once a visit; a tap moves it on. */
  async missing() {
    this.told = true; this.setPhase('missing'); let on = null; const tap = () => on?.(); this.root.addEventListener('pointerdown', tap);
    const beat = (ms, said) => Promise.race([Promise.all([this.wait(ms), Promise.race([said, this.wait(3600)])]), new Promise(done => { on = () => done(this.alive); })]);
    await this.wait(430); if (!this.alive) return; this.hop(this.plate, 'pulse'); this.play('pop'); await beat(550); if (!this.alive) return;
    this.play('cat_light'); this.setNight(true); await beat(370); if (!this.alive) return; this.play('cat_crunch'); await beat(490); if (!this.alive) return;
    this.setCookies(1); const gap = el('cm-gap', 'i'); this.plate.append(gap); this.keep('paint'); this.play('cat_light'); this.setNight(false); this.crumbs(this.table, 9); this.hop(this.plate, 'pulse'); const said = this.say('cat_missing'), thoughts = [...this.figs.values()].map(f => { this.hop(f.el.firstChild, 'hop'); const b = el('cm-bubble cm-bubble--gone'); b.append(pic(COOKIE)); f.el.append(b); return b; }); await beat(1650, said); for (const b of thoughts) b.remove(); if (!this.alive) return;
    // Paint on a foot, prints on the floor, and they lead to whoever it was.
    const card = this.reason('is-big'); this.root.append(card); this.play('pop'); this.say('cat_catch'); await beat(1650); this.root.removeEventListener('pointerdown', tap); card.remove(); gap.remove();
  }
  /** A painted foot, its prints, and the cookie that is gone. It stays in the corner while she paints. */
  reason(cls = '') {
    const id = this.case.paint.find(x => !this.painted.includes(x)) || this.case.cast[0], card = el('cm-reason ' + cls), foot = el('cm-reason-foot'), mask = `url("${new URL(catArt((['chellar', 'bear'].includes(id) ? 'print-' : 'mask-') + id), document.baseURI).href}")`, prints = [0, 1, 2].map(i => { const p = el('cm-reason-print', 'i'); p.style.webkitMaskImage = p.style.maskImage = mask; p.style.setProperty('--i', i); return p; });
    const ink = el('cm-reason-ink', 'i'); ink.style.webkitMaskImage = ink.style.maskImage = mask; foot.append(pic(catArt('sole-' + id)), ink); card.append(foot, ...prints, pic(catArt('plate-eaten'), 'cm-reason-plate')); card.setAttribute('aria-hidden', 'true'); return card;
  }
  dress() {
    forget();
    const c = this.case, t = PLANS[c.plan]; this.thing.firstChild.src = catArt(this.planSeen && t.after ? t.after : t.thing); this.thing.classList.remove('is-used'); this.thing.hidden = false; this.clearTrails(); this.quilt.hidden = true; this.setNight(false);
    for (const f of this.figs.values()) f.el.classList.remove('is-clear', 'is-chewing');
    this.setLine(c.cast); this.setPhase('dress'); this.arrange(); for (const n of ['quilt-a', 'quilt-b', 'quilt-c', ...c.cast.flatMap(id => ['held-' + id, 'joke-' + id, 'face-' + id + '-hold', 'face-' + id + '-laugh', 'mask-' + id]), t.pose, t.after || t.thing, ...(c.trick === 'door' ? ['walk-a', 'walk-b', 'spin'].map(n => 'daddy-' + n) : [])]) void picture(catArt(n));
    for (const id of c.cast) void picture(catArt('sole-' + id));
    for (const art of ['hide/blanket-cover-v1', 'hide/squishy_spider_idle', 'hide/plush_unicorn_kitty_idle', 'hide/plush_bear_idle', 'riverlight/cat-peek', 'riverlight/cat-wow', 'next/fire/sock', 'next/cat/bowl', 'next/cat/mouse']) void picture('assets/art/final/' + art + '.webp');
  }
  async resume(now) {
    Object.assign(this, { case: now.case, painted: now.painted, tested: now.tested, planSeen: now.planSeen, found: now.found, hit: now.hit || now.case.thief, savedPhase: now.phase }); this.dress(); this.setCookies(now.eaten);
    this.told = true;
    if (now.phase === 'paint') await this.paint(); else if (now.phase === 'ready') await this.ready();
    else if (now.nest) { this.setLine([]); await this.makeTrails(true); if (this.alive) await this.seek(now.nest); }
    else if (now.phase === 'look') await this.look(true);
    else if (now.phase === 'tickle') { this.brushed = now.brushed || []; await this.tickle(); }
    else await this.joke();
  }

  // ------------------------------------------------------------------ paint on their feet
  async paint() {
    this.setPhase('paint'); const todo = this.case.paint.filter(id => !this.painted.includes(id));
    for (const id of todo) { await this.paintFoot(id, id !== todo[0] || this.painted.length > 0); if (!this.alive) return; this.painted.push(id); this.keep('paint'); }
    await this.ready();
  }
  footSheet(id, kind) {
    // The doorway belongs to the room behind the sheet, including during
    // the short crossfade while the paint pots are already reachable.
    this.doorway.inert = true;
    const sheet = el('cm-sheet cm-sheet--' + kind), foot = el('cm-foot'), sole = pic(catArt('sole-' + id), 'cm-sole'), ink = el('cm-ink', 'canvas'), face = el('cm-face'), hold = pic(catArt(`face-${id}-hold`)), laugh = pic(catArt(`face-${id}-laugh`), 'cm-laugh');
    ink.style.webkitMaskImage = ink.style.maskImage = `url("${new URL(catArt('mask-' + id), document.baseURI).href}")`;
    face.append(hold, laugh); foot.append(sole, ink); const seat = el('cm-seat'); sheet.append(face, seat, foot); this.root.append(sheet); this.sheet = sheet; void this.wait(260).then(() => { if (this.sheet === sheet) this.root.classList.add('has-sheet'); });
    this.placeSheet = () => { const { foot: r, face: q } = this.L.big, w = Math.min(r.w, r.h * .75), h = w / .75; put(foot, { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h }); put(face, q); put(seat, this.L.big.seat); };
    this.placeSheet(); return { sheet, foot, ink, face };
  }
  async closeSheet() {
    const s = this.sheet; this.placeSheet = null; this.sheet = null; this.root.classList.remove('has-sheet');
    if (s) { s.classList.add('is-going'); await this.wait(330); s.remove(); }
    if (!this.sheet) this.doorway.inert = false;
  }
  async paintFoot(id, next = false) {
    const enough = await paintedArea(id);
    if (!this.alive) return;
    const { sheet, foot, ink, face } = this.footSheet(id, 'paint'), pots = el('cm-pots'), one = this.case.pots === 'one', colors = one ? [CHOCOLATE] : INKS; this.now = id;
    let paper; const mine = INKS.indexOf(this.save.feet[id]?.at(-1)?.c), used = this.case.cast.map(x => this.save.feet[x]?.[0]?.c), free = INKS.map((c, i) => i).filter(i => !used.includes(INKS[i])), start = one ? 0 : mine >= 0 ? mine : free[(this.save.solved + 1) % free.length] ?? 0;
    const inks = colors.map((c, i) => { const b = press('cm-pot', 'paint'); onPress(b, () => { paper.color = c; dye(c); for (const o of inks) o.classList.toggle('is-on', o === b); this.play('tap'); }); b.style.setProperty('--c', c); b.classList.toggle('is-on', i === start); return b; }); pots.append(...inks);
    const undo = press('cm-undo', 'Undo'); onPress(undo, () => paper.undo()); undo.innerHTML = iconSVG('undo'); const go = press('cm-next', 'Done with this foot'); go.innerHTML = iconSVG('next'); const why = this.reason(), dye = c => why.style.setProperty('--dye', c); dye(colors[start]); sheet.append(why, pots, undo, go);
    // A short stitch gives a starting place, not a template she has to trace.
    // Her own pattern replaces it as soon as it will show up in a little print.
    const stitch = el('cm-stitch');
    const ways = ['M33 44 Q50 73 67 44', 'M37 37 L52 60 L60 33', 'M43 29 Q62 40 42 58', 'M37 58 L61 34'];
    const way = ways[(this.case.n + this.painted.length) % ways.length];
    stitch.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="' + way + '"/><path d="' + way + '"/></svg>';
    foot.append(stitch);
    let revision = 0;
    const show = m => {
      const ready = enough(m), frame = ++revision;
      go.classList.toggle('is-ready', ready); go.disabled = !ready; undo.disabled = !m.length;
      stitch.hidden = ready; why.classList.toggle('is-inked', ready);
      if (ready) void footprint(id, m, .4).then(print => {
        if (!this.alive || frame !== revision || this.sheet !== sheet) return;
        for (const slot of why.querySelectorAll('.cm-reason-print')) slot.replaceChildren(stamp(print, 'cm-miniature'));
      });
      else if (m.length) { this.hop(stitch, 'pulse'); this.patience?.fumble(); }
    };
    const giggle = on => { clearTimeout(this.giggleOff); if (on) { if (!face.classList.contains('is-laughing')) { face.classList.add('is-laughing'); this.play(this.laughOf(id)); } this.giggleOff = setTimeout(() => { if (this.alive) { face.classList.remove('is-laughing'); } }, 620); } };
    paper = this.paper = new Paper(ink, { marks: this.save.feet[id] || [], color: colors[start], width: 54, onChange: m => { this.save.feet[id] = m; if (!m.length) delete this.save.feet[id]; show(m); this.keep('paint'); if (this.sheet === sheet && !go.disabled) this.hop(why, 'pulse'); } });
    show(paper.marks); let far = 0, was = null;
    ink.addEventListener('pointermove', e => { if (!paper.live) { was = null; return; } if (was) far += Math.hypot(e.clientX - was[0], e.clientY - was[1]); was = [e.clientX, e.clientY]; if (far > 70) giggle(true); });
    this.play('unwrap'); this.say(id === 'chellar' ? 'cat_paint_chellar' : 'cat_paint_foot');
    await this.until(done => { onPress(go, () => { if (!go.disabled && !paper.live) done(true); }); });
    if (!this.alive) return; this.save.feet[id] = paper.marks; paper.destroy(); this.paper = null; clearTimeout(this.giggleOff); this.play('market_stamp'); await this.closeSheet();
  }
  laughOf(id) { return id === 'chellar' ? 'purr' : id === 'ishan' ? 'baby_laugh' : laughFor(id, ['daddy', 'dada'].includes(id) ? 'cat_chuckle' : 'cat_laugh'); }

  // ------------------------------------------------------------------ one more look, then the lamp
  async ready() {
    this.nightStart = this.eaten; this.setPhase('ready'); this.keep('ready'); this.setLine(this.case.cast); this.play('cheer');
    // Each shows the foot she painted. That is the only chance to remember who has which.
    let i = 0; for (const id of this.line) void this.showFoot(this.fig(id), 420 + i++ * 260, 3000);
    this.cord.classList.add('is-ready'); void this.wait(500).then(() => this.phase === 'ready' && this.say('cat_lights_out'));
    await this.until(done => { this.pulled = done; }); if (!this.alive) return; await this.dark();
  }
  async showFoot(f, delay = 0, ms = 2200, quiet = false) {
    if (delay && !await this.wait(delay)) return; f.foot?.remove(); const b = f.foot = el('cm-bubble'); b.append(stamp(await footprint(f.id, this.save.feet[f.id], .5), 'cm-bubble-print')); if (!this.alive || !f.el.isConnected || !['ready', 'look'].includes(this.phase)) return;
    if (b !== f.foot) return; f.el.append(b); if (!quiet) this.play('pop'); await this.wait(ms, true); b.classList.add('is-going'); await this.wait(260); b.remove();
  }

  // ------------------------------------------------------------------ lights out
  setNight(on) { this.night.classList.toggle('is-on', on); this.root.classList.toggle('is-dark', on); this.shine(); if (!on) { this.eyes.hidden = true; this.torch(null); } }
  torch(p) { this.beam = p; if (p) this.shade.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`; this.night.classList.toggle('is-lit', !!p); }
  async dark() {
    const c = this.case; this.cord.classList.remove('is-ready'); this.setPhase('dark'); this.play('cat_light'); this.setNight(true); this.setLine([]); this.clearTrails();
    this.trails = trailsOf(c).map(t => ({ ...t })); await this.makeTrails(false); if (!this.alive) return;
    this.play('snore'); await this.wait(650); if (!this.alive) return; this.say('cat_shine');
    const own = this.trails.find(t => t.to === c.plan); await Promise.all([(async () => { for (const t of this.main()) { await this.sneak(t); if (!this.alive) return; if (c.second && t.who === c.thief) await this.wait(500); } })(), own ? this.prowl(own) : null]); if (!this.alive) return;
    await this.seek();
  }
  // The last prints have disappeared into the dark. Which little blanket
  // matches the picture on Chellar's paw? Lift a corner to peek, or tap.
  async seek(saved = null, replay = null) {
    const c = replay?.case || this.case, { clue, covers } = nestOf(c, saved);
    const guilty = thieves(c).includes('chellar'), plan = PLANS[c.plan];
    const marks = replay?.feet || this.save.feet;
    if (!replay) { this.nest = clue; this.keep('look'); }
    this.setNight(true); this.light = null; this.torch(null);
    const prints = await Promise.all(covers.map(t => footprint(t.who, marks[t.who], .55)));
    if (!this.alive) return;
    this.setPhase('seek');
    const scene = el('cm-seek'), row = el('cm-nests');
    const repeat = press('cm-call', 'Count the paw prints again');
    const strip = (i, cls) => {
      const s = el(cls);
      for (let n = 0; n < covers[i].count; n++) s.append(stamp(prints[i], 'cm-patch'));
      return s;
    };
    const cluePaws = strip(clue.slot, 'cm-sample');
    repeat.append(pic(catArt(CAT_FACE)), cluePaws);
    // What Dada says is written there for as long as he is saying it. The picture,
    // sound and gesture carry the whole game without it.
    const line = el('cm-caption', 'span'); line.lang = 'gu';
    const tells = key => {
      if (!this.alive || !speech.available(key)) return Promise.resolve();
      const said = speech.say(key), mine = tells.now = {}; line.textContent = PHRASES[key].text;
      return said.then(() => { if (tells.now === mine) line.textContent = ''; });
    };
    scene.append(repeat, row, line); this.root.append(scene);
    const toys = ['hide/squishy_spider_idle', 'hide/plush_unicorn_kitty_idle', 'hide/plush_bear_idle', 'next/cat/mouse'];
    const toyLines = ['gu_night_spider', 'gu_night_horn', 'gu_night_bear', 'gu_night_mouse'];
    const asset = path => 'assets/art/final/' + path + '.webp';
    const quiet = calm();
    let turn = 0;
    const call = async () => {
      const ours = ++turn;
      for (const [i, paw] of [...cluePaws.children].entries()) {
        if (turn !== ours || !this.alive || this.phase !== 'seek') return;
        this.hop(paw, 'pulse');
        const spoke = this.count(i + 1);
        await Promise.all([this.wait(740, true), Promise.race([spoke, this.wait(1800, true)])]);
      }
    };
    repeat.addEventListener('click', () => void call());
    const beds = covers.map((t, i) => {
      const b = press('cm-nest', 'Lift blanket ' + (i + 1));
      const mine = i === clue.slot, toy = toys[(i + c.n) % toys.length];
      const guest = pic(mine ? asset('riverlight/cat-peek') : asset(toy), 'cm-hidden-friend');
      const sheet = el('cm-cover'), patch = strip(i, 'cm-sewn');
      sheet.append(pic(asset('hide/blanket-cover-v1'), 'cm-cover-art'), patch);
      // A little sock cap for the spider and a very big bowl for Bear.
      const prop = !mine && (toy.includes('spider') ? 'next/fire/sock' : toy.includes('bear') ? 'next/cat/bowl' : null);
      const friend = el('cm-hider'); friend.append(guest);
      if (prop) friend.append(pic(asset(prop), prop.endsWith('sock') ? 'cm-sock-cap' : 'cm-pan-cap'));
      b.append(friend, sheet);
      if (clue.opened.includes(i)) b.classList.add('is-open');
      row.append(b);
      return { b, sheet, guest, friend };
    });
    // A little peek before the very first hiding game. After that, the
    // picture and the count are enough unless she needs another clue.
    if (c.n === 0 && !saved && !quiet) {
      beds[clue.slot].friend.animate?.([
        { translate: '0 -50%' }, { translate: '0 -54%', offset: .38 }, { translate: '0 0' },
      ], { duration: 1180, easing: 'ease-in-out' });
    }
    const hint = n => {
      const { b, sheet } = beds[clue.slot];
      this.hop(cluePaws, 'pulse'); this.hop(sheet.querySelector('.cm-sewn'), 'pulse');
      if (n > 1 || clue.opened.length) {
        const p = this.centre(b); this.showHand(p, { x: p.x, y: p.y - b.offsetHeight * .46 });
        if (!quiet) sheet.animate?.([{ translate: '0 0' }, { translate: '0 -20%' }, { translate: '0 0' }], { duration: 1000 });
      }
    };
    this.nestHint = hint;
    if (!saved) void call().then(() => { if (this.phase === 'seek' && !clue.opened.length && !speech.isSpeaking()) void tells('gu_night_under'); });
    const winner = await this.until(done => {
      const lift = i => {
        if (this.phase !== 'seek') return;
        const bed = beds[i], { b, friend } = bed;
        if (b.classList.contains('is-open')) { this.hop(friend, 'nod'); this.play('squeak'); return; }
        b.classList.add('is-open'); this.play('sheet_swish');
        if (i === clue.slot) {
          void tells('gu_night_found'); this.setPhase('found'); friend.getAnimations?.().forEach(a => a.cancel()); ++turn; scene.classList.add('has-cat'); b.classList.add('is-cat');
          done(bed);
        } else {
          clue.opened.push(i); if (!replay) this.keep();
          ++turn; const said = tells(toyLines[(i + c.n) % toys.length]);
          this.hop(friend, 'hop');
          void Promise.all([this.wait(390), Promise.race([said, this.wait(2600)])]).then(([ok]) => {
            if (!ok || !scene.isConnected || this.phase !== 'seek') return;
            this.play('squeak');
            if (clue.opened.length + 1 === covers.length) hint(1);
            else void call();
          });
        }
      };
      beds.forEach(({ b, sheet }, i) => {
        let touch;
        b.addEventListener('pointerdown', e => {
          if (this.phase !== 'seek' || touch || e.button > 0) return;
          touch = { id: e.pointerId, y: e.clientY, x: e.clientX };
          try { b.setPointerCapture(e.pointerId); } catch {}
          sheet.getAnimations?.().forEach(a => a.cancel());
          sheet.classList.add('is-held');
        });
        b.addEventListener('pointermove', e => {
          if (touch?.id !== e.pointerId || b.classList.contains('is-open')) return;
          const up = Math.max(0, Math.min(.88, (touch.y - e.clientY) / b.offsetHeight));
          sheet.style.transform = 'translateY(-' + up * 100 + '%) rotate(' + (e.clientX - touch.x) * .04 + 'deg)';
        });
        const release = e => {
          if (touch?.id !== e.pointerId) return;
          const rise = touch.y - e.clientY;
          touch = null; sheet.classList.remove('is-held'); sheet.style.transform = '';
          if (e.type === 'pointerup' && rise > -b.offsetHeight * .22) lift(i);
        };
        for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, release);
        b.addEventListener('click', e => { if (!e.detail) lift(i); });
      });
    });
    this.nestHint = null;
    if (!this.alive || !winner) return;
    if (!await this.wait(390)) return;
    this.play('meow'); this.hop(winner.guest, 'nod');
    if (!await this.wait(520)) return;
    const told = tells(guilty ? 'gu_night_crumbs' : 'gu_plan_' + c.plan);
    winner.guest.src = guilty ? asset('riverlight/cat-wow') : catArt(plan.pose);
    this.hop(winner.guest, 'pop'); this.play(guilty ? 'cat_crunch' : plan.sound);
    if (guilty) this.crumbs(winner.guest, 5);
    const more = () => { this.hop(winner.guest, 'nod'); this.play('purr'); };
    winner.b.addEventListener('pointerdown', more);
    if (!(await Promise.all([this.wait(1730, true), Promise.race([told, this.wait(3400, true)])]))[0]) return;
    scene.classList.add('is-leaving');
    if (!await this.wait(320)) return;
    scene.remove(); this.setNight(false);
    if (replay) return;
    this.nest = null;
    if (!guilty) {
      this.planSeen = true;
      if (plan.after) this.thing.firstChild.src = catArt(plan.after);
    }
    this.play('cat_light'); this.say('cat_lights_on');
    await this.look();
  }
  open() { return this.main().filter(t => !this.found.includes(t.who)); }
  main() { return this.trails.filter(t => t.to === 'cookies' || t.to === 'hide'); }
  pathOf(t) { return t.side || t.to === 'hide' ? this.L.sideTrail : t.to === 'cookies' ? this.L.trail : this.L.catTrail; }
  /** Moves something along a path; it stands still, badly, while her light is on it. */
  walk({ path, ms, from = 0, to = 1, onStep, onPlace, caught, spots: at = [] }) {
    return this.until(done => {
      let t = from, last = performance.now(), freeze = 0, rest = 0, next = 0; if (calm()) ms *= .5;
      while (next < at.length && at[next].t < from) next++;
      const tick = now => {
        if (!this.alive) return; const dt = Math.min(60, now - last); last = now; const p = along(path(), t);
        const lit = this.beam && Math.hypot(this.beam.x - p.x, this.beam.y - (p.y - this.L.person * .3)) < this.L.light * 1.2;
        if (lit && freeze <= 0 && rest <= 0) { freeze = 750; caught?.(true); }
        if (freeze > 0) { freeze -= dt; if (freeze <= 0) { rest = 1500; caught?.(false); } } else { rest -= dt; t = Math.min(to, t + dt / ms); }
        while (next < at.length && at[next].t <= t) onStep?.(at[next++], next - 1);
        onPlace(along(path(), t), t, freeze > 0); if (t >= to && freeze <= 0) { done(); return; } this.raf = requestAnimationFrame(tick);
      }; requestAnimationFrame(tick);
    });
  }
  async sneak(trail) {
    const c = this.case, q = this.quilt, img = q.firstChild, H = () => this.L.person * (.35 + PEOPLE[trail.who].size * .72); q.hidden = false; q.classList.remove('is-lump'); let foot = 0;
    const put = (p, t, still) => { img.style.height = H() + 'px'; q.style.zIndex = 10 + Math.round(p.y); q.style.transform = `translate(${p.x}px,${p.y + 6}px) rotate(${still ? 0 : Math.sin(t * 60) * 4}deg)`; };
    const show = n => { const s = catArt('quilt-' + n); if (!img.src.endsWith(s)) img.src = s; };
    const caught = on => { if (on) { show('c'); this.play('cat_hold'); this.hop(img, 'shake'); } else { show('a'); this.play(this.laughOf(trail.who)); } };
    await this.walk({ path: () => this.pathOf(trail), ms: this.pathOf(trail) === this.L.trail ? 2900 : 1700, spots: trail.spots, onPlace: put, caught, onStep: (s, i) => { foot ^= 1; show(foot ? 'b' : 'a'); trail.nodes[i]?.classList.add('is-on'); this.play('cat_print'); } }); if (!this.alive) return;
    show('c'); await this.wait(260); if (!this.alive) return; this.pathEnd = this.pathOf(trail).at(-1); this.setCookies(this.eaten + 1); await this.snatch(q, H()); if (!this.alive) return; await this.wait(260); if (!this.alive) return;
    if (hides(c)) {
      q.classList.add('is-back'); await this.walk({ path: () => this.L.hideTrail, ms: 2250, spots: trail.after, onPlace: put, caught, onStep: (s, i) => { foot ^= 1; show(foot ? 'b' : 'a'); trail.afterNodes[i]?.classList.add('is-on'); this.play('cat_print'); } }); q.classList.remove('is-back'); if (!this.alive) return; if (c.trick === 'hide') this.lump(); else { q.hidden = true; this.play('giggle'); }
    } else { this.play('patter'); const a = this.pathOf(trail).at(-1), out = [a, { x: this.L.W * 1.25, y: a.y + this.L.H * .08 }]; await this.walk({ path: () => out, ms: 780, onPlace: put, caught }); if (this.alive) q.hidden = true; }
  }
  lump() { const q = this.quilt, img = q.firstChild, p = this.L.lump; q.hidden = false; q.classList.add('is-lump'); img.src = catArt('quilt-c'); img.style.height = p.h * (.5 + PEOPLE[this.case.thief].size * .5) + 'px'; q.style.zIndex = 10 + p.y; q.style.transform = `translate(${p.x}px,${p.y}px)`; }
  /** Chellar has business of his own. In the dark he is two yellow eyes and a soft pat of paws. */
  async prowl(trail) {
    await this.wait(700); if (!this.alive) return; const cat = pic(CAT_WALK, 'cm-prowl'); this.people.append(cat); this.eyes.hidden = false; const h = this.L.person * .3; cat.style.height = h + 'px';
    const put = (p, t, still) => { const bob = still ? 0 : Math.abs(Math.sin(t * 34)) * 7; cat.style.transform = `translate(${p.x}px,${p.y - bob}px) translate(-50%,-94%)`; cat.style.zIndex = 9 + Math.round(p.y); this.eyes.style.transform = `translate(${p.x + h * .3 - 12}px,${p.y - bob - h * .66}px)`; this.eyes.classList.toggle('is-wide', still); };
    await this.walk({ path: () => this.L.catTrail, ms: 2950, spots: trail.spots, onPlace: put, onStep: (s, i) => { trail.nodes[i]?.classList.add('is-on'); }, caught: on => { if (on) this.play('meow'); } });
    if (!this.alive) return; this.play(PLANS[this.case.plan].sound); await this.wait(700); cat.remove(); this.eyes.hidden = true;
  }
  crumbs(node, n = 7) { if (calm()) return; const r = this.centre(node); for (let i = 0; i < n; i++) { const d = el('cm-crumb'); this.air.append(d); const a = -2.6 + i * .33, k = 40 + (i % 3) * 26; d.animate?.([{ transform: `translate(${r.x}px,${r.y}px)` }, { transform: `translate(${r.x + Math.cos(a) * k}px,${r.y + Math.sin(a) * k}px)`, offset: .4 }, { transform: `translate(${r.x + Math.cos(a) * k * 1.3}px,${r.y + 60}px)`, opacity: .2 }], { duration: 760, easing: 'ease-out' }).finished.catch(() => {}).finally(() => d.remove()); } }

  // ------------------------------------------------------------------ her drawings, across the floor
  clearTrails() { this.chosen = null; this.floor.replaceChildren(); this.trails = []; this.bits = []; }
  async makeTrails(shown = true) {
    const list = this.trails.length ? this.trails : this.trails = trailsOf(this.case);
    await Promise.all(list.map(async t => {
      t.print = await footprint(t.who, this.save.feet[t.who], .75); if (!this.alive) return; const main = t.to === 'cookies' || t.to === 'hide';
      const mk = t.make = () => { const n = stamp(t.print); n.dataset.who = t.who; n.classList.toggle('is-on', shown); if (main) n.addEventListener('pointerdown', e => this.pokePrint(n, e)); else n.addEventListener('pointerdown', () => { this.hop(this.thing, 'pulse'); this.play('tap'); }); this.floor.append(n); return n; };
      t.spots = printSpots(this.pathOf(t), this.L.foot * (main ? 1 : .78), main ? 1.12 : 1); t.nodes = t.spots.map(mk);
      t.after = t.to === 'hide' ? printSpots(this.L.hideTrail, this.L.foot, 1.12) : []; t.afterNodes = t.after.map(mk);
    })); this.placeTrails();
  }
  placeTrails() {
    if (!this.L) return; for (const t of this.trails) { if (!t.nodes) continue; const main = t.to === 'cookies' || t.to === 'hide', size = this.L.foot * (main ? 1 : .78);
      const lay = (nodes, path, gap) => { const at = printSpots(path, size, gap);
        while (nodes.length < at.length) {
          const next = t.make(); next.className = nodes.at(-1).className; nodes.push(next);
        }
        nodes.forEach((n, i) => { const s = at[i] || at.at(-1); n.style.height = size + 'px'; n.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-50%) scaleY(.86) rotate(${s.a}deg)`; n.hidden = i >= at.length; }); return at; };
      t.spots = lay(t.nodes, this.pathOf(t), main ? 1.12 : 1); if (t.afterNodes?.length) t.after = lay(t.afterNodes, this.L.hideTrail, 1.12); }
    if (this.bits.length) this.scatter();
    for (const n of this.floor.querySelectorAll('.cm-tested')) { const p = n.spot; n.style.height = this.L.foot + 'px'; n.style.transform = `translate(${p.x * this.L.W}px,${p.y * this.L.H}px) translate(-50%,-50%) scaleY(.86)`; }
  }
  chooseTrail(trail) {
    this.chosen = trail;
    for (const t of this.main()) for (const n of [...t.nodes, ...t.afterNodes]) n.classList.toggle('is-picked', t === trail);
  }
  inspect(trail) {
    this.chooseTrail(trail);
    for (const f of this.figs.values()) {
      f.think?.remove();
      if (!f.away && !this.found.includes(f.id) && !this.tested.includes(f.id)) void this.showFoot(f, 0, 2900, true);
    }
  }
  pokePrint(n, e) {
    if (this.phase !== 'look' || this.held || this.carried) return;
    const trail = this.open().find(t => t.who === n.dataset.who);
    if (!trail) return;
    this.play('pop'); this.inspect(trail); this.carry(n, e);
  }
  /** She may take the print to somebody instead of somebody to the print. */
  carry(n, e) {
    const id = e.pointerId, from = this.point(e), ghost = stamp(n, 'cm-print is-on cm-carried');
    ghost.style.cssText = n.style.cssText; this.root.append(ghost); this.carried = ghost;
    try { this.root.setPointerCapture(id); } catch {}
    const move = q => {
      if (q.pointerId !== id) return;
      const p = this.point(q); ghost.style.translate = (p.x - from.x) + 'px ' + (p.y - from.y) + 'px';
    };
    const ends = ['pointerup', 'pointercancel', 'lostpointercapture'];
    const over = q => {
      if (q.pointerId !== id) return;
      this.root.removeEventListener('pointermove', move);
      for (const t of ends) this.root.removeEventListener(t, over);
      ghost.remove(); this.carried = null;
      if (!this.alive || q.type !== 'pointerup' || this.phase !== 'look') return;
      const p = this.point(q);
      if (Math.hypot(p.x - from.x, p.y - from.y) < 24) return;
      if (this.findHidden(p)) return;
      const f = nearestFig([...this.figs.values()].filter(f => !f.away)
        .map(f => ({ f, at: this.centre(f.img), r: Math.max(48, this.height(f.id) * .57) })), p);
      if (f) void this.test(f);
      else this.patience?.fumble();
    };
    this.root.addEventListener('pointermove', move);
    for (const t of ends) this.root.addEventListener(t, over);
  }
  findHidden(p) {
    const c = this.case;
    if (!hides(c)) return false;
    const door = c.trick === 'door', b = door ? this.doorway : this.quilt.firstChild, mid = this.centre(b);
    const r = b.getBoundingClientRect();
    if (Math.abs(mid.x - p.x) > r.width * .58 || Math.abs(mid.y - p.y) > r.height * .58) return false;
    if (door) void this.nab(); else void this.unwrap();
    return true;
  }
  closeBy(p) {
    const distance = t => Math.min(...[...t.spots, ...t.after].map(s => Math.hypot(s.x - p.x, s.y - p.y)));
    const nearest = this.open().sort((a, b) => distance(a) - distance(b))[0];
    return nearest && distance(nearest) < this.L.foot * 1.12 ? nearest : null;
  }

  // ------------------------------------------------------------------ who was it?
  async look(back = false) {
    const c = this.case; this.keep('look'); this.setLine(lineUp(c)); if (back) { await this.makeTrails(true); if (!this.alive) return; } if (c.trick === 'hide') this.lump(); this.setPhase('look'); this.scatter(); if (c.trick === 'door') void this.prance(back); for (const t of this.main()) if (this.found.includes(t.who)) for (const n of t.nodes) n.classList.add('is-solved');
    for (const n of this.floor.children) n.classList.add('is-on'); for (const id of [...this.tested, ...this.found]) if (this.line.includes(id)) this.clearFig(this.fig(id));
    if (back) { for (const f of this.figs.values()) if (f.id !== 'chellar' && !this.tested.includes(f.id) && !this.found.length) this.blame(f); return; }
    const still = () => this.alive && this.phase === 'look' && !this.held && !this.chosen && this.case === c;
    for (const f of this.figs.values()) this.hop(f.el.firstChild); await this.wait(380); if (!still()) return; await this.remember(still); if (!still()) return;
    // Everybody is quite sure it was the cat.
    for (const f of this.figs.values()) if (f.id !== 'chellar') { if (!still()) return; this.blame(f); await this.wait(380); }
    if (!still()) return; this.say('cat_blame'); const cat = this.figs.get('chellar'); if (cat) this.hop(cat.el.firstChild, 'shake'); this.play('meow');
  }
  /** One is gone! The empty place blinks, the crumbs under it glint, and then his prints light up one by one, back from the plate to where he came from. */
  async remember(still) {
    this.hop(this.plate, 'pulse'); this.play('twinkle'); const gone = this.plate.querySelector('.cm-hole'); gone?.classList.add('is-fresh'); for (const [i, b] of this.bits.entries()) { b.style.setProperty('--i', i); b.classList.add('is-glint'); } await this.wait(1150);
    for (const t of this.main()) { const way = t.after?.length ? t.afterNodes : [...t.nodes].reverse(); for (const n of way) { if (!still()) return; if (!n.hidden) { this.hop(n, 'pulse'); await this.wait(130); } } } await this.wait(420);
  }
  /** Crumbs: at the foot of the table, and along the way of whoever went on eating. */
  scatter() {
    for (const b of this.bits) b.remove(); this.bits = []; if (!this.main().length) return; const { L } = this, all = [];
    for (const [i, [u, v]] of [[-.62, .02], [-.48, .06], [-.56, -.05], [-.30, .075], [-.05, .06], [.2, .085]].entries()) all.push([L.table.x + L.table.w * u, L.table.y + L.table.w * v, 1 - i % 3 * .16]);
    for (const t of this.main()) for (const s of t.after || []) all.push([s.x + L.foot * .42, s.y + L.foot * .3, .9], [s.x - L.foot * .36, s.y + L.foot * .4, .7]);
    this.bits = all.map(([x, y, z]) => { const b = el('cm-bit', 'i'), w = L.foot * .14 * z; Object.assign(b.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: w * .85 + 'px' }); this.floor.append(b); return b; });
  }
  blame(f) { f.think?.remove(); const b = f.think = el('cm-bubble cm-bubble--cat'); b.append(pic(catArt(CAT_FACE))); f.el.append(b); this.play('pop'); }
  clearFig(f) { f.think?.remove(); f.el.classList.add('is-clear'); }
  point(e) { const r = this.root.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  grab(e, f) {
    if (this.held || this.carried || (e.button || 0) > 0) return;
    if (this.phase === 'ready') { this.hop(f.el.firstChild); void this.showFoot(f); return; }
    if (this.phase !== 'look' || f.away) { this.hop(f.el.firstChild, 'nod'); return; }
    e.preventDefault(); const p = this.point(e); this.held = { f, id: e.pointerId, p, start: p, at: { x: f.x, y: f.y }, moved: 0, v: 0, off: { x: 0, y: 0 } }; try { this.root.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
  }
  lift(h) { const { f } = h; h.up = true; f.away = true; f.foot?.remove(); f.el.classList.add('is-held'); this.pose(f, 'held'); f.el.style.zIndex = 5000; this.play(f.id === 'chellar' ? 'meow' : 'whoosh'); for (const t of this.open()) for (const n of [...t.nodes, ...t.afterNodes]) n.classList.add('is-want');
    const step = () => { if (this.held !== h || !this.alive) return; h.at.x += (h.p.x - h.at.x) * .5; h.at.y += (h.p.y - h.at.y) * .5; h.v += ((h.p.x - h.at.x) * .5 - h.v) * .2; f.x = h.at.x; f.y = h.at.y + this.height(f.id) * .72; f.el.style.transform = `translate(${f.x}px,${f.y}px) rotate(${Math.max(-22, Math.min(22, h.v))}deg)`; h.raf = requestAnimationFrame(step); }; step(); }
  letGo(cancelled) {
    const h = this.held; if (!h) return; cancelAnimationFrame(h.raf); this.held = null; for (const n of this.floor.querySelectorAll('.is-want')) n.classList.remove('is-want'); const { f } = h; f.el.classList.remove('is-held');
    if (cancelled) { f.away = false; this.pose(f, 'stand'); if (f.home) this.place(f, f.home); return; }
    if (!h.up) { void this.test(f); return; }   // a tap: they walk over by themselves
    if (this.findHidden(h.p)) { void this.goHome(f); return; }
    const trail = this.closeBy(h.p);
    if (!trail) {
      this.patience?.fumble(); this.pose(f, 'stand'); this.play('place'); void this.goHome(f);
      for (const t of this.open()) for (const n of [...t.nodes, ...t.afterNodes]) this.hop(n, 'pulse');
      return;
    }
    this.chooseTrail(trail);
    void this.test(f, { x: Math.max(50, Math.min(this.L.W - 50, h.p.x)), y: Math.max(this.L.line.y + this.L.H * .1, Math.min(this.L.H * .91, h.p.y + this.height(f.id) * .45)) });
  }
  async move(f, to, ms = 520) { const a = { x: f.x, y: f.y }; const n = 14, k = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return { transform: `translate(${a.x + (to.x - a.x) * t}px,${a.y + (to.y - a.y) * t - Math.abs(Math.sin(t * Math.PI * 3)) * 16}px)` }; }); this.place(f, to); if (!calm() && f.el.animate) await f.el.animate(k, { duration: ms }).finished.catch(() => {}); return this.alive; }
  async goHome(f) { this.pose(f, 'stand'); await this.move(f, f.home); f.away = false; if (this.alive && f.home) this.place(f, f.home); }   // she may have turned the iPad meanwhile
  /** Stand somebody on the floor beside the thief's print and see whether it is the same foot. */
  async test(f, spot = null) {
    if (this.phase !== 'look') return; this.setPhase('test'); f.away = true; if (this.found.includes(f.id)) { f.away = false; this.pose(f, 'stand'); this.hop(f.el.firstChild, 'chew'); this.play('munch'); await this.goHome(f); this.setPhase('look'); return; }
    const c = this.case, left = this.open();
    const main = this.chosen || left.find(t => t.who === f.id) || left[0];
    this.chooseTrail(null);
    if (!main) { await this.goHome(f); this.setPhase('look'); return; }
    const ok = main.who === f.id;
    if (!spot) { const on = main.after?.length ? main.after : main.spots, s = on[Math.floor(on.length / 2)]; spot = { x: s.x + this.L.foot * .2, y: Math.max(this.L.line.y + this.L.H * .12, s.y - this.L.foot * .9) }; this.pose(f, 'stand'); this.play('patter'); if (!await this.move(f, spot, 620)) return; }
    else { this.pose(f, 'stand'); this.place(f, spot); }
    this.hop(f.el.firstChild, 'stomp'); await this.wait(170); if (!this.alive) return; this.play('market_stamp');
    const mine = await footprint(f.id, this.save.feet[f.id], .75); if (!this.alive) return; const n = stamp(mine, 'cm-print cm-tested is-on'); n.spot = { x: spot.x / this.L.W, y: spot.y / this.L.H }; n.dataset.who = f.id; for (const o of this.floor.querySelectorAll('.cm-tested')) if (o.dataset.who === f.id) o.remove(); this.floor.append(n); this.placeTrails();
    await this.wait(420); if (!this.alive) return; await this.compare(main.print, mine, ok, f, this.tested.includes(f.id)); if (!this.alive) return;
    if (ok) { await this.caughtThem(f); return; }
    n.remove();
    // The other thief might fit the OTHER trail. Expose that possibility,
    // don't clear them or give credit for the wrong print.
    if (fits(c, f.id)) {
      await this.goHome(f); if (!this.alive) return;
      this.setPhase('look'); this.inspect(left.find(t => t.who === f.id)); return;
    }
    // She may try the next one straight away. What follows happens around her, not instead of her.
    const again = this.tested.includes(f.id); if (!again) this.tested.push(f.id); this.clearFig(f); this.keep('look'); this.setPhase('look');
    await this.goHome(f); if (!this.alive || again || this.phase !== 'look') return; if (f.id === 'chellar' && !this.planSeen) { await this.showPlan(true); if (!this.alive) return; }
    if (this.case === c && this.phase === 'look') await this.another();
  }
  /** Both prints, big, one over the other. Same: they become one. Different: she can see it. */
  async compare(theirs, mine, ok, f, quick = false) {
    const card = el('cm-card'), a = stamp(theirs, 'cm-big-print'), b = stamp(mine, 'cm-big-print is-mine'), C = this.L.card; Object.assign(card.style, { left: C.x + 'px', top: C.y + 'px', width: C.size * 1.75 + 'px', height: C.size * 1.18 + 'px' }); card.append(a, b); this.root.append(card); this.play('unwrap');
    await this.wait(quick ? 350 : 800); if (!this.alive) return; card.classList.add('is-meeting'); await this.wait(440); if (!this.alive) return;
    if (ok) { card.classList.add('is-same'); this.play('market_fix'); this.say(f.id === 'rayna' ? 'cat_you' : 'ink_match'); await this.wait(1300); }
    else { card.classList.remove('is-meeting'); card.classList.add('is-other'); this.play('market_mixup'); this.say('cat_nope'); this.hop(f.el.firstChild, 'shake'); await this.wait(quick ? 800 : 1400); }
    card.classList.add('is-going'); await this.wait(240); card.remove();
  }
  /** While she was busy with somebody else, there goes another one. Look who is chewing. */
  async another() {
    if (this.eaten >= 4) return; const c = this.case, who = thieves(c).find(id => !this.found.includes(id)), t = c.trick === 'hide' ? this.quilt : c.trick === 'door' ? this.doorway : this.figs.get(who)?.el; if (!t) return;
    this.setCookies(this.eaten + 1); this.play('crunch'); this.crumbs(this.table, 5); this.keep('look'); await this.wait(500); if (!this.alive) return; this.play('munch'); t.classList.add('is-chewing'); this.crumbs(t.firstChild, 9); this.hop(t.firstChild, 'chew'); await this.wait(1100); t.classList.remove('is-chewing');
  }
  async unwrap() { if (this.phase !== 'look' || this.quilt.hidden) return; this.setPhase('test'); const q = this.quilt, id = this.case.thief, p = this.L.lump; this.play('sheet_swish'); this.setLine([...this.line, id]); const f = this.fig(id); f.away = true; this.place(f, p); q.animate?.([{ opacity: 1 }, { transform: `translate(${p.x + 60}px,${p.y - this.L.H * .5}px) rotate(50deg)`, opacity: 0 }], { duration: 520, easing: 'ease-in' }); await this.wait(480); if (!this.alive) return; q.hidden = true; this.hop(f.el.firstChild, 'shake'); this.play(laughFor(id)); await this.wait(800); if (!this.alive) return; this.setPhase('look'); await this.test(f, { x: p.x + this.L.foot, y: p.y + this.L.H * .04 }); }
  /** Daddy goes by the doorway. Once, and short: forwards, backwards or spinning, a different
   *  way each time. (His whole doorway routine belongs to Ba's door in Draw the way.) The
   *  prints lead here, so she only has to look where they go and tap. */
  async prance(short = false) {
    const turn = this.pranceId = (this.pranceId || 0) + 1, on = () => this.alive && this.pranceId === turn && this.case?.trick === 'door' && ['look', 'test'].includes(this.phase), d = this.dad;
    const gap = async ms => await this.wait(ms) && on();
    for (let i = this.save.solved, first = true; ; i++, first = false) {
      if (!await gap(first ? (short ? 1500 : 3800) : 15000)) return; const way = calm() ? 0 : i % 3, from = way === 0 ? 1.6 : -.6, to = 1 - from;   // 0 backwards, 1 spinning, 2 just walking by
      await this.until(done => {
        const t0 = performance.now(), ms = 2300; let step = -1; d.hidden = false;
        const tick = now => { if (!on()) { d.hidden = true; done(); return; } const t = Math.min(1, (now - t0) / ms), n = Math.floor((now - t0) / 260), H = this.L.door.h, W = this.L.door.w;
          if (n !== step) { step = n; this.patience?.touch(); const src = catArt(way === 1 ? 'daddy-spin' : n % 2 ? 'daddy-walk-b' : 'daddy-walk-a'); if (!d.src.endsWith(src)) d.src = src; this.play(way === 1 ? 'whoosh' : 'heel_tap'); }
          d.style.height = H * .97 + 'px'; d.style.transform = `translate(${(from + (to - from) * t) * W}px,${H - Math.abs(Math.sin((now - t0) / 165)) * 9}px) translate(-50%,-100%) scaleX(${way === 1 ? Math.cos((now - t0) / 95) : 1})`; if (t >= 1) { d.hidden = true; done(); return; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
      if (!on()) return;
    }
  }
  async nab() { if (this.phase !== 'look') return; this.pranceId++; this.dad.hidden = true; this.setPhase('test'); const id = this.case.thief, p = { x: this.L.door.x + this.L.door.w * .5, y: this.L.line.y }; this.play(laughFor(id)); this.setLine([...this.line, id]); const f = this.fig(id); f.away = true; this.place(f, p); this.hop(f.el.firstChild, 'shake'); await this.wait(800); if (!this.alive) return; this.setPhase('look'); await this.test(f); }
  /** What Chellar was really doing. His own prints lead to it, and she may look any time. */
  async showPlan(auto = false) {
    if (this.planUp || !this.case || !(auto || ['look', 'ready'].includes(this.phase))) return; const c = this.case, plan = PLANS[c.plan];
    if (this.phase === 'ready' || thieves(c).includes('chellar')) { this.hop(this.thing, 'pulse'); this.play('tap'); return; }
    this.planUp = true; const cat = this.figs.get('chellar'); if (cat?.away) { this.planUp = false; return; } this.planSeen = true; for (const n of this.trails.find(t => t.to === c.plan)?.nodes || []) this.hop(n, 'pulse'); if (cat) { cat.away = true; await this.move(cat, { x: this.L.thing.x, y: this.L.thing.y }, 600); if (!this.alive) return; cat.el.style.opacity = 0; }
    this.thing.classList.add('is-used'); this.thing.firstChild.src = catArt(plan.pose); this.hop(this.thing.firstChild); this.play(plan.sound); await this.wait(2100); if (!this.alive) return;
    this.thing.classList.remove('is-used'); this.thing.firstChild.src = catArt(plan.after || plan.thing); if (cat) { cat.el.style.opacity = ''; await this.goHome(cat); this.clearFig(cat); } this.keep(); this.planUp = false;
  }

  // ------------------------------------------------------------------ got you: tickle it out of them
  async caughtThem(f) { this.hit = f.id; this.keep('tickle'); for (const o of this.figs.values()) { o.think?.remove(); if (o !== f) this.hop(o.el.firstChild); } this.play('cheer'); this.hop(f.el.firstChild, 'shake'); await this.wait(900); if (this.alive) await this.tickle(); }
  async tickle() {
    const id = this.hit, spots = crumbsOn(this.case, id);
    this.brushed ||= []; this.setPhase('tickle'); this.keep('tickle');
    const { sheet, foot, ink, face } = this.footSheet(id, 'tickle');
    const draw = () => printMarks(ink, this.save.feet[id] || [], {});
    requestAnimationFrame(draw); const place = this.placeSheet;
    this.placeSheet = () => { place(); draw(); };
    this.say('cat_tickle');
    const bits = spots.map(([x, y], i) => {
      const crumb = press('cm-tickle-spot', 'Brush off crumb ' + (i + 1));
      crumb.style.left = x * 100 + '%'; crumb.style.top = y * 100 + '%';
      crumb.style.setProperty('--i', i);
      crumb.append(pic(COOKIE)); crumb.hidden = this.brushed.includes(i); foot.append(crumb);
      return crumb;
    });
    // Test a segment, so a quick little stroke right across two crumbs gets
    // both. Each crumb can be brushed once, in any order, even after a break.
    await this.until(done => {
      let last = null;
      const brush = i => {
        if (this.phase !== 'tickle' || !this.brushed || this.brushed.includes(i)) return;
        const crumb = bits[i];
        this.brushed.push(i);
        this.crumbs(crumb, 4); crumb.hidden = true;
        this.hop(foot, 'wiggle'); face.classList.add('is-laughing');
        clearTimeout(this.giggleOff);
        if (this.brushed.length >= spots.length) { done(); return; }
        this.play(this.brushed.length === 1 ? 'squeak' : this.laughOf(id));
        this.giggleOff = setTimeout(() => face.classList.remove('is-laughing'), 870);
        this.keep('tickle');
      };
      const rub = e => {
        if (e.type === 'pointerdown') {
          if (last || e.button > 0) return;
          last = { id: e.pointerId, x: e.clientX, y: e.clientY };
          try { sheet.setPointerCapture(e.pointerId); } catch {}
        }
        if (!last || last.id !== e.pointerId) return;
        const dx = e.clientX - last.x, dy = e.clientY - last.y;
        const r = foot.getBoundingClientRect(), tolerance = Math.max(34, r.width * .14);
        for (const [i, [u, v]] of spots.entries()) {
          const x = r.left + r.width * u - last.x, y = r.top + r.height * v - last.y;
          const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy || 1)));
          if (Math.hypot(x - t * dx, y - t * dy) <= tolerance) brush(i);
        }
        last.x = e.clientX; last.y = e.clientY;
      };
      for (const t of ['pointerdown', 'pointermove']) sheet.addEventListener(t, rub);
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) sheet.addEventListener(t, e => {
        if (last?.id === e.pointerId) { if (e.type === 'pointerup') rub(e); last = null; }
      });
      bits.forEach((crumb, i) => crumb.addEventListener('click', e => { if (!e.detail) brush(i); }));
    });
    if (!this.alive) return;
    this.brushed = null; this.over = this.counts(id); face.classList.add('is-laughing');
    this.play(laughFor(id, 'giggles')); await this.wait(650);
    if (!this.alive) return; void this.closeSheet(); await this.joke();
  }
  async joke(photo = null) {
    // Picking a picture off the wall retells that exact joke, including the
    // drawing from that night, without awarding or washing anything again.
    this.setPhase('joke');
    const id = photo?.who || this.hit, over = photo ? false : this.over ?? this.counts(id);
    const entry = photo || this.save.caught.at(-1);
    this.over = undefined; const stage = el('cm-stage'), actor = el('cm-actor'), body = pic(catArt('stand-' + id)); actor.append(body); stage.append(el('cm-glow'), actor); this.root.append(stage); this.stage = stage;
    this.placeStage = () => { const s = this.L.stage, h = s.h * (.5 + PEOPLE[id].size * .5); actor.style.transform = `translate(${s.x}px,${s.y}px)`; body.style.height = h + 'px'; }; this.placeStage();
    const tracks = el('cm-story-prints');
    stage.append(tracks);
    void footprint(id, entry.marks, .5).then(p => {
      if (this.stage !== stage || !this.alive) return;
      for (let i = 0; i < 3; i++) {
        const step = stamp(p, 'cm-story-print');
        step.style.setProperty('--i', i); tracks.append(step);
      }
    });
    const joke = entry.joke; await this.wait(450); if (!this.alive) return; this.hop(body, 'shake'); this.play('squeak'); await this.wait(620); if (!this.alive) return;
    const src = catArt(joke); await picture(src); if (!this.alive) return; body.src = src; this.hop(body, 'pop'); this.play(PEOPLE[id].joke.sound); this.crumbs(body, 12); let hops = 0;
    const more = () => { if (hops++ > 6) return; this.hop(body); this.play(PEOPLE[id].joke.sound); this.crumbs(body, 8); }; stage.addEventListener('pointerdown', more);
    await this.wait(3000, true); if (!this.alive) return; stage.removeEventListener('pointerdown', more);
    if (photo) {
      stage.remove(); this.stage = this.placeStage = null; this.setPhase('again'); return;
    }
    await this.finish(stage, over);
  }
  /** Found and tickled: that was her part. It is on the wall now, before the joke. True when nobody is left to find. */
  counts(id) {
    const s = this.save, c = this.case, entry = { who: id, marks: s.feet[id] || [], at: Date.now(), joke: jokeArt(id, s.caught.filter(x => x.who === id).length) }; s.caught = [...s.caught, entry].slice(-12);
    if (!this.found.includes(id)) this.found.push(id);
    if (thieves(c).some(x => !this.found.includes(x))) { this.keep('look'); return false; }
    s.solved++; if (!this.tested.length) s.first++; s.casts = [...s.casts, c.cast].slice(-4); s.plans = [...s.plans, c.plan].slice(-4); s.kinds = [...s.kinds, c.kind].slice(-4);
    for (const x of this.found) delete s.feet[x]; this.savedPhase = null; s.now = null; this.kept = saveCat(s); return true;
  }
  async finish(stage, over) {
    const c = this.case;
    if (!over) { await this.hang(stage); if (!this.alive) return; this.say('cat_more'); for (const f of this.figs.values()) { f.el.remove(); } this.figs.clear(); this.clearTrails(); await this.look(true); return; }
    const cat = c.thief !== 'chellar' && !thieves(c).includes('chellar') && !this.planSeen;
    this.setLine(c.cast); for (const f of this.figs.values()) { f.think?.remove(); f.el.classList.remove('is-clear'); } await this.hang(stage); if (!this.alive) return;
    if (cat) { this.setPhase('after'); await this.showPlan(true); if (!this.alive) return; }
    await this.again();
  }
  /** Their picture goes up on the wall, with the foot that gave them away. */
  async hang(stage) {
    this.drawFrames(); const frame = this.frames.lastChild, r = this.L.frames[Math.min(this.L.frames.length, this.save.caught.length) - 1]; stage.classList.add('is-going'); this.placeStage = null;
    frame?.animate?.([{ transform: `translate(${this.L.W / 2 - r.x - r.w / 2}px,${this.L.H / 2 - r.y}px) scale(4)`, opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'none' }], { duration: calm() ? 1 : 760, easing: 'cubic-bezier(.4,0,.3,1)' }); await this.wait(760); if (!this.alive) return; stage.remove(); this.stage = null; this.play('place');
  }
  /** Who should come and have their feet painted next? The door is always there too. */
  async again() {
    this.setPhase('again'); this.case = null; this.clearTrails(); this.setCookies(0);
    this.thing.hidden = true; this.setLine([]); this.root.classList.add('is-gallery');
    this.drawFrames(); this.say('cat_again');
    const friends = nextFaces(this.save);
    while (this.alive) {
      const row = el('cm-again');
      const choice = await this.until(done => {
        const hunt = press('cm-invite cm-rematch', 'Find Chellar again', () => done('seek'));
        hunt.append(pic('assets/art/final/riverlight/cat-peek.webp'), pic('assets/art/final/hide/blanket-cover-v1.webp'), pic(catArt('print-chellar')));
        row.append(hunt);
        for (const id of friends) {
          const b = press('cm-invite', 'Paint ' + id, () => done(id));
          b.append(pic(catArt('sole-' + id), 'cm-invite-sole'), pic(catArt('face-' + id + '-hold'), 'cm-invite-face'));
          row.append(b);
        }
        this.root.append(row);
      });
      row.remove(); if (!this.alive || !choice) return;
      this.play('tap');
      if (choice !== 'seek') {
        this.root.classList.remove('is-gallery');
        await this.begin(choice); return;
      }
      // The quick game borrows the latest painted feet, including washed ones
      // kept in the frames. No new cookie case, no change to the album.
      const feet = { ...this.save.feet };
      for (const f of [...this.save.caught].reverse()) feet[f.who] ||= f.marks;
      const cast = [...new Set(['chellar', ...(this.save.casts.at(-1) || []), ...Object.keys(feet)])];
      const n = this.save.solved + this.solo++, choices = Object.keys(PLANS).filter(p => p !== this.save.plans.at(-1));
      const plan = choices[(n - 1) % choices.length];
      await this.seek(null, { feet, case: { n, cast, plan } });
      if (!this.alive) return;
      this.setPhase('again');
    }
  }

  // ------------------------------------------------------------------ hands, light, cord
  wire() {
    const r = this.root; let cord = null;
    r.addEventListener('contextmenu', e => e.preventDefault()); for (const t of ['pointerdown', 'pointermove']) r.addEventListener(t, () => this.touched(), true);
    r.addEventListener('pointerdown', e => { if (this.phase === 'dark' && !e.target.closest('.btn')) { this.light = e.pointerId; this.torch(this.point(e)); } });
    r.addEventListener('pointermove', e => { if (this.light === e.pointerId) this.torch(this.point(e)); const h = this.held; if (!h || e.pointerId !== h.id) return; h.p = this.point(e); h.moved = Math.max(h.moved, Math.hypot(h.p.x - h.start.x, h.p.y - h.start.y)); if (h.moved > 14 && !h.up) this.lift(h); });
    for (const t of ['pointerup', 'pointercancel']) r.addEventListener(t, e => { if (this.light === e.pointerId) { this.light = null; this.torch(null); } if (this.held?.id === e.pointerId) this.letGo(t === 'pointercancel'); });
    this.cord.addEventListener('pointerdown', e => { if (this.phase !== 'ready') { this.hop(this.cord.firstChild, 'nod'); return; } cord = { id: e.pointerId, y: e.clientY }; try { this.cord.setPointerCapture(e.pointerId); } catch { /* synthetic */ } });
    this.cord.addEventListener('pointermove', e => { if (cord?.id !== e.pointerId) return; const d = Math.max(0, Math.min(70, e.clientY - cord.y)); this.cord.style.translate = `0 ${d}px`; });
    const pull = () => { if (!cord) return; cord = null; this.cord.style.translate = ''; this.hop(this.cord.firstChild, 'nod'); const go = this.pulled; this.pulled = null; go?.(); };
    this.cord.addEventListener('pointerup', pull); this.cord.addEventListener('pointercancel', () => { cord = null; this.cord.style.translate = ''; }); this.cord.addEventListener('keydown', e => { if (e.key === 'Enter') { cord = {}; pull(); } });
    this.doorway.addEventListener('pointerdown', () => { if (this.phase !== 'look' || this.case?.trick !== 'door') return; void this.nab(); });
    this.quilt.addEventListener('click', () => { if (this.phase === 'look' && this.quilt.classList.contains('is-lump')) void this.unwrap(); });
  }
  centre(node) { const r = node.getBoundingClientRect(), o = this.root.getBoundingClientRect(); return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2 }; }
  touched() { this.patience?.touch(); if (!this.hand.hidden) this.stopHand(); }
  /** Whoever she tries, whichever foot she is on: each is a step on, and help starts again from there. */
  idle() {
    const p = this.patience = new Patience(IDLE_MS, 9000); let was = performance.now();
    this.idleTimer = setInterval(() => {
      if (!this.alive) return; const now = performance.now(), dt = Math.min(900, now - was); was = now; p.first = FIRST_MS[this.phase] || IDLE_MS;
      if (p.tick(dt, [this.phase, this.now, this.sheet ? !!this.sheet.querySelector('.cm-next')?.disabled : '', this.nest?.opened.length, this.brushed?.length, this.tested?.length, this.found?.length].join(':'), document.hidden || !!this.held || !!this.carried || !this.hand.hidden || !!document.querySelector('.play-entry-cover,[role="dialog"]'))) this.help(p.shown);
    }, 400);
  }
  help(n = 1) {
    const at = n => this.centre(n), L = this.L;
    if (this.phase === 'seek') { this.nestHint?.(n); return; }
    if (this.phase === 'paint' && this.sheet) { const f = this.sheet.querySelector('.cm-foot').getBoundingClientRect(), o = this.root.getBoundingClientRect(), p = (x, y) => ({ x: f.left - o.left + f.width * x, y: f.top - o.top + f.height * y }); if (this.sheet.querySelector('.cm-next').disabled) this.showHand(p(.35, .4), p(.5, .6), p(.65, .4)); else { const b = at(this.sheet.querySelector('.cm-next')); this.showHand(b, b); } return; }
    if (this.phase === 'ready') { if (n === 1) this.say('kite_gu_khench'); const p = at(this.cord); this.showHand(p, { x: p.x, y: p.y + 70 }); return; }
    if (this.phase === 'dark') { if (!this.beam) { this.showHand({ x: L.W * .3, y: L.H * .8 }, { x: L.W * .6, y: L.H * .8 }); } return; }
    if (this.phase === 'look') {
      const c = this.case, main = this.chosen || this.open()[0]; if (!main) return;
      const on = main.after?.length ? main.after : main.spots, s = on[Math.floor(on.length / 2)];
      this.inspect(main); if (n <= 2) this.say('cat_try');
      if (n === 1) { this.showHand(s, s); return; }
      const goal = hides(c) ? c.trick === 'door' ? this.doorway : this.quilt.firstChild : this.figs.get(main.who)?.img;
      if (goal) this.showHand(s, at(goal));
      return;
    }
    if (this.phase === 'tickle' && this.sheet) {
      const bits = [...this.sheet.querySelectorAll('.cm-tickle-spot:not([hidden])')];
      if (!bits.length) return;
      const p = at(bits[0]), q = at(bits[1] || bits[0]);
      this.showHand({ x: p.x - 22, y: p.y }, p, q);
      return;
    }
    if (this.phase === 'again') { const b = this.root.querySelector('.cm-invite'); if (b) { const p = at(b); this.showHand(p, p); } }
  }
  showHand(...points) {
    const h = this.hand; h.hidden = false; const f = p => `translate(${p.x}px,${p.y}px)`, tap = points.every(p => p.x === points[0].x && p.y === points[0].y);
    const frames = tap ? [{ transform: f(points[0]) + ' scale(1.25)', opacity: 0 }, { transform: f(points[0]), opacity: 1, offset: .3 }, { transform: f(points[0]) + ' scale(.82)', opacity: 1, offset: .5 }, { transform: f(points[0]), opacity: 1, offset: .7 }, { transform: f(points[0]) + ' scale(1.2)', opacity: 0 }]
      : [{ transform: f(points[0]) + ' scale(1.2)', opacity: 0 }, { transform: f(points[0]), opacity: 1, offset: .15 }, ...points.slice(1).map((p, i) => ({ transform: f(p), opacity: 1, offset: .15 + .7 * (i + 1) / (points.length - 1) })), { transform: f(points.at(-1)) + ' scale(1.2)', opacity: 0 }];
    if (!h.animate) { h.style.transform = f(points.at(-1)); setTimeout(() => this.stopHand(), 1600); return; }
    this.handMove = h.animate(frames, { duration: tap ? 1500 : 2200, iterations: 2, easing: 'ease-in-out' }); this.handMove.finished.then(() => this.stopHand()).catch(() => {});
  }
  stopHand() { this.handMove?.cancel(); this.handMove = null; this.hand.hidden = true; }

  async leave() { if (this.paper && this.now) { this.save.feet[this.now] = this.paper.marks; } if (this.case && this.savedPhase) await this.keep(); await this.kept; }
  destroy() {
    this.alive = false; clearInterval(this.idleTimer); clearTimeout(this.giggleOff); for (const t of this.timers) clearTimeout(t); for (const stop of [...this.stops]) stop(); if (this.held?.raf) cancelAnimationFrame(this.held.raf); cancelAnimationFrame(this.raf);
    this.handMove?.cancel(); this.resize?.disconnect(); this.paper?.destroy(); this.home?.destroy?.(); this.mute?.destroy?.(); sfx.stopScratch?.(); this.root?.remove(); forget();
  }
}
function loadStyles() {
  if ([...document.querySelectorAll('link[rel="stylesheet"]')].some(l => /css\/next\/cat\.css/.test(l.href))) return Promise.resolve();
  return new Promise(done => { const l = el('', 'link'); l.rel = 'stylesheet'; l.href = './css/next/cat.css'; l.onload = l.onerror = done; setTimeout(done, 1500); document.head.append(l); });
}

let game = null;
export const catMystery = {
  id: 'cat-mystery',
  async mount(host) { await loadStyles(); game = new Mystery(host); await game.start(); },
  unmount() { game?.destroy(); game = null; },
  async beforeLeave() { await game?.leave(); return true; },
  async beforeBreak() { await game?.leave(); return true; },
  busy() { return !!game?.held || !!game?.carried || !!game?.paper?.live; },
  onBack() { void router.go('map', {}, { dir: 'right' }); },
  get _game() { return game; },
};
export default catMystery;
