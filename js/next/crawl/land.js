// land.js - the long garden he crosses: six screens side by side, one camera. The painting
// is laid out over and over, every other one in a mirror, so it has no seams.
import { Stage, picture } from '../along/stage.js';
import { GROUND, PITCH } from './paths.js';

const EDGE = 3.2, FEET = 0.8;
export class Land extends Stage {
  constructor(canvas, options) { super(canvas, options); this.cam = 0; }
  async place() { const [wide, tall] = await Promise.all([picture('next/draw/road'), picture('next/draw/road-tall')]); this.back = { wide, tall }; this._fit(); }
  _fit() {
    if (!this.back || this.W < 2) return; const { W, H } = this, img = H > W * 1.05 ? this.back.tall || this.back.wide : this.back.wide || this.back.tall; if (!img) return;
    const s = Math.max(H / img.height, W * 0.62 / img.width), w = img.width * s, h = img.height * s, y = Math.min(0, Math.max(H - h, H * FEET - FEET * h));
    this.set = { img, w, h, y }; this.ground = y + FEET * h; this.u = Math.min(H, W * 1.08) / 100;
    // Upright, a whole stretch in one screen would leave her a strip in the middle of the sky.
    // So it is drawn bigger, and the garden slides along under her when she lifts her hand.
    this.zoom = H > W * 1.05 ? 1.62 : 1; this.k = W * 0.94 / 100 * this.zoom;
    this.ky = Math.max(this.k * 0.8, Math.min((this.ground - 70) / 46, this.k * 1.35)); this.onfit?.();
  }
  /** Along the whole garden, in the path's own hundredths of a screen. */
  get left() { return this.cam * PITCH - EDGE; }
  /** How much of the garden is on the screen, in the same hundredths, and how far the camera can go within one stretch. */
  get span() { return this.W / this.k; }
  get slide() { return 1 - 1 / this.zoom; }
  X(x) { return (x - this.left) * this.k; }
  Y(y) { return this.ground - y * this.u; }
  /** The height of a spot of the path, for friends who are measured from the ground. */
  up(py) { return (GROUND - py) * this.ky / this.u; }
  PY(py) { return this.ground + (py - GROUND) * this.ky; }
  get wide() { return this.k / this.u; }
  at(px, py) { return { x: px / this.k + this.left, y: (this.ground - py) / this.u, py: GROUND + (py - this.ground) / this.ky }; }
  /** Is any of this in view? */
  seen(x0, x1) { return x1 > this.left - 6 && x0 < this.left + this.span + 6; }
  paintPlace(g) {
    const { img, w, h, y } = this.set, from = this.left * this.k; g.fillStyle = '#7fa04b'; g.fillRect(0, 0, this.W, this.H);
    for (let n = Math.floor(from / w); n * w - from < this.W; n++) { g.save(); g.translate(n * w - from, 0); if (n & 1) { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(img, -0.6, y, w + 1.2, h); g.restore(); }
  }
}
export default Land;
