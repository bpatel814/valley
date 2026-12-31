import sfx from '../../audio/sfx.js';
import speech from '../../audio/speech.js';
import { prefersReducedMotion } from '../../world/scene.js';
import { answer, count } from '../voice.js';
import { onPress } from '../shop/press.js';
import { carry } from '../carry.js';
import { painted } from './studio.js';
import { art, make, press, pic, kitty, move, beat } from './pieces.js';
import { TOYS, game } from './plan.js';

// One beat may arrive just as a recorded phrase is finishing. Let the recording
// finish, then give this beat its line if it is still current and in view.
function say(room, key, grace = 480) {
  if (!speech.current) answer(key);
  else if (grace > 0) room.after(40, () => say(room, key, grace - 40));
}

export function show(room, {resume}) {
  const {scene, s} = room;
  const friend = make('div','kpaw-friend');
  const offer = kitty('offer','kpaw-offer');
  const paw = press('kpaw-float','Her painted paw');
  paw.append(painted(s));
  friend.append(offer,paw);
  scene.append(kitty('cushion','kpaw-cushion'),friend);
  let active = false, chosen = false, lifted;
  if (!resume) {
    sfx.play('twinkle');
    beat(friend);
  }
  function look() {
    active = false;
    lifted?.cancel();
    paw.classList.remove('kpaw-raised');
    move(friend,[{rotate:'0deg'},{rotate:'-7deg'},{rotate:'0deg'}],640);
  }
  function raise() {
    room.offeredThisVisit = true;
    active = true;
    lifted = move(paw,[{rotate:'-62deg'}, {rotate:'-42deg'}],3000);
    if (!lifted) paw.classList.add('kpaw-raised');
    room.after(3000, () => {
      if (!active) return;
      paw.classList.add('kpaw-raised');
      room.after(450, () => {
        if (!active) return;
        look();
        move(paw,[{rotate:'-42deg'},{rotate:'-62deg'}],560);
        room.after(720, toys);
      });
    });
  }
  paw.addEventListener('pointerdown', () => {
    if (!active) return;
    look();
    room.onHelped?.();
    sfx.play('cat_laugh');
    beat(paw);
    room.after(860, () => room.open('paws'));
  });

  function toys() {
    const box = make('div','kpaw-box');
    for (const [id,art,label] of TOYS) {
      const button = press('kpaw-toy',label);
      button.append(pic(art));
      box.append(button);
      carry(button, {
        start: () => sfx.play('tap'),
        over(x,y) {
          const r = friend.getBoundingClientRect();
          return x > r.left - r.width*.1 && x < r.right && y > r.top && y < r.bottom ? {el:friend} : null;
        },
        tap: () => play(id,art,box),
        drop: hit => { if (hit) play(id,art,box); }
      });
    }
    scene.append(box);
    say(room, 'dr_busy');
    move(box,[{translate:'0 25px',opacity:0},{translate:'0 0',opacity:1}],320);
    room.after(4700, () => { if (!chosen && !box.querySelector('.is-held')) beat(box.firstChild); });
  }
  function play(id,art,box) {
    if (chosen) return;
    chosen = true;
    room.onHelped?.();
    box.remove();
    const toy = pic(art,'kpaw-prize kpaw-' + id);
    friend.append(toy);
    for (let i = 0; i < 3; i++) room.after(i * 520, () => {
      if (id === 'carrot') {
        sfx.play('cat_crunch');
        // Leave her paw out to the side as the carrot gets shorter.
        const size = [40, 30, 19][i];
        toy.style.width = size + '%';
        toy.style.height = size * .9 + '%';
        toy.style.left = 45 - .95 * size + '%';
        beat(friend.firstChild,1.018,310);
      } else if (id === 'bell') {
        if (!i) sfx.play('paw_ring');
        move(toy,[{rotate:'0deg'},{rotate:'-26deg'},{rotate:'26deg'},{rotate:'0deg'}],380);
      } else {
        if (!i) sfx.play('paw_squeeze');
        if (i === 2) sfx.play('pond_lip');
        move(toy,[{scale:'1'},{scale:'1.25 .61'},{scale:'1'}],380);
      }
      beat(friend,1.035,340);
    });
    room.after(1820, () => room.open('paws'));
  }
  if (resume) { room.offeredThisVisit = true; toys(); }
  else room.after(1050, s.day === 1 || room.offeredThisVisit ? toys : raise);
}

// She can copy the two hands in the air. The only touch is an optional encore.
export function paws(room) {
  const {scene,s} = room;
  const rhythm = game(s.day);
  const stage = make('div','kpaw-stage'), pose = make('div','kpaw-pose');
  const pictures = ['up','squeeze','shake','jump'].map(name => kitty(name));
  const hands = [];
  stage.append(pose);
  scene.append(stage);
  function showPose(i) {
    pose.replaceChildren(pictures[i]);
    pose.dataset.pose = ['up','squeeze','shake','jump'][i];
    for (const hand of hands) {
      hand.src = art(i === 1 ? 'next/kitten/fist' : 'next/clinic/hand');
      if (i === 2) move(hand,[{rotate:'0deg'},{rotate:'-12deg'},{rotate:'12deg'},{rotate:'0deg'}],385,3);
    }
  }
  function start() {
    showPose(0);
    say(room, 'kitten_up');
    beat(pose,1.045);
    for (let n = 0; n < rhythm.squeezes; n++) {
      const at = 1500 + n * rhythm.beat;
      room.after(at, () => {
        showPose(1);
        if (rhythm.squeezes > 3) count(n+1, {language:rhythm.language, character:'mama'});
        else if (!n) say(room, 'kitten_squeeze');
        beat(pose,.92,490);
      });
      room.after(at + rhythm.beat*.59, () => showPose(0));
    }
    room.after(rhythm.shake, () => {
      say(room, 'kitten_shake');
      showPose(2);
      move(pose,[{rotate:'0deg'},{rotate:'-6deg'},{rotate:'6deg'},{rotate:'0deg'}],385,6);
    });
    room.after(rhythm.jump, () => {
      sfx.play('meow');
      showPose(3);
      move(pose,[
        {transform:'none'},
        {transform:'translateY(6%) scale(.96)',offset:.17},
        {transform:'translateY(-14%) scale(.83)',offset:.53},
        {transform:'translateY(-18%) scale(.62)',offset:.89},
        {transform:'translateY(-10%) scale(.55)'}
      ],810);
    });
    room.after(rhythm.land, () => land(room,stage));
  }
  showPose(0);
  if (s.intro) {
    say(room, 'kitten_together');
    const left = pic('next/clinic/hand','kpaw-hand kpaw-left');
    const right = pic('next/clinic/hand','kpaw-hand kpaw-right');
    hands.push(left,right);
    stage.append(left,right);
    for (const hand of hands) move(hand,[{translate:'0 60%',opacity:0},{translate:'0 0',opacity:1}],980);
    room.after(2240, () => {
      start();
      room.after(2100, () => { s.intro = false; room.keep(); });
      room.after(rhythm.shake + 1030, () => {
        for (const hand of hands) move(hand,[{opacity:1},{opacity:0}],420);
        room.after(440, () => { for (const hand of hands.splice(0)) hand.remove(); });
      });
    });
  } else start();
  return {};
}

function land(room,stage) {
  const {scene,s} = room;
  const joke = ['bear','pot','daddy','scarf','soft'][s.landing];
  const result = press('kpaw-landing kpaw-' + joke,'Play Paws again');
  const cat = kitty(joke === 'soft' ? 'jump' : 'squeeze','kpaw-landed');
  const add = (id,name) => result.append(pic(id,'kpaw-' + name));
  if (joke === 'bear') add('next/clinic/bear-well','host');
  if (joke === 'pot') {
    add('props/counting-flower','bloom');
    add('props/counting-flower','bloom2');
    add('props/counting-pot','planter');
  }
  if (joke === 'daddy') add('people/daddy/catching','host');
  if (joke === 'scarf') {
    add('stories/rabbit','host');
    add('props/scarf-stripes','wool');
  }
  if (joke === 'soft') result.append(kitty('cushion','kpaw-bed'));
  result.append(cat);
  if (joke === 'pot') add('props/counting-pot','rim');
  stage.replaceWith(result);
  scene.dataset.phase = s.phase = 'rest';
  s.landing = (s.landing + 1) % 5;
  room.keep();
  if (!prefersReducedMotion()) move(cat, [
    {translate:'0 -30%'}, {translate:'0 3%',scale:'1.08 .9',offset:.5},
    {translate:'0 -5%',scale:'.98 1.02'}, {translate:'0 0',scale:'1'}
  ],520);
  if (joke === 'daddy') room.after(490, () => {
    sfx.play('mandir_choo');
    move(result,[{rotate:'0deg'},{rotate:'-5deg'},{rotate:'7deg'},{rotate:'0deg'}],510);
    move(cat,[{translate:'0 0'},{translate:'0 -28%'},{translate:'0 0'}],570);
  });
  else sfx.play(joke === 'pot' ? 'pop' : 'boing');
  room.after(760, () => {
    onPress(result, () => room.open('paws'));
    const palette = press('kpaw-paint-again','Paint her paw again');
    palette.append(painted(s));
    scene.append(palette);
    onPress(palette, () => room.open('paint'));
  });
}
