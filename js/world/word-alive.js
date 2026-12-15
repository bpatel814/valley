import { parcelPerson, mountWinterScene, mountToyPicnic, isWinterWord } from './word-parcels.js';
import { mountParcel } from './name-gifts.js';
import { JANUARY_WINTER_ART } from '../data/words.js';
import { mountThing } from './word-friend.js';
import { wordGagsFor } from '../data/drawing-gags.js';

// Painted visitors live on the same grass as the unicorn. Keep the child's ink separate
// from the moving body so the exact strokes stay legible throughout the entrance.
const familyPoses = {
  RAYNA: 'rayna', MAMA: 'mommy', MOM: 'mommy', DADDY: 'daddy', DAD: 'daddy',
  MASA: 'daddy', BA: 'ba', DADA: 'grandpa', VEER: 'veer', ISHAN: 'ishan',
  PAPA: 'daddy', GRANDMA: 'ba',
};

export function isFamilyVisitor(word) { return Object.hasOwn(familyPoses, word); }

const greetings = [['hop','boing'], ['wave','chime'], ['hug','kiss'], ['spin','whoosh'], ['peek','giggle']];

function paintedDetail(key, className) {
  const image = document.createElement('img');
  image.className = className;
  image.src = './assets/art/final/stickers/' + key + '.webp';
  image.alt = ''; image.draggable = false;
  return image;
}

export function loadWordAliveStyles() {
  if (document.querySelector('link[data-word-alive]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = './css/word-alive.css';
  link.dataset.wordAlive = '';
  document.head.append(link);
}

export function mountArrival(options) {
  const {word, picture, ink, reduced, sound, active, winter, edition, snapshots, labels, inkLabel, speak, fresh, plays, claimGag} = options;
  const scene = document.createElement('div');
  scene.className = 'word-alive';
  scene.dataset.word = word;
  const visitor = document.createElement('button');
  visitor.type = 'button';
  visitor.className = 'word-alive__visitor';
  visitor.setAttribute('aria-label', 'Play with ' + word.toLowerCase());
  picture.className = 'word-alive__standing';
  visitor.append(picture);
  ink.classList.add('word-alive__ink');
  scene.append(visitor, ink);
  const person = parcelPerson(word);
  if (person) return mountParcel({scene, visitor, picture, ink, person, winter, edition, sound, reduced, active, snapshots, labels, inkLabel, speak, fresh, plays,
    veerDad: picture.src?.includes('family_veer_dad_idle')});
  const winterVisit = isWinterWord(word) && (winter || !JANUARY_WINTER_ART[word]);
  // Earn the new story on fresh ink. Afterward her original picture still
  // opens the tree, mouse hunt or family visit. Existing labels go straight there.
  if (fresh && claimGag && wordGagsFor(word).length && (winterVisit || word === 'CHELLAR' || word === 'MOM')) {
    scene.classList.add('word-alive--thing');
    const story = mountThing({scene, visitor, picture, word, sound, active, reduced, fresh, claimGag});
    if (!snapshots) return story; // parent preview
    let visit;
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'word-alive__visit';
    more.setAttribute('aria-label', 'Play with ' + word.toLowerCase());
    more.append(picture.cloneNode(false));
    scene.append(more);
    more.onclick = () => {
      if (visit || !active() || !scene.isConnected) return;
      picture.style.visibility = '';
      visit = mountArrival({...options, fresh:false});
      scene.replaceWith(visit.element);
      story.destroy();
      visit.enter();
    };
    return {element:scene, enter:story.enter, destroy() { (visit || story).destroy(); }};
  }
  if (winterVisit) return mountWinterScene({scene, word, snapshots, labels, inkLabel, sound, speak, reduced});
  if (word === 'CHELLAR') return mountToyPicnic({scene, visitor, picture, word, sound, reduced, edition});
  if (!isFamilyVisitor(word)) {
    scene.classList.add('word-alive--thing');
    return mountThing({scene, visitor, picture, word, sound, active, reduced, fresh, claimGag});
  }
  // Veer's own daddy has a different likeness; keep that exact portrait for his cheer.
  const cheer = document.createElement('img');
  cheer.alt = ''; cheer.draggable = false;
  const veerDad = picture.src?.includes('family_veer_dad_idle');
  if (veerDad) cheer.src = picture.src;
  else cheer.src = './assets/art/final/family-cheer/celebrate_' + familyPoses[word] + '.webp';
  cheer.className = 'word-alive__cheer';
  visitor.append(cheer);
  scene.classList.add('word-alive--family');
  const heart = paintedDetail('draw_heart', 'word-alive__heart');
  const flower = paintedDetail('draw_flower', 'word-alive__flower');
  scene.append(heart, flower);
  const timers = new Set();
  const later = (fn, ms) => {
    const timer = setTimeout(() => { timers.delete(timer); if (active()) fn(); }, ms);
    timers.add(timer);
    return timer;
  };
  let nextGreeting = 0, idle, reset;
  const cancel = timer => { clearTimeout(timer); timers.delete(timer); };
  function react(reaction, effect) {
    cancel(reset);
    delete scene.dataset.reaction;
    // Restart even when the automatic wave follows a tapped wave.
    void visitor.offsetWidth;
    scene.dataset.reaction = reaction;
    sound(effect);
    reset = later(() => { delete scene.dataset.reaction; }, 900);
  }
  function waitForHello() {
    cancel(idle);
    idle = later(() => {
      if (!document.hidden) react('wave', 'chime');
    }, 8000);
  }
  function greet(event) {
    if (!active() || document.hidden || event.button > 0 || event.isPrimary === false) return;
    if (event.type === 'click' && event.detail !== 0) return;
    react(...greetings[nextGreeting]);
    nextGreeting = (nextGreeting + 1) % greetings.length;
    waitForHello();
  }
  visitor.addEventListener('pointerdown', greet);
  visitor.addEventListener('click', greet);
  function land() {
    scene.dataset.phase = 'cheer';
    sound('cheer');
    waitForHello();
  }
  function enter() {
    sound('whoosh');
    if (reduced()) { land(); return; }
    scene.dataset.phase = 'run';
    later(() => { scene.dataset.phase = 'land'; }, 620);
    later(land, 800);
  }
  return { element: scene, enter, destroy() {
    visitor.removeEventListener('pointerdown', greet);
    visitor.removeEventListener('click', greet);
    timers.forEach(clearTimeout);
    scene.remove();
  }};
}
