// act.js - what every picture's scene shares. The scenes themselves are house.js, fish.js...
//
// A scene lives twice. While she draws it is small, beside her page, and each part she
// finishes starts doing its job there. When she says go, the same scene grows to the whole
// screen and her drawing is the one doing things. Harder pages never get a smaller play:
// `many` grows with how much she did by herself.
import { Puppet, fromKept } from './puppet.js';
import { picture } from './stage.js';

export class Act {
  /** room: { stage, picture, level, keepers (earlier drawings of this), count(n), hint } */
  constructor(room) { this.room = room; this.s = room.stage; this.pic = room.picture; this.level = room.level; this.img = {}; this.parts = new Set(); this.phase = 'draw'; this.taps = 0; }
  static place = 'lane';
  static art = {};
  static async load(act) { await Promise.all(Object.entries(act.constructor.art).map(async ([key, file]) => { act.img[key] = await picture(file); })); }
  /** How many of something: more on a harder page. */
  many(list) { return list[Math.min(list.length - 1, this.level)]; }

  /** Her drawing as it stands now. Called after every line she makes. */
  drawn(puppet, matched, fresh) {
    this.puppet = puppet;
    if (!this.me && puppet?.layers.length) { this.me = this.s.add({ puppet, x: 0.5, y: 0, size: 60, z: 5, pose: {}, ...this.seat() }); this.arrive(this.me); }
    if (this.me) { this.me.puppet = puppet; this.me.gone = !puppet?.layers.length; this.me.alpha = puppet?.layers.length ? 1 : 0; }
    for (const i of fresh) { const name = this.pic.parts[i]?.name; this.parts.add(i); void this.s.script(() => this.part(name, i)); }
    for (const i of [...this.parts]) if (!matched.has(i)) this.parts.delete(i);
  }
  has(name) { const i = this.pic.parts.findIndex(p => p.name === name); return this.parts.has(i); }
  /** Where her drawing stands in the scene while she works. */
  seat() { return {}; }
  arrive(me) { const size = me.size; me.size = size * 0.6; void this.s.script(() => this.s.to(me, { size }, 420, 'back')); }
  begin() {}
  part() {}
  play() {}
  /** 'down' | 'move' | 'up' at { x, y } in the scene, after the drawing is done. */
  touch() {}
  /** Another of her own, from another day if there is one. */
  another(i) {
    const kept = this.room.keepers; if (!kept.length) return this.puppet;
    this._others ||= new Map(); const at = i % (kept.length + 1); if (at === kept.length) return this.puppet;
    if (!this._others.has(at)) this._others.set(at, new Puppet(this.pic, fromKept(kept[at].ink), { flip: !!kept[at].flip }));
    return this._others.get(at);
  }
  blink(me = this.me, layer = 'eyes') { const every = 3400; const u = (this.s.t % every) / 150; return u < 1 ? Math.abs(1 - 2 * u) * 0.9 + 0.1 : 1; }
  /** Wait for a touch; after a while the scene goes on by itself. */
  async forTouch(ms = 6500) { const n = this.taps; await this.s.until(() => this.taps > n, ms); return this.taps > n; }
}
export default Act;
