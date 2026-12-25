// The music treehouse. Four of her family are the instruments: touch one and they play.
// When she stops, they play her tune back, exactly as she timed it, and one of them adds
// a beat at the end. If she can play it with the extra beat too, everybody cheers.
// Nothing here is wrong: anything else she plays is simply the next tune.
// The painted piano is the way into the Birthday Piano, at its own public address.
import router, { homeButton, muteButton, tapify } from '../world/router.js';
import { openValleyDoor } from '../world/screens/map.js';
import { prefersReducedMotion } from '../world/scene.js';
import { valleyLandscape } from '../data/season.js';
import settings from '../state/settings.js';
import sfx from '../audio/sfx.js';
import music from '../audio/music.js';
import { treehouseKit } from '../audio/treehouse.js';
import { pictureOf } from './entry.js';

const ART = 'assets/art/final/';
export const PLAYERS = Object.freeze([
  { id: 'ba', name: 'Ba and her dhol', sound: 'mandir_dhol', rest: 'people/ba/clapping.webp', play: 'people/ba/dhol.webp', happy: 'people/ba/garba.webp' },
  { id: 'dada', name: 'Dada and his dandiya', sound: 'mandir_dandiya', rest: 'people/dada/dandiya.webp', play: 'people/dada/dandiya-clack.webp', happy: 'people/dada/laughing.webp' },
  { id: 'mama', name: 'Mama and her trumpet', sound: 'mandir_trumpet', rest: 'people/mama/trumpet.webp', play: 'people/mama/trumpet.webp', happy: 'people/mama/sing.webp' },
  { id: 'veer', name: 'Veer and his xylophone', sound: 'ding', rest: 'people/veer/looking.webp', play: 'people/veer/xylo.webp', happy: 'people/veer/jumprope.webp' },
].map(Object.freeze));
export const PAUSE_MS = 1400, MAX_BEATS = 10;
// The painted treehouse. The piano stands on its shelf and Chellar lies on its windowsill.
const PAINTED_ROOM = 'next/treehouse.webp', PAINTED_TALL = 'next/treehouse-tall.webp';
const XYLOPHONE = '<svg class="next-music-prop" viewBox="0 0 200 90" aria-hidden="true"><g stroke="#4a2f22" stroke-width="5" stroke-linejoin="round"><path d="M8 74 28 22h146l18 52Z" fill="#c98a4f"/>' + ['#ef6f6c', '#f6a04d', '#f7d154', '#7cc576', '#5fa8e0', '#9a7fe0'].map((c, i) => `<rect x="${27 + i * 25}" y="${12 + i * 3}" width="20" height="${66 - i * 6}" rx="7" fill="${c}"/>`).join('') + '</g></svg>';

/** Preserve even a quick double tap and a pause to find the next player. */
export function echo(beats) {
  return beats.map(beat => ({ who: beat.who, at: Math.max(0, beat.at - beats[0].at) }));
}
/** One more beat on the end, by whoever has had least to do. */
export function oneMore(order, ids = PLAYERS.map(p => p.id)) {
  const least = [...ids].sort((a, b) => order.filter(x => x === a).length - order.filter(x => x === b).length || (a === order.at(-1)) - (b === order.at(-1)))[0];
  return [...order, least];
}
export const sameTune = (played, asked) => !!asked && played.length === asked.length && played.every((who, i) => who === asked[i]);

export const musicRoom = {
  id: 'next-music',
  mount(host) {
    this._alive = true; this._beats = []; this._asked = null; this._timers = new Set(); this._leaving = false; this._rounds = 0;
    host.setAttribute('aria-label', 'Music treehouse');
    const el = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
    const root = this.root = el('div', 'next-music');
    const room = el('div', 'next-music-painting');
    for (const [src, cls] of [[PAINTED_ROOM, 'is-wide'], [PAINTED_TALL, 'is-tall']]) room.append(pictureOf(ART + src, 'next-music-room ' + cls));
    this._piano = tapify(el('button', 'next-music-piano'), () => this.toPiano()); this._piano.type = 'button'; this._piano.setAttribute('aria-label', 'Play the Birthday Piano');
    this._piano.append(pictureOf(ART + 'doors/birthday-piano-door.webp'));
    const cat = this._cat = pictureOf(ART + 'hide/resting-cat.webp', 'next-music-cat');
    const band = el('div', 'next-music-band');
    this._people = new Map();
    for (const player of PLAYERS) {
      const b = el('button', 'next-music-player next-music-player--' + player.id); b.type = 'button'; b.setAttribute('aria-label', player.name);
      const img = pictureOf(ART + player.rest); b.append(img); band.append(b);
      if (player.id === 'ba') b.append(pictureOf(ART + 'music-band/drum-v1.webp', 'next-music-prop'));
      if (player.id === 'veer') b.insertAdjacentHTML('beforeend', XYLOPHONE);
      for (const pose of [player.play, player.happy]) pictureOf(ART + pose);
      this._people.set(player.id, { player, b, img });
      b.addEventListener('pointerdown', event => { if (event.button === 0) this.touch(player.id, event.timeStamp); });
      b.addEventListener('click', event => { if (event.detail === 0) this.touch(player.id); });
    }
    this._hand = pictureOf(ART + 'ui/hand.webp', 'next-hand'); this._hand.hidden = true;
    this._home = homeButton(); this._mute = muteButton();
    room.append(this._piano, cat); root.append(room, band, this._hand, this._home, this._mute);
    host.append(root);
    this._bed = music.isPlaying?.(); music.stop?.(); // the band is the music here
    this._kit = treehouseKit();
    this._hide = () => {
      if (!document.hidden) return;
      this.hush(); this._beats = []; clearTimeout(this._pause);
    };
    document.addEventListener('visibilitychange', this._hide);
    this.later(() => { if (!this._beats.length) this.hit('veer', true); }, 900);
    this.later(() => { if (!this._beats.length) this.hit('ba', true); }, 1300);
    this.idle();
  },
  later(fn, ms) { const id = setTimeout(() => { this._timers.delete(id); if (this._alive) fn(); }, ms); this._timers.add(id); return id; },
  /** She touches somebody. Her tune always wins over the band's. */
  touch(who, stamp) {
    if (!this._alive || this._leaving) return;
    this.hush(); this._hand.hidden = true;
    this.hit(who);
    const now = performance.now();
    const at = stamp > 0 && stamp <= now ? stamp : now;
    if (at - (this._beats.at(-1)?.at ?? at) > 6000) this._beats = []; // that one was long ago
    if (this._beats.length >= MAX_BEATS) this._beats.shift();
    this._beats.push({ who, at });
    clearTimeout(this._pause); this._pause = this.later(() => void this.answer(), PAUSE_MS);
    this.idle();
  },
  hit(who, soft = false, scheduled = false) {
    const person = this._people.get(who); if (!person) return;
    if (!scheduled) this._kit.tap(person.player, soft);
    this.pose(who, 'play', 260);
    if (!prefersReducedMotion()) {
      person.b.querySelector('.next-music-prop')?.animate?.([{ transform: 'none' }, { transform: 'scale(1.05,.9)', offset: .3 }, { transform: 'none' }], { duration: 240 });
      person.img.animate?.([{ transform: 'none' }, { transform: 'scale(1.06,.92)', offset: .2 }, { transform: 'translateY(-6%) scale(.97,1.05)', offset: .5 }, { transform: 'none' }], { duration: soft ? 320 : 380, easing: 'ease-out' });
      const note = pictureOf(ART + 'stickers/draw_star.webp', 'next-music-note'); person.b.append(note);
      note.animate?.([{ transform: 'translate(-50%,0) scale(.4)', opacity: 1 }, { transform: `translate(${-50 + (Math.random() - .5) * 90}%,-150%) scale(1) rotate(24deg)`, opacity: 0 }], { duration: 760, easing: 'ease-out' }).finished.finally(() => note.remove());
    }
  },
  pose(who, name, ms) {
    const person = this._people.get(who); if (!person) return;
    person.img.src = ART + person.player[name]; clearTimeout(person.back);
    if (ms) person.back = this.later(() => { person.img.src = ART + person.player.rest; }, ms);
  },
  hush() {
    this._kit.interrupt();
    for (const id of this._playing || []) { clearTimeout(id); this._timers.delete(id); }
    this._playing = []; this._cat.src = ART + 'hide/resting-cat.webp';
  },
  play(tune, then) {
    const scheduled = this._kit.answer(tune);
    this._playing = tune.map(({ who, at }) => this.later(() => this.hit(who, true, scheduled), at));
    this._playing.push(this.later(then, (tune.at(-1)?.at || 0) + 620));
  },
  async answer() {
    const beats = this._beats;
    if (beats.length < 2) return; // one touch is the start of something: wait for the next
    this._beats = [];
    const order = beats.map(beat => beat.who);
    if (sameTune(order, this._asked)) { this.cheer(beats); return; }
    const tune = echo(beats), asked = oneMore(order).slice(0, MAX_BEATS);
    // Her tune comes back, then one small wait, then the extra beat.
    const extra = { who: asked.at(-1), at: tune.at(-1).at + 520 };
    this._cat.src = ART + 'gags/chellar-crouch.webp';
    this.play(beats.length === MAX_BEATS ? tune : [...tune, extra], () => { this._asked = asked; this._rounds++; this.pose(extra.who, 'happy', 900); this._cat.src = ART + 'gags/chellar-roll.webp'; this.later(() => { if (!this._playing.length) this._cat.src = ART + 'hide/resting-cat.webp'; }, 1600); this._playing = []; this.idle(); });
  },
  /** She played it with the extra beat: the whole room dances to her tune, then it grows. */
  cheer(beats) {
    const groove = echo(beats).map(({who, at}) => ({who, at:380 + at}));
    this._cat.src = ART + 'gags/chellar-roll.webp';
    this.play(groove, () => { for (const id of this._people.keys()) this.pose(id, 'happy', 1500); sfx.play('giggle'); this._playing = []; this._asked = null; this.idle(); });
  },
  /** Nobody touching: the hand shows her own tune's next beat, or just somebody to touch. */
  idle() {
    clearTimeout(this._idle);
    this._idle = this.later(() => {
      if (document.hidden || router.isMoving() || document.querySelector('.play-entry-cover')) { this.idle(); return; }
      if ((this._shown = (this._shown || 0) + 1) > 4) return; // shown enough: the band waits for her
      const who = this._asked?.[0] || 'ba', person = this._people.get(who), box = person.b.getBoundingClientRect(), at = this.root.getBoundingClientRect();
      Object.assign(this._hand.style, { width: '84px', height: '84px', left: box.left - at.left + box.width * .5 + 'px', top: box.top - at.top + box.height * .5 + 'px' });
      this._hand.hidden = false;
      if (!prefersReducedMotion()) this._hand.animate?.([{ opacity: 0, transform: 'translate(30px,40px)' }, { opacity: 1, transform: 'none', offset: .35 }, { transform: 'scale(.82)', offset: .5 }, { transform: 'none', offset: .65 }, { opacity: 0 }], { duration: 1900, easing: 'ease-in-out' });
      this.later(() => { this._hand.hidden = true; }, 1900); this.later(() => { if (!this._beats.length && !this._playing?.length) this.hit(who, true); }, 950);
      this.idle();
    }, 7500);
  },
  toPiano() {
    if (this._leaving || router.isMoving()) return;
    this._leaving = true; this.hush(); clearTimeout(this._pause); sfx.play('sparkle');
    if (!prefersReducedMotion()) this._piano.animate?.([{ transform: 'none' }, { transform: 'scale(1.08) rotate(-2deg)' }, { transform: 'scale(1.16)' }], { duration: 380 });
    this.later(async () => {
      const moved = await openValleyDoor('piano');
      if (moved === false) { this._leaving = false; if (!prefersReducedMotion()) this._piano.animate?.([{ rotate: '0deg' }, { rotate: '-4deg' }, { rotate: '4deg' }, { rotate: '0deg' }], { duration: 420 }); }
    }, 320);
  },
  busy() { return false; },
  onBack() { void router.go('map', {}, { dir: 'right' }); },
  unmount() {
    document.removeEventListener('visibilitychange', this._hide);
    this._kit?.destroy();
    this._alive = false; for (const id of this._timers) clearTimeout(id); this._timers.clear();
    this._home?.destroy?.(); this._mute?.destroy?.();
    if (this._bed && !settings.get().muted) music.start?.();
    this.root = this._people = this._cat = this._hand = this._piano = null; this._playing = [];
  },
};
export default musicRoom;
