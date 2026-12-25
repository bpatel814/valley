// riders.js - what somebody on a rolling board looks like, wherever he is riding.
//
// ride.js moves them; this keeps a picture of each on top of whatever they ride on, in the
// right pose, and stops asking for frames the moment everybody is still.
import { RIDE, Rides } from './ride.js';
import { FIT, WHO, pictureFor } from './cast.js';

export const el = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });

export class Riders {
  constructor(host) {
    this.rides = new Rides(); this.bodies = new Map(); this.frame = 0; this.last = 0; this.alive = true;
    if (!document.querySelector('link[href*="paint-friends.css"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'css/next/paint-friends.css' }));
    this.layer = el('div', 'paint-friends'); this.layer.setAttribute('aria-hidden', 'true'); host.append(this.layer);
  }
  size(box, k) { this.rides.paper(box, k); this.layer.style.setProperty('--k', k * RIDE.tall / 84); }
  body(r) {
    const node = el('div', 'paint-rider'), who = new Image(), board = el('span', 'paint-board'); who.className = 'paint-who'; who.alt = ''; who.draggable = false;
    const wheels = [0, 1].map(() => { const w = new Image(); w.src = 'assets/art/final/next/draw/wheel.webp'; w.alt = ''; w.className = 'paint-wheel'; return w; }); board.append(...wheels); node.append(who, board); this.layer.append(node);
    const cast = WHO[r.who], poses = {}; for (const pose of ['sit', 'go', 'air', 'dizzy']) { const image = new Image(); image.onload = () => this.wake(); image.src = pictureFor(r.who, pose); poses[pose] = image; }
    const body = { node, who, wheels, poses, pose: '', q: 0, cast, turn: 0, till: 0 }; node.style.setProperty('--big', cast.big); this.bodies.set(r, body); return body;
  }
  away(r) { const body = this.bodies.get(r); this.rides.remove(r); this.bodies.delete(r); if (!body) return; body.node.classList.add('is-leaving'); setTimeout(() => body.node.remove(), 320); }
  before() {}
  after() {}
  /** Landing squashes him a little. */
  tell(news) {
    const body = this.bodies.get(news.rider); if (body && !this.rides.calm && ['land', 'boing', 'dot', 'stamp'].includes(news.what)) { body.q = Math.min(.34, .08 + (news.force || 400) / 3600); body.at = 0; }
  }
  // ---- every frame, and only while somebody is moving
  wake() { if (this.alive && !this.frame) { this.last = 0; this.frame = requestAnimationFrame(t => this.tick(t)); } }
  tick(t) {
    this.frame = 0; if (!this.alive) return; const { rides } = this, dt = this.last ? (t - this.last) / 1000 : 1 / 60; this.last = t;
    this.before(t);
    for (const news of rides.step(dt)) this.tell(news, t);
    for (const r of rides.riders) this.show(r, t, dt);
    this.after(t);
    if (rides.busy || this.held || [...this.bodies.values()].some(b => b.till > t || b.q)) this.frame = requestAnimationFrame(n => this.tick(n)); else this.last = 0;
  }
  show(r, t, dt) {
    const body = this.bodies.get(r); if (!body) return; const fast = Math.hypot(r.vx || 0, r.vy || 0), k = this.rides.k;
    const pose = body.till > t ? 'dizzy' : r.mode === 'held' || r.mode === 'hop' || (r.mode === 'air' && r.flew > .1) ? 'air' : r.mode === 'line' && (r.tow || Math.abs(r.v) > 150 * k) ? 'go' : r.mode === 'line' ? 'sit' : body.pose || 'sit';
    if (pose !== body.pose && body.poses[pose].complete) { body.pose = pose; body.who.src = body.poses[pose].src; const [grow, low] = FIT[body.cast[pose]] || [1, 0]; body.who.style.setProperty('--big', body.cast.big * grow); body.who.style.translate = low ? `0 ${low * 100}%` : ''; }
    if (r.mode === 'line') body.turn += (r.v * r.side) / (9 * k) / 60;
    const back = body.cast.faces.includes(body.pose) && (r.vx || 0) < -30 * k; if (back !== body.back) { body.back = back; body.who.classList.toggle('is-back', back); }
    const sway = body.till > t ? Math.sin(t / 110) * .16 : 0;
    if (body.q) { body.at += dt; const s = body.q * Math.exp(-body.at * 7) * Math.cos(body.at * 26); if (body.at > .7) body.q = 0; body.who.style.scale = body.q ? `${(1 + s * .8).toFixed(3)} ${(1 - s).toFixed(3)}` : ''; }
    body.node.style.transform = `translate3d(${(r.x + r.ox).toFixed(1)}px,${(r.y + r.oy).toFixed(1)}px,0) rotate(${(r.rot + sway).toFixed(3)}rad)`;
    if (fast > 4) for (const w of body.wheels) w.style.transform = `rotate(${body.turn.toFixed(2)}rad)`;
  }
  destroy() { this.alive = false; cancelAnimationFrame(this.frame); this.frame = 0; this.layer.remove(); this.bodies.clear(); }
}
