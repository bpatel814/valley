// A small piece of paper she really draws on, and the same marks printed anywhere else.
import { PenInput } from '../../engine/pen.js';
import sfx from '../../audio/sfx.js';
import settings from '../../state/settings.js';

/** Paint saved marks (0..1000 across, 0..1000 down) into any canvas. */
export function printMarks(canvas, marks, { width = canvas.clientWidth, height = canvas.clientHeight } = {}) {
  const ratio = Math.min(3, globalThis.devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(width * ratio)); canvas.height = Math.max(1, Math.round(height * ratio));
  const g = canvas.getContext('2d');
  if (!g) return;
  g.setTransform(ratio * width / 1000, 0, 0, ratio * height / 1000, 0, 0);
  for (const stroke of marks || []) line(g, stroke, height ? width / height : 1);
}
function line(g, { c, w, p }, aspect = 1) {
  g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round';
  if (p.length === 1) { g.beginPath(); g.ellipse(p[0][0], p[0][1], w / 2, w / 2 * aspect, 0, 0, 7); g.fill(); return; }
  g.beginPath(); g.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
  g.lineTo(p.at(-1)[0], p.at(-1)[1]); g.stroke();
}

export class Paper {
  constructor(canvas, { marks = [], color = '#7a4fd0', width = 26, brush = false, onChange = () => {} } = {}) {
    this.canvas = canvas; this.marks = marks.map(m => ({ ...m, p: m.p.map(q => [...q]) })); this.color = color; this.width = width; this.brush = brush; this.onChange = onChange;
    this.live = null; this.last = null;
    this.pen = new PenInput(canvas, {
      allowFinger: !settings.get()?.penOnly,
      onStrokeStart: pt => this.start(pt), onStrokeMove: pt => this.move(pt), onStrokeEnd: (_p, info) => this.end(info), restingTouch: true, whenPaperMoves: 'hold',
    });
    this.observer = new ResizeObserver(() => { if (!this.live) this.paint(); }); this.observer.observe(canvas);
    this.paint();
  }
  /** One size for the whole of a line, even if the paper changes under it. */
  at(pt) { const [w, h] = this.size; return [Math.round(pt.x / w * 1000), Math.round(pt.y / h * 1000)]; }
  start(pt) {
    this.size = [this.canvas.clientWidth || 1, this.canvas.clientHeight || 1];
    this.live = { c: this.color, w: this.width, p: [this.at(pt)] }; this.marks.push(this.live); this.last = null;
    sfx.play(this.brush ? 'brush_dab' : 'ink_touch'); this.ink();
  }
  move(pt) {
    if (!this.live) return;
    const q = this.at(pt), l = this.live.p.at(-1);
    if (Math.hypot(q[0] - l[0], q[1] - l[1]) < 5) return;
    this.live.p.push(q); if (!this.brush) sfx.scratch?.(pt.v || .4); this.ink();
  }
  // Her line lands in the same event as her finger: only the newest piece is painted.
  ink() {
    const g = this.canvas.getContext('2d'); if (!g || !this.live) return;
    const p = this.live.p.slice(-4), [w, h] = this.size, r = this.canvas.width / w;
    g.setTransform(r * w / 1000, 0, 0, r * h / 1000, 0, 0);
    line(g, { ...this.live, p }, h ? w / h : 1);
  }
  end(info = {}) {
    if (!this.live) return;
    sfx.stopScratch?.();
    if (info.discarded) this.marks.pop();
    this.live = null; this.paint(); this.onChange(this.marks);
  }
  undo() { if (this.live || !this.marks.length) return false; this.marks.pop(); this.paint(); sfx.play('ink_undo'); this.onChange(this.marks); return true; }
  paint() { printMarks(this.canvas, this.marks); }
  destroy() { sfx.stopScratch?.(); this.observer.disconnect(); this.pen.destroy?.(); }
}
