// The way into the new Valley and back out of it, and what a grown-up can check:
// when this version was made, what to play, what changed, and which build is open.
import router from '../world/router.js';
import sfx from '../audio/sfx.js';
import speech from '../audio/speech.js';
import pwa from '../pwa.js';
import { paintClose } from '../world/way-back.js';
import { enterFullscreen } from '../engine/immersive.js';
import { snowySeason } from '../data/season.js';
import { newValleyFirst, nextHomeAvailable, nextHomeOn, setNextHome } from './pref.js';
import { BUILT_AT, CHANGES, TRY_FIRST } from './changes.js';

const ART = 'assets/art/final/';
export const SHOP_DOOR = ART + 'next/shop-door.webp';
const SHOP_STAND_IN = ART + 'family-home/grandparents-home.webp';

export function pictureOf(src, cls = '', fallback = '') {
  const img = document.createElement('img');
  img.src = src; img.alt = ''; img.draggable = false; if (cls) img.className = cls;
  if (fallback) img.addEventListener('error', () => { img.src = fallback; }, { once: true });
  return img;
}
export const shopPicture = cls => pictureOf(SHOP_DOOR, cls, SHOP_STAND_IN);

/** "Dec 24, 6:40 PM" on the family's own clock. */
export function whenText(iso, locale = 'en-US', timeZone) {
  const at = new Date(iso);
  if (!Number.isFinite(at.getTime())) return '';
  const day = at.toLocaleDateString(locale, { month: 'short', day: 'numeric', timeZone });
  const time = at.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', timeZone });
  return `${day}, ${time}`.replace(/\u202f/g, ' ');
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}
function button(cls, label, onTap) {
  const b = el('button', cls); b.type = 'button'; b.setAttribute('aria-label', label);
  b.addEventListener('pointerdown', e => { if (e.button === 0) b.classList.add('is-down'); });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(type, () => b.classList.remove('is-down'));
  b.addEventListener('click', onTap);
  return b;
}

let switching = false;
async function switchValley(toNew, sound) {
  if (switching || router.isMoving()) return false;
  switching = true;
  try {
    sfx.play(sound);
    speech.cancel?.();
    await setNextHome(toNew);
    return await router.go('map', {}, { dir: toNew ? 'up' : 'right' });
  } finally { switching = false; }
}
export const openNewValley = () => switchValley(true, 'chime');
export const openOldValley = () => switchValley(false, 'door');

/** The big gold sign on the usual map and the title. Returns the element, or null. */
export function mountNextSign(root, place) {
  if (!nextHomeAvailable()) return null;
  if (nextHomeOn()) { if (place === 'title') root.append(versionChip(root, 'next-chip--title')); return null; }
  const wrap = el('div', 'next-sign-wrap next-sign-wrap--' + place);
  const says = newValleyFirst() ? 'Back to the new Valley' : 'Try the new Valley';
  const sign = button('next-sign', says, () => {
    // The title's Play asks for full screen inside the tap; so does this sign.
    if (place === 'title') { try { Promise.resolve(enterFullscreen()).catch(() => {}); } catch (_) {} }
    void openNewValley();
  });
  const picture = el('span', 'next-sign-picture');
  picture.append(shopPicture('next-sign-shop'), pictureOf(ART + 'people/rayna/kite-cheer.webp', 'next-sign-rayna'));
  const words = el('span', 'next-sign-words');
  words.append(el('strong', '', says), el('span', 'next-sign-try', TRY_FIRST), el('span', 'next-sign-when', 'Updated ' + whenText(BUILT_AT)));
  sign.append(el('span', 'next-sign-shine'), picture, words);
  const news = button('next-sign-news', 'What’s new, for grown-ups', () => openNews(root));
  news.textContent = 'What’s new';
  wrap.append(sign, news);
  root.append(wrap);
  // Its first tap should not wait for code: fetch the new home while she looks.
  setTimeout(() => { if (wrap.isConnected) void import('./home.js').catch(() => {}); }, 1200);
  return wrap;
}

/** On the new home: the way back to the old Valley, as easy to find as the way in. */
export function oldValleyButton() {
  const b = button('next-old', 'Go to the old Valley', () => void openOldValley());
  b.append(pictureOf(ART + 'ui/way-back-valley-' + (snowySeason() ? 'snow' : 'green') + '.webp', 'next-old-picture'), el('span', '', 'Old Valley'));
  return b;
}
export function versionChip(root, cls = '') {
  const b = button('next-chip ' + cls, 'What’s new, for grown-ups', () => openNews(root));
  b.append(el('strong', '', 'What’s new'), el('span', '', whenText(BUILT_AT)));
  return b;
}

// ---- What's new, and which version is really open -------------------------------
/** The build the public address is serving right now (never from the offline copy). */
export async function siteBuild(fetcher = globalThis.fetch) {
  try {
    const res = await fetcher(new URL('../../sw.js', import.meta.url).href, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.text()).match(/const CACHE_VERSION = "([a-f0-9]{12})"/)?.[1] || null;
  } catch (_) { return null; }
}
/** One honest sentence about the open build. Never claims more than it could read. */
export function versionWords({ opened = null, site = null, reason = '' } = {}) {
  if (opened && site && opened === site) return { state: 'newest', text: `Version ${opened}. This is the newest one.` };
  if (opened && site) return { state: 'older', text: `Version ${opened} is open. A newer one, ${site}, is ready to load.` };
  if (opened) return { state: 'unknown', text: `Version ${opened}. Could not reach the internet to look for a newer one.` };
  if (site) return { state: 'fresh', text: `Opened straight from the internet: version ${site}.` };
  return { state: 'unknown', text: 'The version number could not be read here' + (reason ? ` (${reason}).` : '.') };
}

export function openNews(root) {
  if (root.querySelector('.next-news')) return;
  const view = el('dialog', 'next-news');
  view.setAttribute('aria-label', 'What’s new in the Valley');
  const card = el('div', 'next-news-card');
  const close = () => { alive = false; if (view.open) view.close(); view.remove(); };
  let alive = true;
  const shut = paintClose(button('next-news-close', 'Close', close));
  const head = el('header', '');
  head.append(el('h2', '', 'What’s new'), el('p', 'next-news-built', 'This version was made ' + whenText(BUILT_AT) + '.'));
  const build = el('p', 'next-news-build', 'Checking which version is open…');
  build.setAttribute('role', 'status');
  const update = button('next-news-button', 'Load the newer version', async () => {
    update.disabled = true; build.textContent = 'Loading the newer version. The game opens again by itself when it is ready.';
    const state = await pwa.checkForUpdate();
    if (alive && state?.updateStatus === 'failed') { build.textContent = 'It could not load. Check the internet and try again.'; update.disabled = false; }
  });
  update.textContent = 'Load the newer version'; update.hidden = true;
  const list = el('ol', 'next-news-list');
  for (const change of CHANGES) {
    const row = el('li', '');
    row.append(el('time', '', whenText(change.at)), el('strong', '', change.title), el('span', '', change.play));
    list.append(row);
  }
  const swap = button('next-news-button', nextHomeOn() ? 'Open the old Valley' : 'Open the new Valley', () => { close(); void (nextHomeOn() ? openOldValley() : openNewValley()); });
  swap.textContent = swap.getAttribute('aria-label');
  const actions = el('div', 'next-news-actions'); actions.append(swap, update);
  card.append(head, build, actions, list);
  view.append(card, shut);
  view.addEventListener('click', event => { if (event.target === view) close(); });
  view.addEventListener('cancel', event => { event.preventDefault(); close(); });
  view.closeNews = close;
  root.append(view);
  view.showModal();
  void Promise.all([pwa.buildIdentity(), siteBuild()]).then(([identity, site]) => {
    if (!alive) return;
    const words = versionWords({ opened: identity.openedBuild, site, reason: identity.reason });
    build.textContent = words.text; build.dataset.state = words.state;
    update.hidden = words.state !== 'older';
  });
}
/** The back gesture puts the sheet away first. */
export function closeNews(root) {
  const view = root?.querySelector?.('.next-news');
  view?.closeNews?.();
  return !!view;
}
