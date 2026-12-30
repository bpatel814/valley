import { canMeet, met, visitBunny } from '../tinu.js';
import { prefersReducedMotion } from '../../world/scene.js';
import { friends, bush, ears, ball, picture, ready, button, place, gather } from './art.js';

// Fit the little invitation in the grass that's actually empty today. The
// drawing, party, truck, and the controls always get their usual spots first.
function settle(home, field, el, peeking) {
  const W = field.clientWidth, H = field.clientHeight;
  if (!W || !H) return;
  // The painted road sign extends above and to the left of the arrow.
  // Its pictures take taps too. Work in the field's coordinates even
  // while this scene is arriving from the side.
  const controls = [home._next, home._prev, home._mute, home._back,
    ...home.root.querySelectorAll('.next-more .next-signpost, .next-signpost img')];
  const origin = home.root.getBoundingClientRect();
  const taken = [...field.children]
    .filter(o => o !== el && o.offsetWidth && !o.hidden && !o.classList.contains('is-out'))
    .map(o => ({ x:o.offsetLeft, y:o.offsetTop, w:o.offsetWidth, h:o.offsetHeight }));
  for (const control of controls) {
    if (!control?.offsetWidth) continue;
    const b = control.getBoundingClientRect();
    taken.push({ x:b.left-origin.left, y:b.top-origin.top, w:b.width, h:b.height });
  }
  const tall = H > W, edge = Math.min(W,H);
  const aim = peeking ? [tall ? .76 : .88, tall ? .55 : .8] : [tall ? .64 : .68, tall ? .7 : .78];
  let best = Infinity, spot;
  for (const h of [Math.max(90, edge * (peeking ? .144 : .205)), 110, 88]) {
    const w = h * (peeking ? 1.3 : 1.15);
    for (let y = H-h-5; y >= 3; y -= 7) for (let x = 7; x < W-w; x += 7) {
      const d = Math.hypot(x+w/2-W*aim[0], y+h-H*aim[1]);
      if (d >= best || taken.some(o => x+w+6 > o.x && x < o.x+o.w+6 && y+h+6 > o.y && y < o.y+o.h+6)) continue;
      best = d; spot = [x+w/2, y+h, w, h];
    }
    if (spot) break;
  }
  el.hidden = !spot;
  if (spot) place(el, ...spot);
}

function mount(home, field, el, peeking) {
  el.hidden = true;
  field.append(el);
  const fit = () => {
    if (el.isConnected && home._scenes[home._page]?.field === field) settle(home, field, el, peeking);
  };
  // The square's pedestal and today's drawings can arrive after the
  // invitation. Fit again after they acquire their actual painted size.
  const sizes = new ResizeObserver(fit);
  const track = () => {
    sizes.disconnect();
    sizes.observe(field);
    for (const other of field.children) if (other !== el) sizes.observe(other);
    fit();
  };
  const contents = new MutationObserver(track);
  contents.observe(field, { childList:true });
  const page = new MutationObserver(fit);
  page.observe(home.root, { attributes:true, attributeFilter:['data-stop'] });
  home._offs.push(() => { contents.disconnect(); page.disconnect(); sizes.disconnect(); });
  track();
}

export async function addEars(home) {
  const field = home._scenes[0]?.field;
  if (!field) return;
  if (!home._alive || !await canMeet('home') || !await ready(ears, bush) || !field.isConnected) return;
  const buttonEl = button('Two ears in the bush');
  const rabbit = picture(ears, { width:'79%', height:'112%', left:'11%', top:'5%' });
  buttonEl.append(rabbit, picture(bush, { height:'80%', top:'21%' }));
  Object.assign(buttonEl.style, { overflow:'hidden', zIndex:'4' });
  // Only the tops of the ears peek over the leaves.
  rabbit.style.clipPath = 'inset(0 0 55%)';
  let noticed = false;
  const duck = () => {
    if (noticed || home._page || home._leaving || home._swiped) return;
    noticed = true;
    void met('home');
    rabbit.style.transition = prefersReducedMotion() ? '' : 'transform .38s ease-in, opacity .2s .14s';
    rabbit.style.opacity = '0';
    rabbit.style.transform = 'translateY(40%)';
    buttonEl.disabled = true;
    buttonEl.style.pointerEvents = 'none';
  };
  buttonEl.addEventListener('click', duck);
  const near = e => {
    if (!e.buttons || home._page || !field.isConnected || noticed) return;
    const b = buttonEl.getBoundingClientRect();
    if (b.width && e.clientX > b.left - 8 && e.clientX < b.right + 8 && e.clientY > b.top - 8 && e.clientY < b.bottom + 8) duck();
  };
  field.addEventListener('pointermove', near);
  home._offs.push(() => field.removeEventListener('pointermove', near));
  mount(home, field, buttonEl, true);
  // A different encounter may have taken today's turn while she was away.
  const page = new MutationObserver(async () => {
    if (!home._page && !noticed && !await canMeet('home')) buttonEl.remove();
  });
  page.observe(home.root, { attributes:true, attributeFilter:['data-stop'] });
  home._offs.push(() => page.disconnect());
}

export async function addGreen(home, scene) {
  const { field } = scene;
  const [book, art] = await Promise.all([visitBunny(), gather()]);
  if (!home._alive || !book || !art || !field.isConnected || (book.game?.who && !art.faces.has(book.game.who))) return;
  const play = button('Roll the ball with a friend');
  play.append(picture(friends.puppy.reach, { width:'84%', height:'82%', left:'16%' }),
    picture(ball, { width:'51%', height:'54%', top:'46%' }));
  Object.assign(play.style, { zIndex:'4', filter:'drop-shadow(0 4px 2px #4b302d44)' });
  let opening = false;
  const start = async () => {
    if (opening || home._swiped || home._leaving || home._scenes[home._page] !== scene) return;
    opening = true;
    try {
      const { openGame } = await import('./room.js');
      if (field.isConnected && home._scenes[home._page] === scene && await openGame(home, scene, art) === false) play.remove();
    } finally { opening = false; }
  };
  play.addEventListener('click', start);
  mount(home, field, play, false);
}
