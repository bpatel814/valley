import { PEOPLE, TOYS } from '../data/people.js';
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

// Follow a wind-up mouse to a plush friend, then help Chellar find it.
export function mountToyPicnic({scene, visitor, picture, word, reduced, sound, edition = 0}) {
  if (word !== 'CHELLAR') return null;
  scene.classList.add('toy-picnic');
  const friends = [TOYS[0], TOYS[1], TOYS.find(toy => toy.id === 'spider')];
  const mouse = image(art('meadow-gifts/mouse'), 'toy-picnic__mouse');
  scene.append(mouse);
  let round = 0, side, timer, motion;
  const dens = friends.map((friend, i) => {
    const den = button('Look for the mouse beside ' + friend.name, () => choose(i), 'toy-picnic__den');
    den.dataset.den = String(i); den.append(image(friend.art)); scene.append(den); return den;
  });
  function hide() {
    clearTimeout(timer);
    side = (Math.max(0, edition) + round++) % friends.length;
    scene.dataset.hiding = String(side);
    scene.dataset.phase = 'show-mouse';
    scene.dataset.found = '';
    visitor.setAttribute('aria-label', 'Ask Chellar where the mouse went');
    dens.forEach(den => den.removeAttribute('aria-pressed'));
    timer = setTimeout(() => { scene.dataset.phase = 'hunt'; }, reduced() ? 1500 : 1900);
    sound('meow');
  }
  function choose(i) {
    if (scene.dataset.phase === 'found') { hide(); return; }
    clearTimeout(timer);
    const found = i === side;
    scene.dataset.phase = found ? 'found' : 'hint';
    scene.dataset.found = String(i);
    sound(found ? 'purr' : 'giggle');
    visitor.setAttribute('aria-label', found ? 'Let Chellar hide the mouse again' : 'Ask Chellar to point');
    dens.forEach((den, index) => den.setAttribute('aria-pressed', String(found && i === index)));
    if (!reduced()) {
      motion?.cancel();
      motion = dens[i].animate?.([{transform:'none'}, {transform:'translateY(-13%) rotate(5deg)'}, {transform:'none'}], {duration:480});
    }
    if (!found) timer = setTimeout(() => { scene.dataset.phase = 'hunt'; }, 1200);
  }
  visitor.addEventListener('click', () => {
    if (scene.dataset.phase === 'found') hide();
    else {
      clearTimeout(timer); scene.dataset.phase = 'hint'; sound('meow');
      timer = setTimeout(() => { scene.dataset.phase = 'hunt'; }, 1200);
    }
  });
  return {element:scene, enter:hide, destroy() {clearTimeout(timer); motion?.cancel(); scene.remove();}};
}
