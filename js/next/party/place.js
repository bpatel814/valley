// The party (route `party`). The yard where she puts it together, and where it happens.
//
// What is missing can be seen: a rope with no lights, a rocket with nothing on it, a stand
// with no ice cream. Touching an empty place takes her to the room where that thing is
// made; it comes back here in her own marks and somebody does something with it at once.
// When nothing is missing, evening falls, everybody comes, and it goes wrong exactly once.
// Which party, who and what goes wrong: newyear.js, bear.js. This file is the yard.
import router, { homeButton, muteButton } from '../../world/router.js';
import { prefersReducedMotion } from '../../world/scene.js';
import { personPose } from '../../data/people.js';
import { PHRASES } from '../../data/phrases.js';
import bus from '../../world/bus.js';
import settings from '../../state/settings.js';
import sfx from '../../audio/sfx.js';
import speech, { hasOwnLine } from '../../audio/speech.js';
import { pictureOf } from '../entry.js';
import { POSE_SIZE, poseFor } from '../ba/plan.js';
import { sendFor, backHome, canFulfill } from '../asks.js';
import { PARTIES, needsOf, missing, isReady, picksFor, askFor } from './plan.js';
import { loadParty, saveParty, todayKey, goTo } from './save.js';
import { thing } from './things.js';
import { Sparks } from './sparks.js';
import { Patience } from '../patience.js';

export const ART = 'assets/art/final/';
const SCRIPT = { newyear: () => import('./newyear.js'), bear: () => import('./bear.js'), uttarayan: () => import('./uttarayan.js'), chellar: () => import('./chellar.js') };
const YARD = ['next/party/yard', 'next/party/yard-near', 'next/party/yard-tall'];
const CHILD = { veer: .75, ishan: .57 }; // the children are painted as tall as the grown-ups
export const make = (tag, cls = '', html = '') => { const el = document.createElement(tag); if (cls) el.className = cls; if (html) el.innerHTML = html; return el; };
export const press = (cls, label) => { const b = make('button', cls); b.type = 'button'; b.setAttribute('aria-label', label); return b; };
export const PENCIL = '<svg class="np-pencil" viewBox="0 0 64 64" aria-hidden="true"><path d="M12 52 17 36 44 9q4-4 8 0l3 3q4 4 0 8L28 47Z" fill="#ffd34d" stroke="#5a3a2c" stroke-width="4" stroke-linejoin="round"/><path d="m12 52 5-16 11 11Z" fill="#fff3dc" stroke="#5a3a2c" stroke-width="4" stroke-linejoin="round"/></svg>';

function dress() {
  let link = [...document.querySelectorAll('link[rel="stylesheet"]')].find(l => /css\/next\/party\.css/.test(l.href));
  if (link) return link.sheet ? Promise.resolve() : new Promise(done => { link.addEventListener('load', done, { once: true }); link.addEventListener('error', done, { once: true }); });
  link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: './css/next/party.css' });
  const ready = new Promise(done => { link.onload = link.onerror = done; }); document.head.append(link); return ready;
}

export class Place {
  constructor(host) { this.host = host; this.alive = true; this.timers = new Set(); this.people = new Map(); this.needs = new Map(); this.phase = 'open'; this.handAt = 0; this.patience = new Patience(6000, 8000); }
  later(fn, ms) { const id = setTimeout(() => { this.timers.delete(id); if (this.alive) fn(); }, ms); this.timers.add(id); return id; }
  drop(id) { clearTimeout(id); this.timers.delete(id); }
  /** Resolves while she is here. If she leaves, whatever was being told simply stops. */
  wait(ms) { return new Promise(done => this.later(done, ms)); }
  get calm() { return prefersReducedMotion(); }
  get tall() { return this.root.clientHeight > this.root.clientWidth; }
  /** Which of the three pages this is: on its side, upright, or a phone held upright. */
  get shape() { const k = this.root.clientWidth / this.root.clientHeight; return k > 1 ? 0 : k > .6 ? 1 : 2; }
  move(el, frames, opts) { return this.calm ? null : el?.animate?.(frames, opts) || null; }
  async glide(el, frames, opts) { const m = this.move(el, frames, opts); if (m) await m.finished.catch(() => {}); if (!this.alive) await new Promise(() => {}); }
  play(name, scene) { try { sfx.play(name, scene); } catch { /* quiet is fine */ } }
  say(...keys) { const key = keys.find(k => k && PHRASES[k]); return key && !settings.get().muted ? speech.say(key) : Promise.resolve(); }
  /** A line about this party (counter-lines.js), waited for. Nobody has read it out yet: then a sound, and the acting. */
  async tell(part, sound) {
    const key = 'party_' + this.now.id + '_' + part; this.told ||= {}; if ((this.told[key] = (this.told[key] || 0) + 1) > 2) return;
    if (sound && !await hasOwnLine(key).catch(() => false)) this.play(sound); if (this.alive) await Promise.race([Promise.all([this.say(key), this.wait(700)]), this.wait(3600)]);
  }
  hush() { try { speech.cancel?.(); } catch { /* quiet */ } }

  /**
   * A touch that slides is still a touch. She pulls a thing, rubs it, or her finger drifts, and then
   * the browser sends no click at all: if none has come by the time she has let go, it is sent.
   */
  slides(root) {
    let on = null; root.addEventListener('click', e => { if (on && on.b.contains(e.target)) on = null; }, { capture: true });
    root.addEventListener('pointerdown', e => { const b = e.isPrimary && !e.button && e.target.closest?.('button'); on = b ? { b, id: e.pointerId, x: e.clientX, y: e.clientY } : null; }, { capture: true });
    root.addEventListener('pointerup', e => {
      const was = on; if (!was || e.pointerId !== was.id || Math.hypot(e.clientX - was.x, e.clientY - was.y) < 6) return;
      const r = was.b.getBoundingClientRect(), near = Math.max(40, Math.min(r.width, r.height) * .5); if (e.clientX < r.left - near || e.clientX > r.right + near || e.clientY < r.top - near || e.clientY > r.bottom + near) return;
      this.later(() => { if (on !== was) return; on = null; if (was.b.isConnected && this.phase !== 'show') was.b.click(); }, 90);
    }, { capture: true });
  }

  /** `id`: the stage she touched, when two are up. */
  async start({ id = '' } = {}) {
    backHome();
    const save = await loadParty(); if (!this.alive) return;
    this.save = goTo(save, id); this.now = save.now;
    if (!this.now || (id && id !== this.now.id)) {
      // An old shortcut or a return from an expired errand. The router refuses
      // navigation during mount, so go home once this transition is over.
      const home = () => { if (this.alive) void router.go('map', {}, { dir: 'right' }); };
      if (router.isMoving()) this.cancelHome = bus.once('screen:enter', home);
      else home();
      return;
    }
    this.spec = PARTIES[this.now.id];
    const [script] = await Promise.all([SCRIPT[this.now.id](), dress()]); if (!this.alive) return;
    this.script = script.default;
    const root = this.root = make('main', 'next-party'); root.dataset.party = this.now.id; this.host.setAttribute('aria-label', this.spec.label);
    const [wide, tall, phone = tall] = this.script.yard || YARD; root.append(pictureOf(ART + wide + '.webp', 'np-yard is-wide'), pictureOf(ART + tall + '.webp', 'np-yard is-tall'), pictureOf(ART + phone + '.webp', 'np-yard is-phone'));
    this.dusk = make('div', 'np-dusk'); for (let i = 0; i < 34; i++) { const s = make('i'); s.style.cssText = `left:${(i * 37 + 9) % 98}%;top:${(i * i * 5 + i * 11) % 44}%;--late:${(i * 83 % 40) / 10}s;--big:${3 + i * 5 % 4}px`; this.dusk.append(s); }
    this.sky = make('canvas', 'np-sky'); this.behind = make('div', 'np-behind'); this.rope = make('div', 'np-rope'); this.floor = make('div', 'np-floor'); this.air = make('div', 'np-air');
    this.hand = pictureOf(ART + 'ui/hand.webp', 'next-hand'); this.hand.hidden = true; this.home = homeButton(); this.mute = muteButton();
    root.append(this.dusk, this.sky, this.behind, this.rope, this.floor, this.air, this.hand); this.host.append(root, this.home, this.mute);
    this.sparks = new Sparks(this.sky, { calm: this.calm });
    const touch = e => {
      if (e.type !== 'pointerdown' && !e.buttons) return; this.handAt = performance.now(); this.hand.hidden = true; this.patience.touch();
      // Tapping about where nothing answers: she is looking for it, so it is shown as soon as she rests.
      if (e.type === 'pointerdown' && ['build', 'ready'].includes(this.phase) && !e.target.closest?.('button')) this.patience.fumble();
    };
    for (const type of ['pointerdown', 'pointermove']) root.addEventListener(type, touch, { capture: true });
    this.slides(root);
    const newDay = this.now.day !== todayKey(); this.now.visits++; this.now.day = todayKey(); this.newDay = newDay && this.now.visits > 1;
    await this.lend(); if (!this.alive) return;
    this.script.build(this); for (const need of needsOf(this.now.id)) this.dressNeed(need);
    void saveParty(this.save);
    this.watch();
    // The router shows the yard as soon as this returns; the welcome plays to somebody.
    this.busy = true; void this.wait(700).then(() => { this.busy = false; return this.arrivals(); });
  }

  /** The family covers just the missing errands the rooms cannot do anymore. */
  async lend() {
    const closed = missing(this.now).filter(n => !canFulfill(n)); if (!closed.length || this.now.held) return;
    const { standIn } = await import('./standin.js'); for (const [i, need] of closed.entries()) this.now.made[need.kind] = standIn(need, Date.now() + i);
  }

  // ------------------------------------------------------------------ where things stand
  /** `spots`: [x, foot, height] in hundredths of the yard: on its side, upright, on an upright phone. */
  at(el, [wide, tall, phone = tall]) { el.classList.add('np-at'); for (const [k, s] of [['w', wide], ['t', tall], ['p', phone]]) { el.style.setProperty(`--${k}x`, s[0] + '%'); el.style.setProperty(`--${k}f`, 100 - s[1] + '%'); el.style.setProperty(`--${k}h`, s[2] + '%'); } el.style.zIndex = Math.round([wide, tall, phone][this.shape][1]); return el; }
  prop(src, spots, cls = '', on = this.floor) { const el = this.at(make('span', 'np-prop ' + cls), spots); el.append(pictureOf(ART + src)); on.append(el); return el; }
  /** An empty place she can fill. The script says where; what stands in it is hers. */
  need(kind, spots, cls = '', on = this.floor) { const b = press('np-need np-need--' + kind + ' ' + cls, needsOf(this.now.id).find(n => n.kind === kind).label); if (spots) this.at(b, spots); const inner = make('span', 'np-inner'); b.append(inner); on.append(b); b.addEventListener('click', () => this.tapNeed(kind)); this.needs.set(kind, { b, inner }); return b; }
  dressNeed(need) {
    const { b, inner } = this.needs.get(need.kind), made = this.now.made[need.kind]; inner.replaceChildren();
    b.classList.toggle('is-empty', !made); b.classList.toggle('is-coming', !!made && !made.seen);
    if (made) inner.append(thing(need.kind, made)); this.script.dress?.(this, need.kind, made, inner);
  }

  person(id, spots, { pose = 'standing', on = this.floor, size, art, extra = {}, label = id, tap } = {}) {
    const b = press('np-person', label); b.dataset.who = id; this.at(b, spots); const body = make('span', 'np-body'), img = make('img'); img.alt = ''; img.draggable = false; body.append(img); b.append(body); on.append(b);
    const p = { id, b, body, img, base: pose, extra, own: !!art, art: art || (name => personPose(id, name)), size: size || (name => POSE_SIZE[id + '/' + name] || CHILD[id] || 1) }; this.people.set(id, p); this.wear(p, pose);
    b.addEventListener('click', () => { if (this.phase === 'show') return; if (this.busy) { this.hop(id, .6); return; } if (tap) tap(p); else { this.play(sfx.familyCue?.(id) || 'pop'); this.hop(id); } });
    return p;
  }
  wear(p, pose) { const own = p.extra[pose], name = p.own ? pose : poseFor(p.id, pose); p.img.src = own ? own[0] : p.art(name); p.b.style.setProperty('--size', own ? own[1] : p.size(name)); p.b.style.setProperty('--shift', (own?.[2] || 0) + '%'); p.b.style.setProperty('--lift', (own?.[3] || 0) + '%'); p.now = pose; }
  /** A pose for a moment, or (no `ms`) from now on. */
  pose(id, name, ms = 0) { const p = this.people.get(id); if (!p) return; this.drop(p.back); this.wear(p, name); if (ms) p.back = this.later(() => this.wear(p, p.base), ms); else p.base = name; }
  hop(id, k = 1) { const el = typeof id === 'string' ? this.people.get(id)?.body : id; return this.move(el, [{ transform: 'none' }, { transform: 'scale(1.07,.9)', offset: .2 }, { transform: `translateY(${-8 * k}%) scale(.96,1.06)`, offset: .5 }, { transform: 'none' }], { duration: 430, easing: 'ease-out' }); }
  everybody(fn, gap = 0) { [...this.people.keys()].forEach((id, i) => gap ? this.later(() => fn(id, i), i * gap) : fn(id, i)); }
  box(el) { const a = this.root.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2, w: r.width, h: r.height, top: r.top - a.top, bottom: r.bottom - a.top }; }
  /** Throw a copy of something in a curve. Resolves when it lands. */
  async throwTo(el, from, to, { ms = 620, arc = 120, spin = 0, scale = 1, size = 90, ease = 'linear' } = {}) {
    Object.assign(el.style, { position: 'absolute', left: -size / 2 + 'px', top: -size / 2 + 'px', width: size + 'px', height: size + 'px' }); this.air.append(el);
    const at = t => ({ transform: `translate(${from.x + (to.x - from.x) * t}px,${from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * arc}px) rotate(${spin * t}deg) scale(${1 + (scale - 1) * t})` });
    el.style.transform = at(1).transform; await this.glide(el, Array.from({ length: 13 }, (_, i) => at(i / 12)), { duration: ms, easing: ease });
  }

  // ------------------------------------------------------------------ what is missing
  async tapNeed(kind) {
    if (this.leaving) return;
    const need = needsOf(this.now.id).find(n => n.kind === kind), { b, inner } = this.needs.get(kind);
    if (this.script.tap?.[kind]?.(this)) return;
    // An empty place answers at once, whatever joke is still running. What she made can wait its turn.
    if (this.now.made[kind]) { if (this.busy) { if (this.phase !== 'show') this.hop(inner, .5); return; } this.hop(inner, 1.2); await this.once(() => this.script.again?.[kind]?.(this)); return; }
    this.play('wall_toe'); this.hop(inner, 1); this.pose(this.spec.host, 'cheer', 900);
    if (need.pick) { await this.choose(need, b); return; }
    await this.go(need, askFor(need));
  }
  async go(need, params) {
    if (this.leaving) return; this.leaving = true;
    if (this.arriving) { Object.assign(this.arriving, { seen: true, home: true }); await saveParty(this.save); }
    await this.wait(this.calm ? 40 : 320);
    const moved = await sendFor(need.route, params, 'party', { party: this.now.id, kind: need.kind, word: need.word, id: need.id, host: this.spec.host });
    if (!moved && this.alive) {
      // A first read can put a room to sleep between the invitation and the tap.
      // Rebuild the stage with family help instead of pointing at a dead door.
      if (await router.go('party', { id: this.now.id }, { force: true })) return;
      this.leaving = false; this.play('shop_hmm'); this.hop(this.needs.get(need.kind).inner, .6);
    }
  }
  /** The rocket could carry anything: two ideas and a clean sheet. */
  async choose(need, b) {
    if (this.bubble) { this.bubble.remove(); this.bubble = null; return; }
    const [{ pictureById }, along] = await Promise.all([import('../along/pictures.js'), import('../along/save.js').then(m => m.loadAlong()).catch(() => null)]); if (!this.alive || this.bubble) return;
    const bubble = this.bubble = make('div', 'np-bubble'), half = [along?.now, ...(along?.aside || [])].map(sheet => sheet?.id).find(id => id && id !== 'own');
    const ids = [...new Set([...(half ? [half] : []), ...picksFor(need, along?.recent)])].slice(0, 2);
    for (const id of [...ids, 'own']) { const pic = pictureById(id), card = press('np-idea', id === 'own' ? 'A clean sheet of my own' : 'Draw a ' + pic.label); card.innerHTML = id === 'own' ? PENCIL : `<svg viewBox="0 0 100 100" aria-hidden="true">${pic.glyph.strokes.map(d => `<path d="${d}" fill="none" stroke="#8a5a3c" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>`; card.addEventListener('click', () => { this.play('tap'); void this.go(need, { id }); }); bubble.append(card); }
    const at = this.box(b); this.root.append(bubble); const w = bubble.offsetWidth, h = bubble.offsetHeight, x = Math.max(8, Math.min(this.root.clientWidth - w - 8, at.x - w * .72)); Object.assign(bubble.style, { left: x + 'px', top: Math.max(96, at.top - h * .72) + 'px' });
    this.move(bubble, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .7 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }); void this.say('ui_lets_draw');
  }
  /** One thing at a time: her second tap waits for the first joke to finish. */
  async once(fn) { if (this.busy) return; this.busy = true; await fn(); this.busy = false; if (this.next) { const next = this.next; this.next = null; await this.once(next); } }
  /** The big one is never lost: if a small joke is still running, it comes straight after. */
  begin(fn) {
    if (this.now.held) return;
    this.hush();
    if (this.busy) this.next = () => !this.now.held && fn();
    else void this.once(fn);
  }

  async arrivals() {
    const fresh = needsOf(this.now.id).filter(n => this.now.made[n.kind] && !this.now.made[n.kind].seen).sort((a, b) => this.now.made[a.kind].at - this.now.made[b.kind].at);
    if (fresh.length) await this.once(async () => {
      for (const need of fresh) { const { b } = this.needs.get(need.kind); this.arriving = this.now.made[need.kind]; b.classList.remove('is-coming'); await this.script.arrive[need.kind](this, b); Object.assign(this.now.made[need.kind], { seen: true, home: true }); this.arriving = null; void saveParty(this.save); await this.wait(350); }
    });
    if (this.now.held) { this.phase = 'after'; await this.once(() => this.script.after(this)); return; }
    if (isReady(this.now)) { await this.once(() => this.evening()); return; }
    this.phase = 'build'; if (!fresh.length) await this.script.visit?.(this); await this.whatsLeft();
  }
  /** What is still missing, shown while she stands there: every empty place gives a wriggle, and the
   * hand goes to the next one. The first time of all, first what this is about. */
  async whatsLeft() {
    const since = performance.now(), on = () => this.phase === 'build' && !this.leaving && !this.bubble && this.handAt < since; if (!missing(this.now).length || !on()) return;
    if (this.now.visits === 1 && !Object.keys(this.now.made).length) { this.pose(this.spec.host, this.script.hello || 'cheer', 2600); this.hop(this.spec.host, .6); await this.tell('start', this.script.hello || 'giggle'); if (!on()) return; }
    for (const [i, { kind }] of missing(this.now).entries()) { this.play(['wall_toe', 'drip', 'pop'][i % 3]); this.hop(this.needs.get(kind).inner, 1.1); await this.wait(330); if (!on()) return; }
    const next = this.ahead(); this.pose(this.spec.host, 'looking', 2000); this.point(next.el, next); this.patience.tick(0, next.key, true); this.patience.shown = 1; await this.tell(next.kind); this.patience.touch(); // that was the first sign; the next one is the hand
  }
  async evening() { this.phase = 'ready'; await this.script.ready(this); }
  /** Her last part is done: the party counts as given from here, whether or not she stays for
   * what comes of it. */
  async given() {
    if (!this.now.held) this.now.heldAt = Date.now();
    this.now.held ||= todayKey();
    const picture = this.now.made.picture;
    if (this.now.id === 'newyear' && picture && !picture.theirs) {
      this.save.sky = [...this.save.sky.filter(l => JSON.stringify(l) !== JSON.stringify(picture.lines)), picture.lines].slice(-3);
    }
    await saveParty(this.save);
  }
  /** Keep the last joke playable here, then let the stage rest. */
  async held() { this.now.times++; this.phase = 'after'; await this.given(); }

  // ------------------------------------------------------------------ she has stopped
  /** What she could do next: `key` is how far she has got, `el` what to touch, `pull` when it is
   * a thing to pull, `sign(quiet)` how it asks for her by itself. Null while nothing is wanted. */
  ahead() {
    // A runaway present or a kite still in the air has a real last step.
    // Once that is done nothing calls her back for a replay.
    if (this.now.held && !this.runaway && !this.flying) return null;
    if (this.bubble) return { key: 'ideas', el: this.bubble.children[Math.max(0, this.patience.shown - 1) % this.bubble.children.length] };
    if (this.phase !== 'build') return this.script.ask?.(this) || null;
    const left = missing(this.now); if (!left.length) return null;
    // The same place twice, first with a wriggle and then with the hand; after that the next one.
    const { kind } = left[(Math.max(1, this.now.visits) - 1 + Math.max(0, this.patience.shown - 1)) % left.length], { b, inner } = this.needs.get(kind);
    return { key: left.map(n => n.kind).join(), el: b, kind, sign: quiet => { if (!quiet) void this.tell(kind); this.hop(inner, 1); this.pose(this.spec.host, 'looking', 1300); } };
  }
  /** patience.js: help begins again whenever she gets further, ends with the hand doing the very
   * thing, goes on without a sound, and never stops for good. */
  watch() {
    let was = performance.now();
    const look = () => {
      const now = performance.now(), dt = Math.min(900, now - was), next = this.ahead(); was = now;
      const busy = !next || this.busy || this.leaving || document.hidden || !!document.querySelector('.play-entry-cover, [role="dialog"], dialog[open]') || router.isMoving() || !!speech.isSpeaking?.();
      if (this.patience.tick(dt, next ? next.key : this.phase, busy)) this.help(next);
      this.later(look, 400);
    };
    this.later(look, 400);
  }
  help(next) {
    const { shown, hushed } = this.patience, at = performance.now(); next.sign?.(hushed); if (shown < 2 && next.sign) return;
    this.later(() => { if (this.handAt < at && !this.leaving && next.el.isConnected) this.point(next.el, next); }, next.sign ? 520 : 0);
  }
  /** Something has just become hers to do: she is shown at once, and after that only if she stops. */
  async yourTurn(after = 700) {
    await this.wait(after); let next = this.ahead(); if (!next || this.busy || performance.now() - this.handAt < 900) return;
    if (this.phase === 'ready') void this.tell('ready'); this.patience.tick(0, next.key, true); next = this.ahead(); this.patience.shown = 2; this.help(next); this.patience.shown = 1;
  }
  point(el, { pull = false } = {}) {
    const at = this.box(el), far = Math.min(110, at.h * .5); this.hand.hidden = false; Object.assign(this.hand.style, { left: Math.min(this.root.clientWidth - 90, at.x) + 'px', top: at.y + 'px', width: '88px', height: '88px' });
    this.drop(this.handOff); this.move(this.hand, pull ? [{ opacity: 0, transform: 'translate(34px,46px)' }, { opacity: 1, transform: 'none', offset: .24 }, { transform: 'scale(.84)', offset: .36 }, { transform: `translate(${-far * .4}px,${far}px) scale(.84)`, offset: .7 }, { opacity: 1, transform: `translate(${-far * .4}px,${far}px)`, offset: .8 }, { opacity: 0, transform: `translate(${-far * .4}px,${far}px)` }]
      : [{ opacity: 0, transform: 'translate(34px,46px)' }, { opacity: 1, transform: 'none', offset: .3 }, { transform: 'scale(.84)', offset: .42 }, { transform: 'none', offset: .54 }, { transform: 'scale(.84)', offset: .66 }, { opacity: 0 }], { duration: 2300, easing: 'ease-in-out' }); this.handOff = this.later(() => { this.hand.hidden = true; }, 2280);
  }
  stop() {
    this.cancelHome?.();
    this.alive = false; for (const id of this.timers) clearTimeout(id); this.timers.clear(); this.script?.stop?.(this); this.sparks?.destroy(); this.hush();
    this.home?.destroy?.(); this.mute?.destroy?.(); this.root?.remove();
  }
}

let place = null;
export const screen = {
  id: 'party',
  async mount(host, params) { place = new Place(host); await place.start(params || {}); },
  unmount() { place?.stop(); place = null; },
  busy: () => false,
  onBack() { if (place?.bubble) { place.bubble.remove(); place.bubble = null; return; } void router.go('map', {}, { dir: 'right' }); },
  get place() { return place; },
};
export default screen;
