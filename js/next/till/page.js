// The page in the machine: she draws her toy, the machine stuffs it, and she sticks eyes on it.
import { iconSVG } from '../../world/router.js';
import { onPress } from '../shop/press.js';
import { Paper } from '../shop/paper.js';
import { INKS, DEMO, inkFor } from './toys.js';
import { paintDrawn, plainEyes, bodyBox, eyeSize, MAX_EYES } from './drawn.js';
import { el, pic, button, put } from './bits.js';

export class Page {
  /** `m`: the machine. `n`: the toy being made, saved after every line and every eye. */
  constructor(m, n, done) {
    this.m = m; this.n = n; this.done = done; const s = this.el = el('tm-sheet'), page = this.page = el('tm-page'); this.toy = el('tm-page-toy', 'canvas'); this.guide = el('tm-page-guide', 'canvas'); this.ink = el('tm-page-ink', 'canvas'); this.spots = el('tm-page-eyes');
    this.pots = el('tm-pots'); this.undo = button('tm-undo', 'Undo'); this.tick = button('tm-done', 'Finished'); this.undo.innerHTML = iconSVG('undo'); this.tick.innerHTML = iconSVG('check') || iconSVG('next'); page.append(this.toy, this.guide, this.ink, this.spots); s.append(page, this.pots, this.undo, this.tick);
    if (n.demo) { this.model = pic(DEMO.art, 'tm-model'); s.append(this.model); } m.world.append(s);
    onPress(this.undo, () => this.back()); onPress(this.tick, () => void this.finish()); this.fit(); if (n.step === 'draw') this.drawing(); else this.eyes();
  }
  get live() { return !!this.paper?.live; }
  get busy() { return this.live || this.puffing; }
  fit() { const L = this.m.L; put(this.page, L.sheet); if (this.model) { const d = L.sheet.w * .24; put(this.model, L.tall ? { x: L.sheet.x + L.sheet.w - d * .75, y: L.sheet.y - d * .1, w: d, h: d } : { x: L.sheet.x + L.sheet.w - d * .5, y: L.sheet.y, w: d, h: d }); } if (this.n.step === 'eyes') { this.paintToy(); this.placeEyes(); } else this.paintGuide(); }
  /** Only for Bear's ball: a round line of dots, until her own line is there. */
  paintGuide() {
    const c = this.guide, px = this.m.L.sheet.w, r = Math.min(2, devicePixelRatio || 1); c.width = c.height = px * r; const g = c.getContext('2d'); if (!g || !this.n.demo || this.n.marks.length) return; g.scale(c.width / 1000, c.width / 1000);
    g.strokeStyle = 'rgba(226,70,63,.6)'; g.lineWidth = 17; g.lineCap = 'round'; g.setLineDash([1, 41]); g.beginPath(); g.arc(500, 500, 285, -Math.PI / 2, Math.PI * 1.5); g.stroke();
  }
  drawing() {
    const n = this.n; this.el.dataset.step = 'draw'; const paper = this.paper = new Paper(this.ink, { marks: n.marks, color: n.demo ? DEMO.ink : inkFor(n.wish), width: 30, onChange: marks => { const first = !n.marks.length; n.marks = marks; this.m.save(); if (first || !marks.length) this.paintGuide(); this.state(); } });
    const inks = Object.values(INKS).map(c => { const b = button('tm-pot', 'color'); b.style.setProperty('--c', c); onPress(b, () => { paper.color = c; inks.forEach(o => o.classList.toggle('is-on', o === b)); this.m.play('tap'); }); b.classList.toggle('is-on', c === paper.color); return b; }); this.pots.replaceChildren(...inks); this.state();
  }
  state() { const has = this.n.step === 'draw' ? this.n.marks.length : this.n.eyes.length; this.undo.disabled = !has; this.tick.classList.toggle('is-ready', has > 0); }
  back() { if (this.n.step === 'draw') { this.paper.undo(); return; } if (!this.n.eyes.length) return; this.n.eyes = this.n.eyes.slice(0, -1); this.m.save(); this.m.play('ink_undo'); this.placeEyes(); this.state(); }
  /** A tap right after her last line counts as well: the line is let go first. */
  async finish() {
    for (let i = 0; this.live && i < 10; i++) await this.m.wait(50); if (this.puffing || this.closed || !this.m.alive) return;
    if (this.n.step === 'draw') { if (!this.n.marks.length) { this.m.hop(this.page, 'shake'); this.m.showDrawing(); return; } await this.stuff(); return; }
    this.closed = true; if (!this.n.eyes.length) this.n.eyes = plainEyes(this.n); this.close(); this.done();
  }
  /** Pouf. It was a drawing, and now it is a thing. */
  async stuff() {
    this.puffing = true; this.n.marks = this.paper.marks; this.paper.destroy(); this.paper = null; this.n.step = 'eyes'; this.m.save(); this.m.play('big_inhale'); this.paintToy(); this.el.dataset.step = 'eyes'; this.pots.replaceChildren(); this.state();
    await this.m.move(this.toy, [{ transform: 'scale(.55,.75)' }, { transform: 'scale(1.16,.92)', offset: .45 }, { transform: 'scale(.94,1.07)', offset: .7 }, { transform: 'none' }], 620); this.m.play('shop_pop'); this.puffing = false; if (this.m.alive) this.eyes();
  }
  paintToy() { paintDrawn(this.toy, this.n, { px: this.m.L.sheet.w, on: null, eyes: false }); }
  /** Tap where an eye should go. Two, or nine. They are counted out loud. */
  eyes() {
    this.el.dataset.step = 'eyes'; const tray = el('tm-eyebox'); tray.append(eyeEl(0), eyeEl(1)); this.pots.replaceChildren(tray); this.placeEyes(); this.state(); this.m.say('toy_eyes');
    if (this.wired) return; this.wired = true; this.page.addEventListener('pointerdown', e => { if (this.n.step !== 'eyes' || this.puffing || this.closed || e.button > 0) return; e.preventDefault(); const r = this.page.getBoundingClientRect(); this.stick((e.clientX - r.left) / r.width * 1000, (e.clientY - r.top) / r.height * 1000); }); this.carryEye();
  }
  /** An eye can be carried over as well, and a tap on the two of them sends the next one by itself. */
  carryEye() {
    let on = null; const p = this.pots, at = e => { const o = this.el.getBoundingClientRect(); on.eye.style.left = e.clientX - o.left + 'px'; on.eye.style.top = e.clientY - o.top + 'px'; };
    p.addEventListener('pointerdown', e => { if (on || this.n.step !== 'eyes' || this.puffing || this.closed || e.button > 0) return; e.preventDefault(); on = { id: e.pointerId, x: e.clientX, y: e.clientY, eye: eyeEl(0) }; on.eye.classList.add('tm-eye-held'); this.el.append(on.eye); at(e); try { p.setPointerCapture(e.pointerId); } catch { /* it still answers */ } this.m.play('market_pick'); });
    p.addEventListener('pointermove', e => { if (on?.id === e.pointerId) at(e); });
    const end = e => {
      if (on?.id !== e.pointerId) return; const was = on; on = null; was.eye.remove(); if (e.type === 'pointercancel' || this.closed) return; const r = this.page.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 1000, y = (e.clientY - r.top) / r.height * 1000;
      if (Math.hypot(x - 500, y - 500) < 540) this.stick(x, y); else if (Math.hypot(e.clientX - was.x, e.clientY - was.y) < 24) { const b = bodyBox(this.n), i = this.n.eyes.length; this.stick(b.x0 + (b.x1 - b.x0) * (.35 + .3 * (i % 2)), b.y0 + (b.y1 - b.y0) * (.3 + .2 * (i >> 1) % .6)); }
    }; for (const t of ['pointerup', 'pointercancel']) p.addEventListener(t, end);
  }
  stick(x, y) {
    const n = this.n, b = bodyBox(n); if (n.eyes.length >= MAX_EYES) { this.m.play('squeak'); return; } const at = [Math.round(Math.max(b.x0 + 10, Math.min(b.x1 - 10, x))), Math.round(Math.max(b.y0 + 10, Math.min(b.y1 - 10, y)))];
    n.eyes = [...n.eyes, at]; this.m.save(); this.placeEyes(); this.m.hop(this.spots.lastChild); this.m.play('shop_plop'); void this.m.say('mkt_count_' + n.eyes.length); this.state();
  }
  placeEyes() { this.spots.replaceChildren(...this.n.eyes.map(([x, y], i) => { const e = eyeEl(i); Object.assign(e.style, { left: x / 10 + '%', top: y / 10 + '%', width: eyeSize(i) / 10 + '%' }); return e; })); }
  close() { this.el.classList.add('is-going'); this.paper?.destroy(); this.paper = null; void this.m.wait(300).then(() => this.el.remove()); }
  destroy() { this.closed = true; this.paper?.destroy(); this.paper = null; }
}
/** A googly eye that rolls by itself. */
export function eyeEl(i) { const e = el('tm-eye'), p = el('tm-pupil', 'i'); p.style.animationDelay = -(i * .7) % 3 + 's'; e.append(p); return e; }
