// house.js - it is pouring on Bear. Each part of her house keeps something off him, and
// then everybody else in the rain sees that there is a house.
import { Act } from './act.js';

const GUESTS = [['penguin', 21], ['rabbit', 25], ['squirrel', 22], ['chick', 23], ['cat', 22], ['kitty', 23], ['spider', 17], ['pig', 27], ['moon', 24]];
export class HouseAct extends Act {
  static place = 'rain';
  static art = { sit: 'riverlight/bear-sit', wet: 'riverlight/bear-peek', wow: 'riverlight/bear-wow', laugh: 'riverlight/bear-laugh', reach: 'riverlight/bear-reach', walk: 'riverlight/walk0',
    penguin: 'gags/more/snow/roll1', rabbit: 'gags/more/snow/ears4', squirrel: 'gags/more/snow/pine1', chick: 'gags/plays/nest6', cat: 'riverlight/cat-wow', catsit: 'riverlight/cat-laugh', kitty: 'home/plush_unicorn_kitty_idle', spider: 'home/squishy_spider_idle', pig: 'gags/plays/dive1', moon: 'gags/more/snow/moon2',
    penguinfall: 'gags/more/snow/roll2', rabbitfall: 'gags/more/snow/ears5', squirrelfall: 'gags/more/snow/pine3', chickfall: 'gags/plays/nest4', dadarun: 'people/dada/looking', dadapush: 'gags/plays/air2', dadahat: 'people/dada/dizzy', dadalaugh: 'people/dada/laughing' };

  // The ground of her page is the ground here, so a roof on its own waits up where it belongs.
  seat() { return { x: 0.5, y: -1, size: 78, z: 4, from: { x: 50, y: 92 } }; }
  begin() {
    const s = this.s; this.drops = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random() * 130, v: 95 + Math.random() * 60 })); this.count = 0; this.inside = []; this.pour = 1;
    this.bear = s.add({ img: this.img.wet, x: 0.5, y: 0, h: 27, z: 6, shadow: 10 });
    // The lit doorway lies on her house and under whoever is just going in.
    s.add({ z: 4.5, raw: true, draw: g => this.paintDoorway(g) }); s.dim = 0.2;
    s.tick = dt => this.rain(dt); s.behind = g => { g.fillStyle = `rgba(58,72,110,${0.24 * this.pour})`; g.fillRect(0, 0, s.W, s.H); }; s.before = g => this.paintRain(g);
    void s.script(async () => { while (!this.has('roof') && this.phase === 'draw') { await s.to(this.bear, { rot: 0.05 }, 130); await s.to(this.bear, { rot: -0.05 }, 130); await s.to(this.bear, { rot: 0 }, 100); await s.wait(1500); } });
  }

  /** Where rain stops above this spot: exactly along her own roof. */
  roofAt(x) {
    const me = this.me, s = this.s; if (!me || !this.parts.size) return null;
    const k = me.size / 100, o = me.puppet.spot(me.from), ux = (x - me.x) * s.wide / k + o.x;
    if (this._roof?.puppet !== me.puppet) { const top = new Map(); for (const l of me.puppet.lines) for (const p of l.pts) { const c = Math.round(p.x / 3); for (let d = -1; d <= 1; d++) top.set(c + d, Math.min(top.get(c + d) ?? 1e9, p.y)); } this._roof = { puppet: me.puppet, top }; }
    const y = this._roof.top.get(Math.round(ux / 3)); return y == null || y === 1e9 ? null : me.y + (o.y - y) * k;
  }
  rain(dt) {
    for (const d of this.drops) {
      d.y -= d.v * dt / 1000; const roof = this.roofAt(d.x), floor = roof ?? 0;
      if (d.y <= floor) { if (Math.random() < 0.35 * this.pour) this.s.burst(d.x, floor, { n: 2, colors: ['#e8f6ff'], size: 0.6, up: 9, out: 7, life: 260 }); d.y = 105 + Math.random() * 40; d.x = Math.random(); }
    }
  }
  paintRain(g) {
    const s = this.s; if (this.window) this.paintWindow(g);
    g.save(); g.strokeStyle = 'rgba(226,241,255,.75)'; g.lineWidth = Math.max(1.4, s.u * 0.42); g.lineCap = 'round'; g.globalAlpha = this.pour;
    g.beginPath(); for (const d of this.drops) { const x = s.X(d.x), y = s.Y(d.y); g.moveTo(x, y); g.lineTo(x + s.u * 0.5, y - s.u * 4.2); } g.stroke(); g.restore();
  }

  async part(name) {
    const s = this.s, me = this.me;
    if (name === 'roof') { s.play('shop_thunk'); s.shake = 0.5; await s.to(me, { sy: 1 }, 260, 'back', { sy: 0.8 }); s.pose(this.bear, this.img.wow); await s.wait(500); s.pose(this.bear, this.img.sit); }
    else if (name === 'walls') { s.play('shop_thunk'); s.shake = 0.4; await s.to(me, { sx: 1, sy: 1 }, 260, 'back', { sx: 1.06, sy: 0.92 }); s.pose(this.bear, this.img.laugh); }
    else if (name === 'door') { s.play('door'); await this.goIn(this.bear); this.home = true; }
    else if (name === 'window') { s.play('sparkle'); this.window = true; }
    if (this.home && this.parts.size === 4 && !this.window) this.window = true;
  }

  // -------------------------------------------------------------- her door and her window
  spot(layer) { const me = this.me, l = me.puppet.layer(layer), b = l?.box || { x: 36, y: 62, w: 16, h: 28 }, k = me.size / 100, o = me.puppet.spot(me.from), m = me.puppet.flip ? -1 : 1; return { x: me.x + m * (b.x + b.w / 2 - o.x) * k / this.s.wide, y: me.y + (o.y - b.y - b.h) * k, w: b.w * k, h: b.h * k }; }
  /** It swings right round on its hinge and lies back against the wall, still plainly her door. */
  async door(open) { const pose = this.me.pose; pose.door ||= { sx: 1, skew: 0 }; await this.s.to(pose.door, { sx: open ? -0.62 : 1, skew: open ? -0.16 : 0 }, 240, 'out'); }
  /** The side of the door that is not the window: nobody waits in front of whoever is looking out. */
  away() { const w = this.me.puppet.layer('window') ? this.spot('window').x : 1, d = this.spot('door').x; return w >= d ? -1 : 1; }
  async goIn(friend) {
    const s = this.s, d = this.spot('door'); await s.walk(friend, d.x, { ms: Math.max(260, Math.abs(friend.x - d.x) * 1900) });
    await this.door(true); const h = friend.h; await s.to(friend, { h: Math.min(h, d.h * 0.9 || h), y: d.y }, 190); s.play('tap'); await s.to(friend, { alpha: 0 }, 260); await this.door(false); s.play('door'); s.drop(friend); this.inside.push(friend);
  }
  /** Warm light where the door has swung away. */
  paintDoorway(g) {
    const s = this.s, me = this.me, open = Math.min(1, 1 - (me?.pose?.door?.sx ?? 1)); if (!me || open < 0.06 || me.alpha < 1 || this.phase === 'pop' || this.phase === 'after') return;
    const d = this.spot('door'), w = d.w * s.u, h = d.h * s.u, x = s.X(d.x) - w / 2, y = s.Y(d.y), m = me.puppet.flip;
    g.save(); g.fillStyle = '#ffe08a'; g.beginPath(); g.roundRect(m ? x : x + w * (1 - open), y - h * 0.94, w * open * 0.94, h * 0.94, [w * 0.2, w * 0.2, 0, 0]); g.fill();
    // The door itself, swung to its hinge: her two lines squeezed together are its edges, so it gets a body in her colour.
    g.globalAlpha = 0.6; g.fillStyle = me.puppet.lines.find(l => l.layer === 'door' && !l.f)?.c || '#b7773f';
    g.beginPath(); g.roundRect(m ? x + w * open : x, y - h * 0.93, w * (1 - open), h * 0.93, [w * 0.08, w * 0.08, 0, 0]); g.fill(); g.restore();
  }
  /** Whoever went in last looks out of her window, cut to her own window. */
  paintWindow(g) {
    const s = this.s, me = this.me, face = this.inside.at(-1); if (!me || me.alpha < 1 || !me.puppet.layer('window') || this.phase === 'pop') return;
    const w = this.spot('window'), x = s.X(w.x), y = s.Y(w.y + w.h / 2), r = Math.min(w.w, w.h) * s.u / 2 * 0.86; if (r < 4) return;
    const box = me.puppet.layer('window').box, k = me.size / 100 * s.u * 0.84, m = me.puppet.flip ? -1 : 1;
    g.save(); g.translate(x, y); g.beginPath(); for (const l of me.puppet.lines) if (l.layer === 'window' && !l.f) for (const p of l.pts) g.lineTo((p.x - box.x - box.w / 2) * k * m, (p.y - box.y - box.h / 2) * k); g.closePath(); g.clip();
    g.fillStyle = '#ffe89a'; g.fillRect(-60 * s.u, -60 * s.u, 120 * s.u, 120 * s.u);
    if (face?.img) { const h = r * 4.3, iw = h * face.img.width / face.img.height, peek = Math.sin(s.t / 420) * r * 0.16; g.drawImage(face.img, -iw / 2 + peek, -r * 1.05 + Math.abs(Math.sin(s.t / 300)) * r * 0.12, iw, h); }
    g.restore();
  }

  // -------------------------------------------------------------- everybody wants to come in
  touch(kind) { if (kind === 'down') { this.taps++; if (this.phase === 'after') void this.s.script(() => this.wobble()); } }
  async wobble() { const s = this.s; s.play('spring'); await s.to(this.me, { sx: 1.08, sy: 0.9 }, 110); await s.to(this.me, { sx: 1, sy: 1 }, 260, 'back'); }

  async play() {
    const s = this.s, me = this.me, n = this.many([4, 5, 7, 9, 9]); this.phase = 'play';
    if (!this.home) await this.goIn(this.bear);
    this.window = true; void s.to(me, { size: 88 }, 500, 'both');
    for (let i = 0; i < n; i++) {
      const [who, h] = GUESTS[i], d = this.spot('door'), left = this.away() < 0;
      const friend = s.add({ img: this.img[who], x: left ? -0.12 : 1.12, h, z: 6, shadow: h * 0.35 });
      // They wait on the side of the door away from her window, so nobody stands in front of whoever is looking out.
      const side = this.spot('window').x > d.x ? -1 : 1;
      await s.walk(friend, d.x + side * (d.w / 2 + h * 0.42 + 3) / s.wide, { ms: Math.max(620, 1050 - i * 60), bob: 3 });
      // Knock knock. She lets them in; a friend left standing knocks again, and then the door gives.
      s.play('knock'); this.room.hint(d.x, d.y + d.h / 2);
      if (!(await this.forTouch(i ? 3600 : 5200))) { s.play('knock'); void s.hop(friend, {}, { high: 5, ms: 300 }); await this.forTouch(2600); }
      this.room.hint(null);
      await this.goIn(friend); this.room.count(i + 2);
      // One more inside: it bulges a little more each time.
      const fat = 1 + (i + 1) * 0.026; s.play('stretch'); await s.to(me, { sx: fat + 0.09, sy: 0.94 }, 130); await s.to(me, { sx: fat, sy: 1 + (i + 1) * 0.008 }, 260, 'back');
    }
    // Dada does not quite fit.
    const d = this.spot('door'), dada = s.add({ img: this.img.dadarun, x: this.away() < 0 ? -0.16 : 1.16, h: 46, z: 6, shadow: 13 });
    await s.walk(dada, d.x + this.away() * 9 / s.wide, { ms: 1100, bob: 2 }); await this.door(true); dada.z = 6; s.pose(dada, this.img.dadapush); s.play('squeak');
    this.room.hint(d.x, d.y + d.h / 2);
    for (let push = 0; push < 3; push++) { await this.forTouch(1500); s.play(push < 2 ? 'stretch' : 'shop_wobble'); void s.to(dada, { x: dada.x - this.away() * 1.6 / s.wide }, 150); await s.to(me, { sx: me.sx + 0.06, rot: push % 2 ? 0.03 : -0.03 }, 120); await s.to(me, { rot: 0 }, 160); }
    this.room.hint(null);
    for (let i = 0; i < 7; i++) { s.shake = 0.6; await s.to(me, { sx: me.sx + (i % 2 ? -0.05 : 0.07), sy: 1 + (i % 2 ? 0.05 : -0.04) }, 70, 'line'); }
    // POP.
    this.phase = 'pop'; this.window = false; s.play('boing'); s.shake = 1; s.stars(me.x, 40, 14); this.pour = 0; s.drop(dada);
    const everyone = [...this.inside]; this.inside = [];
    const land = [['penguin', 'penguinfall'], ['rabbit', 'rabbitfall'], ['squirrel', 'squirrelfall'], ['chick', 'chickfall']];
    void s.hop(me, { y: 0 }, { ms: 1250, high: 74 }); void s.to(me, { rot: 6.283, sx: 1, sy: 1 }, 1200, 'line');
    const dizzy = s.add({ img: this.img.dadahat, x: 0.5, h: 50, z: 4, shadow: 14 });
    everyone.forEach((f, i) => {
      const u = everyone.length > 1 ? i / (everyone.length - 1) : 0.5, key = Object.keys(this.img).find(k => this.img[k] === f.img), fall = land.find(l => l[0] === key), h = GUESTS.find(q => q[0] === key)?.[1] || 25;
      const a = s.add({ img: this.img[fall?.[1]] || (f === this.bear ? this.img.laugh : key === 'cat' ? this.img.catsit : f.img), x: 0.5, y: 6, h, z: 7 + (i % 2), alpha: 1, shadow: h * 0.35 });
      void s.script(async () => { await s.wait(i * 35); await s.hop(a, { x: 0.08 + u * 0.73 + (Math.abs(u - 0.5) < 0.16 ? Math.sign(u - 0.5 || 1) * 0.12 : 0), y: 0 }, { ms: 620 + (i % 3) * 120, high: 30 + (i % 3) * 12 }); s.play(i % 2 ? 'pop' : 'shop_plop'); await s.to(a, { sy: 1 }, 260, 'back', { sy: 0.72 }); });
    });
    await s.wait(1250);
    // Her house comes down as Dada's hat.
    s.play('shop_thunk'); me.rot = 0; me.z = 8; me.from = 'base'; void s.to(me, { size: 46, y: 41, sx: 1, sy: 1 }, 170); await s.to(dizzy, { sy: 0.8 }, 90); await s.to(dizzy, { sy: 1 }, 280, 'back');
    await s.wait(420); s.pose(dizzy, this.img.dadalaugh); s.play('giggle'); this.phase = 'after';
    void s.script(async () => { for (;;) { await s.to(me, { rot: 0.07 }, 420); await s.to(me, { rot: -0.07 }, 420); } });
    await s.wait(900);
  }
}
export default HouseAct;
