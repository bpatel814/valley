// The music treehouse: listen, then your turn.
//
//   listen  the ear is out, the room goes quiet, and the family plays a little tune one by one.
//           Each of them puts their own face on the board as they play
//   turn    the pointing hand is out and everybody is waiting for her. She plays the same ones in
//           the same order. The right one sticks in its place; a wrong one bounces off, and she
//           goes on from where she was
//   pick    she did it! There is one more place now, and she picks who joins in
//   dance   long enough: the whole family dances to her tune, played the way she tapped it
//
// It grows with her: her tune gets longer, and once she copies well the last faces on the board
// close up and she keeps those in her head (music/tune.js). Without any sound it still works:
// whoever plays jumps in the light, and their face lands on the board.
// The painted piano unfolds here, in the same room and under the same play clock.
import router, { homeButton, muteButton, tapify } from '../world/router.js';
import { prefersReducedMotion } from '../world/scene.js';
import settings from '../state/settings.js';
import db from '../state/db.js';
import sfx from '../audio/sfx.js';
import music from '../audio/music.js';
import speech from '../audio/speech.js';
import { treehouseKit } from '../audio/treehouse.js';
import { pictureOf } from './entry.js';
import { bring, delivered, sentFor } from './asks.js';
import { Patience } from './patience.js';
import { fresh, goal, shut, listenBetter, song, evenly, restoredEar } from './music/tune.js';

const ART = 'assets/art/final/';
export const MUSIC_SAVE = 'next:music:v1';
export const PLAYERS = Object.freeze([
  { id: 'ba', name: 'Ba and her dhol', colour: '#f2645a', sound: 'mandir_dhol', rest: 'people/ba/clapping.webp', play: 'people/ba/dhol.webp', happy: 'people/ba/garba.webp' },
  { id: 'dada', name: 'Dada and his dandiya', colour: '#9a7fe0', sound: 'mandir_dandiya', rest: 'people/dada/dandiya.webp', play: 'people/dada/dandiya-clack.webp', happy: 'people/dada/laughing.webp' },
  { id: 'mama', name: 'Mama and her trumpet', colour: '#f5b21f', toot: [.9, .36], sound: 'mandir_trumpet', rest: 'people/mama/trumpet-rest.webp', play: 'people/mama/trumpet.webp', happy: 'people/mama/sing.webp' },
  { id: 'veer', name: 'Veer and his xylophone', colour: '#22b89a', sound: 'ding', rest: 'people/veer/looking.webp', play: 'people/veer/xylo.webp', happy: 'people/veer/jumprope.webp' },
].map(Object.freeze));
const PAINTED_ROOM = 'next/treehouse.webp', PAINTED_TALL = 'next/treehouse-tall.webp';
const XYLOPHONE = 'next/xylophone.webp', face = who => ART + 'next/cat/face-' + who + '-laugh.webp';
const NOTE = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M25 47V14l26-6v32" fill="none" stroke="#5a3a2c" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><circle cx="17" cy="48" r="9" fill="#5a3a2c"/><circle cx="43" cy="41" r="9" fill="#5a3a2c"/></svg>';

export const musicRoom = {
  id: 'next-music',
  mount(host, params = {}) {
    this._alive = true; this._keys = null; this._openKeys = !!params.piano; this._timers = new Set(); this._leaving = false; this._told = new Map(); this._tune = []; this._pos = 0; this._phase = ''; const mine = this._life = {};
    host.setAttribute('aria-label', 'Music treehouse');
    const el = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
    const root = this.root = el('div', 'next-music'); root.dataset.hands = 'free';   // a drum may be hit with a whole hand
    const room = el('div', 'next-music-painting');
    for (const [src, cls] of [[PAINTED_ROOM, 'is-wide'], [PAINTED_TALL, 'is-tall']]) room.append(pictureOf(ART + src, 'next-music-room ' + cls));
    this._piano = tapify(el('button', 'next-music-piano'), () => this.toPiano()); this._piano.type = 'button'; this._piano.setAttribute('aria-label', 'Play the treehouse piano');
    this._piano.append(pictureOf(ART + 'doors/birthday-piano-door.webp'));
    const cat = this._cat = pictureOf(ART + 'hide/resting-cat.webp', 'next-music-cat');
    const band = el('div', 'next-music-band');
    this._people = new Map();
    for (const player of PLAYERS) {
      const b = el('button', 'next-music-player next-music-player--' + player.id); b.type = 'button'; b.setAttribute('aria-label', player.name);
      const img = pictureOf(ART + player.rest); b.append(img); band.append(b);
      b.style.setProperty('--who', player.colour); b.dataset.pose = 'rest';
      const glow = el('i', 'next-music-glow'); glow.setAttribute('aria-hidden', 'true'); b.append(glow);
      if (player.toot) { const toot = el('i', 'next-music-toot'); toot.setAttribute('aria-hidden', 'true'); b.append(toot); }
      if (player.id === 'ba') b.append(pictureOf(ART + 'music-band/drum-v1.webp', 'next-music-prop'));
      if (player.id === 'veer') b.append(pictureOf(ART + XYLOPHONE, 'next-music-prop next-music-prop--xylophone'));
      for (const pose of [player.play, player.happy]) pictureOf(ART + pose);
      this._people.set(player.id, { player, b, img });
      b.addEventListener('pointerdown', event => { if (event.button === 0) this.touch(player.id, event.timeStamp); });
      b.addEventListener('click', event => { if (event.detail === 0) this.touch(player.id); });
    }
    this._hand = pictureOf(ART + 'ui/hand.webp', 'next-hand'); this._hand.hidden = true;
    this._home = homeButton(); this._mute = muteButton();
    // The board: whose turn it is, and the tune as a row of faces.
    this._board = el('div', 'next-music-board'); this._row = el('div', 'next-music-row');
    this._badge = tapify(el('button', 'next-music-badge'), () => { if (this._phase === 'turn') this.listen(); else this.hop(this._badge); }); this._badge.type = 'button'; this._badge.setAttribute('aria-label', 'Hear it again');
    this._badge.append(pictureOf(ART + 'next/music/listen.webp', 'is-ear'), pictureOf(ART + 'next/music/your-turn.webp', 'is-hand'), pictureOf(ART + 'stickers/draw_star.webp', 'is-star')); this._ear = tapify(el('button', 'next-music-badge is-again'), () => { if (this._phase === 'turn') this.listen(); }); this._ear.type = 'button'; this._ear.setAttribute('aria-label', 'Hear it again'); this._ear.append(pictureOf(ART + 'next/music/listen.webp', 'is-ear')); this._ear.hidden = true; this._board.append(this._badge, this._row, this._ear); this._board.hidden = true;
    room.append(this._piano); band.append(cat); root.append(room, band, this._board, this._hand, this._home, this._mute);
    host.append(root);
    this._bed = music.isPlaying?.(); music.stop?.(); // the band is the music here
    this._kit = treehouseKit();
    // Put away in the middle of a tune, it is played again from the start when she is back.
    this._hide = () => { if (this._keys) { if (document.hidden) this._keys.hush(); return; } if (document.hidden) { this._again = this._phase !== 'turn' && this._phase !== 'pick'; this.hush(); return; } if (this._again && this._save) { this._again = false; if (this._tune.length < 2 || this._phase === 'dance') this.begin(); else this.listen(); } };
    document.addEventListener('visibilitychange', this._hide);
    this.watch();
    void db.get('kv', MUSIC_SAVE).catch(() => null).then(raw => {
      if (this._life !== mine || !this._alive) return;
      this._save = restoredEar(raw);
      if (this._openKeys) void this.toPiano(true);
      else this.later(() => { if (!this._leaving && !this._keys) this.begin(); }, 700);
    });
  },
  later(fn, ms) { const id = setTimeout(() => { this._timers.delete(id); if (this._alive) fn(); }, ms); this._timers.add(id); return id; },
  /** The same, but only while the same bit of the game is going on. */
  soon(fn, ms) { const at = this._bit; return this.later(() => { if (this._bit === at) fn(); }, ms); },
  keep() {
    const next = restoredEar(this._save);
    this._writes = Promise.resolve(this._writes).then(() => db.put('kv', MUSIC_SAVE, next)).catch(e => console.info('[music] save skipped', e?.name));
    return this._writes;
  },
  say(key, most = 2) { const n = this._told.get(key) || 0; if (n >= most || speech.isSpeaking?.()) return; this._told.set(key, n + 1); void speech.say(key); },
  phase(name) { this.hush(); this._phase = name; this._bit = {}; this.root.dataset.phase = name; this._board.hidden = false; this._hand.hidden = true; if (name !== 'turn') { this._ear.hidden = true; this.light(null); } },
  hop(el, k = 1) { if (!prefersReducedMotion()) el?.animate?.([{ transform: 'none' }, { transform: `scale(${1 + .22 * k})`, offset: .4 }, { transform: 'none' }], { duration: 340, easing: 'ease-out' }); },

  // ------------------------------------------------------------------------ the game
  begin() { this._tune = fresh(this._save.tunes); this._row.replaceChildren(); this._new = true; this.listen(); },
  /** The band plays it. A face they have not put up yet goes up as they play. */
  listen() {
    this.phase('listen'); this._eager = 0; this._pos = 0; const closed = shut(this._save.ear, this._tune.length), fresh_ = this._new; this._new = false; this._open = new Set();
    if (!fresh_) this._tune.forEach((who, i) => this.token(i).classList.remove('is-right', 'is-next'));
    this.hop(this._badge); this.say('mu_listen');
    this.soon(() => this.play(evenly(this._tune), () => this.turn(), i => {
      const t = this.token(i), who = this._tune[i]; t.classList.remove('is-shut'); if (fresh_) this.toss(who, i); this.hop(t, 1.4); this.soon(() => t.classList.toggle('is-shut', i >= this._tune.length - closed), 520);
    }), 1050);
  },
  /** Hers now. */
  turn() {
    this.phase('turn'); this._pos = 0; this._taps = []; this._slips = 0; this._here = 0; this._shownIt = false; const closed = shut(this._save.ear, this._tune.length);
    this._tune.forEach((who, i) => { const t = this.token(i); t.classList.remove('is-right'); t.classList.toggle('is-shut', i >= this._tune.length - closed && !this._open?.has(i)); }); this.next(); this.hop(this._badge, 1.6); sfx.play('shop_pop'); this.say('mu_turn');
    PLAYERS.forEach((p, i) => this.soon(() => this.nod(p.id), 80 + i * 90));
  },
  next() {
    [...this._row.children].forEach((t, i) => t.classList.toggle('is-next', this._phase === 'turn' && i === this._pos)); this._ear.hidden = this._phase !== 'turn' || !this._row.querySelector('.is-shut');
    // In her very first tune the light on the floor says it too. After that the faces do, and then her ears.
    this.light(this._phase === 'turn' && !this._save.tunes ? this._tune[this._pos] : null);
  },
  light(who) { this.root.classList.toggle('is-shown', !!who); for (const [id, p] of this._people) p.b.classList.toggle('is-wanted', id === who); },
  /** She touches somebody: they always play. */
  touch(who, stamp) {
    if (!this._alive || this._leaving) return; this._hand.hidden = true; this._patience.touch(); this.hit(who);
    const now = performance.now(), at = stamp > 0 && stamp <= now ? stamp : now;
    if (this._phase === 'listen') { if (++this._eager < 2) { this.hop(this._badge); return; } this._tune.forEach((w, i) => this.token(i)); this.turn(); } // she cannot wait: then it is her turn
    if (this._phase === 'pick') { this.pick(who); return; } if (this._phase !== 'turn') return;
    const i = this._pos, want = this._tune[i], t = this.token(i), fits = who === want; this.toss(who, i, fits);
    if (!fits) { this._slips++; this._here++; this._open.add(i); this.soon(() => { t.classList.remove('is-shut'); if (!prefersReducedMotion()) t.animate?.([{ transform: 'none' }, { transform: 'translateX(-9px) rotate(-7deg)' }, { transform: 'translateX(9px) rotate(7deg)' }, { transform: 'none' }], { duration: 130, iterations: 2 }); sfx.play('shop_plop'); }, 230); this.soon(() => { this.nod(want, true); this.light(want); }, 620); return; }
    this._taps.push({ who, at }); this._pos++; this._here = 0; t.classList.add('is-right'); t.classList.remove('is-shut'); this.next(); if (this._pos < this._tune.length) return;
    // That was all of it. It counts now, whatever she does next. Three beats are a tune for a party.
    const beats = song(this._taps), s = this._save; s.ear = listenBetter(s.ear, { slips: this._slips, shown: this._shownIt }); s.best = Math.max(s.best, beats.length); const last = beats.length >= goal(s.tunes); if (last) s.tunes++; void this.keep();
    if (beats.length > 2) void bring('tune', { beats }, { quiet: true });
    this.did(beats, last);
  },
  did(beats, last) {
    this.phase('did'); this.next(); const all = [...this._row.children]; all.forEach((t, i) => this.soon(() => this.hop(t, 1.5), 260 + i * 80));
    this.soon(() => { sfx.play('success'); this.stars(last ? 0 : 6); for (const id of this._people.keys()) this.pose(id, 'happy', 1100); this.say('mu_yes', 3); }, 320);
    // Three are enough for a party that is waiting: they dance to it once, and it goes there.
    const party = beats.length > 2 && sentFor('tune'); if (beats.length > 2) void bring('tune', { beats }, party ? { after: 3400 + beats.at(-1).at, still: () => this._alive && !this._leaving && this._phase === 'dance' } : { after: 1500 });
    this.soon(() => last || party ? this.dance(beats, party ? 1 : 2) : this.asking(), 1750);
  },
  /** One more place on the board, and it is hers to fill. */
  asking() {
    this.phase('pick'); const plus = document.createElement('button'), who = pictureOf(face('ba')); let k = 0; plus.type = 'button'; plus.className = 'next-music-token is-plus'; plus.setAttribute('aria-label', 'Who comes next?'); plus.append(who);
    // Their faces go round and round in it: any of them will do.
    const round = () => { who.src = face(PLAYERS[++k % 4].id); this.soon(round, 520); }; this.soon(round, 520); plus.addEventListener('pointerdown', () => { this._patience.fumble(); this.hop(plus); PLAYERS.forEach((p, i) => this.soon(() => this.nod(p.id, true), i * 120)); }); this._row.append(plus); this.hop(plus, 2); sfx.play('pop'); this.say('mu_pick'); PLAYERS.forEach((p, i) => this.soon(() => this.nod(p.id), 300 + i * 160));
  },
  pick(who) {
    this._row.querySelector('.is-plus')?.remove(); this._tune.push(who); const i = this._tune.length - 1, t = this.token(i); this.phase('picked'); t.classList.add('is-right'); this.toss(who, i); this.soon(() => this.hop(t, 2), 240); this.pose(who, 'happy', 900); sfx.play('twinkle'); this.soon(() => this.listen(), 1150);
  },
  /** Her whole tune, the way she tapped it, twice, and everybody dances. (Once, when it is on its way to a party.) */
  dance(beats, rounds = 2) {
    this.phase('dance'); this._cat.src = ART + 'gags/chellar-roll.webp'; this.say('mu_song'); sfx.play('cheer'); this.stars(12);
    const round = (beats.at(-1).at || 0) + 620, twice = [...beats, ...rounds > 1 ? beats.map(b => ({ ...b, at: b.at + round })) : []];
    this.soon(() => this.play(twice, () => {
      for (const id of this._people.keys()) this.pose(id, 'happy', 1700); sfx.play('giggle'); this.stars(16); this.soon(() => { this._cat.src = ART + 'hide/resting-cat.webp'; this.begin(); }, rounds > 1 ? 2300 : 9000);
    }, i => { const n = beats.length; this.hop(this.token(i % n), 1.6); if (i % n === 0) this.stars(5); for (const p of PLAYERS) if (p.id !== twice[i].who) { this.pose(p.id, 'happy', 420); this.nod(p.id); } }), 900);
  },

  // ----------------------------------------------------------------------- the board
  /** The face at place i of the tune. Touch it and that very player answers. */
  token(i) {
    const who = this._tune[i]; let t = this._row.children[i]; if (t && t.dataset.who === who) return t;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'next-music-token'; b.dataset.who = who; b.style.setProperty('--who', this._people.get(who).player.colour); b.setAttribute('aria-label', this._people.get(who).player.name); b.append(pictureOf(face(who))); b.insertAdjacentHTML('beforeend', NOTE);
    b.addEventListener('pointerdown', () => { this._patience.touch(); this.hop(b); if (!b.classList.contains('is-shut')) this.nod(who, true); }); if (t) t.replaceWith(b); else this._row.append(b); return b;
  },
  /** Their face flies from whoever played to its place, and stays there or bounces off. */
  toss(who, i, fits = true) {
    const t = this.token(i), a = this._people.get(who).b.getBoundingClientRect(), b = t.getBoundingClientRect(), o = this.root.getBoundingClientRect(); if (prefersReducedMotion() || !b.width) return;
    const f = pictureOf(face(who), 'next-music-flying'), w = b.width; Object.assign(f.style, { left: a.left - o.left + a.width / 2 - w / 2 + 'px', top: a.top - o.top + a.height * .16 + 'px', width: w + 'px', height: w + 'px' }); this.root.append(f);
    const dx = b.left + w / 2 - a.left - a.width / 2, dy = b.top - a.top - a.height * .16, side = i % 2 ? 60 : -60;
    f.animate(fits ? [{ transform: 'scale(.7)' }, { transform: `translate(${dx}px,${dy}px) scale(1.15)`, opacity: 1, offset: .85 }, { transform: `translate(${dx}px,${dy}px)`, opacity: 0 }] : [{ transform: 'scale(.7)' }, { transform: `translate(${dx}px,${dy + w * .4}px) scale(1.05)`, offset: .3 }, { transform: `translate(${dx + side}px,${dy + 40}px) rotate(${side * 2}deg)`, offset: .6 }, { transform: `translate(${dx + side * 2}px,${dy + 260}px) rotate(${side * 4}deg) scale(.7)`, opacity: 0 }], { duration: fits ? 260 : 820, easing: 'ease-out' }).finished.catch(() => {}).finally(() => f.remove());
  },
  /** A small wave without playing: here I am. */
  nod(who, bright = false) { const p = this._people.get(who); if (!p) return; if (bright) this.shine(p, true); if (!prefersReducedMotion()) p.img.animate?.([{ transform: 'none' }, { transform: 'translateY(-5%) rotate(-3deg)', offset: .35 }, { transform: 'translateY(0) rotate(3deg)', offset: .7 }, { transform: 'none' }], { duration: 380, easing: 'ease-out' }); },
  stars(n) { if (prefersReducedMotion()) return; const b = this._board.getBoundingClientRect(), o = this.root.getBoundingClientRect(); for (let i = 0; i < n; i++) { const s = pictureOf(ART + 'stickers/draw_star.webp', 'next-music-star'); Object.assign(s.style, { left: b.left - o.left + b.width * Math.random() + 'px', top: b.top - o.top + b.height / 2 + 'px' }); this.root.append(s); const x = (Math.random() - .5) * 260; s.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: `translate(${x * .7}px,${-90 - Math.random() * 120}px) scale(1.1) rotate(80deg)`, opacity: 1, offset: .45 }, { transform: `translate(${x}px,${180 + Math.random() * 200}px) rotate(260deg)`, opacity: 0 }], { duration: 1300 + Math.random() * 500, easing: 'ease-out' }).finished.catch(() => {}).finally(() => s.remove()); } },

  // ------------------------------------------------------------------------ the band
  hit(who, soft = false, scheduled = false) {
    const person = this._people.get(who); if (!person) return;
    if (!scheduled) this._kit.tap(person.player, soft);
    this.pose(who, 'play', 260);
    this.shine(person);
    if (!prefersReducedMotion()) {
      person.b.querySelector('.next-music-prop')?.animate?.([{ transform: 'none' }, { transform: 'scale(1.05,.9)', offset: .3 }, { transform: 'none' }], { duration: 240 });
      person.img.animate?.([{ transform: 'none' }, { transform: 'scale(1.06,.92)', offset: .2 }, { transform: 'translateY(-6%) scale(.97,1.05)', offset: .5 }, { transform: 'none' }], { duration: soft ? 320 : 380, easing: 'ease-out' });
      const note = pictureOf(ART + 'stickers/draw_star.webp', 'next-music-note'); person.b.append(note);
      note.animate?.([{ transform: 'translate(-50%,0) scale(.4)', opacity: 1 }, { transform: `translate(${-50 + (Math.random() - .5) * 90}%,-150%) scale(1) rotate(24deg)`, opacity: 0 }], { duration: 760, easing: 'ease-out' }).finished.finally(() => note.remove());
    }
  },
  pose(who, name, ms) {
    const person = this._people.get(who); if (!person) return;
    person.img.src = ART + person.player[name]; person.b.dataset.pose = name; clearTimeout(person.back);
    if (ms) person.back = this.later(() => { person.img.src = ART + person.player.rest; person.b.dataset.pose = 'rest'; }, ms);
  },
  hush() {
    this._kit.interrupt();
    for (const id of this._playing || []) { clearTimeout(id); this._timers.delete(id); }
    this._playing = [];
  },
  play(tune, then, each) {
    const scheduled = this._kit.answer(tune);
    this._playing = tune.map(({ who, at }, i) => this.later(() => { this.hit(who, true, scheduled); each?.(i); }, at));
    this._playing.push(this.later(then, (tune.at(-1)?.at || 0) + 720));
  },
  /** A pool of their own colour opens on the floor under whoever plays; Mama's trumpet rings. */
  shine(person, only = false) {
    const b = person.b; b.classList.remove('is-playing'); void b.offsetWidth; b.classList.add('is-playing');
    clearTimeout(person.dark); person.dark = this.later(() => b.classList.remove('is-playing'), 520);
    const toot = person.player.toot && b.querySelector('.next-music-toot'), w = person.img.naturalWidth, h = person.img.naturalHeight;
    if (only || !toot || !w || !h) return;
    // Her picture is fitted into the button from the floor up: find the bell of the trumpet in it.
    const scale = Math.min(b.clientWidth / w, b.clientHeight / h);
    toot.style.left = (b.clientWidth - w * scale) / 2 + person.player.toot[0] * w * scale + 'px';
    toot.style.top = b.clientHeight - h * scale + person.player.toot[1] * h * scale + 'px';
  },

  /** Nobody touching. First whoever comes next waves and their face opens, then the hand shows whom to
   *  touch, softly at first and then only to be seen. Whatever she touches, she has it. */
  watch() {
    clearInterval(this._idle); let was = performance.now(); const p = this._patience = new Patience(4600, 5200);
    this._idle = setInterval(() => {
      if (!this._alive) return; const now = performance.now(), dt = Math.min(900, now - was); was = now;
      const busy = document.hidden || router.isMoving() || !!document.querySelector('.play-entry-cover, [role="dialog"]') || !['turn', 'pick'].includes(this._phase) || this._leaving || !!speech.isSpeaking?.();
      if (p.tick(dt, this._phase + this._tune.length + ':' + this._pos, busy)) this.show(p.shown);
    }, 400);
  },
  show(n) {
    if (this._phase === 'pick') { if (n < 2) { PLAYERS.forEach((p, i) => this.soon(() => this.nod(p.id, true), i * 260)); this.hop(this._row.lastChild, 1.4); return; } this.point(PLAYERS[n % 4].id); return; }
    const who = this._tune[this._pos], t = this.token(this._pos); this._open.add(this._pos); t.classList.remove('is-shut'); this._shownIt = true; this.light(who); this.hop(t, 1.6); if (n < 2) this.nod(who, true); else this.point(who);
  },
  point(who) {
    const b = this._people.get(who).b.getBoundingClientRect(), at = this.root.getBoundingClientRect(), h = this._hand; Object.assign(h.style, { width: '104px', height: '104px', left: b.left - at.left + b.width * .5 + 'px', top: b.top - at.top + b.height * .45 + 'px' }); h.hidden = false; this.soon(() => this.nod(who, true), 700);
    if (!prefersReducedMotion()) h.animate?.([{ opacity: 0, transform: 'translate(30px,40px)' }, { opacity: 1, transform: 'none', offset: .3 }, { transform: 'scale(.8)', offset: .42 }, { transform: 'none', offset: .54 }, { transform: 'scale(.8)', offset: .68 }, { transform: 'none', opacity: 1, offset: .8 }, { opacity: 0 }], { duration: 2000, easing: 'ease-in-out' }); this.soon(() => { h.hidden = true; }, 1980);
  },
  async toPiano(immediate = false) {
    if (this._leaving || this._keys || (!immediate && router.isMoving())) return;
    if (!this._save) { this._openKeys = true; return; }
    const life = this._life;
    this._leaving = true; this._bit = {}; this.hush(); speech.cancel();
    try {
      const { keyboard } = await import('./music/keys.js');
      if (life !== this._life || !this._alive) return;
      this.root.classList.add('at-keys');
      this._keys = keyboard({
        root: this.root, saved: this._save.keys,
        keep: marks => { this._save.keys = marks; void this.keep(); },
        leave: () => this.toBand(),
      });
    } catch {
      this.root?.classList.remove('at-keys');
      if (life === this._life && this._alive) { this._leaving = false; this.begin(); }
    }
  },
  toBand() {
    if (!this._keys) return;
    this._keys.destroy(); this._keys = null; this._leaving = false;
    this.root.classList.remove('at-keys');
    this._cat.src = ART + 'hide/resting-cat.webp';
    this._patience.touch();
    if (this._phase === 'turn' && this._pos < this._tune.length) { this.next(); this.say('mu_turn'); }
    else if (this._phase === 'pick') { this._row.lastChild?.remove(); this.asking(); }
    else if (this._tune.length >= 2 && this._phase === 'listen') this.listen();
    else this.begin();
  },
  busy() { return !!this._keys?.busy(); },
  async beforeLeave() { await this._writes; await delivered(); return true; },
  async beforeBreak() { return this.beforeLeave(); },
  onBack() { if (this._keys) this.toBand(); else void router.go('map', {}, { dir: 'right' }); },
  unmount() {
    document.removeEventListener('visibilitychange', this._hide);
    this._keys?.destroy(); this._keys = null;
    this._kit?.destroy(); speech.cancel();
    this._alive = false; this._life = null; clearInterval(this._idle); this._idle = this._save = null; for (const id of this._timers) clearTimeout(id); this._timers.clear();
    this._home?.destroy?.(); this._mute?.destroy?.();
    if (this._bed && !settings.get().muted) music.start?.();
    this.root = this._people = this._cat = this._hand = this._piano = this._board = this._row = this._badge = this._ear = null; this._playing = [];
  },
};
export default musicRoom;
