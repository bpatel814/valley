import { preparePlay, performPlay } from './picture-play.js';
import { endingReplays } from './ending-replays.js';
import { savedNameAct, nextNameAct } from '../data/name-acts.js';
import { familyCue } from '../audio/sfx.js';
import { PEOPLE, TOYS, personPose } from '../data/people.js';
import { christmasArt } from '../data/season.js';
import { today } from '../state/session.js';
import { arrowArt } from './way-back.js';

// Each recipient starts with their own illustrated gag. After that the gifts come
// from a shuffled deck (Dec 10, her dad liked the mandir's random surprises): a whole
// deck goes by before an object repeats, never the same one twice running, and the
// order is fixed per edition so a saved tag replays the gift it brought. Sharing
// keeps the object and changes the recipient.
const gifts = [
  ['trumpet', 'Toot the trumpet', 'beep', 'toot'],
  ['sock', 'Wiggle the stripy sock', 'boing', 'swing'],
  ['mouse', 'Wind the little mouse', 'buzz', 'scurry'],
  ['cocoa', 'Blow on the cocoa', 'whoosh', 'steam'],
  ['duck', 'Squeeze the rubber duck', 'boing', 'squash'],
  ['top', 'Spin the top', 'twinkle', 'spin'],
  ['rabbit', 'Pop up the rabbit', 'hatch', 'pop'],
  ['glasses', 'Try on the star glasses', 'sparkle', 'peek'],
  ['bow', 'Flip the bow tie', 'pop', 'flip'],
  ['accordion', 'Squeeze the accordion', 'chime', 'squeeze'],
  ['drum', 'Beat the little drum', 'knock', 'beat'],
  ['pinwheel', 'Blow the pinwheel', 'whoosh', 'spin'],
];
const actors = {
  mama: ['trumpet', 'clapping', 'hop'],
  daddy: ['duck', 'catching', 'catch'],
  dada: ['sock', 'laughing', 'wiggle'],
  hiralba: ['cocoa', 'wave', 'peek'],
  ba: ['top', 'clapping', 'dance'],
  veer: ['mouse', 'chasing', 'chase'],
  ishan: ['rabbit', 'cheer', 'bounce'],
  rayna: ['glasses', 'giggle', 'twirl'],
};

function seed(text) {
  let h = 2166136261;
  for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function deckOrder(id, deck) {
  const order = gifts.map((_, i) => i);
  let s = seed(id + ':' + deck);
  for (let i = order.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const j = (s >>> 8) % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (deck === 0) {
    // Her first gift for anyone is their own painted gag (Dada's socks on his ears).
    const start = gifts.findIndex(row => row[0] === actors[id][0]);
    const at = order.indexOf(start);
    [order[0], order[at]] = [order[at], order[0]];
  } else if (order[0] === deckOrder(id, deck - 1).at(-1)) [order[0], order[1]] = [order[1], order[0]];
  return order;
}
export function nameGift(person, edition) {
  const e = Math.max(0, Math.floor(edition || 0));
  return gifts[deckOrder(person.id, Math.floor(e / gifts.length))[e % gifts.length]];
}

// Compatibility for a tag written before the staged name jokes. Keep the
// original choice of toy, pose, and placement for those older tags.
const paintedTricks = {
  dada: [['sneeze', 0.08, 0.30, 0.18, -12, 'center'], ['puff', 0.10, 0.33, 0.2, 0, 'center'], ['mustache', 0.5, 0.315, 0.17, 0, 'center'],
    ['slippers', 0.87, 0.53, 0.15, -20, 'center']],
  daddy: [['proud', 0.5, 0.43, 0.2, 0, 'center'], ['smooch', 0.5, 0.40, 0.2, 0, 'center'], ['phone', 0.17, 0.30, 0.18, -20, 'center']],
  hiralba: [['dunk', 0.27, 0.31, 0.17, -8, 'below'], ['tada', 0.33, 0.37, 0.16, 0, 'center'], ['sweep', 0.92, 0.86, 0.17, -20, 'center']],
  ba: [['scratch', 0.15, 0.30, 0.17, 0, 'center']],
  mama: [['sneeze', 0.66, 0.30, 0.16, 10, 'center'], ['crosseyed', 0.53, 0.245, 0.15, 0, 'center'], ['sing', 0.79, 0.28, 0.17, -10, 'center']],
  veer: [['juggle', 0.50, 0.22, 0.2, 15, 'center']],
  ishan: [['reach', 0.50, 0.26, 0.2, 0, 'center']],
  rayna: [['hug', 0.50, 0.54, 0.22, 0, 'center']],
};
// Which gifts each trick suits (Dec 10 night outside review): no animal toy as a
// mustache or a broom, nothing to eat on feet, a nose or near a sneeze, only long
// things as a back scratcher, only cuddly toys get a kiss.
const ANIMALS = ['mouse', 'duck', 'rabbit'];
const trickSuits = {
  mustache: key => !ANIMALS.includes(key) && key !== 'cocoa',
  sweep: key => ['trumpet', 'pinwheel', 'drum', 'accordion'].includes(key),
  scratch: key => ['pinwheel', 'trumpet'].includes(key),
  smooch: key => ANIMALS.includes(key),
  slippers: key => key !== 'cocoa',
  sneeze: key => key !== 'cocoa' && key !== 'bow',
  crosseyed: key => key !== 'cocoa',
  phone: key => key !== 'cocoa',
  tada: key => key !== 'cocoa',
};
/** The painted trick for this person and edition, or null for the classic pose with
 * the gift on an ear, a hat or the feet. Fixed per edition, so a saved tag replays it
 * (older tags made before Dec 10 night may now show a different trick with the same gift). */
export function nameGiftTrick(personId, key, edition) {
  const tricks = (paintedTricks[personId] || []).filter(trick => trickSuits[trick[0]]?.(key) ?? true);
  if (!tricks.length || actors[personId]?.[0] === key) return null;
  // The classic pose is only funny when the gift goes somewhere silly.
  const classic = ['hand', 'floor'].includes(wearableSpot(key, personId)) ? [] : [null];
  const options = [...classic, ...tricks];
  return options[seed(personId + key + ':' + Math.max(0, Math.floor(edition || 0))) % options.length];
}

const art = key => './assets/art/final/' + key + '.webp';
const giftArt = key => art('meadow-gifts/' + key);
function img(src, className = '') {
  return Object.assign(document.createElement('img'), {src, className, alt:'', draggable:false});
}
function control(className, name, action) {
  const node = document.createElement('button');
  node.type = 'button'; node.className = className;
  node.setAttribute('aria-label', name);
  if (action) node.addEventListener('click', action);
  return node;
}

export function mountParcel({scene, visitor, picture, ink, person, winter, edition, sound, reduced,
  active, veerDad, labels, inkLabel, snapshots, speak, fresh, plays}) {
  const currentEdition = !fresh && labels[person.word]?.giftEdition !== undefined ? labels[person.word].giftEdition : edition;
  let [key, action, effect, giftMotion] = nameGift(person, currentEdition);
  scene.classList.add('parcel-scene');
  scene.dataset.season = winter ? 'christmas' : 'garden';
  scene.dataset.surprise = key;
  const pose = (who, name) => veerDad && who.id === 'daddy'
    ? art('characters/family_veer_dad_idle') : personPose(who.id, name);
  const last = labels[person.word];
  // A tag without an act is a real older tag. Leave its exact gift and
  // trick alone. Veer's world has a different portrait for his daddy.
  const useActs = !(veerDad && person.id === 'daddy');
  const savedAct = tag => useActs && savedNameAct(person.id, tag?.nameAct);
  let act = useActs && fresh ? nextNameAct(person.id, last) : savedAct(last);
  const stage = document.createElement('span');
  stage.className = 'parcel-act';
  stage.setAttribute('aria-hidden', 'true');
  visitor.append(stage);
  // Offset layers in stage coordinates, independent of painting size, tilt
  // or mirror. The same clock drives both the action and its sound cues.
  let cues = [], motions = [], frames, takeId = 0;
  function stopAct() {
    takeId++;
    cues.forEach(clearTimeout);
    motions.forEach(motion => motion.cancel());
    cues = []; motions = [];
  }
  function move(node, track, size = 100) {
    if (!Array.isArray(track)) return;
    const duration = track.at(-1)[0];
    const frames = track.map(([time, x = 0, y = 0, degrees = 0, scale = 1]) => ({
      offset: time / duration,
      transform: `translate(${100*x/size}%,${100*y/size}%) rotate(${degrees}deg) scale(${scale})`,
      easing:'ease-in-out',
    }));
    // A delayed entrance starts hidden. Avoid an implicit transition
    // from the visible still to the hidden first keyframe.
    if (frames[0].offset) frames.unshift({...frames[0], offset:0});
    motions.push(node.animate(frames, {duration, fill:'both'}));
  }
  async function playAct() {
    if (act.play) {
      const run = takeId;
      const alive = () => run === takeId && active() && stage.isConnected;
      const play = act.play;
      const images = await frames;
      if (alive() && images) await performPlay({ stage, play, images, tag, sound:key => sound(key, 'ending'), alive, still:reduced() });
      else if (alive()) delete scene.dataset.act;
      return;
    }
    sound(act.sound, 'ending');
    if (reduced()) return;
    if (act.cues) {
      move(stage, act.group);
      act.layers.forEach(([, , , size, track], i) => move(stage.children[i], track, size));
      for (const [ms, key] of act.cues.slice(1)) {
        cues.push(setTimeout(() => { if (active()) sound(key, 'ending'); }, ms));
      }
    }
    // Older saved surprises animate with keyframes or CSS instead of a canvas.
    await Promise.allSettled(stage.getAnimations({subtree:true}).map(m => m.finished));
  }
  function dressStage() {
    stage.replaceChildren();
    if (!act || act.giftOnly) return;
    if (act.play) { frames = preparePlay(act.play); return; }
    for (const [src, x, y, size, motion, tilt = 0, flip] of act.layers) {
      const piece = document.createElement('span');
      piece.className = 'parcel-act__piece';
      Object.assign(piece.style, {
        left: (x - size/2) + '%', top: (y - size/2) + '%', width: size + '%', height: size + '%',
      });
      const painting = img(art(src));
      const tiltAndFlip = 'rotate(' + tilt + 'deg) scaleX(' + (flip ? -1 : 1) + ')';
      if (typeof motion === 'string') {
        piece.style.transform = tiltAndFlip;
        piece.style.setProperty('--act-motion', 'act-' + motion);
      } else {
        painting.style.transform = tiltAndFlip;
        // A departing prop is absent in the settled, motion-free picture.
        if (motion?.at(-1)[4] === 0) piece.style.transform = 'scale(0)';
      }
      piece.append(painting);
      stage.append(piece);
    }
  }
  dressStage();
  let guest = person, opened = false, take = 0, timer = 0;
  let selected = 0, playing = false;
  const replays = endingReplays(() => active() && !playing && scene.dataset.phase !== 'unwrap');
  const joke = (who, item, index = selected) => who === person && item && !item.giftOnly ? index : null;
  const current = () => opened ? joke(guest, act) : null;
  let playingEdition = currentEdition, partner, beats = [], echoes = [];
  function quiet() {
    echoes.forEach(clearTimeout);
    echoes = []; beats = [];
  }
  const duet = control('parcel-duet', 'Play together', answer);
  function pickPartner() {
    quiet();
    const friends = PEOPLE.filter(who => who.id !== guest.id);
    partner = playingEdition >= gifts.length ? friends[(playingEdition - gifts.length) % friends.length] : null;
    duet.hidden = !partner;
    if (!partner) return;
    const [favorite] = actors[partner.id];
    duet.setAttribute('aria-label', 'Tap to hear ' + partner.name + ' play your rhythm back');
    duet.replaceChildren(img(pose(partner, favorite === 'mouse' ? 'chasing' : favorite)));
  }
  function echo() {
    if (!active() || !partner) return;
    sound(nameGift(partner,0)[2]);
    if (!reduced()) duet.animate([{transform:'rotate(-5deg)'},{transform:'translateY(-6%) rotate(5deg)'},{transform:'none'}],{duration:260});
  }
  function answer() {
    if (!active() || !partner) return;
    echoes.forEach(clearTimeout);
    const phrase = beats.length ? beats : [0];
    echoes = phrase.map(t => setTimeout(echo, 30+t-phrase[0]));
    beats = [];
  }
  function tapGift(playTrick) {
    perform(playTrick);
    if (!opened || !partner) return;
    const now = performance.now();
    if (now - (beats.at(-1) ?? now) > 1300) beats = [];
    beats.push(now); beats = beats.slice(-4);
    echoes.forEach(clearTimeout);
    echoes = [setTimeout(answer,750)];
  }
  function after(fn, ms) {
    clearTimeout(timer);
    timer = setTimeout(() => { if (active()) fn(); }, ms);
  }
  const toy = control('parcel-toy', action);
  replays.bind(toy, () => null, () => tapGift(true));
  const prop = img(giftArt(key)); toy.append(prop);
  const box = control('parcel-box', 'Open the parcel for ' + person.name);
  replays.bind(box, current, open);
  const wrap = img(winter ? christmasArt('gift-closed') : art('stories/basket'), 'parcel-wrapping');
  box.append(wrap);
  if (!winter) box.append(img(art('stories/ribbon'), 'parcel-ribbon'));
  const tag = control('parcel-tag', 'Hear your ' + person.name + ' tag', () => speak(person.word));
  tag.append(ink);
  visitor.setAttribute('aria-label', action + ' with ' + guest.name);
  replays.bind(visitor, current, () => opened ? tapGift(false) : open());
  const gathering = document.createElement('div');
  gathering.className = 'parcel-guests';
  gathering.setAttribute('role', 'group');
  gathering.setAttribute('aria-label', 'Share the gift with a friend');
  const sorted = PEOPLE.filter(who => who !== person && labels[who.word])
    .sort((a,b) => labels[b.word].updatedAt - labels[a.word].updatedAt);
  const newFriend = PEOPLE.find(who => who !== person && !labels[who.word] && who.id === (person.id === 'mama' ? 'dada' : 'mama'))
    || PEOPLE.find(who => who !== person && !labels[who.word]);
  const friends = [person, ...sorted, ...(newFriend ? [newFriend] : [])];
  for (const who of friends) {
    const node = control('parcel-guest', 'Give the ' + key + ' to ' + who.name);
    replays.bind(node, () => joke(who, act), () => {
      if (!active()) return;
      if (!opened) { open(); return; }
      guest = who; pickPartner();
      speak(who.word); perform();
    });
    node.dataset.person = who.id;
    const label = labels[who.word];
    const strokes = who === person ? snapshots : label?.snapshots;
    node.append(img(pose(who,'standing'), 'parcel-guest__person'));
    if (strokes) node.append(inkLabel(who.word, strokes, 'parcel-guest__tag'));
    const hereToday = who === person && fresh || label && today(label.updatedAt) === today();
    if (hereToday) {
      const ownGift = who === person ? key : nameGift(who, Math.max(0, (plays[who.word]?.plays || 1) - 1))[0];
      node.append(img(giftArt(ownGift), 'parcel-guest__gift'));
    }
    gathering.append(node);
  }
  pickPartner();
  scene.append(box, toy, tag, gathering, duet);
  const earlier = last ? [...(fresh ? [last] : []), ...(last.pastTags || [])] : [];
  if (earlier.length) {
    const shelf = document.createElement('div');
    shelf.className = 'parcel-tag-shelf'; shelf.setAttribute('role','group');
    shelf.setAttribute('aria-label','Gifts you have written for ' + person.name);
    const tags = [{snapshots, giftEdition:currentEdition, nameAct:act?.id}, ...earlier];
    function show(index) {
      if (!active()) return;
      selected=index;
      const item = tags[index];
      act = savedAct(item);
      dressStage();
      playingEdition = item.giftEdition ?? Math.max(0,currentEdition-index);
      [key, action, effect, giftMotion] = nameGift(person, playingEdition);
      scene.dataset.surprise = key;
      prop.src = giftArt(key); toy.setAttribute('aria-label',action);
      if (winter) wrap.src = christmasArt('gift-open');
      tag.replaceChildren(index === 0 ? ink : inkLabel(person.word, item.snapshots, 'word-alive__ink', item.inkColors || []));
      guest = person; opened = true; pickPartner(); perform();
      for (const button of shelf.querySelectorAll('[data-tag-index]')) button.setAttribute('aria-pressed',String(Number(button.dataset.tagIndex) === index));
    }
    function addHistoryTag(index) {
      const item = tags[index];
      const oldKey = nameGift(person, item.giftEdition ?? Math.max(0,currentEdition-index))[0];
      const button = control('parcel-history-tag', 'Replay ' + person.name + ' gift ' + (tags.length-index) + ', ' + oldKey);
      replays.bind(button, () => joke(person, savedAct(item), index), () => show(index));
      button.dataset.tagIndex = String(index);
      button.setAttribute('aria-pressed',String(index===selected));
      button.append(img(giftArt(oldKey)), inkLabel(person.word,item.snapshots,'parcel-history-ink',index===0 ? undefined : item.inkColors || []));
      shelf.append(button);
    }
    function page(start) {
      shelf.replaceChildren();
      for (let i=start; i<Math.min(tags.length,start+8); i++) addHistoryTag(i);
      if (tags.length>8) {
        const next = start+8<tags.length ? start+8 : 0;
        const more = control('parcel-history-tag parcel-history-more','More saved tags',()=>page(next));
        more.append(img(giftArt(nameGift(person,tags[next].giftEdition ?? 0)[0])));
        more.append(arrowArt('next')); // the family's painted arrow (Dec 11), not a "›"
        shelf.append(more);
      }
      shelf.scrollTop=0; shelf.scrollLeft=0;
    }
    page(0);
    scene.append(shelf);
  }
  if (person.id === 'hiralba') {
    // Her long name brings a second guest. The cat follows the gift's owner.
    const cat = control('parcel-cat', 'Call Chellar to Hiral Ba’s party', () => {
      sound('purr'); scene.classList.toggle('cat-visiting');
    });
    cat.append(img(TOYS.find(toy => toy.id === 'chellar').art)); scene.append(cat);
  }
  /** Put the gift on a painted trick (Dada's nose, Daddy's head, Hiral Ba's fingers,
   * Ba's raised fist), measured from the painting as it is shown. */
  function placeOnPainting(trick) {
    for (const name of ['--prop-x', '--prop-y', '--prop-size', '--prop-turn']) scene.style.removeProperty(name);
    if (!trick) return;
    const [, ax, ay, size, turn, side] = trick;
    const apply = () => {
      if (!active() || scene.dataset.placement !== 'painted') return;
      const box = visitor.getBoundingClientRect(), w = picture.naturalWidth, h = picture.naturalHeight;
      if (!box.width || !box.height || !w || !h) return;
      const scale = Math.min(box.width / w, box.height / h);
      const dw = w * scale, dh = h * scale, ox = (box.width - dw) / 2, oy = (box.height - dh) / 2;
      const half = size * Math.min(box.width, box.height) / 2;
      // A little overlap so the gift rests on the nose or in the fingers.
      const middle = oy + ay * dh + (side === 'below' ? half * 0.8 : side === 'center' ? 0 : -half * 0.55);
      scene.style.setProperty('--prop-x', ((ox + ax * dw) / box.width).toFixed(3));
      scene.style.setProperty('--prop-y', (1 - middle / box.height).toFixed(3));
      scene.style.setProperty('--prop-size', String(size));
      scene.style.setProperty('--prop-turn', turn + 'deg');
    };
    if (picture.complete && picture.naturalWidth && picture.src.includes(trick[0])) apply();
    else picture.decode?.().then(apply, () => {});
  }
  function perform(playTrick = false) {
    if (!active()) return;
    if (!opened) { open(); return; }
    clearTimeout(timer);
    stopAct();
    const show = !playTrick && guest === person && act && !act.giftOnly;
    if (show) scene.dataset.act = act.id;
    else delete scene.dataset.act;
    const [favorite, alternate, gesture] = actors[guest.id];
    const favoritePose = key === 'mouse' ? 'chasing' : key;
    // Current tags let her play with the toy separately. Older plain tags
    // still put their gift exactly where she remembers it.
    const trick = act || veerDad && guest.id === 'daddy' ? null : nameGiftTrick(guest.id, key, playingEdition);
    picture.src = pose(guest, key === favorite ? favoritePose : trick ? trick[0] : alternate);
    scene.dataset.guest = guest.id;
    scene.dataset.signature = String(key === favorite);
    scene.dataset.placement = act ? 'basket' : key === favorite ? (guest.id === 'veer' ? 'floor' : 'basket') :
      trick ? 'painted' : wearableSpot(key, guest.id);
    placeOnPainting(show ? null : trick);
    scene.dataset.trick = giftMotion;
    scene.dataset.gesture = gesture;
    scene.dataset.phase = 'open';
    scene.dataset.take = String(++take);
    visitor.setAttribute('aria-label', guest === person && act && !act.giftOnly ? 'Play again: ' + act.title : action + ' with ' + guest.name);
    gathering.querySelectorAll('button').forEach(node =>
      node.setAttribute('aria-pressed', String(node.dataset.person === guest.id)));
    scene.classList.remove('is-playing');
    if (!reduced()) {
      void scene.offsetWidth;
      scene.classList.add('is-playing');
    }
    if (show) {
      replays.shown(selected);
      playing = true;
      const run = takeId;
      void playAct().finally(() => { if (run === takeId) playing = false; });
    }
    else sound(effect);
  }
  function open() {
    if (!active()) return;
    if (opened) { perform(); return; }
    opened = true;
    picture.src = pose(person, winter ? 'opening-gift' : 'looking');
    if (winter) wrap.src = christmasArt('gift-open');
    scene.dataset.phase = 'unwrap';
    sound(winter ? 'unwrap' : 'pop');
    after(perform, reduced() ? 150 : 480);
  }
  return {element: scene, nameAct:act?.id, enter() {
    picture.src = pose(person, winter ? 'holding-gift' : 'standing');
    scene.dataset.phase = 'delivery';
    sound(familyCue(person.id, 'whoosh'));
    after(open, act ? 950 : reduced() ? 1000 : 2000);
  }, destroy() { clearTimeout(timer); replays.cancel(); stopAct(); quiet(); scene.remove(); }};
}

function wearableSpot(key, guest) {
  switch (key) {
    case 'sock': return ['mama','ba','rayna'].includes(guest) ? 'ear' : 'foot';
    case 'trumpet': return guest === 'dada' || guest === 'ishan' ? 'hat' : 'mouth';
    case 'glasses': return 'eyes';
    case 'bow': return guest === 'dada' || guest === 'veer' ? 'ear' : 'collar';
    case 'duck': return ['ishan','dada','rayna'].includes(guest) ? 'hat' : 'hand';
    case 'cocoa': return 'hand';
    case 'top': case 'mouse': case 'rabbit': return 'floor';
    default: return 'hand';
  }
}
