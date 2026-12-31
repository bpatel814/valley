// The trays on Rayna's counter: where the number play happens. She puts things in, takes
// things out, deals them round, and rings the bell. Nothing here asks a question in words;
// when an amount is wrong the things themselves line up and show it, and the fix is hers.
import { GUESTS, goodArt, shopArt } from './plan.js';
import { checkJob, tooMany } from './numbers.js';
import { benchLayout, cellAt, scatter } from './bench-layout.js';
import { askWords } from './ask.js';
import { pullArrows } from './wish.js';
import { hasOwnLine } from '../../audio/speech.js';

const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
function pic(src, cls = '') { const i = el(cls, 'img'); i.src = src; i.alt = ''; i.draggable = false; i.decoding = 'async'; return i; }
const mid = r => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const inside = (p, r, pad = 0) => p.x > r.x - pad && p.x < r.x + r.w + pad && p.y > r.y - pad && p.y < r.y + r.h + pad;

export class Bench {
  /** `shop` lends its hands: fly, play, say, number, wait, hop. `saved`: goods already in each tray. */
  constructor(shop, job, { saved = null, onChange = () => {} } = {}) {
    this.shop = shop; this.job = job; this.onChange = onChange; this.alive = true; this.lined = false; this.held = null; this.picked = null; this.busy = 0;
    // More places than it costs would only say "more, please": then none are shown (is-plain).
    this.layer = el('bn'); this.layer.dataset.skill = job.skill; this.layer.classList.toggle('is-plain', job.skill === 'price' && job.cells > job.want); this.trayEls = []; this.chipEls = []; this.stockEls = []; this.cords = [];
    this.hers = this.logicals(); this.fixed = []; this.pile = []; this.chosen = -1; this.misfits = 0; this.fixing = null; this.askedWay = false; this.peeks = 0;
    this.layer.addEventListener('pointerdown', e => this.down(e));
    this.layer.addEventListener('pointermove', e => this.move(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) this.layer.addEventListener(t, e => this.up(e, t !== 'pointerup'));
    shop.root.insertBefore(this.layer, shop.bell); this.build(saved);
  }
  // `aloud`: the counting voice says each one as it lands. From the third rung she keeps the
  // count herself and hears it only when she rings: reciting along is not counting out.
  get aloud() { return this.job.step < 2 || !!this.fixing || ['share', 'ways', 'ten'].includes(this.job.skill); }
  logicals() {
    const j = this.job, one = (trays, cells, locked = 0) => ({ trays, cells, locked, items: [] });
    if (j.skill === 'share') return j.plates.map((_, i) => one([i], j.cells));
    if (j.skill === 'more' || j.skill === 'take') return [one([1], j.cells)];
    if (j.skill === 'compare' || j.skill === 'join') return [];
    if (j.skill === 'ten') return [one(j.cells > 10 ? [0, 1] : [0], j.cells, j.base)];
    return [one(j.cells > 10 ? [0, 1] : [0], j.cells)];
  }
  // ------------------------------------------------------------------ what is on the counter
  geometry() { const s = this.shop; return this.G = benchLayout(s.L, s.W, s.H, this.job, { lined: this.lined, left: s.left }); }
  build(saved) {
    const j = this.job, G = this.geometry();
    G.trays.forEach((t, i) => this.makeTray(t, i)); this.dressTrays();
    if (j.skill === 'share') for (let i = 0; i < j.n; i++) this.pile.push(this.piece(j.good));
    if (j.skill === 'ten') for (let i = 0; i < j.base; i++) this.hers[0].items.push(this.piece(j.good, { locked: true }));
    if (j.skill === 'more') for (let i = 0; i < j.base; i++) this.fixed.push(this.piece(j.good, { locked: true }));
    if (j.skill === 'take') for (let i = 0; i < j.start; i++) this.fixed.push(this.piece(j.good, { locked: true, gone: i >= j.want }));
    if (j.skill === 'compare') this.baskets = j.piles.map((n, b) => Array.from({ length: n }, () => this.piece(j.good, { locked: true, basket: b })));
    if (j.skill === 'join') this.baskets = [j.a, j.b].map((n, b) => Array.from({ length: n }, () => this.piece(j.good, { locked: true, basket: b })));
    if (saved && this.hers.length) saved.forEach((list, t) => { const H = this.hers[t]; if (!H) return; for (const g of list) { if (H.items.length >= H.cells) break; if (j.skill === 'share') { const p = this.pile.pop(); if (p) H.items.push(p); } else H.items.push(this.piece(j.skill === 'price' ? null : g, j.skill === 'price' ? { coin: g === 5 ? 5 : 1 } : {})); } });
    if (j.skill === 'price') this.spent = this.hers[0].items.map(p => p.coin);
    this.fillStock(); this.place();
  }
  makeTray(t, i) {
    const n = el('bn-tray' + (t.basket ? ' bn-tray--basket' : '') + (t.mine ? ' is-hers' : '')); n.dataset.i = i; const wells = el('bn-wells'); n.append(wells); n.wells = wells;
    const badge = el('bn-num'); n.append(badge); n.badge = badge; this.layer.append(n); this.trayEls[i] = n;
  }
  dressTrays() {
    const G = this.G; this.trayEls.forEach((n, i) => n.classList.toggle('is-off', !G.trays[i])); G.trays.forEach((t, i) => {
      const n = this.trayEls[i], show = t.basket ? 0 : t.cells; n.classList.toggle('bn-tray--basket', !!t.basket || !!t.scattered);
      if (n.wells.childElementCount !== show) n.wells.replaceChildren(...Array.from({ length: show }, () => el('bn-well')));
      n.wells.style.setProperty('--cols', t.cols); n.classList.toggle('is-row', t.rows === 1 && t.cols > 5);
    });
    this.chipEls.forEach((n, i) => n?.classList.toggle('is-off', !G.chips[i]));
    G.chips.forEach((c, i) => {
      if (!c) return; let n = this.chipEls[i];
      if (!n) { n = this.chipEls[i] = el('bn-chip'); n.append(pic(this.face(c.who, 'look'))); this.layer.append(n); }
      n.dataset.who = c.who;
    });
  }
  face(who, kind = 'ask') { const g = GUESTS[who]; return g.art(g[kind] || g.ask); }
  mood(i, kind) { const n = this.chipEls[i], c = this.G.chips[i]; if (n && c) { const src = this.face(c.who, kind); if (!n.firstChild.src.endsWith(src)) n.firstChild.src = src; } }
  piece(good, extra = {}) {
    const n = el('bn-piece' + (extra.coin ? ' is-coin' + (extra.coin === 5 ? ' is-five' : '') : '')), p = { good, el: n, ...extra };
    n.append(pic(extra.coin ? shopArt(extra.coin === 5 ? 'coin5' : 'coin1') : goodArt(good))); n.piece = p; this.layer.append(n); return p;
  }
  fillStock() {
    for (const s of this.stockEls) s.remove(); const j = this.job;
    this.stockEls = this.G.stock.map((s, i) => {
      let n;
      if (s.pile) { n = el('bn-pile'); n.dataset.part = 'pile'; }
      else if (s.coin) { n = el('bn-coin'); n.append(pic(shopArt(s.coin === 5 ? 'coin5' : 'coin1'))); n.hidden = this.coinGone(i); }
      else if (s.crate) { const good = s.good === undefined ? j.good : j.goods[s.good]; n = el('bn-crate mk-crate'); n.append(pic(goodArt(good), 'mk-good mk-good--a'), pic(goodArt(good), 'mk-good mk-good--b'), pic(goodArt(good), 'mk-good mk-good--front'), el('mk-crate-board')); n.good = good; }
      else if (s.box) { n = el('bn-box'); n.style.setProperty('--cols', Math.min(5, s.n)); for (let k = 0; k < s.n; k++) n.append(el('bn-well')); const b = el('bn-num is-on'); b.textContent = String(s.n); n.append(b); n.hidden = !this.lined; }
      else { n = this.strip(s.n); }
      n.stock = s; n.dataset.n = s.n || s.coin || 0; this.layer.insertBefore(n, this.layer.firstChild); return n;
    });
  }
  strip(k) { const n = el('bn-strip' + (k === 10 ? ' is-ten' : '')); n.style.setProperty('--cols', Math.min(5, k)); for (let i = 0; i < k; i++) n.append(pic(goodArt(this.job.good))); return n; }
  coinGone(i) { const s = this.G.stock[i]; if (!s?.coin) return false; let same = this.hers[0].items.filter(p => p.coin === s.coin).length; for (let k = 0; k < i; k++) if (this.G.stock[k].coin === s.coin) same--; return same > 0; }

  /** Put everything where it belongs at this screen size. */
  place(glide = false) {
    this.quitAsk(); const G = this.geometry(), c = G.cell; this.layer.style.setProperty('--c', c + 'px'); this.layer.classList.toggle('is-gliding', glide); this.dressTrays();
    G.trays.forEach((t, i) => Object.assign(this.trayEls[i].style, { transform: `translate(${t.x}px,${t.y}px)`, width: t.w + 'px', height: t.h + 'px' }));
    G.chips.forEach((r, i) => r && Object.assign(this.chipEls[i].style, { transform: `translate(${r.x}px,${r.y}px)`, width: r.w + 'px', height: r.h + 'px' }));
    this.stockEls.forEach((n, i) => { const s = G.stock[i]; n.stock = s; Object.assign(n.style, { left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px' }); });
    this.hers.forEach((H, h) => H.items.forEach((p, k) => this.stand(p, this.spot(h, k))));
    G.trays.forEach((t, i) => { const w = this.trayEls[i].wells; w.style.translate = `${t.ox || 0}px ${t.oy || 0}px`; }); const j = this.job;
    if (j.skill === 'more' || j.skill === 'take') { const t = G.trays[0], sc = t.scattered ? scatter(10, this.fixed.length, j.base * 7 + j.want) : null; this.fixed.forEach((p, k) => { const s = sc ? sc[k] : { i: k, dx: 0, dy: 0, turn: 0 }, a = cellAt(t, s.i, c); this.stand(p, { x: a.x + s.dx * c, y: a.y + s.dy * c }, s.turn); }); }
    if (this.heap) { const t = G.trays[0], sc = scatter(t.cells, this.heap.length, j.seed); this.heap.forEach((p, k) => { const s = sc[k], a = cellAt(t, s.i, c); this.stand(p, { x: a.x + s.dx * c, y: a.y + s.dy * c }, s.turn); }); }
    if (this.baskets) this.baskets.forEach((list, b) => { const t = G.trays[b], sc = t.scattered ? scatter(t.cells, list.length, j.seed + b * 13) : null; list.forEach((p, k) => { const s = sc ? sc[k] : { i: k, dx: 0, dy: 0, turn: 0 }, a = cellAt(t, s.i, c); this.stand(p, { x: a.x + s.dx * c, y: a.y + s.dy * c }, s.turn); }); });
    if (j.skill === 'share') { const s = G.stock[0]; this.pile.forEach((p, k) => this.stand(p, this.pileSpot(s, k))); }
    if (this.cloths) this.cloths.forEach((n, i) => { const t = G.trays[i]; Object.assign(n.style, { left: t.x - c * .12 + 'px', top: t.y - c * .25 + 'px', width: t.w + c * .24 + 'px', height: t.h + c * .4 + 'px' }); });
    if (j.skill === 'join') this.placePull(); if (this.cords.length) this.tie();
    this.count(); if (glide) setTimeout(() => this.alive && this.layer.classList.remove('is-gliding'), 480);
  }
  /** Two little heaps that want to be one: a line round both, and an arrow from each to the other. */
  placePull() {
    const on = !!this.baskets, G = this.G, c = G.cell; if (!on) { for (const n of this.pull || []) n.classList.add('is-off'); return; }
    if (!this.pull) { const line = el('bn-pull'), arrows = el('bn-pull is-arrows'); arrows.append(pullArrows()); this.pull = [line, arrows]; this.layer.insertBefore(line, this.layer.firstChild); this.layer.append(arrows); }
    const [a, b] = G.trays, pad = c * .34; for (const n of this.pull) { Object.assign(n.style, { left: a.x - pad + 'px', top: a.y - pad + 'px', width: b.x + b.w - a.x + pad * 2 + 'px', height: a.h + pad * 2 + 'px' }); n.style.setProperty('--gap', b.x - a.x - a.w + 'px'); }
  }
  pileSpot(s, k) { const c = this.G.cell; return { x: s.x + (.15 + (k % s.cols) + .5) * c, y: s.y + (.15 + Math.floor(k / s.cols) + .5) * c }; }
  spot(h, k) {
    const H = this.hers[h]; if (this.job.skill === 'price') return this.coinSpot(k);
    const t = H.trays.length > 1 && k >= 10 ? 1 : 0; return cellAt(this.G.trays[H.trays[t]], k - t * 10, this.G.cell);
  }
  // A five-coin covers five places, so the tray shows what it is worth.
  coinSpot(k) { const items = this.hers[0].items, five = items.filter(p => p.coin === 5), p = items[k], T = this.G.trays[0], c = this.G.cell; if (p?.coin === 5) { const row = five.indexOf(p); const a = cellAt(T, row * 5 + 2, c); return a; } const ones = items.filter(q => q.coin === 1).indexOf(p); return cellAt(T, five.length * 5 + Math.max(0, ones), c); }
  stand(p, at, turn = 0) { p.at = at; p.turn = turn; p.el.style.transform = `translate(${at.x}px,${at.y}px) translate(-50%,-50%) rotate(${turn}deg)`; }
  worth(items) { return items.reduce((n, p) => n + (p.coin || 1), 0); }
  totals() { return this.hers.map(H => this.worth(H.items)); }
  /** The number beside the amount: she meets it there, it is never the only way to know. */
  count() {
    const j = this.job, num = (i, n) => { const b = this.trayEls[i]?.badge; if (b) { b.textContent = n ? String(n) : ''; b.classList.toggle('is-on', n > 0); } }, quiet = !this.aloud && !this.revealed;
    this.hers.forEach(H => { const n = this.worth(H.items); if (H.trays.length > 1) { num(H.trays[0], quiet ? 0 : Math.min(10, n)); num(H.trays[1], quiet ? 0 : Math.max(0, n - 10)); } else num(H.trays[0], quiet ? 0 : n); });
    if (j.skill === 'more') num(0, j.base); if (j.skill === 'take') num(0, this.lifted ? j.want : 0); if (this.baskets) this.baskets.forEach((l, b) => num(b, this.lined || j.skill === 'join' ? l.length : 0)); if (this.heap) num(0, 0);
    this.trayEls.forEach((n, i) => n.classList.toggle('is-full', this.hers.some(H => H.trays.includes(i) && !this.job.plates && this.worth(H.items) >= (H.trays.indexOf(i) + 1) * Math.min(10, H.cells) && j.skill !== 'more' && j.skill !== 'take')));
    this.shop.showNumber?.(quiet || !this.hers.length || j.plates ? null : this.totals()[0] || 0);
    const r = this.check(); this.shop.bell.classList.toggle('is-ready', !this.busy && r.ok && (j.step === 0 || !!this.fixing) && this.hers.length > 0);
  }
  check() { return checkJob(this.job, { trays: this.totals(), pile: this.pile.length, chosen: this.chosen, goods: this.hers[0]?.items.map(p => p.good) || [] }); }
  state() { return !this.hers.length ? [] : this.hers.map(H => H.items.filter(p => !p.locked).map(p => p.coin || p.good)); }
  changed() { if (this.landing) { this.count(); return; } this.count(); this.onChange(this.state()); if (this.fixing) this.afterFix(); }

  // ------------------------------------------------------------------ the story before the work
  async intro(again = false) {
    const s = this.shop, j = this.job; if (j.skill === 'take') return this.takeStory(again);
    if (j.skill === 'more') { for (const p of this.fixed) { if (!this.alive) return; s.hop(p.el.firstChild, 'pulse'); await s.wait(70); } s.hop(this.chipEls[0], 'nod'); }
    if (j.skill === 'share') for (const n of this.chipEls) { if (n) s.hop(n, 'hop'); await s.wait(130); }
    if (j.skill === 'join') { for (const list of this.baskets || []) { for (const p of list) s.hop(p.el.firstChild, 'pulse'); await s.wait(260); } return; }
    if (j.cover && !this.lined) { this.cover(false); await s.wait(2600); if (this.alive && !this.lined && this.chosen < 0) { this.cover(true); s.play('unwrap'); } }
  }
  cover(on) { if (!this.cloths) { this.cloths = this.trayEls.map(() => { const n = pic(shopArt('cloth'), 'bn-cloth'); this.layer.append(n); return n; }); this.place(); } this.covered = on; for (const n of this.cloths) n.classList.toggle('is-down', on); }
  // Automatic demonstrations leave room for the whole number. Her own taps
  // still interrupt immediately. A stalled recording never stalls the game.
  countBeat(n) {
    const s = this.shop;
    return Promise.all([s.wait(380), Promise.race([s.number(n), s.wait(1500, true)])]);
  }
  /** She sees how many there are, the cloth comes down, and somebody helps himself. */
  async takeStory(again = false) {
    const s = this.shop, j = this.job, run = this.storyRun = (this.storyRun || 0) + 1, ok = () => this.alive && this.storyRun === run; this.busy++;
    if (!this.cloths) this.cloths = [pic(shopArt('cloth'), 'bn-cloth')], this.layer.append(this.cloths[0]);
    try {
      const cloth = this.cloths[0]; this.lifted = false; cloth.classList.remove('is-down'); for (const p of this.fixed) { p.el.classList.remove('is-gone'); p.el.style.opacity = ''; p.el.style.scale = ''; } this.place();
      for (const [k, p] of this.fixed.entries()) { if (!ok()) return; s.hop(p.el.firstChild, 'pulse'); s.play('tap'); if (j.step < 2 && !again) await this.countBeat(k + 1); else await s.wait(90); }
      await s.wait(j.step < 2 ? 500 : 1300); if (!ok()) return;
      cloth.classList.add('is-down'); s.play('unwrap'); await s.wait(620); if (!ok()) return;
      for (const p of this.fixed.filter(p => p.gone)) {
        if (!ok()) return; const mouth = s.mouth(); p.el.style.zIndex = 9; s.hop(cloth, 'shake'); s.play('market_pick');
        await s.fly(p.el, p.at, mouth, { ms: 560, arc: 90, spin: 180, scale: .8 }); if (!ok()) return; p.el.classList.add('is-gone'); p.el.style.zIndex = ''; s.munch(j.thief); await s.wait(430);
      }
      if (ok() && !again) await Promise.race([s.say('mkt_job_took'), s.wait(2600, true)]);
    } finally { this.busy--; if (this.alive) this.count(); }
  }

  // ------------------------------------------------------------------ the question, acted out
  /** What they want, shown with the things on the counter: pale copies come, make the picture of
   * it, and go again, so nothing is done for her. Her hand ends it at once. `quiet`: no words. */
  async ask({ quiet = false } = {}) {
    this.quitAsk(); const s = this.shop, j = this.job, run = this.askRun, act = this['ask_' + (j.skill === 'join' && this.lined ? 'box' : j.skill)];
    const ok = () => this.alive && run === this.askRun && !this.held && !this.landing && !this.busy && !this.fixing; if (!ok() || !act) return;
    const words = askWords(j, { lined: this.lined }), own = !quiet && !!words.own && await hasOwnLine(words.own); if (!ok()) return;
    const left = quiet || own ? [] : [...words.spare]; if (own) void s.say(words.own);
    const line = () => { const key = left.shift(); return key ? s.heard(s.say(key)) : Promise.resolve(); };
    this.asking = true; try { await act.call(this, ok, line); if (ok()) await s.wait(900); } finally { if (run === this.askRun) this.quitAsk(); }
  }
  quitAsk() {
    this.askRun = (this.askRun || 0) + 1; for (const n of this.askers || []) { n.classList.add('is-off'); setTimeout(() => n.remove(), 260); } this.askers = [];
    if (!this.asking) return; this.asking = false; for (const n of this.layer.querySelectorAll('.is-ask')) if (n.classList.contains('bn-well')) n.classList.remove('is-ask');
    if (this.baskets && !this.held && !this.busy) { this.layer.classList.remove('is-gliding'); this.baskets.forEach((_, b) => this.carry(b, 0, 0)); }
  }
  /** A pale copy of a thing, there only while they ask. */
  pale(good, at, cls = '') { const n = el('bn-piece is-ask' + cls); n.append(pic(goodArt(good))); n.at = at; n.style.transform = `translate(${at.x}px,${at.y}px) translate(-50%,-50%)`; this.layer.append(n); this.askers.push(n); return n; }
  /** Theirs, matched one for one in her row; then one more, or one back again. */
  async ask_more(ok, line) {
    const s = this.shop, j = this.job, have = this.hers[0].items.length, pace = Math.min(260, 1800 / j.base), row = []; s.hop(this.chipEls[0], 'nod'); await s.wait(260);
    for (let k = 0; k < j.base; k++) { if (!ok()) return; s.hop(this.fixed[k].el.firstChild, 'pulse'); if (k >= have) row[k] = this.pale(j.good, this.spot(0, k)); s.play('tap'); await s.wait(pace); }
    await s.wait(320); if (!ok()) return; s.hop(s.guestEl, 'nod');
    if (j.d > 0) for (let i = 0; i < j.d; i++) { if (!ok()) return; if (j.base + i >= have) this.pale(j.good, this.spot(0, j.base + i), ' is-plus'); s.play('shop_pop'); await Promise.all([s.wait(800), line()]); }
    else if (j.d < 0) { row[j.base - 1]?.classList.add('is-minus'); s.play('shop_pop'); await Promise.all([s.wait(1000), line()]); }
    else { row.forEach(n => n && s.hop(n.firstChild, 'pulse')); await Promise.all([s.wait(800), line()]); }
  }
  /** Every empty place is seen full for a moment, and then the pieces that could go there stir. */
  async ask_ten(ok, line) {
    const s = this.shop, j = this.job, H = this.hers[0], said = line();
    for (let k = H.items.length; k < H.cells; k++) { if (!ok()) return; this.trayEls[H.trays[H.trays.length > 1 && k >= 10 ? 1 : 0]].wells.children[k % 10]?.classList.add('is-ask'); this.pale(j.good, this.spot(0, k)); s.play('tap'); await s.wait(230); }
    await s.wait(350);
    for (const n of this.stockEls.filter(n => !n.hidden)) { if (!ok()) return; s.hop(n, 'pulse'); await s.wait(210); } await said;
  }
  /** Some of this and some of that, and the whole tray full. */
  async ask_ways(ok, line) {
    const s = this.shop, j = this.job, H = this.hers[0];
    for (const [i, k] of [0, H.cells - 1].entries()) { if (!ok()) return; const crate = this.stockEls.find(n => n.good === j.goods[i]); s.hop(crate, 'pulse'); if (k >= H.items.length) { const to = this.spot(0, k), n = this.pale(j.goods[i], to); void s.fly(n, mid(crate.stock), to, { ms: 380, arc: 60 }); } s.play('market_pick'); await Promise.all([s.wait(520), line()]); }
    for (let k = Math.max(1, H.items.length); k < H.cells - 1; k++) { if (!ok()) return; this.trayEls[H.trays[0]].wells.children[k]?.classList.add('is-ask'); s.play('tap'); await s.wait(150); }
  }
  /** One goes to each friend. How many times round it goes is hers to find. */
  async ask_share(ok, line) {
    const s = this.shop, j = this.job, said = line(); for (const n of this.chipEls) { if (n) s.hop(n, 'nod'); await s.wait(130); }
    for (let r = 0; r < (j.each > 2 ? 2 : 1); r++) for (let h = 0; h < j.plates.length; h++) {
      const from = this.pile.at(-1 - r * j.plates.length - h), k = this.hers[h].items.length + r; if (!ok()) return; if (!from || k >= this.hers[h].cells) continue;
      const to = this.spot(h, k), n = this.pale(j.good, to); s.hop(from.el.firstChild, 'pulse'); s.play('market_pick'); await s.fly(n, from.at, to, { ms: 300, arc: 50 }); if (!ok()) return; s.hop(this.chipEls[h], 'nod'); await s.wait(120);
    }
    await said;
  }
  /** They stretch up tall for the most and crouch for the fewest, and their card says the same. */
  async ask_compare(ok, line) {
    const s = this.shop, j = this.job; s.hop(s.guestEl, j.fewest ? 'small' : 'big'); s.hop(s.slip.querySelector('.wk-tower.is-this'), 'pulse'); s.play(j.fewest ? 'shop_pop' : 'boing'); await Promise.all([s.wait(1300), line()]);
    for (let b = 0; b < this.baskets?.length; b++) { if (!ok()) return; this.layer.classList.add('is-gliding'); this.carry(b, 0, -this.G.cell * .3); s.play('tap'); await s.wait(360); if (!ok()) return; this.carry(b, 0, 0); await s.wait(200); }
  }
  /** One pile leans over to the other, twice. */
  async ask_join(ok, line) {
    const s = this.shop, A = this.G.trays[0], B = this.G.trays[1], lean = (B.x - A.x - A.w) * .5, said = line();
    for (let i = 0; i < 2; i++) { if (!ok() || !this.baskets) return; this.layer.classList.add('is-gliding'); this.carry(0, lean, 0); s.play('tap'); await s.wait(480); if (!ok() || !this.baskets) return; this.carry(0, 0, 0); await s.wait(420); } await said;
  }
  /** All of them stir, and each box opens in turn: which one? */
  async ask_box(ok) {
    const s = this.shop; this.heap.forEach((p, k) => setTimeout(() => ok() && s.hop(p.el.firstChild, 'pulse'), k * 45)); await s.wait(620); if (!ok()) return;
    // Would they go in here? Or here? Or here? Pale ones hover over each box and settle in none.
    if (!this.covered) {
      const c = this.G.cell, all = this.heap.map(p => this.pale(this.job.good, p.at)), n = all.length, per = n > 6 ? 5 : 3; for (const q of all) { q.style.transition = 'transform .3s cubic-bezier(.3, 1.2, .5, 1), opacity .24s'; void q.offsetWidth; }
      for (const b of this.stockEls) {
        if (!ok()) return; const m = mid(b.stock); all.forEach((q, k) => { const row = Math.floor(k / per), wide = Math.min(per, n - row * per); q.style.transform = `translate(${m.x + (k % per - (wide - 1) / 2) * c * .42}px,${b.stock.y - c * .28 - row * c * .36}px) translate(-50%,-50%) scale(.56)`; });
        s.play('tap'); await s.wait(320); if (!ok()) return; s.hop(b, 'pulse'); s.hop(s.guestEl, 'nod'); await s.wait(430);
      }
      this.heap.forEach((p, k) => { all[k].style.transform = `translate(${p.at.x}px,${p.at.y}px) translate(-50%,-50%)`; }); await s.wait(320); return;
    }
    const heap = mid(this.G.trays[0]); s.showHand(heap, ...this.stockEls.map(n => mid(n.stock)), heap); // back again: it points at none of them
    for (const n of this.stockEls) { if (!ok()) return; s.hop(n, 'pulse'); await s.wait(430); }
  }
  /** The cloth stirs, and its shape is laid over her own row: as many as there are under here. */
  async ask_take(ok) {
    const s = this.shop, A = this.G.trays[0], B = this.G.trays[1], cloth = this.cloths?.[0]; if (!cloth || this.lifted) return; s.hop(cloth, 'shake'); s.play('unwrap'); await s.wait(520); if (!ok()) return;
    const n = pic(shopArt('cloth'), 'bn-cloth is-down is-ask'); n.style.cssText = cloth.style.cssText; this.layer.append(n); this.askers.push(n); void n.offsetWidth; n.style.transform = `translate(${B.x - A.x}px,${B.y - A.y}px)`; await s.wait(760); if (!ok()) return;
    n.classList.add('is-off'); for (const w of this.trayEls[1].wells.children) { if (!ok()) return; w.classList.add('is-ask'); s.play('tap'); await s.wait(110); }
  }
  /** The number they said, and where the things for it come from and go to. */
  async ask_count(ok) { const s = this.shop; await s.wait(700); if (!ok()) return; s.hop(this.stockEls[0], 'pulse'); await s.wait(300); if (ok()) s.hop(this.trayEls[0], 'nod'); }
  async ask_price(ok) { const s = this.shop; await s.wait(700); for (const n of this.stockEls) { if (!ok()) return; if (!n.hidden) s.hop(n, 'pulse'); await s.wait(70); } if (ok()) s.hop(this.trayEls[0], 'nod'); }

  // ------------------------------------------------------------------ her hand
  part(target) { for (let n = target; n && n !== this.layer; n = n.parentNode) { if (this.pull?.includes(n)) return { tray: target.closest('.is-b') ? 1 : 0 }; if (n.piece) return { piece: n.piece }; if (n.stock && !n.stock.pile) return { stock: n }; if (this.trayEls.includes(n)) return { tray: this.trayEls.indexOf(n) }; } return null; }
  down(e) {
    const s = this.shop; if (this.held || this.busy || !this.alive || !s.benchOpen() || (e.button || 0) > 0) return;
    const hit = this.part(e.target); if (!hit) return; e.preventDefault(); this.quitAsk();
    const p = s.point(e), h = { id: e.pointerId, p, at: { ...p }, start: { ...p }, moved: 0, v: 0, ...hit };
    if (this.baskets) { const b = hit.piece ? hit.piece.basket : hit.tray; if (b === undefined) return; h.basket = b; }
    // All of them belong in one box, so whichever she takes hold of, they come along together.
    else if (this.heap && !this.covered && (hit.piece || hit.tray === 0)) h.heap = hit.piece || this.heap[0];
    else if (hit.stock?.stock.box) { if (hit.stock.hidden) return; h.box = this.stockEls.indexOf(hit.stock); }
    else if (hit.stock) { if (hit.stock.hidden) return; h.n = Number(hit.stock.dataset.n) || 1; h.ghost = this.ghost(hit.stock, h.n); if (hit.stock.stock.coin) hit.stock.classList.add('is-lent'); }   // never hide what is under her finger: WebKit then cancels the touch
    else if (hit.piece) { if (hit.piece.locked) { this.poke(hit.piece); return; } h.from = this.home(hit.piece); h.ghost = hit.piece.el; h.ghost.classList.add('is-up'); }
    s.play('market_pick'); this.held = h; try { this.layer.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
    if (h.ghost || h.heap || h.basket !== undefined) this.follow();
  }
  // Somebody else's things only wriggle: they are there to look at.
  poke(p) { this.shop.hop(p.el.firstChild, 'pulse'); this.shop.play('tap'); if (this.job.skill === 'more') void this.shop.number(this.fixed.indexOf(p) + 1); }
  home(piece) { for (const [h, H] of this.hers.entries()) { const k = H.items.indexOf(piece); if (k >= 0) return { h, k }; } return { h: -1, k: this.pile.indexOf(piece) }; }
  ghost(stockEl, n) {
    const s = stockEl.stock; if (s.coin) { const g = this.piece(null, { coin: s.coin }); g.el.classList.add('is-up', 'is-new'); g.el.isPiece = g; this.shop.hop(stockEl); return g.el; }
    if (n === 1) { const g = this.piece(stockEl.good || this.job.good); g.el.classList.add('is-up', 'is-new'); g.el.isPiece = g; this.shop.hop(stockEl); return g.el; }
    const g = this.strip(n); g.classList.add('is-ghost'); g.style.width = s.w + 'px'; g.style.height = s.h + 'px'; this.layer.append(g); stockEl.classList.add('is-lent'); return g;
  }
  follow() { const step = () => { const h = this.held; if (!h || !this.alive) return; h.at.x += (h.p.x - h.at.x) * .62; h.at.y += (h.p.y - h.at.y) * .62; h.v += ((h.p.x - h.at.x) * .5 - h.v) * .3; if (h.heap) this.haul(h.at, h.start); else if (h.basket !== undefined) this.carry(h.basket, h.at.x - h.start.x, h.at.y - h.start.y); else h.ghost.style.transform = `translate(${h.at.x}px,${h.at.y}px) translate(-50%,-60%) rotate(${Math.max(-16, Math.min(16, h.v))}deg)`; h.raf = requestAnimationFrame(step); }; step(); }
  carry(b, dx, dy) { const t = this.G.trays[b]; this.trayEls[b].style.transform = `translate(${t.x + dx}px,${t.y + dy}px)`; this.trayEls[b].style.zIndex = dx || dy ? 6 : ''; if (this.cloths?.[b]) this.cloths[b].style.transform = `translate(${dx}px,${dy}px)`; for (const p of this.baskets[b]) { p.el.style.transform = `translate(${p.at.x + dx}px,${p.at.y + dy}px) translate(-50%,-50%) rotate(${p.turn}deg)`; p.el.style.zIndex = dx || dy ? 7 : ''; } }
  /** The whole heap comes along, and bunches up round her finger the further she takes it. */
  haul(at, from) {
    const c = this.G.cell, n = this.heap.length, cols = Math.ceil(Math.sqrt(n)), dx = at ? at.x - from.x : 0, dy = at ? at.y - from.y : 0, k = Math.min(1, Math.hypot(dx, dy) / (c * 1.6));
    this.heap.forEach((p, i) => { const g = { x: (i % cols - (cols - 1) / 2) * c * .62, y: (Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2) * c * .55 }; p.now = at ? { x: (p.at.x + dx) * (1 - k) + (at.x + g.x) * k, y: (p.at.y + dy) * (1 - k) + (at.y + g.y) * k } : null; const q = p.now || p.at; p.el.style.transform = `translate(${q.x}px,${q.y}px) translate(-50%,-50%) rotate(${p.turn}deg)`; p.el.style.zIndex = at ? 7 : ''; });
  }
  move(e) { const h = this.held; if (!h || e.pointerId !== h.id) return; h.p = this.shop.point(e); h.moved = Math.max(h.moved, Math.hypot(h.p.x - h.start.x, h.p.y - h.start.y)); }
  up(e, cancelled) {
    const h = this.held; if (!h || e.pointerId !== h.id) return; cancelAnimationFrame(h.raf); this.held = null; const s = this.shop, at = h.p, tap = h.moved < 14;
    if (h.heap) {
      const i = cancelled || tap ? -1 : this.stockEls.findIndex(n => !n.hidden && inside(at, n.stock, this.G.cell * .3)); if (i >= 0) { void this.tryBox(i); return; }
      this.layer.classList.add('is-gliding'); this.haul(); setTimeout(() => this.alive && !this.busy && this.layer.classList.remove('is-gliding'), 480); if (tap && !cancelled) this.poke(h.heap); return;
    }
    if (h.box !== undefined) { if (!cancelled && inside(at, h.stock.stock, 20) || !cancelled && h.moved > 40) void this.tryBox(h.box); return; }
    if (h.basket !== undefined && this.job.skill === 'join') { const d = at.x - h.start.x, toward = h.basket === 0 ? d : -d; if (!cancelled && (tap || toward > this.G.cell * .9)) void this.merge(h.basket); else this.carry(h.basket, 0, 0); return; }
    if (h.basket !== undefined) { if (!cancelled && (tap || at.y < this.G.trays[h.basket].y - this.G.cell * .5 && h.start.y - at.y > 60)) void this.give(h.basket); else this.carry(h.basket, 0, 0); return; }
    if (h.tray !== undefined) { if (tap && !cancelled) this.tapTray(h.tray); return; }
    const over = cancelled ? -1 : this.overTray(at);
    if (h.stock) { h.stock.classList.remove('is-lent'); if (h.stock.stock.coin) h.stock.hidden = true; const to = tap && !cancelled ? this.nextTray() : over; void (to >= 0 ? this.add(to, h, at) : this.putBack(h, at)); return; }
    const p = h.piece; p.el.classList.remove('is-up', 'is-new');
    if (tap && !cancelled && this.job.plates && h.from.h >= 0 && (this.picked || this.pile.length > this.job.left && !this.fixing)) { this.stand(p, p.at); const q = this.picked || this.pile.at(-1); void this.deal(q, h.from.h, q.at); return; }
    if (h.from.h < 0) {   // from the pile that is being shared out
      if (tap && !cancelled) { this.pick(p); this.stand(p, p.at); return; }
      if (over >= 0) { void this.deal(p, over, at); return; } void this.glideTo(p, at, p.at); return;
    }
    if (this.job.plates && over >= 0 && over !== h.from.h) { void this.deal(p, over, at); return; }
    if (over === h.from.h && !tap) { void this.glideTo(p, at, p.at); return; }
    void this.takeOut(p, h.from, at);
  }
  overTray(at) { let best = -1, d = 1e9; this.hers.forEach((H, h) => { for (const i of H.trays) { const r = this.G.trays[i]; if (inside(at, r, this.G.cell * .7)) { const m = mid(r), q = Math.abs(at.y - m.y) + Math.abs(at.x - m.x) * .1; if (q < d) { d = q; best = h; } } } }); return best; }
  nextTray() { return this.hers.length === 1 ? 0 : -1; }
  // ------------------------------------------------------------------ sharing
  pick(p) { const on = this.picked !== p; this.picked?.el.classList.remove('is-picked'); this.picked = on ? p : null; if (on) p.el.classList.add('is-picked'); this.layer.classList.toggle('has-picked', on); this.shop.play('tap'); }
  tapTray(i) {
    const h = this.hers.findIndex(H => H.trays.includes(i)); if (h < 0) { this.shop.hop(this.trayEls[i], 'nod'); return; }
    if (this.job.plates) { const p = this.picked || this.pile.at(-1); if (p) void this.deal(p, h, p.at); return; }
    this.shop.hop(this.trayEls[i], 'nod');
  }
  async deal(p, h, at) {
    const H = this.hers[h], from = this.home(p); if (H.items.length >= H.cells) { this.shop.play('shop_thunk'); void this.glideTo(p, at, p.at); return; }
    if (this.picked) { this.picked.el.classList.remove('is-picked'); this.picked = null; this.layer.classList.remove('has-picked'); }
    if (from.h < 0) this.pile.splice(from.k, 1); else this.hers[from.h].items.splice(from.k, 1);
    H.items.push(p); const to = this.spot(h, H.items.length - 1); this.retidy(p); p.at = to; p.turn = 0; const n = H.items.length;
    await this.shop.fly(p.el, at, to, { ms: 260, arc: 50 }); if (!this.alive) return; this.stand(p, to); this.land(p); this.shop.hop(this.chipEls[h], 'nod'); void this.shop.number(n); this.changed();
  }
  retidy(skip) { this.hers.forEach((H, h) => H.items.forEach((q, k) => { if (q !== skip) this.stand(q, this.spot(h, k)); })); if (this.job.plates) this.pile.forEach((q, k) => { if (q !== skip) this.stand(q, this.pileSpot(this.G.stock[0], k)); }); }
  land(p) { this.shop.hop(p.el.firstChild, 'pulse'); this.shop.play('market_scan'); }
  async glideTo(p, a, b) { p.at = b; await this.shop.fly(p.el, a, b, { ms: 220, arc: 20 }); if (this.alive) this.stand(p, b, p.turn); this.shop.play('place'); }

  // ------------------------------------------------------------------ in and out of her tray
  async add(h, held, at) {
    const H = this.hers[h], n = held.n, one = held.ghost.isPiece, free = H.cells - this.worth(H.items);
    if (n > free && held.stock?.stock.coin && this.job.skill === 'price') { await this.tooMuch(held, at); return; }
    if (n > free) { await this.misfit(held, at, H); return; }
    // Quick taps all count: only the bell waits for the last one to land.
    this.landing = (this.landing || 0) + 1; const start = H.items.length;
    try {
      let list;
      if (one) list = [one]; else { const r = held.ghost.getBoundingClientRect(), w = r.width / Math.min(5, n); held.ghost.remove(); list = Array.from({ length: n }, (_, i) => { const p = this.piece(this.job.good); p.from = { x: at.x + (i % 5 - (Math.min(5, n) - 1) / 2) * w, y: at.y + Math.floor(i / 5) * w }; return p; }); const group = {}; for (const p of list) p.group = this.job.skill === 'ten' ? group : null; if (this.job.skill === 'ten') { group.list = list; group.stock = held.stock; held.stock.hidden = true; } }
      for (const p of list) { p.el.classList.remove('is-up', 'is-new'); H.items.push(p); }
      this.shop.checkSoon?.(); const flights = list.map(async (p, i) => { const k = start + i; await this.shop.wait(i * 75); if (!this.alive) return; const to = this.spot(h, H.items.indexOf(p)); await this.shop.fly(p.el, p.from || at, to, { ms: 240, arc: 46 }); if (!this.alive) return; this.stand(p, to); this.land(p); if (list.length === 1 && this.aloud) void this.shop.number(this.worth(H.items.slice(0, k + 1))); });
      await Promise.all(flights); if (!this.alive) return;
      if (list.length > 1 && this.aloud) void this.shop.number(this.worth(H.items)); if (one?.coin) this.retidy();
      if (this.worth(H.items) === 10 || H.items.length === H.cells) this.shine(H);
    } finally { this.landing--; } this.changed();
  }
  shine(H) { H.items.forEach((p, i) => setTimeout(() => this.alive && this.shop.hop(p.el.firstChild, 'pulse'), i * 45)); if (this.job.skill === 'ten') { this.shop.steer('mkt_fits'); this.shop.play('market_fix'); } }
  /** Too long for the gap: it lies across the empty places, the end sticks out, it slides back. */
  async misfit(h, at, H) {
    this.busy++; const s = this.shop, k = H.items.length, a = k < H.cells ? this.spot(0, k) : mid(this.G.trays[H.trays.at(-1)]), g = h.ghost, c = this.G.cell; this.misfits++; g.classList.add('is-odd');
    try {
      const to = h.n > 1 && h.n <= 5 ? { x: a.x + (h.n - 1) / 2 * c, y: a.y } : a; await s.fly(g, at, to, { ms: 260, arc: 30 }); if (!this.alive) return; s.play('shop_thunk'); s.hop(this.trayEls[H.trays.at(-1)], 'shake'); this.misfitWords(h.n, H); await s.wait(900); if (!this.alive) return; g.classList.remove('is-odd'); await this.putBack(h, to);
    } finally { this.busy--; }
  }
  /** It costs six and all six are in: there is no place for this one. It jumps out again, and
   * whoever is paying catches it. "Hey, that one is mine!" */
  async tooMuch(h, at) {
    this.busy++; const s = this.shop, T = this.G.trays[0], g = h.ghost, over = { x: T.x + T.w / 2, y: T.y + T.h * .3 }; if (!this.spilled) { this.spilled = true; s.missed++; }
    try {
      g.classList.add('is-odd'); await s.fly(g, at, over, { ms: 220, arc: 30 }); if (!this.alive) return; s.play('boing'); s.hop(this.trayEls[0], 'shake'); s.pose('puzzled'); s.shakeGuest(); s.steer('mkt_too_much'); await s.wait(320); if (!this.alive) return;
      g.classList.remove('is-odd'); s.pose('gave'); await s.fly(g, over, s.purseOf(), { ms: 460, arc: s.H * .16, spin: 540, scale: .7 }); g.remove(); if (!this.alive) return; s.laughGuest(); s.hop(s.guestEl, 'hop'); await s.wait(280);
    } finally { this.busy--; } if (this.alive) this.changed();
  }
  /** Too much lies there, she has been shown, and nothing moves. Then whoever paid takes back what is
   * theirs, one coin after the other, and what is left is exactly right. */
  async takeBack() {
    const s = this.shop, H = this.hers[0], over = this.check().over || 0; if (this.busy || this.held || this.landing || !over) return;
    const extra = this.lastWorth(H.items, over), exact = this.worth(extra) === over; this.busy++; this.clear(); s.pose('gave');
    try {
      for (const p of extra) {
        H.items = H.items.filter(q => q !== p); this.retidy(p); s.play('shop_pop'); const stock = exact ? null : this.stockEls.find(n => n.hidden && n.stock.coin === p.coin); p.el.classList.add('is-up');
        await s.fly(p.el, p.at, stock ? mid(stock.stock) : s.purseOf(), { ms: 420, arc: s.H * .12, spin: 360, scale: stock ? 1 : .7 }); p.el.remove(); if (!this.alive) return; if (stock) stock.hidden = false; this.count(); await s.wait(110); if (!this.alive) return;
      }
      s.laughGuest(); s.hop(s.guestEl, 'hop'); await s.wait(300);
    } finally { this.busy--; } if (this.alive) this.changed();
  }
  /** Only what is true: a full tray that is right wants the bell; "too many" wants one she can take out. */
  misfitWords(n, H) {
    const s = this.shop; if (this.check().ok) { s.bell.classList.add('is-ready'); s.hop(s.bell, 'pulse'); return; }
    if (n > 1) s.steer('mkt_too_long'); else if (H.items.some(p => !p.locked)) s.steer('mkt_too_many');
  }
  async putBack(h, at) { const s = h.stock, to = mid(s.stock), g = h.ghost; await this.shop.fly(g, at, to, { ms: 260, arc: 40 }); g.remove(); if (!this.alive) return; if (s.stock.coin) s.hidden = false; this.shop.play('place'); this.shop.hop(s); this.count(); }
  async takeOut(p, from, at) {
    const H = this.hers[from.h], group = p.group; const gone = group ? group.list : [p]; H.items = H.items.filter(q => !gone.includes(q));
    if (this.job.plates) { this.pile.push(p); this.retidy(p); const to = this.pileSpot(this.G.stock[0], this.pile.length - 1); await this.glideTo(p, at, to); if (this.alive) this.changed(); return; }
    this.retidy(); this.shop.play('shop_pop'); const stock = group ? group.stock : this.stockEls.find(n => p.coin ? n.stock.coin === p.coin && n.hidden : n.good === p.good) || this.stockEls[0], to = mid(stock.stock);
    await Promise.all(gone.map(q => this.shop.fly(q.el, q === p ? at : q.at, to, { ms: 300, arc: 60 }).then(() => q.el.remove()))); if (!this.alive) return;
    if (p.coin || group) stock.hidden = false; this.shop.hop(stock); if (this.aloud) void this.shop.number(this.worth(H.items)); this.changed();
  }

  // ------------------------------------------------------------------ two groups become one
  /** She pushes one little group into the other. Nobody asks a sum: she made one. */
  async merge(b) {
    const s = this.shop; if (this.busy || !this.baskets) return; this.busy++;
    try {
      const A = this.G.trays[0], B = this.G.trays[1], gap = B.x - A.x - A.w; this.layer.classList.add('is-gliding'); this.carry(b, b === 0 ? gap : -gap, 0); s.play('whoosh'); await s.wait(430); if (!this.alive) return;
      s.play('shop_thunk'); this.heap = this.baskets.flat(); this.baskets = null; this.lined = true; for (const p of this.heap) p.el.style.zIndex = ''; for (const n of this.trayEls) n.style.zIndex = ''; this.fillStock(); this.place(true); await s.wait(520); if (!this.alive) return;
      this.stockEls.forEach((n, i) => { n.hidden = false; n.style.animationDelay = i * .09 + 's'; n.classList.add('is-new'); }); s.play('place');
      if (this.job.cover) { await s.wait(1500); if (!this.alive) return; this.cloths = [pic(shopArt('cloth'), 'bn-cloth')]; this.layer.append(this.cloths[0]); this.place(); void this.cloths[0].offsetWidth; this.cloths[0].classList.add('is-down'); this.covered = true; s.play('unwrap'); await s.wait(460); }
      } finally { this.busy--; this.layer.classList.remove('is-gliding'); }
    if (this.alive) { s.told.job = 0; void s.sayJob(); } // a new question: which box?
  }
  /** Every one hops into a place of its own. Too small and some are left standing; too big and there are holes. */
  async tryBox(i) {
    const s = this.shop, j = this.job; if (this.busy) return; this.busy++; this.chosen = i; this.clear(); let won = false;
    try {
      if (this.covered) { this.covered = false; this.cloths[0].classList.remove('is-down'); await s.wait(300); }
      const n = this.stockEls[i], box = n.stock, c = this.G.cell, was = this.heap.map(p => ({ ...p.at, turn: p.turn })), size = box.n, spot = k => ({ x: box.x + (.12 + k % 5 + .5) * c, y: box.y + (.12 + Math.floor(k / 5) + .5) * c }); s.hop(n, 'pulse'); s.play('market_pick');
      for (const p of this.heap.slice(size)) if (p.now) void s.fly(p.el, p.now, p.at, { ms: 300, arc: 40 }).then(() => this.alive && this.stand(p, p.at, p.turn)); // no room for these: they stay behind, in sight
      for (const [k, p] of this.heap.entries()) { if (!this.alive) return; if (k >= size) break; void s.fly(p.el, p.now || p.at, spot(k), { ms: 260, arc: 60 }).then(() => { if (!this.alive) return; this.stand(p, spot(k)); this.land(p); }); if (j.step < 2 || k === Math.min(size, j.want) - 1) await this.countBeat(k + 1); else await s.wait(150); }
      await s.wait(320); if (!this.alive) return; for (const p of this.heap) p.now = null; const r = this.check();
      if (r.ok) { n.classList.add('is-full'); this.heap.forEach((p, k) => setTimeout(() => this.alive && s.hop(p.el.firstChild, 'pulse'), k * 40)); s.steer('mkt_fits'); s.play('market_fix'); await s.wait(700); won = this.alive; }
      else {
      s.missed++; s.pose('puzzled'); s.shakeGuest(); s.play('market_mixup'); s.hop(n, 'shake');
      if (r.over) this.heap.slice(size).forEach(p => p.el.classList.add('is-odd')); else for (let k = j.want; k < size; k++) n.children[k]?.classList.add('is-gap');
      await s.wait(1700); if (!this.alive) return; this.clear(); s.pose('ask'); await Promise.all(this.heap.map((p, k) => s.fly(p.el, p.at, was[k], { ms: 300, arc: 40 }).then(() => this.alive && this.stand(p, was[k], was[k].turn)))); this.chosen = -1; this.fixing = r; }
    } finally { this.busy--; }
    if (won) void s.benchRight(s.missed > 0);
  }

  // ------------------------------------------------------------------ the bell
  /** Resolves true when it is right. False: something was shown and it is her turn again. */
  async ring() {
    for (let i = 0; this.landing && i < 40 && this.alive; i++) await this.shop.wait(60);
    if (this.busy || this.held || this.fixing && !this.check().ok) { if (this.fixing) this.show(this.check()); return false; }
    const r = this.check(), s = this.shop, j = this.job;
    if (!this.hers.length) { for (const n of this.trayEls) s.hop(n, 'nod'); return false; }
    if (r.empty) return null;
    if (r.ok && j.skill === 'price') s.sell(); // paid is paid, before the coins are even counted out
    this.busy++; try { await this.reckon(); if (j.skill === 'take') await this.lift(); } finally { this.busy--; } if (!this.alive) return false;
    if (r.ok && r.again && !this.askedWay) { this.askedWay = true; this.oldWay = r.split; s.say('mkt_old_way'); s.shakeGuest(); s.showWays?.(r.split); this.count(); return false; }
    if (r.ok) return true;
    s.missed++; this.line(r); this.fixing = r; this.show(r); this.count(); return false;
  }
  /** The tray counts itself out loud, quickly, so what she made is said before it is judged. */
  async reckon() {
    if (this.aloud || this.revealed) return; const items = this.hers[0].items; this.revealed = true; let n = 0;
    for (const p of items) { if (!this.alive) return; n += p.coin || 1; this.shop.hop(p.el.firstChild, 'pulse'); this.shop.play('tap'); const i = n > 10 && this.hers[0].trays.length > 1 ? 1 : 0, b = this.trayEls[this.hers[0].trays[i]].badge; b.textContent = String(n - i * 10); b.classList.add('is-on'); this.shop.showNumber?.(n); await this.shop.wait(Math.max(60, 130 - items.length * 4)); }
    await Promise.race([this.shop.number(n), this.shop.wait(900)]);
  }
  async lift() { if (this.lifted) return; const s = this.shop; this.lifted = true; s.say('mkt_lift'); s.play('unwrap'); this.cloths[0].classList.remove('is-down'); await s.wait(500); this.count(); await s.wait(350); }
  /** Everything into rows, one under another, so the longer one is plain to see. */
  line() { if ((this.job.skill === 'more' && this.job.loose || this.baskets) && !this.lined) { this.lined = true; if (this.covered) this.cover(false); this.place(true); this.shop.play('unwrap'); } }
  show(r) {
    const s = this.shop, j = this.job, mine = this.hers[0]?.items || []; this.clear(); s.pose('puzzled'); s.shakeGuest(); s.play('market_mixup');
    const odd = list => list.forEach(p => p.el.classList.add('is-odd')), gaps = (h, n) => { const H = this.hers[h]; for (let i = 0; i < n; i++) { const k = this.worth(H.items) + i, t = H.trays.length > 1 && k >= 10 ? 1 : 0; this.trayEls[H.trays[t]].wells.children[k - t * 10]?.classList.add('is-gap'); } };
    if (j.skill === 'share') {
      if (r.pile > j.left) { odd(this.pile); s.steer('mkt_job_share'); return; }
      if (r.uneven) { this.mood(r.least, 'puzzled'); s.hop(this.chipEls[r.least], 'shake'); odd(this.hers[r.most].items.slice(this.hers[r.least].items.length)); gaps(r.least, 1); s.steer('mkt_not_fair'); return; }
      odd(this.hers[r.most].items.slice(-1)); s.steer('mkt_too_many'); return;
    }
    if (j.skill === 'ways') { if (r.one) { const miss = mine.some(p => p.good === j.goods[0]) ? j.goods[1] : j.goods[0]; this.stockEls.find(n => n.good === miss)?.classList.add('is-odd'); s.steer('mkt_job_ways'); } else { gaps(0, r.under); s.steer(r.under === 1 ? 'mkt_one_more' : 'mkt_not_enough'); } return; }
    if (j.skill === 'more' || j.skill === 'take') this.tie(r);
    if (r.over) { const extra = this.lastWorth(mine, r.over); if (j.skill === 'price' || j.skill === 'count') void this.oneForOne(mine, extra); else odd(extra); s.steer(j.skill === 'price' ? 'mkt_too_much' : 'mkt_too_many', false, { extra: extra.length }); } else { gaps(0, r.under); s.steer(r.under === 1 ? 'mkt_one_more' : 'mkt_not_enough'); }
  }
  /** Only the marks, without a sound: too many step forward, empty places call. */
  mark(r) {
    if (this.job.plates || this.job.skill === 'ways' || !this.hers.length) return; const H = this.hers[0]; if (r.over) for (const p of this.lastWorth(H.items, r.over)) p.el.classList.add('is-odd');
    else for (let i = 0; i < (r.under || 0); i++) { const k = this.worth(H.items) + i, t = H.trays.length > 1 && k >= 10 ? 1 : 0; this.trayEls[H.trays[t]].wells.children[k - t * 10]?.classList.add('is-gap'); }
  }
  /** One of hers for each one on their card, a ring round both. What has no ring steps up out of
   * its place, the place it came from opens, and the hand carries it there once. */
  async oneForOne(mine, extra) {
    const s = this.shop, run = this.pairing, on = () => this.alive && run === this.pairing && !this.held, dots = [...(this.job.skill === 'price' ? s.receipt : s.slip).querySelectorAll('.wk-dot:not(.is-empty)')], met = mine.filter(p => !extra.includes(p)); let d = 0;
    // Her hand may end the showing early. What is wrong stays marked all the same.
    const mark = () => { if (this.alive && run === this.pairing) for (const p of extra) p.el.classList.add('is-odd', 'is-loose'); };
    for (const p of met) { await s.wait(Math.min(260, 1500 / met.length)); if (!on()) { mark(); return; } p.el.classList.add('is-met'); for (let k = 0; k < (p.coin || 1); k++) dots[d++]?.classList.add('is-met'); s.play('tap'); }
    await s.wait(260); mark(); if (!on()) return; s.play('ink_step');
    const path = this.helpPath(); if (!Array.isArray(path)) return; const p = extra.at(-1); if (p?.coin) this.stockEls.filter(n => n.hidden && n.stock.coin === p.coin).slice(0, 1).forEach(n => n.classList.add('is-home'));
    await s.wait(700); if (on()) s.showHand(...path);
  }
  /** What is too much, the last ones first. A five goes out where a five is over, so that what stays is right. */
  lastWorth(items, n) { return tooMany(items, n); }
  /** A little cord from each of theirs to each of hers. Whatever has no partner is the difference. */
  tie() {
    for (const c of this.cords) c.remove(); this.cords = []; const a = this.fixed.filter(p => !p.gone), b = this.hers[0]?.items || [];
    for (let k = 0; k < Math.min(a.length, b.length); k++) { const n = el('bn-cord'), p = a[k].at, q = b[k].at; Object.assign(n.style, { left: p.x + 'px', top: p.y + this.G.cell * .3 + 'px', height: Math.max(4, q.y - p.y - this.G.cell * .6) + 'px', transitionDelay: k * 40 + 'ms' }); this.layer.append(n); this.cords.push(n); }
  }
  clear() { this.pairing = (this.pairing || 0) + 1; for (const n of [...this.layer.querySelectorAll('.is-odd,.is-gap,.is-met,.is-home'), ...this.shop.slip.querySelectorAll('.is-met'), ...this.shop.receipt.querySelectorAll('.is-met')]) n.classList.remove('is-odd', 'is-gap', 'is-met', 'is-loose', 'is-home'); this.chipEls.forEach((n, i) => n && this.mood(i, 'look')); }
  afterFix() {
    const s = this.shop, r = this.check(); if (r.ok) { this.fixing = null; if (this.job.skill === 'price') s.sell(); this.clear(); if (this.cords.length) this.tie(); this.count(); s.play('market_fix'); s.pose('happy'); void s.wait(420).then(ok => ok && this.alive && s.benchRight(true)); return; }
    const was = this.fixing; this.fixing = r; if (this.cords.length) this.tie(); const off = x => (x.over || 0) + (x.under || 0) + Math.max(0, x.pile || 0); if (off(r) < off(was)) { s.pose('ask'); s.play('ink_step'); }
    // Still not right: what is wrong is marked again at once, and shown in full when her hand rests.
    this.clear(); this.mark(r); clearTimeout(this.again); const again = () => { if (!this.alive || this.fixing !== r) return; if (this.held || this.landing || this.busy) this.again = setTimeout(again, 300); else this.show(r); }; this.again = setTimeout(again, off(r) < off(was) ? 1500 : 700);
  }
  // ------------------------------------------------------------------ which one has the most
  async give(b) {
    const s = this.shop, j = this.job; if (this.busy) return; this.busy++; const off = () => this.carry(b, 0, 0);
    try {
      this.chosen = b; const t = this.G.trays[b], m = s.mouth(), dy = this.lined ? -this.G.cell * .3 : Math.max(-t.h, m.y + 90 - t.y); if (this.covered) { this.cover(false); await s.wait(260); }
      this.layer.classList.add('is-gliding'); this.carry(b, 0, dy * .5); s.play('market_bag'); await s.wait(560); if (!this.alive) return; const r = this.check();
      if (r.ok) { this.lined = this.lined || false; s.pose('happy'); if (!this.lined) { off(); await s.wait(260); this.lined = true; this.place(true); await s.wait(620); } this.count(); this.trayEls[b].classList.add('is-full'); this.baskets[b].forEach((p, i) => setTimeout(() => this.alive && s.hop(p.el.firstChild, 'pulse'), i * 50)); void s.number(j.want); await s.wait(700); if (this.alive) void s.benchRight(s.missed > 0); return; }
      off(); s.missed++; this.fixing = r; s.pose('puzzled'); s.shakeGuest(); s.play('market_mixup'); this.line(); await s.wait(620); if (!this.alive) return; this.count();
      const best = j.piles.indexOf(j.want), short = Math.min(j.piles[b], j.want); this.clear(); for (const p of this.baskets[j.fewest ? b : best].slice(short)) p.el.classList.add('is-odd'); s.steer(j.fewest ? 'mkt_job_fewest' : 'mkt_job_most'); this.chosen = -1;
    } finally { this.busy--; this.layer.classList.remove('is-gliding'); }
  }
  /** While she rings, a black paw comes over the counter. The tray is one short and she saw it go. */
  async snatch() {
    const H = this.hers[0], p = H?.items.at(-1), s = this.shop; if (!p || p.locked || p.coin || p.group) return false; this.busy++;
    try { const paw = pic(GUESTS.chellar.art('ordering'), 'bn-paw'), t = this.G.trays[H.trays[0]], x = p.at.x, edge = s.L.counter; Object.assign(paw.style, { left: x + 'px', top: edge + 'px', height: this.G.cell * 1.9 + 'px' }); this.layer.append(paw); s.play('meow'); await s.wait(420); if (!this.alive) return false; H.items.pop(); s.play('market_pick'); void s.fly(p.el, p.at, { x, y: edge - 30 }, { ms: 260, arc: 20 }).then(() => p.el.remove()); await s.wait(320); paw.classList.add('is-off'); s.say('mkt_chellar_took'); this.revealed = true; void t; await s.wait(500); paw.remove(); } finally { this.busy--; }
    if (this.alive) { this.fixing = this.check(); this.show(this.fixing); this.count(); this.onChange(this.state()); } return true;
  }
  // ------------------------------------------------------------------ when she stops
  /** What the helping hand should do next: a path of points, or null. */
  helpPath() {
    const j = this.job, r = this.check(), tray = i => mid(this.G.trays[i]);
    if (this.busy || this.landing) return null;
    if (j.skill === 'join') { if (this.baskets) return [tray(0), { ...tray(1), x: tray(1).x - this.G.cell * 1.5 }]; const n = this.stockEls[j.boxes.indexOf(j.want)]; return this.fixing || j.step === 0 ? [mid(n.stock), mid(n.stock)] : [tray(0), tray(0)]; }
    if (this.baskets) { const b = j.piles.indexOf(j.want), t = tray(b), m = this.shop.mouth(); return this.fixing || j.step === 0 ? [t, { x: t.x, y: Math.max(m.y + 60, this.shop.L.counter - 30) }] : [t, t]; }
    if (r.ok) return 'bell';
    if (j.plates) { if (this.pile.length > j.left) { const least = this.totals().indexOf(Math.min(...this.totals())); return [this.pile.at(-1).at, tray(least)]; } if (r.uneven) return [this.hers[r.most].items.at(-1).at, tray(r.least)]; return [this.hers[0].items.at(-1).at, mid(this.G.stock[0])]; }
    if (j.skill === 'ways' && r.one) { const p = this.hers[0].items.at(-1); return [p.at, mid(this.stockEls.find(n => n.good === p.good).stock)]; }
    if (r.over) { const p = this.lastWorth(this.hers[0].items, r.over)[0]; return [p.at, mid((this.stockEls.find(n => p.coin && n.hidden && n.stock.coin === p.coin) || this.stockEls[0]).stock)]; }
    const need = r.under || 1, open = this.stockEls.filter(n => !n.hidden && Number(n.dataset.n) <= need), src = j.skill === 'ways' && this.hers[0].items.some(p => p.good === j.goods[0]) ? this.stockEls.find(n => n.good === j.goods[1]) : open.sort((a, b) => b.dataset.n - a.dataset.n)[0] || this.stockEls[0];
    const H = this.hers[0], k = H.items.length; return src ? [mid(src.stock), j.skill === 'price' ? tray(0) : this.spot(0, Math.min(k, H.cells - 1))] : null;
  }
  /** Everything she counted out, for the bag. */
  harvest() { const all = this.heap ? this.heap : this.baskets ? this.baskets[Math.max(0, this.job.piles.indexOf(this.job.want))] : this.hers.flatMap(H => H.items); return all.filter(p => !p.coin); }
  destroy() { this.alive = false; clearTimeout(this.again); if (this.held?.raf) cancelAnimationFrame(this.held.raf); this.layer.remove(); }
}
