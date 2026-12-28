// A kitten who nibbles her claws. Up close: a warm soak, a gentle file, then paint, in
// any order and as much of it as she likes. The claws are hers to paint: real strokes in
// any colour, kept with the kitten. Nobody is told off; sore paws just feel better.
import sfx from '../../audio/sfx.js';
import { prefersReducedMotion } from '../../world/scene.js';
import { pictureOf } from '../entry.js';
import { carry } from '../carry.js';
import { onPress } from '../shop/press.js';
import { Paper, printMarks } from '../shop/paper.js';

const ART = 'assets/art/final/', PAW = ART + 'next/clinic/kitten-paw.webp';
export const POLISH = Object.freeze(['#e0457b', '#7a4fd0', '#2f9ed8', '#f4a62a', '#38a86b']);
/** The four blank claws in the painting (1000 wide, 901 high): middle x, middle y, half width, half height. */
export const CLAWS = Object.freeze([[144.5, 234, 98, 104], [370, 122, 100, 108], [622, 124, 99, 107], [846, 239, 100, 105]].map(Object.freeze));
const HIGH = 901, INK = '#4b2c1a', TABLE = '#d5f2e9';
/** How far the file travels over one claw to leave it round: about one pass across it. */
export const FILE_PASS = 190;
export const clawAt = (x, y, reach = 1.15) => CLAWS.findIndex(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < reach ** 2);
const svg = (inside, more = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${HIGH}" ${more}>${inside}</svg>`;
const MASK = `url("data:image/svg+xml,${encodeURIComponent(svg(CLAWS.map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx + 2}" ry="${ry + 2}"/>`).join(''), 'preserveAspectRatio="none"'))}")`;
/** Sore pink skin round the bottom of each claw, until she has soaked it. */
const soreSVG = () => svg(CLAWS.map(([x, y, rx, ry]) => [[34, .28], [18, .42]].map(([w, o]) => `<path d="M${x - rx - 14} ${y + 18}A${rx + 14} ${ry + 14} 0 0 0 ${x + rx + 14} ${y + 18}" fill="none" stroke="#f0466a" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round"/>`).join('')).join(''), 'class="kc-sore" aria-hidden="true"');
/** The nibbled tips: little bites that a few strokes of the file take away. */
const biteSVG = () => svg(CLAWS.map(([x, y, rx, ry], i) => { const e = y - ry * .42, at = [[-1, 4], [-.72, 26], [-.46, -10], [-.18, 30], [.1, -6], [.36, 28], [.66, -8], [1, 6]].map(([u, v]) => [Math.round(x + u * rx * .95), Math.round(e + v)]); return `<clipPath id="kc-claw-${i}"><ellipse cx="${x}" cy="${y}" rx="${rx + 19}" ry="${ry + 26}"/></clipPath><g clip-path="url(#kc-claw-${i})"><g class="kc-bite" data-i="${i}"><path d="M${x - rx - 22} ${y - ry - 28}H${x + rx + 22}V${at.at(-1)[1]}L${[...at].reverse().map(q => q.join(' ')).join('L')}L${x - rx - 22} ${at[0][1]}Z" fill="${TABLE}"/><path d="M${at.map(q => q.join(' ')).join('L')}" fill="none" stroke="${INK}" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/></g></g>`; }).join(''), 'aria-hidden="true"');
const BOWL = '<svg viewBox="0 0 200 160" aria-hidden="true"><path d="M14 62h172q-6 86-86 90Q20 148 14 62Z" fill="#7cc7de" stroke="#3b3a55" stroke-width="7" stroke-linejoin="round"/><ellipse cx="100" cy="62" rx="86" ry="24" fill="#c9f1f7" stroke="#3b3a55" stroke-width="7"/><g fill="#fff" stroke="#6fb3c8" stroke-width="4"><circle cx="66" cy="50" r="17"/><circle cx="98" cy="40" r="22"/><circle cx="132" cy="50" r="16"/></g></svg>';
const FILE = '<svg viewBox="0 0 240 90" aria-hidden="true"><rect x="8" y="12" width="224" height="66" rx="33" fill="#f6a5bd" stroke="#4a2f3a" stroke-width="7"/><path d="M62 26v38M86 26v38M110 26v38M134 26v38M158 26v38M182 26v38" stroke="#4a2f3a" stroke-opacity=".3" stroke-width="5"/></svg>';
const bottle = c => `<svg viewBox="0 0 80 120" aria-hidden="true"><rect x="27" y="6" width="26" height="48" rx="8" fill="#4a3a55" stroke="#3a2a35" stroke-width="5"/><path d="M14 64q0-12 12-12h28q12 0 12 12v38q0 12-12 12H26q-12 0-12-12Z" fill="${c}" stroke="#3a2a35" stroke-width="6"/><path d="M26 66v30" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".6"/></svg>`;
const make = (tag, cls, html = '') => { const el = document.createElement(tag); el.className = cls; if (html) el.innerHTML = html; return el; };
const press = (cls, label, html) => { const b = make('button', cls, html); b.type = 'button'; b.setAttribute('aria-label', label); return b; };

const BUBBLES = [[10, 30], [27, 12], [44, 34], [61, 10], [76, 32], [20, 60], [38, 66], [57, 58], [73, 64]];

/** Her painted claws, small, for the paw the kitten holds up afterwards. */
export function paintedPaw(marks) { const el = make('span', 'kc-mini'); el.append(pictureOf(PAW)); const c = make('canvas', 'kc-paint'); c.style.webkitMaskImage = c.style.maskImage = MASK; el.append(c); printMarks(c, marks, { width: 260, height: 234 }); return el; }

export function openClaws(root, { marks = [], onDone, onChange = () => {} }) {
  const view = make('div', 'kc-view'), table = make('div', 'kc-table'), paw = make('div', 'kc-paw', soreSVG()), ink = make('canvas', 'kc-paint'), bites = make('div', 'kc-bites', biteSVG()), water = make('div', 'kc-water');
  ink.style.webkitMaskImage = ink.style.maskImage = MASK;
  paw.prepend(pictureOf(PAW, 'kc-painted')); paw.append(ink, bites, water); table.append(paw, make('div', 'kc-towel'));
  let paper = null, filed = CLAWS.map(() => 0), soaked = false, timers = new Set(), alive = true;
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (alive) fn(); }, ms); timers.add(id); };
  const move = (el, f, o) => prefersReducedMotion() ? null : el?.animate?.(f, o);
  const at = (x, y) => { const r = paw.getBoundingClientRect(); return [(x - r.left) / r.width * 1000, (y - r.top) / r.height * HIGH]; };
  const over = (x, y) => { const r = paw.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom ? { el: paw } : null; };

  // ---- the soak: a warm bowl, bubbles to pop, and the sore pink goes away
  function soak() {
    if (view.classList.contains('is-wet')) return; view.classList.add('is-wet'); sfx.play('pond_swim'); let left = BUBBLES.length; water.replaceChildren();
    for (let i = 0; i < left; i++) { const b = press('kc-bubble', 'Pop a bubble'); Object.assign(b.style, { left: BUBBLES[i][0] + '%', top: BUBBLES[i][1] + '%', width: 13 + i % 3 * 3 + '%', animationDelay: -i * .4 + 's' }); b.addEventListener('pointerdown', e => { e.preventDefault(); popped(b); }); b.addEventListener('pointerenter', e => { if (e.buttons) popped(b); }); b.addEventListener('click', e => { if (e.detail === 0) popped(b); }); water.append(b); }
    function popped(b) { if (!b.isConnected || b.disabled) return; b.disabled = true; sfx.play(left % 2 ? 'pond_lip' : 'pond_drop'); const m = move(b, [{ scale: '1' }, { scale: '1.4', opacity: 0 }], { duration: 160 }); if (m) m.finished.finally(() => b.remove()); else b.remove(); if (--left <= 3) dry(); }
    later(dry, 9000);
  }
  function dry() { if (!view.classList.contains('is-wet')) return; view.classList.remove('is-wet'); view.classList.add('is-soothed'); soaked = true; later(() => water.replaceChildren(), 500); move(paw, [{ transform: 'none' }, { transform: 'rotate(-2deg) scale(1.02)' }, { transform: 'rotate(2deg)' }, { transform: 'none' }], { duration: 480 }); }

  // ---- the file: a few strokes over a claw and it is round again
  function rub(i, amount) { if (i < 0 || filed[i] >= 1) return; const before = filed[i]; filed[i] = Math.min(1, filed[i] + amount); if (filed[i] > .8) filed[i] = 1; const bite = bites.querySelectorAll('.kc-bite')[i]; /* crisp while she files, then gone: a half-faded tip reads as a smudge */ bite.style.opacity = filed[i] >= 1 ? '0' : '1'; bite.style.translate = `0 ${-filed[i] * 34}px`; if (filed[i] < 1 && Math.floor(before * 5) !== Math.floor(filed[i] * 5)) sfx.play('claw_file'); if (filed[i] >= 1) { sfx.play('claw_smooth'); move(paw, [{ transform: 'none' }, { transform: `rotate(${i < 2 ? -1.5 : 1.5}deg) scale(1.015)` }, { transform: 'none' }], { duration: 260 }); } }
  const bowl = press('kc-tool kc-bowl', 'A warm bowl for her paw', BOWL), file = press('kc-tool kc-file', 'A soft file', FILE);
  carry(bowl, { over, start: () => sfx.play('tap'), drop: hit => { if (hit) soak(); }, tap: soak });
  let last = null; carry(file, { over, start: () => { sfx.play('tap'); last = null; }, move: (x, y) => { const p = at(x, y); if (last) rub(clawAt(...p, 1.4), Math.min(90, Math.hypot(p[0] - last[0], p[1] - last[1])) / FILE_PASS); last = p; }, tap: () => { const i = filed.findIndex(f => f < 1); if (i < 0) return; for (let k = 0; k < 6; k++) later(() => rub(i, .18), k * 90); } });

  // ---- the paint
  const pots = POLISH.map((c, i) => { const b = press('kc-pot' + (i ? '' : ' is-on'), 'Colour ' + (i + 1), bottle(c)); onPress(b, () => { paper.color = c; pots.forEach(p => p.classList.toggle('is-on', p === b)); sfx.play('brush_load'); }); return b; });
  const done = press('kc-done', 'All done, show her'); done.append(pictureOf(ART + 'next/clinic/kitten-nibble.webp'));
  onPress(done, () => { if (!alive) return; const painted = paper.marks.map(m => ({ ...m, p: m.p.map(q => [...q]) })); close(); onDone({ marks: painted, soaked, filed: filed.filter(f => f >= 1).length }); });
  const left = make('div', 'kc-side is-left'), right = make('div', 'kc-side is-right'); left.append(bowl, file); right.append(...pots);
  view.append(table, left, right, done); root.append(view);
  paper = new Paper(ink, { marks, color: POLISH[0], width: 34, brush: true, onChange: now => { done.classList.toggle('is-ready', now.length > 0); onChange(now); } }); done.classList.toggle('is-ready', marks.length > 0);
  move(view, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
  function close() { alive = false; for (const id of timers) clearTimeout(id); paper.destroy(); view.remove(); }
  /** Where she has got to, and what to do from here: the warm bowl, the file, a claw to paint, then show her. */
  const key = () => [view.classList.contains('is-wet'), soaked, filed.filter(f => f >= 1).length, paper.marks.length].join(',');
  const acrossClaw = i => { const [x, y, rx] = CLAWS[i]; return Array.from({ length: 21 }, (_, k) => [(x + Math.sin(k / 20 * Math.PI * 4) * rx * .7) / 1000, (y + (k / 20 - .5) * 60) / HIGH]); };
  function next() {
    if (view.classList.contains('is-wet')) return { from: water.querySelector('.kc-bubble') };
    if (paper.marks.length > marks.length) return { from: done };
    if (!soaked) return { from: bowl, to: paw };
    const i = filed.findIndex(f => f < 1); return i >= 0 ? { from: file, to: paw } : paper.marks.length ? { from: done } : { from: paw, along: acrossClaw(0) };
  }
  return { close, rub, soak, dry, move: next, get key() { return key(); }, get filed() { return filed; } };
}
