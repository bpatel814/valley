import { laughFor } from '../../audio/room-sounds.js';
// After the aarti, prasad for everybody. The plate has one ladoo for each of them and one
// for her. They come in one at a time with their hands out and she gives. Some days Daddy
// comes back for another with a hat and a big moustache. If she lets him have it there is none left
// for her, so he breaks his in half. If she touches him instead, he is caught.
import sfx from '../../audio/sfx.js';
import { count } from '../voice.js';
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
  const guest = room.state.guest?.who || null, saved = room.state.prasad;
  const { eat, trick } = whoComes(turn, saved ? saved.guest : guest);
  const root = room.root, calm = prefersReducedMotion();
  const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
  let now = null, at = Math.min(eat.length, saved?.at || 0) - 1;
  let busy = true, over = false, held = null, tricked = false, last = saved?.last || '';
  room.offering = true; room.rug.classList.add('is-put-away');
  if (guest) room.people.get(guest).b.style.visibility = 'hidden';
  const plate = el('nb-plate');
  plate.append(pictureOf(HERE + 'plate.webp', 'nb-plate-dish')); root.append(plate);
  const blessing = el('nb-prasad-saying', 'span');
  blessing.lang = 'gu'; blessing.textContent = 'સૌને એક એક લાડુ.';
  plate.append(blessing);
  const remaining = eat.length - at;
  for (let i = 0; i < remaining; i++) addSweet(i, remaining, last === 'half');
  if (!calm) plate.animate?.([{ translate: '0 -64px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 370, easing: 'ease-out' });
  if (remaining > 1) void room.say('share');

  function addSweet(i, total, half = false) {
    const b = el('nb-ladoo' + (half ? ' is-half' : ''), 'button');
    b.type = 'button'; b.setAttribute('aria-label', half ? 'Half a ladoo for me' : 'A ladoo');
    b.append(pictureOf(HERE + (half ? 'ladoo-half' : 'ladoo') + '.webp'));
    lay(b, i, total); plate.append(b); carry(b); return b;
  }

  /** Two short rows on the plate, the front one lower. */
  function lay(b, i, n) { const back = Math.floor(n / 2), row = i < back ? 0 : 1, many = row ? n - back : back, k = row ? i - back : i; b.style.left = 50 - 9.5 + (k - (many - 1) / 2) * 18.4 + '%'; b.style.top = n === 1 ? '24%' : row ? '37%' : '7%'; }
  async function next() {
    if (over || !room.alive) return;
    at++; busy = true;
    if (at >= eat.length) return last === 'mask' ? comeBack() : hers();
    now = eat[at];
    const arriving = !room.people.has(now);
    if (arriving) {
      room.addPerson(now, { here: false }); sfx.play('patter');
    } else if (now === guest) room.people.get(now).b.style.visibility = '';
    if (!room.alive) return;
    ask(now); busy = false;
  }
  function ask(who) { const p = room.people.get(who); if (!p) return; room.show(p, ART + 'people/' + who + '/ordering.webp', p.small); p.b.classList.add('is-asking', 'is-wanting'); room.thinks(who, HERE + 'ladoo.webp'); room.hop(who); sfx.play(sfx.familyCue(who)); }
  async function give(sweet, to) {
    if (busy || over || !now) return; if (to && to !== now) { room.hop(to); sfx.play(laughFor(to)); room.hop(now); return; }
    busy = true;
    const who = now, p = room.people.get(who);
    p.b.classList.remove('is-asking', 'is-wanting'); room.thinks(null);
    sweet.classList.add('nb-serving');
    last = tricked ? 'half' : at === eat.length - 1 ? (trick ? 'mask' : 'mine') : '';
    // Save at release. Even during the little flight the gift is already theirs.
    room.keepPlate(Math.min(at + 1, eat.length), last);
    fly(sweet, p.b);
    await room.wait(calm ? 70 : 315);
    if (!room.alive) return;
    sweet.remove();
    if (tricked) return shareHalf(p);
    sfx.play('munch');
    // Count the gifts she actually delivered. Leave the first invitation
    // and the little disguise scene their own space.
    if (at < eat.length && !speech.isSpeaking() && !document.hidden) {
      void count(at + 1, { counter: turn % 2 ? 'ba' : 'dada' });
    }
    room.show(p, who === 'daddy' ? HERE + 'daddy-full.webp' : ART + 'people/' + who + '/tasting.webp', p.small);
    room.hop(who, .7); await room.wait(calm ? 150 : 430);
    if (!room.alive) return;
    if (who !== 'dada' && who !== 'ba') await goHome(who);
    else room.settle(who);
    if (room.alive) void next();
  }
  async function goHome(who) {
    const p = room.people.get(who); if (!p) return;
    if (who === guest) { room.settle(who); p.b.style.visibility = 'hidden'; return; }
    const gone = room.move(p.b, [{ translate: '0 0' }, { translate: '65vw 0' }], { duration: 300, easing: 'ease-in' });
    await room.wait(gone ? 285 : 45); p.b.remove(); clearTimeout(p.back); room.people.delete(who);
  }
  /** Out he goes. In he comes. Nobody would ever know. */
  async function comeBack() {
    if (!room.alive) return;
    if (guest === 'daddy') room.people.get('daddy').b.style.visibility = '';
    else { room.addPerson('daddy', { here: false }); sfx.play('patter'); }
    const again = room.people.get('daddy');
    room.show(again, HERE + 'daddy-disguise.webp', again.small * 1.1);
    for (const h of ['ba', 'dada']) room.pose(h, h === 'ba' ? 'huh' : 'squint', 2400);
    blessing.textContent = 'અરે, આ કોણ આવ્યું?';
    tricked = true; now = 'daddy'; room.thinks('daddy', HERE + 'ladoo.webp');
    again.b.classList.add('is-asking'); busy = false;
  }
  async function caught() {
    if (busy || !tricked) return;
    busy = true; last = 'mine'; room.keepPlate(eat.length, last);
    const p = room.people.get('daddy'); room.thinks(null); p.b.classList.remove('is-asking');
    room.show(p, ART + 'people/daddy/duck.webp', p.small); room.hop('daddy', 1.25);
    await room.wait(520); sfx.play('giggle');
    for (const h of ['ba', 'dada']) room.pose(h, 'cheer', 1300);
    await room.wait(630); tricked = false;
    await goHome('daddy'); hers();
  }
  /** The last sweet breaks in two and one half comes right back. */
  async function shareHalf(p) {
    room.show(p, ART + 'people/daddy/looking.webp', p.small);
    await room.wait(620); if (!room.alive) return;
    sfx.play('crunch'); room.show(p, HERE + 'daddy-half.webp', p.small);
    const half = addSweet(0, 1, true);
    if (!calm) half.animate?.([{ translate: '0 -110px' }, { translate: '0 0' }], { duration: 420, easing: 'ease-in' });
    tricked = false; hers();
  }
  function receive(who) {
    if (busy || held || over) return;
    patience.touch();
    if (who !== now) { if (now === 'rayna') room.move(plate, [{ scale: '1' }, { scale: '1.1' }, { scale: '1' }], { duration: 380 }); else room.hop(now); return; }
    if (tricked) return void caught();
    const b = plate.querySelector('.nb-ladoo');
    if (b) void give(b, who);
  }
  /** The last one is hers. */
  function hers() {
    now = 'rayna'; busy = false; plate.classList.add('is-hers');
    blessing.textContent = last === 'half' ? 'અડધો તારો, અડધો મારો!' : 'હવે તારો વારો!';
    sfx.play('sparkle');
  }
  async function eatMine(b) { if (over || busy) return; over = true;
    blessing.textContent = turn % 2 ? 'વહેંચીએ તો મજા વધે!' : 'સૌ સાથે, સૌ ખુશ!';
    room.keepPlate(null); sfx.play('munch'); const hearts = Array.from({ length: 5 }, (_, i) => { const n = pictureOf(ART + 'ui/heart.webp', 'nb-prasad-heart'); n.style.left = 42 + i * 4 + '%'; root.append(n); if (!calm) n.animate?.([{ transform: 'translateY(0) scale(.4)', opacity: 1 }, { transform: `translateY(${-120 - i % 3 * 40}px) scale(1.1)`, opacity: 0 }], { duration: 1100, delay: i * 90, fill: 'both' }); return n; }); room.move(b, [{ scale: '1' }, { scale: '1.4' }, { scale: '0' }], { duration: 420, fill: 'forwards' }); await room.wait(420); if (!room.alive) return; sfx.play('munch'); for (const h of ['ba', 'dada']) { room.pose(h, 'cheer', 1500); room.hop(h); } await room.wait(1000); hearts.forEach(n => n.remove()); finish(); }
  function finish() { over = true; room.thinks(null); plate.remove(); for (const who of [...room.people.keys()]) if (!['ba', 'dada', guest].includes(who)) { room.people.get(who).b.remove(); room.people.delete(who); } if (guest && room.people.has(guest)) { const p = room.people.get(guest); p.b.style.visibility = ''; room.settle(guest); } room.rug.classList.remove('is-put-away'); room.offering = false; done?.(); }
  function fly(b, to) { if (calm) return; const a = room.box(b), c = room.box(to); b.style.zIndex = 40; b.animate?.([{ translate: b.style.translate || '0 0' }, { translate: `${c.x + c.w / 2 - a.x - a.w / 2 + (parseFloat(b.style.translate) || 0)}px ${c.y + c.h * .45 - a.y - a.h / 2 + (parseFloat((b.style.translate || '').split(' ')[1]) || 0)}px`, scale: '.7' }], { duration: 330, easing: 'ease-in', fill: 'forwards' }); }
  function carry(b) {
    b.addEventListener('pointerdown', e => { patience.touch(); if (held || busy || over || e.button > 0) return; e.preventDefault(); held = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; b.classList.add('is-held'); sfx.play('tap'); try { b.setPointerCapture(e.pointerId); } catch { /* gone */ } });
    b.addEventListener('pointermove', e => { if (e.pointerId !== held?.id) return; const dx = e.clientX - held.x, dy = e.clientY - held.y; if (Math.hypot(dx, dy) > 12) held.far = true; b.style.translate = dx + 'px ' + dy + 'px'; });
    const end = (e, cancelled) => { if (e.pointerId !== held?.id) return; const far = held.far; held = null; b.dataset.at = performance.now(); b.classList.remove('is-held'); const to = far && !cancelled ? room.under(e.clientX, e.clientY, { kind: 'word' })?.who : null; if (now === 'rayna' && !cancelled) { void eatMine(b); return; } if (!cancelled && !busy && (!far || to)) { const ok = !to || to === now; void give(b, to); if (ok) return; } const from = b.style.translate; b.style.translate = ''; if (from) room.move(b, [{ translate: from }, { translate: '0 0' }], { duration: 220 }); };
    b.addEventListener('pointerup', e => end(e, false)); b.addEventListener('pointercancel', e => end(e, true)); b.addEventListener('lostpointercapture', e => end(e, true));
    b.addEventListener('click', e => { if (e.detail === 0 && performance.now() - (b.dataset.at || -999) > 500) { if (now === 'rayna') void eatMine(b); else void give(b, null); } });
  }
  // Nobody touching: whoever is waiting bounces. If she is still stuck the hand gives them one, and that comes back now and then.
  const patience = new Patience(5000, 7000), nudge = () => { if (over || !room.alive) return; if (patience.tick(500, at + ':' + now + tricked, busy || !!held || !now || document.hidden)) { const sweet = plate.querySelector('.nb-ladoo'), to = room.people.get(now)?.b; if (patience.shown > 1 && sweet) room.point(sweet, now === 'rayna' ? sweet : to || sweet); if (now === 'rayna') room.move(plate.querySelector('.nb-ladoo'), [{ scale: '1' }, { scale: '1.2' }, { scale: '1' }], { duration: 500 }); else if (now) room.hop(now); } room.later(nudge, 500); }; room.later(nudge, 1500);
  void next();
  return { stop: finish, receive, get busy() { return !!held || busy || over; }, get now() { return now; } };
}
