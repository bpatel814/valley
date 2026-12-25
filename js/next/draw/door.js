// door.js - Chellar went through the cat flap. Bear does not fit, and the door is bolted.
//
// It is somebody's door, and it opens to their name. The board is the real word strip
// (word-strip.js) with the real coach, so nothing here judges a letter. Each letter she
// finishes draws one bolt. When the last one goes the door opens, and because it is a doorway
// and this is her family, Daddy goes past it: forwards, then backwards, then spinning, and
// then his head comes in at all the wrong heights. That joke is hers and his. It is told here
// and nowhere else.
import { WayScene, near, clamp, ease, lerp, boxOf } from './scene.js';
import { speck } from '../../world/canvas-care.js';

const ART = { wide: { w: 1536, h: 1024, step: .798, door: [.635, .833, .298], board: [.084, .55, .238, .562] }, tall: { w: 1024, h: 1536, step: .786, door: [.603, .888, .425], board: [.122, .87, .192, .366] } };
/** Whose door it is. Short names first; the longer ones once she has opened a few. */
export const NAMES = Object.freeze([['BA'], ['DADA', 'MAMA'], ['VEER', 'DADDY']]);
export const HOSTS = Object.freeze({ BA: 'ba', DADA: 'dada', MAMA: 'mama', VEER: 'veer', DADDY: 'daddy' });
const JOY = { ba: 'clapping', dada: 'laughing', mama: 'clapping', veer: 'kite-cheer', daddy: 'kite-cheer' }, TALL = { ba: .94, dada: .98, mama: .96, veer: .76, daddy: 1 };
export const DOOR_PICTURES = Object.freeze(Object.fromEntries([...Object.entries(JOY).map(([who, pose]) => [`${who}-${pose}`, `people/${who}/${pose}`]), ...['horn', 'proud', 'brows', 'head-look'].map(pose => ['daddy-' + pose, 'people/daddy/' + pose])]));
export const nameFor = (level, turn) => { const list = NAMES[Math.min(level, NAMES.length - 1)]; return list[turn % list.length]; };
const STAND = -1.3;

export function doorLayout(W, H) {
  const tall = W / H < .92, art = tall ? ART.tall : ART.wide, k = Math.max(W / art.w, H / art.h), ox = (W - art.w * k) / 2, oy = clamp((H - art.h * k) / 2, H - art.h * k, 0), X = v => ox + v * art.w * k, Y = v => oy + v * art.h * k;
  const [d0, d1, top] = art.door, width = X(d1) - X(d0), left = X((d0 + d1) / 2), grass = Y(art.step), size = Math.min(W, H) * (tall ? .215 : .2), [b0, b1, t0, t1] = art.board;
  return { W, H, tall, left, width, grass, size, bear: size / width, k, ox, oy, ink: Math.max(10, width * .055), high: (grass - Y(top)) / width, art,
    board: { x: Math.max(6, X(b0)), y: Y(t0), w: Math.min(W - 6, X(b1)) - Math.max(6, X(b0)), h: Y(t1) - Y(t0) },
    toPage: p => [left + p[0] * width, grass + p[1] * width], toGap: (x, y) => [(x - left) / width, (y - grass) / width] };
}

/** What she wrote, moved with the board it is on. `from`, `to`: the two boards; `a`, `b`: their layouts. */
const onBoard = (lines, from, to, a, b) => { const k = Math.min(to.w / from.w, to.h / from.h), ox = to.x + (to.w - from.w * k) / 2, oy = to.y + (to.h - from.h * k) / 2; return lines.map(l => ({ ...l, p: l.p.map(p => { const [x, y] = a.toPage(p); return b.toGap(ox + (x - from.x) * k, oy + (y - from.y) * k); }) })); };

export class DoorAct extends WayScene {
  /** `openBoard(word, { box, resume, onLetter, onDone, onChange })` puts the word strip on the board. */
  constructor(options) {
    super(options); this.openBoard = options.openBoard || (() => null); this.sayWord = options.sayWord || (() => {}); this.word = options.word || nameFor(this.hard, options.wool || 0); this.host = HOSTS[this.word] || 'ba';
    this.drawn = [...this.word].map(() => 0); this.saved = options.board || null; this.swing = 0; this.rattle = 0; this.bear.at = [-3, 0]; this.jokes = 0;
  }
  place(W, H) { return doorLayout(W, H); }
  layout(W, H) { const was = this.L; super.layout(W, H); this.strip?.move?.(this.L.board); if (was?.board && this.over) this.lines = onBoard(this.lines, was.board, this.L.board, was, this.L); }
  get over() { return ['open', 'gone', 'peek'].includes(this.phase); }
  get busy() { return !!this.strip?.busy; }
  /** What to keep if she leaves now. */
  board() { return this.strip ? { word: this.word, state: this.strip.state() } : null; }
  destroy() { this.strip?.destroy(); this.strip = null; }

  tickIntro() {
    const t = this.clock - this.since, { cat, bear: b } = this; if (this.calm) { this.skipIntro(); return; }
    cat.blanket = true;
    if (t < 1300) { const u = t / 1300; cat.pose = 'leap'; cat.x = lerp(-3.6, -.05, u); cat.y = -.1 * Math.abs(Math.sin(u * Math.PI * 5)); if (!this.heard) { this.heard = 1; this.play('whoosh'); } }
    else if (t < 1900) { cat.pose = 'crouch'; cat.x = -.05; cat.y = 0; cat.small = 1 - ease((t - 1300) / 600) * .9; this.flap = Math.sin((t - 1300) / 60) * .5; if (this.heard < 2) { this.heard = 2; this.play('pop'); } }
    else { cat.gone = true; this.flap = (this.flap || 0) * .92; }
    // Bear runs up and knocks. Nobody.
    if (t < 2100) { if (b.at[0] < -.62) this.stride(16, 1.5); else b.moving = false; }
    else if (t < 3300) { b.moving = false; this.react('reach', 60); const n = Math.floor((t - 2100) / 420); if (n !== this.knocks && n < 3) { this.knocks = n; this.play('knock'); this.rattle = this.clock; } }
    else if (t < 4100) { b.at = [Math.max(STAND, b.at[0] - .9 * 16 / 1000), 0]; b.moving = false; this.react('wow', 60); }
    else this.skipIntro();
  }
  skipIntro() {
    if (!this.intro) return; this.phase = 'ready'; this.since = this.clock; this.bear.at = [STAND, 0]; this.bear.moving = false; this.cat.gone = true; this.hang();
  }
  /** The board asks. The name is said once, when she can see whose door it is. */
  hang() {
    if (this.strip || this.over) return; const saved = this.saved?.word === this.word ? this.saved.state : null;
    // She had written it all and left before the door was open: it opens now.
    if (saved?.letters?.length && saved.letters.every(l => l?.done)) {
      const [x0, y0, x1, y1] = this.lines.length ? boxOf(this.lines) : [0, 0, 0, 0], [l, t] = this.L.toPage([x0, y0]), [r, b] = this.L.toPage([x1, y1]), n = this.L.board, inside = l > n.x - 9 && t > n.y - 9 && r < n.x + n.w + 9 && b < n.y + n.h + 9;
      if (this.lines.length && !inside) this.lines = onBoard(this.lines, { x: l - 20, y: t - 20, w: r - l + 40, h: b - t + 40 }, n, this.L, this.L);
      this.drawn = this.drawn.map(() => this.clock || 1); this.phase = 'open'; this.since = this.clock; return;
    }
    this.strip = this.openBoard(this.word, { box: this.L?.board, resume: saved, onLetter: d => this.letter(d), onDone: d => this.opened(d), onChange: () => this.changed() });
    (saved?.letters || []).forEach((l, i) => { if (l?.done) this.drawn[i] = this.clock || 1; }); if (!saved) this.sayAt = this.clock + 500;
  }
  letter({ index = 0 } = {}) { if (!this.drawn[index]) { this.drawn[index] = this.clock || 1; this.play('place'); this.react('laugh', 800); } }
  /** Not that one: the bolts jump and stay shut. */
  miss() { if (this.phase !== 'ready') return; this.rattle = this.clock; this.tries++; }

  /** Done, and her hand is off the page. What she wrote stays on the board in the scene. */
  opened({ marks = [], sheet, place = null, independent = false } = {}) {
    if (this.over) return; if (place?.strokes.length) { sheet = place; marks = place.strokes; } const { board } = this.L, w = sheet?.w || board.w, h = sheet?.h || board.h, k = Math.min(board.w / w, board.h / h), ox = board.x + (board.w - w * k) / 2, oy = board.y + (board.h - h * k) / 2;
    this.lines = marks.map((m, i) => ({ c: /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : '#265cc2', id: i, p: m.points.map(p => this.L.toGap(ox + p[0] * k, oy + p[1] * k)) })).filter(l => l.p.length);
    this.helped ||= !independent; this.drawn = this.drawn.map(v => v || this.clock); this.phase = 'open'; this.since = this.clock; this.strip?.leave?.(); this.crossed({ tries: this.tries });
  }

  step(dt) {
    if (this.sayAt && this.clock >= this.sayAt && this.phase === 'ready') { this.sayAt = 0; if (!this.strip?.busy) this.sayWord(this.word); }
    if (this.phase === 'open') this.tickOpen(this.clock - this.since, dt);
    if (this.phase === 'gone') this.tickGone(this.clock - this.since, dt);
  }
  tickOpen(t) {
    const quick = this.calm ? .25 : 1, say = (n, sound) => { if (this.jokes < n) { this.jokes = n; if (sound) this.play(sound); } }; t /= quick;
    if (t > 350) { say(1, 'door'); this.swing = ease((t - 350) / 750); this.strip?.destroy?.(); this.strip = null; }
    const at = [[1500, 'cat_steps'], [3100, 'cat_back'], [4800, 'cat_spin'], [6500, 'cat_peek'], [7600, 'cat_peek'], [8700, 'boing']];
    at.forEach(([ms, sound], i) => { if (t > ms) say(i + 2, sound); });
    // Bear cannot believe it, and then he can.
    if (t > 1500 && t < 9800) this.react(t < 3000 ? 'wow' : t < 6500 ? ['wow', 'laugh'][Math.floor(t / 700) % 2] : 'laugh', 60);
    if (t > 9190 && t < 9800 && !this.giggle) { this.giggle = true; this.play('giggle'); }
    if (t > 9900) { this.phase = 'gone'; this.since = this.clock; this.play('ink_done'); }
    this.show = t;
  }
  tickGone(t, dt) {
    const b = this.bear; this.inside = ease(t / 520);
    if (b.at[0] < -.42) this.stride(dt, 1.1); else { b.moving = false; if (t < 2600) this.react('hug', 80); else if (t < 4000) this.wave(); }
    if (t > 900) this.cheer(); if (t > (this.calm ? 1500 : 4100)) this.rest({ lines: this.lines, tries: this.tries, helped: this.helped });
  }
  tickHelp() {}                              // the coach has the only hints on this page
  begin(p) {
    if (this.phase === 'peek') { this.tapPeek(p); return false; } if (this.over) return false; if (this.intro) { this.skipIntro(); return false; }
    // Touch the picture on the door and it says whose door this is, as often as she likes.
    if (Math.abs(p[0]) < .55 && p[1] < 0 && p[1] > -this.L.high - .1) { this.sayWord(this.word); this.play('knock'); this.rattle = this.clock; } else this.poke(p);
    return false;
  }
  undo() { return false; }

  // -------------------------------------------------------------------- painting
  paintBack(ctx) { const { L } = this, img = this.images[L.tall ? 'porch-tall' : 'porch'] || this.images[L.tall ? 'porch' : 'porch-tall']; if (img) ctx.drawImage(img, L.ox, L.oy, L.art.w * L.k, L.art.h * L.k); }

  /** The doorway itself, as a shape to look through. */
  arch(ctx) { const { L } = this, w = L.width / 2, h = L.high * L.width, r = w; ctx.beginPath(); ctx.moveTo(L.left - w, L.grass); ctx.lineTo(L.left - w, L.grass - h + r); ctx.arc(L.left, L.grass - h + r, r, Math.PI, 0); ctx.lineTo(L.left + w, L.grass); ctx.closePath(); }
  person(id, x, y, tall, { spin = 1, turn = 0, up = 1 } = {}) { const img = this.images[id]; if (!img) return; const { ctx } = this, h = tall, w = h * img.width / img.height; if (speck(ctx, spin, up)) return; ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(spin, up); ctx.drawImage(img, -w / 2, -h, w, h); ctx.restore(); }

  paintInside() {
    const { ctx, L } = this, h = L.high * L.width, x = L.left, g = L.grass, t = this.show || 0, w = L.width; ctx.save(); this.arch(ctx); ctx.clip();
    const glow = ctx.createRadialGradient(x, g - h * .55, 0, x, g - h * .55, h * .8); glow.addColorStop(0, '#ffdf9a'); glow.addColorStop(.6, '#e9a45c'); glow.addColorStop(1, '#8a4a34'); ctx.fillStyle = glow; ctx.fillRect(x - w, g - h - 4, w * 2, h + 8); ctx.fillStyle = 'rgba(122,66,40,.55)'; ctx.fillRect(x - w, g - h * .07, w * 2, h * .1);
    if (this.phase === 'open') {
      const pass = (from, ms) => clamp((t - from) / ms), tall = h * .9, bob = Math.abs(Math.sin(t / 120)) * h * .02; let u;
      if ((u = pass(1500, 1200)) > 0 && u < 1) this.person('daddy-horn', x + lerp(-1.15, 1.15, u) * w, g - bob, tall);
      if ((u = pass(3100, 1300)) > 0 && u < 1) this.person('daddy-horn', x + lerp(1.15, -1.15, u) * w, g - bob, tall);            // the same way round, going back
      if ((u = pass(4800, 1400)) > 0 && u < 1) this.person('daddy-proud', x + lerp(-1.1, 1.1, u) * w, g - bob, tall, { spin: Math.cos(u * Math.PI * 7) || .05 });
      const pop = (from, ms) => { const v = (t - from) / ms; return v <= 0 || v >= 1 ? 0 : ease(Math.min(1, v * 5)) * (v > .8 ? 1 - (v - .8) * 5 : 1); };
      if ((u = pop(6500, 950))) this.person('daddy-brows', x + (.98 - .62 * u) * w, g - h * .3, h * .44, { turn: -.42 });
      if ((u = pop(7600, 950))) this.person('daddy-brows', x - (.98 - .6 * u) * w, g + h * .1, h * .44, { turn: .42 });
      if ((u = pop(8700, 1100))) this.person('daddy-brows', x, g - h * (1.42 - .5 * u), h * .46, { up: -1 });
    }
    if (this.inside) { const who = this.host, tall = h * .92 * TALL[who], hop = this.calm ? 0 : Math.abs(Math.sin(this.clock / 210)) * h * .012; this.person(who + '-' + JOY[who], x + lerp(.9, .1, this.inside) * w, g - hop, tall); }
    ctx.restore();
  }
  paintDoor() {
    const { ctx, L } = this, img = this.images[L.tall ? 'porch-tall' : 'porch'], w = L.width, h = L.high * w, x0 = L.left - w / 2, open = this.swing || 0, shake = this.clock - this.rattle < 320 && !this.calm ? Math.sin(this.clock / 18) * 3 : 0;
    if (!img || (!open && !shake)) { this.paintBolts(x0, w, h, 1); return; }
    const leaf = 1 - open * .84, sx = (x0 - L.ox) / L.k, sy = (L.grass - h - L.oy) / L.k; if (!open) this.arch(ctx);
    if (!open) { ctx.save(); ctx.clip(); ctx.drawImage(img, sx, sy, w / L.k, h / L.k, x0 + shake, L.grass - h, w, h); ctx.restore(); this.paintBolts(x0 + shake, w, h, 1); return; }
    // The leaf swings in on its left side and gets thin.
    ctx.save(); this.arch(ctx); ctx.clip(); ctx.transform(1, 0, 0, 1, 0, 0); ctx.drawImage(img, sx, sy, w / L.k, h / L.k, x0, L.grass - h, w * leaf, h); ctx.fillStyle = `rgba(40,12,8,${.42 * open})`; ctx.fillRect(x0, L.grass - h, w * leaf, h); this.paintBolts(x0, w * leaf, h, leaf); ctx.restore();
  }
  /** One brass bolt for each letter of the name. */
  paintBolts(x0, w, h, k) {
    const { ctx, L } = this, n = this.word.length, thick = Math.min(L.width * .085, h * .5 / n * .5);
    for (let i = 0; i < n; i++) {
      const y = L.grass - h * (.68 - (i + .5) / n * .5), out = this.drawn[i] ? ease((this.clock - this.drawn[i]) / 380) : 0, x = x0 + w * (.64 - .2 * out), long = w * .3;
      ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#5a3318'; ctx.lineWidth = thick * 1.35; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + long, y); ctx.stroke(); ctx.strokeStyle = out ? '#ffd873' : '#d9a441'; ctx.lineWidth = thick; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,248,214,.8)'; ctx.lineWidth = thick * .22; ctx.beginPath(); ctx.moveTo(x, y - thick * .22); ctx.lineTo(x + long, y - thick * .22); ctx.stroke(); ctx.fillStyle = '#8a5a26'; ctx.beginPath(); ctx.arc(x + long * .45, y, thick * .62 * Math.max(.3, k), 0, 7); ctx.fill(); ctx.restore();
    }
  }
  /** Whose door: their face in a round frame on it. */
  paintFace() {
    const { ctx, L } = this, img = this.images[this.host + '-' + JOY[this.host]], open = this.swing || 0; if (!img || open > .1) return;
    const r = L.width * .235, x = L.left, y = L.grass - L.high * L.width * .8, cut = img.width * .92; ctx.save(); ctx.beginPath(); ctx.arc(x, y, r * 1.16, 0, 7); ctx.fillStyle = '#6b4024'; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, r * 1.06, 0, 7); ctx.fillStyle = '#d79a49'; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, r * .93, 0, 7); ctx.fillStyle = '#fff0cf'; ctx.fill(); ctx.clip(); ctx.drawImage(img, (img.width - cut) / 2, 0, cut, cut, x - r, y - r * .98, r * 2, r * 2); ctx.restore();
  }

  paint() {
    const { ctx, L, bear: b, cat } = this, page = p => L.toPage(p);
    if (this.swing) this.paintInside();
    this.paintDoor(); this.paintFace();
    if (!cat.gone) { const small = cat.small ?? 1; if (small < 1) { const [cx, cy] = page([cat.x, 0]); ctx.save(); ctx.translate(cx, cy); ctx.scale(small, small); ctx.translate(-cx, -cy); this.paintCat(page); ctx.restore(); } else this.paintCat(page); }
    for (const line of this.lines) { this.ink(ctx, line, page, L.ink); this.paintGlint(line, page); }
    const [x, y] = page(b.at), act = b.act && this.clock >= b.act.from && !b.moving ? b.act.pose : ''; this.paintFigure(x, y, b.moving ? { walking: true } : { pose: act || 'peek' });
    this.paintPeek();
  }
}
