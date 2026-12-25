import { laughFor } from '../../audio/room-sounds.js';
// After the aarti, prasad for everybody. The plate has one ladoo for each of them and one
// for her. They come in one at a time with their hands out and she gives. Some days Daddy
// comes back for another with a hat and a big moustache. If she lets him have it there is none left
// for her, so he breaks his in half. If she touches him instead, he is caught.
import sfx from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import { pictureOf } from '../entry.js';
import { prefersReducedMotion } from '../../world/scene.js';
import { Patience } from '../patience.js';

const ART = 'assets/art/final/', HERE = ART + 'next/rangoli/', COMERS = Object.freeze(['mama', 'veer', 'daddy', 'hiralba', 'ishan']);
/** Who comes today, Daddy always among them, and whether he tries it on. Pure. */
export function whoComes(turn, guest = null) {
  const others = COMERS.filter(w => w !== 'daddy' && w !== guest), a = others[turn % others.length], b = others[(turn + 1 + turn % 2) % others.length];
  const come = [...(guest ? [guest] : []), a, ...(b !== a ? [b] : []), ...(guest === 'daddy' ? [] : ['daddy'])].slice(0, 4);
  return { eat: ['dada', 'ba', ...come], trick: turn % 2 === 0 };
}

export function sharePrasad(room, turn, done) {
  const guest = room.state.guest?.who || null, { eat, trick } = whoComes(turn, guest), root = room.root, el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
  let now = null, at = -1, busy = true, over = false, held = null, tricked = false; const calm = prefersReducedMotion();
  room.offering = true; room.rug.classList.add('is-put-away'); if (guest) room.people.get(guest).b.style.visibility = 'hidden';
  const plate = el('nb-plate'), dish = pictureOf(HERE + 'plate.webp', 'nb-plate-dish'); plate.append(dish); root.append(plate); const sweets = Array.from({ length: eat.length + 1 }, (_, i) => { const b = el('nb-ladoo', 'button'); b.type = 'button'; b.setAttribute('aria-label', 'A ladoo'); b.append(pictureOf(HERE + 'ladoo.webp')); lay(b, i, eat.length + 1); plate.append(b); carry(b); return b; });
  if (!calm) plate.animate?.([{ translate: '0 -140px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 520, easing: 'ease-out' }); void room.say('share');

  /** Two short rows on the plate, the front one lower. */
  function lay(b, i, n) { const back = Math.floor(n / 2), row = i < back ? 0 : 1, many = row ? n - back : back, k = row ? i - back : i; b.style.left = 50 - 9.5 + (k - (many - 1) / 2) * 18.4 + '%'; b.style.top = n === 1 ? '24%' : row ? '37%' : '7%'; }
  async function next() {
    if (over || !room.alive) return; at++; busy = true; if (at >= eat.length) return hers(); now = eat[at];
    if (!room.people.has(now)) { room.addPerson(now, { here: false }); sfx.play('patter'); await room.wait(700); } else if (now === guest) { const p = room.people.get(now); p.b.style.visibility = ''; }
    if (!room.alive) return; ask(now); busy = false;
  }
  function ask(who) { const p = room.people.get(who); if (!p) return; room.show(p, ART + 'people/' + who + '/ordering.webp', p.small); p.b.classList.add('is-asking', 'is-wanting'); room.thinks(who, HERE + 'ladoo.webp'); room.hop(who); sfx.play(sfx.familyCue(who)); }
  async function give(sweet, to) {
    if (busy || over || !now) return; if (to && to !== now) { room.hop(to); sfx.play(laughFor(to)); room.hop(now); return; }
    busy = true; const who = now, p = room.people.get(who); p.b.classList.remove('is-asking', 'is-wanting'); room.thinks(null); fly(sweet, p.b); await room.wait(calm ? 80 : 330); if (!room.alive) return; sweet.remove(); sfx.play('munch');
    if (tricked) return shareHalf(p);
    room.show(p, who === 'daddy' ? HERE + 'daddy-full.webp' : ART + 'people/' + who + '/tasting.webp', p.small); room.hop(who, .7); await room.wait(500); sfx.play('munch'); await room.wait(800); if (!room.alive) return;
    if (who === 'daddy' && trick) return comeBack(p); if (who !== 'dada' && who !== 'ba') await goHome(who); else room.settle(who); void next();
  }
  async function goHome(who) { const p = room.people.get(who); if (!p) return; room.hop(who); if (who === guest) { room.settle(who); p.b.style.visibility = 'hidden'; return; } const gone = room.move(p.b, [{ translate: '0 0' }, { translate: '65vw 0' }], { duration: 520, easing: 'ease-in' }); sfx.play('patter'); await room.wait(gone ? 480 : 60); p.b.remove(); clearTimeout(p.back); room.people.delete(who); }
  /** Out he goes. In he comes. Nobody would ever know. */
  async function comeBack(p) {
    await goHome('daddy'); await room.wait(500); if (!room.alive) return; if (guest === 'daddy') p.b.style.visibility = ''; else { room.addPerson('daddy', { here: false }); sfx.play('patter'); } const again = room.people.get('daddy'); room.show(again, HERE + 'daddy-disguise.webp', again.small * 1.1); await room.wait(800); if (!room.alive) return;
    for (const h of ['ba', 'dada']) room.pose(h, h === 'ba' ? 'huh' : 'squint', 2400); tricked = true; now = 'daddy'; room.thinks('daddy', HERE + 'ladoo.webp'); again.b.classList.add('is-asking'); again.b.addEventListener('click', caught, { once: true, capture: true }); busy = false;
  }
  async function caught(e) { e.stopPropagation(); if (busy || !tricked) return; busy = true; const p = room.people.get('daddy'); room.thinks(null); p.b.classList.remove('is-asking'); sfx.play('boing'); room.show(p, ART + 'people/daddy/duck.webp', p.small); room.hop('daddy', 1.6); await room.wait(650); sfx.play('giggle'); for (const h of ['ba', 'dada']) { room.pose(h, 'cheer', 1300); room.hop(h); } await room.wait(700); tricked = false; await goHome('daddy'); void next(); }
  /** He took hers. He looks at it, and breaks it. */
  async function shareHalf(p) { p.b.removeEventListener('click', caught, { capture: true }); room.show(p, ART + 'people/daddy/looking.webp', p.small); await room.wait(900); if (!room.alive) return; sfx.play('crunch'); room.show(p, HERE + 'daddy-half.webp', p.small); const half = el('nb-ladoo is-half', 'button'); half.type = 'button'; half.setAttribute('aria-label', 'Half a ladoo for me'); half.append(pictureOf(HERE + 'ladoo-half.webp')); lay(half, 0, 1); plate.append(half); carry(half); if (!calm) half.animate?.([{ translate: '0 -160px' }, { translate: '0 0' }], { duration: 420, easing: 'ease-in' }); tricked = false; await room.wait(500); at++; hers(); }
  /** The last one is hers. */
  function hers() { now = 'rayna'; busy = false; plate.classList.add('is-hers'); sfx.play('sparkle'); }
  async function eatMine(b) { if (over) return; over = true; sfx.play('munch'); const hearts = Array.from({ length: 5 }, (_, i) => { const n = pictureOf(ART + 'ui/heart.webp', 'nb-prasad-heart'); n.style.left = 42 + i * 4 + '%'; root.append(n); if (!calm) n.animate?.([{ transform: 'translateY(0) scale(.4)', opacity: 1 }, { transform: `translateY(${-120 - i % 3 * 40}px) scale(1.1)`, opacity: 0 }], { duration: 1100, delay: i * 90, fill: 'both' }); return n; }); room.move(b, [{ scale: '1' }, { scale: '1.4' }, { scale: '0' }], { duration: 420, fill: 'forwards' }); await room.wait(420); if (!room.alive) return; sfx.play('munch'); for (const h of ['ba', 'dada']) { room.pose(h, 'cheer', 1500); room.hop(h); } await room.wait(1000); hearts.forEach(n => n.remove()); finish(); }
  function finish() { over = true; room.thinks(null); plate.remove(); for (const who of [...room.people.keys()]) if (!['ba', 'dada', guest].includes(who)) { room.people.get(who).b.remove(); room.people.delete(who); } if (guest && room.people.has(guest)) { const p = room.people.get(guest); p.b.style.visibility = ''; room.settle(guest); } room.rug.classList.remove('is-put-away'); room.offering = false; done?.(); }
  function fly(b, to) { if (calm) return; const a = room.box(b), c = room.box(to); b.style.zIndex = 40; b.animate?.([{ translate: b.style.translate || '0 0' }, { translate: `${c.x + c.w / 2 - a.x - a.w / 2 + (parseFloat(b.style.translate) || 0)}px ${c.y + c.h * .45 - a.y - a.h / 2 + (parseFloat((b.style.translate || '').split(' ')[1]) || 0)}px`, scale: '.7' }], { duration: 330, easing: 'ease-in', fill: 'forwards' }); }
  function carry(b) {
    b.addEventListener('pointerdown', e => { patience.touch(); if (held || e.button > 0) return; e.preventDefault(); held = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; b.classList.add('is-held'); sfx.play('tap'); try { b.setPointerCapture(e.pointerId); } catch { /* gone */ } });
    b.addEventListener('pointermove', e => { if (e.pointerId !== held?.id) return; const dx = e.clientX - held.x, dy = e.clientY - held.y; if (Math.hypot(dx, dy) > 12) held.far = true; b.style.translate = dx + 'px ' + dy + 'px'; });
    const end = (e, cancelled) => { if (e.pointerId !== held?.id) return; const far = held.far; held = null; b.dataset.at = performance.now(); b.classList.remove('is-held'); const to = far && !cancelled ? room.under(e.clientX, e.clientY, { kind: 'word' })?.who : null; if (now === 'rayna' && !cancelled) { void eatMine(b); return; } if (!cancelled && !busy && (!far || to)) { const ok = !to || to === now; void give(b, to); if (ok) return; } const from = b.style.translate; b.style.translate = ''; if (from) room.move(b, [{ translate: from }, { translate: '0 0' }], { duration: 220 }); };
    b.addEventListener('pointerup', e => end(e, false)); b.addEventListener('pointercancel', e => end(e, true)); b.addEventListener('lostpointercapture', e => end(e, true));
    b.addEventListener('click', e => { if (e.detail === 0 && performance.now() - (b.dataset.at || -999) > 500) { if (now === 'rayna') void eatMine(b); else void give(b, null); } });
  }
  // Nobody touching: whoever is waiting bounces. If she is still stuck the hand gives them one, and that comes back now and then.
  const patience = new Patience(5000, 7000), nudge = () => { if (over || !room.alive) return; if (patience.tick(500, at + ':' + now + tricked, busy || !!held || !now || document.hidden)) { const sweet = plate.querySelector('.nb-ladoo'), to = room.people.get(now)?.b; if (patience.shown > 1 && sweet) room.point(sweet, now === 'rayna' ? sweet : to || sweet); if (now === 'rayna') room.move(plate.querySelector('.nb-ladoo'), [{ scale: '1' }, { scale: '1.2' }, { scale: '1' }], { duration: 500 }); else if (now) room.hop(now); } room.later(nudge, 500); }; room.later(nudge, 1500);
  room.later(() => void next(), 700);
  return { stop: finish, get now() { return now; } };
}
