// hand.js - the hand that shows a move: it presses a thing, or carries from one place to the
// next. Points are in the pixels of `host`. Resolves when it has gone; hide() sends it away.
export class ShowingHand {
  constructor(host, { calm = () => false } = {}) {
    this.host = host; this.calm = calm; const h = this.el = document.createElement('img'); h.src = 'assets/art/final/ui/hand.webp'; h.alt = ''; h.draggable = false; h.dataset.keep = 'true'; h.hidden = true; h.setAttribute('aria-hidden', 'true');
    h.style.cssText = 'position:absolute;left:0;top:0;width:clamp(64px,10vmin,96px);z-index:60;pointer-events:none;margin:-6px 0 0 -26px;filter:drop-shadow(0 6px 4px rgba(60,30,10,.35))'; host.append(h);
  }
  get out() { return !this.el.hidden; }
  show(...points) {
    this.hide(); const h = this.el, f = (p, k = 1) => `translate(${p.x}px,${p.y}px) scale(${k})`, a = points[0], z = points.at(-1), tap = points.every(p => p.x === a.x && p.y === a.y); if (!a) return;
    if (!h.isConnected) this.host.append(h); h.hidden = false; h.style.transform = f(z);
    if (this.calm() || !h.animate) { this.gone = setTimeout(() => this.hide(), 2600); return; }
    const frames = tap ? [{ transform: f(a, 1.25), opacity: 0 }, { transform: f(a), opacity: 1, offset: .3 }, { transform: f(a, .82), opacity: 1, offset: .5 }, { transform: f(a), opacity: 1, offset: .7 }, { transform: f(a, 1.2), opacity: 0 }]
      : [{ transform: f(a, 1.2), opacity: 0 }, { transform: f(a, .9), opacity: 1, offset: .15 }, ...points.slice(1).map((p, i) => ({ transform: f(p, .9), opacity: 1, offset: .15 + .7 * (i + 1) / (points.length - 1) })), { transform: f(z, 1.2), opacity: 0 }];
    const run = this.move = h.animate(frames, { duration: tap ? 1500 : 2200, iterations: 2, easing: 'ease-in-out' }); run.finished.then(() => this.move === run && this.hide()).catch(() => {});
  }
  hide() { clearTimeout(this.gone); const m = this.move; this.move = null; m?.cancel(); this.el.hidden = true; }
  destroy() { this.hide(); this.el.remove(); }
}
