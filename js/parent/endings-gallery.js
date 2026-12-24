// The funny endings page (rayna/endings.html), for grown-ups. Her dad, Dec 11, on the
// endings after a drawing: "How can I view these easily? Or do I have to go through
// the game?"
//
// Every Draw along ending, by picture, as a still of its funny moment; a tap plays it
// as she sees it (her drawing comes alive, then the person walks in), with its sounds.
// Name writing's endings come from the game's own parcel scene. He marks each one
// funny or not, and copies his picks as text to paste into a chat.
//
// It reads the game's own data and plays the game's own code (js/data/drawing-gags.js,
// js/world/drawing-gag.js, js/world/word-alive.js), so endings added later show up
// here without anyone touching this page. It saves nothing of hers: the page's import
// map swaps the game's storage modules for js/parent/endings-sandbox/, and his marks
// live in this browser's localStorage under a key of their own.
import { drawingById, drawingSVG } from '../data/drawings.js';
import { showLivingDrawing, livingDrawingPng } from '../world/drawing-alive.js';
import { playDrawingGag as playPicture } from '../world/drawing-gag.js';
import { stories } from '../five/stories.js';
import { prime } from '../five/stage.js';
import { tryStory } from '../five/game.js';
import { valleyLandscape } from '../data/season.js';
import sfx, { setMuted } from '../audio/sfx.js';
import speech from '../audio/speech.js';
import { nameEndings, mountNameEnding } from './endings-names.js';
import { RUNGS, pictureName, drawAlongShelves, drawAlongEntries, picksText, KIND_NAMES } from './endings-data.js';
// Spelling mode's endings (Dec 11): each written word's ending in the game's own word
// result scene, in a little screen of her iPad's size (js/parent/endings-word-frame.js).
import { wordEndings } from './endings-words.js';

// Match Rayna's drawing stage, including the nine recorded stories.
// The four outdoor pictures have no older scene to fall back to.
function playDrawingGag(options) {
  return stories[options.gag.play] ? tryStory(options) : playPicture(options);
}
import { wordFrame, shareAudio } from './endings-word-frame.js';
import { artFile } from './endings-art.js';

const MARKS_STORE = 'valley.endings.marks.v1';
const THEME_STORE = 'valley.endings.theme';
const QUICK_STORE = 'valley.endings.quick';
const ROOT = new URL('../../', import.meta.url);
const asset = path => new URL(path, ROOT).href;
const $ = id => document.getElementById(id);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
};

// ------------------------------------------------------------------ marks

function readMarks() {
  try {
    const value = JSON.parse(localStorage.getItem(MARKS_STORE) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}
let marks = readMarks();
function setMark(id, mark) {
  if (mark) marks[id] = mark; else delete marks[id];
  try { localStorage.setItem(MARKS_STORE, JSON.stringify(marks)); } catch { /* still shown this visit */ }
  paintMarks();
}

// ------------------------------------------------------------------ her drawing

// The picture's own guide strokes, a little wobbly, stand in for her drawing (the
// developer lab, tools/gag-lab.html, does the same). Painted pictures dress as hers do.
const NS = 'http://www.w3.org/2000/svg';
let sampler = null;
function sample(d, step = 2.2) {
  if (!sampler) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    Object.assign(svg.style, { position: 'absolute', width: '0', height: '0', overflow: 'hidden' });
    document.body.append(svg);
    sampler = document.createElementNS(NS, 'path');
    svg.append(sampler);
  }
  sampler.setAttribute('d', d);
  const length = sampler.getTotalLength();
  const n = Math.max(2, Math.ceil(length / step));
  const out = [];
  for (let i = 0; i <= n; i++) { const p = sampler.getPointAtLength(length * i / n); out.push({ x: p.x, y: p.y }); }
  return out;
}
const wobble = (stroke, a = 1.1) => stroke.map((p, i) => ({ x: p.x + a * Math.sin(i * .31), y: p.y + a * Math.cos(i * .27) }));
const pictures = new Map();
function picture(id) {
  if (!pictures.has(id)) {
    pictures.set(id, (async () => {
      const item = drawingById(id);
      if (!item) return null;
      const strokes = item.glyph.strokes.map(d => wobble(sample(d)));
      const png = await livingDrawingPng(item, strokes);
      return png ? { item, strokes, png } : null;
    })().catch(() => null));
  }
  return pictures.get(id);
}

// ------------------------------------------------------------------ the little screen

const scene = asset(valleyLandscape('bridge', {}) || 'assets/art/final/bg/valley/garden.webp');
function makeScreen() {
  const screen = el('div', 'ep-screen');
  screen.style.backgroundImage = `url("${scene}")`;
  screen.innerHTML = '<div class="bridge is-reward"><div class="bridge-main"><div class="bridge-reward">'
    + '<button type="button" class="bridge-preview" tabindex="-1" aria-hidden="true"></button></div></div></div>';
  return { screen, preview: screen.querySelector('.bridge-preview') };
}
const reducedOn = on => document.documentElement.classList.toggle('reduced-motion', on);
const phaseDone = (stage, ms) => new Promise(resolve => {
  const started = performance.now();
  const tick = () => {
    if (!stage.isConnected) return resolve(false);
    if (stage.dataset.phase === 'done') return resolve(true);
    if (performance.now() - started > ms) return resolve(false);
    setTimeout(tick, 60);
  };
  tick();
});

// Stills: the funny moment, drawn by the game's player in its no-motion mode, silent.
// They are drawn only while the player is shut (the no-motion switch is page-wide).
const stills = { queue: [], running: new Set(), paused: false };
function queueStill(card) {
  if (card._still || stills.queue.includes(card)) return;
  stills.queue.push(card);
  pumpStills();
}
function pumpStills() {
  while (!stills.paused && stills.running.size < 2 && stills.queue.length) {
    const card = stills.queue.shift();
    if (!card.isConnected || card.hidden || card._still) continue;
    const job = { card, stop: null, cancelled: false };
    stills.running.add(job);
    void drawStill(job).finally(() => { stills.running.delete(job); pumpStills(); });
  }
}
function pauseStills() {
  stills.paused = true;
  for (const job of stills.running) { job.cancelled = true; job.stop?.(); job.card._still = null; job.card._host.replaceChildren(el('div', 'ep-loading', '…')); }
  stills.running.clear();
}
function resumeStills() {
  stills.paused = false;
  for (const card of document.querySelectorAll('.ep-card')) if (!card._still && !card.hidden) observer?.unobserve(card), observer?.observe(card);
  pumpStills();
}
async function drawStill(job) {
  const { card } = job;
  const entry = card._entry;
  card._still = 'drawing';
  if (entry.kind === 'words') {
    // The still stays in its frame where the ending stops (silent, no motion).
    const frame = wordFrame();
    card._host.replaceChildren(frame.element);
    job.stop = () => frame.stop();
    const ok = await frame.play(entry);
    if (job.cancelled) return;
    if (!ok) frame.element.append(el('div', 'ep-failed', 'This one did not finish here: tap to try it.'));
    card._still = 'done'; card._w = card._host.clientWidth;
    return;
  }
  if (entry.kind === 'names') {
    const { screen, stop } = mountNameEnding(entry, { live: false, scene });
    card._host.replaceChildren(screen);
    job.stop = stop;
    await new Promise(r => setTimeout(r, 950));
    if (job.cancelled) return;
    stop();
    card._still = 'done'; card._w = card._host.clientWidth;
    return;
  }
  const art = await picture(entry.pictureId);
  if (job.cancelled) return;
  if (!art) { card._host.replaceChildren(el('div', 'ep-failed', 'Her drawing could not be made here.')); card._still = 'failed'; return; }
  const { screen, preview } = makeScreen();
  screen.inert = true;
  card._host.replaceChildren(screen);
  showLivingDrawing(preview, art.item, art.strokes, () => {}, { still: true });
  preview.dataset.dressed = 'false';
  const stage = document.createElement('div');
  preview.after(stage);
  job.stop = playDrawingGag({ stage, preview, gag: entry.gag, png: art.png, still: true, startAfter: 0, speaking: () => false });
  const ok = await phaseDone(stage, 8000);
  if (job.cancelled) return;
  job.stop();
  if (!ok) screen.append(el('div', 'ep-failed', 'This one did not finish here: tap to try it.'));
  card._still = 'done'; card._w = card._host.clientWidth;
}

// ------------------------------------------------------------------ the list

let entries = { draw: [], names: [], words: [] };
const TAB_NAMES = { draw: KIND_NAMES.draw, names: KIND_NAMES.names, words: KIND_NAMES.words };
let tab = 'draw', filter = 'all';
let observer = null;
const cards = new Map();

const matches = (entry, f = filter) => f === 'all' || (f === 'open' ? !marks[entry.id] : marks[entry.id] === f);

function markButtons(entry, className = 'ep-btn ep-mark') {
  return ['funny', 'not'].map(mark => {
    const button = el('button', className, mark === 'funny' ? '😂' : '😐');
    button.type = 'button';
    button.dataset.mark = mark;
    button.setAttribute('aria-label', (mark === 'funny' ? 'Funny: ' : 'Not funny: ') + entry.title);
    button.setAttribute('aria-pressed', String(marks[entry.id] === mark));
    button.addEventListener('click', () => setMark(entry.id, marks[entry.id] === mark ? null : mark));
    return button;
  });
}

function makeCard(entry, index) {
  const card = el('article', 'ep-card');
  card.dataset.gag = entry.id;
  card._entry = entry;
  card._index = index;
  const thumb = el('button', 'ep-thumb');
  thumb.type = 'button';
  thumb.setAttribute('aria-label', 'Play ' + entry.title);
  const host = el('div', 'ep-thumb-host');
  host.append(el('div', 'ep-screen ep-screen--blank'));
  host.firstChild.append(el('div', 'ep-loading', '…'));
  if (entry.kind === 'names') host.firstChild.classList.add('ep-screen--names');
  if (entry.kind === 'words') host.firstChild.classList.add('ep-screen--words');
  card._host = host;
  thumb.append(host, el('span', 'ep-play', '▶'));
  thumb.addEventListener('click', () => openPlayer(entry));
  const text = el('div', 'ep-card-text');
  text.append(el('h4', '', entry.title));
  const meta = el('p', 'ep-meta', entry.meta);
  if (entry.from) { meta.append(' '); meta.append(el('span', 'ep-badge', RUNGS[entry.from])); }
  text.append(meta);
  const row = el('div', 'ep-card-marks');
  row.append(...markButtons(entry));
  card.append(thumb, text, row);
  cards.set(entry.id, card);
  observer?.observe(card);
  return card;
}

function renderDrawAlong(list) {
  const frag = document.createDocumentFragment();
  let index = 0;
  for (const shelf of drawAlongShelves()) {
    const section = el('section', 'ep-shelf');
    section.dataset.shelf = shelf.id;
    section.append(el('h2', '', shelf.title));
    if (shelf.note) section.append(el('p', 'ep-note', shelf.note));
    for (const pictureId of shelf.pictures) {
      const item = drawingById(pictureId);
      const mine = list.filter(entry => entry.pictureId === pictureId);
      const block = el('div', 'ep-picture');
      block.dataset.picture = pictureId;
      const head = el('div', 'ep-picture-head');
      const model = el('div', 'ep-model');
      model.innerHTML = drawingSVG(item, { title: pictureName(pictureId) });
      const words = el('div');
      words.append(el('h3', '', pictureName(pictureId)));
      const later = mine.filter(entry => entry.from).length;
      words.append(el('p', 'ep-note', `${mine.length} ending${mine.length === 1 ? '' : 's'}${later ? `, ${later} only on a harder rung` : ''}`));
      head.append(model, words);
      const grid = el('div', 'ep-grid');
      for (const entry of mine) grid.append(makeCard(entry, index++));
      block.append(head, grid);
      section.append(block);
    }
    if (shelf.pictures.length) frag.append(section);
  }
  return frag;
}

function renderNames(list) {
  const frag = document.createDocumentFragment();
  const section = el('section', 'ep-shelf');
  section.append(el('h2', '', 'Name writing'));
  section.append(el('p', 'ep-note', 'Write the name to see the surprise. Tap the person to watch again or the gift to play with it.'));
  let index = 0;
  for (const person of [...new Set(list.map(entry => entry.person))]) {
    const mine = list.filter(entry => entry.person === person);
    const block = el('div', 'ep-picture');
    block.dataset.picture = 'name-' + person;
    const head = el('div', 'ep-picture-head');
    const words = el('div');
    words.append(el('h3', '', mine[0].group), el('p', 'ep-note', `${mine.length} ending${mine.length === 1 ? '' : 's'}`));
    head.append(words);
    const grid = el('div', 'ep-grid');
    for (const entry of mine) grid.append(makeCard(entry, index++));
    block.append(head, grid);
    section.append(block);
  }
  frag.append(section);
  return frag;
}

function renderWords(list) {
  const frag = document.createDocumentFragment();
  let index = 0;
  const shelves = [...new Set(list.map(entry => entry.shelf))];
  shelves.forEach((shelfId, at) => {
    const mine = list.filter(entry => entry.shelf === shelfId);
    const section = el('section', 'ep-shelf');
    section.dataset.shelf = 'words-' + shelfId;
    section.append(el('h2', '', mine[0].shelfTitle));
    if (at === 0) section.append(el('p', 'ep-note', 'When she writes one of these words, its picture comes in and plays with her letters. Only a word she has just written brings one; a saved word looked at again does not. Below, her letters are stand-ins; hers live only on her iPad.'));
    section.append(el('p', 'ep-note', mine[0].when));
    for (const word of [...new Set(mine.map(entry => entry.word))]) {
      const theirs = mine.filter(entry => entry.word === word);
      const block = el('div', 'ep-picture');
      block.dataset.picture = 'word-' + word;
      const head = el('div', 'ep-picture-head');
      const model = el('div', 'ep-model');
      const image = el('img');
      image.alt = ''; image.draggable = false;
      void artFile(theirs[0].art, theirs[0].baseArt).then(src => { if (src) image.src = src; });
      model.append(image);
      const words = el('div');
      words.append(el('h3', '', theirs[0].display), el('p', 'ep-note', `${theirs.length} ending${theirs.length === 1 ? '' : 's'}`));
      head.append(model, words);
      const grid = el('div', 'ep-grid');
      for (const entry of theirs) grid.append(makeCard(entry, index++));
      block.append(head, grid);
      section.append(block);
    }
    frag.append(section);
  });
  return frag;
}

function renderList() {
  pauseStills();
  cards.clear();
  observer?.disconnect();
  const list = $('ep-list');
  list.replaceChildren(tab === 'draw' ? renderDrawAlong(entries.draw) : tab === 'words' ? renderWords(entries.words) : renderNames(entries.names));
  applyFilter();
  resumeStills();
}

function applyFilter() {
  for (const card of cards.values()) card.hidden = !matches(card._entry);
  for (const block of document.querySelectorAll('.ep-picture')) block.hidden = ![...block.querySelectorAll('.ep-card')].some(card => !card.hidden);
  for (const shelf of document.querySelectorAll('.ep-shelf')) {
    const any = shelf.querySelector('.ep-picture:not([hidden])');
    shelf.hidden = !any && filter !== 'all';
  }
  const empty = $('ep-list').querySelector('.ep-empty');
  const none = ![...cards.values()].some(card => !card.hidden);
  if (none && !empty) $('ep-list').append(el('p', 'ep-empty', filter === 'open' ? 'Every one here is marked.' : 'None marked that way yet.'));
  if (!none && empty) empty.remove();
  for (const chip of document.querySelectorAll('.ep-chip')) {
    chip.setAttribute('aria-pressed', String(chip.dataset.filter === filter));
    const count = entries[tab].filter(entry => matches(entry, chip.dataset.filter)).length;
    let badge = chip.querySelector('.ep-count');
    if (!badge) { badge = el('span', 'ep-count'); chip.append(badge); }
    badge.textContent = String(count);
  }
}

function paintMarks() {
  for (const card of cards.values()) {
    const mark = marks[card._entry.id] || '';
    if (mark) card.dataset.mark = mark; else delete card.dataset.mark;
    for (const button of card.querySelectorAll('.ep-mark')) button.setAttribute('aria-pressed', String(button.dataset.mark === mark));
  }
  for (const button of document.querySelectorAll('.ep-p-marks .ep-mark')) button.setAttribute('aria-pressed', String(!!player.entry && button.dataset.mark === marks[player.entry.id]));
  // The tally counts the tab he is on; Copy my picks takes every tab.
  const all = entries[tab];
  const funny = all.filter(entry => marks[entry.id] === 'funny').length;
  const not = all.filter(entry => marks[entry.id] === 'not').length;
  const others = Object.keys(entries).filter(key => key !== tab)
    .map(key => [key, entries[key].filter(entry => marks[entry.id]).length]).filter(([, count]) => count)
    .map(([key, count]) => `+${count} in ${TAB_NAMES[key]}`);
  // Keep votes on retired IDs on this device. A replacement starts unmarked.
  const active = new Set(Object.values(entries).flat().map(entry => entry.id));
  const retired = Object.keys(marks).filter(id => !active.has(id)).length;
  $('ep-tally').textContent = (funny + not ? `😂 ${funny} · 😐 ${not} · ${all.length - funny - not} to go` : `0 of ${all.length} marked`)
    + (others.length ? ` (${others.join(', ')})` : '')
    + (retired ? ` · ${retired} saved on retired endings` : '');
  if (!player.open) applyFilter();
}

// ------------------------------------------------------------------ the player

const player = { open: false, entry: null, stop: null, advance: 0, token: 0 };
const sounds = { ring: 'ding', open: 'unwrap', lights: 'chime', wave: 'snow', twirl: 'sparkle', swing: 'ding', swim: 'bubble', sail: 'splash', fly: 'whoosh', hop: 'boing', dance: 'giggle', nod: 'twinkle' };

function unlockAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older Safari */ }
  try { speech.unlock(); sfx.unlock(); } catch { /* silent, still plays */ }
}

function order() { return entries[tab]; }

function openPlayer(entry) {
  unlockAudio();
  pauseStills();
  reducedOn(false);
  setMuted(false);
  if (!player.open) {
    player.open = true;
    player.returnTo = document.activeElement;
    document.body.classList.add('is-player-open');
    $('ep-player').hidden = false;
    if (!history.state?.endingsPlayer) history.pushState({ endingsPlayer: true }, '');
  }
  playEntry(entry);
}

function stopLive() {
  clearTimeout(player.advance);
  player.token++;
  try { player.stop?.(); } catch { /* gone */ }
  player.stop = null;
  speech.cancel();
}

function closePlayer() {
  if (!player.open) return;
  stopLive();
  const last = player.entry && cards.get(player.entry.id);
  player.open = false;
  player.entry = null;
  $('ep-p-screen').replaceChildren();
  $('ep-player').hidden = true;
  document.body.classList.remove('is-player-open');
  setMuted(true);
  reducedOn(true);
  applyFilter();
  // Back where he left off: the card of the last one he watched.
  const card = last && !last.hidden ? last : player.returnTo?.closest?.('.ep-card');
  if (card) { card.scrollIntoView({ block: 'center' }); card.querySelector('.ep-thumb')?.focus?.({ preventScroll: true }); }
  else player.returnTo?.focus?.({ preventScroll: true });
  resumeStills();
}

async function playEntry(entry) {
  stopLive();
  if (entry.kind === 'draw' && stories[entry.gag.play]) prime();
  const my = player.token;
  player.entry = entry;
  const list = order();
  const at = list.indexOf(entry);
  $('ep-pos').textContent = `${at + 1} of ${list.length}`;
  $('ep-p-title').textContent = entry.title;
  $('ep-p-meta').textContent = [entry.group, entry.meta, entry.from ? RUNGS[entry.from] : ''].filter(Boolean).join(' · ');
  $('ep-p-hint').textContent = (entry.kind === 'names'
    ? 'Tap the person to play the ending again, as she can.'
    : entry.kind === 'words'
      ? 'Her letters here are stand-ins. Tap the person when it ends to see the silly part again, as she can.'
      : 'Tap the picture when it ends to see the silly part again, as she can.') + ' No sound? Check the volume and the silent switch.';
  paintMarks();
  const quick = $('ep-quick').checked;
  const host = $('ep-p-screen');
  host.classList.toggle('is-names', entry.kind === 'names');
  host.classList.toggle('is-words', entry.kind === 'words');
  if (entry.kind === 'words') {
    // The game's own word result scene, as she sees it on her iPad; its sounds play
    // through this page, unlocked by his tap. "Start at the joke": the word is not said and its picture
    // is already standing there.
    const frame = wordFrame({ live: true, title: entry.title });
    host.replaceChildren(frame.element);
    player.stop = () => frame.stop();
    void frame.play(entry, { quick });
    return;
  }
  if (entry.kind === 'names') {
    const { screen, stop } = mountNameEnding(entry, { live: true, quick, scene, sound: (name, stage) => sfx.play(name, stage) });
    host.replaceChildren(screen);
    player.stop = stop;
    return;
  }
  host.replaceChildren(el('div', 'ep-screen'));
  host.firstChild.append(el('div', 'ep-loading', 'Getting her drawing ready…'));
  const art = await picture(entry.pictureId);
  if (my !== player.token || !player.open) return;
  if (!art) { host.firstChild.replaceChildren(el('div', 'ep-failed', 'Her drawing could not be made on this device.')); return; }
  const { screen, preview } = makeScreen();
  host.replaceChildren(screen);
  const stage = document.createElement('div');
  if (quick) {
    // Straight to the joke: her drawing waits, still, and the person walks in at once.
    showLivingDrawing(preview, art.item, art.strokes, () => {}, { still: true });
    preview.after(stage);
    player.stop = playDrawingGag({ stage, preview, gag: entry.gag, png: art.png, startAfter: 250 });
    return;
  }
  // As the game's reward does (js/world/screens/bridge.js _showReward): the finish
  // sparkle, her drawing alive, then the ending once it has played.
  sfx.play('sparkle');
  const living = showLivingDrawing(preview, art.item, art.strokes, motion => sfx.play(sounds[motion] || 'tap'));
  preview.after(stage);
  const stopGag = playDrawingGag({ stage, preview, gag: entry.gag, png: art.png, dressed: preview.dataset.dressed === 'true', freeze: () => living?.() });
  player.stop = () => { living?.(); stopGag(); };
}

function step(direction) {
  const list = order();
  let at = list.indexOf(player.entry);
  for (at += direction; at >= 0 && at < list.length; at += direction) {
    if (matches(list[at]) || filter === 'all') { playEntry(list[at]); return true; }
  }
  return false;
}

function finished() {
  closeViaHistory();
  toast('That was the last one. Tap Copy my picks when you are ready.');
}
function closeViaHistory() {
  if (history.state?.endingsPlayer) history.back(); else closePlayer();
}

function markInPlayer(mark) {
  if (!player.entry) return;
  const id = player.entry.id;
  const next = marks[id] === mark ? null : mark;
  setMark(id, next);
  clearTimeout(player.advance);
  if (!next) return;
  player.advance = setTimeout(() => { if (player.open && player.entry?.id === id && !step(1)) finished(); }, 650);
}

// ------------------------------------------------------------------ copy, toast, theme

let build = '';
function toast(text) {
  const bar = $('ep-tally');
  const was = bar.textContent;
  bar.textContent = text;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { bar.textContent = was; paintMarks(); }, 4200);
}
async function copyPicks() {
  const text = picksText([...entries.draw, ...entries.words, ...entries.names], marks, build);
  const area = $('ep-copytext');
  try {
    if (!navigator.clipboard?.writeText) throw new Error('no clipboard');
    await navigator.clipboard.writeText(text);
    area.hidden = true;
    toast('Copied. Paste it into the chat.');
  } catch {
    area.value = text;
    area.hidden = false;
    area.focus();
    area.select();
    toast('Select all of the text above and copy it.');
  }
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $('ep-theme').setAttribute('aria-pressed', String(theme === 'dark'));
  $('ep-theme').textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
}

async function buildInfo() {
  const sw = navigator.serviceWorker;
  if (!sw?.controller) return { version: '', note: 'Straight from the live game.' };
  const registration = await sw.getRegistration?.().catch(() => null);
  const version = await new Promise(resolve => {
    const done = value => { sw.removeEventListener('message', heard); clearTimeout(timer); resolve(value); };
    const heard = event => { if (event.data?.type === 'RV_VERSION' && event.data.version) done(String(event.data.version)); };
    const timer = setTimeout(() => done(''), 2500);
    sw.addEventListener('message', heard);
    try { sw.controller.postMessage({ type: 'RV_VERSION' }); } catch { done(''); }
  });
  const waiting = !!registration?.waiting;
  return { version, note: waiting
    ? 'A newer copy of the game is waiting on this device: open the game once, then reload this page to see the newest endings.'
    : 'From this device’s copy of the game, the endings she gets here.' };
}

// ------------------------------------------------------------------ start

function start() {
  setMuted(true);
  reducedOn(true);
  setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  $('ep-theme').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try { localStorage.setItem(THEME_STORE, next); } catch { /* this visit only */ }
  });
  shareAudio();
  entries = { draw: drawAlongEntries(), names: nameEndings(), words: wordEndings() };
  $('ep-sub').textContent = [entries.draw.length + ' Draw along', entries.words.length + ' Spelling', entries.names.length + ' Name writing'].join(' · ');
  observer = 'IntersectionObserver' in window ? new IntersectionObserver(seen => {
    for (const item of seen) if (item.isIntersecting && !player.open) queueStill(item.target);
  }, { rootMargin: '400px 0px' }) : null;
  renderList();
  if (!observer) for (const card of cards.values()) queueStill(card);
  paintMarks();

  for (const button of document.querySelectorAll('.ep-tab')) button.addEventListener('click', () => {
    tab = button.dataset.tab;
    for (const other of document.querySelectorAll('.ep-tab')) other.setAttribute('aria-pressed', String(other === button));
    renderList();
    paintMarks();
  });
  for (const chip of document.querySelectorAll('.ep-chip')) chip.addEventListener('click', () => { filter = chip.dataset.filter; applyFilter(); resumeStills(); });
  $('ep-start').disabled = false;
  $('ep-start').addEventListener('click', () => {
    const list = order();
    const first = list.find(entry => !marks[entry.id]) || list[0];
    if (first) openPlayer(first);
  });
  $('ep-copy').addEventListener('click', copyPicks);
  try { $('ep-quick').checked = localStorage.getItem(QUICK_STORE) === '1'; } catch { /* default: as she sees it */ }
  $('ep-quick').addEventListener('change', () => {
    try { localStorage.setItem(QUICK_STORE, $('ep-quick').checked ? '1' : '0'); } catch { /* this visit only */ }
    if (player.entry) playEntry(player.entry);
  });
  $('ep-clear').addEventListener('click', () => {
    const count = Object.keys(marks).length;
    if (!count || !confirm(`Clear all ${count} of your marks on this device?`)) return;
    marks = {};
    try { localStorage.removeItem(MARKS_STORE); } catch { /* gone anyway */ }
    paintMarks();
  });
  $('ep-close').addEventListener('click', closeViaHistory);
  $('ep-prev').addEventListener('click', () => { step(-1); });
  $('ep-next').addEventListener('click', () => { if (!step(1)) finished(); });
  $('ep-again').addEventListener('click', () => { if (player.entry) playEntry(player.entry); });
  for (const button of document.querySelectorAll('.ep-p-marks .ep-mark')) button.addEventListener('click', () => markInPlayer(button.dataset.mark));
  window.addEventListener('popstate', () => { if (player.open && !history.state?.endingsPlayer) closePlayer(); });
  document.addEventListener('keydown', event => {
    if (!player.open) return;
    if (event.key === 'Escape') closeViaHistory();
    else if (event.key === 'ArrowRight') { if (!step(1)) finished(); }
    else if (event.key === 'ArrowLeft') step(-1);
  });
  let resizing = 0, lastWidth = innerWidth;
  window.addEventListener('resize', () => {
    clearTimeout(resizing);
    resizing = setTimeout(() => {
      if (Math.abs(innerWidth - lastWidth) < 30) return;
      lastWidth = innerWidth;
      if (player.open && player.entry) { playEntry(player.entry); return; }
      for (const card of cards.values()) {
        // A written word's still is a frame that scales itself; the others redraw.
        if (card._entry.kind === 'words') continue;
        if (card._still === 'done' && Math.abs(card._host.clientWidth - card._w) > card._w * 0.08) { card._still = null; card._host.replaceChildren(el('div', 'ep-loading', '…')); }
      }
      resumeStills();
    }, 400);
  });
  void buildInfo().then(info => {
    build = info.version;
    $('ep-build').textContent = (info.version ? `Game build ${info.version}. ` : '') + info.note;
  });
  window.__endingsReady = true;
}

try { start(); } catch (error) {
  $('ep-sub').textContent = 'The endings could not load on this device. Reload the page; if it still fails, open the game once and come back.';
  console.error(error);
}
