// Keep every story she has made, but offer only today's covers.
import { SHOWN } from '../../data/preview-access.js';
import router, { homeButton, muteButton, tapify, iconSVG } from '../../world/router.js';
import settings from '../../state/settings.js';
import sfx from '../../audio/sfx.js';
import bus from '../../world/bus.js';
import { beckon } from '../beckon.js';
import { Stage, Brush, pictures, forget, A } from './stage.js';
import { loadStories, saveStories } from './save.js';
import { paintCover, COVER_FILES, LABELS } from './covers.js';

const LOAD = { birthday: () => import('./birthday.js'), doorway: () => import('./doorway.js'), glasses: () => import('./glasses.js'), rain: () => import('./rain.js'), rocket: () => import('./rocket.js') };
const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
const press = (cls, label, act) => { const b = el(cls, 'button'); b.type = 'button'; b.setAttribute('aria-label', label); tapify(b, act); return b; };
const pic = (src, cls = '') => { const i = el(cls, 'img'); i.src = A + src + '.webp'; i.alt = ''; i.draggable = false; return i; };
let sheet;
function dress() {
  if (sheet?.isConnected) return sheet.ready; sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'css/next/stories.css' });
  const link = sheet; sheet.ready = new Promise(done => { link.onload = link.onerror = done; }); document.head.append(sheet); return sheet.ready;
}

class StoryRoom {
  constructor(host) { this.host = host; this.alive = true; }
  async start(params = {}) {
    const [save, , images] = await Promise.all([loadStories(), dress(), pictures({ ...COVER_FILES, shut: 'next/day/shut' })]); if (!this.alive) return; this.save = save; this.images = images;
    const root = this.root = el('sr'); root.dataset.ready = 'false';
    this.shelf = el('sr-shelf'); this.wall = el('sr-wall'); for (const cls of ['is-wide', 'is-tall']) this.wall.append(pic('next/stories/' + (cls === 'is-wide' ? 'lookroom' : 'lookroom-tall'), cls));
    this.grid = el('sr-grid'); this.shelf.append(this.wall, this.grid);
    this.scene = el('sr-scene'); this.scene.hidden = true;
    this.undo = press('sr-undo', 'Take back my last line', () => { if (this.tale?.undo?.()) this.tools(); }); this.undo.append(pic('ui/undo')); this.book = press('sr-book', 'All the stories', () => { sfx.play('pop'); void this.toShelf(); }); this.book.append(pic('home/storybook-door'));
    this.again = press('sr-again', 'Tell it another way', () => { sfx.play('pop'); void this.open(this.id, true); }); this.again.innerHTML = iconSVG('next'); this.again.hidden = this.undo.hidden = true; this.book.hidden = true;
    this.home = homeButton(); this.mute = muteButton(); root.append(this.shelf, this.scene, this.undo, this.book, this.again, this.home, this.mute); this.host.append(root);
    root.classList.toggle('is-left', settings.get().handedness === 'left');
    root.classList.toggle('is-upright', root.clientWidth / Math.max(1, root.clientHeight) < .92); this.layDay();
    // The empty day book opens Draw. Keep it off the shelf when that door is shut.
    const canDraw = settings.isActivityEnabled('draw-along');
    if (!canDraw) { await this.standDay(); if (!this.alive) return; this.day.b.hidden = !this.day.book; }
    this.fill(); this.watch = new ResizeObserver(() => { root.classList.toggle('is-upright', root.clientWidth / Math.max(1, root.clientHeight) < .92); if (!this.shelf.hidden) this.paintCovers(); requestAnimationFrame(() => this.placeAgain()); }); this.watch.observe(root);
    if (canDraw) void this.standDay();
    // A story helps by itself while it is being told. On the shelf, and when it is over, this does.
    this.beckoning = beckon(root, { next: turn => !this.shelf.hidden ? this.covers[turn % this.covers.length]?.b : this.over && !this.again.hidden ? this.again : null, key: () => (this.id || 'shelf') + !!this.over, first: 9000, again: 9000 });
    if (SHOWN.includes(params?.story)) await this.open(params.story); root.dataset.ready = 'true';
  }
  // ------------------------------------------------------------------ the shelf
  fill() {
    this.covers = SHOWN.map(id => { const b = press('sr-cover', LABELS[id], () => { sfx.play('chime'); void this.open(id); }); b.dataset.story = id; const c = el('', 'canvas'); b.append(c); if (this.save.now[id]) b.append(el('sr-ribbon', 'span')); return { id, b, c }; });
    this.grid.replaceChildren(this.day.b, ...this.covers.map(x => x.b)); this.paintCovers();
  }
  /** The book of her own day stands first, in its place before anything can be tapped, so no cover
   *  ever moves under her finger. What is on its front comes when it is ready. */
  layDay() { const b = press('sr-day-book', 'The book of my day', () => { sfx.play('chime'); void router.go('day-book'); }), c = el('', 'canvas'); b.append(c); b.dataset.room = 'day-book'; this.day = { b, c }; }
  async standDay() {
    try {
      const [{ openShelf }, { paintShut }] = await Promise.all([import('../day/save.js'), import('../day/book.js')]), shelf = await openShelf(); if (!this.alive) return;
      Object.assign(this.day, { book: shelf.books.at(-1) || null, paintShut }); if (!this.shelf.hidden) this.paintCovers();
    } catch (error) { console.info('[story-room] no day book', error?.name); }
  }
  paintCovers() {
    { const { b, c, book, paintShut } = this.day, w = b.clientWidth, h = b.clientHeight, img = this.images.shut; if (w && h && img) { const k = Math.min(2, devicePixelRatio || 1); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); const high = Math.min(.96, w / h / .72), brush = new Brush(g, this.images, h); if (paintShut) paintShut(brush, book, w / h / 2, .5 + high / 2, high); else brush.put('shut', w / h / 2, .5 + high / 2, { h: high, shade: .42 }); } }
    for (const { id, b, c } of this.covers || []) {
      const w = b.clientWidth, h = b.clientHeight; if (!w || !h) continue; const k = Math.min(2, devicePixelRatio || 1); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
      paintCover(id, new Brush(g, this.images, h), w / h, this.save.pages[id].at(-1) || null, w, h);
    }
  }
  async toShelf() { if (this.busyNow) return; this.keep(); this.stage?.destroy(); this.stage = null; this.tale = null; this.id = null; delete this.root.dataset.story; forget(); this.scene.replaceChildren(); this.scene.hidden = true; this.shelf.hidden = false; this.again.hidden = this.undo.hidden = this.book.hidden = true; this.root.classList.remove('is-over'); this.fill(); }

  // ------------------------------------------------------------------- a story
  async open(id, fresh = false) {
    if (this.busyNow || !SHOWN.includes(id)) return; this.busyNow = true;
    try {
      const [{ default: Tale }] = await Promise.all([LOAD[id](), new Promise(r => setTimeout(r, 60))]); if (!this.alive) return;
      this.stage?.destroy(); if (this.id && this.id !== id) forget(); this.scene.replaceChildren(); this.scene.hidden = false; this.id = id; this.root.dataset.story = id; this.over = this.told = false; this.root.classList.remove('is-over'); this.again.hidden = true; this.again.style.cssText = '';
      const { save } = this, pages = save.pages[id], times = {}; for (const p of pages) if (p.who) times[p.who] = (times[p.who] || 0) + 1;
      this.stage = new Stage(this.scene); this.tale = new Tale({ now: fresh ? null : save.now[id] || null, times, visits: save.visits[id], last: pages.at(-1) || null, changed: () => { this.keep(); this.tools(); }, tools: () => this.tools(), earned: page => this.count(page), done: page => this.finished(page) });
      if (await this.stage.open(this.tale) && this.alive) { this.shelf.hidden = true; this.book.hidden = false; this.tools(); }
    } catch (error) { console.error('[story-room]', id, error); this.scene.hidden = true; this.shelf.hidden = false; } finally { this.busyNow = false; }
  }
  tools() { this.undo.hidden = !this.tale?.canUndo?.() || this.over; }
  keep() { if (!this.tale || this.over || this.told || !this.save) return this.saving; const s = this.tale.state?.(); if (s) this.save.now[this.id] = s; else delete this.save.now[this.id]; this.save.last = this.id; return this.saving = saveStories(this.save); }
  /** Her part is done: it is in the book from this moment, whether or not she stays for the joke. */
  count(page) {
    if (!this.alive || !this.id || this.told) return; const { save, id } = this; this.told = true; delete save.now[id]; save.pages[id] = [...save.pages[id], { ...page, at: Date.now() }]; save.visits[id] += 1; save.last = id; this.saving = saveStories(save); bus.emit('story:told', { id });
  }
  finished(page) {
    if (!this.alive || !this.id) return; this.count(page); this.over = true;
    this.placeAgain(); this.again.hidden = false; this.undo.hidden = true; this.root.classList.add('is-over');
  }
  /** A story whose last joke stands in the corner says where the arrow goes instead. */
  placeAgain() { if (!this.alive || !this.over || !this.stage) return; const at = this.tale?.nextAt?.(), st = this.again.style; if (!at) { st.cssText = ''; return; } const S = this.stage.S, d = Math.max(92, Math.min(132, at[2] * S)); Object.assign(st, { left: at[0] * S - d / 2 + 'px', top: at[1] * S - d / 2 + 'px', right: 'auto', bottom: 'auto', width: d + 'px', height: d + 'px', padding: d * .19 + 'px' }); }
  busy() { return !!this.stage?.busy(); }
  async leave() { this.keep(); await this.saving; return true; }
  destroy() { this.alive = false; this.beckoning?.stop(); forget(); this.stage?.destroy(); this.watch?.disconnect(); this.home?.destroy?.(); this.mute?.destroy?.(); this.root?.remove(); }
}
let room = null;
export default {
  id: 'story-room',
  async mount(host, params) { room = new StoryRoom(host); await room.start(params); },
  unmount() { room?.destroy(); room = null; },
  async beforeLeave() { return room ? room.leave() : true; },
  async beforeBreak() { return room ? room.leave() : true; },
  onBack() { void router.go('map', {}, { dir: 'right' }); },
  busy() { return !!room?.busy(); }, breakBusy() { return !!room?.busy(); },
  get room() { return room; },
};
