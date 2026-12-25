// The music treehouse. Four of her family are the instruments: touch one and they play.
// When she stops, they play her tune back, exactly as she timed it, and one of them adds
// a beat at the end. If she can play it with the extra beat too, everybody cheers.
// Nothing here is wrong: anything else she plays is simply the next tune.
// She is not asked to remember it blind: every beat lights a lantern along the top in the
// player's own colour, and a pool of that colour opens on the floor under whoever plays.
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
import { bring, delivered } from './asks.js';
import { Patience } from './patience.js';

const ART = 'assets/art/final/';
export const PLAYERS = Object.freeze([
  { id: 'ba', name: 'Ba and her dhol', colour: '#f2645a', sound: 'mandir_dhol', rest: 'people/ba/clapping.webp', play: 'people/ba/dhol.webp', happy: 'people/ba/garba.webp' },
  { id: 'dada', name: 'Dada and his dandiya', colour: '#9a7fe0', sound: 'mandir_dandiya', rest: 'people/dada/dandiya.webp', play: 'people/dada/dandiya-clack.webp', happy: 'people/dada/laughing.webp' },
  { id: 'mama', name: 'Mama and her trumpet', colour: '#f5b21f', toot: [.9, .36], sound: 'mandir_trumpet', rest: 'people/mama/trumpet-rest.webp', play: 'people/mama/trumpet.webp', happy: 'people/mama/sing.webp' },
  { id: 'veer', name: 'Veer and his xylophone', colour: '#22b89a', sound: 'ding', rest: 'people/veer/looking.webp', play: 'people/veer/xylo.webp', happy: 'people/veer/jumprope.webp' },
].map(Object.freeze));
export const PAUSE_MS = 1400, MAX_BEATS = 10;
// While she is copying a tune that hangs there unlit, she gets longer to find the next player.
export const FOLLOW_MS = 2400;
// The painted treehouse. The piano stands on its shelf and Chellar lies on its windowsill.
const PAINTED_ROOM = 'next/treehouse.webp', PAINTED_TALL = 'next/treehouse-tall.webp';
const XYLOPHONE = 'next/xylophone.webp';

/** Preserve even a quick double tap and a pause to find the next player. */
export function echo(beats) {
  return beats.map(beat => ({ who: beat.who, at: Math.max(0, beat.at - beats[0].at) }));
}
/** One more beat on the end, by whoever has had least to do. */
export function oneMore(order, ids = PLAYERS.map(p => p.id)) {
  const least = [...ids].sort((a, b) => order.filter(x => x === a).length - order.filter(x => x === b).length || (a === order.at(-1)) - (b === order.at(-1)))[0];
  return [...order, least];
}
/**
 * The lanterns to hang for what she has played so far. While she is following the tune
 * she was asked for, the whole of it hangs and hers are lit; anything else is her own
 * new tune, all of it lit.
 */
export function rowFor(mine, asked) {
  const following = !!asked && mine.length <= asked.length && mine.every((who, i) => who === asked[i]);
  return { order: following ? asked : mine, lit: mine.length };
}
export const sameTune = (played, asked) => !!asked && played.length === asked.length && played.every((who, i) => who === asked[i]);

export const musicRoom = {
  id: 'next-music',
  mount(host) {
    this._alive = true; this._beats = []; this._asked = null; this._timers = new Set(); this._leaving = false; this._rounds = 0;
    host.setAttribute('aria-label', 'Music treehouse');
    const el = (tag, cls) => { const n = document.createElement(tag); n.className = cls; return n; };
    const root = this.root = el('div', 'next-music'); root.dataset.hands = 'free';   // a drum may be hit with a whole hand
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
    this._lights = el('div', 'next-music-lights'); this._lights.setAttribute('aria-hidden', 'true');
    room.append(this._piano, cat); root.append(room, band, this._lights, this._hand, this._home, this._mute);
    host.append(root);
    this._bed = music.isPlaying?.(); music.stop?.(); // the band is the music here
    this._kit = treehouseKit();
    this._hide = () => {
      if (!document.hidden) return;
      this.hush(); this._beats = []; clearTimeout(this._pause); clearTimeout(this._stale); this.lights(this._asked || [], 0);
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
    this.hush(); this._hand.hidden = true; if (this._showing) { this._showing = null; this.lights(this._asked || [], 0); }
    this.hit(who);
    const now = performance.now();
    const at = stamp > 0 && stamp <= now ? stamp : now;
    if (at - (this._beats.at(-1)?.at ?? at) > 6000) this._beats = []; // that one was long ago
    if (this._beats.length >= MAX_BEATS) this._beats.shift();
    this._beats.push({ who, at });
    // Three beats are a tune. It is hers already, even if she goes before they play it back.
    if (this._beats.length > 2) void bring('tune', { beats: [...this._beats] }, { quiet: true });
    const row = rowFor(this._beats.map(beat => beat.who), this._asked);
    this.lights(row.order, row.lit); this.twinkle(row.lit - 1);
    // A tune left half played goes dark again, as her beats themselves are forgotten.
    clearTimeout(this._stale); this._stale = this.later(() => { if (!this._playing?.length) this.lights(this._asked || [], 0); }, 6200);
    clearTimeout(this._pause); this._pause = this.later(() => void this.answer(), row.order === this._asked && row.lit < row.order.length ? FOLLOW_MS : PAUSE_MS);
    this.idle();
  },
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
    this._playing = []; this._cat.src = ART + 'hide/resting-cat.webp';
  },
  play(tune, then, each) {
    const scheduled = this._kit.answer(tune);
    this._playing = tune.map(({ who, at }, i) => this.later(() => { this.hit(who, true, scheduled); each?.(i); }, at));
    this._playing.push(this.later(then, (tune.at(-1)?.at || 0) + 620));
  },
  async answer() {
    const beats = this._beats;
    if (beats.length < 2) return; // one touch is the start of something: wait for the next
    this._beats = [];
    const order = beats.map(beat => beat.who);
    if (beats.length > 2) void bring('tune', { beats }, { after: (beats.at(-1).at - beats[0].at) + 1900 });
    if (sameTune(order, this._asked)) { this.cheer(beats); return; }
    const tune = echo(beats), asked = oneMore(order).slice(0, MAX_BEATS);
    // Her tune comes back, then one small wait, then the extra beat.
    const extra = { who: asked.at(-1), at: tune.at(-1).at + 520 };
    this._cat.src = ART + 'gags/chellar-crouch.webp';
    // Her lanterns jump one by one as it comes back, and the extra beat hangs a new one.
    clearTimeout(this._stale); this.lights(order, order.length);
    const heard = i => { if (i < order.length) { this.twinkle(i); return; } this.lights(asked, asked.length); this.twinkle(asked.length - 1); };
    // Then they all go dark and wait for her: the whole tune hangs there to be lit again.
    this.later(() => { if (this._asked === asked && !this._beats.length && !this._playing.length) this.lights(asked, 0); }, (tune.at(-1)?.at || 0) + 520 + 620 + 900);
    this.play(beats.length === MAX_BEATS ? tune : [...tune, extra], () => { this._asked = asked; this._rounds++; this.pose(extra.who, 'happy', 900); this._cat.src = ART + 'gags/chellar-roll.webp'; this.later(() => { if (!this._playing.length) this._cat.src = ART + 'hide/resting-cat.webp'; }, 1600); this._playing = []; this.idle(); }, heard);
  },
  /** She played it with the extra beat: the whole room dances to her tune, then it grows. */
  cheer(beats) {
    const groove = echo(beats).map(({who, at}) => ({who, at:380 + at}));
    this._cat.src = ART + 'gags/chellar-roll.webp';
    clearTimeout(this._stale); this.lights(beats.map(beat => beat.who), beats.length); this._lights.classList.add('is-cheering');
    this.play(groove, () => {
      for (const id of this._people.keys()) this.pose(id, 'happy', 1500); sfx.play('giggle'); this._playing = []; this._asked = null; this.idle();
      this.later(() => { this._lights?.classList.remove('is-cheering'); if (!this._asked && !this._beats.length) this.lights([], 0); }, 1700);
    }, i => this.twinkle(i));
  },
  /** A pool of their own colour opens on the floor under whoever plays; Mama's trumpet rings. */
  shine(person) {
    const b = person.b; b.classList.remove('is-playing'); void b.offsetWidth; b.classList.add('is-playing');
    clearTimeout(person.dark); person.dark = this.later(() => b.classList.remove('is-playing'), 520);
    const toot = person.player.toot && b.querySelector('.next-music-toot'), w = person.img.naturalWidth, h = person.img.naturalHeight;
    if (!toot || !w || !h) return;
    // Her picture is fitted into the button from the floor up: find the bell of the trumpet in it.
    const scale = Math.min(b.clientWidth / w, b.clientHeight / h);
    toot.style.left = (b.clientWidth - w * scale) / 2 + person.player.toot[0] * w * scale + 'px';
    toot.style.top = b.clientHeight - h * scale + person.player.toot[1] * h * scale + 'px';
  },
  /** Hang one lantern per beat in the player's colour; the first `lit` of them are alight. */
  lights(order = [], lit = 0) {
    const row = this._lights; if (!row) return;
    while (row.children.length > order.length) row.lastChild.remove();
    order.forEach((who, i) => {
      let lamp = row.children[i];
      if (!lamp) {
        lamp = document.createElement('i'); lamp.className = 'next-music-light'; row.append(lamp);
        if (!prefersReducedMotion()) lamp.animate?.([{ transform: 'translateY(-26px) scale(.5)', opacity: 0 }, { transform: 'translateY(3px) scale(1.08)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'ease-out' });
      }
      lamp.dataset.who = who; lamp.style.setProperty('--who', this._people.get(who)?.player.colour || '#f5b21f');
      lamp.classList.toggle('is-lit', i < lit);
    });
  },
  /** One lantern jumps: that is the beat being played right now. */
  twinkle(i) {
    const lamp = this._lights?.children[i]; if (!lamp || prefersReducedMotion()) return;
    lamp.animate?.([{ transform: 'none' }, { transform: 'translateY(4px) scale(1.34)', offset: .3 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
  },
  /** Nobody touching: the hand shows somebody to touch. When her tune hangs there waiting, it shows
   *  who comes first, and if she is still stuck it plays the tune through, softly at first and then
   *  only to be seen. Whatever she touches, she has it and the hand is gone. */
  idle() {
    clearInterval(this._idle); let was = performance.now(); const p = this._patience ||= new Patience(7500, 9000); p.touch();
    this._idle = setInterval(() => {
      if (!this._alive) return; const now = performance.now(), dt = Math.min(900, now - was); was = now;
      const busy = document.hidden || router.isMoving() || !!document.querySelector('.play-entry-cover, [role="dialog"]') || !!this._playing?.length || this._leaving || !!this._showing;
      if (p.tick(dt, this._rounds + ':' + !!this._asked, busy)) this.show(this._asked && p.shown > 1 ? this._asked : [this._asked?.[0] || 'ba'], p.hushed);
    }, 400);
  },
  /** The hand goes from one to the next, and each of them plays as it lands. */
  show(order, hushed) {
    const step = order.length > 1 ? 720 : 1900, mine = this._showing = {}, over = () => { if (this._showing !== mine) return; this._showing = null; if (this._hand) this._hand.hidden = true; if (this._asked) this.lights(this._asked, 0); };
    order.forEach((who, i) => this.later(() => {
      if (this._showing !== mine) return; const box = this._people.get(who).b.getBoundingClientRect(), at = this.root.getBoundingClientRect();
      Object.assign(this._hand.style, { width: '84px', height: '84px', left: box.left - at.left + box.width * .5 + 'px', top: box.top - at.top + box.height * .5 + 'px' }); this._hand.hidden = false;
      if (!prefersReducedMotion()) this._hand.animate?.([{ opacity: 0, transform: 'translate(30px,40px)' }, { opacity: 1, transform: 'none', offset: .35 }, { transform: 'scale(.82)', offset: .5 }, { transform: 'none', offset: .65 }, { opacity: 0 }], { duration: step, easing: 'ease-in-out' });
      this.later(() => { if (this._showing !== mine) return; this.hit(who, true, hushed); if (order.length > 1) { this.lights(order, i + 1); this.twinkle(i); } }, step / 2);
    }, i * step));
    this.later(over, order.length * step + (order.length > 1 ? 700 : 0));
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
  async beforeLeave() { await delivered(); return true; },
  onBack() { void router.go('map', {}, { dir: 'right' }); },
  unmount() {
    document.removeEventListener('visibilitychange', this._hide);
    this._kit?.destroy();
    this._alive = false; clearInterval(this._idle); this._idle = this._patience = this._showing = null; for (const id of this._timers) clearTimeout(id); this._timers.clear();
    this._home?.destroy?.(); this._mute?.destroy?.();
    if (this._bed && !settings.get().muted) music.start?.();
    this.root = this._people = this._cat = this._hand = this._piano = this._lights = null; this._playing = [];
  },
};
export default musicRoom;
