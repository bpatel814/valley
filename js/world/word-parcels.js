import { PEOPLE, TOYS, personPose } from '../data/people.js';
import { christmasArt } from '../data/season.js';
import { CHRISTMAS_WORDS } from '../data/words.js';

const art = key => './assets/art/final/' + key + '.webp';
export const isWinterWord = word => CHRISTMAS_WORDS.some(entry => entry.word === word);
export function parcelPerson(word) {
  return PEOPLE.find(person => person.word === word);
}

function image(src, className = '') {
  const img = document.createElement('img');
  Object.assign(img, { src, className, alt: '', draggable: false });
  return img;
}

function button(label, action, className) {
  const node = document.createElement('button');
  node.type = 'button'; node.className = className;
  node.setAttribute('aria-label', label);
  node.addEventListener('click', action);
  return node;
}

const surprises = [
  { key: 'bell', art: 'music-band/bell-v1', sound: 'chime', path: ['none', 'rotate(-24deg)', 'rotate(27deg)', 'rotate(-18deg)', 'none'] },
  { key: 'butterfly', art: 'characters/butterfly_open', sound: 'twinkle', path: ['none', 'translate(1vw,-18vh) rotate(-20deg)', 'translate(-4vw,-25vh) rotate(10deg)', 'translate(-2vw,-9vh)', 'none'] },
  { key: 'ball', art: 'stories/ball', sound: 'boing', path: ['none', 'translate(-13vw,-19vh) rotate(-75deg)', 'translate(-19vw,8vh) rotate(-160deg)', 'translate(-10vw,-9vh) rotate(-235deg)', 'rotate(-360deg)'] },
  { key: 'bubble', art: 'marks/bubble', sound: 'pop', path: ['none', 'translate(-9vw,-10vh) scale(1.35)', 'translate(-3vw,-24vh) scale(1.65)', 'translate(-2vw,-25vh) scale(.02)', 'scale(.7)', 'none'] },
];

export function mountParcel({scene, visitor, picture, ink, person, winter, edition, sound, reduced, active, veerDad}) {
  const surprise = surprises[(PEOPLE.indexOf(person) + Math.max(0, edition)) % surprises.length];
  scene.classList.add('parcel-scene');
  scene.dataset.season = winter ? 'christmas' : 'garden';
  scene.dataset.surprise = surprise.key;
  const outfit = pose => veerDad ? person.standing.replace('family_adult2_idle', 'family_veer_dad_idle') :
    personPose(person.id, pose);
  const toy = button('Play with the ' + surprise.key, play, 'parcel-toy');
  toy.append(image(art(surprise.art)));
  const box = button('Open the parcel for ' + person.name, open, 'parcel-box');
  const wrapping = image(winter ? christmasArt('gift-closed') : art('stories/basket'), 'parcel-wrapping');
  box.append(wrapping);
  if (!winter) box.append(image(art('stories/ribbon'), 'parcel-ribbon'));
  box.append(ink);
  visitor.setAttribute('aria-label', 'Play with ' + person.name);
  scene.append(box, toy);
  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(() => { if (active()) fn(); }, ms));
  let opened = false, motion, reaction;
  function play() {
    if (!active()) return;
    if (!opened) { open(); return; }
    motion?.cancel(); reaction?.cancel();
    sound(surprise.sound);
    if (reduced()) return;
    motion = toy.animate?.(surprise.path.map(transform => ({transform})), {duration: 1140, easing: 'ease-in-out'});
    const gesture = surprise.key === 'ball' ? 'translateX(-6%) rotate(-5deg)' :
      surprise.key === 'butterfly' ? 'rotate(-9deg)' : 'translateY(-3%) rotate(4deg)';
    reaction = visitor.animate?.([{transform:'none'}, {transform:gesture}, {transform:'none'}], {duration: 880});
  }
  function open() {
    if (!active()) return;
    if (opened) { play(); return; }
    opened = true;
    picture.src = outfit(winter ? 'opening-gift' : 'standing');
    if (winter) wrapping.src = christmasArt('gift-open');
    scene.dataset.phase = 'open';
    sound(winter ? 'unwrap' : 'pop');
    later(play, 330);
  }
  visitor.addEventListener('click', open);
  return {element:scene, enter() {
    picture.src = outfit(winter ? 'holding-gift' : 'standing');
    scene.dataset.phase = 'delivery';
    sound('whoosh');
    later(open, reduced() ? 600 : 1800);
  }, destroy() {
    timers.forEach(clearTimeout); motion?.cancel(); reaction?.cancel(); scene.remove();
  }};
}

const winterMotion = {
  SANTA: ['hoho', 'rotate(-8deg)'], TREE: ['jingle', 'rotate(6deg)'], STAR: ['twinkle', 'scale(1.35) rotate(15deg)'],
  BELL: ['chime', 'rotate(-28deg)'], GIFT: ['unwrap', 'scale(1.12)'], SNOW: ['snow', 'translate(5%,13%) rotate(12deg)'],
};

export function mountWinterScene({scene, word, snapshots, labels, inkLabel, sound, speak, reduced}) {
  scene.classList.add('winter-writing');
  const caption = document.createElement('div');
  caption.className = 'winter-writing__label';
  scene.replaceChildren(caption);
  const motions = new Map();
  const pieces = [];
  for (const entry of CHRISTMAS_WORDS) {
    if (entry.word !== word && !labels[entry.word]) continue;
    const key = entry.word;
    const piece = button('Play with your ' + key.toLowerCase(), () => select(true), 'winter-writing__piece');
    piece.dataset.piece = key;
    const drawing = image(art(entry.art));
    piece.append(drawing);
    scene.append(piece);
    function select(announce) {
      pieces.forEach(node => node.setAttribute('aria-pressed', String(node === piece)));
      caption.replaceChildren(inkLabel(key, key === word ? snapshots : labels[key].snapshots));
      scene.dataset.selected = key;
      const [effect, tilt] = winterMotion[key];
      if (announce) { speak(key); sound(effect); }
      if (key === 'SANTA') drawing.src = christmasArt('santa-laugh');
      if (key === 'GIFT') drawing.src = christmasArt('gift-open');
      motions.get(piece)?.cancel();
      if (!reduced()) motions.set(piece, drawing.animate?.([{transform:'none'}, {transform:tilt}, {transform:'none'}], {duration:800}));
    }
    pieces.push(piece);
    if (key === word) scene._showFinished = select;
  }
  return {element:scene, enter() {scene._showFinished(false); sound(winterMotion[word][0]);},
    destroy() {motions.forEach(motion => motion?.cancel()); scene.remove();}};
}

// The long cat name earns a little game of peekaboo with the other two toys.
export function mountToyPicnic({scene, visitor, picture, word, reduced, sound}) {
  if (word !== 'CHELLAR') return null;
  scene.classList.add('toy-picnic');
  const friends = TOYS.slice(0, 2);
  const dens = friends.map((friend, i) => {
    const den = button('Find Chellar beside ' + friend.name, () => choose(i), 'toy-picnic__den');
    den.dataset.den = String(i); den.append(image(friend.art)); scene.append(den); return den;
  });
  let side = -1, motion;
  function choose(i) {
    if (side === i) { sound('purr'); side = -1; }
    else { sound(side < 0 ? 'meow' : 'giggle'); side = i; }
    scene.dataset.hiding = String(side);
    if (!reduced()) {
      motion?.cancel(); motion = picture.animate?.([{transform:'translateY(8%)'}, {transform:'translateY(-6%)'}, {transform:'none'}], {duration:520});
    }
    dens.forEach((den, index) => den.setAttribute('aria-pressed', String(side === index)));
  }
  let next = 0;
  visitor.addEventListener('click', () => { choose(next); next = 1-next; });
  return {element:scene, enter() {scene.dataset.hiding = '-1'; sound('meow');}, destroy() {motion?.cancel(); scene.remove();}};
}
