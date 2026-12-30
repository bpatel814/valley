// Tonight's book, route day-book: what she really did today, read in bed. Loads only when
// she opens it. Every page comes out of her own saves (gather.js); older books stay.
import router, { homeButton, muteButton } from '../../world/router.js';
import { Stage, pictures, forget } from '../stories/stage.js';
import speech from '../../audio/speech.js';
import db from '../../state/db.js';
import bus from '../../world/bus.js';
import DayBook from './book.js';
import { openShelf, saveBooks } from './save.js';

const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
let sheet;
function dress() { if (sheet?.isConnected) return sheet.ready; sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'css/next/stories.css' }); const link = sheet; sheet.ready = new Promise(done => { link.onload = link.onerror = done; }); document.head.append(sheet); return sheet.ready; }

class DayRoom {
  constructor(host) { this.host = host; this.alive = true; }
  async start() {
    let road;
    const [shelf] = await Promise.all([openShelf({onRoad:row=>{ road=row; }}), dress()]); if (!this.alive) return; this.shelf = shelf;
    const root = this.root = el('sr sr-day'); root.dataset.ready = 'false'; this.scene = el('sr-scene'); this.home = homeButton(); this.mute = muteButton(); root.append(this.scene, this.home, this.mute); this.host.append(root);
    this.stage = new Stage(this.scene); this.tale = new DayBook({ shelf, road, need: async files => { const got = await pictures(files); if (this.alive) Object.assign(this.stage.images, got); }, read: book => { const b = this.shelf.books.find(x => x.day === book.day); if (b) b.read++; void saveBooks(this.shelf); bus.emit('day:read', { day: book.day }); }, goodnight: () => { const h = this.root?.querySelector('.home'); if (h) { h.classList.remove('is-calling'); void h.offsetWidth; h.classList.add('is-calling'); } }, draw: () => void router.go('draw-along'), gallery: async key => await db.get('gallery', key) || (Number.isFinite(Number(key)) ? db.get('gallery', Number(key)) : null) });
    await this.stage.open(this.tale); if (!this.alive) return; root.dataset.ready = 'true';
    // One quiet line while the book still lies shut. After that it is her pages that talk.
    this.hello = setTimeout(() => { if (this.alive && this.tale.phase === 'shut') void speech.say('day_open'); }, 900);
  }
  destroy() { this.alive = false; clearTimeout(this.hello); forget(); this.stage?.destroy(); this.home?.destroy?.(); this.mute?.destroy?.(); this.root?.remove(); }
}
let room = null;
export default {
  id: 'day-book',
  async mount(host) { room = new DayRoom(host); await room.start(); },
  unmount() { room?.destroy(); room = null; },
  onBack() { void router.go('map', {}, { dir: 'right' }); },
  busy() { return !!room?.stage?.busy(); }, breakBusy() { return !!room?.stage?.busy(); },
  get room() { return room; },
};
